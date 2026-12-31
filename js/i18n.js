// 20 言語。使う言語だけを読み込む。
export const LANGS = { ja: '日本語', en: 'English', es: 'Español', pt: 'Português', de: 'Deutsch', fr: 'Français', it: 'Italiano', ko: '한국어', 'zh-TW': '繁體中文', id: 'Bahasa Indonesia', ru: 'Русский', vi: 'Tiếng Việt', tr: 'Türkçe', th: 'ไทย', ar: 'العربية', hi: 'हिन्दी', bn: 'বাংলা', ur: 'اردو', sw: 'Kiswahili', ta: 'தமிழ்' };
export const store = { get(k) { try { return localStorage.getItem('busshi.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('busshi.' + k, v); } catch { /* 保存できない設定でも遊べる */ } } };
const find = c => { if (!c) return null; const l = c.toLowerCase().replace('_', '-'); if (l.startsWith('zh')) return 'zh-TW'; const b = l.split('-')[0]; return LANGS[b] ? b : b === 'in' ? 'id' : null; };
export let lang = find(new URLSearchParams(location.search).get('lang')) || find(store.get('lang')) || (navigator.languages || [navigator.language]).map(find).find(Boolean) || 'en';
let dict = {};
export const tr = (k, o) => (dict[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => o?.[n] ?? '');
// 言葉の途中で改行しないよう、改行してよい所にだけ、幅のない区切りを入れる（style.css の keep-all と組で働く）。
// 日本語：かなや読点の後に、漢字・カタカナが来る所。ただし「取り除く」「お寺」のような、ひと続きの言葉は切らない
export function fold(s) {
  if (lang === 'ja') return s.replace(/([ぁ-ん、。])(?=[一-龠々ァ-ヴ「])/g, (m, c, i) => (/[おごっん]/.test(c) || s.startsWith('り抜', i) || (/[りちみきしいえけせてげめれびぎじ]/.test(c) && /[一-龠々]/.test(s[i - 1] || '')) ? c : c + '\u200b')).replace(/〜(?=\d)/g, '\u2060〜\u2060');
  if (lang === 'zh-TW' && Intl.Segmenter) return [...new Intl.Segmenter('zh-TW', { granularity: 'word' }).segment(s)].map((q, i, a) => (i && q.isWordLike && q.segment.length + a[i - 1].segment.length > 2 ? '\u200b' : '') + q.segment).join('').replace(/([「『（])\u200b/g, '$1');
  return s;
}
export async function setLang(l, save = true) {
  dict = (await import(`../lang/${l}.js`)).default; lang = l; if (save) store.set('lang', l);
  document.documentElement.lang = l; document.documentElement.dir = ['ar', 'ur'].includes(l) ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tr(e.dataset.t); }); document.querySelectorAll('[data-a]').forEach(e => { e.setAttribute('aria-label', tr(e.dataset.a)); });
}
export function picker(sel, after) {
  sel.replaceChildren(...Object.entries(LANGS).map(([v, n]) => new Option(n, v))); sel.value = lang;
  sel.addEventListener('change', async () => { await setLang(sel.value); after?.(); });
}
