'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kumoDesktop', {
  online: process.argv.includes('--kumo-online'),
  switchMode: () => ipcRenderer.invoke('kumo:mode'),
  request: (action, input) => ipcRenderer.invoke('kumo:request', action, input),
  onEvent: (handler) => ipcRenderer.on('kumo:event', (_, event) => handler(event)),
  nowPlaying: (art) => ipcRenderer.invoke('kumo:now-playing', art === true),
  currentGame: (titles) => ipcRenderer.invoke('kumo:current-game', titles),
  smtp: (operation, config) => ipcRenderer.invoke('kumo:smtp', operation, config),
  network: (action) => ipcRenderer.invoke('kumo:network', action),
  update: (apply) => ipcRenderer.invoke('kumo:update', apply),
});
