'use strict';

const fs = require('fs');
const path = require('path');

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const LOCAL_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
const MAX_BYTES = 20 * 1024 * 1024;

function createImages(imagesDir, request) {
  const gameDir = (gameId) => {
    if (!/^[a-z0-9-]+$/i.test(gameId)) throw new Error('Invalid game');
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
    // Tries the addresses in order and saves the first valid image.
    async download(gameId, kind, urls) {
      gameDir(gameId); // check the identifier right away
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
          continue; // address unavailable: try the next one
        }
        if (!buffer.length || buffer.length > MAX_BYTES) continue;
        // A write error (disk full, permissions) must not be hidden.
        return save(gameId, kind, TYPES[type], buffer);
      }
      return '';
    },

    copyLocal(gameId, kind, source) {
      const extension = path.extname(source).slice(1).toLowerCase();
      if (!LOCAL_EXTENSIONS.includes(extension)) throw new Error('Choose an image file (jpg, png, webp, gif)');
      if (fs.statSync(source).size > MAX_BYTES) throw new Error('Image too large (20 MB maximum)');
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
