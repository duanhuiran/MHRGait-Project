// WebGL stage for decoded MHR walkers, drawn in the visual grammar of the paper's figures:
// light-gray mesh with its triangle wireframe, blue rotation arrows on body controls and
// orange ones on hand controls. 'hero' puts several walkers on a circular track; 'solo' shows one.
// View 'mesh' shows the decoded surface; view 'rig' shows the articulated rig (bones + controls).
// On a dark stage the controls are additive light picked up by bloom; on a light stage (white page)
// they are opaque colours that fade toward the background, as in the paper's figures.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadManifest, loadTopology, loadWalker, at, GLYPHS, FLEX, BONES } from './walkers.js';
import { pal } from './theme.js';

// mesh, wireframe and rig-view ghost per theme (body, hand and group colours come from theme.js)
const SURFACE = { dark: ['#c9d0d9', '#4a525e', '#8fb4ff'], light: ['#c3cad4', '#2f3642', null] };
const TRACK_R = 2.35;
const CUT_MESH = -0.25, CUT_RIG = 2.15;   // scan-line height (m): below the feet = mesh, above the head = rig

const VS = /* glsl */`
  attribute float hand;
  varying vec3 vN;
  varying vec3 vView;
  varying float vHand;
  varying float vY;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = mv.xyz;
    vN = normalize(normalMatrix * normal);
    vHand = hand;
    vY = position.y;
    gl_Position = projectionMatrix * mv;
  }`;

const MESH_FS = /* glsl */`
  uniform vec3 uMesh;
  uniform vec3 uBody;
  uniform vec3 uHand;
  uniform vec3 uBg;
  uniform float uGlow;
  uniform float uFog;
  uniform float uTint;
  uniform float uAlpha;
  uniform float uDim;
  uniform float uCut;
  varying vec3 vN;
  varying vec3 vView;
  varying float vHand;
  varying float vY;
  void main() {
    if (vY < uCut) discard;
    vec3 n = normalize(vN);
    vec3 v = normalize(-vView);
    if (dot(n, v) < 0.0) n = -n;
    vec3 base = mix(uMesh, mix(uMesh, uHand, 0.22 * uTint), smoothstep(0.3, 0.8, vHand));
    float key = max(dot(n, normalize(vec3(0.35, 0.85, 0.55))), 0.0);
    float fill = max(dot(n, normalize(vec3(-0.7, 0.15, 0.45))), 0.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    float glow = mix(0.72, 1.0, uGlow);
    vec3 col = base * (0.34 + 0.78 * key + 0.2 * fill) * glow + uBody * rim * 0.14 * glow;
  #ifdef LIGHT
    col = mix(col, uBody, (1.0 - smoothstep(0.0, 0.06, vY - uCut)) * 0.9);
  #else
    col += uBody * (1.0 - smoothstep(0.0, 0.06, vY - uCut)) * 1.6;
  #endif
    col = mix(uBg, col, uDim);
    float d = length(vView);
    float fog = clamp(1.0 - exp(-uFog * d * d), 0.0, 1.0);
    gl_FragColor = vec4(mix(col, uBg, fog), uAlpha);
  }`;

const WIRE_FS = /* glsl */`
  uniform vec3 uWire;
  uniform vec3 uWireRig;
  uniform vec3 uBody;
  uniform float uAlpha;
  uniform float uAlphaRig;
  uniform float uCut;
  uniform float uFog;
  varying vec3 vView;
  varying float vY;
  void main() {
    float above = step(uCut, vY);
    float band = 1.0 - smoothstep(0.0, 0.08, abs(vY - uCut));
  #ifdef LIGHT
    vec3 c = mix(mix(uWireRig, uWire, above), uBody, band);
    float a = mix(uAlphaRig, uAlpha, above) + band * 0.6;
  #else
    vec3 c = mix(uWireRig, uWire, above) + uBody * band * 1.8;
    float a = mix(uAlphaRig, uAlpha, above) + band * 0.55;
  #endif
    float d = length(vView);
    float fog = clamp(1.0 - exp(-uFog * d * d), 0.0, 1.0);
    gl_FragColor = vec4(c, a * (1.0 - fog));
  }`;

const FLOOR_VS = /* glsl */`
  varying vec2 vXZ;
  varying vec3 vView;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vXZ = w.xz;
    vec4 mv = viewMatrix * w;
    vView = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

const FLOOR_FS = /* glsl */`
  uniform float uTime;
  uniform float uOmega;
  uniform float uR;
  uniform float uTrack;
  uniform vec3 uBody;
  uniform vec3 uBg;
  uniform vec2 uFeet[6];
  uniform int uN;
  uniform float uFade;
  uniform vec2 uSel;
  uniform float uSelK;
  uniform float uRip;
  varying vec2 vXZ;
  varying vec3 vView;
  float grid(float x) { float d = abs(fract(x - 0.5) - 0.5) / fwidth(x); return 1.0 - smoothstep(0.0, 1.2, d); }
  void main() {
    float r = length(vXZ);
    float a = atan(vXZ.y, vXZ.x);
    float rings = grid(r / 0.5) * 0.085;
    float spokes = grid(a / 6.2831853 * 48.0) * 0.05 * smoothstep(0.5, 1.4, r);
    float track = uTrack * (exp(-pow((r - uR) / 0.04, 2.0)) * 0.5 + exp(-pow((r - uR) / 0.32, 2.0)) * 0.08);
    float dash = uTrack * smoothstep(0.6, 0.95, fract((a + uTime * uOmega) / 6.2831853 * 60.0)) * exp(-pow((r - uR) / 0.07, 2.0)) * 0.5;
    float pool = exp(-r * r / 10.0) * 0.06;
    float shade = 0.0;
    for (int i = 0; i < 6; i++) { if (i >= uN) break; shade += exp(-dot(vXZ - uFeet[i], vXZ - uFeet[i]) / 0.05); }
  #ifdef LIGHT
    vec3 col = mix(uBg, uBody, clamp((rings + spokes + track + dash) * 1.1, 0.0, 1.0));
    col *= 1.0 - 0.3 * clamp(shade, 0.0, 1.0);
  #else
    vec3 col = uBg + uBody * (rings + spokes + track + dash + pool);
    col *= 1.0 - 0.6 * clamp(shade, 0.0, 1.0);
  #endif
    float ds = length(vXZ - uSel);
    float halo = uSelK * (exp(-pow((ds - 0.46) / 0.022, 2.0)) * 0.9 + exp(-pow((ds - 0.46) / 0.12, 2.0)) * 0.16 + exp(-ds * ds / 0.2) * 0.08);
    float rip = 0.0;
    if (uRip < 1.0) rip = exp(-pow((ds - (0.3 + 1.9 * uRip)) / 0.06, 2.0)) * (1.0 - uRip) * 0.9;
  #ifdef LIGHT
    col = mix(col, uBody, clamp(halo + rip, 0.0, 1.0));
  #else
    col += uBody * (halo + rip);
  #endif
    float d = length(vView);
    float fade = exp(-uFade * d * d) * smoothstep(9.0, 4.0, r);
    gl_FragColor = vec4(mix(uBg, col, fade), 1.0);
  }`;

function merge(geos) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const parts = geos.map((x) => x.attributes[name].array);
    const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  return g;
}

function arrowGeometry() {
  // a 280-degree arc with an arrowhead: the rotation glyph of the paper's figures, unit radius, axis +Z
  const arc = Math.PI * 1.55;
  const ring = new THREE.TorusGeometry(1, 0.075, 6, 44, arc).toNonIndexed();
  const head = new THREE.ConeGeometry(0.21, 0.48, 12).toNonIndexed();
  const tan = new THREE.Vector3(-Math.sin(arc), Math.cos(arc), 0);
  const end = new THREE.Vector3(Math.cos(arc), Math.sin(arc), 0).addScaledVector(tan, 0.16);
  head.applyMatrix4(new THREE.Matrix4().compose(end, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan), new THREE.Vector3(1, 1, 1)));
  return merge([ring, head]);
}

function barGeometry() {
  // double-headed bar along +Y from -0.5 to 0.5 (length and width controls)
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, 0.86, 8, 1, true).toNonIndexed();
  const up = new THREE.ConeGeometry(0.035, 0.07, 10).toNonIndexed();
  up.translate(0, 0.465, 0);
  const down = new THREE.ConeGeometry(0.035, 0.07, 10).toNonIndexed();
  down.rotateX(Math.PI); down.translate(0, -0.465, 0);
  return merge([shaft, up, down]);
}

export class Stage {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.mode = opts.mode || 'hero';
    this.opts = opts;
    this.walkers = [];
    this.selected = 0;
    this.view = 'mesh';
    this.viewK = 1;               // 1 = mesh, 0 = rig, follows the scan line
    this.cut = CUT_MESH;
    this.instant = false;
    this.groupHi = -1;
    this.hi = new Set();
    this.focus = 0;               // 0..1, animated: the selected walker stands out, the others recede
    this.focusOn = false;
    this.ripT = -1e9;
    this.playing = true;
    this.visible = true;
    this.clock = new THREE.Clock();
    this.t = 0;
    this.listeners = {};
    this.small = Math.min(window.innerWidth, window.innerHeight) < 560;
    this.readTheme();
  }

  // colours of the theme the canvas sits in (theme.js, --stage-bg in style.css)
  readTheme() {
    const P = pal(this.canvas), [mesh, wire, rigWire] = SURFACE[P.light ? 'light' : 'dark'];
    this.light = P.light;
    this.bg = new THREE.Color(getComputedStyle(this.canvas).getPropertyValue('--stage-bg').trim() || '#05070b');
    this.groups = P.groups.map((c) => new THREE.Color(c));
    this.C = {
      body: new THREE.Color(P.body), hand: new THREE.Color(P.hand), mesh: new THREE.Color(mesh), wire: new THREE.Color(wire),
      rigWire: new THREE.Color(rigWire || P.body), flex: this.groups[5],
    };
  }

  defines() { return this.light ? { LIGHT: '' } : {}; }

  // the theme changed: recolour everything already built
  setTheme() {
    this.readTheme();
    if (!this.renderer) return;
    this.applyRenderer();
    const set = (m, uniforms) => {
      m.defines = this.defines(); m.needsUpdate = true;
      for (const [k, v] of Object.entries(uniforms)) m.uniforms[k].value.copy(v);
    };
    set(this.floorMat, { uBody: this.C.body, uBg: this.bg });
    for (const w of this.walkers) {
      set(w.mat, { uMesh: this.C.mesh, uBody: this.C.body, uHand: this.C.hand, uBg: this.bg });
      set(w.wire, { uWire: this.C.wire, uWireRig: this.C.rigWire, uBody: this.C.body });
      for (const m of [w.arrows, w.bones, w.dots, w.flex]) if (m) this.glyphStyle(m.material);
    }
  }

  // a light stage keeps its background colour exact, so the canvas meets the page without a seam
  applyRenderer() {
    const r = this.renderer;
    r.toneMapping = this.light ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = this.light ? 1 : 1.12;
    r.setClearColor(this.bg, 1);
    this.scene.background = this.bg;
    if (this.bloom) this.bloom.enabled = !this.light;
  }

  // controls: additive light on a dark stage, opaque colour on a light one
  glyphStyle(m) {
    m.blending = this.light ? THREE.NormalBlending : THREE.AdditiveBlending;
    m.opacity = this.light ? 1 : 0.95;
    m.needsUpdate = true;
    return m;
  }

  on(evt, fn) { (this.listeners[evt] ||= []).push(fn); }
  emit(evt, ...a) { (this.listeners[evt] || []).forEach((fn) => fn(...a)); }

  async init() {
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.small ? 1.5 : 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.rotateSpeed = 0.55;
    this.controls.minPolarAngle = this.mode === 'solo' ? 0.9 : 1.05;
    this.controls.maxPolarAngle = 1.52;
    if (this.mode === 'solo') { this.controls.autoRotate = this.playing; this.controls.autoRotateSpeed = 1.0; }
    if (matchMedia('(pointer: coarse)').matches) this.controls.enabled = this.mode === 'solo';
    // OrbitControls sets touch-action: none, which traps vertical swipes on phones. Let the page
    // scroll vertically; horizontal drags still orbit where the controls are enabled.
    this.canvas.style.touchAction = 'pan-y pinch-zoom';

    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (!this.small && this.opts.bloom !== false) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.95, 0.45, 0.82);
      this.composer.addPass(this.bloom);
    }
    this.composer.addPass(new OutputPass());
    this.applyRenderer();

    this.floorMat = new THREE.ShaderMaterial({
      vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, defines: this.defines(),
      uniforms: {
        uTime: { value: 0 }, uOmega: { value: 0.45 }, uR: { value: this.mode === 'hero' ? TRACK_R : 0.95 },
        uTrack: { value: this.mode === 'hero' ? 1 : 0.6 },
        uBody: { value: this.C.body.clone() }, uBg: { value: this.bg.clone() },
        uFeet: { value: Array.from({ length: 6 }, () => new THREE.Vector2(99, 99)) }, uN: { value: 0 },
        uFade: { value: 0.003 },
        uSel: { value: new THREE.Vector2(99, 99) }, uSelK: { value: 0 }, uRip: { value: 2 },
      },
    });
    this.fogK = this.mode === 'hero' ? 0.0021 : 0.006;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    this.arrowGeo = arrowGeometry();
    this.barGeo = barGeometry();
    this.boneGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    this.dotGeo = new THREE.SphereGeometry(1, 10, 8);
    this.resize();
    new ResizeObserver(() => this.resize()).observe(this.canvas);
    if (this.mode === 'hero') {
      this.canvas.addEventListener('pointermove', (e) => this.hover(e));
      this.canvas.addEventListener('pointerdown', (e) => { this.down = [e.clientX, e.clientY]; });
      this.canvas.addEventListener('click', (e) => this.pick(e));
    }
    new IntersectionObserver((es) => { this.visible = es[0].isIntersecting; }).observe(this.canvas);

    this.manifest = await loadManifest();
    this.topo = await loadTopology(this.manifest);
    const order = this.opts.order || this.manifest.walkers.map((_, i) => i);
    const count = this.mode === 'solo' ? 1 : (this.small ? 3 : Math.min(this.opts.count || 5, order.length));
    this.omega = 0;
    this.renderer.setAnimationLoop(() => this.frame());
    for (let k = 0; k < count; k++) {
      const w = await loadWalker(this.manifest, this.topo, order[k]);
      this.addWalker(w, k, count);
      this.emit('walker', this.walkers.length - 1, w);
    }
    this.emit('ready');
  }

  addWalker(data, slot, count) {
    const { N, faces, hand } = this.topo;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('hand', new THREE.BufferAttribute(hand, 1));
    g.setIndex(new THREE.BufferAttribute(faces, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4);
    const fog = { value: this.fogK };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: MESH_FS, defines: this.defines(), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      uniforms: {
        uAlpha: { value: 1 }, uDim: { value: 1 }, uCut: { value: CUT_MESH },
        uMesh: { value: this.C.mesh.clone() }, uBody: { value: this.C.body.clone() }, uHand: { value: this.C.hand.clone() },
        uBg: { value: this.bg.clone() }, uGlow: { value: slot === this.selected ? 1 : 0 }, uFog: fog,
        uTint: { value: this.opts.groupColors ? 0 : 1 },
      },
    });
    const wire = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: WIRE_FS, defines: this.defines(), wireframe: true, transparent: true, depthWrite: false,
      uniforms: {
        uFog: fog, uWire: { value: this.C.wire.clone() }, uWireRig: { value: this.C.rigWire.clone() }, uBody: { value: this.C.body.clone() },
        uAlpha: { value: 0.12 }, uAlphaRig: { value: 0.014 }, uCut: { value: CUT_MESH },
      },
    });
    const holder = new THREE.Group();
    const mesh = new THREE.Mesh(g, mat);
    mesh.renderOrder = 0;
    holder.add(mesh);
    const wireMesh = new THREE.Mesh(g, wire);
    wireMesh.renderOrder = 1;
    holder.add(wireMesh);
    const inst = (geo, n) => {
      const mat = this.glyphStyle(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false }));
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      m.frustumCulled = false;
      m.renderOrder = 2;
      holder.add(m);
      return m;
    };
    const arrows = inst(this.arrowGeo, GLYPHS.length);
    const bones = inst(this.boneGeo, BONES.length);
    const dots = inst(this.dotGeo, GLYPHS.length);
    const flex = this.opts.flex ? inst(this.barGeo, FLEX.length) : null;
    this.scene.add(holder);
    const phase0 = (slot / Math.max(1, count)) * Math.PI * 2 + 0.35;
    this.walkers.push({
      data, mat, wire, mesh, holder, arrows, bones, dots, flex, g, phase0, appear: 0, tOff: slot * 7.3,
      spin: new Float32Array(GLYPHS.length).map((_, i) => i * 1.7),
    });
    this.omega = this.walkers.reduce((s, w) => s + w.data.speed, 0) / this.walkers.length / TRACK_R;
    this.floorMat.uniforms.uN.value = this.walkers.length;
  }

  // mesh <-> rig: a scan line sweeps up the walkers (mesh to rig) or down (rig to mesh)
  setView(v, { instant = false } = {}) {
    this.view = v;
    if (instant) this.instant = true;
  }
  setGroupHighlight(g) { this.groupHi = g; }
  setHighlight(names) { this.hi = new Set(names || []); }
  setPlaying(p) {
    this.playing = p;
    if (this.controls && this.mode === 'solo') this.controls.autoRotate = p;
  }
  // user selection focuses the walker; selecting it again (or clicking the empty floor) releases
  select(i, user = true) {
    if (i < 0 || i >= this.walkers.length) return;
    if (user) {
      if (i === this.selected && this.focusOn) this.focusOn = false;
      else { this.focusOn = true; this.ripT = this.t; }
    }
    this.selected = i;
    this.emit('select', i, this.walkers[i].data, this.focusOn);
  }
  clearFocus() {
    if (!this.focusOn) return;
    this.focusOn = false;
    this.emit('select', this.selected, this.walkers[this.selected].data, false);
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h || !this.renderer) return;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = this.mode === 'hero' ? 26 : 28;
    this.fitCamera(w, h);
  }

  // Place the camera so the walkers fill the free band of the canvas (below the hero text),
  // using a lens shift (view offset) rather than tilting the view.
  fitCamera(W, H) {
    const band = this.opts.frame ? this.opts.frame() : { top: 0, bottom: H };
    const bandH = Math.max(120, band.bottom - band.top), cy = (band.top + band.bottom) / 2;
    const hero = this.mode === 'hero';
    const phi = hero ? 0.19 : 0.16, ty = 0.86, yaw = hero ? 0 : 0.95;
    const R = (hero ? TRACK_R : 0) + (hero ? 0.38 : 0.5);
    const pts = [];
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      for (const y of [0, 1.82]) pts.push(new THREE.Vector3(R * Math.cos(a), y, R * Math.sin(a)));
    }
    const cam = this.camera;
    cam.clearViewOffset();
    let D = hero ? 12 : 4.2, box;
    const place = () => {
      cam.position.set(D * Math.cos(phi) * Math.sin(yaw), ty + D * Math.sin(phi), D * Math.cos(phi) * Math.cos(yaw));
      cam.lookAt(0, ty, 0);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) {
        const q = p.clone().project(cam);
        const x = (q.x * 0.5 + 0.5) * W, y = (-q.y * 0.5 + 0.5) * H;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      box = { x0, x1, y0, y1 };
    };
    for (let it = 0; it < 5; it++) {
      place();
      const sc = Math.max((box.y1 - box.y0) / (bandH * 0.96), (box.x1 - box.x0) / (W * 0.96));
      D *= Math.pow(sc, 0.95);
    }
    place();
    const dy = cy - (box.y0 + box.y1) / 2;
    cam.setViewOffset(W, H, 0, -dy, W, H);
    this.controls.target.set(0, ty, 0);
    this.fogK = (hero ? 0.3 : 0.1) / (D * D);
    this.floorMat.uniforms.uFade.value = 0.43 / (D * D);
  }

  screenOf(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-p.y * 0.5 + 0.5) * this.canvas.clientHeight, z: p.z };
  }

  nearestWalker(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    let best = -1, bd = 1e9;
    this.walkers.forEach((w, i) => {
      const top = this.screenOf(w.holder.localToWorld(new THREE.Vector3(0, 1.75, 0)));
      const bot = this.screenOf(w.holder.localToWorld(new THREE.Vector3(0, 0, 0)));
      const half = Math.max(18, Math.abs(bot.y - top.y) * 0.22);
      if (y > top.y - 10 && y < bot.y + 10 && Math.abs(x - (top.x + bot.x) / 2) < half && bot.z < bd) { bd = bot.z; best = i; }
    });
    return best;
  }

  hover(e) { this.canvas.style.cursor = this.nearestWalker(e) >= 0 ? 'pointer' : 'grab'; }
  pick(e) {
    if (this.down && Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]) > 6) return;   // an orbit drag
    const i = this.nearestWalker(e);
    if (i >= 0) this.select(i); else this.clearFocus();
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.visible) {
      // off screen: keep the clock running for listeners (the joint-angle scope) without rendering
      if (this.playing) this.t += dt;
      const w = this.walkers[this.selected];
      if (w && this.manifest) this.emit('tick', w, ((this.t + w.tOff) * this.manifest.fps) % w.data.frames, this.selected);
      return;
    }
    this.step(dt);
    this.composer.render();
  }

  step(dt) {
    this.controls.update();
    if (this.playing) this.t += dt;
    const t = this.t;
    const cutTo = this.view === 'mesh' ? CUT_MESH : CUT_RIG;
    if (this.instant) { this.cut = cutTo; this.instant = false; }
    else { const sp = 2.3 * dt; this.cut += Math.max(-sp, Math.min(sp, cutTo - this.cut)); }
    this.viewK = 1 - Math.min(1, Math.max(0, (this.cut - CUT_MESH) / (CUT_RIG - CUT_MESH)));
    this.focus += ((this.focusOn ? 1 : 0) - this.focus) * Math.min(1, dt * 4);
    this.floorMat.uniforms.uTime.value = t;
    this.floorMat.uniforms.uOmega.value = this.mode === 'hero' ? this.omega : 0.35;
    const fps = this.manifest ? this.manifest.fps : 30;
    this.walkers.forEach((w, i) => {
      const d = w.data, L = d.frames;
      const f = ((t + w.tOff) * fps) % L;
      const f0 = Math.floor(f), f1 = (f0 + 1) % L, a = f - f0;
      const att = w.g.attributes;
      lerpFrame(att.position.array, d.pos, f0, f1, a);
      lerpFrame(att.normal.array, d.nrm, f0, f1, a);
      att.position.needsUpdate = true; att.normal.needsUpdate = true;
      if (this.mode === 'hero') {
        const th = w.phase0 + this.omega * t;
        w.holder.position.set(TRACK_R * Math.cos(th), 0, TRACK_R * Math.sin(th));
        w.holder.rotation.y = -th - Math.PI / 2;
      }
      w.appear = Math.min(1, w.appear + dt * 1.2);
      w.holder.scale.setScalar(0.94 + 0.06 * easeOut(w.appear));
      const u = w.mat.uniforms;
      const sel = this.mode === 'solo' || i === this.selected ? 1 : 0;
      const dimK = sel ? 1 : 1 - 0.66 * this.focus;
      u.uDim.value = dimK;
      if (i === this.selected) this.floorMat.uniforms.uSel.value.set(w.holder.position.x, w.holder.position.z);
      u.uGlow.value += (sel - u.uGlow.value) * Math.min(1, dt * 4);
      u.uFog.value = this.fogK;
      const k = this.viewK;
      w.mesh.visible = this.cut < 2.05;
      u.uCut.value = this.cut;
      const wu = w.wire.uniforms;
      wu.uCut.value = this.cut;
      wu.uAlpha.value = (0.1 + 0.08 * u.uGlow.value) * (0.3 + 0.7 * dimK) * (this.light ? 0.55 : 1);
      wu.uAlphaRig.value = (this.light ? 0.035 : 0.014) * (0.3 + 0.7 * dimK);
      w.bones.visible = k < 0.98;
      w.dots.visible = k < 0.98 || (this.hi.size > 0 && i === this.selected);
      this.updateRig(w, f0, f1, a, dt, 1 - k, dimK);
      this.floorMat.uniforms.uFeet.value[i].set(w.holder.position.x, w.holder.position.z);
      if (i === this.selected) this.emit('tick', w, f, i);
    });
    this.floorMat.uniforms.uSelK.value = this.mode === 'hero' ? this.focus : 0;
    this.floorMat.uniforms.uRip.value = this.mode === 'hero' ? (t - this.ripT) / 1.2 : 2;
  }

  colorOf(gl, out) {
    if (this.opts.groupColors) return out.copy(this.groups[gl.group]);
    return out.copy(gl.kind === 'hand' ? this.C.hand : this.C.body);
  }

  // Colour of a control at intensity k (1 = its full colour). Dark stage: k scales additive light, and
  // bloom picks up k > 1. Light stage: full colour from k = 0.5, deepening a little above 1; dimmed
  // controls (k < 0.5: other walkers in focus mode, other groups, other lanes) fade toward the background.
  tone(out, k) {
    if (!this.light) return out.multiplyScalar(k);
    if (k < 0.5) return out.lerp(this.bg, 1 - Math.max(0, k) / 0.5);
    return k > 1 ? out.multiplyScalar(Math.max(0.72, 1 - 0.1 * (k - 1))) : out;
  }

  updateRig(w, f0, f1, a, dt, rigK, dimK = 1) {
    const d = w.data, G = d.G, n = GLYPHS.length;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion();
    const s = new THREE.Vector3(), p = new THREE.Vector3(), dir = new THREE.Vector3();
    const zAx = new THREE.Vector3(0, 0, 1), yAx = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const A = [0, 0, 0], B = [0, 0, 0];
    const pos = (spec, out) => {   // interpolated weighted-joint position
      at(d.J, G, f0, spec, A); at(d.J, G, f1, spec, B);
      return out.set(A[0] + (B[0] - A[0]) * a, A[1] + (B[1] - A[1]) * a, A[2] + (B[2] - A[2]) * a);
    };
    const pa = new THREE.Vector3(), pb = new THREE.Vector3();
    const glow = (0.45 + 0.55 * w.mat.uniforms.uGlow.value) * dimK;
    const grpHi = this.groupHi;
    const selected = this.mode === 'solo' || w === this.walkers[this.selected];
    const anyHot = selected && this.hi.size > 0;
    const pulse = 1 + 0.22 * Math.sin(this.t * 7);
    for (let i = 0; i < n; i++) {
      const g = GLYPHS[i];
      pos(g.at, p); pos(g.from, pa); pos(g.to, pb);
      dir.subVectors(pb, pa).normalize();
      const act = d.activity[f0 * n + i] * (1 - a) + d.activity[f1 * n + i] * a;
      const hot = selected && this.hi.has(g.name);
      const dim = grpHi >= 0 && g.group !== grpHi;
      const quiet = anyHot && !hot ? 0.3 : 1;
      if (this.playing) w.spin[i] += dt * (0.5 + 5.0 * act);
      q.setFromUnitVectors(zAx, dir).multiply(qs.setFromAxisAngle(zAx, w.spin[i]));
      s.setScalar(g.r * (0.92 + 0.2 * act) * (hot ? (g.kind === 'hand' ? 4.2 : 2.3) : 1) * (this.opts.arrowScale || 1));
      m.compose(p, q, s);
      w.arrows.setMatrixAt(i, m);
      this.tone(this.colorOf(g, col), (hot ? 3.2 : (0.55 + 1.0 * act) * quiet) * glow * (dim ? 0.1 : 1));
      w.arrows.setColorAt(i, col);
      // joint dots: rig view only, except a pulsing glow on highlighted controls
      s.setScalar(hot ? (g.kind === 'hand' ? 0.022 : 0.036) * pulse : (g.kind === 'hand' ? 0.008 : 0.022) * rigK);
      m.compose(p, q.identity(), s);
      w.dots.setMatrixAt(i, m);
      this.tone(this.colorOf(g, col), (hot ? 2.6 : 1.4 * quiet) * glow * (dim ? 0.15 : 1));
      w.dots.setColorAt(i, col);
    }
    BONES.forEach((b, i) => {
      pos(b.a, pa); pos(b.b, pb);
      dir.subVectors(pb, pa);
      const len = dir.length();
      p.addVectors(pa, pb).multiplyScalar(0.5);
      q.setFromUnitVectors(yAx, dir.normalize());
      const r = (b.kind === 'hand' ? 0.005 : 0.0135) * rigK;
      s.set(r, len, r);
      m.compose(p, q, s);
      w.bones.setMatrixAt(i, m);
      this.tone(col.copy(b.kind === 'hand' ? this.C.hand : this.C.body), 1.35 * glow * (grpHi >= 0 ? 0.25 : 1));
      w.bones.setColorAt(i, col);
    });
    if (w.flex) {
      // walker frame: +X forward, +Y up, +Z to the walker's right
      FLEX.forEach((fm, i) => {
        pos(fm.a, pa); pos(fm.b, pb);
        pa.x += fm.offset[0]; pa.y += fm.offset[1]; pa.z += fm.offset[2];
        pb.x += fm.offset[0]; pb.y += fm.offset[1]; pb.z += fm.offset[2];
        dir.subVectors(pb, pa);
        const len = dir.length();
        p.addVectors(pa, pb).multiplyScalar(0.5);
        q.setFromUnitVectors(yAx, dir.normalize());
        s.set(1, len, 1);
        m.compose(p, q, s);
        w.flex.setMatrixAt(i, m);
        const on = grpHi < 0 || grpHi === 5;
        this.tone(col.copy(this.C.flex), (grpHi === 5 ? 2.0 : 1.1) * (on ? 1 : 0.12));
        w.flex.setColorAt(i, col);
      });
      w.flex.instanceMatrix.needsUpdate = true;
      w.flex.instanceColor.needsUpdate = true;
    }
    for (const k of ['arrows', 'dots', 'bones']) {
      w[k].instanceMatrix.needsUpdate = true;
      w[k].instanceColor.needsUpdate = true;
    }
  }

  // world-space position of a weighted joint spec of a walker (for the HUD)
  jointWorld(w, f, spec) {
    const d = w.data, L = d.frames, f0 = Math.floor(f) % L, f1 = (f0 + 1) % L, a = f - Math.floor(f);
    const A = at(d.J, d.G, f0, spec, [0, 0, 0]), B = at(d.J, d.G, f1, spec, [0, 0, 0]);
    return w.holder.localToWorld(new THREE.Vector3(A[0] + (B[0] - A[0]) * a, A[1] + (B[1] - A[1]) * a, A[2] + (B[2] - A[2]) * a));
  }
}

function lerpFrame(out, src, f0, f1, a) {
  const n = out.length, o0 = f0 * n, o1 = f1 * n, b = 1 - a;
  for (let i = 0; i < n; i++) out[i] = src[o0 + i] * b + src[o1 + i] * a;
}

function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
