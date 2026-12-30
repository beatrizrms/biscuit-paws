// A cena montada para desenhar, com as mesmas funções do jogo (estação, neve, cômodos), e os problemas dela.
import { mapInSeason, tileVariantOf, validateMapSeasons, withSnowCaps } from '../../src/core/calendar';
import { validateContent, type RawContent } from '../../src/core/content';
import { cellsOf, validateMap, type MapData, type MapObject } from '../../src/core/map';
import { resolvedLook, roomAt } from '../../src/core/rooms';
import { sceneWarnings, usedCells, type SceneWarning, type UsedCell } from '../../src/core/sceneCheck';
import { docId, isYard, withDocs, sceneDoc, SCENES, type Piece, type SceneDoc, type SceneInfo } from './ops';

const mapOf = (raw: RawContent, scene: SceneInfo) => raw.maps.find((m) => m.id === scene.map)!;

/** O mapa do café com o quintal pronto e as árvores do começo como peças. */
function yardMap(raw: RawContent, scene: SceneInfo, doc: SceneDoc, season: string): MapData {
  const base = mapOf(raw, scene);
  return withRoom(raw, scene, base, doc.objects, season);
}

/** O mapa do café com o cômodo pronto (arte e peças dele) e estas árvores do começo. */
function withRoom(raw: RawContent, scene: SceneInfo, base: MapData, trees: readonly Piece[], season: string): MapData {
  const look = resolvedLook(raw.rooms.rooms.find((r) => r.id === scene.room)!, 'restored');
  const own = look.objects.map((o) => ({ ...o, tile: tileVariantOf(raw.seasons.tileVariants, o.tile, season, false) }));
  const planted = trees.map((o): MapObject => {
    const seasonal = raw.items.items.find((i) => i.id === o.item)?.seasonalTile && raw.catalog.tiles[`${season}_${o.tile}`];
    return { id: o.id, at: o.at, tile: seasonal ? seasonal.name : o.tile };
  });
  return { ...base, legend: { ...base.legend, ...look.legend }, objects: [...base.objects, ...own, ...planted] };
}

/** O café reformado (as paredes velhas são só do começo do jogo). */
function hallMap(raw: RawContent, scene: SceneInfo, doc: SceneDoc): MapData {
  const base = mapOf(raw, scene);
  const fresh = (t: string) => base.renewed?.[t] ?? t;
  return {
    ...base,
    ...doc,
    legend: Object.fromEntries(Object.entries(doc.legend ?? base.legend).map(([k, t]) => [k, fresh(t)])),
    trims: base.trims?.map((t) => ({ ...t, tile: fresh(t.tile) })),
    dirt: [],
  };
}

/** A cena nesta estação, pronta para layoutMap. */
export function sceneMap(raw: RawContent, scene: SceneInfo, doc: SceneDoc, season: string): MapData {
  const exists = (t: string) => !!raw.catalog.tiles[t];
  const map = isYard(scene) ? { ...yardMap(raw, scene, doc, season), dirt: [] } : scene.seasonal ? mapInSeason(raw.seasons, { ...mapOf(raw, scene), ...doc }, season, exists)  : scene.of ? withRoom(raw, scene, hallMap(raw, scene, doc), scene.room === 'room.backyard' ? sceneDoc(raw, SCENES.find(isYard)!).objects : [], season) : hallMap(raw, scene, doc);
  return withSnowCaps(raw.seasons, map, season, raw.catalog, (at) => !!roomAt(raw.rooms, at)?.outdoor);
}

/** Onde a cena fica no mapa, em células (o café é um mapa só com vários cômodos). */
export function sceneArea(raw: RawContent, scene: SceneInfo): { from: [number, number]; to: [number, number] } {
  const room = raw.rooms.rooms.find((r) => r.id === scene.room);
  const { cols, rows } = mapOf(raw, scene).size;
  return room ? { from: [...room.area.from], to: [...room.area.to] } : { from: [0, 0], to: [cols - 1, rows - 1] };
}

/**
 * O que impede de salvar: primeiro o da própria cena (peças sobrepostas, fora do mapa, com a base na parede...) e, se
 * ela está certa, o que ela quebra no resto do jogo (o lugar de um pedido da vila, da festa...): a conferência inteira.
 */
export function sceneErrors(raw: RawContent, scene: SceneInfo, doc: SceneDoc): string[] {
  const own = ownErrors(raw, scene, doc);
  return own.length ? own : validateContent(withDocs(raw, new Map([[docId(scene), doc]])));
}

/** Só o que está errado na própria cena (rápido: serve durante o arraste). */
export function ownErrors(raw: RawContent, scene: SceneInfo, doc: SceneDoc): string[] {
  if (!isYard(scene)) return validateMapSeasons(raw.seasons, { ...mapOf(raw, scene), ...doc }, raw.catalog);
  const errors = validateMap(yardMap(raw, scene, doc, raw.seasons.base), raw.catalog);
  const { from, to } = sceneArea(raw, scene);
  for (const o of doc.objects) {
    const def = raw.catalog.tiles[o.tile];
    if (def && cellsOf(o.at, def).some(([c, r]) => c < from[0] || r < from[1] || c > to[0] || r > to[1])) errors.push(`objeto "${o.id}" sai do quintal`);
  }
  return errors;
}

const keyOf = (w: SceneWarning) => `${w.season}|${w.key}`;

/** O que a edição passou a atrapalhar: os avisos que a cena já tinha antes (`before`) não contam. */
export function newWarnings(raw: RawContent, scene: SceneInfo, doc: SceneDoc, before: SceneDoc): SceneWarning[] {
  const cells: UsedCell[] = usedCells(raw);
  const check = (d: SceneDoc) => {
    const map = isYard(scene) ? yardMap(raw, scene, d, raw.seasons.base) : { ...mapOf(raw, scene), ...d };
    return sceneWarnings(raw, map, cells);
  };
  const old = new Set(check(before).map(keyOf));
  return check(doc).filter((w) => !old.has(keyOf(w)));
}

export { withDocs };
