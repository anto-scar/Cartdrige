'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { expandQuery, normalize, similarity } = require('../src/main/metadata/query');
const { tagsFromSteam, tagsFromWiki } = require('../src/main/metadata/tags');
const { htmlToText } = require('../src/main/metadata/steam');
const { libretroCovers, gameTdbCovers } = require('../src/main/metadata/covers');
const { createMetadata } = require('../src/main/metadata');
const { PLATFORMS } = require('../src/main/constants');
const { fakeFetch } = require('./helpers');

test('le abbreviazioni vengono espanse: "cod mw1" -> Call of Duty Modern Warfare', () => {
  const variants = expandQuery('cod mw1');
  assert.ok(variants.includes('call of duty modern warfare'), variants.join(' | '));
  assert.ok(variants.includes('cod mw1'));
  assert.deepEqual(expandQuery('Mario Kart Wii'), ['Mario Kart Wii']);
  assert.deepEqual(expandQuery('   '), []);
  assert.ok(expandQuery('gta 5').includes('grand theft auto 5'));
});

test('normalize e similarity', () => {
  assert.equal(normalize('Call of Duty® 4: Modern Warfare®'), 'call of duty 4 modern warfare');
  assert.equal(normalize('Legend of Zelda, The'), normalize('The Legend of Zelda'));
  assert.equal(similarity('Mario Kart Wii', 'mario kart wii'), 100);
  assert.ok(similarity('Mario Kart Wii', 'mario kart') > similarity('Mario Kart 8', 'mario kart wii'));
  assert.equal(similarity('', 'x'), 0);
});

test('tags from Steam and Wikidata', () => {
  assert.deepEqual(tagsFromSteam([2, 1, 36], ['Action']), ['story', 'single', 'multi', 'competitive']);
  assert.deepEqual(tagsFromSteam([2], ['Racing']), ['single']);
  assert.deepEqual(tagsFromSteam([1, 9], []), ['multi', 'coop']);
  assert.deepEqual(tagsFromWiki(['single-player video game', 'multiplayer video game'], ['racing video game']), ['single', 'multi']);
  assert.ok(tagsFromWiki(['cooperative video game'], []).includes('coop'));
});

test('htmlToText strips tags and decodes entities', () => {
  assert.equal(htmlToText('<h2>Title</h2><p>A &amp; B&nbsp;<b>c</b></p><ul><li>x</li></ul>'), 'Title\nA & B c\n\n• x');
  assert.equal(htmlToText('<script>alert(1)</script>hello &#233;'), 'hello é');
});

test('console cover addresses', () => {
  const wii = PLATFORMS.find((p) => p.id === 'wii');
  const urls = libretroCovers(wii, { romName: 'Mario Kart Wii (Europe) (En,Fr,De,Es,It)', titles: ['Mario Kart Wii'] });
  assert.equal(urls[0], 'https://thumbnails.libretro.com/Nintendo%20-%20Wii/Named_Boxarts/Mario%20Kart%20Wii%20(Europe)%20(En%2CFr%2CDe%2CEs%2CIt).png');
  assert.ok(urls.some((u) => u.endsWith('Mario%20Kart%20Wii%20(USA).png')));
  assert.deepEqual(libretroCovers(PLATFORMS.find((p) => p.id === 'pc'), { titles: ['x'] }), []);
  assert.equal(gameTdbCovers('wii', 'RMCP01')[0], 'https://art.gametdb.com/wii/coverM/EN/RMCP01.png');
  assert.deepEqual(gameTdbCovers('pc', 'RMCP01'), []);
  assert.deepEqual(gameTdbCovers('wii', 'bad'), []);
});

test('ricerca: "cod mw1" trova Call of Duty 4 su Steam e Wikidata senza duplicati', async () => {
  const metadata = createMetadata(fakeFetch());
  const { results, errors } = await metadata.search('cod mw1', 'pc');
  assert.deepEqual(errors, []);
  const cod = results.filter((r) => /Modern Warfare/.test(r.title));
  assert.equal(cod.length, 1, 'stessa voce da Steam e Wikidata unita');
  assert.equal(cod[0].source, 'steam');
  assert.equal(cod[0].year, '2007');
  assert.equal(results[0].id, '7940');
});

test('ricerca su console: Wikidata davanti a Steam e serie/album esclusi', async () => {
  const metadata = createMetadata(fakeFetch());
  const { results } = await metadata.search('mario kart wii', 'wii');
  assert.equal(results[0].title, 'Mario Kart Wii');
  assert.equal(results[0].source, 'wikidata');
  assert.deepEqual(results[0].platforms, ['wii']);
  assert.ok(!results.some((r) => r.id === 'Q3' || r.id === 'Q4'), 'neither the series nor the album');
});

test('search with a source down or without a network', async () => {
  const half = await createMetadata(fakeFetch({ steamDown: true })).search('mario kart wii', 'wii');
  assert.deepEqual(half.errors, ['Steam Store']);
  assert.equal(half.results[0].title, 'Mario Kart Wii');
  const none = await createMetadata(fakeFetch({ offline: true })).search('mario kart wii', 'wii');
  assert.equal(none.offline, true);
  assert.deepEqual(none.results, []);
});

test('dettagli Steam: testo pulito, immagini e etichette', async () => {
  const metadata = createMetadata(fakeFetch());
  const { results } = await metadata.search('cod mw1', 'pc');
  const details = await metadata.details(results[0], { platform: 'pc' });
  assert.equal(details.title, 'Call of Duty® 4: Modern Warfare®');
  assert.equal(details.info.description, 'The game that changed the genre & everything.');
  assert.match(details.info.about, /Campagna\nUna trama intensa\./);
  assert.deepEqual(details.info.developers, ['Infinity Ward']);
  assert.deepEqual(details.tags, ['story', 'single', 'multi', 'competitive']);
  assert.match(details.images.cover[0], /7940\/library_600x900_2x\.jpg$/);
  assert.ok(details.images.cover.some((u) => u.includes('upload.wikimedia.org')), 'ripiego da Wikipedia');
  assert.ok(details.images.hero.includes('https://cdn.example/7940/bg.jpg'));
  assert.equal(details.info.screenshots.length, 1);
  assert.deepEqual(details.info.sources.map((s) => s.name), ['Steam Store', 'Wikipedia']);
});

test('Wikidata details on Wii: English, date, console and libretro covers first', async () => {
  const metadata = createMetadata(fakeFetch());
  const { results } = await metadata.search('mario kart wii', 'wii');
  const details = await metadata.details(results[0], { platform: 'wii', romName: 'Mario Kart Wii (Europe)', gameId: 'RMCP01' });
  assert.equal(details.info.description, 'Description of Mario Kart Wii (en).');
  assert.equal(details.info.releaseDate, 'Apr 10, 2008', 'the earliest date');
  assert.deepEqual(details.info.developers, ['Nintendo EAD']);
  assert.deepEqual(details.tags, ['single', 'multi']);
  assert.match(details.images.cover[0], /thumbnails\.libretro\.com\/Nintendo%20-%20Wii\/Named_Boxarts\/Mario%20Kart%20Wii%20\(Europe\)\.png$/);
  assert.ok(details.images.cover.some((u) => u.includes('art.gametdb.com/wii/coverM/EN/RMCP01.png')));
  assert.ok(details.images.cover.some((u) => u.includes('upload.wikimedia.org')));
});

test('automatic match only if the title is the same', async () => {
  const metadata = createMetadata(fakeFetch());
  assert.equal((await metadata.autoMatch('Mario Kart Wii', 'wii')).id, 'Q1');
  assert.equal(await metadata.autoMatch('Mario Kart', 'wii'), null);
  assert.equal(await metadata.autoMatch('Title that does not exist', 'wii'), null);
});

test('invalid identifiers are rejected before making requests', async () => {
  const fetch = fakeFetch();
  const metadata = createMetadata(fetch);
  await assert.rejects(metadata.details({ source: 'steam', id: '1/../2', title: 'x' }), /[Ii]nvalid/);
  await assert.rejects(metadata.details({ source: 'wikidata', id: 'Q1&x=1', title: 'x' }), /[Ii]nvalid/);
  assert.equal(fetch.calls.length, 0);
});
