// 音。すべてこのファイルの計算で作る（外の録音素材は使っていない）。
// 開始前に波形へ書き出しておき、遊んでいる間は再生だけを行う。
import { C } from './config.js';
const AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const SR = 32000, TONES = 10;
let ac, out, muted = false, shave = null; const buf = {};
export const toneHz = k => C.toneFar * (C.toneNear / C.toneFar) ** k;

// 1 つずつ波形を書く。f(t, i) は -1〜1
function write(sec, f, peak = 0.9) {
  const n = Math.floor(sec * SR), b = ac.createBuffer(1, n, SR), d = b.getChannelData(0); let m = 1e-6;
  for (let i = 0; i < n; i++) { d[i] = f(i / SR, i); m = Math.max(m, Math.abs(d[i])); }
  for (let i = 0; i < n; i++) d[i] *= peak / m * Math.min(1, (n - i) / 200); return b;
}
const lp = c => { let y = 0; return x => y += c * (x - y); };
const rnd = () => Math.random() * 2 - 1, S = Math.sin, E = Math.exp;
const breath = () => new Promise(r => setTimeout(r, 0));

export async function load(progress) {
  if (!AC || !OAC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 古い端末 */ }
  ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.85; out.connect(ac.destination);
  const jobs = [];
  for (let k = 0; k < TONES; k++) jobs.push(() => { // 木をたたく音。高いほど短く、かたい
    const f = toneHz(k / (TONES - 1)) * 6.2832, dec = 13 + k * 2.4, a = lp(0.3);
    buf['tap' + k] = write(0.42, t => S(f * t) * E(-t * dec) + 0.42 * S(f * 2.71 * t) * E(-t * dec * 2.3) + 0.2 * S(f * 5.1 * t) * E(-t * dec * 4) + 0.5 * a(rnd()) * E(-t * 260) + 0.35 * S(6.2832 * 95 * t) * E(-t * 34), 0.8);
  });
  jobs.push(() => { const a = lp(0.22); buf.bite = write(0.16, t => a(rnd()) * E(-t * 60) + 0.7 * S(6.2832 * (150 - t * 300) * t) * E(-t * 42), 0.55); });
  jobs.push(() => { // 削る音。つなぎ目が分からないよう、終わりを始めに重ねる
    const n = 2.4 * SR | 0, x = 0.2 * SR | 0, b = ac.createBuffer(1, n, SR), d = b.getChannelData(0), t = new Float32Array(n + x), a = lp(0.55), g = lp(0.004); let c = 0;
    for (let i = 0; i < n + x; i++) { if (Math.random() < 0.0022) c = 0.6 + Math.random(); c *= 0.994; t[i] = a(rnd()) * (0.5 + 7 * Math.abs(g(rnd())) + c * 0.7); }
    for (let i = 0; i < n; i++) d[i] = (i < x ? t[i] * i / x + t[n + i] * (1 - i / x) : t[i]) * 0.7; buf.shave = b;
  });
  jobs.push(() => { const a = lp(0.5), at = [0, 0.018, 0.041, 0.075]; buf.crack = write(0.3, t => at.reduce((s, q, i) => s + (t > q ? a(rnd()) * E(-(t - q) * (150 - i * 22)) * (1 - i * 0.18) : 0), 0) + 0.6 * S(6.2832 * 170 * t) * E(-t * 30), 0.75); });
  for (let k = 0; k < 3; k++) jobs.push(() => { const a = lp(0.35), f = 900 + k * 330; buf['drop' + k] = write(0.22, t => [0, 0.05, 0.085].reduce((s, q, i) => s + (t > q ? (S(6.2832 * f * (1 + i * 0.07) * (t - q)) * 0.5 + a(rnd())) * E(-(t - q) * 130) * 0.6 ** i : 0), 0), 0.3); });
  jobs.push(() => { const a = lp(0.7), b = lp(0.12); let c = 0; buf.peel = write(0.6, t => { if (Math.random() < 0.004 * (1 - t / 0.6)) c = 0.4 + Math.random() * 0.6; c *= 0.985; const x = a(rnd()); return (x - b(x)) * (c + 0.16 * S(3.1416 * t / 0.6)); }, 0.5); });
  jobs.push(() => { const a = lp(0.05); buf.close = write(1.3, t => 0.8 * S(6.2832 * 82 * t) * E(-t * 9) + a(rnd()) * E(-t * 24) * 2 + 0.1 * S(6.2832 * 246 * t) * E(-t * 7), 0.55); });
  for (let i = 0; i < jobs.length; i++) { jobs[i](); progress?.((i + 1) / jobs.length); await breath(); }
}
export const wake = () => { if (ac && ac.state !== 'running') ac.resume().catch(() => {}); };
export const sleep = () => { hush(); if (ac?.state === 'running') ac.suspend().catch(() => {}); };
export function setMuted(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : 0.85, ac.currentTime, 0.02); }
export function play(n, vol = 1, rate = 1) { const b = buf[n]; if (!b || muted) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(out); s.start(); }
export function tap(near) { const k = near * (TONES - 1), i = Math.round(k); play('tap' + i, 0.95, toneHz(near) / toneHz(i / (TONES - 1))); }
export const drop = th => play('drop' + (Math.random() * 3 | 0), 0.5 + Math.min(0.5, th * 3), 1.15 - Math.min(0.5, th * 2));
// 削っている間の音。深いほど低く重い
export function carve(speed, depth) {
  if (!buf.shave) return;
  if (!shave) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf.shave; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.6; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(0, Math.random() * 2); shave = { s, f, g }; }
  const t = ac.currentTime, v = Math.min(1, speed / 2.2); shave.f.frequency.setTargetAtTime(4300 - 11500 * depth + 900 * v, t, 0.04); shave.g.gain.setTargetAtTime(v < 0.02 ? 0 : (0.35 + 1.6 * depth) * (0.35 + 0.65 * v) * 1.6, t, 0.03);
}
export function hush() { if (!shave) return; const { s, g } = shave; shave = null; g.gain.setTargetAtTime(0, ac.currentTime, 0.03); s.stop(ac.currentTime + 0.25); }
export const ready = () => !!buf.close;
