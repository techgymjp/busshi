// 立体の像：どの向きからも彫れる。聞かずに叩き続けると、ゆがむ。手順から同じ像が戻る。
import assert from 'assert'; import fs from 'fs';
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); }, removeItem(k) { delete this.d[k]; } }; globalThis.navigator ??= { language: 'ja' }; globalThis.location ??= { search: '' };
const { load, solid, block, Solid, SOLIDS } = await import('../js/solid.js'), { C } = await import('../js/config.js'), shelf = await import('../js/shelf.js');
const read = async u => { const b = fs.readFileSync(new URL('../' + u, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
// 像の名前を渡すと、その像だけを調べる（いくつかに分けて同時に走らせられる）
const only = process.argv.slice(2); assert(only.every(k => SOLIDS[k])); for (const k of only.length ? only : Object.keys(SOLIDS)) {
  const m = await load(k, read); assert(Array.from({ length: m.n }, (_, i) => i * 3).every(i => Math.abs(m.P[i]) < 0.85 && Math.abs(m.P[i + 1]) <= 1.2 && Math.abs(m.P[i + 2] + 0.36) < 0.36 + m.deep), '木からはみ出す'); if (k === 'hanka') assert.equal(m.deep, 0.17, '前からの棚の像が変わる'); assert(m.n < 65536 && m.ix.length / 3 < 120000);
  { const e = new Map(), g = Array.from({ length: m.n }, (_, i) => i), f = i => { while (g[i] !== i) i = g[i] = g[g[i]]; return i; }; for (let i = 0; i < m.ix.length; i += 3) for (let c = 0; c < 3; c++) { const a = m.ix[i + c], b = m.ix[i + (c + 1) % 3], h = Math.min(a, b) * 65536 + Math.max(a, b); e.set(h, (e.get(h) || 0) + 1); g[f(a)] = f(b); } assert([...e.values()].every(n => n > 1), 'すき間がある'); assert.equal(new Set(g.map((_, i) => f(i))).size, 1, '浮いた木がある'); }
  const b = block(k, 5); for (let q = 0; q < 4; q++) for (let y = 1.1; y > -1.2; y -= 0.1) for (let x = -0.82; x < 0.83; x += 0.08) { const i = b.idx(x, y); if (b.cleared < C.hewDone && !b.ins[i] && !b.gone[i]) b.strike(x, y, true); } assert(b.cleared >= C.hewDone);
  // よく聞く人は、木がなくなったら止める。聞かない人は、同じ所を叩き続ける
  const carve = (s, stop, more) => { s.quiet = true; const r = s.sizes[s.part], [y1, y0, w] = s.part ? [1.15, 0.45, 0.25] : [1.15, -1.2, 0.6]; for (let q = 0; q < 2; q++) for (let a = 0; a < 6.2; a += Math.PI / (s.part ? 4 : 2)) { const c = Math.cos(a), n = Math.sin(a); for (let y = y1; y > y0; y -= r * 0.9) for (let x = -w; x < w; x += r * 0.8) for (let z = 0; z < 5 + more; z++) { const p = s.ray([x * c + 3 * n, y, -0.36 - x * n + 3 * c], [-n, 0, -c]); if (!p || !more && s.tap(p) > stop || !s.strike(p, !z)) break; } } s.quiet = false; s.shade(true); return s; };
  const good = carve(new Solid(b.mesh, 5, b).stand(true), 0.85, 0), back = good.L.reduce((n, l, i) => n + (m.N[i * 3 + 2] < -0.7 && l < 0.01), 0); console.log(k, 'よく聞く', good.done.toFixed(2), good.odd.toFixed(3)); assert(good.done > 0.6 && good.odd < 0.08); assert(back > 500, '後ろも彫れる');
  const bad = carve(new Solid(b.mesh, 5, b).stand(true), 9, 4); console.log(k, '聞かない', bad.odd.toFixed(3)); assert(bad.odd > 0.4 && bad.odd > good.odd * 5);
  for (let i = 0; i < bad.W.length; i += 3) assert(Math.hypot(bad.W[i], bad.W[i + 1], bad.W[i + 2]) < C.warpMax * 1.3); assert(bad.D.every(d => d <= C.overMax * 1.3)); // ゆがんでも、壊れはしない
  // 彫り残しや叩きすぎが、針のようなとげにならない（半跏は、前に彫られた像の形を守るため計算が前のまま）
  const thorn = (s, t) => { const g = m.next; if (!g) return; const dev = (A, i) => { const n = g.at[i + 1] - g.at[i]; let v = [0, 0, 0]; for (let j = g.at[i]; j < g.at[i + 1]; j++) for (let c = 0; c < 3; c++) v[c] += A[g.to[j] * 3 + c] / n; return Math.hypot(...v.map((q, c) => q - A[i * 3 + c])); }; let top = 0, n = 0; for (let i = 0; i < m.n; i++) if (m.skull[i]) { const e = dev(s.pos, i) - dev(m.P, i); top = Math.max(top, e); if (e > 0.012) n++; } console.log(k, 'とげ', t, n, top.toFixed(3)); assert(t === 'よく聞く' ? top < 0.02 && n < 10 : top < 0.045 && n < 60, 'とげがある'); };
  bad.part = 1; carve(bad, 9, 2); thorn(bad, '聞かない');
  good.part = 1; carve(good, 0.85, 0); thorn(good, 'よく聞く'); console.log(k, '顔', good.done.toFixed(2), good.odd.toFixed(3)); assert(good.done > 0.9 && good.odd < 0.12);
  const id = shelf.add(good, 'x', '', { b: 2, l: [shelf.pack(b.log), shelf.pack3(good.logs[0]), shelf.pack3(good.logs[1])] }), r = shelf.rebuild(shelf.get(id)); assert(id && r.kind === k); assert(r.pos.every((v, i) => Math.abs(v - good.pos[i]) < 1e-6), '棚の像がちがう'); assert(r.nor.every((v, i) => Math.abs(v - good.nor[i]) < 40)); console.log('棚の大きさ', localStorage.d['busshi.shelf']?.length);
}
console.log('ok');
