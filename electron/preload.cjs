// Tells the web app it runs on desktop, and gives it Google sign-in through the main process.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('marsadShell', {
  platform: process.platform,
  desktop: true,
  version: () => ipcRenderer.invoke('app:version'),
  mic: () => ipcRenderer.invoke('voice:mic'),
  openMicSettings: () => ipcRenderer.invoke('mac:openMicSettings'),
  update: {
    get: () => ipcRenderer.invoke('update:get'),
    download: () => ipcRenderer.invoke('update:download'),
    on: cb => ipcRenderer.on('update:available', (_e, u) => cb(u))
  },
  google: {
    signIn: () => ipcRenderer.invoke('g:signIn'),
    signOut: () => ipcRenderer.invoke('g:signOut'),
    status: () => ipcRenderer.invoke('g:status'),
    idToken: () => ipcRenderer.invoke('g:idToken'),
    accessToken: () => ipcRenderer.invoke('g:accessToken'),
    backendUrl: () => ipcRenderer.invoke('g:backendUrl')
  }
});
