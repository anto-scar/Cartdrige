'use strict';

// Le etichette sono una proposta: l'utente può sempre correggerle a mano.
const STORY_GENRES = /adventure|avventura|rpg|role|ruolo|action|azione|shooter|sparatutto|platform|horror|stealth|visual novel/i;
const NOT_STORY_GENRES = /racing|corse|guida|sport|simulat|puzzle|rompicapo|party|fighting|picchiaduro|card|carte|casino|rhythm|musical/i;

function looksStory(single, genres) {
  if (!single) return false;
  const text = genres.join(' | ');
  return STORY_GENRES.test(text) && !NOT_STORY_GENRES.test(text);
}

function ordered(set) {
  return ['story', 'single', 'multi', 'coop', 'competitive'].filter((tag) => set.has(tag));
}

// ID delle categorie dello Steam Store.
function tagsFromSteam(categoryIds = [], genres = []) {
  const ids = new Set(categoryIds.map(Number));
  const has = (...list) => list.some((id) => ids.has(id));
  const tags = new Set();
  if (has(2)) tags.add('single');
  if (has(1, 20, 24, 27, 36, 37, 38, 39, 47, 48, 49)) tags.add('multi');
  if (has(9, 38, 39, 48)) tags.add('coop');
  if (has(36)) tags.add('competitive');
  if (looksStory(tags.has('single'), genres)) tags.add('story');
  return ordered(tags);
}

// Etichette ricavate dalle modalità e dai generi di Wikidata (in inglese).
function tagsFromWiki(modes = [], genres = []) {
  const modeText = modes.join(' | ');
  const tags = new Set();
  if (/single/i.test(modeText)) tags.add('single');
  if (/multi|co-?op|cooperative|versus|split.?screen/i.test(modeText)) tags.add('multi');
  if (/co-?op|cooperative/i.test(modeText)) tags.add('coop');
  const genreText = genres.join(' | ');
  if (tags.has('multi') && /battle royale|multiplayer online battle arena|moba|hero shooter|tactical shooter|collectible card/i.test(genreText)) {
    tags.add('competitive');
  }
  if (looksStory(tags.has('single'), genres)) tags.add('story');
  return ordered(tags);
}

module.exports = { tagsFromSteam, tagsFromWiki };
