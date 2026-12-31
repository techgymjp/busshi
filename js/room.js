// 朝の工房。1 度だけ描いて置いておく（毎コマは描かない）。落ちた木くずは、この絵に描き足していく。
let cv, g, W, H, floor, chips = [], base;
const R = (() => { let a = 7; return () => { a = Math.imul(a ^ a >>> 15, 1 | a) + 0x6D2B79F5 | 0; return ((a ^ a >>> 13) >>> 0) / 4294967296; }; });
export function draw(canvas, w, h, floorY, slabW, winY) {
  cv = canvas; W = w; H = h; floor = floorY; const d = Math.min(1.5, window.devicePixelRatio || 1); cv.width = w * d; cv.height = h * d; g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  const r = R(), lg = (x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach(([p, c]) => q.addColorStop(p, c)); return q; };
  // 板壁
  g.fillStyle = lg(0, 0, w, h * 0.7, [0, '#6b4c35'], [0.5, '#4b3324'], [1, '#2b1c14']); g.fillRect(0, 0, w, h);
  const pw = Math.max(54, w / 9); for (let x = -10; x < w; x += pw) { g.fillStyle = `rgba(${r() > 0.5 ? '255,210,160' : '10,4,0'},${0.03 + r() * 0.06})`; g.fillRect(x, 0, pw, floor); g.fillStyle = 'rgba(15,7,2,.55)'; g.fillRect(x, 0, 1.6, floor); g.fillStyle = 'rgba(255,215,170,.07)'; g.fillRect(x + 1.6, 0, 1, floor);
    for (let i = 0; i < 9; i++) { const a = x + 4 + r() * (pw - 8), y = r() * floor, l = 40 + r() * 190; g.strokeStyle = `rgba(20,8,0,${0.05 + r() * 0.1})`; g.lineWidth = 0.6 + r(); g.beginPath(); g.moveTo(a, y); g.bezierCurveTo(a + r() * 5 - 2, y + l / 3, a + r() * 5 - 2, y + l * 0.66, a, y + l); g.stroke(); } }
  // 障子窓
  const ww = Math.min(w * 0.42, 330), wh = Math.min(floor * 0.42, 360), wx = Math.max(-ww * 0.42, w / 2 - slabW * 0.5 - ww * (w > 760 ? 1.25 : 0.62)), wy = winY;
  g.save(); g.shadowColor = 'rgba(255,225,170,.75)'; g.shadowBlur = 60; g.fillStyle = '#fff0cf'; g.fillRect(wx, wy, ww, wh); g.restore();
  g.fillStyle = lg(wx, wy, wx + ww, wy + wh, [0, '#fffaf0'], [0.6, '#ffe9bf'], [1, '#f3cf95']); g.fillRect(wx, wy, ww, wh);
  g.fillStyle = '#4a2f1d'; for (let i = 0; i <= 4; i++) g.fillRect(wx + ww * i / 4 - 2, wy, i % 2 ? 3 : 5, wh); for (let i = 0; i <= 5; i++) g.fillRect(wx, wy + wh * i / 5 - 1.5, ww, 3); g.lineWidth = 9; g.strokeStyle = '#38220f'; g.strokeRect(wx, wy, ww, wh);
  // 壁にかけた道具
  const tx = Math.max(w * 0.74, w / 2 + slabW * 0.62), ty = winY + 10; if (w > 560) { g.fillStyle = '#33200f'; g.fillRect(tx - 20, ty, 190, 9); for (let i = 0; i < 6; i++) { const x = tx + i * 29, l = 78 + r() * 40; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 5, ty + 12, 8, l); g.fillStyle = '#8d6137'; g.fillRect(x, ty + 5, 8, l * 0.56); g.fillStyle = '#2a2420'; g.fillRect(x - 0.5, ty + 5 + l * 0.56, 9, 5); g.fillStyle = '#8f949a'; const b = 2 + i * 1.3; g.fillRect(x + 4 - b, ty + 10 + l * 0.56, b * 2, l * 0.4); } }
  // 作業台
  g.fillStyle = lg(0, floor - 26, 0, h, [0, '#b78551'], [0.18, '#a5723f'], [1, '#4b2e18']); g.fillRect(0, floor - 26, w, h); g.fillStyle = 'rgba(255,228,180,.5)'; g.fillRect(0, floor - 27, w, 1.5);
  for (let i = 0; i < 34; i++) { const y = floor - 22 + (r() ** 1.6) * (h - floor + 22); g.strokeStyle = `rgba(60,28,6,${0.06 + r() * 0.13})`; g.lineWidth = 0.7 + r() * 1.6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 9 - 4, w * 0.7, y + r() * 9 - 4, w, y + r() * 6 - 3); g.stroke(); }
  // 木の影と、斜めの光
  g.save(); g.translate(w / 2 + slabW * 0.2, floor + 2); g.scale(1, 0.11); const s = g.createRadialGradient(0, 0, slabW * 0.2, 0, 0, slabW * 0.82); s.addColorStop(0, 'rgba(25,10,0,.75)'); s.addColorStop(1, 'rgba(25,10,0,0)'); g.fillStyle = s; g.fillRect(-w, -w, w * 2, w * 2); g.restore();
  g.save(); g.globalCompositeOperation = 'screen'; for (let i = 0; i < 4; i++) { const x = wx + ww * (i + 0.1) / 4, b = ww * 0.2, sl = h * 0.62; g.fillStyle = lg(x, wy, x + sl, h, [0, 'rgba(255,220,160,.20)'], [1, 'rgba(255,200,130,0)']); g.beginPath(); g.moveTo(x, wy + 10); g.lineTo(x + b, wy + 10); g.lineTo(x + b * 1.7 + sl, h); g.lineTo(x + sl, h); g.fill(); } g.restore();
  g.fillStyle = lg(0, 0, 0, h, [0, 'rgba(20,8,2,.34)'], [0.2, 'rgba(20,8,2,0)'], [0.75, 'rgba(20,8,2,0)'], [1, 'rgba(20,8,2,.5)']); g.fillRect(0, 0, w, h);
  for (const c of chips) stamp(c);
}
function stamp(c) { // 台に落ちた木くず。巻いた帯を横から見た形
  const x = c.x * W, y = Math.min(H - 8, floor + 6 + c.y * (H - floor - 14)), { r, l } = c; g.save(); g.translate(x, y); g.rotate(c.a);
  g.fillStyle = 'rgba(30,12,0,.32)'; g.beginPath(); g.ellipse(l / 2 + 3, r * 0.8, l * 0.62, r * 0.55, 0, 0, 7); g.fill();
  const q = g.createLinearGradient(0, -r, 0, r); for (const [p, k] of [[0, '#f7dcae'], [0.35, '#ecc58c'], [0.75, '#b98149'], [1, '#7d5029']]) q.addColorStop(p, k);
  g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, r * 0.5, r, 0, Math.PI / 2, -Math.PI / 2); g.lineTo(l, -r * 0.94); g.ellipse(l, 0, r * 0.47, r * 0.94, 0, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(120,70,28,.35)'; g.lineWidth = 0.8; for (const k of [-0.5, -0.1, 0.35]) { g.beginPath(); g.moveTo(r * 0.3, r * k); g.lineTo(l, r * k * 0.94); g.stroke(); }
  g.fillStyle = '#5d3817'; g.beginPath(); g.ellipse(0, 0, r * 0.46, r * 0.94, 0, 0, 7); g.fill(); // 巻き口
  g.strokeStyle = '#f2d09b'; g.lineWidth = c.w; g.lineCap = 'round'; g.beginPath(); for (let i = 0, n = 40; i <= n; i++) { const t = i / n * c.turns * 6.283 + 1.4, k = (r - c.w / 2) * (1 - 0.8 * i / n); g.lineTo(Math.cos(t) * k * 0.5, Math.sin(t) * k); } g.stroke(); g.restore();
}
export function addChip(px, len, th, unit) { if (!g) return; const c = { x: px / W + (Math.random() - 0.5) * 0.12, y: Math.random() ** 0.8 * 0.9, a: Math.random() * 2.4 - 1.2 + (Math.random() < 0.5 ? 3.1416 : 0), r: unit * (0.026 + Math.min(0.045, len * 0.02) + th * 0.09), l: unit * 0.3 * (0.75 + Math.random() * 0.25), turns: 0.7 + Math.min(2.3, len * 1.8), w: 1.2 + th * 12 }; chips.push(c); if (chips.length > 140) chips.shift(); stamp(c); }
