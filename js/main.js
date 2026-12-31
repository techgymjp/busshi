// 進行・操作・結果とシェア
import { C } from './config.js';
import { Wood, SY, BACK, NX, NY } from './wood.js';
import { View, mul } from './gl.js';
import * as snd from './audio.js';
import * as room from './room.js';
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
  const w = innerWidth, h = innerHeight, side = h < 560;
  view.pad = side ? { top: 20, bottom: 30 } : mode === 'title' ? { top: titleEnd() + 14, bottom: 150 } : mode === 'end' ? { top: 84, bottom: 206 } : { top: 74, bottom: 128 };
  view.hi = Math.max(dpr, Math.min(devicePixelRatio || 1, dpr < 1.2 && touch ? 1.4 : 2.5)); view.resize(w, h, dpr); // hi: 止まっている時の細かさ
}
function repaint() { // 工房の絵は、木の置き場所に合わせて描く（結果画面で木が動いても描き直す）
  layout(); const y = view.yaw, p = view.pitch; view.yaw = view.pitch = 0; view.model(); floorY = view.screen([0, -SY / 2, BACK / 2])[1]; view.yaw = y; view.pitch = p;
  room.draw($('room'), view, innerHeight < 560 ? 20 : mode === 'title' ? titleEnd() + 12 : 84); wake(0.1);
}
function setMode(m) { mode = m; stage.dataset.mode = m; $('end').hidden = m !== 'end' && m !== 'none'; $('links').hidden = true; if (m !== 'none') repaint(); }
// 動きがある間だけ描く。止まっている間は電池を使わない
function wake(sec = 0.3) { busy = Math.max(busy, sec); clearTimeout(still); if (!raf && !inFrame && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
let still = 0; const refine = () => { if (raf || mode === 'none' || document.hidden || P.id !== null) return; view.fine(true, view.hi); view.render(); }; // 手が止まったら、最高画質で 1 枚だけ描き直す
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
  const c = 0.52, s = 0.854, X = [d[1], -d[0], 0], Y = [-d[0] * c, -d[1] * c, s], Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]], k = 0.8;
  view.tool = new Float32Array([...X, 0, Y[0] * k, Y[1] * k, Y[2] * k, 0, ...Z, 0, x, y, z, 1]);
}
function gauge(on) { // 刃がどこまで入ったか。指で隠れない所に出す
  const e = $('depth'); e.style.opacity = on ? 1 : 0; if (!on) return;
  e.style.transform = `translate(${clamp(P.x + 46, 8, innerWidth - 18)}px, ${Math.max(70, P.y - 120)}px)`; e.firstElementChild.style.transform = `scaleY(${P.depth / C.sinkMax})`;
}

// ---------------- 彫る ----------------
function startCut() {
  P.kind = 'carve'; const p = P.target; wood.begin(p[0], p[1], P.depth); marks();
  P.chip = { L: 0, R: 0.05, W: C.bladeHalf * 0.92, th: 0.004, seed: Math.random() * 9, m: new Float32Array(16) }; view.chips.push(P.chip); P.goal = p; P.v = 0;
}
function carve(dt) {
  const c = wood.cut; if (!c) return; wake();
  const dx = P.goal[0] - c.x, dy = P.goal[1] - c.y, d = Math.hypot(dx, dy), go = Math.min(d, C.bladeSpeed * (1 - 0.45 * P.depth / C.sinkMax) * dt), l0 = c.len;
  const r = d > 0.012 ? wood.move(c.x + dx / d * go, c.y + dy / d * go) : null;
  P.v += ((c.len - l0) / dt - P.v) * 0.35; snd.carve(P.v, P.depth);
  if (c.dir) {
    const [ux, uy] = c.dir, k = P.chip, thick = c.area ? c.volume / c.area : 0; P.dir = c.dir; setTool(c.x, c.y, c.z, c.dir);
    // 木くずの長さと厚みは、実際に削れた量から決まる
    k.L = c.area * (1.7 / (NX - 1)) * (SY / (NY - 1)) / (2 * C.bladeHalf) * 0.95; k.deep = thick; k.R = 0.052 + thick * 0.3; k.th = 0.0016 + thick * 0.085;
    k.m = new Float32Array([ux, uy, 0, 0, 0, 0, 1, 0, uy, -ux, 0, 0, c.x - ux * thick * 0.35, c.y - uy * thick * 0.35, c.z + thick, 1]);
  }
  if (wood.damage > C.failDamage) { endCut(); result = 'none'; showNone(); return; } // 傷んだ顔は見せない
  if (r === 'stall') { snd.play('crack', 0.9); buzz(18); endCut(); } else if (r === 'out' || (P.up && d <= 0.014)) endCut();
}
let finishAt = 0;
function endCut() {
  const c = wood.end(); snd.hush(); gauge(false); view.tool = null; P.kind = P.id === null ? '' : 'done'; if (!c) return;
  const k = P.chip; P.chip = null;
  if (k.L > 0.02) { view.model(); k.base = mul(view.M, k.m); k.pos = [k.base[12], k.base[13], k.base[14] + 0.03]; k.base[12] = k.base[13] = k.base[14] = 0; k.world = true; k.a = 0; k.w = (Math.random() - 0.5) * 5; k.v = [(c.dir?.[0] || 0) * 0.35 + (Math.random() - 0.5) * 0.4, 0.55, 0.95]; } else view.chips = view.chips.filter(x => x !== k);
  if (hintStep === 2) { hintStep = 0; store.set('hint', 1); hint(); }
  $('stop').disabled = false; if (wood.strokes >= C.strokes) { finishAt = clock + 1.5; $('stop').disabled = true; } hushed(); wake(1);
}

// ---------------- 進行 ----------------
let hintStep = 0;
const hushed = () => snd.mood(result === 'none' ? 0 : mode === 'play' ? clamp((C.strokes - wood.strokes - 1) / C.musicQuiet, 0, 1) : 1);
function hint() { $('hint').textContent = hintStep ? tr('h' + hintStep) : ''; }
function marks() { const n = wood.strokes; $('marks').replaceChildren(...Array.from({ length: C.strokes }, (_, i) => { const e = document.createElement('i'); if (i >= C.strokes - n) e.className = 'used'; return e; })); $('marks').setAttribute('aria-label', `${C.strokes - n} / ${C.strokes}`); }
function newWood() {
  reset(); wood = new Wood(seed++); view.setWood(wood); $('stop').disabled = true; stage.classList.remove('light'); view.yaw = 0; view.pitch = 0; hintStep = store.get('hint') ? 0 : 1; hint(); marks(); setMode('play'); hushed(); wake(0.5);
}
function reset() { finishAt = 0; result = ''; P.id = null; P.kind = ''; view.chips = []; view.dust = []; view.tool = null; snd.hush(); gauge(false); }
function finish(all) {
  if (P.kind === 'carve' || P.kind === 'hold') return;
  result = wood.verdict(); if (result === 'none' && !all) result = 'still'; // 自分でやめた時は、つづけられる
  if (result === 'none') return showNone();
  sway = 0; $('say').textContent = result === 'still' ? tr('still') : ''; $('count').textContent = tr('n', { n: wood.strokes });
  const more = result === 'still' && wood.strokes < C.strokes; $('more').hidden = !more; $('next').hidden = more; stage.classList.toggle('light', result === 'found'); setMode('end'); hushed();
}
function showNone() { reset(); result = 'none'; setMode('none'); $('say').textContent = tr('none'); $('more').hidden = true; $('next').hidden = false; $('next').focus({ preventScroll: true }); hushed(); snd.play('close', 0.5); }
function demo() { // 題名の画面に置く、彫りかけの木
  const w = new Wood(+qs.get('demo') || 11), f = w.face;
  for (let n = 0; n < 14; n++) {
    let best = null; for (const k of [0.1, 0.32, 0.5]) { const x = f.cx + k; let need = 0, thin = 9; for (let v = -0.95; v < 1; v += 0.06) for (const q of [-0.09, 0, 0.09]) { const i = w.idx(x + q, f.cy + v * f.s * f.asp); if (w.zone[i] === 2 && !w.rev[i]) { need++; thin = Math.min(thin, w.H[i] - w.env[i]); } } if (!best || need > best.need) best = { x, need, thin }; }
    if (best.need < 3) break; const t = f.cy + f.s * f.asp + 0.12; let x = best.x; w.begin(x, t, clamp(best.thin + 0.03, 0.03, C.sinkMax));
    for (let y = t; y > f.cy - f.s * f.asp - 0.1; y -= 0.02) { const g = w.grainDir(x, y); x -= g[0] / g[1] * 0.02; if (w.move(x, y)) break; } w.end(); for (let i = 0; i < 30; i++) w.flake(0.04);
  }
  return w;
}
let turn = 0, demoWood, loaded = false;
function goTitle() { reset(); turn = 0; wood = demoWood ??= demo(); view.setWood(wood); stage.classList.remove('light'); setMode('title'); hushed(); }

// ---------------- 操作 ----------------
const cv = $('view');
cv.addEventListener('pointerdown', e => {
  if (P.id !== null || e.button > 0 || mode === 'none') return; snd.wake(); $('links').hidden = true;
  if (P.kind === 'carve') return; // 前の一刀が終わるのを待つ
  try { cv.setPointerCapture(e.pointerId); } catch { /* 続ける */ }
  const x = e.clientX, y = e.clientY, p = mode === 'play' && !finishAt ? view.pick(x, y) : null;
  Object.assign(P, { id: e.pointerId, x, y, sx: x, sy: y, t: performance.now(), depth: 0, up: false, bit: false, yaw: view.yaw, pitch: view.pitch, dir: [0, 1] });
  if (p && wood.on(p[0], p[1]) && wood.strokes < C.strokes) { P.kind = 'hold'; P.target = p; } else P.kind = 'turn'; wake();
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId !== P.id) return; P.x = e.clientX; P.y = e.clientY; const dx = P.x - P.sx, dy = P.y - P.sy;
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

$('start').onclick = () => { snd.wake(); newWood(); };
$('next').onclick = () => { snd.wake(); newWood(); };
$('more').onclick = () => { snd.wake(); view.yaw = view.pitch = 0; result = ''; setMode('play'); hushed(); wake(); };
$('top').onclick = goTitle;
$('stop').onclick = () => { if (!finishAt && wood.strokes) finish(false); };
let on = store.get('mute') !== '1'; const paintSound = () => $('sound').setAttribute('aria-pressed', on);
$('sound').onclick = () => { on = !on; store.set('mute', on ? 0 : 1); snd.setMuted(!on); snd.wake(); paintSound(); };

// シェア：共有するのは Web 版の URL。文にはかならず #techgym を入れる
const shareText = () => `${result === 'found' ? tr('found', { n: wood.strokes }) : result === 'still' ? `${tr('still')} ${tr('n', { n: wood.strokes })}` : tr('none')}\n${tr('title')} #techgym`;
$('share').onclick = async () => {
  const text = shareText(), e = encodeURIComponent;
  if (navigator.share && touch) { try { await navigator.share({ text, url: SHARE_URL }); return; } catch (x) { if (x.name === 'AbortError') return; } }
  $('shX').href = `https://twitter.com/intent/tweet?text=${e(text)}&url=${e(SHARE_URL)}`; $('shLine').href = `https://line.me/R/msg/text/?${e(`${text} ${SHARE_URL}`)}`; $('shFb').href = `https://www.facebook.com/sharer/sharer.php?u=${e(SHARE_URL)}&hashtag=${e('#techgym')}`; $('shCopy').textContent = tr('copy'); $('links').hidden = false;
};
$('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(`${shareText()} ${SHARE_URL}`); $('shCopy').textContent = tr('copied'); } catch { /* 写せない設定 */ } };
$('end').addEventListener('click', e => { if (!e.target.closest('#links, #share')) $('links').hidden = true; });

// ---------------- 始まり ----------------
const words = () => { document.title = tr('title'); $('how').href = `howto.html?lang=${lang}`; hint(); if (view && mode === 'title') repaint(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { snd.sleep(); if (P.kind === 'carve') endCut(); P.id = null; if (P.kind) { P.kind = ''; view.tool = null; gauge(false); } } else { if (mode !== 'title') snd.wake(); wake(); } });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => view && mode !== 'none' && repaint(), 120); });
await setLang(lang, false); picker($('lang'), words); words(); paintSound(); document.fonts?.ready.then(() => { if (view && mode === 'title') repaint(); });
try {
  dpr = qs.get('q') === 'high' ? devicePixelRatio : Math.min(devicePixelRatio || 1, low ? 1.35 : 2); view = new View(cv, low); view.q = low ? 0 : 1; view.onrestore = () => wake(0.2); snd.setMuted(!on); view.yaw = 0.3; goTitle();
  await snd.load(k => { $('load').firstElementChild.style.transform = `scaleX(${k})`; }).catch(() => {}); // 音がそろってから始められるようにする
  loaded = true; wake();   $('load').hidden = true; $('start').hidden = false;
} catch (e) { console.error(e); $('load').firstElementChild.hidden = true; $('load').lastElementChild.textContent = tr('nogl'); $('load').lastElementChild.removeAttribute('data-t'); }
if (qs.has('debug')) window.__b = { get wood() { return wood; }, view, C, get mode() { return mode; }, newWood, finish, P, get frames() { return frames; } };
