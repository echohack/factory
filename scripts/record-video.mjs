import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: o, positionals: [url] } = parseArgs({ allowPositionals: true, options: {
  out: { type: 'string' }, scenario: { type: 'string' }, speed: { type: 'string', default: '1' }, fps: { type: 'string', default: '30' },
  lead: { type: 'string', default: '0.5' }, hold: { type: 'string', default: '2' }, size: { type: 'string', default: '1920x1080' },
  viewport: { type: 'string', default: '1600' }
} });
if (!url) { console.error('Usage: node scripts/record-video.mjs <figure page URL> [--out file.mp4] [--scenario name]'); process.exit(1); }
let chromium;
try {
  const modulePath = process.env.PLAYWRIGHT_MODULE;
  ({ chromium } = await import(modulePath ? pathToFileURL(resolve(modulePath)).href : 'playwright'));
} catch {
  console.error('Recording needs an existing Playwright installation. Set PLAYWRIGHT_MODULE to its index.mjs.');
  process.exit(1);
}
const [width, height] = o.size.split('x').map(Number), fps = Number(o.fps), speed = Number(o.speed);
const name = new URL(url).pathname.split('/').filter(Boolean).at(-1) ?? 'figure';
const out = resolve(o.out ?? `.local/video/${name}.mp4`);
await mkdir(dirname(out), { recursive: true });

const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: Number(o.viewport), height: 1400 }, deviceScaleFactor: 2, ignoreHTTPSErrors: true, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(() => typeof window.factoryDemo?.renderAt === 'function', null, { timeout: 30000 })
    .catch(() => { throw new Error(`${url} has no window.factoryDemo.renderAt hook to record.${errors.length ? ` Page errors: ${errors.join('; ')}` : ''}`); });
  if (o.scenario) await page.evaluate(scenario => window.factoryDemo.load(scenario), o.scenario);
  await page.addStyleTag({ content: '.transport { display: none !important; } html { scrollbar-width: none; }' });
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const duration = await page.evaluate(() => window.factoryDemo.duration);
  const box = await page.locator('#bench').boundingBox();
  const background = await page.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
    return `0x${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`;
  });
  const clip = { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) };
  const frames = Math.ceil((Number(o.lead) + duration / 1000 / speed + Number(o.hold)) * fps);

  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-f', 'image2pipe', '-c:v', 'png', '-i', '-',
    '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
    '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${background},format=yuv420p`,
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '18', '-maxrate', '12M', '-bufsize', '24M', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, fail) => ffmpeg.on('close', code => code ? fail(new Error(`ffmpeg exited with ${code}`)) : ok()));
  for (let i = 0; i < frames; i++) {
    const ms = Math.min(duration, Math.max(0, (i / fps - Number(o.lead)) * 1000 * speed));
    await page.evaluate(t => window.factoryDemo.renderAt(t), ms);
    const png = await page.screenshot({ clip, type: 'png' });
    if (!ffmpeg.stdin.write(png)) await new Promise(ok => ffmpeg.stdin.once('drain', ok));
    if (i % fps === 0) process.stdout.write(`\r${Math.round(i / frames * 100)}%`);
  }
  ffmpeg.stdin.end();
  await done;
  if (errors.length) throw new Error(`Page errors while recording: ${errors.join('; ')}`);
  console.log(`\r${out}: ${(frames / fps).toFixed(1)} s at ${fps} fps, ${width}x${height}`);
} finally {
  await browser.close();
}
