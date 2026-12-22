import { test, expect } from 'vite-plus/test';
import { readFile } from 'node:fs/promises';
import { pageAssets, figureList, sharedPage } from '../scripts/vite-plugin-factory.mjs';
import { spriteFiles } from '../kit/sprites.mjs';

const read = path => readFile(new URL(path, import.meta.url)).then(JSON.parse);

test('each page gets only the sprites its assets.json names, with every file they draw from', async () => {
  const library = await read('../assets/manifest.json');
  for (const name of ['array-pipeline', 'obs-pipeline', 'patterns']) {
    const { ids } = await read(`../examples/${name}/assets.json`);
    const page = await pageAssets(name);
    expect(Object.keys(page.manifest.sprites)).toStrictEqual(ids);
    const files = [...new Set(ids.flatMap(id => spriteFiles(library.sprites[id])))];
    expect(page.files).toStrictEqual(files);
    expect(Object.keys(page.manifest.files)).toStrictEqual(files);
    expect(page.catalog).toBe(false);
  }
});

test('the catalog page gets the whole library and its catalog, and is too large to share', async () => {
  const library = await read('../assets/manifest.json'), page = await pageAssets('catalog');
  expect(Object.keys(page.manifest.sprites)).toStrictEqual(Object.keys(library.sprites));
  expect(page.files.length).toBe(Object.keys(library.files).length);
  expect(page.catalog).toBe(true);
  expect((await sharedPage('catalog')).status).toBe(409);
});

test('the sidebar lists every page by its title, with the library apart, only library icons, and no share for the catalog', async () => {
  const library = await read('../assets/manifest.json'), figures = await figureList();
  expect(figures.map(figure => [figure.name, figure.title, figure.library, figure.share])).toStrictEqual([
    ['array-pipeline', 'filter, map, reduce', false, true],
    ['catalog', 'Object library', true, false],
    ['obs-pipeline', 'OBS streaming pipeline', false, true],
    ['patterns', 'Factory patterns', true, true],
  ]);
  const icons = Object.values(library.sprites).filter(sprite => sprite.kind === 'icon').map(sprite => sprite.file);
  for (const figure of figures) if (figure.icon !== null) expect(icons).toContain(figure.icon);
});
