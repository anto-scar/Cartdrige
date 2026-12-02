import test from 'node:test';
import assert from 'node:assert/strict';
import { filterGames, pickGames } from '../src/renderer/js/picker.mjs';

const DAY = 86400000;
const game = (id, over = {}) => ({ id, platform: 'pc', tags: [], lastPlayed: 0, launch: [{ id: 'o' }], ...over });
const library = [
  game('a', { tags: ['multi', 'competitive'] }),
  game('b', { tags: ['story', 'single'] }),
  game('c', { tags: ['coop', 'multi'], platform: 'wii' }),
  game('d', { tags: ['single'], launch: [] }),
  game('e', { tags: ['multi'], lastPlayed: Date.now() - 2 * DAY }),
  game('f', { tags: ['story'], platform: 'wii', lastPlayed: Date.now() - 30 * DAY })
];
const ids = (list) => list.map((g) => g.id).sort().join('');

test('filtri: modalità, piattaforma, recenti e avvio impostato', () => {
  assert.equal(ids(filterGames(library, {})), 'abcef', 'senza avvio configurato esclusi per impostazione predefinita');
  assert.equal(ids(filterGames(library, { onlyLaunchable: false })), 'abcdef');
  assert.equal(ids(filterGames(library, { tags: ['multi'] })), 'ace');
  assert.equal(ids(filterGames(library, { tags: ['story'] })), 'bf');
  assert.equal(ids(filterGames(library, { tags: ['multi', 'story'], match: 'any' })), 'abcef');
  assert.equal(ids(filterGames(library, { tags: ['multi', 'coop'], match: 'all' })), 'c');
  assert.equal(ids(filterGames(library, { platforms: ['wii'] })), 'cf');
  assert.equal(ids(filterGames(library, { tags: ['multi'], excludeRecentDays: 7 })), 'ac');
  assert.equal(ids(filterGames(library, { tags: ['competitive'], platforms: ['wii'] })), '');
});

test('estrazione: tre giochi diversi, sempre dentro il filtro', () => {
  const pool = filterGames(library, { onlyLaunchable: false });
  for (let i = 0; i < 200; i += 1) {
    const picks = pickGames(pool, {});
    assert.equal(picks.length, 3);
    assert.equal(new Set(picks).size, 3);
    assert.ok(picks.every((id) => pool.some((g) => g.id === id)));
  }
});

test('estrazione: con meno di tre giochi ne restituisce quanti ce ne sono', () => {
  assert.deepEqual(pickGames([library[0]], {}), ['a', null, null]);
  assert.deepEqual(pickGames([], {}), [null, null, null]);
});

test('estrazione: i giochi bloccati restano al loro posto', () => {
  for (let i = 0; i < 100; i += 1) {
    const picks = pickGames(library, { locked: [null, 'b', null], previous: ['a', 'b', 'c'] });
    assert.equal(picks[1], 'b');
    assert.equal(new Set(picks).size, 3);
  }
});

test('ritiro: si evitano i giochi appena usciti, se ce ne sono altri', () => {
  for (let i = 0; i < 100; i += 1) {
    const picks = pickGames(library, { previous: ['a', 'b', 'c'] });
    assert.deepEqual(picks.slice().sort(), ['d', 'e', 'f']);
  }
  // Con soli 4 giochi ne servono per forza alcuni già visti.
  const small = library.slice(0, 4);
  const picks = pickGames(small, { previous: ['a', 'b', 'c'] });
  assert.equal(picks.filter(Boolean).length, 3);
  assert.ok(picks.includes('d'), 'il gioco nuovo c’è sempre');
});

test('estrazione equa: ogni gioco può uscire', () => {
  const seen = new Set();
  for (let i = 0; i < 300; i += 1) pickGames(library, {}).forEach((id) => seen.add(id));
  assert.equal(seen.size, library.length);
});
