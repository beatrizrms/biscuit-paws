// Pintar o chão e as paredes: cada quadro da cena é uma letra nas camadas do mapa, e a legenda diz qual é o tile.
import type { RawContent } from '../../src/core/content';
import type { Cell, MapData } from '../../src/core/map';
import type { SceneDoc, SceneInfo } from './ops';
import { groundName, type PaletteTile } from './tiles';

/** `char`: a letra já usada na cena (no café, a mesma superfície: papel de parede, piso do salão...). */
export interface GroundTile extends PaletteTile {
  char?: string;
  /** Pincel que escolhe sozinho o tile de cada canto entre grama e caminho. */
  auto?: 'g' | 'p';
}
export type GroundLayer = 'floor' | 'walls';

const EMPTY = '.';
/** Sem números nem símbolos do teclado: o jogo usa esses para as obras do café (session.ts: constructionMapParts). */
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ'];
/** O nome diz os cantos: cima-esquerda, cima-direita, baixo-esquerda, baixo-direita; g = grama, p = caminho. */
const PARK = /^parque_v[23]_([gp]{4})$/;
const HIDDEN = /^(dirt_|snow_|doormat$|prop_|room_(folhas|mato)|yard_neve|yard_sebe_lateral_neve|praca_v|trim_|street_chao_neve|market_capacho)/;
const GROUPS: [string, RegExp][] = [
  ['Rua', /^street_/],
  ['Praça', /^parque_/],
  ['Beco', /^beco_/],
  ['Quintal', /^yard_/],
  ['Café: pisos', /^(floor_|ph_basement_floor)/],
  ['Café: paredes', /^(wall_|room_|ph_)/],
  ['Mercado e clínica', /^(market_|vet_)/],
];

export const layerOf = (raw: RawContent, tile: string): GroundLayer => (raw.catalog.tiles[tile]!.layer === 'wall' ? 'walls' : 'floor');
export const charAt = (doc: SceneDoc, layer: GroundLayer, [c, r]: Cell) => doc.layers?.[layer][r]?.[c] ?? EMPTY;
/** A parede, se houver; senão o chão. */
export function topLayer(doc: SceneDoc, at: Cell): GroundLayer | null {
  return (['walls', 'floor'] as const).find((l) => charAt(doc, l, at) !== EMPTY) ?? null;
}

/** O tile acompanha as estações neste mapa? Se ele tem arte de estação ou neve que o mapa não usa, ficaria com neve no verão. */
function fits(raw: RawContent, map: MapData, tile: string): boolean {
  const { tiles } = raw.catalog;
  const cfg = raw.seasons.maps[map.id];
  const seasonal = raw.seasons.order.some((s) => tiles[`${s}_${tile}`]);
  if (seasonal && !cfg?.prefixes.some((p) => tile.startsWith(p))) return false;
  return !tiles[`snow_${tile}`] || !!(cfg?.snowPrefix && map.layers.overlay);
}

/** Os tiles de chão e parede que dá para pintar nesta cena; `legend`: a da cena desenhada (o café reformado troca a arte). */
export function groundPalette(raw: RawContent, scene: SceneInfo, doc: SceneDoc): { name: string; tiles: GroundTile[] }[] {
  const map = raw.maps.find((m) => m.id === scene.map)!;
  const { tiles } = raw.catalog;
  const used: GroundTile[] = [];
  // No café, só o que está no cômodo aberto.
  const area = raw.rooms.rooms.find((r) => r.id === scene.room)?.area;
  const chars = new Set((['floor', 'walls'] as const).flatMap((l) => doc.layers![l].flatMap((row) => (area ? [...row].slice(area.from[0], area.to[0] + 1) : [...row]))));
  for (const [char, tile] of Object.entries(doc.legend!)) {
    if (!chars.has(char) || PARK.test(tile)) continue;
    used.push({ tile, char, name: map.surfaces?.find((s) => s.legend === char)?.name ?? groundName(raw, tile) });
  }
  const groups = new Map<string, GroundTile[]>([['Já nesta cena', used], ...GROUPS.map(([n]): [string, GroundTile[]] => [n, []]), ['Praça: bordas soltas', []]]);
  const auto: GroundTile[] = [];
  if (fits(raw, map, 'parque_v2_gggg')) auto.push({ tile: 'parque_v2_gggg', name: 'Grama (acerta a borda)', auto: 'g' }, { tile: 'parque_v2_pppp', name: 'Caminho (acerta a borda)', auto: 'p' });
  const inScene = new Set(used.map((t) => t.tile));
  for (const def of Object.values(tiles)) {
    const t = def.name;
    if (def.w !== 1 || def.h !== 1 || inScene.has(t) || HIDDEN.test(t) || !(def.layer === 'floor' || (def.layer === 'wall' && def.solid))) continue;
    if (raw.seasons.order.some((s) => t.startsWith(`${s}_`)) || !fits(raw, map, t)) continue;
    const list = groups.get(PARK.test(t) ? 'Praça: bordas soltas' : GROUPS.find(([, r]) => r.test(t))?.[0] ?? '');
    list?.push({ tile: t, name: groundName(raw, t) });
  }
  groups.get(raw.maps.some((m) => m.id === scene.map && Object.values(m.legend).some((t) => PARK.test(t))) ? 'Já nesta cena' : 'Praça')!.unshift(...auto);
  return [...groups].filter(([, list]) => list.length).map(([name, list]) => ({ name, tiles: list }));
}

/** As letras que os cômodos do café trocam conforme o estado deles: não podem virar outra coisa. */
export function roomLetters(raw: RawContent): Set<string> {
  const looks = raw.rooms.rooms.flatMap((r) => [r.look, ...Object.values(r.variants ?? {})]).flatMap((l) => (l ? [l.legend ?? {}, ...Object.values(l.legendByState ?? {})] : []));
  return new Set(looks.flatMap((l) => Object.keys(l ?? {})));
}

/** Uma cópia das camadas para escrever nela, com letras novas quando o tile ainda não está na legenda. */
function writer(raw: RawContent, scene: SceneInfo, doc: SceneDoc) {
  const original = raw.maps.find((m) => m.id === scene.map)!.legend;
  const legend = { ...doc.legend! };
  const grid = Object.fromEntries(Object.entries(doc.layers!).map(([k, rows]) => [k, rows.map((r) => [...r])])) as Record<GroundLayer, string[][]> & { overlay?: string[][] };
  const reserved = roomLetters(raw);
  const letter = (tile: string): string => {
    const known = Object.keys(legend).find((k) => legend[k] === tile);
    if (known) return known;
    const free = LETTERS.find((l) => !legend[l] && !reserved.has(l));
    if (!free) throw new Error('acabaram as letras da legenda deste mapa');
    legend[free] = tile;
    return free;
  };
  const put = (layer: GroundLayer, [c, r]: Cell, char: string) => {
    if (!grid[layer][r]?.[c]) return;
    grid[layer][r]![c] = char;
    // A neve do chão fica numa camada por cima (a rua): ela acompanha. O que não é neve (o capacho do mercado) fica.
    const over = layer === 'floor' ? grid.overlay?.[r] : undefined;
    if (!over || (over[c] !== EMPTY && !legend[over[c]!]?.startsWith('snow_'))) return;
    const snow = char === EMPTY ? undefined : `snow_${legend[char]}`;
    over[c] = snow && raw.catalog.tiles[snow] && raw.seasons.maps[scene.map]?.snowPrefix ? letter(snow) : EMPTY;
  };
  const done = (): SceneDoc => {
    const layers = Object.fromEntries(Object.entries(grid).map(([k, rows]) => [k, rows!.map((r) => r.join(''))])) as unknown as MapData['layers'];
    const chars = new Set(Object.values(layers).flatMap((rows) => rows!.flatMap((r) => [...r])));
    return { ...doc, layers, legend: Object.fromEntries(Object.entries(legend).filter(([k]) => k in original || chars.has(k))) };
  };
  return { grid, legend, letter, put, done };
}

/** Pinta os quadros com o tile. `overWalls`: o chão tira a parede que estiver no quadro; senão, pula o quadro. */
export function paintGround(raw: RawContent, scene: SceneInfo, doc: SceneDoc, cells: readonly Cell[], brush: GroundTile, overWalls: boolean): SceneDoc {
  const w = writer(raw, scene, doc);
  const layer = layerOf(raw, brush.tile);
  const open = layer === 'walls' || overWalls ? cells : cells.filter((c) => charAt(doc, 'walls', c) === EMPTY);
  if (layer === 'floor') for (const c of open) w.put('walls', c, EMPTY);
  if (!brush.auto) {
    const char = brush.char && w.legend[brush.char] === brush.tile ? brush.char : w.letter(brush.tile);
    for (const c of open) w.put(layer, c, char);
    return w.done();
  }
  const codeAt = (c: number, r: number) => PARK.exec(w.legend[w.grid.floor[r]?.[c] ?? EMPTY] ?? '')?.[1];
  const kind = brush.auto;
  const painted = new Set(open.map((c) => c.join()));
  const near = new Map(open.flatMap(([c, r]) => [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc): [string, Cell] => [`${c + dc},${r + dr}`, [c + dc, r + dr]]))));
  // Um canto é dividido por quatro quadros: os vizinhos trocam os cantos que encostam no que foi pintado.
  const next = [...near.values()].flatMap(([c, r]): [Cell, string][] => {
    const old = codeAt(c, r);
    const mine = painted.has(`${c},${r}`);
    if (!old && !mine) return [];
    const code = mine ? kind.repeat(4) : [...old!].map((k, i) => {
      const [x, y] = [c + (i % 2), r + (i >> 1)];
      return [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].some((p) => painted.has(p.join())) ? kind : k;
    }).join('');
    return code === old ? [] : [[[c, r], code]];
  });
  for (const [at, code] of next) {
    const v3 = `parque_v3_${code}`;
    const plain = code === 'gggg' || code === 'pppp';
    w.put('floor', at, w.letter(!plain && (at[0] * 7 + at[1] * 13) % 2 && raw.catalog.tiles[v3] ? v3 : `parque_v2_${code}`));
  }
  return w.done();
}

/** Apaga só a parede ou só o chão dos quadros. */
export function eraseGround(raw: RawContent, scene: SceneInfo, doc: SceneDoc, cells: readonly Cell[], layer: GroundLayer): SceneDoc {
  const w = writer(raw, scene, doc);
  for (const c of cells) w.put(layer, c, EMPTY);
  return w.done();
}

/** O tile deste quadro, para continuar pintando com ele (conta-gotas). */
export function groundAt(raw: RawContent, scene: SceneInfo, doc: SceneDoc, at: Cell): GroundTile | null {
  const layer = topLayer(doc, at);
  if (!layer) return null;
  const char = charAt(doc, layer, at);
  const tile = doc.legend![char]!;
  const code = PARK.exec(tile)?.[1];
  const all = groundPalette(raw, scene, doc).flatMap((g) => g.tiles);
  if (code === 'gggg' || code === 'pppp') return all.find((t) => t.auto === code[0]) ?? null;
  return all.find((t) => t.char === char) ?? { tile, char, name: groundName(raw, tile) };
}

/** Os quadros de `a` até `b`: em linha (o mouse pula quadros quando anda rápido) ou o retângulo inteiro. */
export function cellsBetween(a: Cell, b: Cell, rect: boolean): Cell[] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  if (!rect) {
    const n = Math.max(Math.abs(dx), Math.abs(dy), 1);
    return Array.from({ length: n + 1 }, (_, i): Cell => [a[0] + Math.round((dx * i) / n), a[1] + Math.round((dy * i) / n)]);
  }
  return Array.from({ length: (Math.abs(dx) + 1) * (Math.abs(dy) + 1) }, (_, i): Cell => [Math.min(a[0], b[0]) + (i % (Math.abs(dx) + 1)), Math.min(a[1], b[1]) + Math.floor(i / (Math.abs(dx) + 1))]);
}

