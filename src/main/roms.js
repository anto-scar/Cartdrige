'use strict';

const fs = require('fs');
const path = require('path');

const WII_MAGIC = 0x5d1c9ea3;
const GAMECUBE_MAGIC = 0xc2339f3d;
// Posizione dell'intestazione del disco nei vari formati letti da Dolphin.
const HEADER_OFFSET = { iso: 0, gcm: 0, wbfs: 0x200, ciso: 0x8000, rvz: 0x58, wia: 0x58 };

// Legge codice, titolo e console direttamente dal file del disco Wii/GameCube.
function readDiscHeader(file) {
  const offset = HEADER_OFFSET[path.extname(file).slice(1).toLowerCase()];
  if (offset === undefined) return null;
  let handle;
  try {
    handle = fs.openSync(file, 'r');
    const buffer = Buffer.alloc(0x60);
    if (fs.readSync(handle, buffer, 0, buffer.length, offset) < buffer.length) return null;
    const platform =
      buffer.readUInt32BE(0x18) === WII_MAGIC ? 'wii' : buffer.readUInt32BE(0x1c) === GAMECUBE_MAGIC ? 'gamecube' : null;
    if (!platform) return null;
    const id = buffer.toString('ascii', 0, 6);
    return {
      platform,
      discId: /^[A-Z0-9]{6}$/.test(id) ? id : '',
      title: buffer.toString('latin1', 0x20, 0x60).replace(/\0[\s\S]*$/, '').trim()
    };
  } catch {
    return null;
  } finally {
    if (handle !== undefined) fs.closeSync(handle);
  }
}

// "Legend of Zelda, The - Twilight Princess (Europe) [RZDP01]" -> "The Legend of Zelda - Twilight Princess"
function cleanRomName(name) {
  return String(name)
    .replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}/g, ' ')
    .replace(/([A-Za-z])_s(?=_|\s|$)/g, "$1's")
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(.*?), (The|A|An)\b(.*)$/i, '$2 $1$3')
    .trim();
}

function walk(folder, extensions, depth, found, limit) {
  let entries;
  try {
    entries = fs.readdirSync(folder, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (found.length >= limit) return;
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      if (depth > 0) walk(full, extensions, depth - 1, found, limit);
    } else if (extensions.has(path.extname(entry.name).slice(1).toLowerCase())) {
      found.push(full);
    }
  }
}

function describeRom(file, emulator) {
  const base = path.basename(file, path.extname(file));
  const header = emulator.platforms.some((p) => p === 'wii' || p === 'gamecube') ? readDiscHeader(file) : null;
  let name = base;
  // Struttura WBFS tipica: "Nome del gioco [ID]/ID.wbfs".
  if (/^[A-Z0-9]{6}$/.test(base) || /^(game|disc\d?|eboot)$/i.test(base)) {
    const parent = path.basename(path.dirname(file));
    name = cleanRomName(parent) && !/^(usrdir|ps3_game|wbfs)$/i.test(parent) ? parent : header?.title || base;
  }
  const isWad = path.extname(file).toLowerCase() === '.wad';
  return {
    path: file,
    romName: base,
    title: cleanRomName(name) || header?.title || base,
    platform: header?.platform || (isWad ? 'wii' : emulator.platforms[0] || 'other'),
    discId: header?.discId || ''
  };
}

function scanRoms(folder, emulator, { limit = 2000 } = {}) {
  if (!folder || !fs.existsSync(folder)) throw new Error('Cartella non trovata');
  const found = [];
  walk(folder, new Set(emulator.extensions), 5, found, limit);
  return found.sort((a, b) => a.localeCompare(b)).map((file) => describeRom(file, emulator));
}

module.exports = { readDiscHeader, cleanRomName, scanRoms };
