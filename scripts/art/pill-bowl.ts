// O pote do mini game do remédio já no tamanho em que aparece na tela (1 pixel da arte = 1 px lógico): esticar a arte
// de 192 x 128 em escala quebrada serrilhava a borda. As formas (borda creme, louça e comida) são suavizadas, o
// contorno vira uma linha contínua de 1 pixel e a patinha é redesenhada; as cores são as da arte original.
import { PNG } from 'pngjs';

const [OUT, CREAM, BLUE, FOOD, UNKNOWN] = [0, 1, 2, 3, 9];
type Rgb = [number, number, number];
const RIM_LINE: Rgb = [126, 116, 112];
const BOWL_LINE: Rgb = [62, 79, 95];
const FOOD_LINE: Rgb = [94, 38, 8];
const PAW: Rgb = [240, 146, 146];
const PAW_SHADE: Rgb = [220, 116, 122];
/** Meio da patinha na arte de 192 x 128. */
const PAW_AT = [94.5, 99.5] as const;

const PAWS = {
  large: ['......##....##......', '.....####..####.....', '.....####..####.....', '.....####..####.....', '.##...##....##...##.', '####............####', '####....####....####', '####...######...####', '.##...########...##.', '.....##########.....', '....############....', '....############....', '....############....', '.....####..####.....'],
  small: ['....##...##....', '...####.####...', '...####.####...', '.#..##...##..#.', '###.........###', '###...###...###', '.#...#####...#.', '....#######....', '...#########...', '...#########...', '....###.###....'],
};

export function pillBowl(src: PNG, width: number, height: number, scale: number, paw: keyof typeof PAWS): PNG {
  const { width: W, height: H, data } = src;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const px = (x: number, y: number) => [...data.subarray((y * W + x) * 4, (y * W + x) * 4 + 4)] as [number, number, number, number];
  const light = (p: number[]) => (p[0]! + p[1]! + p[2]!) / 3;
  /** Perto da beirada do desenho (o contorno antigo e os pontinhos soltos nele). */
  const atEdge = (x: number, y: number, r: number) => {
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (!inside(x + a, y + b) || px(x + a, y + b)[3] < 128) return true;
    return false;
  };
  const isPaw = (x: number, y: number) => Math.abs(x - PAW_AT[0]) < 18 && Math.abs(y - PAW_AT[1]) < 16 && px(x, y)[0] > px(x, y)[2] + 8;
  const nearPaw = (x: number, y: number) => {
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (isPaw(x + a, y + b)) return true;
    return false;
  };

  // De que parte é cada pixel.
  const part = new Uint8Array(W * H).fill(UNKNOWN);
  for (let y = 0; y < H; y++) {
    const brown: number[] = [];
    for (let x = 0; x < W; x++) {
      const [r, , b, a] = px(x, y);
      if (a > 127 && r > 70 && b < 100 && r > b + 50 && !atEdge(x, y, 3)) brown.push(x);
    }
    const [from, to] = [brown[0] ?? W, brown[brown.length - 1] ?? -1];
    for (let x = 0; x < W; x++) {
      const p = px(x, y);
      const i = y * W + x;
      if (p[3] < 128) part[i] = OUT;
      else if (atEdge(x, y, 2) && light(p) < 175) part[i] = UNKNOWN;
      else if (x >= from && x <= to) part[i] = FOOD;
      else if (isPaw(x, y)) part[i] = BLUE;
      else if (p[0] > p[2] + 8 && light(p) > 150) part[i] = CREAM;
      else if (p[2] >= p[0]) part[i] = BLUE;
    }
  }
  // O que sobrou (o contorno antigo) entra na parte vizinha.
  for (let n = 0; n < 8; n++) {
    const before = part.slice();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (before[y * W + x] !== UNKNOWN) continue;
        const votes = [0, 0, 0, 0];
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(x + a, y + b)) { const v = before[(y + b) * W + x + a]!; if (v !== UNKNOWN && v !== OUT) votes[v]!++; }
        const best = votes.indexOf(Math.max(...votes));
        if (best > 0) part[y * W + x] = best;
      }
  }

  const back = (x: number, y: number) => [(x + 0.5 - (width - W * scale) / 2) / scale - 0.5, (y + 0.5 - (height - H * scale) / 2) / scale - 0.5] as const;
  // As formas suavizadas (média gaussiana de cada parte) na grade nova.
  const shape = new Uint8Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [cx, cy] = back(x, y);
      const g = [0, 0, 0, 0];
      for (let Y = Math.round(cy) - 5; Y <= Math.round(cy) + 5; Y++)
        for (let X = Math.round(cx) - 5; X <= Math.round(cx) + 5; X++) {
          const v = inside(X, Y) ? part[Y * W + X]! : OUT;
          if (v !== UNKNOWN) g[v]! += Math.exp(-((X - cx) ** 2 + (Y - cy) ** 2) / (2 * 1.7 ** 2));
        }
      const sum = g.reduce((a, b) => a + b, 0);
      shape[y * width + x] = g[OUT]! * 2 > sum ? OUT : [CREAM, BLUE, FOOD].reduce((a, b) => (g[b]! > g[a]! ? b : a));
    }

  const out = new PNG({ width, height });
  const set = (x: number, y: number, c: readonly number[]) => out.data.set([c[0]!, c[1]!, c[2]!, 255], (y * width + x) * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = shape[y * width + x]!;
      if (v === OUT) continue;
      const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => shape[(y + b!) * width + x + a!] ?? OUT);
      if (around.includes(OUT)) { set(x, y, v === CREAM ? RIM_LINE : BOWL_LINE); continue; }
      if (v === FOOD && around.some((n) => n !== FOOD)) { set(x, y, FOOD_LINE); continue; }
      // A cor do ponto mais perto da mesma parte (sem os contornos antigos nem a patinha).
      const [cx, cy] = back(x, y);
      let best: readonly number[] = [143, 184, 204];
      let dist = Infinity;
      for (let Y = Math.round(cy) - 9; Y <= Math.round(cy) + 9; Y++)
        for (let X = Math.round(cx) - 9; X <= Math.round(cx) + 9; X++) {
          const d = (X - cx) ** 2 + (Y - cy) ** 2;
          if (d >= dist || !inside(X, Y) || part[Y * W + X] !== v) continue;
          const p = px(X, Y);
          if (v === FOOD ? light(p) < 62 : light(p) < 100 || atEdge(X, Y, 2) || (v === BLUE && nearPaw(X, Y))) continue;
          [dist, best] = [d, p];
        }
      set(x, y, best);
    }

  const rows = PAWS[paw];
  const left = Math.round((width - W * scale) / 2 + PAW_AT[0] * scale - rows[0]!.length / 2);
  const top = Math.round((height - H * scale) / 2 + PAW_AT[1] * scale - rows.length / 2);
  // Sombra embaixo de cada forma (como na arte).
  rows.forEach((row, y) => [...row].forEach((c, x) => c === '#' && set(left + x, top + y, rows[y + 1]?.[x] === '#' ? PAW : PAW_SHADE)));
  return out;
}
