// Concurso de fantasia: à esquerda os gatos do café (quem desfila), no meio o palco com o gato grande vestido, à direita
// as peças de cada lugar (cabeça, pescoço, costas). O tema do dia fica no alto. "Desfilar" (ou o tempo acabar) chama o
// júri: a nota da fantasia contra a dos concorrentes, e o pódio aparece no palco antes do resultado.
// A regra (nota, concorrentes, colocação) mora em src/core/costume.ts; aqui só se desenha.
import Phaser from 'phaser';
import { COSTUME_SLOTS, contestOutcome, drawTheme, piecesFor, runContest, scoreOutfit, type ContestEntry, type CostumeParams, type CostumePiece, type CostumeSlot, type CostumeTheme, type Outfit } from '../../core/costume';
import type { MiniGameResult } from '../../core/minigame';
import { paramsOf } from '../../core/minigame';
import { frameOf } from '../../core/tiles';
import { content, uiText } from '../content';
import { catCloseup, isKittenLook } from '../../core/cats';
import { catCloseupIn, catTexScale, catTexture } from '../entities/Cat';
import { services } from '../services';
import { addTileImage } from '../tileArt';
import { loadCatVariants } from './assets';
import { MiniGameScene } from './MiniGameScene';
import { FONT, monoSize } from '../fonts';

export const COSTUME_SCENE = 'MiniGame.costume';

/**
 * As peças vêm de npm run fantasias (public/assets/minigames/costumes/<id>.png): folhas de 128 px, no mesmo quadro do
 * gato de perto sentado, então basta desenhar por cima (e por trás) dele. Sem o arquivo, um quadrado da cor da peça.
 */
const FRAME = { front: 0, back: 1, kittenFront: 2, kittenBack: 3, icon: 4 };
const PIECE_PX = 128;
const pieceKey = (p: CostumePiece) => `costume_${p.id.replace('costume.', '')}`;
const pieceFile = (p: CostumePiece) => `assets/minigames/costumes/${p.id.replace('costume.', '')}.png`;

/** Escala do gato no palco (e das peças vestidas nele): o quadro de 32 vira 256 px. */
const ZOOM = 8;
const CAT = { x: 236, y: 284 };
const CATS = { x: 8, y: 64, w: 112, row: 34 };
/** O primeiro botão de cada lugar é o vazio (sem peça). perRow: botões por linha; text: altura do nome da peça escolhida; title: altura do nome do lugar. */
const SLOTS = { x: 362, y: 66, btn: 31, gap: 3, perRow: 8, title: 12, text: 18 };
const REVIEW_MS = 2400;

const C = { edge: 0x7f4b33, card: 0xfff7e6, pick: 0xe0a94e, on: 0xe4f2e8 };
const textStyle = (size: number, color = '#3b2a32', _bold = false): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: FONT,
  fontSize: `${monoSize(size)}px`,
  fontStyle: 'normal', // a Monogram não tem negrito (o de mentira borra): o destaque fica no tamanho e na cor
  color,
  resolution: 4,
});

interface ContestCat {
  id: string;
  name: string;
  variant: string;
}

export class CostumeScene extends MiniGameScene {
  protected usesPointer = true;
  private p!: CostumeParams;
  private theme!: CostumeTheme;
  private cats: ContestCat[] = [];
  private pieces: CostumePiece[] = [];
  private catId: string | null = null;
  private outfit: Outfit = {};
  private view!: Phaser.GameObjects.Container;
  private ranking: ContestEntry[] = [];
  private ended = false;
  /** Maior lado do ícone de cada peça (px da arte). */
  private iconSize = new Map<string, number>();

  constructor() {
    super('costume', COSTUME_SCENE);
  }

  preload(): void {
    loadCatVariants(this, this.catList().flatMap((c) => [c.variant, catCloseup(content.catSprites, c.variant)]));
    for (const p of content.costume.pieces) if (!this.textures.exists(pieceKey(p))) this.load.spritesheet(pieceKey(p), pieceFile(p), { frameWidth: PIECE_PX, frameHeight: PIECE_PX });
  }

  /** Os gatos do café (params.contestCats); aberto pelo debug, alguns do abrigo da vila. */
  private catList(): ContestCat[] {
    return this.launch.params.contestCats ?? content.adoption.cats.slice(0, 4).map((c) => ({ id: c.id, name: c.name, variant: c.variant }));
  }

  protected buildGame(): void {
    this.p = paramsOf<CostumeParams>(content.minigames, 'costume', this.launch.params.difficulty);
    const data = content.costume;
    this.theme = drawTheme(data, this.rng);
    this.cats = this.catList();
    const allowed = this.launch.params.costumePieces;
    this.pieces = data.pieces.filter((p) => !allowed || allowed.includes(p.id));
    this.catId = null;
    this.outfit = {};
    if (this.cats.length === 1) this.pickCat(this.cats[0]!);
    this.ranking = [];
    this.ended = false;
    this.ensureArt();
    this.cameras.main.setBackgroundColor('#e9d3b4');

    const t = uiText.minigames.costume;
    this.add.text(CATS.x, CATS.y - 14, t.pickCat, textStyle(8, '#5c3428', true));
    this.add.text(SLOTS.x, SLOTS.y - 26, t.slots, textStyle(8, '#5c3428', true));
    this.buildStage();
    this.view = this.add.container(0, 0);
    this.input.on('pointerdown', this.onPointer, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off('pointerdown', this.onPointer, this));
    this.hudButton(t.parade, () => this.parade());
    this.redraw();
  }

  protected startGame(): void {
    // Sem tempo na dificuldade: espera o "Desfilar". Com tempo: acabou, desfila com o que tem.
    this.startTimer(this.p.seconds || undefined, () => this.parade(true));
  }

  protected updateGame(): void {}

  protected resultText(r: MiniGameResult): string {
    if (r.skipped || !r.contest) return '';
    const t = uiText.minigames.costume;
    const place = r.contest.rank <= 3 ? t.place[String(r.contest.rank) as '1' | '2' | '3'] : t.place.out;
    const me = this.ranking.find((e) => e.player)!;
    const best = this.ranking[0]!;
    const text = t.result.replace('{theme}', this.theme.name).replace('{place}', place).replace('{cat}', me.cat).replace('{score}', String(me.score));
    return best.player ? text : text + t.winner.replace('{cat}', best.cat).replace('{owner}', best.owner).replace('{score}', String(best.score));
  }

  // ---------- Entrada ----------

  private onPointer(): void {
    if (this.phase !== 'playing' || this.ended) return;
    const { x, y } = this.controls.pointer();
    // Gatos (à esquerda).
    if (x >= CATS.x && x <= CATS.x + CATS.w && y >= CATS.y) {
      const cat = this.cats[Math.floor((y - CATS.y) / CATS.row)];
      if (cat) {
        this.pickCat(cat);
        this.sfx(this.def.sounds?.drop);
        this.redraw();
      }
      return;
    }
    // Peças (à direita): clicar na escolhida tira.
    const hit = this.optionAt(x, y);
    if (hit) {
      this.outfit[hit.slot] = this.outfit[hit.slot] === hit.piece?.id ? undefined : hit.piece?.id;
      this.sfx(this.def.sounds?.drop);
      this.redraw();
    }
  }

  /** O alto dos botões de cada lugar: a cabeça, com mais peças, ocupa duas linhas. */
  private slotTop(slot: CostumeSlot): number {
    let y = SLOTS.y;
    for (const s of COSTUME_SLOTS) {
      if (s === slot) return y;
      y += this.slotHeight(s) + SLOTS.text + SLOTS.title;
    }
    return y;
  }

  private slotHeight(slot: CostumeSlot): number {
    return Math.max(1, Math.ceil(this.slotOptions(slot).length / SLOTS.perRow)) * (SLOTS.btn + SLOTS.gap) - SLOTS.gap;
  }

  private buttonAt(slot: CostumeSlot, k: number): { x: number; y: number } {
    const step = SLOTS.btn + SLOTS.gap;
    return { x: SLOTS.x + (k % SLOTS.perRow) * step, y: this.slotTop(slot) + Math.floor(k / SLOTS.perRow) * step };
  }

  private optionAt(x: number, y: number): { slot: CostumeSlot; piece: CostumePiece | null } | null {
    for (const slot of COSTUME_SLOTS) for (const [k, piece] of this.slotOptions(slot).entries()) {
      const b = this.buttonAt(slot, k);
      if (x >= b.x && x <= b.x + SLOTS.btn && y >= b.y && y <= b.y + SLOTS.btn) return { slot, piece };
    }
    return null;
  }

  /** Escolhe quem desfila; a peça que não serve nele (filhote) sai. */
  private pickCat(cat: ContestCat): void {
    this.catId = cat.id;
    for (const s of COSTUME_SLOTS) if (!this.slotPieces(s).some((p) => p.id === this.outfit[s])) this.outfit[s] = undefined;
  }

  /** As opções de um lugar: vazio (null) e as peças. */
  private slotOptions(slot: CostumeSlot): (CostumePiece | null)[] {
    return [null, ...this.slotPieces(slot)];
  }

  private slotPieces(slot: CostumeSlot): CostumePiece[] {
    const cat = this.cats.find((c) => c.id === this.catId);
    return piecesFor(this.pieces, !!cat && isKittenLook(content.catSprites, cat.variant)).filter((p) => p.slot === slot);
  }

  // ---------- Desfile ----------

  private parade(timeUp = false): void {
    if (this.phase !== 'playing' || this.ended) return;
    const t = uiText.minigames.costume;
    // Sem gato escolhido: com o tempo acabando, vai o primeiro; antes disso, avisa.
    if (!this.catId) {
      if (!timeUp || this.cats.length === 0) return this.float(t.noCat);
      this.pickCat(this.cats[0]!);
    }
    this.ended = true;
    const cat = this.cats.find((c) => c.id === this.catId)!;
    const { score } = scoreOutfit(content.costume, this.theme, this.outfit);
    this.ranking = runContest(content.costume, this.p, this.rng, { cat: cat.name, owner: '', score });
    const rank = this.ranking.findIndex((e) => e.player) + 1;
    const outcome = contestOutcome(rank);
    this.sfx(outcome === 'fail' ? this.def.sounds?.bad : this.def.sounds?.good);
    this.showPodium();
    const prize = rank <= 3 ? content.costume.prizes[String(rank) as '1' | '2' | '3'] : 0;
    this.time.delayedCall(REVIEW_MS, () => this.finish(outcome, score, false, { bonusCoins: prize, contest: { catId: cat.id, theme: this.theme.id, rank } }));
  }

  /** O ranking no palco (antes do resultado): a protagonista destacada. */
  private showPodium(): void {
    const t = uiText.minigames.costume;
    const g = this.add.graphics().setDepth(80);
    g.fillStyle(C.card, 0.96).fillRoundedRect(128, 84, 220, 26 + this.ranking.length * 18, 6).lineStyle(1, C.edge, 1).strokeRoundedRect(128, 84, 220, 26 + this.ranking.length * 18, 6);
    this.add.text(238, 90, t.theme.replace('{theme}', this.theme.name), textStyle(8, '#5c3428', true)).setOrigin(0.5, 0).setDepth(81);
    this.ranking.forEach((e, i) => {
      const label = `${i < 3 ? t.rank.replace('{n}', String(i + 1)) : '·'}  ${e.player ? t.you.replace('{cat}', e.cat) : e.cat}  ${e.score}`;
      this.add.text(138, 108 + i * 18, label, textStyle(8, e.player ? '#3f7a4a' : '#5a4048', e.player)).setDepth(81);
    });
  }

  // ---------- Desenho ----------

  /** O palco: gramado do quintal e bandeirinhas (a arte do jogo), fixo. */
  private buildStage(): void {
    const left = 132;
    const top = 70;
    const cols = 7;
    const rows = 7;
    const grass = content.catalog.tiles.yard_grama_a;
    if (grass) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) addTileImage(this, left + c * 32, top + r * 32, grass.sheet, frameOf(content.catalog, grass, 0, 0));
    const bunting = content.catalog.tiles.ph_fair_bunting;
    if (bunting) for (let c = 0; c < cols; c++) addTileImage(this, left + c * 32, top - 6, bunting.sheet, frameOf(content.catalog, bunting, 0, 0));
    const g = this.add.graphics();
    g.lineStyle(2, C.edge, 1).strokeRect(left - 1, top - 1, cols * 32 + 2, rows * 32 + 2);
    g.fillStyle(0xf5d6dc, 1).fillEllipse(CAT.x, CAT.y - 8, 150, 34); // tapetinho do desfile
    g.lineStyle(1, 0xc98a98, 1).strokeEllipse(CAT.x, CAT.y - 8, 150, 34);
  }

  private redraw(): void {
    this.view.removeAll(true);
    const data = content.costume;
    const t = uiText.minigames.costume;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => (this.view.add(o), o);

    // Tema (no alto do palco).
    add(this.add.text(CAT.x, 50, t.theme.replace('{theme}', this.theme.name), { ...textStyle(10, '#5c3428', true), stroke: '#fff4e0', strokeThickness: 3 }).setOrigin(0.5, 0.5));

    // Gatos.
    this.cats.forEach((c, i) => {
      const y = CATS.y + i * CATS.row;
      const on = this.catId === c.id;
      const g = add(this.add.graphics());
      g.fillStyle(on ? C.on : C.card, 1).fillRoundedRect(CATS.x, y, CATS.w, CATS.row - 4, 5);
      g.lineStyle(on ? 2 : 1, on ? C.pick : C.edge, 1).strokeRoundedRect(CATS.x, y, CATS.w, CATS.row - 4, 5);
      add(this.add.sprite(CATS.x + 15, y + 16, this.catTex(c.variant), 0).setScale(0.75 * catTexScale(this.catTex(c.variant))));
      add(this.add.text(CATS.x + 30, y + 9, c.name, textStyle(8, '#5c3428', true)));
    });

    // O gato no palco, com as peças: costas atrás dele; cabeça e pescoço na frente.
    const cat = this.cats.find((c) => c.id === this.catId);
    if (cat) {
      const kitten = isKittenLook(content.catSprites, cat.variant);
      const wear = (slot: CostumeSlot, layer: 'front' | 'back') => {
        const piece = data.pieces.find((p) => p.id === this.outfit[slot]);
        if (!piece) return;
        const frame = layer === 'front' ? (kitten ? FRAME.kittenFront : FRAME.front) : kitten ? FRAME.kittenBack : FRAME.back;
        add(this.add.image(CAT.x, CAT.y, pieceKey(piece), frame).setOrigin(0.5, 28 / 32).setScale((ZOOM * 32) / PIECE_PX));
      };
      wear('back', 'back');
      const tex = this.catTex(catCloseupIn(this, cat.variant));
      add(this.add.sprite(CAT.x, CAT.y, tex, 0).setOrigin(0.5, 28 / 32).setScale(ZOOM * catTexScale(tex)));
      for (const s of ['back', 'neck', 'head'] as const) wear(s, 'front');
    }

    // Peças por lugar.
    COSTUME_SLOTS.forEach((slot) => {
      const top = this.slotTop(slot);
      add(this.add.text(SLOTS.x, top - 12, data.slots[slot].name, textStyle(8, '#5c3428', true)));
      this.slotOptions(slot).forEach((p, k) => {
        const { x, y } = this.buttonAt(slot, k);
        const on = this.outfit[slot] === p?.id;
        const g = add(this.add.graphics());
        g.fillStyle(on ? C.on : C.card, 1).fillRoundedRect(x, y, SLOTS.btn, SLOTS.btn, 5);
        g.lineStyle(on ? 2 : 1, on ? C.pick : C.edge, 1).strokeRoundedRect(x, y, SLOTS.btn, SLOTS.btn, 5);
        if (!p) {
          // Vazio: o círculo cortado.
          const [cx, cy, rad] = [x + SLOTS.btn / 2, y + SLOTS.btn / 2, 8];
          const d = rad * Math.SQRT1_2;
          g.lineStyle(2, 0xb09a8c, 1).strokeCircle(cx, cy, rad).lineBetween(cx - d, cy + d, cx + d, cy - d);
          return;
        }
        add(this.add.image(x + SLOTS.btn / 2, y + SLOTS.btn / 2, pieceKey(p), FRAME.icon)).setScale(this.iconScale(p));
      });
      // A escolhida: nome, cor e estilo.
      const chosen = data.pieces.find((p) => p.id === this.outfit[slot]);
      const info = chosen
        ? `${chosen.name} · ${t.colors.replace('{color}', data.colors[chosen.color]?.name ?? chosen.color).replace('{style}', t.styles[chosen.style as keyof typeof t.styles] ?? chosen.style)}`
        : t.none;
      add(this.add.text(SLOTS.x, top + this.slotHeight(slot) + 2, info, { ...textStyle(7, chosen ? '#3b2a32' : '#8a7a80'), wordWrap: { width: 266 } }));
    });
    const n = COSTUME_SLOTS.filter((s) => this.outfit[s]).length;
    this.setHudInfo(t.hud.replace('{theme}', this.theme.name).replace('{n}', String(n)));
  }

  // ---------- Ajudantes ----------

  private catTex(variant: string): string {
    return this.textures.exists(catTexture(variant)) ? catTexture(variant) : catTexture(this.launch.catVariant);
  }

  private float(text: string): void {
    const label = this.add.text(CAT.x, 330, text, { ...textStyle(9, '#d9475d', true), stroke: '#fff4e0', strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(100);
    this.tweens.add({ targets: label, y: label.y - 12, alpha: 0, delay: 700, duration: 500, onComplete: () => label.destroy() });
  }

  private sfx(id: string | undefined): void {
    if (id) services().audio.sfx(id);
  }

  /** O ícone em tamanho nítido (1 px da arte = 1 ou 2 px da tela); só o que não cabe no botão encolhe. */
  private iconScale(p: CostumePiece): number {
    const size = this.iconSize.get(p.id) ?? PIECE_PX;
    const room = SLOTS.btn - 2;
    return size <= room ? 1 : Math.min(0.5, room / size);
  }

  /** Mede o desenho de cada ícone; sem o arquivo, faz um quadrado da cor da peça (assets fora do Git). */
  private ensureArt(): void {
    for (const p of content.costume.pieces) {
      const key = pieceKey(p);
      if (!this.textures.exists(key)) {
        const canvas = this.textures.createCanvas(key, PIECE_PX * 5, PIECE_PX)!;
        canvas.context.fillStyle = content.costume.colors[p.color]?.hex ?? '#ffffff';
        for (let f = 0; f < 5; f++) {
          canvas.add(f, 0, f * PIECE_PX, 0, PIECE_PX, PIECE_PX);
          if (f % 2 === 0) canvas.context.fillRect(f * PIECE_PX + 52, p.slot === 'head' ? 12 : 60, 24, 16);
        }
        canvas.refresh();
      }
      if (this.iconSize.has(p.id)) continue;
      let far = 0;
      for (let y = 0; y < PIECE_PX; y += 1) for (let x = 0; x < PIECE_PX; x += 1) {
        if ((this.textures.getPixelAlpha(x, y, key, FRAME.icon) ?? 0) > 0) far = Math.max(far, Math.abs(x - 63.5), Math.abs(y - 63.5));
      }
      this.iconSize.set(p.id, far * 2 + 1);
    }
  }
}
