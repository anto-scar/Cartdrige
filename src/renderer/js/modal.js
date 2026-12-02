import { h, icon } from './dom.js';

const stack = [];

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !stack.length) return;
  const top = stack[stack.length - 1];
  if (!top.locked) top.close();
});

// Apre una finestra. "build" riceve { body, footer, close, lock } e la riempie.
export function openModal({ title, size = 'md', build }) {
  const state = { locked: false };
  const body = h('div', { class: 'modal-body' });
  const footer = h('div', { class: 'modal-footer' });
  const closeButton = h('button', { class: 'icon-btn', title: 'Chiudi', 'aria-label': 'Chiudi' }, icon('close', 16));
  const titleEl = h('h2', {}, title);
  const root = h('div', { class: 'modal-backdrop' },
    h('div', { class: `modal ${size}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' }, titleEl, closeButton), body, footer));
  const previous = document.activeElement;

  const api = {
    body, footer,
    setTitle: (text) => { titleEl.textContent = text; },
    // Durante un'operazione lunga la finestra non si chiude per sbaglio.
    lock(value) { state.locked = value; closeButton.disabled = value; },
    get locked() { return state.locked; },
    close() {
      if (state.locked) return;
      const index = stack.indexOf(api);
      if (index >= 0) stack.splice(index, 1);
      root.remove();
      if (previous && previous.isConnected) previous.focus();
      api.onClose?.();
    }
  };
  closeButton.addEventListener('click', () => api.close());
  stack.push(api);
  document.getElementById('modals').append(root);
  build(api);
  const focusable = root.querySelector('input, select, textarea, button.primary');
  focusable?.focus();
  return api;
}

export function confirmDialog(message, { okLabel = 'Conferma', danger = false, title = 'Conferma' } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const modal = openModal({
      title, size: 'sm',
      build({ body, footer, close }) {
        body.append(h('p', { class: 'confirm-text' }, message));
        footer.append(
          h('button', { class: 'btn', onClick: () => { answered = true; resolve(false); close(); } }, 'Annulla'),
          h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onClick: () => { answered = true; resolve(true); close(); } }, okLabel)
        );
      }
    });
    modal.onClose = () => { if (!answered) resolve(false); };
  });
}

export function toast(message, kind = 'info', ms = 5000) {
  const el = h('div', { class: `toast ${kind}`, role: kind === 'error' ? 'alert' : 'status' }, message);
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), kind === 'error' ? Math.max(ms, 8000) : ms);
}

// Menu contestuale posizionato sul punto del clic.
export function contextMenu(event, items) {
  event.preventDefault();
  document.querySelector('.context-menu')?.remove();
  const menu = h('div', { class: 'context-menu', role: 'menu' },
    items.filter(Boolean).map((item) =>
      item === '-' ? h('div', { class: 'sep' }) :
        h('button', { role: 'menuitem', class: item.danger ? 'danger' : '', onClick: () => { menu.remove(); item.run(); } }, item.label)));
  document.body.append(menu);
  const { innerWidth, innerHeight } = window;
  const rect = menu.getBoundingClientRect();
  menu.style.left = `${Math.min(event.clientX, innerWidth - rect.width - 8)}px`;
  menu.style.top = `${Math.min(event.clientY, innerHeight - rect.height - 8)}px`;
  const dismiss = (e) => {
    if (e.type === 'keydown' && e.key !== 'Escape') return;
    menu.remove();
    document.removeEventListener('mousedown', dismiss, true);
    document.removeEventListener('keydown', dismiss, true);
  };
  setTimeout(() => {
    document.addEventListener('mousedown', dismiss, true);
    document.addEventListener('keydown', dismiss, true);
  });
}
