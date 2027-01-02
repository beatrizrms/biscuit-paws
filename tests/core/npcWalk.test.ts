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

  it.each(['npc.customer_04', 'npc.builder', 'npc.fernanda', 'npc.jacque', 'npc.neusa'])('%s dá o passo no mesmo tempo em todas as direções', (id) => {
    const redone = all.find((n) => n.id === id)!;
    for (const dir of ['down', 'left', 'right', 'up'] as const) {
      expect(walkFrameCount(redone, dir) / walkFrameRate(redone, dir)).toBeCloseTo(redone.walkSeconds!);
    }
  });

  it('o Tião trabalha na obra numa cena só: começa e termina em pé, com o martelo, e usa todos os quadros', () => {
    const tiao = all.find((n) => n.id === 'npc.builder')!;
    const scene = tiao.extras.martelando!;
    expect(scene.at(-1)).toBe(32); // em pé com o martelo: emenda com a volta seguinte
    expect(new Set(scene).size).toBe(24);
    // No conserto de equipamento, só martela: nenhum quadro da cena com o rolo.
    expect(tiao.extras.consertando!.filter((f) => scene.includes(f))).toEqual([]);
    expect(Math.min(...scene)).toBeGreaterThanOrEqual(4 * tiao.columns); // nunca um quadro da caminhada
  });

  it('avisa quando os quadros não cabem na folha ou a duração é inválida', () => {
    expect(all.flatMap(validateNpcWalk)).toEqual([]);
    expect(validateNpcWalk({ ...redone, columns: 5 })).toHaveLength(4);
    const jacque = all.find((n) => n.id === 'npc.jacque')!; // 6 quadros a partir da coluna 1, em 8 colunas
    expect(validateNpcWalk({ ...jacque, walkFrom: 2 })).toEqual([]);
    expect(validateNpcWalk({ ...jacque, walkFrom: 3 })).toHaveLength(4);
    expect(validateNpcWalk({ ...redone, walkSeconds: 0 })).toHaveLength(1);
  });
});
