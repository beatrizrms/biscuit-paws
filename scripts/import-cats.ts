// Gatos na arte nova (PixelLab, 64 px): monta a folha de cada gato no layout do Cosy Cats (data/cat_sprites.json),
// com quadros de 64x64 e pés na linha 56 (= 28 de 32). Variante com `resolutions: 2` no cat_sprites.json.
// Linhas: 0 sentado, 1-4 andar (baixo, cima, direita, esquerda), 5 dormir, 6 brincar (bote),
// 7-8 comer (pote à direita/à esquerda), 9-10 estranhar (virado para a direita/esquerda) e 11-14 andar na diagonal (baixo
// direita/esquerda, cima direita/esquerda) e 15-16 a passagem de em pé para estranhar.
// Cada linha anda inteira junto: os pés da animação vão para a linha 56 e o centro para o meio do quadro.
// O lado esquerdo é o direito espelhado. Dormir respira por código (o alto do corpo sobe 1 px); estranhar eriça (bristle).
// Fonte: o ruivo, dos quadros em assets/_pixellab/gatos/ruivo_novo/ e ruivo_sentado/; as outras
// pelagens, de pelagens/<pelagem>/ (fromCoat).
// Rodar: npm run gatos. Saída em public/assets/characters/cats/ (fora do git, como toda a arte).
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { selfOutline } from './art/self-outline';

const SRC = 'assets/_pixellab/gatos';
const OUT = 'public/assets/characters/cats';
const S = 64;
const COLS = 6;
const FEET = 56;
const PLACED_FROM = 15;

const read = (f: string) => PNG.sync.read(fs.readFileSync(path.join(SRC, f)));
const frames = (dir: string, idx: number[]) => idx.map((i) => read(`${dir}/frame_${String(i).padStart(3, '0')}.png`));

function bbox(imgs: PNG[]): [number, number, number, number] {
  const a: [number, number, number, number] = [Infinity, Infinity, -1, -1];
  for (const p of imgs)
    for (let y = 0; y < p.height; y++)
      for (let x = 0; x < p.width; x++)
        if (p.data[(y * p.width + x) * 4 + 3]) {
          a[0] = Math.min(a[0], x);
          a[1] = Math.min(a[1], y);
          a[2] = Math.max(a[2], x);
          a[3] = Math.max(a[3], y);
        }
  return a;
}

function mirror(p: PNG): PNG {
  const o = new PNG({ width: p.width, height: p.height });
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) p.data.copy(o.data, (y * p.width + p.width - 1 - x) * 4, (y * p.width + x) * 4, (y * p.width + x) * 4 + 4);
  return o;
}

/** Respira: a parte de cima do corpo (até 60% da altura) sobe 1 px; a linha da emenda se repete. */
function breathe(p: PNG): PNG {
  const [, y0, , y1] = bbox([p]);
  const seam = Math.round(y0 + (y1 - y0) * 0.6);
  const o = new PNG({ width: p.width, height: p.height });
  p.data.copy(o.data);
  for (let y = 0; y < seam; y++) p.data.copy(o.data, y * p.width * 4, (y + 1) * p.width * 4, (y + 2) * p.width * 4);
  return o;
}

/** Medidas do eriçado (px): até onde vai o rabo, onde começam as costas (acima dos pés) e a faixa das costas. */
const BRISTLE = { adult: { tail: 13, top: 46, back: [14, 34] }, kitten: { tail: 9, top: 29, back: [10, 23] } } as const;

/** Eriçado: a ponta do rabo vai 1 px para o lado e os pelos mais altos das costas crescem 1 px; corpo, cabeça e patas não mexem. */
function bristle(p: PNG, m: { tail: number; top: number; back: readonly [number, number] } = BRISTLE.adult): PNG {
  const [x0, , , y1] = bbox([p]);
  const o = new PNG({ width: p.width, height: p.height });
  p.data.copy(o.data);
  const at = (x: number, y: number) => (y * p.width + x) * 4;
  const filled = (x: number, y: number) => y >= 0 && p.data[at(x, y) + 3]! > 0;
  for (let y = 0; y <= y1 - m.top; y++)
    for (let x = x0 + m.tail; x > 0; x--) p.data.copy(o.data, at(x, y), at(x - 1, y), at(x - 1, y) + 4);
  const top = (x: number) => {
    for (let y = y1 - m.top; y < p.height; y++) if (filled(x, y)) return y;
    return p.height;
  };
  for (let x = x0 + m.back[0]; x <= x0 + m.back[1]; x++) {
    const t = top(x);
    if (t < top(x - 1) && t <= top(x + 1)) p.data.copy(o.data, at(x, t - 1), at(x, t), at(x, t) + 4);
  }
  return o;
}

/** O ruivo (o primeiro gato, cat.first_stray): quadros escolhidos de cada animação do PixelLab (decisão 334). */
function ruivo(): PNG[][] {
  const pick = (dir: string, idx: number[]) => idx.map((i) => read(`ruivo_novo/${dir}/${i}.png`));
  const right = pick('andar_lado', [4, 6, 8, 2]);
  const downRight = pick('andar_diagonal_frente', [2, 4, 6, 8]);
  const upRight = pick('andar_diagonal_costas', [2, 4, 6, 8]);
  const dormir = read('ruivo_novo/dormir.png');
  const comer = pick('comer', [1, 2, 3, 4, 5, 6]);
  const estranhar = read('ruivo_novo/estranhar.png');
  const entrada = pick('estranhar_entrada', [0, 1, 2, 3]);
  return [
    frames('ruivo_sentado/Idle/animations/sentado/south', [0, 2, 4, 6]),
    pick('andar_frente', [2, 4, 6, 8]),
    pick('andar_costas', [2, 4, 6, 8]),
    right,
    right.map(mirror),
    [dormir, breathe(dormir), breathe(dormir), dormir],
    // Bote: agacha, abre a pata, dá o tapa e volta.
    pick('brincar', [1, 2, 3, 4, 5, 6]),
    comer,
    comer.map(mirror),
    [estranhar, bristle(estranhar)],
    [mirror(estranhar), mirror(bristle(estranhar))],
    downRight,
    downRight.map(mirror),
    upRight,
    upRight.map(mirror),
    entrada,
    entrada.map(mirror),
  ];
}

/** Empurra a imagem para a direita. */
function shift(p: PNG, dx: number): PNG {
  const o = new PNG({ width: p.width, height: p.height });
  for (let y = 0; y < p.height; y++) for (let x = dx; x < p.width; x++) p.data.copy(o.data, (y * p.width + x) * 4, (y * p.width + x - dx) * 4, (y * p.width + x - dx) * 4 + 4);
  return o;
}

/**
 * As outras pelagens: os 37 quadros únicos do ruivo repintados pelo transfer_outfit do PixelLab em pelagens/<pelagem>/
 * (00_andar_lado_2 ... 36_brincar_6), com a silhueta do ruivo e rosto e tronco travados como nele, e o sentado
 * (37_sentado, a referência de cada pelagem, parado). Os filhotes (kitten_*) têm os mesmos 38 quadros, no corpo de filhote. A montagem espelha os lados esquerdos e refaz respiração e pelo eriçado.
 */
function fromCoat(coat: string): () => PNG[][] {
  return () => {
    const dir = `pelagens/${coat}`;
    const f = fs.readdirSync(path.join(SRC, dir)).filter((n) => n.endsWith('.png')).sort().map((n) => read(`${dir}/${n}`));
    if (f.length !== 38) throw new Error(`${dir}: esperava 38 quadros, achei ${f.length}`);
    const right = [f[1]!, f[2]!, f[3]!, f[0]!];
    const [startle, eat, sleep] = [f[7]!, f.slice(8, 14), f[14]!];
    const [downRight, upRight] = [f.slice(15, 19), f.slice(19, 23)];
    // O começo da passagem é o de lado, 2 px à frente (como no ruivo).
    const kitten = coat.startsWith('kitten_');
    const into = [shift(f[1]!, kitten ? 1 : 2), ...f.slice(4, 7)];
    const fuzz = bristle(startle, kitten ? BRISTLE.kitten : BRISTLE.adult);
    return [
      [f[37]!, f[37]!, f[37]!, f[37]!],
      f.slice(27, 31),
      f.slice(23, 27),
      right,
      right.map(mirror),
      [sleep, breathe(sleep), breathe(sleep), sleep],
      f.slice(31, 37),
      eat,
      eat.map(mirror),
      [startle, fuzz],
      [mirror(startle), mirror(fuzz)],
      downRight,
      downRight.map(mirror),
      upRight,
      upRight.map(mirror),
      into,
      into.map(mirror),
    ];
  };
}

function sheet(rows: PNG[][]): PNG {
  const out = new PNG({ width: S * COLS, height: S * rows.length });
  rows.forEach((imgs, r) => {
    const [x0, , x1, y1] = bbox(imgs);
    // A passagem para o estranhar já vem no lugar (os pés dela casam com os da pose final).
    const dx = r >= PLACED_FROM ? 0 : Math.round(S / 2 - (x0 + x1 + 1) / 2);
    const dy = FEET - y1;
    imgs.forEach((p, c) => {
      for (let y = 0; y < p.height; y++)
        for (let x = 0; x < p.width; x++) {
          const tx = x + dx;
          const ty = y + dy;
          if (tx < 0 || ty < 0 || tx >= S || ty >= S) continue;
          p.data.copy(out.data, ((r * S + ty) * out.width + c * S + tx) * 4, (y * p.width + x) * 4, (y * p.width + x) * 4 + 4);
        }
    });
  });
  return out;
}

/** Pelo escuro: a borda sai do próprio pelo, não dos olhos nem do rosa da orelha. */
const DARK_COATS = new Set(['preto', 'frajola', 'escaminha', 'bicolor_preto', 'kitten_preto', 'kitten_frajola']);
/** Contorno da cor do pelo (decisão 325), quadro a quadro. */
function outline(png: PNG, variant: string): PNG {
  const dark = DARK_COATS.has(variant);
  const yellowEyes = variant === 'preto' || variant === 'kitten_preto';
  const skip = (r: number, g: number, b: number) => {
    const max = Math.max(r, g, b), sat = max ? (max - Math.min(r, g, b)) / max : 0;
    const pink = r === max && r - g > 25 && b >= g - 6;
    const eye = (g === max || b === max) && sat > 0.3 && variant !== 'cinza';
    return pink || eye || (yellowEyes && sat > 0.3);
  };
  // Olhos: verde, azul ou, no preto, amarelo. O cinza e o blue point têm o pelo azulado: só o que é bem mais vivo.
  const vivid = variant === 'cinza' || variant === 'blue_point' ? 0.45 : 0.3;
  const eye = (r: number, g: number, b: number) => {
    const max = Math.max(r, g, b), sat = max ? (max - Math.min(r, g, b)) / max : 0;
    return max > 60 && ((g === max || b === max) && r < max && sat > vivid || (yellowEyes && sat > 0.4));
  };
  for (let y = 0; y < png.height; y += S) for (let x = 0; x < png.width; x += S) selfOutline(png, x, y, S, S, { minFill: dark ? 22 : 45, skip, eye, allLines: y === 2 * S });
  return png;
}

/** Lado do quadro da folha de perto. */
const BIG = S * 2;

/** Dobra a folha suavizando os degraus (EPX), quadro a quadro: a base da folha de perto. */
function double(p: PNG): PNG {
  const o = new PNG({ width: p.width * 2, height: p.height * 2 });
  const cell = (v: number) => Math.floor(v / S);
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const g = (dx: number, dy: number) => {
        const [tx, ty] = [x + dx, y + dy];
        return tx < 0 || ty < 0 || cell(tx) !== cell(x) || cell(ty) !== cell(y) ? 0 : p.data.readUInt32LE((ty * p.width + tx) * 4);
      };
      const [c, up, right, left, down] = [g(0, 0), g(0, -1), g(1, 0), g(-1, 0), g(0, 1)];
      const out = [
        left === up && left !== down && up !== right ? up : c,
        up === right && up !== left && right !== down ? right : c,
        down === left && down !== right && left !== up ? left : c,
        right === down && right !== up && down !== left ? down : c,
      ];
      out.forEach((v, i) => o.data.writeUInt32LE(v, ((y * 2 + (i >> 1)) * o.width + x * 2 + (i & 1)) * 4));
    }
  return o;
}

/**
 * A folha de perto (closeups): a folha da pelagem dobrada e, por cima, os desenhos redesenhados com o dobro do detalhe
 * em grandes/<pelagem>/ (já na posição do quadro). São as poses que aparecem ampliadas; o resto fica só dobrado.
 */
function closeup(coat: string, small: PNG): PNG {
  const o = double(small);
  const big = (n: string) => read(`grandes/${coat}/${n}.png`);
  const [sit, front, back, side, into, startle] = ['sentado', 'frente', 'costas', 'lado', 'passagem', 'estranhar'].map(big) as unknown as [PNG, PNG, PNG, PNG, PNG, PNG];
  const put = (p: PNG, row: number, col: number, dx = 0) => {
    for (let y = 0; y < BIG; y++)
      for (let x = 0; x < BIG; x++) {
        const at = ((row * BIG + y) * o.width + col * BIG + x) * 4;
        const sx = x - dx;
        if (sx < 0 || sx >= BIG) o.data.fill(0, at, at + 4);
        else p.data.copy(o.data, at, (y * BIG + sx) * 4, (y * BIG + sx) * 4 + 4);
      }
  };
  [sit, breathe(sit), breathe(sit), sit].forEach((p, c) => put(p, 0, c));
  put(front, 1, 0);
  put(back, 2, 0);
  // O começo da passagem é o de lado, um pouco à frente: a mesma distância da folha comum.
  const left = (row: number) => {
    for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) if (small.data[((row * S + y) * small.width + x) * 4 + 3]) return x;
    return 0;
  };
  const ahead = (left(15) - left(3)) * 2;
  const m64 = coat.startsWith('kitten_') ? BRISTLE.kitten : BRISTLE.adult;
  const fuzz = bristle(startle, { tail: m64.tail * 2, top: m64.top * 2, back: [m64.back[0] * 2, m64.back[1] * 2] });
  const rows: [number, PNG[], number][] = [[3, [side], 0], [9, [startle, fuzz], 0]];
  for (const [row, imgs] of rows) imgs.forEach((p, c) => (put(p, row, c), put(mirror(p), row + 1, c)));
  put(side, 15, 0, ahead);
  put(mirror(side), 16, 0, -ahead);
  put(into, 15, 2);
  put(mirror(into), 16, 2);
  return o;
}

// O ruivo é a âncora; cada pasta pelagens/<pelagem> vira a folha cat_<pelagem>.png.
const coats = fs.readdirSync(path.join(SRC, 'pelagens'));
const cats: Record<string, () => PNG[][]> = { ruivo, ...Object.fromEntries(coats.map((c) => [c, fromCoat(c)])) };
fs.mkdirSync(OUT, { recursive: true });
for (const [variant, build] of Object.entries(cats)) {
  const small = outline(sheet(build()), variant);
  const files: [string, PNG][] = [[`cat_${variant}.png`, small]];
  if (fs.existsSync(path.join(SRC, 'grandes', variant))) files.push([`cat_closeup_${variant}.png`, closeup(variant, small)]);
  for (const [name, png] of files) {
    fs.writeFileSync(path.join(OUT, name), PNG.sync.write(png));
    console.log(path.join(OUT, name));
  }
}
