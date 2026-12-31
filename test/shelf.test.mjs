// 棚の決まりごと： 彫った手順を彫り直すと、同じ像に戻る。種類は割合どおりに出る： node test/shelf.test.mjs
import assert from 'node:assert';
const mem = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }; globalThis.location = { search: '' };
const { Wood, KINDS, kindOf, rng } = await import('../js/wood.js'), { Rough, block, join, helper } = await import('../js/wood.js'), shelf = await import('../js/shelf.js');
for (const seed of [1, 77, 4242]) {
  const w = new Wood(seed), r = rng(seed); // 画面と同じように、はがれる途中でも次を彫る
  for (let n = 0; n < 7; n++) { let x = r() * 0.8 - 0.4, y = 0.9; w.begin(x, y, 0.05 + r() * 0.2); while (y > -0.6) { y -= 0.004 + r() * 0.03; x += (r() - 0.5) * 0.01; if (w.move(x, y)) break; w.flake(0.016); } w.end(); for (let i = 0; i < n * 3; i++) w.flake(0.016); }
  w.settle(); const id = shelf.add(w, 'x'), e = shelf.get(id), z = shelf.rebuild(e); let bad = 0; for (let i = 0; i < w.H.length; i++) if (Math.abs(w.H[i] - z.H[i]) > 0.002) bad++;
  console.log(seed, w.kind, 'ちがう点', bad, '記録', mem['busshi.shelf'].length); assert(bad < w.H.length * 0.002); assert.equal(z.damage, w.damage); assert.equal(z.revealed, w.revealed); assert.equal(z.verdict(), w.verdict()); shelf.remove(id); assert.equal(shelf.all().length, 0);
}
{ // 鉈彫りと寄木も、手順から同じ像に戻る
  const same = (a, b) => { let bad = 0; for (let i = 0; i < a.H.length; i++) if (Math.abs(a.H[i] - b.H[i]) > 0.002) bad++; return bad; };
  const n = new Rough(9); for (const y of [0.3, 0.1, -0.1]) { n.begin(-0.3, y, 0.05); for (let x = -0.3; x < 0.3; x += 0.02) n.move(x, y); n.end(); } const a = shelf.get(shelf.add(n, 'x', 'nata')); assert.equal(same(n, shelf.rebuild(a)), 0); assert.equal(shelf.how(a), 'nata');
  const b = [0, 1, 2, 3].map(i => helper(block(9, i), i < 2 ? undefined : 0.006)), w = join(9, b), e = shelf.get(shelf.add(w, 'x', 'yose', b.map((q, i) => (i < 2 ? null : shelf.pack(q.log))))), z = shelf.rebuild(e), bad = same(w, z); console.log('寄木', bad); assert(bad < w.H.length * 0.002); assert.equal(z.verdict(), w.verdict());
}
const c = {}; for (let i = 0; i < 20000; i++) c[kindOf(i)] = (c[kindOf(i)] || 0) + 1 / 20000; console.log(c); for (const [k, p] of KINDS) assert(Math.abs(c[k] - p) < 0.015);
console.log('ok');
