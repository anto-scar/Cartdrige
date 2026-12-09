'use strict';

// Covers for console games, no keys needed.
const LIBRETRO = 'https://thumbnails.libretro.com';
const GAMETDB = 'https://art.gametdb.com';

// libretro replaces these characters with "_" in file names.
const safeName = (name) => name.replace(/[&*/:`<>?\\|"]/g, '_');

function libretroCovers(platform, { romName, titles = [] }) {
  if (!platform?.libretro) return [];
  const names = [];
  if (romName) names.push(romName);
  for (const title of titles.filter(Boolean)) {
    // In libretro names subtitles use " - " instead of colons.
    const clean = title.replace(/\s*:\s*/g, ' - ');
    for (const region of [' (Europe)', ' (Europe) (En,Fr,De,Es,It)', ' (USA)', ' (USA) (En,Fr,Es)', ' (World)', '']) {
      names.push(clean + region);
    }
  }
  return [...new Set(names)].map(
    (name) => `${LIBRETRO}/${encodeURIComponent(platform.libretro)}/Named_Boxarts/${encodeURIComponent(safeName(name))}.png`
  );
}

// GameTDB uses the 6-character code written on the disc (e.g. RMCP01).
function gameTdbCovers(platformId, gameId) {
  if (!['wii', 'gamecube'].includes(platformId) || !/^[A-Z0-9]{6}$/.test(gameId || '')) return [];
  const region = gameId[3];
  const languages = region === 'E' ? ['US', 'EN'] : region === 'J' ? ['JA', 'EN'] : ['EN', 'US'];
  const urls = [];
  for (const kind of ['coverM', 'cover']) {
    for (const lang of languages) urls.push(`${GAMETDB}/wii/${kind}/${lang}/${gameId}.png`);
  }
  return urls;
}

module.exports = { libretroCovers, gameTdbCovers };
