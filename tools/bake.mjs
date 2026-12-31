// 立体の式から、ゲームで使う網目（statues/<名前>.bin）を書き出す道具。遊ぶ時には使わない。
//   npm i meshoptimizer をした場所を MESHOPT に指定して： MESHOPT=/path/to/node_modules/meshoptimizer/index.js node tools/bake.mjs hanka
// 「すき間がある」で止まったら、GRID=1.013 のように、ます目の大きさを少しだけ変える。「点が多すぎる」なら TRI を減らす
// 名前の終わりの 2 は、前からある像（高さの表で作った像）と区別するためのもの。形の式は 2 を取った名前のファイル
// 式の値を細かいます目で調べ、面を張り、目立たない所の点を減らす。点ごとに、正しい面の向き・すみの暗さ・厚みも入れる。
import fs from 'fs'; import { Worker, isMainThread, workerData as D, parentPort } from 'worker_threads'; import { fileURLToPath } from 'url';
const name = isMainThread ? process.argv[2] || 'hanka' : D.name, { map, SKULL, FACE, BOX = [0.60, 0.56] } = await import(`./${name.replace(/2$/, '')}.mjs`);
const S = FACE ? 0.0036 * Math.max(0.78, Math.min(1, FACE.s / 0.160)) * (+process.env.GRID || 1) : 0.0036, B = 8, LO = [-BOX[0], -1.2, -BOX[1]], NB = [BOX[0] * 2, 2.4, BOX[1] * 2].map(v => Math.ceil(v / S / B) + 1), // 顔の小さい像は、ます目を細かくする
  at = (i, a) => LO[a] + i * S, { hypot, min, max, round } = Math;
const grad = (x, y, z, e = 0.0008) => { const n = [map(x + e, y, z) - map(x - e, y, z), map(x, y + e, z) - map(x, y - e, z), map(x, y, z + e) - map(x, y, z - e)], l = hypot(...n) || 1; return n.map(q => q / l); };
const open = u => { const e = new Map(); for (let i = 0; i < u.length; i += 3) for (let c = 0; c < 3; c++) { const a = u[i + c], b = u[i + (c + 1) % 3], h = Math.min(a, b) * 2 ** 26 + Math.max(a, b); e.set(h, (e.get(h) || 0) + 1); } return [...e.values()].filter(v => v < 2).length; }; // 片側にしか面のない辺
const cells = (a, c, b) => { const f = new Float32Array(9 * 9 * 9); let lo = 9, hi = -9; for (let y = 0, k = 0; y < 9; y++) for (let z = 0; z < 9; z++) for (let x = 0; x < 9; x++, k++) { const v = f[k] = map(at(a * B + x, 0), at(c * B + y, 1), at(b * B + z, 2)); lo = min(lo, v); hi = max(hi, v); } f.cut = lo < 0 && hi >= 0; return f; };
if (!isMainThread && D.pos) { const n = new Float32Array(D.pos.length); for (let i = 0; i < n.length; i += 3) n.set(grad(D.pos[i], D.pos[i + 1], D.pos[i + 2]), i); parentPort.postMessage(n); }
else if (!isMainThread) { // ます目を 8×8×8 のかたまりごとに調べる。面から遠いかたまりは飛ばす
  const out = [], R = S * B * 0.87; for (let c; (c = Atomics.add(D.next, 0, 1)) < NB[1];) for (let b = 0; b < NB[2]; b++) for (let a = 0; a < NB[0]; a++) {
    if (Math.abs(map(at(a * B + 4, 0), at(c * B + 4, 1), at(b * B + 4, 2))) > R * 1.25 + 0.012) continue; const f = cells(a, c, b); if (f.cut) out.push([a, c, b, f]);
  } parentPort.postMessage(out);
} else {
  const t0 = Date.now(), next = new Int32Array(new SharedArrayBuffer(4)), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
  const bl = (await Promise.all([0, 1, 2, 3].map(() => new Promise((ok, ng) => new Worker(fileURLToPath(import.meta.url), { workerData: { name, next } }).on('message', ok).on('error', ng))))).flat(); say('かたまり', bl.length);
  { const has = new Set(bl.map(([a, c, b]) => a + ',' + c + ',' + b)), n0 = bl.length; for (const [a, c, b, f] of bl) for (const [x, y, z, o, p, q] of [[-1, 0, 0, 0, 9, 81], [1, 0, 0, 8, 9, 81], [0, -1, 0, 0, 1, 9], [0, 1, 0, 648, 1, 9], [0, 0, -1, 0, 1, 81], [0, 0, 1, 72, 1, 81]]) { const k = [a + x, c + y, b + z], h = k.join(); if (has.has(h) || k.some((v, i) => v < 0 || v >= NB[i])) continue; let m = 0; for (let u = 0; u < 9; u++) for (let v = 0; v < 9; v++) m += f[o + u * p + v * q] < 0; if (m && m < 81) { has.add(h); bl.push([...k, cells(...k)]); } } if (bl.length > n0) say('飛ばしすぎを補う', bl.length - n0); } // 面が続いているのに、遠いと見て飛ばしたかたまりを足す
  // 面の通るます目ごとに 1 点を置き、となりどうしを四角でつなぐ
  const W = NB[0] * B + 2, H = NB[1] * B + 2, id = new Map(), key = (i, j, k) => (j * 4096 + k) * 4096 + i, P = [], I = []; void W; void H;
  for (const [a, c, b, f] of bl) for (let y = 0; y < 8; y++) for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) {
    const o = (y * 9 + z) * 9 + x, v = [0, 1, 9, 10, 81, 82, 90, 91].map(q => f[o + q]), n = v.reduce((s, q) => s + (q < 0), 0); if (!n || n === 8) continue; let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [p, q] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]), L = (e, w) => ((p >> w & 1) * (1 - t) + (q >> w & 1) * t); sx += L(0, 0); sz += L(0, 1); sy += L(0, 2); m++; }
    id.set(key(a * B + x, c * B + y, b * B + z), P.length / 3); P.push(at(a * B + x + sx / m, 0), at(c * B + y + sy / m, 1), at(b * B + z + sz / m, 2));
  }
  const g = (i, j, k) => id.get(key(i, j, k)), quad = (a, b, c, d, w) => { if (a === undefined || b === undefined || c === undefined || d === undefined) return; if (w) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (const [a, c, b, f] of bl) for (let y = 0; y < 8; y++) for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) { const o = (y * 9 + z) * 9 + x, v = f[o] < 0, i = a * B + x, j = c * B + y, k = b * B + z;
    if (v !== f[o + 1] < 0) quad(g(i, j - 1, k - 1), g(i, j, k - 1), g(i, j, k), g(i, j - 1, k), v); if (v !== f[o + 81] < 0) quad(g(i - 1, j, k - 1), g(i - 1, j, k), g(i, j, k), g(i, j, k - 1), v); if (v !== f[o + 9] < 0) quad(g(i - 1, j - 1, k), g(i, j - 1, k), g(i, j, k), g(i - 1, j, k), v); }
  { const g = new Uint32Array(P.length / 3).map((_, i) => i), f = i => { while (g[i] !== i) i = g[i] = g[g[i]]; return i; }, n = new Map(); for (let i = 0; i < I.length; i += 3) { g[f(I[i])] = f(I[i + 1]); g[f(I[i + 1])] = f(I[i + 2]); } for (let i = 0; i < I.length; i += 3) { const r = f(I[i]); n.set(r, (n.get(r) || 0) + 1); } const sorted = [...n].sort((a, b) => b[1] - a[1]), [top] = sorted[0]; for (const [r, c] of sorted.slice(1, 9)) if (c > 60) say('離れた部分を除く', c, [0, 1, 2].map(k => P[r * 3 + k].toFixed(3)).join()); let o = 0; for (let i = 0; i < I.length; i += 3) if (f(I[i]) === top) { I[o] = I[i]; I[o + 1] = I[i + 1]; I[o + 2] = I[i + 2]; o += 3; } I.length = o; } // 像から離れた切れはしは、取り除く
  say('点', P.length / 3, '三角', I.length / 3, '開いた辺', open(I));
  const N = new Float32Array(P.length), pos = Float32Array.from(P); { const q = Math.ceil(pos.length / 12) * 3; await Promise.all([0, 1, 2, 3].map(k => new Promise((ok, ng) => new Worker(fileURLToPath(import.meta.url), { workerData: { name, pos: pos.slice(k * q, (k + 1) * q) } }).on('message', n => { N.set(n, k * q); ok(); }).on('error', ng)))); } say('向き');
  const { MeshoptSimplifier: M } = await import(process.env.MESHOPT); await M.ready; const TRI = +process.env.TRI || 52000;
  const N2 = N.slice(); if (FACE) for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] > FACE.cy - FACE.s * 1.6 && SKULL(pos[i], pos[i + 1], pos[i + 2])) for (let c = 0; c < 3; c++) N2[i + c] *= 2.4; // 顔は細かく残す
  let [ix, err] = M.simplifyWithAttributes(Uint32Array.from(I), pos, 3, N2, 3, [0.35, 0.35, 0.35], null, TRI * 3, 0.02, ['Prune']); say('減らした', ix.length / 3, '開いた辺', open(ix), '誤差', err.toFixed(5));
  { const g = new Map(), f = i => { while (g.get(i) !== i) i = g.get(i); return i; }, n = new Map(); for (const i of ix) g.set(i, i); const join = (a, b) => { a = f(a); b = f(b); if (a !== b) g.set(a, b); }; for (let i = 0; i < ix.length; i += 3) { join(ix[i], ix[i + 1]); join(ix[i + 1], ix[i + 2]); } for (let i = 0; i < ix.length; i += 3) { const r = f(ix[i]); n.set(r, (n.get(r) || 0) + 1); } const [top] = [...n].sort((a, b) => b[1] - a[1])[0]; if (n.size > 1) say('減らした時の切れはしを除く', [...n.values()].sort((a, b) => b - a).slice(1).join()); ix = ix.filter((_, i) => f(ix[i - i % 3]) === top); }
  // 長すぎる辺は二つに分ける（荒彫りの凹凸を出すため）
  let V = Array.from(pos), T = Array.from(ix); const E = FACE ? 0.046 : 0.034;
  for (let q = 0; q < 6; q++) { const mid = new Map(), o = []; let n = 0; const edge = (a, b) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; if (mid.has(k)) return mid.get(k); let r = -1; if (hypot(V[a * 3] - V[b * 3], V[a * 3 + 1] - V[b * 3 + 1], V[a * 3 + 2] - V[b * 3 + 2]) > E) { const p = [0, 1, 2].map(c => (V[a * 3 + c] + V[b * 3 + c]) / 2), g = grad(...p), d = max(-0.004, min(0.004, map(...p))); r = V.length / 3; V.push(p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d); n++; } mid.set(k, r); return r; };
    for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i], T[i + 1], T[i + 2]], m = [edge(a, b), edge(b, c), edge(c, a)], k = m.filter(x => x >= 0).length; if (!k) o.push(a, b, c); else if (k === 3) o.push(a, m[0], m[2], m[0], b, m[1], m[2], m[1], c, m[0], m[1], m[2]); else { let R = [a, b, c], s = m; const turn = () => { R = [R[1], R[2], R[0]]; s = [s[1], s[2], s[0]]; }; if (k === 1) { while (s[0] < 0) turn(); o.push(R[0], s[0], R[2], s[0], R[1], R[2]); } else { while (s[2] >= 0) turn(); o.push(s[0], R[1], s[1], R[0], s[0], s[1], R[0], s[1], R[2]); } } }
    T = o; if (!n) break; } say('分けた後', T.length / 3);
  // 描く順に並べ直し、使う点だけを残す
  const { MeshoptEncoder: Q } = await import(process.env.MESHOPT); await Q.ready; const u = Uint32Array.from(T), [re, cnt] = Q.reorderMesh(u, true, true), X = new Float32Array(cnt * 3); for (let i = 0; i < re.length; i++) if (re[i] < cnt) for (let c = 0; c < 3; c++) X[re[i] * 3 + c] = V[i * 3 + c]; if (cnt > 65535) throw new Error('点が多すぎる ' + cnt);
  if (open(u)) throw new Error('すき間がある ' + open(u));
  const buf = Buffer.alloc(16 + cnt * 12 + u.length * 2); buf.write('BUTU', 0); buf.writeUInt32LE(cnt, 4); buf.writeUInt32LE(u.length, 8); let o = 16;
  for (let i = 0; i < cnt; i++) for (let c = 0; c < 3; c++, o += 2) buf.writeInt16LE(round(X[i * 3 + c] * 24000), o);
  for (let i = 0; i < cnt; i++) { const p = [0, 1, 2].map(c => X[i * 3 + c]), n = grad(...p), at = q => map(p[0] + n[0] * q, p[1] + n[1] * q, p[2] + n[2] * q); let ao = 0; for (const q of [0.01, 0.025, 0.06, 0.12]) ao += max(0, q - at(q)) / q; let th = 0.09; for (let q = 0.006; q < 0.18; q += 0.006) if (at(-q) > 0) { th = q / 2; break; }
    for (let c = 0; c < 3; c++) buf.writeInt8(round(n[c] * 127), o++); buf.writeUInt8(round(255 * max(0, min(1, 1 - ao * 0.24))), o++); buf.writeUInt8(round(255 * min(1, th / 0.09)), o++); buf.writeUInt8(SKULL(...p) ? 1 : 0, o++); }
  for (const q of u) { buf.writeUInt16LE(q, o); o += 2; }
  fs.mkdirSync(new URL('../statues/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL(`../statues/${name}.bin`, import.meta.url), buf); say('点', cnt, '三角', u.length / 3, 'バイト', buf.length); if (FACE) say(JSON.stringify(FACE));
}
