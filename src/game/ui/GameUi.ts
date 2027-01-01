// Interface em HTML por cima do canvas: dinheiro, diário de metas, falas, catálogo e avisos.
// Só mostra o estado da sessão e repassa os cliques; as regras ficam no core.
import { plural } from '../../core/plural';
import { itemThumbHtml } from './thumbs';
import { keyHintHtml } from './keyHint';
import { byInput, keyless, touch } from '../touch';
import { AchievementToast } from './AchievementToast';
import { RecipeBookPanel } from './RecipeBookPanel';
import { QUICK_ART, QuickMenu, type QuickOpens } from './QuickMenu';
import { fillControls } from '../../core/controls';
import type { GameSession } from '../../core/session';
import { sexText } from '../../core/repro';
import type { DayEndReason } from '../../core/events';
import { glossaryParts } from '../../core/glossary';
import type { GoalView } from '../../core/story';
import { dayInSeason, seasonOf } from '../../core/calendar';
import { formatClock } from '../../core/time';
import { content, controls, glossary, serviceArt, uiText } from '../content';
import { CutsceneView } from './CutsceneView';
import { NamingBox } from './NamingBox';
import { iconHtml, listNames, ShopPanel } from './ShopPanel';
import { NewsPanel } from './NewsPanel';
import { openingText } from './ScheduleApp';
import { MenuBoardPanel } from './MenuBoardPanel';
import { BackpackPanel, handItemName } from './BackpackPanel';
import { ConsultPanel } from './ConsultPanel';
import { catSexText, vetLine } from './vetText';
import { diseaseContagious } from '../../core/health';
import { Hotbar } from './Hotbar';
import { marketGroupOf } from './MarketApp';
import { groupByColor, type ColorGroup } from '../../core/variants';
import { swatchesHtml } from './colorSwatches';
import { fillNames } from './text';
import { services } from '../services';
import { daysText, workName } from './constructionText';
import { weatherIconSvg } from './weatherIcons';

/** A coluna de quadros da direita (reputação, energia, clima): onde começa e a distância entre eles (px da interface). */
const HUD_STACK_TOP = 26;
/** Pés da personagem abaixo desta altura (px do jogo, de 0 a 360): a caixa de fala, que fica embaixo, taparia ela. */
const DIALOGUE_TOP_BELOW = 250;
const HUD_STACK_STEP = 14;

/** A partir de quanto tempo o aviso é "longo" (sobrevive à troca de mapa). */
const LONG_TOAST_MS = 4000;
/** Avisos na tela ao mesmo tempo: o novo entra embaixo; passou disso, o mais antigo some. */
const MAX_TOASTS = 3;

/** A ligação para o construtor (data/cutscenes.json). */
const CALL_CUTSCENE = 'cs.builder_call';
/** A ligação das vezes seguintes (ela e o Tião já se conhecem): sem a apresentação. */
const CALL_AGAIN_CUTSCENE = 'cs.builder_call_again';

type HintMode = 'walk' | 'placing' | 'moving' | 'movingTree' | 'movePick' | 'upgradePick' | 'dialogue';

const TYPE_SPEED_MS = 22;

export interface UiHandlers {
  /** A jogadora escolheu um item que já está na bolsa: começar a posicionar. */
  onPlace(itemId: string): void;
  /** "Esperar": o relógio corre depressa até o momento `until` (absoluto). */
  onWait(until: number): void;
  /** Obra: marcar a área da troca de acabamento no café. */
  onSelectArea(surfaceId: string, finishId: string): void;
  /** Assistência técnica: escolher no café o móvel para trocar. */
  onPickUpgrade(): void;
  /** Meus gatos: destacar o gato na cena (balão com o nome por uns segundos). Devolve false se ele não está à vista. */
  onLocateCat(catId: string): boolean;
  /** Uma fala apareceu (npc: quem fala, se é um NPC): a cena vira quem está conversando para a protagonista. */
  onSpeak?(npc: string | undefined): void;
  /** A cena está no meio de um roteiro (a vizinha batendo à porta, uma visita)? A tela de novidades espera ele acabar. */
  sceneBusy?(): boolean;
}

/**
 * A estação caindo pela tela do cartão: neve no inverno; pétalas e folhas nas outras (as cores do vento da estação,
 * data/seasons.json: weatherFx). Só CSS (ui.css: .season-fall), sem arte.
 */
function seasonFall(season: string): HTMLElement {
  const fx = content.seasons.weatherFx;
  const snow = season === 'winter';
  const colors = (snow ? fx?.snow?.colors : (fx?.wind?.seasonColors?.[season] ?? fx?.wind?.colors)) ?? ['#ffffff'];
  const box = document.createElement('div');
  box.className = `season-fall ${snow ? 'flakes' : 'petals'}`;
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('i');
    const size = snow ? 2 + Math.random() * 3 : 4 + Math.random() * 4;
    p.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${snow ? size : size * 0.6}px;background:${colors[i % colors.length]};animation-duration:${5 + Math.random() * 4}s;animation-delay:${-Math.random() * 8}s;--sway:${(Math.random() * 2 - 1) * 30}px`;
    box.appendChild(p);
  }
  return box;
}

/** O ícone do subconsciente no canto: a mesma arte do menu de atalhos. */
const GOALS_ICON = `<span class="g-icon" aria-hidden="true"><img src="${QUICK_ART.goals}" alt="" /></span>`;

/** Até quantos pedidos atendidos o jogo lembra, na chegada ao café, de guardar as compras na despensa. */
const PANTRY_LESSON_UNTIL = 5;

export class GameUi {
  private money: HTMLElement;
  private goals: HTMLElement;
  /** O losango de atalhos (Tab, Y, Menu). */
  private quick: QuickMenu;
  private hint: HTMLElement;
  private toastEl: HTMLElement;
  private dialogueLayer: HTMLElement;
  /** Altura dos pés da personagem na tela (px do jogo), do último quadro: decide onde a caixa de fala abre. */
  private feetY = 0;
  private dialogueBox: HTMLElement;

  private dialogueQueue: { speaker: string; text: string; npc?: string; sound?: string }[] = [];
  private reveal: { el: HTMLElement; done: () => void } | null = null;
  private typing: { full: string; shown: number; timer: number } | null = null;
  /** Os avisos na tela (o mais antigo primeiro), cada um com o seu tempo. */
  private toasts: { el: HTMLElement; text: string; timer: number; long: boolean }[] = [];
  /** Último aviso de energia dado (para não repetir a cada tarefa). */
  private energyWarned: 'low' | 'empty' | null = null;
  private hintMode: HintMode = 'walk';
  private cutscene!: CutsceneView;
  private naming!: NamingBox;
  private shop!: ShopPanel;
  private news!: NewsPanel;
  private menuBoard!: MenuBoardPanel;
  private recipeBook!: RecipeBookPanel;
  private achievementToast!: AchievementToast;
  private backpack!: BackpackPanel;
  private consult!: ConsultPanel;
  /** Tecla 1 a 8 com a mochila aberta e um item selecionado: põe ele naquele espaço da barra. */
  backpackNumberKey(n: number): boolean {
    return this.backpack.numberKey(n);
  }
  private hotbar!: Hotbar;
  /** Caixas que já chegaram mas a entregadora ainda está trazendo (a cena avisa). */
  private parcelsOnTheWay = 0;
  /** Cenas pedidas enquanto uma fala estava aberta: tocam quando a fala acabar. */
  private pendingCutscenes: string[] = [];
  /** Mudanças no HUD esperam a fala acabar (o dinheiro não sobe antes da fala que o explica). */
  private hudPending = false;
  /** Meta mostrada agora (para animar o pensamento quando ela muda). */
  private shownGoal: string | undefined;

  constructor(
    private root: HTMLElement,
    private session: GameSession,
    private handlers: UiHandlers,
    private debug = false,
  ) {
    root.innerHTML = `
      <div class="panel hud-goals"></div>
      <div class="goals-lesson" hidden></div>
      <div class="panel hud-stack"><div class="hud-money"><span class="hud-weather-icon" hidden></span><span class="day"></span><span class="clock"></span><span class="coin"></span><span class="amount"></span></div>
      <div class="hud-rep"><span class="label">${uiText.reputation.ratingLabel}</span><span class="stars" style="--star:url(${new URL(serviceArt.review.star, document.baseURI).href})"><span class="fill"></span></span><span class="value"></span></div>
      <div class="hud-energy"><span class="label">${uiText.energy.label}</span><span class="bar"><span class="fill"></span></span><span class="value"></span></div></div>
      <div class="panel hud-cart" hidden></div>
      <div class="hint"></div>
      <div class="toast" role="status"></div>
      <div class="dialogue-layer">
        <div class="panel dialogue"><img class="portrait" alt="" /><span class="speaker"></span><span class="text"></span><span class="more">▼</span></div>
      </div>`;
    const $ = (sel: string) => root.querySelector(sel) as HTMLElement;
    this.money = $('.hud-money');
    // Carrinho no HUD: aparece enquanto tem algo nele, fora do mercado (para lembrar de pagar). No mercado, ele vai num
    // balão em cima da cabeça dela (WorldScene: CartBalloon; aqui ficava escondido embaixo da energia).
    const cartEl = $('.hud-cart');
    let cartCount = 0;
    const showCart = () => (cartEl.hidden = cartCount === 0 || (content.world.cartBalloonMaps ?? []).includes(session.state.location));
    // Market aos poucos: uma etapa abriu (coisas novas à venda).
    session.bus.on('market.stage_opened', () => this.toast(uiText.market.newStuff, 3500));
    session.bus.on('cart.changed', ({ count, total }) => {
      cartCount = count;
      cartEl.innerHTML = `<img src="assets/ui/hud/${count > 0 ? 'icon_cart_full' : 'icon_cart_empty'}.png" alt="${uiText.shop.cartTitle}" /><span>${count} · ${total}</span>`;
      showCart();
    });
    session.bus.on('map.entered', showCart);
    this.goals = $('.hud-goals');
    // O balão é um ícone no canto; um clique abre o painel no centro da tela. Fecha pelo × (o título), tocando fora
    // dele ou com Esc. Dentro do painel, clicar não fecha (dá para rolar e usar os botões).
    this.goals.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.wait')) return;
      const word = t.closest<HTMLElement>('.g-word');
      if (word && this.goals.classList.contains('open')) return this.openTerm(word.dataset.term!);
      if (!this.goals.classList.contains('open')) return this.toggleGoals();
      const fold = t.closest<HTMLElement>('.g-fold');
      if (fold) {
        const id = fold.dataset.goal!;
        if (!this.unfolded.delete(id)) this.unfolded.add(id);
        fold.closest('.g-card')!.classList.toggle('folded', !this.unfolded.has(id));
        fold.setAttribute('aria-expanded', String(this.unfolded.has(id)));
        return;
      }
      if (t.closest('h2')) this.goals.classList.remove('open');
    });
    window.addEventListener('pointerdown', (e) => {
      // A explicação de uma palavra-chave fica por cima: fechar ela não fecha as metas.
      if (this.termEl) return;
      if (this.goals.classList.contains('open') && !this.goals.contains(e.target as Node)) this.goals.classList.remove('open');
    }, true);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.goals.classList.contains('open')) {
        e.stopPropagation();
        if (this.termEl) return this.closeTerm();
        this.goals.classList.remove('open');
      }
    }, true);
    this.hint = $('.hint');
    touch.onModeChange(() => this.refresh());
    this.toastEl = $('.toast');
    this.dialogueLayer = $('.dialogue-layer');
    this.dialogueBox = $('.dialogue');
    this.dialogueLayer.addEventListener('click', () => this.advanceDialogue());
    window.addEventListener('keydown', (e) => {
      if (!this.dialogueLayer.classList.contains('open')) return; // só a caixa de fala (a cena tem a dela)
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.advanceDialogue();
      }
    });

    // Quando a cena ou a caixa de nome fecham, as falas que esperavam aparecem.
    const afterOverlay = () => {
      this.refresh();
      this.openDialogueIfFree();
    };
    this.cutscene = new CutsceneView(root, session, afterOverlay);
    this.quick = new QuickMenu(root);
    // O som da cena: jingle (a inauguração) ou efeito (o apito do celular); só toca o que existir com esse nome.
    this.cutscene.onSound = (id) => {
      services().audio.jingle(id);
      services().audio.sfx(id);
    };
    this.naming = new NamingBox(root, session, afterOverlay, (reason) => this.problem(reason));
    this.shop = new ShopPanel(root, session, () => this.refresh(), () => this.toast(uiText.shop.paid), (reason) => this.problem(reason as keyof typeof uiText.problems));
    const problem = (reason: string) => this.problem(reason as keyof typeof uiText.problems);
    this.menuBoard = new MenuBoardPanel(root, session, () => this.refresh(), problem, (text) => this.toast(text, 3500), () => this.openRecipeBook());
    this.recipeBook = new RecipeBookPanel(root, session, () => this.refresh());
    this.achievementToast = new AchievementToast(root, () => this.inDayTransition);
    this.backpack = new BackpackPanel(root, session, () => this.refresh(), problem, (id) => this.handlers.onPlace(id), () => this.openRecipeBook());
    this.hotbar = new Hotbar(root, session);
    this.consult = new ConsultPanel(root, session, () => this.refresh(), (reason) => this.problem(reason as keyof typeof uiText.problems), (text) => this.toast(text, 3500));
    this.news = new NewsPanel(root, session, () => this.refresh(), (title) => this.toast(`${uiText.news.accepted}: ${title}`), (reason) => this.problem(reason as keyof typeof uiText.problems), {
      toast: (text) => this.toast(text),
      problem,
      place: (id) => {
        this.news.close();
        this.handlers.onPlace(id);
      },
      locateCat: (catId) => {
        this.news.close();
        if (!this.handlers.onLocateCat(catId)) this.toast(uiText.cats.notHere.replace('{name}', this.session.catName(catId)), 3500);
      },
      done: (text) => {
        this.news.close();
        if (text) this.toast(text);
      },
      selectArea: (surfaceId, finishId) => {
        this.news.close();
        this.handlers.onSelectArea(surfaceId, finishId);
      },
      pickUpgrade: () => {
        this.news.close();
        this.handlers.onPickUpgrade();
      },
      upgrade: (uid, to) => void this.confirmUpgrade(uid, to),
      ordered: (arrivesAt) => {
        const { time, tomorrow } = this.clockOf(arrivesAt);
        this.toast((tomorrow ? uiText.delivery.orderedTomorrow : uiText.delivery.ordered).replace('{time}', time));
      },
    });

    const bus = session.bus;
    // Obras com o Tião: pediu a obra -> a ligação -> o orçamento (sim/não). Com ele ali (acabou a obra e perguntou se
    // ela quer mais algum serviço), sem ligação: direto para o orçamento.
    bus.on('construction.call', ({ first }) => {
      const here = this.builderHereOpen === this.news.opens;
      this.builderHereOpen = -1;
      if (here) void this.askQuote();
      else this.cutscene.request(first ? CALL_CUTSCENE : CALL_AGAIN_CUTSCENE);
    });
    bus.on('cutscene.finished', ({ cutsceneId }) => {
      if (cutsceneId === CALL_CUTSCENE || cutsceneId === CALL_AGAIN_CUTSCENE) void this.askQuote();
    });
    bus.on('cutscene.requested', ({ cutsceneId }) => {
      if (this.inDayTransition || this.mealCat || this.dialogueLayer.classList.contains('open') || this.dialogueQueue.length > 0) this.pendingCutscenes.push(cutsceneId);
      else this.cutscene.request(cutsceneId);
    });
    const ced = content.cedText.lines;
    this.wireCedCampaign(bus);
    bus.on('crowdfund.donated', ({ donorName, amount, source }) => {
      const line = source === 'boost' ? ced.stallBoost : source === 'player' ? ced.topUp : source === 'counter' ? ced.donationCounter : ced.donationRemote;
      const text = fillNames(session, line!).replace('{donor}', donorName).replace('{amount}', String(amount));
      // A ajudinha da Dona Neusa é fala dela: no balão de fala; as doações são avisos.
      if (source === 'boost') void this.npcSay('npc.neusa', text);
      else this.toast(text, 2500);
    });
    bus.on('cat.affection_changed', ({ catId, from, to }) => {
      if (to > from) this.toast(`${this.session.catName(catId)} ${'♥'.repeat(Math.min(to, 5))}`);
    });
    bus.on('cat.neglected', ({ catId }) => this.toast(catSexText(this.session, uiText.health.neglected, catId).replace('{name}', this.session.catName(catId)), 5000));
    bus.on('dishes.added', ({ itemId }) => this.toast(uiText.health.dishesAdded.replace('{name}', content.items[itemId]?.name ?? ''), 3500));
    bus.on('meal.wait', ({ catId }) => (this.mealCat = catId));
    bus.on('dialogue.requested', ({ dialogueId }) => this.queueDialogue(dialogueId));
    // Achou um item limpando: no meio da tela, como a chave do café; a fala vem depois.
    bus.on('item.found', ({ itemId, dialogueId }) => void this.showItem(itemId).then(() => dialogueId && this.queueDialogue(dialogueId)));
    const s = uiText.service;
    const recipeName = (id: string) => content.recipes[id]?.name ?? '';
    bus.on('prep.started', ({ recipeId }) => this.toast(s.prepStarted.replace('{name}', recipeName(recipeId))));
    bus.on('prep.ready', ({ recipeId, final }) => {
      if (final) return this.toast(s.prepReady.replace('{name}', recipeName(recipeId)));
      const wip = this.session.state.surfaces.find((x) => x.item.kind === 'wip' && x.item.recipe === recipeId)?.item;
      const eq = wip?.kind === 'wip' ? content.recipes[recipeId]?.steps[wip.step]?.equipment : undefined;
      this.toast(s.wipReady.replace('{equipment}', (eq && content.service.equipment[eq]?.name) || ''));
    });
    bus.on('sink.changed', ({ load }) => this.toast(load > 0 ? s.sinkLoaded.replace('{n}', String(load)) : s.washing));
    bus.on('sink.paused', ({ paused }) => paused && this.toast(s.sinkLeft, 2500));
    const equipName = (id: string) => content.items[id]?.name ?? '';
    bus.on('equipment.broke', ({ itemId }) => this.toast(s.broke.replace('{name}', equipName(itemId)), 4000));
    bus.on('equipment.repaired', ({ itemId }) => this.toast(s.repaired.replace('{name}', equipName(itemId)), 3000));
    bus.on('washer.changed', ({ load, washing }) => {
      if (washing && load === 0) this.toast(s.washerOn);
      else if (load > 0) this.toast(s.washerLoaded.replace('{n}', String(load)));
    });
    bus.on('pantry.stored', ({ count }) => this.toast(uiText.backpack.pantryStored.replace('{n}', String(count)), 3000));
    bus.on('storage.changed', ({ count }) => count > 0 && this.toast(uiText.backpack.boxStored.replace('{n}', String(count)), 2500));
    const op = uiText.opening;
    bus.on('opening.poster', ({ n, total }) => this.toast(op.poster.replace('{n}', String(n)).replace('{total}', String(total)), 2500));
    bus.on('opening.invited', ({ npc, n }) => this.toast(op.invited.replace('{name}', content.npcs[npc]?.name ?? npc).replace('{n}', String(n)).replace('{total}', '3'), 3000));
    bus.on('opening.bonus', ({ steps, reputation }) => this.toast(steps > 0 ? plural(op.bonus.replace('{n}', String(steps)).replace('{rep}', String(reputation))) : op.bonusNone, 5000));
    bus.on('heavy.stored', ({ itemId }) => {
      const to = content.items[itemId]?.storesAs;
      this.toast(s.stored.replace('{name}', content.items[to?.item ?? itemId]?.name ?? '').replace('{qty}', String(to?.qty ?? 1)));
    });
    bus.on('customer.served', ({ recipeId, price, tip, quality }) => {
      const name = recipeName(recipeId) + (quality === 'premium' ? ` ${s.premium}` : '');
      this.toast((tip > 0 ? s.servedTip : s.served).replace('{price}', String(price)).replace('{name}', name).replace('{tip}', String(tip)));
    });
    bus.on('customer.left', ({ happy }) => !happy && this.toast(s.left));
    // Estabelecimento fechado: o aviso da porta, com quando abre (hoje, amanhã ou o dia da semana).
    // Trocou de lugar: o aviso de antes (ex.: a porta fechada) não acompanha.
    bus.on('map.entered', () => {
      for (const t of this.toasts.filter((x) => !x.long)) this.dropToast(t);
    });
    bus.on('door.closed', ({ name, opensDay, opensAt }) => {
      const when = opensDay === null || opensAt === null ? '' : this.whenText({ day: opensDay, open: opensAt });
      this.toast((when ? uiText.doorClosed.text : uiText.doorClosed.noTime).replace('{name}', name).replace('{when}', when), 4000);
    });
    bus.on('dish.washed', () => this.toast(s.washed));
    bus.on('delivery.picked_up', () => this.toast(uiText.delivery.pickedUp));
    // O café evoluiu: receita nova no caderno (o equipamento e os ingredientes já estão à venda).
    // A receita de uma conquista na mesma tela entra no grupo dela; a de outra estação chega sozinha quando a época começa.
    bus.on('recipe.unlocked', ({ recipeId }) => this.queueUnlock({ recipe: recipeId }));
    // Caixa de Natal: guardou os enfeites; abriu e saiu um.
    // Encontros da estação: feito (com o presente) ou perdido.
    const gatheringDef = (id: string) => content.festive.gatherings?.find((x) => x.id === id);
    bus.on('gathering.done', ({ gatheringId }) => {
      const def = gatheringDef(gatheringId);
      if (def) this.toast(def.texts.done, 6000);
    });
    bus.on('gathering.missed', ({ gatheringId }) => {
      const def = gatheringDef(gatheringId);
      if (def) this.toast(def.texts.missed, 6000);
    });
    // Pedidos dos amigos: quem veio ao café fala o pedido (no balão de fala, com o retrato; scr.request_visit) e, feito, agradece.
    bus.on('npc.line', ({ npc, text }) => void this.npcSay(npc, text));
    bus.on('request.done', ({ requestId }) => {
      const def = content.requests.requests.find((r) => r.id === requestId);
      if (def) this.toast(def.thanks, 5000);
    });
    bus.on('cat.ran_away', ({ catId, reputation }) => this.toast(uiText.catRanAway.replace('{cat}', this.session.catName(catId)).replace('{rep}', String(reputation)), 8000));
    bus.on('door.cleared', ({ count }) => this.toast(uiText.doorCleared.replace('{n}', String(count)), 6000));
    const boxText = (box: string) => (box === content.festive.boxes[0]!.item ? uiText.xmasBox : uiText.halloweenBox);
    bus.on('xmas.prep_bonus', ({ steps }) => this.toast(uiText.secretSanta.prepBonus.replace('{n}', String(steps)), 4500));
    bus.on('xmas.packed', ({ count, box }) => this.toast(boxText(box).packed.replace('{n}', String(count)), 6000));
    bus.on('xmas.box_opened', ({ itemId, left, box }) => this.toast((left > 0 ? boxText(box).opened : boxText(box).lastOne).replace('{name}', content.items[itemId]?.name ?? '').replace('{n}', String(left))));
    // Natal: o aviso da manhã (o café fecha mais cedo; a ceia), as meias e a ceia perdida.
    bus.on('xmas.day', ({ closeAt, partyAt, party, stockingCats, treat }) => {
      const t = uiText.secretSanta;
      this.toast((party ? t.dayParty : t.day).replace('{close}', closeAt).replace('{time}', partyAt), 6000);
      if (treat?.mix && !treat.called) this.toast(t.treatNews.replace('{mix}', treat.mix.toLowerCase()).replace('{treat}', treat.name), 6000);
      if (stockingCats > 0) this.toast(t.stockings, 5000);
    });
    bus.on('newyear.eve', () => this.toast(uiText.newYear.eve, 6000));
    bus.on('xmas.santa_missed', ({ itemId }) => this.toast(itemId ? uiText.secretSanta.missedGift.replace('{item}', content.items[itemId]?.name ?? '') : uiText.secretSanta.missed, 6000));
    // Evento começando agora (se ela não for, sem problema) e os fogos perdidos.
    bus.on('event.starting', ({ id }) => this.toast(id === 'new_year' ? uiText.newYear.starting : id === 'halloween_party' ? uiText.halloween.starting : uiText.secretSanta.starting, 6000));
    // Noite das Abóboras: o aviso da manhã, quem comeu o quê na festa e a festa perdida.
    bus.on('halloween.day', ({ closeAt, partyAt, party }) => this.toast((party ? uiText.halloween.dayParty : uiText.halloween.day).replace('{close}', closeAt).replace('{time}', partyAt), 6000));
    bus.on('halloween.ate', ({ npc, recipe, favorite }) => {
      const t = uiText.halloween;
      const name = content.festive.halloween.friends.find((f) => f.npc === npc)?.name ?? '';
      const who = name.replace(/^(a|o) /, '');
      const cap = who.charAt(0).toUpperCase() + who.slice(1);
      const food = recipe ? content.recipes[recipe]?.name ?? '' : '';
      this.toast((recipe ? (favorite ? t.ateFavorite : t.ateOther) : t.ateNothing).replace('{name}', cap).replace('{food}', food.toLowerCase()), 3500);
    });
    bus.on('halloween.missed', () => this.toast(uiText.halloween.missed, 6000));
    bus.on('newyear.missed', () => this.toast(uiText.newYear.missed, 5000));
    // Cardápio da estação: o que chegou (e o que saiu do quadro por sair de época).
    bus.on('menu.season', ({ arrived, left }) => {
      const names = (ids: string[]) => listNames(ids.map((id) => content.recipes[id]?.name ?? id));
      const parts = [arrived.length ? uiText.seasonMenu.arrived.replace('{items}', names(arrived)) : '', left.length ? uiText.seasonMenu.left.replace('{items}', names(left)) : ''];
      this.toast(parts.filter(Boolean).join(' '), 6000);
    });
    // Selo do café: o nome e o que ele deu (app Café em números, aba Selos).
    bus.on('milestone.reached', ({ milestoneId }) => this.queueUnlock({ milestone: milestoneId }));
    bus.on('achievement.earned', ({ achievementId }) => this.achievementToast.add(achievementId));
    bus.on('achievements.caught_up', ({ count }) => this.achievementToast.caughtUp(count));
    // Todo item novo à venda: a tela de novidades (junto com o que mais liberou no mesmo minuto).
    bus.on('item.unlocked', ({ itemId }) => this.queueUnlock({ item: itemId }));
    // Saúde: um gato adoeceu à toa (a doença do dia 6 já tem fala), sarou, e o fiado sendo pago.
    // A primeira fornada sem vitrine: a dica (uma vez no jogo).
    bus.on('hint.display', () => this.toast(uiText.service.displayHint, 9000));
    // Fim do dia: os avisos que vierem dele (gato doente, ração acabando...) esperam a tela do dia fechar.
    bus.on('day.ending', () => (this.inDayTransition = true));
    bus.on('cat.sick', ({ catId, disease }) => {
      if (!session.state.story.completed.includes('story.cat_falls_ill') || session.state.story.completed.includes('story.vet_visit'))
        this.toast(catSexText(session, session.state.flags[content.health.randomIllness.requiresFlag] ? uiText.health.sick : uiText.health.sickNoClinic, catId).replace('{name}', session.catName(catId)).replace('{disease}', content.health.diseases.find((d) => d.id === disease)?.name ?? ''), 4000);
    });
    // Tigela, areia e automáticos: abasteceu, está acabando, faltou areia.
    const pet = uiText.pet;
    const itemName = (id: string) => content.items[id]?.name ?? '';
    bus.on('pet.loaded', ({ itemId, days }) => this.toast(pet.loaded.replace('{name}', itemName(itemId)).replace('{days}', String(days)), 3500));
    bus.on('pet.low', ({ itemId, days }) => this.toast(plural((days > 0 ? pet.low : pet.empty).replace('{name}', itemName(itemId)).replace('{days}', String(days))), 4500));
    bus.on('litter.missed', () => this.toast(pet.litterMissed, 4500));
    // Save com móveis em conflito no mapa: voltaram para a mochila ao carregar (session.repairPlaced).
    bus.on('save.repaired', ({ itemIds }) => this.toast(uiText.delivery.repairedOnLoad.replace('{names}', [...new Set(itemIds.map(itemName))].join(', ')), 9000));
    bus.on('cat.medicated', ({ catId, dosesGiven, days }) => {
      if (dosesGiven < days) this.toast(uiText.health.dose.replace('{name}', session.catName(catId)).replace('{n}', String(dosesGiven)).replace('{days}', String(days)));
    });
    // Pegou de outro gato: sem a consulta, ninguém sabe o que é ainda (o diagnóstico é da Fernanda), só que não parece bem.
    bus.on('cat.infected', ({ catId }) =>
      this.toast(catSexText(session, session.state.flags[content.health.randomIllness.requiresFlag] ? uiText.health.sick : uiText.health.sickNoClinic, catId).replace('{name}', session.catName(catId)), 4500),
    );
    bus.on('customers.away', ({ sickCats }) => this.toast(uiText.health.customersAway.replace('{n}', String(sickCats)), 5000));
    bus.on('clinic.intake_overdue', ({ cats }) => this.toast((cats === 1 ? uiText.health.intakeOverdueOne : uiText.health.intakeOverdue).replace('{n}', String(cats)), 5000));
    // Chegada de gatos: a pista, a pergunta (sim/não) e onde o gato foi parar.
    const at = uiText.arrivals;
    bus.on('arrival.started', ({ arrivalId }) => {
      const clue = this.session.arrivals.def(arrivalId)?.clue ?? 'none';
      const text = at.clue[clue];
      if (text) this.toast(this.fillNames(text), 4500);
    });
    bus.on('arrival.choice', ({ key }) => {
      const c = at.choices[key as keyof typeof at.choices];
      if (!c) return this.session.answerArrival(true);
      // A pergunta espera a fala da chegada (a do vizinho, por exemplo) acabar.
      void this.afterDialogue()
        .then(() => this.confirm(this.fillNames(c.question), c.yes, c.no))
        .then((yes) => this.session.answerArrival(yes));
    });
    // Dicas dos vizinhos: ela escolhe quem ouvir (a escolha muda a dificuldade e dá corações a quem ajudou).
    bus.on('arrival.ask', ({ options }) => {
      const list = options.map((o) =>
        at.ask.option.replace('{npc}', content.npcs[o.npc]?.name ?? '').replace('{tip}', at.tips[o.tip as keyof typeof at.tips] ?? ''),
      );
      void this.afterDialogue()
        .then(() => this.choose(at.ask.question, list))
        .then((i) => this.session.answerArrivalAsk(i));
    });
    bus.on('arrival.fed', ({ fed, times }) => {
      const catId = session.state.arrivals.active?.catId ?? '';
      this.toast(catSexText(session, fed >= times ? at.fedLast : at.fed, catId), 4000);
    });
    bus.on('arrival.finished', ({ outcome, placement, catId }) => {
      // Gato que entrou assustado: o aviso com o nome dele (cat.named) já conta; o "gato novo no café" repetia.
      if (outcome === 'accepted' && placement === 'sheltered' && catId && session.catSettling(catId)) return;
      const text = outcome === 'expired' ? at.finished.expired : outcome !== 'accepted' ? at.finished.declined : placement ? at.finished[placement] : '';
      if (text) this.toast(text.replace('{days}', String(content.arrivals.provisional.days)), 4500);
    });
    bus.on('arrival.provisional_settled', () => this.toast(at.settled, 4000));
    bus.on('arrival.provisional_expired', () => this.toast(at.expired, 4500));
    const ft = uiText.festival;
    const festName = (id: string) => content.festivals.find((f) => f.id === id)?.name ?? '';
    bus.on('festival.progress', ({ step }) => this.toast(ft[step], step === 'prep' || step === 'decor' ? 2500 : 3500));
    bus.on('festival.scheduled', ({ festivalId, day }) => this.toast(ft.scheduled.replace('{name}', festName(festivalId)).replace('{date}', this.festivalDate(day)), 4500));
    // Prazo da placa (data/festivals.json: closePoint.by): "12:00" vira "12h".
    const hour = (by: string) => by.replace(/:00$/, 'h').replace(/^0(\d)/, '$1');
    const placeBy = (festivalId: string) => hour(this.session.content.festivals.find((f) => f.id === festivalId)?.closePoint?.by ?? '');
    const untilOf = (festivalId: string) => hour(this.session.content.festivals.find((f) => f.id === festivalId)?.until ?? '');
    bus.on('festival.missed', ({ festivalId, late, evening }) =>
      this.toast((evening ? ft.missedEvening.replace('{until}', untilOf(festivalId)) : late ? ft.missedLate.replace('{by}', placeBy(festivalId)) : ft.missed).replace('{name}', festName(festivalId)), 5500),
    );
    bus.on('festival.started', ({ festivalId, fromItem }) => {
      const day = this.session.state.festivals.active?.day;
      if (fromItem && day != null) this.toast(ft.flyersArrived.replace('{name}', festName(festivalId)).replace('{date}', this.festivalDate(day)), 7000);
    });
    bus.on('festival.itemWaiting', ({ festivalId, busyWith }) => {
      const def = content.festivals.find((f) => f.id === festivalId);
      const text = busyWith ? ft.itemBusy.replace('{other}', festName(busyWith)) : (def?.repeatWaiting ?? '');
      if (text) this.toast(text, 7000);
    });
    bus.on('festival.noPrep', ({ festivalId, retryIn }) => this.toast(ft.noPrep.replace('{name}', festName(festivalId)).replace('{n}', String(retryIn)), 8000));
    bus.on('festival.endSoon', ({ festivalId, until }) => this.toast(ft.endSoon.replace('{name}', festName(festivalId)).replace('{until}', hour(until)), 6000));
    bus.on('festival.closeSoon', ({ festivalId, by }) => this.toast(ft.closeSoon.replace('{name}', festName(festivalId)).replace('{by}', hour(by)), 6000));
    bus.on('festival.finished', (e) => void this.festivalSummary(e));
    bus.on('photo.best', () => this.toast(uiText.minigames.photo.record, 3500));
    bus.on('customer.left', ({ stars }) => stars !== undefined && this.renderReputation());
    bus.on('reputation.changed', () => {
      const el = this.root.querySelector<HTMLElement>('.hud-rep');
      el?.classList.remove('bump');
      void el?.offsetWidth; // reinicia a animação
      el?.classList.add('bump');
    });
    // Energia: a barrinha acompanha; avisa uma vez ao ficar cansada e ao zerar.
    bus.on('energy.changed', ({ level }) => {
      this.renderEnergy();
      if (level !== 'ok' && level !== this.energyWarned) this.toast(uiText.energy[level], 4000);
      this.energyWarned = level === 'ok' ? null : level;
    });
    bus.on('curfew.soon', () => this.toast(uiText.energy.curfewSoon, 4500));
    bus.on('energy.recovered', ({ source, amount }) => this.toast(uiText.energy[source].replace('{n}', String(amount)), 3000));
    bus.on('rest.changed', ({ uid }) => {
      if (uid) this.toast(uiText.energy.sofa, 3500);
    });
    bus.on('rest.full', () => this.toast(uiText.energy.rested, 3000));
    bus.on('reputation.threshold_reached', ({ thresholdId }) => {
      const t = content.reputation.thresholds.find((x) => x.id === thresholdId);
      if (t) this.toast(uiText.reputation.reached.replace('{name}', t.name), 4000);
    });
    // Gato novo: entra assustado (precisa da confiança) e, depois dela, fica de boa.
    // (Depois do nome: o gato gerado chega sem nome e a caixa de nome abre primeiro.)
    bus.on('cat.named', ({ catId, name }) => session.catSettling(catId) && this.toast(catSexText(session, uiText.cats.arrivedScared, catId).replace('{cat}', name), 5000));
    bus.on('cat.settled', ({ catId }) => this.toast(uiText.cats.settled.replace('{cat}', session.catName(catId)), 4000));
    bus.on('cats.crowded', () => this.toast(uiText.cats.crowded, 5000));
    bus.on('cat.cured', ({ catId }) => this.toast(catSexText(session, uiText.health.cured, catId).replace('{name}', session.catName(catId)), 3500));
    // Clínica: as falas da Fernanda (data/vet_text.json) quando ela traz o gato, quando ele sai do cercadinho, a
    // complicação e o desconto de amiga. Falas: no balão de fala (por cima de tudo), na fila.
    const fernanda = (text: string) => void this.npcSay(content.clinic.vet, text);
    // O que acontece no café (a saída do cercadinho, a complicação): a fala espera ela entrar no café (de manhã ela
    // chega pela rua). A entrega do gato operado é uma cena (WorldScene.vetDeliveryScene).
    const atCafe: string[] = [];
    const inCafe = (text: string) => (session.atHome() ? fernanda(text) : atCafe.push(text));
    bus.on('map.entered', () => {
      if (session.atHome()) atCafe.splice(0).forEach(fernanda);
      // Nos primeiros pedidos, chegando com compras na mochila: lembra que só a despensa vale para o cardápio.
      if (session.atHome() && session.state.service.served < PANTRY_LESSON_UNTIL && session.service.ingredientsInBag() > 0) this.toast(uiText.chores.pantryLesson, 5000);
    });
    bus.on('clinic.released', ({ catId }) => inCafe(vetLine(session, 'neuter.released', {}, catId)));
    bus.on('clinic.complication', ({ catId, missedFeed }) => {
      inCafe(vetLine(session, 'neuter.complication', {}, catId));
      if (missedFeed) inCafe(vetLine(session, 'neuter.missedFeed', {}, catId));
    });
    bus.on('clinic.friend_discount', () => fernanda(vetLine(session, 'discount.friend')));
    // Doença que passa de gato para gato: em tratamento, fica isolado até sarar.
    bus.on('cat.diagnosed', ({ catId, disease, cans }) => {
      if (!diseaseContagious(content.health, disease)) return;
      fernanda(vetLine(session, 'intake.sickIsolate', {}, catId));
      if (cans) fernanda(vetLine(session, 'intake.sickCans', { cans }, catId));
    });
    bus.on('clinic.checkup', ({ catId }) => fernanda(vetLine(session, 'intake.checkup', {}, catId)));
    bus.on('clinic.credit', () => fernanda(vetLine(session, 'credit.offer')));
    bus.on('clinic.debt_paid', () => fernanda(vetLine(session, 'credit.retroactive')));
    bus.on('debt.paid', ({ amount, left }) => this.toast((left > 0 ? uiText.health.debtPaid : uiText.health.debtDone).replace('{amount}', String(amount)).replace('{left}', String(left)), 3000));
    // A caixa aberta: o que veio nela (uma linha só, mesmo com vários itens).
    bus.on('delivery.box_opened', ({ itemIds }) => this.toast(uiText.delivery.unpacked.replace('{item}', listNames(itemIds.map((id) => content.items[id]?.name ?? id))), 3500));
    bus.on('job.completed', () => this.session.noMoreJobsForGoal() && this.toast(uiText.goals.jobsTomorrow, 5000));
    bus.on('job.extra', () => this.toast(uiText.goals.jobsExtra, 4000));
    bus.on('job.completed', ({ jobId, reward }) => this.toast(`${uiText.news.done}: ${content.jobs[jobId]?.title ?? ''} (+${reward})`));
    bus.on('money.changed', () => this.refresh(true));
    bus.onAny(() => this.refresh());
    this.refresh();
  }

  /** Falas ou catálogo abertos: a personagem não anda. */
  isBusy(): boolean {
    return this.isDialogueOpen() || this.quick.isOpen() || this.isCatalogOpen() || this.cutscene.isOpen() || this.naming.isOpen() || this.shop.isOpen() || this.news.isOpen() || this.menuBoard.isOpen() || this.recipeBook.isOpen() || this.backpack.isOpen() || this.consult.isOpen() || this.reveal !== null || this.paused;
  }

  /** O losango de atalhos: escolhida a ponta, quem chamou abre (o celular, a mochila...). */
  openQuickMenu(onPick: (opens: QuickOpens) => void): void {
    this.quick.open(onPick, this.session.lessonOn('goals') ? 'goals' : undefined);
  }

  closeQuickMenu(): void {
    this.quick.close();
  }

  isQuickMenuOpen(): boolean {
    return this.quick.isOpen();
  }

  /** As metas por inteiro (o mesmo que clicar no balão): abre ou recolhe. */
  /** As metas abertas por inteiro (o controle anda pelos botões delas, como numa janela). */
  isGoalsOpen(): boolean {
    return this.goals.classList.contains('open');
  }

  toggleGoals(): void {
    if (this.goals.classList.contains('empty')) return;
    this.closeTerm();
    if (!this.isGoalsOpen()) {
      // A meta longa abre inteira na primeira vez; depois, numa linha só.
      const long = this.session.goals().filter((g) => g.long !== undefined);
      this.unfolded = new Set(long.filter((g) => !this.session.goalFolded(g)).map((g) => g.beatId));
      for (const g of long) this.session.goalSeen(g);
      this.refresh();
    }
    this.goals.classList.toggle('open');
    this.updateUnread();
  }

  /** As metas longas abertas por inteiro agora (as outras ficam numa linha). */
  private unfolded = new Set<string>();

  /** A explicação aberta de uma palavra-chave (data/glossary.json), por cima das metas. */
  private termEl: HTMLElement | null = null;

  private openTerm(id: string): void {
    const term = glossary.terms.find((x) => x.id === id);
    if (!term) return;
    this.closeTerm();
    const el = document.createElement('div');
    el.className = 'confirm-layer g-term';
    el.innerHTML = `<div class="panel confirm"><h2>${esc(term.title)}</h2><p>${esc(term.text)}</p><div class="buttons"><button class="menu-btn close">${esc(uiText.glossaryClose)}</button></div></div>`;
    el.addEventListener('click', (e) => {
      if (e.target === el || (e.target as HTMLElement).closest('.close')) this.closeTerm();
    });
    this.root.appendChild(el);
    this.termEl = el;
  }

  private closeTerm(): void {
    this.termEl?.remove();
    this.termEl = null;
  }

  /** O texto de uma meta com as palavras-chave clicáveis (já escapado). */
  private words(text: string): string {
    const names = Object.keys(this.session.state.cats).map((id) => this.session.catName(id));
    return glossaryParts(glossary, text, names)
      .map((p) => (p.term ? `<button class="g-word" data-term="${p.term}">${esc(p.text)}</button>` : esc(p.text)))
      .join('');
  }

  /** O que ela já leu no subconsciente (os textos das linhas); não vai para o save: ao carregar, tudo volta a avisar uma vez. */
  private readonly readGoals = new Set<string>();

  /** Meta, passo, tarefa ou aviso que ela ainda não viu com o painel aberto: o ícone fica pulando com o "!". */
  private updateUnread(): void {
    // Números de fora (a contagem muda sem ser coisa nova). A parte "café" é o atendimento ao vivo: não conta.
    const rows = [...this.goals.querySelectorAll('.g-head h3, .g-now .t, li:not(.done):not(.auto) .t, .g-alert')].filter((el) => !el.closest('.g-cafe'));
    const texts = rows.map((el) => (el.textContent ?? '').replace(/\d+/g, '#'));
    const open = this.goals.classList.contains('open');
    if (open) for (const t of texts) this.readGoals.add(t);
    this.goals.classList.toggle('unread', !open && texts.some((t) => !this.readGoals.has(t)));
    this.updateGoalsLesson(open);
  }

  /** A primeira meta: um cartão embaixo do ícone ensina o que ele é e como abrir. Fica até ela abrir uma vez; não trava nada. */
  private updateGoalsLesson(open: boolean): void {
    if (open) this.session.lessonDone('goals');
    const el = this.root.querySelector<HTMLElement>('.goals-lesson')!;
    const on = this.session.lessonOn('goals') && !this.goals.classList.contains('empty');
    el.hidden = !on;
    if (!on) return;
    const t = uiText.goalsLesson;
    const how = fillControls(controls, byInput(t.how, t.howTouch, t.howPad), touch.mode);
    el.innerHTML = `<strong>${t.title}</strong><p>${t.text}</p><p class="how">${how}</p>`;
  }

  /** Menu de pausa aberto (o mundo para e o relógio também). */
  paused = false;

  /**
   * O relógio para em falas, cenas, caixa de nome e transições, e também com o celular ou a mochila abertos (ler o jornal,
   * escolher o que comprar e arrumar a mochila não gastam o dia: decisão 303; o mundo todo para junto: decisão 356). A
   * prateleira e o caixa do mercado não param o tempo.
   */
  pausesClock(): boolean {
    return this.isDialogueOpen() || this.cutscene.isOpen() || this.naming.isOpen() || this.reveal !== null || this.paused || this.mealCat !== null || this.pausesWorld();
  }

  /** O mundo inteiro para (clientes, gatos, relógio e som) com o menu de atalhos e com tudo o que ele abre: celular, mochila, cardápio e subconsciente (decisão 366). */
  pausesWorld(): boolean {
    return this.quick.isOpen() || this.backpack.isOpen() || this.news.isOpen() || this.menuBoard.isOpen() || this.recipeBook.isOpen() || (this.isGoalsOpen() && !this.goals.classList.contains('empty'));
  }

  isDialogueOpen(): boolean {
    return this.dialogueLayer.classList.contains('open') || this.cutscene?.isOpen() === true || this.naming?.isOpen() === true;
  }

  /** O Market (app do celular) está aberto: a tecla C abre e fecha ele. */
  isCatalogOpen(): boolean {
    return this.news.isMarketOpen();
  }

  /** Assistência: o Market aberto com as trocas do móvel escolhido no café. */
  openUpgrade(uid: string): void {
    this.closeShop();
    this.news.open('phone', 'market');
    this.news.showUpgrade(uid);
  }

  /** "Trocar X por Y? N moedas (diferença + serviço)": sim troca no lugar e fecha o celular para ver. */
  private async confirmUpgrade(uid: string, to: string): Promise<void> {
    const t = uiText.upgrade;
    const p = this.session.state.placed.find((x) => x.uid === uid);
    const option = this.session.upgradeOptions(uid).find((o) => o.itemId === to);
    if (!p || !option) return this.problem('no_upgrade');
    const fee = content.upgrades.fee;
    const text = t.confirm
      .replace('{from}', content.items[p.item]!.name)
      .replace('{to}', content.items[to]!.name)
      .replace('{cost}', String(option.cost))
      .replace('{diff}', String(option.cost - fee))
      .replace('{fee}', String(fee));
    if (!(await this.confirm(text, t.yes, t.no))) return;
    const r = this.session.upgradePlaced(uid, to);
    if (!r.ok) return this.problem(r.reason as keyof typeof uiText.problems);
    this.news.close();
    this.toast(t.done);
  }

  /**
   * O Market aberto na aba Construção. `builderHere`: o Tião está ali (acabou a obra e perguntou se ela quer mais algum
   * serviço): a obra escolhida nesta aberta vai direto para o orçamento, sem ligar para ele.
   */
  openConstruction(builderHere = false): void {
    this.closeShop();
    this.news.open('phone', 'market');
    this.builderHereOpen = builderHere ? this.news.opens : -1;
    this.news.marketTab(uiText.market.tabs.find((t) => 'renovation' in t && t.renovation)?.id ?? '');
  }

  /** A aberta do celular em que o Tião está ali (openConstruction); -1: nenhuma (fechou, ou abriu de novo pelo celular). */
  private builderHereOpen = -1;

  /** O orçamento da obra pedida (depois da ligação, ou direto com o Tião ali): sim paga e ele vem amanhã. */
  private async askQuote(): Promise<void> {
    const session = this.session;
    const q = session.state.construction.quote;
    if (!q) return;
    const t = uiText.construction;
    const text = (q.kind === 'finish' ? t.callFinish : t.callRepair).replace('{work}', workName(q)).replace('{labor}', String(q.labor)).replace('{days}', daysText(q.days));
    const yes = await this.confirm(text, t.yes, t.no);
    const r = session.answerQuote(yes);
    if (!r.ok) return this.problem(r.reason as keyof typeof uiText.problems);
    if (yes) this.toast(t.accepted);
    else if (q.material > 0) this.toast(t.declined);
  }

  /** "hoje às 07:00", "amanhã às 07:00" ou "seg às 07:00". */
  private whenText(next: { day: number; open: string }): string {
    const t = uiText.scheduleApp;
    const ahead = next.day - this.session.state.day;
    return (ahead === 0 ? t.today : ahead === 1 ? t.tomorrow : t.onDay.replace('{weekday}', uiText.weekdays[this.session.service.weekday(next.day)] ?? '')).replace('{time}', next.open);
  }

  /**
   * Plaquinha de horário na fachada: um quadro no centro da tela (como um mural), com o status de agora, a semana dia
   * por dia (hoje em destaque, dias fechados escritos) e, no café, o almoço. Um por vez; E, Esc ou clique fecham, e o
   * relógio para enquanto ele está aberto (como a caixa de confirmação).
   */
  showHours(doorId: string): void {
    const h = this.session.placeHours(doorId);
    if (!h || this.reveal) return;
    const t = uiText.hoursSign;
    const name = h.cafe ? t.cafe : h.name;
    const [status, tone] = !h.enabled
      ? [t.notYet, 'closed']
      : h.soon
        ? [t.soon, 'closed']
        : h.lunch?.now
        ? [t.lunchNow.replace('{back}', h.lunch.to), 'lunch']
        : h.openNow
          ? [t.open.replace('{close}', h.today?.close ?? h.close), 'open']
          : [h.next ? t.closed.replace('{when}', this.whenText(h.next)) : t.closedNoTime, 'closed'];
    const today = this.session.service.weekday();
    const hours = t.hours.replace('{open}', h.open).replace('{close}', h.close);
    const rows = t.weekdays
      .map((day, i) => {
        const label = i === today ? `${day} · ${t.today}` : day;
        // Hoje, com o horário mudado no app: o de hoje (o novo vale a partir de amanhã).
        const opens = i === today && h.today ? h.today.opens : h.days[i];
        const text = i === today && h.today ? t.hours.replace('{open}', h.today.open).replace('{close}', h.today.close) : hours;
        return `<tr class="${i === today ? 'today' : ''}${opens ? '' : ' off'}"><td>${esc(label)}</td><td>${esc(opens ? text : t.closedDay)}</td></tr>`;
      })
      .join('');
    const lunch = h.lunch ? `<p class="hb-lunch">${esc(t.lunch)}: ${esc(t.hours.replace('{open}', h.lunch.from).replace('{close}', h.lunch.to))}</p>` : '';
    const el = document.createElement('div');
    el.className = 'confirm-layer hours-layer';
    el.innerHTML = `<div class="hours-board"><div class="hb-paper">
        <h2>${esc(name)}</h2>
        <p class="hb-status ${tone}">${esc(status)}</p>
        <table>${rows}</table>${lunch}
        <p class="hb-close">${esc(byInput(t.close, uiText.touchText.close, uiText.padText.close))}</p>
      </div></div>`;
    this.root.appendChild(el);
    const close = () => {
      window.removeEventListener('keydown', onKey);
      el.remove();
      this.reveal = null;
      this.refresh();
    };
    const onKey = (e: KeyboardEvent) => {
      if (['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    };
    this.reveal = { el, done: close };
    this.refresh();
    // Espera um instante: o mesmo E que abriu não fecha.
    window.setTimeout(() => window.addEventListener('keydown', onKey), 200);
    el.addEventListener('click', close);
  }

  toggleCatalog(): void {
    if (this.isCatalogOpen()) this.closeCatalog();
    else if (!this.isDialogueOpen()) {
      this.closeShop();
      this.news.open('phone', 'market');
    }
  }

  closeCatalog(): void {
    if (this.isCatalogOpen()) this.news.close();
  }

  setHint(mode: HintMode): void {
    this.hintMode = mode;
    this.renderHint();
  }

  /**
   * Aviso no alto da tela. Os longos (4 s ou mais: selo, cardápio da estação, receita nova) esperam a vez em fila em
   * vez de apagar outro longo que ainda está na tela; os curtos aparecem na hora.
   */
  /**
   * Aviso na pilha: o novo entra embaixo dos que estão na tela, cada um some no seu tempo; com mais de MAX_TOASTS, o
   * mais antigo sai na hora. O mesmo texto de novo não duplica: só renova o tempo dele.
   */
  /** Tela de fim de dia aberta: os avisos que chegam nela (gato doente, ração acabando...) esperam ela fechar. */
  private inDayTransition = false;
  private heldToasts: { text: string; ms: number }[] = [];

  toast(text: string, ms = 1600): void {
    if (this.inDayTransition) {
      this.heldToasts.push({ text, ms });
      return;
    }
    text = keyless(text);
    const same = this.toasts.find((t) => t.text === text);
    if (same) {
      window.clearTimeout(same.timer);
      same.timer = window.setTimeout(() => this.dropToast(same), ms);
      return;
    }
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = text;
    this.toastEl.appendChild(el);
    // No próximo quadro: a transição de opacidade aparece.
    requestAnimationFrame(() => el.classList.add('show'));
    const t = { el, text, long: ms >= LONG_TOAST_MS, timer: 0 };
    t.timer = window.setTimeout(() => this.dropToast(t), ms);
    this.toasts.push(t);
    while (this.toasts.length > MAX_TOASTS) this.dropToast(this.toasts[0]!);
  }

  private dropToast(t: { el: HTMLElement; text: string; timer: number; long: boolean }): void {
    const i = this.toasts.indexOf(t);
    if (i < 0) return;
    this.toasts.splice(i, 1);
    window.clearTimeout(t.timer);
    t.el.classList.remove('show');
    window.setTimeout(() => t.el.remove(), 200);
  }

  /** Aviso com um texto de data/ui_text.json. */
  toastText(key: 'notHome'): void {
    this.toast(uiText[key]);
  }

  problem(reason: keyof typeof uiText.problems, vars: Record<string, string> = {}): void {
    services().audio.sfx('error');
    this.toast(Object.entries(vars).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, v), uiText.problems[reason] ?? reason));
  }

  private waitButton(until: number): string {
    return `<button class="menu-btn small wait" data-until="${until}" title="${uiText.waitTitle}">${uiText.wait}</button>`;
  }

  /** Hora de um momento absoluto, dizendo se é amanhã. */
  private clockOf(at: number): { time: string; tomorrow: boolean } {
    const t = at - this.session.state.day * 1440;
    return { time: formatClock(t >= 1440 ? t - 1440 : t, 5), tomorrow: t >= 1440 };
  }

  /** Bolinhas de progresso (até 8; mais que isso, o número). */
  /** Quanto já foi feito, sempre como "x/y" (pedido da Bi: no lugar das bolinhas). */
  private pips(done: number, total: number): string {
    return `<span class="count">${done}/${total}</span>`;
  }

  /** Uma linha do balão: ícone (opcional), texto e o que vai à direita (contador, bolinhas, botão). */
  private row(text: string, opts: { icon?: string; cls?: string; right?: string; html?: boolean } = {}): string {
    const icon = opts.icon ? iconHtml(opts.icon, 10) : '';
    // O que já foi feito não precisa de explicação.
    const body = opts.html ? text : opts.cls?.includes('done') ? esc(text) : this.words(text);
    return `<li class="${opts.cls ?? ''}">${icon}<span class="t">${body}</span>${opts.right ?? ''}</li>`;
  }

  /**
   * A parte "Hoje": a rotina, os pedidos, a chegada, o festival (as já feitas viram uma linha) e o café (atendimento,
   * bandeja, pia, entregas); e os alertas numa faixa no fim (café vazio, gatos doentes).
   */
  private extrasHtml(): { today: string; alert: string } {
    const c = uiText.chores;
    const g = uiText.goals;
    const today: string[] = [];
    const cafe: string[] = [];
    const alerts: string[] = [];
    let doneToday = 0;
    for (const ch of this.session.chores()) {
      // Gatos doentes demais: o aviso do café vazio.
      if (ch.kind === 'sick') {
        alerts.push(c.sick);
        continue;
      }
      // Pote ou caixa automáticos abastecidos: feito sozinho; a linha fica, só com os dias guardados.
      if (ch.done && ch.auto !== undefined) {
        const days = (ch.auto === 1 ? c.autoDay : c.autoDays).replace('{n}', String(ch.auto));
        cafe.push(this.row(ch.kind === 'feed' ? c.autoFood : c.autoLitter, { icon: ch.kind === 'feed' ? 'racao_aberta' : 'areia_balde', cls: 'auto', right: `<span class="count">${esc(days)}</span>` }));
        continue;
      }
      if (ch.done) {
        doneToday++;
        continue;
      }
      if (ch.kind === 'care') {
        // O mesmo ícone do balão em cima do gato; sem a escova/varinha, diz onde comprar.
        const t = c.care[ch.need!] as { do: string; buy: string; more?: string };
        // Sem a ferramenta: comprar; com brinquedos de menos no café: "compre mais brinquedos".
        const line = (!ch.hasTool ? t.buy : ch.toysShort && t.more ? t.more : t.do).replace('{cat}', this.session.catName(ch.catId!));
        const art = content.health.care.bubbles[ch.need!];
        const icon = art?.icon ?? (art?.item ? content.items[art.item]?.icon : undefined);
        today.push(this.row(line, { icon }));
        continue;
      }
      if (ch.kind === 'ced_goal') {
        today.push(this.row(c.cedGoal, { icon: 'caixa_bilhete', right: ch.progress ? this.pips(ch.progress[0], ch.progress[1]) : '' }));
        continue;
      }
      if (ch.kind === 'ced_campaign') {
        const text = ch.days === 0 ? c.cedCampaignToday : ch.days === 1 ? c.cedCampaignTomorrow : c.cedCampaign.replace('{n}', String(ch.days));
        today.push(this.row(text, { icon: 'caixa_bilhete' }));
        continue;
      }
      // O dia da campanha: encontrar a Fernanda, pegar os gatos (quantos na caixa) e, na manhã seguinte, soltar.
      if (ch.kind === 'ced_meet' || ch.kind === 'ced_capture' || ch.kind === 'ced_release') {
        const text = ch.kind === 'ced_meet' ? c.cedMeet : ch.kind === 'ced_capture' ? c.cedCapture : c.cedRelease;
        today.push(this.row(text, { icon: 'caixa_bilhete', right: ch.progress ? this.pips(ch.progress[0], ch.progress[1]) : '' }));
        continue;
      }
      if (ch.kind === 'ced_sign') {
        today.push(this.row(c.cedSign, { icon: 'caixa_bilhete' }));
        continue;
      }
      if (ch.kind === 'poop') {
        today.push(this.row(c.poop, { icon: 'areia_balde' }));
        continue;
      }
      // Frio (inverno): sem cantinho quente, montar um; com ele, o gato só está se esquentando.
      if (ch.kind === 'cold') {
        const n = this.session.coldCats().length;
        const name = this.session.catName(ch.catId!);
        const text = ch.warm ? (n > 1 ? c.coldWarmingMany.replace('{n}', String(n)) : c.coldWarming.replace('{cat}', name)) : n > 1 ? c.coldSpotMany : c.coldSpot.replace('{cat}', name);
        today.push(this.row(text, { icon: 'mantinha' }));
        continue;
      }
      if (ch.kind === 'litter') {
        today.push(this.row(c.litter, { icon: 'areia_balde', right: ch.progress && ch.progress[1] > 1 ? this.pips(ch.progress[0], ch.progress[1]) : '' }));
        continue;
      }
      // Clínica: consulta de entrada, buscar, pontinho e a latinha do cercadinho.
      if (ch.kind === 'clinic') {
        const text = c.clinic[ch.clinic!].replace('{cat}', ch.catId ? this.session.catName(ch.catId) : '');
        today.push(this.row(text, { icon: ch.clinic === 'pen_food' || ch.clinic === 'pen_wait' ? content.items[content.clinic.pen.food]?.icon : ch.clinic === 'sick' ? 'sinal_termometro' : 'remedio', right: ch.progress ? this.pips(ch.progress[0], ch.progress[1]) : '' }));
        continue;
      }
      // Gato que acabou de chegar: a confiança.
      if (ch.kind === 'settle') {
        today.push(this.row(catSexText(this.session, c.settle, ch.catId!).replace('{cat}', this.session.catName(ch.catId!)), { icon: 'petisco_biscoito' }));
        continue;
      }
      // Comida: "Encha a tigela de ração", com quantos já comeram (x/y), mesmo com um gato só.
      const feedText = c.feedAll;
      // Despensa: quais compras ainda estão na mochila ("Guarde na despensa: Laranja, Açúcar").
      const pantryText = c.pantryItems.replace('{items}', listNames(this.session.service.ingredientsToStore().map((id) => content.items[id]?.name ?? id)));
      const text = ch.kind === 'feed' ? feedText : ch.kind === 'pantry' ? pantryText : ch.kind === 'ingredients' ? c.ingredients : c.sweep;
      const icon = ch.kind === 'feed' ? 'racao_aberta' : ch.kind === 'pantry' || ch.kind === 'ingredients' ? 'caixas_empilhadas' : 'vassoura';
      today.push(this.row(text, { icon, right: ch.progress ? this.pips(ch.progress[0], ch.progress[1]) : '' }));
    }
    for (const job of this.session.activeJobs()) {
      const step = job.steps[this.session.jobStep(job.id)];
      const [done, total] = this.session.jobStepProgress(job.id);
      today.push(this.row(`<b>${esc(c.job)}:</b> ${this.words(step?.text ?? job.title)}`, { icon: 'caixa_bilhete', html: true, right: total > 1 ? this.pips(done, total) : '' }));
    }
    // Encontros da estação (piquenique, noite do sorvete): quando é e o preparo.
    for (const v of this.session.gatheringsView()) {
      const t = v.def.texts;
      today.push(this.row(`<b>${esc(v.today ? t.goalToday : t.goal)}</b>`, { html: true }));
      // O preparo: feito (tudo no lugar), marcado como feito; o quanto falta, só no contador da direita.
      if (v.prep && t.prep) {
        const ready = v.prep[0] >= v.prep[1];
        today.push(this.row(t.prep.replace('{n}', String(v.prep[0])).replace('{count}', String(v.prep[1])), { cls: ready ? 'done' : '', right: this.pips(v.prep[0], v.prep[1]) }));
      }
    }
    // Pedidos dos amigos (não expiram): quem pediu, o que fazer e quanto falta.
    for (const r of this.session.friendRequests()) {
      const who = content.npcs[r.def.npc]?.name ?? '';
      today.push(this.row(`<b>${esc(who)}:</b> ${this.words(r.def.text)}`, { icon: 'caixa_bilhete', html: true, right: r.total > 1 ? this.pips(r.done, r.total) : '' }));
    }
    // Chegada de gato e festival em andamento: o que fazer agora.
    const arrival = this.arrivalLine();
    if (arrival) today.push(arrival);
    const fest = this.festivalLine();
    if (fest) today.push(fest);
    const santa = this.santaLine();
    if (santa) today.push(santa);
    const hw = this.halloweenLine();
    if (hw) today.push(hw);
    if (doneToday > 0) today.push(`<li class="done-sum">${esc((doneToday === 1 ? g.doneTodayOne : g.doneToday).replace('{n}', String(doneToday)))}</li>`);

    const sv = this.session.service;
    // Fora do horário (app Horário): quando abre de novo. Só durante o dia e com o café já atendendo.
    if (sv.enabled() && !sv.isOpen() && this.session.state.time < 22 * 60) cafe.push(this.row(uiText.service.closed.replace('{when}', openingText(this.session)), { icon: 'xicara_limpa' }));
    if (sv.isOpen()) {
      const cap = sv.capacity().total;
      if (cap > 0) cafe.push(this.row(g.service, { icon: 'xicara_limpa', right: this.pips(this.session.state.service.customers.length, cap) }));
      const blocked = sv.arrivalsBlocked();
      if (blocked) alerts.push(uiText.service.blocked[blocked]);
    }
    // Equipamento quebrado (sem o Tião consertando): o aviso fica no balão até chamar.
    for (const uid of sv.brokenEquipment()) {
      if (sv.isRepairing(uid)) continue;
      const item = this.session.state.placed.find((pl) => pl.uid === uid)?.item ?? '';
      alerts.push(uiText.service.brokenAlert.replace('{name}', content.items[item]?.name ?? '').replace('{price}', String(content.service.breakdown?.repairPrice ?? 0)));
    }
    if (this.session.state.tray) cafe.push(this.row(uiText.service.tray, { icon: 'bandeja_vazia', right: this.pips(this.session.state.hands.length, sv.handsCapacity()) }));
    for (const h of this.session.state.hands) cafe.push(this.row(uiText.service.hands.replace('{name}', handItemName(h, (id) => this.session.catName(id)))));
    if (this.session.state.sink.washing) cafe.push(this.row(sv.sinkPaused() ? uiText.service.sinkPaused : uiText.service.sinkWashing, { icon: 'xicara_suja' }));
    else if (sv.sinkLoad() > 0) cafe.push(this.row(uiText.service.sinkLoad, { icon: 'xicara_suja', right: `<span class="count">${sv.sinkLoad()}</span>` }));
    for (const uid of Object.keys(this.session.state.washers)) {
      if (sv.washerProgress(uid) !== undefined) cafe.push(this.row(uiText.service.washerWashing, { icon: 'xicara_suja' }));
      else if (sv.washerLoad(uid) > 0) cafe.push(this.row(uiText.service.washerLoad, { icon: 'xicara_suja', right: `<span class="count">${sv.washerLoad(uid)}</span>` }));
    }
    const d = uiText.delivery;
    const next = this.session.nextArrival();
    if (next !== undefined) {
      const { time, tomorrow } = this.clockOf(next);
      cafe.push(this.row((tomorrow ? d.shippingTomorrow : d.shipping).replace('{time}', time), { icon: 'caixa_entrega_fechada', right: this.waitButton(next) }));
    }
    const n = (stage: 'door' | 'carried' | 'inside') => this.session.boxesAt(stage);
    const atDoor = n('door') - this.parcelsOnTheWay;
    if (atDoor > 0) cafe.push(this.row(d.atDoor, { icon: 'caixa_entrega_fechada', right: `<span class="count">${atDoor}</span>` }));
    if (n('carried')) cafe.push(this.row(keyless(d.carried), { icon: 'caixa_entrega_fechada', right: `<span class="count">${n('carried')}</span>` }));
    if (n('inside')) cafe.push(this.row(d.inside, { icon: 'caixa_entrega_aberta', right: `<span class="count">${n('inside')}</span>` }));

    const list = (items: string[], cls = '') => (items.length ? `<ul class="chores ${cls}">${items.join('')}</ul>` : '');
    // O alerta: a primeira frase vira o título (até o ":"), o resto é o que fazer.
    const alert = alerts
      .map((a) => {
        const k = a.indexOf(':');
        const [head, rest] = k > 0 ? [a.slice(0, k), a.slice(k + 1).trim()] : [a, ''];
        const tail = rest.charAt(0).toUpperCase() + rest.slice(1);
        return `<div class="g-alert"><b>! ${esc(head)}</b>${tail ? `<span>${this.words(tail)}</span>` : ''}</div>`;
      })
      .join('');
    return { today: list(today) + list(cafe, 'g-cafe'), alert };
  }

  /** Mostra um item grande no centro da tela (ex.: a chave). Resolve quando a jogadora continuar. */
  showItem(itemId: string): Promise<void> {
    const item = content.items[itemId];
    const el = document.createElement('div');
    el.className = 'item-reveal';
    // Imagem própria, ícone ou, sem ícone (móvel como o globo de neve do café), a miniatura da peça do mapa.
    const img = item?.revealImage ? `<img class="big" src="${item.revealImage}" alt="" />` : item?.iconImage ? `<img src="${item.iconImage}" alt="" />` : item?.icon ? iconHtml(item.icon, 64) : item ? itemThumbHtml(item, 64) : '';
    el.innerHTML = `<div class="rays"></div><div class="item-card">${img}<strong>${item?.name ?? ''}</strong></div><div class="hint">${byInput(uiText.itemReveal.continue, uiText.touchText.continue, uiText.padText.continue)}</div>`;
    this.root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('open'));
    return new Promise((resolve) => {
      const done = () => {
        if (!this.reveal) return;
        this.reveal = null;
        window.removeEventListener('keydown', onKey);
        el.remove();
        this.refresh();
        resolve();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          done();
        }
      };
      // Pequena espera: o mesmo Espaço que fechou a fala anterior não fecha a chave na hora.
      window.setTimeout(() => window.addEventListener('keydown', onKey), 250);
      el.addEventListener('click', done);
      this.reveal = { el, done };
    });
  }

  // ---------- Selos e desbloqueios: a tela no centro ----------

  /** Selos e receitas destrancados que ainda vão aparecer (juntam os do mesmo momento numa tela só). */
  private unlockQueue: { milestones: string[]; recipes: string[]; items: string[] } = { milestones: [], recipes: [], items: [] };
  private unlockTimer: number | null = null;

  /** Guarda o selo (ou a receita destrancada) e mostra a tela quando nada mais estiver aberto. */
  private queueUnlock(u: { milestone?: string; recipe?: string; item?: string }): void {
    if (u.milestone && !this.unlockQueue.milestones.includes(u.milestone)) this.unlockQueue.milestones.push(u.milestone);
    if (u.recipe && !this.unlockQueue.recipes.includes(u.recipe)) this.unlockQueue.recipes.push(u.recipe);
    if (u.item && !this.unlockQueue.items.includes(u.item)) this.unlockQueue.items.push(u.item);
    if (this.unlockTimer !== null) return;
    const tryShow = () => {
      // Espera falas, cenas e janelas fecharem (a tela entra depois, sem atropelar nada).
      if (this.isBusy() || this.handlers.sceneBusy?.()) {
        this.unlockTimer = window.setTimeout(tryShow, 400);
        return;
      }
      this.unlockTimer = null;
      const batch = this.unlockQueue;
      this.unlockQueue = { milestones: [], recipes: [], items: [] };
      if (batch.milestones.length || batch.recipes.length || batch.items.length) void this.showUnlocks(batch);
    };
    // Um pouco mais de um minuto do jogo: as receitas que o selo destranca chegam no minuto seguinte e entram juntas.
    this.unlockTimer = window.setTimeout(tryShow, 1500);
  }

  /** Tela cheia: cada selo com o motivo (o marco) e um retângulo para cada coisa liberada. */
  private showUnlocks(batch: { milestones: string[]; recipes: string[]; items: string[] }): Promise<void> {
    // O selo que destranca a receita (unlock: { milestone }), se for esse o caso.
    const unlockedBy = (r: string) => {
      const u = content.recipes[r]?.unlock;
      return u && 'milestone' in u ? u.milestone : undefined;
    };
    const t = uiText.unlocks;
    const kinds = uiText.statsApp.rewardKinds;
    const ms = batch.milestones.map((id) => content.milestones.milestones.find((m) => m.id === id)).filter((m): m is NonNullable<typeof m> => !!m);
    const card = (icon: string, name: string, kind: string, colors = '') => `<div class="u-card"><span class="u-icon">${icon}</span><strong>${esc(name)}</strong><span class="u-kind">${esc(kind)}</span>${colors}</div>`;
    const reward = (kind: string, id: string, group?: ColorGroup): string => {
      if (kind === 'recipe') {
        const r = content.recipes[id];
        return card(iconHtml(r?.icon, 32), r?.name ?? id, kinds.recipe);
      }
      if (kind === 'room') return card('<span class="u-glyph">⌂</span>', content.rooms.rooms.find((r) => r.id === id)?.name ?? id, kinds.room);
      if (kind === 'event') return card('<span class="u-glyph">★</span>', content.festivals.find((f) => f.id === id)?.name ?? id, kinds.event);
      if (kind === 'costume') return card('<span class="u-glyph">✿</span>', content.costume.pieces.find((p) => p.id === id)?.name ?? id, kinds.costume);
      if (kind === 'voucher') return card('<span class="u-glyph">✚</span>', uiText.clinic.voucherName, kinds.voucher);
      const item = content.items[id];
      const img = item?.icon ? iconHtml(item.icon, 32) : item ? itemThumbHtml(item, 32) : '';
      // O que não se encomenda pelo celular (ração, areia) diz a loja em que se compra: "Novo no Mercado da Vila".
      const shop = item && !marketGroupOf(item.tags) ? Object.values(content.shops).find((s) => s.items.includes(id)) : undefined;
      return card(img, group?.name ?? item?.name ?? id, kind === 'gift' ? kinds.gift : shop ? kinds.itemShop.replace('{shop}', shop.name) : kinds.item, group?.options.length ? swatchesHtml(group.options) : '');
    };
    // O mesmo item em várias cores é um cartão só, com os quadradinhos.
    const rewards = (kind: string, ids: string[]): string =>
      kind === 'item' || kind === 'gift' ? groupByColor(content.variants, ids).map((g) => reward(kind, g.id, g)).join('') : ids.map((id) => reward(kind, id)).join('');
    // O motivo: a trilha e o marco ("Clientes atendidos: 50"; sequência: "7 dias seguidos").
    const reason = (m: (typeof ms)[number]) => {
      const track = content.milestones.tracks.find((x) => x.id === m.track);
      return track?.kind === 'streak' ? t.reasonStreak.replace('{track}', track.name).replace('{n}', String(m.at)) : t.reason.replace('{track}', track?.name ?? m.track).replace('{n}', String(m.at));
    };
    const known = (r: string) => !!this.session.state.flags[`recipe.known.${r}`];
    const groups = ms.map((m) => {
      const all = [...new Set(m.reward.ids)];
      // Receita: só as que ela já aprendeu (as de outra estação chegam na época delas); mais as destrancadas por esta
      // conquista sem estar na lista dela.
      const ids = m.reward.kind === 'recipe' ? [...new Set([...all.filter(known), ...batch.recipes.filter((r) => unlockedBy(r) === m.id)])] : all;
      const later = m.reward.kind === 'recipe' && all.some((r) => !known(r)) ? `<p class="u-reason">${esc(t.laterSeasons)}</p>` : '';
      return `<section class="u-group"><h3>${esc(m.name)}</h3><p class="u-reason">${esc(reason(m))}</p><div class="u-cards">${rewards(m.reward.kind, ids)}</div>${later}</section>`;
    });
    // Receitas destrancadas sem selo nesta tela (o selo veio antes): um grupo próprio.
    const special = batch.recipes.filter((r) => content.recipes[r]?.special);
    const loose = batch.recipes.filter((r) => !content.recipes[r]?.special && !ms.some((m) => unlockedBy(r) === m.id));
    const group = (title: string, why: string, cards: string) => `<section class="u-group"><h3>${esc(title)}</h3><p class="u-reason">${esc(why)}</p><div class="u-cards">${cards}</div></section>`;
    if (loose.length) groups.push(group(t.newRecipes, loose.every((r) => content.recipes[r]?.seasons || content.recipes[r]?.window) ? t.seasonReason : t.recipesReason, loose.map((r) => reward('recipe', r)).join('')));
    if (special.length) groups.push(group(t.special, t.specialReason, special.map((r) => card(iconHtml(content.recipes[r]?.icon, 32), content.recipes[r]?.name ?? r, t.special)).join('')));
    const inSeal = new Set(ms.filter((m) => m.reward.kind === 'item' || m.reward.kind === 'gift').flatMap((m) => m.reward.ids));
    const items = batch.items.filter((i) => !inSeal.has(i));
    if (items.length) groups.push(group(t.newItems, t.itemsReason, rewards('item', items)));
    const hasRecipe = ms.some((m) => m.reward.kind === 'recipe') || loose.length > 0;
    // Já com o livro: a receita nova abre direto na página dela.
    const bookRecipe = this.session.recipeBookOpen() ? batch.recipes.find((r) => !content.recipes[r]?.special && known(r)) : undefined;
    const el = document.createElement('div');
    el.className = 'item-reveal unlocks';
    el.innerHTML = `<div class="rays"></div><div class="u-panel"><h2>${esc(ms.length > 1 ? t.titleMany : ms.length ? t.title : loose.length ? t.titleRecipes : t.titleNew)}</h2><div class="u-groups">${groups.join('')}</div>${hasRecipe ? `<p class="u-tip">${esc(keyless(t.recipeTip))}</p>` : ''}<div class="u-buttons"><button class="u-ok" data-pad-first>${esc(t.ok)}</button>${bookRecipe ? `<button class="u-ok u-book">${esc(t.seeBook)}</button>` : ''}</div></div>`;
    this.root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('open'));
    return new Promise((resolve) => {
      const done = () => {
        if (!this.reveal) return;
        this.reveal = null;
        window.removeEventListener('keydown', onKey);
        el.remove();
        this.refresh();
        resolve();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          done();
        }
        // Lista maior que a tela: as setas rolam (no controle, quem rola é o src/game/padNav.ts).
        if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
          e.preventDefault();
          const list = el.querySelector<HTMLElement>('.u-groups')!;
          list.scrollBy({ top: (e.code === 'ArrowDown' ? 1 : -1) * Math.round(list.clientHeight * 0.4) });
        }
      };
      window.setTimeout(() => window.addEventListener('keydown', onKey), 250);
      (el.querySelector('.u-ok') as HTMLElement).addEventListener('click', done);
      el.querySelector('.u-book')?.addEventListener('click', () => {
        done();
        this.openRecipeBook(bookRecipe);
      });
      this.reveal = { el, done };
    });
  }

  /**
   * O balão de pensamento e o painel do dinheiro ficam quase transparentes quando algum
   * destes pontos (em coordenadas da janela: mouse, personagem) está embaixo deles.
   */
  updateHudFade(points: readonly { x: number; y: number }[], feet: { x: number; y: number }, spots: readonly { x: number; y: number }[] = []): void {
    // O HUD de cima é um painel só (hora, moedas, nota, energia): fica transparente inteiro.
    for (const el of [this.goals, this.root.querySelector<HTMLElement>('.hud-stack')!]) {
      if (el.hidden) continue;
      const r = el.getBoundingClientRect();
      // O balão é clicável: só a personagem embaixo dele (não o mouse) deixa ele transparente; a sujeira perto dela, os dois.
      const near = [...(el === this.goals ? points.slice(0, 2) : points), ...spots];
      const under = near.some((p) => p.x >= r.left - 4 && p.x <= r.right + 4 && p.y >= r.top - 4 && p.y <= r.bottom + 12);
      // Recolhido por ela estar embaixo: transparente até ela sair de onde ele estava aberto.
      // O painel aberto (no centro) não fica transparente.
      el.classList.toggle('see-through', under && !(el === this.goals && el.classList.contains('open')));
    }
    const root = this.root.getBoundingClientRect();
    this.feetY = ((feet.y - root.top) / root.height) * 360;
    this.hotbar.followPlayer(this.feetY);
  }

  /** Linha da chegada de gato no balão (ou vazio). */
  private arrivalLine(): string {
    const a = this.session.arrivals.active();
    const g = uiText.arrivals.goal;
    const step = this.session.arrivals.currentStep();
    if (!a || !step) return '';
    const meet = a.def.model === 'vizinho_traz' ? g.meet_neighbor : a.def.model === 'pegadas' ? g.trail : a.def.model === 'gato_leva' ? g.meet_leader : a.def.place.kind === 'square' ? g.meet_square : g.meet;
    const mg = { preso: g.rescue, ninhada: g.litter, dentro_do_cafe: g.inside, em_perigo: g.danger } as Record<string, string>;
    const meetText = a.def.model === 'entrega' ? g.box : meet;
    const clueText = a.def.model === 'entrega' ? g.ask : g.clue;
    if ('feed' in step) {
      const done = this.session.state.arrivals.active?.fed ?? 0;
      const f = g.feed.replace('{from}', step.feed.hours[0]).replace('{to}', step.feed.hours[1]);
      return this.row(f, { icon: 'petisco_biscoito', right: this.pips(done, step.feed.times) });
    }
    const text = 'ask' in step ? g.ask : 'meet' in step ? meetText : 'lead' in step ? g.lead : 'minigame' in step ? (mg[a.def.model] ?? g.minigame) : 'poster' in step ? g.poster : 'choice' in step ? g.choice : 'clue' in step ? clueText : '';
    // A meta da chegada como as outras: a ação (no imperativo, dizendo que é um gato), sem o "Um gato:" na frente.
    return text ? this.row(this.fillNames(text), { icon: 'petisco_biscoito' }) : '';
  }

  /** Linha do festival no balão (ou vazio, sem evento em andamento). Os textos vêm do festival (festivals.json: texts). */
  /** Amigo secreto: para quem é o presente (e se já está na mochila); no Natal, a hora da ceia. */
  private santaLine(): string {
    const s = this.session.secretSanta();
    if (!s || s.record.stage !== 'drawn') return '';
    const t = uiText.secretSanta;
    const ss = content.festive.secretSanta;
    const goal = t.goal.replace('{name}', s.friend.name);
    const parts = [goal];
    // Na ceia, a hora de entregar: o que fazer agora.
    if (this.session.santaGivingNow()) parts.splice(0, 1, t.give.replace('{name}', s.friend.name));
    else if (s.christmas) parts.push(t.party.replace('{time}', ss.partyAt));
    const text = `<b>${esc(t.title)}:</b> ${esc(parts.join('; '))}`;
    const right = s.hasGift ? `<span class="count">${esc(s.lovedGift ? t.readyLoved : t.ready)}</span>` : '';
    // A dica do gosto fica no título (passar o mouse).
    return `<li class="job" title="${esc(s.friend.hint)}"><span>${text} ${right}</span></li>`;
  }

  /** Festa de Halloween: para quem é o presente (e se já está na mochila); no dia, a hora da festa. */
  private halloweenLine(): string {
    const h = this.session.halloween();
    if (!h || h.record.stage !== 'invited') return '';
    const t = uiText.halloween;
    const parts = [t.goal.replace('{name}', h.friend.name)];
    if (this.session.halloweenGivingNow()) parts.splice(0, 1, t.give.replace('{name}', h.friend.name));
    else if (h.partyDay) parts.push(t.party.replace('{time}', content.festive.halloween.partyAt));
    const text = `<b>${esc(t.title)}:</b> ${esc(parts.join('; '))}`;
    const right = h.hasGift ? `<span class="count">${esc(h.lovedGift ? t.readyLoved : t.ready)}</span>` : '';
    return `<li class="job" title="${esc(h.friend.hint)}"><span>${text} ${right}</span></li>`;
  }

  private festivalLine(): string {
    const f = this.session.festivalStatus();
    if (!f) return '';
    const t = f.def.texts;
    const count = f.total > 1 && f.left > 0 ? ` <span class="count">${f.total - f.left}/${f.total}</span>` : '';
    let text = '';
    if (f.stage === 'prep') {
      text = t.prep ?? '';
      if (f.day !== null) text += uiText.festival.prepUntil.replace('{date}', this.festivalDate(f.day));
    }
    else if (f.stage === 'waiting') {
      const n = (f.day ?? 0) - this.session.state.day;
      const when = n === 1 ? uiText.calendarApp.tomorrow : uiText.calendarApp.inDays.replace('{n}', String(n));
      text = uiText.festival.waiting.replace('{name}', f.def.name).replace('{date}', this.festivalDate(f.day ?? 0)).replace('{when}', when);
    } else if (f.next === 'close') text = t.close ?? '';
    else if (f.next === 'decor') text = t.decor ?? '';
    else if (f.game) text = t.activities[f.game] ?? '';
    return text ? `<li class="job"><span><b>${esc(f.def.name)}:</b> ${esc(text)}${count}</span></li>` : '';
  }

  /** "Inverno 15 (sex)". */
  private festivalDate(day: number): string {
    const s = content.seasons;
    return uiText.festival.date
      .replace('{season}', s.names[seasonOf(s, day)] ?? '')
      .replace('{day}', String(dayInSeason(s, day)))
      .replace('{weekday}', uiText.weekdays[this.session.service.weekday(day)] ?? '');
  }

  /** Fim do festival: o resumo (cada atividade com o resultado, moedas, reputação e adoções). Enter ou o botão fecha. */
  private festivalSummary(e: { festivalId: string; results: { game: string; outcome: 'fail' | 'ok' | 'great'; skipped: boolean; setup?: { visitors: number }; contest?: { rank: number }; photo?: { score: number } }[]; coins: number; reputation: number; adopted: number }): Promise<void> {
    const t = uiText.festival.summary;
    const name = content.festivals.find((f) => f.id === e.festivalId)?.name ?? '';
    const rows = e.results.map((r) => {
      const game = content.minigames.games[r.game]?.name ?? r.game;
      const visitors = r.setup ? t.visitors.replace('{n}', String(r.setup.visitors)) : r.contest ? t.rank.replace('{n}', String(r.contest.rank)) : r.photo ? t.photo.replace('{n}', String(r.photo.score)) : '';
      return `<li>${esc(t.activity.replace('{game}', game).replace('{outcome}', r.skipped ? t.outcomes.skipped : t.outcomes[r.outcome]) + visitors)}</li>`;
    });
    if (e.adopted > 0) rows.push(`<li>${esc(plural(t.adopted.replace('{n}', String(e.adopted))))}</li>`);
    if (e.coins > 0) rows.push(`<li class="gain">${esc(t.coins.replace('{n}', String(e.coins)))}</li>`);
    if (e.reputation > 0) rows.push(`<li class="gain">${esc(t.reputation.replace('{n}', String(e.reputation)))}</li>`);
    const el = document.createElement('div');
    el.className = 'confirm-layer';
    el.innerHTML = `<div class="panel confirm festival-summary"><p class="title">${esc(t.title.replace('{name}', name))}</p><ul>${rows.join('')}</ul><div class="buttons"><button class="menu-btn yes">${esc(t.close)}</button></div></div>`;
    this.root.appendChild(el);
    this.reveal = { el, done: () => undefined };
    this.refresh();
    return new Promise((resolve) => {
      const finish = () => {
        window.removeEventListener('keydown', onKey);
        el.remove();
        this.reveal = null;
        this.refresh();
        resolve();
      };
      const onKey = (k: KeyboardEvent) => {
        if (k.code === 'Enter' || k.code === 'Escape') finish();
      };
      window.setTimeout(() => window.addEventListener('keydown', onKey), 150);
      (el.querySelector('.yes') as HTMLElement).addEventListener('click', finish);
    });
  }

  /**
   * A coluna da direita, embaixo do dinheiro: reputação, energia e clima. Os que ainda não importam (data/world.json:
   * hud) ficam escondidos e os outros sobem, sem buraco.
   */
  private layoutHudStack(): void {
    const when = content.world.hud ?? {};
    // Pela altura de verdade das caixas (no celular, a letra é maior e as caixas crescem): nunca uma em cima da outra.
    let top = Math.max(HUD_STACK_TOP, this.money.offsetTop + this.money.offsetHeight);
    // O clima fica na barra de cima, na frente da estação (aparece quando o café começa a atender: hud.weather).
    const weatherIcon = this.root.querySelector<HTMLElement>('.hud-weather-icon');
    if (weatherIcon) weatherIcon.hidden = !!when.weather && !this.session.holds(when.weather);
    for (const [cls, cond] of [['.hud-rep', when.reputation], ['.hud-energy', undefined]] as const) {
      const el = this.root.querySelector<HTMLElement>(cls);
      if (!el) continue;
      el.hidden = !!cond && !this.session.holds(cond);
      if (el.hidden) continue;
      el.style.top = `${top}px`;
      top += Math.max(HUD_STACK_STEP, el.offsetHeight);
    }
  }

  /** Energia no HUD: barrinha e número (embaixo da reputação); cansada, a barra fica laranja. */
  private renderEnergy(): void {
    const el = this.root.querySelector<HTMLElement>('.hud-energy');
    if (!el) return;
    const max = content.dayNight.energy.max;
    const value = this.session.energy();
    (el.querySelector('.fill') as HTMLElement).style.width = `${Math.round((value / max) * 100)}%`;
    (el.querySelector('.value') as HTMLElement).textContent = String(Math.round(value));
    el.classList.toggle('low', this.session.energyLevel() !== 'ok');
    el.title = uiText.energy.title.replace('{value}', String(Math.round(value))).replace('{max}', String(max));
  }

  /**
   * Nota do café no HUD (embaixo do dinheiro): 5 estrelas preenchidas até a média das últimas avaliações e o número
   * (0,0 sem nenhuma). A reputação felina (0 a max) continua por trás: aparece no texto de ajuda.
   */
  private renderReputation(): void {
    const el = this.root.querySelector<HTMLElement>('.hud-rep');
    if (!el) return;
    const { average, count } = this.session.rating();
    const avg = average ?? 0;
    (el.querySelector('.fill') as HTMLElement).style.width = `${(avg / 5) * 100}%`;
    (el.querySelector('.value') as HTMLElement).textContent = avg.toFixed(1).replace('.', ',');
    const rating = count ? uiText.reputation.rating.replace('{value}', avg.toFixed(1).replace('.', ',')).replace('{n}', String(count)) : uiText.reputation.noRating;
    // A reputação (0 a 100) e o título dela ao passar o mouse; as estrelas são a nota do café.
    const value = Math.round(this.session.reputation());
    const level = [...content.reputation.thresholds].reverse().find((t) => value >= t.at);
    const rep = (level ? uiText.reputation.titleLevel.replace('{level}', level.name) : uiText.reputation.title).replace('{value}', String(value)).replace('{max}', String(content.reputation.max));
    el.title = `${rating}
${rep}`;
  }

  /** Hora no HUD (só mexe no texto quando muda). */
  setClock(text: string): void {
    const el = this.money.querySelector('.clock') as HTMLElement;
    if (el.textContent !== text) el.textContent = text;
  }

  /** Fim do dia: "Você foi para casa." e o dia seguinte. Resolve sozinho ou com clique/tecla. */
  showDayTransition(day: number, summary?: { reason: DayEndReason; earned: number; jobs: number; served: number }): Promise<void> {
    const el = document.createElement('div');
    el.className = 'day-transition';
    const t = uiText.dayTransition;
    const hearts = this.session
      .shelteredCats()
      .map((id) => `<li>${esc(this.session.catName(id))} <span class="hearts">${'♥'.repeat(this.session.catHearts(id)) || '♡'}</span></li>`)
      .join('');
    // Pedidos do café: só depois que ele começa a atender. Os trabalhos do mural têm a linha deles.
    const cafeLine = summary && (summary.served > 0 || this.session.service.enabled()) ? `<li>${t.served}: <b>${summary.served}</b></li>` : '';
    const report = summary && summary.reason !== 'story'
      ? `<ul class="summary"><li>${t.earned}: <b>${summary.earned}</b></li>${cafeLine}${summary.jobs > 0 ? `<li>${t.jobs}: <b>${summary.jobs}</b></li>` : ''}${hearts}</ul>`
      : '';
    // Primeiro dia de uma estação: o cartão dela (o nome, uma frase, o que chega) e a estação caindo pela tela.
    const card = this.session.seasonCard();
    const seasonHtml = card
      ? `<div class="season-card s-${esc(card.season)}"><p class="s-name">${esc(card.name)}</p><p class="s-line">${esc((t.season.lines as Record<string, string>)[card.season] ?? '')}</p><ul class="s-news">${(
          [['recipes', card.recipes], ['items', card.items], ['events', card.events]] as const
        )
          .filter(([, list]) => list.length > 0)
          .map(([k, list]) => `<li>${esc(t.season[k].replace('{items}', listNames(list)))}</li>`)
          .join('')}</ul></div>`
      : '';
    el.innerHTML = `<p class="home">${esc(this.fillNames(t[summary?.reason ?? 'home']))}</p>${report}${seasonHtml}<p class="next">${uiText.day} ${day}</p>`;
    if (card) el.appendChild(seasonFall(card.season));
    this.root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('open'));
    this.reveal = { el, done: () => undefined };
    this.inDayTransition = true;
    return new Promise((resolve) => {
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        window.removeEventListener('keydown', done);
        el.classList.remove('open');
        window.setTimeout(() => {
          el.remove();
          this.reveal = null;
          this.inDayTransition = false;
          // Os avisos que chegaram durante a tela: agora, um pouco depois do outro.
          this.heldToasts.splice(0).forEach((t, i) => window.setTimeout(() => this.toast(t.text, t.ms), 300 + i * 400));
          // As falas e cenas que chegaram durante a tela (a Fernanda soltando o gato do cercadinho...): agora, as falas primeiro.
          if (this.dialogueQueue.length > 0) this.openDialogueIfFree();
          else for (const id of this.pendingCutscenes.splice(0)) this.cutscene.request(id);
          this.refresh();
          resolve();
        }, 400);
      };
      window.setTimeout(() => window.addEventListener('keydown', done), 400);
      el.addEventListener('click', done);
      // Com o cartão da estação, mais tempo para ler.
      window.setTimeout(done, card ? 9000 : summary && summary.reason !== 'story' ? 4500 : 2600);
    });
  }

  /** Caixa do mercado: paga o carrinho. */
  openShop(shopId: string): void {
    this.closeCatalog();
    this.shop.openCheckout(shopId);
  }

  /** Prateleira: põe itens no carrinho. */
  openShelf(shopId: string, tags: string[]): void {
    this.closeCatalog();
    this.shop.openShelf(shopId, tags);
  }

  closeShop(): void {
    this.shop.close();
    this.news.close();
    this.menuBoard.close();
    this.recipeBook.close();
    this.backpack.close();
    this.consult.close();
  }

  /** Quadro do cardápio (M) e mochila (I): abre um, fecha os outros. */
  openMenuBoard(): void {
    this.closeCatalog();
    this.closeShop();
    this.menuBoard.show();
  }

  /** O livro de receitas (numa receita, ou no índice). `writing`: ela está anotando (a visita em que ganha o livro). */
  openRecipeBook(recipeId?: string, writing = false): void {
    this.closeCatalog();
    this.closeShop();
    this.recipeBook.show(recipeId, writing);
  }

  /** A tela de novidades ainda vai aparecer (as cenas que vêm depois dela esperam). */
  hasUnlocksPending(): boolean {
    return this.unlockTimer !== null;
  }

  openBackpack(): void {
    this.closeCatalog();
    this.closeShop();
    this.backpack.show();
  }

  /** O armário da cozinha: a mochila aberta na despensa, com o botão de guardar as compras. */
  openPantry(): void {
    this.closeCatalog();
    this.closeShop();
    this.backpack.show('pantry');
  }

  /** A caixa pet (móvel `uid`): a mochila aberta com o baú dela embaixo. */
  openPetBox(uid: string): void {
    this.closeCatalog();
    this.closeShop();
    this.backpack.show({ box: uid });
  }

  isPanelOpen(): boolean {
    return this.shop.isOpen() || this.news.isOpen() || this.menuBoard.isOpen() || this.recipeBook.isOpen() || this.backpack.isOpen() || this.consult.isOpen();
  }

  /** A entregadora ainda está trazendo estas caixas (o balão só conta as que já estão na porta). */
  setParcelsOnTheWay(n: number): void {
    if (n === this.parcelsOnTheWay) return;
    this.parcelsOnTheWay = n;
    this.refresh();
  }

  /** Celular ("Vila Hoje") ou mural do mercado. */
  /** Clínica: a ficha da consulta do gato que está no colo. */
  openConsult(): void {
    this.closeCatalog();
    this.closeShop();
    this.consult.open();
  }

  openNews(mode: 'phone' | 'board'): void {
    this.closeCatalog();
    this.shop.close();
    this.news.open(mode);
  }

  isNewsOpen(): boolean {
    return this.news.isOpen();
  }

  /** Resolve quando não há fala, cena nem caixa de nome na tela (as perguntas das chegadas esperam). */
  private afterDialogue(): Promise<void> {
    return new Promise((resolve) => {
      const check = () => (this.isDialogueOpen() || this.dialogueQueue.length > 0 ? window.setTimeout(check, 120) : resolve());
      check();
    });
  }

  /** Perguntas na tela: uma de cada vez (a próxima espera a anterior ser respondida e as falas acabarem). */
  private modalQueue: Promise<unknown> = Promise.resolve();

  private oneAtATime<T>(open: () => Promise<T>): Promise<T> {
    const run = this.modalQueue.then(() => this.afterNaming()).then(() => this.afterDialogue()).then(open);
    this.modalQueue = run.catch(() => undefined);
    return run;
  }

  /** Espera a caixa de nome do gato fechar (a pergunta não abre por cima dela). */
  private afterNaming(): Promise<void> {
    return new Promise((resolve) => {
      const check = () => (this.naming.isOpen() ? window.setTimeout(check, 120) : resolve());
      check();
    });
  }

  /** Escolha entre várias opções (ex.: as dicas dos vizinhos). Clique ou 1 a 9. Devolve o índice. */
  choose(question: string, options: string[]): Promise<number> {
    return this.oneAtATime(() => this.chooseNow(question, options));
  }

  private chooseNow(question: string, options: string[]): Promise<number> {
    const el = document.createElement('div');
    el.className = 'confirm-layer';
    el.innerHTML = `<div class="panel confirm choose"><p>${esc(question)}</p><div class="options">${options
      .map((o, i) => `<button class="menu-btn" data-i="${i}"><b>${i + 1}</b> ${esc(o)}</button>`)
      .join('')}</div></div>`;
    this.root.appendChild(el);
    this.reveal = { el, done: () => undefined };
    this.refresh();
    return new Promise((resolve) => {
      const finish = (i: number) => {
        window.removeEventListener('keydown', onKey);
        el.remove();
        this.reveal = null;
        this.refresh();
        resolve(i);
      };
      const onKey = (e: KeyboardEvent) => {
        const n = Number(e.key) - 1;
        if (Number.isInteger(n) && n >= 0 && n < options.length) finish(n);
      };
      window.setTimeout(() => window.addEventListener('keydown', onKey), 150);
      el.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => b.addEventListener('click', () => finish(Number(b.dataset.i))));
    });
  }

  /**
   * A vitrine como a barra: os espaços (com o ícone do que está guardado e quantas porções sobram) lado a lado; tocar
   * (ou 1 a N) tira uma porção dali. Esc, o fundo ou o botão de fechar: nada. Devolve o espaço ou -1.
   */
  chooseDisplay(title: string, slots: number, stock: readonly { icon?: string; name: string; portions: number; premium?: boolean }[]): Promise<number> {
    return this.oneAtATime(() => this.chooseDisplayNow(title, slots, stock));
  }

  private chooseDisplayNow(title: string, slots: number, stock: readonly { icon?: string; name: string; portions: number; premium?: boolean }[]): Promise<number> {
    const el = document.createElement('div');
    el.className = 'confirm-layer';
    const cells = Array.from({ length: slots }, (_, i) => {
      const s = stock[i];
      return s
        ? `<button class="slot" data-i="${i}" title="${esc(s.name)}"><span class="key">${i + 1}</span>${iconHtml(s.icon, 32)}${s.premium ? `<span class="prem">${esc(uiText.service.premium)}</span>` : ''}<span class="count">${s.portions}</span></button>`
        : `<span class="slot empty"></span>`;
    }).join('');
    el.innerHTML = `<div class="panel confirm display-pick"><p>${esc(title)}</p><div class="slots">${cells}</div><button class="menu-btn small tertiary close">${esc(uiText.service.extraCancel)}</button></div>`;
    this.root.appendChild(el);
    this.reveal = { el, done: () => undefined };
    this.refresh();
    return new Promise((resolve) => {
      const finish = (i: number) => {
        window.removeEventListener('keydown', onKey);
        el.remove();
        this.reveal = null;
        this.refresh();
        resolve(i);
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') return finish(-1);
        const n = Number(e.key) - 1;
        if (Number.isInteger(n) && n >= 0 && n < stock.length) finish(n);
      };
      window.setTimeout(() => window.addEventListener('keydown', onKey), 150);
      el.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => b.addEventListener('click', () => finish(Number(b.dataset.i))));
      el.querySelector('.close')?.addEventListener('click', () => finish(-1));
      el.addEventListener('click', (e) => e.target === el && finish(-1));
    });
  }

  /** Pergunta sim/não (ex.: encerrar o dia). Enter = sim, Esc = não. */
  confirm(question: string, yes: string, no: string): Promise<boolean> {
    return this.oneAtATime(() => this.confirmNow(question, yes, no));
  }

  private confirmNow(question: string, yes: string, no: string): Promise<boolean> {
    const el = document.createElement('div');
    el.className = 'confirm-layer';
    el.innerHTML = `<div class="panel confirm"><p>${esc(question)}</p><div class="buttons"><button class="menu-btn no">${esc(no)}</button><button class="menu-btn yes">${esc(yes)}</button></div></div>`;
    this.root.appendChild(el);
    this.reveal = { el, done: () => undefined };
    this.refresh();
    return new Promise((resolve) => {
      const finish = (answer: boolean) => {
        window.removeEventListener('keydown', onKey);
        el.remove();
        this.reveal = null;
        this.refresh();
        resolve(answer);
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.code === 'Enter') finish(true);
        else if (e.code === 'Escape') finish(false);
      };
      window.setTimeout(() => window.addEventListener('keydown', onKey), 150);
      (el.querySelector('.yes') as HTMLElement).addEventListener('click', () => finish(true));
      (el.querySelector('.no') as HTMLElement).addEventListener('click', () => finish(false));
    });
  }

  isShopOpen(): boolean {
    return this.shop.isOpen();
  }

  /** Para testes e debug: confirma a caixa de nome com o nome sugerido. */
  confirmNaming(): void {
    this.naming.confirm();
  }

  /** Modo debug: fecha todas as falas de uma vez. */
  skipDialogue(): void {
    this.cutscene.skipAll();
    this.dialogueQueue = [];
    if (this.typing) window.clearInterval(this.typing.timer);
    this.typing = null;
    if (this.isDialogueOpen()) this.closeDialogue();
  }

  private refresh(bumpMoney = false): void {
    if (this.isDialogueOpen()) {
      this.hudPending = true;
      return;
    }
    const { state } = this.session;
    // Só o número: a moedinha do lado já diz o que é.
    (this.money.querySelector('.amount') as HTMLElement).textContent = String(state.money);
    this.money.title = `${state.money} ${content.economy.currency}`;
    this.renderReputation();
    this.renderEnergy();
    this.layoutHudStack();
    const sd = this.session.seasonDay();
    // Clima do dia (o ícone muda junto com o que cai lá fora).
    const weather = this.session.weather();
    const weatherEl = this.root.querySelector<HTMLElement>('.hud-weather-icon');
    if (weatherEl && weatherEl.dataset.weather !== weather) {
      weatherEl.dataset.weather = weather;
      weatherEl.innerHTML = weatherIconSvg(weather);
      weatherEl.title = (uiText.weather as Record<string, string>)[weather] ?? '';
    }
    (this.money.querySelector('.day') as HTMLElement).textContent = uiText.seasonDay.replace('{season}', sd.name).replace('{day}', String(sd.day)).replace('{weekday}', uiText.weekdays[this.session.service.weekday()] ?? '');
    if (bumpMoney) {
      this.money.classList.remove('bump');
      void this.money.offsetWidth; // reinicia a animação
      this.money.classList.add('bump');
    }

    // Mais de uma meta da história ao mesmo tempo (a ceia de Natal durante a espera da inauguração): todas, a que tem
    // passo obrigatório em cima e as só de extras (opcionais) embaixo.
    const onlyExtras = (g: GoalView) => g.steps.every((x) => x.optional);
    const storyGoals = [...this.session.goals()].sort((a, b) => Number(onlyExtras(a)) - Number(onlyExtras(b)));
    const goal = storyGoals[0];
    const fill = (text: string) => this.fillNames(text);
    if (goal?.beatId !== this.shownGoal) {
      this.shownGoal = goal?.beatId;
      this.goals.classList.remove("new");
      void this.goals.offsetWidth; // reinicia a animação
      this.goals.classList.add("new");
    }
    const { today, alert } = this.extrasHtml();
    // Sem meta da história: a meta longa (o próximo selo mais perto), para o jogo sempre ter um rumo.
    // Duas partes, "Hoje" e "Metas". Nas metas: as da história e, em linhas do mesmo nível, a próxima meta do café (sem
    // meta da história) e a de clientes ("Atenda X clientes"), cada uma com o contador à direita.
    const rows = (goal ? '' : this.sealRow()) + this.clientsGoalRow();
    const metas = rows ? `<ul class="chores">${rows}</ul>` : '';
    const story = storyGoals.map((g) => this.storyHtml(g, fill)).join('') + (goal && this.session.noMoreJobsForGoal() ? `<p class="g-alert">${esc(uiText.goals.jobsTomorrow)}</p>` : '');
    const part = (title: string, html: string) => (html ? `<h4>${esc(title)}</h4>${html}` : '');
    const body = part(uiText.goals.today, today) + part(uiText.goals.metas, story + metas) + alert;
    this.goals.classList.toggle('empty', !body);
    this.goals.innerHTML = body ? `${GOALS_ICON}<h2>${uiText.goalsTitle}<span class="toggle"></span></h2>${body}` : '';
    this.goals.title = this.goals.classList.contains('open') ? byInput(uiText.goalsHide, uiText.touchText.goalsHide, uiText.padText.goalsHide) : byInput(uiText.goalsShow, uiText.touchText.goalsShow, uiText.padText.goalsShow);

    this.updateUnread();
    // Esperar fecha o balão: aberto, ele ficava por cima da cena que vinha depois (a visita, o presente).
    this.goals.querySelectorAll<HTMLButtonElement>('.wait').forEach((b) => b.addEventListener('click', () => {
      this.goals.classList.remove('open');
      this.handlers.onWait(Number(b.dataset.until));
    }));
    if (this.news?.isOpen()) this.news.render();
    this.renderHint();
  }

  /** A meta de clientes da próxima receita (a da estação ou a geral, a que falta menos): "Atenda X clientes". */
  private clientsGoalRow(): string {
    // Antes do primeiro cliente (a meta da história ensina), a linha ainda não faz sentido (decisão 293).
    if (!this.session.state.flags['cafe.open']) return '';
    // Sem nada no quadro, nenhum cliente pede: primeiro o cardápio.
    if (this.session.state.menu.length === 0) return this.row(uiText.goals.menuFirst, { icon: 'menu_cafe_com_leite' });
    const goal = this.session.recipeGoals().sort((a, b) => a.at - a.value - (b.at - b.value))[0];
    if (!goal || goal.at <= goal.value) return '';
    return this.row(uiText.goals.recipeGoal.replace('{n}', String(goal.at - goal.value)), { icon: 'menu_cafe_com_leite', right: this.pips(goal.value, goal.at) });
  }

  /** A próxima conquista (sem as de receita): a ação dela numa linha, com o contador à direita (sem o nome nem a recompensa). */
  private sealRow(): string {
    const n = this.session.nextAchievement(true);
    if (!n) return '';
    return this.row(n.goal.replace('{n}', String(n.at - n.value)).replace('{at}', String(n.at)), { right: this.pips(n.value, n.at) });
  }

  /**
   * A meta da história: o título com "✓ 2 de 3" (os passos feitos ficam resumidos), o passo da vez em destaque (ícone,
   * texto curto, a linha de detalhe, as bolinhas e "hoje já foi") e os outros passos abertos, menores. No debug, tudo.
   */
  private storyHtml(goal: GoalView, fill: (t: string) => string): string {
    const g = uiText.goals;
    const mandatory = goal.steps.filter((s) => !s.optional);
    const done = mandatory.filter((s) => s.done).length;
    const open = goal.steps.filter((s) => !s.done);
    // Meta longa: a data e quantos passos, sem contar o próprio dia (o passo em destaque). Só de extras: conta os extras.
    const long = goal.long !== undefined;
    const counted = mandatory.length ? mandatory.slice(1) : goal.steps;
    const count = g.longSum.replace('{n}', String(counted.filter((s) => s.done).length)).replace('{total}', String(counted.length));
    const sum = long ? `<span class="g-sum">${esc([goal.long, count].filter(Boolean).join(' · '))}</span>` : done > 0 ? `<span class="g-sum">${esc(g.stepsDone.replace('{n}', String(done)).replace('{total}', String(mandatory.length)))}</span>` : '';
    // Passos sem ordem: nenhum em destaque, todos na lista.
    // Os passos extras (opcionais) vão num bloco próprio, embaixo; o passo da vez é o primeiro obrigatório aberto.
    const required = open.filter((s) => !s.optional);
    // Feito num dia que já acabou: sai da lista (riscado, só no dia em que foi feito).
    const extras = goal.steps.filter((s) => s.optional && !s.doneBefore);
    // Meta só de extras (a ceia de Natal): nenhum passo em destaque, todos no bloco.
    const now = goal.together ? undefined : (required[0] ?? (goal.steps.some((s) => s.optional) ? undefined : open[0]));
    const rest = goal.together ? open.filter((s) => !s.optional) : required.filter((s) => s !== now);
    const nowHtml = now
      ? `<div class="g-now">${now.icon ? iconHtml(now.icon, 12) : ''}<span class="t">${this.words(fill(now.text))}</span>${now.progress ? this.pips(now.progress[0], now.progress[1]) : ''}</div>` +
        (now.detail ? `<p class="g-detail">${this.words(fill(now.detail))}</p>` : '') +
        (now.doneToday || now.waitUntil !== undefined
          ? `<div class="g-progress">${now.doneToday ? `<span class="g-tag">${esc(g.doneToday1)}</span>` : ''}${now.waitUntil !== undefined ? this.waitButton(now.waitUntil) : ''}</div>`
          : '')
      : '';
    const others = rest.map((s) => this.row(fill(s.text), { icon: s.icon, right: s.progress ? this.pips(s.progress[0], s.progress[1]) : '' })).join('');
    const op = uiText.opening;
    const extraRows = extras
      .map((s) => {
        const tag = s.done ? '' : s.daily ? `<span class="g-tag${s.doneToday ? '' : ' daily'}">${esc(s.doneToday ? op.dailyDone : op.daily)}</span>` : '';
        return this.row(fill(s.text), { icon: s.icon, cls: s.done ? 'done optional' : 'optional', right: tag + (s.progress ? this.pips(s.progress[0], s.progress[1]) : ''), html: false });
      })
      .join('');
    const extrasHtml = extraRows ? `<p class="g-extras">${esc(goal.extrasTitle ?? op.optionalTitle)}</p><ul class="g-extra-list">${extraRows}</ul>` : '';
    // Os passos obrigatórios feitos hoje, riscados (amanhã saem da lista).
    const doneList = goal.steps.filter((s) => s.done && !s.optional && !s.doneBefore).map((s) => this.row(fill(s.text), { cls: 'done' })).join('');
    const open1 = this.unfolded.has(goal.beatId);
    const head = `<h3>${esc(fill(goal.title))}</h3>${sum}`;
    const headHtml = long ? `<button class="g-head g-fold" data-goal="${goal.beatId}" aria-expanded="${open1}">${head}</button>` : `<div class="g-head">${head}</div>`;
    return `<div class="g-card${long && !open1 ? ' folded' : ''}">${headHtml}${nowHtml}${others || doneList ? `<ul>${others}${doneList}</ul>` : ''}${extrasHtml}</div>`;
  }

  private renderHint(): void {
    const mode = this.isDialogueOpen() ? 'dialogue' : this.hintMode;
    // Andando, depois do prólogo: sem a faixa de teclas (as teclas ficam no Como jogar). Nos modos de posicionar e
    // mover, e nas falas, a dica continua (só aparece nessas horas).
    if (mode === 'walk' && this.session.state.flags['prologue.done']) {
      this.hint.textContent = '';
      return;
    }
    // A dica é um modelo com {ação} (data/ui_text.json), trocado pelo controle em uso (data/controls.json). No toque,
    // a frase dos botões; no teclado e no controle, as teclas (ou botões) desenhadas com uma palavra (keyHint.ts).
    const input = touch.mode;
    const keysText =
      mode === 'dialogue' ? uiText.hintDialogue : mode === 'placing' ? uiText.hintPlacing : mode === 'moving' ? uiText.hintMoving : mode === 'movingTree' ? uiText.hintMovingTree : mode === 'movePick' ? uiText.hintMovePick : mode === 'upgradePick' ? uiText.hintUpgradePick : uiText.hintWalk;
    const raw = input === 'touch' ? uiText.touchHints[mode as keyof typeof uiText.touchHints] ?? '' : input === 'pad' && mode === 'dialogue' ? uiText.padHints.dialogue : keysText;
    const text = fillControls(controls, raw, input, mode === 'walk' || mode === 'dialogue' ? ['world'] : ['placing', 'world']);
    if (input === 'touch') this.hint.textContent = text;
    else this.hint.innerHTML = keyHintHtml(text);
  }

  /** Uma conversa montada na hora, com várias pessoas ({player} no nome dela; npc: o retrato de quem fala). */
  say(lines: { speaker: string; text: string; npc?: string }[]): Promise<void> {
    this.dialogueQueue.push(...lines.map((l) => ({ speaker: this.fillNames(l.speaker), text: this.fillNames(l.text), ...(l.npc ? { npc: l.npc } : {}) })));
    this.openDialogueIfFree();
    return this.afterDialogue();
  }

  /** Uma fala avulsa da personagem, montada na hora (ex.: o convite da inauguração). */
  playerSay(text: string): Promise<void> {
    this.dialogueQueue.push({ speaker: this.fillNames('{player}'), text });
    this.openDialogueIfFree();
    return this.afterDialogue();
  }

  /** Uma fala avulsa de um NPC (com o retrato dele), montada na hora (ex.: o Tião dizendo quantos dias faltam). */
  npcSay(npcId: string, text: string): Promise<void> {
    this.dialogueQueue.push({ speaker: content.npcs[npcId]?.name ?? '', text, npc: npcId });
    this.openDialogueIfFree();
    return this.afterDialogue();
  }

  /**
   * A campanha da CED no beco (core/cedCampaign.ts): a mensagem da véspera, os avisos da captura, a conversa do fim,
   * a pergunta da vaga (quem fica no café), a soltura, as adoções e o "levar para o café" do beco.
   */
  private wireCedCampaign(bus: GameSession['bus']): void {
    const t = content.cedText.lines as Record<string, string> & { traits?: Record<string, string> };
    const camp = this.session.cedCampaign;
    const catText = (text: string, catId: string) => {
      const cat = camp.cat(catId);
      return cat ? sexText(text.replace('{cat}', cat.name), cat.sex) : text;
    };
    bus.on('ced.campaign_eve', () => bus.emit('cutscene.requested', { cutsceneId: 'cs.ced_eve' }));
    bus.on('ced.campaign_day', () => this.toast(t.campaignDay!, 4000));
    bus.on('ced.campaign_rescheduled', () => this.toast(t.rescheduled!, 4000));
    bus.on('ced.campaign_cancelled', () => this.toast(t.cancelled!, 4000));
    bus.on('ced.trap_set', () => this.toast(t.trapSet!, 2500));
    bus.on('ced.cat_scared', () => this.toast(t.scared!, 2500));
    bus.on('ced.cat_inside', () => this.toast(t.inside!, 2500));
    bus.on('ced.cat_caught', ({ caught, total }) => {
      void this.npcSay('npc.fernanda', t.caught!);
      this.toast(t.caughtCount!.replace('{n}', String(caught)).replace('{total}', String(total)), 2500);
    });
    bus.on('ced.capture_ended', ({ caught, total, inAlley }) => {
      if (!inAlley) {
        if (caught > 0) this.toast(t.awayEnd!, 5000);
        return;
      }
      this.queueDialogue(caught === 0 ? 'dlg.ced_caught_none' : caught === total ? 'dlg.ced_caught_all' : 'dlg.ced_caught_some');
      if (caught > 0) bus.emit('cutscene.requested', { cutsceneId: 'cs.ced_clinic' });
    });
    // Com vaga no café: quem fica (até max), um por vez; "Nenhum" encerra a pergunta.
    bus.on('ced.keep_ask', ({ max, cats }) => {
      void (async () => {
        await this.afterDialogue();
        const left = [...cats];
        let slots = max;
        let first = true;
        while (slots > 0 && left.length > 0) {
          const label = (id: string) => {
            const cat = camp.cat(id)!;
            const trait = t.traits?.[cat.def.personality];
            return trait ? `${cat.name} (${sexText(trait, cat.sex)})` : cat.name;
          };
          const i = await this.choose(first ? t.keepAsk!.replace('{n}', String(max)) : t.keepMore!, [...left.map(label), t.keepNone!]);
          const id = left[i];
          if (!id) {
            if (first) await this.npcSay('npc.fernanda', t.keptNone!);
            break;
          }
          if (camp.keep(id)) {
            await this.npcSay('npc.fernanda', catText(t.kept!, id));
            slots--;
          }
          left.splice(left.indexOf(id), 1);
          first = false;
        }
        camp.afterKeep();
      })();
    });
    bus.on('ced.cat_kept', ({ catId, fromAlley }) => {
      if (fromAlley) this.toast(catText(t.taken!, catId), 3000);
    });
    bus.on('ced.release_others', () => this.queueDialogue('dlg.ced_release_others'));
    bus.on('ced.cat_released', ({ catId, where }) => this.toast(catText(t.released!, catId).replace('{where}', where), 3500));
    bus.on('ced.campaign_done', ({ cats }) => {
      if (cats > 0) this.queueDialogue('dlg.ced_done');
    });
    bus.on('ced.cat_adopted', ({ catId }) => this.toast(catText(t.adopted!, catId), 4000));
    bus.on('ced.take_ask', ({ catId }) => {
      void this.confirm(catText(t.takeAsk!, catId), t.takeYes!, t.takeNo!).then((yes) => {
        if (yes) camp.keep(catId);
      });
    });
  }

  private queueDialogue(dialogueId: string): void {
    const lines = content.dialogue.dialogues[dialogueId]?.lines ?? [];
    this.dialogueQueue.push(...lines.map((l) => ({ speaker: this.fillNames(l.speaker), text: this.fillNames(l.text), npc: l.npc, sound: l.sound })));
    this.openDialogueIfFree();
  }

  /** Abre a caixa de fala se houver fala na fila e nada na frente (cena, caixa de nome). */
  /** {player}, {cat:cat.id} e {timer:id} nos textos (ui/text.ts). */
  private fillNames(text: string): string {
    return fillNames(this.session, text);
  }

  private openDialogueIfFree(): void {
    if (this.mealCat) return; // o gato ainda vai comer: a fala (e a cena depois dela) espera
    if (this.dialogueQueue.length === 0 || this.dialogueLayer.classList.contains('open')) return;
    if (this.cutscene?.isOpen() || this.naming?.isOpen()) return; // abre quando elas fecharem
    if (this.inDayTransition) return; // a tela do fim do dia não é interrompida: a fala abre quando ela fechar
    this.closeCatalog();
    // Ela (e quem conversa com ela) na parte de baixo da tela: a caixa abre em cima, para não tampar quem fala. Decide
    // ao abrir e fica até a conversa acabar (não pula de lugar no meio).
    this.dialogueBox.classList.toggle('top', this.feetY > DIALOGUE_TOP_BELOW);
    this.dialogueLayer.classList.add('open');
    this.advanceDialogue();
  }

  /** Mostra a próxima fala; se a atual ainda está sendo escrita, completa. */
  private advanceDialogue(): void {
    const textEl = this.dialogueBox.querySelector('.text') as HTMLElement;
    if (this.typing) {
      window.clearInterval(this.typing.timer);
      textEl.textContent = this.typing.full;
      this.typing = null;
      return;
    }
    const line = this.dialogueQueue.shift();
    if (!line) return this.closeDialogue();
    this.handlers.onSpeak?.(line.npc);
    if (line.sound) services().audio.sfx(line.sound);
    (this.dialogueBox.querySelector('.speaker') as HTMLElement).textContent = line.speaker;
    const portrait = this.dialogueBox.querySelector('.portrait') as HTMLImageElement;
    const npcPortrait = line.npc ? content.npcs[line.npc]?.portrait : undefined;
    this.dialogueBox.classList.toggle('with-portrait', !!npcPortrait);
    if (npcPortrait) portrait.src = npcPortrait;
    this.dialogueBox.classList.toggle('narrator', line.speaker === uiText.narrator);
    textEl.textContent = '';
    const typing = { full: line.text, shown: 0, timer: 0 };
    typing.timer = window.setInterval(() => {
      typing.shown++;
      textEl.textContent = typing.full.slice(0, typing.shown);
      if (typing.shown >= typing.full.length) {
        window.clearInterval(typing.timer);
        this.typing = null;
      }
    }, TYPE_SPEED_MS);
    this.typing = typing;
    this.renderHint();
  }

  /** Gato que as falas e cenas da fila esperam comer (efeito waitMeal da história), ou null. */
  private mealCat: string | null = null;

  waitingMeal(): string | null {
    return this.mealCat;
  }

  /** O gato comeu (ou não dá para esperar): as falas e cenas que esperavam seguem. */
  mealDone(): void {
    if (!this.mealCat) return;
    this.mealCat = null;
    if (this.dialogueQueue.length > 0) this.openDialogueIfFree();
    else this.flushCutscenes();
  }

  private flushCutscenes(): void {
    for (const id of this.pendingCutscenes.splice(0)) this.cutscene.request(id);
  }

  private closeDialogue(): void {
    this.dialogueLayer.classList.remove('open');
    // Cenas que esperavam esta fala acabar.
    this.flushCutscenes();
    if (this.hudPending) {
      this.hudPending = false;
      this.refresh(true);
    }
    this.renderHint();
  }
}

function esc(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}
