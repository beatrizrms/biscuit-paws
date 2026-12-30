// O desenho da neve por cima de uma peça (a regra e os pixels são do núcleo: src/core/snowCap.ts). Sem Phaser: o
// mundo e o editor de cena (tools/scene-editor) usam a mesma função.
import type { MapSprite } from '../core/map';
import { snowCapDepth, snowCapPixels } from '../core/snowCap';

export interface SnowCapCells {
  /** Linha do mapa onde a peça desenhada começa (com a parte que sobe acima dela). */
  top: number;
  cols: number;
  rows: number;
  /** As células da peça a partir do canto dela. */
  cells: { x: number; y: number; frame: number; flipX: boolean }[];
}

/** As células de uma peça (as sprites dela), a partir da coluna `col`. */
export function snowCapCells(parts: readonly MapSprite[], col: number): SnowCapCells {
  const top = Math.min(...parts.map((p) => p.row));
  return {
    top,
    cols: Math.max(...parts.map((p) => p.col)) - col + 1,
    rows: Math.max(...parts.map((p) => p.row)) - top + 1,
    cells: parts.map((p) => ({ x: p.col - col, y: p.row - top, frame: p.frame, flipX: !!p.flipX })),
  };
}

/** Monta o desenho da peça e devolve só a neve dele. `frameAt`: a imagem e o canto de um quadro da folha. */
export function snowCapCanvas(s: SnowCapCells, cell: number, resolution: number, frameAt: (frame: number) => { image: CanvasImageSource; x: number; y: number } | null): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = s.cols * cell;
  canvas.height = s.rows * cell;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  for (const p of s.cells) {
    const f = frameAt(p.frame);
    if (!f) continue;
    ctx.save();
    ctx.translate(p.x * cell + (p.flipX ? cell : 0), p.y * cell);
    if (p.flipX) ctx.scale(-1, 1);
    ctx.drawImage(f.image, f.x, f.y, cell, cell, 0, 0, cell, cell);
    ctx.restore();
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const snow = snowCapPixels(pixels, canvas.width, canvas.height, snowCapDepth(canvas.height, resolution), s.cells[0]!.frame + 1);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const image = ctx.createImageData(canvas.width, canvas.height);
  image.data.set(snow);
  ctx.putImageData(image, 0, 0);
  return canvas;
}
