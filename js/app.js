// アプリ（Android）の時だけ動く所。広告をはさむ場面、ポーズ、戻るボタン、共有。Web 版では app が null になる
import { APP_VERSION } from './build-info.js';
export const native = !!window.Capacitor?.isNativePlatform?.();
const OFFER = 3000, STAY = 9000; // 彫り直しの案内：像を見る間を置いてから出し、しばらくで消す（ミリ秒）
const BARS = ['title', 'end', 'none', 'guide'], WORK = ['play', 'split', 'eyes', 'spin']; // バナーを出す画面 / 彫っている間

function make() {
  let g, ads = null, paused = false, busy = false, wait = 0; const $ = id => g.$(id), plug = window.Capacitor.Plugins;
  const bar = () => { const on = paused || BARS.includes(g.mode()); g.stage.classList.toggle('ad', on && !!ads?.canBanner); ads?.banner(on); };
  const unoffer = () => { clearTimeout(wait); $('redo').hidden = true; $('count').style.visibility = ''; };
  function pause() { if (paused || busy || !WORK.includes(g.mode())) return; g.letGo(); paused = true; $('rest').hidden = false; g.hush(); bar(); }
  function unpause() { paused = false; $('rest').hidden = true; bar(); }
  async function via(f, kind = 'interstitial') { // 広告を見せてから f へ。出せない時は、そのまま f へ
    if (busy) return; busy = true; $('veil').hidden = false; let ok = null; try { ok = await ads?.[kind](); } catch { /* 広告なしで続ける */ }
    busy = false; $('veil').hidden = true; if (kind === 'interstitial' || ok === true) f(); g.sound(); if (document.hidden) away();
  }
  function away() { g.hush(); if (!ads?.showing && !busy) pause(); } // ほかのアプリへ移った時
  async function guide() { // 遊び方。別のページへ移らず、同じ画面の中に出す
    const box = $('guide'); if (!box.firstChild) {
      const d = new DOMParser().parseFromString(await (await fetch('howto.html')).text(), 'text/html'), top = document.createElement('div'), h = document.createElement('h2'), b = document.createElement('button');
      top.className = 'bar'; b.className = 'btn'; b.dataset.t = 'top'; b.onclick = () => via(g.goTitle); top.append(h, b); const m = document.importNode(d.querySelector('main'), true), go = document.createElement('button');
      go.className = 'btn'; go.dataset.t = 'start'; go.onclick = () => via(g.play); m.querySelector('a.home').replaceWith(go); m.querySelector('.pc')?.remove(); box.append(top, m);
    }
    box.querySelectorAll('[data-t]').forEach(e => { e.textContent = g.tr(e.dataset.t); }); g.setMode('guide'); box.scrollTop = 0;
  }
  function backKey() {
    const m = g.mode(); if (busy || ads?.showing) return; if (paused) return $('resume').click();
    if (WORK.includes(m)) return pause(); if (m === 'guide') return via(g.goTitle); if (m === 'look') return g.goShelf(); if (['shelf', 'craft', 'pick'].includes(m)) return g.goTitle();
    plug.App.exitApp();
  }
  return {
    get paused() { return paused; }, via, away,
    screen() { unoffer(); bar(); },
    words() { $('privacy').href = g.lang() === 'ja' ? 'https://techgym.jp/privacy-policy/' : 'https://techgym.jp/privacy-policy-en/'; },
    offer(f) { unoffer(); if (!ads?.canReward) return; const m = g.mode(); wait = setTimeout(() => { if (g.mode() !== m || busy) return; $('redo').hidden = false; $('count').style.visibility = 'hidden'; $('redo').onclick = () => { unoffer(); via(f, 'reward'); }; wait = setTimeout(unoffer, STAY); }, OFFER); },
    async share(text, url, photo) { // 像の絵（data: の JPEG）は、一時置き場に書いてから渡す。書けない時は、文だけで送る
      const o = { text: `${text}\n${url}` }; if (photo) try { o.files = [(await plug.Filesystem.writeFile({ path: 'busshi.jpg', data: photo.split(',')[1], directory: 'CACHE' })).uri]; } catch { /* 絵なし */ }
      await plug.Share.share(o).catch(() => {}); // 閉じただけの時も、ここへ来る
    },
    start(o) {
      g = o; $('pause').hidden = $('fine').hidden = false; $('ver').textContent = APP_VERSION; $('pause').onclick = pause;
      $('resume').onclick = () => via(() => { unpause(); g.wake(0.5); }); $('quit').onclick = () => via(() => { unpause(); g.goTitle(); });
      $('how').onclick = e => { e.preventDefault(); guide(); }; $('adset').onclick = () => ads?.options(); plug.App.addListener('backButton', backKey);
      import('./ads.js').then(m => {
        ads = m.start({ hush: g.hush, back: () => { if (!document.hidden) g.sound(); }, size: h => { g.stage.style.setProperty('--bar', `${Math.ceil(h) + 8}px`); }, ready: () => { $('adset').hidden = !ads.privacy; } }); bar(); if (g.mode() === 'title') g.repaint();
      }).catch(() => {});
    },
  };
}
export const app = native ? make() : null;
