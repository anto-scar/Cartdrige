'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { PLATFORMS, TAGS } = require('./constants');

const PLATFORM_IDS = new Set(PLATFORMS.map((p) => p.id));
const TAG_IDS = new Set(TAGS.map((t) => t.id));
const OPTION_TYPES = new Set(['program', 'emulator', 'link']);

const newId = () => crypto.randomUUID();
const text = (value, max = 500) => (typeof value === 'string' ? value.slice(0, max) : '');
const list = (value, max = 30) =>
  Array.isArray(value) ? [...new Set(value.map((v) => text(v, 120).trim()).filter(Boolean))].slice(0, max) : [];
const identifier = (value) => (typeof value === 'string' && /^[a-z0-9-]{1,64}$/i.test(value) ? value : newId());

function cleanOption(raw = {}) {
  return {
    id: identifier(raw.id),
    label: text(raw.label, 60).trim() || 'Gioca',
    type: OPTION_TYPES.has(raw.type) ? raw.type : 'program',
    path: text(raw.path, 2000).trim().replace(/^"(.*)"$/, '$1'),
    args: text(raw.args, 2000),
    cwd: text(raw.cwd, 2000).trim().replace(/^"(.*)"$/, '$1'),
    emulatorId: text(raw.emulatorId, 64),
    processName: text(raw.processName, 120).trim(),
    runAsAdmin: Boolean(raw.runAsAdmin)
  };
}

const imagePath = (value) => (typeof value === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+\.[a-z]+$/i.test(value) ? value : '');
const webUrl = (value) => (typeof value === 'string' && /^https:\/\//i.test(value) ? value.slice(0, 2000) : '');

function cleanInfo(raw = {}) {
  return {
    description: text(raw.description, 8000),
    about: text(raw.about, 8000),
    developers: list(raw.developers),
    publishers: list(raw.publishers),
    releaseDate: text(raw.releaseDate, 40),
    genres: list(raw.genres),
    screenshots: (Array.isArray(raw.screenshots) ? raw.screenshots : [])
      .map((s) => ({ thumb: webUrl(s?.thumb), full: webUrl(s?.full) }))
      .filter((s) => s.thumb && s.full)
      .slice(0, 8),
    sources: (Array.isArray(raw.sources) ? raw.sources : [])
      .map((s) => ({ name: text(s?.name, 60), url: webUrl(s?.url) }))
      .filter((s) => s.url)
  };
}

function cleanGame(raw = {}) {
  return {
    id: identifier(raw.id),
    title: text(raw.title, 200).trim() || 'Gioco senza nome',
    platform: PLATFORM_IDS.has(raw.platform) ? raw.platform : 'other',
    addedAt: Number(raw.addedAt) || Date.now(),
    favorite: Boolean(raw.favorite),
    collections: list(raw.collections, 15),
    tags: list(raw.tags).filter((t) => TAG_IDS.has(t)),
    tagsManual: Boolean(raw.tagsManual),
    info: cleanInfo(raw.info),
    images: {
      cover: imagePath(raw.images?.cover),
      hero: imagePath(raw.images?.hero),
      logo: imagePath(raw.images?.logo)
    },
    launch: (Array.isArray(raw.launch) ? raw.launch : []).map(cleanOption).slice(0, 12),
    romName: text(raw.romName, 300),
    discId: text(raw.discId, 6),
    playSeconds: Math.max(0, Math.round(Number(raw.playSeconds) || 0)),
    lastPlayed: Number(raw.lastPlayed) || 0
  };
}

function cleanEmulator(raw = {}) {
  return {
    id: identifier(raw.id),
    preset: text(raw.preset, 30) || 'custom',
    name: text(raw.name, 80).trim() || 'Emulatore',
    path: text(raw.path, 2000).trim().replace(/^"(.*)"$/, '$1'),
    args: text(raw.args, 2000) || '"{rom}"',
    platforms: list(raw.platforms).filter((p) => PLATFORM_IDS.has(p)),
    extensions: list(raw.extensions, 40).map((e) => e.toLowerCase().replace(/^\*?\./, '')).filter((e) => /^[a-z0-9]+$/.test(e)),
    romFolder: text(raw.romFolder, 2000)
  };
}

function cleanLibrary(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.games)) throw new Error('File libreria non valido');
  return {
    version: 1,
    games: raw.games.map(cleanGame),
    emulators: (Array.isArray(raw.emulators) ? raw.emulators : []).map(cleanEmulator),
    settings: { minimizeOnLaunch: Boolean(raw.settings?.minimizeOnLaunch) }
  };
}

const emptyLibrary = () => ({ version: 1, games: [], emulators: [], settings: { minimizeOnLaunch: false } });

function createStore(dataDir) {
  const file = path.join(dataDir, 'library.json');
  const backup = `${file}.bak`;
  const imagesDir = path.join(dataDir, 'images');
  let warning = '';

  const read = (source) => cleanLibrary(JSON.parse(fs.readFileSync(source, 'utf8')));

  function load() {
    if (!fs.existsSync(file) && !fs.existsSync(backup)) return emptyLibrary();
    try {
      return read(file);
    } catch {
      // Il file rovinato viene conservato: non si sovrascrive mai senza una copia.
      if (fs.existsSync(file)) fs.copyFileSync(file, path.join(dataDir, `library.danneggiata-${Date.now()}.json`));
      try {
        const data = read(backup);
        warning = 'La libreria era danneggiata: è stata recuperata la copia precedente.';
        return data;
      } catch {
        warning = 'La libreria era danneggiata e non è stato possibile recuperarla. Il file originale è conservato nella cartella dati.';
        return emptyLibrary();
      }
    }
  }

  fs.mkdirSync(imagesDir, { recursive: true });
  let data = load();

  // Scrittura atomica: prima un file temporaneo, poi la sostituzione.
  function save() {
    const temp = `${file}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(data, null, 2), 'utf8');
    if (fs.existsSync(file)) {
      try { read(file); fs.copyFileSync(file, backup); } catch { /* non sovrascrive un backup valido */ }
    }
    // Antivirus e sincronizzazioni possono tenere il file per un istante: si riprova.
    for (let attempt = 0; ; attempt += 1) {
      try {
        fs.renameSync(temp, file);
        return;
      } catch (error) {
        if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error;
        const until = Date.now() + 60 * (attempt + 1);
        while (Date.now() < until) { /* attesa breve */ }
      }
    }
  }

  const find = (id) => {
    const game = data.games.find((g) => g.id === id);
    if (!game) throw new Error('Gioco non trovato');
    return game;
  };

  return {
    dataDir,
    imagesDir,
    get data() { return data; },
    get warning() { return warning; },
    find,
    save,
    addGame(raw) {
      const game = cleanGame(raw);
      data.games.push(game);
      save();
      return game;
    },
    patchGame(id, patch) {
      const current = find(id);
      const next = cleanGame({ ...current, ...patch, id: current.id });
      data.games[data.games.indexOf(current)] = next;
      save();
      return next;
    },
    removeGame(id) {
      find(id);
      data.games = data.games.filter((g) => g.id !== id);
      save();
    },
    saveEmulator(raw) {
      const emulator = cleanEmulator(raw);
      const index = data.emulators.findIndex((e) => e.id === emulator.id);
      if (index >= 0) data.emulators[index] = emulator;
      else data.emulators.push(emulator);
      save();
      return emulator;
    },
    removeEmulator(id) {
      data.emulators = data.emulators.filter((e) => e.id !== id);
      save();
    },
    saveSettings(settings) {
      data.settings = { minimizeOnLaunch: Boolean(settings?.minimizeOnLaunch) };
      save();
    },

    exportBackup(parentDir) {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const target = path.join(parentDir, `Ludoteca-backup-${stamp}`);
      fs.mkdirSync(target, { recursive: true });
      fs.writeFileSync(path.join(target, 'library.json'), JSON.stringify(data, null, 2), 'utf8');
      fs.cpSync(imagesDir, path.join(target, 'images'), { recursive: true });
      return target;
    },
    importBackup(sourceDir) {
      const source = path.join(sourceDir, 'library.json');
      if (!fs.existsSync(source)) throw new Error('In questa cartella non c’è un backup di Ludoteca');
      const imported = read(source);
      fs.writeFileSync(path.join(dataDir, `library.prima-del-ripristino-${Date.now()}.json`), JSON.stringify(data, null, 2));
      const images = path.join(sourceDir, 'images');
      if (fs.existsSync(images) && path.resolve(images) !== path.resolve(imagesDir)) {
        fs.cpSync(images, imagesDir, { recursive: true });
      }
      data = imported;
      save();
      return data.games.length;
    }
  };
}

module.exports = { createStore, cleanGame, cleanOption, newId };
