// Sombra no chão de quem anda (personagem e gatos), igual no mundo e nos mini games. A do gato tem a largura das patas
// dele na pose de agora, medida na folha (de lado é mais larga que de frente; dormindo cobre o corpo todo).
// No mundo quem desenha é o AmbienceLayer; nos mini games, addGroundShadow segue o sprite. Números em data/daynight.json.
import Phaser from 'phaser';
import { footSpan } from '../core/ambience';
import { content } from './content';

export const SHADOW_TEXTURE = 'ambience-shadow';
/** Acima do piso, dos tapetes e da sujeira (0 a 0.6), abaixo das paredes (1) e de tudo que usa y-sort (>= 32). */
export const FLOOR_FX_DEPTH = 0.7;
/** Os pés do gato no quadro (linha 28 de 32) e a faixa acima deles que conta como pata (px do jogo). */
const CAT_FEET = 28;
const CAT_FOOT_BAND = 4;

export interface GroundShadow {
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
  visible: boolean;
  /** De quem é: ao ar livre, o sol deita o próprio desenho no chão (SceneryLayer). */
  sprite?: Phaser.GameObjects.Sprite;
}

/** Elipse escura no meio, sumindo nas bordas (desenhada redonda e achatada pela escala). Gerada uma vez. */
export function ensureShadowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHADOW_TEXTURE)) return;
  const c = scene.textures.createCanvas(SHADOW_TEXTURE, 64, 64)!;
  const ctx = c.getContext();
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(40,24,30,1)');
  g.addColorStop(0.55, 'rgba(40,24,30,0.6)');
  g.addColorStop(1, 'rgba(40,24,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  c.refresh();
}

/** Onde as patas começam e terminam em cada linha da folha (px do jogo, no quadro de 32); medido uma vez por linha. */
const feet = new Map<string, { left: number; right: number } | null>();

function catFeet(sprite: Phaser.GameObjects.Sprite): { left: number; right: number } | null {
  const size = sprite.frame.cutWidth;
  const row = Math.floor(sprite.frame.cutY / size);
  const key = `${sprite.texture.key}:${row}`;
  if (feet.has(key)) return feet.get(key)!;
  let out: { left: number; right: number } | null = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size * content.catSprites.columns;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(sprite.texture.getSourceImage() as HTMLImageElement, 0, -row * size);
    const { data } = ctx.getImageData(0, 0, canvas.width, size);
    const k = 32 / size;
    const span = footSpan((x, y) => data[(y * canvas.width + x) * 4 + 3]! > 40, size, content.catSprites.columns, (CAT_FEET - CAT_FOOT_BAND) / k, CAT_FEET / k);
    out = span && { left: span.left * k, right: span.right * k };
  } catch {
    out = null; // sem acesso aos pixels: a largura mínima, no meio do quadro
  }
  feet.set(key, out);
  return out;
}

/** A sombra de um gato na pose e na escala de agora. */
export function catShadow(sprite: Phaser.GameObjects.Sprite): GroundShadow {
  const cfg = content.dayNight.ambience;
  const act = cfg.actorShadow;
  // Escala em relação ao tamanho do jogo (quadro de 32 px).
  const k = sprite.displayWidth / 32;
  const f = catFeet(sprite);
  const mid = f ? (f.left + f.right) / 2 : 16;
  return {
    x: sprite.x + (mid - 32 * sprite.originX) * k * (sprite.flipX ? -1 : 1),
    y: sprite.y + (CAT_FEET - 32 * sprite.originY - (act.catLift ?? 1)) * k,
    w: Math.max(act.cat, f ? f.right - f.left + (act.catPad ?? 0) : 0) * k,
    h: (act.height ?? cfg.shadowHeight) * k,
    alpha: (act.alpha ?? cfg.shadowAlpha) * sprite.alpha,
    visible: sprite.visible,
    sprite,
  };
}

/** A sombra da personagem (e de qualquer pessoa): largura fixa, com a sola dentro dela. */
export function personShadow(sprite: Phaser.GameObjects.Sprite): GroundShadow {
  const cfg = content.dayNight.ambience;
  const act = cfg.actorShadow;
  return { x: sprite.x, y: sprite.y - (act.personLift ?? 1), w: act.person, h: act.height ?? cfg.shadowHeight, alpha: (act.alpha ?? cfg.shadowAlpha) * sprite.alpha, visible: sprite.visible, sprite };
}

/** Põe a imagem da sombra no lugar. */
export function placeShadow(img: Phaser.GameObjects.Image, s: GroundShadow): void {
  img.setVisible(s.visible);
  if (s.visible) img.setPosition(Math.round(s.x), Math.round(s.y)).setDisplaySize(s.w, s.h).setAlpha(s.alpha);
}

/**
 * Mini games: uma sombra que segue o sprite até ele sumir. `floor`: na altura do piso de um mapa; sem isso, logo atrás
 * do próprio sprite (cenas com o chão numa imagem só).
 */
export function addGroundShadow(scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite, of: (s: Phaser.GameObjects.Sprite) => GroundShadow = catShadow, floor = false): void {
  ensureShadowTexture(scene);
  const img = scene.add.image(sprite.x, sprite.y, SHADOW_TEXTURE).setDepth(floor ? FLOOR_FX_DEPTH : sprite.depth);
  if (!floor) scene.children.moveBelow(img, sprite);
  const follow = () => {
    placeShadow(img, of(sprite));
    if (!floor && img.depth !== sprite.depth) img.setDepth(sprite.depth);
  };
  const event = Phaser.Scenes.Events.POST_UPDATE;
  follow();
  scene.events.on(event, follow);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(event, follow));
  sprite.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.events.off(event, follow);
    img.destroy();
  });
}
