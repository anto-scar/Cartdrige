'use strict';

// Wikidata (game data) + Wikipedia (description and image). No key required.
const WIKIDATA = 'https://www.wikidata.org/w/api.php';
const VIDEO_GAME = 'Q7889';
const VIDEO_GAME_SERIES = 'Q7058673';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const claimsOf = (entity, prop) =>
  (entity.claims?.[prop] || [])
    .filter((c) => c.rank !== 'deprecated')
    .map((c) => c.mainsnak?.datavalue?.value)
    .filter((v) => v !== undefined);
const idsOf = (entity, prop) => claimsOf(entity, prop).map((v) => v.id).filter(Boolean);
const labelOf = (entity, langs = ['en', 'mul']) => {
  for (const lang of langs) if (entity?.labels?.[lang]) return entity.labels[lang].value;
  return '';
};

function isGame(entity) {
  const types = idsOf(entity, 'P31');
  if (types.includes(VIDEO_GAME_SERIES)) return false;
  return types.includes(VIDEO_GAME) || Boolean(entity.claims?.P400) || Boolean(entity.claims?.P404);
}

// Earliest release date, with the precision declared by Wikidata.
function firstDate(entity) {
  const dates = claimsOf(entity, 'P577')
    .map((v) => {
      const match = /^\+(\d{4})-(\d\d)-(\d\d)/.exec(v.time || '');
      return match ? { y: match[1], m: match[2], d: match[3], precision: v.precision } : null;
    })
    .filter(Boolean)
    .sort((a, b) => `${a.y}${a.m}${a.d}`.localeCompare(`${b.y}${b.m}${b.d}`));
  const date = dates[0];
  if (!date) return { year: '', text: '' };
  const monthName = MONTHS[Number(date.m) - 1];
  const text = date.precision >= 11 && date.d !== '00' && monthName ? `${monthName} ${Number(date.d)}, ${date.y}` : date.y;
  return { year: date.y, text };
}

function createWiki(http, platforms) {
  const toPlatformIds = (labels) => {
    const names = labels.map((l) => l.toLowerCase());
    return platforms.filter((p) => p.match.some((m) => names.includes(m))).map((p) => p.id);
  };

  async function entities(ids, props = 'labels|claims|sitelinks|descriptions') {
    const unique = [...new Set(ids)];
    const result = {};
    for (let i = 0; i < unique.length; i += 50) {
      const data = await http.json(WIKIDATA, {
        action: 'wbgetentities',
        ids: unique.slice(i, i + 50).join('|'),
        props,
        languages: 'en|mul',
        sitefilter: 'enwiki',
        format: 'json'
      });
      Object.assign(result, data.entities || {});
    }
    return result;
  }

  async function fullTextIds(query, limit) {
    const data = await http.json(WIKIDATA, { action: 'query', list: 'search', srsearch: query, srlimit: String(limit), format: 'json' });
    return (data.query?.search || []).map((s) => s.title);
  }

  async function extract(lang, title) {
    const data = await http.json(`https://${lang}.wikipedia.org/w/api.php`, {
      action: 'query',
      prop: 'extracts|pageimages',
      exintro: '1',
      explaintext: '1',
      piprop: 'original',
      pilicense: 'any',
      redirects: '1',
      titles: title,
      format: 'json',
      formatversion: '2'
    });
    const page = data.query?.pages?.[0] || {};
    return { text: (page.extract || '').trim(), image: page.original?.source || '' };
  }

  return {
    async search(term) {
      const [fullText, byName] = await Promise.all([
        fullTextIds(`${term} haswbstatement:P31=${VIDEO_GAME}`, 12),
        http
          .json(WIKIDATA, { action: 'wbsearchentities', search: term, language: 'en', uselang: 'en', type: 'item', limit: '10', format: 'json' })
          .then((d) => (d.search || []).map((s) => s.id))
      ]);
      const ids = [...new Set([...fullText, ...byName])];
      if (!ids.length) return [];
      const found = await entities(ids);
      const games = ids.map((id) => found[id]).filter((e) => e && isGame(e));
      const platformEntities = await entities(games.flatMap((e) => idsOf(e, 'P400')), 'labels');
      return games.map((e) => {
        const names = idsOf(e, 'P400').map((id) => labelOf(platformEntities[id], ['en', 'mul'])).filter(Boolean);
        return {
          key: `wiki:${e.id}`,
          source: 'wikidata',
          id: e.id,
          title: labelOf(e),
          // The alternative title helps matching the search when the main label differs.
          altTitle: labelOf(e, ['en', 'mul']),
          year: firstDate(e).year,
          platforms: toPlatformIds(names),
          platformNames: names,
          steamId: claimsOf(e, 'P1733')[0] || '',
          thumb: ''
        };
      });
    },

    async findBySteamId(appId) {
      if (!/^\d+$/.test(String(appId))) return null;
      return (await fullTextIds(`haswbstatement:P1733=${appId}`, 1))[0] || null;
    },

    async details(qid) {
      if (!/^Q\d+$/.test(String(qid))) throw new Error('Invalid Wikidata ID');
      const entity = (await entities([qid]))[qid];
      if (!entity || !entity.claims) throw new Error('Page not found on Wikidata');
      const props = ['P178', 'P123', 'P136', 'P404'];
      const related = await entities(props.flatMap((p) => idsOf(entity, p)), 'labels');
      const names = (prop, langs) => idsOf(entity, prop).map((id) => labelOf(related[id], langs)).filter(Boolean);

      const pages = {};
      for (const lang of ['en']) {
        const title = entity.sitelinks?.[`${lang}wiki`]?.title;
        if (title) pages[lang] = await extract(lang, title).catch(() => ({ text: '', image: '' }));
      }
      const textLang = pages.en?.text ? 'en' : null;
      const pageTitle = textLang && entity.sitelinks[`${textLang}wiki`].title;
      const date = firstDate(entity);
      const english = ['en', 'mul'];
      return {
        title: labelOf(entity),
        altTitle: labelOf(entity, english),
        description: textLang ? pages[textLang].text.slice(0, 6000) : entity.descriptions?.en?.value || '',
        developers: names('P178'),
        publishers: names('P123'),
        releaseDate: date.text,
        genres: names('P136'),
        genresEn: names('P136', english),
        modesEn: names('P404', english),
        steamId: claimsOf(entity, 'P1733')[0] || '',
        // English Wikipedia almost always has the game's original cover.
        images: [pages.en?.image].filter(Boolean),
        url: pageTitle ? `https://${textLang}.wikipedia.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, '_'))}` : `https://www.wikidata.org/wiki/${qid}`
      };
    }
  };
}

module.exports = { createWiki, isGame, firstDate };
