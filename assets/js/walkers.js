// Loads the walker buffers (gzip'd, time-delta coded uint16 positions split into low/high byte
// planes) and defines the rig drawn on top of them.

export const GROUPS = ['Torso & head', 'Right arm', 'Left arm', 'Right leg & foot', 'Left leg & foot',
  'Body flexibility', 'Left hand', 'Right hand'];
export const GROUP_DIMS = [24, 10, 10, 13, 13, 6, 54, 54];

const BASE = new URL('../data/walkers/', import.meta.url);

// Indices into the exported joint list (manifest.joints).
export const J = {
  lSho: 0, rSho: 1, lElb: 2, rElb: 3, lHip: 4, rHip: 5, lKnee: 6, rKnee: 7, lAnk: 8, rAnk: 9,
  rWri: 10, lWri: 11, neck: 12, nose: 13, lBig: 14, lSmall: 15, lHeel: 16, rBig: 17, rSmall: 18, rHeel: 19,
  lAcr: 20, rAcr: 21, rF: 22, lF: 42,
};
const P = (j) => [[j, 1]];
const MIX = (a, b, t = 0.5) => [[a, 1 - t], [b, t]];
const MIDHIP = [[J.lHip, 0.5], [J.rHip, 0.5]];
const SPINE = (t) => [[J.lHip, (1 - t) / 2], [J.rHip, (1 - t) / 2], [J.neck, t]];

// Rotation glyphs: where the arrow sits (weighted joints), the bone it wraps (from -> to),
// its semantic group (Supp. Table 14) and whether it is a body or a hand control.
function glyphs() {
  const g = [];
  const add = (name, at, from, to, group, r) => g.push({ name, at, from, to, group, r, kind: group >= 6 ? 'hand' : 'body' });
  add('spine_low', SPINE(0.3), MIDHIP, P(J.neck), 0, 0.12);
  add('spine_high', SPINE(0.68), MIDHIP, P(J.neck), 0, 0.12);
  add('neck', MIX(J.neck, J.nose, 0.25), P(J.neck), P(J.nose), 0, 0.075);
  add('head', MIX(J.neck, J.nose, 0.8), P(J.neck), P(J.nose), 0, 0.09);
  for (const [s, grp] of [['r', 1], ['l', 2]]) {
    const sho = J[`${s}Sho`], elb = J[`${s}Elb`], wri = J[`${s}Wri`], acr = J[`${s}Acr`];
    add(`${s}_clavicle`, MIX(J.neck, acr, 0.55), P(J.neck), P(acr), grp, 0.06);
    add(`${s}_shoulder`, P(sho), P(sho), P(elb), grp, 0.1);
    add(`${s}_elbow`, P(elb), P(elb), P(wri), grp, 0.075);
    add(`${s}_wrist`, P(wri), P(elb), P(wri), grp, 0.055);
  }
  for (const [s, grp] of [['r', 3], ['l', 4]]) {
    const hip = J[`${s}Hip`], knee = J[`${s}Knee`], ank = J[`${s}Ank`];
    add(`${s}_hip`, P(hip), P(hip), P(knee), grp, 0.11);
    add(`${s}_knee`, P(knee), P(knee), P(ank), grp, 0.08);
    add(`${s}_ankle`, P(ank), P(knee), P(ank), grp, 0.065);
    add(`${s}_foot`, MIX(J[`${s}Big`], J[`${s}Small`]), P(J[`${s}Heel`]), P(J[`${s}Big`]), grp, 0.05);
  }
  for (const [s, wri, first, grp] of [['r', J.rWri, J.rF, 7], ['l', J.lWri, J.lF, 6]]) {
    ['thumb', 'index', 'middle', 'ring', 'pinky'].forEach((f, k) => {
      // keypoints run tip (0) to base (3); arrows on the knuckle and the middle joint,
      // named as the MHR hand parameters: r_index1_* (knuckle), r_index2_rz (middle joint)
      for (const o of [3, 2]) {
        const j = first + 4 * k + o;
        add(`${s}_${f}${o === 3 ? 1 : 2}`, P(j), P(o === 3 ? wri : j + 1), P(j - 1), grp, 0.016);
      }
    });
  }
  return g;
}

// Body-flexibility controls are lengths and widths: drawn as double-headed bars beside the body.
// offset: [forward, up, right] in metres, in the walker's frame (+X forward, +Z right).
function flexMarkers() {
  return [
    { name: 'spine length', a: MIDHIP, b: P(J.neck), offset: [-0.2, 0, 0] },
    { name: 'neck length', a: P(J.neck), b: P(J.nose), offset: [-0.2, 0, 0] },
    { name: 'shoulder width', a: P(J.lSho), b: P(J.rSho), offset: [0.24, 0.06, 0] },
    { name: 'arm length', a: P(J.rSho), b: P(J.rWri), offset: [0, 0, 0.14] },
    { name: 'hip width', a: P(J.lHip), b: P(J.rHip), offset: [0.24, 0, 0] },
    { name: 'leg length', a: P(J.rHip), b: P(J.rAnk), offset: [0, 0, 0.16] },
  ];
}

// Rig bones for the "Rig" view.
function bones() {
  const b = [];
  const add = (a, c, kind) => b.push({ a, b: c, kind });
  add(MIDHIP, P(J.neck), 'body'); add(P(J.neck), P(J.nose), 'body');
  for (const s of ['l', 'r']) {
    add(P(J.neck), P(J[`${s}Acr`]), 'body'); add(P(J[`${s}Acr`]), P(J[`${s}Sho`]), 'body');
    add(P(J[`${s}Sho`]), P(J[`${s}Elb`]), 'body'); add(P(J[`${s}Elb`]), P(J[`${s}Wri`]), 'body');
    add(MIDHIP, P(J[`${s}Hip`]), 'body'); add(P(J[`${s}Hip`]), P(J[`${s}Knee`]), 'body');
    add(P(J[`${s}Knee`]), P(J[`${s}Ank`]), 'body'); add(P(J[`${s}Ank`]), P(J[`${s}Heel`]), 'body');
    add(P(J[`${s}Ank`]), P(J[`${s}Big`]), 'body'); add(P(J[`${s}Big`]), P(J[`${s}Small`]), 'body');
  }
  for (const [wri, first] of [[J.rWri, J.rF], [J.lWri, J.lF]]) {
    for (let k = 0; k < 5; k++) {
      const base = first + 4 * k + 3;
      add(P(wri), P(base), 'hand');
      for (let o = 3; o > 0; o--) add(P(first + 4 * k + o), P(first + 4 * k + o - 1), 'hand');
    }
  }
  return b;
}

export const GLYPHS = glyphs();
export const FLEX = flexMarkers();
export const BONES = bones();

async function fetchGz(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  if (typeof DecompressionStream === 'undefined') throw new Error('DecompressionStream unsupported');
  const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function loadManifest() {
  const res = await fetch(new URL('manifest.json', BASE));
  return res.json();
}

export async function loadTopology(man) {
  const b = await fetchGz(new URL('mesh.bin.gz', BASE));
  const N = man.vertices, NF = man.faces;
  const faces = new Uint16Array(NF * 3);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = 0; i < NF * 3; i++) faces[i] = dv.getUint16(i * 2, true);
  const hand = new Float32Array(N), group = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    hand[i] = b[NF * 6 + i] / 255;
    group[i] = b[NF * 6 + N + i];
  }
  return { N, NF, faces, hand, group };
}

function undelta(bytes, off, frames, per, bounds) {
  const count = frames * per;
  const lo = bytes.subarray(off, off + count), hi = bytes.subarray(off + count, off + 2 * count);
  const out = new Float32Array(count);
  const acc = new Uint16Array(per);
  const mn = bounds[0], sc = bounds[1].map((v, i) => (v - mn[i]) / 65535);
  let k = 0;
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < per; i++, k++) {
      acc[i] = (acc[i] + (lo[k] | (hi[k] << 8))) & 0xffff;
      const c = i % 3;
      out[k] = mn[c] + acc[i] * sc[c];
    }
  }
  return out;
}

function normalsFor(Pos, faces, N, frames) {
  const out = new Float32Array(Pos.length);
  for (let f = 0; f < frames; f++) {
    const o = f * N * 3;
    for (let t = 0; t < faces.length; t += 3) {
      const a = o + faces[t] * 3, b = o + faces[t + 1] * 3, c = o + faces[t + 2] * 3;
      const ux = Pos[b] - Pos[a], uy = Pos[b + 1] - Pos[a + 1], uz = Pos[b + 2] - Pos[a + 2];
      const vx = Pos[c] - Pos[a], vy = Pos[c + 1] - Pos[a + 1], vz = Pos[c + 2] - Pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      out[a] += nx; out[a + 1] += ny; out[a + 2] += nz;
      out[b] += nx; out[b + 1] += ny; out[b + 2] += nz;
      out[c] += nx; out[c + 1] += ny; out[c + 2] += nz;
    }
    for (let i = o; i < o + N * 3; i += 3) {
      const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
      out[i] /= l; out[i + 1] /= l; out[i + 2] /= l;
    }
  }
  return out;
}

// weighted-joint position at frame f into out (array of 3)
export function at(Jt, G, f, spec, out) {
  out[0] = out[1] = out[2] = 0;
  for (const [j, w] of spec) {
    const i = (f * G + j) * 3;
    out[0] += Jt[i] * w; out[1] += Jt[i + 1] * w; out[2] += Jt[i + 2] * w;
  }
  return out;
}

function activityOf(Jt, frames, G) {
  // speed of each glyph relative to the pelvis (body) or its wrist (hands), normalised per kind:
  // drives the brightness and spin of the arrows
  const n = GLYPHS.length, a = new Float32Array(frames * n);
  const p0 = [0, 0, 0], p1 = [0, 0, 0], r0 = [0, 0, 0], r1 = [0, 0, 0];
  for (const kind of ['body', 'hand']) {
    const vals = [];
    for (let f = 0; f < frames; f++) {
      const h = (f + 1) % frames;
      GLYPHS.forEach((g, i) => {
        if (g.kind !== kind) return;
        const ref = kind === 'hand' ? g.from : MIDHIP;
        at(Jt, G, f, g.at, p0); at(Jt, G, h, g.at, p1); at(Jt, G, f, ref, r0); at(Jt, G, h, ref, r1);
        const v = Math.hypot(p1[0] - p0[0] - (r1[0] - r0[0]), p1[1] - p0[1] - (r1[1] - r0[1]), p1[2] - p0[2] - (r1[2] - r0[2]));
        a[f * n + i] = v; vals.push(v);
      });
    }
    vals.sort((x, y) => x - y);
    const top = vals[Math.floor(vals.length * 0.95)] || 1;
    for (let f = 0; f < frames; f++) GLYPHS.forEach((g, i) => { if (g.kind === kind) a[f * n + i] = Math.min(1, a[f * n + i] / top); });
  }
  return a;
}

export async function loadWalker(man, topo, index) {
  const m = man.walkers[index];
  const b = await fetchGz(new URL(m.file, BASE));
  const L = m.frames, N = topo.N, G = man.joints.length;
  const pos = undelta(b, 0, L, N * 3, man.bounds);
  const joints = undelta(b, m.bytes.pos, L, G * 3, man.bounds);
  return {
    index, meta: m, frames: L, speed: m.speed, G, traces: m.traces,
    pos, nrm: normalsFor(pos, topo.faces, N, L), J: joints, activity: activityOf(joints, L, G),
  };
}
