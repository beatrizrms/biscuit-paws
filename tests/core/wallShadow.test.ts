import { describe, expect, it } from 'vitest';
import { resolveMap, type MapData } from '../../src/core/map';
import { wallShadowsOf } from '../../src/core/wallShadow';
import { loadContent } from './content';

const content = loadContent();
const cfg = content.dayNight.ambience.wallShadow;
const ts = content.map.tileSize;
const shadowsOf = (map: MapData) => wallShadowsOf(resolveMap(map, content.catalog), map, content.catalog, cfg);
/** O café sem acabamentos, só com os objetos dados. */
const cafe = (objects: MapData['objects']): MapData => ({ ...content.map, trims: [], dirt: [], objects });

describe('sombra na parede', () => {
  it('o que está pendurado joga a silhueta para a direita e para baixo', () => {
    const { shapes } = shadowsOf(cafe([{ id: 'w', tile: 'window', at: [3, 0] }]));
    expect(shapes).toHaveLength(4);
    expect(shapes[0]).toMatchObject({ x: 3 * ts + cfg.hung[0], y: cfg.hung[1] });
  });

  it('móvel encostado na parede tem sombra nela; no meio do salão, não', () => {
    const tile = Object.entries(content.catalog.tiles).find(([, d]) => d.layer === 'object' && d.w === 1 && d.h === 2)![0];
    expect(shadowsOf(cafe([{ id: 'a', tile, at: [5, 2] }])).shapes.length).toBeGreaterThan(0);
    expect(shadowsOf(cafe([{ id: 'a', tile, at: [5, 6] }])).shapes).toHaveLength(0);
  });

  it('só na parede vista de frente: a divisória e a sebe do quintal ficam de fora', () => {
    const cols = new Set(shadowsOf(content.map).walls.map((w) => w.x / ts));
    expect(cols.has(0)).toBe(true);
    expect(cols.has(16)).toBe(false);
    expect(cols.has(30)).toBe(false);
  });

  it('a moldura do teto sombreia a faixa de baixo em todo o salão', () => {
    expect(shadowsOf(content.map).crowns).toHaveLength(16);
  });
});
