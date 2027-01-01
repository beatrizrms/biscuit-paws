// Mochila (tecla I): painel no centro com a barra (1 a 8) em cima e a grade da mochila embaixo, só ícones e quantidade.
// Selecionar um item mostra o nome, para que serve e as ações numa linha de detalhes. Para pôr na barra: arrastar
// até um espaço, clicar no espaço com o item selecionado ou apertar 1 a 8. Arrastar da barra para a grade tira da barra.
// No armário da cozinha e na caixa pet, o storage aparece embaixo; os itens passam entre barra, mochila, despensa e
// caixa pelos ícones do item selecionado (o ícone é o destino) ou arrastando.
import { padNav } from '../padNav';
import { touch } from '../touch';
import { actionIconSvg, type ActionIcon } from './actionIcons';
import type { HandItem } from '../../core/carry';
import type { ItemDef } from '../../core/content';
import { HAND, fitsHotbar } from '../../core/hotbar';
import type { GameSession } from '../../core/session';
import { premiumIn, VESSELS } from '../../core/recipes';
import { content, uiText } from '../content';
import { itemIconHtml } from './Hotbar';
import { iconHtml, listNames } from './ShopPanel';
import { tileThumbHtml } from '../icons';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Espaços da grade da mochila (cresce de 8 em 8 se ela tiver mais coisas). */
const BAG_SLOTS = 16;
/** Espaços da despensa: uma linha de 8; com mais ingredientes, ganha linhas (três linhas vazias faziam a mochila rolar: decisão 298). */
const PANTRY_SLOTS = 8;

/** Nome de um objeto da mão (bebida, louça suja, item). */
export function handItemName(h: HandItem, catName: (id: string) => string = (id) => content.cats[id]?.name ?? ''): string {
  if (h.kind === 'drink') return (content.recipes[h.recipe]?.name ?? '') + (h.quality === 'premium' ? ` ${uiText.service.premium}` : '');
  if (h.kind === 'dirty') return content.service.vessels[h.vessel].dirtyName;
  if (h.kind === 'wip') {
    const eq = content.recipes[h.recipe]?.steps[h.step]?.equipment;
    return uiText.backpack.wip.replace('{name}', content.recipes[h.recipe]?.name ?? '').replace('{equipment}', (eq && content.service.equipment[eq]?.name) || '');
  }
  if (h.kind === 'cat') return uiText.backpack.cat.replace('{name}', catName(h.catId));
  if (h.kind === 'cake') return uiText.backpack.cake.replace('{name}', content.recipes[h.recipe]?.batch?.name ?? '').replace('{n}', String(h.portions));
  return content.items[h.item]?.name ?? '';
}

const isFurniture = (item: ItemDef | undefined) => (item?.kind ?? 'furniture') === 'furniture';

/** Ordem na grade: ferramentas, itens de usar, o resto, ingredientes e, por último, móveis. */
function bagOrder(item: ItemDef): number {
  if (item.kind === 'tool') return 0;
  if (item.use) return 1;
  if (isFurniture(item)) return 4;
  return item.tags.includes('ingredient') ? 3 : 2;
}

/** Para que serve (linha de detalhes). */
function purpose(item: ItemDef): string {
  const d = uiText.backpack.purpose;
  if (item.description) return item.description;
  if (item.id === content.world.tools.sweep) return d.sweep;
  if (item.id === content.carry.tray.item) return d.tray;
  if (item.use === 'food_bowl') return d.food;
  if (item.use === 'cat') return d.treat;
  if (isFurniture(item)) return d.furniture;
  const premium = premiumIn(content.recipes, item.id);
  if (premium.length > 0) return d.premium.replace('{recipes}', listNames(premium.map((r) => r.name)));
  if (item.tags.includes('ingredient')) return d.ingredient;
  if (item.kind === 'key') return d.key;
  if (item.tags.includes('job')) return d.job;
  return d.other;
}

type Selection = { from: 'bag'; id: string } | { from: 'bar'; slot: number } | { from: 'box'; id: string } | { from: 'pantry'; id: string } | null;
/** Onde um item pode estar (e para onde pode ir). */
type Place = 'bar' | 'bag' | 'pantry' | 'box';

/**
 * Botão de ação da mochila só com o ícone (o nome no title e no aria-label, para o mouse e o leitor de tela).
 * `badge`: um número pequeno do lado (o espaço da barra, quantos enfeites).
 */
function iconButton(act: string, icon: ActionIcon, label: string, disabled = false, badge?: string): string {
  return `<button class="menu-btn small bp-icon-btn" data-act="${act}" title="${esc(label)}" aria-label="${esc(label)}" ${disabled ? 'disabled' : ''}>${actionIconSvg(icon)}${badge ? `<span class="badge">${esc(badge)}</span>` : ''}</button>`;
}

export class BackpackPanel {
  private el: HTMLElement;
  private body: HTMLElement;
  private open = false;
  private selected: Selection = null;
  /** A escolha que já recebeu o foco (o foco só pula para as ações quando ela muda). */
  private focusedSel: string | null = null;

  constructor(
    root: HTMLElement,
    private session: GameSession,
    private onChange: () => void,
    private onProblem: (reason: string) => void,
    private onPlace: (itemId: string) => void,
    private onBook: () => void,
  ) {
    this.el = document.createElement('section');
    this.el.className = 'panel catalog backpack';
    this.el.innerHTML = `<header><h2>${uiText.backpack.title}</h2><button class="menu-btn small tertiary close">${uiText.backpack.close}</button></header><div class="list"></div>`;
    root.appendChild(this.el);
    this.body = this.el.querySelector('.list') as HTMLElement;
    (this.el.querySelector('.close') as HTMLElement).addEventListener('click', () => this.close());
    this.body.addEventListener('click', (e) => this.onClick(e));
    this.body.addEventListener('dragstart', (e) => this.onDragStart(e));
    this.body.addEventListener('dragover', (e) => {
      // A despensa (aberta pelo armário) recebe: arrastar um ingrediente até ela guarda os pacotes dele.
      const into = ['[data-bar]', '.bp-bag', ...(this.atPantry ? ['.bp-pantry'] : []), ...(this.boxUid ? ['.bp-box'] : [])].join(', ');
      if ((e.target as HTMLElement).closest(into)) e.preventDefault();
    });
    this.body.addEventListener('drop', (e) => this.onDrop(e));
    this.body.addEventListener('padfocus', (e) => this.onPadFocus(e.target as HTMLElement));
    // B nas ações: volta para o item (de novo, fecha a mochila).
    this.body.addEventListener('padback', (e) => {
      const slot = (e.target as HTMLElement).closest('.bp-detail-actions') ? this.selectedSlot() : null;
      if (!slot) return;
      e.preventDefault();
      this.picked = false;
      padNav.focus(slot);
    });
    session.bus.onAny(() => this.render());
  }

  isOpen(): boolean {
    return this.open;
  }

  /** Aberta pelo armário da cozinha: a despensa aparece com o botão de guardar o que está na mochila. */
  private atPantry = false;
  /** Aberta pela caixa pet: o uid do móvel (o baú dele aparece no lugar da despensa). */
  private boxUid: string | null = null;

  show(at: 'pantry' | { box: string } | null = null): void {
    this.open = true;
    this.atPantry = at === 'pantry';
    this.boxUid = at && at !== 'pantry' ? at.box : null;
    this.selected = null;
    this.picked = false;
    this.focusedSel = null;
    this.render();
    this.el.classList.add('open');
    this.onChange();
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.el.classList.remove('open');
    this.onChange();
  }

  /** No controle: o item foi escolhido com o A (o destaque está nas ações), e não só visto ao passar por ele. */
  private picked = false;

  /** O espaço do item selecionado. */
  private selectedSlot(): HTMLElement | null {
    const s = this.selected;
    if (!s) return null;
    const key = s.from === 'bar' ? String(s.slot) : s.id;
    return [...this.body.querySelectorAll<HTMLElement>(`[data-${s.from}]`)].find((el) => el.dataset[s.from] === key) ?? null;
  }

  /**
   * Controle: o destaque parou num espaço, e os detalhes já são os dele, sem apertar nada. Com um item da mochila
   * escolhido (A), passar pela barra não troca: ali o A põe o item no espaço.
   */
  private onPadFocus(el: HTMLElement): void {
    const { bar, bag, box, pantry } = el.dataset;
    if (bar === undefined && !bag && !box && !pantry) return;
    if (bar !== undefined && this.picked && this.selected?.from === 'bag') return;
    this.picked = false;
    this.selected = bar !== undefined ? { from: 'bar', slot: Number(bar) } : bag ? { from: 'bag', id: bag } : box ? { from: 'box', id: box } : { from: 'pantry', id: pantry! };
    this.focusedSel = JSON.stringify(this.selected);
    // Só o detalhe e a marca: redesenhar tudo trocaria o espaço embaixo do destaque.
    this.body.querySelectorAll('.bp-slot.selected').forEach((s) => s.classList.remove('selected'));
    if (this.selectedItem()) el.classList.add('selected');
    const detail = [...this.body.children].find((c) => c.matches('.bp-detail, .bp-hint'));
    if (detail) detail.outerHTML = this.detailHtml();
  }

  /** Tecla 1 a 8 com a mochila aberta e um item selecionado: vai para aquele espaço. Devolve se usou a tecla. */
  numberKey(n: number): boolean {
    const id = this.selectedItem();
    const from = this.selected?.from;
    if (!this.open || !from || from === 'bar' || !id || !fitsHotbar(content.items[id])) return false;
    this.moveTo(from, id, 'bar', n - 1);
    return true;
  }

  /** Onde "pôr na barra" coloca: o primeiro espaço vazio (ou com item que acabou); sem nenhum, o ativo. */
  private freeSlot(): number {
    const { slots, active } = this.session.state.hotbar;
    const free = slots.findIndex((id) => !this.owned(id));
    return free >= 0 ? free : active;
  }

  private selectedItem(): string | null {
    const s = this.selected;
    if (!s) return null;
    return s.from === 'bar' ? this.session.state.hotbar.slots[s.slot] ?? null : s.id;
  }

  /** O que está na caixa aberta agora (item -> quantidade). */
  private boxContents(): Record<string, number> {
    return this.boxUid ? this.session.storageContents(this.boxUid) : {};
  }

  private owned(id: string | null): id is string {
    const st = this.session.state;
    return !!id && (st.inventory[id] ?? 0) > 0;
  }

  /**
   * Para onde o item pode ir daqui, pelo tipo dele: a barra (o que não é móvel), a mochila, a despensa (ingrediente,
   * com ela aberta pelo armário), a caixa pet (o que ela aceita, com a caixa aberta). Nunca o lugar onde ele já está. Primeiro o armário aberto
   * (ingrediente: despensa); utilidade, a barra. O foco começa no primeiro (decisão 369).
   */
  private destinations(from: Place, itemId: string): Place[] {
    const item = content.items[itemId];
    if (!item) return [];
    const out: Place[] = [];
    if (from !== 'pantry' && this.atPantry && this.session.service.isIngredient(itemId)) out.push('pantry');
    if (from !== 'box' && this.boxUid && this.session.storageProblem(this.boxUid, itemId) !== 'not_accepted') out.push('box');
    const rest: Place[] = [];
    if (from !== 'bag') rest.push('bag');
    if (from !== 'bar' && fitsHotbar(item)) rest.push('bar');
    // Ingrediente: a mochila antes da barra. Utilidade (vassoura, petisco...): a barra primeiro.
    return [...out, ...(this.session.service.isIngredient(itemId) ? rest : rest.reverse())];
  }

  /** Leva o item de um lugar para outro (da despensa sai um pacote fechado por vez; da caixa, tudo). */
  private moveTo(from: Place, id: string, to: Place, slot = this.freeSlot()): void {
    const sv = this.session.service;
    const report = (r: { ok: boolean; reason?: string }) => {
      if (!r.ok && r.reason) this.onProblem(r.reason);
      return r.ok;
    };
    // Primeiro, para a mochila (a barra é um atalho para o que está na mochila).
    if (from === 'pantry' && !report(sv.takeFromPantry(id))) return this.render();
    if (from === 'box' && !(this.boxUid && report(this.session.takeFromStorage(this.boxUid, id)))) return this.render();
    if (from === 'bar' && this.selected?.from === 'bar' && to === 'bag') this.session.clearHotbarSlot(this.selected.slot);
    if (to === 'bar') return this.assign(id, slot);
    if (to === 'pantry' && !report(sv.storeInPantry(id))) return this.render();
    if (to === 'box' && !(this.boxUid && report(this.session.storeInStorage(this.boxUid, id)))) return this.render();
    // No controle, sobrando do mesmo item onde ele estava, a escolha fica (o A repete a ação).
    if (touch.mode === 'pad' && this.remains(from, id)) return this.render();
    // Fica selecionado no lugar novo (se ainda houver).
    this.selected = to === 'pantry' ? { from: 'pantry', id } : to === 'box' ? { from: 'box', id } : { from: 'bag', id };
    this.render();
    this.padAfterMove(to === 'pantry' || to === 'box');
  }

  /**
   * Controle, depois de levar um item: guardando, o destaque segue para o próximo que dá para guardar; senão, fica no
   * item, no lugar novo (e não no botão que desfaz o que ela acabou de fazer).
   */
  private padAfterMove(storing: boolean): void {
    if (touch.mode !== 'pad') return;
    const next = storing ? this.body.querySelector<HTMLElement>('[data-bag][data-pad-first]') : null;
    const to = next ?? this.selectedSlot();
    if (to) padNav.focus(to);
  }

  /** Ainda há deste item neste armário (despensa ou caixa pet)? */
  private remains(from: Place, id: string): boolean {
    return from === 'pantry' ? this.session.service.doses(id) > 0 : from === 'box' ? (this.boxContents()[id] ?? 0) > 0 : false;
  }

  private assign(itemId: string, slot: number): void {
    const r = this.session.assignToHotbar(itemId, slot);
    if (!r.ok) return this.onProblem(r.reason);
    this.selected = { from: 'bar', slot };
    this.render();
    this.padAfterMove(false);
  }

  private onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const bar = target.closest<HTMLElement>('[data-bar]');
    const bag = target.closest<HTMLElement>('[data-bag]');
    const boxSlot = target.closest<HTMLElement>('[data-box]');
    const pantrySlot = target.closest<HTMLElement>('[data-pantry]');
    const act = target.closest<HTMLButtonElement>('button[data-act]');
    const sv = this.session.service;
    // Escolher um espaço leva o destaque para as ações; agir devolve o destaque ao item (render).
    this.picked = touch.mode === 'pad' && !act;
    if (!act) this.focusedSel = null;
    if (act) {
      const id = this.selectedItem();
      const report = (r: { ok: boolean; reason?: string }) => !r.ok && r.reason && this.onProblem(r.reason);
      switch (act.dataset.act) {
        case 'to-bar':
        case 'to-bag':
        case 'to-pantry':
        case 'to-box':
          if (id && this.selected) this.moveTo(this.selected.from, id, act.dataset.act.slice(3) as Place);
          return;
        case 'place':
          if (!id) return;
          this.close();
          return this.onPlace(id);
        case 'open-box': {
          const r = this.session.openXmasBox(id ?? undefined);
          if (!r.ok) {
            report(r);
            return;
          }
          return this.close();
        }
        case 'open-book':
          return this.onBook();
        case 'hold':
          if (id) report(sv.hold(id));
          return;
        case 'tray': {
          // A bandeja vale quando está selecionada na barra: usar = selecionar (põe na barra se não estiver);
          // guardar = passar para o espaço seguinte.
          const tray = this.session.content.carry.tray.item;
          const st = this.session.state;
          if (st.tray) this.session.selectHotbarSlot(HAND);
          else if (!this.session.selectHotbarItem(tray)) {
            const r = this.session.assignToHotbar(tray, this.freeSlot());
            if (!r.ok) return void report(r);
            this.session.selectHotbarItem(tray);
          }
          if (st.tray === (st.hotbar.slots[st.hotbar.active] !== tray)) report({ ok: false, reason: 'hands_full' });
          return this.render();
        }
        case 'stow':
          return void report(sv.stow());
        case 'togo':
          // A bebida ou o doce pronto vai para a mochila, "para viagem" (para dar de presente fora do café).
          return void report(this.session.storeToGo());
      }
      return;
    }
    if (bar) {
      const slot = Number(bar.dataset.bar);
      // Com um item da mochila selecionado, clicar num espaço da barra põe ele ali.
      const picked = this.selected?.from === 'bag' ? this.selected.id : null;
      if (picked && fitsHotbar(content.items[picked])) {
        this.picked = false;
        return this.assign(picked, slot);
      }
      this.session.selectHotbarSlot(slot);
      this.selected = { from: 'bar', slot };
      return this.render();
    }
    if (bag?.dataset.bag) {
      this.selected = { from: 'bag', id: bag.dataset.bag };
      this.render();
    }
    if (boxSlot?.dataset.box) {
      this.selected = { from: 'box', id: boxSlot.dataset.box };
      this.render();
    }
    // Ingrediente da despensa: só ver o que é e quantas doses tem (no toque não há o title do mouse).
    if (pantrySlot?.dataset.pantry) {
      this.selected = { from: 'pantry', id: pantrySlot.dataset.pantry };
      this.render();
    }
  }

  private onDragStart(e: DragEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-bar], [data-bag], [data-box], [data-pantry]');
    if (!el || !e.dataTransfer) return;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', el.dataset.bar !== undefined ? `bar:${el.dataset.bar}` : el.dataset.box !== undefined ? `box:${el.dataset.box}` : el.dataset.pantry !== undefined ? `pan:${el.dataset.pantry}` : `bag:${el.dataset.bag}`);
  }

  private onDrop(e: DragEvent): void {
    e.preventDefault();
    const data = e.dataTransfer?.getData('text/plain') ?? '';
    const [from, value] = [data.slice(0, 3), data.slice(4)];
    const bar = (e.target as HTMLElement).closest<HTMLElement>('[data-bar]');
    const report = (r: { ok: boolean; reason?: string }) => !r.ok && r.reason && this.onProblem(r.reason);
    // Da mochila (ou da barra) para a caixa pet: guarda todas as unidades.
    if (this.boxUid && from !== 'box' && (e.target as HTMLElement).closest('.bp-box')) {
      const id = from === 'bar' ? this.session.state.hotbar.slots[Number(value)] : value;
      if (id) report(this.session.storeInStorage(this.boxUid, id));
      this.selected = id && this.boxContents()[id] ? { from: 'box', id } : null;
      return this.render();
    }
    // Da despensa para a mochila (um pacote fechado) ou para a barra.
    if (from === 'pan') {
      if (bar) return this.moveTo('pantry', value, 'bar');
      if ((e.target as HTMLElement).closest('.bp-bag')) return this.moveTo('pantry', value, 'bag');
      return;
    }
    // Da caixa de volta para a mochila (ou para a barra: vai para a mochila e ocupa o espaço).
    if (this.boxUid && from === 'box') {
      if (!bar && !(e.target as HTMLElement).closest('.bp-bag')) return;
      const r = this.session.takeFromStorage(this.boxUid, value);
      report(r);
      if (r.ok && bar && fitsHotbar(content.items[value])) return this.assign(value, Number(bar.dataset.bar));
      this.selected = this.owned(value) ? { from: 'bag', id: value } : null;
      return this.render();
    }
    if (bar) {
      const slot = Number(bar.dataset.bar);
      if (from === 'bar') {
        this.session.moveHotbarSlot(Number(value), slot);
        this.selected = { from: 'bar', slot };
        return this.render();
      }
      if (from === 'bag' && fitsHotbar(content.items[value])) return this.assign(value, slot);
      return;
    }
    // Ingrediente arrastado até a despensa: guarda os pacotes dele.
    if (from !== 'pan' && this.atPantry && (e.target as HTMLElement).closest('.bp-pantry')) {
      const id = from === 'bar' ? this.session.state.hotbar.slots[Number(value)] : value;
      if (!id || !this.session.service.isIngredient(id)) return;
      const r = this.session.service.storeInPantry(id);
      if (!r.ok && r.reason) this.onProblem(r.reason);
      this.selected = null;
      return this.render();
    }
    // Da barra de volta para a mochila: sai da barra (o item continua na mochila).
    if (from === 'bar' && (e.target as HTMLElement).closest('.bp-bag')) {
      const id = this.session.state.hotbar.slots[Number(value)];
      this.session.clearHotbarSlot(Number(value));
      this.selected = id ? { from: 'bag', id } : null;
      this.render();
    }
  }

  private slotHtml(id: string | null, attrs: string, active: boolean, key?: number): string {
    const st = this.session.state;
    const item = this.owned(id) ? content.items[id] : undefined;
    // Na mochila e na barra: pacotes (as doses ficam na despensa).
    const qty = !item ? 0 : st.inventory[item.id] ?? 0;
    const icon = !item ? '' : isFurniture(item) ? tileThumbHtml(item.tile, 18, item.hue) : itemIconHtml(item, 18);
    const sel = item && this.selected?.from !== 'pantry' && this.selectedItem() === item.id ? ' selected' : '';
    const label = item ? ` title="${esc(item.name)}" draggable="true"` : '';
    return `<button class="bp-slot${active ? ' active' : ''}${sel}${item ? '' : ' is-empty'}" ${attrs}${label}>${
      key !== undefined ? `<span class="key">${key}</span>` : ''
    }${icon}${qty > 1 ? `<span class="count">${qty}</span>` : ''}</button>`;
  }

  private detailHtml(): string {
    const t = uiText.backpack;
    const id = this.selectedItem();
    const from: Place | null = this.selected ? this.selected.from : null;
    const item = id ? content.items[id] : undefined;
    if (!item || !from) return `<p class="bp-hint">${t.gridHint}</p>`;
    const st = this.session.state;
    // Quanto tem onde ele está: doses na despensa, unidades na caixa ou na mochila.
    const amount =
      from === 'pantry'
        ? t.inPantry.replace('{n}', String(this.session.service.doses(item.id)))
        : from === 'box'
          ? `x${this.boxContents()[item.id] ?? 0} ${t.boxInside}`
          : `x${st.inventory[item.id] ?? 0}`;
    const buttons: string[] = [];
    // Móvel: posicionar (da barra ou da mochila; móvel não entra na barra).
    if (isFurniture(item) && (from === 'bag' || from === 'bar')) {
      const why = this.session.missingHost(item.id);
      const away = !this.session.atHome();
      buttons.push(iconButton('place', 'place', t.place, !!(why || away)));
      if (why) buttons.push(`<span class="why">${t.needsCounter}</span>`);
      else if (away) buttons.push(`<span class="why">${t.placeAtHome}</span>`);
    }
    // Para onde mais ele pode ir (o ícone é o destino).
    for (const to of this.destinations(from, item.id)) {
      if (to === 'bar') buttons.push(iconButton('to-bar', 'toBar', t.toBar.replace('{n}', String(this.freeSlot() + 1)), false, String(this.freeSlot() + 1)));
      if (to === 'bag') buttons.push(iconButton('to-bag', 'toBag', from === 'pantry' ? t.pantryTake : t.toBag));
      if (to === 'pantry') buttons.push(iconButton('to-pantry', 'pantry', t.pantryOne));
      if (to === 'box') buttons.push(iconButton('to-box', 'boxIn', t.boxOne.replace('{item}', item.name)));
    }
    // O resto (segurar, abrir, bandeja; comer é pela barra, com o item na mão) só para o que está com ela (mochila ou barra).
    if (from === 'pantry' || from === 'box') return this.detailBox(item, amount, buttons);
    if (item.tags.includes('treat')) buttons.push(iconButton('hold', 'hold', t.hold));
    // Caixa de enfeites (Natal ou Halloween): abre só na estação dela (e no café), e os enfeites saem um por um.
    const festive = content.festive.boxes.find((b) => b.item === item.id);
    if (festive) {
      const closed = this.session.seasonDay().season !== festive.opensIn;
      const away = !this.session.atHome();
      buttons.push(iconButton('open-box', 'openBox', t.openBox.replace('{n}', String(this.session.xmasBoxCount(item.id))), closed || away, String(this.session.xmasBoxCount(item.id))));
      if (closed) buttons.push(`<span class="why">${t.boxOpensIn.replace('{season}', (content.seasons.names[festive.opensIn] ?? festive.opensIn).toLowerCase())}</span>`);
      else if (away) buttons.push(`<span class="why">${t.placeAtHome}</span>`);
    }
    if (item.id === content.recipeBook.item) buttons.unshift(iconButton('open-book', 'book', t.openBook));
    if (item.id === content.carry.tray.item) buttons.push(iconButton('tray', 'tray', st.tray ? t.stowTray : t.useTray));
    return this.detailBox(item, amount, buttons);
  }

  /** A linha de detalhes: ícone, nome, quanto tem, para que serve e os botões. */
  private detailBox(item: ItemDef, amount: string, buttons: string[]): string {
    return `<div class="bp-detail"><span class="bp-detail-icon">${isFurniture(item) ? tileThumbHtml(item.tile, 22, item.hue) : itemIconHtml(item, 22)}</span>
      <span class="bp-detail-text"><b>${esc(item.name)}</b> <span class="amount">${esc(amount)}</span><br /><span class="purpose">${esc(purpose(item))}</span></span>
      <span class="bp-detail-actions">${buttons.join('')}</span></div>`;
  }

  /**
   * A despensa (aberta pelo armário): os ingredientes guardados e as doses de cada um. Entra e sai pelos ícones
   * do item selecionado (ou arrastando).
   */
  private pantryHtml(): string {
    const t = uiText.backpack;
    const st = this.session.state;
    const sv = this.session.service;
    const ids = [...new Set([...Object.keys(st.pantry), ...Object.keys(st.pantryOpen)])].filter((id) => content.items[id] && sv.doses(id) > 0);
    ids.sort((a, b) => bagOrder(content.items[a]!) - bagOrder(content.items[b]!));
    const slots = ids
      .map((id) => {
        const item = content.items[id]!;
        const sel = this.selected?.from === 'pantry' && this.selected.id === id ? ' selected' : '';
        return `<button class="bp-slot bp-pantry-slot${sel}" data-pantry="${id}" draggable="true" title="${esc(item.name)} · ${esc(t.doses.replace('{n}', String(sv.doses(id))))}">${itemIconHtml(item, 18)}<span class="count">${sv.doses(id)}</span></button>`;
      })
      .join('');
    const total = Math.max(PANTRY_SLOTS, Math.ceil(ids.length / 8) * 8);
    const empty = '<span class="bp-slot is-empty"></span>'.repeat(total - ids.length);
    // A louça limpa também mora na despensa (o presente da Gabi chega aqui).
    const dishes = VESSELS.map((v) => `<span class="vessel" title="${esc(content.service.vessels[v].name)}">${iconHtml(content.service.vessels[v].icon, 12)}${st.dishes[v] ?? 0}</span>`).join('');
    return `<div class="bp-pantry"><h3>${t.pantry}</h3><div class="bp-row">${slots}${empty}</div>${slots ? '' : `<p class="bp-hint">${t.pantryEmpty}</p>`}<p class="dishes"><b>${t.dishes}:</b> ${dishes}</p></div>`;
  }

  /** A caixa pet aberta: os espaços dela (um tipo de item por espaço) e a dica quando está vazia. */
  private boxHtml(uid: string): string {
    const t = uiText.backpack;
    const box = this.session.storageContents(uid);
    const slots = this.session.storageDef(uid)?.slots ?? 0;
    const ids = Object.keys(box).filter((id) => content.items[id] && (box[id] ?? 0) > 0);
    ids.sort((a, b) => bagOrder(content.items[a]!) - bagOrder(content.items[b]!));
    const cells = Array.from({ length: Math.max(slots, ids.length) }, (_, i) => {
      const id = ids[i];
      if (!id) return '<span class="bp-slot is-empty"></span>';
      const item = content.items[id]!;
      const sel = this.selected?.from === 'box' && this.selected.id === id ? ' selected' : '';
      const qty = box[id] ?? 0;
      return `<button class="bp-slot${sel}" data-box="${id}" title="${esc(item.name)}" draggable="true">${itemIconHtml(item, 18)}${qty > 1 ? `<span class="count">${qty}</span>` : ''}</button>`;
    }).join('');
    return `<div class="bp-box"><h3>${t.box}</h3><div class="bp-row">${cells}</div>${ids.length ? '' : `<p class="bp-hint">${t.boxEmpty}</p>`}</div>`;
  }

  private render(): void {
    if (!this.open) return;
    const t = uiText.backpack;
    const st = this.session.state;
    const stillThere =
      this.selected?.from === 'box'
        ? (this.boxContents()[this.selected.id] ?? 0) > 0
        : this.selected?.from === 'pantry'
          ? this.session.service.doses(this.selected.id) > 0
          : this.owned(this.selectedItem());
    if (this.selected && !stillThere) this.selected = null;
    // O que o controle tinha destacado, para continuar nele depois de redesenhar.
    const at = this.body.querySelector<HTMLElement>('.pad-focus');
    const atAct = at?.dataset.act;
    const atSlot = (['bar', 'bag', 'box', 'pantry'] as const).find((k) => at?.dataset[k]);
    const atKey = atSlot && at!.dataset[atSlot];
    // Aberta pelo armário: o destaque começa no que dá para guardar; sem nada, no que está guardado.
    const storable = (id: string) => (this.atPantry ? this.session.service.isIngredient(id) : !!this.boxUid && this.session.storageProblem(this.boxUid, id) !== 'not_accepted');
    // Faixa de cima: o que está nas mãos e a louça limpa.
    const hands = st.hands.length
      ? st.hands.map((h) => esc(handItemName(h, (id) => this.session.catName(id)))).join(', ') + (st.hands.some((h) => h.kind === 'item') ? ` <button class="menu-btn small" data-act="stow">${t.stow}</button>` : '') + (st.hands.some((h) => h.kind === 'drink') ? ` <button data-act="togo">${t.togo}</button>` : '')
      : t.handsEmpty;
    // A barra (mesmos espaços da barra de baixo da tela).
    const bar = st.hotbar.slots.map((id, i) => this.slotHtml(id, `data-bar="${i}"`, i === st.hotbar.active, i + 1)).join('');
    // A mochila: tudo o que ela tem e não está na barra.
    const ids = Object.keys(st.inventory).filter((id) => this.owned(id) && !st.hotbar.slots.includes(id) && content.items[id] && content.items[id]!.kind !== 'fixture');
    ids.sort((a, b) => bagOrder(content.items[a]!) - bagOrder(content.items[b]!));
    const total = Math.max(BAG_SLOTS, Math.ceil(ids.length / 8) * 8);
    const bag = Array.from({ length: total }, (_, i) => (ids[i] ? this.slotHtml(ids[i]!, `data-bag="${ids[i]}"`, false) : `<span class="bp-slot is-empty"></span>`)).join('');
    this.body.innerHTML = `
      <div class="bp-strip"><span><b>${t.hands}:</b> ${hands}</span></div>
      <h3>${t.bar}</h3><div class="bp-row">${bar}</div>
      <h3>${t.bag}</h3><div class="bp-row bp-bag">${bag}</div>
      ${this.detailHtml()}
      ${this.boxUid ? this.boxHtml(this.boxUid) : this.atPantry ? this.pantryHtml() : ''}`;
    const start = [...this.body.querySelectorAll<HTMLElement>('[data-bag]')].find((s) => storable(s.dataset.bag!)) ?? this.body.querySelector<HTMLElement>('[data-pantry], [data-box]');
    if (start) start.dataset.padFirst = '';
    if (this.atPantry) this.body.querySelector('.bp-pantry')?.scrollIntoView({ block: 'nearest' });
    if (this.boxUid) this.body.querySelector('.bp-box')?.scrollIntoView({ block: 'nearest' });
    // Item novo escolhido: o foco vai para o que fazer com ele (as ações, à vista; decisão 298).
    const sel = this.selected ? JSON.stringify(this.selected) : null;
    if (touch.mode === 'pad') this.padAfterRender(atAct, atSlot, atKey, !!sel && sel !== this.focusedSel);
    else if (sel && sel !== this.focusedSel) {
      const detail = this.body.querySelector<HTMLElement>('.bp-detail');
      detail?.scrollIntoView({ block: 'nearest' });
      const first = detail?.querySelector<HTMLButtonElement>('.bp-detail-actions button:not(:disabled)');
      first?.focus({ preventScroll: true });
    }
    this.focusedSel = sel;
  }

  /**
   * O destaque do controle depois de redesenhar, sempre um só: com o item recém-escolhido (A), na primeira ação dele;
   * depois de uma ação, na mesma ação se ela ainda vale (tirar outro pacote), ou no item, onde ele foi parar.
   */
  private padAfterRender(act: string | undefined, slot: 'bar' | 'bag' | 'box' | 'pantry' | undefined, key: string | undefined, fresh: boolean): void {
    const actions = [...this.body.querySelectorAll<HTMLButtonElement>('.bp-detail-actions button:not(:disabled)')];
    const same = slot && [...this.body.querySelectorAll<HTMLElement>(`[data-${slot}]`)].find((el) => el.dataset[slot] === key);
    const to = this.picked && fresh ? actions[0] ?? this.selectedSlot() : act ? (fresh ? null : actions.find((b) => b.dataset.act === act)) ?? this.selectedSlot() : same;
    if (to) padNav.focus(to);
  }
}
