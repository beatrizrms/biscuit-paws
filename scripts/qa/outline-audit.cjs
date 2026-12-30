// Estudo do contorno de toda a arte do jogo (só leitura). Uso: node scripts/qa/outline-audit.cjs [pasta de saída]
// Mede a borda de fora de cada peça (mesma regra do outlinePass de import-pixellab.ts) e diz a cor dela.
const { PNG } = require('pngjs'), fs = require('fs'), path = require('path');
const OUT = process.argv[2] || 'test-results/contorno'; fs.mkdirSync(OUT, { recursive: true });
const J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const cache = {}; const load = f => (cache[f] ??= fs.existsSync(f) ? PNG.sync.read(fs.readFileSync(f)) : null);
const crop = (p, x, y, w, h) => { w = Math.min(w, p.width - x); h = Math.min(h, p.height - y); const o = new PNG({ width: w, height: h }); PNG.bitblt(p, o, x, y, w, h, 0, 0); return o; };
const cls = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), l = .3 * r + .59 * g + .11 * b;
  if (l >= 95) return 'claro'; if (M - m < 12) return l < 60 ? 'preto' : 'cinza';
  const h = r === M ? ((g - b) / (M - m) * 60 + 360) % 360 : g === M ? 120 + (b - r) / (M - m) * 60 : 240 + (r - g) / (M - m) * 60;
  return h < 50 || h >= 345 ? 'marrom' : h < 170 ? 'verde' : h < 260 ? 'azul' : 'vinho'; };
function measure(p) { // borda = opaco encostado (8 direções) no transparente de fora
  const { width: w, height: h, data: d } = p, op = (x, y) => d[(y * w + x) * 4 + 3] > 100, out = new Uint8Array(w * h), st = [];
  const seed = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h && !out[y * w + x] && !op(x, y)) { out[y * w + x] = 1; st.push(x, y); } };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); } for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
  while (st.length) { const y = st.pop(), x = st.pop(); seed(x + 1, y); seed(x - 1, y); seed(x, y + 1); seed(x, y - 1); }
  const k = {}, dark = [[], [], []]; let n = 0, opaque = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!op(x, y)) continue; opaque++; let e = false;
    for (let b = -1; b <= 1 && !e; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < w && Y < h && out[Y * w + X]) { e = true; break; } }
    if (!e) continue; n++; const i = (y * w + x) * 4, c = cls(d[i], d[i + 1], d[i + 2]); k[c] = (k[c] || 0) + 1; if (c !== 'claro') for (let q = 0; q < 3; q++) dark[q].push(d[i + q]); }
  const pct = {}; for (const c in k) pct[c] = Math.round(100 * k[c] / n);
  const med = dark.map(a => a.sort((x, y) => x - y)[a.length >> 1] ?? 0);
  return { n, opaque, pct, dark: 100 - (pct.claro || 0), color: '#' + med.map(v => v.toString(16).padStart(2, '0')).join('') }; }
const FREE = /^(snow_|dirt_|street_|spring_street|summer_street|autumn_street)|neve|poca|poça|folhas_secas|teia|mancha|rachadura|trilha|pegada|pegadas/i;
const PLANT = /plant|planta|arvore|arbusto|cacto|cactus|suculent|lirio|tulipa|lavanda|sebe|hera|samambaia|palmeira|oliveira|vaso|flor|grama|muda|galho|jardineira|tora|moita|folha|canteiro|trepadeira|pinheiro|horta|capim/i;
const pieces = [];
const add = (group, id, img, extra = {}) => { const m = measure(img); if (!m.opaque) return;
  const top = Object.entries(m.pct).filter(([c]) => c !== 'claro').sort((a, b) => b[1] - a[1])[0]?.[0];
  let status; if (m.n < 24) status = 'sem borda'; else if (m.dark < 50) status = 'claro'; else status = top;
  pieces.push({ group, id, status, ...m, w: img.width, h: img.height, ...extra, img }); };
const tiles = J('data/tiles.json').tiles || J('data/tiles.json'), sheets = J('data/tilesets.json').sheets, seen = new Set();
for (const id in tiles) { const t = tiles[id], s = sheets.find(q => q.id === t.sheet); if (!s) continue; const p = load('public/' + s.image); if (!p) continue;
  const f = 'data/tilesets/' + s.pieces, ts = fs.existsSync(f) ? J(f).tileSize || 32 : 32, key = [t.sheet, t.col, t.row, t.w, t.h].join(); if (seen.has(key)) continue; seen.add(key);
  add('mapa:' + t.sheet, id, crop(p, t.col * ts, t.row * ts, t.w * ts, t.h * ts), { layer: t.layer, free: t.layer === 'floor' || FREE.test(id), plant: PLANT.test(id), ts }); }
const icons = J('data/icons.json'); for (const id in icons.icons) { const c = icons.icons[id], s = c.sheet ? icons.sheets[c.sheet] : icons, ts = s.tileSize || 32, p = load('public/' + (c.image || s.image)); if (p && c.col !== undefined) add('ícones:' + (c.sheet || 'loja'), id, crop(p, c.col * ts, c.row * ts, ts, ts), { ts }); }
const refs = [...fs.readdirSync('data').filter(f => f.endsWith('.json') && f !== 'tiles.json').map(f => 'data/' + f)];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
const text = refs.concat(walk('src').filter(f => /\.(ts|css)$/.test(f))).map(f => fs.readFileSync(f, 'utf8')).join('\n');
const npcs = J('data/npcs.json').npcs, fw = Object.fromEntries(npcs.map(n => [n.sheet, n]));
for (const f of walk('public/assets')) { if (!f.endsWith('.png') || /_mask\.png$/.test(f)) continue; const rel = f.replace('public/', '');
  const m = rel.match(/assets\/(characters\/\w+|minigames|ui|objects\/(?:vehicles|tools|equipment|dishes)|objects\/pixellab\/robo|objects\/placeholders|fx|icons\/items|icons\/hand)/); if (!m || /tile_pixellab|tile_placeholders|_pixellab_eletro/.test(rel)) continue;
  const base = path.basename(f), used = text.includes(base) || text.includes(base.replace('.png', '')) || /player_mannequin/.test(rel); const p = load(f); if (!p) continue;
  const n = fw[rel]; add((/npcs|customers/.test(rel) ? (/portrait/.test(base) ? 'retratos' : 'NPCs') : m[1]) + (used ? '' : ' (sem uso)'), rel.replace('assets/', ''), p, { frame: n ? [n.frameWidth, n.frameHeight] : null }); }
const outlier = p => !(p.status === 'marrom' || p.status === 'sem borda' || p.free || (p.plant && p.status === 'verde'));
const by = {}; for (const p of pieces) (by[p.group] ??= []).push(p);
for (const g of Object.keys(by).sort()) { const c = {}; for (const p of by[g]) { const k = p.free ? 'livre' : p.plant && p.status === 'verde' ? 'planta' : p.status; c[k] = (c[k] || 0) + 1; } console.log(g.padEnd(42), String(by[g].length).padStart(4), JSON.stringify(c)); }
const outs = pieces.filter(outlier); console.log('TOTAL', pieces.length, 'fora (bruto)', outs.length);
fs.writeFileSync(OUT + '/medidas.json', JSON.stringify(pieces.map(({ img, ...r }) => ({ ...r, outlier: outlier(r) })), null, 1));
const uri = p => 'data:image/png;base64,' + PNG.sync.write(p.frame ? crop(p.img, 0, 0, ...p.frame) : p.img).toString('base64');
const og = {}; for (const p of outs) (og[p.group] ??= []).push(p);
fs.writeFileSync(OUT + '/fora.html', `<meta charset=utf8><style>body{background:#efe3cd;font:11px sans-serif;margin:8px;width:1500px}h3{margin:8px 0 2px}.g{display:flex;flex-wrap:wrap;gap:6px;align-items:end}.c{width:118px;overflow:hidden;text-align:center}img{max-width:116px;max-height:150px;image-rendering:pixelated}b{display:inline-block;width:10px;height:10px}</style>` + Object.entries(og).map(([g, l]) => `<section><h3>${g} (${l.length})</h3><div class=g>${l.map(p => `<div class=c><img src="${uri(p)}"><br>${p.id.split('/').pop()}<br><b style="background:${p.color}"></b> ${p.status} ${p.dark}%</div>`).join('')}</div></section>`).join(''));
