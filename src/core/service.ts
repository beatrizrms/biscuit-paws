// Atendimento do café: cardápio, pedidos, preparo nos equipamentos (em etapas), mãos e bandeja, itens pesados,
// gato no colo, louça e pia, clientes com preferências. Puro: sem Phaser, DOM ou window.
// O tempo é o relógio do jogo (minutos absolutos, nowAbs). A cena só desenha e chama as ações.
import { reviewStars, type Waits } from './review';
import type { Condition, Content } from './content';
import type { EventBus } from './events';
import { cellsOf, solidGrid, type Cell, type MapData } from './map';
import { reachable } from './path';
import { catEffect, patienceShift } from './catMood';
import { pickWeighted, type Rng } from './rng';
import { exclusive, onTray, speedFactor, vesselOf, type HandItem, type SurfaceItem } from './carry';
import { inSeason, VESSELS, type Quality, type RecipeDef, type RecipeStatus, type ServiceKind, type Vessel } from './recipes';
import { capacityOf, type CapacityView } from './capacity';
import { nowAbs, type DisplaySlot, type GameState, type PlacedItem } from './state';
import { parseClock } from './time';
import { festivalClosesCafe } from './festival';
import { isChristmas } from './secretSanta';
import { isHalloween } from './halloween';
import { seasonOf } from './calendar';
import { isOpenAt, nextOpening, scheduleProblem, weekdayOf, type Schedule, type ScheduleProblem, inLunch, lunchStart } from './schedule';
import { recordDoses, recordGaveUp, recordReview, recordServed } from './stats';
import type { GatheringDef } from './gatherings';

/** Cliente no café. `spot`: onde fica; `dishAt`: onde deixa a louça suja. */
export interface Customer {
  id: string;
  /** Índice do visual (service.json: customerLooks). */
  look: number;
  stage: 'queue' | 'waiting' | 'drinking';
  kind: ServiceKind;
  spot: Cell;
  dishAt: Cell;
  /** Pedido (null enquanto está na fila). */
  recipe: string | null;
  /** waiting: até quando espera; drinking: quando termina. */
  until: number;
  /** Preferências: uma receita favorita (pede mais) e gostar de premium (só dá gorjeta se for premium). */
  favorite: string | null;
  wantsPremium: boolean;
  /** Quanto da paciência gastou em pé (fila) e sentado (até ser atendido), de 0 a 1: entra na avaliação. */
  /** Recebeu outra coisa (pedido errado): a nota cai (review.wrongOrder). */
  wrongOrder?: boolean;
  /** Recebeu o pedido premium: a nota ganha review.premium (meia estrela). */
  premium?: boolean;
  waits?: Waits;
  /** Alguém com nome que veio tomar algo (a Camila na visita do livro): a paciência não corre. */
  npc?: string;
  /** Do convidado: o que pede, na ordem de preferência. */
  order?: string[];
}

/** Uma etapa sendo feita num equipamento posicionado. */
export interface Prep {
  stationUid: string;
  recipe: string;
  /** Índice da etapa (na receita). */
  step: number;
  quality: Quality;
  readyAt: number;
}

/** Pia: louça suja esperando e a lavagem em andamento. */
export interface SinkState {
  load: Record<Vessel, number>;
  washing: { readyAt: number; load: Record<Vessel, number> } | null;
}

export interface ServiceState {
  customers: Customer[];
  preps: Prep[];
  nextCustomerAt: number | null;
  nextCustomerId: number;
  /** Clientes atendidos (o total do jogo). */
  served: number;
  /** O total de atendidos no dia da inauguração (os selos de "desde a inauguração" contam dali). Save inaugurado sem o campo: 0. */
  servedAtOpening?: number;
  /** O horário de hoje, guardado na primeira mudança do dia: o app Horário só muda os dias seguintes. */
  today?: { day: number; schedule: Schedule };
}

export function newServiceState(): ServiceState {
  return { customers: [], preps: [], nextCustomerAt: null, nextCustomerId: 1, served: 0 };
}

export const emptyLoad = (): Record<Vessel, number> => ({ cup: 0, glass: 0, plate: 0 });

export type ServiceProblem =
  | 'out_of_season'
  | 'display_full'
  | 'nothing_to_store'
  | 'display_empty'
  | 'not_unlocked'
  | 'menu_full'
  | 'hands_full'
  | 'hands_empty'
  | 'nothing_to_prepare'
  | 'equipment_locked'
  | 'equipment_off_menu'
  | 'station_busy'
  | 'no_ingredients'
  | 'no_vessel'
  | 'cannot_put_here'
  | 'nothing_here'
  | 'wrong_order'
  | 'not_ready'
  | 'not_a_treat'
  | 'not_on_tray'
  /** Louça suja e pedido pronto não vão juntos (nas mãos ou na bandeja). */
  | 'mixed_dishes'
  | 'no_tray'
  | 'sink_full'
  | 'washer_full'
  | 'broken'
  | 'no_money'
  | 'not_at_home'
  | 'pantry_opened_only'
  | ScheduleProblem;

export type ServiceResult = { ok: true } | { ok: false; reason: ServiceProblem };

/** O que o atendimento precisa da sessão. */
export interface ServiceHost {
  state: GameState;
  content: Content;
  bus: EventBus;
  rng(): Rng;
  /** Mapa do café (com os móveis da jogadora). */
  homeMap(): MapData;
  /** Ela está no café? */
  atHome(): boolean;
  evaluate(c: Condition): boolean;
  addMoney(delta: number, reason: string): void;
  advanceStory(): void;
  /** O afeto de um petisco (o primeiro do dia vale mais). */
  treatCat(catId: string): void;
  /** Gatos doentes demais: nenhum cliente novo entra (data/health.json: customers). */
  customersAway(): boolean;
  /** Sujeira do salão agora (sujeiras visíveis e louça suja nas mesas): pesa na avaliação. */
  hallDirt(): number;
  addReputation(amount: number, reason: string): void;
  /** Célula da cadeira em que ela está sentada descansando (ou null): não é lugar livre para cliente. */
  playerSeat(): Cell | null;
  /** Clima de hoje (pesa no que os clientes pedem). */
  weather(): string;
  /** O encontro da estação de hoje, com o convite feito (fecha mais cedo; a procura de um dia de calor). */
  gatheringToday(): GatheringDef | undefined;
  /** No dia da inauguração, o intervalo entre clientes cai pelos preparativos (1 = normal). */
  openingArrivalFactor?(): number;
  /** Bem-estar (0 a 100) dos gatos perto deste lugar (mesmo cômodo, até catBonus.reach células); sem o jogo, nenhum. */
  catsNear?(spot: Cell, reach: number): number[];
  /** Favor da amizade (o grupo do escritório): chegou a hora de um cliente do grupo, sem esperar o intervalo. */
  rushDue?(): boolean;
  /** Um cliente do grupo chegou. */
  rushSpawned?(): void;
}

const near = (feet: readonly Cell[], at: Cell, reach = 1) => feet.some((f) => Math.max(Math.abs(f[0] - at[0]), Math.abs(f[1] - at[1])) <= reach);
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
const loadCount = (load: Record<Vessel, number>) => VESSELS.reduce((n, v) => n + (load[v] ?? 0), 0);

/** Células entre duas (sem diagonal): o tamanho aproximado do caminho do robô garçom. */
const steps = (a: Cell, b: Cell) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

/** Onde a fornada (o bolo inteiro) pode ficar: mesa (as altas também) ou balcão livre (sem equipamento em cima). */
const TABLE_TAGS = ['table', 'stand', 'bar'];

export class CafeService {
  constructor(private h: ServiceHost) {}

  private get st(): GameState {
    return this.h.state;
  }
  private get cfg() {
    return this.h.content.service;
  }
  private get carry() {
    return this.h.content.carry;
  }
  private now(): number {
    return nowAbs(this.st);
  }
  private handsChanged(): void {
    this.h.bus.emit('hands.changed', { count: this.st.hands.length });
  }

  // ---------- Ingredientes (doses) ----------

  /** Doses disponíveis: pacotes fechados na despensa x rendimento + o que sobrou do pacote aberto. */
  doses(itemId: string): number {
    const servings = this.h.content.items[itemId]?.servings ?? 1;
    return (this.st.pantry[itemId] ?? 0) * servings + (this.st.pantryOpen[itemId] ?? 0);
  }

  /** Ingredientes ainda na mochila (comprados e não guardados): pacotes. */
  ingredientsInBag(): number {
    return this.ingredientsToStore().reduce((n, id) => n + (this.st.inventory[id] ?? 0), 0);
  }

  /** Ingredientes na mochila para guardar na despensa (o que está na barra ela pôs lá de propósito: não conta). */
  ingredientsToStore(): string[] {
    return Object.entries(this.st.inventory)
      .filter(([id, q]) => q > 0 && this.isIngredient(id) && !this.st.hotbar.slots.includes(id))
      .map(([id]) => id);
  }

  isIngredient(itemId: string): boolean {
    return !!this.h.content.items[itemId]?.tags.includes('ingredient');
  }

  /** Perto do armário da cozinha (despensa)? */
  /** A célula da ação de um móvel fixo (armário, pia): o móvel dela onde estiver, ou a célula dos dados. */
  private fixtureCell(role: 'pantry' | 'sink'): Cell {
    const f = this.cfg.fixtures?.find((x) => x.role === role);
    const p = f && this.st.placed.find((x) => x.item === f.item);
    return p ? [p.at[0] + f.use[0], p.at[1] + f.use[1]] : role === 'pantry' ? this.cfg.pantry : this.cfg.sink;
  }

  /** A célula da frente do armário da despensa (onde ele estiver). */
  pantryCell(): Cell {
    return this.fixtureCell('pantry');
  }

  /** A célula da pia (onde ela estiver). */
  sinkCell(): Cell {
    return this.fixtureCell('sink');
  }

  pantryNear(feet: readonly Cell[]): boolean {
    return near(feet, this.pantryCell());
  }

  /** Guarda na despensa os ingredientes da mochila (no café): todos, ou só os pacotes de `itemId`. */
  storeInPantry(itemId?: string): ServiceResult {
    if (!this.h.atHome()) return { ok: false, reason: 'not_at_home' };
    const moved = Object.entries(this.st.inventory).filter(([id, q]) => (!itemId || id === itemId) && this.isIngredient(id) && q > 0);
    if (moved.length === 0) return { ok: false, reason: 'nothing_here' };
    for (const [id, q] of moved) {
      this.st.pantry[id] = (this.st.pantry[id] ?? 0) + q;
      delete this.st.inventory[id];
    }
    this.h.bus.emit('pantry.stored', { count: moved.reduce((n, [, q]) => n + q, 0) });
    this.h.advanceStory();
    return { ok: true };
  }

  /**
   * Da despensa de volta para a mochila (para levar, dar ou guardar em outro lugar): um pacote fechado por vez. O pacote
   * aberto (doses soltas) fica: não dá para fechar de novo.
   */
  takeFromPantry(itemId: string): ServiceResult {
    if (!this.h.atHome()) return { ok: false, reason: 'not_at_home' };
    if ((this.st.pantry[itemId] ?? 0) <= 0) return { ok: false, reason: (this.st.pantryOpen[itemId] ?? 0) > 0 ? 'pantry_opened_only' : 'nothing_here' };
    this.st.pantry[itemId]! -= 1;
    if (this.st.pantry[itemId] === 0) delete this.st.pantry[itemId];
    this.st.inventory[itemId] = (this.st.inventory[itemId] ?? 0) + 1;
    return { ok: true };
  }

  /** Ingredientes que a despensa já tem (pacote fechado ou aberto): os que o "empilhar" repõe. */
  private inPantry(itemId: string): boolean {
    return (this.st.pantry[itemId] ?? 0) > 0 || (this.st.pantryOpen[itemId] ?? 0) > 0;
  }

  /** Quanto o "empilhar" passaria agora da mochila para a despensa (pacotes). */
  pantryStackable(): number {
    return Object.entries(this.st.inventory).filter(([id]) => this.isIngredient(id) && this.inPantry(id)).reduce((n, [, q]) => n + q, 0);
  }

  /** Empilhar (como no Stardew Valley): da mochila para a despensa, só os ingredientes que ela já tem (repor). */
  stackInPantry(): ServiceResult {
    if (!this.h.atHome()) return { ok: false, reason: 'not_at_home' };
    const moved = Object.entries(this.st.inventory).filter(([id, q]) => q > 0 && this.isIngredient(id) && this.inPantry(id));
    if (moved.length === 0) return { ok: false, reason: 'nothing_here' };
    for (const [id, q] of moved) {
      this.st.pantry[id] = (this.st.pantry[id] ?? 0) + q;
      delete this.st.inventory[id];
    }
    this.h.bus.emit('pantry.stored', { count: moved.reduce((n, [, q]) => n + q, 0) });
    this.h.advanceStory();
    return { ok: true };
  }

  private useDoses(itemId: string, n: number): void {
    const servings = this.h.content.items[itemId]?.servings ?? 1;
    for (let i = 0; i < n; i++) {
      if ((this.st.pantryOpen[itemId] ?? 0) === 0) {
        // Abre um pacote novo (da despensa).
        const left = (this.st.pantry[itemId] ?? 0) - 1;
        if (left > 0) this.st.pantry[itemId] = left;
        else delete this.st.pantry[itemId];
        this.st.pantryOpen[itemId] = servings;
      }
      this.st.pantryOpen[itemId]! -= 1;
      if (this.st.pantryOpen[itemId] === 0) delete this.st.pantryOpen[itemId];
    }
    recordDoses(this.st.stats, itemId, n);
  }

  /** Dá para fazer com os ingredientes de agora? E sai premium (todas as trocas premium disponíveis)? */
  private ingredientsFor(r: RecipeDef): { ok: boolean; quality: Quality; use: [string, number][] } {
    const subs = r.premium ?? {};
    const canPremium = Object.keys(subs).length > 0 && Object.entries(r.ingredients).every(([item, n]) => this.doses(subs[item] ?? item) >= n);
    if (canPremium) return { ok: true, quality: 'premium', use: Object.entries(r.ingredients).map(([item, n]) => [subs[item] ?? item, n]) };
    // Simples: cada ingrediente pode vir do normal ou, se faltar, da troca premium.
    const use: [string, number][] = [];
    for (const [item, n] of Object.entries(r.ingredients)) {
      if (this.doses(item) >= n) use.push([item, n]);
      else if (subs[item] && this.doses(subs[item]!) >= n) use.push([subs[item]!, n]);
      else return { ok: false, quality: 'simple', use: [] };
    }
    return { ok: true, quality: 'simple', use };
  }

  /**
   * Quantas porções dá para fazer com a despensa de agora (o quadro do cardápio mostra): o ingrediente que acaba
   * primeiro manda; a troca premium conta como mais doses daquele ingrediente; a fornada rende `batch.yields` porções.
   * O jeito alternativo (outro equipamento, outros ingredientes) vale se render mais. `missing`: o que falta para a
   * próxima (vazio quando dá para fazer pelo menos uma). `each`: quantas porções cada ingrediente sozinho rende.
   */
  servingsFromPantry(recipeId: string): { servings: number; missing: string[]; each: { item: string; servings: number }[] } {
    const r = this.recipe(recipeId);
    if (!r) return { servings: 0, missing: [], each: [] };
    const subs = r.premium ?? {};
    const entries = Object.entries(r.ingredients);
    const per = entries.map(([item, n]) => Math.floor((this.doses(item) + (subs[item] ? this.doses(subs[item]!) : 0)) / n));
    let runs = entries.length > 0 ? Math.min(...per) : 0;
    const alt = Object.entries(r.alternative?.ingredients ?? {});
    if (alt.length > 0 && this.stationsFor(r.alternative!.equipment).length > 0) runs = Math.max(runs, Math.min(...alt.map(([item, n]) => Math.floor(this.doses(item) / n))));
    const missing = runs > 0 ? [] : entries.filter((_, i) => per[i] === 0).map(([item]) => item);
    const yields = r.batch?.yields ?? 1;
    return { servings: runs * yields, missing, each: entries.map(([item], i) => ({ item, servings: per[i]! * yields })) };
  }

  /**
   * O premium da receita, para o quadro do cardápio: as trocas (o ingrediente comum e o premium no lugar dele, com
   * quantas porções a troca sozinha rende na despensa) e quantas saem premium agora (todas as trocas juntas). O jeito
   * alternativo (outro equipamento e ingredientes, sempre premium) vem à parte. Sem premium, null.
   */
  premiumView(recipeId: string): { swaps: { from: string; to: string; servings: number }[]; servings: number; alternative?: { equipment: string; items: { item: string; servings: number }[] } } | null {
    const r = this.recipe(recipeId);
    if (!r || (!r.premium && !r.alternative)) return null;
    const subs = r.premium ?? {};
    const yields = r.batch?.yields ?? 1;
    const entries = Object.entries(r.ingredients);
    const swaps = entries.filter(([item]) => subs[item]).map(([item, n]) => ({ from: item, to: subs[item]!, servings: Math.floor(this.doses(subs[item]!) / n) * yields }));
    const servings = swaps.length > 0 ? Math.min(...entries.map(([item, n]) => Math.floor(this.doses(subs[item] ?? item) / n))) * yields : 0;
    const alt = r.alternative ? { equipment: r.alternative.equipment, items: Object.entries(r.alternative.ingredients).map(([item, n]) => ({ item, servings: Math.floor(this.doses(item) / n) * yields })) } : undefined;
    return { swaps, servings, ...(alt ? { alternative: alt } : {}) };
  }

  /** Ingredientes do jeito alternativo (receita.alternative): todos precisam ter doses, e sai sempre premium. */
  private alternativeIngredients(r: RecipeDef): { ok: boolean; quality: Quality; use: [string, number][] } {
    const use = Object.entries(r.alternative?.ingredients ?? {});
    const ok = use.length > 0 && use.every(([item, n]) => this.doses(item) >= n);
    return { ok, quality: 'premium', use: ok ? use : [] };
  }

  /** Ingredientes para começar a receita neste equipamento (o alternativo ou o normal). */
  private ingredientsAt(r: RecipeDef, equipment: string): { ok: boolean; quality: Quality; use: [string, number][] } {
    return r.alternative?.equipment === equipment ? this.alternativeIngredients(r) : this.ingredientsFor(r);
  }

  /** A receita começa neste equipamento (pela primeira etapa ou pelo jeito alternativo)? */
  private startsAt(r: RecipeDef | undefined, equipment: string): boolean {
    return !!r && (r.steps[0]?.equipment === equipment || r.alternative?.equipment === equipment);
  }

  // ---------- Estações (cardápio) ----------

  /** A receita está na época hoje? */
  inSeasonNow(r: RecipeDef): boolean {
    return inSeason(r, this.h.content.seasons, this.st.day);
  }

  /** Peso da receita no sorteio do pedido: a temperatura dela na estação e no clima de hoje (o resto pesa 1). */
  demandWeight(r: RecipeDef): number {
    if (!r.temp) return 1;
    const d = this.cfg.demand;
    const season = seasonOf(this.h.content.seasons, this.st.day);
    // Dia de encontro com procura (a noite do sorvete: gelados em dobro).
    const g = this.h.gatheringToday()?.prep?.demand;
    const extra = g && g.temp === r.temp ? g.multiplier : 1;
    return (d?.seasons?.[season]?.[r.temp] ?? 1) * (d?.weather?.[this.h.weather()]?.[r.temp] ?? 1) * extra;
  }

  /**
   * Começo do dia: tira do quadro o que saiu de época e diz o que chegou (destrancado, na época hoje e não ontem).
   * `yesterday`: o dia anterior (para comparar).
   */
  seasonalMenu(yesterday: number): { arrived: string[]; left: string[] } {
    const seasons = this.h.content.seasons;
    // Só as que ela já conhece: a que chega pela primeira vez tem a tela de receita nova (announceRecipes).
    const unlocked = Object.values(this.h.content.recipes).filter((r) => (!r.unlock || this.h.evaluate(r.unlock)) && (!r.unlock || this.st.flags[`recipe.known.${r.id}`]));
    const arrived = unlocked.filter((r) => inSeason(r, seasons, this.st.day) && !inSeason(r, seasons, yesterday)).map((r) => r.id);
    const left = this.st.menu.filter((id) => {
      const r = this.recipe(id);
      return !!r && !inSeason(r, seasons, this.st.day);
    });
    if (left.length > 0) {
      this.st.menu = this.st.menu.filter((id) => !left.includes(id));
      this.h.bus.emit('menu.changed', { menu: [...this.st.menu] });
    }
    return { arrived, left };
  }

  // ---------- Vitrine (confeitaria) ----------

  /** Vitrines posicionadas (móveis com display). */
  displaysPlaced(): PlacedItem[] {
    return this.st.placed.filter((p) => this.h.content.items[p.item]?.display);
  }

  /** O que está guardado nesta vitrine. */
  displayStock(uid: string): readonly DisplaySlot[] {
    return this.st.displays[uid] ?? [];
  }

  /** Quantas porções desta receita estão prontas: nas vitrines e nas assadeiras (ou bolos inteiros) em cima de balcões e mesas. */
  displayPortions(recipe: string): number {
    const inDisplays = Object.values(this.st.displays).reduce((n, slots) => n + slots.filter((s) => s.recipe === recipe).reduce((a, s) => a + s.portions, 0), 0);
    const onSurfaces = this.st.surfaces.reduce((n, s) => n + (s.item.kind === 'cake' && s.item.recipe === recipe ? s.item.portions : 0), 0);
    return inDisplays + onSurfaces;
  }

  /**
   * Tira uma porção da assadeira (ou do bolo inteiro) que está nesta célula, num prato limpo, para a mão. Sem vitrine,
   * a fornada fica num balcão e serve dali; acabou, a assadeira some.
   */
  takeFromCake(at: Cell): ServiceResult {
    const s = this.surfaceAt(at);
    if (!s || s.item.kind !== 'cake') return { ok: false, reason: 'nothing_here' };
    const cake = s.item;
    const r = this.recipe(cake.recipe);
    if (!r) return { ok: false, reason: 'nothing_here' };
    const item: HandItem = { kind: 'drink', recipe: r.id, vessel: r.vessel, ...(cake.quality ? { quality: cake.quality } : {}) };
    const problem = this.canHold(item);
    if (problem) return { ok: false, reason: problem };
    if (this.cleanFree(r.vessel) < 1) return { ok: false, reason: 'no_vessel' };
    this.st.dishes[r.vessel] = (this.st.dishes[r.vessel] ?? 0) - 1;
    this.st.hands.push(item);
    cake.portions -= 1;
    if (cake.portions <= 0) this.st.surfaces = this.st.surfaces.filter((x) => x !== s);
    this.h.bus.emit('display.taken', { uid: '', recipeId: r.id });
    this.handsChanged();
    return { ok: true };
  }

  /** Este objeto da mão vai para a vitrine? (um doce pronto ou um bolo inteiro) */
  storable(h: HandItem): boolean {
    return h.kind === 'cake' || (h.kind === 'drink' && !!this.recipe(h.recipe)?.display);
  }

  /** Guarda na vitrine o doce (ou o bolo inteiro) da mão. O prato do doce volta limpo para o estoque. */
  storeInDisplay(uid: string): ServiceResult {
    const def = this.h.content.items[this.st.placed.find((p) => p.uid === uid)?.item ?? '']?.display;
    if (!def) return { ok: false, reason: 'nothing_here' };
    const i = this.st.hands.findIndex((h) => this.storable(h));
    if (i < 0) return { ok: false, reason: 'nothing_to_store' };
    const slots = (this.st.displays[uid] ??= []);
    const held = this.st.hands[i]!;
    // A mesma receita, na mesma qualidade, empilha no espaço que já tem (outra fornada, ou a fatia que voltou).
    const premium = (held.kind === 'cake' || held.kind === 'drink') && held.quality === 'premium';
    const same = held.kind === 'cake' || held.kind === 'drink' ? slots.find((s) => s.recipe === held.recipe && (s.quality === 'premium') === premium) : undefined;
    if (!same && slots.length >= def.slots) return { ok: false, reason: 'display_full' };
    const [h] = this.st.hands.splice(i, 1);
    const add = (portions: number) => {
      if (same) same.portions += portions;
      else slots.push({ recipe: (h as { recipe: string }).recipe, portions, ...(premium ? { quality: 'premium' as const } : {}) });
    };
    if (h!.kind === 'cake') add(h!.portions);
    else if (h!.kind === 'drink') {
      this.st.dishes[h!.vessel] = (this.st.dishes[h!.vessel] ?? 0) + 1;
      add(1);
    }
    this.h.bus.emit('display.stored', { uid, recipeId: h!.kind === 'cake' || h!.kind === 'drink' ? h!.recipe : '' });
    this.handsChanged();
    return { ok: true };
  }

  /** Save de antes de empilhar: espaços da mesma receita e qualidade na mesma vitrine viram um só. */
  mergeDisplays(): void {
    for (const [uid, slots] of Object.entries(this.st.displays)) {
      const out: typeof slots = [];
      for (const s of slots) {
        const same = out.find((o) => o.recipe === s.recipe && o.quality === s.quality);
        if (same) same.portions += s.portions;
        else out.push({ ...s });
      }
      this.st.displays[uid] = out;
    }
  }

  /** Tira da vitrine um doce (ou uma fatia do bolo do espaço `index`), num prato limpo. */
  takeFromDisplay(uid: string, index: number): ServiceResult {
    const slots = this.st.displays[uid] ?? [];
    const slot = slots[index];
    if (!slot) return { ok: false, reason: 'display_empty' };
    const r = this.recipe(slot.recipe);
    if (!r) return { ok: false, reason: 'nothing_here' };
    const item: HandItem = { kind: 'drink', recipe: r.id, vessel: r.vessel, ...(slot.quality ? { quality: slot.quality } : {}) };
    const problem = this.canHold(item);
    if (problem) return { ok: false, reason: problem };
    if (this.cleanFree(r.vessel) < 1) return { ok: false, reason: 'no_vessel' };
    this.st.dishes[r.vessel] = (this.st.dishes[r.vessel] ?? 0) - 1;
    this.st.hands.push(item);
    slot.portions -= 1;
    if (slot.portions <= 0) slots.splice(index, 1);
    if (slots.length === 0) delete this.st.displays[uid];
    this.h.bus.emit('display.taken', { uid, recipeId: r.id });
    this.handsChanged();
    return { ok: true };
  }

  // ---------- Equipamentos e louça ----------

  /** Móveis posicionados que fazem o papel deste equipamento. */
  stationsFor(equipment: string): { uid: string; at: Cell; cells: Cell[] }[] {
    const tag = this.cfg.equipment[equipment]?.tag;
    if (!tag) return [];
    return this.st.placed
      .filter((p) => this.h.content.items[p.item]?.tags.includes(tag))
      .map((p) => ({ uid: p.uid, at: p.at, cells: this.cellsOfPlaced(p.item, p.at) }));
  }

  /** Todos os equipamentos posicionados. */
  allStations(): { uid: string; at: Cell; cells: Cell[] }[] {
    return Object.keys(this.cfg.equipment).flatMap((eq) => this.stationsFor(eq));
  }

  private cellsOfPlaced(itemId: string, at: Cell): Cell[] {
    const def = this.h.content.catalog.tiles[this.h.content.items[itemId]?.tile ?? ''];
    return def ? cellsOf(at, def) : [at];
  }

  /** Equipamento de um móvel posicionado (ou undefined). */
  equipmentOf(stationUid: string): string | undefined {
    const placed = this.st.placed.find((p) => p.uid === stationUid);
    const tags = placed ? this.h.content.items[placed.item]?.tags ?? [] : [];
    return Object.entries(this.cfg.equipment).find(([, eq]) => tags.includes(eq.tag))?.[0];
  }

  /** Massa entre etapas e preparos em andamento já separam uma louça limpa para o fim. */
  private reserved(v: Vessel): number {
    const uses = (id: string) => this.recipe(id)?.vessel === v && !this.recipe(id)?.batch;
    const wips = [...this.st.hands, ...this.st.surfaces.map((s) => s.item)].filter((i) => i.kind === 'wip' && uses(i.recipe));
    return this.st.service.preps.filter((p) => uses(p.recipe)).length + wips.length;
  }

  /** Louça limpa que ainda não está separada para um preparo. */
  cleanFree(v: Vessel): number {
    return (this.st.dishes[v] ?? 0) - this.reserved(v);
  }

  /** Louça suja espalhada (mãos, superfícies e esperando na pia). */
  dirtyCount(): number {
    const all = [...this.st.hands, ...this.st.surfaces.map((s) => s.item)];
    const washers = Object.values(this.st.washers).reduce((n, w) => n + loadCount(w.load) + loadCount(w.washing?.load ?? emptyLoad()), 0);
    return all.filter((i) => i.kind === 'dirty').length + loadCount(this.st.sink.load) + loadCount(this.st.sink.washing?.load ?? emptyLoad()) + washers;
  }

  /**
   * O presente da Gabi (ou outro item com "dishes") entra no estoque de louça limpa, uma vez. A louça comprada (preço
   * maior que 0: os pacotes do Market) entra a cada pacote: sai da mochila e soma no estoque.
   */
  stockDishes(itemId: string): void {
    const item = this.h.content.items[itemId];
    const dishes = item?.dishes;
    if (!dishes) return;
    if (item.price > 0) {
      const n = this.st.inventory[itemId] ?? 0;
      if (n <= 0) return;
      for (const v of VESSELS) this.st.dishes[v] = (this.st.dishes[v] ?? 0) + n * (dishes[v] ?? 0);
      delete this.st.inventory[itemId];
      this.h.bus.emit('dishes.added', { itemId, count: n });
      return;
    }
    if (this.st.flags[`dishes.stocked.${itemId}`]) return;
    for (const v of VESSELS) this.st.dishes[v] = (this.st.dishes[v] ?? 0) + (dishes[v] ?? 0);
    this.st.flags[`dishes.stocked.${itemId}`] = true;
  }

  // ---------- Receitas e cardápio ----------

  recipe(id: string): RecipeDef | undefined {
    return this.h.content.recipes[id];
  }

  recipeStatus(id: string): RecipeStatus {
    const r = this.recipe(id);
    if (!r || (r.unlock && !this.h.evaluate(r.unlock))) return 'locked';
    // Receita de conquista que ela ainda não aprendeu continua trancada: chega pela fila (no máximo recipesPerDay por
    // dia) e a de outra estação só entra na fila quando a época começar (session.announceRecipes).
    if (r.unlock && !r.special && !this.st.flags[`recipe.known.${r.id}`]) return 'locked';
    if (!this.inSeasonNow(r)) return 'season';
    // Já tem pronto (ou a caminho) sem dono: dá para servir mesmo com a despensa sem o ingrediente (o adiantado no balcão).
    if (this.spareReady(r.id) > 0) return 'available';
    // Já tem na vitrine: serve a fatia (ou o doce) sem preparar.
    if (r.display && this.displayPortions(r.id) > 0) return this.cleanFree(r.vessel) < 1 ? 'vessel' : 'available';
    // Dois jeitos (receita.alternative): basta um ter os equipamentos e, com eles, os ingredientes.
    const normal = r.steps.every((s) => this.stationsFor(s.equipment).length > 0);
    const alt = !!r.alternative && this.stationsFor(r.alternative.equipment).length > 0;
    if (!normal && !alt) return 'equipment';
    if (!(normal && this.ingredientsFor(r).ok) && !(alt && this.alternativeIngredients(r).ok)) return 'ingredients';
    if (this.cleanFree(r.vessel) < 1) return 'vessel';
    return 'available';
  }

  /** Primeiro equipamento que falta para a receita (para o quadro dizer qual). */
  missingEquipment(id: string): string | undefined {
    const r = this.recipe(id);
    if (r?.alternative && this.stationsFor(r.alternative.equipment).length > 0) return undefined;
    return r?.steps.find((s) => this.stationsFor(s.equipment).length === 0)?.equipment;
  }

  /**
   * A fila das receitas novas: as de conquista (ou outra condição) que já valem, na época, e que ela ainda não aprendeu;
   * na ordem em que as conquistas foram alcançadas (empate: a ordem do arquivo).
   */
  recipesToLearn(): RecipeDef[] {
    const reachedOn = (r: RecipeDef) => {
      const m = r.unlock && 'milestone' in r.unlock ? r.unlock.milestone : undefined;
      return m ? this.st.milestones.reached[m] ?? 0 : 0;
    };
    return Object.values(this.h.content.recipes)
      .filter((r) => r.unlock && !r.special && !this.st.flags[`recipe.known.${r.id}`] && this.h.evaluate(r.unlock) && this.inSeasonNow(r))
      .sort((a, b) => reachedOn(a) - reachedOn(b));
  }

  unlockedRecipes(): RecipeDef[] {
    return Object.values(this.h.content.recipes).filter((r) => this.recipeStatus(r.id) !== 'locked');
  }

  /** Põe ou tira uma receita do quadro. */
  toggleMenu(recipeId: string): ServiceResult {
    if (this.st.menu.includes(recipeId)) {
      this.st.menu = this.st.menu.filter((id) => id !== recipeId);
    } else {
      // Especial (a ceia de Natal) não vai para o quadro.
      if (this.recipe(recipeId)?.special) return { ok: false, reason: 'not_unlocked' };
      const status = this.recipeStatus(recipeId);
      if (status === 'locked') return { ok: false, reason: 'not_unlocked' };
      if (status === 'season') return { ok: false, reason: 'out_of_season' };
      if (this.st.menu.length >= this.cfg.menuSlots) return { ok: false, reason: 'menu_full' };
      this.st.menu.push(recipeId);
    }
    this.h.bus.emit('menu.changed', { menu: [...this.st.menu] });
    this.h.advanceStory();
    return { ok: true };
  }

  /** Receitas do quadro que dá para pedir agora (as outras aparecem como esgotadas). */
  orderable(): RecipeDef[] {
    return this.st.menu.filter((id) => this.recipeStatus(id) === 'available').map((id) => this.recipe(id)!);
  }

  /** Preço de um pedido na qualidade em que sai. */
  /**
   * Quanto custam os ingredientes de uma porção (para o quadro do cardápio mostrar o lucro): cada dose vale o preço do
   * pacote dividido pelas doses que ele rende; premium usa as trocas (o café em grãos no lugar do pó). A fornada (o bolo
   * inteiro) divide pelas fatias. Uma casa decimal.
   */
  costOf(recipeId: string, quality: Quality = 'simple'): number {
    const r = this.recipe(recipeId);
    if (!r) return 0;
    let total = 0;
    for (const [id, n] of Object.entries(r.ingredients)) {
      const item = this.h.content.items[quality === 'premium' ? (r.premium?.[id] ?? id) : id];
      if (item) total += (item.price / (item.servings ?? 1)) * n;
    }
    if (r.batch) total /= r.batch.yields;
    return Math.round(total * 10) / 10;
  }

  priceOf(recipeId: string, quality: Quality = 'simple'): number {
    const base = this.recipe(recipeId)?.price ?? 0;
    return quality === 'premium' ? Math.round(base * this.cfg.premiumPriceMultiplier) : base;
  }

  // ---------- Capacidade e lugares ----------

  /** Já tem tantos clientes atendidos (fora da fila) quanto cabem? */
  private isFull(): boolean {
    return this.st.service.customers.filter((c) => c.stage !== 'queue').length >= this.capacity().total;
  }

  /** Esta receita pode ser servida neste tipo de lugar? (pela louça: service.json, servedAt) */
  servesAt(r: RecipeDef, kind: ServiceKind): boolean {
    return this.cfg.servedAt[r.vessel]?.includes(kind) ?? false;
  }

  /**
   * Quantos clientes cabem agora e de que forma: lugares (em pé e assentos) e louça que não está suja
   * (limpa + já servida), contadas por tipo. Só conta a louça que as receitas do quadro usam.
   */
  capacity(): CapacityView {
    const vessels: Record<Vessel, number> = { cup: 0, glass: 0, plate: 0 };
    for (const v of VESSELS) vessels[v] = this.st.dishes[v] ?? 0;
    for (const i of [...this.st.hands, ...this.st.surfaces.map((s) => s.item)]) if (i.kind === 'drink') vessels[i.vessel] += 1;
    for (const c of this.st.service.customers) {
      const v = c.stage === 'drinking' ? this.recipe(c.recipe ?? '')?.vessel : undefined;
      if (v) vessels[v] += 1;
    }
    const spots = this.spots();
    return capacityOf({
      vessels,
      standingSpots: spots.filter((s) => s.kind === 'standing').length,
      seats: spots.filter((s) => s.kind === 'table').length,
      servedAt: this.cfg.servedAt,
      // Louça das receitas do quadro (esgotar ingrediente não muda a capacidade); quadro vazio: toda a louça.
      menuVessels: new Set(this.st.menu.length > 0 ? this.st.menu.flatMap((id) => this.recipe(id)?.vessel ?? []) : VESSELS),
    });
  }

  /** Lugares de atendimento: em pé na frente do balcão; sentado numa cadeira ao lado de uma mesa. */
  spots(): { kind: ServiceKind; spot: Cell; dishAt: Cell }[] {
    const map = this.h.homeMap();
    const solid = solidGrid(map, this.h.content.catalog);
    const free = ([c, r]: Cell) => r >= 0 && c >= 0 && r < solid.length && c < solid[0]!.length && !solid[r]![c];
    const items = this.h.content.items;
    const withTag = (tag: string) => this.st.placed.filter((p) => items[p.item]?.tags.includes(tag));
    const out: { kind: ServiceKind; spot: Cell; dishAt: Cell }[] = [];
    const busyCounters = new Set(this.st.placed.filter((p) => items[p.item]?.placeOn).map((p) => `${p.at[0]},${p.at[1]}`));
    // Em pé: em volta das bancadas de parede e das mesas altas (item.stand), virado para elas. Sem nenhuma, na frente do
    // balcão (o café do começo), como antes.
    const stands = this.st.placed.filter((p) => items[p.item]?.stand);
    const taken = new Set<string>();
    const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
    for (const p of stands) {
      const stand = items[p.item]!.stand!;
      const cells = this.cellsOfPlaced(p.item, p.at);
      const own = new Set(cells.map(([c, r]) => `${c},${r}`));
      const base = Math.max(...cells.map(([, r]) => r));
      for (const [c, r] of cells) {
        if (!stand.allRows && r !== base) continue;
        for (const side of stand.sides) {
          const spot: Cell = [c + STEP[side][0], r + STEP[side][1]];
          const k = `${spot[0]},${spot[1]}`;
          if (own.has(k) || taken.has(k) || !free(spot)) continue;
          taken.add(k);
          out.push({ kind: 'standing', spot, dishAt: [c, r] });
        }
      }
    }
    if (stands.length === 0) {
      for (const p of withTag(this.cfg.standingTag)) {
        for (const [c, r] of this.cellsOfPlaced(p.item, p.at)) {
          if (busyCounters.has(`${c},${r}`)) continue;
          const below: Cell = [c, r + 1];
          if (free(below)) out.push({ kind: 'standing', spot: below, dishAt: [c, r] });
        }
      }
    }
    // Mesa com algo em cima (um vaso): a bebida não tem onde ficar; aquela célula não serve de mesa.
    const tables = withTag(this.cfg.tableTag).flatMap((p) => this.cellsOfPlaced(p.item, p.at)).filter(([c, r]) => !busyCounters.has(`${c},${r}`));
    for (const chair of withTag(this.cfg.chairTag)) {
      const [c, r] = chair.at;
      const table = tables.find(([tc, tr]) => Math.abs(tc - c) + Math.abs(tr - r) === 1);
      if (table) out.push({ kind: 'table', spot: [c, r], dishAt: table });
    }
    // Só os lugares com caminho desde a porta da rua (QA B2): fechado por móveis, ninguém senta ali (antes, o cliente
    // ia em L e passava por cima dos móveis). Também some da capacidade.
    const door = this.h.content.map.doors?.find((d) => d.id === (this.cfg.entranceDoor ?? 'door.street'))?.at;
    if (!door) return out;
    const canReach = reachable(solid, [door[0], door[1]]);
    return out.filter((s) => canReach(s.spot));
  }

  private freeSpots(): { kind: ServiceKind; spot: Cell; dishAt: Cell }[] {
    const taken = this.st.service.customers.filter((c) => c.stage !== 'queue').map((c) => c.spot);
    const mine = this.h.playerSeat();
    if (mine) taken.push(mine);
    return this.spots().filter((s) => !taken.some((t) => same(t, s.spot)));
  }

  /**
   * Um lugar livre que tenha pedido possível (em pé ou na mesa). Antes, o primeiro da lista, e o balcão vinha primeiro:
   * ninguém sentava enquanto sobrasse lugar no balcão. Agora só fica em pé quem não acha cadeira livre (seatChance: 1),
   * e o lugar é sorteado entre os livres daquele tipo (espalha pelo salão).
   */
  private usableSpot(): { kind: ServiceKind; spot: Cell; dishAt: Cell } | undefined {
    const recipes = this.orderable();
    const usable = this.freeSpots().filter((s) => recipes.some((r) => this.servesAt(r, s.kind)));
    if (usable.length <= 1) return usable[0];
    const tables = usable.filter((s) => s.kind === 'table');
    const standing = usable.filter((s) => s.kind !== 'table');
    const rng = this.h.rng();
    const pool = tables.length === 0 ? standing : standing.length === 0 ? tables : rng.chance(this.cfg.seatChance ?? 1) ? tables : standing;
    return pool[rng.int(0, pool.length - 1)];
  }

  /**
   * Por que nenhum cliente novo entra, com o café aberto: quadro vazio ou tudo do quadro esgotado (o motivo mais
   * comum entre as receitas: louça, ingrediente ou equipamento). null = está entrando gente normalmente.
   */
  arrivalsBlocked(): 'empty_menu' | 'vessel' | 'ingredients' | 'equipment' | null {
    if (!this.isOpen()) return null;
    if (this.st.menu.length === 0) return 'empty_menu';
    if (this.orderable().length > 0) return null;
    const statuses = this.st.menu.map((id) => this.recipeStatus(id));
    return (['vessel', 'ingredients', 'equipment'] as const).find((st) => statuses.includes(st)) ?? 'equipment';
  }

  /** Uma receita do quadro já tem o que ela pede na despensa (a louça não conta). */
  menuStocked(): boolean {
    return this.st.menu.some((id) => ['available', 'vessel'].includes(this.recipeStatus(id)));
  }

  /** O que falta na despensa para esta receita; `bag`: está comprado, mas ainda na mochila. */
  missingFor(recipeId: string): { itemId: string; bag: boolean }[] {
    const r = this.recipe(recipeId);
    if (!r) return [];
    const have = (id: string) => this.doses(id) + (r.premium?.[id] ? this.doses(r.premium[id]!) : 0);
    return Object.entries(r.ingredients)
      .filter(([id, need]) => have(id) < need)
      .map(([itemId]) => ({ itemId, bag: (this.st.inventory[itemId] ?? 0) > 0 }));
  }

  /** Tem receita no quadro, mas nenhuma sai: falta ingrediente na despensa (decisão 294). */
  menuNeedsIngredients(): boolean {
    if (this.st.menu.length === 0) return false;
    const statuses = this.st.menu.map((id) => this.recipeStatus(id));
    return !statuses.includes('available') && statuses.includes('ingredients');
  }

  /** O atendimento já existe (marco/condição dos dados), aberto ou não agora. */
  enabled(): boolean {
    return this.h.evaluate(this.cfg.enabledWhen);
  }

  /** O atendimento está funcionando agora (marco/condição dos dados + horário escolhido)? */
  isOpen(): boolean {
    // A placa de um evento (feira de adoção, Dia do Gato...) na porta: hoje o atendimento não abre.
    if (festivalClosesCafe(this.st.festivals, this.h.content.festivals, this.st.day)) return false;
    // O dia da campanha da CED (ela no beco com a Fernanda): o café não abre.
    const ced = this.st.ced?.campaign;
    if (ced && ced.day === this.st.day && (ced.stage === 'meet' || ced.stage === 'capture' || ced.stage === 'clinic')) return false;
    // Natal: fecha mais cedo (data/festive.json: secretSanta.closeAt).
    const xmas = this.h.content.festive.secretSanta;
    if (isChristmas(this.h.content.seasons, xmas, this.st.day) && this.st.time >= parseClock(xmas.closeAt)) return false;
    // Noite das Abóboras: fecha mais cedo (data/festive.json: halloween.closeAt).
    const hw = this.h.content.festive.halloween;
    if (isHalloween(this.h.content.seasons, hw, this.st.day) && this.st.time >= parseClock(hw.closeAt)) return false;
    // Encontro da estação (piquenique, noite do sorvete): fecha mais cedo (data/festive.json: gatherings).
    const g = this.h.gatheringToday();
    if (g && this.st.time >= parseClock(g.closeAt)) return false;
    return this.enabled() && isOpenAt(this.todaySchedule(), this.weekday(), this.st.time);
  }

  /** Hora do almoço agora (com o café aberto): não chega cliente novo; quem está na fila e quem já pediu termina, com a paciência parada. */
  lunchNow(): boolean {
    return this.isOpen() && inLunch(this.todaySchedule(), this.cfg.schedule, this.st.time);
  }

  // ---------- Horário de funcionamento ----------

  /** O horário escolhido no app (o dos próximos dias): o da jogadora, se ainda vale pelas regras, ou o padrão dos dados. */
  schedule(): Schedule {
    const s = this.st.schedule;
    return s && !scheduleProblem(s, this.cfg.schedule) ? s : this.cfg.schedule.default;
  }

  /** O horário de hoje: o de quando o dia começou (mudar no app hoje só vale amanhã). */
  todaySchedule(): Schedule {
    const t = this.st.service.today;
    return t && t.day === this.st.day ? t.schedule : this.schedule();
  }

  /** O horário mudou hoje (o app mostra que vale a partir de amanhã)? */
  scheduleChangesTomorrow(): boolean {
    return this.st.service.today?.day === this.st.day && JSON.stringify(this.st.service.today.schedule) !== JSON.stringify(this.schedule());
  }

  /** O atendimento abre neste dia do jogo (liberado, dia aberto no horário e sem evento fechando o café)? */
  opensOn(day: number): boolean {
    if (festivalClosesCafe(this.st.festivals, this.h.content.festivals, day)) return false;
    return this.enabled() && (day === this.st.day ? this.todaySchedule() : this.schedule()).days[this.weekday(day)] === true;
  }

  /** Dia da semana de hoje (0 = segunda). */
  weekday(day = this.st.day): number {
    return weekdayOf(day, this.h.content.seasons.startWeekday);
  }

  /** Muda o horário (app "Horário"): vale a partir de amanhã; hoje segue o horário de quando o dia começou. */
  setSchedule(s: Schedule): ServiceResult {
    const problem = scheduleProblem(s, this.cfg.schedule);
    if (problem) return { ok: false, reason: problem };
    // Primeira mudança do dia: guarda o horário de hoje como estava.
    const sv = this.st.service;
    if (sv.today?.day !== this.st.day) sv.today = { day: this.st.day, schedule: structuredClone(this.schedule()) };
    this.st.schedule = { days: [...s.days], open: s.open, close: s.close, ...(s.lunch !== undefined ? { lunch: s.lunch } : {}), ...(s.lunchMinutes !== undefined ? { lunchMinutes: s.lunchMinutes } : {}) };
    this.h.bus.emit('schedule.changed', { schedule: this.st.schedule });
    return { ok: true };
  }

  /** Próxima abertura (dia do jogo e hora), quando está fechado agora. */
  nextOpening(): { day: number; open: string } | null {
    const w = this.h.content.seasons.startWeekday;
    // Hoje ainda vai abrir (pelo horário de hoje)? Senão, a próxima pelo horário escolhido, a partir de amanhã.
    const today = nextOpening(this.todaySchedule(), this.st.day, this.st.time, w);
    if (today?.day === this.st.day) return today;
    return nextOpening(this.schedule(), this.st.day + 1, 0, w);
  }

  // ---------- Relógio ----------

  /**
   * Ela está em frente à pia? A cena avisa a cada quadro. Lavar na pia é à mão: fora dela, a lavagem pausa (a
   * lava-louças lava sozinha). Padrão true (sem cena, como nos testes, a pia lava direto).
   */
  private sinkAttended = true;
  /**
   * A lavagem anda só depois do E (começar ou continuar): saindo da frente da pia, para; voltando, espera outro E.
   * Ao abrir o jogo com louça lavando, fica parada até o E.
   */
  private sinkRunning = false;
  /** Minuto do último tick, para saber quanto tempo a lavagem ficou pausada. */
  private lastTickAt: number | null = null;

  setSinkAttended(attended: boolean): void {
    if (attended === this.sinkAttended) return;
    this.sinkAttended = attended;
    if (attended) return;
    // Saiu da frente da pia: a lavagem para e só volta com o E. Avisa se estava lavando.
    const was = this.sinkRunning;
    this.sinkRunning = false;
    if (this.st.sink.washing && was) this.h.bus.emit('sink.paused', { paused: true });
  }

  /** Lavando na pia, mas pausado (ela saiu da frente da pia e ainda não apertou E de novo). */
  sinkPaused(): boolean {
    return !!this.st.sink.washing && !(this.sinkAttended && this.sinkRunning);
  }

  /** A cada minuto de jogo: etapas ficam prontas, a pia lava, clientes esperam/consomem/vão embora, chegam novos. */
  tick(): void {
    const now = this.now();
    const passed = this.lastTickAt === null ? 0 : Math.max(0, now - this.lastTickAt);
    this.lastTickAt = now;
    this.waiterTick(now);
    const sv = this.st.service;
    // Almoço: a paciência de quem espera (na fila ou pelo pedido) fica parada; quem está consumindo segue.
    // Ela fora do café (foi buscar ingrediente, por exemplo): a paciência corre só awayPatienceRate do normal.
    const slack = this.lunchNow()
      ? passed
      : this.st.location !== this.h.content.map.id
        ? passed * (1 - Math.min(1, Math.max(0, this.cfg.awayPatienceRate ?? 1)))
        : 0;
    if (slack > 0) for (const c of sv.customers) if (c.stage === 'queue' || c.stage === 'waiting') c.until += slack;
    for (const c of sv.customers) if (c.npc && c.stage !== 'drinking') c.until = now + this.cfg.patienceMinutes;
    // Gatos perto de quem espera o pedido (decisão 310): feliz, a espera dura mais; mal cuidado, menos.
    const bonus = this.cfg.catBonus;
    if (bonus && passed > slack && this.h.catsNear) {
      for (const c of sv.customers) {
        if (c.stage !== 'waiting') continue;
        const eff = catEffect(this.h.catsNear(c.spot, bonus.reach), bonus);
        c.until += patienceShift(passed - slack, eff.patience);
      }
    }
    // Etapas prontas: aparecem no equipamento (a última vira o pedido; as outras, massa para a próxima etapa).
    for (const prep of [...sv.preps]) {
      if (prep.readyAt > now) continue;
      const station = this.st.placed.find((p) => p.uid === prep.stationUid);
      const r = this.recipe(prep.recipe);
      if (!station || !r) {
        sv.preps = sv.preps.filter((p) => p !== prep);
        continue;
      }
      if (this.surfaceAt(station.at)) continue; // equipamento ocupado: espera tirarem o que está nele
      sv.preps = sv.preps.filter((p) => p !== prep);
      const last = prep.step >= r.steps.length - 1;
      if (last && r.batch) {
        this.st.surfaces.push({ at: [...station.at], item: { kind: 'cake', recipe: r.id, portions: r.batch.yields, quality: prep.quality } });
        // Sem vitrine: uma vez no jogo, a dica de que a vitrine organiza as fornadas (dá para servir do balcão).
        if (this.displaysPlaced().length === 0 && !this.st.flags['hint.display']) {
          this.st.flags['hint.display'] = true;
          this.h.bus.emit('hint.display', {});
        }
      } else if (last) {
        this.st.dishes[r.vessel] = (this.st.dishes[r.vessel] ?? 0) - 1;
        this.st.surfaces.push({ at: [...station.at], item: { kind: 'drink', recipe: r.id, vessel: r.vessel, quality: prep.quality } });
      } else {
        this.st.surfaces.push({ at: [...station.at], item: { kind: 'wip', recipe: r.id, step: prep.step + 1, quality: prep.quality } });
      }
      this.h.bus.emit('prep.ready', { stationUid: station.uid, recipeId: r.id, final: last });
    }
    // Pia: só lava com ela em frente; fora, o fim da lavagem anda junto com o relógio (pausa).
    const washing = this.st.sink.washing;
    if (washing && this.sinkPaused()) washing.readyAt += passed;
    if (washing && washing.readyAt <= now) {
      for (const v of VESSELS) this.st.dishes[v] = (this.st.dishes[v] ?? 0) + (washing.load[v] ?? 0);
      this.st.sink.washing = null;
      this.h.bus.emit('dish.washed', { count: loadCount(washing.load) });
    }
    // Consertos do Tião que terminaram: volta a funcionar, com o contador do zero e outro limite sorteado.
    const cfgBreak = this.cfg.breakdown;
    for (const [uid, w] of Object.entries(this.st.wear)) {
      if (w.repairUntil === undefined || w.repairUntil > now || !cfgBreak) continue;
      this.st.wear[uid] = { uses: 0, breaksAt: this.h.rng().int(cfgBreak.minUses, cfgBreak.maxUses) };
      this.h.bus.emit('equipment.repaired', { uid, itemId: this.itemOf(uid) });
    }
    // Lava-louças.
    for (const [uid, w] of Object.entries(this.st.washers)) {
      if (!w.washing || w.washing.readyAt > now) continue;
      for (const v of VESSELS) this.st.dishes[v] = (this.st.dishes[v] ?? 0) + (w.washing.load[v] ?? 0);
      const count = loadCount(w.washing.load);
      w.washing = null;
      this.h.bus.emit('dish.washed', { count });
      this.h.bus.emit('washer.changed', { uid, load: loadCount(w.load), washing: false });
    }
    // Clientes.
    for (const c of [...sv.customers]) {
      if ((c.stage === 'waiting' || c.stage === 'queue') && now >= c.until) this.leave(c, false, true);
      else if (c.stage === 'drinking' && now >= c.until) {
        // Avalia antes de deixar a xícara: a louça dele não conta como sujeira na nota dele.
        this.leave(c, true, true);
        this.leaveDish(c);
      }
    }
    // Fechou: quem estava na fila vai embora (sem bronca: o café fechou). Quem já está no lugar termina.
    if (!this.isOpen()) for (const c of sv.customers.filter((x) => x.stage === 'queue')) this.leave(c, true);
    // Fila: quem esperava ganha um lugar livre (se ainda cabe gente: lugares e louça).
    // O convidado que já pediu e não foi atendido também vai, sem avaliar (senão, seguraria ela no café).
    if (!this.isOpen()) for (const c of sv.customers.filter((x) => x.npc && x.stage === 'waiting')) this.leave(c, true);
    for (const c of sv.customers.filter((x) => x.stage === 'queue')) {
      const spot = this.isFull() ? undefined : c.npc ? this.guestSpot() : this.usableSpot();
      if (!spot && c.npc) continue;
      if (!spot) break;
      this.seat(c, spot);
    }
    this.maybeSpawn(now);
  }

  private maybeSpawn(now: number): void {
    const sv = this.st.service;
    if (!this.isOpen()) return;
    // Almoço: por uma hora, ninguém novo chega (a fila e quem já pediu continuam, sem perder a paciência).
    if (this.lunchNow()) return;
    // Prejuízo: com gatos doentes demais, as pessoas não querem entrar (quem já está fica até o fim).
    if (this.h.customersAway()) return;
    if (sv.nextCustomerAt === null) sv.nextCustomerAt = now + this.cfg.firstArrivalMinutes;
    const rush = this.h.rushDue?.() ?? false;
    if (now < sv.nextCustomerAt && !rush) return;
    if (this.orderable().length === 0) return;
    // Lotado (lugares ou louça): quem chega espera na fila, se tiver vaga nela.
    const spot = this.isFull() ? undefined : this.usableSpot();
    const queueFree = this.cfg.queue.filter((q) => !sv.customers.some((c) => c.stage === 'queue' && same(c.spot, q)));
    if (!spot && queueFree.length === 0) return;
    const rng = this.h.rng();
    const pref = this.cfg.preferences;
    const start = queueFree[0] ?? this.cfg.queue[0]!;
    // O visual: um que não esteja no café agora (a mesma pessoa duas vezes só com todos os visuais já lá dentro).
    const inUse = new Set(sv.customers.filter((x) => !x.npc).map((x) => x.look % this.cfg.customerLooks.length));
    const free = this.cfg.customerLooks.map((_, i) => i).filter((i) => !inUse.has(i));
    const look = free.length > 0 ? free[rng.int(0, free.length - 1)]! : rng.int(0, this.cfg.customerLooks.length - 1);
    const c: Customer = {
      id: `c${sv.nextCustomerId++}`,
      look,
      stage: 'queue',
      kind: 'standing',
      spot: [...start],
      dishAt: [...start],
      recipe: null,
      until: now + this.cfg.patienceMinutes,
      favorite: rng.chance(pref.favoriteChance) && this.st.menu.length > 0 ? this.st.menu[rng.int(0, this.st.menu.length - 1)]! : null,
      wantsPremium: rng.chance(pref.premiumLoverChance),
    };
    sv.customers.push(c);
    this.h.bus.emit('customer.entered', { customerId: c.id });
    if (rush) this.h.rushSpawned?.();
    if (spot) this.seat(c, spot);
    else this.h.bus.emit('customer.arrived', { customerId: c.id, recipeId: null });
    // Antes da inauguração, pouca gente sabe do café: o intervalo entre clientes é maior.
    const f = (this.h.state.business === 'inaugurated' ? 1 : (this.cfg.softOpenArrivalFactor ?? 1)) * (this.h.openingArrivalFactor?.() ?? 1) * this.reputationArrivalFactor();
    const [a, b] = this.cfg.arrivalEveryMinutes;
    sv.nextCustomerAt = now + Math.round(rng.int(a, b) * f);
  }

  /** A fama traz gente: o fator do intervalo entre clientes pela reputação de agora (data/service.json: reputationArrival). */
  reputationArrivalFactor(): number {
    const rep = this.h.state.reputation.value;
    const bands = [...(this.cfg.reputationArrival ?? [])].sort((a, b) => a.at - b.at);
    return bands.filter((b) => rep >= b.at).pop()?.factor ?? 1;
  }

  /** O lugar do convidado: uma cadeira; em pé, só se o café não tem nenhuma. */
  private guestSpot(): { kind: ServiceKind; spot: Cell; dishAt: Cell } | undefined {
    const recipes = this.orderable();
    const free = this.freeSpots().filter((s) => recipes.some((r) => this.servesAt(r, s.kind)));
    return free.find((s) => s.kind === 'table') ?? (this.spots().some((s) => s.kind === 'table') ? undefined : free[0]);
  }

  /** O que o convidado pede: o preferido; sem ele, algo de que não desgosta. */
  private guestRecipe(c: Customer, options: RecipeDef[]): RecipeDef {
    const wanted = (c.order ?? []).map((id) => options.find((r) => r.id === id)).find((r) => !!r);
    const dislikes = this.h.content.friendship.friends.find((f) => f.npc === c.npc)?.dislikes ?? [];
    return wanted ?? options.find((r) => !dislikes.includes(r.id)) ?? options[0]!;
  }

  /** Como seria a visita de um convidado agora: tem lugar livre? dá para fazer o que ele quer? */
  guestPreview(order: string[]): { seat: boolean; wanted: boolean } {
    return { seat: !this.isFull() && !!this.guestSpot(), wanted: this.orderable().some((r) => order.includes(r.id)) };
  }

  /** Alguém com nome entra como cliente: senta, pede, paga e vai embora; sem mesa, espera sem perder a paciência. */
  addGuest(npc: string, order: string[]): void {
    const sv = this.st.service;
    const at = this.cfg.queue.find((q) => !sv.customers.some((c) => c.stage === 'queue' && same(c.spot, q))) ?? this.cfg.queue[0]!;
    const c: Customer = {
      id: `c${sv.nextCustomerId++}`, look: 0, npc, order, stage: 'queue', kind: 'standing', spot: [...at], dishAt: [...at], recipe: null,
      until: this.now() + this.cfg.patienceMinutes, favorite: null, wantsPremium: false,
    };
    sv.customers.push(c);
    this.h.bus.emit('customer.entered', { customerId: c.id });
    const spot = this.isFull() ? undefined : this.guestSpot();
    if (spot) this.seat(c, spot);
    else this.h.bus.emit('customer.arrived', { customerId: c.id, recipeId: null });
  }

  /** Vai para o lugar e faz o pedido (do quadro, que dá para fazer, do tipo do lugar; o favorito pesa mais). */
  private seat(c: Customer, spot: { kind: ServiceKind; spot: Cell; dishAt: Cell }): void {
    const options = this.orderable().filter((r) => this.servesAt(r, spot.kind));
    if (options.length === 0) return;
    const rng = this.h.rng();
    const favorite = options.find((r) => r.id === c.favorite);
    const queued = c.stage === 'queue' ? this.used(c) : 0;
    c.waits = { queue: queued, seated: 0 };
    c.stage = 'waiting';
    c.kind = spot.kind;
    c.spot = [...spot.spot];
    c.dishAt = [...spot.dishAt];
    // O favorito pesa mais; o resto, pela procura do momento (quente no inverno e na chuva, gelado no verão).
    c.recipe = c.npc ? this.guestRecipe(c, options).id : favorite && rng.chance(this.cfg.preferences.favoriteWeight) ? favorite.id : pickWeighted(rng, Object.fromEntries(options.map((r) => [r.id, this.demandWeight(r)])));
    c.until = this.now() + this.cfg.patienceMinutes;
    this.h.bus.emit('customer.arrived', { customerId: c.id, recipeId: c.recipe });
  }

  private leaveDish(c: Customer): void {
    const vessel = this.recipe(c.recipe ?? '')?.vessel;
    if (!vessel) return;
    const at = [c.dishAt, c.spot].find((cell) => !this.surfaceAt(cell)) ?? c.spot;
    this.st.surfaces.push({ at: [...at], item: { kind: 'dirty', vessel } });
    this.h.bus.emit('dish.left', { at: [at[0], at[1]], vessel });
  }

  /** Quanto da paciência da etapa atual ele já gastou (0 a 1). */
  private used(c: Customer): number {
    return Math.max(0, Math.min(1, 1 - (c.until - this.now()) / this.cfg.patienceMinutes));
  }

  /**
   * Vai embora. `review`: avalia (1 a 5 estrelas, src/core/review.ts) e a nota vira reputação; quem desiste (`happy`
   * false) dá a nota de desistência. Sem avaliação: o café fechou com ele na fila.
   */
  private leave(c: Customer, happy: boolean, review = false): void {
    this.st.service.customers = this.st.service.customers.filter((x) => x !== c);
    if (!review) {
      this.h.bus.emit('customer.left', { customerId: c.id, happy });
      return;
    }
    // Desistiu (a paciência acabou): conta nas estatísticas e quebra a sequência "ninguém sai de mãos vazias".
    if (!happy) recordGaveUp(this.st.stats);
    const cfg = this.cfg.review;
    const stars = reviewStars(cfg, c.waits ?? { queue: 0, seated: 0 }, this.h.hallDirt(), !happy, c.wrongOrder === true, c.premium === true);
    recordReview(this.st.stats, stars);
    // A reputação do atendimento vem uma vez por dia, pela média (session: statsAtDayEnd).
    this.h.bus.emit('customer.left', { customerId: c.id, happy, stars, reputation: 0 });
  }

  /** Fim do dia: clientes vão embora (a louça em uso volta limpa), preparos param, o saco vai para o estoque e o gato fica em casa. */
  endOfDay(): void {
    const sv = this.st.service;
    for (const c of sv.customers) {
      const v = c.stage === 'drinking' ? this.recipe(c.recipe ?? '')?.vessel : undefined;
      if (v) this.st.dishes[v] = (this.st.dishes[v] ?? 0) + 1;
    }
    sv.customers = [];
    sv.preps = [];
    sv.nextCustomerAt = null;
    this.st.hands = this.st.hands.filter((x) => !exclusive(x));
  }

  // ---------- Ações da personagem ----------

  // ---------- Robô garçom ----------
  // Uma viagem por vez: sai da base até a louça suja mais perto (o tempo pela distância), pega e já deixa na pia ou na
  // lava-louças (o jogo mostra ele levando). A viagem não vai para o save: carregado no meio, ele recomeça da base e a
  // louça continua na mesa.

  /** A viagem em andamento (até a louça em `dishAt`, chegando em `arriveAt`) e até quando ele descansa na base. */
  private waiterTrip: { dishAt: Cell; arriveAt: number } | null = null;
  /**
   * Robô que serve: a viagem até o pedido pronto (`toDrink`) e dali até o cliente (`toCustomer`). O pedido fica na
   * superfície até a entrega (o jogo esconde o que ele está levando: waiterCarrying); carregado no meio, ele recomeça.
   */
  private serveTrip: { drinkAt: Cell; customerId: string; recipe: string; phase: 'toDrink' | 'toCustomer'; arriveAt: number } | null = null;

  /** O pedido que o robô está levando agora (a célula de onde ele saiu), para o jogo não desenhar no balcão. */
  waiterCarrying(): Cell | null {
    return this.serveTrip?.phase === 'toCustomer' ? this.serveTrip.drinkAt : null;
  }

  /** O pedido pronto nesta célula, se ainda for o mesmo (ninguém pegou). */
  private readyAt(at: Cell, recipe: string): Extract<HandItem, { kind: 'drink' }> | undefined {
    const s = this.st.surfaces.find((x) => same(x.at, at) && x.item.kind === 'drink' && x.item.recipe === recipe);
    return s?.item as Extract<HandItem, { kind: 'drink' }> | undefined;
  }

  /** Quem ainda espera aquele pedido (sentado ou em pé, no lugar). */
  private waitingFor(customerId: string, recipe: string): Customer | undefined {
    return this.st.service.customers.find((c) => c.id === customerId && c.stage === 'waiting' && c.recipe === recipe);
  }

  /** A viagem de servir: chega no pedido, leva até o cliente e entrega (ou desiste, se algo mudou no caminho). */
  private serveTick(now: number, robot: PlacedItem, def: { cellsPerMinute: number; restMinutes: number }): void {
    const t = this.serveTrip!;
    if (now < t.arriveAt) return;
    const c = this.waitingFor(t.customerId, t.recipe);
    const item = this.readyAt(t.drinkAt, t.recipe);
    const giveUp = (from: Cell) => {
      this.serveTrip = null;
      this.waiterRestUntil = now + Math.ceil(steps(from, robot.at) / def.cellsPerMinute) + def.restMinutes;
      this.h.bus.emit('waiter.served', { at: [from[0], from[1]], ok: false });
    };
    if (t.phase === 'toDrink') {
      if (!c || !item) return giveUp(t.drinkAt);
      t.phase = 'toCustomer';
      t.arriveAt = now + Math.max(1, Math.ceil(steps(t.drinkAt, c.spot) / def.cellsPerMinute));
      this.h.bus.emit('waiter.serving', { from: [t.drinkAt[0], t.drinkAt[1]], to: [c.spot[0], c.spot[1]], recipe: t.recipe });
      return;
    }
    // Ela pegou o pedido do balcão, ou o cliente desistiu no caminho: o pedido fica onde estava.
    if (!c || !item) return giveUp(c?.spot ?? t.drinkAt);
    this.st.surfaces = this.st.surfaces.filter((x) => x.item !== item);
    this.serveTrip = null;
    this.deliver(c, item, false);
    this.waiterRestUntil = now + Math.ceil(steps(c.spot, robot.at) / def.cellsPerMinute) + def.restMinutes;
    this.h.bus.emit('waiter.served', { at: [c.spot[0], c.spot[1]], ok: true });
  }

  /** Um pedido pronto para quem espera exatamente ele: o de quem espera há mais tempo, o pronto mais perto da base. */
  private serveJob(robot: PlacedItem): { drinkAt: Cell; customer: Customer } | null {
    const waiting = this.st.service.customers.filter((c) => c.stage === 'waiting' && c.recipe).sort((a, b) => a.until - b.until);
    for (const c of waiting) {
      const ready = this.st.surfaces
        .filter((s) => s.item.kind === 'drink' && s.item.recipe === c.recipe)
        .sort((a, b) => steps(a.at, robot.at) - steps(b.at, robot.at))[0];
      if (ready) return { drinkAt: [...ready.at], customer: c };
    }
    return null;
  }
  private waiterRestUntil = 0;

  /** A base do robô garçom posicionada no café, se tiver. */
  waiterRobot(): PlacedItem | undefined {
    return this.st.placed.find((p) => this.h.content.items[p.item]?.waiter);
  }

  /** Onde a louça vai: a lava-louças com lugar (e não quebrada), senão a pia com lugar; null = tudo cheio. */
  private waiterTarget(): { kind: 'washer'; uid: string; at: Cell } | { kind: 'sink'; at: Cell } | null {
    for (const p of this.st.placed) {
      const def = this.h.content.items[p.item]?.washer;
      if (!def || this.isBroken(p.uid)) continue;
      if (loadCount(this.washerState(p.uid).load) < def.capacity) return { kind: 'washer', uid: p.uid, at: p.at };
    }
    if (loadCount(this.st.sink.load) < this.cfg.sinkCapacity && !this.st.sink.washing) return { kind: 'sink', at: this.sinkCell() };
    return null;
  }

  /**
   * A viagem leva o tempo do caminho (células, sem diagonal) na velocidade dele: um pouco mais devagar que o desenho, para
   * o robô chegar na mesa antes de a louça sumir dela.
   */
  private waiterTick(now: number): void {
    const robot = this.waiterRobot();
    const def = robot ? this.h.content.items[robot.item]?.waiter : undefined;
    if (!robot || !def) {
      this.waiterTrip = null;
      this.serveTrip = null;
      return;
    }
    if (this.serveTrip) {
      if (def.serves) return this.serveTick(now, robot, def);
      this.serveTrip = null; // voltou a ser o robô só de louça
    }
    if (this.waiterTrip) {
      if (now < this.waiterTrip.arriveAt) return;
      const at = this.waiterTrip.dishAt;
      this.waiterTrip = null;
      const i = this.st.surfaces.findIndex((s) => same(s.at, at) && s.item.kind === 'dirty');
      const target = this.waiterTarget();
      // A volta: da louça até a pia (ou a lava-louças) e de lá até a base, e um descanso. Sem louça (ela pegou antes) ou
      // com tudo cheio no caminho, ele volta direto, de mãos vazias.
      const back = !target || i < 0 ? steps(at, robot.at) : steps(at, target.at) + steps(target.at, robot.at);
      this.waiterRestUntil = now + Math.ceil(back / def.cellsPerMinute) + def.restMinutes;
      if (i < 0 || !target) return;
      const [dish] = this.st.surfaces.splice(i, 1);
      const vessel = (dish!.item as { vessel: Vessel }).vessel;
      if (target.kind === 'washer') {
        const w = this.washerState(target.uid);
        w.load[vessel] = (w.load[vessel] ?? 0) + 1;
        this.h.bus.emit('washer.changed', { uid: target.uid, load: loadCount(w.load), washing: !!w.washing });
      } else {
        this.st.sink.load[vessel] = (this.st.sink.load[vessel] ?? 0) + 1;
        this.h.bus.emit('sink.changed', { load: loadCount(this.st.sink.load) });
      }
      this.h.bus.emit('waiter.picked', { at: [at[0], at[1]], vessel, to: [target.at[0], target.at[1]] });
      return;
    }
    if (now < this.waiterRestUntil) return;
    // Servir vem antes da louça: cliente esperando é a prioridade.
    const job = def.serves ? this.serveJob(robot) : null;
    if (job) {
      this.serveTrip = { drinkAt: job.drinkAt, customerId: job.customer.id, recipe: job.customer.recipe!, phase: 'toDrink', arriveAt: now + Math.max(1, Math.ceil(steps(job.drinkAt, robot.at) / def.cellsPerMinute)) };
      this.h.bus.emit('waiter.going', { at: [job.drinkAt[0], job.drinkAt[1]] });
      return;
    }
    if (!this.waiterTarget()) return;
    // A louça suja mais perto da base (nas mesas e no balcão; a da mão dela não).
    const dish = this.st.surfaces.filter((s) => s.item.kind === 'dirty').sort((a, b) => steps(a.at, robot.at) - steps(b.at, robot.at))[0];
    if (!dish) return;
    this.waiterTrip = { dishAt: [...dish.at], arriveAt: now + Math.max(1, Math.ceil(steps(dish.at, robot.at) / def.cellsPerMinute)) };
    this.h.bus.emit('waiter.going', { at: [dish.at[0], dish.at[1]] });
  }

  surfaceAt(at: Cell): SurfaceItem | undefined {
    return this.st.surfaces.find((s) => same(s.at, at));
  }

  /**
   * No equipamento: se ela traz a massa da etapa anterior, começa a próxima etapa; senão, começa a primeira etapa
   * do pedido mais antigo que este equipamento sabe começar e que ninguém está fazendo. Sem pedido, faz `extra`
   * (uma receita do cardápio que ela escolheu), se o equipamento ainda não tem um item sem dono.
   */
  prepare(stationUid: string, extra?: string): ServiceResult {
    const equipment = this.equipmentOf(stationUid);
    const sv = this.st.service;
    if (!equipment) return { ok: false, reason: 'nothing_to_prepare' };
    if (this.isBroken(stationUid)) return { ok: false, reason: 'broken' };
    if (sv.preps.some((p) => p.stationUid === stationUid)) return { ok: false, reason: 'station_busy' };
    const station = this.st.placed.find((p) => p.uid === stationUid)!;
    if (this.surfaceAt(station.at)) return { ok: false, reason: 'station_busy' };
    // Massa trazida na mão.
    const w = this.st.hands.findIndex((h) => h.kind === 'wip' && this.recipe(h.recipe)?.steps[h.step]?.equipment === equipment);
    if (w >= 0) {
      const [wip] = this.st.hands.splice(w, 1);
      if (wip!.kind !== 'wip') return { ok: false, reason: 'nothing_to_prepare' };
      const r = this.recipe(wip!.recipe)!;
      sv.preps.push({ stationUid, recipe: r.id, step: wip!.step, quality: wip!.quality ?? 'simple', readyAt: this.now() + r.steps[wip!.step]!.minutes });
      this.h.bus.emit('prep.started', { stationUid, recipeId: r.id });
      this.handsChanged();
      this.wearOut(stationUid);
      return { ok: true };
    }
    // Receita escolhida por ela: é essa que sai (mesmo com cliente esperando outra coisa).
    const pending = extra ? undefined : this.pendingFor(equipment);
    if (!pending && !extra) return { ok: false, reason: this.idleReason(equipment) };
    if (!pending && !this.extraRecipes(stationUid).includes(extra!)) return { ok: false, reason: this.idleReason(equipment) };
    const r = this.recipe(pending?.recipe ?? extra!)!;
    const ing = this.ingredientsAt(r, equipment);
    if (!ing.ok) return { ok: false, reason: 'no_ingredients' };
    if (!r.batch && this.cleanFree(r.vessel) < 1) return { ok: false, reason: 'no_vessel' };
    for (const [item, n] of ing.use) this.useDoses(item, n);
    sv.preps.push({ stationUid, recipe: r.id, step: 0, quality: ing.quality, readyAt: this.now() + r.steps[0]!.minutes });
    this.h.bus.emit('prep.started', { stationUid, recipeId: r.id });
    this.wearOut(stationUid);
    return { ok: true };
  }

  // ---------- Quebra e conserto (o Tião) ----------

  /** Conta um uso; quando chega no limite sorteado (breakdown.minUses a maxUses), o equipamento quebra. */
  private wearOut(uid: string): void {
    const cfg = this.cfg.breakdown;
    if (!cfg) return;
    const w = (this.st.wear[uid] ??= { uses: 0, breaksAt: this.h.rng().int(cfg.minUses, cfg.maxUses) });
    w.uses++;
    if (w.broken || w.uses < w.breaksAt) return;
    w.broken = true;
    this.h.bus.emit('equipment.broke', { uid, itemId: this.itemOf(uid) });
  }

  private itemOf(uid: string): string {
    return this.st.placed.find((p) => p.uid === uid)?.item ?? '';
  }

  /** Quebrado (ainda sem conserto pronto; com o Tião trabalhando também conta). */
  isBroken(uid: string): boolean {
    return !!this.st.wear[uid]?.broken;
  }

  /** O Tião está consertando agora. */
  isRepairing(uid: string): boolean {
    return this.st.wear[uid]?.repairUntil !== undefined;
  }

  /** Equipamentos quebrados no café (uids), para o aviso do balão. */
  brokenEquipment(): string[] {
    return Object.keys(this.st.wear).filter((uid) => this.isBroken(uid) && this.st.placed.some((p) => p.uid === uid));
  }

  /** Chama o Tião: ele vem na hora e conserta em breakdown.repairMinutes, por breakdown.repairPrice moedas. */
  callRepair(uid: string): ServiceResult {
    const cfg = this.cfg.breakdown;
    const w = this.st.wear[uid];
    if (!cfg || !w?.broken) return { ok: false, reason: 'nothing_here' };
    if (w.repairUntil !== undefined) return { ok: false, reason: 'station_busy' };
    if (this.st.money < cfg.repairPrice) return { ok: false, reason: 'no_money' };
    this.h.addMoney(-cfg.repairPrice, `repair:${this.itemOf(uid)}`);
    w.repairUntil = this.now() + cfg.repairMinutes;
    this.h.bus.emit('equipment.repair_started', { uid, itemId: this.itemOf(uid) });
    return { ok: true };
  }

  /** Quanto do conserto já foi (0 a 1), para a barra; undefined = ninguém consertando. */
  repairProgress(uid: string): number | undefined {
    const until = this.st.wear[uid]?.repairUntil;
    const cfg = this.cfg.breakdown;
    if (until === undefined || !cfg) return undefined;
    return Math.min(1, Math.max(0, 1 - (until - this.now()) / cfg.repairMinutes));
  }

  /** Quantos desta receita já estão a caminho: preparando, massa ou pronto (na mão, no balcão, na mesa). */
  /** Quantos desta receita estão prontos ou a caminho além dos pedidos que já esperam por ela (os sem dono). */
  private spareReady(recipe: string): number {
    const waiting = this.st.service.customers.filter((c) => c.stage === 'waiting' && c.recipe === recipe).length;
    return this.covered(recipe) - waiting;
  }

  private covered(recipe: string): number {
    return (
      this.st.service.preps.filter((p) => p.recipe === recipe).length * (this.recipe(recipe)?.batch?.yields ?? 1) +
      this.displayPortions(recipe) +
      [...this.st.hands, ...this.st.surfaces.map((s) => s.item)].filter((i) => (i.kind === 'drink' || i.kind === 'wip') && i.recipe === recipe).length
    );
  }

  /** Cliente esperando um pedido que começa neste equipamento e ainda não tem nada a caminho (preparando, massa ou pronto). */
  private pendingFor(equipment: string): Customer | undefined {
    const waiting = this.st.service.customers.filter((c) => c.stage === 'waiting' && c.recipe && this.startsAt(this.recipe(c.recipe), equipment));
    return waiting.find((c) => waiting.filter((x) => x.recipe === c.recipe).indexOf(c) >= this.covered(c.recipe!));
  }

  /** Itens sem dono das receitas que começam neste equipamento: a caminho além dos pedidos esperando. */
  extraCount(equipment: string): number {
    const waiting = this.st.service.customers.filter((c) => c.stage === 'waiting');
    return Object.values(this.h.content.recipes)
      .filter((r) => this.startsAt(r, equipment))
      .reduce((n, r) => n + Math.max(0, this.covered(r.id) - waiting.filter((c) => c.recipe === r.id).length), 0);
  }

  /**
   * Sem pedido: as receitas do cardápio (liberadas) que ela pode adiantar neste equipamento, na ordem do quadro, e os
   * especiais do dia. Sem limite de itens sem dono (eles vão para as mesas); o equipamento só segura um pronto por vez.
   */
  extraRecipes(stationUid: string): string[] {
    const equipment = this.equipmentOf(stationUid);
    if (!equipment) return [];
    const menu = this.st.menu.filter((id) => this.startsAt(this.recipe(id), equipment) && this.recipeStatus(id) !== 'locked');
    return [...menu, ...this.specialRecipes(stationUid)];
  }

  /**
   * A lista do E no equipamento: as receitas que dá para começar aqui agora. Com fornada ainda na vitrine, continua na
   * lista (a cena sempre pergunta e mostra quantas tem); fornada não precisa de prato limpo (só para servir).
   */
  prepareOptions(stationUid: string): string[] {
    const equipment = this.equipmentOf(stationUid);
    if (!equipment) return [];
    return this.extraRecipes(stationUid).filter((id) => {
      const r = this.recipe(id)!;
      if (r.special) return true;
      const status = this.recipeStatus(id);
      if (status !== 'available' && !(status === 'vessel' && r.batch)) return false;
      return this.ingredientsAt(r, equipment).ok && (!!r.batch || this.cleanFree(r.vessel) > 0);
    });
  }

  /** Os especiais liberados hoje (a ceia de Natal) que começam neste equipamento e têm ingrediente: sem limite de sem dono. */
  specialRecipes(stationUid: string): string[] {
    const equipment = this.equipmentOf(stationUid);
    if (!equipment) return [];
    return Object.values(this.h.content.recipes)
      .filter((r) => r.special && this.startsAt(r, equipment) && this.recipeStatus(r.id) !== 'locked' && this.ingredientsAt(r, equipment).ok)
      .map((r) => r.id);
  }

  /** Ela traz na mão a massa da etapa seguinte deste equipamento (o E continua direto, sem escolher). */
  carriesDoughFor(stationUid: string): boolean {
    const equipment = this.equipmentOf(stationUid);
    return !!equipment && this.st.hands.some((h) => h.kind === 'wip' && this.recipe(h.recipe)?.steps[h.step]?.equipment === equipment);
  }

  /**
   * Por que o equipamento não tem o que preparar: nenhuma receita dele liberada ainda, nenhuma no cardápio, ou nenhum
   * cliente pediu agora (aí ela pode escolher uma receita para adiantar).
   */
  private idleReason(equipment: string): 'equipment_locked' | 'equipment_off_menu' | 'nothing_to_prepare' | 'no_vessel' | 'no_ingredients' {
    const recipes = Object.values(this.h.content.recipes).filter((r) => this.startsAt(r, equipment));
    // Equipamento só de etapa do meio (o forno do pão de queijo): sem receita que comece nele.
    if (recipes.length === 0) return 'nothing_to_prepare';
    const unlocked = recipes.filter((r) => this.recipeStatus(r.id) !== 'locked');
    // Nenhuma receita que começa nele liberada: mas se ele já é etapa de uma liberada (o forno do pão de queijo), só
    // não tem nada a fazer agora.
    const midStep = Object.values(this.h.content.recipes).some(
      (r) => r.steps.slice(1).some((s) => s.equipment === equipment) && this.recipeStatus(r.id) !== 'locked',
    );
    if (unlocked.length === 0) return midStep ? 'nothing_to_prepare' : 'equipment_locked';
    if (!unlocked.some((r) => this.st.menu.includes(r.id))) return 'equipment_off_menu';
    // Tem receita dele no cardápio, mas nenhuma dá para fazer agora: o motivo de verdade (não é falta de pedido).
    const status = unlocked.filter((r) => this.st.menu.includes(r.id)).map((r) => this.recipeStatus(r.id));
    if (status.includes('vessel')) return 'no_vessel';
    if (status.includes('ingredients')) return 'no_ingredients';
    // Fornada ainda na vitrine (o status diz que dá para servir): para outra, falta o ingrediente.
    if (unlocked.some((r) => this.st.menu.includes(r.id) && r.display && this.displayPortions(r.id) > 0 && !this.ingredientsAt(r, equipment).ok)) return 'no_ingredients';
    return 'nothing_to_prepare';
  }

  /**
   * O equipamento tem o que fazer agora? Pedido pronto em cima dele, massa na mão para ele ou cliente esperando um
   * pedido dele. Com vários ao alcance (cafeteira e bule lado a lado), o E vai no que tem trabalho.
   */
  stationHasWork(stationUid: string): boolean {
    const equipment = this.equipmentOf(stationUid);
    const station = this.st.placed.find((p) => p.uid === stationUid);
    if (!equipment || !station) return false;
    if (this.surfaceAt(station.at)) return true;
    if (this.isBroken(stationUid)) return !this.isRepairing(stationUid);
    if (this.st.service.preps.some((p) => p.stationUid === stationUid)) return false;
    if (this.st.hands.some((h) => h.kind === 'wip' && this.recipe(h.recipe)?.steps[h.step]?.equipment === equipment)) return true;
    return !!this.pendingFor(equipment);
  }

  /** Progresso de uma etapa (0 a 1), para a barra em cima do equipamento. */
  prepProgress(stationUid: string): number | undefined {
    const prep = this.st.service.preps.find((p) => p.stationUid === stationUid);
    const r = prep && this.recipe(prep.recipe);
    if (!prep || !r) return undefined;
    const minutes = r.steps[prep.step]?.minutes ?? 1;
    return Math.min(1, Math.max(0, 1 - (prep.readyAt - this.now()) / minutes));
  }

  /** Quanto cabe nas mãos agora (bandeja: só louça). */
  /** Por que não dá para pegar `item` agora (mãos cheias...), ou null. */
  holdProblem(item: HandItem): ServiceProblem | null {
    return this.canHold(item);
  }

  private canHold(item: HandItem): ServiceProblem | null {
    const hands = this.st.hands;
    if (hands.some(exclusive) || (exclusive(item) && hands.length > 0)) return 'hands_full';
    // Gato ou saco pesado com as mãos vazias: ela larga a bandeja (syncTray guarda quando as mãos mudam).
    if (exclusive(item)) return null;
    // Suja com suja, pronto com pronto: pegar um pedido com louça suja na mão (ou o contrário) não dá.
    const dirty = (i: HandItem) => i.kind === 'dirty';
    if ((item.kind === 'dirty' || item.kind === 'drink') && hands.some((h) => (h.kind === 'dirty' || h.kind === 'drink') && dirty(h) !== dirty(item))) return 'mixed_dishes';
    if (this.st.tray) {
      if (!onTray(item)) return 'not_on_tray';
      return hands.length < this.carry.tray.capacity ? null : 'hands_full';
    }
    return hands.length < this.carry.carryCapacity ? null : 'hands_full';
  }

  pickUp(at: Cell): ServiceResult {
    const s = this.surfaceAt(at);
    if (!s) return { ok: false, reason: 'nothing_here' };
    // O pedido que o robô garçom está levando (já saiu do balcão na tela): não dá para pegar.
    const carrying = this.waiterCarrying();
    if (carrying && same(carrying, at) && s.item.kind === 'drink') return { ok: false, reason: 'nothing_here' };
    const problem = this.canHold(s.item);
    if (problem) return { ok: false, reason: problem };
    this.st.surfaces = this.st.surfaces.filter((x) => x !== s);
    this.st.hands.push(s.item);
    this.handsChanged();
    return { ok: true };
  }

  /**
   * Dá para soltar aqui? Balcão, mesa ou equipamento (superfícies) ou chão livre, ao lado dela, sem nada em cima. Móvel
   * sem tampo na célula (arranhador, caminha, vaso): não. A fornada (o bolo inteiro na mão): só em mesa ou balcão.
   */
  canPutDown(at: Cell, feet: readonly Cell[], allowFloor = true): boolean {
    const tables = this.st.hands[this.st.hands.length - 1]?.kind === 'cake';
    if (!near(feet, at) || this.surfaceAt(at)) return false;
    if (this.st.service.customers.some((c) => same(c.spot, at))) return false;
    const { items, catalog } = this.h.content;
    const surfaceTags = tables ? TABLE_TAGS : [...this.cfg.surfaceTags, ...Object.values(this.cfg.equipment).map((e) => e.tag)];
    const here = this.st.placed.filter((p) => catalog.tiles[items[p.item]?.tile ?? '']?.layer === 'object' && this.cellsOfPlaced(p.item, p.at).some((c) => same(c, at)));
    const isSurface = (p: PlacedItem) => !!items[p.item]?.tags.some((t) => surfaceTags.includes(t));
    if (here.some((p) => !isSurface(p))) return false;
    if (here.some(isSurface)) return true;
    if (tables) return false;
    if (!allowFloor) return false;
    const solid = solidGrid(this.h.homeMap(), this.h.content.catalog);
    return !!solid[at[1]] && solid[at[1]]![at[0]] === false;
  }

  /** O que está nesta célula está no chão (nenhum móvel embaixo), não num tampo: a cena desenha sem subir. */
  onFloor(at: Cell): boolean {
    const { items, catalog } = this.h.content;
    // Qualquer móvel que não seja de piso (o tapete): objeto ou de parede (a bancada de frente, encostada nela).
    return !this.st.placed.some((p) => { const layer = catalog.tiles[items[p.item]?.tile ?? '']?.layer; return !!layer && layer !== 'floor' && this.cellsOfPlaced(p.item, p.at).some((c) => same(c, at)); });
  }

  /** Solta o último objeto da mão (o gato e o saco têm ações próprias). `allowFloor`: false = só em superfície. */
  putDown(at: Cell, feet: readonly Cell[], allowFloor = true): ServiceResult {
    const item = this.st.hands[this.st.hands.length - 1];
    if (!item) return { ok: false, reason: 'hands_empty' };
    if ((exclusive(item) && item.kind !== 'cake') || !this.canPutDown(at, feet, allowFloor)) return { ok: false, reason: 'cannot_put_here' };
    this.st.hands.pop();
    this.st.surfaces.push({ at: [...at], item });
    this.handsChanged();
    return { ok: true };
  }

  /**
   * Cliente ao alcance esperando, com um pedido pronto na mão: primeiro quem pediu o que ela tem (entre esses, quem espera
   * há mais tempo); senão, qualquer um (dá para entregar o pedido errado: ele aceita, mas a nota cai).
   */
  customerToServe(feet: readonly Cell[], target?: Cell): Customer | undefined {
    const drinks = this.st.hands.filter((i) => i.kind === 'drink' && !this.recipe(i.recipe)?.special);
    if (drinks.length === 0) return undefined;
    // Perto dele ou da mesa dele (do outro lado da mesa também): entregar vence pôr a bebida na mesa.
    // Quem espera há mais tempo primeiro (o prazo da paciência mais perto): com dois pedidos iguais na mesa, leva quem pediu antes.
    const waiting = this.st.service.customers
      .filter((c) => c.stage === 'waiting' && c.recipe && (near(feet, c.spot) || near(feet, c.dishAt)))
      // Clicou: só o cliente (ou a mesa dele) da célula clicada.
      .filter((c) => !target || [c.spot, c.dishAt].some((x) => x[0] === target[0] && x[1] === target[1]))
      .sort((a, b) => a.until - b.until);
    return waiting.find((c) => drinks.some((d) => d.kind === 'drink' && d.recipe === c.recipe)) ?? waiting[0];
  }

  /** Cliente esperando o pedido ao alcance (ou a mesa dele), o que espera há mais tempo primeiro. */
  waitingCustomerNear(feet: readonly Cell[]): Customer | undefined {
    return this.st.service.customers
      .filter((c) => c.stage === 'waiting' && c.recipe && (near(feet, c.spot) || near(feet, c.dishAt)))
      .sort((a, b) => a.until - b.until)[0];
  }

  /** O que ela tem na mão não é o que este cliente pediu (a entrega seria o pedido errado). */
  wrongFor(c: Customer): boolean {
    return !this.st.hands.some((h) => h.kind === 'drink' && h.recipe === c.recipe);
  }

  /** Entrega o pedido: o cliente paga (premium paga mais) e, satisfeito, deixa gorjeta. */
  serve(customerId: string): ServiceResult {
    const c = this.st.service.customers.find((x) => x.id === customerId);
    if (!c || c.stage !== 'waiting') return { ok: false, reason: 'nothing_here' };
    // O pedido certo; sem ele, o primeiro pronto da mão (pedido errado: ele aceita, paga o que recebeu, sem gorjeta, e
    // a nota cai: review.wrongOrder).
    let i = this.st.hands.findIndex((h) => h.kind === 'drink' && h.recipe === c.recipe);
    const wrong = i < 0;
    if (wrong) i = this.st.hands.findIndex((h) => h.kind === 'drink' && !this.recipe(h.recipe)?.special);
    // Só a massa (semipronto) na mão: ainda não terminou, não dá para entregar.
    if (i < 0) return { ok: false, reason: this.st.hands.some((h) => h.kind === 'wip') ? 'not_ready' : 'wrong_order' };
    const [served] = this.st.hands.splice(i, 1);
    this.deliver(c, served as Extract<HandItem, { kind: 'drink' }>, wrong);
    this.handsChanged();
    return { ok: true };
  }

  /** Entrega o pedido ao cliente (da mão dela ou do robô garçom): preço, gorjeta, o consumo e o aviso. */
  private deliver(c: Customer, served: Extract<HandItem, { kind: 'drink' }>, wrong: boolean): void {
    const quality: Quality = served.quality ?? 'simple';
    const wanted = c.recipe!;
    if (wrong) {
      c.wrongOrder = true;
      c.recipe = served.recipe; // ele toma o que recebeu (a louça e o tempo de consumo são desse)
    }
    if (quality === 'premium') c.premium = true;
    const r = this.recipe(c.recipe!)!;
    const patienceLeft = (c.until - this.now()) / this.cfg.patienceMinutes;
    c.waits = { queue: c.waits?.queue ?? 0, seated: this.used(c) };
    const satisfied = !wrong && patienceLeft >= this.cfg.tipPatience && (!c.wantsPremium || quality === 'premium');
    const price = this.priceOf(r.id, quality);
    // Gato feliz perto: gorjeta maior (decisão 310).
    const cats = this.cfg.catBonus && this.h.catsNear ? catEffect(this.h.catsNear(c.spot, this.cfg.catBonus.reach), this.cfg.catBonus).tip : 0;
    const tip = satisfied ? Math.max(1, Math.round(price * this.cfg.tipRate * (1 + cats))) : 0;
    c.stage = 'drinking';
    c.until = this.now() + this.cfg.consumeMinutes[c.kind];
    this.st.service.served++;
    recordServed(this.st.stats, r.id);
    this.h.addMoney(price + tip, `sale:${r.id}`);
    this.h.bus.emit('customer.served', { customerId: c.id, recipeId: r.id, price, tip, quality, ...(wrong ? { wanted } : {}), ...(satisfied && cats > 0 ? { catTip: true } : {}) });
    this.h.advanceStory();
  }

  // ---------- Pia ----------

  sinkNear(feet: readonly Cell[]): boolean {
    return near(feet, this.sinkCell());
  }

  /** O que a pia faria com um E agora: receber a louça suja das mãos, começar a lavar ou continuar a lavagem parada. */
  sinkAction(): 'deposit' | 'wash' | 'resume' | null {
    if (this.st.hands.some((h) => h.kind === 'dirty') && this.sinkLoad() < this.cfg.sinkCapacity) return 'deposit';
    if (this.sinkPaused()) return 'resume';
    if (this.st.hands.length === 0 && !this.st.sink.washing && loadCount(this.st.sink.load) > 0) return 'wash';
    return null;
  }

  /** Deixa na pia a louça suja das mãos (até a capacidade). */
  depositDirty(): ServiceResult {
    const dirty = this.st.hands.filter((i) => i.kind === 'dirty');
    if (dirty.length === 0) return { ok: false, reason: 'hands_empty' };
    let room = this.cfg.sinkCapacity - this.sinkLoad();
    if (room <= 0) return { ok: false, reason: 'sink_full' };
    const kept: HandItem[] = [];
    for (const h of this.st.hands) {
      if (h.kind === 'dirty' && room > 0) {
        this.st.sink.load[h.vessel] = (this.st.sink.load[h.vessel] ?? 0) + 1;
        room--;
      } else kept.push(h);
    }
    this.st.hands = kept;
    this.h.bus.emit('sink.changed', { load: loadCount(this.st.sink.load) });
    this.handsChanged();
    return { ok: true };
  }

  /** Começa a lavar o que está na pia (leva minutos por peça; ela pode fazer outra coisa enquanto isso). */
  startWash(): ServiceResult {
    const n = loadCount(this.st.sink.load);
    if (n === 0) return { ok: false, reason: 'nothing_here' };
    if (this.st.sink.washing) return { ok: false, reason: 'station_busy' };
    this.st.sink.washing = { readyAt: this.now() + n * this.cfg.washMinutesPerDish, load: { ...this.st.sink.load } };
    this.st.sink.load = emptyLoad();
    this.sinkRunning = true;
    this.h.bus.emit('sink.changed', { load: 0 });
    return { ok: true };
  }

  /** Continua a lavagem parada (ela saiu da pia e voltou): E de novo. */
  resumeWash(): ServiceResult {
    if (!this.st.sink.washing) return { ok: false, reason: 'nothing_here' };
    this.sinkRunning = true;
    this.h.bus.emit('sink.paused', { paused: false });
    return { ok: true };
  }

  washProgress(): number | undefined {
    const w = this.st.sink.washing;
    if (!w) return undefined;
    const total = loadCount(w.load) * this.cfg.washMinutesPerDish;
    // Pausada (ela saiu da pia): a barra fica parada no último minuto lavado.
    const at = this.sinkPaused() && this.lastTickAt !== null ? this.lastTickAt : this.now();
    return Math.min(1, Math.max(0, 1 - (w.readyAt - at) / total));
  }

  /** Louças na pia: as esperando e as que estão sendo lavadas (só saem dela limpas, quando a barra termina). */
  sinkLoad(): number {
    return loadCount(this.st.sink.load) + loadCount(this.st.sink.washing?.load ?? emptyLoad());
  }

  /** Quantas louças cabem na pia. */
  sinkCapacity(): number {
    return this.cfg.sinkCapacity;
  }

  // ---------- Lava-louças ----------

  /** Lava-louças (móvel com washer) ao alcance dos pés, no café (`target`: só a célula clicada). */
  washerNear(feet: readonly Cell[], target?: Cell): string | undefined {
    if (!this.h.atHome()) return undefined;
    return this.st.placed.find((p) => {
      if (!this.h.content.items[p.item]?.washer) return false;
      const cells = this.cellsOfPlaced(p.item, p.at);
      if (target && !cells.some(([c, r]) => c === target[0] && r === target[1])) return false;
      return cells.some((c) => near(feet, c));
    })?.uid;
  }

  private washerDef(uid: string): { capacity: number; cycleMinutes: number } | undefined {
    const placed = this.st.placed.find((p) => p.uid === uid);
    return placed ? this.h.content.items[placed.item]?.washer : undefined;
  }

  private washerState(uid: string): SinkState {
    return (this.st.washers[uid] ??= { load: emptyLoad(), washing: null });
  }

  /** O que a lava-louças faria com um E agora: receber a louça suja das mãos ou ligar (como a pia). */
  washerAction(uid: string): 'deposit' | 'wash' | null {
    if (!this.washerDef(uid)) return null;
    if (this.st.hands.some((h) => h.kind === 'dirty')) return 'deposit';
    const w = this.st.washers[uid];
    if (this.st.hands.length === 0 && w && !w.washing && loadCount(w.load) > 0) return 'wash';
    return null;
  }

  /** Põe na lava-louças a louça suja das mãos (até a capacidade; lavando, também dá para ir enchendo a próxima). */
  depositInWasher(uid: string): ServiceResult {
    const def = this.washerDef(uid);
    if (!def) return { ok: false, reason: 'nothing_here' };
    if (!this.st.hands.some((h) => h.kind === 'dirty')) return { ok: false, reason: 'hands_empty' };
    const w = this.washerState(uid);
    let room = def.capacity - loadCount(w.load);
    if (room <= 0) return { ok: false, reason: 'washer_full' };
    const kept: HandItem[] = [];
    for (const h of this.st.hands) {
      if (h.kind === 'dirty' && room > 0) {
        w.load[h.vessel] = (w.load[h.vessel] ?? 0) + 1;
        room--;
      } else kept.push(h);
    }
    this.st.hands = kept;
    this.h.bus.emit('washer.changed', { uid, load: loadCount(w.load), washing: !!w.washing });
    this.handsChanged();
    return { ok: true };
  }

  /** Liga a lava-louças: o ciclo dura cycleMinutes, com qualquer quantidade (ela pode fazer outra coisa). */
  startWasher(uid: string): ServiceResult {
    const def = this.washerDef(uid);
    const w = this.st.washers[uid];
    if (!def || !w || loadCount(w.load) === 0) return { ok: false, reason: 'nothing_here' };
    if (this.isBroken(uid)) return { ok: false, reason: 'broken' };
    if (w.washing) return { ok: false, reason: 'station_busy' };
    w.washing = { readyAt: this.now() + def.cycleMinutes, load: { ...w.load } };
    w.load = emptyLoad();
    this.h.bus.emit('washer.changed', { uid, load: 0, washing: true });
    this.wearOut(uid);
    return { ok: true };
  }

  /** Quanto falta do ciclo (0 a 1), para a barra em cima dela; undefined = desligada. */
  washerProgress(uid: string): number | undefined {
    const w = this.st.washers[uid]?.washing;
    const def = this.washerDef(uid);
    if (!w || !def) return undefined;
    return Math.min(1, Math.max(0, 1 - (w.readyAt - this.now()) / def.cycleMinutes));
  }

  /** Louça suja esperando na lava-louças (não conta a que está lavando). */
  washerLoad(uid: string): number {
    return loadCount(this.st.washers[uid]?.load ?? emptyLoad());
  }

  /** Quantas louças cabem na lava-louças. */
  washerCapacity(uid: string): number {
    return this.washerDef(uid)?.capacity ?? 0;
  }

  /** Tem louça dentro (esperando ou lavando)? Assim ela não pode ser guardada na mochila. */
  washerBusy(uid: string): boolean {
    const w = this.st.washers[uid];
    return !!w && (loadCount(w.load) > 0 || !!w.washing);
  }

  // ---------- Bandeja, mochila, peso e gato ----------

  /**
   * A bandeja acompanha a barra de itens: selecionada, ela está nas mãos (leva até `tray.capacity` louças); fora
   * dela, uma louça por vez. Com mais louça nas mãos do que cabe sem bandeja, ela só sai quando sobrar o que cabe
   * (nada cai no chão). Gato, saco pesado e item que não vai na bandeja nas mãos: não pega a bandeja.
   */
  syncTray(selected: boolean): void {
    const hands = this.st.hands;
    const want = selected ? (this.st.inventory[this.carry.tray.item] ?? 0) > 0 && hands.every(onTray) : this.st.tray && hands.length > this.carry.carryCapacity;
    if (want === !!this.st.tray) return;
    this.st.tray = want;
    this.handsChanged();
  }

  /**
   * O saco pesado selecionado na barra fica nas mãos (ocupa as mãos sozinho e deixa lenta); outro item selecionado,
   * ele volta a ser só da mochila. Com as mãos ocupadas (louça, gato), não pega. O saco continua contado na mochila.
   */
  syncHeavy(activeId: string | null): void {
    const heavy = activeId && this.isHeavy(activeId) ? activeId : null;
    const held = this.st.hands.find((h) => h.kind === 'heavy');
    if ((held?.kind === 'heavy' ? held.item : null) === heavy) return;
    if (held) this.st.hands = this.st.hands.filter((h) => h.kind !== 'heavy');
    if (heavy && this.st.hands.length === 0 && !this.st.tray) this.st.hands.push({ kind: 'heavy', item: heavy });
    else if (!held) return;
    this.handsChanged();
  }

  private isHeavy(itemId: string): boolean {
    return this.h.content.items[itemId]?.tags.includes(this.carry.heavy.tag) ?? false;
  }

  /** Pega ou guarda a bandeja (precisa tê-la na mochila; com ela, as mãos levam várias louças). */
  toggleTray(): ServiceResult {
    if (this.st.tray) {
      if (this.st.hands.length > 0) return { ok: false, reason: 'hands_full' };
      this.st.tray = false;
    } else {
      if ((this.st.inventory[this.carry.tray.item] ?? 0) < 1) return { ok: false, reason: 'no_tray' };
      if (this.st.hands.some((h) => !onTray(h))) return { ok: false, reason: 'hands_full' };
      this.st.tray = true;
    }
    this.handsChanged();
    return { ok: true };
  }

  /** Tira um item da mochila e põe na mão (ex.: petisco). */
  hold(itemId: string): ServiceResult {
    const problem = this.canHold({ kind: 'item', item: itemId });
    if (problem) return { ok: false, reason: problem };
    if ((this.st.inventory[itemId] ?? 0) < 1) return { ok: false, reason: 'nothing_here' };
    const left = this.st.inventory[itemId]! - 1;
    if (left > 0) this.st.inventory[itemId] = left;
    else delete this.st.inventory[itemId];
    this.st.hands.push({ kind: 'item', item: itemId });
    this.handsChanged();
    return { ok: true };
  }

  /** Guarda na mochila o item que está na mão (bebidas e louça não vão para a mochila). */
  stow(): ServiceResult {
    const i = this.st.hands.findIndex((h) => h.kind === 'item');
    if (i < 0) return { ok: false, reason: 'hands_empty' };
    const [h] = this.st.hands.splice(i, 1);
    if (h!.kind === 'item') this.st.inventory[h!.item] = (this.st.inventory[h!.item] ?? 0) + 1;
    this.handsChanged();
    return { ok: true };
  }

  /** Item pesado comprado: vai direto para as mãos (precisa estar com as mãos livres). */
  carryHeavy(itemId: string): ServiceResult {
    const problem = this.canHold({ kind: 'heavy', item: itemId });
    if (problem) return { ok: false, reason: problem };
    this.st.hands.push({ kind: 'heavy', item: itemId });
    this.handsChanged();
    return { ok: true };
  }

  /** No café, o saco vai para o estoque: vira as porções que ele rende (ex.: 5 rações). */
  storeHeavy(): ServiceResult {
    const i = this.st.hands.findIndex((h) => h.kind === 'heavy');
    if (i < 0) return { ok: false, reason: 'hands_empty' };
    if (!this.h.atHome()) return { ok: false, reason: 'not_at_home' };
    const [h] = this.st.hands.splice(i, 1);
    // O saco sai da mochila e vira as porções/trocas (storesAs); se houver outro, o próximo vai para a mão.
    if (h!.kind === 'heavy') {
      this.st.inventory[h!.item] = Math.max(0, (this.st.inventory[h!.item] ?? 0) - 1);
      if (this.st.inventory[h!.item] === 0) delete this.st.inventory[h!.item];
      this.storeItem(h!.item);
      this.slotStored(h!.item);
    }
    this.h.bus.emit('heavy.stored', { itemId: h!.kind === 'heavy' ? h!.item : '' });
    this.handsChanged();
    this.h.advanceStory();
    return { ok: true };
  }

  /**
   * As porções/trocas do saco vão para a barra: no lugar do saco, se ele acabou (o mesmo quadrado, ativo); senão, no
   * primeiro espaço livre. Sem isso, elas iam só para a mochila e o saco sumia da barra sem nada no lugar.
   */
  private slotStored(sackId: string): void {
    const id = this.h.content.items[sackId]?.storesAs?.item;
    const bar = this.st.hotbar;
    if (!id || bar.slots.includes(id)) return;
    const at = bar.slots.indexOf(sackId);
    if (at >= 0 && !((this.st.inventory[sackId] ?? 0) > 0)) bar.slots[at] = id;
    else {
      const free = bar.slots.findIndex((s) => !s || !((this.st.inventory[s] ?? 0) > 0));
      if (free < 0) return;
      bar.slots[free] = id;
    }
    this.h.bus.emit('hotbar.changed', { active: bar.active });
  }

  private storeItem(itemId: string): void {
    const to = this.h.content.items[itemId]?.storesAs;
    const id = to?.item ?? itemId;
    this.st.inventory[id] = (this.st.inventory[id] ?? 0) + (to?.qty ?? 1);
  }

  /** Pega o gato no colo (mãos livres, sem bandeja). */
  pickUpCat(catId: string): ServiceResult {
    if (!this.st.cats[catId]?.sheltered) return { ok: false, reason: 'nothing_here' };
    const problem = this.canHold({ kind: 'cat', catId });
    if (problem) return { ok: false, reason: problem };
    this.st.hands.push({ kind: 'cat', catId });
    this.handsChanged();
    return { ok: true };
  }

  /** Põe o gato no chão (por enquanto, só dentro do café: o veterinário ainda não existe). */
  putDownCat(): ServiceResult {
    const i = this.st.hands.findIndex((h) => h.kind === 'cat');
    if (i < 0) return { ok: false, reason: 'hands_empty' };
    if (!this.h.atHome()) return { ok: false, reason: 'not_at_home' };
    this.st.hands.splice(i, 1);
    this.handsChanged();
    return { ok: true };
  }

  /** Tira o gato do colo fora do café: ficou na clínica (internado). */
  releaseCarriedCat(): void {
    const i = this.st.hands.findIndex((h) => h.kind === 'cat');
    if (i < 0) return;
    this.st.hands.splice(i, 1);
    this.handsChanged();
  }

  /** O gato que está no colo (para a cena não desenhar ele no chão). */
  carriedCat(): string | undefined {
    const h = this.st.hands.find((x) => x.kind === 'cat');
    return h?.kind === 'cat' ? h.catId : undefined;
  }

  /** Dá ao gato o petisco que está na mão. */
  giveToCat(catId: string): ServiceResult {
    const i = this.st.hands.findIndex((h) => h.kind === 'item' && this.h.content.items[h.item]?.tags.includes('treat'));
    if (i < 0) return { ok: false, reason: 'not_a_treat' };
    this.st.hands.splice(i, 1);
    this.h.treatCat(catId);
    this.handsChanged();
    return { ok: true };
  }

  /** Velocidade da personagem com o que está nas mãos. */
  speed(): number {
    return speedFactor(this.st.hands, this.st.tray, this.carry);
  }

  /** Está carregando algo (nas mãos, na bandeja ou no colo)? Correr fica um pouco mais devagar. A bandeja vazia não conta. */
  carrying(): boolean {
    return this.st.hands.length > 0;
  }

  /** Quantos cabem nas mãos agora (para a interface). */
  handsCapacity(): number {
    return this.st.tray ? this.carry.tray.capacity : this.carry.carryCapacity;
  }
}

/** Nome da etapa atual de uma massa (para mostrar "Pão de queijo: forno"). */
export function wipStepEquipment(r: RecipeDef | undefined, step: number): string | undefined {
  return r?.steps[step]?.equipment;
}

export { loadCount };
