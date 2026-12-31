// 自動で彫らせて、難しさと決まりごとを確かめる： node test/wood.test.mjs
import assert from 'node:assert';
import { Wood, rng } from '../js/wood.js';
import { C } from '../js/config.js';

const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283 * r());
// 音で厚みを聞き、いちばん木の残った縦の列から彫る。ear は聞きちがい、hand は押さえる時間のずれ（秒）
function play(seed, ear, hand, o = {}) {
  const w = new Wood(seed), r = rng(seed + 1), f = w.face, guess = o.blind ? gauss(r) * 0.2 : 0;
  while (w.strokes < C.strokes) {
    let best = null;
    for (let k = -2; k <= 2; k++) {
      const x = f.cx + guess + k * 0.23, pts = []; for (let v = -0.95; v <= 0.95; v += 0.12) { const y = f.cy + v * f.s * f.asp; pts.push([x, y]); }
      let need = 0, thin = 9, over = 0, y0 = -9, y1 = 9; for (const [a, b] of pts) for (const q of [-0.1, 0, 0.1]) { const i = w.idx(a + q, b); if (w.zone[i] === 2) { if (!w.rev[i] && !w.hurt[i]) { need++; y0 = Math.max(y0, b); y1 = Math.min(y1, b); thin = Math.min(thin, w.H[i] - w.env[i]); } else if (w.rev[i]) over++; } }
      const score = need - over * 0.8; if (need > 2 && (!best || score > best.score)) best = { need, thin, x, y0, y1, score }; // 出た顔には、なるべく刃を重ねない
    }
    if (!best || w.revealed > (o.greedy ? 0.97 : C.doneReveal + 0.01)) break; // 出たら、手を止める
    const t = (o.blind ? o.d : best.thin + (o.aim ?? 0.035) + gauss(r) * ear);
    const d = Math.min(C.sinkMax, Math.max(C.biteMin, t + gauss(r) * hand * C.sinkSpeed));
    const A = f.s * f.asp, cutBefore = [-0.1, 0, 0.1].every(q => w.H[w.idx(best.x + q, f.cy)] < -0.05), top = cutBefore ? best.y0 : best.y0 + 0.14; // はじめは顔の外から、2 度目は溝の中から
    let x = best.x; w.begin(x, top, d);
    for (let y = top; y > best.y1 - 0.04; y -= 0.02) { const g = w.grainDir(x, y); x -= g[0] / g[1] * 0.02 * (o.straight ? 0 : 1); if (w.move(x, y) || w.damage > C.failDamage) break; }
    w.end(); for (let i = 0; i < 40; i++) w.flake(0.03);
    if (w.damage > C.failDamage) break;
  }
  return w;
}
const N = +process.env.N || 40, run = (name, ...a) => {
  const c = { found: 0, still: 0, none: 0 }, by = {}; let st = 0, rv = 0, dm = 0;
  for (let i = 0; i < N; i++) { const w = play(i * 7919 + 3, ...a); c[w.verdict()]++; (by[w.kind] ??= [0, 0])[1]++; if (w.verdict() === 'found') by[w.kind][0]++; st += w.strokes; rv += w.revealed; dm += w.damage; }
  console.log(name.padEnd(8), c, 'strokes', (st / N).toFixed(1), 'reveal', (rv / N).toFixed(2), 'damage', (dm / N).toFixed(3), Object.entries(by).map(([k, v]) => k + ' ' + v.join('/')).join(' ')); return c;
};
const pro = run('達人', 0.005, 0.03), greedy = run('欲張り', 0.005, 0.03, { greedy: true }), mid = run('慣れた人', 0.03, 0.15), beg = run('初めて', 0.07, 0.35), blind = [0.12, 0.17, 0.22, 0.27].map(d => run('聞かない' + d, 0, 0.2, { blind: true, d })).reduce((a, b) => a.found > b.found ? a : b); // 決まった深さで彫る人。いちばん得をする深さで比べる

// 中の形は、彫っても変わらない
const a = play(42, 0.02, 0.1), b = new Wood(42);
assert.deepEqual(a.T, b.T); assert.deepEqual(a.env, b.env);
// 木は足せない（ささくれ以外で高くならない）
const w = new Wood(5), h0 = w.H.slice(); w.begin(0, 0.9, 0.1); for (let y = 0.9; y > 0; y -= 0.02) if (w.move(0, y)) break; w.end(); w.flake(0.1);
assert(w.H.every((v, i) => v <= h0[i] + 1e-6));
// 木目を横切ると止まる
const s = new Wood(6); s.begin(-0.6, -0.9, 0.1); assert.equal(s.move(0.6, -0.9), 'stall');
assert(pro.found > N * 0.55 && pro.none <= N * 0.05, '達人なら十刀で足りる'); assert(blind.found < pro.found * 0.62, '聞かずには彫れない'); assert(mid.found >= beg.found);
assert(pro.found >= greedy.found, '欲張ると、削りすぎる');
console.log('ok');
