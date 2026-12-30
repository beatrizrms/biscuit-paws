// Contorno num tom mais escuro da própria peça, como na protagonista (docs/ESTUDO_CONTORNO.md).
// Muda a borda de fora, a borda dos vãos fechados (entre o rabo e o corpo, entre as pernas da cadeira) e as linhas escuras
// finas ligadas a ela (entre as patas). O que é escuro por dentro (pupila, vão da estante, pelo preto) fica como está.
import type { PNG } from 'pngjs';

const lumOf = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
/** Acima disto a borda já é clara: fica como está. */
const EDGE_MAX = 95;
/** Linha de dentro: mais escura que isto e que LINE_RATIO da cor vizinha. */
const LINE_MAX = 70;
const LINE_RATIO = 0.55;

/** A cor do contorno para uma cor de dentro: madeira 42%, branco e creme em cinza, o resto 50%. */
export function outlineTone(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = lumOf(r, g, b), sat = max ? (max - min) / max : 0;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  if (l > 185 && sat < 0.22) return [clamp(l * 0.515), clamp(l * 0.495), clamp(l * 0.485)];
  const hue = max === min || r !== max ? -1 : (((g - b) / (max - min)) * 60 + 360) % 360;
  const f = hue >= 12 && hue <= 48 && sat > 0.35 ? 0.42 : 0.5;
  return [clamp(r * f * 1.06), clamp(g * f * 0.96), clamp(b * f * 0.98)];
}

export interface OutlineOptions {
  /** Cor de dentro mais escura que isto não conta (padrão 45). Cabelo e pelo escuros pedem um valor menor. */
  minFill?: number;
  /** Cores que não emprestam o tom à borda (orelha rosa, olhos), se houver outra por perto. */
  skip?: (r: number, g: number, b: number) => boolean;
  /** Cor de olho: as linhas de dentro a até 3 px dela (pupila, cílios) ficam como estão. */
  eye?: (r: number, g: number, b: number) => boolean;
  /** Linhas de dentro só desta altura da área para baixo (o rosto, com olhos e óculos, fica acima). */
  linesFrom?: number;
  /** Todas as linhas finas de dentro, mesmo soltas da borda (o rabo do gato de costas, no meio do corpo). */
  allLines?: boolean;
  /** Árvores: a copa troca o contorno marrom pelo tom dela, mesmo que escureça (o tronco segue a regra de sempre). */
  leafy?: boolean;
}

/** Marrom do contorno antigo (decisão 280), e madeira: a cor que a copa não usa. */
const brownLine = (r: number, g: number, b: number) => r > g * 1.12 && g >= b && lumOf(r, g, b) < 80;
/** Folha verde: o tom puxa para o verde, e não para o marrom. O resto da árvore segue a regra geral. */
const leafTone = (r: number, g: number, b: number): [number, number, number] =>
  g > r * 0.88 && g > b * 1.1 ? [Math.round(r * 0.46), Math.round(g * 0.62), Math.round(b * 0.55)] : outlineTone(r, g, b);
const wood = (r: number, g: number, b: number) => r > g * 1.3 && g > b;

/** Aplica na área (x0, y0, w, h) da folha; devolve quantos pixels mudaram. Partir sempre da arte original. */
export function selfOutline(png: PNG, x0: number, y0: number, w: number, h: number, { minFill = 45, skip, eye, linesFrom = 0, allLines = false, leafy = false }: OutlineOptions = {}): number {
  const src = Buffer.from(png.data);
  const at = (x: number, y: number) => ((y0 + y) * png.width + x0 + x) * 4;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const op = (x: number, y: number) => inside(x, y) && src[at(x, y) + 3]! > 100;
  const lum = (x: number, y: number) => { const i = at(x, y); return lumOf(src[i]!, src[i + 1]!, src[i + 2]!); };
  const near = (x: number, y: number, fn: (nx: number, ny: number) => void) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && inside(x + dx, y + dy)) fn(x + dx, y + dy);
  };
  const mark = new Uint8Array(w * h); // 1 = borda, 2 = linha de dentro
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (op(x, y)) near(x, y, (nx, ny) => { if (!op(nx, ny)) mark[y * w + x] = 1; });
  // Escuro grosso (3 x 3 todo escuro) não é linha.
  const dark = (x: number, y: number) => op(x, y) && lum(x, y) < LINE_MAX;
  const thick = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    let all = dark(x, y);
    if (all) near(x, y, (nx, ny) => { if (!dark(nx, ny)) all = false; });
    if (all) { thick[y * w + x] = 1; near(x, y, (nx, ny) => { thick[ny * w + nx] = 1; }); }
  }
  /** Cor de dentro mais perto: a mediana, por luz, dos primeiros pixels que não são borda nem escuros. */
  const fill = (x: number, y: number): number => {
    const found: number[] = [], skipped: number[] = [];
    for (let r = 1; r <= (skip ? 6 : 4) && found.length < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !op(x + dx, y + dy) || mark[(y + dy) * w + x + dx] === 1) continue;
      if (lum(x + dx, y + dy) < minFill) continue;
      const i = at(x + dx, y + dy);
      (skip?.(src[i]!, src[i + 1]!, src[i + 2]!) || (leafy && brownLine(src[i]!, src[i + 1]!, src[i + 2]!)) ? skipped : found).push(i);
    }
    const l = (i: number) => lumOf(src[i]!, src[i + 1]!, src[i + 2]!);
    if (!found.length) found.push(...skipped);
    found.sort((a, b) => l(a) - l(b));
    return found.length ? found[found.length >> 1]! : -1;
  };
  const nearEye = (x: number, y: number) => {
    if (!eye) return false;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (!op(x + dx, y + dy)) continue;
      const i = at(x + dx, y + dy);
      if (eye(src[i]!, src[i + 1]!, src[i + 2]!)) return true;
    }
    return false;
  };
  const isLine = (x: number, y: number) => {
    if (y < linesFrom || nearEye(x, y)) return false;
    if (mark[y * w + x] || thick[y * w + x] || !dark(x, y)) return false;
    const k = fill(x, y);
    return k >= 0 && lum(x, y) < LINE_RATIO * lumOf(src[k]!, src[k + 1]!, src[k + 2]!);
  };
  // Linhas de dentro: a partir da borda (e da beira da célula, onde a peça encosta), seguindo o traço.
  const stack: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (mark[y * w + x] === 1 && lum(x, y) <= EDGE_MAX) stack.push([x, y]);
    else if ((allLines || x === 0 || y === 0 || x === w - 1 || y === h - 1) && isLine(x, y)) { mark[y * w + x] = 2; stack.push([x, y]); }
  }
  while (stack.length) {
    const [x, y] = stack.pop()!;
    near(x, y, (nx, ny) => { if (isLine(nx, ny)) { mark[ny * w + nx] = 2; stack.push([nx, ny]); } });
  }
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mark[y * w + x] || lum(x, y) > EDGE_MAX) continue;
    const k = fill(x, y);
    if (k < 0) continue;
    const c = (leafy ? leafTone : outlineTone)(src[k]!, src[k + 1]!, src[k + 2]!), i = at(x, y);
    const swap = leafy && brownLine(src[i]!, src[i + 1]!, src[i + 2]!) && !wood(src[k]!, src[k + 1]!, src[k + 2]!);
    if (!swap && lumOf(...c) <= lum(x, y)) continue; // nunca escurece: o contorno só clareia para o tom da peça
    png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2];
    n++;
  }
  return n;
}

/** Contorno de uma cor só (balões e carinhas claras, onde a regra acima dá cinza): os pixels mais escuros que `max` viram `to`. */
export function flatOutline(png: PNG, to: [number, number, number], { max = 70, border = false }: { max?: number; border?: boolean } = {}): PNG {
  const src = Buffer.from(png.data);
  const alpha = (x: number, y: number) => (x < 0 || y < 0 || x >= png.width || y >= png.height ? 0 : src[(y * png.width + x) * 4 + 3]!);
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const i = (y * png.width + x) * 4;
    if (alpha(x, y) <= 100 || lumOf(src[i]!, src[i + 1]!, src[i + 2]!) >= max) continue;
    if (border && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => alpha(x + dx!, y + dy!) <= 100)) continue;
    png.data.set(to, i);
  }
  return png;
}
/** Marrom do balão branco (perto do dos painéis), rosa-escuro do balão de espera e ocre da carinha clara. */
export const BUBBLE_BROWN: [number, number, number] = [122, 82, 48];
export const BUBBLE_ROSE: [number, number, number] = [169, 86, 109];
export const FACE_OCHRE: [number, number, number] = [148, 116, 58];
