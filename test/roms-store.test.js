'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { readDiscHeader, cleanRomName, scanRoms } = require('../src/main/roms');
const { createStore, cleanGame } = require('../src/main/store');
const { createImages } = require('../src/main/images');
const { tempDir, image, failure } = require('./helpers');

function disc({ id = 'RMCP01', title = 'Mario Kart Wii', wii = true, offset = 0 } = {}) {
  const buffer = Buffer.alloc(offset + 0x100);
  buffer.write(id, offset, 'ascii');
  buffer.write(title, offset + 0x20, 'latin1');
  if (wii) buffer.writeUInt32BE(0x5d1c9ea3, offset + 0x18); else buffer.writeUInt32BE(0xc2339f3d, offset + 0x1c);
  return buffer;
}

test('intestazione disco: ISO Wii, ISO GameCube, WBFS, RVZ', () => {
  const dir = tempDir();
  const write = (name, buffer) => { const file = path.join(dir, name); fs.writeFileSync(file, buffer); return file; };
  assert.deepEqual(readDiscHeader(write('mk.iso', disc())), { platform: 'wii', discId: 'RMCP01', title: 'Mario Kart Wii' });
  assert.deepEqual(readDiscHeader(write('mp.gcm', disc({ id: 'GM8E01', title: 'Metroid Prime', wii: false }))), { platform: 'gamecube', discId: 'GM8E01', title: 'Metroid Prime' });
  assert.equal(readDiscHeader(write('x.wbfs', disc({ offset: 0x200 }))).discId, 'RMCP01');
  assert.equal(readDiscHeader(write('x.rvz', disc({ offset: 0x58 }))).platform, 'wii');
  assert.equal(readDiscHeader(write('x.ciso', disc({ offset: 0x8000 }))).discId, 'RMCP01');
  assert.equal(readDiscHeader(write('rotto.iso', Buffer.alloc(10))), null);
  assert.equal(readDiscHeader(write('altro.iso', Buffer.alloc(0x100))), null);
  assert.equal(readDiscHeader(path.join(dir, 'manca.iso')), null);
  assert.equal(readDiscHeader(write('a.txt', disc())), null);
});

test('pulizia dei nomi dei file ROM', () => {
  assert.equal(cleanRomName('Legend of Zelda, The - Twilight Princess (Europe) (En,Fr,De) [RZDP01]'), 'The Legend of Zelda - Twilight Princess');
  assert.equal(cleanRomName('Super_Mario_Galaxy_2'), 'Super Mario Galaxy 2');
  assert.equal(cleanRomName('Mario Kart Wii [RMCP01]'), 'Mario Kart Wii');
  assert.equal(cleanRomName('Luigi_s_Mansion'), "Luigi's Mansion");
});

test('scansione cartella: console riconosciuta dal disco, struttura WBFS e già noti', () => {
  const dir = tempDir();
  fs.mkdirSync(path.join(dir, 'wbfs', 'Super Mario Galaxy [RMGP01]'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'mk.iso'), disc());
  fs.writeFileSync(path.join(dir, 'prime.gcm'), disc({ id: 'GM8E01', title: 'Metroid Prime', wii: false }));
  fs.writeFileSync(path.join(dir, 'wbfs', 'Super Mario Galaxy [RMGP01]', 'RMGP01.wbfs'), disc({ id: 'RMGP01', title: 'SMG', offset: 0x200 }));
  fs.writeFileSync(path.join(dir, 'note.txt'), 'x');
  const emulator = { platforms: ['wii', 'gamecube'], extensions: ['iso', 'gcm', 'wbfs'] };
  const roms = scanRoms(dir, emulator);
  assert.equal(roms.length, 3);
  const byTitle = Object.fromEntries(roms.map((r) => [r.title, r]));
  assert.equal(byTitle.mk.platform, 'wii');
  assert.equal(byTitle.prime.platform, 'gamecube');
  assert.equal(byTitle['Super Mario Galaxy'].discId, 'RMGP01');
  assert.throws(() => scanRoms(path.join(dir, 'non-esiste'), emulator), /Cartella non trovata/);
});

test('libreria: salvataggio, ricaricamento e pulizia dei dati', () => {
  const dir = tempDir();
  const store = createStore(dir);
  const game = store.addGame({ title: '  Mario  ', platform: 'wii', tags: ['multi', 'boh'], launch: [{ path: '"C:\\a b\\g.exe"', type: 'program' }], playSeconds: -5 });
  assert.equal(game.title.trim(), 'Mario');
  assert.deepEqual(game.tags, ['multi']);
  assert.equal(game.launch[0].path, 'C:\\a b\\g.exe');
  assert.equal(game.playSeconds, 0);
  const again = createStore(dir);
  assert.equal(again.data.games.length, 1);
  assert.equal(again.data.games[0].id, game.id);
});

test('dati ostili: id con percorsi, immagini fuori cartella, tipi sbagliati', () => {
  const game = cleanGame({ id: '../../x', platform: 'xbox', images: { cover: '../../secret.png', hero: 'ab/cd.jpg' }, launch: [{ id: 'a/b', type: 'rm -rf' }], info: { screenshots: [{ thumb: 'file:///c:/x', full: 'https://ok/x.jpg' }, { thumb: 'https://t', full: 'https://f' }], sources: [{ name: 'x', url: 'javascript:alert(1)' }] } });
  assert.match(game.id, /^[a-f0-9-]{36}$/);
  assert.equal(game.platform, 'other');
  assert.equal(game.images.cover, '');
  assert.equal(game.images.hero, 'ab/cd.jpg');
  assert.match(game.launch[0].id, /^[a-f0-9-]{36}$/);
  assert.equal(game.launch[0].type, 'program');
  assert.equal(game.info.screenshots.length, 1);
  assert.deepEqual(game.info.sources, []);
});

test('libreria danneggiata: si recupera la copia e il file rovinato viene conservato', () => {
  const dir = tempDir();
  const first = createStore(dir);
  first.addGame({ title: 'Uno' });
  first.addGame({ title: 'Due' });
  fs.writeFileSync(path.join(dir, 'library.json'), '{ non json');
  const store = createStore(dir);
  assert.match(store.warning, /recuperata/);
  assert.equal(store.data.games.length, 1, 'la copia .bak è quella precedente all’ultimo salvataggio');
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('library.danneggiata-')));
  fs.writeFileSync(path.join(dir, 'library.json'), 'rotto');
  fs.writeFileSync(path.join(dir, 'library.json.bak'), 'rotto');
  const empty = createStore(dir);
  assert.match(empty.warning, /non è stato possibile/);
  assert.equal(empty.data.games.length, 0);
});

test('modifica e rimozione di un gioco', () => {
  const store = createStore(tempDir());
  const { id } = store.addGame({ title: 'A' });
  assert.equal(store.patchGame(id, { favorite: true, id: 'altro' }).id, id);
  assert.equal(store.find(id).favorite, true);
  store.removeGame(id);
  assert.throws(() => store.find(id), /non trovato/);
});

test('backup: esportazione e ripristino con le copertine', () => {
  const dir = tempDir();
  const store = createStore(dir);
  const game = store.addGame({ title: 'Con copertina' });
  const images = createImages(store.imagesDir, async () => failure());
  const source = path.join(tempDir(), 'c.png');
  fs.writeFileSync(source, 'PNG');
  const saved = images.copyLocal(game.id, 'cover', source);
  store.patchGame(game.id, { images: { cover: saved } });

  const backup = store.exportBackup(tempDir());
  assert.ok(fs.existsSync(path.join(backup, 'library.json')));
  assert.ok(fs.existsSync(path.join(backup, 'images', saved)));

  const other = createStore(tempDir());
  assert.equal(other.importBackup(backup), 1);
  assert.equal(other.data.games[0].title, 'Con copertina');
  assert.ok(fs.existsSync(path.join(other.imagesDir, saved)));
  assert.throws(() => other.importBackup(tempDir()), /non c’è un backup/);
});

test('immagini: scarica la prima valida, rifiuta tipi e indirizzi non sicuri', async () => {
  const dir = tempDir();
  const requested = [];
  const request = async (url) => {
    requested.push(url);
    if (url.includes('404')) return failure();
    if (url.includes('html')) return image('text/html');
    return image('image/jpeg');
  };
  const images = createImages(dir, request);
  const file = await images.download('game1', 'cover', ['https://x/404.png', 'https://x/html.png', 'http://insicuro/a.png', 'https://x/ok.jpg']);
  assert.match(file, /^game1\/cover-\d+\.jpg$/);
  assert.ok(!requested.includes('http://insicuro/a.png'));
  assert.equal(await images.download('game1', 'hero', ['https://x/404.png']), '');
  assert.throws(() => images.copyLocal('game1', 'cover', 'C:\\x\\virus.exe'), /immagine/);
  await assert.rejects(images.download('../evil', 'cover', ['https://x/ok.jpg']), /non valido/);
  const second = await images.download('game1', 'cover', ['https://x/ok2.jpg']);
  assert.equal(fs.readdirSync(path.join(dir, 'game1')).filter((f) => f.startsWith('cover-')).length, 1, 'la vecchia copertina viene sostituita');
  assert.notEqual(second, file);
});
