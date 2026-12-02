import { h } from '../dom.js';
import { openModal, toast, confirmDialog } from '../modal.js';
import { call, findGame, app, navigate, imageUrl } from '../state.js';
import { field, platformOptions, select, spinner } from '../components.js';
import { launchEditor } from '../launch-editor.js';
import { searchPanel } from '../search.js';

export function openEditGame(gameId) {
  const game = findGame(gameId);
  if (!game) return;
  openModal({
    title: `Modifica — ${game.title}`, size: 'lg',
    build(modal) {
      const draft = { title: game.title, platform: game.platform, tags: [...game.tags], collections: game.collections.join(', '), description: game.info.description };
      let tagsTouched = false;
      const editors = [];
      let tab = 'general';
      const tabs = h('div', { class: 'tabs' });
      const panel = h('div', { class: 'tab-panel' });

      const render = () => {
        tabs.replaceChildren(...[['general', 'Generale'], ['launch', 'Avvio'], ['images', 'Immagini'], ['online', 'Info online']].map(([id, label]) =>
          h('button', { class: `tab ${tab === id ? 'active' : ''}`, type: 'button', onClick: () => { tab = id; render(); } }, label)));
        panel.replaceChildren(...({ general, launch, images, online }[tab])());
      };

      function general() {
        return [
          h('div', { class: 'row' },
            field('Titolo', h('input', { value: draft.title, maxlength: 200, onInput: (e) => { draft.title = e.target.value; } })),
            field('Piattaforma', select(platformOptions(), draft.platform, (v) => { draft.platform = v; }))),
          field('Raccolte', h('input', { value: draft.collections, placeholder: 'Separate da virgola', onInput: (e) => { draft.collections = e.target.value; } }), 'Compaiono come gruppi nella barra laterale.'),
          h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Modalità di gioco'),
            h('div', { class: 'check-grid' }, app.data.constants.tags.map((t) =>
              h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: draft.tags.includes(t.id), onChange: (e) => {
                tagsTouched = true;
                draft.tags = e.target.checked ? [...draft.tags, t.id] : draft.tags.filter((x) => x !== t.id);
              } }), t.label))),
            h('span', { class: 'hint' }, 'Servono ai filtri dell’estrazione casuale. Quelle trovate online sono solo una proposta: correggile pure.')),
          field('Descrizione', h('textarea', { rows: 6, onInput: (e) => { draft.description = e.target.value; } }, draft.description))
        ];
      }

      function launch() {
        if (!editors.length) (game.launch.length ? game.launch : [null]).forEach((o) => editors.push(launchEditor(o, { platform: draft.platform })));
        const list = editors.map((editor, index) => {
          if (editors.length > 1) {
            const remove = h('button', { class: 'btn danger small', type: 'button', onClick: () => { editors.splice(index, 1); render(); } }, 'Rimuovi questa opzione');
            return h('div', { class: 'option-block' }, h('h3', {}, `Opzione ${index + 1}`), editor.element, remove);
          }
          return h('div', { class: 'option-block' }, editor.element);
        });
        return [
          h('p', { class: 'lead' }, 'Puoi avere più pulsanti di avvio, per esempio “Campagna” e “Multiplayer”. Il primo è quello del pulsante Gioca.'),
          ...list,
          h('button', { class: 'btn', type: 'button', onClick: () => { editors.push(launchEditor(null, { platform: draft.platform })); render(); } }, '+ Aggiungi un’altra opzione di avvio')
        ];
      }

      function images() {
        const row = (kind, label, hint) => {
          const file = (findGame(game.id) || game).images[kind];
          return h('div', { class: 'image-row' },
            file ? h('img', { src: imageUrl(file), alt: '' }) : h('div', { class: 'image-placeholder' }, 'Nessuna'),
            h('div', {}, h('strong', {}, label), h('small', {}, hint),
              h('div', { class: 'row-actions' },
                h('button', { class: 'btn small', type: 'button', onClick: async () => {
                  try { if (await call('chooseImage', { id: game.id, kind })) { toast('Immagine aggiornata', 'info', 2500); render(); } } catch (e) { toast(e.message, 'error'); }
                } }, 'Scegli un file…'),
                file && h('button', { class: 'btn small', type: 'button', onClick: async () => { await call('removeImage', { id: game.id, kind }); render(); } }, 'Togli'))));
        };
        return [row('cover', 'Copertina', 'Formato verticale, ideale 600×900'), row('hero', 'Sfondo della pagina', 'Immagine larga, ideale 1920×620'), row('logo', 'Logo del titolo', 'PNG trasparente, facoltativo')];
      }

      function online() {
        const search = searchPanel({
          query: game.title, platform: draft.platform, lockPlatform: false,
          onPick: async (item) => {
            const ok = await confirmDialog('Le informazioni e le immagini scaricate sostituiranno quelle attuali. Il titolo che hai scelto resta.', { okLabel: 'Sostituisci' });
            if (!ok) return;
            panel.replaceChildren(spinner('Scarico copertina e informazioni…'));
            modal.lock(true);
            try { await call('refreshInfo', { id: game.id, candidate: item }); modal.lock(false); modal.close(); toast('Informazioni aggiornate', 'info', 3000); }
            catch (error) { modal.lock(false); toast(error.message, 'error'); render(); }
          }
        });
        return [h('p', { class: 'lead' }, 'Cerca di nuovo il gioco per aggiornare copertina e dettagli.'), search.element];
      }

      modal.body.replaceChildren(tabs, panel);
      render();

      const save = h('button', { class: 'btn primary', type: 'button' }, 'Salva');
      save.addEventListener('click', async () => {
        const patch = {
          title: draft.title.trim() || game.title,
          platform: draft.platform,
          collections: draft.collections.split(',').map((c) => c.trim()).filter(Boolean)
        };
        if (editors.length) patch.launch = editors.map((e) => e.value());
        if (tagsTouched) { patch.tags = draft.tags; patch.tagsManual = true; }
        if (draft.description !== game.info.description) patch.description = draft.description;
        try { await call('updateGame', { id: game.id, patch }); modal.close(); } catch (error) { toast(error.message, 'error'); }
      });
      const remove = h('button', { class: 'btn danger', type: 'button', onClick: async () => {
        const ok = await confirmDialog(`Rimuovere “${game.title}” dalla libreria? I file del gioco non vengono toccati.`, { okLabel: 'Rimuovi', danger: true, title: 'Rimuovi gioco' });
        if (!ok) return;
        try { await call('deleteGame', { id: game.id }); modal.close(); navigate({ name: 'library' }); } catch (error) { toast(error.message, 'error'); }
      } }, 'Rimuovi dalla libreria');
      modal.footer.replaceChildren(remove, h('span', { class: 'spacer' }), h('button', { class: 'btn', type: 'button', onClick: () => modal.close() }, 'Annulla'), save);
    }
  });
}
