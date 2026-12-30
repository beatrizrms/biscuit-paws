// Simula o contorno "da cor da peça" (como o da protagonista): cada pixel da borda vira um tom escuro da cor vizinha de dentro. Só leitura.
const { PNG } = require('pngjs'), fs = require('fs'); const J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const tiles = J('data/tiles.json').tiles || J('data/tiles.json'), sheets = J('data/tilesets.json').sheets, rd = f => PNG.sync.read(fs.readFileSync(f));
const crop = (p, x, y, w, h) => { const o = new PNG({ width: w, height: h }); PNG.bitblt(p, o, x, y, w, h, 0, 0); return o; };
const tile = id => { const t = tiles[id], s = sheets.find(q => q.id === t.sheet), ts = J('data/tilesets/' + s.pieces).tileSize || 32; return crop(rd('public/' + s.image), t.col * ts, t.row * ts, t.w * ts, t.h * ts); };
const L = (d, i) => .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
function edges(p) { const { width: w, height: h, data: d } = p, op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 100, out = new Uint8Array(w * h), st = [];
  const seed = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h && !out[y * w + x] && !op(x, y)) { out[y * w + x] = 1; st.push(x, y); } };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); } for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
  while (st.length) { const y = st.pop(), x = st.pop(); seed(x + 1, y); seed(x - 1, y); seed(x, y + 1); seed(x, y - 1); }
  const e = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (op(x, y)) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < w && Y < h && out[Y * w + X]) e[y * w + x] = 1; } return { e, op }; }
// cor de dentro: mediana (por luz) dos pixels a 2-3 px que não são borda nem linha escura
function inside(p, e, op, x, y, min) { const c = []; for (let r = 1; r <= 4 && c.length < 4; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const X = x + a, Y = y + b; if (!op(X, Y) || e[Y * p.width + X]) continue; const i = (Y * p.width + X) * 4; if (L(p.data, i) >= min) c.push(i); } c.sort((a, b) => L(p.data, a) - L(p.data, b)); return c.length ? c[c.length >> 1] : -1; }
// Regra (29/12): madeira 42% da cor de dentro (aparece sobre o piso de madeira); claro/branco vira cinza quente; o resto 50%.
function tone(r, g, b) { const M = Math.max(r, g, b), m = Math.min(r, g, b), l = .299 * r + .587 * g + .114 * b, sat = M ? (M - m) / M : 0; const h = M === m ? 0 : r === M ? ((g - b) / (M - m) * 60 + 360) % 360 : 180;
  if (l > 185 && sat < .22) { const v = l * .5; return [v * 1.03, v * .99, v * .97].map(Math.round); }
  const f = h >= 12 && h <= 48 && sat > .35 ? .42 : .5; return [r * f * 1.06, g * f * .96, b * f * .98].map(Math.round); }
function self(p) { const o = crop(p, 0, 0, p.width, p.height), { e, op } = edges(p); for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const i = (y * p.width + x) * 4; if (!e[y * p.width + x] || L(p.data, i) > 95) continue; const k = inside(p, e, op, x, y, 45); if (k < 0) continue; const c = tone(p.data[k], p.data[k + 1], p.data[k + 2]); for (let q = 0; q < 3; q++) o.data[i + q] = Math.min(255, c[q]); } return o; }
module.exports = { crop, tile, rd, L, edges, inside, tone, self };
