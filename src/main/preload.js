'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const EVENTS = new Set(['state', 'progress', 'launch-error', 'notice']);

contextBridge.exposeInMainWorld('cartridge', {
  async call(method, args) {
    const reply = await ipcRenderer.invoke('cartridge', method, args || {});
    if (reply.error) throw new Error(reply.error);
    return reply.value;
  },
  on(event, callback) {
    if (EVENTS.has(event)) ipcRenderer.on(event, (_, payload) => callback(payload));
  }
});
