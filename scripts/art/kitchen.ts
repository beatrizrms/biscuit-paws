// npx tsx scripts/art/kitchen.ts [--preview <png>]
// Balcão de madeira no estilo novo (decisão 051), no tamanho e na ordem da folha antiga (data/tilesets.json). A cafeteira,
// os equipamentos e a pia do jogo são do PixelLab (scripts/import-pixellab.ts).
import { Canvas, preview, writeWithBackup } from './lib';
import { counter } from './parts';

// ---------- montagem ----------
const out: [string, Canvas][] = [];
{
  const c = new Canvas(96, 32);
  ([[true, false], [false, false], [false, true]] as const).forEach(([l, r], i) => { const p = new Canvas(32, 32); counter(p, l, r); p.outline(); c.blit(p, i * 32, 0); });
  out.push(['public/assets/objects/furniture/tile_counter_wood.png', c]);
}

for (const [path, c] of out) writeWithBackup(c, path);
const i = process.argv.indexOf('--preview');
if (i > 0 && process.argv[i + 1]) {
  const W = Math.max(...out.map(([, c]) => c.w));
  const H = out.reduce((a, [, c]) => a + c.h + 4, 0);
  const all = new Canvas(W, H);
  let y = 0;
  for (const [, c] of out) { all.blit(c, 0, y); y += c.h + 4; }
  preview(all, 3, process.argv[i + 1]!);
}
console.log(`✓ fase 2: ${out.length} folhas no estilo novo`);
