'use strict';

const path = require('path');

const BLOCKED_SCHEMES = new Set(['file', 'javascript', 'data', 'vbscript', 'ms-msdt', 'search-ms']);

// Divide una riga di argomenti rispettando le virgolette. Le barre "\" restano come sono.
function parseArgs(line) {
  const args = [];
  let current = '';
  let quoted = false;
  let started = false;
  for (const char of String(line || '')) {
    if (char === '"') {
      quoted = !quoted;
      started = true;
    } else if (/\s/.test(char) && !quoted) {
      if (started) args.push(current);
      current = '';
      started = false;
    } else {
      current += char;
      started = true;
    }
  }
  if (started) args.push(current);
  return args;
}

const winPath = path.win32;

function checkUrl(url) {
  const match = /^([a-z][a-z0-9+.-]+):/i.exec(url);
  if (!match || BLOCKED_SCHEMES.has(match[1].toLowerCase())) {
    throw new Error('Indirizzo non valido. Esempi: steam://…, com.epicgames.launcher://…, https://…');
  }
  return url;
}

// Decide come avviare un'opzione. "deps" fornisce l'accesso a file e collegamenti.
function buildPlan(option, emulator, deps) {
  const required = (file, what) => {
    if (!file) throw new Error(`Manca il percorso ${what}. Impostalo nelle opzioni di avvio.`);
    if (!deps.exists(file)) throw new Error(`File non trovato:\n${file}`);
    return file;
  };

  if (option.type === 'link') {
    if (!option.path) throw new Error('Manca l’indirizzo da aprire.');
    return { kind: 'url', url: checkUrl(option.path) };
  }

  if (option.type === 'emulator') {
    if (!emulator) throw new Error('Scegli un emulatore nelle opzioni di avvio.');
    const exe = required(emulator.path, `dell’emulatore ${emulator.name}`);
    const rom = required(option.path, 'del gioco (ROM)');
    const template = parseArgs(emulator.args);
    if (!template.some((a) => a.includes('{rom}'))) template.push('{rom}');
    // La sostituzione avviene dopo la divisione: spazi e virgolette nel percorso sono sicuri.
    const args = template.map((a) => a.split('{rom}').join(rom)).concat(parseArgs(option.args));
    const cwd = option.cwd || winPath.dirname(exe);
    const argLine = args.map(quoteArg).join(' ');
    // Un emulatore indicato come .bat o .lnk passa da Windows, come i programmi.
    if (!['.exe', '.com'].includes(winPath.extname(exe).toLowerCase())) return { kind: 'shell', file: exe, argLine, cwd, admin: option.runAsAdmin };
    return { kind: 'spawn', file: exe, args, argLine, cwd, admin: option.runAsAdmin };
  }

  const file = required(option.path, 'del programma');
  const extension = winPath.extname(file).toLowerCase();
  const cwd = option.cwd || winPath.dirname(file);

  if (extension === '.url') {
    const match = /^URL=(.+)$/im.exec(deps.readText(file));
    if (!match) throw new Error('Il collegamento .url non contiene un indirizzo.');
    return { kind: 'url', url: checkUrl(match[1].trim()) };
  }
  if (extension === '.lnk') {
    const link = deps.readShortcut(file);
    if (link?.target && deps.exists(link.target) && winPath.extname(link.target).toLowerCase() !== '.lnk') {
      const merged = [link.args, option.args].filter(Boolean).join(' ');
      return buildPlan({ ...option, path: link.target, args: merged, cwd: option.cwd || link.cwd }, null, deps);
    }
    return { kind: 'shell', file, argLine: option.args, cwd, admin: option.runAsAdmin };
  }
  if (extension === '.exe' || extension === '.com') {
    return { kind: 'spawn', file, args: parseArgs(option.args), argLine: option.args, cwd, admin: option.runAsAdmin };
  }
  // .bat, .cmd e altri file vengono aperti da Windows, ciascuno nella sua finestra.
  return { kind: 'shell', file, argLine: option.args, cwd, admin: option.runAsAdmin };
}

function quoteArg(arg) {
  if (arg && !/[\s"]/.test(arg)) return arg;
  return `"${arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`;
}

// Script PowerShell che avvia tramite Windows (anche come amministratore) e attende la chiusura.
function powershellCommand({ file, argLine, cwd, admin }) {
  const quote = (value) => `'${String(value || '').replace(/['‘’‚‛]/g, '$&$&')}'`;
  const script = [
    "$ErrorActionPreference = 'Stop'",
    '$info = New-Object System.Diagnostics.ProcessStartInfo',
    `$info.FileName = ${quote(file)}`,
    `$info.Arguments = ${quote(argLine)}`,
    `$info.WorkingDirectory = ${quote(cwd)}`,
    '$info.UseShellExecute = $true',
    admin ? "$info.Verb = 'runas'" : '',
    'try { $process = [System.Diagnostics.Process]::Start($info) } catch { exit 90 }',
    'if ($process) { try { $process.WaitForExit() } catch { } }',
    'exit 0'
  ].filter(Boolean).join('\n');
  return {
    file: 'powershell.exe',
    args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')]
  };
}

function parseTaskList(csv) {
  return new Set(
    String(csv)
      .split(/\r?\n/)
      .map((line) => /^"([^"]+)"/.exec(line)?.[1]?.toLowerCase())
      .filter(Boolean)
  );
}

function createLauncher(deps) {
  const {
    spawn, openUrl, listProcesses, onEnd, onError,
    now = Date.now, pollMs = 5000, appearTimeoutMs = 180000
  } = deps;
  const sessions = new Map();

  function finish(gameId, seconds, note = '') {
    const session = sessions.get(gameId);
    if (!session) return;
    clearInterval(session.timer);
    sessions.delete(gameId);
    onEnd(gameId, Math.max(0, Math.round(seconds)), note);
  }

  // Conta il tempo seguendo il processo del gioco (utile con i launcher esterni).
  function watchProcess(gameId, name) {
    const session = sessions.get(gameId);
    const target = /\.exe$/i.test(name) ? name.toLowerCase() : `${name.toLowerCase()}.exe`;
    const launchedAt = now();
    let misses = 0;
    let busy = false;
    session.timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const running = (await listProcesses()).has(target);
        if (!sessions.has(gameId)) return;
        if (running) {
          misses = 0;
          session.startedAt ??= now();
          session.seenAt = now();
        } else if (session.startedAt) {
          if (++misses >= 2) finish(gameId, (session.seenAt - session.startedAt) / 1000);
        } else if (now() - launchedAt > appearTimeoutMs) {
          finish(gameId, 0, `Il processo "${target}" non è mai comparso: controlla il nome nelle opzioni di avvio.`);
        }
      } catch {
        if (sessions.has(gameId) && !session.startedAt && now() - launchedAt > appearTimeoutMs) {
          finish(gameId, 0, 'Non riesco a leggere l’elenco dei processi di Windows: le ore di gioco non verranno contate.');
        }
      } finally {
        busy = false;
      }
    }, pollMs);
  }

  function start(command, cwd, hidden) {
    return new Promise((resolve, reject) => {
      const child = spawn(command.file, command.args, {
        cwd, detached: !hidden, stdio: 'ignore', windowsHide: hidden
      });
      child.once('error', reject);
      child.once('spawn', () => resolve(child));
    });
  }

  async function launch(gameId, option, emulator) {
    if (sessions.has(gameId)) throw new Error('Il gioco risulta già in esecuzione.');
    const plan = buildPlan(option, emulator, deps);
    const session = { startedAt: null, timer: null };
    sessions.set(gameId, session);
    try {
      if (plan.kind === 'url') {
        await openUrl(plan.url);
        if (option.processName) watchProcess(gameId, option.processName);
        else finish(gameId, 0);
        return;
      }

      let child;
      let viaShell = plan.kind === 'shell' || plan.admin;
      if (!viaShell) {
        try {
          child = await start(plan, plan.cwd, false);
        } catch (error) {
          // Il gioco richiede i privilegi di amministratore: Windows mostrerà la richiesta.
          if (!['EACCES', 'UNKNOWN', 'EPERM'].includes(error.code)) throw error;
          viaShell = true;
        }
      }
      if (viaShell) child = await start(powershellCommand(plan), undefined, true);

      const launchedAt = now();
      if (!option.processName) session.startedAt = launchedAt;
      child.once('exit', (code) => {
        if (viaShell && code === 90) {
          finish(gameId, 0);
          onError(gameId, 'Windows non ha avviato il programma (richiesta annullata o file non apribile).');
        } else if (!option.processName) {
          finish(gameId, (now() - launchedAt) / 1000);
        }
      });
      if (option.processName) watchProcess(gameId, option.processName);
    } catch (error) {
      sessions.delete(gameId);
      throw new Error(`Avvio non riuscito: ${error.message}`);
    }
  }

  return {
    launch,
    running: () => [...sessions.keys()],
    stopTracking(gameId) {
      const session = sessions.get(gameId);
      if (session) finish(gameId, session.startedAt ? (now() - session.startedAt) / 1000 : 0);
    },
    stopAll() {
      for (const id of [...sessions.keys()]) this.stopTracking(id);
    }
  };
}

module.exports = { parseArgs, quoteArg, buildPlan, powershellCommand, parseTaskList, createLauncher };
