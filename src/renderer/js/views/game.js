import { h, icon } from '../dom.js';
import { call, findGame, imageUrl, isRunning, navigate, platformLabel, tagLabel, app } from '../state.js';
import { toast, openModal, confirmDialog, contextMenu } from '../modal.js';
import { cover, tagChips } from '../components.js';
import { formatLastPlayed, formatPlaytime } from '../format.js';
import { openEditGame } from './edit.js';

export async function play(game, optionId) {
  try {
    await call('launchGame', { id: game.id, optionId });
  } catch (error) {
    toast(error.message, 'error');
  }
}

export function renderGame(id) {
  const game = findGame(id);
  if (!game) {
    return h('div', { class: 'empty-state' }, h('h2', {}, 'Gioco non trovato'),
      h('button', { class: 'btn primary', onClick: () => navigate({ name: 'library' }) }, 'Torna alla libreria'));
  }
  const running = isRunning(game.id);
  const hero = h('div', { class: 'hero' });
  if (game.images.hero) hero.style.backgroundImage = `url("${imageUrl(game.images.hero)}")`;
  else if (game.images.cover) {
    hero.classList.add('from-cover');
    hero.append(h('img', { src: imageUrl(game.images.cover), alt: '' }));
  } else hero.classList.add('plain');
  hero.append(game.images.logo
    ? h('img', { class: 'hero-logo', src: imageUrl(game.images.logo), alt: game.title })
    : h('h1', { class: 'hero-title' }, game.title));

  return h('div', { class: 'game-page' }, hero, actionBar(game, running), h('div', { class: 'game-columns' }, mainColumn(game), sideColumn(game)));
}

function actionBar(game, running) {
  const [first, ...others] = game.launch;
  let playControl;
  if (!first) {
    playControl = h('button', { class: 'play setup', onClick: () => openEditGame(game.id) }, icon('gear', 18), 'CONFIGURA AVVIO');
  } else if (running) {
    playControl = h('button', { class: 'play running', onClick: () => call('stopTracking', { id: game.id }).catch((e) => toast(e.message, 'error')), title: 'Smetti di contare il tempo di gioco' }, 'IN ESECUZIONE');
  } else {
    const main = h('button', { class: 'play-main', onClick: () => play(game, first.id) }, icon('play', 18), first.label.toUpperCase());
    const more = others.length > 0 && h('button', { class: 'play-more', 'aria-label': 'Altre opzioni di avvio', onClick: (e) => {
      const box = e.currentTarget.getBoundingClientRect();
      contextMenu({ preventDefault() {}, clientX: box.left, clientY: box.bottom + 4 }, others.map((o) => ({ label: o.label, run: () => play(game, o.id) })));
    } }, icon('chevron', 16));
    playControl = h('div', { class: 'play split' }, main, more);
  }

  return h('div', { class: 'action-bar' },
    playControl,
    stat('ULTIMO AVVIO', formatLastPlayed(game.lastPlayed)),
    stat('TEMPO DI GIOCO', formatPlaytime(game.playSeconds)),
    stat('PIATTAFORMA', platformLabel(game.platform)),
    h('span', { class: 'spacer' }),
    h('button', { class: `icon-btn big ${game.favorite ? 'on' : ''}`, title: game.favorite ? 'Togli dai preferiti' : 'Aggiungi ai preferiti', 'aria-pressed': String(game.favorite),
      onClick: () => call('updateGame', { id: game.id, patch: { favorite: !game.favorite } }).catch((e) => toast(e.message, 'error')) }, icon('heart', 20)),
    h('button', { class: 'icon-btn big', title: 'Modifica', onClick: () => openEditGame(game.id) }, icon('gear', 20)));
}

const stat = (label, value) => h('div', { class: 'stat' }, h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, value));

function mainColumn(game) {
  const { info } = game;
  const blocks = [];
  blocks.push(h('section', { class: 'block' }, h('h3', {}, 'Informazioni'),
    info.description
      ? h('p', { class: 'description' }, info.description)
      : h('p', { class: 'muted' }, 'Nessuna descrizione. Usa “Modifica → Info online” per cercarla.')));
  if (info.about && info.about !== info.description) blocks.push(expandable('Approfondimento', info.about));
  if (info.screenshots.length) {
    blocks.push(h('section', { class: 'block' }, h('h3', {}, 'Immagini'),
      h('div', { class: 'shots' }, info.screenshots.map((s) =>
        h('button', { class: 'shot', onClick: () => lightbox(s.full), 'aria-label': 'Ingrandisci immagine' }, h('img', { src: s.thumb, alt: '', loading: 'lazy' }))))));
  }
  return h('div', { class: 'main-col' }, blocks);
}

function expandable(title, text) {
  const body = h('p', { class: 'description clamp' }, text);
  const toggle = h('button', { class: 'link', onClick: () => { const open = body.classList.toggle('clamp'); toggle.textContent = open ? 'Mostra tutto' : 'Mostra meno'; } }, 'Mostra tutto');
  return h('section', { class: 'block' }, h('h3', {}, title), body, toggle);
}

function lightbox(src) {
  openModal({ title: 'Immagine', size: 'xl', build({ body, footer, close }) {
    body.append(h('img', { class: 'lightbox', src, alt: '' }));
    footer.append(h('button', { class: 'btn', onClick: close }, 'Chiudi'));
  } });
}

function sideColumn(game) {
  const { info } = game;
  const rows = [
    ['Sviluppatore', info.developers.join(', ')],
    ['Editore', info.publishers.join(', ')],
    ['Uscita', info.releaseDate],
    ['Genere', info.genres.join(', ')]
  ].filter(([, v]) => v);

  const modes = h('div', { class: 'chips editable' }, app.data.constants.tags.map((t) => {
    const on = game.tags.includes(t.id);
    return h('button', { class: `chip tag-${t.id} ${on ? 'on' : 'off'}`, 'aria-pressed': String(on), title: on ? 'Clicca per togliere' : 'Clicca per aggiungere',
      onClick: () => call('updateGame', { id: game.id, patch: { tags: on ? game.tags.filter((x) => x !== t.id) : [...game.tags, t.id], tagsManual: true } }).catch((e) => toast(e.message, 'error')) }, t.label);
  }));

  const launch = h('section', { class: 'side-card' }, h('h4', {}, 'AVVIO'),
    game.launch.length
      ? game.launch.map((o) => h('div', { class: 'launch-row' },
        h('div', { class: 'launch-text' }, h('strong', {}, o.label), h('small', { title: o.path }, o.path || '—')),
        h('button', { class: 'icon-btn', title: 'Mostra nella cartella', disabled: o.type === 'link' || !o.path, onClick: () => call('showInFolder', { id: game.id, optionId: o.id }).catch((e) => toast(e.message, 'error')) }, icon('folder', 16))))
      : h('p', { class: 'muted' }, 'Nessun percorso impostato.'));

  return h('aside', { class: 'side-col' },
    rows.length > 0 && h('section', { class: 'side-card' }, h('h4', {}, 'DETTAGLI'), rows.map(([k, v]) => h('div', { class: 'detail' }, h('span', {}, k), h('span', {}, v)))),
    h('section', { class: 'side-card' }, h('h4', {}, 'MODALITÀ'), modes, h('p', { class: 'hint' }, 'Usate dall’estrazione casuale. Cliccale per correggerle.')),
    launch,
    game.collections.length > 0 && h('section', { class: 'side-card' }, h('h4', {}, 'RACCOLTE'), tagChipsPlain(game.collections)),
    info.sources.length > 0 && h('section', { class: 'side-card' }, h('h4', {}, 'FONTI'),
      info.sources.map((s) => h('button', { class: 'link block-link', onClick: () => call('openWeb', { url: s.url }).catch((e) => toast(e.message, 'error')) }, `${s.name} ↗`))));
}

const tagChipsPlain = (list) => h('div', { class: 'chips' }, list.map((c) => h('span', { class: 'chip' }, c)));
export { tagChips, tagLabel, cover, confirmDialog };
