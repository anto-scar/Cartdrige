import { h } from './dom.js';
import { app, call } from './state.js';
import { field, select } from './components.js';
import { toast } from './modal.js';

const TYPES = [
  { value: 'program', label: 'Program or script (.exe, .bat, .lnk)' },
  { value: 'emulator', label: 'Emulated game (ROM / disc image)' },
  { value: 'link', label: 'Address for another launcher (steam://, epic…)' }
];

// Form for a single launch option. value() returns the entered data.
export function launchEditor(initial, { platform, onRemove } = {}) {
  const option = { id: initial?.id, label: 'Play', type: 'program', path: '', args: '', cwd: '', emulatorId: '', processName: '', runAsAdmin: false, ...initial };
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
      placeholder: option.type === 'link' ? 'steam://rungameid/12345' : option.type === 'emulator' ? 'C:\\Games\\Wii\\Game.rvz' : 'C:\\Games\\Game\\game.exe',
      onInput: (e) => { option.path = e.target.value; }
    });
    const browse = option.type === 'link' ? null : h('button', { class: 'btn', type: 'button', onClick: async () => {
      try {
        const file = await call('pickFile', { kind: option.type === 'emulator' ? 'rom' : 'program' });
        if (file) { option.path = file; pathInput.value = file; }
      } catch (error) { toast(error.message, 'error'); }
    } }, 'Browse…');

    const pathLabel = option.type === 'link' ? 'Address' : option.type === 'emulator' ? 'Game file' : 'Game path';
    const parts = [
      h('div', { class: 'row' }, field('Button name', label), field('Launch type', typeSelect)),
      field(pathLabel, h('div', { class: 'input-row' }, pathInput, browse))
    ];

    if (option.type === 'emulator') {
      if (!emulators.length) {
        parts.push(h('p', { class: 'note warn' }, 'No emulator is set up yet: add one from the Emulators tab, then come back here.'));
      } else {
        parts.push(field('Emulator', select(
          emulators.map((e) => ({ value: e.id, label: e.name })), option.emulatorId, (value) => { option.emulatorId = value; })));
      }
    }

    const advanced = h('details', { class: 'advanced', open: Boolean(option.args || option.cwd || option.processName || option.runAsAdmin) },
      h('summary', {}, 'Advanced options'),
      field('Extra arguments', h('input', { value: option.args, spellcheck: 'false', placeholder: option.type === 'emulator' ? 'Optional' : '-windowed -skipintro', onInput: (e) => { option.args = e.target.value; } })),
      option.type !== 'link' && field('Working folder', h('input', { value: option.cwd, spellcheck: 'false', placeholder: 'Empty = program folder', onInput: (e) => { option.cwd = e.target.value; } })),
      field('Process to track for play time', h('input', { value: option.processName, spellcheck: 'false', placeholder: 'e.g. iw3mp.exe', onInput: (e) => { option.processName = e.target.value; } }),
        'Needed if the game starts through another launcher: without it, play time may not be counted.'),
      option.type !== 'link' && h('label', { class: 'check' },
        h('input', { type: 'checkbox', checked: option.runAsAdmin, onChange: (e) => { option.runAsAdmin = e.target.checked; } }),
        'Run as administrator'));
    parts.push(advanced);
    if (onRemove) parts.push(h('button', { class: 'btn danger small', type: 'button', onClick: onRemove }, 'Remove this option'));
    root.replaceChildren(...parts);
  };
  refresh();

  return {
    element: root,
    value: () => ({ ...option }),
    setPlatform(next) { platform = next; }
  };
}
