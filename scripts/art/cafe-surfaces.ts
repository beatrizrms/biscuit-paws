// Paredes e pisos do salão em tons pastel (decisão 394): os desenhos vêm do PixelLab (assets/_pixellab/papeis_parede,
// 128 x 128) e aqui viram tiles de 64 px que emendam: poucas cores chapadas, a emenda acertada e as variações de cor.
// Os pisos que só clarearam partem da arte de antes. Cada função devolve a peça pronta para a folha.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { wainscot } from './cafe-walls';

const TS = 64;
const DIR = 'assets/_pixellab/papeis_parede';
type RGB = [number, number, number];
type At = (x: number, y: number) => [number, number];

const CREAM: RGB = [243, 232, 211];
const lum = (c: RGB) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const isGreen = (c: RGB) => c[1] > c[0] + 3;
const px = (p: PNG, x: number, y: number): RGB => {
  const i = (y * p.width + x) * 4;
  return [p.data[i]!, p.data[i + 1]!, p.data[i + 2]!];
};
function make(f: (x: number, y: number) => RGB, w = TS, h = TS): PNG {
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    f(x, y).forEach((v, k) => { out.data[i + k] = Math.max(0, Math.min(255, Math.round(v))); });
    out.data[i + 3] = 255;
  }
  return out;
}
/** A cor mais comum de uma área do desenho. */
function commonest(p: PNG, x0 = 0, y0 = 0, w = TS, h = TS): RGB {
  const n = new Map<string, number>();
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const k = px(p, x, y).join();
    n.set(k, (n.get(k) ?? 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1])[0]![0].split(',').map(Number) as RGB;
}

/** Junta as cores parecidas em `n` tons chapados (k-means que começa nos mais distantes: sempre o mesmo resultado). */
function flat(p: PNG, n: number): PNG {
  const all: RGB[] = [];
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) all.push(px(p, x, y));
  const dist = (a: RGB, b: RGB) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  let tones: RGB[] = [all[0]!];
  const nearest = (v: RGB) => tones.reduce((best, t, i) => (dist(t, v) < dist(tones[best]!, v) ? i : best), 0);
  while (tones.length < n) {
    let far = -1, pick = all[0]!;
    for (const v of all) {
      const d = dist(tones[nearest(v)]!, v);
      if (d > far) { far = d; pick = v; }
    }
    tones.push(pick);
  }
  for (let k = 0; k < 12; k++) {
    const sum = tones.map(() => [0, 0, 0, 0]);
    for (const v of all) {
      const s = sum[nearest(v)]!;
      s[0]! += v[0]; s[1]! += v[1]; s[2]! += v[2]; s[3]! += 1;
    }
    tones = tones.map((t, i) => (sum[i]![3] ? [sum[i]![0]! / sum[i]![3]!, sum[i]![1]! / sum[i]![3]!, sum[i]![2]! / sum[i]![3]!] : t));
  }
  return make((x, y) => tones[nearest(all[y * p.width + x]!)]!, p.width, p.height);
}
/** Um tile do desenho grande, em `tones` cores; `at` diz de onde vem cada pixel (é o que acerta a emenda). */
function tile(name: string, tones: number, at: At = (x, y) => [x, y]): PNG {
  const src = flat(PNG.sync.read(readFileSync(`${DIR}/${name}.png`)), tones);
  return make((x, y) => px(src, ...at(x, y)));
}
/** Textura solta (reboco, cimento): a mancha que toca a borda sai, e não sobra emenda. */
function loose(p: PNG): PNG {
  const base = commonest(p), key = base.join();
  const gone = new Set<number>();
  const todo: [number, number][] = [];
  for (let i = 0; i < TS; i++) todo.push([i, 0], [i, TS - 1], [0, i], [TS - 1, i]);
  while (todo.length) {
    const [x, y] = todo.pop()!;
    if (x < 0 || y < 0 || x >= TS || y >= TS || gone.has(y * TS + x) || px(p, x, y).join() === key) continue;
    gone.add(y * TS + x);
    todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return make((x, y) => (gone.has(y * TS + x) ? base : px(p, x, y)));
}
/** Troca a cor do que é verde no desenho, mantendo a luz de cada pixel. */
function tint(p: PNG, color: RGB): PNG {
  let sum = 0, n = 0;
  for (let i = 0; i < TS * TS; i++) {
    const c = px(p, i % TS, i >> 6);
    if (isGreen(c)) { sum += lum(c); n++; }
  }
  return make((x, y) => {
    const c = px(p, x, y), d = lum(c) - sum / n;
    return isGreen(c) ? [color[0] + d, color[1] + d, color[2] + d] : c;
  });
}
/** O mesmo desenho entre duas cores: o mais escuro vira `dark`, o mais claro vira `light`. */
export function pastel(p: PNG, dark: RGB, light: RGB): PNG {
  let lo = 255, hi = 0;
  for (let i = 0; i < TS * TS; i++) {
    const l = lum(px(p, i % TS, i >> 6));
    lo = Math.min(lo, l); hi = Math.max(hi, l);
  }
  return make((x, y) => mix(dark, light, (lum(px(p, x, y)) - lo) / (hi - lo)));
}

/** Fileira sim, fileira não, a peça cortada na borda vem inteira do tile vizinho. */
const halfBrick: At = (x, y) => [(y >> 4) % 2 && x < 16 ? x + TS : x, y];

// Paredes
export const brick = (): PNG => tile('01_tijolinho', 9, halfBrick);
export const subway = (): PNG => tile('05_azulejo_metro', 8, halfBrick);
export const slats = (): PNG => tile('04_ripado', 8, (x, y) => [x, y + 33]);
export const plaid = (): PNG => tile('06_xadrez_escoces', 7);
export const mint = (): PNG => tile('07_menta', 5, (x, y) => [x < 4 ? x + TS : x, y < 4 ? y + TS : y]);

/** Listras: as de café são o desenho; as outras trocam a cor da faixa. */
export function stripes(color?: RGB): PNG {
  const src = tile('02_listras', 8);
  if (!color) return src;
  const cream = px(src, 20, 2), span = lum(cream) - lum(px(src, 8, 40));
  const shade = mix(color, [0, 0, 0], 0.28);
  return make((x, y) => {
    const k = (lum(cream) - lum(px(src, x, y))) / span;
    return k > 1 ? mix(color, shade, Math.min(1, (k - 1) * 0.45)) : mix(cream, color, k);
  });
}
export function sprigs(color?: RGB): PNG {
  const src = tile('03_raminhos', 6, (x, y) => [(y >> 5) % 2 && x < 12 ? x + TS : x, y]);
  return color ? tint(src, color) : src;
}

const DOT = ['.oooo.', 'olllod', 'oloood', 'oooood', 'oooodd', '.dddd.'];
const DOT_COLORS: Record<string, RGB> = { o: [240, 207, 182], l: [246, 219, 197], d: [226, 186, 160] };
/** Bolinhas redondas em xadrez (as do PixelLab vieram achatadas: desenhadas aqui, nas cores dele). */
export const dots = (): PNG => make((x, y) => DOT_COLORS[DOT[(y % 16) - 5]?.[((x + ((y >> 4) % 2) * 8) % 16) - 5] ?? ''] ?? [246, 235, 216]);

/** Pintura lisa: a textura do desenho, mais fraca, em qualquer cor. */
export function paint(color: RGB = CREAM): PNG {
  const src = loose(tile('09_parede_lisa', 3)), base = lum(commonest(src));
  return make((x, y) => {
    const d = (lum(px(src, x, y)) - base) * 0.7;
    return [color[0] + d, color[1] + d, color[2] + d];
  });
}

/** Clareia só a tinta do lambri (o apoio e o rodapé de madeira ficam). `png`: o lambri já na cor dele. */
export function softPanel(png: PNG, toward: RGB, k: number): PNG {
  const sage = wainscot();
  return make((x, y) => {
    const s = px(sage, x, y), c = px(png, x, y);
    return s[1] >= s[0] ? mix(c, toward, k) : c;
  });
}
/** O lambri em painéis, com a tinta trocada por madeira cor de mel clara. */
export function varnished(): PNG {
  const sage = wainscot();
  return make((x, y) => {
    const s = px(sage, x, y), k = 1 + (lum(s) / 136 - 1) * 0.7;
    return s[1] >= s[0] ? [224 * k, 186 * k, 138 * k] : s;
  });
}

// Pisos
/** Onde começa a tábua cortada na borda, em cada fileira. */
const PLANK_CUTS = [40, 8, 52, 24];
export const planks = (): PNG => tile('10_tabuas', 7, (x, y) => [x < PLANK_CUTS[(y >> 4) % 4]! ? x + TS : x, y]);
export const chevron = (): PNG => tile('13_espinha', 7, (x, y) => {
  const t = x < 32 ? x : 63 - x;
  return [x, (y + t) >> 4 === t >> 4 && t % 16 ? y + TS : y];
});
/** Cimento queimado: manchas bem fracas, para não virarem bolinhas repetidas no chão inteiro. `v`: espelha, para variar. */
export function concrete(v = 0): PNG {
  const src = loose(tile('14_cimento', 4, (x, y) => [x + 32, y + 30])), base = commonest(src);
  return make((x, y) => mix(base, px(src, v & 1 ? TS - 1 - x : x, v & 2 ? TS - 1 - y : y), 0.4));
}

/** Pastilhas: o miolo de cada uma fica de uma cor só, a mais comum (sem manchas). */
export function mosaic(color?: RGB): PNG {
  const src = tile('11_pastilha', 6);
  const out = make((x, y) => {
    const a = x % 16, b = y % 16;
    return a < 3 || a > 10 || b < 3 || b > 10 ? px(src, x, y) : commonest(src, x - a + 4, y - b + 4, 6, 6);
  });
  return color ? tint(out, color) : out;
}
export function hydraulic(color?: RGB): PNG {
  const src = tile('12_hidraulico', 7, (x, y) => [x < 12 ? x + TS : x, y < 12 ? y + TS : y]);
  return color ? tint(src, color) : src;
}
