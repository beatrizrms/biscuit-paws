// Acabamento das cenas ao ar livre (decisão 348), sem mudar os PNGs: o chão mais calmo que os objetos, com desenho de
// piso e a grama entrando na beira da pedra; as plantas no pé das peças; e o sol, que joga a sombra de tudo para o
// mesmo lado. Aqui ficam as contas sobre pixels (RGBA); quem desenha é src/game/SceneryLayer.ts. Números em data/scenery.json.
// Puro: sem Phaser, DOM ou window.
import type { FountainConfig } from './fountain';
import type { MapData } from './map';
import type { Rng } from './rng';
import type { TileCatalog } from './tiles';

export type Rgb = [number, number, number];

export interface PavingRing {
  /** Raio de dentro e de fora, em px do jogo (antes de achatar). */
  from: number;
  to: number;
  /** Quantas pedras dão a volta. */
  stones: number;
  color: Rgb;
  /** Começa meia pedra depois (as emendas não coincidem com as do anel vizinho). */
  shifted?: boolean;
}

export interface GroundTint {
  /** Cor (multiplica) da grama nas manchas escuras e nas claras. */
  shade: Rgb;
  light: Rgb;
}

export interface GroundConfig {
  /** Desenho da grama (um tile grande que se repete); `color`: a cor média dele em cada estação (sem ela, fica o piso do mapa: neve). */
  lawn?: { tile: string; contrast: number; color: Record<string, Rgb> };
  /** Quanto do contraste do desenho fica (1 = como na arte). */
  stoneContrast: number;
  grassContrast: number;
  stoneTint: Rgb;
  grass: GroundTint;
  /** Cor (multiplica) da pedra encostada na grama: o rejunte com terra. */
  rim: Rgb;
  /** Exceções por estação (inverno: neve). */
  seasons?: Record<string, Partial<GroundTint> & { rim?: Rgb }>;
  /** Desenho no piso em volta da peça `of` (centro = o meio da base dela, `dy` px para baixo); squash achata os círculos. */
  rings?: { of: string; dy?: number; squash: number; list: PavingRing[] };
  /** Tufos de grama: na beira da pedra e soltos no gramado. noTufts: estações sem eles. */
  tufts?: { edge: number; open: number; noTufts?: string[]; /** Os soltos também deitados no chão (onde ela põe móveis). */ flat?: boolean };
  /** O que é cada tile do piso, pelo começo do nome (1 grama, 0 pedra, -1 mistura); sem isto, pelos cantos _gpgp. */
  kinds?: Record<string, number>;
  /** Cor média da pedra, quando não há célula só de pedra (as pedras soltas do jardim). */
  stone?: Rgb;
}

/** Um lugar do mapa: a partir da base de uma peça (`of`) ou de um ponto fixo (`at`, em células). */
export interface SceneryAnchor {
  /** Peça do mapa em que se encosta (mudou de lugar, vai junto; saiu, some). */
  of?: string;
  at?: [number, number];
}

/** Canteiro de terra rente à parede ou à sebe, com beirada de pedra. */
export interface BedSpec extends SceneryAnchor {
  /** De onde até onde (px do jogo, a partir do lugar) e quanto avança no chão. */
  from: number;
  to: number;
  depth: number;
}

export interface PlantSpec extends SceneryAnchor {
  /** Tile da planta (muda com a estação, como as peças do mapa). */
  tile: string;
  /** Do lugar (o meio da base da peça) até o meio da base dela, em px do jogo. */
  dx: number;
  dy: number;
  /** Espelhada (duas iguais perto não parecem carimbo). */
  flip?: boolean;
  /** Estações em que ela não aparece (as miúdas, embaixo da neve). */
  notIn?: string[];
  /** Some enquanto houver um móvel na célula dela (o jardim é mobiliado por quem joga). */
  yields?: boolean;
}

export interface MapScenery {
  seed: number;
  /** Só neste cômodo, e só depois de reformado (o jardim fica dentro do mapa do café). */
  room?: string;
  /** Primeira linha (célula) que é chão; sem isto, a de baixo da última parede. */
  top?: number;
  /** Cores da terra dos canteiros por estação (default: as outras). */
  beds?: { soil: Record<string, Rgb>; edge: Record<string, Rgb>; list: BedSpec[] };
  ground: GroundConfig;
  /** Plantas no pé das peças. As de tile sólido (moitas) fecham o caminho da personagem (plantBoxes); as outras, não. */
  plants: PlantSpec[];
}

export interface SunConfig {
  /** Cada px de altura vai parar tantos px para o lado e para cima. */
  dx: number;
  dy: number;
  color: string;
  /** Opacidade com sol, e a fração que sobra nos outros climas. */
  alpha: number;
  weather: Record<string, number>;
  /** Tiles (começo do nome) que não jogam sombra: fachadas, luzes penduradas. */
  noShadow: string[];
  /** Luz quente que entra pelo canto de cima. */
  glow: { color: string; alpha: number };
}

export interface SceneryData {
  schemaVersion: 1;
  sun: SunConfig;
  /** Água em movimento: tile -> onde ela cai e respinga. */
  fountains: Record<string, FountainConfig>;
  maps: Record<string, MapScenery>;
}

/** O que é cada célula do piso, pelo nome do tile (`kinds`, ou os cantos: g = grama, p = pedra): 1 grama, 0 pedra, -1 mistura. */
export function groundCells(map: MapData, kinds?: Record<string, number>): Int8Array {
  const { cols, rows } = map.size;
  const out = new Int8Array(cols * rows).fill(-1);
  (map.layers.floor ?? []).forEach((line, r) => {
    [...line].forEach((ch, c) => {
      const kind = Object.entries(kinds ?? {}).find(([prefix]) => map.legend[ch]?.startsWith(prefix));
      if (kind) out[r * cols + c] = kind[1];
      const corners = /_([gp]{4})$/.exec(map.legend[ch] ?? '')?.[1];
      if (corners === 'gggg') out[r * cols + c] = 1;
      else if (corners === 'pppp') out[r * cols + c] = 0;
    });
  });
  return out;
}

/** Ruído macio de 0 a 1, com manchas do tamanho `cell` (px). */
export function softNoise(rng: Rng, w: number, h: number, cell: number): Float32Array {
  const gw = Math.ceil(w / cell) + 2;
  const grid = Float32Array.from({ length: gw * (Math.ceil(h / cell) + 2) }, () => rng.next());
  const out = new Float32Array(w * h);
  const ease = (f: number) => f * f * (3 - 2 * f);
  for (let y = 0; y < h; y++) {
    const gy = Math.floor(y / cell);
    const f = ease(y / cell - gy);
    for (let x = 0; x < w; x++) {
      const gx = Math.floor(x / cell);
      const e = ease(x / cell - gx);
      const i = gy * gw + gx;
      out[y * w + x] = (grid[i]! * (1 - e) + grid[i + 1]! * e) * (1 - f) + (grid[i + gw]! * (1 - e) + grid[i + gw + 1]! * e) * f;
    }
  }
  return out;
}

/** Média numa janela quadrada (2 * r + 1), passada duas vezes (soma que anda: o custo não depende de r). */
function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const k = 1 / (2 * r + 1);
  let a = src;
  let b = new Float32Array(w * h);
  const sums = new Float32Array(w);
  for (let t = 0; t < 2; t++) {
    for (let y = 0; y < h; y++) {
      const o = y * w;
      const last = o + w - 1;
      let s = a[o]! * r;
      for (let x = 0; x <= r; x++) s += a[Math.min(last, o + x)]!;
      for (let x = 0; x < w; x++) {
        b[o + x] = s * k;
        s += a[x + r + 1 < w ? o + x + r + 1 : last]! - a[x > r ? o + x - r : o]!;
      }
    }
    // Na vertical, linha por linha (na ordem da memória), com uma soma por coluna.
    const c = a === src ? new Float32Array(w * h) : a;
    for (let x = 0; x < w; x++) {
      sums[x] = b[x]! * r;
      for (let y = 0; y <= r; y++) sums[x]! += b[Math.min(h - 1, y) * w + x]!;
    }
    for (let y = 0; y < h; y++) {
      const add = Math.min(h - 1, y + r + 1) * w;
      const sub = Math.max(0, y - r) * w;
      for (let x = 0; x < w; x++) {
        c[y * w + x] = sums[x]! * k;
        sums[x]! += b[add + x]! - b[sub + x]!;
      }
    }
    a = c;
  }
  return a;
}

export interface GroundInput {
  /** RGBA do piso inteiro; é pintado por cima. */
  px: Uint8ClampedArray;
  w: number;
  h: number;
  /** groundCells e o lado da célula, em px da imagem. */
  cells: Int8Array;
  cell: number;
  /** Primeira linha (px da imagem) que se vê como chão. */
  top: number;
  /** Px da imagem por px do jogo. */
  res: number;
  /** Centro dos anéis, em px do jogo. */
  center: [number, number] | null;
  /** O desenho do gramado (GroundConfig.lawn), se já carregou. */
  lawn?: Pixels | null;
}

export interface GroundResult {
  /** Cor média da grama já pintada (os tufos saem dela). */
  grass: Rgb;
  /** Px da grama junto da pedra, e no meio do gramado claro (índices na imagem). */
  edge: number[];
  open: number[];
}

/** Pinta o chão: menos contraste, manchas largas de luz, anéis de laje e a beira da grama mais escura. */
/**
 * Troca um px pelo do gramado, sem carimbo: cada mancha do chão usa um pedaço diferente do desenho (que se repete sem
 * emenda), então o mesmo tufo não volta em fila.
 */
function lawnField(art: Pixels, contrast: number, grass: number[], rng: Rng, w: number, h: number, res: number): (px: Uint8ClampedArray, p: number, x: number, y: number) => void {
  const PATCHES = 7;
  const mean = [0, 1, 2].map((c) => {
    let sum = 0;
    for (let i = c; i < art.px.length; i += 4) sum += art.px[i]!;
    return sum / (art.w * art.h);
  });
  const [hw, hh] = [Math.ceil(w / 2), Math.ceil(h / 2)];
  const noise = softNoise(rng, hw, hh, 22 * res);
  const shifts = Array.from({ length: PATCHES }, () => [rng.int(0, art.w - 1), rng.int(0, art.h - 1)] as const);
  return (px, p, x, y) => {
    const [sx, sy] = shifts[Math.min(PATCHES - 1, Math.floor(noise[(y >> 1) * hw + (x >> 1)]! * PATCHES))]!;
    const i = (((y + sy) % art.h) * art.w + ((x + sx) % art.w)) * 4;
    for (let c = 0; c < 3; c++) px[p + c] = grass[c]! + (art.px[i + c]! - mean[c]!) * contrast;
  };
}

export function paintGround(g: GroundInput, cfg: GroundConfig, season: string, rng: Rng): GroundResult {
  const { px, w, h, cell, top, res } = g;
  const tint: GroundTint = { ...cfg.grass, ...cfg.seasons?.[season] };
  const rimTint = cfg.seasons?.[season]?.rim ?? cfg.rim;
  const cols = Math.round(w / cell);
  // As cores médias da grama e da pedra puras: nas células misturadas, cada px é da mais parecida.
  const sum = [[0, 0, 0, 0], [0, 0, 0, 0]];
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const kind = g.cells[Math.floor(y / cell) * cols + Math.floor(x / cell)]!;
      if (kind < 0) continue;
      const s = sum[kind]!;
      const p = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) s[c]! += px[p + c]!;
      s[3]!++;
    }
  }
  const mean = sum.map((s) => [0, 1, 2].map((c) => s[c]! / Math.max(1, s[3]!)));
  if (cfg.stone) mean[0] = cfg.stone;
  const color = cfg.lawn?.color[season];
  const drawn = g.lawn && color ? { art: g.lawn, color } : null;
  const ms = mean[0]!;
  const old = mean[1]!;
  // O gramado troca o desenho e a cor da grama do piso.
  const mg = drawn?.color ?? old;
  // O que é macio (a beira arredondada, a distância dela, as manchas de luz) é calculado na metade do tamanho.
  const hw = Math.ceil(w / 2);
  const hh = Math.ceil(h / 2);
  let mask: Float32Array = new Float32Array(hw * hh);
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < hw; x++) {
      const kind = g.cells[Math.floor((y * 2) / cell) * cols + Math.floor((x * 2) / cell)]!;
      if (kind >= 0) mask[y * hw + x] = kind;
      else {
        const p = (y * 2 * w + x * 2) * 4;
        let closer = 0;
        for (let c = 0; c < 3; c++) closer += (px[p + c]! - ms[c]!) ** 2 - (px[p + c]! - old[c]!) ** 2;
        mask[y * hw + x] = closer > 0 ? 1 : 0;
      }
    }
  }
  // As pedras soltas (cfg.stone) são miúdas: um borrão menor, senão somem.
  mask = boxBlur(mask, hw, hh, cfg.stone ? 1 : 2).map((v) => (v > 0.5 ? 1 : 0));
  const near = boxBlur(mask, hw, hh, 5);
  const large = softNoise(rng, hw, hh, 37.5 * res);
  const small = softNoise(rng, hw, hh, 15 * res);
  const rings = (g.center ? (cfg.rings?.list ?? []) : []).map((r) => ({ ...r, from: r.from * res, to: r.to * res, tones: Array.from({ length: r.stones }, () => 0.94 + rng.next() * 0.12) }));
  const squash = cfg.rings?.squash ?? 1;
  const [cx, cy] = [(g.center?.[0] ?? 0) * res, (g.center?.[1] ?? 0) * res];
  const outer = Math.max(0, ...rings.map((r) => r.to));
  const edge: number[] = [];
  const open: number[] = [];
  const total = [0, 0, 0, 0];
  // A cor nova de cada px só depende da antiga, do degrau de luz e de ser beira: contas prontas numa tabela.
  // Cinco degraus de luz: manchas com beira, como num desenho, e não um degradê.
  const STEPS = 5;
  const table = (color: (v: number, c: number, q: number, rim: boolean) => number) =>
    Uint8ClampedArray.from({ length: STEPS * 2 * 3 * 256 }, (_, k) => color(k & 255, (k >> 8) % 3, Math.floor(k / 1536) / STEPS, Math.floor(k / 768) % 2 === 1));
  const grassOf = table((v, c, q, rim) => (mg[c]! + (v - mg[c]!) * cfg.grassContrast) * ((1 - q) * tint.shade[c]! + q * tint.light[c]!) * (rim ? 0.85 : 1));
  const lawn = drawn && cfg.lawn ? lawnField(drawn.art, cfg.lawn.contrast, mg, rng, w, h, res) : null;
  const stoneOf = table((v, c, q, rim) => (ms[c]! + (v - ms[c]!) * cfg.stoneContrast) * cfg.stoneTint[c]! * (0.93 + 0.12 * q) * (rim ? rimTint[c]! : 1));
  for (let y = top; y < h; y++) {
    const dy = (y - cy) * squash;
    const ringRow = rings.length > 0 && Math.abs(dy) < outer;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      const m = (y >> 1) * hw + (x >> 1);
      const q = Math.min(STEPS - 1, Math.floor((large[m]! * 0.65 + small[m]! * 0.35) * STEPS));
      const nr = near[m]!;
      if (mask[m]) {
        const rim = nr < 0.72;
        const o = (q * 2 + (rim ? 1 : 0)) * 768;
        if (lawn) lawn(px, p, x, y);
        px[p] = grassOf[o + px[p]!]!;
        px[p + 1] = grassOf[o + 256 + px[p + 1]!]!;
        px[p + 2] = grassOf[o + 512 + px[p + 2]!]!;
        // Um px a cada quatro basta para sortear onde nascem os tufos.
        if (!(x & 1) && !(y & 1)) {
          if (nr < 0.62) edge.push(i);
          else if (q > 2) open.push(i);
        }
        if (rim) continue;
        total[0]! += px[p]!;
        total[1]! += px[p + 1]!;
        total[2]! += px[p + 2]!;
        total[3]!++;
        continue;
      }
      const rim = nr > 0.12;
      if (ringRow && Math.abs(x - cx) < outer) {
        const d = Math.hypot(x - cx, dy);
        const r = rings.find((e) => d >= e.from && d < e.to);
        if (r) {
          const a = ((Math.atan2(dy, x - cx) + Math.PI) / (2 * Math.PI)) * r.stones + (r.shifted ? 0.5 : 0);
          const across = (a % 1) * (((r.from + r.to) * Math.PI) / r.stones);
          const joint = across < 2 || d < r.from + 2;
          const lit = !joint && (across < 4 || d < r.from + 4);
          const k = r.tones[Math.floor(a) % r.stones]! * (joint ? 0.66 : lit ? 1.08 : 1);
          for (let c = 0; c < 3; c++) px[p + c] = r.color[c]! * k * (rim ? rimTint[c]! : 1);
          continue;
        }
      }
      const o = (q * 2 + (rim ? 1 : 0)) * 768;
      px[p] = stoneOf[o + px[p]!]!;
      px[p + 1] = stoneOf[o + 256 + px[p + 1]!]!;
      px[p + 2] = stoneOf[o + 512 + px[p + 2]!]!;
    }
  }
  return { grass: [0, 1, 2].map((c) => total[c]! / Math.max(1, total[3]!)) as Rgb, edge, open };
}

/** Pinta um canteiro: terra com torrões, sombra da parede no alto e a beirada de pedra em volta (px da imagem). */
export function paintBed(px: Uint8ClampedArray, w: number, box: { x: number; y: number; w: number; h: number }, soil: Rgb, edge: Rgb, rng: Rng): void {
  const EDGE = 5;
  for (let y = 0; y < box.h; y++) {
    for (let x = 0; x < box.w; x++) {
      const X = box.x + x;
      if (X < 0 || X >= w || (box.y + y) * w * 4 >= px.length) continue;
      const side = Math.min(x, box.w - 1 - x);
      const front = box.h - 1 - y;
      // Cantos da frente arredondados.
      if (side + front < 3) continue;
      const near = Math.min(side, front);
      let k = 1;
      let color = soil;
      if (near < EDGE) {
        color = edge;
        const along = front < EDGE ? x : y;
        k = near === 0 ? 0.55 : near === EDGE - 1 ? 0.7 : along % 18 < 2 ? 0.72 : near === EDGE - 2 ? 1.1 : 0.96;
      } else {
        const r = rng.next();
        // Terra com torrões; coberta de neve, lisa.
        const snow = soil[0] > 200;
        k = (snow ? 1 : r < 0.08 ? 0.78 : r > 0.94 ? 1.25 : 1) * (y < 4 ? (snow ? 0.9 : 0.7) : 1);
      }
      const p = ((box.y + y) * w + X) * 4;
      for (let c = 0; c < 3; c++) px[p + c] = color[c]! * k;
      px[p + 3] = 255;
    }
  }
}

export interface Pixels {
  w: number;
  h: number;
  px: Uint8ClampedArray;
}

/** Um tufo de grama com `blades` folhas, nas cores da grama do mapa; a base fica na última linha. */
export function tuftPixels(rng: Rng, blades: number, grass: Rgb): Pixels {
  const w = blades * 5 + 6;
  const h = 22;
  const px = new Uint8ClampedArray(w * h * 4);
  for (let b = 0; b < blades; b++) {
    const x = 3 + b * 5 + rng.int(-1, 1);
    const tall = rng.int(8, 18);
    const lean = rng.int(-1, 1);
    const k = [0.72, 0.9, 1.08, 1.25][rng.int(0, 3)]!;
    for (let y = 0; y < tall; y++) {
      const at = Math.trunc(x + lean * (y / 7) ** 2);
      for (const u of [at, at + 1]) {
        if (u < 0 || u >= w) continue;
        const p = ((h - 1 - y) * w + u) * 4;
        px[p] = grass[0] * k;
        px[p + 1] = grass[1] * k;
        px[p + 2] = grass[2] * k * 0.9;
        px[p + 3] = 255;
      }
    }
  }
  return { w, h, px };
}

/** Só a parte desenhada da peça (a base fica na última linha), espelhada se pedido; null se não há desenho. */
export function trimmed(src: Pixels, flip = false): Pixels | null {
  let [x0, y0, x1, y1] = [src.w, src.h, -1, -1];
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      if (src.px[(y * src.w + x) * 4 + 3]! <= 40) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) return null;
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = ((y0 + y) * src.w + (flip ? x1 - x : x0 + x)) * 4;
      px.set(src.px.subarray(from, from + 4), (y * w + x) * 4);
    }
  }
  return { w, h, px };
}

/** O meio da base de uma peça do mapa, em px do jogo (null: a peça não está no mapa). */
export function baseOf(map: MapData, catalog: TileCatalog, id: string): [number, number] | null {
  const obj = map.objects.find((o) => o.id === id);
  const def = obj && catalog.tiles[obj.tile];
  const [nx, ny] = obj?.nudge ?? [0, 0];
  return def ? [(obj.at[0] + def.w / 2) * map.tileSize + (obj.shiftX ?? 0) + nx, (obj.at[1] + def.h) * map.tileSize + ny] : null;
}

/** O lugar de uma planta ou canteiro, em px do jogo (null: a peça não está no mapa). */
export function anchorOf(map: MapData, catalog: TileCatalog, a: SceneryAnchor): [number, number] | null {
  if (a.of) return baseOf(map, catalog, a.of);
  return a.at ? [a.at[0] * map.tileSize, a.at[1] * map.tileSize] : null;
}

/** Altura (px do jogo) do pé de uma planta que fecha o caminho. */
const PLANT_FOOT = 12;

/**
 * O pé das plantas que fecham o caminho (o tile é sólido: moitas, arbustos), em px do jogo: a personagem passa por
 * trás, não por dentro. As que cedem o lugar a um móvel (yields) e as miúdas não fecham. Na frente de uma porta,
 * também não.
 */
export function plantBoxes(map: MapData, catalog: TileCatalog, cfg: MapScenery, season: string): { x: number; y: number; w: number; h: number }[] {
  const ts = map.tileSize;
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (const p of cfg.plants) {
    const def = catalog.tiles[p.tile];
    const foot = anchorOf(map, catalog, p);
    if (!def?.solid || !foot || p.yields || p.notIn?.includes(season)) continue;
    const w = Math.round(def.w * ts * 0.75);
    const box = { x: foot[0] + p.dx - w / 2, y: foot[1] + p.dy - PLANT_FOOT, w, h: PLANT_FOOT };
    if ((map.doors ?? []).some((d) => box.x < (d.at[0] + 1) * ts && box.x + w > d.at[0] * ts && Math.abs(box.y - d.at[1] * ts) < ts * 2)) continue;
    out.push(box);
  }
  return out;
}

/** Quanto o sol aparece agora (0 a 1): some à noite e enfraquece com chuva ou neve. */
export function sunStrength(sun: SunConfig, daylight: number, weather: string): number {
  return Math.max(0, Math.min(1, daylight)) * (sun.weather[weather] ?? 1);
}

/** Uma projeção (x + dx * altura, y - dy * altura) como giro, escala e giro (quem desenha só tem isso). */
export function shearParts(dx: number, dy: number): { outer: number; sx: number; sy: number; inner: number } {
  // [a c; b d] com y para baixo: o ponto (x, y) vai para (x - dx * y, dy * y).
  const [a, b, c, d] = [1, 0, -dx, dy];
  const [e, f, g, h] = [(a + d) / 2, (a - d) / 2, (b + c) / 2, (b - c) / 2];
  const [q, r] = [Math.hypot(e, h), Math.hypot(f, g)];
  const [a1, a2] = [Math.atan2(g, f), Math.atan2(h, e)];
  return { outer: (a2 + a1) / 2, sx: q + r, sy: q - r, inner: (a2 - a1) / 2 };
}

const HEX = /^#[0-9a-f]{6}$/i;

export function validateScenery(data: SceneryData, maps: readonly MapData[], catalog: TileCatalog): string[] {
  const errors: string[] = [];
  const err = (m: string) => errors.push(`scenery: ${m}`);
  if (!HEX.test(data.sun.color) || !HEX.test(data.sun.glow.color)) err('sun: cor inválida');
  for (const [tile, f] of Object.entries(data.fountains)) {
    if (!catalog.tiles[tile]) err(`fountains: tile "${tile}" não existe`);
    if (!Number.isInteger(f.frames) || f.frames < 2 || f.fps <= 0) err(`fountains "${tile}": frames ou fps inválido`);
  }
  for (const [id, m] of Object.entries(data.maps)) {
    const map = maps.find((x) => x.id === id);
    if (!map) {
      err(`o mapa "${id}" não existe`);
      continue;
    }
    // Peça que saiu do mapa (no editor de cena) não é erro: o que estava encostado nela some junto.
    for (const p of [...m.plants, ...(m.beds?.list ?? [])]) {
      if (!p.of === !p.at) err(`"${id}": planta ou canteiro precisa de "of" ou "at" (um só)`);
    }
    if (m.ground.lawn && !catalog.tiles[m.ground.lawn.tile]) err(`"${id}": o gramado "${m.ground.lawn.tile}" não existe`);
    for (const p of m.plants) {
      if (!catalog.tiles[p.tile]) err(`"${id}": a planta "${p.tile}" não existe`);
    }
  }
  return errors;
}
