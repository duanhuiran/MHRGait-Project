// Drawing colours for the canvas, SVG and WebGL parts, per theme. CSS sets --scheme (dark by default,
// light under data-theme="light"), so every drawing asks for the scheme of the element it draws into.
export const schemeOf = (el) =>
  (getComputedStyle(el || document.documentElement).getPropertyValue('--scheme').trim() === 'light' ? 'light' : 'dark');

export const PALETTES = {
  dark: {
    light: false,
    body: '#3d8bff', bodyText: '#8dbbff', hand: '#ff7a2e', handText: '#ffb07c',
    bodyRGB: '61,139,255', handRGB: '255,122,46',
    // joint-angle scope
    scope: {
      tick: 'rgba(255,255,255,0.07)', sep: 'rgba(255,255,255,0.05)',
      future: [0.1, 0.26], fill: [0.03, 0.3, 0.16], stroke: [0.28, 0.95], glow: 10,
      label: ['#eef2f7', '#4c5664', '#aab4c2'], key: ['#3a424e', '#6f7b8b'], value: ['#4c5664', '#d5dbe4'],
      head: 'rgba(255,255,255,0.8)', headGlow: 'rgba(141,187,255,0.9)',
    },
    // mesh / rig toggle thumb
    seg: { mesh: [238, 242, 247], rig: [61, 139, 255], ring: ['238, 242, 247', '141, 187, 255'], glow: [6, 16, 0.15, 0.55] },
    charts: {
      ours: '#3d8bff', oursLight: '#8dbbff', base: '#3a4352', baseHi: '#8f9bad', base2: '#2b323d', base2Key: '#5d6878',
      link: 'rgba(141,187,255,0.55)', ring: '#cfe1ff', bubbleRing: '#d6e6ff', oursLabel: '#cfe1ff',
      glow: 'drop-shadow(0 0 10px rgba(61,139,255,0.45))', glowHi: 'drop-shadow(0 0 10px rgba(61,139,255,0.8))',
      glowBubble: 'drop-shadow(0 0 12px rgba(61,139,255,0.9))',
      eq: '#6f7b8b', series: ['#8dbbff', '#5ad1e6'], hollow: '#0e131b', marker: '#ffffff', markerOpacity: 0.35,
      silh: '#d8dde5', silhOpacity: [0.75, 0.8], baseline: 'rgba(255,255,255,0.15)', onSilh: '#0a0d12', mhrLabel: '#8dbbff',
      median: '#fff',
    },
    subjects: ['#3d8bff', '#ff7a2e', '#4cc38a', '#ff5c8a', '#ffd84d', '#b892ff', '#5ad1e6', '#ff9e6b', '#9aa6ff', '#e7e9ee'],
    families: { skel: '#8ec5e8', map: '#b08bd6', silh: '#e3b74f', rgb: '#e0736e', multi: '#6dbf8f', mhr: '#3d8bff' },
    // the eight anatomical groups, close to the group colours of the paper's Fig. 3
    groups: ['#ff4f7e', '#3fbf6f', '#a8df6e', '#ffb054', '#ff9ec8', '#b892ff', '#ffd84d', '#9aa6ff'],
  },
  light: {
    light: true,
    body: '#2a6ae3', bodyText: '#1f5fd1', hand: '#e8611a', handText: '#bd4b0b',
    bodyRGB: '42,106,227', handRGB: '232,97,26',
    scope: {
      tick: 'rgba(15,23,42,0.08)', sep: 'rgba(15,23,42,0.07)',
      future: [0.12, 0.3], fill: [0.04, 0.22, 0.12], stroke: [0.3, 1], glow: 0,
      label: ['#1d1d1f', '#b3b9c3', '#4d5562'], key: ['#c3c8d0', '#7a8290'], value: ['#b3b9c3', '#1d1d1f'],
      head: 'rgba(29,29,31,0.75)', headGlow: 'rgba(0,0,0,0)',
    },
    seg: { mesh: [29, 29, 31], rig: [42, 106, 227], ring: ['29, 29, 31', '42, 106, 227'], glow: [2, 8, 0.12, 0.3] },
    charts: {
      ours: '#2a6ae3', oursLight: '#9dbcf3', base: '#b9c0ca', baseHi: '#8a94a5', base2: '#dde1e7', base2Key: '#c3c9d2',
      link: 'rgba(42,106,227,0.35)', ring: '#ffffff', bubbleRing: '#ffffff', oursLabel: '#1f5fd1',
      glow: 'drop-shadow(0 3px 6px rgba(42,106,227,0.25))', glowHi: 'drop-shadow(0 2px 6px rgba(42,106,227,0.45))',
      glowBubble: 'drop-shadow(0 3px 8px rgba(42,106,227,0.4))',
      eq: '#8a94a5', series: ['#2a6ae3', '#08819c'], hollow: '#ffffff', marker: '#1d1d1f', markerOpacity: 0.3,
      silh: '#b4bcc8', silhOpacity: [1, 1], baseline: 'rgba(15,23,42,0.18)', onSilh: '#1d1d1f', mhrLabel: '#1f5fd1',
      median: '#1d1d1f',
    },
    // the hue order of the dark set, in steps that read on white
    subjects: ['#2a6ae3', '#eb6834', '#1baf7a', '#e34948', '#eda100', '#6250d6', '#0b8aa6', '#a0612e', '#e87ba4', '#3d4452'],
    // Okabe-Ito hues (colour-blind safe); ours stays the page blue
    families: { skel: '#56b4e9', map: '#cc79a7', silh: '#e69f00', rgb: '#d55e00', multi: '#009e73', mhr: '#2a6ae3' },
    // the hues of the paper's Fig. 3 groups, deepened to read on white
    groups: ['#c2255c', '#2b8a3e', '#86b817', '#e07b00', '#e64f9a', '#9c4dd6', '#c99a00', '#5c6bdf'],
  },
};

export const pal = (el) => PALETTES[schemeOf(el)];
