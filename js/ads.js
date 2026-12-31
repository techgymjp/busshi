// Google AdMob の広告。アプリの時だけ、main.js から読み込む（Web 版では読み込まない）
// 構成は techgymjp/jackal、techgymjp/corner-kick の ads.js と同じ
import { AD_MODE } from './ads-config.js';

const UNITS = {
  // Google 公式のテスト用広告ユニット
  test: { interstitial: 'ca-app-pub-3940256099942544/1033173712', rewarded: 'ca-app-pub-3940256099942544/5224354917', banner: 'ca-app-pub-3940256099942544/6300978111' },
  // 本番の広告ユニット（AdMob の「仏師」Android）。空の種類は、本番のビルドでは出さない
  production: { interstitial: 'ca-app-pub-6411535997477460/2916601355', rewarded: 'ca-app-pub-6411535997477460/8823534151', banner: 'ca-app-pub-6411535997477460/3019086867' },
};
const RETRY_MS = 20000; // 読み込みに失敗したら、少し待って再挑戦する

// hush: 広告が出る前に音を止める。back: 広告が閉じた後に音を戻す。size: バナーの高さが分かった時
export function start({ hush, back, size, ready: onReady }) {
  const AdMob = window.Capacitor?.Plugins?.AdMob, testing = AD_MODE !== 'production', ids = UNITS[testing ? 'test' : 'production'], has = k => !!AdMob && !!ids[k];
  let ready = false, showing = false, privacy = false; const waiters = {};
  const slots = {
    inter: { unit: 'interstitial', loaded: false, pending: null, load: () => AdMob.prepareInterstitial({ adId: ids.interstitial, isTesting: testing }) },
    reward: { unit: 'rewarded', loaded: false, pending: null, load: () => AdMob.prepareRewardVideoAd({ adId: ids.rewarded, isTesting: testing }) },
  };
  function prepare(k) { // 読み込めたら true。読み込み中なら、同じ約束を返す
    const s = slots[k]; if (!ready || !has(s.unit)) return Promise.resolve(false); if (s.loaded) return Promise.resolve(true);
    return s.pending ??= s.load().then(() => (s.loaded = true)).catch(() => { setTimeout(() => prepare(k), RETRY_MS); return false; }).finally(() => { s.pending = null; });
  }
  const loaded = (k, ms) => (slots[k].loaded ? Promise.resolve(true) : Promise.race([prepare(k), new Promise(r => setTimeout(() => r(false), ms))]));
  function closed(k, ok) { if (!showing) return; showing = false; back(); setTimeout(sync, 60); /* 次の画面が決まってから */ const w = waiters[k]; waiters[k] = null; w?.(ok); prepare(k); }
  async function show(k, ms, open) { // 最大 ms ミリ秒だけ読み込みを待ち、だめなら出さずに先へ進む
    if (!has(slots[k].unit) || showing) return null; const t = Date.now(); await Promise.race([started, new Promise(r => setTimeout(r, ms))]);
    if (!ready || showing || !(await loaded(k, Math.max(0, ms - (Date.now() - t))))) return null;
    showing = true; slots[k].loaded = false; hush(); sync(); return new Promise(r => { waiters[k] = r; open().catch(() => closed(k, false)); });
  }
  async function init() {
    try { await AdMob.initialize({ initializeForTesting: testing }); } catch { return; }
    // 欧州などで必要な同意の確認。確認そのものが失敗した時は、同意のいらない地域とみなして続ける
    try {
      let c = await AdMob.requestConsentInfo(); if (c.status === 'REQUIRED' && c.isConsentFormAvailable) c = await AdMob.showConsentForm();
      ready = c.canRequestAds !== false; privacy = c.privacyOptionsRequirementStatus === 'REQUIRED';
    } catch { ready = true; }
    let earned = false; const on = (n, f) => AdMob.addListener(n, f);
    on('interstitialAdDismissed', () => closed('inter')); on('interstitialAdFailedToShow', () => closed('inter'));
    on('onRewardedVideoAdShowed', () => { earned = false; }); on('onRewardedVideoAdReward', () => { earned = true; });
    on('onRewardedVideoAdDismissed', () => closed('reward', earned)); on('onRewardedVideoAdFailedToShow', () => closed('reward', false));
    on('bannerAdSizeChanged', s => { if (s?.height > 0) size(s.height); });
    prepare('inter'); prepare('reward'); sync(); onReady();
  }
  // バナー。題名・遊び方・ポーズ・結果の、下の中央だけ。彫っている間は出さない
  const bar = { want: false, state: 'none', busy: false }, goal = () => (bar.want && !showing ? 'shown' : 'hidden'), same = () => goal() === bar.state || (goal() === 'hidden' && bar.state === 'none');
  async function sync() {
    if (!ready || bar.busy || !has('banner') || same()) return; bar.busy = true; const g = goal(); let ok = true;
    try { if (g === 'hidden') await AdMob.hideBanner(); else if (bar.state === 'none') await AdMob.showBanner({ adId: ids.banner, adSize: 'BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: testing }); else await AdMob.resumeBanner(); bar.state = g; } catch { ok = false; if (g === 'shown') bar.state = 'none'; }
    bar.busy = false; if (ok) sync(); // 待っている間に画面が変わっていたら、追いかける。失敗した時は、次の画面でやり直す
  }
  const started = AdMob ? init() : Promise.resolve();
  return {
    get showing() { return showing; }, get privacy() { return privacy; }, canReward: has('rewarded'), canBanner: has('banner'),
    interstitial: () => show('inter', 3000, () => AdMob.showInterstitial()), // 出しても出せなくても、終わったら先へ
    reward: () => show('reward', 8000, () => AdMob.showRewardVideoAd()), // 最後まで見た時だけ true
    banner(want) { bar.want = want; sync(); },
    options: () => AdMob.showPrivacyOptionsForm().catch(() => {}),
  };
}
