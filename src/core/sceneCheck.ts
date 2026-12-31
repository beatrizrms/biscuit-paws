// Conferência das cenas: o que as peças fixas de um mapa podem atrapalhar no resto do jogo, em cada estação. Quem
// anda pela cena, aparece nela ou é posto ali desvia da peça (openSpot.ts, path.ts), então não entra aqui.
// Usado pelo npm run check (o que faria o jogo quebrar) e pelo editor de cena (também o que fica no caminho).
// Puro: sem Phaser, DOM ou window.
import { mapInSeason } from './calendar';
import type { RawContent } from './content';
import { openSpot, settle } from './openSpot';
import { findPath } from './path';
import { footprintOf, reachableCells, solidGrid, validateMap, type Cell, type MapData, type MapObject } from './map';

/** Célula que o jogo usa e que precisa ficar livre: a porta, o mini game. */
export interface UsedCell {
  map: string;
  at: Cell;
  /** O que acontece ali, para a mensagem ("a porta do mercado"). */
  why: string;
}

export interface SceneWarning {
  map: string;
  /** Estação do problema. */
  season: string;
  /** Igual em todas as estações: junta as repetidas. */
  key: string;
  text: string;
  at: Cell;
  /** A peça que está ali. */
  piece?: string;
}

const exists = (raw: RawContent) => (t: string) => !!raw.catalog.tiles[t];

/** As células da linha reta (ou em L: primeiro para o lado, depois para cima ou para baixo) entre os pontos. */
export function walkLine(points: readonly Cell[]): Cell[] {
  const out: Cell[] = points[0] ? [points[0]] : [];
  for (let i = 1; i < points.length; i++) {
    let [c, r] = points[i - 1]!;
    const [tc, tr] = points[i]!;
    while (c !== tc) out.push([(c += Math.sign(tc - c)), r]);
    while (r !== tr) out.push([c, (r += Math.sign(tr - r))]);
  }
  return out;
}

/** O que o jogo põe por cima do mapa em algum momento (enfeites de encontro, inauguração, montes de neve dos pedidos). */
function extraObjects(raw: RawContent): { map: string; why: string; season?: string; objects: MapObject[] }[] {
  const out: { map: string; why: string; season?: string; objects: MapObject[] }[] = [];
  for (const g of raw.festive.gatherings ?? []) {
    const map = (g.partyWhen as { location?: string }).location;
    if (map) out.push({ map, why: `o encontro "${g.name}"`, season: g.season, objects: (g.decor ?? []).map((d, i) => ({ id: `gathering_decor_${i}`, tile: d.tile, at: [...d.at] as Cell })) });
  }
  const prep = raw.business.openingPrep;
  if (prep?.decor) out.push({ map: 'map.street', why: 'a festa da inauguração', objects: prep.decor.map((d, i) => ({ id: `obj.opening_decor_${i}`, tile: d.tile, at: [...d.at] as Cell, ...(d.lift ? { lift: d.lift } : {}) })) });
  for (const p of raw.jobs.points) if (p.marker && p.map !== raw.world.homeMap) out.push({ map: p.map, why: `um pedido da vila (${p.id})`, objects: [{ id: `marker.${p.id}`, tile: p.marker, at: p.at }] });
  return out;
}

/**
 * O que o jogo põe por cima do mapa em algum momento (já fora do caminho das peças fixas: settle) deixaria o mapa
 * inválido naquele dia, e o jogo pararia ao entrar nele. Também recusa seasons/seasonAt no mapa do café, que não troca de peças com a estação.
 */
export function validateScenes(raw: RawContent): string[] {
  const errors: string[] = [];
  const home = raw.maps.find((m) => m.id === raw.world.homeMap);
  for (const o of home?.objects ?? []) if (o.seasons || o.seasonAt) errors.push(`${home!.id}: objeto "${o.id}": o café não troca de peças com a estação (seasons/seasonAt)`);
  for (const x of extraObjects(raw)) {
    const map = raw.maps.find((m) => m.id === x.map);
    if (!map) continue;
    const seasons = x.season ? [x.season] : raw.seasons.order;
    const found = new Set<string>();
    for (const s of seasons) {
      const m = mapInSeason(raw.seasons, map, s, exists(raw));
      const before = new Set(validateMap(m, raw.catalog));
      for (const e of validateMap({ ...m, objects: [...m.objects, ...settle(m, raw.catalog, x.objects)] }, raw.catalog)) {
        if (before.has(e) || found.has(e)) continue;
        found.add(e);
        errors.push(`${e}: lugar usado por ${x.why} (${raw.seasons.names[s] ?? s})`);
      }
    }
  }
  return errors;
}

/** O que precisa daquela célula livre: portas e mini games. */
export function usedCells(raw: RawContent): UsedCell[] {
  const out: UsedCell[] = [];
  const add = (map: string | undefined, at: readonly number[] | undefined, why: string) => {
    if (map && at && at.length === 2) out.push({ map, at: [at[0]!, at[1]!], why });
  };
  for (const m of raw.maps) {
    for (const d of m.doors ?? []) add(m.id, d.at, `a porta ${d.hours?.name ?? d.id}`);
  }
  for (const g of Object.values(raw.minigames.games) as unknown as { map?: string; start?: Cell; goal?: Cell; catSpawn?: Cell; catAt?: Cell; obstacles?: { path: Cell[] }[] }[]) {
    for (const c of [g.start, g.goal, g.catSpawn, g.catAt, ...(g.obstacles ?? []).flatMap((o) => walkLine(o.path))]) add(g.map, c, 'um mini game');
  }
  return out;
}

/** Passagem livre mínima, em pixels: a caixa dos pés da personagem (data/player.json: feet) com uma folga. */
const MIN_GAP = 18;

/**
 * As células de solidGrid mais as que o ajuste fino (nudge) deixou estreitas: a colisão anda com a peça, e o que ela
 * invade da célula do lado pode não deixar passar.
 */
export function blockedGrid(map: MapData, catalog: RawContent['catalog']): boolean[][] {
  const grid = solidGrid(map, catalog).map((r) => [...r]);
  const ts = map.tileSize;
  const taken = new Map<string, [left: number, right: number]>();
  for (const o of map.objects) {
    const def = catalog.tiles[o.tile];
    if (!def?.solid || !o.nudge?.[0]) continue;
    for (const [c, r] of footprintOf(o.at, def)) {
      const side = Math.sign(o.nudge[0]);
      const key = `${c + side},${r}`;
      const now = taken.get(key) ?? [0, 0];
      const i = side > 0 ? 0 : 1;
      now[i] = Math.max(now[i], Math.abs(o.nudge[0]));
      taken.set(key, now);
    }
  }
  for (const [key, [left, right]] of taken) {
    const [c, r] = key.split(',').map(Number) as Cell;
    if (grid[r]?.[c] === false && ts - left - right < MIN_GAP) grid[r]![c] = true;
  }
  return grid;
}

/**
 * O que ficou no caminho: célula usada embaixo de uma peça sólida, porta sem acesso a pé e interação sem lugar para
 * ela parar perto. São avisos: o mapa abre, mas alguma coisa atravessa a peça ou não dá para chegar.
 */
export function sceneWarnings(raw: RawContent, map: MapData, cells: readonly UsedCell[] = usedCells(raw)): SceneWarning[] {
  const out: SceneWarning[] = [];
  const nameOf = (id: string) => raw.npcs.npcs.find((n) => n.id === id)?.name ?? id;
  const jumps = (map.doors ?? []).filter((d) => d.to === map.id).map((d) => ({ from: d.at, to: d.spawn }));
  for (const season of raw.seasons.order) {
    const m = mapInSeason(raw.seasons, map, season, exists(raw));
    const solid = blockedGrid(m, raw.catalog);
    const seen = new Set<string>();
    const warn = (key: string, text: string, at: Cell) => {
      if (seen.has(key)) return;
      seen.add(key);
      const piece = m.objects.find((o) => raw.catalog.tiles[o.tile]?.solid && footprintOf(o.at, raw.catalog.tiles[o.tile]!).some(([c, r]) => r === at[1] && Math.abs((o.nudge?.[0] ?? 0) / m.tileSize + c - at[0]) < 1))?.id;
      out.push({ map: map.id, season, key, text, at, ...(piece ? { piece } : {}) });
    };
    for (const u of cells) if (u.map === map.id && solid[u.at[1]]?.[u.at[0]]) warn(`used:${u.at.join()}:${u.why}`, `tapa ${u.why}`, u.at);
    // O passeio desvia das peças: só não dá se elas fecharem a passagem de um lado ao outro.
    for (const w of raw.npcs.walks ?? []) {
      if (w.map !== map.id) continue;
      const [from, to] = [openSpot(m, raw.catalog, w.path[0]), openSpot(m, raw.catalog, w.path[1])];
      if (!findPath(solid, from, to)) warn('walk', `As peças fecham a passagem de um lado ao outro: ${nameOf(w.npc)} não tem por onde passar`, walkLine(w.path as Cell[]).find(([c, r]) => solid[r]?.[c]) ?? from);
    }
    const reach = reachableCells(solid, openSpot(m, raw.catalog, m.spawn.player), jumps);
    for (const d of m.doors ?? []) if (!solid[d.at[1]]?.[d.at[0]] && !reach[d.at[1]]?.[d.at[0]]) warn(`door:${d.id}`, `Não dá para chegar a pé na porta ${d.hours?.name ?? d.id}`, d.at);
    for (const i of m.interactions ?? []) {
      const n = i.reach ?? 1;
      let ok = false;
      for (let r = i.at[1] - n; !ok && r <= i.at[1] + n; r++) for (let c = i.at[0] - n; !ok && c <= i.at[0] + n; c++) ok = !!reach[r]?.[c];
      if (!ok) warn(`int:${i.id}`, `Não dá para chegar perto do ponto de interação ${i.id}`, i.at);
    }
    // O que ela perde na estação: a peça sumiu e levou o ponto de interação.
    for (const i of map.interactions ?? []) if (i.of && !(m.interactions ?? []).some((x) => x.id === i.id)) warn(`gone:${i.id}`, `O ponto de interação ${i.id} some com a peça dele`, i.at);
  }
  return out;
}
