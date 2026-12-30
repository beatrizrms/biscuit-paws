// Os letreiros (MERCADO, VETERINÁRIA...): letras por código, não por IA. O jogo e o editor de cena escrevem por cima da
// fachada, no lugar que está em data/maps/<mapa>.json: signs (decisão 344); o import usa as mesmas letras no furgão.
import type { TileCatalog } from './tiles';

type Rgb = [number, number, number];

/** Letreiro de uma fachada. Mora no mapa dela, e vale para os tiles da lista em todas as estações. */
export interface MapSign {
  id: string;
  text: string;
  /** As fachadas que têm este letreiro (sem o prefixo da estação; as três cores do café usam o mesmo). */
  tiles: string[];
  /** Canto superior esquerdo do texto dentro da fachada, em pixels da arte (64 por célula). */
  at: [number, number];
  /** Tamanho de cada quadradinho da letra, em pixels da arte. */
  size: number;
  ink: Rgb;
  shadow: Rgb;
}

/** Letras 5x7 (I tem 3 de largura); o acento agudo fica nas 2 linhas de cima. */
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  'Ç': ['.####', '#....', '#....', '#....', '#....', '#....', '.####', '..#..'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
};
const ACUTE = ['...#.', '..#..'];
const PLAIN: Record<string, string> = { 'É': 'E', 'Á': 'A', 'Ó': 'O' };

const glyphsOf = (text: string) => [...text].map((ch) => ({ rows: FONT[PLAIN[ch] ?? ch], accent: ch in PLAIN }));

/** As letras que faltam na fonte. */
export const missingLetters = (text: string) => [...new Set([...text].filter((ch) => !FONT[PLAIN[ch] ?? ch]))];

/** Largura e altura do texto, com a sombra de 1 quadradinho. */
export function signSize(text: string, k: number): { w: number; h: number } {
  const glyphs = glyphsOf(text);
  const w = glyphs.reduce((sum, g) => sum + (g.rows?.[0]!.length ?? 0) * k, 0) + glyphs.length * k;
  // A cedilha desce uma linha além das 7.
  const rows = Math.max(...glyphs.map((g) => g.rows?.length ?? 0));
  return { w, h: (rows + (glyphs.some((g) => g.accent) ? 3 : 0) + 1) * k };
}

/** Os quadrados do texto a partir do canto dele, na ordem de pintar: a sombra e depois a letra. */
export function signCells(text: string, k: number): { x: number; y: number; shadow: boolean }[] {
  const glyphs = glyphsOf(text);
  const top = glyphs.some((g) => g.accent) ? 3 * k : 0;
  const out: { x: number; y: number; shadow: boolean }[] = [];
  let x = 0;
  for (const g of glyphs) {
    if (!g.rows) continue;
    const width = g.rows[0]!.length;
    for (const shadow of [true, false]) {
      const off = shadow ? k : 0;
      g.rows.forEach((row, ry) => [...row].forEach((c, rx) => { if (c === '#') out.push({ x: x + rx * k + off, y: top + ry * k + off, shadow }); }));
      const ax = x + Math.floor((width - 5) / 2) * k;
      if (g.accent) ACUTE.forEach((row, ry) => [...row].forEach((c, rx) => { if (c === '#') out.push({ x: ax + rx * k + off, y: top - (3 - ry) * k + off, shadow }); }));
    }
    x += (width + 1) * k;
  }
  return out;
}

/** Os letreiros de cada folha de fachadas, no lugar de cada versão de estação: onde escrever na imagem. */
export function signsOnSheets(catalog: TileCatalog, signs: readonly MapSign[], seasons: readonly string[]): Map<string, { sign: MapSign; x: number; y: number }[]> {
  const out = new Map<string, { sign: MapSign; x: number; y: number }[]>();
  for (const sign of signs) {
    const seen = new Set<string>();
    for (const tile of sign.tiles.flatMap((t) => [t, ...seasons.map((s) => `${s}_${t}`)])) {
      const def = catalog.tiles[tile];
      if (!def) continue;
      const cell = catalog.tileSize * (catalog.sheets[def.sheet]?.resolution ?? 1);
      const [x, y] = [def.col * cell + sign.at[0], def.row * cell + sign.at[1]];
      // As estações com o mesmo desenho apontam para o mesmo lugar da folha.
      const key = `${def.sheet}:${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.set(def.sheet, [...(out.get(def.sheet) ?? []), { sign, x, y }]);
    }
  }
  return out;
}

export function validateSigns(catalog: TileCatalog, map: { id: string; signs?: MapSign[] }): string[] {
  const errors: string[] = [];
  const err = (m: string) => errors.push(`${map.id}: ${m}`);
  const ids = new Set<string>();
  const tiles = new Set<string>();
  for (const s of map.signs ?? []) {
    if (ids.has(s.id)) err(`letreiro "${s.id}" repetido`);
    ids.add(s.id);
    const missing = missingLetters(s.text);
    if (!s.text || missing.length) err(`letreiro "${s.id}": sem desenho para as letras "${missing.join('')}"`);
    if (!Number.isInteger(s.size) || s.size < 1 || !s.at.every(Number.isInteger)) { err(`letreiro "${s.id}": at e size são números inteiros`); continue; }
    const { w, h } = signSize(s.text, s.size);
    for (const t of s.tiles) {
      if (tiles.has(t)) err(`a fachada "${t}" tem dois letreiros`);
      tiles.add(t);
      const def = catalog.tiles[t];
      if (!def) { err(`letreiro "${s.id}": tile inexistente "${t}"`); continue; }
      const cell = catalog.tileSize * (catalog.sheets[def.sheet]?.resolution ?? 1);
      if (s.at[0] < 0 || s.at[1] < 0 || s.at[0] + w > def.w * cell || s.at[1] + h > def.h * cell) err(`letreiro "${s.id}" sai da fachada "${t}"`);
    }
  }
  return errors;
}
