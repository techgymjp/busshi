// アプリ（Android）に入れるファイルを www/ にまとめる。アプリ用は --app を付ける
// GitHub Pages の Web 版は、これまでどおりビルドなしで、リポジトリの内容がそのまま公開される
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), out = path.join(root, 'www'), app = process.argv.includes('--app');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
for (const item of ['index.html', 'howto.html', 'style.css', 'js', 'lang', 'fonts', 'statues', 'images']) fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });
// Google Play 用のビルドでは本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test', code = process.env.VERSION_CODE;
const label = code ? `v${process.env.VERSION_NAME || version} (build ${code})` : 'dev';
fs.writeFileSync(path.join(out, 'js/ads-config.js'), `// ビルド時に生成\nexport const AD_MODE = '${mode}';\n`);
fs.writeFileSync(path.join(out, 'js/build-info.js'), `// ビルド時に生成\nexport const APP_VERSION = '${label}';\n`);
// アプリに入れる時は、Web 版だけの物を取り除く。隠すだけだと「審査で見えない機能」が入ったままになるため
if (app) {
  fs.rmSync(path.join(out, 'images/ogp.jpg')); // シェアした時に出る画像
  const f = path.join(out, 'js/main.js'), lines = fs.readFileSync(f, 'utf8').split('\n'), kept = lines.filter(l => !l.includes('@web-only')); // 検査用の window.__b など
  if (kept.length === lines.length) throw new Error('@web-only が js/main.js に見つかりません');
  fs.writeFileSync(f, kept.join('\n'));
  const h = path.join(out, 'index.html'), t = fs.readFileSync(h, 'utf8'); fs.writeFileSync(h, t.replace(/<meta (property="og:|name="twitter:)[^\n]*\n/g, ''));
}
console.log(`www/ を作りました（${app ? 'アプリ' : 'Web'}、広告 ${mode}、版 ${label}）`);
