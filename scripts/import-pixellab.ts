// npx tsx scripts/import-pixellab.ts (npm run pixellab): junta numa folha de 64 px (resolução 2, decisão 052)
// as peças geradas no PixelLab e aprovadas, e escreve o JSON de peças.
// Os PNGs baixados ficam em assets/_pixellab/<pasta>/ e a folha vai para public/assets (os dois fora do Git).
// Cada peça encosta a base no fim das suas células: `dy` desce o desenho quando sobra margem embaixo.
// Folhas com `auto` arrumam as peças sozinhas (da esquerda para a direita, `columns` tiles por linha).
// `recolor` troca uma faixa de matiz por outra (cores alternativas por código, decisão 065);
// `mirror` espelha; `over` desenha outra imagem por cima (ex.: registradora sobre o balcão);
// `rows` remonta a peça com linhas escolhidas da origem; `wear` faz a versão velha (piso e parede antes da reforma).
// Só algumas folhas: npm run pixellab -- <trecho do JSON de peças> (ex.: praca). Útil porque public/assets é
// compartilhado entre os worktrees: gerar tudo regrava as folhas que outra conversa está mexendo.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { BUBBLE_BROWN, flatOutline, selfOutline } from './art/self-outline';
import { pillBowl } from './art/pill-bowl';
import * as walls from './art/cafe-walls';
import * as surfaces from './art/cafe-surfaces';
import { signCells, signSize } from '../src/core/signs';
import { alleyFront, alleySnow, facade, facadeSnow, parkFront, parkSnow } from './art/facades';

const TS = 64;
const SRC = 'assets/_pixellab';

interface Recolor {
  /** Faixa de matiz de origem, em graus (pode dar a volta: [330, 20]). */
  from: [number, number];
  /** Matiz novo, em graus. */
  hue: number;
  /** Multiplica a saturação (padrão 1). */
  sat?: number;
  /** Soma à luminosidade, de -1 a 1 (padrão 0). */
  light?: number;
  /** Só os pixels com a luz até este valor (0 a 1): o marrom do xadrez sem pegar o creme do mesmo matiz. */
  maxLight?: number;
  /** Matiz e saturação fixos (o marrom vira sálvia mesmo com o creme perto; sat 0 = cinza). */
  setSat?: number;
}

interface Piece {
  /** Arquivo em assets/_pixellab (ou vazio quando a peça é desenhada por `build`). */
  file: string;
  /** Desenha a peça por código (teias grandes, raio de sol, poeira montada com pedaços). */
  build?: (variant: number) => PNG;
  w: number;
  h: number;
  col?: number;
  row?: number;
  dy?: number;
  mirror?: boolean;
  /** Uma troca ou várias (cada pixel usa a primeira faixa em que cai, olhando a cor original). */
  recolor?: Recolor | Recolor[];
  /** Acabamento depois da troca de cor (clarear o lambri, o piso em tons pastel). */
  after?: (png: PNG) => PNG;
  /** Outros nomes com a mesma imagem (ex.: as versões por estação, quando a arte é a mesma o ano todo). */
  aliases?: string[];
  over?: { file: string; dx: number; dy: number };
  /** Monta a peça com estas linhas da origem, na ordem (ex.: esticar o lambri repetindo as tábuas). */
  rows?: number[];
  /** Versão velha (antes da reforma): mais escura, desbotada e com pintinhas de sujeira. */
  wear?: boolean;
  /** Quantas variações seguidas na linha (com wear: cada uma com outra semente de sujeira). */
  variants?: number;
  /** Linhas de arte acima da peça, sem ocupar a célula (a imagem tem h + rise tiles de altura). */
  rise?: number;
}

interface Sheet {
  image: string;
  pieces: string;
  columns: number;
  rows?: number;
  auto?: boolean;
  layout: Record<string, Piece>;
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const PINK: [number, number] = [330, 25];
const GREEN: [number, number] = [70, 170];

const SHEETS: Sheet[] = [
  {
    image: 'public/assets/objects/pixellab/tile_pixellab_lote01.png',
    pieces: 'data/tilesets/pixellab_lote01.json',
    columns: 4,
    rows: 2,
    layout: {
      door_closed: { file: 'lote01/door64x128.png', col: 0, row: 0, w: 1, h: 2, dy: 3 },
      door_open: { file: 'lote01/door64x128_aberta.png', col: 1, row: 0, w: 1, h: 2, dy: 3 },
      cookie_jar_a_full: { file: 'lote01/obj_7.png', col: 2, row: 0, w: 1, h: 1 },
      cookie_jar_a_empty: { file: 'lote01/obj_7_vazio.png', col: 2, row: 1, w: 1, h: 1 },
      cookie_jar_b_full: { file: 'lote01/obj_9.png', col: 3, row: 0, w: 1, h: 1 },
      cookie_jar_b_empty: { file: 'lote01/obj_9_vazio.png', col: 3, row: 1, w: 1, h: 1 },
    },
  },
  {
    // Arte nova do café: os nomes são os tiles que já existem (tilesets.json: replaces).
    image: 'public/assets/objects/pixellab/tile_pixellab_cafe.png',
    pieces: 'data/tilesets/pixellab_cafe.json',
    columns: 12,
    auto: true,
    layout: {
      cat_tree: { file: '01_cafe_1/arvore_gato_vazia.png', w: 2, h: 3 },
      floor_rug: { file: '01_cafe_1/tapete_a_vazio.png', w: 3, h: 2 },
      cat_condo: { file: '01_cafe_1/torre_gato_vazia.png', w: 2, h: 2 },
      // Cortina de linho (neutra, decisão 245): o rosa vira creme quente.
      window: { file: '02_cafe_2/janela_fechada_128.png', w: 2, h: 2, recolor: { from: PINK, hue: 38, sat: 0.45, light: 0.04 } },
      bookshelf: { file: '02_cafe_2/estante_64x128.png', w: 1, h: 2 },
      plant_tall: { file: '02_cafe_2/planta_alta_a.png', w: 1, h: 2 },
      door: { file: 'lote01/door64x128.png', w: 1, h: 2, dy: 3 },
      sofa: { file: '03_cafe_3/sofa_128x64.png', w: 2, h: 1, recolor: { from: PINK, hue: 150, sat: 0.7 } },
      display_case: { file: '03_cafe_3/vitrine_cheia_128x64.png', w: 2, h: 1 },
      menu_board: { file: '03_cafe_3/lousa_a.png', w: 2, h: 1 },
      table_round: { file: 'piloto01/obj_7.png', w: 1, h: 1 },
      chair_front: { file: '02_cafe_2/cadeira_frente.png', w: 1, h: 1 },
      chair_left: { file: '02_cafe_2/cadeira_esq.png', w: 1, h: 1 },
      chair_right: { file: '02_cafe_2/cadeira_dir.png', w: 1, h: 1 },
      chair_back: { file: '02_cafe_2/cadeira_costas.png', w: 1, h: 1 },
      plant_pot: { file: 'piloto01/obj_13.png', w: 1, h: 1 },
      plant_hanging: { file: '05_06_cafe/obj_1.png', w: 1, h: 1 },
      cat_bed: { file: 'piloto01/obj_9.png', w: 1, h: 1 },
      food_bowl: { file: 'lote01/obj_0.png', w: 1, h: 1 },
      water_bowl: { file: 'lote01/obj_3.png', w: 1, h: 1 },
      cushion_pink: { file: 'piloto01/obj_8.png', w: 1, h: 1 },
      cushion_mint: { file: 'piloto01/obj_8.png', w: 1, h: 1, recolor: { from: PINK, hue: 150, sat: 0.7 } },
      cushion_sky: { file: 'piloto01/obj_8.png', w: 1, h: 1, recolor: { from: PINK, hue: 205, sat: 0.8 } },
      cushion_lav: { file: 'piloto01/obj_8.png', w: 1, h: 1, recolor: { from: PINK, hue: 265, sat: 0.7 } },
      cushion_butter: { file: 'piloto01/obj_8.png', w: 1, h: 1, recolor: { from: PINK, hue: 42, sat: 1.5, light: -0.06 } },
      picture_paw: { file: 'piloto01/obj_14.png', w: 1, h: 1 },
      flower_vase: { file: 'piloto01/obj_12.png', w: 1, h: 1 },
      yarn_balls: { file: '05_06_cafe/obj_13.png', w: 1, h: 1 },
      scratch_post: { file: 'piloto01/obj_10.png', w: 1, h: 1 },
      cactus: { file: 'piloto01/obj_5.png', w: 1, h: 1 },
      doormat: { file: '04_cafe_4/obj_7.png', w: 1, h: 1 },
      counter_left: { file: '', w: 1, h: 1, build: () => counterPiece('m1', 'left') },
      counter_mid: { file: '', w: 1, h: 1, build: () => counterPiece('m1', 'mid') },
      counter_right: { file: '', w: 1, h: 1, build: () => counterPiece('m1', 'right') },
      counter_single: { file: '', w: 1, h: 1, build: () => counterPiece('m1', 'single') },
      counter_register: { file: '', w: 1, h: 1, rise: 1, build: () => raised(counterPiece('m1', 'mid'), 1), over: { file: 'mercado_A/obj_0.png', dx: 0, dy: TS - 27 } },
      bar_balcao_esq: { file: '', w: 1, h: 1, build: () => counterPiece('m1', 'left') },
      bar_balcao_meio: { file: '', w: 1, h: 1, build: () => counterPiece('m1', 'mid') },
      bar_balcao_dir: { file: '', w: 1, h: 1, build: () => counterPiece('m1', 'right') },
      wall_shelf: { file: 'cafe_superficies/prateleira_2x1.png', w: 2, h: 1 },
      wall_clock: { file: 'cafe_superficies/relogio.png', w: 1, h: 1 },
    },
  },
  {
    // Pisos e paredes do café (acabamentos do pintor e as versões velhas, antes da reforma).
    image: 'public/assets/interiors/cafe/tile_pixellab_cafe_superficies.png',
    pieces: 'data/tilesets/pixellab_cafe_superficies.json',
    columns: 6,
    auto: true,
    layout: {
      floor_wood_a: { file: 'cafe_superficies/tile_0.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [204, 160, 112], [238, 206, 160]) },
      floor_wood_b: { file: '', w: 1, h: 1, build: () => surfaces.planks() },
      floor_check_pink: { file: 'cafe_superficies_neutras/tile_5.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [238, 207, 199], [243, 232, 211]) },
      floor_tile_mint: { file: 'cafe_superficies/tile_3.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [186, 214, 196], [226, 240, 229]) },
      wall_stripe_pink: { file: '', w: 1, h: 1, build: () => surfaces.stripes([236, 205, 196]) },
      wall_dots_cream: { file: '', w: 1, h: 1, build: () => surfaces.dots() },
      wall_mint: { file: '', w: 1, h: 1, build: () => surfaces.mint() },
      wall_wainscot: { file: '', w: 1, h: 1, build: () => surfaces.varnished() },
      floor_wood_old: { file: 'cafe_superficies/tile_0.png', w: 1, h: 1, wear: true, variants: 4 },
      floor_check_old: { file: 'cafe_superficies/tile_2.png', w: 1, h: 1, wear: true, variants: 4 },
      wall_stripe_old: { file: 'cafe_superficies/tile_4.png', w: 1, h: 1, wear: true, variants: 4 },
      wall_wainscot_old: { file: 'cafe_superficies/tile_7.png', w: 1, h: 1, rows: [...range(26, 33), ...range(34, 63), ...range(34, 59)], wear: true, variants: 4 },
    },
  },
  {
    // Pisos e paredes neutros (decisão 244): 16 texturas do PixelLab (create_tiles_pro, cafe_superficies_neutras/),
    // o reboco liso desenhado no código e as outras cores por troca de matiz (grátis). As versões velhas (_old: com
    // desgaste) são o café do começo, antes da reforma do pintor.
    image: 'public/assets/interiors/cafe/tile_pixellab_cafe_neutros.png',
    pieces: 'data/tilesets/pixellab_cafe_neutros.json',
    columns: 8,
    auto: true,
    layout: {
      floor_oak: { file: 'cafe_superficies_neutras/tile_0.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [212, 174, 128], [242, 216, 178]) },
      floor_walnut: { file: 'cafe_superficies_neutras/tile_1.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [146, 116, 96], [192, 162, 138]) },
      floor_herringbone: { file: '', w: 1, h: 1, build: () => surfaces.chevron() },
      floor_terracotta: { file: 'cafe_superficies_neutras/tile_3.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [210, 164, 134], [246, 229, 206]) },
      floor_hydraulic_olive: { file: '', w: 1, h: 1, build: () => surfaces.hydraulic() },
      floor_hydraulic_blue: { file: '', w: 1, h: 1, build: () => surfaces.hydraulic([184, 203, 216]) },
      floor_hydraulic_terra: { file: '', w: 1, h: 1, build: () => surfaces.hydraulic([226, 186, 164]) },
      floor_check_cafe: { file: 'cafe_superficies_neutras/tile_5.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [205, 180, 154], [243, 232, 211]) },
      floor_check_sage: { file: 'cafe_superficies_neutras/tile_5.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [194, 208, 174], [243, 232, 211]) },
      floor_check_black: { file: 'cafe_superficies_neutras/tile_5.png', w: 1, h: 1, after: (p) => surfaces.pastel(p, [168, 160, 154], [243, 232, 211]) },
      floor_concrete: { file: '', w: 1, h: 1, build: () => surfaces.concrete() },
      floor_tile_sage: { file: '', w: 1, h: 1, build: () => surfaces.mosaic() },
      floor_tile_blue: { file: '', w: 1, h: 1, build: () => surfaces.mosaic([184, 203, 214]) },
      wall_plaster_cream: { file: '', w: 1, h: 1, build: () => surfaces.paint() },
      wall_plaster_sage: { file: '', w: 1, h: 1, build: () => surfaces.paint([212, 222, 198]) },
      wall_plaster_olive: { file: '', w: 1, h: 1, build: () => surfaces.paint([204, 206, 168]) },
      wall_plaster_latte: { file: '', w: 1, h: 1, build: () => surfaces.paint([228, 210, 186]) },
      wall_plaster_bluegrey: { file: '', w: 1, h: 1, build: () => surfaces.paint([206, 217, 223]) },
      wall_plaster_terra: { file: '', w: 1, h: 1, build: () => surfaces.paint([234, 200, 182]) },
      wall_brick: { file: '', w: 1, h: 1, build: () => surfaces.brick() },
      wall_stripe_cafe: { file: '', w: 1, h: 1, build: () => surfaces.stripes() },
      wall_stripe_sage: { file: '', w: 1, h: 1, build: () => surfaces.stripes([201, 211, 182]) },
      wall_stripe_blue: { file: '', w: 1, h: 1, build: () => surfaces.stripes([197, 212, 220]) },
      wall_sprig_olive: { file: '', w: 1, h: 1, build: () => surfaces.sprigs() },
      wall_sprig_terra: { file: '', w: 1, h: 1, build: () => surfaces.sprigs([232, 188, 164]) },
      wall_slats: { file: '', w: 1, h: 1, build: () => surfaces.slats() },
      wall_subway: { file: '', w: 1, h: 1, build: () => surfaces.subway() },
      wall_plaid_sage: { file: '', w: 1, h: 1, build: () => surfaces.plaid() },
      // O café do começo: tábua de carvalho e reboco creme, gastos (4 variações de desgaste, como os antigos).
      floor_oak_old: { file: 'cafe_superficies_neutras/tile_0.png', w: 1, h: 1, wear: true, variants: 4 },
      wall_plaster_old: { file: '', w: 1, h: 1, build: () => plaster([232, 220, 196], 11, 0.08), wear: true, variants: 4 },
      floor_concrete_old: { file: '', w: 1, h: 1, build: (v) => surfaces.concrete(v), wear: true, variants: 4 },
    },
  },
  {
    // Paredes do salão (decisão 328): lambri em 4 cores e os acabamentos em volta, cada um com a versão velha (_old).
    image: 'public/assets/interiors/cafe/tile_pixellab_cafe_paredes.png',
    pieces: 'data/tilesets/pixellab_cafe_paredes.json',
    columns: 8,
    auto: true,
    layout: {
      wall_wainscot_sage: { file: '', w: 1, h: 1, build: () => walls.wainscot(), after: (p) => surfaces.softPanel(p, [232, 240, 222], 0.4) },
      wall_wainscot_cream: { file: '', w: 1, h: 1, build: () => walls.wainscot(), recolor: { from: [62, 170], hue: 40, sat: 2.2, light: 0.3 } },
      wall_wainscot_blue: { file: '', w: 1, h: 1, build: () => walls.wainscot(), recolor: { from: [62, 170], hue: 205, sat: 1.5, light: 0.03 }, after: (p) => surfaces.softPanel(p, [236, 240, 240], 0.4) },
      wall_wainscot_terra: { file: '', w: 1, h: 1, build: () => walls.wainscot(), recolor: { from: [62, 170], hue: 14, sat: 2, light: 0.02 }, after: (p) => surfaces.softPanel(p, [250, 232, 220], 0.45) },
      wall_wainscot_sage_old: { file: '', w: 1, h: 1, build: (v) => walls.wainscot(true, v), wear: true, variants: 4 },
      trim_crown: { file: '', w: 1, h: 1, build: () => walls.crown() },
      trim_crown_old: { file: '', w: 1, h: 1, build: (v) => walls.crown(true, v), wear: true, variants: 4 },
      trim_side: { file: '', w: 1, h: 1, build: () => walls.lateral() },
      trim_side_old: { file: '', w: 1, h: 1, build: (v) => walls.lateral(true, v), wear: true, variants: 4 },
      trim_bottom: { file: '', w: 1, h: 1, build: () => walls.bottom() },
      trim_bottom_old: { file: '', w: 1, h: 1, build: (v) => walls.bottom(true, v), wear: true, variants: 4 },
      trim_divider_old: { file: '', w: 1, h: 1, build: (v) => walls.divider(true, v), wear: true, variants: 4 },
      trim_bottom_end_right: { file: '', w: 1, h: 1, build: () => walls.bottom(false, 0, 'right') },
      trim_bottom_end_right_old: { file: '', w: 1, h: 1, build: () => walls.bottom(true, 1, 'right'), wear: true },
      trim_bottom_end_left: { file: '', w: 1, h: 1, build: () => walls.bottom(false, 0, 'left') },
      trim_bottom_end_left_old: { file: '', w: 1, h: 1, build: () => walls.bottom(true, 2, 'left'), wear: true },
      trim_corner: { file: '', w: 1, h: 1, build: () => walls.corner() },
      trim_corner_old: { file: '', w: 1, h: 1, build: () => walls.corner(true), wear: true },
      trim_divider_foot: { file: '', w: 1, h: 1, build: () => walls.dividerFoot() },
      trim_divider_foot_old: { file: '', w: 1, h: 1, build: () => walls.dividerFoot(true), wear: true },
      trim_sill: { file: '', w: 1, h: 1, build: () => walls.sill() },
      trim_sill_old: { file: '', w: 1, h: 1, build: () => walls.sill(true), wear: true },
      trim_divider: { file: '', w: 1, h: 1, build: () => walls.divider() },
      trim_pillar: { file: '', w: 1, h: 3, build: () => walls.pillar() },
      trim_pillar_old: { file: '', w: 1, h: 3, build: () => walls.pillar(true), wear: true },
      trim_ivy: { file: '', w: 1, h: 2, build: () => walls.ivy() },
      trim_baseboard: { file: '', w: 1, h: 1, build: () => walls.baseboard() },
    },
  },
  {
    // Cores novas do café (itens novos): nomes novos, não trocam nada.
    image: 'public/assets/objects/pixellab/tile_pixellab_cafe_cores.png',
    pieces: 'data/tilesets/pixellab_cafe_cores.json',
    columns: 6,
    auto: true,
    layout: {
      sofa_rosa: { file: '03_cafe_3/sofa_128x64.png', w: 2, h: 1 },
      sofa_ceu: { file: '03_cafe_3/sofa_128x64.png', w: 2, h: 1, recolor: { from: PINK, hue: 205, sat: 0.8 } },
      cat_bed_rosa: { file: 'piloto01/obj_9.png', w: 1, h: 1, recolor: { from: GREEN, hue: 350, sat: 1.9, light: 0.03 } },
      cat_bed_lilas: { file: 'piloto01/obj_9.png', w: 1, h: 1, recolor: { from: GREEN, hue: 268, sat: 1.7, light: 0.03 } },
      counter_a_left: { file: '', w: 1, h: 1, build: () => counterPiece('a', 'left') },
      counter_a_mid: { file: '', w: 1, h: 1, build: () => counterPiece('a', 'mid') },
      counter_a_right: { file: '', w: 1, h: 1, build: () => counterPiece('a', 'right') },
      counter_a_single: { file: '', w: 1, h: 1, build: () => counterPiece('a', 'single') },
      counter_b_left: { file: '', w: 1, h: 1, build: () => counterPiece('b', 'left') },
      counter_b_mid: { file: '', w: 1, h: 1, build: () => counterPiece('b', 'mid') },
      counter_b_right: { file: '', w: 1, h: 1, build: () => counterPiece('b', 'right') },
      counter_b_single: { file: '', w: 1, h: 1, build: () => counterPiece('b', 'single') },
      // Base da pia do jogo (eq_pia): peça única do modelo 1 com a cuba; as tiras de animação partem dela.
      sink_counter_m1: { file: '', w: 1, h: 1, build: () => withSink(counterPiece('m1', 'single')) },
    },
  },
  {
    // Sujeira do café (antes da faxina): troca a arte das peças dirt_* (mesmos nomes e tamanhos).
    // Reaproveita as peças do café abandonado e as sujeiras do PixelLab; teias grandes e raio de sol por código.
    image: 'public/assets/objects/dirt/tile_dirt_pixellab.png',
    pieces: 'data/tilesets/sujeira_pixellab.json',
    columns: 8,
    auto: true,
    layout: {
      dirt_raio_de_sol: { file: '', w: 2, h: 3, build: () => sunbeam(128, 192) },
      dirt_teia_canto_grande_esq: { file: '', w: 2, h: 2, build: () => web(128, 112, false) },
      dirt_teia_canto_grande_dir: { file: '', w: 2, h: 2, build: () => web(128, 112, true) },
      dirt_teia_janela: { file: '', w: 2, h: 2, build: () => windowWebs() },
      dirt_poeira_densa: { file: '', w: 2, h: 2, build: () => compose(128, 128, [['cafe_sujeira/obj_0.png', 0, 4], ['cafe_sujeira/obj_8.png', 60, 10], ['cafe_sujeira/obj_1.png', 30, 56], ['cafe_sujeira/obj_0.png', 66, 62]]) },
      dirt_poeira_c: { file: '', w: 2, h: 1, build: () => compose(128, 64, [['cafe_sujeira/obj_0.png', 0, 0], ['cafe_sujeira/obj_8.png', 62, 2]]) },
      dirt_teia_fio_aranha: { file: 'cafe_sujeira/fio_aranha.png', w: 1, h: 2, recolor: { from: [0, 360], hue: 30, sat: 0.08 } },
      dirt_escorrido_parede: { file: '', w: 1, h: 2, build: () => clearTop(readPng(`${SRC}/cafe_sujeira/escorrido.png`), 12) },
      dirt_teia_canto_esq: { file: 'fachadas/abandonado/obj_6.png', w: 1, h: 1 },
      dirt_teia_canto_dir: { file: 'fachadas/abandonado/obj_6.png', w: 1, h: 1, mirror: true },
      dirt_poeira_a: { file: 'cafe_sujeira/obj_0.png', w: 1, h: 1 },
      dirt_poeira_b: { file: 'cafe_sujeira/obj_1.png', w: 1, h: 1 },
      dirt_mancha_agua: { file: 'fachadas/abandonado/obj_4.png', w: 1, h: 1 },
      dirt_mancha_bolor: { file: 'fachadas/abandonado/obj_11.png', w: 1, h: 1 },
      dirt_mancha_fuligem: { file: 'cafe_sujeira/obj_6.png', w: 1, h: 1 },
      dirt_rachadura_a: { file: 'fachadas/abandonado/obj_2.png', w: 1, h: 1 },
      dirt_rachadura_b: { file: 'fachadas/abandonado/obj_3.png', w: 1, h: 1 },
      dirt_vidro_quebrado: { file: 'fachadas/abandonado/obj_8.png', w: 1, h: 1 },
      dirt_papeis_chao: { file: 'cafe_sujeira/obj_2.png', w: 1, h: 1 },
      dirt_folhas_secas: { file: 'fachadas/abandonado/obj_14.png', w: 1, h: 1 },
      dirt_buraco_rato: { file: '', w: 1, h: 1, build: () => holeOnly(readPng(`${SRC}/cafe_sujeira/obj_10.png`)) },
      dirt_balde_goteira: { file: 'cafe_sujeira/obj_4.png', w: 1, h: 1 },
      dirt_particulas_poeira: { file: 'cafe_sujeira/obj_5.png', w: 1, h: 1 },
    },
  },
  {
    // Mercado: troca as peças antigas de mesmo tamanho (parede, piso, janela, geladeiras, carrinho, placas...).
    image: 'public/assets/interiors/market/tile_pixellab_market.png',
    pieces: 'data/tilesets/pixellab_market.json',
    columns: 8,
    auto: true,
    layout: {
      market_parede_topo: { file: '', w: 1, h: 1, build: () => sliceRows(readPng(`${SRC}/mercado_C/parede.png`), 0) },
      market_parede_meio: { file: '', w: 1, h: 1, build: () => sliceRows(readPng(`${SRC}/mercado_C/parede.png`), 0) },
      market_parede_rodape: { file: '', w: 1, h: 1, build: () => sliceRows(readPng(`${SRC}/mercado_C/parede.png`), TS) },
      market_chao_a: { file: 'mercado_A/piso_pequeno.png', w: 1, h: 1 },
      market_chao_b: { file: 'mercado_A/piso_pequeno.png', w: 1, h: 1 },
      market_chao_aisle: { file: 'mercado_A/piso_pequeno.png', w: 1, h: 1 },
      market_chao_pet: { file: 'mercado_A/piso_pequeno.png', w: 1, h: 1 },
      market_janela: { file: 'mercado_A/janela_fechada.png', w: 1, h: 2 },
      market_porta: { file: 'mercado_A/porta_fechada.png', w: 1, h: 2 },
      market_geladeira_bebidas: { file: 'mercado_C/geladeira_64.png', w: 1, h: 2, dy: 5 },
      market_geladeira_pet: { file: 'mercado_C/geladeira_64.png', w: 1, h: 2, dy: 5 },
      market_caixa_registradora: { file: 'mercado_A/obj_0.png', w: 1, h: 1 },
      market_carrinho: { file: 'mercado_A/obj_9.png', w: 1, h: 1, dy: 3 },
      market_cestas: { file: 'mercado_A/obj_11.png', w: 1, h: 1, dy: 4 },
      market_lixeira: { file: 'mercado_A/obj_13.png', w: 1, h: 1, dy: 6 },
      market_luminaria: { file: 'mercado_A/obj_15.png', w: 1, h: 1 },
      market_placa_mercearia: { file: 'mercado_C/placa_mercado.png', w: 3, h: 1 },
      market_placa_pet: { file: 'mercado_C/placa_pet.png', w: 2, h: 1 },
      market_placa_ofertas: { file: '', w: 3, h: 1, build: () => jobBoard() },
      market_capacho: { file: '04_cafe_4/obj_9.png', w: 1, h: 1 },
    },
  },
  {
    // Mercado: peças grandes novas (gôndolas 3x2, bancas de frutas 3x1, caixa 3x2) e cestas/carrinhos.
    image: 'public/assets/interiors/market/tile_pixellab_market_novos.png',
    pieces: 'data/tilesets/pixellab_market_novos.json',
    columns: 6,
    auto: true,
    layout: {
      gondola_mercearia: { file: 'mercado_C/gondola_mercearia.png', w: 3, h: 2 },
      gondola_pet: { file: '', w: 3, h: 2, build: () => withLeftPost(readPng(`${SRC}/mercado_C/gondola_pet.png`), 175, 182) },
      // Sem a parede em U (edição do PixelLab sobre a peça já montada, por isso sem dy): a atendente fica do lado de baixo, de costas.
      caixa: { file: 'mercado_C/caixa_3x2_sem_parede.png', w: 3, h: 2 },
      banca_a: { file: 'mercado_C/banca_a.png', w: 3, h: 1 },
      banca_b: { file: 'mercado_C/banca_b.png', w: 3, h: 1 },
      carrinhos_fila: { file: 'mercado_A/obj_10.png', w: 1, h: 1, dy: 3 },
      cestas_vime: { file: 'mercado_A/obj_12.png', w: 1, h: 1, dy: 4 },
      // Piso novo (polimento, fase 6): lajota creme sem a borda escura (create_tiles_pro, segmentation), sem o brilho
      // que repetia em grade; duas variações sorteadas por célula.
      chao_c: { file: '', w: 1, h: 1, variants: 2, build: (v) => remapColors(readPng(`${SRC}/pisos_mercado_clinica/tile_${v ? 6 : 4}.png`), { f9f5de: 'f8e9d2', fff7ec: 'f8e9d2' }) },
      // Paredes dos lados (polimento, fase 6): uma faixa fina na borda do tile, nas cores da parede do mercado, para
      // os móveis terem onde encostar (antes o piso ia até a borda da tela).
      parede_lateral_esq: { file: '', w: 1, h: 1, build: () => sideWall(false) },
      parede_lateral_dir: { file: '', w: 1, h: 1, build: () => sideWall(true) },
      // Lote 02 do mercado (polimento, fase 6, aprovado: 48 gerações). Bancas de hortifrúti de perfil para as paredes
      // dos lados (create_8_direction_object: a vista de leste encosta na parede da esquerda, a de oeste na da direita),
      // o freezer de ilha e os itens pequenos (placas com ícone, caixotes, baldes de flores, cestos).
      banca_lado_frutas_esq: { file: '', w: 1, h: 1, build: () => sideProfile('mercado_lote02/bin_frutas_east.png', false, 1) },
      banca_lado_frutas_dir: { file: '', w: 1, h: 1, build: () => sideProfile('mercado_lote02/bin_frutas_west.png', true, 1) },
      banca_lado_verduras_esq: { file: '', w: 1, h: 1, build: () => sideProfile('mercado_lote02/bin_verduras_east.png', false, 1) },
      banca_lado_verduras_dir: { file: '', w: 1, h: 1, build: () => sideProfile('mercado_lote02/bin_verduras_west.png', true, 1) },
      // As 4 bancas de perfil numa peça só (frutas e verduras alternando, bem sobrepostas), como uma estante inclinada contínua.
      banca_lado_corrida_esq: { file: '', w: 1, h: 2, build: () => binRun(['mercado_lote02/bin_frutas_east.png', 'mercado_lote02/bin_verduras_east.png'], 4, 18, false) },
      banca_lado_corrida_dir: { file: '', w: 1, h: 2, build: () => binRun(['mercado_lote02/bin_frutas_west.png', 'mercado_lote02/bin_verduras_west.png'], 4, 18, true) },
      // Fileira grande (aprovado: 50 gerações): as bancas em dobro, 8 alternando, numa estante contínua de 6 linhas, fatiada
      // por linha para cada fatia bloquear a passagem.
      banca_corrida_esq_0: { file: '', w: 1, h: 1, build: () => cropPng(binRun(['mercado_lote02/bin_frutas_g_east.png', 'mercado_lote02/bin_verduras_g_east.png'], 8, 38, false, 6), 0, 0 * TS, TS, TS) },
      banca_corrida_esq_1: { file: '', w: 1, h: 1, build: () => cropPng(binRun(['mercado_lote02/bin_frutas_g_east.png', 'mercado_lote02/bin_verduras_g_east.png'], 8, 38, false, 6), 0, 1 * TS, TS, TS) },
      banca_corrida_esq_2: { file: '', w: 1, h: 1, build: () => cropPng(binRun(['mercado_lote02/bin_frutas_g_east.png', 'mercado_lote02/bin_verduras_g_east.png'], 8, 38, false, 6), 0, 2 * TS, TS, TS) },
      banca_corrida_esq_3: { file: '', w: 1, h: 1, build: () => cropPng(binRun(['mercado_lote02/bin_frutas_g_east.png', 'mercado_lote02/bin_verduras_g_east.png'], 8, 38, false, 6), 0, 3 * TS, TS, TS) },
      banca_corrida_esq_4: { file: '', w: 1, h: 1, build: () => cropPng(binRun(['mercado_lote02/bin_frutas_g_east.png', 'mercado_lote02/bin_verduras_g_east.png'], 8, 38, false, 6), 0, 4 * TS, TS, TS) },
      banca_corrida_esq_5: { file: '', w: 1, h: 1, build: () => cropPng(binRun(['mercado_lote02/bin_frutas_g_east.png', 'mercado_lote02/bin_verduras_g_east.png'], 8, 38, false, 6), 0, 5 * TS, TS, TS) },
      freezer_ilha: { file: 'mercado_lote02/freezer.png', w: 2, h: 1 },
      placa_frutas: { file: '', w: 1, h: 1, build: () => readPng(`${SRC}/mercado_lote02/prop_0.png`) },
      placa_mercearia_icone: { file: '', w: 1, h: 1, build: () => readPng(`${SRC}/mercado_lote02/prop_1.png`) },
      placa_pet_icone: { file: '', w: 1, h: 1, build: () => readPng(`${SRC}/mercado_lote02/prop_2.png`) },
      placa_bebidas: { file: '', w: 1, h: 1, build: () => readPng(`${SRC}/mercado_lote02/prop_3.png`) },
      balanca_frutas: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_4.png') },
      balde_flores: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_5.png') },
      caixote_melancias: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_6.png') },
      cesto_paes: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_7.png') },
      caixotes_laranjas: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_8.png') },
      cavalete_preco: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_9.png') },
      caixote_batatas: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_10.png') },
      caixote_abobora: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_11.png') },
      balde_girassois: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_12.png') },
      expositor_geleias: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_13.png') },
      cesto_ovos: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_14.png') },
      caixote_limoes: { file: '', w: 1, h: 1, build: () => grounded('mercado_lote02/prop_15.png') },
      // Corredores (aprovado: 62 gerações): a prateleira e o expositor endireitados de frente (edit Pro Flash) e girados
      // (create_8_direction_object). A prateleira tem os dois lados abastecidos (frente e verso alternam nas fileiras);
      // o expositor de perfil fecha a ponta de cada fileira, encostado nela.
      prateleira_corredor: { file: '', w: 2, h: 1, rise: 1, build: () => grounded('mercado_lote02/prateleira_south.png', 2, 2) },
      prateleira_corredor_verso: { file: '', w: 2, h: 1, rise: 1, build: () => grounded('mercado_lote02/prateleira_north.png', 2, 2) },
      expositor_ponta: { file: '', w: 1, h: 1, rise: 1, build: () => grounded('mercado_lote02/expositor_south.png', 1, 2) },
      expositor_ponta_esq: { file: '', w: 1, h: 1, rise: 1, build: () => sideProfile('mercado_lote02/expositor_west.png', true, 2) },
      expositor_ponta_dir: { file: '', w: 1, h: 1, rise: 1, build: () => sideProfile('mercado_lote02/expositor_east.png', false, 2) },
    },
  },
  {
    // Clínica: troca as peças antigas de mesmo tamanho (parede, piso, armário, recepção, mesa de exame, gaiolas...).
    image: 'public/assets/interiors/vet_clinic/tile_pixellab_vet.png',
    pieces: 'data/tilesets/pixellab_vet.json',
    columns: 8,
    auto: true,
    layout: {
      vet_parede_papel_topo: { file: '', w: 1, h: 1, build: () => sliceRows(readPng(`${SRC}/clinica/parede_azul.png`), 0) },
      vet_parede_papel: { file: '', w: 1, h: 1, build: () => sliceRows(readPng(`${SRC}/clinica/parede_azul.png`), 0) },
      vet_parede_azulejo: { file: '', w: 1, h: 1, build: () => sliceRows(readPng(`${SRC}/clinica/parede_azul.png`), TS) },
      vet_piso_xadrez: { file: 'clinica/piso.png', w: 1, h: 1 },
      vet_tapete_entrada: { file: '', w: 3, h: 1, build: () => compose(3 * TS, TS, [['04_cafe_4/obj_7.png', TS, 0], ['04_cafe_4/obj_7.png', 2 * TS, 0]]) },
      vet_armario_medicamentos: { file: 'clinica/armario_2x2.png', w: 2, h: 2 },
      // Sem a parede em U (edição do PixelLab sobre a peça já montada, por isso sem dy).
      vet_balcao_recepcao: { file: 'clinica/recepcao_3x2_sem_parede.png', w: 3, h: 2 },
      vet_mesa_exame: { file: 'clinica/mesa_exame_2x2.png', w: 2, h: 2, dy: 4 },
      vet_gaiola_vazia: { file: 'clinica/gaiolas_2x2.png', w: 2, h: 2, dy: 8 },
      vet_gaiola_gato: { file: 'clinica/gaiolas_2x2.png', w: 2, h: 2, dy: 8 },
      vet_gaiola_cachorro: { file: 'clinica/gaiolas_2x2.png', w: 2, h: 2, dy: 8 },
      vet_banco_espera: { file: 'clinica/banco_espera_2x1.png', w: 2, h: 1, dy: 3 },
      vet_placa_recepcao: { file: 'clinica/placa_recepcao_2x1.png', w: 2, h: 1 },
      vet_planta_vaso: { file: '02_cafe_2/planta_alta_a.png', w: 1, h: 2 },
      vet_porta_consultorio: { file: 'clinica/porta_azul.png', w: 1, h: 2 },
      vet_balanca: { file: 'clinica/obj_0.png', w: 1, h: 1, dy: 8 },
      vet_carrinho_instrumentos: { file: 'clinica/obj_1.png', w: 1, h: 1, dy: 4 },
      vet_negatoscopio: { file: 'clinica/obj_2.png', w: 1, h: 1 },
      vet_luminaria_teto: { file: 'clinica/obj_4.png', w: 1, h: 1 },
      vet_placa_cruz_vet: { file: 'clinica/obj_5.png', w: 1, h: 1 },
      vet_quadro_avisos: { file: 'clinica/obj_7.png', w: 1, h: 1 },
      vet_cartaz_cachorro: { file: 'clinica/obj_9.png', w: 1, h: 1 },
      vet_cartaz_gato: { file: 'clinica/obj_11.png', w: 1, h: 1 },
      vet_lixeira_pedal: { file: 'clinica/obj_13.png', w: 1, h: 1, dy: 4 },
    },
  },
  {
    // Clínica: peças novas (janela azul 1x2, bancada com pia 3x1, banho, bancos de lado, caixa de transporte...).
    image: 'public/assets/interiors/vet_clinic/tile_pixellab_vet_novos.png',
    pieces: 'data/tilesets/pixellab_vet_novos.json',
    columns: 6,
    auto: true,
    layout: {
      janela_azul: { file: 'clinica/janela_azul.png', w: 1, h: 2 },
      bancada_pia: { file: 'clinica/bancada_pia_3x1.png', w: 3, h: 1, dy: 3 },
      banho: { file: 'clinica/banho_2x1.png', w: 2, h: 1 },
      banco_lado_dir: { file: 'clinica/banco_lado_dir_1x2.png', w: 1, h: 2, dy: 8 },
      banco_lado_esq: { file: 'clinica/banco_lado_esq_1x2.png', w: 1, h: 2, dy: 8 },
      caixa_transporte: { file: 'clinica/obj_3.png', w: 1, h: 1, dy: 4 },
      primeiros_socorros: { file: 'clinica/obj_14.png', w: 1, h: 1, dy: 4 },
      // Castração (2026-11-10, Pro Flash com a caixa pet como âncora): o cercadinho de recuperação (até 4 gatos) e a
      // caixinha com a silhueta de um gato (o gato nas mãos dela entre o café e a clínica, ou esperando num canto).
      cercadinho: { file: 'clinica/cercadinho_recuperacao.png', w: 3, h: 2 },
      caixinha_gato: { file: 'clinica/caixinha_transporte.png', w: 1, h: 1, dy: 4 },
      // Piso novo (polimento, fase 6): vinil sálvia sem rejunte; a segunda variação sem os riscos de brilho.
      piso_vinil: { file: '', w: 1, h: 1, variants: 2, build: (v) => (v ? remapColors(readPng(`${SRC}/pisos_mercado_clinica/tile_13.png`), { d3dcc9: 'c9d5bf' }) : readPng(`${SRC}/pisos_mercado_clinica/tile_12.png`)) },
      // A caixinha nas mãos dela, de lado (a porta para a direita; para a esquerda, o jogo espelha) e de costas
      // (31/12/2026, giro da mesma arte).
      caixinha_gato_lado: { file: 'clinica/caixinha_transporte_lado.png', w: 1, h: 1, dy: 4 },
      caixinha_gato_costas: { file: 'clinica/caixinha_transporte_costas.png', w: 1, h: 1, dy: 4 },
    },
  },
  {
    // Fachadas da rua: trocam as antigas (mesmos nomes e tamanhos). A arte é a mesma o ano todo (rua agnóstica):
    // as versões por estação apontam para a mesma imagem. Sem os letreiros: o jogo escreve por cima (street.json: signs, decisão 344). Vistas um
    // pouco de cima, com o contorno da cor da peça (art/facades.ts, decisão 330).
    image: 'public/assets/env/street/tile_pixellab_fachadas.png',
    pieces: 'data/tilesets/pixellab_fachadas.json',
    columns: 12,
    auto: true,
    layout: {
      facade_loja_velha: { file: '', w: 5, h: 8, build: () => facade('loja_velha') },
      facade_loja_menta: { file: '', w: 5, h: 8, build: () => cafeFacade(), aliases: seasonal('loja_menta') },
      facade_loja_rosa: { file: '', w: 5, h: 8, build: () => cafeFacade(CAFE_ROSA), aliases: seasonal('loja_rosa') },
      facade_loja_ceu: { file: '', w: 5, h: 8, build: () => cafeFacade(CAFE_CEU), aliases: seasonal('loja_ceu') },
      facade_loja_moveis: { file: '', w: 6, h: 8, build: () => facade('loja_moveis'), aliases: seasonal('loja_moveis') },
      facade_mercado: { file: '', w: 7, h: 8, build: () => facade('mercado'), aliases: seasonal('mercado') },
      facade_veterinaria: { file: '', w: 6, h: 8, build: () => facade('veterinaria') },
      facade_casa_a: { file: '', w: 4, h: 8, build: () => facade('casa_a'), aliases: seasonal('casa_a') },
      facade_casa_b: { file: '', w: 4, h: 8, build: () => facade('casa_b'), aliases: seasonal('casa_b') },
      facade_casa_c: { file: '', w: 4, h: 8, build: () => facade('casa_c'), aliases: seasonal('casa_c') },
    },
  },
  {
    // Neve sobre as fachadas novas (inverno): desenhada por código no telhado visto de cima.
    image: 'public/assets/env/street/tile_pixellab_fachadas_neve.png',
    pieces: 'data/tilesets/pixellab_fachadas_neve.json',
    columns: 12,
    auto: true,
    layout: {
      snow_facade_loja_velha: { file: '', w: 5, h: 8, build: () => facadeSnow('loja_velha') },
      snow_facade_loja_menta: { file: '', w: 5, h: 8, build: () => winterDeco(facadeSnow('cafe_menta'), [['wreath', 223, 324], ['garland', 92, 290]]) },
      snow_facade_loja_rosa: { file: '', w: 5, h: 8, build: () => winterDeco(facadeSnow('cafe_menta'), [['wreath', 223, 324], ['garland', 92, 290]]) },
      snow_facade_loja_ceu: { file: '', w: 5, h: 8, build: () => winterDeco(facadeSnow('cafe_menta'), [['wreath', 223, 324], ['garland', 92, 290]]) },
      snow_facade_loja_moveis: { file: '', w: 6, h: 8, build: () => winterDeco(facadeSnow('loja_moveis'), [['wreath', 292, 318], ['lights', 90, 292], ['lights', 210, 292]]) },
      snow_facade_mercado: { file: '', w: 7, h: 8, build: () => winterDeco(facadeSnow('mercado'), [['wreath', 351, 326]]) },
      snow_facade_casa_a: { file: '', w: 4, h: 8, build: () => winterDeco(facadeSnow('casa_a'), [['wreath', 160, 318]]) },
      snow_facade_casa_b: { file: '', w: 4, h: 8, build: () => winterDeco(facadeSnow('casa_b'), [['wreath', 55, 316]]) },
      snow_facade_casa_c: { file: '', w: 4, h: 8, build: () => winterDeco(facadeSnow('casa_c'), [['wreath', 187, 320]]) },
    },
  },
  {
    // Chão da rua: a base é a mesma o ano todo; primavera e outono ganham pétalas e folhas por cima (por código).
    image: 'public/assets/env/street/tile_pixellab_rua_chao.png',
    pieces: 'data/tilesets/pixellab_rua_chao.json',
    columns: 8,
    auto: true,
    layout: {
      street_calcada_a: { file: 'rua/calcada.png', w: 1, h: 1, aliases: ['summer_street_calcada_a'] },
      spring_street_calcada_a: { file: '', w: 1, h: 1, build: () => scatter(readPng(`${SRC}/rua/calcada.png`), PETALS, 3) },
      autumn_street_calcada_a: { file: '', w: 1, h: 1, build: () => scatter(readPng(`${SRC}/rua/calcada.png`), LEAVES, 5) },
      street_calcada_b: { file: 'rua/calcada.png', w: 1, h: 1, aliases: ['summer_street_calcada_b'] },
      spring_street_calcada_b: { file: '', w: 1, h: 1, build: () => scatter(readPng(`${SRC}/rua/calcada.png`), PETALS, 8) },
      autumn_street_calcada_b: { file: '', w: 1, h: 1, build: () => scatter(readPng(`${SRC}/rua/calcada.png`), LEAVES, 9) },
      street_calcada_limpa: { file: 'rua/calcada.png', w: 1, h: 1, aliases: seasonal('calcada_limpa', 'street') },
      street_meio_fio: { file: '', w: 1, h: 1, build: () => smoothAsphalt(sliceRows(guiaAsfalto(), 0), 38), aliases: seasonal('meio_fio', 'street') },
      street_asfalto_a: { file: '', w: 1, h: 1, build: () => smoothAsphalt(sliceRows(guiaAsfalto(), TS), 0), aliases: seasonal('asfalto_a', 'street') },
      street_asfalto_b: { file: '', w: 1, h: 1, build: () => sliceRows(guiaAsfalto(), TS), aliases: seasonal('asfalto_b', 'street') },
      street_asfalto_faixa: { file: '', w: 1, h: 1, build: () => crosswalk(smoothAsphalt(sliceRows(guiaAsfalto(), TS), 0)), aliases: seasonal('asfalto_faixa', 'street') },
      snow_street_calcada_a: { file: '', w: 1, h: 1, build: () => snowGround(0.86, 21) },
      snow_street_calcada_b: { file: '', w: 1, h: 1, build: () => snowGround(0.8, 22) },
      snow_street_calcada_limpa: { file: '', w: 1, h: 1, build: () => snowGround(0.35, 23) },
      snow_street_meio_fio: { file: '', w: 1, h: 1, build: () => snowGround(0.9, 24, 26) },
      snow_street_asfalto_a: { file: '', w: 1, h: 1, build: () => snowPatches(0, 25) },
      snow_street_asfalto_b: { file: '', w: 1, h: 1, build: () => snowPatches(1, 26) },
      snow_street_asfalto_faixa: { file: '', w: 1, h: 1, build: () => snowPatches(1, 27) },
    },
  },
  {
    // Objetos da rua: trocam os antigos (mesmo espaço; poste, banco e lousa encaixados no espaço antigo).
    // Árvore e floreira mudam com a estação; o resto é igual o ano todo. Neve por cima desenhada por código.
    image: 'public/assets/env/street/tile_pixellab_rua_objetos.png',
    pieces: 'data/tilesets/pixellab_rua_objetos.json',
    columns: 12,
    auto: true,
    layout: {
      prop_poste: { file: '', w: 2, h: 4, build: () => posteArt(), aliases: seasonal('poste', 'prop') },
      snow_prop_poste: { file: '', w: 2, h: 4, build: () => snowCap(posteArt(), 31) },
      prop_banco: { file: '', w: 2, h: 2, build: () => benchArt(), aliases: seasonal('banco', 'prop') },
      snow_prop_banco: { file: '', w: 2, h: 2, build: () => snowCap(benchArt(), 32) },
      prop_lousa_cafe: { file: '', w: 1, h: 2, build: () => boardArt(), aliases: seasonal('lousa_cafe', 'prop') },
      snow_prop_lousa_cafe: { file: '', w: 1, h: 2, build: () => snowCap(boardArt(), 33) },
      prop_caixa_correio: { file: 'rua/caixa_correio_1x2.png', w: 1, h: 2, aliases: seasonal('caixa_correio', 'prop') },
      snow_prop_caixa_correio: { file: '', w: 1, h: 2, build: () => snowCap(readPng(`${SRC}/rua/caixa_correio_1x2.png`), 34) },
      prop_arvore: { file: 'rua/arvore_inverno.png', w: 2, h: 3 },
      spring_prop_arvore: { file: 'rua/arvore_primavera.png', w: 2, h: 3 },
      summer_prop_arvore: { file: 'rua/arvore_2x3.png', w: 2, h: 3 },
      autumn_prop_arvore: { file: 'rua/arvore_outono.png', w: 2, h: 3 },
      snow_prop_arvore: { file: '', w: 2, h: 3, build: () => snowCap(readPng(`${SRC}/rua/arvore_inverno.png`), 35, 2) },
      prop_lixeira: { file: 'rua/obj_5.png', w: 1, h: 1, dy: 4, aliases: seasonal('lixeira', 'prop') },
      snow_prop_lixeira: { file: '', w: 1, h: 1, dy: 4, build: () => snowCap(readPng(`${SRC}/rua/obj_5.png`), 36) },
      prop_caixote_macas: { file: 'mercado_A/obj_5.png', w: 1, h: 1, aliases: seasonal('caixote_macas', 'prop') },
      snow_prop_caixote_macas: { file: '', w: 1, h: 1, build: () => snowCap(readPng(`${SRC}/mercado_A/obj_5.png`), 37) },
      prop_caixote_laranjas: { file: 'mercado_A/obj_4.png', w: 1, h: 1, aliases: seasonal('caixote_laranjas', 'prop') },
      snow_prop_caixote_laranjas: { file: '', w: 1, h: 1, build: () => snowCap(readPng(`${SRC}/mercado_A/obj_4.png`), 38) },
      prop_vaso_planta: { file: 'rua/obj_15.png', w: 1, h: 1, dy: 6 },
      spring_prop_vaso_planta: { file: 'rua/sazonais/obj_0.png', w: 1, h: 1, dy: 6 },
      summer_prop_vaso_planta: { file: 'rua/sazonais/obj_3.png', w: 1, h: 1, dy: 4 },
      autumn_prop_vaso_planta: { file: 'rua/sazonais/obj_5.png', w: 1, h: 1, dy: 6 },
      snow_prop_vaso_planta: { file: '', w: 1, h: 1, dy: 6, build: () => snowCap(readPng(`${SRC}/rua/obj_15.png`), 39) },
      prop_mesa_terraco: { file: 'rua/mesa_terraco_2x1.png', w: 2, h: 1, aliases: seasonal('mesa_terraco', 'prop') },
      prop_abeto_natal: { file: 'rua/abeto_natal_1x2.png', w: 1, h: 2 },
      snow_monte_neve: { file: '', w: 1, h: 1, build: () => snowPile(71) },
      snow_prop_abeto_natal: { file: '', w: 1, h: 2, build: () => snowCap(readPng(`${SRC}/rua/abeto_natal_1x2.png`), 40, 2) },
      prop_caixa_gato_vazia: { file: 'rua/obj_0.png', w: 1, h: 1, dy: 6 },
      prop_caixa_gato_manta: { file: 'rua/obj_1.png', w: 1, h: 1, dy: 6 },
      prop_caixa_gato_olhos: { file: '', w: 1, h: 1, dy: 6, build: () => catEyes(readPng(`${SRC}/rua/obj_0.png`)) },
      snow_prop_caixa_gato_vazia: { file: '', w: 1, h: 1, dy: 6, build: () => snowCap(readPng(`${SRC}/rua/obj_0.png`), 41) },
      snow_prop_caixa_gato_manta: { file: '', w: 1, h: 1, dy: 6, build: () => snowCap(readPng(`${SRC}/rua/obj_1.png`), 42) },
      snow_prop_caixa_gato_olhos: { file: '', w: 1, h: 1, dy: 6, build: () => snowCap(readPng(`${SRC}/rua/obj_0.png`), 41) },
    },
  },
  {
    // Enfeites da estação na calçada (nomes novos): cada um troca de arte com a estação (trenó, hortênsia, cadeira de praia, folhas...).
    image: 'public/assets/env/street/tile_pixellab_rua_enfeites.png',
    pieces: 'data/tilesets/pixellab_rua_enfeites.json',
    columns: 8,
    auto: true,
    layout: {
      ...enfeite('a', 'sazonais/obj_11', 'sazonais/obj_2', 'sazonais/obj_4', 'sazonais/obj_6'),
      ...enfeite('b', 'obj_15', 'sazonais/obj_0', 'obj_8', 'sazonais/obj_7'),
      ...enfeite('c', 'obj_15', 'sazonais/obj_2', 'obj_15', 'sazonais/obj_8'),
      ...enfeite('d', 'obj_15', 'obj_15', 'sazonais/obj_3', 'sazonais/obj_5'),
    },
  },
  {
    // Quintal secreto: troca as peças antigas de mesmo tamanho (sebe, céu, grama, pedras, mesa, forno...).
    // Grama e pedras do quintal abandonado: secas por código (dryYard).
    image: 'public/assets/env/backyard/tile_pixellab_quintal.png',
    pieces: 'data/tilesets/pixellab_quintal.json',
    columns: 12,
    auto: true,
    layout: {
      yard_fundo_ceu_telhados: { file: '', w: 6, h: 2, build: () => compose(6 * TS, 2 * TS, [['quintal/fundo_skyline.png', 0, 0], ['quintal/fundo_skyline.png', 3 * TS, 0]]) },
      yard_sebe_topo: { file: '', w: 1, h: 1, build: () => seamlessCols(readPng(`${SRC}/quintal/sebe_fundo_3x1.png`)) },
      yard_sebe_meio_a: { file: '', w: 1, h: 1, build: () => seamlessCols(readPng(`${SRC}/quintal/sebe_fundo_3x1.png`)) },
      yard_sebe_meio_b: { file: '', w: 1, h: 1, build: () => seamlessCols(readPng(`${SRC}/quintal/sebe_fundo_3x1.png`)) },
      yard_sebe_base: { file: '', w: 1, h: 1, build: () => seamlessCols(readPng(`${SRC}/quintal/sebe_fundo_3x1.png`)) },
      yard_sebe_lateral: { file: '', w: 1, h: 1, build: () => seamlessRows(readPng(`${SRC}/quintal/sebe_lateral_1x3.png`), 20, 118) },
      yard_grama_a: { file: 'quintal/grama.png', w: 1, h: 1 },
      yard_grama_b: { file: 'quintal/grama.png', w: 1, h: 1 },
      yard_grama_c: { file: '', w: 1, h: 1, build: () => dryYard(readPng(`${SRC}/quintal/grama.png`), 3) },
      yard_pedra_a: { file: '', w: 1, h: 1, variants: 2, build: (v) => readPng(`${SRC}/quintal/${v ? 'pedras_b' : 'pedras_a'}.png`) },
      yard_pedra_b: { file: '', w: 1, h: 1, variants: 2, build: (v) => dryYard(readPng(`${SRC}/quintal/${v ? 'pedras_b' : 'pedras_a'}.png`), 5 + v) },
      yard_luzinhas_fio: { file: 'quintal/luzinhas_3x1.png', w: 3, h: 1 },
      yard_luminaria_parede_sebe: { file: 'quintal/obj_0.png', w: 1, h: 1 },
      yard_lampada_chao: { file: 'quintal/obj_2.png', w: 1, h: 1, dy: 4 },
      yard_vaso_arvore_a: { file: '', w: 1, h: 3, build: () => compose(TS, 3 * TS, [['quintal/vaso_arvore_a_1x2.png', 0, TS]]) },
      yard_vaso_arvore_b: { file: '', w: 1, h: 3, build: () => compose(TS, 3 * TS, [['quintal/vaso_arvore_b_1x2.png', 0, TS]]) },
      yard_vaso_baixo_flores: { file: 'quintal/obj_4.png', w: 1, h: 1, dy: 4 },
      yard_banquinho_ceramica: { file: 'quintal/obj_8.png', w: 1, h: 1, dy: 6 },
      yard_mesa_redonda_branca: { file: 'quintal/mesa_2x2.png', w: 2, h: 2 },
      yard_cadeira_vime: { file: 'quintal/cadeira_lado_dir.png', w: 1, h: 2, dy: 20 },
      yard_bancada_forno_pedra: { file: 'quintal/forno_2x2.png', w: 2, h: 2 },
    },
  },
  {
    // Jardim (quintal): a sujeira pesada da primeira vez (galhos e tora, que só o Tião tira), a muda de árvore e a grama
    // alta (itens do quintal) e a banca de plantas do mercado da vila. Uma imagem do PixelLab por peça (quintal/jardim/).
    image: 'public/assets/env/backyard/tile_pixellab_jardim.png',
    pieces: 'data/tilesets/pixellab_jardim.json',
    columns: 6,
    auto: true,
    layout: {
      dirt_galhos: { file: 'quintal/jardim/galhos.png', w: 1, h: 1, dy: 4 },
      dirt_tora: { file: 'quintal/jardim/tora.png', w: 2, h: 1, dy: 2 },
      yard_muda: { file: 'quintal/jardim/muda.png', w: 1, h: 1, dy: 2 },
      yard_grama_alta: { file: 'quintal/jardim/grama_alta.png', w: 1, h: 1 },
      // Grama baixa: a alta aparada (só os 24 px de baixo; a linha de corte leva o contorno escuro da própria grama).
      yard_grama_baixa: { file: '', w: 1, h: 1, build: () => mowedGrass(readPng(`${SRC}/quintal/jardim/grama_alta.png`), 24) },
      // Neve do inverno no quintal (por código), de vários jeitos: poças chatas (a textura da neve do chão, borda
      // irregular) de tamanhos diferentes e montinhos redondos com volume (topo claro, sombra azulada embaixo e no chão),
      // sozinhos, em dupla ou trio, grandes e pequenos. Montinho: [centro x, centro y, raio x, raio y] em px do tile.
      yard_neve_poca_a: { file: '', w: 1, h: 1, build: () => snowPuddle(TS, 11) },
      yard_neve_poca_b: { file: '', w: 1, h: 1, build: () => snowPuddle(TS, 29, 0.6, -8, 6) },
      yard_neve_poca_c: { file: '', w: 1, h: 1, build: () => snowMounds(TS, 47, [[32, 38, 15, 11]]) },
      yard_neve_poca_d: { file: '', w: 1, h: 1, build: () => snowMounds(TS, 83, [[24, 40, 11, 8], [43, 33, 7, 5]]) },
      yard_neve_monte_a: { file: '', w: 1, h: 1, build: () => snowMounds(TS, 13, [[32, 36, 21, 15]]) },
      yard_neve_monte_b: { file: '', w: 1, h: 1, build: () => snowMounds(TS, 17, [[18, 42, 7, 5], [34, 35, 9, 7], [47, 46, 6, 4]]) },
      yard_neve_monte_c: { file: '', w: 1, h: 1, build: () => snowMounds(TS, 19, [[36, 44, 6, 4]]) },
      yard_neve_monte_d: { file: '', w: 1, h: 1, build: () => snowPuddle(TS, 23, 0.75, 6, -2) },
      yard_neve_poca_larga: { file: '', w: 2, h: 1, build: () => snowMounds(2 * TS, 61, [[44, 38, 24, 12], [84, 43, 13, 8]]) },
      market_banca_plantas: { file: 'quintal/jardim/banca_plantas.png', w: 3, h: 1, dy: 2 },
    },
  },
  {
    // Mesas e bancadas (decisão 229): bancada de parede (frente e lados; a da direita é a da esquerda espelhada), mesas
    // altas (para tomar em pé) e mesas de altura normal maiores (redonda larga, quadrada, quadrada grande). Uma imagem do
    // PixelLab por peça (mesas/); dy encosta a base embaixo do tile.
    image: 'public/assets/objects/pixellab/tile_pixellab_mesas.png',
    pieces: 'data/tilesets/pixellab_mesas.json',
    columns: 8,
    auto: true,
    layout: {
      // Na parede: as mãos-francesas descem até perto do chão (a peça fica na última linha da parede).
      bar_ledge_front: { file: 'mesas/bancada_frente.png', w: 2, h: 1, dy: 8 },
      bar_ledge_left: { file: 'mesas/bancada_lado.png', w: 1, h: 2, dy: 4 },
      bar_ledge_right: { file: 'mesas/bancada_lado.png', w: 1, h: 2, dy: 4, mirror: true },
      table_tall_round: { file: 'mesas/mesa_alta_redonda.png', w: 1, h: 2, dy: 5 },
      table_tall_square: { file: 'mesas/mesa_alta_quadrada.png', w: 1, h: 2, dy: 12 },
      table_wide_oval: { file: 'mesas/mesa_redonda_larga.png', w: 2, h: 1, dy: 2 },
      table_square: { file: 'mesas/mesa_quadrada.png', w: 1, h: 1 },
      table_square_big: { file: 'mesas/mesa_quadrada_grande.png', w: 2, h: 2, dy: 5 },
    },
  },
  {
    // Quintal secreto: peças novas (sebe do fundo 3x1, pérgola com o forno, árvore, topiaria, bancos e cadeiras de lado...).
    image: 'public/assets/env/backyard/tile_pixellab_quintal_novos.png',
    pieces: 'data/tilesets/pixellab_quintal_novos.json',
    columns: 12,
    auto: true,
    layout: {
      pergola_forno: { file: '', w: 4, h: 3, build: () => pergolaForno() },
      arvore: { file: 'quintal/arvore_nova/arvore_3x4_v2.png', w: 3, h: 4, dy: 8 },
      topiaria: { file: 'quintal/topiaria_2x2.png', w: 2, h: 2, dy: 8 },
      dracena: { file: 'quintal/dracena_2x2.png', w: 2, h: 2, dy: 10 },
      cadeira_vime_esq: { file: 'quintal/cadeira_lado_esq.png', w: 1, h: 2, dy: 20 },
      espreguicadeira_lado: { file: 'quintal/espreguicadeira_lado.png', w: 1, h: 2, dy: 10 },
      espreguicadeira_lado_esp: { file: 'quintal/espreguicadeira_lado_esp.png', w: 1, h: 2, dy: 10 },
      banco_lado: { file: 'quintal/banco_lado_esq.png', w: 1, h: 2, dy: 6 },
      vaso_baixo_b: { file: 'quintal/obj_6.png', w: 1, h: 1, dy: 4 },
      vaso_baixo_c: { file: 'quintal/obj_5.png', w: 1, h: 1, dy: 4 },
      // O céu do quintal de cada estação, de dia e de noite (o de verão de dia é o yard_fundo_ceu_telhados; seasons.json tileVariants).
      fundo_ceu_telhados_spring: { file: '', w: 6, h: 2, build: () => compose(6 * TS, 2 * TS, [['quintal/fundo_skyline_spring_day.png', 0, 0], ['quintal/fundo_skyline_spring_day.png', 3 * TS, 0]]) },
      fundo_ceu_telhados_autumn: { file: '', w: 6, h: 2, build: () => compose(6 * TS, 2 * TS, [['quintal/fundo_skyline_autumn_day.png', 0, 0], ['quintal/fundo_skyline_autumn_day.png', 3 * TS, 0]]) },
      fundo_ceu_telhados_winter: { file: '', w: 6, h: 2, build: () => compose(6 * TS, 2 * TS, [['quintal/fundo_skyline_winter_day.png', 0, 0], ['quintal/fundo_skyline_winter_day.png', 3 * TS, 0]]) },
      fundo_ceu_telhados_summer_night: { file: '', w: 6, h: 2, build: () => compose(6 * TS, 2 * TS, [['quintal/fundo_skyline_summer_night.png', 0, 0], ['quintal/fundo_skyline_summer_night.png', 3 * TS, 0]]) },
      fundo_ceu_telhados_spring_night: { file: '', w: 6, h: 2, build: () => compose(6 * TS, 2 * TS, [['quintal/fundo_skyline_spring_night.png', 0, 0], ['quintal/fundo_skyline_spring_night.png', 3 * TS, 0]]) },
      fundo_ceu_telhados_autumn_night: { file: '', w: 6, h: 2, build: () => compose(6 * TS, 2 * TS, [['quintal/fundo_skyline_autumn_night.png', 0, 0], ['quintal/fundo_skyline_autumn_night.png', 3 * TS, 0]]) },
      fundo_ceu_telhados_winter_night: { file: '', w: 6, h: 2, build: () => compose(6 * TS, 2 * TS, [['quintal/fundo_skyline_winter_night.png', 0, 0], ['quintal/fundo_skyline_winter_night.png', 3 * TS, 0]]) },
    },
  },
  {
    // Cômodos do café (troca os provisórios desenhados por código): módulos do playground, cama, portas, mato e folhas.
    image: 'public/assets/interiors/cafe/tile_pixellab_comodos.png',
    pieces: 'data/tilesets/pixellab_comodos.json',
    columns: 8,
    auto: true,
    layout: {
      room_tunel: { file: 'comodos/tunel_2x1.png', w: 2, h: 1 },
      room_tora: { file: 'comodos/tora_2x1.png', w: 2, h: 1 },
      room_cama_quartinho: { file: 'comodos/cama_quartinho_2x1.png', w: 2, h: 1 },
      room_casinha: { file: 'louca_peixes/lote_B/obj_8.png', w: 1, h: 1, dy: 4 },
      room_cama_ao_sol: { file: 'louca_peixes/lote_B/obj_9.png', w: 1, h: 1, dy: 8 },
      room_mato: { file: 'louca_peixes/lote_B/obj_10.png', w: 1, h: 1, dy: 4 },
      room_folhas_secas: { file: 'fachadas/abandonado/obj_14.png', w: 1, h: 1 },
      room_parede_divisoria: { file: '', w: 1, h: 1, build: () => dividerWall() },
    },
  },
  {
    // Portas dos cômodos em 1x2 (portas sempre 1x2): nomes novos, a 1x1 antiga fica sem uso.
    image: 'public/assets/interiors/cafe/tile_pixellab_comodos_portas.png',
    pieces: 'data/tilesets/pixellab_comodos_portas.json',
    columns: 2,
    auto: true,
    layout: {
      room_porta_quarto: { file: '', w: 1, h: 2, dy: 6, build: () => tallDoor(11) },
      room_porta_quarto_cadeado: { file: '', w: 1, h: 2, dy: 6, build: () => tallDoor(12) },
    },
  },
  {
    // Inverno da veterinária (ela não tinha camada de neve): neve no telhado, guirlanda na porta e luzinhas no letreiro.
    image: 'public/assets/env/street/tile_pixellab_fachadas_inverno.png',
    pieces: 'data/tilesets/pixellab_fachadas_inverno.json',
    columns: 6,
    auto: true,
    layout: {
      snow_facade_veterinaria: { file: '', w: 6, h: 8, build: () => winterDeco(facadeSnow('veterinaria'), [['wreath', 249, 316], ['lights', 70, 296], ['lights', 170, 296]]) },
    },
  },
  {
    // Provisórios (ph_*, desenhados por código em scripts/art/placeholders.ts): a arte nova troca a imagem pelo nome.
    image: 'public/assets/objects/pixellab/tile_pixellab_provisorios.png',
    pieces: 'data/tilesets/pixellab_provisorios.json',
    columns: 8,
    auto: true,
    layout: {
      ph_litter_box: { file: 'provisorios/obj_0.png', w: 1, h: 1, dy: 8 },
      ph_poop: { file: '', w: 1, h: 1, build: () => poopOnly() },
      ph_footprints: { file: 'provisorios/obj_2.png', w: 1, h: 1 },
      ph_fair_sign: { file: '', w: 1, h: 1, dy: 6, build: () => tinyText(readPng(`${SRC}/provisorios/obj_4.png`), ['FECH', 'ADO'], 29, 22) },
      ph_fair_bunting: { file: 'rua/sazonais/obj_1.png', w: 1, h: 1 },
      ph_fair_balloons: { file: 'provisorios/obj_5.png', w: 1, h: 1, dy: 6 },
      ph_fair_table: { file: '', w: 1, h: 1, dy: 4, build: () => heartSign(readPng(`${SRC}/provisorios/obj_6.png`), 28, 20) },
      // Armário da cozinha (despensa), 1x2: gerado no PixelLab com a estante do café como âncora (base encostada embaixo).
      ph_pantry_cabinet: { file: 'provisorios/pantry_cabinet.png', w: 1, h: 2 },
      // Porão (no lugar do quartinho): parede de pedra e piso de lajotas (tiles sem emenda) e a escadinha vista de cima,
      // 2x1, descendo para a direita (do salão para o porão). Gerados no PixelLab com a estante do café como âncora.
      ph_basement_wall: { file: 'provisorios/basement_wall.png', w: 1, h: 1 },
      ph_basement_floor: { file: 'provisorios/basement_floor.png', w: 1, h: 1 },
      ph_basement_stairs: { file: 'provisorios/basement_stairs.png', w: 2, h: 1 },
      // Ponto de montar a feira no quintal: caixotes empilhados com um pano xadrez.
      ph_fair_setup: { file: 'provisorios/fair_setup_crates.png', w: 1, h: 1, dy: 1 },
      // Janela do café com a cortina aberta (par da fechada, `window`): a cortina abre pela ação na janela.
      ph_window_open: { file: '02_cafe_2/janela_aberta_128.png', w: 2, h: 2, recolor: { from: PINK, hue: 38, sat: 0.45, light: 0.04 } },
      // A mesma, com galhos tapando a vista: antes da limpeza pesada do quintal (curtainOvergrown no mapa).
      ph_window_branches: { file: '02_cafe_2/janela_aberta_galhos_128.png', w: 2, h: 2, recolor: { from: PINK, hue: 38, sat: 0.45, light: 0.04 } },
      // Porta dos fundos (do salão para o quintal), 1x2: a porta de madeira guardada na reserva.
      ph_back_door: { file: 'reserva/porta_madeira_64x128.png', w: 1, h: 2 },
      // Lote de 6 peças (decisão 187), geradas sobre a imagem antiga de 32 px ampliada (âncora de tamanho):
      // a tralha do porão (2x1: um lençol jogado no chão, gerado do zero), o cadeado da porta trancada e
      // as pegadas na neve da rua.
      dirt_lencol_sobre_movel: { file: 'lote_halloween/lencol_chao.png', w: 2, h: 1 },
      ph_padlock: { file: 'lote_pecas6/cadeado.png', w: 1, h: 1 },
      prop_pegadas: { file: 'lote_pecas6/pegadas.png', w: 1, h: 1 },
    },
  },
  {
    // Peças novas das pendências de dezembro (nomes que não existiam): a foto do seu Antônio com os gatos (parede).
    image: 'public/assets/objects/pixellab/tile_pixellab_pendentes.png',
    pieces: 'data/tilesets/pixellab_pendentes.json',
    columns: 4,
    auto: true,
    layout: {
      decor_foto_antonio: { file: 'pendentes_dez/foto_antonio.png', w: 1, h: 1, dy: 1 },
    },
  },
  {
    // Ponto de ônibus e inauguração (cartaz e fita): trocam os provisórios ph_* de placeholders_extra.
    image: 'public/assets/objects/pixellab/tile_pixellab_inauguracao.png',
    pieces: 'data/tilesets/pixellab_inauguracao.json',
    columns: 4,
    auto: true,
    layout: {
      bus_stop: { file: 'lote_inauguracao/ponto_onibus.png', w: 1, h: 2 },
      opening_poster: { file: 'lote_inauguracao/cartaz.png', w: 1, h: 1, aliases: ['opening_poster_post'] },
      opening_ribbon: { file: 'lote_inauguracao/fita.png', w: 3, h: 1 },
    },
  },
  {
    // Montar a feira (fase 4f), gerados no PixelLab: cercadinho 2x2, cartaz 'adote' (edição da placa da feira) e mesa
    // de petiscos. Nomes novos fair_* (data/fair_setup.json).
    image: 'public/assets/objects/pixellab/tile_pixellab_feira.png',
    pieces: 'data/tilesets/pixellab_feira.json',
    columns: 4,
    auto: true,
    layout: {
      pen: { file: 'provisorios/fair_pen.png', w: 2, h: 2 },
      poster: { file: 'provisorios/fair_poster.png', w: 1, h: 1 },
      treats: { file: 'provisorios/fair_treats.png', w: 1, h: 1 },
    },
  },
  {
    // Beco e pracinha (scripts/map-rua-extra.ts), gerados no PixelLab no estilo da rua: o muro de tijolos (topo, meio e
    // rodapé recortados da tira 64x192), a caçamba, a porta dos fundos, o varal e o chafariz da praça.
    image: 'public/assets/env/street/tile_pixellab_beco.png',
    pieces: 'data/tilesets/pixellab_beco.json',
    columns: 8,
    auto: true,
    layout: {
      // O topo do muro por estação (beco_ muda com a estação no beco): com neve no inverno (o nome sem prefixo).
      beco_muro_topo: { file: '', w: 1, h: 1, build: () => withSnow(wallTile(readPng(`${SRC}/beco/muro.png`), 0), 66, 9) },
      spring_beco_muro_topo: {
        file: '', w: 1, h: 1, build: () => wallTile(readPng(`${SRC}/beco/muro.png`), 0), aliases: ['summer_beco_muro_topo', 'autumn_beco_muro_topo'],
      },
      beco_muro_meio: { file: '', w: 1, h: 1, build: () => wallTile(readPng(`${SRC}/beco/muro.png`), TS) },
      beco_muro_base: { file: '', w: 1, h: 1, build: () => wallTile(readPng(`${SRC}/beco/muro.png`), 2 * TS) },
      beco_cacamba: { file: 'beco/cacamba.png', w: 2, h: 2 },
      beco_porta: { file: 'beco/porta.png', w: 1, h: 2 },
      beco_varal: { file: '', w: 3, h: 1, build: () => wallClothesline() },
      // O caixote fechado (no estilo dos da entrada do beco) e o monte de sacos de lixo.
      beco_caixote_frente: { file: 'beco/caixote_frente.png', w: 1, h: 1 },
      beco_sacos_lixo: { file: 'beco/sacos_lixo.png', w: 1, h: 1 },
      // A praça cheia (PixelLab, assets/_pixellab/praca): o desenho recortado no tamanho em tiles, centrado e no chão.
      praca_chafariz: { file: '', w: 3, h: 3, build: () => snug('praca/chafariz.png', 3, 3) },
      praca_coreto: { file: '', w: 2, h: 3, build: () => snug('praca/coreto.png', 2, 3) },
      praca_hotdog: { file: '', w: 2, h: 3, build: () => snug('praca/hotdog.png', 2, 3) },
      praca_banca: { file: '', w: 2, h: 3, build: () => snug('praca/banca.png', 2, 3) },
      praca_pipoca: { file: '', w: 2, h: 2, build: () => snug('praca/pipoca.png', 2, 2) },
      praca_balanco: { file: '', w: 3, h: 2, build: () => snug('praca/balanco.png', 3, 2) },
      praca_escorregador: { file: '', w: 2, h: 2, build: () => snug('praca/escorregador.png', 2, 2) },
      // 3 de largura (o desenho no meio) para ficar no eixo do chafariz.
      praca_canteiro: { file: '', w: 3, h: 2, build: () => snug('praca/canteiro.png', 3, 2) },
      praca_bebedouro: { file: '', w: 1, h: 2, build: () => snug('praca/bebedouro.png', 1, 2) },
      // Árvores na terra, de 4 jeitos. A arte é a do verão; as outras estações trocam a cor da copa por código
      // (prop_ muda com a estação na praça: o nome sem prefixo é o inverno, com neve por cima). Cada jeito tem 3 cores
      // de primavera e outono (rosa/laranja, amarela/vermelha, verde/amarela); a fina é sempre verde (cipreste).
      ...parkTrees('grande', 3, 3),
      ...parkTrees('media', 2, 3),
      ...parkTrees('jovem', 1, 1),
      ...parkTree('fina', 1, 3, '', null, null),
      // As entradas na rua (depois da clínica), no ângulo das fachadas (scripts/art/facades.ts): a do beco e a da praça.
      facade_beco: { file: '', w: 4, h: 8, build: () => alleyFront(), aliases: seasonal('beco') },
      facade_praca: { file: '', w: 4, h: 8, build: () => parkFront(), aliases: ['summer_facade_praca'] },
      // Primavera e outono: as copas das árvores da praça (cerejeiras rosa; laranja no outono). A sebe fica verde.
      spring_facade_praca: { file: '', w: 4, h: 8, build: () => tintCanopy(parkFront(), { from: [60, 92], hue: 338, sat: 0.85, light: 0.16 }) },
      autumn_facade_praca: { file: '', w: 4, h: 8, build: () => tintCanopy(parkFront(), [{ from: [60, 92], hue: 26, sat: 1.35, light: 0.03 }, { from: [92, 180], hue: 40, sat: 1.3, light: 0 }]) },
      // Inverno: a neve por cima, pelo contorno de cima (muros, copas e o portal), como nas outras fachadas.
      snow_facade_beco: { file: '', w: 4, h: 8, build: () => alleySnow() },
      snow_facade_praca: { file: '', w: 4, h: 8, build: () => winterDeco(parkSnow(), [['wreath', 128, 332]]) },
      // Enfeites dos encontros da estação na praça (assets/_pixellab/encontros): a toalha com a cesta do piquenique,
      // o carrinho e o varal de luzinhas da noite do sorvete. Só aparecem no encontro (festive.json: gatherings.decor).
      praca_picnic_toalha: { file: '', w: 3, h: 2, build: () => snug('encontros/picnic_toalha_cesta_192x128.png', 3, 2) },
      praca_carrinho_sorvete: { file: '', w: 2, h: 2, build: () => snug('encontros/carrinho_sorvete_128x128.png', 2, 2) },
      praca_varal_luzes: { file: '', w: 2, h: 1, build: () => snug('encontros/varal_luzinhas_128x64.png', 2, 1) },
    },
  },
  {
    // Upgrades dos gatos (gerados no PixelLab, automaticos/): pote de ração e caixa de areia automáticos e a caixa pet. Nomes pet_*.
    image: 'public/assets/objects/pixellab/tile_pixellab_pet.png',
    pieces: 'data/tilesets/pixellab_pet.json',
    columns: 2,
    auto: true,
    layout: {
      auto_feeder: { file: 'automaticos/comedouro_automatico.png', w: 1, h: 1 },
      auto_litter: { file: 'automaticos/caixa_areia_automatica.png', w: 1, h: 1 },
      // Coisas de gato aprovadas nos pedidos 04 a 06 e o ícone da caixa de areia (icones/loja), à venda na aba Pet.
      novelo_rosa: { file: '05_06_cafe/obj_5.png', w: 1, h: 1 },
      novelo_verde: { file: '05_06_cafe/obj_6.png', w: 1, h: 1 },
      novelo_creme: { file: '05_06_cafe/obj_7.png', w: 1, h: 1 },
      novelo_lilas: { file: '05_06_cafe/obj_15.png', w: 1, h: 1 },
      cesta_novelos: { file: '05_06_cafe/obj_14.png', w: 1, h: 1 },
      almofada_capitone: { file: '04_cafe_4/obj_6.png', w: 1, h: 1 },
      caixa_areia_verde: { file: 'icones/loja/obj_1.png', w: 1, h: 1 },
      // Caixa pet (baú dos itens dos gatos, 8 espaços): gerada em 2026-11-10, Pro Flash 64x64 com o pote como âncora.
      box: { file: 'automaticos/caixa_pet.png', w: 1, h: 1 },
      // Vieram junto na geração do robô aspirador (robo_aspirador/), à venda na aba Pet: toquinha e arranhador de papelão.
      toquinha: { file: 'robo_aspirador/toquinha.png', w: 1, h: 1 },
      arranhador_papelao: { file: 'robo_aspirador/arranhador_papelao.png', w: 1, h: 1 },
      // Plaquinha do CatPay da vaquinha da CED (em cima do balcão): Pro Flash 64x64 com o pote como âncora (2026-11-17).
      placa_catpay: { file: 'automaticos/placa_catpay.png', w: 1, h: 1 },
    },
  },
  {
    // Praça do mini game Confiança do gato (praca/): tilesets de transição grama -> calçada de pedregulhos do PixelLab
    // (Wang por cantos, 2 variações da borda). Nomes praca_<v>_<NW><NE><SW><SE>, com g = grama e p = pedregulho.
    image: 'public/assets/env/praca/tile_pixellab_praca.png',
    pieces: 'data/tilesets/pixellab_praca.json',
    columns: 8,
    auto: true,
    layout: { ...wangPieces('v2'), ...wangPieces('v3') },
  },
  {
    // O chão da pracinha da rua por estação (parque_<v>_<cantos>, scripts/map-rua-extra.ts): neve cobrindo tudo no inverno (tileset
    // de transição praca/transicao_neve do PixelLab) e a grama de sempre nas outras estações.
    image: 'public/assets/env/praca/tile_pixellab_parque.png',
    pieces: 'data/tilesets/pixellab_parque.json',
    columns: 8,
    auto: true,
    layout: {
      ...parkFloor(),
      // O chão do beco por estação (beco_ muda com a estação no beco): coberto de neve no inverno (o tile de neve da
      // praça, a 2ª espelhada); nas outras estações, paralelepípedos como os da entrada do beco na rua (por código).
      beco_chao_a: { file: '', w: 1, h: 1, build: () => snowFloor() },
      beco_chao_b: { file: '', w: 1, h: 1, build: () => snowFloor(), mirror: true },
      spring_beco_chao_a: { file: '', w: 1, h: 1, build: () => cobbles(71), aliases: ['summer_beco_chao_a', 'autumn_beco_chao_a'] },
      spring_beco_chao_b: { file: '', w: 1, h: 1, build: () => cobbles(72), aliases: ['summer_beco_chao_b', 'autumn_beco_chao_b'] },
    },
  },
  {
    // A neve do inverno por cima das coisas da pracinha (overlay dos objetos, some fora do inverno): o contorno de cima
    // de cada peça (telhados do coreto e da banca, guarda-sol, canteiros, vasos, brinquedos), por código. E a sebe do
    // fundo por estação (parque_sebe_topo: com neve no inverno, a de sempre nas outras).
    image: 'public/assets/env/praca/tile_pixellab_praca_neve.png',
    pieces: 'data/tilesets/pixellab_praca_neve.json',
    columns: 8,
    auto: true,
    layout: {
      snow_praca_chafariz: { file: '', w: 3, h: 3, build: () => snowTop(snug('praca/chafariz.png', 3, 3), 51, 8) },
      snow_praca_coreto: { file: '', w: 2, h: 3, build: () => snowTop(snug('praca/coreto.png', 2, 3), 52, 14) },
      snow_praca_hotdog: { file: '', w: 2, h: 3, build: () => snowTop(snug('praca/hotdog.png', 2, 3), 53, 10) },
      snow_praca_banca: { file: '', w: 2, h: 3, build: () => snowTop(snug('praca/banca.png', 2, 3), 54, 14) },
      snow_praca_pipoca: { file: '', w: 2, h: 2, build: () => snowTop(snug('praca/pipoca.png', 2, 2), 55, 10) },
      snow_praca_balanco: { file: '', w: 3, h: 2, build: () => snowTop(snug('praca/balanco.png', 3, 2), 56, 4) },
      snow_praca_escorregador: { file: '', w: 2, h: 2, build: () => snowTop(snug('praca/escorregador.png', 2, 2), 57, 6) },
      snow_praca_canteiro: { file: '', w: 3, h: 2, build: () => snowPlanter(snug('praca/canteiro.png', 3, 2)) },
      snow_praca_bebedouro: { file: '', w: 1, h: 2, build: () => snowTop(snug('praca/bebedouro.png', 1, 2), 59, 5) },
      snow_praca_banco: { file: '', w: 2, h: 2, build: () => snowTop(benchArt(), 63, 6) },
      snow_praca_poste: { file: '', w: 2, h: 4, build: () => snowTop(posteArt(), 64, 4) },
      snow_praca_lixeira: { file: '', w: 1, h: 1, dy: 4, build: () => snowTop(readPng(`${SRC}/rua/obj_5.png`), 65, 6) },
      // O beco (map.alley): a caçamba e as portas dos fundos.
      snow_beco_cacamba: { file: '', w: 2, h: 2, build: () => snowTop(readPng(`${SRC}/beco/cacamba.png`), 67, 10) },
      snow_beco_caixote_frente: { file: '', w: 1, h: 1, build: () => snowTop(readPng(`${SRC}/beco/caixote_frente.png`), 68, 7) },
      snow_beco_sacos_lixo: { file: '', w: 1, h: 1, build: () => snowTop(readPng(`${SRC}/beco/sacos_lixo.png`), 69, 5) },
      snow_yard_vaso_baixo_flores: { file: '', w: 1, h: 1, dy: 4, build: () => snowTop(readPng(`${SRC}/quintal/obj_4.png`), 60, 12) },
      snow_decor_floreira: { file: '', w: 1, h: 1, dy: 6, build: () => snowTop(readPng(`${SRC}/provisorios/obj_10.png`), 61, 10) },
      parque_sebe_topo: { file: '', w: 1, h: 1, build: () => withSnow(seamlessCols(readPng(`${SRC}/quintal/sebe_fundo_3x1.png`)), 62, 12) },
      // A sebe lateral do quintal no inverno: uma faixa de neve ao longo da face de cima (o lado esquerdo, claro).
      yard_sebe_lateral_neve: { file: '', w: 1, h: 1, build: () => withSideSnow(seamlessRows(readPng(`${SRC}/quintal/sebe_lateral_1x3.png`), 20, 118), 77, 11) },
      spring_parque_sebe_topo: {
        file: '', w: 1, h: 1, build: () => seamlessCols(readPng(`${SRC}/quintal/sebe_fundo_3x1.png`)), aliases: ['summer_parque_sebe_topo', 'autumn_parque_sebe_topo'],
      },
    },
  },
  {
    // Eletrodomésticos de piso (gerados no PixelLab, cafe_equip/): a lava-louças. Nomes eletro_*.
    image: 'public/assets/objects/pixellab/tile_pixellab_eletro.png',
    pieces: 'data/tilesets/pixellab_eletro.json',
    columns: 4,
    auto: true,
    layout: {
      lava_loucas: { file: 'cafe_equip/lava_loucas.png', w: 1, h: 1 },
      // Robô aspirador (robo_aspirador/): a base de carregar (o item; base.png é o frame_3 com o desenho encostado no
      // alto da célula, junto da parede). O robô (80 px) é uma imagem à parte, copiada no fim deste arquivo.
      robo_base: { file: 'robo_aspirador/base.png', w: 1, h: 1 },
    },
  },
  {
    // Decorações do quarto (porão reformado), geradas no PixelLab (quarto/): nomes novos quarto_*.
    image: 'public/assets/objects/pixellab/tile_pixellab_quarto.png',
    pieces: 'data/tilesets/pixellab_quarto.json',
    columns: 8,
    auto: true,
    layout: {
      criado_madeira: { file: 'quarto/criado_madeira_1x1.png', w: 1, h: 1, dy: 6 },
      criado_creme: { file: 'quarto/criado_creme_1x1.png', w: 1, h: 1, dy: 6 },
      bau: { file: 'quarto/bau_1x1.png', w: 1, h: 1, dy: 8 },
      pufe_rosa: { file: 'quarto/pufe_rosa_1x1.png', w: 1, h: 1, dy: 5 },
      pufe_salvia: { file: 'quarto/pufe_salvia_1x1.png', w: 1, h: 1, dy: 5 },
      cesto_roupa: { file: 'quarto/cesto_roupa_1x1.png', w: 1, h: 1, dy: 6 },
      mesinha_lateral: { file: 'quarto/mesinha_lateral_1x1.png', w: 1, h: 1, dy: 6 },
      poltrona: { file: 'quarto/poltrona_1x1.png', w: 1, h: 1, dy: 2 },
      espelho: { file: 'quarto/espelho_1x1.png', w: 1, h: 1 },
      quadro_montanha: { file: 'quarto/quadro_montanha_1x1.png', w: 1, h: 1 },
      quadro_flores: { file: 'quarto/quadro_flores_1x1.png', w: 1, h: 1 },
      quadro_lua: { file: 'quarto/quadro_lua_1x1.png', w: 1, h: 1 },
      luzinhas: { file: 'quarto/luzinhas_parede_1x1.png', w: 1, h: 1 },
      relogio: { file: 'quarto/relogio_parede_1x1.png', w: 1, h: 1 },
      prateleira: { file: 'quarto/prateleira_parede_1x1.png', w: 1, h: 1 },
      porta_retrato: { file: 'quarto/porta_retrato_pata_1x1.png', w: 1, h: 1 },
      guarda_roupa: { file: 'quarto/guarda_roupa_largo_2x2.png', w: 2, h: 2, dy: 8 },
      comoda: { file: 'quarto/comoda_2x1.png', w: 2, h: 1, dy: 2 },
      escrivaninha: { file: 'quarto/escrivaninha_2x1.png', w: 2, h: 1, dy: 1 },
      luminaria: { file: 'quarto/luminaria_chao_1x2.png', w: 1, h: 2, dy: 2 },
      cabideiro: { file: 'quarto/cabideiro_1x2.png', w: 1, h: 2 },
      tapete_redondo: { file: 'quarto/tapete_redondo_2x2.png', w: 2, h: 2 },
    },
  },
  {
    // Decoração extra à venda no catálogo (sobras do lote dos provisórios): nomes novos decor_*.
    image: 'public/assets/objects/pixellab/tile_pixellab_decor.png',
    pieces: 'data/tilesets/pixellab_decor.json',
    columns: 6,
    auto: true,
    layout: {
      floreira: { file: 'provisorios/obj_10.png', w: 1, h: 1, dy: 6 },
      vaso_folhagem: { file: 'provisorios/obj_11.png', w: 1, h: 1, dy: 4 },
      regador: { file: 'provisorios/obj_12.png', w: 1, h: 1, dy: 8 },
      cesta_piquenique: { file: 'provisorios/obj_13.png', w: 1, h: 1, dy: 6 },
      lampiao: { file: 'provisorios/obj_14.png', w: 1, h: 1, dy: 4 },
      livros: { file: 'provisorios/obj_15.png', w: 1, h: 1, dy: 8 },
      obra_fita: { file: '', w: 1, h: 1, build: () => tapeBarrier() },
      // Cone da obra (PixelLab, Pro Flash 64x64 com o pote do lote 01 como âncora).
      obra_cone: { file: 'obra/cone_1x1.png', w: 1, h: 1, dy: 3 },
      // Decoração aprovada nos pedidos 02 a 06 e no mercado, à venda no Market (aba Decor; os expositores e o pote vão no balcão).
      planta_alta_b: { file: '02_cafe_2/planta_alta_b.png', w: 1, h: 2 },
      planta_alta_c: { file: '02_cafe_2/planta_alta_c.png', w: 1, h: 2 },
      cacto_bola: { file: '03_cafe_3/obj_0.png', w: 1, h: 1 },
      cacto_bracos: { file: '03_cafe_3/obj_1.png', w: 1, h: 1 },
      pendente_jiboia: { file: '05_06_cafe/obj_0.png', w: 1, h: 1 },
      pendente_perolas: { file: '05_06_cafe/obj_2.png', w: 1, h: 1 },
      pendente_hera: { file: '05_06_cafe/obj_8.png', w: 1, h: 1 },
      pendente_clorofito: { file: '05_06_cafe/obj_9.png', w: 1, h: 1 },
      pendente_coracao: { file: '05_06_cafe/obj_10.png', w: 1, h: 1 },
      vaso_suculenta: { file: '05_06_cafe/obj_3.png', w: 1, h: 1 },
      vaso_lirio: { file: '05_06_cafe/obj_11.png', w: 1, h: 1 },
      vaso_tulipas: { file: '04_cafe_4/obj_10.png', w: 1, h: 1 },
      vaso_lavanda: { file: '04_cafe_4/obj_11.png', w: 1, h: 1 },
      quadro_patinhas: { file: '05_06_cafe/obj_4.png', w: 1, h: 1 },
      quadro_coracao: { file: '05_06_cafe/obj_12.png', w: 1, h: 1 },
      quadro_gato: { file: '04_cafe_4/obj_15.png', w: 1, h: 1 },
      capacho_gato: { file: '04_cafe_4/obj_8.png', w: 1, h: 1 },
      tapete_b: { file: '01_cafe_1/tapete_b_192x128.png', w: 3, h: 2 },
      lousa_b: { file: '03_cafe_3/lousa_b.png', w: 2, h: 1 },
      lousa_c: { file: '03_cafe_3/lousa_c.png', w: 2, h: 1 },
      vitrine_vazia: { file: '03_cafe_3/vitrine_vazia_128x64.png', w: 2, h: 1 },
      geladeira_bebidas: { file: 'mercado_A/geladeira_bebidas.png', w: 1, h: 2 },
      expositor_a: { file: '03_cafe_3/obj_5.png', w: 1, h: 1 },
      expositor_b: { file: '03_cafe_3/obj_6.png', w: 1, h: 1 },
      expositor_c: { file: '03_cafe_3/obj_7.png', w: 1, h: 1 },
      pote_biscoitos: { file: '04_cafe_4/obj_1.png', w: 1, h: 1 },
      // Natal (pedido 09): enfeites de parede, de balcão e a poinsétia; à venda só no inverno.
      natal_guirlanda: { file: '09_natal/guirlanda.png', w: 1, h: 1 },
      natal_luzinhas: { file: '09_natal/luzinhas.png', w: 1, h: 1 },
      natal_meia: { file: '09_natal/meia_natal.png', w: 1, h: 1 },
      natal_poinsetia: { file: '09_natal/poinsetia.png', w: 1, h: 1 },
      natal_caneca: { file: '09_natal/caneca_natal.png', w: 1, h: 1 },
      natal_globo_gato: { file: '09_natal/globo_neve_gato.png', w: 1, h: 1 },
      natal_vela: { file: '09_natal/vela_natal.png', w: 1, h: 1 },
      natal_globo_cafe: { file: '09_natal/globo_neve_cafe.png', w: 1, h: 1 },
      // Poltronas do salão (4 modelos, Pro Flash 64x64 com a poltrona do quartinho como estilo; decisão 188).
      poltrona_menta: { file: 'lote_halloween/poltrona_menta.png', w: 1, h: 1 },
      poltrona_rosa: { file: 'lote_halloween/poltrona_rosa.png', w: 1, h: 1 },
      poltrona_lilas: { file: 'lote_halloween/poltrona_lilas.png', w: 1, h: 1 },
      poltrona_creme: { file: 'lote_halloween/poltrona_creme.png', w: 1, h: 1 },
      // Halloween (outono; enfeites de Natal como estilo): voltam para a caixa no fim do outono.
      hw_abobora: { file: 'lote_halloween/hw_abobora.png', w: 1, h: 1 },
      hw_abobrinhas: { file: 'lote_halloween/hw_abobrinhas.png', w: 1, h: 1 },
      hw_guirlanda: { file: 'lote_halloween/hw_guirlanda.png', w: 1, h: 1 },
      hw_morcegos: { file: 'lote_halloween/hw_morcegos.png', w: 1, h: 1 },
      hw_teia: { file: 'lote_halloween/hw_teia.png', w: 1, h: 1 },
      hw_fantasma: { file: 'lote_halloween/hw_fantasma.png', w: 1, h: 1 },
      hw_caldeirao: { file: 'lote_halloween/hw_caldeirao.png', w: 1, h: 1 },
      hw_lanterna: { file: 'lote_halloween/hw_lanterna.png', w: 1, h: 1 },
      hw_chapeu: { file: 'lote_halloween/hw_chapeu.png', w: 1, h: 1 },
      hw_espantalho: { file: 'lote_halloween/hw_espantalho.png', w: 1, h: 2 },
    },
  },
  {
    // Plantas naturais (sem vaso) e árvores altas em canteiro redondo (PixelLab, assets/_pixellab/natureza; decisão 349), para
    // a rua e a praça: prop_ muda com a estação. A arte é a do verão; as outras saem dela por código.
    image: 'public/assets/env/street/tile_pixellab_natureza.png',
    pieces: 'data/tilesets/pixellab_natureza.json',
    columns: 12,
    auto: true,
    layout: { ...naturePieces() },
  },
  {
    // Árvores de rua, da altura das casas (PixelLab, assets/_pixellab/arvores_rua; decisão 351): tronco fino, copa
    // torta e canteiro justo. O pé fica no meio da peça, na célula da `base` (data/tilesets.json).
    image: 'public/assets/env/street/tile_pixellab_arvores_rua.png',
    pieces: 'data/tilesets/pixellab_arvores_rua.json',
    columns: 20,
    auto: true,
    layout: { ...streetTrees() },
  },
  {
    // Gramado (PixelLab, assets/_pixellab/gramado; decisão 352): um pedaço de 4 x 4 que se repete sem emenda. O jogo
    // só usa o desenho; a cor vem da grama de cada estação (core/scenery.ts: lawnField).
    image: 'public/assets/env/street/tile_pixellab_gramado.png',
    pieces: 'data/tilesets/pixellab_gramado.json',
    columns: 4,
    auto: true,
    layout: { ground_gramado: { file: 'gramado/gramado.png', w: 4, h: 4 } },
  },
];

/**
 * Mural de pedidos do mercado (3x1): a moldura da lousa do café, com o fundo limpo
 * (sem os desenhos de café) e papéis de pedido pregados.
 */
/** Peça de perfil (vista de lado do PixelLab, quadro grande): recorta o desenho e encosta na parede (à direita com
 * `right`) com a base no fim de um quadro de 1x2. */
function sideProfile(file: string, right: boolean, tiles = 2): PNG {
  const src = readPng(`${SRC}/${file}`);
  let t = src.height, b = 0, l = src.width, r = 0;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (src.data[(y * src.width + x) * 4 + 3]! > 20) { t = Math.min(t, y); b = Math.max(b, y); l = Math.min(l, x); r = Math.max(r, x); }
  }
  const art = cropPng(src, l, t, r - l + 1, b - t + 1);
  const out = blank(TS, tiles * TS);
  PNG.bitblt(art, out, 0, 0, art.width, art.height, right ? TS - art.width : 0, tiles * TS - art.height);
  return out;
}

/** Item de 1 tile com a base no chão: recorta o desenho e encosta no fim do quadro, centrado (as sobras do PixelLab
 * variam de item para item). */
function grounded(file: string, wTiles = 1, hTiles = 1): PNG {
  const src = readPng(`${SRC}/${file}`);
  let t = src.height, b = 0, l = src.width, r = 0;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (src.data[(y * src.width + x) * 4 + 3]! > 20) { t = Math.min(t, y); b = Math.max(b, y); l = Math.min(l, x); r = Math.max(r, x); }
  }
  const art = cropPng(src, l, t, r - l + 1, b - t + 1);
  const W = wTiles * TS;
  const H = hTiles * TS;
  const out = blank(W, H);
  PNG.bitblt(art, out, 0, 0, Math.min(art.width, W), Math.min(art.height, H), Math.max(0, Math.floor((W - art.width) / 2)), Math.max(0, H - 2 - art.height));
  return out;
}

/** Bancas de perfil emendadas numa peça só: `count` bancas alternando `files`, cada uma `step` pixels abaixo da anterior
 * (a de baixo, mais perto da câmera, por cima), encostadas na parede (à direita com `right`), num quadro de 1x2. */
function binRun(files: string[], count: number, step: number, right: boolean, tiles = 2): PNG {
  const arts = files.map((f) => {
    const src = readPng(`${SRC}/${f}`);
    let t = src.height, b = 0, l = src.width, r = 0;
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      if (src.data[(y * src.width + x) * 4 + 3]! > 20) { t = Math.min(t, y); b = Math.max(b, y); l = Math.min(l, x); r = Math.max(r, x); }
    }
    return cropPng(src, l, t, r - l + 1, b - t + 1);
  });
  const tallest = Math.max(...arts.map((a) => a.height));
  const height = (count - 1) * step + tallest;
  const out = blank(TS, tiles * TS);
  const y0 = tiles * TS - height;
  for (let i = 0; i < count; i++) {
    const art = arts[i % arts.length]!;
    const oy = y0 + i * step + (tallest - art.height);
    // Mais largo que o tile: sobra do lado da parede (o fundo da banca encosta nela e fica atrás da faixa da parede).
    const ox = right ? 0 : TS - art.width;
    for (let y = 0; y < art.height; y++) for (let x = 0; x < art.width; x++) {
      const si = (y * art.width + x) * 4;
      if (art.data[si + 3]! < 20 || ox + x < 0 || ox + x >= TS) continue;
      const di = ((oy + y) * TS + ox + x) * 4;
      for (let c = 0; c < 4; c++) out.data[di + c] = art.data[si + c]!;
    }
  }
  return out;
}

/** Parede do lado vista de cima: o topo da parede numa faixa na borda de dentro do tile (parede da direita com `right`), o resto vazio. */
function sideWall(right: boolean): PNG {
  const png = blank(TS, TS);
  let seed = 83;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < TS; y++) for (let i = 0; i < 18; i++) {
    const rgb: [number, number, number] = i < 3 || i === 17 ? [109, 68, 57] : i >= 14 ? [190, 133, 86] : rnd() < 0.06 ? [214, 188, 152] : [222, 197, 161];
    // A faixa fica na borda de dentro (a que dá para o salão): a sombra da parede encosta nela.
    plot(png, right ? 17 - i : TS - 18 + i, y, rgb);
  }
  return png;
}

/** Troca cores exatas ("rrggbb" -> "rrggbb"): tira o brilho que repete em grade num piso. */
function remapColors(png: PNG, map: Record<string, string>): PNG {
  const hex = (i: number) => [0, 1, 2].map((c) => png.data[i + c]!.toString(16).padStart(2, '0')).join('');
  for (let i = 0; i < png.data.length; i += 4) {
    const to = map[hex(i)];
    if (to) for (let c = 0; c < 3; c++) png.data[i + c] = parseInt(to.slice(c * 2, c * 2 + 2), 16);
  }
  return png;
}

function jobBoard(): PNG {
  const lousa = readPng(`${SRC}/03_cafe_3/lousa_a.png`);
  const green: [number, number, number] = [57, 66, 57];
  for (let y = 14; y <= 52; y++) for (let x = 15; x <= 112; x++) plot(lousa, x, y, green);
  const paper: [number, number, number] = [244, 232, 204], edge: [number, number, number] = [98, 49, 25], ink: [number, number, number] = [176, 150, 118];
  const pins: [number, number, number][] = [[201, 84, 72], [96, 138, 170], [214, 170, 72], [201, 84, 72], [120, 156, 100]];
  ([[22, 19, 16, 22], [42, 23, 18, 20], [64, 18, 16, 24], [84, 22, 18, 21]] as const).forEach(([x0, y0, w, h], k) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      plot(lousa, x, y, x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1 ? edge : paper);
    }
    for (let l = 0; l < 3; l++) line(lousa, x0 + 3, y0 + 7 + l * 4, x0 + w - 4 - (l === 2 ? 4 : 0), y0 + 7 + l * 4, ink);
    plot(lousa, x0 + (w >> 1), y0 + 2, pins[k]!); plot(lousa, x0 + (w >> 1) + 1, y0 + 2, pins[k]!);
    plot(lousa, x0 + (w >> 1), y0 + 3, pins[k]!); plot(lousa, x0 + (w >> 1) + 1, y0 + 3, pins[k]!);
  });
  const out = blank(3 * TS, TS);
  for (let y = 0; y < TS; y++) lousa.data.copy(out.data, (y * out.width + 32) * 4, y * lousa.width * 4, (y + 1) * lousa.width * 4);
  return out;
}

/** A gôndola pet veio sem a coluna da esquerda: ela é a da direita (colunas a..b) espelhada, e o resto anda para a direita. */
function withLeftPost(src: PNG, a: number, b: number): PNG {
  const post = b - a + 1;
  const cols = [...range(a, b).reverse(), ...range(1, src.width - post)];
  return columns(src, cols);
}

// ---------- Fachadas da rua ----------

/** Nomes das versões por estação de uma fachada (a arte nova é a mesma o ano todo). */
function seasonal(name: string, kind = 'facade'): string[] {
  return ['spring', 'summer', 'autumn'].map((s) => `${s}_${kind}_${name}`);
}

// Cores do café por código, a partir da menta (decisão 065): o verde vira a cor nova e o rosa (porta, toldo) vira o contraste.
const MINT: [number, number] = [125, 180];
const ROSE: [number, number] = [320, 358];
const CAFE_ROSA: Recolor[] = [{ from: MINT, hue: 342, sat: 0.9, light: 0.02 }, { from: ROSE, hue: 155, sat: 0.75 }];
const CAFE_CEU: Recolor[] = [{ from: MINT, hue: 208, sat: 0.95 }, { from: ROSE, hue: 44, sat: 1.3, light: 0.02 }];

function cafeFacade(colors?: Recolor[]): PNG {
  const png = facade('cafe_menta');
  if (colors) recolor(png, colors);
  return png;
}

/** Texto por código (letras de src/core/signs.ts), centrado na caixa, na maior escala inteira que couber, com sombra. */
function signText(png: PNG, text: string, [x0, y0, x1, y1]: [number, number, number, number], ink: [number, number, number], shadow: [number, number, number]): PNG {
  let k = 4;
  while (k > 1 && (signSize(text, k).w > x1 - x0 - 8 || signSize(text, k).h > y1 - y0 - 4)) k--;
  const { w, h } = signSize(text, k);
  const x = x0 + Math.floor((x1 - x0 + 1 - w) / 2);
  const y = y0 + Math.floor((y1 - y0 + 1 - h) / 2);
  for (const c of signCells(text, k)) for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) plot(png, x + c.x + dx, y + c.y + dy, c.shadow ? shadow : ink);
  return png;
}

/** Guirlanda redonda (64 px) em meia escala, pela cor mais frequente de cada 2x2, com contorno escuro de 1 px. */
function smallWreath(): PNG {
  const src = readPng(`${SRC}/rua/sazonais/obj_9.png`);
  const out = blank(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const count = new Map<string, number>();
    let best = 't', n = 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const i = ((y * 2 + dy) * src.width + x * 2 + dx) * 4;
      const key = src.data[i + 3]! < 128 ? 't' : [0, 1, 2].map((c) => src.data[i + c]).join(',');
      const k = (count.get(key) ?? 0) + 1;
      count.set(key, k);
      if (k > n || (k === n && key !== 't')) { n = k; best = key; }
    }
    if (best !== 't') plot(out, x, y, best.split(',').map(Number) as [number, number, number]);
  }
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < 32 && y < 32 && out.data[(y * 32 + x) * 4 + 3]! > 0;
  const edge: [number, number][] = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push([x, y]);
  for (const [x, y] of edge) plot(out, x, y, [44, 56, 36]);
  return out;
}

type WinterDeco = ['wreath' | 'garland' | 'lights', number, number];

/**
 * Enfeites de Natal por cima da camada de neve da fachada (só aparecem no inverno): guirlanda na porta
 * (x = centro da porta, y = topo da porta), festão de pinho e luzinhas (x = centro, y = topo).
 */
function winterDeco(png: PNG, decos: WinterDeco[]): PNG {
  const art = { wreath: smallWreath(), garland: readPng(`${SRC}/rua/sazonais/obj_10.png`), lights: readPng(`${SRC}/rua/sazonais/obj_12.png`) };
  for (const [kind, cx, top] of decos) {
    const src = art[kind];
    const ox = cx - (src.width >> 1), oy = kind === 'wreath' ? top + 6 : top - 8;
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      if (src.data[i + 3]! < 128) continue;
      plot(png, ox + x, oy + y, [src.data[i]!, src.data[i + 1]!, src.data[i + 2]!]);
    }
  }
  return png;
}

/**
 * Neve do inverno por cima de uma fachada: uma camada sobre o contorno de cima (telhado, chaminé, platibanda),
 * com a borda de baixo ondulada (semente fixa) e uma sombra azulada. A imagem tem o tamanho da fachada.
 */
function snowCap(src: PNG, seed: number, maxDepth = 7): PNG {
  const out = blank(src.width, src.height);
  const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const white: [number, number, number] = [250, 252, 255], shade: [number, number, number] = [196, 214, 234], line: [number, number, number] = [150, 170, 196];
  let depth = 4;
  for (let x = 0; x < src.width; x++) {
    let top = -1;
    for (let y = 0; y < src.height; y++) if (src.data[(y * src.width + x) * 4 + 3]! > 0) { top = y; break; }
    if (top < 0) continue;
    depth = Math.max(Math.min(3, maxDepth), Math.min(maxDepth, depth + (rnd() < 0.3 ? (rnd() < 0.5 ? -1 : 1) : 0)));
    const y0 = Math.max(0, top - 2);
    for (let y = y0; y < top + depth; y++) plot(out, x, y, y >= top + depth - 2 ? shade : white);
    plot(out, x, top + depth, line);
  }
  return out;
}

// ---------- Provisórios ----------

/**
 * Cocô do dia 2: só os montinhos (a geração veio com um pedaço de chão por baixo, que sai), na base do tile.
 * Cresce a partir do meio dos montinhos pelos pixels escuros (4 vizinhos) e tira os fiapos que sobram.
 */
function poopOnly(): PNG {
  const src = readPng(`${SRC}/provisorios/obj_1.png`);
  const W = src.width, H = src.height;
  const lum = (i: number) => (src.data[i * 4]! + src.data[i * 4 + 1]! + src.data[i * 4 + 2]!) / 3;
  const dark = (i: number) => src.data[i * 4 + 3]! > 0 && lum(i) < 128;
  const keep = new Set<number>();
  const stack: number[] = [];
  for (let y = 26; y < 38; y++) for (let x = 20; x < 46; x++) { const i = y * W + x; if (dark(i) && lum(i) > 80) { keep.add(i); stack.push(i); } }
  while (stack.length) {
    const i = stack.pop()!, x = i % W, y = (i / W) | 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      const n = ny * W + nx;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && !keep.has(n) && dark(n)) { keep.add(n); stack.push(n); }
    }
  }
  // Fiapos (pedaços com menos de 15 pixels) saem.
  const seen = new Set<number>();
  for (const i of [...keep]) {
    if (seen.has(i)) continue;
    const part: number[] = [];
    for (const st = [i]; st.length; ) {
      const j = st.pop()!;
      if (seen.has(j) || !keep.has(j)) continue;
      seen.add(j); part.push(j);
      const x = j % W, y = (j / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) st.push((y + dy) * W + x + dx);
    }
    if (part.length < 15) for (const j of part) keep.delete(j);
  }
  const bottom = Math.max(...[...keep].map((i) => (i / W) | 0));
  const out = blank(W, H);
  const shift = H - 6 - bottom;
  for (const i of keep) src.data.copy(out.data, (i + shift * W) * 4, i * 4, i * 4 + 4);
  return out;
}

/** Letras 3x5 para placas pequenas (cavalete da feira). */
const TINY: Record<string, string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
};

/** Escreve linhas curtas em letra 3x5 (marrom-escuro), cada linha centrada em cx, a partir de y0. */
function tinyText(png: PNG, lines: string[], cx: number, y0: number): PNG {
  lines.forEach((line, row) => {
    const w = line.length * 4 - 1;
    let x = cx - (w >> 1);
    for (const ch of line) {
      TINY[ch]!.forEach((r, ry) => [...r].forEach((c, rx) => { if (c === '#') plot(png, x + rx, y0 + row * 7 + ry, [92, 52, 40]); }));
      x += 4;
    }
  });
  return png;
}

/** Plaquinha "adote" da mesa da feira: um coração vermelho (o texto não cabe), centrado em (cx, cy). */
function heartSign(png: PNG, cx: number, cy: number): PNG {
  const heart = ['.#.#.', '#####', '#####', '.###.', '..#..'];
  heart.forEach((r, ry) => [...r].forEach((c, rx) => { if (c === '#') plot(png, cx - 2 + rx, cy - 2 + ry, rx === 1 && ry === 1 ? [240, 150, 150] : [206, 72, 80]); }));
  return png;
}

// ---------- Obras ----------

/** Fita de isolamento da obra (1 tile): duas estacas laranja com a fita listrada amarela e preta entre elas. */
function tapeBarrier(): PNG {
  const png = blank(TS, TS);
  const post = (x0: number) => {
    for (let y = 26; y < 62; y++) for (let x = x0; x < x0 + 5; x++) plot(png, x, y, x === x0 || x === x0 + 4 ? [120, 64, 36] : y % 10 < 5 ? [236, 132, 64] : [250, 240, 226]);
    for (let x = x0 - 2; x < x0 + 7; x++) plot(png, x, 61, [92, 60, 44]);
  };
  post(2); post(57);
  for (const y0 of [30, 44]) {
    for (let x = 4; x < 60; x++) for (let y = y0; y < y0 + 6; y++) {
      const edge = y === y0 || y === y0 + 5;
      plot(png, x, y, edge ? [92, 60, 44] : Math.floor((x + y) / 4) % 2 ? [250, 210, 64] : [52, 44, 40]);
    }
  }
  return png;
}

// ---------- Cômodos ----------

/** Porta 64x64 do lote B em 1x2: repete as linhas lisas do painel de cima (17 a 23) até a porta ter 128 px. */
function tallDoor(i: number): PNG {
  const src = readPng(`${SRC}/louca_peixes/lote_B/obj_${i}.png`);
  return pickRows(src, [...range(0, 24), ...Array.from({ length: 9 }, () => range(17, 23)).flat(), ...range(24, 63)]);
}

/** Parede divisória vista de cima (topo da parede entre os cômodos): reboco creme com borda de madeira dos dois lados. */
function dividerWall(): PNG {
  const png = blank(TS, TS);
  let seed = 61;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const edge = x < 3 || x > TS - 4;
    const trim = x < 7 || x > TS - 8;
    const rgb: [number, number, number] = edge ? [92, 60, 44] : trim ? (x < 7 ? [178, 124, 82] : [150, 102, 68]) : rnd() < 0.05 ? [226, 212, 188] : [240, 228, 206];
    plot(png, x, y, rgb);
  }
  return png;
}

// ---------- Quintal secreto ----------

/** Um tile (64 linhas) da imagem que repete na vertical sem emenda: o trecho entre yMin e yMax cuja linha de cima mais parece a de baixo. */
function seamlessRows(src: PNG, yMin: number, yMax: number): PNG {
  const rowDiff = (a: number, b: number) => {
    let d = 0;
    for (let x = 0; x < src.width; x++) for (let c = 0; c < 4; c++) d += Math.abs(src.data[(a * src.width + x) * 4 + c]! - src.data[(b * src.width + x) * 4 + c]!);
    return d;
  };
  let best = yMin, bestD = Infinity;
  for (let y0 = yMin; y0 + TS <= yMax; y0++) {
    const d = rowDiff(y0, y0 + TS);
    if (d < bestD) { bestD = d; best = y0; }
  }
  return pickRows(src, range(best, best + TS - 1));
}

/** Um tile (64 colunas) da imagem que repete na horizontal sem emenda: o trecho cuja coluna da esquerda mais parece a seguinte à direita. */
function seamlessCols(src: PNG): PNG {
  const colDiff = (a: number, b: number) => {
    let d = 0;
    for (let y = 0; y < src.height; y++) for (let c = 0; c < 4; c++) d += Math.abs(src.data[(y * src.width + a) * 4 + c]! - src.data[(y * src.width + b) * 4 + c]!);
    return d;
  };
  let best = 0, bestD = Infinity;
  for (let x0 = 0; x0 + TS < src.width; x0++) {
    const d = colDiff(x0, x0 + TS);
    if (d < bestD) { bestD = d; best = x0; }
  }
  return columns(src, range(best, best + TS - 1));
}

/** Quintal abandonado: grama e pedras secas (verde puxado para palha) com pintinhas mais escuras. */
function dryYard(png: PNG, seed: number): PNG {
  recolor(png, { from: [60, 170], hue: 54, sat: 0.62, light: 0.02 });
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < png.data.length; i += 4) {
    if (rnd() >= 0.04) continue;
    for (let c = 0; c < 3; c++) png.data[i + c] = Math.round(png.data[i + c]! * 0.8);
  }
  return png;
}

/** Pérgola (4x3) com o forno de pedra embaixo, numa peça só (os dois dividem as mesmas células). */
function pergolaForno(): PNG {
  return compose(4 * TS, 3 * TS, [['quintal/forno_2x2.png', TS, 0], ['quintal/pergola_4x3.png', 8, 0]]);
}

// ---------- Chão e objetos da rua ----------

/** Poste (1x3) no espaço do antigo (2x4): no meio das duas colunas, com a base embaixo. */
function posteArt(): PNG {
  return compose(2 * TS, 4 * TS, [['rua/poste_1x3.png', TS / 2, TS]]);
}

/** Banco (2x1) no espaço do antigo (2x2): na linha de baixo. */
function benchArt(): PNG {
  return compose(2 * TS, 2 * TS, [['rua/banco_2x1.png', 0, TS]]);
}

/** Lousa do café (1x1) no espaço da antiga (1x2): na linha de baixo. */
function boardArt(): PNG {
  return compose(TS, 2 * TS, [['piloto01/obj_15.png', 0, TS]]);
}

/** Enfeite da calçada que troca com a estação: base (inverno), primavera, verão, outono e a neve do inverno. */
function enfeite(id: string, winter: string, spring: string, summer: string, autumn: string): Record<string, Piece> {
  const name = `prop_enfeite_${id}`;
  const piece = (file: string): Piece => ({ file: `rua/${file}.png`, w: 1, h: 1, dy: 4 });
  return {
    [name]: piece(winter),
    [`spring_${name}`]: piece(spring),
    [`summer_${name}`]: piece(summer),
    [`autumn_${name}`]: piece(autumn),
    [`snow_${name}`]: { file: '', w: 1, h: 1, dy: 4, build: () => snowCap(readPng(`${SRC}/rua/${winter}.png`), id.charCodeAt(0)) },
  };
}

const PETALS: [number, number, number][] = [[246, 196, 210], [255, 226, 232], [236, 170, 190]];
const LEAVES: [number, number, number][] = [[214, 120, 52], [232, 162, 64], [184, 82, 48], [204, 140, 60]];

/** Pétalas ou folhas caídas por cima do chão (pedacinhos de 2 a 3 pixels, semente fixa). */
function scatter(png: PNG, colors: [number, number, number][], seed: number): PNG {
  const rnd = () => (seed = (seed * 16807 + 7) % 2147483647) / 2147483647;
  for (let n = 0; n < (colors === LEAVES ? 22 : 12); n++) {
    const x = Math.floor(rnd() * 60) + 1, y = Math.floor(rnd() * 60) + 1;
    const c = colors[Math.floor(rnd() * colors.length)]!;
    const shade: [number, number, number] = [c[0] * 0.72, c[1] * 0.72, c[2] * 0.72];
    plot(png, x, y, c); plot(png, x + 1, y, c); plot(png, x + 2, y, c); plot(png, x, y + 1, shade); plot(png, x + 1, y + 1, c);
    if (rnd() < 0.5) plot(png, x + 1, y + 1, c);
  }
  return png;
}

/** Guia e asfalto gerados (64x128), com os cinzas puxados para um tom mais quente, da paleta da rua. */
function guiaAsfalto(): PNG {
  const png = readPng(`${SRC}/rua/guia_asfalto/gerado_64x128.png`);
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = Math.min(255, png.data[i]! + 8);
    png.data[i + 1] = Math.min(255, png.data[i + 1]! + 3);
    png.data[i + 2] = Math.max(0, png.data[i + 2]! - 6);
  }
  return png;
}

/**
 * Asfalto liso: tira as rachaduras e pedrinhas (pixels bem mais escuros ou claros que o asfalto)
 * das linhas a partir de y0, trocando por grão do próprio asfalto (semente fixa). Assim o tile repetido não forma grade.
 */
function smoothAsphalt(png: PNG, y0: number): PNG {
  const lum = (i: number) => (png.data[i]! + png.data[i + 1]! + png.data[i + 2]!) / 3;
  const grain: number[] = [];
  for (let y = y0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const i = (y * png.width + x) * 4, l = lum(i);
    if (l >= 125 && l <= 141) grain.push(i);
  }
  let seed = 101;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = y0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const i = (y * png.width + x) * 4, l = lum(i);
    if (l < 122 || l > 146) { const g = grain[Math.floor(rnd() * grain.length)]!; png.data.copy(png.data, i, g, g + 4); }
  }
  return png;
}

/** Faixa de pedestres: barras brancas um pouco gastas sobre o asfalto. */
function crosswalk(png: PNG): PNG {
  let seed = 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const x0 of [6, 27, 48]) {
    for (let y = 2; y < 62; y++) for (let x = x0; x < x0 + 11; x++) if (rnd() > 0.07) plot(png, x, y, [232, 230, 222]);
  }
  return png;
}

/**
 * Neve sobre o chão (camada por cima, inverno): manchas de neve cobrindo cerca de `cover` do tile,
 * com borda azulada; `rows` limita às linhas de cima (meio-fio).
 */
function snowGround(cover: number, seed: number, rows = TS): PNG {
  const out = blank(TS, TS);
  const rnd = () => (seed = (seed * 16807 + 3) % 2147483647) / 2147483647;
  const cell = 8, grid = TS / cell + 1;
  const g = Array.from({ length: grid * grid }, () => rnd());
  const at = (x: number, y: number) => {
    const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const v = (i: number, j: number) => g[Math.min(grid - 1, y0 + j) * grid + Math.min(grid - 1, x0 + i)]!;
    return (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy;
  };
  const on = (x: number, y: number) => y < rows && at(x, y) < cover;
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    if (!on(x, y)) continue;
    const edge = !on(x, y + 1) || !on(x - 1, y) || !on(x + 1, y);
    plot(out, x, y, edge ? [204, 220, 238] : rnd() < 0.05 ? [232, 240, 250] : [248, 251, 255]);
  }
  return out;
}

/** Poucas manchas redondas de neve (asfalto no inverno), com borda azulada. */
function snowPatches(count: number, seed: number): PNG {
  const out = blank(TS, TS);
  const rnd = () => (seed = (seed * 16807 + 5) % 2147483647) / 2147483647;
  for (let n = 0; n < count; n++) {
    const cx = 8 + rnd() * 48, cy = 8 + rnd() * 48, rx = 3 + rnd() * 4, ry = 1.5 + rnd() * 1.5;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1) plot(out, x, y, d > 0.6 ? [204, 220, 238] : [246, 250, 255]);
    }
  }
  return out;
}

/** Monte de neve na guia (inverno): um morrinho branco com sombra azulada e borda de baixo reta. */
function snowPile(seed: number): PNG {
  // Monte de neve baixo e irregular, como a neve que se junta na beira da calçada (antes era uma bola, redonda demais):
  // o topo é um perfil de lombadas de alturas diferentes, que afina em curva nas pontas. Sombreado por faixas que seguem
  // o topo (borda de cima clara, o corpo creme-azulado, a base na sombra), sem listras verticais.
  const out = blank(TS, TS);
  const rnd = () => (seed = (seed * 16807 + 9) % 2147483647) / 2147483647;
  const base = TS - 3;
  const bumps = Array.from({ length: 5 }, (_, k) => ({ x: 8 + k * 12 + rnd() * 6, w: 5 + rnd() * 5, h: 3 + rnd() * 7 }));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const top: number[] = [];
  for (let x = 0; x < TS; x++) {
    const taper = smooth(Math.max(0, Math.min(1, x / 16, (TS - 1 - x) / 16)));
    let h = 2;
    for (const b of bumps) h += b.h * Math.exp(-(((x - b.x) / b.w) ** 2));
    top.push(Math.round(base - h * taper));
  }
  for (let x = 1; x < TS - 1; x++) {
    if (top[x]! >= base) continue;
    const rising = top[x - 1]! > top[x]!; // encosta virada para a esquerda: pega a luz
    for (let y = top[x]!; y <= base; y++) {
      const down = y - top[x]!;
      const fromBase = base - y;
      let rgb: [number, number, number];
      if (y === top[x] || y === base || (x > 1 && top[x - 1]! > y && down === 0)) rgb = [150, 170, 196];
      else if (down <= 1 + (rising ? 1 : 0)) rgb = [252, 253, 255];
      else if (fromBase <= 1 || (fromBase === 2 && (x + y) % 2 === 0)) rgb = [196, 212, 232];
      else rgb = (x * 7 + y * 3) % 11 === 0 ? [236, 242, 250] : [228, 236, 246];
      plot(out, x, y, rgb);
    }
  }
  return out;
}

/** Caixa de papelão com dois olhinhos brilhando lá dentro (um gato escondido). */
function catEyes(png: PNG): PNG {
  for (const ex of [27, 35]) {
    plot(png, ex, 24, [226, 214, 96]); plot(png, ex + 1, 24, [226, 214, 96]);
    plot(png, ex, 25, [226, 214, 96]); plot(png, ex + 1, 25, [40, 30, 20]);
  }
  return png;
}

/** Um pedaço da imagem (x, y, largura, altura). */
function cropPng(src: PNG, x: number, y: number, w: number, h: number): PNG {
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(src, out, x, y, w, h, 0, 0);
  return out;
}

/**
 * As 16 peças de um tileset de transição do PixelLab (praca/transicao_<v>.png + .json com os cantos de cada tile):
 * <v>_<NW><NE><SW><SE>, com g (grama, o terreno de cima) e p (pedregulho, o de baixo).
 */
function wangPieces(v: string): Record<string, Piece> {
  const meta = JSON.parse(readFileSync(`${SRC}/praca/transicao_${v}.json`, 'utf8')) as {
    tileset_data: { tiles: { corners: Record<'NW' | 'NE' | 'SW' | 'SE', string>; bounding_box: { x: number; y: number } }[] };
  };
  return Object.fromEntries(
    meta.tileset_data.tiles.map((t) => {
      const code = (['NW', 'NE', 'SW', 'SE'] as const).map((k) => (t.corners[k] === 'upper' ? 'g' : 'p')).join('');
      const piece: Piece = { file: '', w: 1, h: 1, build: () => cropPng(readPng(`${SRC}/praca/transicao_${v}.png`), t.bounding_box.x, t.bounding_box.y, TS, TS) };
      return [`${v}_${code}`, piece];
    }),
  );
}

/** Os tiles de um tileset de transição (praca/transicao_<nome>.json): o código dos cantos (g/p) e onde fica na imagem. */
function wangTiles(name: string): { code: string; x: number; y: number }[] {
  const meta = JSON.parse(readFileSync(`${SRC}/praca/transicao_${name}.json`, 'utf8')) as {
    tileset_data: { tiles: { corners: Record<'NW' | 'NE' | 'SW' | 'SE', string>; bounding_box: { x: number; y: number } }[] };
  };
  return meta.tileset_data.tiles.map((t) => ({
    code: (['NW', 'NE', 'SW', 'SE'] as const).map((k) => (t.corners[k] === 'upper' ? 'g' : 'p')).join(''),
    x: t.bounding_box.x,
    y: t.bounding_box.y,
  }));
}

/**
 * O chão da praça que muda com a estação (parque_<v>_<cantos>): o nome sem prefixo é o inverno (só neve, o tile cheio
 * do tileset transicao_neve, em todas as peças); primavera, verão e outono são a grama de sempre (transicao_<v>).
 */
function parkFloor(): Record<string, Piece> {
  const crop = (name: string, x: number, y: number) => () => cropPng(readPng(`${SRC}/praca/transicao_${name}.png`), x, y, TS, TS);
  const out: Record<string, Piece> = {};
  for (const v of ['v2', 'v3']) {
    for (const t of wangTiles(v)) {
      // Inverno: as pedras da praça e do caminho ficam limpas (varridas); a grama em volta fica coberta de neve.
      out[`parque_${v}_${t.code}`] = { file: '', w: 1, h: 1, build: () => snowyGrass(crop(v, t.x, t.y)()) };
      out[`spring_parque_${v}_${t.code}`] = { file: '', w: 1, h: 1, build: crop(v, t.x, t.y), aliases: [`summer_parque_${v}_${t.code}`, `autumn_parque_${v}_${t.code}`] };
    }
  }
  return out;
}

/**
 * Paralelepípedos (64 px, emendam nos 4 lados): fileiras de 16 px de pedras retangulares em amarração (a fileira de baixo
 * desencontrada), nos marrons acinzentados do chão da entrada do beco; cada pedra com tom sorteado, cantos arredondados,
 * brilho em cima e à esquerda, sombra embaixo e à direita, e umas pintinhas. Rejunte escuro.
 */
function cobbles(seed: number): PNG {
  const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const png = blank(TS, TS);
  const mortar: [number, number, number] = [78, 58, 56];
  const tones: [number, number, number][] = [[138, 114, 104], [126, 104, 96], [148, 124, 112], [132, 112, 108]];
  const shift = ([r, g, b]: [number, number, number], d: number): [number, number, number] => [r + d, g + d, b + d];
  const H = 16;
  const rows: number[][] = [[32, 32], [24, 40], [40, 24], [28, 36], [36, 28]];
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) plot(png, x, y, mortar);
  for (let r = 0; r < TS / H; r++) {
    const widths = rows[Math.floor(rnd() * rows.length)]!;
    let x0 = r % 2 ? 16 : 0;
    for (const w of widths) {
      const tone = tones[Math.floor(rnd() * tones.length)]!;
      for (let dy = 0; dy < H - 2; dy++) {
        for (let dx = 0; dx < w - 2; dx++) {
          const corner = (dy === 0 || dy === H - 3) && (dx === 0 || dx === w - 3);
          if (corner) continue;
          const edge = dy === 0 || dx === 0 ? 16 : dy >= H - 4 || dx >= w - 4 ? -16 : rnd() < 0.05 ? -12 : rnd() < 0.04 ? 8 : 0;
          plot(png, (x0 + dx + 1) % TS, r * H + dy + 1, shift(tone, edge));
        }
      }
      x0 += w;
    }
  }
  return png;
}

/** O tile só de neve (o chão da praça no inverno). */
/** A grama do tile vira neve (o tile de neve no mesmo ponto); as pedras ficam como estão. */
function snowyGrass(tile: PNG): PNG {
  const snow = snowFloor();
  for (let i = 0; i < tile.data.length; i += 4) {
    const r = tile.data[i]!, g = tile.data[i + 1]!, b = tile.data[i + 2]!;
    // Grama: verde (o verde passa do vermelho e do azul). As pedras são bege e marrom (o vermelho manda).
    if (tile.data[i + 3]! > 0 && g > r + 8 && g >= b) tile.data.set(snow.data.subarray(i, i + 4), i);
  }
  return tile;
}

function snowFloor(): PNG {
  const t = wangTiles('neve').find((w) => w.code === 'gggg')!;
  return cropPng(readPng(`${SRC}/praca/transicao_neve.png`), t.x, t.y, TS, TS);
}

/** Um tile (64 px) da imagem, começando na linha y0. */
function sliceRows(src: PNG, y0: number): PNG {
  return pickRows(src, range(y0, y0 + TS - 1));
}

/** As copas das árvores da praça noutra cor (até a altura da sebe, que fica como está). */
const CANOPY_BOTTOM = 396;
function tintCanopy(png: PNG, rc: Recolor | Recolor[]): PNG {
  const top = blank(png.width, CANOPY_BOTTOM);
  top.data.set(png.data.subarray(0, CANOPY_BOTTOM * png.width * 4));
  recolor(top, rc);
  png.data.set(top.data, 0);
  return png;
}

/**
 * O desenho (sem a margem transparente da geração) numa peça de w x h tiles: centrado na largura e encostado no
 * chão, a 2 px da base. Erro se não couber.
 */
function snug(file: string, w: number, h: number): PNG {
  const src = readPng(`${SRC}/${file}`);
  let x0 = src.width, y0 = src.height, x1 = -1, y1 = -1;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (src.data[(y * src.width + x) * 4 + 3]! <= 20) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const out = blank(w * TS, h * TS);
  if (bw > out.width || bh + 2 > out.height) throw new Error(`${file}: ${bw}x${bh} não cabe em ${w}x${h} tiles`);
  PNG.bitblt(src, out, x0, y0, bw, bh, Math.floor((out.width - bw) / 2), out.height - 2 - bh);
  return out;
}

/**
 * Neve grossa por cima de uma peça (telhados, copas, assentos, tampos): só onde ela assenta de verdade. Em cada coluna,
 * o topo é o primeiro pixel com desenho firme embaixo (3 dos 4 de baixo também desenhados: pétala, ponta de folha e
 * fiapo solto não seguram neve). A neve fica só nos trechos quase planos (vizinhas a até 2 px de altura), de pelo menos
 * 4 colunas seguidas (perna inclinada, lateral de poste e borda íngreme ficam sem). Em cada coluna, `depth` px (variando
 * um pouco, semente fixa), só sobre o desenho; a parte de baixo leva a sombra azulada e, no miolo dos trechos largos,
 * uma linha a mais por cima arredonda o monte. Devolve só a neve, do tamanho da peça.
 */
function snowTop(src: PNG, seed: number, depth: number): PNG {
  const out = blank(src.width, src.height);
  const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const white: [number, number, number] = [250, 252, 255], shade: [number, number, number] = [204, 220, 238], line: [number, number, number] = [150, 170, 196];
  const solid = (x: number, y: number) => x >= 0 && x < src.width && y >= 0 && y < src.height && src.data[(y * src.width + x) * 4 + 3]! > 40;
  const firm = (x: number, y: number) => solid(x, y) && [1, 2, 3, 4].filter((k) => solid(x, y + k)).length >= 3;
  const tops: number[] = [];
  for (let x = 0; x < src.width; x++) {
    let top = -1;
    for (let y = 0; y < src.height; y++) if (firm(x, y)) { top = y; break; }
    tops.push(top);
  }
  // Trechos quase planos: colunas seguidas com o topo a até 2 px da vizinha, de pelo menos 4 colunas.
  const runs: [number, number][] = [];
  for (let x = 0; x < src.width; x++) {
    if (tops[x]! < 0) continue;
    let e = x;
    while (e + 1 < src.width && tops[e + 1]! >= 0 && Math.abs(tops[e + 1]! - tops[e]!) <= 2) e++;
    if (e - x + 1 >= 4) runs.push([x, e]);
    x = e;
  }
  let d = depth;
  for (const [x0, x1] of runs) {
    for (let x = x0; x <= x1; x++) {
      const top = tops[x]!;
      const r = rnd();
      d = Math.max(Math.max(2, depth - 2), Math.min(depth + 2, d + (r < 0.25 ? -1 : r > 0.75 ? 1 : 0)));
      // O monte arredondado: uma linha a mais por cima, só no miolo dos trechos largos.
      if (top > 0 && x1 - x0 >= 6 && x > x0 + 1 && x < x1 - 1) plot(out, x, top - 1, white);
      let y = top;
      for (; y < top + d && solid(x, y); y++) plot(out, x, y, y >= top + d - 2 ? shade : white);
      if (solid(x, y)) plot(out, x, y, line);
    }
  }
  return out;
}

/**
 * O varal do beco preso no muro: a geração veio com postes fincados na grama (no muro, pareciam flutuar); saem os
 * postes e a corda fica amarrada em dois ganchos de ferro chumbados na parede.
 */
function wallClothesline(): PNG {
  const png = readPng(`${SRC}/beco/varal.png`);
  const L = 19, R = 171;
  // Some também o resto dos tufos de grama do pé dos postes (embaixo das roupas, que acabam antes da linha 48).
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) if (x < L || x > R || y >= 48) png.data[(y * png.width + x) * 4 + 3] = 0;
  const iron: [number, number, number] = [58, 50, 50], light: [number, number, number] = [112, 102, 98];
  // Plaquinha na parede (2 px, com brilho) e o braço do gancho até a corda (linha 9), com a pontinha virada para cima.
  for (const [plate, arm, tip] of [[14, [16, 17, 18], 18], [176, [172, 173, 174, 175], 172]] as const) {
    for (let y = 6; y <= 12; y++) { plot(png, plate, y, iron); plot(png, plate + 1, y, y > 6 && y < 12 ? light : iron); }
    for (const x of arm) plot(png, x, 9, iron);
    plot(png, tip, 8, iron);
  }
  return png;
}

/**
 * Neve no canteiro redondo da praça: cobre o miolo (a terra e as flores), deixando só o anel de pedra. O miolo é a
 * elipse de dentro do anel (medida no desenho: centro a 47 px da esquerda e 39 px acima da base do desenho, raios 38 x
 * 17); as flores que passam dela para cima também ficam embaixo da neve, num monte arredondado (o topo de cada coluna
 * suavizado com as vizinhas). Branco em cima, a sombra azulada embaixo (onde encosta na pedra da frente) e a linha no
 * contorno de cima. Devolve só a neve, do tamanho da peça.
 */
function snowPlanter(src: PNG): PNG {
  const out = blank(src.width, src.height);
  const white: [number, number, number] = [250, 252, 255], shade: [number, number, number] = [204, 220, 238], line: [number, number, number] = [150, 170, 196];
  const solid = (x: number, y: number) => x >= 0 && x < src.width && y >= 0 && y < src.height && src.data[(y * src.width + x) * 4 + 3]! > 40;
  let x0 = Infinity, y1 = -1;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (solid(x, y)) { x0 = Math.min(x0, x); y1 = Math.max(y1, y); }
  const cx = x0 + 47, cy = y1 - 39, rx = 38, ry = 17;
  const inside = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  // Topo do monte em cada coluna: o mais alto entre a elipse e as flores que saem dela (só colunas do miolo).
  const tops: number[] = [];
  for (let x = 0; x < src.width; x++) {
    if (Math.abs(x - cx) > rx) { tops.push(-1); continue; }
    const ellTop = Math.ceil(cy - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)));
    let top = ellTop;
    for (let y = 0; y < ellTop; y++) if (solid(x, y)) { top = y; break; }
    tops.push(top);
  }
  const smooth = tops.map((t, x) => {
    if (t < 0) return -1;
    const near = [-2, -1, 0, 1, 2].map((k) => tops[x + k]).filter((v): v is number => v !== undefined && v >= 0);
    return Math.round(near.reduce((a, b) => a + b, 0) / near.length);
  });
  for (let x = 0; x < src.width; x++) {
    const top = smooth[x]!;
    if (top < 0) continue;
    // Até a borda de baixo da elipse (onde a pedra da frente começa).
    const bottom = Math.floor(cy + ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)));
    for (let y = top; y <= bottom; y++) {
      if (y > cy && !inside(x, y)) continue;
      plot(out, x, y, y === top ? line : y >= bottom - 2 ? shade : white);
    }
  }
  return out;
}

/**
 * Poça de neve: uma mancha irregular (raio que varia com o ângulo, semente fixa) cheia da textura da neve do chão, com a
 * borda de baixo e da direita em azul sombreado e uma linha fina de contorno, para assentar na grama.
 */
function snowPuddle(width: number, seed: number, scale = 1, ox = 0, oy = 0): PNG {
  const out = blank(width, TS);
  const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const snow = snowFloor();
  const cx = width / 2 + ox, cy = TS / 2 + 4 + oy, rx = (width / 2 - 6) * scale, ry = (TS / 2 - 12) * scale;
  // Raio por ângulo: soma de ondas com fases sorteadas (borda orgânica).
  const waves = [2, 3, 5, 7].map((k) => ({ k, a: 0.06 + rnd() * 0.1, p: rnd() * Math.PI * 2 }));
  const radius = (t: number) => 1 + waves.reduce((s, w) => s + w.a * Math.sin(w.k * t + w.p), 0);
  const inside = (x: number, y: number) => {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
    return Math.hypot(dx, dy) <= radius(Math.atan2(dy, dx)) * 0.92;
  };
  const shade: [number, number, number] = [204, 220, 238], line: [number, number, number] = [158, 178, 204];
  for (let y = 0; y < TS; y++) for (let x = 0; x < width; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x, y - 1) || !inside(x, y + 1) || !inside(x - 1, y) || !inside(x + 1, y);
    const lower = !inside(x, y + 2) || !inside(x + 2, y);
    if (edge) plot(out, x, y, line);
    else if (lower) plot(out, x, y, shade);
    else snow.data.copy(out.data, (y * width + x) * 4, (y * TS + (x % TS)) * 4, (y * TS + (x % TS)) * 4 + 4);
  }
  return out;
}

/**
 * Montinhos de neve (um ou mais, de tamanhos diferentes) com volume: cada um é uma cúpula redonda (a borda quase lisa); a luz vem de cima e da esquerda (topo branco, meio neve, base azulada), contorno escuro embaixo e à direita,
 * claro em cima, alguns brilhos e a sombra no chão, embaixo e à direita.
 */
function snowMounds(width: number, seed: number, mounds: [number, number, number, number][]): PNG {
  const out = blank(width, TS);
  const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const shapes = mounds.map(([cx, cy, rx, ry]) => ({ cx, cy, rx, ry, waves: [2, 3].map((k) => ({ k, a: 0.015 + rnd() * 0.025, p: rnd() * Math.PI * 2 })) }));
  // Altura do monte no pixel (0 fora; 1 no topo) e a posição dentro dele, do monte mais alto ali.
  const at = (x: number, y: number) => {
    let best: { h: number; nx: number; ny: number } | null = null;
    for (const m of shapes) {
      // A metade de baixo achatada: a base do monte fica reta no chão (cúpula, não ovo).
      const nx = (x + 0.5 - m.cx) / m.rx, raw = (y + 0.5 - m.cy) / m.ry, ny = raw > 0 ? raw * 2.2 : raw;
      const edge = 1 + m.waves.reduce((s, w) => s + w.a * Math.sin(w.k * Math.atan2(ny, nx) + w.p), 0);
      const d = Math.hypot(nx, ny) / edge;
      if (d > 1) continue;
      const h = 1 - d * d;
      if (!best || h > best.h) best = { h, nx, ny };
    }
    return best;
  };
  const white: [number, number, number] = [255, 255, 255], snow: [number, number, number] = [238, 244, 252];
  const shade: [number, number, number] = [206, 221, 238], dark: [number, number, number] = [176, 196, 222];
  const lineLow: [number, number, number] = [150, 170, 198], lineTop: [number, number, number] = [214, 226, 242];
  // A sombra no chão: onde o monte estaria se descesse 2 px e fosse 2 para a direita, e ele não está.
  for (let y = 0; y < TS; y++) for (let x = 0; x < width; x++) if (!at(x, y) && at(x - 2, y - 2)) plot(out, x, y, [80, 104, 136], 60);
  for (let y = 0; y < TS; y++) for (let x = 0; x < width; x++) {
    const p = at(x, y);
    if (!p) continue;
    const outside = (dx: number, dy: number) => !at(x + dx, y + dy);
    if (outside(0, 1) || outside(1, 0)) plot(out, x, y, lineLow);
    else if (outside(0, -1) || outside(-1, 0)) plot(out, x, y, lineTop);
    else {
      const light = -p.ny * 0.8 - p.nx * 0.4 + p.h * 0.3;
      plot(out, x, y, light > 0.45 ? white : light > -0.25 ? snow : light > -0.7 ? shade : dark);
      if (light > 0.4 && rnd() < 0.05) plot(out, x, y, white);
    }
  }
  return out;
}

/**
 * Grama aparada: só as `keep` linhas de baixo do tufo; na linha do corte, cada folha ganha a cor mais escura da própria
 * grama (contorno), para o topo não ficar "serrado" sem borda.
 */
function mowedGrass(src: PNG, keep: number): PNG {
  const out = blank(src.width, src.height);
  const cut = src.height - keep;
  let dark: [number, number, number] = [40, 70, 30];
  let darkest = Infinity;
  for (let i = 0; i < src.data.length; i += 4) {
    if (src.data[i + 3]! < 200) continue;
    const sum = src.data[i]! + src.data[i + 1]! + src.data[i + 2]!;
    if (sum < darkest) { darkest = sum; dark = [src.data[i]!, src.data[i + 1]!, src.data[i + 2]!]; }
  }
  for (let y = cut; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    const i = (y * src.width + x) * 4;
    if (!src.data[i + 3]) continue;
    if (y === cut) plot(out, x, y, dark);
    else src.data.copy(out.data, i, i, i + 4);
  }
  return out;
}

/**
 * Neve ao longo de uma peça vertical vista de cima (a sebe lateral): em cada linha, do primeiro pixel do desenho à
 * esquerda, `width` px de neve (variando um pouco, e a linha de cima e a de baixo da peça iguais, para emendar), a
 * borda da direita sombreada e contornada.
 */
function withSideSnow(png: PNG, seed: number, width: number): PNG {
  const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const white: [number, number, number] = [250, 252, 255], shade: [number, number, number] = [206, 221, 238], line: [number, number, number] = [150, 170, 196];
  const solid = (x: number, y: number) => x >= 0 && x < png.width && png.data[(y * png.width + x) * 4 + 3]! > 40;
  // Larguras por linha (passeio aleatório que volta ao começo, para a peça emendar em cima e embaixo).
  // Montinhos: a largura sobe e desce em ondas curtas (2 a 6 px de altura), não uma faixa reta.
  const ws: number[] = [];
  let w = width;
  for (let y = 0; y < png.height; y++) {
    const r = rnd();
    w = Math.max(width - 6, Math.min(width + 5, w + (r < 0.35 ? -2 : r > 0.65 ? 2 : 0)));
    ws.push(w);
  }
  const fix = 6;
  for (let i = 0; i < fix; i++) ws[png.height - 1 - i] = Math.round(ws[png.height - 1 - i]! + ((ws[0]! - ws[png.height - 1 - i]!) * (fix - i)) / fix);
  // A borda da esquerda da sebe é a mesma em todas as linhas (sem risquinhos na emenda dos tiles).
  let x0 = png.width;
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) if (solid(x, y)) { x0 = Math.min(x0, x); break; }
  for (let y = 0; y < png.height; y++) {
    const d = ws[y]!;
    let x = x0 + 1;
    for (; x < x0 + 1 + d; x++) plot(png, x, y, x >= x0 + d - 1 ? shade : rnd() < 0.06 ? shade : white);
    plot(png, x, y, line);
  }
  return png;
}

/** A peça com a neve do inverno por cima (snowTop) já desenhada nela. */
function withSnow(png: PNG, seed: number, depth = 7): PNG {
  const snow = snowTop(png, seed, depth);
  for (let i = 0; i < snow.data.length; i += 4) if (snow.data[i + 3]) png.data.set(snow.data.subarray(i, i + 4), i);
  return png;
}

/** Até onde (px acima da base) fica o tufo de grama do pé da árvore, que não muda de cor com a copa. */
const TREE_FOOT = 10;

/** Árvore da praça com a copa noutra cor (o tronco é marrom, fora da faixa dos verdes; o pé fica como está). */
function treeTint(png: PNG, rc: Recolor): PNG {
  const rows = png.height - TREE_FOOT;
  const top = blank(png.width, rows);
  top.data.set(png.data.subarray(0, rows * png.width * 4));
  recolor(top, rc);
  png.data.set(top.data, 0);
  return png;
}

/** A faixa dos verdes da copa (o tronco marrom fica fora). Função: a lista de folhas é montada antes desta linha. */
function leafTone(hue: number, sat: number, light: number): Recolor {
  return { from: [55, 170], hue, sat, light };
}

/** As 3 cores de uma árvore da praça: _a rosa na primavera e laranja no outono, _b amarela e vermelha, _c verde e dourada. */
function parkTrees(name: string, w: number, h: number): Record<string, Piece> {
  const pink = leafTone(338, 0.55, 0.12), orange = leafTone(26, 0.95, 0.02), yellow = leafTone(52, 1.25, 0.16), red = leafTone(10, 0.85, -0.02), gold = leafTone(40, 1, 0.04);
  return { ...parkTree(name, w, h, '', pink, orange), ...parkTree(name, w, h, '_b', yellow, red), ...parkTree(name, w, h, '_c', null, gold) };
}

/**
 * As peças de uma árvore da praça: summer_ é a arte; spring_ e autumn_ trocam a cor da copa (null: fica verde); o
 * nome sem prefixo (o inverno) tem a copa de um verde mais escuro e apagado, com neve por cima.
 */
function parkTree(name: string, w: number, h: number, suffix: string, spring: Recolor | null, autumn: Recolor | null): Record<string, Piece> {
  const file = `praca/arvore_${name}.png`;
  const season = (rc: Recolor | null) => () => (rc ? treeTint(snug(file, w, h), rc) : snug(file, w, h));
  const winter = (): PNG => {
    return withSnow(treeTint(snug(file, w, h), leafTone(135, 0.45, -0.08)), 41 + w * 7 + h, { 1: h > 1 ? 8 : 6, 2: 12, 3: 14 }[w] ?? 8);
  };
  const id = `prop_arvore_${name}${suffix}`;
  return {
    [id]: { file: '', w, h, build: winter },
    [`summer_${id}`]: { file: '', w, h, build: season(null) },
    [`spring_${id}`]: { file: '', w, h, build: season(spring) },
    [`autumn_${id}`]: { file: '', w, h, build: season(autumn) },
  };
}

// ---------- Plantas naturais e árvores altas (assets/_pixellab/natureza/pronto) ----------

/** A peça de verão: encostada no chão, com a base (e não a copa, que pode pender para um lado) no meio. */
function planted(name: string, w: number, h: number, dir = 'natureza'): PNG {
  const src = readPng(`${SRC}/${dir}/pronto/${name}.png`);
  const span = (rows: number): [number, number, number] => {
    let x0 = src.width, x1 = -1, y1 = -1;
    for (let y = src.height - 1; y >= 0 && (y1 < 0 || y > y1 - rows); y--) for (let x = 0; x < src.width; x++) {
      if (src.data[(y * src.width + x) * 4 + 3]! <= 40) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    return [x0, x1, y1];
  };
  const [x0, x1, y1] = span(Infinity);
  const [b0, b1] = span(h > 2 ? 40 : Infinity);
  const out = blank(w * TS, h * TS);
  if (x1 - x0 >= out.width) throw new Error(`natureza/${name}: não cabe em ${w} tiles de largura`);
  const dx = Math.max(-x0, Math.min(out.width - 1 - x1, Math.round((out.width - 1 - b0 - b1) / 2)));
  // 3 px de folga embaixo; a árvore de rua usa a altura toda.
  const dy = dir === 'natureza' ? out.height - 3 - y1 : out.height - 1 - y1;
  for (let y = 0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = (y * src.width + x) * 4;
    if (src.data[i + 3]! <= 40) continue;
    if (y + dy < 0) throw new Error(`natureza/${name}: não cabe em ${h} tiles de altura`);
    src.data.copy(out.data, ((y + dy) * out.width + x + dx) * 4, i, i + 4);
  }
  return out;
}

/** Troca as cores só acima da base (`keep` linhas); sem `keep`, na peça toda. */
function tintAbove(png: PNG, rc: Recolor[], keep: number): PNG {
  const top = blank(png.width, png.height - keep);
  top.data.set(png.data.subarray(0, top.data.length));
  recolor(top, rc);
  png.data.set(top.data, 0);
  return png;
}

/** Neve salpicada: os `part` px mais claros da folhagem (onde bate a luz) ficam brancos, menos perto da base. */
function dusted(png: PNG, part: number, keep: number): PNG {
  const at: [number, number][] = [];
  for (let y = 0; y < png.height - keep; y++) for (let x = 0; x < png.width; x++) {
    const i = (y * png.width + x) * 4;
    if (!png.data[i + 3]) continue;
    const [h, s, l] = rgbToHsl(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!);
    if (s >= 0.06 && h > 50 && h < 200) at.push([i, l]);
  }
  at.sort((a, b) => b[1] - a[1]);
  const n = Math.floor(at.length * part);
  at.slice(0, n).forEach(([i], k) => png.data.set(k < n * 0.6 ? [246, 250, 254] : [212, 226, 240], i));
  return png;
}

/**
 * Neve no canteiro redondo de pedra: cobre a terra toda e o topo da borda; o tronco e as raízes saem de dentro dela.
 * `rx, ry`: a elipse da terra; `up`: do centro dela até embaixo; `rim`: quanto a borda passa da terra.
 */
function snowBed(png: PNG, [rx, ry, up, rim] = [38, 21, 48, 1.17]): PNG {
  const { width: W, height: H, data } = png;
  const [cx, cy] = [(W - 1) / 2, H - up];
  const SNOW: [number, number, number] = [243, 247, 252], SHADE: [number, number, number] = [206, 221, 238];
  const src = Buffer.from(data);
  const hsl = (x: number, y: number) => rgbToHsl(src[(y * W + x) * 4]!, src[(y * W + x) * 4 + 1]!, src[(y * W + x) * 4 + 2]!);
  const far = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  // Madeira: o marrom avermelhado do tronco (a terra puxa para o verde). Só o pedaço grande, ligado, é o tronco.
  const wood = new Uint8Array(W * H);
  const y0 = Math.round(cy - ry * rim - 6), y1 = Math.min(H - 1, Math.round(cy + ry * rim + 1));
  const isWood = (x: number, y: number) => {
    if (!src[(y * W + x) * 4 + 3] || Math.abs(x - cx) > rx * (rim > 1.2 ? 1 : 0.55)) return false;
    const [h, s, l] = hsl(x, y);
    return (h < 29 || h > 340) && s > 0.24 && l < 0.5 && (y < cy || far(x, y) < 0.8);
  };
  const stack: number[] = [];
  for (let y = y0; y < cy; y++) for (let x = 0; x < W; x++) if (Math.abs(x - cx) < rx * 0.2 && isWood(x, y)) { wood[y * W + x] = 1; stack.push(y * W + x); }
  while (stack.length) {
    const i = stack.pop()!, x = i % W, y = (i / W) | 0;
    for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      if (X < 0 || X >= W || Y < y0 || Y > y1 || wood[Y * W + X] || !isWood(X, Y)) continue;
      wood[Y * W + X] = 1;
      stack.push(Y * W + X);
    }
  }
  const snow = new Uint8Array(W * H);
  for (let y = y0; y <= y1; y++) for (let x = 0; x < W; x++) {
    if (!src[(y * W + x) * 4 + 3] || wood[y * W + x]) continue;
    const d = Math.sqrt(far(x, y));
    const [h, s, l] = hsl(x, y);
    // As folhas altas do fundo ficam de fora da neve (o mato rente some nela); a borda de trás só onde é pedra clara.
    if (h > 65 && h < 170 && s > 0.2 && (rim > 1.2 ? y < cy - ry * 0.35 : d > 0.95 && y < cy)) continue;
    const ragged = rim - 0.03 + 0.03 * Math.sin(x * 0.9) - (y < cy ? 0.03 : 0);
    if (d < 1 || (d < ragged && (y > cy - ry * 0.35 || l > 0.45 || (rim < 1.2 && d < 1.1)))) snow[y * W + x] = 1;
  }
  for (let y = y0; y <= y1; y++) for (let x = 0; x < W; x++) {
    if (!snow[y * W + x]) continue;
    // Sombra ao pé do tronco e na beirada de baixo; pontinhos no resto.
    const root = wood[(y - 1) * W + x] || wood[(y - 2) * W + x] || wood[y * W + x - 1];
    const edge = y > cy && !snow[(y + 1) * W + x];
    plot(png, x, y, root || edge || (x * 7 + y * 13) % 37 === 0 ? SHADE : SNOW);
  }
  return png;
}

type NatureKind = {
  w: number;
  h: number;
  /** Primavera e outono: o que muda da arte de verão (null: nada). */
  spring: Recolor[] | null;
  autumn: Recolor[] | null;
  /** Flor (matizes fora do verde) que some no inverno. */
  flower?: boolean;
};

/** As 32 peças, nas 4 estações: summer_ é a arte, e o nome sem prefixo é o inverno (verde apagado, sem flor, com neve). */
function naturePieces(): Record<string, Piece> {
  /** Linhas da base (o canteiro de pedra) que não mudam de cor com a copa. */
  const PLANTER = 82;
  const LEAF: [number, number] = [48, 200];
  const PETAL: [number, number] = [200, 48];
  const leaf = (hue: number, sat: number, light: number): Recolor => ({ from: LEAF, hue, sat, light });
  const petal = (hue: number, sat: number, light: number): Recolor => ({ from: PETAL, hue, sat, light });
  const fresh = (hue: number): Recolor[] => [leaf(hue, 1.05, 0.05)];
  const kinds: Record<string, NatureKind> = {
    arvore_alta_redonda: { w: 3, h: 4, spring: [leaf(345, 0.75, 0.2)], autumn: [leaf(26, 0.95, 0.02)] },
    arvore_alta_oval: { w: 3, h: 4, spring: fresh(92), autumn: [leaf(12, 0.95, 0.02)] },
    arvore_alta_pinheiro: { w: 3, h: 4, spring: null, autumn: null },
    arvore_alta_choupo: { w: 3, h: 4, spring: fresh(82), autumn: [leaf(46, 1.25, 0.04)] },
    arvore_alta_guarda_chuva: { w: 3, h: 4, spring: [leaf(8, 0.75, 0.2)], autumn: [leaf(18, 1.15, 0.03)] },
    arvore_alta_salgueiro: { w: 3, h: 4, spring: fresh(86), autumn: [leaf(52, 1.05, 0)] },
    planta_canteiro_arbustos: { w: 2, h: 2, spring: null, autumn: [leaf(34, 0.8, 0)] },
    planta_canteiro_flores: { w: 2, h: 2, spring: null, autumn: [leaf(62, 0.85, 0)] },
    planta_moita_larga: { w: 2, h: 2, spring: fresh(134), autumn: [leaf(92, 0.8, -0.01)] },
    planta_hortensia: { w: 2, h: 2, spring: null, autumn: [leaf(74, 0.8, -0.02), petal(342, 0.75, -0.08)], flower: true },
    planta_roseira: { w: 2, h: 2, spring: null, autumn: [leaf(44, 0.9, 0)], flower: true },
    planta_azaleia: { w: 2, h: 2, spring: null, autumn: [leaf(24, 0.9, -0.03), petal(18, 0.8, -0.12)], flower: true },
    planta_lilas: { w: 2, h: 2, spring: null, autumn: [leaf(56, 0.85, 0), petal(36, 0.7, -0.12)], flower: true },
    planta_capim_pluma: { w: 2, h: 2, spring: fresh(78), autumn: [leaf(48, 1.05, 0)] },
    planta_samambaia_grande: { w: 2, h: 2, spring: fresh(104), autumn: [leaf(30, 1.05, 0)] },
    planta_flores_mistas: { w: 2, h: 2, spring: null, autumn: [leaf(58, 0.85, 0)], flower: true },
    planta_grama_baixa: { w: 1, h: 1, spring: null, autumn: [leaf(56, 0.9, 0.02)] },
    planta_grama_media: { w: 1, h: 1, spring: null, autumn: [leaf(64, 0.85, 0)] },
    planta_grama_espiga: { w: 1, h: 1, spring: null, autumn: [leaf(46, 0.95, 0.04)] },
    planta_grama_longa: { w: 1, h: 1, spring: null, autumn: [leaf(78, 0.7, 0)] },
    planta_samambaia: { w: 1, h: 1, spring: null, autumn: [leaf(32, 1, 0)] },
    planta_trevo: { w: 1, h: 1, spring: null, autumn: [leaf(92, 0.7, -0.02)] },
    planta_margarida: { w: 1, h: 1, spring: null, autumn: [leaf(66, 0.85, 0)], flower: true },
    planta_lavanda: { w: 1, h: 1, spring: null, autumn: [leaf(72, 0.8, 0), petal(270, 0.45, -0.02)], flower: true },
    planta_flor_rosa: { w: 1, h: 1, spring: null, autumn: [leaf(64, 0.85, 0), petal(14, 1, -0.06)], flower: true },
    planta_flor_amarela: { w: 1, h: 1, spring: null, autumn: [{ from: [60, 200], hue: 66, sat: 0.85 }, { from: [200, 60], hue: 24, sat: 1, light: -0.04 }], flower: true },
    planta_arbusto_redondo: { w: 1, h: 1, spring: null, autumn: [leaf(38, 0.95, 0.02)] },
    planta_arbusto_florido: { w: 1, h: 1, spring: null, autumn: [leaf(14, 0.85, 0)], flower: true },
    planta_folha_larga: { w: 1, h: 1, spring: null, autumn: [leaf(52, 0.9, 0.02)] },
    planta_pedra_musgo: { w: 1, h: 1, spring: null, autumn: [leaf(58, 0.8, -0.02)] },
    planta_cogumelo: { w: 1, h: 1, spring: null, autumn: [leaf(58, 0.85, 0)] },
    planta_hera: { w: 1, h: 1, spring: null, autumn: [leaf(8, 0.9, 0.04)] },
  };
  const files: Record<string, string> = { planta_canteiro_flores: 'canteiro_capim' };
  const out: Record<string, Piece> = {};
  Object.entries(kinds).forEach(([name, k], n) => {
    const file = files[name] ?? name.replace(/^arvore_alta_/, 'arvore_').replace(/^planta_/, '');
    const keep = k.h > 2 ? PLANTER : 0;
    const summer = () => planted(file, k.w, k.h);
    const tinted = (rc: Recolor[]) => ({ file: '', w: k.w, h: k.h, build: () => tintAbove(summer(), rc, keep) });
    // O pinheiro continua verde no inverno; o resto fica apagado, e a flor vira folha.
    const pine = name.endsWith('pinheiro');
    const cold = [...(pine ? [] : [leaf(118, 0.4, -0.06)]), ...(k.flower ? [petal(96, 0.3, -0.16)] : name.startsWith('planta_canteiro') ? [{ from: [250, 14] as [number, number], hue: 96, sat: 0.3, light: -0.16 }] : [])];
    const winter = () => {
      const png = withSnow(dusted(tintAbove(summer(), cold, keep), pine ? 0.3 : 0.14, keep || 6), 61 + n, k.h > 2 ? 6 : k.w > 1 ? 7 : 4);
      return keep ? snowBed(png) : png;
    };
    const id = `prop_${name}`;
    out[id] = { file: '', w: k.w, h: k.h, build: winter };
    out[`summer_${id}`] = { file: '', w: k.w, h: k.h, build: summer, ...(k.spring ? {} : { aliases: [`spring_${id}`, ...(k.autumn ? [] : [`autumn_${id}`])] }) };
    if (k.spring) out[`spring_${id}`] = tinted(k.spring);
    if (k.autumn) out[`autumn_${id}`] = tinted(k.autumn);
  });
  return out;
}

/**
 * Tronco e sombra da copa vieram quase pretos: sobem para um marrom e um verde fundo. Sem isto o contorno, que é um tom
 * mais escuro da peça (art/self-outline.ts), sairia preto do mesmo jeito.
 */
function liftDarks(png: PNG): PNG {
  const d = png.data;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i]!, d[i + 1]!, d[i + 2]!];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    if (d[i + 3]! < 100 || l < 24 || l > 88) continue;
    const up = (88 - l) / 64;
    const to = r > g ? [r * (1 + 0.95 * up), g * (1 + 0.75 * up), b * (1 + 0.5 * up)] : [r + 18 * up, g * (1 + 0.42 * up), b + (r - b) * 0.55 * up];
    for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, Math.round(to[c]!));
  }
  return png;
}

/** As 6 árvores de rua, nas 4 estações, como em naturePieces: summer_ é a arte, sem prefixo é o inverno. */
function streetTrees(): Record<string, Piece> {
  /** Linhas do canteiro, que não mudam de cor com a copa. */
  const BED = 44;
  const leaf = (hue: number, sat: number, light: number): Recolor => ({ from: [44, 240], hue, sat, light });
  const kinds: [name: string, w: number, spring: Recolor, autumn: Recolor][] = [
    ['copada', 5, leaf(94, 1.05, 0.05), leaf(24, 1.55, 0.06)],
    ['aberta', 5, leaf(345, 2, 0.2), leaf(14, 2, 0.04)],
    ['estreita', 3, leaf(80, 1, 0.04), leaf(44, 1.1, 0.03)],
    ['inclinada', 5, leaf(274, 0.7, 0.18), leaf(4, 1.25, 0.05)],
    ['dupla', 5, leaf(100, 0.95, 0.04), leaf(34, 1.45, 0.06)],
    ['caida', 5, leaf(86, 1.3, 0.03), leaf(50, 1.6, 0)],
  ];
  const out: Record<string, Piece> = {};
  kinds.forEach(([name, w, spring, autumn], n) => {
    const h = 7;
    const summer = () => liftDarks(planted(name, w, h, 'arvores_rua'));
    const id = `prop_arvore_rua_${name}`;
    out[id] = { file: '', w, h, build: () => snowBed(withSnow(dusted(tintAbove(summer(), [leaf(118, 0.4, -0.06)], BED), 0.14, BED), 97 + n, 6), [23, 13, 22, 1.24]) };
    out[`summer_${id}`] = { file: '', w, h, build: summer };
    out[`spring_${id}`] = { file: '', w, h, build: () => tintAbove(summer(), [spring], BED) };
    out[`autumn_${id}`] = { file: '', w, h, build: () => tintAbove(summer(), [autumn], BED) };
  });
  return out;
}

/** Uma linha do muro do beco: a última coluna veio com o contorno cinza; repete a vizinha para os tijolos emendarem. */
function wallTile(src: PNG, y0: number): PNG {
  const png = sliceRows(src, y0);
  for (let y = 0; y < png.height; y++) for (let c = 0; c < 4; c++) png.data[(y * png.width + png.width - 1) * 4 + c] = png.data[(y * png.width + png.width - 2) * 4 + c]!;
  return png;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

const inRange = (h: number, [a, b]: [number, number]) => (a <= b ? h >= a && h <= b : h >= a || h <= b);

function recolor(png: PNG, rcs: Recolor | Recolor[]): void {
  const list = Array.isArray(rcs) ? rcs : [rcs];
  for (let i = 0; i < png.data.length; i += 4) {
    if (!png.data[i + 3]) continue;
    const [h, s, l] = rgbToHsl(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!);
    const rc = list.find((c) => inRange(h, c.from) && (c.maxLight === undefined || l <= c.maxLight));
    if (s < 0.12 || !rc) continue;
    const sat = rc.setSat !== undefined ? rc.setSat : Math.min(1, s * (rc.sat ?? 1));
    const [r, g, b] = hslToRgb(rc.hue, sat, Math.max(0, Math.min(1, l + (rc.light ?? 0))));
    png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b;
  }
}

function load(p: Piece, variant = 0): PNG {
  let png: PNG = p.build ? p.build(variant) : PNG.sync.read(readFileSync(`${SRC}/${p.file}`));
  const h = p.h + (p.rise ?? 0);
  if (png.width !== p.w * TS || png.height !== h * TS) {
    throw new Error(`${p.file}: ${png.width}x${png.height}, esperado ${p.w * TS}x${h * TS} (${p.w}x${h} tiles)`);
  }
  if (p.rows) png = pickRows(png, p.rows);
  if (p.recolor) recolor(png, p.recolor);
  if (p.after) png = p.after(png);
  if (p.wear) wear(png, 7 + variant * 101);
  if (p.over) {
    const o = PNG.sync.read(readFileSync(`${SRC}/${p.over.file}`));
    for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) {
      const X = x + p.over.dx, Y = y + p.over.dy;
      if (X < 0 || Y < 0 || X >= png.width || Y >= png.height) continue;
      const s = (y * o.width + x) * 4, d = (Y * png.width + X) * 4, a = o.data[s + 3]! / 255;
      if (!a) continue;
      for (let c = 0; c < 3; c++) png.data[d + c] = Math.round(o.data[s + c]! * a + png.data[d + c]! * (1 - a));
      png.data[d + 3] = Math.max(png.data[d + 3]!, o.data[s + 3]!);
    }
  }
  return png;
}

/**
 * Reboco (parede lisa) desenhado no código: a cor de base com uma textura bem leve de manchas e pontinhos, que emenda
 * nos quatro lados (o ruído é de uma grade que dá a volta). Hoje só a parede gasta do começo sai daqui; as novas são de art/cafe-surfaces.ts.
 */
function plaster([r, g, b]: [number, number, number], seed: number, blotch = 0.025): PNG {
  const out = blank(TS, TS);
  const N = 8; // grade do ruído (dá a volta: emenda)
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const grid = Array.from({ length: N * N }, () => rnd());
  const at = (gx: number, gy: number) => grid[((gy % N) + N) % N * N + (((gx % N) + N) % N)]!;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const fx = (x / TS) * N, fy = (y / TS) * N;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(fx - x0), ty = smooth(fy - y0);
    const v = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
    // Manchas quase lisas (o reboco velho pede mais: blotch 0.08) e um pontinho mais escuro de vez em quando.
    let k = 1 + (v - 0.5) * blotch;
    if (rnd() < 0.025) k -= blotch * 0.75;
    const i = (y * TS + x) * 4;
    out.data[i] = Math.round(Math.min(255, r * k)); out.data[i + 1] = Math.round(Math.min(255, g * k)); out.data[i + 2] = Math.round(Math.min(255, b * k)); out.data[i + 3] = 255;
  }
  return out;
}

/** A peça com `rise` tiles vazios em cima (para desenhar o que sobe acima dela). */
function raised(png: PNG, rise: number): PNG {
  const out = new PNG({ width: png.width, height: png.height + rise * TS });
  png.data.copy(out.data, rise * TS * png.width * 4);
  return out;
}

/** Nova imagem com as linhas escolhidas da origem (mesma largura). */
function pickRows(src: PNG, rows: number[]): PNG {
  const out = new PNG({ width: src.width, height: rows.length });
  rows.forEach((sy, y) => src.data.copy(out.data, y * src.width * 4, sy * src.width * 4, (sy + 1) * src.width * 4));
  return out;
}

/** Piso/parede velhos: mais escuros e desbotados, com pintinhas de sujeira (semente fixa: sempre igual). */
function wear(png: PNG, seed = 7): void {
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < png.data.length; i += 4) {
    const r = png.data[i]!, g = png.data[i + 1]!, b = png.data[i + 2]!, l = (r + g + b) / 3;
    const dirt = rnd() < 0.04 ? 0.78 : 1;
    png.data[i] = Math.round((r * 0.7 + l * 0.3) * 0.86 * dirt + 6);
    png.data[i + 1] = Math.round((g * 0.7 + l * 0.3) * 0.84 * dirt + 4);
    png.data[i + 2] = Math.round((b * 0.7 + l * 0.3) * 0.8 * dirt);
  }
}

/** Arruma as peças em linhas de `columns` tiles, na ordem da lista. */
function autoLayout(sheet: Sheet): number {
  let col = 0, row = 0, rowH = 0;
  for (const p of Object.values(sheet.layout)) {
    if (col + p.w * (p.variants ?? 1) > sheet.columns) { row += rowH; col = 0; rowH = 0; }
    p.col = col; p.row = row;
    col += p.w * (p.variants ?? 1); rowH = Math.max(rowH, p.h + (p.rise ?? 0));
  }
  return row + rowH;
}


// ---------- Balcões de tampo fundo (3 modelos, decisão 065) ----------
// Cada modelo veio como um balcão de 3 tiles (192x64). As peças saem fatiando nos painéis da frente,
// repetindo/tirando colunas de dentro do painel para dar 64 px (como no balcão antigo do café).
// O modelo 1 veio com a pia na ponta esquerda: o tampo dela é refeito com o tampo do meio.
interface CounterModel { file: string; p1r: number; p2r: number; hasSink?: boolean; slats?: boolean }
const BT = 'balcao_teste';
const COUNTERS: Record<string, CounterModel> = {
  m1: { file: `${BT}/modelo1_com_pia.png`, p1r: 61, p2r: 121, hasSink: true },
  a: { file: `${BT}/balcao_pia_var_a_sem_pia.png`, p1r: 62, p2r: 120 },
  b: { file: `${BT}/balcao_pia_var_b_sem_pia.png`, p1r: 63, p2r: 127, slats: true },
};
const SINK = { file: `${BT}/modelo1_com_pia.png`, x0: 15, x1: 52, y0: 2, y1: 32 };

const isSinkPixel = (d: Buffer, i: number) => {
  const r = d[i]!, g = d[i + 1]!, b = d[i + 2]!, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return d[i + 3]! > 0 && ((mx - mn < 24 && mx > 55) || (r + g + b) / 3 < 70);
};

/** Imagem do modelo sem a pia (o tampo sob a pia vem da mesma linha, 64 px à direita). */
function counterStrip(m: CounterModel): PNG {
  const png = readPng(`${SRC}/${m.file}`);
  if (m.hasSink) {
    for (let y = SINK.y0; y <= SINK.y1; y++) for (let x = SINK.x0; x <= SINK.x1; x++) {
      const i = (y * png.width + x) * 4;
      if (isSinkPixel(png.data, i)) png.data.copy(png.data, i, i + 64 * 4, i + 64 * 4 + 4);
    }
  }
  return png;
}

function columns(src: PNG, cols: number[]): PNG {
  const out = new PNG({ width: cols.length, height: src.height });
  cols.forEach((sx, x) => { for (let y = 0; y < src.height; y++) src.data.copy(out.data, (y * cols.length + x) * 4, (y * src.width + sx) * 4, (y * src.width + sx) * 4 + 4); });
  return out;
}

/** Fatia um modelo em ponta esquerda, meio, ponta direita e peça única (64 px cada). */
function counterPiece(model: string, part: 'left' | 'mid' | 'right' | 'single'): PNG {
  const m = COUNTERS[model]!, src = counterStrip(m), W = src.width;
  if (m.slats) return columns(src, { left: range(0, 63), mid: range(64, 127), right: range(128, 191), single: [...range(0, 31), ...range(W - 32, W - 1)] }[part]);
  const emptyCol = (x: number) => { for (let y = 0; y < src.height; y++) if (src.data[(y * W + x) * 4 + 3]) return false; return true; };
  const fit = (cols: number[], center: number) => {
    while (cols.length < 64) cols.splice(cols.indexOf(center) + 1, 0, center);
    // Sobrando: primeiro a margem transparente da ponta (fica 2 px), depois colunas lisas do painel, entre a emenda e o
    // enfeite do meio. Nunca o contorno: o indexOf(center) dava -1 depois da primeira e o splice(-1) apagava a última
    // coluna (a ponta direita saía sem contorno).
    while (cols.length > 64 && emptyCol(cols[cols.length - 1]!) && emptyCol(cols[cols.length - 3]!)) cols.pop();
    while (cols.length > 64) cols.splice(Math.floor(cols.length / 4), 1);
    return cols;
  };
  const left = fit(range(0, m.p1r), Math.round(m.p1r / 2));
  const mid = fit(range(m.p1r + 1, m.p2r), Math.round((m.p1r + m.p2r) / 2));
  const right = fit(range(m.p2r + 1, W - 1), Math.round((m.p2r + W) / 2));
  return columns(src, { left, mid, right, single: [...range(0, 31), ...range(W - 32, W - 1)] }[part]);
}

/** Cola a cuba e a torneira do modelo 1 no meio de uma peça. */
function withSink(tile: PNG, dx = -2): PNG {
  const s = readPng(`${SRC}/${SINK.file}`);
  for (let y = SINK.y0; y <= SINK.y1; y++) for (let x = SINK.x0; x <= SINK.x1; x++) {
    const i = (y * s.width + x) * 4;
    if (!isSinkPixel(s.data, i)) continue;
    const X = x + dx; if (X < 0 || X >= tile.width) continue;
    s.data.copy(tile.data, (y * tile.width + X) * 4, i, i + 4);
  }
  return tile;
}

// ---------- Sujeira desenhada por código ----------

function readPng(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

/** Só o buraco preto da peça (o miolo preto, cada linha preenchida de ponta a ponta), encostado na base do tile. */
function holeOnly(src: PNG): PNG {
  const W = src.width, H = src.height;
  const dark = (i: number) => src.data[i * 4 + 3]! > 0 && (src.data[i * 4]! + src.data[i * 4 + 1]! + src.data[i * 4 + 2]!) / 3 < 10;
  let seed = -1;
  for (let y = H - 1; y >= 0 && seed < 0; y--) if (dark(y * W + (W >> 1))) seed = y * W + (W >> 1);
  const keep = new Set<number>([seed]);
  for (const stack = [seed]; stack.length; ) {
    const i = stack.pop()!, x = i % W, y = (i / W) | 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      const n = ny * W + nx;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && !keep.has(n) && dark(n)) { keep.add(n); stack.push(n); }
    }
  }
  const span = new Map<number, [number, number]>();
  for (const i of keep) {
    const x = i % W, y = (i / W) | 0, [a, b] = span.get(y) ?? [x, x];
    span.set(y, [Math.min(a, x), Math.max(b, x)]);
  }
  const bottom = Math.max(...span.keys());
  const out = blank(W, H);
  for (const [y, [a, b]] of span) for (let x = a; x <= b; x++) src.data.copy(out.data, ((y + H - 1 - bottom) * W + x) * 4, seed * 4, seed * 4 + 4);
  return out;
}

function blank(w: number, h: number): PNG {
  return new PNG({ width: w, height: h });
}

function plot(png: PNG, x: number, y: number, rgb: [number, number, number], a = 255): void {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const d = (y * png.width + x) * 4;
  png.data[d] = rgb[0]; png.data[d + 1] = rgb[1]; png.data[d + 2] = rgb[2]; png.data[d + 3] = Math.max(png.data[d + 3]!, a);
}

function line(png: PNG, x0: number, y0: number, x1: number, y1: number, rgb: [number, number, number], a = 255): void {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    plot(png, x0, y0, rgb, a);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** Teia de canto: raios saindo do canto de cima e fios em arco (pontos dos raios ligados). */
function web(w: number, r: number, mirror: boolean): PNG {
  const png = blank(w, w);
  const light: [number, number, number] = [214, 210, 202], dark: [number, number, number] = [150, 146, 140];
  const spokes = [0, 14, 30, 46, 62, 78, 90].map((d) => (d * Math.PI) / 180);
  const pt = (ang: number, rad: number): [number, number] => {
    const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
    return [mirror ? w - 1 - x : x, y];
  };
  for (const a of spokes) { const [x, y] = pt(a, r); line(png, mirror ? w - 1 : 0, 0, x, y, dark, 230); }
  for (const rad of [18, 34, 52, 72, 94]) {
    if (rad > r) break;
    for (let i = 0; i < spokes.length - 1; i++) {
      const [x0, y0] = pt(spokes[i]!, rad - 3 + (i % 2) * 4), [x1, y1] = pt(spokes[i + 1]!, rad + 1 - (i % 2) * 3);
      line(png, x0, y0, x1, y1, i % 2 ? light : dark, 210);
    }
  }
  return png;
}

/** Teias na janela: duas teias pequenas nos cantos de cima e alguns fios soltos. */
function windowWebs(): PNG {
  const png = blank(128, 128), l = web(128, 46, false), rr = web(128, 46, true);
  for (let i = 0; i < png.data.length; i += 4) for (const src of [l, rr]) if (src.data[i + 3]) src.data.copy(png.data, i, i, i + 4);
  const grey: [number, number, number] = [196, 192, 186];
  line(png, 46, 2, 70, 60, grey, 180); line(png, 82, 4, 60, 70, grey, 170); line(png, 64, 0, 64, 90, grey, 150);
  return png;
}

/** Raio de sol: faixa diagonal de luz quente, transparente, com pontinhos de poeira. */
function sunbeam(w: number, h: number): PNG {
  const png = blank(w, h);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const left = 10 + y * 0.42, right = 64 + y * 0.42;
    if (x < left || x > right) continue;
    const edge = Math.min(x - left, right - x);
    const a = Math.min(70, 18 + edge * 2.2) * (1 - y / h * 0.45);
    plot(png, x, y, [255, 236, 170], Math.round(a));
    if (rnd() < 0.006) plot(png, x, y, [255, 250, 225], 200);
  }
  return png;
}

/** Junta pedaços (arquivo, x, y) numa peça maior. */
function compose(w: number, h: number, parts: [string, number, number][]): PNG {
  const png = blank(w, h);
  for (const [file, ox, oy] of parts) {
    const src = readPng(`${SRC}/${file}`);
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      const s = (y * src.width + x) * 4;
      if (!src.data[s + 3]) continue;
      const X = ox + x, Y = oy + y;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      src.data.copy(png.data, (Y * w + X) * 4, s, s + 4);
    }
  }
  return png;
}

/** Apaga as primeiras linhas (o Pixen desenhou um xadrez de fundo no topo do escorrido). */
function clearTop(png: PNG, rows: number): PNG {
  png.data.fill(0, 0, rows * png.width * 4);
  return png;
}

// Equipamentos e pia: tiras de animação no mesmo arranjo das folhas antigas (parado, preparo, pronto),
// para o jogo continuar igual (tilesets.json: animation). Os quadros de preparo vêm do animate_image do PixelLab;
// o "pronto" é o último quadro com um brilho desenhado por código; a pia ganha louça suja/limpa por cima.
const EQ = `${SRC}/cafe_equip`;

function paste(dst: PNG, src: PNG, col: number, row: number, dx = 0, dy = 0): void {
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    const X = col * TS + x + dx, Y = row * TS + y + dy;
    if (X < col * TS || Y < row * TS || X >= (col + 1) * TS || Y >= (row + 1) * TS) continue;
    const s = (y * src.width + x) * 4, d = (Y * dst.width + X) * 4, a = src.data[s + 3]! / 255;
    if (!a) continue;
    for (let c = 0; c < 3; c++) dst.data[d + c] = Math.round(src.data[s + c]! * a + dst.data[d + c]! * (1 - a) * (dst.data[d + 3]! / 255));
    dst.data[d + 3] = Math.max(dst.data[d + 3]!, src.data[s + 3]!);
  }
}

/** Brilho de "pronto": estrelinha amarela no canto de cima à direita da célula. */
function sparkle(dst: PNG, col: number, row: number): void {
  const cx = col * TS + 54, cy = row * TS + 8;
  const px = (x: number, y: number, rgb: [number, number, number]) => {
    const d = (y * dst.width + x) * 4;
    dst.data[d] = rgb[0]; dst.data[d + 1] = rgb[1]; dst.data[d + 2] = rgb[2]; dst.data[d + 3] = 255;
  };
  for (let k = -4; k <= 4; k++) { px(cx + k, cy, [255, 236, 150]); px(cx, cy + k, [255, 236, 150]); }
  for (let k = -2; k <= 2; k++) { px(cx + k, cy, [255, 250, 220]); px(cx, cy + k, [255, 250, 220]); }
  px(cx, cy, [255, 255, 255]);
}

/** Copia do quadro parado as linhas de cima (o PixelLab desenhou um pão em cima do forno; só a janela anima). */
function keepTop(frame: PNG, base: PNG, rows: number): PNG {
  const out = PNG.sync.read(PNG.sync.write(frame));
  base.data.copy(out.data, 0, 0, rows * base.width * 4);
  return out;
}


interface Strip { image: string; pieces: string; columns: number; rows: { name: string; frames: (dst: PNG, row: number) => void }[] }

const anim = (name: string, i: number) => readPng(`${EQ}/anim_${name}_${i}.png`);
/** Linha padrão: parado, 4 de preparo, pronto (último de preparo + brilho). */
const equipRow = (name: string, work = [1, 2, 3, 4], fix?: (f: PNG) => PNG, ready?: number) => (dst: PNG, row: number) => {
  const f = (i: number) => (fix ? fix(anim(name, i)) : anim(name, i));
  paste(dst, anim(name, 0), 0, row);
  work.forEach((w, k) => paste(dst, f(w), 1 + k, row));
  paste(dst, f(ready ?? work[work.length - 1]!), 5, row);
  sparkle(dst, 5, row);
};

const STRIPS: Strip[] = [
  {
    image: 'public/assets/objects/equipment/anim_kitchen_equipment_pixellab.png',
    pieces: 'data/tilesets/equipamentos.json',
    columns: 6,
    rows: [
      { name: 'bule', frames: equipRow('bule') },
      { name: 'liquidificador', frames: equipRow('liquidificador') },
      { name: 'espremedor', frames: equipRow('espremedor') },
      { name: 'fogao', frames: equipRow('fogao') },
      { name: 'forno', frames: equipRow('forno', [1, 2, 3, 2], (f) => keepTop(f, anim('forno', 0), 22), 3) },
    ],
  },
  { image: 'public/assets/objects/equipment/anim_coffee_maker_pixellab.png', pieces: 'data/tilesets/cafeteira.json', columns: 6, rows: [{ name: 'cafeteira', frames: equipRow('espresso') }] },
  {
    image: 'public/assets/objects/equipment/anim_sink_pixellab.png',
    pieces: 'data/tilesets/pia.json',
    columns: 7,
    rows: [{
      name: 'pia',
      // 0 vazia, 1 louça suja, 2-5 lavando, 6 louça limpa (tilesets.json: work [2,5], dirty 1, clean 6).
      frames: (dst, row) => {
        const base = anim('piam1', 0);
        paste(dst, base, 0, row);
        paste(dst, base, 1, row); paste(dst, readPng(`${EQ}/obj_7.png`), 1, row, 2, -6);
        [1, 2, 3, 4].forEach((w, k) => paste(dst, anim('piam1', w), 2 + k, row));
        paste(dst, base, 6, row); paste(dst, readPng(`${EQ}/obj_8.png`), 6, row, -4, -6);
      },
    }],
  },
];

const ONLY = process.argv.slice(2);

// Contorno padronizado (polimento, fase 4; guia de estilo, seção 4): o contorno de toda peça é marrom-escuro fino.
// RECOLOR: peças com o contorno preto ou cinza: a borda escura vira marrom, guardando a diferença entre os tons.
// ADD: peças sem contorno: o anel da borda vira marrom-escuro. De fora: plantas e folhagem (com borda em cada folha,
// escurecem demais), o expositor de doces e o novelo, que ficaram pesados. Só a borda de fora conta (não os vãos de dentro). Só a borda (pixels encostados no transparente) muda; o
// miolo fica igual. Nomes do catálogo (data/tiles.json, com o prefixo da folha).
const OUTLINE_RECOLOR = new Set([
  'table_round', 'chair_back', 'sofa', 'cat_condo', 'scratch_post', 'cushion_mint', 'cushion_sky', 'cushion_lav', 'cushion_butter',
  'cat_bed', 'water_bowl', 'plant_pot', 'cactus', 'flower_vase', 'chair_left', 'chair_right', 'prop_lousa_cafe', 'yard_banquinho_ceramica',
  'spring_prop_lousa_cafe', 'summer_prop_lousa_cafe', 'autumn_prop_lousa_cafe', 'pl1_cookie_jar_a_full', 'pl1_cookie_jar_a_empty',
  'sofa_ceu', 'cat_bed_rosa', 'cat_bed_lilas', 'market_freezer_ilha', 'market_expositor_ponta', 'market_expositor_ponta_esq',
  'market_expositor_ponta_dir', 'table_wide_oval', 'yard_vaso_baixo_b', 'eletro_robo_base', 'pet_novelo_lilas', 'pet_toquinha',
  'pet_arranhador_papelao', 'decor_obra_cone', 'decor_cacto_bracos', 'decor_natal_globo_gato', 'decor_natal_globo_cafe',
  'prop_arvore_jovem', 'prop_arvore_jovem_b', 'prop_arvore_jovem_c',
]);
const OUTLINE_ADD = new Set([
  'market_geladeira_bebidas', 'market_geladeira_pet', 'market_gondola_pet', 'display_case', 'decor_vitrine_vazia',
  'prop_enfeite_a',
]);
/**
 * Contorno num tom mais escuro da própria peça (art/self-outline.ts; docs/ESTUDO_CONTORNO.md), por folha. Entra uma
 * parte do jogo por vez: o café, o mercado, a clínica, o quintal, a praça e a rua. Paredes, muros, sebes, chão, neve do chão,
 * fundos e fachadas ficam de fora.
 */
const SELF_OUTLINE_SHEETS = new Set([
  'pixellab_lote01', 'pixellab_cafe', 'pixellab_cafe_cores', 'pixellab_mesas', 'pixellab_comodos', 'pixellab_comodos_portas',
  'pixellab_feira', 'pixellab_inauguracao', 'pixellab_pendentes', 'pixellab_pet', 'pixellab_eletro', 'pixellab_quarto', 'pixellab_decor', 'equipamentos', 'cafeteira', 'pia',
  'pixellab_market', 'pixellab_market_novos', 'pixellab_vet', 'pixellab_vet_novos', 'pixellab_quintal', 'pixellab_quintal_novos',
  'pixellab_jardim', 'pixellab_beco', 'pixellab_praca_neve', 'pixellab_rua_objetos', 'pixellab_rua_enfeites',
  'pixellab_natureza', 'pixellab_arvores_rua',
]);
const SELF_OUTLINE_SKIP = /(^|_)(parede|divisoria|muro|sebe|chao|piso|facade|fachada|fundo|grama|mato|folhas_secas|neve_poca|neve_monte|monte_neve|pedra_[ab]|prop_planta)(_|$)/;
/** Objetos que o padrão acima pegaria pelo nome. */
const SELF_OUTLINE_KEEP = new Set(['yard_luminaria_parede_sebe', 'yard_lampada_chao']);
/** Prateleiras cheias: todas as linhas de dentro mudam, senão uns potes ficam claros e outros pretos. */
const SELF_OUTLINE_ALL = /prateleira_corredor|expositor_ponta|gondola|prop_arvore_(rua|alta)/;
/** Copas: o contorno marrom antigo vira o tom da folhagem. A neve por cima (snow_) fica de fora. */
const SELF_OUTLINE_LEAFY = /^(?!snow_).*(arvore|muda|topiaria|abeto)/;
/** Imagem solta (veículos e robôs), inteira. */
const selfOutlined = (png: PNG): PNG => { selfOutline(png, 0, 0, png.width, png.height); return png; };
const sheetName = (pieces: string) => pieces.replace(/^.*\//, '').replace('.json', '');
const TILESETS = JSON.parse(readFileSync('data/tilesets.json', 'utf8')) as { sheets: { pieces: string; prefix?: string }[] };

/**
 * A borda de fora da área (x0, y0, w, h) da folha: pixels opacos encostados (8 direções) no transparente de FORA da peça,
 * o que se alcança a partir da beira da área sem atravessar o desenho. Os vãos de dentro (o vidro da vitrine, entre os
 * doces) não contam: o contorno fica só em volta do móvel.
 */
function outlinePass(out: PNG, x0: number, y0: number, w: number, h: number, mode: 'recolor' | 'add'): number {
  const op = (x: number, y: number) => x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && out.data[(y * out.width + x) * 4 + 3]! > 100;
  const lum = (i: number) => 0.299 * out.data[i]! + 0.587 * out.data[i + 1]! + 0.114 * out.data[i + 2]!;
  // O transparente de fora: enchente a partir da beira da área.
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (x: number, y: number) => {
    const k = (y - y0) * w + (x - x0);
    if (!outside[k] && !op(x, y)) { outside[k] = 1; stack.push(x, y); }
  };
  for (let x = x0; x < x0 + w; x++) { seed(x, y0); seed(x, y0 + h - 1); }
  for (let y = y0; y < y0 + h; y++) { seed(x0, y); seed(x0 + w - 1, y); }
  while (stack.length) {
    const y = stack.pop()!, x = stack.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx!, ny = y + dy!;
      if (nx >= x0 && ny >= y0 && nx < x0 + w && ny < y0 + h) seed(nx, ny);
    }
  }
  const isOut = (x: number, y: number) => x < x0 || y < y0 || x >= x0 + w || y >= y0 + h || outside[(y - y0) * w + (x - x0)] === 1;
  const edge: number[] = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!op(x, y)) continue;
    let open = false;
    for (let dy = -1; dy <= 1 && !open; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && isOut(x + dx, y + dy)) { open = true; break; }
    if (open) edge.push((y * out.width + x) * 4);
  }
  let n = 0;
  for (const i of edge) {
    const l = lum(i);
    let rgb: [number, number, number] | null = null;
    // Do mais escuro ao mais claro do contorno: marrom quase preto (#1e0f06) até o marrom do guia (#5c3420).
    if (mode === 'recolor' && l < 80) { const t = l / 80; rgb = [30 + t * 62, 15 + t * 37, 6 + t * 26]; }
    if (mode === 'add' && l >= 80) rgb = [52, 28, 16];
    if (!rgb) continue;
    out.data[i] = Math.round(rgb[0]); out.data[i + 1] = Math.round(rgb[1]); out.data[i + 2] = Math.round(rgb[2]);
    n++;
  }
  return n;
}

const outlined: string[] = [];
for (const sheet of SHEETS) {
  if (ONLY.length && !ONLY.some((o) => sheet.pieces.includes(o))) continue;
  const rows = sheet.auto ? autoLayout(sheet) : sheet.rows!;
  const out = new PNG({ width: sheet.columns * TS, height: rows * TS });
  const pieces: Record<string, { col: number; row: number; w_tiles: number; h_tiles: number; variants?: number; rise?: number }> = {};
  for (const [name, p] of Object.entries(sheet.layout)) {
    for (let v = 0; v < (p.variants ?? 1); v++) {
      const png = load(p, v);
      const dy = p.dy ?? 0;
      for (let y = 0; y + dy < png.height; y++) {
        for (let x = 0; x < png.width; x++) {
          const sx = p.mirror ? png.width - 1 - x : x;
          const src = (y * png.width + sx) * 4;
          const dst = ((p.row! * TS + y + dy) * out.width + (p.col! + v * p.w) * TS + x) * 4;
          png.data.copy(out.data, dst, src, src + 4);
        }
      }
    }
    pieces[name] = { col: p.col!, row: p.row!, w_tiles: p.w, h_tiles: p.h, ...(p.variants ? { variants: p.variants } : {}), ...(p.rise ? { rise: p.rise } : {}) };
    for (const alias of p.aliases ?? []) pieces[alias] = pieces[name]!;
    // Contorno padronizado: pelo nome no catálogo (com o prefixo da folha) ou um dos apelidos.
    const prefix = TILESETS.sheets.find((t) => sheet.pieces.endsWith(t.pieces))?.prefix ?? '';
    const names = [name, prefix + name, ...(p.aliases ?? []), ...(p.aliases ?? []).map((a) => prefix + a)];
    const mode = names.some((n) => OUTLINE_RECOLOR.has(n)) ? 'recolor' : names.some((n) => OUTLINE_ADD.has(n)) ? 'add' : null;
    if (mode) outlined.push(`${prefix + name} (${mode}: ${outlinePass(out, p.col! * TS, p.row! * TS, p.w * (p.variants ?? 1) * TS, (p.h + (p.rise ?? 0)) * TS, mode)} px)`);
    if (SELF_OUTLINE_SHEETS.has(sheetName(sheet.pieces)) && (names.some((n) => SELF_OUTLINE_KEEP.has(n)) || !SELF_OUTLINE_SKIP.test(name))) {
      for (let v = 0; v < (p.variants ?? 1); v++) selfOutline(out, (p.col! + v * p.w) * TS, p.row! * TS, p.w * TS, (p.h + (p.rise ?? 0)) * TS, { allLines: SELF_OUTLINE_ALL.test(name), leafy: SELF_OUTLINE_LEAFY.test(name) });
    }
  }
  mkdirSync(sheet.image.slice(0, sheet.image.lastIndexOf('/')), { recursive: true });
  writeFileSync(sheet.image, PNG.sync.write(out));
  writeFileSync(sheet.pieces, JSON.stringify({ tileSize: TS, columns: sheet.columns, rows, pieces }, null, 1) + '\n');
  console.log(`${sheet.image}: ${Object.keys(pieces).length} peças`);
}
if (outlined.length) console.log(`contorno padronizado: ${outlined.length} peças\n  ${outlined.join('\n  ')}`);
for (const strip of STRIPS) {
  if (ONLY.length && !ONLY.some((o) => strip.pieces.includes(o))) continue;
  const out = new PNG({ width: strip.columns * TS, height: strip.rows.length * TS });
  const pieces: Record<string, { col: number; row: number; w_tiles: number; h_tiles: number; first_tile_id: number }> = {};
  strip.rows.forEach((r, row) => {
    r.frames(out, row);
    pieces[r.name] = { col: 0, row, w_tiles: 1, h_tiles: 1, first_tile_id: row * strip.columns };
  });
  if (SELF_OUTLINE_SHEETS.has(sheetName(strip.pieces))) {
    for (let r = 0; r < strip.rows.length; r++) for (let c = 0; c < strip.columns; c++) selfOutline(out, c * TS, r * TS, TS, TS);
  }
  writeFileSync(strip.image, PNG.sync.write(out));
  writeFileSync(strip.pieces, JSON.stringify({ tileSize: TS, columns: strip.columns, rows: strip.rows.length, pieces }, null, 1) + '\n');
  console.log(`${strip.image}: ${strip.rows.length} linha(s) de animação`);
}
// Com filtro, só as folhas pedidas (os ícones e mini games ficam como estão).
if (ONLY.length) process.exit(0);

// ---------- Imagem grande de item (256 px, revealImage em data/items.json) ----------
writeFileSync('public/assets/icons/chave_padaria_256.png', readFileSync(`${SRC}/icones_chave_vassoura/chave_padaria_256.png`));

// ---------- Ícones (64 px) ----------
/** Peças do lote de louça/peixes que não são ícones (viram tiles dos cômodos ou esconderijos do mini game). */
const ICON_SKIP = new Set(['casinha_gato', 'cama_ao_sol', 'mato', 'porta_fechada', 'porta_cadeado', 'esconderijo_cesto', 'esconderijo_caixote', 'esconderijo_vaso']);
// Os 4 lotes de icones/ (obj_N.png na ordem de escolhas.json) numa folha de 8 colunas, na mesma ordem.
// data/icons.json aponta os ícones para esta folha (sheet "pixellab", tileSize 64).
{
  const lots = JSON.parse(readFileSync(`${SRC}/icones/escolhas.json`, 'utf8')) as Record<string, unknown>;
  const louca = JSON.parse(readFileSync(`${SRC}/louca_peixes/escolhas.json`, 'utf8')) as Record<'lote_A' | 'lote_B', string[]>;
  const names = [
    ...(['loja', 'ingredientes', 'bebidas', 'comidas'] as const).flatMap((lot) => (lots[lot] as string[]).map((name, i) => ({ name, file: `${SRC}/icones/${lot}/obj_${i}.png` }))),
    ...(['lote_A', 'lote_B'] as const).flatMap((lot) => louca[lot].map((name, i) => ({ name, file: `${SRC}/louca_peixes/${lot}/obj_${i}.png` }))).filter(({ name }) => !ICON_SKIP.has(name)),
    ...([['mantinha', 7], ['caixa_bilhete', 8], ['pegadas_lama', 3]] as const).map(([name, i]) => ({ name, file: `${SRC}/provisorios/obj_${i}.png` })),
    // Chaves e vassoura na arte nova (icones_chave_vassoura/escolhas.json).
    ...(['chave_padaria', 'chave_enferrujada', 'vassoura'] as const).map((name) => ({ name, file: `${SRC}/icones_chave_vassoura/${name}.png` })),
    // Varinha e escova (itens dos cuidados) e o balão "se recompondo" (energia), gerados depois.
    ...(['varinha', 'escova', 'recompondo'] as const).map((name) => ({ name, file: `${SRC}/icones_extra/${name}.png` })),
    // Biscoito de patinha (receita bônus dos selos): o disco verde com pata do pedido 04 (aprovado como almofada, sem uso).
    { name: 'biscoito_patinha', file: `${SRC}/04_cafe_4/obj_5.png` },
    // Confeitaria (receitas da vitrine): fatias, bolos inteiros, croissants, cupcakes, macarons e biscoitos de peixe dos
    // pedidos 03 e 04, e as amêndoas e a fatia de matcha do pedido 07 (escolhas.json).
    ...([
      ['fatia_morango', '03_cafe_3/obj_2'], ['fatia_chocolate', '03_cafe_3/obj_3'], ['fatia_limao', '03_cafe_3/obj_4'],
      ['bolo_morango', '03_cafe_3/obj_8'], ['bolo_chocolate_gatinho', '03_cafe_3/obj_9'], ['bolo_matcha', '03_cafe_3/obj_10'],
      ['croissant', '03_cafe_3/obj_11'], ['croissant_amendoa', '03_cafe_3/obj_12'], ['pain_au_chocolat', '03_cafe_3/obj_13'],
      ['cupcake_gatinho', '03_cafe_3/obj_14'], ['cupcake_baunilha', '03_cafe_3/obj_15'],
      ['macarons_pilha', '04_cafe_4/obj_12'], ['macarons_piramide', '04_cafe_4/obj_13'], ['macarons_gatinho', '04_cafe_4/obj_14'],
      ['biscoito_peixe_laranja', '04_cafe_4/obj_2'], ['biscoito_peixe_glace', '04_cafe_4/obj_3'], ['biscoito_peixe_rosa', '04_cafe_4/obj_4'],
      ['amendoa', '07_confeitaria/amendoa'], ['fatia_matcha', '07_confeitaria/fatia_matcha'],
    ] as const).map(([name, file]) => ({ name, file: `${SRC}/${file}.png` })),
    // Cardápio das estações (pedido 08): os especiais, a abóbora, o panetone (Natal) e a rabanada (Ano Novo).
    ...(['chocolate_quente', 'cha_camomila_mel', 'torta_morango', 'fatia_torta_morango', 'cha_gelado_frutas_vermelhas', 'sorvete_morango', 'cha_gelado_limao', 'pao_de_mel', 'latte_abobora', 'abobora', 'panetone', 'fatia_panetone', 'rabanada'] as const).map((name) => ({ name, file: `${SRC}/08_estacoes/${name}.png` })),
    // Natal (pedido 09): os presentes que não são enfeite (o cachecol do Tião e os biscoitos do Joca).
    ...(['cachecol', 'biscoito_osso'] as const).map((name) => ({ name, file: `${SRC}/09_natal/${name}.png` })),
    // Castração: a latinha Recovery (comida úmida do cercadinho), Pro Flash 64x64 com a escova como âncora.
    { name: 'lata_recovery', file: `${SRC}/icones_extra/lata_recovery.png` },
    // Caixa de enfeites de Halloween (volta no fim do outono; abre no outono seguinte).
    { name: 'caixa_halloween', file: `${SRC}/lote_halloween/icone_caixa_hw.png` },
    // Comidas da Semana do Halloween (Pro Flash 64x64, ícones do panetone como estilo).
    ...(['bolo_abobora','fatia_bolo_abobora','cookies_fantasma','cupcake_teia','maca_do_amor','doce_abobora_coco'] as const).map((name) => ({ name, file: `${SRC}/comidas_halloween/${name}.png` })),
    // Ingredientes do verão e do outono: maçã e coco (Pro Flash 64x64, a abóbora como estilo).
    { name: 'maca', file: `${SRC}/fantasia_halloween/maca.png` },
    { name: 'coco', file: `${SRC}/fantasia_halloween/coco.png` },
    // Verão e outono: água de coco e torta de maçã (inteira e fatia).
    ...(['agua_coco', 'torta_maca', 'fatia_torta_maca'] as const).map((name) => ({ name, file: `${SRC}/comidas_halloween/${name}.png` })),
    // Sinais em cima da cabeça dos gatos: operado (tesoura), doente (termômetro) e doença que passa (micróbio). Pro Flash 64x64, a latinha como estilo.
    ...(['sinal_tesoura', 'sinal_termometro', 'sinal_microbio'] as const).map((name) => ({ name, file: `${SRC}/icones_extra/${name}.png` })),
    // Bandeja de frente (Pro Flash 64x64, a bandeja diagonal como estilo): nas mãos, de frente e de costas.
    { name: 'bandeja_frente', file: `${SRC}/icones_extra/bandeja_frente.png` },
    // Pendências de dezembro (pendentes_dez/escolhas.json): a lata de receitas e o pão do seu Antônio e a mistura
    // para chocolate quente.
    ...(['lata_receitas', 'pao_antonio', 'chocolate_quente_mix'] as const).map((name) => ({ name, file: `${SRC}/pendentes_dez/${name}.png` })),
  ];
  const cols = 8;
  const out = new PNG({ width: cols * TS, height: Math.ceil(names.length / cols) * TS });
  names.forEach(({ file }, i) => paste(out, readPng(file), i % cols, Math.floor(i / cols)));
  // Contorno da cor da peça, como nos móveis (as folhas massas, barra e variants já estão com ele no arquivo).
  names.forEach((_, i) => selfOutline(out, (i % cols) * TS, Math.floor(i / cols) * TS, TS, TS));
  const image = 'public/assets/icons/sheets/icon_sheet_pixellab.png';
  writeFileSync(image, PNG.sync.write(out));
  console.log(`${image}: ${names.length} ícones`);
}

// ---------- Vassoura na mão (64x128, para a pose de ação da personagem; data/tools.json: broom.hold) ----------
{
  const dir = 'public/assets/objects/tools';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/broom_hold.png`, PNG.sync.write(readPng(`${SRC}/icones_chave_vassoura/vassoura_mao.png`)));
  console.log(`${dir}/broom_hold.png: vassoura na mão`);
}

// ---------- Esconderijos da Caça ao filhote (64 px, quadro 0 parado) ----------
// src/game/minigames/assets.ts (KITTEN_HUNT) carrega estes arquivos; sem eles o jogo desenha retângulos.
{
  const dir = 'public/assets/minigames/hunt';
  mkdirSync(dir, { recursive: true });
  for (const [file, i] of [['hide_basket', 13], ['hide_crate', 14], ['hide_pot', 15]] as const) {
    writeFileSync(`${dir}/${file}.png`, PNG.sync.write(selfOutlined(readPng(`${SRC}/louca_peixes/lote_B/obj_${i}.png`))));
  }
  console.log(`${dir}: 3 esconderijos`);
}

// ---------- O gato espiando da lixeira e do arbusto (mini game da fuga), 64 px ----------
// Quadros (data/minigames.json: chase.peekFrames): lixeira, arbusto no inverno, na primavera e no verão, no outono.
{
  const out = new PNG({ width: 256, height: 64 });
  ['trash', 'bush_winter', 'bush_summer', 'bush_autumn'].forEach((n, i) => PNG.bitblt(readPng(`${SRC}/minigames/hide/peek_${n}.png`), out, 0, 0, 64, 64, i * 64, 0));
  mkdirSync('public/assets/minigames/chase', { recursive: true });
  writeFileSync('public/assets/minigames/chase/hide_peek.png', PNG.sync.write(out));
  console.log('public/assets/minigames/chase/hide_peek.png: o gato espiando');
}

// ---------- Folha caindo (clima de vento) e bolinha de patê (remédio escondido), 64 px, recortadas no contorno ----------
// WeatherLayer usa a folha (o jogo pinta com as cores de data/seasons.json: weatherFx.wind.colors); PillScene, o patê.
{
  const trimmed = (file: string): PNG => {
    const png = readPng(`${SRC}/lote_pecas6/${file}`);
    let [x0, y0, x1, y1] = [png.width, png.height, -1, -1];
    for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) if (png.data[(y * png.width + x) * 4 + 3]! > 0) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    return cropPng(png, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  };
  mkdirSync('public/assets/fx', { recursive: true });
  if (existsSync(`${SRC}/lote_pecas6/folha.png`)) writeFileSync('public/assets/fx/weather_leaf.png', PNG.sync.write(trimmed('folha.png')));
  if (existsSync(`${SRC}/lote_pecas6/pate.png`)) writeFileSync('public/assets/minigames/pill/paste.png', PNG.sync.write(trimmed('pate.png')));
  console.log('public/assets/fx/weather_leaf.png e minigames/pill/paste.png');
}

// ---------- Peixes da Pescaria (folha 3 x 2 de 64 px, na ordem de "icon" em data/minigames.json) ----------
{
  const order = [2, 3, 4, 5, 6, 7]; // lote_B: prateado, sardinha, atum, salmão, dourado, bota velha
  const out = new PNG({ width: 3 * TS, height: 2 * TS });
  order.forEach((i, k) => paste(out, readPng(`${SRC}/louca_peixes/lote_B/obj_${i}.png`), k % 3, Math.floor(k / 3)));
  order.forEach((_, k) => selfOutline(out, (k % 3) * TS, Math.floor(k / 3) * TS, TS, TS));
  writeFileSync('public/assets/minigames/fishing/icons_fish_pixellab.png', PNG.sync.write(out));
  console.log('public/assets/minigames/fishing/icons_fish_pixellab.png: 6 peixes');
}

// ---------- Entrega relâmpago: bicicleta (128 x 128, 2x2, de lado, para a direita) e porta da casa (64 x 128) ----------
{
  const dir = 'public/assets/minigames/delivery';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/obstacle_bike.png`, PNG.sync.write(selfOutlined(readPng(`${SRC}/provisorios/ciclista_opcoes/estilo_npc.png`))));
  writeFileSync(`${dir}/goal_door.png`, PNG.sync.write(selfOutlined(readPng(`${SRC}/lote01/door64x128.png`))));
  console.log(`${dir}: bicicleta e porta`);
}

// ---------- Furgão de entregas (3x3: 192 x 192, de lado; desenhado em meia escala: data/delivery.json van.scale) ----------
// Branco e azul royal; letreiro "DELIVERY" por código. A versão para a esquerda é a imagem espelhada com o texto escrito depois.
{
  const van = () => pickRows(readPng(`${SRC}/furgao/delivery_192.png`), [...Array.from({ length: 32 }, () => 0), ...range(0, 159)]);
  const mirror = (png: PNG) => columns(png, range(0, png.width - 1).reverse());
  const ink: [number, number, number] = [36, 72, 168], shade: [number, number, number] = [206, 214, 230];
  const dir = 'public/assets/objects/vehicles';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/obj_van_pixellab_right.png`, PNG.sync.write(selfOutlined(signText(van(), 'DELIVERY', [14, 84, 116, 132], ink, shade))));
  writeFileSync(`${dir}/obj_van_pixellab_left.png`, PNG.sync.write(selfOutlined(signText(mirror(van()), 'DELIVERY', [75, 84, 177, 132], ink, shade))));
  console.log(`${dir}: furgão para a direita e para a esquerda`);
}

// ---------- Ônibus do ponto da rua (4x3: 256 x 192, de lado; desenhado em meia escala: data/world.json bus.vehicle) ----------
// Amarelo com faixa creme, sem letreiro (v2: o desenho ocupa 146 das 192 linhas; com scale 0.65 fica com 3 tiles de altura).
// Descido 27 px (as rodas na base); a versão para a esquerda é espelhada.
{
  const bus = () => pickRows(readPng(`${SRC}/onibus/onibus_256x192_v2.png`), [...Array.from({ length: 27 }, () => 0), ...range(0, 164)]);
  const dir = 'public/assets/objects/vehicles';
  writeFileSync(`${dir}/obj_bus_right.png`, PNG.sync.write(selfOutlined(bus())));
  writeFileSync(`${dir}/obj_bus_left.png`, PNG.sync.write(selfOutlined(columns(bus(), range(0, 255).reverse()))));
  console.log(`${dir}: ônibus para a direita e para a esquerda`);
}

// ---------- Carros da rua (3x2: 192 x 128, de lado, para a direita; meia escala: data/world.json traffic) ----------
// Vermelho (hatch), azul (sedã) e o fusca verde-menta. Descidos até as rodas na base; a versão para a esquerda é espelhada.
{
  const dir = 'public/assets/objects/vehicles';
  for (const [name, bottom] of [['vermelho', 126], ['azul', 121], ['fusca', 123]] as const) {
    const car = () => pickRows(readPng(`${SRC}/carros/carro_${name}.png`), [...Array.from({ length: 127 - bottom }, () => 0), ...range(0, bottom)]);
    writeFileSync(`${dir}/obj_car_${name}_right.png`, PNG.sync.write(selfOutlined(car())));
    writeFileSync(`${dir}/obj_car_${name}_left.png`, PNG.sync.write(selfOutlined(columns(car(), range(0, 191).reverse()))));
  }
  console.log(`${dir}: 3 carros, para a direita e para a esquerda`);
}

// ---------- Remédio escondido: tigela com comida (192 x 128) e comprimido (26 x 20, já no tamanho da tela) ----------
// Desenhados em meia escala na cena (src/game/minigames/assets.ts: PILL); fontes em assets/_pixellab/minigames/pill.
{
  const dir = 'public/assets/minigames/pill';
  mkdirSync(dir, { recursive: true });
  for (const f of ['bowl', 'capsule']) writeFileSync(`${dir}/${f}.png`, PNG.sync.write(f === 'bowl' ? selfOutlined(readPng(`${SRC}/minigames/pill/${f}.png`)) : readPng(`${SRC}/minigames/pill/${f}.png`)));
  // No tamanho da tela: a de cobrir o comprimido e a de oferecer (3/4 dela).
  // O fundo da tela inteira (1280 x 720), já montado.
  if (existsSync(`${SRC}/minigames/pill/backdrop.png`)) copyFileSync(`${SRC}/minigames/pill/backdrop.png`, `${dir}/backdrop.png`);
  const bowl = selfOutlined(readPng(`${SRC}/minigames/pill/bowl.png`));
  writeFileSync(`${dir}/bowl_large.png`, PNG.sync.write(pillBowl(bowl, 162, 108, 0.84, 'large')));
  writeFileSync(`${dir}/bowl_small.png`, PNG.sync.write(pillBowl(bowl, 122, 82, 0.63, 'small')));
  console.log(`${dir}: tigela e comprimido`);
}

// ---------- Banho e escovação: toalha (288 x 96, desenhada em 2x), nó de pelo (32 x 32) e escova (48 x 24) ----------
// src/game/minigames/assets.ts: GROOMING; fontes em assets/_pixellab/minigames/grooming.
{
  const dir = 'public/assets/minigames/grooming';
  mkdirSync(dir, { recursive: true });
  for (const f of ['towel_large', 'mat', 'brush']) writeFileSync(`${dir}/${f}.png`, PNG.sync.write(readPng(`${SRC}/minigames/grooming/${f}.png`)));
  console.log(`${dir}: toalha, nó de pelo e escova`);
}

// ---------- Varinha: o pompom com penas da ponta (32 x 32) ----------
{
  const dir = 'public/assets/minigames/wand';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/toy.png`, PNG.sync.write(readPng(`${SRC}/minigames/wand/toy.png`)));
  if (existsSync(`${SRC}/minigames/wand/backdrop.png`)) copyFileSync(`${SRC}/minigames/wand/backdrop.png`, `${dir}/backdrop.png`);
  console.log(`${dir}/toy.png: pompom da varinha`);
}

// ---------- Pescaria: água (4 quadros de 64, o mesmo tile deslocado: balança devagar), cais (192 x 128) e boia ----------
// Boia: 4 quadros de 32 (0 boiando, 1 um pixel abaixo, 2 afundando: a metade de baixo some, 3 no ar = 0).
{
  const dir = 'public/assets/minigames/fishing';
  const shift = (src: PNG, dx: number, dy: number): PNG => {
    const out = new PNG({ width: src.width, height: src.height });
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const sx = (((x - dx) % src.width) + src.width) % src.width;
        const sy = (((y - dy) % src.height) + src.height) % src.height;
        const i = (sy * src.width + sx) * 4;
        const o = (y * src.width + x) * 4;
        for (let k = 0; k < 4; k++) out.data[o + k] = src.data[i + k]!;
      }
    }
    return out;
  };
  const strip = (frames: PNG[]): PNG => {
    const w = frames[0]!.width;
    const out = new PNG({ width: w * frames.length, height: frames[0]!.height });
    frames.forEach((f, i) => PNG.bitblt(f, out, 0, 0, w, f.height, i * w, 0));
    return out;
  };
  const water = readPng(`${SRC}/minigames/fishing/water.png`);
  writeFileSync(`${dir}/anim_water_pixellab.png`, PNG.sync.write(strip([water, shift(water, 2, 1), shift(water, 4, 2), shift(water, 2, 1)])));
  writeFileSync(`${dir}/tile_pier_pixellab.png`, PNG.sync.write(selfOutlined(readPng(`${SRC}/minigames/fishing/pier.png`))));
  const bob = readPng(`${SRC}/minigames/fishing/bobber.png`);
  let bottom = 0;
  for (let y = 0; y < bob.height; y++) for (let x = 0; x < bob.width; x++) if (bob.data[(y * bob.width + x) * 4 + 3]! > 40) bottom = y;
  // Sem o wrap: a boia é deslocada para baixo e corta na linha da água (a base dela).
  const down = (dy: number, clip = Infinity) => {
    const out = new PNG({ width: bob.width, height: bob.height });
    for (let y = bob.height - 1; y >= dy; y--) {
      if (y >= clip) continue;
      for (let x = 0; x < bob.width; x++) {
        const i = ((y - dy) * bob.width + x) * 4;
        const o = (y * bob.width + x) * 4;
        for (let k = 0; k < 4; k++) out.data[o + k] = bob.data[i + k]!;
      }
    }
    return out;
  };
  writeFileSync(`${dir}/anim_bobber_pixellab.png`, PNG.sync.write(strip([bob, down(1), down(5, bottom - 1), bob])));
  console.log(`${dir}: água, cais e boia`);
}

// ---------- Latte art: xícara vista de cima (192 x 192; o meio do café em data/minigames.json: cupCenter) e jarra (48 x 48) ----------
{
  const dir = 'public/assets/minigames/latte';
  mkdirSync(dir, { recursive: true });
  const cup = readPng(`${SRC}/minigames/latte/cup.png`);
  selfOutline(cup, 0, 0, cup.width, cup.height, { allLines: true }); // o anel de dentro também, inteiro
  writeFileSync(`${dir}/obj_cup_pixellab.png`, PNG.sync.write(cup));
  writeFileSync(`${dir}/obj_pitcher_pixellab.png`, PNG.sync.write(readPng(`${SRC}/minigames/latte/pitcher.png`)));
  console.log(`${dir}: xícara e jarra`);
}

// ---------- Robô aspirador: o robô andando (80 x 80, maior que uma célula; src/game/RobotVacuumView.ts) ----------
{
  const dir = 'public/assets/objects/pixellab';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/robo_aspirador.png`, PNG.sync.write(selfOutlined(readPng(`${SRC}/robo_aspirador/robo80.png`))));
  console.log(`${dir}/robo_aspirador.png: robô aspirador`);
  // Robô garçom: as 4 direções (48 x 74, o mesmo recorte das rotações de 96; src/game/WaiterRobotView.ts) e a mãozinha
  // da barra (64 x 64).
  for (const d of ['south', 'north', 'east', 'west']) writeFileSync(`${dir}/robo_garcom_${d}.png`, PNG.sync.write(selfOutlined(readPng(`${SRC}/robo_garcom/direcoes/${d}_48x74.png`))));
  mkdirSync('public/assets/icons', { recursive: true });
  writeFileSync('public/assets/icons/hand.png', PNG.sync.write(selfOutlined(readPng(`${SRC}/robo_garcom/mao_icone_64.png`))));
  // O churu do mini game do remédio (148 x 148, a ponta aberta embaixo à esquerda; PillScene: TUBE_TIP).
  writeFileSync('public/assets/minigames/pill/churu.png', PNG.sync.write(selfOutlined(readPng(`${SRC}/robo_garcom/churu.png`))));
  console.log(`${dir}: robô garçom, mãozinha e churu`);
}

// ---------- Ícones do clima (HUD), brilho da foto e o balão de coração (24 x 24; review_icones/, sem uso até aqui) ----------
{
  const dir = 'public/assets/ui/hud';
  mkdirSync(dir, { recursive: true });
  for (const f of ['weather_sun', 'weather_rain', 'weather_snow', 'weather_wind', 'sparkle', 'emote_heart']) {
    const png = readPng(`${SRC}/review_icones/${f}.png`);
    writeFileSync(`${dir}/ui_${f}.png`, PNG.sync.write(f === 'emote_heart' ? flatOutline(png, BUBBLE_BROWN, { max: 90, border: true }) : png));
  }
  console.log(`${dir}: clima, brilho e coração`);
}

// ---------- Pendências de dezembro: peças soltas (pendentes_dez/escolhas.json) ----------
// Carrinho do Market no losango de atalhos (32 x 32, como os outros atalhos), balão "Fuzzzz!" da confiança (64 x 32),
// chuva e neve desenhadas à mão (brancas: o jogo tinge pela cor do clima; meia escala) e o ícone do app: a xícara com o
// gatinho sobre um disco rosa, em 512 (4x) e 180 (o apple-touch-icon: fundo rosa cheio, a arte em 1x no meio).
if (existsSync(`${SRC}/pendentes_dez/escolhas.json`)) {
  const P = `${SRC}/pendentes_dez`;
  const copy = (from: string, to: string) => {
    mkdirSync(to.slice(0, to.lastIndexOf('/')), { recursive: true });
    writeFileSync(to, PNG.sync.write(readPng(`${P}/${from}`)));
  };
  copy('carrinho_market.png', 'public/assets/ui/quick/market.png');
  writeFileSync('public/assets/minigames/trust/hiss_bubble.png', PNG.sync.write(flatOutline(readPng(`${P}/balao_fuzz.png`), BUBBLE_BROWN)));
  copy('chuva.png', 'public/assets/fx/weather_rain.png');
  copy('neve.png', 'public/assets/fx/weather_snow.png');
  const PINK_BG = [244, 198, 200] as const;
  const art = readPng(`${P}/icone_app.png`);
  /** A arte sobre o fundo: `disc` (círculo do tamanho da arte) ou o quadrado cheio, ampliada `scale` vezes e centrada. */
  const appIcon = (size: number, scale: number, disc: boolean) => {
    const out = new PNG({ width: size, height: size });
    const off = (size - art.width * scale) / 2;
    const r = art.width / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const ax = Math.floor((x - off) / scale), ay = Math.floor((y - off) / scale);
      const inArt = ax >= 0 && ay >= 0 && ax < art.width && ay < art.height;
      const bg = disc ? inArt && (ax + 0.5 - r) ** 2 + (ay + 0.5 - r) ** 2 <= (r - 0.5) ** 2 : true;
      const i = (y * size + x) * 4;
      let [R, G, B, A] = bg ? [PINK_BG[0], PINK_BG[1], PINK_BG[2], 255] : [0, 0, 0, 0];
      if (inArt) {
        const s = (ay * art.width + ax) * 4, a = art.data[s + 3]! / 255;
        if (a > 0) {
          R = Math.round(art.data[s]! * a + R * (1 - a)); G = Math.round(art.data[s + 1]! * a + G * (1 - a)); B = Math.round(art.data[s + 2]! * a + B * (1 - a));
          A = Math.max(A, Math.round(a * 255));
        }
      }
      out.data[i] = R; out.data[i + 1] = G; out.data[i + 2] = B; out.data[i + 3] = A;
    }
    return out;
  };
  mkdirSync('public/assets/ui/app', { recursive: true });
  writeFileSync('public/assets/ui/app/app_icon_512.png', PNG.sync.write(appIcon(512, 4, true)));
  writeFileSync('public/assets/ui/app/app_icon_180.png', PNG.sync.write(appIcon(180, 1, false)));
  console.log('pendências de dezembro: carrinho do Market, balão Fuzzzz!, chuva, neve e ícone do app (512 e 180)');
}
