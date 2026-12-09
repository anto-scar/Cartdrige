import { h } from '../dom.js';
import { openModal, toast } from '../modal.js';
import { call, navigate, app } from '../state.js';
import { field, platformOptions, select, spinner } from '../components.js';
import { searchPanel } from '../search.js';
import { launchEditor } from '../launch-editor.js';

// Adding a game: 1) search  2) title and launch path.
export function openAddGame({ presetPlatform } = {}) {
  openModal({
    title: 'Add a game', size: 'lg',
    build(modal) {
      let chosen = null;
      showSearch();

      function showSearch() {
        modal.setTitle('Add a game');
        const panel = searchPanel({ platform: presetPlatform || 'pc', onPick: (item) => { chosen = item; showDetails(panel.input.value.trim(), panel.platform()); } });
        modal.body.replaceChildren(
          h('p', { class: 'lead' }, 'Type the name of the game: cover, description and details are looked up online.'),
          panel.element);
        modal.footer.replaceChildren(
          h('button', { class: 'btn', onClick: () => modal.close() }, 'Cancel'),
          h('button', { class: 'btn', onClick: () => { chosen = null; showDetails(panel.input.value.trim(), panel.platform()); } }, 'Add without online info'));
        panel.input.focus();
      }

      function showDetails(typed, platform) {
        modal.setTitle(chosen ? 'Confirm and set up launch' : 'Add without info');
        const title = h('input', { value: chosen?.title || typed, maxlength: 200 });
        const platformSelect = select(platformOptions(), platform);
        const collections = h('input', { placeholder: 'Collections, comma separated (optional)', maxlength: 200 });
        const editor = launchEditor(null, { platform });
        platformSelect.addEventListener('change', () => editor.setPlatform(platformSelect.value));
        const status = h('div', { class: 'status' });

        modal.body.replaceChildren(
          chosen && h('div', { class: 'picked' }, chosen.thumb && h('img', { src: chosen.thumb, alt: '' }),
            h('div', {}, h('strong', {}, chosen.title), h('small', {}, `Info from ${chosen.source === 'steam' ? 'Steam Store' : 'Wikipedia'}`))),
          h('div', { class: 'row' }, field('Title in the library', title), field('Platform', platformSelect, chosen ? 'Change it only if it does not match.' : null)),
          h('h3', {}, 'How to launch'),
          editor.element,
          field('Collections', collections),
          status);

        const add = h('button', { class: 'btn primary' }, 'Add to library');
        add.addEventListener('click', async () => {
          if (!title.value.trim()) { title.focus(); return; }
          const launch = editor.value();
          add.disabled = true;
          modal.lock(true);
          status.replaceChildren(spinner(chosen ? 'Downloading cover and info…' : 'Saving…'));
          try {
            const { id, warning } = await call('addGame', {
              title: title.value.trim(), platform: platformSelect.value, candidate: chosen,
              launch: launch.path ? [launch] : [],
              collections: collections.value.split(',').map((c) => c.trim()).filter(Boolean)
            });
            modal.lock(false);
            modal.close();
            if (warning) toast(warning, 'warn', 9000);
            else if (!launch.path) toast('Game added. Remember to set the launch path from "Edit".', 'info', 7000);
            navigate({ name: 'game', id });
          } catch (error) {
            modal.lock(false);
            add.disabled = false;
            status.replaceChildren(h('p', { class: 'note warn' }, error.message));
          }
        });
        modal.footer.replaceChildren(h('button', { class: 'btn', onClick: showSearch }, 'Back'), add);
      }
    }
  });
}

export const hasEmulators = () => app.data.emulators.length > 0;
