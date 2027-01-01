// Luz e sombra de ambiente (sem mudar a arte): onde vai sombra de contato embaixo dos objetos, o escurecido onde
// a parede encontra o chão (oclusão) e a luz das janelas no piso. Calcula só as formas, em pixels do mundo, a
// partir do mapa; quem desenha é src/game/AmbienceLayer.ts. Números em data/daynight.json: ambience.
// Puro: sem Phaser, DOM ou window.
import type { MapData } from './map';
import type { WallShadowConfig } from './wallShadow';
import { frameOf, sheetResolution, type TileCatalog, type TileDef } from './tiles';

export interface AmbienceConfig {
  /** Sombra de contato: opacidade no centro, altura (px) e largura em relação à peça. */
  shadowAlpha: number;
  shadowHeight: number;
  shadowWidth: number;
  /** Sombra dos que andam (personagem, gatos, NPCs): largura em px. */
  /**
   * Sombra de quem anda: largura (pessoa; no gato, a mínima: a dele é a das patas na pose, mais catPad); quanto ela sobe a partir da base do quadro (lift: a sola fica dentro
   * da sombra, sem parecer flutuando), a opacidade e a altura (mais fina e escura que a dos móveis).
   */
  actorShadow: { person: number; cat: number; catPad?: number; personLift?: number; catLift?: number; alpha?: number; height?: number };
  /** Oclusão onde a parede encontra o chão: largura da faixa (px) e opacidade junto da parede. */
  edgeSize: number;
  edgeAlpha: number;
  /** Janelas (tiles) que jogam luz no piso nos interiores: até quantas células para baixo, quanto entorta, cor e opacidade de dia. */
  windowTiles: string[];
  windowLength: number;
  windowSkew: number;
  windowColor: string;
  windowAlpha: number;
  /** Escurecido macio nas bordas da tela (0 = sem). */
  vignetteAlpha: number;
  /** Sombra do que está pendurado ou encostado na parede, nos interiores (wallShadow.ts). */
  wallShadow: WallShadowConfig;
}

/**
 * Sombra de contato: centro da base da célula (x, y) e largura. A arte nem sempre encosta no fundo da célula (pote,
 * caminha, arranhador): com `tile` e o canto da peça (`left`, `top`), quem desenha mede a base desenhada e põe a
 * sombra ali; x, y e w ficam para quando não dá para medir.
 */
export interface ContactShadow {
  x: number;
  y: number;
  w: number;
  tile: string;
  left: number;
  top: number;
}

/** Faixa de oclusão junto da parede: retângulo e de que lado está a parede (o lado escuro). */
export interface WallEdge {
  x: number;
  y: number;
  w: number;
  h: number;
  wall: 'up' | 'left' | 'right';
}

/** Luz de janela no piso: os quatro cantos (topo junto da parede, base mais para dentro e entortada). */
export interface WindowLight {
  points: [number, number][];
}

export interface Ambience {
  shadows: ContactShadow[];
  edges: WallEdge[];
  windows: WindowLight[];
}

const EMPTY = '.';

/**
 * As formas do mapa: sombra embaixo de cada objeto que fica no chão (não os de cima do balcão nem os de parede/piso),
 * faixas onde a parede encontra o piso (em cima e dos lados de paredes verticais) e, nos interiores, a luz das janelas.
 */
export function ambienceOf(map: MapData, catalog: TileCatalog, cfg: AmbienceConfig, indoor: boolean): Ambience {
  const ts = map.tileSize;
  const walls = map.layers.walls ?? [];
  const rows = map.size.rows;
  const cols = map.size.cols;
  // Também contam como parede: peças da camada "wall" (a parede divisória que esconde uma passagem) e a base de uma
  // porta de passagem ainda desenhada (trancada): sem isso, o vão da passagem fechada ficava sem a sombra da parede.
  const extraWalls = new Set<string>();
  for (const obj of map.objects) {
    const def = catalog.tiles[obj.tile];
    if (!def) continue;
    const door = obj.id.startsWith('obj.door.');
    // Peça levantada (lift: o cartaz colado na fachada) só é desenhada na parede; a célula dela é piso e tem a sombra.
    if ((def.layer !== 'wall' && !door) || obj.lift) continue;
    for (let dy = door ? def.h - 1 : 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) extraWalls.add(`${obj.at[0] + dx},${obj.at[1] + dy}`);
  }
  const isWall = (c: number, r: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols && ((walls[r]?.[c] ?? EMPTY) !== EMPTY || extraWalls.has(`${c},${r}`));
  const isOpen = (c: number, r: number) => r >= 0 && r < rows && c >= 0 && c < cols && !isWall(c, r);

  const shadows: ContactShadow[] = [];
  for (const obj of map.objects) {
    const def = catalog.tiles[obj.tile];
    // Só o que fica no chão: objeto em cima de outro (lift: cafeteira no balcão) já tem a sombra do de baixo.
    if (!def || def.layer !== 'object' || obj.lift) continue;
    const [c0, r0] = obj.at;
    // A peça deslocada (shiftX: as prateleiras emendadas do corredor) leva a sombra junto.
    const dx = (obj.shiftX ?? 0) + (obj.nudge?.[0] ?? 0);
    const dy = obj.nudge?.[1] ?? 0;
    shadows.push({ x: (c0 + def.w / 2) * ts + dx, y: (r0 + def.h) * ts - 2 + dy, w: def.w * ts * cfg.shadowWidth, tile: obj.tile, left: c0 * ts + dx, top: r0 * ts + dy });
  }

  const edges: WallEdge[] = [];
  const e = cfg.edgeSize;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isWall(c, r)) continue;
      // Parede com piso embaixo: a faixa no topo do piso.
      if (isOpen(c, r + 1)) edges.push({ x: c * ts, y: (r + 1) * ts, w: ts, h: e, wall: 'up' });
      // Parede vertical (piso dos lados): faixa ao lado, só onde há piso também em cima ou embaixo (não no meio do muro de cima).
      const vertical = isWall(c, r - 1) || isWall(c, r + 1);
      if (vertical && isOpen(c - 1, r) && (isOpen(c - 1, r - 1) || isOpen(c - 1, r + 1))) edges.push({ x: c * ts - e, y: r * ts, w: e, h: ts, wall: 'right' });
      if (vertical && isOpen(c + 1, r) && (isOpen(c + 1, r - 1) || isOpen(c + 1, r + 1))) edges.push({ x: (c + 1) * ts, y: r * ts, w: e, h: ts, wall: 'left' });
    }
  }

  // A parede à esquerda do mapa (só acabamento, fora da grade) também faz a faixa no piso.
  if (map.margin?.left) for (let r = 0; r < rows; r++) if (isOpen(0, r)) edges.push({ x: 0, y: r * ts, w: e, h: ts, wall: 'left' });

  const windows: WindowLight[] = [];
  if (indoor) {
    for (const obj of map.objects) {
      if (!cfg.windowTiles.includes(obj.tile)) continue;
      const def = catalog.tiles[obj.tile];
      if (!def) continue;
      const [c0, r0] = obj.at;
      // O piso começa na primeira linha aberta embaixo da janela.
      let floorRow = r0 + def.h;
      while (floorRow < rows && isWall(c0, floorRow)) floorRow++;
      if (floorRow >= rows) continue;
      const x0 = c0 * ts + (obj.nudge?.[0] ?? 0);
      const x1 = x0 + def.w * ts;
      const y0 = floorRow * ts;
      const y1 = Math.min(rows, floorRow + cfg.windowLength) * ts;
      const k = cfg.windowSkew;
      // Um pouco mais larga embaixo (a luz abre) e entortada para o lado (o sol vem de cima e de lado).
      windows.push({ points: [[x0, y0], [x1, y0], [x1 + k + ts * 0.25, y1], [x0 + k - ts * 0.25, y1]] });
    }
  }
  return { shadows, edges, windows };
}

/**
 * Onde as patas começam e terminam numa linha da folha (px do quadro; right é a borda de fora): o que está desenhado
 * na faixa [top, bottom] em qualquer um dos quadros, para a sombra não mudar de tamanho a cada passo. null = nada ali.
 */
export function footSpan(solid: (x: number, y: number) => boolean, size: number, frames: number, top: number, bottom: number): { left: number; right: number } | null {
  let left = size;
  let right = -1;
  for (let f = 0; f < frames; f++)
    for (let y = top; y <= bottom; y++)
      for (let x = 0; x < size; x++)
        if (solid(f * size + x, y)) {
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
  return right < 0 ? null : { left, right: right + 1 };
}

/** A base desenhada de uma peça, em px do mundo a partir do canto dela: a última linha com pixel e onde ela começa e termina. */
export interface DrawnFoot {
  bottom: number;
  left: number;
  right: number;
}

/** A base de uma peça é a faixa desenhada mais baixa: até esta fração da altura do quadro acima do último pixel. */
const FOOT_BAND = 0.12;

/** Mede a base desenhada (a peça inteira, todas as células). `solid`: tem desenho neste pixel da folha? null = vazia. */
export function drawnFoot(catalog: TileCatalog, def: TileDef, solid: (x: number, y: number) => boolean): DrawnFoot | null {
  const fs = catalog.tileSize * sheetResolution(catalog, def.sheet);
  const columns = catalog.sheets[def.sheet]!.columns;
  const rows = new Map<number, { x0: number; x1: number }>();
  for (let dy = 0; dy < def.h; dy++) {
    for (let dx = 0; dx < def.w; dx++) {
      const frame = frameOf(catalog, def, dx, dy);
      const fx = (frame % columns) * fs;
      const fy = Math.floor(frame / columns) * fs;
      for (let y = 0; y < fs; y++) {
        for (let x = 0; x < fs; x++) {
          if (!solid(fx + x, fy + y)) continue;
          const gy = dy * fs + y;
          const gx = dx * fs + x;
          const row = rows.get(gy);
          if (row) {
            row.x0 = Math.min(row.x0, gx);
            row.x1 = Math.max(row.x1, gx);
          } else rows.set(gy, { x0: gx, x1: gx });
        }
      }
    }
  }
  if (rows.size === 0) return null;
  const k = catalog.tileSize / fs; // px da arte -> px do mundo (folha de 64 px: 0,5)
  const bottom = Math.max(...rows.keys());
  const band = [...rows].filter(([y]) => y >= bottom - fs * FOOT_BAND).map(([, r]) => r);
  return { bottom: (bottom + 1) * k, left: Math.min(...band.map((r) => r.x0)) * k, right: (Math.max(...band.map((r) => r.x1)) + 1) * k };
}
