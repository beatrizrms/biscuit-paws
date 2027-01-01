// Aparência da personagem principal (decisões 077, 083 e 087): o manequim com roupa e cabelo em camadas, e só pele
// e cabelo mudando de cor. O que a jogadora escolhe no início do jogo, quais peças o jogo desenha e as cores.
// Puro: sem Phaser, DOM ou window.
import { hslToRgb, REGION, rgbToHsl, type Ramp } from './recolor';
import type { Rng } from './rng';

export interface CharacterOption {
  id: string;
  /** Nome que a jogadora vê. */
  name: string;
}

export interface StyledPart {
  styles: CharacterOption[];
  colors: CharacterOption[];
}

export const POSES = ['tray', 'cat', 'sweep', 'wipe_table', 'operate', 'stir', 'wash', 'sit'] as const;
export type Pose = (typeof POSES)[number];

export interface PoseDef {
  /** Anda com a pose (bandeja, gato no colo). Senão é uma ação parada. */
  walks: boolean;
  fps: number;
  /** Ação parada: quanto dura a animação (ms). */
  actionMs?: number;
}

/**
 * O que a jogadora escolheu. Só IDs (vão para o save). O criador mostra pele, olhos, penteado, cor do cabelo e roupa
 * (CREATOR_KEYS); os outros campos vêm do criador antigo e ficam guardados sem efeito (o save não mudou).
 */
export interface Appearance {
  /** O corpo (bodies): cada um tem as suas roupas e os seus cabelos. */
  body: string;
  skin: string;
  eyes: string;
  hairStyle: string;
  hairColor: string;
  top: string;
  topColor: string;
  bottom: string;
  bottomColor: string;
  shoes: string;
  shoesColor: string;
  glasses: string;
  head: string;
}

export const APPEARANCE_KEYS = ['body', 'skin', 'eyes', 'hairStyle', 'hairColor', 'top', 'topColor', 'bottom', 'bottomColor', 'shoes', 'shoesColor', 'glasses', 'head'] as const satisfies readonly (keyof Appearance)[];

/** Escolhas que o criador mostra (as outras não têm arte nem cor). */
export const CREATOR_KEYS = ['body', 'skin', 'eyes', 'hairStyle', 'hairColor', 'top'] as const satisfies readonly (keyof Appearance)[];

/** [matiz, saturação, luz mínima, luz máxima] de um ID de cor. */
export type RampDef = [number, number, number, number];
/** Quanto somar a uma cor: matiz (graus), saturação e luz. */
export type Tint = [number, number, number];

/** O que muda de um corpo para o outro: a pasta das folhas, o tamanho do quadro e as peças. */
export interface BodyArt {
  /** Pasta das folhas (em public/). */
  basePath: string;
  frameWidth: number;
  frameHeight: number;
  /** ID da roupa (top do criador) -> tem todas as animações (true) ou só a prévia de frente (false). */
  outfits: Record<string, boolean>;
  /** ID do penteado -> idem. "none" (careca) não precisa estar aqui. */
  hair: Record<string, boolean>;
  /** Peça completa usada no jogo no lugar de uma que só tem a prévia. */
  fallback: { outfit: string; hair: string };
}

/** O manequim e as peças em camadas (arte em 64 px por tile). As peças daqui são as do corpo padrão; as dos outros, em `bodies`. */
export interface MannequinData extends BodyArt {
  _comment?: string;
  /** ID do corpo -> a arte dele, no lugar da do corpo padrão (o corpo que não está aqui). */
  bodies: Record<string, BodyArt>;
  /** Pixels da arte por pixel do jogo (2 = arte em 64 px por tile). */
  resolution: number;
  /** Animações de cada peça completa (outfit_<id>_<anim>.png...). */
  anims: string[];
  /** Quantos quadros cada animação usa (cada linha da folha tem sheet.columns colunas; as que sobram ficam vazias). */
  frames: Record<string, number>;
  /** Animação de cada pose do jogo. */
  poseAnim: Record<Pose, string>;
  /** Animações com um objeto na mão em camada própria (held_<anim>.png): por cima do cabelo, sem mudar de cor. */
  held?: string[];
  /** Os tons da íris no desenho (hex, do escuro ao claro): só os olhos usam estas cores. */
  iris: string[];
  /** Cor do olho (ID) -> o tom que entra no lugar de cada um de `iris`. */
  eyes: Record<string, string[]>;
  /** Pele e cabelo mudam de cor (o cabelo, já pronto em arquivo por cor); a roupa fica nas cores do desenho (decisão 083). */
  ramps: { skin: Record<string, RampDef>; hair: Record<string, RampDef> };
  /** Bochecha (por ID de pele) e boca saem do tom de pele escolhido: quanto somar ao matiz (graus), à saturação e à luz. */
  blush: { cheek: Record<string, Tint>; lips: Tint };
  /** Contorno da pele: quanto sobra de vermelho, verde e azul do tom de pele (0..1). */
  outline: [number, number, number];
  /** Contorno do cabelo, por cor: a menor luz dele em relação à luz média do cabelo (0..1). Cor ausente: como foi desenhado. */
  hairOutline: Record<string, number>;
  /** Sobrancelha: a cor do cabelo com a luz do tom médio dele vezes este número (menor que 1 = mais escura). */
  brow: number;
}

export interface CharacterData {
  schemaVersion: number;
  _comment?: string;
  /** Formato das folhas: colunas (quadros) e linhas (direções). */
  sheet: { columns: number; rows: string[] };
  mannequin: MannequinData;
  bodies: CharacterOption[];
  skins: CharacterOption[];
  eyes: CharacterOption[];
  hair: StyledPart;
  top: StyledPart;
  bottom: StyledPart;
  shoes: StyledPart;
  accessories: { glasses: CharacterOption[]; head: CharacterOption[] };
  poses: Record<Pose, PoseDef>;
  default: Appearance;
  presets: Appearance[];
}

/** As peças das camadas para uma aparência: a que o criador mostra e a que o jogo anima. */
export interface LayerPieces {
  outfit: string;
  /** Roupa animada no jogo (a própria, ou a de reserva). */
  outfitInGame: string;
  /** null = careca. */
  hair: string | null;
  hairInGame: string | null;
}

/** O manequim com a arte do corpo da aparência (corpo sem arte própria: a do padrão). */
export function mannequinFor(m: MannequinData, body: string): MannequinData {
  const art = m.bodies[body];
  return art ? { ...m, ...art } : m;
}

export function layerPieces(base: MannequinData, a: Appearance): LayerPieces {
  const m = mannequinFor(base, a.body);
  const outfit = a.top in m.outfits ? a.top : m.fallback.outfit;
  const hair = a.hairStyle === 'none' ? null : a.hairStyle in m.hair ? a.hairStyle : m.fallback.hair;
  return {
    outfit,
    outfitInGame: m.outfits[outfit] ? outfit : m.fallback.outfit,
    hair,
    hairInGame: hair === null ? null : m.hair[hair] ? hair : m.fallback.hair,
  };
}

const toRamp = (d: RampDef | undefined): Ramp | undefined => (d ? { hue: d[0], sat: d[1], light: [d[2], d[3]] } : undefined);

/** A rampa da pele puxada para o vermelho (bochecha, boca). */
const tinted = (skin: Ramp | undefined, tint: Tint | undefined): Ramp | undefined =>
  skin && tint && { hue: (skin.hue + tint[0] + 360) % 360, sat: Math.min(1, skin.sat + tint[1]), light: [skin.light[0] + tint[2], skin.light[1] + tint[2]] };

/** O contorno da pele: o tom mais claro dela escurecido na mesma proporção em todos os tons (decisão 405). */
const outlineRamp = (skin: Ramp | undefined, keep: MannequinData['outline']): Ramp | undefined => {
  if (!skin) return undefined;
  const [r, g, b] = hslToRgb(skin.hue, skin.sat, skin.light[1]);
  const [hue, sat, l] = rgbToHsl(r * keep[0], g * keep[1], b * keep[2]);
  return { hue, sat, light: [l * 0.92, l * 1.1] };
};

/** A cor do cabelo num tom só, mais escuro (sobrancelha). */
const browRamp = (hair: Ramp | undefined, dim: number): Ramp | undefined => {
  if (!hair) return undefined;
  const light = ((hair.light[0] + hair.light[1]) / 2) * dim;
  return { ...hair, light: [light, light] };
};

/** Cor-alvo de cada região (REGION) para a aparência. Cor sem rampa: a região fica como foi desenhada. */
export function layerRamps(m: MannequinData, a: Appearance): Partial<Record<number, Ramp>> {
  const skin = toRamp(m.ramps.skin[a.skin]);
  const hair = toRamp(m.ramps.hair[a.hairColor]);
  return {
    [REGION.skin]: skin,
    [REGION.cheek]: tinted(skin, m.blush.cheek[a.skin]),
    [REGION.lips]: tinted(skin, m.blush.lips),
    [REGION.outline]: outlineRamp(skin, m.outline),
    [REGION.hair]: hair,
    [REGION.brow]: browRamp(hair, m.brow),
  };
}

/** As opções de cada escolha (na ordem da tela), todas as que existem nos dados. */
export function optionsFor(data: CharacterData, key: keyof Appearance): CharacterOption[] {
  switch (key) {
    case 'body':
      return data.bodies;
    case 'skin':
      return data.skins;
    case 'eyes':
      return data.eyes;
    case 'hairStyle':
      return data.hair.styles;
    case 'hairColor':
      return data.hair.colors;
    case 'top':
      return data.top.styles;
    case 'topColor':
      return data.top.colors;
    case 'bottom':
      return data.bottom.styles;
    case 'bottomColor':
      return data.bottom.colors;
    case 'shoes':
      return data.shoes.styles;
    case 'shoesColor':
      return data.shoes.colors;
    case 'glasses':
      return data.accessories.glasses;
    case 'head':
      return data.accessories.head;
  }
}

/** Opções do criador: só as que têm arte no corpo escolhido (peças) ou cor (pele, cabelo). */
export function creatorOptions(data: CharacterData, key: keyof Appearance, body: string = data.default.body): CharacterOption[] {
  const m = mannequinFor(data.mannequin, body);
  const keep: Partial<Record<keyof Appearance, (id: string) => boolean>> = {
    skin: (id) => id in m.ramps.skin,
    eyes: (id) => id in m.eyes,
    hairStyle: (id) => id === 'none' || id in m.hair,
    hairColor: (id) => id in m.ramps.hair,
    top: (id) => id in m.outfits,
  };
  const all = optionsFor(data, key);
  const f = keep[key];
  return f ? all.filter((o) => f(o.id)) : all;
}

const option = (data: CharacterData, key: keyof Appearance, id: string) => optionsFor(data, key).find((o) => o.id === id);

/** Sem cabelo: a cor do cabelo não importa. */
export const isBald = (a: Appearance) => a.hairStyle === 'none';

/** Corrige uma aparência: ID que não existe (save antigo, arquivo editado) ou tom de pele que saiu do jogo volta ao padrão. */
export function normalizeAppearance(data: CharacterData, raw: Partial<Record<keyof Appearance, unknown>> | undefined): { appearance: Appearance; fixed: string[] } {
  const fixed: string[] = [];
  const out = { ...data.default };
  for (const key of APPEARANCE_KEYS) {
    const v = raw?.[key];
    const gone = key === 'skin' && typeof v === 'string' && !(v in data.mannequin.ramps.skin);
    if (typeof v === 'string' && option(data, key, v) && !gone) out[key] = v;
    else if (raw) fixed.push(key);
  }
  return { appearance: out, fixed };
}

/** Escolha seguinte (ou anterior) de uma opção do criador, dando a volta. */
export function cycle(data: CharacterData, a: Appearance, key: keyof Appearance, step: 1 | -1): Appearance {
  const opts = creatorOptions(data, key, a.body);
  const i = Math.max(0, opts.findIndex((o) => o.id === a[key]));
  const id = opts[(i + step + opts.length) % opts.length]!.id;
  return key === 'body' ? withBody(data, a, id) : { ...a, [key]: id };
}

/** Troca o corpo: pele, olhos e cores ficam; roupa e cabelo que o corpo novo não tem viram os de reserva dele. */
export function withBody(data: CharacterData, a: Appearance, body: string): Appearance {
  const { fallback } = mannequinFor(data.mannequin, body);
  const has = (key: 'top' | 'hairStyle') => creatorOptions(data, key, body).some((o) => o.id === a[key]);
  return { ...a, body, top: has('top') ? a.top : fallback.outfit, hairStyle: has('hairStyle') ? a.hairStyle : fallback.hair };
}

/** Uma aparência sorteada entre as opções do criador (RNG injetado: repetível nos testes). */
export function randomAppearance(data: CharacterData, rng: Rng): Appearance {
  const a = { ...data.default };
  for (const key of CREATOR_KEYS) {
    // O corpo vem primeiro (CREATOR_KEYS): roupa e cabelo são sorteados entre os dele.
    const opts = creatorOptions(data, key, a.body);
    a[key] = opts[rng.int(0, opts.length - 1)]!.id;
  }
  // Careca é menos comum no sorteio (3 em 4 vezes, troca por um penteado).
  if (a.hairStyle === 'none' && rng.chance(0.75)) a.hairStyle = creatorOptions(data, 'hairStyle', a.body).find((s) => s.id !== 'none')!.id;
  return a;
}

/** Nome da protagonista: sem espaços sobrando, até `max` letras; vazio não vale. */
export function cleanPlayerName(raw: string, max = 14): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, max);
}

export function validateCharacter(data: CharacterData): string[] {
  const errors: string[] = [];
  const groups: [string, CharacterOption[]][] = [
    ['bodies', data.bodies],
    ['skins', data.skins],
    ['eyes', data.eyes],
    ['hair.styles', data.hair.styles],
    ['hair.colors', data.hair.colors],
    ['top.styles', data.top.styles],
    ['top.colors', data.top.colors],
    ['bottom.styles', data.bottom.styles],
    ['bottom.colors', data.bottom.colors],
    ['shoes.styles', data.shoes.styles],
    ['shoes.colors', data.shoes.colors],
    ['accessories.glasses', data.accessories.glasses],
    ['accessories.head', data.accessories.head],
  ];
  for (const [where, opts] of groups) {
    if (opts.length === 0) errors.push(`character: ${where} vazio`);
    const ids = new Set<string>();
    for (const o of opts) {
      if (!/^[a-z0-9_]+$/.test(o.id)) errors.push(`character: ${where}: id "${o.id}" (use letras minúsculas, números e _)`);
      if (ids.has(o.id)) errors.push(`character: ${where}: id repetido "${o.id}"`);
      ids.add(o.id);
      if (!o.name.trim()) errors.push(`character: ${where}: "${o.id}" sem nome`);
    }
  }
  for (const a of [data.default, ...data.presets]) {
    const { fixed } = normalizeAppearance(data, a);
    if (fixed.length > 0) errors.push(`character: combinação com escolhas inexistentes (${fixed.join(', ')})`);
    for (const key of CREATOR_KEYS) if (!creatorOptions(data, key, a.body).some((o) => o.id === a[key])) errors.push(`character: ${key} "${a[key]}" sem arte/cor no manequim (padrão ou exemplo)`);
  }
  for (const pose of POSES) if (!data.poses[pose]) errors.push(`character: falta a pose "${pose}"`);
  const m = data.mannequin;
  if (!Number.isInteger(m.resolution) || m.resolution < 1) errors.push(`character: mannequin.resolution "${m.resolution}" (inteiro, 1 ou mais)`);
  for (const pose of POSES) if (!m.anims.includes(m.poseAnim[pose])) errors.push(`character: mannequin: pose "${pose}" sem animação em anims`);
  for (const anim of m.held ?? []) if (!m.anims.includes(anim)) errors.push(`character: mannequin.held: "${anim}" não está em anims`);
  if (!m.anims.includes('walk') || !m.anims.includes('idle')) errors.push('character: mannequin.anims precisa de walk e idle');
  for (const anim of m.anims) {
    const n = m.frames?.[anim];
    if (!Number.isInteger(n) || n! < 1 || n! > data.sheet.columns) errors.push(`character: mannequin.frames.${anim} "${n}" (inteiro de 1 a sheet.columns)`);
  }
  for (const id of Object.keys(m.bodies)) if (!option(data, 'body', id)) errors.push(`character: mannequin.bodies: corpo "${id}" não existe em bodies`);
  if (data.default.body in m.bodies) errors.push(`character: mannequin.bodies: o corpo padrão "${data.default.body}" usa as peças de mannequin, não de bodies`);
  const outfitsSeen = new Set<string>();
  const paths = new Set<string>();
  for (const { id: body } of data.bodies) {
    const art = mannequinFor(m, body);
    const at = `character: mannequin (${body})`;
    if (paths.has(art.basePath)) errors.push(`${at}: sem arte própria (basePath repetido)`);
    paths.add(art.basePath);
    if (art.frameWidth % m.resolution !== 0 || art.frameHeight % m.resolution !== 0) errors.push(`${at}: quadro precisa ser múltiplo de resolution`);
    for (const id of Object.keys(art.outfits)) {
      if (!option(data, 'top', id)) errors.push(`${at}: roupa "${id}" não existe em top.styles`);
      // As mãos são medidas por roupa (data/hand_anchors.json): cada corpo tem as suas.
      if (outfitsSeen.has(id)) errors.push(`${at}: roupa "${id}" já é de outro corpo`);
      outfitsSeen.add(id);
    }
    for (const id of Object.keys(art.hair)) if (!option(data, 'hairStyle', id)) errors.push(`${at}: cabelo "${id}" não existe em hair.styles`);
    if (!art.outfits[art.fallback.outfit]) errors.push(`${at}: roupa de reserva "${art.fallback.outfit}" precisa ter todas as animações`);
    if (!art.hair[art.fallback.hair]) errors.push(`${at}: cabelo de reserva "${art.fallback.hair}" precisa ter todas as animações`);
  }
  if (!(m.brow > 0 && m.brow <= 1)) errors.push(`character: mannequin.brow "${m.brow}" (maior que 0, até 1)`);
  const hexes = (v: unknown): v is string[] => Array.isArray(v) && v.every((c) => typeof c === 'string' && /^[0-9a-f]{6}$/.test(c));
  if (!hexes(m.iris) || m.iris.length === 0) errors.push('character: mannequin.iris precisa ser uma lista de cores (6 dígitos hex)');
  for (const [id, tones] of Object.entries(m.eyes ?? {})) {
    if (!option(data, 'eyes', id)) errors.push(`character: mannequin.eyes: cor "${id}" não existe em eyes`);
    if (!hexes(tones) || tones.length !== m.iris.length) errors.push(`character: mannequin.eyes.${id}: precisa de uma cor para cada tom de iris`);
  }
  if (!Array.isArray(m.outline) || m.outline.length !== 3 || !m.outline.every((v) => v > 0 && v < 1)) errors.push('character: mannequin.outline precisa ser [vermelho, verde, azul], cada um entre 0 e 1');
  for (const [c, v] of Object.entries(m.hairOutline ?? {})) if (!m.ramps.hair[c] || !(v > 0 && v < 1)) errors.push(`character: mannequin.hairOutline.${c} precisa ser uma cor de cabelo com um número entre 0 e 1`);
  const tints: [string, unknown][] = [['lips', m.blush?.lips], ...Object.keys(m.ramps.skin).map((id): [string, unknown] => [`cheek.${id}`, m.blush?.cheek?.[id]])];
  for (const [k, v] of tints) if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) errors.push(`character: mannequin.blush.${k} precisa ser [matiz, saturação, luz]`);
  const ramps: [keyof MannequinData['ramps'], keyof Appearance][] = [['skin', 'skin'], ['hair', 'hairColor']];
  for (const [g, key] of ramps) for (const id of Object.keys(m.ramps[g])) if (!option(data, key, id)) errors.push(`character: mannequin.ramps.${g}: cor "${id}" não existe`);
  return errors;
}
