// npx tsx scripts/import-mannequin.ts (npm run mannequin): monta as folhas da protagonista (decisões 077, 083, 087 e
// 319) a partir da protagonista v2 do PixelLab (assets/_pixellab/personagens/protagonista_v2/feminina, fora do Git),
// em public/ (também fora do Git). O corpo masculino (decisão 339) vem de protagonista_v2/masculino/pronto, no mesmo formato
// (feito por masculino/14_jogo/monta.cjs). Um corpo só: npm run mannequin -- male. A pasta é o download do guarda-roupa do PixelLab (outfit zip): cada camada é um
// arquivo por animação, direção e quadro (bare = corpo careca; items/<peça> = roupa e cabelo), já recortadas.
//   (o rosto tem cores próprias na máscara: bochecha 6 e boca 7; olhos e sobrancelha não mudam com a pele)
//   roupa  = corpo + a peça de roupa por cima (a figura inteira vestida) + máscara da pele (corpo que a roupa não cobre);
//   cabelo, sobrancelha e olhos = camadas sozinhas, já prontas em cada cor (decisão 333): o jogo só carrega, não pinta.
//   ART_ROOT=<pasta do projeto que tem assets/_pixellab> quando a arte não está na pasta atual (worktree).
// Folhas no formato da jogadora: linhas de sheet.rows (baixo, esquerda, direita, cima e as 4 diagonais; a animação sem a
// diagonal repete o lado nela); uma coluna por quadro (mannequin.frames diz
// quantos quadros cada animação tem; as colunas que sobram ficam vazias). Os quadros do PixelLab (188 ou 192 px) são
// centralizados em 192 e recortados numa caixa fixa (frameWidth x frameHeight) com os pés na base.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { layerRamps, mannequinFor, type CharacterData } from '../src/core/appearance';
import { lightRanges, recolor, REGION } from '../src/core/recolor';
import { innerLight, liftOutline } from './art/hair-outline';
import { swayHair } from './art/hair-sway';
import { indexPixels, writeIndexed } from './art/indexed-png';

/** Tamanho em que todo quadro é centralizado antes do recorte. */
const CANVAS = 192;
/** Linha (no quadro de 192) logo abaixo do pé mais baixo de todas as animações. */
const FEET_Y = 160;
/** Linhas da folha (data/character.json sheet.rows) -> direção do PixelLab. */
const PIXELLAB = {
  down: 'south', left: 'west', right: 'east', up: 'north',
  'down-left': 'south-west', 'down-right': 'south-east', 'up-left': 'north-west', 'up-right': 'north-east',
} as const;
type Dir = (typeof PIXELLAB)[keyof typeof PIXELLAB];
/** Diagonal sem desenho na animação (ação, sentada): usa o lado. */
const SIDE: Partial<Record<Dir, Dir>> = { 'south-west': 'west', 'north-west': 'west', 'south-east': 'east', 'north-east': 'east' };
/** Lado ou frente sem desenho na animação feita só nas diagonais (varrer): a diagonal mais próxima. */
const DIAG: Partial<Record<Dir, Dir>> = { south: 'south-east', west: 'south-west', east: 'south-east', north: 'north-east' };

/** De onde vem cada corpo (data/character.json bodies): a pasta e as peças completas (ID do criador -> pasta da camada). */
interface Source { dir: string; outfits: Record<string, string>; hair: Record<string, string>; held: Record<string, string> }
const FEMALE_OUTFITS: Record<string, string> = {
  hoodie: 'items/top-look-moletom-4589cc24',
  rock: 'items/top-look-rock-0620fe61',
  caramel_coat: 'items/top-look-casaco-caramelo-987737e9',
  winter_scarf: 'items/top-look-inverno-3a5b36fa',
  cream_blazer: 'items/top-look-blazer-7c5b4e1b',
  green_jacket: 'items/top-look-jaqueta-verde-4b939e34',
  white_dress: 'items/top-look-vestido-branco-salto-30270c0b',
  khaki_pants: 'items/top-look-calca-caqui-2597a83e',
  khaki_skirt: 'items/top-look-saia-caqui-901d9913',
};
const FEMALE_HAIR: Record<string, string> = {
  braids: 'items/hair-hair-box-braids-7b16819e',
  high_ponytail: 'items/hair-high-ponytail-e606b76b',
  bob_side: 'items/hair-bob-side-part-e9e65e21',
  straight_medium: 'items/hair-straight-medium-e2c39c04',
  long_side_part: 'items/hair-long-side-part-f1c45c89',
  long_bangs: 'items/hair-long-bangs-37248a36',
  long_wavy: 'items/hair-long-wavy-cbf0e128',
  curly_ponytail: 'items/hair-curly-ponytail-73017881',
  curly_medium: 'items/hair-curly-medium-9720a365',
};
const SOURCES: Record<string, Source> = {
  // held: objeto na mão em camada própria (mannequin.held), animação -> pasta da camada.
  female: { dir: 'feminina', outfits: FEMALE_OUTFITS, hair: FEMALE_HAIR, held: { sweep: 'items/held-vassoura-curta' } },
  male: {
    dir: 'masculino/pronto',
    outfits: { blue_hoodie: 'items/moletom_azul', orange_hoodie: 'items/moletom_laranja', varsity_jacket: 'items/jaqueta_college', brown_jacket: 'items/jaqueta_marrom' },
    hair: {
      spiky_quiff: 'items/topete_espetado', side_swept: 'items/penteado_lado', cornrows: 'items/trancas', curly_fade: 'items/crespo_degrade',
      black_power: 'items/black_power', choppy_bangs: 'items/repicado_franja', curly_bangs: 'items/cacheado_franja',
    },
    held: { sweep: 'items/vassoura' },
  },
};

/**
 * Animação do jogo -> animação do PixelLab (o nome antes do "-<id>" da pasta) e quais quadros usar.
 * Colo (carry) usa a da bandeja (decisão do plano da v2). Sentada: um quadro parado, já sentada. Ação (work): só os
 * quadros já inclinados, em vaivém; o primeiro e o último são em pé e faziam o corpo inteiro subir e descer (decisão 326).
 */
const ANIM: Record<string, { name: string; pick?: number[]; hairFrom?: Partial<Record<Dir, Dir>> }> = {
  walk: { name: 'walk' },
  idle: { name: 'idle' },
  tray: { name: 'tray' },
  carry: { name: 'tray' },
  work: { name: 'work', pick: [2, 3, 4, 5, 4, 3] },
  sweep: { name: 'sweep' },
  sit: { name: 'sit', pick: [5] },
};

/** Animações em que ela anda: as pontas do cabelo balançam (decisão 404, scripts/art/hair-sway.ts). */
const SWAYS = new Set(['walk', 'tray', 'carry']);
/** Cabelo que é um volume só: não balança. */
const STIFF = new Set(['black_power']);

const data = JSON.parse(readFileSync('data/character.json', 'utf8')) as CharacterData;
const only1 = process.argv[2];
if (only1 && !data.bodies.some((b) => b.id === only1)) throw new Error(`corpo "${only1}" não existe em data/character.json (bodies)`);
for (const { id } of data.bodies) if (!only1 || only1 === id) build(id);

/** Monta todas as folhas de um corpo. */
function build(bodyId: string): void {
  const source = SOURCES[bodyId];
  if (!source) throw new Error(`corpo "${bodyId}" sem origem no script (SOURCES)`);
  const { outfits: OUTFITS, hair: HAIR, held: HELD } = source;
  const SRC = `${process.env.ART_ROOT ?? '.'}/assets/_pixellab/personagens/protagonista_v2/${source.dir}`;
  const m = mannequinFor(data.mannequin, bodyId);
  const OUT = `public/${m.basePath}`;
  mkdirSync(OUT, { recursive: true });
  if (!existsSync(SRC)) throw new Error(`arte não encontrada em ${SRC} (ART_ROOT?)`);
  // Pastas só deste script: refeitas do zero (nada de cor ou cabelo que saiu dos dados).
  for (const d of ['hair', 'eyes', 'brows']) rmSync(`${OUT}/${d}`, { recursive: true, force: true });
  const W = m.frameWidth;
  const H = m.frameHeight;
  const X0 = (CANVAS - W) / 2;
  const Y0 = FEET_Y - H;
  const COLS = data.sheet.columns;
  const ROWS: Dir[] = data.sheet.rows.map((r) => {
    const d = PIXELLAB[r as keyof typeof PIXELLAB];
    if (!d) throw new Error(`sheet.rows: linha "${r}" sem direção do PixelLab no script (PIXELLAB)`);
    return d;
  });

  /** Pasta da animação `name` numa camada (o PixelLab acrescenta "-<id>" ao nome). */
  function animDir(layer: string, name: string): string | null {
    const root = `${SRC}/${layer}/animations`;
    if (!existsSync(root)) return null;
    const hit = readdirSync(root).find((d) => d === name || d.startsWith(`${name}-`));
    return hit ? `${root}/${hit}` : null;
  }

  /**
   * Lados espelhados (decisão 320): nas animações simétricas só os lados direitos (leste, nordeste, sudeste) são desenhados e limpos; o oeste
   * (e o noroeste e o sudoeste) é o espelho deles. A marca é de cada animação, em <SRC>/espelho.json (o editor de pixels liga e
   * desliga): { padrao, excecoes: { <animação>: bool } }. Sem o arquivo, nada é espelhado.
   */
  const MIRROR: Partial<Record<Dir, Dir>> = { west: 'east', 'south-west': 'south-east', 'north-west': 'north-east' };
  const ESPELHO: { padrao: boolean; excecoes?: Record<string, boolean> } = existsSync(`${SRC}/espelho.json`)
    ? JSON.parse(readFileSync(`${SRC}/espelho.json`, 'utf8'))
    : { padrao: false };
  const symmetric = (name: string) => ESPELHO.excecoes?.[name] ?? ESPELHO.padrao;
  const mirrorOf = (name: string, dir: Dir) => (symmetric(name) ? MIRROR[dir] : undefined);

  /** Espelha um quadro na horizontal. */
  function flipped(p: PNG): PNG {
    const out = new PNG({ width: p.width, height: p.height });
    for (let y = 0; y < p.height; y++)
      for (let x = 0; x < p.width; x++) p.data.copy(out.data, (y * p.width + (p.width - 1 - x)) * 4, (y * p.width + x) * 4, (y * p.width + x) * 4 + 4);
    return out;
  }

  /** Um quadro centralizado em CANVAS x CANVAS (null se a camada não tem esse quadro). Lados de MIRROR vêm espelhados. */
  function readFrame(layer: string, name: string, dir: Dir, f: number): PNG | null {
    const src = mirrorOf(name, dir);
    if (src) {
      const p = readFrame(layer, name, src, f);
      return p && flipped(p);
    }
    const ad = animDir(layer, name);
    const file = ad && `${ad}/${dir}/frame_${String(f).padStart(3, '0')}.png`;
    if (!file || !existsSync(file)) return null;
    const p = PNG.sync.read(readFileSync(file));
    if (p.width === CANVAS && p.height === CANVAS) return p;
    const out = new PNG({ width: CANVAS, height: CANVAS });
    const ox = (CANVAS - p.width) / 2, oy = (CANVAS - p.height) / 2;
    PNG.bitblt(p, out, Math.max(0, -ox), Math.max(0, -oy), Math.min(CANVAS, p.width), Math.min(CANVAS, p.height), Math.max(0, ox), Math.max(0, oy));
    return out;
  }

  /** Quantos quadros a animação tem nessa direção (no corpo). */
  function frameCount(name: string, dir: Dir): number {
    dir = mirrorOf(name, dir) ?? dir;
    const ad = animDir('bare', name);
    return ad && existsSync(`${ad}/${dir}`) ? readdirSync(`${ad}/${dir}`).filter((f) => /^frame_\d+\.png$/.test(f)).length : 0;
  }

  const on = (p: PNG, i: number) => p.data[i * 4 + 3]! >= 128;

  /** `top` por cima de `base` (pixels opacos). */
  function over(base: PNG, top: PNG | null): PNG {
    const out = new PNG({ width: CANVAS, height: CANVAS });
    base.data.copy(out.data);
    if (top) for (let i = 0; i < CANVAS * CANVAS; i++) if (on(top, i)) top.data.copy(out.data, i * 4, i * 4, i * 4 + 4);
    return out;
  }

  const hsl = (p: PNG, i: number) => {
    const r = p.data[i * 4]! / 255, g = p.data[i * 4 + 1]! / 255, b = p.data[i * 4 + 2]! / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l] as const;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    return [h < 0 ? h + 360 : h, d / (1 - Math.abs(2 * l - 1)), l] as const;
  };

  /** Cores que só o rosto usa (decisão 326), e a região da máscara de cada uma (0 = nunca muda de cor). */
  const FACE: Record<string, number> = {
    f3917c: REGION.cheek, f07f78: REGION.cheek,
    d7755b: REGION.lips, e6715b: REGION.lips, c3503f: REGION.lips, f3966f: REGION.lips, f58d62: REGION.lips,
    '5a1a14': 0, // sobrancelha: camada própria, na cor do cabelo
    f6ebe6: 0, // branco do olho
    d8cdc8: 0, c2b2ac: 0, a39490: 0, // sombra do branco
    '4a2412': 0, '6e3a1c': 0, '96582c': 0, b87a44: 0, // íris castanha (decisão 332): tons só dela, base para a escolha de cor do olho
  };
  const BROW = '5a1a14';
  /** Cílios, e a borda da pá no varrer. */
  const LASH = ['1f0a08', '220a09', '1b0706'];
  const PAN = '781c18';
  /** Risco da orelha, colado no canto do olho. */
  const EAR = ['411512', '45221f'];
  const hex = (p: PNG, i: number) => p.data.subarray(i * 4, i * 4 + 3).toString('hex');

  /**
   * O contorno da pele (região 9, decisão 405): a borda do corpo e os riscos escuros que dão forma (dedos, entre as pernas). Ficam de fora os
   * olhos, e no varrer a vassoura e a pá que o corpo traz desenhadas. Risco solto de 1 ou 2 pixels que já seguia o tom da pele continua pele.
   */
  function skinOutline(body: PNG, cloth: PNG | null, sweeping: boolean): Uint8Array {
    const out = new Uint8Array(CANVAS * CANVAS);
    /** Até o pescoço não há vassoura: ali o cinza da borda é sempre contorno. */
    const neck = headAnchor(body)[1] + 36;
    const near = (i: number, r: number, test: (j: number) => boolean) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if ((dx || dy) && test(i + dy * CANVAS + dx)) return true;
      return false;
    };
    for (let i = 0; i < CANVAS * CANVAS; i++) {
      if (!on(body, i)) continue;
      const c = hex(body, i);
      if (FACE[c] !== undefined || LASH.includes(c) || (sweeping && c === PAN)) continue;
      const [h, s, l] = hsl(body, i);
      const edge = [i - 1, i + 1, i - CANVAS, i + CANVAS].some((j) => !on(body, j));
      // A mão na frente da roupa: a borda dela é um tom mais claro que o contorno de fora.
      const overCloth = !!cloth && [i - 1, i + 1, i - CANVAS, i + CANVAS].some((j) => on(cloth, j));
      const gray = s < 0.2;
      // Na borda, qualquer tom de pele: pixel claro ali é buraco no contorno. Ao varrer, só os avermelhados (a vassoura é marrom).
      const reddish = h <= (edge && !sweeping ? 50 : 20) || h >= 340;
      if (gray ? !edge || (sweeping && i >= neck * CANVAS) || l > 0.45 : !reddish || (!edge && l > (overCloth ? 0.405 : 0.36))) continue;
      if (!edge && !EAR.includes(c) && near(i, 2, (j) => on(body, j) && FACE[hex(body, j)] === 0)) continue;
      out[i] = 1;
    }
    const seen = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) {
      if (!out[i] || seen[i]) continue;
      const group = [i];
      seen[i] = 1;
      for (const g of group) near(g, 1, (j) => { if (out[j] && !seen[j]) { seen[j] = 1; group.push(j); } return false; });
      if (group.length < 3) for (const g of group) if (hsl(body, g)[2] >= 0.25 && [g - 1, g + 1, g - CANVAS, g + CANVAS].every((j) => on(body, j))) out[g] = 0;
    }
    return out;
  }

  /**
   * Máscara da pele (canal vermelho 1 = pele, 6 = bochecha, 7 = boca, 9 = contorno): o corpo que a roupa não cobre, sem os olhos e as
   * sobrancelhas (cores fora do tom de pele). As camadas separadas dizem o que é corpo: não precisa adivinhar pela cor.
   */
  function skinMask(body: PNG, cloth: PNG | null, sweeping = false): PNG {
    const line = skinOutline(body, cloth, sweeping);
    const out = new PNG({ width: CANVAS, height: CANVAS });
    for (let i = 0; i < CANVAS * CANVAS; i++) {
      if (!on(body, i) || (cloth && on(cloth, i))) continue;
      const face = FACE[hex(body, i)];
      if (face === 0) continue;
      if (line[i]) {
        out.data[i * 4] = REGION.outline;
        out.data[i * 4 + 3] = 255;
        continue;
      }
      const [h, s, l] = hsl(body, i);
      if (!face && (l < 0.25 || s < 0.15 || !(h <= 50 || h >= 340))) continue;
      out.data[i * 4] = face ?? REGION.skin;
      out.data[i * 4 + 3] = 255;
    }
    return out;
  }

  /** Topo e meio da cabeça (as linhas de cima do corpo), para encaixar o cabelo da parada onde não há cabelo. */
  function headAnchor(body: PNG): [number, number] {
    let top = -1;
    for (let y = 0; y < CANVAS && top < 0; y++) for (let x = 0; x < CANVAS; x++) if (on(body, y * CANVAS + x)) { top = y; break; }
    let x0 = CANVAS, x1 = -1;
    for (let y = top; y < top + 12; y++) for (let x = 0; x < CANVAS; x++) if (on(body, y * CANVAS + x)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    return [Math.round((x0 + x1) / 2), top];
  }

  function shifted(p: PNG, dx: number, dy: number): PNG {
    const out = new PNG({ width: CANVAS, height: CANVAS });
    PNG.bitblt(p, out, Math.max(0, -dx), Math.max(0, -dy), CANVAS - Math.abs(dx), CANVAS - Math.abs(dy), Math.max(0, dx), Math.max(0, dy));
    return out;
  }

  /**
   * Cabelo de um quadro. Quando a camada do cabelo não tem esse quadro (a sentada tem buracos), usa o cabelo da parada,
   * da direção (ou a de ANIM.hairFrom), encaixado pelo topo da cabeça.
   */
  function hairFrame(layer: string, name: string, dir: Dir, f: number, body: PNG, hairFrom?: Partial<Record<Dir, Dir>>): PNG | null {
    const own = readFrame(layer, name, dir, f);
    if (own) return own;
    const from: Dir = hairFrom?.[dir] ?? dir;
    const idleBody = readFrame('bare', 'idle', from, 0);
    const idleHair = readFrame(layer, 'idle', from, 0);
    if (!idleBody || !idleHair) return null;
    const [ax, ay] = headAnchor(idleBody);
    const [bx, by] = headAnchor(body);
    return shifted(idleHair, bx - ax, by - ay);
  }

  const blank = () => new PNG({ width: W * COLS, height: H * ROWS.length });
  const put = (src: PNG, sheet: PNG, col: number, row: number) => PNG.bitblt(src, sheet, X0, Y0, W, H, col * W, row * H);

  let files = 0;

  /** Uma imagem em todas as cores de um jogo de cores: `paint` troca a paleta (os pixels são os mesmos em todas). */
  function writeColors(img: PNG, ids: string[], path: (color: string) => string, paint: (palette: Uint8ClampedArray, color: string) => void): void {
    const ix = indexPixels(img);
    for (const color of ids) {
      const palette = new Uint8ClampedArray(ix.palette);
      paint(palette, color);
      const file = `${OUT}/${path(color)}`;
      mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true });
      writeFileSync(file, writeIndexed(ix, palette));
      files++;
    }
  }
  const HAIR_COLORS = Object.keys(m.ramps.hair);
  const EYE_COLORS = Object.keys(m.eyes);
  const rampsOf = (hairColor: string) => layerRamps(m, { ...data.default, hairColor });
  const pixels = (p: PNG) => new Uint8ClampedArray(p.data.buffer, p.data.byteOffset, p.data.length);
  /** Faixa de luz de cada cabelo, da imagem de frente: a mesma cor em todas as folhas dele. */
  const hairLight = new Map(Object.entries(HAIR).map(([id, layer]) => [id, lightRanges(pixels(readFrame(layer, 'idle', 'south', 0)!), null)]));
  const painted = (id: string, color: string, img: PNG): PNG => {
    const out = new PNG({ width: img.width, height: img.height });
    img.data.copy(out.data);
    recolor(pixels(out), null, rampsOf(color), hairLight.get(id));
    return out;
  };
  const writeHair = (id: string, anim: string, img: PNG) => {
    writeColors(img, HAIR_COLORS.filter((c) => !m.hairOutline[c]), (c) => `hair/${id}/${c}/${anim}.png`, (pal, c) => recolor(pal, null, rampsOf(c), hairLight.get(id)));
    // Cores com o contorno numa luz só (decisão 405).
    for (const [c, keep] of Object.entries(m.hairOutline)) {
      const floor = keep * innerLight(painted(id, c, readFrame(HAIR[id]!, 'idle', 'south', 0)!));
      writeColors(liftOutline(painted(id, c, img), floor), [c], () => `hair/${id}/${c}/${anim}.png`, () => {});
    }
  };

  /** Só os pixels do corpo com estas cores (íris, sobrancelha). */
  function only(body: PNG, colors: readonly string[]): PNG {
    const out = new PNG({ width: CANVAS, height: CANVAS });
    for (let i = 0; i < CANVAS * CANVAS; i++) if (on(body, i) && colors.includes(hex(body, i))) body.data.copy(out.data, i * 4, i * 4, i * 4 + 4);
    return out;
  }
  /** Olhos e sobrancelhas de uma folha do corpo, em cada cor. */
  function writeFace(anim: string, irises: PNG, brows: PNG): void {
    writeColors(irises, EYE_COLORS, (c) => `eyes/${c}/${anim}.png`, (pal, c) => {
      for (let i = 0; i < pal.length; i += 4) {
        const k = m.iris.indexOf(Buffer.from(pal.slice(i, i + 3)).toString('hex'));
        if (pal[i + 3] && k >= 0) pal.set(Buffer.from(m.eyes[c]![k]!, 'hex'), i);
      }
    });
    writeColors(brows, HAIR_COLORS, (c) => `brows/${c}/${anim}.png`, (pal, c) => recolor(pal, null, rampsOf(c), undefined, REGION.brow));
  }
  for (const anim of m.anims) {
    const a = ANIM[anim];
    if (!a) throw new Error(`animação "${anim}" em data/character.json sem origem no script (ANIM)`);
    const want = m.frames[anim];
    if (!want || want > COLS) throw new Error(`mannequin.frames.${anim} precisa estar entre 1 e sheet.columns (${COLS})`);
    // Os quadros de cada direção: os escolhidos, ou os primeiros `want` (a direção com menos quadros repete o último).
    // A direção desenhada de cada linha: a própria ou, na diagonal que a animação não tem, o lado (e, no lado que a
    // animação feita só nas diagonais não tem, a diagonal).
    const drawn = (dir: Dir): Dir => {
      if (frameCount(a.name, dir)) return dir;
      const alt = SIDE[dir] ?? DIAG[dir];
      return alt && frameCount(a.name, alt) ? alt : dir;
    };
    const picks = (dir: Dir) => {
      const n = frameCount(a.name, dir);
      if (!n) throw new Error(`${a.name}: sem a direção ${dir} no corpo (${SRC}/bare)`);
      return Array.from({ length: want }, (_, i) => Math.min(a.pick?.[i] ?? i, n - 1));
    };
    for (const [id, layer] of Object.entries(OUTFITS)) {
      const sheet = blank(), mask = blank();
      ROWS.map(drawn).forEach((dir, row) =>
        picks(dir).forEach((f, col) => {
          const body = readFrame('bare', a.name, dir, f)!;
          const cloth = readFrame(layer, a.name, dir, f);
          if (!cloth) console.warn(`  aviso: ${id} sem ${a.name}/${dir}/${f} (fica o corpo sem roupa)`);
          put(over(body, cloth), sheet, col, row);
          put(skinMask(body, cloth, anim === 'sweep'), mask, col, row);
        }),
      );
      writeFileSync(`${OUT}/outfit_${id}_${anim}.png`, PNG.sync.write(sheet));
      writeFileSync(`${OUT}/outfit_${id}_${anim}_mask.png`, PNG.sync.write(mask));
      files += 2;
    }
    const irises = blank(), brows = blank();
    ROWS.map(drawn).forEach((dir, row) =>
      picks(dir).forEach((f, col) => {
        const body = readFrame('bare', a.name, dir, f)!;
        put(only(body, m.iris), irises, col, row);
        put(only(body, [BROW]), brows, col, row);
      }),
    );
    writeFace(anim, irises, brows);
    for (const [id, layer] of Object.entries(HAIR)) {
      const sheet = blank();
      ROWS.map(drawn).forEach((dir, row) =>
        picks(dir).forEach((f, col) => {
          const hair = hairFrame(layer, a.name, dir, f, readFrame('bare', a.name, dir, f)!, a.hairFrom);
          if (!hair) return;
          if (!SWAYS.has(anim) || STIFF.has(id)) return put(hair, sheet, col, row);
          const box = new PNG({ width: W, height: H });
          PNG.bitblt(hair, box, X0, Y0, W, H, 0, 0);
          PNG.bitblt(swayHair(box, dir, col, want), sheet, 0, 0, W, H, col * W, row * H);
        }),
      );
      writeHair(id, anim, sheet);
    }
    if (m.held?.includes(anim)) {
      const layer = HELD[anim];
      if (!layer) throw new Error(`mannequin.held: "${anim}" sem pasta no script (HELD)`);
      const sheet = blank();
      ROWS.map(drawn).forEach((dir, row) =>
        picks(dir).forEach((f, col) => {
          const held = readFrame(layer, a.name, dir, f);
          if (held) put(held, sheet, col, row);
        }),
      );
      writeFileSync(`${OUT}/held_${anim}.png`, PNG.sync.write(sheet));
      files++;
    }
  }

  // Prévia de frente (o criador): parada, de frente, primeiro quadro.
  const frontBox = () => new PNG({ width: W, height: H });
  for (const [id, layer] of Object.entries(OUTFITS)) {
    const body = readFrame('bare', 'idle', 'south', 0)!;
    const cloth = readFrame(layer, 'idle', 'south', 0);
    const img = frontBox(), mk = frontBox();
    PNG.bitblt(over(body, cloth), img, X0, Y0, W, H, 0, 0);
    PNG.bitblt(skinMask(body, cloth), mk, X0, Y0, W, H, 0, 0);
    writeFileSync(`${OUT}/outfit_${id}_front.png`, PNG.sync.write(img));
    writeFileSync(`${OUT}/outfit_${id}_front_mask.png`, PNG.sync.write(mk));
    files += 2;
  }
  for (const [id, layer] of Object.entries(HAIR)) {
    const img = frontBox();
    PNG.bitblt(readFrame(layer, 'idle', 'south', 0)!, img, X0, Y0, W, H, 0, 0);
    writeHair(id, 'front', img);
  }
  {
    const body = readFrame('bare', 'idle', 'south', 0)!;
    const irises = frontBox(), brows = frontBox();
    PNG.bitblt(only(body, m.iris), irises, X0, Y0, W, H, 0, 0);
    PNG.bitblt(only(body, [BROW]), brows, X0, Y0, W, H, 0, 0);
    writeFace('front', irises, brows);
  }

  for (const id of Object.keys(m.outfits)) if (!OUTFITS[id]) throw new Error(`roupa "${id}" em data/character.json sem pasta no script (OUTFITS)`);
  for (const id of Object.keys(m.hair)) if (!HAIR[id]) throw new Error(`cabelo "${id}" em data/character.json sem pasta no script (HAIR)`);
  console.log(`✓ ${bodyId}: ${files} arquivos em ${OUT} (roupas: ${Object.keys(OUTFITS).join(', ')}; cabelos: ${Object.keys(HAIR).join(', ')})`);
}
