import { h } from '../dom.js';
import { openModal, toast } from '../modal.js';
import { call, navigate, app } from '../state.js';
import { field, platformOptions, select, spinner } from '../components.js';
import { searchPanel } from '../search.js';
import { launchEditor } from '../launch-editor.js';

// Aggiunta di un gioco: 1) ricerca  2) titolo e percorso di avvio.
export function openAddGame({ presetPlatform } = {}) {
  openModal({
    title: 'Aggiungi un gioco', size: 'lg',
    build(modal) {
      let chosen = null;
      showSearch();

      function showSearch() {
        modal.setTitle('Aggiungi un gioco');
        const panel = searchPanel({ platform: presetPlatform || 'pc', onPick: (item) => { chosen = item; showDetails(panel.input.value.trim(), panel.platform()); } });
        modal.body.replaceChildren(
          h('p', { class: 'lead' }, 'Scrivi il nome del gioco: copertina, descrizione e dettagli vengono cercati online.'),
          panel.element);
        modal.footer.replaceChildren(
          h('button', { class: 'btn', onClick: () => modal.close() }, 'Annulla'),
          h('button', { class: 'btn', onClick: () => { chosen = null; showDetails(panel.input.value.trim(), panel.platform()); } }, 'Aggiungi senza informazioni online'));
        panel.input.focus();
      }

      function showDetails(typed, platform) {
        modal.setTitle(chosen ? 'Conferma e imposta l’avvio' : 'Aggiungi senza informazioni');
        const title = h('input', { value: chosen?.title || typed, maxlength: 200 });
        const platformSelect = select(platformOptions(), platform);
        const collections = h('input', { placeholder: 'Raccolte, separate da virgola (facoltativo)', maxlength: 200 });
        const editor = launchEditor(null, { platform });
        platformSelect.addEventListener('change', () => editor.setPlatform(platformSelect.value));
        const status = h('div', { class: 'status' });

        modal.body.replaceChildren(
          chosen && h('div', { class: 'picked' }, chosen.thumb && h('img', { src: chosen.thumb, alt: '' }),
            h('div', {}, h('strong', {}, chosen.title), h('small', {}, `Informazioni da ${chosen.source === 'steam' ? 'Steam Store' : 'Wikipedia'}`))),
          h('div', { class: 'row' }, field('Titolo nella libreria', title), field('Piattaforma', platformSelect, chosen ? 'Cambiala solo se non corrisponde.' : null)),
          h('h3', {}, 'Come si avvia'),
          editor.element,
          field('Raccolte', collections),
          status);

        const add = h('button', { class: 'btn primary' }, 'Aggiungi alla libreria');
        add.addEventListener('click', async () => {
          if (!title.value.trim()) { title.focus(); return; }
          const launch = editor.value();
          add.disabled = true;
          modal.lock(true);
          status.replaceChildren(spinner(chosen ? 'Scarico copertina e informazioni…' : 'Salvo…'));
          try {
            const { id, warning } = await call('addGame', {
              title: title.value.trim(), platform: platformSelect.value, candidate: chosen,
              launch: launch.path ? [launch] : [],
              collections: collections.value.split(',').map((c) => c.trim()).filter(Boolean)
            });
            modal.lock(false);
            modal.close();
            if (warning) toast(warning, 'warn', 9000);
            else if (!launch.path) toast('Gioco aggiunto. Ricorda di impostare il percorso di avvio da "Modifica".', 'info', 7000);
            navigate({ name: 'game', id });
          } catch (error) {
            modal.lock(false);
            add.disabled = false;
            status.replaceChildren(h('p', { class: 'note warn' }, error.message));
          }
        });
        modal.footer.replaceChildren(h('button', { class: 'btn', onClick: showSearch }, 'Indietro'), add);
      }
    }
  });
}

export const hasEmulators = () => app.data.emulators.length > 0;
