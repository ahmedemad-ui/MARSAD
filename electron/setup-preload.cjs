// Lets the setup screen tell the app it has finished playing.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('marsadSetup', { finished: () => ipcRenderer.send('setup:finished') });
