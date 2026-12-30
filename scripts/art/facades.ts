// Fachadas da rua vistas um pouco de cima, como os objetos (decisão 330). A arte crua do PixelLab
// (assets/_pixellab/fachadas/novo_angulo/cru) ganha aqui o contorno da cor da peça, a cumeeira e, no inverno, a neve.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { outlineTone, selfOutline } from './self-outline';

const DIR = 'assets/_pixellab/fachadas';
type Rgb = [number, number, number];

interface Facade {
  /** y do beiral: onde acaba o telhado. */
  eave: number;
  /** Chaminé [x0, y0, x1, y1]: fora da cumeeira e da neve do telhado. */
  chimney?: [number, number, number, number];
  /** Semente da neve (fixa: a mesma neve sempre). */
  seed: number;
  /** A arte crua já saiu com o contorno pronto. */
  outlined?: boolean;
}

const FACADES = {
  casa_a: { eave: 84, chimney: [191, 1, 230, 69], seed: 2, outlined: true },
  casa_b: { eave: 74, chimney: [187, 8, 228, 71], seed: 3 },
  casa_c: { eave: 78, chimney: [24, 4, 64, 71], seed: 4 },
  loja_moveis: { eave: 78, seed: 5 },
  mercado: { eave: 83, chimney: [43, 14, 84, 84], seed: 6 },
  veterinaria: { eave: 76, chimney: [294, 11, 338, 73], seed: 7 },
  loja_velha: { eave: 77, seed: 8 },
  cafe_menta: { eave: 76, seed: 9 },
} satisfies Record<string, Facade>;
export type FacadeName = keyof typeof FACADES;

const lum = (d: ArrayLike<number>, i: number) => 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
const read = (file: string): PNG => PNG.sync.read(readFileSync(`${DIR}/${file}`));
const set = (png: PNG, x: number, y: number, [r, g, b]: Rgb) => {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b; png.data[i + 3] = 255;
};

/** Veterinária: a base veio em branco e o toldo cobria o alto da porta; os dois voltam da arte antiga (mesma posição). */
function fixVet(png: PNG): void {
  const old = read('veterinaria.png'), W = png.width;
  for (let y = 488; y < 512; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (lum(png.data, i) > 246) { old.data.copy(png.data, i, i, i + 4); png.data[i + 3] = 255; }
  }
  const now = Buffer.from(png.data);
  const copy = (from: Buffer, sx: number, x: number, y: number) => from.copy(png.data, (y * W + x) * 4, (y * W + sx) * 4, (y * W + sx) * 4 + 4);
  for (let y = 300; y < 305; y++) for (let x = 211; x < 257; x++) copy(now, 264, x, y);
  for (let y = 305; y < 358; y++) for (let x = 216; x < 272; x++) copy(old.data, x, x, y);
  // A verga nova por cima: a ponta direita (a única à vista), espelhada para a esquerda.
  for (let y = 305; y <= 318; y++) for (let x = 211; x <= 276; x++) copy(now, x >= 258 ? x : x <= 229 ? 487 - x : 260, x, y);
}

/** As linhas vinho finas que sobram depois do selfOutline também vão para o tom da peça. */
function wineLines(png: PNG): void {
  const src = Buffer.from(png.data), W = png.width, H = png.height;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const dark = (x: number, y: number) => inside(x, y) && lum(src, (y * W + x) * 4) < 72;
  const block = (x: number, y: number) => { for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) if (!dark(x + u, y + v)) return false; return true; };
  const thick = (x: number, y: number) => { for (let v = -2; v <= 0; v++) for (let u = -2; u <= 0; u++) if (block(x + u, y + v)) return true; return false; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (!dark(x, y) || src[i + 2]! <= src[i + 1]! + 5 || src[i]! < src[i + 2]! - 6 || thick(x, y)) continue;
    const found: number[] = [];
    for (let r = 1; r <= 5 && found.length < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !inside(x + dx, y + dy)) continue;
      const k = ((y + dy) * W + x + dx) * 4;
      if (lum(src, k) >= 80) found.push(k);
    }
    if (!found.length) continue;
    found.sort((a, b) => lum(src, a) - lum(src, b));
    const k = found[found.length >> 1]!, tone = outlineTone(src[k]!, src[k + 1]!, src[k + 2]!);
    if (lum(tone, 0) > lum(src, i)) set(png, x, y, tone);
  }
}

/** Cumeeira: a fileira clara de telhas que fecha o telhado em cima. */
function ridge(png: PNG, { chimney: c }: Facade): void {
  const W = png.width, mean = [0, 0, 0];
  let n = 0;
  for (let y = 10; y < 40; y++) for (let x = 0; x < W; x++) {
    if (c && x >= c[0] && x <= c[2]) continue;
    for (let k = 0; k < 3; k++) mean[k]! += png.data[(y * W + x) * 4 + k]!;
    n++;
  }
  [0.45, 1.32, 1.24, 1.12, 0.95, 0.55].forEach((tone, y) => {
    for (let x = 0; x < W; x++) {
      if (c && x >= c[0] && x <= c[2] && y >= c[1]) continue;
      const f = y > 0 && y < 5 && x % 16 === 0 ? 0.6 : tone;
      set(png, x, y, mean.map((v) => Math.min(255, Math.round((v / n) * f))) as Rgb);
    }
  });
}

/** A fachada pronta, sem letreiro (o texto e as cores do café entram no import). */
export function facade(name: FacadeName): PNG {
  const def: Facade = FACADES[name];
  const png = read(`novo_angulo/cru/${name}_out.png`);
  for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
  if (name === 'veterinaria') fixVet(png);
  if (!def.outlined) {
    // O vinho destas linhas é mais claro que o das outras peças: minFill maior, senão ele conta como cor de dentro.
    selfOutline(png, 0, 0, png.width, png.height, { allLines: true, minFill: 80 });
    wineLines(png);
  }
  ridge(png, def);
  return png;
}

/**
 * Neve do inverno (camada do tamanho da fachada): um manto em ondas que desce da cumeeira, deixando ver as telhas,
 * montinhos soltos embaixo dele, um fio no beiral e a boca da chaminé.
 */
export function facadeSnow(name: FacadeName): PNG {
  const png = facade(name);
  return roofSnow(png, FACADES[name], 0, png.width);
}

/** O manto de neve de um telhado, só nas colunas de x0 a x1 (o beco tem telhados de alturas diferentes). */
function roofSnow(png: PNG, { eave, chimney: c, seed: start }: Facade, x0: number, x1: number): PNG {
  const W = png.width, out = new PNG({ width: W, height: png.height });
  let seed = start;
  const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const onChimney = (x: number, y: number) => !!c && x > c[0] && x < c[2] && y >= c[1] && y <= c[3];
  let mean = 0, n = 0;
  for (let y = 8; y < eave - 8; y++) for (let x = 0; x < W; x++) if (!onChimney(x, y)) { mean += lum(png.data, (y * W + x) * 4); n++; }
  mean /= n;
  const phase = rnd() * 6, phase2 = rnd() * 6;
  const mounds: [number, number, number, number][] = [];
  for (let k = 0; k < W / 34; k++) mounds.push([rnd() * W, eave - 10 - rnd() * 14, 7 + rnd() * 11, 2 + rnd() * 2.5]);
  const onMound = (x: number, y: number) => mounds.some(([a, b, r, h]) => ((x - a) / r) ** 2 + ((y - b) / h) ** 2 < 1);
  const white: Rgb = [248, 251, 255], shade: Rgb = [196, 214, 234];
  let jag = 0, drip = 3;
  for (let x = 0; x < W; x++) {
    if (rnd() < 0.4) jag = Math.max(-3, Math.min(3, jag + (rnd() < 0.5 ? -1 : 1)));
    const edge = Math.round(eave * 0.46 + Math.sin(x / 27 + phase) * 7 + Math.sin(x / 11 + phase2) * 3 + jag);
    if (rnd() < 0.3) drip = Math.max(2, Math.min(4, drip + (rnd() < 0.5 ? -1 : 1)));
    for (let y = 0; y < eave - 2; y++) {
      if (onChimney(x, y)) continue;
      const mound = onMound(x, y);
      if (y > edge && !mound) continue;
      const l = lum(png.data, (y * W + x) * 4) / mean; // as juntas das telhas aparecem de leve na neve
      let rgb: Rgb = l < 0.72 ? [204, 219, 237] : l < 0.9 ? [226, 236, 247] : white;
      if (y < 6) rgb = [250, 252, 255];
      if ((!mound && y >= edge - 2) || (mound && y > edge && !onMound(x, y + 1))) rgb = [190, 209, 231];
      if (!mound && y === edge) rgb = [150, 170, 196];
      set(out, x, y, rgb);
    }
    for (let y = eave; y < eave + drip; y++) set(out, x, y, y === eave + drip - 1 ? shade : white);
    if (x < x0 || x >= x1) for (let y = 0; y < eave + 4; y++) out.data[(y * W + x) * 4 + 3] = 0;
    if (c && x >= c[0] + 3 && x <= c[2] - 3) for (let y = c[1] - 1; y < c[1] + 4; y++) set(out, x, y, y === c[1] + 3 ? shade : white);
  }
  return out;
}

// ---------- Entradas da rua (o beco e a praça) ----------

/** O vão do beco: os prédios da frente vão até a borda de fora dele. */
const GAP: [number, number] = [68, 196];
const BACK_EAVE = 78, FRONT_EAVE = 83;

/** Contorno da cor da peça, menos no ferro (portão, arco e postes), que é escuro mesmo. */
function outlineButIron(png: PNG, iron: (x: number, y: number, r: number, g: number, b: number) => boolean): void {
  const src = Buffer.from(png.data), W = png.width;
  selfOutline(png, 0, 0, W, png.height, { allLines: true, minFill: 80 });
  for (let y = 0; y < png.height; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (iron(x, y, src[i]!, src[i + 1]!, src[i + 2]!)) src.copy(png.data, i, i, i + 4);
  }
}

/** A entrada do beco: dois prédios de tijolo com o vão no meio, na altura e no ângulo das fachadas. */
export function alleyFront(): PNG {
  const png = read('novo_angulo/cru/entrada_beco_out.png');
  for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
  // Os prédios da frente vieram do mercado, já com o contorno pronto: a regra só vale dentro do vão, fora o poste.
  outlineButIron(png, (x, y) => x < GAP[0] || x >= GAP[1] || y < 92 || (x > 118 && x < 142 && y > 280 && y < 402));
  // O chão veio com faixas mais escuras: cada linha vai para a mesma luz, caindo de leve para o fundo.
  const W = png.width, row: number[] = [];
  const stone = (x: number, y: number) => x > GAP[0] + 40 && x < GAP[1] - 46 && y > 402;
  for (let y = 396; y < png.height; y++) {
    let sum = 0, n = 0;
    for (let v = Math.max(403, y - 5); v <= Math.max(406, Math.min(png.height - 1, y + 5)); v++) for (let x = 0; x < W; x++) if (stone(x, v)) { sum += lum(png.data, (v * W + x) * 4); n++; }
    row[y] = sum / n;
  }
  const box = (x: number, y: number) => (x < 107 && y > 436 && y < 478) || (x > 148 && y < 452);
  for (let y = 396; y < png.height; y++) for (let x = GAP[0]; x < GAP[1]; x++) {
    if (box(x, y)) continue;
    const i = (y * W + x) * 4, f = Math.max(0.8, Math.min(1.7, (66 + (y - 396) * 0.12) / row[y]!));
    for (let k = 0; k < 3; k++) png.data[i + k] = Math.min(255, Math.round(png.data[i + k]! * f));
  }
  return png;
}

/** Neve nos três telhados do beco. */
export function alleySnow(): PNG {
  const png = alleyFront(), out = roofSnow(png, { eave: FRONT_EAVE, seed: 12 }, 0, GAP[0]);
  for (const layer of [roofSnow(png, { eave: BACK_EAVE, seed: 13 }, GAP[0], GAP[1]), roofSnow(png, { eave: FRONT_EAVE, seed: 12 }, GAP[1], png.width)]) {
    for (let i = 0; i < out.data.length; i += 4) if (layer.data[i + 3]) layer.data.copy(out.data, i, i, i + 4);
  }
  return out;
}

/** O portão da praça, sem o texto da placa e com o céu transparente (a rua tem o dela). */
export function parkFront(): PNG {
  const png = read('novo_angulo/cru/entrada_praca_out.png'), W = png.width;
  for (let y = 0; y < png.height; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, sky = y < 150 && Math.abs(png.data[i]! - 188) + Math.abs(png.data[i + 1]! - 220) + Math.abs(png.data[i + 2]! - 238) <= 40;
    png.data[i + 3] = sky ? 0 : 255;
  }
  outlineButIron(png, (x, y, r, g, b) => x > 52 && x < 206 && y > 295 && b >= r - 4 && b >= g - 4);
  return png;
}

/**
 * Neve da praça: o gramado branco, um capuz nas sebes e nas copas (só onde a folha pega luz, a de baixo continua verde).
 * O caminho, o arco e o chafariz ficam limpos.
 */
export function parkSnow(): PNG {
  const png = parkFront(), W = png.width, out = new PNG({ width: W, height: png.height });
  const white: Rgb = [248, 251, 255], light: Rgb = [226, 236, 247], shade: Rgb = [196, 214, 234];
  for (let y = 0; y < png.height; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, r = png.data[i]!, g = png.data[i + 1]!, b = png.data[i + 2]!;
    if (!png.data[i + 3] || g < r + 6 || g < b + 6) continue;
    const l = lum(png.data, i), hedge = y >= 404 && (x < 55 || x > 202), lawn = y >= 404 && !hedge;
    const wave = Math.sin(x / 7) * 3 + Math.sin(x / 3.1) * 1.5;
    if (hedge) { if (y < 418 + wave) set(out, x, y, y > 415 + wave ? shade : l < 90 ? light : white); continue; }
    if (lawn) { set(out, x, y, l < 90 ? shade : l < 120 ? light : white); continue; }
    if (b > 105 && y > 300) continue; // a névoa verde atrás do chafariz
    const level = r > b + 14 ? 112 : 106; // árvores da frente (verde amarelado) e as do fundo
    if (l > level) set(out, x, y, l > level + 22 ? white : l > level + 8 ? light : shade);
  }
  return out;
}
