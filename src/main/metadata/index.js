'use strict';

const { createHttp } = require('./http');
const { createSteam } = require('./steam');
const { createWiki } = require('./wiki');
const { libretroCovers, gameTdbCovers } = require('./covers');
const { expandQuery, similarity, normalize } = require('./query');
const { tagsFromSteam, tagsFromWiki } = require('./tags');
const { PLATFORMS } = require('../constants');

function createMetadata(fetchImpl) {
  const http = createHttp(fetchImpl);
  const steam = createSteam(http);
  const wiki = createWiki(http, PLATFORMS);

  function score(candidate, variants, platform) {
    let value = Math.max(
      ...variants.map((v) => Math.max(similarity(candidate.title, v), similarity(candidate.altTitle || '', v)))
    );
    if (platform && platform !== 'other') {
      if (candidate.platforms.includes(platform)) value += 20;
      else if (platform !== 'pc') value -= candidate.source === 'steam' ? 20 : 10;
    }
    if (platform === 'pc' && candidate.source === 'steam') value += 3;
    return value;
  }

  async function search(query, platform) {
    const variants = expandQuery(query).slice(0, 3);
    if (!variants.length) return { results: [], errors: [] };
    const failed = new Set();
    let attempts = 0;
    const run = (name, source, term) => {
      attempts += 1;
      return source.search(term).catch(() => {
        failed.add(name);
        return [];
      });
    };
    const lists = await Promise.all(
      variants.flatMap((term) => [run('Steam Store', steam, term), run('Wikipedia/Wikidata', wiki, term)])
    );
    const unique = new Map();
    for (const item of lists.flat()) if (!unique.has(item.key)) unique.set(item.key, item);

    // Se lo stesso gioco arriva da entrambe le fonti, resta una voce sola.
    const steamKeys = new Set([...unique.values()].filter((c) => c.source === 'steam').map((c) => c.id));
    const merged = [...unique.values()].filter((c) => {
      if (c.source !== 'wikidata' || !c.steamId || !steamKeys.has(String(c.steamId))) return true;
      const twin = unique.get(`steam:${c.steamId}`);
      twin.year = c.year;
      twin.platforms = [...new Set([...twin.platforms, ...c.platforms])];
      twin.altTitle = c.altTitle;
      // Su console conviene la voce di Wikidata, su PC quella di Steam.
      return Boolean(platform && platform !== 'pc' && platform !== 'other');
    });

    const results = merged
      .map((c) => ({ ...c, score: score(c, variants, platform) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 24);
    return { results, errors: [...failed], offline: attempts > 0 && failed.size === 2 && !results.length };
  }

  // Corrispondenza automatica, usata nell'importazione: solo se il titolo coincide.
  async function autoMatch(title, platform) {
    const { results } = await search(title, platform);
    const wanted = normalize(title);
    return (
      results.find(
        (c) =>
          [c.title, c.altTitle].some((t) => normalize(t) === wanted) &&
          (!platform || platform === 'other' || c.platforms.includes(platform))
      ) || null
    );
  }

  async function details(candidate, { platform = 'pc', romName = '', gameId = '' } = {}) {
    const platformInfo = PLATFORMS.find((p) => p.id === platform);
    let steamData = null;
    let wikiData = null;

    if (candidate.source === 'steam') {
      steamData = await steam.details(candidate.id);
      // Wikipedia serve solo come riserva: se non risponde non è un errore.
      try {
        const qid = await wiki.findBySteamId(candidate.id);
        if (qid) wikiData = await wiki.details(qid);
      } catch { /* facoltativo */ }
    } else if (candidate.source === 'wikidata') {
      wikiData = await wiki.details(candidate.id);
      // Per i giochi PC la scheda Steam aggiunge immagini migliori.
      if (platform === 'pc' && wikiData.steamId) {
        try { steamData = await steam.details(wikiData.steamId); } catch { /* facoltativo */ }
      }
    } else {
      throw new Error('Fonte sconosciuta');
    }

    const main = steamData || wikiData;
    const titles = [wikiData?.altTitle, candidate.altTitle, candidate.title, main.title];
    const consoleCovers = [...libretroCovers(platformInfo, { romName, titles: [...new Set(titles)] }), ...gameTdbCovers(platform, gameId)];

    const info = {
      description: steamData ? steamData.description : wikiData.description,
      about: steamData ? steamData.about : '',
      developers: main.developers,
      publishers: main.publishers,
      releaseDate: main.releaseDate,
      genres: main.genres,
      screenshots: steamData?.screenshots || [],
      sources: [
        steamData && { name: 'Steam Store', url: steamData.url },
        wikiData && { name: 'Wikipedia', url: wikiData.url }
      ].filter(Boolean)
    };

    const tags = steamData
      ? tagsFromSteam(steamData.categoryIds, [...steamData.genres, ...(wikiData?.genresEn || [])])
      : tagsFromWiki(wikiData.modesEn, wikiData.genresEn);

    return {
      title: main.title || candidate.title,
      info,
      tags,
      images: {
        cover: [
          ...consoleCovers,
          ...(steamData?.covers || []),
          ...(wikiData?.images || []),
          ...(steamData?.wideCovers || [])
        ],
        hero: steamData?.heroes || [],
        logo: steamData?.logos || []
      }
    };
  }

  // Copertine ricavate solo dal file della ROM, senza scheda online.
  function consoleCovers({ platform, romName, discId, title }) {
    const info = PLATFORMS.find((p) => p.id === platform);
    return [...libretroCovers(info, { romName, titles: [title] }), ...gameTdbCovers(platform, discId)];
  }

  return { search, autoMatch, details, consoleCovers, request: http.request };
}

module.exports = { createMetadata };
