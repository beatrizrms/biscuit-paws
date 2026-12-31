// Quem senta em qual lugar dos bancos do mapa. A turma inteira é resolvida de uma vez: escolhendo um por um, dois
// vizinhos podiam ficar com o mesmo canto do banco quando o editor de cena o tirava da grade (decisão 358).
import type { Cell } from './map';

export interface BenchSpot {
  /** O meio dos pés, em px do mapa. */
  x: number;
  y: number;
  /** A base do banco (px): quem senta é desenhado na frente dela. */
  base: number;
}

/**
 * Cada pessoa no banco mais perto da célula dela, um lugar para cada, sem cruzar (quem está à esquerda fica à esquerda).
 * Quem não tem lugar (banco cheio) não entra no resultado. Os lugares de um banco vêm em fila (por x ou por y).
 */
export function assignBenchSpots(sitters: readonly { id: string; at: Cell }[], benches: readonly (readonly BenchSpot[])[], tileSize: number): Map<string, BenchSpot> {
  const px = (at: Cell) => ({ x: (at[0] + 0.5) * tileSize, y: (at[1] + 1) * tileSize });
  const far = (at: Cell, s: BenchSpot) => Math.hypot(px(at).x - s.x, px(at).y - s.y);
  const out = new Map<string, BenchSpot>();
  const groups = benches.map(() => [] as { id: string; at: Cell }[]);
  for (const s of sitters) {
    let best = -1;
    let dist = Infinity;
    benches.forEach((spots, i) => spots.forEach((spot) => {
      if (far(s.at, spot) < dist) [best, dist] = [i, far(s.at, spot)];
    }));
    if (best >= 0) groups[best]!.push(s);
  }
  groups.forEach((group, i) => {
    const spots = [...benches[i]!].sort((a, b) => a.x - b.x || a.y - b.y);
    const people = group.slice(0, spots.length).sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]);
    let from = 0;
    people.forEach((p, n) => {
      // Deixa lugar à direita para quem ainda falta.
      const options = spots.slice(from, spots.length - (people.length - 1 - n));
      const pick = options.reduce((a, b) => (far(p.at, b) < far(p.at, a) ? b : a));
      from = spots.indexOf(pick) + 1;
      out.set(p.id, pick);
    });
  });
  return out;
}
