// Logica dell'estrazione casuale, separata dall'interfaccia per poterla verificare.
const DAY = 86400000;

export function filterGames(games, filters = {}, now = Date.now()) {
  const { tags = [], match = 'any', platforms = [], excludeRecentDays = 0, onlyLaunchable = true } = filters;
  return games.filter((game) => {
    if (onlyLaunchable && !game.launch.length) return false;
    if (platforms.length && !platforms.includes(game.platform)) return false;
    if (excludeRecentDays > 0 && game.lastPlayed && now - game.lastPlayed < excludeRecentDays * DAY) return false;
    if (tags.length) {
      const ok = match === 'all' ? tags.every((t) => game.tags.includes(t)) : tags.some((t) => game.tags.includes(t));
      if (!ok) return false;
    }
    return true;
  });
}

function shuffle(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// "locked" ha una voce per posizione (id oppure null): i giochi bloccati restano dove sono.
// I giochi mostrati nell'estrazione precedente vengono evitati, se ce ne sono altri.
export function pickGames(pool, { count = 3, locked = [], previous = [], rng = Math.random } = {}) {
  const byId = new Map(pool.map((g) => [g.id, g]));
  const result = Array.from({ length: count }, (_, i) => locked[i] || null);
  const taken = new Set(result.filter(Boolean));
  const candidates = pool.filter((g) => !taken.has(g.id));
  const fresh = shuffle(candidates.filter((g) => !previous.includes(g.id)), rng);
  const repeated = shuffle(candidates.filter((g) => previous.includes(g.id)), rng);
  const queue = [...fresh, ...repeated];
  for (let i = 0; i < count; i += 1) {
    if (!result[i] && queue.length) result[i] = queue.shift().id;
  }
  return result.map((id) => (id && (byId.has(id) || locked.includes(id)) ? id : null));
}
