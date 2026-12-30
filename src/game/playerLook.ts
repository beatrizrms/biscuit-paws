// Desenha a personagem (decisões 077, 083 e 087): o manequim com a roupa (figura inteira + máscara da pele) e o
// cabelo por cima. Cabelo, sobrancelha e olhos já vêm prontos em cada cor (decisão 333); só a pele é pintada aqui. Uma folha por animação (4 colunas; linhas baixo,
// esquerda, direita, cima). As regras (quais peças, quais cores) moram em src/core/appearance.ts.
import Phaser from 'phaser';
import { layerPieces, layerRamps, mannequinFor, POSES, type Appearance, type MannequinData, type Pose } from '../core/appearance';
import { lightRanges, recolor } from '../core/recolor';
import { content } from './content';
import handAnchorsJson from '../../data/hand_anchors.json';

const C = content.character;
const M = C.mannequin;
/** O manequim com a arte do corpo escolhido (pasta, tamanho do quadro, peças). */
const mqOf = (a: Appearance): MannequinData => mannequinFor(M, a.body);
/** O das folhas montadas agora (buildPlayerTextures). */
let inUse: MannequinData = mqOf(C.default);

/** Textura da caminhada e de cada pose. */
export const PLAYER_TEXTURE = 'player';
/** Pose parada (em pé, pernas juntas). */
export const PLAYER_IDLE_TEXTURE = 'player_idle';
export const poseTexture = (pose: Pose): string => `player-${pose}`;

/** Todas as texturas de pose (para criar as animações). */
export function allPoseTextures(): { key: string; pose: Pose }[] {
  return POSES.map((pose) => ({ key: poseTexture(pose), pose }));
}

/** Quantos quadros a textura anima (caminhada, parada ou a animação da pose); cada linha tem sheet.columns colunas. */
export function playerFrameCount(key: string): number {
  const pose = POSES.find((p) => poseTexture(p) === key);
  const anim = key === PLAYER_IDLE_TEXTURE ? 'idle' : pose ? M.poseAnim[pose] : 'walk';
  return M.frames[anim] ?? C.sheet.columns;
}
/** Colunas da folha (o passo de uma linha para a outra). */
export const PLAYER_COLUMNS = C.sheet.columns;

/** Tamanho do quadro e escala do desenho da jogadora (a arte tem `resolution` pixels por pixel do jogo). */
export function playerFrame(): { width: number; height: number; resolution: number } {
  return { width: inUse.frameWidth, height: inUse.frameHeight, resolution: inUse.resolution };
}

/** Onde ficam as mãos em cada quadro (data/hand_anchors.json, npm run hands): roupa -> animação -> direção -> quadros. */
const handAnchors = handAnchorsJson as unknown as { resolution: number; outfits: Record<string, Record<string, Record<string, [number, number][]>>> };
/** A roupa das folhas montadas agora (as mãos mudam de lugar de uma roupa para outra). */
let outfitInUse = inUse.fallback.outfit;

/**
 * Onde estão as mãos no quadro `frame` da textura `key`, em pixels do jogo a partir do meio dos pés; null quando a
 * textura não é uma pose que segura algo (a caminhada comum) ou a roupa não foi medida.
 */
export function handOffset(key: string, frame: number): [number, number] | null {
  const pose = POSES.find((p) => poseTexture(p) === key);
  const rows = pose ? handAnchors.outfits[outfitInUse]?.[M.poseAnim[pose]] : undefined;
  const dir = rows ? C.sheet.rows[Math.floor(frame / C.sheet.columns)] : undefined;
  const p = dir ? rows?.[dir]?.[frame % C.sheet.columns] : undefined;
  return p ? [p[0] / handAnchors.resolution, p[1] / handAnchors.resolution] : null;
}

/** Chave da textura e endereço dos arquivos das camadas (na pasta do corpo). */
const mqKey = (file: string) => `mq:${file}`;
const outfitFile = (m: MannequinData, id: string, anim: string) => `${m.basePath}/outfit_${id}_${anim}.png`;
const maskFile = (m: MannequinData, id: string, anim: string) => `${m.basePath}/outfit_${id}_${anim}_mask.png`;
const hairFile = (m: MannequinData, id: string, color: string, anim: string) => `${m.basePath}/hair/${id}/${color}/${anim}.png`;
const eyesFile = (m: MannequinData, color: string, anim: string) => `${m.basePath}/eyes/${color}/${anim}.png`;
const browsFile = (m: MannequinData, hairColor: string, anim: string) => `${m.basePath}/brows/${hairColor}/${anim}.png`;
const heldFile = (m: MannequinData, anim: string) => `${m.basePath}/held_${anim}.png`;
/** A animação tem o objeto da mão desenhado em camada própria (mannequin.held: a vassoura do varrer). */
const hasHeld = (anim: string) => (M.held ?? []).includes(anim);

/** A pose já desenha o que a mão segura (o jogo não põe a ferramenta por cima). */
export function poseHoldsTool(pose: Pose): boolean {
  return hasHeld(M.poseAnim[pose]);
}

/** Camadas do rosto e do cabelo da aparência, de baixo para cima (já nas cores escolhidas). */
const readyFiles = (a: Appearance, hair: string | null, anim: string): string[] => [
  browsFile(mqOf(a), a.hairColor, anim),
  eyesFile(mqOf(a), a.eyes, anim),
  ...(hair ? [hairFile(mqOf(a), hair, a.hairColor, anim)] : []),
];

/**
 * Imagens prontas (olhos, sobrancelha, cabelo). Fora do Phaser: são muitas cores, e uma textura do Phaser ficaria
 * guardada na placa de vídeo sem uso, porque o jogo só desenha a folha já montada.
 */
const ready = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();
function loadReady(files: string[]): Promise<void> {
  const one = (f: string): Promise<void> => {
    if (ready.has(f)) return Promise.resolve();
    const going = loading.get(f);
    if (going) return going;
    const p = new Promise<void>((resolve) => {
      const img = new Image();
      const end = () => {
        loading.delete(f);
        resolve();
      };
      img.onload = () => {
        ready.set(f, img);
        end();
      };
      // Arquivo que falha fica de fora (a personagem aparece sem essa camada) e pode ser pedido de novo.
      img.onerror = () => {
        console.warn(`camada da personagem não carregou: ${f}`);
        end();
      };
      img.src = f;
    });
    loading.set(f, p);
    return p;
  };
  return Promise.all(files.map(one)).then(() => undefined);
}

/** Carrega o que a prévia do criador precisa para esta aparência (só as cores escolhidas). */
export function loadPreview(a: Appearance): Promise<void> {
  return loadReady(readyFiles(a, layerPieces(M, a).hair, previewAnimates(a) ? 'walk' : 'front'));
}

/** No Boot: as roupas do criador, a frente de cada uma (+ máscara) e a caminhada das completas. */
export function preloadCreatorLayers(load: Phaser.Loader.LoaderPlugin): void {
  const files: string[] = [];
  for (const { id: body } of C.bodies) {
    const m = mannequinFor(M, body);
    for (const [id, full] of Object.entries(m.outfits)) files.push(outfitFile(m, id, 'front'), maskFile(m, id, 'front'), ...(full ? [outfitFile(m, id, 'walk'), maskFile(m, id, 'walk')] : []));
  }
  for (const f of files) load.image(mqKey(f), f);
}

/** Imagem já carregada (ou null se o arquivo faltou). */
function sourceOf(textures: Phaser.Textures.TextureManager, file: string): CanvasImageSource | null {
  const key = mqKey(file);
  return textures.exists(key) ? (textures.get(key).getSourceImage() as CanvasImageSource) : null;
}

/** Desenha uma imagem num canvas novo e devolve os pixels. */
function pixelsOf(img: CanvasImageSource, w: number, h: number): { canvas: HTMLCanvasElement; data: ImageData } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return { canvas, data: ctx.getImageData(0, 0, w, h) };
}

/**
 * Junta roupa, rosto e cabelo de uma animação (ou "front", a prévia de frente) nas cores da aparência.
 * As camadas prontas precisam estar carregadas (loadPreview, buildPlayerTextures).
 * `inGame`: usa as peças que o jogo anima (a de reserva quando a escolhida só tem a frente).
 * A faixa de luz da pele vem da imagem de frente da roupa: a mesma cor em todas as folhas.
 */
export function composeLayers(textures: Phaser.Textures.TextureManager, a: Appearance, anim: string, inGame: boolean): HTMLCanvasElement {
  const p = layerPieces(M, a);
  const m = mqOf(a);
  const outfit = inGame ? p.outfitInGame : p.outfit;
  const hair = inGame ? p.hairInGame : p.hair;
  const w = anim === 'front' ? m.frameWidth : m.frameWidth * C.sheet.columns;
  const h = anim === 'front' ? m.frameHeight : m.frameHeight * C.sheet.rows.length;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  const cloth = sourceOf(textures, outfitFile(m, outfit, anim));
  const mask = sourceOf(textures, maskFile(m, outfit, anim));
  if (cloth) {
    const px = pixelsOf(cloth, w, h);
    if (mask) {
      const front = sourceOf(textures, outfitFile(m, outfit, 'front'));
      const frontMask = sourceOf(textures, maskFile(m, outfit, 'front'));
      const small = (img: CanvasImageSource) => pixelsOf(img, m.frameWidth, m.frameHeight).data.data;
      const ranges = front && frontMask ? lightRanges(small(front), small(frontMask)) : undefined;
      recolor(px.data.data, pixelsOf(mask, w, h).data.data, layerRamps(M, a), ranges);
      px.canvas.getContext('2d')!.putImageData(px.data, 0, 0);
    }
    ctx.drawImage(px.canvas, 0, 0);
  }
  for (const f of readyFiles(a, hair, anim)) {
    const img = ready.get(f);
    if (img) ctx.drawImage(img, 0, 0);
  }
  // O objeto na mão por último (por cima do cabelo), nas cores do desenho.
  const held = hasHeld(anim) ? sourceOf(textures, heldFile(m, anim)) : null;
  if (held) ctx.drawImage(held, 0, 0);
  return out;
}

/** A prévia do criador anda e gira? Só quando roupa e cabelo escolhidos têm todas as animações. */
export function previewAnimates(a: Appearance): boolean {
  const p = layerPieces(M, a);
  return p.outfit === p.outfitInGame && p.hair === p.hairInGame;
}

/** Carrega os arquivos que faltam das camadas. Arquivo que falha fica de fora. */
function loadMq(scene: Phaser.Scene, files: string[]): Promise<void> {
  const missing = files.filter((f) => !scene.textures.exists(mqKey(f)));
  if (missing.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    for (const f of missing) scene.load.image(mqKey(f), f);
    scene.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
    scene.load.start();
  });
}

/** Folha do jogo (quadros numerados) a partir de um canvas montado. */
function sheetFromCanvas(textures: Phaser.Textures.TextureManager, key: string, canvas: HTMLCanvasElement): void {
  if (textures.exists(key)) textures.remove(key);
  // Cada textura com o seu canvas: várias poses usam a mesma animação, e apagar uma textura apaga o canvas dela.
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext('2d')!.drawImage(canvas, 0, 0);
  const tex = textures.addCanvas(key, copy)!;
  const { columns, rows } = C.sheet;
  for (let i = 0; i < columns * rows.length; i++) tex.add(i, 0, (i % columns) * inUse.frameWidth, Math.floor(i / columns) * inUse.frameHeight, inUse.frameWidth, inUse.frameHeight);
}

/** Monta caminhada, parada e poses da aparência (antes de abrir o mundo). */
export async function buildPlayerTextures(scene: Phaser.Scene, a: Appearance): Promise<void> {
  const p = layerPieces(M, a);
  const m = mqOf(a);
  inUse = m;
  outfitInUse = p.outfitInGame;
  const files = [outfitFile(m, p.outfitInGame, 'front'), maskFile(m, p.outfitInGame, 'front')];
  for (const anim of M.anims) files.push(outfitFile(m, p.outfitInGame, anim), maskFile(m, p.outfitInGame, anim));
  for (const anim of M.anims) if (hasHeld(anim)) files.push(heldFile(m, anim));
  await Promise.all([loadMq(scene, files), loadReady(M.anims.flatMap((anim) => readyFiles(a, p.hairInGame, anim)))]);
  const sheets = new Map<string, HTMLCanvasElement>();
  const sheet = (anim: string) => sheets.get(anim) ?? sheets.set(anim, composeLayers(scene.textures, a, anim, true)).get(anim)!;
  sheetFromCanvas(scene.textures, PLAYER_TEXTURE, sheet('walk'));
  sheetFromCanvas(scene.textures, PLAYER_IDLE_TEXTURE, sheet('idle'));
  for (const { key, pose } of allPoseTextures()) sheetFromCanvas(scene.textures, key, sheet(M.poseAnim[pose]));
}
