// 進行・操作・結果とシェア
import { C } from './config.js';
import { Wood, Hollow, kindOf, SY, BACK, NX, NY } from './wood.js';
import { View, mul, LIGHT } from './gl.js';
import * as snd from './audio.js';
import * as room from './room.js';
import * as shelf from './shelf.js';
import { lang, setLang, tr, picker, store } from './i18n.js';

const $ = id => document.getElementById(id), stage = $('stage'), qs = new URLSearchParams(location.search);
const SHARE_URL = 'https://techgymjp.github.io/busshi/';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const touch = matchMedia('(pointer: coarse)').matches, low = qs.get('q') ? qs.get('q') === 'low' : touch, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let view, wood, mode = 'title', floorY = 0, dpr = 1, seed = +qs.get('seed') || (Math.random() * 1e9 | 0), result = '';
let frames = 0, raf = 0, last = 0, busy = 0, clock = 0, sway = 0, lit = 1; // busy: あと何秒描き続けるか
const P = { id: null, kind: '', x: 0, y: 0, sx: 0, sy: 0, t: 0, depth: 0, target: null, chip: null, lastTick: 0 };

// ---------------- 画面 ----------------
const titleEnd = () => document.querySelector('h1').getBoundingClientRect().bottom; // 題名の行数は言語で変わる
function layout() {
  const w = innerWidth, h = innerHeight, side = h < 560; $('about').style.top = mode === 'end' || mode === 'look' ? `${$('say').getBoundingClientRect().bottom + 4}px` : '';
  view.pad = side ? { top: 20, bottom: 30 } : mode === 'title' ? { top: titleEnd() + 14, bottom: 202 } : mode === 'end' || mode === 'look' ? { top: Math.max(84, $('about').getBoundingClientRect().bottom + 14), bottom: 206 } : { top: 74, bottom: 128 };
  view.hi = Math.max(dpr, Math.min(devicePixelRatio || 1, dpr < 1.2 && touch ? 1.4 : 2.5)); view.resize(w, h, dpr); // hi: 止まっている時の細かさ
}
function repaint() { // 工房の絵は、木の置き場所に合わせて描く（結果画面で木が動いても描き直す）
  layout(); const y = view.yaw, p = view.pitch; view.yaw = view.pitch = 0; view.model(); floorY = view.screen([0, -SY / 2, BACK / 2])[1]; view.yaw = y; view.pitch = p;
  room.draw($('room'), view, innerHeight < 560 ? 20 : mode === 'title' ? titleEnd() + 12 : view.pad.top); wake(0.1);
}
function setMode(m) { mode = m; stage.dataset.mode = m; $('end').hidden = m !== 'end' && m !== 'none' && m !== 'look'; $('shelf').hidden = m !== 'shelf'; $('links').hidden = true; if (m !== 'none' && m !== 'shelf') repaint(); }
// 動きがある間だけ描く。止まっている間は電池を使わない
function wake(sec = 0.3) { busy = Math.max(busy, sec); clearTimeout(still); if (!raf && !inFrame && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
let still = 0; const refine = () => { if (raf || mode === 'none' || mode === 'shelf' || document.hidden || P.id !== null) return; view.fine(true, view.hi); view.render(); }; // 手が止まったら、最高画質で 1 枚だけ描き直す
let slow = 0, inFrame = false;
function frame(now) {
  raf = 0; if (mode === 'none' || document.hidden) return;
  const idle = (mode === 'title' || mode === 'end') && P.id === null && !view.chips.length;
  if (idle && low && last && now - last < 30) { raf = requestAnimationFrame(frame); return; } // 眺めるだけの時は 30 コマ
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016, raw = last ? now - last : 16; last = now; clock += dt; busy -= dt;
  if (!qs.get('q') && !idle) { slow = raw > 26 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 14 && dpr > 0.8) { slow = 0; dpr = Math.max(0.75, dpr * 0.8); view.q = 0; layout(); } } // 重い端末では解像度を下げる
  view.fine(false); inFrame = true; tick(dt); inFrame = false; if (mode === 'none') return; view.render(); frames++; // 1 コマの中から次のコマを二重に予約しない
  if (busy > 0 && !raf) raf = requestAnimationFrame(frame); else if (!raf) still = setTimeout(refine, 150);
}

// ---------------- 毎コマの動き ----------------
function tick(dt) {
  if (spin) { // 木を裏返す。真横を向いた時に、表と裏を入れかえる
    spin.t = Math.min(1, spin.t + dt / 1.5); const e = spin.t * spin.t * (3 - 2 * spin.t); if (e >= 0.5 && spin.wood) { wood = spin.wood; view.setWood(wood); view.chips = []; spin.wood = null; }
    view.yaw = (e < 0.5 ? e : e - 1) * Math.PI; view.pitch = 0; wake(); if (spin.t >= 1) { const f = spin.done; spin = null; view.yaw = 0; f(); } return;
  }
  if (P.kind === 'hold') {
    P.depth = Math.min(C.sinkMax, P.depth + C.sinkSpeed * dt); const p = P.target;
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
    if (P.id === null && !calm && sway < 14) { sway += dt; const t = 0.62 * Math.sin(sway * 0.5) * Math.min(1, (14 - sway) / 4) + 0.16 * Math.max(0, 1 - (14 - sway) / 4); view.yaw += (t - view.yaw) * Math.min(1, dt * 2.4); view.pitch *= 1 - Math.min(1, dt * 2); wake(); }
    const g = result === 'found' ? 1.22 : 1; if (Math.abs(g - lit) > 0.002) { lit = calm ? g : lit + (g - lit) * Math.min(1, dt * 0.9); wake(); }
  } else lit = 1; view.sun = lit;
  if (finishAt && clock > finishAt && !wood.flaking.length) { finishAt = 0; finish(true); } else if (finishAt) wake();
}
const toWorld = p => { const M = view.M; return [0, 1, 2].map(i => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]); };
const buzz = n => { try { navigator.vibrate?.(n); } catch { /* 振動しない端末 */ } };
function setTool(x, y, z, d) { // 刃先が (x,y,z)。柄は進む向きの反対へ倒す
  const c = 0.52, s = 0.854, X = [d[1], -d[0], 0], q = wood.blade / C.bladeHalf, Y = [-d[0] * c, -d[1] * c, s], Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]], k = 0.8;
  view.tool = new Float32Array([X[0] * q, X[1] * q, 0, 0, Y[0] * k, Y[1] * k, Y[2] * k, 0, ...Z, 0, x, y, z, 1]);
}
function gauge(on) { // 刃がどこまで入ったか。指で隠れない所に出す
  const e = $('depth'); e.style.opacity = on ? 1 : 0; if (!on) return;
  e.style.transform = `translate(${clamp(P.x + 46, 8, innerWidth - 18)}px, ${Math.max(70, P.y - 120)}px)`; e.firstElementChild.style.transform = `scaleY(${P.depth / C.sinkMax})`;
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
let hintStep = 0, course = 'free', front = null, spin = null, day = '', kept = null; // course: free / daily（今日の十刀）/ ichi（一木造り）。front: 裏を彫っている間の、表の木
const hushed = () => snd.mood(result === 'none' ? 0 : mode === 'play' ? clamp((wood.limit - wood.strokes - 1) / C.musicQuiet, 0, 1) : 1);
function hint() { $('hint').textContent = front ? (wood.strokes ? '' : tr('hollow')) : hintStep ? tr('h' + hintStep) : ''; }
function marks() { const n = wood.strokes; $('marks').replaceChildren(...Array.from({ length: wood.limit }, (_, i) => { const e = document.createElement('i'); if (i >= wood.limit - n) e.className = 'used'; return e; })); $('marks').setAttribute('aria-label', `${wood.limit - n} / ${wood.limit}`); }
// 何の像かは、出てきた後に言う。はじめの 1 体だけは、いちばん飾りのない如来の木を選ぶ
function about(k, m) { $('say').textContent = k ? tr('k_' + k) + (m ? ` · ${tr('ichi')}` : '') : result === 'still' ? tr('still') : ''; $('about').textContent = k ? tr(m ? 't_ichi' : 't_' + k) : ''; }
function begin(w) { wood = w; view.setWood(w); $('stop').disabled = !w.strokes; stage.classList.remove('light'); view.yaw = view.pitch = 0; hintStep = store.get('hint') ? 0 : 1; hint(); marks(); setMode('play'); hushed(); wake(0.5); }
function newWood() {
  reset(); if (!qs.has('seed') && !shelf.all().length) while (kindOf(seed) !== 'nyorai') seed++;
  begin(new Wood(seed++));
}
function reset() { finishAt = 0; result = ''; looking = front = spin = null; day = ''; view.light = null; about(); P.id = null; P.kind = ''; view.chips = []; view.dust = []; view.tool = null; snd.hush(); gauge(false); }
function buttons(o) { for (const id of ['more', 'flip', 'next', 'down', 'toShelf2', 'top']) $(id).hidden = !o.includes(id); }
function finish(all) {
  if (P.kind === 'carve' || P.kind === 'hold' || spin) return;
  if (front) return finishBack();
  result = wood.verdict(); if (result === 'none' && !all) result = 'still'; // 自分でやめた時は、つづけられる
  if (result === 'none') return showNone();
  const more = result === 'still' && wood.strokes < wood.limit, first = course !== 'daily' || !dailyState().r;
  if (course === 'daily' && !more) keepDaily(result);
  showEnd(more ? 'more' : course === 'ichi' && result === 'found' ? 'flip' : 'next', result === 'found' ? wood.kind : ''); if (course === 'daily' && !more && (!first || result !== 'found')) $('about').textContent = tr('tomorrow');
  setMode('end'); hushed(); if (result === 'found' && first) kept = shelf.add(wood, picture(240, 320).toDataURL('image/jpeg', 0.82));
}
function showEnd(main, kind, m) { sway = 0; photo = null; about(kind, m); $('count').textContent = (day ? `${day}  ` : '') + tr('n', { n: wood.strokes + (m ? m : 0) }); buttons([main, 'toShelf2', 'top']); stage.classList.toggle('light', result === 'found'); }
// 裏をくり抜き終えた。表へ回して見る
function finishBack() {
  const v = wood.verdict(), n = wood.strokes; if (v === 'hole') return showNone();
  if (v === 'thick' && n < wood.limit) { result = 'still'; showEnd('more', ''); $('say').textContent = tr('thick'); setMode('end'); hushed(); return; }
  const f = front, id = kept; if (v === 'good' && id) shelf.mark(id);
  reset(); turnTo(f, () => { result = v === 'good' ? 'found' : 'still'; showEnd('next', v === 'good' ? f.kind : '', n); if (v !== 'good') $('say').textContent = tr('thick'); setMode('end'); hushed(); });
}
function turnTo(w, done) { if (calm) { wood = w; view.setWood(w); return done(); } spin = { t: 0, wood: w, done }; setMode('spin'); wake(); }
// 像は見せず、文字だけにする。裏で穴が開いた木は、棚からも下ろす
function showNone() {
  const hole = !!front, d = day, id = kept; if (course === 'daily') keepDaily('none'); reset(); result = 'none'; day = d; if (hole && id) shelf.remove(id);
  setMode('none'); $('say').textContent = tr(hole ? 'hole' : 'none'); $('about').textContent = d ? tr('tomorrow') : ''; buttons(['next', 'toShelf2', 'top']); $('next').focus({ preventScroll: true }); hushed(); snd.play('close', 0.5);
}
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
function showNoneAgain() { result = 'none'; setMode('none'); $('say').textContent = tr('none'); $('about').textContent = tr('tomorrow'); buttons(['next', 'toShelf2', 'top']); hushed(); }
function demo() { // 題名の画面に置く、彫りかけの木
  const w = new Wood(+qs.get('demo') || 1), f = w.face;
  for (let n = 0; n < 14; n++) {
    let best = null; for (const k of [0.1, 0.32, 0.5]) { const x = f.cx + k; let need = 0, thin = 9; for (let v = -0.95; v < 1; v += 0.06) for (const q of [-0.09, 0, 0.09]) { const i = w.idx(x + q, f.cy + v * f.s * f.asp); if (w.zone[i] === 2 && !w.rev[i]) { need++; thin = Math.min(thin, w.H[i] - w.env[i]); } } if (!best || need > best.need) best = { x, need, thin }; }
    if (best.need < 3) break; const t = f.cy + f.s * f.asp + 0.12; let x = best.x; w.begin(x, t, clamp(best.thin + 0.03, 0.03, C.sinkMax));
    for (let y = t; y > f.cy - f.s * f.asp - 0.1; y -= 0.02) { const g = w.grainDir(x, y); x -= g[0] / g[1] * 0.02; if (w.move(x, y)) break; } w.end(); for (let i = 0; i < 30; i++) w.flake(0.04);
  }
  return w;
}
let looking = null, photo = null, turn = 0, demoWood, loaded = false;
function goTitle() { reset(); turn = 0; wood = demoWood ??= demo(); view.setWood(wood); stage.classList.remove('light'); setMode('title'); hushed(); $('toShelf').hidden = !shelf.all().length; $('daily').textContent = tr('daily') + (dailyState().r ? ' ✓' : ''); }

// ---------------- 操作 ----------------
const cv = $('view');
cv.addEventListener('pointerdown', e => {
  if (P.id !== null || e.button > 0 || mode === 'none' || mode === 'spin') return; snd.wake(); $('links').hidden = true;
  if (P.kind === 'carve') return; // 前の一刀が終わるのを待つ
  try { cv.setPointerCapture(e.pointerId); } catch { /* 続ける */ }
  const x = e.clientX, y = e.clientY, p = mode === 'play' && !finishAt ? view.pick(x, y) : null;
  Object.assign(P, { id: e.pointerId, x, y, sx: x, sy: y, t: performance.now(), depth: 0, up: false, bit: false, yaw: view.yaw, pitch: view.pitch, dir: [0, 1] });
  if (p && wood.on(p[0], p[1]) && wood.strokes < wood.limit) { P.kind = 'hold'; P.target = p; } else { const q = mode === 'look' && view.pick(x, y); P.kind = q && wood.on(q[0], q[1]) ? 'light' : 'turn'; } wake();
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId !== P.id) return; P.x = e.clientX; P.y = e.clientY; const dx = P.x - P.sx, dy = P.y - P.sy;
  if (P.kind === 'light') { const x = clamp((P.x / innerWidth - 0.5) * 2.2, -0.86, 0.86), y = clamp((0.42 - P.y / innerHeight) * 2.2, -0.8, 0.8), z = 0.62, l = Math.hypot(x, y, z); view.light = [x / l, y / l, z / l]; wake(); }
  if (P.kind === 'turn') { view.yaw = clamp(P.yaw + dx * 0.006, -1.05, 1.05); view.pitch = clamp(P.pitch + dy * 0.003, -0.3, 0.35); wake(); }
  else if (P.kind === 'hold') { if (Math.hypot(dx, dy) > C.moveStart) { if (P.depth >= C.biteMin) startCut(); else { P.kind = 'slip'; view.tool = null; gauge(false); wake(); } } }
  if (P.kind === 'carve') { const p = view.pick(P.x, P.y); if (p) P.goal = p; gauge(true); }
});
function up(e, cancel) {
  if (e.pointerId !== P.id) return; P.id = null; P.up = true;
  if (P.kind === 'hold') { view.tool = null; gauge(false); if (!cancel && performance.now() - P.t < C.tapTime) tap(P.target); P.kind = ''; } else if (P.kind !== 'carve') P.kind = '';
  wake();
}
cv.addEventListener('pointerup', e => up(e)); cv.addEventListener('pointercancel', e => up(e, true)); cv.addEventListener('contextmenu', e => e.preventDefault());
function tap(p) { const k = wood.tap(p[0], p[1]); snd.tap(k); view.rip = [p[0], p[1], 0.17 * (0.024 / 0.17) ** k, 1]; if (hintStep === 1) { hintStep = 2; hint(); } wake(1); }
addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || mode !== 'play' || e.target.tagName === 'SELECT') return; view.yaw = clamp(view.yaw + d * 0.07, -1.05, 1.05); e.preventDefault(); wake(); });

$('start').onclick = () => { snd.wake(); course = 'free'; newWood(); };
$('next').onclick = () => { snd.wake(); if (course === 'daily') course = 'free'; newWood(); };
$('ichi').onclick = () => { snd.wake(); course = 'ichi'; newWood(); };
$('daily').onclick = () => { snd.wake(); daily(); };
$('flip').onclick = () => { snd.wake(); const f = wood, id = kept; reset(); front = f; kept = id; turnTo(Hollow.from(f), () => begin(wood)); };
$('more').onclick = () => { snd.wake(); view.yaw = view.pitch = 0; result = ''; setMode('play'); hushed(); wake(); };
$('top').onclick = $('leave').onclick = goTitle;
// ---------------- 棚 ----------------
function goShelf() { reset(); $('empty').hidden = shelf.draw($('statues'), look) > 0; setMode('shelf'); hushed(); }
function look(id) { // 棚の像を手に取る。木をなぞると明かりが動き、外をなぞると回る
  const e = shelf.get(id); if (!e || e.old) return; snd.wake(); reset(); looking = e; wood = Wood.replay(e.s, e.log); view.setWood(wood); photo = null; result = 'found'; view.yaw = 0.16; view.pitch = 0;
  about(e.k, e.m); $('about').textContent = tr('light'); $('count').textContent = tr('n', { n: e.n }); $('more').hidden = $('next').hidden = $('flip').hidden = $('top').hidden = true; $('toShelf2').hidden = $('down').hidden = false; $('down').textContent = tr('down'); $('down').dataset.sure = ''; stage.classList.remove('light'); setMode('look');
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
const card = () => picture(1080, 1440, [[$('say').textContent, 62, 0.875], [$('count').textContent, 44, 0.92], [`${tr('title')}  #techgym`, 34, 0.965]]);
$('stop').onclick = () => { if (!finishAt && wood.strokes) finish(false); };
let on = store.get('mute') !== '1'; const paintSound = () => $('sound').setAttribute('aria-pressed', on);
$('sound').onclick = () => { on = !on; store.set('mute', on ? 0 : 1); snd.setMuted(!on); snd.wake(); paintSound(); };

// シェア：共有するのは Web 版の URL。文にはかならず #techgym を入れる
const shareText = () => `${day ? `${tr('daily')} ${day}\n` : ''}${result === 'found' ? `${tr('found', { n: wood.strokes })}\n${$('say').textContent}` : result === 'still' ? `${$('say').textContent} ${tr('n', { n: wood.strokes })}` : tr('none')}\n${tr('title')} #techgym`;
$('share').onclick = async () => {
  const text = shareText(), e = encodeURIComponent; let file = null;
  if (result !== 'none') { const c = card(); photo = c.toDataURL('image/jpeg', 0.9); try { const b = atob(photo.split(',')[1]); file = new File([Uint8Array.from(b, x => x.charCodeAt(0))], 'busshi.jpg', { type: 'image/jpeg' }); } catch { /* 絵なしで送る */ } }
  if (navigator.share && touch) { try { await navigator.share(file && navigator.canShare?.({ files: [file] }) ? { files: [file], text: `${text}\n${SHARE_URL}` } : { text, url: SHARE_URL }); return; } catch (x) { if (x.name === 'AbortError') return; } }
  $('shX').href = `https://twitter.com/intent/tweet?text=${e(text)}&url=${e(SHARE_URL)}`; $('shLine').href = `https://line.me/R/msg/text/?${e(`${text} ${SHARE_URL}`)}`; $('shFb').href = `https://www.facebook.com/sharer/sharer.php?u=${e(SHARE_URL)}&hashtag=${e('#techgym')}`; $('shCopy').textContent = tr('copy'); $('shImg').hidden = result === 'none'; if (photo) $('shImg').href = photo; $('links').hidden = false;
};
$('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(`${shareText()} ${SHARE_URL}`); $('shCopy').textContent = tr('copied'); } catch { /* 写せない設定 */ } };
$('end').addEventListener('click', e => { if (!e.target.closest('#links, #share')) $('links').hidden = true; });

// ---------------- 始まり ----------------
const words = () => { document.title = tr('title'); $('daily').textContent = tr('daily') + (dailyState().r ? ' ✓' : ''); $('how').href = `howto.html?lang=${lang}`; hint(); if (view && mode === 'title') repaint(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { snd.sleep(); if (P.kind === 'carve') endCut(); P.id = null; if (P.kind) { P.kind = ''; view.tool = null; gauge(false); } } else { if (mode !== 'title') snd.wake(); wake(); } });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => view && mode !== 'none' && mode !== 'shelf' && repaint(), 120); });
await setLang(lang, false); picker($('lang'), words); words(); paintSound(); document.fonts?.ready.then(() => { if (view && mode === 'title') repaint(); });
try {
  dpr = qs.get('q') === 'high' ? devicePixelRatio : Math.min(devicePixelRatio || 1, low ? 1.35 : 2); view = new View(cv, low); view.q = low ? 0 : 1; view.onrestore = () => wake(0.2); snd.setMuted(!on); view.yaw = 0.3; goTitle();
  await snd.load(k => { $('load').firstElementChild.style.transform = `scaleX(${k})`; }).catch(() => {}); // 音がそろってから始められるようにする
  loaded = true; wake();   $('load').hidden = true; $('start').hidden = false;
} catch (e) { console.error(e); $('load').firstElementChild.hidden = true; $('load').lastElementChild.textContent = tr('nogl'); $('load').lastElementChild.removeAttribute('data-t'); }
if (qs.has('debug')) window.__b = { get wood() { return wood; }, view, C, get mode() { return mode; }, newWood, finish, P, get frames() { return frames; } };
