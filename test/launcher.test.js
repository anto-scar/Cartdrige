'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('events');
const { parseArgs, quoteArg, buildPlan, powershellCommand, parseTaskList, createLauncher } = require('../src/main/launcher');

const files = new Set(['C:\\Giochi\\CoD\\iw3sp.exe', 'C:\\Giochi\\run.bat', 'C:\\Emu\\Dolphin.exe', 'D:\\Wii\\Mario Kart Wii (Europe).rvz', 'C:\\Giochi\\Gioco.lnk', 'C:\\Giochi\\X.url', 'C:\\Programmi\\Target.exe']);
const baseDeps = {
  exists: (f) => files.has(f),
  readText: () => '[InternetShortcut]\r\nURL=steam://rungameid/7940\r\n',
  readShortcut: () => ({ target: 'C:\\Programmi\\Target.exe', args: '-a', cwd: 'C:\\Programmi' })
};
const option = (over) => ({ id: 'o1', label: 'Gioca', type: 'program', path: '', args: '', cwd: '', emulatorId: '', processName: '', runAsAdmin: false, ...over });

test('parseArgs rispetta le virgolette e lascia le barre', () => {
  assert.deepEqual(parseArgs('-b -e "D:\\Wii games\\a b.rvz"'), ['-b', '-e', 'D:\\Wii games\\a b.rvz']);
  assert.deepEqual(parseArgs('  -a   "" -b '), ['-a', '', '-b']);
  assert.deepEqual(parseArgs(''), []);
});

test('quoteArg protegge spazi e virgolette', () => {
  assert.equal(quoteArg('semplice'), 'semplice');
  assert.equal(quoteArg('con spazio'), '"con spazio"');
  assert.equal(quoteArg('C:\\Cartella con spazio\\'), '"C:\\Cartella con spazio\\\\"');
  assert.equal(quoteArg('a"b'), '"a\\"b"');
});

test('programma .exe: avvio diretto nella sua cartella', () => {
  const plan = buildPlan(option({ path: 'C:\\Giochi\\CoD\\iw3sp.exe', args: '-windowed +set a 1' }), null, baseDeps);
  assert.equal(plan.kind, 'spawn');
  assert.equal(plan.file, 'C:\\Giochi\\CoD\\iw3sp.exe');
  assert.deepEqual(plan.args, ['-windowed', '+set', 'a', '1']);
  assert.equal(plan.cwd, 'C:\\Giochi\\CoD');
});

test('script .bat: passa da Windows, non da spawn diretto', () => {
  const plan = buildPlan(option({ path: 'C:\\Giochi\\run.bat' }), null, baseDeps);
  assert.equal(plan.kind, 'shell');
  assert.equal(plan.cwd, 'C:\\Giochi');
});

test('Dolphin: il percorso con spazi resta un solo argomento', () => {
  const emulator = { name: 'Dolphin', path: 'C:\\Emu\\Dolphin.exe', args: '-b -e "{rom}"' };
  const plan = buildPlan(option({ type: 'emulator', path: 'D:\\Wii\\Mario Kart Wii (Europe).rvz' }), emulator, baseDeps);
  assert.deepEqual(plan.args, ['-b', '-e', 'D:\\Wii\\Mario Kart Wii (Europe).rvz']);
  assert.equal(plan.file, 'C:\\Emu\\Dolphin.exe');
  assert.match(plan.argLine, /^-b -e "D:\\Wii\\Mario Kart Wii \(Europe\)\.rvz"$/);
});

test('emulatore senza {rom} nel modello: il file viene aggiunto in fondo', () => {
  const plan = buildPlan(option({ type: 'emulator', path: 'D:\\Wii\\Mario Kart Wii (Europe).rvz' }), { name: 'E', path: 'C:\\Emu\\Dolphin.exe', args: '-b' }, baseDeps);
  assert.deepEqual(plan.args, ['-b', 'D:\\Wii\\Mario Kart Wii (Europe).rvz']);
});

test('collegamenti: solo schemi sicuri', () => {
  assert.deepEqual(buildPlan(option({ type: 'link', path: 'steam://rungameid/7940' }), null, baseDeps), { kind: 'url', url: 'steam://rungameid/7940' });
  assert.equal(buildPlan(option({ type: 'link', path: 'com.epicgames.launcher://apps/x?action=launch' }), null, baseDeps).kind, 'url');
  for (const bad of ['file:///C:/Windows/System32/cmd.exe', 'javascript:alert(1)', 'C:\\x.exe', 'search-ms:query=x']) {
    assert.throws(() => buildPlan(option({ type: 'link', path: bad }), null, baseDeps), /Indirizzo non valido/);
  }
  assert.deepEqual(buildPlan(option({ path: 'C:\\Giochi\\X.url' }), null, baseDeps), { kind: 'url', url: 'steam://rungameid/7940' });
});

test('collegamento .lnk: usa il programma di destinazione', () => {
  const plan = buildPlan(option({ path: 'C:\\Giochi\\Gioco.lnk', args: '-b' }), null, baseDeps);
  assert.equal(plan.kind, 'spawn');
  assert.equal(plan.file, 'C:\\Programmi\\Target.exe');
  assert.deepEqual(plan.args, ['-a', '-b']);
});

test('errori comprensibili per percorsi mancanti', () => {
  assert.throws(() => buildPlan(option({ path: '' }), null, baseDeps), /Manca il percorso/);
  assert.throws(() => buildPlan(option({ path: 'C:\\no.exe' }), null, baseDeps), /File non trovato/);
  assert.throws(() => buildPlan(option({ type: 'emulator', path: 'D:\\Wii\\Mario Kart Wii (Europe).rvz' }), null, baseDeps), /Scegli un emulatore/);
  assert.throws(() => buildPlan(option({ type: 'emulator', path: 'D:\\Wii\\Mario Kart Wii (Europe).rvz' }), { name: 'Dolphin', path: 'C:\\Manca.exe', args: '' }, baseDeps), /File non trovato/);
});

test('script PowerShell: apici raddoppiati e codifica corretta', () => {
  const { file, args } = powershellCommand({ file: "C:\\Giochi\\L'avventura\\x.exe", argLine: '-a "b c"', cwd: 'C:\\Giochi', admin: true });
  assert.equal(file, 'powershell.exe');
  const script = Buffer.from(args[args.length - 1], 'base64').toString('utf16le');
  assert.match(script, /\$info\.FileName = 'C:\\Giochi\\L''avventura\\x\.exe'/);
  assert.match(script, /\$info\.Arguments = '-a "b c"'/);
  assert.match(script, /\$info\.Verb = 'runas'/);
  const plain = Buffer.from(powershellCommand({ file: 'a', argLine: '', cwd: '', admin: false }).args.at(-1), 'base64').toString('utf16le');
  assert.doesNotMatch(plain, /runas/);
});

test('elenco processi di tasklist', () => {
  const set = parseTaskList('"System Idle Process","0","Services","0","8 K"\r\n"iw3mp.exe","1234","Console","1","300.000 K"\r\n');
  assert.ok(set.has('iw3mp.exe'));
  assert.equal(set.size, 2);
});

function harness(over = {}) {
  const log = { spawns: [], ended: [], errors: [], urls: [] };
  let clock = 1_000_000;
  const children = [];
  const launcher = createLauncher({
    ...baseDeps,
    spawn: (file, args, opts) => {
      log.spawns.push({ file, args, opts });
      const child = new EventEmitter();
      children.push(child);
      if (over.spawnFails?.(file, log.spawns.length)) setImmediate(() => child.emit('error', Object.assign(new Error('elevazione richiesta'), { code: 'EACCES' })));
      else setImmediate(() => child.emit('spawn'));
      return child;
    },
    openUrl: async (url) => { log.urls.push(url); },
    listProcesses: async () => over.processes?.() ?? new Set(),
    onEnd: (id, seconds, note) => log.ended.push({ id, seconds, note }),
    onError: (id, message) => log.errors.push({ id, message }),
    now: () => clock,
    pollMs: 10,
    appearTimeoutMs: 100
  });
  return { launcher, log, children, tick: (ms) => { clock += ms; }, wait: (ms = 40) => new Promise((r) => setTimeout(r, ms)) };
}

test('tempo di gioco: dalla partenza alla chiusura del processo', async () => {
  const { launcher, log, children, tick } = harness();
  await launcher.launch('g1', option({ path: 'C:\\Giochi\\CoD\\iw3sp.exe' }), null);
  assert.deepEqual(launcher.running(), ['g1']);
  assert.equal(log.spawns[0].opts.detached, true);
  tick(90_000);
  children[0].emit('exit', 0);
  assert.deepEqual(log.ended, [{ id: 'g1', seconds: 90, note: '' }]);
  assert.deepEqual(launcher.running(), []);
});

test('un gioco già avviato non parte due volte', async () => {
  const { launcher } = harness();
  await launcher.launch('g1', option({ path: 'C:\\Giochi\\CoD\\iw3sp.exe' }), null);
  await assert.rejects(launcher.launch('g1', option({ path: 'C:\\Giochi\\CoD\\iw3sp.exe' }), null), /già in esecuzione/);
});

test('programma che richiede amministratore: ripiego via PowerShell', async () => {
  const { launcher, log } = harness({ spawnFails: (file) => file.endsWith('iw3sp.exe') });
  await launcher.launch('g1', option({ path: 'C:\\Giochi\\CoD\\iw3sp.exe' }), null);
  assert.equal(log.spawns.length, 2);
  assert.equal(log.spawns[1].file, 'powershell.exe');
  assert.equal(log.spawns[1].opts.windowsHide, true);
});

test('errore di avvio: messaggio chiaro e nessuna sessione rimasta appesa', async () => {
  const { launcher } = harness({ spawnFails: () => true });
  await assert.rejects(launcher.launch('g1', option({ path: 'C:\\Giochi\\CoD\\iw3sp.exe', runAsAdmin: false }), null), /Avvio non riuscito/);
  assert.deepEqual(launcher.running(), []);
});

test('UAC annullato (codice 90): segnalato, nessun tempo aggiunto', async () => {
  const { launcher, log, children } = harness();
  await launcher.launch('g1', option({ path: 'C:\\Giochi\\CoD\\iw3sp.exe', runAsAdmin: true }), null);
  children[0].emit('exit', 90);
  assert.equal(log.errors.length, 1);
  assert.equal(log.ended[0].seconds, 0);
});

test('launcher esterno: il tempo si conta seguendo il processo indicato', async () => {
  let running = false;
  const { launcher, log, wait, tick } = harness({ processes: () => new Set(running ? ['iw3mp.exe'] : []) });
  await launcher.launch('g1', option({ type: 'link', path: 'steam://rungameid/7940', processName: 'iw3mp' }), null);
  assert.deepEqual(launcher.running(), ['g1']);
  running = true; await wait();
  tick(600_000); await wait();
  running = false; await wait(60);
  assert.equal(log.ended.length, 1);
  assert.equal(log.ended[0].seconds, 600);
});

test('processo che non compare mai: la sessione termina con un avviso', async () => {
  const { launcher, log, wait, tick } = harness();
  await launcher.launch('g1', option({ type: 'link', path: 'steam://rungameid/1', processName: 'mai.exe' }), null);
  tick(500); await wait(40);
  assert.equal(log.ended.length, 1);
  assert.equal(log.ended[0].seconds, 0);
  assert.match(log.ended[0].note, /mai\.exe/);
});

test('collegamento senza processo: si apre e basta', async () => {
  const { launcher, log } = harness();
  await launcher.launch('g1', option({ type: 'link', path: 'steam://rungameid/7940' }), null);
  assert.deepEqual(log.urls, ['steam://rungameid/7940']);
  assert.deepEqual(launcher.running(), []);
});

test('stopTracking conta il tempo trascorso fino a quel momento', async () => {
  const { launcher, log, tick } = harness();
  await launcher.launch('g1', option({ path: 'C:\\Giochi\\CoD\\iw3sp.exe' }), null);
  tick(120_000);
  launcher.stopTracking('g1');
  assert.equal(log.ended[0].seconds, 120);
  launcher.stopTracking('g1');
  assert.equal(log.ended.length, 1, 'una sola volta');
});

test('emulatore indicato come script .bat: passa da Windows', () => {
  const plan = buildPlan(option({ type: 'emulator', path: 'D:\\Wii\\Mario Kart Wii (Europe).rvz' }), { name: 'E', path: 'C:\\Emu\\avvia.bat', args: '-b -e "{rom}"' }, { ...baseDeps, exists: () => true });
  assert.equal(plan.kind, 'shell');
  assert.equal(plan.file, 'C:\\Emu\\avvia.bat');
  assert.equal(plan.argLine, '-b -e "D:\\Wii\\Mario Kart Wii (Europe).rvz"');
});

test('elenco processi sempre in errore: la sessione non resta appesa', async () => {
  const { launcher, log, wait, tick } = harness({ processes: () => { throw new Error('tasklist bloccato'); } });
  await launcher.launch('g1', option({ type: 'link', path: 'steam://rungameid/1', processName: 'gioco.exe' }), null);
  tick(500); await wait(40);
  assert.equal(log.ended.length, 1);
  assert.match(log.ended[0].note, /elenco dei processi/);
  assert.deepEqual(launcher.running(), []);
});
