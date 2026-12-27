import { mkdir, writeFile, access } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2), flag = name => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const parent = resolve(flag('--dir') ?? join(repo, 'examples')), kitArg = flag('--kit'), titleArg = flag('--title'), name = args[0];
if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) { console.error('Usage: vp run new <name> [--dir <folder>] [--kit <import base>] [--title <title>]\nThe name uses lowercase letters, digits and hyphens.'); process.exit(2); }
const folder = join(parent, name);
if (await access(folder).then(() => true, () => false)) { console.error(`${folder} already exists.`); process.exit(1); }
const kit = kitArg ?? relative(folder, repo).split(sep).join('/');
const title = titleArg ?? name.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
const escape = text => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const files = {
  'plan.md': `# ${title}

The handoff between build phases. Each phase reads this file, does its own part, and fills in its own section. Every later phase reads the whole file, so keep each section under about 5 KB and cite a file for each claim.

## 1. Inventory

Source:

| Part | What it does | Runs on | File |
| ---- | ------------ | ------- | ---- |

- Threads and processes, each on its own clock:
- Queues, caches and buffers, with their bounds:
- Kinds of data that move:
- Fan-out and fan-in:
- Rules that drop, repeat, reorder, block or retry:
- Example input that exercises the interesting behavior:
- What an expert would say is missing:

## 2. Mapping

| Program part | Factory object | Token | Pattern | District |
| ------------ | -------------- | ----- | ------- | -------- |

- Phases, in order, and which run in parallel:
- Scale of time and counts:

| Left out | Why |
| -------- | --- |

## 3. Model

- Exports:
- Events, with their fields:
- State:
- Routes and machines:

## 4. Layout

- Stations, desktop and phone:
- Sprites:
- What the view must draw for each kind of event:

## 5. Page

- Tables:
- Text equivalent:
- Open problems for the Check phase:

## 6. Check
`,
  'index.html': `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Factory · ${escape(title)}</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='4' fill='%23bc4d25'/%3E%3Cpath d='M8 24V14l8-5v5l8-5v15Z' fill='%23f7f5ee'/%3E%3C/svg%3E"><link rel="stylesheet" href="./style.css"></head>
<body>
<main id="factory" tabindex="0" aria-label="Interactive program factory">
  <div id="bench" class="workbench-frame"><section class="workbench" aria-labelledby="factory-title">
    <div class="bench-header"><h2 id="factory-title">${escape(title)}</h2></div>
    <div class="bench-body"><nav id="process" class="process" aria-label="Process"></nav>
    <div class="factory-floor"><canvas id="scene" role="img" aria-label="Factory diagram."></canvas></div></div>
    <p id="narration" class="sr-only" role="status" aria-live="polite">Loading the factory…</p>
  </section></div>
  <div class="workbench-frame reference"><section class="workbench" aria-labelledby="operations-title">
    <div class="bench-header"><h2 id="operations-title">Operations</h2></div>
    <div class="blueprint"><div class="table-wrap"><table><thead><tr><th scope="col">Step</th><th scope="col">Rule</th><th scope="col">Reads</th><th scope="col">Returns</th></tr></thead><tbody id="operations-body"></tbody></table></div></div>
  </section></div>
  <div class="workbench-frame reference"><section class="workbench" aria-labelledby="omitted-title">
    <div class="bench-header"><h2 id="omitted-title">Left out</h2></div>
    <div class="blueprint"><div class="table-wrap"><table class="omitted"><thead><tr><th scope="col">Part</th><th scope="col">Why</th></tr></thead><tbody id="omitted-body"></tbody></table></div></div>
  </section></div>
</main><script type="module" src="./app.mjs"></script>
</body></html>
`,
  'style.css': `@import '${kit}/kit/figure.css';\n`,
  'assets.json': `{
  "icon": "assembling-machine-2",
  "ids": ["inserter", "transport-belt", "wooden-chest", "assembling-machine-2", "steel-chest", "item-iron-plate"]
}
`,
  'model.mjs': `import { transferMs } from '${kit}/kit/transport.mjs';

export const BELT_TILES = 2.8;
const MS = transferMs(BELT_TILES);
export const EXAMPLE = [3, 5, 8];
export const STEPS = [{ key: 'work', title: 'Work' }];

export function makeTrace(input = EXAMPLE) {
  const state = { phase: 'work', stock: { input: input.length, work: 0, output: 0 }, transit: null, results: [] };
  const initial = structuredClone(state), events = [];
  const emit = (fields, change = () => {}) => {
    const before = structuredClone(state); change();
    events.push({ duration: 400, ...fields, before, after: structuredClone(state) });
  };
  const transfer = (from, to, value, receive = () => {}) => {
    const common = { kind: 'transfer', phase: state.phase, from, to, value, route: \`\${from}:\${to}\` };
    emit({ ...common, stage: 'pickup', duration: 150 }, () => { state.stock[from]--; state.transit = { value, holder: 'out' }; });
    emit({ ...common, stage: 'out', duration: MS.out }, () => { state.transit.holder = 'belt'; });
    emit({ ...common, stage: 'belt', duration: MS.belt }, () => { state.transit.holder = 'in'; });
    emit({ ...common, stage: 'in', duration: MS.in, message: \`\${value} arrives at \${to}.\` }, () => { state.stock[to]++; state.transit = null; receive(); });
    emit({ ...common, stage: 'return', duration: MS.return });
  };
  for (const value of input) {
    transfer('input', 'work', value);
    emit({ kind: 'work', phase: 'work', machine: 'work', value, duration: 700, message: \`Work doubles \${value} to \${value * 2}.\` });
    transfer('work', 'output', value * 2, () => state.results.push(value * 2));
  }
  emit({ phase: 'done', duration: 900, message: \`Complete. Output holds \${state.results.join(', ') || 'nothing'}.\` }, () => { state.phase = 'done'; });
  return { initial, events, result: state.results };
}
`,
  'layout.mjs': `import { connectLayout } from '${kit}/kit/transport.mjs';

const SPRITES = { input: 'wooden-chest', work: 'assembling-machine-2', output: 'steel-chest' };
const LABELS = { input: 'Input', work: 'Work', output: 'Output' };

export function factoryLayout(narrow = false) {
  const at = narrow ? { input: [4.5, 2.5], work: [4.5, 10.5], output: [4.5, 18.5] } : { input: [2.5, 4.5], work: [10.5, 4.5], output: [18.5, 4.5] };
  const objects = Object.entries(at).map(([id, [x, y]]) => ({
    id, x, y, size: id === 'work' ? 3 : 1, sprite: SPRITES[id], label: LABELS[id],
    labelX: narrow ? 10 : x, labelY: narrow ? y - .15 : 1.9, readoutX: narrow ? 10 : x, readoutY: narrow ? y + 1.35 : y + 1.25,
  }));
  return { width: narrow ? 14 : 21, height: narrow ? 21 : 7, objects, connections: [['input', 'work'], ['work', 'output']] };
}

export function sceneLayout(narrow = false) {
  const layout = connectLayout(factoryLayout(narrow));
  return { ...layout, beltTiles: layout.beltTiles.map(tile => ({ ...tile, sprite: 'transport-belt' })) };
}
`,
  'app.mjs': `import { makeTrace, STEPS, EXAMPLE } from './model.mjs';
import { sceneLayout } from './layout.mjs';
import { transferView } from '${kit}/kit/transport.mjs';
import { startFigure, fillTable } from '${kit}/kit/figure.mjs';

const trace = makeTrace(), list = values => \`[\${values.join(', ')}]\`;

function view({ state, event, layout, progress, beltFrame, frames }) {
  const active = event?.kind === 'work' ? event.machine : null, moving = transferView(layout.routes, event, progress);
  return { beltFrame, frames: frames(active), active, arms: moving.arms, token: moving.token && { ...moving.token, icon: 'item-iron-plate' },
    readouts: { input: state.stock.input, output: state.stock.output } };
}
const describe = snap => \`Factory, \${snap.done ? 'complete' : snap.event?.phase ?? snap.state.phase}. Input holds \${snap.state.stock.input}, Output holds \${snap.state.stock.output}.\`;
function tables() {
  fillTable('operations-body', [['Work', { text: 'n => n * 2', code: true }, list(EXAMPLE), list(trace.result)]]);
  fillTable('omitted-body', [['Nothing yet', 'Each part of the system that the figure leaves out, with the reason.']]);
}

await startFigure({ trace, layout: sceneLayout, view, describe, tables, steps: STEPS });
`,
  'model.test.mjs': `import { test, expect } from 'vite-plus/test';
import { readFileSync } from 'node:fs';
import { checkLayout } from '${kit}/patterns/rules.mjs';
import { TracePlayer } from '${kit}/kit/trace.mjs';
import { makeTrace, EXAMPLE, BELT_TILES } from './model.mjs';
import { sceneLayout } from './layout.mjs';

test('the trace returns the program result, including for empty input', () => {
  expect(makeTrace().result).toStrictEqual(EXAMPLE.map(n => n * 2));
  expect(makeTrace([]).result).toStrictEqual([]);
});

test('each event starts where the last one ended and conserves every value', () => {
  const { initial, events } = makeTrace();
  let previous = initial;
  for (const event of events) {
    expect(event.before).toStrictEqual(previous);
    const { stock, transit } = event.after;
    expect(stock.input + stock.work + stock.output + (transit ? 1 : 0)).toBe(EXAMPLE.length);
    previous = event.after;
  }
});

test('timed playback and stepping reach the same state', () => {
  const trace = makeTrace(), stepper = new TracePlayer(trace.events, trace.initial), timed = new TracePlayer(trace.events, trace.initial);
  timed.play(); timed.update(trace.events.reduce((sum, e) => sum + e.duration, 0));
  trace.events.forEach(() => stepper.step());
  expect(timed.snapshot().state).toStrictEqual(stepper.snapshot().state);
});

test('desktop and phone layouts follow the ground rules and list their sprites', () => {
  const { ids } = JSON.parse(readFileSync(new URL('./assets.json', import.meta.url)));
  for (const narrow of [false, true]) {
    const layout = sceneLayout(narrow);
    expect(checkLayout(layout)).toStrictEqual([]);
    for (const id of [...layout.objects.map(o => o.sprite), ...layout.beltTiles.map(t => t.sprite), 'inserter', 'item-iron-plate']) expect(ids).toContain(id);
  }
});

test('every belt is as long as the model says, so items keep pace with it', () => {
  for (const narrow of [false, true]) for (const { beltPath: [a, b] } of Object.values(sceneLayout(narrow).routes)) expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(BELT_TILES, 9);
});
`,
};

await mkdir(folder, { recursive: true });
for (const [file, text] of Object.entries(files)) await writeFile(join(folder, file), text);
console.log(`Made ${folder}: ${Object.keys(files).join(', ')}. Fill plan.md one phase at a time; see SKILL.md.`);
