// Papéis de parede do salão desenhados no código (decisão 393): motivos grandes e calmos, nas cores dos móveis, sobre a
// mesma textura das pinturas lisas (`base`, o reboco creme). Todos emendam em 64 px. Sem gerar arte.
import { PNG } from 'pngjs';
import { wainscot } from './cafe-walls';

const TS = 64;
type RGB = [number, number, number];
type Paint = (x: number, y: number) => RGB;
const CREAM: RGB = [240, 228, 204];
const WOOD_DARK: RGB = [122, 78, 48];

const mod = (a: number, n: number) => ((a % n) + n) % n;
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** Sorteio fixo por posição (0..1): a mesma ripa ou tijolo sai sempre no mesmo tom. */
function noise(a: number, b: number, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Pinta o tile e soma a textura do reboco (`grain`: quanto dela aparece). */
function paper(base: PNG, paint: Paint, grain = 1): PNG {
  let mean = 0;
  for (let i = 0; i < base.data.length; i += 4) mean += base.data[i + 1]!;
  mean /= TS * TS;
  const out = new PNG({ width: TS, height: TS });
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const i = (y * TS + x) * 4;
    const n = (base.data[i + 1]! - mean) * grain;
    paint(x, y).forEach((v, k) => { out.data[i + k] = Math.max(0, Math.min(255, Math.round(v + n))); });
    out.data[i + 3] = 255;
  }
  return out;
}

/** Faixa larga e, no meio do creme, um fio fino. */
export const stripes = (base: PNG, color: RGB): PNG => paper(base, (x) => {
  const p = mod(x - 2, 32);
  if (p < 14) return p === 0 || p === 13 ? mix(color, CREAM, -0.18) : color;
  return p === 22 || p === 23 ? mix(color, CREAM, 0.25) : CREAM;
});

const DOT = ['.###.', '#####', '#####', '#####', '.###.'];
export const dots = (base: PNG): PNG => paper(base, (x, y) => {
  const p = mod(x + (Math.floor(y / 16) % 2) * 8, 16) - 6, q = (y % 16) - 6;
  if (DOT[q]?.[p] !== '#') return CREAM;
  return q === 4 || (q === 3 && p === 4) ? [205, 160, 122] : [219, 178, 142];
});

/** Losangos tom sobre tom, com um brilho no cruzamento. */
export const lozenges = (base: PNG): PNG => paper(base, (x, y) => {
  const u = mod(x, 32), v = mod(y, 32);
  if (Math.min(u, 32 - u) + Math.min(v, 32 - v) <= 2) return [226, 236, 218];
  return mod(x + y, 32) === 0 || mod(x - y, 32) === 0 ? [180, 206, 186] : [198, 220, 202];
});

const SPRIG = [
  '......##......',
  '.....#oo#.....',
  '.....#oo#.....',
  '......##..##..',
  '..##...s.#oo#.',
  '.#oo#..s#ooo#.',
  '.#ooo#.s#oo#..',
  '..#oo#.s.##...',
  '...##.ss......',
  '.......s..##..',
  '..##...s.#oo#.',
  '.#oo#..s#oo#..',
  '.#ooo#.s.##...',
  '..#oo#s.......',
  '...##ss.......',
  '......s.......',
  '......s.......',
];
/** Raminhos em xadrez, espelhados fileira sim, fileira não; começam abaixo da moldura do teto. */
export const sprigs = (base: PNG, leaf: RGB, edge: RGB, stem: RGB): PNG => paper(base, (x, y) => {
  const row = Math.floor(y / 32), cx = mod(x + row * 16, 32) - 9;
  const ch = SPRIG[(y % 32) - 12]?.[row % 2 ? 13 - cx : cx];
  return ch === '#' ? edge : ch === 'o' ? leaf : ch === 's' ? stem : CREAM;
});

/** Ripas de madeira com vão escuro. */
export const slats = (base: PNG): PNG => paper(base, (x, y) => {
  const n = Math.floor(x / 16), p = x % 16;
  if (p >= 13) return p === 13 ? WOOD_DARK : [104, 66, 42];
  const c = mix([206, 154, 96], [194, 141, 84], noise(n, 7));
  if (p === 0) return mix(c, [255, 220, 170], 0.35);
  if (p === 12) return mix(c, WOOD_DARK, 0.45);
  const wave = Math.round(Math.sin((y / TS) * Math.PI * 2 + n * 1.7) * 1.2);
  return p === 4 + wave || (p === 9 - wave && n % 2) ? mix(c, [150, 98, 60], 0.28) : c;
}, 0.8);

/** Peças de 32 x 16 (tijolo ou azulejo): duas cores sorteadas, luz em cima, sombra embaixo, canto arredondado. */
export const blocks = (base: PNG, a: RGB, b: RGB, mortar: RGB, light: number, shade: number): PNG => paper(base, (x, y) => {
  const row = Math.floor(y / 16), q = y % 16, shifted = x + (row % 2) * 16, p = mod(shifted, 32);
  if (q >= 14 || p >= 30) return mortar;
  if ((q === 0 || q === 13) && (p === 0 || p === 29)) return mix(mortar, a, 0.45);
  const c = mix(a, b, noise(row, Math.floor(mod(shifted, TS) / 32), 5));
  if (q === 0 || p === 0) return mix(c, [255, 246, 226], light);
  return q === 13 || p === 29 ? mix(c, [96, 60, 44], shade) : c;
});

export const plaid = (base: PNG, color: RGB): PNG => paper(base, (x, y) => {
  const band = (v: number) => (v % 32 < 12 ? 0.38 : v % 32 === 21 || v % 32 === 22 ? 0.5 : 0);
  const a = band(x), b = band(y);
  return mix(CREAM, color, Math.min(0.85, a + b * (1 - a * 0.35)));
});

/** O lambri em painéis, com a tinta verde trocada por madeira cor de mel. */
export function varnished(): PNG {
  const out = wainscot();
  for (let i = 0; i < out.data.length; i += 4) {
    const [r, g, b] = [out.data[i]!, out.data[i + 1]!, out.data[i + 2]!];
    if (g < r) continue;
    const k = (r * 0.3 + g * 0.59 + b * 0.11) / 136;
    [200, 148, 88].forEach((v, j) => { out.data[i + j] = Math.max(0, Math.min(255, Math.round(v * k))); });
  }
  return out;
}
