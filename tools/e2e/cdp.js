// 端到端测试用的 CDP 小助手：自带无头 Chrome 启动与页面操作。
// 作为库被 run.js 调用（launch/close）；测试子进程里只用 open()，连接 run.js 启动好的调试端口。
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const BASE = 'file://' + ROOT.split(path.sep).join('/') + '/';
const SHOTS = process.env.GA_E2E_SHOTS || path.join(os.tmpdir(), 'game-archive-e2e');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = { proc: null, port: 0, profile: '', own: false };

function chromePath() {
  const env = process.env.CHROME_PATH || process.env.GA_CHROME;
  if (env) {
    if (!fs.existsSync(env)) throw new Error('CHROME_PATH 指向的文件不存在: ' + env);
    return env;
  }
  const list = process.platform === 'darwin' ? [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ] : process.platform === 'win32' ? [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ] : [
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
  ];
  const hit = list.find((p) => fs.existsSync(p));
  if (!hit) throw new Error('找不到 Chrome / Chromium，可用环境变量 CHROME_PATH 指定可执行文件');
  return hit;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

// 启动一次无头 Chrome，供本轮所有测试共用（同一个 profile 里 localStorage 会跨游戏累积）
async function launch() {
  if (state.proc) return state;
  fs.mkdirSync(SHOTS, { recursive: true });
  const port = await freePort();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ga-e2e-'));
  const args = [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--hide-scrollbars', '--mute-audio',
    '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
    '--window-size=1100,900', 'about:blank',
  ];
  const proc = cp.spawn(chromePath(), args, { stdio: 'ignore' });
  state.proc = proc;
  state.port = port;
  state.profile = profile;
  proc.once('exit', () => { if (state.proc === proc) state.proc = null; });
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) return state;
    } catch (e) {}
    await sleep(100);
  }
  try { proc.kill('SIGKILL'); } catch (e) {}
  state.proc = null;
  throw new Error('Chrome 调试端口没有就绪');
}

async function close() {
  const proc = state.proc;
  state.proc = null;
  if (proc) {
    try { proc.kill('SIGKILL'); } catch (e) {}
    await sleep(150);
  }
  if (state.profile) {
    try { fs.rmSync(state.profile, { recursive: true, force: true }); } catch (e) {}
    state.profile = '';
  }
}

function port() {
  return state.port || Number(process.env.GA_CDP_PORT) || 9333;
}

let cleaned = false;
function cleanupSync() {
  if (cleaned) return;
  cleaned = true;
  if (state.own && state.proc) {
    try { state.proc.kill('SIGKILL'); } catch (e) {}
  }
  if (state.own && state.profile) {
    try { fs.rmSync(state.profile, { recursive: true, force: true }); } catch (e) {}
  }
}
process.on('exit', cleanupSync);
process.on('SIGINT', () => { cleanupSync(); process.exit(130); });
process.on('SIGTERM', () => { cleanupSync(); process.exit(143); });

// 单测直接运行（node tools/e2e/tests/005.js）时自己起一个私有 Chrome；
// 若外部已通过 GA_CDP_PORT 指定调试端口（高级用法），则直接连那个端口。
async function ensure() {
  if (state.port) return state.port;
  if (process.env.GA_CDP_PORT) {
    state.port = Number(process.env.GA_CDP_PORT);
    state.own = false;
    return state.port;
  }
  await launch();
  state.own = true;
  return state.port;
}

function shotFile(name) {
  const base = String(name).replace(/[^\w.-]+/g, '_');
  const file = path.join(SHOTS, /\.(png|jpe?g)$/i.test(base) ? base : base + '.png');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
}

async function open(url, w, h) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const p = await ensure();
  const r = await fetch(`http://127.0.0.1:${p}/json/new?about:blank`, { method: 'PUT' });
  const info = await r.json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', () => rej(new Error('CDP WebSocket 连接失败')), { once: true });
  });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push('EXC: ' + ((d.exception && d.exception.description) || d.text));
    } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      errors.push('LOG: ' + m.params.entry.text);
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('CONSOLE: ' + m.params.args.map((a) => a.value || a.description).join(' '));
    }
  });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, (m) => (m.error ? rej(new Error(method + ' 失败: ' + m.error.message)) : res(m.result || m)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w || 1100, height: h || 900, deviceScaleFactor: 1, mobile: (w || 1100) < 500 });
  await send('Page.bringToFront');
  await send('Page.navigate', { url });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error('页面脚本执行失败: ' + ((d.exception && d.exception.description) || d.text));
    }
    return r.result ? r.result.value : undefined;
  };
  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    const file = shotFile(name);
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    return file;
  };
  const resize = async (nw, nh) => {
    await send('Emulation.setDeviceMetricsOverride', { width: nw, height: nh, deviceScaleFactor: 1, mobile: nw < 500 });
  };
  const close = async () => {
    try { await send('Page.close'); } catch (e) {}
    try { ws.close(); } catch (e) {}
  };
  return { evaluate, shot, errors, close, resize, sleep, send };
}

// 测试收尾：关掉本测试的 Chrome，等 stdout 写干净后再退出（避免管道输出被 process.exit 截断）
function done(code) {
  cleanupSync();
  let fired = false;
  const finish = () => {
    if (fired) return;
    fired = true;
    process.exit(code);
  };
  const t = setTimeout(finish, 800);
  process.stdout.write('', () => { clearTimeout(t); finish(); });
}

module.exports = { open, launch, close, ensure, done, chromePath, BASE, ROOT, SHOTS, sleep, port, shotFile };
