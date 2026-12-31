// docs/store/listings/<言語>.txt（1行目=アプリ名、2行目=簡単な説明、3行目から=詳しい説明）から listings.json を作り、
// 字数・画像の枚数・ゲーム内の名前との一致を確かめる。 node scripts/store-listings.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const D = new URL('../docs/store/', import.meta.url), C = { ja: 'ja-JP', en: 'en-US', es: 'es-ES', pt: 'pt-BR', de: 'de-DE', fr: 'fr-FR', it: 'it-IT', ko: 'ko-KR', 'zh-TW': 'zh-TW', id: 'id', ru: 'ru-RU', vi: 'vi', tr: 'tr-TR', th: 'th', ar: 'ar', hi: 'hi-IN', bn: 'bn-BD', ur: 'ur', sw: 'sw', ta: 'ta-IN' };
const names = 'k_shaka k_amida k_dainichi k_hanka k_juichimen k_senju k_kannon k_jizo k_fudo k_bishamon k_nio k_ashura k_muchaku daily ichi nata wari yose mushin'.split(' ');
const notes = JSON.parse(readFileSync(new URL('release-notes.json', D), 'utf8')), out = {}; let bad = 0; const ng = m => { bad++; console.log('NG', m); };
for (const [l, c] of Object.entries(C)) {
  const [title, short, ...r] = readFileSync(new URL(`listings/${c}.txt`, D), 'utf8').trim().split('\n'), full = r.join('\n').trim(), t = (await import(`../lang/${l}.js`)).default;
  const n = s => [...s].length, low = full.toLocaleLowerCase(l);
  if (n(title) > 30 || n(short) > 80 || n(full) < 3300 || n(full) > 4000) ng(`${c} 字数 ${n(title)} ${n(short)} ${n(full)}`);
  for (const k of names) if (!low.includes(t[k].toLocaleLowerCase(l))) ng(`${c} ゲーム内の名前がない ${k} ${t[k]}`);
  if (!notes[c] || n(notes[c]) > 500) ng(`${c} リリースノート`);
  const s = readdirSync(new URL(`play/${c}/screenshots/`, D)); if (s.length !== 7) ng(`${c} 画面 ${s.length}枚`); readFileSync(new URL(`play/${c}/feature-graphic.png`, D));
  out[c] = { title, short, full };
}
writeFileSync(new URL('listings/listings.json', D), JSON.stringify(out, null, 2) + '\n'); console.log(Object.keys(out).length, '言語', bad ? `NG ${bad}` : 'ok'); process.exit(bad ? 1 : 0);
