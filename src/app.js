
(function () {
'use strict';
if (!window.THREE) {
  document.getElementById('boot').textContent = 'The 3D engine could not load. Check your connection and reload the page.';
  return;
}
const T = THREE;
T.ColorManagement.legacyMode = false;

const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const deg = Math.PI / 180;
const clone = (o) => JSON.parse(JSON.stringify(o));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function getPath(o, p) { return p.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
function setPath(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]]; a[ks[ks.length - 1]] = v; }
function deepMerge(base, over) {
  for (const k in over) {
    const v = over[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) base[k] = deepMerge(base[k] && typeof base[k] === 'object' ? base[k] : {}, v);
    else base[k] = Array.isArray(v) ? clone(v) : v;
  }
  return base;
}
function hexRGB(h) {
  h = String(h || '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16) || 0;
  return new T.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}
function luminance(hex) { const v = hexRGB(hex); return 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z; }
// localStorage throws in private windows and sandboxed previews; settings then simply don't persist
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
};

const DEFAULTS = {
  device: { type: 'phone', finish: 'cosmicOrange', orient: 'portrait', rotX: 0, rotY: -22, rotZ: 0, posX: 0, posY: 0, scale: 1, color: '#2f7d6b', menuBar: false, dock: false, browser: false, address: 'yourproduct.com', deckDark: false, winSize: 0.88, lid: 112, fold: 180, foldBlur: 'auto', sample: 'app', glare: 0.55, grain: 0.6, bright: 1, fit: 'crop', mediaX: 0.5, scroll: 0,
    island: true, corners: null, screenRadius: 0.12, fingers: true, screenKey: null, statusBar: false, statusTone: 'dark', radius: 0.06, border: 0.025, cropL: 0, cropR: 0, cropT: 0, cropB: 0 },
  camera: { yaw: 0, pitch: 6, roll: 0, zoom: 1, panX: 0, panY: 0, fov: 30 },
  surface: { type: 'none', reflect: 1, time: 'day' },
  light: { preset: 'studio', keyAz: 35, keyEl: 42, keyInt: 1.7, keyColor: '#fff3e6', env: 1, envRot: 0, floor: false, shadow: 0.35, soft: 14, contact: true, screen: 1 },
  lens: { mode: 'none', auto: true, focus: 6, range: 0.08, falloff: 0.9, blur: 14, boost: 0.6, shape: 'circle',
    tiltPos: 0.5, tiltWidth: 0.2, tiltFeather: 0.25, tiltAngle: 0, radCX: 0.5, radCY: 0.5, radSharp: 0.22, radFeather: 0.35, dirAngle: 0 },
  fx: { exposure: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, tone: 'soft', bloom: 0, bloomTh: 0.85, bloomRad: 1, grain: 0, grainSize: 1.4, sharpen: 0, sharpenRad: 1, vignette: 0, vignetteSoft: 0.5, ca: 0,
    fisheye: 0, pixel: 0, pixelSize: 4, leak: 0, leakAngle: 40, leakColor: '#ffb36b', fade: 0, list: [{ type: 'colour', on: true }] },
  bg: { mode: 'preset', preset: 'airy', gallery: 'sky', c1: '#e3e6ea', c2: '#b7bec8', angle: 180, blur: 0, dim: 0, move: { kind: 'silk', dark: false, color: '#5b7cff', speed: 1, amount: 0.75 } },
  tl: { duration: 6, tracks: {}, ease: 'inout', loop: true, autokey: false },
  out: { kind: 'image', format: 'png', orient: 'landscape', size: '1920x1080', aspect: '1920:1080', cw: 1920, ch: 1080, quality: 0.92, vformat: 'mp4', vq: 'med', fps: 30, mblur: 'off', transparent: false, preview: 'auto' },
  shots: [],
  pair: { on: false, type: 'iphone18pro', finish: 'silver18', color: '#2f7d6b', x: 1, z: 0.5, rotY: 10, size: 1, lid: 112, orient: 'portrait', fit: 1 },
  media: { screen: null, screen2: null, bg: null, photo: null }
};

// the scene a new visitor meets
const FIRST = { device: { type: 'phone', finish: 'cosmicOrange', rotY: -24 }, camera: { pitch: 8, zoom: 0.94 }, light: { shadow: 0.45, floor: true }, surface: { type: 'marble' }, bg: { mode: 'preset', preset: 'dawn' } };

// finishes: frame metal colour, back colour, and band colour where relevant
const FINISHES = {
  cosmicOrange: { label: 'Cosmic Orange', frame: '#d57a42', back: '#c9733f' }, deepBlue: { label: 'Deep Blue', frame: '#394461', back: '#3c4764' }, silverPro: { label: 'Silver', frame: '#d6d7d9', back: '#d9dadc' },
  black17: { label: 'Black', frame: '#3b3c3e', back: '#303133' }, white17: { label: 'White', frame: '#e3e2de', back: '#f1f0ec' }, mist: { label: 'Mist Blue', frame: '#a6b8cb', back: '#b6c6d7' }, sage: { label: 'Sage', frame: '#a5b199', back: '#b5c0a9' }, lavender: { label: 'Lavender', frame: '#c3b8d6', back: '#d0c7e0' },
  spaceBlack: { label: 'Space Black', frame: '#2c2d30', back: '#242528' }, cloud: { label: 'Cloud White', frame: '#eae9e5', back: '#f3f2ee' }, lightGold: { label: 'Light Gold', frame: '#dfcead', back: '#eadfc6' }, sky: { label: 'Sky Blue', frame: '#c2d5e5', back: '#d2e1ed' },
  // Galaxy S26 Ultra colours, sampled from Samsung's product renders (Pink Gold and Silver Shadow are Samsung.com only)
  s26Black: { label: 'Black', frame: '#3a3c40', back: '#2a2d32' }, s26White: { label: 'White', frame: '#d9d9dc', back: '#eaeaed' }, s26Sky: { label: 'Sky Blue', frame: '#b4c4d1', back: '#c6d8e4' },
  s26Violet: { label: 'Cobalt Violet', frame: '#5a5a78', back: '#4c4c66' }, s26PinkGold: { label: 'Pink Gold', frame: '#e2cfc0', back: '#efdfd3' }, s26SilverShadow: { label: 'Silver Shadow', frame: '#8e8f93', back: '#a1a1a3' },
  tBlack: { label: 'Titanium Black', frame: '#3c3d40', back: '#2d2e31' }, silverBlue: { label: 'Silverblue', frame: '#a8b3c2', back: '#b7c1ce' }, whiteSilver: { label: 'White Silver', frame: '#dbdbd9', back: '#e5e5e2' }, cobalt: { label: 'Cobalt Violet', frame: '#5e5087', back: '#6d5f97' },
  obsidian: { label: 'Obsidian', frame: '#3b3d40', back: '#2c2e31' }, porcelain: { label: 'Porcelain', frame: '#e5ded2', back: '#ebe5db' }, moonstone: { label: 'Moonstone', frame: '#8995a4', back: '#96a1af' }, jade: { label: 'Jade', frame: '#c4d5bf', back: '#cfdeca' },
  spaceBlackMac: { label: 'Space Black', frame: '#2f3033', back: '#2f3033' }, silverMac: { label: 'Silver', frame: '#d5d6d8', back: '#dedfe1' },
  natural: { label: 'Natural Titanium', frame: '#b7b0a4', back: '#b7b0a4', band: '#ff6a2b' }, blackTi: { label: 'Black Titanium', frame: '#2c2c2e', back: '#2c2c2e', band: '#1e1f22' },
  graphite: { label: 'Graphite', frame: '#5d5f63', back: '#3b3d41', band: '#2b2e33' }, silver: { label: 'Silver', frame: '#d9dbde', back: '#eceef0', band: '#cfd3d8' },
  ivory: { label: 'Ivory', frame: '#e7e1d5', back: '#f3efe7', band: '#e2d9c8' }, midnight: { label: 'Midnight', frame: '#2a2d33', back: '#1d2026', band: '#1d2026' },
  // iPhone 18 Pro: aluminium body with a glass window under the camera plateau
  burgundy: { label: 'Burgundy', frame: '#5b363d', back: '#4c2d33' }, glacier: { label: 'Glacier', frame: '#b6c3d5', back: '#b2bed0' },
  silver18: { label: 'Silver', frame: '#e2e2e1', back: '#dfdfdd' }, black18: { label: 'Black', frame: '#2a2a2c', back: '#232325' },
  // iPhone Duo: titanium frame and hinge, Ceramic Shield back
  starWhite: { label: 'Star White', frame: '#cac8c2', back: '#f0efed' }, nightSky: { label: 'Night Sky', frame: '#323d4f', back: '#4d535f' },
  // iPad Air
  blueAir: { label: 'Blue', frame: '#b9cdce', back: '#b9cdce' }, purpleAir: { label: 'Purple', frame: '#cec6d2', back: '#cec6d2' },
  starlightAir: { label: 'Starlight', frame: '#d3ccc4', back: '#d3ccc4' }, spaceGrayAir: { label: 'Space Gray', frame: '#6f6e71', back: '#6f6e71' },
  // MacBook Air
  skyBlue: { label: 'Sky Blue', frame: '#c9d4da', back: '#c9d4da' }, starlightMac: { label: 'Starlight', frame: '#d9d2c8', back: '#d9d2c8' }, midnightMac: { label: 'Midnight', frame: '#363d47', back: '#363d47' },
  // MacBook Neo: keycaps, legends and keyboard well are tinted to the finish
  citrus: { label: 'Citrus', frame: '#e3df8c', back: '#e3df8c', key: '#f6f3bf', legend: '#7c7b62', well: '#d6d283' },
  blush: { label: 'Blush', frame: '#e3cdcc', back: '#e3cdcc', key: '#f0dcdd', legend: '#8c7b7c', well: '#d6c0bf' },
  indigo: { label: 'Indigo', frame: '#56627c', back: '#56627c', key: '#828da7', legend: '#e3e7f0', well: '#4c576d' },
  silverNeo: { label: 'Silver', frame: '#d6d7d9', back: '#d6d7d9', key: '#eeeff1', legend: '#7d8086', well: '#c9cacc' },
  asShot: { label: 'As photographed', frame: '#808080', back: '#808080' }
};

// Any colour you like, in brushed metal: the parts that are always a shade darker or lighter follow it
const canPaint = (t) => !!DEVICES[t].satin || PHONES.includes(t);
function finishOf(d = state.device) {
  if (d.finish !== 'custom') return FINISHES[d.finish] || FINISHES.graphite;
  const c = hexRGB(d.color), hex = (v) => '#' + ['x', 'y', 'z'].map((k) => Math.round(clamp(v[k], 0, 1) * 255).toString(16).padStart(2, '0')).join(''), to = (t, k) => hex({ x: lerp(c.x, t, k), y: lerp(c.y, t, k), z: lerp(c.z, t, k) });
  return Object.assign({ label: 'Your colour', frame: d.color, back: to(1, 0.05), band: to(0, 0.35) }, d.type === 'neo' ? { key: to(1, 0.42), legend: luminance(d.color) > 0.42 ? to(0, 0.55) : to(1, 0.9), well: to(0, 0.08) } : null);
}

/* panels: [azimuth°, elevation°, width, height, intensity, colour] */
const LIGHTS = {
  studio: { label: 'Studio', sky: '#9aa1aa', ground: '#26292e', panels: [[40, 32, 7, 5, 6, '#ffffff'], [-75, 12, 4, 7, 2.2, '#eef2ff'], [0, 82, 9, 3, 3, '#ffffff'], [178, 18, 3, 8, 4, '#ffffff']], key: { az: 35, el: 42, int: 1.7, color: '#fff3e6' } },
  soft: { label: 'Soft', sky: '#d4d8de', ground: '#7c818a', panels: [[30, 30, 12, 8, 1.75, '#ffffff'], [-60, 25, 10, 8, 1.3, '#ffffff'], [0, 85, 12, 12, 1.25, '#ffffff']], key: { az: 25, el: 55, int: 1.1, color: '#ffffff' } },
  dramatic: { label: 'Dramatic', sky: '#1c1d22', ground: '#060607', panels: [[115, 14, 2.4, 10, 12, '#ffffff'], [-120, 20, 2, 8, 5, '#d8e4ff'], [176, 24, 13, 3.4, 0.55, '#dfe6ff']], key: { az: -48, el: 30, int: 2.6, color: '#ffffff' } },
  sunset: { label: 'Golden', sky: '#e9a56c', ground: '#3b2a2d', panels: [[70, 6, 10, 3, 9, '#ffb36b'], [-100, 30, 6, 6, 1.5, '#8fa6ff']], key: { az: 70, el: 14, int: 2.2, color: '#ffbf8a' } },
  deskDay: { hidden: true, label: 'Sunny day', sky: '#c3ccd6', ground: '#7d6654', panels: [[180, 20, 14, 8, 3.4, '#eaf2ff'], [28, 44, 9, 6, 1.7, '#ffffff'], [-62, 24, 5, 7, 1.1, '#fff6ea']], key: { az: -123, el: 35, int: 3, color: '#fff0d8' } },
  deskGold: { hidden: true, label: 'Golden hour', sky: '#a98a78', ground: '#4d3527', panels: [[180, 13, 14, 6, 4.2, '#ffae68'], [30, 42, 9, 6, 1.0, '#ffe3cc'], [-62, 24, 5, 7, 0.7, '#ffd9b8']], key: { az: -122, el: 22, int: 3.6, color: '#ffbd84' } },
  deskNight: { hidden: true, label: 'Rainy night', sky: '#1b2029', ground: '#17110d', panels: [[180, 16, 13, 6, 0.42, '#6d8cc4'], [-66, 22, 3.2, 3.2, 6, '#ffcb98'], [36, 40, 7, 5, 0.22, '#9fb4dc']], key: { az: -58, el: 40, int: 1.15, color: '#ffcb98' } },
  cool: { label: 'Cool', sky: '#a9bfd6', ground: '#1d2633', panels: [[-35, 28, 8, 5, 5, '#e6f0ff'], [150, 20, 3, 8, 4, '#bcd4ff'], [0, 80, 8, 4, 2, '#ffffff']], key: { az: -30, el: 40, int: 1.6, color: '#eaf2ff' } }
};

const PHONE_POSE = { rotX: 0, rotY: -22, rotZ: 0, pitch: 6, yaw: 0 }, TABLET_POSE = { rotX: 0, rotY: -20, rotZ: 0, pitch: 6, yaw: 0 }, LAPTOP_POSE = { rotX: 0, rotY: -26, rotZ: 0, pitch: 16, yaw: 0 };
const DEVICES = {
  iphone18pro: { os: 'ios', label: 'iPhone 18 Pro', res: [1206, 2622], build: (M) => buildHandset(M, SPECS.iphone18pro), orientable: true, satin: true, pose: PHONE_POSE, finishes: ['burgundy', 'glacier', 'silver18', 'black18'] },
  iphone18promax: { os: 'ios', label: 'iPhone 18 Pro Max', res: [1320, 2868], build: (M) => buildHandset(M, SPECS.iphone18promax), orientable: true, satin: true, pose: PHONE_POSE, finishes: ['burgundy', 'glacier', 'silver18', 'black18'] },
  phone: { os: 'ios', label: 'iPhone 17 Pro', res: [1206, 2622], build: (M) => buildHandset(M, SPECS.iphone17pro), orientable: true, satin: true, pose: PHONE_POSE, finishes: ['cosmicOrange', 'deepBlue', 'silverPro'] },
  iphone17promax: { os: 'ios', label: 'iPhone 17 Pro Max', res: [1320, 2868], build: (M) => buildHandset(M, SPECS.iphone17promax), orientable: true, satin: true, pose: PHONE_POSE, finishes: ['cosmicOrange', 'deepBlue', 'silverPro'] },
  duo: { os: 'ios', label: 'iPhone Duo, open', res: [2670, 1878], build: buildDuo, fold: true, satin: true, matteBack: true, pose: { rotX: 0, rotY: -20, rotZ: 0, pitch: 8, yaw: 0, fold: 180 }, finishes: ['starWhite', 'nightSky'] },
  duoclosed: { os: 'ios', label: 'iPhone Duo, closed', res: [1398, 2034], build: buildDuoClosed, orientable: true, satin: true, matteBack: true, pose: PHONE_POSE, finishes: ['starWhite', 'nightSky'] },
  iphone17: { os: 'ios', label: 'iPhone 17', res: [1206, 2622], build: (M) => buildHandset(M, SPECS.iphone17), orientable: true, matteBack: true, pose: PHONE_POSE, finishes: ['lavender', 'sage', 'mist', 'white17', 'black17'] },
  iphoneair: { os: 'ios', label: 'iPhone Air', res: [1260, 2736], build: (M) => buildHandset(M, SPECS.iphoneair), orientable: true, matteBack: true, pose: PHONE_POSE, finishes: ['sky', 'lightGold', 'cloud', 'spaceBlack'] },
  flat: { os: 'android', label: 'Galaxy S26 Ultra', res: [1440, 3120], build: (M) => buildHandset(M, SPECS.galaxy), orientable: true, matteBack: true, pose: PHONE_POSE, finishes: ['s26Black', 's26White', 's26Sky', 's26Violet', 's26PinkGold', 's26SilverShadow'] },
  pixel: { os: 'android', label: 'Pixel 10 Pro', res: [1280, 2856], build: (M) => buildHandset(M, SPECS.pixel), orientable: true, matteBack: true, pose: PHONE_POSE, finishes: ['obsidian', 'porcelain', 'moonstone', 'jade'] },
  tablet: { os: 'ipad', label: 'iPad Pro 11"', res: [1668, 2420], build: (M) => buildTablet(M, TABLETS.pro11), orientable: true, satin: true, pose: TABLET_POSE, finishes: ['spaceBlackMac', 'silverMac'] },
  ipadair: { os: 'ipad', label: 'iPad Air 11"', res: [1640, 2360], build: (M) => buildTablet(M, TABLETS.air11), orientable: true, satin: true, pose: TABLET_POSE, finishes: ['blueAir', 'purpleAir', 'starlightAir', 'spaceGrayAir'] },
  laptop: { label: 'MacBook Pro 14"', res: [3024, 1964], build: (M) => buildLaptop(M, LAPTOPS.mbp14), lidded: true, satin: true, pose: LAPTOP_POSE, finishes: ['spaceBlackMac', 'silverMac'] },
  laptop16: { label: 'MacBook Pro 16"', res: [3456, 2234], build: (M) => buildLaptop(M, LAPTOPS.mbp16), lidded: true, satin: true, pose: LAPTOP_POSE, finishes: ['spaceBlackMac', 'silverMac'] },
  air13: { label: 'MacBook Air 13"', res: [2560, 1664], build: (M) => buildLaptop(M, LAPTOPS.air13), lidded: true, satin: true, pose: LAPTOP_POSE, finishes: ['skyBlue', 'silverMac', 'starlightMac', 'midnightMac'] },
  air15: { label: 'MacBook Air 15"', res: [2880, 1864], build: (M) => buildLaptop(M, LAPTOPS.air15), lidded: true, satin: true, pose: LAPTOP_POSE, finishes: ['skyBlue', 'silverMac', 'starlightMac', 'midnightMac'] },
  neo: { label: 'MacBook Neo', res: [2408, 1506], build: (M) => buildLaptop(M, LAPTOPS.neo), lidded: true, satin: true, pose: LAPTOP_POSE, finishes: ['citrus', 'blush', 'indigo', 'silverNeo'] },
  photo: { label: 'Hand photo', build: buildPhoto, photo: true, pose: { rotX: 0, rotY: 0, rotZ: 0, pitch: 0, yaw: 0 }, finishes: ['asShot'] },
  watch: { label: 'Watch Ultra', res: [422, 514], build: buildWatch, satin: true, pose: { rotX: 0, rotY: -24, rotZ: 0, pitch: 6, yaw: 0 }, finishes: ['natural', 'blackTi'] },
  display: { label: 'Studio Display', res: [5120, 2880], build: buildDisplay, satin: true, pose: { rotX: 0, rotY: -18, rotZ: 0, pitch: 4, yaw: 0 }, finishes: ['silverMac', 'spaceBlackMac'] },
  browser: { label: 'Browser window', build: buildBrowser, pose: { rotX: 6, rotY: -16, rotZ: 0, pitch: 4, yaw: 0 }, finishes: ['ivory', 'midnight'] },
  card: { label: 'Card, any size', build: buildCard, dynamic: true, pose: { rotX: 4, rotY: -18, rotZ: 0, pitch: 5, yaw: 0 }, finishes: ['silver', 'graphite', 'ivory', 'midnight'] }
};
const PHONES = ['iphone18pro', 'iphone18promax', 'phone', 'iphone17promax', 'iphone17', 'iphoneair', 'flat', 'pixel', 'duoclosed'];
const HAS_NOTCH = Object.assign(Object.fromEntries(PHONES.map((k) => [k, 1])), { photo: 1 }), HAS_STATUS = Object.assign(Object.fromEntries(PHONES.map((k) => [k, 1])), { tablet: 1, ipadair: 1 });

const EFFECTS = {
  colour: { label: 'Colour', init: {} },
  bloom: { label: 'Bloom', init: { bloom: 0.6 } },
  sharpen: { label: 'Sharpen', init: { sharpen: 0.25 } },
  grain: { label: 'Grain', init: { grain: 0.3 } },
  vignette: { label: 'Vignette', init: { vignette: 0.35 } },
  ca: { label: 'Colour fringing', init: { ca: 0.35 } },
  fisheye: { label: 'Fisheye', init: { fisheye: 0.25 } },
  pixel: { label: 'Pixel grid', init: { pixel: 0.5 } },
  leak: { label: 'Light leak', init: { leak: 0.45 } },
  fade: { label: 'Matte fade', init: { fade: 0.35 } }
};

const ANIM = ['camera.yaw', 'camera.pitch', 'camera.roll', 'camera.zoom', 'camera.panX', 'camera.panY', 'camera.fov',
  'device.rotX', 'device.rotY', 'device.rotZ', 'device.posX', 'device.posY', 'device.scale', 'device.lid', 'device.fold', 'device.scroll', 'device.mediaX',
  'lens.focus', 'lens.blur', 'lens.tiltPos', 'lens.radCX', 'lens.radCY', 'lens.dirAngle', 'light.keyAz', 'light.keyEl', 'light.keyInt', 'light.envRot', 'light.screen'];

// radii order: bottom-right, top-right, top-left, bottom-left. n = superellipse exponent (2 = circular corner)
function rrShape(w, h, r, n = 2, seg = 20) {
  const R = Array.isArray(r) ? r : [r, r, r, r];
  const hw = w / 2, hh = h / 2, s = new T.Shape();
  const C = [[1, -1, -Math.PI / 2], [1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI]];
  let first = true;
  C.forEach(([sx, sy, a0], i) => {
    const rr = Math.max(0, Math.min(R[i], hw - 0.001, hh - 0.001));
    const cx = sx * (hw - rr), cy = sy * (hh - rr);
    const steps = rr > 0 ? seg : 0;
    for (let k = 0; k <= steps; k++) {
      const a = a0 + (steps ? k / steps : 0.5) * Math.PI / 2;
      const c = Math.cos(a), sn = Math.sin(a);
      const x = rr > 0 ? cx + rr * Math.sign(c) * Math.pow(Math.abs(c), 2 / n) : sx * hw;
      const y = rr > 0 ? cy + rr * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n) : sy * hh;
      if (first) { s.moveTo(x, y); first = false; } else s.lineTo(x, y);
    }
  });
  s.closePath();
  return s;
}

// Smooth vertex normals across faces whose angle is below the threshold (keeps sharp creases)
function smoothNormals(g, angle = 55) {
  if (g.index) g = g.toNonIndexed();
  const pos = g.attributes.position, n = pos.count;
  const fn = new Float32Array(n * 3), fu = new Float32Array(n * 3);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
    const len = e1.length() || 1e-12;
    for (let k = 0; k < 3; k++) {
      const j = (i + k) * 3;
      fn[j] = e1.x; fn[j + 1] = e1.y; fn[j + 2] = e1.z;
      fu[j] = e1.x / len; fu[j + 1] = e1.y / len; fu[j + 2] = e1.z / len;
    }
  }
  const map = new Map(), q = 1e3;
  for (let i = 0; i < n; i++) {
    const key = Math.round(pos.getX(i) * q) + ',' + Math.round(pos.getY(i) * q) + ',' + Math.round(pos.getZ(i) * q);
    let arr = map.get(key); if (!arr) { arr = []; map.set(key, arr); } arr.push(i);
  }
  const cos = Math.cos(angle * deg), out = new Float32Array(n * 3);
  for (const arr of map.values()) {
    for (const i of arr) {
      let x = 0, y = 0, z = 0;
      for (const j of arr) {
        const d = fu[i * 3] * fu[j * 3] + fu[i * 3 + 1] * fu[j * 3 + 1] + fu[i * 3 + 2] * fu[j * 3 + 2];
        if (d >= cos) { x += fn[j * 3]; y += fn[j * 3 + 1]; z += fn[j * 3 + 2]; }
      }
      const l = Math.hypot(x, y, z) || 1;
      out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
    }
  }
  g.setAttribute('normal', new T.BufferAttribute(out, 3));
  return g;
}

// Rounded slab centred on the origin: w × h in XY, d along Z, with rounded bevelled edges
function slab(w, h, d, r, b, n = 2, seg = 18, bev = 7) {
  // r is one radius, or four (bottom-right, top-right, top-left, bottom-left) for halves with square edges
  const rMax = Array.isArray(r) ? Math.max(...r) : r;
  b = Math.max(0.05, Math.min(b, d / 2 - 0.02, rMax > 0 ? rMax * 0.9 : b, w / 2 - 0.1, h / 2 - 0.1));
  const depth = Math.max(d - 2 * b, 0.02);
  const s = rrShape(w - 2 * b, h - 2 * b, Array.isArray(r) ? r.map((v) => Math.max(v - b, 0.05)) : Math.max(r - b, 0.05), n, seg);
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: 0, bevelSegments: bev, curveSegments: seg });
  g.translate(0, 0, -depth / 2);
  return smoothNormals(g, 50);
}
// many small parts of one material become one: a keyboard drawn key by key costs more than the rest of the laptop
function joined(parts) {
  const at = {}, geos = parts.map(([g, m]) => (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m));
  Object.keys(geos[0].attributes).forEach((k) => {
    const n = geos[0].attributes[k].itemSize, all = new Float32Array(geos.reduce((s, g) => s + g.attributes[k].count * n, 0)); let o = 0;
    geos.forEach((g) => { all.set(g.attributes[k].array.subarray(0, g.attributes[k].count * n), o); o += g.attributes[k].count * n; }); at[k] = new T.BufferAttribute(all, n);
  });
  geos.forEach((g) => g.dispose()); const out = new T.BufferGeometry(); Object.entries(at).forEach(([k, v]) => out.setAttribute(k, v)); return out;
}

function screenGeo(w, h, r, n = 2) {
  const g = new T.ShapeGeometry(rrShape(w, h, r, n, 28));
  g.userData = { w, h };
  setUV(g, false);
  return g;
}
function setUV(g, landscape) {
  const p = g.attributes.position, uv = g.attributes.uv, { w, h } = g.userData;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    if (landscape) uv.setXY(i, (y + h / 2) / h, (w / 2 - x) / w);
    else uv.setXY(i, (x + w / 2) / w, (y + h / 2) / h);
  }
  uv.needsUpdate = true;
}

function mk(geo, mat, cast = true) { const m = new T.Mesh(geo, mat); m.castShadow = cast; return m; }
function flat(shape, mat, z, back = false) {
  const m = new T.Mesh(new T.ShapeGeometry(shape), mat);
  m.position.z = z; if (back) m.rotation.y = Math.PI; return m;
}
function lensAt(M, x, y, z, r, dir = -1) {
  const g = new T.Group(); g.position.set(x, y, z);
  const ring = mk(new T.CylinderGeometry(r, r * 1.02, 1.25, 56), M.ring); ring.rotation.x = Math.PI / 2; ring.position.z = dir * 0.62; g.add(ring);
  const glass = new T.Mesh(new T.CircleGeometry(r * 0.8, 56), M.lens); glass.position.z = dir * 1.26; if (dir < 0) glass.rotation.y = Math.PI; g.add(glass);
  const inner = new T.Mesh(new T.RingGeometry(r * 0.3, r * 0.4, 48), M.ring); inner.position.z = dir * 1.27; if (dir < 0) inner.rotation.y = Math.PI; g.add(inner);
  return g;
}

/* Camera glass. Behind each cover the picture is worked out per pixel instead of modelled: the view ray bends into
   the glass, passes a stack of black baffles and meets three coated elements at different depths and curvatures.
   Each one mirrors the studio lights at its own size and in its own coating colour, so a lens has the depth, the
   violet and green glints and the shifting rings of a real one from any angle. */
const LENS_U = { uKeyDir: { value: new T.Vector3(0, 1, 0) }, uKeyCol: { value: new T.Vector3(1, 1, 1) } };
function lensMaterial() {
  const m = new T.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.03, specularIntensity: 0.42 });
  m.customProgramCacheKey = () => 'diora-lens';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, LENS_U);
    sh.vertexShader = need(need(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec2 vLQ; varying vec3 vLV; varying mat3 vLM;'), '#include <project_vertex>', '#include <project_vertex>\nvLQ = uv * 2.0 - 1.0; vLV = -mvPosition.xyz * mat3(modelViewMatrix); vLM = mat3(modelMatrix);');
    let f = need(sh.fragmentShader, '#include <common>', '#include <common>\nvarying vec2 vLQ; varying vec3 vLV; varying mat3 vLM; uniform vec3 uKeyDir, uKeyCol;');
    f = need(f, '#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>
      vec3 lnEnv(vec3 l, float rough) {
        #ifdef ENVMAP_TYPE_CUBE_UV
          return textureCubeUV(envMap, normalize(vLM * l), rough).rgb * envMapIntensity;
        #else
          return vec3(0.2);
        #endif
      }
      // one coated element: a spherical face with its top at depth z, radius of curvature R (negative = hollow) and rim e
      vec3 lnFace(vec3 o, vec3 d, float z, float R, float e, vec3 tint, float hot, float aa) {
        float s = sign(R); R = abs(R); vec3 C = vec3(0.0, 0.0, -z - s * R), oc = o - C; float b = dot(oc, d), q = b * b - dot(oc, oc) + R * R; if (q < 0.0) return vec3(0.0);
        vec3 p = o + d * (-b - s * sqrt(q)), n = (p - C) / R * s, r = reflect(d, n); float in1 = 1.0 - smoothstep(e - aa, e + aa, length(p.xy));
        float fr = 1.0 + 5.0 * pow(1.0 - clamp(dot(-d, n), 0.0, 1.0), 3.0), sp = pow(max(dot(normalize(vLM * r), uKeyDir), 0.0), hot);
        return (lnEnv(r, 0.04) + uKeyCol * sp * 5.0) * tint * fr * in1;
      }
      vec3 lnLook(vec2 q, vec3 v) {
        v = normalize(v); vec3 d = refract(-v, vec3(0.0, 0.0, 1.0), 0.74), o = vec3(q, 0.0); float aa = max(fwidth(length(q)) * 0.8, 0.002);
        vec2 L = normalize((uKeyDir * vLM).xy + 1e-4);
        // the bottom of the barrel: the iris round a black pupil
        vec3 p = o + d * (1.15 / -d.z); float a = length(p.xy); vec3 c = mix(vec3(0.0), vec3(0.010, 0.012, 0.020), smoothstep(0.2, 0.2 + aa * 2.0, a));
        c += vec3(0.05, 0.055, 0.08) * (1.0 - smoothstep(0.0, 0.02 + aa, abs(a - 0.215))) * (0.4 + 0.6 * max(dot(p.xy / max(a, 1e-3), L), 0.0));
        c += lnFace(o, d, 0.92, -1.5, 0.34, vec3(0.90, 0.36, 0.22) * 0.030, 260.0, aa);
        // baffles from the deepest to the nearest: a black ledge with a fine lit lip on the side facing the light
        for (int i = 0; i < 4; i++) {
          float k = float(i), z = 0.82 - k * 0.235 + 0.03 * sin(k * 2.7), r = 0.40 + k * 0.142 + 0.022 * sin(k * 2.1 + 0.6); p = o + d * (z / -d.z); a = length(p.xy); vec2 u = p.xy / max(a, 1e-3);
          float lit = pow(max(dot(u, -L) * 0.5 + 0.5, 0.0), 3.0), lip = 1.0 - smoothstep(0.0, 0.012 + aa, abs(a - r - 0.008));
          vec3 ledge = vec3(0.006, 0.006, 0.008) + vec3(0.012) * lit * smoothstep(r + 0.10, r, a) + vec3(0.12, 0.125, 0.14) * lip * (0.05 + lit) * (0.55 + 0.45 * cos(k * 2.4));
          c = mix(c, ledge, smoothstep(r - aa, r + aa, a));
          if (i == 1) c += lnFace(o, d, 0.46, 1.15, 0.56, vec3(0.16, 0.85, 0.58) * 0.024, 420.0, aa);
          if (i == 2) c += lnFace(o, d, 0.26, -2.6, 0.70, vec3(0.50, 0.30, 0.95) * 0.022, 600.0, aa);
        }
        c += lnFace(o, d, 0.10, 1.55, 0.84, vec3(0.36, 0.30, 1.0) * 0.046, 900.0, aa);
        return c;
      }`);
    sh.fragmentShader = need(f, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lnLook(vLQ, vLV);');
  };
  return m;
}
// Where a lens ring stands on the body it darkens the metal round its foot and throws a short soft shadow away from
// the key light: a dark ring laid just above the surface, measured in ring radii.
function ringShadeMaterial() {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: LENS_U, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: 'attribute float proud; varying vec2 q; varying vec2 off; uniform vec3 uKeyDir; void main() { q = uv; vec3 l = normalize((vec4(uKeyDir, 0.0) * modelMatrix).xyz); off = l.z > 0.02 ? l.xy / max(l.z, 0.35) * proud : vec2(9.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 q, off; void main() { float d = max(length(q) - 1.0, 0.0), ao = 0.5 * exp(-d / 0.075) + 0.16 * exp(-d / 0.3);
      float s = length(q + off) - 1.0, sh = 0.34 * (1.0 - smoothstep(-0.16, 0.16, s)); float a = 1.0 - (1.0 - ao) * (1.0 - sh); a *= 1.0 - smoothstep(0.7, 0.95, max(abs(q.x), abs(q.y)) - 1.0); if (a < 0.004) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }` });
}
function ringShade(M, r, h, dir = -1) {
  const g = new T.PlaneGeometry(r * 4, r * 4), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4 - 2, uv.getY(i) * 4 - 2);
  g.setAttribute('proud', new T.Float32BufferAttribute(new Float32Array(uv.count).fill(h / r), 1));
  const m = new T.Mesh(g, M.ringShade); if (dir < 0) m.rotation.y = Math.PI; m.position.z = dir * 0.012; m.renderOrder = 1; m.userData.shade = true; return m;
}
const need = (s, a, b) => { if (!s.includes(a)) throw new Error('shader chunk changed: ' + a.slice(0, 40)); return s.replace(a, b); };
/* Real pixels. Zoomed in until one pixel of the display covers several pixels of the picture, the screen breaks up
   into its light-emitting dots: a diamond layout of green ovals with red and blue between them on phone OLEDs, upright
   red, green and blue bars on laptops, tablets and monitors. Pixel counts are each device's own (see DEVICES). */
function addPixels(m) {
  const U = m.userData.px = { uPix: { value: new T.Vector2(1206, 2622) }, uOled: { value: 1 }, uPixOn: { value: 1 }, tDeck: { value: null }, uDeck: { value: 0 } };
  m.customProgramCacheKey = () => 'diora-screen';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = need(need(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec2 vSU;'), '#include <begin_vertex>', '#include <begin_vertex>\nvSU = uv;');
    let f = need(sh.fragmentShader, '#include <common>', `#include <common>
      #if defined(DECODE_VIDEO_TEXTURE)
        #define PX_DECODE(c) c = mix(pow(c * 0.9478672986 + 0.0521327014, vec3(2.4)), c * 0.0773993808, vec3(lessThanEqual(c, vec3(0.04045))))
      #else
        #define PX_DECODE(c)
      #endif
      varying vec2 vSU; uniform sampler2D tDeck; uniform vec2 uPix; uniform float uOled, uPixOn, uDeck; uniform mat3 uvTransform;
      float pxDot(vec2 p, vec2 r, float aa) { float d = length(p / r) - 1.0; return 1.0 - smoothstep(-aa, aa, d); }
      float pxDia(vec2 p, float r, float aa) { float d = (abs(p.x) + abs(p.y)) / r - 1.0; return 1.0 - smoothstep(-aa, aa, d); }
      float pxBar(vec2 p, vec2 h, float aa) { vec2 q = abs(p) - h + 0.05; return 1.0 - smoothstep(0.05 - aa, 0.05 + aa, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)); }`);
    // A picture enlarged past its own pixels is rebuilt from its sixteen nearest ones with a sharp cubic curve, held
    // between its four neighbours so edges stay crisp without halos. The desktop, if there is one, lies on top.
    f = need(f, '#include <map_pars_fragment>', `#include <map_pars_fragment>
      vec3 pxTexel(ivec2 p, ivec2 n) { vec3 c = texelFetch(map, clamp(p, ivec2(0), n - 1), 0).rgb; PX_DECODE(c); return sqrt(max(c, 0.0)); }
      vec4 pxCubic(float t) { float t2 = t * t, t3 = t2 * t; return vec4(-0.75 * t + 1.5 * t2 - 0.75 * t3, 1.0 - 2.25 * t2 + 1.25 * t3, 0.75 * t + 1.5 * t2 - 1.25 * t3, -0.75 * t2 + 0.75 * t3); }
      vec3 pxCrisp(vec3 base) {
        ivec2 n = textureSize(map, 0); vec2 q = vUv * vec2(n), g = fwidth(q); float k = 1.0 - smoothstep(0.5, 0.9, max(g.x, g.y)); if (k < 0.002) return base;
        vec2 f = q - 0.5; ivec2 i = ivec2(floor(f)); f = fract(f); f = mix(f, f * f * (3.0 - 2.0 * f), 0.45); vec4 wx = pxCubic(f.x), wy = pxCubic(f.y); vec3 s = vec3(0.0), lo = vec3(9.0), hi = vec3(0.0);
        for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec3 c = pxTexel(i + ivec2(x - 1, y - 1), n); s += c * wx[x] * wy[y]; if (x > 0 && x < 3 && y > 0 && y < 3) { lo = min(lo, c); hi = max(hi, c); } }
        s = clamp(s, lo, hi); return mix(base, s * s, k);
      }
      vec3 pxLin(vec3 c) { return mix(pow(c * 0.9478672986 + 0.0521327014, vec3(2.4)), c * 0.0773993808, vec3(lessThanEqual(c, vec3(0.04045)))); }
      vec3 pxDeck(vec3 c, vec4 d) { return d.a < 0.002 ? c : mix(c, pxLin(min(d.rgb / d.a, 1.0)), d.a); }`);
    // how big a display pixel is on the picture decides how far the dots separate
    f = need(f, '#include <map_fragment>', `vec4 pxBase = texture2D(map, vUv); PX_DECODE(pxBase.rgb); pxBase.rgb = pxCrisp(pxBase.rgb);
      if (uDeck > 0.5) pxBase.rgb = pxDeck(pxBase.rgb, texture2D(tDeck, vSU)); vec2 pp = vSU * uPix, fw = fwidth(pp); float per = 1.0 / max(max(fw.x, fw.y), 1e-5), pk = uPixOn * smoothstep(3.0, 7.5, per);
      if (pk > 0.001) {
        vec2 c = floor(pp), q = fract(pp) - 0.5; float aa = clamp(1.6 / per, 0.02, 0.5); vec3 e = vec3(0.0);
        vec3 col = texture2DLodEXT(map, (uvTransform * vec3((c + 0.5) / uPix, 1.0)).xy, 0.0).rgb; PX_DECODE(col); if (uDeck > 0.5) col = pxDeck(col, texture2DLodEXT(tDeck, (c + 0.5) / uPix, 0.0));
        if (uOled > 0.5) {
          // green on every pixel, red and blue taking turns between them
          e.g = pxDot(q - vec2(0.0, 0.0), vec2(0.17, 0.235), aa * 2.6) * 1.05;
          for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec2 k = c + vec2(float(i), float(j)); vec2 o = vec2(float(i), float(j)) - 0.5; bool red = mod(k.x + k.y, 2.0) < 0.5;
            float d = pxDia(q - o, red ? 0.36 : 0.41, aa * 1.6); if (red) e.r += d * 0.9; else e.b += d * 0.9; }
        } else { vec2 h = vec2(0.115, 0.42); e = vec3(pxBar(q + vec2(0.333, 0.0), h, aa), pxBar(q, h, aa), pxBar(q - vec2(0.333, 0.0), h, aa)); }
        pxBase.rgb = mix(pxBase.rgb, col * e * 2.1 + col * 0.02, pk);
      }
      diffuseColor *= pxBase;`);
    sh.fragmentShader = f;
  };
}
function makeMats() {
  const P = (o) => new T.MeshPhysicalMaterial(o);
  const M = {
    frame: P({ metalness: 1, roughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.25 }),
    back: P({ metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.24 }),
    glass: P({ color: 0x030304, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 }),
    black: new T.MeshStandardMaterial({ color: 0x040405, roughness: 0.4, metalness: 0 }),
    ring: P({ color: 0x9a9da3, metalness: 1, roughness: 0.2 }),
    lens: P({ color: 0x0a0d14, metalness: 0.3, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }),
    flash: new T.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.25, metalness: 0 }),
    key: P({ color: 0x0e0f11, roughness: 0.5, metalness: 0, specularIntensity: 0.34 }),
    well: P({ color: 0x050506, roughness: 0.62, metalness: 0, specularIntensity: 0.22 }),
    // what shines through round the caps and through the legends when the keyboard is lit
    keyGlow: new T.MeshBasicMaterial({ color: 0x000000 }),
    touchId: P({ color: 0x0b0b0c, roughness: 0.3, metalness: 0, specularIntensity: 0.7 }), touchRing: P({ color: 0x2c2d31, roughness: 0.28, metalness: 1 }),
    padLine: new T.MeshStandardMaterial({ color: 0x050506, roughness: 0.9, metalness: 0 }),
    pad: P({ metalness: 0.7, roughness: 0.36 }),
    band: P({ metalness: 0, roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.6 }),
    card: P({ metalness: 0, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    bar: new T.MeshBasicMaterial({ color: 0xffffff }),
    band2: new T.MeshPhysicalMaterial({ color: 0x2a2c30, metalness: 0, roughness: 0.55, clearcoat: 0.3 }),
    hole: new T.MeshBasicMaterial({ color: 0x050505 }),
    backMetal: new T.MeshPhysicalMaterial({ metalness: 1, roughness: 0.42 }),
    backGloss: new T.MeshPhysicalMaterial({ metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    plateau: new T.MeshPhysicalMaterial({ metalness: 1, roughness: 0.36 }),
    ctrlGlass: new T.MeshPhysicalMaterial({ color: 0x8a8c90, metalness: 0.55, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 }),
    action: new T.MeshPhysicalMaterial({ color: 0xff5a1f, metalness: 0.3, roughness: 0.35 }),
    island: new T.MeshPhysicalMaterial({ color: 0x020203, metalness: 0, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }),
    camRing: new T.MeshPhysicalMaterial({ color: 0x0b0c10, metalness: 0.45, roughness: 0.38 }),
    camGlass: new T.MeshPhysicalMaterial({ color: 0x0a1020, metalness: 0.2, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02 }),
    camIris: new T.MeshPhysicalMaterial({ color: 0x1b2a4a, metalness: 0.5, roughness: 0.15, emissive: 0x050a18 }),
    camGlint: new T.MeshBasicMaterial({ color: 0x6f7c99, transparent: true, opacity: 0.55 }),
    legend: new T.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.7, metalness: 0, transparent: true, depthWrite: false }),
    grille: new T.MeshBasicMaterial({ color: 0x0b0c0e, transparent: true, depthWrite: false }),
    screen: new T.MeshBasicMaterial({ color: 0xffffff }), cover: new T.MeshBasicMaterial({ color: 0xffffff }),
    glare: P({ color: 0x000000, metalness: 0, roughness: 0.04, transparent: true, depthWrite: false }),
    // camera hardware: rings take the finish colour (set in applyFinish), polished brighter than the body
    lensRing: P({ metalness: 1, roughness: 0.17, clearcoat: 0.3, clearcoatRoughness: 0.2 }),
    // lens elements and the cover are anti-reflection coated: they reflect far less than plain glass
    coat: P({ color: 0x010103, metalness: 0, roughness: 0.05, specularIntensity: 0.5, specularColor: 0x6f5cff }),
    barrel: new T.MeshStandardMaterial({ color: 0x050506, roughness: 0.75, metalness: 0 }),
    // the dark outer wall of Samsung's lens rings, and the matte grey window of Pixel's temperature sensor
    ringWall: P({ color: 0x1b1c20, metalness: 0.85, roughness: 0.3 }),
    afDot: new T.MeshBasicMaterial({ color: 0x0a1330 }),
    sensorGrey: P({ color: 0x5d6066, metalness: 0, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    lensGlass: P({ color: 0x000000, metalness: 0, roughness: 0.02, specularIntensity: 0.6, transparent: true, depthWrite: false }),
    // display mask: the black print under a laptop's cover glass; the glare layer gives it its one reflection
    mask: new T.MeshBasicMaterial({ color: 0x000000 }),
    gasket: P({ color: 0x17181b, metalness: 0, roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.5 }),
    // inside a port: dark walls, a darker floor, the tongue or contacts
    portIn: new T.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.6, metalness: 0.25 }),
    portBack: new T.MeshStandardMaterial({ color: 0x050506, roughness: 0.8, metalness: 0 }),
    tongue: new T.MeshStandardMaterial({ color: 0x1e1f22, roughness: 0.45, metalness: 0.3 }),
    magFloor: P({ color: 0x8d9095, metalness: 1, roughness: 0.38 }),
    pin: P({ color: 0xe2e2e4, metalness: 1, roughness: 0.22 })
  };
  // the legend sheet holds one channel: how much of the letter is there
  M.legend.customProgramCacheKey = () => 'legend'; M.legend.onBeforeCompile = (sh) => { sh.fragmentShader = need(sh.fragmentShader, '#include <alphamap_fragment>', 'diffuseColor.a *= texture2D(alphaMap, vUv).r;'); };
  if (isGL2) { addPixels(M.screen); addPixels(M.cover); }
  M.lensLook = lensMaterial(); M.ringShade = ringShadeMaterial();
  M.flash.map = flashTex(); M.flash.color.set(0xffffff);
  // the pupil sits a hair above the curved element: offset its depth so it never flickers
  M.pupil = new T.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // Glare adds reflections on top of the screen without touching alpha
  [M.glare, M.lensGlass].forEach((m) => {
    m.blending = T.CustomBlending;
    m.blendSrc = T.OneFactor; m.blendDst = T.OneFactor;
    m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor;
  });
  return M;
}

// a flat shape laid on one face of a box: face = '+x' | '-x' | '+y' | '-y'
function onFace(shape, mat, face, x, y, z, eps = 0.02) {
  const m = new T.Mesh(new T.ShapeGeometry(shape), mat);
  if (face === '+x') { m.rotation.y = Math.PI / 2; m.position.set(x + eps, y, z); }
  else if (face === '-x') { m.rotation.y = -Math.PI / 2; m.position.set(x - eps, y, z); }
  else if (face === '+y') { m.rotation.x = -Math.PI / 2; m.position.set(x, y + eps, z); }
  else { m.rotation.x = Math.PI / 2; m.position.set(x, y - eps, z); }
  return m;
}
// antenna lines: thin non-metal breaks across the metal frame
function antennaLines(g, M, W, H, D, inset) {
  const w = Math.max(1, D - 2 * inset);
  [1, -1].forEach((sy) => {
    ['+x', '-x'].forEach((f) => g.add(onFace(rrShape(w, 0.75, 0.2), M.band2, f, f === '+x' ? W / 2 : -W / 2, sy * (H / 2 - 16), 0)));
    [1, -1].forEach((sx) => g.add(onFace(rrShape(0.75, w, 0.2), M.band2, sy > 0 ? '+y' : '-y', sx * (W / 2 - 16), sy * H / 2, 0)));
  });
}
// a port, speaker holes and microphone on the bottom edge
function bottomEdge(g, M, H, D, holes = 6) {
  const by = -H / 2;
  g.add(onFace(rrShape(9, Math.min(3.2, D * 0.42), 1.5), M.hole, '-y', 0, by, 0));
  for (let i = 0; i < holes; i++) {
    g.add(onFace(new T.Shape().absarc(0, 0, 0.62, 0, Math.PI * 2), M.hole, '-y', 8.5 + i * 1.9, by, 0));
    if (i < Math.ceil(holes / 2)) g.add(onFace(new T.Shape().absarc(0, 0, 0.62, 0, Math.PI * 2), M.hole, '-y', -8.5 - i * 1.9, by, 0));
  }
}
/* Key legends. Every letter, sign and word is drawn once on one sheet, big enough for close-ups: square cells of
   5.6 mm for signs, wide ones of 16.8 × 4.2 mm for words. "word>" is set against the right edge, "word=" centred. */
const LEG = { tex: null, at: new Map(), W: 4096, H: 2048, sign: 5.6, word: [16.8, 4.2] };
const LEG_ICONS = {
  // 24 × 24 drawings; F fills, everything else is a line
  sunS: 'M12 9.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 1 0 0-5.6M12 5.6v.1M12 18.3v.1M5.6 12h.1M18.3 12h.1M7.5 7.5v.1M16.5 7.5v.1M7.5 16.4v.1M16.5 16.4v.1',
  sunL: 'M12 8.4a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0-7.2M12 3.4v2M12 18.6v2M3.4 12h2M18.6 12h2M5.9 5.9l1.4 1.4M16.7 16.7l1.4 1.4M5.9 18.1l1.4-1.4M16.7 7.3l1.4-1.4',
  mission: 'M3.5 6.5h9v5h-9zM3.5 14h5.5v4H3.5zM11.5 14h9v4h-9zM15 6.5h5.5v5H15z', search: 'M10.6 4.8a5.6 5.6 0 1 0 0 11.2a5.6 5.6 0 1 0 0-11.2M14.7 14.7l5 5',
  mic: 'M12 3.8a2.7 2.7 0 0 0-2.7 2.7v5a2.7 2.7 0 0 0 5.4 0v-5A2.7 2.7 0 0 0 12 3.8M6.6 11.3a5.4 5.4 0 0 0 10.8 0M12 16.8v3.4', moon: 'M19.4 14.4A8 8 0 0 1 9.6 4.6a8 8 0 1 0 9.8 9.8z',
  rew: 'FM11.6 6.6v10.8L3.4 12zM20.2 6.6v10.8L12 12z', pp: 'FM3.4 6.6v10.8L12 12zM14.2 6.6h2v10.8h-2zM18.4 6.6h2v10.8h-2z', ff: 'FM3.8 6.6v10.8L12 12zM12.4 6.6v10.8l8.2-5.4z',
  mute: 'M5 9.8h3l4-3.4v11.2l-4-3.4H5zM15.4 9.6l4.6 4.8M20 9.6l-4.6 4.8', volD: 'M5 9.8h3l4-3.4v11.2l-4-3.4H5zM15.2 9.6a3.6 3.6 0 0 1 0 4.8', volU: 'M4 9.8h3l4-3.4v11.2l-4-3.4H4zM14.2 9.6a3.6 3.6 0 0 1 0 4.8M16.8 7.4a7 7 0 0 1 0 9.2',
  globe: 'M12 3.6a8.4 8.4 0 1 0 0 16.8a8.4 8.4 0 1 0 0-16.8M3.6 12h16.8M12 3.6c-5 4.6-5 12.2 0 16.8M12 3.6c5 4.6 5 12.2 0 16.8M5.2 7.6h13.6M5.2 16.4h13.6',
  cmd: 'M9 9V6.4A2.6 2.6 0 1 0 6.4 9H17.6A2.6 2.6 0 1 0 15 6.4V17.6A2.6 2.6 0 1 0 17.6 15H6.4A2.6 2.6 0 1 0 9 17.6z', opt: 'M4 6.6h4.6l6.8 11H20M14.4 6.6H20', ctl: 'M6 13.6l6-6 6 6',
  up: 'FM12 7.6l5 8H7z', down: 'FM12 16.4l-5-8h10z', left: 'FM7.6 12l8-5v10z', right: 'FM16.4 12l-8-5v10z', dot: 'FM12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4', lock: 'FM8 11h8v6.4H8zM9.2 11V8.8a2.8 2.8 0 0 1 5.6 0V11h-1.4V8.8a1.4 1.4 0 0 0-2.8 0V11z'
};
const LEG_FONT = '"Geist", -apple-system, "SF Pro Text", "Segoe UI", Roboto, sans-serif';
function drawLegends() {
  const c = LEG.canvas, x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, LEG.W, LEG.H); x.fillStyle = x.strokeStyle = '#fff'; x.lineJoin = x.lineCap = 'round';
  LEG.at.forEach(([u, v, wide], id) => {
    if (wide) {
      const k = 512 / LEG.word[0], t = id.replace(/[>=]$/, ''), al = id.slice(-1); x.font = `500 ${(/^F\d/.test(t) ? 2.5 : 3.15) * k}px ${LEG_FONT}`; x.textBaseline = 'alphabetic';
      x.textAlign = al === '>' ? 'right' : al === '=' ? 'center' : 'left'; x.fillText(t, u + (al === '>' ? 512 - 0.4 * k : al === '=' ? 256 : 0.4 * k), v + 92); return;
    }
    const k = 256 / LEG.sign, ic = LEG_ICONS[id];
    if (ic) { x.save(); const z = 4.3 * k / 24; x.translate(u + 128 - 12 * z, v + 128 - 12 * z); x.scale(z, z); x.lineWidth = 1.45; const p = new Path2D(ic.replace(/^F/, '')); if (ic[0] === 'F') x.fill(p); else x.stroke(p); x.restore(); return; }
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `500 ${4.7 * k}px ${LEG_FONT}`; const m = x.measureText(id), low = /[,.'"`~^*_\-=+]/.test(id);
    // letters and digits share a baseline; small signs are centred on their own height
    x.fillText(id, u + 128, v + 128 + (low ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : 4.7 * k * 0.355));
  });
}
function legendSheet(ids) {
  if (LEG.tex) return LEG.tex;
  const wide = (id) => /^(F\d+|[a-z ]{2,}[>=]?)=?$/.test(id) && !LEG_ICONS[id], list = [...new Set(ids)]; let n = 0, m = 0;
  list.forEach((id) => { if (wide(id)) { LEG.at.set(id, [(m % 8) * 512, 1536 + Math.floor(m / 8) * 128, true]); m++; } else { LEG.at.set(id, [(n % 16) * 256, Math.floor(n / 16) * 256, false]); n++; } });
  LEG.canvas = document.createElement('canvas'); LEG.canvas.width = LEG.W; LEG.canvas.height = LEG.H; drawLegends();
  const t = LEG.tex = makeTex(LEG.canvas, false); if (isGL2) t.format = T.RedFormat;
  // the page's own typeface may arrive after the first drawing
  if (document.fonts && document.fonts.load) document.fonts.load(`500 64px "Geist"`).then((f) => { if (f.length) { drawLegends(); t.needsUpdate = true; dirty = true; } }).catch(() => {});
  return t;
}
function legendQuad(id, x, y, z) {
  const [u, v, wide] = LEG.at.get(id), [w, h] = wide ? LEG.word : [LEG.sign, LEG.sign], g = new T.PlaneGeometry(w, h), uv = g.attributes.uv, pw = wide ? 512 : 256, ph = wide ? 128 : 256;
  for (let q = 0; q < 4; q++) uv.setXY(q, (u + uv.getX(q) * pw) / LEG.W, 1 - (v + (1 - uv.getY(q)) * ph) / LEG.H);
  return [g, new T.Matrix4().setPosition(x, y, z)];
}
/* The MacBook keyboard, measured on Apple's top views of the 14 and 16-inch: keys 19.0 × 18.6 mm apart, caps 16 mm
   square with 1.7 mm corners, each rising out of its own cut-out in a dark plate that sits below the metal deck.
   A row is a list of [width in keys, legends]; a legend is [id, x, y] in mm from the middle of the cap, where L and R
   stand for the left and right edge. */
const KB = { px: 19, py: 18.6, cap: 16, r: 1.7, well: [279.4, 114.6, 6], plate: -0.72, floor: -1.9, top: -0.04, dish: 0.07 };
const KB_ROWS = (() => {
  const one = (c) => [1, [[c, 0, 0]]], two = (a, b) => [1, [[a, 0, 3.4], [b, 0, -3.3]]], fn = (i, n) => [1, [[i, 0, 2.1], ['F' + n + '=', 0, -4.1]]], L = -99, R = 99;
  return [
    [[1.5, [['esc', L, -4.6]]], ...['sunS', 'sunL', 'mission', 'search', 'mic', 'moon', 'rew', 'pp', 'ff', 'mute', 'volD', 'volU'].map((i, k) => fn(i, k + 1)), [1, 'touch']],
    [two('~', '`'), two('!', '1'), two('@', '2'), two('#', '3'), two('$', '4'), two('%', '5'), two('^', '6'), two('&', '7'), two('*', '8'), two('(', '9'), two(')', '0'), two('_', '-'), two('+', '='), [1.5, [['delete>', R, -4.6]]]],
    [[1.5, [['tab', L, -4.6]]], ...[...'QWERTYUIOP'].map(one), two('{', '['), two('}', ']'), two('|', '\\')],
    [[1.75, [['dot', -13.6, 4.8], ['caps lock', L, -4.6]]], ...[...'ASDFGHJKL'].map(one), two(':', ';'), two('"', "'"), [1.75, [['return>', R, -4.6]]]],
    [[2.25, [['shift', L, -4.6]]], ...[...'ZXCVBNM'].map(one), two('<', ','), two('>', '.'), two('?', '/'), [2.25, [['shift>', R, -4.6]]]],
    [[1, [['fn>', R, 3.4], ['globe', -4.9, -4.4]]], [1, [['ctl', 4.6, 4.2], ['control=', 0, -4.6]]], [1, [['opt', 4.6, 4.2], ['option=', 0, -4.6]]], [1.25, [['cmd', 7, 4.2], ['command=', 0.6, -4.6]]], [5, []],
      [1.25, [['cmd', -7, 4.2], ['command=', -0.6, -4.6]]], [1, [['opt', -4.6, 4.2], ['option=', 0, -4.6]]], [1, 'left'], [1, 'updown'], [1, 'right']]
  ];
})();
// a cap: straight sides leaning in a little, a tight round-over, and a top that dips slightly towards the middle
function keycap(w, h) {
  let pts = rrShape(w, h, KB.r, 2, 7).getPoints(); if (pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop(); if (T.ShapeUtils.isClockWise(pts)) pts.reverse();
  const b = 0.36, zt = KB.top, rings = [[-0.1, KB.floor + 0.15], [0, zt - b]], K = 4, out = [], L = pts.length;
  for (let k = 1; k <= K; k++) { const a = k / K * Math.PI / 2; rings.push([b * (1 - Math.cos(a)), zt - b + b * Math.sin(a)]); }
  const loops = rings.map(([o, z]) => offsetLoop(pts, -o).map((p) => [p.x, p.y, z])), edge = loops[loops.length - 1];
  [0.8, 0.5, 0.2].forEach((t) => loops.push(edge.map(([x, y]) => [x * t, y * t, zt - KB.dish * (1 - t * t)])));
  for (let j = 0; j < loops.length - 1; j++) for (let i = 0; i < L; i++) { const n = (i + 1) % L, a = loops[j][i], c = loops[j][n], d = loops[j + 1][n], e = loops[j + 1][i]; out.push(...a, ...c, ...d, ...a, ...d, ...e); }
  const last = loops[loops.length - 1]; for (let i = 0; i < L; i++) out.push(...last[i], ...last[(i + 1) % L], 0, 0, zt - KB.dish);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3)); return smoothNormals(g, 60);
}
const loopOf = (w, h, r, seg = 8, cx = 0, cy = 0) => { let p = rrShape(w, h, r, 2, seg).getPoints(); if (p[0].distanceTo(p[p.length - 1]) < 1e-6) p.pop(); if (T.ShapeUtils.isClockWise(p)) p.reverse(); return p.map((q) => new T.Vector2(q.x + cx, q.y + cy)); };
// everything in keyboard space: x to the right, y towards the hinge, z up from the deck
function buildKeyboard(M, touchId) {
  const kb = new T.Group(), [ww, wh, wr] = KB.well, caps = [], marks = [], holes = [], cache = {}, at = (x, y, z = 0) => new T.Matrix4().setPosition(x, y, z);
  const cap = (x, y, w, h) => caps.push([cache[w + 'x' + h] || (cache[w + 'x' + h] = keycap(w, h)), at(x, y)]), hole = (x, y, w, h) => holes.push(loopOf(w + 0.84, h + 0.84, KB.r + 0.4, 6, x, y));
  legendSheet(KB_ROWS.flat().flatMap(([, l]) => (Array.isArray(l) ? l.map((q) => q[0]) : [])).concat(['up', 'down', 'left', 'right', 'lock']));
  const mark = (id, x, y, kx, ky, w, h) => { const t = Math.max(Math.abs(x) / (w / 2), Math.abs(y) / (h / 2)); marks.push(legendQuad(id, kx + x, ky + y, KB.top - KB.dish * Math.max(0, 1 - t * t) + 0.03)); };
  KB_ROWS.forEach((row, ri) => {
    const y = (2.5 - ri) * KB.py; let x = -14.5 * KB.px / 2;
    row.forEach(([u, leg]) => {
      const w = u * KB.px - (KB.px - KB.cap), h = KB.cap, cx = x + u * KB.px / 2, half = h / 2 - 0.25; x += u * KB.px;
      if (leg === 'left' || leg === 'right') { const cy = y - h / 2 + half / 2; cap(cx, cy, w, half); hole(cx, cy, w, half); mark(leg, 0, 0, cx, cy, w, half); return; }
      cap(cx, y + (leg === 'updown' ? h / 2 - half / 2 : 0), w, leg === 'updown' ? half : h); hole(cx, y, w, h);
      if (leg === 'updown') { cap(cx, y - h / 2 + half / 2, w, half); mark('up', 0, 0, cx, y + h / 2 - half / 2, w, half); mark('down', 0, 0, cx, y - h / 2 + half / 2, w, half); return; }
      if (leg === 'touch') {
        if (!touchId) { mark('lock', 0, 0, cx, y, w, h); return; }
        const ring = mk(new T.RingGeometry(5.05, 5.4, 64), M.touchRing, false), disc = mk(new T.CircleGeometry(5.05, 64), M.touchId, false); ring.position.set(cx, y, KB.top + 0.012); disc.position.set(cx, y, KB.top + 0.01); kb.add(ring, disc); return;
      }
      leg.forEach(([id, lx, ly]) => { const side = Math.abs(lx) > 50; mark(id, side ? Math.sign(lx) * (w / 2 - 1.6 - LEG.word[0] / 2) : lx, ly, cx, y, w, h); });
      // the little ridges that index fingers feel for
      if (leg.length && (leg[0][0] === 'F' || leg[0][0] === 'J')) caps.push([cache.ridge || (cache.ridge = slab(3.4, 0.5, 0.3, 0.24, 0.12, 2, 6, 3)), at(cx, y - 4.9, KB.top - 0.04)]);
    });
  });
  kb.add(mk(joined(caps), M.key, false)); const lm = new T.Mesh(joined(marks), M.legend); lm.renderOrder = 2; kb.add(lm);
  const ps = new T.Shape(loopOf(ww - 0.02, wh - 0.02, wr, 10)); holes.forEach((h) => ps.holes.push(new T.Path(h.slice().reverse())));
  const plate = new T.ExtrudeGeometry(ps, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelOffset: -0.12, bevelSegments: 2, curveSegments: 1 }); plate.translate(0, 0, KB.plate - 0.62);
  kb.add(mk(smoothNormals(plate, 50), M.well, false)); const fl = mk(new T.PlaneGeometry(ww - 4, wh - 4), M.keyGlow, false); fl.position.z = KB.floor; kb.add(fl);
  // the edge of the metal: a fine chamfer that catches the light, then a dark wall down to the plate
  const inner = loopOf(ww, wh, wr, 10), outer = offsetLoop(inner, 0.3), rim = [], wall = [], q = (arr, a, b, za, zb) => a.forEach((p, i) => { const n = (i + 1) % a.length, A0 = [p.x, p.y, za], A1 = [a[n].x, a[n].y, za], B0 = [b[i].x, b[i].y, zb], B1 = [b[n].x, b[n].y, zb]; arr.push(...A0, ...A1, ...B1, ...A0, ...B1, ...B0); });
  q(rim, outer, inner, 0, -0.3); q(wall, inner, inner, -0.3, KB.plate - 0.3);
  [[rim, M.frame], [wall, M.well]].forEach(([arr, m]) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); kb.add(mk(smoothNormals(g, 35), m, false)); });
  kb.userData.cut = outer; return kb;
}
function dotGrille(w, h, pitch) {
  const c = document.createElement('canvas'); const s = 8;
  c.width = Math.round(w / pitch) * s; c.height = Math.round(h / pitch) * s; const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  for (let i = 0; i < c.width / s; i++) for (let j = 0; j < c.height / s; j++) { x.beginPath(); x.arc(i * s + s / 2 + (j % 2 ? s / 2 : 0), j * s + s / 2, s * 0.24, 0, Math.PI * 2); x.fill(); }
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
}


const SPECS = {
  iphone17pro: { W: 71.9, H: 150.0, D: 8.75, R: 12.6, N: 2.6, bevel: 1.45, inset: 2.55, front: 'island', back: 'metalWindow', antennas: true,
    buttons: [['l', 26, 6.8], ['l', 40, 10], ['l', 52.5, 10], ['r', 46, 16.5], ['r', 103, 19, 'ctrl']],
    camera: { type: 'plateau', h: 37, d: 1.1, ring: 1.4, lenses: [[-8.3, 8.4, 7.0], [-8.3, -8.4, 7.0], [7.6, 0, 7.0]], cx: 21.5, flash: [[-11.5, 8.5]], lidar: [[-11.5, -8.5]], mic: [[-20, 0]], flashR: 2.9, lidarR: 2.9, micR: 0.3 } },
  iphone17: { W: 71.5, H: 149.6, D: 7.95, R: 12.6, N: 2.6, bevel: 1.35, inset: 2.55, front: 'island', back: 'glass', antennas: true,
    buttons: [['l', 26, 6.8], ['l', 40, 10], ['l', 52.5, 10], ['r', 46, 16.5], ['r', 103, 19, 'ctrl']],
    camera: { type: 'pill', w: 19.6, h: 39, d: 1.05, x: 4.2, y: 4.2, lenses: [[0, 9.6, 6.4], [0, -9.6, 6.4]], flash: [[27, 10]], mic: [[27, 19]] } },
  iphoneair: { W: 74.7, H: 156.2, D: 5.64, R: 13.6, N: 2.6, bevel: 1.1, inset: 2.6, front: 'island', back: 'glass', antennas: true,
    buttons: [['l', 28, 7], ['l', 42, 10], ['l', 54.5, 10], ['r', 49, 17], ['r', 108, 19, 'ctrl']],
    camera: { type: 'plateau', h: 26, d: 1.9, lenses: [[0, 0, 6.6]], cx: 17, flash: [[-30, 4.5]], mic: [[-30, -4.5]] } },
  // corner radius and shape fitted to the silhouettes of Samsung's and Google's straight-on product renders
  galaxy: { W: 78.1, H: 163.6, D: 7.9, R: 9.0, N: 2.15, bevel: 0.65, inset: 2.0, front: 'hole', back: 'glass', antennas: true, spen: true,
    buttons: [['r', 47, 22], ['r', 73, 12]],
    // Measured on Samsung's straight-on product render (7.35 px/mm): a 20.6 × 57.1 mm island for the 50 MP ultra wide,
    // 200 MP wide and 5x lenses (16.7 mm rings), and beside it the laser AF, flash and 3x lens (9.1 mm rings)
    camera: { type: 'island', island: { x: 15.4, top: 4.6, w: 20.6, len: 57.1, d: 1.0, ring: 0.6, backRing: 1.0, edge: 0.7 },
      lenses: [[15.4, 14.7, 8.35], [15.4, 32.9, 8.35], [15.4, 51.1, 8.35], [33.3, 32.9, 4.55, 'back']], laser: [[33.3, 14.8, 4.55]], flash: [[33.3, 23.9, 2.0]] } },
  pixel: { W: 72.0, H: 152.8, D: 8.6, R: 12.9, N: 2.0, bevel: 2.3, inset: 2.6, front: 'hole', back: 'glass', antennas: true,
    buttons: [['r', 38, 11], ['r', 57, 22]],
    // Measured on Google Store's product image: a 64.2 × 22.3 mm pill-shaped bar inset from the sides, a 46.1 × 20.5 mm
    // black window with the ultra wide, wide and 5x lenses, flash and temperature sensor on the metal (positions from the bar's centre)
    camera: { type: 'bar', w: 64.2, h: 22.3, d: 3.0, y: 25.1, edge: 0.8, window: [-7.6, 0, 46.1, 20.5],
      lenses: [[-21.9, 0, 4.5], [-6.1, 0, 5.4], [5.5, 0, 3.6]], flash: [[22.3, 4.3, 2.9]], sensor: [[22.3, -4.5, 2.9]] } }
};
// Pro Max: same design at 78.0 × 163.4 mm; button positions scale with the height
SPECS.iphone17promax = Object.assign({}, SPECS.iphone17pro, { W: 78.0, H: 163.4, buttons: SPECS.iphone17pro.buttons.map(([sd, y, len, k]) => [sd, +(y * 163.4 / 150).toFixed(1), len, k]) });
// iPhone 18 Pro keeps the 17 Pro body (71.9 × 150.0 × 8.75 mm, Pro Max 78.0 × 163.4) with a smaller Dynamic Island
SPECS.iphone18pro = Object.assign({}, SPECS.iphone17pro, { island: [15.9, 6.2] });
SPECS.iphone18promax = Object.assign({}, SPECS.iphone17promax, { island: [15.9, 6.2] });

// ---- camera hardware, modelled in 3D: profiles are turned on a lathe around the lens axis ----
// pts are [radius, height] pairs walked from the outside in; the axis ends up on +z
function lathe(pts, seg = 72, crease = 40) {
  const g = new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(Math.max(r, 0), z)), seg);
  g.rotateX(Math.PI / 2);
  return smoothNormals(g, crease);
}
const arcPts = (cx, cz, rad, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + rad * Math.cos(a), cz + rad * Math.sin(a)]; });
// a spherical cap with rim radius a and height s: rim at z = 0, apex at z = s
function capGeo(a, s, seg = 64) {
  const R = (a * a + s * s) / (2 * s), th = Math.asin(Math.min(1, a / R));
  const g = new T.SphereGeometry(R, seg, Math.max(6, seg >> 3), 0, Math.PI * 2, 0, th);
  g.rotateX(Math.PI / 2); g.translate(0, 0, s - R); return g;
}
// a camera lens as it is built: a raised metal ring with a rounded top edge and a chamfer, a black
// bezel with a lip, a sapphire cover, and below it the barrel, a coated front element and the pupil.
// h is how far the ring stands proud; h < 0.5 gives a lens set flush under a camera window.
// o.rim: inner edge of the metal top as a fraction of r (Samsung's rings are a thin bright edge, Apple's wider);
// o.wallMat: a different material for the ring's outer wall; o.af: a laser-autofocus window instead of a lens
function lensPro(M, r, dir = -1, ringMat = M.lensRing, h = 1.2, o = {}) {
  const g = new T.Group(); if (dir < 0) g.rotation.y = Math.PI;
  const flush = h < 0.5, add = (geo, mat, cast = false) => { const m = mk(geo, mat, cast); g.add(m); return m; };
  const ga = r * (flush ? 0.8 : 0.745);                  // sapphire radius
  const gz = flush ? h : h * 0.64;                       // sapphire height
  const floor = flush ? 0.02 : Math.max(0.06, h * 0.14); // deepest point of the barrel that can show
  if (!flush) {
    const f = Math.min(0.32, h * 0.3, r * 0.05), rt = r * (o.rim || 0.865), rc = rt - r * 0.04;
    const top = [[r, h - f], ...arcPts(r - f, h - f, f, 0, Math.PI / 2, 6), [rt, h], [rc, h - 0.2], [rc, h - 0.32]];
    if (o.wallMat) { add(lathe([[r, -0.03], [r, h - f]], 96, 35), o.wallMat, true); add(lathe(top, 96, 35), ringMat); }
    else add(lathe([[r, -0.03], ...top], 96, 35), ringMat, true);
    // black bezel: a fine raised lip, then a slope down to the sapphire, then the barrel under it
    add(lathe([[rc, h - 0.32], [rc - r * 0.025, h - 0.25], [rc - r * 0.05, h - 0.27], [ga + 0.01, gz + 0.02], [ga, gz - 0.02]], 96, 30), M.camRing);
    if (o.af) add(lathe([[ga, gz - 0.02], [r * 0.7, gz - (gz - floor) * 0.35], [r * 0.63, gz - (gz - floor) * 0.42], [r * 0.6, floor]], 72, 30), M.barrel);
    const sd = ringShade(M, r, h, 1); g.add(sd);
  } else {
    add(lathe([[r, 0], [r, h], [r * 0.93, h + 0.03], [r * 0.86, h + 0.02], [ga, h - 0.02]], 72, 30), M.camRing);
  }
  if (o.af) {
    // laser autofocus: no lens, a black window with the emitter and the receiver as two dark spots
    [1, -1].forEach((sy) => { const d = add(capGeo(r * 0.2, 0.04), M.afDot); d.position.set(0, sy * r * 0.3, floor + 0.02); });
    const cv = add(capGeo(ga + 0.005, 0.05), M.lensGlass); cv.position.z = gz - 0.005; cv.renderOrder = 4;
    return g;
  }
  // the sapphire cover, with everything that lies under it (see lensMaterial)
  const look = add(new T.CircleGeometry(ga + 0.04, 96), M.lensLook); look.position.z = gz - 0.012;
  return g;
}
// LED flash: a thin metal rim round a frosted diffuser with Fresnel rings, under a clear cover
function flashAt(M, x, y, z, r, dir = -1) {
  const g = new T.Group(); g.position.set(x, y, z); if (dir < 0) g.rotation.y = Math.PI;
  g.add(mk(lathe([[r, -0.02], [r, 0.1], [r * 0.95, 0.15], [r * 0.88, 0.12], [r * 0.85, 0.02]], 72, 40), M.lensRing, false));
  const d = new T.Mesh(new T.CircleGeometry(r * 0.86, 72), M.flash); d.position.z = 0.05; g.add(d);
  const c = new T.Mesh(capGeo(r * 0.86, 0.06), M.lensGlass); c.position.z = 0.05; c.renderOrder = 4; g.add(c);
  return g;
}
// LiDAR scanner and similar sensors: a black glass window, very slightly domed, in a fine dark rim
function sensorAt(M, x, y, z, r, dir = -1, mat = M.island) {
  const g = new T.Group(); g.position.set(x, y, z); if (dir < 0) g.rotation.y = Math.PI;
  g.add(mk(lathe([[r, -0.02], [r, 0.08], [r * 0.94, 0.11], [r * 0.9, 0.04]], 64, 40), M.camRing, false));
  const w = mk(capGeo(r * 0.9, 0.05), mat, false); w.position.z = 0.04; g.add(w);
  return g;
}
function dotAt(M, mat, x, y, z, r, dir = -1) { const m = new T.Mesh(new T.CircleGeometry(r, 32), mat); m.position.set(x, y, z); if (dir < 0) m.rotation.y = Math.PI; return m; }
// Fresnel pattern of an LED flash diffuser
let flashTexC = null;
function flashTex() {
  if (flashTexC) return flashTexC;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, '#fff8e6'); gr.addColorStop(0.36, '#f7f1e3'); gr.addColorStop(0.44, '#e4dfd3'); gr.addColorStop(0.8, '#f1ede5'); gr.addColorStop(1, '#ddd8cd');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  // soft Fresnel steps: low contrast so they read as frosting, not as a mesh
  for (let rr = 60; rr < 124; rr += 12) { x.strokeStyle = 'rgba(150,140,120,0.10)'; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, rr, 0, Math.PI * 2); x.stroke(); }
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; flashTexC = t; return t;
}

// one modeller for all phones, driven by SPECS
function buildHandset(M, S) {
  const g = new T.Group(), { W, H, D, R, N } = S;
  const body = mk(slab(W, H, D, R, S.bevel, N, 24), M.frame); g.add(body);
  const backZ = -D / 2 - 0.01;
  if (S.back === 'metalWindow') {
    g.add(flat(rrShape(W - 1.6, H - 1.6, R - 0.8, N, 24), M.backMetal, backZ, true));
    // the glass panel below the plateau: nearly full width, ending a few millimetres from the bottom
    const wh = H - S.camera.h - 7.8;
    const win = flat(rrShape(W - 7, wh, 9, 2.4, 20), M.back, backZ - 0.01, true); win.position.y = (0.2 - S.camera.h) / 2; g.add(win);
  } else g.add(flat(rrShape(W - 1.6, H - 1.6, R - 0.8, N, 24), M.back, backZ, true));
  // front glass, screen and glare
  g.add(flat(rrShape(W - 0.9, H - 0.9, R - 0.45, N, 24), M.glass, D / 2 + 0.01));
  const sw = W - 2 * S.inset, sh = H - 2 * S.inset;
  const scr = new T.Mesh(screenGeo(sw, sh, R - S.inset * 0.95, N), M.screen); scr.position.z = D / 2 + 0.03; g.add(scr);
  const glare = flat(rrShape(W - 0.9, H - 0.9, R - 0.45, N, 24), M.glare, D / 2 + 0.09); g.add(glare);
  const ear = flat(rrShape(S.front === 'hole' ? 9 : 11, 0.5, 0.25), M.hole, D / 2 + 0.05); ear.position.y = H / 2 - (S.inset * 0.5); g.add(ear);
  let notch;
  if (S.front === 'island') {
    notch = new T.Group(); notch.position.set(0, sh / 2 - 5.2, D / 2 + 0.06); g.add(notch);
    const [iw, ih] = S.island || [20.2, 6.0];
    notch.add(flat(rrShape(iw, ih, ih / 2, 2, 18), M.island, 0));
    const lx = iw / 2 - ih / 2, lr = Math.min(1.55, ih * 0.26), at = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); notch.add(m); };
    at(new T.RingGeometry(lr * 0.98, lr * 1.32, 48), M.camRing, lx, 0, 0.012);
    at(new T.CircleGeometry(lr, 48), M.camGlass, lx, 0, 0.014);
    at(new T.RingGeometry(lr * 0.42, lr * 0.62, 40), M.camIris, lx, 0, 0.016);
    at(new T.CircleGeometry(lr * 0.3, 32), M.island, lx, 0, 0.017);
    at(new T.CircleGeometry(lr * 0.16, 20), M.camGlint, lx - lr * 0.38, lr * 0.36, 0.018);
  } else {
    notch = new T.Group(); notch.position.set(0, sh / 2 - 4.2, D / 2 + 0.06); g.add(notch);
    notch.add(new T.Mesh(new T.CircleGeometry(1.8, 40), M.island));
    const hg = new T.Mesh(new T.CircleGeometry(1.2, 40), M.camGlass); hg.position.z = 0.01; notch.add(hg);
    const hi = new T.Mesh(new T.RingGeometry(0.42, 0.64, 32), M.camIris); hi.position.z = 0.012; notch.add(hi);
    const hgl = new T.Mesh(new T.CircleGeometry(0.17, 16), M.camGlint); hgl.position.set(-0.42, 0.4, 0.014); notch.add(hgl);
  }
  // drawn after the screen, in layer order, so depth ties at small scales can't hide them
  notch.children.forEach((c, i) => { c.renderOrder = 1 + i; });
  // edges: antennas, ports, buttons
  if (S.antennas) antennaLines(g, M, W, H, D, S.bevel + 0.15);
  // bottom edge: a real USB-C opening with its tongue, speaker and microphone holes, the S Pen silo
  const rect = openFace(body.geometry, 'y', -1, H / 2);
  if (rect) {
    // grille holes stop short of the antenna breaks at W/2 − 16
    const band = rect.v1 - rect.v0, holes = Math.min(S.front === 'hole' ? 8 : 6, Math.floor((W / 2 - 17.6 - 8.5) / 1.9) + 1), hole = (u) => ({ kind: 'hole', u, v: 0, w: 1.24, h: 1.24, depth: 0.9, chamfer: 0.1 });
    const list = [{ kind: 'usbc', u: 0, v: 0, w: 8.5, h: Math.min(2.7, band - 0.9), depth: 3.5, chamfer: 0.25 }];
    for (let i = 0; i < holes; i++) { list.push(hole(8.5 + i * 1.9)); if (i < Math.ceil(holes / 2)) list.push(hole(-8.5 - i * 1.9)); }
    if (S.spen) list.push({ kind: 'pen', u: -W / 2 + 13, v: 0, w: 5.2, h: Math.min(3.0, band - 0.6), depth: 5, chamfer: 0.2 });
    body.add(portFace(M, rect, 'y', -1, H / 2, list, M.frame));
  } else bottomEdge(g, M, H, D, S.front === 'hole' ? 8 : 6);
  // Buttons, modelled the way they look on the real phones: separate capsules with fully rounded
  // ends and softly rounded faces, slightly proud of the flat frame, each sitting in a fine recess.
  // Camera Control is a flush sapphire pad inside a thin metal surround.
  const flatSide = D - 2 * S.bevel - 0.3;                      // height of the flat band on the frame side
  const toSide = new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0));
  const capsule = (len, bw, thick, bev) => { const geo = slab(len, bw, thick, bw / 2 - 0.01, bev, 2, 24); geo.applyMatrix4(toSide); return geo; };
  S.buttons.forEach(([side, y, len, kind]) => {
    const yy = H / 2 - y, sx = side === 'l' ? -1 : 1, faceX = sx * W / 2, face = sx < 0 ? '-x' : '+x';
    if (kind === 'ctrl') {
      // Camera Control sits flush: a sapphire pill tinted to the finish, outlined by a hairline seam
      const bw = Math.min(3.6, flatSide - 0.4);
      g.add(onFace(rrShape(bw + 0.35, len + 0.35, (bw + 0.35) / 2, 2, 24), M.hole, face, faceX, yy, 0, 0.004));
      g.add(onFace(rrShape(bw, len, bw / 2, 2, 24), M.ctrlGlass, face, faceX, yy, 0, 0.008));
    } else {
      const bw = Math.min(2.9, flatSide), proud = 0.5, thick = 1.4;
      g.add(onFace(rrShape(bw + 0.55, len + 0.55, (bw + 0.55) / 2, 2, 20), M.hole, face, faceX, yy, 0, 0.004));
      const b = mk(capsule(len, bw, thick, 0.5), M.frame); b.position.set(faceX + sx * (proud - thick / 2), yy, 0); g.add(b);
    }
  });
  const C = S.camera, bz = -D / 2;
  if (C.type === 'plateau') {
    // a raised bar across the full width, with a clearly rounded step down to the back
    const ph = C.h, py = H / 2 - 0.8 - ph / 2;
    const plate = mk(slab(W - 1.2, ph, C.d * 2, R - 0.6, Math.min(C.d * 0.95, 1.0), N, 28), M.plateau); plate.position.set(0, py, bz); g.add(plate);
    const pz = bz - C.d, cx = W / 2 - C.cx;   // lenses sit top-left when you look at the back
    C.lenses.forEach(([x, y, r]) => { const l = lensPro(M, r, -1, M.lensRing, C.ring || 1.4); l.position.set(cx - x, py + y, pz); g.add(l); });
    (C.flash || []).forEach(([x, y]) => g.add(flashAt(M, -(W / 2 + x), py + y, pz, C.flashR || 2.1)));
    (C.lidar || []).forEach(([x, y]) => g.add(sensorAt(M, -(W / 2 + x), py + y, pz, C.lidarR || 2.2)));
    (C.mic || []).forEach(([x, y]) => g.add(dotAt(M, M.hole, -(W / 2 + x), py + y, pz - 0.02, C.micR || 0.4)));
  } else if (C.type === 'pill') {
    const px = W / 2 - C.x - C.w / 2, py = H / 2 - C.y - C.h / 2;
    const pill = mk(slab(C.w, C.h, C.d * 2, C.w / 2, Math.min(C.d * 0.9, 0.8), 2, 28), M.backGloss); pill.position.set(px, py, bz); g.add(pill);
    C.lenses.forEach(([x, y, r]) => { const l = lensPro(M, r, -1, M.lensRing, 1.2); l.position.set(px - x, py + y, bz - C.d); g.add(l); });
    (C.flash || []).forEach(([x, y]) => g.add(flashAt(M, W / 2 - x, H / 2 - y, bz, 1.9)));
    (C.mic || []).forEach(([x, y]) => g.add(dotAt(M, M.hole, W / 2 - x, H / 2 - y, bz - 0.02, 0.5)));
  } else if (C.type === 'rings') {
    C.lenses.forEach(([x, y, r]) => { const l = lensPro(M, r, -1, M.lensRing, 1.5); l.position.set(W / 2 - x, H / 2 - y, bz); g.add(l); });
    (C.flash || []).forEach(([x, y]) => g.add(flashAt(M, W / 2 - x, H / 2 - y, bz, 2.0)));
    (C.laser || []).forEach(([x, y]) => g.add(sensorAt(M, W / 2 - x, H / 2 - y, bz, 1.4)));
  } else if (C.type === 'island') {
    // Galaxy S26 Ultra: three lenses on a raised vertical island with real holes for the lenses,
    // the fourth lens, the flash and the laser autofocus straight on the back beside it
    const I = C.island, ix = W / 2 - I.x, iy = H / 2 - I.top - I.len / 2, t = I.d + 0.3;
    const holes = C.lenses.filter((l) => !l[3]).map(([x, y, r]) => [-((W / 2 - x) - ix), (H / 2 - y) - iy, r + 0.05]);
    const plate = mk(profileSlab(I.w, I.len, I.w / 2, t, I.edge, 0.05, 2, 28, holes), M.back);
    plate.rotation.y = Math.PI; plate.position.set(ix, iy, bz - I.d + t / 2); g.add(plate);
    const ringOpt = { rim: 0.95, wallMat: M.ringWall };
    C.lenses.forEach(([x, y, r, onBack]) => { const l = lensPro(M, r, -1, M.lensRing, onBack ? I.backRing : I.d + I.ring, ringOpt); l.position.set(W / 2 - x, H / 2 - y, bz); g.add(l); });
    (C.laser || []).forEach(([x, y, r]) => { const l = lensPro(M, r, -1, M.lensRing, I.backRing, { ...ringOpt, af: true }); l.position.set(W / 2 - x, H / 2 - y, bz); g.add(l); });
    (C.flash || []).forEach(([x, y, r]) => g.add(flashAt(M, W / 2 - x, H / 2 - y, bz, r)));
  } else if (C.type === 'bar') {
    // Pixel 10 Pro: a raised pill-shaped bar inset from the sides, a black glass window over the three
    // lenses, the flash and the temperature sensor on the metal to its right
    const by = H / 2 - C.y, t = C.d + 0.3, top = bz - C.d;
    const bar = mk(profileSlab(C.w, C.h, C.h / 2, t, C.edge, 0.05, 2, 32), M.frame);
    bar.rotation.y = Math.PI; bar.position.set(0, by, bz - C.d + t / 2); g.add(bar);
    const [wx, wy, ww, wh] = C.window;
    const rim = rrShape(ww + 0.9, wh + 0.9, (wh + 0.9) / 2, 2, 32); rim.holes.push(rrShape(ww, wh, wh / 2, 2, 32));
    const bez = flat(rim, M.lensRing, 0, true); bez.position.set(-wx, by + wy, top - 0.015); g.add(bez);
    // the window is black glass: its one reflection comes from the cover layer, as with the MacBook display mask
    const win = flat(rrShape(ww, wh, wh / 2, 2, 32), M.mask, 0, true); win.position.set(-wx, by + wy, top - 0.01); g.add(win);
    C.lenses.forEach(([x, y, r]) => { const l = lensPro(M, r, -1, M.camRing, 0.2); l.position.set(-x, by + y, top - 0.01); g.add(l); });
    const cover = flat(rrShape(ww, wh, wh / 2, 2, 32), M.lensGlass, 0, true); cover.position.set(-wx, by + wy, top - 0.26); cover.renderOrder = 4; g.add(cover);
    (C.flash || []).forEach(([x, y, r]) => g.add(flashAt(M, -x, by + y, top, r)));
    (C.sensor || []).forEach(([x, y, r]) => g.add(sensorAt(M, -x, by + y, top, r, -1, M.sensorGrey)));
  } else if (C.type === 'visor') {
    const vy = H / 2 - C.y;
    const visor = mk(slab(W + 0.2, C.h, C.d * 2, C.h / 2, Math.min(C.d * 0.9, 1.2), 2, 28), M.frame); visor.position.set(0, vy, bz); g.add(visor);
    const vz = bz - C.d - 0.01, [wx, wy, ww, wh] = C.window;
    const win = flat(rrShape(ww, wh, wh / 2, 2, 24), M.island, vz, true); win.position.set(-wx, vy + wy, vz); g.add(win);
    C.lenses.forEach(([x, y, r]) => { const l = lensPro(M, r, -1, M.camRing, 0.2); l.position.set(-x, vy + y, vz); g.add(l); });
    (C.flash || []).forEach(([x, y]) => g.add(flashAt(M, -x, vy + y, vz, 1.7)));
    (C.sensor || []).forEach(([x, y]) => g.add(sensorAt(M, -x, vy + y, vz, 1.3)));
  }
  return { model: g, screen: scr, sw, sh, glare, notch, dims: [W, H, D], hulls: [body] };
}
// iPad Pro 11-inch (M4): 249.7 × 177.5 × 5.3 mm, 1668 × 2420 at 264 ppi.
// iPad Air 11-inch: 247.6 × 178.5 × 6.1 mm, 1640 × 2360 at 264 ppi, one rear lens in a raised ring.
const TABLETS = {
  pro11: { W: 177.5, H: 249.7, D: 5.3, R: 18, res: [1668, 2420], camera: 'module', top: [30, 22], vol: [[36, 17], [56, 17]] },
  air11: { W: 178.5, H: 247.6, D: 6.1, R: 18, res: [1640, 2360], camera: 'single', top: [20.6, 16.7], vol: [[24, 10], [36, 10]] }
};
function buildTablet(M, S) {
  const g = new T.Group(), { W, H, D, R } = S, N = 2.2;
  const body = mk(slab(W, H, D, R, 1.0, N, 24), M.frame); g.add(body);
  g.add(flat(rrShape(W - 1.2, H - 1.2, R - 0.6, N, 22), M.backMetal, -D / 2 - 0.01, true));
  g.add(flat(rrShape(W - 1.0, H - 1.0, R - 0.5, N, 22), M.glass, D / 2 + 0.01));
  const sw = S.res[0] / 264 * 25.4, sh = S.res[1] / 264 * 25.4;
  const scr = new T.Mesh(screenGeo(sw, sh, 9.5, N), M.screen); scr.position.z = D / 2 + 0.03; g.add(scr);
  // front camera sits on the landscape edge, which is the right edge in portrait
  g.add(dotAt(M, M.camGlass, W / 2 - (W - sw) / 4, 0, D / 2 + 0.04, 1.2, 1));
  const glare = flat(rrShape(W - 1.0, H - 1.0, R - 0.5, N, 22), M.glare, D / 2 + 0.08); g.add(glare);
  const [tx, tl] = S.top, top = mk(slab(tl, 1.2, 2.2, 0.55, 0.28), M.frame); top.position.set(W / 2 - tx, H / 2 + 0.2, 0); g.add(top);
  S.vol.forEach(([y, len]) => { const b = mk(slab(1.2, len, 2.2, 0.55, 0.28), M.frame); b.position.set(W / 2 + 0.2, H / 2 - y, 0); g.add(b); });
  [1, -1].forEach((sy) => [1, -1].forEach((sx) => { for (let i = 0; i < 5; i++) g.add(onFace(new T.Shape().absarc(0, 0, 0.55, 0, Math.PI * 2), M.hole, sy > 0 ? '+y' : '-y', sx * (W / 2 - 24 - i * 2.1), sy * H / 2, 0)); }));
  g.add(onFace(rrShape(8.5, 2.4, 1.2), M.hole, '-y', 0, -H / 2, 0));
  if (S.camera === 'module') {
    // lens, LiDAR, flash and mic in a rounded square
    const cam = new T.Group(); cam.position.set(W / 2 - 16, H / 2 - 16, -D / 2); g.add(cam);
    const plate = mk(slab(21, 21, 2.2, 6, 0.8, 2.4), M.backMetal); cam.add(plate);
    const l = lensPro(M, 4.3, -1, M.lensRing, 1.0); l.position.set(3.6, 3.6, -1.1); cam.add(l);
    cam.add(sensorAt(M, 3.6, -5, -1.1, 2.2)); cam.add(flashAt(M, -4.8, 3.6, -1.1, 1.7)); cam.add(dotAt(M, M.hole, -4.8, -4.2, -1.13, 0.45));
  } else {
    // one lens in a raised ring, a microphone below it (measured from Apple's product photo)
    const l = lensPro(M, 5.9, -1, M.lensRing, 1.2); l.position.set(W / 2 - 12.5, H / 2 - 12.5, -D / 2); g.add(l);
    g.add(dotAt(M, M.hole, W / 2 - 12.5, H / 2 - 27.3, -D / 2 - 0.02, 0.55));
  }
  // smart connector
  for (let i = -1; i <= 1; i++) g.add(dotAt(M, M.ring, i * 3, -H / 2 + 6, -D / 2 - 0.02, 0.6));
  return { model: g, screen: scr, sw, sh, glare, hulls: [body] };
}

// ---- real openings in a flat side: ports, jacks, speaker and microphone holes ----
// A rounded slab whose edge follows a profile: a small round-over on top, a larger one underneath
// and a straight band between them, which is where a laptop's ports are cut. w × h in XY, t along Z.
function profileSlab(w, h, r, t, rt, rb, n = 2, seg = 18, holes = []) {
  const pts = rrShape(w, h, r, n, seg).getPoints();
  if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop();
  if (T.ShapeUtils.isClockWise(pts)) pts.reverse();
  const L = pts.length, nrm = pts.map((p, i) => {
    const a = pts[(i - 1 + L) % L], b = pts[(i + 1) % L];
    const e1 = new T.Vector2(p.x - a.x, p.y - a.y).normalize(), e2 = new T.Vector2(b.x - p.x, b.y - p.y).normalize();
    const v = new T.Vector2(e1.y + e2.y, -(e1.x + e2.x)).normalize();
    return v.divideScalar(Math.max(0.5, v.dot(new T.Vector2(e1.y, -e1.x))));
  });
  const prof = [], K = 10;
  for (let k = 0; k <= K; k++) { const a = k / K * Math.PI / 2; prof.push([rb * (1 - Math.sin(a)), -t / 2 + rb * (1 - Math.cos(a))]); }
  for (let k = 0; k <= K; k++) { const a = k / K * Math.PI / 2; prof.push([rt * (1 - Math.cos(a)), t / 2 - rt + rt * Math.sin(a)]); }
  const P = (i, j) => { const p = pts[i % L], q = nrm[i % L], [o, z] = prof[j]; return [p.x - q.x * o, p.y - q.y * o, z]; };
  const out = [];
  const tri = (a, b, c) => out.push(...a, ...b, ...c);
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < L; i++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    tri(a, b, c); tri(a, c, d);
  }
  // caps: the outline pulled in by each round-over
  [[prof[prof.length - 1], 1], [prof[0], -1]].forEach(([[o, z], s]) => {
    const capShape = new T.Shape(pts.map((p, i) => new T.Vector2(p.x - nrm[i].x * o, p.y - nrm[i].y * o)));
    // a hole is a circle [x, y, radius] through the slab, or an outline cut from the top face only
    if (s > 0) holes.forEach((q) => capShape.holes.push(q[0].isVector2 ? new T.Path(q.slice().reverse()) : new T.Path().absarc(q[0], q[1], q[2], 0, Math.PI * 2, true)));
    const cap = new T.ShapeGeometry(capShape, 64);
    const cp = cap.attributes.position, ix = cap.index.array;
    for (let k = 0; k < ix.length; k += 3) {
      const v = [ix[k], ix[k + 1], ix[k + 2]].map((q) => [cp.getX(q), cp.getY(q), z]);
      if (s > 0) tri(v[0], v[1], v[2]); else tri(v[0], v[2], v[1]);
    }
    cap.dispose();
  });
  // hole walls, facing into the hole
  holes.filter((q) => !q[0].isVector2).forEach(([hx, hy, hr]) => {
    const N = 64, P2 = (k, z) => [hx + hr * Math.cos(k / N * Math.PI * 2), hy + hr * Math.sin(k / N * Math.PI * 2), z];
    for (let k = 0; k < N; k++) { const a = P2(k, t / 2), b = P2(k + 1, t / 2), c = P2(k + 1, -t / 2), d = P2(k, -t / 2); tri(a, b, c); tri(a, c, d); }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3));
  return smoothNormals(g, 40);
}
// Remove the flat part of one side (all triangles lying in the plane axis = sign·at) and return the
// opening as a rectangle in face coordinates: u along the side, v across it.
function openFace(geo, axis, sign, at) {
  const p = geo.attributes.position, nm = geo.attributes.normal, ai = axis === 'x' ? 0 : 1, ui = axis === 'x' ? 1 : 0, pa = p.array;
  const keep = [], keepN = []; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < p.count; i += 3) {
    let on = true;
    for (let k = 0; k < 3; k++) if (Math.abs(pa[(i + k) * 3 + ai] - sign * at) > 1e-3) on = false;
    if (on) for (let k = 0; k < 3; k++) { const u = pa[(i + k) * 3 + ui], v = p.getZ(i + k); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    else for (let k = 0; k < 3; k++) { keep.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); keepN.push(nm.getX(i + k), nm.getY(i + k), nm.getZ(i + k)); }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(keep, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(keepN, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  geo.clearGroups(); geo.computeBoundingBox(); geo.computeBoundingSphere();
  return u0 < u1 ? { u0, u1, v0, v1 } : null;
}
// Outlines of the openings, centred on 0, as polylines (u, v)
function portOutline(kind, w, h) {
  if (kind === 'jack' || kind === 'hole') return new T.Shape().absarc(0, 0, w / 2, 0, Math.PI * 2).getPoints(kind === 'hole' ? 20 : 40);
  if (kind === 'hdmi') {
    // HDMI type A: square shoulders, the lower corners cut off at 45°
    const a = w / 2, b = h / 2, c = h * 0.3, r = 0.35, s = new T.Shape();
    s.moveTo(-a + r, b); s.lineTo(a - r, b); s.quadraticCurveTo(a, b, a, b - r); s.lineTo(a, -b + c); s.lineTo(a - c, -b); s.lineTo(-a + c, -b); s.lineTo(-a, -b + c); s.lineTo(-a, b - r); s.quadraticCurveTo(-a, b, -a + r, b);
    return s.getPoints(4);
  }
  return rrShape(w, h, h / 2, 2, 12).getPoints();
}
function offsetLoop(pts, d) {
  const L = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + L) % L], b = pts[(i + 1) % L];
    const e1 = new T.Vector2(p.x - a.x, p.y - a.y).normalize(), e2 = new T.Vector2(b.x - p.x, b.y - p.y).normalize();
    const v = new T.Vector2(e1.y + e2.y, -(e1.x + e2.x)).normalize();
    const k = Math.max(0.5, v.dot(new T.Vector2(e1.y, -e1.x)));
    return new T.Vector2(p.x + v.x * d / k, p.y + v.y * d / k);
  });
}
// Builds the side face with its openings and, behind each opening, the socket: a chamfered entry,
// walls running into the body, a back wall, and whatever sits inside (USB-C tongue, MagSafe pins...).
// Everything is made in face space (u, v, out) and placed with one matrix, so mirrored sides just work.
function portFace(M, rect, axis, sign, at, ports, faceMat) {
  const grp = new T.Group(); grp.matrixAutoUpdate = false;
  const U = axis === 'x' ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0), V = new T.Vector3(0, 0, 1);
  const O = axis === 'x' ? new T.Vector3(sign, 0, 0) : new T.Vector3(0, sign, 0);
  grp.matrix.makeBasis(U, V, O).setPosition(O.clone().multiplyScalar(at));
  const loops = ports.map((q) => {
    let pts = portOutline(q.kind, q.w, q.h);
    if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop();
    if (T.ShapeUtils.isClockWise(pts)) pts.reverse();
    pts = pts.map((p) => new T.Vector2(p.x + q.u, p.y + q.v));
    const c = q.chamfer != null ? q.chamfer : 0.25;
    return { q, pts, outer: offsetLoop(pts, c), c };
  });
  // the face itself, with the outer edge of every chamfer cut out of it
  const shape = new T.Shape([new T.Vector2(rect.u0, rect.v0), new T.Vector2(rect.u1, rect.v0), new T.Vector2(rect.u1, rect.v1), new T.Vector2(rect.u0, rect.v1)]);
  loops.forEach((l) => shape.holes.push(new T.Path(l.outer.slice().reverse())));
  const face = mk(new T.ShapeGeometry(shape), faceMat, false); face.geometry.computeVertexNormals(); grp.add(face);
  const tris = { rim: [], wall: [], back: [] };
  const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  loops.forEach(({ q, pts, outer, c }) => {
    const n = pts.length, dep = q.depth || 3;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      quad(tris.rim, [outer[i].x, outer[i].y, 0], [outer[j].x, outer[j].y, 0], [pts[j].x, pts[j].y, -c], [pts[i].x, pts[i].y, -c]);
      quad(tris.wall, [pts[i].x, pts[i].y, -c], [pts[j].x, pts[j].y, -c], [pts[j].x, pts[j].y, -dep], [pts[i].x, pts[i].y, -dep]);
    }
    if (q.kind !== 'mag') {
      const bk = new T.ShapeGeometry(new T.Shape(pts)), bp = bk.attributes.position, bi = bk.index.array;
      for (let k = 0; k < bi.length; k++) tris.back.push(bp.getX(bi[k]), bp.getY(bi[k]), -dep);
      bk.dispose();
    }
    // what sits inside
    const box = (bw, bh, z0, z1, cu, cv, mat) => { const m = mk(new T.BoxGeometry(bw, bh, z1 - z0), mat, false); m.position.set(cu, cv, (z0 + z1) / 2); grp.add(m); return m; };
    if (q.kind === 'usbc') box(q.w * 0.78, 0.62, -dep, -c - 0.9, q.u, q.v - q.h * 0.04, M.tongue);
    if (q.kind === 'hdmi') { box(q.w * 0.8, 1.3, -dep, -c - 1.1, q.u, q.v + q.h * 0.12, M.tongue); box(q.w * 0.7, 0.12, -c - 1.12, -c - 1.1, q.u, q.v + q.h * 0.12 - 0.66, M.pin); }
    if (q.kind === 'sd') box(q.w * 0.92, 0.25, -dep, -dep + 0.4, q.u, q.v - q.h * 0.2, M.tongue);
    if (q.kind === 'mag') {
      // MagSafe 3: a shallow metal floor, a dark strip across the middle and five spring pins
      const fl = new T.ShapeGeometry(new T.Shape(pts)); const f = mk(fl, M.magFloor, false); f.position.z = -dep; grp.add(f);
      const strip = mk(new T.ShapeGeometry(rrShape(q.w * 0.62, q.h * 0.38, q.h * 0.19, 2, 10)), M.portBack, false); strip.position.set(q.u, q.v, -dep + 0.04); grp.add(strip);
      for (let k = -2; k <= 2; k++) { const pin = mk(slab(0.72, 0.5, 0.3, 0.24, 0.1, 2, 8), M.pin, false); pin.position.set(q.u + k * 1.65, q.v, -dep + 0.15); grp.add(pin); }
    }
    if (q.kind === 'slot') for (let k = -Math.floor(q.w / 2 / 0.9) + 1; k < q.w / 2 / 0.9 - 1; k++) box(0.32, q.h * 0.9, -dep, -dep + 0.5, q.u + k * 0.9, q.v, M.portIn);
  });
  const mesh = (arr, mat) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); const m = mk(smoothNormals(g, 35), mat, false); grp.add(m); return m; };
  mesh(tris.rim, faceMat); mesh(tris.wall, M.portIn);
  if (tris.back.length) { const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(tris.back, 3)); bg.computeVertexNormals(); grp.add(mk(bg, M.portBack, false)); }
  grp.updateMatrixWorld(true);
  return grp;
}

// Sizes from Apple's spec pages (width × depth × closed height; display pixels at the stated ppi).
// Base and lid thickness add up to the closed height with 0.3 mm between them.
const LAPTOPS = {
  // the 14-inch base and lid split (11.4 + 3.8 of the 15.5 mm) is measured on Apple's side photo; the 16-inch uses the same split of its 16.8 mm
  mbp14: { W: 312.6, Dp: 221.2, Tk: 11.4, Lt: 3.8, Hl: 215, R: 9, ppi: 254, res: [3024, 1964], top: 5.2, notch: [32, 6.6], grilles: [12, 108], pad: [130, 80.9], kb: 74, padGap: 5.2, ports: 'pro', edge: [0.6, 4.5] },
  mbp16: { W: 355.7, Dp: 248.1, Tk: 12.4, Lt: 4.1, Hl: 242, R: 9.5, ppi: 254, res: [3456, 2234], top: 5.2, notch: [32, 6.6], grilles: [24, 132], pad: [160.4, 99.8], kb: 81.6, padGap: 6, ports: 'pro', edge: [0.6, 4.9] },
  air13: { W: 304.1, Dp: 215, Tk: 7.6, Lt: 3.4, Hl: 209, R: 9, ppi: 224, res: [2560, 1664], top: 5.0, notch: [30, 6.2], pad: [121, 79], kb: 69, padGap: 6, ports: 'air', edge: [0.5, 3.2] },
  air15: { W: 340.4, Dp: 237.6, Tk: 7.8, Lt: 3.4, Hl: 231, R: 9.5, ppi: 224, res: [2880, 1864], top: 5.0, notch: [30, 6.2], pad: [135, 86], kb: 77, padGap: 6, ports: 'air', edge: [0.5, 3.2] },
  neo: { W: 297.5, Dp: 206.4, Tk: 8.5, Lt: 3.9, Hl: 200, R: 10, ppi: 219, res: [2408, 1506], top: 8.4, notch: null, pad: [116, 74], kb: 66, padGap: 6, noTouch: true, ports: 'neo', edge: [0.6, 3.4] }
};
// Port openings, measured on Apple's side photos: [kind, mm from the back edge to the centre, mm from the top of the base to the centre].
// Opening sizes (w × h, before the chamfered entry) come from the same photos.
const PORT_SIZE = { usbc: [8.2, 2.4, 3.5, 0.25], mag: [16.2, 3.2, 0.8, 0.3], jack: [3.4, 3.4, 4, 0.25], hdmi: [14.2, 4.0, 3, 0.25], sd: [26.2, 2.3, 3, 0.2], slot: [28, 1.1, 1.0, 0.15] };
const PORTS = {
  pro: { left: [['mag', 27.8, 3.7], ['usbc', 46.3, 3.7], ['usbc', 61.2, 3.7], ['jack', 74.1, 4.1]], right: [['hdmi', 27.8, 4.4], ['usbc', 46.3, 3.9], ['sd', 70.9, 4.1]] },
  air: { left: [['mag', 23.5, 2.7], ['usbc', 42.1, 2.7], ['usbc', 57.0, 2.7]], right: [['jack', 23.6, 3.1]] },
  neo: { left: [['usbc', 23.8, 2.9], ['usbc', 39.2, 2.9]], right: [['slot', 35, 2.9], ['jack', 55, 2.9]] }
};
function buildLaptop(M, S) {
  const g = new T.Group(), { W, Dp, Tk, Lt, Hl } = S, top = Tk / 2, wellZ = -Dp / 2 + S.kb, kb = buildKeyboard(M, !S.noTouch);
  // the base: a small round-over along the top, a long curve underneath, a straight band between
  const [rt, rb] = S.edge, baseGeo = profileSlab(W, Dp, S.R, Tk, rt, rb, 2.2, 18, [kb.userData.cut.map((p) => new T.Vector2(p.x, p.y - wellZ))]);
  const base = mk(baseGeo, M.frame); base.rotation.x = -Math.PI / 2; g.add(base);
  // ports are real openings: the flat part of each side is replaced by a face with holes and sockets behind
  [['left', -1], ['right', 1]].forEach(([side, sx]) => {
    const rect = openFace(baseGeo, 'x', sx, W / 2); if (!rect) return;
    const list = PORTS[S.ports][side].map(([kind, d, dt]) => { const [w, h, depth, chamfer] = PORT_SIZE[kind]; return { kind, w, h, depth, chamfer, u: Dp / 2 - d, v: top - dt }; });
    base.add(portFace(M, rect, 'x', sx, W / 2, list, M.frame));
  });
  kb.rotation.x = -Math.PI / 2; kb.position.set(0, top, wellZ); g.add(kb);
  if (S.grilles) {
    // speaker grilles fill the margins beside the keyboard on the Pro models
    const [gw, gl] = S.grilles, gx = (W / 2 + KB.well[0] / 2) / 2;
    M.grille.map = dotGrille(gw, gl, 1.5);
    [-1, 1].forEach((sx) => { const gr = new T.Mesh(new T.PlaneGeometry(gw, gl), M.grille); gr.rotation.x = -Math.PI / 2; gr.position.set(sx * gx, top + 0.03, wellZ); g.add(gr); });
  }
  const [pw, ph] = S.pad;
  const pad = new T.Mesh(new T.ShapeGeometry(rrShape(pw, ph, 7, 2, 12)), M.pad); pad.rotation.x = -Math.PI / 2; pad.position.set(0, top + 0.03, Dp / 2 - S.padGap - ph / 2); g.add(pad);
  const gapS = rrShape(pw + 0.5, ph + 0.5, 7.25, 2, 12); gapS.holes.push(rrShape(pw - 0.02, ph - 0.02, 7, 2, 12)); const gapM = mk(new T.ShapeGeometry(gapS), M.padLine, false); gapM.rotation.x = -Math.PI / 2; gapM.position.set(0, top + 0.02, pad.position.z); g.add(gapM);
  const fx = W / 2 - 26, fz = Dp / 2 - 20, fh = Tk > 9 ? 1 : 0.6;
  [[-fx, -fz], [fx, -fz], [-fx, fz], [fx, fz]].forEach(([x, z]) => { const f = mk(new T.CylinderGeometry(5, 5, fh, 28), M.black, false); f.position.set(x, -top - fh / 2, z); g.add(f); });
  const hr = Math.min(3.2, Tk * 0.32);
  const hinge = mk(new T.CylinderGeometry(hr, hr, W - 70, 32), M.frame); hinge.rotation.z = Math.PI / 2; hinge.position.set(0, top + hr * 0.19, -Dp / 2 + 6); g.add(hinge);
  const lid = new T.Group(); lid.position.set(0, top + 0.8, -Dp / 2 + 6); g.add(lid);
  // the lid: a thin aluminium rim, then a black rubber gasket round the edge of the cover glass
  const lb = Math.min(0.8, Lt * 0.22), gi = 1.6;
  const shell = mk(slab(W, Hl, Lt, S.R, lb, 2.2, 18), M.frame); shell.position.set(0, Hl / 2, -Lt / 2); lid.add(shell);
  const gs = rrShape(W - 2 * lb, Hl - 2 * lb, S.R - lb, 2.2, 16); gs.holes.push(rrShape(W - 2 * gi, Hl - 2 * gi, S.R - gi, 2.2, 16));
  const gasket = flat(gs, M.gasket, 0.06); gasket.position.y = Hl / 2; lid.add(gasket);
  // the cover glass: the display mask printed under it is plain black, and the glare layer gives
  // glass, mask, notch and image the same single reflection, as one sheet of glass does
  const bez = flat(rrShape(W - 2 * gi, Hl - 2 * gi, S.R - gi, 2.2, 16), M.mask, 0.02); bez.position.y = Hl / 2; lid.add(bez);
  const sw = +(S.res[0] / S.ppi * 25.4).toFixed(2), sh = +(S.res[1] / S.ppi * 25.4).toFixed(2), sTop = Hl - S.top;
  const scr = new T.Mesh(screenGeo(sw, sh, [0, 7.5, 7.5, 0], 2), M.screen); scr.position.set(0, sTop - sh / 2, 0.05); lid.add(scr);
  let camY = Hl - S.top / 2;
  if (S.notch) {
    // the notch is part of the same black mask: the display simply stops round the camera housing.
    // Its lower corners are rounded to about a third of its height (Apple's close-up of the notch).
    const [nw, nh] = S.notch, nr = nh * 0.32;
    const notch = flat(rrShape(nw, nh + 0.6, [nr, 0, 0, nr], 2, 14), M.mask, 0.07); notch.position.y = sTop - nh / 2 + 0.3; notch.renderOrder = 1; lid.add(notch);
    camY = sTop - nh / 2;
  }
  // FaceTime camera behind the glass: a dark metal ring, the lens with its coated element, the pupil
  const cam = new T.Group(); cam.position.set(0, camY, 0.08); lid.add(cam);
  [[new T.RingGeometry(0.62, 1.12, 48), M.camRing], [new T.CircleGeometry(0.64, 48), M.coat], [new T.RingGeometry(0.28, 0.4, 40), M.camIris], [new T.CircleGeometry(0.22, 32), M.pupil]]
    .forEach(([geo, mat], i) => { const m = new T.Mesh(geo, mat); m.position.z = i * 0.004; m.renderOrder = 2 + i; cam.add(m); });
  const glare = flat(rrShape(W - 2 * gi, Hl - 2 * gi, S.R - gi, 2.2, 16), M.glare, 0.09); glare.position.y = Hl / 2; lid.add(glare);
  // what the light and the lid handle need to know: the lid's half size and middle, the base's half size,
  // and where the middle of the lid's free edge is at any opening angle
  const grip = { path: 'device.lid', min: 0, max: 135, half: 27, dir: new T.Vector3(1, 0, 0),
    at: (a, out) => { const r = (90 - a) * deg, y = Hl + 9, z = -Lt / 2; return out.set(0, lid.position.y + y * Math.cos(r) - z * Math.sin(r), lid.position.z + y * Math.sin(r) + z * Math.cos(r)); } };
  return { model: g, screen: scr, sw, sh, glare, lid, lidRect: [W / 2, Hl / 2, Hl / 2], baseBox: [W / 2, top, Dp / 2], notchMM: S.notch ? S.notch[1] : 0, hinge: grip, hulls: [base, shell] };
}

// iPhone Duo. Open 164.6 × 117.8 × 5.2 mm with a 1878 × 2670 inner display at 430 ppi;
// closed 84.1 × 117.8 × 11.3 mm with a 1398 × 2034 outer display at 460 ppi.
// The camera layout is measured from Apple's product photos, from the camera half's outer edge.
const DUO = { W: 164.6, H: 117.8, D: 5.2, R: 9.6, N: 2.4, inset: 3.45, gap: 0.9,
  pill: [8.7, 43.5, 18.2], lensY: 14.1, lenses: [[17.3, 6.6], [32.6, 6.6]], mic: [45, 10.5], flash: [45, 17.7], buttons: [[25.5, 8.5], [35.5, 8.5]] };
const DUO_INNER = [2670 / 430 * 25.4, 1878 / 430 * 25.4], DUO_OUTER = [1398 / 460 * 25.4, 2034 / 460 * 25.4];
// the camera half's back: a pill with two lenses at the outer edge, mic slit over the flash
function duoBack(M, g, xo, yTop, bz) {
  const S = DUO, [pd, pw, ph] = S.pill, cy = yTop - S.lensY;
  const pill = mk(slab(pw, ph, 2.4, ph / 2, 0.9, 2, 28), M.backGloss); pill.position.set(xo - pd - pw / 2, cy, bz); g.add(pill);
  const pz = bz - 1.2;
  S.lenses.forEach(([d, r]) => { const l = lensPro(M, r, -1, M.lensRing, 1.2); l.position.set(xo - d, cy, pz); g.add(l); });
  g.add(flashAt(M, xo - S.flash[0], yTop - S.flash[1], pz, 1.7));
  const mic = flat(rrShape(2.2, 0.8, 0.4), M.hole, pz - 0.02, true); mic.position.x = xo - S.mic[0]; mic.position.y = yTop - S.mic[1]; g.add(mic);
}
function duoButtons(M, g, xo, H, z) {
  DUO.buttons.forEach(([d, len]) => { const b = mk(slab(len, 1.4, 2.2, 0.7, 0.45), M.frame); b.position.set(xo - d, H / 2 + 0.25, z); g.add(b); });
}
// a flat panel split at x = 0 whose right half can turn about the hinge
const FLEX = 4.2;   // half the width of the strip that curves round the hinge, mm
function foldGeo(w, h, r, n) {
  const pos = [], idx = [], add = (g) => { const p = g.attributes.position, base = pos.length / 3; for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), 0); g.index.array.forEach((v) => idx.push(v + base)); g.dispose(); };
  [[-1, [0, 0, r, r]], [1, [r, r, 0, 0]]].forEach(([sx, rad]) => { const g = new T.ShapeGeometry(rrShape(w / 2 - FLEX, h, rad, n, 28)); g.translate(sx * (w / 4 + FLEX / 2), 0, 0); add(g); });
  add(new T.PlaneGeometry(FLEX * 2, h, 24, 1));
  const geo = new T.BufferGeometry(), nv = pos.length / 3;
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: nv * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(nv * 2), 2));
  geo.setIndex(idx); geo.userData = { w, h, orig: Float32Array.from(pos) };
  setUV(geo, false);
  return geo;
}
// turn the left half by th about a vertical axis za in front of the panel; the strip in the middle follows a smooth curve
function bendGeo(geo, za, th) {
  const p = geo.attributes.position, nm = geo.attributes.normal, { orig } = geo.userData, turn = (x, q) => { const c = Math.cos(q), s = Math.sin(q); return [x * c - za * s, za - x * s - za * c]; };
  const P0 = turn(-FLEX, th), P1 = turn(0, th / 2), P2 = [FLEX, 0], S = Math.sin(th), C = Math.cos(th);
  for (let i = 0; i < p.count; i++) {
    const x = orig[i * 3], y = orig[i * 3 + 1];
    if (x >= FLEX) { p.setXYZ(i, x, y, 0); nm.setXYZ(i, 0, 0, 1); } else if (x <= -FLEX) { const q = turn(x, th); p.setXYZ(i, q[0], y, q[1]); nm.setXYZ(i, S, 0, C); }
    else {
      const t = (x + FLEX) / (2 * FLEX), u = 1 - t, k = [0, 1].map((j) => u * u * P0[j] + 2 * u * t * P1[j] + t * t * P2[j]), d = [0, 1].map((j) => u * (P1[j] - P0[j]) + t * (P2[j] - P1[j])), l = Math.hypot(d[0], d[1]) || 1;
      p.setXYZ(i, k[0], y, k[1]); nm.setXYZ(i, -d[1] / l, 0, d[0] / l);
    }
  }
  p.needsUpdate = true; nm.needsUpdate = true; geo.computeBoundingBox(); geo.computeBoundingSphere();
}
/* The fold, as iOS draws it. While the hinge moves, the picture stays where it is in space and the glass swings across
   it: sharp at the hinge, blurred and dark towards the moving edge, and the outer screen hands over to the inner one.
   When the hinge stops, the picture settles onto the glass. Behaviour from Apple's demo, hands-on photos and Empirical
   Health's measured reconstruction; the amounts are matched by eye. All lengths are mm in the phone's own space, with
   the hinge at x = 0. */
const FOLD = {
  fx: { value: 0 }, inner: { value: 0 }, cover: { value: 0 }, still: { value: 0 }, bright: { value: new T.Vector4(1, 1, 1, 1) },   // see foldLook
  cx: { value: 0 }, coverX: { value: 0 }, mixA: { value: 0 }, restA: { value: 0 }, sizeA: { value: new T.Vector2(1, 1) }, sizeB: { value: new T.Vector2(1, 1) }, mapA: { value: null }, xfB: { value: new T.Vector4(1, 1, 0, 0) }, inv: { value: new T.Matrix4() }
};
function addFold(m, cover) {
  const prev = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'diora-fold-' + (cover ? 'cover' : 'inner');
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); Object.entries(FOLD).forEach(([k, v]) => { sh.uniforms['f_' + k] = v; }); sh.uniforms.f_turn = TURN;
    sh.vertexShader = need(need(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vFP; uniform mat4 f_inv;'), '#include <begin_vertex>', '#include <begin_vertex>\nvFP = (f_inv * modelMatrix * vec4(position, 1.0)).xyz;');
    let f = need(sh.fragmentShader, '#include <map_pars_fragment>', `#include <map_pars_fragment>
      varying vec3 vFP; uniform float f_fx, f_inner, f_cover, f_still, f_cx, f_coverX, f_mixA, f_restA, f_turn; uniform vec4 f_bright, f_xfB; uniform vec2 f_sizeA, f_sizeB; uniform sampler2D f_mapA;
      const float COVER = ${cover ? '1.0' : '0.0'};
      vec3 fDecode(vec3 c) {
        #ifdef DECODE_VIDEO_TEXTURE
          return mix(pow(c * 0.9478672986 + 0.0521327014, vec3(2.4)), c * 0.0773993808, vec3(lessThanEqual(c, vec3(0.04045))));
        #else
          return c;
        #endif
      }
      float fHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      // the picture at Q (mm from its middle), blurred over rad mm; outside it there is only black, which bleeds in softly
      vec3 fTap(sampler2D t, vec2 Q, vec2 size, vec4 xf, float soft, float lod, bool vid) {
        vec2 uv = Q / size + 0.5, e = soft / size, k = smoothstep(-e, e, uv) * (1.0 - smoothstep(1.0 - e, 1.0 + e, uv)); vec3 c = texture2DLodEXT(t, clamp(uv, 0.0, 1.0) * xf.xy + xf.zw, lod).rgb; return (vid ? fDecode(c) : c) * k.x * k.y;
      }
      vec3 fPic(sampler2D t, vec2 Q, vec2 size, vec4 xf, float rad, bool vid) {
        vec2 px = vec2(textureSize(t, 0)) * xf.xy / size; float per = max(length(dFdx(Q) * px), length(dFdy(Q) * px)), lod = log2(max(1.0, max(per, rad * px.x * 0.34)));
        if (rad < 0.05) return fTap(t, Q, size, xf, 0.02, log2(max(1.0, per)), vid);
        float a0 = (fHash(gl_FragCoord.xy) + f_turn) * 6.2831853, ws = 0.0; vec3 s = vec3(0.0);
        for (int i = 0; i < 30; i++) { float r2 = (float(i) + 0.5) / 30.0, w = exp(-2.2 * r2), a = a0 + float(i) * 2.39996323; s += fTap(t, Q + vec2(cos(a), sin(a)) * sqrt(r2) * rad, size, xf, 0.3 + rad * 0.5, lod, vid) * w; ws += w; }
        return s / ws;
      }
      vec4 fScreen() {
        // where this bit of glass is on its own screen, and how far it is from the hinge
        vec2 own = (vSU - 0.5) * (COVER > 0.5 ? f_sizeA : f_sizeB); bool moving = COVER > 0.5 || own.x < 0.0; float d = COVER > 0.5 ? vSU.x : clamp(abs(own.x) / (0.5 * f_sizeB.x), 0.0, 1.0);
        // the straight line from a viewer in front, through the glass, to the picture's plane
        vec3 eye = vec3(f_coverX * 0.5, 0.0, 430.0); vec2 seen = eye.xy + (vFP.xy - eye.xy) * (eye.z / (eye.z - vFP.z)); float p = COVER > 0.5 ? f_cover : f_inner;
        float rad = f_fx * (moving ? 11.0 * p * pow(d, 1.5) + 1.2 * p * p : f_still), dim = moving ? clamp(p * smoothstep(0.0, mix(1.25, 0.3, p * p), d) * mix(0.75, 1.12, p), 0.0, 1.0) : 0.0;
        vec2 QB = mix(own, seen - vec2(f_cx, 0.0), f_fx), QA = mix(own, seen - vec2(f_coverX, 0.0), f_fx); float a = mix(COVER > 0.5 ? f_restA : 0.0, f_mixA, f_fx);
        vec3 c = vec3(0.0); if (a < 0.999) c += (1.0 - a) * fPic(map, QB, f_sizeB, f_xfB, rad, true); if (a > 0.001) c += a * fPic(f_mapA, QA, f_sizeA, vec4(1.0, 1.0, 0.0, 0.0), rad, false);
        if (COVER < 0.5) c *= 1.0 - 0.045 * (1.0 - smoothstep(2.25, 2.5, distance(own, vec2(36.0, 0.5 * f_sizeB.y - 8.0))));
        float b = COVER > 0.5 ? mix(f_bright.z, f_bright.w, f_fx) : mix(f_bright.x, f_bright.y, f_fx); return vec4(c * b * (1.0 - dim * f_fx), 1.0);
      }`);
    f = need(f, 'vec4 pxBase = texture2D(map, vUv); PX_DECODE(pxBase.rgb); pxBase.rgb = pxCrisp(pxBase.rgb);', 'vec4 pxBase = fScreen();'); f = need(f, 'pk = uPixOn *', 'pk = COVER > 0.5 ? 0.0 : uPixOn * (1.0 - f_fx) *'); sh.fragmentShader = f;
  };
}
function buildDuo(M) {
  // the hinge axis lies in the plane of the inner display, so the display bends without a gap
  const S = DUO, { W, H, D, R, N } = S, hw = W / 2, zA = D / 2 + 0.03;
  const g = new T.Group(), body = new T.Group(); g.add(body);
  // the right half carries the cameras and keeps still; the left half carries the outer display on its back and swings
  const right = new T.Group(); body.add(right);
  const pivot = new T.Group(); pivot.position.z = zA; body.add(pivot);
  const left = new T.Group(); left.position.z = -zA; pivot.add(left);
  const bodyL = mk(slab(hw, H, D, [0.05, 0.05, R, R], 1.0, N, 24), M.frame); bodyL.position.x = -hw / 2; left.add(bodyL);
  const bodyR = mk(slab(hw, H, D, [R, R, 0.05, 0.05], 1.0, N, 24), M.frame); bodyR.position.x = hw / 2; right.add(bodyR);
  const gw = hw - 0.45;
  // backs: seen from behind, x is mirrored, so the rounded corners are given on the opposite side
  const bl = flat(rrShape(gw, H - 0.9, [R - 0.45, R - 0.45, 0, 0], N, 24), M.glass, -D / 2 - 0.01, true); bl.position.x = -gw / 2; left.add(bl);
  const br = flat(rrShape(gw, H - 0.9, [0, 0, R - 0.45, R - 0.45], N, 24), M.back, -D / 2 - 0.01, true); br.position.x = gw / 2; right.add(br);
  // the outer display, with its front camera at the top, by the outer edge
  const [ow, oh] = DUO_OUTER, ox = -hw + S.inset + ow / 2;
  const od = new T.Mesh(screenGeo(ow, oh, R - S.inset, N), M.cover); od.rotation.y = Math.PI; od.position.set(ox, 0, -D / 2 - 0.02); left.add(od);
  const og = flat(rrShape(gw, H - 0.9, [R - 0.45, R - 0.45, 0, 0], N, 24), M.glare, -D / 2 - 0.028, true); og.position.x = -gw / 2; left.add(og);
  const hx = -hw + S.inset + 5.2, hy = oh / 2 - 5.2;
  left.add(dotAt(M, M.camRing, hx, hy, -D / 2 - 0.03, 1.8)); left.add(dotAt(M, M.camGlass, hx, hy, -D / 2 - 0.04, 1.2)); left.add(dotAt(M, M.camIris, hx, hy, -D / 2 - 0.05, 0.5));
  duoBack(M, right, hw, H / 2, -D / 2);
  duoButtons(M, right, hw, H, 0);
  right.add(onFace(rrShape(8.6, 2.6, 1.3), M.hole, '-y', hw / 2, -H / 2, 0));
  for (let i = 0; i < 4; i++) left.add(onFace(new T.Shape().absarc(0, 0, 0.5, 0, Math.PI * 2), M.hole, '+y', -10 - i * 1.9, H / 2, 0));
  for (let i = 0; i < 6; i++) left.add(onFace(new T.Shape().absarc(0, 0, 0.55, 0, Math.PI * 2), M.hole, '-y', -hw / 2 - 5 + i * 2, -H / 2, 0));
  // hinge cover: an elliptical bar that turns half as far as the swinging half, so it bridges the outside of the fold
  const spine = mk(new T.CylinderGeometry(1, 1, H - 2.2, 48), M.frame); body.add(spine);
  // one inner display across both halves, under one sheet of cover glass with a black border
  const [sw, sh] = DUO_INNER, border = new T.Mesh(foldGeo(W - 0.9, H - 0.9, R - 0.45, N), M.glass); border.position.z = D / 2 + 0.01; body.add(border);
  const scr = new T.Mesh(foldGeo(sw, sh, R - S.inset, N), M.screen); scr.position.z = zA; body.add(scr);
  const glare = new T.Mesh(foldGeo(W - 0.9, H - 0.9, R - 0.45, N), M.glare); glare.position.z = D / 2 + 0.09; body.add(glare);
  [scr, od].forEach((m) => { m.onBeforeRender = () => { FOLD.inv.value.copy(body.matrixWorld).invert(); }; });
  let last = null;
  const fold = (open) => {
    const a = clamp(+open || 0, 0, 180); if (a === last) return; last = a;
    const th = (180 - a) * deg, c = Math.cos(th), s = Math.sin(th), k = (1 - c) / 2;
    pivot.rotation.y = th; [border, scr, glare].forEach((m) => bendGeo(m.geometry, zA - m.position.z, th));
    spine.position.set(-zA * s, 0, zA * (1 - Math.cos(th / 2))); spine.rotation.y = th / 2;
    spine.scale.set(D / 2 - 0.05 + (D / 2 + 0.5) * k, 1, D / 2 - 0.05 - 0.55 * k);
    // keep the device centred on the stand while it folds
    body.position.set(-hw / 4 * (1 - c), 0, -hw / 4 * s);
  };
  fold(180);
  const hinge = { path: 'device.fold', min: 0, max: 180, half: 16, dir: new T.Vector3(0, 1, 0),
    at: (a, out) => { const th = (180 - a) * deg, c = Math.cos(th), s = Math.sin(th), x = hw + 8; return out.set(-(hw / 4 * (1 - c) + x * c + zA * s), 0, -hw / 4 * s + zA + x * s - zA * c); } };
  return { model: g, screen: scr, sw, sh, glare, fold, hinge, hulls: [bodyL, bodyR], coverX: -ox };
}
/* How much the hinge is moving, 0 to 1. On the timeline it follows from the animation itself, so a paused frame looks
   like a frame of the film; by hand it follows the drag. Half a second after the hinge stops, the picture has settled. */
const HINGE = { from: -1e9, at: -1e9, tl: 0, last: -1 };
const nudgeHinge = () => { const now = performance.now(); if (byHand(now) < 0.05) HINGE.from = now; HINGE.at = now; };
const byHand = (now) => Math.min(soft01((now - HINGE.from) / 140), 1 - soft01((now - HINGE.at - 180) / 480));
const soft01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
function foldAt(t) {
  const p = 'device.fold', tr = state.tl.tracks[p]; if (tr && tr.length) return evalTrack(tr, t, EASE[state.tl.ease] || EASE.inout);
  const s = shotAt(t); if (!s) return state.device.fold; const a = shotStart(s)[p], b = s.b[p]; if (a == null || b == null) return state.device.fold;
  return lerp(a, b, (EASE[s.ease || state.tl.ease] || EASE.inout)(clamp((t - s.t0) / Math.max(s.dur, 1e-3), 0, 1)));
}
function hingeAt(t) {
  let m = 0; for (let k = 0; k <= 10 && m < 1; k++) { const u = t - k * 0.05; m = Math.max(m, soft01((Math.abs(foldAt(u + 0.02) - foldAt(u - 0.02)) / 0.04 - 1) / 11) * (1 - soft01(k / 10))); } return m;
}
function hingeMoving() {
  const mode = state.device.foldBlur || 'auto'; if (mode !== 'auto') return mode === 'on' ? 1 : 0;
  return Math.max(exporting ? 0 : byHand(performance.now()), state.shots.length || (state.tl.tracks['device.fold'] || []).length ? HINGE.tl : 0);
}
function foldLook() {
  if (!inst || !inst.fold) return; const a = clamp(state.device.fold, 0, 180), m = hingeMoving(), turn = (t) => Math.sin(clamp(t / 90, 0, 1) * Math.PI / 2), B = FOLD.bright.value;
  FOLD.fx.value = HINGE.last = m; FOLD.inner.value = turn(180 - a); FOLD.cover.value = turn(a);
  // the half that keeps still is softly out of focus while the picture arrives, and lights up as the phone opens
  FOLD.still.value = 2 * soft01(a / 25) * (1 - soft01((a - 90) / 80)) + 4.5 * Math.exp(-(((a - 73) / 15) ** 2));
  B.set(soft01((a - 15) / 30), 0.12 + 0.88 * soft01((a - 8) / 100), 1 - soft01((a - 60) / 30), 1 - soft01((a - 75) / 40));
  FOLD.coverX.value = inst.coverX; FOLD.cx.value = inst.coverX * (1 - soft01((a - 12) / 150));
}
function buildDuoClosed(M) {
  // two 5.2 mm halves 0.9 mm apart; the hinge spine runs down the left edge, the cameras face backwards
  const S = DUO, { H, D, R, N } = S, W = 84.1, Dc = 11.3, hw = S.W / 2, xo = W / 2, xc = xo - hw / 2, zh = S.gap / 2 + D / 2;
  const g = new T.Group(), rr = [R, R, 7, 7], rb = [7, 7, R, R];
  const front = mk(slab(hw, H, D, rr, 1.0, N, 24), M.frame); front.position.set(xc, 0, zh); g.add(front);
  const backH = mk(slab(hw, H, D, rr, 1.0, N, 24), M.frame); backH.position.set(xc, 0, -zh); g.add(backH);
  const fill = mk(slab(hw - 1.2, H - 1.2, S.gap + 0.6, rr.map((v) => v - 0.6), 0.2, N, 16), M.black, false); fill.position.x = xc; g.add(fill);
  const spine = mk(slab(4.0, H - 10, Dc, 2.0, 1.95, 2, 20), M.frame); spine.position.x = -W / 2 + 2.0; g.add(spine);
  const gw = hw - 0.9, rg = rr.map((v) => v - 0.45), rgb = rb.map((v) => v - 0.45);
  const fg = flat(rrShape(gw, H - 0.9, rg, N, 24), M.glass, Dc / 2 + 0.01); fg.position.x = xc; g.add(fg);
  const bg = flat(rrShape(gw, H - 0.9, rgb, N, 24), M.back, -Dc / 2 - 0.01, true); bg.position.x = xc; g.add(bg);
  const [sw, sh] = DUO_OUTER;
  const scr = new T.Mesh(screenGeo(sw, sh, R - S.inset, N), M.screen); scr.position.z = Dc / 2 + 0.03; g.add(scr);
  const glare = flat(rrShape(gw, H - 0.9, rg, N, 24), M.glare, Dc / 2 + 0.09); glare.position.x = xc; g.add(glare);
  // front camera: a punch hole at the top, by the outer edge
  const notch = new T.Group(); notch.position.set(sw / 2 - 5.2, sh / 2 - 5.2, Dc / 2 + 0.06); g.add(notch);
  notch.add(new T.Mesh(new T.CircleGeometry(1.8, 40), M.island));
  const hg = new T.Mesh(new T.CircleGeometry(1.2, 40), M.camGlass); hg.position.z = 0.01; notch.add(hg);
  const hi = new T.Mesh(new T.RingGeometry(0.42, 0.64, 32), M.camIris); hi.position.z = 0.012; notch.add(hi);
  const hgl = new T.Mesh(new T.CircleGeometry(0.17, 16), M.camGlint); hgl.position.set(-0.42, 0.4, 0.014); notch.add(hgl);
  notch.children.forEach((c, i) => { c.renderOrder = 1 + i; });
  duoBack(M, g, xo, H / 2, -Dc / 2);
  duoButtons(M, g, xo, H, -zh);
  g.add(onFace(rrShape(8.6, 2.6, 1.3), M.hole, '-y', xc, -H / 2, -zh));
  for (let i = 0; i < 6; i++) g.add(onFace(new T.Shape().absarc(0, 0, 0.55, 0, Math.PI * 2), M.hole, '-y', xc + 9 + i * 2, -H / 2, zh));
  return { model: g, screen: scr, sw, sh, glare, notch, dims: [W, H, Dc], hulls: [front, backH, spine] };
}

/* Photo mode. A hand photo the user supplies becomes the whole stage; their screen media is mapped into
   the phone screen in the photo with a perspective (homography) warp, rounded to the screen's corners,
   and any finger crossing the screen is kept in front with a mask. Exports run at the photo's own size.
   The photo stays in this browser and in the user's project file; Diora ships no photos of its own. */
function solveHomography(src, dst) {
  // src/dst: 4 [x, y] pairs. Returns h (row-major 3×3) with dst ≈ H·src
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i], [x, y] = dst[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    const d = A[c][c] || 1e-12;
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / d; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  const h = b.map((v, i) => v / (A[i][i] || 1e-12));
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}
// corners: [x, y] × 4 in image space (0..1, y down), TL TR BR BL
function photoHomography(corners) {
  const dst = corners.map(([x, y]) => [x, 1 - y]);
  const h = solveHomography([[0, 1], [1, 1], [1, 0], [0, 0]], dst);
  return new T.Matrix3().set(h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], h[8]).invert();
}
// the screen's real shape from its edges in the photo, snapped to a phone's when it is close
function photoScreenAspect(corners, iw, ih) {
  const P = corners.map(([x, y]) => [x * iw, y * ih]), L = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
  const a = (L(0, 1) + L(3, 2)) / (L(0, 3) + L(1, 2));
  const phone = 1206 / 2622;
  if (Math.abs(a - phone) / phone < 0.16) return phone;
  if (Math.abs(a - 1 / phone) * phone < 0.16) return 1 / phone;
  return a;
}
function insideQuad(P, x, y) {
  let s = 0;
  for (let i = 0; i < 4; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 4], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax); if (c !== 0) { if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false; } }
  return true;
}
function imagePixels(img, maxSide) {
  const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height, k = Math.min(1, maxSide / Math.max(iw, ih));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
  return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data, iw, ih };
}
function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}
// a flat screen in the photo: pure green, near white or near black, enclosed by the phone (never touching the frame edge)
function detectPhotoScreen(img) {
  const { w, h, d } = imagePixels(img, 900), n = w * h;
  const classes = {
    green: (r, g, b) => g > 90 && g - Math.max(r, b) > 40,
    white: (r, g, b) => Math.min(r, g, b) > 205 && Math.max(r, g, b) - Math.min(r, g, b) < 22,
    black: (r, g, b) => Math.max(r, g, b) < 26
  };
  let best = null;
  for (const [kind, test] of Object.entries(classes)) {
    const on = new Uint8Array(n), seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) on[i] = test(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) ? 1 : 0;
    for (let s = 0; s < n; s++) {
      if (!on[s] || seen[s]) continue;
      const stack = [s], px = []; seen[s] = 1; let edge = false, sr = 0, sg = 0, sb = 0;
      while (stack.length) {
        const i = stack.pop(), x = i % w, y = (i / w) | 0; px.push(i); sr += d[i * 4]; sg += d[i * 4 + 1]; sb += d[i * 4 + 2];
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
        for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < n && on[j] && !seen[j] && Math.abs((j % w) - x) <= 1) { seen[j] = 1; stack.push(j); }
      }
      if (edge || px.length < n * 0.01) continue;
      const bd = [];
      for (const i of px) { const x = i % w, y = (i / w) | 0; if (!on[i - 1] || !on[i + 1] || !on[i - w] || !on[i + w]) bd.push([x + 0.5, y + 0.5]); }
      const H = hull(bd); if (H.length < 4) continue;
      const q = fitQuad(H, px, w); if (!q) continue;
      const area = Math.abs(polyArea(q.corners)), fill = px.length / Math.max(area, 1);
      if (fill < 0.84 || fill > 1.08) continue;
      // a phone or tablet screen, not a stripe of white inside a design
      const C = q.corners, side = (a, b) => Math.hypot(C[a][0] - C[b][0], C[a][1] - C[b][1]);
      const wq = (side(0, 1) + side(3, 2)) / 2, hq = (side(0, 3) + side(1, 2)) / 2, ratio = Math.min(wq, hq) / Math.max(wq, hq);
      if (ratio < 0.3 || ratio > 0.86) continue;
      // reach a pixel and a half past the detected edge so no key colour fringes the screen
      const mx = C.reduce((s2, p) => s2 + p[0], 0) / 4, my = C.reduce((s2, p) => s2 + p[1], 0) / 4;
      q.corners = C.map(([x, y]) => { const dx = x - mx, dy = y - my, l = Math.hypot(dx, dy) || 1; return [x + dx / l * 1.5, y + dy / l * 1.5]; });
      const score = px.length * fill * (kind === 'green' ? 1.6 : 1);
      if (!best || score > best.score) best = { score, kind, corners: q.corners.map(([x, y]) => [x / w, y / h]), radius: q.radius, color: [sr / px.length / 255, sg / px.length / 255, sb / px.length / 255] };
    }
  }
  return best;
}
function polyArea(P) { let a = 0; for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; a += x1 * y2 - x2 * y1; } return a / 2; }
// four extreme hull points along the shape's diagonals, then the straight sides extended to sharp corners
function fitQuad(H, px, w) {
  let cx = 0, cy = 0; for (const i of px) { cx += i % w; cy += (i / w) | 0; } cx /= px.length; cy /= px.length;
  let sxx = 0, syy = 0, sxy = 0; for (const i of px) { const x = i % w - cx, y = ((i / w) | 0) - cy; sxx += x * x; syy += y * y; sxy += x * y; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), u = [Math.cos(th), Math.sin(th)], v = [-u[1], u[0]];
  const dirs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * u[0] + b * v[0], a * u[1] + b * v[1]]);
  const ext = dirs.map((dd) => { let bi = 0, bv = -Infinity; H.forEach((p, i) => { const s = p[0] * dd[0] + p[1] * dd[1]; if (s > bv) { bv = s; bi = i; } }); return bi; });
  // order by image position: top-left, top-right, bottom-right, bottom-left
  let pts = ext.map((i) => ({ i, p: H[i] }));
  pts.sort((a, b) => Math.atan2(a.p[1] - cy, a.p[0] - cx) - Math.atan2(b.p[1] - cy, b.p[0] - cx));
  const tl = pts.reduce((m, k, j) => (k.p[0] + k.p[1] < pts[m].p[0] + pts[m].p[1] ? j : m), 0); pts = pts.slice(tl).concat(pts.slice(0, tl));
  const N = H.length, lines = [];
  for (let k = 0; k < 4; k++) {
    // the longest hull edge between two neighbouring extremes is the straight side
    let a = pts[k].i, b = pts[(k + 1) % 4].i, best = null, len = -1;
    for (let s = a; s !== b; s = (s + 1) % N) { const p = H[s], q = H[(s + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > len) { len = l; best = [p, q]; } }
    if (!best) return null; lines.push(best);
  }
  const X = (l1, l2) => {
    const [[x1, y1], [x2, y2]] = l1, [[x3, y3], [x4, y4]] = l2, den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(den) < 1e-9) return null;
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den; return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
  };
  // side k runs from corner k to corner k+1, so corner k is where sides k-1 and k meet
  const corners = [0, 1, 2, 3].map((k) => X(lines[(k + 3) % 4], lines[k]));
  if (corners.some((c) => !c)) return null;
  const top = Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]);
  const r = [0, 1, 2, 3].reduce((s, k) => s + Math.hypot(corners[k][0] - pts[k].p[0], corners[k][1] - pts[k].p[1]), 0) / 4 * 2.414;
  return { corners, radius: clamp(r / Math.max(top, 1), 0, 0.3) };
}
// fingers over the screen: pixels inside the screen that are not screen, joined to the edge the hand comes from
function fingerMask(img, corners, key) {
  const { w, h, d } = imagePixels(img, 1400), n = w * h, P = corners.map(([x, y]) => [x * w, y * h]);
  const inQ = new Uint8Array(n), fin = new Uint8Array(n);
  let minx = w, miny = h, maxx = 0, maxy = 0; P.forEach(([x, y]) => { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); });
  const x0 = Math.max(0, Math.floor(minx) - 2), x1 = Math.min(w - 1, Math.ceil(maxx) + 2), y0 = Math.max(0, Math.floor(miny) - 2), y1 = Math.min(h - 1, Math.ceil(maxy) + 2);
  const kc = key && key.color ? key.color.map((v) => v * 255) : null, tol = key && key.kind === 'green' ? 70 : 46;
  let quadPx = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!insideQuad(P, x + 0.5, y + 0.5)) continue;
    const i = y * w + x; inQ[i] = 1; quadPx++;
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    if (kc) fin[i] = Math.hypot(r - kc[0], g - kc[1], b - kc[2]) > tol ? 1 : 0;
    else { const Y = 0.299 * r + 0.587 * g + 0.114 * b, cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b; fin[i] = Y > 35 && cr > 136 && cr < 180 && cb > 80 && cb < 132 ? 1 : 0; }
  }
  // keep only sizeable regions that reach the screen's edge
  const keep = new Uint8Array(n), seen = new Uint8Array(n), minArea = quadPx * 0.004;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const s = y * w + x; if (!fin[s] || seen[s]) continue;
    const stack = [s], comp = []; seen[s] = 1; let edge = false;
    while (stack.length) {
      const i = stack.pop(), cx = i % w; comp.push(i);
      for (const j of [i - 1, i + 1, i - w, i + w]) {
        if (j < 0 || j >= n || Math.abs((j % w) - cx) > 1) continue;
        if (!inQ[j]) { edge = true; continue; }
        if (fin[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
      }
    }
    if (edge && comp.length > minArea) comp.forEach((i) => { keep[i] = 1; });
  }
  // soften the edge by a pixel
  const out = new Uint8Array(n * 4);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= h || xx < 0 || xx >= w) continue; s += keep[yy * w + xx]; c++; }
    const v = Math.round(s / c * 255), o = ((h - 1 - y) * w + x) * 4; out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255;
  }
  const t = new T.DataTexture(out, w, h, T.RGBAFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
  return t;
}
const PHOTO_PLACEHOLDER = (() => { let t = null; return () => {
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 1200); g.addColorStop(0, '#2a2b2f'); g.addColorStop(1, '#151618'); x.fillStyle = g; x.fillRect(0, 0, 1600, 1200);
  x.fillStyle = 'rgba(255,255,255,0.86)'; x.font = '600 46px Geist, system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('Add a photo of a hand holding a phone', 800, 1060);
  x.fillStyle = 'rgba(255,255,255,0.5)'; x.font = '400 30px Geist, system-ui, sans-serif'; x.fillText('Mockup panel → Choose photo. A green, white or black screen is found automatically.', 800, 1112);
  x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 10; x.beginPath(); x.roundRect ? x.roundRect(640, 150, 320, 690, 52) : x.rect(640, 150, 320, 690); x.stroke();
  t = makeTex(c); t.userData.placeholder = true; t.userData.size = [1600, 1200]; return t; }; })();
const PHOTO_DEFAULT = [[0.4, 0.125], [0.6, 0.125], [0.6, 0.7], [0.4, 0.7]];
function buildPhoto(M) {
  const g = new T.Group();
  M.photo = new T.ShaderMaterial({
    extensions: { derivatives: true }, toneMapped: false,
    uniforms: { tPhoto: { value: PHOTO_PLACEHOLDER() }, tScreen: { value: null }, tMask: { value: null }, Hinv: { value: photoHomography(PHOTO_DEFAULT) }, uvT: { value: new T.Matrix3() },
      aspect: { value: 1206 / 2622 }, rad: { value: 0.12 }, useMask: { value: 0 }, bright: { value: 1 }, hasScreen: { value: 1 }, spill: { value: 0 }, island: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tPhoto, tScreen, tMask; uniform mat3 Hinv, uvT; uniform float aspect, rad, useMask, bright, hasScreen, spill, island; varying vec2 vUv;
      void main() {
        vec4 ph = texture2D(tPhoto, vUv);
        vec3 q = Hinv * vec3(vUv, 1.0); vec2 s = q.xy / q.z;
        vec2 hx = vec2(0.5, 0.5 / aspect), P = vec2(s.x - 0.5, (s.y - 0.5) / aspect);
        float r = min(rad, min(hx.x, hx.y)); vec2 e = abs(P) - (hx - r);
        float dist = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r, aa = max(fwidth(dist), 1e-5);
        float inside = q.z > 0.0 ? 1.0 - smoothstep(-aa * 0.75, aa * 0.75, dist) : 0.0;
        vec3 sc = texture2D(tScreen, (uvT * vec3(clamp(s, 0.0, 1.0), 1.0)).xy).rgb * bright;
        // the new screen covers the photo's own Dynamic Island, so draw one back (portrait screens)
        if (island > 0.5) { vec2 ic = P - vec2(0.0, (0.5 - 0.0565) / aspect), ie = abs(ic) - vec2(0.105, 0.0); float id = length(max(ie, 0.0)) + min(max(ie.x, ie.y), 0.0) - 0.045;
          sc = mix(sc, vec3(0.004), 1.0 - smoothstep(-aa * 0.75, aa * 0.75, id)); }
        float a = inside * hasScreen * (1.0 - useMask * texture2D(tMask, vUv).r);
        // green screens leave a green rim on finger edges: pull green down to the other channels there
        if (spill > 0.5 && q.z > 0.0 && all(greaterThan(s, vec2(-0.04))) && all(lessThan(s, vec2(1.04)))) ph.g = min(ph.g, max(ph.r, ph.b) * 1.06);
        gl_FragColor = vec4(mix(ph.rgb, sc, a), 1.0);
      }`
  });
  const plane = new T.Mesh(new T.PlaneGeometry(1, 1), M.photo); plane.geometry.userData = { w: 1, h: 1 }; g.add(plane);
  plane.onBeforeRender = () => {
    const U = M.photo.uniforms, t = M.screen.map; U.tScreen.value = t;
    if (t) { t.updateMatrix(); U.uvT.value.copy(t.matrix); }
    U.bright.value = M.screen.color.r;
  };
  return { model: g, screen: plane, sw: 1206, sh: 2622, glare: null, hulls: [plane] };
}
// keep the stage, screen shape and finger mask in step with the photo and its corners
function syncPhoto() {
  if (!DEVICES[inst.type].photo) return;
  const d = state.device, M = inst.mats, U = M.photo.uniforms, m = curMedia('photo');
  const tex = m ? m.tex : PHOTO_PLACEHOLDER(), iw = m ? m.w : 1600, ih = m ? m.h : 1200, A = iw / ih;
  if (U.tPhoto.value !== tex) U.tPhoto.value = tex;
  inst.screen.scale.set(A >= 1 ? 1 : A, A >= 1 ? 1 / A : 1, 1);
  const corners = d.corners || PHOTO_DEFAULT, sa = photoScreenAspect(corners, iw, ih);
  U.Hinv.value.copy(photoHomography(corners)); U.aspect.value = sa; U.rad.value = d.screenRadius; U.island.value = d.island && sa < 1 ? 1 : 0; U.spill.value = d.screenKey && d.screenKey.kind === 'green' ? 1 : 0;
  inst.sw = 1000 * sa; inst.sh = 1000;
  const key = JSON.stringify([m ? m.id : 'none', corners, d.fingers, d.screenKey]);
  if (inst.maskKey !== key && !photoDrag) {
    inst.maskKey = key;
    if (U.tMask.value) U.tMask.value.dispose();
    U.tMask.value = m && d.fingers ? fingerMask(m.tex.image, corners, d.screenKey) : null;
  }
  U.useMask.value = U.tMask.value && !photoDrag ? 1 : 0;
}
// frame the photo exactly and export it at its own size
function fitPhoto(m) {
  const iw = m ? m.w : 1600, ih = m ? m.h : 1200, A = iw / ih;
  Object.assign(state.camera, { yaw: 0, pitch: 0, roll: 0, panX: 0, panY: 0, fov: 30, zoom: +(DIST_K / (A >= 1 ? 1.25 / A : 1.25)).toFixed(4) });
  Object.assign(state.device, { rotX: 0, rotY: 0, rotZ: 0, posX: 0, posY: 0, scale: 1 });
  const k = Math.min(1, MAX_OUT / Math.max(iw, ih));
  Object.assign(state.out, { aspect: 'custom', size: 'custom', cw: Math.round(iw * k), ch: Math.round(ih * k) });
}
async function loadPhoto(file) {
  if (!file || !file.type.startsWith('image/')) { toast('Use a photo: JPEG, PNG or WebP.'); return; }
  const url = URL.createObjectURL(file); let m;
  try { m = await makeImageMedia(url, file.name, true, false); } catch (e) { toast(`${file.name} could not be read.`); return; }
  m.file = file; fileToDataURL(file).then((dd) => { m.dataURL = dd; scheduleAutosave(); }).catch(() => {});
  state.media.photo = m.id; state.device.type = 'photo';
  const found = detectPhotoScreen(m.tex.image);
  if (found) Object.assign(state.device, { corners: found.corners, screenRadius: +found.radius.toFixed(3), screenKey: { kind: found.kind, color: found.color } });
  else Object.assign(state.device, { corners: PHOTO_DEFAULT.map((p) => p.slice()), screenKey: null });
  fitPhoto(m); layout(); applyState(); syncControls(); commit();
  photoEdit = !found;
  toast(found ? `Found the ${found.kind} screen in ${m.name}. Drag the corners if it needs a nudge.` : `No blank screen found in ${m.name}, so drag the four corners onto the phone's screen.`, 5200);
}

function buildDisplay(M) {
  const g = new T.Group(); const W = 613, H = 362, D = 14;
  const panel = mk(slab(W, H, D, 5, 1.5, 2, 14), M.frame); g.add(panel);
  const bump = mk(slab(W * 0.52, H * 0.55, 10, 30, 4, 2.2), M.frame); bump.position.z = -D / 2 - 2.5; g.add(bump);
  g.add(flat(rrShape(W - 1, H - 1, 4.5, 2, 12), M.glass, D / 2 + 0.01));
  const sw = W - 14, sh = H - 14;
  const scr = new T.Mesh(screenGeo(sw, sh, 1.5, 2), M.screen); scr.position.z = D / 2 + 0.03; g.add(scr);
  const glare = flat(rrShape(W - 1, H - 1, 4.5, 2, 12), M.glare, D / 2 + 0.08); g.add(glare);
  const neckLen = 298, ang = Math.atan2(135, 266);
  const neck = mk(slab(120, neckLen, 8, 12, 2.6, 2.2), M.frame); neck.rotation.x = ang; neck.position.set(0, -163, -82.5); g.add(neck);
  const foot = mk(slab(210, 230, 7, 16, 2.6, 2.2), M.frame); foot.rotation.x = -Math.PI / 2; foot.position.set(0, -299, -90); g.add(foot);
  return { model: g, screen: scr, sw, sh, glare, hulls: [panel, neck, foot] };
}

function buildWatch(M) {
  // 49 mm titanium case: flat sapphire framed by a raised rim, crown guard, action button
  const g = new T.Group(); const W = 44, H = 49, D = 12, R = 10, N = 2.4;
  const body = mk(slab(W, H, D, R, 2.4, N, 24), M.frame); g.add(body);
  const outer = rrShape(W - 1.2, H - 1.2, R - 0.6, N, 24), inner = rrShape(W - 5.2, H - 5.2, R - 2.6, N, 24);
  outer.holes.push(new T.Path(inner.getPoints().reverse()));
  const rimG = new T.ExtrudeGeometry(outer, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 4, curveSegments: 24 });
  const rim = mk(smoothNormals(rimG, 50), M.frame); rim.position.z = D / 2 - 0.4; g.add(rim);
  g.add(flat(rrShape(W - 5.2, H - 5.2, R - 2.6, N, 24), M.glass, D / 2 + 0.02));
  const sw = W - 7.6, sh = H - 7.6;
  const scr = new T.Mesh(screenGeo(sw, sh, R - 3.8, N), M.screen); scr.position.z = D / 2 + 0.04; g.add(scr);
  const glare = flat(rrShape(W - 5.2, H - 5.2, R - 2.6, N, 24), M.glare, D / 2 + 0.08); g.add(glare);
  // right side: crown guard, crown and side button
  const guard = mk(slab(3.2, 21, 9, 1.6, 1.2), M.frame); guard.position.set(W / 2 + 0.6, 3, 0); g.add(guard);
  const crown = mk(new T.CylinderGeometry(3.4, 3.4, 3, 64), M.frame); crown.rotation.z = Math.PI / 2; crown.position.set(W / 2 + 2.2, 3, 0); g.add(crown);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, k = mk(new T.BoxGeometry(2.4, 0.35, 0.35), M.ring, false); k.position.set(W / 2 + 2.4, 3 + Math.cos(a) * 3.45, Math.sin(a) * 3.45); k.rotation.x = a; g.add(k); }
  const side = mk(slab(1.6, 10, 3.6, 0.8, 0.35), M.frame); side.position.set(W / 2 + 0.3, -11, 0); g.add(side);
  // left side: the action button in signal orange
  const act = mk(slab(1.8, 12, 4.4, 0.9, 0.4), M.action); act.position.set(-W / 2 - 0.4, 6, 0); g.add(act);
  [-6, -9].forEach((y) => g.add(onFace(rrShape(4.6, 0.8, 0.4), M.hole, '-x', -W / 2, y - 6, 0)));
  const sensor = mk(new T.CylinderGeometry(14, 15.5, 1.6, 72), M.lens); sensor.rotation.x = Math.PI / 2; sensor.position.z = -D / 2 - 0.5; g.add(sensor);
  const strapShape = rrShape(24, 3.4, 1.4, 2, 8);
  const bands = [1, -1].map((s) => {
    const pts = [[0, H / 2 - 6, -1.5], [0, H / 2 + 6, -2], [0, H / 2 + 16, -6.5], [0, H / 2 + 23, -16], [0, H / 2 + 25.5, -30]].map(([x, y, z]) => new T.Vector3(x, y * s, z));
    const geo = new T.ExtrudeGeometry(strapShape, { steps: 64, bevelEnabled: false, extrudePath: new T.CatmullRomCurve3(pts) });
    const m = mk(smoothNormals(geo, 60), M.band); g.add(m); return m;
  });
  return { model: g, screen: scr, sw, sh, glare, hulls: [body, ...bands] };
}

function buildBrowser(M) {
  const g = new T.Group(); const W = 320, H = 208, D = 2.4, R = 9, bar = 15;
  const card = mk(slab(W, H, D, R, 0.8, 2.2, 18), M.card); g.add(card);
  const barMesh = new T.Mesh(new T.ShapeGeometry(rrShape(W - 1, bar, [0, R - 0.5, R - 0.5, 0], 2.2, 16)), M.bar);
  // map the bar texture across the bar area
  { const p = barMesh.geometry.attributes.position, uv = barMesh.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + (W - 1) / 2) / (W - 1), (p.getY(i) + bar / 2) / bar); }
  barMesh.position.set(0, H / 2 - 0.5 - bar / 2, D / 2 + 0.02); g.add(barMesh);
  const sw = W - 1, sh = H - 1 - bar;
  const scr = new T.Mesh(screenGeo(sw, sh, [R - 0.5, 0, 0, R - 0.5], 2.2), M.screen); scr.position.set(0, -H / 2 + 0.5 + sh / 2, D / 2 + 0.02); g.add(scr);
  return { model: g, screen: scr, sw, sh, glare: null, barMesh, hulls: [card] };
}

// A flat card shaped to the media itself: any aspect, adjustable corners and border
function buildCard(M, o) {
  const g = new T.Group(), ar = o.aspect;
  let W, H; if (ar >= 1) { W = 200; H = 200 / ar; } else { H = 200; W = 200 * ar; }
  const s = Math.min(W, H), r = Math.max(0.3, o.radius * s), b = o.border * s, D = 3;
  const body = mk(slab(W, H, D, r, Math.min(0.8, r * 0.5), 2.2, 22), M.card); g.add(body);
  const sw = Math.max(W - 2 * b, 2), sh = Math.max(H - 2 * b, 2);
  const scr = new T.Mesh(screenGeo(sw, sh, Math.max(r - b, 0.05), 2.2), M.screen); scr.position.z = D / 2 + 0.02; g.add(scr);
  const glare = flat(rrShape(W - 0.2, H - 0.2, Math.max(r - 0.1, 0.05), 2.2, 22), M.glare, D / 2 + 0.06); g.add(glare);
  return { model: g, screen: scr, sw, sh, glare, hulls: [body] };
}

function rr(x, X, Y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
}
// stand-in for text the eye doesn't need to read
function bar(x, X, Y, w, h, col) { x.fillStyle = col; rr(x, X, Y, w, h, h / 2); x.fill(); }
const FONT = (wt, s) => `${wt} ${s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

function drawApp(x, w, h, dw, style = 'ios') {
  const k = w / dw; x.save(); x.scale(k, k); const W = dw, H = h / k;
  x.fillStyle = '#f2f4f6'; x.fillRect(0, 0, W, H);
  // status bar in the platform's own style, scaled to its design width
  x.save(); const sk = W / (STATUS_W[style] || 390); x.scale(sk, sk); drawStatus(x, W / sk, style, '#121519'); x.restore();
  x.fillStyle = '#121519';
  x.font = FONT(700, 32); x.fillText('Today', 22, 112);
  bar(x, 22, 127, 112, 10, '#d3d8de');
  x.fillStyle = '#d8c3a5'; x.beginPath(); x.arc(W - 44, 102, 19, 0, Math.PI * 2); x.fill();
  let y = 160; const cw = W - 44;
  const g = x.createLinearGradient(22, y, 22 + cw, y + 196); g.addColorStop(0, '#1b5c66'); g.addColorStop(1, '#2f8b83');
  x.fillStyle = g; rr(x, 22, y, cw, 196, 24); x.fill();
  x.save(); rr(x, 22, y, cw, 196, 24); x.clip(); x.fillStyle = 'rgba(255,255,255,.07)';
  x.beginPath(); x.arc(22 + cw - 30, y + 20, 110, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(22 + cw - 10, y + 170, 70, 0, Math.PI * 2); x.fill(); x.restore();
  x.fillStyle = 'rgba(255,255,255,.8)'; x.font = FONT(600, 15); x.fillText('Water today', 42, y + 38);
  x.fillStyle = '#fff'; x.font = FONT(700, 58); x.fillText('1.8 L', 40, y + 106);
  x.fillStyle = 'rgba(255,255,255,.78)'; x.font = FONT(500, 14); x.fillText('75% of your 2.4 L goal', 42, y + 134);
  x.fillStyle = 'rgba(255,255,255,.22)'; rr(x, 42, y + 154, cw - 40, 10, 5); x.fill();
  x.fillStyle = '#f5c26b'; rr(x, 42, y + 154, (cw - 40) * 0.75, 10, 5); x.fill();
  y += 214;
  const hw = (cw - 14) / 2;
  const stat = (X, labelW, val, bg, fg) => {
    x.fillStyle = bg; rr(x, X, y, hw, 100, 20); x.fill();
    bar(x, X + 18, y + 25, labelW, 10, 'rgba(18,21,25,.13)');
    x.fillStyle = fg; x.font = FONT(700, 28); x.fillText(val, X + 18, y + 74);
  };
  stat(22, 54, '12 days', '#e3efeb', '#1b5c66'); stat(36 + hw, 72, '16.2 L', '#fbefdc', '#9a5b12');
  y += 116;
  x.fillStyle = '#fff'; rr(x, 22, y, cw, 200, 22); x.fill();
  x.fillStyle = '#121519'; x.font = FONT(700, 17); x.fillText('This week', 42, y + 36);
  bar(x, 22 + cw - 82, y + 27, 60, 9, '#dde1e6');
  const vals = [0.62, 0.8, 0.55, 0.92, 0.7, 0.4, 0.75], days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const bw = (cw - 60) / 7;
  vals.forEach((v, i) => {
    const bx = 42 + i * bw + bw * 0.22, bh = 108 * v;
    x.fillStyle = i === 6 ? '#f0a93b' : '#cfe1dc'; rr(x, bx, y + 160 - bh, bw * 0.56, bh, 8); x.fill();
    x.fillStyle = '#8a929c'; x.font = FONT(600, 12); x.fillText(days[i], bx + bw * 0.18, y + 184);
  });
  y += 216;
  const firstRow = ['Morning glass', '250 ml', '7:10'];
  for (let i = 0; i < 7 && y <= H - 170; i++) {
    x.fillStyle = '#fff'; rr(x, 22, y, cw, 66, 18); x.fill();
    x.fillStyle = '#e3efeb'; x.beginPath(); x.arc(52, y + 33, 17, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1b5c66'; x.beginPath(); x.arc(52, y + 36, 6, 0, Math.PI * 2); x.fill();
    if (i === 0) {
      const [t, a, tm] = firstRow;
      x.fillStyle = '#121519'; x.font = FONT(600, 16); x.fillText(t, 82, y + 30);
      x.fillStyle = '#8a929c'; x.font = FONT(500, 13); x.fillText(tm, 82, y + 50);
      x.fillStyle = '#121519'; x.font = FONT(700, 16); x.textAlign = 'right'; x.fillText(a, 22 + cw - 18, y + 39); x.textAlign = 'left';
    } else {
      bar(x, 82, y + 19, 96 + (i * 37) % 60, 11, '#d9dde2'); bar(x, 82, y + 40, 40, 8, '#e6e9ec');
      bar(x, 22 + cw - 18 - 52, y + 28, 52, 11, '#d9dde2');
    }
    y += 76;
  }
  x.fillStyle = 'rgba(255,255,255,.97)'; x.fillRect(0, H - 92, W, 92); x.fillStyle = '#e4e7eb'; x.fillRect(0, H - 92, W, 1);
  ['Today', 'History', 'Goals', 'Profile'].forEach((t, i) => {
    const cx = W / 8 + i * W / 4;
    x.fillStyle = i === 0 ? '#1b5c66' : '#a3aab3'; rr(x, cx - 11, H - 78, 22, 22, 7); x.fill();
    if (i === 0) { x.font = FONT(600, 11); x.textAlign = 'center'; x.fillText(t, cx, H - 40); x.textAlign = 'left'; }
    else bar(x, cx - 16, H - 48, 32, 7, '#d3d8de');
  });
  x.fillStyle = '#121519'; rr(x, W / 2 - 67, H - 16, 134, 5, 2.5); x.fill();
  x.restore();
}

function drawDash(x, w, h) {
  const k = w / 1440; x.save(); x.scale(k, k); const W = 1440, H = h / k;
  x.fillStyle = '#f4f5f7'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.fillRect(0, 0, 236, H); x.fillStyle = '#e4e6ea'; x.fillRect(236, 0, 1, H);
  x.fillStyle = '#121519'; x.font = FONT(700, 19); x.fillText('Harbor', 34, 54);
  ['Overview', 'Customers', 'Revenue', 'Reports', 'Integrations', 'Settings'].forEach((t, i) => {
    const y = 110 + i * 46;
    if (i === 0) { x.fillStyle = '#e6f0ef'; rr(x, 18, y - 26, 200, 40, 10); x.fill(); }
    x.fillStyle = i === 0 ? '#1b5c66' : '#9aa1ab'; rr(x, 34, y - 14, 16, 16, 4); x.fill();
    if (i === 0) { x.fillStyle = '#1b5c66'; x.font = FONT(600, 15); x.fillText(t, 62, y); }
    else bar(x, 62, y - 12, t.length * 7.2, 11, '#dfe2e6');
  });
  const X0 = 272, CW = W - X0 - 36;
  x.fillStyle = '#121519'; x.font = FONT(700, 30); x.fillText('Overview', X0, 64);
  bar(x, X0, 82, 236, 11, '#dcdfe4');
  x.fillStyle = '#fff'; rr(x, W - 36 - 300, 40, 150, 40, 10); x.fill(); x.strokeStyle = '#e1e4e8'; x.lineWidth = 1; x.stroke();
  x.fillStyle = '#121519'; x.font = FONT(600, 14); x.fillText('Last 30 days', W - 36 - 282, 65);
  x.fillStyle = '#1b5c66'; rr(x, W - 36 - 136, 40, 136, 40, 10); x.fill();
  x.fillStyle = '#fff'; x.fillText('Share report', W - 36 - 116, 65);
  const kpi = [['Revenue', '$84,210', '+12.4%', true], ['Active users', '12,842', '+4.1%', true], ['Churn', '1.9%', '-0.3%', true], ['Avg. order', '$62.40', '+2.2%', true]];
  const kw = (CW - 3 * 20) / 4;
  kpi.forEach(([l, v, d], i) => {
    const kx = X0 + i * (kw + 20), ky = 120;
    x.fillStyle = '#fff'; rr(x, kx, ky, kw, 120, 16); x.fill();
    x.fillStyle = '#121519'; x.font = FONT(700, 32); x.fillText(v, kx + 22, ky + 82);
    if (i > 0) { bar(x, kx + 22, ky + 26, l.length * 7, 11, '#dfe2e6'); return; }
    x.fillStyle = '#6b7480'; x.font = FONT(600, 14); x.fillText(l, kx + 22, ky + 36);
    x.fillStyle = '#e3efeb'; rr(x, kx + kw - 86, ky + 22, 64, 26, 13); x.fill();
    x.fillStyle = '#1b6b55'; x.font = FONT(700, 13); x.fillText(d, kx + kw - 78, ky + 40);
  });
  const cy = 262, ch = Math.max(260, H - cy - 36), lw = CW * 0.66;
  x.fillStyle = '#fff'; rr(x, X0, cy, lw, ch, 18); x.fill();
  x.fillStyle = '#121519'; x.font = FONT(700, 18); x.fillText('Revenue', X0 + 26, cy + 42);
  bar(x, X0 + 26, cy + 57, 96, 10, '#e1e4e8');
  const gx = X0 + 26, gy = cy + 92, gw = lw - 52, gh = ch - 140;
  x.strokeStyle = '#eef0f3'; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(gx, gy + gh * i / 4); x.lineTo(gx + gw, gy + gh * i / 4); x.stroke(); }
  const pts = []; for (let i = 0; i <= 30; i++) pts.push([gx + gw * i / 30, gy + gh * (0.72 - 0.42 * (i / 30) - 0.12 * Math.sin(i * 0.7) - 0.06 * Math.sin(i * 1.9))]);
  const ag = x.createLinearGradient(0, gy, 0, gy + gh); ag.addColorStop(0, 'rgba(47,139,131,.28)'); ag.addColorStop(1, 'rgba(47,139,131,0)');
  x.beginPath(); x.moveTo(pts[0][0], gy + gh); pts.forEach(([a, b]) => x.lineTo(a, b)); x.lineTo(gx + gw, gy + gh); x.closePath(); x.fillStyle = ag; x.fill();
  x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.strokeStyle = '#1f7a74'; x.lineWidth = 3.5; x.lineJoin = 'round'; x.stroke();
  const [px, py] = pts[22]; x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 7, 0, Math.PI * 2); x.fill(); x.lineWidth = 3; x.stroke();
  x.fillStyle = '#121519'; rr(x, px - 50, py - 52, 100, 34, 8); x.fill(); x.fillStyle = '#fff'; x.font = FONT(700, 14); x.textAlign = 'center'; x.fillText('$3,412', px, py - 30); x.textAlign = 'left';
  const rx = X0 + lw + 20, rw = CW - lw - 20;
  x.fillStyle = '#fff'; rr(x, rx, cy, rw, ch, 18); x.fill();
  x.fillStyle = '#121519'; x.font = FONT(700, 18); x.fillText('Plan mix', rx + 24, cy + 42);
  const dcx = rx + rw / 2, dcy = cy + 70 + Math.min(rw, ch) * 0.3, dr = Math.min(rw * 0.3, ch * 0.24);
  [[0.52, '#1f7a74'], [0.3, '#f0a93b'], [0.18, '#c9d6e3']].reduce((a0, [f, c]) => {
    x.beginPath(); x.arc(dcx, dcy, dr, a0, a0 + f * Math.PI * 2 - 0.04); x.strokeStyle = c; x.lineWidth = dr * 0.34; x.stroke(); return a0 + f * Math.PI * 2;
  }, -Math.PI / 2);
  x.fillStyle = '#121519'; x.font = FONT(700, 26); x.textAlign = 'center'; x.fillText('4,210', dcx, dcy + 6);
  x.fillStyle = '#6b7480'; x.font = FONT(500, 12); x.fillText('accounts', dcx, dcy + 26); x.textAlign = 'left';
  [['Team', '#1f7a74'], ['Pro', '#f0a93b'], ['Starter', '#c9d6e3']].forEach(([t, c], i) => {
    const ly = dcy + dr + 50 + i * 32; if (ly > cy + ch - 16) return;
    x.fillStyle = c; rr(x, rx + 24, ly - 12, 14, 14, 4); x.fill();
    x.fillStyle = '#4a525d'; x.font = FONT(600, 14); x.fillText(t, rx + 48, ly);
  });
  x.restore();
}

function drawWatch(x, w, h) {
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h * 0.56, R = Math.min(w, h) * 0.3, t = w * 0.085;
  x.lineCap = 'round'; x.lineWidth = t;
  x.strokeStyle = 'rgba(47,139,131,.28)'; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = '#3fb3a6'; x.beginPath(); x.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + 0.75 * Math.PI * 2); x.stroke();
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = FONT(700, w * 0.13); x.fillText('1.8 L', cx, cy + w * 0.045);
  x.fillStyle = '#f5c26b'; x.font = FONT(600, w * 0.055); x.fillText('Water', cx, cy - w * 0.1);
  x.fillStyle = '#fff'; x.font = FONT(600, w * 0.085); x.textAlign = 'right'; x.fillText('10:09', w * 0.9, h * 0.13); x.textAlign = 'left';
}

// status bars drawn in each platform's own layout (units are points at the platform's design width)
const STATUS_W = { ios: 390, duo: 390, android: 412, ipad: 820 };
function drawStatus(x, W, style, col) {
  x.save(); x.fillStyle = col; x.strokeStyle = col; x.lineCap = 'round'; x.textBaseline = 'alphabetic';
  if (style === 'android') {
    x.font = FONT(500, 14); x.textAlign = 'left'; x.fillText('9:41', 26, 30);
    const r = W - 24;
    x.globalAlpha = 0.35; rr(x, r - 8, 17, 8, 14, 2); x.fill(); x.globalAlpha = 1; rr(x, r - 8, 20.5, 8, 10.5, 2); x.fill(); x.fillRect(r - 6, 15.4, 4, 2);
    x.beginPath(); x.moveTo(r - 30, 31); x.lineTo(r - 16, 31); x.lineTo(r - 16, 17); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(r - 44, 31); x.arc(r - 44, 31, 13, -Math.PI * 0.77, -Math.PI * 0.23); x.closePath(); x.fill();
  } else if (style === 'ipad') {
    x.font = FONT(600, 14); x.textAlign = 'left'; x.fillText('9:41', 24, 24); x.font = FONT(500, 14); x.fillText('Tue 14 May', 64, 24);
    const r = W - 24;
    x.globalAlpha = 0.4; rr(x, r - 25, 13, 25, 12, 3.5); x.lineWidth = 1.1; x.stroke(); x.globalAlpha = 1; rr(x, r - 23, 15, 21, 8, 2); x.fill(); x.fillRect(r + 1.5, 17, 1.6, 4);
    x.font = FONT(500, 13); x.textAlign = 'right'; x.fillText('100%', r - 31, 24);
    for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(r - 92, 25, 3 + i * 3.4, -Math.PI * 0.75, -Math.PI * 0.25); x.lineWidth = 2; x.stroke(); }
  } else {
    // iOS: the time sits centred in the left "ear" beside the Dynamic Island
    x.font = FONT(600, 17); x.textAlign = 'center'; x.fillText('9:41', 66, 37);
    const r = W - (style === 'duo' ? 50 : 30);   // clear of the Duo's corner camera
    x.globalAlpha = 0.4; rr(x, r - 26, 26, 25, 12, 3.8); x.lineWidth = 1.1; x.stroke(); x.globalAlpha = 1; rr(x, r - 24, 28, 21, 8, 2.2); x.fill(); x.fillRect(r + 0.5, 30, 1.6, 4);
    for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(r - 44, 38, 3.2 + i * 3.6, -Math.PI * 0.75, -Math.PI * 0.25); x.lineWidth = 2.3; x.stroke(); }
    [4.5, 6.5, 8.5, 11].forEach((hh, i) => { rr(x, r - 76 + i * 4.6, 37.5 - hh, 3, hh, 1); x.fill(); });
  }
  x.restore();
}
function statusCanvas(w, h, light, style) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const dw = STATUS_W[style] || 390, k = w / dw; x.scale(k, k);
  drawStatus(x, dw, style, light ? '#ffffff' : '#0d0f12');
  return c;
}

function barCanvas(dark) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = dark ? '#2b2f36' : '#eceef1'; x.fillRect(0, 0, 2048, 96);
  for (let i = 0; i < 3; i++) { x.fillStyle = dark ? '#5a606a' : '#b9bec6'; x.beginPath(); x.arc(52 + i * 42, 48, 12, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = dark ? '#1e2227' : '#ffffff'; rr(x, 640, 20, 768, 56, 28); x.fill();
  x.fillStyle = dark ? '#9aa1ab' : '#69717c'; x.font = FONT(500, 28); x.textAlign = 'center'; x.fillText('yourproduct.com', 1024, 58);
  return c;
}

// gradient presets: base colour plus soft colour fields [x, y, radius, colour, alpha]
const BG_PRESETS = {
  mono: { label: 'Mono', base: '#0c0c0e', f: [[0.5, 0.0, 0.75, '#6b6d74', 0.9], [0.5, 1.1, 0.6, '#26272c', 0.8]] },
  metal: { label: 'Metal', base: '#3a3b3f', f: [[0.2, 0.1, 0.8, '#b9bcc2', 0.85], [0.9, 0.9, 0.7, '#1b1c20', 0.9], [0.65, 0.35, 0.35, '#e7e9ec', 0.35]] },
  dawn: { label: 'Dawn', base: '#e4dbd6', f: [[0.0, 0.05, 0.75, '#ffc7a2', 1], [0.32, 0.5, 0.5, '#f6d3c2', 0.8], [1.0, 0.0, 0.85, '#8fb4ea', 0.95], [0.95, 0.75, 0.6, '#b9cbe6', 0.7]] },
  clay: { label: 'Clay', base: '#c9876b', f: [[0.1, 0.0, 0.8, '#f0c3a4', 1], [0.9, 0.15, 0.6, '#e3a182', 0.8], [0.6, 1.0, 0.8, '#9c5742', 0.85]] },
  lilac: { label: 'Lilac', base: '#cfc6ea', f: [[0.0, 0.0, 0.7, '#fbe4ef', 1], [1.0, 0.1, 0.7, '#a9b6f4', 0.9], [0.5, 1.0, 0.7, '#dccdf3', 0.8]] },
  haze: { label: 'Soft grey', base: '#d9dadc', f: [[0.5, 0.05, 0.75, '#f7f7f8', 1], [0.1, 0.95, 0.6, '#c3c5c9', 0.8], [0.95, 0.9, 0.6, '#c9cbd0', 0.7]] },
  airy: { label: 'Airy', base: '#eef0f3', f: [[0.15, 0.1, 0.7, '#ffffff', 1], [0.85, 0.95, 0.75, '#d6dbe3', 0.9], [0.8, 0.2, 0.4, '#f6efe8', 0.6]] },
  aurora: { label: 'Aurora', base: '#050816', f: [[0.25, 0.8, 0.6, '#0a7cff', 0.9], [0.7, 0.35, 0.55, '#16e0c8', 0.65], [0.95, 0.9, 0.45, '#5b2bff', 0.7]] },
  spectrum: { label: 'Spectrum', base: '#09060f', f: [[0.1, 0.2, 0.5, '#ff2d7a', 0.8], [0.45, 0.85, 0.55, '#16d27f', 0.75], [0.9, 0.3, 0.55, '#2f7bff', 0.8], [0.7, 0.05, 0.35, '#ffcc2d', 0.5]] },
  sunset: { label: 'Sunset', base: '#160407', f: [[0.3, 0.95, 0.75, '#ff4e3a', 0.95], [0.85, 0.7, 0.5, '#ff9a3c', 0.7], [0.5, 0.0, 0.5, '#5a0f2e', 0.8]] },
  ocean: { label: 'Ocean', base: '#020c18', f: [[0.5, 1.0, 0.8, '#00b4ff', 0.9], [0.15, 0.3, 0.5, '#004f9e', 0.8], [0.9, 0.2, 0.4, '#00e0ff', 0.45]] },
  violet: { label: 'Violet', base: '#0b0416', f: [[0.6, 0.9, 0.7, '#9b3bff', 0.95], [0.2, 0.2, 0.5, '#3a0f8f', 0.8], [0.95, 0.4, 0.35, '#ff5be1', 0.5]] },
  emerald: { label: 'Emerald', base: '#02120b', f: [[0.45, 0.95, 0.75, '#00d27a', 0.9], [0.9, 0.2, 0.45, '#0a7a52', 0.7], [0.1, 0.3, 0.4, '#7affc6', 0.35]] },
  ember: { label: 'Ember', base: '#140602', f: [[0.5, 1.0, 0.8, '#ff6a1a', 0.95], [0.85, 0.65, 0.4, '#ffb23c', 0.6], [0.15, 0.2, 0.5, '#5c1704', 0.8]] }
};
function rgba(hex, a) { const v = hexRGB(hex); return `rgba(${Math.round(v.x * 255)},${Math.round(v.y * 255)},${Math.round(v.z * 255)},${a})`; }
function dither(x, w, h, amt = 5) {
  const d = x.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const n = (Math.random() - 0.5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
  x.putImageData(d, 0, 0);
}
function drawPreset(x, w, h, P) {
  x.fillStyle = P.base; x.fillRect(0, 0, w, h);
  const M = Math.max(w, h);
  P.f.forEach(([cx, cy, r, col, a]) => { const g = x.createRadialGradient(cx * w, cy * h, 0, cx * w, cy * h, r * M); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, w, h); });
}
// gallery images: abstract scenes drawn procedurally
function pillField(x, w, h, cols) {
  const g0 = x.createLinearGradient(0, 0, 0, h); g0.addColorStop(0, cols[0]); g0.addColorStop(1, cols[3]); x.fillStyle = g0; x.fillRect(0, 0, w, h);
  const n = 7, pw = w / n;
  for (let i = 0; i < n; i++) {
    const px = i * pw + pw * 0.08, ww = pw * 0.84, off = (i % 2) * h * 0.18 - h * 0.1;
    const g = x.createLinearGradient(0, off, 0, off + h * 1.2); g.addColorStop(0, cols[1]); g.addColorStop(0.45, cols[2]); g.addColorStop(0.75, '#ffffff'); g.addColorStop(1, cols[1]);
    x.fillStyle = g; rr(x, px, off, ww, h * 1.25, ww / 2); x.fill();
    const hl = x.createLinearGradient(px, 0, px + ww, 0); hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(0.25, 'rgba(255,255,255,.55)'); hl.addColorStop(0.5, 'rgba(255,255,255,0)');
    x.fillStyle = hl; rr(x, px, off, ww, h * 1.25, ww / 2); x.fill();
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(px + ww / 2, h * (0.45 + (i % 3) * 0.08), ww * 0.32, ww * 0.18, 0, 0, Math.PI * 2); x.fill();
  }
}
// photo backgrounds: original files served unchanged from bg/, thumbnails inlined
const BG_PHOTOS = {
  prism: { label: "Prism ribbon", photo: true, src: 'bg/prism.png', thumb: 'data:image/jpeg;base64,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' },
  blackSilk: { label: "Black silk", photo: true, src: 'bg/blackSilk.png', thumb: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUEBAQEAwUEBAQGBQUGCA0ICAcHCBALDAkNExAUExIQEhIUFx0ZFBYcFhISGiMaHB4fISEhFBkkJyQgJh0gISD/2wBDAQUGBggHCA8ICA8gFRIVICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICD/wgARCAEsAeADASIAAhEBAxEB/8QAHAABAAIDAQEBAAAAAAAAAAAAAAEDAgQFBgcI/8QAFwEBAQEBAAAAAAAAAAAAAAAAAAECBP/aAAwDAQACEAMQAAAB+MAAAAAAAJkxZWlDdsOc36jVXVmIAAAAAAAAAAAAAAAAAAAAAABaVX+p9lHifR/QqK89jy/E416Xg8SbN/HXt1LcsBbGnqm7zd7pnnXo+QaaYAAAAAAAAAAAAAAAAAAE5emOb6jpeHTs6PGvlpuy063XNxOq5Y6ePOk3NVtGPQ0sTq48S4u29npRzOR6DWrzcek4BUAAAAAAAAAAAAAAABlF50/d+R4FlttepLdrpMbLcS7Y5sHZs4Unaq5cm5rxaajerK86MCzLCTqdDzGR3r+BtGXJ9HJ5pliAAAAAAAAAAAAAJi0nuVc0qtwGONtROWGAyyCIxJjPaNOepmcjLqjmWb2BTVsYmjGzrkxjkRMDPo8seq83Z2jzLe0iAAAAAAAAAAAAW7/WpSnjSXKym8pryrGaCcMuianQrxNvPT1Deq0sDaroFkYCyaxZhAiMhEwDLEW1Dv6Gh1zjR2eOQAAAAAAAAABZX1z2Pluhx45kzjV0Wa5gCclxdr14l1EAt2DTvupLJ1cTcx1JL68cjCbRWsgrWQV21wbWrtYmumDe6PAuKcfRcQoAAAAAAAAA6vM2zpc7f5cYxFtK8qzDPC4muMQZEX40l1IIkAACSAM8My67X6JG115jjY9TWNKdm+Xk63ptE4fVow1KdD0NRwnY1jQZ4kAAAAA9U932z4ro9fmG5qbNcamcKa+xQZwgiEk5TUAEiEiEhEwJbJq2dago7Of1WPM0+u8Aa3R5H1/OvIav3KNT81UfffCy+b6un6ROJxPo1NfIdT6t59PM9Xnc09Fzq+lXB0fQ0nl8fT6pwnV0zWTAB9H817PnS+S0ulqpjFNNbuvv88VWYGdVtQsxGIAJAAAZ9M2NjndM6G75/RT63PyT301qcX654Y8jfytVPsXX+B7/AD9Hr/P86zq5uhtYXZvrdv5z3TqWWePl9LzuHvGvyfT1nA2Nrl2V6u7hWjZhrnRw58G5p57psbXD+hRpaH0DykvgK7a9To6W1rERZgV4pMsMsQBMSAAMsdozrpxLMMuycvZ9Trx5muzUrs+3+Z5nrvH7iXnxOMW7ehvL6Fq1XNFdGrXr/W/I/TQ4H07y55zocLE9dZ5DaXv6Fe1GpV0NY0tLo52czPf1Kx6/AtPpfE8t0peZq72imXQ5nTrTxzqMM8LSpEgACYEozNjWuoFuHcM+xoaUXcXCmpnGS+/TuS/S2ai7Pn99eNs+u0Ze3wfWWR8v1t7Q1IQPRev+XdqPQ+I9zB4NdjWGdsGd2nhL0cdDKL9vnzWvlis7fI7fIhQVF9A6fO6vLMLqbiiQAIkAjZ1tgqhkdP0NdscLmb/MrGEhnuJo59/oL5jL1NEePWY11vo3yHcj6/rebuXznA9FwEpIpMSdfqeT7B3fKdbYOX0ON2S2N3I4/O9XYeIx9xonkoDPb0bDCMsQDZv5/XOVZhmUgRMCQIkW03Fd1G5HuadzKXxfJ7HK1mL79xXT09U6ery8Dr9XyvQjW5Pe4JkxurLr8HI6vPyqKomBKCUDs48nslvLuyOls+Z65uRr0HR2OJJxQATEwEiNrWg3aNzUNeYEwEgAi2uwr39Dbj323yNjOvKc/b1d57mvdypc9bCuzOMBbbrZG9z7qjCYFlciMsYJgAAEwO3zqO0c+rOw3J5nYNSvoUHEJIABKBINyunZNNlgEwSiQBZXYV3U5nqMuXOdaetnRZva0YCEWSCZxkyYyYpgEGeE5lZBMBKBIF1I7mtq9I1sN7RPRRxvRnhQAAASiSNnXzFW1rCJgmJACyuSJywN3PVtimvPAmCkSAAJQJiYAIygXUbWJrAJAESDd0h1sMcjR7nCxMQTAAAASDYq26jVRJEgAiRZXngTbTmImBGWIARIAAAAA63JknDq8ogAACYE9Xkjtcrp9A8wAAACYmScLqTo2U5GjXu6RKBJAmAzwyImBmiRGUGAAAAJQJABMMibdfMrjPAAAAAdTlj/xAAvEAACAgECBQMDAwUBAQAAAAABAgADBBESBRATMDEUICEiMkAjQVAGFSQzQkNg/9oACAEBAAEFAv8A4zQmdKyDGvM9HkT0t4nQtE6bzQj+SSt3mPwXJuFXBcVYnDJbiZ9QvsyUj5lwhzbJ6x560z1VZmuI89JU8swcmsfxiIzmjhSomLj7QlGBWLv6i4bijM/qnJtl3ELrpvWBqoHxp/hGdHEaeiMbEyEn1rK8m6s+uqtno8S+X41+O38RiYVuVdupwWa4VWvxW7Vr7bGXGyXHpZ0KBOnhzp4c6GOZ6UT0l80ZCmTdXBnazTCujYEbGtSVZuTjjp4GXL8W7Gb+EA1nDeF3Zz5TU42JZmkVpTbdNmPXPVska13O4n26zcYMm0TfU06SNGR0KX21yvPBgNFgswangsy8QHEx8oOj1v8AwIGsw8b1F2XxOjBxrLL8u/SmmWWvZzC6wUwJUIPTzXGmmOYaqzDRDUw5rayj9NoUIi2MkTKMGVGqpsPXDDJwnpX+AA1jWnh9Sq1rmwKvIDWaKs6hmp56zWbpvMFk3Aw1qYVI5A6T4PIMRN8W86UWPUXxastSND+aBqV0w6Rq7M3xyAm7Tlp2gZrCohGnuBIi3hjYEzJbVZTZ+WB8YlS63XPkX8jyJ9mvIKTFx7DBiNPToJ0qp06p00nTE28j2K7SoFldtF+O9B/JRS72IA+a3RqHwPEHgw+1KXeCmmuC2EZEKiFFhUTTl8zc03mbuyjsjU2qwvx9q/kcNxv06NGuZmtt/fyT8A+wAsVrSuG5mg2iHJ0Buab3mp9ms17Hn205R3X4w0/GVS75RXF4Td+jw4eIgjH2KhY71rHmF4ST7BTaZ6d50J0J0Z0mmxh7NPYDHq0XnRkNU1mOmQpGh/EwFHWyrd5zz+sZ5PhfJPmKusLaCa68whMCIs6wWG5zNzezUze06hmqGbQZownwZtPOuxlLAGac67GrJ6WYtlT1P+HW2yqv9TKyG6uY/wDsX7nM8LANST7ANYNFhs7oYidTWDSLj23T+1ZU/tzrDhz0c/t9hjYFqw41iwJapS1XS/Gan8IDVidWxDpcnzf/ANJPLsdTPtHMCE6d8KTNolLrXE4rai/3TIaHNtMOU066mKUM2WaPXcIweb9IlzzoVtDhw4t0KlT26OB5uSjcB4iGvw78J1lP014/zkfv4QfCQfHsAhOneCM0CBZjYT5TVcArUW4mFTCMfWnh7ZEH9O3NLf6dyVlvD7qilY3VUPBRrH4ejS7hkswnSbra5Xk1mDa4Nax8WkxsGNiXiEEH38P4xfj0UcepU8Tzn4hn6bV10x8Uf5r/ABY0b7eR5n47tVFl06NVUZiZiYVlz4mItCZN4Vch9zVtts4TdQyDwWAmS2A4ysTFeIttL0Xo5OghCNLaFMtxBLsKbL6TXnCahw0LmG3UNXjPDiax6bU9t9dFSZFttkWkIpYvaT+hQ23MyF25f/T+Z+3LwO5VhrWGvNpr4FxO4JhcPxGx8zhiLbxAML72YsYTKcyzHfC/qL6b+Kq6ZWazE3MSL79EzHSYmety2Lqnq2WepreMFMeoSzGDQ49lRGUwmi2htRCZrBfYs66POnivDi2RkZSuVRkV22YdQfffbdUa5r9My/qtH3P937tyHk+e0qs7K6YkCW3mu6jFV+Iq0OUpiX17uH8Y2w14GZTxLhFuMjPC03kRMtwDduiHWIsIWMi7sbiTpZfUmQLRZSwymWLmAzqI0IBj1Ax8Ya9W5Rtptj1uh5hisXIeY1u2MGY42ISOIIUX9oTvwl8t5WHzPA7SqWbeEUMEjOz8lrZp6ZoawJ8SjOy8V8TjlTniVCsT8cwZW2hrf4do7xcgrMTJNa/4+bj5uFZjtuIi3kRMuC9WmoMZY9KmfrVA+nePj2KvMaq3D6q8mtitK8R230/vMb6mH3PP25HteY30DXkF1lOLrFqRBbrts8wNNoaVZVtEcJbDzq+TsZAzfDGGK7I2Lllrar0yEz+G7AfjkGIi3sIuRBYDDpGUGaNW3VR56bfCrKd2sw858O1stL0seXDR4pKteB1G+4+IvbT9NOSrqaaYPgX3/LWMeYmgjbSPEVksluNZVNsrX6sZBbTl45qZoeePl7zVlEtmcPS4MpU8wxEFpgtm7lpBk2aRfmV2tUetuFvzzr/UxYeX/PZUFmsYFoBqaafgsFll50ZtfZrA83JGK8sLPFQt4YjomKwOGmyZ9Ieu5drezHyvhbmVr8evODo1bibJ05sM0M1m6bpryHwcijdjhtJu151WdK2+vpueR+3s1/A5Y1W5nG1bDGPt0gRjBjsY2MVE0mDn24dlWRj5SjRZewKZa/UfbjZA0LMhfp5yujU2V6GBJ0hPTKY2EY2O6zaR7MK4dK1NrexD1sRvMfteKoPk4Vf03+bviHmFiUkxMWCpFmiy2vVLBo3KjIalqs3cGv1GQdY3n24942sGrYlcpGV6bKbAw5biJ1BDRj2x+HHmp0LHePZRb0bsivYw8v57Lcq/uxl0pddWyfhppFSV0wBUDXaQ3QXStgy5abX5EaSuwoRdqGfWN76LhYrAo25bl+ql6rg4Jm+dSb4t7L7Afcn6uJ4ezz2W+6UfdT/qVdTl/wC0RUirN+ka2F5ugaVW6HJO4cl+QRoVbSboexVYL1bVDuFi/NbJbuB5bpv7VFnTtvTp2v2m+6Y/3VH9On7sz/cn3BNqM0Z4TNeWsDQtqD5gjcte0rDIRgUP3gEoytuBmncY9THbtN5lJ+qt/ors2tlnW6r/AGW2RmhPu1h9g7asUb6b6ypRtN6oxRl+oFIU7dHyT47J8Ss/NT/T1NJedXQ6Mzawnu+T2q7DW52uu3aXTcKbdjDQjZ21baz/AHnz2P8Azi+a2+GaP5mvf+4dqq3psfpnxLUmLkbTp8dvyW8dheaGEw/gg6F1+O1TbtjA1ksCGHzh5Wnc1+COyDoWGjRTDD+FU4BtrNbdqi4S2kpD33Gjdg/Kwfi0lbqnUo3ax7xpdj6TTu1jdUw+nsL+P4LEZNXbxsnbLMZXHaHKj7CNSw2t2D+OrFWs0buY+S1fZHlvhk+6UfYTo13ZH4x8xfJ89v8A/8QAHxEAAQQBBQEAAAAAAAAAAAAAAQARIUAQEjBBUGBw/9oACAEDAQE/AemDcqPn0KNo0QHw13UCJTdM19/FBAI3Bg+q/8QAIREAAQMDBAMAAAAAAAAAAAAAAQARIQIQQBIxUGAwQXD/2gAIAQIBAT8B4Yv6U5T/ACSVPiGDVU1ny9kZWg0mFq4Z85k3SjsiUJzDYdq//8QAQxAAAQIDAgsEBwcDAwUAAAAAAQACAxEhEjEEEBMgIjAyQVFhcSNAQlIzYoGRobHRUHKCksHh8CRDUwUU8TRgorKz/9oACAEBAAY/Av8Asyi2Stgr0ZWwVsrZV32lotmrRbZbxNF2kQxHcGBdj/pTzzev+mhwx1AVYkP8yvat2KoWlDHuVWy6Lso35laydpvFtfs2TQsthsQQWc96DoEFmDw/82E3noFlcMwl0bm/Rb7lZwYNP3QiIT8mOQXaRojvxK4+9Vhn8yrCd+Zf3R7QtHCCOrVoRobvgqwz7FvCm15ClheDtietcVPBcJsu8kX6qUaGW8Of2SIcNtorIYJDGE4VvdKYb04rLYTHnG5aTvfcPYjkdCfivcfapueSeank3S4mgWnHhDobXyVcIJ6M+q9NF/KPqvSxfyt+qpHPtYtHCIftmFRlv7pmt7StF5XbQg5U0CpscCrlYdpwze1wmCuyd/tYvlNWH6KUVkp3G8HofsY2NCE3biG4L/bwHnB8GO1E/uR+nAIwcGYIMPle7qUSBTe43BaTjFPKgXYtbC+6K++9TcZniaqpz5F0xwNfmtOFL7tF2cUdHUWk0hUcpPGKcM2SiyK0RYJvBqCrWBOsv/xPPyKLHtLXC8H7DsudYhN238P3QwWAyyW3Q77PN3Eq04uiRHLTlFicPCPqtI3XDcMyqqVet6vKo9UcCrscgacNyusHlcp7uKocVVahnJP+CED/AFKGXeWKLx9VlGnKwTdEb/KfYNEIbXf1H/z/AH+Sv6k7kYcKgN7t7szSNeAWjTU1VMzhmWXaTeBRdgrrQO1Cdv8AqjFwKj/FBP6KvfxHI7d3ox5eaqepKsNowfHMk3uwLzYiC6IP1VmPZhYSbonhiIw4jbLh3yaMSL6OGLb/ANAjEdefgrI1VFcqlVeFthbYV+sskWmeUqxGnEgi6J44XXkh4mO2Xi496DRvQZwqUzBBtbcTrwU9TQLtHTPBShQlpOsKsSa3q46+00yKLGstB21A48281lYRtwTv4cj3l2EOu3J+EP2G6Z6C4e9F7jMuMyp59FOJfwUm0Cm6qk34YtpX62mbpkWjQuNz/vfVGJBFBVzN7efMc+7hovNEYUPhYQZviu+Df3mpqWfJl/FTKoq5lGFeEe1bbV6Rq2gtyu1FarKM0mceHXMbfIXSvb0WUgWQ87hQP6cDy9yke65Q3M+ags8M7R9iZC/xsAPXf8UBn2W52kZrQEler8y9XqtVVslouxVXHHT/AJXDMpcbwbipk2Yg8Rv9vEc1ZeJHugHGqDfVs+8/uojvM5HH1xyGdTW3rSCotCE53QKrQ3qVWI1SynwXpPgqOxzaDMcFkcJZIe73cPkpjSZ5vrw7kAqXK36w/nwQ64p5ku7eitKTYIHVbLPcrm/lVWt9yqxUJCo84qtV5C2gaSqJ0WxL7pWi4+0fRUFr7pUnCR56y3AhlzeKs5Gqs4Q2w6VBiB9cfIoJ2InFPudAq1KoPerUSIVLTd+JaDHfmXZwne9ejKmGFaTFLZPA4tJquVypRaQmFwW44tkeyi0H+9bNropESOoyYDXtHBPfhAlJPwh2+4cEOLkPvhNHVOCAQGdz1ugKC87gvO7ndiBlRCilimUJSniqpRmjqF2EdkT1YlPipNdZ9R+/oVYdoP4OVRjuVy0CrMZtlTYZjFepOaHBXWOinDiBy0mGXHN7OHKLxtGXu/dSc6aysXZ3DzK068ojmobvWCeOefPW5TDDZ4Q9/t4IQYEPo1gVt8AwW8YlF/V4QSfVbNdhad+Fdm0quObHKzFNVouV6vUrUxwKlFblGeUqyw5Zg8B22/VZWA6235dVpZlQrUJ5ClhEP8QU4TrWZte9drBaea0XlnVaJD+i0mkdUC9oIKmyDadzVpyBRxNi+cT7kGsEydy0JRI3n3N6fVWnukOLlJuERHcodFLIz+86a9EFOyW9EGHCjZ4RhlB9VajYOGD/ACwTaH7LL4O4R8HPjbmSnmVVqG8w3i4hAYX2b7hHbcequEOKbpbL+iLXAghXquZNuieSlGaIreO9dlEk7yvopObLMoZKRk4c0YfuxTkrJGNh3sMsc9dIIw4W/adx/ZcStI47sVCg6FFLV23YRHXvZc7q3esrCaBPezZOpkajgVKF2sLxQDeOinO2zc/xN68VPaYbnC4465lyk11tnldVVBgO94VqVpvmbXM5oP3qQUxtDG6D5xTr3HJtv8R/TMripmaJViejvBVplHcMySnmTaZFW2OEPCP/ABidU5hZI+OE7+fFGNA0oe/i3rm1zLUJxaeS/qIX42UKng8QROVxUnCRUirQqw7TVaab8wOF4QiN2X6Q1+U3mjfrmVxSBV+bIjFZiGXrLSFOOOyc5rYr7L27MT9CrLxYij3EfqEYuDCy8VdD+ikdTRWYoEVvrX4pKW7NdD8UPTHTejrQ0XlaOyKDHPFIaimLIYQ3KQDu8vRZbBXW4ZV2KecIUY0Gy/exAEycKgj5hTZJmEcNz0WuEiNYzCmXOv65rX3y3cUQKtNWniNa5/AS1l2Kc8dDocFaEgVTUZGMdHwu8ql8QrL5Nj7neZWXDNors2Jg77jUdc6z44P/AK/8/PWgcTPHPUVz76K/U5CKdHwu8qkVYibe5ykc3SauBWjXHPOa+U+I4hUMxeDxCGraOXfRAimvhcpGhViJfuOffqpeKF8v58+4FHWyOsyb9sXHjik6/uAJ2bj0Rbw1oxFOxDvEj6QfHuTH726J/n8u1fszShrpau028K0L94xyOudD8w1bfsC0FaGyfhinvUnXa0OG5OldOeq6Hu3PV8Wm8IG9huKophWH3a1vMSQOpI4ju01bbcdXYfVhVKtOPJxLtZ0KcPbqZo92su2Spbt2rycTZ+SmLte06oHhTu+QiX+EotdeNXkouyrTajX8xqZce8Wv7jfjrLESoVpmtOKWpn3eYVtvt1kjdqiMbsQP2d//xAArEAEAAgAEBAYCAwEBAAAAAAABABEhMUFREGFxkTCBobHB8CDRQFDx4WD/2gAIAQEAAT8h/wDF0wwgXpBMvOwmSSu/QxznaY5xxDNRziP7JWkgr5CXrKvrzer+o1VtN3zRPpm20ubDsNiGPkcC5frOa+vAlv7uomsR2FeuMxCdCdyImCV/WD0qwjpLr6DWXn/JK9XYJQGr2ovuzpektk5EfuPuM7qKtqxqhHwf/wAw1Lep8EqYvyvhinvvymMIN8RMXJJb3cmoB6DHrnzcQvkr7HDuEFXfM5dDk/1AK0GMR8vYhpuQ2nJ7sogVzQf05GCY2zNeseMum2quUef3y4Qr2dV6WOP64/ImHmPRk1yh0H+mixXMfbmRAupuXtjSJsMol6qFh5nUNTiqU2I4IjUP0mTEmY7vyPV5QpWYjafIwf6V1AauJwYyvZsjtPrzyigjn/qJlDczXUWdmr37i9pQrmFXcv1S4/rDuxzS9XjjMdoIyU6Qvu4RZ6T7WmnFu/Zie0dUOv75esqSOlxzGrZnvCmSguDeRMpksGf3evOcx397ez3YotaFSP8ARWIQYCNF05GqyDWA71HRbn/EyiVa9VhlWyvdT2Yc4sYpkCugZEWUsWKNvWZJxDVPoY5AJ8kHBrevSJTtLnnYZfZFz+4dmZCcjsYka9CZZamHWInkJ+b9RHkCsr8nRyfSDj8kOju+4/0AXGoDPAJYQzNbj49mGd0mXmyQmkivsUco8EVBbNzRJ4UPKX6sxl8FoLeAaxdZToD1mIOpn558FVjUdYtuZREmoQe8NWHzypQw2rptyQ6as1ifLpn1iICk/mhbUwrIMWPBk4+nfz259IHvM9xBSOw1W7KjLORGrI3dZnDwGMLiQtHYmDEWMv8AC4pY0xivMPya+8aKAs/WfnvHRaB/mUNSufeH7GZyrgGQ0CYBoau8C2YYFs0CBAqXHgyAs2HNAE/YUq/dP9CbRYhqRpEhiTKZ/jSs7b7hs84QfACPIGv1gxyUxmJHl/KEO1QHlhhYjRTvMPIe86g5SqVrDVpiYtDgYReDOhvMQ5EnydiCxHWpq98sZoLz/oI8rE6yxqyrXgYovG95X4BqRCZYpHBbunJ75QSeyitL2NH+TcPgw+TK75pOvuFO0vFInPWDa0GUIPAirrwCosrAg91wwr6cJZnngRLCjY1ENgHrFtUszXfjbvLb8GG341BqV1NvwupaICobLYa+qXnAWWx2PovP+OQ9qCZ7FA+/zFTaR7Xv7Jge7COARqTGjlbrCLOUt5gVcLXbcAwlC1fGlyht096hqvUEvrL6Li9HieVvOOac6y5h0ls9OOTCXBzG8W8ta3LbY/hYCntKk3XxkwlcNB2uT6/JEQETBH+LY5ZZ1ZfMsDGzpfTKLHtJfqMFdO3ifb1iu3BHym2EyxYro48vOcGv2EyIdBUZxhbNy3d4XzlWrvAdc2R1TVHRNM9GaU7TYU7kSxMHFEurKRyGyROwvtFHFZhcDFBzI30hvD7N5recylyzUTcdTn/E3Px/j7znlh2BHOJe7FdO9QXGBUcvXgeqVmnMsYt8EgYzGcMEVcVvxMmgECZaneNhZ6P/ABF2G6CwAtf75yjgfbzmknt+5mXtM+CHTMQXiQXiSy8rutXq5Zx669oBVOw1fS/4VU6tQ36B0lzb/W4PeoYt6sGcdqWLM2ouBz14XwszgYTOKrb4wF1Ruw1sY9eJzJSMEOmIxN7Ka1wZDOkzHesWxT1mYY+UE4kEq7yBKo5JB2dJ/wA4+9y26X33QSh9IvbOXQ7QrxOagBUxXOyY2LZM8dfeZl2LltxCAp9faZdKuBzA8MCObHhYzIGe/jFW6b6TFkbRiEKFfOPJYAfMIs1dEwlfWWL7J+pjSH3rAmki8VrbOYxvZKYSqxlerIDhSIXVopd1BcSpFvzgxgPPGUaCjbM7OEtbJ3/Th6Q6VB2F+36mQ+te2cVKDR8AnlE1dotflGLyJqK+g0IszuVyhY7N7yzco9GDqkyww8Bm1FwDGKtHimnmjh5kp49YYPL9xWlvaXMwxNGMQx2bhBkQ2oimSF2o2sOgkvqDrPLJCbHp9x5XAxevdHWN6rhGCQXKOuAtqnSYs6bS1YW5MFvKliBKybOJOgYOPvc1K/rn8RRTueHtcxXkDE7n44Ttal6SxTtJhlQdCUX9W/1zixsSeRjNt8bvwpOM5RwCr7zXgQZviDEDMMF9OvSWwqwuewS+K/SMwznkPRlSfmYkO1iLFL+AecQ0yLLJnOHHNTvmEN70a6OZLGAYvXTdEVqbg1gvYaMv1imRyYfhTFaTKllhTMV7EZOdjM8oUpK4F7vWMWJ7o9srP9+scx+2I++cNiVzV7yjM8lQD4Rtsi9hGpLfaCUzIby8RM5yoHcXxgLBFpwFw7wZHhu1dQNYl76+U/43jTXq0W3LNavnhcGxTu6jOJ9JTLmFT3Jil/67k7xnX2metY+Y85nuILcWXwTYyyHGzMJQqgDBKPHMuqiq6DeSYCrVB3GjyfK5vkEi3BGrg8MzAuAtoZMelVO+fJKd8pc0uceFxq3XJqBOihGVmDjwIvyEHTT2cN7E+mZ7vbgnGw4uyO+AzfDDHaxRd5dXlNvdMTA39CIWrC2ZITBtUztgB1Y7SNmKrOSHwXVnNXy3X0dnkyypziy5ZGPaAmYWcS85ZAPniDFQL5m+Z+sEbddBjyxo9esyAxONDlFGcTzikGZzdwWZrA0JsdJZr7T5kp0b7TiSs0GJEs4MyVRlgEXBDHOYi2+hifrzhqkzVDDhC2Z628IFAFrpEPmfs5TAUcGcarlmEAguw9421vBzBLlC6HZllYrkmYk8zr0gRpKeBKkphjKXxjRQAwMkgrUq8OTsecxZx1e5s8kW06R7A+YFUy5kjNQluaavEpmBcOuFIoo1+oZMqUT5XyloIaMCcl0ZXzK/IQyZIzMZapkxik0ljziSaOjbc8mzymKMPDmuLbfhf4cb/XxxaRFIjKCOKN3FS1hK7Q2Z6qNo28GzeMF7pt6xMzWIMklolKlaS6iTDCLiFJpMbb9wicAcTP5BKvI/Y3HtEIUnG2apBay3OVYoxN3gdyGHYo8+Hf5R/Z3EpcP4D+0LB7PeVmj4GF/CzQCiVPI+X9x8+DVEosOCWyVEWP4FYOsuzlHfOk5gWZ80Ay4zDMmI6REYRhrjqR/A7eZVmfrlM1HzweZtHZELph0OfKOHzAwXC0VE9JRLEFCcXBUMpphUTQZxnGiPBhTEx2NTzITukbwxPTiw08LycOrh7Xxq8IVZFuYn42ZkkadwiVjUaQRarOCdxzIJlRMazN+JwjHzH+pZWZiZDzIbaA/6OceOEiiSZTlR0Mz+OZ045wlPFDdn93M9pY1lL/C4reIc049l6oKgzJt8J6sfD98DTK8GYqTEix4VEZosPODOFfIRXl4RKhWnLjGtQLw/kePdB+o5Gk+3BjgfO6xFaJOeoS4ZBg+BMAwqFS2cSmGodusTH8EwEMNwwTtLU72j/SeunveF2h/fA3FV0ltBaRheWQteFByRVzjXnKUy8SEueScpWLwmoTeeBoYDO05PKJzojoZim1qVnXg3JXWU0Zlf4aI/i7s+Ubv/AKpFUbXMzr4XtHtwFmYDw9hHnBbLjKGYsQYzrEeIbOgX8UQsMi4dJiIrj+YF8LH9EKRI6BMmDh4XDrLS/hBnpg82cfcOmpM74Wfw9VMDKt20XegukxBBOIsXCKpgMHAqYrDgIl+AKIjSTKYOMY9llLnwcFpBGHw7AfpnpUHDy8LIdx7cKhMLLR5Sw84+5CoDaWcC5fC4MIz8dJ6krwiiVDL1DyOGEcyaLIC04CeGxDLC6n1hsb5eFnuVevCicHjGyWDKB4oX8rj+PqeGG803JW/uG0vyJhrJG/zkA0xiPCY2fnZKA5FHR+kNM8HP7Mf84Kop4V3GsyePWIZM/DzgyEMAHtyGDZMWVGmPJ2jexj4g/QfuEF+Q8HH9zXgZzB/h1iEGn6LwzvuM25y/LRPBVFiWhsWT4hQPMmMPR4NWNG4QjLTpwoiw/hmeLhvKWtis2/hgM55MN5jyYmDTZ4mkFOeS3DJxPBW6YnxwWMuP8N81HH44NFeGaoLJ2j6lix8LTgwa3MyjuM8FWKssHEf4WUYKCNJCGAzvEbqd5cvPwQuyEF4cFhwPQY6eCxdWfA/B8cxK4As8gHeyeIoNfglQSAGyGuE58CwJAVqeDqPyfHybIKfBJTeGnXif/9oADAMBAAIAAwAAABDzzzzzzzDjDTDzzzzzzzzzzzzzzzzzzzzzzzzKEcM3hx7TTzzzzzzzzzzzzzzzzzzYffBxQDwSic1DzzzzzzzzzzzzzzzzgYiSDSgQCy6TwwDzzzzzzzzzzzzzyghQQRSzAChRAAijzbjzzzzzzzzzzzwOxhBRyCCADTBiACyRZjzzzzzzzzzyw5wzhDBTA4IrYAgRQwjRTzzzzzzzzyqdiAwSTbBBRzjywDZ77UizzjzzzzyQhtRAQDIRDDBSSjtfalh5REvijjjTwCqDwhwQAQAAAAKthCGK9esarLHBhSht7ACyigCgABjBzchyTdTty++8hld/wxxIxRChSiAgywITit2lA5wA8PQQAd6ydDygyAAgCggdxglCshNSoSjiTihRBxizwgwBSAhh5ZMhgjdIQyxyQxCDRQDzzTTTyxwADAckjhzxSRAiByADAgiDDjzwyz4TQgAZgyl3TQgiCRQRwwBDggnzzzxjBhRABajOdhADQwQDCDzACADCzxzzxxCoiABDbywAAgDDyxBijzzyxxzzzzjxhRQwSzzgCDzzzwzyyAJTzzzyz//EACERAAICAgICAwEAAAAAAAAAAAERACEQQDFBIFEwUGBh/9oACAEDAQE/EPpBeCCCS4G0j3H1uCy/23WiPaH0+KhrRv3B6iHiJUYoovNfLfUH9jgD4gJBYgUBcKGOA5UXkq0G+cJwhYGHHkQRl6Lwby/B4VoqLD2AXe4ILKnEICK3CRcaLhMvdP43/8QAIREAAgEDBQEBAQAAAAAAAAAAAREAECFAIDAxQVFQYWD/2gAIAQIBAT8Q+IbS0A/EADk1ctigOJ1F3qWMSgtl/R6+KpaWlpbCE71cbZ8Qe4Nm8XwbG0PsYciN3Eccet7oXcP5FD6gAEYoJW8lwhhFXHqd911S4oSrwFh0NFFT9QEGqwlBaq0EKAxguqixyFbMMNNOYwkeYDCiYUBBf1X/xAArEAEAAgEDAwQCAwADAQEAAAABABEhMUFRYXGBEJGhsTDBINHwQOHxUGD/2gAIAQEAAT8Q/wDxVM6UYsvAuO0Ls/aC245C/qArK/8AW00wf44mlPuV9zHgeMM+a4T/AOkYsWjWJvZVevz/AEmFC6+8f0RQGNAoeufxRfputk9q/MV/yFajAZ3LEunhcCcnwoP8Bf2hiZG9D6qGK68D7H7luO0d8FPeosR+bzzoh5ithdf/AJihkoouMZeW/HrrsMfRKfHz7Jr4mXrtEvKNd4nA9VheRn3g6p0X/dtF7cmJ+okXvMiflx+ogqz2/twmVdwU95Al82Z8p9TO3ugtPgEEQn/2iVoS7kHme6r3JeDOGk9cavZBFGyEX6A/wXF7OYrPk7DqLNP/AI5pStiPVPNGHlh94uiZqDqOSHrEXT6oEJdEHJNN7u/kX2JHy11KfLBTTmn5M+UDUBqNex+YJQum/wAek2nYN8yvDPc/WN5zfJ/t0gF9LS/GfMYGPZfzY1NN1r2l1B0Vw0NOut/fzCKsNrx7MXdE2mWVI0ZZWGO7wEe9XxUsz7mU6Ofi9BH8no3JIR7ON6/+LRgxu8QCAL3qa88BrFlZhA5RMpy4YYcrX31Ez2aGwRzKOP75AdrvpBQn9bfbnxDvCg5w/wDUaCI2nVX5B+YVQXCMvpC51DK3fCJ2x1VADKmRcp51gnpG+wD2qKck3z91kZRC0H2LL9kEuGaKvqOj4hBSNy4eGvTDDM6NDix6OSepHTmdqSjo8OBsI6PrjAvHwvC0ZtZnxyOR/wDhNwBqzIhiO+0AZbh5XAKG15wuA2H3PKqphShu0cBxNFFv7uutdEdTSK9QoAvB0HYiKqqsNARoDV0CYjXv18QsezD+5/YH9EHKbPIv79IhfOdhjZ7IiS3url3FqRXCVBG8SX1qJu6shKq+927r4F7TBC9Fs87dmoAvo3aQ9JXVjNwYpHIkwSjZld2M+GOkuiGs4myPWON8RNtFuzoOvQcOyMxK/wCfY6GsauVUt2AFWy0Khe/BegyUFuoL+uQvH/hBJTWCi4fpa73tCsEoTQC1lS+oAp3dD5giHC1vd1ivLX1l72W5YLmHNA6KPYcs5RqkdEEsvhyRHa4ZINaS+NuFN+8Q4OMy8bePaK58JkZhMiHMKKtHJtdTh6mYcZYrc8CV0Kvo6xKltcX3W5HV2OxMiKR2/wCagCY20rHY3YeXCD0UnkYOy+Lrt1eWi8p3+1jomWf9hPBtNFzVL9rRqsJjq43HmZU3GUBFIufTMBYDxAt6AZoGGo9rSUQeYIg4xpxEGZHEHBLgyI1K2VVdmhtevy0ge2xSnkN/dw3FcxSGvCO46ia/8yhFDAtKHYJT1Qx1NrlUzW6IdEFB2iheznm/1xMYGJQVEheX4N4iwBEE4Jax+lHglNmOWCL7+w0veyGq9tOJPCKHtyTQm8wNDADMJGVuIKoJ0MvmPT1V31JRfJr0nmzES2dDVdORdadmwgoqvMvVr4RpHCDiP/Jx+EIqTqmht3XHmchhbr3af3RtBptvoN39TXe7pLl7xtZBDa3eYCuIKSmKrBootxD8E6sG6HQL+pa/dkQx8UsbV1miAceQQLwXkijhE2/vQ3l7y7XMdwgMS9oiQGkKCzJ/B25EsyI6iOEdxwx1rY3Q1ltXWumOFzcc3K7L40dRT/k4YwXeD/w8MI9S3xQ8wPKI7WfdNqBS1hH1LjebgCJSo1fEqEJTgg9isIl1Aa/9QVHp1geXeWKQ5U/tmNR4X31jZQ7uXuzXfC19R1x7qW3q+8t5feV7/ed1Lbgy1rSUOj7xK9XhHcDl3IStfUSEUTcmULeeJ+jgYuctIsoE6xoDDbaGlMKlP/GrrKeVaJVJQ1qrhecvMsJVU6FPCmPZx+51ZVvdlis0nsIK3GiHeU4JUzG6GlFdPDtLflEXHmC0Cm+x2Jaiuu3qIoK8E7mAoe7LVe2L2ZS14Cv6iT+r+kD9sn6n0xM0x9Qv6jY0KesEb+GFtcudogYXyMwYlwW4wzD8O5XcOz1+4dTjIrhXsbOy5r1FGDeE12F7q9BN5tosMFonmWHVJULhZApE1E/4oP69h7MvEdtUb0rfghGcg3XGwtYoeTP1FbHdhXUgKXoyukstBscEuipe1o6sOhrQpvBBf/3MZpwPWiaObCWBLq0lbuwvlrL97mfufXtqL6t5lvLBGiPMNEfZTRPJmXFH9ENYHLmoR4WLrU65ELK8cfEK8oRHchY2S9Cqy+YMJ/6U5i205zs8PEc5mfRFQ9J0Lc6Oo5EczIFNsAGlCy4FWkVDR9RhEtAYTYKP/EYnCPnwPYWLlNh7u/hxd9O8r+5wZYdjEpjYlQMNHVPb0qTBu8QRxDV5hQt/7EVvotgxzBxreX9TBNOXWI2Fy/yr1r1o7q4czCA9QlUdcMdpJ3Ke+nzAA2HVHi0ojR/uahxSNylQOtr1JFW++ghKgPa30sKWj5PsihCAqnJTcfHYUUXVBT7j1RSgzdiqr3lOzh1QzK/4LsKStxcUjSQeBg+Al6aK/D/VKvrYXjP6gvtrJiSVi2ZZVmmh2gIAywhXLVNMsbPpav2QSgRtsS9Fv8d/wjMzpgHtzCZt9IFNLhSENDGogLZehY8rrBCrb2/TF6Sd2k1EnDJfS+qfaIKjuRLUzqZlcdJYlattthm4mbZB0clMqWrrX4H7ErLjR6919CV4fb5U+kfEmqF7Mqvx3pbIAPuxNT9kvDu00WMOxGq6N/SVH/kPuDwl/ZTSpnB5SGvuzOeAmuYS3q6QtXNcVuPRgx4gle9/D0qB6V6n8mQXrSh3XEKOKT+g/UWAXVl+CodVatGryGMH2z+oIGtFqkfsgmgeVPmTfEUPr9ItiOafsPuPidgr2P6iifIXtMERT0zN9bpELdekGontH9E22lPUtyPdGcYdWHAEv2qU3+0+EbTzZVCvYcMffKUUemy/xdpiqAjSeH8ByUpZjvqgZML7UDquhHGApBsDAdAAOaveAfVd2233fqFpD8R/aXXFH0fAiwI6jeBbU0xoTYPRmBvsjLx6nrX88r+s/I5dNXYlCsPWgnTf39kPoBgbHY0PEUV14hsAOIavTmKK2YfthyMVchSYiYa1W0ZhCMg6LvfH7mq/2V9sCz3DvHbR3YOgt+XZLrbgqL+19ukTKR0iC50jqivaY4PaJS1zGEv3/wBRo0Bqx5JSsm7uXkSZII/8BxAEf2QewB4CIXa8kPbD4hzwEbe6HukEQgXR94fMr+AFLvCOrci8CO2kZBRFUDqZKHdVXmsSzcDq0HY4G/hqw4TYaKDgDYNAh8kD4gXtBF0QP2x2Sq/aKrgj7QhguZpr9ItplStwzoEVRW13/GW6R3yBjlltnTV7o/8AWTKHRL5yu6zWjjEvcH3qHBkyAD3SAQYalv1HxAxllS3AvZl1VhGblOFbq5Rp0XcU3LNmZD13jVsd5eFao7/DAa91Ue78lnaPcOFA5Zouq99paEWE8oc9JlidDmBrInMZKsl/hCk6pWYzE81eH+/MbCGlNPk0fFQK8ytXeWYoUjUYxEKFBompCdN/xbn5hiIuo17sQTtfsgPmvtCLl0bT4pfi50Fcv2gcCtmpzDJ7qwdt4mZsAFA2A2JpzOHpFWdksIINE5jqjVvY+yniK7TNxid2VYaaHpXG0GjgH466vltUIKBqM/jb7YhfQHC665jl3JlnUPuLHFG0iCxE4X9kMwRu0XZRJfNlAfs5nvu0SNLPfYg9rIrtikVOtX7lwCjcROYVWJLTx3jF6kBZuIFkUgvchlg5MXiXx8CSXjI9Su2sp228y/S/U5s7ofgCIKRlQVXVhYIvmGIcw7FMAQQ7JLDGtFUxMKsWwHZr5uGMDcNnBqRl0mYe0TF9HXizW9oe5RrPavm4oE/9sSp0twck6pBShqiLY6olLXMINsbu2zf7DGcVQUI2S54PTL3uCH4tpOs0Bqq7AZV0lgYKZQb73Q11OKDFF7oY6HQ2OxAmLYwC+0Cph1jdVpBjWNNowabFw9z9wNIKPv8A9QDrj886WH8vMd4XDQ1GWSw4Yiq8yxN0zZtMpIIqpK9Ho1DtM3BqQ7q6m9/+5hHhKs3mQ4cdkQMQC66kv9Ur1ioGp+8qB2TTjMTWBgbUu675NZzMD2DenhJmy+bV/wAcziCYPKmnmVD028b9mzDi6HEmpBYCjiKtmazcnstPkjMlEB/0tMbpbPvKJjPeYtt8yhI8DoPn8TlkUAtXiN0OAXV4PDflOAjYw3q8+h0BzGRV1QCXgj0oDoIggu+bio2QTDTGDxzDqo1lB2dYW2rKmO5+mL3A0iUnpYSoq5F3YBEr4i0OIiszNHGjaKRjJIBfSNj2ZPvqtVPcNTbA7joL8Rwqd0Bp0GHZj0KSDM3FshKUWwwEANEHwkOQBwzrK9Ae/PmXArUDvP8AQgMsyvG79fFxXiYjSQzUPuwZr0vs2fuEbazMejkO0opksisi7zzagbH3lZcwaW+ggSlbRUHoSy2lzyb/AJX/AAsiwzzr9F0dW4vEuCgPQ0FYcS9IG4xEu7sUWtxZiaCGYrLsJrQaxk+mJeiMVX2Hc66kvLR1Z2iOiQspIVRoy6gcMQtsbIgoxZixARpOIaMbDtHDv/EpBJ1q3zj/ANVOZYpALdG7/wDbuxmPnRSPpTANIthTWoAUon1g1SvZNsSkglrgBYdDk836C63OCedv6h9C3ZY5MXGG9UjNo11atmq6PE+C8ys2o95iD0N+5PwXLgO2DvLNh26g37ra6+gyEq8aA0NVBUM6pvHarjCXGcDgSpmkXZPhiLTeHSA755GdzbqaQI/0PYpAA6HclpYQYBQirKpmuMuCy7qd0j7e6xUTtWxg23C420eqSUIcDc7cvZxFwJQKqGJsSbMmZtHYsN9B7xN5WGOK1TKnre5Sh7/CSqC1xNYZr9D56o0UpeiJ5iylv1Fb3tnqJtNvoa+z+N/xaRrY8f8AaPHpqx1tjVg86QqXFsdUW/WmGgLjuSamjvG6Nm1QzLCRsjSMjLnbPaA+JYTPIihbxDplQ0o/w1XyDPJOrchjDQ5g2fj6gWkbGHT+zfvFlvSJASqhy7QUyZp4GVEYVcLtGqUlGp648hLoEyeD3PMo5zcQRFv1V3IPvhHvO3BHq9oLLlmFdX4qDOWOwAhlYgWsql0O0yCXegTEcEbKUpg0Q5QQ0gIdlUQGqswtRj5Gj8SrgnIOkMm9m7Li9cVV3KVH+LshObKm3Vbk1kiscJsHchsHpPj1dYTSHvCpYDUjKgOajupA6rzUYXVzCIh09U7Ibs1OssKjccMqp6d/QCB6vQivuk8w+KF6IR9k8vEyLo+5rd34lR/6S/2jK/vAVUIirnQKZMaFZiIROIQwFQ5H6MVNw6a7IYrFxVDOnJvGo66z9Qcl+scZquqVVYzf+OgTu+/cjz05P2QSgFT6vRjEzZ7wgmjqRDIx3EsxArdE1yThf4OK4+pm3/G3sm9xzjx4DxAkGwEeTafKfied7B7CMpPUmK6QrRswgWy9HWzRFQNJSjEWTRN8l71iiZggcYzLbEpT0Q5BiMs8PMyRf0jvPwYNNkN2Uto5RYwjTLFYOrDqkp23hC3MV5GKdJQ6wHC/wGm520j6ViVLn2024V5Bk6hFNV4XQjYnS7rokyTqPx+JinIfR6UO0hUY0iBRrhUnP7lVyYKBSl5hKERXMtdYjvL8xBjIblum8SpejCyzcRMd5iFxG0f43LjtkWJqMX0eAOYpLBsw0fO8zO63hhLH0WuFP5nozrAs7uFAX/xqjYJml9z8O884fhGWS95ir2hJO6dUkwqHSkuHgBFTmWrmKfRbCKY9VcN29bukycOHZijDLqX/ADuKddYktZMAt/PZm9q2ZSKo7zJjPJAziJtFrScT8Fyo4JlHTTpKe5TzEA5op5TD+nz+IXz2u4v0kqUTME7Jco6x+ZYprox1dy3eWS5fqMIVkfQZkbNdo0ho5HnaIjSZPS/5jHh6JpvDE637/MjhzoYFfUCV12m4dMCWJHmT8G/pomlxe8NzYcO3Y+GO/V/hDNv8Y/v0UEUAY9YZfNwaDFMLmL6n8Lj/ABbJYcOTmP4mc1utznvCay4PgwqyFTMDO8TIpSRQYyXZ+EY6Q1l5d99zBHUMt3PwunOV3MPpPPoqtKa3GTWO2MHEX8BH+OqQbczWXrHPj8dI7Hc8IK10PRJqDMB4FfeJ9un4hhrEM1Af7wQXTl/b9P4U1cXsip3e1ysnxNGXpbGqbzT/AIB5GGunVM9Mvhf3+PrfJu/qWF1waJNAxDSk/Dv6EXI5JYLdJ7YgfoEP4Q/rg1X2eIyiMyZSomPzmR95pC3msdPsfJjYlrQU9ev4zHYjxjXUCSrJX4WarpKrMwjjEiLhuXehaTp+Erqg1bOz7xEUSkwkMegypUdfzCqzaAHGjkjhlCJhGEwDomKf75iUomfxrVtEOyUVILo/DRDULP3FTMuF0hdMxKhalPJFfs4eT8Kqa3DujFL9Agz+G/5ZWtMn79Hyr2E4lEK9g8/kVvsX/N9E10NzXZY7XAIHcmpPmH1EApxHV9VX+FdhPQhrCHof4bfitBKTIwgBRh+PQSHGCQiYH5P/2Q==' },
  clearSky: { label: "Clear sky", photo: true, src: 'bg/clearSky.png', thumb: 'data:image/jpeg;base64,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' },
  eclipse: { label: "Eclipse", photo: true, src: 'bg/eclipse.png', thumb: 'data:image/jpeg;base64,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' },
  tealFins: { label: "Teal fins", photo: true, src: 'bg/tealFins.png', thumb: 'data:image/jpeg;base64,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' },
  blueCapsules: { label: "Blue capsules", photo: true, src: 'bg/blueCapsules.png', thumb: 'data:image/jpeg;base64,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' },
  limeCapsules: { label: "Lime capsules", photo: true, src: 'bg/limeCapsules.png', thumb: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUEBAQEAwUEBAQGBQUGCA0ICAcHCBALDAkNExAUExIQEhIUFx0ZFBYcFhISGiMaHB4fISEhFBkkJyQgJh0gISD/2wBDAQUGBggHCA8ICA8gFRIVICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICD/wgARCAEsAeADASIAAhEBAxEB/8QAGwAAAQUBAQAAAAAAAAAAAAAAAwABAgQFBgf/xAAaAQACAwEBAAAAAAAAAAAAAAABBAACBQMG/9oADAMBAAIQAxAAAAH0PRyKfi+/SKE9KqhW59OadCxbxOuRLYbhalrUM96nUrF2tzkksQzRxKOljdc2O9JPph6Fmn1HQF4jpdjhouwmoXK5fERS6TPzH4I6OhzzSeg63lO12e71AO+4oU+RWm5lWtLH78/Lo48bZe9mZbdOzXO9Fs8klkwaGTR0MTpUjrSQ6Zlo1fsNYnL7O3xvpxPQmdk3M07NO7FPtibfOXGl6l6rpYDLzT8urNJGQEeNJj6YcvVU3MaVzsCmjLF0JKL2Ci7A1sPosztx6HjLXO7+OOciL48EZAARYwCk7E7fZec7zOvR28/YwdgsouuxJRRCHOIOToxxNVPp8ZXxzOdp5jaTt0DRk1DUx+gzDz2+fet6JTcvRIg0zM1jiV7lCL37tSziuGcbkzaLSSaLUIcDoOecVPq5Gn1NpwrPeMgtIZhRMLUKC9OdrWRbfmnNIjOaNjNaAidoK8LMABWYS5P7t6hawPU2Xry5dCoLSGiKNpPn9rCcUu7nP79ONqQZKNlYbGEYbVMqpwyuFo52jtI78gyTbdoK1qGXpZbS2nZqWMhsrwXO0lBpJtGJiwdrCbWlo5F1nneVR1W7LVWktNVjaWx12NM11a2MBpzltY4mO1hXY7QV42IwChaq5Gvqnzy4fobz03pe01VpLUa0TLGJoY7S+p0HM9Eva1IToNzQ0TNoNJMMg3rj3sy1pob886WWzeQmHcGZez9dPSsUrOa4ZDXO02hEwjQiY+HsYbSoread3KvRqtyvajVYi1Go1hbVRGpdXI6DYXryK/q/OiY7XrXawxFZHepHk9Bg+V9Ei0J4jd96UqS21RobTVGtLGXYod+Wx0XM9Ejr23EkXSsNpCMNjCBcN6406r6mPrSoutToYjilujoWKumhes0LKLlhBVLliNjCxHEyeHrYzKlQtYj/AJgyGq85xZjEzRMlIU7Xt9Pz25otkTr3HmUnV6RabEQd5VM+Y6TB8V6fJkJ8pc7hnz5zaLQSg0LBV5i6nT6Lluiz/UXnA6LxmFGQrCa0IFAvXLcpncULxYJ70QwS9MwWbQQNZz7CjFpAXO5oiYw0QsYTJv5jCtYg7LXm4uV6cgozEgjZgYBEFa+p0fN9y1s4c7WZ6DJsPUlt41lgI1sTBoZGuLne14nze3izidXGjMkqUCx2grxsxlaYrlfpZ93n9bjvab1JJNWGrKGxGu1gevGt0rPq+R7rpy5ip1+fw45UK8bNzNSuur17FE6lbbAVIaIWMNEMbQtCxS7c5X6Gr0zmcr9eIGsRuARsNBUq6VTle53/AAvoGrtCjj4lZ0dHHEkrt3+ScV7yXB9A65u8F6FwNzh3a9/NxGkSV6hidiK7HYCpT08/j1qaOZdq5feu61TMGJhoiYwlaVbrW96B596M5ohRVZnzyIooYpdLJ12WMw1cqvEyG/OkotEiUWa1Y1zQ6dJbGVsvqyebs8RxM1gFjRkDT0afI2dXBV9AhizZy60LcamnC4OgpiuAA3aWNe56tXRp6MzmRVciYsYBMVgK+Zr5nDrm2QWc9wyd+K0YzYiESRIFXtV+gu+l+bemau5B5JpryqM28/5lugwerOpzLmDy4zTPVdRdjGZ2NYmhqVbzNrJ2PV5EpSdzjBpsZCJGIHTvVAM3Up6Sblgr2NnPrtcets4WmKoy6+nUryzBXwY+oTQpX3VHU2uYNNEDiWMAM3VzuHTLt17nktt5TlRYMbESARsNK1gXQWFj0nzr0Xa207Jxjy1jR8x5yHb8Z2rGtiY3o3LJ9sFWgzKG03tQaPcp0q9a2y5reea2fqew8o7ylpqDiZoBMREBrXq4g7tLs/Les52w0N/BsuJ2lpCeAqGraIoxRF2XG+f9FXvAtep8mkRXg2KxAolaVBn6lFXtjX6t7wPpHlOXRUUTxsAIqlQCtDBf0Dgu40NoqE7DHnsTLB86HruW6nrrbzM+45Qo7rZY52e+uNcu+VOXmGYXJxerm7Wr5aDmfWTA1lSVmssa1gX61Dm9vxXZeT9YXN0Ex2wQ9IuyPNF6BQZ+izcH58N23E8eJ7Qb3qvJCc6ua7WWIrNZY1qUNfNT74ehS0PD7U5PJpOEStaomIxqMZ4i0Ov5PpFN+wgxHflUVX82LpMHd47Oy8FsNzUERJQUk1BSTDMXE8xu4+/p4cJGfU4gVhGVlYaCvV0q1Zg9Zy/SeZ2joa6skQ1JNQUk0NxJcj1XL81rl8N302ENHe166sNBXayxFTK3cda+BerXPO9ZyeWnnRiRrAcStKjYirYO9ibnnPRh5uVc5miiLWUbXzdLM3tRQZhyagjJqCEk41JMbj5nJ6DD6DWz05H0ajRHMCitAKvdr1nOb2JseebMhuO82gpJoaEIhvJLnN7Dsvs3AXfQpwRXtYKM0gmM0FfG3sXhMC2Gwtnzk8trKgxWIExEajeUq3CYcfN7eUivmKXVNetRldq2/OemvKCR0ZKKgkoKSTwQkhuOtq/QYPQbq8nd3wykjIKSkgCyCs5zRoW/PXOoMv0I0FJNQUk1BVj5Gnntct25Wueh5pSVjFSUkGmpBYm7iLzEOKyzgSm89vLGxWkExmNRTlKt6sSR8xs505y4JWWOvWIMeEvJeqsuN/MaslBhJqDSEaCAmN4Ws+/gdB6jlN078SSMTOoGAcNDzphS8yTqCz7TQ1DNoKsIhoRVjC0+e9brWvTVdJ7lk6kZnQkMPdw1pj2h2nsCU5z1kQo7SAawxAHK1bZ6dYrlWU3byrqMtLqBnl5H0aeM/C6kU7QM0kYydCRGUfUz6Dn973axnZ3i6ZSOmUiAavSYMZj8d0O0mxbspNIzSRkU7yBUTbFNm1Su+y4yeL3LpkYkmBjhbmCrWrbBaYyzyeemvBisCNisQKJRCZrHEhAun3MDVgqKey+0LQ8l6TnDGqeUYKydcMnaRM8DGs1eg0zjaJcT0q/RSpWdWpVFWklGIj5hs5aWs7pKnnGsxBL54SZ1UMnaRmQbl9aV3fOPr4tj0SmsgkbM1FGSjENS+U2rm2y63QczdPXJm3d7MOoI3k0RkTpJlb3aW/VwNjnlBex8ZY2bq8Z7ROz8mGztJuU5yPSAzZhtrz4TDubMnZCaT8QTK0wVvC68qJGh2o9XQtVtlazpbqkkDWyd9KnmZb9bOGTHYsyYmtaWgUkmwsrVUGDa06rPODNO4qNqk52EZn4dGhNCYNTqYNp4EtQbamaLctU6ZOunz9BJKt6eB1bdF//EAC0QAAEEAQEHBAEFAQEAAAAAAAABAgMRBBIFECAhMDEzEyIyNDUUIyRCQ0FE/9oACAEBAAEFAo8uN/C5zWJJnNQXJyXGrKPVymjc2RCPIjl4ZJ44iTaLlFycxx6mYJl5rCPaSDJGSJwS58ERJtd4u0slRNpZJHtaQhz4ZTum9z2sSXakbRc7OeepnqJkZ7CPaciEWTDNwvlZGOzVU9bJcasgSfIaMzRr2vTgkzI2EuM1wyWTGc1yPaTzthavqTuZCiGhDSaB0aKPh0mPlc92Tl6RsLpFZAiHpoaEFjQfjtUqXGdjZTchhJI2JmVtB8zuamk0mk0nNDGzpIVilZMwyclmNG502Y+LFa0SJENCHpoOgao/GVq4uaurdkZWgbG6RWxIhoNBoHRIpT4Vx8hJkHvbGx80uS6LFRN0sSPbjqsMqrpbp9eRraEThVCaLliS648qTRHHEg1vE9tj2rjyxSJLFtCf15dNbqK4EbZhzJBI9yMjr9VPHGiJXCqE0CK3Bn9SPKm9KKKKxrSuF7SRPQfE/wBSPJf608USNTcple1+ZJ/FgSmpxydsV2jNynaslnbiUyEtmFkaMJ17qKKKK3sUyshV2bjtpqcb+aQP9HaGU71M2NKROJSdtswptOLipqcnBmJ7cjmyPsnG4vTmu55be2+yy90vxbya75IhRRRRRRQxPdKvsi7JwWWWKS8sm7z29CTtHyTD+CcGX8JRnbjUl+1/6EUsssssssf2/uqe9EKK3UUUUNT3P8rO1lllllliqT+Zv3W7rL4Xdv8AuJ8EUvfk/CT5t6Ck/m/3RSyyyyzUahVP9q9yIUUUVuooROb/ALLVLLLLLNRqFcTr+4xf5jeg7spjL7dRq3z/ABd5m9BTJ+V/vIpqNRqNRqNRqNR/6NJRW6iiiihEH/aRxqNRqNRqNRqFcTL74/ttXgvde53Zy+6F3LUayyyXsvmb0FMnuq/uo41Go1Go1Go1Gob9iiiiiiiiihEJPs6jUajUWajUahXEq++Nf5bd1l773OXk/wCcbjUaiyyRRfM3gsvepk91X9zUaizUaizUWWR/ZrlRRRRRRRQjSX7Flmo1Go1Go1CuHfNn2mqWWXuvdY5R6/uMUsssseo7ytUsssssssVTJXm5f3LLLLLLLLEIvOnx6H/J/PZZZZZZZYqn92L/ACWqWWWWWWWOU+U6b7LHKL5GqWWWWWWWKpkfJ/zTo4qasti9BB68sxNOR0FP7MX+S1eVlllllljl5Yvuz5IlY/dZY5Rfk1RFLLLLLLFUm+bvInRwfuzRqNdqTiukiYqu2h9zircqH/U+wxSyyyyyyx7uWDz2hJF6iOjVFVpZY5dzVEUssssssVSXyL5EQoooooooU2dzzKJcbUq+pGus1oa0NaDdT1Zj0UbT5ZgiFFFFFFCoL3/3YpZZZZZZY9eWzue0RzWvH4qllirzXsiiKWWWWWWWPX9z/REKKKKKKFQehsv7lFColPjxlFhwxIsMYzFERKoo2t9toiFFFFFFCoO7u8zFLLLLLLLHry2X+R32WXzX4Ioillllllli+VvlQooooooVB6Gy/uGRtBrV/USq5ZFNSmpT1FQTJla7H2i127a33GIIhRW6iihUJO7/ADNLLLLL3WO7bJ/JFFFln/XeMQviU/1j8reOiQ2Z9zPzFc9rTSUUUUUUbOzdL9q/ajQRCuCtykvd/mb0HGyfyW+9yLzXw/8AU41Gp+7F806EnbEk9F7EEQoooooVBUF5Lly+uRCcakvd/mb0HGyfyXFp/jL36ETbmh+TehJ2b2YgiFGk0mkVorRUHIL44xONSXu7zN6DkNlfkuFCNt4cic+NDEj1TwoN6EnaNmpIxEEQoo0itHIKgqErNMcYnGpIL5kQrdRRRRQ5DZn5Liw268TJhVHKnFQ1hiQenDCgnQenLA+46H0JEE4FHCoRwLLLtH7caCcakiH+zUK3Vvoochs78jxbP8E0KSpNiq1XRKhpU0qaVEjUZCqmPh0P+ECexOCt1FD05Yf5B8bZWPjdGqKWWWKopHC6RYomxN2h+RYgnGpIh/qnBW6tyoYP5Gyyyit2z/AKiOH4rHC4R+iUTCG4bUGxMZuf8cbxohRRRRRRQ9OWF+QQWlR+KiiwztKlQqVRIJ3DMVEEpENo/kWdkQooooooVCUTyp0FQxOWfZZe6ijB8HRd2xfgiFFFFFFFEicsP7ydLaH34k5UUUUUUUUTJyb5E6CoY/LMsS1HSRx76MLw9Fxip7UQoooooookTli/dTpZ33Yk5IhRRRRRRRkJyRPenRj5ZTU1LPOjGvkVy1uoxPH0XGJ8UQoooooookTlB91Oipl/ciTkiFFFFFFFGSnJE96dFv2Hu9OGRyuWt9GN4+ipifFEKK3UUUUSJyi+4nRUyfuRJyooooooooyk9te9OhQ37GS7dXBj/DoqYnZOg/s37adFSb7cXboZfx/unRXlNP3K4Ifh0VMXsnQf2T7SdFST7UXbjUy/ivzTov8ALN3oregz49H/ALiidB/b/wBDeio77EfbjUy/ivzQordRRRRRJ5JSit1CCfHo/wBsUToP7f7t6Ki+aPt0Mv4u+bUKKKKKKK3SeSQooord/TgsssvcnzxROg/svmbx2WOP9Y+3QzPi5Pc1CiiiiiiiiTyO30UO7f5J0U8mN3ToP7f7N6Lj+8fbjUy+zvkwoooooooUd5Xb63SdnJWOnboM5zR+2ZvQkX2sTVI3ouHpSRLy41Mjm+TlMzoOGJrldwKc5JJY7havQUxWW7Ib6eRG604lMiSm4kdROb6cnQa31JMiPVDA8ReN7qSJPVycxlLE4ReOR/LFjqOZul+5XIOksx4PTQnhpUdxKoxjpXtajGyMSRiK6B7JEVL4LJJUajGLkvJovUbzat8Nl2sEXptJolifFMiiOL32OeiD3ulfHGkbHNR7ZI3wPZII4sssVw+QhiWZxNH6jVtq2NimlIcdkXBJjIo5HsNZrNZaqMxnuGtaxN0kbZGugmhG5NCZDT12i5DRZ3PVmM5y1SbpIWyDoZIzWazWaxsUkhHC2PgkxT1JI1bkIes09dB2QJFNKMjbGm5zWvSTEc01uYqTHrILMXJIseIdt8sDJUkx5o+gsMTj9LCJjxII1E43MY8XDgP0cQmNC0RETjdGxx+mhP00Q2NjePuLjwuP0kQmLCg1jW8atRwuNCp+khEx4micuP8A/8QAKREAAQMDAwMFAAMBAAAAAAAAAAECEQMEEhATICExMgUiM0FRI0JxYf/aAAgBAwEBPwFWxp37CUv02kFpqmraTlNhBaP4KkdF0qXSN6NFuqi/Yl09Psp3SO6O0/4glFfs2EFpKnbVGKptILS/Dt30RFXRehTSE4VeiyUUydPCq2ULipDBdUUt60t6lBsJPCskdSn7ncKjZQTrGtTuN7cLjsWvjwd2LrSSSS2GduFz4Fv9kEaKM8iCCp3E4XHgW7oaZmZmK8vO0mRkZGRZ9hHm4bhmXD/YWye3SNFE6PMyCr5IN4XHgo2rib5vm+bxc9aUiuMzMRxafHJvG8bxvlStKQWvhwUqOhxu6VvJBvbhc+ClR0KZqZqZqI4qNyoD066tTqW7VbRHOM1M1M1GulS0X2EkkiqVUmV0kqr7hrzMzMyu/wBpVT3EatKKTTLqyXu0Wk5BKblLWxcqy4qojacIO1gYnUt6mLTeN43haxTWUUfR/DeM5U3YN43jeHVJKnfWdKHgPuGMWFH3NNf6jbimn9Rlwx/RCv8AGKvBnczxN03jdN4t1lmm8UHZSOd1MjIzKay4qO9xkZGRkVLjboIid1NwzMzcgp3G5RVF+jIyMjIY73FTja/HrZJMlVIXhbNl6FZ3uMzMzMy5RcGKIpJkK4tGrtvcZmZmZlF/vQenCC2+PSC06dSvRz9zRWKhCjaTnFGlt/6XPkSSSJ1KdFKtsjVK1u6mvXSCjbOqL0HUUo26tQXuSSSW3WqhU4IW3x6IWvbRYXuhgz8O3YQuGSptm2bYlOC0+Fo5jXJDh3p9JRvp9JBrGsSGl18LhWSbZtm2W7IqIVlgkkkRS3+MVUTuIpa9uKFRkm2bZtG2WvwpxuvhUSmbZtm0U6cPQulhxmZmY1xTqJToyo+q569RHFl4rxQVpgYGBgW/x8bn4lEYYGBgIzqX6w9TIkkY7qVXe1qEiPPT1lq8UIIIMTEo+HGsn8aiNMSDExPUflUgggYnUr9m/wCGQh6Z4LxQ+uLPHjU8BON82aqmBtm2NYXiw1pkYHpyQi8UJJ1kZ48angoikkkiqXSfyKYmJiYl+1dpriRGysIW9LaZ15PSFnh36IIkJHFUlIIjovBrZWS8or5oIpJJSYtR0IVqCVKeBWoOpuhSlbspdtYI4LT/AAwcJTX7ERE1gjVURTb/AAwURn7rUtGP6p0FsXfo2wT+yjGNYkN0q27Kvkf/xAAsEQACAgIBAgUEAwADAQAAAAAAAQIDERIEEyEFECIxQRQgIzIzUWEVQnGB/9oACAECAQE/Aa+W/aYu5fyo1diznzkfWTKfEX7SK7FYsonNQWWXc/4R9XNkOdJe5TyY2DaSyyV8n+vYbz7mcexHkSX7dxNNZRdyFWWc5v2PqplXPfsyuxTWUWWRrWWXeIv2iPlWMr59kTj8uNvY9i3l/EBopu1gy+e0hIwNHBuwznXfAmbGxx7NZFljkkjP2VT0i0cizLwKRsZOFdh4OfdmWCK8mVT0kWXbVIRsL9WSfqNjY2OK/UcvvIwYMEV3P6FWdM6Z0ySwifuYMGpxl6jlfsKRubC9yUsV5OqKZHvEl7+eDj/schZkamhoaHHjtNCpOgdA6JylqxxNDQ0KI+o5S7mDBgSLF+I0Fko7wJIwYMFC9RZHLNDQ0NDgQzbgjQfTn04+OeJQxPA4GhoaFccHIRgwYEhr0YNDBQvQySMGDBQvUNGDHkkcGaheskO685HiU1K7CGjBgwJHIj7GDUwRiOWHr5alK9BKJqampUu4/b7EyMM9zi87Va2Eb4sd0V8nK5/bFZOLzlkn5Y8ky5dkampqRiW15lkblD9hRK16SUTU1NSCNcirNDQ07nHjlFlyXaCybWfHY3s+e5XcvaSwciPY0NDQ0NcE12RqampGIq9jomoliKJIwYMCKq8xFUdI6RKkoi5JxPpz6c+nPpyxOKUBVHSOkdIsqwiXsvsiULKNfK2WIJmc/ZJ9uxxas1o6J0ToEqOxwkt5ROkjpI6KOicxJSiiNPY6B0ToHIpxWyXsYMGGI436+WSlKctJFkJcaWk//jFJMyOxI4tDn+aft8Hh6zUjQ0NCUexXJxuk4/2U3xsXbzvvjWu5bmVkZS/shDsaGhocyOKWJZNTU1NSmWEbmpx/5USjGa1kson4XU/0bR/xX92FXh9Fff3f+lr9LPDn+JGxsbEpdhfzTP8ARX2r5Hfa/k+ckv5Yf+kH2NjY2OY80yKY5R0zpnTHWTs0eBWt+w4EO1qNjY2Ni2XpZwJfjRsbGw5Eni+ZsbGxsJ5ugKRsbGxyZfjZwq9oCpOidEdJOh3crX4XuWz/AOsPYdRbHWxG5ubm5ZP0s4T/ABo2NjYci54vkbm5ublLzdEUjY2NjkS/GzwyGakdM6Z0yVfYlHXqP/RVjpPEI6SRubm5uSn2OI/QZMmRs5UsXs3Nzc6hxJZuQmZMmS9+hnhK/Avsl7Elnf8A9I1Gp40sNHVOqdY6yFZk4v6/YznSxczqnVOqdU4Es2oX2X/qzwx4oRsbGw5FMdpTX+ioMnjj7Ib+yv3OMvSYMGBnib/J9vhn8ojBgwX/AKM4D/EjJkyNnAad1iNCc1FZZyp/USf9F1LhL7OJRl7Mot17MUs+WS61RRyqupHPySi15pZOLU61n5KblJGTI2cm3PpRwr9HpIz58i5VRKLnVZuU8iNkcotvnb+z8p1xmsMnwf6YuG8lfCjH9hJLsvKN0on1hLlN+w233flbxoWE+E18kOE38lXGhX5e3sR5Mo+59YTvlLzq5dlfb3F4kvlEvEZP9USnKbzLyrtnU8xZ/8QAMxAAAQIDBQYEBgMBAQAAAAAAAQACETBxAxIgITEQIjJRYYFAQXKCBBMjM0KRUmKxocH/2gAIAQEABj8Cgd04YuMFCzbFZZLjK4l9RkVunPlh3ndlCyYtYL7hWe8oWrLqix0cOt4rcaAuJca3wCv4lZYIuMAoWTb5W6Lq+6VxRX1rP9Lcdnyw7xX02rVcZWsV9RsFFpjhgN47Lr82K8NNnXkouOKLV8u1157bllrzUXrTBor1mVydy2F7zAKDMmrPFB2bVfYctkTmfIKLzlyWmDRXmZFfKt/3tuMzcouxXmFQ0dsvOOSg3Jiz2QXyickSUbSMi9orpOYUAYEqMgWrDBB481ciQ1sjNAA7p1CL/IIvc8mReVw6tXUq9IFoEHDzVyO6OWFrwmw/JCTd8irvKSV8QD+Giz1MqxAOb0JLeTslc8mySrUfxRecVgJTD1TqyviW84f7LsG1lMPVWtZXxA6IYrEdJTKp1ZVsOg/2XZDof9lMqrWsq3ohis6SmHqnVlWlJbKSm1VpWVa0QxN9MptUaynUlikptVaeqVaUx+2UKo1ldpfaUKp9ZT6Y+0oVRlCks0lBOrKfTH2lCqMoUlmkoJ1ZTx0x9pTaoygP6lXTqJMBqVD+glBOrKh0KIxdpTaoyhQr5jBn5yfmO7L2iWayuxXVQOHtKbVGsoUOy9Zm65QtGwwwY2Ki8xOz2iWZXY7N79rLMYO0ptUayhQ7c1vQ7LV/7Wr/ANrdh3WW32iWZQocfaU2qNZQpsu2O8eai4xwxa6Cu226eez2yzKFDj7Sm1TqyhQo/DWeg4j/AOSR8NanI8JXaUEZTaHGKSm1Tqyn2v8AFpgucqztfMtzrLMptDjEpqMo1EsDrLMptDjbKEt/QRl2fXelmU2hx3ZRedTLAPIo2fl+NJIs+ep5K6NA0SzKbQyOq0xaIOfsEpvpKgVnjyUB3K9olmU3vj77Mxt02ZrIbRK9p2QKiwwXDGi+25fbcuGFVvmKgNg9Msymd/GdjLb6ZZlN77MlvGJ6YO/hexlt9Msym7LjMPfwvYy2+mWZTF1xd/C9pbaSzKs1DF38KaS208LZ4+/hTSW2nhWV8YaS208KyuMVlCWaS208KyuNsoS3emWynhW42ShLd6ZbKeFGOzlNTm9ZVoeTZdkekoDqnDrKd0GIMCgPKUXnyV/ydKLnfmiJICy/GVe8mq+JRefywwCvO4jsvt0kQCuhFpVx8i877Y/7sy4lA44BRPEdnzGcP+SPl2auhXSuki87h2dVA7NIDqo6u54IsyK3hgyCi/IKDRtuuCizfaoOyWq1WqgxpKvWx9qgNvXmtIjDpALmeeC9ZGHRQtGkbNdmS3txqg0bYOEVGyz6KDhDBBrSVetT2UBtzyPNaXh0kZsC0XCshDHvNBWhFCvy/a4I1UAIY82hcK4Vk0Y81wfpef7Wke63WgY8xFcC0K4Flj//xAAnEAADAAECBQUBAQEBAAAAAAAAAREhEDEgQVFhcTCBkaGx8MHx4f/aAAgBAQABPyH7BxOqrgiSnc3QerHfJ7IsS56/JjUJ1WBVs9ThX87o3G3yHk5nTsRyDTYndD7TTdUQMXtwNpKtxFxewH20oHm8ReWE2klIyb8gmqNVwS/6zHDe6nIc4l7I3DQf6+M5j64C35TfhX2b6Dye6x8zXjTNz9wyTykSjTgbSVeEO/hhJUoxNp+QiNraUby+wa7TocmErkT0GnQTbDWu00OaYOTVU83OKWbujEjkdoZ5C0ZeTodKO+iFBHR3TSHesIwRoVMMWmdpiDQ31puDfcKSLlCRDlR2h9AU5FEtHQhYHy1o+SdCh26csEvQga9BZsOqEVjDutGCZDMbpCOpWNDEyHmltqL2ElS3DvsxabaEJo0VLyyXQ3dc8b3IBjnfkQkJcDQlNhzGHmEB4hVXYSX6Z96JakIMU2UQ0A8LBoNinO8Y6CkkhRwraHKpNoUHN48iN6YEbm22+pBbC4DRVGRCa6CSSJesS/QvwSmmwrGGmMk2ZIbQuFmTo34L53gLFQilKUurjX6tb7jmNcjEqLReoaNj5FlE4mB+2nMSlKUo2bUZkZqN4+igLsKBurg/nhi41e2hZ9mEw4zZtehD06ClLwBsyYdptk/ITBGMWg9Bhh6Axv8AJv8AZiowmUuow+Bp3SZAbUJlKUpRsSvo4pbClGJWM3pBMTKUpSm0wYKbF6A5q4vffgKDFqTUepPagPEFx38A2XtGDsE9SlKXSWAtCwaKUyY2fQvgRSlKUo2DECix+h8xn2r+oW9xAQehI5dl/wBMIuP5gM72lvPGwJlKUpSj5D5/rcgS0KUesPeyg+BPSlKUo+B8wZWH0ADwF8n+9CCE4gZT4P8AvQXGAwF/AH+cYBMpdF0UYfAP0kqFwS9D4+H+j4EylKUpRsD/AAj5AYND4Aeqar3LxQvRAXD+eYgguEjGAr4R8jGwhPUpdF0Df06kELXMUQ/1/wCj4Eyl1KUbA4vmhYcKPgv7I2vQAI4DEG8RWoeg9A98o/yjAhai6KMYD+p1MAtcxkGz8TELiAYwaW+QYvQAGMu27MkIQhCEIJCUc3HW/s3aFwkeht8h88MQuIBjAR9wsxEy6GMw30aC4wGAagb5mNwvVCm2zT9D0n0j0EGrshCe3/0HvouBj0L7CHkaZcQL0aatn+WgmTUxmOZ2egAGMA98A+4xMEIQhBohsZjLbxNnUTRaUpSiGlmRBOn/AEwYuYkJEIQYa0Jj5HgsKFw/ZekNEFxW3Zj0iNDEMs5R9ez0hTGvgGfkGAXDlljDWp7NDkzNLu5E+DvHcF1xrt3Fi7a5LRvf4yLL0Fw9ekSJ5G55TCLh+y9KeP8AWCCSJkbjyEMs1HNGbjDss08Q384xcQHoMDE1owUzubcBTZQqy4K4UMVM7ai4/wAbi3TXGRrgNPOYRcUr0rP+rBCCqeNL1gycYBhh6DLzhccQHoMQnyCYoxTRvyrwWnWfUb5j6x3hc8IDjroO1NntIpUJh4aWIWhOAYDBfJ9sfAtB6ijDjL+TBNRlhPQE8jaKUpRsYWQJfMEwJEIQhBhMaQYPyF82MOhllllhh/IzdyfQV/HwEhCaIIJ8wvzm0XCxm0/odCEJougXJoMUpS6PRYC13cLgSIQhCDQuR1h9w5fZz26eW+r1jLLL1jvFhrZjlfhL2MMTApCEIQgmBMPIvziYEQhCEGhcC/0cuJboVP7CwLienugT5GbBIhNIQaFyKl11CWky+CllL7BhcIQmsJqTDyfdEwJEIQg0NGIT+TlwQgmSu8oi4uNBmJhZMnuJgSJpNINCZDo8v6olS4Y3wh9lCk/Z4FwtUIQhBBcryLfLpIThBjELP5McEIJCqBiwMT0vAqY58iM4rBiouBIhCEITSItwTouuB0Trbrqlo9CFBDk5l0AqhciIgkIQhCEIIZBr5TBomhomhjAJP7MFKUhCDY+Xo0yBhsPpaHaGOQ0C3+Gbi7aWgkQmicBNp0Yc4a2fQnVxya20FpPQZEAvubjW/cH2df2ZjEIQhCEE0J8wuBIg1omhoxCzw/jiBDY8hMXSxsWDp50j7lGSG0NKNkJdAXGHzTmg+BIhNPkx9W/R7DzCL3D3HxC2HxDjMe4zdfRCRCS7DY8b2/rFw9EAEiPsC4EiEIQhDALR2/HAJoYxTyxPgpSlKPmJgYxcd/PFgnwUpSlKUo2LWdn6zBFxr3pifMKJEIQhCGASvt+NFESs+IQQgxh7gmUpSlKUo2DFMfof88SGfBSlKUpSjYl8D9Zj+g/swPzQokQhCEINC0+fwfNYXN9DYx17lA3omjH3hMpSlKUpTYLiYvQAZYsYnwUpSlKUowl8T9MP0AV6b8kLgSIQhCEILPe/BMlu3GmvRCCGPuCZSlKUpSji4GLUnCGSLH8xsFKUpSlKMZeD+mCLjAPVEokQhCEJoSO8/mkazoghLBh7wmUpSlKUo4mAuCEIQhCC5izzR8FKUpSlKMZ+KJiJEIQhCDQgazFEiEIQhBIyXfTghBISwYe4J4KUpSlKUbKFC4IQhCEIJmJPJHwUpSlKUo2DNhTESIQhCEExppmKJEIQhCCQgl0EIJCYMV8sTwUpSlKUo3j5FwbeOCZk+eNgpSlKUpR8C0a4i9FKVFoThBaCzYghBBMGPmCeClKUpSlL8xtNvobo/vjYKUpSlKUcU+yLjemmBgFxgJpSC4AkRt5mJ4KUvCFG+fTt9DcPtB8FKUpS6jYH/HubIuN6OIYhcYBj4rMycAkL+xmz0X+cxZdzb6G6P7Rs4ZrNDWX+5NkXoNpCbBMC4wCYFvY4SDQtZ630Z7Cxdxe0ONj0IMOXcz0rj3HP/ZRRcbYMb5he0DaLjaIuO6LnWGA+pLET9uCGH6DxEVY2DEL/AOwtInxMIeMSM5ew5qJ1cbcQxKbDzmjDC3E2IYxtHX9xiVYeGYTFxNkGJBz+Rrk9Vhz77Z/yW0Y5PcumleFKOQPm+gsbKOb3z6Hw1fU3UKylKNUZQzPZMGyiF02NhODjQkfCw23hs90TtpLGe6CFZEPRSjCDLIArfPoK/vPqxxThmYrtYtrcQ+AIQlLcTMS/ZIotjZduxZTGhBzhuoPtE4HNuxyG8aJSBoXxzfY+IbmYzFrkyX4MK+DdF0G3ca0RYVmexspdH+iRCIlyWqvOOgZrykYbkEDrZD75DM+vK1aqjVRnyvVsIoDfPSPqiXjN9hzfebmL7q+b1eZA+bo+QqhbuI6ncECARnVHYJJEiJa+2ihn13vGaTw1T8wHc/Js9+RHj8ONZ86hjKKKu4f7woliTouPct7Dd0e4k9XubFuNpJETXceZRfDRshfkPowXGqi/JHT3hn/cNqR+ciJIiS7cf//aAAwDAQACAAMAAAAQsCOvTOd2+96Huyy8KDLKX/8AP3kmNdDmumzeEb9OC0d412h5ZfmKZVRuRb8HUrDNyUatNFJBAwt4WVbUiqlEK137oxVUn5YbxSNyf+GgRuIhONSD34VA6AlGA86CN9pqlkEyw+R1wPOJm7qLsdjz0fdcGq3WVEq7BZqo3RkFc+WkXLCkh8M5oQ6gUUWwXdLtSqx/Bj2aADq4ZeanbekSgugX/IehdKc+XuO7ATCXceggxelE9DcoGt2aPl0dEYpWMtiY8Fi+nl0V7u7kzwE2O779znDKia+FYBxuFoorUObQr5OHE+XmsmEypoV9Gxr5dYW9x46OKhK2dQt+9AuHMjSbnSUVZQ1tDLtywSTBUoRdo6dcb5gJUJzisOqZ2JwTVc3EXWQchx8AruDFirRmimrmG0mtgrZFsujutwHxIaYYCXw6CDBXQV0GV7+YG6FshhrExaZpEckshmSuKzGghMW8204ih1bTNapChUQvw9DimvVxkODu6xZL02F0LIKxnv3xkG+9RS9eF045eDHj3jC8xLBBHNqdy/8A1/2/Of7+retb18TKwi+TPogGf//EACQRAAMAAgEEAgMBAQAAAAAAAAABERAhMSBBYXFRsYGRofDB/9oACAEDAQE/EGYJNoGPkeY3C2UbhsXpC7rY1cxjdzHehjzUDodqHhVvkY5z/R5Gb5rhuG/ehd5nyBptMOEFxB7a+DnC5Wad9Fp+FpEIJHvxsF3GrpCDk6UV2G1csaIJF6+YtG+w8LANq+RaURBPp9iCEIJzF5eejcJFP9yy4PBtf93RqnRzMSpvLyQXQmq9/eLCai6IQgmwqBBJIuDbp8jxsopa8oSkJCCRTZHM8smEF0OggY0BNEIQUoIe57j8hu+435RN4MXZC9yHAvM9z2wTYJEILorMoYwPoUpRie1ZhA5sYyfIxMmQaHMVL+RyeQYPSsaSMEQfD8sbaGpRBcJJJFN0WYQSIchUHxSprqHMaGESFBcR2AI3ZCDElNASSSJgq7u2V2Yg6mLg6DDDnGy4JnGUhX4GO0fse1IvSHVI/JyGwpSnAaJjRY/I3PkpRR6DELG42HqRuDDwItdeT9G2DC+Ye+7j9HLB4LohB0dKx04SipUngY1DGxsYBqfIxzGu1j+xq5LGyGlI4n/TlkYorziaGiYJrhbCukEIDqNFuw4iQhN8v4LHeDYYtj8OhPoRobMX0hy2TY7TYMNxn7GDY2NjUTTHITb0JtOoTjnhprRIcuixnkCf2JIqHNVQ9rrJAixmNcGG5d+SxoZZZ3i6C2tDcc78dPIqvRnqJE+8zCfx+zXiyxYeS4hhhi7Enm7FwxsGvSckVIyvUWKvL++lKj19mtdHkrIrBlnRHLt5RjYfiWJnmjj0Z6CRfb+8QhCyPX2auhcjgCYbDcfA8MwjuBCEIJtCEIREQsVeWQhCC1l6+xNEIRDSmJLMiyl8DK2ILxi55IUawpRjj/PQhP4GroHYEOgkJGokTJl5KJWxkhcnyNDytbPDH0RuCoB5SEMfuJn6DxBDGv2fLg0Qv8fc8d8DkgX1d/L6FiixLpiO6DV8DHIWxY55NuDXk44wljG3dhTywl2RyPuQJvSijt/RFUWFcTfyf//EACYRAQACAQIEBwEBAAAAAAAAAAEAESEQMUFRYXEggZGhscHw0eH/2gAIAQIBAT8QMg+cQLNobTLFMMBbuBTJr98LfwxVcfg2uMRJQR3gc+P+QNxfOG4k84zWDnx/2GksYEhvE+KBN1BPy6ObDxq4ItdsRy4mVYYoLdol+5Dd5S+W3xHxbwSMVZIxka0QeMrEsWV7+r9fu0UzMtl4i23U77R+mgSsSys5IrjYxB3ZRARhqODi7xG8bRfjrMxgImNpVN6Y6ZNQYKoOUpIaDNmMNpl4SRRLuaYwpl8pQqB5y2OyHKVKhBozKaSCCjKb0i1tBctDXhFQ6MvdQim0we0dAjNESftou4gx2r+xM2gkjFmYhBBodnB8stNFJilOOI6DBBF65mO2kgnPLRDJNX64TPpJJoEsBlICAQLiBxFRAJoSgZgvgEMYiUgIQT2EZNHJCsciVcIpX7hqCCK7x0Jd7QGZNJkDciFh68GB2MPtgFZ32JeZ1mSUstMkulqdIySTnlaORNhY56NPn+nUEEVrF10iWSloSLLjuDt/sRbXkxOa82Y+u6G3+QgpN9w0GW5ZZ2owQRmlhZ2wgO6+mZNBBFAZTPgVDMFO3H+R6Y9Eeidkcm14/ks1GFVilcGDEXDR6/RKwYoHBP59zBehCOI3MFHSGn2TKal5b3oMmCCEfe/qXjENHslg6R4EGy+gkcze7/RCtHDwiPnOHHyE/vM+psDKc4XvMcUc9Tz7HDm9IL+kpKQEMc3Nj1FGJf1nlxmI1LKs+7Fvo7ORn8waykrAw09Gb2GvZJj9tKxhVBmJODmN32Vs98+8Ocrsf1jIx52Xtt7SntSnwBuh0fX6mLo08zeH0X7n8SG0k7H9WAZcvN3/AHaOx/MSkGg0KR0Zl4KEEYJYwTeyYIJDwB6FKJGvxzzEfHh+kdfqVng9p9GUDodmjFHt6K16484Q0UJhl16w8AWB0lcDUYJ6a+PAGPV/xMHgHoMvkDASuiIDug8g/wBljcwS99frw7Y5USGkzhnlE+Nd0vUfx4e+jQMsolEAlIx/7gnQiYDesQO8rzlOceZCxIEMNGXqWDoSnOV5xPOV5y1d/ibYaMtKo+AYp+ObEq4Rm6jhEXMuXLjdsCsNQcRL1Lly5cbW4cQ0GCCdJQGm8vMEUPM+ICK3oISHdg/sbCahccRwS5IhZLiIr5xauyI06u6Jc+6dQQOgSAfWgWmHaASzV6rl2J1d3hZIvwuXDSpMLeSKWRi1cIooiTr8KbkCwitlumQcMR2RHZMhu6Cq1AOKFuEwRiESYA06wUS6qlwrZUwhfE//xAAoEAACAgAGAQQDAQEBAAAAAAAAAREhEDFBUWFxsSCBkfChwdHx4TD/2gAIAQEAAT8QfqfYy/IhDE08mvQ+LPVsxg2crQ+BumnaQDbl/OXKX2sP1qgiQnL2FfozH5qjyBiTS0tDOnGyCXBvuLTdHSYy+40/him9dWy7WMjGshS23CQvQ6tHhfJpYk4l/kbGl9ULbbWzZrsA2of4Ld7dXyLijLTTlP0MK+1YF4fUqD3JckLuy2THmgtFkS13quC3Bup/69LijsbbHzq2DSYu1BIc/kGmRWiSJg9of8zd8EZrtehgYkW23SGR7Tpl+Ri2W0TthxLCzasprCkK3/ZjHOctCEqzCykFENiGhNWZlDKBvei/XvBjthydOia1abE6oLogU5BJl+BypJEw93paK1H+2WCI6Ob1ey5H7EuGs+XuWQbe4jVEWhJoNBZTk1sMCtcN2XQk/nFq2zwfGpKl2274HR/uikkTUjYuUL8ChyDqyjgkXwZyAJ0Enei/XhiaalZYPW2SmgkzLWJ1UVWQpyHVkHihS0aJ5lHPcvKwWIVz1b2XI9XqEmve4gbwbENC4FrPYaPfomXQ/pJpiQEmsh9CyklCUshYDSwVI5RLMdhPMP0t9zXI1RjDTNLgaKbW5bCFCQhaCWDzEPQb00gat5ESVHI6RpDh0nqPZARrOXfgSwVu0zhFwwO2QwhB4DNjmcbit1ysxgqzKaew20W2IXhCGFCkgULBjSasck0PCz2gtnvZgwMEe9i6ENMWXqFqUBC0IIGhbWQh9E3XUsN/TSJ1uRYrcFu33IUySozaFpkMSWJ0NHLQk9Jqew5Q3SFUSILBjFzJaLA5zvkQLWgoFxmhRCxDDDSIQaWTH2WyvhHyMyTDEr1bzHojjFTBZYh0FIklKrDZnuInw0NC91CZBBSRL08Vt0JCbTqAbyRzM0RHIpCSqBIWFDYxiJpoUyTQx2tJPLReS8huckSrYTJHsIbuMnJKWlMiVkZBMkbJGygWSkq4Ek6MOkgihEYfIYpIK8DfIokU2wKlHCZDgHgeA4B1UMUlIFsU9mUlOHuPkMUZi26MojVnuN3blzRUlwLAZajw0W4HaTVHHuLXQMoCwGrBT8BP8lU6KsB4c5GGHlheoF3vcVRczudxpuNDsPmRDgSNIAoCkKCwPiMOQgYgWNRZb1H5YikYbjTcfIfIfIv2R/YSKfdGqRCgsDw3yGHlyOllPJcNhMLEm+B0Kkedq+WVRhBjsPlgYuDxmiCvbsQpYuZ2HyO4+Y+Q+RM9kVBpKCBKhUOg+A9iG+A+BGMo9PJkCI5RczuPmdx8hi7ZUnl5CcsqGBkzwPCZZkKFS1XwM1aCoVi5YcuZACIfQ2V8BOsx4DDLNgh2yeSBs5t5K1i5D5HcfMdcx3zO4ptZdG34Cg04KlgPiMMPgPBzsDJch5Clqcop6nY7D5D5D5FiyYTl5iNk5+Qo4t3GGWGbwpJ38AtjJFeZ2Jb4FsJptPKK5WLDZcxlm8WU/wChr/8AoUBUzOUcdR8x8zlOw56kW3PKLCDgFwwMsviPiLgVtxoSa9v2ETtj9zlLaj5j5D5nKWrIP9JLJa+Y14pOwwyy2gfMuCUmdPgawP3E+4xRmSCk+J5xXvH9xjsdxm8V06PJHZr8lSy2o+Y+Q+Q3cfI7im8x55f0DsRodRVwssvHpnhEWdUvlitUnKch2JbnIPkchVmW7b5I2b+bGiG40HzGHzwLo5oT0eA9B8ZifcfIozNwMm+tlXCQYeA+RyF4k6Xkcm/aSsnuN9xuNhtuNiQ2ZFlLP4KBE3nR1FhPhhZiXiHHsSWzvZJfobTE40mlmSHzG43cqzLHj5LH6SSKUYGGXcbbnIXxIj/khiNYKSY+ZXmTiZn9pZWrKsxDuPmMMMXLIlw8kH2rKESTgxBiKseFbPcUCtkjJiZI2MbNSwUUSyDlkA5Kd3Ie7ExhZDwkZSUGe4eRX11lSynMy5j5j5jL5HKQNY0ZlA1ww9iqae60GwbGUxgs36pZWikXMfMZZfI5DdEY+kl0/aRgTEiQ3GWk0SJbf9Q6lLV5ruuUI7oG1uZzmPAsxnekkTb0t0W4lIpPyMctsFoqjcb7DDhKBxbGgku7eTVijM7YXyOxBgoTEU0/UQeSzLXgfhYhpjzI5DlJEUj2/qlmTZRmdx8juM9hmVZkIz/oVf0knSsBB4bpkcBEPZl+3X6BKshbZvb8vZ8jpzVws7e4nuG/cLZj1VJFS4JSZZooS7ZBou0v0YgyUzz82CTYC4YGuwxwYftkM7Eq2QrMy5j5j5Hc5TnLwjUgbwcN5IrXe4qmtdycpXmRBTq+XguUy5j54HyHyOUqzMw/6H1G5WFxEWeowwryGImuXTwCrkdR9ku+ajD+R3Rjc14GzkOE/ZCR2zQXqT5uX8iaU+kYXwdMLVEv9A6CKMhZ1LKYGWGaMiBcanvqUbKjuN9zsO423OYmaxoW/kD44UlM090Pmc45KVRvZ5ZCOUVRz1HHUZfPArdmZNHk+ialYXAXEYYfAQUkD0Wn3gSKRpJK2zJn5t/udjR5kS2XRq4fuY1unG0p5NU3DZ97jdqJLTPnYkViaalNakrdP3skiil6BYdh4InsRXskalGGgbDkM8w9tZ9r1D9MGdb1Go+HllspExOBl47TmT6TySDT9hSwegyy+I64ELiup1B+BxNXp3Jwtea0EpKEkZHCcBwHEPjIzhpRsmup3s9Nn2RLapJ/LJoKEKuGI1GGa8iFnHyO9yUUlBY2McjMmTmK+7zxVx2HzKl6kyOqeWS03ZRmINoGw5DdjUNKG9J5OYPIVvQ7LLK4ISdNKWTd1H5EOalNNnNltvtlKoyjNhuxxYVOQ4Vqe2pRmnoxG8HXs/Im/cTETAkLDLDDUuHxryNfZKAmBhhh4O+QfduJUQQNsYr94ZE6/LJdYU8GPgksRLGRVpJmLXzCbMBBhoZYowJLakH1M/oy4RSqJdC6tHAbaGrQdqiGaJMhanUf3hikVWCBoaDLQtE3W8iT3fJSOEm9B8RlucJwlgj+zcWWGowxR7GwG4Q6IskhMkboYx5krOYSfRE7W7yUsQ1gaGKCdCIUOArdPL/EiGFaZQidCSMhq1kK2FQ6IZozqLW2iyE+2cM8EvnAlogYeEw6lZ8c8nuL5HQqxLLDDXbDtH2DnE6JRKHhxtMyyNtw9mNeavYalBlgnDMZkDdJSbFSyaR6KMyjmlzjiY+Iyx0GblCaxIzMko1+R9Ga+KLtZPrkTKSMEBpCIVQIsnZCMShaOb/S5YusLKNFaS+EZCKBDrhZYbSVm31RP3fJQoQXEcNMF4XASvR9u5xUO+B4ajBPwqJPCSrPcvul0WRxIcDEwOFYTEmbfAsKErW8dQkkkySXRd7ojSKcLqOGg+OB8C0QS3/CQgrixeb7n5c6CVqI3IxmJ3ERmNIyWNWyQyqzTM2/nBNOqaCjgrDfEZZZpMwU3xq8lIrEaRyHEfDBuEn+8zIdsD4D4DgihFBAYvJLRlyXtx6DkzfBaQew8TV0RTiNWsEyeGR/VEuL6jwnwHwIKNCb2UjwULHjNsiRsZXMH7lX6Cq9pMpnHzEXoXawD5OI4ELya0QoOQ0sJ3RoNE+xlyGWW60GWxkPaxZfy8lCikVRhhqMs3D6BXO/o7FCooPtRQSSSdx4xoVHGC0KODDLY6D4D4DofBEj9shEDsdjsdjti9ikYRk/ScYuB1HwOgw+BVkQPQyXl5KFgLBZeAxINM/6TuPL3BoKHXa0Je4+JnyKchIF9KKPVBYDoXUTDQoXA6HQ6D4HQfE0LQm39qKX/j71kmI0DTAXA6D4HQ6D3IqyJitS7e7yULAQfAYZeHKiptPMTbgtmSD3SWabbdjqy5Hww3RZW36CjB29HhitLEo0qEUep1HhviTdR9YaFD0O5mHjKR7n0kX0aHCLDfE6HUYqyIvcQdjyUsBYDD9AtbSzj+Q5VJlt2MBjllnY+IrlBcX2ooHjX6QVwaJqUBBcDrgeAx8MSX60VPUZ4uln0LUaXocQuB0wdMD4FRF7incyhFAqGQYYZXEXAREa+Qe3B0iVmK2Q6CXgmk+mRRhfrAWQQq5fnDrF9Rllj4YmC+sFPHfPDnGVgUsWb9pZ8eV+jviMs1kXvI+VlCwFTAw8ReL9DkI28iviLC+ZLf8ARiD9AdsDqSK5KHbKAgsQwwx8QSH60TqV/wDDJeEptPlnwhULEPAYsCfkiMKEU5CwXwHxHxw35EbRIwrHAM24FVz/ANXqAPAyZjoSL4EC9iUEiCCBogeCKM+tFEf/AIgGmXDyyDoEoSIIIIGqEoT8yLskTJYSwXgMZjiEjriS4g32LMiHIWf1oqDxFPQHQUkcCy8NiUEiCMIIGhQWG/eiqPEMP0BUSN4eWL8AtEYtEDQtCxPkvIzSKlYS4HUfEeH0FFZC/fsyR4CphVzOwKxv+sqj5jPc7ECBHcuqJFbqN5fkyBep4LQ/WCiM9x3Hh98CwO7918sJkxjFojA+TksOESIV5C44XwOh0OpAhJ7z8YCMQdRXywCrN/KM2GiBoaIEhoaoc1vb5H4BvI9BCwnBjY0dA0/dtDtwTIIsiyMEETgdpQRbtPIf4BqFhOLY1DzuGZlo4KRULhiMMMRCCLQ2JYkRiogTHp0N8sdNBqyMIIIwaGGqVNSZqaH5JlF6nkIY4LTEl8tfwfRmhBBBBBGGkKezF5fsXa0GoT9LZcHzk0JfJPOoMmoqgSRCIGhoYhpAylO/JETrZkEUMskbYqelxPhaszxERXCJmUzO0QNEEcYMSwdpgcmLFiGXsuf9GonoTE+iRKRc9wQXH0ayyr9slThOVyhSGiCMIGMzgXHm74RG3VK1SVr4FNHcNCEzE/ShIYxwRMl0no9CJTiZdmv+EqJu0IaCYmSNjcC0m2KuDo6yk/vMyxJrkkkW5kVXWSVyOcqV3x2NB3RtatW4h03Ykdzg8G0hRmLSK9aCLIR88lbaskzbRoflNR0puhQaVyKSmJd8DhqKLY6tJGXUWvZcbiSQhJJQktCtSTbfgaWKjT0FFMmcW4EJWLi2xCS1NekexsONhoabZVq/ggncWJpiR64WolajG0ITtQtCbsuVatuesyecuHxyNKc2cpVNCFqFisSRmQ3GiQgzGJKwtFtzevZCRCIRQktELelSRbfgVtHoaYli62vOpCHW5oy6xaTUNSh+SdbfN/CHElrEr5MkznNEKW60SR6mfmP4JaCts3i3p6TWbbpj40q4p7WvsNgTzSQxdkFsBC6DE09FkX9+TfL9IVhWhIhJYyBY8sweNGTziZoWHyLXY9BjGhzfAuObuEXRSZ/o2xQxBihpqmWVs1ut09CVRWrVP3EalROWT5FVMRhE3ZJJYgMbPcXC/pn0My2bt4pbN0enRqteVJ/SGKZpIIakNmggUyUoeyHXLnNXuxdBKEkoSxqWDJX77j1tK5vlYrB4KICPRoYNyt0gbHMXTjqUtybIsi4QP1Oy6+b+RS2zkSM2etv8jZNIy1YIObopIRp6Utzu7DSZdGH8y7MZjK1ixep8dWiSiaN3qz8BzU1WycuHamJ49tH8i9LIIvaYkW0fmQlf2jtN9vMQyrRIWLw1Gf/Z' },
  wideSky: { label: "Wide sky", photo: true, src: 'bg/wideSky.png', thumb: 'data:image/jpeg;base64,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' },
  blindShadows: { label: "Blind shadows", photo: true, src: 'bg/blindShadows.png', thumb: 'data:image/jpeg;base64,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' }
};
const BG_GALLERY = {
  ...BG_PHOTOS,
  silk: { label: 'Silk', draw(x, w, h) {
    x.fillStyle = '#050506'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const t = i / 70; x.beginPath();
      x.moveTo(-w * 0.1, h * (0.25 + t * 0.6));
      x.bezierCurveTo(w * 0.3, h * (0.05 + t * 0.5), w * 0.55, h * (1.05 - t * 0.45), w * 1.1, h * (0.3 + t * 0.5));
      x.strokeStyle = `rgba(255,255,255,${0.02 + 0.08 * Math.sin(t * Math.PI) ** 3})`; x.lineWidth = w * 0.004 + w * 0.01 * Math.sin(t * Math.PI); x.stroke();
    } } },
  sky: { label: 'Daylight', draw(x, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1f6fe0'); g.addColorStop(0.65, '#7fb5f2'); g.addColorStop(1, '#dcebfb'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const cx = Math.random() * w, cy = h * (0.55 + Math.random() * 0.5), r = w * (0.03 + Math.random() * 0.09);
      const c = x.createRadialGradient(cx, cy, 0, cx, cy, r); c.addColorStop(0, 'rgba(255,255,255,.75)'); c.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = c; x.fillRect(cx - r, cy - r, r * 2, r * 2); } } },
  dusk: { label: 'Dusk', draw(x, w, h) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9aa4b3'); g.addColorStop(0.55, '#d7c7b8'); g.addColorStop(1, '#ffb15c'); x.fillStyle = g; x.fillRect(0, 0, w, h); } },
  orbit: { label: 'Orbit', draw(x, w, h) {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    const R = w * 0.9, cx = w / 2, cy = h * 0.72 + R;
    const glow = x.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.08); glow.addColorStop(0, 'rgba(70,120,255,.0)'); glow.addColorStop(0.35, 'rgba(90,140,255,.75)'); glow.addColorStop(0.5, 'rgba(255,140,70,.45)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = glow; x.fillRect(0, 0, w, h); x.fillStyle = '#020204'; x.beginPath(); x.arc(cx, cy, R * 0.985, 0, Math.PI * 2); x.fill(); } },
  paper: { label: 'Paper', draw(x, w, h) {
    x.fillStyle = '#e9e9e7'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { const g = x.createLinearGradient(w * (i / 6), 0, w * (i / 6 + 0.4), h); g.addColorStop(0, 'rgba(255,255,255,.0)'); g.addColorStop(0.5, `rgba(${i % 2 ? '255,255,255' : '170,170,168'},.35)`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } } },
  loops: { label: 'Loops', draw(x, w, h) {
    x.fillStyle = '#08080a'; x.fillRect(0, 0, w, h); x.lineCap = 'round';
    for (let k = 0; k < 3; k++) { x.beginPath(); const y0 = h * (0.25 + k * 0.25);
      x.moveTo(-w * 0.1, y0); for (let i = 0; i <= 6; i++) x.lineTo(w * (i / 6), y0 + (i % 2 ? h * 0.18 : -h * 0.05));
      const g = x.createLinearGradient(0, y0 - h * 0.1, 0, y0 + h * 0.2); g.addColorStop(0, '#5a5c63'); g.addColorStop(0.5, '#1c1d21'); g.addColorStop(1, '#3b3d43');
      x.strokeStyle = g; x.lineWidth = h * 0.11; x.lineJoin = 'round'; x.stroke(); } } },
  pillsLime: { label: 'Lime pills', draw: (x, w, h) => pillField(x, w, h, ['#e8f070', '#b9d81a', '#58c7a5', '#f4f7c7']) },
  pillsBlue: { label: 'Blue pills', draw: (x, w, h) => pillField(x, w, h, ['#5aa8ff', '#0b5bff', '#bfe3ff', '#e6f2ff']) },
  pillsPink: { label: 'Pink pills', draw: (x, w, h) => pillField(x, w, h, ['#ff7ad1', '#ff1f9a', '#b9c9ff', '#ffe3f4']) },
  pillsViolet: { label: 'Violet pills', draw: (x, w, h) => pillField(x, w, h, ['#a07cff', '#5b2bff', '#c7d8ff', '#efe8ff']) },
  haze: { label: 'Warm haze', draw(x, w, h) { drawPreset(x, w, h, { base: '#f2b46a', f: [[0.2, 0.2, 0.6, '#fff0d6', 0.9], [0.85, 0.8, 0.55, '#ff7a2a', 0.8], [0.6, 0.4, 0.3, '#ffffff', 0.4]] }); } },
  night: { label: 'Night ridge', draw(x, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#05070b'); g.addColorStop(1, '#1e2229'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#0b0d11'; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 40; i++) x.lineTo(w * i / 40, h * (0.62 + 0.12 * Math.sin(i * 0.7) + 0.05 * Math.sin(i * 2.3))); x.lineTo(w, h); x.fill(); } }
};
const bgTexCache = new Map();
// a photo loads once at its native size and is used as-is: no resize, no dither, no colour change
const photoCache = new Map();
// On 1655.studio Diora opens at /labs/diora with no trailing slash, where 'bg/x.png' would resolve to /labs/bg/x.png;
// there the backgrounds are fetched from /labs/diora/bg/, which the site passes through to Diora's own host.
const ASSET_BASE = /^\/labs\/[^/.]+$/.test(location.pathname) ? location.pathname + '/' : '';
function photoBg(id) {
  let r = photoCache.get(id); if (r) return r;
  r = { tex: null, w: 16, h: 9 }; photoCache.set(id, r);
  const img = new Image(); img.decoding = 'async';
  img.onload = () => { r.tex = makeTex(img, false); r.w = img.naturalWidth; r.h = img.naturalHeight; updateBg(); dirty = true; };
  img.onerror = () => { photoCache.delete(id); toast('Could not load the ' + BG_GALLERY[id].label + ' background. Open Diora from its local server or website, not as a file.'); };
  img.src = ASSET_BASE + BG_GALLERY[id].src; return r;
}
function generatedBg(kind, id) {
  if (kind === 'gallery' && BG_GALLERY[id] && BG_GALLERY[id].photo) { const r = photoBg(id); return r.tex ? r : null; }
  const key = kind + ':' + id; if (bgTexCache.has(key)) return bgTexCache.get(key);
  const w = 2560, h = 1440, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (kind === 'preset') drawPreset(x, w, h, BG_PRESETS[id] || BG_PRESETS.airy); else (BG_GALLERY[id] || BG_GALLERY.sky).draw(x, w, h);
  dither(x, w, h, 4);
  const t = makeTex(c, false); t.userData.placeholder = true; const r = { tex: t, w, h }; bgTexCache.set(key, r); return r;
}
function bgThumb(kind, id, w = 240, h = 136) {
  if (kind === 'gallery' && BG_GALLERY[id].photo) { const i = new Image(w, h); i.src = BG_GALLERY[id].thumb; i.alt = ''; i.decoding = 'async'; i.draggable = false; return i; }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (kind === 'preset') drawPreset(x, w, h, BG_PRESETS[id]); else BG_GALLERY[id].draw(x, w, h);
  return c;
}

const canvas = $('#gl');
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance', premultipliedAlpha: true });
} catch (e) {
  document.getElementById('boot').textContent = 'WebGL is not available in this browser, so the 3D preview cannot start.';
  return;
}
renderer.outputEncoding = T.LinearEncoding;
renderer.toneMapping = T.NoToneMapping;
renderer.shadowMap.enabled = false; // the floor shadow is projected by hand (see floorShadow), not shadow-mapped
renderer.setClearColor(0x000000, 0);
const isGL2 = renderer.capabilities.isWebGL2;
const halfOK = isGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
const RT_TYPE = halfOK ? T.HalfFloatType : T.UnsignedByteType;
const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();
const MAX_TEX = renderer.capabilities.maxTextureSize;
const glc = renderer.getContext();
const MAX_VP = glc.getParameter(glc.MAX_VIEWPORT_DIMS);
const MAX_OUT = Math.min(MAX_TEX, glc.getParameter(glc.MAX_RENDERBUFFER_SIZE), MAX_VP[0], MAX_VP[1], 8192);

function makeTex(img, srgb = true) {
  const t = new T.Texture(img);
  t.encoding = srgb ? T.sRGBEncoding : T.LinearEncoding;
  t.anisotropy = MAX_ANISO; t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter;
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  t.needsUpdate = true; return t;
}

// stencilBuffer gives these targets a 24-bit depth buffer (three otherwise allocates 16 bits), which
// keeps fine layers apart: lens elements under their covers, port floors, the webcam behind its glass
const RT = {
  scene: new T.WebGLRenderTarget(4, 4, { type: RT_TYPE, samples: isGL2 ? 4 : 0, stencilBuffer: true }),
  depth: new T.WebGLRenderTarget(4, 4, { stencilBuffer: true }),
  dof: new T.WebGLRenderTarget(4, 4, { type: RT_TYPE }),
  bA: new T.WebGLRenderTarget(4, 4, { type: RT_TYPE }),
  bB: new T.WebGLRenderTarget(4, 4, { type: RT_TYPE })
};
function sizeTargets(w, h) {
  RT.scene.setSize(w, h); RT.depth.setSize(w, h); RT.dof.setSize(w, h);
  const hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
  RT.bA.setSize(hw, hh); RT.bB.setSize(hw, hh);
}

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const passMat = (frag, uniforms) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending });

const TURN = { value: 0 };   // 0 to 1; see Smoothing
const dofMat = passMat(`
#include <packing>
uniform float turn;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 res; uniform float near; uniform float far;
uniform float focus; uniform float range; uniform float falloff; uniform float maxR; uniform float boost; uniform int shape;
varying vec2 vUv;
float dist(vec2 uv){ float d = unpackRGBAToDepth(texture2D(tDepth, uv)); return -perspectiveDepthToViewZ(d, near, far); }
float coc(float z){ return clamp((abs(z - focus) - range) / max(falloff, 0.001), 0.0, 1.0) * maxR; }
float hexd(vec2 p){ p = abs(p); return max(p.x * 0.866025 + p.y * 0.5, p.y); }
void main(){
  vec4 c0 = texture2D(tColor, vUv); float z0 = dist(vUv); float k0 = coc(z0);
  vec4 acc = c0; float ws = 1.0;
  const int N = 80; const float GA = 2.39996323;
  for (int i = 1; i < N; i++) {
    float fi = float(i); float r = sqrt(fi / float(N)) * maxR; float a = fi * GA + turn * 6.2831853;
    vec2 o = vec2(cos(a), sin(a)) * r;
    if (shape == 1 && hexd(o / max(maxR, 0.001)) > 0.93) continue;
    vec2 uv = vUv + o / res;
    vec4 s = texture2D(tColor, uv); float zs = dist(uv); float ks = coc(zs);
    float m = zs > z0 ? min(ks, k0) : ks;
    float w = smoothstep(r - 1.5, r + 0.5, m);
    float l = dot(s.rgb, vec3(0.2126, 0.7152, 0.0722));
    w *= 1.0 + boost * max(l - 0.65, 0.0) * 8.0;
    acc += s * w; ws += w;
  }
  gl_FragColor = acc / ws;
}`, { turn: TURN, tColor: { value: null }, tDepth: { value: null }, res: { value: new T.Vector2() }, near: { value: 0.1 }, far: { value: 50 }, focus: { value: 6 }, range: { value: 0.1 }, falloff: { value: 1 }, maxR: { value: 10 }, boost: { value: 0.5 }, shape: { value: 0 } });

const sblurMat = passMat(`
uniform float turn; uniform sampler2D tColor; uniform vec2 res; uniform int mode; uniform float amount; uniform float aspect;
uniform float tiltPos; uniform float tiltWidth; uniform float tiltFeather; uniform float tiltAngle;
uniform vec2 rc; uniform float radSharp; uniform float radFeather; uniform float dirAngle;
varying vec2 vUv;
float mask(vec2 uv){
  if (mode == 1) { float a = radians(tiltAngle); vec2 n = vec2(-sin(a), cos(a)); vec2 p = (uv - vec2(0.5, tiltPos)) * vec2(aspect, 1.0);
    float d = abs(dot(p, n)); return smoothstep(tiltWidth * 0.5, tiltWidth * 0.5 + max(tiltFeather, 0.001), d); }
  if (mode == 2) { float d = length((uv - rc) * vec2(aspect, 1.0)); return smoothstep(radSharp, radSharp + max(radFeather, 0.001), d); }
  return 1.0;
}
void main(){
  vec4 c = texture2D(tColor, vUv);
  if (mode == 3) { float a = radians(dirAngle); vec2 d = vec2(cos(a), sin(a)) * amount * 2.0 / res; vec4 s = vec4(0.0);
    for (int i = 0; i < 33; i++) { s += texture2D(tColor, vUv + d * ((float(i) + turn) / 32.0 - 0.5)); } gl_FragColor = s / 33.0; return; }
  if (mode == 4) { float k = amount / 260.0; vec4 s = vec4(0.0); vec2 dd = vUv - rc;
    for (int i = 0; i < 33; i++) { float f = (float(i) + turn) / 32.0; s += texture2D(tColor, rc + dd * (1.0 - k * f * smoothstep(radSharp, radSharp + max(radFeather, 0.001), length(dd * vec2(aspect, 1.0))))); }
    gl_FragColor = s / 33.0; return; }
  float r = amount * mask(vUv);
  if (r < 0.5) { gl_FragColor = c; return; }
  vec4 s = c; float ws = 1.0;
  for (int i = 1; i < 64; i++) { float fi = float(i); float rr = sqrt(fi / 64.0) * r; float a = fi * 2.39996323 + turn * 6.2831853;
    s += texture2D(tColor, vUv + vec2(cos(a), sin(a)) * rr / res); ws += 1.0; }
  gl_FragColor = s / ws;
}`, { turn: TURN, tColor: { value: null }, res: { value: new T.Vector2() }, mode: { value: 1 }, amount: { value: 10 }, aspect: { value: 1 },
  tiltPos: { value: 0.5 }, tiltWidth: { value: 0.2 }, tiltFeather: { value: 0.25 }, tiltAngle: { value: 0 },
  rc: { value: new T.Vector2(0.5, 0.5) }, radSharp: { value: 0.2 }, radFeather: { value: 0.3 }, dirAngle: { value: 0 } });

const brightMat = passMat(`
uniform sampler2D tColor; uniform float th; varying vec2 vUv;
void main(){ vec4 c = texture2D(tColor, vUv); float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); float k = smoothstep(th, th + 0.3, l); gl_FragColor = vec4(c.rgb * k, 1.0); }`,
{ tColor: { value: null }, th: { value: 0.85 } });

const blurMat = passMat(`
uniform sampler2D tColor; uniform vec2 dir; uniform vec2 res; uniform float rad; varying vec2 vUv;
void main(){ vec3 s = vec3(0.0); float ws = 0.0;
  for (int i = -10; i <= 10; i++) { float f = float(i); float w = exp(-f * f / 32.0); s += texture2D(tColor, vUv + dir * f * rad / res).rgb * w; ws += w; }
  gl_FragColor = vec4(s / ws, 1.0); }`,
{ tColor: { value: null }, dir: { value: new T.Vector2(1, 0) }, res: { value: new T.Vector2() }, rad: { value: 1 } });

/* Moving backdrops, worked out for every pixel from the time alone, so the preview, a still and a film show the same
   thing. The clock runs round a circle once per timeline: noise is read along a loop and waves make whole turns, so
   the film ends exactly where it began. */
const BG_MOVE = `uniform int mvKind; uniform float mvDark, mvAmt, mvLoop, mvTurn, mvN; uniform vec3 mvA, mvB, mvC, mvD;
float mvHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float mvNoise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(mvHash(i), mvHash(i + vec2(1.0, 0.0)), u.x), mix(mvHash(i + vec2(0.0, 1.0)), mvHash(i + 1.0), u.x), u.y); }
vec2 mvDir(vec2 p) { float a = mvHash(p) * 6.2831853; return vec2(cos(a), sin(a)); }
// about -0.7 to 0.7, and round where mvNoise is square
float mvSoft(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(dot(mvDir(i), f), dot(mvDir(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x), mix(dot(mvDir(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(mvDir(i + 1.0), f - 1.0), u.x), u.y); }
float mvFbm(vec2 p) { float s = 0.0, a = 0.55; for (int i = 0; i < 4; i++) { s += a * mvNoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 9.7; a *= 0.45; } return s; }
vec3 mvScreen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - b); }
// light over a dark sheet, or colour soaking into a pale one
vec3 mvInk(vec3 base, vec3 col, float k) { return mvDark > 0.5 ? mvScreen(base, col * k) : mix(base, col, k); }
vec3 mvColor(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0), L = mvLoop * vec2(cos(mvTurn), sin(mvTurn)); float t = mvTurn * mvN; vec3 c = mvA;
  if (mvKind == 0) { // silk
    vec2 q = mat2(0.86, 0.51, -0.51, 0.86) * p, w = vec2(mvSoft(q * 1.1 + L), mvSoft(q * 1.1 + 5.2 - L)); q += w * 0.62; w.x += 0.4 * mvSoft(q * 2.1 + 9.0 + L);
    float a = q.y * 8.4 + w.x * 4.2 + 0.9 * sin(q.x * 1.8 + t), h = 0.5 + 0.5 * sin(a), l = 0.5 + 0.5 * sin(a + 1.25), fine = 0.5 + 0.5 * sin(a * 2.0 + q.x * 3.0 + 1.0);
    c = mvInk(c, mix(mvB, mvC, clamp(0.5 + w.y * 1.6, 0.0, 1.0)), mvAmt * mix(0.24, 0.96, smoothstep(0.0, 1.0, h))); c *= 1.0 - (mvDark > 0.5 ? 0.45 : 0.06) * mvAmt * pow(1.0 - h, 2.0);
    c = mvInk(c, mix(mvD, vec3(1.0), 0.35), mvAmt * (mvDark > 0.5 ? 0.42 : 0.62) * pow(l, 7.0)); return mvInk(c, mvD, mvAmt * 0.12 * fine * h); }
  if (mvKind == 1) { // drift
    vec3 k[4]; k[0] = mvB; k[1] = mvC; k[2] = mvD; k[3] = mix(mvB, mvC, 0.5); p += 0.18 * (vec2(mvNoise(p * 2.0 + L), mvNoise(p * 2.0 + 4.0 - L)) - 0.5);
    for (int i = 0; i < 4; i++) { float a = float(i) * 1.7 + 0.6, s = mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0; vec2 o = vec2(cos(a), sin(a)) * vec2(0.46 * aspect, 0.42) + 0.17 * vec2(cos(t * s + a * 2.0), sin(t * s + a * 3.0)); float d = length(p - o) / (0.62 + 0.1 * float(i)); c = mvInk(c, k[i], mvAmt * 0.92 * exp(-d * d * 2.1)); } return c; }
  if (mvKind == 2) { // aurora
    for (int i = 0; i < 3; i++) { float fi = float(i), n = mvFbm(vec2(p.x * (1.1 + 0.4 * fi) + fi * 4.0, fi * 2.0) + L), y = -0.28 + 0.17 * fi + 0.5 * (n - 0.45) + 0.04 * sin(p.x * 5.0 + t + fi * 2.0), u = p.y - y, st = 0.62 + 0.38 * mvNoise(vec2(p.x * (15.0 + 7.0 * fi) + 6.0 * n, fi * 9.0) + L * 1.6);
      float g = smoothstep(-0.09, 0.02, u) * exp(-max(u, 0.0) * (3.1 - 0.5 * fi)) * st; c = mvInk(c, mix(i == 0 ? mvB : i == 1 ? mvC : mvD, mvB, clamp(u * 1.4, 0.0, 1.0)), mvAmt * 0.86 * g); } return c; }
  if (mvKind == 3) { // waves
    c = mix(c, mvInk(c, mvC, 0.55 * mvAmt), smoothstep(-0.5, 0.6, p.y));
    for (int i = 0; i < 6; i++) { float fi = float(i), s = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0, y = 0.24 - 0.135 * fi + 0.07 * sin(p.x * (1.7 + 0.35 * fi) + s * t + fi * 1.9) + 0.035 * sin(p.x * (3.9 - 0.3 * fi) - s * t + fi), u = y - p.y, e = fwidth(u) + 0.0012;
      vec3 l = mix(mix(mvC, mvB, fi / 5.0), mvA, mvDark > 0.5 ? 0.62 - 0.07 * fi : 0.5 - 0.09 * fi); l = mix(l, mvD, 0.35 * exp(-max(u, 0.0) * 9.0)); float sh = exp(-max(-u, 0.0) * 16.0) * 0.16 * step(u, 0.0); c *= 1.0 - sh * mvAmt; c = mix(c, l, smoothstep(-e, e, u) * mix(0.35, 1.0, mvAmt)); } return c; }
  if (mvKind == 4) { // dots
    vec2 g = p * 27.0, id = floor(g), f = fract(g) - 0.5; float d = length(id / 27.0 - vec2(0.12, -0.05)), w = 0.5 + 0.5 * sin(d * 13.0 - t + 3.0 * mvNoise(id * 0.09 + L)), r = mix(0.05, 0.36, w * w) * mix(0.6, 1.0, mvAmt), e = fwidth(g.x) * 0.8;
    c = mix(c, mvInk(c, mvC, 0.4 * mvAmt), smoothstep(0.75, 0.0, d)); return mvInk(c, mix(mvB, mvD, w), mvAmt * (0.25 + 0.75 * w) * (1.0 - smoothstep(r - e, r + e, length(f)))); }
  if (mvKind == 5) { // rays
    vec2 o = vec2(-0.62 * aspect, 0.78), v = p - o; float a = atan(v.y, v.x), r = length(v), n = mvNoise(vec2(a * 9.0, 2.0) + L) * 0.6 + mvNoise(vec2(a * 23.0, 7.0) - L * 1.4) * 0.4; n = smoothstep(0.32, 0.82, n);
    c = mvInk(c, mvC, 0.5 * mvAmt * exp(-r * 0.9)); return mvInk(c, mix(mvD, mvB, clamp(r * 0.6, 0.0, 1.0)), mvAmt * n * exp(-r * 0.75) * 1.15); }
  if (mvKind == 6) { // ripples
    vec2 v = (p - vec2(0.0, -0.16)) * vec2(1.0, 1.75); float r = length(v) + 0.05 * (mvNoise(p * 3.0 + L) - 0.5), k = exp(-r * 0.75), w = cos(r * 20.0 - t), lit = 0.5 + 0.5 * dot(normalize(v + 1e-4), normalize(vec2(-0.6, 0.8))) * w;
    c = mvInk(c, mix(mvC, mvB, clamp(r, 0.0, 1.0)), mvAmt * 0.6 * k); c *= 1.0 - 0.22 * mvAmt * k * (1.0 - lit); return mvInk(c, mvDark > 0.5 ? mvD : vec3(1.0), mvAmt * 0.6 * k * pow(lit, 3.0)); }
  // water: bright threads where two sheets of ripples focus the light
  vec2 q = p * 3.3 + 0.55 * vec2(mvSoft(p * 2.2 + L), mvSoft(p * 2.2 + 3.0 - L)); float a = 1.0 - min(abs(mvSoft(q + L * 1.2) + 0.35 * mvSoft(q * 2.0 + 4.0 - L)) * 1.9, 1.0), b = 1.0 - min(abs(mvSoft(q * 1.3 + 11.0 - L * 1.2) + 0.35 * mvSoft(q * 2.5 + L)) * 1.9, 1.0), k = pow(a * b, 2.4) * 1.1 + 0.42 * (pow(a, 7.0) + pow(b, 7.0));
  c = mvInk(c, mix(mvB, mvC, uv.y), mvAmt * (mvDark > 0.5 ? 0.42 : 0.62)); return mix(c, mvScreen(c, mix(mvD, vec3(1.0), 0.6)), clamp(k * mvAmt, 0.0, 1.0));
}
`;
const BG_GLSL = BG_MOVE + `uniform int bgMode; uniform vec3 bg1; uniform vec3 bg2; uniform float bgAngle; uniform float bgBlur; uniform float bgAspect; uniform float bgDim;
vec3 bgColor(vec2 uv){
  if (bgMode == 0) return bg1;
  if (bgMode == 1) { float a = radians(bgAngle); vec2 d = vec2(sin(a), cos(a)); vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float t = dot(p, d) / (abs(d.x) * aspect * 0.5 + abs(d.y) * 0.5) * 0.5 + 0.5; return mix(bg1, bg2, clamp(t, 0.0, 1.0)); }
  if (bgMode == 2) { vec2 p = (uv - 0.5) * vec2(aspect, 1.0); float t = length(p) / (0.5 * length(vec2(aspect, 1.0))); return mix(bg1, bg2, clamp(t, 0.0, 1.0)); }
  if (bgMode == 3) { vec2 p = uv - 0.5; if (aspect > bgAspect) p.y *= bgAspect / aspect; else p.x *= aspect / bgAspect; vec2 q = p + 0.5;
    vec3 s = vec3(0.0);
    if (bgBlur < 0.5) s = texture2D(tBgImg, q).rgb;
    else { float lod = log2(max(bgBlur * 0.35, 1.0)); for (int i = 0; i < 32; i++) { float fi = float(i); float r = sqrt((fi + 0.5) / 32.0) * bgBlur; float a = fi * 2.39996;
      s += texture2D(tBgImg, q + vec2(cos(a), sin(a)) * r / res, lod).rgb; } s /= 32.0; }
    return s * (1.0 - bgDim); }
  if (bgMode == 5) return clamp(mvColor(uv), 0.0, 1.0);
  return vec3(0.0);
}`;
const finalMat = passMat(`
uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tBgImg;
uniform vec2 res; uniform float scale; uniform float seed; uniform float aspect;
uniform float exposure; uniform float contrast; uniform float saturation; uniform float temp; uniform float tint; uniform int tone;
uniform float bloom; uniform float sharpen; uniform float sharpenRad; uniform float ca;
uniform float vignette; uniform float vignetteSoft; uniform float grain; uniform float grainSize;
uniform float fisheye; uniform float pixel; uniform float pixelSize; uniform float leak; uniform float leakAngle; uniform vec3 leakColor; uniform float fade;
varying vec2 vUv;
vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float sh(float x){ const float s = 0.88; return x < s ? x : s + (1.0 - s) * (1.0 - exp(-(x - s) / (1.0 - s))); }
vec3 shoulder(vec3 c){ return vec3(sh(c.r), sh(c.g), sh(c.b)); }
vec3 filmic(vec3 x){ x *= 1.2; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
` + BG_GLSL + `
void main(){
  vec2 uv = vUv; vec2 px = 1.0 / res;
  if (fisheye != 0.0) { vec2 p = (uv - 0.5) * vec2(aspect, 1.0); float r2 = dot(p, p) / (0.25 * (aspect * aspect + 1.0));
    uv = p * (1.0 + fisheye * r2) / (1.0 + fisheye) / vec2(aspect, 1.0) + 0.5; }
  vec4 c = texture2D(tScene, uv);
  if (ca > 0.0) { vec2 off = (uv - 0.5) * ca * 0.014; c.r = texture2D(tScene, uv + off).r; c.b = texture2D(tScene, uv - off).b; }
  if (sharpen > 0.0) { vec2 o = px * sharpenRad * max(scale, 0.5);
    vec4 n = texture2D(tScene, uv + vec2(o.x, 0.0)) + texture2D(tScene, uv - vec2(o.x, 0.0)) + texture2D(tScene, uv + vec2(0.0, o.y)) + texture2D(tScene, uv - vec2(0.0, o.y));
    c.rgb = max(c.rgb + (c.rgb - n.rgb * 0.25) * sharpen * 2.5, 0.0); }
  float a = clamp(c.a, 0.0, 1.0);
  vec3 col = a > 0.0001 ? c.rgb / max(c.a, 0.0001) : vec3(0.0);
  col *= exp2(exposure);
  col *= vec3(1.0 + 0.16 * temp + 0.06 * tint, 1.0 + 0.02 * temp - 0.12 * tint, 1.0 - 0.18 * temp + 0.06 * tint);
  col = tone == 1 ? filmic(col) : shoulder(col);
  col = toSRGB(col);
  col = (col - 0.5) * (1.0 + contrast) + 0.5;
  float L = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(L), col, 1.0 + saturation);
  col = clamp(col, 0.0, 1.0);
  vec3 outc; float outa;
  if (bgMode == 4) { outc = col * a; outa = a; } else { outc = col * a + bgColor(uv) * (1.0 - a); outa = 1.0; }
  if (bloom > 0.0) { vec3 b = toSRGB(texture2D(tBloom, uv).rgb * bloom * 0.6); outc = 1.0 - (1.0 - outc) * (1.0 - clamp(b, 0.0, 1.0)); if (bgMode == 4) outa = max(outa, clamp(dot(b, vec3(0.3333)), 0.0, 1.0)); }
  if (leak > 0.0) { float la = radians(leakAngle); vec2 ld = vec2(cos(la), sin(la));
    float t = clamp(dot((vUv - 0.5) * vec2(aspect, 1.0), ld) / (0.5 * length(vec2(aspect, 1.0))) * 0.5 + 0.5, 0.0, 1.0);
    vec3 l = clamp(leakColor * leak * 1.3 * pow(t, 2.2), 0.0, 1.0); outc = 1.0 - (1.0 - outc) * (1.0 - l); if (bgMode == 4) outa = max(outa, dot(l, vec3(0.3333))); }
  if (fade > 0.0) { outc = outc * (1.0 - fade * 0.22) + fade * 0.11 * outa; }
  if (pixel > 0.0) { vec2 g = gl_FragCoord.xy / max(pixelSize * scale, 1.0); vec2 f = fract(g); float sc = floor(f.x * 3.0);
    vec3 sub = sc < 1.0 ? vec3(1.0, 0.22, 0.22) : (sc < 2.0 ? vec3(0.22, 1.0, 0.22) : vec3(0.22, 0.22, 1.0));
    float row = smoothstep(0.0, 0.14, f.y) * smoothstep(1.0, 0.86, f.y); outc = mix(outc, outc * sub * row * 1.75, pixel); }
  vec2 vp = (vUv - 0.5) * vec2(aspect, 1.0) / (0.5 * length(vec2(aspect, 1.0)));
  float inner = mix(0.92, 0.05, vignetteSoft);
  outc *= 1.0 - vignette * smoothstep(inner, 1.05, length(vp));
  if (grain > 0.0) { vec2 g = floor(gl_FragCoord.xy / max(grainSize * scale, 1.0)); float n = hash(g + seed) - 0.5;
    float lum = dot(outc, vec3(0.3333)); outc += n * grain * 0.24 * (0.55 + 0.45 * (1.0 - abs(lum * 2.0 - 1.0))) * (bgMode == 4 ? outa : 1.0); }
  gl_FragColor = vec4(clamp(outc, 0.0, 1.0), outa);
}`, {
  tScene: { value: null }, tBloom: { value: null }, tBgImg: { value: null },
  res: { value: new T.Vector2() }, scale: { value: 1 }, seed: { value: 0 }, aspect: { value: 1 },
  exposure: { value: 0 }, contrast: { value: 0 }, saturation: { value: 0 }, temp: { value: 0 }, tint: { value: 0 }, tone: { value: 0 },
  bloom: { value: 0 }, sharpen: { value: 0 }, sharpenRad: { value: 1 }, ca: { value: 0 },
  vignette: { value: 0 }, vignetteSoft: { value: 0.5 }, grain: { value: 0 }, grainSize: { value: 1 },
  bgMode: { value: 1 }, bg1: { value: new T.Vector3() }, bg2: { value: new T.Vector3() }, bgAngle: { value: 180 }, bgBlur: { value: 0 }, bgAspect: { value: 1 }, bgDim: { value: 0 },
  mvKind: { value: 0 }, mvDark: { value: 0 }, mvAmt: { value: 0.7 }, mvLoop: { value: 0.3 }, mvTurn: { value: 0 }, mvN: { value: 1 }, mvA: { value: new T.Vector3(1, 1, 1) }, mvB: { value: new T.Vector3() }, mvC: { value: new T.Vector3() }, mvD: { value: new T.Vector3() },
  fisheye: { value: 0 }, pixel: { value: 0 }, pixelSize: { value: 4 }, leak: { value: 0 }, leakAngle: { value: 40 }, leakColor: { value: new T.Vector3(1, 0.7, 0.4) }, fade: { value: 0 }
});
const blankTex = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blankTex.needsUpdate = true;
finalMat.uniforms.tBgImg.value = blankTex; finalMat.uniforms.tBloom.value = blankTex;

const fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsScene = new T.Scene();
const fsQuad = new T.Mesh(new T.PlaneGeometry(2, 2)); fsQuad.frustumCulled = false; fsScene.add(fsQuad);
function pass(mat, target) { fsQuad.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(30, 16 / 9, 0.1, 100);
const deviceRoot = new T.Group(); const orient = new T.Group(); deviceRoot.add(orient); scene.add(deviceRoot);
const key = new T.DirectionalLight(0xffffff, 1.6); scene.add(key, key.target);
const fill = new T.DirectionalLight(0xffffff, 0.3); scene.add(fill, fill.target);

/* Floor shadow. The floor is the only surface that takes a shadow, so a depth shadow map is the wrong
   tool: at low light angles it bands, stripes and leaks. Instead the device is drawn as a silhouette from
   underneath the floor, looking up the light ray. A floor point is in shadow when its ray towards the light
   lands inside that silhouette. The map also records how high the device is above the floor along the ray,
   so the shadow stays crisp where the device meets the floor and softens and lightens as it rises, as a
   real penumbra does. A second silhouette seen from straight below gives the contact shadow. */
const SHADOW_RES = 1024;
const shTarget = (n, depth) => new T.WebGLRenderTarget(n, n, { depthBuffer: depth, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
const shKey = { occ: shTarget(SHADOW_RES, true), a: shTarget(SHADOW_RES, false), sharp: shTarget(SHADOW_RES, false), b: shTarget(SHADOW_RES / 2, false), soft: shTarget(SHADOW_RES / 2, false), cam: new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 60), mat: new T.Matrix4() };
const shCon = { occ: shTarget(SHADOW_RES / 2, true), a: shTarget(SHADOW_RES / 2, false), sharp: shTarget(SHADOW_RES / 2, false), b: shTarget(SHADOW_RES / 4, false), soft: shTarget(SHADOW_RES / 4, false), cam: new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 60), mat: new T.Matrix4() };
const occMat = new T.ShaderMaterial({
  uniforms: { floorY: { value: 0 }, hRange: { value: 1 } }, side: T.DoubleSide, toneMapped: false,
  vertexShader: 'uniform float floorY, hRange; varying float vH; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vH = (w.y - floorY) / hRange; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'varying float vH; void main() { gl_FragColor = vec4(1.0, clamp(vH, 0.0, 1.0), 0.0, 1.0); }'
});
const shBlur = new T.ShaderMaterial({
  uniforms: { src: { value: null }, dir: { value: new T.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
    void main() { vec4 s = vec4(0.0); float t = 0.0;
      for (int i = -7; i <= 7; i++) { float f = float(i), w = exp(-f * f / 24.5); s += texture2D(src, vUv + dir * f) * w; t += w; }
      gl_FragColor = s / t; }`
});
const floorMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { tSharp: { value: shKey.sharp.texture }, tSoft: { value: shKey.soft.texture }, tCon: { value: shCon.sharp.texture }, keyMat: { value: shKey.mat }, conMat: { value: shCon.mat }, opacity: { value: 0.4 }, conOn: { value: 1 } },
  vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform sampler2D tSharp, tSoft, tCon; uniform mat4 keyMat, conMat; uniform float opacity, conOn, flOn; uniform sampler2D tFL; uniform vec3 flBox; varying vec3 vW;
    float inside(vec2 uv) { vec2 d = abs(uv - 0.5); return 1.0 - smoothstep(0.43, 0.5, max(d.x, d.y)); }
    void main() {
      vec4 kc = keyMat * vec4(vW, 1.0); vec2 ku = kc.xy * 0.5 + 0.5;
      vec2 sh = texture2D(tSharp, ku).rg, so = texture2D(tSoft, ku).rg;
      float h = so.r > 0.003 ? so.g / so.r : 1.0;          // mean height of the device above this point, along the light
      float k = smoothstep(0.0, 0.42, h);
      float key = mix(sh.r, so.r, k) * mix(1.0, 0.5, k) * inside(ku);
      vec4 cc = conMat * vec4(vW, 1.0); vec2 cu = cc.xy * 0.5 + 0.5;
      vec2 c = texture2D(tCon, cu).rg;
      float ch = c.r > 0.003 ? c.g / c.r : 1.0;
      float con = conOn * c.r * (1.0 - smoothstep(0.0, 0.09, ch)) * inside(cu);
      float a = 1.0 - (1.0 - key) * (1.0 - 0.85 * con);
      float sa = clamp(opacity * a, 0.0, 1.0); vec3 g = vec3(0.0);
      if (flOn > 0.5) { vec2 q = (vW.xz - flBox.xy) / flBox.z; vec2 e = 1.0 - smoothstep(0.6, 1.0, abs(q)); g = texture2D(tFL, q * 0.5 + 0.5).rgb * e.x * e.y * 0.55; }
      float ga = clamp(max(g.r, max(g.g, g.b)), 0.0, 1.0), al = 1.0 - (1.0 - sa) * (1.0 - ga);
      if (al < 0.002) discard;
      gl_FragColor = vec4(g / al, al);
    }`
});
const floor = new T.Mesh(new T.PlaneGeometry(60, 60), floorMat); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const shadowDir = new T.Vector3(0, 1, 0);
let shadowSoft = 10;
function shadowPass(S, dir, ext, blurs) {
  const cam = S.cam, up = Math.abs(dir.y) > 0.98 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0);
  Object.assign(cam, { left: -ext, right: ext, top: ext, bottom: -ext }); cam.updateProjectionMatrix();
  cam.up.copy(up); cam.position.copy(center).addScaledVector(dir, -20); cam.lookAt(center); cam.updateMatrixWorld(true);
  S.mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  renderer.setRenderTarget(S.occ); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
  // each blur is [source, horizontal target, vertical target, radius in texels of the target]
  blurs.forEach(([src, mid, dst, r]) => {
    const n = dst.width, st = Math.max(r, 0.35) / 7 / n;
    shBlur.uniforms.src.value = src.texture; shBlur.uniforms.dir.value.set(st, 0); pass(shBlur, mid);
    shBlur.uniforms.src.value = mid.texture; shBlur.uniforms.dir.value.set(0, st); pass(shBlur, dst);
  });
}
// redraw the silhouettes before a frame is rendered, only when the floor shadow is on
function floorShadow() {
  if (!floor.visible) return;
  const size = box3.getSize(new T.Vector3()), diag = size.length(), desk = roomOn(), ext = (diag * 0.5 + 0.35 + shadowSoft * 0.012) * (desk ? 1.9 : 1); if (desk) room.shell.visible = room.under.visible = false;
  occMat.uniforms.floorY.value = floor.position.y; occMat.uniforms.hRange.value = Math.max(diag * 0.5, 0.2);
  const fv = floor.visible, prevClear = renderer.getClearAlpha(); floor.visible = false; scene.overrideMaterial = occMat;
  const soft = 2 + shadowSoft * 2.2;
  shadowPass(shKey, shadowDir, ext, [[shKey.occ, shKey.a, shKey.sharp, 2.2], [shKey.occ, shKey.b, shKey.soft, soft], [shKey.soft, shKey.b, shKey.soft, soft * 0.6]]);
  const real = floor.material === surfMat;
  if (real || floorMat.uniforms.conOn.value > 0) shadowPass(shCon, new T.Vector3(0, 1, 0), (Math.max(size.x, size.z) * 0.5 + (real ? 0.8 : 0.3)) * (desk ? 1.2 : 1), real ? [[shCon.occ, shCon.a, shCon.sharp, 3.5], [shCon.occ, shCon.b, shCon.soft, 16], [shCon.soft, shCon.b, shCon.soft, 16]] : [[shCon.occ, shCon.a, shCon.sharp, 3.5]]);
  scene.overrideMaterial = null; floor.visible = fv; if (desk) room.shell.visible = room.under.visible = true; renderer.setClearColor(0x000000, prevClear);
}
const depthMat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
const pmrem = new T.PMREMGenerator(renderer);
const center = new T.Vector3();

let state = clone(DEFAULTS);
let dirty = true;
let envRT = null, envKey = '';
let softTex = null;
function softbox() {
  if (softTex) return softTex; const n = 96, d = new Uint8Array(n * n * 4), sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = Math.abs(i / (n - 1) * 2 - 1), v = Math.abs(j / (n - 1) * 2 - 1), e = sm((1 - u) / 0.2) * sm((1 - v) / 0.2), c = 1 - 0.34 * Math.min(1, (u * u + v * v) * 0.62), o = (j * n + i) * 4;
    d[o] = d[o + 1] = d[o + 2] = Math.round(255 * e * c); d[o + 3] = 255;
  }
  softTex = new T.DataTexture(d, n, n, T.RGBAFormat); softTex.magFilter = softTex.minFilter = T.LinearFilter; softTex.needsUpdate = true; return softTex;
}
function buildEnv() {
  const L = state.light, P = LIGHTS[L.preset] || LIGHTS.studio;
  const k = L.preset + '|' + (+L.envRot).toFixed(1);
  if (k === envKey) return; envKey = k;
  const es = new T.Scene();
  const sky = new T.SphereGeometry(20, 48, 24), cols = [];
  const top = new T.Color(P.sky), bot = new T.Color(P.ground), mid = top.clone().lerp(bot, 0.5), p = sky.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; const c = y > 0 ? mid.clone().lerp(top, Math.pow(y, 0.6)) : mid.clone().lerp(bot, Math.pow(-y, 0.6)); cols.push(c.r, c.g, c.b); }
  sky.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  es.add(new T.Mesh(sky, new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true })));
  const grp = new T.Group(); grp.rotation.y = L.envRot * deg; es.add(grp);
  P.panels.forEach(([az, el, w, h, int, col]) => {
    const m = new T.Mesh(new T.PlaneGeometry(w * 1.12, h * 1.12), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(int * 1.12), side: T.DoubleSide, map: softbox(), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    const a = az * deg, e = el * deg;
    m.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(10); m.lookAt(0, 0, 0); grp.add(m);
  });
  const old = envRT; envRT = pmrem.fromScene(es, 0.03); scene.environment = envRT.texture; if (old) old.dispose();
  es.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
}

/* Surface grain: the fine pitted texture of bead-blasted metal and frosted back glass, which only shows up close.
   A tiling map of random pits is laid onto each part from three sides in its own millimetre coordinates, so it
   needs no UVs and keeps the same size on every device; mipmapping fades it smoothly as it gets smaller than a pixel. */
const GRAIN = { metal: { value: 0.6 }, glass: { value: 0.6 }, map: { value: null } };
function makeGrainMap() {
  const N = 512, h = new Float32Array(N * N);
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  // overlapping round pits of mixed sizes, wrapped at the edges so the map tiles
  for (let k = 0; k < 7000; k++) {
    const cx = rnd() * N, cy = rnd() * N, r = 2 + Math.pow(rnd(), 2) * 4, d = 0.35 + rnd() * 0.65, R = Math.ceil(r * 1.6);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const q = (x * x + y * y) / (r * r); if (q > 2.56) continue;
      const ix = ((Math.floor(cx) + x) % N + N) % N, iy = ((Math.floor(cy) + y) % N + N) % N;
      h[iy * N + ix] -= d * Math.exp(-q * 1.6);
    }
  }
  // take away the slow lumps (a wide blur of the same map): what is left is an even field of fine pits
  const wide = Float32Array.from(h), tmp = new Float32Array(N * N), R0 = 9;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < N; y++) { let s = 0; for (let k = -R0; k <= R0; k++) s += wide[y * N + ((k + N) % N)]; for (let x = 0; x < N; x++) { tmp[y * N + x] = s / (2 * R0 + 1); s += wide[y * N + ((x + R0 + 1) % N)] - wide[y * N + ((x - R0 + N) % N)]; } }
    for (let x = 0; x < N; x++) { let s = 0; for (let k = -R0; k <= R0; k++) s += tmp[((k + N) % N) * N + x]; for (let y = 0; y < N; y++) { wide[y * N + x] = s / (2 * R0 + 1); s += tmp[((y + R0 + 1) % N) * N + x] - tmp[((y - R0 + N) % N) * N + x]; } }
  }
  for (let i = 0; i < h.length; i++) h[i] -= wide[i];
  const img = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  let vr = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = (at(x + 1, y) - at(x - 1, y)) * 0.5; vr += d * d; }
  const gs = 127 / (3.4 * Math.sqrt(vr / (N * N)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5, dy = (at(x, y + 1) - at(x, y - 1)) * 0.5, o = (y * N + x) * 4;
    img[o] = clamp(128 - dx * gs, 0, 255); img[o + 1] = clamp(128 - dy * gs, 0, 255); img[o + 2] = 255; img[o + 3] = 255;
  }
  const t = new T.DataTexture(img, N, N, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter;
  t.anisotropy = MAX_ANISO; t.needsUpdate = true; return t;
}
const GRAIN_GLSL = `
varying vec3 vGP; varying vec3 vGN; uniform float uGrain; uniform sampler2D uGrainMap; uniform mat3 normalMatrix;
vec2 grS(vec2 uv) { vec2 a = texture2D(uGrainMap, uv).xy * 2.0 - 1.0, b = texture2D(uGrainMap, mat2(0.8, 0.6, -0.6, 0.8) * uv * 0.637 + 0.31).xy * 2.0 - 1.0; return a * 0.75 + (b * mat2(0.8, 0.6, -0.6, 0.8)) * 0.75; }
`;
function addGrain(m, kind) {
  const glass = kind === 'glass', TILE = glass ? '0.46' : kind === 'key' ? '0.62' : '0.40', AMP = glass ? '0.016' : kind === 'key' ? '0.034' : '0.022';
  m.customProgramCacheKey = () => 'grain-' + kind;
  m.onBeforeCompile = (sh) => {
    if (!GRAIN.map.value) GRAIN.map.value = makeGrainMap();
    sh.uniforms.uGrain = GRAIN[kind] || GRAIN.glass; sh.uniforms.uGrainMap = GRAIN.map;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = position; vGN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GRAIN_GLSL).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uGrain > 0.001) {
        vec3 w = abs(normalize(vGN)); w = pow(w, vec3(4.0)); w /= (w.x + w.y + w.z);
        vec3 p = vGP * ${TILE};
        vec2 sx = grS(p.yz), sy = grS(p.xz), sz = grS(p.xy);
        vec3 g = vec3(0.0, sx.x, sx.y) * w.x + vec3(sy.x, 0.0, sy.y) * w.y + vec3(sz.x, sz.y, 0.0) * w.z;
        vec3 gv = normalMatrix * g; gv -= dot(gv, normal) * normal;
        normal = normalize(normal + gv * uGrain * ${AMP});
        roughnessFactor = clamp(roughnessFactor + length(g) * 0.05 * uGrain, 0.03, 1.0);
      }`);
  };
}

/* Light from the screen. A display is a glowing panel, so it lights whatever it faces: as a MacBook opens, its
   picture washes over the keys, the aluminium and the table in its own colours. Each frame the picture is drawn
   into a small mipmapped texture, and the parts of the base read their light from that rectangle with linearly
   transformed cosines (Heitz, Dupuy, Hill and Neubelt, 2016; table resampled from three.js, MIT), so matte keys
   take a soft wash and metal takes a stretched reflection. The lid also blocks the room light it covers and
   throws its own shadow from a light behind it. */
const LTC_TABLE = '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';
const V3 = () => new T.Vector3();
const SL = {
  rt: new T.WebGLRenderTarget(256, 256, { type: RT_TYPE, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false, stencilBuffer: false }),
  u: { tSL: { value: null }, tLTC: { value: null }, slC: { value: V3() }, slX: { value: V3() }, slY: { value: V3() }, slN: { value: V3() }, slPow: { value: 0 },
    ldC: { value: V3() }, ldX: { value: V3() }, ldY: { value: V3() }, ldOn: { value: 0 }, ldSoft: { value: 0.06 } }
};
SL.u.tSL.value = SL.rt.texture;
if (isGL2) {
  const bin = atob(LTC_TABLE), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const t = new T.DataTexture(new Uint16Array(u8.buffer), 32, 64, T.RGBAFormat, T.HalfFloatType);
  t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; SL.u.tLTC.value = t;
}
const SL_DECL = `
uniform sampler2D tSL, tLTC; uniform vec3 slC, slX, slY, slN, ldC, ldX, ldY; uniform float slPow, ldOn, ldSoft;
vec3 slWP; float slSide;
vec3 slWorld(vec3 v) { return (vec4(v, 0.0) * viewMatrix).xyz; }
// how much of a directional light gets past the lid
float lidShade(vec3 dirV) {
  if (ldOn < 0.5 || slSide < 0.002) return 1.0;
  vec3 d = slWorld(dirV); float dn = -dot(d, slN); if (dn < 1e-4) return 1.0;
  float t = slSide / dn; vec3 h = slWP + d * t - ldC; float lx = length(ldX), ly = length(ldY);
  vec2 q = abs(vec2(dot(h, ldX) / (lx * lx), dot(h, ldY) / (ly * ly))), s = 0.006 + t * ldSoft / vec2(lx, ly);
  vec2 k = 1.0 - smoothstep(1.0 - s, 1.0 + s, q); return 1.0 - k.x * k.y;
}
`;
const SL_FUNC = `
// The screen seen through one reflection lobe: colour times coverage, and the coverage itself.
// p0..p3 are its corners in the lobe's space, where the surface normal is +z.
vec4 slLobe(vec3 p0, vec3 p1, vec3 p2, vec3 p3) {
  vec3 a = normalize(p0), b = normalize(p1), c = normalize(p2), d = normalize(p3);
  vec3 F = LTC_EdgeVectorFormFactor(a, b) + LTC_EdgeVectorFormFactor(b, c) + LTC_EdgeVectorFormFactor(c, d) + LTC_EdgeVectorFormFactor(d, a);
  float l = length(F), f = max((l * l + F.z) / (l + 1.0), 0.0); if (f < 1e-5) return vec4(0.0);
  vec3 ex = p1 - p0, ey = p3 - p0, n = cross(ex, ey); float A = length(n); n /= A; vec3 g = F / l;
  float dp = dot(p0, n), dn = dot(g, n); if (abs(dn) < 1e-3) dn = dn < 0.0 ? -1e-3 : 1e-3;
  vec3 h = g * (dp / dn) - p0;
  float xx = dot(ex, ex), xy = dot(ex, ey), yy = dot(ey, ey), hx = dot(h, ex), hy = dot(h, ey), D = xx * yy - xy * xy;
  vec2 uv = clamp(vec2(yy * hx - xy * hy, xx * hy - xy * hx) / D, 0.0, 1.0);
  float lod = clamp(0.5 * log2(PI * dp * dp * 65536.0 / A) - 0.6, 0.0, 7.0), o = exp2(lod) / 512.0;
  vec3 col = texture2DLodEXT(tSL, uv + vec2(-o, -o), lod).rgb + texture2DLodEXT(tSL, uv + vec2(o, -o), lod).rgb + texture2DLodEXT(tSL, uv + vec2(-o, o), lod).rgb + texture2DLodEXT(tSL, uv + vec2(o, o), lod).rgb;
  return vec4(col * 0.25 * f, f);
}
`;
const SL_MAIN = `
if (ldOn > 0.5 && slSide > 0.002) {
  vec3 N = slWorld(geometry.normal), V = slWorld(geometry.viewDir), T0 = V - N * dot(V, N), T1 = dot(T0, T0) > 1e-7 ? normalize(T0) : normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), T2 = -cross(N, T1);
  mat3 W = transposeMat3(mat3(T1, T2, N));
  vec3 p0 = W * (slC - slX - slY - slWP), p1 = W * (slC + slX - slY - slWP), p2 = W * (slC + slX + slY - slWP), p3 = W * (slC - slX + slY - slWP);
  vec4 dif = slLobe(p0, p1, p2, p3);
  vec2 lu = vec2(clamp(material.roughness, 0.04, 1.0), sqrt(1.0 - clamp(dot(N, V), 0.0, 1.0))) * (31.0 / 32.0) + 0.5 / 32.0; lu.y *= 0.5;
  vec4 la = texture2D(tLTC, lu), lb = texture2D(tLTC, lu + vec2(0.0, 0.5));
  mat3 Mi = mat3(vec3(la.x, 0.0, la.y), vec3(0.0, 1.0, 0.0), vec3(la.z, 0.0, la.w));
  vec4 spc = slLobe(Mi * p0, Mi * p1, Mi * p2, Mi * p3);
  vec3 fr = material.specularColor * lb.x + (vec3(1.0) - material.specularColor) * lb.y;
  float bd = 1.0 - min(1.0, dif.w * 1.1), bs = 1.0 - min(1.0, spc.w * 1.06);
  reflectedLight.indirectDiffuse *= bd; reflectedLight.indirectSpecular *= bs;
  #ifdef USE_CLEARCOAT
    clearcoatSpecular *= bs;
  #endif
  reflectedLight.directDiffuse += dif.rgb * material.diffuseColor * slPow; reflectedLight.directSpecular += (spc.rgb * fr + dif.rgb * material.specularColor * metalnessFactor * 0.4) * slPow;
}
`;
// Multisampling shades an edge pixel once, at its middle, even where the part only touches a corner of it. There the
// surface direction is a guess from beyond the part, which draws dark dots along thin rounded edges. Reading it from
// inside the covered corner instead ("centroid") keeps those edges clean.
function cleanEdges(m) {
  if (!isGL2) return;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey, fix = (src, chunk, names) => { let c = T.ShaderChunk[chunk]; names.forEach((v) => { c = c.replace(v, 'centroid ' + v); }); return src.replace(`#include <${chunk}>`, c); };
  m.customProgramCacheKey = () => 'ce-' + key.call(m);
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.vertexShader = fix(sh.vertexShader, 'normal_pars_vertex', ['varying vec3 vNormal;']).replace('varying vec3 vViewPosition;', 'centroid varying vec3 vViewPosition;');
    sh.fragmentShader = fix(sh.fragmentShader, 'normal_pars_fragment', ['varying vec3 vNormal;']).replace('varying vec3 vViewPosition;', 'centroid varying vec3 vViewPosition;');
  };
}
const DIR_INFO = 'getDirectionalLightInfo( directionalLight, geometry, directLight );';
// little light reaches the bottom of the gaps between keys: parts darken from height hi down to lo (mm below the deck)
function addDepthShade(m, lo, hi, least) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => 'ds' + [lo, hi, least] + key.call(m);
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.vertexShader = need(need(sh.vertexShader, '#include <common>', '#include <common>\nvarying float vDeep;'), '#include <begin_vertex>', '#include <begin_vertex>\nvDeep = position.z;');
    sh.fragmentShader = need(need(sh.fragmentShader, '#include <common>', '#include <common>\nvarying float vDeep;'), '#include <output_fragment>', `outgoingLight *= mix(${least.toFixed(3)}, 1.0, smoothstep(${lo.toFixed(3)}, ${hi.toFixed(3)}, vDeep));\n#include <output_fragment>`);
  };
}
function addScreenLight(m) {
  if (!isGL2) return;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => 'sl-' + key.call(m);
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); Object.assign(sh.uniforms, SL.u);
    let f = need(sh.fragmentShader, '#include <common>', '#include <common>\n' + SL_DECL);
    f = need(f, '#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + SL_FUNC);
    f = need(f, '#include <lights_fragment_begin>', 'slWP = cameraPosition + slWorld(-vViewPosition); slSide = dot(slWP - slC, slN);\n' +
      need(T.ShaderChunk.lights_fragment_begin, DIR_INFO, DIR_INFO + ' directLight.color *= lidShade(directLight.direction);'));
    sh.fragmentShader = need(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + SL_MAIN);
  };
}
// a laptop's display wakes as the lid leaves the base
const lidWake = () => (inst && inst.lid ? (() => { const x = clamp((state.device.lid - 0.5) / 7, 0, 1); return x * x * (3 - 2 * x); })() : 1);

// Light the screen throws on the table: summed over the picture for a small map of the floor round the device,
// with the base of a laptop standing in the way.
const FL = { rt: new T.WebGLRenderTarget(192, 192, { type: RT_TYPE, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false }), u: { tFL: { value: null }, flBox: { value: new T.Vector3(0, 0, 1) }, flOn: { value: 0 } } };
FL.u.tFL.value = FL.rt.texture;
const floorGlowMat = passMat(`
uniform sampler2D tSL; uniform vec3 slC, slX, slY, slN, flBox, bx; uniform float slPow, fy; uniform mat4 wToB; varying vec2 vUv;
void main() {
  vec3 P = vec3(flBox.x + (vUv.x * 2.0 - 1.0) * flBox.z, fy, flBox.y + (vUv.y * 2.0 - 1.0) * flBox.z), a = (wToB * vec4(P, 1.0)).xyz, s = vec3(0.0);
  const int NX = 12, NY = 9; float cell = 4.0 * length(slX) * length(slY) / float(NX * NY);
  for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) {
    vec2 g = (vec2(float(i), float(j)) + 0.5) / vec2(float(NX), float(NY));
    vec3 Q = slC + slX * (g.x * 2.0 - 1.0) + slY * (g.y * 2.0 - 1.0), L = Q - P; float r2 = max(dot(L, L), cell);
    float w = max(L.y, 0.0) * max(-dot(slN, L), 0.0) / (r2 * r2 * 3.14159265) * cell; if (w <= 0.0) continue;
    if (bx.y > 0.0) {
      vec3 d = (wToB * vec4(Q, 1.0)).xyz - a; vec2 iv = 1.0 / vec2(abs(d.x) < 1e-3 ? 1e-3 : d.x, abs(d.z) < 1e-3 ? 1e-3 : d.z);
      vec2 t1 = (-bx.xz - a.xz) * iv, t2 = (bx.xz - a.xz) * iv, lo = min(t1, t2), hi = max(t1, t2); float tn = max(lo.x, lo.y), tf = min(hi.x, hi.y);
      if (tn < tf && tf > 0.0 && tn < 1.0) { tn = max(tn, 0.0); float so = 0.6 + 15.0 * tn; w *= smoothstep(-so, so, a.y + d.y * tn - bx.y); }
    }
    s += texture2DLodEXT(tSL, g, 4.6).rgb * w;
  }
  gl_FragColor = vec4(s * slPow, 1.0);
}`, Object.assign({ bx: { value: V3() }, fy: { value: 0 }, wToB: { value: new T.Matrix4() } }, SL.u, FL.u));

Object.assign(floorMat.uniforms, FL.u);
function screenLight() {
  const U = SL.u, d = state.device, D = DEVICES[inst.type], glow = floor.visible, flatNow = !inst.fold || d.fold > 176;
  const pow = isGL2 && !D.photo && flatNow ? state.light.screen * lidWake() : 0, lid = inst.lidRect;
  U.slPow.value = pow; U.ldOn.value = lid ? 1 : 0; FL.u.flOn.value = pow > 0 && glow ? 1 : 0;
  if (!isGL2 || (!lid && !(pow > 0 && glow))) return;
  const m = inst.screen.matrixWorld, X = U.slX.value.setFromMatrixColumn(m, 0).multiplyScalar(inst.sw / 2), Y = U.slY.value.setFromMatrixColumn(m, 1).multiplyScalar(inst.sh / 2);
  U.slC.value.setFromMatrixPosition(m); U.slN.value.setFromMatrixColumn(m, 2).normalize();
  if (inst.uvLand) { const t = X.clone(); X.copy(Y); Y.copy(t).negate(); }   // u runs up the side, v runs to the left
  if (lid) {
    const L = inst.lid.matrixWorld, [hw, hh, cy] = lid;
    U.ldC.value.set(0, cy, 0).applyMatrix4(L); U.ldX.value.setFromMatrixColumn(L, 0).multiplyScalar(hw); U.ldY.value.setFromMatrixColumn(L, 1).multiplyScalar(hh);
    U.ldSoft.value = 0.03 + state.light.soft * 0.0035;
  }
  if (pow <= 0) return;
  pass(inst.mats.screen, SL.rt);
  if (!glow) return;
  const s = box3.getSize(new T.Vector3()), G = floorGlowMat.uniforms;
  FL.u.flBox.value.set(center.x, center.z, Math.max(s.x, s.z) * 0.5 + 2.4);
  G.fy.value = floor.position.y; G.wToB.value.copy(inst.model.matrixWorld).invert();
  if (inst.baseBox) G.bx.value.fromArray(inst.baseBox); else G.bx.value.set(0, 0, 0);
  pass(floorGlowMat, FL.rt);
}

/* Surfaces. Instead of a shadow on the backdrop, the device can stand on a real table: polished marble, dark
   stone, or a gloss sheet in the backdrop's own colour. The table is lit by the same lights and room as the
   device, takes its shadow and the light of its screen, mirrors it (softer the further it is from the table, as
   polished stone does), mirrors the backdrop, and fades into the backdrop towards the horizon. */
const SURFACES = { none: { label: 'None' }, shadow: { label: 'Shadow' }, marble: { label: 'Marble', rough: 0.2, gain: 1, tone: 0.98 }, stone: { label: 'Stone', rough: 0.46, gain: 1, tone: 0.42 }, gloss: { label: 'Gloss', rough: 0.07, gain: 1.25, tone: 0.96 }, walnut: { label: 'Walnut', rough: 0.34, gain: 1, tone: 1.15 }, desk: { label: 'Desk', rough: 0.34, gain: 1, tone: 1 } };
// how much light a level table gets from a lighting preset, so white marble sits just under white in every one of them
function tableLight(P) { const sky = luminance(P.sky) ** 2.2; return P.panels.reduce((s, [, e, w, h, k]) => s + k * Math.max(Math.sin(e * deg), 0) * w * h / 100 / Math.PI, sky) + P.key.int * Math.sin(P.key.el * deg); }
const surfaceOn = () => isGL2 && !!SURFACES[state.surface.type] && SURFACES[state.surface.type].rough !== undefined && !(inst && DEVICES[inst.type].photo);
const mipRT = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, Object.assign({ type: RT_TYPE, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, stencilBuffer: false }, o));
RT.raw = new T.WebGLRenderTarget(4, 4, { type: RT_TYPE, stencilBuffer: true, samples: isGL2 ? 4 : 0 }); RT.refl = mipRT(4, 4, { depthBuffer: false }); RT.hgt = mipRT(4, 4, { type: T.UnsignedByteType }); RT.bg = mipRT(256, 144, { depthBuffer: false });
const bgMat = passMat('uniform sampler2D tBgImg; uniform vec2 res; uniform float aspect;\n' + BG_GLSL + '\nvarying vec2 vUv; void main(){ gl_FragColor = bgMode == 4 ? vec4(0.0) : vec4(pow(max(bgColor(vUv), 0.0), vec3(2.2)), 1.0); }',
  Object.fromEntries(['tBgImg', 'res', 'aspect', 'bgMode', 'bg1', 'bg2', 'bgAngle', 'bgBlur', 'bgAspect', 'bgDim', 'mvKind', 'mvDark', 'mvAmt', 'mvLoop', 'mvTurn', 'mvN', 'mvA', 'mvB', 'mvC', 'mvD'].map((k) => [k, finalMat.uniforms[k]])));
// the stones are painted once by the graphics card, as tiles that repeat without a seam
const stoneMat = passMat(`
uniform int kind; varying vec2 vUv;
vec2 hsh(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0; }
float gn(vec2 p, float per) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(dot(hsh(a), f), dot(hsh(vec2(b.x, a.y)), f - vec2(1.0, 0.0)), u.x), mix(dot(hsh(vec2(a.x, b.y)), f - vec2(0.0, 1.0)), dot(hsh(b), f - 1.0), u.x), u.y); }
float fbm(vec2 p, float per) { float s = 0.0, a = 0.6; for (int i = 0; i < 6; i++) { s += a * gn(p, per); p = p * 2.0 + 17.0; per *= 2.0; a *= 0.52; } return s; }
float gn2(vec2 p, vec2 per) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(dot(hsh(a), f), dot(hsh(vec2(b.x, a.y)), f - vec2(1.0, 0.0)), u.x), mix(dot(hsh(vec2(a.x, b.y)), f - vec2(0.0, 1.0)), dot(hsh(b), f - 1.0), u.x), u.y); }
float vein(float v, float w) { return 1.0 - smoothstep(0.0, w, abs(v)); }
void main() {
  vec2 p = vUv * 3.0; vec3 c; float r;
  if (kind == 0) {
    vec2 w = vec2(fbm(p + 3.0, 3.0), fbm(p + 8.0, 3.0)), q = p + w * 1.15; vec2 d = vec2(q.x + 2.0 * q.y, q.y * 1.0 - 2.0 * q.x);
    float cloud = fbm(q + 5.0, 3.0), m1 = smoothstep(-0.05, 0.4, fbm(p + 11.0, 3.0)), m2 = smoothstep(0.0, 0.45, fbm(p * 2.0 + 4.0, 6.0));
    float a = vein(fbm(q + 13.0, 3.0) + 0.02, 0.055) * m1, b = vein(fbm(d * 1.0 + 7.0, 3.0), 0.03) * m2 * 0.7, e = vein(fbm(q * 3.0 + 2.0, 9.0), 0.022) * m2 * m1 * 0.8;
    float soft = vein(fbm(q + 13.0, 3.0) + 0.02, 0.32) * m1;
    c = mix(vec3(0.945, 0.944, 0.94), vec3(0.86, 0.865, 0.875), smoothstep(-0.1, 0.6, cloud));
    c = mix(c, vec3(0.79, 0.80, 0.82), soft * 0.42); c = mix(c, vec3(0.50, 0.515, 0.54), clamp(a * 0.72 + b * 0.5 + e * 0.4, 0.0, 0.85));
    r = 0.5 + 0.5 * clamp(a + b, 0.0, 1.0);
  } else if (kind == 2) {
    // walnut, four boards wide: growth rings drawn out along the board, a slow change of tone, and fine open pores
    float bd = floor(vUv.y * 4.0), fy = fract(vUv.y * 4.0), id = hsh(vec2(bd, 3.0)).x; vec2 q = vec2(vUv.x + id * 0.7, vUv.y);
    float warp = gn2(q * vec2(2.0, 8.0) + bd * 3.0, vec2(2.0, 8.0)) * 0.9 + gn2(q * vec2(5.0, 24.0), vec2(5.0, 24.0)) * 0.3, ring = vUv.y * 30.0 + warp * 4.6 + id * 5.0, g = 0.5 + 0.5 * sin(ring * 6.2831853), late = pow(g, 3.0);
    float fine = gn2(q * vec2(10.0, 420.0), vec2(10.0, 420.0)), pore = smoothstep(0.26, 0.5, gn2(q * vec2(46.0, 620.0) + 7.0, vec2(46.0, 620.0))), tone = gn2(q * vec2(3.0, 5.0) + 2.0, vec2(3.0, 5.0));
    c = mix(vec3(0.500, 0.366, 0.268), vec3(0.310, 0.212, 0.150), clamp(late * 0.62 + tone * 0.55 + 0.12 + id * 0.16, 0.0, 1.0)); c *= 1.0 + fine * 0.16; c = mix(c, vec3(0.17, 0.11, 0.075), pore * 0.55);
    c *= mix(0.55, 1.0, smoothstep(0.0, 0.006, min(fy, 1.0 - fy))); r = clamp(0.45 + fine * 0.5 + pore * 0.4 - late * 0.1, 0.0, 1.0);
  } else {
    vec2 w = vec2(fbm(p * 2.0 + 3.0, 6.0), fbm(p * 2.0 + 8.0, 6.0)), q = p * 2.0 + w * 0.8;
    float big = fbm(q, 6.0), mid = fbm(q * 4.0 + 5.0, 24.0), fine = gn(p * 90.0, 270.0) * 0.6 + gn(p * 170.0, 510.0) * 0.5, chip = smoothstep(0.42, 0.6, gn(p * 40.0, 120.0) + mid * 0.5);
    float v = 0.27 + big * 0.045 + mid * 0.05 + fine * 0.05 + chip * 0.06;
    // cut into slabs laid in a running bond, each a slightly different tone, with a fine dark joint and a worn edge
    vec2 g = vUv * vec2(2.0, 3.0); g.x += mod(floor(g.y), 2.0) * 0.5; vec2 id = floor(vec2(mod(g.x, 2.0), g.y)), f = fract(g), e = min(f, 1.0 - f) * vec2(260.0, 173.0);
    float j = min(e.x, e.y); v += (hsh(id + 3.0).x) * 0.022; v *= mix(0.25, 1.0, smoothstep(0.5, 0.95, j)); v += 0.05 * (1.0 - smoothstep(0.0, 1.6, abs(j - 1.7)));
    c = vec3(v) * vec3(0.97, 0.985, 1.03); r = clamp(0.5 + mid * 0.8 - chip * 0.3, 0.0, 1.0);
  }
  gl_FragColor = vec4(c, r);
}`, { kind: { value: 0 } });
// one stray glint of the main light can be a thousand times brighter than anything round it; blurred, it would smear
// into a white patch on the table, so the mirrored picture is capped before it is softened
const capMat = passMat('uniform sampler2D tA; varying vec2 vUv; void main(){ vec4 c = texture2D(tA, vUv); bool ok = c.r + c.g + c.b < 1e6 && c.a == c.a; gl_FragColor = ok ? vec4(clamp(c.rgb, 0.0, 9.0), c.a) : vec4(0.0, 0.0, 0.0, 1.0); }', { tA: { value: null } });
const stoneTex = {};
function stone(k) {
  if (stoneTex[k]) return stoneTex[k].texture;
  const n = Math.min(2048, MAX_TEX), rt = mipRT(n, n, { type: T.UnsignedByteType, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: MAX_ANISO });
  stoneMat.uniforms.kind.value = { marble: 0, walnut: 2 }[k] ?? 1; pass(stoneMat, rt); stoneTex[k] = rt; return rt.texture;
}
const SU = {
  tSurf: { value: blankTex }, uTile: { value: 1 }, uFlat: { value: 0 }, uRough: { value: 0.2 }, uGain: { value: 1 }, uDif: { value: 1 }, uGlow: { value: 1 }, uRefl: { value: 1 }, uFade: { value: new T.Vector2(4, 10) }, uCtr: { value: new T.Vector2() }, uShade: { value: 1 }, uDesk: { value: new T.Vector4() }, uRoom: { value: new T.Vector4(0, 0, 0, 1) }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSun: { value: 0 },
  uTurn: TURN, tRefl: { value: RT.refl.texture }, tHgt: { value: RT.hgt.texture }, tBG: { value: RT.bg.texture }, uRes: { value: new T.Vector2() }, uVP: { value: new T.Matrix4() }, uPS: { value: 1 }, uHR: { value: 1 },
  tSharp: { value: shKey.sharp.texture }, tSoft: { value: shKey.soft.texture }, tCon: { value: shCon.sharp.texture }, tWide: { value: shCon.soft.texture }, keyMat: { value: shKey.mat }, conMat: { value: shCon.mat }
};
const surfMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0, transparent: true });
surfMat.customProgramCacheKey = () => 'diora-surface';
surfMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, SU, FL.u);
  sh.vertexShader = need(need(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vFW;'), '#include <begin_vertex>', '#include <begin_vertex>\nvFW = (modelMatrix * vec4(position, 1.0)).xyz;');
  let f = need(sh.fragmentShader, '#include <common>', `#include <common>
    varying vec3 vFW; uniform sampler2D tSurf, tRefl, tHgt, tBG, tSharp, tSoft, tCon, tWide, tFL; uniform mat4 keyMat, conMat, uVP; uniform vec3 flBox; uniform vec2 uFade, uCtr, uRes;
    uniform float uTurn, uTile, uFlat, uRough, uGain, uDif, uGlow, uRefl, uShade, uPS, uHR, flOn;
    uniform vec4 uDesk, uRoom; uniform vec3 uSunDir; uniform float uSun;
    // how much sun reaches this spot: the ray back to the sun has to pass one of the window's panes
    float sfSun() {
      vec3 p = (vFW - uRoom.xyz) / uRoom.w, d = uSunDir; if (d.z > -0.02) return 0.0; float t = (WIN_Z - p.z) / d.z; vec2 h = p.xy + d.xy * t; float s = 5.0 + t * 0.016, k = 0.0;
      for (int i = 0; i < 3; i++) { float cx = (float(i) - 1.0) * WIN_STEP; vec2 e = vec2(WIN_HALF, 0.0); float ix = smoothstep(-s, s, e.x - abs(h.x - cx)); k += ix * (smoothstep(-s, s, h.y - WIN_LO) * smoothstep(-s, s, WIN_MID - h.y) + smoothstep(-s, s, h.y - WIN_MID2) * smoothstep(-s, s, WIN_HI - h.y)); } return k; }
    float sfIn(vec2 uv) { vec2 d = abs(uv - 0.5); return 1.0 - smoothstep(0.43, 0.5, max(d.x, d.y)); }
    float sfKey() { vec2 u = (keyMat * vec4(vFW, 1.0)).xy * 0.5 + 0.5, s = texture2D(tSharp, u).rg, o = texture2D(tSoft, u).rg;
      float h = o.r > 0.003 ? o.g / o.r : 1.0, k = smoothstep(0.0, 0.42, h); return mix(s.r, o.r, k) * mix(1.0, 0.72, k) * sfIn(u); }
    float sfRoom() { vec2 u = (conMat * vec4(vFW, 1.0)).xy * 0.5 + 0.5, c = texture2D(tCon, u).rg, w = texture2D(tWide, u).rg; float e = sfIn(u);
      float near = c.r * (1.0 - smoothstep(0.0, 0.09, c.r > 0.003 ? c.g / c.r : 1.0)), wide = w.r * (1.0 - smoothstep(0.02, 0.7, w.r > 0.003 ? w.g / w.r : 1.0));
      return (1.0 - 0.8 * near * e) * (1.0 - 0.62 * wide * e); }
    vec3 sfMirror(vec3 env, float rough) {
      vec2 uv = gl_FragCoord.xy / uRes, m = vec2(1.0 - uv.x, uv.y); vec3 V = normalize(cameraPosition - vFW);
      vec4 c = uVP * vec4(-V.x, V.y, -V.z, 0.0); vec2 b = clamp(c.xy / max(c.w, 1e-3) * 0.5 + 0.5, 0.0, 1.0);
      vec4 bg = texture2DLodEXT(tBG, mix(vec2(0.5, 0.9), b, smoothstep(0.0, 0.25, c.w)), 1.5 + rough * 7.0); vec3 room = mix(env, bg.rgb, bg.a * 0.72);
      vec2 hh = texture2DLodEXT(tHgt, m, 1.5).rg; float h = hh.r > 0.004 ? hh.g / hh.r * uHR : 0.0;
      float far = h / max(V.y, 0.12), rad = rough * rough * far * 0.95 * uPS / max(length(cameraPosition - vFW) + far, 0.1) / uRes.y, px = rad * uRes.y * 0.5, lod = clamp(log2(max(px / 1.6, 1.0)), 0.0, 6.0);
      vec4 s = vec4(0.0); for (int i = 0; i < 14; i++) { float r = sqrt((float(i) + 0.5) / 14.0) * rad, a = float(i) * 2.39996323 + uTurn * 6.2831853; s += texture2DLodEXT(tRefl, m + vec2(cos(a) * uRes.y / uRes.x, sin(a)) * r, lod); } s /= 14.0; s.rgb *= mix(0.42, 1.0, smoothstep(0.0, 7.0 * uTile / 520.0, h));
      return room * (1.0 - clamp(s.a, 0.0, 1.0)) + s.rgb;
    }`);
  f = need(f, '#include <map_fragment>', `vec4 sfT = texture2D(tSurf, vFW.xz / uTile); if (uFlat < 0.5) diffuseColor.rgb = pow(sfT.rgb, vec3(2.2)); else sfT.a = 0.5;
    diffuseColor.a = 1.0 - smoothstep(uFade.x, uFade.y, length(vFW.xz - uCtr)); if (uDesk.z > 0.0) { vec2 e = abs(vFW.xz - uDesk.xy) - uDesk.zw; if (max(e.x, e.y) > 0.0) discard; diffuseColor.a = 1.0; } if (diffuseColor.a < 0.002) discard;`);
  f = need(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(uRough * (0.8 + 0.4 * sfT.a), 0.03, 1.0);');
  f = need(f, '#include <lights_fragment_begin>', 'float sfK = 1.0 - uShade * sfKey(); if (uSun > 0.5) sfK *= sfSun(); float sfA = mix(1.0, sfRoom(), uShade);\n' + need(T.ShaderChunk.lights_fragment_begin, DIR_INFO, DIR_INFO + ' if (UNROLLED_LOOP_INDEX == 0) directLight.color *= sfK; else directLight.color *= sfA;'));
  f = need(f, '#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance = sfMirror(getIBLRadiance(geometry.viewDir, geometry.normal, max(material.roughness, 0.36)), material.roughness);');
  f = need(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>
    { vec3 tn = texture2DLodEXT(tBG, vec2(0.5), 9.0).rgb; float tl = max(dot(tn, vec3(0.2126, 0.7152, 0.0722)), 0.02); reflectedLight.indirectDiffuse *= sfA * mix(vec3(1.0), clamp(tn / tl, 0.5, 1.6), 0.45);
      reflectedLight.directDiffuse *= uDif; reflectedLight.indirectDiffuse *= uDif; reflectedLight.directSpecular *= uDif * (uDesk.z > 0.0 ? 0.2 : 1.0); reflectedLight.indirectSpecular *= uGain * uRefl;
      if (flOn > 0.5) { vec2 q = (vFW.xz - flBox.xy) / flBox.z, e = 1.0 - smoothstep(0.6, 1.0, abs(q)); reflectedLight.directDiffuse += texture2D(tFL, q * 0.5 + 0.5).rgb * e.x * e.y * diffuseColor.rgb * uGlow; } }`);
  sh.fragmentShader = f.replace(/WIN_(\w+)/g, (m, k) => ({ Z: ROOM.wall, STEP: ROOM.step, HALF: ROOM.pane, LO: ROOM.lo, MID: ROOM.mid - 14, MID2: ROOM.mid + 14, HI: ROOM.hi }[k]).toFixed(1));
};
/* The desk by a window. A small room built in millimetres round the device, at the device's own scale: a walnut desk, a
   window with a view, a lamp and a few things that would be there. The things keep their distance from whatever stands on
   the desk. The room only exists once it has been asked for. */
const ROOM = { wall: -360, lo: 46, mid: 905, hi: 1330, pane: 268, step: 590, back: 344, front: 560, half: 1050 }, ROOM_TONE = { day: 1.12, gold: 0.98, night: 0.5 };
const roomOn = () => !!room && room.group.visible;
let room = null;
// what is outside, painted soft because it is far out of focus
function drawView(time) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); let q = 7; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  const sky = { day: ['#5f9fe0', '#a9d0f2', '#e6f1f8'], gold: ['#7f86ad', '#f3b183', '#ffdca6'], night: ['#0a1020', '#141d33', '#27314a'] }[time], g = x.createLinearGradient(0, 0, 0, H * 0.7); sky.forEach((k, i) => g.addColorStop(i / 2, k)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const puff = (u, v, r, col, a) => { const p = x.createRadialGradient(u, v, 0, u, v, r); p.addColorStop(0, rgba(col, a)); p.addColorStop(0.55, rgba(col, a * 0.55)); p.addColorStop(1, rgba(col, 0)); x.fillStyle = p; x.fillRect(u - r, v - r, 2 * r, 2 * r); };
  if (time === 'day') for (let i = 0; i < 46; i++) { const k = Math.floor(i / 9), u = [130, 380, 640, 860, 1010][k % 5]; puff(u + (R() - 0.5) * 210, 70 + k * 26 + (R() - 0.5) * 40, 26 + R() * 46, '#ffffff', 0.34); }
  if (time === 'gold') { puff(300, 268, 330, '#ffe6b0', 0.95); puff(300, 262, 80, '#fffbe8', 1); for (let i = 0; i < 22; i++) { x.save(); x.translate(R() * W, 60 + R() * 130); x.scale(1, 0.16); puff(0, 0, 70 + R() * 130, i % 2 ? '#ffc7a0' : '#8d83ad', 0.4); x.restore(); } }
  // two rows of roofs, then trees
  [[250, 70, { day: '#a9bccb', gold: '#d9a184', night: '#161d2e' }], [292, 88, { day: '#8ea2ad', gold: '#a87263', night: '#101524' }]].forEach(([y, h, col], row) => { let u = -20; while (u < W) { const w = 34 + R() * 74, t = y - R() * h; x.fillStyle = col[time]; x.fillRect(u, t, w, H - t); if (time !== 'day') for (let k = 0; k < 9; k++) if (R() < (time === 'night' ? 0.62 : 0.16)) { x.fillStyle = rgba(R() < 0.75 ? '#ffc878' : '#cfe2ff', time === 'night' ? 0.85 : 0.5); x.fillRect(u + 5 + R() * (w - 14), t + 8 + R() * 90, 5, 7); } u += w + (row ? 4 : 0) + R() * 12; } });
  const leaf = { day: ['#6f9a58', '#86ad63', '#567f4a'], gold: ['#6d5a3f', '#8d6c42', '#503f34'], night: ['#0b1118', '#0f1720', '#090d14'] }[time];
  for (let i = 0; i < 150; i++) { const u = R() * W, v = 372 + R() * 150 - 60 * Math.max(0, Math.cos((u / W - 0.08) * 9)) * R(); puff(u, v, 30 + R() * 44, leaf[i % 3], 0.85); }
  // out of focus: down to a small picture and up again; at night the lamps stay as clean discs, as they do through a lens
  const s = document.createElement('canvas'), n = 170; s.width = n; s.height = n / 2; let y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, n, n / 2); if (time !== 'night') return makeTex(s);
  x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, W, H);
  for (let i = 0; i < 96; i++) { const r = 4 + R() * 11, u = R() * W, v = 214 + R() * 150, col = ['#ffb45e', '#ff8a5c', '#ffd9a0', '#8fb8ff', '#ff5f6d', '#7ef0d0'][Math.floor(R() * R() * 6)]; x.fillStyle = rgba(col, 0.16 + R() * 0.4); x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); x.strokeStyle = rgba(col, 0.3); x.lineWidth = 1.4; x.stroke(); }
  return makeTex(c);
}
const views = {};
/* The glass. The view lies far behind it, so it shifts as the camera moves. On a rainy night beads sit on the pane and
   some run down it, each one a small lens that shows the view upside down; they fall in time with the film. */
const glassMat = new T.ShaderMaterial({ toneMapped: false, uniforms: { tView: { value: null }, gain: { value: 1 }, rain: { value: 0 }, turn: { value: 0 }, eye: { value: new T.Vector3() }, laps: { value: 1 } },
  vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tView; uniform float gain, rain, turn, laps; uniform vec3 eye; varying vec3 vP;
    float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    // a bead: which way its surface leans, and how much of it covers this spot
    vec3 bead(vec2 d, float r) { float l = length(d) / r; return vec3(d / r, 1.0 - smoothstep(0.82, 1.0, l)); }
    vec3 rest(vec2 p, float cell, float seed) { vec2 i = floor(p / cell), f = p - (i + 0.5) * cell; vec2 o = (vec2(h1(i + seed), h1(i + seed + 7.0)) - 0.5) * cell * 0.6; float s = h1(i + seed + 13.0); return s < 0.42 ? vec3(0.0) : bead((f - o) * vec2(1.0, 0.86), cell * mix(0.08, 0.24, s * s)); }
    vec3 run(vec2 p, float w, float tall, float seed) {
      float col = floor(p.x / w), hs = h1(vec2(col, seed)), n = laps * (hs < 0.4 ? 1.0 : hs < 0.8 ? 2.0 : 3.0), yy = p.y / tall + n * turn + hs * 7.0, row = floor(yy), f = fract(yy), k = h1(vec2(col, row + seed)); if (k < 0.35) return vec3(0.0);
      float cx = (col + 0.5 + (k - 0.67) * 0.7) * w + sin(p.y * 0.045 + k * 20.0) * w * 0.07, at = 0.2 + 0.35 * k, r = w * mix(0.13, 0.2, hs); vec2 d = vec2(p.x - cx, (f - at) * tall); vec3 b = bead(d * vec2(1.0, d.y > 0.0 ? 0.62 : 1.0), r);
      // the wet track above it, breaking up into small beads
      float tr = smoothstep(at, at + 0.02, f) * (1.0 - smoothstep(at + 0.2, 0.98, f)); vec2 td = vec2(p.x - cx, mod(p.y, r * 2.1) - r * 1.05); vec3 t = bead(td, r * 0.42 * tr + 0.001); t.z *= tr; return b.z > t.z ? b : t; }
    vec3 view(vec2 o, float lod) { vec3 d = vP + vec3(0.0) - eye; vec2 at = vP.xy + d.xy / min(d.z, -1.0) * -1500.0; vec2 uv = vec2(at.x / 3900.0 + 0.5, 0.385 + (at.y - eye.y) / 1950.0) + o; vec3 c = texture2D(tView, clamp(uv, 0.004, 0.996), lod).rgb; return c; }
    void main() {
      vec3 c = view(vec2(0.0), 0.0);
      if (rain > 0.5) {
        vec2 p = vP.xy; vec3 a = rest(p, 13.0, 1.0), b = rest(p + 5.0, 29.0, 4.0), d = run(p, 46.0, 420.0, 2.0), e = run(p + 17.0, 71.0, 610.0, 9.0); vec3 k = e.z > 0.01 ? e : d.z > 0.01 ? d : b.z > 0.01 ? b : a;
        c = mix(c, vec3(0.05, 0.066, 0.1), 0.18); if (k.z > 0.01) { vec3 w = view(-k.xy * vec2(0.16, 0.24), 0.0); float l = length(k.xy); w = w * mix(1.35, 0.4, smoothstep(0.35, 1.0, l)) + vec3(0.55, 0.62, 0.75) * pow(max(0.0, 1.0 - length(k.xy - vec2(-0.32, 0.42)) * 2.6), 2.0) * 0.5; c = mix(c, w, k.z); }
      }
      gl_FragColor = vec4(c * gain, 1.0);
    }` });
function leafGeo(len, wid, droop, curl) {
  const g = new T.PlaneGeometry(1, 1, 6, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, w = wid * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v, 0.001, 0.999), 0.72)), 0.85), a = droop * v; p.setXYZ(i, u * w / 2, len * v * Math.cos(a * 0.62), len * v * Math.sin(a * 0.62) + Math.abs(u) * w * curl * (1 - v * 0.4)); }
  g.computeVertexNormals(); return g;
}
function buildRoom() {
  const S = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: 0.8, metalness: 0 }, o)), group = new T.Group(), shell = new T.Group(), props = new T.Group(), under = new T.Group(); group.add(shell, under, props);
  const add = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; }, box = (w, h, d, r = 1.2) => slab(w, h, d, r, Math.min(r, 1.2), 2, 6, 3), mv = (g, x, y, z, rx = 0, ry = 0, rz = 0) => [g, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1))];
  const mat = { wall: S({ color: 0xcfc6b8, roughness: 0.95 }), trim: S({ color: 0xe8e4dc, roughness: 0.5 }), wood: S({ map: null, color: 0xffffff, roughness: 0.5 }), dark: S({ color: 0x2a211b }), cloth: S({ color: 0xe9e2d6, roughness: 1, side: T.DoubleSide, emissive: 0xe9dfcf, emissiveIntensity: 0.25 }),
    leaf: S({ color: 0x4d7040, roughness: 0.55, side: T.DoubleSide }), pot: S({ color: 0xd8cfc2, roughness: 0.7 }), soil: S({ color: 0x2b1f17, roughness: 1 }), mug: S({ color: 0xe9e6e0, roughness: 0.3 }), coffee: S({ color: 0x1c0f08, roughness: 0.12 }),
    lamp: S({ color: 0x1f3a34, roughness: 0.38, metalness: 0.25 }), shade: S({ color: 0xe9dcc3, roughness: 0.95, emissive: 0xffc68c }), brass: S({ color: 0xc79a56, roughness: 0.3, metalness: 1 }), shadeIn: new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide }), bulb: new T.MeshBasicMaterial({ color: 0xffffff }), paper: S({ color: 0xf3efe6, roughness: 0.9 }), note: S({ color: 0x3a4a63, roughness: 0.72 }), pen: S({ color: 0x17181b, roughness: 0.3 }), b1: S({ color: 0xb4553d }), b2: S({ color: 0xe0d5c0 }), b3: S({ color: 0x34566b }) };
  mat.wood.map = stone('walnut');
  // a linen shade: brightest level with the bulb, with the weave showing
  { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 256, 0, 0); [[0, 0.5], [0.34, 1], [0.62, 0.66], [1, 0.3]].forEach(([k, v]) => { const q = Math.round(255 * v); g.addColorStop(k, `rgb(${q},${q},${q})`); }); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.fillStyle = 'rgba(0,0,0,.1)'; for (let i = 0; i < 256; i += 4) { x.fillRect(i, 0, 1.4, 256); x.fillRect(0, i, 256, 1.4); } const t = makeTex(c); t.wrapS = T.RepeatWrapping; t.repeat.set(4, 1); mat.shade.emissiveMap = t; }
  // wall with three tall openings, their frames, a sill
  const wallS = new T.Shape(); wallS.moveTo(-4200, -760); wallS.lineTo(4200, -760); wallS.lineTo(4200, 2500); wallS.lineTo(-4200, 2500); const frames = [], H = ROOM.hi - ROOM.lo;
  [-1, 0, 1].forEach((i) => { const cx = i * ROOM.step, w = ROOM.pane + 34, hole = new T.Path(); hole.moveTo(cx - w, ROOM.lo - 34); hole.lineTo(cx - w, ROOM.hi + 34); hole.lineTo(cx + w, ROOM.hi + 34); hole.lineTo(cx + w, ROOM.lo - 34); wallS.holes.push(hole);
    const cy = (ROOM.lo + ROOM.hi) / 2; [-1, 1].forEach((s) => { frames.push(mv(box(36, H + 72, 46), cx + s * (ROOM.pane + 18), cy, 0)); frames.push(mv(box(2 * ROOM.pane + 72, 36, 46), cx, s < 0 ? ROOM.lo - 18 : ROOM.hi + 18, 0)); }); frames.push(mv(box(2 * ROOM.pane + 4, 26, 30), cx, ROOM.mid, 0)); });
  add(shell, new T.ShapeGeometry(wallS), mat.wall, 0, 0, ROOM.wall - 14); add(shell, joined(frames), mat.trim, 0, 0, ROOM.wall); add(shell, box(3 * ROOM.step + 60, 20, 74, 4), mat.trim, 0, ROOM.lo - 44, ROOM.wall + 18);
  const glass = add(shell, new T.PlaneGeometry(3 * ROOM.step, H + 60), glassMat, 0, 0, 0); { const p = glass.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getY(i) + (ROOM.lo + ROOM.hi) / 2, ROOM.wall - 12); glass.geometry.computeBoundingSphere(); }
  glass.onBeforeRender = (r, sc, cam) => { glassMat.uniforms.eye.value.setFromMatrixPosition(cam.matrixWorld); glass.worldToLocal(glassMat.uniforms.eye.value); };
  [-1, 1].forEach((s) => { const w = add(shell, new T.PlaneGeometry(4200, 3300), mat.wall, s * 2600, 860, 1700); w.rotation.y = -s * Math.PI / 2;
    // linen curtains, drawn to the sides
    const c = new T.PlaneGeometry(420, 2240, 90, 1), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setZ(i, 26 * Math.sin(u * 0.105) + 9 * Math.sin(u * 0.27 + 1)); } c.computeVertexNormals(); add(shell, c, mat.cloth, s * 1090, 470, ROOM.wall + 62); });
  // the desk: its top is the table that everything mirrors in; this is the board under it
  const depth = ROOM.back + ROOM.front, cz = (ROOM.front - ROOM.back) / 2, board = add(under, box(ROOM.half * 2, 32, depth, 3), mat.wood, 0, -16.6, cz); { const g = board.geometry, p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 880, (p.getY(i) + p.getZ(i)) / 880); }
  add(under, box(ROOM.half * 2 - 60, 706, 22), mat.wood, 0, -386, ROOM.front - 70);
  add(under, new T.PlaneGeometry(9000, 6000), mat.dark, 0, -742, 1200).rotation.x = -Math.PI / 2;
  const put = {}, thing = (k) => { const g = put[k] = new T.Group(); props.add(g); return g; }, turned = (pts, m, to, y = 0) => { const q = add(to, lathe(pts, 64, 50), m, 0, y, 0); q.rotation.x = -Math.PI / 2; return q; };
  // a mug, half drunk
  { const g = thing('mug'); turned([[0, 0], [35, 0], [38.5, 3], [40, 10], [40.5, 84], [39.8, 86.5], [38, 86.5], [37, 84], [36.6, 12], [33, 7], [0, 6]], mat.mug, g); turned([[36.8, 0], [0, 0]], mat.coffee, g, 66).material.side = T.DoubleSide; const h = add(g, new T.TorusGeometry(23, 5, 14, 40, Math.PI * 1.12), mat.mug, 39, 45, 0); h.rotation.z = -Math.PI * 0.56; h.scale.set(0.86, 1.1, 1); g.rotation.y = -0.5; }
  // a plant in a stoneware pot
  { const g = thing('plant'); turned([[0, 0], [50, 0], [54, 3], [66, 96], [68, 104], [67, 109], [62, 109], [60, 100], [58, 92], [0, 92]], mat.pot, g); turned([[59, 0], [0, 4]], mat.soil, g, 94).material.side = T.DoubleSide; const L = []; let q = 11; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let i = 0; i < 26; i++) { const a = i * 2.399963, k = i / 26, len = lerp(300, 170, k) * (0.85 + R() * 0.3), m = new T.Matrix4().makeRotationY(a + (R() - 0.5) * 0.4).multiply(new T.Matrix4().makeTranslation(0, 96, 6 + k * 14)).multiply(new T.Matrix4().makeRotationX(lerp(0.12, 1.02, k) + (R() - 0.5) * 0.16)); L.push([leafGeo(len, lerp(46, 58, R()), lerp(0.5, 1.25, R()), 0.22), m]); } add(g, joined(L), mat.leaf); }
  // three books, one not quite straight
  { const g = thing('books'); [[214, 27, 150, mat.b3, 0.02], [205, 21, 142, mat.b2, -0.09], [178, 17, 122, mat.b1, 0.13]].reduce((y, [w, h, d, m, r]) => { const b = new T.Group(); b.position.y = y; b.rotation.y = r; g.add(b); add(b, joined([mv(box(w, 2.6, d, 1.4), 0, 1.3, 0), mv(box(w, 2.6, d, 1.4), 0, h - 1.3, 0), mv(box(3.4, h - 0.6, d, 1.4), -w / 2 + 1.7, h / 2, 0)]), m); add(b, box(w - 9, h - 5, d - 8, 0.6), mat.paper, 1.5, h / 2, 0); return y + h; }, 0); }
  // a notebook with a pen across it
  { const g = thing('note'); add(g, box(132, 11, 196, 2.4), mat.note, 0, 5.6, 0); add(g, box(127, 7.4, 192, 0.8), mat.paper, 2.2, 5.6, 0); const p = add(g, new T.CylinderGeometry(4.1, 4.1, 128, 24), mat.pen, 14, 15.3, 8); p.rotation.set(Math.PI / 2, 0, 0.62); const t = add(g, new T.CylinderGeometry(4.1, 0.7, 13, 24), mat.brass, 0, 0, 0); p.add(t); t.position.y = -70; const cl = add(p, box(2, 34, 1.4, 0.6), mat.brass, 0, 42, 4.6); cl.renderOrder = 0; }
  // the lamp: a heavy foot, a bent stem, a metal shade that throws its light down
  const lamp = thing('lamp'), sx = 104, sy = 296; { turned([[0, 0], [82, 0], [84, 3], [84, 9], [80, 14], [12, 18], [9, 24], [0, 24]], mat.lamp, lamp);
    const path = new T.CatmullRomCurve3([[0, 18, 0], [0, 150, 0], [0, 270, 0], [14, 338, 0], [58, 368, 0], [sx, 357, 0]].map((v) => new T.Vector3(...v)), false, 'catmullrom', 0.4); add(lamp, new T.TubeGeometry(path, 60, 5.2, 16), mat.brass);
    const prof = Array.from({ length: 15 }, (_, i) => [lerp(96, 44, i / 14), lerp(-52, 62, i / 14)]); turned(prof, mat.shade, lamp, sy).position.x = sx; turned(prof.map(([r, z]) => [r - 1.2, z]), mat.shadeIn, lamp, sy).position.x = sx; [[96, -52], [44, 62]].forEach(([r, z]) => { const t = add(lamp, new T.TorusGeometry(r, 1.3, 8, 72), mat.trim, sx, sy + z, 0); t.rotation.x = Math.PI / 2; }); add(lamp, new T.SphereGeometry(21, 28, 20), mat.bulb, sx, sy - 14, 0); }
  const glow = new T.PointLight(0xffc892, 0, 1, 1.6); glow.position.set(sx, sy - 40, 0); lamp.add(glow);
  scene.add(group); return { group, shell, under, props, put, mat, glow };
}
function syncRoom() {
  const on = surfaceOn() && state.surface.type === 'desk'; if (on && !room) room = buildRoom(); SU.uDesk.value.z = 0; SU.uSun.value = 0; if (!room) return; room.group.visible = on; if (!on) return;
  const k = inst.holder.scale.x * state.device.scale, y = floor.position.y, time = state.surface.time, L = state.light, M = room.mat; room.group.scale.setScalar(k); room.group.position.set(0, y + 0.002, 0);
  SU.uDesk.value.set(0, (ROOM.front - ROOM.back) / 2 * k, ROOM.half * k, (ROOM.front + ROOM.back) / 2 * k); SU.uRoom.value.set(0, y, 0, k);
  const az = L.keyAz * deg, el = L.keyEl * deg; SU.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); SU.uSun.value = time === 'night' ? 0 : 1;
  const U = glassMat.uniforms, D = Math.max(state.tl.duration, 0.5); U.tView.value = views[time] || (views[time] = drawView(time)); U.gain.value = { day: 1.5, gold: 1.45, night: 0.8 }[time]; U.rain.value = time === 'night' ? 1 : 0; U.laps.value = Math.max(1, Math.round(D / 7));
  // the lamp is on once the sun is low
  const lit = { day: 0, gold: 0.55, night: 1 }[time]; room.glow.intensity = lit * 1.9; room.glow.distance = 1500 * k; M.bulb.color.setRGB(0.5 + 5.5 * lit, 0.48 + 3.9 * lit, 0.44 + 2.2 * lit); M.shadeIn.color.setRGB(0.4 + 1.9 * lit, 0.37 + 1.3 * lit, 0.32 + 0.75 * lit); M.shade.emissiveIntensity = lit * 1.5; M.cloth.emissiveIntensity = { day: 0.42, gold: 0.24, night: 0.015 }[time]; M.cloth.emissive.set(time === 'gold' ? '#ffb27a' : '#f0e8da');
  Object.values(M).forEach((m) => { if (m.envMapIntensity !== undefined) m.envMapIntensity = L.env * (m === M.wood ? 0.8 : 1); });
  // each thing keeps clear of what stands on the desk
  const s = box3.getSize(new T.Vector3()).multiplyScalar(0.5 / k), cx = center.x / k, hx = Math.max(s.x, 60), r = cx + hx, l = cx - hx, P = room.put, tight = clamp((hx - 45) / 100, 0, 1); P.mug.position.set(r + lerp(118, 92, tight), 0, lerp(-190, 26, tight)); P.books.position.set(r + lerp(176, 196, tight), 0, lerp(-236, -186, tight)); P.books.rotation.y = -0.18; P.plant.position.set(Math.max(r + 330, 430), 0, -216); P.note.position.set(l - 150, 0, 118); P.note.rotation.y = 0.3; P.lamp.position.set(l - 236, 0, -168);
}
const mirCam = new T.PerspectiveCamera(); mirCam.matrixAutoUpdate = false;
const mirM = new T.Matrix4(), mirX = new T.Matrix4().makeScale(-1, 1, 1);
// The device seen in the table: the camera is mirrored in the table's plane and the picture flipped back, so every
// face still winds the right way round. A second small picture records how high above the table each mirrored point is.
function mirrorPass(w, h) {
  const y = floor.position.y, rw = Math.max(1, w >> 1), rh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
  if (RT.refl.width !== rw || RT.refl.height !== rh) { RT.refl.setSize(rw, rh); RT.raw.setSize(rw, rh); }
  if (RT.hgt.width !== qw || RT.hgt.height !== qh) RT.hgt.setSize(qw, qh);
  camera.updateMatrixWorld(); mirM.set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1);
  mirCam.matrix.multiplyMatrices(mirM, camera.matrixWorld); mirCam.near = camera.near; mirCam.far = camera.far;
  mirCam.projectionMatrix.copy(camera.projectionMatrix).premultiply(mirX); mirCam.projectionMatrixInverse.copy(mirCam.projectionMatrix).invert(); mirCam.updateMatrixWorld(true);
  floor.visible = false; if (room) room.under.visible = false;
  renderer.setRenderTarget(RT.raw); renderer.clear(); renderer.render(scene, mirCam); capMat.uniforms.tA.value = RT.raw.texture; pass(capMat, RT.refl);
  const hr = Math.max(box3.getSize(new T.Vector3()).y, 0.05); occMat.uniforms.floorY.value = y; occMat.uniforms.hRange.value = hr; scene.overrideMaterial = occMat;
  renderer.setRenderTarget(RT.hgt); renderer.clear(); renderer.render(scene, mirCam); scene.overrideMaterial = null; floor.visible = true; if (room) room.under.visible = true;
  pass(bgMat, RT.bg);
  SU.uHR.value = hr; SU.uRes.value.set(w, h); SU.uPS.value = h * 0.5 * camera.projectionMatrix.elements[5]; SU.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
}
function updateSurface() {
  const S = SURFACES[state.surface.type], on = surfaceOn(); floor.material = on ? surfMat : floorMat; syncRoom(); if (!on) return;
  const k = state.surface.type, half = DIST_K / Math.max(state.camera.zoom, 0.05) * Math.max(aspectNow, 1), mm = 2.5 / Math.max(...inst.sizeMM);
  if (k === 'gloss') { SU.uFlat.value = 1; surfMat.color.copy(glossTone()); } else { SU.uFlat.value = 0; surfMat.color.set(0xffffff); SU.tSurf.value = stone(k === 'desk' ? 'walnut' : k); }
  SU.uTile.value = (k === 'walnut' || k === 'desk' ? 880 : 520) * mm; SU.uRough.value = S.rough; SU.uGain.value = S.gain; SU.uGlow.value = k === 'stone' ? 2.1 : 1; SU.uDif.value = (k === 'desk' ? ROOM_TONE[state.surface.time] || 1 : S.tone) / tableLight(LIGHTS[state.light.preset] || LIGHTS.studio); SU.uRefl.value = state.surface.reflect;
  SU.uCtr.value.set(center.x, center.z); const r0 = Math.max(3.2, half * 1.25); SU.uFade.value.set(r0, r0 * 2.7);
  SU.uShade.value = 1 - Math.pow(1 - clamp(state.light.shadow, 0, 1), 3); surfMat.envMapIntensity = state.light.env;
}
// the gloss sheet borrows the backdrop's colour near the bottom of the frame
const toneCache = new Map();
function glossTone() {
  const b = state.bg, c = new T.Color(); let hex = b.c1;
  if (b.mode === 'linear') hex = Math.cos(b.angle * deg) > 0 ? b.c1 : b.c2; else if (b.mode === 'radial') hex = b.c2;
  else if (b.mode === 'transparent') hex = '#f2f2f3';
  else if (b.mode === 'motion') { const [p, q] = movePalette(b.move), v = p.clone().lerp(q, b.move.dark ? 0.12 : 0.45); return c.setRGB(v.x, v.y, v.z).convertSRGBToLinear(); }
  else if (b.mode === 'preset' || b.mode === 'image') {
    const key = b.mode === 'preset' ? 'p' + b.preset : 'g' + b.gallery; if (toneCache.has(key)) return c.copy(toneCache.get(key));
    const src = b.mode === 'preset' ? generatedBg('preset', b.preset) : b.gallery === 'upload' ? curMedia('bg') : generatedBg('gallery', b.gallery), im = src && src.tex && src.tex.image;
    if (!im || !im.width) return c.set('#808080');
    const cv = document.createElement('canvas'); cv.width = 8; cv.height = 8; const x = cv.getContext('2d'); x.drawImage(im, 0, im.height * 0.55, im.width, im.height * 0.45, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, l = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; l += d[i + 2]; }
    const n = d.length / 4 * 255; c.setRGB(r / n, g / n, l / n).convertSRGBToLinear(); if (b.gallery !== 'upload') toneCache.set(key, c.clone()); return c;
  }
  return c.set(hex).convertSRGBToLinear();
}
const insts = {}; let inst = null;
let cardOpts = { aspect: 1.6, radius: 0.06, border: 0.025 };
function getInst(type, slot = '') {
  if (insts[type + slot]) return insts[type + slot];
  const M = makeMats(); ['frame', 'pad', 'backMetal', 'plateau'].forEach((k) => addGrain(M[k], 'metal')); addGrain(M.back, 'glass'); addGrain(M.key, 'key');
  if (type === 'duo' && isGL2) { addFold(M.screen, false); addFold(M.cover, true); }
  if (DEVICES[type].lidded) { addDepthShade(M.key, -1.05, -0.3, 0.12); addDepthShade(M.well, KB.plate - 0.4, KB.plate - 0.02, 0.1); }
  if (DEVICES[type].lidded) ['frame', 'pad', 'key', 'well', 'legend'].forEach((k) => addScreenLight(M[k]));
  ['frame', 'backMetal', 'plateau', 'back', 'lensRing', 'ring', 'pad'].forEach((k) => cleanEdges(M[k]));
  const r = DEVICES[type].build(M, cardOpts);
  if (r.lid) r.lid.rotation.x = (90 - DEFAULTS.device.lid) * deg;
  if (r.fold) r.fold(180);
  r.model.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(r.model), size = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
  const holder = new T.Group(); holder.scale.setScalar(2.5 / Math.max(size.x, size.y, size.z));
  r.model.position.sub(c); holder.add(r.model);
  const it = { type, holder, model: r.model, sizeMM: [size.x, size.y, size.z], mats: M, screen: r.screen, sw: r.sw, sh: r.sh, glare: r.glare, lid: r.lid, fold: r.fold || null, coverX: r.coverX || 0, dims: r.dims || null, lidRect: r.lidRect || null, baseBox: r.baseBox || null, hinge: r.hinge || null, barMesh: r.barMesh, notchMM: r.notchMM || 0,
    hulls: r.hulls || [r.model], orientable: !!DEVICES[type].orientable, uvLand: false, notch: r.notch || null, status: null, statusKey: '' };
  if (HAS_STATUS[type]) {
    const sm = new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
    it.status = new T.Mesh(r.screen.geometry, sm); it.status.position.z = 0.012; it.status.renderOrder = 1; it.status.visible = false; r.screen.add(it.status);
  }
  if (type === 'card') it.cardKey = cardOpts.key;
  insts[type + slot] = it; return it;
}
function disposeInst(it) {
  it.holder.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  Object.values(it.mats).forEach((m) => { if (m.map && !m.map.userData.placeholder && m !== it.mats.screen) m.map.dispose(); m.dispose(); });
}
function syncCard() {
  const d = state.device, m = curMedia('screen'), ar = m ? m.w / m.h : 1.6;
  const k = ar.toFixed(3) + '|' + (+d.radius).toFixed(3) + '|' + (+d.border).toFixed(3);
  if (insts.card && insts.card.cardKey === k) return;
  cardOpts = { aspect: ar, radius: +d.radius, border: +d.border, key: k };
  if (insts.card) { if (inst === insts.card) { orient.remove(inst.holder); inst = null; } disposeInst(insts.card); delete insts.card; }
}
function switchDevice(type) {
  if (inst && inst.holder.parent) orient.remove(inst.holder);
  inst = getInst(type); orient.add(inst.holder);
  applied.finish = null;
}
const applied = { finish: null };
function applyFinish() {
  const F = finishOf(), M = inst.mats;
  M.frame.color.set(F.frame); M.back.color.set(F.back); M.pad.color.set(F.frame); M.band.color.set(F.band || '#2b2e33'); M.card.color.set(F.back);
  M.backMetal.color.set(F.frame); M.plateau.color.set(F.frame); M.backGloss.color.set(F.back); M.lensRing.color.set(F.frame);
  M.ctrlGlass.color.set(F.frame).multiplyScalar(0.62);
  // anodised aluminium reads satin; polished frames (Galaxy, Pixel) read glossier
  const satin = !!DEVICES[inst.type].satin;
  M.frame.roughness = satin ? 0.34 : 0.2; M.frame.clearcoat = satin ? 0.1 : 0.4;
  M.back.roughness = DEVICES[inst.type].matteBack ? 0.5 : 0.42;
  // keyboards: black keys by default; the MacBook Neo tints keys, legends and the well to the finish
  M.keyGlow.color.setScalar(F.key ? 0.002 : 0.012); M.touchId.color.set(F.key || '#0b0b0c');
  M.key.color.set(F.key || '#121315'); M.legend.color.set(F.legend || '#c9cdd2'); if (F.key && new T.Color(F.key).g > M.legend.color.g) M.legend.color.multiplyScalar(0.35); /* dark letters on pale caps hold up in bright light */ M.legend.emissive.copy(M.legend.color).multiplyScalar(F.key ? 0.05 : 0.3); M.legend.alphaMap = LEG.tex; M.legend.needsUpdate = true; M.well.color.set(F.well || '#080809'); if (F.well) M.well.color.multiplyScalar(0.55);
  if (inst.barMesh) {
    const dark = luminance(F.back) < 0.35;
    if (M.bar.map) M.bar.map.dispose();
    M.bar.map = makeTex(barCanvas(dark)); M.bar.needsUpdate = true;
  }
}

/* A second device in the same shot. It is built from the same parts, stands on the same table and keeps its true size
   next to the first one. The functions that dress a device work on `inst` and state.device, so for the second one
   those two are swapped for a moment. */
const pairRig = new T.Group(), pairTurn = new T.Group(); pairRig.add(pairTurn); deviceRoot.add(pairRig);
let pairInst = null, pairPaint = '';
const PAIRABLE = Object.keys(DEVICES).filter((k) => !['photo', 'card', 'duo'].includes(k));
const pairOn = () => state.pair.on && isGL2 && !DEVICES[state.device.type].photo;
function asPair(fn) {
  const i = inst, d = state.device, m = state.media, p = state.pair;
  inst = pairInst; state.device = Object.assign(clone(DEFAULTS.device), { type: p.type, finish: p.finish, color: p.color, orient: p.orient, lid: p.lid, glare: d.glare, grain: d.grain, bright: d.bright, sample: d.sample }); state.media = Object.assign({}, m, { screen: m.screen2 || null });
  try { return fn(); } finally { inst = i; state.device = d; state.media = m; }
}
function syncPair() {
  const p = state.pair, on = pairOn(); if (pairInst && (!on || pairInst.type !== p.type)) { pairTurn.remove(pairInst.holder); pairInst = null; pairPaint = ''; } if (!on) return;
  if (!PAIRABLE.includes(p.type)) p.type = 'iphone18pro';
  if (!DEVICES[p.type].finishes.includes(p.finish) && !(p.finish === 'custom' && canPaint(p.type))) p.finish = DEVICES[p.type].finishes[0];
  if (!pairInst) { pairInst = getInst(p.type, '#2'); pairTurn.add(pairInst.holder); }
  asPair(() => { const k = p.finish + (p.finish === 'custom' ? p.color : ''); if (k !== pairPaint) { applyFinish(); pairPaint = k; } updateScreenTexture(); });
  if (pairInst.lid) pairInst.lid.rotation.x = (90 - p.lid) * deg; if (pairInst.glare) { pairInst.glare.visible = state.device.glare > 0.001; pairInst.mats.glare.envMapIntensity = state.device.glare * 3; }
}
// [width, height, depth] in scene units of a device as it stands
function standing(it, scale, land) { const [w, h, d] = it.sizeMM.map((v) => v * scale); return land ? [h, w, d] : [w, h, d]; }
// both stand on the same level, and the two together stay in the middle of the frame
function placePair() {
  orient.position.set(0, 0, 0); if (!pairInst) return; const p = state.pair, s = inst.holder.scale.x, a = standing(inst, s, inst.orientable && state.device.orient === 'landscape'), b = standing(pairInst, s * p.size, pairInst.orientable && p.orient === 'landscape');
  pairInst.holder.scale.setScalar(s * p.size); pairTurn.rotation.z = pairInst.orientable && p.orient === 'landscape' ? -Math.PI / 2 : 0; pairRig.rotation.y = p.rotY * deg;
  const sx = -(Math.min(-a[0] / 2, p.x - b[0] / 2) + Math.max(a[0] / 2, p.x + b[0] / 2)) / 2, sy = -Math.max(0, b[1] - a[1]) / 2;
  orient.position.set(sx, sy, 0); pairRig.position.set(p.x + sx, sy - a[1] / 2 + b[1] / 2, p.z);
}
// a sensible first spot: the smaller one in front, overlapping a corner of the larger, or side by side when alike
function seatPair() {
  const p = state.pair, it = getInst(p.type, '#2'), s = inst.holder.scale.x, a = standing(inst, s, inst.orientable && state.device.orient === 'landscape'), b = standing(it, s * p.size, it.orientable && p.orient === 'landscape'), gap = 14 * s, r = b[0] / a[0];
  if (r > 1.5) { p.x = -(b[0] / 2 - a[0] * 0.55); p.z = -(a[2] + b[2]) / 2 - gap; p.rotY = 6; } else if (r > 0.66) { p.x = a[0] * 1.14; p.z = -(a[2] + b[2]) / 2 - gap; p.rotY = 0; } else { p.x = a[0] / 2 - b[0] * 0.12; p.z = (a[2] + b[2]) / 2 + gap; p.rotY = 8; }
  const w = Math.max(a[0] / 2, p.x + b[0] / 2) - Math.min(-a[0] / 2, p.x - b[0] / 2), h = Math.max(a[1], b[1]), need0 = Math.max(a[0] / aspectNow, a[1]), need1 = Math.max(w / aspectNow, h), k = clamp(need0 / need1, 0.2, 1);
  zoomShots(k / (p.fit || 1)); p.fit = k;
}
// step back, or forward again, through the whole film
function zoomShots(k) {
  if (Math.abs(k - 1) < 1e-3) return; const z = 'camera.zoom'; state.camera.zoom = clamp(state.camera.zoom * k, 0.2, ZOOM_MAX);
  state.shots.forEach((s) => [s.a, s.b].forEach((q) => { if (q[z]) q[z] *= k; })); (state.tl.tracks[z] || []).forEach((q) => { q.v *= k; });
}
function addPair() { state.pair.on = true; state.pair.fit = 1; if (DEVICES[state.device.type].lidded || state.device.type === 'display') { if (DEVICES[state.pair.type].lidded) state.pair.type = 'iphone18pro'; } else if (!DEVICES[state.pair.type].lidded && state.pair.type === state.device.type) state.pair.finish = DEVICES[state.pair.type].finishes.find((f) => f !== state.device.finish) || state.pair.finish; seatPair(); applyState(); syncControls(); commit(); }
function dropPair() { zoomShots(1 / (state.pair.fit || 1)); state.pair.on = false; state.pair.fit = 1; state.media.screen2 = null; applyState(); syncControls(); commit(); }

// a colourful abstract wallpaper, for scenes where the screen is the light source
function drawWall(x, w, h) {
  const W = 480, H = Math.round(480 * h / w), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H), a = img.data;
  const pal = [[10, 12, 58], [46, 38, 226], [150, 34, 240], [255, 44, 120], [255, 118, 40], [255, 206, 120], [255, 118, 40], [226, 30, 110], [70, 30, 190], [10, 12, 58]], n = pal.length - 1;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i / W, v = j / H, r = u * 1.25 + v * 0.9 + 0.22 * Math.sin(3.1 * v + 1.7 + 1.4 * Math.sin(2.3 * u)) + 0.12 * Math.sin(7.0 * u - 3.0 * v), f = 0.5 + 0.5 * Math.sin(3.6 * r + 0.5);
    const fold = 0.5 + 0.5 * Math.sin(15 * r + 4 * Math.sin(2 * v + u)), k = clamp(f * 0.86 + 0.14 * fold, 0, 1) * n, q = Math.min(n - 1, Math.floor(k)), t = k - q, sh = 0.72 + 0.34 * fold, o = (j * W + i) * 4;
    for (let m = 0; m < 3; m++) a[o + m] = clamp((pal[q][m] + (pal[q + 1][m] - pal[q][m]) * t) * sh, 0, 255);
    a[o + 3] = 255;
  }
  g.putImageData(img, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h);
  if (w * h < 9e6) dither(x, w, h, 4);
}
const placeholders = new Map();
function placeholderTex(it) {
  const land = it.orientable && state.device.orient === 'landscape';
  const wall = state.device.sample === 'wall', ar = land ? it.sh / it.sw : it.sw / it.sh, k = it.type + '|' + ar.toFixed(2) + (wall ? '|wall' : '') + (inst === pairInst ? '|2' : '');
  if (placeholders.has(k)) return placeholders.get(k);
  // sample screens render at the device's native resolution
  const res = DEVICES[it.type].res; let w, h;
  if (res) { [w, h] = land ? [res[1], res[0]] : res; w = Math.min(w, 4096); h = Math.round(w * (land ? res[0] / res[1] : res[1] / res[0])); }
  else { const long = 2880; if (ar >= 1) { w = long; h = Math.round(long / ar); } else { h = long; w = Math.round(long * ar); } }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (wall) drawWall(x, w, h); else if (it.type === 'watch') drawWatch(x, w, h); else if (ar >= 1) drawDash(x, w, h); else drawApp(x, w, h, DEVICES[it.type].os === 'ipad' ? 620 : 390, it.type === 'duoclosed' ? 'duo' : DEVICES[it.type].os || 'ios');
  const t = makeTex(c); t.userData.placeholder = true; placeholders.set(k, t); return t;
}

/* The desktop on a laptop's or a monitor's screen: menu bar, dock, and a browser window round the picture. All of it is
   drawn here, icons included, on a see-through sheet laid over the picture, so a video keeps playing underneath. */
const hasDeck = (t) => !!DEVICES[t].lidded || t === 'display';
const DOCK_APPS = [['#ff8f5a', '#f2543d', 'wave'], ['#5ab0ff', '#2563eb', 'ring'], ['#6ee7a8', '#12a150', 'talk'], ['#ffffff', '#e8eaee', 'day'], ['#ffd76a', '#f5a30b', 'bars'], ['#c79bff', '#7c3aed', 'note'], ['#ff7eb0', '#e11d62', 'heart'], ['#67e0ea', '#0891b2', 'shot'], ['#9aa3b2', '#4b5563', 'dial']];
function dockIcon(x, X, Y, n, [a, b, kind]) {
  const g = x.createLinearGradient(0, Y, 0, Y + n); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; rr(x, X, Y, n, n, n * 0.235); x.fill();
  x.save(); x.translate(X + n / 2, Y + n / 2); x.scale(n / 48, n / 48); x.fillStyle = x.strokeStyle = '#ffffff'; x.lineWidth = 3.4; x.lineCap = x.lineJoin = 'round'; x.beginPath();
  if (kind === 'wave') { [-9, 0, 9].forEach((y) => { x.moveTo(-13, y); x.quadraticCurveTo(-6.5, y - 7, 0, y); x.quadraticCurveTo(6.5, y + 7, 13, y); }); x.stroke(); }
  if (kind === 'ring') { x.arc(0, 0, 12, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 4, 0, 7); x.fill(); }
  if (kind === 'talk') { x.ellipse(0, -1, 14, 11, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(-9, 5); x.lineTo(-12, 14); x.lineTo(0, 8); x.fill(); }
  if (kind === 'day') { x.fillStyle = '#ef4444'; x.font = FONT(700, 9); x.textAlign = 'center'; x.fillText('WED', 0, -9); x.fillStyle = '#1f2328'; x.font = FONT(400, 25); x.fillText('30', 0, 15); }
  if (kind === 'bars') { [[-12, 6], [-4, 12], [4, 18], [12, 24]].forEach(([u, h]) => { x.moveTo(u, 12); x.lineTo(u, 12 - h); }); x.lineWidth = 5; x.stroke(); }
  if (kind === 'note') { x.moveTo(-6, 9); x.lineTo(-6, -11); x.lineTo(10, -14); x.lineTo(10, 6); x.stroke(); x.beginPath(); x.arc(-9.5, 9.5, 4.4, 0, 7); x.arc(6.5, 6.5, 4.4, 0, 7); x.fill(); }
  if (kind === 'heart') { x.moveTo(0, 13); x.bezierCurveTo(-20, 0, -12, -15, 0, -6); x.bezierCurveTo(12, -15, 20, 0, 0, 13); x.fill(); }
  if (kind === 'shot') { rr(x, -14, -9, 28, 20, 5); x.stroke(); x.beginPath(); x.arc(0, 1, 5, 0, 7); x.stroke(); }
  if (kind === 'dial') { x.arc(0, 0, 8, 0, 7); x.stroke(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4; x.beginPath(); x.moveTo(Math.cos(q) * 11.5, Math.sin(q) * 11.5); x.lineTo(Math.cos(q) * 14.5, Math.sin(q) * 14.5); x.stroke(); } }
  x.restore();
}
function drawDeck(w, h, s, bar, d) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), dark = d.deckDark, W = w / s, H = h / s, dockH = 66; x.scale(s, s); let win = [0, 0, 1, 1];
  const ink = dark ? 'rgba(255,255,255,.92)' : 'rgba(20,22,28,.9)';
  if (d.browser) {
    // a calm wallpaper, so the window is what you look at
    const base = x.createLinearGradient(0, 0, W * 0.4, H); (dark ? ['#1b2140', '#141626', '#0c0d14'] : ['#cfe0f7', '#dfe3f6', '#f3e3df']).forEach((q, i) => base.addColorStop(i / 2, q)); x.fillStyle = base; x.fillRect(0, 0, W, H);
    (dark ? [[0.15, 0.95, 0.6, '#3b2f7a', 0.75], [0.9, 0.1, 0.55, '#0f4c67', 0.7], [0.75, 0.9, 0.45, '#7a2f55', 0.5]] : [[0.1, 0.95, 0.6, '#9db9f2', 0.85], [0.95, 0.15, 0.5, '#b9a7ef', 0.6], [0.8, 0.95, 0.5, '#ffc4a3', 0.75]]).forEach(([u, v, r, col, a]) => { const g = x.createRadialGradient(u * W, v * H, 0, u * W, v * H, r * W); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, W, H); });
    const top = (d.menuBar ? bar : 0), bot = d.dock ? dockH + 12 : 0, k = clamp(d.winSize, 0.5, 1), m = 14 * (k < 0.995 ? 1 : 0), aw = W, ah = H - top - bot, ww = Math.min(aw * k, aw - 2 * m), hh = Math.min(ah * k, ah - 2 * m), wx = (aw - ww) / 2, wy = top + (ah - hh) / 2, r = k < 0.995 ? 12 : 0, tb = 46;
    x.save(); x.shadowColor = `rgba(8,10,24,${dark ? 0.62 : 0.34})`; x.shadowBlur = 46 * s; x.shadowOffsetY = 18 * s; x.fillStyle = dark ? '#2a2c33' : '#ffffff'; rr(x, wx, wy, ww, hh, r); x.fill(); x.restore();
    x.save(); rr(x, wx, wy, ww, hh, r); x.clip(); const g = x.createLinearGradient(0, wy, 0, wy + tb); g.addColorStop(0, dark ? '#383b44' : '#f9f9fb'); g.addColorStop(1, dark ? '#31343c' : '#f1f1f4'); x.fillStyle = g; x.fillRect(wx, wy, ww, tb); x.fillStyle = dark ? 'rgba(0,0,0,.45)' : 'rgba(20,22,30,.12)'; x.fillRect(wx, wy + tb - 0.5, ww, 0.5);
    ['#ff6159', '#ffbf2f', '#29c941'].forEach((q, i) => { x.fillStyle = q; x.beginPath(); x.arc(wx + 22 + i * 20, wy + tb / 2, 6, 0, 7); x.fill(); });
    x.strokeStyle = dark ? 'rgba(255,255,255,.62)' : 'rgba(30,33,42,.6)'; x.lineWidth = 1.6; x.lineCap = x.lineJoin = 'round'; const cy = wy + tb / 2, line = (...p) => { x.beginPath(); p.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); x.stroke(); };
    line([wx + 104, cy - 5.5], [wx + 98.5, cy], [wx + 104, cy + 5.5]); x.globalAlpha = 0.45; line([wx + 126, cy - 5.5], [wx + 131.5, cy], [wx + 126, cy + 5.5]); x.globalAlpha = 1;
    const R = wx + ww; line([R - 28, cy - 6], [R - 28, cy + 6]); line([R - 34, cy], [R - 22, cy]); line([R - 62, cy - 1.5], [R - 62, cy + 6.5], [R - 50, cy + 6.5], [R - 50, cy - 1.5]); line([R - 56, cy + 2], [R - 56, cy - 7.5]); line([R - 59, cy - 4.5], [R - 56, cy - 7.5], [R - 53, cy - 4.5]);
    const pw = Math.min(ww * 0.46, 520), px = wx + (ww - pw) / 2; x.fillStyle = dark ? 'rgba(0,0,0,.3)' : 'rgba(28,32,44,.075)'; rr(x, px, cy - 14, pw, 28, 9); x.fill();
    x.font = FONT(450, 13); x.textAlign = 'left'; x.textBaseline = 'middle'; let label = (d.address || '').trim(); while (label.length > 4 && x.measureText(label).width > pw - 60) label = label.slice(0, -2).replace(/…?$/, '') + '…';
    const tw = x.measureText(label).width, tx = px + (pw - tw) / 2 + 7; x.fillStyle = ink; x.fillText(label, tx, cy + 0.5); x.globalAlpha = 0.55; rr(x, tx - 15, cy - 1.5, 8.5, 6.5, 1.6); x.fill(); x.lineWidth = 1.2; x.strokeStyle = ink; x.beginPath(); x.arc(tx - 10.75, cy - 2, 2.6, Math.PI, 0); x.stroke(); x.globalAlpha = 1;
    x.restore();
    // the page: a hole in the sheet
    x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.beginPath(); const y0 = wy + tb, y1 = wy + hh; x.moveTo(wx, y0); x.lineTo(wx + ww, y0); x.lineTo(wx + ww, y1 - r); x.arcTo(wx + ww, y1, wx + ww - r, y1, r); x.lineTo(wx + r, y1); x.arcTo(wx, y1, wx, y1 - r, r); x.closePath(); x.fill(); x.restore();
    win = [wx / W, 1 - y1 / H, ww / W, (hh - tb) / H];
  }
  if (d.menuBar) {
    if (!d.browser) win = [0, 0, 1, 1 - bar / H];
    x.fillStyle = d.browser ? (dark ? 'rgba(10,12,20,.28)' : 'rgba(255,255,255,.34)') : dark ? '#16181f' : '#f4f5f8'; x.fillRect(0, 0, W, bar);
    const y = bar / 2 + 0.5; x.fillStyle = ink; x.strokeStyle = ink; x.textBaseline = 'middle'; x.textAlign = 'left'; x.lineWidth = 1.5; x.beginPath(); x.arc(24, y, 5.6, 0, 7); x.stroke(); x.beginPath(); x.arc(24, y, 2, 0, 7); x.fill();
    let u = 44; ['Studio', 'File', 'Edit', 'View', 'Window', 'Help'].forEach((t, i) => { x.font = FONT(i ? 450 : 700, 13); x.fillText(t, u, y); u += x.measureText(t).width + 20; });
    x.textAlign = 'right'; x.font = FONT(500, 13); x.fillText('Wed 30 Dec  9:41', W - 18, y); let q = W - 18 - x.measureText('Wed 30 Dec  9:41').width - 40;
    x.globalAlpha = 0.5; x.lineWidth = 1; rr(x, q, y - 5.5, 22, 11, 3.2); x.stroke(); x.globalAlpha = 1; rr(x, q + 2, y - 3.5, 15, 7, 1.6); x.fill(); x.globalAlpha = 0.5; rr(x, q + 23.2, y - 2, 1.6, 4, 0.8); x.fill(); x.globalAlpha = 1;
    q -= 26; x.lineWidth = 1.7; x.lineCap = 'round'; [9, 5.6].forEach((r) => { x.beginPath(); x.arc(q + 8, y + 5, r, -Math.PI * 0.76, -Math.PI * 0.24); x.stroke(); }); x.beginPath(); x.arc(q + 8, y + 3.6, 1.6, 0, 7); x.fill();
    q -= 28; x.lineWidth = 1.6; x.beginPath(); x.arc(q + 8, y - 1, 4.6, 0, 7); x.moveTo(q + 11.4, y + 2.6); x.lineTo(q + 14.6, y + 5.8); x.stroke();
  }
  if (d.dock) {
    const n = 46, gap = 9, p = 9, all = DOCK_APPS.length, dw = all * n + (all - 1) * gap + 2 * p + 20 + n, dx = (W - dw) / 2, dy = H - dockH - 6;
    x.save(); x.shadowColor = 'rgba(8,10,24,.28)'; x.shadowBlur = 22 * s; x.shadowOffsetY = 5 * s; x.fillStyle = dark ? 'rgba(48,51,62,.82)' : 'rgba(250,251,254,.74)'; rr(x, dx, dy, dw, n + 2 * p, 19); x.fill(); x.restore();
    x.strokeStyle = dark ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.85)'; x.lineWidth = 1; rr(x, dx + 0.5, dy + 0.5, dw - 1, n + 2 * p - 1, 18.5); x.stroke();
    DOCK_APPS.forEach((q, i) => dockIcon(x, dx + p + i * (n + gap), dy + p, n, q)); const z = dx + dw - p - n; x.fillStyle = dark ? 'rgba(255,255,255,.2)' : 'rgba(20,24,34,.18)'; x.fillRect(z - 12, dy + 13, 1, n - 8);
    // a wastebasket
    x.fillStyle = dark ? 'rgba(255,255,255,.4)' : 'rgba(120,128,142,.42)'; x.beginPath(); x.moveTo(z + 9, dy + p + 9); x.lineTo(z + n - 9, dy + p + 9); x.lineTo(z + n - 13, dy + p + n - 5); x.lineTo(z + 13, dy + p + n - 5); x.closePath(); x.fill(); x.fillStyle = dark ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.9)'; rr(x, z + 7, dy + p + 6, n - 14, 4.5, 2.2); x.fill();
  }
  return { c, win };
}
// lays the desktop on the current device's screen and says which part of the screen the picture fills: [left, bottom, width, height]
const FULL = [0, 0, 1, 1];
function syncDeck() {
  const d = state.device, U = inst.mats.screen.userData.px, on = !!U && hasDeck(inst.type) && (d.menuBar || d.dock || d.browser); if (U) U.uDeck.value = on ? 1 : 0; if (!on) return FULL;
  const k = [d.menuBar, d.dock, d.browser, d.browser ? d.address : '', d.deckDark, d.browser ? d.winSize : 0].join('|');
  if (inst.deckKey !== k) {
    inst.deckKey = k; const res = DEVICES[inst.type].res, w = Math.min(res[0], 3840, MAX_TEX), h = Math.round(w * inst.sh / inst.sw), s = w / (inst.type === 'display' ? 2240 : res[0] / 2), L = inst.notchMM, bar = L ? L / inst.sh * h / s + 2 : 26, o = drawDeck(w, h, s, bar, d);
    if (inst.deckTex) inst.deckTex.dispose(); const t = inst.deckTex = makeTex(o.c, false); t.premultiplyAlpha = true; inst.deckWin = o.win; U.tDeck.value = t;
  }
  return inst.deckWin;
}

const mediaStore = new Map(); let mediaSeq = 0;
const clips = () => ['screen', ...(pairOn() ? ['screen2'] : [])].map(curMedia).filter((m) => m && m.kind === 'video');   // the videos in the shot
const curMedia = (k) => (state.media[k] ? mediaStore.get(state.media[k]) || null : null);
function screenTexInfo() {
  const m = curMedia('screen');
  if (m) return { tex: m.tex, iw: m.w, ih: m.h, m };
  const tex = placeholderTex(inst); return { tex, iw: tex.image.width, ih: tex.image.height, m: null };
}
function updateScreenTexture() {
  const { tex, iw, ih } = screenTexInfo(), mat = inst.mats.screen, d = state.device;
  if (mat.map !== tex) { mat.map = tex; mat.needsUpdate = true; }
  { const D = DEVICES[inst.type], r = D.res || [1600, Math.round(1600 * inst.sh / inst.sw)], l = inst.orientable && d.orient === 'landscape';
    [mat, inst.mats.cover].forEach((m) => { const U = m.userData.px; if (!U) return; U.uPix.value.set(l ? r[1] : r[0], l ? r[0] : r[1]); U.uOled.value = D.os === 'ios' || D.os === 'android' || inst.type === 'watch' ? 1 : 0; U.uPixOn.value = D.photo ? 0 : 1; }); }
  const land = inst.orientable && d.orient === 'landscape';
  if (inst.uvLand !== land) { setUV(inst.screen.geometry, land); inst.uvLand = land; }
  // crop is in percent of the source; the remaining region is then fitted to the screen
  const cl = d.cropL / 100, cr = d.cropR / 100, ct = d.cropT / 100, cb = d.cropB / 100;
  const cw = Math.max(0.05, 1 - cl - cr), ch = Math.max(0.05, 1 - ct - cb);
  const win = syncDeck(), sa = (land ? inst.sh / inst.sw : inst.sw / inst.sh) * win[2] / win[3], ia = (iw * cw) / (ih * ch);
  if (d.fit === 'stretch') { tex.repeat.set(cw, ch); tex.offset.set(cl, cb); }
  else {
    let rx = 1, ry = 1; if (ia > sa) rx = sa / ia; else ry = ia / sa;
    tex.repeat.set(cw * rx, ch * ry); tex.offset.set(cl + cw * (1 - rx) * d.mediaX, cb + ch * (1 - ry) * (1 - d.scroll));
  }
  if (win[2] < 1 || win[3] < 1) { tex.repeat.x /= win[2]; tex.repeat.y /= win[3]; tex.offset.x -= win[0] * tex.repeat.x; tex.offset.y -= win[1] * tex.repeat.y; }
  mat.color.setScalar(d.bright * lidWake());
  if (inst.fold) {
    // the outer screen shows the same picture, or, with the sample screens, the phone-sized version of the app
    const own = !curMedia('screen') && d.sample !== 'wall', cv = inst.mats.cover, art = own ? placeholderTex({ type: 'duoclosed', sw: DUO_OUTER[0], sh: DUO_OUTER[1] }) : tex; if (cv.map !== tex) { cv.map = tex; cv.needsUpdate = true; } cv.color.copy(mat.color);
    FOLD.mapA.value = art; FOLD.sizeA.value.set(DUO_OUTER[0], DUO_OUTER[1]); FOLD.sizeB.value.set(inst.sw, inst.sh); FOLD.xfB.value.set(tex.repeat.x, tex.repeat.y, tex.offset.x, tex.offset.y);
    FOLD.restA.value = own ? 1 : 0; FOLD.mixA.value = own ? 1 - soft01((d.fold - 58) / 30) : 0; foldLook();
  }
  if (inst.notch) inst.notch.visible = !!d.island;
  if (inst.status) {
    const show = !!d.statusBar && !land; inst.status.visible = show;
    if (show) {
      const key = d.statusTone + '|' + inst.type;
      if (inst.statusKey !== key) {
        inst.statusKey = key; const os = inst.type === 'duoclosed' ? 'duo' : DEVICES[inst.type].os || 'ios', w = os === 'ipad' ? 1640 : 1170, h = Math.round(w * inst.sh / inst.sw);
        const sm = inst.status.material; if (sm.map) sm.map.dispose();
        sm.map = makeTex(statusCanvas(w, h, d.statusTone === 'light', os)); sm.needsUpdate = true;
      }
    }
  }
}

const box3 = new T.Box3(), tmpBox = new T.Box3();
function updateDeviceTransform() {
  const d = state.device;
  deviceRoot.position.set(d.posX, d.posY, 0);
  deviceRoot.rotation.set(d.rotX * deg, d.rotY * deg, d.rotZ * deg, 'XYZ');
  deviceRoot.scale.setScalar(d.scale);
  orient.rotation.z = inst.orientable && d.orient === 'landscape' ? -Math.PI / 2 : 0;
  placePair();
  if (inst.lid) inst.lid.rotation.x = (90 - d.lid) * deg;
  if (inst.fold) inst.fold(d.fold);
  if (inst.glare) { inst.glare.visible = d.glare > 0.001; inst.mats.glare.envMapIntensity = d.glare * 3; }
  deviceRoot.updateMatrixWorld(true);
  box3.makeEmpty(); inst.hulls.concat(pairInst ? pairInst.hulls : []).forEach((m) => { tmpBox.setFromObject(m, true); box3.union(tmpBox); });
  // a table follows the device; a desk in a room stays put, and a raised device hovers over it
  floor.position.y = box3.min.y - 0.004 - (state.surface.type === 'desk' ? d.posY : 0);
  box3.getCenter(center);
}

const DIST_K = 1.62;
let aspectNow = 16 / 9;
const DOLLY = 3, ZOOM_MAX = 100;
const optical = () => Math.max(1, state.camera.zoom / DOLLY);
const panMax = () => Math.max(1.5, state.camera.zoom * 1.35);
function camDist() { return DIST_K / Math.tan(state.camera.fov * deg / 2) / Math.min(state.camera.zoom, DOLLY); }
function updateCamera() {
  const c = state.camera, dist = camDist();
  camera.fov = c.fov; camera.zoom = optical(); camera.aspect = aspectNow;
  camera.position.set(0, 0, dist).applyEuler(new T.Euler(-c.pitch * deg, c.yaw * deg, 0, 'YXZ'));
  camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.rotateZ(-c.roll * deg);
  camera.near = Math.max(0.05, dist * 0.15); camera.far = dist + 40;
  const LW = 1000, LH = 1000 / aspectNow;
  camera.setViewOffset(LW, LH, -c.panX * LW * 0.5, c.panY * LH * 0.5, LW, LH);
  camera.updateProjectionMatrix();
}

function updateLights() {
  const L = state.light, P = LIGHTS[L.preset] || LIGHTS.studio;
  const az = L.keyAz * deg, el = L.keyEl * deg;
  const dir = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  key.position.copy(center).addScaledVector(dir, 10); key.target.position.copy(center);
  key.intensity = L.keyInt; key.color.set(L.keyColor);
  LENS_U.uKeyDir.value.copy(dir); LENS_U.uKeyCol.value.set(key.color.r, key.color.g, key.color.b).multiplyScalar(L.keyInt);
  // the floor shadow follows the key light; it can't come from below the horizon
  const on = !!L.floor && L.shadow > 0.001 && !(inst && DEVICES[inst.type].photo), sel = Math.max(L.keyEl, 4) * deg;
  shadowDir.set(Math.sin(az) * Math.cos(sel), Math.sin(sel), Math.cos(az) * Math.cos(sel)).normalize();
  shadowSoft = L.soft;
  fill.position.copy(center).add(new T.Vector3(-dir.x, 0.25, -dir.z * 0.4).multiplyScalar(10)); fill.target.position.copy(center);
  fill.intensity = L.keyInt * 0.2; fill.color.set(P.sky);
  floorMat.uniforms.opacity.value = L.shadow; floorMat.uniforms.conOn.value = L.contact ? 1 : 0; floor.visible = on || surfaceOn(); updateSurface();
  [inst, pairInst].forEach((it) => it && Object.entries(it.mats).forEach(([k, m]) => { if (k !== 'glare' && m.envMapIntensity !== undefined) m.envMapIntensity = L.env; }));
}

const BG_MODES = { solid: 0, linear: 1, radial: 2, image: 3, transparent: 4, motion: 5 };
const MOVES = { silk: 'Silk', drift: 'Drift', aurora: 'Aurora', waves: 'Waves', dots: 'Dots', rays: 'Light rays', ripples: 'Ripples', water: 'Water' };
// from one colour: the sheet it moves over, two neighbours on the colour wheel and a bright one
function movePalette(m) {
  const c = hexRGB(m.color), t = new T.Color(c.x, c.y, c.z), h = t.getHSL({}), at = (dh, s, l) => { const q = new T.Color().setHSL(((h.h + dh) % 1 + 1) % 1, clamp(s, 0, 1), clamp(l, 0, 1)); return new T.Vector3(q.r, q.g, q.b); };
  return m.dark ? [at(0.03, h.s * 0.55, 0.055), at(0, h.s, Math.max(h.l, 0.5)), at(0.11, h.s * 0.95, 0.46), at(-0.09, h.s, 0.72)] : [at(0.02, h.s * 0.5, 0.955), at(0, h.s * 0.95, Math.min(Math.max(h.l, 0.66), 0.8)), at(0.1, h.s * 0.85, 0.8), at(-0.12, h.s * 0.95, 0.83)];
}
let moveClock = 0;
function setMove(m, clock = moveClock) {
  const U = finalMat.uniforms, D = Math.max(state.tl.duration, 0.5); U.mvKind.value = Math.max(0, Object.keys(MOVES).indexOf(m.kind)); U.mvDark.value = m.dark ? 1 : 0; U.mvAmt.value = m.amount;
  // how far the loop reaches and how many whole turns it makes give the speed you set, whatever the length
  U.mvLoop.value = 0.045 * m.speed * D; U.mvN.value = m.speed < 0.02 ? 0 : Math.max(1, Math.round(m.speed * D / 6)); U.mvTurn.value = clock / D * Math.PI * 2; movePalette(m).forEach((v, i) => U['mv' + 'ABCD'[i]].value.copy(v));
}
function updateBg() {
  const b = state.bg, U = finalMat.uniforms;
  let img = null;
  if (b.mode === 'preset') img = generatedBg('preset', b.preset);
  else if (b.mode === 'image') img = b.gallery === 'upload' ? curMedia('bg') : generatedBg('gallery', b.gallery);
  let mode = b.mode === 'preset' ? 3 : (BG_MODES[b.mode] ?? 1); if (mode === 3 && !img) mode = 0;
  U.bgMode.value = mode; U.bg1.value.copy(hexRGB(b.c1)); U.bg2.value.copy(hexRGB(b.c2)); U.bgAngle.value = b.angle; U.bgDim.value = b.dim;
  if (img) { U.tBgImg.value = img.tex; U.bgAspect.value = img.w / img.h; } else U.tBgImg.value = blankTex;
  if (mode === 5) setMove(b.move);
  $('#frame').classList.toggle('transparent', mode === 4);
}

function applyState() {
  const d = state.device;
  if (!DEVICES[d.type]) d.type = 'phone';
  if (!DEVICES[d.type].finishes.includes(d.finish) && !(d.finish === 'custom' && canPaint(d.type))) d.finish = DEVICES[d.type].finishes[0];
  if (d.type === 'card') syncCard();
  if (!inst || inst.type !== d.type) switchDevice(d.type);
  { const k = d.finish + inst.type + (d.finish === 'custom' ? d.color : ''); if (applied.finish !== k) { applyFinish(); applied.finish = k; } }
  { const D = DEVICES[inst.type]; GRAIN.metal.value = (+d.grain || 0) * (D.satin ? 1 : 0.4); GRAIN.glass.value = (+d.grain || 0) * (D.matteBack || D.satin ? 1 : 0.5); }
  syncPhoto();
  updateScreenTexture(); syncPair(); updateDeviceTransform(); updateCamera(); buildEnv(); updateLights(); updateBg();
  renderer.shadowMap.needsUpdate = true;
  dirty = true;
}

const _fwd = new T.Vector3(), _tmp = new T.Vector3();
function viewDepth(p) { camera.getWorldDirection(_fwd); return _tmp.copy(p).sub(camera.position).dot(_fwd); }
let seed = 0;
/* Autofocus. At normal distances it holds the middle of the device; closer in it focuses on whatever is in the
   middle of the frame, read from a few points there, the way a camera's centre focus area works. */
const afRay = new T.Raycaster(), afN = new T.Vector2();
function autoFocus() {
  const mid = viewDepth(center); if (state.camera.zoom < 1.8) return mid;
  let s = 0, n = 0; [[0, 0], [0.16, 0], [-0.16, 0], [0, 0.2], [0, -0.2]].forEach(([x, y], i) => {
    if (i && n && i > 2) return; afRay.setFromCamera(afN.set(x, y), camera);
    const h = afRay.intersectObject(deviceRoot, true).find((q) => !q.object.userData.shade); if (h) { s += viewDepth(h.point); n++; }
  });
  const k = clamp((state.camera.zoom - 1.8) / 1.2, 0, 1); return n ? mid + (s / n - mid) * k : mid;
}
function renderFrame(target = null, again = false) {
  const w = RT.scene.width, h = RT.scene.height, scale = h / 1080, L = state.lens, F = state.fx;
  if (state.bg.mode === 'motion') setMove(state.bg.move);
  if (roomOn()) glassMat.uniforms.turn.value = (moveClock / Math.max(state.tl.duration, 0.5)) % 1;
  { const U = finalMat.uniforms; U.res.value.set(w, h); U.aspect.value = w / h; U.bgBlur.value = state.bg.blur * scale; }
  const real = floor.visible && floor.material === surfMat;
  if (!again) { screenLight(); floorShadow(); } if (real) mirrorPass(w, h);
  renderer.setRenderTarget(RT.scene); renderer.clear(); renderer.render(scene, camera);
  let color = RT.scene.texture;
  if (L.mode === 'depth' && L.blur > 0.05) {
    const fv = floor.visible; if (!real) floor.visible = false;   // a real table goes out of focus too
    scene.overrideMaterial = depthMat; renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(RT.depth); renderer.clear(); renderer.render(scene, camera);
    renderer.setClearColor(0x000000, 0); scene.overrideMaterial = null; floor.visible = fv;
    const U = dofMat.uniforms;
    U.tColor.value = color; U.tDepth.value = RT.depth.texture; U.res.value.set(w, h);
    U.near.value = camera.near; U.far.value = camera.far;
    U.focus.value = L.auto ? autoFocus() : L.focus;
    // the closer the lens, the thinner the slice that stays sharp
    U.range.value = L.range / optical(); U.falloff.value = L.falloff / optical(); U.maxR.value = L.blur * scale; U.boost.value = L.boost; U.shape.value = L.shape === 'hex' ? 1 : 0;
    pass(dofMat, RT.dof); color = RT.dof.texture;
  }
  const SB = { tilt: 1, spot: 2, motion: 3, zoom: 4 }[L.mode];
  if (SB && L.blur > 0.05) {
    const S = sblurMat.uniforms;
    S.tColor.value = color; S.res.value.set(w, h); S.mode.value = SB; S.amount.value = L.blur * scale; S.aspect.value = w / h;
    S.tiltPos.value = 1 - L.tiltPos; S.tiltWidth.value = L.tiltWidth; S.tiltFeather.value = L.tiltFeather; S.tiltAngle.value = L.tiltAngle;
    S.rc.value.set(L.radCX, 1 - L.radCY); S.radSharp.value = L.radSharp; S.radFeather.value = L.radFeather; S.dirAngle.value = L.dirAngle;
    pass(sblurMat, RT.dof); color = RT.dof.texture;
  }
  const U = finalMat.uniforms;
  const on = (t) => F.list.some((e) => e.type === t && e.on);
  const v = (t, k, off = 0) => (on(t) ? F[k] : off);
  if (on('bloom') && F.bloom > 0) {
    const hw = RT.bA.width, hh = RT.bA.height;
    brightMat.uniforms.tColor.value = color; brightMat.uniforms.th.value = F.bloomTh; pass(brightMat, RT.bA);
    blurMat.uniforms.res.value.set(hw, hh);
    [1, 2.6].forEach((m) => {
      blurMat.uniforms.rad.value = F.bloomRad * m * Math.max(scale, 0.25);
      blurMat.uniforms.tColor.value = RT.bA.texture; blurMat.uniforms.dir.value.set(1, 0); pass(blurMat, RT.bB);
      blurMat.uniforms.tColor.value = RT.bB.texture; blurMat.uniforms.dir.value.set(0, 1); pass(blurMat, RT.bA);
    });
    U.tBloom.value = RT.bA.texture;
  }
  U.tScene.value = color; U.res.value.set(w, h); U.scale.value = scale; U.aspect.value = w / h; U.seed.value = seed;
  U.exposure.value = v('colour', 'exposure'); U.contrast.value = v('colour', 'contrast'); U.saturation.value = v('colour', 'saturation');
  U.temp.value = v('colour', 'temp'); U.tint.value = v('colour', 'tint'); U.tone.value = on('colour') && F.tone === 'filmic' ? 1 : 0;
  U.bloom.value = v('bloom', 'bloom'); U.sharpen.value = v('sharpen', 'sharpen'); U.sharpenRad.value = F.sharpenRad;
  U.ca.value = v('ca', 'ca'); U.vignette.value = v('vignette', 'vignette'); U.vignetteSoft.value = F.vignetteSoft;
  U.grain.value = v('grain', 'grain'); U.grainSize.value = F.grainSize;
  U.fisheye.value = v('fisheye', 'fisheye'); U.pixel.value = v('pixel', 'pixel'); U.pixelSize.value = F.pixelSize;
  U.leak.value = v('leak', 'leak'); U.leakAngle.value = F.leakAngle; U.leakColor.value.copy(hexRGB(F.leakColor)); U.fade.value = v('fade', 'fade');
  U.bgBlur.value = state.bg.blur * scale;
  pass(finalMat, target);
}
/* Smoothing. One drawing can only be so clean: a highlight thinner than a pixel breaks into dots, metal grain sparkles
   and wide blurs show their samples. So once the picture holds still it is drawn again up to 16 times, each time moved by
   a fraction of a pixel and with its blur samples turned, and the drawings are averaged. Stills and video frames are made
   the same way, and motion blur averages moments in the same go. */
const SM = { n: 0, at: 0, max: halfOK ? 16 : 0, one: null, sum: null };
const addMat = passMat('uniform sampler2D tA; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tA, vUv) * w; }', { tA: { value: null }, w: { value: 1 } });
Object.assign(addMat, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
// a last step of noise, under one level of brightness, keeps long gradients free of bands
const showMat = passMat(`uniform sampler2D tA; uniform float w, noise; uniform int part; varying vec2 vUv;
  float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){ vec4 c = texture2D(tA, vUv) * w; vec2 p = gl_FragCoord.xy; vec3 n = vec3(h(p) + h(p + 71.7), h(p + 13.1) + h(p + 97.3), h(p + 37.9) + h(p + 53.5)) - 1.0;
    gl_FragColor = part == 1 ? vec4(c.rgb / max(c.a, 0.002), 1.0) : part == 2 ? vec4(vec3(c.a), 1.0) : vec4(c.rgb + n * noise * c.a, c.a); }`, { tA: { value: null }, w: { value: 1 }, noise: { value: 0 }, part: { value: 0 } });
const spread = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
function nudge(k) {
  updateCamera(); TURN.value = k ? spread(k, 5) : 0; if (!k) return;
  camera.view.offsetX += (spread(k, 2) - 0.5) * camera.view.fullWidth / RT.scene.width; camera.view.offsetY += (spread(k, 3) - 0.5) * camera.view.fullHeight / RT.scene.height; camera.updateProjectionMatrix();
}
// adds drawing k of n; `same` says nothing but the nudge has changed since the last one
function addDrawing(k, n, same = true) {
  const w = RT.scene.width, h = RT.scene.height;
  if (!SM.one) { SM.one = new T.WebGLRenderTarget(w, h, { type: RT_TYPE, depthBuffer: false }); SM.sum = SM.one.clone(); } else if (SM.one.width !== w || SM.one.height !== h) { SM.one.setSize(w, h); SM.sum.setSize(w, h); }
  nudge(k); renderFrame(SM.one, same && k > 0); nudge(0);
  if (!k) { renderer.setRenderTarget(SM.sum); renderer.clear(); }
  addMat.uniforms.tA.value = SM.one.texture; addMat.uniforms.w.value = 1 / n; renderer.autoClear = false; pass(addMat, SM.sum); renderer.autoClear = true; renderer.setRenderTarget(null);
}
function showDrawings(done, n, noise = 1 / 255, part = 0) { const U = showMat.uniforms; U.tA.value = SM.sum.texture; U.w.value = n / done; U.noise.value = noise; U.part.value = part; pass(showMat, null); }

let toastTimer = 0;
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
let cancelExport = false;
function busy(on, text, p) {
  $('#busy').hidden = !on; if (text) $('#busyText').textContent = text;
  if (p != null) $('#busyBar').style.width = Math.round(p * 100) + '%';
}

const stage = $('#stage'), frame = $('#frame');
// corner handles on the stage, for nudging the screen onto the phone
let photoEdit = false, photoDrag = null;
const cornerLayer = (() => {
  const L = document.createElement('div'); L.className = 'cornerlayer'; L.hidden = true;
  L.innerHTML = '<svg aria-hidden="true"><polygon/></svg>' + [0, 1, 2, 3].map((i) => `<button type="button" class="corner" data-i="${i}" aria-label="${['Top left', 'Top right', 'Bottom right', 'Bottom left'][i]} screen corner"></button>`).join('');
  frame.appendChild(L); return L;
})();
const rayPhoto = new T.Raycaster(), ndc = new T.Vector2();
function photoUVAt(cx, cy) {
  const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  rayPhoto.setFromCamera(ndc, camera); const hit = rayPhoto.intersectObject(inst.screen, false)[0];
  return hit && hit.uv ? [clamp(hit.uv.x, 0, 1), clamp(1 - hit.uv.y, 0, 1)] : null;
}
function placeCorners() {
  const show = !!inst && !!DEVICES[inst.type].photo && photoEdit && !exporting;
  cornerLayer.hidden = !show; if (!show) return;
  const r = canvas.getBoundingClientRect(), fr = frame.getBoundingClientRect(), pts = [];
  inst.screen.updateMatrixWorld(true);
  (state.device.corners || PHOTO_DEFAULT).forEach(([x, y], i) => {
    const p = new T.Vector3(x - 0.5, 0.5 - y, 0).applyMatrix4(inst.screen.matrixWorld).project(camera);
    const px = (p.x + 1) / 2 * r.width + r.left - fr.left, py = (1 - p.y) / 2 * r.height + r.top - fr.top;
    const b = cornerLayer.querySelector(`[data-i="${i}"]`); b.style.transform = `translate(${px}px, ${py}px)`; pts.push(`${px},${py}`);
  });
  cornerLayer.querySelector('polygon').setAttribute('points', pts.join(' '));
}
cornerLayer.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.corner'); if (!b) return;
  e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId);
  photoDrag = { i: +b.dataset.i }; b.classList.add('dragging');
});
cornerLayer.addEventListener('pointermove', (e) => {
  if (!photoDrag) return; const uv = photoUVAt(e.clientX, e.clientY); if (!uv) return;
  const c = (state.device.corners || PHOTO_DEFAULT).map((p) => p.slice()); c[photoDrag.i] = uv; state.device.corners = c;
  applyState(); placeCorners();
});
const endCornerDrag = (e) => { if (!photoDrag) return; const b = cornerLayer.querySelector('.dragging'); if (b) b.classList.remove('dragging'); photoDrag = null; applyState(); syncControls(); commit(); };
cornerLayer.addEventListener('pointerup', endCornerDrag); cornerLayer.addEventListener('pointercancel', endCornerDrag);
cornerLayer.addEventListener('keydown', (e) => {
  const b = e.target.closest('.corner'); if (!b) return;
  const step = e.shiftKey ? 0.01 : 0.002, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]; if (!mv) return;
  e.preventDefault(); e.stopPropagation();
  const c = (state.device.corners || PHOTO_DEFAULT).map((p) => p.slice()), i = +b.dataset.i; c[i] = [clamp(c[i][0] + mv[0], 0, 1), clamp(c[i][1] + mv[1], 0, 1)];
  state.device.corners = c; applyState(); placeCorners(); commit();
});

function stageArea() {
  const r = stage.getBoundingClientRect(), small = r.width < 640;
  const padX = 0, padTop = 0, padBot = small ? 0 : 2;
  return { aw: Math.max(80, r.width - 2 * padX), ah: Math.max(80, r.height - padTop - padBot), padTop };
}
function aspectRatio() {
  const o = state.out;
  if (o.aspect === 'fill') { const a = stageArea(); return a.aw / a.ah; }
  if (o.aspect === 'custom') return clamp(o.cw, 16, 99999) / clamp(o.ch, 16, 99999);
  if (!/^[\d.]+:[\d.]+$/.test(o.aspect)) return 16 / 9;
  const [a, b] = o.aspect.split(':').map(Number); return a / b;
}
function previewPR() {
  const dpr = window.devicePixelRatio || 1;
  return { auto: Math.min(dpr, 2), high: Math.min(dpr * 1.5, 3), max: Math.min(dpr * 2, 4) }[state.out.preview] || Math.min(dpr, 2);
}
let cssW = 640, cssH = 360, exporting = false;
let fullW = 4, fullH = 4, lowQ = false, lowTimer = 0;
// While things move, the picture is drawn at 60% size, but only for scenes this computer has just failed to keep up with
// at full size. Full quality returns as soon as you stop. A laptop's graphics card is slow for a moment after resting, so
// a scene that then runs easily at 60% gets another try at full size, twice.
const slowFor = new Map(); let slowRun = 0, drew = false, lowDrawn = 0, lowFast = 0;
const tooSlow = () => { const r = slowFor.get(sceneWeight()); return !!r && r.on; };
const sceneWeight = () => [fullW, state.lens.mode, surfaceOn() ? state.surface.type : '', ...state.fx.list.filter((e) => e.on).map((e) => e.type)].join();
function watchPace(gap) {
  if (lowQ) { if (drew) { lowDrawn++; if (gap < 19) lowFast++; } slowRun = 0; return; }
  slowRun = drew ? (gap > 24 ? slowRun + 1 : Math.max(0, slowRun - 2)) : 0;
  if (slowRun >= 10) { const k = sceneWeight(), r = slowFor.get(k) || { n: 0 }; slowFor.set(k, { n: r.n + 1, on: true }); slowRun = lowDrawn = lowFast = 0; }
}
function endLow() {
  lowQ = false; const r = slowFor.get(sceneWeight()); if (r && r.n < 3 && lowDrawn > 20 && lowFast > lowDrawn * 0.9) r.on = false; lowDrawn = lowFast = 0;
}
function markInteract() {
  if (exporting) return;
  if (!lowQ) { if (!tooSlow()) return; lowQ = true; sizeTargets(Math.max(2, Math.round(fullW * 0.6)), Math.max(2, Math.round(fullH * 0.6))); }
  clearTimeout(lowTimer);
  lowTimer = setTimeout(() => { endLow(); if (!exporting) { sizeTargets(fullW, fullH); dirty = true; } }, 220);
}
function layout() {
  if (exporting) return;
  const { aw, ah, padTop } = stageArea();
  const ar = aspectRatio(); let w = aw, h = w / ar; if (h > ah) { h = ah; w = h * ar; }
  cssW = Math.round(w); cssH = Math.round(h);
  frame.style.width = cssW + 'px'; frame.style.height = cssH + 'px';
  frame.style.top = (padTop + (ah - cssH) / 2) + 'px';
  let pr = previewPR(); pr = Math.min(pr, MAX_OUT / Math.max(cssW, cssH));
  renderer.setPixelRatio(pr); renderer.setSize(cssW, cssH);
  fullW = renderer.domElement.width; fullH = renderer.domElement.height; lowQ = false; clearTimeout(lowTimer);
  sizeTargets(fullW, fullH);
  aspectNow = cssW / cssH; updateCamera(); dirty = true; refreshInfo();
}
new ResizeObserver(() => layout()).observe(stage);

const hist = { stack: [], i: -1 };
function commit() {
  const s = JSON.stringify(state);
  if (hist.stack[hist.i] === s) return;
  hist.stack.splice(hist.i + 1); hist.stack.push(s);
  if (hist.stack.length > 150) hist.stack.shift();
  hist.i = hist.stack.length - 1; updateUndoUI(); scheduleAutosave(); renderTimeline();
}
function restoreSnap(s) { state = JSON.parse(s); applyState(); layout(); syncControls(); renderTimeline(); updateUndoUI(); scheduleAutosave(); }
function undo() { if (hist.i > 0) { hist.i--; restoreSnap(hist.stack[hist.i]); } }
function redo() { if (hist.i < hist.stack.length - 1) { hist.i++; restoreSnap(hist.stack[hist.i]); } }
function updateUndoUI() { $('#undoBtn').disabled = hist.i <= 0; $('#redoBtn').disabled = hist.i >= hist.stack.length - 1; }

let playT = 0, selTime = null, keyHintShown = false;
function edit(p, v) {
  markInteract(); if (p === 'device.fold') nudgeHinge();
  setPath(state, p, v);
  if (ANIM.includes(p)) keyEdit(p, v);
  if (p === 'out.aspect' || p === 'out.cw' || p === 'out.ch' || p === 'out.preview') layout();
  if (p === 'device.type') applyDevicePose();
  if (p === 'fx.bloom' || p === 'fx.grain' || p === 'fx.vignette') { const k = p.slice(3), e = state.fx.list.find((x) => x.type === k); if (e) e.on = true; else if (v > 0) state.fx.list.push({ type: k, on: true }); }
  applyState(); syncControls();
}
function applyDevicePose() {
  const P = DEVICES[state.device.type].pose;
  Object.assign(state.device, { rotX: P.rotX, rotY: P.rotY, rotZ: P.rotZ, posX: 0, posY: 0 });
  if (!DEVICES[state.device.type].finishes.includes(state.device.finish) && !(state.device.finish === 'custom' && canPaint(state.device.type))) state.device.finish = DEVICES[state.device.type].finishes[0];
  Object.assign(state.camera, { pitch: P.pitch, yaw: P.yaw, roll: 0, panX: 0, panY: 0 });
  if (!DEVICES[state.device.type].orientable) state.device.orient = 'portrait';
  if (P.fold != null) state.device.fold = P.fold;
  if (DEVICES[state.device.type].photo) fitPhoto(curMedia('photo'));
}
/* each animatable property has its own track of {t, v} keys */
const near = (a, b) => Math.abs(a - b) < 0.03;
function keyIndex(tr, t) { return tr ? tr.findIndex((k) => near(k.t, t)) : -1; }
function setKey(p, t, v) {
  const tr = state.tl.tracks[p] || (state.tl.tracks[p] = []);
  const i = keyIndex(tr, t);
  if (i >= 0) tr[i].v = v; else { tr.push({ t: +t.toFixed(3), v }); tr.sort((a, b) => a.t - b.t); }
}
function removeKey(p, t) {
  const tr = state.tl.tracks[p]; if (!tr) return;
  const i = keyIndex(tr, t); if (i >= 0) tr.splice(i, 1);
  if (!tr.length) delete state.tl.tracks[p];
}
function hasKeys() { return Object.keys(state.tl.tracks).length > 0; }
function keyTimes() {
  const ts = [];
  Object.values(state.tl.tracks).forEach((tr) => tr.forEach((k) => { if (!ts.some((t) => Math.abs(t - k.t) < 0.01)) ts.push(k.t); }));
  return ts.sort((a, b) => a - b);
}
/* shots: clips on the timeline, each a camera move from a start pose to an end pose */
let selShot = null, shotHintKey = '';
const poseNow = () => { const v = {}; ANIM.forEach((p) => { v[p] = getPath(state, p); }); return v; };
const shotsSorted = () => state.shots.slice().sort((a, b) => a.t0 - b.t0);
function prevShot(s, L = shotsSorted()) { return L.filter((x) => x.t0 < s.t0 - 1e-6).pop() || null; }
function shotAt(t) { const L = shotsSorted(); if (!L.length) return null; let cur = L[0]; for (const s of L) if (t >= s.t0 - 1e-6) cur = s; return cur; }
function shotStart(s) { if (s.link) { const pv = prevShot(s); if (pv) return pv.b; } return s.a; }
function applyShots(t) {
  const s = shotAt(t); if (!s) return false;
  const a = shotStart(s), b = s.b, ease = EASE[s.ease || state.tl.ease] || EASE.inout;
  const e = ease(clamp((t - s.t0) / Math.max(s.dur, 1e-3), 0, 1));
  ANIM.forEach((p) => { if (a[p] != null && b[p] != null && !state.tl.tracks[p]) setPath(state, p, lerp(a[p], b[p], e)); });
  // a zoom reads as steady when it multiplies rather than adds, and the aim has to travel with it, so a long
  // pull-out never drifts off the device on the way
  const za = a['camera.zoom'], zb = b['camera.zoom'], C = state.camera, K = state.tl.tracks;
  if (za > 0 && zb > 0 && Math.abs(za - zb) > 1e-6 && !K['camera.zoom']) {
    C.zoom = za * Math.pow(zb / za, e);
    ['panX', 'panY'].forEach((k) => { const p = 'camera.' + k; if (!K[p]) C[k] = lerp(a[p] / za, b[p] / zb, e) * C.zoom; });
  }
  return true;
}
function fitDuration() { if (state.shots.length) state.tl.duration = +Math.max(0.5, ...state.shots.map((s) => s.t0 + s.dur)).toFixed(3); }
function shotEdit(p, v) {
  const s = shotAt(playT); if (!s) return false;
  const end = (playT - s.t0) / s.dur > 0.5 ? 'b' : 'a';
  if (end === 'a' && s.link && prevShot(s)) prevShot(s).b[p] = v; else s[end][p] = v;
  const target = end === 'a' ? s.t0 : s.t0 + s.dur - 0.001;
  if (Math.abs(playT - target) > 0.002) { playT = target; if (typeof updateHead === 'function') updateHead(); }
  selShot = s.id;
  const k = s.id + end; if (shotHintKey !== k) { shotHintKey = k; toast(`Editing the ${end === 'a' ? 'start' : 'end'} of ${s.name}.`); }
  return true;
}
function addShot() {
  const L = shotsSorted(), t0 = L.length ? Math.max(...L.map((s) => s.t0 + s.dur)) : 0, pose = poseNow();
  const s = { id: 's' + Date.now().toString(36), name: 'Shot ' + (state.shots.length + 1), t0: +t0.toFixed(3), dur: 3, a: clone(pose), b: clone(pose), link: false };
  state.shots.push(s); fitDuration(); selShot = s.id; playT = s.t0 + s.dur - 0.001;
  commit(); renderTimeline(); syncControls();
  toast(`${s.name} added. Change the view to set where it ends, then go to its start to set where it begins.`, 5000);
}
function deleteShot(id) {
  state.shots = state.shots.filter((s) => s.id !== id); selShot = null;
  if (state.shots.length) fitDuration();
  commit(); renderTimeline(); applyTimeline(playT); syncControls();
}

function keyEdit(p, v) {
  if (!state.tl.tracks[p] && state.shots.length && shotEdit(p, v)) return;
  const tr = state.tl.tracks[p];
  if (tr && keyIndex(tr, playT) >= 0) { setKey(p, playT, v); return; }
  if (state.tl.autokey) { setKey(p, playT, v); renderTimeline(); return; }
  if (tr && !keyHintShown) { keyHintShown = true; toast('This value is animated. Press its diamond to key it here, or turn on auto-key.', 4200); }
}
function toggleKey(p) {
  const tr = state.tl.tracks[p];
  if (tr && keyIndex(tr, playT) >= 0) removeKey(p, playT); else setKey(p, playT, getPath(state, p));
  commit(); renderTimeline(); syncControls();
}

const ctrls = [];
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
let uid = 0;
function sec(parent, title, when) {
  const s = el('section', 'sec'); if (title) s.appendChild(el('h3', null, title));
  parent.appendChild(s); if (when) ctrls.push({ el: s, when, sync() {} }); return s;
}
let barGen = 1; addEventListener('resize', () => { barGen++; });   // bar widths are measured once, and again after a resize
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { barGen++; syncControls(); });
function slider(parent, p, label, min, max, step, o = {}) {
  // A compact property row: the bar itself is the slider (drag it, or use arrow keys),
  // with a typed value box and, for animatable values, a keyframe button.
  const row = el('div', 'prop'), id = 'c' + (++uid);
  const bar = el('div', 'pbar'); bar.id = id; bar.tabIndex = 0; bar.setAttribute('role', 'slider');
  bar.setAttribute('aria-label', label); bar.setAttribute('aria-valuemin', min); bar.setAttribute('aria-valuemax', max);
  bar.title = 'Drag to adjust, hold Shift for fine steps. Double-click to reset.';
  const fill = el('span', 'pfill'), mark = el('span', 'pmark'), lab = el('span', 'plabel', escapeHTML(label));
  bar.append(fill, mark, lab);
  const box = el('label', 'pval'), n = el('input'); n.type = 'number'; n.step = o.log ? 0.01 : step; n.setAttribute('aria-label', label + ' value');
  box.appendChild(n); if (o.unit) box.appendChild(el('span', 'punit', o.unit));
  row.append(bar, box);
  let kb = null;
  if (ANIM.includes(p)) {
    kb = el('button', 'kbtn'); kb.type = 'button'; kb.setAttribute('aria-label', 'Keyframe ' + label);
    kb.title = 'Add or remove a keyframe for ' + label + ' at the playhead';
    kb.addEventListener('click', () => toggleKey(p)); box.prepend(kb);
  }
  parent.appendChild(row);
  const dec = o.log ? 2 : (String(step).split('.')[1] || '').length;
  const toT = (v) => (o.log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min));
  const fromT = (t) => (o.log ? min * Math.pow(max / min, t) : min + t * (max - min));
  const snap = (v) => clamp(+(Math.round(v / step) * step).toFixed(6), min, max);
  const dis = () => !!(o.disabled && o.disabled());
  bar.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || dis()) return;
    bar.setPointerCapture(e.pointerId); bar.focus({ preventScroll: true });
    const x0 = e.clientX, w = bar.getBoundingClientRect().width, t0 = toT(getPath(state, p)); let moved = false;
    const mv = (ev) => {
      const dx = ev.clientX - x0; if (Math.abs(dx) > 2) moved = true; if (!moved) return;
      edit(p, snap(fromT(clamp(t0 + (ev.shiftKey ? 0.1 : 1) * dx / w, 0, 1))));
    };
    const up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); if (moved) commit(); };
    bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
  });
  bar.addEventListener('keydown', (e) => {
    if (dis()) return;
    const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (k) { e.preventDefault(); const t = toT(getPath(state, p)) + k * (e.shiftKey ? 0.1 : 0.01); edit(p, snap(fromT(clamp(t, 0, 1)))); clearTimeout(bar._t); bar._t = setTimeout(commit, 400); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); edit(p, e.key === 'Home' ? min : max); commit(); }
  });
  bar.addEventListener('dblclick', () => { if (!dis()) { edit(p, getPath(DEFAULTS, p)); commit(); } });
  // a typed number may go past the bar where the property allows it (a macro zoom, a far pan)
  n.addEventListener('change', () => { const v = +n.value; if (isFinite(v)) { edit(p, clamp(v, o.min ?? min, o.max ?? max)); commit(); } });
  // bipolar ranges fill from zero, others from the left
  const zeroT = min < 0 && max > 0 && !o.log ? toT(0) : 0;
  const c = { el: row, when: o.when, sync() {
    const v = getPath(state, p), t = clamp(toT(v), 0, 1);
    const a = Math.min(t, zeroT), b = Math.max(t, zeroT);
    fill.style.left = (a * 100).toFixed(2) + '%'; fill.style.width = ((b - a) * 100).toFixed(2) + '%'; mark.style.left = `clamp(5px, ${(t * 100).toFixed(2)}%, calc(100% - 5px))`;
    if (barGen !== c.gen && bar.offsetWidth) { c.gen = barGen; c.edge = (lab.offsetLeft + lab.scrollWidth + 5) / bar.offsetWidth; c.from = (lab.offsetLeft - 4) / bar.offsetWidth; }
    mark.classList.toggle('open', t > (c.from || 0) && t < (c.edge || 0));
    bar.setAttribute('aria-valuenow', (+v).toFixed(dec)); bar.setAttribute('aria-valuetext', (+v).toFixed(dec) + (o.unit ? ' ' + o.unit : ''));
    if (document.activeElement !== n) n.value = (+v).toFixed(dec);
    const d = dis(); n.disabled = d; bar.setAttribute('aria-disabled', String(d)); row.classList.toggle('dis', d);
    if (kb) { const tr = state.tl.tracks[p]; kb.classList.toggle('anim', !!tr); kb.setAttribute('aria-pressed', String(!!tr && keyIndex(tr, playT) >= 0)); }
  } };
  ctrls.push(c); return c;
}
function seg(parent, p, label, opts, o = {}) {
  const row = el('div', 'row'); if (label) row.appendChild(el('div', 'lbl', label));
  const g = el('div', 'seg'); g.setAttribute('role', 'group'); if (label) g.setAttribute('aria-label', label);
  const bs = opts.map(([v, t]) => { const b = el('button', null, t); b.type = 'button'; b.addEventListener('click', () => { edit(p, v); commit(); if (o.after) o.after(v); }); g.appendChild(b); return [v, b]; });
  row.appendChild(g); parent.appendChild(row);
  ctrls.push({ el: row, when: o.when, sync() { const cur = getPath(state, p); bs.forEach(([v, b]) => b.setAttribute('aria-pressed', String(v === cur))); } });
}
function selectCtl(parent, p, label, opts, o = {}) {
  const row = el('div', o.stack ? 'row' : 'row inline pill'), id = 'c' + (++uid);
  const lab = el('label', 'lbl', label); lab.htmlFor = id;
  const s = el('select', o.stack ? 'wide' : null); s.id = id; opts.forEach(([v, t]) => { const op = el('option', null, t); op.value = v; s.appendChild(op); });
  s.addEventListener('change', () => { edit(p, o.num ? +s.value : s.value); if (o.after) o.after(); commit(); });
  row.append(lab, s); parent.appendChild(row);
  ctrls.push({ el: row, when: o.when, sync() { s.value = String(getPath(state, p)); } });
}
function colorCtl(parent, p, label, o = {}) {
  const row = el('div', 'row inline pill'), id = 'c' + (++uid);
  const lab = el('label', 'lbl', label); lab.htmlFor = id;
  const wrap = el('div', 'colorwrap'), c = el('input'); c.type = 'color'; c.id = id;
  const t = el('input', 'hex'); t.type = 'text'; t.maxLength = 7; t.spellcheck = false; t.setAttribute('aria-label', label + ' hex value');
  c.addEventListener('input', () => edit(p, c.value)); c.addEventListener('change', () => commit());
  t.addEventListener('change', () => { if (/^#?[0-9a-f]{6}$/i.test(t.value)) { edit(p, '#' + t.value.replace('#', '').toLowerCase()); commit(); } else t.value = getPath(state, p); });
  wrap.append(c, t); row.append(lab, wrap); parent.appendChild(row);
  ctrls.push({ el: row, when: o.when, sync() { const v = getPath(state, p); c.value = v; if (document.activeElement !== t) t.value = v; } });
}
function textCtl(parent, p, label, o = {}) {
  const row = el('div', 'row inline pill'), id = 'c' + (++uid), lab = el('label', 'lbl', label), t = el('input', 'textin'); lab.htmlFor = t.id = id; t.type = 'text'; t.maxLength = 80; t.spellcheck = false; t.autocomplete = 'off';
  t.addEventListener('input', () => edit(p, t.value)); t.addEventListener('change', () => commit()); row.append(lab, t); parent.appendChild(row);
  ctrls.push({ el: row, when: o.when, sync() { if (document.activeElement !== t) t.value = getPath(state, p) || ''; } });
}
function toggleCtl(parent, p, label, o = {}) {
  const row = el('div', 'row inline pill');
  const b = el('button', 'switch'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', label);
  b.addEventListener('click', () => { edit(p, !getPath(state, p)); commit(); });
  row.append(el('span', 'lbl', label), b); parent.appendChild(row);
  ctrls.push({ el: row, when: o.when, sync() { b.setAttribute('aria-checked', String(!!getPath(state, p))); } });
}
function btn(parent, label, fn, cls = 'ghost') { const b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', fn); parent.appendChild(b); return b; }
function info(parent, fn, cls = 'info', when) { const d = el('p', cls); parent.appendChild(d); ctrls.push({ el: d, when, sync() { d.innerHTML = fn(); } }); return d; }

function syncControls() {
  for (const c of ctrls) { if (c.when) c.el.hidden = !c.when(); c.sync(); }
  syncReadout();
}

const DEVICE_GROUPS = [['Phones', ['iphone18pro', 'iphone18promax', 'phone', 'iphone17promax', 'iphone17', 'iphoneair', 'flat', 'pixel']], ['Foldables', ['duo', 'duoclosed']], ['Photo', ['photo']], ['Tablets', ['tablet', 'ipadair']],
  ['Laptops', ['laptop', 'laptop16', 'air13', 'air15', 'neo']], ['Watches', ['watch']], ['Displays', ['display']], ['Flat', ['card', 'browser']]];
const DEVICE_ICONS = {
  phone: '<rect x="8" y="2.5" width="8" height="19" rx="2.6"/>', flat: '<rect x="8" y="2.5" width="8" height="19" rx="1.4"/>',
  tablet: '<rect x="5" y="2.5" width="14" height="19" rx="2.2"/>', laptop: '<rect x="5" y="5" width="14" height="10" rx="1.2"/><path d="M2.5 18.5h19"/>',
  display: '<rect x="3" y="4" width="18" height="11" rx="1"/><path d="M10 15l-1 4h6l-1-4M8 19.5h8"/>',
  watch: '<rect x="7" y="7" width="10" height="10" rx="3"/><path d="M9 7V3h6v4M9 17v4h6v-4"/>',
  browser: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M3 8.5h18"/>',
  card: '<rect x="3.5" y="6" width="17" height="12" rx="3"/><rect x="6" y="8.5" width="12" height="7" rx="1.2"/>',
  iphone18pro: '<rect x="8" y="2.5" width="8" height="19" rx="2.6"/><path d="M11 5h2"/>', iphone18promax: '<rect x="7.5" y="2" width="9" height="20" rx="2.6"/><path d="M11 4.6h2"/>',
  iphone17promax: '<rect x="7.5" y="2" width="9" height="20" rx="2.6"/>', duo: '<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M12 5.5v13"/>',
  duoclosed: '<rect x="7" y="4" width="10" height="16" rx="2.4"/><path d="M8.6 4.4v15.2"/>', ipadair: '<rect x="5" y="2.5" width="14" height="19" rx="2.2"/><path d="M10.5 4.6h3"/>',
  laptop16: '<rect x="4" y="4.5" width="16" height="10.5" rx="1.2"/><path d="M1.5 18.5h21"/>', air13: '<rect x="5.5" y="5.5" width="13" height="9.5" rx="1.2"/><path d="M3 18h18"/>',
  air15: '<rect x="4.5" y="5" width="15" height="10" rx="1.2"/><path d="M2 18h20"/>', neo: '<rect x="5.5" y="5.5" width="13" height="9.5" rx="1.8"/><path d="M3 18h18M11.5 7.2h1"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="10" y="7" width="5" height="9" rx="1.2"/><path d="M8.5 20c.5-3 1.5-5 3-6"/>',
  iphone17: '<rect x="8" y="2.5" width="8" height="19" rx="2.6"/>', iphoneair: '<rect x="7.5" y="2.5" width="9" height="19" rx="2.6"/>', pixel: '<rect x="8" y="2.5" width="8" height="19" rx="2.2"/><path d="M8 6.5h8"/>'
};
/* The settings card. What is on the screen sits at the top. Below it are four tabs, each with only the handful of
   controls every shot needs; everything else waits one click away under More, in named groups. */
const svg24 = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const PANES = [
  ['device', 'Device', '<rect x="6.5" y="2.8" width="11" height="18.4" rx="2.8"/><path d="M10.6 5.6h2.8"/>'],
  ['scene', 'Scene', '<circle cx="12" cy="8.6" r="4.6"/><path d="M2.8 17.2h18.4M6.5 20.6h11"/>'],
  ['light', 'Light', '<path d="M8.6 14.2a5.6 5.6 0 1 1 6.8 0c-.7.6-1 1.2-1 2v.6H9.6v-.6c0-.8-.3-1.4-1-2z"/><path d="M10 20.4h4"/>'],
  ['effects', 'Effects', '<circle cx="12" cy="12" r="8.6"/><path d="M12 3.4 15.6 9.6M20 8.7h-7.2M19 17.4l-3.6-6.2M12 20.6l-3.6-6.2M4 15.3h7.2M5 6.6l3.6 6.2"/>']
];
let paneNow = store.get('diora.pane'); if (!PANES.some(([k]) => k === paneNow)) paneNow = 'device';
const panes = {}, moreFolds = {};
let moreOpen = {}; try { moreOpen = JSON.parse(store.get('diora.more') || '{}') || {}; } catch (e) { moreOpen = {}; }
function showPane(k, focus) {
  paneNow = k; store.set('diora.pane', k);
  $('#tabs').querySelectorAll('.tab').forEach((t) => { const on = t.dataset.k === k; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
  PANES.forEach(([p]) => { panes[p].hidden = p !== k; }); $('#panel').scrollTop = 0; if (inst) syncControls();
}
function cap(parent, title, action, fn, when) {
  const h = el('div', 'sechead'); h.appendChild(el('span', 'cap', title));
  if (action) { const b = el('button', 'linkbtn', action); b.type = 'button'; b.addEventListener('click', fn); h.appendChild(b); if (when) ctrls.push({ el: b, when, sync() {} }); }
  parent.appendChild(h); return h;
}
function more(pane, id, what) {
  const s = el('section', 'sec'), b = el('button', 'morebtn', `<span>More: ${what}</span>` + svg24('<path d="m7 10 5 5 5-5"/>')), body = el('div', 'morebody'); b.type = 'button'; body.id = 'more-' + id;
  const set = (on) => { body.hidden = !on; b.setAttribute('aria-expanded', String(on)); b.firstChild.textContent = on ? 'Fewer controls' : 'More: ' + what; };
  b.setAttribute('aria-controls', body.id); set(!!moreOpen[id]); moreFolds[id] = set;
  b.addEventListener('click', () => { moreOpen[id] = !moreOpen[id]; set(moreOpen[id]); store.set('diora.more', JSON.stringify(moreOpen)); syncControls(); });
  s.append(b, body); pane.appendChild(s); return body;
}
function iconBtn(parent, title, path, fn, when) { const b = el('button', 'icon', svg24(path)); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', fn); parent.appendChild(b); if (when) ctrls.push({ el: b, when, sync() {} }); return b; }
// a square picture you press to choose something
function tile(parent, label, pic, fn, named) {
  const b = el('button', 'tile'); b.type = 'button'; b.title = label; if (!named) b.setAttribute('aria-label', label);
  const p = el('span', 'tpic'); if (typeof pic === 'string') p.innerHTML = pic; else if (pic) p.appendChild(pic); b.appendChild(p); if (named) b.appendChild(el('span', null, label));
  b.addEventListener('click', fn); parent.appendChild(b); return b;
}
function paint(n, fn) { const c = el('canvas'); c.width = c.height = n; fn(c.getContext('2d'), n); return c; }
// a small ball under each lighting preset, worked out from the preset's own lights
function lookBall(P) {
  const lin = (h) => { const v = hexRGB(h); return [v.x ** 2.2, v.y ** 2.2, v.z ** 2.2]; }, dir = (az, e) => [Math.sin(az * deg) * Math.cos(e * deg), Math.sin(e * deg), Math.cos(az * deg) * Math.cos(e * deg)];
  const sky = lin(P.sky), gnd = lin(P.ground), key = dir(P.key.az, P.key.el), kc = lin(P.key.color), pn = P.panels.map(([az, e, w, h, k, c]) => [dir(az, e), Math.sqrt(w * h) / 13, k, lin(c)]);
  return paint(112, (x, n) => {
    const im = x.createImageData(n, n), R = n * 0.36;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 4, u = (i + 0.5 - n / 2) / R, v = -(j + 0.5 - n / 2) / R, q = u * u + v * v, c = [0, 0, 0], m = 0.5 - 0.5 * (j / n * 2 - 1) * 0.6;
      for (let k = 0; k < 3; k++) c[k] = (gnd[k] + (sky[k] - gnd[k]) * m) * 0.8;
      if (q < 1) {
        const z = Math.sqrt(1 - q), d = Math.max(0, u * key[0] + v * key[1] + z * key[2]) * P.key.int * 0.34, r = [2 * z * u, 2 * z * v, 2 * z * z - 1], a = clamp((1 - Math.sqrt(q)) * R, 0, 1);
        for (let k = 0; k < 3; k++) { let t = (gnd[k] + (sky[k] - gnd[k]) * (0.5 + 0.5 * v)) * 0.32 + d * kc[k]; pn.forEach(([D, w, I, C]) => { const ang = Math.acos(clamp(r[0] * D[0] + r[1] * D[1] + r[2] * D[2], -1, 1)); t += C[k] * I * 0.16 * (1 - clamp((ang - w) / 0.3 + 0.5, 0, 1)); }); c[k] = c[k] * (1 - a) + t * a; }
      }
      for (let k = 0; k < 3; k++) im.data[o + k] = 255 * Math.pow(clamp(c[k] / (1 + c[k] * 0.35), 0, 1), 1 / 2.2); im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  });
}
function surfacePic(k) {
  if (k === 'desk') return paint(112, (x, n) => {
    const g = x.createLinearGradient(0, 8, 0, 76); g.addColorStop(0, '#5f7fb8'); g.addColorStop(0.55, '#f0b08a'); g.addColorStop(1, '#ffd9a0'); x.fillStyle = '#e9e2d8'; x.fillRect(0, 0, n, n); x.fillStyle = g; x.fillRect(12, 8, 88, 66); x.fillStyle = '#fbf8f3'; x.fillRect(53, 8, 6, 66); x.fillRect(12, 32, 88, 4);
    const w = x.createLinearGradient(0, 78, 0, n); w.addColorStop(0, '#8a5f40'); w.addColorStop(1, '#5d3d28'); x.fillStyle = w; x.fillRect(0, 78, n, n - 78); x.fillStyle = '#23252b'; rr(x, 34, 44, 44, 30, 3); x.fill(); x.fillStyle = '#ffffff'; rr(x, 36, 46, 40, 26, 2); x.fill(); x.fillStyle = '#3a3d45'; rr(x, 28, 74, 56, 5, 2); x.fill();
  });
  if (k === 'marble' || k === 'stone' || k === 'walnut') {
    const n = 112, rt = new T.WebGLRenderTarget(n, n, { depthBuffer: false, stencilBuffer: false }), a = new Uint8Array(n * n * 4); stoneMat.uniforms.kind.value = { marble: 0, walnut: 2 }[k] ?? 1; pass(stoneMat, rt);
    renderer.readRenderTargetPixels(rt, 0, 0, n, n, a); renderer.setRenderTarget(null); rt.dispose(); for (let i = 3; i < a.length; i += 4) a[i] = 255;
    return paint(n, (x) => x.putImageData(new ImageData(new Uint8ClampedArray(a), n, n), 0, 0));
  }
  return paint(112, (x, n) => {
    const g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, '#f4f4f5'); g.addColorStop(0.56, '#e6e6e9'); g.addColorStop(k === 'gloss' ? 0.561 : 0.6, k === 'gloss' ? '#d2d3d8' : '#e2e2e5'); g.addColorStop(1, k === 'gloss' ? '#e9e9ec' : '#ededef'); x.fillStyle = g; x.fillRect(0, 0, n, n);
    if (k === 'none') return;
    if (k === 'shadow') { const s = x.createRadialGradient(56, 0, 0, 56, 0, 40); s.addColorStop(0, 'rgba(0,0,0,.5)'); s.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(4, 74); x.scale(1, 0.3); x.translate(0, 0); x.fillStyle = s; x.fillRect(0, -60, 120, 120); x.restore(); }
    if (k === 'gloss') { x.globalAlpha = 0.34; x.fillStyle = '#3c3e45'; rr(x, 40, 66, 32, 40, 7); x.fill(); x.globalAlpha = 1; }
    x.fillStyle = '#2a2b30'; rr(x, 40, 22, 32, 42, 7); x.fill(); x.fillStyle = '#ffffff'; rr(x, 43, 25, 26, 36, 5); x.fill();
  });
}
// a field with one knob: drag it anywhere, or use the arrow keys
function pad(parent, px, py, xr, yr, label, note) {
  const d = el('div', 'pad'), k = el('span', 'knob'); d.tabIndex = 0; d.setAttribute('role', 'slider'); d.setAttribute('aria-label', label); d.append(el('span', 'mid', note || ''), k); parent.appendChild(d);
  const put = (e) => { const r = d.getBoundingClientRect(), m = 12, u = clamp((e.clientX - r.left - m) / (r.width - 2 * m), 0, 1), v = clamp((e.clientY - r.top - m) / (r.height - 2 * m), 0, 1);
    setPath(state, px, Math.round(xr[0] + u * (xr[1] - xr[0]))); keyEdit(px, getPath(state, px)); edit(py, Math.round(yr[1] - v * (yr[1] - yr[0]))); };
  d.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; d.setPointerCapture(e.pointerId); put(e); const mv = (ev) => put(ev), up = () => { d.removeEventListener('pointermove', mv); d.removeEventListener('pointerup', up); d.removeEventListener('pointercancel', up); commit(); }; d.addEventListener('pointermove', mv); d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up); });
  d.addEventListener('keydown', (e) => { const g = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!g) return; e.preventDefault(); const st = e.shiftKey ? 1 : 5;
    if (g[0]) edit(px, clamp(getPath(state, px) + g[0] * st, ...xr)); else edit(py, clamp(getPath(state, py) + g[1] * st, ...yr)); clearTimeout(d._t); d._t = setTimeout(commit, 400); });
  ctrls.push({ el: d, sync() { const u = clamp((getPath(state, px) - xr[0]) / (xr[1] - xr[0]), 0, 1), v = clamp((yr[1] - getPath(state, py)) / (yr[1] - yr[0]), 0, 1); k.style.left = `calc(12px + (100% - 24px) * ${u.toFixed(4)})`; k.style.top = `calc(12px + (100% - 24px) * ${v.toFixed(4)})`; d.setAttribute('aria-valuetext', `${Math.round(getPath(state, px))}° round, ${Math.round(getPath(state, py))}° high`); } });
}
const surfaceNow = () => (state.surface.type !== 'none' ? state.surface.type : state.light.floor ? 'shadow' : 'none');
function setSurface(k) { state.light.floor = k !== 'none'; state.surface.type = SURFACES[k].rough !== undefined ? k : 'none';
  if (k === 'desk') deskLight(); else if ((LIGHTS[state.light.preset] || {}).hidden) lookOf('soft'); applyState(); syncControls(); commit(); }
function lookOf(k) { const L = LIGHTS[k]; Object.assign(state.light, { preset: k, keyAz: L.key.az, keyEl: L.key.el, keyInt: L.key.int, keyColor: L.key.color }); }
const TIMES = [['day', 'Sunny day'], ['gold', 'Golden hour'], ['night', 'Rainy night']], deskLook = (t) => ({ day: 'deskDay', gold: 'deskGold', night: 'deskNight' }[t] || 'deskDay');
function deskLight() { lookOf(deskLook(state.surface.time)); state.light.floor = true; if (state.surface.time === 'night' && !exporting) setPlaying(true); }

function buildMedia() {
  const row = el('div', 'mrow'), pick = el('button', 'mpick'), th = el('span', 'mthumb'), cv = el('canvas'), tx = el('span', 'mtext'); $('#mediaCard').appendChild(row);
  pick.type = 'button'; pick.title = 'Choose the picture or video on the screen'; cv.width = cv.height = 138; th.appendChild(cv); pick.append(th, tx); row.appendChild(pick); pick.addEventListener('click', () => $('#fileMedia').click());
  let key = '';
  ctrls.push({ el: pick, sync() {
    if (!inst) return; const { tex, iw, ih, m } = screenTexInfo(), kind = m ? (m.kind === 'video' ? 'Video' : 'Image') : 'Sample screen';
    tx.innerHTML = `<strong>${m ? escapeHTML(m.name) : 'Add your screen'}</strong><small>${m ? `${kind}, ${iw} × ${ih}` : 'Image or video, or paste it'}</small>`;
    const k = m ? m.id : 'sample-' + iw + 'x' + ih + state.device.sample; if (k === key && !(m && m.kind === 'video')) return; key = k;
    const x = cv.getContext('2d'), q = Math.max(138 / iw, 138 / ih), w = iw * q, h = ih * q; x.clearRect(0, 0, 138, 138); try { x.drawImage(tex.image, (138 - w) / 2, Math.min(0, (138 - h) * 0.08), w, h); } catch (e) { /* not drawable yet */ }
  } });
  iconBtn(row, 'Turn between portrait and landscape', '<rect x="8" y="3.5" width="8" height="13" rx="1.8"/><path d="M4.5 13.5v3a3.5 3.5 0 0 0 3.5 3.5h3M9.2 18.2 11 20l-1.8 1.8"/>', () => { edit('device.orient', state.device.orient === 'landscape' ? 'portrait' : 'landscape'); commit(); }, () => !!DEVICES[state.device.type].orientable);
  const fit = el('details', 'menu'); fit.innerHTML = '<summary class="icon" title="Fit, position and crop" aria-label="Fit, position and crop">' + svg24('<path d="M7 3v14h14M3 7h14v14"/>') + '</summary><div class="menu-pop fitpop"></div>'; row.appendChild(fit);
  const f = fit.querySelector('.fitpop'); cap(f, 'Fit');
  seg(f, 'device.fit', null, [['crop', 'Fill'], ['stretch', 'Stretch']]);
  slider(f, 'device.scroll', 'Scroll', 0, 1, 0.001, { when: () => state.device.fit === 'crop' });
  slider(f, 'device.mediaX', 'Sideways', 0, 1, 0.001, { when: () => state.device.fit === 'crop' });
  slider(f, 'device.bright', 'Brightness', 0.4, 1.6, 0.01);
  cap(f, 'Crop', 'Clear', () => { Object.assign(state.device, { cropT: 0, cropB: 0, cropL: 0, cropR: 0 }); applyState(); syncControls(); commit(); }, () => { const c = state.device; return !!(c.cropT || c.cropB || c.cropL || c.cropR); }).style.marginTop = '8px';
  [['cropT', 'Top'], ['cropB', 'Bottom'], ['cropL', 'Left'], ['cropR', 'Right']].forEach(([k, l]) => slider(f, 'device.' + k, l, 0, 45, 0.1, { unit: '%' }));
  iconBtn(row, 'Remove it and show the sample', '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12M10 11v5.5M14 11v5.5"/>', () => { state.media.screen = null; applyState(); syncControls(); commit(); }, () => !!state.media.screen);
}
function buildInspector() {
  buildMedia();
  PANES.forEach(([k, label, ic]) => {
    const t = el('button', 'tab', svg24(ic) + `<span>${label}</span>`); t.type = 'button'; t.dataset.k = k; t.id = 'tab-' + k; t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', 'pane-' + k); t.addEventListener('click', () => showPane(k)); $('#tabs').appendChild(t);
    const p = el('div', 'pane'); p.id = 'pane-' + k; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', t.id); $('#panel').appendChild(p); panes[k] = p;
  });
  $('#tabs').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = PANES.findIndex(([k]) => k === paneNow); showPane(PANES[(i + d + PANES.length) % PANES.length][0], true); });
  const type = () => state.device.type, isPhoto = () => !!DEVICES[type()].photo;

  /* ---- Device ---- */
  let P = panes.device, s = sec(P, null);
  const dm = el('details', 'menu devrow devmenu'); dm.innerHTML = '<summary title="Choose a device"><span class="mthumb"></span><span class="mtext"></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></summary><div class="menu-pop devpop"></div>'; s.appendChild(dm);
  const curIcon = dm.querySelector('.mthumb'), curText = dm.querySelector('.mtext'), pop = dm.querySelector('.menu-pop'), devItems = [], devThumbs = {};
  DEVICE_GROUPS.forEach(([g, ids]) => {
    pop.appendChild(el('div', 'menu-label', g));
    ids.forEach((k) => {
      const b = el('button', 'devitem', `<span class="dthumb">${svg24(DEVICE_ICONS[k])}</span><span class="dlabel">${DEVICES[k].label}</span>`); b.type = 'button'; b.dataset.dev = k;
      b.addEventListener('click', () => { closeMenus(); whenFree(() => { edit('device.type', k); commit(); }); }); pop.appendChild(b); devItems.push([k, b]);
    });
  });
  // a small picture of every device, rendered the first time the list opens
  dm.addEventListener('toggle', async (e) => {
    if (e.target !== dm) return; if (!dm.open) { thumbStop = true; return; }
    const jobs = Object.keys(DEVICES).filter((k) => !devThumbs[k]).map((k) => [k, (st) => {
      const Q = DEVICES[k].pose;
      Object.assign(st.device, { type: k, finish: DEVICES[k].finishes[0], rotX: Q.rotX, rotY: Q.rotY - 8, rotZ: Q.rotZ, posX: 0, posY: 0, scale: 1, orient: 'portrait', lid: 112, sample: 'app' });
      Object.assign(st.camera, { yaw: 0, pitch: Q.pitch, roll: 0, zoom: 1.12, panX: 0, panY: 0, fov: 30 });
      st.bg = Object.assign(st.bg, { mode: 'solid', c1: '#ededef', blur: 0, dim: 0 }); st.surface.type = 'none'; st.lens.mode = 'none'; st.fx.list = [{ type: 'colour', on: true }];
      Object.assign(st.light, { preset: 'studio', env: 1, floor: false, keyAz: 35, keyEl: 42, keyInt: 1.7, keyColor: '#fff3e6' }); st.pair.on = false; st.shots = []; st.tl.tracks = {}; return st;
    }]);
    await renderThumbs(jobs, 180, 160, (k, u) => { devThumbs[k] = u; const it = devItems.find(([d]) => d === k); if (it) it[1].querySelector('.dthumb').innerHTML = `<img alt="" src="${u}">`; }); syncControls();
  });
  ctrls.push({ el: dm, sync() {
    const k = type(), r = DEVICES[k].res; curIcon.innerHTML = devThumbs[k] ? `<img alt="" src="${devThumbs[k]}">` : svg24(DEVICE_ICONS[k]);
    curText.innerHTML = `<strong>${DEVICES[k].label}</strong><small>${r ? `${r[0]} × ${r[1]} px` : 'Any size'}</small>`; devItems.forEach(([d, b]) => b.setAttribute('aria-current', String(d === k)));
  } });
  const fins = el('div', 'fins'); s.appendChild(fins); fins.style.margin = '10px 0 4px'; let finKey = '';
  ctrls.push({ el: fins, when: () => !isPhoto(), sync() {
    const list = DEVICES[type()].finishes;
    if (finKey !== type()) { finKey = type(); fins.innerHTML = ''; list.forEach((k) => { const F = FINISHES[k], b = el('button', 'fin'); b.type = 'button'; b.dataset.f = k; b.title = F.label; b.setAttribute('aria-label', F.label); b.style.background = `linear-gradient(135deg, ${F.back} 0 50%, ${F.frame} 50% 100%)`; b.addEventListener('click', () => { edit('device.finish', k); commit(); }); fins.appendChild(b); });
      if (canPaint(type())) { const b = el('button', 'fin any'); b.type = 'button'; b.dataset.f = 'custom'; b.title = 'Any colour'; b.setAttribute('aria-label', 'Any colour'); b.addEventListener('click', () => { edit('device.finish', 'custom'); commit(); }); fins.appendChild(b); }
      fins.appendChild(el('span', 'finname')); }
    fins.querySelectorAll('.fin').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === state.device.finish))); fins.lastChild.textContent = finishOf().label;
  } });
  colorCtl(s, 'device.color', 'Metal colour', { when: () => state.device.finish === 'custom' });
  slider(s, 'device.lid', 'Lid', 0, 135, 1, { unit: '°', when: () => !!DEVICES[type()].lidded });
  slider(s, 'device.fold', 'Open', 0, 180, 1, { unit: '°', when: () => !!DEVICES[type()].fold });
  slider(s, 'device.radius', 'Corners', 0, 0.5, 0.005, { when: () => type() === 'card' });
  slider(s, 'device.border', 'Border', 0, 0.12, 0.001, { when: () => type() === 'card' });
  // a photo of a hand or a desk, with the screen mapped into the phone in it
  const pin = document.createElement('input'); pin.id = 'filePhoto'; pin.type = 'file'; pin.accept = 'image/*'; pin.hidden = true; document.body.appendChild(pin);
  pin.addEventListener('change', () => { loadPhoto(pin.files[0]); pin.value = ''; });
  const prow = el('div', 'btnrow'); s.appendChild(prow); ctrls.push({ el: prow, when: isPhoto, sync() {} });
  btn(prow, 'Choose photo…', () => pin.click());
  const refind = btn(prow, 'Find screen', () => {
    const m = curMedia('photo'); if (!m) { pin.click(); return; }
    const f = detectPhotoScreen(m.tex.image);
    if (!f) { toast('No blank green, white or black screen found. Drag the corners onto the screen instead.', 4200); photoEdit = true; syncControls(); return; }
    Object.assign(state.device, { corners: f.corners, screenRadius: +f.radius.toFixed(3), screenKey: { kind: f.kind, color: f.color } }); applyState(); syncControls(); commit();
  }, 'ghost');
  ctrls.push({ el: refind, sync() { refind.hidden = !curMedia('photo'); } });
  const ebtn = btn(prow, 'Edit corners', () => { photoEdit = !photoEdit; placeCorners(); syncControls(); }, 'ghost tgl');
  ctrls.push({ el: ebtn, sync() { ebtn.setAttribute('aria-pressed', String(photoEdit)); ebtn.textContent = photoEdit ? 'Done' : 'Edit corners'; } });
  info(s, () => curMedia('photo') ? `<strong>${escapeHTML(curMedia('photo').name)}</strong> ${curMedia('photo').w} × ${curMedia('photo').h}. It stays in this browser and in your project file.` : 'Use a photo you own or have a licence for. A phone with a plain green, white or black screen is found by itself; any other photo works with the corners.', 'hint', isPhoto);
  slider(s, 'device.screenRadius', 'Screen corners', 0, 0.3, 0.001, { when: isPhoto });
  toggleCtl(s, 'device.fingers', 'Keep fingers in front', { when: isPhoto });

  s = sec(P, null); cap(s, 'Angle', 'Reset', () => { const Q = DEVICES[type()].pose; ['rotX', 'rotY', 'rotZ'].forEach((k) => liveSet('device.' + k, Q[k])); resetCamera(); });
  { const row = el('div', 'rotrow'), fs = el('div', 'afields'); s.appendChild(row); rotBall(row); row.appendChild(fs); ['X', 'Y', 'Z'].forEach((k) => angleField(fs, 'device.rot' + k, k.toLowerCase())); row.style.marginBottom = '6px'; }
  slider(s, 'camera.zoom', 'Zoom', 0.2, 12, 0.01, { unit: '×', log: true, max: ZOOM_MAX });

  const deck = () => hasDeck(type()), D0 = () => state.device; s = sec(P, null); cap(s, 'On the screen'); ctrls.push({ el: s, when: () => isGL2 && deck(), sync() {} });
  toggleCtl(s, 'device.browser', 'Browser window'); textCtl(s, 'device.address', 'Address', { when: () => D0().browser }); slider(s, 'device.winSize', 'Window size', 0.5, 1, 0.01, { when: () => D0().browser });
  toggleCtl(s, 'device.menuBar', 'Menu bar'); toggleCtl(s, 'device.dock', 'Dock');
  seg(s, 'device.deckDark', null, [[false, 'Light'], [true, 'Dark']], { when: () => D0().browser || D0().menuBar || D0().dock });

  const two = () => state.pair, isTwo = () => state.pair.on, D2 = () => DEVICES[state.pair.type]; s = sec(P, null); ctrls.push({ el: s, when: () => isGL2 && !isPhoto(), sync() {} });
  cap(s, 'Second device', 'Remove', dropPair, isTwo);
  { const b = btn(s, 'Add a second device', addPair, 'ghost wide'); ctrls.push({ el: b, when: () => !isTwo(), sync() {} }); }
  selectCtl(s, 'pair.type', 'Device', PAIRABLE.map((k) => [k, DEVICES[k].label]), { when: isTwo, after: () => { seatPair(); applyState(); syncControls(); } });
  { const pin2 = document.createElement('input'); pin2.id = 'fileMedia2'; pin2.type = 'file'; pin2.accept = 'image/*,video/*'; pin2.hidden = true; document.body.appendChild(pin2); pin2.addEventListener('change', () => { loadFile(pin2.files[0], 'screen2'); pin2.value = ''; });
    const row = el('div', 'fins two'), pick = btn(row, 'Its screen…', () => pin2.click(), 'ghost sm'); s.appendChild(row); let key = '';
    ctrls.push({ el: row, when: isTwo, sync() {
      const p = two(); if (key !== p.type) { key = p.type; row.querySelectorAll('.fin').forEach((b) => b.remove()); [...D2().finishes, ...(canPaint(p.type) ? ['custom'] : [])].forEach((k) => { const F = FINISHES[k], b = el('button', 'fin' + (F ? '' : ' any')); b.type = 'button'; b.dataset.f = k; b.title = F ? F.label : 'Any colour'; b.setAttribute('aria-label', 'Second device: ' + b.title); if (F) b.style.background = `linear-gradient(135deg, ${F.back} 0 50%, ${F.frame} 50% 100%)`; b.addEventListener('click', () => { edit('pair.finish', k); commit(); }); row.insertBefore(b, pick); }); }
      row.querySelectorAll('.fin').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === p.finish))); const m = curMedia('screen2'); pick.textContent = m ? 'Change its screen…' : 'Its screen…'; } }); }
  colorCtl(s, 'pair.color', 'Metal colour', { when: () => isTwo() && two().finish === 'custom' });
  slider(s, 'pair.x', 'Sideways', -4, 4, 0.01, { when: isTwo }); slider(s, 'pair.z', 'Nearer', -4, 4, 0.01, { when: isTwo }); slider(s, 'pair.rotY', 'Turn', -180, 180, 0.5, { unit: '°', when: isTwo });
  slider(s, 'pair.size', 'Size', 0.3, 3, 0.01, { unit: '×', log: true, when: isTwo }); slider(s, 'pair.lid', 'Lid', 0, 135, 1, { unit: '°', when: () => isTwo() && !!D2().lidded });
  seg(s, 'pair.orient', null, [['portrait', 'Upright'], ['landscape', 'On its side']], { when: () => isTwo() && !!D2().orientable });

  P = more(P, 'device', 'camera, position, details');
  s = sec(P, null); cap(s, 'Camera');
  slider(s, 'camera.yaw', 'Orbit', -180, 180, 0.5, { unit: '°' }); slider(s, 'camera.pitch', 'Height', -89, 89, 0.5, { unit: '°' }); slider(s, 'camera.roll', 'Roll', -180, 180, 0.5, { unit: '°' });
  slider(s, 'camera.fov', 'Field of view', 8, 90, 0.5, { unit: '°' }); slider(s, 'camera.panX', 'Pan sideways', -1.5, 1.5, 0.005, { max: 200, min: -200 }); slider(s, 'camera.panY', 'Pan up', -1.5, 1.5, 0.005, { max: 200, min: -200 });
  s = sec(P, null); cap(s, 'Position');
  slider(s, 'device.posX', 'Move sideways', -2, 2, 0.01); slider(s, 'device.posY', 'Move up', -2, 2, 0.01); slider(s, 'device.scale', 'Scale', 0.2, 3, 0.01, { unit: '×', log: true });
  s = sec(P, null); cap(s, 'Details'); ctrls.push({ el: s, when: () => !isPhoto() && type() !== 'browser', sync() {} });
  slider(s, 'device.glare', 'Glass reflection', 0, 1.5, 0.01);
  seg(s, 'device.foldBlur', 'Fold blur', [['auto', 'Moving'], ['on', 'Always'], ['off', 'Off']], { when: () => !!DEVICES[type()].fold });
  slider(s, 'device.grain', 'Metal texture', 0, 1.5, 0.01, { when: () => type() !== 'card' });
  toggleCtl(s, 'device.island', 'Camera cutout', { when: () => !!HAS_NOTCH[type()] });
  toggleCtl(s, 'device.statusBar', 'Status bar', { when: () => !!HAS_STATUS[type()] && state.device.orient !== 'landscape' });
  seg(s, 'device.statusTone', null, [['dark', 'Dark text'], ['light', 'Light text']], { when: () => !!HAS_STATUS[type()] && state.device.statusBar && state.device.orient !== 'landscape' });

  /* ---- Scene ---- */
  P = panes.scene; s = sec(P, null); cap(s, 'Backdrop');
  const bt = el('div', 'tiles'); s.appendChild(bt); const setBg = (o) => { Object.assign(state.bg, o); applyState(); syncControls(); commit(); };
  const tNone = tile(bt, 'No backdrop (transparent)', null, () => setBg({ mode: 'transparent' })); tNone.firstChild.classList.add('none');
  const tCol = tile(bt, 'One colour', null, () => setBg({ mode: 'solid' })), tGrad = tile(bt, 'Two colours', null, () => setBg({ mode: state.bg.mode === 'radial' ? 'radial' : 'linear' }));
  const gk = el('details', 'menu tilemenu'); gk.innerHTML = '<summary class="tile" title="Photo" aria-label="Photo backdrop"><span class="tpic"></span></summary><div class="menu-pop galpop"></div>'; bt.appendChild(gk);
  const beside = (d, pop) => d.addEventListener('menu:beforeopen', () => {
    const r = d.getBoundingClientRect(), W = Math.min(340, innerWidth - 16), p = $('.insp').getBoundingClientRect(), left = p.left - W - 10; pop.style.width = W + 'px';
    pop.style.left = (left >= 8 ? left : Math.max(8, Math.min(r.left, innerWidth - W - 8))) + 'px'; pop.style.top = clamp(r.top - 40, 8, innerHeight * 0.24 - 8) + 'px';
  });
  const gkSum = gk.firstChild, gkPic = gkSum.firstChild, gkPop = gk.lastChild; beside(gk, gkPop);
  const mk5 = el('details', 'menu tilemenu'); mk5.innerHTML = '<summary class="tile" title="Moving" aria-label="Moving backdrop"><span class="tpic"></span></summary><div class="menu-pop galpop"></div>'; bt.appendChild(mk5);
  const mvSum = mk5.firstChild, mvPic = mvSum.firstChild, mvPop = mk5.lastChild; beside(mk5, mvPop);
  // a small still of a moving backdrop in the colour you have now
  const movePic = (k, w, h) => {
    const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false }), a = new Uint8Array(w * h * 4), U = finalMat.uniforms, was = [U.aspect.value, U.bgMode.value]; U.aspect.value = w / h; U.bgMode.value = 5; setMove(Object.assign({}, state.bg.move, { kind: k }), 1.4);
    pass(bgMat, rt); renderer.readRenderTargetPixels(rt, 0, 0, w, h, a); renderer.setRenderTarget(null); rt.dispose(); [U.aspect.value, U.bgMode.value] = was; const c = el('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let i = 0; i < w * 4; i++) { const v = a[(h - 1 - y) * w * 4 + i]; im.data[y * w * 4 + i] = i % 4 === 3 ? 255 : 255 * Math.pow(v / 255, 1 / 2.2); } x.putImageData(im, 0, 0); return c;
  };
  const mvItems = Object.entries(MOVES).map(([k, label]) => { const b = el('button', 'galitem named', `<span></span>`); b.type = 'button'; b.appendChild(el('em', null, label)); b.addEventListener('click', () => { closeMenus(); state.bg.move.kind = k; setBg({ mode: 'motion' }); setPlaying(true); }); mvPop.appendChild(b); return [k, b]; });
  mk5.addEventListener('menu:beforeopen', () => mvItems.forEach(([k, b]) => b.firstChild.replaceChildren(movePic(k, 240, 150))));
  const galItems = Object.entries(BG_GALLERY).map(([k, G]) => { const b = el('button', 'galitem'); b.type = 'button'; b.title = G.label; b.setAttribute('aria-label', G.label + ' backdrop'); b.appendChild(bgThumb('gallery', k, 240, 150)); b.addEventListener('click', () => { closeMenus(); setBg({ mode: 'image', gallery: k }); }); gkPop.appendChild(b); return [k, b]; });
  const upl = el('button', 'galitem upload', svg24('<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>') + '<span>Upload yours</span>'); upl.type = 'button'; upl.addEventListener('click', () => { closeMenus(); $('#fileBg').click(); }); gkPop.prepend(upl);
  const pkItems = Object.entries(BG_PRESETS).map(([k, B0]) => [k, tile(bt, B0.label, bgThumb('preset', k, 88, 88), () => setBg({ mode: 'preset', preset: k }))]);
  let gkKey = '', mvKey = '';
  ctrls.push({ el: bt, sync() {
    const b = state.bg, press = (t, on) => t.setAttribute('aria-pressed', String(on)); press(tNone, b.mode === 'transparent'); press(tCol, b.mode === 'solid'); press(tGrad, b.mode === 'linear' || b.mode === 'radial'); press(gkSum, b.mode === 'image'); press(mvSum, b.mode === 'motion'); mvItems.forEach(([k, t]) => t.setAttribute('aria-current', String(b.mode === 'motion' && b.move.kind === k)));
    const mk = JSON.stringify([b.move.kind, b.move.dark, b.move.color, b.move.amount]); if (mk !== mvKey && !playing) { mvKey = mk; mvPic.replaceChildren(movePic(b.move.kind, 88, 88)); }
    tCol.firstChild.style.background = b.c1; tGrad.firstChild.style.background = b.mode === 'radial' ? `radial-gradient(${b.c1}, ${b.c2})` : `linear-gradient(${(180 - b.angle + 360) % 360}deg, ${b.c1}, ${b.c2})`;
    pkItems.forEach(([k, t]) => press(t, b.mode === 'preset' && b.preset === k)); galItems.forEach(([k, t]) => t.setAttribute('aria-current', String(b.mode === 'image' && b.gallery === k)));
    const m = b.gallery === 'upload' ? curMedia('bg') : null, g = m ? m.id : BG_GALLERY[b.gallery] ? b.gallery : 'sky'; if (g !== gkKey) { gkKey = g; gkPic.innerHTML = ''; if (m) { const i = new Image(); i.src = m.src; i.alt = ''; gkPic.appendChild(i); } else gkPic.appendChild(bgThumb('gallery', g, 88, 88)); }
  } });
  const isGrad = () => state.bg.mode === 'linear' || state.bg.mode === 'radial', hasImg = () => state.bg.mode === 'image' || state.bg.mode === 'preset';
  colorCtl(s, 'bg.c1', 'Colour', { when: () => state.bg.mode === 'solid' || isGrad() }); colorCtl(s, 'bg.c2', 'Second colour', { when: isGrad });
  const isMove = () => state.bg.mode === 'motion'; colorCtl(s, 'bg.move.color', 'Colour', { when: isMove }); seg(s, 'bg.move.dark', null, [[false, 'Light'], [true, 'Dark']], { when: isMove }); slider(s, 'bg.move.speed', 'Speed', 0, 3, 0.05, { when: isMove }); slider(s, 'bg.move.amount', 'Strength', 0, 1, 0.01, { when: isMove });
  s = sec(P, null); cap(s, 'Surface');
  const st = el('div', 'tiles named'); s.appendChild(st); const surfT = Object.entries(SURFACES).filter(([k]) => isGL2 || SURFACES[k].rough === undefined).map(([k, S]) => [k, tile(st, S.label, surfacePic(k), () => setSurface(k), true)]);
  ctrls.push({ el: st, sync() { const n = surfaceNow(); surfT.forEach(([k, t]) => t.setAttribute('aria-pressed', String(k === n))); } }); st.style.marginBottom = '6px';
  info(s, () => 'The desk stands at its own window, so the backdrop above is hidden behind it.', 'hint', () => surfaceNow() === 'desk');
  seg(s, 'surface.time', null, TIMES, { when: () => surfaceNow() === 'desk', after: () => { deskLight(); applyState(); syncControls(); commit(); } });
  slider(s, 'light.shadow', 'Shadow', 0, 1, 0.01, { when: () => surfaceNow() !== 'none' });
  slider(s, 'surface.reflect', 'Reflection', 0, 2, 0.01, { when: surfaceOn });
  P = more(P, 'scene', 'blur, shade, shadow edge');
  s = sec(P, null); cap(s, 'Backdrop');
  seg(s, 'bg.mode', null, [['linear', 'Straight'], ['radial', 'Round']], { when: isGrad }); slider(s, 'bg.angle', 'Angle', 0, 360, 1, { unit: '°', when: () => state.bg.mode === 'linear' });
  slider(s, 'bg.blur', 'Blur', 0, 80, 0.5, { unit: 'px', when: hasImg }); slider(s, 'bg.dim', 'Darken', 0, 0.9, 0.01, { when: hasImg });
  info(s, () => 'Transparent exports keep the shadow and glow. Use PNG, WebP or WebM.', 'hint', () => state.bg.mode === 'transparent'); info(s, () => 'One flat colour has nothing more to set.', 'hint', () => state.bg.mode === 'solid');
  s = sec(P, null); cap(s, 'Shadow'); slider(s, 'light.soft', 'Softness', 1, 30, 0.5); toggleCtl(s, 'light.contact', 'Darker where it touches', { when: () => surfaceNow() === 'shadow' });

  /* ---- Light ---- */
  P = panes.light; s = sec(P, null); cap(s, 'Look');
  const lt = el('div', 'tiles named'); s.appendChild(lt);
  const looks = Object.entries(LIGHTS).filter(([, L]) => !L.hidden).map(([k, L]) => [k, tile(lt, L.label, lookBall(L), () => { Object.assign(state.light, { preset: k, keyAz: L.key.az, keyEl: L.key.el, keyInt: L.key.int, keyColor: L.key.color }); applyState(); syncControls(); commit(); }, true)]);
  ctrls.push({ el: lt, sync() { looks.forEach(([k, t]) => t.setAttribute('aria-pressed', String(k === state.light.preset))); } });
  s = sec(P, null); cap(s, 'Main light'); pad(s, 'light.keyAz', 'light.keyEl', [-180, 180], [2, 89], 'Where the main light comes from', 'from the front');
  slider(s, 'light.keyInt', 'Brightness', 0, 5, 0.01);
  s = sec(P, null); cap(s, 'Around it'); slider(s, 'light.env', 'Room light', 0, 3, 0.01); slider(s, 'light.screen', 'Screen light', 0, 5, 0.01, { when: () => isGL2 && !isPhoto() });
  P = more(P, 'light', 'colour, room angle');
  s = sec(P, null); colorCtl(s, 'light.keyColor', 'Light colour'); slider(s, 'light.envRot', 'Turn the room', -180, 180, 1, { unit: '°' });
  info(s, () => 'Screen light is what the display throws on the keys, the metal and the table. Darken the room to see more of it.', 'hint', () => isGL2);

  /* ---- Effects ---- */
  P = panes.effects; s = sec(P, null);
  const blurOn = () => state.lens.mode !== 'none', bm = (...m) => () => m.includes(state.lens.mode);
  { const h = cap(s, 'Lens blur'), b = el('button', 'switch'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', 'Lens blur'); h.appendChild(b);
    b.addEventListener('click', () => { if (blurOn()) { state.lens.last = state.lens.mode; edit('lens.mode', 'none'); } else edit('lens.mode', state.lens.last && state.lens.last !== 'none' ? state.lens.last : 'depth'); commit(); });
    ctrls.push({ el: h, sync() { b.setAttribute('aria-checked', String(blurOn())); } }); }
  info(s, () => 'Softens whatever is off the focus point, like a real lens.', 'hint', () => !blurOn());
  slider(s, 'lens.blur', 'Amount', 0, 48, 0.1, { unit: 'px', when: blurOn });
  slider(s, 'lens.falloff', 'Falloff', 0.05, 6, 0.01, { when: bm('depth') });
  const pickF = btn(s, 'Click a point to focus on', () => setFocusPick(true)); ctrls.push({ el: pickF, when: bm('depth'), sync() {} });
  s = sec(P, null); const FAST = ['bloom', 'grain', 'vignette'];
  cap(s, 'Finish', 'Reset', () => { FAST.forEach((k) => { state.fx[k] = 0; }); state.fx.list = state.fx.list.filter((e) => !FAST.includes(e.type)); applyState(); syncControls(); commit(); }, () => FAST.some((k) => state.fx[k] > 0));
  slider(s, 'fx.bloom', 'Glow', 0, 2, 0.01); slider(s, 'fx.grain', 'Grain', 0, 1, 0.01); slider(s, 'fx.vignette', 'Vignette', 0, 1, 0.01);

  P = more(P, 'effects', 'colour, blur types, extras');
  s = sec(P, null); cap(s, 'Colour', 'Reset', () => { Object.assign(state.fx, { exposure: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, tone: 'soft' }); applyState(); syncControls(); commit(); }, () => ['exposure', 'contrast', 'saturation', 'temp', 'tint'].some((k) => state.fx[k] !== 0));
  slider(s, 'fx.exposure', 'Exposure', -2, 2, 0.01); slider(s, 'fx.contrast', 'Contrast', -0.5, 0.8, 0.01); slider(s, 'fx.saturation', 'Saturation', -1, 1, 0.01); slider(s, 'fx.temp', 'Warmth', -1, 1, 0.01); slider(s, 'fx.tint', 'Tint', -1, 1, 0.01);
  seg(s, 'fx.tone', null, [['soft', 'Soft highlights'], ['filmic', 'Filmic']]);
  s = sec(P, null); cap(s, 'Blur type');
  seg(s, 'lens.mode', null, [['depth', 'Depth'], ['tilt', 'Tilt'], ['spot', 'Spot'], ['motion', 'Move'], ['zoom', 'Zoom']]);
  toggleCtl(s, 'lens.auto', 'Focus by itself', { when: bm('depth') });
  slider(s, 'lens.focus', 'Focus distance', 0.5, 30, 0.01, { when: bm('depth'), disabled: () => state.lens.auto });
  slider(s, 'lens.range', 'Sharp zone', 0, 2, 0.01, { when: bm('depth') }); slider(s, 'lens.boost', 'Bright highlights', 0, 3, 0.01, { when: bm('depth') });
  seg(s, 'lens.shape', null, [['circle', 'Round highlights'], ['hex', 'Hexagons']], { when: bm('depth') });
  slider(s, 'lens.tiltPos', 'Band position', 0, 1, 0.001, { when: bm('tilt') }); slider(s, 'lens.tiltWidth', 'Band width', 0, 1, 0.005, { when: bm('tilt') }); slider(s, 'lens.tiltFeather', 'Softness', 0, 1, 0.005, { when: bm('tilt') }); slider(s, 'lens.tiltAngle', 'Band angle', -90, 90, 0.5, { unit: '°', when: bm('tilt') });
  slider(s, 'lens.radCX', 'Centre X', 0, 1, 0.001, { when: bm('spot', 'zoom') }); slider(s, 'lens.radCY', 'Centre Y', 0, 1, 0.001, { when: bm('spot', 'zoom') }); slider(s, 'lens.radSharp', 'Sharp radius', 0, 1, 0.005, { when: bm('spot', 'zoom') }); slider(s, 'lens.radFeather', 'Softness', 0, 1, 0.005, { when: bm('spot', 'zoom') });
  slider(s, 'lens.dirAngle', 'Direction', -180, 180, 0.5, { unit: '°', when: bm('motion') });

  s = sec(P, null); const fh = cap(s, 'Extras'), addWrap = el('details', 'menu fxadd'); addWrap.innerHTML = '<summary class="ghost sm">Add</summary><div class="menu-pop"></div>'; fh.appendChild(addWrap); const addPop = addWrap.querySelector('.menu-pop');
  const EXTRA = Object.keys(EFFECTS).filter((k) => k !== 'colour');
  EXTRA.forEach((k) => {
    const b = el('button', null, EFFECTS[k].label); b.type = 'button';
    b.addEventListener('click', () => { closeMenus(); const F = state.fx, e = F.list.find((x) => x.type === k); if (e) e.on = true; else F.list.push({ type: k, on: true }); Object.entries(EFFECTS[k].init).forEach(([pk, pv]) => { if (!F[pk]) F[pk] = pv; }); applyState(); syncControls(); commit(); });
    addPop.appendChild(b); ctrls.push({ el: b, sync() { b.disabled = state.fx.list.some((e) => e.type === k); } });
  });
  info(s, () => 'Sharpen, colour fringing, fisheye, pixel grid, light leak and matte fade.', 'hint', () => !state.fx.list.some((e) => e.type !== 'colour'));
  const FX_UI = {
    bloom(c) { slider(c, 'fx.bloomTh', 'Glow from', 0, 1.5, 0.01); slider(c, 'fx.bloomRad', 'Radius', 0.2, 4, 0.01); },
    sharpen(c) { slider(c, 'fx.sharpen', 'Amount', 0, 1, 0.01); slider(c, 'fx.sharpenRad', 'Radius', 0.5, 3, 0.01, { unit: 'px' }); },
    grain(c) { slider(c, 'fx.grainSize', 'Size', 1, 4, 0.05, { unit: 'px' }); }, vignette(c) { slider(c, 'fx.vignetteSoft', 'Softness', 0, 1, 0.01); },
    ca(c) { slider(c, 'fx.ca', 'Amount', 0, 1, 0.01); }, fisheye(c) { slider(c, 'fx.fisheye', 'Bulge', -0.6, 1, 0.01); },
    pixel(c) { slider(c, 'fx.pixel', 'Strength', 0, 1, 0.01); slider(c, 'fx.pixelSize', 'Pixel size', 2, 14, 0.1, { unit: 'px' }); },
    leak(c) { slider(c, 'fx.leak', 'Strength', 0, 1, 0.01); slider(c, 'fx.leakAngle', 'Direction', -180, 180, 1, { unit: '°' }); colorCtl(c, 'fx.leakColor', 'Colour'); }, fade(c) { slider(c, 'fx.fade', 'Amount', 0, 1, 0.01); }
  };
  EXTRA.forEach((k) => {
    const card = el('div', 'fxcard'), top = el('div', 'fxtop'), eye = el('button', 'fxeye', svg24('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>')), rmv = el('button', 'fxrm', svg24('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'));
    eye.type = rmv.type = 'button'; eye.setAttribute('aria-label', 'Show ' + EFFECTS[k].label); rmv.setAttribute('aria-label', 'Remove ' + EFFECTS[k].label);
    eye.addEventListener('click', () => { const e = state.fx.list.find((x) => x.type === k); if (e) { e.on = !e.on; applyState(); syncControls(); commit(); } });
    rmv.addEventListener('click', () => { state.fx.list = state.fx.list.filter((x) => x.type !== k); state.fx[k] = 0; applyState(); syncControls(); commit(); });
    top.append(el('span', 'fxname', EFFECTS[k].label), eye, rmv); const body = el('div', 'fxbody'); card.append(top, body); FX_UI[k](body); s.appendChild(card);
    ctrls.push({ el: card, when: () => state.fx.list.some((e) => e.type === k), sync() { const e = state.fx.list.find((x) => x.type === k), shown = !!(e && e.on); eye.setAttribute('aria-pressed', String(shown)); card.classList.toggle('off', !shown); } });
  });
  showPane(paneNow);

  /* ---- Export ---- */
  P = $('#exportPanel'); s = sec(P, null);
  const kindSeg = el('div', 'seg big'); kindSeg.setAttribute('role', 'group'); kindSeg.setAttribute('aria-label', 'Export type');
  [['image', 'Image', '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5.5-5 4 3.5 2.5-2 4 3.5"/>'],
   ['video', 'Video', '<rect x="3.5" y="7" width="17" height="12.5" rx="2"/><path d="M3.5 7 6 4h14.5l-2.5 3M9 4l-2.5 3M14 4l-2.5 3"/>']].forEach(([v, t, ic]) => {
    const b = el('button', null, `<svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${t}`); b.type = 'button';
    b.addEventListener('click', () => { state.out.kind = v; if (!sizeList().some(([k]) => k === state.out.size)) setSize(firstSize()); syncControls(); commit(); });
    kindSeg.appendChild(b); ctrls.push({ el: b, sync() { b.setAttribute('aria-pressed', String(state.out.kind === v)); } });
  });
  s.appendChild(kindSeg);
  const isImg = () => state.out.kind === 'image', isVid = () => state.out.kind === 'video';
  selectCtl(s, 'out.format', 'Format', [['png', 'PNG, lossless with transparency'], ['jpeg', 'JPG, smallest file'], ['webp', 'WebP, modern and small']], { when: isImg, stack: true });
  selectCtl(s, 'out.vformat', 'Format', [['mp4', 'MP4, for Instagram, X and sharing'], ['webm', 'WebM, for websites']], { when: () => isVid() && mp4OK !== false, stack: true });
  toggleCtl(s, 'out.transparent', 'Transparent background', { when: () => (isImg() ? state.out.format !== 'jpeg' : state.out.vformat === 'webm') });
  seg(s, 'out.orient', 'Orientation', [['landscape', 'Landscape'], ['square', 'Square'], ['portrait', 'Portrait']], { after: () => { setSize(firstSize()); } });
  const srow = el('div', 'row'), slab_ = el('label', 'lbl', 'Size'), ssel = el('select', 'wide'); ssel.id = 'sizeSel'; slab_.htmlFor = 'sizeSel';
  srow.append(slab_, ssel); s.appendChild(srow); let sizeKey = '';
  ssel.addEventListener('change', () => setSize(ssel.value));
  ctrls.push({ el: srow, sync() {
    const k = state.out.kind + '|' + state.out.orient;
    if (k !== sizeKey) {
      sizeKey = k; ssel.innerHTML = ''; let grp = null;
      sizeList(true).forEach(([v, l]) => {
        if (v.startsWith('g:')) { grp = el('optgroup'); grp.label = v.slice(2); ssel.appendChild(grp); return; }
        const o = el('option', null, l); o.value = v; (grp || ssel).appendChild(o);
      });
    }
    ssel.value = state.out.size;
  } });
  const cwRow = el('div', 'row inline two'); s.appendChild(cwRow); ctrls.push({ el: cwRow, when: () => state.out.size === 'custom', sync() { cw.value = state.out.cw; ch.value = state.out.ch; } });
  const cw = el('input', 'num'), ch = el('input', 'num'); [cw, ch].forEach((x, i) => { x.type = 'number'; x.min = 64; x.max = MAX_OUT; x.setAttribute('aria-label', i ? 'Height in pixels' : 'Width in pixels'); });
  cwRow.append(el('span', 'lbl', 'W'), cw, el('span', 'lbl', 'H'), ch);
  const setCustom = () => { state.out.cw = clamp(Math.round(+cw.value || 1920), 64, MAX_OUT); state.out.ch = clamp(Math.round(+ch.value || 1080), 64, MAX_OUT); setSize('custom'); };
  cw.addEventListener('change', setCustom); ch.addEventListener('change', setCustom);
  slider(s, 'out.quality', 'Quality', 0.5, 1, 0.01, { when: () => isImg() && state.out.format !== 'png' });
  seg(s, 'out.vq', 'Quality', [['low', 'Low'], ['med', 'Med'], ['high', 'High'], ['ultra', 'Ultra']], { when: isVid });
  seg(s, 'out.fps', 'Frame rate', [[24, '24 fps'], [30, '30 fps'], [60, '60 fps']], { when: isVid });
  seg(s, 'out.mblur', 'Motion blur', [['off', 'Off'], ['low', 'Low'], ['med', 'Med'], ['high', 'High']], { when: isVid });
  const summary = el('div', 'outsum'); s.appendChild(summary); ctrls.push({ el: summary, sync() { summary.innerHTML = outInfo(); } });
  const eb = btn(s, 'Export image', () => { closeExport(); runExport(); }, 'primary wide'); eb.id = 'exportBtn2';
  ctrls.push({ el: eb, sync() { eb.textContent = isVid() ? 'Export video' : 'Export image'; } });
  info(s, () => {
    const n = state.shots.length;
    return `Exports the whole timeline, ${state.tl.duration.toFixed(1)} s${n > 1 ? `, all ${n} shots back to back` : ''}.<br>Keep this tab visible while exporting. Browsers slow down hidden tabs.`;
  }, 'hint', isVid);
  s = sec(P, 'Preview');
  seg(s, 'out.preview', 'Preview sharpness', [['auto', 'Standard'], ['high', 'High'], ['max', 'Maximum']]);
  info(s, () => `Drawn at ${renderer.domElement.width} × ${renderer.domElement.height} px. Edges clean themselves up a moment after you stop moving, and exports are always drawn that way.`, 'hint');

  // frame shape in the top bar
  const fs = $('#frameSel');
  ASPECTS.forEach(([v, t]) => { const o = el('option', null, t); o.value = v; fs.appendChild(o); });
  fs.addEventListener('change', () => {
    const v = fs.value; state.out.aspect = v; state.out.size = 'native';
    if (v === 'custom') { state.out.size = 'custom'; state.out.aspect = state.out.cw + ':' + state.out.ch; }
    layout(); applyState(); syncControls(); commit();
  });
  ctrls.push({ el: fs, sync() {
    const v = state.out.aspect; let o = [...fs.options].find((x) => x.value === v);
    if (!o) { [...fs.options].filter((x) => x.dataset.dyn).forEach((x) => x.remove()); o = el('option', null, ratioLabel(v)); o.value = v; o.dataset.dyn = '1'; fs.appendChild(o); }
    fs.value = v;
  } });
}
const ASPECTS = [['fill', 'Fill'], ['16:9', '16:9'], ['3:2', '3:2'], ['4:3', '4:3'], ['1:1', '1:1'], ['4:5', '4:5'], ['9:16', '9:16'], ['custom', 'Custom']];
const SIZES = {
  image: {
    landscape: [['1280x720', '720p'], ['1920x1080', '1080p'], ['2560x1440', '1440p'], ['3840x2160', '4K'], ['5120x2880', '5K'], ['1920x1440', ''], ['2560x1920', ''], ['2880x1920', ''], ['4480x1920', ''], ['g:App Store'], ['2880x1800', 'Mac']],
    square: [['1080x1080', ''], ['1440x1440', ''], ['2048x2048', ''], ['4096x4096', '']],
    portrait: [['1080x1920', '1080p'], ['1440x2560', '1440p'], ['2160x3840', '4K'], ['1080x1350', ''], ['2160x2700', ''], ['g:App Store'], ['1290x2796', 'iPhone'], ['2064x2752', 'iPad']]
  },
  video: {
    landscape: [['1280x720', '720p'], ['1920x1080', '1080p'], ['2560x1440', '1440p'], ['3840x2160', '4K'], ['1920x1440', ''], ['2240x960', ''], ['g:App Store'], ['1920x886', '']],
    square: [['1080x1080', ''], ['1440x1440', ''], ['2160x2160', '']],
    portrait: [['1080x1920', '1080p'], ['1440x2560', '1440p'], ['2160x3840', '4K'], ['1080x1350', ''], ['g:App Store'], ['886x1920', '']]
  }
};
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
function ratioLabel(v) {
  const m = String(v).match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/); if (!m) return v;
  const a = Math.round(+m[1]), b = Math.round(+m[2]), g = gcd(a, b) || 1, x = a / g, y = b / g;
  const common = { '64:27': '21:9', '43:18': '21:9', '1290:2796': '19.5:9', '645:1398': '19.5:9', '43:93': '19.5:9', '129:172': '3:4', '8:5': '16:10', '443:960': 'App preview', '960:443': 'App preview' };
  return common[x + ':' + y] || (x <= 32 && y <= 32 ? `${x}:${y}` : `${(a / b).toFixed(2)}:1`);
}
function sizeLabel(v, note) { const [w, h] = v.split('x').map(Number); return `${ratioLabel(w + ':' + h)}, ${w} × ${h}${note ? ` (${note})` : ''}`; }
function sizeList(withGroups) {
  const o = state.out, L = [];
  SIZES[o.kind][o.orient].forEach(([v, note]) => { if (v.startsWith('g:')) { if (withGroups) L.push([v]); } else L.push([v, sizeLabel(v, note)]); });
  if (withGroups) L.push(['g:More']);
  if (o.kind === 'image') L.push(['native', 'Match screen resolution']);
  L.push(['custom', 'Custom size']);
  return L;
}
function firstSize() {
  const L = sizeList(false), pref = { landscape: '1920x1080', square: '1080x1080', portrait: '1080x1920' }[state.out.orient];
  return (L.find(([v]) => v === pref) || L[0])[0];
}
function setSize(v) {
  const o = state.out; o.size = v;
  const m = /^(\d+)x(\d+)$/.exec(v);
  if (m) { o.aspect = m[1] + ':' + m[2]; }
  else if (v === 'custom') { o.aspect = o.cw + ':' + o.ch; o.orient = o.cw > o.ch ? 'landscape' : o.cw < o.ch ? 'portrait' : 'square'; }
  layout(); applyState(); syncControls(); commit();
}
let exportShut = 0;
function openExport() { const p = $('#exportPop'); clearTimeout(exportShut); p.classList.remove('closing'); p.hidden = false; $('#exportBtn').setAttribute('aria-expanded', 'true'); syncControls(); }
function closeExport(instant) {
  const p = $('#exportPop'); if (p.hidden) return; $('#exportBtn').setAttribute('aria-expanded', 'false');
  if (instant) { clearTimeout(exportShut); p.classList.remove('closing'); p.hidden = true; return; }
  if (p.classList.contains('closing')) return;
  p.classList.add('closing'); exportShut = setTimeout(() => { p.hidden = true; p.classList.remove('closing'); }, MENU_OUT_MS);
}
function escapeHTML(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function refreshInfo() { const ep = $('#exportPop'); if (ep && !ep.hidden) syncControls(); }

function nativeLongEdge() {
  const { iw, ih } = screenTexInfo(), tex = inst.mats.screen.map, scr = inst.screen, { w, h } = scr.geometry.userData;
  scr.updateMatrixWorld(true);
  const bw = renderer.domElement.width, bh = renderer.domElement.height;
  const P = [[-w / 2, h / 2], [w / 2, h / 2], [-w / 2, -h / 2]].map(([x, y]) => {
    const v = new T.Vector3(x, y, 0).applyMatrix4(scr.matrixWorld).project(camera); return new T.Vector2((v.x + 1) / 2 * bw, (1 - v.y) / 2 * bh);
  });
  let pxU = P[0].distanceTo(P[1]), pxV = P[0].distanceTo(P[2]);
  if (inst.uvLand) [pxU, pxV] = [pxV, pxU];
  const ratio = Math.max(iw * tex.repeat.x / Math.max(pxU, 1), ih * tex.repeat.y / Math.max(pxV, 1));
  return clamp(Math.round(Math.max(bw, bh) * ratio), 720, MAX_OUT);
}
function outputSize() {
  const o = state.out; let w, h;
  const m = /^(\d+)x(\d+)$/.exec(o.size);
  if (m) { w = +m[1]; h = +m[2]; }
  else if (o.size === 'custom') { w = o.cw; h = o.ch; }
  else { const ar = aspectRatio(), long = nativeLongEdge(); if (ar >= 1) { w = long; h = Math.round(long / ar); } else { h = long; w = Math.round(long * ar); } }
  const vid = o.kind === 'video', lim = vid ? Math.min(MAX_OUT, 4096) : MAX_OUT;
  const k = Math.min(1, lim / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
  if (vid) { w -= w % 2; h -= h % 2; }
  return { w: Math.max(16, w), h: Math.max(16, h), limited: k < 1 };
}
const VQ = { low: [0.12, 'Smallest file.'], med: [0.25, 'Balanced quality and size.'], high: [0.45, 'Sharper detail, larger file.'], ultra: [0.8, 'Near-lossless, very large file.'] };
const FMT = { png: ['PNG', 'Lossless. Supports transparency.'], jpeg: ['JPG', 'Smallest file. No transparency.'], webp: ['WebP', 'Modern and small. Supports transparency.'] };
function videoBitrate(w, h) { const o = state.out; return clamp(Math.round(w * h * o.fps * VQ[o.vq][0]), 1e6, 120e6); }
const CUT = ' You get the device and its soft shadow, without the backdrop or table.';
function outInfo() {
  if (!inst) return '';
  const { w, h, limited } = outputSize(), o = state.out;
  let t;
  if (o.kind === 'video') {
    t = `<div class="outbig"><strong>${w} × ${h}</strong><span>${o.fps} fps, about ${Math.round(videoBitrate(w, h) / 1e6)} Mbps</span></div><p>${VQ[o.vq][1]}${o.mblur !== 'off' ? ' Motion blur blends several sub-frames per frame, so exporting takes longer.' : ''}${o.transparent && o.vformat === 'webm' ? CUT : ''}</p>`;
  } else {
    t = `<div class="outbig"><strong>${w} × ${h}</strong><span>${FMT[o.format][0]}</span></div><p>${FMT[o.format][1]}${o.size === 'native' ? ' Sized so every pixel of your screen image lands on its own output pixel.' : ''}${o.transparent && o.format !== 'jpeg' ? CUT : ''}</p>`;
  }
  if (limited) t += `<p>Capped by this device's graphics limits.</p>`;
  return t;
}

let dragMode = 'camera', focusPick = false;
function setFocusPick(on) { focusPick = on; $('#focusPick').setAttribute('aria-pressed', String(on)); frame.classList.toggle('picking', on); if (on) toast('Click the device to focus there.'); }
function resetCamera() { const P = DEVICES[state.device.type].pose; Object.assign(state.camera, clone(DEFAULTS.camera), { pitch: P.pitch, yaw: P.yaw }); applyState(); syncControls(); commit(); }
function liveSet(p, v) { if (p === 'device.fold') nudgeHinge(); setPath(state, p, v); if (ANIM.includes(p)) keyEdit(p, v); }
const pointers = new Map(); let drag = null, pinch = null;
function ndcAt(x, y) { const r = canvas.getBoundingClientRect(); return [(x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2]; }
// zoom so that whatever is under (nx, ny) stays there; near the whole view it eases back to a centred frame
function zoomAbout(z, nx, ny, z0, px0, py0, mx = 0, my = 0) {
  const k = z / z0, pm = Math.max(1.5, z * 1.35), hold = z > 1.02 || Math.abs(px0) + Math.abs(py0) > 0.02;
  const px = hold ? nx + mx - (nx - px0) * k : px0 + mx, py = hold ? ny + my - (ny - py0) * k : py0 + my;
  liveSet('camera.zoom', +z.toFixed(4)); liveSet('camera.panX', clamp(px, -pm, pm)); liveSet('camera.panY', clamp(py, -pm, pm));
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (focusPick) { pickFocus(e); return; }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: state.camera.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, px: state.camera.panX, py: state.camera.panY }; [pinch.nx, pinch.ny] = ndcAt(pinch.mx, pinch.my); drag = null; return;
  }
  if (spaceDown) spaceUsed = true;
  drag = { mode: e.button === 2 || e.button === 1 || spaceDown ? 'pan' : (e.altKey ? (dragMode === 'camera' ? 'device' : 'camera') : dragMode), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, axis: null };
  if (e.button === 0 && !spaceDown && gripHit(e)) { setPlaying(false); startGrip(e); return; }
  if (drag.mode === 'device' && dragMode === 'device') { const h = gizmoHit(e); if (h) startGizmo(e, h); }
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) { if (e.pointerType !== 'touch' && !gripHover(e)) gizmoHover(e); return; } pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAbout(clamp(pinch.zoom * d / Math.max(pinch.d, 1), 0.2, ZOOM_MAX), pinch.nx, pinch.ny, pinch.zoom, pinch.px, pinch.py, ((a.x + b.x) / 2 - pinch.mx) / cssW * 2, -((a.y + b.y) / 2 - pinch.my) / cssH * 2);
    applyState(); syncControls(); return;
  }
  if (!drag) return;
  markInteract();
  if (drag.mode === 'gz') { drag.moved = true; gizmoDrag(e); return; }
  if (drag.mode === 'grip') { drag.moved = !lg.drag.wind; dragGrip(e); return; }
  let dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  // Shift locks the drag to whichever axis you moved along first
  if (e.shiftKey && drag.mode !== 'pan') {
    if (!drag.axis && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) drag.axis = Math.abs(e.clientX - drag.x0) > Math.abs(e.clientY - drag.y0) ? 'x' : 'y';
    if (drag.axis === 'x') dy = 0; else if (drag.axis === 'y') dx = 0; else { dx = 0; dy = 0; }
  }
  if (Math.abs(dx) + Math.abs(dy) > 0) drag.moved = true;
  const c = state.camera, d = state.device;
  if (drag.mode === 'camera') { liveSet('camera.yaw', wrap180(c.yaw - dx * 0.35)); liveSet('camera.pitch', clamp(c.pitch + dy * 0.25, -89, 89)); }
  else if (drag.mode === 'device') { liveSet('device.rotY', wrap180(d.rotY + dx * 0.4)); liveSet('device.rotX', wrap180(d.rotX + dy * 0.4)); }
  else { const pm = panMax(); liveSet('camera.panX', clamp(c.panX + dx / cssW * 2, -pm, pm)); liveSet('camera.panY', clamp(c.panY - dy / cssH * 2, -pm, pm)); }
  applyState(); syncControls();
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2 && pinch) { pinch = null; commit(); }
  if (drag && drag.moved) commit();
  if (!pointers.size) { if (lg.drag) { lg.drag = null; lg.hot = false; canvas.style.cursor = ''; drawGrip(); } if (drag && drag.mode === 'gz') { gz.hover = null; canvas.style.cursor = ''; drawGizmo(); } drag = null; }
}
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
let wheelTimer = 0, lastWheel = -1e9;
canvas.addEventListener('wheel', (e) => {
  e.preventDefault(); markInteract(); lastWheel = performance.now();
  { const c = state.camera; zoomAbout(clamp(c.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), 0.2, ZOOM_MAX), ...ndcAt(e.clientX, e.clientY), c.zoom, c.panX, c.panY); }
  applyState(); syncControls(); clearTimeout(wheelTimer); wheelTimer = setTimeout(commit, 300);
}, { passive: false });
canvas.addEventListener('dblclick', () => { if (!focusPick) resetCamera(); });
function wrap180(a) { a = ((a + 180) % 360 + 360) % 360 - 180; return a; }
const ray = new T.Raycaster();
function pickFocus(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObject(deviceRoot, true)[0];
  setFocusPick(false);
  if (!hit) { toast('Nothing there to focus on. Click on the device.'); return; }
  Object.assign(state.lens, { mode: 'depth', auto: false });
  liveSet('lens.focus', clamp(+viewDepth(hit.point).toFixed(3), 0.5, 30));
  applyState(); syncControls(); commit(); toast('Focus set.');
}
/* Rotation gizmo. While dragging turns the device, three rings sit around it, one for each of its own axes
   (X pink, Y green, Z blue). Drag a ring to turn the device about that axis, the outer ring to turn it about
   the line of sight, or inside the rings to turn it freely. Hold Shift to snap to 15° steps. */
const SVGNS = 'http://www.w3.org/2000/svg';
const gz = { svg: document.createElementNS(SVGNS, 'svg'), on: false, hover: null, rings: {} };
gz.svg.setAttribute('class', 'gizmo'); gz.svg.setAttribute('aria-hidden', 'true'); frame.appendChild(gz.svg);
const GZ_AX = { x: [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)], y: [new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0)], z: [new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0)] };
const gzV = new T.Vector3(), gzE = new T.Euler();
function gzScreen(p) { gzV.copy(p).project(camera); return [(gzV.x + 1) / 2 * cssW, (1 - gzV.y) / 2 * cssH]; }
function camAxes() {
  camera.updateMatrixWorld();
  return { right: new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up: new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), pos: camera.getWorldPosition(new T.Vector3()) };
}
const f1 = (v) => v.toFixed(1);
function drawGizmo() {
  const show = dragMode === 'device' && !playing && !preview && !exporting;
  gz.on = show; gz.svg.style.display = show ? '' : 'none'; if (!show) return;
  gz.svg.setAttribute('viewBox', `0 0 ${cssW} ${cssH}`);
  const ca = camAxes(), c = deviceRoot.getWorldPosition(new T.Vector3()), [cx, cy] = gzScreen(c);
  const [rx, ry] = gzScreen(c.clone().add(ca.right)), ppu = Math.max(1e-3, Math.hypot(rx - cx, ry - cy));
  const R = clamp(box3.getSize(new T.Vector3()).length() * 0.3 * ppu, 56, Math.min(cssW, cssH) * 0.34), rw = R / ppu;
  const q = deviceRoot.quaternion, toCam = ca.pos.clone().sub(c).normalize();
  Object.assign(gz, { c, cx, cy, R, rw, q: q.clone(), toCam, rings: {} });
  let back = '', front = '', tips = '';
  const hot = (k) => (gz.hover === k ? ' hot' : '');
  ['x', 'y', 'z'].forEach((k) => {
    const [a, u0, v0] = GZ_AX[k], u = u0.clone().applyQuaternion(q), v = v0.clone().applyQuaternion(q), N = 72, s = [], w = [], fr = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N * Math.PI * 2, p = c.clone().addScaledVector(u, Math.cos(t) * rw).addScaledVector(v, Math.sin(t) * rw);
      w.push(p); s.push(gzScreen(p)); fr.push(p.clone().sub(c).dot(toCam) >= -1e-4 * rw);
    }
    gz.rings[k] = { s, w, fr };
    let pf = '', pb = '';
    for (let i = 0; i < N; i++) {
      const seg = `M${f1(s[i][0])} ${f1(s[i][1])}L${f1(s[i + 1][0])} ${f1(s[i + 1][1])}`;
      if (fr[i] && fr[i + 1]) pf += seg; else pb += seg;
    }
    back += `<path class="ring back ${k}${hot(k)}" d="${pb}"/>`; front += `<path class="ring ${k}${hot(k)}" d="${pf}"/>`;
    // the axis itself, as a short arrow from the centre
    const tip = c.clone().addScaledVector(a.clone().applyQuaternion(q), rw * 0.62), [tx, ty] = gzScreen(tip), L = Math.hypot(tx - cx, ty - cy);
    if (L > 10) {
      const ux = (tx - cx) / L, uy = (ty - cy) / L, h = 7;
      tips += `<path class="axis ${k}" d="M${f1(cx)} ${f1(cy)}L${f1(tx - ux * h)} ${f1(ty - uy * h)}"/><path class="tip ${k}" d="M${f1(tx)} ${f1(ty)}L${f1(tx - ux * h * 1.6 - uy * h * 0.75)} ${f1(ty - uy * h * 1.6 + ux * h * 0.75)}L${f1(tx - ux * h * 1.6 + uy * h * 0.75)} ${f1(ty - uy * h * 1.6 - ux * h * 0.75)}Z"/>`;
    } else tips += `<circle class="tip ${k}" cx="${f1(tx)}" cy="${f1(ty)}" r="3.5"/>`;
  });
  gz.svg.innerHTML = back + `<circle class="disc${hot('free')}" cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R)}"/>` +
    `<circle class="view${hot('view')}" cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R * 1.2)}"/>` + front + tips + `<circle class="hub" cx="${f1(cx)}" cy="${f1(cy)}" r="3.5"/>`;
}
function segDist(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? clamp(((px - a[0]) * dx + (py - a[1]) * dy) / l, 0, 1) : 0;
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
function gizmoHit(e) {
  if (!gz.on || !gz.rings.x) return null;
  const r = canvas.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * cssW, py = (e.clientY - r.top) / r.height * cssH;
  let best = null, bd = 9;
  ['x', 'y', 'z'].forEach((k) => {
    const { s, fr } = gz.rings[k];
    for (let i = 0; i < s.length - 1; i++) { const d = segDist(px, py, s[i], s[i + 1]) + (fr[i] ? 0 : 4); if (d < bd) { bd = d; best = { k, i }; } }
  });
  if (best) return best;
  const d = Math.hypot(px - gz.cx, py - gz.cy);
  if (Math.abs(d - gz.R * 1.2) < 9) return { k: 'view' };
  if (d < gz.R) return { k: 'free' };
  return null;
}
function gizmoHover(e) {
  const h = dragMode === 'device' ? gizmoHit(e) : null, k = h ? h.k : null;
  canvas.style.cursor = k ? (k === 'free' ? 'grab' : 'pointer') : '';
  if (k !== gz.hover) { gz.hover = k; drawGizmo(); }
}
function startGizmo(e, h) {
  const r = canvas.getBoundingClientRect(), g = { k: h.k, q0: deviceRoot.quaternion.clone(), sx: r.width / cssW };
  if (h.k === 'x' || h.k === 'y' || h.k === 'z') {
    // turning follows the ring's direction where you grabbed it
    const { w } = gz.rings[h.k], p = w[h.i], axis = GZ_AX[h.k][0].clone().applyQuaternion(gz.q);
    const t = axis.clone().cross(p.clone().sub(gz.c)).normalize().multiplyScalar(gz.rw * 0.05);
    const a = gzScreen(p), b = gzScreen(p.clone().add(t)), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    Object.assign(g, { tx: (b[0] - a[0]) / L, ty: (b[1] - a[1]) / L });
  } else if (h.k === 'view') {
    g.view = gz.toCam.clone(); g.a0 = Math.atan2((e.clientY - r.top) / g.sx - gz.cy, (e.clientX - r.left) / g.sx - gz.cx);
  }
  drag.mode = 'gz'; drag.gz = g; gz.hover = h.k; canvas.style.cursor = h.k === 'free' ? 'grabbing' : 'pointer'; drawGizmo();
}
const snapRad = (a, on) => (on ? Math.round(a / (15 * deg)) * 15 * deg : a);
function freeTurn(q0, dx, dy, R) {
  const ca = camAxes(), L = Math.hypot(dx, dy); if (L < 0.5) return q0.clone();
  const axis = ca.up.multiplyScalar(dx).add(ca.right.multiplyScalar(dy)).normalize();
  return new T.Quaternion().setFromAxisAngle(axis, L / R * 1.1).multiply(q0);
}
function gizmoDrag(e) {
  const g = drag.gz, dx = (e.clientX - drag.x0) / g.sx, dy = (e.clientY - drag.y0) / g.sx;
  let qn;
  if (g.k === 'free') qn = freeTurn(g.q0, dx, dy, gz.R);
  else if (g.k === 'view') {
    const r = canvas.getBoundingClientRect(), a1 = Math.atan2((e.clientY - r.top) / g.sx - gz.cy, (e.clientX - r.left) / g.sx - gz.cx);
    let d = a1 - g.a0; d = Math.atan2(Math.sin(d), Math.cos(d));
    qn = new T.Quaternion().setFromAxisAngle(g.view, -snapRad(d, e.shiftKey)).multiply(g.q0);
  } else qn = g.q0.clone().multiply(new T.Quaternion().setFromAxisAngle(GZ_AX[g.k][0], snapRad((dx * g.tx + dy * g.ty) / gz.R, e.shiftKey)));
  setRotation(qn);
}
// Writes a turn back as Rotate X, Y and Z, picking whichever of the two equal angle sets is nearest the current one
function setRotation(q) {
  gzE.setFromQuaternion(q, 'XYZ');
  const d = state.device, a = [gzE.x / deg, gzE.y / deg, gzE.z / deg], b = [a[0] + 180, 180 - a[1], a[2] + 180].map(wrap180);
  const cost = (v) => Math.abs(wrap180(v[0] - d.rotX)) + Math.abs(wrap180(v[1] - d.rotY)) + Math.abs(wrap180(v[2] - d.rotZ));
  const v = cost(a) <= cost(b) ? a : b;
  liveSet('device.rotX', +wrap180(v[0]).toFixed(2)); liveSet('device.rotY', +wrap180(v[1]).toFixed(2)); liveSet('device.rotZ', +wrap180(v[2]).toFixed(2));
  applyState(); syncControls();
}

/* Lid grip. A bar rides on the free edge of a laptop's lid (or a foldable's half): drag it and the lid follows
   your pointer, with the opening angle beside it. Hold Shift for 5° steps. */
const lg = { svg: document.createElementNS(SVGNS, 'svg'), on: false, hot: false, drag: null, tip: store.get('diora.gripUsed') !== '1' };
lg.svg.setAttribute('class', 'grip'); lg.svg.setAttribute('aria-hidden', 'true');
lg.svg.innerHTML = '<path class="gline halo"/><path class="gline bar"/><g class="gtip"><rect rx="7" height="24"/><text y="16" text-anchor="middle"></text></g>';
frame.appendChild(lg.svg);
const [gHalo, gBar, gTip] = [...lg.svg.children], gRect = gTip.firstChild, gText = gTip.lastChild;
// where the grip sits on screen at an opening angle: both ends and the middle, in css px
function gripAt(a) {
  const h = inst.hinge, m = inst.model.matrixWorld, c = h.at(a, new T.Vector3()).applyMatrix4(m), d = h.dir.clone().multiplyScalar(h.half * m.getMaxScaleOnAxis()).applyQuaternion(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m)));
  return { p: gzScreen(c.clone().sub(d)), q: gzScreen(c.clone().add(d)), m: gzScreen(c) };
}
function drawGrip() {
  const show = !!(inst && inst.hinge) && !playing && !preview && !exporting && !photoEdit;
  lg.on = show; lg.svg.style.display = show ? '' : 'none'; if (!show) return;
  const a = getPath(state, inst.hinge.path), g = gripAt(a); lg.g = g;
  lg.svg.setAttribute('viewBox', `0 0 ${cssW} ${cssH}`); lg.svg.classList.toggle('hot', lg.hot || !!lg.drag); lg.svg.classList.toggle('drag', !!lg.drag);
  const d = `M${f1(g.p[0])} ${f1(g.p[1])}L${f1(g.q[0])} ${f1(g.q[1])}`; gHalo.setAttribute('d', d); gBar.setAttribute('d', d);
  const say = lg.hot || lg.drag, txt = say ? Math.round(a) + '°' : lg.tip ? (!inst.lid ? 'Drag to fold' : a < 45 ? 'Drag to open' : 'Drag the lid') : '';
  gTip.style.display = txt ? '' : 'none'; if (!txt) return;
  if (gText.textContent !== txt) gText.textContent = txt;
  const w = txt.length * 7 + 18; gRect.setAttribute('width', w); gText.setAttribute('x', w / 2);
  // the label sits on the side of the grip that points away from the device
  const c = gzScreen(center.clone()), ux = g.m[0] - c[0], uy = g.m[1] - c[1], l = Math.hypot(ux, uy) || 1;
  gTip.setAttribute('transform', `translate(${f1(clamp(g.m[0] + ux / l * 34 - w / 2, 4, cssW - w - 4))} ${f1(clamp(g.m[1] + uy / l * 30 - 12, 4, cssH - 28))})`);
}
function gripHit(e) {
  if (!lg.on || !lg.g) return false;
  const [x, y] = stagePoint(e); return segDist(x, y, lg.g.p, lg.g.q) < (e.pointerType === 'touch' ? 24 : 13);
}
function stagePoint(e) { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cssW, (e.clientY - r.top) / r.height * cssH]; }
// where the lid moves during a shot, dragging it winds the shot to the moment the lid is at that angle: the camera comes
// along and the animation stays as it was. Anywhere else, dragging sets the angle itself.
function windShot() {
  const p = inst.hinge.path, s = shotAt(playT); if (!s || state.tl.tracks[p]) return null;
  const a = shotStart(s)[p], b = s.b[p]; if (a == null || b == null || Math.abs(a - b) < 1) return null;
  const ease = EASE[s.ease || state.tl.ease] || EASE.inout, end = s.dur - 0.001, off = (t, want) => Math.abs(lerp(a, b, ease(t / s.dur)) - want);
  return (want) => { let best = 0; for (let i = 1; i <= 80; i++) if (off(end * i / 80, want) < off(best, want)) best = end * i / 80; for (let d = end / 160; d > 0.0005; d /= 2) [-d, d].forEach((x) => { const t = clamp(best + x, 0, end); if (off(t, want) < off(best, want)) best = t; }); return s.t0 + best; };
}
// where the lid only rests during a shot, the new angle holds for that whole rest, not for one end of the shot
function restEnds() {
  const p = inst.hinge.path, L = shotsSorted(), at = L.indexOf(shotAt(playT)); if (at < 0 || state.tl.tracks[p]) return null;
  const ends = L.flatMap((s) => [s.a, s.b]), now = getPath(state, p), same = (o) => o && o[p] != null && Math.abs(o[p] - now) < 0.6;
  let i = at * 2, j = i + 1; while (i > 0 && same(ends[i - 1])) i--; while (j < ends.length - 1 && same(ends[j + 1])) j++; return ends.slice(i, j + 1).filter((o) => o[p] != null);
}
function startGrip(e) { const [x, y] = stagePoint(e), m = lg.g.m; setPlaying(false); drag.mode = 'grip'; lg.drag = { ox: x - m[0], oy: y - m[1], wind: windShot(), rest: restEnds() }; canvas.style.cursor = 'grabbing'; dirty = true; }
function dragGrip(e) {
  if (lg.tip) { lg.tip = false; store.set('diora.gripUsed', '1'); }
  const w = lg.drag.wind, p = inst.hinge.path;
  if (p === 'device.fold') nudgeHinge();
  if (!w) { const a = gripAngle(e); if (lg.drag.rest) { setPath(state, p, a); lg.drag.rest.forEach((o) => { o[p] = a; }); } else liveSet(p, a); applyState(); syncControls(); return; }
  // the camera moves with the shot, so look twice
  for (let i = 0; i < 2; i++) { playT = w(gripAngle(e)); applyTimeline(playT); scene.updateMatrixWorld(); camera.updateMatrixWorld(); }
  updateHead(); syncControls();
}
// the angle whose grip lands nearest the pointer, searched close to the current one so the lid never jumps
function gripAngle(e) {
  const h = inst.hinge, [x, y] = stagePoint(e), tx = x - lg.drag.ox, ty = y - lg.drag.oy, now = getPath(state, h.path);
  const cost = (a) => { const m = gripAt(a).m; return Math.hypot(m[0] - tx, m[1] - ty); };
  let best = now, bc = cost(now);
  for (let k = -24; k <= 24; k++) { const a = clamp(now + k * 1.5, h.min, h.max), c = cost(a); if (c < bc) { bc = c; best = a; } }
  for (let st = 0.75; st > 0.04; st /= 2) [-st, st].forEach((s) => { const a = clamp(best + s, h.min, h.max), c = cost(a); if (c < bc) { bc = c; best = a; } });
  if (e.shiftKey) best = Math.round(best / 5) * 5;
  return best < 1.2 ? 0 : +best.toFixed(1);
}
function gripHover(e) {
  const h = gripHit(e); if (h !== lg.hot) { lg.hot = h; drawGrip(); }
  if (h) canvas.style.cursor = 'grab'; return h;
}

/* The rotation ball in the inspector: the device's three rings seen from the camera. Drag it to turn the device. */
function rotBall(parent) {
  const S = 120, cv = el('canvas', 'rball'); cv.width = cv.height = S * 2; cv.style.width = cv.style.height = S + 'px';
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Rotation ball. Drag to turn the device, double-click to reset.');
  cv.title = 'Drag to turn the device. Hold Shift to turn on one axis. Double-click to reset.';
  parent.appendChild(cv);
  const g = cv.getContext('2d'), r = S / 2 - 8, cxy = S / 2;
  const css = (n) => getComputedStyle(cv).getPropertyValue(n).trim();
  function draw() {
    const qv = camera.getWorldQuaternion(new T.Quaternion()).invert().multiply(deviceRoot.quaternion);
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, S, S);
    g.beginPath(); g.arc(cxy, cxy, r, 0, Math.PI * 2); g.fillStyle = css('--field'); g.fill(); g.lineWidth = 1; g.strokeStyle = css('--line-strong'); g.stroke();
    g.beginPath(); g.ellipse(cxy, cxy, r, r * 0.28, 0, 0, Math.PI * 2); g.strokeStyle = css('--line'); g.stroke();
    g.beginPath(); g.ellipse(cxy, cxy, r * 0.28, r, 0, 0, Math.PI * 2); g.stroke();
    const pt = (p) => [cxy + p.x * r, cxy - p.y * r, p.z];
    ['x', 'y', 'z'].forEach((k) => {
      const [, u0, v0] = GZ_AX[k], u = u0.clone().applyQuaternion(qv), v = v0.clone().applyQuaternion(qv), col = css('--axis-' + k), N = 64;
      for (let i = 0; i < N; i++) {
        const t0 = i / N * Math.PI * 2, t1 = (i + 1) / N * Math.PI * 2;
        const a = pt(u.clone().multiplyScalar(Math.cos(t0)).addScaledVector(v, Math.sin(t0))), b = pt(u.clone().multiplyScalar(Math.cos(t1)).addScaledVector(v, Math.sin(t1)));
        const front = a[2] + b[2] >= 0;
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.strokeStyle = col; g.globalAlpha = front ? 1 : 0.28; g.lineWidth = front ? 2 : 1.25; g.stroke();
      }
      g.globalAlpha = 1;
    });
    // the screen's facing direction, and the device's top
    const n = pt(new T.Vector3(0, 0, 1).applyQuaternion(qv)), top = pt(new T.Vector3(0, 1, 0).applyQuaternion(qv));
    g.beginPath(); g.arc(top[0], top[1], 4, 0, Math.PI * 2); g.globalAlpha = top[2] >= 0 ? 1 : 0.4; g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.25; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.stroke();
    g.beginPath(); g.arc(n[0], n[1], 6.5, 0, Math.PI * 2); g.globalAlpha = n[2] >= 0 ? 1 : 0.4; g.fillStyle = css('--accent'); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    g.globalAlpha = 1;
  }
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    cv.setPointerCapture(e.pointerId); const x0 = e.clientX, y0 = e.clientY, q0 = deviceRoot.quaternion.clone(); let moved = false, lock = null;
    cv.classList.add('grabbing');
    const mv = (ev) => {
      let dx = ev.clientX - x0, dy = ev.clientY - y0; if (Math.hypot(dx, dy) > 2) moved = true; if (!moved) return;
      if (ev.shiftKey) { lock = lock || (Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'); if (lock === 'x') dy = 0; else dx = 0; } else lock = null;
      markInteract(); setRotation(freeTurn(q0, dx, dy, r));
    };
    const up = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.classList.remove('grabbing'); if (moved) commit(); };
    cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  });
  cv.addEventListener('dblclick', () => { const P = DEVICES[state.device.type].pose; ['rotX', 'rotY', 'rotZ'].forEach((k) => liveSet('device.' + k, P[k])); applyState(); syncControls(); commit(); });
  ctrls.push({ el: cv, sync: draw });
}
// A compact typed angle with a keyframe diamond. Drag the axis letter to scrub.
function angleField(parent, p, axis) {
  const row = el('div', 'afield'), box = el('label', 'pval'), lab = el('span', 'alab ' + axis, axis.toUpperCase()), n = el('input');
  n.type = 'number'; n.step = 0.1; n.setAttribute('aria-label', 'Rotate ' + axis.toUpperCase());
  lab.title = 'Drag to adjust, hold Shift for fine steps';
  box.append(lab, n, el('span', 'punit', '°'));
  const kb = el('button', 'kbtn'); kb.type = 'button'; kb.setAttribute('aria-label', 'Keyframe Rotate ' + axis.toUpperCase());
  kb.title = 'Add or remove a keyframe for Rotate ' + axis.toUpperCase() + ' at the playhead';
  kb.addEventListener('click', () => toggleKey(p));
  lab.after(kb); row.append(box); parent.appendChild(row);
  n.addEventListener('change', () => { const v = +n.value; if (isFinite(v)) { edit(p, wrap180(v)); commit(); } });
  lab.addEventListener('pointerdown', (e) => {
    e.preventDefault(); lab.setPointerCapture(e.pointerId); const x0 = e.clientX, v0 = getPath(state, p); let moved = false;
    const mv = (ev) => { const dx = ev.clientX - x0; if (Math.abs(dx) > 2) moved = true; if (moved) edit(p, +wrap180(v0 + dx * (ev.shiftKey ? 0.05 : 0.5)).toFixed(1)); };
    const up = () => { lab.removeEventListener('pointermove', mv); lab.removeEventListener('pointerup', up); lab.removeEventListener('pointercancel', up); if (moved) commit(); };
    lab.addEventListener('pointermove', mv); lab.addEventListener('pointerup', up); lab.addEventListener('pointercancel', up);
  });
  ctrls.push({ el: row, sync() {
    if (document.activeElement !== n) n.value = (+getPath(state, p)).toFixed(1);
    const tr = state.tl.tracks[p]; kb.classList.toggle('anim', !!tr); kb.setAttribute('aria-pressed', String(!!tr && keyIndex(tr, playT) >= 0));
  } });
}

function syncReadout() {
  const c = state.camera;
  $('#readout').innerHTML = `<span>Zoom ${c.zoom.toFixed(2)}×</span><span>Orbit ${Math.round(c.yaw)}°</span><span>Tilt ${Math.round(c.pitch)}°</span>`;
}

const EASE = {
  linear: (t) => t,
  inout: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  smooth: (t) => t * t * t * (t * (t * 6 - 15) + 10),
  in: (t) => t * t * t,
  back: (t) => { const c = 1.45; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
};
function addKey() { ANIM.forEach((p) => setKey(p, playT, getPath(state, p))); selTime = +playT.toFixed(3); renderTimeline(); syncControls(); }
function evalTrack(tr, t, ease) {
  if (t <= tr[0].t) return tr[0].v;
  const L = tr[tr.length - 1]; if (t >= L.t) return L.v;
  for (let i = 0; i < tr.length - 1; i++) {
    const a = tr[i], b = tr[i + 1];
    if (t >= a.t && t <= b.t) return lerp(a.v, b.v, ease((t - a.t) / Math.max(b.t - a.t, 1e-6)));
  }
  return L.v;
}
function applyTimeline(t) {
  moveClock = t;
  const hadShots = applyShots(t); HINGE.tl = inst && inst.fold ? hingeAt(t) : 0;
  const tracks = state.tl.tracks, ps = Object.keys(tracks); if (!ps.length) { if (hadShots) applyState(); return; }
  const ease = EASE[state.tl.ease] || EASE.inout;
  ps.forEach((p) => { if (tracks[p].length) setPath(state, p, evalTrack(tracks[p], t, ease)); });
  applyState();
}
const LABELS = { 'camera.yaw': 'Orbit Y', 'camera.pitch': 'Tilt X', 'camera.roll': 'Roll Z', 'camera.zoom': 'Zoom', 'camera.panX': 'Pan X', 'camera.panY': 'Pan Y', 'camera.fov': 'Field of view',
  'device.rotX': 'Rotate X', 'device.rotY': 'Rotate Y', 'device.rotZ': 'Rotate Z', 'device.posX': 'Move X', 'device.posY': 'Move Y', 'device.scale': 'Scale', 'device.lid': 'Lid angle', 'device.fold': 'Open angle',
  'device.scroll': 'Scroll', 'device.mediaX': 'Horizontal', 'lens.focus': 'Focus', 'lens.blur': 'Blur amount', 'lens.tiltPos': 'Band position', 'lens.radCX': 'Centre X', 'lens.radCY': 'Centre Y',
  'lens.dirAngle': 'Direction', 'light.keyAz': 'Light direction', 'light.keyEl': 'Light height', 'light.keyInt': 'Light brightness', 'light.envRot': 'Room angle', 'light.screen': 'Screen light' };
const TGROUPS = [['Camera', ANIM.filter((p) => p.startsWith('camera.'))], ['Mockup', ['device.rotX', 'device.rotY', 'device.rotZ', 'device.posX', 'device.posY', 'device.scale', 'device.lid', 'device.fold']],
  ['Screen', ['device.scroll', 'device.mediaX']], ['Blur', ANIM.filter((p) => p.startsWith('lens.'))], ['Light', ANIM.filter((p) => p.startsWith('light.'))]];
let tlMode = store.get('diora.tlmode3') || 'simple';
// a narrow window has room for the plain strip only
const narrow = matchMedia('(max-width: 860px)'), simpleTl = () => tlMode === 'simple' || narrow.matches;
const tlOpen = {}; let selPaths = ANIM, rowEls = [];
const head = $('#head'), lanes = $('#lanes');
const fmtTime = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function tlRows() {
  const shots = shotsSorted().map((s) => ({ shot: s }));
  const rows = shots.slice();
  TGROUPS.forEach(([g, ps]) => { rows.push({ label: g, paths: ps, group: g }); if (tlOpen[g]) ps.forEach((p) => rows.push({ label: LABELS[p] || p, paths: [p], sub: true })); });
  return rows;
}
function timesFor(paths) {
  const ts = [];
  paths.forEach((p) => (state.tl.tracks[p] || []).forEach((k) => { if (!ts.some((t) => Math.abs(t - k.t) < 0.01)) ts.push(k.t); }));
  return ts.sort((a, b) => a - b);
}
function renderTimeline() {
  const D = state.tl.duration, names = $('#tlNames'), rows = $('#rows'); names.innerHTML = ''; rows.innerHTML = ''; rowEls = [];
  names.appendChild(el('div', 'tl-spacer'));
  const L = shotsSorted();
  if (simpleTl()) renderStrip(L, rows, D);
  else tlRows().forEach((r) => {
    if (r.shot) { renderShotRow(r.shot, L, names, rows, D); return; }
    const animated = r.paths.some((p) => state.tl.tracks[p]);
    const n = el('div', 'tname' + (r.sub ? ' sub' : '') + (animated ? ' anim' : ''));
    if (r.group) {
      const c = el('button', 'tchev', '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>'); c.type = 'button';
      c.setAttribute('aria-expanded', String(!!tlOpen[r.group])); c.setAttribute('aria-label', (tlOpen[r.group] ? 'Collapse ' : 'Expand ') + r.label);
      c.addEventListener('click', () => { tlOpen[r.group] = !tlOpen[r.group]; renderTimeline(); }); n.appendChild(c);
    }
    n.appendChild(el('span', 'tlabel', escapeHTML(r.label)));
    const kb = el('button', 'kbtn' + (animated ? ' anim' : '')); kb.type = 'button';
    kb.title = 'Add or remove keyframes for ' + r.label + ' at the playhead'; kb.setAttribute('aria-label', 'Keyframe ' + r.label);
    kb.addEventListener('click', () => {
      const at = r.paths.some((p) => keyIndex(state.tl.tracks[p], playT) >= 0);
      if (at) r.paths.forEach((p) => removeKey(p, playT)); else r.paths.forEach((p) => setKey(p, playT, getPath(state, p)));
      commit(); renderTimeline(); syncControls();
    });
    n.appendChild(kb); names.appendChild(n); rowEls.push({ kb, paths: r.paths });
    const lr = el('div', 'lrow' + (r.sub ? ' sub' : ''));
    timesFor(r.paths).forEach((t) => {
      const b = el('button', 'kf' + (selTime != null && Math.abs(selTime - t) < 0.01 && selPaths === r.paths ? ' sel' : '')); b.type = 'button';
      b.style.left = (clamp(t / D, 0, 1) * 100) + '%'; b.setAttribute('aria-label', `${r.label} keyframe at ${t.toFixed(2)} seconds`); b.title = `${r.label}, ${t.toFixed(2)} s`;
      b.addEventListener('pointerdown', (e) => keyDrag(e, t, b, r.paths)); lr.appendChild(b);
    });
    rows.appendChild(lr);
  });
  const add = el('button', 'addtrack', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add track'); add.type = 'button';
  add.title = 'Add a shot after the last one'; add.addEventListener('click', addShot);
  if (!simpleTl()) { names.appendChild(add); rows.appendChild(el('div', 'lrow addrow')); }
  const ruler = $('#ruler'); ruler.innerHTML = '';
  const vis = D / tlZoom, step = vis > 30 ? 5 : vis > 12 ? 2 : vis > 4 ? 1 : vis > 1.5 ? 0.5 : 0.1;
  for (let s = 0; s <= D + 1e-6; s += step) {
    const t = el('span', 'major', (Math.abs(s - Math.round(s)) < 1e-6 ? Math.round(s) : s.toFixed(1)) + 's'); t.style.left = (s / D * 100) + '%'; ruler.appendChild(t);
    for (let q = 1; q < 4; q++) { const ms = s + q * step / 4; if (ms > D) break; const m = el('i'); m.style.left = (ms / D * 100) + '%'; ruler.appendChild(m); }
  }
  $('#durInput').value = D; $('#easeSel').value = state.tl.ease;
  $('#loopBtn').setAttribute('aria-pressed', String(state.tl.loop)); $('#autoBtn').setAttribute('aria-pressed', String(state.tl.autokey));
  $('#delKey').disabled = !selShot && (selTime == null || !timesFor(selPaths).some((t) => Math.abs(t - selTime) < 0.01));
  $('#delKey').textContent = selShot ? 'Delete shot' : 'Delete key';
  $('#tlMode').setAttribute('aria-pressed', String(tlMode === 'advanced'));
  $('#tl').classList.toggle('simple', simpleTl());
  updateHead();
}
function updateHead() {
  const D = state.tl.duration; head.style.left = (clamp(playT / D, 0, 1) * 100) + '%';
  if (!head.firstChild) head.appendChild(el('b')); head.firstChild.textContent = playT.toFixed(2);
  $('#timeRead').textContent = fmtTime(playT);
  rowEls.forEach(({ kb, paths }) => kb.setAttribute('aria-pressed', String(paths.some((p) => keyIndex(state.tl.tracks[p], playT) >= 0))));
}
// the everyday timeline: one strip with the shots end to end, or the keyframes, or a way to add some motion
function renderStrip(L, rows, D) {
  const lr = el('div', 'lrow strip'); rows.appendChild(lr);
  if (!L.length) {
    const ts = timesFor(ANIM);
    if (!ts.length) { const b = el('button', 'nomotion', 'Add motion'); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); openMenu($('#motionMenu').parentElement, e.detail === 0); }); lr.appendChild(b); return; }
    ts.forEach((t) => { const b = el('button', 'kf'); b.type = 'button'; b.style.left = (clamp(t / D, 0, 1) * 100) + '%'; b.title = `Keyframe, ${t.toFixed(2)} s`; b.setAttribute('aria-label', `Keyframe at ${t.toFixed(2)} seconds`); b.addEventListener('pointerdown', (e) => keyDrag(e, t, b, ANIM)); lr.appendChild(b); });
    return;
  }
  L.forEach((s, i) => {
    const clip = el('div', 'clip' + (s.id === selShot ? ' sel' : '')), hl = el('span', 'hdl l'), hr = el('span', 'hdl r'); clip.style.left = (s.t0 / D * 100) + '%'; clip.style.width = (s.dur / D * 100) + '%';
    const x = el('button', 'trm', '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'); x.type = 'button'; x.title = 'Remove ' + s.name; x.setAttribute('aria-label', x.title); x.addEventListener('pointerdown', (e) => e.stopPropagation()); x.addEventListener('click', () => deleteShot(s.id));
    clip.append(hl, el('span', 'cname', escapeHTML(s.name)), el('span', 'tdur', s.dur.toFixed(1) + 's'), x, hr); clip.addEventListener('pointerdown', (e) => shotDrag(e, s, clip, e.target === hl ? 'l' : e.target === hr ? 'r' : 'm')); lr.appendChild(clip);
    const nx = L[i + 1]; if (nx && Math.abs(nx.t0 - (s.t0 + s.dur)) < 0.06) lr.appendChild(joinBtn(s, nx, D));
  });
}
function joinBtn(s, nx, D) {
  const tb = el('button', 'trans' + (nx.link ? ' on' : ''), nx.link ? '<svg viewBox="0 0 24 24"><path d="M3 6l9 6-9 6zM21 6l-9 6 9 6z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M12 4v16"/></svg>');
  tb.type = 'button'; tb.style.left = ((s.t0 + s.dur) / D * 100) + '%';
  tb.title = nx.link ? `Smooth: ${nx.name} continues from where ${s.name} ends. Click for a cut.` : `Cut to ${nx.name}. Click to continue smoothly instead.`; tb.setAttribute('aria-label', tb.title);
  tb.addEventListener('pointerdown', (e) => e.stopPropagation()); tb.addEventListener('click', () => { nx.link = !nx.link; commit(); renderTimeline(); applyTimeline(playT); syncControls(); }); return tb;
}
function renderShotRow(s, L, names, rows, D) {
  const n = el('div', 'tname shotname' + (s.id === selShot ? ' sel' : ''));
  const nm = el('span', 'tlabel', escapeHTML(s.name)); nm.title = 'Double-click to rename';
  nm.addEventListener('dblclick', () => {
    const inp = el('input', 'rename'); inp.value = s.name; nm.replaceWith(inp); inp.focus(); inp.select();
    const done = () => { s.name = inp.value.trim() || s.name; commit(); renderTimeline(); };
    inp.addEventListener('blur', done); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); if (e.key === 'Escape') { inp.value = s.name; inp.blur(); } });
  });
  const du = el('span', 'tdur', s.dur.toFixed(1) + 's');
  const rmv = el('button', 'trm', '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'); rmv.type = 'button'; rmv.setAttribute('aria-label', 'Delete ' + s.name);
  rmv.addEventListener('click', () => deleteShot(s.id));
  n.append(nm, du, rmv); names.appendChild(n);
  const lr = el('div', 'lrow shotrow');
  const clip = el('div', 'clip' + (s.id === selShot ? ' sel' : '')); clip.style.left = (s.t0 / D * 100) + '%'; clip.style.width = (s.dur / D * 100) + '%';
  const st = el('button', 'cend', '<svg viewBox="0 0 12 12"><path d="M1 11 11 1v10z"/></svg>'); st.type = 'button'; st.title = 'Go to the start of ' + s.name + ' to set its first view'; st.setAttribute('aria-label', st.title);
  const en = el('button', 'cend', '<svg viewBox="0 0 12 12"><path d="M11 11 1 1v10z"/></svg>'); en.type = 'button'; en.title = 'Go to the end of ' + s.name + ' to set its last view'; en.setAttribute('aria-label', en.title);
  st.addEventListener('pointerdown', (e) => e.stopPropagation()); en.addEventListener('pointerdown', (e) => e.stopPropagation());
  st.addEventListener('click', () => { selShot = s.id; setPlaying(false); seek(s.t0); renderTimeline(); });
  en.addEventListener('click', () => { selShot = s.id; setPlaying(false); seek(s.t0 + s.dur - 0.001); renderTimeline(); });
  const hl = el('span', 'hdl l'), hr = el('span', 'hdl r');
  clip.append(hl, el('span', 'cname', escapeHTML(s.name)), st, en, hr);
  clip.addEventListener('pointerdown', (e) => shotDrag(e, s, clip, e.target === hl ? 'l' : e.target === hr ? 'r' : 'm'));
  lr.appendChild(clip);
  const nx = L.find((x) => x.t0 > s.t0 + 1e-6);
  if (nx && Math.abs(nx.t0 - (s.t0 + s.dur)) < 0.06) {
    lr.appendChild(joinBtn(s, nx, D));
  }
  rows.appendChild(lr);
}
function shotDrag(e, s, clip, mode) {
  e.stopPropagation(); clip.setPointerCapture(e.pointerId); setPlaying(false);
  const x0 = e.clientX, t00 = s.t0, d0 = s.dur, D = state.tl.duration, w = $('#lane').getBoundingClientRect().width; let moved = false;
  selShot = s.id; document.querySelectorAll('.clip').forEach((c) => c.classList.toggle('sel', c === clip));
  const mv = (ev) => {
    const dt = (ev.clientX - x0) / w * D; if (Math.abs(ev.clientX - x0) > 3) moved = true; if (!moved) return;
    const snap = (v) => Math.round(v * 20) / 20;
    if (mode === 'm') s.t0 = Math.max(0, snap(t00 + dt));
    else if (mode === 'r') s.dur = Math.max(0.25, snap(d0 + dt));
    else { const nt = clamp(snap(t00 + dt), 0, t00 + d0 - 0.25); s.dur = +(t00 + d0 - nt).toFixed(3); s.t0 = nt; }
    clip.style.left = (s.t0 / D * 100) + '%'; clip.style.width = (s.dur / D * 100) + '%';
  };
  const up = () => {
    clip.removeEventListener('pointermove', mv); clip.removeEventListener('pointerup', up);
    if (moved) { fitDuration(); commit(); } else seek(s.t0);
    renderTimeline(); applyTimeline(playT); syncControls();
  };
  clip.addEventListener('pointermove', mv); clip.addEventListener('pointerup', up);
}
function tFromX(clientX) { const r = $('#lane').getBoundingClientRect(); return clamp((clientX - r.left) / r.width, 0, 1) * state.tl.duration; }
let tlZoom = 1;
function setTlZoom(z, anchorX) {
  const L = $('#lanes'), before = anchorX != null ? (L.scrollLeft + anchorX) / Math.max(L.scrollWidth, 1) : null;
  tlZoom = clamp(z, 1, 12); $('#lane').style.width = `calc(${(tlZoom * 100).toFixed(2)}% - 48px)`; $('#tlZoom').value = tlZoom;
  if (before != null) L.scrollLeft = before * L.scrollWidth - anchorX;
  renderTimeline();
}
$('#tlZoom').addEventListener('input', (e) => setTlZoom(+e.target.value));
$('#tlFit').addEventListener('click', () => setTlZoom(1));
$('#lanes').addEventListener('wheel', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault();
  setTlZoom(tlZoom * Math.exp(-e.deltaY * 0.004), e.clientX - $('#lanes').getBoundingClientRect().left);
}, { passive: false });
function seek(t) { playT = clamp(t, 0, state.tl.duration); applyTimeline(playT); updateHead(); syncControls(); }
lanes.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.kf, .nomotion')) return;
  lanes.setPointerCapture(e.pointerId); setPlaying(false);
  const mv = (ev) => seek(tFromX(ev.clientX));
  mv(e);
  const up = () => { lanes.removeEventListener('pointermove', mv); lanes.removeEventListener('pointerup', up); };
  lanes.addEventListener('pointermove', mv); lanes.addEventListener('pointerup', up);
});
function keyDrag(e, t0, b, paths) {
  e.stopPropagation(); b.setPointerCapture(e.pointerId); setPlaying(false);
  selTime = t0; selPaths = paths; let moved = false, cur = t0; const x0 = e.clientX;
  document.querySelectorAll('#rows .kf').forEach((n) => n.classList.toggle('sel', n === b));
  $('#delKey').disabled = false;
  const group = paths.map((p) => state.tl.tracks[p]).filter(Boolean).map((tr) => tr[keyIndex(tr, t0)]).filter(Boolean);
  const mv = (ev) => {
    if (Math.abs(ev.clientX - x0) > 3) moved = true; if (!moved) return;
    cur = Math.round(tFromX(ev.clientX) * 20) / 20; group.forEach((k) => { k.t = cur; });
    b.style.left = (cur / state.tl.duration * 100) + '%'; playT = cur; selTime = cur; updateHead();
  };
  const up = () => {
    b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up);
    Object.values(state.tl.tracks).forEach((tr) => tr.sort((a, c) => a.t - c.t));
    if (moved) commit(); else playT = t0;
    applyTimeline(playT); updateHead(); syncControls(); renderTimeline();
  };
  b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up);
}
let playing = false;
function setPlaying(on) {
  playing = on; $('#playBtn').setAttribute('aria-pressed', String(on)); $('#playBtn').setAttribute('aria-label', on ? 'Pause' : 'Play');
  if (on && playT >= state.tl.duration - 1e-3) playT = 0;
}
// the pan that puts a point of the scene in the middle of the frame at a given zoom
function aimAt(p, z) {
  const c = Object.assign({}, state.camera); Object.assign(state.camera, { zoom: z, panX: 0, panY: 0 }); updateCamera(); camera.updateMatrixWorld(); const q = p.clone().project(camera);
  Object.assign(state.camera, c); updateCamera(); camera.updateMatrixWorld(); return [-q.x, -q.y];
}
// each preset is a list of shots: [seconds, start overrides, end overrides, options]
const MOTIONS = {
  open: { label: 'Open with light', glyph: 'M4 18h16M7 18l9-12M10 9l-2-3M6 13l-3-1', when: (t) => hinged(t), make: (P, t) => {
    // a phone opens towards the camera, which backs away to make room for the second half
    if (DEVICES[t].fold) return [[0.5, { 'device.fold': 0, 'camera.zoom': P['camera.zoom'] * 1.14, 'camera.yaw': P['camera.yaw'] - 6 }, { 'device.fold': 0, 'camera.zoom': P['camera.zoom'] * 1.13, 'camera.yaw': P['camera.yaw'] - 5.4 }, { ease: 'linear' }], [2.6, {}, {}, { link: true, ease: 'smooth' }], [1.6, {}, { 'camera.yaw': P['camera.yaw'] + 4 }, { link: true, ease: 'out' }]];
    // while it is shut the laptop is low and flat, so the camera starts a little lower and closer, aimed at the base
    const near = { 'camera.zoom': P['camera.zoom'] * 1.16, 'camera.pitch': Math.max(P['camera.pitch'] - 5, 3), 'camera.yaw': P['camera.yaw'] - 9, 'camera.panY': P['camera.panY'] + 0.34 };
    return [[3.6, Object.assign({}, shut(t), near), {}, { ease: 'smooth' }], [1.9, {}, { 'camera.yaw': P['camera.yaw'] + 5, 'camera.zoom': P['camera.zoom'] * 1.03 }, { link: true, ease: 'out' }]]; } },
  pixels: { label: 'Pixels to product', glyph: 'M4 4h4v4H4zM10 4h4v4h-4zM4 10h4v4H4zM13 13h7v7h-7z', when: (t) => !DEVICES[t].photo && t !== 'browser', make: (P) => {
    // start inside one spot of the screen, a little above its middle, and pull back to the whole device
    const z = 64, [px, py] = inst && inst.screen ? aimAt(inst.screen.localToWorld(new T.Vector3(-inst.sw * 0.12, inst.sh * 0.17, 0)), z) : [0, 0];
    return [[5, { 'camera.zoom': z, 'camera.panX': px, 'camera.panY': py }, {}, { ease: 'smooth' }], [1.2, {}, {}, { link: true }]]; } },
  glide: { label: 'Close-up glide', glyph: 'M4 12h12M12 7l5 5-5 5M20 5v14', make: (P) => [[5, { 'camera.panX': P['camera.panX'] + 0.42, 'camera.yaw': P['camera.yaw'] - 7 }, { 'camera.panX': P['camera.panX'] - 0.42, 'camera.yaw': P['camera.yaw'] + 7 }, { ease: 'smooth' }]] },
  pan: { label: 'Pan left to right', glyph: 'M5 12h14M15 8l4 4-4 4', make: (P) => [[4, { 'camera.yaw': P['camera.yaw'] - 22 }, { 'camera.yaw': P['camera.yaw'] + 22 }]] },
  scan: { label: 'Scan top to bottom', glyph: 'M12 5v14M8 15l4 4 4-4', make: (P) => { const z = P['camera.zoom'] * 1.8; return [[4, { 'camera.zoom': z, 'camera.panY': -0.8 }, { 'camera.zoom': z, 'camera.panY': 0.8 }]]; } },
  rise: { label: 'Low-angle rise', glyph: 'M5 18c4-1 9-5 13-12M14 6h4v4', make: (P) => [[4, { 'camera.pitch': -16, 'camera.zoom': P['camera.zoom'] * 1.1 }, { 'camera.pitch': 9, 'camera.zoom': P['camera.zoom'] * 1.1 }]] },
  pullout: { label: 'Slow pull out', glyph: 'M9 9 5 5M15 9l4-4M9 15l-4 4M15 15l4 4', make: (P) => [[4, { 'camera.zoom': P['camera.zoom'] * 1.7 }, {}]] },
  overhead: { label: 'Overhead drift', glyph: 'M4 9c5-5 11-5 16 0M17 6l3 3-3 3', make: (P) => [[4, { 'camera.pitch': 58, 'camera.yaw': P['camera.yaw'] - 12 }, { 'camera.pitch': 44, 'camera.yaw': P['camera.yaw'] + 12 }]] },
  closeback: { label: 'Close-up and back', glyph: 'M8 8h8v8H8zM4 4h16v16H4z', make: (P) => { const z = P['camera.zoom'] * 2; return [[2, { 'camera.zoom': z, 'camera.panY': -0.7 }, { 'camera.zoom': z * 1.06, 'camera.panY': -0.7 }], [2, {}, { 'camera.zoom': P['camera.zoom'] * 1.05 }]]; } },
  orbit: { label: 'Camera orbit', glyph: 'M4 12a8 4 0 1 0 16 0 8 4 0 1 0-16 0M18 9l2 3', make: (P) => [[6, { 'camera.yaw': P['camera.yaw'] - 28 }, { 'camera.yaw': P['camera.yaw'] + 28 }]] },
  float: { label: 'Gentle float', glyph: 'M4 13c3-4 5-4 8 0s5 4 8 0', make: (P) => { const mid = { 'device.rotY': P['device.rotY'] + 7, 'device.rotX': P['device.rotX'] - 4, 'device.posY': P['device.posY'] + 0.07 }; return [[3, {}, mid], [3, mid, {}, { link: true }]]; } },
  turntable: { label: 'Turntable', glyph: 'M20 12a8 8 0 1 1-3-6.2M17 3v3h3', make: (P) => [[6, {}, { 'device.rotY': P['device.rotY'] + 360 }, { ease: 'linear' }]] },
  reveal: { label: 'Reveal', glyph: 'M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', make: (P) => [[2.6, { 'device.rotY': P['device.rotY'] + 70, 'device.rotX': P['device.rotX'] + 14, 'camera.zoom': P['camera.zoom'] * 0.72 }, {}, { ease: 'out' }], [1.4, {}, {}, { link: true }]] },
  scroll: { label: 'Screen scroll', glyph: 'M8 3h8v18H8zM12 8v8M10 14l2 2 2-2', make: () => [[5, { 'device.scroll': 0 }, { 'device.scroll': 1 }]], scroll: true },
  focus: { label: 'Focus pull', glyph: 'M12 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 12m-8 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0', make: () => { const f = viewDepth(center); return [[4, { 'lens.focus': f * 0.7 }, { 'lens.focus': f }]]; }, lens: 'depth' },
  tilt: { label: 'Tilt sweep', glyph: 'M3 9h18M3 15h18', make: () => [[4, { 'lens.tiltPos': 0.25 }, { 'lens.tiltPos': 0.75 }]], lens: 'tilt' }
};
function buildShots(list, P) {
  let t = 0; const out = [];
  list.forEach(([dur, ao, bo, opt = {}], i) => {
    out.push({ id: 's' + Date.now().toString(36) + i, name: 'Shot ' + (i + 1), t0: +t.toFixed(3), dur, a: Object.assign({}, P, ao), b: Object.assign({}, P, bo), link: !!opt.link, ease: opt.ease });
    t += dur;
  });
  return out;
}
function autoMotion() {
  const P = poseNow(), z = P['camera.zoom'] * 1.9;
  state.tl.tracks = {};
  state.shots = buildShots([[2.5, { 'camera.zoom': z, 'camera.panY': -0.85 }, { 'camera.zoom': z * 1.08, 'camera.panY': -0.85 }],
    [2.5, { 'camera.zoom': z, 'camera.panY': 0 }, { 'camera.zoom': z * 1.08, 'camera.panY': 0 }],
    [2.5, { 'camera.zoom': z, 'camera.panY': 0.85 }, { 'camera.zoom': z * 1.08, 'camera.panY': 0.85 }],
    [1.5, {}, {}, { link: false }]], P);
  state.shots[3].name = 'Wide';
  fitDuration(); selShot = null; playT = 0; applyTimeline(0); syncControls(); commit(); renderTimeline(); setPlaying(true);
  toast('Auto-motion made four shots: top, middle and bottom of the screen, then a wide view.', 4500);
}
function applyMotion(id) {
  const M = MOTIONS[id]; if (!M) return;
  if (M.scroll) { state.device.fit = 'crop'; const { iw, ih } = screenTexInfo(); if (iw / ih > inst.sw / inst.sh * 0.95) toast('Screen scroll moves through tall images. Upload a long screenshot to see it travel.', 4200); }
  if (M.lens === 'depth') Object.assign(state.lens, { mode: 'depth', auto: false });
  if (M.lens === 'tilt') state.lens.mode = 'tilt';
  if (M.when && !M.when(state.device.type)) { toast('This move needs a laptop or a foldable.'); return; }
  if (id === 'open' && playT > 0) seek(0);
  // an entrance or exit already on the timeline stays and re-wraps the new moves
  const P = wrapId('in') || wrapId('out') ? restPose() : poseNow();
  state.tl.tracks = {}; state.shots = composeShots({ moves: buildShots(M.make(P, state.device.type), P) });
  fitDuration(); selShot = null; selTime = null; playT = 0; applyTimeline(0); syncControls(); commit(); renderTimeline(); setPlaying(true);
}

/* Entrances and exits wrap the main moves. An entrance lands on the pose where the moves begin;
   an exit leaves from the pose where they end. Off-frame distances follow the camera, so the
   device clears the frame at any zoom, pan, orbit or tilt. */
function offFrame(P, axis) {
  const z = Math.max(P['camera.zoom'] || 1, 0.2), x = axis === 'x';
  const half = DIST_K / z * (x ? aspectNow : 1) * (1 + Math.abs((x ? P['camera.panX'] : P['camera.panY']) || 0));
  const lean = Math.max(Math.cos(((x ? P['camera.yaw'] : P['camera.pitch']) || 0) * deg), 0.4);
  return (half + 1.45 * (P['device.scale'] || 1)) / lean;
}
const hinged = (t) => !!(DEVICES[t] && (DEVICES[t].lidded || DEVICES[t].fold));
const shut = (t) => (DEVICES[t] && DEVICES[t].fold ? { 'device.fold': 0 } : { 'device.lid': 0 });
const ENTERS = {
  rise: { label: 'Rise up', glyph: 'M12 19V7M8 11l4-4 4 4', dur: 1.4, ease: 'out', make: (P) => ({ 'device.posY': P['device.posY'] - offFrame(P, 'y'), 'device.rotX': P['device.rotX'] + 30 }) },
  drop: { label: 'Drop in', glyph: 'M12 5v12M8 13l4 4 4-4', dur: 1.4, ease: 'out', make: (P) => ({ 'device.posY': P['device.posY'] + offFrame(P, 'y'), 'device.rotX': P['device.rotX'] - 26 }) },
  left: { label: 'Slide from left', glyph: 'M5 12h12M13 8l4 4-4 4', dur: 1.5, ease: 'out', make: (P) => ({ 'device.posX': P['device.posX'] - offFrame(P, 'x'), 'device.rotY': P['device.rotY'] - 40 }) },
  right: { label: 'Slide from right', glyph: 'M19 12H7M11 8l-4 4 4 4', dur: 1.5, ease: 'out', make: (P) => ({ 'device.posX': P['device.posX'] + offFrame(P, 'x'), 'device.rotY': P['device.rotY'] + 40 }) },
  spin: { label: 'Spin in', glyph: 'M20 12a8 8 0 1 1-3-6.2M17 3v3h3', dur: 1.8, ease: 'out', make: (P) => ({ 'device.rotY': P['device.rotY'] - 200, 'device.scale': P['device.scale'] * 0.04 }) },
  pop: { label: 'Pop in', glyph: 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M12 3v3M12 18v3M3 12h3M18 12h3', dur: 0.9, ease: 'back', make: (P) => ({ 'device.scale': P['device.scale'] * 0.04, 'device.rotY': P['device.rotY'] - 20 }) },
  flip: { label: 'Flip up', glyph: 'M4 18h16M7 18l5-12 5 12', dur: 1.6, ease: 'out', make: (P) => ({ 'device.rotX': P['device.rotX'] - 88, 'device.posY': P['device.posY'] - 0.3 }) },
  dolly: { label: 'Dolly in', glyph: 'M9 9 5 5M15 9l4-4M9 15l-4 4M15 15l4 4', dur: 2.2, ease: 'smooth', make: (P) => ({ 'camera.zoom': P['camera.zoom'] * 0.42, 'camera.yaw': P['camera.yaw'] - 32, 'camera.pitch': P['camera.pitch'] + 12 }) },
  open: { label: 'Open up', glyph: 'M4 18h16M7 18l9-12', dur: 1.8, ease: 'inout', when: hinged, make: (P, t) => shut(t) }
};
const EXITS = {
  sink: { label: 'Sink down', glyph: 'M12 5v12M8 13l4 4 4-4', dur: 1.3, ease: 'in', make: (P) => ({ 'device.posY': P['device.posY'] - offFrame(P, 'y'), 'device.rotX': P['device.rotX'] - 24 }) },
  lift: { label: 'Lift away', glyph: 'M12 19V7M8 11l4-4 4 4', dur: 1.3, ease: 'in', make: (P) => ({ 'device.posY': P['device.posY'] + offFrame(P, 'y'), 'device.rotX': P['device.rotX'] + 26 }) },
  left: { label: 'Slide out left', glyph: 'M19 12H7M11 8l-4 4 4 4', dur: 1.4, ease: 'in', make: (P) => ({ 'device.posX': P['device.posX'] - offFrame(P, 'x'), 'device.rotY': P['device.rotY'] + 40 }) },
  right: { label: 'Slide out right', glyph: 'M5 12h12M13 8l4 4-4 4', dur: 1.4, ease: 'in', make: (P) => ({ 'device.posX': P['device.posX'] + offFrame(P, 'x'), 'device.rotY': P['device.rotY'] - 40 }) },
  spin: { label: 'Spin away', glyph: 'M4 12a8 8 0 1 0 3-6.2M7 3v3H4', dur: 1.6, ease: 'in', make: (P) => ({ 'device.rotY': P['device.rotY'] + 200, 'device.scale': P['device.scale'] * 0.04 }) },
  shrink: { label: 'Shrink away', glyph: 'M9 9 5 5M15 9l4-4M9 15l-4 4M15 15l4 4M9 9h6v6H9z', dur: 0.8, ease: 'in', make: (P) => ({ 'device.scale': P['device.scale'] * 0.04, 'device.rotY': P['device.rotY'] + 20 }) },
  flip: { label: 'Flip down', glyph: 'M4 6h16M7 6l5 12 5-12', dur: 1.4, ease: 'in', make: (P) => ({ 'device.rotX': P['device.rotX'] - 88, 'device.posY': P['device.posY'] - 0.3 }) },
  dolly: { label: 'Dolly out', glyph: 'M5 5l4 4M19 5l-4 4M5 19l4-4M19 19l-4-4', dur: 2.2, ease: 'smooth', make: (P) => ({ 'camera.zoom': P['camera.zoom'] * 0.42, 'camera.yaw': P['camera.yaw'] + 32, 'camera.pitch': P['camera.pitch'] + 12 }) },
  close: { label: 'Close', glyph: 'M4 18h16M7 18l9-5', dur: 1.6, ease: 'inout', when: hinged, make: (P, t) => shut(t) }
};
const WRAPS = { in: ENTERS, out: EXITS };
function wrapId(role) { const w = state.shots.find((x) => x.role === role); return w ? w.preset : null; }
// the pose the main moves start from, ignoring any entrance in front of them
function restPose(L = shotsSorted()) {
  const mv = L.filter((x) => !x.role), w = L.filter((x) => x.role === 'in'), o = L.filter((x) => x.role === 'out');
  if (mv.length) return clone(shotStart(mv[0]));
  if (w.length) return clone(w[w.length - 1].b);
  if (o.length) return clone(o[0].a);
  return poseNow();
}
function wrapShot(role, id, base) {
  const W = WRAPS[role][id], off = W.make(base, state.device.type);
  const near = Object.assign({}, base), far = Object.assign({}, base, off);
  return { id: 's' + Date.now().toString(36) + role, name: (role === 'in' ? 'In: ' : 'Out: ') + W.label, t0: 0, dur: W.dur,
    a: role === 'in' ? far : near, b: role === 'in' ? near : far, link: role === 'out', ease: W.ease, role, preset: id };
}
// rebuild the timeline as entrance, moves, exit; moves keep their own spacing
function composeShots({ enter = wrapId('in'), exit = wrapId('out'), moves = null } = {}) {
  const L = shotsSorted(), rest = restPose(L);
  let mv = (moves || L.filter((x) => !x.role)).slice().sort((a, b) => a.t0 - b.t0);
  const ok = (role, id) => id && WRAPS[role][id] && (!WRAPS[role][id].when || WRAPS[role][id].when(state.device.type));
  const hasIn = ok('in', enter), hasOut = ok('out', exit);
  // with nothing between them, hold the pose for a beat so the entrance lands and the exit has a start
  if (!mv.length && (hasIn || hasOut)) mv = [{ id: 's' + Date.now().toString(36) + 'h', name: 'Hold', t0: 0, dur: 1.5, a: clone(rest), b: clone(rest), link: false, hold: true }];
  const out = []; let t = 0;
  if (hasIn) { const w = wrapShot('in', enter, clone(shotStart(mv[0]))); out.push(w); t = w.dur; }
  if (mv.length) {
    const shift = t - mv[0].t0;
    mv.forEach((x) => { x.t0 = +(x.t0 + shift).toFixed(3); });
    mv[0].link = !!hasIn;
    out.push(...mv); t = Math.max(...mv.map((x) => x.t0 + x.dur));
  }
  if (hasOut) {
    const last = mv.reduce((a, x) => (x.t0 + x.dur >= a.t0 + a.dur ? x : a), mv[0]);
    const w = wrapShot('out', exit, clone(last.b)); w.t0 = +t.toFixed(3); out.push(w);
  }
  // a lone hold with no entrance or exit left is dropped
  return out.length === 1 && out[0].hold ? [] : out.filter((x) => !(x.hold && !hasIn && !hasOut));
}
function applyWrap(role, id) {
  state.shots = composeShots(role === 'in' ? { enter: id } : { exit: id });
  const used = Object.keys(state.tl.tracks).filter((p) => state.shots.some((x) => x.role && x.a[p] !== x.b[p]));
  fitDuration(); selShot = null; selTime = null; playT = 0; applyTimeline(0); syncControls(); commit(); renderTimeline(); setPlaying(!!state.shots.length);
  if (used.length) toast(`Keyframes on ${used.map((p) => LABELS[p] || p).join(', ')} override this ${role === 'in' ? 'entrance' : 'exit'}. Clear them to see it.`, 4800);
}

/* Hovering a preset plays it on the stage without touching the project; leaving restores it */
let preview = null;
const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function startPreview(makeShots) {
  if (calmMotion() || exporting) return;
  if (!preview) preview = { snap: JSON.stringify(state), playT };
  else state = JSON.parse(preview.snap);
  const shots = makeShots(); if (!shots.length) { endPreview(); return; }
  state.tl.tracks = {}; state.shots = shots;
  preview.dur = Math.max(0.3, ...shots.map((x) => x.t0 + x.dur)); preview.t0 = performance.now();
}
function endPreview() {
  if (!preview) return;
  const p = preview; preview = null;
  state = JSON.parse(p.snap); playT = p.playT;
  applyTimeline(playT); applyState(); updateHead();
}
function previewShots(kind, id) {
  if (kind === 'move') { const M = MOTIONS[id], P = restPose(); return buildShots(M.make(P, state.device.type), P); }
  const rest = restPose(), L = shotsSorted(), mv = L.filter((x) => !x.role);
  if (kind === 'in') { const w = wrapShot('in', id, mv.length ? clone(shotStart(mv[0])) : rest); return [w, { id: 'ph', t0: w.dur, dur: 0.5, a: w.b, b: w.b, link: false }]; }
  const last = mv.length ? mv.reduce((a, x) => (x.t0 + x.dur >= a.t0 + a.dur ? x : a), mv[0]) : null;
  const w = wrapShot('out', id, clone(last ? last.b : rest)); w.link = false; w.t0 = 0.4;
  return [{ id: 'ph', t0: 0, dur: 0.4, a: w.a, b: w.a, link: false }, w];
}

function fileToDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
async function makeImageMedia(src, name, srgb, svg) {
  const img = new Image(); img.decoding = 'async'; img.src = src; await img.decode();
  let w = img.naturalWidth || 1600, h = img.naturalHeight || 1600, source = img, note = '';
  const target = svg ? Math.max(3000, Math.max(w, h)) : Math.max(w, h);
  const s = Math.min(MAX_TEX, target) / Math.max(w, h);
  if (svg || s < 1) {
    const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); source = c;
    if (s < 1) note = `Downscaled from ${w} × ${h} to fit this GPU's ${MAX_TEX} px texture limit.`;
    w = c.width; h = c.height;
  }
  const id = 'm' + (++mediaSeq), m = { id, kind: 'image', name, w, h, src, tex: makeTex(source, srgb), note };
  mediaStore.set(id, m); return m;
}
async function makeVideoMedia(src, name) {
  const v = document.createElement('video'); v.src = src; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
  await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('video')); });
  try { await v.play(); } catch (e) { /* autoplay may need a gesture */ }
  const t = new T.VideoTexture(v); t.encoding = T.sRGBEncoding; t.anisotropy = MAX_ANISO; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
  const id = 'm' + (++mediaSeq), m = { id, kind: 'video', name, w: v.videoWidth, h: v.videoHeight, src, el: v, tex: t };
  mediaStore.set(id, m); return m;
}
async function loadFile(file, target = 'screen') {
  if (!file) return;
  const isVid = file.type.startsWith('video/'), isImg = file.type.startsWith('image/');
  if (!isVid && !isImg) { toast('Use an image (PNG, JPEG, WebP, GIF, SVG) or a video (MP4, WebM, MOV).'); return; }
  if (target === 'bg' && isVid) { toast('The background accepts images only.'); return; }
  const url = URL.createObjectURL(file); let m;
  try { m = isVid ? await makeVideoMedia(url, file.name) : await makeImageMedia(url, file.name, target !== 'bg', file.type === 'image/svg+xml'); }
  catch (e) { toast(`${file.name} could not be read. Try PNG, JPEG, WebP, MP4 or WebM.`); return; }
  if (isImg) { m.file = file; fileToDataURL(file).then((d) => { m.dataURL = d; scheduleAutosave(); }).catch(() => {}); }
  state.media[target] = m.id; if (target === 'bg') { state.bg.mode = 'image'; state.bg.gallery = 'upload'; }
  applyState(); syncControls(); commit();
  toast(m.note || `${m.name} placed at ${m.w} × ${m.h} px.`, m.note ? 5000 : 2600);
}
$('#fileMedia').addEventListener('change', (e) => { loadFile(e.target.files[0], 'screen'); e.target.value = ''; });
$('#fileBg').addEventListener('change', (e) => { loadFile(e.target.files[0], 'bg'); e.target.value = ''; });
stage.addEventListener('dragover', (e) => { e.preventDefault(); stage.classList.add('dropping'); });
stage.addEventListener('dragleave', (e) => { if (!stage.contains(e.relatedTarget)) stage.classList.remove('dropping'); });
stage.addEventListener('drop', (e) => { e.preventDefault(); stage.classList.remove('dropping'); const f = e.dataTransfer.files[0], r = canvas.getBoundingClientRect(); let on = 'screen';
  // a file dropped on the second device goes on its screen
  if (pairInst) { afRay.setFromCamera(afN.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); const h = afRay.intersectObject(deviceRoot, true)[0]; for (let o = h && h.object; o; o = o.parent) if (o === pairRig) on = 'screen2'; }
  loadFile(f, on); });
window.addEventListener('paste', (e) => {
  if (e.target.matches && e.target.matches('input, textarea')) return;
  const it = [...(e.clipboardData ? e.clipboardData.items : [])].find((i) => i.kind === 'file');
  if (it) { e.preventDefault(); loadFile(it.getAsFile(), 'screen'); return; }
  if (pasteSelection()) e.preventDefault();
});

function setRenderSize(w, h) { renderer.setPixelRatio(1); renderer.setSize(w, h, false); sizeTargets(w, h); aspectNow = w / h; updateCamera(); }
function restoreRenderSize() { exporting = false; setSamples(4); layout(); }
function setSamples(n) { if (isGL2 && RT.scene.samples !== n) { RT.scene.dispose(); RT.scene.samples = n; } }
// inside a Claude artifact the host hands files to the viewer; everywhere else a plain link does it
let hostDl = null;
function hostDownloads() { if (!hostDl) hostDl = (window.claude && window.claude.use ? window.claude.use('downloads') : Promise.resolve(null)).catch(() => null); return hostDl; }
async function download(blob, name) {
  const dl = await hostDownloads();
  if (dl) { try { await dl.save({ filename: name, data: blob }); toast('Saved ' + name); } catch (e) { toast(e && e.code === 'declined' ? 'Save cancelled' : 'Could not save ' + name); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
function fileBase() { return ($('#projName').value.trim() || 'mockup').replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').toLowerCase(); }
async function runExport() { if (exporting) return; if (state.out.kind === 'video') await exportVideo(); else await exportImage(); }
// see-through exports hold the device and its soft shadow; a marble table would come along as a disc
function cutOut() { state.bg.mode = 'transparent'; state.surface.type = 'none'; }
async function exportImage() {
  const o = state.out, { w, h } = outputSize(), type = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' }[o.format];
  exporting = true; cancelExport = false; busy(true, `Rendering ${w} × ${h} px`, 0.1); await sleep(30);
  const saved = JSON.stringify([state.bg, state.surface]);
  if (o.transparent && o.format !== 'jpeg') cutOut();
  else if (o.format === 'jpeg' && state.bg.mode === 'transparent') { state.bg.mode = 'solid'; state.bg.c1 = '#ffffff'; }
  try {
    if (w * h > 9e6 && SM.max) setSamples(0);   // the averaging does this job, and very large pictures need the memory
    setRenderSize(w, h); applyState();
    if (SM.max) { for (let k = 0; k < SM.max; k++) { if (cancelExport) { toast('Export cancelled.'); return; } addDrawing(k, SM.max); busy(true, null, 0.1 + 0.8 * (k + 1) / SM.max); await sleep(0); } showDrawings(1, 1); } else renderFrame();
    const blob = await new Promise((r) => canvas.toBlob(r, type, o.quality));
    if (!blob) throw new Error('blob');
    if (o.format === 'webp' && blob.type !== 'image/webp') toast('This browser cannot encode WebP, so the file was saved as PNG.', 4200);
    const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png';
    download(blob, `${fileBase()}-${w}x${h}.${ext}`);
    toast(`Exported ${w} × ${h} ${ext.toUpperCase()}.`);
  } catch (e) { toast('Export failed. Try a smaller size.'); }
  finally { [state.bg, state.surface] = JSON.parse(saved); busy(false); restoreRenderSize(); applyState(); }
}
/* Video, one exact frame at a time. A frame is drawn, handed to the browser's own encoder with its time stamped on it,
   and only then is the next one drawn: a slow computer takes longer, but the film always runs at the right speed. The
   encoded frames are packed into an MP4 (H.264) or WebM (VP9) file below, on this computer. */
const VCODECS = { mp4: ['avc1.640034', 'avc1.640033', 'avc1.64002a', 'avc1.4d0033', 'avc1.42e033'], webm: ['vp09.00.51.08', 'vp09.00.41.08', 'vp8'] };
async function videoConfig(kind, w, h, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for (const codec of VCODECS[kind]) {
    const c = { codec, width: w, height: h, bitrate, framerate: fps, latencyMode: 'quality' }; if (kind === 'mp4') c.avc = { format: 'avc' };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (e) { /* not a codec this browser knows */ }
  }
  return null;
}
let mp4OK = null;
const checkMp4 = () => videoConfig('mp4', 1280, 720, 30, 4e6).then((c) => { mp4OK = !!c; if (!mp4OK && state.out.vformat === 'mp4') state.out.vformat = 'webm'; refreshInfo(); });

// bytes are kept as a list of pieces and joined only by the Blob, so a long film is never copied around in memory
const piece = (x) => (x.parts ? x : { parts: [x], len: x.length });
const pack = (...k) => { const q = k.flat().map(piece); return { parts: q.flatMap((p) => p.parts), len: q.reduce((n, p) => n + p.len, 0) }; };
const beBytes = (v, n) => { const o = new Uint8Array(n); for (let i = n - 1; i >= 0; i--) { o[i] = v % 256; v = Math.floor(v / 256); } return o; };
const ascii = (t) => Uint8Array.from(t, (c) => c.charCodeAt(0));
// ISO colour numbers for what the encoder says it did
const VCOL = { bt709: 1, smpte170m: 6, bt470bg: 5, 'iec61966-2-1': 13, rgb: 0, bt2020: 9, 'bt2020-ncl': 9 };
const colourOf = (c) => (c && c.matrix ? { p: VCOL[c.primaries] ?? 1, t: VCOL[c.transfer] ?? 1, m: VCOL[c.matrix] ?? 1, full: !!c.fullRange } : { p: 1, t: 1, m: 1, full: false });

// a see-through film carries a second picture with every frame, the mask, the way browsers expect it in WebM
function webmFile({ w, h, fps, codec, chunks, mask, col }) {
  const E = (id, ...k) => { const body = pack(...k), n = Math.ceil(Math.log2(id + 1) / 8), size = beBytes(body.len, 8); size[0] = 1; return pack(beBytes(id, n), size, body); };
  const U = (id, v) => E(id, beBytes(v, Math.max(1, Math.ceil(Math.log2(v + 1) / 8)))), F = (id, v) => { const d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, v); return E(id, new Uint8Array(d.buffer)); };
  const ms = (c) => Math.round(c.t / 1000), groups = []; chunks.forEach((c) => { if (c.key || !groups.length) groups.push([]); groups[groups.length - 1].push(c); });
  const info = E(0x1549A966, U(0x2AD7B1, 1000000), F(0x4489, chunks.length * 1000 / fps), E(0x4D80, ascii('Diora')), E(0x5741, ascii('Diora')));
  const tracks = E(0x1654AE6B, E(0xAE, U(0xD7, 1), U(0x73C5, 1), U(0x83, 1), U(0x9C, 0), U(0x23E383, Math.round(1e9 / fps)), E(0x86, ascii(codec === 'vp8' ? 'V_VP8' : 'V_VP9')),
    ...(mask ? [U(0x55EE, 1)] : []), E(0xE0, U(0xB0, w), U(0xBA, h), ...(mask ? [U(0x53C0, 1)] : []), E(0x55B0, U(0x55B1, col.m), U(0x55B9, col.full ? 2 : 1), U(0x55BA, col.t), U(0x55BB, col.p)))));
  let at = info.len + tracks.len, no = 0; const cues = [], clusters = groups.map((g) => {
    const t0 = ms(g[0]), k = E(0x1F43B675, U(0xE7, t0), ...g.map((c, i) => {
      const dt = ms(c) - t0, m = mask && mask[no++]; if (!m) return E(0xA3, Uint8Array.of(0x81, dt >> 8 & 255, dt & 255, c.key ? 0x80 : 0), c.d);
      return E(0xA0, E(0xA1, Uint8Array.of(0x81, dt >> 8 & 255, dt & 255, 0), c.d), ...(c.key ? [] : [E(0xFB, Uint8Array.of((ms(g[i - 1]) - ms(c)) & 255))]), E(0x75A1, E(0xA6, U(0xEE, 1), E(0xA5, m.d))));
    }));
    cues.push(E(0xBB, U(0xB3, t0), E(0xB7, U(0xF7, 1), U(0xF1, at)))); at += k.len; return k;
  });
  const head = E(0x1A45DFA3, U(0x4286, 1), U(0x42F7, 1), U(0x42F2, 4), U(0x42F3, 8), E(0x4282, ascii('webm')), U(0x4287, 4), U(0x4285, 2));
  return new Blob(pack(head, E(0x18538067, info, tracks, ...clusters, E(0x1C53BB6B, ...cues))).parts, { type: 'video/webm' });
}
function mp4File({ w, h, fps, chunks, desc, col }) {
  const box = (t, ...k) => { const b = pack(...k); return pack(beBytes(b.len + 8, 4), ascii(t), b); }, full = (t, v, f, ...k) => box(t, beBytes(v, 1), beBytes(f, 3), ...k), n4 = (v) => beBytes(v, 4), n2 = (v) => beBytes(v, 2), zero = (n) => new Uint8Array(n);
  const N = chunks.length, scale = fps * 1000, step = 1000, dur = N * step, total = Math.round(N * 1000 / fps), unit = [n4(65536), n4(0), n4(0), n4(0), n4(65536), n4(0), n4(0), n4(0), n4(0x40000000)];
  // encoders may hand frames over in decoding order; the difference to showing order goes into its own table
  const pts = chunks.map((c) => Math.round(c.t * scale / 1e6)), late = Math.max(0, ...pts.map((p, i) => i * step - p)), offs = pts.map((p, i) => p - i * step + late), moved = offs.some((o) => o !== 0);
  const keys = chunks.map((c, i) => (c.key ? i + 1 : 0)).filter(Boolean);
  const entry = box('avc1', zero(6), n2(1), zero(16), n2(w), n2(h), n4(0x480000), n4(0x480000), n4(0), n2(1), zero(32), n2(24), n2(0xFFFF), box('avcC', desc), box('colr', ascii('nclx'), n2(col.p), n2(col.t), n2(col.m), Uint8Array.of(col.full ? 128 : 0)));
  const moov = (offset) => box('moov',
    full('mvhd', 0, 0, n4(0), n4(0), n4(1000), n4(total), n4(65536), n2(256), zero(10), ...unit, zero(24), n4(2)),
    box('trak', full('tkhd', 0, 3, n4(0), n4(0), n4(1), n4(0), n4(total), zero(8), n2(0), n2(0), n2(0), n2(0), ...unit, n4(w * 65536), n4(h * 65536)),
      box('edts', full('elst', 0, 0, n4(1), n4(total), n4(late), n2(1), n2(0))),
      box('mdia', full('mdhd', 0, 0, n4(0), n4(0), n4(scale), n4(dur), n2(0x55C4), n2(0)), full('hdlr', 0, 0, n4(0), ascii('vide'), zero(12), ascii('Diora\0')),
        box('minf', full('vmhd', 0, 1, zero(8)), box('dinf', full('dref', 0, 0, n4(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, n4(1), entry), full('stts', 0, 0, n4(1), n4(N), n4(step)), full('stss', 0, 0, n4(keys.length), ...keys.map(n4)), ...(moved ? [full('ctts', 0, 0, n4(N), ...offs.flatMap((o) => [n4(1), n4(o)]))] : []),
            full('stsc', 0, 0, n4(1), n4(1), n4(N), n4(1)), full('stsz', 0, 0, n4(0), n4(N), ...chunks.map((c) => n4(c.d.length))), full('stco', 0, 0, n4(1), n4(offset)))))));
  const ftyp = box('ftyp', ascii('isom'), n4(512), ascii('isomiso2avc1mp41')), body = pack(...chunks.map((c) => c.d)), at = ftyp.len + moov(0).len + 8;
  return new Blob(pack(ftyp, moov(at), box('mdat', body)).parts, { type: 'video/mp4' });
}
async function encodeFrames(kind, cfg, frames, draw, clear) {
  const chunks = [], mask = [], fps = cfg.framerate; let desc = null, cs = null, fail = null;
  const make = (to, c0) => { const e = new VideoEncoder({ error: (x) => { fail = x; }, output: (c, meta) => {
    const d = new Uint8Array(c.byteLength); c.copyTo(d); to.push({ t: c.timestamp, key: c.type === 'key', d }); const k = meta && meta.decoderConfig; if (!k || to === mask) return;
    if (k.description && !desc) desc = ArrayBuffer.isView(k.description) ? new Uint8Array(k.description.buffer.slice(k.description.byteOffset, k.description.byteOffset + k.description.byteLength)) : new Uint8Array(k.description.slice(0)); cs = k.colorSpace || cs;
  } }); e.configure(c0); return e; };
  const encs = [make(chunks, cfg)]; if (clear) encs.push(make(mask, { ...cfg, bitrate: Math.round(cfg.bitrate / 2) }));
  for (let i = 0; i < frames && !cancelExport && !fail; i++) {
    await draw(i);
    encs.forEach((e, k) => { if (clear) showDrawings(1, 1, 0, k + 1); const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps), alpha: 'discard' }); e.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); });
    busy(true, null, (i + 1) / frames); do await sleep(0); while (encs.some((e) => e.encodeQueueSize > 3) && !fail && !cancelExport);
  }
  if (cancelExport && !fail) { encs.forEach((e) => e.close()); return null; }
  if (!fail) await Promise.all(encs.map((e) => e.flush())); if (fail) throw fail; encs.forEach((e) => e.close());
  const o = { w: cfg.width, h: cfg.height, fps, codec: cfg.codec, chunks, mask: clear ? mask : null, desc, col: colourOf(cs) }; return kind === 'mp4' ? mp4File(o) : webmFile(o);
}
// a video on the device's screen is stepped to the frame's own time, so it stays in step with the camera
async function seekMedia(t) {
  for (const m of clips()) await seekClip(m, t);
}
async function seekClip(m, t) {
  const v = m.el, q = v.duration ? t % v.duration : t; if (Math.abs(v.currentTime - q) < 1e-3) return;
  await new Promise((r) => { const k = setTimeout(r, 900); v.addEventListener('seeked', () => { clearTimeout(k); r(); }, { once: true }); v.currentTime = q; }); m.tex.needsUpdate = true;
}
async function exportVideo() {
  const o = state.out, size = outputSize(), fps = o.fps, D = state.tl.duration, frames = Math.max(1, Math.round(D * fps)), moments = SM.max ? { off: 1, low: 3, med: 6, high: 10 }[o.mblur] || 1 : 1;
  const clear = o.transparent && o.vformat === 'webm'; let kind = clear ? 'webm' : o.vformat, w = size.w, h = size.h, cfg = null;
  if (!clear || SM.max) {
    const even = (v) => Math.max(16, v - v % 2); cfg = await videoConfig(kind, even(w), even(h), fps, videoBitrate(w, h));
    if (!cfg && kind === 'mp4') { kind = 'webm'; cfg = await videoConfig(kind, even(w), even(h), fps, videoBitrate(w, h)); if (cfg) toast('This browser cannot make an MP4 at this size, so it is saving a WebM.', 4200); }
    if (cfg) { w = cfg.width; h = cfg.height; }
  }
  const drawings = cfg && SM.max ? Math.max(moments, { low: 1, med: 3, high: 5, ultra: 8 }[o.vq] || 1) : moments, averaged = drawings > 1 || (clear && !!cfg);
  // without the frame encoder (older browsers) the canvas is recorded as it plays, one drawing a frame to keep up
  const mime = cfg || !window.MediaRecorder || !canvas.captureStream ? null : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  if (!cfg && !mime) { toast('This browser cannot make video files. Try Chrome, Edge or Firefox.', 4200); return; }
  if (!hasKeys() && !state.shots.length && state.bg.mode !== 'motion' && !(state.surface.type === 'desk' && state.surface.time === 'night')) toast('Nothing is animated yet, so the video holds one pose. Pick something from Motion.', 4200);
  exporting = true; cancelExport = false; setPlaying(false); busy(true, `Making ${w} × ${h} at ${fps} fps`, 0);
  const saved = JSON.stringify(state), savedT = playT, playingClips = clips().map((m) => m.el);
  const paintFrame = (i) => {
    seed = (i * 0.618) % 1 * 100;
    for (let j = 0; j < drawings; j++) {
      if (!j || moments > 1) { playT = (i + (moments > 1 ? 0.5 * j / drawings : 0)) / fps; applyTimeline(playT); applyState(); }
      if (averaged) addDrawing(j, drawings, moments === 1); else renderFrame();
    }
    if (averaged && !(clear && cfg)) showDrawings(1, 1, 0);
  };
  try {
    if (clear) cutOut();
    setRenderSize(w, h);
    if (cfg) {
      playingClips.forEach((v) => v.pause());
      const file = await encodeFrames(kind, cfg, frames, async (i) => { await seekMedia(i / fps); paintFrame(i); }, clear);
      if (file) { download(file, `${fileBase()}-${w}x${h}-${fps}fps.${kind}`); toast(`Exported ${w} × ${h} ${kind === 'mp4' ? 'MP4' : 'WebM'}.`); } else toast('Export cancelled.');
    } else {
      const stream = canvas.captureStream(0), track0 = stream.getVideoTracks()[0], rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: videoBitrate(w, h) });
      const chunks = []; rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); }; const done = new Promise((r) => { rec.onstop = r; });
      playingClips.forEach((v) => { v.currentTime = 0; v.play().catch(() => {}); });
      rec.start(); const t0 = performance.now(); let slow = false;
      for (let i = 0; i < frames && !cancelExport; i++) {
        paintFrame(i); if (track0.requestFrame) track0.requestFrame(); busy(true, null, (i + 1) / frames);
        const wait = t0 + (i + 1) * 1000 / fps - performance.now(); if (wait < -250) slow = true; await sleep(Math.max(0, wait));
      }
      rec.stop(); await done;
      if (!cancelExport) { download(new Blob(chunks, { type: 'video/webm' }), `${fileBase()}-${w}x${h}-${fps}fps.webm`); toast(slow ? 'Exported. Drawing ran slower than real time, so playback may stutter. Try a smaller size, 30 fps or less motion blur.' : `Exported ${w} × ${h} WebM.`, slow ? 6000 : 2600); } else toast('Export cancelled.');
    }
  } catch (e) { toast('Video export failed. Try a smaller size or 30 fps.'); }
  finally { playingClips.forEach((v) => v.play().catch(() => {})); state = JSON.parse(saved); playT = savedT; busy(false); restoreRenderSize(); applyState(); syncControls(); updateHead(); }
}
$('#busyCancel').addEventListener('click', () => { cancelExport = true; });

/* Small pictures for menus. They are drawn off screen, so the preview stays as it is, and one at a time, so the page
   stays responsive. Picking something while they are still being made stops the rest and goes straight ahead. */
let thumbing = false, thumbStop = false; const afterThumbs = [];
function whenFree(fn) { if (!thumbing) { fn(); return; } thumbStop = true; afterThumbs.push(fn); }
async function renderThumbs(jobs, w = 360, h = 225, each) {
  if (exporting || thumbing) return null;
  thumbing = true; thumbStop = false; exporting = true;
  const saved = JSON.stringify(state), savedT = playT, savedAspect = aspectNow, out = {}, tw = RT.scene.width, th = RT.scene.height;
  const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false }), px = new Uint8Array(w * h * 4), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), im = x.createImageData(w, h);
  try {
    for (const [key, make] of jobs) {
      if (thumbStop) break;
      state = make(JSON.parse(saved)); sizeTargets(w, h); aspectNow = w / h; applyState(); renderFrame(rt);
      renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      x.putImageData(im, 0, 0); out[key] = cv.toDataURL('image/jpeg', 0.88); if (each) each(key, out[key]);
      state = JSON.parse(saved); await sleep(0);
    }
  } finally {
    rt.dispose(); renderer.setRenderTarget(null); state = JSON.parse(saved); playT = savedT; aspectNow = savedAspect; sizeTargets(tw, th); exporting = false; thumbing = false;
    applyState(); syncControls(); while (afterThumbs.length) afterThumbs.shift()();
  }
  return out;
}

const AUTOSAVE = 'diora.autosave.v1';
let autosaveTimer = 0, autosaveWarned = false;
function scheduleAutosave() { clearTimeout(autosaveTimer); autosaveTimer = setTimeout(autosave, 700); }
function mediaPayload(k) {
  const m = curMedia(k); if (!m || m.kind !== 'image' || !m.dataURL) return null;
  return { name: m.name, data: m.dataURL };
}
function autosave() {
  if (preview) { scheduleAutosave(); return; }   // never save a hover preview
  const base = { app: 'diora', version: 2, name: $('#projName').value, state };
  const withMedia = Object.assign({}, base, { media: { screen: mediaPayload('screen'), screen2: mediaPayload('screen2'), bg: mediaPayload('bg'), photo: mediaPayload('photo') } });
  if (store.set(AUTOSAVE, JSON.stringify(withMedia))) return;
  store.set(AUTOSAVE, JSON.stringify(Object.assign({}, base, { media: {} })));
  if (!autosaveWarned) { autosaveWarned = true; toast('Your media is too large to keep in the browser. Use Save project to keep it.', 4500); }
}
async function loadProject(obj, fromAutosave) {
  if (!obj || !['diora', 'vitrine', 'plinth'].includes(obj.app) || !obj.state) { toast('That file is not a Diora project.'); return false; }
  const s = deepMerge(clone(DEFAULTS), migrate(obj.state)); s.media = { screen: null, screen2: null, bg: null, photo: null };
  // blur is never on when Diora opens; it comes back with the switch under Effects
  if (fromAutosave && s.lens.mode !== 'none') { s.lens.last = s.lens.mode; s.lens.mode = 'none'; }
  const lost = [];
  for (const k of ['screen', 'screen2', 'bg', 'photo']) {
    const mp = obj.media && obj.media[k];
    if (mp && mp.data) {
      try { const m = await makeImageMedia(mp.data, mp.name || 'image', k !== 'bg', /svg/.test(mp.data.slice(0, 40))); m.dataURL = mp.data; s.media[k] = m.id; } catch (e) { lost.push({ bg: 'background', photo: 'hand photo', screen2: 'second screen' }[k] || 'screen'); }
    }
  }
  state = s; if (obj.name) $('#projName').value = obj.name;
  playT = 0; selTime = null; layout(); applyState(); syncControls();
  // a manual focus left far from the device (after a zoom, a Focus pull or a new device) opens blurred;
  // hand focus back to the device so a project never opens soft by accident
  const L = state.lens;
  if (L.mode === 'depth' && !L.auto) {
    const d = viewDepth(center);
    if (Math.abs(L.focus - d) > d * 0.12) { L.auto = true; applyState(); syncControls(); toast('Depth of field was focused away from the device, so focus now follows the device. Turn off Focus by itself under Effects to set it by hand.', 5200); }
  }
  if (!fromAutosave) commit();
  // a failed picture is the message that matters, so callers skip their own success note
  if (lost.length) { toast(`The ${lost.join(' and ')} image could not be loaded, so the sample is shown instead.`, 4500); return 'partial'; }
  return true;
}
async function saveProject() {
  endPreview();
  const out = { app: 'diora', version: 2, name: $('#projName').value, state: clone(state), media: {} };
  let skipped = false;
  for (const k of ['screen', 'screen2', 'bg', 'photo']) {
    const m = curMedia(k); if (!m) continue;
    if (m.kind === 'image') { if (!m.dataURL && m.file) m.dataURL = await fileToDataURL(m.file); out.media[k] = { name: m.name, data: m.dataURL || null }; }
    else { skipped = true; out.state.media[k] = null; }
  }
  download(new Blob([JSON.stringify(out)], { type: 'application/json' }), `${fileBase()}.diora.json`);
  toast(skipped ? 'Project saved. Videos are not stored in project files, so re-add the video after opening.' : 'Project saved.', skipped ? 5000 : 2400);
}
$('#fileProject').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const ok = await loadProject(JSON.parse(await f.text())); if (ok === true) toast(`Opened ${f.name}.`); } catch (err) { toast('That file could not be opened. Pick a .diora.json or .vitrine.json project.'); }
});
// bring projects from the first version forward
function migrate(st) {
  st = clone(st);
  if (st.lens && 'on' in st.lens) { st.lens.mode = st.lens.on ? 'depth' : (st.lens.mode || 'none'); delete st.lens.on; }
  if (st.tl && Array.isArray(st.tl.keys)) {
    const tracks = {};
    st.tl.keys.slice().sort((a, b) => a.t - b.t).forEach((k) => Object.entries(k.v || {}).forEach(([p, v]) => { (tracks[p] = tracks[p] || []).push({ t: k.t, v }); }));
    st.tl.tracks = tracks; delete st.tl.keys;
  }
  if (st.out) {
    if (st.out.format === 'webm') { st.out.kind = 'video'; st.out.format = 'png'; }
    if (st.out.size && /^\d+$/.test(st.out.size)) { st.out.size = '1920x1080'; st.out.aspect = '1920:1080'; st.out.orient = 'landscape'; }
  }
  if (!Array.isArray(st.shots)) st.shots = [];
  if (st.surface && !st.surface.time) st.surface.time = 'day';
  if (!st.surface) st.surface = { type: 'none', reflect: 1 };
  if (st.fx && !st.fx.list) {
    const list = [{ type: 'colour', on: true }];
    [['bloom', 'bloom'], ['sharpen', 'sharpen'], ['grain', 'grain'], ['vignette', 'vignette'], ['ca', 'ca']].forEach(([t, k]) => { if (st.fx[k] > 0) list.push({ type: t, on: true }); });
    st.fx.list = list;
  }
  return st;
}
function newProject() {
  state = deepMerge(clone(DEFAULTS), FIRST); playT = 0; selTime = null; $('#projName').value = 'Untitled scene';
  layout(); applyState(); syncControls(); commit(); toast('New scene. Undo brings the previous one back.');
}

const deskSet = (t, o = {}) => { const L = LIGHTS[deskLook(t)]; return { surface: { type: 'desk', time: t }, light: Object.assign({ preset: deskLook(t), keyAz: L.key.az, keyEl: L.key.el, keyInt: L.key.int, keyColor: L.key.color, shadow: 0.6, soft: 12, floor: true }, o) }; };
const TEMPLATES = {
  rainDesk: { label: 'Rainy night desk', motion: 'orbit', s: Object.assign(deskSet('night', { screen: 1.6 }), { device: { type: 'laptop', finish: 'spaceBlackMac', rotY: -12, lid: 108 }, camera: { pitch: 9, zoom: 0.76, panY: 0.06, yaw: 4 }, lens: { mode: 'depth', auto: true, blur: 7, range: 1.25, falloff: 3.2 } }) },
  sunDesk: { label: 'Golden hour display', motion: 'pan', s: Object.assign(deskSet('gold'), { device: { type: 'display', finish: 'silverMac', rotY: -8, browser: true, menuBar: true, dock: true }, camera: { pitch: 6, zoom: 0.84, panY: 0.04 } }) },
  duet: { label: 'Laptop and phone', motion: 'float', s: { device: { type: 'laptop', finish: 'silverMac', rotY: -16, lid: 108, browser: true, menuBar: true, dock: true }, pair: { on: true, type: 'iphone18pro', finish: 'glacier', x: 1.18, z: 1.35, rotY: 8 }, camera: { pitch: 10, zoom: 0.98 }, surface: { type: 'marble' }, light: { preset: 'studio', keyAz: 40, keyEl: 44, keyInt: 1.6, keyColor: '#fff1e2', shadow: 0.5, soft: 16 }, bg: { mode: 'preset', preset: 'dawn' } } },
  silk: { label: 'Phone on moving silk', motion: 'float', s: { device: { type: 'iphone18pro', finish: 'custom', color: '#5b6cff', rotY: -24, rotX: 4 }, camera: { pitch: 6, zoom: 1.0 }, light: { preset: 'soft', keyAz: 30, keyEl: 50, keyInt: 1.25, keyColor: '#ffffff' }, bg: { mode: 'motion', move: { kind: 'silk', dark: true, color: '#5b6cff', speed: 0.8, amount: 0.8 } } } },
  opening: { label: 'Opening with light', motion: 'open', s: { device: { type: 'laptop', finish: 'spaceBlackMac', rotY: -24, lid: 110, sample: 'wall' }, camera: { pitch: 19, zoom: 1.02 }, light: { preset: 'dramatic', keyAz: -52, keyEl: 44, keyInt: 0.95, keyColor: '#dfe7ff', env: 0.7, shadow: 0.6, soft: 18, screen: 4 }, surface: { type: 'stone' }, bg: { mode: 'solid', c1: '#0e0f11' } } },
  duoOpen: { label: 'iPhone Duo opening', motion: 'open', s: { device: { type: 'duo', finish: 'starWhite', rotY: -10, fold: 180, glare: 0.35 }, camera: { pitch: 7, zoom: 1.04, fov: 26 }, surface: { type: 'marble' }, light: { preset: 'soft', keyAz: 34, keyEl: 46, keyInt: 1.15, shadow: 0.42, soft: 14 }, bg: { mode: 'preset', preset: 'haze' } } },
  marble: { label: 'Phone on marble', motion: 'orbit', s: { device: { type: 'phone', finish: 'silverPro', rotX: -89, rotY: 0, rotZ: 26 }, camera: { pitch: 29, zoom: 1.35, fov: 26, panY: 0.02 }, light: { preset: 'soft', keyAz: 40, keyEl: 46, keyInt: 1.25, keyColor: '#fff4ea', shadow: 0.5, soft: 14 }, surface: { type: 'marble' }, bg: { mode: 'preset', preset: 'dawn' }, lens: { mode: 'depth', auto: true, blur: 9, range: 0.42, falloff: 2.2 } } },
  pixels: { label: 'Pixels to product', motion: 'pixels', s: { device: { type: 'iphone18pro', finish: 'glacier', rotY: -22 }, camera: { pitch: 7, zoom: 0.95 }, light: { preset: 'studio', shadow: 0.45 }, surface: { type: 'gloss' }, bg: { mode: 'preset', preset: 'lilac' } } },
  silverDesk: { label: 'Silver laptop on marble', motion: 'open', s: { device: { type: 'laptop', finish: 'silverMac', rotY: -26, lid: 112 }, camera: { pitch: 17, zoom: 1.02 }, light: { preset: 'studio', keyAz: 40, keyEl: 44, keyInt: 1.7, keyColor: '#fff1e2', shadow: 0.5, soft: 16, screen: 1.2 }, surface: { type: 'marble' }, bg: { mode: 'preset', preset: 'dawn' } } },
  macro: { label: 'Macro camera glide', motion: 'glide', s: { device: { type: 'phone', finish: 'silverPro', rotY: 206, rotX: 8 }, camera: { pitch: 6, zoom: 6.4, panX: 0.85, panY: -3.9, fov: 24 }, light: { preset: 'studio', keyAz: -40, keyEl: 34 }, bg: { mode: 'preset', preset: 'dawn' }, lens: { mode: 'depth', auto: true, blur: 15, range: 0.1, falloff: 1.1, boost: 0.8 } } },
  studio: { label: 'Studio float', motion: 'float', s: { device: { type: 'phone', finish: 'deepBlue', rotY: -24, rotX: 3 }, camera: { pitch: 6, zoom: 1.05 }, light: { preset: 'studio' }, bg: { mode: 'preset', preset: 'airy' }, fx: { vignette: 0.12, list: [{ type: 'colour', on: true }, { type: 'vignette', on: true }] } } },
  night: { label: 'Night hero', motion: 'reveal', s: { device: { type: 'phone', finish: 'cosmicOrange', rotY: -32, rotX: 6, rotZ: -4 }, camera: { pitch: 10, zoom: 1.15, panX: 0.12 }, light: { preset: 'dramatic', keyAz: -48, keyEl: 30, keyInt: 2.6, keyColor: '#ffffff', shadow: 0.6 }, bg: { mode: 'preset', preset: 'mono' }, fx: { bloom: 0.45, bloomTh: 0.8, grain: 0.25, vignette: 0.35, contrast: 0.08, list: [{ type: 'colour', on: true }, { type: 'bloom', on: true }, { type: 'grain', on: true }, { type: 'vignette', on: true }] } } },
  darkroom: { label: 'Dark room laptop', motion: 'pullout', s: { device: { type: 'laptop', finish: 'spaceBlackMac', rotY: -18, lid: 108 }, camera: { pitch: 22, zoom: 1.12 }, surface: { type: 'stone' }, light: { screen: 2,  preset: 'dramatic', keyAz: 40, keyEl: 35, keyInt: 2.4, keyColor: '#ffd9c2', shadow: 0.7, soft: 10 }, bg: { mode: 'preset', preset: 'mono' }, fx: { vignette: 0.4, grain: 0.18, list: [{ type: 'colour', on: true }, { type: 'vignette', on: true }, { type: 'grain', on: true }] } } },
  desk: { label: 'Warm laptop', motion: 'orbit', s: { device: { type: 'laptop', finish: 'silverMac', rotY: -30, lid: 112 }, camera: { pitch: 18, zoom: 1.1 }, surface: { type: 'marble' }, light: { screen: 1.4,  preset: 'sunset', keyAz: 70, keyEl: 14, keyInt: 2.2, keyColor: '#ffbf8a', shadow: 0.55, soft: 12 }, bg: { mode: 'image', gallery: 'haze' }, fx: { temp: 0.15, grain: 0.15, leak: 0.35, list: [{ type: 'colour', on: true }, { type: 'grain', on: true }, { type: 'leak', on: true }] } } },
  studioDisplay: { label: 'Bright studio display', motion: 'pan', s: { device: { type: 'display', finish: 'silverMac', rotY: -20 }, camera: { pitch: 4, zoom: 1.05 }, surface: { type: 'gloss' }, light: {  preset: 'soft', keyAz: 25, keyEl: 55, keyInt: 1.1, keyColor: '#ffffff' }, bg: { mode: 'preset', preset: 'airy' } } },
  card: { label: 'Floating card', motion: 'float', s: { device: { type: 'card', finish: 'silver', rotY: -20, rotX: 8, rotZ: 2, radius: 0.05, border: 0.02 }, camera: { pitch: 8, zoom: 1.0, fov: 24 }, light: { preset: 'soft', keyAz: 25, keyEl: 55, keyInt: 1.1, keyColor: '#ffffff', shadow: 0.35, soft: 16 }, bg: { mode: 'preset', preset: 'aurora' } } },
  watch: { label: 'Watch close-up', motion: 'turntable', s: { device: { type: 'watch', finish: 'natural', rotY: -26, rotX: 8 }, camera: { pitch: 8, zoom: 1.35 }, light: { preset: 'cool', keyAz: -30, keyEl: 40, keyInt: 1.6, keyColor: '#eaf2ff' }, bg: { mode: 'preset', preset: 'emerald' } } },
  tablet: { label: 'Tablet landscape', motion: 'overhead', s: { device: { type: 'tablet', finish: 'silverMac', orient: 'landscape', rotY: -18, rotX: 4 }, camera: { pitch: 8, zoom: 1.0 }, light: { preset: 'studio' }, bg: { mode: 'preset', preset: 'sunset' } } },
  saas: { label: 'Flat browser', motion: 'scan', s: { device: { type: 'browser', finish: 'ivory', rotX: 0, rotY: 0 }, camera: { pitch: 0, yaw: 0, zoom: 1.12, fov: 22 }, light: { preset: 'soft', keyAz: 25, keyEl: 55, keyInt: 1.1, keyColor: '#ffffff', shadow: 0.3, soft: 18 }, bg: { mode: 'preset', preset: 'ocean' } } },
  pills: { label: 'Phone on pills', motion: 'closeback', s: { device: { type: 'iphone17', finish: 'lavender', rotY: -16, rotX: 4 }, camera: { pitch: 4, zoom: 1.1 }, light: { preset: 'soft', keyAz: 25, keyEl: 55, keyInt: 1.2, keyColor: '#ffffff' }, bg: { mode: 'image', gallery: 'pillsBlue', blur: 6 } } },
  foldable: { label: 'Half-open foldable', motion: 'orbit', s: { device: { type: 'duo', finish: 'starWhite', rotY: -24, rotX: 6, fold: 132 }, camera: { pitch: 12, zoom: 1.05 }, light: { preset: 'soft', keyAz: 30, keyEl: 50, keyInt: 1.2, keyColor: '#ffffff', shadow: 0.35, soft: 16 }, bg: { mode: 'preset', preset: 'airy' } } },
  neo: { label: 'Citrus MacBook Neo', motion: 'pullout', s: { device: { type: 'neo', finish: 'citrus', rotY: -24, lid: 110 }, camera: { pitch: 18, zoom: 1.08 }, surface: { type: 'gloss' }, light: { preset: 'studio', keyAz: 30, keyEl: 45, keyInt: 0.9, env: 0.75, keyColor: '#fff6e8', shadow: 0.4, soft: 14 }, bg: { mode: 'preset', preset: 'ocean' } } }
};
let tplShadow = (store.get('diora.tplShadow') ?? store.get('vitrine.tplShadow')) === '1';
function templateState(t, st) {
  const keep = { media: clone(st.media), out: clone(st.out) };
  const s = deepMerge(deepMerge(clone(DEFAULTS), t.s), keep); if (!s.pair.on) s.media.screen2 = null;
  s.light.floor = tplShadow || s.surface.type !== 'none';
  if (t.s.fx && t.s.fx.list) s.fx.list = clone(t.s.fx.list);
  s.shots = []; s.tl.tracks = {};
  return s;
}
function applyTemplate(id, play) {
  const t = TEMPLATES[id]; if (!t) return;
  state = templateState(t, state); playT = 0; selShot = null;
  layout(); applyState();
  if (t.motion && MOTIONS[t.motion]) { applyMotion(t.motion); if (!play) { setPlaying(false); playT = 0; applyTimeline(0); updateHead(); } }
  else { syncControls(); commit(); }
  toast(`${t.label} applied. Undo brings the previous scene back.`);
}

// <details> keeps its content styled while closed, so @starting-style never fires for it:
// the open and close animations are driven here. Keyboard-initiated changes stay instant.
const MENU_OUT_MS = 120;
function openMenu(d, instant) {
  clearTimeout(d._shut); d.dispatchEvent(new Event('menu:beforeopen'));
  if (instant) { d.removeAttribute('data-anim'); d.open = true; return; }
  d.setAttribute('data-anim', 'in'); d.open = true;
  d.offsetWidth; // commit the hidden state so removing it transitions
  requestAnimationFrame(() => d.removeAttribute('data-anim'));
}
function shutMenu(d, instant) {
  if (!d.open) return;
  if (instant) { clearTimeout(d._shut); d.removeAttribute('data-anim'); d.open = false; return; }
  if (d.getAttribute('data-anim') === 'out') return;
  d.setAttribute('data-anim', 'out');
  d._shut = setTimeout(() => { d.open = false; d.removeAttribute('data-anim'); }, MENU_OUT_MS);
}
function closeMenus(except, instant) { document.querySelectorAll('details.menu[open]').forEach((d) => { if (d !== except) shutMenu(d, instant); }); }
document.addEventListener('click', (e) => {
  const sum = e.target.closest('details.menu > summary');
  if (!sum) { closeMenus(e.target.closest('details.menu')); return; }
  e.preventDefault();
  const d = sum.parentElement, fromKeyboard = e.detail === 0;
  closeMenus(d, fromKeyboard);
  if (d.open && d.getAttribute('data-anim') !== 'out') shutMenu(d, fromKeyboard);
  else openMenu(d, fromKeyboard);
});
function buildMenus() {
  const tg = $('#tplGrid'); const timgs = {};
  Object.entries(TEMPLATES).forEach(([k, t]) => {
    const card = el('div', 'tcard');
    const pick = el('button', 'tpick', `<span class="timg"></span><span class="tname2">${t.label}</span>`); pick.type = 'button';
    pick.addEventListener('click', () => { $('#tplDlg').close(); whenFree(() => applyTemplate(k, false)); });
    const play = el('button', 'tplay', '<svg viewBox="0 0 16 16"><path d="M5 3v10l8-5z"/></svg>'); play.type = 'button'; play.setAttribute('aria-label', 'Use ' + t.label + ' and play its motion');
    play.addEventListener('click', () => { $('#tplDlg').close(); whenFree(() => applyTemplate(k, true)); });
    card.append(pick, play); tg.appendChild(card); timgs[k] = pick.querySelector('.timg');
  });
  let tplDone = '';
  const tsw = $('#tplShadow'); tsw.setAttribute('aria-checked', String(tplShadow));
  tsw.addEventListener('click', async () => {
    tplShadow = !tplShadow; tsw.setAttribute('aria-checked', String(tplShadow));
    store.set('diora.tplShadow', tplShadow ? '1' : '0');
    drawTemplates();
  });
  // template pictures carry whatever is on your screen, so they are drawn again when that changes
  const drawTemplates = () => whenFree(async () => {
    const jobs = Object.entries(TEMPLATES).map(([k, t]) => [k, (st) => templateState(t, st)]), sig = JSON.stringify(state.media) + tplShadow; if (sig === tplDone) return; tplDone = sig;
    const u = await renderThumbs(jobs, 400, 250, (k, src) => { timgs[k].innerHTML = `<img alt="" src="${src}">`; }); if (!u || Object.keys(u).length < jobs.length) tplDone = '';
  });
  $('#tplBtn').addEventListener('click', () => { $('#tplDlg').showModal(); drawTemplates(); });
  $('#tplDlg').addEventListener('close', () => { thumbStop = true; });
  $('#keysBtn').addEventListener('click', () => $('#keysDlg').showModal());
  document.querySelectorAll('dialog .dlgclose').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  document.querySelectorAll('dialog').forEach((d) => {
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    // Escape closes without the exit animation: keyboard actions stay instant
    d.addEventListener('cancel', (e) => { e.preventDefault(); d.classList.add('instant'); d.close(); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.remove('instant'))); });
  });
  const fm = $('#fileMenu');
  [['New scene', newProject], ['Open project…', () => $('#fileProject').click()], ['Save project', saveProject], ['Upload screen media…', () => $('#fileMedia').click()], ['Export…', openExport]].forEach(([l, f]) => {
    const b = el('button', null, l); b.type = 'button'; b.addEventListener('click', () => { closeMenus(); f(); }); fm.appendChild(b);
  });
  const mm = $('#motionMenu'), mdet = mm.closest('details');
  const TABS = [['move', 'Moves', 'Moves replace the main shots. An entrance or exit stays.'], ['in', 'Enter', 'Plays first and lands where your shots begin.'], ['out', 'Exit', 'Plays last and leaves from where your shots end.']];
  const tabs = el('div', 'seg ptabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Preset kind'); mm.appendChild(tabs);
  const hint = el('div', 'menu-label phint'); mm.appendChild(hint);
  const pimgs = {}, cards = {}, grids = {}, foots = {};
  let tab = 'move';
  const setTab = (k) => {
    endPreview(); tab = k;
    tabs.querySelectorAll('button').forEach((b) => { const on = b.dataset.k === k; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-selected', String(on)); });
    Object.entries(grids).forEach(([g, n]) => { n.hidden = g !== k; foots[g].hidden = g !== k; });
    hint.textContent = TABS.find((x) => x[0] === k)[2];
  };
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const card = (kind, k, label, glyph, secs, apply) => {
    const b = el('button', 'pcard', `<span class="pimg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyph}"/></svg></span><span class="pmeta"><span>${label}</span><small>${secs}s</small></span>`); b.type = 'button';
    pimgs[kind + ':' + k] = b.querySelector('.pimg'); cards[kind + ':' + k] = b;
    b.addEventListener('click', () => { endPreview(); closeMenus(); whenFree(apply); });
    b.addEventListener('pointerenter', () => { if (fine.matches) startPreview(() => previewShots(kind, k)); });
    b.addEventListener('pointerleave', endPreview);
    grids[kind].appendChild(b);
  };
  TABS.forEach(([k, label]) => {
    const t = el('button', null, label); t.type = 'button'; t.dataset.k = k; t.setAttribute('role', 'tab'); t.addEventListener('click', () => setTab(k)); tabs.appendChild(t);
    grids[k] = el('div', 'pgrid'); grids[k].setAttribute('role', 'tabpanel'); mm.appendChild(grids[k]);
    foots[k] = el('div', 'pfoot'); mm.appendChild(foots[k]);
  });
  Object.entries(MOTIONS).forEach(([k, m]) => {
    const total = m.make(Object.fromEntries(ANIM.map((p) => [p, 0])), state.device.type).reduce((a, x) => a + x[0], 0);
    card('move', k, m.label, m.glyph, total, () => applyMotion(k));
  });
  Object.entries(ENTERS).forEach(([k, m]) => card('in', k, m.label, m.glyph, m.dur, () => applyWrap('in', k)));
  Object.entries(EXITS).forEach(([k, m]) => card('out', k, m.label, m.glyph, m.dur, () => applyWrap('out', k)));
  const footBtn = (k, label, fn) => { const b = el('button', 'ghost sm', label); b.type = 'button'; b.addEventListener('click', () => { endPreview(); closeMenus(); whenFree(fn); }); foots[k].appendChild(b); return b; };
  const clearAll = () => { state.tl.tracks = {}; state.shots = []; selShot = null; selTime = null; setPlaying(false); commit(); renderTimeline(); };
  footBtn('move', 'Auto shots', autoMotion).title = 'Four shots: top, middle and bottom of the screen, then a wide view'; footBtn('move', 'Clear motion', clearAll);
  const noIn = footBtn('in', 'Remove entrance', () => applyWrap('in', null)), noOut = footBtn('out', 'Remove exit', () => applyWrap('out', null));
  setTab('move');
  // when the gallery opens, mark what is in use and render each preset from the current scene
  let presetSig = '';
  mdet.addEventListener('toggle', async (e) => {
    if (!e.target.open) { endPreview(); thumbStop = true; return; }
    const type = state.device.type, wi = wrapId('in'), wo = wrapId('out');
    Object.entries(cards).forEach(([key, b]) => {
      const [kind, k] = key.split(':'), def = kind === 'move' ? MOTIONS[k] : WRAPS[kind][k];
      b.hidden = !!(def && def.when && !def.when(type));
      b.setAttribute('aria-pressed', String((kind === 'in' && k === wi) || (kind === 'out' && k === wo)));
    });
    noIn.hidden = !wi; noOut.hidden = !wo;
    const sig = JSON.stringify([state.device, state.camera, state.bg, state.light, state.media, state.lens.mode]); if (sig === presetSig) return; presetSig = sig;
    const pose = (st) => { const P = {}; ANIM.forEach((p) => { P[p] = getPath(st, p); }); return P; };
    const mix = (st, a, b, f) => ANIM.forEach((p) => { if (a[p] != null && b[p] != null) setPath(st, p, lerp(a[p], b[p], f)); });
    const jobs = [
      ...Object.entries(MOTIONS).filter(([, m]) => !m.when || m.when(type)).map(([k, m]) => ['move:' + k, (st) => {
        const P = pose(st), sh = buildShots(m.make(P, type), P)[0]; mix(st, sh.a, sh.b, k === 'open' ? 0.38 : k === 'pixels' ? 0 : 0.3);
        if (m.lens === 'depth') st.lens.mode = 'depth'; if (m.lens === 'tilt') st.lens.mode = 'tilt';
        return st;
      }]),
      ...['in', 'out'].flatMap((kind) => Object.entries(WRAPS[kind]).filter(([, m]) => !m.when || m.when(type)).map(([k, m]) => [kind + ':' + k, (st) => {
        st.shots = []; st.tl.tracks = {};
        const P = pose(st), far = Object.assign({}, P, m.make(P, type)); mix(st, P, far, kind === 'in' ? 0.45 : 0.4);
        return st;
      }]))
    ];
    const urls = await renderThumbs(jobs, 300, 188, (k, u) => { if (pimgs[k]) pimgs[k].innerHTML = `<img alt="" src="${u}">`; });
    if (!urls || Object.keys(urls).length < jobs.length) presetSig = '';   // stopped early: finish next time it opens
  });
}
$('#undoBtn').addEventListener('click', undo); $('#redoBtn').addEventListener('click', redo);
$('#exportBtn').addEventListener('click', (e) => { e.stopPropagation(); const p = $('#exportPop'); (p.hidden || p.classList.contains('closing')) ? openExport() : closeExport(e.detail === 0); });
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.exportwrap')) closeExport(); });
$('#saveBtn').addEventListener('click', saveProject);
$('#projName').addEventListener('change', scheduleAutosave);
$('#themeBtn').addEventListener('click', () => {
  const root = document.documentElement, dark = root.dataset.theme !== 'light';
  root.classList.add('theme-swap');
  root.dataset.theme = dark ? 'light' : 'dark'; store.set('diora.theme2', root.dataset.theme);
  syncThemeColor(); syncControls(); root.offsetWidth;
  requestAnimationFrame(() => root.classList.remove('theme-swap'));
});
const savedTheme = store.get('diora.theme2'); if (savedTheme) document.documentElement.dataset.theme = savedTheme;
function showInstant(d) { d.classList.add('instant'); d.showModal(); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.remove('instant'))); }
function syncThemeColor() { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = document.documentElement.dataset.theme === 'light' ? '#ebebed' : '#0d0d0f'; }
syncThemeColor();
$('#themeBtn').addEventListener('click', syncThemeColor);
document.querySelectorAll('#dragMode button').forEach((b) => b.addEventListener('click', () => {
  dragMode = b.dataset.v; document.querySelectorAll('#dragMode button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  canvas.style.cursor = ''; gz.hover = null; drawGizmo();
}));
$('#focusPick').addEventListener('click', () => setFocusPick(!focusPick));
$('#resetView').addEventListener('click', resetCamera);
$('#playBtn').addEventListener('click', () => setPlaying(!playing));
$('#addKey').addEventListener('click', () => { addKey(); commit(); });
$('#delKey').addEventListener('click', () => { if (selShot) { deleteShot(selShot); return; } if (selTime == null) return; selPaths.forEach((p) => removeKey(p, selTime)); selTime = null; commit(); renderTimeline(); syncControls(); });
$('#toStart').addEventListener('click', () => { setPlaying(false); seek(0); });
$('#panelBtn').addEventListener('click', togglePanel);
$('#addTrackBtn').addEventListener('click', addShot);
function allMarks() { const s = new Set(keyTimes()); state.shots.forEach((x) => { s.add(x.t0); s.add(+(x.t0 + x.dur).toFixed(3)); }); return [...s].sort((a, b) => a - b); }
$('#prevKey').addEventListener('click', () => { setPlaying(false); const ts = allMarks().filter((t) => t < playT - 0.02); seek(ts.length ? ts[ts.length - 1] : 0); });
$('#nextKey').addEventListener('click', () => { setPlaying(false); const ts = allMarks().filter((t) => t > playT + 0.02); seek(ts.length ? ts[0] : state.tl.duration); });
narrow.addEventListener('change', () => { renderTimeline(); layout(); });
$('#tlMode').addEventListener('click', () => { tlMode = tlMode === 'simple' ? 'advanced' : 'simple'; store.set('diora.tlmode3', tlMode); renderTimeline(); layout(); });
// drag the top edge of the timeline to resize it
{
  const app = $('.app'), grip = $('#tlResize');
  const savedTlH = +store.get('diora.tlh3'); if (savedTlH) app.style.setProperty('--tl-h', savedTlH + 'px');
  grip.addEventListener('pointerdown', (e) => {
    grip.setPointerCapture(e.pointerId); const y0 = e.clientY, h0 = $('#tl').getBoundingClientRect().height;
    const mv = (ev) => { const h = clamp(h0 - (ev.clientY - y0), 96, innerHeight * 0.6); app.style.setProperty('--tl-h', h + 'px'); };
    const up = () => { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); store.set('diora.tlh2', Math.round($('#tl').getBoundingClientRect().height)); };
    grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up);
  });
}
$('#durInput').addEventListener('change', (e) => {
  const nd = clamp(+e.target.value || 6, 0.5, 120), od = state.tl.duration;
  Object.values(state.tl.tracks).forEach((tr) => tr.forEach((k) => { k.t = +(k.t * nd / od).toFixed(3); }));
  state.shots.forEach((s) => { s.t0 = +(s.t0 * nd / od).toFixed(3); s.dur = +(s.dur * nd / od).toFixed(3); });
  state.tl.duration = nd; playT = Math.min(playT, nd); commit(); renderTimeline(); syncControls();
});
$('#easeSel').addEventListener('change', (e) => { state.tl.ease = e.target.value; applyTimeline(playT); commit(); });
$('#loopBtn').addEventListener('click', () => { state.tl.loop = !state.tl.loop; commit(); renderTimeline(); });
$('#autoBtn').addEventListener('click', () => { state.tl.autokey = !state.tl.autokey; commit(); renderTimeline(); });
let spaceDown = false, spaceUsed = false, clip = null;
function copySelection() {
  if (selShot) { const s = state.shots.find((x) => x.id === selShot); if (s) { clip = { kind: 'shot', data: clone(s) }; toast(`Copied ${s.name}.`); return true; } }
  if (selTime != null) { const keys = {}; selPaths.forEach((p) => { const tr = state.tl.tracks[p]; const i = keyIndex(tr, selTime); if (i >= 0) keys[p] = tr[i].v; }); if (Object.keys(keys).length) { clip = { kind: 'keys', data: keys }; toast('Copied keyframe.'); return true; } }
  return false;
}
function pasteSelection() {
  if (!clip) return false;
  if (clip.kind === 'shot') {
    const L = shotsSorted(), t0 = L.length ? Math.max(...L.map((s) => s.t0 + s.dur)) : 0;
    const s = Object.assign(clone(clip.data), { id: 's' + Date.now().toString(36), t0: +t0.toFixed(3), name: clip.data.name + ' copy', link: false, role: undefined, preset: undefined });
    state.shots.push(s); fitDuration(); selShot = s.id; commit(); renderTimeline(); toast(`Pasted ${s.name}.`);
  } else { Object.entries(clip.data).forEach(([p, v]) => setKey(p, playT, v)); applyTimeline(playT); commit(); renderTimeline(); syncControls(); toast('Pasted keyframe at the playhead.'); }
  return true;
}
function toggleTimeline() { $('.app').classList.toggle('no-tl'); layout(); }
function togglePanel() { $('.app').classList.toggle('no-panel'); layout(); }
window.addEventListener('keydown', (e) => {
  endPreview();
  const typing = e.target.matches && e.target.matches('input:not([type=range]), textarea, select');
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { if (typing) return; e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { if (typing) return; e.preventDefault(); redo(); return; }
  if (mod && k === 's') { e.preventDefault(); saveProject(); return; }
  if (mod && k === 'e') { e.preventDefault(); runExport(); return; }
  if (mod && k === 'c' && !typing && !String(getSelection())) { if (copySelection()) e.preventDefault(); return; }
  if (typing || mod) return;
  if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) { spaceDown = true; spaceUsed = false; } }
  else if (e.key === 'Delete' || e.key === 'Backspace') { if (selShot) deleteShot(selShot); else if (selTime != null) $('#delKey').click(); }
  else if (k === 'k') { addKey(); commit(); }
  else if (k === 'f') setFocusPick(!focusPick);
  else if (k === 't') toggleTimeline();
  else if (k === 'p') togglePanel();
  else if (e.key === '?') showInstant($('#keysDlg'));
  else if (e.key === 'Escape') { setFocusPick(false); closeMenus(null, true); closeExport(true); }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' && spaceDown) { spaceDown = false; if (!spaceUsed && !e.target.closest('button')) setPlaying(!playing); }
});

let last = performance.now(), lastSync = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const gap = now - last, dt = Math.min(0.1, gap / 1000); last = now;
  if (exporting) return;
  if (preview) {
    const t = ((now - preview.t0) / 1000) % (preview.dur + 0.6);
    applyTimeline(Math.min(t, preview.dur)); dirty = true;
  } else if (playing) {
    playT += dt; const D = state.tl.duration;
    if (playT > D) { if (state.tl.loop) playT %= D; else { playT = D; setPlaying(false); } }
    applyTimeline(playT); updateHead(); dirty = true;
    if (state.fx.grain > 0) seed = (seed + 0.618) % 100;
    if (now - lastSync > 150) { syncControls(); lastSync = now; }
  }
  if (clips().some((m) => !m.el.paused)) dirty = true;
  if (inst.fold && Math.abs(hingeMoving() - HINGE.last) > 0.002) { foldLook(); dirty = true; }
  if (preview || playing) markInteract();
  if (dirty) { watchPace(gap); dirty = false; drew = true; renderFrame(); drawGizmo(); drawGrip(); SM.n = 0; SM.at = now; }
  else { drew = false; if (now - SM.at > 160 && SM.n < (tooSlow() ? Math.min(SM.max, 6) : SM.max)) { addDrawing(SM.n, SM.max); if (++SM.n > 1) showDrawings(SM.n, SM.max); } }
  stage.classList.toggle('moving', !!(drag || pinch || now - lastWheel < 900));
  if (photoEdit || !cornerLayer.hidden) placeCorners();
}

async function boot() {
  buildInspector(); buildMenus(); checkMp4();
  let restored = false;
  const raw = store.get(AUTOSAVE) || store.get('vitrine.autosave.v1') || store.get('plinth.autosave.v1');
  if (raw) { try { restored = await loadProject(JSON.parse(raw), true); } catch (e) { toast('Your last scene could not be restored, so Diora started a new one.', 4500); } }
  if (!restored) state = deepMerge(clone(DEFAULTS), FIRST);
  applyState(); layout(); syncControls(); renderTimeline();
  hist.stack = [JSON.stringify(state)]; hist.i = 0; updateUndoUI();
  document.getElementById('boot').remove();
  requestAnimationFrame(tick);
  if (restored === true) toast('Welcome back. Your last scene is on the stand.');
}
boot();
})();


