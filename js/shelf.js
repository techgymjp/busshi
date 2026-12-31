// 棚。彫り上げた像を、この端末の中だけに置く。
// 形そのものではなく「木の種（seed）と、刃を動かした手順」を残す。彫り直せば、自分の傷も同じ所に戻る。
// 顔の式（wood.js）や刃の数値（config.js）を変えると、前の像の形も変わる。変えた時は VERSION を上げ、前の像は絵で見せる。
import { store, tr } from './i18n.js';
const KEY = 'shelf', VERSION = 1;
export const all = () => { try { const a = JSON.parse(store.get(KEY)); return Array.isArray(a) ? a : []; } catch { return []; } };
const put = a => { try { localStorage.setItem('busshi.' + KEY, JSON.stringify(a)); return true; } catch { return false; } };
// 手順は、前の点からの差だけを整数で書く
export const pack = log => log.map(a => { let x = 0, y = 0; const o = [Math.round(a[2] * 4096)]; for (let i = 0; i < a.length; i += i ? 2 : 3) { const p = Math.round(a[i] * 4096), q = Math.round(a[i + 1] * 4096); o.push(p - x, q - y); x = p; y = q; } return o.join(' '); });
export const unpack = l => l.map(t => { const n = t.split(' ').map(Number), o = []; let x = 0, y = 0; for (let i = 1; i < n.length; i += 2) { x += n[i]; y += n[i + 1]; o.push(x / 4096, y / 4096); if (i === 1) o.push(n[0] / 4096); } return o; });
export const add = (wood, img) => { const e = { v: VERSION, id: Date.now().toString(36), s: wood.seed, k: wood.kind, n: wood.strokes, l: pack(wood.log), i: img }; return put([...all(), e]) ? e.id : null; };
export const get = id => { const e = all().find(e => e.id === id); return e && { ...e, log: unpack(e.l), old: e.v !== VERSION }; };
export const mark = id => put(all().map(e => (e.id === id ? { ...e, m: 1 } : e))); // 裏をくり抜き、一木造りとして仕上げた像
export const remove = id => put(all().filter(e => e.id !== id));
export function draw(box, open) {
  const a = all().reverse(); box.replaceChildren(...a.map(e => { const b = document.createElement('button'), m = new Image(), s = document.createElement('span'), n = document.createElement('small'); b.className = 'statue'; m.src = e.i; m.alt = ''; s.textContent = tr('k_' + e.k); n.textContent = `${tr('n', { n: e.n })}${e.m ? ` · ${tr('ichi')}` : ''}`; b.append(m, s, n); b.onclick = () => open(e.id); return b; }));
  return a.length;
}
