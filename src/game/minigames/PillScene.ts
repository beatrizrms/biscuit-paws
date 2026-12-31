// Remédio escondido: a tigela com o comprimido à esquerda, o gato à direita.
// Passo 1: segurar e arrastar a pasta por cima do comprimido até cobrir (a cobertura aparece em %).
// Passo 2: oferecer (E, Espaço ou o botão) quando ele estiver distraído (de costas); atento (de frente, "!"), ele
// desconfia. A regra (cobertura, humor, desconfiança) mora em src/core/pill.ts; aqui só se desenha.
import { plural } from '../../core/plural';
import Phaser from 'phaser';
import type { MiniGameResult } from '../../core/minigame';
import { paramsOf } from '../../core/minigame';
import { coverage, FULL_SUSPICION, newPill, offer, pillOutcome, spread, startOffering, stepPill, warning, type PillParams, type PillState } from '../../core/pill';
import { content, uiText } from '../content';
import { keyless, touch } from '../touch';
import { CatSprite, catCloseupIn, catScale, catTexture, loadCatCloseup } from '../entities/Cat';
import { addContactShadow } from '../groundShadow';
import { services } from '../services';
import { loadSheets, PILL as PILL_ART } from './assets';
import { fillBarPart } from './bar';
import { MiniGameScene } from './MiniGameScene';
import { FONT } from '../fonts';
import { closeZoom } from './GroomingScene';

export const PILL_SCENE = 'MiniGame.pill';

/**
 * Tigela, comprimido, tubo e a bolinha de patê: arte do PixelLab (assets.ts: PILL; o patê em pill/paste.png); sem os
 * arquivos, o resto também (o desenho só acontece se a chave não existir).
 */
export const PILL_KEYS = { bowl: 'pill_bowl', pill: 'pill_capsule', paste: 'pill_paste', tube: 'pill_tube' } as const;

/**
 * Onde fica o comprimido (px lógicos): a pasta conta só aqui. A tigela vem no tamanho da tela
 * (assets.ts: PILL); ART: a escala da pasta; dy: o meio da comida na tigela.
 */
// O fundo é uma imagem só (minigames.json pill.backdrop.scene), com o tapete desenhado nela: o piso começa em y 227 e
// o pote fica todo nele. O gato é o destaque: 80% do tamanho da escovação (closeZoom), sentado em cima do tapete.
const ART = 0.6;
/** Ao oferecer, a tigela vai para mais longe. */
const OFFER_SCALE = 0.75;
/** O churu na densidade do mundo (meia escala da arte de 64 px): uns 3 tiles de comprido. A ponta aberta é a origem. */
const TUBE_ART = 0.5;
const TUBE_TIP = { x: 6 / 148, y: 142 / 148 };
/** No toque, o dedo segura a outra ponta (a de cima, à direita): a ponta aberta e a pasta ficam à vista. */
const TUBE_END = { x: 134 / 148, y: 12 / 148 };
const PILL = { x: 200, y: 285, w: 26, h: 20, dy: -7, tubeArt: 148 };
/** y: a linha dos pés; mark: onde fica o "!", ao lado da cabeça; textY: as falas, acima dela. */
const CAT = { x: 482, y: 302, mark: { dx: 68, y: 134 }, textY: 112, zoom: 0.8 };
const BAR_W = 160;

export class PillScene extends MiniGameScene {
  protected usesPointer = true;
  private p!: PillParams;
  private s!: PillState;
  private cat!: Phaser.GameObjects.Sprite;
  private catRows = { front: 0, back: 2 };
  /** A folha que desenha o gato: a de perto, se a pelagem tem. */
  private look = '';
  private mark!: Phaser.GameObjects.Text;
  private pasteLayer!: Phaser.GameObjects.Container;
  private tube!: Phaser.GameObjects.Image;
  private bowl!: Phaser.GameObjects.Container;
  private bowlImg!: Phaser.GameObjects.Image;
  private bar!: Phaser.GameObjects.Graphics;
  private btn: HTMLButtonElement | null = null;
  private lastPaste = { x: -99, y: -99 };
  private ended = false;

  constructor() {
    super('pill', PILL_SCENE);
  }

  preload(): void {
    this.loadBackdrop();
    loadSheets(this, Object.values(PILL_ART));
    loadCatCloseup(this, this.launch.catVariant);
    // Bolinha de patê (PixelLab, 64 px como o resto: meia escala); sem ela, a desenhada por código.
    if (!this.textures.exists(PILL_KEYS.paste)) this.load.image(PILL_KEYS.paste, 'assets/minigames/pill/paste.png');
  }

  protected buildGame(): void {
    this.p = paramsOf<PillParams>(content.minigames, 'pill', this.launch.params.difficulty);
    this.look = catCloseupIn(this, this.launch.catVariant);
    // O jeito do gato: desconfiado, a distração dura menos (cat_profiles.json: pillWindow).
    this.ensureArt();
    this.s = newPill(this.p, this.launch.pillWindow ?? 1, this.pillShape());
    this.ended = false;
    this.lastPaste = { x: -99, y: -99 };
    this.cameras.main.setBackgroundColor('#f3e3cc');
    this.drawBackdrop();

    // Tigela (com o comprimido no meio) e a camada da pasta por cima.
    this.bowlImg = this.add.image(0, 0, PILL_KEYS.bowl);
    this.showBowl(false);
    const pill = this.add.image(0, PILL.dy, PILL_KEYS.pill).setDisplaySize(PILL.w, PILL.h);
    this.pasteLayer = this.add.container(0, PILL.dy);
    this.bowl = this.add.container(PILL.x, PILL.y, [this.bowlImg, pill, this.pasteLayer]);

    // O gato grande: de frente (atento) ou de costas (distraído), pelos quadros parados das animações.
    const variant = this.look;
    CatSprite.createAnimations(this, variant);
    const anim = (name: string) => content.catSprites.animations.find((a) => a.name === name)?.row ?? 0;
    this.catRows = { front: anim('sit'), back: anim('walk_up') };
    this.cat = this.add.sprite(CAT.x, CAT.y, catTexture(variant), this.catRows.front * content.catSprites.columns).setOrigin(0.5, 28 / 32).setScale(CAT.zoom * closeZoom(this.launch.catVariant, variant) * catScale(variant));
    addContactShadow(this, this.cat);
    this.mark = this.add
      .text(CAT.x + CAT.mark.dx, CAT.mark.y, '', { fontFamily: FONT, fontSize: '40px', color: '#d9475d', stroke: '#fff4e0', strokeThickness: 4, resolution: 4 })
      .setOrigin(0.5);
    this.bar = this.add.graphics().setDepth(100);
    this.tube = this.add.image(0, 0, PILL_KEYS.tube).setScale(TUBE_ART).setDepth(200).setVisible(false);
    // No mouse, a ponta aberta é o cursor; no toque, o dedo segura a ponta de cima (a aberta fica fora do dedo).
    const hold = touch.mode === 'touch' && this.tube.width === PILL.tubeArt ? TUBE_END : TUBE_TIP;
    this.tube.setOrigin(hold.x, hold.y);

    this.btn = this.hudButton(uiText.minigames.pill.ready, () => this.act());
    this.controls.onAction((world) => {
      // Teclado (E, Espaço): pronto / oferecer. O clique fica para espalhar a pasta.
      if (!world && this.phase === 'playing') this.act();
    });
    this.input.setDefaultCursor('none');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.setDefaultCursor('default'));
    this.draw();
  }

  protected startGame(): void {
    // Sem cronômetro: o limite é a desconfiança.
    this.startTimer(undefined, () => {});
  }

  protected updateGame(delta: number): void {
    if (this.ended) return;
    const ptr = this.controls.pointer();
    const moved = ptr.x !== 0 || ptr.y !== 0;
    this.tube.setVisible(moved && this.s.phase === 'cover').setPosition(ptr.x, ptr.y);
    // A pasta sai da ponta aberta (no toque, ela fica longe do dedo).
    const tip = { x: ptr.x + (TUBE_TIP.x - this.tube.originX) * this.tube.displayWidth, y: ptr.y + (TUBE_TIP.y - this.tube.originY) * this.tube.displayHeight };
    if (this.s.phase === 'cover' && ptr.down) this.paste(tip.x, tip.y);
    const ev = stepPill(this.s, this.p, delta, this.rng);
    if (ev.turned) this.sfx(this.def.sounds?.turn);
    this.draw();
  }

  protected resultText(r: MiniGameResult): string {
    if (r.skipped) return '';
    const t = uiText.minigames.pill;
    return r.outcome === 'fail' ? t.failed : plural(t.result.replace('{offers}', String(this.s.offers)));
  }

  // ---------- Ações ----------

  /** E / botão: no passo 1, pronto (começa a oferecer); no passo 2, oferece a tigela. */
  private act(): void {
    if (this.ended) return;
    const t = uiText.minigames.pill;
    if (this.s.phase === 'cover') {
      startOffering(this.s, this.p, this.rng);
      this.sfx(this.def.sounds?.ready);
      if (this.btn) this.setHudLabel(this.btn, t.offer);
      this.tweens.add({ targets: this.bowl, x: PILL.x + 90, y: PILL.y + 10, scale: OFFER_SCALE, duration: 300 });
      this.showBowl(true);
      return;
    }
    const r = offer(this.s, this.p);
    if (!r) return;
    // A tigela vai até o gato e volta (se ele não comer).
    this.tweens.add({ targets: this.bowl, x: CAT.x - 100, duration: 180, yoyo: r === 'caught', ease: 'Quad.Out' });
    if (r === 'smelled') {
      // Recusou pelo cheiro: a tigela volta para ela cobrir mais.
      this.sfx(this.def.sounds?.caught);
      this.float(t.smelled, '#d9475d');
      if (this.btn) this.setHudLabel(this.btn, t.ready);
      this.tweens.killTweensOf(this.bowl);
      this.showBowl(false);
      this.tweens.add({ targets: this.bowl, x: PILL.x, y: PILL.y, scale: 1, delay: 360, duration: 300 });
      return;
    }
    if (r === 'caught') {
      this.sfx(this.def.sounds?.caught);
      this.float(t.caught, '#d9475d');
      this.cameras.main.shake(120, 0.004);
    } else if (r === 'fled') {
      this.sfx(this.def.sounds?.fled);
      this.float(t.fled, '#d9475d');
      this.end();
    } else {
      this.sfx(this.def.sounds?.ate);
      this.float(t.ate, '#68ad8a');
      this.end();
    }
  }

  /** A tigela perto (cobrir) ou longe (oferecer): cada uma na arte do seu tamanho, para os pixels saírem inteiros. */
  private showBowl(offering: boolean): void {
    const small = offering && this.textures.exists(PILL_ART.bowlSmall.key);
    this.bowlImg.setTexture(small ? PILL_ART.bowlSmall.key : PILL_KEYS.bowl);
    // A desenhada por código (sem o arquivo) é ajustada à mesma largura.
    this.bowlImg.setScale(small ? 1 / OFFER_SCALE : PILL_ART.bowl.frameWidth / this.bowlImg.width);
  }

  /** Pasta onde a ponta do tubo passa (a cada poucos pixels, para não empilhar): conta em cima do comprimido. */
  private paste(x: number, y: number): void {
    if (Math.hypot(x - this.lastPaste.x, y - this.lastPaste.y) < 3) return;
    this.lastPaste = { x, y };
    const u = (x - (PILL.x - PILL.w / 2)) / PILL.w;
    const v = (y - (PILL.y + PILL.dy - PILL.h / 2)) / PILL.h;
    const n = spread(this.s, this.p, u, v);
    if (u < -0.3 || u > 1.3 || v < -0.6 || v > 1.6) return;
    // O desenho da pasta acompanha o arraste (perto do comprimido), mesmo onde já estava coberto.
    this.pasteLayer.add(this.add.image(x - PILL.x, y - PILL.y - PILL.dy, PILL_KEYS.paste).setScale(ART).setFlip(Math.random() < 0.5, Math.random() < 0.5));
    if (n > 0 && this.pasteLayer.length % 6 === 0) this.sfx(this.def.sounds?.spread);
  }

  private end(): void {
    if (this.ended) return;
    this.ended = true;
    this.btn?.setAttribute('disabled', '');
    const out = pillOutcome(this.s) ?? 'fail';
    if (out === 'fail') {
      this.cat.setFrame(this.catRows.back * content.catSprites.columns);
      this.tweens.add({ targets: this.cat, x: 820, duration: 700, ease: 'Quad.In' }); // recusou e foi embora
    } else this.cat.play(`${catTexture(this.look)}-sit`);
    this.time.delayedCall(900, () => this.finish(out, Math.round(FULL_SUSPICION - this.s.suspicion)));
  }

  // ---------- Desenho ----------

  private draw(): void {
    const s = this.s;
    const t = uiText.minigames.pill;
    const cols = content.catSprites.columns;
    if (!this.ended) {
      if (s.phase === 'offer') {
        // Distraído: de costas (olhando outra coisa); atento: de frente, "!". No aviso, a orelha mexe ("?" tremendo).
        const warn = warning(s, this.p);
        this.cat.setFrame((s.mood === 'attentive' ? this.catRows.front : this.catRows.back) * cols);
        this.mark.setText(s.mood === 'attentive' ? '!' : warn ? '?' : '').setX(CAT.x + CAT.mark.dx + (warn ? Math.sin(s.elapsed / 40) * 2 : 0));
      } else this.mark.setText('');
    }
    // Desconfiança embaixo do gato (só no passo 2).
    this.bar.clear();
    if (s.phase !== 'cover') {
      const x = CAT.x - BAR_W / 2;
      const y = CAT.y + 28;
      const k = s.suspicion / FULL_SUSPICION;
      this.bar
        .fillStyle(0x3b2a32, 0.85)
        .fillRoundedRect(x - 2, y - 2, BAR_W + 4, 10, 4)
        .fillStyle(0xf1e7d3, 1)
        .fillRoundedRect(x, y, BAR_W, 6, 3)
        .fillStyle(k > 0.6 ? 0xd9475d : 0xe0a94e, 1);
      fillBarPart(this.bar, x, y, BAR_W * k, 6, 3);
    }
    const cov = Math.round(coverage(s) * 100);
    this.setHudInfo(s.phase === 'cover' ? t.hudCover.replace('{n}', String(cov)) : t.hudOffer.replace('{n}', String(Math.round(s.suspicion))).replace('{cover}', String(cov)));
  }

  private float(text: string, color: string): void {
    const label = this.add
      .text(CAT.x, CAT.textY, text, { fontFamily: FONT, fontSize: '16px', color, stroke: '#fff4e0', strokeThickness: 3, resolution: 4 })
      .setOrigin(0.5, 1)
      .setDepth(1e5);
    this.tweens.add({ targets: label, y: label.y - 16, alpha: 0, delay: 400, duration: 700, onComplete: () => label.destroy() });
  }

  private sfx(id: string | undefined): void {
    if (id) services().audio.sfx(id);
  }

  /**
   * Onde o comprimido aparece, célula a célula da grade (pill.ts: counts): conta a célula com pelo menos metade dos
   * pixels da arte opacos. A borda transparente e os cantos das pontas redondas ficam de fora.
   */
  private pillShape(): boolean[] | undefined {
    const [cols, rows] = this.p.grid;
    const src = this.textures.get(PILL_KEYS.pill).getSourceImage() as CanvasImageSource & { width: number; height: number };
    if (!src?.width || !src?.height) return undefined;
    const canvas = document.createElement('canvas');
    canvas.width = src.width;
    canvas.height = src.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return undefined;
    ctx.drawImage(src, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, src.width, src.height);
    const shape: boolean[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = Math.floor((c * width) / cols);
        const x1 = Math.max(x0 + 1, Math.floor(((c + 1) * width) / cols));
        const y0 = Math.floor((r * height) / rows);
        const y1 = Math.max(y0 + 1, Math.floor(((r + 1) * height) / rows));
        let opaque = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (data[(y * width + x) * 4 + 3]! > 128) opaque++;
        shape.push(opaque * 2 >= (x1 - x0) * (y1 - y0));
      }
    }
    return shape;
  }

  /** Placeholders desenhados por código (PILL_KEYS). */
  private ensureArt(): void {
    const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({}, false);
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    make(PILL_KEYS.bowl, 200, 120, (g) => {
      // Tigela vista de cima (elipse), com a comida (mancha marrom).
      g.fillStyle(0x86b0d8, 1).fillEllipse(100, 60, 196, 116);
      g.fillStyle(0xb8d6ee, 1).fillEllipse(100, 56, 170, 96);
      g.fillStyle(0x9a6440, 1).fillEllipse(100, 60, 150, 76);
      g.fillStyle(0xb8804e, 1);
      for (let i = 0; i < 26; i++) g.fillCircle(40 + ((i * 37) % 120), 34 + ((i * 23) % 52), 5);
    });
    make(PILL_KEYS.pill, 42, 18, (g) => {
      // Comprimido: cápsula metade vermelha, metade branca.
      g.fillStyle(0xd9475d, 1).fillRoundedRect(1, 1, 22, 16, 8);
      g.fillStyle(0xffffff, 1).fillRoundedRect(19, 1, 22, 16, 8);
      g.lineStyle(1, 0x3b2a32, 0.8).strokeRoundedRect(1, 1, 40, 16, 8);
    });
    make(PILL_KEYS.paste, 12, 10, (g) => {
      // Bolinha de pasta (patê) em pixel, sem contorno (as bolinhas se juntam numa camada só), com brilho e sombra.
      const rows = ['...mmmmmm...', '.mmhhmmmmmm.', 'mmhhmmmmmmmm', 'mhhmmmmmmmmd', 'mmmmmmmmmmdd', 'mmmmmmmmmddd', '.dmmmmmmddd.', '..dddddddd..', '............', '............'];
      const color: Record<string, number> = { o: 0x5a2e1c, m: 0xb07a52, h: 0xdcae86, d: 0x8e5a3a };
      rows.forEach((line, y) => [...line].forEach((ch, x) => color[ch] !== undefined && g.fillStyle(color[ch]!, 1).fillRect(x, y, 1, 1)));
    });
    make(PILL_KEYS.tube, 40, 40, (g) => {
      // Tubo de pasta inclinado (o bico na ponta de baixo, à esquerda).
      g.fillStyle(0xf6e8cc, 1).fillRoundedRect(10, 4, 26, 14, 4);
      g.fillStyle(0xd97890, 1).fillRect(14, 8, 18, 6);
      g.fillStyle(0x8a5a44, 1).fillTriangle(4, 34, 10, 14, 16, 18);
    });
  }
}
