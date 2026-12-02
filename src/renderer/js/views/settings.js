import { h } from '../dom.js';
import { app, call } from '../state.js';
import { toast } from '../modal.js';

export function renderSettings() {
  const { settings, games } = app.data;
  const attempt = (fn) => fn().catch((e) => toast(e.message, 'error'));
  return h('div', { class: 'page' },
    h('h1', {}, 'Impostazioni'),
    h('section', { class: 'panel' }, h('h2', {}, 'Avvio dei giochi'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: Boolean(settings.minimizeOnLaunch),
        onChange: (e) => attempt(() => call('saveSettings', { settings: { ...settings, minimizeOnLaunch: e.target.checked } })) }),
      'Riduci Ludoteca a icona mentre il gioco è in esecuzione'),
      h('p', { class: 'hint' }, 'Alla chiusura del gioco la finestra torna in primo piano. Funziona quando l’app riesce a seguire il gioco.')),
    h('section', { class: 'panel' }, h('h2', {}, 'Backup'),
      h('p', {}, `La libreria contiene ${games.length} giochi. Il backup è una cartella con l’elenco e tutte le copertine.`),
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn', onClick: () => attempt(async () => { const dir = await call('exportBackup'); if (dir) toast(`Backup salvato in: ${dir}`, 'info', 9000); }) }, 'Crea un backup…'),
        h('button', { class: 'btn', onClick: () => attempt(async () => { const n = await call('importBackup'); if (n !== null) toast(`Libreria ripristinata (${n} giochi).`, 'info'); }) }, 'Ripristina da un backup…'),
        h('button', { class: 'btn', onClick: () => attempt(() => call('openDataFolder')) }, 'Apri la cartella dei dati'))),
    h('section', { class: 'panel' }, h('h2', {}, 'Informazioni'),
      h('p', {}, 'Descrizioni, date e generi arrivano da Steam Store e Wikipedia/Wikidata; le copertine delle console da libretro e GameTDB. Nessun account o chiave: se un servizio non risponde, il gioco resta in libreria e puoi aggiornarlo dopo.'),
      h('p', { class: 'muted' }, 'Copertine e testi vengono salvati sul tuo computer: la libreria si apre anche senza internet. Gli screenshot si caricano solo online.')));
}
