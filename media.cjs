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
function track(title, artist) {
  title = tidy(title);
  return title ? { title, artist: tidy(artist) } : null;
}
async function run(command, args) {
  const { stdout } = await exec(command, args, {
    windowsHide: true,
    timeout: 4200,
    maxBuffer: 131072,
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
      '{{status}}\t{{title}}\t{{artist}}',
    ]);
    for (const row of rows.split('\n')) {
      const [status, title, artist] = row.split('\t');
      if (status === 'Playing' && tidy(title)) return track(title, artist);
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
        const current = track(info['xesam:title']?.data, Array.isArray(artist) ? artist.join(', ') : artist);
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
    @{title=$meta.Title;artist=$meta.Artist} | ConvertTo-Json -Compress
    break
  }
}`;
async function nowPlaying(platform = process.platform, call = run) {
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
      const info = JSON.parse(await call(exe, ['-NoProfile', '-NonInteractive', '-Command', windowsQuery]));
      return track(info.title, info.artist);
    }
  } catch {}
  return null;
}
module.exports = { nowPlaying };
