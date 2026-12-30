// As edições de uma cena, sem tela: mover, adicionar, tirar, espelhar, duplicar, por estação ou em todas.
// Cada função devolve uma cena nova (o desfazer guarda as antigas).
import { nudgeInSeason, placeInSeason } from '../../src/core/calendar';
import type { RawContent } from '../../src/core/content';
import type { Cell, MapData, MapInteraction, MapLight, MapObject } from '../../src/core/map';
import type { MapSign } from '../../src/core/signs';

/** Peça da cena; `item`: as árvores do quintal são itens da loja (rooms.json: placeItems), e não peças do mapa. */
export type Piece = MapObject & { item?: string };

export interface SceneDoc {
  objects: Piece[];
  lights: MapLight[];
  interactions: MapInteraction[];
  /** Só nas cenas com fachadas de loja (a rua). */
  signs?: MapSign[];
  /** O chão e as paredes, uma letra por quadro (menos na cena das árvores do quintal). */
  layers?: MapData['layers'];
  legend?: Record<string, string>;
}

/** Onde a edição vale: em todas as estações ou só na que está na tela. */
export type Scope = { all: true } | { season: string };

export interface SceneInfo {
  id: string;
  name: string;
  file: string;
  map: string;
  /** Peças diferentes por estação? (o café e o quintal, não) */
  seasonal: boolean;
  /** Só este pedaço do mapa. */
  room?: string;
  /** Outra vista da cena com este id: a edição e o arquivo são os dela, e só dá para pintar. */
  of?: string;
}

/** As cenas que o editor abre. Só estes arquivos são gravados. */
export const SCENES: readonly SceneInfo[] = [
  { id: 'street', name: 'Rua', file: 'data/maps/street.json', map: 'map.street', seasonal: true },
  { id: 'praca', name: 'Praça', file: 'data/maps/praca.json', map: 'map.praca', seasonal: true },
  { id: 'alley', name: 'Beco', file: 'data/maps/alley.json', map: 'map.alley', seasonal: true },
  { id: 'market', name: 'Mercado', file: 'data/maps/market.json', map: 'map.market', seasonal: true },
  { id: 'vet_clinic', name: 'Clínica', file: 'data/maps/vet_clinic.json', map: 'map.vet_clinic', seasonal: true },
  { id: 'minigame_chase', name: 'Rua dos mini games', file: 'data/maps/minigame_chase.json', map: 'map.minigame_chase', seasonal: true },
  { id: 'cafe_main', name: 'Café (salão)', file: 'data/maps/cafe_main.json', map: 'map.cafe_main', seasonal: false, room: 'room.hall' },
  { id: 'backyard', name: 'Quintal (árvores do começo)', file: 'data/rooms.json', map: 'map.cafe_main', seasonal: false, room: 'room.backyard' },
];

/** Os cômodos que ficam no mesmo mapa do café: aqui só se pinta o chão e as paredes. */
export const VIEWS: readonly SceneInfo[] = [
  { id: 'back_room_ground', of: 'cafe_main', name: 'Porão (chão e paredes)', file: 'data/maps/cafe_main.json', map: 'map.cafe_main', seasonal: false, room: 'room.back_room' },
  { id: 'backyard_ground', of: 'cafe_main', name: 'Quintal (chão e cerca)', file: 'data/maps/cafe_main.json', map: 'map.cafe_main', seasonal: false, room: 'room.backyard' },
];

/** A cena que guarda a edição. */
export const docId = (s: SceneInfo) => s.of ?? s.id;

export const isYard = (s: SceneInfo) => s.id === 'backyard';

/** A cena como está nos dados. */
export function sceneDoc(raw: RawContent, scene: SceneInfo): SceneDoc {
  if (isYard(scene)) {
    const room = raw.rooms.rooms.find((r) => r.id === scene.room)!;
    return { objects: (room.placeItems ?? []).map((p, i) => ({ id: `place.${i}`, tile: raw.items.items.find((x) => x.id === p.item)?.tile ?? '', at: p.at, item: p.item })), lights: [], interactions: [] };
  }
  const map = raw.maps.find((m) => m.id === scene.map)!;
  return { objects: map.objects, lights: map.lights ?? [], interactions: map.interactions ?? [], layers: map.layers, legend: map.legend, ...(map.signs ? { signs: map.signs } : {}) };
}

/** Pixels do jogo por célula. */
export const TS = 32;
export type Nudge = [number, number];
const ZERO: Nudge = [0, 0];

/** O canto da peça em pixels do jogo, nesta estação (ou o de sempre). */
export function pixelsOf(o: Piece, season?: string): [number, number] {
  const at = (season && o.seasonAt?.[season]) || o.at;
  const n = (season ? nudgeInSeason(o, season) : o.nudge) ?? ZERO;
  return [at[0] * TS + n[0], at[1] * TS + n[1]];
}

const eq = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];

function clean(p: Piece): Piece {
  const out = { ...p };
  if (out.seasonAt && Object.keys(out.seasonAt).length === 0) delete out.seasonAt;
  if (!out.flipX) delete out.flipX;
  if (out.nudge && eq(out.nudge, ZERO)) delete out.nudge;
  if (out.seasonNudge) {
    const kept = Object.entries(out.seasonNudge).filter(([s, n]) => out.seasonAt?.[s] && !eq(n, ZERO));
    if (kept.length) out.seasonNudge = Object.fromEntries(kept);
    else delete out.seasonNudge;
  }
  return out;
}

/** 5 casas: um pixel é 1/32 de célula, exato. */
const round = (n: number) => Math.round(n * 1e5) / 1e5;

/** A cortina abre a janela pelo id: a interação anda junto como as que têm `of`. */
const follows = (i: MapInteraction, id: string) => i.of === id || ('curtain' in i.action && i.action.curtain === id);

const replace = (doc: SceneDoc, id: string, f: (p: Piece) => Piece): SceneDoc => ({ ...doc, objects: doc.objects.map((o) => (o.id === id ? clean(f(o)) : o)) });

/** Leva a peça para a célula `to`, com o ajuste fino `nudge`. Em todas: um lugar só (some o lugar próprio de cada estação); a luz e a interação vão junto. */
export function movePiece(doc: SceneDoc, id: string, to: Cell, scope: Scope, nudge: Nudge = ZERO): SceneDoc {
  const o = doc.objects.find((x) => x.id === id);
  if (!o) return doc;
  if ('season' in scope) {
    const seasonAt = { ...o.seasonAt };
    if (eq(to, o.at) && eq(nudge, o.nudge ?? ZERO)) delete seasonAt[scope.season];
    else seasonAt[scope.season] = to;
    return replace(doc, id, (p) => ({ ...p, seasonAt, seasonNudge: { ...o.seasonNudge, [scope.season]: nudge } }));
  }
  const [dc, dr] = [to[0] - o.at[0], to[1] - o.at[1]];
  const was = o.nudge ?? ZERO;
  const [fx, fy] = [dc + (nudge[0] - was[0]) / TS, dr + (nudge[1] - was[1]) / TS];
  const next = replace(doc, id, ({ seasonAt: _a, seasonNudge: _n, ...p }) => ({ ...p, at: to, nudge }));
  if (!fx && !fy) return next;
  return {
    ...next,
    lights: next.lights.map((l) => (l.of === id ? { ...l, at: [round(l.at[0] + fx), round(l.at[1] + fy)] } : l)),
    interactions: next.interactions.map((i) => (follows(i, id) ? { ...i, at: [i.at[0] + dc, i.at[1] + dr] } : i)),
  };
}

/** Leva o letreiro para `at` (pixels da arte, dentro da fachada). Vale para todas as estações. */
export const moveSign = (doc: SceneDoc, id: string, at: [number, number]): SceneDoc => ({ ...doc, signs: doc.signs?.map((s) => (s.id === id ? { ...s, at } : s)) });

/** Tira a peça: de todas (some da cena, com a luz dela) ou só da estação. */
export function removePiece(doc: SceneDoc, id: string, scope: Scope, order: readonly string[]): SceneDoc {
  const o = doc.objects.find((x) => x.id === id);
  if (!o) return doc;
  if ('season' in scope) {
    const seasons = (o.seasons ?? order).filter((s) => s !== scope.season);
    if (seasons.length > 0) {
      const { [scope.season]: _, ...seasonAt } = o.seasonAt ?? {};
      return replace(doc, id, (p) => ({ ...p, seasons, seasonAt }));
    }
  }
  return { ...doc, objects: doc.objects.filter((x) => x.id !== id), lights: doc.lights.filter((l) => l.of !== id) };
}

/** Volta a mostrar a peça na estação, no lugar de sempre. */
export function showPiece(doc: SceneDoc, id: string, season: string, order: readonly string[]): SceneDoc {
  return replace(doc, id, ({ seasons, ...p }) => {
    if (!seasons) return p;
    const next = order.filter((s) => s === season || seasons.includes(s));
    return next.length === order.length ? p : { ...p, seasons: next };
  });
}

/** Espelha (vale para todas as estações: a peça é a mesma). */
export const flipPiece = (doc: SceneDoc, id: string) => replace(doc, id, (p) => ({ ...p, flipX: !p.flipX }));

/** Põe uma peça nova; `light`: a luz dela, medida a partir do canto da peça. */
export function addPiece(doc: SceneDoc, piece: Piece, light?: MapLight): SceneDoc {
  return { ...doc, objects: [...doc.objects, clean(piece)], lights: light ? [...doc.lights, { ...light, at: [round(piece.at[0] + light.at[0]), round(piece.at[1] + light.at[1])], of: piece.id }] : doc.lights };
}

/** Cópia da peça em `to`: nas mesmas estações dela ou só na que está na tela. A cópia não leva ponto de interação. */
export function duplicatePiece(doc: SceneDoc, id: string, newId: string, to: Cell, scope: Scope): SceneDoc {
  const o = doc.objects.find((x) => x.id === id);
  if (!o) return doc;
  const { seasonAt: _a, seasonNudge: _n, seasons, ...rest } = o;
  const light = doc.lights.find((l) => l.of === id);
  const copy: Piece = { ...rest, id: newId, at: to, ...('season' in scope ? { seasons: [scope.season] } : seasons ? { seasons } : {}) };
  return addPiece(doc, copy, light && { ...light, at: [light.at[0] - o.at[0], light.at[1] - o.at[1]] });
}

/** Por que a peça não pode ser tirada da cena (o jogo depende dela), ou null. Mover pode. */
export function neededBy(raw: RawContent, doc: SceneDoc, o: Piece): string | null {
  const i = doc.interactions.find((x) => follows(x, o.id));
  if (i) return 'ela tem um ponto de interação do jogo';
  if (o.when) return 'ela aparece com a história';
  if (raw.finishes.facade?.object === o.id) return 'é a fachada que o pintor muda';
  return null;
}

/**
 * ID de uma peça nova. O final vem da hora em que ela foi criada: um ID que já existiu nunca volta, nem o de uma peça
 * apagada (regra 4 do projeto).
 */
export function newPieceId(scene: SceneInfo, tile: string, taken: ReadonlySet<string>, now = Date.now()): string {
  for (let n = now; ; n++) {
    const id = `obj.${scene.id}_${tile}_${n.toString(36)}`;
    if (!taken.has(id)) return id;
  }
}

/** A neve feita à mão desta peça: a que as outras iguais usam ou `snow_<tile>`. Sem ela, o jogo desenha a neve sozinho. */
export function overlayFor(raw: RawContent, mapId: string, tile: string): string | undefined {
  const maps = [...raw.maps].sort((a, b) => Number(b.id === mapId) - Number(a.id === mapId));
  for (const m of maps) for (const o of m.objects) if (o.tile === tile && o.overlay) return o.overlay;
  const def = raw.catalog.tiles[tile];
  const snow = raw.catalog.tiles[`snow_${tile}`];
  return def && snow && snow.w === def.w && snow.h === def.h ? snow.name : undefined;
}

/** A luz que as peças iguais têm (o poste), a partir do canto da peça. */
export function lightFor(raw: RawContent, mapId: string, tile: string): MapLight | undefined {
  const maps = [...raw.maps].sort((a, b) => Number(b.id === mapId) - Number(a.id === mapId));
  for (const m of maps) {
    for (const l of m.lights ?? []) {
      const o = m.objects.find((x) => x.id === l.of);
      if (o?.tile === tile) return { ...l, at: [l.at[0] - o.at[0], l.at[1] - o.at[1]] };
    }
  }
  return undefined;
}

/** O conteúdo do jogo com estas cenas no lugar das que estão nos arquivos (para validar antes de gravar). */
export function withDocs(raw: RawContent, docs: ReadonlyMap<string, SceneDoc>): RawContent {
  let { maps, rooms } = raw;
  for (const [id, doc] of docs) {
    const scene = SCENES.find((s) => s.id === id);
    if (!scene) continue;
    if (isYard(scene)) rooms = { ...rooms, rooms: rooms.rooms.map((r) => (r.id === scene.room ? { ...r, placeItems: placeItems(doc) } : r)) };
    else maps = maps.map((m) => (m.id === scene.map ? { ...m, objects: doc.objects, ...(m.lights || doc.lights.length ? { lights: doc.lights } : {}), ...(m.interactions ? { interactions: doc.interactions } : {}), ...(doc.signs ? { signs: doc.signs } : {}), ...(doc.layers && doc.legend ? { layers: doc.layers, legend: doc.legend } : {}) } : m));
  }
  return { ...raw, maps, rooms };
}

export const placeItems = (doc: SceneDoc) => doc.objects.flatMap((o) => (o.item ? [{ item: o.item, at: o.at }] : []));

export { placeInSeason };
