// Costruzione sicura del DOM: il testo arriva sempre come testo, mai come HTML.
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (['value', 'checked', 'disabled', 'selected', 'readOnly'].includes(key)) el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function clear(el) {
  el.replaceChildren();
  return el;
}

const ICONS = {
  heart: 'M12 21s-7.5-4.6-9.6-9.3C1 8.4 3 5 6.4 5c2 0 3.6 1.2 4.6 2.8h2C14 6.2 15.6 5 17.6 5 21 5 23 8.400 21.600 11.700 19.500 16.400 12 21 12 21z',
  gear: 'M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zm8.600 5.400l1.800 1.400-1.800 3.200-2.200-.8a7.600 7.600 0 01-1.700 1l-.4 2.300h-3.600l-.4-2.300a7.600 7.600 0 01-1.700-1l-2.200.8-1.800-3.200 1.800-1.400a7.800 7.800 0 010-2l-1.800-1.400 1.800-3.200 2.200.8a7.600 7.600 0 011.700-1l.4-2.300h3.600l.4 2.300a7.600 7.600 0 011.700 1l2.200-.8 1.800 3.200-1.800 1.400a7.800 7.800 0 010 2z',
  play: 'M7 4.500v15l12.500-7.500z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  back: 'M15.500 4.500L8 12l7.500 7.500 1.500-1.500L11 12l6-6z',
  forward: 'M8.500 4.500L16 12l-7.500 7.500L7 18l6-6-6-6z',
  search: 'M10 4a6 6 0 104 10.500l5 5 1.500-1.500-5-5A6 6 0 0010 4zm0 2a4 4 0 110 8 4 4 0 010-8z',
  dice: 'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zm3 4a1.500 1.500 0 100 3 1.500 1.500 0 000-3zm8 7a1.500 1.500 0 100 3 1.500 1.500 0 000-3zm-4-3.500a1.500 1.500 0 100 3 1.500 1.500 0 000-3z',
  folder: 'M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z',
  trash: 'M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z',
  lock: 'M7 10V8a5 5 0 0110 0v2h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zm2 0h6V8a3 3 0 00-6 0z',
  unlock: 'M17 10h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1h8V8a3 3 0 00-5.800-1.100l-1.900-.7A5 5 0 0116 8z',
  close: 'M6 5l6 6 6-6 1.500 1.500-6 6 6 6L18 20l-6-6-6 6-1.500-1.500 6-6-6-6z',
  chevron: 'M6 9l6 6 6-6',
  refresh: 'M12 5a7 7 0 016.500 4.400L21 8v6h-6l2.200-2.200A5 5 0 007 12H5a7 7 0 017-7zm0 14a7 7 0 01-6.500-4.400L3 16v-6h6l-2.200 2.200A5 5 0 0017 12h2a7 7 0 01-7 7z',
  check: 'M9 16.200l-3.500-3.500L4 14.200l5 5 11-11-1.500-1.500z',
  pad: 'M7 8h10a5 5 0 014.900 6l-.8 4a2 2 0 01-3.400 1L15 16H9l-2.700 3a2 2 0 01-3.400-1l-.8-4A5 5 0 017 8zm1 2v1H7v2h1v1h2v-1h1v-2h-1v-1zm8 1a1 1 0 100 2 1 1 0 000-2z'
};

export function icon(name, size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name] || '');
  if (name === 'chevron') {
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
  } else {
    path.setAttribute('fill', 'currentColor');
  }
  svg.append(path);
  return svg;
}
