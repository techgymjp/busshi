// 進行・操作・結果とシェア
import { C } from './config.js';
import { Statue, Face, Back, carved } from './statue.js';
import { plain, SOLIDS, Solid, Hollow, solid, eyesOf, splitAt, load as loadSolid, got } from './solid.js';
import { Wood, Blank, kindOf, tiltOf, glassy, eyes, SX, SY, BACK, NX, NY } from './wood.js';
import { View, mul, LIGHT } from './gl.js';
import * as snd from './audio.js';
import * as room from './room.js';
import * as shelf from './shelf.js';
import { native, app } from './app.js';
import { lang, setLang, fold, tr, picker, store } from './i18n.js';

const $ = id => document.getElementById(id), stage = $('stage'), qs = new URLSearchParams(location.search);
const NAME = () => `${tr('title')} ― ${tr('sub')}`;
const SHARE_URL = 'https://techgymjp.github.io/busshi/';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const touch = matchMedia('(pointer: coarse)').matches, low = qs.get('q') ? qs.get('q') === 'low' : touch, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let view, wood, mode = 'title', floorY = 0, dpr = 1, seed = +qs.get('seed') || (Math.random() * 1e9 | 0), result = '';
let frames = 0, raf = 0, last = 0, busy = 0, clock = 0, sway = 0, lit = 1; // busy: あと何秒描き続けるか
const P = { id: null, kind: '', x: 0, y: 0, sx: 0, sy: 0, t: 0, depth: 0, target: null, chip: null, lastTick: 0 };

// ---------------- 画面 ----------------
const titleEnd = () => document.querySelector('h1').getBoundingClientRect().bottom; // 題名の行数は言語で変わる
const bar = () => (stage.classList.contains('ad') ? parseFloat(getComputedStyle(stage).getPropertyValue('--ad')) || 0 : 0); // 下のバナー広告の高さ（アプリだけ）
const put = (id, s) => { $(id).textContent = fold(s); }; // 長めの文。言葉の途中で改行しない
function layout() {
  const w = innerWidth, h = innerHeight, side = h < 560, col = side && w > h * 1.4; stage.classList.toggle('side', col); if (col) stage.style.setProperty('--col', `${Math.round(w / 2 - SX / 2 * (h - 50) / (SY * 1.05) - 16)}px`); /* 横向きの時は、文を像の横の空いた所に置く。--col: 木の手前までの幅 */
  $('about').style.top = mode === 'end' || mode === 'look' ? `${$('say').getBoundingClientRect().bottom + (col ? 0 : 4)}px` : '';
  view.pad = side ? { top: 20, bottom: 30 } : mode === 'title' ? { top: titleEnd() + 14, bottom: 202 + (native ? 34 : 0) + bar() } : mode === 'end' || mode === 'look' ? { top: Math.max(84, $('about').getBoundingClientRect().bottom + 14), bottom: 206 + bar() } : { top: 74, bottom: 128 };
  view.hi = Math.max(dpr, Math.min(devicePixelRatio || 1, dpr < 1.2 && touch ? 1.4 : 2.5)); view.resize(w, h, dpr); // hi: 止まっている時の細かさ
}
function repaint() { // 工房の絵は、木の置き場所に合わせて描く（結果画面で木が動いても描き直す）
  layout(); const y = view.yaw, p = view.pitch, zm = view.zoom; view.zoom = null; view.camera(); view.yaw = view.pitch = 0; view.model(); floorY = view.screen([0, -SY / 2, BACK / 2])[1]; view.yaw = y; view.pitch = p;
  room.draw($('room'), view, innerHeight < 560 ? 20 : mode === 'title' ? titleEnd() + 12 : view.pad.top); if (zm) { view.zoom = zm; view.camera(); } wake(0.1);
}
function setMode(m) { mode = m; app?.screen(m); stage.dataset.mode = m; $('end').hidden = m !== 'end' && m !== 'none' && m !== 'look'; for (const p of PAGES) $(p).hidden = m !== p; $('strike').hidden = $('wedge').hidden = m !== 'split'; stage.classList.toggle('bare', wood?.limit > 90); $('links').hidden = true; if (!away(m)) repaint(); }
const PAGES = ['shelf', 'craft', 'pick', 'guide'], away = m => m === 'none' || PAGES.includes(m); // 木を描かない画面
// 動きがある間だけ描く。止まっている間は電池を使わない
function wake(sec = 0.3) { busy = Math.max(busy, sec); clearTimeout(still); if (wood && !raf && !inFrame && !document.hidden && !app?.paused) { last = 0; raf = requestAnimationFrame(frame); } }
let still = 0; const refine = () => { if (!wood || raf || away(mode) || document.hidden || P.id !== null) return; view.fine(true, view.hi); view.render(); }; // 手が止まったら、最高画質で 1 枚だけ描き直す
let slow = 0, inFrame = false;
function frame(now) {
  raf = 0; if (away(mode) || document.hidden || app?.paused) return;
  const idle = (mode === 'title' || mode === 'end') && P.id === null && !view.chips.length;
  if (idle && low && last && now - last < 30) { raf = requestAnimationFrame(frame); return; } // 眺めるだけの時は 30 コマ
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016, raw = last ? now - last : 16; last = now; clock += dt; busy -= dt;
  if (!qs.get('q') && !idle) { slow = raw > 26 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 14 && dpr > 0.8) { slow = 0; dpr = Math.max(0.75, dpr * 0.8); view.q = 0; layout(); } } // 重い端末では解像度を下げる
  view.fine(false); inFrame = true; try { tick(dt); } catch (e) { console.error(e); view.chips = view.chips.filter(c => !c.world); busy = Math.max(busy, 0.3); } inFrame = false; if (away(mode)) return; view.render(); frames++; // どこかで間違いが起きても、描くのを止めない
  // 1 コマの中から次のコマを二重に予約しない
  if (busy > 0 && !raf) raf = requestAnimationFrame(frame); else if (!raf) still = setTimeout(refine, 150);
}

// ---------------- 毎コマの動き ----------------
function tick(dt) {
  if (spin) { // 木を裏返す。真横を向いた時に、表と裏を入れかえる
    spin.t = Math.min(1, spin.t + dt / 1.5); const e = spin.t * spin.t * (3 - 2 * spin.t); if (e >= 0.5 && spin.wood) { wood = spin.wood; view.setWood(wood); view.chips = []; view.eye = spin.eye || null; spin.wood = null; }
    view.yaw = (e < 0.5 ? e : e - 1) * Math.PI; view.pitch = 0; wake(); if (spin.t >= 1) { const f = spin.done; spin = null; view.yaw = 0; f(); } return;
  }
  if (halve) { halve.t += dt; const t = halve.t; view.cut.gap = 0.05 + 0.75 * (1 - Math.exp(-Math.max(0, t - 0.12) * 2.6)); wake(); if (t > 1.7) { const f = halve.done; halve = null; view.cut = null; f(); return; } }
  if (pan) { pan.t = Math.min(1, pan.t + dt / 0.9); const e = pan.t * pan.t * (3 - 2 * pan.t), k = Math.exp(Math.log(pan.a.k) * (1 - e) + Math.log(pan.b.k) * e), n = (k - 1) / (Math.max(pan.a.k, pan.b.k) - 1); view.zoom = { k, y: (pan.a.k > pan.b.k ? pan.a.y : pan.b.y) * n }; view.camera(); wake(); if (pan.t >= 1) { const f = pan.done; if (pan.b.k === 1) view.zoom = null; pan = null; view.camera(); f(); } return; }
  if (P.kind === 'tap') { P.next -= dt; P.peck = Math.max(0, P.peck - dt * 9); if (P.next <= 0) knock(); const p = P.target; if (p) { const d = wood.solid ? facingMe() : [0, 0, 1], q = 0.055 * (1 - P.peck); setTool(p[0] + d[0] * q, p[1] + d[1] * q, p[2] + d[2] * q, [0, 1]); } wake(); }
  if (P.kind === 'hold') {
    P.depth = Math.min(wood.sinkMax, P.depth + C.sinkSpeed * dt); const p = P.target;
    setTool(p[0], p[1], p[2] - P.depth, P.dir); gauge(true); wake();
    if (!P.bit && P.depth > C.biteMin) { P.bit = true; snd.play('bite', 0.6); buzz(8); }
  }
  if (P.kind === 'carve') carve(dt);
  const f = wood.flake(dt);
  if (f) { wake(); for (const i of f) if (view.dust.length < (low ? 40 : 80)) { const q = toWorld(wood.posOf(i)); view.dust.push({ p: [...q, Math.random()], v: [Math.random() * 0.5 - 0.25, Math.random() * 0.3, 0.3 + Math.random() * 0.5], t: 0 }); } if (f.length && clock - P.peel > 0.35) { P.peel = clock; snd.play('peel', 0.7, 0.9 + Math.random() * 0.25); } }
  for (const d of view.dust) { d.t += dt; d.v[1] -= 3.2 * dt; for (let i = 0; i < 3; i++) d.p[i] += d.v[i] * dt; }
  if (view.dust.length) { view.dust = view.dust.filter(d => d.t < 1.1 && d.p[1] > -1.35); wake(); }
  view.chips = view.chips.filter(c => {
    if (!c.world) return true; wake(); c.v[1] -= 4.6 * dt; c.v[0] *= 1 - dt * 0.8; c.a += c.w * dt;
    for (let i = 0; i < 3; i++) c.pos[i] += c.v[i] * dt;
    const s = Math.sin(c.a), k = Math.cos(c.a), R = new Float32Array([k, s, 0, 0, -s, k, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); c.m = mul(R, c.base); c.m[12] = c.pos[0]; c.m[13] = c.pos[1]; c.m[14] = c.pos[2];
    if (c.pos[1] > -1.27) return true;
    room.addChip(view, c); snd.drop(c.deep); return false;
  });
  if (view.rip[3] > 0) { view.rip[3] = Math.max(0, view.rip[3] - dt * 1.15); wake(); }
  if (mode === 'title' && loaded && !calm && turn < 14) { turn += dt; view.yaw = 0.3 + 0.2 * Math.sin(turn * 0.45) * Math.min(1, (14 - turn) / 3); view.pitch = 0.03; wake(); }
  if (mode === 'end') {
    if (P.id === null && !calm && sway < 14) { sway += dt; const t = wood.free ? 6.2832 * (sway / 14) ** 2 * (3 - 2 * sway / 14) : 0.62 * Math.sin(sway * 0.5) * Math.min(1, (14 - sway) / 4) + 0.16 * Math.max(0, 1 - (14 - sway) / 4); view.yaw += (t - view.yaw) * Math.min(1, dt * 2.4); view.pitch *= 1 - Math.min(1, dt * 2); wake(); }
    const g = result === 'found' ? 1.22 : 1; if (Math.abs(g - lit) > 0.002) { lit = calm ? g : lit + (g - lit) * Math.min(1, dt * 0.9); wake(); }
  } else lit = 1; view.sun = lit;
  if (finishAt && clock > finishAt && !wood.flaking.length) { finishAt = 0; finish(true); } else if (finishAt) wake();
}
const toWorld = p => { const M = view.M; return [0, 1, 2].map(i => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]); };
const facingMe = () => { view.model(); return [2, 6, 10].map(i => view.M[i]); }; // 像から見た、こちらの向き
const buzz = n => { try { navigator.vibrate?.(n); } catch { /* 振動しない端末 */ } };
function setTool(x, y, z, d) { // 刃先が (x,y,z)。柄は進む向きの反対へ倒す
  const c = 0.52, s = 0.854, X = [d[1], -d[0], 0], q = wood.blade / C.bladeHalf, Y = [-d[0] * c, -d[1] * c, s], Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]], k = 0.8;
  view.tool = new Float32Array([X[0] * q, X[1] * q, 0, 0, Y[0] * k, Y[1] * k, Y[2] * k, 0, ...Z, 0, x, y, z, 1]);
  if (wood.solid) { const M = view.M, t = view.tool; if (view.zoom) for (let i = 0; i < 11; i++) t[i] /= view.zoom.k; /* 顔に寄っても、のみが顔を隠さない大きさに */ for (const c of [0, 4, 8]) { const v = [t[c], t[c + 1], t[c + 2]]; for (let i = 0; i < 3; i++) t[c + i] = M[i * 4] * v[0] + M[i * 4 + 1] * v[1] + M[i * 4 + 2] * v[2]; } } // どこを彫る時も、刃は手前から当てる
}
function gauge(on) { // 刃がどこまで入ったか。指で隠れない所に出す
  const e = $('depth'); e.style.opacity = on ? 1 : 0; if (!on) return;
  e.style.transform = `translate(${clamp(P.x + 46, 8, innerWidth - 18)}px, ${Math.max(70, P.y - 120)}px)`; e.firstElementChild.style.transform = `scaleY(${P.depth / wood.sinkMax})`;
}

// ---------------- 彫る ----------------
function startCut() {
  P.kind = 'carve'; const p = P.target; wood.begin(p[0], p[1], P.depth); marks();
  P.chip = { L: 0, R: 0.05, W: wood.blade * 0.92, th: 0.004, seed: Math.random() * 9, m: new Float32Array(16) }; view.chips.push(P.chip); P.goal = p; P.v = 0;
}
function carve(dt) {
  const c = wood.cut; if (!c) return; wake();
  const dx = P.goal[0] - c.x, dy = P.goal[1] - c.y, d = Math.hypot(dx, dy), go = Math.min(d, C.bladeSpeed * (1 - 0.45 * P.depth / C.sinkMax) * dt), l0 = c.len;
  const r = d > 0.012 ? wood.move(c.x + dx / d * go, c.y + dy / d * go) : null;
  P.v += ((c.len - l0) / dt - P.v) * 0.35; snd.carve(P.v, P.depth);
  if (c.dir) {
    const [ux, uy] = c.dir, k = P.chip, thick = c.area ? c.volume / c.area : 0; P.dir = c.dir; setTool(c.x, c.y, c.z, c.dir);
    // 木くずの長さと厚みは、実際に削れた量から決まる
    k.L = c.area * (1.7 / (NX - 1)) * (SY / (NY - 1)) / (2 * wood.blade) * 0.95; k.deep = thick; k.R = 0.052 + thick * 0.3; k.th = 0.0016 + thick * 0.085;
    k.m = new Float32Array([ux, uy, 0, 0, 0, 0, 1, 0, uy, -ux, 0, 0, c.x - ux * thick * 0.35, c.y - uy * thick * 0.35, c.z + thick, 1]);
  }
  if (wood.damage > wood.fail) { endCut(); showNone(); return; } // 傷んだ顔は見せない
  if (r === 'stall') { snd.play('crack', 0.9); buzz(18); endCut(); } else if (r === 'out' || (P.up && d <= 0.014)) endCut();
}
let finishAt = 0;
function endCut() {
  const c = wood.end(); snd.hush(); gauge(false); view.tool = null; P.kind = P.id === null ? '' : 'done'; if (!c) return;
  const k = P.chip; P.chip = null;
  if (k.L > 0.02) { view.model(); k.base = mul(view.M, k.m); k.pos = [k.base[12], k.base[13], k.base[14] + 0.03]; k.base[12] = k.base[13] = k.base[14] = 0; k.world = true; k.a = 0; k.w = (Math.random() - 0.5) * 5; k.v = [(c.dir?.[0] || 0) * 0.35 + (Math.random() - 0.5) * 0.4, 0.55, 0.95]; } else view.chips = view.chips.filter(x => x !== k);
  if (hintStep === 2) { hintStep = 0; store.set('hint', 1); hint(); }
  $('stop').disabled = false; keepDaily(); hint(); if (wood.strokes >= wood.limit) { finishAt = clock + 1.5; $('stop').disabled = true; } hushed(); wake(1);
}

// ---------------- 進行 ----------------
let hintStep = 0, course = 'free', front = null, spin = null, halve = null, job = null, pan = null, aim = 0, tilt = 0, tries = 0, day = '', kept = null; // course: free（彫る。全身の像）/ daily（今日の十刀）/ 工房の造り方（ichi nata wari yose mushin）。job: 工房で途中までの仕事。front: 裏を彫っている間の、表の木
const scene = () => (mode === 'play' ? course === 'daily' ? 'ten' : wood.part || wood instanceof Face ? 'face' : wood.free && !wood.stage ? 'cut' : 'body' : mode === 'split' ? 'cut' : mode === 'eyes' ? 'face' : (mode === 'end' && result === 'found') || mode === 'look' ? 'end' : 'title'); // 曲の場面
const hushed = () => snd.scene(scene()) || snd.mood(result === 'none' || course === 'mushin' && mode === 'play' ? 0 : mode === 'play' ? clamp((wood.limit - wood.strokes - 1) / C.musicQuiet, 0, 1) : 1);
const isBack = w => w instanceof Back || !!w?.inner; // 裏から中をくり抜いている
function hint() { put('hint', mode === 'eyes' ? tr('eyeHint') : mode === 'split' ? tr(tries ? 'slip' : 'wedge') : wood?.free ? (wood.stage && wood.strokes - (wood.hintAt || 0) > 24 ? '' : wood.part || wood instanceof Face ? tr('hs3') : isBack(wood) ? tr('hollow') : !wood.stage ? tr('hs1') : wood.scoop ? tr('d_nata') : tr('hs2')) : !wood?.strokes && course === 'mushin' ? tr('d_mushin') : hintStep ? tr('h' + hintStep) : ''); }
function marks() { const n = wood.strokes; $('marks').replaceChildren(...Array.from({ length: wood.limit > 90 ? 0 : wood.limit }, (_, i) => { const e = document.createElement('i'); if (i >= wood.limit - n) e.className = 'used'; return e; })); $('marks').setAttribute('aria-label', `${wood.limit - n} / ${wood.limit}`); }
// 何の像かは、出てきた後に言う。はじめの 1 体だけは、いちばん飾りのない如来の木を選ぶ
function about(k, m) { k = k && plain(k); $('say').textContent = k ? tr('k_' + k) + (m ? ` · ${tr(m)}` : '') : result === 'still' ? tr('still') : ''; put('about', k ? tr('t_' + (m || k)) : ''); }
function begin(w) { wood = w; view.zoom = null; stopWord(); view.setWood(w); $('stop').disabled = !w.strokes; stage.classList.remove('light'); view.yaw = view.pitch = 0; hintStep = store.get('hint') ? 0 : 1; marks(); setMode('play'); hint(); hushed(); wake(0.5); }
function reset() { finishAt = 0; result = ''; again = 0; looking = front = spin = halve = pan = null; day = ''; view.zoom = null; view.eye = view.cut = null; view.light = null; about(); P.id = null; P.kind = ''; view.chips = []; view.dust = []; view.tool = null; snd.hush(); gauge(false); }
function buttons(o) { for (const id of ['more', 'flip', 'split', 'gaze', 'next', 'down', 'toShelf2', 'top']) $(id).hidden = !o.includes(id); }
function finish(all) {
  if (P.kind === 'carve' || P.kind === 'hold' || P.kind === 'tap' || spin || pan) return;
  if (course === 'mushin') return via(goTitle);
  if (wood.free) return nextStage();
  result = wood.verdict(); if (result === 'none' && !all) result = 'still'; // 自分でやめた時は、つづけられる
  if (result === 'none') return showNone();
  const more = result === 'still' && wood.strokes < wood.limit, first = course !== 'daily' || !dailyState().r;
  if (course === 'daily' && !more) keepDaily(result);
  showEnd(more ? 'more' : 'next', result === 'found' ? wood.kind : ''); if (course === 'daily' && !more && (!first || result !== 'found')) put('about', tr('tomorrow'));
  setMode('end'); hushed(); if (result === 'found' && first) shelf.add(wood, thumb());
}
const thumb = () => picture(240, 320).toDataURL('image/jpeg', 0.82);
function showEnd(main, kind, m, n = 0) { sway = 0; photo = null; about(kind, m); again = wood.free && kept ? shelf.get(kept)?.r || 0 : 0; $('count').textContent = again ? tr('redone', { n: again }) : wood.free ? '' : (day ? `${day}  ` : '') + tr('n', { n: wood.strokes + n }); buttons([].concat(main, 'toShelf2', 'top')); stage.classList.toggle('light', result === 'found'); }
function turnTo(w, done, eye, t = 0) { if (calm) { wood = w; view.setWood(w); view.yaw = 0; view.eye = eye || null; return done(); } spin = { t, wood: w, done, eye }; setMode('spin'); wake(); }
// 像は見せず、文字だけにする
function showNone() {
  const d = day; if (course === 'daily') keepDaily('none'); reset(); result = 'none'; day = d;
  setMode('none'); $('say').textContent = tr('none'); put('about', d ? tr('tomorrow') : ''); buttons(['next', 'toShelf2', 'top']); $('next').focus({ preventScroll: true }); hushed(); snd.play('close', 0.5);
}
// ---------------- 工房 ----------------
const ways = ['ichi', 'nata', 'wari', 'yose', 'mushin'];
function goCraft() {
  reset(); $('crafts').replaceChildren(...ways.map(k => { const b = document.createElement('button'), t = document.createElement('b'), d = document.createElement('span'); b.className = 'craft'; b.dataset.way = k; t.textContent = tr(k); d.textContent = tr('d_' + k); b.append(t, d); b.onclick = () => { snd.wake(); if (k === 'yose' && !loadJob(k)) craft(k); else via(() => craft(k)); }; return b; }));
  setMode('craft'); hushed();
}
// 途中でやめても続きから。木の種と手順だけを残す。st 0:シルエット 1:小造り 2:顔 3:裏
const loadJob = k => { try { const j = JSON.parse(store.get('w_' + k)); return j?.l ? j : null; } catch { return null; } };
function keepJob() { if (!job || job.way !== course || !wood.free) return; if (job.st === 3) job.b = (wood.solid ? shelf.pack3 : shelf.pack)(wood.log); else if (job.d) job.l[job.st] = (job.st ? shelf.pack3 : shelf.pack)(wood.log); else job.l[job.st] = shelf.pack(wood.stage || !job.st ? wood.log.slice(job.st === 1 ? wood.cutAt : 0, job.st === 0 && wood.cutAt ? wood.cutAt : undefined) : []); job.k = kept; store.set('w_' + course, JSON.stringify(job)); }
function dropJob() { if (job) store.set('w_' + job.way, ''); job = null; }
let whole = null; // 彫っている像の全身
const stopWord = () => { $('stop').textContent = tr(wood instanceof Statue && wood.stage && !wood.scoop && !wood.part && !wood.inner ? 's3' : 'stop'); $('stop').style.visibility = wood?.free && !wood.stage ? 'hidden' : ''; };
// 「彫る」の像を選ぶ。まだ棚にない像から順に出し、ひと通り彫ったら、前と違う像を出す
const pickSolid = () => { const a = Object.keys(SOLIDS), n = shelf.all().filter(e => SOLIDS[e.k]), left = a.filter(k => !n.some(e => e.k === k)), l = left.length ? left : a.filter(k => k !== n.at(-1)?.k); return SOLIDS[qs.get('kind')] ? qs.get('kind') : qs.has('seed') ? '' : l[Math.random() * l.length | 0]; };
// 工房の像。造り方ごとに決めた中から、まだその造り方で彫っていない像を先に出す
const pickCraft = k => { const a = C.crafts[k], n = shelf.all().filter(e => shelf.how(e) === k && a.includes(e.k)).map(e => e.k), left = a.filter(q => !n.includes(q)), l = left.length ? left : a.length > 1 ? a.filter(q => q !== n.at(-1)) : a; return a.includes(qs.get('kind')) ? qs.get('kind') : l[Math.random() * l.length | 0]; };
let ahead = ''; const readAhead = () => { let j = loadJob('free'); ahead = j ? j.d || '' : ahead || pickSolid(); if (ahead) loadSolid(ahead).catch(() => {}); }; // 次に彫る像の形だけを、先に読む
let asked = 0;
function craft(k, h) {
  reset(); course = k; kept = null; job = null; if (k === 'mushin') return begin(new Blank(seed++));
  job = loadJob(k); if (k === 'yose' && !job && !h) return goPick();
  const free = k === 'free', d = job ? job.d : free ? ahead || pickSolid() : pickCraft(k); if (free) ahead = d || '';
  if (d && !got(d)) { const me = ++asked, m = mode; $('start').disabled = $('next').disabled = $('go').disabled = true; loadSolid(d).catch(() => {}).then(() => { $('start').disabled = $('next').disabled = $('go').disabled = false; if (me !== asked || mode !== m) return; if (got(d)) { if (!free) { job ||= { way: k, d, s: seed++, st: 0, l: [[]], k: null, v: 2, ...(h ? { h } : {}) }; return craftPlain(k); } craft(k); } else if (!job) craftPlain(k, h); }); return; }
  if (d && !job) job = { way: k, d, s: seed++, st: 0, l: [[]], k: null, v: 2, ...(h ? { h } : {}) }; if (free) ahead = '';
  craftPlain(k, h);
}
function craftPlain(k, h) {
  if (!job) { if (!qs.has('seed') && !shelf.all().length) while (kindOf(seed) !== 'nyorai') seed++; job = { way: k, s: seed++, st: 0, l: [[]], k: null, v: 2, ...(h ? { h } : {}) }; }
  resume();
}
const jobKind = () => (job.way === 'yose' ? 'nio' : kindOf(job.s)), jobOpt = () => ({ nata: job.way === 'nata', q: job.h, v: job.v || 1 });
function resume() {
  if (job.d) { kept = job.k; whole = solid(job.d, job.s, shelf.steps(job.l.slice(0, Math.min(3, job.st + 1))), { nata: job.way === 'nata', q: job.h }); if (job.st === 3) { front = whole; return begin(new Hollow(whole).run(shelf.unpack3(job.b || []))); } begin(whole); if (job.st === 2) { view.zoom = near(whole.face); view.camera(); } return; }
  kept = job.k; const l = job.l.map(q => shelf.unpack(q || [])), st = job.st; whole = carved(job.s, jobKind(), st ? l : l.slice(0, 1), jobOpt()); if (st) whole.cutAt = whole.log.length - (l[1] || []).length;
  if (st === 2) { whole = carved(job.s, jobKind(), l.slice(0, 2), jobOpt()); const f = new Face(whole); f.run(l[2]); return begin(f); }
  if (st === 3) { front = whole; const b = new Back(whole); b.run(shelf.unpack(job.b || [])); return begin(b); }
  begin(whole);
}
// トントンと叩く。残りの木が薄いほど、音が高い
function knock() {
  if (wood.solid) return knock3();
  P.next = C.tapEvery; const p = view.pick(P.x, P.y); if (!p || !wood.on(p[0], p[1])) return; const st = wood.stage, k = wood.tap(p[0], p[1]), r = wood.strike(p[0], p[1], P.first); P.first = false; P.target = p; P.peck = 1; if (!r) { snd.tap(0); return; }
  if (!st) { if (r.n) { snd.play('crack', 0.55, 0.7 + Math.random() * 0.2); buzz(10); for (let i = 0; i < Math.min(4, 1 + r.n / 900); i++) chip(p, 0.34, 0.05); for (const i of r.drop) chip(wood.posOf(i), 0.42, 0.06); } snd.play('bite', 0.5, 0.8); }
  else { snd.tap(k); if (r.over > 0.35) snd.play('bite', 0.55, 0.62); else { snd.play('bite', 0.22, 1.2); if (wood.strokes % 2) chip(p, 0.10, 0.012); } view.rip = [p[0], p[1], 0.17 * (0.024 / 0.17) ** k, 0.55]; if (navigator.vibrate) buzz(4); }
  $('stop').disabled = false; if (!st && wood.cleared >= C.hewDone) stand(); else hint();
}
function knock3() { // 立体の像。見えている所なら、どの向きからでも彫れる
  P.next = C.tapEvery; const p = view.pick(P.x, P.y); if (!p) return; const k = wood.tap(p), r = wood.strike(p, P.first); P.first = false; P.target = p; P.peck = 1; if (!r) { snd.tap(0); return; }
  snd.tap(k); if (r.over > 0.35) snd.play('bite', 0.55, 0.62); else { snd.play('bite', 0.22, 1.2); if (wood.strokes % 2) chip(p, wood.part ? 0.05 : 0.10, 0.012); }
  view.rip = [p[0], p[1], 0.17 * (0.024 / 0.17) ** k, 0.55]; view.ripz = p[2]; buzz(4); $('stop').disabled = false; hint();
}
function chip(p, L, th) { if (view.chips.length > 16) return; view.model(); const a = Math.random() * 6.283, ux = Math.sin(a), uy = Math.cos(a), k = { L: L * (0.6 + Math.random() * 0.7), R: 0.05 + th * 0.8, W: Math.min(0.12, 0.03 + th), th, deep: th, seed: Math.random() * 9 }; k.m = new Float32Array([ux, uy, 0, 0, 0, 0, 1, 0, uy, -ux, 0, 0, p[0], p[1], p[2] + 0.02, 1]); k.base = mul(view.M, k.m); k.pos = [k.base[12], k.base[13], k.base[14] + 0.03]; k.base[12] = k.base[13] = k.base[14] = 0; k.world = true; k.a = 0; k.w = (Math.random() - 0.5) * 7; k.v = [(Math.random() - 0.5) * 1.1, 0.35 + Math.random() * 0.5, 0.75]; view.chips.push(k); }
// 墨線の外が落ちた。像の形で立つ
function stand() { P.kind = P.id === null ? '' : 'done'; view.tool = null; snd.play('crack', 0.9, 0.6); buzz(30); wood.hintAt = wood.strokes; keepJob(); wood.cutAt = wood.log.length; job.st = 1; if (job.d) { const h = wood.hintAt; whole = wood = new Solid(wood.mesh, wood.seed, wood); wood.scoop = job.way === 'nata'; wood.hintAt = h; view.setWood(wood); $('stop').disabled = true; } wood.stand(calm); if (job.h) { if (wood.solid) wood.helped(job.h); else { for (const q of job.h) wood.help(q); wood.seam(); } } keepJob(); stopWord(); hint(); hushed(); repaint(); wake(1.2); }
const near = h => ({ k: 0.5 / h.s, y: h.cy + 0.12 * h.s / 0.5 });
function zoomTo(a, b, done) { if (calm) { view.zoom = b.k === 1 ? null : b; view.camera(); return done(); } view.zoom = a; view.camera(); pan = { t: 0, a, b, done }; wake(); }
// 「ここまで」を押した時に、次の段階へ
function nextStage() {
  if (isBack(wood)) return finishBack();
  if (wood.solid) { keepJob(); if (wood.scoop) return done(); const w = wood, z = near(w.face); view.yaw = view.pitch = 0; if (w.part) return zoomTo(z, { k: 1, y: 0 }, done); return zoomTo({ k: 1, y: 0 }, z, () => { reset(); w.part = 1; w.spot = null; w.hintAt = w.strokes; job.st = 2; job.l[2] = []; begin(w); view.zoom = z; view.camera(); keepJob(); }); }
  if (wood instanceof Face) { const f = wood; keepJob(); reset(); whole.wear(f); whole.strokes += f.strokes; wood = whole; view.setWood(wood); return zoomTo(near(whole.face), { k: 1, y: 0 }, done); }
  keepJob(); if (wood.scoop) return done(); whole = wood; const z = near(wood.face); view.yaw = view.pitch = 0; zoomTo({ k: 1, y: 0 }, z, () => { const f = new Face(whole); job.st = 2; job.l[2] = []; reset(); begin(f); keepJob(); });
}
// 像ができた。棚に置き、造り方ごとの続きへ
function done() {
  const way = course, m = way === 'free' || way === 'ichi' || way === 'wari' ? '' : way; result = 'found'; showEnd(way === 'ichi' ? 'flip' : way === 'wari' ? 'split' : way === 'yose' ? 'gaze' : 'next', wood.kind, m); setMode('end'); hushed();
  const past = JSON.parse(JSON.stringify({ ...job, k: null })); kept = shelf.add(wood, thumb(), m, { b: job.v || 1, l: job.l, q: job.h, ...(job.r ? { r: job.r } : {}) }); again = job.r || 0; if (again) $('count').textContent = tr('redone', { n: again });
  if (job.st === 2 && (wood.odd > C.redoOdd || wood.done < C.redoLeft) && again < C.redoMax) { const id = kept; app?.offer(() => redo(past, id)); } if (way === 'free') setTimeout(() => { if (mode === 'end') readAhead(); }, 600); if (way === 'ichi' || way === 'wari') { job.st = 3; job.b = []; job.k = kept; store.set('w_' + way, JSON.stringify(job)); } else dropJob();
}
// アプリだけ：顔を、彫る前からやり直す。木も体も同じ。直す前の像は、棚から下ろす
let again = 0;
function redo(j, id) { reset(); if (id) shelf.remove(id); course = j.way; job = { ...j, st: 2, l: [j.l[0], j.l[1], []], r: (j.r || 0) + 1 }; resume(); keepJob(); }
function toBack(f, t) { front = f; kept = job?.k || kept; turnTo(f.solid ? new Hollow(f) : new Back(f), () => begin(wood), null, t); }
// 裏をくり抜き終えた。明王などは内側から玉眼を入れ、表へ回して見る
function finishBack() {
  const n = wood.strokes; if (!wood.good) { result = 'still'; showEnd('more', ''); $('say').textContent = tr('thick'); setMode('end'); hushed(); return; }
  const f = front, id = kept, way = course; if (id) shelf.mark(id, { m: way }); dropJob(); if (glassy(f)) return openEyes({ front: f, id, n, way });
  reset(); turnTo(f, () => { result = 'found'; showEnd('next', f.kind, way, n); setMode('end'); hushed(); });
}
// 割矧ぎ：木を真横に向け、木目に合わせてくさびを打つ
function goSplit() { const f = wood, id = kept; reset(); kept = id; wood = f; tilt = tiltOf(f.seed) * (f.solid ? 0.6 : 1); view.cut = { tilt, gap: 0, z: f.solid ? splitAt(f, tilt) : undefined }; view.yaw = Math.PI / 2; view.pitch = 0; tries = 0; aim = 0; setMode('split'); hint(); placeWedge(); hushed(); }
function placeWedge() { view.model(); const f = wood.face, y1 = Math.min(SY / 2, f.cy + f.s * 2.1), [x, y] = view.screen([0, y1, wood.solid ? view.cut.z - tilt * y1 : -0.42]), h = view.scale * (y1 + SY / 2), e = $('wedge'); e.style.transform = `translate(${x - 30}px, ${y - 62}px) rotate(${aim}rad)`; e.firstElementChild.style.height = `${h * 0.96 + 62}px`; e.firstElementChild.setAttribute('viewBox', `0 0 60 ${h * 0.96 + 62}`); wake(); }
$('strike').onclick = () => {
  if (halve) return; snd.wake();
  if (Math.abs(aim + tilt) * 57.3 <= C.splitAim) { snd.play('crack', 1, 0.62); snd.play('close', 0.9); buzz(45); $('strike').hidden = $('wedge').hidden = true; put('hint', ''); const f = wood, id = kept; halve = { t: 0, done: () => { kept = id; toBack(f, 0.5); } }; wake(); return; }
  snd.play('bite', 0.9, 0.8); buzz(12); tries++; hint(); if (tries < C.splitTries) return;
  const f = wood; reset(); wood = f; result = 'found'; dropJob(); showEnd('next', f.kind); put('about', tr('nosplit')); setMode('end'); hushed(); // 像は無事。割れなかっただけ
};
// 寄木：弟子に渡す材を選ぶ
let given = new Set();
function goPick() {
  given = new Set(); $('parts').replaceChildren(...[0, 1, 2, 3].map(i => { const b = document.createElement('button'); b.className = 'part'; b.setAttribute('aria-pressed', false); b.setAttribute('aria-label', `${tr('helper')} ${i + 1}`); b.onclick = () => { if (given.has(i)) given.delete(i); else if (given.size < C.helperMax) given.add(i); b.setAttribute('aria-pressed', given.has(i)); b.textContent = given.has(i) ? tr('helper') : ''; }; return b; }));
  setMode('pick'); hushed();
}
$('go').onclick = () => { snd.wake(); via(() => craft('yose', [...given])); };
// 玉眼：暗い目の穴に、内側から水晶をはめ、表へ回す
let gem = null; const close = f => { const z = near(f.face); return { k: z.k * 0.86, y: z.y }; };
function openEyes(o) { const w = wood; reset(); wood = w; gem = o; view.yaw = view.pitch = 0; view.eye = { p: eyesOf(w), on: 0, back: true }; setMode('eyes'); hushed(); zoomTo({ k: 1, y: 0 }, close(w), () => { hint(); wake(); }); }
$('gaze').onclick = () => { snd.wake(); const f = wood, id = kept, b = f.solid ? new Hollow(f) : new Back(f), e = { p: eyesOf(b), on: 0, back: true }; b.L.fill(0); b.all(); reset(); turnTo(b, () => openEyes({ front: f, id, n: 0, way: 'yose' }), e); }; // 寄木の像は、材を組む前に中をくり抜いてある
function setEye(q) {
  const e = view.eye, k = e.p.findIndex(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < wood.face.s * 0.36); if (k < 0 || e.on & 1 << k) return; e.on |= 1 << k; snd.play('bite', 0.7, 1.5); buzz(8); wake(); if (e.on !== 3) return;
  const { front: f, id, n, way } = gem, me = gem; setTimeout(() => { if (mode !== 'eyes' || gem !== me) return; put('hint', ''); if (id) shelf.mark(id, { g: 1 });
    const w = wood, z = close(w); reset(); wood = w; view.eye = e; view.zoom = z; turnTo(f, () => setTimeout(() => { if (wood !== f || mode === 'title') return; zoomTo(z, { k: 1, y: 0 }, () => { result = 'found'; showEnd('next', f.kind, way, n); put('about', tr('t_eyes')); setMode('end'); hushed(); if (id) shelf.mark(id, { i: thumb() }); }); }, calm ? 0 : 1800), { p: eyesOf(f), on: 3 }); view.zoom = z; view.camera(); }, 1100); // しばらく、ただ目が合う
}
$('split').onclick = () => { snd.wake(); goSplit(); };
$('toCraft').onclick = () => { snd.wake(); goCraft(); };
// ---------------- 今日の十刀 ----------------
// 日付（その端末の暦）から木を決める。同じ日なら、だれでも同じ木になる。1 日 1 回。途中で閉じても、使った刀は戻らない
const today = () => (qs.has('debug') && qs.get('day')) || new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const daySeed = d => { let h = 2166136261; for (const c of 'busshi' + d) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function dailyState() { try { const s = JSON.parse(store.get('daily')); if (s?.d === today()) return s; } catch { /* まだない */ } return { d: today(), l: [], r: null }; }
function keepDaily(r = null) { if (course === 'daily' && day) store.set('daily', JSON.stringify({ d: day, l: shelf.pack(wood.log), r })); }
function daily() {
  const s = dailyState(); reset(); course = 'daily'; day = s.d;
  if (s.r === 'none') { wood = demoWood; return showNoneAgain(); }
  begin(s.l.length ? Wood.replay(daySeed(s.d), shelf.unpack(s.l)) : new Wood(daySeed(s.d))); day = s.d; if (s.r || wood.strokes >= wood.limit) finish(true);
}
function showNoneAgain() { result = 'none'; setMode('none'); $('say').textContent = tr('none'); put('about', tr('tomorrow')); buttons(['next', 'toShelf2', 'top']); hushed(); }
function demo() { // 題名の画面に置く像。上は彫り上がり、台座の片側はまだ荒彫りのまま
  const w = new Statue(+qs.get('demo') || 3, 'nyorai'); w.stand(true);
  for (let i = 0; i < w.L.length; i++) if (w.ins[i]) { const p = w.posOf(i), q = clamp((-0.30 + p[0] * 0.55 - p[1]) / 0.34 + 0.05 * Math.sin(p[0] * 23 + p[1] * 9), 0, 1); w.L[i] *= 0.05 + 0.95 * q * q * (3 - 2 * q); }
  w.all(); return w;
}
const titleWood = () => { const m = got(C.titleStatue); return m && new Solid(m, 5).stand(true).clean(); }; // 題名の画面に置く、彫り上がった像。形が読めない時だけ、上の demo を使う
let looking = null, photo = null, turn = 0, demoWood, loaded = false;
function goTitle() { reset(); job = null; course = 'free'; turn = 0; wood = demoWood ??= loaded ? titleWood() || demo() : null; if (wood) view.setWood(wood); stage.classList.remove('light'); setMode('title'); hushed(); $('toShelf').hidden = !shelf.all().length; $('daily').textContent = tr('daily') + (dailyState().r ? ' ✓' : ''); }

// ---------------- 操作 ----------------
const cv = $('view');
cv.addEventListener('pointerdown', e => {
  if (!wood) return; // 題名の像を読んでいる間
  if (P.id !== null || e.button > 0 || away(mode) || mode === 'spin' || halve || pan || wood.from) return; snd.wake(); $('links').hidden = true;
  if (P.kind === 'carve') return; // 前の一刀が終わるのを待つ
  try { cv.setPointerCapture(e.pointerId); } catch { /* 続ける */ }
  const x = e.clientX, y = e.clientY, p = mode === 'play' && !finishAt ? view.pick(x, y) : null;
  Object.assign(P, { id: e.pointerId, x, y, sx: x, sy: y, t: performance.now(), depth: 0, up: false, bit: false, yaw: view.yaw, pitch: view.pitch, dir: [0, 1] });
  if (mode === 'eyes') { const q = view.pick(x, y); P.kind = ''; if (q) setEye(q); }
  else if (wood.free && mode === 'play') { const i = p && !wood.solid && wood.on(p[0], p[1]) && wood.idx(p[0], p[1]); if (p && wood.on(p[0], p[1]) && (!wood.stage || wood.solid || wood.M[i] >= 0.5)) { P.kind = 'tap'; P.first = true; P.target = null; knock(); } else P.kind = 'turn'; }
  else if (p && wood.on(p[0], p[1]) && wood.strokes < wood.limit) { P.kind = 'hold'; P.target = p; } else if (mode === 'split') { P.kind = 'aim'; P.aim = aim; } else { const q = mode === 'look' && view.pick(x, y); P.kind = q && wood.on(q[0], q[1]) ? 'light' : 'turn'; } wake();
});
const around = () => wood?.free && !wood.inner && (mode !== 'play' || wood instanceof Statue); // 全身の像は、後ろまで回せる
cv.addEventListener('pointermove', e => {
  if (e.pointerId !== P.id) return; P.x = e.clientX; P.y = e.clientY; const dx = P.x - P.sx, dy = P.y - P.sy;
  if (P.kind === 'aim') { aim = clamp(P.aim + dx * 0.0022, -0.4, 0.4); placeWedge(); }
  if (P.kind === 'light') { const x = clamp((P.x / innerWidth - 0.5) * 2.2, -0.86, 0.86), y = clamp((0.42 - P.y / innerHeight) * 2.2, -0.8, 0.8), z = 0.62, l = Math.hypot(x, y, z); view.light = [x / l, y / l, z / l]; wake(); }
  if (P.kind === 'turn') { turn = sway = 14; view.yaw = around() ? P.yaw + dx * 0.008 : clamp(P.yaw + dx * 0.006, -1.05, 1.05); view.pitch = clamp(P.pitch + dy * 0.003, -0.3, 0.35); wake(); }
  else if (P.kind === 'hold') { if (Math.hypot(dx, dy) > C.moveStart) { if (P.depth >= C.biteMin) startCut(); else { P.kind = 'slip'; view.tool = null; gauge(false); wake(); } } }
  if (P.kind === 'carve') { const p = view.pick(P.x, P.y); if (p) P.goal = p; gauge(true); }
});
function up(e, cancel) {
  if (e.pointerId !== P.id) return; P.id = null; P.up = true;
  if (P.kind === 'hold') { view.tool = null; gauge(false); if (!cancel && performance.now() - P.t < C.tapTime) tap(P.target); P.kind = ''; } else if (P.kind !== 'carve') { if (P.kind === 'tap') { view.tool = null; keepJob(); } P.kind = ''; }
  wake();
}
cv.addEventListener('pointerup', e => up(e)); cv.addEventListener('pointercancel', e => up(e, true)); cv.addEventListener('lostpointercapture', e => up(e, true)); /* 離した知らせが来ない時も、次の指を受け付ける */ cv.addEventListener('contextmenu', e => e.preventDefault());
function tap(p) { const k = wood.tap(p[0], p[1]); snd.tap(k); view.rip = [p[0], p[1], 0.17 * (0.024 / 0.17) ** k, 1]; if (hintStep === 1) { hintStep = 2; hint(); } wake(1); }
addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && mode === 'split' && e.target.tagName !== 'SELECT') { aim = clamp(aim + d * 0.012, -0.4, 0.4); placeWedge(); e.preventDefault(); return; }
  if (!d || mode !== 'play' || e.target.tagName === 'SELECT') return; view.yaw = around() ? view.yaw + d * 0.07 : clamp(view.yaw + d * 0.07, -1.05, 1.05); e.preventDefault(); wake(); });

$('start').onclick = () => { snd.wake(); via(() => craft('free')); };
$('next').onclick = () => { snd.wake(); via(() => craft(course === 'daily' ? 'free' : course)); };
$('daily').onclick = () => { snd.wake(); if (dailyState().r) daily(); else via(daily); };
$('flip').onclick = () => { snd.wake(); const f = wood, id = kept; reset(); kept = id; toBack(f, 0); };
$('more').onclick = () => { snd.wake(); via(() => { view.yaw = view.pitch = 0; result = ''; setMode('play'); hushed(); wake(); }); };
$('top').onclick = () => via(goTitle); document.querySelectorAll('.leave').forEach(b => { b.onclick = goTitle; });
// ---------------- 棚 ----------------
function goShelf() { reset(); $('empty').hidden = shelf.draw($('statues'), look) > 0; setMode('shelf'); hushed(); }
function look(id) { // 棚の像を手に取る。木をなぞると明かりが動き、外をなぞると回る
  const e = shelf.get(id); if (!e || e.old) return; snd.wake(); if (SOLIDS[e.k] && !got(e.k)) { loadSolid(e.k).then(() => { if (mode === 'shelf') look(id); }).catch(() => {}); return; } reset(); looking = e; again = e.r || 0; wood = shelf.rebuild(e); view.setWood(wood); if (e.g) view.eye = { p: eyesOf(wood), on: 3 }; photo = null; result = 'found'; view.yaw = 0.16; view.pitch = 0;
  about(e.k, shelf.how(e)); put('about', tr('light')); $('count').textContent = again ? tr('redone', { n: again }) : e.b ? '' : tr('n', { n: e.n }); buttons(['toShelf2', 'down']); $('down').textContent = tr('down'); $('down').dataset.sure = ''; stage.classList.remove('light'); setMode('look'); hushed();
}
$('toShelf').onclick = $('toShelf2').onclick = goShelf;
$('down').onclick = () => { if (!$('down').dataset.sure) { $('down').dataset.sure = 1; $('down').textContent = tr('down2'); return; } shelf.remove(looking.id); goShelf(); };
// 画面の木を、1 枚の絵に写す
function picture(w, h, words) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), y0 = view.yaw, p0 = view.pitch, l0 = view.light; c.width = w; c.height = h; if (!l0) { view.yaw = 0.14; view.pitch = 0; } view.fine(true, view.hi); view.render();
  const [mx, my] = view.screen([0, 0, BACK / 2]), sh = Math.min(innerHeight, view.scale * 3.1, innerWidth * h / w), sw = sh * w / h, sx = clamp(mx - sw / 2, 0, innerWidth - sw), sy = clamp(my - sh * 0.47, 0, innerHeight - sh);
  for (const q of [$('room'), cv]) { const k = q.width / innerWidth; g.drawImage(q, sx * k, sy * k, sw * k, sh * k, 0, 0, w, h); }
  if (words) {
    const f = g.createLinearGradient(0, h * 0.72, 0, h); f.addColorStop(0, 'rgba(24,12,5,0)'); f.addColorStop(0.5, 'rgba(24,12,5,.8)'); f.addColorStop(1, 'rgba(24,12,5,.95)'); g.fillStyle = f; g.fillRect(0, h * 0.72, w, h * 0.28);
    g.textAlign = 'center'; g.fillStyle = '#fbeed6'; words.forEach(([t, size, y]) => { g.font = `700 ${size}px Shippori, "Hiragino Mincho ProN", "Noto Serif", Georgia, serif`; g.fillText(t, w / 2, h * y, w * 0.9); });
  }
  view.yaw = y0; view.pitch = p0; view.model(); wake(0.1); return c;
}
const card = () => picture(1080, 1440, [[$('say').textContent, 62, 0.875], [$('count').textContent, 44, 0.92], [`${NAME()}  #techgym`, 34, 0.965]]);
$('stop').onclick = () => { if (!finishAt && wood.strokes) finish(false); };
let on = store.get('mute') !== '1'; const paintSound = () => $('sound').setAttribute('aria-pressed', on);
$('sound').onclick = () => { on = !on; store.set('mute', on ? 0 : 1); snd.setMuted(!on); snd.wake(); paintSound(); };

// シェア：共有するのは Web 版の URL。文にはかならず #techgym を入れる
const shareText = () => `${day ? `${tr('daily')} ${day}\n` : ''}${result === 'found' ? `${tr('found', { n: wood.strokes })}\n${$('say').textContent}${again ? ` · ${tr('redone', { n: again })}` : ''}` : result === 'still' ? `${$('say').textContent} ${tr('n', { n: wood.strokes })}` : tr('none')}\n${NAME()} #techgym`;
$('share').onclick = async () => {
  const text = shareText(), e = encodeURIComponent; let file = null;
  if (result !== 'none') { const c = card(); photo = c.toDataURL('image/jpeg', 0.9); try { const b = atob(photo.split(',')[1]); file = new File([Uint8Array.from(b, x => x.charCodeAt(0))], 'busshi.jpg', { type: 'image/jpeg' }); } catch { /* 絵なしで送る */ } }
  if (app) return app.share(text, SHARE_URL, result === 'none' ? null : photo);
  if (navigator.share && touch) { try { await navigator.share(file && navigator.canShare?.({ files: [file] }) ? { files: [file], text: `${text}\n${SHARE_URL}` } : { text, url: SHARE_URL }); return; } catch (x) { if (x.name === 'AbortError') return; } }
  $('shX').href = `https://twitter.com/intent/tweet?text=${e(text)}&url=${e(SHARE_URL)}`; $('shLine').href = `https://line.me/R/msg/text/?${e(`${text} ${SHARE_URL}`)}`; $('shFb').href = `https://www.facebook.com/sharer/sharer.php?u=${e(SHARE_URL)}&hashtag=${e('#techgym')}`; $('shCopy').textContent = tr('copy'); $('shImg').hidden = result === 'none'; if (photo) $('shImg').href = photo; $('links').hidden = false;
};
// 遊び始める時と題名へ戻る時は、アプリだけ、先に広告をはさむ
function via(f) { if (app) app.via(f); else f(); }
$('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(`${shareText()} ${SHARE_URL}`); $('shCopy').textContent = tr('copied'); } catch { /* 写せない設定 */ } };
$('end').addEventListener('click', e => { if (!e.target.closest('#links, #share')) $('links').hidden = true; });

// ---------------- 始まり ----------------
const words = () => { app?.words(); stopWord(); document.title = NAME(); $('daily').textContent = tr('daily') + (dailyState().r ? ' ✓' : ''); $('how').href = `howto.html?lang=${lang}`; hint(); if (view && mode === 'title') repaint(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { snd.sleep(); letGo(); app?.away(); } else if (!app?.paused) { if (mode !== 'title') snd.wake(); wake(); } });
function letGo() { if (P.kind === 'carve') endCut(); if (P.kind === 'tap') keepJob(); P.id = null; if (P.kind) { P.kind = ''; view.tool = null; gauge(false); } } // 指を離したことにする
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (view && !away(mode)) repaint(); if (mode === 'split') placeWedge(); }, 120); });
app?.start({ $, tr, mode: () => mode, setMode, goTitle, goShelf, via, letGo, wake, repaint, play: () => craft('free'), hush: snd.sleep, sound: () => { snd.wake(); hushed(); }, lang: () => lang, stage });
await setLang(lang, false); picker($('lang'), words); words(); paintSound(); document.fonts?.ready.then(() => { if (view && mode === 'title') repaint(); });
try {
  dpr = qs.get('q') === 'high' ? devicePixelRatio : Math.min(devicePixelRatio || 1, low ? 1.35 : 2); view = new View(cv, low); view.q = low ? 0 : 1; view.onrestore = () => wake(0.2); snd.setMuted(!on); view.yaw = 0.3; goTitle();
  const lead = loadSolid(C.titleStatue).catch(() => {}).then(() => { if (demoWood) { if (got(C.titleStatue) && !demoWood.solid) demoWood = null; return; } demoWood = titleWood() || demo(); if (mode === 'title') { wood = demoWood; turn = 0; view.setWood(wood); wake(); } });
  await snd.load(k => { $('load').firstElementChild.style.transform = `scaleX(${k})`; }).catch(() => {}); // 音がそろってから始められるようにする
  loaded = true; wake(); lead.then(readAhead); // 立体の像の形は、題名を見ている間に読む
   $('load').hidden = true; $('start').hidden = false;
} catch (e) { console.error(e); $('load').firstElementChild.hidden = true; $('load').lastElementChild.textContent = tr('nogl'); $('load').lastElementChild.removeAttribute('data-t'); }
if (qs.has('debug')) window.__b = { get again() { return again; }, get wood() { return wood; }, view, C, get mode() { return mode; }, finish, P, get tilt() { return tilt; }, get aim() { return aim; }, get job() { return job; }, get pan() { return pan; }, get frames() { return frames; } }; // @web-only
