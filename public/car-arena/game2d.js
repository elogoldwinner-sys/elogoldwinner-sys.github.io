import { PLACEHOLDERS } from './placeholder-assets.js';
import { OBST as OBST_OLD, CAR } from './props-asset.js';
import { MAPS, MAPS_OLD } from './maps.js';
const imp = async (p) => { let e; for (let i = 0; i < 3; i++) { try { return await import(i ? p + '?r=' + i + Date.now() : p); } catch (err) { e = err; await new Promise((r) => setTimeout(r, 600 * (i + 1))); } } throw e; };
/* art set: new (default) or the previous art with ?art=old, for comparison. Only the chosen set is downloaded. */
const OLD = new URLSearchParams(location.search).get('art') === 'old';
const MAPS_USE = OLD ? MAPS_OLD : MAPS;
let FLOOR = OLD ? (await import('./floor-asset.js')).FLOOR : (await imp('./art-floor.js')).FLOOR;
const OBST = OLD ? OBST_OLD : (await imp('./art-obst.js')).OBST;
const NEWART = OLD ? null : await imp('./art-misc.js');
import { Questions, fromItems } from './questions.js';

/* LingoBite Car Arena - 2.5D sprite prototype (solo).
   Fixed tilted top-down camera. The world is flat (x, z in metres). Floor art is drawn squashed vertically by K, cars and props
   are upright sprites picked/placed by ground position. Every image is optional: drop a real file into ./assets/ with the name
   below and it replaces the placeholder automatically. Sizes and angles are described in ASSETS below. */

/* ---- game data (kept in one block so it can move to a JSON file per map / per ruleset) ---- */
const CONFIG = {
  bots: 3, queueMax: 3, padRespawn: 5,
  questionTimerSec: 15, graceAfterAnswerSec: 2,          // used by the question phase (not built yet)
  cycle: ['jelly', 'sticky', 'boost', 'freeze', 'shield'], // which item each pickup gives, in order (per player)
  weapons: {
    jelly:  { name: 'Jelly cannon', kind: 'shot', color: '#ff7ad9', glow: '#ff4de1', speed: 52, life: 1.5, spin: 1.5, slow: 3.5 },
    freeze: { name: 'Ice cream', kind: 'shot', color: '#9be8ff', glow: '#5cc8ff', speed: 46, life: 1.6, freeze: 1.8 },
    sticky: { name: 'Chocolate trap', kind: 'trap', color: '#6b3b1f', r: 3.8, life: 14, grace: 1.2, slow: 3 },
    boost:  { name: 'Turbo', kind: 'buff', color: '#ff9a1f', nitro: 3 },
    shield: { name: 'Bubble shield', kind: 'buff', color: '#4cc9ff', shield: 7 }
  }
};
const K = Math.min(1, Math.max(0.55, parseFloat(new URLSearchParams(location.search).get('tilt')) || 1)); // 1 = straight top-down. ?tilt=0.75 squashes the ground to preview a tilted look.

/* ---- arena floor art (user's 1024px image, cropped 930px square from (48,48)). Pixel -> metres. ---- */
const FLOOR_PX = 1254, FLOOR_M = OLD ? 96 : 111, MPP = FLOOR_M / FLOOR_PX, FC = FLOOR_PX / 2;   // metres per floor pixel, centre pixel
const W2 = (p) => (p - FC) * MPP;
const WALL = OLD ? { cx: W2(626), cz: W2(627), hx: 546 * MPP, hz: 545 * MPP, r: 70 * MPP } : { cx: W2(625), cz: W2(632), hx: 474 * MPP, hz: 477 * MPP, r: 30 * MPP };   // inner edge of the walls, measured on the floor art   // inner edge of the candy walls, measured on the floor art
const COLS = [], PROPS = [], RAMPS = [];
// obstacle sprites from the user's art. size = sprite width in floor pixels (wedge: its length). Positions are in floor pixels (1254 px square).
function addProp(type, x, y, size, rot = 0) {
  if (type.startsWith('sb_')) size *= 1.18;   // strawberry-set sprites are tighter-cropped than the candy set
  const o = OBST[type], dim = type === 'wedge' ? o.w : o.w, sc = size * MPP / dim, cx = W2(x), cz = W2(y), ay = o.ay ?? 0.5;
  PROPS.push({ type, x: cx, z: cz, rot, sc, ay });
  const T = (lx, ly) => ({ x: cx + lx * Math.cos(rot) - ly * Math.sin(rot), z: cz + lx * Math.sin(rot) + ly * Math.cos(rot) });
  const col = (l1, l2, r) => { const p1 = T(l1[0] * sc, l1[1] * sc), p2 = T(l2[0] * sc, l2[1] * sc); COLS.push({ x: p1.x, z: p1.z, x2: p2.x, z2: p2.z, r: r * sc }); };
  if (type === 'ramp') RAMPS.push({ x: cx, z: cz, rot, hw: 0.36 * o.w * sc, hh: 0.45 * o.h * sc, dx: Math.sin(rot), dz: -Math.cos(rot) });
  else if (type === 'wedge') col([-0.27 * o.w, 0.02 * o.h], [0.27 * o.w, 0.02 * o.h], 0.27 * o.h);
  else if (type === 'cookie2') col([0, o.w / 2 - o.h / 2], [0, o.h / 2 - o.w / 2], 0.46 * o.w);
  else col([0, 0], [0, 0], 0.46 * o.w);   // everything else: one circle on the body (lollipop: head only, the stick is decoration)
}
const PADS = [];
const QS = new URLSearchParams(location.search);
let MAP_SAVED = ''; try { MAP_SAVED = localStorage.getItem('ca-map') || ''; } catch (e) { /* storage blocked */ }
const MAP_IDS = Object.keys(MAPS_USE);
const MAP_ID = MAPS_USE[QS.get('map')] ? QS.get('map') : (QS.get('embed') === '1' || QS.get('combat') === '1') ? (MAP_SAVED === 'random' ? MAP_IDS[Math.floor(Math.random() * MAP_IDS.length)] : MAPS_USE[MAP_SAVED] ? MAP_SAVED : 'candy') : 'candy', MAP = MAPS_USE[MAP_ID];
const FULL_OBST = new URLSearchParams(location.search).get('obst') === 'full';
if (!OLD && MAP.obstFile) Object.assign(OBST, (await imp('./' + MAP.obstFile)).OBST_BERRY);   // map-specific obstacle art, downloaded only for that map
for (const p of (FULL_OBST || !MAP.propsLite) ? MAP.props : MAP.propsLite) addProp(...p);
for (const [x, y] of MAP.pads) PADS.push({ x: W2(x), z: W2(y), t: 0 });
const DEFAULT_LOOK = MAP.look;
// A map can bring its own floor art (and its own measured wall box, in floor pixels). Only that map downloads it.
if (!OLD && MAP.floorFile) { FLOOR = (await imp('./' + MAP.floorFile)).FLOOR; }
if (!OLD && MAP.wall) { const w = MAP.wall; Object.assign(WALL, { cx: W2(w.cx), cz: W2(w.cz), hx: w.hx * MPP, hz: w.hz * MPP, r: (w.r ?? 30) * MPP }); }
const START_Z = 19.0;
const ARENA = 46;             // half-size of the arena in metres (floor art covers 92 x 92 m)
const ASSETS = {
  // Player car: ONE straight top-down image, car pointing DOWN (headlights at the bottom). The game rotates it to the heading.
  car:    { src: 'assets/car_top.png', mode: 'rotate', ppm: 100, ax: 0.5, ay: 0.5, scale: 1 },
  // Props are optional images (top-down, ground centre at the image centre). Without a file they are drawn in code.
  barrel_orange: { src: 'assets/barrel_orange.png', ppm: 50, ax: 0.5, ay: 0.5 },
  barrel_teal:   { src: 'assets/barrel_teal.png',   ppm: 50, ax: 0.5, ay: 0.5 },
  cone:   { src: 'assets/cone.png',   ppm: 50, ax: 0.5, ay: 0.5 },
  pillar: { src: 'assets/pillar.png', ppm: 50, ax: 0.5, ay: 0.5 },
  // Flat top-down arena floor, square, covering the whole arena including its border. A placeholder is drawn if missing.
  floor:  { src: 'assets/floor.png' }
};

const MAX_SPEED = 30, ACCEL = 26, BRAKE = 46, GRIP = 7.5, GRIP_HAND = 1.6, DRAG = 0.55, MAX_YAW = 2.35, CS = 1.6, CAR_R = 1.35 * CS;
const params = new URLSearchParams(location.search);
const POINT = params.get('ctrl') !== 'classic';   // default: point-to-go. ?ctrl=classic keeps the old steering for comparison
const EMBED = params.get('embed') === '1' && window.parent !== window;   // opened inside LingoBite Play: items come from the parent page
const COMBAT = EMBED || params.get('combat') === '1';   // hit points, rival attacks, last car standing, places, car colour
const HP_MAX = 3, GAME_SEC = 180;
const PALETTE = [{ n: 'Teal', d: 0 }, { n: 'Blue', d: 40 }, { n: 'Red', d: 180 }, { n: 'Orange', d: -150 }, { n: 'Yellow', d: -120 }, { n: 'Purple', d: 100 }];
const QUIZ = EMBED || params.get('quiz') !== '0';   // solo question mode (default). ?quiz=0 = pads give items directly
const SPLIT = params.get('ctrl') !== 'point' && params.get('ctrl') !== 'classic';   // default: split (upper stick half = forward + steer, lower = reverse). ?ctrl=point or ?ctrl=classic for the others
if (POINT) document.body.classList.add('point');
if (SPLIT) document.body.classList.add('split');
const keys = { left: false, right: false, gas: false, brake: false, hand: false, boost: false, fire: false };

/* ---------- input ---------- */
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand', ShiftLeft: 'boost', ShiftRight: 'boost', KeyF: 'fire', KeyE: 'fire', Enter: 'fire' };
addEventListener('keydown', (e) => { if (e.code === 'KeyQ') { reverse = !reverse; const rb = document.getElementById('revbtn'); if (rb) rb.classList.toggle('on', reverse); } if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); } if (e.code === 'KeyR') game.reset(); });
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = false; e.preventDefault(); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || params.has('touch')) document.body.classList.add('touch');
const stick = { on: false, x: 0, y: 0, mag: 0, id: null };
{ const el = document.getElementById('stick'), kn = document.getElementById('knob');
  const upd = (e) => { const r = el.getBoundingClientRect(), R = r.width / 2; let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const m = Math.hypot(dx, dy), c = Math.min(1, m / R); if (m > 0) { dx = dx / m * c; dy = dy / m * c; } stick.x = dx; stick.y = dy; stick.mag = c; kn.style.transform = `translate(${dx * R * 0.7}px,${dy * R * 0.7}px)`; };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {} stick.id = e.pointerId; stick.on = true; upd(e); });
  el.addEventListener('pointermove', (e) => { if (stick.on && e.pointerId === stick.id) upd(e); });
  const end = (e) => { if (e.pointerId !== stick.id) return; stick.on = false; stick.id = null; stick.mag = 0; kn.style.transform = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end); }
const padState = new Map();
let reverse = false;
document.querySelectorAll('.btn').forEach((btn) => {
  const k = btn.dataset.k;
  if (k === 'rev') { btn.addEventListener('pointerdown', (e) => { e.preventDefault(); reverse = !reverse; btn.classList.toggle('on', reverse); }); return; }
  const down = (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (_) {} padState.set(e.pointerId, k); keys[k] = true; btn.classList.add('on'); };
  const up = (e) => { if (padState.get(e.pointerId) === k) { padState.delete(e.pointerId); keys[k] = [...padState.values()].includes(k); btn.classList.toggle('on', keys[k]); } };
  btn.addEventListener('pointerdown', down); btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('lostpointercapture', up);
});
{ const ids = Object.keys(MAPS_USE), nx = ids[(ids.indexOf(MAP_ID) + 1) % ids.length], u = (k, v) => { const q = new URLSearchParams(location.search); q.set(k, v); return '?' + q.toString(); };
  const mb = document.getElementById('mapbtn'); mb.textContent = 'Map: ' + MAP.name; mb.href = u('map', nx);
  const qb = document.getElementById('quizbtn'); qb.textContent = QUIZ ? 'Quiz: on' : 'Quiz: off'; qb.href = u('quiz', QUIZ ? '0' : '1');
  const ob = document.getElementById('obstbtn'); if (ob) { ob.textContent = FULL_OBST ? 'Obstacles: many' : 'Obstacles: few'; ob.href = u('obst', FULL_OBST ? 'few' : 'full'); } }
/* full screen: Fullscreen API where the browser has it (Android Chrome, desktop, iPad). iPhone Safari has none for web pages, so there the button explains
   the Add to Home Screen way (opened from the home screen the page runs without the browser bars). */
{ const de = document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen, ex = document.exitFullscreen || document.webkitExitFullscreen, fb = document.getElementById('fsbtn');
  const inFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) document.body.classList.add('standalone');
  const sync = () => { if (fb) fb.innerHTML = inFs() ? '&#10005;' : '&#9974;'; setTimeout(() => { if (window.__game) window.__game.resize(); }, 150); };
  document.addEventListener('fullscreenchange', sync); document.addEventListener('webkitfullscreenchange', sync);
  if (fb) fb.addEventListener('click', async () => {
    try {
      if (inFs()) { await ex.call(document); return; }
      if (req) { await req.call(de, { navigationUI: 'hide' }); return; }
    } catch (e) { /* fall through to the hint */ }
    if (window.__game) { const b = document.getElementById('banner'); b.textContent = 'iPhone: Share > Add to Home Screen'; b.style.opacity = 1; clearTimeout(b._t); b._t = setTimeout(() => { b.style.opacity = 0; }, 5000); }
  }); }
document.getElementById('reset').addEventListener('click', () => game.reset());

/* ---------- asset loading: real file first, embedded placeholder as fallback ---------- */
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
async function loadAll() {
  const out = {}, used = {};
  for (const [key, a] of Object.entries(ASSETS)) {
    if (key === 'floor') { out.floor = await loadImg(FLOOR); used.floor = 'user art'; continue; }
    if (key === 'car') { out.car = await loadImg(CAR); used.car = 'user art'; continue; }
    if (PLACEHOLDERS[key]) { out[key] = await loadImg(PLACEHOLDERS[key]); used[key] = 'placeholder'; continue; }
    try { out[key] = await loadImg(a.src + '?v=' + (params.get('v') || '1')); used[key] = 'file'; }
    catch { if (PLACEHOLDERS[key]) { out[key] = await loadImg(PLACEHOLDERS[key]); used[key] = 'placeholder'; } }
  }
  out.obst = {}; for (const k in OBST) out.obst[k] = await loadImg(OBST[k].src);
  if (NEWART) { out.platform = await loadImg(NEWART.PLATFORM); out.orb = await loadImg(NEWART.ORB); }
  window.__assetsUsed = used;
  return out;
}


/* ---------- colour helpers (pure code, original art untouched) ---------- */
function rgb2hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx ? d / mx : 0, mx]; }
function hsv2rgb(h, s, v) { const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; let r, g, b; if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0]; else if (h < 180) [r, g, b] = [0, c, x]; else if (h < 240) [r, g, b] = [0, x, c]; else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }
function recolor(img, fn) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const [h, s, v] = rgb2hsv(a[i], a[i + 1], a[i + 2]), o = fn(h, s, v); const [r, gg, b] = hsv2rgb(o[0], Math.min(1, o[1]), Math.min(1, o[2])); a[i] = r; a[i + 1] = gg; a[i + 2] = b; } g.putImageData(d, 0, 0); return c; }
// floor looks: only the teal parts (hue 150-205) move, cream, gold, cookies and cupcakes stay as drawn
const FLOOR_LOOKS = { orig: null, plum: [285, 1, 0.95], orange: [22, 1, 1], dark: [235, 1, 0.5], berry: [335, 1, 0.95] };
function floorLook(img, name) {
  if (!OLD && name === 'berry') return recolor(img, (h, s, v) => (h >= 8 && h <= 40 && s > 0.4) ? [345, s * 0.85, Math.min(1, v * 1.05)] : [h, s, v]);   // new floor: the orange tiles turn strawberry pink
  const L = FLOOR_LOOKS[name]; if (!L || !OLD) return img; return recolor(img, (h, s, v) => (h >= 135 && h <= 215 && s > 0.07) ? [L[0], s * L[1], v * L[2]] : [h, s, v]); }
const tintCar = (img, deg) => recolor(img, (h, s, v) => (h >= 150 && h <= 215 && s > 0.25) ? [(h + deg + 360) % 360, s, v] : [h, s, v]);   // only the teal body moves

/* ---------- placeholder floor + grass (drawn in code) ---------- */
function makeFloor() {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const t = S / 16;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#5a6be0' : '#5062d6'; g.fillRect(x * t, y * t, t, t); }
  for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * S, Math.random() * S, 3, 3); }
  g.strokeStyle = '#ffd23f'; g.lineWidth = 18; g.setLineDash([80, 60]); g.beginPath(); g.arc(S / 2, S / 2, S * 0.30, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 10; g.beginPath(); g.moveTo(S / 2, S * 0.05); g.lineTo(S / 2, S * 0.95); g.moveTo(S * 0.05, S / 2); g.lineTo(S * 0.95, S / 2); g.stroke();
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(S / 2, S / 2, 90, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5b3fd6'; g.beginPath(); g.arc(S / 2, S / 2, 68, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = '900 70px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LB', S / 2, S / 2 + 4);
  // painted border curb (red / white)
  const b = S * 0.035, n = 46;
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#ef476f' : '#f7f7fb'; const p = i * S / n, l = S / n + 1; g.fillRect(p, 0, l, b); g.fillRect(p, S - b, l, b); g.fillRect(0, p, b, l); g.fillRect(S - b, p, b, l); }
  return c;
}
function makeGrass() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = MAP.grass || '#58b368'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) { g.fillStyle = Math.random() < 0.5 ? (MAP.grass ? 'rgba(90,20,50,.25)' : 'rgba(40,130,70,.35)') : (MAP.grass ? 'rgba(255,220,235,.3)' : 'rgba(150,230,120,.25)'); g.fillRect(Math.random() * S, Math.random() * S, 4, 4); }
  return c;
}

/* in-place filter: no new array every frame (less garbage on low-end phones) */
function compact(a, keep) { let j = 0; for (let i = 0; i < a.length; i++) if (keep(a[i])) a[j++] = a[i]; a.length = j; return a; }
/* small icons for the item bar (drawn in code until real icons arrive) */
const ICONS = {};
function itemIcon(id) {
  if (ICONS[id]) return ICONS[id];
  if (NEWART && NEWART.ICONS[id]) return (ICONS[id] = NEWART.ICONS[id]);
  const w = CONFIG.weapons[id], c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
  const gr = g.createRadialGradient(36, 32, 6, 48, 48, 46); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, w.color); gr.addColorStop(1, w.color);
  g.fillStyle = gr; g.beginPath(); g.arc(48, 48, 44, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  if (id === 'jelly') { g.beginPath(); g.arc(48, 52, 19, 0, 6.283); g.fill(); g.beginPath(); g.arc(48, 30, 9, 0, 6.283); g.fill(); }
  else if (id === 'sticky') { g.fillStyle = '#e8b27a'; g.beginPath(); g.ellipse(48, 58, 26, 14, 0, 0, 6.283); g.fill(); g.beginPath(); g.arc(36, 40, 7, 0, 6.283); g.arc(52, 34, 9, 0, 6.283); g.arc(64, 44, 6, 0, 6.283); g.fill(); }
  else if (id === 'freeze') { g.fillStyle = '#f2c28a'; g.beginPath(); g.moveTo(34, 52); g.lineTo(62, 52); g.lineTo(48, 82); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(48, 40, 17, 0, 6.283); g.fill(); }
  else if (id === 'boost') { g.beginPath(); g.moveTo(54, 14); g.lineTo(30, 54); g.lineTo(46, 54); g.lineTo(40, 82); g.lineTo(68, 40); g.lineTo(50, 40); g.closePath(); g.fill(); }
  else if (id === 'shield') { g.lineWidth = 7; g.beginPath(); g.arc(48, 48, 22, 0, 6.283); g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); }
  return (ICONS[id] = c.toDataURL());
}

/* ---------- game ---------- */
class Game {
  constructor(canvas, img) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.img = img;
    this.floorOrig = img.floor; this.setLook(params.get('floor') || DEFAULT_LOOK); this.botImgs = [150, 100, -70].map((d) => tintCar(img.car, d)); this.grass = makeGrass();
    this.grassPat = this.g.createPattern(this.grass, 'repeat');
    this.st = { x: 0, z: START_Z, h: Math.PI, vx: 0, vz: 0, yaw: 0, steer: 0 };
    this.cam = { x: 0, z: START_Z }; this.dust = []; this.sparks = []; this.rings = []; this._sh = new Map(); this.skids = []; this.nitro = 1; this.boostK = 0; this.shield = 0; this.nitroBoost = 0; this.oilT = 0; this.oilDir = 1; this.queue = []; this.sel = 0; this.pickups = 0; this._fp = false; this.dprCap = 2; this.acc = 0; this.pp = null; this._qsig = ''; this.slowN = 0; this.shots = []; this.oils = []; this.padInfo = null; this.bots = [[-24, 6, 1], [24, -8, 2], [30, -22, 3.5]].slice(0, CONFIG.bots).map(([bx, bz, bh], i) => ({ x: bx, z: bz, h: bh, freeze: 0, vx: 0, vz: 0, spin: 0, slow: 0, dir: 1, img: this.botImgs[i], wp: null, wpT: 0, stuck: 0, hp: HP_MAX, out: false, outAt: 0, atT: 2.5 + i * 1.2, lh: 0, pts: 0, dmg: 0, deaths: 0, rT: 0, inv: 0, hitCd: 0, name: 'Rival ' + (i + 1) })); this.bots.forEach((b) => this.pickWp(b)); this.hp = HP_MAX; this.pts = 0; this.dmg = 0; this.deaths = 0; this.rT = 0; this.inv = 0; this.lhMe = 0; this.timeLeft = GAME_SEC; this.timeUp = false; this.hitCd = 0; this.bshots = []; this.myOut = false; this.myOutAt = 0; this.finishT = 0; this.over = false; this.hold = COMBAT; this.carImg = null; this.hitPt = null; this.shake = 0; this.t0 = performance.now();
    const O = (type, x, z, r, extra = {}) => ({ type, x, z, r, wob: 0, ...extra });
    this.obs = []; this.quiz = null; this.stats = { asked: 0, right: 0 }; this.questions = new Questions(); this.limit = 0; if (QUIZ && !EMBED) this.questions.loadLive();
    this.resize(); addEventListener('resize', () => this.resize());
    this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  reset() { this.stats = { asked: 0, right: 0 }; Object.assign(this.st, { x: 0, z: START_Z, h: Math.PI, vx: 0, vz: 0, yaw: 0, steer: 0 }); this.cam.x = 0; this.cam.z = START_Z; this.shield = 0; this.nitroBoost = 0; this.oilT = 0; this.queue = []; this.sel = 0; this.pickups = 0; for (const b of this.bots) { b.freeze = 0; b.spin = 0; b.slow = 0; b.hp = HP_MAX; b.out = false; b.outAt = 0; b.hitCd = 0; b.lh = 0; b.pts = 0; b.dmg = 0; b.deaths = 0; b.rT = 0; b.inv = 0; } this.pts = 0; this.deaths = 0; this.rT = 0; this.inv = 0; this.hp = HP_MAX; this.lhMe = 0; this.timeLeft = GAME_SEC; this.timeUp = false; this.hitCd = 0; this.bshots = []; this.myOut = false; this.finishT = 0; this.over = false; { const ec = document.getElementById('endcard'); if (ec) ec.style.display = 'none'; } this.shots = []; this.oils = []; this.rings = []; for (const o of this.obs) o.wob = 0; }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, this.dprCap || 2), W = innerWidth, H = innerHeight;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); this.W = W; this.H = H; this.dpr = dpr;
    this.S = Math.max(8, Math.min(W / 24, H / 20) * (W < 600 ? 1.25 : 0.95));    // screen pixels per metre
    if (params.has('overview')) this.S = Math.min(W, H) / (FLOOR_M * 1.02);
    this.grassPat = this.g.createPattern(this.grass, 'repeat');
  }

  collide(c, R) {
    let hit = 0, pt = null;
    { const px = c.x - WALL.cx, pz = c.z - WALL.cz, sx = px < 0 ? -1 : 1, sz = pz < 0 ? -1 : 1, qx = Math.abs(px) - (WALL.hx - WALL.r), qz = Math.abs(pz) - (WALL.hz - WALL.r);
      const mx = Math.max(qx, 0), mz = Math.max(qz, 0), len = Math.hypot(mx, mz), d = len + Math.min(Math.max(qx, qz), 0) - WALL.r;
      if (d > -R) { let nx, nz; if (qx > 0 && qz > 0) { nx = mx / len; nz = mz / len; } else if (qx > qz) { nx = 1; nz = 0; } else { nx = 0; nz = 1; }
        nx *= sx; nz *= sz; const push = d + R; c.x -= nx * push; c.z -= nz * push; const vn = c.vx * nx + c.vz * nz;
        if (vn > 0) { hit = Math.max(hit, vn); pt = { x: c.x + nx * R, z: c.z + nz * R }; c.vx -= 1.35 * vn * nx; c.vz -= 1.35 * vn * nz; c.vx *= 0.93; c.vz *= 0.93; } } }
    for (const k of COLS) { const ex = k.x2 - k.x, ez = k.z2 - k.z, L2 = ex * ex + ez * ez, t = L2 ? Math.max(0, Math.min(1, ((c.x - k.x) * ex + (c.z - k.z) * ez) / L2)) : 0, ox = k.x + ex * t, oz = k.z + ez * t;
      const dx = c.x - ox, dz = c.z - oz, rr = R + k.r, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001, nx = dx / d, nz = dz / d, vn = c.vx * nx + c.vz * nz; c.x += nx * (rr - d); c.z += nz * (rr - d); if (vn < 0) { hit = Math.max(hit, -vn); pt = { x: ox - nx * k.r, z: oz - nz * k.r }; c.vx -= 1.4 * vn * nx; c.vz -= 1.4 * vn * nz; } } }
    return { hit, pt };
  }
  silhouette(im) {
    let c = this._sh.get(im); if (c) return c;
    let cur = document.createElement('canvas'); cur.width = im.width; cur.height = im.height; let g = cur.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#14083a'; g.fillRect(0, 0, cur.width, cur.height);
    for (let i = 0; i < 3; i++) { const n = document.createElement('canvas'); n.width = Math.max(4, cur.width >> 1); n.height = Math.max(4, cur.height >> 1); const gg = n.getContext('2d'); gg.imageSmoothingQuality = 'high'; gg.drawImage(cur, 0, 0, n.width, n.height); cur = n; }
    this._sh.set(im, cur); return cur;
  }
  shadowCar(x, z, hd, im) {
    // soft real-time shadow: the sprite is drawn far off-screen and only its blurred canvas shadow lands on the floor
    const a = ASSETS.car, g = this.g, S = this.S, k = (S / a.ppm) * (a.scale || 1) * CS, w = im.width * k, h = im.height * k, B = 4000, d = this.dpr;
    g.save(); g.translate(this.px(x) - B, this.py(z)); g.scale(1, K); g.rotate(-hd);
    g.shadowColor = 'rgba(25,8,60,0.5)'; g.shadowBlur = Math.max(6, S * 0.5) * d; g.shadowOffsetX = (B + 0.5 * CS * S) * d; g.shadowOffsetY = 0.75 * CS * S * K * d;
    g.drawImage(im, -w * a.ax, -h * a.ay, w, h); g.restore();
  }
  setLook(name) { this.look = name; this.floor = floorLook(this.floorOrig, name); }
  pickWp(b) {
    for (let n = 0; n < 40; n++) {
      const x = WALL.cx + (Math.random() * 2 - 1) * (WALL.hx - 10), z = WALL.cz + (Math.random() * 2 - 1) * (WALL.hz - 10);
      if (COLS.every((k) => Math.hypot(x - k.x, z - k.z) > 9 && Math.hypot(x - k.x2, z - k.z2) > 9 && Math.hypot(x - (k.x + k.x2) / 2, z - (k.z + k.z2) / 2) > 9)) { b.wp = { x, z }; b.wpT = 0; return; }
    }
    b.wp = { x: 0, z: 0 }; b.wpT = 0;
  }
  splat(x, z, c, n = 14) { this.rings.push({ x, z, life: 1, k: 0.4, c }); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 3 + Math.random() * 9; this.sparks.push({ x, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, life: 1, c }); } if (this.sparks.length > 160) this.sparks.splice(0, this.sparks.length - 160); }
  /* ---- question phase (solo): the whole game freezes while the question is open. Correct = the pad's item, wrong or time out = nothing. ---- */
  openQuiz(pad) {
    if (this.quiz) return; const q = this.questions.next(); for (const k in keys) keys[k] = false;
    this.quiz = { ...q, pad, t: CONFIG.questionTimerSec, done: false, pick: -1 };
    const el = document.getElementById('quiz'); document.getElementById('qtext').textContent = q.q.replace('___', '_____');
    const qi = document.getElementById('qimg');   // picture questions: show the set's image; a failed load keeps the text-only card
    if (q.img) { qi.onerror = () => { qi.hidden = true; }; qi.src = q.img; qi.hidden = false; } else { qi.hidden = true; qi.removeAttribute('src'); }
    const box = document.getElementById('qopts'); box.innerHTML = '';
    q.opts.forEach((o, i) => { const b = document.createElement('button'); b.className = 'qopt'; b.dir = 'auto'; b.textContent = o; b.addEventListener('click', () => this.answer(i)); box.appendChild(b); });
    el.style.display = 'flex'; this.quizTick(0);
  }
  answer(i) {
    const z = this.quiz; if (!z || z.done) return; z.done = true; z.pick = i; z.hold = 1.1;
    const bs = document.querySelectorAll('#qopts .qopt'); bs.forEach((b, k) => { b.disabled = true; if (k === z.correct) b.classList.add('good'); else if (k === i) b.classList.add('bad'); });
    this.qResult = i === z.correct;
    document.getElementById('qmsg').textContent = i === z.correct ? 'Correct!' : (i < 0 ? 'Time is up. Answer: ' : 'Not this time. Answer: ') + z.opts[z.correct];
    document.getElementById('qmsg').style.color = i === z.correct ? '#7dffa0' : '#ffd0d0';
  }
  endRound() {
    this.over = true; for (const k in keys) keys[k] = false;
    const el = document.getElementById('endcard'), s = this.stats;
    document.getElementById('endscore').textContent = s.right + ' / ' + s.asked;
    let place = 0;
    if (COMBAT) { const order = this.standings(), ord = ['1st', '2nd', '3rd', '4th']; place = order.find((c) => c.me).place;
      document.getElementById('endrank').innerHTML = order.map((c, i) => '<div class="rk' + (c.me ? ' me' : '') + '"><b>' + ord[c.place - 1] + '</b><span>' + c.name + '</span><i>' + (c.pts + (c.pts === 1 ? ' hit' : ' hits')) + '</i></div>').join('');
      document.getElementById('endttl').textContent = (this.timeUp ? 'Time is up! ' : '') + (place === 1 ? 'You win!' : 'You finished ' + ord[place - 1]); }
    el.style.display = 'flex';
    if (EMBED) parent.postMessage({ type: 'car-arena:end', correct: s.right, total: s.asked, place }, location.origin);   // the score goes to Play right away; Finish only moves on
    document.getElementById('endbtn').onclick = () => { document.getElementById('endbtn').disabled = true; parent.postMessage({ type: 'car-arena:finish', correct: s.right, total: s.asked, place }, location.origin); };
  }
  quizTick(dt) {
    const z = this.quiz; if (!z) return;
    if (!z.done) { z.t -= dt; document.getElementById('qbar').style.width = Math.max(0, z.t / CONFIG.questionTimerSec * 100) + '%'; if (z.t <= 0) this.answer(-1); return; }
    z.hold -= dt; if (z.hold > 0) return;
    const pad = z.pad; pad.t = CONFIG.padRespawn; this.quiz = null; this._qd = false; document.getElementById('quiz').style.display = 'none'; document.getElementById('qmsg').textContent = '';
    this.stats.asked++; if (this.qResult) { this.stats.right++; this.grant(); if (COMBAT && this.hp < HP_MAX && !this.myOut) { this.hp++; this.toast('+1 repair', 1000); } }
    if (EMBED && this.limit && this.stats.asked >= this.limit) this.endRound();
    this.last = performance.now(); this.acc = 0;
  }
  toast(t, ms = 1400) { const e = document.getElementById('toast'); if (!e) return; e.textContent = t; e.style.opacity = 1; clearTimeout(this._tt); this._tt = setTimeout(() => { e.style.opacity = 0; }, ms); }
  /* items: the queue holds item ids in collection order; fire uses the selected one (default: first collected) */
  grant() {   // hook: the question phase will call this only after a correct answer
    if (this.queue.length >= CONFIG.queueMax) return false;
    const id = CONFIG.cycle[this.pickups++ % CONFIG.cycle.length]; this.queue.push(id); this.toast(CONFIG.weapons[id].name + '!'); return true;
  }
  /* ---- combat: 3 hit points each; a shot or a hard crash takes 1, a correct answer repairs 1, the shield blocks. Last car standing wins. ---- */
  hurtBot(b, by) {
    if (!COMBAT || b.out || b.hitCd > 0 || b.inv > 0 || this.over) return; b.hitCd = 0.6; b.lh = performance.now(); b.hp--; b.dmg++; this.pts += 1; this.splat(b.x, b.z, '#ff5050', 14); this.shake = Math.max(this.shake, 0.4);
    if (b.hp <= 0) { b.out = true; b.rT = 4; b.deaths++; b.vx = b.vz = 0; b.freeze = 0; b.spin = 0; this.toast(b.name + ' is down!', 1400); }
  }
  hurtMe(by) {
    if (!COMBAT || this.myOut || this.hitCd > 0 || this.inv > 0 || this.over) return;
    if (this.shield > 0) { this.hitCd = 0.5; this.toast('Blocked!', 900); return; }
    this.hitCd = 0.8; this.lhMe = performance.now(); this.hp--; this.dmg++; if (by) by.pts += 1; this.splat(this.st.x, this.st.z, '#ff5050', 14); this.shake = Math.max(this.shake, 0.6);
    if (this.hp <= 0) { this.myOut = true; this.rT = 4; this.deaths++; this.toast('You are down! Back in 4 s', 2400); }
  }
  checkEnd() {}
  respawnBot(b) { this.pickWp(b); const w = b.wp; b.x = w.x; b.z = w.z; b.vx = b.vz = 0; b.hp = HP_MAX; b.out = false; b.inv = 2; this.pickWp(b); this.splat(b.x, b.z, '#ffffff', 14); }
  /* places: cars still running first (more hit points first), then the disabled ones, the last to go out ranks higher */
  standings() {
    const cars = [{ name: 'You', me: true, pts: this.pts, right: this.stats.right, dmg: this.dmg, deaths: this.deaths, lh: this.lhMe }, ...this.bots.map((b) => ({ name: b.name, pts: b.pts, right: 0, dmg: b.dmg, deaths: b.deaths, lh: b.lh }))];
    const cmp = (a, b) => b.pts - a.pts || a.dmg - b.dmg || b.right - a.right;
    cars.sort(cmp); cars.forEach((c, i) => { c.place = i && !cmp(cars[i - 1], c) ? cars[i - 1].place : i + 1; });
    return cars;
  }
  setCar(i) {
    const p = PALETTE[i] || PALETTE[0]; this.carImg = p.d ? tintCar(this.img.car, p.d) : null; this.myName = p.n;
    const rest = PALETTE.filter((q, k) => k !== i); this.bots.forEach((b, k) => { b.img = tintCar(this.img.car, rest[k].d || 0); b.name = rest[k].n; });
  }
  fire() {
    const st = this.st; if (!this.queue.length) return; const id = this.queue[Math.min(this.sel, this.queue.length - 1)], w = CONFIG.weapons[id], fx = Math.sin(st.h), fz = Math.cos(st.h);
    if (w.kind === 'shot') this.shots.push({ id, x: st.x + fx * CAR_R * 1.6, z: st.z + fz * CAR_R * 1.6, vx: fx * w.speed + st.vx * 0.5, vz: fz * w.speed + st.vz * 0.5, life: w.life });
    else if (w.kind === 'trap') { this.oils.push({ id, x: st.x - fx * CAR_R * 2.2, z: st.z - fz * CAR_R * 2.2, r: w.r, life: w.life, grace: w.grace }); this.splat(st.x - fx * CAR_R * 2, st.z - fz * CAR_R * 2, 'rgb(120,70,35)', 8); }
    else if (id === 'shield') this.shield = w.shield;
    else if (id === 'boost') { this.nitro = 1; this.nitroBoost = w.nitro; }
    this.queue.splice(Math.min(this.sel, this.queue.length - 1), 1); this.sel = 0;
  }
  /* power-ups, bots, shots, oil: everything that is not the player's own driving */
  world(st, dt, hit) {
    if (COMBAT) { this.hitCd = Math.max(0, this.hitCd - dt); for (const b of this.bots) b.hitCd = Math.max(0, b.hitCd - dt); if (!this.over && !this.hold) { this.inv = Math.max(0, this.inv - dt); for (const b of this.bots) b.inv = Math.max(0, b.inv - dt);
      if (this.myOut) { for (const k in keys) keys[k] = false; st.vx = st.vz = 0; this.rT -= dt; if (this.rT <= 0) { this.myOut = false; this.hp = HP_MAX; this.inv = 2.2; Object.assign(st, { x: 0, z: START_Z, h: Math.PI, vx: 0, vz: 0, yaw: 0, steer: 0 }); this.toast('Back in the race!', 1200); } } this.timeLeft -= dt; if (this.timeLeft <= 0) { this.timeLeft = 0; this.timeUp = true; this.endRound(); } } }
    this.shield = Math.max(0, this.shield - dt); this.nitroBoost = Math.max(0, this.nitroBoost - dt); this.oilT = Math.max(0, this.oilT - dt);
    if (keys.fire && !this._fp) this.fire(); this._fp = keys.fire;
    { let on = false; for (const r of RAMPS) { const lx = st.x - r.x, lz = st.z - r.z, al = lx * r.dx + lz * r.dz, ac = -lx * r.dz + lz * r.dx; if (Math.abs(al) < r.hh && Math.abs(ac) < r.hw && st.vx * r.dx + st.vz * r.dz > 4) { on = true; break; } } if (on) { if (!this.onRamp) this.toast('Boost ramp!'); this.nitroBoost = Math.max(this.nitroBoost, 0.9); } this.onRamp = on; }
    // pads -> items (one pickup look; the item is revealed when it is collected). Full queue = the pad stays.
    for (const p of PADS) {
      if (p.t > 0) { p.t -= dt; continue; }
      if (Math.hypot(st.x - p.x, st.z - p.z) < 3.4 && this.queue.length < CONFIG.queueMax) { if (QUIZ && this.questions.ready()) { this.openQuiz(p); this.splat(p.x, p.z, '#ffd23f', 16); } else if (this.grant()) { p.t = CONFIG.padRespawn; this.splat(p.x, p.z, '#ffd23f', 16); } }
    }
    // chocolate traps: heavy drag while a car is inside (no random spin). The owner is safe for a short grace; a shield blocks it.
    for (const o of this.oils) { o.life -= dt; o.grace -= dt;
      if (this.shield <= 0 && o.grace <= 0 && Math.hypot(st.x - o.x, st.z - o.z) < o.r + CAR_R * 0.2) { const k = Math.exp(-4.5 * dt); st.vx *= k; st.vz *= k; if (!this.inTrap) { this.inTrap = true; this.toast('Stuck in chocolate!'); this.shake = 0.3; } this.trapNow = true; }
      for (const b of this.bots) if (Math.hypot(b.x - o.x, b.z - o.z) < o.r + CAR_R * 0.2) { const k = Math.exp(-4.5 * dt); b.vx *= k; b.vz *= k; b.slow = Math.max(b.slow, 0.4); } }
    if (!this.trapNow) this.inTrap = false; this.trapNow = false;
    compact(this.oils, (o) => o.life > 0);
    // shots (gentle homing on the nearest bot ahead). Effects come from the item data.
    for (const sh of this.shots) {
      const w = CONFIG.weapons[sh.id]; sh.life -= dt; let tb = null, best = 1e9;
      for (const b of this.bots) { if (b.out) continue; const dx = b.x - sh.x, dz = b.z - sh.z, d = Math.hypot(dx, dz), dot = (dx * sh.vx + dz * sh.vz) / (d * Math.hypot(sh.vx, sh.vz) || 1); if (dot > 0.6 && d < 45 && d < best) { best = d; tb = b; } }
      if (tb) { const sp = Math.hypot(sh.vx, sh.vz), a0 = Math.atan2(sh.vx, sh.vz), a1 = Math.atan2(tb.x - sh.x, tb.z - sh.z); let da = a1 - a0; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; const a = a0 + Math.max(-3.2 * dt, Math.min(3.2 * dt, da)); sh.vx = Math.sin(a) * sp; sh.vz = Math.cos(a) * sp; }
      sh.x += sh.vx * dt; sh.z += sh.vz * dt;
      let boom = sh.life <= 0;
      for (const b of this.bots) if (!b.out && Math.hypot(b.x - sh.x, b.z - sh.z) < CAR_R + 1.0) { this.hurtBot(b); if (w.freeze) { b.freeze = w.freeze; } else { b.spin = w.spin; b.slow = w.slow; b.dir = Math.random() < 0.5 ? -1 : 1; } boom = true; this.shake = 0.35; }
      if (!boom) { const px = sh.x - WALL.cx, pz = sh.z - WALL.cz; if (Math.abs(px) > WALL.hx - 1 || Math.abs(pz) > WALL.hz - 1) boom = true; for (const k of COLS) { const ex = k.x2 - k.x, ez = k.z2 - k.z, L2 = ex * ex + ez * ez, t = L2 ? Math.max(0, Math.min(1, ((sh.x - k.x) * ex + (sh.z - k.z) * ez) / L2)) : 0; if (Math.hypot(sh.x - (k.x + ex * t), sh.z - (k.z + ez * t)) < k.r + 0.6) boom = true; } }
      if (boom) { sh.life = -1; this.splat(sh.x, sh.z, w.glow || w.color, 16); }
    }
    compact(this.shots, (sh) => sh.life > 0);
    for (const sh of this.bshots) {
      sh.life -= dt; sh.x += sh.vx * dt; sh.z += sh.vz * dt; let boom = sh.life <= 0;
      if (!this.myOut && Math.hypot(st.x - sh.x, st.z - sh.z) < CAR_R + 1.0) { this.hurtMe(sh.by); boom = true; }
      if (!boom) { const px = sh.x - WALL.cx, pz = sh.z - WALL.cz; if (Math.abs(px) > WALL.hx - 1 || Math.abs(pz) > WALL.hz - 1) boom = true; for (const k of COLS) { const ex = k.x2 - k.x, ez = k.z2 - k.z, L2 = ex * ex + ez * ez, t = L2 ? Math.max(0, Math.min(1, ((sh.x - k.x) * ex + (sh.z - k.z) * ez) / L2)) : 0; if (Math.hypot(sh.x - (k.x + ex * t), sh.z - (k.z + ez * t)) < k.r + 0.6) boom = true; } }
      if (boom) { sh.life = -1; this.splat(sh.x, sh.z, '#ff9ad9', 12); }
    }
    compact(this.bshots, (sh) => sh.life > 0);
    // bots
    for (const b of this.bots) {
      if (b.out) { b.vx = b.vz = 0; b.rT -= dt; if (b.rT <= 0) this.respawnBot(b); continue; }
      b.wpT += dt; b.slow = Math.max(0, b.slow - dt); b.freeze = Math.max(0, b.freeze - dt);
      if (b.freeze > 0) { b.vx *= Math.exp(-10 * dt); b.vz *= Math.exp(-10 * dt); b.x += b.vx * dt; b.z += b.vz * dt; this.collide(b, CAR_R); }
      else {
        if (b.spin > 0) { b.spin -= dt; b.h += 9 * dt * b.dir; }
        else {
          // steer to the waypoint, pushed away from props and walls that are close ahead
          let tx = b.wp.x - b.x, tz = b.wp.z - b.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
          for (const k of COLS) { const ex = k.x2 - k.x, ez = k.z2 - k.z, L2 = ex * ex + ez * ez, t = L2 ? Math.max(0, Math.min(1, ((b.x - k.x) * ex + (b.z - k.z) * ez) / L2)) : 0, dx = b.x - (k.x + ex * t), dz = b.z - (k.z + ez * t), d = Math.hypot(dx, dz) - k.r; if (d < 9 && d > 0) { const w = (1 - d / 9) * 1.6; tx += dx / (d + k.r) * w; tz += dz / (d + k.r) * w; } }
          { const mx = WALL.hx - 9, mz = WALL.hz - 9, px = b.x - WALL.cx, pz = b.z - WALL.cz; if (px > mx) tx -= (px - mx) / 9; if (px < -mx) tx += (-mx - px) / 9; if (pz > mz) tz -= (pz - mz) / 9; if (pz < -mz) tz += (-mz - pz) / 9; }
          const th = Math.atan2(tx, tz); let dh = th - b.h; while (dh > Math.PI) dh -= 6.283; while (dh < -Math.PI) dh += 6.283; b.h += Math.max(-2.4 * dt, Math.min(2.4 * dt, dh));
        }
        const sp = (b.spin > 0 ? 2 : 15) * (b.slow > 0 ? 0.45 : 1), k = Math.min(1, dt * 2.5);
        b.vx += (Math.sin(b.h) * sp - b.vx) * k; b.vz += (Math.cos(b.h) * sp - b.vz) * k; b.x += b.vx * dt; b.z += b.vz * dt;
        const r = this.collide(b, CAR_R); if (r.hit > 3 || b.wpT > 9 || Math.hypot(b.wp.x - b.x, b.wp.z - b.z) < 6) this.pickWp(b);
        b.stuck = Math.hypot(b.vx, b.vz) < 2 && b.spin <= 0 ? b.stuck + dt : 0; if (b.stuck > 0.9) { this.pickWp(b); b.stuck = 0; b.h += (Math.random() < 0.5 ? -1 : 1) * 2.2; }
      }
      if (COMBAT && !this.myOut && b.freeze <= 0 && b.spin <= 0 && !this.over) {
        b.atT -= dt;
        if (b.atT <= 0) { const ax = st.x - b.x, az = st.z - b.z, ad = Math.hypot(ax, az); let da = Math.atan2(ax, az) - b.h; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283;
          if (ad < 42 && Math.abs(da) < 0.45) { const a = Math.atan2(ax, az) + (Math.random() - 0.5) * 0.16; this.bshots.push({ x: b.x + Math.sin(a) * CAR_R * 1.6, z: b.z + Math.cos(a) * CAR_R * 1.6, vx: Math.sin(a) * 40, vz: Math.cos(a) * 40, life: 1.4, by: b }); b.atT = 3.5 + Math.random() * 3; } else b.atT = 0.4; }
      }
      // car vs car
      const dx = st.x - b.x, dz = st.z - b.z, rr = CAR_R * 1.9, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001, nx = dx / d, nz = dz / d; st.x += nx * (rr - d) * 0.6; st.z += nz * (rr - d) * 0.6; b.x -= nx * (rr - d) * 0.4; b.z -= nz * (rr - d) * 0.4;
        const vrel = (st.vx - b.vx) * nx + (st.vz - b.vz) * nz;
        if (vrel < 0) { const j = -1.5 * vrel * 0.5, sk = this.shield > 0 ? 1.6 : 1; st.vx += nx * j * sk; st.vz += nz * j * sk; b.vx -= nx * j; b.vz -= nz * j; if (-vrel > 7) { this.hurtMe(b); this.hurtBot(b); } if (-vrel > 6) { this.shake = Math.min(1, -vrel / 20); this.splat((st.x + b.x) / 2, (st.z + b.z) / 2, 'rgb(255,200,80)', 8); } } }
    }
  }
  /* point-to-go: the stick (or the arrow keys / WASD) gives a world direction. The car turns toward it by itself (turn rate limited and
     slower at speed, so it cannot spin out), throttles by itself, brakes when released, slides a little on sharp turns, and backs
     off by itself when it is pushed against something. R / Q = manual reverse (the rear points toward the stick). */
  splitInput(st, vf, dt) {
    let sx = 0, act = false, mag = 0;
    if (stick.on) { mag = Math.min(1, Math.hypot(stick.x, stick.y)); act = mag > 0.15; sx = Math.max(-1, Math.min(1, stick.x * 1.5)); if (Math.abs(stick.y) > 0.1) this.splitFwd = stick.y < 0; }
    else { act = keys.gas || keys.brake; mag = act ? 1 : 0; sx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); if (keys.gas && !keys.brake) this.splitFwd = true; else if (keys.brake && !keys.gas) this.splitFwd = false; }
    if (this.autoRev > 0) this.autoRev -= dt;
    const fwd = this.splitFwd !== false && !(this.autoRev > 0), sp = Math.hypot(st.vx, st.vz); let tv = 0, yawT = 0, drift = false;
    if (act) {
      const sc = Math.max(0, Math.min(1, (mag - 0.15) / 0.5)), wmax = 5.0 - 2.8 * Math.min(1, sp / MAX_SPEED), pivot = 0.35 + 0.65 * Math.min(1, sp / 6);
      yawT = -sx * wmax * pivot * (fwd ? 1 : -0.8);
      if (fwd) { tv = MAX_SPEED * (0.3 + 0.7 * sc) * (1 - 0.3 * Math.abs(sx) * Math.min(1, sp / MAX_SPEED)); if (vf < -1) tv = 0; drift = Math.abs(sx) > 0.8 && sp > 16; }
      else { tv = -9 * (0.5 + 0.5 * sc); if (vf > 1) tv = 0; }   // changing direction: brake to a near stop first
      if (fwd && tv > 8 && sp < 2.5) { this.blockT = (this.blockT || 0) + dt; if (this.blockT > 0.5) { this.autoRev = 0.8; this.blockT = 0; } } else if (this.autoRev <= 0) this.blockT = 0;   // pushed against something: back off by itself
    } else this.blockT = 0;
    if (false) {
    }
    return { act, tv, yawT, drift };
  }
  pointInput(st, vf, dt) {
    if (SPLIT) return this.splitInput(st, vf, dt);
    let dx = 0, dz = 0, mag = 0;
    if (stick.on) { dx = stick.x; dz = stick.y; mag = Math.min(1, Math.hypot(dx, dz)); }
    else { dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); dz = (keys.brake ? 1 : 0) - (keys.gas ? 1 : 0); mag = dx || dz ? 1 : 0; }
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const act = mag > 0.15, sp = Math.hypot(st.vx, st.vz); let tv = 0, yawT = 0, drift = false;
    if (this.autoRev > 0) this.autoRev -= dt;
    if (act) {
      const th = Math.atan2(dx, dz), man = reverse, back = man || this.autoRev > 0, headT = man ? th + Math.PI : th;
      const e = Math.atan2(Math.sin(headT - st.h), Math.cos(headT - st.h)), a = Math.abs(e);
      const wmax = 5.2 - 3.0 * Math.min(1, sp / MAX_SPEED), pivot = 0.45 + 0.55 * Math.min(1, sp / 6);
      yawT = Math.max(-wmax, Math.min(wmax, e * 5)) * pivot;
      const sc = Math.max(0, Math.min(1, (mag - 0.15) / 0.5)), align = a < 0.5 ? 1 : Math.max(0.3, 1 - (a - 0.5) / 2.2);
      if (back) tv = -9 * (man ? 0.5 + 0.5 * sc : 1) * (man ? align : 1); else tv = MAX_SPEED * (0.3 + 0.7 * sc) * align;
      if (!back && tv > 8 && sp < 2.5) { this.blockT = (this.blockT || 0) + dt; if (this.blockT > 0.5) { this.autoRev = 0.8; this.blockT = 0; } } else this.blockT = 0;
      drift = !back && a > 1.0 && sp > 15;
    } else this.blockT = 0;
    return { act, tv, yawT, drift };
  }
  physics_unused() {}
  physics(dt) {
    const st = this.st, fx = Math.sin(st.h), fz = Math.cos(st.h), rx = Math.cos(st.h), rz = -Math.sin(st.h);
    let vf = st.vx * fx + st.vz * fz, vl = st.vx * rx + st.vz * rz;
    const boosting = (keys.boost || this.nitroBoost > 0) && (this.nitro > 0.02 || this.nitroBoost > 0) && vf > -2; this.boostK += ((boosting ? 1 : 0) - this.boostK) * Math.min(1, dt * 8);
    this.nitro = Math.max(0, Math.min(1, this.nitro + (boosting && this.nitroBoost <= 0 ? -0.22 : boosting ? 0 : 0.12) * dt));
    let kt = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    if (!POINT && stick.on) { if (stick.mag > 0.12) { let df = Math.atan2(stick.x, stick.y) - st.h + (reverse ? Math.PI : 0); df = Math.atan2(Math.sin(df), Math.cos(df)); kt = Math.max(-1, Math.min(1, df * 2.6)) * (reverse ? -1 : 1); } keys.gas = !reverse && stick.mag > 0.2; keys.brake = reverse && stick.mag > 0.2; } else if (!POINT && this.touchGas) keys.gas = false;
    this.touchGas = stick.on;
    const accelK = 1 + this.boostK * 0.9, maxK = 1 + this.boostK * 0.35;
    let hb = keys.hand, pm = null;
    if (POINT) {
      pm = this.pointInput(st, vf, dt); let tv = pm.tv * (1 + this.boostK * 0.35); if (boosting && !pm.act) tv = MAX_SPEED * maxK;
      const d = tv - vf; if (d > 0) vf += Math.min(d, (vf < 0 ? BRAKE : ACCEL * accelK) * dt); else vf += Math.max(d, -(tv < 0 ? ACCEL * 0.9 : BRAKE * (pm.act ? 0.6 : 0.8)) * dt);
      vf = Math.max(vf, -MAX_SPEED * 0.35); if (!pm.act && !boosting && Math.abs(vf) < 0.4) vf = 0; hb = hb || pm.drift;
      st.steer = pm.yawT / MAX_YAW; st.yaw += (pm.yawT - st.yaw) * Math.min(1, dt * 12); st.h += st.yaw * dt;
    } else {
    if (keys.gas || boosting) vf += (vf < 0 ? BRAKE : ACCEL * accelK * (1 - Math.max(0, vf) / (MAX_SPEED * maxK * 1.08))) * dt;
    else if (keys.brake) vf -= (vf > 0.5 ? BRAKE : ACCEL * 0.6) * dt;
    vf = Math.max(vf, -MAX_SPEED * 0.35); vf *= Math.exp(-(keys.gas ? DRAG * 0.6 : DRAG * 1.4) * dt);
    if (!keys.gas && !keys.brake && Math.abs(vf) < 0.4) vf = 0;
    const target = this.oilT > 0 ? this.oilDir * 1.6 : kt;
    st.steer += (target - st.steer) * Math.min(1, dt * 9);
    const speedK = this.oilT > 0 ? 1 : Math.min(1, Math.abs(vf) / 7) * (vf < 0 ? -1 : 1); hb = keys.hand;
    const yawT = st.steer * MAX_YAW * speedK * (hb ? 1.35 : 1) * (1 - Math.min(0.35, Math.abs(vf) / MAX_SPEED * 0.3));
    st.yaw += (yawT - st.yaw) * Math.min(1, dt * 10); st.h += st.yaw * dt;
    }
    vl *= Math.exp(-(hb ? GRIP_HAND : this.oilT > 0 ? 0.35 : POINT ? GRIP * 1.4 : GRIP) * dt); if (hb) vf *= Math.exp(-0.5 * dt);
    const nfx = Math.sin(st.h), nfz = Math.cos(st.h), nrx = Math.cos(st.h), nrz = -Math.sin(st.h);
    const wx = vf * fx + vl * rx, wz = vf * fz + vl * rz, keep = hb ? 0.92 : 0.55;
    st.vx = wx * keep + (vf * nfx + vl * nrx) * (1 - keep); st.vz = wz * keep + (vf * nfz + vl * nrz) * (1 - keep);
    st.x += st.vx * dt; st.z += st.vz * dt;
    let hit = 0; this.hitPt = null; { const r = this.collide(st, CAR_R); hit = r.hit; this.hitPt = r.pt; }
    this.world(st, dt, hit);
    for (const o of this.obs) {
      const dx = st.x - o.x, dz = st.z - o.z, rr = CAR_R + o.r, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001, nx = dx / d, nz = dz / d, vn = st.vx * nx + st.vz * nz;
        st.x += nx * (rr - d); st.z += nz * (rr - d);
        if (vn < 0) { hit = Math.max(hit, -vn); this.hitPt = { x: o.x + nx * o.r, z: o.z + nz * o.r }; const b = o.light ? 0.15 : 0.4; st.vx -= (1 + b) * vn * nx; st.vz -= (1 + b) * vn * nz; if (!o.fixed) { o.wob = Math.min(1, -vn / 14); o.dx = -nx; o.dz = -nz; } if (o.light) { st.vx *= 0.97; st.vz *= 0.97; } }
      }
    }
    if (hit > 6) { this.shake = Math.min(1, hit / 22); this.spark(this.hitPt || { x: st.x, z: st.z }, Math.min(1, hit / 18)); }
    st.slip = Math.abs(vl); this.vf = vf;
    if ((Math.abs(vl) > 3.0 || (keys.brake && vf > 10)) && Math.hypot(st.vx, st.vz) > 5) for (const sd of [-0.95, 0.95]) { this.skids.push({ x: st.x - nfx * 1.2 * CS + nrx * sd * CS, z: st.z - nfz * 1.2 * CS + nrz * sd * CS, a: 1 }); if (this.skids.length > 450) this.skids.shift(); }
    if ((Math.abs(vl) > 3.2 || (keys.brake && vf > 8)) && Math.hypot(st.vx, st.vz) > 6 && Math.random() < dt * 70) {
      const side = (Math.random() < 0.5 ? -1 : 1) * 1.0;
      this.dust.push({ x: st.x - nfx * 1.2 * CS + nrx * side * CS, z: st.z - nfz * 1.2 * CS + nrz * side * CS, y: 0.2, vx: -st.vx * 0.1 + (Math.random() - 0.5), vz: -st.vz * 0.1 + (Math.random() - 0.5), life: 1, r: 0.5 + Math.min(1.2, Math.abs(vl) / 7) * 0.5 });
      if (this.dust.length > 120) this.dust.shift();
    }
    if (this.boostK > 0.35 && Math.random() < dt * 110) for (const sx of [-0.55, 0.55]) this.sparks.push({ x: st.x - nfx * 2.1 * CS + nrx * sx * CS, z: st.z - nfz * 2.1 * CS + nrz * sx * CS, vx: -st.vx * 0.25 - nfx * 9 + (Math.random() - 0.5) * 3, vz: -st.vz * 0.25 - nfz * 9 + (Math.random() - 0.5) * 3, life: 0.65, c: `rgb(255,${130 + Math.random() * 100 | 0},40)` });
  }
  spark(p, k) {
    this.rings.push({ x: p.x, z: p.z, life: 1, k });
    for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283, v = 3 + Math.random() * 8 * (0.5 + k); this.sparks.push({ x: p.x, z: p.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, life: 1, c: i % 2 ? 'rgb(255,240,210)' : 'rgb(255,190,110)' }); }
    this._spark(p, k);
  }
  _spark(p, k) { for (let i = 0; i < 6 + k * 10; i++) { const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9 * (0.5 + k); this.sparks.push({ x: p.x, z: p.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, life: 1 }); } if (this.sparks.length > 90) this.sparks.splice(0, this.sparks.length - 90); }
  /* boost flame, drawn in the car's own (rotated) space; the car's rear is the top of the sprite */
  flame(S) {
    const g = this.g, k = this.boostK; if (k < 0.03) return;
    const t = performance.now() * 0.03, len = (1.6 + 1.6 * k + Math.sin(t) * 0.25 + Math.random() * 0.25) * S;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const sx of [-0.55, 0.55]) {
      const x = sx * S, y0 = -1.85 * S;
      for (const [w, l, c] of [[0.42, 1, 'rgba(255,90,20,.55)'], [0.28, 0.72, 'rgba(255,190,40,.8)'], [0.14, 0.45, 'rgba(255,255,230,.95)']]) {
        g.fillStyle = c; g.beginPath(); g.moveTo(x - w * S, y0); g.quadraticCurveTo(x, y0 - len * l * 1.15, x + w * S, y0); g.closePath(); g.fill();
      }
    }
    g.restore();
  }
  drawSprite(key, x, z, heading, imOv) {
    const a = ASSETS[key], im = imOv || this.img[key], g = this.g, S = this.S;
    g.save(); g.translate(this.px(x), this.py(z)); g.scale(1, K);
    if (im) {
      const k = (S / a.ppm) * (a.scale || 1) * (key === 'car' ? CS : 1), w = im.width * k, h = im.height * k;
      if (a.mode === 'rotate') g.rotate(-heading);   // heading grows counter-clockwise on screen, canvas rotation is clockwise
      if (key === 'car' && !imOv) { const ln = this.lean || 0, pt = this.pitch || 0, tt = performance.now() * 0.05; g.translate(ln * 0.16 * S * CS, 0); g.rotate(ln * 0.07); g.scale(1 + Math.abs(ln) * 0.03, 1 + pt * 0.025 + Math.sin(tt) * 0.004 * (this.spd || 0)); }   // body lean in turns, nose dip / squat, engine buzz
      if (key === 'car' && !imOv) this.flame(S * CS);
      if (key === 'car' && !imOv) { g.shadowColor = 'rgba(255,255,255,.95)'; g.shadowBlur = 9; }
      g.drawImage(im, -w * a.ax, -h * a.ay, w, h);
    } else this.prop(key, S);
    g.restore();
  }
  /* top-down placeholder props drawn in code */
  prop(type, S) {
    const g = this.g;
    const ring = (r, fill, stroke, lw) => { g.beginPath(); g.arc(0, 0, r * S, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw * S; g.stroke(); } };
    if (type === 'pillar') { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; g.lineTo(Math.cos(a) * 2.3 * S, Math.sin(a) * 2.3 * S); } g.closePath(); g.fillStyle = '#c9c3ff'; g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 0.4 * S; g.stroke(); ring(1.3, '#b5adf5', null); }
    else if (type === 'cone') { g.fillStyle = '#ff5d2e'; g.fillRect(-0.55 * S, -0.55 * S, 1.1 * S, 1.1 * S); ring(0.42, '#ff7a45'); ring(0.22, '#ffffff'); ring(0.12, '#ff5d2e'); }
    else { const c = type === 'barrel_teal' ? '#00b4d8' : '#ff8c1a'; ring(1.05, c, '#ffffff', 0.18); ring(0.62, null, 'rgba(255,255,255,.55)', 0.1); ring(0.2, 'rgba(255,255,255,.7)'); }
  }
  px(x) { return (x - this.cam.x) * this.S + this.W / 2; }
  py(z) { return (z - this.cam.z) * this.S * K + this.H / 2; }
  shadow(x, z, r, alpha = 0.28, ry = r, rot = 0) { const g = this.g; g.fillStyle = `rgba(20,10,60,${alpha})`; g.beginPath(); g.ellipse(this.px(x) + r * this.S * 0.12, this.py(z) + r * this.S * K * 0.08, r * this.S, ry * this.S * K, rot, 0, Math.PI * 2); g.fill(); }
  draw(dt) {
    const S0 = this.S; if (!params.has('overview')) this.S = S0 * (1 - 0.08 * this.boostK - 0.05 * (this.spd || 0));
    const g = this.g, S = this.S, st = this.st, W = this.W, H = this.H;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // camera: follow with look-ahead along the direction of travel, smooth
    const spdN = Math.min(1, Math.hypot(st.vx, st.vz) / MAX_SPEED);
    const tx = st.x + Math.sin(st.h) * (1.5 + spdN * 4), tz = st.z + Math.cos(st.h) * (1.5 + spdN * 4);
    if (params.has('overview')) { this.cam.x = 0; this.cam.z = 0; } else this.cam.x += (tx - this.cam.x) * (1 - Math.exp(-dt * 4)); if (!params.has('overview')) this.cam.z += (tz - this.cam.z) * (1 - Math.exp(-dt * 4));
    this.shake *= Math.exp(-dt * 6);
    { const vf = this.vf || 0, sp2 = Math.hypot(st.vx, st.vz), lt = Math.max(-1, Math.min(1, st.yaw * Math.abs(vf) / 40)), ac = (vf - (this._pvf ?? vf)) / Math.max(dt, 0.001); this._pvf = vf;
      this.lean = (this.lean || 0) + (lt - (this.lean || 0)) * Math.min(1, dt * 7); this.pitch = (this.pitch || 0) + (Math.max(-1, Math.min(1, ac / 40)) - (this.pitch || 0)) * Math.min(1, dt * 6); this.spd = Math.min(1, sp2 / MAX_SPEED); }
    const sk = this.shake + this.boostK * 0.12 + (this.spd > 0.7 ? (this.spd - 0.7) * 0.06 : 0), shx = (Math.random() - 0.5) * sk * 18, shy = (Math.random() - 0.5) * sk * 14;
    g.save(); g.translate(W / 2 + shx, H / 2 + shy); g.rotate((Math.random() - 0.5) * sk * 0.035); g.translate(-W / 2, -H / 2);
    // grass (tiled in screen space, moves with the camera so it never shows an edge)
    g.save(); g.translate(-(this.cam.x * S) % 256, -(this.cam.z * S * K) % 256); g.fillStyle = this.grassPat; g.fillRect(-256, -256, W + 512, H + 512); g.restore();
    // floor, squashed by K
    g.save(); g.translate(this.px(0), this.py(0)); g.scale(S * FLOOR_M / this.floor.width, S * K * FLOOR_M / this.floor.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(this.floor, -this.floor.width / 2, -this.floor.height / 2); g.restore();
    if (this.img.platform) { const pw = 300 * MPP * S; g.save(); g.translate(this.px(WALL.cx), this.py(WALL.cz)); g.scale(1, K); g.imageSmoothingQuality = 'high'; g.drawImage(this.img.platform, -pw / 2, -pw / 2, pw, pw); g.restore(); }
    for (const p of PROPS) { // soft shadow first, then the sprite
      if (p.type === 'ramp') continue;
      const im = this.img.obst[p.type], w = im.width * p.sc * this.S, h = im.height * p.sc * this.S, B = 4000, d = this.dpr;
      g.save(); g.translate(this.px(p.x) - B, this.py(p.z)); g.scale(1, K); g.rotate(p.rot);
      g.shadowColor = 'rgba(40,15,50,0.42)'; g.shadowBlur = Math.max(6, this.S * 0.55) * d; g.shadowOffsetX = (B + 0.5 * this.S) * d; g.shadowOffsetY = 0.8 * this.S * K * d;
      g.drawImage(im, -w / 2, -h * p.ay, w, h); g.restore();
    }
    for (const p of PROPS) { const im = this.img.obst[p.type], w = im.width * p.sc * this.S, h = im.height * p.sc * this.S; g.save(); g.translate(this.px(p.x), this.py(p.z)); g.scale(1, K); g.rotate(p.rot); g.imageSmoothingQuality = 'high'; g.drawImage(im, -w / 2, -h * p.ay, w, h); g.restore(); }
    // pickup pads: one look for all. A golden mystery orb on a glass dish; what it gives is revealed when collected.
    { const tt = performance.now() / 1000; for (const p of PADS) { const bob = Math.sin(tt * 3 + p.x), R = 1.9 * S; g.save(); g.translate(this.px(p.x), this.py(p.z)); g.scale(1, K);
        const gl = g.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 1.5); gl.addColorStop(0, '#ffd23faa'); gl.addColorStop(1, '#ffd23f00'); g.fillStyle = gl; g.beginPath(); g.arc(0, 0, R * 1.5, 0, 6.283); g.fill();
        g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(0, 0, R * 1.12, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.14 * S; g.stroke();
        if (p.t <= 0) { const rr = R * 0.92 * (1 + 0.04 * bob), up = (0.35 + 0.12 * bob) * S;
          g.fillStyle = 'rgba(30,10,50,.3)'; g.beginPath(); g.ellipse(0.2 * S, 0.2 * S, rr * 0.9, rr * 0.9, 0, 0, 6.283); g.fill();
          if (this.img.orb) { g.drawImage(this.img.orb, -rr * 1.1, -up - rr * 1.1, rr * 2.2, rr * 2.2); } else {
          const og = g.createRadialGradient(-rr * 0.3, -rr * 0.3 - up, rr * 0.1, 0, -up, rr); og.addColorStop(0, '#fff6c8'); og.addColorStop(0.45, '#ffc933'); og.addColorStop(1, '#e08a00');
          g.fillStyle = og; g.beginPath(); g.arc(0, -up, rr, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 0.12 * S; g.stroke();
          g.fillStyle = '#7a3f00'; g.font = '900 ' + Math.round(rr * 1.25) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, -up + rr * 0.06); } }
        g.restore(); } }
    // chocolate traps
    for (const o of this.oils) { g.save(); g.translate(this.px(o.x), this.py(o.z)); g.scale(1, K); g.globalAlpha = Math.min(1, o.life / 2) * 0.95; const R = o.r * S;
      const gr = g.createRadialGradient(-R * 0.25, -R * 0.25, 2, 0, 0, R); gr.addColorStop(0, '#a5642f'); gr.addColorStop(0.6, '#6b3a1a'); gr.addColorStop(1, '#4a250f');
      g.fillStyle = gr; g.beginPath(); for (let i = 0; i <= 64; i++) { const an = i / 64 * 6.283, rr = R * (1 + 0.07 * Math.sin(an * 3 + o.x) + 0.03 * Math.sin(an * 5 + o.z)); g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.fill();
      g.strokeStyle = 'rgba(255,200,140,.35)'; g.lineWidth = 0.12 * S; g.stroke();
      g.fillStyle = 'rgba(255,235,205,.5)'; g.beginPath(); g.ellipse(-R * 0.35, -R * 0.35, R * 0.28, R * 0.11, -0.7, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(R * 0.2, R * 0.28, R * 0.1, R * 0.05, -0.2, 0, 6.283); g.fill(); g.restore(); }
    if (params.has('colliders')) { g.strokeStyle = 'red'; g.lineWidth = 2; for (const c of COLS) { for (const [x, z] of [[c.x, c.z], [c.x2, c.z2]]) { g.beginPath(); g.ellipse(this.px(x), this.py(z), c.r * S, c.r * S * K, 0, 0, 6.283); g.stroke(); } g.beginPath(); g.moveTo(this.px(c.x), this.py(c.z)); g.lineTo(this.px(c.x2), this.py(c.z2)); g.stroke(); }
      g.strokeStyle = 'cyan'; g.strokeRect(this.px(WALL.cx - WALL.hx), this.py(WALL.cz - WALL.hz), 2 * WALL.hx * S, 2 * WALL.hz * S * K); }
    for (const s2 of this.skids) { s2.a -= dt * 0.06; }
    compact(this.skids, (s2) => s2.a > 0);
    g.fillStyle = 'rgba(15,15,50,1)';
    for (const s2 of this.skids) { g.globalAlpha = Math.min(0.4, s2.a * 0.4); g.beginPath(); g.ellipse(this.px(s2.x), this.py(s2.z), 0.24 * CS * S, 0.24 * CS * S * K, 0, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    // y-sorted sprites
    const list = this.obs.map((o) => ({ z: o.z, o })); list.push({ z: st.z, car: true }); for (const b of this.bots) list.push({ z: b.z, bot: b }); list.sort((a, b) => a.z - b.z);
    for (const it of list) {
      if (it.car) {
        if (this.boostK > 0.03) { const k = this.boostK, fx = Math.sin(st.h), fz = Math.cos(st.h); g.save(); g.globalCompositeOperation = 'lighter'; for (const [ox, oz, rad, al] of [[0, 0, 3.2, 0.32], [-fx * 2.3 * CS, -fz * 2.3 * CS, 3.8, 0.5]]) { const cx = this.px(st.x + ox), cy = this.py(st.z + oz), R = rad * CS * S * 0.62, gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, `rgba(255,190,70,${al * k})`); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, R, R * K, 0, 0, 6.283); g.fill(); } g.restore(); }
        this.shadowCar(st.x, st.z, st.h, this.carImg || this.img.car);
        this.drawSprite('car', st.x, st.z, st.h, this.carImg || undefined);
        if (this.shield > 0 && (this.shield > 1.5 || Math.sin(performance.now() * 0.03) > 0)) { const R = CAR_R * 1.75 * S; g.save(); g.translate(this.px(st.x), this.py(st.z)); g.scale(1, K); const gr = g.createRadialGradient(0, 0, R * 0.4, 0, 0, R); gr.addColorStop(0, 'rgba(120,210,255,.08)'); gr.addColorStop(1, 'rgba(120,210,255,.45)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * (1 + Math.sin(performance.now() * 0.008) * 0.03), 0, 6.283); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.14 * S; g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-R * 0.4, -R * 0.45, R * 0.18, R * 0.09, -0.7, 0, 6.283); g.fill(); g.restore(); }
      } else if (it.bot) {
        const b = it.bot; this.shadowCar(b.x, b.z, b.h, b.img); this.drawSprite('car', b.x, b.z, b.h, b.img);
        if (COMBAT) { g.save(); g.translate(this.px(b.x), this.py(b.z)); g.scale(1, K);
          if (b.out) { g.fillStyle = 'rgba(25,25,25,.5)'; g.beginPath(); g.arc(0, 0, CAR_R * 1.15 * S, 0, 6.283); g.fill(); const tt = performance.now() / 400; for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(70,70,70,' + (0.35 - i * 0.08) + ')'; g.beginPath(); g.arc(Math.sin(tt + i) * 0.5 * S, -(1.2 + ((tt * 1.3 + i * 0.7) % 2)) * S, (0.7 + i * 0.25) * S, 0, 6.283); g.fill(); } }
          else { for (let i = 0; i < HP_MAX; i++) { g.fillStyle = i < b.hp ? '#ff4d6d' : 'rgba(0,0,0,.4)'; g.beginPath(); g.arc((i - 1) * 1.0 * S, -CAR_R * 1.7 * S, 0.34 * S, 0, 6.283); g.fill(); } }
          g.restore(); }
        if (b.slow > 0) { g.save(); g.translate(this.px(b.x), this.py(b.z)); g.scale(1, K); g.fillStyle = 'rgba(255,110,200,.35)'; g.beginPath(); g.arc(0, 0, CAR_R * 1.3 * S, 0, 6.283); g.fill(); g.restore(); }
        if (b.freeze > 0) { g.save(); g.translate(this.px(b.x), this.py(b.z)); g.scale(1, K); g.fillStyle = 'rgba(150,225,255,.5)'; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 0.14 * S; g.beginPath(); g.arc(0, 0, CAR_R * 1.35 * S, 0, 6.283); g.fill(); g.stroke(); g.restore(); }
        if (b.spin > 0) { const tt = performance.now() / 150; g.fillStyle = '#ffe14d'; for (let i = 0; i < 3; i++) { const an = tt + i * 2.09; g.beginPath(); g.arc(this.px(b.x) + Math.cos(an) * 1.8 * S, this.py(b.z) - 2.2 * S + Math.sin(an) * 0.5 * S, 0.35 * S, 0, 6.283); g.fill(); } }
      } else {
        const o = it.o; if (o.wob > 0.002) o.wob *= Math.exp(-dt * 4.2);
        const sh = o.type === 'cone' ? 0.7 : o.type === 'pillar' ? 2.3 : 1.15; this.shadow(o.x, o.z, sh, 0.22);
        const w = Math.sin(performance.now() * 0.03) * o.wob * 0.18;
        g.save(); g.translate(this.px(o.x), this.py(o.z)); g.rotate((o.dx || 0) * w); g.translate(-this.px(o.x), -this.py(o.z));
        this.drawSprite(o.type, o.x, o.z, 0); g.restore();
      }
    }
    for (const sh of this.shots) { const w = CONFIG.weapons[sh.id]; g.fillStyle = 'rgba(20,10,50,.28)'; g.beginPath(); g.ellipse(this.px(sh.x) + 0.3 * S, this.py(sh.z) + 0.15 * S, 0.8 * S, 0.5 * S * K, 0, 0, 6.283); g.fill(); g.save(); g.shadowColor = w.glow; g.shadowBlur = 16; g.fillStyle = w.color; g.beginPath(); g.arc(this.px(sh.x), this.py(sh.z) - 0.9 * S, 0.8 * S, 0, 6.283); g.fill(); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(this.px(sh.x) - 0.25 * S, this.py(sh.z) - 1.15 * S, 0.25 * S, 0, 6.283); g.fill(); g.restore(); }
    for (const d of this.dust) { d.life -= dt * 0.85; d.x += d.vx * dt; d.z += d.vz * dt; d.y += dt * 0.9; d.r *= 1 + dt * 1.5; }
    compact(this.dust, (d) => d.life > 0);
    for (const d of this.dust) { const cx = this.px(d.x), cy = this.py(d.z) - d.y * S * 0.66, R = d.r * S * 1.05, al = d.life * Math.min(1, (1 - d.life) * 7 + 0.25) * 0.5, gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, `rgba(250,250,255,${al})`); gr.addColorStop(0.6, `rgba(238,240,255,${al * 0.55})`); gr.addColorStop(1, 'rgba(235,238,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill(); }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const p of this.sparks) { p.life -= dt * 2.4; p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 2; p.vz *= 1 - dt * 2; }
    compact(this.sparks, (p) => p.life > 0);
    for (const p of this.sparks) { g.globalAlpha = p.c ? Math.max(0, p.life) : 1; g.strokeStyle = p.c || `rgba(255,${180 + 60 * p.life | 0},60,${p.life})`; g.lineWidth = Math.max(1.5, 0.12 * S * p.life); g.beginPath(); g.moveTo(this.px(p.x), this.py(p.z)); g.lineTo(this.px(p.x - p.vx * 0.04), this.py(p.z - p.vz * 0.04)); g.stroke(); }
    for (const r of this.rings) { r.life -= dt * 2.6; } compact(this.rings, (r) => r.life > 0);
    for (const r of this.rings) { const rad = (0.6 + (1 - r.life) * (2.2 + 3.6 * r.k)) * S; g.globalAlpha = Math.max(0, r.life) * 0.9; g.strokeStyle = r.c || 'rgb(255,238,195)'; g.lineWidth = Math.max(1.5, 0.4 * S * r.life); g.beginPath(); g.ellipse(this.px(r.x), this.py(r.z), rad, rad * K, 0, 0, 6.283); g.stroke(); if (r.life > 0.7) { g.fillStyle = r.c || 'rgb(255,250,225)'; g.globalAlpha = (r.life - 0.7) * 2.2; g.beginPath(); g.ellipse(this.px(r.x), this.py(r.z), rad * 0.7, rad * 0.7 * K, 0, 0, 6.283); g.fill(); } }
    g.globalAlpha = 1; g.restore();
    g.restore();
    this.S = S0;
    if (this.boostK > 0.04) { const k = this.boostK, cx = W / 2, cy = H / 2, t = performance.now() / 1000; g.save(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const vg = g.createRadialGradient(cx, cy, Math.min(W, H) * 0.35, cx, cy, Math.hypot(W, H) * 0.55); vg.addColorStop(0, 'rgba(255,140,30,0)'); vg.addColorStop(1, `rgba(255,120,20,${0.3 * k})`); g.fillStyle = vg; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,235,200,${0.2 * k})`; g.lineWidth = 2; g.lineCap = 'round';
      for (let i = 0; i < 22; i++) { const an = i / 22 * 6.283 + Math.sin(i * 12.9) * 0.2, f = (t * 2.4 + i * 0.37) % 1, r1 = (0.42 + f * 0.55) * Math.min(W, H), r2 = r1 + 0.16 * Math.min(W, H) * k; g.beginPath(); g.moveTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1 * 0.8); g.lineTo(cx + Math.cos(an) * r2, cy + Math.sin(an) * r2 * 0.8); g.stroke(); }
      g.restore(); }
    { const q = document.getElementById('queue'); if (q) { const sig = this.queue.join(',') + '|' + this.sel; if (sig !== this._qsig) { this._qsig = sig; q.innerHTML = ''; for (let n = 0; n < CONFIG.queueMax; n++) { const d = document.createElement('div'); d.className = 'slot' + (n === this.sel && this.queue[n] ? ' sel' : ''); if (this.queue[n]) { const im = new Image(); im.src = itemIcon(this.queue[n]); d.appendChild(im); } q.appendChild(d); } } }
      { const tm = document.getElementById('timer'); if (tm && COMBAT) { const s = Math.ceil(this.timeLeft), t = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (tm.textContent !== t) tm.textContent = t; tm.style.display = 'block'; tm.classList.toggle('low', s <= 20); }
      const hpEl = document.getElementById('hp'); if (hpEl && COMBAT) { const t = '\u2665'.repeat(Math.max(0, this.hp)) + '\u2661'.repeat(HP_MAX - Math.max(0, this.hp)); if (hpEl.textContent !== t + ' ' + this.pts + ' hits') hpEl.textContent = t + ' ' + this.pts + ' hits'; hpEl.style.display = 'block'; } }
      const sh = document.getElementById('shieldtag'); if (sh) { const t = this.shield > 0 ? 'Shield ' + this.shield.toFixed(0) + 's' : ''; if (sh.textContent !== t) sh.textContent = t; sh.style.display = t ? 'block' : 'none'; } }
    const fb = document.getElementById('firebtn'); if (fb) fb.style.opacity = this.queue.length ? 1 : 0.5;
    document.getElementById('speed').firstChild.nodeValue = Math.round(Math.hypot(st.vx, st.vz) * 3.6); const nb = document.getElementById('nitro'); if (nb) nb.style.width = (this.nitro * 100).toFixed(0) + '%';
  }
  /* fixed-step physics (120 Hz) + interpolated drawing: the same behaviour on a slow phone and a fast one, and no jitter when frames arrive unevenly */
  snap() { const st = this.st; this.pp = { x: st.x, z: st.z, h: st.h, b: this.bots.map((b) => ({ x: b.x, z: b.z, h: b.h })) }; }
  interp(a) {
    const st = this.st, pp = this.pp, real = { x: st.x, z: st.z, h: st.h, b: this.bots.map((b) => ({ x: b.x, z: b.z, h: b.h })) };
    const lh = (h0, h1) => h0 + Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) * a;
    st.x = pp.x + (real.x - pp.x) * a; st.z = pp.z + (real.z - pp.z) * a; st.h = lh(pp.h, real.h);
    this.bots.forEach((b, i) => { const q = pp.b[i], r = real.b[i]; b.x = q.x + (r.x - q.x) * a; b.z = q.z + (r.z - q.z) * a; b.h = lh(q.h, r.h); });
    return real;
  }
  loop(now) {
    const raw = Math.max(0.0005, (now - this.last) / 1000); this.last = now; const dt = Math.min(0.1, raw), STEP = 1 / 120;
    if (this.hold) { if (!this._hd) { this.draw(0.016); this._hd = true; } requestAnimationFrame(this.loop); return; }
    if (this.over) { requestAnimationFrame(this.loop); return; }
    if (this.quiz) { this.quizTick(raw); this.acc = 0; if (!this._qd) { this.draw(dt); this._qd = true; } requestAnimationFrame(this.loop); return; }
    this.acc += dt; let n = 0; if (!this.pp) this.snap();
    while (this.acc >= STEP && n < 8) { this.snap(); this.physics(STEP); this.acc -= STEP; n++; }
    if (n >= 8) this.acc = 0;
    const real = this.interp(this.acc / STEP);
    this.draw(dt);
    this.st.x = real.x; this.st.z = real.z; this.st.h = real.h; this.bots.forEach((b, i) => { b.x = real.b[i].x; b.z = real.b[i].z; b.h = real.b[i].h; });
    // auto quality: if frames stay slow, draw at a lower pixel ratio
    this._ft = (this._ft || 16) * 0.95 + raw * 1000 * 0.05; this._worst = Math.max((this._worst || 0) * 0.99, raw * 1000);
    if (this._ft > 28 && this.dprCap > 1) { this.slowN = (this.slowN || 0) + 1; if (this.slowN > 60) { this.dprCap = this.dprCap > 1.5 ? 1.5 : 1; this.slowN = 0; this._ft = 16; this.resize(); } } else this.slowN = 0;
    if (params.has('debug') || params.has('fps')) { const e = document.getElementById('fps'); e.style.display = 'block'; e.textContent = Math.round(1000 / this._ft) + ' fps · frame ' + this._ft.toFixed(1) + ' ms · worst ' + this._worst.toFixed(0) + ' ms · steps ' + n + ' · dpr ' + this.dpr; }
    requestAnimationFrame(this.loop);
  }
}

let game;
loadAll().then((img) => {
  window.__caReady = true; const cl = document.getElementById('caload'); if (cl) cl.remove();
  game = new Game(document.getElementById('view'), img); window.__game = game; window.__keys = keys; window.__pads = PADS; window.__cols = COLS;
  if (EMBED) {
    document.documentElement.classList.add('embed');
    window.addEventListener('message', (ev) => {
      if (ev.source !== parent || ev.origin !== location.origin || !ev.data || ev.data.type !== 'car-arena:init') return;
      const pool = fromItems(ev.data.items, ev.data.title, ev.data.pool); game.questions.setPool(pool);
      game.limit = 0;   // no question count ends the round: it ends when the player taps Finish (later: when the last opponent or the player's car is out)
      document.getElementById('finishbtn').onclick = () => { if (!game.over) game.endRound(); };
      parent.postMessage({ type: 'car-arena:started', questions: pool.length }, location.origin);
    });
    parent.postMessage({ type: 'car-arena:ready' }, location.origin);
  }
  if (COMBAT) {
    let pick = 0; try { const v = parseInt(localStorage.getItem('ca-color'), 10); if (v >= 0 && v < PALETTE.length) pick = v; } catch (e) { /* storage blocked */ }
    const dots = document.getElementById('cardots'); dots.innerHTML = '';
    const sel = (i) => { pick = i; game.setCar(i); [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i)); try { localStorage.setItem('ca-color', String(i)); } catch (e) { /* storage blocked */ } };
    const css = ['#19c6c6', '#3a78f2', '#e63946', '#ff8c1a', '#ffd23f', '#9b59d6'];
    PALETTE.forEach((p, i) => { const d = document.createElement('button'); d.className = 'cdot'; d.style.background = css[i]; d.setAttribute('aria-label', p.n); d.onclick = () => sel(i); dots.appendChild(d); });
    const mrow = document.getElementById('mapdots'); mrow.innerHTML = '';
    const mopts = [...MAP_IDS.map((id) => ({ id, n: id === 'candy' ? 'Candy' : 'Strawberry' })), { id: 'random', n: 'Random' }], cur = MAPS_USE[MAP_SAVED] || MAP_SAVED === 'random' ? MAP_SAVED : 'candy';
    mopts.forEach((o) => { const b = document.createElement('button'); b.className = 'mchip m-' + o.id + (o.id === cur ? ' on' : ''); b.textContent = o.n;
      b.onclick = () => { if (o.id === cur && o.id !== 'random') return; try { localStorage.setItem('ca-map', o.id); } catch (e) { /* storage blocked */ } location.reload(); }; mrow.appendChild(b); });
    sel(pick); document.getElementById('startcard').style.display = 'flex';
    document.getElementById('startbtn').onclick = () => { document.getElementById('startcard').style.display = 'none'; game.hold = false; game.last = performance.now(); game.acc = 0; };
  }
  if (params.has('demo')) {
    const t0 = performance.now();
    setInterval(() => { const t = (performance.now() - t0) / 1000; keys.gas = true; keys.brake = false; const s = Math.sin(t * 0.9) + 0.4 * Math.sin(t * 2.3); keys.left = s > 0.25; keys.right = s < -0.25; keys.hand = Math.sin(t * 0.9 + 1.2) > 0.78; }, 50);
  }
});
