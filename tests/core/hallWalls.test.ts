import { describe, expect, it } from 'vitest';
import { resolveMap, validateMap } from '../../src/core/map';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();
const HOME = 'map.cafe_main';
function hall(repaired: boolean) {
  const state = newGameState(500, HOME, 10 * 60);
  if (repaired) {
    state.construction.repaired = ['inside'];
    Object.assign(state.finishes, content.construction.repairs.inside.finishes);
  }
  return new GameSession(content, state).mapData(HOME);
}

describe('paredes do salão (decisão 328)', () => {
  it('antes da reforma, tudo velho; depois do reparo interno, tudo novo, com o lambri sálvia', () => {
    const before = hall(false);
    expect(before.legend.R).toBe('wall_wainscot_sage_old');
    expect(before.trims!.every((t) => t.tile.endsWith('_old'))).toBe(true);
    const after = hall(true);
    expect(after.legend.R).toBe('wall_wainscot_sage');
    expect(after.legend.D).toBe('trim_divider');
    expect(after.trims!.some((t) => t.tile.endsWith('_old'))).toBe(false);
    // A passagem escondida do porão continua igual à divisória: não se entrega na reforma.
    expect(after.objects.find((o) => o.id === 'obj.door.back_room')?.tile).toBe('trim_divider');
  });

  it('a porta do quintal encosta no piso (a arte tem margem embaixo) e o cadeado desce junto', () => {
    for (const door of ['locked', 'open'] as const) {
      const state = newGameState(500, HOME, 10 * 60);
      state.doors['door.backyard'] = door;
      const map = new GameSession(content, state).mapData(HOME);
      const parts = resolveMap(map, content.catalog).sprites.filter((s) => s.obj?.startsWith('obj.door.backyard'));
      expect(parts).toHaveLength(door === 'locked' ? 3 : 2);
      expect(parts.every((s) => s.dy === -2)).toBe(true);
    }
  });

  it('os acabamentos são só desenho: não mudam onde dá para andar', () => {
    const map = hall(true);
    const { catalog } = content;
    expect(resolveMap(map, catalog).solid).toEqual(resolveMap({ ...map, trims: [] }, catalog).solid);
  });

  it('a parede de baixo tem só o topo (sem lambri), com o vão no capacho', () => {
    const map = hall(true);
    const below = resolveMap(map, content.catalog).sprites.filter((s) => s.row === 11);
    expect(below.some((s) => s.tile.includes('wainscot'))).toBe(false);
    const mat = map.objects.find((o) => o.id === 'obj.doormat')!;
    expect(below.find((s) => s.col === mat.at[0])?.tile).toBe('trim_sill');
  });

  it('o mapa inválido acusa acabamento sem tile e troca de tamanho diferente', () => {
    const errors = validateMap({ ...content.map, trims: [{ id: 'trim.x', tile: 'nope', at: [0, 0] }], renewed: { trim_pillar_old: 'trim_crown' } }, content.catalog);
    expect(errors.some((e) => e.includes('trim.x'))).toBe(true);
    expect(errors.some((e) => e.includes('trim_pillar_old') || e.includes('trim_crown'))).toBe(true);
  });
});
