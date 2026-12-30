// npm run outline: contorno da cor da peça (art/self-outline.ts) nas folhas que têm ajustes à mão e que o import do
// PixelLab não pode refazer. Parte sempre da original guardada em assets/_pixellab/_contorno_original/ (fora do Git).
// Se a folha do jogo foi editada depois da última vez, o script para, para não apagar o ajuste.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { selfOutline } from './art/self-outline';

const KEEP = 'assets/_pixellab/_contorno_original';
const SHEETS = [
  {
    image: 'public/assets/objects/pixellab/tile_pixellab_provisorios.png', pieces: 'data/tilesets/pixellab_provisorios.json',
    only: ['ph_litter_box', 'ph_fair_sign', 'ph_fair_bunting', 'ph_fair_balloons', 'ph_fair_table', 'ph_pantry_cabinet', 'ph_fair_setup',
      'ph_window_open', 'ph_window_branches', 'ph_back_door', 'ph_padlock', 'dirt_lencol_sobre_movel'],
  },
  { image: 'public/assets/objects/pixellab/tile_pixellab_cheios.png', pieces: 'data/tilesets/pixellab_cheios.json' },
] as { image: string; pieces: string; only?: string[] }[];

mkdirSync(KEEP, { recursive: true });
for (const s of SHEETS) {
  const file = s.image.replace(/^.*\//, ''), original = `${KEEP}/${file}`, last = `${KEEP}/ultima_${file}`;
  if (!existsSync(original)) copyFileSync(s.image, original);
  else if (!existsSync(last) || !readFileSync(last).equals(readFileSync(s.image))) {
    console.error(`✗ ${s.image} mudou depois do último contorno. Leve o ajuste para ${original} e rode de novo.`);
    process.exitCode = 1;
    continue;
  }
  const png = PNG.sync.read(readFileSync(original));
  const meta = JSON.parse(readFileSync(s.pieces, 'utf8')) as { tileSize: number; pieces: Record<string, { col: number; row: number; w_tiles: number; h_tiles: number }> };
  const T = meta.tileSize;
  let n = 0;
  for (const [name, p] of Object.entries(meta.pieces)) {
    if (!s.only || s.only.includes(name)) n += selfOutline(png, p.col * T, p.row * T, p.w_tiles * T, p.h_tiles * T);
  }
  writeFileSync(s.image, PNG.sync.write(png));
  copyFileSync(s.image, last);
  console.log(`${s.image}: ${n} px de contorno`);
}
