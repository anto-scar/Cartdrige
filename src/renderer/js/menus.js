import { call, navigate } from './state.js';
import { contextMenu, toast } from './modal.js';
import { play } from './views/game.js';
import { openEditGame } from './views/edit.js';

// Menu del tasto destro su un gioco, in barra laterale e in griglia.
export function gameMenu(event, game) {
  const first = game.launch[0];
  contextMenu(event, [
    first && { label: `${first.label}`, run: () => play(game, first.id) },
    { label: 'Apri la pagina', run: () => navigate({ name: 'game', id: game.id }) },
    '-',
    { label: game.favorite ? 'Togli dai preferiti' : 'Aggiungi ai preferiti', run: () => call('updateGame', { id: game.id, patch: { favorite: !game.favorite } }).catch((e) => toast(e.message, 'error')) },
    { label: 'Modifica…', run: () => openEditGame(game.id) }
  ]);
}
