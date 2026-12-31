// 大日如来。胸の前で、左の人差し指を右手で包む。若々しい体と、高く結った髪
import { onto, lazy, abs, min, max, smooth, U, I, G, hypot, limb, hand, head, face, combed, bun, crown, crease, pleat, seat, made, flip, el, far, bust, ring, beads, scarf, rosette, cone, column } from './kit.mjs';
import { lap, kneeFold, sole, TOP } from './nyorai.mjs';
const hair = (x, y, z) => { let d = combed(x, y, z, 0.68, 19); d = U(d, bun(x, y, z, 1.72, 0.52, 0.44), 0.05); d = min(d, crown(x, y, z, { y: 0.90, h: 0.50 })); return d; };
const H = { c: [0, 0.625, 0.045], s: 0.158, pitch: 0.05, R: 2.7 }, skull = head(H, face({ full: 0.8 }), hair);
const T = bust({ y: 0.31, w: 1.10, waist: 1.12, deep: 1.10, head: [0, 0.03] }), L = lap((x, y, z) => kneeFold(x, y, z, crease, 0.012, 13));
const A = [[-0.272, 0.30, -0.012, 0.066], [-0.355, 0.10, 0.015, 0.056], [-0.360, -0.075, 0.085, 0.048]], B = [[-0.360, -0.075, 0.085, 0.049], [-0.225, 0.00, 0.225, 0.047], [-0.100, 0.075, 0.285, 0.031]], Bl = [[0.360, -0.075, 0.085, 0.049], [0.225, -0.04, 0.225, 0.047], [0.085, 0.000, 0.285, 0.031]];
const fist = { curl: [0.98, 1, 1, 1], thumb: [0.012, 0.072, 0.046], s: 1.12 };
const arms = [limb(A), limb(B), limb(flip(A)), limb(Bl), hand({ at: [0.085, 0.000, 0.285], f: [-0.62, 0.62, 0.35], n: [-0.55, -0.2, -0.8], t: 1, ...fist }), hand({ at: [-0.100, 0.075, 0.285], f: [0.72, 0.52, 0.35], n: [0.45, -0.35, -0.8], t: -1, ...fist, curl: [0.92, 1, 1, 1] }), limb([[0.015, 0.060, 0.315, 0.017], [-0.005, 0.145, 0.318, 0.014], [-0.008, 0.190, 0.316, 0.012]])];
const rings = [ring(A[0], A[1], 0.55, 0.066), ring([0.272, 0.30, -0.012], [0.355, 0.10, 0.015], 0.55, 0.066), ring(B[1], B[2], 0.72, 0.040, 0.009), ring(Bl[1], Bl[2], 0.72, 0.040, 0.009)];
const NK = d => [[-0.165, 0.335, 0], [-0.125, 0.245 - d, 0], [0, 0.195 - d, 0], [0.125, 0.245 - d, 0], [0.165, 0.335, 0]], jewel = [lazy(onto(NK(0).map(p => [...p, 0.011]), T, 0.004)), beads(onto(NK(0.028), T), 0.009, 2), rosette(0, 0.185, onto([[0, 0.185, 0]], T)[0][2] + 0.004, 0.030)];
// 左肩から右わきへかかる布（条帛）
const sash = far((x, y, z) => { const t = T(x, y, z), g = (x * 0.86 - (y - 0.08) * 0.62) + 0.35 * x * x, w = abs(g - 0.02) - 0.052; return max(t - 0.014 - 0.006 * crease(g * 42 + 0.5), w) * 0.85; }, -0.26, 0.30, -0.25, 0.42, -0.2, 0.22);
const waist = (x, y, z) => { const t = T(x, y, z); return max(t - 0.022 - 0.008 * pleat(x * 16 + y * 6), y + 0.235 - 0.4 * x * x, -0.46 - y); };
const F = sole(0.13, -0.248, 0.330, 1), base = seat(0.60, TOP);
export const { map, SKULL, FACE, BOX } = made((x, y, z) => { let d = y > 0.25 ? skull(x, y, z) : 9; if (y < 0.6) { d = U(d, T(x, y, z), 0.012); d = min(d, sash(x, y, z)); for (const j of jewel) d = min(d, j(x, y, z)); } if (y < 0.5) { for (const a of arms) d = U(d, a(x, y, z), 0.008); for (const a of rings) d = min(d, a(x, y, z)); } if (y < -0.05) { d = min(d, waist(x, y, z)); d = U(d, L(x, y, z), 0.014); d = U(d, F(x, y, z), 0.008); } if (y < TOP + 0.1) d = min(d, base(x, y, z)); return d; }, H, [skull]);
