'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const tempDir = (prefix = 'ludoteca-test-') => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

const claim = (id) => ({ rank: 'normal', mainsnak: { datavalue: { value: { id } } } });
const time = (iso, precision = 11) => ({ rank: 'normal', mainsnak: { datavalue: { value: { time: iso, precision } } } });
const entity = (id, labels, claims = {}, sitelinks = {}) => ({
  id,
  labels: Object.fromEntries(Object.entries(labels).map(([lang, value]) => [lang, { language: lang, value }])),
  claims,
  sitelinks
});

// Dati finti con la stessa forma delle risposte reali di Wikidata.
const WIKIDATA = {
  Q8079: entity('Q8079', { en: 'Wii' }),
  Q1406: entity('Q1406', { en: 'Microsoft Windows' }),
  Q208850: entity('Q208850', { en: 'single-player video game', it: 'videogioco per giocatore singolo' }),
  Q6895044: entity('Q6895044', { en: 'multiplayer video game' }),
  Q1758804: entity('Q1758804', { en: 'cooperative video game' }),
  Q100: entity('Q100', { en: 'racing video game', it: 'videogioco di guida' }),
  Q101: entity('Q101', { en: 'first-person shooter', it: 'sparatutto in prima persona' }),
  Q102: entity('Q102', { en: 'Nintendo EAD' }),
  Q103: entity('Q103', { en: 'Nintendo' }),
  Q104: entity('Q104', { en: 'Infinity Ward' }),
  Q105: entity('Q105', { en: 'Activision' }),
  Q1: entity('Q1', { en: 'Mario Kart Wii', it: 'Mario Kart Wii' }, {
    P31: [claim('Q7889')], P400: [claim('Q8079')], P404: [claim('Q208850'), claim('Q6895044')], P136: [claim('Q100')],
    P178: [claim('Q102')], P123: [claim('Q103')], P577: [time('+2008-04-10T00:00:00Z'), time('+2008-04-11T00:00:00Z')]
  }, { itwiki: { title: 'Mario Kart Wii' }, enwiki: { title: 'Mario Kart Wii' } }),
  Q2: entity('Q2', { en: 'Call of Duty 4: Modern Warfare', it: 'Call of Duty 4: Modern Warfare' }, {
    P31: [claim('Q7889')], P400: [claim('Q1406')], P404: [claim('Q208850'), claim('Q6895044')], P136: [claim('Q101')],
    P178: [claim('Q104')], P123: [claim('Q105')], P577: [time('+2007-11-05T00:00:00Z')], P1733: [{ rank: 'normal', mainsnak: { datavalue: { value: '7940' } } }]
  }, { enwiki: { title: 'Call of Duty 4: Modern Warfare' } }),
  Q3: entity('Q3', { en: 'Mario Kart (series)' }, { P31: [claim('Q7058673')], P400: [claim('Q8079')] }),
  Q4: entity('Q4', { en: 'Mario Kart Wii (album)' }, { P31: [claim('Q482994')] })
};

const json = (data, status = 200) => ({ ok: status < 400, status, headers: new Headers({ 'content-type': 'application/json' }), json: async () => data });
const image = (type = 'image/png', size = 64) => ({
  ok: true, status: 200, headers: new Headers({ 'content-type': type }), arrayBuffer: async () => new Uint8Array(size).fill(7).buffer
});
const failure = (status = 404) => ({ ok: false, status, headers: new Headers(), json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0) });

// Fetch finto: registra gli indirizzi richiesti e risponde come i servizi veri.
function fakeFetch({ offline = false, steamDown = false, wikiDown = false, images = [] } = {}) {
  const calls = [];
  const impl = async (input) => {
    const url = new URL(String(input));
    calls.push(url.href);
    if (offline) throw new Error('rete non disponibile');
    const p = url.searchParams;
    if (url.hostname === 'store.steampowered.com') {
      if (steamDown) return failure(503);
      if (url.pathname.includes('storesearch')) {
        const term = (p.get('term') || '').toLowerCase();
        const items = /call of duty/.test(term) && /modern warfare/.test(term)
          ? [{ type: 'app', id: 7940, name: 'Call of Duty® 4: Modern Warfare®', tiny_image: 'https://cdn.example/7940_tiny.jpg' }, { type: 'app', id: 10090, name: 'Call of Duty: World at War', tiny_image: '' }]
          : /counter/.test(term) ? [{ type: 'app', id: 730, name: 'Counter-Strike 2', tiny_image: '' }] : [];
        return json({ total: items.length, items });
      }
      if (url.pathname.includes('appdetails')) {
        const id = p.get('appids');
        if (id === '7940') {
          return json({ 7940: { success: true, data: {
            name: 'Call of Duty® 4: Modern Warfare®', short_description: 'Il gioco che ha cambiato il genere &amp; tutto.',
            about_the_game: '<h2>Campagna</h2><p>Una trama <b>intensa</b>.</p><ul><li>Online</li></ul>', developers: ['Infinity Ward'], publishers: ['Activision'],
            release_date: { date: '5 nov 2007' }, genres: [{ id: '1', description: 'Azione' }],
            categories: [{ id: 2, description: 'Giocatore singolo' }, { id: 1, description: 'Multigiocatore' }, { id: 36, description: 'PvP online' }],
            header_image: 'https://cdn.example/7940/header.jpg', background_raw: 'https://cdn.example/7940/bg.jpg',
            screenshots: [{ path_thumbnail: 'https://cdn.example/s1_t.jpg', path_full: 'https://cdn.example/s1.jpg' }]
          } } });
        }
        return json({ [id]: { success: false } });
      }
    }
    if (url.hostname === 'www.wikidata.org') {
      if (wikiDown) return failure(500);
      const action = p.get('action');
      if (action === 'query') {
        const q = (p.get('srsearch') || '').toLowerCase();
        if (q.includes('p1733=7940')) return json({ query: { search: [{ title: 'Q2' }] } });
        if (q.includes('mario kart wii')) return json({ query: { search: [{ title: 'Q1' }, { title: 'Q4' }] } });
        if (q.includes('call of duty')) return json({ query: { search: [{ title: 'Q2' }] } });
        return json({ query: { search: [] } });
      }
      if (action === 'wbsearchentities') {
        const q = (p.get('search') || '').toLowerCase();
        return json({ search: q.includes('mario kart') ? [{ id: 'Q1' }, { id: 'Q3' }] : [] });
      }
      if (action === 'wbgetentities') {
        return json({ entities: Object.fromEntries(p.get('ids').split('|').filter((id) => WIKIDATA[id]).map((id) => [id, WIKIDATA[id]])) });
      }
    }
    if (url.hostname.endsWith('.wikipedia.org')) {
      const title = p.get('titles');
      return json({ query: { pages: [{ title, extract: `Descrizione di ${title} (${url.hostname.slice(0, 2)}).`, original: { source: `https://upload.wikimedia.org/${title.replace(/ /g, '_')}.jpg` } }] } });
    }
    // Immagini: rispondono solo gli indirizzi indicati in "images".
    if (images.some((fragment) => url.href.includes(fragment))) return image();
    return failure(404);
  };
  impl.calls = calls;
  return impl;
}

module.exports = { tempDir, fakeFetch, WIKIDATA, image, json, failure };
