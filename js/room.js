// 朝の工房。光の計算は gl.js が 1 度だけ行い、その絵をここに写して置いておく（毎コマは描かない）。
// 落ちた木くずも、同じ形と同じ光で 1 度だけ描いて、この絵に足していく。
let cv, g, chips = [];
export function draw(canvas, view, winY) {
  cv = canvas; const d = view.hi; cv.width = Math.round(view.w * d); cv.height = Math.round(view.h * d); g = cv.getContext('2d');
  const was = view.sharp; view.fine(true, d); view.room(winY); g.drawImage(view.cv, 0, 0, cv.width, cv.height); view.fine(was, d); if (chips.length) put(view, chips);
}
function put(view, list) {
  const k = cv.width / view.w; g.save(); g.scale(k, k);
  for (const c of list) { const [x, y] = view.project(c.x, -1.2, c.z), s = view.scale * view.D / (view.D - c.z), r = c.R * s; // 台に落ちる影
    g.save(); g.translate(x + r * 0.9, y + r * 0.1); g.scale(1, 0.3); const q = g.createRadialGradient(0, 0, 0, 0, 0, r * 3.1); q.addColorStop(0, 'rgba(14,5,0,.72)'); q.addColorStop(0.45, 'rgba(14,5,0,.4)'); q.addColorStop(1, 'rgba(14,5,0,0)'); g.fillStyle = q; g.fillRect(-r * 4, -r * 4, r * 8, r * 8); g.restore(); }
  g.restore(); const was = view.sharp; view.fine(true, view.hi); view.still(list); g.drawImage(view.cv, 0, 0, cv.width, cv.height); view.fine(was, view.hi);
}
export function addChip(view, c) {
  if (!g) return; const a = Math.random() * 6.283, R = c.R * (0.8 + Math.random() * 0.3), q = { x: Math.max(-1.2, Math.min(1.2, c.pos[0])) * 0.9 + (Math.random() - 0.5) * 0.5, z: 0.6 + Math.random() * 1.7, L: c.L, R, W: c.W, th: c.th, seed: c.seed };
  const s = Math.sin(a), k = Math.cos(a); q.m = new Float32Array([k, 0, s, 0, 0, 1, 0, 0, -s, 0, k, 0, q.x - k * R * 0.8, -1.2 + R * 0.42, q.z - s * R * 0.8, 1]);
  chips.push(q); chips.sort((x, y) => x.z - y.z); if (chips.length > 60) chips.splice(Math.random() * 30 | 0, 1); put(view, [q]);
}
