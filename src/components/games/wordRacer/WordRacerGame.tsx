import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../GameShell';
import type { ContentItem } from '../../../types';
import { tr } from '../../../i18n/tr';
import { useNavigate } from 'react-router-dom';
import { sfx } from './sfx';

const BASE = `${import.meta.env.BASE_URL}word-racer/`;
const THEMES = [
  { id: 'forest', label: 'Bamboo Forest', icon: '🎋' },
  { id: 'city', label: 'Toy City', icon: '🏙️' },
  { id: 'space', label: 'Space', icon: '🪐' },
  { id: 'egypt', label: 'Egypt Pyramids', icon: '🏺' },
  { id: 'saudi', label: 'Saudi Desert', icon: '🐪' },
  { id: 'candy', label: 'Candy Land', icon: '🍭' },
  { id: 'snow', label: 'Snowy Alps', icon: '🏔️' },
  { id: 'beach', label: 'Red Sea Coast', icon: '🏖️' },
] as const;
const CARS = [
  { id: 'blue', scale: 1 },
  { id: 'red', scale: 1 },
  { id: 'green', scale: 1 },
  { id: 'coupe', scale: 1.05 },
  { id: 'tuktuk', scale: 0.8 },
  { id: 'bus', scale: 0.9 },
  { id: 'truck', scale: 1 },
] as const;
const MAX_Q = 10;
const FLAT_GROUND: string[] = ['saudi', 'candy'];
// new tracks: a dark road that clearly runs away from the car, plus roadside scenery that streams past
const ROADS: Record<string, { road: string; edge: string; hz: number; row: number }> = {
  egypt: { road: '#4d453d', edge: '#f2e6c4', hz: 230, row: 510 },
  saudi: { road: '#4a4540', edge: '#f4ead0', hz: 212, row: 480 },
  candy: { road: '#6a3d28', edge: '#ffd6ea', hz: 240, row: 520 },
  snow: { road: '#4a5364', edge: '#ffffff', hz: 248, row: 540 },
  beach: { road: '#4f4a46', edge: '#f6efd8', hz: 248, row: 540 },
}; // tracks whose bottom edge is busy: use one flat road colour
// Files in public/word-racer carry a numeric prefix (added by the GitHub uploader).
const FILE_NO: Record<string, number> = { 'bg-city': 1, 'bg-forest': 2, 'bg-space': 3, 'car-blue': 4, 'car-red': 5, 'car-green': 6, 'turbo': 7, 'crash': 8, 'finish': 9, 'board': 10, 'beam': 11, 'pillar': 12, 'bg-egypt': 1, 'bg-saudi': 2, 'bg-candy': 3, 'bg-snow': 4, 'bg-beach': 5, 'car-coupe': 6, 'car-tuktuk': 7, 'car-bus': 8, 'car-truck': 9 };

type ThemeId = (typeof THEMES)[number]['id'];
type CarId = (typeof CARS)[number]['id'];
interface Opt { label: string; ok: boolean }
interface Q { clue: string; opts: Opt[] }

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
function shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function buildQuestions(items: ContentItem[], max = MAX_Q): Q[] {
  return shuffle(items).slice(0, Math.min(max, items.length)).map((item) => {
    const seen = new Set([norm(item.term)]);
    const wrong: string[] = [];
    for (const w of item.wrong ?? []) { const k = norm(w); if (k && !seen.has(k) && wrong.length < 2) { seen.add(k); wrong.push(w.trim()); } }
    for (const o of shuffle(items)) {
      if (wrong.length >= 2) break;
      const k = norm(o.term); if (!k || seen.has(k)) continue; seen.add(k); wrong.push(o.term.trim());
    }
    const opts = shuffle<Opt>([{ label: item.term.trim().split(/\s*[/|]\s*/)[0], ok: true }, ...wrong.map((label) => ({ label, ok: false }))]);
    return { clue: item.clue, opts };
  });
}


function useFullscreen() {
  const boxRef = useRef<HTMLDivElement>(null);
  const [native, setNative] = useState(false);
  const [pseudo, setPseudo] = useState(false);
  useEffect(() => {
    const on = () => setNative(!!(document.fullscreenElement || (document as any).webkitFullscreenElement));
    document.addEventListener('fullscreenchange', on); document.addEventListener('webkitfullscreenchange', on);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setPseudo(false); };
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('fullscreenchange', on); document.removeEventListener('webkitfullscreenchange', on); window.removeEventListener('keydown', key); };
  }, []);
  const enter = async () => {
    const el = boxRef.current as any;
    try {
      if (el?.requestFullscreen) { await el.requestFullscreen({ navigationUI: 'hide' }); try { await (screen.orientation as any)?.lock?.('portrait'); } catch { /* optional */ } return; }
      if (el?.webkitRequestFullscreen) { el.webkitRequestFullscreen(); return; }
    } catch { /* fall through to the in-page full screen */ }
    setPseudo(true); // iOS Safari and others: fill the whole page instead
  };
  const exit = async () => {
    setPseudo(false);
    try { if (document.fullscreenElement) await document.exitFullscreen(); else if ((document as any).webkitFullscreenElement) (document as any).webkitExitFullscreen(); } catch { /* ignore */ }
  };
  const isFs = native || pseudo;
  return { boxRef, isFs, enter, exit };
}

type FsApi = ReturnType<typeof useFullscreen>;
function FsShell({ fs, children }: { fs: FsApi; children: React.ReactNode }) {
  const [dismissed, setDismissed] = useState(false);
  return (
    <div ref={fs.boxRef} style={fs.isFs ? { position: 'fixed', inset: 0, zIndex: 99999, overflow: 'auto', background: '#f7f3ee', padding: 'max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', justifyContent: 'center' } : undefined}>
      {fs.isFs && (
        <button type="button" onClick={fs.exit} aria-label="Exit full screen" style={{ position: 'fixed', top: 'max(10px, env(safe-area-inset-top))', right: 10, zIndex: 100000, border: 0, borderRadius: 999, padding: '8px 14px', background: 'rgba(40,24,10,0.85)', color: '#fff', fontWeight: 700, fontSize: 14 }}>✕ {tr('Exit full screen')}</button>
      )}
      {!fs.isFs && !dismissed && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, padding: '10px 12px', borderRadius: 14, background: '#fff4d6', border: '1px solid #e0a458', color: '#3b2410', fontSize: 14, fontWeight: 600 }}>
          <span style={{ flex: 1 }}>📱 {tr('Play Word Racer full screen for the best view!')}</span>
          <button type="button" onClick={fs.enter} style={{ border: 0, borderRadius: 10, padding: '8px 12px', background: '#2f6bff', color: '#fff', fontWeight: 800, whiteSpace: 'nowrap' }}>{tr('Full screen')}</button>
          <button type="button" onClick={() => setDismissed(true)} aria-label={tr('Not now')} style={{ border: 0, background: 'transparent', fontSize: 18, lineHeight: 1, padding: 4, color: '#3b2410' }}>✕</button>
        </div>
      )}
      {children}
    </div>
  );
}

function loadImg(name: string): Promise<HTMLImageElement> {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(i); i.src = `${BASE}${FILE_NO[name]}-${name}.webp`; });
}

export function WordRacerGame({ items, onFinish, maxQuestions }: GameProps) {
  const fs = useFullscreen();
  const navigate = useNavigate();
  const exitGame = () => { if (fs.isFs) fs.exit(); if (window.history.length > 1) navigate(-1); else navigate('/library'); };
  const [phase, setPhase] = useState<'menu' | 'play'>('menu');
  const [theme, setTheme] = useState<ThemeId>('forest');
  const [car, setCar] = useState<CarId>('blue');
  const [ready, setReady] = useState(false);
  const imgs = useRef<Record<string, HTMLImageElement>>({});
  const questions = useMemo(() => buildQuestions(items, maxQuestions), [items, maxQuestions]);

  useEffect(() => {
    const names = ['bg-forest', 'bg-city', 'bg-space', 'bg-egypt', 'bg-saudi', 'bg-candy', 'bg-snow', 'bg-beach', 'car-blue', 'car-red', 'car-green', 'car-coupe', 'car-tuktuk', 'car-bus', 'car-truck', 'board', 'beam', 'pillar', 'turbo', 'crash', 'finish'];
    Promise.all(names.map(loadImg)).then((arr) => { names.forEach((n, i) => (imgs.current[n] = arr[i])); setReady(true); });
  }, []);

  if (phase === 'menu') {
    return (
      <FsShell fs={fs}>
      <div className="card-surface p-6 text-center">
        <div className="text-5xl">🏎️</div>
        <h2 className="mt-2 font-display text-2xl font-bold text-primary">{tr('Word Racer')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{tr('Steer into the lane with the right answer. Right = turbo! Wrong = crash!')}</p>
        <p className="mt-5 text-sm font-semibold text-primary">{tr('Choose your track')}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {THEMES.map((t) => (
            <button key={t.id} onClick={() => setTheme(t.id)} className={`rounded-xl border px-3 py-2 text-sm font-semibold ${theme === t.id ? 'border-secondary bg-secondary/15 text-primary' : 'border-border text-muted-foreground'}`}>
              <span className="mr-1">{t.icon}</span>{tr(t.label)}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm font-semibold text-primary">{tr('Choose your car')}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          {CARS.map((c) => (
            <button key={c.id} onClick={() => setCar(c.id)} className={`rounded-xl border p-2 ${car === c.id ? 'border-secondary bg-secondary/15' : 'border-border'}`} aria-label={c.id}>
              <img src={`${BASE}${FILE_NO[`car-${c.id}`]}-car-${c.id}.webp`} alt="" className="h-12 w-auto max-w-[72px] object-contain" />
            </button>
          ))}
        </div>
        <button disabled={!ready} onClick={() => { sfx.unlock(); setPhase('play'); }} className="mt-6 w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-40">
          {ready ? tr('Start race') : tr('Loading game...')}
        </button>
        <button type="button" onClick={exitGame} className="mt-2 w-full rounded-lg border border-border py-2 text-sm font-semibold text-primary">{tr('Exit game')}</button>
      </div>
      </FsShell>
    );
  }
  return <FsShell fs={fs}><Race fs={fs} onExit={exitGame} questions={questions} theme={theme} car={car} imgs={imgs.current} onFinish={onFinish} /></FsShell>;
}

function Race({ fs, onExit, questions, theme, car, imgs, onFinish }: { fs: FsApi; onExit: () => void; questions: Q[]; theme: ThemeId; car: CarId; imgs: Record<string, HTMLImageElement>; onFinish: GameProps['onFinish'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState({ i: 0, score: 0, msg: '' as string, ok: true });
  const g = useRef({ lane: 1, tx: 1, gate: 1, speed: 0.3, dist: 0, i: 0, score: 0, hit: false, shake: 0, boost: 0, crash: 0, past: 0, msgT: 0, done: false, finishT: 0 });
  const [muted, setMuted] = useState(sfx.muted);
  const finishRef = useRef(onFinish); finishRef.current = onFinish;

  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext('2d')!;
    const W = 720, H = 960; cv.width = W; cv.height = H;
    let flat: string | null = null;
    sfx.unlock(); sfx.play('start'); setTimeout(() => sfx.play('whoosh'), 1500);
    const s = g.current; let raf = 0; let last = performance.now();
    const HY = H * 0.36; // top of the ground band
    void 0;
    const HR = ROADS[theme]?.hz ?? HY; const road = (z: number) => { const t = 1 - Math.pow(1 - z, 2.0); const y = HR + (H * 0.98 - HR) * t; const half = W * ((ROADS[theme] ? 0.004 : 0.1) + (ROADS[theme] ? 0.556 : 0.46) * t); return { y, t, half }; };
    const setLane = (d: number) => { if (!s.hit) { const n = Math.max(0, Math.min(2, s.tx + d)); if (n !== s.tx) sfx.play('squeal'); s.tx = n; } };
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') setLane(-1); if (e.key === 'ArrowRight') setLane(1); };
    const down = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const n = x < 1 / 3 ? 0 : x < 2 / 3 ? 1 : 2; if (n !== s.tx && !s.hit) sfx.play('squeal'); s.tx = n; };
    window.addEventListener('keydown', key); cv.addEventListener('pointerdown', down);

    const wrap = (txt: string, maxW: number, size: number) => { ctx.font = `800 ${size}px system-ui, sans-serif`; const w = txt.split(' '); const lines: string[] = []; let cur = ''; for (const x of w) { const t = cur ? cur + ' ' + x : x; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = x; } else cur = t; } lines.push(cur); return lines; };
    // Answer signs zoom smoothly with the gantry. Board and text share one scale, so text never resizes on its own.
    const SIGN_W = W * 0.53 * 0.64 * 0.97, SIGN_ASPECT = 0.62;
    const fontCache = new Map<unknown, number>();
    const signFont = (qq: Q) => {
      const hit = fontCache.get(qq); if (hit) return hit;
      const bw = SIGN_W, bh = SIGN_W * SIGN_ASPECT;
      const fits = (z: number) => qq.opts.every((o) => { const ls = wrap(o.label, bw * 0.78, z); ctx.font = `800 ${z}px system-ui, sans-serif`; return ls.length <= 2 && ls.every((ln) => ctx.measureText(ln).width <= bw * 0.8) && ls.length * z * 1.1 <= bh * 0.86; });
      let fs = Math.min(44, bh * 0.42); while (fs > 11 && !fits(fs)) fs -= 1;
      fontCache.set(qq, fs); return fs;
    };
    const outlined = (t: string, x: number, y: number, fill = '#fff', stroke = '#3b2410', lw = 6) => { ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.strokeText(t, x, y); ctx.fillStyle = fill; ctx.fillText(t, x, y); };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const q = questions[Math.min(s.i, questions.length - 1)];
      if (s.hit) s.past = Math.min(1, s.past + dt / 0.9);
      if (!s.done) {
        s.lane += (s.tx - s.lane) * Math.min(1, dt * 10);
        s.speed += ((0.3 + s.i * 0.015) - s.speed) * dt * 0.8;
        s.gate -= s.speed * dt * 0.42; s.dist += s.speed * dt;
        if (s.gate <= 0.05 && !s.hit) {
          s.hit = true; const lane = Math.round(s.tx); const ok = q.opts[lane].ok;
          if (ok) { sfx.play('turbo'); sfx.horn(car); s.score++; s.speed = 1.1; s.boost = 1; setHud((h) => ({ ...h, score: s.score, msg: tr('TURBO!'), ok: true })); }
          else { sfx.play('crash'); s.speed = 0.1; s.shake = 1; s.crash = 1; setHud((h) => ({ ...h, msg: `${tr('Correct answer:')} ${q.opts.find((o) => o.ok)!.label}`, ok: false })); }
          s.msgT = 1.2;
          setTimeout(() => {
            s.i++;
            if (s.i >= questions.length) { s.done = true; s.finishT = 1; sfx.play('finish'); sfx.engineOff(); setTimeout(() => finishRef.current(Math.round((s.score / questions.length) * 100)), 1100); }
            else { sfx.play('whoosh'); s.gate = 1; s.hit = false; s.past = 0; setHud((h) => ({ ...h, i: s.i })); }
          }, 900);
        }
      }
      if (!s.done) sfx.engine(s.speed);
      s.shake = Math.max(0, s.shake - dt * 3); s.boost = Math.max(0, s.boost - dt * 1.4); s.crash = Math.max(0, s.crash - dt * 1.2); s.msgT = Math.max(0, s.msgT - dt);
      ctx.save();
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * 18 * s.shake, (Math.random() - 0.5) * 18 * s.shake);
      // background
      const bg = imgs[`bg-${theme}`];
      if (bg && bg.naturalWidth) { const sc = Math.max(W / bg.naturalWidth, (H * 0.5) / bg.naturalHeight); const bw = bg.naturalWidth * sc, bh = bg.naturalHeight * sc; const zoom = 1 + 0.015 * Math.sin(s.dist * 6) + s.boost * 0.04; ctx.drawImage(bg, (W - bw * zoom) / 2 - (s.lane - 1) * 22, HY - bh * zoom + 40, bw * zoom, bh * zoom); }
      // ground: stretch the bottom row of the background art so the road is the same colour as the picture
      if (bg && bg.naturalWidth && (FLAT_GROUND.includes(theme) || ROADS[theme])) {
        if (!flat) { const c = document.createElement('canvas'); c.width = 1; c.height = 1; const g2 = c.getContext('2d')!; g2.drawImage(bg, bg.naturalWidth * 0.3, bg.naturalHeight * (ROADS[theme] ? ROADS[theme].row / 714 : 0.76), bg.naturalWidth * 0.4, 12, 0, 0, 1, 1); const d = g2.getImageData(0, 0, 1, 1).data; flat = `rgb(${d[0]},${d[1]},${d[2]})`; }
        ctx.fillStyle = flat; ctx.fillRect(0, ROADS[theme] ? HR : HY + 39, W, H);
      } else
      if (bg && bg.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.rect(0, HY + 39, W, H); ctx.clip(); ctx.filter = 'blur(14px)'; ctx.drawImage(bg, 0, bg.naturalHeight - 3, bg.naturalWidth, 3, -30, HY + 20, W + 60, H - HY + 40); ctx.restore(); }
      // scrolling road bands: the ground visibly streams toward the player
      ctx.save(); ctx.beginPath(); ctx.rect(0, HY + 39, W, H); ctx.clip();
      for (let i = 0; i < 14 && !ROADS[theme]; i++) { const z0 = ((i / 14) + (s.dist * 0.9) % (1 / 7)) % 1; const z1 = Math.min(1, z0 + 0.035); if (i % 2) continue; ctx.fillStyle = 'rgba(60,30,10,0.10)'; ctx.fillRect(0, road(z0).y, W, road(z1).y - road(z0).y); }
      ctx.restore();
      const RD = ROADS[theme];
      if (RD) {
        const r0 = road(0), r1 = road(1);
        ctx.save(); ctx.beginPath(); ctx.rect(0, HR, W, H); ctx.clip();
        ctx.fillStyle = RD.road; ctx.beginPath(); ctx.moveTo(W / 2 - r0.half, r0.y); ctx.lineTo(W / 2 + r0.half, r0.y); ctx.lineTo(W / 2 + r1.half, r1.y); ctx.lineTo(W / 2 - r1.half, r1.y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = RD.edge;
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(W / 2 + sd * r0.half, r0.y); ctx.lineTo(W / 2 + sd * r0.half * 1.07, r0.y); ctx.lineTo(W / 2 + sd * r1.half * 1.07, r1.y); ctx.lineTo(W / 2 + sd * r1.half, r1.y); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 12; i++) { const z = ((i / 12) + (s.dist * 0.7) % (1 / 12)) % 1; const a = road(z), b = road(Math.min(1, z + 0.03)); for (const k of [-1 / 3, 1 / 3]) { ctx.lineWidth = 3 + a.t * 9; ctx.beginPath(); ctx.moveTo(W / 2 + a.half * k, a.y); ctx.lineTo(W / 2 + b.half * k, b.y); ctx.stroke(); } }
      if (s.done) { const f = imgs['finish']; if (f && f.naturalWidth) ctx.drawImage(f, W / 2 - 260, HY + 60, 520, 460); }
      // speed lines (road-speed feel)
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) { const z = (((i * 0.137) % 1) + s.dist * 1.6) % 1; const r = road(z); const rx = ((i * 0.618) % 1) * 2 - 1; const x = W / 2 + rx * r.half * 1.15; ctx.lineWidth = 1 + r.t * 4; ctx.globalAlpha = 0.15 + r.t * 0.35; ctx.beginPath(); ctx.moveTo(x, r.y); ctx.lineTo(x + rx * r.t * 10, r.y + 10 + r.t * 70 * Math.min(1.6, s.speed + 0.4)); ctx.stroke(); }
      ctx.restore();
      // the car stays fixed (only lane changes); the road scrolls under it
      const cw = 200 * (CARS.find((c) => c.id === car)?.scale ?? 1);
      const cx = W / 2 + (s.lane - 1) * (W * 0.3);
      const cy = H * 0.93 + Math.sin(now / 95) * 3;
      const ci = imgs[`car-${car}`];
      ctx.save(); ctx.translate(cx, cy);
      ctx.rotate((s.tx - s.lane) * 0.16 + Math.sin(now / 240) * 0.014);
      if (s.boost > 0) { const t = imgs['turbo']; if (t && t.naturalWidth) { ctx.globalAlpha = Math.min(1, s.boost * 1.5); ctx.save(); ctx.translate(0, 20); ctx.scale(1, -1); ctx.drawImage(t, -cw * 0.55, 0, cw * 1.1, cw * 1.1 * (0.85 + 0.15 * Math.sin(now / 40))); ctx.restore(); ctx.globalAlpha = 1; } }
      if (ci && ci.naturalWidth) ctx.drawImage(ci, -cw / 2, -cw * (ci.naturalHeight / ci.naturalWidth), cw, cw * (ci.naturalHeight / ci.naturalWidth));
      ctx.restore();
      if (s.crash > 0) { const c = imgs['crash']; if (c && c.naturalWidth) { ctx.globalAlpha = Math.min(1, s.crash * 1.5); const sc = (260 + (1 - s.crash) * 60) * 1.3; ctx.drawImage(c, cx - sc / 2, cy - cw * 0.9 - sc * 0.3, sc, sc); ctx.globalAlpha = 1; } }
      // sign gantry: starts high under the banner (readable), comes toward the player, grows, passes over the car, leaves the bottom
      const bl = wrap(q.clue, W * 0.8, 38); const bbot = 14 + Math.min(40 + bl.length * 46, 200);
      let gtop = 0, gzp = 0;
      if (!s.done) {
        const z = s.hit ? 1 + s.past * 0.55 : Math.min(1, (1 - s.gate) / 0.95);
        const K0 = 0.38; const zp = z <= 1 ? Math.pow(z, 1.8) : 1 + (z - 1) * 2.2;
        const k = zp <= 1 ? K0 + (1 - K0) * zp : 1 + (zp - 1) * 0.9;
        const lw = W * 0.32 * k, ph = lw * 0.82;
        const foot0 = HR + 24;
        const footY = foot0 + (H * 0.93 + 10 - foot0) * zp;
        gzp = zp;
        const beamY = footY - ph, span = W * (0.43 + 0.1 * Math.min(1, zp)) * (zp > 1 ? 1 + (zp - 1) * 0.9 : 1), lw2 = span * 0.64, top = beamY - 46 * k; gtop = top;
        const bd = imgs['board'], picked = s.hit ? Math.round(s.tx) : -1;
        ctx.save(); ctx.globalAlpha = Math.min(1, (1 - s.gate) * 12 + (s.hit ? 1 : 0));
        {
          const xl = W / 2 - span, xr = W / 2 + span, rr = 80 * k;
          const tube = (w: number, col: string) => { ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(xl, footY); ctx.lineTo(xl, top + rr); ctx.quadraticCurveTo(xl, top, xl + rr, top); ctx.lineTo(xr - rr, top); ctx.quadraticCurveTo(xr, top, xr, top + rr); ctx.lineTo(xr, footY); ctx.stroke(); };
          tube(20, '#3d4650'); tube(14, '#8d98a4'); tube(5, '#cfd6dd');
          const ty = beamY - 12 * k; ctx.fillStyle = '#6f7a86'; ctx.fillRect(xl, ty - 7 * k, xr - xl, 5 * k); ctx.fillRect(xl, ty + 8 * k, xr - xl, 5 * k);
          ctx.strokeStyle = '#4a535d'; ctx.lineWidth = 3 * k; ctx.beginPath(); for (let x = xl; x < xr - 14 * k; x += 28 * k) { ctx.moveTo(x, ty + 10 * k); ctx.lineTo(x + 14 * k, ty - 5 * k); ctx.lineTo(x + 28 * k, ty + 10 * k); } ctx.stroke();
          ctx.strokeStyle = '#59636e'; ctx.lineWidth = 5 * k; for (const hx of [-lw2, 0, lw2]) { ctx.beginPath(); ctx.moveTo(W / 2 + hx, top); ctx.lineTo(W / 2 + hx, ty - 7 * k); ctx.stroke(); }
        }
        for (let l = 0; l < 3; l++) {
          const x = W / 2 + (l - 1) * lw2; const bw = SIGN_W * (0.55 + 0.45 * k), bh = bw * SIGN_ASPECT, by = beamY + lw * 0.03;
          ctx.globalAlpha = Math.min(1, (1 - s.gate) * 12 + (s.hit ? 1 : 0)) * (s.hit && picked !== l ? 0.6 : 1);
          if (bd && bd.naturalWidth) ctx.drawImage(bd, x - bw / 2, by, bw, bh);
          const opt = q.opts[l]; const fs = signFont(q) * (bw / SIGN_W); const lines = wrap(opt.label, bw * 0.78, fs);
          ctx.font = `800 ${fs}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const lh = fs * 1.1; const col = picked === l ? (opt.ok ? '#b6ffb0' : '#ffb0b0') : '#ffffff';
          lines.slice(0, 3).forEach((ln, k2) => { ctx.fillStyle = col; ctx.fillText(ln, x, by + bh * 0.52 + (k2 - (Math.min(lines.length, 3) - 1) / 2) * lh); });
        }
        ctx.restore();
      }
      // question board
      // the question banner travels with the gantry as one unit
      const bkk = s.done ? 1 : Math.min(1.25, gzp <= 1 ? 0.62 + 0.38 * gzp : 1 + (gzp - 1) * 0.5); const bcy = (14 + bbot) / 2;
      const bcyNew = s.done ? bcy : gtop - 14 * bkk - (bbot - 14) * bkk / 2;
      ctx.save(); ctx.globalAlpha = s.done ? 1 : Math.min(1, (1 - s.gate) * 12 + (s.hit ? 1 : 0)); ctx.translate(W / 2, bcyNew); ctx.scale(bkk, bkk); ctx.translate(-W / 2, -bcy);
      const lines = wrap(q.clue, W * 0.8, 38); ctx.fillStyle = 'rgba(40,24,10,0.82)'; const bh = 40 + lines.length * 46; ctx.beginPath(); ctx.roundRect(W * 0.04, 14, W * 0.92, Math.min(bh, 200), 24); ctx.fill();
      ctx.strokeStyle = '#e0a458'; ctx.lineWidth = 5; ctx.stroke();
      ctx.font = '800 38px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      lines.slice(0, 4).forEach((ln, k) => ctx.fillText(ln, W / 2, 14 + 20 + 26 + k * 46));
      ctx.restore();
      if (s.msgT > 0) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = Math.min(1, s.msgT * 2); ctx.font = '900 58px system-ui, sans-serif'; const m = ctx.measureText('x'); void m; const ok = hudRef.current.ok; let mf = 58; while (mf > 24 && ctx.measureText(hudRef.current.msg).width > W * 0.9) { mf -= 4; ctx.font = `900 ${mf}px system-ui, sans-serif`; } outlined(hudRef.current.msg, W / 2, H * 0.5, ok ? '#ffe45c' : '#ff8d8d', '#3b2410', 10); ctx.globalAlpha = 1; }
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { sfx.engineOff(); cancelAnimationFrame(raf); window.removeEventListener('keydown', key); cv.removeEventListener('pointerdown', down); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hudRef = useRef(hud); hudRef.current = hud;

  return (
    <div className="card-surface p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 whitespace-nowrap text-sm font-semibold text-primary">
        <span>{tr('Question {i} / {n}', { i: Math.min(hud.i + 1, questions.length), n: questions.length })}</span>
        <span>⭐ {hud.score}</span>
        <span style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={() => { sfx.unlock(); sfx.horn(car); }} aria-label="Horn" style={{ border: 0, background: 'transparent', fontSize: 20, lineHeight: 1 }}>📣</button>
          <button type="button" onClick={() => { sfx.unlock(); sfx.setMuted(!muted); setMuted(!muted); }} aria-label={muted ? 'Sound off' : 'Sound on'} style={{ border: 0, background: 'transparent', fontSize: 20, lineHeight: 1 }}>{muted ? '🔇' : '🔊'}</button>
        </span>
        <button type="button" onClick={() => { if (window.confirm(tr('Exit the game?'))) onExit(); }} aria-label={tr('Exit game')} style={{ borderRadius: 8, fontSize: 14, fontWeight: 800, lineHeight: 1, padding: '8px 12px', whiteSpace: 'nowrap', background: 'rgba(255,255,255,0.85)', color: '#7a1f1f', border: '2px solid #7a1f1f' }}>{tr('Exit game')}</button>
        {!fs.isFs && <button type="button" onClick={fs.enter} aria-label={tr('Full screen')} style={{ border: 0, background: 'transparent', fontSize: 18, lineHeight: 1 }}>⛶</button>}
      </div>
      <canvas ref={ref} className="mx-auto block w-full max-w-md touch-none select-none rounded-xl" style={fs.isFs ? { aspectRatio: '3 / 4', width: 'min(100%, calc((100dvh - 120px) * 0.75))', maxWidth: 'none' } : { aspectRatio: '3 / 4' }} />
      <p className="mt-2 text-center text-xs text-muted-foreground">{tr('Tap a lane or use the arrow keys')}</p>
    </div>
  );
}
