// Match de adoção: cartões de gatos do abrigo à esquerda, famílias com um lugar vazio à direita. Arraste cada
// gato até o lugar de uma família (soltar num lugar ocupado troca; soltar de volta na coluna tira) e confirme.
// Ao confirmar, cada família mostra se ficou boa, ok ou ruim, e o resultado mostra um cartão por par (retrato do gato,
// família, selo do veredito e o porquê) e o resumo em selos coloridos.
// Regras e conteúdo: data/adoption.json + src/core/adoption.ts. Arrastar: dragDrop.ts (framework da fase 2).
import Phaser from 'phaser';
import { adoptionOutcome, judge, setupMatch, splitRounds, type AdoptCat, type AdoptionParams, type FamilyProfile, type Judgement } from '../../core/adoption';
import type { MiniGameResult } from '../../core/minigame';
import { paramsOf } from '../../core/minigame';
import { content, uiText } from '../content';
import { catTexScale, catTexture } from '../entities/Cat';
import { services } from '../services';
import { loadCatVariants } from './assets';
import { DragDrop, type ZoneState } from './dragDrop';
import { MiniGameScene } from './MiniGameScene';
import { FONT, monoSize } from '../fonts';

export const ADOPTION_SCENE = 'MiniGame.adoption';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// Layout em px lógicos (tela de 640 x 360). Os cartões de gato cabem no lugar da família.
const CARD_W = 132;
const CAT_X = 90;
const FAMILY_X = 330;
const FAMILY_W = 290;
const TOP = 68;
/** Linha cheia (até 5 famílias); com famílias a mais (a feira montada), as linhas e os cartões encolhem para caber. */
const ROW = 56;
const BOTTOM = 344;
/** Espera depois de confirmar, para ler os vereditos no tabuleiro antes do resultado. */
const REVIEW_MS = 1800;

const C = { card: 0xfff7e6, edge: 0x7f4b33, slot: 0xf6e2c4, valid: 0x68ad8a, invalid: 0xd9475d, good: 0x68ad8a, ok: 0xe0a94e, bad: 0xd9475d };
const textStyle = (size: number, color = '#3b2a32', _bold = false): Phaser.Types.GameObjects.Text.TextStyle => ({
  fontFamily: FONT,
  fontSize: `${monoSize(size)}px`,
  fontStyle: 'normal', // a Monogram não tem negrito (o de mentira borra): o destaque fica no tamanho e na cor
  color,
  resolution: 4,
});

interface SlotView {
  family: FamilyProfile;
  x: number;
  y: number;
  frame: Phaser.GameObjects.Graphics;
  badge: Phaser.GameObjects.Text;
  catId: string | null;
}

export class AdoptionScene extends MiniGameScene {
  protected usesPointer = true;
  private p!: AdoptionParams;
  private cats: AdoptCat[] = [];
  private slots: SlotView[] = [];
  private cards = new Map<string, Phaser.GameObjects.Container>();
  private homes = new Map<string, { x: number; y: number }>();
  private drag!: DragDrop;
  private judgements: Judgement[] = [];
  private confirmed = false;
  private row = ROW;
  private cardH = ROW - 6;
  private fair = false;
  private rounds: AdoptCat[][] = [];
  private round = 0;
  private allJudgements: Judgement[] = [];
  private allCats: AdoptCat[] = [];
  private allFamilies: FamilyProfile[] = [];
  private roundObjects: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('adoption', ADOPTION_SCENE);
  }

  preload(): void {
    loadCatVariants(this, [...content.adoption.cats, ...(this.launch.params.adoptCats ?? [])].map((c) => c.variant));
  }

  protected buildGame(): void {
    this.p = paramsOf<AdoptionParams>(content.minigames, 'adoption', this.launch.params.difficulty);
    // Na feira, só os gatos castrados do café (params.adoptCats); a lista fixa (adoption.json: cats) é só do debug.
    // Na feira (params.adoptCats), só os gatos do café entram: quem der match sai do café com a família.
    // Muitos gatos na feira (até 8): rodadas de até `pairs` gatos cada, para a mesa caber na tela.
    const adopt = this.launch.params.adoptCats ?? [];
    this.fair = adopt.length > 0;
    this.rounds = this.fair ? splitRounds(adopt, this.p.pairs) : [[]];
    this.round = 0;
    this.allJudgements = [];
    this.allCats = [];
    this.allFamilies = [];
    this.roundObjects = [];
    this.cameras.main.setBackgroundColor('#e9d3b4');

    this.drag = new DragDrop(this, {
      onDrop: (catId, zoneId) => this.drop(catId, zoneId),
      onZoneState: (zoneId, state) => this.paintSlot(this.slots.find((s) => s.family.id === zoneId), state),
      onItemState: (catId, state) => this.cards.get(catId)?.setScale(state === 'idle' ? 1 : 1.04),
    });
    this.input.keyboard!.on('keydown-ENTER', this.confirm, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown-ENTER', this.confirm, this));
    this.hudButton(uiText.minigames.adoption.confirm, () => this.confirm());
    this.buildRound();
  }

  /** Monta a mesa da rodada atual (apaga a anterior). Famílias que já levaram um gato não voltam na feira. */
  private buildRound(): void {
    for (const o of this.roundObjects) o.destroy();
    this.roundObjects = [];
    this.drag.clear();
    const batch = this.rounds[this.round] ?? [];
    const taken = new Set(this.allJudgements.map((j) => j.familyId));
    const free = content.adoption.families.filter((f) => !taken.has(f.id));
    const data = free.length >= batch.length ? { ...content.adoption, families: free } : content.adoption;
    const match = setupMatch(this.rng, data, this.fair ? batch.length : this.p.pairs, batch, this.launch.params.extraFamilies ?? 0, this.fair);
    const rows = Math.max(match.families.length, match.cats.length);
    this.row = Math.min(ROW, Math.floor((BOTTOM - TOP) / rows));
    this.cardH = this.row - 6;
    this.cats = match.cats;
    this.allCats.push(...match.cats);
    this.allFamilies.push(...match.families);
    this.slots = [];
    this.cards.clear();
    this.homes.clear();
    this.judgements = [];
    this.confirmed = false;
    // A coluna dos gatos também é uma área: soltar ali tira o gato da família.
    this.drag.addZone({ id: 'column', rect: new Phaser.Geom.Rectangle(CAT_X - CARD_W / 2 - 10, TOP - this.cardH / 2 - 10, CARD_W + 20, this.row * this.cats.length + 10) });

    match.families.forEach((f, i) => this.buildFamily(f, i));
    this.cats.forEach((c, i) => this.buildCat(c, i));
    this.updateInfo();
  }

  /** Guarda o objeto da rodada (some quando a próxima rodada monta a mesa). */
  private own<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.roundObjects.push(o);
    return o;
  }

  protected startGame(): void {
    this.startTimer(undefined, () => {}); // sem tempo: é para ler com calma
  }

  protected updateGame(): void {}

  /**
   * Um cartão por par: o retrato do gato, "gato → família", o selo do veredito (verde, amarelo, vermelho) e, embaixo,
   * o traço que pesou e o porquê. Embaixo de tudo, o resumo em selos (zerado fica apagado).
   */
  protected resultHtml(r: MiniGameResult): string | null {
    if (r.skipped) return null;
    const t = uiText.minigames.adoption;
    const rows = this.allJudgements.map((j) => {
      const cat = this.allCats.find((c) => c.id === j.catId)!;
      const family = this.allFamilies.find((f) => f.id === j.familyId)!;
      const reason = j.trait ? `<span class="ad-trait">${esc(this.traitName(j.trait))}</span> ${esc(j.note ?? '')}` : esc(t.noReason);
      return `<li class="ad-row ad-${j.verdict}">${this.catPortrait(cat)}<span class="ad-pair"><b>${esc(cat.name)}</b><span class="ad-arrow">→</span><b>${esc(family.name)}</b><small>${reason}</small></span><span class="ad-verdict">${esc(t.verdict[j.verdict])}</span></li>`;
    });
    const count = (v: 'good' | 'ok' | 'bad') => this.allJudgements.filter((j) => j.verdict === v).length;
    const chip = (v: 'good' | 'ok' | 'bad') => `<span class="ad-chip ad-${v}${count(v) === 0 ? ' ad-zero' : ''}"><b>${count(v)}</b> ${esc(t.count[v])}</span>`;
    return `<ul class="ad-results">${rows.join('')}</ul><div class="ad-summary">${chip('good')}${chip('ok')}${chip('bad')}</div>`;
  }

  /** O gato sentado do cartão, como imagem (o mesmo quadro do tabuleiro). */
  private catPortrait(cat: AdoptCat): string {
    const tex = this.textures.exists(catTexture(cat.variant)) ? catTexture(cat.variant) : catTexture(this.launch.catVariant);
    const src = this.textures.exists(tex) ? this.textures.getBase64(tex, 0) : '';
    return src ? `<img class="ad-cat" src="${src}" alt="" />` : '<span class="ad-cat"></span>';
  }

  // ---------- Montagem ----------

  private buildFamily(f: FamilyProfile, i: number): void {
    const y = TOP + i * this.row;
    const left = FAMILY_X;
    const slotX = left + CARD_W / 2 + 4;
    const bg = this.own(this.add.graphics());
    bg.fillStyle(C.card, 1).fillRoundedRect(left, y - this.cardH / 2 - 2, FAMILY_W, this.cardH + 4, 6).lineStyle(1, C.edge, 1).strokeRoundedRect(left, y - this.cardH / 2 - 2, FAMILY_W, this.cardH + 4, 6);
    const textX = left + CARD_W + 12;
    this.own(this.add.text(textX, y - 20, f.name, textStyle(8.5, '#5c3428', true)));
    this.own(this.add.text(textX, y - 8, f.description, { ...textStyle(7, '#5a4048'), wordWrap: { width: FAMILY_W - CARD_W - 18 } }));
    const frame = this.own(this.add.graphics());
    this.own(this.add.text(slotX, y, uiText.minigames.adoption.slot, textStyle(6.5, '#a99fa6')).setOrigin(0.5));
    const badge = this.own(this.add.text(left + FAMILY_W - 6, y - this.cardH / 2 + 1, '', textStyle(7, '#ffffff', true)).setOrigin(1, 0).setDepth(10).setVisible(false));
    const slot: SlotView = { family: f, x: slotX, y, frame, badge, catId: null };
    this.slots.push(slot);
    this.paintSlot(slot, 'idle');
    this.drag.addZone({ id: f.id, rect: new Phaser.Geom.Rectangle(slotX - CARD_W / 2, y - this.cardH / 2, CARD_W, this.cardH) });
  }

  private buildCat(cat: AdoptCat, i: number): void {
    const x = CAT_X;
    const y = TOP + i * this.row;
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 1).fillRoundedRect(-CARD_W / 2, -this.cardH / 2, CARD_W, this.cardH, 5).lineStyle(1, C.edge, 1).strokeRoundedRect(-CARD_W / 2, -this.cardH / 2, CARD_W, this.cardH, 5);
    // O gato sentado (Cosy Cats); variante sem folha carregada usa a do gato da missão.
    const tex = this.textures.exists(catTexture(cat.variant)) ? catTexture(cat.variant) : catTexture(this.launch.catVariant);
    const sprite = this.add.sprite(-CARD_W / 2 + 18, 4, tex, 0).setScale(catTexScale(tex));
    const name = this.add.text(-CARD_W / 2 + 36, -this.cardH / 2 + 4, cat.name, textStyle(8.5, '#5c3428', true));
    const traits = Object.entries(cat.traits).map(([g, v]) => content.adoption.traits[g]?.[v] ?? v);
    // Cartão baixo (famílias a mais): os traços em linha, quebrando onde precisar, para caber.
    const compact = this.cardH < 46;
    const chips = this.add.text(-CARD_W / 2 + 36, -this.cardH / 2 + 17, traits.join(compact ? ' · ' : '\n'), {
      ...textStyle(6.5, '#5a4048'),
      lineSpacing: -1,
      ...(compact ? { wordWrap: { width: CARD_W - 40 } } : {}),
    });
    const card = this.own(this.add.container(x, y, [bg, sprite, name, chips]).setSize(CARD_W, this.cardH).setDepth(5));
    card.setInteractive({ useHandCursor: true });
    this.cards.set(cat.id, card);
    this.homes.set(cat.id, { x, y });
    this.drag.addItem(cat.id, card);
  }

  // ---------- Arrastar ----------

  private drop(catId: string, zoneId: string): void {
    const card = this.cards.get(catId)!;
    const from = this.slots.find((s) => s.catId === catId);
    if (zoneId === 'column') {
      if (from) from.catId = null;
      this.moveCard(catId, this.homes.get(catId)!);
    } else {
      const to = this.slots.find((s) => s.family.id === zoneId)!;
      // Lugar ocupado: o gato que estava ali troca de lugar com este (ou volta para a coluna).
      if (to.catId && to.catId !== catId) {
        const other = to.catId;
        if (from) {
          from.catId = other;
          this.moveCard(other, { x: from.x, y: from.y });
        } else this.moveCard(other, this.homes.get(other)!);
      } else if (from && from !== to) from.catId = null;
      to.catId = catId;
      this.moveCard(catId, { x: to.x, y: to.y });
      this.sfx(this.def.sounds?.drop);
    }
    card.setScale(1);
    this.updateInfo();
  }

  private moveCard(catId: string, at: { x: number; y: number }): void {
    this.drag.setHome(catId, at.x, at.y);
    this.drag.sendHome(catId);
  }

  private paintSlot(slot: SlotView | undefined, state: ZoneState): void {
    if (!slot) return;
    const x = slot.x - CARD_W / 2;
    const y = slot.y - this.cardH / 2;
    const edge = state === 'valid' ? C.valid : state === 'invalid' ? C.invalid : 0xc9b08e;
    slot.frame.clear().fillStyle(C.slot, 1).fillRoundedRect(x, y, CARD_W, this.cardH, 5).lineStyle(state === 'idle' ? 1 : 2, edge, 1).strokeRoundedRect(x, y, CARD_W, this.cardH, 5);
  }

  private updateInfo(): void {
    const t = uiText.minigames.adoption;
    const placed = this.slots.filter((s) => s.catId).length;
    const round = this.rounds.length > 1 ? ` · ${t.round.replace('{n}', String(this.round + 1)).replace('{total}', String(this.rounds.length))}` : '';
    this.setHudInfo(t.hud.replace('{placed}', String(placed)).replace('{total}', String(this.cats.length)) + round);
  }

  // ---------- Confirmar ----------

  private confirm(): void {
    if (this.phase !== 'playing' || this.confirmed) return;
    // Com famílias a mais, sobra lugar vazio: basta cada gato ter uma família.
    if (this.slots.filter((s) => s.catId).length < this.cats.length) return this.float(uiText.minigames.adoption.hud.replace('{placed}', String(this.slots.filter((s) => s.catId).length)).replace('{total}', String(this.cats.length)));
    this.confirmed = true;
    this.drag.setEnabled(false);
    const t = uiText.minigames.adoption;
    this.judgements = this.slots.filter((s) => s.catId).map((s) => judge(content.adoption, this.cats.find((c) => c.id === s.catId)!, s.family));
    for (const j of this.judgements) {
      const slot = this.slots.find((s) => s.family.id === j.familyId)!;
      const color = C[j.verdict];
      slot.badge.setText(` ${t.verdict[j.verdict]} `).setBackgroundColor(`#${color.toString(16).padStart(6, '0')}`).setVisible(true);
      this.cards.get(j.catId)!.setAlpha(1);
    }
    this.sfx(adoptionOutcome(this.judgements, this.p) === 'fail' ? this.def.sounds?.bad : this.def.sounds?.good);
    this.time.delayedCall(REVIEW_MS, () => {
      this.allJudgements.push(...this.judgements);
      // Tem mais rodada: a próxima mesa; senão, o resultado com todas.
      if (this.round < this.rounds.length - 1) {
        this.round++;
        this.buildRound();
        return;
      }
      const all = this.allJudgements;
      const good = all.filter((j) => j.verdict === 'good').length;
      this.finish(adoptionOutcome(all, this.p), good, false, { adoptions: all.map((j) => ({ catId: j.catId, verdict: j.verdict })) });
    });
  }

  private traitName(key: string): string {
    const [group, value] = key.split('.') as [string, string];
    return content.adoption.traits[group]?.[value] ?? value;
  }

  private float(text: string): void {
    const label = this.add.text(320, 340, text, { ...textStyle(9, '#d9475d', true), stroke: '#fff4e0', strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(100);
    this.tweens.add({ targets: label, y: label.y - 12, alpha: 0, delay: 600, duration: 500, onComplete: () => label.destroy() });
  }

  private sfx(id: string | undefined): void {
    if (id) services().audio.sfx(id);
  }
}
