import { h, icon } from './dom.js';
import { app, getPrefs, setPrefs, navigate, platformLabel, imageUrl, isRunning, notify } from './state.js';
import { compareText } from './format.js';
import { gameMenu } from './menus.js';

let listEl = null;

// La casella di ricerca resta la stessa tra un aggiornamento e l'altro, così non perde il cursore.
export function mountSidebar(root) {
  const input = h('input', { type: 'search', placeholder: 'Cerca', 'aria-label': 'Cerca nella libreria', spellcheck: 'false' });
  input.addEventListener('input', () => { app.sidebarFilter = input.value; notify(); });
  listEl = h('div', { class: 'side-list' });
  root.append(
    h('button', { class: 'home-btn', onClick: () => navigate({ name: 'library' }) }, 'Pagina iniziale'),
    h('div', { class: 'side-search' }, icon('search', 16), input),
    listEl);
}

export function renderSidebar() {
  const query = app.sidebarFilter.trim().toLowerCase();
  const games = app.data.games.filter((g) => !query || g.title.toLowerCase().includes(query)).sort((a, b) => compareText(a.title, b.title));
  const collapsed = new Set(getPrefs().collapsed);
  const groups = [];

  const favorites = games.filter((g) => g.favorite);
  if (favorites.length) groups.push({ key: 'fav', title: 'PREFERITI', games: favorites });
  const collections = [...new Set(app.data.games.flatMap((g) => g.collections))].sort(compareText);
  for (const name of collections) {
    const inside = games.filter((g) => g.collections.includes(name));
    if (inside.length) groups.push({ key: `col:${name}`, title: name.toUpperCase(), games: inside });
  }
  const platforms = [...new Set(games.map((g) => g.platform))].sort((a, b) => compareText(platformLabel(a), platformLabel(b)));
  for (const platform of platforms) {
    groups.push({ key: `plat:${platform}`, title: platformLabel(platform).toUpperCase(), games: games.filter((g) => g.platform === platform) });
  }

  const current = app.view.name === 'game' ? app.view.id : null;
  listEl.replaceChildren(...groups.map((group) => {
    // Durante una ricerca i gruppi restano aperti, così i risultati si vedono.
    const isCollapsed = collapsed.has(group.key) && !query;
    return h('section', { class: 'side-group' },
      h('button', { class: 'side-group-head', 'aria-expanded': String(!isCollapsed), onClick: () => {
        const next = new Set(getPrefs().collapsed);
        next.has(group.key) ? next.delete(group.key) : next.add(group.key);
        setPrefs({ collapsed: [...next] });
        notify();
      } }, h('span', { class: 'caret' }, isCollapsed ? '+' : '−'), group.title, h('span', { class: 'count' }, `(${group.games.length})`)),
      !isCollapsed && group.games.map((game) => h('button', {
        class: `side-item ${current === game.id ? 'active' : ''} ${isRunning(game.id) ? 'running' : ''}`,
        title: game.title,
        onClick: () => navigate({ name: 'game', id: game.id }),
        onContextmenu: (e) => gameMenu(e, game)
      }, game.images.cover
        ? h('img', { src: imageUrl(game.images.cover), alt: '', loading: 'lazy' })
        : h('span', { class: 'mini-empty' }, game.title.slice(0, 1).toUpperCase()),
      h('span', { class: 'side-name' }, game.title),
      isRunning(game.id) && h('span', { class: 'side-status' }, 'In esecuzione'))));
  }));
  if (!groups.length) listEl.replaceChildren(h('p', { class: 'side-empty' }, query ? 'Nessun risultato' : 'Nessun gioco ancora'));
}
