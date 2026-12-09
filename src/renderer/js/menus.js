import { call, navigate } from './state.js';
import { contextMenu, toast } from './modal.js';
import { play } from './views/game.js';
import { openEditGame } from './views/edit.js';

// Right-click menu for a game, in the sidebar and in the grid.
export function gameMenu(event, game) {
  const first = game.launch[0];
  contextMenu(event, [
    first && { label: `${first.label}`, run: () => play(game, first.id) },
    { label: 'Open page', run: () => navigate({ name: 'game', id: game.id }) },
    '-',
    { label: game.favorite ? 'Remove from favorites' : 'Add to favorites', run: () => call('updateGame', { id: game.id, patch: { favorite: !game.favorite } }).catch((e) => toast(e.message, 'error')) },
    { label: 'Edit…', run: () => openEditGame(game.id) }
  ]);
}
