// Small hand-written SVG charts. Colours: blue = ours (MHR), grey = baselines; per colour scheme (theme.js).
import { pal } from './theme.js';

const NS = 'http://www.w3.org/2000/svg';

export function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

// redraws (theme or width change) skip the entrance animations
let animate = true;
export const setAnimate = (on) => { animate = on; };

function svg(container, w, h) {
  container.innerHTML = '';
  const s = el('svg', { viewBox: `0 0 ${w} ${h}`, class: animate ? 'chart' : 'chart static', role: 'img' });
  container.appendChild(s);
  return s;
}

let tipEl;
export function tip(html, e) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; document.body.appendChild(tipEl); }
  if (!html) { tipEl.classList.remove('show'); return; }
  tipEl.innerHTML = html;
  tipEl.classList.add('show');
  const x = Math.min(window.innerWidth - tipEl.offsetWidth - 12, e.clientX + 14);
  tipEl.style.left = `${x}px`;
  tipEl.style.top = `${e.clientY + 16}px`;
}

const fmt = (v) => v.toFixed(1);

// Horizontal bars: rows = [[label, value, isOurs]]
export function hbars(container, rows, { max = 100, w = 560, rowH = 34, labelW = 128, unit = '' } = {}) {
  const h = rows.length * rowH + 22;
  const s = svg(container, w, h);
  const C = pal(container).charts;
  const x0 = labelW, x1 = w - 56;
  const sx = (v) => x0 + (x1 - x0) * v / max;
  const grid = el('g', { class: 'grid' }, s);
  for (let v = 0; v <= max; v += max / 4) {
    el('line', { x1: sx(v), x2: sx(v), y1: 0, y2: h - 20 }, grid);
    el('text', { x: sx(v), y: h - 4, 'text-anchor': 'middle', class: 'tick' }, s).textContent = v;
  }
  rows.forEach(([label, v, ours], i) => {
    const y = i * rowH + 6;
    el('text', { x: x0 - 12, y: y + rowH / 2 + 1, 'text-anchor': 'end', class: ours ? 'lbl' : '', 'dominant-baseline': 'middle' }, s).textContent = label;
    const r = el('rect', { x: x0, y: y + 5, width: Math.max(2, sx(v) - x0), height: rowH - 14, rx: 4, fill: ours ? C.ours : C.base, class: 'bar-grow' }, s);
    r.style.animationDelay = `${i * 60}ms`;
    if (ours) r.setAttribute('filter', C.glow);
    el('text', { x: sx(v) + 8, y: y + rowH / 2 + 1, class: `val ${ours ? 'ours' : ''}`, 'dominant-baseline': 'middle' }, s).textContent = fmt(v) + unit;
  });
  return s;
}

// Dumbbells: baseline dot -> ours dot with the gain, rows = [{label, sub, base, ours}]
export function dumbbells(container, rows, { min = 0, max = 100, w = 760, rowH = 46, labelW = 190, baseName = 'DeepGaitV2', oursName = 'MHRGait++', highlight = [] } = {}) {
  const h = rows.length * rowH + 44;
  const s = svg(container, w, h);
  const C = pal(container).charts;
  const x0 = labelW, x1 = w - 70;
  const sx = (v) => x0 + (x1 - x0) * (v - min) / (max - min);
  const grid = el('g', { class: 'grid' }, s);
  for (let v = min; v <= max; v += 10) {
    el('line', { x1: sx(v), x2: sx(v), y1: 22, y2: h - 18 }, grid);
    el('text', { x: sx(v), y: h - 2, 'text-anchor': 'middle', class: 'tick' }, s).textContent = v;
  }
  const lg = el('g', {}, s);
  el('circle', { cx: x0 + 6, cy: 8, r: 5, fill: C.baseHi }, lg);
  el('text', { x: x0 + 16, y: 12, class: 'note' }, lg).textContent = baseName;
  el('circle', { cx: x0 + 116, cy: 8, r: 5, fill: C.ours }, lg);
  el('text', { x: x0 + 126, y: 12, class: 'note' }, lg).textContent = oursName;
  rows.forEach((r, i) => {
    const y = 30 + i * rowH + rowH / 2;
    const hi = highlight.includes(i);
    el('text', { x: x0 - 14, y: y - (r.sub ? 4 : -4), 'text-anchor': 'end', class: 'lbl' }, s).textContent = r.label;
    if (r.sub) el('text', { x: x0 - 14, y: y + 12, 'text-anchor': 'end', class: 'note' }, s).textContent = r.sub;
    const line = el('line', { x1: sx(r.base), x2: sx(r.ours), y1: y, y2: y, stroke: hi ? C.ours : C.link, 'stroke-width': hi ? 4 : 3, 'stroke-linecap': 'round', class: 'bar-grow' }, s);
    line.style.animationDelay = `${i * 70}ms`;
    const b = el('circle', { cx: sx(r.base), cy: y, r: 6, fill: C.baseHi }, s);
    const o = el('circle', { cx: sx(r.ours), cy: y, r: hi ? 8 : 7, fill: C.ours, stroke: C.ring, 'stroke-width': hi ? 2 : 0 }, s);
    if (hi) o.setAttribute('filter', C.glowHi);
    el('text', { x: sx(r.base) - 10, y: y + 4, 'text-anchor': 'end', class: 'tick' }, s).textContent = fmt(r.base);
    el('text', { x: sx(r.ours) + 12, y: y + 4, class: 'val ours' }, s).textContent = fmt(r.ours);
    el('text', { x: w - 4, y: y + 4, 'text-anchor': 'end', class: `gain ${hi ? 'hi' : ''}` }, s).textContent = `+${fmt(r.ours - r.base)}`;
    [b, o].forEach((c) => c.addEventListener('mousemove', (e) => tip(`<b>${r.label}</b><span>${baseName} ${fmt(r.base)} → ${oursName} ${fmt(r.ours)}</span>`, e)));
    [b, o].forEach((c) => c.addEventListener('mouseleave', () => tip(null)));
  });
  return s;
}

// Accuracy vs. GFLOPs, log x, bubble area ~ params
export function bubbles(container, rows, families, { w = 900, h = 460 } = {}) {
  const s = svg(container, w, h);
  const P = pal(container), C = P.charts;
  const fc = (fam) => P.families[fam];
  const m = { l: 56, r: 24, t: 20, b: 46 };
  const lx0 = Math.log10(0.15), lx1 = Math.log10(1500);
  const sx = (v) => m.l + (w - m.l - m.r) * (Math.log10(v) - lx0) / (lx1 - lx0);
  const sy = (v) => h - m.b - (h - m.t - m.b) * v / 100;
  const grid = el('g', { class: 'grid' }, s);
  [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].forEach((v) => {
    el('line', { x1: sx(v), x2: sx(v), y1: m.t, y2: h - m.b }, grid);
    el('text', { x: sx(v), y: h - m.b + 18, 'text-anchor': 'middle', class: 'tick' }, s).textContent = v;
  });
  for (let v = 0; v <= 100; v += 20) {
    el('line', { x1: m.l, x2: w - m.r, y1: sy(v), y2: sy(v) }, grid);
    el('text', { x: m.l - 10, y: sy(v) + 4, 'text-anchor': 'end', class: 'tick' }, s).textContent = v;
  }
  el('text', { x: (w + m.l) / 2, y: h - 6, 'text-anchor': 'middle', class: 'note' }, s).textContent = 'Recognition GFLOPs, 30-frame clip (log scale)';
  const yl = el('text', { x: 14, y: (h - m.b + m.t) / 2, 'text-anchor': 'middle', class: 'note', transform: `rotate(-90 14 ${(h - m.b + m.t) / 2})` }, s);
  yl.textContent = 'CCPG mean Rank-1 (%)';
  const sorted = [...rows].sort((a, b) => b[2] - a[2]);
  // label placement: [dx, dy, anchor] relative to the bubble edge (r is added in the direction of dx/dy)
  const LABELS = {
    'MHRGait': [1, 0, 'start'], 'MHRGait++': [0, -1, 'middle'], 'DeepGaitV2': [-1, 0, 'end'],
    'GaitMax': [0, -1, 'middle'], 'BigGait': [0, 1, 'middle'], 'SkeletonGait': [0, 1, 'middle'],
    'GPGait++': [1, 0, 'start'], 'GaitBase': [-1, 0, 'end'],
  };
  sorted.forEach(([name, fam, params, gf, acc], i) => {
    const ours = fam === 'mhr';
    const r = 4 + Math.sqrt(params) * 3.1;
    const c = el('circle', { cx: sx(gf), cy: sy(acc), r, fill: fc(fam), 'fill-opacity': ours ? 0.95 : 0.55, stroke: ours ? C.bubbleRing : fc(fam), 'stroke-width': ours ? 2 : 1, class: 'bar-up' }, s);
    c.style.animationDelay = `${i * 40}ms`;
    if (ours) c.setAttribute('filter', C.glowBubble);
    c.addEventListener('mousemove', (e) => tip(`<b>${name}</b><span>${families[fam]} · ${acc.toFixed(1)}% · ${gf} GFLOPs · ${params}M params</span>`, e));
    c.addEventListener('mouseleave', () => tip(null));
    if (LABELS[name]) {
      const [dx, dy, anchor] = LABELS[name];
      const t = el('text', {
        x: sx(gf) + dx * (r + 7), y: sy(acc) + (dy < 0 ? -r - 8 : dy > 0 ? r + 16 : 4),
        'text-anchor': anchor, class: `${ours ? 'lbl' : 'note'} halo`,
      }, s);
      t.textContent = name;
      if (ours) t.setAttribute('fill', C.oursLabel);
    }
  });
  const lg = el('g', {}, s);
  const cols = w < 600 ? 2 : 3;
  Object.entries(families).forEach(([k, n], i) => {
    const x = m.l + 12 + (i % cols) * 132, y = m.t + 14 + Math.floor(i / cols) * 20;
    el('circle', { cx: x, cy: y - 4, r: 5, fill: fc(k), 'fill-opacity': k === 'mhr' ? 1 : 0.6 }, lg);
    el('text', { x: x + 11, y, class: 'note' }, lg).textContent = n;
  });
  return s;
}

// Alpha sweep: two curves over alpha in [0, 1] and a marker at the current alpha
export function alphaChart(container, d, idx, { w = 560, h = 230 } = {}) {
  const s = svg(container, w, h);
  const C = pal(container).charts;
  const m = { l: 40, r: 16, t: 14, b: 34 };
  const sx = (v) => m.l + (w - m.l - m.r) * v;
  const sy = (v) => h - m.b - (h - m.t - m.b) * (v - 60) / 35;
  const grid = el('g', { class: 'grid' }, s);
  [60, 70, 80, 90].forEach((v) => {
    el('line', { x1: m.l, x2: w - m.r, y1: sy(v), y2: sy(v) }, grid);
    el('text', { x: m.l - 8, y: sy(v) + 4, 'text-anchor': 'end', class: 'tick' }, s).textContent = v;
  });
  [0, 0.25, 0.5, 0.75, 1].forEach((v) => el('text', { x: sx(v), y: h - 14, 'text-anchor': 'middle', class: 'tick' }, s).textContent = v);
  const ax = el('text', { x: (w + m.l) / 2, y: h - 1, 'text-anchor': 'middle', class: 'note' }, s);
  el('tspan', { class: 'm' }, ax).textContent = 'α';
  el('tspan', {}, ax).textContent = ', weight of the MHR pose distance';
  const eq = d.a[2];
  el('line', { x1: sx(eq), x2: sx(eq), y1: m.t, y2: h - m.b, stroke: C.eq, 'stroke-dasharray': '3 4' }, s);
  el('text', { x: sx(eq) + 5, y: m.t + 10, class: 'note' }, s).textContent = 'equal-part';
  const series = [['ccpg', C.series[0], 'CCPG'], ['sustech', C.series[1], 'SUSTech1K']];
  series.forEach(([k, c, n], j) => {
    const pts = d.a.map((a, i) => `${sx(a)},${sy(d[k][i])}`).join(' ');
    el('polyline', { points: pts, fill: 'none', stroke: c, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, s);
    d.a.forEach((a, i) => el('circle', { cx: sx(a), cy: sy(d[k][i]), r: i === idx ? 6 : 3, fill: i === idx ? c : C.hollow, stroke: c, 'stroke-width': 2 }, s));
    el('text', { x: w - m.r, y: m.t + 10 + j * 16, 'text-anchor': 'end', class: 'note', style: `fill:${c};font-weight:600` }, s).textContent = n;
  });
  el('line', { x1: sx(d.a[idx]), x2: sx(d.a[idx]), y1: m.t, y2: h - m.b, stroke: C.marker, 'stroke-opacity': C.markerOpacity }, s);
  return s;
}

// Small paired bars for ablations: rows = [[label, sustech, ccpg, ours]]
export function ablation(container, rows, { w = 360, rowH = 40 } = {}) {
  const h = rows.length * rowH + 26;
  const s = svg(container, w, h);
  const C = pal(container).charts;
  const x0 = 4, x1 = w - 44;
  const sx = (v) => x0 + (x1 - x0) * v / 75;
  rows.forEach(([label, a, b, ours], i) => {
    const y = i * rowH;
    el('text', { x: x0, y: y + 12, class: ours ? 'lbl' : 'note' }, s).textContent = label;
    const r1 = el('rect', { x: x0, y: y + 17, width: sx(a) - x0, height: 8, rx: 3, fill: ours ? C.ours : C.base, class: 'bar-grow' }, s);
    const r2 = el('rect', { x: x0, y: y + 27, width: sx(b) - x0, height: 5, rx: 2, fill: ours ? C.oursLight : C.base2, class: 'bar-grow' }, s);
    r1.style.animationDelay = r2.style.animationDelay = `${i * 80}ms`;
    el('text', { x: sx(a) + 6, y: y + 25, class: `val ${ours ? 'ours' : ''}` }, s).textContent = fmt(a);
  });
  el('rect', { x: x0, y: h - 12, width: 10, height: 6, rx: 2, fill: C.baseHi }, s);
  el('text', { x: x0 + 15, y: h - 5, class: 'note' }, s).textContent = 'SUSTech1K Rank-1';
  el('rect', { x: x0 + 140, y: h - 11, width: 10, height: 4, rx: 2, fill: C.base2Key }, s);
  el('text', { x: x0 + 155, y: h - 5, class: 'note' }, s).textContent = 'CCPG mean';
  return s;
}
