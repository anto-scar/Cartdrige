import { h, icon } from '../dom.js';
import { app, navigate, notify, platformLabel, tagLabel } from '../state.js';
import { cover } from '../components.js';
import { filterGames, pickGames } from '../picker.mjs';
import { play } from './game.js';
import { formatLastPlayed, formatPlaytime } from '../format.js';

// Resta in memoria mentre l'app è aperta: tornando alla pagina si ritrovano filtri ed estrazione.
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
  // Chi non esiste più (eliminato, o non più valido) esce dalla tavola.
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
    h('h1', {}, 'Cosa gioco?'),
    h('p', { class: 'lead' }, 'Tre giochi a caso dalla tua libreria. Filtra per tipo, blocca quelli che ti piacciono e ritira gli altri.'),
    h('section', { class: 'filters' },
      h('div', { class: 'filter-group' }, h('span', { class: 'field-label' }, 'Modalità'),
        h('div', { class: 'chips' }, app.data.constants.tags.map((t) => chip(t.label, filters.tags.includes(t.id), () => { filters.tags = toggle(filters.tags, t.id); notify(); }))),
        filters.tags.length > 1 && h('div', { class: 'segmented' },
          h('button', { class: filters.match === 'any' ? 'on' : '', onClick: () => { filters.match = 'any'; notify(); } }, 'Basta una'),
          h('button', { class: filters.match === 'all' ? 'on' : '', onClick: () => { filters.match = 'all'; notify(); } }, 'Tutte'))),
      platforms.length > 1 && h('div', { class: 'filter-group' }, h('span', { class: 'field-label' }, 'Piattaforma'),
        h('div', { class: 'chips' }, platforms.map((p) => chip(platformLabel(p), filters.platforms.includes(p), () => { filters.platforms = toggle(filters.platforms, p); notify(); })))),
      h('div', { class: 'filter-group' },
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filters.excludeRecentDays > 0, onChange: (e) => { filters.excludeRecentDays = e.target.checked ? 7 : 0; notify(); } }), 'Escludi quelli giocati negli ultimi 7 giorni'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filters.onlyLaunchable, onChange: (e) => { filters.onlyLaunchable = e.target.checked; notify(); } }), 'Solo giochi con l’avvio impostato'))),
    h('div', { class: 'draw-bar' },
      h('button', { class: 'btn primary big', disabled: !enough, onClick: draw }, icon('dice', 18), memory.drawn ? 'Ritira' : 'Estrai 3 giochi'),
      h('span', { class: 'muted' }, enough ? `${pool.length} ${pool.length === 1 ? 'gioco corrisponde' : 'giochi corrispondono'} ai filtri` : 'Nessun gioco corrisponde ai filtri')),
    pool.length > 0 && pool.length < 3 && h('p', { class: 'note' }, 'Con questi filtri ci sono meno di tre giochi: ne estraggo quanti ce ne sono.'),
    !app.data.games.length && h('p', { class: 'note' }, 'Aggiungi qualche gioco alla libreria per poter estrarre.'),
    h('div', { class: 'slots' }, slots));
}

function slot(id, index, draw) {
  const game = id && app.data.games.find((g) => g.id === id);
  if (!game) return h('div', { class: 'slot empty' }, h('span', { class: 'slot-hint' }, memory.drawn ? '—' : '?'));
  const locked = memory.locked[index] === id;
  return h('div', { class: `slot ${locked ? 'locked' : ''}` },
    h('button', { class: 'slot-cover', onClick: () => navigate({ name: 'game', id }), 'aria-label': `Apri ${game.title}` }, cover(game)),
    h('h3', {}, game.title),
    h('div', { class: 'chips' }, [platformLabel(game.platform), ...game.tags.map(tagLabel)].map((t) => h('span', { class: 'chip' }, t))),
    h('small', { class: 'muted' }, `Ultimo avvio: ${formatLastPlayed(game.lastPlayed)} · ${formatPlaytime(game.playSeconds)}`),
    h('div', { class: 'row-actions' },
      game.launch.length
        ? h('button', { class: 'btn play-btn', onClick: () => play(game, game.launch[0].id) }, icon('play', 14), 'Gioca')
        : h('button', { class: 'btn', onClick: () => navigate({ name: 'game', id }) }, 'Imposta avvio'),
      h('button', { class: `btn ${locked ? 'primary' : ''}`, 'aria-pressed': String(locked), title: locked ? 'Sblocca' : 'Tieni questo gioco al prossimo ritiro',
        onClick: () => { memory.locked[index] = locked ? null : id; notify(); } }, icon(locked ? 'lock' : 'unlock', 14), locked ? 'Bloccato' : 'Blocca')));
}
