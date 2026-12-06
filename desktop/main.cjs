'use strict';

const { app, BrowserWindow, session, shell, dialog, Menu } = require('electron');
const path = require('node:path');

const SITE = 'https://sendogram-app.vercel.app/';
const ORIGIN = new URL(SITE).origin;
const PARTITION = 'persist:sendogram';
const ICON = path.join(__dirname, 'assets', 'icon.png');
const PERMISSIONS = new Set(['notifications', 'media', 'fullscreen', 'clipboard-sanitized-write']);
let mainWindow;

function isTrusted(url) {
  try { return new URL(url).origin === ORIGIN; }
  catch { return false; }
}

function openExternal(url) {
  try {
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.username || target.password) return;
    shell.openExternal(target.href).catch(() => {});
  } catch {}
}

function configureSession(ses) {
  ses.setPermissionCheckHandler((contents, permission, requestingOrigin, details) =>
    Boolean(contents && isTrusted(contents.getURL()) && isTrusted(requestingOrigin)
      && PERMISSIONS.has(permission) && (!details?.embeddingOrigin || isTrusted(details.embeddingOrigin))));
  ses.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(Boolean(contents && isTrusted(contents.getURL()) &&
      isTrusted(details?.requestingUrl || details?.securityOrigin || '') &&
      details?.isMainFrame !== false && PERMISSIONS.has(permission)));
  });
}

function secureContents(contents) {
  contents.on('will-navigate', (event, url) => {
    if (isTrusted(url)) return;
    event.preventDefault();
    openExternal(url);
  });
  contents.on('will-redirect', (event, url) => {
    if (!isTrusted(url)) event.preventDefault();
  });
  contents.on('will-attach-webview', (event) => event.preventDefault());
  contents.setWindowOpenHandler(({ url }) => {
    if (isTrusted(url)) {
      return { action: 'allow', overrideBrowserWindowOptions: { webPreferences: {
        partition: PARTITION, nodeIntegration: false, contextIsolation: true,
        sandbox: true, webSecurity: true, allowRunningInsecureContent: false
      }}};
    }
    openExternal(url);
    return { action: 'deny' };
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    title: 'SendoGram',
    icon: ICON,
    width: 1200,
    height: 820,
    minWidth: 390,
    minHeight: 580,
    show: false,
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    webPreferences: {
      partition: PARTITION,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false
    }
  });
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
    mainWindow?.setTitle('SendoGram');
  });
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadURL(SITE).catch(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.show();
    dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: 'SendoGram',
      message: 'SendoGram could not connect. Check your internet connection.',
      buttons: ['Retry', 'Close'],
      defaultId: 0,
      cancelId: 1
    }).then(({ response }) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (response === 0) { mainWindow.close(); createWindow(); }
      else mainWindow.close();
    });
  });
}

app.setName('SendoGram');
app.setAppUserModelId('uz.sendogram.desktop');
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.on('web-contents-created', (_event, contents) => secureContents(contents));
  app.whenReady().then(() => {
    configureSession(session.fromPartition(PARTITION));
    Menu.setApplicationMenu(null);
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
