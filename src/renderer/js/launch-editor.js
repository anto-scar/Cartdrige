import { h } from './dom.js';
import { app, call } from './state.js';
import { field, select } from './components.js';
import { toast } from './modal.js';

const TYPES = [
  { value: 'program', label: 'Programma o script (.exe, .bat, .lnk)' },
  { value: 'emulator', label: 'Gioco per emulatore (ROM / immagine disco)' },
  { value: 'link', label: 'Indirizzo di un altro launcher (steam://, epic…)' }
];

// Modulo di una singola opzione di avvio. value() restituisce i dati inseriti.
export function launchEditor(initial, { platform, onRemove } = {}) {
  const option = { id: initial?.id, label: 'Gioca', type: 'program', path: '', args: '', cwd: '', emulatorId: '', processName: '', runAsAdmin: false, ...initial };
  const matching = () => app.data.emulators.filter((e) => !platform || e.platforms.includes(platform));
  if (!initial) {
    const emulator = matching()[0];
    if (platform && platform !== 'pc' && emulator) Object.assign(option, { type: 'emulator', emulatorId: emulator.id });
  }

  const root = h('div', { class: 'launch-editor' });
  const refresh = () => {
    const emulators = app.data.emulators;
    const label = h('input', { value: option.label, maxlength: 60, onInput: (e) => { option.label = e.target.value; } });
    const typeSelect = select(TYPES, option.type, (value) => { option.type = value; if (value === 'emulator' && !option.emulatorId) option.emulatorId = (matching()[0] || emulators[0])?.id || ''; refresh(); });
    const pathInput = h('input', {
      value: option.path, spellcheck: 'false',
      placeholder: option.type === 'link' ? 'steam://rungameid/12345' : option.type === 'emulator' ? 'C:\\Giochi\\Wii\\Gioco.rvz' : 'C:\\Giochi\\Gioco\\gioco.exe',
      onInput: (e) => { option.path = e.target.value; }
    });
    const browse = option.type === 'link' ? null : h('button', { class: 'btn', type: 'button', onClick: async () => {
      try {
        const file = await call('pickFile', { kind: option.type === 'emulator' ? 'rom' : 'program' });
        if (file) { option.path = file; pathInput.value = file; }
      } catch (error) { toast(error.message, 'error'); }
    } }, 'Sfoglia…');

    const pathLabel = option.type === 'link' ? 'Indirizzo' : option.type === 'emulator' ? 'File del gioco' : 'Percorso del gioco';
    const parts = [
      h('div', { class: 'row' }, field('Nome del pulsante', label), field('Tipo di avvio', typeSelect)),
      field(pathLabel, h('div', { class: 'input-row' }, pathInput, browse))
    ];

    if (option.type === 'emulator') {
      if (!emulators.length) {
        parts.push(h('p', { class: 'note warn' }, 'Non hai ancora configurato nessun emulatore: aggiungilo dalla scheda Emulatori, poi torna qui.'));
      } else {
        parts.push(field('Emulatore', select(
          emulators.map((e) => ({ value: e.id, label: e.name })), option.emulatorId, (value) => { option.emulatorId = value; })));
      }
    }

    const advanced = h('details', { class: 'advanced', open: Boolean(option.args || option.cwd || option.processName || option.runAsAdmin) },
      h('summary', {}, 'Opzioni avanzate'),
      field('Argomenti aggiuntivi', h('input', { value: option.args, spellcheck: 'false', placeholder: option.type === 'emulator' ? 'Opzionale' : '-windowed -skipintro', onInput: (e) => { option.args = e.target.value; } })),
      option.type !== 'link' && field('Cartella di lavoro', h('input', { value: option.cwd, spellcheck: 'false', placeholder: 'Vuota = cartella del programma', onInput: (e) => { option.cwd = e.target.value; } })),
      field('Processo da seguire per contare le ore', h('input', { value: option.processName, spellcheck: 'false', placeholder: 'es. iw3mp.exe', onInput: (e) => { option.processName = e.target.value; } }),
        'Serve se il gioco parte tramite un altro launcher: senza, le ore potrebbero non venire contate.'),
      option.type !== 'link' && h('label', { class: 'check' },
        h('input', { type: 'checkbox', checked: option.runAsAdmin, onChange: (e) => { option.runAsAdmin = e.target.checked; } }),
        'Avvia come amministratore'));
    parts.push(advanced);
    if (onRemove) parts.push(h('button', { class: 'btn danger small', type: 'button', onClick: onRemove }, 'Rimuovi questa opzione'));
    root.replaceChildren(...parts);
  };
  refresh();

  return {
    element: root,
    value: () => ({ ...option }),
    setPlatform(next) { platform = next; }
  };
}
