// 仏像一体の形。頭から台座まで。実在の像の写しではなく、姿の決まりごとだけを数式にしたもの。
// 高さ h は、像のまん中の面（MID）から手前へ測る。頭は wood.js の顔の式を縮めて使う。
import { Wood, SX, SY, BACK, rng, smooth, clamp, noise } from './wood.js';
export const MIDZ = BACK / 2;
const { abs, min, max, sin, cos, hypot, sqrt, atan2, asin, floor } = Math, g = v => Math.exp(-v * v);
const SEATED = ['nyorai', 'dainichi', 'myoo'];

// ひだ。布がたれて重なる、片側が急な波
const fold = p => { const t = p - floor(p); return t < 0.7 ? smooth(0, 0.7, t) : 1 - smooth(0.7, 1, t); };
export function body(seed, kind) {
  const src = new Wood(seed, kind, true), r = rng(seed ^ 0x51ED270B), pose = r(), sit = SEATED.includes(kind), K = kind, maid = src.maiden, helm = K === 'tenbu' && !maid, nio = K === 'nio', fury = K === 'myoo' || nio, monk = K === 'jizo', jewel = K === 'bosatsu' || K === 'dainichi' || maid;
  const sh = sit ? 0.215 : nio ? 0.165 : 0.150, head = { ...src.face, cx: 0, cy: sit ? 0.60 : nio ? 0.745 : 0.755, s: sh, rot: src.face.rot * 0.35, bury: 0 }, A = head.asp;
  const tmp = { face: head, kind, maiden: maid, env: [0], T: [0], zone: [0] }, out = { h: -1, head: false, part: 0 };
  let x, y, ax, h, part;
  const el = (cx, cy, rx, ry, top, p = 2, base = 0) => { if (abs(x - cx) >= rx || abs(y - cy) >= ry) return -1; const q = 1 - abs((x - cx) / rx) ** p - abs((y - cy) / ry) ** p; return q > 0 ? base + (top - base) * sqrt(q) : -1; };
  const cap = (a, b, c, d, r0, r1, h0, h1) => { const mr = max(r0, r1); if (x < min(a, c) - mr || x > max(a, c) + mr || y < min(b, d) - mr || y > max(b, d) + mr) return -1; const vx = c - a, vy = d - b, t = clamp(((x - a) * vx + (y - b) * vy) / (vx * vx + vy * vy)), e = hypot(x - a - vx * t, y - b - vy * t), R = r0 + (r1 - r0) * t; return e < R ? max(0.004, h0 + (h1 - h0) * t - R * 0.85 + R * 0.85 * sqrt(1 - (e / R) ** 2)) : -1; };
  const add = (z, k = 0.02, id = 1) => { if (z < 0) return; if (z > h) part = id; if (h < 0 || k <= 0) h = max(h, z); else { const q = max(0, k - abs(h - z)) / k; h = max(h, z) + q * q * k * 0.25; } };
  const mix = (z, d) => z < 0 ? -1 : z + d;
  // 蓮の花の台
  const lotus = (y0, y1, w) => {
    const H = y1 - y0, v = (y - y0) / H; if (v < 0 || v > 1) return; const low = v < 0.36, W = low ? w * (1.04 - 0.10 * floor(v / 0.18)) : v < 0.48 ? w * 0.80 : w * (0.86 + 0.14 * smooth(0.48, 0.8, v)); if (abs(x) >= W) return; const c = sqrt(1 - (x / W) ** 2), th = asin(x / W);
    let z = 0.31 * c * (low ? 1 : 0.94) * min(1, W / 0.5 * 0.55 + 0.45); if (low) z -= 0.012 * g((v - 0.18) / 0.02);
    if (v >= 0.48) { const petal = (row, y0, y1) => { const n = 9, a = th / Math.PI * n + row * 0.5, q = (a - floor(a) - 0.5) * 2, t = (v - y0) / (y1 - y0), wd = t < 0 || t > 1 ? 0 : sqrt(1 - t ** 2.6) * (0.80 + 0.2 * smooth(0, 0.4, t)); return abs(q) < wd ? 0.030 * smooth(0, 0.25, wd - abs(q)) + 0.010 * g(q / 0.12) - 0.006 * row : 0; }; z += max(petal(0, 0.44, 1.02), petal(1, 0.46, 1.12) * 0.8); }
    add(max(0.006, z), 0, 7);
  };
  const rock = (y0, y1, w) => { const v = (y - y0) / (y1 - y0); if (v < 0 || v > 1) return; const W = w * (1.06 - 0.16 * v + 0.05 * sin(v * 9 + seed)), q = 1 - (x / W) ** 2; if (q <= 0) return; const a = noise(x * 7 + seed % 31, y * 6), b = noise(x * 15 + 3, y * 15 + seed % 17); add(max(0.006, 0.30 * sqrt(q) - 0.05 * abs(a - 0.5) * 2 - 0.02 * b), 0, 7); };
  // 開いた手（指先が上）と、にぎった手
  const palm = (cx, cy, s, top, up = 1) => { add(el(cx, cy, 0.075 * s, 0.085 * s, top, 2.6), 0.01, 4); for (let i = 0; i < 4; i++) { const a = cx + (i - 1.5) * 0.036 * s; add(cap(a, cy + up * 0.06 * s, a + (i - 1.5) * 0.004 * s, cy + up * (0.185 - 0.018 * abs(i - 1.3)) * s, 0.0185 * s, 0.015 * s, top - 0.004, top - 0.012), 0.002, 4); } add(cap(cx - 0.065 * s * Math.sign(cx || 1), cy - 0.01, cx - 0.105 * s * Math.sign(cx || 1), cy + up * 0.085 * s, 0.023 * s, 0.018 * s, top, top), 0.004, 4); };
  const fist = (cx, cy, s, top) => { const z = el(cx, cy, 0.075 * s, 0.070 * s, top, 2.8); if (z > 0) { const n = (y - cy) / (0.035 * s) + 0.5; add(z - 0.010 * g((n - Math.round(n)) / 0.16), 0.006, 4); add(cap(cx - 0.03 * s, cy + 0.045 * s, cx + 0.04 * s, cy + 0.04 * s, 0.022 * s, 0.018 * s, top + 0.012, top + 0.006), 0.004, 4); } };
  const beads = (cy, w, dip, top, n) => { const a = y - cy + dip * (1 - (x / w) ** 2); if (ax < w && abs(a) < 0.016) { const c = x / w * n, q = (c - floor(c) - 0.5) * 2; const e = 1 - q * q - (a / 0.016) ** 2; if (e > 0) add(h + top * sqrt(e), 0, 6); } };

  function seated() {
    if (K === 'myoo') { // 背の火炎
      const q = hypot(x / 0.80, (y - 0.10) / 1.03), a = atan2(x, y - 0.0), z = abs(a) * 3.0 - 3.2 * q + 0.3 * sin(a * 5), t = z - floor(z), e = 0.86 + 0.14 * (t < 0.75 ? (t / 0.75) ** 1.4 : 1 - smooth(0.75, 1, t)) - q; if (e > 0 && y > -0.75) add(0.030 + 0.030 * smooth(0, 0.10, e) + 0.018 * sin(z * 12.566) * smooth(0, 0.06, e) * smooth(0.42, 0.75, q), 0, 8);
      rock(-1.17, -0.70, 0.70);
    } else lotus(-1.17, -0.70, 0.72);
    // 組んだ脚
    const kn = hypot((ax - 0.02) * 0.9, (y + 0.22) * 1.75), lf = 0.016 * fold(kn * 13) * smooth(0.10, 0.26, ax);
    add(mix(el(0, -0.57, 0.72, 0.185, 0.29, 2.5), lf), 0.03, 2); for (const s of [-1, 1]) add(mix(el(s * 0.45, -0.575, 0.29, 0.175, 0.315, 2.2), lf), 0.03, 2);
    { const v = (-0.60 - y) / 0.13, w = 0.17 + 0.08 * v; if (v > 0 && v < 1 - 0.18 * abs(sin(x * 24)) && ax < w) add(0.30 + 0.012 * fold(x * 17 + 0.35) - 0.02 * (ax / w) ** 4, 0.01, 2); } // 前にたれる裾
    if (pose < 0.5 || K !== 'nyorai') add(el(-0.24, -0.47, 0.15, 0.045, 0.335, 2.4), 0.01, 4);
    // 胴と肩
    add(el(0, -0.10, 0.33, 0.44, 0.225, 2.3), 0.03, 3); add(el(0, 0.10, 0.36, 0.24, 0.235, 2.4), 0.04, 3); add(cap(-0.27, 0.155, 0.27, 0.155, 0.135, 0.135, 0.19, 0.19), 0.05, 3);
    add(cap(0, 0.20, 0, 0.40, 0.115, 0.105, 0.20, 0.19), 0.02, 5); { const v = (y - 0.27) / 0.028; if (ax < 0.11 && y > 0.22 && y < 0.345) h -= 0.007 * g(v - Math.round(v) ? (v - Math.round(v)) / 0.18 : 0); }
    const chest = h, bareR = K !== 'nyorai' ? 9 : 1 - hypot((x + 0.07) / 0.20, (y - 0.27) / 0.33);
    // 腕
    const up = K === 'nyorai' && pose >= 0.5; const arm = s => { const f = () => 0.014 * fold((y * 0.8 - s * x * 0.6) * 15); add(mix(cap(s * 0.375, 0.13, s * 0.475, -0.21, 0.120, 0.115, 0.215, 0.235), jewel || K === 'myoo' ? 0 : f()), 0.03, 3); };
    arm(-1); arm(1);
    if (K === 'nyorai') { // 衣。左の肩から流れるひだと、胸の合わせ
      if (h > 0 && y > -0.42 && y < 0.31 && part === 3) { if (bareR < 0) h += 0.012 + 0.017 * fold(hypot(x - 0.46, (y - 0.42) * 0.9) * 13.5) + 0.012 * g((bareR + 0.05) / 0.04); else h += 0.006 * g(hypot((ax - 0.10) / 0.11, (y - 0.09) / 0.08)); }
      const sl = s => { const f = 0.014 * fold((x * s * 0.8 - y * 1.1) * 15); add(mix(cap(s * 0.475, -0.21, s * 0.20, -0.36, 0.115, 0.085, 0.25, 0.285), f), 0.03, 3); add(mix(el(s * 0.40, -0.40, 0.17, 0.12, 0.30, 2.2), f), 0.03, 3); };
      if (up) { sl(1); add(cap(-0.475, -0.21, -0.40, 0.02, 0.10, 0.062, 0.26, 0.315), 0.02, 3); add(mix(el(-0.47, -0.30, 0.12, 0.19, 0.27, 2.2), 0.012 * fold(x * 16 + y * 5)), 0.02, 3); palm(-0.385, 0.10, 1.12, 0.325); add(cap(0.22, -0.375, 0.33, -0.43, 0.055, 0.055, 0.325, 0.33), 0.01, 4); palm(0.38, -0.46, 1.0, 0.338, -1); } else { sl(-1); sl(1); lap(); }
    } else if (K === 'dainichi') {
      for (const s of [-1, 1]) add(cap(s * 0.475, -0.21, s * 0.07, -0.05, 0.095, 0.055, 0.245, 0.30), 0.03, 5); fist(0.0, -0.10, 1.15, 0.325); fist(0.005, 0.02, 1.0, 0.33); add(cap(0, 0.05, 0, 0.12, 0.02, 0.016, 0.325, 0.325), 0.003, 4); sash();
    } else { // 明王：右に剣、左に縄
      sash(); add(cap(-0.475, -0.21, -0.555, -0.30, 0.10, 0.065, 0.25, 0.30), 0.03, 5); add(cap(0.475, -0.21, 0.52, -0.36, 0.10, 0.065, 0.25, 0.30), 0.03, 5);
      const bl = y > -0.10 && y < 0.93 ? min(0.045, (0.93 - y) * 0.6) - abs(x + 0.58) : -1; if (bl > 0) add(0.255 + 0.025 * smooth(0, 0.045, bl), 0, 6); add(cap(-0.68, -0.115, -0.48, -0.115, 0.025, 0.025, 0.29, 0.29), 0, 6); add(cap(-0.58, -0.45, -0.58, -0.12, 0.024, 0.024, 0.285, 0.285), 0, 6); add(el(-0.58, -0.47, 0.04, 0.04, 0.30), 0, 6); fist(-0.58, -0.30, 1.12, 0.335);
      for (let k = 0; k < 3; k++) { const q = hypot((x - 0.55) / (0.075 + k * 0.024), (y + 0.55) / (0.12 + k * 0.022)); if (abs(q - 1) < 0.13) add(0.315 - k * 0.006 + 0.016 * sqrt(1 - ((q - 1) / 0.13) ** 2) + 0.004 * sin(atan2(y + 0.55, x - 0.55) * 22 + q * 8), 0, 6); } fist(0.545, -0.41, 1.1, 0.338);
    }
    if (jewel) { beads(0.21, 0.20, 0.09, 0.016, 9); beads(0.15, 0.22, 0.13, 0.012, 13); add(mix(el(0, 0.02, 0.035, 0.045, 0.27), 0), 0, 6); for (const s of [-1, 1]) { const q = abs((y - 0.02) + s * (x - s * 0.42) * 0.25); if (q < 0.022 && abs(x - s * 0.425) < 0.12 && h > 0) h += 0.014; } }
  }
  const lap = () => { add(el(0, -0.445, 0.185, 0.052, 0.335, 2.6), 0.008, 4); const z = el(0, -0.405, 0.17, 0.046, 0.345, 2.6); if (z > 0) { const n = (y + 0.405) / 0.024; add(z - 0.007 * g((n - floor(n) - 0.5) / 0.14) * smooth(0.14, 0.04, abs(x - 0.03)), 0.006, 4); } add(cap(-0.085, -0.375, -0.004, -0.325, 0.022, 0.017, 0.335, 0.335), 0.004, 4); add(cap(0.085, -0.375, 0.004, -0.325, 0.022, 0.017, 0.335, 0.335), 0.004, 4); }; // 膝の上で組む手
  // 肩からななめにかかる布（条帛）
  const sash = () => { const u = (x * 0.62 + (y - 0.02) * 0.78) * (1), d = x * 0.78 - (y - 0.0) * 0.62; void d; const q = abs(-x * 0.60 + y * 0.80 - 0.02 + 0.10 * (ax * 1.4) ** 2); void u; if (q < 0.075 && h > 0 && part === 3 && y > -0.40 && y < 0.30 && ax < 0.40) h += 0.018 + 0.010 * fold(q * 32); };

  function standing() {
    const nar = nio ? 1.15 : 1; if (helm || nio) rock(-1.17, -0.93, 0.46); else lotus(-1.17, -0.93, 0.44);
    const sway = nio ? 0.05 : jewel ? 0.022 : 0; const ox = x; x = ox - sway * g((y + 0.10) / 0.3); ax = abs(x);
    // 足
    for (const s of [-1, 1]) { const f = s * (nio ? 0.16 : 0.095); add(el(f, -0.915, 0.062, 0.042, 0.30, 2.4), 0.01, 4); if (helm) add(cap(s * 0.115, -0.88, s * 0.115, -0.62, 0.075, 0.085, 0.245, 0.24), 0.01, 6); if (nio) { add(cap(s * 0.16, -0.88, s * 0.145, -0.52, 0.055, 0.082, 0.235, 0.25), 0.01, 5); add(el(s * 0.145, -0.60, 0.05, 0.06, 0.27), 0.03, 5); } }
    // 裳（腰から下の布）
    const low = helm ? -0.60 : nio ? -0.52 : -0.875, v = (0.02 - y) / (0.02 - low);
    if (v > 0 && v < 1.02) { const wv = helm || nio ? 0.035 * sin(x * 22 + 1) * v : 0.012 * sin(x * 40), w = (0.205 + (nio ? 0.15 : helm ? 0.11 : maid ? 0.11 : 0.055) * v ** 1.3) * nar; if (ax < w && v < 1 - wv / 0.3) { const leg = 0.05 * g((ax - 0.105) / 0.075) * smooth(0, 0.3, v), u = ax - 0.105, wave = 0.017 * fold((y - 5.2 * u * u) * 13.5) * smooth(0.105, 0.05, abs(u)), mid = 0.015 * fold(x * 26 + 0.4) * smooth(0.055, 0.02, ax), edge = 0.014 * fold(ax * 24) * smooth(0.17, 0.20, ax); add(0.05 + 0.155 * sqrt(max(0, 1 - (ax / w) ** 2.6)) + leg + wave + mid + edge, 0.015, 2); } }
    // 胴・肩・首
    add(el(0, 0.02, 0.205 * nar, 0.20, 0.215, 2.3), 0.03, 3); add(el(0, 0.30, 0.215 * nar, 0.29, 0.215, 2.4), 0.05, 3); add(cap(-0.20 * nar, 0.475, 0.20 * nar, 0.475, 0.092 * nar, 0.092 * nar, 0.18, 0.18), 0.04, 3); add(cap(0, 0.48, 0, 0.64, 0.082 * nar, 0.074 * nar, 0.18, 0.18), 0.02, 5);
    if (nio) muscle(); else if (helm) armour(); else if (monk) { if (h > 0 && part === 3) h += y > 0.545 - ax * 0.4 ? 0 : 0.012 + 0.016 * fold(hypot(x - 0.26, y - 0.62) * 15); const c = abs(-ax * 0.95 + (0.60 - y) * 0.62); if (c < 0.018 && y > 0.28 && y < 0.58) h += 0.012; } else if (!maid) sash();
    x = ox; ax = abs(x); if (!helm && !monk && !nio && abs(y + 0.0) < 0.05 && ax < 0.21) h += 0.016 * smooth(0.05, 0.03, abs(y)) + 0.006 * sin(y * 160); // 腰の帯
    if (nio) return arms('nio'); if (helm) return arms('tenbu'); if (monk) return arms('jizo'); if (maid) return arms('maid');
    arms('bosatsu');
  }
  // 天衣。肩からひじにかかり、体の前を渡って、足もとへ流れる
  const scarf = (w, k) => { for (const s of [-1, 1]) { const c = s * (w + 0.030 * sin(y * 7 + s) + 0.05 * smooth(-0.5, -0.95, y)), q = abs(x - c); if (y < 0.44 && y > -0.92 && q < 0.045) add(0.10 + 0.05 * k + 0.02 * sqrt(1 - (q / 0.045) ** 2) + 0.009 * sin((x - c) * 170), 0, 6); } for (const [cy, d] of [[-0.18, 0.15], [-0.42, 0.17]]) { const a = y - cy + d * (1 - (x / 0.33) ** 2); if (ax < 0.33 && abs(a) < 0.030) add(max(h, 0.12) + 0.016 * sqrt(1 - (a / 0.03) ** 2) + 0.004, 0, 6); } };
  const muscle = () => { if (h < 0 || part !== 3) return; for (const s of [-1, 1]) { h += 0.040 * g(hypot((x - s * 0.105) / 0.095, (y - 0.40) / 0.075)); for (let i = 0; i < 3; i++) h += 0.020 * g(hypot((x - s * 0.045) / 0.036, (y - 0.25 + i * 0.075) / 0.030)); h += 0.012 * fold((y + ax * 0.5) * 22) * smooth(0.11, 0.15, ax) * smooth(0.34, 0.28, y) * smooth(0.02, 0.10, y); } h -= 0.014 * g(x / 0.012) * smooth(0.10, 0.2, y); };
  const armour = () => { if (h < 0) return; if (part === 3 && y > 0.06 && y < 0.53) { h += 0.014; for (const s of [-1, 1]) { const q = hypot((x - s * 0.10) / 0.092, (y - 0.33) / 0.105); if (q < 1) h += 0.018 * sqrt(1 - q * q) + 0.008 * g((q - 0.82) / 0.09); } h += 0.012 * g(x / 0.016) + 0.014 * g((y - 0.19) / 0.016); } if (abs(y - 0.055) < 0.04 && ax < 0.24) add(el(0, 0.055, 0.075, 0.05, 0.27), 0.004, 6); if (y < 0.02 && y > -0.33 && ax < 0.235) { const m = y * 17, row = floor(m), n = x * 19 + (row & 1) * 0.5, d = n - floor(n) - 0.5; h += 0.016 + 0.016 * sqrt(max(0, 1 - (d / 0.55) ** 2 - ((m - row - 0.5) / 0.8) ** 2)); } };
  function arms(k) {
    const up = (s, ex, ey, r = 0.066) => add(cap(s * 0.265, 0.465, ex, ey, r * 1.12, r, 0.20, 0.225), 0.03, 5), fo = (a, b, c, d, r = 0.058, z = 0.29) => add(cap(a, b, c, d, r, r * 0.68, 0.225, z), 0.025, 5);
    if (k === 'bosatsu') { scarf(0.375, 1); up(-1, -0.325, 0.12); fo(-0.325, 0.12, -0.325, -0.20, 0.056, 0.25); palm(-0.325, -0.255, 0.86, 0.265, -1); up(1, 0.335, 0.14); fo(0.335, 0.14, 0.205, 0.27); add(mix(cap(0.20, 0.33, 0.27, 0.62, 0.010, 0.010, 0.30, 0.28), 0.004), 0, 6); for (let i = -1; i <= 1; i++) add(cap(0.27, 0.61, 0.27 + i * 0.042, 0.71, 0.030, 0.012, 0.30, 0.29), 0.004, 6); fist(0.205, 0.30, 0.86, 0.32); bangles(); beads(0.50, 0.15, 0.09, 0.014, 9); beads(0.45, 0.17, 0.14, 0.012, 13); add(el(0, 0.30, 0.028, 0.036, 0.255), 0, 6); }
    if (k === 'jizo') { const f = s => 0.013 * fold((x * s - y * 0.5) * 17); add(mix(cap(-0.255, 0.45, -0.345, 0.12, 0.092, 0.092, 0.20, 0.215), f(-1)), 0.03, 3); add(mix(cap(0.255, 0.45, 0.335, 0.12, 0.092, 0.092, 0.20, 0.215), f(1)), 0.03, 3); for (const s of [-1, 1]) { const w = 0.085 - 0.02 * abs(sin(x * 30)), q = 1 - ((x - s * 0.315) / 0.085) ** 2; if (q > 0 && y < 0.14 && y > -0.42 - w * 0.3) add(0.13 + 0.09 * sqrt(q) + 0.013 * fold(x * 24), 0.02, 3); }
      add(cap(-0.40, -0.93, -0.40, 0.86, 0.017, 0.017, 0.275, 0.275), 0, 6); { const q = hypot((x + 0.40) / 0.072, (y - 0.95) / 0.105); if (abs(q - 1) < 0.19) add(0.262 + 0.014 * sqrt(1 - ((q - 1) / 0.19) ** 2), 0, 6); for (const s of [-1, 1]) { const e = hypot(x + 0.40 - s * 0.055, y - 0.865) / 0.028; if (abs(e - 1) < 0.35) add(0.275, 0, 6); } add(cap(-0.40, 0.85, -0.40, 1.08, 0.014, 0.008, 0.27, 0.27), 0, 6); }
      fo(-0.345, 0.12, -0.39, 0.14, 0.075, 0.27); fist(-0.40, 0.17, 0.95, 0.315); fo(0.335, 0.12, 0.17, 0.20, 0.075, 0.29); palm(0.13, 0.20, 0.80, 0.30, 1); add(el(0.13, 0.295, 0.060, 0.062, 0.345), 0, 6); add(cap(0.13, 0.33, 0.13, 0.385, 0.030, 0.006, 0.33, 0.31), 0.02, 6); }
    if (k === 'tenbu') { for (const s of [-1, 1]) { const q = abs(x - s * (0.33 + 0.05 * sin(y * 6))); if (y < 0.4 && y > -0.88 && q < 0.055) add(0.07 + 0.014 * fold(x * 24), 0, 6); } up(-1, -0.385, 0.20, 0.072); fo(-0.385, 0.20, -0.475, 0.42, 0.066); up(1, 0.40, 0.14, 0.072); fo(0.40, 0.14, 0.255, 0.02, 0.066);
      add(cap(-0.485, -0.93, -0.485, 0.90, 0.018, 0.018, 0.285, 0.285), 0, 6); { const t = (y - 0.86) / 0.27, w = t > 0 && t < 1 ? 0.055 * sin(Math.PI * min(1, t * 0.9 + 0.22)) : -1; if (abs(x + 0.485) < w) add(0.262 + 0.03 * (1 - abs(x + 0.485) / w), 0, 6); add(cap(-0.55, 0.855, -0.42, 0.855, 0.020, 0.020, 0.285, 0.285), 0, 6); } fist(-0.485, 0.44, 0.98, 0.33); fist(0.225, 0.02, 0.95, 0.315);
      for (const s of [-1, 1]) { const z = el(s * 0.275, 0.45, 0.115, 0.115, 0.265, 2.3); if (z > 0) { const n = (hypot(x - s * 0.20, y - 0.58)) * 24; add(z + 0.011 * fold(n), 0.01, 6); } } for (const [a, b, c, d] of [[-0.41, 0.26, -0.46, 0.37], [0.375, 0.12, 0.29, 0.05]]) { const z = cap(a, b, c, d, 0.070, 0.060, 0.292, 0.31); if (z > 0) add(z + 0.007 * sin((x * (c - a) + y * (d - b)) * 900), 0, 6); } }
    if (k === 'maid') { scarf(0.42, 0.5); const f = s => 0.013 * fold((x * s - y * 0.4) * 16); for (const s of [-1, 1]) { add(mix(cap(s * 0.25, 0.45, s * 0.345, 0.14, 0.085, 0.10, 0.20, 0.225), f(s)), 0.03, 3); const q = 1 - ((x - s * 0.345) / (0.10 + 0.05 * smooth(0.1, -0.4, y))) ** 2; if (q > 0 && y < 0.15 && y > -0.42 + 0.02 * sin(x * 50)) add(0.12 + 0.09 * sqrt(q) + 0.014 * fold(x * 22), 0.02, 3); }
      // 琵琶
      const X = x * 0.80 + (y - 0.13) * 0.60, Y = -x * 0.60 + (y - 0.13) * 0.80; void Y; const a = x * 0.86 - (y - 0.10) * 0.50, b = x * 0.50 + (y - 0.10) * 0.86; void X; const w = a < 0.05 ? sqrt(max(0, 1 - ((a - 0.02) / 0.25) ** 2)) * (0.135 - 0.10 * smooth(-0.18, 0.05, -a - 0.0) * 0) : 0; void w; const L = -a, pw = L > -0.21 && L < 0.20 ? 0.135 * sqrt(max(0, 1 - ((L + 0.02) / 0.20) ** 2)) : -1; if (abs(b) < pw) { add(0.290 + 0.014 * smooth(0, 0.03, pw - abs(b)), 0, 6); if (abs(b) < 0.030) h += 0.004 * (abs(sin(b * 260)) > 0.8 ? 1 : 0); if (hypot(L - 0.03, abs(b) - 0.062) < 0.018) h -= 0.012; if (abs(L + 0.11) < 0.012 && abs(b) < 0.05) h += 0.012; } if (L >= 0.16 && L < 0.46 && abs(b) < 0.027) add(0.300 + 0.004 * sin(L * 120), 0, 6);
      fo(-0.35, 0.14, -0.27, 0.24, 0.07, 0.30); fist(-0.265, 0.27, 0.80, 0.335); fo(0.35, 0.14, 0.13, 0.03, 0.07, 0.31); palm(0.10, 0.03, 0.72, 0.325, 1); beads(0.52, 0.13, 0.07, 0.014, 9); }
    if (k === 'nio') { // 風にひるがえる布と、ふり上げた腕
      { const q = hypot(x / 0.56, (y - 0.60) / 0.52); if (abs(q - 1) < 0.075 && y > 0.30) add(0.055 + 0.03 * sqrt(1 - ((q - 1) / 0.075) ** 2) + 0.007 * sin(q * 160), 0, 8); for (const s of [-1, 1]) { const c = s * (0.50 + 0.07 * sin(y * 6 + s)), d = abs(x - c); if (y <= 0.34 && y > -0.80 && d < 0.052) add(0.06 + 0.02 * sqrt(1 - (d / 0.052) ** 2) + 0.009 * sin((x - c) * 150), 0, 8); } }
      add(cap(-0.29, 0.475, -0.475, 0.37, 0.092, 0.080, 0.21, 0.235), 0.03, 5); add(el(-0.385, 0.435, 0.075, 0.055, 0.265), 0.04, 5); add(cap(-0.475, 0.37, -0.50, 0.68, 0.082, 0.054, 0.235, 0.285), 0.03, 5); fist(-0.50, 0.745, 1.25, 0.325);
      add(cap(0.29, 0.475, 0.435, 0.20, 0.092, 0.080, 0.21, 0.235), 0.03, 5); add(el(0.37, 0.36, 0.060, 0.085, 0.265), 0.04, 5); add(cap(0.435, 0.20, 0.47, -0.10, 0.080, 0.054, 0.235, 0.285), 0.03, 5); palm(0.475, -0.165, 1.18, 0.315, -1); if (abs(y + 0.005) < 0.055 && ax < 0.25) h += 0.02 * smooth(0.055, 0.03, abs(y + 0.005)) + 0.006 * sin(x * 90 + y * 60); { const v = (0.02 - y) / 0.26, w = 0.11 + 0.05 * v; if (v > 0 && v < 1 - 0.12 * abs(sin(x * 30)) && ax < w) add(0.262 + 0.013 * fold(x * 20 + 0.3) - 0.03 * (ax / w) ** 4, 0.01, 2); } }
  }
  const bangles = () => { for (const s of [-1, 1]) for (const cy of [0.33, -0.17]) if (abs(y - cy) < 0.016 && abs(x - s * (cy > 0 ? 0.295 : 0.325)) < 0.07 && part === 5 && (s < 0 || cy > 0)) h += 0.012; };
  // 点 (x, y) の形。h<0 なら、像の外
  return { head, src, sit, at(px, py) {
    x = px; y = py; ax = abs(x); h = -1; part = 0; if (sit) seated(); else standing();
    const X = px - head.cx, Y = py - head.cy, c = cos(head.rot), s = sin(head.rot), u = (X * c + Y * s) / head.s, v = (-X * s + Y * c) / head.s; out.head = false;
    if (abs(u) < 1.7 && v > -A - 0.05 && v < 2.7) {
      Wood.prototype.shape.call(tmp, px, py, 0); const z = tmp.zone[0], t = tmp.env[0] - tmp.T[0], q = hypot(u, v / A * 0.98), flame = K === 'myoo' && q > 1.12 && v > -1.2 && z === 1 && hypot(u / 1.12, (v - 0.05) / 1.5) > 0.93;
      if (z && !flame && (v > -A * 0.98)) { const kz = head.s / 0.5, dome = sqrt(max(0, 1 - min(1, q * 0.94) ** 2)), up = max(0, v - A * 0.8); const b = 0.205 - (sit ? 0 : 0.035) + head.s * 0.46 * dome - 0.06 * head.s * up - 0.03 + (0.105 - t) * kz * 1.25; const ear = z === 1 && abs(u) > 0.84 && v < 0.6 ? -0.02 : 0; if (b + ear > h) { h = b + ear; part = z === 2 ? 9 : 10; out.head = true; } }
    }
    out.h = h < 0 ? -1 : clamp(h, 0.004, 0.345); out.part = part; return out;
  } };
}
