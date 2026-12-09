'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createStore } = require('../src/main/store');
const { createMetadata } = require('../src/main/metadata');
const { createImages } = require('../src/main/images');
const { createApi } = require('../src/main/api');
const { tempDir, fakeFetch } = require('./helpers');

function setup({ fetchOptions, launcherOverrides = {}, files = [] } = {}) {
  const dir = tempDir();
  const store = createStore(dir);
  const fetch = fakeFetch({ images: ['library_600x900_2x', 'upload.wikimedia.org', 'library_hero', 'coverM/EN/RMCP01', 'Named_Boxarts/Mario%20Kart%20Wii'], ...fetchOptions });
  const metadata = createMetadata(fetch);
  const images = createImages(store.imagesDir, metadata.request);
  const events = [];
  const launched = [];
  const launcher = {
    launch: async (id, option, emulator) => { launched.push({ id, option, emulator }); },
    running: () => [],
    stopTracking() {},
    ...launcherOverrides
  };
  const queue = [...files];
  const dialogs = { openFile: async () => queue.shift() ?? null, openFolder: async () => queue.shift() ?? null, confirm: async () => true };
  const shell = { showItemInFolder() {}, openExternal: async () => {}, openPath: async () => {} };
  const { api } = createApi({ store, metadata, images, launcher, dialogs, shell, emit: (c, p) => events.push([c, p]), pause: 0 });
  return { api, store, events, launched, fetch, dir, queue };
}

test('aggiunta con scheda online: copertina, sfondo, etichette e titolo', async () => {
  const { api, store } = setup();
  const { results } = await api.searchGames({ query: 'cod mw1', platform: 'pc' });
  const { id, warning } = await api.addGame({ title: 'Call of Duty® 4: Modern Warfare®', platform: 'pc', candidate: results[0], launch: [{ type: 'program', path: 'C:\\g\\iw3sp.exe', label: 'Campagna' }] });
  assert.equal(warning, '');
  const game = store.find(id);
  assert.match(game.images.cover, new RegExp(`^${id}/cover-\\d+\\.jpg|png$`));
  assert.ok(game.images.hero);
  assert.equal(game.images.logo, '', 'the logo does not exist: no fake image');
  assert.deepEqual(game.tags, ['story', 'single', 'multi', 'competitive']);
  assert.equal(game.info.developers[0], 'Infinity Ward');
  assert.equal(game.launch[0].label, 'Campagna');
  assert.ok(fs.existsSync(path.join(store.imagesDir, game.images.cover)));
});

test('a title typed by the user is not overwritten by the online info', async () => {
  const { api, store } = setup();
  const { results } = await api.searchGames({ query: 'cod mw1', platform: 'pc' });
  const { id } = await api.addGame({ title: 'CoD MW1 (my copy)', platform: 'pc', candidate: results[0], launch: [] });
  assert.equal(store.find(id).title, 'CoD MW1 (my copy)');
  assert.ok(store.find(id).info.description);
});

test('without a network the game is still added, with a warning', async () => {
  const { api, store } = setup({ fetchOptions: { offline: true } });
  const candidate = { key: 'steam:7940', source: 'steam', id: '7940', title: 'CoD', platforms: ['pc'] };
  const { id, warning } = await api.addGame({ title: 'CoD', platform: 'pc', candidate, launch: [] });
  assert.match(warning, /could not be downloaded/);
  assert.equal(store.find(id).title, 'CoD');
});

test('launch options without a path are discarded', async () => {
  const { api, store } = setup();
  const { id } = await api.addGame({ title: 'X', platform: 'pc', launch: [{ type: 'program', path: '' }] });
  assert.equal(store.find(id).launch.length, 0);
});

test('Wii: the disc ID read from the ROM is used to find the cover', async () => {
  const dir = tempDir();
  const rom = path.join(dir, 'Mario Kart Wii (Europe).iso');
  const buffer = Buffer.alloc(0x100);
  buffer.write('RMCP01', 0, 'ascii');
  buffer.writeUInt32BE(0x5d1c9ea3, 0x18);
  fs.writeFileSync(rom, buffer);
  const { api, store, fetch } = setup();
  const { results } = await api.searchGames({ query: 'mario kart wii', platform: 'wii' });
  const { id } = await api.addGame({ title: 'Mario Kart Wii', platform: 'wii', candidate: results[0], launch: [{ type: 'emulator', path: rom, emulatorId: 'e1' }] });
  const game = store.find(id);
  assert.equal(game.discId, 'RMCP01');
  assert.equal(game.romName, 'Mario Kart Wii (Europe)');
  assert.ok(game.images.cover);
  assert.ok(fetch.calls.some((u) => u.includes('Named_Boxarts/Mario%20Kart%20Wii%20(Europe).png')), 'libretro first, using the file name');
});

test('edit: description, manual tags and paths; disallowed fields ignored', async () => {
  const { api, store } = setup();
  const { id } = await api.addGame({ title: 'A', platform: 'pc', launch: [] });
  await api.updateGame({ id, patch: { description: 'Mia nota', tags: ['coop'], tagsManual: true, playSeconds: 99999, images: { cover: 'x/y.png' }, launch: [{ type: 'program', path: 'C:\\a.exe' }, { type: 'program', path: '' }] } });
  const game = store.find(id);
  assert.equal(game.info.description, 'Mia nota');
  assert.deepEqual(game.tags, ['coop']);
  assert.equal(game.playSeconds, 0, 'play time cannot be changed from the UI');
  assert.equal(game.images.cover, '');
  assert.equal(game.launch.length, 1);
});

test('refreshing the info does not change hand-picked tags', async () => {
  const { api, store } = setup();
  const { id } = await api.addGame({ title: 'Mario Kart Wii', platform: 'wii', launch: [] });
  await api.updateGame({ id, patch: { tags: ['story'], tagsManual: true } });
  const { results } = await api.searchGames({ query: 'mario kart wii', platform: 'wii' });
  await api.refreshInfo({ id, candidate: results[0] });
  assert.deepEqual(store.find(id).tags, ['story']);
  assert.ok(store.find(id).info.description);
});

test('launch: uses the first button or the chosen one, and the linked emulator', async () => {
  const { api, store, launched } = setup();
  const emulatorId = await api.saveEmulator({ emulator: { name: 'Dolphin', path: 'C:\\Dolphin.exe', args: '-b -e "{rom}"', platforms: ['wii'], extensions: ['iso'] } });
  const { id } = await api.addGame({ title: 'MK', platform: 'wii', launch: [{ id: 'a1', type: 'emulator', emulatorId, path: 'D:\\mk.iso' }, { id: 'a2', type: 'program', label: 'Altro', path: 'C:\\b.exe' }] });
  await api.launchGame({ id });
  await api.launchGame({ id, optionId: 'a2' });
  assert.equal(launched[0].option.id, 'a1');
  assert.equal(launched[0].emulator.name, 'Dolphin');
  assert.equal(launched[1].option.id, 'a2');
  assert.ok(store.find(id).lastPlayed > 0);
});

test('failed launch: error to the user and "last played" does not change', async () => {
  const { api, store } = setup({ launcherOverrides: { launch: async () => { throw new Error('Launch failed: File not found'); } } });
  const { id } = await api.addGame({ title: 'X', platform: 'pc', launch: [{ type: 'program', path: 'C:\\x.exe' }] });
  await assert.rejects(api.launchGame({ id }), /File not found/);
  assert.equal(store.find(id).lastPlayed, 0);
  const { id: bare } = await api.addGame({ title: 'Senza', platform: 'pc', launch: [] });
  await assert.rejects(api.launchGame({ id: bare }), /No launch option/);
});

test('deletion: game and images disappear', async () => {
  const { api, store } = setup();
  const { results } = await api.searchGames({ query: 'cod mw1', platform: 'pc' });
  const { id } = await api.addGame({ title: 'CoD', platform: 'pc', candidate: results[0], launch: [] });
  assert.ok(fs.existsSync(path.join(store.imagesDir, id)));
  await api.deleteGame({ id });
  assert.equal(store.data.games.length, 0);
  assert.ok(!fs.existsSync(path.join(store.imagesDir, id)));
});

test('importazione ROM: console, copertine e corrispondenze automatiche', async () => {
  const folder = tempDir();
  const wiiDisc = (id, title) => { const b = Buffer.alloc(0x100); b.write(id, 0, 'ascii'); b.write(title, 0x20, 'latin1'); b.writeUInt32BE(0x5d1c9ea3, 0x18); return b; };
  fs.writeFileSync(path.join(folder, 'Mario Kart Wii (Europe).iso'), wiiDisc('RMCP01', 'Mario Kart Wii'));
  fs.writeFileSync(path.join(folder, 'Unknown Game.iso'), wiiDisc('RXXP01', 'Boh'));
  const { api, store, events } = setup();
  const emulatorId = await api.saveEmulator({ emulator: { preset: 'dolphin', name: 'Dolphin', path: 'C:\\Dolphin.exe', args: '-b -e "{rom}"', platforms: ['wii', 'gamecube'], extensions: ['iso'] } });
  const roms = await api.scanRoms({ emulatorId, folder });
  assert.equal(roms.length, 2);
  assert.ok(roms.every((r) => r.platform === 'wii' && !r.already));
  const summary = await api.importRoms({ emulatorId, items: roms, fetchInfo: true });
  assert.deepEqual(summary, { added: 2, matched: 1 });
  const mk = store.data.games.find((g) => g.discId === 'RMCP01');
  assert.equal(mk.title, 'Mario Kart Wii');
  assert.ok(mk.images.cover && mk.info.description);
  const unknown = store.data.games.find((g) => g.discId === 'RXXP01');
  assert.equal(unknown.info.description, '');
  assert.equal(unknown.images.cover, '', 'no cover found for an unknown game');
  assert.deepEqual(events.filter(([c]) => c === 'progress').at(-1), ['progress', null]);
  assert.equal(store.data.emulators[0].romFolder, folder);
  const again = await api.scanRoms({ emulatorId, folder });
  assert.ok(again.every((r) => r.already), 'already imported games are flagged');
});

test('backup: restore refused while a game is running', async () => {
  const { api } = setup({ launcherOverrides: { running: () => ['x'] }, files: ['C:\\b'] });
  await assert.rejects(api.importBackup(), /Close the running games/);
});

test('openWeb only accepts https', async () => {
  const { api } = setup();
  await assert.rejects(api.openWeb({ url: 'file:///C:/Windows/notepad.exe' }), /[Ii]nvalid/);
  await assert.rejects(api.openWeb({ url: 'http://x' }), /[Ii]nvalid/);
  await api.openWeb({ url: 'https://store.steampowered.com/app/7940/' });
});

test('choosing an image from disk', async () => {
  const src = path.join(tempDir(), 'mia.png');
  fs.writeFileSync(src, 'PNG');
  const { api, store } = setup({ files: [src] });
  const { id } = await api.addGame({ title: 'X', platform: 'pc', launch: [] });
  assert.equal(await api.chooseImage({ id, kind: 'cover' }), true);
  assert.ok(store.find(id).images.cover);
  await api.removeImage({ id, kind: 'cover' });
  assert.equal(store.find(id).images.cover, '');
  await assert.rejects(api.chooseImage({ id, kind: '../x' }), /[Ii]nvalid/);
});
