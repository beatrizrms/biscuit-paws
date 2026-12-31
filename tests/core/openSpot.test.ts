import { describe, expect, it } from 'vitest';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { validateMap, type Cell } from '../../src/core/map';
import { loadContent } from './content';

describe('peça da cena no lugar de alguém', () => {
  it('gato que aparece, caixas do correio e vizinho parado ficam ao lado; sem peça, nos lugares de sempre', () => {
    const plain = loadContent();
    const street = plain.maps['map.street']!;
    const arrival = plain.arrivals.arrivals.find((a) => a.id === 'arr.hurt_cat')!;
    const at = arrival.place.at as Cell;
    const door = plain.delivery.door.at as Cell;
    const start = (objects: typeof street.objects) => {
      const maps = { ...plain.maps, 'map.street': { ...street, objects, npcs: [{ npc: 'npc.neusa', at: [30, 9] as Cell }] } };
      const content = { ...plain, maps };
      const state = newGameState(100, 'map.cafe_main');
      const s = new GameSession(content, state);
      s.enter('map.street');
      state.arrivals.active = { id: arrival.id, catId: Object.keys(content.cats)[0]!, condition: 'injured', step: 0, startedOn: 1 };
      return s;
    };
    const walls = street.objects.filter((o) => plain.catalog.tiles[o.tile]!.layer === 'wall');
    const free = start(walls);
    expect(free.arrivals.active()!.def.place.at).toEqual(at);
    expect(free.deliveryDoor()).toEqual(door);
    const pot = (c: Cell, i: number) => ({ id: `obj.t${i}`, tile: 'prop_vaso_planta', at: [c[0], c[1] + 1 - plain.catalog.tiles.prop_vaso_planta!.h] as Cell });
    const full = start([...walls, ...[at, door, [30, 9] as Cell].map(pot)]);
    const map = full.mapData('map.street');
    expect(validateMap(map, plain.catalog)).toEqual([]);
    for (const [now, old] of [[full.arrivals.active()!.def.place.at!, at], [full.deliveryDoor(), door], [map.npcs![0]!.at, [30, 9]]] as [Cell, Cell][]) {
      expect(now).not.toEqual(old);
      expect(Math.max(Math.abs(now[0] - old[0]), Math.abs(now[1] - old[1]))).toBe(1);
    }
  });
});
