// MARSAD desktop shell (Windows + Mac). Loads the same web build as the browser and Android.
// After install (and after each update) a short setup screen plays first: stars fly up,
// the telescope swings up, MARSAD loads — then the app opens.
const { app, BrowserWindow, shell, ipcMain, systemPreferences } = require('electron');
const google = require('./google.cjs');
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch { /* dev without the updater */ }
const path = require('path');
const fs = require('fs');

const stamp = () => path.join(app.getPath('userData'), 'setup-done.json');
function needsSetup() {
  try { return JSON.parse(fs.readFileSync(stamp(), 'utf8')).version !== app.getVersion(); } catch { return true; }
}
function markSetup() {
  try { fs.writeFileSync(stamp(), JSON.stringify({ version: app.getVersion(), at: new Date().toISOString() })); } catch { /* ignore */ }
}

function createMain() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1024, minHeight: 680,
    backgroundColor: '#05061A', title: 'MARSAD', autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  // Links to the outside world (sheets, gmail) open in the user's browser, not inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.once('ready-to-show', () => win.show());
  if (process.env.MARSAD_DEV_URL) win.loadURL(process.env.MARSAD_DEV_URL);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  return win;
}

function createSetup() {
  return new Promise(resolve => {
    const setup = new BrowserWindow({
      width: 760, height: 460, frame: false, resizable: false, center: true,
      backgroundColor: '#05061A', title: 'Setting up MARSAD', show: false,
      webPreferences: { preload: path.join(__dirname, 'setup-preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    let done = false;
    const finish = () => { if (done) return; done = true; markSetup(); resolve(setup); };
    ipcMain.once('setup:finished', finish);
    setup.once('closed', finish);
    setup.once('ready-to-show', () => setup.show());
    setup.loadFile(path.join(__dirname, 'setup.html'));
  });
}

// Google sign-in and tokens live in the main process; the page only asks for them.
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('g:signIn', () => google.signIn());
ipcMain.handle('g:signOut', () => google.signOut());
ipcMain.handle('g:status', () => google.status());
ipcMain.handle('g:idToken', () => google.idToken());
ipcMain.handle('g:accessToken', () => google.accessToken());
ipcMain.handle('g:backendUrl', () => google.backendUrl());

// Reports → PDF on this computer (well under a second, instead of a round trip to Google).
// The HTML is MARSAD's own report page; it is opened in a hidden window with scripts off, then printed.
let pdfWin = null, pdfQueue = Promise.resolve();
ipcMain.handle('pdf:make', (_e, html) => (pdfQueue = pdfQueue.catch(() => {}).then(async () => {
  if (typeof html !== 'string' || html.length > 8e6) throw new Error('Report too large');
  if (!pdfWin || pdfWin.isDestroyed()) pdfWin = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { javascript: false, sandbox: true, contextIsolation: true } });
  const file = path.join(app.getPath('temp'), 'marsad-report.html');
  fs.writeFileSync(file, html.replace(/<script[\s\S]*?<\/script>/gi, ''), 'utf8');
  await pdfWin.loadFile(file);
  const buf = await pdfWin.webContents.printToPDF({ pageSize: 'A4', printBackground: true });
  try { fs.unlinkSync(file); } catch { /* fine */ }
  return buf.toString('base64');
})));

// Voice: macOS asks once for the microphone (Windows uses its own privacy switch).
// Asked at most once per run, so the system dialog never repeats. Same as GIE Pulse.
let micAsk = null;
ipcMain.handle('voice:mic', async () => {
  if (process.platform !== 'darwin') return true;
  const st = systemPreferences.getMediaAccessStatus('microphone');
  if (st === 'granted') return true;
  if (st === 'denied' || st === 'restricted') return false;
  if (!micAsk) micAsk = systemPreferences.askForMediaAccess('microphone').finally(() => { setTimeout(() => { micAsk = null; }, 3000); });
  return micAsk;
});
ipcMain.handle('mac:openMicSettings', () => shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone'));

// ---------- updates ----------
// Windows: electron-updater downloads quietly and installs when the app closes.
// Mac: the app is not signed by Apple, so it cannot replace itself. It checks the latest release
// and shows a bar; one click downloads the new dmg (same way as GIE Pulse).
const DOWNLOADS = 'ahmedemad-ui/MARSAD-downloads';
let macUpdate = null;
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function checkMacUpdate() {
  try {
    const r = await fetch(`https://api.github.com/repos/${DOWNLOADS}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;
    const rel = await r.json();
    const latest = String(rel.tag_name || '').replace(/^v/, '');
    const dmg = (rel.assets || []).find(a => a.name === 'MARSAD-mac.dmg');
    if (!latest || !dmg || !newer(latest, app.getVersion())) return;
    macUpdate = { version: latest, url: dmg.browser_download_url };
    if (!upd || upd.version !== latest) tell({ version: latest, state: 'available', percent: 0 });
  } catch { /* offline: try again later */ }
}
// One update state for both systems, shown as a bar in the app:
//   { version, state: 'available' | 'downloading' | 'ready' | 'error', percent, os }
// Windows: downloads by itself → "Restart now" installs it. Mac: "Download" saves the dmg with a progress bar and opens it.
let upd = null;
const tell = patch => { upd = { ...(upd || {}), ...patch, os: process.platform }; BrowserWindow.getAllWindows().forEach(w => w.webContents.send('update:available', upd)); };
ipcMain.handle('update:get', () => upd);
ipcMain.handle('update:install', () => { if (process.platform !== 'darwin' && autoUpdater && upd?.state === 'ready') { setImmediate(() => autoUpdater.quitAndInstall(false, true)); return true; } return false; });
let macDl = null;
ipcMain.handle('update:download', async () => {
  if (process.platform !== 'darwin') return false;
  if (!macUpdate || !macUpdate.url.startsWith('https://github.com/' + DOWNLOADS + '/')) return false;
  if (macDl) return macDl;
  macDl = (async () => {
    try {
      tell({ state: 'downloading', percent: 0 });
      const r = await fetch(macUpdate.url);
      if (!r.ok || !r.body) throw new Error('download ' + r.status);
      const total = +r.headers.get('content-length') || 0, out = path.join(app.getPath('downloads'), `MARSAD-${macUpdate.version}.dmg`);
      const ws = fs.createWriteStream(out); let got = 0, lastPct = -1;
      for await (const chunk of r.body) { ws.write(Buffer.from(chunk)); got += chunk.length; const pc = total ? Math.floor(got / total * 100) : 0; if (pc !== lastPct) { lastPct = pc; tell({ state: 'downloading', percent: pc }); } }
      await new Promise(res => ws.end(res));
      tell({ state: 'ready', percent: 100, file: out });
      shell.openPath(out); // mounts the dmg: drag MARSAD to Applications
      return true;
    } catch (e) { tell({ state: 'error', error: String(e.message || e) }); shell.openExternal(macUpdate.url); return false; }
    finally { macDl = null; }
  })();
  return macDl;
});
ipcMain.handle('update:open', () => { if (upd?.file) shell.openPath(upd.file); });

// One app at a time.
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });

app.whenReady().then(async () => {
  if (app.isPackaged && process.platform === 'darwin') { setTimeout(checkMacUpdate, 8000); setInterval(checkMacUpdate, 4 * 3600 * 1000); }
  else if (app.isPackaged && autoUpdater) {
    autoUpdater.autoDownload = true; autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('update-available', i => tell({ version: i.version, state: 'downloading', percent: 0 }));
    autoUpdater.on('download-progress', pr => tell({ state: 'downloading', percent: Math.floor(pr.percent || 0) }));
    autoUpdater.on('update-downloaded', i => tell({ version: i.version, state: 'ready', percent: 100 }));
    autoUpdater.on('error', e => { if (upd) tell({ state: 'error', error: String(e?.message || e) }); });
    autoUpdater.checkForUpdates().catch(() => {});
    setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 2 * 3600 * 1000);
  }
  if (needsSetup()) {
    inSetup = true;
    const setup = await createSetup();
    inSetup = false;
    const main = createMain();
    // macOS can treat a window that opens under another one as covered and stop drawing it. Keep it drawing until the setup window is
    // gone, then bring it to the front and ask for a fresh picture.
    main.webContents.setBackgroundThrottling(false);
    setup.once('closed', () => { if (main.isDestroyed()) return; main.show(); main.focus(); main.webContents.invalidate(); setTimeout(() => { if (!main.isDestroyed()) { main.webContents.invalidate(); main.webContents.setBackgroundThrottling(true); } }, 9000); });
    main.once('ready-to-show', () => { if (!setup.isDestroyed()) setup.close(); });
  } else {
    createMain();
  }
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMain(); });
});

let inSetup = false;
app.on('window-all-closed', () => { if (!inSetup && process.platform !== 'darwin') app.quit(); });
