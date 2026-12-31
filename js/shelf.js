// 棚。彫り上げた像を、この端末の中だけに置く。
// 形そのものではなく「木の種（seed）と、刃を動かした手順」を残す。彫り直せば、自分の傷も同じ所に戻る。
// 顔の式（wood.js）や刃の数値（config.js）を変えると、前の像の形も変わる。変えた時は VERSION を上げ、前の像は絵で見せる。
import { store, tr } from './i18n.js';
import { Wood } from './wood.js';
import { carved } from './statue.js';
import { SOLIDS, solid, plain } from './solid.js';
const KEY = 'shelf', VERSION = 1;
export const all = () => { try { const a = JSON.parse(store.get(KEY)); return Array.isArray(a) ? a : []; } catch { return []; } };
const put = a => { try { localStorage.setItem('busshi.' + KEY, JSON.stringify(a)); return true; } catch { return false; } };
// 手順は、前の点からの差だけを整数で書く
export const pack = log => log.map(a => { let x = 0, y = 0; const o = [Math.round(a[2] * 4096)]; for (let i = 0; i < a.length; i += i ? 2 : 3) { const p = Math.round(a[i] * 4096), q = Math.round(a[i + 1] * 4096); o.push(p - x, q - y); x = p; y = q; } return o.join(' '); });
export const unpack = l => l.map(t => { const n = t.split(' ').map(Number), o = []; let x = 0, y = 0; for (let i = 1; i < n.length; i += 2) { x += n[i]; y += n[i + 1]; o.push(x / 4096, y / 4096); if (i === 1) o.push(n[0] / 4096); } return o; });
// 立体の像の手順は、叩いた所を 3 つの数（左右・上下・奥行き）で持つ
export const pack3 = log => log.map(a => a.map((v, i) => Math.round(v * 4096) - (i > 2 ? Math.round(a[i - 3] * 4096) : 0)).join(' '));
export const unpack3 = l => l.map(t => { const n = t.split(' ').map(Number); for (let i = 3; i < n.length; i++) n[i] += n[i - 3]; return n.map(v => v / 4096); });
export const steps = l => l.map((q, i) => (i ? unpack3 : unpack)(q || []));
// 全身の像（b）は、シルエット・小造り・顔の 3 つの手順を持つ。q は、寄木で弟子に渡した材
export const add = (wood, img, m, o) => { const e = { v: VERSION, id: Date.now().toString(36), s: wood.seed, k: wood.kind, n: wood.strokes, l: o?.l || pack(wood.log), i: img, ...(m ? { m } : {}), ...o }; return put([...all(), e]) ? e.id : null; };
export const get = id => { const e = all().find(e => e.id === id); return e && { ...e, old: e.v !== VERSION || !e.b && ['yose', 'nata'].includes(e.m) }; };
export const how = e => (e.m === 1 ? 'ichi' : e.m);
export const mark = (id, o) => put(all().map(e => (e.id === id ? { ...e, ...o } : e))); // 造り方（m）や玉眼（g）を書き足す
export const rebuild = e => (SOLIDS[e.k] ? solid(e.k, e.s, steps(e.l), { nata: e.m === 'nata', q: e.q }) : e.b ? carved(e.s, e.k, e.l.map(l => l && unpack(l)), { nata: e.m === 'nata', q: e.q, v: e.b }) : Wood.replay(e.s, unpack(e.l)));
export const remove = id => put(all().filter(e => e.id !== id));
export function draw(box, open) {
  const a = all().reverse(); box.replaceChildren(...a.map(e => { const b = document.createElement('button'), m = new Image(), s = document.createElement('span'), n = document.createElement('small'); b.className = 'statue'; m.src = e.i; m.alt = ''; s.textContent = tr('k_' + plain(e.k)); n.textContent = [!e.b && tr('n', { n: e.n }), e.m && tr(how(e))].filter(Boolean).join(' · '); b.append(m, s, n); b.onclick = () => open(e.id); return b; }));
  return a.length;
}
