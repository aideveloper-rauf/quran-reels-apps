/**
 * End-to-end smoke test driven through Chrome DevTools Protocol.
 * Navigates the SPA like a user (clicks, no reloads) and records exceptions, console errors and
 * failed HTTP requests per step. Usage: npm run test:e2e -- <baseUrl> <email> <password> <projectId>
 * Needs Chrome or Edge installed, the API + web app running, and a verified account with one project.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';

const [, , base, email, password, projectId] = process.argv;
const exe = await fs.access('C:/Program Files/Google/Chrome/Application/chrome.exe').then(() => 'C:/Program Files/Google/Chrome/Application/chrome.exe', () => 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
const proc = spawn(exe, ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${process.env.TEMP}/qr-e2e-${Date.now()}`, '--window-size=1600,950', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl: string = await new Promise((res, rej) => { let b = ''; proc.stderr!.on('data', (c) => { b += c; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('chrome timeout')), 15000); });
const list = (await (await fetch(wsUrl.replace('ws:', 'http:').replace(/\/devtools\/browser\/.*/, '/json/list'))).json()) as any[];
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map<number, (v: any) => void>();
type Issue = { step: string; kind: string; detail: string };
const issues: Issue[] = [];
let currentStep = 'boot';
const IGNORE = [/favicon\.ico/, /\/auth\/refresh$/, /stream-url$/];
ws.addEventListener('message', (e) => {
  const d = JSON.parse(String(e.data));
  if (d.id && pending.has(d.id)) { pending.get(d.id)!(d.result ?? d.error); pending.delete(d.id); return; }
  if (d.method === 'Runtime.exceptionThrown') issues.push({ step: currentStep, kind: 'EXCEPTION', detail: String(d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text).slice(0, 300) });
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') issues.push({ step: currentStep, kind: 'CONSOLE', detail: d.params.args.map((a: any) => a.value ?? a.description ?? '').join(' ').slice(0, 300) });
  if (d.method === 'Network.responseReceived' && d.params.response.status >= 400 && !IGNORE.some((r) => r.test(d.params.response.url))) issues.push({ step: currentStep, kind: `HTTP ${d.params.response.status}`, detail: d.params.response.url.replace(base, '') });
});
const send = (method: string, params: any = {}) => new Promise<any>((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const js = async (expression: string) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
await send('Page.enable'); await send('Network.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 950, deviceScaleFactor: 1, mobile: false });

const results: Array<{ step: string; ok: boolean; info: string }> = [];
async function check(step: string, fn: () => Promise<string | true>) {
  currentStep = step;
  try {
    const r = await fn();
    results.push({ step, ok: r === true, info: r === true ? '' : r });
  } catch (err) {
    results.push({ step, ok: false, info: String(err).slice(0, 200) });
  }
}
const textHas = (t: string) => js(`document.body.innerText.includes(${JSON.stringify(t)})`);
async function waitFor(cond: string, ms = 12000): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await js(cond)) return true; await wait(250); }
  return false;
}
/** SPA click on the first element matching selector + optional text. */
const click = (sel: string, text?: string) => js(`(()=>{const els=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>${text ? `e.textContent.includes(${JSON.stringify(text)})` : 'true'});if(!els[0])return false;els[0].click();return true})()`);
const path = () => js('location.pathname');
const h2 = (t: string) => `[...document.querySelectorAll('h1,h2,h3')].some(h=>h.textContent.includes(${JSON.stringify(t)}))`;

// ---- public pages ------------------------------------------------------------------------
await check('landing page', async () => { await send('Page.navigate', { url: base + '/' }); return (await waitFor(`document.body.innerText.length>500`)) || 'landing empty'; });
await check('login page centred form', async () => { await send('Page.navigate', { url: base + '/login' }); return (await waitFor(`!!document.querySelector('input[type=password]')`)) || 'no password field'; });
await check('login', async () => {
  const status = await js(`fetch('/api/v1/auth/login',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Auth-Transport':'cookie'},body:JSON.stringify({email:${JSON.stringify(email)},password:${JSON.stringify(password)}})}).then(r=>r.status)`);
  return status === 200 || `login ${status}`;
});

// ---- studio sections (SPA clicks in the sidebar) -----------------------------------------
await send('Page.navigate', { url: base + '/app/studio' });
await check('studio home', async () => (await waitFor(`document.querySelector('nav[aria-label="Studio Navigation"]')!==null`)) || 'no studio nav');
for (const [label, expect] of [
  ['My Projects', 'My Projects'],
  ['Quran Explorer', 'Surah'],
  ['Recitation Library', 'Recitation'],
  ['Templates', 'Template Library'],
  ['Media Library', 'Media Library'],
  ['My Exports', 'My Exports'],
  ['Account & Settings', 'Change password'],
  ['Admin Panel', 'Admin'],
  ['Studio Home', 'Create'],
] as const) {
  await check(`sidebar → ${label}`, async () => {
    if (!(await click('nav[aria-label="Studio Navigation"] button, nav[aria-label="Studio Navigation"] a', label))) return 'nav item missing';
    return (await waitFor(`document.body.innerText.includes(${JSON.stringify(expect)})`, 8000)) || `"${expect}" not shown`;
  });
}

// ---- creation flow via Continue / Back / stepper (no reloads) ----------------------------
const q = `?projectId=${projectId}`;
await send('Page.navigate', { url: `${base}/app/studio/new${q}` });
const footerBtn = (which: 'first' | 'last') => js(`(()=>{const b=[...document.querySelectorAll('footer[aria-label="Step navigation"] button')];const x=${which === 'first' ? 'b[0]' : 'b[b.length-1]'};if(!x)return false;x.click();return true})()`);
const steps: Array<[string, string, string]> = [
  ['/app/studio/new', 'New Video Setup', 'Continue'],
  ['/app/studio/quran', 'Quran Verse Selection', 'Continue'],
  ['/app/studio/audio', 'Recitation Selection', 'Continue'],
  ['/app/studio/sync', 'Audio Synchronization', 'Continue'],
  ['/app/studio/design', 'Template & Design', 'Continue'],
  ['/app/studio/editor', 'Video Editor', ''],
];
await check('step 1 renders', async () => (await waitFor(h2('New Video Setup'))) || 'step 1 heading missing');
for (let i = 0; i < steps.length - 1; i += 1) {
  const [, , ] = steps[i];
  const [nextPath, nextTitle] = steps[i + 1];
  await check(`step ${i + 1} → Continue → step ${i + 2}`, async () => {
    await footerBtn('last');
    let moved = false;
    let msg = '';
    for (let k = 0; k < 40 && !moved; k += 1) {
      await wait(250);
      moved = (await path()) === nextPath;
      const m = await js(`[...document.querySelectorAll('[role=alert]')].map(a=>a.textContent).join(' // ')`);
      if (m && !msg) msg = m;
    }
    if (!moved) {
      console.log(`  (step ${i + 1} blocked with message: ${msg || 'NONE'})`);
      // Blocked by a real requirement is fine as long as the user is told why; then use the stepper.
      if (!msg) return `did not move and no message (at ${await path()})`;
      await click(`button[aria-label^="Go to step ${i + 2}"]`);
      if (!(await waitFor(`location.pathname===${JSON.stringify(nextPath)}`, 10000))) return `blocked: "${msg}" and stepper did not navigate`;
    }
    const shown = await waitFor(`${h2(nextTitle)} || (location.pathname==='/app/studio/editor' && !!document.querySelector('section[aria-label="Multi-Track Timeline"]'))`, 15000);
    return shown || `URL changed to ${nextPath} but page content did not appear`;
  });
}
for (let i = steps.length - 1; i > 0; i -= 1) {
  const [prevPath, prevTitle] = steps[i - 1];
  await check(`step ${i + 1} → Back → step ${i}`, async () => {
    await footerBtn('first');
    if (!(await waitFor(`location.pathname===${JSON.stringify(prevPath)}`, 12000))) return `still at ${await path()}`;
    return (await waitFor(h2(prevTitle), 15000)) || 'content did not appear';
  });
}
await check('stepper jump 1 → 5 → 2', async () => {
  await click('button[aria-label^="Go to step 5"]');
  if (!(await waitFor(h2('Template & Design'), 15000))) return 'step 5 not shown';
  await click('button[aria-label^="Go to step 2"]');
  return (await waitFor(h2('Quran Verse Selection'), 15000)) || 'step 2 not shown';
});

// ---- editor interactions ------------------------------------------------------------------
await send('Page.navigate', { url: `${base}/app/studio/editor${q}` });
await check('editor loads', async () => (await waitFor(`!!document.querySelector('.qr-editable') && !document.body.innerText.includes('Loading your project')`, 20000)) || 'canvas missing / still loading');
await check('editor: add shape, delete with keyboard', async () => {
  const before = await js(`document.querySelectorAll('[data-layer^="el:"]').length`);
  await click('button[title="Shape"]');
  await wait(500);
  const mid = await js(`document.querySelectorAll('[data-layer^="el:"]').length`);
  (await js(`document.activeElement?.blur?.(),true`));
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
  await wait(400);
  const after = await js(`document.querySelectorAll('[data-layer^="el:"]').length`);
  return (mid === before + 1 && after === before) || `before ${before} mid ${mid} after ${after}`;
});
await check('editor: space plays', async () => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await wait(2500);
  const v = Number(await js(`document.querySelector('input[aria-label="Seek composition"]').value`));
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  return v > 300 || `playhead ${v}`;
});
await check('editor: full view opens & closes', async () => {
  await click('button[aria-label="Full screen preview"]');
  const open = await waitFor(`!!document.querySelector('[role=dialog][aria-label="Full screen preview"]')`, 4000);
  await click('button[aria-label="Close preview"]');
  const closed = await waitFor(`!document.querySelector('[role=dialog][aria-label="Full screen preview"]')`, 4000);
  return (open && closed) || `open ${open} closed ${closed}`;
});
await check('editor: layers tab lists layers', async () => {
  await click('[role=tab]', 'Layers');
  return (await waitFor(`document.querySelectorAll('[role=listbox][aria-label^="Layers"] [role=option]').length>=2`, 4000)) || 'no layer rows';
});
await check('editor: export modal opens', async () => {
  await footerBtn('last');
  return (await waitFor(`document.body.innerText.includes('Resolution') && !!document.querySelector('[role=dialog]')`, 8000)) || 'export dialog missing';
});

// ---- report -------------------------------------------------------------------------------
console.log('\n=== RESULTS ===');
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.step}${r.info ? `  → ${r.info}` : ''}`);
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`);
console.log('\n=== ISSUES (errors / failed requests) ===');
if (issues.length === 0) console.log('none');
for (const i of issues) console.log(`[${i.step}] ${i.kind}: ${i.detail}`);
ws.close();
proc.kill();
