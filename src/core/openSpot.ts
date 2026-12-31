// Lugar livre mais perto: a cena é arrumada no editor de cena, e o que o jogo põe depois (um gato que aparece, as
// pessoas de uma cena, o monte de neve de um pedido, os enfeites da festa) sai do lugar se tiver uma peça ali.
// Puro: sem Phaser, DOM ou window.
import { cellsOf, footprintOf, solidGrid, type Cell, type MapData, type MapObject } from './map';
import type { TileCatalog } from './tiles';

/** Até onde procurar, em células. */
const MAX = 8;

/** As células em volta, da mais perto para a mais longe; no empate, a de baixo (a calçada, longe das fachadas). */
function* around([c, r]: Cell): Generator<Cell> {
  const list: [Cell, number][] = [];
  for (let dr = -MAX; dr <= MAX; dr++) for (let dc = -MAX; dc <= MAX; dc++) if (dc || dr) list.push([[c + dc, r + dr], Math.hypot(dc, dr) - (dr > 0 ? 0.01 : 0)]);
  for (const [cell] of list.sort((a, b) => a[1] - b[1])) yield cell;
}

const key = ([c, r]: Cell) => `${c},${r}`;
const isDoor = (map: MapData, at: Cell) => (map.doors ?? []).some((d) => key(d.at) === key(at));

/**
 * A própria célula, ou a livre mais perto se uma peça solta e sólida está em cima dela. Paredes e fachadas não contam:
 * quem é posto ali (a porta, um telhado) está ali de propósito. `busy`: células de outras pessoas, que também não servem.
 */
export function openSpot(map: MapData, catalog: TileCatalog, at: Cell, busy: readonly Cell[] = []): Cell {
  const covered = map.objects.some((o) => {
    const def = catalog.tiles[o.tile];
    return !!def?.solid && def.layer === 'object' && footprintOf(o.at, def).some((c) => key(c) === key(at));
  });
  if (!covered) return at;
  const solid = solidGrid(map, catalog);
  const taken = new Set(busy.map(key));
  for (const cell of around(at)) if (solid[cell[1]]?.[cell[0]] === false && !taken.has(key(cell)) && !isDoor(map, cell)) return cell;
  return at;
}

/**
 * Põe no mapa as peças que o jogo acrescenta, uma por uma: no lugar delas ou, se já tem uma peça ali, no livre mais
 * perto. Sem nenhum lugar, a peça não entra (o mapa nunca fica com duas no mesmo lugar, que ele recusa).
 */
export function settle(map: MapData, catalog: TileCatalog, extras: readonly MapObject[]): MapObject[] {
  const taken = new Set<string>();
  const cells = (o: MapObject, at = o.at) => {
    const def = catalog.tiles[o.tile];
    if (!def) return [];
    return (def.base ? footprintOf(at, def) : cellsOf(at, def)).map((c) => `${o.lift ? 'top' : def.layer}:${key(c)}`);
  };
  for (const o of map.objects) for (const k of cells(o)) taken.add(k);
  let solid: boolean[][] | null = null;
  const out: MapObject[] = [];
  for (const o of extras) {
    const def = catalog.tiles[o.tile];
    let at: Cell | undefined = cells(o).some((k) => taken.has(k)) ? undefined : o.at;
    if (!at && def) {
      solid ??= solidGrid(map, catalog);
      for (const cell of around(o.at)) {
        const whole = cellsOf(cell, def);
        if (!whole.every(([c, r]) => c >= 0 && r >= 0 && c < map.size.cols && r < map.size.rows)) continue;
        if (cells(o, cell).some((k) => taken.has(k))) continue;
        if (footprintOf(cell, def).some((f) => solid![f[1]]![f[0]] || isDoor(map, f))) continue;
        at = cell;
        break;
      }
    }
    if (!at) continue;
    for (const k of cells(o, at)) taken.add(k);
    out.push(at === o.at ? o : { ...o, at });
  }
  return out;
}
