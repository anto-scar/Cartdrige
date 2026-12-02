import { h, icon, clear } from './dom.js';
import { app, call, go, navigate, subscribe, notify } from './state.js';
import { mountSidebar, renderSidebar } from './sidebar.js';
import { renderLibrary } from './views/library.js';
import { renderGame } from './views/game.js';
import { renderEmulators } from './views/emulators.js';
import { renderRandom } from './views/random.js';
import { renderSettings } from './views/settings.js';
import { openAddGame } from './views/add.js';
import { toast } from './modal.js';

const VIEWS = {
  library: { label: 'LIBRERIA', render: renderLibrary },
  random: { label: 'COSA GIOCO?', render: renderRandom },
  emulators: { label: 'EMULATORI', render: renderEmulators },
  settings: { label: 'IMPOSTAZIONI', render: renderSettings }
};

const content = document.getElementById('content');
const scrollMemory = new Map();
let lastKey = '';

function renderNav() {
  const nav = document.getElementById('nav');
  const active = app.view.name === 'game' ? 'library' : app.view.name;
  clear(nav).append(
    h('div', { class: 'nav-arrows' },
      h('button', { class: 'icon-btn', title: 'Indietro', 'aria-label': 'Indietro', disabled: app.position === 0, onClick: () => go(-1) }, icon('back', 18)),
      h('button', { class: 'icon-btn', title: 'Avanti', 'aria-label': 'Avanti', disabled: app.position >= app.history.length - 1, onClick: () => go(1) }, icon('forward', 18))),
    h('div', { class: 'nav-tabs' }, Object.entries(VIEWS).map(([name, view]) =>
      h('button', { class: `nav-tab ${active === name ? 'active' : ''}`, 'aria-current': active === name ? 'page' : null, onClick: () => navigate({ name }) }, view.label))));
}

function renderFooter() {
  const footer = document.getElementById('footer');
  const running = app.data.running.map((id) => app.data.games.find((g) => g.id === id)?.title).filter(Boolean);
  const total = app.data.games.reduce((sum, g) => sum + g.playSeconds, 0);
  clear(footer).append(
    h('button', { class: 'add-btn', onClick: () => openAddGame() }, icon('plus', 16), 'Aggiungi un gioco'),
    h('div', { class: 'footer-mid' },
      app.progress
        ? h('span', { class: 'progress' }, h('span', { class: 'spin' }), `Importazione: ${app.progress.done + 1} di ${app.progress.total} — ${app.progress.label}`)
        : running.length ? h('span', { class: 'running-now' }, `In esecuzione: ${running.join(', ')}`) : null),
    h('span', { class: 'footer-right' }, `${app.data.games.length} ${app.data.games.length === 1 ? 'gioco' : 'giochi'} · ${Math.round(total / 3600)} ${Math.round(total / 3600) === 1 ? 'ora totale' : 'ore totali'}`));
}

function renderContent() {
  const key = `${app.view.name}:${app.view.id || ''}`;
  scrollMemory.set(lastKey, content.scrollTop);
  const view = app.view.name === 'game' ? { render: () => renderGame(app.view.id) } : VIEWS[app.view.name];
  clear(content).append(view.render());
  content.scrollTop = key === lastKey ? scrollMemory.get(key) || 0 : 0;
  lastKey = key;
}

function render() {
  renderNav();
  renderSidebar();
  renderContent();
  renderFooter();
}

async function init() {
  const sidebar = document.getElementById('sidebar');
  mountSidebar(sidebar);
  window.ludoteca.on('state', (state) => { app.data = state; notify(); });
  window.ludoteca.on('progress', (progress) => { app.progress = progress; window.__onProgress?.(progress); notify(); });
  window.ludoteca.on('launch-error', (message) => toast(message, 'error'));
  window.ludoteca.on('notice', (message) => toast(message, 'warn', 9000));
  subscribe(render);
  try {
    app.data = await call('getState');
    if (app.data.warning) toast(app.data.warning, 'warn', 12000);
  } catch (error) {
    toast(`Impossibile leggere la libreria: ${error.message}`, 'error');
  }
  render();
}

init();
