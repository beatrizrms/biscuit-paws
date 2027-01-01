// Contorno do cabelo numa luz só (decisão 405): os pedaços quase pretos da borda sobem até a proporção pedida da luz média
// do cabelo. Só a borda do desenho muda; as mechas e as sombras de dentro ficam como estão.
import { PNG } from 'pngjs';

const lum = (d: Uint8Array, i: number) => 0.3 * d[i]! + 0.59 * d[i + 1]! + 0.11 * d[i + 2]!;

const isEdge = (p: PNG, x: number, y: number) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
    const X = x + dx!, Y = y + dy!;
    return X < 0 || Y < 0 || X >= p.width || Y >= p.height || p.data[(Y * p.width + X) * 4 + 3]! < 128;
  });

/** Luz média (0 a 255) do miolo do cabelo, sem a borda. */
export function innerLight(p: PNG): number {
  let sum = 0, n = 0;
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const i = (y * p.width + x) * 4;
      if (p.data[i + 3]! < 128 || isEdge(p, x, y)) continue;
      sum += lum(p.data, i);
      n++;
    }
  return n ? sum / n : 0;
}

/** Cópia da folha com a borda clareada até `floor` (0 a 255), no mesmo tom de cada pixel. */
export function liftOutline(p: PNG, floor: number): PNG {
  const out = new PNG({ width: p.width, height: p.height });
  p.data.copy(out.data);
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const i = (y * p.width + x) * 4;
      const l = lum(p.data, i);
      if (p.data[i + 3]! < 128 || l <= 0 || l >= floor || !isEdge(p, x, y)) continue;
      for (let k = 0; k < 3; k++) out.data[i + k] = Math.min(255, Math.round((p.data[i + k]! * floor) / l));
    }
  return out;
}
