import { describe, expect, it } from 'vitest';
import { assignBenchSpots } from '../../src/core/benchSpots';
import type { Cell } from '../../src/core/map';

const bench = (x: number, y = 0) => [18, 46].map((dx) => ({ x: x + dx, y: y + 70, base: y + 64 }));
const xs = (people: [string, Cell][], benches: ReturnType<typeof bench>[]) => Object.fromEntries([...assignBenchSpots(people.map(([id, at]) => ({ id, at })), benches, 32)].map(([id, s]) => [id, s.x]));

describe('lugares dos bancos', () => {
  it('dois no mesmo banco: um em cada lugar, em qualquer ajuste fino e em qualquer ordem', () => {
    for (let nudge = -48; nudge <= 48; nudge += 4) {
      const want = { a: 160 + nudge + 18, b: 160 + nudge + 46 };
      expect(xs([['a', [5, 1]], ['b', [6, 1]]], [bench(160 + nudge)])).toEqual(want);
      expect(xs([['b', [6, 1]], ['a', [5, 1]]], [bench(160 + nudge)])).toEqual(want);
    }
  });

  it('um só: o lugar mais perto; cada um no banco dele', () => {
    expect(xs([['a', [6, 1]]], [bench(160)])).toEqual({ a: 206 });
    expect(xs([['a', [5, 1]], ['b', [12, 1]]], [bench(160), bench(384)])).toEqual({ a: 178, b: 402 });
  });

  it('banco cheio (ela já está num lugar): sobra gente, ninguém divide o lugar', () => {
    expect(xs([['a', [5, 1]], ['b', [6, 1]]], [[bench(160)[1]!]])).toEqual({ a: 206 });
    expect(xs([['a', [5, 1]]], [])).toEqual({});
  });
});
