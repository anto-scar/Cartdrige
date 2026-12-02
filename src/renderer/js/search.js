import { h, icon } from './dom.js';
import { call, platformLabel, app } from './state.js';
import { platformOptions, select, spinner } from './components.js';

const SOURCE_NAME = { steam: 'Steam Store', wikidata: 'Wikipedia' };

// Ricerca online riutilizzabile (aggiunta di un gioco e "Cerca di nuovo le info").
export function searchPanel({ query = '', platform = 'pc', lockPlatform = false, onPick, extra }) {
  let currentPlatform = platform;
  const input = h('input', { value: query, placeholder: 'Nome del gioco (anche abbreviato: "cod mw1", "gta 5"…)', spellcheck: 'false' });
  const platformSelect = select(platformOptions(), platform, (value) => { currentPlatform = value; });
  platformSelect.disabled = lockPlatform;
  const results = h('div', { class: 'results' });
  const button = h('button', { class: 'btn primary', type: 'button' }, icon('search', 16), 'Cerca');
  let token = 0;

  async function run() {
    const term = input.value.trim();
    if (!term) { input.focus(); return; }
    const mine = ++token;
    results.replaceChildren(spinner('Cerco su Steam e Wikipedia…'));
    try {
      const { results: found, errors, offline } = await call('searchGames', { query: term, platform: currentPlatform });
      if (mine !== token) return;
      const nodes = [];
      if (offline) nodes.push(h('p', { class: 'note warn' }, 'Non riesco a collegarmi ai servizi online. Controlla la connessione: puoi comunque aggiungere il gioco senza informazioni.'));
      else if (errors.length) nodes.push(h('p', { class: 'note warn' }, `Una fonte non ha risposto (${errors.join(', ')}): i risultati potrebbero essere incompleti.`));
      if (!found.length && !offline) nodes.push(h('p', { class: 'note' }, 'Nessun risultato. Prova con il nome completo o in inglese, oppure aggiungi il gioco senza informazioni.'));
      for (const item of found) nodes.push(resultRow(item, onPick));
      results.replaceChildren(...nodes);
    } catch (error) {
      if (mine === token) results.replaceChildren(h('p', { class: 'note warn' }, error.message));
    }
  }

  button.addEventListener('click', run);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  const element = h('div', { class: 'search-panel' },
    h('div', { class: 'search-bar' }, input, platformSelect, button), extra, results);
  return { element, input, run, platform: () => currentPlatform };
}

function resultRow(item, onPick) {
  const meta = [SOURCE_NAME[item.source], item.year, item.platforms.length ? item.platforms.map(platformLabel).join(', ') : ''].filter(Boolean).join(' · ');
  return h('button', { class: 'result', type: 'button', onClick: () => onPick(item) },
    item.thumb ? h('img', { src: item.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'thumb-empty' }, icon('pad', 20)),
    h('span', { class: 'result-text' }, h('strong', {}, item.title), h('small', {}, meta)));
}

export const searchPlatformCount = () => app.data.constants.platforms.length;
