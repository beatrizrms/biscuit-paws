import { describe, expect, it } from 'vitest';
import { halvePixelArt } from '../../src/core/pixelArt';

const O = [120, 70, 40, 255], F = [240, 180, 110, 255], N = [0, 0, 0, 0];
const img = (...px: number[][]) => new Uint8ClampedArray(px.flat());

describe('halvePixelArt', () => {
  it('na borda do desenho, fica a cor do contorno, sem misturar com a de dentro', () => {
    expect([...halvePixelArt(img(N, O, O, F), 2, 2)]).toEqual(O);
  });
  it('contorno em meio bloco ganha; um pixel escuro sozinho no meio entra na média', () => {
    expect([...halvePixelArt(img(O, O, F, F), 2, 2)]).toEqual(O);
    expect(halvePixelArt(img(O, F, F, F), 2, 2)[0]).toBe(210);
  });
  it('a transparência é sim ou não', () => {
    expect([...halvePixelArt(img(N, N, N, F), 2, 2)]).toEqual(N);
    expect(halvePixelArt(img(N, N, F, F), 2, 2)[3]).toBe(255);
  });
});
