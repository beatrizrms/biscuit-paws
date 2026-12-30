import { describe, expect, it } from 'vitest';
import { fountainFrames, isWater, type FountainConfig } from '../../src/core/fountain';
import { solidGrid } from '../../src/core/map';
import { createRng } from '../../src/core/rng';
import { baseOf, groundCells, paintGround, shearParts, sunStrength, trimmed, validateScenery, type GroundConfig } from '../../src/core/scenery';
import { loadContent } from './content';

const content = loadContent();
const { scenery, catalog } = content;
const praca = content.maps['map.praca']!;
const cfg = scenery.maps['map.praca']!;

/** Um chão de teste, 4 x 2 células de 16 px: grama à esquerda e pedra à direita, cada uma com um xadrez de claro e escuro. */
function ground(over: Partial<GroundConfig> = {}, season = 'spring') {
  const [w, h, cell] = [64, 32, 16];
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const k = (x + Math.floor(i / w)) % 2 ? 30 : -30;
    px.set(x < 32 ? [80 + k, 160 + k, 80 + k, 255] : [180 + k, 160 + k, 140 + k, 255], i * 4);
  }
  const cells = Int8Array.from([1, 1, 0, 0, 1, 1, 0, 0]);
  const g: GroundConfig = { ...cfg.ground, stoneTint: [1, 1, 1], rings: undefined, ...over };
  const before = px.slice();
  const res = paintGround({ px, w, h, cells, cell, top: 0, res: 1, center: null }, g, season, createRng(1));
  return { px, before, res, w };
}
const contrast = (px: Uint8ClampedArray, w: number, x: number, y = 16) => Math.abs(px[(y * w + x) * 4]! - px[(y * w + x + 1) * 4]!);

describe('acabamento das cenas ao ar livre', () => {
  it('o chão perde contraste, e só ele muda (a transparência fica)', () => {
    const { px, before, w } = ground();
    expect(contrast(before, w, 60)).toBe(60);
    expect(contrast(px, w, 60)).toBeLessThan(60 * 0.55);
    expect(contrast(px, w, 4)).toBeLessThan(60 * 0.75);
    expect([...px].filter((_, i) => i % 4 === 3).every((a) => a === 255)).toBe(true);
  });

  it('tufos nascem na grama: na beira da pedra e no gramado, nunca na pedra', () => {
    const { res, w } = ground();
    expect(res.edge.length).toBeGreaterThan(0);
    for (const i of [...res.edge, ...res.open]) expect(i % w).toBeLessThan(33);
    expect(res.grass[1]).toBeGreaterThan(res.grass[0]);
  });

  it('a mesma semente pinta sempre igual', () => {
    expect(ground().px).toEqual(ground().px);
  });

  it('as células da praça saem do nome do tile: grama, pedra e a mistura', () => {
    const cells = groundCells(praca);
    expect(cells).toHaveLength(praca.size.cols * praca.size.rows);
    expect(new Set(cells)).toEqual(new Set([1, 0, -1]));
    expect(cells[7 * praca.size.cols + 15]).toBe(0);
    expect(cells[11 * praca.size.cols + 3]).toBe(1);
  });

  it('o desenho da planta é recortado na borda (a base fica na última linha) e pode ser espelhado', () => {
    // 4 x 3: um pé em (1, 1) e a ponta em (2, 0); o resto vazio.
    const px = new Uint8ClampedArray(4 * 3 * 4);
    px.set([10, 20, 30, 255], (1 * 4 + 1) * 4);
    px.set([40, 50, 60, 255], (0 * 4 + 2) * 4);
    const art = trimmed({ w: 4, h: 3, px })!;
    expect([art.w, art.h]).toEqual([2, 2]);
    expect([...art.px.slice(8, 12)]).toEqual([10, 20, 30, 255]);
    expect([...trimmed({ w: 4, h: 3, px }, true)!.px.slice(12, 16)]).toEqual([10, 20, 30, 255]);
    expect(trimmed({ w: 2, h: 2, px: new Uint8ClampedArray(16) })).toBeNull();
  });

  it('as plantas da praça ficam na grama, com verdes de várias plantas', () => {
    const cells = groundCells(praca);
    for (const p of cfg.plants) {
      const [x, y] = baseOf(praca, catalog, p.of)!;
      const [c, r] = [Math.floor((x + p.dx) / 32), Math.floor((y + p.dy - 1) / 32)];
      expect(cells[r * praca.size.cols + c], `${p.tile} em ${p.of} ${p.dx},${p.dy}`).not.toBe(0);
    }
    expect(new Set(cfg.plants.map((p) => p.tile)).size).toBeGreaterThan(15);
  });

  it('as plantas e as árvores altas existem nas 4 estações, do mesmo tamanho; as árvores são mais altas que uma pessoa', () => {
    const names = Object.keys(catalog.tiles).filter((n) => /^prop_(planta|arvore_alta)_/.test(n));
    expect(names).toHaveLength(32);
    for (const n of names) {
      const base = catalog.tiles[n]!;
      for (const s of ['spring', 'summer', 'autumn']) expect(catalog.tiles[`${s}_${n}`], `${s}_${n}`).toMatchObject({ w: base.w, h: base.h, solid: base.solid });
      expect(base.h).toBe(n.startsWith('prop_arvore_alta_') ? 4 : base.w);
    }
  });

  it('peça que mudou de lugar leva o que está encostado nela; a que saiu do mapa dá erro na conferência', () => {
    const moved = { ...praca, objects: praca.objects.map((o) => (o.id === 'obj.praca_poste_1' ? { ...o, at: [o.at[0] + 1, o.at[1]] as [number, number] } : o)) };
    expect(baseOf(moved, catalog, 'obj.praca_poste_1')![0] - baseOf(praca, catalog, 'obj.praca_poste_1')![0]).toBe(32);
    expect(validateScenery(scenery, [praca], catalog)).toEqual([]);
    const without = { ...praca, objects: praca.objects.filter((o) => o.id !== 'obj.praca_poste_1') };
    expect(validateScenery(scenery, [without], catalog).join()).toContain('obj.praca_poste_1');
  });

  it('o sol: forte com céu limpo, fraco na chuva, nenhum à noite', () => {
    expect(sunStrength(scenery.sun, 1, 'sun')).toBe(1);
    expect(sunStrength(scenery.sun, 1, 'rain')).toBeLessThan(0.5);
    expect(sunStrength(scenery.sun, 0, 'sun')).toBe(0);
  });

  it('a sombra inclinada: giro, escala e giro dão a mesma projeção', () => {
    const [dx, dy] = [0.62, 0.3];
    const p = shearParts(dx, dy);
    const rot = (a: number, [x, y]: [number, number]): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const project = (v: [number, number]) => {
      const [x, y] = rot(p.inner, v);
      return rot(p.outer, [x * p.sx, y * p.sy]);
    };
    // A cabeça (50 px acima dos pés) vai para a direita e para cima; os pés não saem do lugar.
    const head = project([0, -50]);
    expect(head[0]).toBeCloseTo(50 * dx);
    expect(head[1]).toBeCloseTo(-50 * dy);
    const foot = project([10, 0]);
    expect(foot[0]).toBeCloseTo(10);
    expect(foot[1]).toBeCloseTo(0);
  });
});

describe('água do chafariz', () => {
  const [w, h] = [30, 30];
  const src = new Uint8ClampedArray(w * h * 4);
  // Pedra em tudo; um fio claro em cima da bacia azul.
  for (let i = 0; i < w * h; i++) {
    const [x, y] = [i % w, Math.floor(i / w)];
    src.set(y >= 18 && x >= 4 && x < 26 ? [70, 130, 160, 255] : [200, 175, 145, 255], i * 4);
    if (x >= 14 && x <= 16 && y >= 6 && y < 22) src.set([150, 205, 215, 255], i * 4);
  }
  const fx: FountainConfig = { frames: 4, fps: 10, streams: [[14, 6, 16, 21]], splashes: [{ at: [15, 23], radius: 8, foam: 2 }], jet: { box: [0, 0, 0, 0], from: [15, 5], to: 10, spread: 3, rise: 2 } };
  const frames = fountainFrames(src, w, h, fx);

  it('reconhece a água e não a pedra', () => {
    expect(isWater(70, 130, 160, 255)).toBe(true);
    expect(isWater(240, 250, 250, 255)).toBe(true);
    expect(isWater(200, 175, 145, 255)).toBe(false);
    expect(isWater(70, 130, 160, 0)).toBe(false);
  });

  it('cada quadro é diferente, e a pedra longe da água fica de fora', () => {
    expect(frames).toHaveLength(4);
    expect(frames[0]).not.toEqual(frames[1]);
    for (const f of frames) for (const x of [1, 28]) expect(f[(15 * w + x) * 4 + 3]).toBe(0);
    for (const f of frames) expect(f[(12 * w + 15) * 4 + 3]).toBe(255);
  });

  it('o chafariz da praça tem a água configurada', () => {
    expect(praca.objects.some((o) => scenery.fountains[o.tile])).toBe(true);
  });
});
