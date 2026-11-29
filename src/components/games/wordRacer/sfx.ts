// Word Racer sound effects. Every sound is synthesised with the Web Audio API,
// so there are no audio files and no third-party or copyrighted audio.
export type HornKind = 'car' | 'tuktuk' | 'bus' | 'truck';
type Ac = BaseAudioContext;
import { SKID_MP3_B64 } from './skidAudio';

function noiseBuf(ac: Ac, secs: number) {
  const b = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * secs)), ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function env(g: GainNode, t: number, a: number, peak: number, hold: number, rel: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
}
function tone(ac: Ac, out: AudioNode, type: OscillatorType, f: number, t: number, dur: number, vol: number, f2?: number) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, 0.01, vol, Math.max(0, dur - 0.05), 0.06);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.1);
}
function noise(ac: Ac, out: AudioNode, t: number, dur: number, vol: number, f1: number, f2: number, type: BiquadFilterType = 'bandpass', q = 1) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf(ac, dur + 0.1);
  const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ac.createGain(); env(g, t, Math.min(0.05, dur / 3), vol, dur * 0.3, dur * 0.6);
  s.connect(fl); fl.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.1);
}

// One honk: a few detuned horns played together, like a real car horn.
export function horn(ac: Ac, out: AudioNode, kind: HornKind, t = 0) {
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'tuktuk' ? 3200 : 2200; lp.connect(out);
  const honk = (at: number, dur: number, freqs: number[], type: OscillatorType, vol: number) => freqs.forEach((f) => tone(ac, lp, type, f, at, dur, vol / freqs.length));
  if (kind === 'car') { honk(t, 0.28, [420, 530], 'sawtooth', 0.34); honk(t + 0.36, 0.28, [420, 530], 'sawtooth', 0.34); }
  else if (kind === 'tuktuk') { honk(t, 0.12, [820, 1040], 'square', 0.24); honk(t + 0.17, 0.12, [820, 1040], 'square', 0.24); honk(t + 0.34, 0.2, [980, 1230], 'square', 0.24); }
  else if (kind === 'bus') { honk(t, 0.75, [196, 247, 294], 'sawtooth', 0.4); }
  else { honk(t, 1.0, [138, 175, 208, 277], 'sawtooth', 0.46); }
}
export function turbo(ac: Ac, out: AudioNode, t = 0) {
  noise(ac, out, t, 0.9, 0.5, 300, 4200, 'bandpass', 1.2);
  tone(ac, out, 'triangle', 220, t, 0.7, 0.18, 880);
  tone(ac, out, 'sine', 660, t + 0.55, 0.12, 0.2); tone(ac, out, 'sine', 990, t + 0.65, 0.2, 0.2);
}
export function crash(ac: Ac, out: AudioNode, t = 0) {
  noise(ac, out, t, 0.7, 0.8, 3000, 140, 'lowpass', 0.7);
  tone(ac, out, 'sine', 120, t, 0.5, 0.7, 40);
  tone(ac, out, 'square', 200, t + 0.05, 0.3, 0.12, 60);
}
// tyre skid on a lane change: rubbery squeal band with a judder, plus a soft low scrub
export function squeal(ac: Ac, out: AudioNode, t = 0) {
  const dur = 0.75;
  const s = ac.createBufferSource(); s.buffer = noiseBuf(ac, dur + 0.1);
  const f1 = ac.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 6;
  f1.frequency.setValueAtTime(2200, t); f1.frequency.linearRampToValueAtTime(1450, t + dur);
  const f2 = ac.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 900;
  const e = ac.createGain(); env(e, t, 0.06, 1.1, 0.38, 0.3);
  const fl = ac.createGain(); fl.gain.value = 0.72;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 34; lg.gain.value = 0.28; lfo.connect(lg); lg.connect(fl.gain);
  s.connect(f1); f1.connect(f2); f2.connect(e); e.connect(fl); fl.connect(out);
  s.start(t); s.stop(t + dur + 0.1); lfo.start(t); lfo.stop(t + dur + 0.1);
  tone(ac, out, 'sawtooth', 1250, t + 0.03, 0.6, 0.012, 920);
  noise(ac, out, t, 0.7, 0.35, 600, 300, 'lowpass', 0.7);
}
export function whoosh(ac: Ac, out: AudioNode, t = 0) { noise(ac, out, t, 0.7, 0.22, 500, 2500, 'bandpass', 2); }
export function start(ac: Ac, out: AudioNode, t = 0) {
  [0, 0.45, 0.9].forEach((d) => tone(ac, out, 'square', 523, t + d, 0.18, 0.16));
  tone(ac, out, 'square', 784, t + 1.35, 0.5, 0.18);
}
export function finish(ac: Ac, out: AudioNode, t = 0) {
  [523, 659, 784, 1047].forEach((f, i) => { tone(ac, out, 'triangle', f, t + i * 0.13, 0.28, 0.24); tone(ac, out, 'sine', f * 2, t + i * 0.13, 0.28, 0.06); });
  tone(ac, out, 'triangle', 1047, t + 0.6, 0.7, 0.24); tone(ac, out, 'triangle', 784, t + 0.6, 0.7, 0.18);
}

// Live controller used by the game.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let skidBuf: AudioBuffer | null = null;
let skidG: GainNode | null = null;
let eng: { o1: OscillatorNode; o2: OscillatorNode; lp: BiquadFilterNode; g: GainNode } | null = null;
let muted = false;
try { muted = localStorage.getItem('wr-mute') === '1'; } catch { /* ignore */ }

export const sfx = {
  get muted() { return muted; },
  // call from a tap handler: mobile browsers only allow audio after a user gesture
  unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') void ctx.resume();
      if (!skidBuf && ctx) {
        // real tyre-skid recording; until it has decoded (or if it fails) the synthesised squeal is used
        try {
          const bin = atob(SKID_MP3_B64), bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          void ctx.decodeAudioData(bytes.buffer).then((b) => { skidBuf = b; }).catch(() => { /* keep the synthesised squeal */ });
        } catch { /* ignore */ }
      }
    } catch { /* audio is optional */ }
  },
  setMuted(m: boolean) {
    muted = m; try { localStorage.setItem('wr-mute', m ? '1' : '0'); } catch { /* ignore */ }
    if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02);
  },
  play(name: 'turbo' | 'crash' | 'whoosh' | 'start' | 'finish' | 'squeal') {
    if (!ctx || !master || muted) return;
    if (name === 'squeal' && skidBuf) {
      // one skid at a time: a new lane change cuts the previous one short instead of piling up
      if (skidG) { try { skidG.gain.cancelScheduledValues(ctx.currentTime); skidG.gain.setTargetAtTime(0, ctx.currentTime, 0.015); } catch { /* ignore */ } }
      const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = skidBuf; g.gain.value = 0.75; skidG = g;
      src.connect(g); g.connect(master); src.start(ctx.currentTime + 0.01); return;
    }
    const f = { turbo, crash, whoosh, start, finish, squeal }[name]; f(ctx, master, ctx.currentTime + 0.01);
  },
  // any car id works: tuk-tuk, bus and truck have their own horn, every other car uses the car horn
  horn(carId: string) { if (!ctx || !master || muted) return; const kind: HornKind = carId === 'tuktuk' || carId === 'bus' || carId === 'truck' ? carId : 'car'; horn(ctx, master, kind, ctx.currentTime + 0.01); },
  // engine hum that rises with speed; call every frame
  engine(speed: number) {
    if (!ctx || !master) return;
    if (!eng) {
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 500; g.gain.value = 0;
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master); o1.start(); o2.start();
      eng = { o1, o2, lp, g };
    }
    const f = 52 + Math.min(1.3, speed) * 70, t = ctx.currentTime;
    eng.o1.frequency.setTargetAtTime(f, t, 0.1); eng.o2.frequency.setTargetAtTime(f * 1.5, t, 0.1);
    eng.lp.frequency.setTargetAtTime(380 + Math.min(1.3, speed) * 500, t, 0.1);
    eng.g.gain.setTargetAtTime(0.07 + Math.min(1.3, speed) * 0.04, t, 0.1);
  },
  engineOff() {
    if (!ctx || !eng) return;
    const e = eng; eng = null; e.g.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    setTimeout(() => { try { e.o1.stop(); e.o2.stop(); } catch { /* ignore */ } }, 600);
  },
};
