// 一木造りの裏側の難しさと決まりごと： node test/hollow.test.mjs
import assert from 'node:assert';
import { Wood, Hollow, rng } from '../js/wood.js';
import { C } from '../js/config.js';
const F0 = {};
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283 * r());
function play(seed, ear, hand, fixed) {
  const w = Hollow.from(F0[seed] ??= new Wood(seed)), r = rng(seed + 5), f = w.face;
  while (w.strokes < w.limit && w.revealed < C.hollowGood + 0.06) {
    let best = null; for (const k of [-0.24, -0.12, 0, 0.12, 0.24]) { const x = f.cx + k; let need = 0, thin = 9, y0 = -9, y1 = 9; for (let y = f.cy + 0.62; y > f.cy - 0.82; y -= 0.06) for (const q of [-0.15, 0, 0.15]) { const i = w.idx(x + q, y); if (w.zone[i] === 2 && !w.rev[i]) { need++; y0 = Math.max(y0, y); y1 = Math.min(y1, y); thin = Math.min(thin, w.H[i] - w.env[i]); } } if (!best || need > best.need) best = { need, thin, x, y0, y1 }; }
    if (best.need < 3) break; const d = Math.min(C.sinkMax, Math.max(C.biteMin, (fixed ?? best.thin + 0.03 + gauss(r) * ear) + gauss(r) * hand * C.sinkSpeed));
    let x = best.x; w.begin(x, best.y0 + 0.1, d); for (let y = best.y0 + 0.1; y > best.y1 - 0.04; y -= 0.02) { const g = w.grainDir(x, y); x -= g[0] / g[1] * 0.02; if (w.move(x, y) || w.damage > w.fail) break; } w.end(); if (w.damage > w.fail) break;
  }
  return w;
}
const N = +process.env.N || 40, run = (name, ...a) => { const c = { good: 0, thick: 0, hole: 0 }; let st = 0; for (let i = 0; i < N; i++) { const w = play(i * 7919 + 3, ...a); c[w.verdict()]++; st += w.strokes; } console.log(name.padEnd(8), c, (st / N).toFixed(1)); return c; };
const pro = run('達人', 0.005, 0.03), mid = run('慣れた人', 0.03, 0.15), beg = run('初めて', 0.07, 0.35), blind = [0.12, 0.18, 0.24, 0.3, 0.38].map(d => run('聞かない' + d, 0, 0.2, d)).reduce((a, b) => a.good > b.good ? a : b);
assert(pro.good > N * 0.7, '達人なら足りる'); assert(pro.good > beg.good); assert(blind.good < pro.good * 0.7, '聞かずには彫れない');
const F = new Wood(8), a = Hollow.from(F), b = play(8, 0.02, 0.1); assert.deepEqual(a.T, b.T); assert.deepEqual(a.env, b.env); assert(b.H.every((v, i) => v <= a.H[i] + 0.12));
console.log('ok');
