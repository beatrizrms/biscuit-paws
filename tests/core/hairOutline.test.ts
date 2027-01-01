// Contorno do cabelo numa luz só (scripts/art/hair-outline.ts, decisão 405).
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { innerLight, liftOutline } from '../../scripts/art/hair-outline';

/** Quadrado de 6 x 6 com miolo claro, borda quase preta e um ponto escuro no meio. */
function hair(): PNG {
  const p = new PNG({ width: 10, height: 10 });
  for (let y = 2; y < 8; y++)
    for (let x = 2; x < 8; x++) {
      const dark = x === 2 || y === 2 || x === 7 || y === 7 || (x === 4 && y === 4);
      p.data.set(dark ? [44, 28, 17, 255] : [176, 112, 67, 255], (y * 10 + x) * 4);
    }
  return p;
}
const at = (p: PNG, x: number, y: number) => [...p.data.subarray((y * 10 + x) * 4, (y * 10 + x) * 4 + 4)];

describe('contorno do cabelo', () => {
  it('clareia só a borda, e não mexe no original nem no fundo', () => {
    const p = hair(), before = Buffer.from(p.data);
    const out = liftOutline(p, 60);
    expect(0.3 * at(out, 2, 2)[0]! + 0.59 * at(out, 2, 2)[1]! + 0.11 * at(out, 2, 2)[2]!).toBeCloseTo(60, 0);
    expect(at(out, 4, 4)).toEqual([44, 28, 17, 255]);
    expect(at(out, 5, 5)).toEqual([176, 112, 67, 255]);
    expect(at(out, 0, 0)).toEqual([0, 0, 0, 0]);
    expect(p.data.equals(before)).toBe(true);
  });

  it('borda que já é mais clara que o limite fica igual', () => {
    expect(liftOutline(hair(), 10).data.equals(hair().data)).toBe(true);
  });

  it('a luz média ignora a borda', () => {
    expect(innerLight(hair())).toBeGreaterThan(110);
  });
});
