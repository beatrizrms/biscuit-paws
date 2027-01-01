import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mapInSeason } from '../../src/core/calendar';
import { openSpot } from '../../src/core/openSpot';
import { rawContent } from './content';
import { interactionsNear, reachableCells, resolveMap, solidGrid, solidRects, validateMap, type Cell, type MapData } from '../../src/core/map';
import { frameOf, getTile } from '../../src/core/tiles';
import { variantAt } from '../../src/core/map';
import { loadContent } from './content';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';

const content = loadContent();
const { catalog } = content;
const cafe = JSON.parse(readFileSync('data/maps/cafe_main.json', 'utf8')) as MapData;

/** Mapa mínimo 4x4: parede em cima, madeira embaixo. */
function tinyMap(objects: MapData['objects'] = []): MapData {
  return {
    schemaVersion: 1,
    id: 'map.test',
    tileSize: 32,
    size: { cols: 4, rows: 4 },
    legend: { P: 'wall_stripe_pink', M: 'floor_wood_a' },
    layers: { floor: ['....', 'MMMM', 'MMMM', 'MMMM'], walls: ['PPPP', '....', '....', '....'] },
    objects,
    spawn: { player: [0, 3] },
  };
}

describe('cafe_main.json', () => {
  it('é válido: salão 16 x 11 + quartinho e quintal à direita (44 x 11)', () => {
    expect(validateMap(cafe, catalog)).toEqual([]);
    expect(cafe.size).toEqual({ cols: 44, rows: 11 });
  });

  it('o salão é a loja velha e vazia: só paredes sólidas, a pia velha e o armário da cozinha no canto, nenhum móvel nem balcão', () => {
    // A pia e o armário são móveis dela (mudam de lugar), que todo café já tem.
    const { solid } = resolveMap(new GameSession(content, newGameState(0, 'map.cafe_main')).mapData('map.cafe_main'), catalog);
    const hall = solid.map((line) => line.slice(0, 16));
    for (let r = 0; r <= 2; r++) expect(hall[r]!.every(Boolean)).toBe(true);
    expect(hall[3]![0]).toBe(true); // a pia
    expect(hall[3]![1]).toBe(true); // o armário da cozinha (despensa)
    for (let r = 3; r < 11; r++) expect(hall[r]!.some((s, c) => s && !(r === 3 && c <= 1))).toBe(false);
    expect(new Set(cafe.objects.map((o) => o.tile))).toEqual(new Set(['window', 'doormat'])); // a entrada é embaixo, só o capacho
    for (const letter of ['P', 'R', 'X', 'M']) expect(cafe.legend[letter]!.endsWith('_old')).toBe(true);
  });

  it('pisos e paredes velhos usam variações, sempre as mesmas por célula', () => {
    const map = resolveMap(cafe, catalog);
    const floor = getTile(catalog, 'floor_concrete_old');
    const frames = new Set(map.sprites.filter((s) => s.tile === 'floor_concrete_old').map((s) => s.frame));
    expect(frames.size).toBeGreaterThan(1);
    expect(variantAt(floor, 5, 6)).toBe(variantAt(floor, 5, 6));
    expect(resolveMap(cafe, catalog).sprites).toEqual(map.sprites);
  });
});

describe('resolveMap', () => {
  it('expande uma peça de várias células em todas as suas células, com a mesma profundidade', () => {
    const map = resolveMap(tinyMap([{ id: 'obj.tree', tile: 'cat_tree', at: [1, 1] }]), catalog);
    const tree = map.sprites.filter((s) => s.tile === 'cat_tree');
    expect(tree).toHaveLength(6);
    const def = getTile(catalog, 'cat_tree');
    const cells = [0, 1, 2].flatMap((dy) => [0, 1].map((dx) => frameOf(catalog, def, dx, dy)));
    expect(tree.map((s) => s.frame).sort((a, b) => a - b)).toEqual(cells.sort((a, b) => a - b));
    expect(new Set(tree.map((s) => s.depth))).toEqual(new Set([(1 + 3) * 32])); // base da árvore inteira
  });

  it('peça espelhada (flipX): cada célula desenha a do lado oposto, virada', () => {
    const map = resolveMap(tinyMap([{ id: 'obj.tree', tile: 'cat_tree', at: [1, 1], flipX: true }]), catalog);
    const def = getTile(catalog, 'cat_tree');
    const left = map.sprites.find((s) => s.tile === 'cat_tree' && s.col === 1 && s.row === 1)!;
    const right = map.sprites.find((s) => s.tile === 'cat_tree' && s.col === 2 && s.row === 1)!;
    expect(left.frame).toBe(frameOf(catalog, def, 1, 0));
    expect(right.frame).toBe(frameOf(catalog, def, 0, 0));
    expect(left.flipX && right.flipX).toBe(true);
  });

  it('peça sólida bloqueia só a linha de baixo (decisão 010)', () => {
    const { solid } = resolveMap(tinyMap([{ id: 'obj.tree', tile: 'cat_tree', at: [1, 1] }]), catalog);
    expect(solid[1]).toEqual([false, false, false, false]);
    expect(solid[2]).toEqual([false, false, false, false]);
    expect(solid[3]).toEqual([false, true, true, false]);
  });

  it('arte acima da peça (rise) é desenhada na célula de cima, que continua livre', () => {
    const def = getTile(catalog, 'counter_register');
    expect(def.rise).toBe(1);
    const map = resolveMap(tinyMap([{ id: 'obj.caixa', tile: 'counter_register', at: [1, 2] }]), catalog);
    const caixa = map.sprites.filter((s) => s.tile === 'counter_register');
    expect(caixa.map((s) => [s.col, s.row, s.frame])).toEqual([
      [1, 1, frameOf(catalog, def, 0, -1)],
      [1, 2, frameOf(catalog, def, 0, 0)],
    ]);
    expect(caixa[0]!.depth).toBe(caixa[1]!.depth);
    expect(map.solid[1]![1]).toBe(false);
  });

  it('paredes são sólidas inteiras; peças não sólidas não bloqueiam', () => {
    const { solid } = resolveMap(tinyMap([{ id: 'obj.chair', tile: 'chair_front', at: [2, 2] }]), catalog);
    expect(solid[0]).toEqual([true, true, true, true]);
    expect(solid[2]![2]).toBe(false);
  });

  it('pisos, paredes e tapete ficam fora do y-sort', () => {
    const map = resolveMap(tinyMap([{ id: 'obj.rug', tile: 'floor_rug', at: [0, 1] }]), catalog);
    const depthOf = (tile: string) => map.sprites.find((s) => s.tile === tile)!.depth;
    expect(depthOf('floor_wood_a')).toBe(0);
    expect(depthOf('floor_rug')).toBe(0.5);
    expect(depthOf('wall_stripe_pink')).toBe(1);
  });

  it('lança erro com mapa inválido', () => {
    expect(() => resolveMap(tinyMap([{ id: 'obj.x', tile: 'nope', at: [0, 1] }]), catalog)).toThrow(/inexistente/);
  });
});

/** Superfícies para pintar: só o café tem. */
const surfaces: MapData['surfaces'] = [{ id: 'surface.x', kind: 'floor', legend: 'M', name: 'x' } as NonNullable<MapData['surfaces']>[number]];

describe('validateMap', () => {
  it('acusa linha com comprimento errado e letra fora da legenda', () => {
    const map = tinyMap();
    map.layers.floor[1] = 'MMM';
    map.layers.floor[2] = 'MMZM';
    const errors = validateMap(map, catalog).join('\n');
    expect(errors).toMatch(/linha 1 tem 3 caracteres/);
    expect(errors).toMatch(/"Z" não está na legenda/);
  });

  it('acusa objeto fora dos limites', () => {
    const errors = validateMap(tinyMap([{ id: 'obj.sofa', tile: 'sofa', at: [3, 2] }]), catalog);
    expect(errors.join()).toMatch(/sai do mapa/);
  });

  it('acusa objetos sobrepostos e ids repetidos', () => {
    const map = tinyMap([
      { id: 'obj.a', tile: 'sofa', at: [0, 2] },
      { id: 'obj.a', tile: 'table_round', at: [1, 2] },
    ]);
    const cafe = validateMap({ ...map, surfaces }, catalog).join('\n');
    expect(cafe).toMatch(/repetido/);
    expect(cafe).toMatch(/se sobrepõe/);
    // Fora do café, uma peça pode ficar por cima da outra; só não a mesma duas vezes no mesmo ponto.
    expect(validateMap(map, catalog).join()).not.toMatch(/se sobrepõe/);
    const twice = tinyMap([{ id: 'obj.a', tile: 'sofa', at: [0, 2] }, { id: 'obj.b', tile: 'sofa', at: [0, 2] }]);
    expect(validateMap(twice, catalog).join()).toMatch(/peça igual no mesmo ponto/);
  });

  it('permite tapete (piso) embaixo de móvel (objeto)', () => {
    const errors = validateMap(
      tinyMap([
        { id: 'obj.rug', tile: 'floor_rug', at: [0, 2] },
        { id: 'obj.table', tile: 'table_round', at: [1, 2] },
      ]),
      catalog,
    );
    expect(errors).toEqual([]);
  });

  it('acusa base sólida dentro da parede', () => {
    const errors = validateMap(tinyMap([{ id: 'obj.pot', tile: 'plant_pot', at: [1, 0] }]), catalog);
    expect(errors.join()).toMatch(/dentro de uma parede/);
  });

  it('acusa spawn em célula sólida', () => {
    const map = tinyMap([{ id: 'obj.pot', tile: 'plant_pot', at: [0, 3] }]);
    expect(validateMap({ ...map, surfaces }, catalog).join()).toMatch(/spawn .* sólida/);
    // Fora do café, ela começa ao lado da peça; na parede, não dá.
    expect(validateMap(map, catalog)).toEqual([]);
    expect(validateMap({ ...map, spawn: { player: [1, 0] } }, catalog).join()).toMatch(/spawn .* sólida/);
  });

  it('acusa tile de camada errada na grade', () => {
    const map = tinyMap();
    map.legend.M = 'wall_mint';
    expect(validateMap(map, catalog).join()).toMatch(/é da camada "wall"/);
  });
});

describe('solidRects', () => {
  it('junta células vizinhas da mesma linha', () => {
    expect(
      solidRects([
        [true, true, false, true],
        [false, false, false, false],
      ]),
    ).toEqual([
      { col: 0, row: 0, w: 2, h: 1 },
      { col: 3, row: 0, w: 1, h: 1 },
    ]);
  });
});

describe('reachableCells', () => {
  it('anda em 4 direções e não passa pela diagonal entre dois sólidos', () => {
    // Igual ao vaso + caixa de correio da rua: sólidos só se tocando na diagonal fecham a passagem.
    const solid = [
      [false, true, false],
      [false, false, true],
    ];
    const seen = reachableCells(solid, [2, 0]);
    expect(seen).toEqual([
      [false, false, true],
      [false, false, false],
    ]);
    expect(reachableCells(solid, [0, 0])[1]).toEqual([true, true, false]);
  });

  it('partindo de célula sólida, nada é alcançável', () => {
    expect(reachableCells([[true, false]], [0, 0])).toEqual([[false, false]]);
  });
});

describe('rua: a frente do café fica livre', () => {
  it('em todas as estações há lugar livre para os pacotes da entrega, o Tião na fachada e a chegada na rua', () => {
    const street = JSON.parse(readFileSync('data/maps/street.json', 'utf8')) as MapData;
    const delivery = JSON.parse(readFileSync('data/delivery.json', 'utf8')) as { door: { at: [number, number] } };
    const finishes = JSON.parse(readFileSync('data/finishes.json', 'utf8')) as { construction: { repairs: { outside: { site: { at: [number, number] } } } } };
    const keep = [delivery.door.at, finishes.construction.repairs.outside.site.at, street.spawn.player];
    // A rua é arrumada no editor de cena: com uma peça ali, quem usa o lugar fica no livre mais perto.
    const raw = rawContent();
    for (const season of raw.seasons.order) {
      const map = mapInSeason(raw.seasons, street, season, (n) => !!catalog.tiles[n]);
      const solid = solidGrid(map, catalog);
      for (const at of keep) {
        const [c, r] = openSpot(map, catalog, at);
        expect(solid[r]![c], `${season}: (${at.join()}) -> (${c},${r})`).toBe(false);
        expect(Math.max(Math.abs(c - at[0]), Math.abs(r - at[1]))).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe('mercado: prateleiras ao alcance', () => {
  const market = JSON.parse(readFileSync('data/maps/market.json', 'utf8')) as MapData;
  const solid = resolveMap(market, catalog).solid;
  const tagsAt = (feet: Cell) => interactionsNear({ interactions: market.interactions ?? [] }, [feet])
    .flatMap((i) => ('shelf' in i.action ? i.action.tags : []));
  const bancas = market.objects.filter((o) => o.tile.startsWith('market_banca_') && o.tile !== 'market_banca_plantas');

  it('a prateleira pet só alcança quem está na frente da gôndola, não de perto das frutas', () => {
    const fromPet: Cell[] = [];
    solid.forEach((line, r) => line.forEach((s, c) => !s && tagsAt([c, r]).includes('pet') && fromPet.push([c, r])));
    expect(fromPet).toEqual([[8, 3], [9, 3], [10, 3]]);
  });

  it('em volta de toda banca de frutas, o E alcança o hortifruti', () => {
    expect(bancas).toHaveLength(10);
    for (const b of bancas) {
      for (const at of [[b.at[0], b.at[1] - 1], [b.at[0], b.at[1] + 1], [b.at[0] - 1, b.at[1]]] as Cell[]) {
        if (solid[at[1]]?.[at[0]] !== false) continue;
        expect(tagsAt(at), `${b.tile} em (${b.at}), de (${at})`).toContain('fruit');
      }
    }
  });
});
