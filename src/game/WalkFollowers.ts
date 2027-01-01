// Quem acompanha um vizinho no passeio (só desenho): os acompanhantes fixos (NPCs, ex.: o Joca com a Gabi) e os gatos
// do dia. Cada um segue o rastro de quem lidera, alguns passos atrás do anterior, com a animação de andar na direção em
// que vai; parado, senta. Não são gatos do café (não estão no save).
import Phaser from 'phaser';
import { ySortDepth } from '../core/map';
import { collarAt } from '../core/cats';
import type { LeashDef, WalkCat } from '../core/neighborWalks';
import type { Facing } from '../core/map';
import type { NpcDef } from '../core/script';
import { content } from './content';
import { catAnim, catScale, CatSprite, catTexture, catWalkKey } from './entities/Cat';
import { NpcSprite, npcTexture } from './entities/Npc';

/** Distância (px do mundo) entre o líder e o primeiro gato, e entre um gato e o próximo. */
const GAP = 22;
/** Pontos do rastro guardados (o bastante para a fila inteira). */
const TRAIL_MAX = 400;
/** Só senta depois deste tempo sem sair do lugar (numa tela rápida, o passo de um quadro é quase nada). */
const SIT_AFTER_MS = 160;
/** Comprimento da guia que fica solta (px): quanto mais perto o gato, mais ela cai. */
const SLACK = 34;
/** Até onde (px, para os lados) a guia passa por cima de quem a segura. */
const HAND_REACH = 11;
/** Um pixel da arte (64 px por tile) em px do mundo: a guia é desenhada nessa grade. */
const PX = 0.5;

export class WalkFollowers {
  /** Na ordem da fila: os acompanhantes (NPCs) primeiro, depois os gatos. */
  private readonly sprites: Phaser.GameObjects.Sprite[] = [];
  /** Posições do líder, a mais nova primeiro (só quando ele anda). */
  private readonly trail: { x: number; y: number }[] = [];
  /** Uma guia por gato, da mão de quem lidera até a coleira (data/npcs.json: leash). */
  private readonly leashes: { cat: Phaser.GameObjects.Sprite; line: Phaser.GameObjects.Graphics; back: Phaser.GameObjects.Graphics; collar: Phaser.GameObjects.Graphics; color: number; dark: number }[] = [];
  private leaderDir: Facing = 'down';

  constructor(
    private scene: Phaser.Scene,
    private leader: Phaser.GameObjects.Sprite,
    cats: readonly WalkCat[],
    companions: readonly NpcDef[] = [],
    tileSize = 32,
    private leash?: LeashDef,
  ) {
    for (const def of companions) {
      if (!scene.textures.exists(npcTexture(def.id))) continue;
      const s = new NpcSprite(scene, def, leader.x - (this.sprites.length + 1) * GAP, leader.y, tileSize);
      s.setData('npc', def.id);
      this.sprites.push(s);
    }
    cats.forEach((c, n) => {
      const i = this.sprites.length;
      if (!scene.textures.exists(catTexture(c.variant))) return;
      CatSprite.createAnimations(scene, c.variant);
      const s = scene.add.sprite(leader.x - (i + 1) * GAP, leader.y, catTexture(c.variant), 0).setOrigin(0.5, 28 / 32);
      s.setScale(catScale(c.variant));
      s.setData('variant', c.variant);
      s.play(catAnim(scene, c.variant, 'sit'));
      this.sprites.push(s);
      if (!leash) return;
      const color = Phaser.Display.Color.HexStringToColor(leash.colors[n % leash.colors.length]!);
      this.leashes.push({ cat: s, line: scene.add.graphics(), back: scene.add.graphics(), collar: scene.add.graphics(), color: color.color, dark: color.clone().darken(35).color });
    });
    this.trail.push({ x: leader.x, y: leader.y });
  }

  /** Chamar todo quadro enquanto o líder existe. */
  update(): void {
    if (!this.leader.active) return;
    const head = this.trail[0]!;
    if (Math.hypot(this.leader.x - head.x, this.leader.y - head.y) >= 1) {
      this.trail.unshift({ x: this.leader.x, y: this.leader.y });
      if (this.trail.length > TRAIL_MAX) this.trail.pop();
    }
    this.sprites.forEach((s, i) => {
      const want = this.pointBehind((i + 1) * GAP);
      const dx = want.x - s.x;
      const dy = want.y - s.y;
      const step = Math.hypot(dx, dy) > 0.6;
      if (step) s.setData('movedAt', this.scene.time.now);
      const moving = this.scene.time.now - ((s.getData('movedAt') as number | undefined) ?? -Infinity) < SIT_AFTER_MS;
      const variant = s.getData('variant') as string | undefined;
      const npc = s.getData('npc') as string | undefined;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (step) s.setPosition(s.x + dx * 0.35, s.y + dy * 0.35);
      if (npc) {
        const key = npcTexture(npc);
        if (moving) s.play(`${key}-walk_${dir}`, true);
        else if (this.scene.anims.exists(`${key}-sentado`)) s.play(`${key}-sentado`, true);
        else s.stop();
      } else if (variant) {
        if (moving) s.play(catWalkKey(this.scene, variant, dx, dy), true);
        else s.play(catAnim(this.scene, variant, 'sit'), true);
      }
      s.setDepth(ySortDepth(s.y));
    });
    this.drawLeashes();
  }

  /** A guia cai em curva da mão até a coleira, pixel a pixel na grade da arte, com a sombra embaixo na mesma cor. */
  private drawLeashes(): void {
    if (!this.leash || this.leashes.length === 0) return;
    this.leaderDir = (/-walk_(up|down|left|right)$/.exec(this.leader.anims.currentAnim?.key ?? '')?.[1] as Facing | undefined) ?? this.leaderDir;
    const hands = this.leash.hand[this.leaderDir];
    const frame = this.leader.anims.isPlaying ? (this.leader.anims.currentFrame?.index ?? 1) - 1 : 0;
    const [hx, hy] = hands[frame % hands.length]!;
    const behind = Math.min(this.leader.depth, ...this.sprites.map((s) => s.depth)) - 0.05;
    for (const { cat, line, back, collar, color, dark } of this.leashes) {
      const anim = (cat.anims.currentAnim?.key ?? '').slice(catTexture(cat.getData('variant') as string).length + 1);
      const neck = collarAt(content.catSprites.collars, anim, (cat.anims.currentFrame?.index ?? 1) - 1);
      line.clear();
      back.clear();
      collar.clear();
      if (!neck) continue;
      const on = ([x, y]: [number, number]) => ({ x: cat.x + x, y: cat.y + y });
      const [a, b, c] = neck.band;
      this.stroke(() => collar, on(a), on(b), on(c), color, dark);
      collar.setDepth(cat.depth + 0.05);
      const from = { x: this.leader.x + hx, y: this.leader.y + hy };
      const to = on(neck.ring);
      const far = Math.hypot(to.x - from.x, to.y - from.y);
      const sag = Math.max(2, (SLACK - far) * 0.5);
      const mid = { x: (from.x + to.x) / 2, y: Math.min((from.y + to.y) / 2 + sag * 2, Math.max(this.leader.y, cat.y) - 2) };
      // Junto da mão, por cima dela; o resto passa por trás dos gatos. Vindo de frente, tudo por trás: não cruza o rosto.
      const atHand = (x: number, y: number) => this.leaderDir !== 'down' && Math.abs(x - this.leader.x) <= HAND_REACH && y <= this.leader.y;
      this.stroke((x, y) => (atHand(x, y) ? line : back), from, mid, to, color, dark);
      line.setDepth(this.leader.depth + 0.05);
      back.setDepth(behind);
    }
  }

  /** Uma curva (início, controle, fim) pixel a pixel, com o tom escuro embaixo. */
  private stroke(on: (x: number, y: number) => Phaser.GameObjects.Graphics, a: Phaser.Types.Math.Vector2Like, b: Phaser.Types.Math.Vector2Like, c: Phaser.Types.Math.Vector2Like, color: number, dark: number): void {
    const snap = (v: number) => Math.round(v / PX) * PX;
    const at = (t: number, p: number, q: number, r: number) => snap((1 - t) * (1 - t) * p + 2 * t * (1 - t) * q + t * t * r);
    const steps = Math.max(2, Math.ceil((Math.hypot(b.x! - a.x!, b.y! - a.y!) + Math.hypot(c.x! - b.x!, c.y! - b.y!)) / PX));
    const points = new Map<string, [number, number]>();
    for (let i = 0; i <= steps; i++) {
      const [x, y] = [at(i / steps, a.x!, b.x!, c.x!), at(i / steps, a.y!, b.y!, c.y!)];
      points.set(`${x},${y}`, [x, y]);
    }
    for (const [x, y] of points.values()) on(x, y).fillStyle(dark, 1).fillRect(x, y + PX, PX, PX);
    for (const [x, y] of points.values()) on(x, y).fillStyle(color, 1).fillRect(x, y, PX, PX);
  }

  /** O ponto do rastro a `dist` px do líder (andando pelo caminho que ele fez). */
  private pointBehind(dist: number): { x: number; y: number } {
    let left = dist;
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1]!;
      const b = this.trail[i]!;
      const seg = Math.hypot(a.x - b.x, a.y - b.y);
      if (seg >= left) return { x: a.x + ((b.x - a.x) * left) / seg, y: a.y + ((b.y - a.y) * left) / seg };
      left -= seg;
    }
    return this.trail[this.trail.length - 1]!;
  }

  /** Quem está na fila agora (para as sombras no chão). */
  actors(): readonly Phaser.GameObjects.Sprite[] {
    return this.sprites;
  }

  /** Somem junto com o líder (esmaecendo). */
  leave(): void {
    for (const { line, back, collar } of this.leashes) for (const g of [line, back, collar]) this.scene.tweens.add({ targets: g, alpha: 0, duration: 400, onComplete: () => g.destroy() });
    this.leashes.length = 0;
    for (const s of this.sprites) this.scene.tweens.add({ targets: s, alpha: 0, duration: 400, onComplete: () => s.destroy() });
    this.sprites.length = 0;
  }

  destroy(): void {
    for (const { line, back, collar } of this.leashes) for (const g of [line, back, collar]) g.destroy();
    this.leashes.length = 0;
    for (const s of this.sprites) s.destroy();
    this.sprites.length = 0;
  }
}
