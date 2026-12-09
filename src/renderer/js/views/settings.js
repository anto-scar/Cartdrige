import { h } from '../dom.js';
import { app, call } from '../state.js';
import { toast } from '../modal.js';

export function renderSettings() {
  const { settings, games } = app.data;
  const attempt = (fn) => fn().catch((e) => toast(e.message, 'error'));
  return h('div', { class: 'page' },
    h('h1', {}, 'Settings'),
    h('section', { class: 'panel' }, h('h2', {}, 'Launching games'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: Boolean(settings.minimizeOnLaunch),
        onChange: (e) => attempt(() => call('saveSettings', { settings: { ...settings, minimizeOnLaunch: e.target.checked } })) }),
      'Minimize Cartridge while the game is running'),
      h('p', { class: 'hint' }, 'When the game closes the window comes back to the front. Works when the app can follow the game.')),
    h('section', { class: 'panel' }, h('h2', {}, 'Backup'),
      h('p', {}, `The library has ${games.length} ${games.length === 1 ? 'game' : 'games'}. A backup is a folder with the list and all the covers.`),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn', onClick: () => attempt(async () => { const dir = await call('exportBackup'); if (dir) toast(`Backup saved to: ${dir}`, 'info', 9000); }) }, 'Create a backup…'),
        h('button', { class: 'btn', onClick: () => attempt(async () => { const n = await call('importBackup'); if (n !== null) toast(`Library restored (${n} ${n === 1 ? 'game' : 'games'}).`, 'info'); }) }, 'Restore from a backup…'),
        h('button', { class: 'btn', onClick: () => attempt(() => call('openDataFolder')) }, 'Open the data folder'))),
    h('section', { class: 'panel' }, h('h2', {}, 'About'),
      h('p', {}, 'Descriptions, dates and genres come from the Steam Store and Wikipedia/Wikidata; console covers from libretro and GameTDB. No account or key needed: if a service does not respond, the game stays in your library and you can refresh it later.'),
      h('p', { class: 'muted' }, 'Covers and texts are saved on your computer: the library opens without internet. Screenshots only load online.')));
}
