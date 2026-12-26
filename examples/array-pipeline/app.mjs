import { makeTrace, DEFAULT_INPUT } from './model.mjs';
import { factoryLayout } from './layout.mjs';
import { transferView, connectLayout } from '../../kit/transport.mjs';
import { startFigure, fillTable } from '../../kit/figure.mjs';

const input = [...DEFAULT_INPUT], trace = makeTrace(input), list = a => `[${a.join(', ')}]`;
const layout = narrow => { const l = connectLayout(factoryLayout(narrow)); return { ...l, beltTiles: l.beltTiles.map(t => ({ ...t, sprite: 'transport-belt' })) }; };
const STEPS = [{ key: 'filter', title: 'Filter' }, { key: 'map', title: 'Map' }, { key: 'reduce', title: 'Reduce' }];

function view({ state, event, layout: l, progress, beltFrame, frames }) {
  const active = event?.kind === 'work' ? event.machine : null;
  const moving = transferView(l.routes, event, progress);
  return { beltFrame, frames: frames(active), active, arms: moving.arms, token: moving.token && { ...moving.token, icon: 'item-iron-plate' },
    readouts: { ...state.stock, filter: undefined, map: undefined, sum: state.sum } };
}
function describe(snap) {
  const { state, event } = snap;
  return `Program factory, ${snap.done ? 'complete' : event?.phase}. ${state.tested} of ${input.length} values tested, ${state.rejected.length} rejected.` +
    `${state.transit ? ` ${state.transit.value} ${state.transit.holder === 'belt' ? 'on the belt' : 'held by an inserter'}.` : ''} Accumulator ${state.sum}.`;
}
function tables() {
  const s = trace.events.at(-1).after, code = text => ({ text, code: true });
  fillTable('ops-body', [['Filter', 'n => n % 2 === 0', list(input), list(s.filtered)], ['Map', 'n => n * 3', list(s.filtered), list(s.mapped)],
    ['Reduce', '(sum, n) => sum + n, 0', list(s.mapped), String(s.sum)]].map(([step, ...cells]) => [step, ...cells.map(code)]));
}

await startFigure({
  trace, layout, view, describe, tables, steps: STEPS, speed: 2,
  jump: key => { const i = trace.events.findIndex(e => e.phase === key); return i <= 0 ? 0 : i + 1; },
  announce: (snap, t) => snap.done ? `Complete. The result is ${t.events.at(-1).after.sum}.` : snap.index ? t.events[snap.index - 1].message : 'Starting.',
  expose: {
    get result() { return trace.result; },
    get view() { const s = this.state; return transferView(this.layout.routes, s.event, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : s.progress); },
  },
});
