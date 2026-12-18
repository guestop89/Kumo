'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kumoDesktop', {
  request: (action, input) => ipcRenderer.invoke('kumo:request', action, input),
  onEvent: (handler) => ipcRenderer.on('kumo:event', (_, event) => handler(event)),
  nowPlaying: () => ipcRenderer.invoke('kumo:now-playing'),
  smtp: (operation, config) => ipcRenderer.invoke('kumo:smtp', operation, config),
  network: (action) => ipcRenderer.invoke('kumo:network', action),
  update: (apply) => ipcRenderer.invoke('kumo:update', apply),
});
