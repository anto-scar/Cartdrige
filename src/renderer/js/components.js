import { h, icon } from './dom.js';
import { app, imageUrl, platformLabel, tagLabel, isRunning } from './state.js';

// Copertina con ripiego: se manca l'immagine si disegna una tessera con il titolo.
export function cover(game, className = '') {
  const box = h('div', { class: `cover ${className}` });
  const file = game.images.cover;
  if (!file) {
    box.classList.add('empty');
    box.style.setProperty('--hue', String(hue(game.title)));
    box.append(h('span', { class: 'cover-title' }, game.title), h('span', { class: 'cover-platform' }, platformLabel(game.platform)));
    return box;
  }
  const bg = h('img', { class: 'cover-bg', src: imageUrl(file), alt: '', 'aria-hidden': 'true' });
  const fg = h('img', { class: 'cover-fg', src: imageUrl(file), alt: game.title, loading: 'lazy' });
  // Le copertine orizzontali o quadrate vengono contenute senza tagliarle.
  fg.addEventListener('load', () => {
    if (fg.naturalWidth / fg.naturalHeight > 0.8) box.classList.add('wide');
  });
  fg.addEventListener('error', () => {
    box.replaceChildren(h('span', { class: 'cover-title' }, game.title));
    box.classList.add('empty');
    box.style.setProperty('--hue', String(hue(game.title)));
  });
  box.append(bg, fg);
  return box;
}

function hue(text) {
  let value = 0;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) % 360;
  return value;
}

export function gameCard(game, { onOpen, onMenu, size = '' }) {
  const card = h('button', { class: `card ${size}`, title: game.title, onClick: onOpen, onContextmenu: onMenu },
    cover(game),
    isRunning(game.id) && h('span', { class: 'badge running' }, 'In esecuzione'),
    game.favorite && h('span', { class: 'badge fav' }, icon('heart', 12)),
    h('span', { class: 'card-name' }, game.title));
  return card;
}

export function tagChips(tags) {
  return h('div', { class: 'chips' }, tags.map((t) => h('span', { class: `chip tag-${t}` }, tagLabel(t))));
}

export function field(label, control, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint && h('span', { class: 'hint' }, hint));
}

export function select(options, value, onChange) {
  return h('select', { onChange: onChange && ((e) => onChange(e.target.value)) },
    options.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)));
}

export const platformOptions = () => app.data.constants.platforms.map((p) => ({ value: p.id, label: p.label }));

export function spinner(label) {
  return h('div', { class: 'busy' }, h('span', { class: 'spin' }), label && h('span', {}, label));
}
