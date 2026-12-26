import { test, expect } from 'vite-plus/test';
import { connectStations, connectLayout, swing, transferView, transferMs, SWING_MS, BELT_SPEED, BELT_FRAMES_PER_MS } from '../kit/transport.mjs';
import { factoryLayout } from '../examples/array-pipeline/layout.mjs';
import { makeTrace, DEFAULT_INPUT, BELT_TILES } from '../examples/array-pipeline/model.mjs';

const near = (a, b) => a.forEach((v, i) => expect(Math.abs(v - b[i]) < 1e-9).toBeTruthy());
const inBuilding = (tile, object) => Math.abs(tile.x - object.x) < (object.size ?? 1) / 2 && Math.abs(tile.y - object.y) < (object.size ?? 1) / 2;

test('both layouts put two adjacent inserters on every link and keep belts outside buildings', () => {
  for (const mobile of [false, true]) {
    const layout = connectLayout(factoryLayout(mobile));
    expect(Object.keys(layout.routes).length).toBe(6);
    const occupied = new Set();
    for (const tile of layout.beltTiles) {
      expect(layout.objects.every(object => !inBuilding(tile, object))).toBeTruthy();
      expect(occupied.has(`${tile.x}:${tile.y}`)).toBe(false);
      occupied.add(`${tile.x}:${tile.y}`);
    }
    for (const route of Object.values(layout.routes)) for (const arm of [route.out, route.into]) {
      expect(occupied.has(arm.pivot.join(':'))).toBe(false);
      expect(layout.objects.every(object => !inBuilding({ x: arm.pivot[0], y: arm.pivot[1] }, object))).toBeTruthy();
      for (const endpoint of [arm.pickup, arm.drop]) {
        const distance = Math.hypot(...endpoint.map((v, i) => v - arm.pivot[i]));
        expect(distance >= 1 && distance <= 1.25, 'Standard inserter only reaches its adjacent tile, including lane offset').toBeTruthy();
      }
    }
  }
  expect(() => connectStations({ id: 'a', x: 0, y: 0 }, { id: 'b', x: 3, y: 0 })).toThrow(/room/);
});

test('handoffs meet exactly; carried tokens follow the closed hand and return swings are empty', () => {
  const layout = connectLayout(factoryLayout()), route = layout.routes['input:filter'];
  near(swing(route.out, 0), route.out.pickup);
  near(swing(route.out, 1), route.out.drop);
  near(swing(route.out, 1, true), route.out.pickup);
  const view = (stage, progress) => transferView(layout.routes, { route: route.key, stage, value: 2 }, progress);
  near(view('out', 1).token.position, view('belt', 0).token.position);
  near(view('belt', 1).token.position, view('in', 0).token.position);
  for (const stage of ['out', 'in']) for (const progress of [0, .25, .5, .75, 1]) {
    const frame = view(stage, progress), arm = frame.arms.find(a => a.id === frame.token.heldBy);
    expect(arm.closed).toBe(true);
    expect(arm.hand).toStrictEqual(frame.token.position);
    expect(frame.arms.filter(a => a.closed).length).toBe(1);
  }
  expect(view('return', .5).token).toBe(null);
  expect(view('return', .5).arms.some(a => a.closed)).toBe(false);
});

test('an arm turns at a steady speed, carrying and returning', () => {
  const { out } = connectLayout(factoryLayout()).routes['input:filter'];
  const angle = (p, back) => { const [x, y] = swing(out, p, back); return Math.atan2(y - out.pivot[1], x - out.pivot[0]); };
  const turns = back => Array.from({ length: 10 }, (_, i) => (angle((i + 1) / 10, back) - angle(i / 10, back) + 4 * Math.PI) % (2 * Math.PI));
  for (const turn of turns(false)) expect(turn).toBeCloseTo(turns(false)[0], 9);
  for (const turn of turns(true)) expect(turn).toBeCloseTo(turns(true)[0], 9);
});

test('the empty output arm returns at its own speed, and never faster than the belt stage allows', () => {
  const { routes } = connectLayout(factoryLayout()), { out } = routes['input:filter'];
  const hand = (duration, ms) => transferView(routes, { route: 'input:filter', stage: 'belt', duration, value: 2 }, ms / duration).arms.find(a => a.id === out.id).hand;
  near(hand(1500, SWING_MS.inserter / 2), swing(out, .5, true));
  near(hand(1500, SWING_MS.inserter), out.pickup);
  near(hand(300, 150), swing(out, .5, true));
  near(hand(300, 300), out.pickup);
});

test('stage times come from the game, and an item keeps pace with the belt under it', () => {
  expect(transferMs(3.75)).toStrictEqual({ out: 595, belt: 2000, in: 595, return: 595 });
  expect(transferMs(3.75, { arm: 'fast-inserter', belt: 'fast-transport-belt' })).toStrictEqual({ out: 208, belt: 1000, in: 208, return: 208 });
  expect(BELT_FRAMES_PER_MS * 1000 / 32).toBe(BELT_SPEED['transport-belt']);
  const { events } = makeTrace(DEFAULT_INPUT), rides = events.filter(e => e.stage === 'belt');
  expect(rides.length).toBeGreaterThan(0);
  for (const narrow of [false, true]) for (const { beltPath: [a, b] } of Object.values(connectLayout(factoryLayout(narrow)).routes)) expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(BELT_TILES, 9);
  for (const ride of rides) expect(BELT_TILES / ride.duration * 1000).toBeCloseTo(BELT_SPEED['transport-belt'], 2);
});

test('stock plus the single in-flight value is conserved; recipients only gain stock at release', () => {
  for (const input of [DEFAULT_INPUT, [-2, 0, 3], [], [1, 3]]) {
    const trace = makeTrace(input);
    for (const event of trace.events) {
      const { before, after } = event;
      expect(Object.values(after.stock).reduce((a, b) => a + b, 0) + Number(!!after.transit)).toBe(input.length);
      expect(Object.values(after.stock).every(n => n >= 0)).toBeTruthy();
      if (event.kind === 'work') expect(before.stock[event.machine], 'A machine has its input before work').toBe(1);
      if (event.kind !== 'transfer') continue;
      expect(after.stock[event.to] - before.stock[event.to]).toBe(event.stage === 'in' ? 1 : 0);
      expect(before.stock[event.from] - after.stock[event.from]).toBe(event.stage === 'pickup' ? 1 : 0);
      if (event.stage === 'return') expect(after.transit).toBe(null);
    }
    expect(trace.events.at(-1).after.transit).toBe(null);
  }
});

test('a shifted port lets one machine side feed parallel belts', () => {
  const machine = { id: 'm', x: 5.5, y: 5.5, size: 3 }, upper = { id: 'u', x: 13.5, y: 4.5 }, lower = { id: 'l', x: 13.5, y: 6.5 };
  const layout = connectLayout({ objects: [machine, upper, lower], connections: [['m', 'u', { shift: -1 }], ['m', 'l', { shift: 1 }]] });
  expect(layout.routes['m:u'].out.pickup).toStrictEqual([6.5, 4.5]);
  expect(layout.routes['m:l'].out.pivot).toStrictEqual([7.5, 6.5]);
  expect(layout.routes['m:u'].tiles.every(t => t.y === 4.5) && layout.routes['m:l'].tiles.every(t => t.y === 6.5)).toBeTruthy();
  expect(() => connectLayout({ objects: [machine, upper], connections: [['m', 'u', { shift: -2 }]] })).toThrow(/stay on the source/);
});
