import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const catalog = JSON.parse(await readFile(fileURLToPath(new URL('../assets/catalog.json', import.meta.url))));
const query = process.argv.slice(2).join(' ').toLowerCase();
const found = [...catalog.objects, ...catalog.tokens].filter(o => [o.id, o.name, o.group, ...o.roles].join(' ').toLowerCase().includes(query));
for (const o of found) {
  console.log(`${o.id.padEnd(29)} ${o.group.padEnd(11)} ${o.motion.padEnd(11)} ${o.roles.join(', ')}`);
  const facts = [o.meaning && `means ${o.meaning}`, o.footprint && `footprint ${o.footprint.join('x')}`, o.directions > 1 && `${o.directions} directions`,
    o.frames > 1 && `${o.frames} frames`, o.variants.length && `variants ${o.variants.join(', ')}`, o.notes].filter(Boolean);
  if (facts.length) console.log(`${' '.repeat(30)}${facts.join(' · ')}`);
}
console.log(`${found.length} matches. Use the ID with SpriteAtlas and list it in the figure's assets.json.`);
