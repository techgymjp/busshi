// 20 言語。使う言語だけを読み込む。
export const LANGS = { ja: '日本語', en: 'English', es: 'Español', pt: 'Português', de: 'Deutsch', fr: 'Français', it: 'Italiano', ko: '한국어', 'zh-TW': '繁體中文', id: 'Bahasa Indonesia', ru: 'Русский', vi: 'Tiếng Việt', tr: 'Türkçe', th: 'ไทย', ar: 'العربية', hi: 'हिन्दी', bn: 'বাংলা', ur: 'اردو', sw: 'Kiswahili', ta: 'தமிழ்' };
export const store = { get(k) { try { return localStorage.getItem('busshi.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('busshi.' + k, v); } catch { /* 保存できない設定でも遊べる */ } } };
const find = c => { if (!c) return null; const l = c.toLowerCase().replace('_', '-'); if (l.startsWith('zh')) return 'zh-TW'; const b = l.split('-')[0]; return LANGS[b] ? b : b === 'in' ? 'id' : null; };
export let lang = find(new URLSearchParams(location.search).get('lang')) || find(store.get('lang')) || (navigator.languages || [navigator.language]).map(find).find(Boolean) || 'en';
let dict = {};
export const tr = (k, o) => (dict[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => o?.[n] ?? '');
export async function setLang(l, save = true) {
  dict = (await import(`../lang/${l}.js`)).default; lang = l; if (save) store.set('lang', l);
  document.documentElement.lang = l; document.documentElement.dir = ['ar', 'ur'].includes(l) ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tr(e.dataset.t); }); document.querySelectorAll('[data-a]').forEach(e => { e.setAttribute('aria-label', tr(e.dataset.a)); });
}
export function picker(sel, after) {
  sel.replaceChildren(...Object.entries(LANGS).map(([v, n]) => new Option(n, v))); sel.value = lang;
  sel.addEventListener('change', async () => { await setLang(sel.value); after?.(); });
}
