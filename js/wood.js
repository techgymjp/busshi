// 木と、中の顔。画面にも音にも触れない、計算だけの部分。
// 中の形（env, T）は作った時に決まり、その後は二度と変えない。
import { C } from './config.js';

export const SX = 1.7, SY = 2.4, NX = 320, NY = 448, BACK = -0.72;
const DX = SX / (NX - 1), DY = SY / (NY - 1);
const { exp, abs, min, max, sin, cos, hypot, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const g = v => exp(-v * v);

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

// 小刀でそいだ、小さな面の集まり
function facet(x, y) { const i = Math.floor(x), j = Math.floor(y); let a = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const dx = i + p + hash(i + p, j + q) - x, dy = j + q + hash(i + p + 57, j + q + 13) - y; a = min(a, dx * dx + dy * dy); } return 0.5 - a; }

const grid = v => Math.round(v * 4096) / 4096;
// 浅い木と深い木に寄せる。中くらいの深さで決め打ちしても当たらない
const split = r => 0.5 + 0.5 * Math.sign(r) * abs(r) ** C.burySplit;

// 木の中にいる 6 つの姿。割合は合計 1。木を作った時に決まり、その後は変わらない
export const KINDS = [['nyorai', 0.24], ['bosatsu', 0.22], ['myoo', 0.22], ['tenbu', 0.2], ['dainichi', 0.06], ['jizo', 0.06]];
export function kindOf(seed) { let q = rng(seed ^ 0x2545F491)(); for (const [k, w] of KINDS) if ((q -= w) < 0) return k; return 'nyorai'; }

export class Wood {
  // kind・part は寄木造りで使う。floor が true なら、中の面より下へは刃が入らない
  constructor(seed, kind, part) {
    this.seed = seed; this.kind = kind || kindOf(seed); this.sinkMax = C.sinkMax; this.round = C.bladeRound; this.grainFree = C.grainFree; this.floor = false; this.log = []; this.limit = C.strokes; this.fail = C.failDamage; this.blade = C.bladeHalf; const r = rng(seed), R = (a, b) => a + (b - a) * r();
    this.face = {
      cx: R(-0.21, 0.21), cy: R(-0.02, 0.26), s: R(0.46, 0.53), asp: R(1.26, 1.42), rot: R(-0.09, 0.09), bury: C.buryMin + (C.buryMax - C.buryMin) * split(this.lean(R(-1, 1))),
      brow: R(0, 1), eyeW: R(0.2, 0.27), eyeY: R(0.02, 0.1), tilt: R(-0.12, 0.2), open: R(0.7, 1.2), nose: R(0.8, 1.3), noseL: R(0.2, 0.34), smile: R(0.05, 0.75), mouthW: R(0.2, 0.31),
      cheek: R(0.6, 1.3), ush: R(0.42, 0.62), ushH: R(0.26, 0.46), hair: Math.floor(r() * 3), urna: r() < 0.6, ear: R(0.45, 0.65),
    };
    // 天部は姿の幅が広い。0:かぶとの武将 1:髪を結った天女
    const f = this.face, k = this.kind; this.maiden = k === 'tenbu' && r() < 0.45;
    if (k === 'nio') Object.assign(f, { cx: f.cx * 0.3, cy: 0.17, s: 0.54, rot: f.rot * 0.4, bury: 0.1 + f.bury * 0.4, ush: 0.42, ushH: 0.44 });
    if (k === 'myoo' || k === 'nio') Object.assign(f, { nose: 1.25 + f.nose * 0.12, mouthW: 0.33, smile: -0.55, cheek: 1.5, urna: false, asp: 1.27, eyeY: 0.03 });
    if (k === 'bosatsu' || this.maiden) Object.assign(f, { nose: 0.72 + f.nose * 0.15, mouthW: 0.2 + f.mouthW * 0.1, ush: 0.5, ushH: 0.46 });
    if (k === 'tenbu') f.urna = false;
    this.phase = [R(0, 6.28), R(0, 6.28), R(0, 6.28), R(0, 6.28)];
    this.gx = f.cx; this.gy = f.cy; this.part = part; if (part) { this.gx = (f.cx - part[0]) * 2; this.gy = (f.cy - part[1]) * 2; this.phase = this.phase.map((p, i) => p + part[0] * 5 * (i + 1) + part[1] * 3); this.limit = C.blockStrokes; this.blade = C.blockBlade; }
    const side = this.face.cx > 0 ? -1 : 1;
    this.decoy = [side * R(0.3, 0.6), R(-0.95, 0.95)];
    const n = NX * NY;
    this.H = new Float32Array(n);      // 今の表面の高さ
    this.env = new Float32Array(n);    // 顔をおおう、なめらかな面
    this.T = new Float32Array(n);      // 顔そのもの
    this.zone = new Uint8Array(n);     // 0:ただの木 1:耳・頭の上・肩 2:顔
    this.fresh = new Float32Array(n);  // 刃が入った跡
    this.rev = new Float32Array(n);    // 顔が出た所
    this.hurt = new Uint8Array(n);
    this.wait = new Float32Array(n);
    this.flaking = [];
    this.core = 0; this.nRev = 0; this.nHurt = 0; this.strokes = 0; this.cut = null;
    for (let j = 0, i = 0; j < NY; j++) for (let k = 0; k < NX; k++, i++) {
      const x = k * DX - SX / 2, y = j * DY - SY / 2, p = this.psi(x, y);
      if (part) this.shape(x / 2 + part[0], y / 2 + part[1], i); else this.shape(x, y, i);
      this.H[i] = 0.012 * (noise(p * 7 + 40, y * 0.9 + seed % 97) - 0.5) + 0.03 * (noise(x * 1.5 + 9, y * 1.1 + seed % 89) - 0.5) + 0.0025 * (noise(p * 60, y * 2.2) - 0.5);
      if (this.zone[i] === 2) this.core++;
    }
    this.dirty = [0, NY - 1];
  }

  // 菩薩は浅い木に、明王は深い木にいることが多い。ほかは半々
  lean(r) { return this.kind === 'bosatsu' && r > 0 && r < 0.5 ? r - 0.5 : this.kind === 'myoo' && r < 0 && r > -0.5 ? r + 0.5 : r; }

  // 木目。同じ値の所をつなぐと 1 本の木目になる（gl.js にも同じ式がある）
  psi(x, y) {
    const P = this.phase, dx = x - this.gx, dy = y - this.gy - 0.05, ex = x - this.decoy[0], ey = y - this.decoy[1];
    return x + 0.03 * sin(y * 2.1 + P[0]) + 0.01 * sin(y * 5.3 + P[1])
      - dx * C.grainBulge * exp(-(dx * dx / 0.3 + dy * dy / 0.62)) - ex * C.decoyBulge * exp(-(ex * ex / 0.05 + ey * ey / 0.12));
  }
  grainDir(x, y) {
    const e = 0.01, a = this.psi(x + e, y) - this.psi(x - e, y), b = this.psi(x, y + e) - this.psi(x, y - e), l = hypot(a, b) || 1;
    return [-b / l, a / l];
  }

  // 顔の形。実在の像の写しではなく、決まりごとだけを数式にしたもの
  shape(x, y, i) {
    const f = this.face, A = f.asp, c = cos(f.rot), s = sin(f.rot), X = x - f.cx, Y = y - f.cy;
    const u = (X * c + Y * s) / f.s, v = (-X * s + Y * c) / f.s, au = abs(u);
    const low = clamp(-v / A), q = (abs(u / (1 - 0.13 * low * low)) ** 2.25 + abs(v / A) ** 2.25) ** (1 / 2.25);
    const head = 1 - q; let ush = (1 - hypot(u / f.ush, (v - A * 0.9) / (f.ushH + 0.12))) * 0.45;
    const ear = (1 - hypot((au - 1.04 + 0.1 * (v + 0.1) ** 2) / 0.2, (v + 0.16) / (f.ear + 0.12))) * 0.2;
    const neck = min(0.5 - au, -v - A * 0.75), body = -v - A - 0.14 - 0.42 * u * u;
    const K = this.kind, maid = this.maiden, crown = K === 'bosatsu' || K === 'dainichi', helm = K === 'tenbu' && !maid, bald = K === 'jizo', fury = K === 'myoo' || K === 'nio';
    const line = A * 0.55 - 0.34 * u * u - 0.05 * g(u / 0.16);
    // 冠の花びら 3 枚と、垂れる飾りひも
    const petal = (c, w, h) => { const q = (v - line - 0.06) / h; return q < -0.05 || q > 1 ? -1 : (Math.sqrt(1 - max(0, q) ** 2.2) * w * (1 + 0.5 * q * (1 - q)) - abs(au - c)); };
    const pc = crown ? petal(0, 0.27, 0.86) : -1, ps = crown ? petal(0.56, 0.21, 0.56) : -1, rib = crown || maid ? min(0.075 - abs(au - 1.2 - 0.05 * sin(v * 4.2 + 1)), 0.62 - v, v + 1.5) : -1;
    // かぶとの鉢・しころ・頂の玉
    const bowl = helm ? 1 - hypot(u / 1.1, (v - 0.42) / (A * 0.79)) : -1, flap = helm ? min(1.22 - 0.16 * v - au, au - 0.72, 0.62 - v, v + 0.75) : -1, knob = helm ? (0.15 - hypot(u, v - A * 0.79 - 0.54)) : -1;
    // 火炎。先がゆれる炎の輪
    let fl = -1, fa = 0, fr = 0; if (K === 'myoo') { fa = Math.atan2(u, v - 0.05); fr = hypot(u / 1.12, (v - 0.05) / 1.5); const z = abs(fa) * 2.4 - 2.6 * (fr - 1) + 0.25 * sin(fa * 5), tip = z - Math.floor(z); fl = v < -1.15 ? -1 : 1.0 + 0.27 * (tip < 0.78 ? (tip / 0.78) ** 1.5 : 1 - smooth(0.78, 1, tip)) - fr; }
    if (bald || helm) ush = -1;
    const inside = max(head, ush, helm ? -1 : ear, neck, body, pc, ps, rib, bowl, flap, knob, fl * 0.6);
    let e = -f.bury - 0.13 * min(au, 1.15) ** 2.5 - 0.085 * min(1.6, abs(v / A) ** 4);
    if (head < 0 && ush < 0 && ear < 0 && !(crown || helm)) e -= 0.05 * smooth(0, 0.12, -head);
    e -= 0.3 * smooth(0, 0.4, -inside);
    let t = 0.105; // env から何だけ沈んでいるか
    if (inside > 0) {
      const hair = bald ? 0 : max(smooth(line - 0.02, line + 0.03, v), head < 0 && ush > 0 ? 1 : 0);
      if (head > 0 || ush > 0) {
        const ex = au - 0.41, ew = f.eyeW + 0.03, k = max(0, 1 - (ex / ew) ** 2), y0 = f.eyeY - 0.03 + f.tilt * ex;
        const nT = clamp((0.34 - v) / (0.34 + f.noseL)), nW = (0.062 + 0.05 * nT * nT) * f.nose, nEnd = smooth(-f.noseL - 0.028, -f.noseL + 0.014, v), tip = -f.noseL + 0.065;
        const bv = fury ? 0.13 + 0.42 * au - 0.24 * au * au : helm ? 0.17 + 0.26 * au - 0.16 * au * au : 0.27 + 0.1 * f.brow - 0.4 * (au - 0.44) ** 2, mw = f.mouthW, my = -0.6, ml = my + f.smile * 0.55 * u * u + 0.012 * g(u / 0.07), mk = max(0, 1 - (u / mw) ** 2), lk = max(0, 1 - (u / (mw * 0.86)) ** 2);
        const dome = (x, y) => Math.sqrt(max(0, 1 - x * x - y * y)), hump = q => q > 0 && q < 1 ? Math.sqrt(4 * q * (1 - q)) : 0;
        // 額と眉。眉の下で面が折れて、目のくぼみに入る。眉の線は鼻すじへ続く
        const side = smooth(1.02, 0.74, au), brow = smooth(bv - 0.085, bv + 0.025, v) * side * smooth(0.02, 0.12, au);
        let b = brow * (0.040 - 0.012 * smooth(bv, bv + 0.4, v)) + 0.030 * smooth(0.3, 0.42, v) * (1 - smooth(0.02, 0.12, au)) + 0.009 * g((v - bv - 0.02) / 0.024) * side * smooth(0.05, 0.14, au);
        // 頬・あご・口のまわりのふくらみ
        b += 0.036 * f.cheek * g(hypot((au - 0.5) / 0.36, (v + 0.33) / 0.34)) + 0.026 * g(hypot(u / 0.36, (v + 0.6) / 0.24)) + 0.034 * g(hypot(u / 0.25, (v + 0.99) / 0.15)) - 0.013 * g((v + 0.795 - 0.25 * u * u) / 0.045) * g(u / 0.2);
        // 目。眼球の丸みに、上のまぶたがかぶさる
        const ball = dome(ex / (ew + 0.09), (v - f.eyeY - 0.02) / 0.19), yU = y0 + (fury ? 0.105 : helm ? 0.062 : 0.040 * f.open) * k, yL = y0 - (fury ? 0.062 : 0.014) * k;
        if (ball > 0) b += 0.034 * ball * ball * (3 - 2 * ball);
        if (k > 0) b += (0.012 * smooth(yU - 0.004, yU + 0.012, v) * smooth(yU + 0.1, yU + 0.05, v) - 0.024 * smooth(yL - 0.013, yL + 0.006, v) * smooth(yU + 0.009, yU - 0.007, v) + 0.004 * g((v - yL + 0.028) / 0.022)) * smooth(0, 0.22, k);
        b -= 0.007 * g((v - y0 - 0.052 - 0.066 * k) / 0.014) * smooth(0, 0.3, k); // 二重の線
        // 鼻。すじ・鼻先・小鼻・人中
        const ridge = smooth(nW * 1.55, nW * 0.45, au) * (0.020 + 0.060 * nT ** 1.3) * smooth(0.5, 0.26, v), ball2 = 0.088 * dome(u / (0.105 * f.nose), (v - tip) / 0.11), wing = 0.056 * dome((au - 0.128 * f.nose) / 0.066, (v - tip + 0.012) / 0.07);
        b += max(ridge, ball2, wing) * nEnd - 0.012 * g((hypot((au - 0.128 * f.nose) / 0.066, (v - tip + 0.012) / 0.07) - 1.12) / 0.16) * smooth(0.09, 0.14, au) * nEnd;
        b -= 0.012 * g(u / 0.026) * smooth(-f.noseL + 0.01, -f.noseL - 0.05, v) * smooth(ml + 0.05, ml + 0.09, v);
        // 唇。上は山が二つ、下はふっくら
        const top = 0.074 * mk ** 0.8 * (1 - 0.24 * g(u / 0.045)) + 1e-4, bot = 0.088 * lk ** 0.7 + 1e-4;
        b += 0.040 * hump((v - ml) / top * 0.72 + 0.14) * (v > ml ? 1 : 0) * smooth(0, 0.3, mk) + 0.046 * hump((ml - v) / bot * 0.8 + 0.1) * (v <= ml ? 1 : 0) * smooth(0, 0.3, lk);
        b -= (fury ? 0.045 : 0.030) * g((v - ml) / (fury ? 0.022 : 0.013)) * smooth(mw + 0.035, mw - 0.02, au) + 0.010 * g(hypot((au - mw - 0.04) / 0.06, (v - my - f.smile * 0.55 * mw * mw) / 0.05));
        b -= 0.022 * smooth(0.13, 0, head) * (v < 0.4 ? 1 : 0);
        if (fury) { // 怒りの顔：盛り上がる眉、眉間のしわ、見開いた目、牙
          b += 0.034 * g((v - bv - 0.05) / 0.055) * smooth(0.06, 0.16, au) * side - 0.018 * g((au - 0.055) / 0.02) * g((v - 0.27) / 0.13) - 0.010 * g((v - 0.56 - 0.05 * cos(u * 9)) / 0.018) * smooth(0.6, 0.4, au);
          const er = hypot(ex, v - y0 - 0.015); if (k > 0.05 && v > yL && v < yU) b += 0.030 - 0.016 * g((er - 0.062) / 0.011) - 0.026 * smooth(0.028, 0.016, er);
          b += 0.020 * g((au - 0.30 - 0.35 * (-0.38 - v)) / 0.035) * smooth(-0.78, -0.62, v) * smooth(-0.28, -0.40, v); // 口のわきのしわ
          for (const [q, d] of [[0.225, 1], [0.12, -1]]) { const y = (v - ml) * d; if (y > -0.02 && y < 0.15) b = max(b, 0.074 * smooth(-0.004, 0.012, 0.040 * (1 - y / 0.15) - abs(au - q))); }
        } else if (helm && k > 0.05 && v > yL && v < yU) b += 0.012 - 0.010 * smooth(0.04, 0.028, hypot(ex, v - y0 - 0.02));
        if (f.urna) b += 0.036 * dome(u / 0.058, (v - 0.5) / 0.058);
        // 螺髪。一粒ずつ右に巻く
        const n = f.hair === 2 ? 5.6 : f.hair === 1 ? 6.4 : 7.2, hv = (v + 0.3 * u * u) * n, row = Math.floor(hv), hu = u * n + (row & 1) * 0.5, cu = hu - Math.floor(hu) - 0.5, cv = hv - row - 0.5, cr = hypot(cu, cv) * 2.02;
        let h = 0.030 + (cr < 1 ? 0.058 * Math.sqrt(1 - cr * cr) - 0.011 * (0.5 + 0.5 * sin(Math.atan2(cv, cu) + cr * 9.5)) * smooth(0.25, 0.5, cr) * smooth(1, 0.8, cr) : 0);
        if (ush > 0) h += 0.012 * smooth(0, 0.07, ush);
        // 如来のほかは、くしの目が通った長い髪。明王は逆立ち、天女は高く結う
        if (crown || maid || fury) { const w = fury ? u * 26 / (0.7 + 0.35 * v) + sin(v * 7 + u * 3) * 1.6 : (u * 30) / (0.55 + 0.4 * abs(v - A * 1.05)) * 0.7; h = 0.052 + 0.013 * abs(sin(w)) + (ush > 0 ? 0.022 * smooth(0, 0.12, ush) : 0) - (maid || crown ? 0.020 * g((v - A * 0.93) / 0.035) : 0); }
        t -= b * (1 - hair) + h * hair;
      } else if (ear > 0) { const q = v + 0.16; t -= 0.080 - 0.052 * smooth(0.05, 0.085, ear) * smooth(-0.30, -0.16, q) + 0.022 * g((ear - 0.105) / 0.016) * smooth(-0.1, 0.05, q) - 0.010 * smooth(-0.28, -0.42, q); }
      else if (body > 0 || neck > 0) t -= body > 0 ? 0.055 - 0.04 * g((abs(au - 0.52 + 0.62 * (-v - A - 0.14)) - 0.05) / 0.026) * (helm || K === 'nio' ? 0 : 1) : 0.01;
    }
    if (inside > 0) {
      const dome = (x, y) => Math.sqrt(max(0, 1 - x * x - y * y)), put = z => { t = min(t, 0.105 - z); };
      if (fl > 0 && max(head, ush, ear, neck) < 0) { const w = sin(6.2832 * 2 * (abs(fa) * 2.4 - 2.6 * (fr - 1) + 0.25 * sin(fa * 5))); t = 0.140 - 0.055 * smooth(0, 0.16, fl) - 0.016 * w * smooth(0, 0.10, fl); }
      if (rib > 0) put(0.030 * smooth(0, 0.02, rib) + 0.012 * g((au - 1.2 - 0.05 * sin(v * 4.2 + 1)) / 0.018));
      const cp = max(pc, ps); if (cp > 0 && v > line) { // 宝冠：ふちどり、唐草、まん中の玉
        const c0 = pc > 0 ? 0 : 0.56, X = au - c0, Y = v - line - (pc > 0 ? 0.36 : 0.28), rim = 1 - smooth(0.02, 0.04, cp), vine = g((abs(sin(X * 13 + 1.6 * sin(Y * 11))) - 0.5) / 0.22) * (1 - rim);
        t = 0.105 - (0.058 + (pc > 0 ? 0.012 : 0)) * smooth(0, 0.014, cp) - 0.020 * rim - 0.012 * vine; put((pc > 0 ? 0.100 : 0.085) * (dome(X / 0.085, Y / 0.10) > 0 ? 0.72 + 0.28 * dome(X / 0.085, Y / 0.10) : 0));
      }
      if (crown && head > 0 || maid && head > 0) { const q = v - line - 0.045, hgt = maid ? 0.035 : 0.075; if (abs(q) < hgt) { put(0.070 + 0.012 * smooth(hgt, hgt - 0.02, abs(q))); const n = u * 11, c = n - Math.floor(n) - 0.5; put(0.076 + 0.024 * dome(c / 0.4, q / 0.036)); } }
      if (maid) { const X = u, Y = v - line - 0.17, R = hypot(X, Y), th = Math.atan2(Y, X), pet = 0.15 * (0.72 + 0.28 * abs(cos(th * 2.5))); if (R < pet) put(0.078 + 0.018 * smooth(pet, pet - 0.03, R) - 0.012 * g((R - 0.05) / 0.014)); } // 花かざり
      if (bowl > 0 && v > line - 0.10) { const br = v - line + 0.10; t = 0.105 - 0.062 - 0.026 * smooth(0.02, 0.4, bowl) - 0.014 * g(u / 0.045) - 0.010 * g((abs(sin(u * 5.2)) - 1) / 0.03); if (br < 0.15) { put(0.088 + 0.012 * smooth(0, 0.02, min(br, 0.15 - br))); const n = u * 8, c = n - Math.floor(n) - 0.5; put(0.088 + 0.018 * dome(c / 0.26, (br - 0.075) / 0.036)); } }
      if (knob > 0) put(0.04 + 0.055 * dome(u / 0.15, (v - A * 0.79 - 0.54) / 0.15));
      if (flap > 0 && !(bowl > 0 && v > line - 0.1) && head < 0.06) { const n = v * 5.5, c = n - Math.floor(n); t = 0.105 - 0.040 * smooth(0, 0.03, flap) - 0.030 * c; } // しころの札
      if (body > 0) { const y = -v - A - 0.14; // 胸もと
        if (crown || maid) { const a = y - 0.24 + 0.36 * u * u, n = u * 9, c = n - Math.floor(n) - 0.5; if (abs(a) < 0.05) put(0.055 + 0.035 * dome(c / 0.42, a / 0.045)); put(0.09 * dome(u / 0.075, (a - 0.12) / 0.085)); }
        if (helm) { const n = u * 9, m = y * 8, row = Math.floor(m), c = n + (row & 1) * 0.5, d = c - Math.floor(c) - 0.5; t = 0.105 - 0.045 - 0.026 * dome(d / 0.62, (m - row - 0.2) / 0.85); if (y < 0.13 - 0.1 * u * u) put(0.080); }
        if (K === 'dainichi') { const hand = (Y, w) => { const q = dome(u / w, (y - Y) / 0.14); if (q > 0) put(0.050 + 0.045 * q - 0.012 * (1 - abs(sin((y - Y) * 26))) * (u > -0.05 ? 1 : 0)); }; hand(0.66, 0.30); hand(0.42, 0.27); put(0.095 * dome(u / 0.06, clamp(abs(y - 0.27) - 0.10, 0, 1) / 0.06)); } // 智拳印
      }
    }
    if (inside > 0) t += 0.0024 * facet(u * 11, v * 8);
    this.env[i] = e; this.T[i] = e - clamp(t, 0, 0.17);
    this.zone[i] = head > 0.03 ? 2 : inside > 0.01 ? 1 : 0;
  }

  idx(x, y) { return clamp(Math.round((y + SY / 2) / DY), 0, NY - 1) * NX + clamp(Math.round((x + SX / 2) / DX), 0, NX - 1); }
  height(x, y) { return this.H[this.idx(x, y)]; }
  on(x, y) { return abs(x) < SX / 2 && abs(y) < SY / 2; }

  // たたいた所の「近さ」。1 で顔のすぐ上、0 で遠い
  tap(x, y) { const i = this.idx(x, y); return 1 - clamp((this.H[i] - this.env[i]) / C.toneRange); }
  thickness(x, y) { const i = this.idx(x, y); return this.H[i] - this.env[i]; }

  touch(y0, y1) { y0 = clamp(y0, 0, NY - 1); y1 = clamp(y1, 0, NY - 1); this.dirty = this.dirty ? [min(this.dirty[0], y0), max(this.dirty[1], y1)] : [y0, y1]; }

  // ---- 一刀 ----
  begin(x, y, depth) { if (this.part && abs(y) > SY / 2 - 0.1) y = Math.sign(y) * (SY / 2 - 0.004);
    this.settle(); x = grid(x); y = grid(y); depth = grid(depth); // 記録と同じ値で彫る。だから棚の像は、彫った時と同じ形に戻る
    this.strokes++; this.log.push([x, y, depth]);
    this.cut = { x, y, depth, dir: null, len: 0, ref: null, stress: 0, was: this.H.slice(), volume: 0, area: 0 };
    return this.cut;
  }
  // 刃を (x, y) へ進める。戻り値は 'stall'（逆目で止まった）か null
  move(x, y) {
    const c = this.cut; if (!c) return null; x = grid(x); y = grid(y); if (!c.len) c.edge = abs(c.y) > SY / 2 - 0.1; // 寄木の材は、端から刃を入れられる
    if (hypot(x - c.x, y - c.y) >= 0.012) this.log.at(-1).push(x, y);
    const step = 0.012;
    for (let guard = 0; guard < 400; guard++) {
      const dx = x - c.x, dy = y - c.y, d = hypot(dx, dy); if (d < step) return null;
      const n = [dx / d, dy / d];
      if (!c.dir) c.dir = n; else { const a = c.dir[0] * 0.8 + n[0] * 0.2, b = c.dir[1] * 0.8 + n[1] * 0.2, l = hypot(a, b) || 1; c.dir = [a / l, b / l]; }
      c.x += n[0] * step; c.y += n[1] * step; c.len += step;
      if (!this.on(c.x, c.y)) return 'out';
      const gd = this.grainDir(c.x, c.y), off = Math.acos(min(1, abs(gd[0] * n[0] + gd[1] * n[1]))) * 57.3;
      c.stress = max(0, c.stress + (off > this.grainFree ? step * (0.4 + (off - this.grainFree) / 30) : -step * 0.5));
      this.stamp(c, step);
      if (c.stress > C.grainStall) { this.splinter(c, gd, n); return 'stall'; }
    }
    return null;
  }
  stamp(c, step) {
    const w = this.blade, [ux, uy] = c.dir, W = c.was; let r = -9;
    for (let k = -2; k <= 2; k++) r = max(r, W[this.idx(c.x - uy * k * w * 0.36, c.y + ux * k * w * 0.36)]); // 刃は、下にある一番高い木に乗る
    c.ref = c.ref === null ? r : max(c.ref - C.dive * step, c.ref + (r - c.ref) * 0.16); // 下の木が急に低くなっても、刃はすぐには潜らない
    const zb = c.ref - c.depth * (this.part && c.edge ? 1 : smooth(-0.02, 0.12, c.len)), half = step * 0.5 + max(DX, DY) * 0.75, edge = 1 + 0.36 * min(1, c.depth / 0.28), chat = 0.0018 * sin(c.len * 38 + sin(c.len * 9) * 1.5);
    const bx = abs(uy) * w * edge + abs(ux) * half, by = abs(ux) * w * edge + abs(uy) * half;
    const i0 = max(0, Math.floor((c.x - bx + SX / 2) / DX)), i1 = min(NX - 1, Math.ceil((c.x + bx + SX / 2) / DX));
    const j0 = max(0, Math.floor((c.y - by + SY / 2) / DY)), j1 = min(NY - 1, Math.ceil((c.y + by + SY / 2) / DY));
    c.z = zb;
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
      const x = k * DX - SX / 2 - c.x, y = j * DY - SY / 2 - c.y, a = x * ux + y * uy, b = (-x * uy + y * ux) / w;
      if (abs(a) > half || abs(b) > edge) continue;
      // 刃の外側は、木が斜めにはがれた壁になる。底には刃のびびりが細かく残る
      const i = j * NX + k; let z = zb + (abs(b) < 1 ? chat : 0) + this.round * b * b + max(0, abs(b) - 1) * 0.8; if (this.floor && z < this.T[i]) z = this.T[i]; if (z >= this.H[i] - 1e-4) continue;
      if (abs(b) <= 1) { c.volume += this.H[i] - z; c.area++; } this.H[i] = z; this.fresh[i] = 1;
      if (!this.zone[i]) continue;
      if (z < this.T[i]) { // 顔の面より深い
        if (z < this.T[i] - C.scratch) { if (!this.hurt[i]) { this.hurt[i] = 1; if (this.zone[i] === 2) { this.nHurt++; if (this.rev[i]) this.nRev--; } } this.rev[i] = 0; }
        else this.show(i, 0);
      } else if (z - this.env[i] < C.skin) this.show(i, 0.05 + 0.3 * noise(k * 0.11, j * 0.05));
    }
    this.touch(j0, j1);
  }
  // はがれかけの木を、最後まではがす
  settle() { if (this.flaking.length) { for (const i of this.flaking) if (!this.hurt[i]) { this.H[i] = min(this.H[i], this.T[i]); this.rev[i] = 1; } this.flaking = []; this.touch(0, NY - 1); } }
  // 記録した一刀ずつを、もう一度彫る
  static replay(seed, log) { return Wood.run(new Wood(seed), log); }
  static run(w, log) { for (const a of log) { w.begin(a[0], a[1], a[2]); for (let i = 3; i < a.length; i += 2) if (w.move(a[i], a[i + 1])) break; w.end(); } w.settle(); return w; }
  show(i, wait) {
    if (this.rev[i] || this.hurt[i]) return;
    this.rev[i] = 0.001; this.wait[i] = wait; this.flaking.push(i); if (this.zone[i] === 2) this.nRev++;
  }
  // 薄い木がはがれていく。戻り値は、はがれ始めた場所の一部（木の粉を出す位置）
  flake(dt) {
    if (!this.flaking.length) return null;
    const out = [], keep = []; let a = NY, b = 0; const k = 1 - exp(-dt * 16);
    for (const i of this.flaking) {
      if (this.hurt[i]) continue;
      if (this.wait[i] > 0) { this.wait[i] -= dt; keep.push(i); if (this.wait[i] <= 0 && this.H[i] - this.T[i] > 0.02 && i % 97 === 0) out.push(i); continue; }
      const d = this.H[i] - this.T[i], j = i / NX | 0; if (j < a) a = j; if (j > b) b = j;
      if (d > 0) this.H[i] = d < 0.0015 ? this.T[i] : this.H[i] - d * k;
      this.rev[i] = min(1, this.rev[i] + dt * 5);
      if (this.H[i] > this.T[i] || this.rev[i] < 1) keep.push(i);
    }
    this.flaking = keep; if (b >= a) this.touch(a, b);
    return out;
  }
  posOf(i) { return [(i % NX) * DX - SX / 2, (i / NX | 0) * DY - SY / 2, this.H[i]]; }
  // 逆目。刃の先の木が、木目に沿ってささくれる
  splinter(c, gd, n) {
    const w = this.blade, R = w * 1.3, cx = c.x + n[0] * 0.03, cy = c.y + n[1] * 0.03;
    const j0 = Math.floor((cy - R + SY / 2) / DY), j1 = Math.ceil((cy + R + SY / 2) / DY);
    for (let j = max(0, j0); j <= min(NY - 1, j1); j++) for (let k = 0; k < NX; k++) {
      const x = k * DX - SX / 2, y = j * DY - SY / 2, dx = x - cx, dy = y - cy; if (abs(dx) > R) continue;
      const al = (dx * gd[0] + dy * gd[1]) / R, ac = (dx * gd[1] - dy * gd[0]) / (w * 0.85), f = 1 - al * al - ac * ac; if (f <= 0) continue;
      const m = noise(this.psi(x, y) * 62, y * 4 + this.strokes * 7), i = j * NX + k;
      const up = max(0, m - 0.4) * 0.1 * Math.sqrt(f); if (up <= 0) continue;
      this.H[i] += up; if (m > 0.6) this.fresh[i] = max(this.fresh[i], smooth(0.6, 0.75, m) * smooth(0, 0.3, f));
    }
    this.touch(j0, j1);
  }
  end() { const c = this.cut; this.cut = null; if (c) c.was = null; return c; }

  get revealed() { return this.nRev / this.core; }
  get damage() { return this.nHurt / this.core; }
  // 終わった時の結果
  verdict() {
    if (this.damage > this.fail || this.revealed < C.noneReveal) return 'none';
    return this.revealed + this.damage < C.doneReveal ? 'still' : 'found';
  }
}

// 一木造りの裏側。表を彫り上げた木を裏返し、中をくり抜く。
// ここでの env は「ちょうどよい厚みの壁の内側」、T は「これより深いと穴が開く」面。どちらも表の形から決まり、動かない
export class Hollow extends Wood {
  static from(front) {
    const w = Object.create(Hollow.prototype), n = NX * NY, f = { ...front.face, cx: -front.face.cx, rot: -front.face.rot };
    Object.assign(w, { seed: front.seed, kind: front.kind, log: [], limit: C.hollowStrokes, fail: C.holeDamage, blade: C.hollowBlade, sinkMax: C.sinkMax, round: C.bladeRound, grainFree: C.grainFree, floor: false, gx: f.cx, gy: f.cy, maiden: front.maiden, face: f, phase: front.phase, decoy: [-front.decoy[0], front.decoy[1]], H: new Float32Array(n), env: new Float32Array(n), T: new Float32Array(n), zone: new Uint8Array(n), fresh: new Float32Array(n), rev: new Float32Array(n), hurt: new Uint8Array(n), wait: new Float32Array(n), flaking: [], core: 0, nRev: 0, nHurt: 0, strokes: 0, cut: null, dirty: [0, NY - 1] });
    for (let j = 0, i = 0; j < NY; j++) for (let k = 0; k < NX; k++, i++) {
      const x = k * DX - SX / 2, y = j * DY - SY / 2, p = w.psi(x, y), t = front.env[j * NX + NX - 1 - k] - 0.13 - BACK; // t: 裏の面から、表の顔までの厚み
      w.H[i] = 0.010 * (noise(p * 7 + 90, y * 0.9 + 31) - 0.5) + 0.02 * (noise(x * 1.5 + 5, y * 1.1 + 17) - 0.5);
      w.env[i] = -max(0.02, t - C.wall); w.T[i] = -max(0.02, t - C.wallMin);
      if (hypot((x - f.cx) / 0.40, (y - f.cy + 0.10) / 0.74) < 1) { w.zone[i] = 2; w.core++; } else w.zone[i] = 1;
    }
    return w;
  }
  // ちょうどよい厚みになった所。表とちがい、薄い木が自然にはがれることはない
  show(i) { if (this.rev[i] || this.hurt[i]) return; this.rev[i] = 1; if (this.zone[i] === 2) this.nRev++; }
  verdict() { return this.damage > this.fail ? 'hole' : this.revealed < C.hollowGood ? 'thick' : 'good'; }
}

// 鉈彫り。荒く形を出した像に、丸のみの跡をつけていく。面より深くは入らないが、彫り重ねると跡は消えていく
export class Rough extends Wood {
  constructor(seed) {
    super(seed); Object.assign(this, { limit: 99, sinkMax: C.nataDepth, blade: C.nataBlade, round: C.nataRound, grainFree: 91, floor: true });
    for (let i = 0; i < this.H.length; i++) { const b = this.env[i] - 0.105; this.H[i] = min(this.H[i], b + (this.T[i] - b) * 0.55 + 0.055); this.fresh[i] = 1; }
  }
  show() { /* はがれて出ることはない */ }
  verdict() { return 'rough'; }
}
// 無心。何も入っていない木
export class Blank extends Wood {
  constructor(seed) { super(seed); Object.assign(this, { limit: 999, floor: true, core: 1 }); this.zone.fill(0); this.env.fill(-0.62); this.T.fill(-0.66); }
  verdict() { return 'blank'; }
}
// 割矧ぎ。木の横から見た木目のかたむき（ラジアン）。まっすぐな木はない
export const tiltOf = seed => { const r = rng(seed ^ 0x6C8E9CF5), a = 0.09 + 0.13 * r(); return r() < 0.5 ? -a : a; };
// 寄木造り。1 つの顔を 4 つの材に分け、1 つずつ 2 倍の大きさで彫る
export const PARTS = [[-SX / 4, SY / 4], [SX / 4, SY / 4], [-SX / 4, -SY / 4], [SX / 4, -SY / 4]];
export const block = (seed, i) => new Wood(seed, 'nio', PARTS[i]);
export function join(seed, blocks) {
  const w = new Wood(seed, 'nio'); w.nRev = w.nHurt = 0; w.strokes = blocks.reduce((n, b) => n + b.strokes, 0);
  for (let j = 0, i = 0; j < NY; j++) for (let k = 0; k < NX; k++, i++) {
    const x = k * DX - SX / 2, y = j * DY - SY / 2, q = (y > 0 ? 0 : 2) + (x > 0 ? 1 : 0), b = blocks[q], n = b.idx((x - PARTS[q][0]) * 2, (y - PARTS[q][1]) * 2);
    w.H[i] = b.H[n]; w.fresh[i] = b.fresh[n]; w.rev[i] = b.rev[n]; w.hurt[i] = b.hurt[n]; if (min(abs(x), abs(y)) < 0.004) { w.H[i] -= 0.012; w.rev[i] = 0; }
    if (w.zone[i] === 2) { if (w.hurt[i]) w.nHurt++; else if (b.rev[n]) w.nRev++; }
  }
  w.verdict = () => w.damage > w.fail || w.revealed < C.noneReveal ? 'none' : w.revealed + w.damage < C.blockDone ? 'still' : 'found'; return w;
}
// 弟子が 1 つの材を彫る。だいたい彫れるが、少し木を残したり、浅い傷をつけたりする
export function helper(w, ear = C.helperEar) {
  const r = rng(w.seed ^ Math.round(w.part[0] * 100) ^ Math.round(w.part[1] * 7000)), gs = () => Math.sqrt(-2 * Math.log(1 - r())) * cos(6.283 * r());
  while (w.strokes < w.limit && w.damage < w.fail * 0.4) {
    let best = { v: 14 };
    for (let x0 = -0.84; x0 <= 0.85; x0 += 0.06) { // 木目に沿って刃が通る道ごとに、深さと区間をためす
      const path = []; let x = x0; for (let y = 1.17; y > -1.18; y -= 0.04) { path.push([x, y]); const d = w.grainDir(x, y); x -= d[0] / d[1] * 0.04; }
      const tops = path.map(([px, y]) => { let r = -9; for (let q = -0.72; q < 0.8; q += 0.36) r = max(r, w.H[w.idx(px + q * w.blade, y)]); return r; });
      for (let z = 0.04; z <= C.sinkMax; z += 0.04) {
        let sum = 0, from = 0;
        for (let k = 0; k < path.length; k++) {
          if (abs(path[k][0]) > SX / 2 - 0.02) break; let v = -1; const y = path[k][1];
          for (let q = -0.88; q < 0.9; q += 0.22) { if (abs(path[k][0] + q * w.blade) > SX / 2) continue; const i = w.idx(path[k][0] + q * w.blade, y), h = tops[k] - z; if (w.zone[i] !== 2 || w.hurt[i]) continue; if (h < w.T[i] - C.scratch) v -= 9; else if (!w.rev[i]) v += h - w.env[i] < C.skin ? 1 : h < w.H[i] ? 0.2 : 0; }
          if (sum <= 0) { sum = 0; from = k; } sum += v; if (sum > best.v) best = { v: sum, x: path[max(0, from - 2)][0], y: path[max(0, from - 2)][1], z, end: y };
        }
      }
    }
    if (!best.z) break; let { x, y } = best;
    w.begin(x, y, clamp(best.z + gs() * ear, 0.03, C.sinkMax));
    while (y > best.end) { const d = w.grainDir(x, y); x -= d[0] / d[1] * 0.02; y -= 0.02; if (w.move(x, y) || w.damage > w.fail * 0.8) break; } w.end(); w.settle();
  }
  return w;
}
// 玉眼を入れる像と、目の場所
export const glassy = w => w.kind === 'myoo' || w.kind === 'nio' || w.kind === 'tenbu' && !w.maiden;
export function eyes(w) { const f = w.face, c = cos(f.rot), s = sin(f.rot), v = f.eyeY - 0.03; return [-0.41, 0.41].map(u => [f.cx + (u * c - v * s) * f.s, f.cy + (u * s + v * c) * f.s]); }
// 寄木の像は、材を分けて彫るので、中ははじめから空いている
export function opened(front) { const h = Hollow.from(front); for (let i = 0; i < h.H.length; i++) if (h.zone[i] === 2) { h.H[i] = h.env[i]; h.rev[i] = h.fresh[i] = 1; } return h; }
