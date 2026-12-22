import { test, expect, vi, onTestFinished } from 'vite-plus/test';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSprites, PACKED_ART } from '../kit/sprites.mjs';
import { shareFigure, shareName } from '../scripts/share.mjs';
import { pageAssets } from '../scripts/vite-plugin-factory.mjs';

const examples = fileURLToPath(new URL('../examples', import.meta.url));
const packed = html => JSON.parse(new RegExp(`<script type="application/json" id="${PACKED_ART}">(.*?)</script>`, 's').exec(html)[1]);

async function standInArt(files) {
  const assets = await mkdtemp(join(tmpdir(), 'factory-share-'));
  onTestFinished(() => rm(assets, { recursive: true, force: true }));
  for (const file of files) await writeFile(join(assets, file), `art of ${file}`);
  return assets;
}

function browser(element) {
  const fetched = [];
  vi.stubGlobal('document', { getElementById: id => id === PACKED_ART ? element : null });
  vi.stubGlobal('location', { href: 'file:///figures/shared.html' });
  vi.stubGlobal('Image', class { decode() { return Promise.resolve(); } });
  vi.stubGlobal('fetch', async url => { fetched.push(String(url)); return { ok: true, json: async () => ({ sprites: { chest: { kind: 'icon', file: 'chest.png' } } }) }; });
  onTestFinished(() => vi.unstubAllGlobals());
  return fetched;
}

test('a shared figure is one page that holds its script, its styles and only the art it draws', async () => {
  for (const name of ['array-pipeline', 'obs-pipeline', 'patterns']) {
    const page = await pageAssets(name), assets = await standInArt(page.files);
    const html = await shareFigure({ root: examples, name, manifest: page.manifest, assets });
    expect(html.match(/<script type="module">/g)).toHaveLength(1);
    expect(html).not.toMatch(/<script\b[^>]*\bsrc=/);
    expect(html).not.toMatch(/<link\b[^>]*rel="(?:stylesheet|modulepreload)"/);
    expect(html).not.toMatch(/url\(\s*['"]?(?!data:|#)/);
    expect(html).toMatch(/<style>/);
    const art = packed(html);
    expect(art.manifest).toStrictEqual(page.manifest);
    expect(Object.keys(art.files)).toStrictEqual(page.files);
    for (const file of page.files) expect(art.files[file]).toBe(`data:image/png;base64,${Buffer.from(`art of ${file}`).toString('base64')}`);
    expect(html.indexOf(`id="${PACKED_ART}"`)).toBeGreaterThan(html.indexOf('<main'));
  }
});

async function packPage(body, css) {
  const root = await mkdtemp(join(tmpdir(), 'factory-share-page-'));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'remote'));
  await writeFile(join(root, 'remote', 'style.css'), css);
  await writeFile(join(root, 'remote', 'app.mjs'), `${css && 'import "./style.css";\n'}document.title = "remote";\n`);
  await writeFile(join(root, 'remote', 'index.html'), `<!doctype html><html><head><title>Factory · Remote</title></head><body>${body}<script type="module" src="./app.mjs"></script></body></html>`);
  return shareFigure({ root, name: 'remote', manifest: { sprites: {}, files: {} }, assets: root });
}

test('a shared figure refuses a page that would still load a file, however the page names it', async () => {
  const url = 'https://example.com/figure.png';
  const pages = [`<img src="${url}">`, `<img src='${url}'>`, `<img src=${url}>`, `<img srcset="${url} 2x">`, `<video poster="${url}"></video>`,
    `<svg><image href="${url}"/></svg>`, `<svg><use xlink:href="${url}#part"/></svg>`, `<p style="background: url(${url})"></p>`, `<style>p { background: url('${url}') }</style>`];
  const styles = [`p { background: url(${url}) }`, `@import "${url}"; p { color: red }`, `@import url(${url}); p { color: red }`];
  for (const [body, css] of [...pages.map(body => [body, '']), ...styles.map(css => ['', css])])
    await expect(packPage(body, css), body || css).rejects.toThrow(/still loads files from outside the page: https:\/\/example\.com\/figure\.png/);
});

test('a shared figure may link to a site, point into its own page and hold its images', async () => {
  const html = await packPage('<a href="https://example.com/">site</a><svg><use href="#part"/></svg><img src="data:image/png;base64,AAAA">', 'p { background: url( "data:image/png;base64,AAAA") }');
  expect(html).toContain('<a href="https://example.com/">site</a>');
});

test('the shared file is named after the title, or after the folder when the title has no letters', () => {
  expect(shareName('filter, map, reduce', 'array-pipeline')).toBe('filter-map-reduce.html');
  expect(shareName('OBS streaming pipeline', 'obs-pipeline')).toBe('obs-streaming-pipeline.html');
  expect(shareName('→', 'arrows')).toBe('arrows.html');
});

test('loadSprites takes the manifest and the images from the page when the page holds them', async () => {
  const manifest = { sprites: { chest: { kind: 'icon', file: 'chest.png' }, plate: { kind: 'icon', file: 'plate.png' } } };
  const files = { 'chest.png': 'data:image/png;base64,Y2hlc3Q=', 'plate.png': 'data:image/png;base64,cGxhdGU=' };
  const fetched = browser({ textContent: JSON.stringify({ manifest, files }) });
  const atlas = await loadSprites('./assets/', { ids: ['plate'] });
  expect(fetched).toStrictEqual([]);
  expect(atlas.manifest).toStrictEqual(manifest);
  expect([...atlas.images].map(([file, image]) => [file, image.src])).toStrictEqual([['plate.png', files['plate.png']]]);
});

test('loadSprites fetches the manifest and the images when the page holds no art', async () => {
  const fetched = browser(null);
  const atlas = await loadSprites('./assets/');
  expect(fetched).toStrictEqual(['file:///figures/assets/manifest.json']);
  expect(atlas.images.get('chest.png').src).toBe('file:///figures/assets/chest.png');
});
