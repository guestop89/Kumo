'use strict';
// Quelle fenêtre est devant ? L'affichage en jeu se cache quand on quitte le jeu, et se place sur son écran.
// Seuls le programme et la place de la fenêtre sont lus, jamais son titre. Rien ne quitte l'appareil.
const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

const seen = `$ErrorActionPreference='Stop'
Add-Type @'
using System;using System.Runtime.InteropServices;
public class K{[StructLayout(LayoutKind.Sequential)]public struct R{public int L,T,R2,B;}
[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
[DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,out R r);
[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();}
'@
[void][K]::SetProcessDPIAware();$old=''
while($true){$h=[K]::GetForegroundWindow();$p=0;[void][K]::GetWindowThreadProcessId($h,[ref]$p);$r=New-Object K+R;[void][K]::GetWindowRect($h,[ref]$r)
$f='';try{$f=(Get-Process -Id $p).Path}catch{}
$now="$p|$($r.L)|$($r.T)|$($r.R2)|$($r.B)|$f";if($now -ne $old){[Console]::Out.WriteLine($now);$old=$now}
if([Console]::In.Peek() -eq -2){exit};Start-Sleep -Milliseconds 600}`;

// Programmes qu'on met souvent en plein écran sans que ce soient des jeux.
const others = /^(?:firefox|librewolf|zen|waterfox|chrome|chromium|google-chrome|brave|msedge|opera|vivaldi|vlc|mpv|obs|obs64|explorer|plasmashell|kwin|gnome-shell|steamwebhelper|steam|code|discord|spotify|kumo|electron|powerpnt|soffice|okular|evince|konsole|kitty|alacritty|gamescope-session)/i;
const inGameFolder = (file, folderGame) => /[\\/]steamapps[\\/]common[\\/]/i.test(file || '') || !!folderGame(file);

function create({ screen, pid = process.pid, platform = process.platform, folderGame, start = spawn, run = execFile, changed = () => {} }) {
  let child = null,
    last = null,
    active = '',
    retry = 0;
  const tell = (next) => {
    last = next;
    changed(next);
  };
  const call = (file, args) =>
    new Promise((done) => run(file, args, { timeout: 2000, maxBuffer: 200000, encoding: 'utf8' }, (error, out) => done(error ? '' : String(out))));
  const link = (p, name) => fs.readlink('/proc/' + p + '/' + name).catch(() => '');

  async function linux(id) {
    active = id;
    // Aucune fenêtre X11 devant : un programme Wayland. On ne peut pas savoir lequel.
    if (!id || /^0x0$/.test(id)) return tell({ known: false, game: false, own: false });
    const text = await call('/usr/bin/xprop', ['-id', id, 'WM_CLASS', '_NET_WM_PID', '_NET_WM_STATE']);
    if (active !== id) return;
    const owner = Number(/_NET_WM_PID\(CARDINAL\) = (\d+)/.exec(text)?.[1]) || 0,
      names = [...(/WM_CLASS\(STRING\) = (.+)/.exec(text)?.[1] || '').matchAll(/"([^"]*)"/g)].map((m) => m[1]),
      full = /_NET_WM_STATE_FULLSCREEN/.test(text);
    const files = owner ? await Promise.all([link(owner, 'exe'), link(owner, 'cwd')]) : [];
    if (active !== id) return;
    const own = owner === pid;
    const game = !own && (names.some((n) => /^steam_app_|^gamescope$/.test(n) || /\.exe$/i.test(n)) || files.some((f) => inGameFolder(f, folderGame)) || (full && !names.some((n) => others.test(n))));
    const at = screen.getCursorScreenPoint();
    tell({ known: true, game, own, x: at.x, y: at.y });
  }
  function windows(line) {
    const [owner, l, t, r, b, ...rest] = line.trim().split('|');
    if (!/^\d+$/.test(owner)) return;
    const file = rest.join('|'),
      name = path.win32.basename(file).replace(/\.exe$/i, ''),
      [x0, y0, x1, y1] = [l, t, r, b].map(Number),
      own = Number(owner) === pid;
    // Les mesures de Windows sont en pixels réels, celles d'Electron tiennent compte du zoom de l'écran.
    const mid = { x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2) },
      point = screen.screenToDipPoint ? screen.screenToDipPoint(mid) : mid,
      display = screen.getDisplayNearestPoint(point),
      s = display.scaleFactor || 1,
      full = x1 - x0 >= display.bounds.width * s - 2 && y1 - y0 >= display.bounds.height * s - 2;
    tell({ known: true, own, game: !own && (inGameFolder(file, folderGame) || (full && !!name && !others.test(name))), ...point });
  }
  function watch(on) {
    if (!on) {
      clearTimeout(retry);
      retry = 0;
      child?.kill();
      child = null;
      last = null;
      active = '';
      return;
    }
    if (child || retry) return;
    const win = platform === 'win32';
    if (!win && (platform !== 'linux' || !process.env.DISPLAY)) return;
    const mine = (child = win
      ? start(path.win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', seen], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
      : start('/usr/bin/xprop', ['-root', '-spy', '_NET_ACTIVE_WINDOW'], { stdio: ['ignore', 'pipe', 'ignore'] }));
    let rest = '';
    mine.stdout.setEncoding('utf8');
    mine.stdout.on('data', (text) => {
      if (child !== mine) return;
      const lines = (rest + text).slice(-8000).split(/\r?\n/);
      rest = lines.pop();
      const line = lines.filter(Boolean).at(-1);
      if (!line) return;
      if (win) windows(line);
      else linux(/(0x[\da-f]+)/i.exec(line)?.[1] || '').catch(() => {});
    });
    const end = () => {
      if (child !== mine) return;
      child = null;
      last = null;
      // Outil absent ou arrêté : l'affichage se fie alors seulement au jeu lancé.
      retry = setTimeout(() => (retry = 0), 60000);
      retry.unref?.();
    };
    mine.on('error', end);
    mine.on('exit', end);
  }
  return { watch, get now() { return last; } };
}
module.exports = { create, others, inGameFolder };
