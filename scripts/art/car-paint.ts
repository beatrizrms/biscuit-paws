// Carros pintáveis: a arte vem com a lataria em verde vivo (cor que não aparece em mais nada no carro), e daqui saem as
// cores. Vidros, rodas, faróis e lanternas não mudam.
import { PNG } from 'pngjs';
import { outlineTone, selfOutline } from './self-outline';

type Rgb = [number, number, number];
const lum = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b;
/** A lataria: o verde vivo do pedido, em qualquer tom. */
const isPaint = ([r, g, b]: Rgb) => g > r * 1.25 && g > b * 1.25 && g - Math.max(r, b) > 14;
/** Preto ou quase, sem cor: sobra de contorno (a regra é o tom escuro da própria peça, decisão 325). */
const isInk = (c: Rgb) => lum(c) < 48 && Math.max(...c) - Math.min(...c) < 26;
/** O mais escuro que a borracha e a moldura dos vidros ficam. */
const RUBBER: Rgb = [66, 60, 64];

const clone = (png: PNG) => PNG.sync.read(PNG.sync.write(png));
const at = (png: PNG, i: number): Rgb => [png.data[i]!, png.data[i + 1]!, png.data[i + 2]!];
const set = (png: PNG, i: number, c: Rgb) => c.forEach((v, k) => (png.data[i + k] = Math.round(v)));

/** Contorno na cor da peça: a borda e as linhas da lataria em verde escuro (pintam junto); o resto, sem preto. */
export function cleanCar(raw: PNG): PNG {
  const png = clone(raw);
  for (let i = 3; i < png.data.length; i += 4) png.data[i] = png.data[i]! > 127 ? 255 : 0;
  selfOutline(png, 0, 0, png.width, png.height, { allLines: true });
  const src = clone(png);
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const i = (y * png.width + x) * 4;
    if (!src.data[i + 3] || !isInk(at(src, i))) continue;
    let near: Rgb | null = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (x + dx < 0 || y + dy < 0 || x + dx >= png.width || y + dy >= png.height) continue;
      const j = ((y + dy) * png.width + x + dx) * 4;
      const c = at(src, j);
      if (src.data[j + 3] && isPaint(c) && (!near || lum(c) > lum(near))) near = c;
    }
    const c = at(src, i);
    set(png, i, near ? outlineTone(...near) : (RUBBER.map((v, k) => v + c[k]! * 0.25) as Rgb));
  }
  // Traço da lataria que ainda ficou quase preto: sobe para o tom do contorno dela.
  // (e o verde-acinzentado do contorno do farol, que não pintaria e sobraria verde).
  for (let i = 0; i < png.data.length; i += 4) {
    const c = at(png, i);
    const leftover = lum(c) < 95 && c[1] > c[0] * 1.15 && c[1] > c[2] * 1.06;
    if (png.data[i + 3] && ((Math.max(...c) < 70 && isPaint(c)) || (leftover && !isPaint(c)))) set(png, i, [20, 96, 42]);
  }
  return png;
}

/** A faixa vermelha chapada em volta da lanterna (compacto) vira lataria; a luz laranja, com o contorno dela, fica. */
export function trimTailPanel(car: PNG, keep: { x0: number; y0: number; x1: number; y1: number }): PNG {
  const png = clone(car);
  for (let y = 0; y < png.height; y++) for (let x = png.width >> 1; x < png.width; x++) {
    const i = (y * png.width + x) * 4;
    const [r, g, b] = at(png, i);
    if (!png.data[i + 3] || !(r > g * 1.6 && r > b * 1.6) || (x >= keep.x0 && x <= keep.x1 && y >= keep.y0 && y <= keep.y1)) continue;
    const k = lum([r, g, b]) / 118;
    set(png, i, [Math.min(120, 42 * k), Math.min(240, 206 * k), Math.min(120, 75 * k)]);
  }
  return png;
}

/** Painel liso: o verde claro desta área vira o tom mais comum da lataria (sem manchinhas), para o letreiro. */
export function flatPanel(car: PNG, x0: number, y0: number, x1: number, y1: number): PNG {
  const png = clone(car);
  const count = new Map<string, number>();
  const cells: number[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = (y * png.width + x) * 4;
    if (!png.data[i + 3] || !isPaint(at(png, i))) continue;
    cells.push(i);
    count.set(at(png, i).join(), (count.get(at(png, i).join()) ?? 0) + 1);
  }
  const common = [...count].sort((a, b) => b[1] - a[1])[0];
  if (common) for (const i of cells) set(png, i, common[0].split(',').map(Number) as Rgb);
  return png;
}

/** O carro já limpo (cleanCar) com a lataria na cor `color`: cada tom de verde vira o tom correspondente dela. */
export function paintCar(car: PNG, color: Rgb): PNG {
  const png = clone(car);
  const count = new Map<string, number>();
  for (let i = 0; i < png.data.length; i += 4) if (png.data[i + 3] && isPaint(at(png, i))) count.set(at(png, i).join(), (count.get(at(png, i).join()) ?? 0) + 1);
  const common = [...count].sort((a, b) => b[1] - a[1])[0];
  if (!common) return png;
  const base = lum(common[0].split(',').map(Number) as Rgb);
  const light: Rgb = [255, 248, 232];
  for (let i = 0; i < png.data.length; i += 4) {
    const c = at(png, i);
    if (!png.data[i + 3] || !isPaint(c)) continue;
    const k = lum(c) / base;
    // Sombra um pouco mais quente; luz puxando para o creme.
    set(png, i, color.map((v, j) => (k <= 1 ? v * k ** [0.9, 1.05, 1][j]! : v + (light[j]! - v) * Math.min(1, (k - 1) * 0.9))) as Rgb);
  }
  return png;
}
