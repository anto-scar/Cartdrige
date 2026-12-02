// Stato condiviso dell'interfaccia.
export const app = {
  data: { games: [], emulators: [], settings: {}, running: [], constants: { platforms: [], tags: [], presets: [] }, imageBase: '' },
  view: { name: 'library' },
  history: [{ name: 'library' }],
  position: 0,
  sidebarFilter: '',
  progress: null,
  listeners: new Set()
};

const PREFS_KEY = 'ludoteca.prefs';
const defaults = { sort: 'alpha', platform: '', tag: '', collapsed: [] };
let prefs = { ...defaults };

// localStorage può non essere disponibile: l'app funziona anche senza.
try { prefs = { ...defaults, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { /* valori predefiniti */ }

export const getPrefs = () => prefs;
export function setPrefs(patch) {
  prefs = { ...prefs, ...patch };
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignora */ }
}

export const subscribe = (fn) => { app.listeners.add(fn); return () => app.listeners.delete(fn); };
export const notify = () => app.listeners.forEach((fn) => fn());

export const platformLabel = (id) => app.data.constants.platforms.find((p) => p.id === id)?.label || 'Altro';
export const tagLabel = (id) => app.data.constants.tags.find((t) => t.id === id)?.label || id;
export const findGame = (id) => app.data.games.find((g) => g.id === id);
export const imageUrl = (file) => (file ? `${app.data.imageBase}${file}` : '');
export const isRunning = (id) => app.data.running.includes(id);

export const call = (method, args) => window.ludoteca.call(method, args);

export function navigate(view) {
  app.history = app.history.slice(0, app.position + 1);
  app.history.push(view);
  app.position = app.history.length - 1;
  app.view = view;
  notify();
}
export function go(step) {
  const next = app.position + step;
  if (next < 0 || next >= app.history.length) return;
  app.position = next;
  app.view = app.history[next];
  notify();
}
