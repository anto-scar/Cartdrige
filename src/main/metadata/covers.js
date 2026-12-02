'use strict';

// Copertine per i giochi da console, senza chiavi.
const LIBRETRO = 'https://thumbnails.libretro.com';
const GAMETDB = 'https://art.gametdb.com';

// libretro sostituisce questi caratteri con "_" nei nomi dei file.
const safeName = (name) => name.replace(/[&*/:`<>?\\|"]/g, '_');

function libretroCovers(platform, { romName, titles = [] }) {
  if (!platform?.libretro) return [];
  const names = [];
  if (romName) names.push(romName);
  for (const title of titles.filter(Boolean)) {
    // Nei nomi libretro i sottotitoli usano " - " al posto dei due punti.
    const clean = title.replace(/\s*:\s*/g, ' - ');
    for (const region of [' (Europe)', ' (Europe) (En,Fr,De,Es,It)', ' (USA)', ' (USA) (En,Fr,Es)', ' (World)', '']) {
      names.push(clean + region);
    }
  }
  return [...new Set(names)].map(
    (name) => `${LIBRETRO}/${encodeURIComponent(platform.libretro)}/Named_Boxarts/${encodeURIComponent(safeName(name))}.png`
  );
}

// GameTDB usa il codice di 6 caratteri scritto nel disco (es. RMCP01).
function gameTdbCovers(platformId, gameId) {
  if (!['wii', 'gamecube'].includes(platformId) || !/^[A-Z0-9]{6}$/.test(gameId || '')) return [];
  const region = gameId[3];
  const languages = region === 'E' ? ['US', 'EN'] : region === 'J' ? ['JA', 'EN'] : ['IT', 'EN', 'US'];
  const urls = [];
  for (const kind of ['coverM', 'cover']) {
    for (const lang of languages) urls.push(`${GAMETDB}/wii/${kind}/${lang}/${gameId}.png`);
  }
  return urls;
}

module.exports = { libretroCovers, gameTdbCovers };
