// Sombra na parede (decisão 395): o que está pendurado ou encostado nela joga uma sombra curta para a direita e para
// baixo (a luz da arte vem de cima, à esquerda), e a moldura do teto sombreia a faixa logo embaixo. Calcula só onde vai
// cada desenho, em pixels do mundo; quem pinta é src/game/AmbienceLayer.ts. Números em data/daynight.json: wallShadow.
// Puro: sem Phaser, DOM ou window.
import type { MapData, MapSprite, ResolvedMap } from './map';
import type { TileCatalog } from './tiles';

export interface WallShadowConfig {
  /** Cor e opacidade da silhueta. */
  color: string;
  alpha: number;
  /** Quanto a silhueta anda (px do mundo): o que está pendurado e o móvel encostado (mais longe da parede). */
  hung: [number, number];
  standing: [number, number];
  /** Acabamentos (tiles) que também jogam sombra: a trepadeira, o pilar. */
  trims: string[];
  /** Moldura do teto: os tiles dela, onde a sombra começa (px do alto da célula), a altura e a opacidade. */
  crown: { tiles: string[]; top: number; height: number; alpha: number };
  /** Paredes (começo do nome do tile) que não recebem sombra: a sebe do quintal. */
  skipWalls: string[];
}

/** Um pedaço de desenho (uma célula) que vira silhueta. */
export interface WallShape {
  sheet: string;
  frame: number;
  x: number;
  y: number;
  flipX: boolean;
  /** Quanto a silhueta andou em relação ao desenho. */
  shift: [number, number];
}

export interface WallShadows {
  /** As células de parede vista de frente: a sombra só aparece dentro delas. */
  walls: { x: number; y: number }[];
  shapes: WallShape[];
  crowns: { x: number; y: number; h: number }[];
}

/** Parede vista de frente: até estas linhas de altura, com chão embaixo (a lateral e a divisória são vistas de cima). */
const MAX_WALL_ROWS = 4;

export function wallShadowsOf(resolved: ResolvedMap, map: MapData, catalog: TileCatalog, cfg: WallShadowConfig): WallShadows {
  const ts = map.tileSize;
  const grid = map.layers.walls ?? [];
  const wallAt = (c: number, r: number) => {
    const ch = grid[r]?.[c];
    return ch && ch !== '.' ? map.legend[ch] : undefined;
  };
  const front = new Set<string>();
  for (let c = 0; c < map.size.cols; c++) {
    let run = 0;
    for (let r = 0; r <= map.size.rows; r++) {
      if (wallAt(c, r)) { run++; continue; }
      if (run && run <= MAX_WALL_ROWS && r < map.size.rows) for (let k = r - run; k < r; k++) {
        if (!cfg.skipWalls.some((p) => wallAt(c, k)!.startsWith(p))) front.add(`${c},${k}`);
      }
      run = 0;
    }
  }

  const objects = new Map(map.objects.map((o) => [o.id, o]));
  const shiftOf = (s: MapSprite): [number, number] | null => {
    if (!s.obj) return cfg.trims.includes(s.tile) ? cfg.hung : null;
    const obj = objects.get(s.obj);
    const def = obj && catalog.tiles[obj.tile];
    if (!obj || !def) return null;
    if (def.layer === 'wall') return cfg.hung;
    // Móvel (ou o que está em cima dele) encostado na parede: a célula logo acima da base é parede.
    const base = obj.at[1] + def.h - 1;
    return def.layer === 'object' && (front.has(`${obj.at[0]},${base}`) || front.has(`${obj.at[0]},${base - 1}`)) ? cfg.standing : null;
  };

  const shapes: WallShape[] = [];
  const crowns: WallShadows['crowns'] = [];
  for (const s of resolved.sprites) {
    if (!s.obj && cfg.crown.tiles.includes(s.tile) && front.has(`${s.col},${s.row}`)) crowns.push({ x: s.col * ts, y: s.row * ts + cfg.crown.top, h: cfg.crown.height });
    const shift = shiftOf(s);
    if (!shift) continue;
    const x = s.col * ts + (s.dx ?? 0) + shift[0], y = s.row * ts - (s.dy ?? 0) + shift[1];
    // Só o que toca alguma célula de parede.
    const near = [0, 1].some((a) => [0, 1].some((b) => front.has(`${Math.floor((x + a * (ts - 1)) / ts)},${Math.floor((y + b * (ts - 1)) / ts)}`)));
    if (near) shapes.push({ sheet: s.sheet, frame: s.frame, x, y, flipX: !!s.flipX, shift });
  }
  return { walls: [...front].map((k) => { const [c, r] = k.split(',').map(Number) as [number, number]; return { x: c * ts, y: r * ts }; }), shapes, crowns };
}
