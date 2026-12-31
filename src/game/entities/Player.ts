import Phaser from 'phaser';
import playerJson from '../../../data/player.json';
import { movementFromInput, type Direction, type InputState, type View } from '../../core/movement';
import { ySortDepth } from '../../core/map';
import type { Pose } from '../../core/appearance';
import { content } from '../content';
import { baseFrame, Breather } from '../breathing';
import { allPoseTextures, handOffset, PLAYER_COLUMNS, PLAYER_IDLE_TEXTURE, PLAYER_TEXTURE, playerFrame, playerFrameCount, poseTexture } from '../playerLook';

const C = content.character;
/** Linhas da folha (data/character.json sheet.rows): as 4 direções e as diagonais. */
const ROWS = C.sheet.rows as View[];
/** Quadros por segundo da parada desenhada: um ciclo de respiração em uns 2,6 s (guia de estilo: 2 a 3 fps, com 9 quadros). */
const IDLE_FPS = 3.5;
const rowOf = (v: View) => Math.max(0, ROWS.indexOf(v));

/** A jogadora. A posição (x, y) é o meio da base dos pés. Desenho: playerLook.ts (camadas do criador). */
export class Player extends Phaser.Physics.Arcade.Sprite {
  private facing: Direction = 'down';
  /** Para onde o desenho olha: a diagonal só andando e parada de mãos vazias (as poses ficam em facing). */
  private view: View = 'down';
  /** Sentada (sit): parada no quadro da pose até levantar. */
  private sitting = false;
  /** Multiplica a velocidade (ex.: carregando coisas). */
  speedFactor = 1;
  /** Correndo (R): multiplica a velocidade e o ritmo da animação de andar. */
  runFactor = 1;
  /** Textura de andar: a normal ou uma pose que anda (bandeja, gato no colo). */
  private look = PLAYER_TEXTURE;
  /** Ação parada em andamento (varrer, lavar...): a animação dela manda até acabar. */
  private acting = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, PLAYER_TEXTURE, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    // Arte em 64 px (manequim): o quadro tem `resolution` pixels por pixel do jogo.
    const frame = playerFrame();
    this.setScale(1 / frame.resolution);

    // Colisão só nos pés, centrada na base do quadro (em pixels do quadro: a escala do sprite reduz).
    const width = playerJson.feet.width * frame.resolution;
    const height = playerJson.feet.height * frame.resolution;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(width, height);
    body.setOffset((frame.width - width) / 2, frame.height - height);
    body.setCollideWorldBounds(true);
    // Gatos e NPCs não a empurram (nem ela a eles): quem está andando para.
    body.pushable = false;

    Player.createAnimations(scene);
    this.idle();
  }

  /** Uma animação por textura (normal e poses) e direção: "<textura>-<direção>". */
  static createAnimations(scene: Phaser.Scene): void {
    const sheets = [{ key: PLAYER_TEXTURE, fps: playerJson.fps }, { key: PLAYER_IDLE_TEXTURE, fps: IDLE_FPS }, ...allPoseTextures().map(({ key, pose }) => ({ key, fps: C.poses[pose].fps }))];
    for (const { key: texture, fps } of sheets) {
      if (!scene.textures.exists(texture)) continue;
      ROWS.forEach((dir, row) => {
        const key = `${texture}-${dir}`;
        if (scene.anims.exists(key)) return;
        const first = row * PLAYER_COLUMNS;
        scene.anims.create({
          key,
          frames: scene.anims.generateFrameNumbers(texture, { start: first, end: first + playerFrameCount(texture) - 1 }),
          frameRate: fps,
          repeat: -1,
        });
      });
    }
  }

  move(input: InputState): void {
    if (this.acting) return;
    const m = movementFromInput(input, playerJson.speed * this.speedFactor * this.runFactor, this.facing);
    this.facing = m.facing;
    if (m.moving) this.view = m.view;
    this.setVelocity(m.vx, m.vy);
    this.anims.timeScale = m.moving ? this.runFactor : 1;
    if (m.moving) this.anims.play(`${this.look}-${this.drawnView()}`, true);
    else this.idle();
  }

  private readonly breath = new Breather();

  /** Sem a animação da parada (segurando algo, sentada): respira com o quadro montado (breathing.ts). */
  protected override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.breath.update(this, time);
  }

  /** Onde estão as mãos dela no quadro de agora (pose de segurar algo), no mundo; null na caminhada comum. */
  handPoint(): { x: number; y: number } | null {
    const off = handOffset(this.texture.key, baseFrame(this.frame.name));
    return off ? { x: this.x + off[0], y: this.y + off[1] } : null;
  }

  /** Para onde ela está olhando. */
  facingDirection(): Direction {
    return this.facing;
  }

  /** A linha que o desenho usa agora: a diagonal só de mãos vazias (bandeja e colo não têm as mãos medidas nela). */
  private drawnView(): View {
    return this.look === PLAYER_TEXTURE ? this.view : this.facing;
  }

  /** Vira para uma direção (parada). */
  face(direction: Direction): void {
    this.facing = direction;
    this.view = direction;
    this.setVelocity(0, 0);
    if (!this.acting) this.idle();
  }

  /** Sentada (sofá, cadeira): o quadro parado da pose "sit" na direção dada. false se a folha não existe. */
  sit(direction: Direction): boolean {
    const key = poseTexture('sit');
    if (!this.scene.textures.exists(key)) return false;
    this.facing = direction;
    this.view = direction;
    this.setVelocity(0, 0);
    this.anims.stop();
    this.sitting = true;
    this.setTexture(key, rowOf(direction) * PLAYER_COLUMNS);
    return true;
  }

  /** Levanta: volta a ficar em pé, parada. */
  standUp(): void {
    if (!this.sitting) return;
    this.sitting = false;
    this.idle();
  }

  /** Pose de carregar, que anda junto: bandeja, gato no colo (o gato é desenhado pelo jogo) ou nenhuma. */
  setCarryPose(pose: Extract<Pose, 'tray' | 'cat'> | null): void {
    const look = pose ? poseTexture(pose) : PLAYER_TEXTURE;
    if (look === this.look || !this.scene.textures.exists(look)) return;
    this.look = look;
    if (this.acting) return;
    if (this.anims.isPlaying && this.texture.key !== PLAYER_IDLE_TEXTURE) this.anims.play(`${this.look}-${this.drawnView()}`, true);
    else this.idle();
  }

  /**
   * Ação parada (varrer, lavar, operar, mexer, limpar a mesa): anima por `ms` e volta. `view`: a linha desenhada
   * (a diagonal, no varrer); sem ela, para onde ela olha.
   */
  async playAction(pose: Pose, ms: number, view: View = this.facing): Promise<void> {
    const key = poseTexture(pose);
    if (!this.scene.textures.exists(key)) return;
    this.acting = true;
    this.setVelocity(0, 0);
    this.anims.timeScale = 1; // a pose no ritmo dela, mesmo se ela vinha correndo
    this.anims.play(`${key}-${view}`, true);
    await new Promise<void>((resolve) => this.scene.time.delayedCall(ms, resolve));
    this.acting = false;
    // Parada depois, na mesma linha da ação (a diagonal do varrer).
    this.view = view;
    this.idle();
  }

  isActing(): boolean {
    return this.acting;
  }

  /** Y-sort: a profundidade é a base dos pés. */
  updateDepth(): void {
    this.setDepth(ySortDepth(this.y));
  }

  private idle(): void {
    // De mãos vazias e com a folha parada (manequim): em pé, pernas juntas, respirando no desenho.
    if (!this.sitting && this.look === PLAYER_TEXTURE && this.scene.textures.exists(PLAYER_IDLE_TEXTURE)) {
      this.anims.timeScale = 1;
      this.anims.play(`${PLAYER_IDLE_TEXTURE}-${this.drawnView()}`, true);
      return;
    }
    this.anims.stop();
    // Sentada: fica no quadro da pose (virar só troca a direção).
    if (this.sitting) {
      this.setTexture(poseTexture('sit'), rowOf(this.facing) * PLAYER_COLUMNS);
      return;
    }
    // Nas poses (bandeja, gato), o 1º quadro delas; o do peito cheio (Breather) é o mesmo quadro.
    const frame = rowOf(this.drawnView()) * PLAYER_COLUMNS;
    if (this.texture.key !== this.look || baseFrame(this.frame.name) !== frame) this.setTexture(this.look, frame);
  }
}
