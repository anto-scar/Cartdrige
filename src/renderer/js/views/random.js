import { h, icon } from '../dom.js';
import { app, navigate, notify, platformLabel, tagLabel } from '../state.js';
import { cover } from '../components.js';
import { filterGames, pickGames } from '../picker.mjs';
import { play } from './game.js';
import { formatLastPlayed, formatPlaytime } from '../format.js';

// Kept in memory while the app is open: coming back to the page restores filters and picks.
const memory = {
  filters: { tags: [], match: 'any', platforms: [], excludeRecentDays: 0, onlyLaunchable: true },
  picks: [null, null, null],
  locked: [null, null, null],
  drawn: false
};

const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

export function renderRandom() {
  const { filters } = memory;
  const pool = filterGames(app.data.games, filters);
  const platforms = [...new Set(app.data.games.map((g) => g.platform))];
  // Games that no longer exist (deleted or invalid) drop off the table.
  memory.picks = memory.picks.map((id) => (id && app.data.games.some((g) => g.id === id) ? id : null));
  memory.locked = memory.locked.map((id) => (id && memory.picks.includes(id) ? id : null));

  const draw = () => {
    memory.picks = pickGames(pool, { locked: memory.locked, previous: memory.picks.filter(Boolean) });
    memory.drawn = true;
    notify();
  };
  const chip = (label, on, onClick) => h('button', { class: `chip pick ${on ? 'on' : ''}`, 'aria-pressed': String(on), onClick }, label);

  const slots = memory.picks.map((id, index) => slot(id, index, draw));
  const enough = pool.length >= 1;

  return h('div', { class: 'page random-page' },
    h('h1', {}, 'What to play?'),
    h('p', { class: 'lead' }, 'Three random games from your library. Filter by type, lock the ones you like and re-roll the rest.'),
    h('section', { class: 'filters' },
      h('div', { class: 'filter-group' }, h('span', { class: 'field-label' }, 'Mode'),
        h('div', { class: 'chips' }, app.data.constants.tags.map((t) => chip(t.label, filters.tags.includes(t.id), () => { filters.tags = toggle(filters.tags, t.id); notify(); }))),
        filters.tags.length > 1 && h('div', { class: 'segmented' },
          h('button', { class: filters.match === 'any' ? 'on' : '', onClick: () => { filters.match = 'any'; notify(); } }, 'Any'),
          h('button', { class: filters.match === 'all' ? 'on' : '', onClick: () => { filters.match = 'all'; notify(); } }, 'All'))),
      platforms.length > 1 && h('div', { class: 'filter-group' }, h('span', { class: 'field-label' }, 'Platform'),
        h('div', { class: 'chips' }, platforms.map((p) => chip(platformLabel(p), filters.platforms.includes(p), () => { filters.platforms = toggle(filters.platforms, p); notify(); })))),
      h('div', { class: 'filter-group' },
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filters.excludeRecentDays > 0, onChange: (e) => { filters.excludeRecentDays = e.target.checked ? 7 : 0; notify(); } }), 'Exclude games played in the last 7 days'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filters.onlyLaunchable, onChange: (e) => { filters.onlyLaunchable = e.target.checked; notify(); } }), 'Only games with a launch set up'))),
    h('div', { class: 'draw-bar' },
      h('button', { class: 'btn primary big', disabled: !enough, onClick: draw }, icon('dice', 18), memory.drawn ? 'Re-roll' : 'Pick 3 games'),
      h('span', { class: 'muted' }, enough ? `${pool.length} ${pool.length === 1 ? 'game matches' : 'games match'} the filters` : 'No games match the filters')),
    pool.length > 0 && pool.length < 3 && h('p', { class: 'note' }, 'Fewer than three games match these filters: I will pick as many as there are.'),
    !app.data.games.length && h('p', { class: 'note' }, 'Add some games to the library to start picking.'),
    h('div', { class: 'slots' }, slots));
}

function slot(id, index, draw) {
  const game = id && app.data.games.find((g) => g.id === id);
  if (!game) return h('div', { class: 'slot empty' }, h('span', { class: 'slot-hint' }, memory.drawn ? '—' : '?'));
  const locked = memory.locked[index] === id;
  return h('div', { class: `slot ${locked ? 'locked' : ''}` },
    h('button', { class: 'slot-cover', onClick: () => navigate({ name: 'game', id }), 'aria-label': `Open ${game.title}` }, cover(game)),
    h('h3', {}, game.title),
    h('div', { class: 'chips' }, [platformLabel(game.platform), ...game.tags.map(tagLabel)].map((t) => h('span', { class: 'chip' }, t))),
    h('small', { class: 'muted' }, `Last played: ${formatLastPlayed(game.lastPlayed)} · ${formatPlaytime(game.playSeconds)}`),
    h('div', { class: 'row-actions' },
      game.launch.length
        ? h('button', { class: 'btn play-btn', onClick: () => play(game, game.launch[0].id) }, icon('play', 14), 'Play')
        : h('button', { class: 'btn', onClick: () => navigate({ name: 'game', id }) }, 'Set up launch'),
      h('button', { class: `btn ${locked ? 'primary' : ''}`, 'aria-pressed': String(locked), title: locked ? 'Unlock' : 'Keep this game on the next re-roll',
        onClick: () => { memory.locked[index] = locked ? null : id; notify(); } }, icon(locked ? 'lock' : 'unlock', 14), locked ? 'Locked' : 'Lock')));
}
