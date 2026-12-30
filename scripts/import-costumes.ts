// Fantasias do concurso (npm run fantasias): cada peça foi gerada VESTIDA no gato cinza sentado (128 px, a folha de perto),
// e aqui ela é separada do gato. Uma folha por peça, 5 quadros de 128: frente, atrás do gato, frente do filhote, atrás do
// filhote e o ícone do botão. Fontes (fora do Git): assets/_pixellab/fantasia_grande/base.png e v_<peça>.png.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const SRC = 'assets/_pixellab/fantasia_grande';
const OUT = 'public/assets/minigames/costumes';
const W = 128;
const FLOOR = 112;
type Slot = 'head' | 'neck' | 'back';
type Rgb = [number, number, number];
/** min: diferença mínima para ser peça (as cinza pedem menos); hole: furo de até tantos px é da peça; clean: tira a sombra cinza do pelo. */
interface Piece { id: string; file: string; slot: Slot; min?: number; hole?: number; clean?: boolean; /** Filhote: px a mais (ou a menos) na altura. */ kittenY?: number; /** Não assenta no filhote (data/costume.json: adultOnly): quadros dele vazios. */ adultOnly?: boolean; fix?: (front: PNG, back: PNG) => void }

const read = (f: string) => PNG.sync.read(fs.readFileSync(path.join(SRC, f)));
const blank = () => new PNG({ width: W, height: W });
const on = (p: PNG, i: number) => p.data[i * 4 + 3]! > 99;
const px = (p: PNG, i: number): Rgb => [p.data[i * 4]!, p.data[i * 4 + 1]!, p.data[i * 4 + 2]!];
const set = (p: PNG, x: number, y: number, c: Rgb) => p.data.set([...c, 255], (y * W + x) * 4);
const sat = (c: Rgb) => Math.max(...c) - Math.min(...c);
const lum = (c: Rgb) => (3 * c[0] + 6 * c[1] + c[2]) / 10;
const D4 = [1, -1, W, -W];
const D8 = [...D4, W + 1, W - 1, -W + 1, -W - 1];

/** Grupos vizinhos de pontos que passam no teste. */
function groups(test: (i: number) => boolean, dirs: number[]): number[][] {
  const seen = new Uint8Array(W * W);
  const out: number[][] = [];
  for (let s = 0; s < W * W; s++) {
    if (seen[s] || !test(s)) continue;
    const q = [s];
    const g: number[] = [];
    seen[s] = 1;
    while (q.length) {
      const i = q.pop()!;
      g.push(i);
      for (const d of dirs) {
        const j = i + d;
        if (j < 0 || j >= W * W || Math.abs((j % W) - (i % W)) > 1 || seen[j] || !test(j)) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    out.push(g);
  }
  return out;
}

function split(base: PNG, p: Piece): { front: PNG; back: PNG } {
  const v = read(`v_${p.file}.png`);
  const diff = (i: number) => (on(base, i) ? Math.max(...px(v, i).map((c, j) => Math.abs(c - px(base, i)[j]!))) : 999);
  const m = new Uint8Array(W * W);
  for (let i = 0; i < W * W; i++) {
    const d = on(v, i) ? diff(i) : 0;
    if (d >= (p.min ?? 34)) m[i] = 1;
  }
  for (const g of groups((i) => !!m[i], D8)) if (g.length < 14 || g.filter((i) => diff(i) >= 70).length < 8) for (const i of g) m[i] = 0;
  if (p.clean) for (let i = 0; i < W * W; i++) if (m[i] && diff(i) < 75 && sat(px(v, i)) < 14) m[i] = 0;
  for (const g of groups((i) => !m[i], D4)) if (g.length <= (p.hole ?? 12) && g.every((i) => on(v, i))) for (const i of g) m[i] = 1;
  const front = blank();
  const back = blank();
  for (let i = 0; i < W * W; i++) if (m[i]) v.data.copy(p.slot === 'back' && !on(base, i) ? back.data : front.data, i * 4, i * 4, i * 4 + 4);
  p.fix?.(front, back);
  return { front, back };
}

/** Sobra por baixo do gato: a cor da borda entra alguns px para dentro da silhueta, para não abrir fresta. */
function tuck(back: PNG, cat: PNG, steps: number): PNG {
  const o = blank();
  back.data.copy(o.data);
  for (let k = 0; k < steps; k++) {
    const add: [number, number][] = [];
    for (let i = W; i < W * W - W; i++) {
      if (on(o, i) || !on(cat, i)) continue;
      const s = D4.map((d) => i + d).find((j) => on(o, j));
      if (s !== undefined) add.push([i, s]);
    }
    for (const [i, s] of add) o.data.copy(o.data, i * 4, s * 4, s * 4 + 4);
  }
  return o;
}

/** Muda de lugar; inward: cada metade anda tantos px para o meio (o corpo do filhote é mais estreito). */
function shift(p: PNG, dx: number, dy: number, inward = 0): PNG {
  const o = blank();
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (!on(p, y * W + x)) continue;
    const X = x + dx + (x < 63 ? inward : -inward);
    if (X >= 0 && X < W && y + dy >= 0 && y + dy < W) p.data.copy(o.data, ((y + dy) * W + X) * 4, (y * W + x) * 4, (y * W + x) * 4 + 4);
  }
  return o;
}

/** Nada passa do chão (os pés do gato): o que passaria é cortado, com o contorno da própria cor na barra. */
function floor(p: PNG): PNG {
  for (let x = 0; x < W; x++) {
    if (!on(p, FLOOR * W + x) || !on(p, (FLOOR + 1) * W + x)) continue;
    set(p, x, FLOOR, px(p, FLOOR * W + x).map((c) => Math.round(c * 0.5)) as Rgb);
  }
  for (let i = (FLOOR + 1) * W; i < W * W; i++) p.data[i * 4 + 3] = 0;
  return p;
}

/** O ícone: a peça inteira (atrás + frente) no meio do quadro. */
function icon(front: PNG, back: PNG): PNG {
  const o = blank();
  let [x0, y0, x1, y1] = [W, W, -1, -1];
  for (const p of [back, front]) for (let i = 0; i < W * W; i++) if (on(p, i)) {
    [x0, y0, x1, y1] = [Math.min(x0, i % W), Math.min(y0, Math.floor(i / W)), Math.max(x1, i % W), Math.max(y1, Math.floor(i / W))];
  }
  for (const p of [back, front]) {
    const s = shift(p, Math.floor((W - (x0 + x1 + 1)) / 2), Math.floor((W - (y0 + y1 + 1)) / 2));
    for (let i = 0; i < W * W; i++) if (on(s, i)) s.data.copy(o.data, i * 4, i * 4, i * 4 + 4);
  }
  return o;
}

/** A peça de costas inteira, para o ícone: sem o gato no meio, as metades se juntam; a haste (katana, cajado) é completada. */
function joined(p: Piece, front: PNG, back: PNG): [PNG, PNG] {
  if (p.slot !== 'back' || p.id === 'cape_purple' || p.id === 'vampire_cape' || p.id === 'ghost_sheet') return [front, back];
  const cols = (from: number, to: number) => Array.from({ length: to - from }, (_, k) => from + k).filter((x) => Array.from({ length: W }, (_, y) => y).some((y) => on(back, y * W + x)));
  const left = Math.max(...cols(0, 63));
  const right = Math.min(...cols(63, W));
  if (p.id === 'turtle_shell') {
    // O casco visto de trás: o lado direito (o que mais aparece), sem a borda creme, e o espelho dele.
    const shell = blank();
    for (let y = 0; y < W; y++) {
      const row = Array.from({ length: W - 63 }, (_, k) => 63 + k).filter((x) => on(back, y * W + x) && px(back, y * W + x)[0] < 150);
      const end = Math.max(...row, 0);
      for (const x of row) for (const X of [x - 14, 126 - (x - 14)]) if (X >= 0) back.data.copy(shell.data, (y * W + X) * 4, (y * W + x) * 4, (y * W + x) * 4 + 4);
      const from = Math.min(...row, W);
      if (end) for (let x = 126 - (from - 14); x <= from - 14; x++) set(shell, x, y, px(back, y * W + from));
    }
    return [blank(), shell];
  }
  if (p.id !== 'katana' && p.id !== 'star_wand') {
    const whole = shift(back, 0, 0, Math.ceil((right - left) / 2) + (p.id === 'pumpkin_bag' ? 5 : 0));
    // A abóbora fecha embaixo.
    if (p.id === 'pumpkin_bag') for (let y = 60; y < W; y++) {
      const xs = Array.from({ length: W }, (_, x) => x).filter((x) => on(whole, y * W + x));
      if (xs.length > 6) for (let x = xs[0]!; x < xs[xs.length - 1]!; x++) if (!on(whole, y * W + x)) set(whole, x, y, [214, 104, 30]);
    }
    return [blank(), whole];
  }
  const whole = blank();
  back.data.copy(whole.data);
  // O meio de cada ponta e uma coluna inteira da haste (3 px para dentro da ponta da direita), repetida na diagonal.
  const mid = (x: number) => {
    const ys = Array.from({ length: W }, (_, y) => y).filter((y) => on(back, y * W + x));
    return (Math.min(...ys) + Math.max(...ys)) / 2;
  };
  const [a, ref] = [left - 4, right + 5];
  const slope = (mid(ref) - mid(a)) / (ref - a);
  for (let x = a + 1; x < ref; x++) for (let y = 0; y < W; y++) {
    const from = Math.round(y + (ref - x) * slope);
    if (from >= 0 && from < W && on(back, from * W + ref)) back.data.copy(whole.data, (y * W + x) * 4, (from * W + ref) * 4, (from * W + ref) * 4 + 4);
  }
  return [blank(), whole];
}

/** Cordão do colar: uma curva por trás das conchas. */
const cord = (front: PNG) => {
  for (let x = 48; x <= 78; x++) {
    const y = Math.round(66 - 11 * ((x - 63) / 15) ** 2);
    if (!on(front, y * W + x)) set(front, x, y, x % 2 ? [150, 104, 70] : [116, 76, 52]);
  }
};
/**
 * Alças de mochila: saem do ombro, junto ao pescoço, descem pelo peito e somem na axila. O braço (a pata da frente) fica
 * todo por fora, por cima da peça: por isso, da frente só sobram as alças. tones: contorno, claro, médio.
 */
const straps = (tones: [Rgb, Rgb, Rgb]) => (front: PNG) => {
  front.data.fill(0);
  const [dark, light, mid] = tones;
  const path = [[50, 54], [51, 56], [52, 59], [53, 62], [54, 65], [55, 68], [56, 71], [57, 73]] as const;
  for (let y = 54; y <= 72; y++) {
    const k = path.findIndex(([, py], n) => n + 1 < path.length && y >= py && y <= path[n + 1]![1]);
    const [a, b] = [path[k]!, path[k + 1]!];
    const x = Math.round(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
    [dark, light, mid, dark].forEach((c, n) => {
      if (y === 72 && n === 0) return; // a ponta entra por baixo do braço
      set(front, x + n, y, y === 54 ? dark : c);
      set(front, 127 - x - n, y, y === 54 ? dark : c);
    });
  }
};
/**
 * Pano inteiro (capa, lençol): os buracos onde o cinza do pano era igual ao do pelo são completados com a imagem vestida.
 * rows: também de lado a lado. Fica só o que está entre as linhas y0 e y1; acima de y0, dentro do gato, sai.
 */
const cloth = (file: string, y0: number, y1: number, rows: boolean) => (front: PNG, back: PNG) => {
  const v = read(`v_${file}.png`);
  const has = (x: number, y: number) => on(front, y * W + x) || on(back, y * W + x);
  for (let i = 0; rows && i < y0 * W; i++) front.data[i * 4 + 3] = 0;
  const fill = (cells: [number, number][]) => {
    const hit = cells.map(([x, y]) => has(x, y));
    const [a, b] = [hit.indexOf(true), hit.lastIndexOf(true)];
    for (let k = a + 1; a >= 0 && k < b; k++) {
      const i = cells[k]![1] * W + cells[k]![0];
      if (!hit[k] && on(v, i)) v.data.copy(front.data, i * 4, i * 4, i * 4 + 4);
    }
  };
  const span = (n: number, from: number) => Array.from({ length: n }, (_, k) => from + k);
  for (const x of span(W, 0)) fill(span(y1 - y0, y0).map((y) => [x, y]));
  if (rows) for (const y of span(y1 - y0, y0)) fill(span(W, 0).map((x) => [x, y]));
  // Fresta estreita no ombro (até 6 px): também é pano.
  for (const y of span(y1 - y0, y0)) for (let x = 1, last = -1; x < W; x++) if (has(x, y)) {
    if (last >= 0 && x - last > 1 && x - last <= 7) fill(span(x - last + 1, last).map((k) => [k, y]));
    last = x;
  }
  // Alguns gatos são 1 px mais largos que o cinza: nessa faixa o pano passa todo para a frente.
  for (let i = y0 * W; i < y1 * W; i++) if (on(back, i) && !on(front, i)) back.data.copy(front.data, i * 4, i * 4, i * 4 + 4);
};
const LEATHER: [Rgb, Rgb, Rgb] = [[84, 48, 32], [176, 116, 70], [140, 86, 52]];
const WEBBING: [Rgb, Rgb, Rgb] = [[88, 90, 102], [226, 226, 232], [176, 178, 190]];
/** Faixa atravessada no peito: some por baixo do outro braço. */
const underArm = (front: PNG) => {
  for (let y = 62; y < W; y++) for (let x = 0; x < W; x++) if (x > (y < 70 ? 73 : 73 - (y - 70) * 0.6)) front.data[(y * W + x) * 4 + 3] = 0;
};
/** Bainha e alça da katana: do cinza para o azul-marinho pedido. */
const navy = (...layers: PNG[]) => {
  for (const p of layers) for (let i = 0; i < W * W; i++) {
    const c = px(p, i);
    if (!on(p, i) || sat(c) > 30 || lum(c) > 170) continue;
    const l = lum(c);
    set(p, i % W, Math.floor(i / W), [Math.round(l * 0.55), Math.round(l * 0.8), Math.min(255, Math.round(l * 1.55 + 16))]);
  }
};
/** Capacete: vira um robozinho de brinquedo (turquesa, visor laranja, antenas de bolinha); a crista dourada em V sai. */
const toyRobot = (front: PNG) => {
  const DARK: Rgb = [24, 78, 88];
  const TEAL: Rgb[] = [[38, 122, 130], [66, 166, 168], [112, 206, 198], [186, 238, 226]];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!on(front, i)) continue;
    const c = px(front, i);
    if (y < 34 || (y < 46 && Math.abs(x - 63) < 13)) { front.data[i * 4 + 3] = 0; continue; }
    const l = lum(c);
    set(front, x, y, l < 95 ? DARK : TEAL[l < 150 ? 0 : l < 200 ? 1 : l < 232 ? 2 : 2]!);
  }
  const rx = 18;
  for (let y = 17; y <= 38; y++) for (let x = 63 - rx; x <= 63 + rx; x++) {
    const d = (x - 63) / rx;
    const top = 35 - 17 * Math.sqrt(Math.max(0, 1 - d * d));
    const low = 34 + 3 * d * d;
    if (y < top - 0.5 || y > low + 0.5) continue;
    const edge = y < top + 0.6 || y > low - 0.5 || Math.abs(d) > 0.96;
    const band = y > low - 4;
    const c: Rgb = edge ? DARK : band ? (y > low - 2 ? [214, 112, 44] : [244, 156, 72]) : Math.abs(x - 63) < 2 ? TEAL[0]! : x < 54 && y < 27 ? TEAL[3]! : x > 71 ? TEAL[1]! : TEAL[2]!;
    set(front, x, y, c);
  }
  for (const s of [-1, 1]) {
    for (let y = 11; y <= 20; y++) set(front, 63 + s * 8, y, y % 3 ? [150, 160, 170] : [104, 112, 124]);
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 10) set(front, 63 + s * 8 + x, 10 + y, x * x + y * y > 6 ? [128, 44, 40] : x + y < -1 ? [255, 176, 150] : [226, 84, 70]);
  }
};

const PIECES: Piece[] = [
  { id: 'flower_crown', file: 'flores', slot: 'head', kittenY: -3 },
  { id: 'sailor_hat', file: 'marinheiro', slot: 'head', kittenY: -2 },
  { id: 'crown_gold', file: 'coroa', slot: 'head' },
  { id: 'nightcap_stars', file: 'touca', slot: 'head' },
  { id: 'mushroom_hat', file: 'cogumelo', slot: 'head', kittenY: -5 },
  { id: 'ninja_band', file: 'bandana', slot: 'head', kittenY: -5, hole: 90 },
  { id: 'magic_tiara', file: 'tiara', slot: 'head', kittenY: -4, min: 26 },
  { id: 'frog_hat', file: 'sapinho', slot: 'head' },
  { id: 'gamer_headset', file: 'fone', slot: 'head', kittenY: -1 },
  { id: 'robot_helmet', file: 'robo', slot: 'head', kittenY: -6, min: 26, hole: 40, fix: toyRobot },
  { id: 'daisy_collar', file: 'margarida', slot: 'neck', min: 26, hole: 30 },
  { id: 'shell_necklace', file: 'conchas', slot: 'neck', adultOnly: true, min: 20, clean: true, fix: cord },
  { id: 'ruffle_white', file: 'golareal', slot: 'neck', min: 26, hole: 30 },
  { id: 'moon_pendant', file: 'lua', slot: 'neck', clean: true },
  { id: 'scarf_red', file: 'cachecol', slot: 'neck', clean: true },
  { id: 'school_collar', file: 'uniforme', slot: 'neck', adultOnly: true, clean: true },
  { id: 'magic_bow', file: 'laco', slot: 'neck', clean: true },
  { id: 'butterfly_wings', file: 'borboleta', slot: 'back', kittenY: -4 },
  { id: 'turtle_shell', file: 'casco', slot: 'back', kittenY: -1, clean: true, fix: straps(LEATHER) },
  { id: 'cape_purple', file: 'capa', slot: 'back', adultOnly: true, min: 26, clean: true },
  { id: 'rocket_pack', file: 'foguete', slot: 'back', adultOnly: true, min: 16, fix: straps(WEBBING) },
  { id: 'basket_red', file: 'mochila', slot: 'back', clean: true, fix: straps(LEATHER) },
  { id: 'katana', file: 'katana', slot: 'back', adultOnly: true, fix: (f, b) => { navy(f, b); underArm(f); } },
  { id: 'star_wand', file: 'cajado', slot: 'back', adultOnly: true, clean: true, fix: underArm },
  // Halloween: prontas, guardadas para o concurso de Halloween (ainda fora de data/costume.json).
  { id: 'witch_hat', file: 'bruxa', slot: 'head', kittenY: -4, clean: true },
  { id: 'pumpkin_band', file: 'abobora', slot: 'head', kittenY: -2 },
  { id: 'devil_horns', file: 'chifres', slot: 'head', kittenY: -2 },
  { id: 'bat_bow', file: 'lacomorcego', slot: 'neck', clean: true },
  { id: 'pumpkin_bell', file: 'guizo', slot: 'neck', clean: true },
  { id: 'vampire_ruffle', file: 'golavampiro', slot: 'neck', min: 26, hole: 30 },
  { id: 'bat_wings', file: 'asasmorcego', slot: 'back', kittenY: -4 },
  { id: 'ghost_sheet', file: 'fantasma', slot: 'back', min: 20, hole: 400, adultOnly: true, fix: cloth('fantasma', 53, 82, true) },
  { id: 'pumpkin_bag', file: 'mochilaabobora', slot: 'back', adultOnly: true, clean: true, fix: straps(LEATHER) },
  { id: 'vampire_cape', file: 'vampiro', slot: 'back', min: 24, clean: true, adultOnly: true, fix: cloth('vampiro', 52, 66, false) },
];
/** Do adulto para o filhote (px do quadro de 128). */
const KITTEN: Record<Slot, [number, number]> = { head: [-3, 37], neck: [-3, 34], back: [-3, 32] };

const base = read('base.png');
const kitten = PNG.sync.read(fs.readFileSync('assets/_pixellab/gatos/grandes/kitten_branco/sentado.png'));
fs.mkdirSync(OUT, { recursive: true });
for (const p of PIECES) {
  const { front, back } = split(base, p);
  const [dx, slotY] = KITTEN[p.slot];
  const dy = slotY + (p.kittenY ?? 0);
  const inward = p.slot === 'back' ? 4 : 0;
  const small = p.adultOnly ? [blank(), blank()] : [floor(shift(front, dx, dy, p.fix ? 1 : inward)), tuck(floor(shift(back, dx, dy, inward)), kitten, 4)];
  const frames = [front, tuck(back, base, 4), ...small, icon(...joined(p, front, back))];
  const sheet = new PNG({ width: W * frames.length, height: W });
  frames.forEach((f, k) => PNG.bitblt(f, sheet, 0, 0, W, W, k * W, 0));
  fs.writeFileSync(path.join(OUT, `${p.id}.png`), PNG.sync.write(sheet));
}
console.log(`${OUT}: ${PIECES.length} fantasias`);
