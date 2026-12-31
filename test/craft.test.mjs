// 鉈彫り・割矧ぎ・寄木・玉眼の決まりごと： node test/craft.test.mjs
import assert from 'node:assert';
import { Wood, Rough, Blank, block, join, helper, tiltOf, glassy, eyes, opened } from '../js/wood.js';
import { C } from '../js/config.js';
// 寄木：上手な人は、弟子よりよく彫れる。弟子に 2 つ渡しても、完成に届く木がある
const tally = { 上手: {}, 弟子2: {}, 弟子4: {} }, avg = {}; let bs;
for (let seed = 11; seed < 17; seed++) for (const [name, k] of [['上手', 0], ['弟子2', 2], ['弟子4', 4]]) {
  bs = [0, 1, 2, 3].map(i => helper(block(seed, i), i < k ? C.helperEar : 0.006)); const w = join(seed, bs), v = w.verdict(); tally[name][v] = (tally[name][v] || 0) + 1; avg[name] = (avg[name] || 0) + w.revealed / 6;
  for (const b of bs) assert(b.damage < C.failDamage, '1 つの材で終わりにならない');
}
console.log(tally, avg); assert(avg.上手 > avg.弟子2 && avg.弟子2 > avg.弟子4); assert(tally.上手.found >= 5 && tally.弟子2.found >= 3 && !tally.弟子2.none); bs = [0, 1, 2, 3].map(i => block(55, i));
const h = opened(join(55, bs)); assert.equal(h.damage, 0); for (const [x, y] of eyes(h)) assert(h.zone[h.idx(x, y)] === 2, '目は、くり抜いた中にある');
// 鉈彫り：面より深くは入らない。跡が残り、重ねると消える
const n = new Rough(5), f = n.face, bump = () => { let s = 0; for (let y = f.cy - 0.3; y < f.cy + 0.3; y += 0.006) { const r = y => { const i = n.idx(f.cx + 0.15, y); return n.H[i] - n.T[i]; }; s += Math.abs(r(y) - 2 * r(y + 0.03) + r(y + 0.06)); }; return s; };
const pass = d => { for (let y = f.cy + 0.4; y > f.cy - 0.4; y -= 0.13) { n.begin(f.cx - 0.3, y, d); for (let x = f.cx - 0.3; x < f.cx + 0.3; x += 0.02) assert.notEqual(n.move(x, y), 'stall'); n.end(); } };
const b0 = bump(); pass(0.04); const b1 = bump(); for (let k = 0; k < 6; k++) pass(0.07); const b2 = bump(); console.log('のみ跡', b0.toFixed(2), b1.toFixed(2), b2.toFixed(2)); assert(b1 > b0 * 1.15); assert(b2 < b1); assert.equal(n.damage, 0); assert(n.H.every((v, i) => v >= n.T[i] - 1e-6));
// 無心：底は抜けない
const k = new Blank(3); for (let q = 0; q < 6; q++) { k.begin(0, 0.9, 0.4); for (let y = 0.9; y > -0.9; y -= 0.02) k.move(0, y); k.end(); } assert(k.H.reduce((a, b) => Math.min(a, b)) >= -0.6601); assert.equal(k.damage, 0);
for (let i = 0; i < 500; i++) assert(Math.abs(tiltOf(i)) * 57.3 > C.splitAim && Math.abs(tiltOf(i)) < 0.3);
assert(glassy(new Wood(1, 'myoo')) && !glassy(new Wood(1, 'nyorai')));
console.log('ok');
