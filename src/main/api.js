'use strict';

// Tutte le operazioni che l'interfaccia può richiedere. Non dipende da Electron, così è verificabile.
const path = require('path');
const { newId, cleanOption } = require('./store');
const { scanRoms, readDiscHeader } = require('./roms');
const { PLATFORMS, TAGS, EMULATOR_PRESETS } = require('./constants');

const IMAGE_KINDS = ['cover', 'hero', 'logo'];
const EDITABLE = ['title', 'platform', 'favorite', 'collections', 'tags', 'tagsManual', 'launch'];

function createApi({ store, metadata, images, launcher, dialogs, shell, emit, imageBase = 'ludo://img/', pause = 1200 }) {
  const snapshot = () => ({
    ...store.data,
    running: launcher.running(),
    warning: store.warning,
    imageBase,
    constants: { platforms: PLATFORMS.map(({ id, label }) => ({ id, label })), tags: TAGS, presets: EMULATOR_PRESETS }
  });
  const changed = () => emit('state', snapshot());

  // Dati del disco, se il gioco usa una ROM Wii o GameCube.
  function discData(launch = []) {
    const rom = launch.find((o) => o.type === 'emulator' && o.path);
    if (!rom) return { romName: '', discId: '' };
    const romName = path.win32.basename(rom.path, path.win32.extname(rom.path));
    return { romName, discId: readDiscHeader(rom.path)?.discId || '' };
  }

  async function applyCandidate(gameId, candidate, { keepTitle = false } = {}) {
    const game = store.find(gameId);
    const result = await metadata.details(candidate, { platform: game.platform, romName: game.romName, gameId: game.discId });
    const downloaded = {};
    for (const kind of IMAGE_KINDS) downloaded[kind] = await images.download(gameId, kind, result.images[kind]);
    // Il gioco può essere stato modificato o eliminato durante lo scaricamento.
    let current;
    try {
      current = store.find(gameId);
    } catch (error) {
      images.remove(gameId);
      throw error;
    }
    const imagesNow = {};
    for (const kind of IMAGE_KINDS) {
      // Cambiando gioco, un'immagine vecchia non deve restare associata alle nuove informazioni.
      if (!downloaded[kind]) images.remove(gameId, kind);
      imagesNow[kind] = downloaded[kind];
    }
    return store.patchGame(gameId, {
      title: keepTitle ? current.title : result.title,
      info: result.info,
      tags: current.tagsManual ? current.tags : result.tags,
      images: imagesNow
    });
  }

  const api = {
    getState: async () => snapshot(),

    searchGames: async ({ query, platform }) => metadata.search(String(query || ''), platform),

    async addGame({ title, platform, launch, candidate, collections }) {
      const options = (launch || []).map(cleanOption).filter((o) => o.path);
      const game = store.addGame({ id: newId(), title, platform, collections, launch: options, ...discData(options) });
      let warning = '';
      if (candidate) {
        try {
          // Se l'utente ha scritto un titolo suo, resta quello.
          const custom = Boolean(title?.trim()) && title.trim() !== candidate.title;
          await applyCandidate(game.id, candidate, { keepTitle: custom });
        } catch (error) {
          warning = `Gioco aggiunto, ma non è stato possibile scaricare le informazioni (${error.message}). Puoi riprovare da "Modifica".`;
        }
      }
      changed();
      return { id: game.id, warning };
    },

    async refreshInfo({ id, candidate }) {
      await applyCandidate(id, candidate);
      changed();
    },

    async updateGame({ id, patch }) {
      const current = store.find(id);
      const safe = {};
      for (const key of EDITABLE) if (patch && key in patch) safe[key] = patch[key];
      if (patch && typeof patch.description === 'string') {
        safe.info = { ...current.info, description: patch.description, about: patch.description === current.info.description ? current.info.about : '' };
      }
      if (safe.launch) {
        safe.launch = safe.launch.map(cleanOption).filter((o) => o.path);
        Object.assign(safe, discData(safe.launch));
      }
      store.patchGame(id, safe);
      changed();
    },

    async deleteGame({ id }) {
      store.find(id);
      launcher.stopTracking(id);
      store.removeGame(id);
      images.remove(id);
      changed();
    },

    async chooseImage({ id, kind }) {
      if (!IMAGE_KINDS.includes(kind)) throw new Error('Tipo di immagine non valido');
      store.find(id);
      const file = await dialogs.openFile({ title: 'Scegli un’immagine', filters: [{ name: 'Immagini', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }] });
      if (!file) return false;
      const saved = images.copyLocal(id, kind, file);
      store.patchGame(id, { images: { ...store.find(id).images, [kind]: saved } });
      changed();
      return true;
    },

    async removeImage({ id, kind }) {
      if (!IMAGE_KINDS.includes(kind)) throw new Error('Tipo di immagine non valido');
      const game = store.find(id);
      images.remove(id, kind);
      store.patchGame(id, { images: { ...game.images, [kind]: '' } });
      changed();
    },

    async pickFile({ kind }) {
      const filters = {
        program: [{ name: 'Programmi e script', extensions: ['exe', 'bat', 'cmd', 'lnk', 'url'] }, { name: 'Tutti i file', extensions: ['*'] }],
        exe: [{ name: 'Programmi', extensions: ['exe'] }, { name: 'Tutti i file', extensions: ['*'] }],
        rom: [{ name: 'Tutti i file', extensions: ['*'] }]
      };
      return dialogs.openFile({ title: 'Seleziona il file', filters: filters[kind] || filters.rom });
    },

    pickFolder: async () => dialogs.openFolder({ title: 'Seleziona la cartella' }),

    async launchGame({ id, optionId }) {
      const game = store.find(id);
      const option = game.launch.find((o) => o.id === optionId) || game.launch[0];
      if (!option) throw new Error('Nessuna opzione di avvio configurata.');
      const emulator = store.data.emulators.find((e) => e.id === option.emulatorId);
      const previous = game.lastPlayed;
      store.patchGame(id, { lastPlayed: Date.now() });
      try {
        await launcher.launch(id, option, emulator);
      } catch (error) {
        store.patchGame(id, { lastPlayed: previous });
        changed();
        throw error;
      }
      changed();
      if (store.data.settings.minimizeOnLaunch) emit('minimize');
    },

    async stopTracking({ id }) {
      launcher.stopTracking(id);
      changed();
    },

    async showInFolder({ id, optionId }) {
      const option = store.find(id).launch.find((o) => o.id === optionId);
      if (!option || option.type === 'link' || !option.path) throw new Error('Nessun file da mostrare');
      shell.showItemInFolder(option.path);
    },

    async openWeb({ url }) {
      if (!/^https:\/\//i.test(url)) throw new Error('Indirizzo non valido');
      await shell.openExternal(url);
    },

    async saveEmulator({ emulator }) {
      const saved = store.saveEmulator(emulator);
      changed();
      return saved.id;
    },

    async deleteEmulator({ id }) {
      store.removeEmulator(id);
      changed();
    },

    async scanRoms({ emulatorId, folder }) {
      const emulator = store.data.emulators.find((e) => e.id === emulatorId);
      if (!emulator) throw new Error('Emulatore non trovato');
      const found = scanRoms(folder, emulator);
      store.saveEmulator({ ...emulator, romFolder: folder });
      const known = new Set(store.data.games.flatMap((g) => g.launch.map((o) => o.path.toLowerCase())));
      return found.map((rom) => ({ ...rom, already: known.has(rom.path.toLowerCase()) }));
    },

    async importRoms({ emulatorId, items, fetchInfo }) {
      const emulator = store.data.emulators.find((e) => e.id === emulatorId);
      if (!emulator) throw new Error('Emulatore non trovato');
      const summary = { added: 0, matched: 0 };
      const total = (items || []).length;
      for (const [index, item] of (items || []).entries()) {
        emit('progress', { done: index, total, label: item.title });
        const game = store.addGame({
          id: newId(), title: item.title, platform: item.platform, romName: item.romName, discId: item.discId,
          launch: [{ label: 'Gioca', type: 'emulator', path: item.path, emulatorId }]
        });
        summary.added += 1;
        if (fetchInfo) {
          try {
            const match = await metadata.autoMatch(item.title, item.platform);
            if (match) {
              await applyCandidate(game.id, match, { keepTitle: false });
              summary.matched += 1;
            } else {
              // Anche senza scheda, le copertine per console si possono cercare dal file.
              const cover = await images.download(game.id, 'cover', metadata.consoleCovers(item));
              if (cover) store.patchGame(game.id, { images: { cover } });
            }
          } catch { /* il gioco resta in libreria senza informazioni */ }
          // Pausa per non sovraccaricare i servizi gratuiti.
          if (index < total - 1) await new Promise((resolve) => setTimeout(resolve, pause));
        }
        changed();
      }
      emit('progress', null);
      changed();
      return summary;
    },

    async saveSettings({ settings }) {
      store.saveSettings(settings);
      changed();
    },

    async exportBackup() {
      const folder = await dialogs.openFolder({ title: 'Dove vuoi salvare il backup?' });
      return folder ? store.exportBackup(folder) : null;
    },

    async importBackup() {
      if (launcher.running().length) throw new Error('Chiudi i giochi in esecuzione prima di ripristinare.');
      const folder = await dialogs.openFolder({ title: 'Seleziona la cartella del backup' });
      if (!folder) return null;
      const ok = await dialogs.confirm('Il ripristino sostituisce la libreria attuale. Continuare?');
      if (!ok) return null;
      const count = store.importBackup(folder);
      changed();
      return count;
    },

    async openDataFolder() {
      await shell.openPath(store.dataDir);
    }
  };

  return { api, changed };
}

module.exports = { createApi };
