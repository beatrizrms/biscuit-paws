// Balanço do cabelo ao andar (decisão 404): a cabeça fica firme e só as pontas atrasam, como na caminhada da cliente 04.
// Recebe o cabelo de um quadro e devolve o mesmo desenho com as linhas de baixo deslocadas poucos pixels. Cabelo que
// acaba na altura do queixo não muda. Os lados esquerdos são o espelho dos direitos (decisão 320).
import { PNG } from 'pngjs';

/** Da ponta de cima do cabelo até a altura do queixo: daqui para cima nada se move. */
const HEAD = 30;
/** Com menos que isto abaixo do queixo, o cabelo é de altura do ombro. */
const SHOULDER = 10;
/** Largura mínima de uma mecha de costas. */
const LOCK = 7;

/** O quanto cada direção balança de um lado para o outro (side) e para trás (back). */
const VIEW: Record<string, { side: number; back: number; behind?: true }> = {
  south: { side: 1, back: 0 },
  east: { side: 0, back: 1 },
  'south-east': { side: 0.6, back: 0.6 },
  north: { side: 1.35, back: 0, behind: true },
  'north-east': { side: 0.7, back: 1, behind: true },
};
const MIRROR: Record<string, string> = { west: 'east', 'south-west': 'south-east', 'north-west': 'north-east' };

function flip(p: PNG): PNG {
  const out = new PNG({ width: p.width, height: p.height });
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) p.data.copy(out.data, (y * p.width + p.width - 1 - x) * 4, (y * p.width + x) * 4, (y * p.width + x + 1) * 4);
  return out;
}

export function swayHair(hair: PNG, dir: string, frame: number, frames: number): PNG {
  const mirrored = MIRROR[dir];
  if (mirrored) return flip(swayHair(flip(hair), mirrored, frame, frames));
  const view = VIEW[dir];
  if (!view) throw new Error(`balanço do cabelo: direção "${dir}" desconhecida`);
  const { width: W, height: H } = hair;
  const at = (x: number, y: number) => (y * W + x) * 4;
  const has = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H && hair.data[at(x, y) + 3]! > 99;
  let top = -1, bot = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (has(x, y)) { if (top < 0) top = y; bot = y; }
  const pivot = top + HEAD, len = bot - pivot;
  if (top < 0 || len < 3) return hair;
  const out = new PNG({ width: W, height: H });
  const move = (x: number, sy: number, dx: number, y: number) => {
    if (has(x, sy) && x + dx >= 0 && x + dx < W) hair.data.copy(out.data, at(x + dx, y), at(x, sy), at(x, sy) + 4);
  };
  const w = (2 * Math.PI * frame) / frames;
  if (len < SHOULDER) {
    // Na altura do ombro: 1 px, só nas pontas.
    for (let y = 0; y < H; y++) {
      const t = Math.max(0, (y - pivot) / len), ph = w - t * 0.7;
      const dx = Math.round((Math.min(1, view.side) * 0.9 * Math.sin(ph) - view.back * (0.35 + 0.5 * Math.sin(2 * ph + 0.5))) * Math.sqrt(t));
      for (let x = 0; x < W; x++) move(x, y, dx, y);
    }
    return out;
  }
  if (!view.behind) {
    const amp = Math.min(2.6, len * 0.1);
    for (let y = 0; y < H; y++) {
      const t = Math.max(0, (y - pivot) / len), ph = w - t * 1.1;
      // De lado, as pontas ficam para trás e vão e voltam a cada passo (dois por ciclo).
      const dx = Math.round((view.side * Math.sin(ph) * amp * 0.8 - view.back * amp * (0.45 + 0.65 * Math.sin(2 * ph + 0.5))) * Math.pow(t, 1.2));
      for (let x = 0; x < W; x++) move(x, y, dx, y);
    }
    return out;
  }

  // De costas: poucas mechas largas, quase juntas, e só a parte de baixo se move.
  let L = W, R = -1;
  const light = new Array<number>(W).fill(0), count = new Array<number>(W).fill(0);
  let dark: [number, number] = [Infinity, 0];
  for (let y = top; y <= bot; y++) for (let x = 0; x < W; x++) {
    if (!has(x, y)) continue;
    const i = at(x, y), l = hair.data[i]! * 0.3 + hair.data[i + 1]! * 0.6 + hair.data[i + 2]! * 0.1;
    if (l < dark[0]) dark = [l, i];
    if (y >= pivot) { L = Math.min(L, x); R = Math.max(R, x); }
    if (y > pivot + 8) { light[x]! += l; count[x]!++; }
  }
  // Os cortes ficam nas colunas mais escuras, o vão entre as mechas.
  const mean = light.map((l, x) => (count[x] ? l / count[x]! : 0));
  const cuts = [L];
  for (let x = L + LOCK; x <= R - LOCK + 1; ) {
    let best = x;
    for (let k = x; k < Math.min(x + 4, R - LOCK + 2); k++) if (mean[k]! < mean[best]!) best = k;
    cuts.push(best);
    x = best + LOCK;
  }
  cuts.push(R + 1);
  const force = Math.min(1, len / 18);
  for (let y = 0; y < pivot; y++) for (let x = 0; x < W; x++) move(x, y, 0, y);
  for (let m = 0; m < cuts.length - 1; m++) {
    const u = ((cuts[m]! + cuts[m + 1]! - 1) / 2 - (L + R) / 2) / ((R - L) / 2 || 1);
    const late = ((m * 7 + 3) % 5) / 5 - 0.4;
    const lift = 0.8 * force * Math.sin(2 * w + late * 2);
    for (let y = pivot; y < Math.min(H, bot + 4); y++) {
      const t = Math.max(0, Math.min(1.05, ((y - pivot) / len - 0.3) / 0.7)), ph = w - t * 0.7;
      const side = view.side * Math.sin(ph - u * 0.3 + late * 0.4), back = view.back * (0.35 + 0.55 * Math.sin(2 * ph + 0.5));
      const dx = Math.round(force * (side - back) * Math.pow(t, 1.1)), sy = Math.round(y - lift * t * t);
      for (let x = cuts[m]!; x < cuts[m + 1]!; x++) move(x, sy, dx, y);
    }
  }
  const on = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H && out.data[at(x, y) + 3]! > 99;
  const shade = (x: number, y: number) => hair.data.copy(out.data, at(x, y), dark[1], dark[1] + 4);
  // Vão que se abriu entre duas mechas, dentro do cabelo: sombra (só onde o desenho já tinha cabelo).
  for (let y = pivot; y < bot; y++) for (let x = 1; x < W - 1; x++) {
    if (!on(x, y) && has(x, y) && ((y < bot - 7 && on(x - 1, y) && (on(x + 1, y) || on(x + 2, y))) || (on(x, y + 1) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1))))) shade(x, y);
  }
  // Pixel que ficou solto sai.
  for (let y = pivot; y < H; y++) for (let x = 0; x < W; x++) {
    if (!on(x, y)) continue;
    let near = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && on(x + dx, y + dy)) near++;
    if (near < 2) out.data.fill(0, at(x, y), at(x, y) + 4);
  }
  return out;
}
