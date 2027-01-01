// Aumenta uma peça em 4/3 sem pixel esticado: dobra duas vezes refazendo as bordas em diagonal (Scale2x) e volta para a
// grade da arte pela cor mais frequente de cada bloco de 3 x 3.
import { PNG } from 'pngjs';

const pixels = (png: PNG) => new Uint32Array(Uint8Array.from(png.data).buffer);

function scale2x(src: Uint32Array, w: number, h: number): Uint32Array {
  const out = new Uint32Array(w * h * 4);
  const at = (x: number, y: number) => src[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = at(x, y), b = at(x, y - 1), d = at(x - 1, y), f = at(x + 1, y), k = at(x, y + 1);
    const cut = b !== k && d !== f;
    const i = y * 2 * (w * 2) + x * 2;
    out[i] = cut && d === b ? d : e;
    out[i + 1] = cut && b === f ? f : e;
    out[i + w * 2] = cut && d === k ? d : e;
    out[i + w * 2 + 1] = cut && k === f ? f : e;
  }
  return out;
}

export function growFourThirds(png: PNG): PNG {
  const clean = PNG.sync.read(PNG.sync.write(png));
  for (let i = 0; i < clean.data.length; i += 4) if (clean.data[i + 3]! < 128) clean.data.fill(0, i, i + 4);
  const big = scale2x(scale2x(pixels(clean), png.width, png.height), png.width * 2, png.height * 2);
  const W = png.width * 4;
  const out = new PNG({ width: Math.floor(W / 3), height: Math.floor((png.height * 4) / 3) });
  const to = new Uint32Array(out.width * out.height);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const count = new Map<number, number>();
    let best = big[(y * 3 + 1) * W + x * 3 + 1]!;
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) {
      const c = big[(y * 3 + dy) * W + x * 3 + dx]!;
      count.set(c, (count.get(c) ?? 0) + 1);
    }
    // No empate, a cor do meio do bloco.
    for (const [c, n] of count) if (n > count.get(best)!) best = c;
    to[y * out.width + x] = best;
  }
  out.data = Buffer.from(to.buffer);
  return out;
}
