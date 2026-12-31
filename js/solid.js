// 立体の像。どの向きからも、トントンと叩いて彫れる。画面にも音にも触れない、計算だけの部分。
// 形は statues/ の網目（点と三角）。点ごとに「残りの木の厚み」を持ち、叩くと当たった所のまわりが薄くなる。
// 中の形（P）は読みこんだ時に決まり、その後は変えない。
import { C } from './config.js';
import { NX, NY, SX, SY, smooth, clamp, noise, grid, eyes } from './wood.js';
import { MIDZ } from './body.js';
import { Statue, quarter } from './statue.js';
const { min, max, hypot, floor, round, sqrt, sin, cos } = Math;
export const DEEP = 0.17; // 立体の像は奥行きがあるので、木を前と後ろへこれだけ厚くする（足りない像は、もっと厚く）
// 立体の像と、顔のある所。名前の終わりの 2 は、前からある像（高さの表の像）と分けるための印。head は、玉眼を入れる像の頭（tools/ と同じ、中心・大きさ・うつむき・振り向き・かしげ）
export const SOLIDS = {
  shaka: { cx: 0, cy: 0.72, s: 0.1789, rot: 0 },
  amida: { cx: 0, cy: 0.72, s: 0.183, rot: 0 },
  dainichi2: { cx: 0, cy: 0.655, s: 0.1643, rot: 0 },
  hanka: { cx: -0.04, cy: 0.705, s: 0.165, rot: 0.1 },
  juichimen: { cx: -0.012, cy: 0.825, s: 0.1227, rot: 0.02 },
  senju: { cx: 0, cy: 0.59, s: 0.1456, rot: 0 },
  kannon: { cx: 0, cy: 0.87, s: 0.1082, rot: 0 },
  jizo2: { cx: 0, cy: 0.83, s: 0.1456, rot: 0 },
  fudo: { cx: 0, cy: 0.655, s: 0.1851, rot: 0, head: [0, 0.625, 0.055, 0.178, 0.12, 0, 0] },
  bishamon: { cx: 0, cy: 0.72, s: 0.1123, rot: 0, head: [0, 0.690, 0.030, 0.108, 0.03, 0, 0] },
  nio2: { cx: -0.075, cy: 0.73, s: 0.1477, rot: -0.06, head: [-0.075, 0.700, 0.075, 0.142, 0.06, 0.42, -0.06] },
  ashura: { cx: 0, cy: 0.785, s: 0.1165, rot: 0 },
  muchaku: { cx: 0, cy: 0.83, s: 0.1456, rot: 0.03, head: [0, 0.800, 0.085, 0.140, 0.16, 0, 0.03] },
};
// 頭の向き。像の点を、顔の中での位置（目は左右 0.41、高さ 0.03）に直す行列（列ごと）
export function headOf(f) { const [x, y, z, s, a, b, c] = f.head, cp = cos(a), sp = sin(a), cy = cos(b), sy = sin(b), cr = cos(c), sr = sin(c), X = [cr * cy, sr * cy, sy], Z = [-cr * sy, -sr * sy, cy], Y = [-sr * cp + Z[0] * sp, cr * cp + Z[1] * sp, Z[2] * sp], W = [sr * sp + Z[0] * cp, -cr * sp + Z[1] * cp, Z[2] * cp]; return { c: [x, y, z + MIDZ], s, m: [0, 1, 2].flatMap(i => [X[i] / s, Y[i] / s, W[i] / s]), at: p => [0, 1, 2].map(i => [x, y, z + MIDZ][i] + s * (X[i] * p[0] + Y[i] * p[1] + W[i] * p[2])) }; }
export const eyesOf = w => { const f = w.face; if (!f.head) return eyes(w); const h = headOf(f); return [-0.41, 0.41].map(u => { const p = h.at([f.turn ? u * 0.74 : u, 0.03, f.turn ? 0.6 : 0.95]); return [f.turn ? -p[0] : p[0], p[1]]; }); };
// 割矧ぎで割る面の、中央の高さでの奥行き。頭のまん中を通す
export const splitAt = (w, tilt) => { const { P, skull } = w.mesh; if (!w.mesh.mid) { let z = 0, n = 0; for (let i = 0; i < skull.length; i++) if (skull[i]) { z += P[i * 3 + 2]; n++; } w.mesh.mid = z / n - 0.02; } return w.mesh.mid + tilt * w.face.cy; };
export const plain = k => k.replace(/2$/, ''); // 文言を引く時の名前

const ready = {}, wait = {};
export const got = k => ready[k];
// 網目を読みこむ。同じ像は 1 度だけ
export const load = (k, read = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.arrayBuffer(); }) => wait[k] ??= read(`statues/${k}.bin`).then(b => (ready[k] = parse(k, b))).catch(e => { delete wait[k]; throw e; });
export function parse(name, b) {
  const v = new DataView(b), n = v.getUint32(4, true), t = v.getUint32(8, true), q = new Int16Array(b, 16, n * 3), a = new Uint8Array(b, 16 + n * 6, n * 6), ix = new Uint16Array(b.slice(16 + n * 12, 16 + n * 12 + t * 2)), P = new Float32Array(n * 3), N = new Float32Array(n * 3), ao = new Uint8Array(n), th = new Float32Array(n), skull = new Uint8Array(n);
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { P[i * 3 + c] = q[i * 3 + c] / 24000 + (c === 2 ? MIDZ : 0); N[i * 3 + c] = (a[i * 6 + c] << 24 >> 24) / 127; } ao[i] = a[i * 6 + 3]; th[i] = a[i * 6 + 4] / 255; skull[i] = a[i * 6 + 5]; }
  // なめらかにならした形。荒彫りの時は、細かい所がまだ見えない
  let A = P.slice(), B = new Float32Array(n * 3); const deg = new Uint16Array(n); for (const i of ix) deg[i] += 2;
  for (let k = 0; k < 36; k++) { B.fill(0); for (let i = 0; i < t; i += 3) { const x = ix[i] * 3, y = ix[i + 1] * 3, z = ix[i + 2] * 3; for (let c = 0; c < 3; c++) { const p = A[x + c], r = A[y + c], s = A[z + c]; B[x + c] += r + s; B[y + c] += p + s; B[z + c] += p + r; } } for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) B[i * 3 + c] = deg[i] ? 0.4 * A[i * 3 + c] + 0.6 * B[i * 3 + c] / deg[i] : A[i * 3 + c]; [A, B] = [B, A]; }
  const G = new Float32Array(n * 3), area = new Float32Array(n); facing(P, ix, G, area); const mark = new Float32Array(n * 3); facing(A, ix, mark); unit(mark);
  // ゆがみにくさ。細い所と台の底は動きにくい。となりとの差が大きいと形が裂けて見えるので、よくならす
  const even = (f, k) => { let g = new Float32Array(n); while (k--) { g.fill(0); for (let i = 0; i < t; i += 3) { const x = ix[i], y = ix[i + 1], z = ix[i + 2]; g[x] += f[y] + f[z]; g[y] += f[x] + f[z]; g[z] += f[x] + f[y]; } for (let i = 0; i < n; i++) g[i] = deg[i] ? g[i] / deg[i] : f[i]; [f, g] = [g, f]; } return f; };
  let flex = new Float32Array(n); for (let i = 0; i < n; i++) flex[i] = smooth(0.16, 0.55, th[i]) * smooth(-1.19, -1.03, P[i * 3 + 1]);
  flex = even(flex, 30);
  const sink = even(th.map(v => v * 0.024), 12); // 太さに合わせた、へこみの限度
  let far = 0; for (let i = 2; i < P.length; i += 3) far = max(far, Math.abs(P[i] - MIDZ));
  // となりの点の表。半跏は、前に彫られた像の形を変えないため、使わない
  let next = null; if (name !== 'hanka') { const at = new Uint32Array(n + 1); for (let i = 0; i < n; i++) at[i + 1] = at[i] + deg[i]; const to = new Uint16Array(at[n]), w = at.slice(); for (let i = 0; i < t; i += 3) for (let c = 0; c < 3; c++) { const v = ix[i + c]; to[w[v]++] = ix[i + (c + 1) % 3]; to[w[v]++] = ix[i + (c + 2) % 3]; } next = { at, to };
    for (let k = 0; k < 14; k++) { const o = mark.slice(); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { let v = o[i * 3 + c]; for (let j = at[i]; j < at[i + 1]; j++) v += o[to[j] * 3 + c]; mark[i * 3 + c] = v / (1 + at[i + 1] - at[i]); } unit(mark); }
    // 顔の範囲から漏れた点は、彫れずにとげになる。まわりが顔なら、顔に入れる
    for (let k = 0; k < 6; k++) { const o = skull.slice(); for (let i = 0; i < n; i++) if (!o[i]) { let v = 0; for (let j = at[i]; j < at[i + 1]; j++) v += o[to[j]]; if (v * 2 > at[i + 1] - at[i]) skull[i] = 1; } }
    next.rim = even(Float32Array.from(skull), 8).map(v => smooth(0.5, 0.95, v)); } // 細かい粒の先では、ならした形の向きが乱れて、木がとげのように見える。向きもならす
  return { name, n, next, deep: max(DEEP, far + MIDZ + 0.01), flex, sink, P, N, Q: A, NQ: mark, G: unit(G), area, ao, th, skull, ix, face: SOLIDS[name] };
}
function facing(P, ix, G, area) { for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], n = y * w - z * v, m = z * u - x * w, o = x * v - y * u; for (const k of [a, b, c]) { G[k] += n; G[k + 1] += m; G[k + 2] += o; } if (area) { const s = hypot(n, m, o) / 6; area[a / 3] += s; area[b / 3] += s; area[c / 3] += s; } } }
const unit = G => { for (let i = 0; i < G.length; i += 3) { const l = hypot(G[i], G[i + 1], G[i + 2]) || 1; G[i] /= l; G[i + 1] /= l; G[i + 2] /= l; } return G; };
// 前から見た高さの表。シルエットの段階では、これを墨線にする
function front(m) {
  if (m.form) return m.form; const F = new Float32Array(NX * NY).fill(-9), DX = SX / (NX - 1), DY = SY / (NY - 1), { P, ix } = m;
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], x = [a, b, c].map(k => (P[k] + SX / 2) / DX), y = [a, b, c].map(k => (P[k + 1] + SY / 2) / DY), d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (d <= 0) continue;
    for (let v = max(0, Math.ceil(min(...y))); v <= min(NY - 1, max(...y)); v++) for (let u = max(0, Math.ceil(min(...x))); u <= min(NX - 1, max(...x)); u++) { const p = ((u - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (v - y[0])) / d, q = ((x[1] - x[0]) * (v - y[0]) - (u - x[0]) * (y[1] - y[0])) / d; if (p < 0 || q < 0 || p + q > 1) continue; const z = P[a + 2] + (P[b + 2] - P[a + 2]) * p + (P[c + 2] - P[a + 2]) * q, k = v * NX + u; if (z > F[k]) F[k] = z; } }
  const r = {}; return m.form = { head: m.face, sit: true, at(x, y) { const k = clamp(round((y + SY / 2) / DY), 0, NY - 1) * NX + clamp(round((x + SX / 2) / DX), 0, NX - 1), z = F[k]; r.h = z < -5 ? -1 : clamp(z - MIDZ, 0.004, 0.345); r.head = false; r.part = 3; return r; } };
}
// シルエットを彫る前の、四角い木
export function block(k, seed) { const m = ready[k], s = new Statue(seed, k, { form: front(m) }); s.deepen = m.deep; s.mesh = m; for (let i = 0; i < s.H.length; i++) s.H[i] += m.deep; s.B.fill(2 * MIDZ - m.deep); return s; }
// 手順から、同じ像を組み立てる。l: [シルエット, 体, 顔]
export function solid(k, seed, l, o = {}) { const b = block(k, seed).run(l[0]); if (l.length < 2) return b; const s = new Solid(b.mesh, seed, b); s.scoop = !!o.nata; s.stand(true); if (o.q) s.helped(o.q); s.run(l[1]); if (l.length > 2) { s.part = 1; s.run(l[2]); } return s; }

// 小刀でそいだ面の集まり（立体）
const hs = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function chop(x, y, z) { const i = floor(x), j = floor(y), k = floor(z); let a = 9; for (let r = -1; r <= 1; r++) for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const u = i + p, v = j + q, w = k + r; a = min(a, (u + hs(u, v, w) - x) ** 2 + (v + hs(u + 57, v + 13, w) - y) ** 2 + (w + hs(u, v + 31, w + 71) - z) ** 2); } return 0.55 - a; }

export class Solid extends Statue {
  constructor(mesh, seed, st) {
    super(seed, mesh.name, { bare: true }); const { n, P, skull } = this.mesh = mesh; Object.assign(this, { solid: true, stage: 1, part: 0, logs: [[], []], strokes: st?.strokes || 0, face: mesh.face, gx: 0, gy: mesh.face.cy, foot: 0.52, sizes: [C.solidSize, C.solidFace * mesh.face.s / 0.165], deeps: [C.solidDeep, C.solidFaceDeep], L: new Float32Array(n), D: new Float32Array(n), W: new Float32Array(n * 3), pos: P.slice(), nor: new Int16Array(n * 4), hitv: new Uint8Array(n), moved: true, spot: null, from: null, t: 1, flex: mesh.flex });
    for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = skull[i] ? 0.72 : 1; this.L[i] = max(0.026, (0.026 + 0.060 * chop(x * 7.5 + 3, y * 4.8 + seed % 13, z * 7.5) + 0.024 * noise(x * 5 + z * 4, y * 4 + 7)) * k); if (st) { const j = st.idx(x, y); if (st.D[j]) this.D[i] = min(C.overMax, mesh.sink[i], st.D[j] * 0.5) * this.flex[i]; } }
    this.all();
  }
  get log() { return this.logs[this.part]; } set log(v) { if (this.logs) this.logs[this.part] = v; }
  on() { return true; }
  posOf(i) { return [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]; }
  // 残りの木・へこみ・ずれから、点の置き場所を決める。木が残っている間は、ならした形に近い
  put(i) {
    const { P, N, Q, NQ, next } = this.mesh, l = this.L[i], k = smooth(0.004, 0.034, l), kn = next ? smooth(0, 0.006, l) : k, a = i * 3, d = this.D[i]; let e = 1; if (this.t < 1) e = this.t * this.t * (3 - 2 * this.t);
    for (let c = 0; c < 3; c++) { const p = a + c, n = N[p] + (NQ[p] - N[p]) * kn; this.pos[p] = P[p] + (Q[p] - P[p]) * k + n * l - NQ[p] * d + this.W[p]; }
    if (e < 1) { const z = this.pos[a + 2] - MIDZ; this.pos[a + 2] = MIDZ + z + (Math.sign(NQ[a + 2] || 1) * (-MIDZ + this.mesh.deep) - z) * (1 - e) * 0.9; }
  }
  // 面の向き。変わった点のまわりだけ求め直す
  shade(all) {
    const { ix, N, G } = this.mesh, F = this.hitv, g = this.gn ??= new Float32Array(this.mesh.n * 3), pos = this.pos; if (all) F.fill(1);
    const near = this.nb ??= new Uint8Array(this.mesh.n); near.fill(0); for (let i = 0; i < ix.length; i += 3) if (F[ix[i]] | F[ix[i + 1]] | F[ix[i + 2]]) near[ix[i]] = near[ix[i + 1]] = near[ix[i + 2]] = 1; for (let i = 0; i < near.length; i++) if (near[i]) g[i * 3] = g[i * 3 + 1] = g[i * 3 + 2] = 0;
    for (let i = 0; i < ix.length; i += 3) { const p = ix[i], q = ix[i + 1], r = ix[i + 2]; if (!(near[p] | near[q] | near[r])) continue; const a = p * 3, b = q * 3, c = r * 3, x = pos[b] - pos[a], y = pos[b + 1] - pos[a + 1], z = pos[b + 2] - pos[a + 2], u = pos[c] - pos[a], v = pos[c + 1] - pos[a + 1], w = pos[c + 2] - pos[a + 2], n = y * w - z * v, m = z * u - x * w, o = x * v - y * u; if (near[p]) { g[a] += n; g[a + 1] += m; g[a + 2] += o; } if (near[q]) { g[b] += n; g[b + 1] += m; g[b + 2] += o; } if (near[r]) { g[c] += n; g[c + 1] += m; g[c + 2] += o; } }
    for (let i = 0; i < near.length; i++) if (near[i]) { // 彫り終えた所は、形の式から求めた正しい向きに、ずれた分だけを足す
      const a = i * 3, l = hypot(g[a], g[a + 1], g[a + 2]) || 1, k = this.scoop ? 0.9 : smooth(0.003, 0.022, this.L[i]), v = [0, 1, 2].map(c => { const q = g[a + c] / l; return q * k + (N[a + c] + q - G[a + c]) * (1 - k); }), m = hypot(...v) || 1; for (let c = 0; c < 3; c++) this.nor[i * 4 + c] = v[c] / m * 32767; this.nor[i * 4 + 3] = (1 - smooth(0.003, 0.030, this.L[i])) * 32767;
    } F.fill(0); this.moved = true;
  }
  all() { for (let i = 0; i < this.mesh.n; i++) this.put(i); this.shade(true); }
  stand(now) { this.t = now ? 1 : 0; this.from = now ? null : true; this.all(); return this; }
  flake(dt) { if (!this.from) return null; this.t = min(1, this.t + dt / 0.9); if (this.t >= 1) this.from = null; this.all(); const o = []; for (let i = (this.t * 97 | 0) % 61; i < this.mesh.n; i += 2711) o.push(i); return o; }
  // 視線が最初に当たる所。e:目の位置 d:向き
  ray(e, d) {
    const { ix } = this.mesh, p = this.pos; let best = 1e9; for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2], hx = d[1] * w - d[2] * v, hy = d[2] * u - d[0] * w, hz = d[0] * v - d[1] * u, k = x * hx + y * hy + z * hz; if (k < 1e-12) continue;
      const sx = e[0] - p[a], sy = e[1] - p[a + 1], sz = e[2] - p[a + 2], q = (sx * hx + sy * hy + sz * hz) / k; if (q < 0 || q > 1) continue; const qx = sy * z - sz * y, qy = sz * x - sx * z, qz = sx * y - sy * x, r = (d[0] * qx + d[1] * qy + d[2] * qz) / k; if (r < 0 || q + r > 1) continue; const t = (u * qx + v * qy + w * qz) / k; if (t > 0 && t < best) best = t;
    } return best < 1e9 ? [e[0] + d[0] * best, e[1] + d[1] * best, e[2] + d[2] * best] : null;
  }
  low(i) { return this.scoop ? this.marks()[i] : this.part ? 0 : this.mesh.skull[i] ? 0.018 : 0; } // 体を彫る間は、顔の細かい所までは彫らない
  mine(i) { return !this.part || this.mesh.skull[i]; }
  strike(p, first) {
    if (this.scoop) return this.gouge(p, first);
    const [x, y, z] = p.map(grid), log = this.log; if (first || !log.length) log.push([x, y, z]); else log.at(-1).push(x, y, z); this.strokes++;
    const R = this.sizes[this.part], deep = this.deeps[this.part], q = this.pos, F = this.hitv, S = this.strokes, T = this.hits = []; let left = 0, w = 0, over = 0;
    for (let i = 0, a = 0; i < this.mesh.n; i++, a += 3) { const dy = q[a + 1] - y; if (dy > R || dy < -R) continue; const dx = q[a] - x, dz = q[a + 2] - z, e = (dx * dx + dy * dy * 0.7 + dz * dz) / (R * R); if (e >= 1 || !this.mine(i)) continue;
      const k = (1 - e) * this.mesh.area[i], b = deep * (1 - e) * (0.86 + 0.28 * noise(q[a] * 46 + S, q[a + 1] * 7 + q[a + 2] * 40)), c = min(max(0, this.L[i] - this.low(i)), b); this.L[i] -= c; T.push(i); over += (b - c) * this.mesh.area[i]; left += this.L[i] * k; w += k; F[i] = 1; }
    if (!w) return null; this.fall(T); const o = this.press(x, y, z, over / w / deep, R); for (const i of T) this.put(i); if (!this.quiet) this.shade(); return { left: left / w, over: o };
  }
  // 鉈彫り。丸のみですくった跡が 1 つずつ残る。形より深くは入らない
  gouge(p, first) {
    const [x, y, z] = p.map(grid), log = this.log; if (first || !log.length) log.push([x, y, z]); else log.at(-1).push(x, y, z); this.strokes++; const R = C.nataSolid, q = this.pos, T = [], H = []; let b = 9, h = 0, left = 0;
    for (let i = 0, a = 0; i < this.mesh.n; i++, a += 3) { const e = ((q[a] - x) ** 2 + ((q[a + 1] - y) * 1.25) ** 2 + (q[a + 2] - z) ** 2) / (R * R); if (e < b) { b = e; h = i; } if (e < 1) T.push(i, e); } if (!T.length) return null;
    const lo = this.marks(), base = max(0, this.L[h] - lo[h] - 0.026); for (let k = 0; k < T.length; k += 2) { const i = T[k]; this.L[i] = min(this.L[i], lo[i] + base * (1 + 0.6 * T[k + 1])); left += this.L[i]; this.hitv[i] = 1; H.push(i); } this.fall(H); for (const i of H) this.put(i); if (!this.quiet) this.shade(); return { left: left / T.length * 2, over: 0 };
  }
  // 丸のみの跡。浅いくぼみが並び、間に細い峰が残る。顔では小さく浅い
  marks() { if (this.lo) return this.lo; const { n, P, skull } = this.mesh, o = this.lo = new Float32Array(n); for (let i = 0; i < n; i++) { const f = skull[i], k = f ? 1.9 : 1, x = P[i * 3] * k, y = P[i * 3 + 1] * k, z = P[i * 3 + 2] * k; o[i] = (f ? 0.001 : 0.004) + (f ? 0.007 : 0.017) * clamp(0.55 - chop(x * 15 + 9, y * 10.5 + this.seed % 13, z * 15), 0, 0.8); } return o; }
  // 弟子が 1 つの材を彫る。だいたい彫れるが、木を残したり、少し叩きすぎたりする
  helped(l) {
    const { P, skull, sink } = this.mesh; for (const q of l) for (let i = 0; i < this.mesh.n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (skull[i] || quarter(x, y) !== q) continue; const a = noise(x * 6 + z * 5 + q * 9, y * 6 + z), b = noise(x * 5 + z * 4 + 40, y * 5 + q * 7); this.L[i] *= smooth(0.60, 0.95, a) * 0.6; this.D[i] = max(this.D[i], min(C.overMax, sink[i]) * smooth(0.58, 0.9, b) * this.flex[i]); this.W[i * 3] += 0.018 * (noise(x * 3 + q, y * 3 + z * 3) - 0.5) * this.flex[i]; } this.joined = true; this.all();
  }
  // まわりが彫れたのに 1 点だけ飛び出した木は、支えがないので一緒に落ちる
  fall(T) {
    const g = this.mesh.next; if (!g) return; const L = this.L, F = this.hitv, U = this.seen ??= new Uint8Array(this.mesh.n); for (const i of T) U[i] = 1;
    for (let r = 0, a = 0; r < 3; r++) { const m = T.length; for (; a < m; a++) for (let j = g.at[T[a]]; j < g.at[T[a] + 1]; j++) { const i = g.to[j]; if (!U[i] && this.mine(i)) { U[i] = F[i] = 1; T.push(i); } } }
    for (let r = 0; r < 4; r++) for (const i of T) { let s = 0; for (let j = g.at[i]; j < g.at[i + 1]; j++) s += L[g.to[j]]; const v = s / (g.at[i + 1] - g.at[i] || 1) + 0.0006; if (L[i] > v) L[i] = max(v, min(L[i], this.low(i))); }
    for (const i of T) U[i] = 0;
    // となりとの段差が急になりすぎないように、残りの木をなだらかに落とす
    const P = this.mesh.P; for (let q = 0; q < T.length; q++) { const a = T[q]; U[a] = 0; for (let j = g.at[a]; j < g.at[a + 1]; j++) { const i = g.to[j]; if (!this.mine(i)) continue; const v = max(this.low(i), L[a] + 0.9 * hypot(P[a * 3] - P[i * 3], P[a * 3 + 1] - P[i * 3 + 1], P[a * 3 + 2] - P[i * 3 + 2]) + 0.001); if (L[i] > v) { L[i] = v; if (!U[i]) { U[i] = F[i] = 1; T.push(i); } } } }
  }
  // もう木のない所を続けて叩くと、へこみながら、決まった向きへ少しずつずれていく。1、2 回なら何も起きない
  press(x, y, z, o, r) {
    const s = this.spot; if (o < 0.55) { this.spot = null; return 0; } if (!s || hypot(x - s.x, y - s.y, z - s.z) > r * 0.5) { const v = 6 * noise(x * 1.9 + z * 1.3 + this.seed % 23, y * 1.9 + 5), u = 6 * noise(y * 1.7 + 40, z * 1.9 + x); this.spot = { x, y, z, n: 1, v: this.along(x, y, z, r, [cos(v) * cos(u), sin(v), cos(v) * sin(u)]) }; return 0; }
    const g = min(1.6, (++s.n - C.overFree) * 0.5); if (g <= 0) return 0; const R = r * 1.9, q = this.pos, k = r / C.tapSize, N = this.mesh.next, V = N ? this.W : null, rim = N && this.part ? N.rim : null; const [k0, k1] = this.sizes.map(v => v / C.tapSize); // 顔のずれの限りは、体を彫る間も顔の大きさに合わせる
   
    if (N) { let b = 9, h = 0; for (let i = 0, a = 0; i < this.mesh.n; i++, a += 3) { const e = (q[a] - x) ** 2 + (q[a + 1] - y) ** 2 + (q[a + 2] - z) ** 2; if (e < b) { b = e; h = a; } } x -= V[h]; y -= V[h + 1]; z -= V[h + 2]; } // ずれる前の形の上で測る。となりの点が、別々にずれてとがらないように
    for (let i = 0, a = 0; i < this.mesh.n; i++, a += 3) { const e = (V ? (q[a] - V[a] - x) ** 2 + (q[a + 1] - V[a + 1] - y) ** 2 + (q[a + 2] - V[a + 2] - z) ** 2 : (q[a] - x) ** 2 + (q[a + 1] - y) ** 2 + (q[a + 2] - z) ** 2) / (R * R); if (e >= 1 || !this.mine(i)) continue; const f = (1 - e) ** 2 * this.flex[i] * g * (rim ? rim[i] : 1); const kk = V ? k0 + (k1 - k0) * N.rim[i] : k, cap = C.warpMax * kk; let l = 0; for (let c = 0; c < 3; c++) { this.W[a + c] += s.v[c] * C.overWarp * k * f; l += this.W[a + c] ** 2; } l = sqrt(l); if (l > cap) for (let c = 0; c < 3; c++) this.W[a + c] *= cap / l;
      const b = max(0, 1 - e * 2.2); if (b) this.D[i] = min(C.overMax * kk, this.mesh.sink[i], this.D[i] + C.overSink * k * g * b * this.flex[i]); this.hitv[i] = 1; this.hits.push(i); } return g;
  }
  // 叩いた所の面に沿う向きへ直す。まわりの木は、そろって同じ向きへずれる
  along(x, y, z, r, v) { const q = this.pos, { NQ } = this.mesh, m = [0, 0, 0]; for (let i = 0, a = 0; i < this.mesh.n; i++, a += 3) if ((q[a] - x) ** 2 + (q[a + 1] - y) ** 2 + (q[a + 2] - z) ** 2 < r * r) for (let c = 0; c < 3; c++) m[c] += NQ[a + c]; const l = hypot(...m) || 1, d = (v[0] * m[0] + v[1] * m[1] + v[2] * m[2]) / l * 0.8; return v.map((e, c) => e - m[c] / l * d); }
  // 残りの木の厚みで、音が決まる。1 で、もう木がない
  tap(p) { const R = this.sizes[this.part] * 0.55, q = this.pos; let s = 0, n = 0; for (let i = 0, a = 0; i < this.mesh.n; i++, a += 3) { const y = q[a + 1] - p[1]; if (y > R || y < -R || !this.mine(i) || (q[a] - p[0]) ** 2 + y * y + (q[a + 2] - p[2]) ** 2 > R * R) continue; const w = this.mesh.area[i]; s += max(0, this.L[i] - this.low(i)) * w; n += w; } return n ? 1 - clamp(s / n / C.toneSolid) : 0; }
  weigh(f) { let a = 0, n = 0; const { area, skull, N } = this.mesh; for (let i = 0; i < this.mesh.n; i++) if (!!skull[i] === !!this.part) { const w = area[i] * (N[i * 3 + 2] < -0.2 ? 0.35 : 1); n += w; if (f(i)) a += w; } return a / n; }
  get done() { return this.weigh(i => this.L[i] < 0.010); } // うしろは、荒彫りのまま残してもよい
  get odd() { return this.weigh(i => this.D[i] > 0.008 || hypot(this.W[i * 3], this.W[i * 3 + 1], this.W[i * 3 + 2]) > 0.012); }
  run(log) { this.quiet = true; for (const a of log || []) for (let i = 0; i < a.length; i += 3) this.strike([a[i], a[i + 1], a[i + 2]], !i); this.quiet = false; this.shade(); return this; }
  get cleared() { return 1; }
  clean() { this.L.fill(0); this.all(); return this; }
}

// 裏。中をくり抜く。像を後ろへ向けた形（左右と前後を入れかえる）で持つ。L は、壁の厚みになるまでに抜く木
const turned = a => { const o = a.slice(); for (let i = 0; i < o.length; i += 3) { o[i] = -a[i]; o[i + 2] = -a[i + 2]; } return o; };
export class Hollow extends Solid {
  constructor(st) {
    const m = st.mesh, B = turned(st.pos), n = m.n; for (let i = 2; i < B.length; i += 3) B[i] += 2 * MIDZ; const G = turned(m.G);
    super({ ...m, P: B, Q: B, N: G, NQ: G, G, face: { ...m.face, cx: -m.face.cx, rot: -m.face.rot, turn: true }, form: null }, st.seed); this.inner = true; this.base = B; this.skin = st.nor; this.flex = new Float32Array(n); this.sizes = [C.backSize, 1]; this.deeps = [C.backDeep, 1]; this.D.fill(0); this.L.fill(0); this.R = new Float32Array(n);
    // 後ろの面から入って、最初に木が切れる所までの厚みを、格子で測る。腕や布のすき間へは抜けない
    const U = 170, V = 240, DX = SX / U, DY = SY / V, cell = Array.from({ length: U * V }, () => []), { ix } = m; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], x = [a, b, c].map(k => (B[k] + SX / 2) / DX), y = [a, b, c].map(k => (B[k + 1] + SY / 2) / DY), d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (!d) continue;
      for (let v = max(0, Math.ceil(min(...y))); v <= min(V - 1, max(...y)); v++) for (let u = max(0, Math.ceil(min(...x))); u <= min(U - 1, max(...x)); u++) { const p = ((u - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (v - y[0])) / d, q = ((x[1] - x[0]) * (v - y[0]) - (u - x[0]) * (y[1] - y[0])) / d; if (p < 0 || q < 0 || p + q > 1) continue; cell[v * U + u].push([B[a + 2] + (B[b + 2] - B[a + 2]) * p + (B[c + 2] - B[a + 2]) * q, d > 0]); } }
    const top = new Float32Array(U * V).fill(-9), out = new Float32Array(U * V).fill(9); cell.forEach((l, k) => { if (!l.length) return; l.sort((a, b) => b[0] - a[0]); top[k] = l[0][0]; const e = l.find(q => !q[1] && l[0][0] - q[0] > 0.03); out[k] = e ? e[0] : l[0][0]; });
    const wide = out.map((_, k) => { const u = k % U, v = k / U | 0; let e = -9; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { if (i * i + j * j > 27) continue; const a = u + i, b = v + j, o = a < 0 || b < 0 || a >= U || b >= V ? 9 : out[b * U + a]; e = max(e, o); } return e; });
    let room = wide.map((e, k) => (top[k] < -5 || e > 5 ? 0 : max(0, min(0.34, top[k] - e - C.wallSolid)))); for (let r = 0; r < 6; r++) room = room.map((v, k) => { const u = k % U; if (!u || u === U - 1 || k < U || k >= U * (V - 1)) return 0; return min(v + 0.004, (v * 2 + room[k - 1] + room[k + 1] + room[k - U] + room[k + U]) / 6); });
    const f = this.mesh.face, h = HOLES[m.name] || { y: f.cy - f.s * 2.7, w: f.s * 1.2, h: f.s * 1.7 };
    for (let i = 0; i < n; i++) { const x = B[i * 3], y = B[i * 3 + 1], z = B[i * 3 + 2], k = clamp(round((y + SY / 2) / DY), 0, V - 1) * U + clamp(round((x + SX / 2) / DX), 0, U - 1); if (top[k] - z > 0.035) continue; const e = max(1 - ((x + (h.x || 0)) / h.w) ** 2 - ((y - h.y) / h.h) ** 2, 1 - ((x - f.cx) / (f.s * (f.head ? 0.86 : 0.72))) ** 2 - ((y - f.cy - f.s * 0.1) / (f.s * 0.85)) ** 2); if (e > 0) this.R[i] = this.L[i] = room[k] * smooth(0, 0.42, e); if (this.R[i] < 0.012) this.R[i] = this.L[i] = 0; }
    this.t = 1; this.all();
  }
  put(i) { if (!this.base) return; const a = i * 3; this.pos[a] = this.base[a]; this.pos[a + 1] = this.base[a + 1]; this.pos[a + 2] = this.base[a + 2] - this.R[i] + this.L[i]; }
  shade(all) { if (!this.base) return; super.shade(all); for (let i = 0; i < this.mesh.n; i++) this.nor[i * 4 + 3] = this.R[i] ? 9000 * (1 - smooth(0.003, 0.03, this.L[i])) : this.skin[i * 4 + 3]; }
  mine(i) { return this.R[i] > 0; } low() { return 0; } press() { return 0; }
  get done() { let a = 0, n = 0; for (let i = 0; i < this.mesh.n; i++) if (this.R[i]) { const w = this.mesh.area[i]; n += w; if (this.L[i] < 0.014) a += w; } return n ? a / n : 1; }
  get good() { return this.done >= C.hollowDone; }
}
// くり抜く穴の、中心の高さ・幅・高さ
const HOLES = {};
