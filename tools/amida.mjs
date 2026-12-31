// 阿弥陀如来。ひざの上で両手を重ね、人差し指を立てて輪を作る。浅く流れる、静かな衣
import { abs, min, max, smooth, U, G, hypot, limb, hand, head, face, curls, crease, seat, made, flip, el, far } from './kit.mjs';
import { lap, kneeFold, robe, TOP } from './nyorai.mjs';
const H = { c: [0, 0.690, 0.045], s: 0.176, pitch: 0.16 }, skull = head(H, face({ full: 1.0 }), curls);
const R = robe({ open: [-0.085, 0.330, 0.185, 0.330], fold: (q, x, y, z) => 0.0085 * crease(q * 5.2 + 0.2 * x) * smooth(1.05, 1.25, q) * smooth(-0.46, -0.36, y) });
const L = lap((x, y, z) => kneeFold(x, y, z, crease, 0.0095, 15));
const sleeve = (P, n) => { const l = limb(P); return (x, y, z) => { const d = l(x, y, z); return d > 0.05 ? d - 0.008 : d - 0.008 * crease((y * 0.9 + abs(x) * 0.7 - z * 0.5) * n); }; };
const up = [[-0.275, 0.29, -0.01, 0.082], [-0.365, 0.05, 0.03, 0.078], [-0.375, -0.140, 0.120, 0.074]], fo = [[-0.375, -0.140, 0.120, 0.076], [-0.300, -0.190, 0.245, 0.066], [-0.205, -0.205, 0.295, 0.052]];
const P = { f: [1, -0.02, 0.18], n: [0, 1, 0.05], s: 1.22, curl: [0.92, 0.10, 0.12, 0.14], thumb: [0.040, 0.105, 0.062] };
const arms = [sleeve(up, 14), sleeve(fo, 14), limb([[-0.23, -0.20, 0.285, 0.036], [-0.125, -0.212, 0.312, 0.030]]), hand({ at: [-0.125, -0.212, 0.312], t: -1, ...P }), sleeve(flip(up), 14), sleeve(flip(fo), 14), limb([[0.23, -0.20, 0.285, 0.036], [0.125, -0.226, 0.312, 0.030]]), hand({ at: [0.125, -0.226, 0.318], ...P, t: 1, f: [-1, -0.02, 0.18] })];
// 右肩に軽くかかる布
const base = seat(0.60, TOP);
export const { map, SKULL, FACE, BOX } = made((x, y, z) => { let d = y > 0.3 ? skull(x, y, z) : 9; if (y < 0.65) d = U(d, R(x, y, z), 0.012); if (y < 0.4) for (const a of arms) d = U(d, a(x, y, z), 0.008); if (y < -0.05) d = U(d, L(x, y, z), 0.014); if (y < TOP + 0.1) d = min(d, base(x, y, z)); return d; }, H, [skull]);
