import { test, expect } from 'vite-plus/test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { labelProblems, sample, position, figureName } from '../scripts/figure-checks.mjs';
import { checkLayout } from '../patterns/rules.mjs';
import { FactoryScene } from '../kit/scene.mjs';

const script = fileURLToPath(new URL('../scripts/new-figure.mjs', import.meta.url));
const box = (kind, text, x, y, w = 40, h = 14) => ({ kind, text, x, y, w, h });

test('label problems find overlaps, cut-off labels and labels across an area edge', () => {
  const frame = { width: 400, height: 200, tile: 20 };
  expect(labelProblems([box('label', 'A', 10, 10), box('readout', '3', 100, 10)], frame)).toStrictEqual([]);
  expect(labelProblems([box('label', 'A', 10, 10), box('readout', '3', 30, 15)], frame)).toStrictEqual(['label "A" overlaps readout "3"']);
  expect(labelProblems([box('label', 'A', 10, 10), box('readout', '3', 49, 10)], frame)).toStrictEqual([]);
  expect(labelProblems([box('note', 'N', 380, 10)], frame)).toStrictEqual(['note "N" is cut off at the floor edge']);
  const areas = [{ label: 'Worker', x: 5, y: 0, width: 10, height: 10 }];
  expect(labelProblems([box('label', 'A', 90, 50)], frame, areas)).toStrictEqual(['label "A" crosses the edge of area "Worker"']);
  expect(labelProblems([box('label', 'A', 120, 50), box('area', 'WORKER', 92, 0)], frame, areas)).toStrictEqual([]);
});

test('sampling, loop position and figure names', () => {
  expect(sample(3, 5)).toStrictEqual([0, 1, 2]);
  expect(sample(101, 5)).toStrictEqual([0, 25, 50, 75, 100]);
  const timeline = [{ duration: 100 }, { duration: 200 }, { duration: 300 }];
  expect(position(timeline, { index: 2, progress: .5 })).toBe(450);
  expect(position(timeline, { index: 3, progress: 1 })).toBe(600);
  expect(figureName('https://factory.localhost:1355/array-pipeline/')).toBe('array-pipeline');
  expect(figureName('https://factory.localhost:1355/#obs-pipeline')).toBe('obs-pipeline');
});

test('the scaffold writes a working figure whose layouts pass the ground rules', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'factory-new-'));
  try {
    execFileSync(process.execPath, [script, 'tiny-figure', '--dir', dir, '--title', 'Tiny <figure>'], { stdio: 'pipe' });
    const folder = join(dir, 'tiny-figure');
    expect(readdirSync(folder).sort()).toStrictEqual(['app.mjs', 'assets.json', 'index.html', 'layout.mjs', 'model.mjs', 'model.test.mjs', 'plan.md', 'style.css']);
    expect(readFileSync(join(folder, 'index.html'), 'utf8')).toContain('<title>Factory · Tiny &lt;figure&gt;</title>');
    expect(readFileSync(join(folder, 'style.css'), 'utf8')).toMatch(/^@import '.*\/kit\/figure\.css';/);
    const { sceneLayout } = await import(pathToFileURL(join(folder, 'layout.mjs')).href);
    const { makeTrace, EXAMPLE } = await import(pathToFileURL(join(folder, 'model.mjs')).href);
    for (const narrow of [false, true]) expect(checkLayout(sceneLayout(narrow))).toStrictEqual([]);
    expect(makeTrace().result).toStrictEqual(EXAMPLE.map(n => n * 2));
    expect(spawnSync(process.execPath, [script, 'tiny-figure', '--dir', dir]).status).toBe(1);
    expect(spawnSync(process.execPath, [script, 'Bad Name', '--dir', dir]).status).toBe(2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('stations and page headers carry no description', async () => {
  const root = fileURLToPath(new URL('..', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'factory-new-'));
  try {
    execFileSync(process.execPath, [script, 'named', '--dir', dir], { stdio: 'pipe' });
    for (const folder of [join(root, 'examples/array-pipeline'), join(root, 'examples/obs-pipeline'), join(dir, 'named')]) {
      const { factoryLayout } = await import(pathToFileURL(join(folder, 'layout.mjs')).href);
      for (const narrow of [false, true]) for (const object of factoryLayout(narrow).objects) expect(object).not.toHaveProperty('caption');
      expect(readFileSync(join(folder, 'index.html'), 'utf8')).not.toMatch(/class="bench-header">(?:(?!<\/div>).)*<p\b/s);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a station is drawn with its name and no status dot', () => {
  const calls = [], ctx = new Proxy({}, {
    get: (own, key) => own[key] ?? ((...args) => { calls.push([key, ...args]); return { width: String(args[0]).length * 7 }; })
  });
  const canvas = { style: {}, clientWidth: 400, getContext: () => ctx }, atlas = { draw() {}, drawInserter() {} };
  globalThis.devicePixelRatio ??= 1;
  const scene = new FactoryScene(canvas, atlas);
  scene.render({ width: 10, height: 10, objects: [{ id: 'plan', sprite: 'lab', x: 5, y: 5, label: 'Plan' }] }, { active: 'plan' });
  expect(calls.filter(([name]) => name === 'fillText')).toStrictEqual([['fillText', 'PLAN', 200, 112]]);
  expect(calls.map(([name]) => name)).not.toContain('arc');
  expect(scene.marks).toStrictEqual([{ kind: 'label', id: 'plan', text: 'Plan', x: 186, y: 102, w: 28, h: 14 }]);
});

test('a scaffold for another package imports the skill by name', () => {
  const dir = mkdtempSync(join(tmpdir(), 'factory-new-'));
  try {
    execFileSync(process.execPath, [script, 'outside', '--dir', dir, '--kit', 'factory-skill'], { stdio: 'pipe' });
    const app = readFileSync(join(dir, 'outside', 'app.mjs'), 'utf8'), style = readFileSync(join(dir, 'outside', 'style.css'), 'utf8');
    expect(app).toContain("from 'factory-skill/kit/figure.mjs'");
    expect(style).toBe("@import 'factory-skill/kit/figure.css';\n");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
