import { describe, expect, it } from 'vitest';
import { playerBlockBoxes, solidBoxes, solidGrid } from '../../src/core/map';
import { plantBoxes } from '../../src/core/scenery';
import { loadContent } from './content';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';

const content = loadContent();
// O café com os móveis de sempre (a pia e o armário da despensa são móveis dela).
const cafe = new GameSession(content, newGameState(0, 'map.cafe_main')).mapData('map.cafe_main');
const ts = cafe.tileSize;

describe('colisão em pixels', () => {
  const at: [number, number] = [8, 6];
  const room = { ...cafe, objects: [{ id: 'placed.t', tile: 'table_square', at }] };
  const boxOf = (boxes: ReturnType<typeof solidBoxes>, [c, r]: [number, number]) => boxes.find((b) => b.x === c * ts && b.y + b.h === (r + 1) * ts && b.w === ts);

  it('a base dos móveis só bloqueia a parte de baixo da célula; a grade de células continua inteira', () => {
    const base: [number, number] = [at[0], at[1] + content.catalog.tiles.table_square!.h - 1];
    expect(solidGrid(room, content.catalog)[base[1]]![base[0]]).toBe(true);
    expect(boxOf(solidBoxes(room, content.catalog, 0.5), base)!.h).toBe(ts / 2);
    expect(boxOf(solidBoxes(room, content.catalog, 1), base)!.h).toBe(ts);
  });

  it('encostado na parede ou em outro móvel, não sobra um vão por onde passar', () => {
    const pair = { ...room, objects: [...room.objects, { id: 'placed.u', tile: 'table_square', at: [8, 6 + content.catalog.tiles.table_square!.h] as [number, number] }] };
    const h = content.catalog.tiles.table_square!.h;
    expect(boxOf(solidBoxes(pair, content.catalog, 0.5), [8, 6 + 2 * h - 1])!.h).toBe(h === 1 ? ts : ts / 2);
    const wall = { ...room, objects: [{ id: 'placed.w', tile: 'table_square', at: [8, 3] as [number, number] }] };
    if (h === 1) expect(boxOf(solidBoxes(wall, content.catalog, 0.5), [8, 3])!.h).toBe(ts);
  });
});

describe('potes e caminhas: só a personagem não atravessa', () => {
  it('peça não sólida da lista vira caixa na base da célula; fora da lista, nada; e não entra na colisão comum', () => {
    const map = { ...cafe, objects: [{ id: 'placed.b', tile: 'food_bowl', at: [5, 6] as [number, number] }, { id: 'placed.r', tile: 'floor_rug', at: [8, 6] as [number, number] }] };
    const boxes = playerBlockBoxes(map, content.catalog, content.world.playerBlockTiles ?? [], 0.5);
    expect(boxes).toEqual([{ x: 5 * ts, y: 7 * ts - ts / 2, w: ts, h: ts / 2 }]);
    expect(solidBoxes(map, content.catalog, 0.5).some((b) => b.x === 5 * ts && b.y >= 6 * ts && b.y < 7 * ts)).toBe(false);
  });
});


describe('arte deslocada (shiftX)', () => {
  it('a colisão do móvel anda junto com o desenho (as pontas das prateleiras do mercado)', () => {
    const market = new GameSession(content, newGameState(0, 'map.cafe_main')).mapData('map.market');
    const ts = market.tileSize;
    const ponta = market.objects.find((o) => o.id === 'obj.market_corredor_1_ponta')!;
    const boxes = solidBoxes(market, content.catalog, 0.5);
    const [c, r] = ponta.at;
    expect(boxes.some((b) => b.x === c * ts + ponta.shiftX! && b.y >= r * ts && b.y < (r + 1) * ts)).toBe(true);
    expect(boxes.some((b) => b.x === c * ts && b.y >= r * ts && b.y < (r + 1) * ts)).toBe(false);
  });
});

describe('sem brechas: ela não entra no meio dos móveis nem das moitas', () => {
  const world = content.world;
  const boxesOf = (id: string) => {
    const map = new GameSession(content, newGameState(0, 'map.cafe_main')).mapData(id);
    const plants = content.scenery.maps[id] ? plantBoxes(map, content.catalog, content.scenery.maps[id]!, 'winter') : [];
    return { map, boxes: [...solidBoxes(map, content.catalog, world.objectBaseDepth, world.deepBaseTiles), ...plants] };
  };
  /** O corpo dela (16 x 10, pés em x, y) cabe ali? */
  const fits = (boxes: { x: number; y: number; w: number; h: number }[], x: number, y: number) =>
    !boxes.some((b) => x - 8 < b.x + b.w && x + 8 > b.x && y - 10 < b.y + b.h && y > b.y);

  it('a banca corrida da lateral do mercado é uma peça só (sem vão entre os pedaços)', () => {
    const { map, boxes } = boxesOf('map.market');
    const stand = map.objects.filter((o) => o.tile.startsWith('market_banca_corrida'));
    expect(stand.length).toBeGreaterThan(3);
    const [top, bottom] = [Math.min(...stand.map((o) => o.at[1])), Math.max(...stand.map((o) => o.at[1])) + 1];
    const x = (stand[0]!.at[0] + 0.5) * 32;
    for (let y = (top + 1) * 32; y <= bottom * 32; y++) expect(fits(boxes, x, y)).toBe(false);
  });

  it('as bancas de frutas fecham quase a célula toda', () => {
    const { map, boxes } = boxesOf('map.market');
    const b = map.objects.find((o) => o.tile === 'market_banca_a')!;
    const base = (b.at[1] + 1) * 32 + (b.nudge?.[1] ?? 0);
    expect(fits(boxes, (b.at[0] + 1.5) * 32, base - 20)).toBe(false);
  });

  it('as moitas da praça fecham o caminho; as que cedem o lugar e as miúdas, não', () => {
    const { map } = boxesOf('map.praca');
    const cfg = content.scenery.maps['map.praca']!;
    const solid = cfg.plants.filter((p) => content.catalog.tiles[p.tile]!.solid && !p.yields);
    expect(plantBoxes(map, content.catalog, cfg, 'winter').length).toBe(solid.length);
  });

  it('tudo o que dava para alcançar continua alcançável: portas e pontos de interação', () => {
    for (const id of Object.keys(content.maps)) {
      const { map, boxes } = boxesOf(id);
      const [W, H] = [map.size.cols * 32, map.size.rows * 32];
      const flood = (bs: typeof boxes) => {
        const seen = new Set<number>();
        const key = (x: number, y: number) => y * 10_000 + x;
        const [sx, sy] = [map.spawn.player[0] * 32 + 16, map.spawn.player[1] * 32 + 28];
        const queue = [[sx, sy]];
        seen.add(key(sx, sy));
        while (queue.length) {
          const [x, y] = queue.pop()!;
          for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) {
            const [nx, ny] = [x! + dx!, y! + dy!];
            if (nx < 8 || ny < 10 || nx > W - 8 || ny > H || seen.has(key(nx, ny)) || !fits(bs, nx, ny)) continue;
            seen.add(key(nx, ny));
            queue.push([nx, ny]);
          }
        }
        const cells = new Set<string>();
        for (const k of seen) cells.add(`${Math.floor((k % 10_000) / 32)},${Math.floor((Math.floor(k / 10_000) - 1) / 32)}`);
        return cells;
      };
      const [before, after] = [flood(solidBoxes(map, content.catalog, 1)), flood(boxes)];
      const near = (cells: Set<string>, [c, r]: readonly number[], reach: number) => {
        for (let y = r! - reach; y <= r! + reach; y++) for (let x = c! - reach; x <= c! + reach; x++) if (cells.has(`${x},${y}`)) return true;
        return false;
      };
      for (const d of map.doors ?? []) if (near(before, d.at, 1)) expect(near(after, d.at, 1), `${id} ${d.id}`).toBe(true);
      for (const i of map.interactions ?? []) if (near(before, i.at, 1)) expect(near(after, i.at, 1), `${id} ${i.id}`).toBe(true);
    }
  });
});
