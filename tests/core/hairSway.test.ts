// Balanço do cabelo ao andar (scripts/art/hair-sway.ts, decisão 403).
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { swayHair } from '../../scripts/art/hair-sway';

const DIRS = ['south', 'west', 'east', 'north', 'south-west', 'south-east', 'north-west', 'north-east'];

/** Cabelo de teste: 40 px de largura, do topo (linha 5) até `bottom`, com faixas claras e escuras. */
function hair(bottom: number): PNG {
  const p = new PNG({ width: 80, height: 100 });
  for (let y = 5; y <= bottom; y++) for (let x = 20; x < 60; x++) p.data.set([x % 8 ? 150 : 60, 80, 40, 255], (y * 80 + x) * 4);
  return p;
}
const flip = (p: PNG) => {
  const out = new PNG({ width: p.width, height: p.height });
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) p.data.copy(out.data, (y * p.width + p.width - 1 - x) * 4, (y * p.width + x) * 4, (y * p.width + x + 1) * 4);
  return out;
};

describe('balanço do cabelo', () => {
  it('a cabeça fica igual em todos os quadros e as pontas se movem em todas as direções', () => {
    const src = hair(70);
    const headEnd = (5 + 30) * 80 * 4;
    for (const dir of DIRS) {
      const frames = Array.from({ length: 6 }, (_, f) => swayHair(src, dir, f, 6));
      for (const f of frames) expect(f.data.subarray(0, headEnd).equals(src.data.subarray(0, headEnd)), dir).toBe(true);
      expect(new Set(frames.map((f) => f.data.toString('base64'))).size, dir).toBeGreaterThan(2);
    }
  });

  it('cabelo até o queixo não muda', () => {
    const src = hair(36);
    for (const dir of DIRS) expect(swayHair(src, dir, 1, 6).data.equals(src.data), dir).toBe(true);
  });

  it('o lado esquerdo é o espelho do direito', () => {
    const src = hair(70);
    for (const [left, right] of [['west', 'east'], ['south-west', 'south-east'], ['north-west', 'north-east']] as const) {
      for (let f = 0; f < 6; f++) expect(swayHair(flip(src), left, f, 6).data.equals(flip(swayHair(src, right, f, 6)).data), `${left} ${f}`).toBe(true);
    }
  });
});
