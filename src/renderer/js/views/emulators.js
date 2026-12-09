import { h } from '../dom.js';
import { app, call, platformLabel, navigate } from '../state.js';
import { openModal, toast, confirmDialog } from '../modal.js';
import { field, spinner } from '../components.js';

export function renderEmulators() {
  const { emulators, constants } = app.data;
  return h('div', { class: 'page' },
    h('h1', {}, 'Emulators'),
    h('p', { class: 'lead' }, 'Connect your emulators once: then, for each game, you only need to point to the ROM file. Games are grouped by console in the sidebar.'),
    emulators.length
      ? h('div', { class: 'emu-list' }, emulators.map(emulatorCard))
      : h('div', { class: 'note' }, 'No emulator set up.'),
    h('h2', {}, 'Add an emulator'),
    h('div', { class: 'preset-grid' }, constants.presets.map((preset) =>
      h('button', { class: 'preset', onClick: () => openEmulatorForm({ ...preset, id: undefined, path: '' }, true) },
        h('strong', {}, preset.name),
        h('small', {}, preset.platforms.map(platformLabel).join(', '))))),
    h('p', { class: 'hint' }, 'Dolphin is ready to use. The others are templates with the most common arguments, to check against your emulator: you can change them any time.'));
}

function emulatorCard(emulator) {
  return h('div', { class: 'emu-card' },
    h('div', { class: 'emu-info' }, h('strong', {}, emulator.name),
      h('small', { title: emulator.path }, emulator.path || 'Path not set'),
      h('div', { class: 'chips' }, emulator.platforms.map((p) => h('span', { class: 'chip' }, platformLabel(p))))),
    h('div', { class: 'row-actions' },
      h('button', { class: 'btn primary small', onClick: () => openScan(emulator) }, 'Import games from a folder'),
      h('button', { class: 'btn small', onClick: () => openEmulatorForm(emulator, false) }, 'Edit'),
      h('button', { class: 'btn danger small', onClick: async () => {
        const used = app.data.games.filter((g) => g.launch.some((o) => o.emulatorId === emulator.id)).length;
        const ok = await confirmDialog(used ? `${used} ${used === 1 ? 'game uses' : 'games use'} this emulator and will not launch until you pick another one. Remove it?` : `Remove ${emulator.name}?`, { okLabel: 'Remove', danger: true });
        if (ok) call('deleteEmulator', { id: emulator.id }).catch((e) => toast(e.message, 'error'));
      } }, 'Remove')));
}

function openEmulatorForm(initial, isNew) {
  openModal({
    title: isNew ? `Add ${initial.name}` : `Edit ${initial.name}`, size: 'md',
    build(modal) {
      const draft = { ...initial, platforms: [...initial.platforms], extensions: [...initial.extensions] };
      const path = h('input', { value: draft.path, spellcheck: 'false', placeholder: initial.exeHint ? `C:\\...\\${initial.exeHint}` : 'C:\\...\\emulator.exe', onInput: (e) => { draft.path = e.target.value; } });
      modal.body.append(
        field('Name', h('input', { value: draft.name, onInput: (e) => { draft.name = e.target.value; } })),
        field('Emulator program', h('div', { class: 'input-row' }, path,
          h('button', { class: 'btn', type: 'button', onClick: async () => {
            try { const f = await call('pickFile', { kind: 'exe' }); if (f) { draft.path = f; path.value = f; } } catch (e) { toast(e.message, 'error'); }
          } }, 'Browse…'))),
        field('Launch arguments', h('input', { value: draft.args, spellcheck: 'false', onInput: (e) => { draft.args = e.target.value; } }),
          '{rom} is replaced with the game file. For Dolphin: -b closes the emulator when the game ends, -e runs the file.'),
        h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Supported consoles'),
          h('div', { class: 'check-grid' }, app.data.constants.platforms.filter((p) => p.id !== 'pc').map((p) =>
            h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: draft.platforms.includes(p.id), onChange: (e) => {
              draft.platforms = e.target.checked ? [...draft.platforms, p.id] : draft.platforms.filter((x) => x !== p.id);
            } }), p.label)))),
        field('File extensions to look for', h('input', { value: draft.extensions.join(', '), onInput: (e) => { draft.extensions = e.target.value.split(/[,\s]+/).filter(Boolean); } }), 'Used when you import a folder of games.'));
      const save = h('button', { class: 'btn primary' }, 'Save');
      save.addEventListener('click', async () => {
        if (!draft.path.trim()) { path.focus(); toast('Enter the path of the emulator program.', 'warn'); return; }
        try {
          const { id: _ignored, exeHint: _hint, ...emulator } = draft;
          await call('saveEmulator', { emulator: { ...emulator, id: initial.id } });
          modal.close();
          toast('Emulator saved', 'info', 3000);
        } catch (error) { toast(error.message, 'error'); }
      });
      modal.footer.append(h('button', { class: 'btn', onClick: () => modal.close() }, 'Cancel'), save);
    }
  });
}

function openScan(emulator) {
  openModal({
    title: `Import games — ${emulator.name}`, size: 'lg',
    build(modal) {
      let found = [];
      const folder = h('input', { value: emulator.romFolder || '', spellcheck: 'false', placeholder: 'Folder with the ROMs or disc images' });
      const list = h('div', { class: 'scan-list' });
      const status = h('div', { class: 'status' });
      const fetchInfo = h('input', { type: 'checkbox', checked: true });
      const importButton = h('button', { class: 'btn primary', disabled: true }, 'Import');

      const scan = async () => {
        if (!folder.value.trim()) return;
        list.replaceChildren(spinner('Looking for games…'));
        try {
          found = (await call('scanRoms', { emulatorId: emulator.id, folder: folder.value.trim() })).map((r) => ({ ...r, selected: !r.already }));
          renderList();
        } catch (error) { found = []; list.replaceChildren(h('p', { class: 'note warn' }, error.message)); importButton.disabled = true; }
      };
      const renderList = () => {
        if (!found.length) { list.replaceChildren(h('p', { class: 'note' }, `No files found (extensions: ${emulator.extensions.join(', ')}).`)); importButton.disabled = true; return; }
        const count = () => found.filter((r) => r.selected).length;
        const update = () => { importButton.disabled = count() === 0; importButton.textContent = `Import ${count()} ${count() === 1 ? 'game' : 'games'}`; };
        list.replaceChildren(...found.map((rom) => h('label', { class: `scan-row ${rom.already ? 'known' : ''}` },
          h('input', { type: 'checkbox', checked: rom.selected, disabled: rom.already, onChange: (e) => { rom.selected = e.target.checked; update(); } }),
          h('input', { class: 'scan-title', value: rom.title, disabled: rom.already, 'aria-label': 'Title', onInput: (e) => { rom.title = e.target.value; } }),
          h('span', { class: 'chip' }, platformLabel(rom.platform)),
          h('small', { title: rom.path }, rom.already ? 'Already in library' : rom.path.split(/[\\/]/).pop()))));
        update();
      };

      modal.body.append(
        field('Folder', h('div', { class: 'input-row' }, folder,
          h('button', { class: 'btn', onClick: async () => { const f = await call('pickFolder').catch(() => null); if (f) { folder.value = f; scan(); } } }, 'Browse…'),
          h('button', { class: 'btn', onClick: scan }, 'Search'))),
        list,
        h('label', { class: 'check' }, fetchInfo, 'Also look up covers and info online (slower, about a second per game)'),
        status);

      importButton.addEventListener('click', async () => {
        const items = found.filter((r) => r.selected && !r.already).map(({ selected, already, ...rest }) => rest);
        if (!items.length) return;
        importButton.disabled = true;
        modal.lock(true);
        status.replaceChildren(spinner(`Importing ${items.length} ${items.length === 1 ? 'game' : 'games'}…`));
        const stop = window.__onProgress = (p) => { if (p) status.replaceChildren(spinner(`${p.done + 1} of ${p.total}: ${p.label}`)); };
        try {
          const result = await call('importRoms', { emulatorId: emulator.id, items, fetchInfo: fetchInfo.checked });
          modal.lock(false);
          modal.close();
          toast(`Imported ${result.added} ${result.added === 1 ? 'game' : 'games'}${fetchInfo.checked ? `, ${result.matched} with online info` : ''}.`, 'info', 7000);
          navigate({ name: 'library' });
        } catch (error) {
          modal.lock(false);
          importButton.disabled = false;
          status.replaceChildren(h('p', { class: 'note warn' }, error.message));
        } finally { if (window.__onProgress === stop) window.__onProgress = null; }
      });
      modal.footer.append(h('button', { class: 'btn', onClick: () => modal.close() }, 'Close'), importButton);
      if (folder.value) scan();
    }
  });
}
