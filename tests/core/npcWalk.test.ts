import { describe, expect, it } from 'vitest';
import npcs from '../../data/npcs.json';
import { validateNpcWalk, walkFrameCount, walkFrameRate, type NpcDef } from '../../src/core/script';

const all = npcs.npcs as unknown as NpcDef[];
const old = all.find((n) => n.id === 'npc.customer_01')!;
const redone = all.find((n) => n.id === 'npc.customer_04')!;

describe('caminhada dos NPCs', () => {
  it('sem walkFrames: 4 quadros no fps da folha', () => {
    expect(walkFrameCount(old, 'down')).toBe(4);
    expect(walkFrameRate(old, 'down')).toBe(old.fps);
  });

  it('a cliente 04 dá o passo no mesmo tempo em todas as direções', () => {
    for (const dir of ['down', 'left', 'right', 'up'] as const) {
      expect(walkFrameCount(redone, dir) / walkFrameRate(redone, dir)).toBeCloseTo(redone.walkSeconds!);
    }
  });

  it('avisa quando os quadros não cabem na folha ou a duração é inválida', () => {
    expect(all.flatMap(validateNpcWalk)).toEqual([]);
    expect(validateNpcWalk({ ...redone, columns: 5 })).toHaveLength(4);
    expect(validateNpcWalk({ ...redone, walkSeconds: 0 })).toHaveLength(1);
  });
});
