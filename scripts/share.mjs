import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { build } from 'vite-plus';
import { PACKED_ART } from '../kit/sprites.mjs';

const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const closed = (text, tag) => text.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`);
const loads = /<(?:script|link|img|iframe|source|video|audio|embed|object)\b[^>]*\b(?:src|href|data)="(?!data:|#)([^"]*)"/gi;
const remote = /url\(\s*['"]?(?!data:|#)([^'")]+)/gi;

export function shareName(title, name) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || name}.html`;
}

function swap(html, pattern, replacement, what) {
  const found = html.match(new RegExp(pattern.source, 'gi')) ?? [];
  if (found.length !== 1) throw new Error(`Expected one ${what} in the built page, found ${found.length}.`);
  return html.replace(new RegExp(pattern.source, 'i'), () => replacement);
}

export async function shareFigure({ root, name, manifest, assets }) {
  const result = await build({
    configFile: false, root, base: './', appType: 'mpa', publicDir: false, envDir: false, logLevel: 'error',
    build: {
      write: false, modulePreload: false, cssCodeSplit: false, reportCompressedSize: false, assetsInlineLimit: () => true,
      rollupOptions: { input: join(root, name, 'index.html') },
    },
  });
  const { output } = [result].flat()[0];
  const page = output.find(file => file.type === 'asset' && file.fileName.endsWith('.html'));
  const chunks = output.filter(file => file.type === 'chunk');
  const sheets = output.filter(file => file.type === 'asset' && file.fileName.endsWith('.css'));
  const loose = output.filter(file => file !== page && !chunks.includes(file) && !sheets.includes(file));
  if (!page) throw new Error(`${name} did not build a page.`);
  if (chunks.length !== 1) throw new Error(`${name} built ${chunks.length} scripts, and a shared figure holds one.`);
  if (loose.length) throw new Error(`${name} uses files that do not fit in one page: ${loose.map(file => file.fileName).join(', ')}`);

  const parts = new Map();
  const hold = content => { const mark = `<factory-part-${parts.size}>`; parts.set(mark, content); return mark; };
  let html = String(page.source);
  for (const sheet of sheets) {
    const link = new RegExp(`<link\\b[^>]*\\bhref="[^"]*${escaped(basename(sheet.fileName))}"[^>]*>`);
    html = swap(html, link, hold(`<style>${closed(String(sheet.source), 'style')}</style>`), 'stylesheet link');
  }
  const script = new RegExp(`<script\\b[^>]*\\bsrc="[^"]*${escaped(basename(chunks[0].fileName))}"[^>]*>\\s*</script>`);
  html = swap(html, script, hold(`<script type="module">${closed(chunks[0].code, 'script')}</script>`), 'module script');

  const outside = [...html.matchAll(loads), ...sheets.flatMap(sheet => [...String(sheet.source).matchAll(remote)])].map(match => match[1]);
  if (outside.length) throw new Error(`${name} still loads files from outside the page: ${[...new Set(outside)].join(', ')}`);

  const files = {};
  for (const file of Object.keys(manifest.files)) files[file] = `data:image/png;base64,${(await readFile(join(assets, file))).toString('base64')}`;
  const art = JSON.stringify({ manifest, files }).replace(/</g, '\\u003c');
  html = swap(html, /<\/body>/, `${hold(`<script type="application/json" id="${PACKED_ART}">${art}</script>`)}\n</body>`, 'closing body tag');
  for (const [mark, content] of parts) html = html.replace(mark, () => content);
  return html;
}
