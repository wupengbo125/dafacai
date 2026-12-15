#!/usr/bin/env node
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = process.env.DAFACAI_REPO_ROOT || (fs.existsSync(path.join(process.cwd(), 'wrangler.toml')) ? process.cwd() : '/home/spark/dafacai');

function parseFlags(args) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positional.push(a);
    }
  }
  return { flags, positional };
}

function getRunId(flags) {
  return String(flags['run-id'] || process.env.DAFACAI_VERIFY_RUN_ID || 'default').replace(
    /[^A-Za-z0-9_-]/g,
    '-'
  );
}

function scratchDirFor(runId) {
  return `/tmp/dafacai-verify-${runId}`;
}

function evidenceDirFor(runId) {
  return `/tmp/dafacai-verify-evidence/${runId}`;
}

function runJsonPath(runId) {
  return path.join(scratchDirFor(runId), 'run.json');
}

function readRunInfo(runId) {
  const p = runJsonPath(runId);
  if (!fs.existsSync(p)) {
    throw new Error(`No active verification run found at ${p}. Run 'launch' first.`);
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function findChromeBinary() {
  for (const candidate of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('No Chromium or Google Chrome binary found on this machine.');
}

function getGitRev() {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function isPidAlive(pid) {
  if (!pid || typeof pid !== 'number') return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForCondition(fn, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const val = await fn();
      if (val) return val;
    } catch (e) {
      lastErr = e;
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${label}${lastErr ? `: ${lastErr.message}` : ''}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.ws = null;
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (e) => reject(new Error(`CDP WebSocket error: ${e.message || 'failed'}`)), {
        once: true
      });
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      const text =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Evaluation exception';
      throw new Error(text);
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
  }
}

async function openCDP(runInfo) {
  const listRes = await fetch(`http://127.0.0.1:${runInfo.cdpPort}/json/list`);
  if (!listRes.ok) throw new Error(`CDP /json/list returned ${listRes.status}`);
  const targets = await listRes.json();
  const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!page) throw new Error('No page target available in Chromium CDP');
  const cdp = new CDPClient(page.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 430,
    height: 932,
    deviceScaleFactor: 2,
    mobile: true
  });
  return cdp;
}

async function cmdLaunch(flags) {
  const runId = getRunId(flags);
  const scratchDir = scratchDirFor(runId);
  const evidenceDir = evidenceDirFor(runId);

  if (fs.existsSync(runJsonPath(runId))) {
    const prev = readRunInfo(runId);
    if (isPidAlive(prev.wranglerPid) || isPidAlive(prev.chromePid)) {
      throw new Error(
        `Run '${runId}' is already active (wrangler PID ${prev.wranglerPid}, chrome PID ${prev.chromePid}). Run 'cleanup --run-id ${runId}' or pick another --run-id.`
      );
    }
  }

  if (!fs.existsSync(path.join(REPO_ROOT, 'out', 'index.html'))) {
    console.error('[launch] out/index.html missing; running npm run build...');
    execSync('npm run build', { cwd: REPO_ROOT, stdio: 'inherit' });
    try {
      execSync('git checkout -- tsconfig.tsbuildinfo', { cwd: REPO_ROOT, stdio: 'ignore' });
    } catch {
      // ignore if untracked
    }
  }

  fs.mkdirSync(scratchDir, { recursive: true });
  fs.mkdirSync(evidenceDir, { recursive: true });

  const port = flags.port ? Number(flags.port) : await findFreePort();
  const inspectorPort = await findFreePort();
  const cdpPort = await findFreePort();
  const wranglerPersist = path.join(scratchDir, 'wrangler');
  const chromeProfile = path.join(scratchDir, 'chrome-profile');
  const wranglerLog = fs.openSync(path.join(scratchDir, 'wrangler.log'), 'a');
  const chromeLog = fs.openSync(path.join(scratchDir, 'chrome.log'), 'a');

  const wranglerProc = spawn(
    'npx',
    [
      'wrangler',
      'dev',
      '--local',
      '--persist-to',
      wranglerPersist,
      '--ip',
      '127.0.0.2',
      '--port',
      String(port),
      '--inspector-port',
      String(inspectorPort),
      '--show-interactive-dev-session=false'
    ],
    {
      cwd: REPO_ROOT,
      detached: true,
      stdio: ['ignore', wranglerLog, wranglerLog]
    }
  );
  wranglerProc.unref();

  const chromeBin = findChromeBinary();
  const chromeProc = spawn(
    chromeBin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--no-proxy-server',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${chromeProfile}`,
      '--window-size=430,932',
      'about:blank'
    ],
    {
      cwd: REPO_ROOT,
      detached: true,
      stdio: ['ignore', chromeLog, chromeLog]
    }
  );
  chromeProc.unref();

  const runInfo = {
    runId,
    appUrl: `http://127.0.0.2:${port}`,
    port,
    inspectorPort,
    cdpPort,
    wranglerPid: wranglerProc.pid,
    chromePid: chromeProc.pid,
    scratchDir,
    evidenceDir,
    gitRev: getGitRev(),
    startedAt: new Date().toISOString()
  };
  fs.writeFileSync(runJsonPath(runId), JSON.stringify(runInfo, null, 2));

  try {
    await waitForCondition(
      async () => {
        const res = await fetch(`${runInfo.appUrl}/`);
        if (res.status !== 200) return false;
        const html = await res.text();
        return html.includes('宿主系统');
      },
      30000,
      `static app at ${runInfo.appUrl}/`
    );

    await waitForCondition(
      async () => {
        const res = await fetch(`${runInfo.appUrl}/api/state`, { method: 'OPTIONS' });
        return res.status === 204;
      },
      15000,
      `Worker API at ${runInfo.appUrl}/api/state`
    );

    await waitForCondition(
      async () => {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        if (!res.ok) return false;
        const targets = await res.json();
        return targets.some((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      },
      15000,
      `Chromium CDP on port ${cdpPort}`
    );
  } catch (err) {
    await cmdCleanup(flags);
    throw err;
  }

  console.log(JSON.stringify({ ok: true, ...runInfo }, null, 2));
}

async function cmdDoctor(flags) {
  const runId = getRunId(flags);
  const info = readRunInfo(runId);
  const checks = {
    wranglerAlive: isPidAlive(info.wranglerPid),
    chromeAlive: isPidAlive(info.chromePid),
    staticAppOk: false,
    workerApiOk: false,
    cdpOk: false,
    gitRevMatches: info.gitRev === getGitRev()
  };

  try {
    const r = await fetch(`${info.appUrl}/`);
    checks.staticAppOk = r.status === 200 && (await r.text()).includes('宿主系统');
  } catch {
    checks.staticAppOk = false;
  }

  try {
    const r = await fetch(`${info.appUrl}/api/state`, { method: 'OPTIONS' });
    checks.workerApiOk = r.status === 204;
  } catch {
    checks.workerApiOk = false;
  }

  try {
    const r = await fetch(`http://127.0.0.1:${info.cdpPort}/json/version`);
    checks.cdpOk = r.ok;
  } catch {
    checks.cdpOk = false;
  }

  const healthy =
    checks.wranglerAlive &&
    checks.chromeAlive &&
    checks.staticAppOk &&
    checks.workerApiOk &&
    checks.cdpOk;

  console.log(
    JSON.stringify(
      {
        ok: healthy,
        runId: info.runId,
        appUrl: info.appUrl,
        scratchDir: info.scratchDir,
        evidenceDir: info.evidenceDir,
        gitRev: info.gitRev,
        checks
      },
      null,
      2
    )
  );
  if (!healthy) process.exit(1);
}

function killGroup(pid) {
  if (!pid || typeof pid !== 'number') return;
  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // already exited
    }
  }
}

function forceKillGroup(pid) {
  if (!pid || typeof pid !== 'number') return;
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // already exited
    }
  }
}

async function cmdCleanup(flags) {
  const runId = getRunId(flags);
  const scratchDir = scratchDirFor(runId);
  const evidenceDir = evidenceDirFor(runId);
  let info = null;
  if (fs.existsSync(runJsonPath(runId))) {
    info = JSON.parse(fs.readFileSync(runJsonPath(runId), 'utf8'));
    killGroup(info.chromePid);
    killGroup(info.wranglerPid);
    await sleep(600);
    if (isPidAlive(info.chromePid)) forceKillGroup(info.chromePid);
    if (isPidAlive(info.wranglerPid)) forceKillGroup(info.wranglerPid);
  }
  if (fs.existsSync(scratchDir)) {
    fs.rmSync(scratchDir, { recursive: true, force: true });
  }
  console.log(
    JSON.stringify(
      {
        ok: true,
        runId,
        removedScratch: scratchDir,
        preservedEvidence: evidenceDir,
        evidenceExists: fs.existsSync(evidenceDir)
      },
      null,
      2
    )
  );
}

async function cmdApi(positional, flags) {
  const runId = getRunId(flags);
  const info = readRunInfo(runId);
  const method = (positional[0] || 'GET').toUpperCase();
  const apiPath = positional[1] || '/api/state';
  const headers = {};
  if (flags.token) headers.Authorization = `Bearer ${flags.token}`;
  if (flags.body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${info.appUrl}${apiPath}`, {
    method,
    headers,
    body: flags.body ? String(flags.body) : undefined
  });
  const text = await res.text();
  let parsed = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // keep raw text
  }
  console.log(JSON.stringify({ status: res.status, ok: res.ok, body: parsed }, null, 2));
}

async function cmdBrowser(subcmd, positional, flags) {
  const runId = getRunId(flags);
  const info = readRunInfo(runId);
  const cdp = await openCDP(info);
  try {
    if (subcmd === 'goto') {
      const target = positional[0] || '/';
      const fullUrl = target.startsWith('http') ? target : `${info.appUrl}${target}`;
      const nav = await cdp.send('Page.navigate', { url: fullUrl });
      if (nav?.errorText) throw new Error(`Navigation failed: ${nav.errorText}`);
      await waitForCondition(
        async () => (await cdp.eval('document.readyState')) === 'complete',
        15000,
        `page load ${fullUrl}`
      );
      await sleep(300);
      const url = await cdp.eval('window.location.href');
      if (url.startsWith('chrome-error://')) {
        throw new Error(`Navigation landed on error page: ${url}`);
      }
      console.log(JSON.stringify({ ok: true, url }));
      return;
    }

    if (subcmd === 'click') {
      const aria = flags.aria ? String(flags.aria) : null;
      const text = flags.text ? String(flags.text) : null;
      const selector = flags.selector ? String(flags.selector) : null;
      const within = flags.within ? String(flags.within) : null;
      const res = await cdp.eval(`(() => {
        const root = ${JSON.stringify(within)} ? document.querySelector(${JSON.stringify(within)}) : document;
        if (!root) throw new Error('Container not found: ' + ${JSON.stringify(within)});
        const isVisible = (el) => {
          const r = el.getBoundingClientRect();
          const st = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
        };
        let target = null;
        if (${JSON.stringify(selector)}) {
          target = Array.from(root.querySelectorAll(${JSON.stringify(selector)})).find(isVisible);
        } else if (${JSON.stringify(aria)}) {
          const want = ${JSON.stringify(aria)};
          target = Array.from(root.querySelectorAll('button, a, input, [role="button"], [aria-label]'))
            .find((el) => isVisible(el) && el.getAttribute('aria-label') === want);
        } else if (${JSON.stringify(text)}) {
          const want = ${JSON.stringify(text)};
          const els = Array.from(root.querySelectorAll('button, a, [role="button"]')).filter(isVisible);
          target = els.find((el) => (el.innerText || '').trim() === want)
            || els.find((el) => (el.innerText || '').trim().includes(want));
        }
        if (!target) throw new Error('No matching visible element found for click');
        target.scrollIntoView({ block: 'center' });
        target.click();
        return { tag: target.tagName, text: (target.innerText || '').trim(), aria: target.getAttribute('aria-label') };
      })()`);
      await sleep(200);
      console.log(JSON.stringify({ ok: true, clicked: res }));
      return;
    }

    if (subcmd === 'fill') {
      const placeholder = flags.placeholder ? String(flags.placeholder) : null;
      const aria = flags.aria ? String(flags.aria) : null;
      const selector = flags.selector ? String(flags.selector) : null;
      const value = flags.value !== undefined ? String(flags.value) : '';
      const res = await cdp.eval(`(() => {
        const isVisible = (el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        };
        let input = null;
        if (${JSON.stringify(selector)}) {
          input = Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find(isVisible);
        } else if (${JSON.stringify(aria)}) {
          input = Array.from(document.querySelectorAll('input, textarea')).find(
            (el) => isVisible(el) && el.getAttribute('aria-label') === ${JSON.stringify(aria)}
          );
        } else if (${JSON.stringify(placeholder)}) {
          const want = ${JSON.stringify(placeholder)};
          input = Array.from(document.querySelectorAll('input, textarea')).find(
            (el) => isVisible(el) && (el.getAttribute('placeholder') || '').includes(want)
          );
        }
        if (!input) throw new Error('No matching visible input found for fill');
        input.focus();
        const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return { placeholder: input.getAttribute('placeholder'), value: input.value };
      })()`);
      await sleep(150);
      console.log(JSON.stringify({ ok: true, filled: res }));
      return;
    }

    if (subcmd === 'wait') {
      const text = flags.text ? String(flags.text) : null;
      const gone = flags.gone ? String(flags.gone) : null;
      const selector = flags.selector ? String(flags.selector) : null;
      const timeoutMs = flags.timeout ? Number(flags.timeout) : 10000;
      await waitForCondition(
        async () => {
          return await cdp.eval(`(() => {
            const bodyText = document.body?.innerText || '';
            if (${JSON.stringify(text)}) return bodyText.includes(${JSON.stringify(text)});
            if (${JSON.stringify(gone)}) return !bodyText.includes(${JSON.stringify(gone)});
            if (${JSON.stringify(selector)}) return Boolean(document.querySelector(${JSON.stringify(selector)}));
            return true;
          })()`);
        },
        timeoutMs,
        text ? `text "${text}"` : gone ? `text "${gone}" to disappear` : `selector "${selector}"`
      );
      console.log(JSON.stringify({ ok: true }));
      return;
    }

    if (subcmd === 'snapshot') {
      const outPath = flags.path
        ? path.resolve(String(flags.path))
        : path.join(info.evidenceDir, 'snapshot.txt');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      const snap = await cdp.eval(`(() => {
        const isVisible = (el) => {
          const r = el.getBoundingClientRect();
          const st = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
        };
        const controls = Array.from(document.querySelectorAll('button, a, input, textarea, [role="dialog"], [role="status"]'))
          .filter(isVisible)
          .map((el) => {
            const role = el.getAttribute('role') || el.tagName.toLowerCase();
            const label = el.getAttribute('aria-label') || el.getAttribute('placeholder') || (el.innerText || '').trim().replace(/\\s+/g, ' ');
            const extra = el.tagName === 'INPUT' ? ' value=' + JSON.stringify(el.value) : '';
            const disabled = el.disabled ? ' [disabled]' : '';
            return '- ' + role + ': ' + label + extra + disabled;
          });
        return {
          url: window.location.href,
          title: document.title,
          controls,
          visibleText: (document.body?.innerText || '').trim()
        };
      })()`);
      const content = [
        `URL: ${snap.url}`,
        `Title: ${snap.title}`,
        `CapturedAt: ${new Date().toISOString()}`,
        '',
        '## Interactive & Landmark Controls',
        ...snap.controls,
        '',
        '## Visible Text',
        snap.visibleText
      ].join('\n');
      fs.writeFileSync(outPath, content, 'utf8');
      console.log(JSON.stringify({ ok: true, path: outPath, controlCount: snap.controls.length }));
      return;
    }

    if (subcmd === 'screenshot') {
      const outPath = flags.path
        ? path.resolve(String(flags.path))
        : path.join(info.evidenceDir, 'screenshot.png');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      console.log(JSON.stringify({ ok: true, path: outPath }));
      return;
    }

    if (subcmd === 'eval') {
      const expr = positional.join(' ');
      const val = await cdp.eval(expr);
      console.log(JSON.stringify({ ok: true, value: val }));
      return;
    }

    throw new Error(`Unknown browser subcommand: ${subcmd}`);
  } finally {
    cdp.close();
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  if (!cmd || cmd === '--help' || cmd === '-h') {
    console.log(`Usage:
  control-dafacai.mjs launch [--run-id <id>] [--port <port>]
  control-dafacai.mjs doctor [--run-id <id>]
  control-dafacai.mjs browser <goto|click|fill|wait|snapshot|screenshot|eval> [args] [--run-id <id>]
  control-dafacai.mjs api <METHOD> <path> [--token <token>] [--body '<json>'] [--run-id <id>]
  control-dafacai.mjs cleanup [--run-id <id>]`);
    process.exit(0);
  }

  if (cmd === 'browser') {
    const subcmd = argv[1];
    const { flags, positional } = parseFlags(argv.slice(2));
    await cmdBrowser(subcmd, positional, flags);
  } else {
    const { flags, positional } = parseFlags(argv.slice(1));
    if (cmd === 'launch') await cmdLaunch(flags);
    else if (cmd === 'doctor') await cmdDoctor(flags);
    else if (cmd === 'api') await cmdApi(positional, flags);
    else if (cmd === 'cleanup') await cmdCleanup(flags);
    else throw new Error(`Unknown command: ${cmd}`);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
