// Escreve os letreiros na imagem das fachadas (mapa: signs). O jogo faz isso uma vez, ao abrir, e tudo que mostra a
// fachada sai com ele (a rua, o menu, a virada da estação); o editor de cena refaz a cada mudança.
import { signCells, type MapSign } from '../core/signs';

export function drawSign(ctx: CanvasRenderingContext2D, sign: MapSign, x: number, y: number): void {
  for (const c of signCells(sign.text, sign.size)) {
    ctx.fillStyle = `rgb(${(c.shadow ? sign.shadow : sign.ink).join(',')})`;
    ctx.fillRect(x + c.x, y + c.y, sign.size, sign.size);
  }
}

/** Cópia da folha com os letreiros. */
export function sheetWithSigns(image: HTMLImageElement, list: readonly { sign: MapSign; x: number; y: number }[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  for (const { sign, x, y } of list) drawSign(ctx, sign, x, y);
  return canvas;
}
