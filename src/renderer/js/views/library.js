import { h, icon } from '../dom.js';
import { app, getPrefs, setPrefs, notify, navigate, platformLabel, call } from '../state.js';
import { gameCard } from '../components.js';
import { compareText } from '../format.js';
import { openAddGame } from './add.js';
import { gameMenu } from '../menus.js';

export const SORTS = {
  alpha: { label: 'Alphabetical', fn: (a, b) => compareText(a.title, b.title) },
  recent: { label: 'Recently played', fn: (a, b) => b.lastPlayed - a.lastPlayed || compareText(a.title, b.title) },
  playtime: { label: 'Play time', fn: (a, b) => b.playSeconds - a.playSeconds || compareText(a.title, b.title) },
  added: { label: 'Recently added', fn: (a, b) => b.addedAt - a.addedAt }
};

export function visibleGames() {
  const prefs = getPrefs();
  const query = app.sidebarFilter.trim().toLowerCase();
  return app.data.games
    .filter((g) => (!prefs.platform || g.platform === prefs.platform) && (!prefs.tag || g.tags.includes(prefs.tag)) && (!query || g.title.toLowerCase().includes(query)))
    .sort((SORTS[prefs.sort] || SORTS.alpha).fn);
}

export function renderLibrary() {
  const prefs = getPrefs();
  const all = app.data.games;
  if (!all.length) return emptyLibrary();

  const games = visibleGames();
  const recent = all.filter((g) => g.lastPlayed).sort(SORTS.recent.fn).slice(0, 8);
  const usedPlatforms = [...new Set(all.map((g) => g.platform))];
  const filtered = Boolean(prefs.platform || prefs.tag || app.sidebarFilter);
  const open = (game) => () => navigate({ name: 'game', id: game.id });

  const selectBox = (label, value, options, onChange) =>
    h('label', { class: 'toolbar-select' }, h('span', {}, label),
      h('select', { onChange: (e) => { onChange(e.target.value); notify(); } },
        options.map(([v, text]) => h('option', { value: v, selected: v === value }, text))));

  return h('div', { class: 'library' },
    !filtered && recent.length > 0 && h('section', { class: 'shelf' }, h('h2', {}, 'RECENTLY PLAYED'),
      h('div', { class: 'shelf-row' }, recent.map((g) => gameCard(g, { onOpen: open(g), onMenu: (e) => gameMenu(e, g), size: 'small' })))),
    h('div', { class: 'toolbar' },
      h('h2', {}, 'All games ', h('span', { class: 'count' }, `(${games.length}${filtered ? ` of ${all.length}` : ''})`)),
      h('span', { class: 'spacer' }),
      selectBox('PLATFORM', prefs.platform, [['', 'All'], ...usedPlatforms.map((p) => [p, platformLabel(p)])], (v) => setPrefs({ platform: v })),
      selectBox('MODE', prefs.tag, [['', 'All'], ...app.data.constants.tags.map((t) => [t.id, t.label])], (v) => setPrefs({ tag: v })),
      selectBox('SORT BY', prefs.sort, Object.entries(SORTS).map(([k, v]) => [k, v.label]), (v) => setPrefs({ sort: v }))),
    games.length
      ? h('div', { class: 'grid' }, games.map((g) => gameCard(g, { onOpen: open(g), onMenu: (e) => gameMenu(e, g) })))
      : h('div', { class: 'empty-inline' }, 'No games match the filters.',
        h('button', { class: 'link', onClick: () => { setPrefs({ platform: '', tag: '' }); app.sidebarFilter = ''; notify(); } }, 'Clear filters')));
}

function emptyLibrary() {
  return h('div', { class: 'empty-state' },
    h('div', { class: 'empty-logo' }, icon('cartridge', 44)),
    h('h2', {}, 'Your library is empty'),
    h('p', {}, 'Add the games that are not on Steam: Cartridge looks up covers and info online, you just say how to launch them.'),
    h('div', { class: 'row-actions center' },
      h('button', { class: 'btn primary', onClick: () => openAddGame() }, '+ Add a game'),
      h('button', { class: 'btn', onClick: () => navigate({ name: 'emulators' }) }, 'Set up an emulator')),
    h('p', { class: 'hint' }, 'Already have a ROM folder? From the Emulators tab you can import them all at once.'));
}

export { call };
