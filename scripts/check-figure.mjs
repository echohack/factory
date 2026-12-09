import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkLayout } from '../patterns/rules.mjs';
import { labelProblems, sample, position, figureName } from './figure-checks.mjs';

const args = process.argv.slice(2), flag = name => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const outArg = flag('--out'), url = args[0];
if (!url) { console.error('Usage: vp run check <figure URL> [--out <folder>]'); process.exit(2); }
const output = resolve(outArg ?? `.local/qa/${figureName(url)}`);
await mkdir(output, { recursive: true });
const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(resolve(modulePath)).href : 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });

let failed = 0, passed = 0;
const report = (ok, name, detail = '') => {
  if (ok === null) { console.log(`skip  ${name}${detail ? `: ${detail}` : ''}`); return; }
  if (ok) passed++; else failed++;
  console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${!ok && detail ? `: ${detail}` : ''}`);
};
const list = (items, max = 6) => items.slice(0, max).join('; ') + (items.length > max ? `; and ${items.length - max} more` : '');

async function open(options) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, ...options }), page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto(url);
  await page.waitForFunction(() => window.factoryDemo || window.factoryError, null, { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas'), bench = canvas?.closest('.workbench-frame') ?? canvas?.closest('section') ?? canvas;
    bench?.setAttribute('data-check', 'bench'); canvas?.setAttribute('data-check-scene', '');
  });
  return { page, errors };
}
const demo = (page, body, arg) => page.evaluate(body, arg);
const clock = page => demo(page, () => ({ snap: (({ index, progress, total, playing }) => ({ index, progress, total, playing }))(window.factoryDemo.state), timeline: window.factoryDemo.timeline }));
const at = c => position(c.timeline, c.snap);
const shot = page => page.locator('[data-check-scene]').screenshot();
const hold = (page, index) => demo(page, i => { const d = window.factoryDemo; d.seek(i); const e = d.state.event; if (e) d.advance(e.duration * .5); else d.pause(); }, index);
const marksAt = (page, index) => hold(page, index).then(() => demo(page, () => ({ marks: window.factoryDemo.marks, frame: window.factoryDemo.frame, areas: window.factoryDemo.layout.areas ?? [], index: window.factoryDemo.state.index })));

async function labels(page, count, where) {
  const { total } = (await clock(page)).snap, found = new Map();
  for (const index of sample(total + 1, count)) {
    const { marks, frame, areas } = await marksAt(page, index);
    for (const problem of labelProblems(marks.filter(m => m.kind !== 'token'), frame, areas)) if (!found.has(problem)) found.set(problem, index);
  }
  const problems = [...found].map(([problem, index]) => `${problem} (event ${index})`);
  report(!problems.length, `labels stay clear and inside the floor (${where})`, list(problems));
}
async function layoutRules(page, where) {
  const layout = await demo(page, () => JSON.parse(JSON.stringify(window.factoryDemo.layout)));
  const violations = checkLayout(layout).map(v => `${v.rule}: ${v.message}`);
  report(!violations.length, `checkLayout finds no violations (${where})`, list(violations));
}
const overflow = page => demo(page, () => document.documentElement.scrollWidth - innerWidth);

try {
  const desktop = await open({ viewport: { width: 1440, height: 1000 } }), page = desktop.page;
  const loaded = await demo(page, () => ({ demo: !!window.factoryDemo, error: window.factoryError ?? null }));
  report(loaded.demo && !loaded.error, 'loads with its sprites', loaded.error ?? 'window.factoryDemo never appeared; build the figure with startFigure from kit/figure.mjs');
  if (!loaded.demo) throw new Error('stop');
  const timeline = (await clock(page)).timeline, loop = timeline.reduce((s, e) => s + e.duration, 0), speed = await demo(page, () => window.factoryDemo.speed ?? 1);
  console.log(`info  ${timeline.length} events, a ${(loop / speed / 1000).toFixed(1)} s loop at speed ${speed}`);

  const a = await clock(page); await page.waitForTimeout(800); const b = await clock(page);
  report(b.snap.playing && at(b) !== at(a), 'runs on load');

  const page1 = await demo(page, () => {
    const canvas = document.querySelector('[data-check-scene]'), bench = canvas.closest('.workbench') ?? canvas.parentElement;
    const kids = [...bench.children], i = kids.findIndex(k => k.contains(canvas));
    const under = kids.slice(i + 1).filter(k => !k.classList.contains('sr-only') && k.getBoundingClientRect().height > 0).map(k => `${k.tagName.toLowerCase()}${k.id ? `#${k.id}` : ''}${k.className ? `.${[...k.classList].join('.')}` : ''}`);
    const controls = [...bench.querySelectorAll('button:not(.process-head), select, input, [role=slider]')].map(c => c.textContent.trim() || c.tagName.toLowerCase());
    const loopButtons = [...document.querySelectorAll('button')].filter(c => /^(play|pause|step|reset|restart|speed)\b/i.test(c.textContent.trim())).map(c => c.textContent.trim());
    const frame = document.querySelector('[data-check=bench]'), main = frame?.parentElement;
    const above = main ? [...main.children].slice(0, [...main.children].indexOf(frame)).filter(k => k.getBoundingClientRect().height > 0 && !k.classList.contains('sr-only')).map(k => k.tagName.toLowerCase()) : [];
    const live = !!document.querySelector('[aria-live]'), label = canvas.getAttribute('aria-label') ?? '';
    return { under, controls: [...controls, ...loopButtons], above: [...above, ...[...document.querySelectorAll('h1')].map(() => 'h1')], live, label };
  });
  report(!page1.above.length, 'the scene workbench starts the page', `above it: ${page1.above.join(', ')}`);
  report(!page1.controls.length, 'nothing starts or stops the loop', list(page1.controls));
  report(!page1.under.length, 'nothing under the scene', list(page1.under));
  report(page1.live && page1.label.length > 20, 'scene has a text equivalent and a live region', !page1.live ? 'no aria-live region' : 'the canvas aria-label is empty or too short');

  const mutations = await demo(page, () => new Promise(done => {
    const canvas = document.querySelector('[data-check-scene]'), bench = canvas.closest('.workbench-frame') ?? canvas.parentElement;
    const tables = [...document.querySelectorAll('table')].filter(t => !bench.contains(t)), seen = [];
    const observer = new MutationObserver(records => seen.push(...records.map(r => r.target.closest?.('table')?.id || r.target.parentElement?.closest('table')?.id || 'table')));
    for (const t of tables) observer.observe(t, { childList: true, subtree: true, characterData: true, attributes: true });
    window.factoryDemo.play(); setTimeout(() => { observer.disconnect(); done([...new Set(seen)]); }, 1500);
  }));
  report(!mutations.length, 'reference tables stay static during playback', `changed: ${list(mutations)}`);

  const jumps = await demo(page, async () => {
    const heads = [...document.querySelectorAll('.process-head')].filter(h => h.tagName === 'BUTTON'), bad = [];
    for (const head of heads) {
      head.click(); await new Promise(r => requestAnimationFrame(r));
      if (head.getAttribute('aria-current') !== 'step' || !window.factoryDemo.state.playing) bad.push(head.textContent.trim());
    }
    return { count: heads.length, bad };
  });
  report(jumps.count ? !jumps.bad.length : null, 'each phase heading jumps to its phase and the loop keeps running', jumps.count ? list(jumps.bad) : 'no phase headings');

  await demo(page, () => { window.factoryDemo.seek(0); });
  const fresh = await demo(page, () => window.factoryDemo.marks.filter(m => m.kind === 'readout').map(m => `${m.id}=${m.text}`).join(' '));
  await demo(page, () => { const d = window.factoryDemo; d.seek(Math.max(0, d.state.total - 1)); d.play(); });
  const wrapped = await page.waitForFunction(() => window.factoryDemo.state.index < window.factoryDemo.state.total - 1, null, { timeout: Math.max(5000, 3 * Math.max(...timeline.map(e => e.duration)) / speed) }).then(() => true, () => false);
  const again = wrapped ? await demo(page, () => { const d = window.factoryDemo; d.seek(0); return { readouts: d.marks.filter(m => m.kind === 'readout').map(m => `${m.id}=${m.text}`).join(' '), same: JSON.stringify(d.state.state) === JSON.stringify(d.initial) }; }) : null;
  report(wrapped && again.same && again.readouts === fresh, 'the loop starts again and each pass clears the readouts',
    !wrapped ? 'playback never passed the last event' : !again.same ? 'the state after a pass differs from the initial state' : `readouts at the start: ${fresh || 'none'}; after a pass: ${again.readouts || 'none'}`);

  await demo(page, () => window.factoryDemo.play());
  await demo(page, () => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  const h1 = await clock(page); await page.waitForTimeout(500); const h2 = await clock(page);
  await demo(page, () => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(120); const h3 = await clock(page), resumed = ((at(h3) - at(h2)) % loop + loop) % loop;
  report(at(h1) === at(h2) && resumed < 400 * speed, 'suspends while hidden and resumes without a jump', at(h1) !== at(h2) ? 'it kept running while hidden' : `it jumped ${Math.round(resumed)} ms on return`);

  const offscreen = await demo(page, () => { const c = document.querySelector('[data-check-scene]'); scrollTo(0, c.getBoundingClientRect().bottom + scrollY + 10); return c.getBoundingClientRect().bottom < 0; });
  if (offscreen) {
    await page.waitForTimeout(150); const o1 = await clock(page); await page.waitForTimeout(500); const o2 = await clock(page);
    report(at(o1) === at(o2), 'suspends while scrolled offscreen', 'it kept running offscreen');
  } else report(null, 'suspends while scrolled offscreen', 'the page is too short to scroll the scene away');
  await demo(page, () => scrollTo(0, 0));

  await demo(page, () => window.factoryDemo.pause()); const still = await shot(page); await page.waitForTimeout(300);
  report((await shot(page)).equals(still), 'a paused factory is still');
  report(await overflow(page) <= 0, 'no horizontal scroll at 1440 px', `${await overflow(page)} px too wide`);
  await layoutRules(page, 'desktop');
  await labels(page, 12, 'desktop');

  const total = (await clock(page)).snap.total, busiest = timeline.map((e, i) => [e.duration, i]).filter(([, i]) => i >= total / 3 && i <= 2 * total / 3).sort((x, y) => y[0] - x[0])[0]?.[1] ?? 0;
  await hold(page, busiest); const desktopShot = await page.locator('[data-check=bench]').screenshot({ path: resolve(output, 'desktop.png') });
  await demo(page, () => window.factoryDemo.finish()); const finalShot = await page.locator('[data-check=bench]').screenshot({ path: resolve(output, 'complete.png') });
  for (const e of desktop.errors) report(false, 'no console errors (desktop)', e);

  const phone = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  report(await overflow(phone.page) <= 0, 'no horizontal scroll at 390 px', `${await overflow(phone.page)} px too wide`);
  const stacked = await demo(phone.page, () => { const p = document.getElementById('process'), c = document.querySelector('[data-check-scene]'); return !p || !p.children.length || p.getBoundingClientRect().bottom <= c.getBoundingClientRect().top + 1; });
  report(stacked, 'phase headings stack above the scene on phones');
  await layoutRules(phone.page, 'phone');
  await labels(phone.page, 8, 'phone');
  await hold(phone.page, busiest); const phoneShot = await phone.page.locator('[data-check=bench]').screenshot({ path: resolve(output, 'phone.png') });
  for (const e of phone.errors) report(false, 'no console errors (phone)', e);

  const reduced = await open({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce' }), r = reduced.page;
  const r1 = await clock(r); await r.waitForTimeout(Math.min(8000, 1.5 * Math.max(...timeline.map(e => e.duration)) / speed)); const r2 = await clock(r);
  report(r2.snap.playing && r2.snap.index !== r1.snap.index, 'the loop keeps running under reduced motion');
  const d = timeline[busiest]?.duration ?? 0;
  await demo(r, ([i, ms]) => { const f = window.factoryDemo; f.seek(i); f.advance(ms); }, [busiest, d * .2]); const m1 = await shot(r);
  await demo(r, ms => window.factoryDemo.advance(ms), d * .5); const m2 = await shot(r);
  report(m1.equals(m2), 'reduced motion draws each event without movement', `event ${busiest} moves between 20% and 70% of its time`);

  const data = buffer => `data:image/png;base64,${buffer.toString('base64')}`;
  const sheet = await (await browser.newContext({ viewport: { width: 1480, height: 900 } })).newPage();
  await sheet.setContent(`<body style="margin:0;background:#05090f;font:13px ui-monospace,monospace;color:#9cb5d1">
    <div style="display:flex;gap:16px;padding:16px;align-items:flex-start">
    <div style="width:1060px;display:grid;gap:10px"><div>Desktop, event ${busiest} in progress</div><img style="width:100%" src="${data(desktopShot)}">
    <div>Desktop, complete</div><img style="width:100%" src="${data(finalShot)}"></div>
    <div style="width:360px;display:grid;gap:10px"><div>Phone, event ${busiest}</div><img style="width:100%" src="${data(phoneShot)}"></div></div></body>`);
  await sheet.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
  await writeFile(resolve(output, 'sheet.png'), await sheet.screenshot({ fullPage: true }));
  console.log(`sheet ${resolve(output, 'sheet.png')}`);
} catch (error) {
  if (error.message !== 'stop') { failed++; console.log(`FAIL  the check could not finish: ${error.message.split('\n')[0]}`); }
} finally {
  await browser.close();
}
console.log(`${passed + failed} checks, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
