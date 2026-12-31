// 全身の像の決まりごとと、叩く回数の目安： node test/statue.test.mjs
import assert from 'node:assert';
const mem = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }; globalThis.location = { search: '' };
const { Wood, Blank, tiltOf, glassy, eyes, NX, SX, SY } = await import('../js/wood.js'), { Statue, Face, Back, carved } = await import('../js/statue.js'), { C } = await import('../js/config.js'), shelf = await import('../js/shelf.js');
const N = SX / (NX - 1), each = (w, f) => { for (let y = 1.15; y > -1.18; y -= w.size * 0.8) for (let x = -0.82; x < 0.83; x += w.size * 0.7) { const i = w.idx(x, y); if (w.ins[i] && !w.lock[i]) f(x, y); } };
const listen = (w, lim = 0.8) => { let n = 0; for (let q = 0; q < 6; q++) each(w, (x, y) => { if (w.tap(x, y) < lim) { w.strike(x, y, true); n++; } }); return n; }; // 音が高くなったら、よそへ移る人
const deaf = (w, k) => each(w, (x, y) => { for (let q = 0; q < k; q++) w.strike(x, y, q === 0); }); // 音を聞かず、どこも続けて同じだけ叩く人
const safe = w => { for (let i = 0; i < w.H.length; i++) { assert(w.D[i] <= Math.max(C.overMax, C.hewMax) + 1e-6 && w.L[i] >= 0); assert(Math.hypot(w.px[i], w.py[i]) <= C.warpMax + 1e-6); } };
const hew = s => { let n = 0; for (let q = 0; q < 4; q++) for (let y = 1.1; y > -1.2; y -= 0.1) for (let x = -0.82; x < 0.83; x += 0.08) { const i = s.idx(x, y); if (s.cleared < C.hewDone && !s.ins[i] && !s.gone[i]) { s.strike(x, y, true); n++; } } return n; };
const same = (a, b) => { for (let i = 0; i < a.H.length; i++) if (Math.abs(a.H[i] - b.H[i]) > 1e-6 || Math.abs(a.M[i] - b.M[i]) > 1e-6) return false; return true; };
for (const [k, seed] of [['nyorai', 21], ['bosatsu', 22], ['myoo', 5], ['tenbu', 4], ['jizo', 9], ['dainichi', 3], ['nio', 8]]) {
  const s = new Statue(seed, k), T = s.S.slice(), h = hew(s); assert(s.cleared >= C.hewDone, 'シルエットまで届く'); const l0 = [...s.log], n0 = s.log.length; s.stand(true); const a = listen(s); safe(s);
  const f = new Face(s), b = listen(f); safe(f); const l = [l0, s.log.slice(n0), f.log].map(q => shelf.pack(q)); s.wear(f); assert(s.done > 0.8 && f.done > 0.7); assert.deepEqual(s.S, T, '中の形は動かない');
  const d = new Statue(seed, k); d.stand(true); deaf(d, 8); safe(d); console.log(k.padEnd(9), '荒', h, '体', a, '顔', b, `押し続けて ${((h + a + b) * C.tapEvery / 60).toFixed(1)}分`, 'ゆがみ', s.odd.toFixed(2), '聞かない人', d.odd.toFixed(2)); assert(s.odd < 0.2 && f.odd < 0.1, '音を聞けば、ほとんどゆがまない'); assert(d.odd > 0.5, '聞かずに叩き続けると、ゆがむ');
  const o = s.odd; each(s, (x, y) => { for (let q = 0; q < 2; q++) s.strike(x, y, q === 0); }); assert.equal(s.odd, o, '一、二度の叩きすぎは許す'); s.wear(f);
  // 棚：3 つの手順から、同じ像に戻る
  const e = shelf.get(shelf.add(s, 'x', '', { b: 2, l: [l0, s.log.slice(n0), f.log].map(q => shelf.pack(q)) })); assert(!e.old && same(s, shelf.rebuild(e)), '棚の像が同じ');
  if (k === 'nyorai' || k === 'myoo' || k === 'nio') { const B = new Back(s); listen(B, 0.75); assert(B.good, 'くり抜ける'); deaf(B, 2); safe(B); let thin = 9; for (let i = 0; i < B.H.length; i++) if (B.hollow[i]) thin = Math.min(thin, B.H[i] - B.B[i]); console.log('  いちばん薄い壁', thin.toFixed(3)); assert(thin > 0.05, '穴は開かない'); for (const [x, y] of eyes(B)) assert(B.hollow[B.idx(x, y)], '目は、くり抜いた中にある'); }
}
for (const [k, seed] of [['myoo', 5], ['nio', 8], ['tenbu', 4], ['jizo', 9]]) { // 荒彫りのどの時点でも、宙に浮いた木は残らない。像そのものにも、離れた所はない
  const s = new Statue(seed, k), held = () => { const h = s.held(); for (let i = 0; i < h.length; i++) assert(h[i] || s.gone[i] || s.M[i] < 0.5, '浮いた木がない'); }; for (let y = 1.0; y > -1.2; y -= 0.22) for (let x = -0.8; x < 0.81; x += 0.16) if (!s.stage) { s.strike(x, y, true); if (s.strokes % 5 === 0) held(); } held();
  const c = Statue.prototype.held.call({ ...s, root: [s.ins.indexOf(1)], gone: s.ins.map(v => 1 - v) }); let n = 0, all = 0; s.ins.forEach((v, i) => { all += v; n += v && c[i]; }); assert(n === all && all > 20000, k + 'は一体');
}
{ // 鉈彫り：形より深くは入らない。寄木：弟子の材も、同じ手順なら同じ像
  const n = new Statue(30, 'nyorai', { nata: true }), l0 = (hew(n), [...n.log]); n.stand(true); const c = n.log.length; each(n, (x, y) => n.strike(x, y, true)); assert(n.D.every((v, i) => !n.ins[i] || n.H[i] >= n.S[i] - v - 1e-6)); const e = shelf.get(shelf.add(n, 'x', 'nata', { b: 2, l: [l0, n.log.slice(c)].map(q => shelf.pack(q)) })); assert(same(n, shelf.rebuild(e))); assert.equal(shelf.how(e), 'nata');
  const o = { q: [1, 2] }, a = carved(8, 'nio', [[], []], o), b = carved(8, 'nio', [[], []], o), z = carved(8, 'nio', [[], []]); assert(same(a, b) && a.done > z.done + 0.3, '弟子の分だけ進む');
}
assert(shelf.get(shelf.add(new Wood(1), 'x', 'yose')).old, '前の作り方の寄木は、写真だけ残す');
const k = new Blank(3); for (let q = 0; q < 6; q++) { k.begin(0, 0.9, 0.4); for (let y = 0.9; y > -0.9; y -= 0.02) k.move(0, y); k.end(); } assert(k.H.reduce((a, b) => Math.min(a, b)) >= -0.6601); assert.equal(k.damage, 0); // 無心：底は抜けない
for (let i = 0; i < 500; i++) assert(Math.abs(tiltOf(i)) * 57.3 > C.splitAim && Math.abs(tiltOf(i)) < 0.3); assert(glassy(new Wood(1, 'myoo')) && !glassy(new Wood(1, 'nyorai')));
console.log('ok');
