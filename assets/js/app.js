import { Stage } from './stage.js';
import { GROUPS, GROUP_DIMS, GLYPHS } from './walkers.js';
import { hbars, dumbbells, bubbles, alphaChart, ablation, el, tip, setAnimate } from './charts.js';
import { pal } from './theme.js';

const LINKS = {
  paper: 'https://arxiv.org/pdf/2607.29083',
  code: 'https://github.com/duanhuiran/MHRGait',
};

const D = window.MHR;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NARROW = matchMedia('(max-width: 720px)');

/* ---------- math: KaTeX, i.e. the Computer Modern math of the paper ---------- */
if (window.renderMathInElement) {
  window.renderMathInElement(document.body, {
    delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
    throwOnError: false,
    // \htmlClass colours the body / hand counts with the page's own colour classes
    trust: (ctx) => ctx.command === '\\htmlClass',
    strict: (code) => (code === 'htmlExtension' ? 'ignore' : 'warn'),
  });
}
const texHTML = (src) => (window.katex ? window.katex.renderToString(src, { throwOnError: false }) : src);

/* ---------- links, nav, reveal ---------- */
$$('[data-link]').forEach((a) => {
  const url = LINKS[a.dataset.link];
  if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
});

const nav = $('#nav');
const sections = $$('main section[id]');
addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', scrollY > 20);
  let cur = '';
  for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.35) cur = s.id;
  if (cur === 'plusplus') cur = 'method';
  $$('.nav-links a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${cur}`));
}, { passive: true });

function onVisible(node, fn, margin = '0px 0px -12% 0px') {
  if (!node) return;
  const io = new IntersectionObserver((es) => {
    if (es[0].isIntersecting) { io.disconnect(); fn(); }
  }, { rootMargin: margin });
  io.observe(node);
}
function watchVisible(node, margin = '0px') {
  const state = { on: false };
  new IntersectionObserver((es) => { state.on = es[0].isIntersecting; }, { rootMargin: margin }).observe(node);
  return state;
}

/* ---------- theme: white by default; the toggle in the nav switches to dark and the choice is kept ---------- */
// CSS follows data-theme by itself; canvas, SVG, WebGL and the themed clips redraw through onTheme.
const root = document.documentElement;
const isDark = () => root.dataset.theme !== 'light';
const themeHooks = [];
const onTheme = (fn) => themeHooks.push(fn);
const themeBtn = $('#theme-toggle');
const labelToggle = () => {
  const label = isDark() ? 'Switch to light theme' : 'Switch to dark theme';
  themeBtn.setAttribute('aria-label', label);
  themeBtn.title = label;
};
labelToggle();
themeBtn.addEventListener('click', () => {
  const theme = isDark() ? 'light' : 'dark';
  const apply = () => {
    root.dataset.theme = theme;
    $('meta[name="theme-color"]').content = theme === 'dark' ? '#05070b' : '#ffffff';
    try { localStorage.setItem('mhrgait-theme', theme); } catch { /* storage off: the choice lasts for this visit */ }
    labelToggle();
    themeHooks.forEach((fn) => fn(theme));
  };
  // a short cross-fade where the browser has view transitions
  if (document.startViewTransition && !reduced) document.startViewTransition(apply); else apply();
});

$$('.section .wrap > *').forEach((n) => n.classList.add('reveal'));
const rio = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach((n) => rio.observe(n));

function countUp(node) {
  const target = parseFloat(node.dataset.count);
  const dec = (node.dataset.count.split('.')[1] || '').length;
  const pre = node.dataset.prefix || '', suf = node.dataset.suffix || '';
  const render = (v) => { node.innerHTML = `${pre}${v.toFixed(dec)}${suf ? `<small>${suf.trim()}</small>` : ''}`; };
  if (reduced) return render(target);
  const t0 = performance.now(), dur = 1400;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    render(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
$$('[data-count]').forEach((n) => onVisible(n, () => countUp(n)));

/* ---------- videos ---------- */
// Muted inline loops start when they come into view. play() itself makes the browser fetch the clip
// (iOS Safari does not preload media). If autoplay is refused (iOS Low Power Mode, data saver),
// the native controls appear and the next tap anywhere on the page starts the clips.
const blocked = new Set();
const start = (v) => v.play()
  .then(() => { blocked.delete(v); v.controls = false; })
  .catch(() => { blocked.add(v); v.controls = true; });
addEventListener('pointerup', () => blocked.forEach((v) => start(v)), { passive: true });

// clips rendered for each theme (white or dark background; the silhouette clip is the same in both).
// A theme switch swaps a loaded clip in place and keeps its time.
const clip = (v, ext) => `assets/media/${isDark() ? 'dark' : 'light'}/${v.dataset.clip}.${ext}`;
const themedVideos = $$('video[data-clip]');
themedVideos.forEach((v) => { v.dataset.src = clip(v, 'mp4'); v.poster = clip(v, 'jpg'); });
onTheme(() => themedVideos.forEach((v) => {
  v.dataset.src = clip(v, 'mp4');
  v.poster = clip(v, 'jpg');
  if (!v.getAttribute('src')) return;
  const t = v.currentTime, playing = !v.paused;
  v.src = v.dataset.src;
  v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true });
  if (playing) start(v);
}));

const vio = new IntersectionObserver((es) => es.forEach((e) => {
  const v = e.target;
  if (e.isIntersecting) {
    if (!v.src && v.dataset.src) { v.src = v.dataset.src; if (reduced) v.controls = true; }
    if (!reduced) start(v);
  } else if (!v.paused) v.pause();
}), { rootMargin: '200px 0px' });
$$('video[data-src]').forEach((v) => { if (!v.closest('.reps')) vio.observe(v); });

// the four representation loops show the same gait cycle: once all four are playing, restart
// them together and keep them locked to the first one
const repVideos = $$('.reps video');
onVisible($('.reps'), () => {
  repVideos.forEach((v) => { v.src = v.dataset.src; if (reduced) v.controls = true; });
  if (reduced) return;
  let synced = false;
  const sync = () => {
    if (synced || !repVideos.every((v) => !v.paused && v.readyState >= 3)) return;
    synced = true;
    repVideos.forEach((v) => { v.currentTime = 0; });
  };
  repVideos.forEach((v) => { v.addEventListener('playing', sync); start(v); });
  repVideos[0].addEventListener('timeupdate', () => {
    const t = repVideos[0].currentTime;
    repVideos.slice(1).forEach((v) => { if (!v.paused && Math.abs(v.currentTime - t) > 0.06) v.currentTime = t; });
  });
}, '0px 0px 20% 0px');

/* ---------- joint-angle scope: named MHR controls over time ---------- */
// Each lane is one MHR rig parameter (its name in the MHR model), in degrees: six body_pose_params
// and one hand parameter, the flexion of the right index finger's middle joint, decoded from
// hand_pose_params. `glyphs` are the rig controls lit on the walker when a lane is hovered.
const LANES = [
  { key: 'r_knee_bend', label: 'Right knee bend', short: 'R knee', glyphs: ['r_knee'] },
  { key: 'l_knee_bend', label: 'Left knee bend', short: 'L knee', glyphs: ['l_knee'] },
  { key: 'r_foot_bend', label: 'Right foot bend', short: 'R foot', glyphs: ['r_ankle'] },
  { key: 'l_foot_bend', label: 'Left foot bend', short: 'L foot', glyphs: ['l_ankle'] },
  { key: 'r_elbow_bend', label: 'Right elbow bend', short: 'R elbow', glyphs: ['r_elbow'] },
  { key: 'l_elbow_bend', label: 'Left elbow bend', short: 'L elbow', glyphs: ['l_elbow'] },
  { key: 'r_index2_rz', label: 'Right index PIP flexion', short: 'R index PIP', glyphs: ['r_index2'], hand: true },
];
const GLYPH = Object.fromEntries(GLYPHS.map((g) => [g.name, g]));

class Scope {
  // periodic: one looping gait cycle scrolls past a fixed playhead (hero);
  // otherwise the whole sequence is laid out and the playhead moves (pipeline).
  constructor(canvas, { periodic = true, cycles = 3, head = 0.7, minSpan = 24, labelW = 150, shortLabels = false } = {}) {
    Object.assign(this, { c: canvas, ctx: canvas.getContext('2d'), periodic, cycles, head, minSpan, labelW, shortLabels });
    this.P = pal(canvas);
    onTheme(() => { this.P = pal(canvas); });
    this.hi = -1; this.tr = null; this.onHi = null;
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') this.setHi(this.laneAt(e)); });
    canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') this.setHi(-1); });
    canvas.addEventListener('pointerdown', (e) => { this.down = [e.clientX, e.clientY, e.pointerType]; });
    canvas.addEventListener('click', (e) => {
      if (!this.down || this.down[2] === 'mouse') return;
      if (Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]) > 8) return;
      const i = this.laneAt(e);
      this.setHi(i === this.hi ? -1 : i);
    });
  }

  setData(traces, frames) {
    this.fade0 = performance.now();
    this.L = frames;
    this.tr = LANES.map((l) => Float32Array.from(traces[l.key]));
    this.range = this.tr.map((v) => {
      let lo = Infinity, hi = -Infinity;
      for (const x of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
      const span = Math.max(hi - lo, this.minSpan) * 1.18, c = (lo + hi) / 2;
      return [c - span / 2, c + span / 2];
    });
  }

  value(i, f) {
    const v = this.tr[i], L = this.L;
    let f0, f1, a;
    if (this.periodic) { f = ((f % L) + L) % L; f0 = Math.floor(f); f1 = (f0 + 1) % L; }
    else { f = Math.max(0, Math.min(L - 1, f)); f0 = Math.floor(f); f1 = Math.min(L - 1, f0 + 1); }
    a = f - f0;
    return v[f0] * (1 - a) + v[f1] * a;
  }

  layout() {
    const W = this.c.clientWidth, H = this.c.clientHeight, narrow = W < 520;
    const lw = narrow ? 58 : this.labelW, vw = narrow ? 38 : 46;
    return { W, H, narrow, x0: lw, x1: W - vw, top: 3, lh: (H - 6) / LANES.length };
  }

  laneAt(e) {
    const r = this.c.getBoundingClientRect(), { top, lh } = this.layout();
    const i = Math.floor((e.clientY - r.top - top) / lh);
    return i >= 0 && i < LANES.length ? i : -1;
  }

  setHi(i) {
    if (i === this.hi) return;
    this.hi = i;
    if (this.onHi) this.onHi(i);
  }

  draw(f) {
    if (!this.tr) return;
    const { W, H, narrow, x0, x1, top, lh } = this.layout();
    if (!W || !H) return;
    const P = this.P, K = P.scope;
    const dpr = Math.min(2, devicePixelRatio || 1), c = this.c, ctx = this.ctx;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const pw = x1 - x0;
    let px, frameAt;
    if (this.periodic) {
      const ppf = pw / (this.cycles * this.L);
      px = x0 + pw * this.head;
      frameAt = (x) => f + (x - px) / ppf;
      // one tick per completed gait cycle
      ctx.fillStyle = K.tick;
      for (let k = Math.ceil(frameAt(x0) / this.L); k * this.L <= frameAt(x1); k++) ctx.fillRect(px + (k * this.L - f) * ppf, top, 1, H - 2 * top);
    } else {
      const ppf = pw / (this.L - 1);
      px = x0 + Math.max(0, Math.min(this.L - 1, f)) * ppf;
      frameAt = (x) => (x - x0) / ppf;
    }
    const step = narrow ? 2 : 1.5;
    const fadeK = Math.min(1, (performance.now() - (this.fade0 || 0)) / 420);
    const twoLine = !narrow && lh >= 30;
    LANES.forEach((lane, i) => {
      const y0 = top + i * lh, [lo, hi] = this.range[i];
      const yOf = (v) => y0 + lh - 3 - ((v - lo) / (hi - lo)) * (lh - 6);
      const on = this.hi === i, dim = this.hi >= 0 && !on;
      const rgb = lane.hand ? P.handRGB : P.bodyRGB;
      if (on) { ctx.fillStyle = `rgba(${rgb},0.08)`; ctx.fillRect(0, y0, W, lh); }
      if (i) { ctx.fillStyle = K.sep; ctx.fillRect(x0, y0, pw, 1); }
      const path = new Path2D();
      for (let x = x0; x <= x1 + 0.1; x += step) {
        const y = yOf(this.value(i, frameAt(x)));
        if (x === x0) path.moveTo(x, y); else path.lineTo(x, y);
      }
      ctx.lineJoin = 'round';
      ctx.globalAlpha = fadeK;
      ctx.save(); ctx.beginPath(); ctx.rect(px, y0, x1 - px + 2, lh); ctx.clip();
      ctx.strokeStyle = `rgba(${rgb},${K.future[dim ? 0 : 1]})`; ctx.lineWidth = 1.2; ctx.stroke(path);
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 2, y0, px - x0 + 2, lh); ctx.clip();
      const area = new Path2D(path);
      area.lineTo(x1, y0 + lh); area.lineTo(x0, y0 + lh); area.closePath();
      const fillG = ctx.createLinearGradient(0, y0, 0, y0 + lh);
      fillG.addColorStop(0, `rgba(${rgb},${K.fill[dim ? 0 : on ? 1 : 2]})`); fillG.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = fillG; ctx.fill(area);
      ctx.strokeStyle = `rgba(${rgb},${K.stroke[dim ? 0 : 1]})`; ctx.lineWidth = on ? 2.3 : 1.5;
      if (on && K.glow) { ctx.shadowColor = `rgba(${rgb},0.9)`; ctx.shadowBlur = K.glow; }
      ctx.stroke(path);
      ctx.restore();
      const cv = this.value(i, f);
      ctx.beginPath(); ctx.arc(px, yOf(cv), on ? 3.8 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb},${dim ? 0.4 : 1})`; ctx.fill();
      ctx.globalAlpha = 1;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = `${on ? 600 : 500} ${narrow ? 11 : 12}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = K.label[on ? 0 : dim ? 1 : 2];
      if (twoLine) {
        ctx.fillText(this.shortLabels ? lane.short : lane.label, 0, y0 + lh / 2 - 6.5);
        ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = on ? (lane.hand ? P.handText : P.bodyText) : K.key[dim ? 0 : 1];
        ctx.fillText(lane.key, 0, y0 + lh / 2 + 7.5);
      } else ctx.fillText(narrow ? lane.short : lane.label, 0, y0 + lh / 2 + 0.5);
      ctx.globalAlpha = fadeK;
      ctx.textAlign = 'right';
      ctx.font = `600 ${narrow ? 11 : 12}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillStyle = on ? (lane.hand ? P.handText : P.bodyText) : K.value[dim ? 0 : 1];
      ctx.fillText(`${Math.round(cv)}°`, W, y0 + lh / 2 + 0.5);
      ctx.globalAlpha = 1;
    });
    if (this.periodic) {
      // fade the oldest part of the trace
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      const g = ctx.createLinearGradient(x0, 0, x0 + 56, 0);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x0 - 2, 0, 58, H);
      ctx.restore();
    }
    ctx.fillStyle = K.head;
    ctx.shadowColor = K.headGlow; ctx.shadowBlur = K.glow ? 8 : 0;
    ctx.fillRect(px - 0.5, top, 1, H - 2 * top);
    ctx.shadowBlur = 0;
  }
}

/* ---------- hero stage ---------- */
function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

const hero = $('#top');
if (matchMedia('(pointer: coarse)').matches) {
  const sub = $('.scope-sub');
  sub.textContent = sub.textContent.replace('Hover a trace', 'Tap a trace');
}
const scope = new Scope($('#scope'), { periodic: true, cycles: 3, head: 0.7, minSpan: 24, labelW: 176 });
const scopeSeen = watchVisible($('#signal'), '60px 0px');

async function startHero() {
  if (!webglOK() || typeof DecompressionStream === 'undefined') { hero.classList.add('no-webgl'); $('#signal').hidden = true; return; }
  const copy = $('.hero-copy'), ui = $('#stage-ui');
  const frame = () => {
    const h = hero.getBoundingClientRect();
    return { top: copy.getBoundingClientRect().bottom - h.top + 8, bottom: ui.getBoundingClientRect().top - h.top - 6 };
  };
  const stage = new Stage($('#stage'), { mode: 'hero', count: 5, order: [0, 1, 2, 3, 4], frame });
  onTheme(() => stage.setTheme());
  if (reduced) stage.setPlaying(false);
  const heroSeen = watchVisible(hero);

  const chips = $('#chips'), hud = $('#hud'), hudName = $('#hud-name'), who = $('#scope-who');
  let shown = -1;
  const showWalker = (i, data) => {
    if (i === shown) return;
    shown = i;
    scope.setData(data.traces, data.frames);
    who.textContent = `walker ${i + 1} (SUSTech1K ${data.meta.subject})`;
  };
  stage.on('walker', (i, data) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = i + 1;
    b.setAttribute('aria-label', `Walker ${i + 1}, SUSTech1K subject ${data.meta.subject}`);
    b.title = `SUSTech1K ${data.meta.subject}`;
    b.addEventListener('click', () => stage.select(i));
    if (i === stage.selected) { b.classList.add('on'); showWalker(i, data); }
    chips.appendChild(b);
  });
  stage.on('select', (i, data, focused) => {
    $$('button', chips).forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('focus', k === i && focused); });
    showWalker(i, data);
  });
  scope.onHi = (k) => stage.setHighlight(k >= 0 ? LANES[k].glyphs : []);

  const NECK = GLYPH.head.at;
  stage.on('tick', (w, f, i) => {
    if (scopeSeen.on) scope.draw(f);
    if (!heroSeen.on) return;
    const lane = scope.hi >= 0 ? LANES[scope.hi] : null;
    let p, text;
    if (lane) {
      p = stage.screenOf(stage.jointWorld(w, f, GLYPH[lane.glyphs[0]].at));
      text = `${lane.label} · ${Math.round(scope.value(scope.hi, f))}°`;
    } else {
      const a = stage.jointWorld(w, f, NECK);
      a.y += 0.22;
      p = stage.screenOf(a);
      text = `Walker ${i + 1} · ${w.data.meta.subject}`;
    }
    const rect = stage.canvas.getBoundingClientRect(), band = frame();
    if (p.z < 1 && p.y - 30 > band.top + 30 && p.y < rect.height - 70) {
      // only relabel while visible, so a fading label never names another walker
      if (hudName.textContent !== text) hudName.textContent = text;
      // keep the label on screen; its leader line still ends at the joint
      const half = hud.offsetWidth / 2, cx = Math.max(half + 8, Math.min(rect.width - half - 8, p.x));
      hud.style.left = `${cx}px`; hud.style.top = `${p.y - 30}px`;
      hud.style.setProperty('--lx', `${p.x - cx + half}px`);
      hud.classList.add('show');
    } else hud.classList.remove('show');
  });

  const note = $('#stage-note');
  const hint = matchMedia('(pointer: coarse)').matches ? 'Tap a walker to focus on it.' : 'Drag to orbit; click a walker to focus on it.';
  const nWalk = ['', 'One', 'Two', 'Three', 'Four', 'Five'][stage.small ? 3 : 5];
  $('#stage').setAttribute('aria-label', `Decoded Momentum Human Rig (MHR) meshes of ${nWalk.toLowerCase()} SUSTech1K walkers`);
  const MHR = '<a class="ext" href="https://github.com/facebookresearch/MHR" target="_blank" rel="noopener">Momentum Human Rig</a> (MHR)';   // first use of the abbreviation on the page
  const notes = {
    auto: `${nWalk} SUSTech1K walkers, decoded from their recovered ${MHR} parameters and lightly smoothed for display, shown in turn as the decoded mesh and as the articulated rig. Blue arrows mark body controls, orange arrows hand controls. ${hint}`,
    mesh: `${nWalk} SUSTech1K walkers, decoded from their recovered ${MHR} parameters and lightly smoothed for display. Blue arrows mark body controls, orange arrows hand controls. ${hint}`,
    rig: `The same walkers as their articulated rig, driven by the MHR pose parameters: body bones in blue, finger chains in orange. ${hint}`,
  };

  // Mesh <-> rig toggle. It alternates every 5 s until the visitor picks a view (never under
  // reduced motion). The thumb slides with a stretching lead edge, turns from white (mesh) to
  // blue (rig), a glint crosses it and a ring pulses on arrival.
  const seg = $('#view-seg'), thumb = $('.seg-thumb', seg), segBtns = $$('[data-view]', seg);
  const PERIOD = 5000, SLIDE = 720;
  const clock = () => performance.now();
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const outBack = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
  const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
  let SEG = pal(seg).seg;
  let view = 'mesh', auto = !reduced, waited = 0, last = null, from = 0, to = 0, t0 = -1e9, mix0 = 0, mix = 0;
  seg.classList.toggle('auto', auto);
  note.innerHTML = auto ? notes.auto : notes.mesh;

  const drawSeg = (now) => {
    const k = reduced ? 1 : clamp01((now - t0) / SLIDE);
    const a = segBtns[from], b = segBtns[to];
    const ax = a.offsetLeft, aw = a.offsetWidth, bx = b.offsetLeft, bw = b.offsetWidth;
    const right = bx >= ax;
    const lead = outBack(clamp01(k * 1.35)), trail = inOut(clamp01((k - 0.12) / 0.88));
    const L = ax + (bx - ax) * (right ? trail : lead);
    const R = ax + aw + (bx + bw - ax - aw) * (right ? lead : trail);
    thumb.style.transform = `translateX(${L.toFixed(1)}px)`;
    thumb.style.width = `${Math.max(16, R - L).toFixed(1)}px`;
    mix = mix0 + (to - mix0) * inOut(k);
    const [g0, g1, a0, a1] = SEG.glow;
    const c = SEG.mesh.map((m, j) => Math.round(m + (SEG.rig[j] - m) * mix));
    thumb.style.background = `rgb(${c})`;
    thumb.style.boxShadow = `0 0 ${(g0 + g1 * mix).toFixed(1)}px rgba(${SEG.rig}, ${(a0 + a1 * mix).toFixed(2)})`;
    thumb.style.setProperty('--glint', `${(130 - 170 * k).toFixed(1)}%`);
    thumb.style.setProperty('--rp', t0 < -1e8 ? 1 : clamp01((now - t0 - SLIDE * 0.5) / 650).toFixed(3));
    thumb.style.setProperty('--rc', SEG.ring[to]);
    seg.style.setProperty('--p', auto ? clamp01(waited / PERIOD).toFixed(4) : 0);
  };
  const setView = (v, user) => {
    if (user) {
      if (auto) { auto = false; seg.classList.remove('auto'); }
      note.innerHTML = notes[v];
    }
    if (v === view) return;
    mix0 = mix; from = to; to = v === 'mesh' ? 0 : 1; t0 = clock(); view = v; waited = 0;
    segBtns.forEach((b) => { const on = b.dataset.view === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    seg.classList.toggle('rig', v === 'rig');
    stage.setView(v, { instant: reduced });
  };
  segBtns.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view, true)));
  stage.on('tick', () => {
    const now = clock();
    const dt = last === null ? 0 : Math.max(0, Math.min(250, now - last));
    last = now;
    if (!heroSeen.on) return;
    if (auto) {
      waited += dt;
      if (waited >= PERIOD) setView(view === 'mesh' ? 'rig' : 'mesh', false);
    }
    drawSeg(now);
  });
  drawSeg(clock());
  if (document.fonts) document.fonts.ready.then(() => drawSeg(clock()));
  onTheme(() => { SEG = pal(seg).seg; drawSeg(clock()); });
  try { await stage.init(); } catch (err) { console.error(err); hero.classList.add('no-webgl'); }
}
startHero();

/* ---------- pipeline: the MHR pose trajectory of the video, frame-synchronised ---------- */
onVisible($('.pipe'), async () => {
  let tr;
  try { tr = await (await fetch('assets/data/pipeline_traces.json')).json(); } catch { return; }
  const video = $('#pipe-video');
  const ps = new Scope($('#pipe-scope'), { periodic: false, minSpan: 24, labelW: 104, shortLabels: true });
  ps.setData(tr.traces, tr.frames);
  const seen = watchVisible($('.pipe'), '80px 0px');
  const loop = () => {
    if (seen.on) ps.draw(Math.min(tr.frames - 1, video.currentTime * tr.fps));
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}, '0px 0px 30% 0px');

/* ---------- signature ---------- */
let sigData = null;
onVisible($('#signature'), async () => {
  let sig;
  try { sig = await (await fetch('assets/data/signature.json')).json(); } catch { return; }
  const ctrls = $('#sig-controls');
  sig.controls.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = `pill${i === 0 ? ' on' : ''}`; b.type = 'button'; b.textContent = c.name;
    b.addEventListener('click', () => { $$('.pill', ctrls).forEach((x) => x.classList.toggle('on', x === b)); drawSig(sig, i); });
    ctrls.appendChild(b);
  });
  sigData = sig;
  drawSig(sig, 0);
  drawPeriods(sig);
}, '0px 0px 30% 0px');
let sigShown = null;

function drawSig(sig, ci, animate = true) {
  sigShown = [sig, ci];
  const box = $('#sig-chart'), c = sig.controls[ci], SUBJ = pal(box).subjects;
  box.innerHTML = '';
  const w = NARROW.matches ? 440 : 860, h = NARROW.matches ? 320 : 380, m = { l: 48, r: 16, t: 16, b: 36 };
  const s = el('svg', { viewBox: `0 0 ${w} ${h}`, class: 'chart' }, box);
  const lo = c.range[0], hi = c.range[1];
  const sx = (u) => m.l + (w - m.l - m.r) * u;
  const sy = (v) => h - m.b - (h - m.t - m.b) * (v - lo) / (hi - lo);
  const grid = el('g', { class: 'grid' }, s);
  c.ticks.forEach((v) => {
    el('line', { x1: m.l, x2: w - m.r, y1: sy(v), y2: sy(v) }, grid);
    el('text', { x: m.l - 8, y: sy(v) + 4, 'text-anchor': 'end', class: 'tick' }, s).textContent = `${v}°`;
  });
  [0, 25, 50, 75, 100].forEach((v) => el('text', { x: sx(v / 100), y: h - 14, 'text-anchor': 'middle', class: 'tick' }, s).textContent = `${v}%`);
  el('text', { x: (w + m.l) / 2, y: h - 1, 'text-anchor': 'middle', class: 'note' }, s).textContent = 'gait cycle (right-knee peak to peak)';
  const path = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${sx(i / (vals.length - 1)).toFixed(1)},${sy(v).toFixed(1)}`).join('');
  const layer = el('g', {}, s);
  sig.subjects.forEach((sub, k) => {
    const g = el('g', { 'data-k': k }, layer);
    sub.curves[ci].forEach((cv) => el('path', { d: path(cv), fill: 'none', stroke: SUBJ[k], 'stroke-opacity': 0.16, 'stroke-width': 1 }, g));
    const med = el('path', { d: path(sub.median[ci]), fill: 'none', stroke: SUBJ[k], 'stroke-width': 2.6, class: 'sig-med' }, g);
    if (animate && !reduced) {
      const len = 2000;
      med.style.strokeDasharray = len; med.style.strokeDashoffset = len;
      med.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1400, delay: k * 70, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    g.addEventListener('mouseenter', () => layer.querySelectorAll('g').forEach((x) => x.style.opacity = x === g ? 1 : 0.18));
    g.addEventListener('mouseleave', () => layer.querySelectorAll('g').forEach((x) => x.style.opacity = 1));
  });
}

function drawPeriods(sig) {
  const box = $('#sig-period'), SUBJ = pal(box).subjects;
  const w = 240, rowH = 24, h = sig.subjects.length * rowH + 22;
  box.innerHTML = '';
  const s = el('svg', { viewBox: `0 0 ${w} ${h}`, class: 'chart' }, box);
  const [lo, hi] = sig.period_range;
  const sx = (v) => 44 + (w - 56) * (v - lo) / (hi - lo);
  sig.subjects.forEach((sub, k) => {
    const y = k * rowH + 12;
    el('text', { x: 0, y: y + 4, class: 'tick' }, s).textContent = sub.id;
    sub.periods.forEach((p, j) => el('circle', { cx: sx(p) + ((j % 3) - 1) * 0.8, cy: y + ((j % 5) - 2) * 1.6, r: 2.2, fill: SUBJ[k], 'fill-opacity': 0.55 }, s));
    const med = sub.periods.slice().sort((a, b) => a - b)[Math.floor(sub.periods.length / 2)];
    el('line', { x1: sx(med), x2: sx(med), y1: y - 8, y2: y + 8, stroke: pal(box).charts.median, 'stroke-width': 2 }, s);
  });
  [lo, (lo + hi) / 2, hi].forEach((v) => el('text', { x: sx(v), y: h - 2, 'text-anchor': 'middle', class: 'tick' }, s).textContent = `${Math.round(v)}f`);
}

/* ---------- method: rig controls coloured by semantic group + ablations ---------- */
const groupsUl = $('#groups');
GROUPS.forEach((n, g) => {
  const li = document.createElement('li');
  li.innerHTML = `<i></i>${n}<b>${GROUP_DIMS[g]}</b>`;
  li.dataset.g = g;
  li.tabIndex = 0;
  groupsUl.appendChild(li);
});
const paintGroups = () => {
  const c = pal(groupsUl).groups;
  $$('li i', groupsUl).forEach((i, g) => { i.style.background = c[g]; i.style.color = c[g]; });
};
paintGroups();
onTheme(paintGroups);
onVisible($('#method'), async () => {
  if (!webglOK() || typeof DecompressionStream === 'undefined') return;
  const st = new Stage($('#anatomy-canvas'), { mode: 'solo', order: [1], groupColors: true, flex: true, arrowScale: 1.45, bloom: false });
  onTheme(() => st.setTheme());
  if (reduced) st.setPlaying(false);
  let pinned = -1;
  const set = (g) => {
    st.setGroupHighlight(g);
    $$('li', groupsUl).forEach((x) => x.classList.toggle('on', +x.dataset.g === g));
  };
  $$('li', groupsUl).forEach((li) => {
    const g = +li.dataset.g;
    li.addEventListener('mouseenter', () => set(g));
    li.addEventListener('mouseleave', () => set(pinned));
    li.addEventListener('focus', () => set(g));
    li.addEventListener('blur', () => set(pinned));
    li.addEventListener('click', () => { pinned = pinned === g ? -1 : g; set(pinned); });
  });
  try { await st.init(); } catch (err) { console.error(err); }
}, '0px 0px 40% 0px');
onVisible($('#arch'), () => {
  const items = $$('#arch li');
  let k = 0;
  const tick = () => { items.forEach((li, i) => li.classList.toggle('lit', i === k)); k = (k + 1) % items.length; };
  tick();
  if (!reduced) setInterval(tick, 1700);
});
let ablShown = false;
const drawAblations = () => {
  ablShown = true;
  ablation($('#abl-group'), D.ablation.group);
  ablation($('#abl-hand'), D.ablation.hand);
  ablation($('#abl-module'), D.ablation.module);
};
onVisible($('.abl'), drawAblations);

/* ---------- MHRGait++: modality-balanced retrieval ---------- */
const A = D.alpha;
// SVG text with an italic math alpha (KaTeX_Math, as in the paper) followed by plain text
function alphaText(parent, attrs, value, rest) {
  const t = el('text', attrs, parent);
  el('tspan', { class: 'm' }, t).textContent = 'α';
  el('tspan', { class: 'mn' }, t).textContent = ` = ${value}`;
  if (rest) el('tspan', {}, t).textContent = rest;
  return t;
}
let balanceShown = false;
function drawBalance(i) {
  balanceShown = true;
  const a = A.a[i], N = NARROW.matches;
  $('#alpha-val').innerHTML = texHTML(`\\alpha=${A.label[i]}`);
  slider.setAttribute('aria-valuetext', `alpha = ${A.label[i]}: CCPG mean Rank-1 ${A.ccpg[i].toFixed(1)}%, SUSTech1K Rank-1 ${A.sustech[i].toFixed(1)}%`);
  const box = $('#balance-viz');
  box.innerHTML = '';
  const w = N ? 372 : 520, h = 330;
  const s = el('svg', { viewBox: `0 0 ${w} ${h}`, class: 'chart' }, box);
  const C = pal(box).charts;
  el('text', { x: 0, y: 14, class: 'note' }, s).textContent = 'Weight of each part descriptor in the final distance';
  const parts = Array.from({ length: 18 }, (_, k) => (k < 16 ? (1 - a) / 16 : a / 2));
  const maxW = 0.5, bw = N ? 14 : 20, gap = N ? 4 : 6, x0 = 6, base = 230;
  parts.forEach((p, k) => {
    const x = x0 + k * (bw + gap) + (k >= 16 ? 18 : 0);
    const hh = Math.max(1.5, p / maxW * 190);
    el('rect', { x, y: base - hh, width: bw, height: hh, rx: 3, fill: k < 16 ? C.silh : C.ours, 'fill-opacity': k < 16 ? C.silhOpacity[0] : 1 }, s);
  });
  el('line', { x1: 0, x2: w, y1: base + 0.5, y2: base + 0.5, stroke: C.baseline }, s);
  el('text', { x: x0, y: base + 22, class: 'lbl' }, s).textContent = '16 silhouette parts (DeepGaitV2)';
  el('text', { x: x0 + 16 * (bw + gap) + 18, y: base + 22, class: 'lbl', style: `fill:${C.mhrLabel}` }, s).textContent = '2 MHR';
  const sh = 1 - a;
  const bx = 0, by = 276, bW = w;
  el('rect', { x: bx, y: by, width: bW * sh, height: 26, rx: 6, fill: C.silh, 'fill-opacity': C.silhOpacity[1] }, s);
  el('rect', { x: bx + bW * sh, y: by, width: bW * a, height: 26, rx: 6, fill: C.ours }, s);
  if (sh > 0.12) el('text', { x: bx + 10, y: by + 18, style: `fill:${C.onSilh};font-weight:700;font-size:12.5px` }, s).textContent = `silhouettes ${Math.round(sh * 100)}%`;
  if (a > 0.12) el('text', { x: bx + bW - 10, y: by + 18, 'text-anchor': 'end', style: 'fill:#fff;font-weight:700;font-size:12.5px' }, s).textContent = `MHR pose ${Math.round(a * 100)}%`;
  if (A.note[i]) alphaText(s, { x: 0, y: h - 4, class: 'note' }, A.label[i], `: ${A.note[i]}`);
  const eq = 2;
  const read = $('#alpha-read');
  const delta = (k) => { const d = A[k][i] - A[k][eq]; return i === eq ? '' : `<em>${d >= 0 ? '+' : ''}${d.toFixed(1)} vs. equal-part</em>`; };
  read.innerHTML = `<div><span>CCPG, mean Rank-1</span><b>${A.ccpg[i].toFixed(1)}</b>${delta('ccpg')}</div><div><span>SUSTech1K, Rank-1</span><b>${A.sustech[i].toFixed(1)}</b>${delta('sustech')}</div>`;
  alphaChart($('#balance-chart'), A, i, N ? { w: 420 } : {});
}
const slider = $('#alpha');
$('#alpha-ticks').innerHTML = A.label.map((l, i) => `<span class="${i === 2 ? 'eq' : ''}">${texHTML(l)}</span>`).join('');
slider.addEventListener('input', () => drawBalance(+slider.value));
onVisible($('#plusplus'), () => drawBalance(+slider.value), '0px 0px 30% 0px');

/* ---------- results ---------- */
const drawn = new Set();
let resultsShown = false;
function drawTab(t) {
  if (drawn.has(t)) return;
  drawn.add(t);
  const N = NARROW.matches;
  if (t === 'model') {
    hbars($('#chart-model-sustech'), D.modelBased.sustech, { max: 80, w: N ? 400 : 560 });
    hbars($('#chart-model-ccpg'), D.modelBased.ccpg, { max: 80, w: N ? 400 : 560 });
  } else if (t === 'gains') {
    dumbbells($('#chart-gains'), D.gains.map((g) => ({ label: g.bench, sub: g.sub, base: g.base, ours: g.ours })), { min: 30, max: 100, highlight: [5], ...(N ? { w: 440, labelW: 118 } : {}) });
  } else if (t === 'conditions') {
    const c = D.conditions;
    dumbbells($('#chart-conditions'), c.names.map((n, i) => ({ label: n, base: c.base[i], ours: c.ours[i] })), { min: 20, max: 100, rowH: 40, labelW: N ? 92 : 120, highlight: [2, 7], ...(N ? { w: 440 } : {}) });
  } else if (t === 'cost') {
    bubbles($('#chart-cost'), D.cost, D.families, N ? { w: 460, h: 440 } : {});
  } else if (t === 'cross') {
    hbars($('#chart-cross-model'), D.cross.model, { max: 80, w: N ? 400 : 560 });
    dumbbells($('#chart-cross-fusion'), D.cross.fusion.map((r) => ({ label: r.target, base: r.base, ours: r.ours })), { min: 20, max: 90, w: N ? 440 : 560, labelW: N ? 132 : 150, rowH: 44, highlight: [2] });
  }
}
const tabs = $$('#result-tabs button');
tabs.forEach((b) => {
  b.id = `tab-${b.dataset.tab}`;
  b.setAttribute('aria-controls', `panel-${b.dataset.tab}`);
  b.tabIndex = b.getAttribute('aria-selected') === 'true' ? 0 : -1;
  const p = $(`#panel-${b.dataset.tab}`);
  p.setAttribute('aria-labelledby', b.id);
  p.tabIndex = 0;
});
function selectTab(b, focus = false) {
  tabs.forEach((x) => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
  $$('#results .panel').forEach((p) => { p.hidden = p.id !== `panel-${b.dataset.tab}`; });
  drawTab(b.dataset.tab);
  if (focus) b.focus();
}
tabs.forEach((b, i) => {
  b.addEventListener('click', () => selectTab(b));
  b.addEventListener('keydown', (e) => {
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    selectTab(tabs[(k + tabs.length) % tabs.length], true);
  });
});
onVisible($('#results'), () => { resultsShown = true; drawTab('model'); }, '0px 0px 10% 0px');

// charts are drawn for the current width class and theme: redraw them when either changes, without
// replaying their entrance animations
function redrawCharts() {
  setAnimate(false);
  drawn.clear();
  if (resultsShown) drawTab($('#result-tabs button[aria-selected="true"]').dataset.tab);
  if (sigShown) { drawSig(...sigShown, false); drawPeriods(sigData); }
  if (balanceShown) drawBalance(+slider.value);
  if (ablShown) drawAblations();
  setAnimate(true);
}
NARROW.addEventListener('change', redrawCharts);
onTheme(redrawCharts);

/* ---------- bibtex ---------- */
$('#copy-bib').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#bib-text').textContent); $('#copy-bib').textContent = 'Copied'; }
  catch { $('#copy-bib').textContent = 'Select & copy'; }
  setTimeout(() => { $('#copy-bib').textContent = 'Copy'; }, 1600);
});

addEventListener('mousemove', (e) => { if (!e.target.closest || !e.target.closest('svg')) tip(null); }, { passive: true });
