'use strict';

// Abbreviazioni comuni: "cod mw1" -> "call of duty modern warfare".
const ABBREVIATIONS = {
  cod: ['call of duty'],
  mw: ['modern warfare'],
  mw1: ['modern warfare'],
  mw2: ['modern warfare 2'],
  mw3: ['modern warfare 3'],
  bo: ['black ops'],
  bo1: ['black ops'],
  bo2: ['black ops ii'],
  bo3: ['black ops iii'],
  waw: ['world at war'],
  gta: ['grand theft auto'],
  nfs: ['need for speed'],
  ac: ["assassin's creed", 'animal crossing'],
  rdr: ['red dead redemption'],
  rdr2: ['red dead redemption 2'],
  tlou: ['the last of us'],
  mk: ['mario kart', 'mortal kombat'],
  mkwii: ['mario kart wii'],
  smb: ['super mario bros'],
  smg: ['super mario galaxy'],
  smg2: ['super mario galaxy 2'],
  botw: ['breath of the wild'],
  loz: ['the legend of zelda'],
  ssbb: ['super smash bros brawl'],
  ssbm: ['super smash bros melee'],
  re: ['resident evil'],
  fc: ['far cry'],
  bf: ['battlefield'],
  tf2: ['team fortress 2'],
  lol: ['league of legends'],
  wow: ['world of warcraft'],
  nsmb: ['new super mario bros']
};

function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[™®©]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bthe\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Restituisce le ricerche da provare, la più probabile per prima.
function expandQuery(query, max = 4) {
  const original = String(query || '').trim().replace(/\s+/g, ' ');
  if (!original) return [];
  let expansions = [[]];
  let changed = false;
  for (const word of original.split(' ')) {
    const key = word.toLowerCase();
    const options = Object.prototype.hasOwnProperty.call(ABBREVIATIONS, key) ? ABBREVIATIONS[key] : null;
    if (options) changed = true;
    const next = [];
    for (const prefix of expansions) {
      for (const option of options || [word]) next.push([...prefix, option]);
    }
    expansions = next.slice(0, max);
  }
  const variants = changed ? expansions.map((words) => words.join(' ')) : [];
  variants.push(original);
  return [...new Set(variants)].slice(0, max);
}

// Punteggio da 0 a 100 di quanto un titolo corrisponde a una ricerca.
function similarity(title, query) {
  const a = normalize(title);
  const b = normalize(query);
  if (!a || !b) return 0;
  if (a === b) return 100;
  const ta = a.split(' ');
  const tb = b.split(' ');
  const set = new Set(ta);
  const hits = tb.filter((t) => set.has(t)).length;
  const coverage = hits / tb.length;
  const precision = hits / ta.length;
  let score = Math.round(coverage * 60 + precision * 25);
  if (a.startsWith(b + ' ')) score += 5;
  return Math.min(score, 99);
}

module.exports = { normalize, expandQuery, similarity };
