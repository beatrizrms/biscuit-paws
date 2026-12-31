import Phaser from 'phaser';
import { catCloseup, catResolution, catWalkAnim, isKittenLook, nextCatGoal, type CatGoal, type CatSpot } from '../../core/cats';
import type { Cell } from '../../core/map';
import { findPath, smoothPath } from '../../core/path';
import type { Rng } from '../../core/rng';
import { ySortDepth } from '../../core/map';
import { content } from '../content';

const SPEED = 40;
const ARRIVE_PX = 2;
/** Parado contra alguma coisa (ela no caminho) por este tempo: escolhe outra coisa para fazer. */
const STUCK_MS = 700;
/** Comendo de lado: quanto ele chega mais perto do pote e sobe (px do jogo), para a boca cair na abertura do pote. */
const EAT_NUDGE = 21;
/** O filhote é mais curto: chega mais perto. */
const KITTEN_EAT_NUDGE = 24;
const EAT_RISE = 10;

/** Os objetos dos gatos no mapa (caminha, arranhador, árvore) e quais estão ocupados (um gato por lugar). */
export interface CatPlaces {
  spots(): CatSpot[];
  taken: Set<string>;
}

/** Textura do Cosy Cats para uma variante (carregada no BootScene). */
export const catTexture = (variant: string) => `cat.${variant}`;

/** Lado do quadro na folha da variante (32 no Cosy Cats; 64 na arte em 64 px). */
export const catFrameSize = (variant: string) => content.catSprites.frameSize * catResolution(content.catSprites, variant);

/** Escala que põe a folha da variante no tamanho do jogo (0,5 na arte em 64 px). Multiplica a escala da cena. */
export const catScale = (variant: string) => 1 / catResolution(content.catSprites, variant);

/** catScale pela chave da textura (`cat.<variante>`), para quem escolhe a textura com reserva. */
export const catTexScale = (texture: string) => catScale(texture.replace(/^cat\./, ''));

/** Chave da animação da variante; se a folha não tem essa (opcional), a de sentar. */
export function catAnim(scene: Phaser.Scene, variant: string, name: string): string {
  const key = `${catTexture(variant)}-${name}`;
  return scene.anims.exists(key) ? key : `${catTexture(variant)}-sit`;
}

/** Chave da animação de andar para quem vai em (dx, dy): em 8 direções, ou em 4 se a folha da variante não tem as diagonais. */
export function catWalkKey(scene: Phaser.Scene, variant: string, dx: number, dy: number): string {
  const tex = catTexture(variant);
  return `${tex}-${catWalkAnim(dx, dy, (name) => scene.anims.exists(`${tex}-${name}`))}`;
}

/**
 * Estranhar: a passagem (em pé, costas subindo) uma vez e depois a pose, repetindo. Folha sem a passagem: direto na pose.
 * Devolve quanto a passagem dura (ms); null se a folha nem tem a pose.
 */
export function playStartle(cat: Phaser.GameObjects.Sprite, variant: string, side: 'left' | 'right'): number | null {
  const anims = cat.scene.anims;
  const pose = `${catTexture(variant)}-startle_${side}`;
  const into = `${catTexture(variant)}-startle_in_${side}`;
  if (!anims.exists(pose)) return null;
  cat.anims.chain();
  if (!anims.exists(into)) {
    cat.play(pose);
    return 0;
  }
  cat.play({ key: into, repeat: 0 }).chain(pose);
  return anims.get(into).duration;
}

/** Relaxa: a mesma passagem de trás para a frente. Devolve quanto dura (ms); 0 se a folha não tem a passagem. */
export function playStartleOut(cat: Phaser.GameObjects.Sprite, variant: string, side: 'left' | 'right'): number {
  const into = `${catTexture(variant)}-startle_in_${side}`;
  cat.anims.chain();
  if (!cat.scene.anims.exists(into)) return 0;
  // Ainda no meio da passagem: volta dali mesmo, sem pular para o fim dela.
  if (cat.anims.isPlaying && cat.anims.currentAnim?.key === into) cat.anims.reverse();
  else cat.playReverse({ key: into, repeat: 0 });
  return cat.scene.anims.get(into).duration;
}

/** A folha de perto da variante, se ela foi carregada (loadCatCloseup); senão, a comum. */
export function catCloseupIn(scene: Phaser.Scene, variant: string): string {
  const big = catCloseup(content.catSprites, variant);
  return scene.textures.exists(catTexture(big)) ? big : variant;
}

/** Carrega a folha de perto (só as cenas que ampliam o gato: ela é grande). */
export const loadCatCloseup = (scene: Phaser.Scene, variant: string) => loadCatSheet(scene, catCloseup(content.catSprites, variant));

/** Carrega a folha de uma variante com o quadro do tamanho dela. */
export function loadCatSheet(scene: Phaser.Scene, variant: string): void {
  const file = content.catSprites.variants[variant];
  const size = catFrameSize(variant);
  if (file && !scene.textures.exists(catTexture(variant))) scene.load.spritesheet(catTexture(variant), file, { frameWidth: size, frameHeight: size });
}

/** Um gato no mapa. Decide o que fazer com nextCatGoal (núcleo) e só anima e se move aqui. */
export class CatSprite extends Phaser.Physics.Arcade.Sprite {
  private goal: CatGoal | null = null;
  private goalUntil = 0;
  private lastProgressAt = 0;
  private lastDistance = Infinity;
  /** O caminho até o destino, pelas células livres (contorna móveis e paredes); null = ainda não calculado. */
  private route: Cell[] | null = null;
  private eatAfterWalk = false;
  /** Lado do pote ao chegar para comer (come de lado, com a cabeça no pote); sem lado, senta. */
  private eatFacing: 'left' | 'right' | null = null;
  /** Até quando fica sentado comendo (ms do relógio da cena). */
  private eatingUntil = 0;
  /** Comendo: a base da célula do pote (ele é desenhado na frente do pote, mesmo tendo subido). */
  private eatBaseY: number | null = null;
  /** Lugar de um objeto que ele está usando (ocupado em places.taken) e se subiu nele (sem colisão). */
  private using: CatSpot | null = null;
  private perched = false;

  constructor(
    scene: Phaser.Scene,
    readonly catId: string,
    private variant: string,
    x: number,
    y: number,
    private rng: Rng,
    private tileSize: number,
    private solid: () => boolean[][],
    private places?: CatPlaces,
  ) {
    super(scene, x, y, catTexture(variant), 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    // Pés na linha de pixel 28 do quadro (README do Cosy Cats).
    this.setOrigin(0.5, 28 / 32);
    // Folha em 64 px: desenhada na metade; o corpo é medido em pixels da folha.
    const res = catResolution(content.catSprites, variant);
    this.setScale(1 / res);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(14 * res, 6 * res).setOffset(9 * res, 23 * res);
    body.setCollideWorldBounds(true);
    // Ela não empurra o gato (nem ele a ela): quem está andando para.
    body.pushable = false;
    CatSprite.createAnimations(scene, variant);
    this.play(`${catTexture(variant)}-sit`);
  }

  static createAnimations(scene: Phaser.Scene, variant: string): void {
    const sprites = content.catSprites;
    const total = scene.textures.exists(catTexture(variant)) ? scene.textures.get(catTexture(variant)).frameTotal - 1 : 0;
    for (const a of sprites.animations) {
      const key = `${catTexture(variant)}-${a.name}`;
      if (scene.anims.exists(key)) continue;
      const first = a.row * sprites.columns;
      // Linha opcional que a folha não tem (Cosy Cats sem comer/estranhar): fica sem; catAnim cai no sit.
      if (a.optional && first + a.frames > total) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(catTexture(variant), { start: first, end: first + a.frames - 1 }),
        frameRate: a.fps,
        repeat: -1,
      });
    }
  }

  /** Indo comer ou comendo na tigela (a fila do pote espera ele terminar). */
  eating(now: number): boolean {
    return this.eatAfterWalk || now < this.eatingUntil;
  }

  /** Já está no pote comendo: quanto falta (ms); null: ainda não chegou, ou não está comendo. */
  mealLeft(now: number): number | null {
    return !this.eatAfterWalk && now < this.eatingUntil ? this.eatingUntil - now : null;
  }

  /** Vai até a célula e fica lá por um tempo: comendo virado para o pote (facing) ou sentado. */
  goEat(cell: Cell, now: number, facing: 'left' | 'right' | null = null): void {
    this.leaveSpot();
    this.goal = { kind: 'walk', to: cell };
    this.route = null;
    this.eatAfterWalk = true;
    this.eatFacing = facing;
    this.lastDistance = Infinity;
    this.lastProgressAt = now;
  }

  /** Senta e fica parado por um tempo (ex.: enquanto o Joca fareja). */
  stay(ms: number, now: number): void {
    this.leaveSpot();
    this.setVelocity(0, 0);
    this.eatAfterWalk = false;
    this.goal = { kind: 'sit', seconds: ms / 1000 };
    this.goalUntil = now + ms;
    this.play(`${catTexture(this.variant)}-sit`, true);
  }

  /** Chamar todo quadro. */
  tick(now: number): void {
    if (!this.goal || (this.goal.kind !== 'walk' && !this.walkingToSpot() && now >= this.goalUntil)) this.pickGoal(now);
    const goal = this.goal!;
    const end = goal.kind === 'walk' ? goal.to : this.walkingToSpot() ? this.using!.cell : null;
    if (end && !this.route) this.route = this.routeTo(end);
    // Sem caminho até lá (um lugar fechado por móveis): fica onde está e escolhe outra coisa.
    if (end && !this.route) return this.pickGoal(now);
    const target = end ? this.route![0]! : null;
    if (target) {
      const ts = this.tileSize;
      const tx = target[0] * ts + ts / 2;
      const ty = (target[1] + 1) * ts - 6;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= ARRIVE_PX && this.route!.length > 1) {
        // Uma esquina do caminho: segue para a próxima.
        this.route!.shift();
        this.lastDistance = Infinity;
        this.lastProgressAt = now;
      } else if (dist <= ARRIVE_PX) {
        this.setVelocity(0, 0);
        if (goal.kind === 'use') this.arriveAtSpot(goal, now);
        else if (this.eatAfterWalk) {
          this.eatAfterWalk = false;
          this.goal = { kind: 'sit', seconds: 6 };
          this.goalUntil = now + 6000;
          this.eatingUntil = this.goalUntil;
          const eat = this.eatFacing && catAnim(this.scene, this.variant, `eat_${this.eatFacing}`);
          if (eat && !eat.endsWith('-sit')) {
            // A cabeça baixa vai até o pote: chega meio passo para o lado dele (o corpo não encosta no pote).
            // Os pés ficam 6 px acima da base da célula; o pote é desenhado pela base: um acima dela fica na frente.
            this.eatBaseY = this.y + 6;
            const nudge = isKittenLook(content.catSprites, this.variant) ? KITTEN_EAT_NUDGE : EAT_NUDGE;
            this.x += this.eatFacing === 'right' ? nudge : -nudge;
            this.y -= EAT_RISE;
            this.play(eat, true);
          } else this.play(`${catTexture(this.variant)}-sit`, true);
          this.eatFacing = null;
        } else this.pickGoal(now);
      } else {
        this.setVelocity((dx / dist) * SPEED, (dy / dist) * SPEED);
        this.play(catWalkKey(this.scene, this.variant, dx, dy), true);
        // Sem progresso por um tempo (bateu em algo): escolhe outra coisa.
        if (dist < this.lastDistance - 0.5) {
          this.lastDistance = dist;
          this.lastProgressAt = now;
        } else if (now - this.lastProgressAt > STUCK_MS) this.pickGoal(now);
      }
    }
    // Em cima do objeto: na frente dele (a profundidade da base do objeto); no chão, pelos pés.
    if (this.eatBaseY !== null && now >= this.eatingUntil) this.eatBaseY = null;
    this.setDepth(this.perched && this.using?.perch ? ySortDepth(this.using.perch.baseY) + 1 : this.eatBaseY !== null ? ySortDepth(this.eatBaseY) + 1 : ySortDepth(this.y));
  }

  /** Em cima de um móvel (sem sombra no chão). */
  onTop(): boolean {
    return this.perched;
  }

  /** Indo até o lugar do objeto (ainda não chegou). */
  private walkingToSpot(): boolean {
    return this.goal?.kind === 'use' && this.goalUntil === 0;
  }

  /** Chegou na célula do lugar: sobe no objeto (se for em cima) e faz a ação pelo tempo da meta. */
  private arriveAtSpot(goal: Extract<CatGoal, { kind: 'use' }>, now: number): void {
    const perch = goal.spot.perch;
    if (perch) {
      (this.body as Phaser.Physics.Arcade.Body).enable = false;
      this.setPosition(perch.x, perch.y);
      this.perched = true;
    }
    if (goal.spot.face) this.setFlipX(goal.spot.face === 'left');
    this.goalUntil = now + goal.seconds * 1000;
    this.play(`${catTexture(this.variant)}-${goal.spot.action}`, true);
  }

  /** Larga o lugar do objeto (e desce dele, de volta à célula da frente). */
  private leaveSpot(): void {
    if (!this.using) return;
    this.setFlipX(false);
    this.places?.taken.delete(this.using.id);
    if (this.perched) {
      const ts = this.tileSize;
      const [c, r] = this.using.cell;
      this.setPosition(c * ts + ts / 2, (r + 1) * ts - 6);
      (this.body as Phaser.Physics.Arcade.Body).enable = true;
      (this.body as Phaser.Physics.Arcade.Body).reset(this.x, this.y);
      this.perched = false;
    }
    this.using = null;
  }

  /**
   * As esquinas do caminho até a célula. Para comer, sem caminho, vai em linha reta (o pote pode estar num canto que a
   * grade diz fechado); para o resto, null.
   */
  private routeTo(end: Cell): Cell[] | null {
    const solid = this.solid();
    const path = findPath(solid, this.cell(), end);
    if (!path) return this.eatAfterWalk ? [end] : null;
    const corners = smoothPath(solid, path);
    return corners.length > 0 ? corners : [end];
  }

  private pickGoal(now: number): void {
    this.leaveSpot();
    this.route = null;
    this.setVelocity(0, 0);
    // Desistiu do caminho (empacou): não come nem senta onde parar.
    this.eatAfterWalk = false;
    this.eatFacing = null;
    this.goal = nextCatGoal(this.rng, this.cell(), this.solid(), this.places?.spots() ?? [], this.places?.taken ?? new Set());
    this.lastDistance = Infinity;
    this.lastProgressAt = now;
    if (this.goal.kind === 'use') {
      // Vai até lá (goalUntil 0 = andando); o lugar fica dele até largar.
      this.using = this.goal.spot;
      this.places?.taken.add(this.goal.spot.id);
      this.goalUntil = 0;
      return;
    }
    if (this.goal.kind === 'walk') return;
    this.goalUntil = now + this.goal.seconds * 1000;
    this.play(`${catTexture(this.variant)}-${this.goal.kind}`, true);
  }

  cell(): Cell {
    return [Math.floor(this.x / this.tileSize), Math.floor((this.y - 1) / this.tileSize)];
  }
}
