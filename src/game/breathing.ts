// Respirar parado (guia de estilo, seção 7): ninguém fica congelado. A protagonista tem a parada desenhada (folha
// "idle"); os outros, e ela segurando algo, respiram com um quadro montado aqui: a cabeça e o tronco sobem 1 pixel da arte
// e as pernas ficam no chão (decisão 356). Cada um no seu tempo. Só visual: não mexe em regra do jogo.
import Phaser from 'phaser';

/** Duração de um ciclo (inspira e expira), em ms. */
const BREATH_MS = 2800;
/** Parte do ciclo com o peito cheio. */
const HOLD = 0.45;
/** Altura da cintura, do topo do desenho para baixo: dali para cima o corpo sobe. */
const WAIST = 0.62;
const PREFIX = 'breath:';

/** O quadro `name` com o peito cheio (montado na primeira vez, na mesma textura). */
function breathFrame(texture: Phaser.Textures.Texture, name: string): string {
  const key = PREFIX + name;
  if (texture.has(key)) return key;
  const f = texture.get(name);
  const [w, h] = [f.cutWidth, f.cutHeight];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = f.source.image as CanvasImageSource;
  ctx.drawImage(image, f.cutX, f.cutY, w, h, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const filled = (y: number) => {
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]! > 40) return true;
    return false;
  };
  let top = 0;
  while (top < h && !filled(top)) top++;
  let bottom = h - 1;
  while (bottom > top && !filled(bottom)) bottom--;
  const waist = Math.round(top + (bottom - top) * WAIST);
  // Da cintura para cima, 1 pixel mais alto; a linha da cintura se repete na emenda.
  ctx.clearRect(0, 0, w, waist);
  ctx.drawImage(image, f.cutX, f.cutY + 1, w, waist, 0, 0, w, waist);
  texture.source.push(new Phaser.Textures.TextureSource(texture, canvas, w, h));
  texture.add(key, texture.source.length - 1, 0, 0, w, h);
  return key;
}

/** A respiração de um personagem: chamada a cada quadro; só age com ele parado e sem animação tocando. */
export class Breather {
  /** Uma fase sorteada para cada um: duas pessoas lado a lado não respiram juntas. Sorteio só visual. */
  private readonly phase = Math.random();

  update(sprite: Phaser.GameObjects.Sprite, time: number): void {
    if (sprite.anims.isPlaying || !sprite.visible) return;
    const now = String(sprite.frame.name);
    const base = now.startsWith(PREFIX) ? now.slice(PREFIX.length) : now;
    const want = (time / BREATH_MS + this.phase) % 1 < HOLD ? breathFrame(sprite.texture, base) : base;
    if (want !== now) sprite.setFrame(want);
  }
}

/** O número do quadro, também quando ele é o do peito cheio. */
export const baseFrame = (name: string | number): number => Number(String(name).replace(PREFIX, ''));
