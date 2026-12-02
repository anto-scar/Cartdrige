import { h } from '../dom.js';
import { app, call, platformLabel, navigate } from '../state.js';
import { openModal, toast, confirmDialog } from '../modal.js';
import { field, spinner } from '../components.js';

export function renderEmulators() {
  const { emulators, constants } = app.data;
  return h('div', { class: 'page' },
    h('h1', {}, 'Emulatori'),
    h('p', { class: 'lead' }, 'Collega gli emulatori una volta sola: poi, per ogni gioco, basta indicare il file della ROM. I giochi vengono divisi per console nella barra laterale.'),
    emulators.length
      ? h('div', { class: 'emu-list' }, emulators.map(emulatorCard))
      : h('div', { class: 'note' }, 'Nessun emulatore configurato.'),
    h('h2', {}, 'Aggiungi un emulatore'),
    h('div', { class: 'preset-grid' }, constants.presets.map((preset) =>
      h('button', { class: 'preset', onClick: () => openEmulatorForm({ ...preset, id: undefined, path: '' }, true) },
        h('strong', {}, preset.name),
        h('small', {}, preset.platforms.map(platformLabel).join(', '))))),
    h('p', { class: 'hint' }, 'Dolphin è pronto all’uso. Gli altri sono modelli con gli argomenti più comuni, da verificare con il tuo emulatore: puoi cambiarli quando vuoi.'));
}

function emulatorCard(emulator) {
  return h('div', { class: 'emu-card' },
    h('div', { class: 'emu-info' }, h('strong', {}, emulator.name),
      h('small', { title: emulator.path }, emulator.path || 'Percorso non impostato'),
      h('div', { class: 'chips' }, emulator.platforms.map((p) => h('span', { class: 'chip' }, platformLabel(p))))),
    h('div', { class: 'row-actions' },
      h('button', { class: 'btn primary small', onClick: () => openScan(emulator) }, 'Importa giochi da una cartella'),
      h('button', { class: 'btn small', onClick: () => openEmulatorForm(emulator, false) }, 'Modifica'),
      h('button', { class: 'btn danger small', onClick: async () => {
        const used = app.data.games.filter((g) => g.launch.some((o) => o.emulatorId === emulator.id)).length;
        const ok = await confirmDialog(used ? `${used} giochi usano questo emulatore e non si avvieranno più finché non ne scegli un altro. Rimuoverlo?` : `Rimuovere ${emulator.name}?`, { okLabel: 'Rimuovi', danger: true });
        if (ok) call('deleteEmulator', { id: emulator.id }).catch((e) => toast(e.message, 'error'));
      } }, 'Rimuovi')));
}

function openEmulatorForm(initial, isNew) {
  openModal({
    title: isNew ? `Aggiungi ${initial.name}` : `Modifica ${initial.name}`, size: 'md',
    build(modal) {
      const draft = { ...initial, platforms: [...initial.platforms], extensions: [...initial.extensions] };
      const path = h('input', { value: draft.path, spellcheck: 'false', placeholder: initial.exeHint ? `C:\\...\\${initial.exeHint}` : 'C:\\...\\emulatore.exe', onInput: (e) => { draft.path = e.target.value; } });
      modal.body.append(
        field('Nome', h('input', { value: draft.name, onInput: (e) => { draft.name = e.target.value; } })),
        field('Programma dell’emulatore', h('div', { class: 'input-row' }, path,
          h('button', { class: 'btn', type: 'button', onClick: async () => {
            try { const f = await call('pickFile', { kind: 'exe' }); if (f) { draft.path = f; path.value = f; } } catch (e) { toast(e.message, 'error'); }
          } }, 'Sfoglia…'))),
        field('Argomenti di avvio', h('input', { value: draft.args, spellcheck: 'false', onInput: (e) => { draft.args = e.target.value; } }),
          '{rom} viene sostituito con il file del gioco. Per Dolphin: -b chiude l’emulatore alla fine della partita, -e avvia il file.'),
        h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Console supportate'),
          h('div', { class: 'check-grid' }, app.data.constants.platforms.filter((p) => p.id !== 'pc').map((p) =>
            h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: draft.platforms.includes(p.id), onChange: (e) => {
              draft.platforms = e.target.checked ? [...draft.platforms, p.id] : draft.platforms.filter((x) => x !== p.id);
            } }), p.label)))),
        field('Estensioni dei file da cercare', h('input', { value: draft.extensions.join(', '), onInput: (e) => { draft.extensions = e.target.value.split(/[,\s]+/).filter(Boolean); } }), 'Usate quando importi una cartella di giochi.'));
      const save = h('button', { class: 'btn primary' }, 'Salva');
      save.addEventListener('click', async () => {
        if (!draft.path.trim()) { path.focus(); toast('Indica il percorso del programma dell’emulatore.', 'warn'); return; }
        try {
          const { id: _ignored, exeHint: _hint, ...emulator } = draft;
          await call('saveEmulator', { emulator: { ...emulator, id: initial.id } });
          modal.close();
          toast('Emulatore salvato', 'info', 3000);
        } catch (error) { toast(error.message, 'error'); }
      });
      modal.footer.append(h('button', { class: 'btn', onClick: () => modal.close() }, 'Annulla'), save);
    }
  });
}

function openScan(emulator) {
  openModal({
    title: `Importa giochi — ${emulator.name}`, size: 'lg',
    build(modal) {
      let found = [];
      const folder = h('input', { value: emulator.romFolder || '', spellcheck: 'false', placeholder: 'Cartella con le ROM o le immagini dei dischi' });
      const list = h('div', { class: 'scan-list' });
      const status = h('div', { class: 'status' });
      const fetchInfo = h('input', { type: 'checkbox', checked: true });
      const importButton = h('button', { class: 'btn primary', disabled: true }, 'Importa');

      const scan = async () => {
        if (!folder.value.trim()) return;
        list.replaceChildren(spinner('Cerco i giochi…'));
        try {
          found = (await call('scanRoms', { emulatorId: emulator.id, folder: folder.value.trim() })).map((r) => ({ ...r, selected: !r.already }));
          renderList();
        } catch (error) { found = []; list.replaceChildren(h('p', { class: 'note warn' }, error.message)); importButton.disabled = true; }
      };
      const renderList = () => {
        if (!found.length) { list.replaceChildren(h('p', { class: 'note' }, `Nessun file trovato (estensioni: ${emulator.extensions.join(', ')}).`)); importButton.disabled = true; return; }
        const count = () => found.filter((r) => r.selected).length;
        const update = () => { importButton.disabled = count() === 0; importButton.textContent = `Importa ${count()} giochi`; };
        list.replaceChildren(...found.map((rom) => h('label', { class: `scan-row ${rom.already ? 'known' : ''}` },
          h('input', { type: 'checkbox', checked: rom.selected, disabled: rom.already, onChange: (e) => { rom.selected = e.target.checked; update(); } }),
          h('input', { class: 'scan-title', value: rom.title, disabled: rom.already, 'aria-label': 'Titolo', onInput: (e) => { rom.title = e.target.value; } }),
          h('span', { class: 'chip' }, platformLabel(rom.platform)),
          h('small', { title: rom.path }, rom.already ? 'Già in libreria' : rom.path.split(/[\\/]/).pop()))));
        update();
      };

      modal.body.append(
        field('Cartella', h('div', { class: 'input-row' }, folder,
          h('button', { class: 'btn', onClick: async () => { const f = await call('pickFolder').catch(() => null); if (f) { folder.value = f; scan(); } } }, 'Sfoglia…'),
          h('button', { class: 'btn', onClick: scan }, 'Cerca'))),
        list,
        h('label', { class: 'check' }, fetchInfo, 'Cerca anche copertine e informazioni online (più lento, circa un secondo a gioco)'),
        status);

      importButton.addEventListener('click', async () => {
        const items = found.filter((r) => r.selected && !r.already).map(({ selected, already, ...rest }) => rest);
        if (!items.length) return;
        importButton.disabled = true;
        modal.lock(true);
        status.replaceChildren(spinner(`Importo ${items.length} giochi…`));
        const stop = window.__onProgress = (p) => { if (p) status.replaceChildren(spinner(`${p.done + 1} di ${p.total}: ${p.label}`)); };
        try {
          const result = await call('importRoms', { emulatorId: emulator.id, items, fetchInfo: fetchInfo.checked });
          modal.lock(false);
          modal.close();
          toast(`Importati ${result.added} giochi${fetchInfo.checked ? `, ${result.matched} con informazioni online` : ''}.`, 'info', 7000);
          navigate({ name: 'library' });
        } catch (error) {
          modal.lock(false);
          importButton.disabled = false;
          status.replaceChildren(h('p', { class: 'note warn' }, error.message));
        } finally { if (window.__onProgress === stop) window.__onProgress = null; }
      });
      modal.footer.append(h('button', { class: 'btn', onClick: () => modal.close() }, 'Chiudi'), importButton);
      if (folder.value) scan();
    }
  });
}
