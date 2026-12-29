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
  if (!id) return null;
  const root = /SteamPath\s+REG_SZ\s+([^\r\n]+)/i.exec(await get('SteamPath'))?.[1]?.trim();
  if (!root || !/^[A-Za-z]:[\\/]/.test(root)) return null;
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
    if (title) return { title, appid: id, roots: [root] };
  }
  return null;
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
              if (dir) names.set(dir, { title: steamTitle(text, f.slice(12, -4), dir), appid: Number(f.slice(12, -4)) });
            }),
          );
        if (libraryCache.size >= 16) libraryCache.delete(libraryCache.keys().next().value);
        libraryCache.set(base, { expiry: Date.now() + 180000, names });
      }
      const found = libraryCache.get(base).names.get(folder);
      if (found?.title) return { ...found, roots: [path.dirname(base)] };
    }
    // Hors de Steam : un programme lancé depuis un dossier de jeux connu porte le nom de son dossier.
    for (const file of paths) {
      const title = folderGame(file);
      if (title) return { title };
    }
  }
  return null;
}
// Dossiers où les autres lanceurs rangent les jeux. Seul le nom du dossier du jeu est retenu.
const shelf = /^(?:games|jeux|heroic|gog games|epic games|ea games|riot games|xboxgames|apps)$/i;
const tools = /launcher|heroic|lutris|prefix|proton|wine|redist|directx|tools?$|crash|updater|helper|client|galaxy|online services|^epic|^logs?$|runtime|content$/i;
function folderGame(file) {
  const parts = String(file || '').split(/[\\/]/);
  for (let i = parts.length - 2; i > 0; i--) {
    if (!shelf.test(parts[i]) || (/^apps$/i.test(parts[i]) && !/^itch$/i.test(parts[i - 1]))) continue;
    const name = parts[i + 1];
    if (!name || shelf.test(name) || tools.test(name)) return '';
    const title = tidy(name.replace(/_+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s*[\[(].*$/, '').replace(/\.(?:exe|x86_64|appimage)$/i, ''));
    return title.length > 1 ? title.slice(0, 60) : '';
  }
  return '';
}
// Windows : les chemins demandent PowerShell, plus lent. Un relevé toutes les vingt secondes au plus.
let folders = { time: 0, value: null };
async function windowsFolders(call) {
  if (Date.now() - folders.time < 20000) return folders.value;
  const exe = path.win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const list = await call(exe, ['-NoProfile', '-NonInteractive', '-Command', 'Get-Process | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { $_.Path }']).catch(() => '');
  const title = list.split(/\r?\n/).map(folderGame).find(Boolean);
  folders = { time: Date.now(), value: title ? { title } : null };
  return folders.value;
}
const currentGame = async (...args) => (await gameInfo(...args))?.title || '';
async function gameInfo(platform = process.platform, call = run, custom = [], read = localText) {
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
      if (title) {
        // Le nom suffit ; Steam ajoute son image si le même jeu vient de lui.
        const steam = platform === 'linux' ? await linuxSteam(processes, read).catch(() => null) : platform === 'win32' && call === run ? await windowsSteam(call, read).catch(() => null) : null;
        return steam?.title === title ? steam : { title };
      }
    }
    if (platform === 'win32') return (await windowsSteam(call, read)) || (call === run ? await windowsFolders(call) : null);
    if (platform === 'linux') return await linuxSteam(processes, read);
  } catch {}
  return null;
}
// Jaquette du jeu : lue dans le cache local de Steam, jamais demandée à un site.
const covers = new Map();
async function gameArt(info, nativeImage, home = require('node:os').homedir()) {
  if (!info?.appid || !nativeImage) return '';
  if (covers.has(info.appid)) return covers.get(info.appid);
  const roots = [...(info.roots || []), ...['.local/share/Steam', '.steam/steam', '.steam/root', '.var/app/com.valvesoftware.Steam/.local/share/Steam', 'snap/steam/common/.local/share/Steam'].map((x) => path.join(home, x))];
  let art = '';
  for (const root of new Set(roots)) {
    const cache = path.join(root, 'appcache', 'librarycache'), found = [];
    const look = async (dir, deep) => {
      for (const e of (await fs.readdir(dir, { withFileTypes: true }).catch(() => [])).slice(0, 60))
        if (e.isDirectory() && deep) await look(path.join(dir, e.name), deep - 1);
        else if (/^(?:library_600x900|library_capsule|header|library_header)\.(?:jpg|png)$/.test(e.name)) found.push(path.join(dir, e.name));
    };
    await look(path.join(cache, String(info.appid)), 1);
    for (const kind of ['library_600x900', 'header']) found.push(path.join(cache, info.appid + '_' + kind + '.jpg'));
    found.sort((a, b) => /header/.test(a) - /header/.test(b));
    for (const file of found)
      try {
        if ((await fs.stat(file)).size > 4e6) continue;
        const image = nativeImage.createFromPath(file), { width, height } = image.getSize();
        if (!width || !height) continue;
        // Carré pris en haut de la jaquette, là où se trouve le plus souvent le dessin.
        const side = Math.min(width, height), square = image.crop({ x: Math.floor((width - side) / 2), y: 0, width: side, height: side }).resize({ width: 112, height: 112, quality: 'best' });
        for (const q of [82, 65, 45]) {
          const url = 'data:image/jpeg;base64,' + square.toJPEG(q).toString('base64');
          if (url.length <= 24000) {
            art = url;
            break;
          }
        }
        if (art) break;
      } catch {}
    if (art) break;
  }
  if (covers.size > 40) covers.delete(covers.keys().next().value);
  covers.set(info.appid, art);
  return art;
}
module.exports = { nowPlaying, currentGame, gameInfo, gameArt, folderGame, albumURL };
