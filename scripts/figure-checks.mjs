const overlap = (a, b) => [Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)];
const name = mark => `${mark.kind} "${mark.text}"`;

export function labelProblems(marks, frame, areas = [], slack = 2) {
  const problems = [];
  marks.forEach((a, i) => marks.slice(i + 1).forEach(b => {
    const [x, y] = overlap(a, b);
    if (x > slack && y > slack) problems.push(`${name(a)} overlaps ${name(b)}`);
  }));
  if (frame) for (const m of marks) {
    if (m.x < -slack || m.y < -slack || m.x + m.w > frame.width + slack || m.y + m.h > frame.height + slack) problems.push(`${name(m)} is cut off at the floor edge`);
  }
  if (frame) for (const area of areas) {
    const box = { x: area.x * frame.tile, y: area.y * frame.tile, w: area.width * frame.tile, h: area.height * frame.tile };
    for (const m of marks.filter(m => m.kind !== 'area')) {
      const [x, y] = overlap(m, box), inside = m.x >= box.x - slack && m.y >= box.y - slack && m.x + m.w <= box.x + box.w + slack && m.y + m.h <= box.y + box.h + slack;
      if (x > slack && y > slack && !inside) problems.push(`${name(m)} crosses the edge of area "${area.label ?? ''}"`);
    }
  }
  return problems;
}

export function sample(total, count) {
  if (total <= count) return Array.from({ length: total }, (_, i) => i);
  return [...new Set(Array.from({ length: count }, (_, i) => Math.round(i * (total - 1) / (count - 1))))];
}

export function position(timeline, snap) {
  return timeline.slice(0, snap.index).reduce((sum, e) => sum + e.duration, 0) + (timeline[snap.index]?.duration ?? 0) * snap.progress;
}

export function figureName(url) {
  const { pathname, hash } = new URL(url);
  return hash.slice(1) || pathname.split('/').filter(Boolean).at(-1) || 'figure';
}
