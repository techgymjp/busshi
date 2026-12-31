// 釈迦如来。右手を上げて恐れを除き、左手はひざの上で開く。翻波の衣
import { abs, min, max, smooth, U, G, hypot, limb, lazy, hand, head, face, curls, wave, crease, seat, made, flip, el, far } from './kit.mjs';
import { lap, kneeFold, sole, robe, TOP } from './nyorai.mjs';
const H = { c: [0, 0.690, 0.040], s: 0.172, pitch: 0.10 }, skull = head(H, face({ full: 0.7 }), curls), W = t => wave(t);
const R = robe({ open: [-0.045, 0.350, 0.150, 0.270], fold: (q, x, y, z) => 0.0145 * W(q * 5.6 + (x > 0 ? 0.25 : 0)) * smooth(1.05, 1.25, q) * smooth(-0.46, -0.36, y) });
const L = lap((x, y, z) => kneeFold(x, y, z, W, 0.0145, 21));
const sleeve = (P, n) => { const l = limb(P); return (x, y, z) => { const d = l(x, y, z); return d > 0.05 ? d - 0.012 : d - 0.012 * W((y * 0.9 + abs(x) * 0.5 - z * 0.4) * n); }; };
const arms = [sleeve([[-0.275, 0.29, -0.01, 0.082], [-0.345, 0.07, 0.03, 0.074], [-0.350, -0.115, 0.115, 0.066]], 15), sleeve([[-0.350, -0.115, 0.115, 0.068], [-0.335, 0.02, 0.235, 0.060], [-0.320, 0.09, 0.285, 0.052]], 15), limb([[-0.330, 0.05, 0.25, 0.040], [-0.314, 0.165, 0.315, 0.030]]), hand({ at: [-0.313, 0.170, 0.316], f: [0.02, 1, 0.12], n: [0.05, -0.1, 1], t: 1, s: 1.32, curl: [0.06, 0.16, 0.14, 0.05], thumb: [0.055, 0.080, 0.022] }),
  sleeve([[0.275, 0.29, -0.01, 0.084], [0.345, 0.07, 0.02, 0.078], [0.350, -0.13, 0.105, 0.072]], 15), sleeve([[0.350, -0.13, 0.105, 0.074], [0.345, -0.165, 0.24, 0.062], [0.335, -0.170, 0.30, 0.050]], 15), limb([[0.345, -0.165, 0.24, 0.040], [0.330, -0.175, 0.345, 0.031]]), hand({ at: [0.330, -0.176, 0.345], f: [-0.10, -0.12, 1], n: [0, 1, 0.12], t: 1, s: 1.32, curl: [0.12, 0.22, 0.26, 0.20], thumb: [0.060, 0.080, 0.030] })];
// 左の袖から、ひざへ垂れる布
const hang = far((x, y, z) => { const c = 0.355 + 0.03 * smooth(-0.1, -0.4, y), u = (z - 0.13) / 0.13; let d = max(abs(x - c) - 0.030 - 0.012 * W(z * 26 + y * 2), abs(z - 0.13) - 0.12, y + 0.10, -0.44 - y + 0.02 * Math.cos(z * 60)); return d * 0.7 - 0.006 + 0 * u; }, 0.28, 0.46, -0.46, -0.08, 0, 0.27);
const base = seat(0.60, TOP);
export const { map, SKULL, FACE, BOX } = made((x, y, z) => { let d = y > 0.3 ? skull(x, y, z) : 9; if (y < 0.65) d = U(d, R(x, y, z), 0.012); if (y < 0.55) for (const a of arms) d = U(d, a(x, y, z), 0.010); if (y < -0.05) { d = U(d, L(x, y, z), 0.014); d = U(d, hang(x, y, z), 0.01); d = U(d, F(x, y, z), 0.006); } if (y < TOP + 0.1) d = min(d, base(x, y, z)); return d; }, H, [skull]);
var F = sole(0.14, -0.245, 0.315, 1);
