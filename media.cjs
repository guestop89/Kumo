'use strict';
// Lecture ponctuelle, déclenchée uniquement depuis le client de bureau connecté.
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const path = require('node:path');
const tidy = (t) =>
  typeof t === 'string'
    ? t
        .replace(/[\x00-\x1f\x7f]+/g, ' ')
        .trim()
        .slice(0, 120)
    : '';
function track(title, artist, album, art) {
  title = tidy(title);
  if (!title) return null;
  const item = { title, artist: tidy(artist) };
  if (tidy(album)) item.album = tidy(album);
  if (art) item.art = art;
  return item;
}
async function run(command, args) {
  const { stdout } = await exec(command, args, {
    windowsHide: true,
    timeout: 4200,
    maxBuffer: 1500000,
    encoding: 'utf8',
  });
  return stdout;
}
async function linux(call) {
  try {
    const rows = await call('/usr/bin/playerctl', [
      '--all-players',
      'metadata',
      '--format',
      '{{status}}\t{{title}}\t{{artist}}\t{{album}}\t{{mpris:artUrl}}',
    ]);
    for (const row of rows.split('\n')) {
      const [status, title, artist, album, art] = row.split('\t');
      if (status === 'Playing' && tidy(title)) return track(title, artist, album, art);
    }
    return null;
  } catch {
    // MPRIS est également accessible directement sur le bus de session systemd.
    const bus = (...args) => call('/usr/bin/busctl', ['--user', '--json=short', ...args]).then(JSON.parse);
    const list = await bus('list');
    for (const name of list
      .map((x) => x.name)
      .filter((s) => /^org\.mpris\.MediaPlayer2\.[\w.-]+$/.test(s))
      .slice(0, 12)) {
      try {
        const get = (field) =>
          bus('get-property', name, '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', field);
        if ((await get('PlaybackStatus')).data !== 'Playing') continue;
        const info = (await get('Metadata')).data;
        const artist = info['xesam:artist']?.data;
        const current = track(
          info['xesam:title']?.data,
          Array.isArray(artist) ? artist.join(', ') : artist,
          info['xesam:album']?.data,
          info['mpris:artUrl']?.data,
        );
        if (current) return current;
      } catch {}
    }
    return null;
  }
}
// Commande fixe sans argument issu du chat ou du lecteur. N'expose ni chemin ni identifiant du lecteur.
const windowsQuery = String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$managerType=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$propertiesType=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$asTask=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Length -eq 1 -and $_.GetGenericArguments().Length -eq 1 } | Select-Object -First 1
function Read-Operation($op,$type) {
  $task=$asTask.MakeGenericMethod($type).Invoke($null,@($op))
  $task.GetAwaiter().GetResult()
}
$manager=Read-Operation ($managerType::RequestAsync()) $managerType
foreach ($session in $manager.GetSessions()) {
  if ($session.GetPlaybackInfo().PlaybackStatus.ToString() -ne 'Playing') {continue}
  $meta=Read-Operation ($session.TryGetMediaPropertiesAsync()) $propertiesType
  if ($meta.Title) {
    $track=@{title=$meta.Title;artist=$meta.Artist;album=$meta.AlbumTitle}
    if ($meta.Thumbnail -and $readArt) {
      try {
        $type=[Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime]
        $stream=Read-Operation ($meta.Thumbnail.OpenReadAsync()) $type
        if ($stream.Size -gt 0 -and $stream.Size -le 1048576) {
          $bytes=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
          $out=[System.IO.MemoryStream]::new()
          $bytes.CopyTo($out)
          $track.art=[Convert]::ToBase64String($out.ToArray())
        }
      } catch {} finally { if ($stream) { $stream.Dispose() } }
    }
    $track | ConvertTo-Json -Compress
    break
  }
}`;
async function query(platform, call, readArt) {
  try {
    if (platform === 'linux') return await linux(call);
    if (platform === 'win32') {
      const exe = path.win32.join(
        process.env.SystemRoot || 'C:\\Windows',
        'System32',
        'WindowsPowerShell',
        'v1.0',
        'powershell.exe',
      );
      const info = JSON.parse(
        await call(exe, [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          '$readArt=$' + readArt + '\n' + windowsQuery,
        ]),
      );
      return track(info.title, info.artist, info.album, info.art);
    }
  } catch {}
  return null;
}
// Ne jamais lire un chemin local, ni contacter une adresse arbitraire fournie par le lecteur.
function albumURL(art) {
  const match = /^https:\/\/(?:i\.scdn\.co|open\.spotify\.com)\/image\/([0-9a-f]{40})$/i.exec(art);
  return match ? 'https://i.scdn.co/image/' + match[1] : '';
}
let cachedArt;
async function cover(art, platform, nativeImage) {
  if (!nativeImage || typeof art !== 'string' || !art) return '';
  if (cachedArt?.art === art && cachedArt.platform === platform && cachedArt.until > Date.now())
    return cachedArt.image;
  let input;
  if (platform === 'linux') {
    const url = albumURL(art);
    if (!url) return '';
    const response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
      credentials: 'omit',
    });
    if (!response.ok || !/^image\/(?:jpeg|png)\b/i.test(response.headers.get('content-type'))) return '';
    const chunks = [];
    let length = 0;
    for await (const part of response.body) {
      length += part.length;
      if (length > 1048576) return '';
      chunks.push(part);
    }
    input = Buffer.concat(chunks);
  } else input = Buffer.from(art, 'base64');
  if (input.length > 1048576 || input.length < 24) return '';
  const png = input.readUInt32BE(0) === 0x89504e47;
  if (png && Math.max(input.readUInt32BE(16), input.readUInt32BE(20)) > 4096) return '';
  if (!png && input.readUInt16BE(0) !== 0xffd8) return '';
  const image = nativeImage.createFromBuffer(input);
  if (image.isEmpty()) return '';
  const { width, height } = image.getSize();
  const size = Math.min(width, height);
  const thumb = image
    .crop({
      x: Math.floor((width - size) / 2),
      y: Math.floor((height - size) / 2),
      width: size,
      height: size,
    })
    .resize({ width: 192, height: 192, quality: 'good' });
  const jpeg = thumb.toJPEG(74);
  if (jpeg.length > 24000) return '';
  const data = 'data:image/jpeg;base64,' + jpeg.toString('base64');
  cachedArt = { art, platform, image: data, until: Date.now() + 300000 };
  return data;
}
async function nowPlaying(platform = process.platform, call = run, nativeImage = null) {
  const current = await query(platform, call, !!nativeImage);
  if (!current) return null;
  const { art, ...item } = current;
  try {
    const jpeg = await cover(art, platform, nativeImage);
    if (jpeg) item.cover = jpeg;
  } catch {} // L'absence de pochette n'empêche pas d'afficher le morceau.
  return item;
}

// Liste fermée : aucun titre de fenêtre, chemin, argument ou processus inconnu ne sort de ce module.
const games = new Map(
  Object.entries({
    'palworld-win64-shipping': 'Palworld',
    'marvel-win64-shipping': 'Marvel Rivals',
    marvelrivals: 'Marvel Rivals',
    'deadbydaylight-win64-shipping': 'Dead by Daylight',
    subnautica: 'Subnautica',
    titanfall2: 'Titanfall 2',
    forzahorizon5: 'Forza Horizon 5',
    sims4: 'Les Sims 4',
    ts4_x64: 'Les Sims 4',
    skyrimse: 'Skyrim Special Edition',
    witcher3: 'The Witcher 3',
    witcher3_dx12: 'The Witcher 3',
    sekiro: 'Sekiro',
    darksoulsiii: 'Dark Souls III',
    re8: 'Resident Evil Village',
    hl2: 'Half-Life 2',
    portal2: 'Portal 2',
    left4dead2: 'Left 4 Dead 2',
    projectzomboid64: 'Project Zomboid',
    bf2042: 'Battlefield 2042',
    bf1: 'Battlefield 1',
    eldenringnightreign: 'Elden Ring Nightreign',
    'diablo iv': 'Diablo IV',
    pathofexile_x64: 'Path of Exile',
    pathofexile_x64steam: 'Path of Exile',
    'starcraft ii': 'StarCraft II',
    starcraft2: 'StarCraft II',
    deltarune: 'DELTARUNE',
    undertale: 'UNDERTALE',
    zenlesszonezero: 'Zenless Zone Zero',
    'wuthering waves': 'Wuthering Waves',
    monsterhunterwilds: 'Monster Hunter Wilds',
    monsterhunterworld: 'Monster Hunter World',
    noita: 'Noita',
    btd6: 'Bloons TD 6',
    bloonstd6: 'Bloons TD 6',
    war3: 'Warcraft III',
    oriwotw: 'Ori and the Will of the Wisps',
    slaythespire: 'Slay the Spire',
    cs2: 'Counter-Strike 2',
    csgo: 'Counter-Strike',
    dota2: 'Dota 2',
    rocketleague: 'Rocket League',
    eldenring: 'Elden Ring',
    robloxplayerbeta: 'Roblox',
    sober: 'Roblox',
    'valorant-win64-shipping': 'VALORANT',
    'fortniteclient-win64-shipping': 'Fortnite',
    'league of legends': 'League of Legends',
    r5apex: 'Apex Legends',
    overwatch: 'Overwatch 2',
    gtav: 'Grand Theft Auto V',
    gta5: 'Grand Theft Auto V',
    gta5_enhanced: 'Grand Theft Auto V',
    fivem: 'FiveM',
    rdr2: 'Red Dead Redemption 2',
    'minecraft.windows': 'Minecraft',
    minecraft: 'Minecraft',
    terraria: 'Terraria',
    'terraria.bin.x86_64': 'Terraria',
    'osu!': 'osu!',
    starrail: 'Honkai: Star Rail',
    genshinimpact: 'Genshin Impact',
    cyberpunk2077: 'Cyberpunk 2077',
    'stardew valley': 'Stardew Valley',
    stardewvalley: 'Stardew Valley',
    hollow_knight: 'Hollow Knight',
    'hollow knight': 'Hollow Knight',
    silksong: 'Silksong',
    hades: 'Hades',
    hades2: 'Hades II',
    balatro: 'Balatro',
    'warframe.x64': 'Warframe',
    tf_linux64: 'Team Fortress 2',
    deadlock: 'Deadlock',
    factorio: 'Factorio',
    bg3: 'Baldur’s Gate 3',
    bg3_dx11: 'Baldur’s Gate 3',
    minecraftuwp: 'Minecraft',
    ffxiv_dx11: 'Final Fantasy XIV',
    wow: 'World of Warcraft',
    helldivers2: 'Helldivers 2',
    'among us': 'Among Us',
    vrchat: 'VRChat',
    phasmophobia: 'Phasmophobia',
    'lethal company': 'Lethal Company',
    rainbowsix: 'Rainbow Six Siege',
    rustclient: 'Rust',
    geometrydash: 'Geometry Dash',
    valheim: 'Valheim',
    'valheim.x86_64': 'Valheim',
    'beamng.drive.x64': 'BeamNG.drive',
    eurotrucks2: 'Euro Truck Simulator 2',
    re4: 'Resident Evil 4',
    'war thunder': 'War Thunder',
    aces: 'War Thunder',
    brawlhalla: 'Brawlhalla',
  }),
);
function gameMap(custom) {
  const list = new Map(games);
  if (Array.isArray(custom))
    for (const item of custom.slice(0, 12)) {
      if (typeof item?.executable !== 'string' || typeof item?.title !== 'string') continue;
      const id = item.executable
        .toLowerCase()
        .trim()
        .replace(/\.exe$/, '');
      if (/^[\p{L}\p{N}_.! +()-]{2,64}$/u.test(id) && tidy(item.title))
        list.set(id, tidy(item.title).slice(0, 60));
    }
  return list;
}
// Les manifestes Steam restent sur l'appareil. La détection ne lit ni titre de fenêtre,
// ni arguments de lancement, ni identifiant de compte.
const fs = require('node:fs/promises');
async function localText(file, max = 1024 * 1024) {
  try {
    const stat = await fs.lstat(file);
    if (!stat.isFile() || stat.size > max) return '';
    return await fs.readFile(file, 'utf8');
  } catch {
    return '';
  }
}
function steamTitle(manifest, id, folder) {
  const field = (name) => new RegExp('^\\s*"' + name + '"\\s+"([^"\\r\\n]+)"', 'mi').exec(manifest)?.[1];
  if (field('appid') !== id || (folder && field('installdir') !== folder)) return '';
  const name = tidy(field('name'));
  return /[\\/]|^Steam (?:Linux Runtime|Client|Play|Cloud)|^Proton\b|^Steamworks Common/i.test(name)
    ? ''
    : name.slice(0, 60);
}
async function windowsSteam(call, read) {
  const exe = path.win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe');
  const get = async (name) => call(exe, ['query', 'HKCU\\Software\\Valve\\Steam', '/v', name]);
  const hex = /RunningAppID\s+REG_DWORD\s+(0x[\da-f]+)/i.exec(await get('RunningAppID'))?.[1];
  const id = Number(hex);
  if (!id) return '';
  const root = /SteamPath\s+REG_SZ\s+([^\r\n]+)/i.exec(await get('SteamPath'))?.[1]?.trim();
  if (!root || !/^[A-Za-z]:[\\/]/.test(root)) return '';
  const apps = (dir) => path.win32.join(dir, 'steamapps');
  const vdf = await read(path.win32.join(apps(root), 'libraryfolders.vdf'));
  const libraries = new Set([root]);
  for (const [, dir] of vdf.matchAll(/"path"\s+"([A-Za-z]:[\\/][^"\r\n]+)"/gi)) {
    if (libraries.size >= 16) break;
    libraries.add(dir.replaceAll('\\\\', '\\'));
  }
  for (const dir of libraries) {
    const text = await read(path.win32.join(apps(dir), 'appmanifest_' + id + '.acf'));
    const title = steamTitle(text, String(id));
    if (title) return title;
  }
  return '';
}
const libraryCache = new Map();
async function linuxSteam(processes, read) {
  // ps est limité à la session de l'utilisateur. Les liens ne sont pas suivis.
  const seen = new Set();
  for (let i = 0; i < Math.min(1024, processes.length); i += 32) {
    const paths = await Promise.all(
      processes.slice(i, i + 32).map(async ({ pid, name }) => {
        const target = /\.exe$/i.test(name) ? 'cwd' : 'exe';
        try {
          return await fs.readlink('/proc/' + pid + '/' + target);
        } catch {
          return '';
        }
      }),
    );
    for (const file of paths) {
      const match = /^(\/.*?\/steamapps)\/common\/([^/]+)(?:\/|$)/.exec(file);
      if (!match || seen.has(match[0])) continue;
      seen.add(match[0]);
      const [, base, folder] = match;
      const cached = libraryCache.get(base);
      if (!cached || cached.expiry < Date.now()) {
        const names = new Map();
        const files = (await fs.readdir(base)).filter((f) => /^appmanifest_\d+\.acf$/.test(f)).slice(0, 2000);
        for (let j = 0; j < files.length; j += 12)
          await Promise.all(
            files.slice(j, j + 12).map(async (f) => {
              const text = await read(path.join(base, f));
              const dir = /^\s*"installdir"\s+"([^"\r\n]+)"/im.exec(text)?.[1];
              if (dir) names.set(dir, steamTitle(text, f.slice(12, -4), dir));
            }),
          );
        if (libraryCache.size >= 16) libraryCache.delete(libraryCache.keys().next().value);
        libraryCache.set(base, { expiry: Date.now() + 180000, names });
      }
      const title = libraryCache.get(base).names.get(folder);
      if (title) return title;
    }
  }
  return '';
}
async function currentGame(platform = process.platform, call = run, custom = [], read = localText) {
  const known = gameMap(custom);
  try {
    const rows =
      platform === 'linux'
        ? await call('/usr/bin/ps', [
            '-U',
            String(process.getuid()),
            '--no-headers',
            '-o',
            'pid=',
            '-o',
            'comm=',
            '--sort=-start_time',
          ])
        : platform === 'win32'
          ? await call(path.win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tasklist.exe'), [
              '/FO',
              'CSV',
              '/NH',
              '/FI',
              'USERNAME eq ' + require('node:os').userInfo().username,
            ])
          : '';
    const processes = [];
    for (const row of rows.split(/\r?\n/)) {
      const match = platform === 'linux' && /^\s*(\d+)\s+(.+)$/.exec(row);
      if (match) processes.push({ pid: match[1], name: match[2] });
      const raw = platform === 'win32' ? /^"([^"]+)"/.exec(row)?.[1] : match ? match[2].trim() : row.trim();
      const title = known.get(raw?.toLowerCase().replace(/\.exe$/, ''));
      if (title) return title;
    }
    if (platform === 'win32') return await windowsSteam(call, read);
    if (platform === 'linux') return await linuxSteam(processes, read);
  } catch {}
  return '';
}
module.exports = { nowPlaying, currentGame, albumURL };
