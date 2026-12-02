'use strict';

const fs = require('fs');
const path = require('path');

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const LOCAL_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
const MAX_BYTES = 20 * 1024 * 1024;

function createImages(imagesDir, request) {
  const gameDir = (gameId) => {
    if (!/^[a-z0-9-]+$/i.test(gameId)) throw new Error('Gioco non valido');
    return path.join(imagesDir, gameId);
  };

  function removeKind(dir, kind) {
    if (!fs.existsSync(dir)) return;
    for (const file of fs.readdirSync(dir)) {
      if (file.startsWith(`${kind}-`)) fs.rmSync(path.join(dir, file), { force: true });
    }
  }

  function save(gameId, kind, extension, buffer) {
    const dir = gameDir(gameId);
    fs.mkdirSync(dir, { recursive: true });
    removeKind(dir, kind);
    const name = `${kind}-${Date.now()}.${extension}`;
    fs.writeFileSync(path.join(dir, name), buffer);
    return `${gameId}/${name}`;
  }

  return {
    // Prova gli indirizzi in ordine e salva la prima immagine valida.
    async download(gameId, kind, urls) {
      gameDir(gameId); // controlla subito l'identificativo
      for (const url of (urls || []).slice(0, 40)) {
        if (!/^https:\/\//i.test(url)) continue;
        let type;
        let buffer;
        try {
          const response = await request(url);
          type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
          if (!TYPES[type]) continue;
          buffer = Buffer.from(await response.arrayBuffer());
        } catch {
          continue; // indirizzo non disponibile: si prova il successivo
        }
        if (!buffer.length || buffer.length > MAX_BYTES) continue;
        // Un errore di scrittura (disco pieno, permessi) non va nascosto.
        return save(gameId, kind, TYPES[type], buffer);
      }
      return '';
    },

    copyLocal(gameId, kind, source) {
      const extension = path.extname(source).slice(1).toLowerCase();
      if (!LOCAL_EXTENSIONS.includes(extension)) throw new Error('Scegli un file immagine (jpg, png, webp, gif)');
      if (fs.statSync(source).size > MAX_BYTES) throw new Error('Immagine troppo grande (massimo 20 MB)');
      return save(gameId, kind, extension, fs.readFileSync(source));
    },

    remove(gameId, kind) {
      const dir = gameDir(gameId);
      if (kind) removeKind(dir, kind);
      else fs.rmSync(dir, { recursive: true, force: true });
    }
  };
}

module.exports = { createImages };
