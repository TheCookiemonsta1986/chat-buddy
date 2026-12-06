const { app, BrowserWindow, Menu, Tray, nativeImage, globalShortcut, shell, dialog, session } = require('electron');
const path = require('path');
app.setName('Chat Buddy');
app.setAppUserModelId('com.chatbuddy.app');
// Settings, personalities and avatars live in %APPDATA%\chat-buddy. Pin that folder, and carry over anything
// an earlier build may have saved under the display name, so nobody loses their settings.
const fs = require('fs');
const dataDir = path.join(app.getPath('appData'), 'chat-buddy'), altDir = path.join(app.getPath('appData'), 'Chat Buddy');
try {
  const a = path.join(altDir, 'config.json'), b = path.join(dataDir, 'config.json');
  if (fs.existsSync(a) && (!fs.existsSync(b) || fs.statSync(a).mtimeMs > fs.statSync(b).mtimeMs)) {
    fs.mkdirSync(dataDir, { recursive: true }); fs.cpSync(altDir, dataDir, { recursive: true, force: true });
  }
} catch {}
app.setPath('userData', dataDir);
process.env.DATA_DIR = dataDir;

if (!app.requestSingleInstanceLock()) app.exit(0);

let win, tray, quitting = false, srv, appliedHotkey = '', appliedLogin = null;
const hidden = process.argv.includes('--hidden');

function showWin() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }

function applySettings() {
  if (!srv) return;
  const c = srv.getCfg(), a = c.app || {};
  // start with Windows (the portable build starts from wherever the exe lives)
  const login = !!a.startWithWindows;
  if (login !== appliedLogin) {
    appliedLogin = login;
    try { app.setLoginItemSettings({ openAtLogin: login, path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: a.startMinimized ? ['--hidden'] : [] }); } catch {}
  }
  // panic hotkey
  const key = (c.panic || {}).hotkey || '';
  if (key !== appliedHotkey) {
    appliedHotkey = key;
    try { globalShortcut.unregisterAll(); } catch {}
    let ok = false;
    if (key) { try { ok = globalShortcut.register(key, () => srv.panic('hotkey')); } catch { ok = false; } }
    srv.setHotkeyStatus({ ok: key ? ok : null, key });
  }
}

function buildTray() {
  try {
    const img = nativeImage.createFromPath(path.join(__dirname, 'icon256.png')).resize({ width: 18, height: 18 });
    tray = new Tray(img);
    tray.setToolTip('Chat Buddy');
    const menu = () => Menu.buildFromTemplate([
      { label: 'Open Chat Buddy', click: showWin },
      { type: 'separator' },
      { label: 'Panic: stop speaking and go quiet', click: () => srv.panic('tray') },
      { label: 'Quiet for 10 minutes', click: () => srv.setQuiet(10) },
      { label: 'End quiet mode', click: () => srv.setQuiet(0) },
      { type: 'separator' },
      { label: 'Quit', click: () => { quitting = true; app.quit(); } }
    ]);
    tray.setContextMenu(menu());
    tray.on('click', showWin);
  } catch {}
}

app.whenReady().then(() => {
  const { server, getPort } = srv = require('./server.js');
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media'));   // microphone / audio devices for listening
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'media');
  server.once('fatal', e => { dialog.showErrorBox('Chat Buddy', 'Could not start: ' + e.message); quitting = true; app.quit(); });
  server.once('listening', () => {
    const startHidden = hidden && (srv.getCfg().app || {}).startMinimized;
    win = new BrowserWindow({ width: 1180, height: 820, minWidth: 900, minHeight: 600, show: !startHidden, backgroundColor: '#15121d', title: 'Chat Buddy', icon: path.join(__dirname, 'icon.png'), webPreferences: { backgroundThrottling: false } });
    win.loadURL(`http://localhost:${getPort()}/`);
    win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
    win.on('close', e => {
      if (!quitting && (srv.getCfg().app || {}).closeToTray) { e.preventDefault(); win.hide(); }
    });
    buildTray();
    applySettings();
    srv.bus.on('cfg', applySettings);
  });
});
app.on('second-instance', showWin);
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch {} });
app.on('window-all-closed', () => app.quit());
