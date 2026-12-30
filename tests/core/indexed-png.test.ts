import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { indexPixels, writeIndexed } from '../../scripts/art/indexed-png';

/** Imagem de `w` x `h` com `n` cores em sequência e o primeiro pixel transparente. */
function sample(w: number, h: number, n: number): PNG {
  const p = new PNG({ width: w, height: h });
  for (let i = 1; i < w * h; i++) p.data.set([(i % n) * 7, 255 - (i % n), i % n, 255], i * 4);
  return p;
}

describe('PNG com paleta (folhas da personagem por cor)', () => {
  it.each([1, 3, 12, 200])('%i cores: os pixels voltam iguais', (n) => {
    const p = sample(13, 21, n);
    expect(PNG.sync.read(writeIndexed(indexPixels(p))).data.equals(p.data)).toBe(true);
  });

  it('outra paleta muda só as cores; a transparência fica', () => {
    const ix = indexPixels(sample(5, 5, 2));
    const pal = new Uint8ClampedArray(ix.palette);
    for (let i = 4; i < pal.length; i += 4) pal.set([10, 20, 30], i);
    const out = PNG.sync.read(writeIndexed(ix, pal)).data;
    expect([...out.subarray(0, 4)]).toEqual([0, 0, 0, 0]);
    for (let i = 4; i < out.length; i += 4) expect([...out.subarray(i, i + 4)]).toEqual([10, 20, 30, 255]);
  });
});
