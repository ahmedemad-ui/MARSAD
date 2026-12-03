// Tells the web app it runs on desktop. Nothing from Node is exposed.
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('marsadShell', { platform: process.platform, desktop: true });
