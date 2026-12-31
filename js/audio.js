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
const hz = m => 440 * 2 ** ((m - 69) / 12);
// 小さな部屋の響き
function hall(f, wet) { const D = [1123, 1367, 1559, 1801].map(n => new Float32Array(n)), P = [0, 0, 0, 0]; return (t, i) => { const x = f(t, i); let s = 0; for (let k = 0; k < 4; k++) { const d = D[k], v = d[P[k]]; s += v; d[P[k]] = x + v * 0.8; P[k] = (P[k] + 1) % d.length; } return x + s * wet * 0.5; }; }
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
  // ここから BGM の楽器。響きも波形に含めておく
  for (const [n, m] of [['koto0', 55], ['koto1', 67], ['koto2', 79]]) jobs.push(() => { // 琴。弦をはじいた波が、行き来しながら丸くなる
    const L = SR / hz(m) - 0.61, N = Math.floor(L), fr = L - N, q = new Float32Array(N + 1), a = lp(0.32); for (let i = 0; i <= N; i++) q[i] = a(rnd()); const mean = q.reduce((x, y) => x + y) / q.length; for (let i = 0; i <= N; i++) q[i] -= mean; const keep = 0.5 ** (1 / (hz(m) * (m > 70 ? 0.55 : 0.8))); let p = 0, y = 0;
    buf[n] = write(4, hall(() => { const j = (p + 1) % (N + 1), v = q[p] * fr + q[j] * (1 - fr); y += 0.62 * (v - y); q[p] = y * keep; p = j; return v; }, 0.3), 0.6);
  });
  jobs.push(() => { // 笛。息の音がまじり、後半だけゆれる
    const f = hz(74), a = lp(0.12), b = lp(0.02); let ph = 0;
    buf.fue = write(5, hall(t => { const v = Math.min(1, Math.max(0, (t - 0.9) / 1.2)), e = Math.min(1, t / 0.35) ** 1.5 * Math.min(1, Math.max(0, (3.4 - t) / 1.3)) ** 1.4; ph += 6.2832 * f * (1 - 0.018 * E(-t * 7) + 0.006 * v * S(6.2832 * 4.6 * t)) / SR; const n = a(rnd()); return e * (S(ph) + 0.22 * S(2 * ph) + 0.09 * S(3 * ph) + 0.9 * (n - b(n))); }, 0.35), 0.5);
  });
  jobs.push(() => { const f = hz(62) * 6.2832; buf.rin = write(7, t => Math.min(1, t / 0.004) * (S(f * t) * E(-t * 0.55) * (1 + 0.25 * S(6.2832 * 0.9 * t)) + 0.5 * S(f * 2.74 * t) * E(-t * 0.95) + 0.16 * S(f * 5.2 * t) * E(-t * 2.2)) * Math.min(1, (7 - t) / 1.5), 0.45); }); // りん
  jobs.push(() => { const a = lp(0.06); let ph = 0; buf.taiko = write(1.6, hall(t => { ph += 6.2832 * (73 + 46 * E(-t * 26)) / SR; return S(ph) * E(-t * 5.5) + 0.8 * a(rnd()) * E(-t * 55); }, 0.18), 0.6); }); // 低い太鼓
  for (let i = 0; i < jobs.length; i++) { jobs[i](); progress?.((i + 1) / jobs.length); await breath(); }
}
export const wake = () => { if (ac && ac.state !== 'running') ac.resume().catch(() => {}); startMusic(); };
export const sleep = () => { hush(); clearInterval(beat); beat = 0; if (ac?.state === 'running') ac.suspend().catch(() => {}); };
export function setMuted(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : 0.85, ac.currentTime, 0.02); }
export function play(n, vol = 1, rate = 1) { const b = buf[n]; if (!b || muted) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(out); s.start(); }
export function tap(near) { duck(C.musicTap); const k = near * (TONES - 1), i = Math.round(k); play('tap' + i, 0.95, toneHz(near) / toneHz(i / (TONES - 1))); }
export const drop = th => play('drop' + (Math.random() * 3 | 0), 0.5 + Math.min(0.5, th * 3), 1.15 - Math.min(0.5, th * 2));
// 削っている間の音。深いほど低く重い
export function carve(speed, depth) {
  if (!buf.shave) return; duck(0.35);
  if (!shave) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf.shave; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.6; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(0, Math.random() * 2); shave = { s, f, g }; }
  const t = ac.currentTime, v = Math.min(1, speed / 2.2); shave.f.frequency.setTargetAtTime(4300 - 11500 * depth + 900 * v, t, 0.04); shave.g.gain.setTargetAtTime(v < 0.02 ? 0 : (0.35 + 1.6 * depth) * (0.35 + 0.65 * v) * 1.6, t, 0.03);
}
export function hush() { if (!shave) return; const { s, g } = shave; shave = null; g.gain.setTargetAtTime(0, ac.currentTime, 0.03); s.stop(ac.currentTime + 0.25); }
export const ready = () => !!buf.close;

// ---- BGM ----
// 短い旋律を、間をあけてつなぐ。並びは毎回変わる。[拍, 音の高さ(MIDI), 楽器, 強さ]。k:琴 f:笛 r:りん
// 音階は D E G A B の五音。明るすぎず、暗すぎない朝の音
const PHRASES = [
  [[0, 50, 'k', 0.8], [0, 62, 'k', 0.6], [2, 69, 'k', 0.7], [3, 71, 'k', 0.5], [4, 69, 'k', 0.6], [6, 64, 'k', 0.7]],
  [[0, 55, 'k', 0.8], [1, 62, 'k', 0.5], [2, 67, 'k', 0.6], [4, 74, 'k', 0.7], [5.5, 71, 'k', 0.5], [6, 69, 'k', 0.6]],
  [[0, 50, 'k', 0.7], [1, 74, 'f', 0.6], [5, 71, 'f', 0.45], [8, 57, 'k', 0.6], [8.12, 64, 'k', 0.5], [8.24, 69, 'k', 0.5]],
  [[0, 52, 'k', 0.7], [1, 64, 'k', 0.5], [2, 67, 'k', 0.6], [3, 69, 'k', 0.6], [5, 67, 'k', 0.45], [6, 62, 'k', 0.7]],
  [[0, 62, 'r', 0.7], [4, 69, 'f', 0.6], [8, 67, 'f', 0.4], [8, 55, 'k', 0.6]],
  [[0, 57, 'k', 0.8], [0.12, 64, 'k', 0.5], [0.24, 69, 'k', 0.5], [3, 76, 'k', 0.55], [4, 74, 'k', 0.6], [6, 71, 'k', 0.45], [7, 69, 'k', 0.6]],
];
// 場面ごとの曲。beat:一拍の長さ（秒） rest:節と節の間（拍） p:使う節。どの場面も同じ五音なので、切りかわっても濁らない
const SCENES = {
  title: { beat: 0.95, rest: 3, p: PHRASES },
  ten: { beat: 1.05, rest: 4, p: PHRASES }, // 今日の十刀。刀が減るほど、まばらになる
  cut: { beat: 0.52, rest: 0, p: [ // シルエットを切り出す。低い太鼓と琴で、体を動かす調子
    [[0, 38, 't', 0.9], [0, 50, 'k', 0.8], [2, 57, 'k', 0.6], [3, 62, 'k', 0.5], [4, 38, 't', 0.6], [4, 55, 'k', 0.7], [6, 57, 'k', 0.6], [7, 38, 't', 0.45]],
    [[0, 38, 't', 0.9], [0, 52, 'k', 0.8], [2, 59, 'k', 0.6], [3, 64, 'k', 0.5], [4, 38, 't', 0.6], [4, 57, 'k', 0.7], [5, 62, 'k', 0.5], [6, 55, 'k', 0.6], [7, 38, 't', 0.45]],
    [[0, 38, 't', 0.9], [0, 50, 'k', 0.8], [1, 62, 'k', 0.45], [2, 64, 'k', 0.55], [3, 67, 'k', 0.5], [4, 38, 't', 0.6], [4, 69, 'k', 0.65], [6, 64, 'k', 0.5], [7, 38, 't', 0.45]],
    [[0, 38, 't', 0.9], [0, 45, 'k', 0.8], [2, 57, 'k', 0.6], [3, 59, 'k', 0.5], [4, 38, 't', 0.6], [4, 62, 'k', 0.7], [6, 59, 'k', 0.5], [7, 38, 't', 0.45]]] },
  body: { beat: 0.74, rest: 1, p: [ // 体を彫る。琴が、とぎれず静かに流れる
    [[0, 50, 'k', 0.7], [1, 57, 'k', 0.45], [2, 62, 'k', 0.5], [3, 64, 'k', 0.45], [4, 69, 'k', 0.6], [5, 64, 'k', 0.4], [6, 62, 'k', 0.45], [7, 57, 'k', 0.4]],
    [[0, 55, 'k', 0.7], [1, 59, 'k', 0.45], [2, 62, 'k', 0.5], [3, 67, 'k', 0.5], [4, 71, 'k', 0.6], [5, 67, 'k', 0.4], [6, 62, 'k', 0.45], [7, 59, 'k', 0.4]],
    [[0, 52, 'k', 0.7], [1, 59, 'k', 0.45], [2, 64, 'k', 0.5], [3, 67, 'k', 0.45], [4, 74, 'k', 0.55], [5, 71, 'k', 0.45], [6, 67, 'k', 0.45], [7, 64, 'k', 0.4]],
    [[0, 50, 'k', 0.7], [1, 57, 'k', 0.45], [2, 69, 'f', 0.4], [4, 62, 'k', 0.45], [6, 57, 'k', 0.45], [7, 55, 'k', 0.4]]] },
  face: { beat: 1.25, rest: 4, p: [ // 顔を彫る。りんと笛だけ。息をひそめる
    [[0, 62, 'r', 0.6], [3, 74, 'f', 0.45]], [[0, 69, 'f', 0.45], [4, 57, 'k', 0.45]], [[0, 57, 'r', 0.5], [4, 62, 'k', 0.4], [5, 69, 'k', 0.4]], [[0, 71, 'f', 0.4], [4, 69, 'f', 0.4]]] },
  end: { beat: 0.9, rest: 2, p: [ // 彫り上がった。琴・笛・りんが、はじめてそろう
    [[0, 62, 'r', 0.7], [0, 50, 'k', 0.7], [0.12, 57, 'k', 0.6], [0.24, 62, 'k', 0.6], [0.36, 69, 'k', 0.6], [2, 74, 'f', 0.6], [5, 71, 'f', 0.45], [6, 64, 'k', 0.5], [7, 67, 'k', 0.5], [8, 69, 'k', 0.6]],
    [[0, 55, 'k', 0.7], [0.12, 62, 'k', 0.6], [0.24, 67, 'k', 0.6], [0.36, 71, 'k', 0.6], [2, 76, 'f', 0.5], [4, 74, 'f', 0.55], [6, 62, 'k', 0.5], [7, 67, 'k', 0.5], [8, 74, 'k', 0.55]],
    [[0, 57, 'r', 0.5], [0, 52, 'k', 0.7], [0.12, 59, 'k', 0.6], [0.24, 64, 'k', 0.6], [2, 71, 'f', 0.55], [4, 67, 'k', 0.5], [5, 69, 'k', 0.5], [6, 74, 'k', 0.55], [8, 69, 'k', 0.5]]] },
};
let bus = null, lane = null, now = 'title', beat = 0, next = 0, last = -1, calmness = 1, ducked = 0; const voices = new Set();
function startMusic() {
  if (!buf.close || beat) return;
  if (!bus) { bus = ac.createGain(); bus.gain.value = C.musicVolume; bus.connect(out); next = ac.currentTime + 1.2; }
  beat = setInterval(compose, 400); compose();
}
// 場面が変わったら、前の曲をゆっくり消し、少し間をおいて次の曲へ
export function scene(n) {
  if (n === now || !SCENES[n]) return; now = n; last = -1; if (!lane) return; const t = ac.currentTime, l = lane, old = [...voices]; lane = null; l.gain.setTargetAtTime(0, t, 0.45); next = t + 1.1;
  for (const s of old) { try { s.stop(t + 2.6); } catch { /* 済み */ } } setTimeout(() => l.disconnect(), 3200);
}
// すこし先の 1 節だけを予約する
function compose() {
  const { beat: B, rest, p } = SCENES[now]; if (ac.state !== 'running' || muted || calmness <= 0 || ac.currentTime < next - 0.8) return; if (!lane) { lane = ac.createGain(); lane.connect(bus); }
  let i; do i = Math.random() * p.length | 0; while (i === last); last = i; const t0 = Math.max(next, ac.currentTime + 0.1); let end = 0;
  for (const [b, m, w, v] of p[i]) {
    end = Math.max(end, b); if (b > 0 && Math.random() > calmness) continue; // 刀が減るほど、音もまばらに
    const [n, root] = w === 'f' ? ['fue', 74] : w === 'r' ? ['rin', 62] : w === 't' ? ['taiko', 38] : m < 61 ? ['koto0', 55] : m < 73 ? ['koto1', 67] : ['koto2', 79];
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[n]; s.playbackRate.value = 2 ** ((m - root) / 12); g.gain.value = v * (0.85 + Math.random() * 0.15); s.connect(g).connect(lane); s.start(t0 + b * B + Math.random() * 0.02); voices.add(s); s.onended = () => voices.delete(s);
  }
  next = t0 + (Math.ceil(end + 0.5) + rest * (0.8 + Math.random() * 0.5) + (1 - calmness) * 5) * B;
}
// 手がかりの音を聞く間は、曲が引く
function duck(sec) {
  if (!bus || calmness <= 0) return; const t = ac.currentTime; if (t < ducked - sec * 0.7) return; ducked = t + sec; const g = bus.gain;
  g.cancelScheduledValues(t); g.setTargetAtTime(C.musicVolume * C.musicDuck[now], t, 0.03); g.setTargetAtTime(C.musicVolume, t + sec, 0.6);
}
// 1:ふつう 〜 0:無音。0 にすると、鳴っている音も消えていく
export function mood(k) {
  const was = calmness; calmness = k; if (!bus || was === k) return; const t = ac.currentTime, g = bus.gain;
  if (k <= 0) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.7); setTimeout(() => { if (calmness <= 0) for (const s of voices) { try { s.stop(); } catch { /* 済み */ } } }, 3500); }
  else if (was <= 0) { g.cancelScheduledValues(t); g.setTargetAtTime(C.musicVolume, t, 0.4); next = t + 1; }
}
