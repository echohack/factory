import { TracePlayer } from './trace.mjs';
import { loadSprites } from './sprites.mjs';
import { FactoryScene } from './scene.mjs';
import { processOutline } from './process.mjs';
import { BELT_FRAMES_PER_MS } from './transport.mjs';

const find = target => typeof target === 'string' ? document.getElementById(target) : target;
const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };

export function fillTable(target, rows) {
  const body = find(target);
  if (!body) return;
  body.replaceChildren(...rows.map(cells => {
    const tr = make('tr');
    cells.forEach((cell, i) => {
      const c = cell != null && typeof cell === 'object' ? cell : { text: String(cell ?? '') }, node = make(i ? 'td' : 'th', c.className);
      if (!i) node.scope = 'row';
      node.append(c.code ? make('code', '', c.text) : c.text ?? '');
      if (c.detail) node.append(make('small', '', c.detail));
      tr.append(node);
    });
    return tr;
  }));
}

const defaultPhase = snap => snap.done ? 'done' : snap.event?.phase ?? snap.state?.phase;
const defaultMessage = (snap, trace) => snap.done ? trace.events.findLast(e => e.message)?.message ?? 'Complete.'
  : trace.events.slice(0, snap.index).findLast(e => e.message)?.message ?? 'Starting.';

export async function startFigure({
  trace, layout, view, draw, steps = [], phase = defaultPhase, jump: phaseStart, describe, announce = defaultMessage,
  tables, expose = {}, speed = 1, assets = './assets/', narrowQuery = '(max-width: 560px)',
  scene: makeScene = (canvas, atlas) => new FactoryScene(canvas, atlas), observe,
  elements: { scene: sceneId = 'scene', narration: narrationId = 'narration', process: processId = 'process' } = {},
}) {
  const canvas = find(sceneId), narration = find(narrationId), processRoot = find(processId);
  const player = new TracePlayer(trace.events, trace.initial, { loop: true });
  const reducedMedia = matchMedia('(prefers-reduced-motion: reduce)'), narrowMedia = matchMedia(narrowQuery);
  const startOf = phaseStart ?? (key => trace.events.findIndex(e => e.phase === key));
  let scene = null, visible = true, lastTime = null, lastIndex = -1, clock = 0, recording = false, cached = null;
  const current = () => {
    if (cached?.narrow !== narrowMedia.matches) cached = { narrow: narrowMedia.matches, layout: layout(narrowMedia.matches) };
    return cached.layout;
  };
  const seek = index => { player.seek(Math.max(0, Math.min(trace.events.length, index))); lastTime = null; render(); };
  const jump = key => { const index = startOf(key, trace); seek(index < 0 ? trace.events.length : index); player.play(); lastTime = null; };
  const outline = processRoot && steps.length ? processOutline(processRoot, steps, { onJump: jump }) : null;

  function render() {
    if (!scene) return;
    const snap = player.snapshot(), reduced = reducedMedia.matches, l = current();
    const info = { snap, state: snap.state, event: snap.event, layout: l, reduced, narrow: narrowMedia.matches,
      progress: reduced ? 0 : snap.progress, clock, beltFrame: clock * BELT_FRAMES_PER_MS,
      frames: ids => Object.fromEntries([].concat(ids ?? []).filter(Boolean).map(id => [id, clock / 55])) };
    if (draw) draw(scene, info); else scene.render(l, view(info));
    if (outline) {
      const lit = phase(snap, trace);
      if (lit && typeof lit === 'object' && !Array.isArray(lit)) outline.set(lit.active, { done: lit.done }); else if (lit != null) outline.set(lit);
    }
    if (narration && snap.index !== lastIndex) { narration.textContent = announce(snap, trace); lastIndex = snap.index; }
    if (describe) canvas.setAttribute('aria-label', describe(snap, info));
  }
  function reset() { player.reset(); clock = 0; lastIndex = -1; player.play(); lastTime = null; render(); }
  function frame(now) {
    if (scene && visible && !document.hidden && player.playing && !recording) {
      const dt = lastTime == null ? 0 : Math.min(now - lastTime, 100) * speed;
      player.update(dt); clock = reducedMedia.matches ? 0 : clock + dt; render();
    }
    lastTime = visible && !document.hidden ? now : null;
    requestAnimationFrame(frame);
  }

  narrowMedia.addEventListener('change', render);
  reducedMedia.addEventListener('change', render);
  document.addEventListener('visibilitychange', () => { lastTime = null; });
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; lastTime = null; }, { threshold: 0 }).observe(canvas);
  new ResizeObserver(() => render()).observe(find(observe) ?? canvas);
  tables?.();

  const demo = {
    speed, steps,
    get state() { return player.snapshot(); },
    get initial() { return structuredClone(trace.initial); },
    get layout() { return current(); },
    get marks() { return scene?.marks ?? []; },
    get frame() { return scene?.frame ?? null; },
    get timeline() { return trace.events.map(e => ({ phase: e.phase, duration: e.duration })); },
    seek, jump, render, reset,
    play() { player.play(); lastTime = null; },
    pause() { player.pause(); render(); },
    step() { player.step(); render(); },
    finish() { seek(trace.events.length); },
    advance(ms) { player.play(); player.update(ms); player.pause(); lastTime = null; render(); },
    frameAt(ms) { recording = true; player.reset(); player.play(); player.update(ms); clock = reducedMedia.matches ? 0 : ms; render(); return player.snapshot().index; },
  };
  Object.defineProperties(demo, Object.getOwnPropertyDescriptors(expose));
  try {
    scene = makeScene(canvas, await loadSprites(assets));
    player.play(); render(); requestAnimationFrame(frame);
    window.factoryDemo = demo;
  } catch (error) {
    window.factoryError = error.message;
    if (narration) { narration.textContent = error.message; narration.classList.remove('sr-only'); }
    console.error(error);
  }
  return { player, render, seek, jump, reset, demo, get scene() { return scene; }, get layout() { return current(); } };
}
