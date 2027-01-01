// NPCs na arte nova (PixelLab, 64 px por tile): monta uma folha por NPC a partir dos quadros exportados em
// assets/_pixellab/personagens/<pasta>/Idle/animations e copia o retrato de 128 px.
// Folha: quadros 112x128 (a figura tem ~120 px de altura, ~1,9 tile), pés na base, centro da figura no meio.
// Linhas: caminhada baixo, esquerda, direita, cima (4 quadros) e, na linha 4, acenar; na 5, segurar (5 quadros).
// NPC só com caminhada (a Fernanda): só as 4 primeiras linhas. Cliente: caminhada e, nas linhas 4 a 7, sentado
// (2 quadros, sem o 1º, que às vezes ainda é a descida; baixo, esquerda, direita, cima), para a cadeira do jogo ficar
// por baixo (o cliente na mesa). O sentado para a direita é o da esquerda espelhado (de lado a IA virava 3/4).
// Construtor: quadros 144x128 (o martelo), linha 6 = martelando para a direita.
// Atendente do mercado: só de costas (fica atrás do caixa); linha 0 = à toa (vira a cabeça), linha 1 = passando as
// compras. As duas linhas com o mesmo recorte, para ela não pular ao trocar de animação.
// Cachorro (o Joca): quadros 64x64, 6 colunas; caminhada, latindo (frente e lado), sentado e dormindo.
// NPC refeito na proporção da protagonista (cliente 04): a folha vem pronta de npcs_proporcao/pronto, com _v2 no nome.
// Rodar: npm run npcs. Saída em public/assets/characters/npcs/v64/ (fora do git, como toda a arte).
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { selfOutline } from './art/self-outline';

const SRC = 'assets/_pixellab/personagens';
const OUT = 'public/assets/characters/npcs/v64';
type Kit = 'full' | 'fullBox' | 'walk' | 'walkWave' | 'customer' | 'customer2' | 'dog' | 'builder' | 'clerk';

/** Quadro (largura x altura) e colunas da folha de cada kit. */
const SIZE: Record<Kit, { w: number; h: number; columns: number }> = {
  full: { w: 112, h: 128, columns: 5 },
  fullBox: { w: 112, h: 128, columns: 5 },
  walk: { w: 112, h: 128, columns: 5 },
  walkWave: { w: 112, h: 128, columns: 5 },
  customer: { w: 112, h: 128, columns: 5 },
  customer2: { w: 112, h: 128, columns: 5 },
  dog: { w: 64, h: 64, columns: 6 },
  // O construtor: quadros mais largos para o martelo caber (o golpe vai longe para a direita).
  builder: { w: 144, h: 128, columns: 5 },
  clerk: { w: 112, h: 128, columns: 5 },
};

/** Pasta do PixelLab -> id do NPC (data/npcs.json) e o kit: completo (acenar, segurar), só caminhada ou cliente (sentado). */
const NPCS: Record<string, { id: string; kit: Kit; portrait: boolean; outline?: boolean }> = {
  // A Gabi refeita (polimento, fase 2, decisão 281): a partir da frente da cliente 04, roupa adulta; a pasta gabi/ é a antiga.
  gabi2: { id: 'npc.gabi', kit: 'fullBox', portrait: true },
  // A corretora refeita no padrão da cliente 04 (decisão 283): linha 5 = as chaves, linha 6 = a prancheta; corretora/ é a antiga.
  corretora2: { id: 'npc.realtor', kit: 'fullBox', portrait: true },
  // A Dona Neusa refeita no padrão da cliente 04 (decisão 284): linha 5 = a xícara, linha 6 = a bolsa; neusa/ é a antiga.
  neusa2: { id: 'npc.neusa', kit: 'fullBox', portrait: true },
  // A Jacque refeita no padrão da cliente 04 (decisão 282); a pasta jacque/ é a antiga (piercing corrigido à mão).
  jacque2: { id: 'npc.jacque', kit: 'full', portrait: true },
  entregadora: { id: 'npc.mail_carrier', kit: 'full', portrait: true },
  fernanda: { id: 'npc.fernanda', kit: 'walk', portrait: true },
  joca: { id: 'npc.joca', kit: 'dog', portrait: false },
  // NPCs novos (decisão 287), no padrão da cliente 04: ainda sem lugar no jogo, só a folha e o retrato.
  camila: { id: 'npc.camila', kit: 'walkWave', portrait: true },
  nubia: { id: 'npc.nubia', kit: 'walkWave', portrait: true },
  // O Tião veio com o contorno claro e acinzentado: `outline` escurece a borda de fora (decisão 286).
  construtor: { id: 'npc.builder', kit: 'builder', portrait: true, outline: true },
  atendente: { id: 'npc.market_clerk', kit: 'clerk', portrait: false },
  ...Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0')).map((n) => [`cliente${n}`, { id: `npc.customer_${n}`, kit: 'customer' as Kit, portrait: false }]),
  ),
  // Clientes refeitos no padrão (decisão 285): a pasta _v2 substitui a antiga (vem depois, então vale ela).
  ...Object.fromEntries(['02', '05', '07', '08'].map((n) => [`cliente${n}_v2`, { id: `npc.customer_${n}`, kit: 'customer2' as Kit, portrait: false }])),
};

/** Folhas já montadas e revisadas à mão (NPCs na proporção da protagonista, decisão 399): só copiar. */
const READY = 'assets/_pixellab/personagens/npcs_proporcao/pronto';

/** Linha da folha: animação, direção e opções (`mirror`: espelha; `skip`: pula os primeiros quadros). */
type Row = [string, string, { mirror?: boolean; skip?: number }?];

const WALK: Row[] = [
  ['walk', 'south'],
  ['walk', 'west'],
  ['walk', 'east'],
  ['walk', 'north'],
];

/** Linhas da folha de cada kit -> animação e direção do PixelLab. */
const ROWS: Record<Kit, Row[]> = {
  full: [...WALK, ['wave', 'south'], ['hold', 'south']],
  // Completo com duas poses de segurar: linha 5 = o café, linha 6 = a caixa (a Gabi refeita, polimento fase 2).
  fullBox: [...WALK, ['wave', 'south'], ['hold', 'south'], ['hold_box', 'south']],
  walk: WALK,
  // Só andar e acenar, sem nada na mão (Camila e Núbia).
  walkWave: [...WALK, ['wave', 'south']],
  customer: [...WALK, ['sit', 'south', { skip: 1 }], ['sit', 'west', { skip: 1 }], ['sit', 'west', { skip: 1, mirror: true }], ['sit', 'north', { skip: 1 }]],
  // Clientes refeitos (decisão 285): o sentar tem 8 quadros (o movimento de sentar, sem cadeira); usa os 2 últimos, já sentado.
  customer2: [...WALK, ['sit', 'south', { skip: 6 }], ['sit', 'west', { skip: 6 }], ['sit', 'west', { skip: 6, mirror: true }], ['sit', 'north', { skip: 6 }]],
  dog: [...WALK, ['bark', 'south'], ['bark', 'east'], ['sit', 'south'], ['sleep', 'south']],
  // Construtor: caminhada, acenar, segurar (2ª versão) e, na linha 6, martelando para a direita (com o martelo).
  builder: [...WALK, ['wave', 'south'], ['hold_v2', 'south'], ['hammer_v3', 'east']],
  clerk: [['idle', 'north'], ['scan', 'north']],
};

function frames(folder: string, anim: string, dir: string): PNG[] {
  const dirPath = path.join(SRC, folder, 'Idle', 'animations', `${folder}_${anim}`, dir);
  if (!fs.existsSync(dirPath)) throw new Error(`faltam os quadros: ${dirPath}`);
  return fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.png'))
    .sort()
    .map((f) => PNG.sync.read(fs.readFileSync(path.join(dirPath, f))));
}

/**
 * Onde recortar uma animação: o centro da figura (pela caixa de todos os quadros juntos, para não tremer de um
 * quadro para o outro) e a linha dos pés (o pixel mais baixo de todos os quadros).
 */
function anchor(list: PNG[]): { cx: number; feet: number } {
  let minX = Infinity;
  let maxX = -1;
  let maxY = -1;
  for (const p of list) {
    for (let y = 0; y < p.height; y++) {
      for (let x = 0; x < p.width; x++) {
        if (p.data[(y * p.width + x) * 4 + 3]! <= 40) continue;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  return { cx: Math.round((minX + maxX + 1) / 2), feet: maxY + 1 };
}

function blit(dst: PNG, src: PNG, dx: number, dy: number, a: { cx: number; feet: number }, W: number, H: number, mirror = false): void {
  const ox = a.cx - W / 2;
  const oy = a.feet - H;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = x + ox;
      const sy = y + oy;
      if (sx < 0 || sy < 0 || sx >= src.width || sy >= src.height) continue;
      const i = (sy * src.width + sx) * 4;
      if (src.data[i + 3]! <= 40) continue; // pixels quase transparentes da exportação: fora
      const o = ((dy + y) * dst.width + dx + (mirror ? W - 1 - x : x)) * 4;
      for (let k = 0; k < 4; k++) dst.data[o + k] = src.data[i + k]!;
    }
  }
}

/**
 * Contorno no padrão (decisão 286): a borda de fora do quadro (os pixels encostados no transparente de fora, achado por
 * enchente a partir da beira do quadro) vira marrom-escuro, um pouco mais claro onde a cor era clara. O desenho por
 * dentro não muda.
 */
function darkenOutline(sheet: PNG, x0: number, y0: number, w: number, h: number): void {
  const op = (x: number, y: number) => sheet.data[(y * sheet.width + x) * 4 + 3]! > 40;
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (x: number, y: number) => {
    const k = (y - y0) * w + (x - x0);
    if (!outside[k] && !op(x, y)) {
      outside[k] = 1;
      stack.push(x, y);
    }
  };
  for (let x = x0; x < x0 + w; x++) {
    seed(x, y0);
    seed(x, y0 + h - 1);
  }
  for (let y = y0; y < y0 + h; y++) {
    seed(x0, y);
    seed(x0 + w - 1, y);
  }
  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  while (stack.length) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    for (const [dx, dy] of STEPS) if (x + dx >= x0 && y + dy >= y0 && x + dx < x0 + w && y + dy < y0 + h) seed(x + dx, y + dy);
  }
  const isOut = (x: number, y: number) => x < x0 || y < y0 || x >= x0 + w || y >= y0 + h || outside[(y - y0) * w + (x - x0)] === 1;
  const edge: number[] = [];
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) if (op(x, y) && STEPS.some(([dx, dy]) => isOut(x + dx, y + dy))) edge.push((y * sheet.width + x) * 4);
  }
  for (const i of edge) {
    const t = (0.299 * sheet.data[i]! + 0.587 * sheet.data[i + 1]! + 0.114 * sheet.data[i + 2]!) / 255;
    // Do marrom quase preto dos clientes (#220201) a um marrom-avermelhado escuro (#4a1a14) onde a cor era clara.
    sheet.data[i] = Math.round(34 + t * 40);
    sheet.data[i + 1] = Math.round(2 + t * 24);
    sheet.data[i + 2] = Math.round(1 + t * 19);
    sheet.data[i + 3] = 255;
  }
}

/** Onde a cabeça acaba no quadro (46 px abaixo do alto da figura, medido no meio, para a mão acenando não contar). */
function headEnd(sheet: PNG, x0: number, y0: number, w: number, h: number): number {
  for (let y = 0; y < h; y++) for (let x = w / 2 - 12; x < w / 2 + 12; x++) if (sheet.data[((y0 + y) * sheet.width + x0 + x) * 4 + 3]! > 40) return y + 46;
  return h;
}

fs.mkdirSync(OUT, { recursive: true });
for (const [folder, { id, kit, portrait, outline }] of Object.entries(NPCS)) {
  if (!fs.existsSync(path.join(SRC, folder))) {
    console.log(`${id}: sem a pasta ${folder} (ainda não gerado), pulei`);
    continue;
  }
  const rows = ROWS[kit];
  const missing = rows.filter(([anim, dir]) => !fs.existsSync(path.join(SRC, folder, 'Idle', 'animations', `${folder}_${anim}`, dir)));
  if (missing.length > 0) {
    console.log(`${id}: faltam quadros (${missing.map(([a, d]) => `${a} ${d}`).join(', ')}), pulei`);
    continue;
  }
  const { w: W, h: H, columns: COLUMNS } = SIZE[kit];
  const sheet = new PNG({ width: W * COLUMNS, height: H * rows.length });
  const shared = kit === 'clerk' ? anchor(rows.flatMap(([anim, dir]) => frames(folder, anim, dir))) : undefined;
  rows.forEach(([anim, dir, opt], row) => {
    const list = frames(folder, anim, dir).slice(opt?.skip ?? 0);
    const a = shared ?? anchor(list);
    list.slice(0, COLUMNS).forEach((p, col) => blit(sheet, p, col * W, row * H, a, W, H, opt?.mirror));
  });
  if (outline) for (let r = 0; r < rows.length; r++) for (let c = 0; c < COLUMNS; c++) darkenOutline(sheet, c * W, r * H, W, H);
  // Contorno da cor de cada parte (decisão 325). O cabelo escuro conta como cor de dentro, senão a borda dele puxa a pele.
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < COLUMNS; c++) selfOutline(sheet, c * W, r * H, W, H, { minFill: 22, linesFrom: kit === 'dog' ? 0 : headEnd(sheet, c * W, r * H, W, H) });
  const name = id.replace('npc.', 'npc_');
  fs.writeFileSync(path.join(OUT, `${name}.png`), PNG.sync.write(sheet));
  if (portrait) fs.copyFileSync(path.join(SRC, folder, `${folder}_retrato_128.png`), path.join(OUT, `${name}_portrait.png`));
  console.log(`${id}: ${OUT}/${name}.png (${W}x${H} por quadro, ${COLUMNS}x${rows.length})${portrait ? ' + retrato' : ''}`);
}

for (const file of fs.existsSync(READY) ? fs.readdirSync(READY).filter((f) => f.endsWith('.png')) : []) {
  fs.copyFileSync(path.join(READY, file), path.join(OUT, file));
  console.log(`${file}: folha pronta copiada`);
}
