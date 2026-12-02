'use strict';

// Indirizzi pubblici dello Steam Store: non richiedono chiavi, ma non sono documentati da Valve.
const SEARCH_URL = 'https://store.steampowered.com/api/storesearch/';
const DETAILS_URL = 'https://store.steampowered.com/api/appdetails';
const ASSETS = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…', egrave: 'è', agrave: 'à', ograve: 'ò', ugrave: 'ù', igrave: 'ì', eacute: 'é', trade: '™', reg: '®', copy: '©' };

function htmlToText(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<(br|\/p|\/h\d|\/ul|\/ol|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(x?)([0-9a-f]+);/gi, (all, hex, code) => {
      const point = parseInt(code, hex ? 16 : 10);
      return point <= 0x10ffff ? String.fromCodePoint(point) : all;
    })
    .replace(/&([a-z]+);/gi, (all, name) => ENTITIES[name.toLowerCase()] ?? all)
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function createSteam(http) {
  return {
    async search(term) {
      const data = await http.json(SEARCH_URL, { term, l: 'italian', cc: 'IT' });
      return (data.items || [])
        .filter((item) => !item.type || item.type === 'app')
        .map((item) => ({
          key: `steam:${item.id}`,
          source: 'steam',
          id: String(item.id),
          title: item.name,
          year: '',
          platforms: ['pc'],
          thumb: item.tiny_image || ''
        }));
    },

    async details(appId) {
      if (!/^\d+$/.test(String(appId))) throw new Error('Codice Steam non valido');
      const json = await http.json(DETAILS_URL, { appids: appId, l: 'italian', cc: 'it' });
      const entry = json && json[appId];
      if (!entry || !entry.success) throw new Error('Scheda non disponibile sullo Steam Store');
      const d = entry.data;
      const genres = (d.genres || []).map((g) => g.description);
      const base = `${ASSETS}/${appId}`;
      return {
        title: d.name,
        description: htmlToText(d.short_description),
        about: htmlToText(d.about_the_game).slice(0, 6000),
        developers: d.developers || [],
        publishers: d.publishers || [],
        releaseDate: d.release_date?.date || '',
        genres,
        categoryIds: (d.categories || []).map((c) => c.id),
        screenshots: (d.screenshots || []).slice(0, 8).map((s) => ({ thumb: s.path_thumbnail, full: s.path_full })),
        covers: [`${base}/library_600x900_2x.jpg`, `${base}/library_600x900.jpg`],
        // Ripiego orizzontale, usato solo se non esiste nessuna copertina verticale.
        wideCovers: [d.header_image].filter(Boolean),
        heroes: [`${base}/library_hero.jpg`, d.background_raw, d.screenshots?.[0]?.path_full].filter(Boolean),
        logos: [`${base}/logo.png`],
        url: `https://store.steampowered.com/app/${appId}/`
      };
    }
  };
}

module.exports = { createSteam, htmlToText };
