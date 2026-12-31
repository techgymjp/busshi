// 全身の像を彫る。画面にも音にも触れない、計算だけの部分。
// 段階 0: 墨線の外の木を落とし、シルエットを作る　1: 叩いて、体・手・衣を出す　顔は Face、裏は Back が受け持つ
// 形（S）は作った時に決まり、変わらない。叩きすぎると、へこみ（D）と、ずれ（px, py）が残る。失敗はない。
import { C } from './config.js';
import { Wood, SX, SY, NX, NY, BACK, smooth, clamp, noise, facet, grid, rng } from './wood.js';
import { body, MIDZ } from './body.js';
const DX = SX / (NX - 1), DY = SY / (NY - 1), N = NX * NY, { abs, min, max, sqrt, sin, cos, hypot } = Math;
const F32 = () => new Float32Array(N), X = i => (i % NX) * DX - SX / 2, Y = i => (i / NX | 0) * DY - SY / 2;

// 縦横に分けた、ぼかしと、ふくらませ
function box(a, r) {
  const b = F32(), o = F32(), k = 1 / (2 * r + 1);
  for (let j = 0; j < NY; j++) { let s = 0; const q = j * NX; for (let i = -r; i <= r; i++) s += a[q + clamp(i, 0, NX - 1)]; for (let i = 0; i < NX; i++) { b[q + i] = s * k; s += a[q + min(NX - 1, i + r + 1)] - a[q + max(0, i - r)]; } }
  for (let i = 0; i < NX; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[clamp(j, 0, NY - 1) * NX + i]; for (let j = 0; j < NY; j++) { o[j * NX + i] = s * k; s += b[min(NY - 1, j + r + 1) * NX + i] - b[max(0, j - r) * NX + i]; } }
  return o;
}
function swell(a, r) {
  const b = F32(), o = F32();
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let m = -9; for (let k = max(0, i - r); k <= min(NX - 1, i + r); k++) m = max(m, a[j * NX + k]); b[j * NX + i] = m; }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let m = -9; for (let k = max(0, j - r); k <= min(NY - 1, j + r); k++) m = max(m, b[k * NX + i]); o[j * NX + i] = m; }
  return o;
}

// from の点から、ok な点だけをたどって届く所
function reach(from, ok) {
  const seen = new Uint8Array(N), q = new Int32Array(N); let a = 0, b = 0; const go = i => { if (!seen[i] && ok(i)) { seen[i] = 1; q[b++] = i; } }; from.forEach(go);
  while (a < b) { const i = q[a++], c = i % NX; if (c) go(i - 1); if (c < NX - 1) go(i + 1); if (i >= NX) go(i - NX); if (i < N - NX) go(i + NX); }
  return { seen, list: q.subarray(0, b) };
}

class Tapped extends Wood { // 叩いて彫る木に共通の部分
  setup(seed, kind) {
    Object.assign(this, { seed, free: true, limit: 999, log: [], strokes: 0, flaking: [], cut: null, floor: true, stage: 1, stamp0: 0, decoy: [9, 9], gx: 0, gy: 0, size: C.tapSize, deep: C.tapDeep, H: F32(), S: F32(), L: F32(), D: F32(), px: F32(), py: F32(), fresh: F32(), rev: F32(), M: F32(), m: F32(), B: F32(), ink: F32(), ins: new Uint8Array(N), lock: new Uint8Array(N), dirty: [0, NY - 1], dirtyB: true, core: 1 });
    this.rand = rng(seed ^ 0x77A3); return this;
  }
  // 荒彫りの面。形より少し大きく、のみで大きくそいだ面が残る
  rough(k = 1) { if (!this.v1) k *= C.roughLeft;
    const e = F32(); for (let i = 0; i < N; i++) e[i] = this.ins[i] ? this.S[i] : MIDZ; const R = box(box(swell(e, 3), 4), 3);
    for (let i = 0; i < N; i++) if (this.ins[i]) { const x = X(i), y = Y(i); this.L[i] = max(0.022, R[i] - this.S[i] + (0.018 + 0.050 * facet(x * 7.5 + 3, y * 4.6 + this.seed % 13) + 0.022 * noise(x * 5, y * 4 + 7)) * k); }
  }
  sample(a, x, y) { const u = clamp((x + SX / 2) / DX, 0, NX - 1.001), v = clamp((y + SY / 2) / DY, 0, NY - 1.001), i = u | 0, j = v | 0, p = u - i, q = v - j, o = j * NX + i; return (a[o] * (1 - p) + a[o + 1] * p) * (1 - q) + (a[o + NX] * (1 - p) + a[o + NX + 1] * p) * q; }
  put(i) { // 残りの木・へこみ・ずれから、今の面を決める
    const wx = this.px[i], wy = this.py[i], moved = wx || wy, s = moved ? this.sample(this.S, X(i) - wx, Y(i) - wy) : this.S[i], m = moved ? this.sample(this.m, X(i) - wx, Y(i) - wy) : this.m[i];
    this.H[i] = s + this.L[i] - this.D[i]; this.M[i] = m - this.D[i] * 5; this.rev[i] = 1 - smooth(0.003, 0.03, this.L[i]); this.fresh[i] = this.v1 ? 1 : 1 - 0.3 * smooth(0.012, 0.035, this.L[i]);
  }
  // 輪郭のすぐ外は、いちばん近い像の面の高さで描く（ふちが落ちこまない）
  edge() {
    const n = this.near = new Int32Array(N); let f = []; for (let i = 0; i < N; i++) { n[i] = this.ins[i] ? i : -1; if (this.ins[i]) f.push(i); }
    for (let k = 0; k < 8; k++) { const g = []; for (const i of f) { const c = i % NX; for (const o of [c ? i - 1 : -1, c < NX - 1 ? i + 1 : -1, i - NX, i + NX]) if (o >= 0 && o < N && n[o] < 0) { n[o] = n[i]; g.push(o); } } f = g; }
    for (let i = 0; i < N; i++) { if (n[i] < 0) n[i] = i; }
  }
  // ゆがみやすさ。槍や指のような細い所、顔とのさかい、台座の底は、ほとんど動かない（途切れて、壊れて見えないように）
  supple() {
    const s = Float32Array.from(this.ins), wide = swell(swell(s.map(v => 1 - v), 9).map(v => 1 - v), 9), thin = box(s.map((v, i) => (v && wide[i] < 0.5 ? 1 : 0)), 4), near = box(swell(Float32Array.from(this.lock, (v, i) => (v && this.ins[i] ? 1 : 0)), 5), 5);
    this.flex = thin.map((v, i) => (1 - 0.9 * smooth(0.05, 0.5, v)) * (1 - smooth(0, 0.8, near[i])) * smooth(-1.19, -1.02, Y(i)));
  }
  all() { for (let i = 0; i < N; i++) this.put(i); this.touch(0, NY - 1); }
  // 一打。つづけて叩いた分は、1 本の手順にまとめて残す
  strike(x, y, first) {
    x = grid(x); y = grid(y); if (first || !this.log.length) this.log.push([x, y, 0]); else this.log.at(-1).push(x, y); this.strokes++; return this.hit(x, y);
  }
  hit(x, y) {
    if (this.stage === 0) return this.hew(x, y); if (this.scoop) return this.gouge(x, y);
    const rx = this.size * 0.86, ry = this.size * 1.22, i0 = max(0, Math.ceil((x - rx + SX / 2) / DX)), i1 = min(NX - 1, (x + rx + SX / 2) / DX | 0), j0 = max(0, Math.ceil((y - ry + SY / 2) / DY)), j1 = min(NY - 1, (y + ry + SY / 2) / DY | 0), t = this.rand() * 6.283, vx = cos(t), vy = sin(t) * 0.7; let left = 0, w = 0, over = 0;
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
      const i = j * NX + k, px = X(i), py = Y(i), e = ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2; if (e >= 1 || !this.ins[i] || this.lock[i]) continue;
      let a = this.deep * (1 - e) * (0.86 + 0.28 * noise(px * 46, py * 7)); const c = min(this.L[i], a); this.L[i] -= c; a -= c; left += this.L[i] * (1 - e); w += 1 - e;
      if (a > 0) over += a; if (a > 0 && this.v1) { const f = this.deep * (1 - e); this.D[i] = min(C.old.overMax, this.D[i] + a * C.old.overSink); const nx = this.px[i] + vx * min(a, f) * C.old.overWarp * (1 - e), ny = this.py[i] + vy * min(a, f) * C.old.overWarp * (1 - e), l = hypot(nx, ny), q = l > C.old.warpMax ? C.old.warpMax / l : 1; this.px[i] = nx * q; this.py[i] = ny * q; }
      this.put(i);
    }
    this.touch(j0, j1); if (!w) return null; const o = over / w / this.deep; return { left: left / w, over: this.v1 ? o : this.press(x, y, o) };
  }
  // もう木のない所を叩いた。1、2 回なら何も起きない。同じ所を続けて叩くと、へこみながら、決まった向きへ少しずつずれていく
  press(x, y, o) {
    const q = this.spot; if (o < 0.55) { this.spot = null; return 0; } if (!q || hypot(x - q.x, y - q.y) > this.size * 0.5) { const v = 6 * noise(x * 1.9 + this.seed % 23, y * 1.9 + 5); this.spot = { x, y, n: 1, vx: cos(v), vy: sin(v) }; return 0; } // 近い所は、同じような向きへずれる（裂けて見えない）
    const g = min(1.6, (++q.n - C.overFree) * 0.5); if (g <= 0) return 0;
    const R = this.size * C.warpWide, i0 = max(0, (x - R + SX / 2) / DX | 0), i1 = min(NX - 1, (x + R + SX / 2) / DX + 1 | 0), j0 = max(0, (y - R + SY / 2) / DY | 0), j1 = min(NY - 1, (y + R + SY / 2) / DY + 1 | 0);
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
      const i = j * NX + k, e = ((X(i) - x) ** 2 + (Y(i) - y) ** 2) / (R * R); if (e >= 1 || !this.ins[i] || this.lock[i]) continue;
      const a = (1 - e) ** 2 * this.flex[i], nx = this.px[i] + q.vx * C.overWarp * g * a, ny = this.py[i] + q.vy * C.overWarp * g * a, l = hypot(nx, ny), m = l > C.warpMax ? C.warpMax / l : 1; this.px[i] = nx * m; this.py[i] = ny * m;
      const b = max(0, 1 - e * 2.2); if (b) this.D[i] = max(this.D[i], min(C.overMax, this.D[i] + C.overSink * g * b * this.flex[i])); this.put(i);
    }
    this.touch(j0, j1); return g;
  }
  // 残りの木の厚みで、音が決まる。1 で、もう木がない
  tap(x, y) { let s = 0, n = 0; for (const [a, b] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.5], [0, -0.5]]) { const i = this.idx(x + a * this.size, y + b * this.size); if (this.ins[i]) { s += this.L[i]; n++; } } return n ? 1 - clamp(s / n / C.toneThin) : 0; }
  get done() { let a = 0, n = 0; for (let i = 0; i < N; i += 7) if (this.ins[i] && !this.lock[i]) { n++; if (this.L[i] < 0.012) a++; } return n ? a / n : 1; }
  get odd() { let a = 0, n = 0; for (let i = 0; i < N; i += 7) if (this.ins[i]) { n++; if (this.D[i] > 0.012 || hypot(this.px[i], this.py[i]) > 0.015) a++; } return a / n; } // ゆがんだ所の割合
  run(log) { for (const a of log || []) for (let i = 0; i < a.length; i += i ? 2 : 3) this.strike(a[i], a[i + 1], !i); return this; }
  verdict() { return 'found'; }
  settle() {} flake() { return null; }
}

export class Statue extends Tapped {
  constructor(seed, kind, o = {}) {
    super(seed, kind, true); if (o.bare) { Object.assign(this, { seed, free: true, limit: 999, strokes: 0, flaking: [], cut: null, decoy: [9, 9], core: 1 }); return; } // 立体の像（solid.js）は、自分で形を持つ
    this.setup(seed, this.kind); this.v1 = o.v === 1; const b = this.form = o.form || body(seed, this.kind); this.face = b.head; this.gx = 0; this.gy = b.head.cy; const pt = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const q = b.at(X(i), Y(i)); pt[i] = q.part; this.ins[i] = q.h >= 0 ? 1 : 0; this.lock[i] = q.head && !o.nata ? 1 : 0; this.S[i] = q.h < 0 ? MIDZ : MIDZ + q.h; }
    for (let i = 0, seen = new Uint8Array(N); i < N; i++) if (!this.ins[i] && !seen[i]) { const l = reach([i], k => !this.ins[k]).list; for (const k of l) seen[k] = 1; if (l.length < 130) for (const k of l) { this.ins[k] = 1; this.S[k] = this.S[k - 1]; this.lock[k] = this.lock[k - 1]; pt[k] = pt[k - 1]; } } // 針の先ほどの穴は、ふさぐ
    { const s = reach([this.ins.indexOf(1)], k => this.ins[k]).seen; for (let i = 0; i < N; i++) if (this.ins[i] && !s[i]) { this.ins[i] = this.lock[i] = 0; this.S[i] = MIDZ; } } // 像から離れた、小さな切れはしは置かない
    const solid = Float32Array.from(this.ins), wide = box(box(solid, 13), 7); this.m = box(solid, 1); this.ink = box(solid, 2); this.back = F32();
    for (let i = 0; i < N; i++) this.back[i] = MIDZ - 0.012 - 0.30 * sqrt(clamp((wide[i] - 0.40) / 0.5)) * (this.ins[i] ? 1 : 0) + 0.010 * (facet(X(i) * 9, Y(i) * 5) - 0.3);
    this.edge(); this.back = this.back.map((v, i, a) => a[this.near[i]]); this.foot = 0; for (let i = 0; i < N; i++) if (this.ins[i] && Y(i) < -1.05) this.foot = max(this.foot, abs(X(i)));
    { // 杖や布は、うしろまで板にしない。太い所を先に求め、そこに入らない細い所だけを薄くする
      const wide = swell(swell(solid.map(v => 1 - v), 13).map(v => 1 - v), 13), k = box(Float32Array.from(this.near, j => (this.ins[j] && wide[j] < 0.5 && (pt[j] === 6 || pt[j] === 8) ? 1 : 0)), 4), z = box(Float32Array.from(this.near, j => this.S[j]), 4);
      for (let i = 0; i < N; i++) this.back[i] += max(0, min(z[i], this.S[this.near[i]]) - 0.055 - this.back[i]) * smooth(0.2, 0.7, k[i]);
    }
    if (o.nata) { this.scoop = true; this.soft = box(box(this.S, 3), 2); }
    this.supple(); this.root = []; for (let i = 0; i < N; i++) if (this.ins[i] || i < NX) this.root.push(i);
    this.gone = new Uint8Array(N); this.B.fill(BACK); this.stage = 0; this.size = C.hewSize; this.dent = F32(); this.outside = 0; this.fell = 0;
    for (let i = 0; i < N; i++) { const x = X(i), y = Y(i), p = this.psi(x, y); this.H[i] = 0.010 * (noise(p * 7 + 40, y * 0.9 + seed % 97) - 0.5) + 0.018 * (noise(x * 1.5 + 9, y * 1.1) - 0.5) + 0.0025 * (noise(p * 60, y * 2.2) - 0.5); this.M[i] = 1; if (!this.ins[i]) this.outside++; }
    this.trim(0, NY - 1);
  }
  // 墨線の外を叩くと、木がまとまって落ちる。線の内側まで叩くと、その分だけ像がやせる
  hew(x, y) {
    const r = this.size, j0 = max(0, (y - r * 1.5 + SY / 2) / DY | 0), j1 = min(NY - 1, (y + r * 1.5 + SY / 2) / DY + 1 | 0); let n = 0, over = 0;
    for (let j = j0; j <= j1; j++) for (let k = 0; k < NX; k++) { const i = j * NX + k, dx = X(i) - x, dy = Y(i) - y; if (abs(dx) > r * 1.2) continue; const e = hypot(dx / r, dy / (r * 1.4)) + 0.22 * (noise(X(i) * 9 + this.strokes, Y(i) * 3) - 0.5); if (e >= 1) continue; if (!this.ins[i]) { if (!this.gone[i]) { this.gone[i] = 1; n++; } } else if (e < 0.6) { const a = 0.020 * (1 - (e / 0.6) ** 2); this.D[i] = min(C.hewMax, this.D[i] + a); over++; } }
    let lo = j0, hi = j1; const drop = []; if (n) {
      this.trim(max(0, j0 - 5), min(NY - 1, j1 + 5)); const s = this.held(); for (let i = 0; i < N; i++) if (!s[i] && !this.gone[i]) { // 支えのなくなった木は、一緒に落ちる
        const l = reach([i], k => !this.gone[k] && !s[k]).list; for (const k of l) { this.gone[k] = 1; const j = k / NX | 0; lo = min(lo, j); hi = max(hi, j); } n += l.length; if (l.length > 60) drop.push(l[l.length >> 1]);
      }
    }
    this.fell += n; const a = max(0, lo - 5), b = min(NY - 1, hi + 5); this.trim(a, b); this.touch(a, b); return { n, over, left: 1, drop };
  }
  held() { // 像か、台につながっている木。描いて見えないほど細い糸は、つながりに数えない
    const { seen, list } = reach(this.root, i => this.ins[i] || !this.gone[i] && this.M[i] >= 0.5); let f = [...list];
    for (let k = 0; k < 5; k++) { const g = []; for (const i of f) { const c = i % NX; for (const o of [c ? i - 1 : -1, c < NX - 1 ? i + 1 : -1, i - NX, i + NX]) if (o >= 0 && o < N && !seen[o] && !this.gone[o]) { seen[o] = 1; g.push(o); } } f = g; } return seen;
  }
  trim(a, b) { // 落とした所のふちを、なめらかにする
    const R = 3; for (let j = a; j <= b; j++) for (let k = 0; k < NX; k++) { let s = 0, c = 0; for (let q = -R; q <= R; q += 1) for (let p = -R; p <= R; p += 1) { const u = k + p, v = j + q; c++; if (u >= 0 && v >= 0 && u < NX && v < NY) s += this.gone[v * NX + u] ? 0 : 1; } this.M[j * NX + k] = s / c; }
  }
  get cleared() { return this.fell / this.outside; }
  // シルエットができたら、残りの木も落ちて、荒彫りの像が立つ
  stand(now) {
    this.stage = 1; this.size = this.scoop ? C.nataSize : C.tapSize; this.rough(); this.B.set(this.back); this.dirtyB = true; this.from = now ? null : this.H.slice(); this.t = 0; this.all(); if (this.from) for (let i = 0; i < N; i++) this.H[i] = this.from[i] * (this.ins[i] ? 1 : 0) + (this.ins[i] ? 0 : MIDZ);
  }
  flake(dt) { if (!this.from) return null; this.t += dt / 0.9; const k = smooth(0, 1, this.t), out = []; for (let i = 0; i < N; i++) if (this.ins[i]) { const z = this.S[i] + this.L[i] - this.D[i]; this.H[i] = this.from[i] + (z - this.from[i]) * k; if (i % 2711 === 0) out.push(i); } this.touch(0, NY - 1); if (k >= 1) { this.from = null; this.all(); } return out; }
  // 鉈彫り。丸のみですくった跡が 1 つずつ残る
  gouge(x, y) {
    const r = this.size, j0 = max(0, (y - r + SY / 2) / DY | 0), j1 = min(NY - 1, (y + r + SY / 2) / DY + 1 | 0), c = this.idx(x, y); if (!this.ins[c]) return null; const base = max(this.soft[c] + 0.002, this.S[c] + this.L[c] - 0.026) - this.soft[c]; let left = 0, n = 0;
    for (let j = j0; j <= j1; j++) for (let k = 0; k < NX; k++) { const i = j * NX + k; if (!this.ins[i]) continue; const e = ((X(i) - x) / r) ** 2 + ((Y(i) - y) / (r * 0.72)) ** 2; if (e >= 1) continue; const z = this.soft[i] + base + 0.030 * e, l = max(0, z - this.S[i]); if (l < this.L[i]) this.L[i] = l; left += this.L[i]; n++; this.put(i); this.rev[i] = 0.35; }
    this.touch(j0, j1); return { left: left / n, over: 0 };
  }
  // 弟子が 1 つの材を彫る。だいたい彫れるが、木を残したり、少し叩きすぎたりする
  help(q) {
    const r = rng(this.seed ^ (q + 1) * 7919); for (let i = 0; i < N; i++) { if (!this.ins[i] || this.lock[i] || quarter(X(i), Y(i)) !== q) continue; const a = noise(X(i) * 6 + q * 9, Y(i) * 6), b = noise(X(i) * 5 + 40, Y(i) * 5 + q * 7); this.L[i] *= smooth(0.66, 0.95, a) * 0.6; this.D[i] = max(this.D[i], 0.034 * smooth(0.62, 0.95, b)); this.px[i] = 0.018 * (noise(X(i) * 3 + q, Y(i) * 3) - 0.5) * (1 + r() * 0); } this.all();
  }
  seam() { for (let i = 0; i < N; i++) if (min(abs(X(i)), abs(Y(i))) < 0.0035 && this.ins[i] && !this.lock[i]) { this.D[i] = max(this.D[i], 0.008); this.put(i); } this.touch(0, NY - 1); }
  // 顔を彫り終えた。大きく彫った顔の、残り・へこみ・ずれを、像の頭へ移す
  wear(f) { const k = f.k, h = this.face; for (let i = 0; i < N; i++) { if (!this.lock[i]) continue; const x = X(i) * k, y = (Y(i) - h.cy) * k + f.y0; if (abs(x) > SX / 2 || abs(y) > SY / 2) continue; for (const a of ['L', 'D', 'px', 'py']) this[a][i] = f.sample(f[a], x, y) / k; this.put(i); } this.touch(0, NY - 1); }
}
export const quarter = (x, y) => (y > 0 ? 0 : 2) + (x > 0 ? 1 : 0);

// 顔。像の頭を大きくして彫る
export class Face extends Tapped {
  constructor(st) {
    super(st.seed, st.kind, true); this.setup(st.seed, st.kind); this.v1 = st.v1; const h = st.face, k = this.k = 0.5 / h.s, y0 = this.y0 = -0.12; this.face = { ...h, cx: 0, cy: y0, s: 0.5 }; this.gy = y0; this.size = C.faceSize; this.deep = C.faceDeep; let top = 0;
    const q = F32(), hd = new Uint8Array(N), pt = new Uint8Array(N); for (let i = 0; i < N; i++) { const o = st.form.at(X(i) / k, (Y(i) - y0) / k + h.cy); q[i] = o.h; hd[i] = o.head ? 1 : 0; pt[i] = o.part; if (o.head) top = max(top, o.h); }
    for (let i = 0; i < N; i++) { this.ins[i] = q[i] >= 0 ? 1 : 0; this.lock[i] = hd[i] ? 0 : 1; this.S[i] = q[i] < 0 ? -0.66 : max(-0.66, -0.03 - (top - q[i]) * k); }
    // 肩から下は、胸像のように丸く切る。頭のうしろの炎や布は、ここでは描かない
    for (let i = 0; i < N; i++) if (!hd[i] && (pt[i] === 8 || (X(i) / 0.80) ** 4 + ((Y(i) + 1.05) / 0.62) ** 4 > 1 && Y(i) < 0.55 && abs(X(i)) > 0.36)) { this.ins[i] = 0; this.S[i] = -0.66; } this.edge(); this.foot = 0.80;
    const solid = Float32Array.from(this.ins); this.m = box(solid, 1); this.ink = box(solid, 2); this.supple(); for (let i = 0; i < N; i++) this.B[i] = -0.70; this.rough(1.15); for (let i = 0; i < N; i++) if (this.lock[i]) this.L[i] = 0; this.all();
  }
}
// 裏。中をくり抜く。形は表から決まり、ちょうどよい厚みの壁が残る面をめざす
export class Back extends Tapped {
  constructor(st) {
    super(st.seed, st.kind, true); this.setup(st.seed, st.kind); this.v1 = st.v1; const h = st.face, sit = st.form.sit; this.face = { ...h, cx: -h.cx, rot: -h.rot }; this.gy = h.cy; this.size = C.backSize; this.deep = C.backDeep; this.hollow = new Uint8Array(N); const cy = sit ? -0.06 : 0.12, rx = sit ? 0.27 : 0.155, ry = sit ? 0.36 : 0.36;
    const low = F32(); for (let i = 0; i < N; i++) low[i] = st.ins[i] ? -st.S[i] : -9; const soft = box(box(swell(low, 7), 7), 5); // 表のいちばん低い所に合わせた、なだらかな面
    this.foot = st.foot;
    for (let i = 0; i < N; i++) { const o = (i / NX | 0) * NX + NX - 1 - i % NX, x = X(i), y = Y(i), top = BACK - st.back[o]; this.ins[i] = st.ins[o]; this.S[i] = top; this.M[i] = this.m[i] = st.M[o]; this.B[i] = BACK - st.H[o]; if (!st.ins[o]) { this.S[i] = MIDZ; continue; }
      const e = max(1 - ((x / rx) ** 2 + ((y - cy) / ry) ** 2), 1 - (x / (h.s * 0.66)) ** 2 - ((y - h.cy) / (h.s * 0.85)) ** 2), room = max(0, top - (BACK + soft[o] + C.wallThick)); if (e > 0 && room > 0.02) { this.hollow[i] = 1; this.L[i] = room * smooth(0, 0.35, e); this.S[i] = top - this.L[i]; } else this.lock[i] = 1; }
    this.flex = F32(); // 裏の穴は、ゆがまない
    this.edge(); this.B = this.B.map((v, i, a) => a[this.near[i]]);
    this.all(); for (let i = 0; i < N; i++) this.rev[i] = 0;
  }
  put(i) { super.put(i); this.rev[i] = this.hollow[i] ? this.rev[i] * 0.4 : 0; }
  get good() { return this.done >= C.hollowDone; }
}
// 棚の像や、途中の像を、手順から彫り直す。l: [シルエット, 小造り, 顔]、q: 弟子に渡した材
export function carved(seed, kind, l, o = {}) {
  const s = new Statue(seed, kind, o); s.run(l[0]); if (!l[1]) return s; s.stand(true); for (const q of o.q || []) s.help(q); if (o.q) s.seam(); s.run(l[1]); if (l[2]) { const f = new Face(s).run(l[2]); s.wear(f); s.strokes += f.strokes; } return s;
}
