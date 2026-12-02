'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');
const { pathToFileURL } = require('url');
const { createStore } = require('./store');
const { createMetadata } = require('./metadata');
const { createImages } = require('./images');
const { createLauncher, parseTaskList } = require('./launcher');
const { createApi } = require('./api');

protocol.registerSchemesAsPrivileged([{ scheme: 'ludo', privileges: { standard: true, secure: true } }]);

let window = null;

function send(channel, payload) {
  if (window && !window.isDestroyed()) window.webContents.send(channel, payload);
}

function createWindow() {
  window = new BrowserWindow({
    width: 1400,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#12171f',
    title: 'Ludoteca',
    icon: path.join(__dirname, '../../build/icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#10151d', symbolColor: '#b8c4d6', height: 40 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  window.loadFile(path.join(__dirname, '../renderer/index.html'));
  // L'interfaccia non deve mai navigare altrove o aprire altre finestre.
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

function start() {
  Menu.setApplicationMenu(null);
  const store = createStore(app.getPath('userData'));
  const metadata = createMetadata((url, options) => net.fetch(url, options));
  const images = createImages(store.imagesDir, metadata.request);

  let apiRef;
  let minimized = false;
  const launcher = createLauncher({
    spawn,
    exists: (file) => fs.existsSync(file),
    readText: (file) => fs.readFileSync(file, 'utf8'),
    readShortcut: (file) => {
      try { return shell.readShortcutLink(file); } catch { return null; }
    },
    openUrl: (url) => shell.openExternal(url),
    listProcesses: () =>
      new Promise((resolve, reject) => {
        execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (error, out) =>
          error ? reject(error) : resolve(parseTaskList(out))
        );
      }),
    onEnd: (gameId, seconds, note) => {
      const game = store.data.games.find((g) => g.id === gameId);
      try {
        if (game) store.patchGame(gameId, { playSeconds: game.playSeconds + seconds });
      } catch (error) {
        send('notice', `Non sono riuscita a salvare le ore di gioco (${error.message}).`);
      }
      if (note) send('notice', note);
      // Il launcher rimuove la sessione prima di chiamare questa funzione.
      apiRef?.changed();
      if (minimized && !launcher.running().length && window && !window.isDestroyed()) {
        minimized = false;
        window.restore();
      }
    },
    onError: (gameId, message) => send('launch-error', message)
  });

  const emit = (channel, payload) => {
    if (channel === 'minimize') {
      minimized = launcher.running().length > 0;
      if (minimized) window?.minimize();
      return;
    }
    send(channel, payload);
  };

  const dialogs = {
    async openFile(options) {
      const result = await dialog.showOpenDialog(window, { ...options, properties: ['openFile', 'dontAddToRecent'] });
      return result.canceled ? null : result.filePaths[0];
    },
    async openFolder(options) {
      const result = await dialog.showOpenDialog(window, { ...options, properties: ['openDirectory', 'createDirectory'] });
      return result.canceled ? null : result.filePaths[0];
    },
    async confirm(message) {
      const result = await dialog.showMessageBox(window, { type: 'warning', message, buttons: ['Annulla', 'Continua'], defaultId: 0, cancelId: 0 });
      return result.response === 1;
    }
  };

  apiRef = createApi({ store, metadata, images, launcher, dialogs, shell, emit });

  ipcMain.handle('ludoteca', async (event, method, args) => {
    if (event.sender !== window?.webContents) return { error: 'Richiesta rifiutata' };
    if (!Object.prototype.hasOwnProperty.call(apiRef.api, method)) return { error: 'Operazione sconosciuta' };
    try {
      return { value: await apiRef.api[method](args || {}) };
    } catch (error) {
      return { error: error.message };
    }
  });

  // ludo://img/<gioco>/<file> mostra le immagini salvate, e nient'altro.
  protocol.handle('ludo', (request) => {
    const url = new URL(request.url);
    const target = path.resolve(store.imagesDir, `.${decodeURIComponent(url.pathname)}`);
    if (url.host !== 'img' || !target.startsWith(path.resolve(store.imagesDir) + path.sep) || !fs.existsSync(target)) {
      return new Response('', { status: 404 });
    }
    return net.fetch(pathToFileURL(target).toString());
  });

  createWindow();
  app.on('before-quit', () => launcher.stopAll());
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.whenReady().then(start).catch((error) => {
    dialog.showErrorBox('Ludoteca non è riuscita ad avviarsi', String(error?.stack || error));
    app.exit(1);
  });
  app.on('window-all-closed', () => app.quit());
}
