import { describe, expect, it } from 'vitest';
import { ambienceOf, footSpan } from '../../src/core/ambience';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import type { MapData } from '../../src/core/map';
import { loadContent } from './content';

const content = loadContent();
const cfg = content.dayNight.ambience;
const ts = content.map.tileSize;

/** Um quartinho de teste: parede em cima (2 linhas), uma parede vertical no meio, uma janela e uns objetos. */
function room(over: Partial<MapData> = {}): MapData {
  const base = content.map;
  return {
    ...base,
    size: { cols: 6, rows: 5 },
    layers: { floor: ['......', '......', 'ffffff', 'ffffff', 'ffffff'].map((l) => l.replace(/\./g, 'f')), walls: ['WWWWWW', 'WWWWWW', '...W..', '...W..', '......'] },
    legend: { ...base.legend, f: base.legend[Object.keys(base.legend).find((k) => content.catalog.tiles[base.legend[k]!]?.layer === 'floor')!]!, W: base.legend[Object.keys(base.legend).find((k) => content.catalog.tiles[base.legend[k]!]?.layer === 'wall')!]! },
    objects: [],
    dirt: [],
    margin: undefined,
    ...over,
  } as MapData;
}

describe('luz e sombra de ambiente', () => {
  it('sombra de contato embaixo do que fica no chão; nada para o que vai em cima de outro (lift) nem para a parede', () => {
    const table = Object.entries(content.catalog.tiles).find(([, d]) => d.layer === 'object' && d.w === 1 && d.h === 1)![0];
    const a = ambienceOf(room({ objects: [{ id: 'o1', tile: table, at: [1, 3] }, { id: 'o2', tile: table, at: [4, 3], lift: 8 }, { id: 'w', tile: 'window', at: [1, 0] }] }), content.catalog, cfg, true);
    expect(a.shadows).toHaveLength(1);
    expect(a.shadows[0]).toMatchObject({ x: 1.5 * ts, y: 4 * ts - 2 });
  });

  it('parede da esquerda fora da grade (margin): também faz a faixa no piso da primeira coluna', () => {
    const a = ambienceOf(room({ margin: { left: 17, bottom: 13 } }), content.catalog, cfg, false);
    expect(a.edges.filter((e) => e.wall === 'left' && e.x === 0).map((e) => e.y / ts)).toEqual([2, 3, 4]);
  });

  it('parede encontra o piso: faixa em cima do piso embaixo da parede e dos lados da parede vertical', () => {
    const a = ambienceOf(room(), content.catalog, cfg, false);
    const up = a.edges.filter((e) => e.wall === 'up' && e.y === 2 * ts);
    // Embaixo da parede de cima (linha 1), nas colunas abertas da linha 2 (a 3 é a parede vertical).
    expect(up.map((e) => e.x / ts).sort()).toEqual([0, 1, 2, 4, 5]);
    // A parede vertical (coluna 3, linhas 2 e 3) tem piso dos dois lados e embaixo.
    expect(a.edges.filter((e) => e.wall === 'right').map((e) => e.y / ts)).toEqual([2, 3]);
    expect(a.edges.filter((e) => e.wall === 'left').map((e) => e.y / ts)).toEqual([2, 3]);
    expect(a.edges.some((e) => e.wall === 'up' && e.x === 3 * ts && e.y === 4 * ts)).toBe(true); // ponta da parede vertical
  });

  it('peça de parede levantada (o cartaz na fachada) não apaga a faixa de sombra do piso embaixo dela', () => {
    const a = ambienceOf(room({ objects: [{ id: 'obj.poster', tile: 'ph_opening_poster', at: [1, 2], lift: 30 }] }), content.catalog, cfg, false);
    expect(a.edges.some((e) => e.wall === 'up' && e.x === 1 * ts && e.y === 2 * ts)).toBe(true);
  });

  it('janela: luz no piso só nos interiores, a partir da primeira linha aberta, inclinada para o lado', () => {
    // Só a janela com a cortina aberta joga luz (windowTiles); a de cortina fechada, nenhuma.
    expect(ambienceOf(room({ objects: [{ id: 'w', tile: 'window', at: [1, 0] }] }), content.catalog, cfg, true).windows).toHaveLength(0);
    const map = room({ objects: [{ id: 'w', tile: 'ph_window_open', at: [1, 0] }] });
    expect(ambienceOf(map, content.catalog, cfg, false).windows).toHaveLength(0);
    const [w] = ambienceOf(map, content.catalog, cfg, true).windows;
    expect(w).toBeDefined();
    const [x0, y0] = w!.points[0]!;
    const [x2, y2] = w!.points[2]!;
    expect(y0).toBe(2 * ts);
    expect(y2).toBe(Math.min(5, 2 + cfg.windowLength) * ts);
    expect(x2).toBeGreaterThan(x0 + ts); // a base vai mais para o lado
  });

  it('o café de verdade: tem sombras e faixas; com as cortinas fechadas, nenhuma luz de janela', () => {
    const a = ambienceOf(content.map, content.catalog, cfg, true);
    expect(a.edges.length).toBeGreaterThan(10);
    expect(a.windows).toHaveLength(0);
  });
});

describe('passagem fechada na parede', () => {
  it('a parede divisória que esconde a passagem tem a mesma sombra que o resto da parede', () => {
    const session = new GameSession(content, newGameState(500, 'map.cafe_main', 10 * 60));
    const door = content.rooms.doors.find((d) => d.id === 'door.back_room')!;
    const map = session.mapData('map.cafe_main');
    const ts = map.tileSize;
    const a = ambienceOf(map, content.catalog, content.dayNight.ambience, true);
    const [c, r] = door.at;
    expect(a.edges.some((e) => e.wall === 'right' && e.x === c * ts - content.dayNight.ambience.edgeSize && e.y === r * ts)).toBe(true);
  });
});

describe('sombra das patas', () => {
  it('vai da pata mais à esquerda à mais à direita, somando os quadros; o rabo levantado não conta', () => {
    // Dois quadros de 8 px: patas em 2 e 5 no primeiro, em 3 e 6 no segundo; o rabo (coluna 0) só no alto.
    const px = new Set(['2,7', '5,7', '11,6', '14,7', '0,1']);
    const solid = (x: number, y: number) => px.has(`${x},${y}`);
    expect(footSpan(solid, 8, 2, 6, 7)).toEqual({ left: 2, right: 7 });
    expect(footSpan(solid, 8, 2, 3, 4)).toBeNull();
  });
});
