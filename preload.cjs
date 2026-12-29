'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kumoDesktop', {
  online: process.argv.includes('--kumo-online'),
  switchMode: () => ipcRenderer.invoke('kumo:mode'),
  focus: () => ipcRenderer.invoke('kumo:focus'),
  server: (url) => ipcRenderer.invoke('kumo:server', url),
  request: (action, input) => ipcRenderer.invoke('kumo:request', action, input),
  part: (file, offset, bytes) => ipcRenderer.invoke('kumo:part', file, offset, bytes),
  onEvent: (handler) => ipcRenderer.on('kumo:event', (_, event) => handler(event)),
  nowPlaying: (art) => ipcRenderer.invoke('kumo:now-playing', art === true),
  currentGame: (titles) => ipcRenderer.invoke('kumo:current-game', titles),
  game: (titles, art) => ipcRenderer.invoke('kumo:game', titles, art === true),
  smtp: (operation, config) => ipcRenderer.invoke('kumo:smtp', operation, config),
  network: (action) => ipcRenderer.invoke('kumo:network', action),
  shell: (action, value) => ipcRenderer.invoke('kumo:shell', action, value),
  update: (apply) => ipcRenderer.invoke('kumo:update', apply),
});
