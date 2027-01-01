// Paredes do salão (decisão 328): monta, com a arte aprovada em assets/_pixellab/lote_paredes, as peças que emendam em
// 64 px: lambri, moldura do teto, pilar, laterais vistas de cima, divisória, o topo da parede de baixo e a trepadeira.
// Cada peça tem a versão velha (`old`), de antes da reforma: tinta descascada no lambri e na madeira.
// A parede de baixo está de costas para a tela: só o topo dela aparece (sem lambri).
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const TS = 64;
const DIR = 'assets/_pixellab/lote_paredes';
/** Largura da madeira da lateral vista de cima (a borda de dentro entra); depois dela vem a face escura. */
const WALL_TOP = 26;
/** Altura do topo da parede de baixo: com ela, o salão tem os 360 px da tela e a câmera não rola na vertical. */
const BOTTOM = 16;
/** Linha da parede de baixo -> coluna da lateral (a borda de dentro, a madeira e a borda de fora). */
const across = (y: number) => (y < 9 ? WALL_TOP - 1 - y : BOTTOM - 1 - y);
const LATERAL = 34;
type RGB = [number, number, number];
const EDGE: RGB = [88, 53, 33];

const read = (file: string): PNG => PNG.sync.read(readFileSync(`${DIR}/${file}`));
const blank = (w: number, h: number): PNG => new PNG({ width: w, height: h });
const lum = (p: PNG, i: number) => 0.299 * p.data[i]! + 0.587 * p.data[i + 1]! + 0.114 * p.data[i + 2]!;
const set = (p: PNG, x: number, y: number, [r, g, b]: RGB): void => {
  const i = (y * p.width + x) * 4;
  p.data[i] = r; p.data[i + 1] = g; p.data[i + 2] = b; p.data[i + 3] = 255;
};
const copy = (src: PNG, sx: number, sy: number, out: PNG, x: number, y: number): void => {
  const i = (sy * src.width + sx) * 4;
  src.data.copy(out.data, (y * out.width + x) * 4, i, i + 4);
};
/** Vai e volta (0..31, 31..0): qualquer textura emenda em 64 px. */
const fold = (n: number) => (n % 64 < 32 ? n % 64 : 63 - (n % 64));

/** O contorno quase preto vira o marrom da própria madeira (decisão 325). Os frisos verdes ficam. */
function soften(png: PNG): PNG {
  for (let i = 0; i < png.data.length; i += 4) {
    if (!png.data[i + 3] || lum(png, i) >= 56 || png.data[i + 1]! > png.data[i]!) continue;
    png.data[i] = EDGE[0]; png.data[i + 1] = EDGE[1]; png.data[i + 2] = EDGE[2];
  }
  return png;
}

/** Tinta descascada: manchas irregulares que mostram a madeira de baixo, só onde `paint` deixa. */
function peel(png: PNG, seed: number, spots: number, paint: (i: number) => boolean, under: RGB): PNG {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hit = new Set<number>();
  for (let k = 0; k < spots; k++) {
    const cx = 4 + rnd() * (png.width - 8), cy = rnd() * png.height, rx = 2 + rnd() * 5, ry = 1.5 + rnd() * 3.5;
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(png.height - 1, cy + ry); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(png.width - 1, cx + rx); x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        const i = (y * png.width + x) * 4;
        if (d < 0.65 + rnd() * 0.35 && png.data[i + 3]! && paint(i)) hit.add(y * png.width + x);
      }
    }
  }
  for (const n of hit) {
    // A beirada de cima da falha fica na sombra da tinta que sobrou.
    const k = hit.has(n - png.width) ? 1 : 0.7;
    set(png, n % png.width, Math.floor(n / png.width), [under[0] * k, under[1] * k, under[2] * k].map(Math.round) as RGB);
  }
  return png;
}
const aged = (png: PNG, old: boolean, v: number, spots: number, green = false): PNG =>
  old ? peel(png, 97 + v * 389, spots, (i) => (green ? png.data[i + 1]! > png.data[i]! : lum(png, i) > 95), green ? [176, 134, 92] : [152, 110, 74]) : png;

/** Lambri de um tile (o apoio, um painel e o rodapé). */
export function wainscot(old = false, v = 0): PNG {
  const src = read('final_parede_256x192.png');
  const out = blank(TS, TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const flat = y < 11 || y >= 47; // apoio e rodapé: dobrados, para o veio não quebrar na emenda
    copy(src, flat ? 64 + fold(x) : 64 + x, 128 + y, out, x, y);
  }
  return aged(soften(out), old, v, [2, 4, 6, 3][v % 4]!, true);
}

/** Só o rodapé do lambri (o resto fica vazio e mostra a parede): para a parede sem lambri. */
export function baseboard(): PNG {
  const src = wainscot();
  const out = blank(TS, TS);
  for (let y = 47; y < TS; y++) for (let x = 0; x < TS; x++) copy(src, x, y, out, x, y);
  return out;
}

/** Moldura do teto (só as linhas de cima; o resto do tile fica vazio e mostra o papel de parede). */
export function crown(old = false, v = 0): PNG {
  const src = read('final_parede_256x192.png');
  const out = blank(TS, TS);
  for (let y = 0; y < 10; y++) for (let x = 0; x < TS; x++) copy(src, 64 + fold(x), y, out, x, y);
  return aged(soften(out), old, v, v % 2);
}

export function pillar(old = false): PNG {
  const src = read('final_pilar.png');
  const out = blank(TS, TS * 3);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < src.width; x++) copy(src, x, y, out, x, y);
  return aged(soften(out), old, 5, 3);
}

/** Lateral esquerda, com o lado de fora na coluna 0. */
function strip(): PNG {
  const src = read('final_lateral.png');
  const out = blank(LATERAL, TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < LATERAL; x++) copy(src, x, fold(y), out, x, y);
  return soften(out);
}
const place = (src: PNG): PNG => {
  const out = blank(TS, TS);
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) copy(src, x, y, out, x, y);
  return out;
};
export const lateral = (old = false, v = 0): PNG => aged(place(strip()), old, v, v % 2);

/** Divisória de um tile: a face escura dos dois lados e a madeira no meio. */
export function divider(old = false, v = 0): PNG {
  const s = strip();
  const out = blank(TS, TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const d = Math.min(x, 63 - x); // distância do lado mais perto
    copy(s, d <= 26 ? LATERAL - 1 - d : 7 + (x % 6), y, out, x, y);
  }
  return aged(out, old, v, v % 3);
}

/** Topo da parede de baixo: a madeira da lateral deitada. `cap`: a ponta no vão da porta. */
export function bottom(old = false, v = 0, cap?: 'left' | 'right'): PNG {
  const s = strip();
  const out = blank(TS, TS);
  for (let y = 0; y < BOTTOM; y++) for (let x = 0; x < TS; x++) copy(s, across(y), x, out, x, y);
  aged(out, old, v, v % 2);
  if (cap) for (let y = 0; y < BOTTOM; y++) for (const k of [0, 1]) set(out, cap === 'left' ? k : 63 - k, y, k ? [122, 76, 46] : EDGE);
  return out;
}

/** Canto de baixo à esquerda: a lateral vira na parede de baixo, em meia-esquadria. */
export function corner(old = false): PNG {
  const s = strip();
  const out = blank(TS, TS);
  for (let y = 0; y < BOTTOM; y++) for (let x = 0; x < LATERAL; x++) {
    if (x < WALL_TOP && ((WALL_TOP - 1 - x) * BOTTOM) / WALL_TOP >= y) copy(s, x, y, out, x, y);
    else copy(s, across(y), x, out, x, y);
  }
  return aged(out, old, 1, 0);
}

/** Onde a divisória encontra a parede de baixo (fecha à direita). */
export function dividerFoot(old = false): PNG {
  const out = bottom(false);
  const d = divider();
  for (let y = 0; y < 2; y++) for (let x = 9; x < 55; x++) copy(d, x, y, out, x, y);
  for (let y = 0; y < BOTTOM; y++) set(out, 63, y, EDGE);
  return aged(out, old, 2, 1);
}

/** Soleira da porta da rua: a madeira do rodapé, no vão da parede de baixo. */
export function sill(old = false): PNG {
  const src = read('final_parede_256x192.png');
  const out = blank(TS, TS);
  for (let y = 0; y < BOTTOM; y++) for (let x = 0; x < TS; x++) copy(src, 64 + fold(x), y === 0 || y === BOTTOM - 1 ? 191 : 176 + (y % 14), out, x, y);
  return aged(soften(out), old, 3, 2);
}

/** Trepadeira do canto, cortada antes da janela (o galho de cima some; o que desce fica). */
export function ivy(): PNG {
  const src = read('final_trepadeira.png');
  const out = blank(TS, TS * 2);
  for (let y = 0; y < src.height; y++) for (let x = 0; x < 42; x++) copy(src, x, y, out, x, y);
  return out;
}
