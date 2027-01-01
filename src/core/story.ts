// Motor da história: avalia condições e diz quais marcos e metas estão ativos.
// Puro: sem Phaser, DOM ou window. Quem aplica os efeitos é a GameSession.
import type { Beat, Condition, ItemDef, StoryData } from './content';
import type { DirtSpot } from './map';
import { deliveredCount, nowAbs, ownedCount, placedCount, type GameState } from './state';
import { parseClock } from './time';
import { stageAtLeast } from './business';
import { isRenovated } from './construction';
import { atLeast as roomAtLeast, roomAt, roomState, type RoomsData } from './rooms';
import { firstDayOf, type SeasonsData, seasonOf } from './calendar';
import { weekdayOf } from './schedule';

/** O que as condições precisam saber além do estado. */
export interface StoryContext {
  items: Record<string, ItemDef>;
  /** Sujeira do café (toda, limpa ou não). */
  dirt: DirtSpot[];
  /** Superfícies que a reforma precisa (data/business.json). */
  requiredSurfaces: readonly string[];
  /** Cômodos (estado inicial de quem o save ainda não mudou). */
  rooms: RoomsData;
  /** Calendário (condição fromSeason). */
  seasons: SeasonsData;
  /** O selo vale agora, mesmo que a conferida ainda não tenha anotado (condição milestone). */
  milestoneMet?: (id: string) => boolean;
  /** Quantos gatos podem ir à feira de adoção agora (condição fairCats). */
  fairCats?: () => number;
  /** Todos os gatos do café prontos para a feira (condição catsReady): adultos castrados, sem doença (decisão 291). */
  catsReady?: () => boolean;
  /** O evento de hoje já está montado: placa, decoração e a feira nos caixotes (condição festivalMounted). */
  festivalMounted?: () => boolean;
  /** O amigo vem para o amigo secreto deste ano (condição santaGuest). */
  santaGuest?: (npc: string) => boolean;
  /** Hoje é dia de festa (a inauguração não cai nele). */
  eventDay?: () => boolean;
  christmasDay?: () => boolean;
  afterHours?: () => boolean;
  /** Uma receita do quadro tem os ingredientes na despensa (condição menuStocked). */
  menuStocked?: () => boolean;
  /** O quitute da ceia: na mesa + tomados (made) e tomados (served); christmasTreat: hoje é a ceia e o id é o quitute do ano. */
  santaTreat?: () => { made: number; served: number };
  christmasTreat?: (id: string) => boolean;
  /** O amigo vem para a festa de Halloween deste ano (condição halloweenGuest). */
  halloweenGuest?: (npc: string) => boolean;
  /** O cômodo do café em que ela está agora (fora do café ou sem posição: undefined). */
  playerRoom?: () => string | undefined;
  /** Corações com a pessoa (condição hearts). */
  hearts?: (npc: string) => number;
}

/** Esta sujeira (das que saem com faxina) já foi limpa? "*" = toda a do salão (saves antigos; cômodos novos não contam). */
export function isCleaned(state: GameState, d: DirtSpot): boolean {
  return state.cleaned.includes(d.id) || (state.cleaned.includes('*') && !d.tags.includes('room') && !d.when);
}

export function evaluate(c: Condition, state: GameState, ctx: StoryContext): boolean {
  if ('all' in c) return c.all.every((x) => evaluate(x, state, ctx));
  if ('any' in c) return c.any.some((x) => evaluate(x, state, ctx));
  if ('not' in c) return !evaluate(c.not, state, ctx);
  if ('flag' in c) return state.flags[c.flag] === true;
  if ('beat' in c) return state.story.completed.includes(c.beat);
  if ('visited' in c) return state.visited.includes(c.visited);
  if ('catNamed' in c) return (state.cats[c.catNamed]?.name ?? '') !== '';
  if ('cleaned' in c) return ctx.dirt.filter((d) => !d.clearedBy && d.tags.includes(c.cleaned)).every((d) => isCleaned(state, d));
  if ('placedTag' in c) {
    const count = placedWithTag(c, state, ctx);
    return count >= (c.gte ?? 1);
  }
  if ('placed' in c) return placedCount(state, c.placed) >= (c.gte ?? 1);
  // Comprado = na bolsa, posicionado ou já encomendado pelo correio.
  // Item que não fica na mochila (a chave da padaria) conta pela marca de que chegou.
  // Tem: na mochila, posicionado, entregue na porta, já ganho ou guardado na caixa de enfeites de Natal.
  if ('owned' in c) return ownedCount(state, c.owned) + deliveredCount(state, c.owned) + (state.xmasBox?.[c.owned] ?? 0) + (state.flags[`received.${c.owned}`] ? 1 : 0) >= (c.gte ?? 1);
  if ('money' in c) return state.money >= c.money.gte;
  if ('day' in c) return state.day >= c.day.gte;
  if ('clock' in c) return state.time >= parseClock(c.clock.gte);
  if ('location' in c) return state.location === c.location;
  if ('menu' in c) return state.menu.length >= c.menu.gte;
  if ('menuStocked' in c) return !!ctx.menuStocked?.();
  if ('eventDay' in c) return !!ctx.eventDay?.();
  if ('christmasDay' in c) return !!ctx.christmasDay?.();
  if ('afterHours' in c) return !!ctx.afterHours?.();
  if ('santaTreat' in c) return (ctx.santaTreat?.().made ?? 0) >= c.santaTreat.gte;
  if ('santaTreatServed' in c) return (ctx.santaTreat?.().served ?? 0) >= c.santaTreatServed.gte;
  if ('christmasTreat' in c) return !!ctx.christmasTreat?.(c.christmasTreat);
  if ('openingPosters' in c) return (state.openingPrep?.posters.length ?? 0) >= c.openingPosters.gte;
  if ('openingInvites' in c) return (state.openingPrep?.invited.length ?? 0) >= c.openingInvites.gte;
  if ('served' in c) return state.service.served >= c.served.gte;
  if ('santaGuest' in c) return !!ctx.santaGuest?.(c.santaGuest);
  if ('halloweenGuest' in c) return !!ctx.halloweenGuest?.(c.halloweenGuest);
  if ('playerRoom' in c) return ctx.playerRoom?.() === c.playerRoom;
  if ('carryingCat' in c) return state.hands.some((h) => h.kind === 'cat');
  if ('hearts' in c) return (ctx.hearts?.(c.hearts.npc) ?? 0) >= c.hearts.gte;
  if ('servedRecipe' in c) return (state.stats.totals.recipes?.[c.servedRecipe] ?? 0) >= c.gte;
  if ('season' in c) return seasonOf(ctx.seasons, state.day) === c.season;
  if ('weekday' in c) return c.weekday.includes(weekdayOf(state.day, ctx.seasons.startWeekday));
  if ('milestone' in c) return state.milestones.reached[c.milestone] !== undefined || !!ctx.milestoneMet?.(c.milestone);
  if ('daysSince' in c) {
    const on = state.story.completedOn[c.daysSince.beat];
    return on !== undefined && state.day - on >= c.daysSince.gte;
  }
  if ('nextDay' in c) {
    if (!state.story.completed.includes(c.nextDay)) return false;
    return state.day > (state.story.completedOn[c.nextDay] ?? 0);
  }
  if ('timer' in c) return state.timers[c.timer] !== undefined && nowAbs(state) >= state.timers[c.timer]!;
  if ('ownedTag' in c) {
    const tagged = Object.values(ctx.items).filter((i) => i.tags.includes(c.ownedTag));
    return tagged.reduce((n, i) => n + ownedCount(state, i.id) + deliveredCount(state, i.id), 0) >= (c.gte ?? 1);
  }
  if ('received' in c) return ownedCount(state, c.received) >= 1;
  if ('delivery' in c) return ownedCount(state, c.delivery) + deliveredCount(state, c.delivery, c.stage) >= (c.gte ?? 1);
  if ('deliveryTag' in c) {
    const tagged = Object.values(ctx.items).filter((i) => i.tags.includes(c.deliveryTag));
    return tagged.reduce((n, i) => n + ownedCount(state, i.id) + deliveredCount(state, i.id, c.stage), 0) >= (c.gte ?? 1);
  }
  if ('business' in c) return stageAtLeast(state.business, c.business);
  if ('renovated' in c) return isRenovated(state.construction);
  if ('repaired' in c) return state.construction.repaired.includes(c.repaired);
  if ('cedActive' in c) return state.ced?.crowdfund?.status === 'active';
  if ('servedDisplay' in c) return Object.keys(state.flags).filter((k) => k.startsWith('served.recipe.') && state.flags[k]).length >= c.servedDisplay.gte;
  if ('roomItems' in c) return state.placed.filter((p) => roomAt(ctx.rooms, p.at)?.id === c.roomItems.room).length >= c.roomItems.gte;
  if ('room' in c) return roomAtLeast(roomState(ctx.rooms, state, c.room), c.atLeast);
  if ('fromSeason' in c) return state.day >= firstDayOf(ctx.seasons, c.fromSeason);
  if ('festivalToday' in c) {
    const f = state.festivals;
    return (f.active?.id === c.festivalToday && f.active.day === state.day) || (f.heldOn?.id === c.festivalToday && f.heldOn.day === state.day);
  }
  if ('cats' in c) return Object.values(state.cats).filter((x) => x.sheltered).length >= c.cats.gte;
  if ('fairCats' in c) return (ctx.fairCats?.() ?? 0) >= c.fairCats.gte;
  if ('festivalMounted' in c) return ctx.festivalMounted?.() ?? false;
  if ('catsReady' in c) {
    if (ctx.catsReady) return ctx.catsReady();
    const cats = Object.values(state.cats).filter((x) => x.sheltered);
    return cats.length > 0 && cats.every((x) => !x.sickness && x.repro?.known === 'neutered');
  }
  throw new Error(`Condição desconhecida: ${JSON.stringify(c)}`);
}

const isCompleted = (beat: Beat, state: GameState) => state.story.completed.includes(beat.id);

/**
 * Marcos ativos, na ordem do arquivo: não concluídos, com todos os "after" concluídos e o "start" valendo.
 * Um marco exclusivo ativo segura os seguintes (uma quest por vez).
 */
/** Quantas peças posicionadas têm a tag (sem o exceptItem). */
function placedWithTag(c: { placedTag: string; exceptItem?: string }, state: GameState, ctx: StoryContext): number {
  return state.placed.filter((p) => p.item !== c.exceptItem && !!ctx.items[p.item]?.tags.includes(c.placedTag)).length;
}

export function activeBeats(story: StoryData, state: GameState, ctx: StoryContext): Beat[] {
  const active: Beat[] = [];
  // Depois de um exclusivo, só entram os que não são segurados (notHeld).
  let held = false;
  for (const b of story.beats) {
    if (isCompleted(b, state)) continue;
    if (held && !b.notHeld) continue;
    if (!(b.after ?? []).every((dep) => state.story.completed.includes(dep))) continue;
    if (b.start && !evaluate(b.start, state, ctx)) continue;
    active.push(b);
    if (b.exclusive) held = true;
  }
  return active;
}

/** Um marco ativo termina quando a condição e todos os passos da meta valem. */
export function isBeatSatisfied(beat: Beat, state: GameState, ctx: StoryContext): boolean {
  // Os passos extras (optional) não seguram o fim da meta.
  const stepsDone = (beat.goal?.steps ?? []).filter((s) => !s.optional).every((s) => evaluate(s.when, state, ctx));
  return stepsDone && (beat.when ? evaluate(beat.when, state, ctx) : true);
}

export interface GoalView {
  beatId: string;
  title: string;
  /** Passos sem ordem (qualquer um primeiro): o balão mostra todos iguais, sem um em destaque. */
  together?: boolean;
  /** Meta longa (recolhida depois de vista): a data, ou vazio quando ela já passou. */
  long?: string;
  /** Título do bloco dos passos extras (sem ele, o padrão da interface). */
  extrasTitle?: string;
  /** progress: [feitos, total] quando o passo conta coisas (ex.: teias limpas). */
  /** waitUntil: momento absoluto em que o passo conclui sozinho (o balão oferece "Esperar"). */
  /** doneToday: o passo é de todo dia (doses) e o de hoje já foi; não há o que fazer agora. */
  /** doneBefore: feito num dia que já acabou (o balão tira da lista; riscado, só no dia em que foi feito). */
  steps: { text: string; done: boolean; doneBefore?: boolean; optional?: boolean; daily?: boolean; detail?: string; icon?: string; devNote?: string; progress?: [number, number]; doneToday?: boolean; waitUntil?: number }[];
}

/** Passo de um por dia (os preparativos da inauguração): o de hoje já foi? */
function dailyDoneToday(c: Condition, state: GameState): boolean {
  if ('openingPosters' in c) return state.openingPrep?.posterDay === state.day;
  if ('openingInvites' in c) return state.openingPrep?.inviteDay === state.day;
  return false;
}

/** Quanto de um passo já foi feito, quando dá para contar (hoje: faxina). */
export function progressOf(c: Condition, state: GameState, ctx: StoryContext): [number, number] | undefined {
  if ('openingPosters' in c) return [Math.min(c.openingPosters.gte, state.openingPrep?.posters.length ?? 0), c.openingPosters.gte];
  if ('openingInvites' in c) return [Math.min(c.openingInvites.gte, state.openingPrep?.invited.length ?? 0), c.openingInvites.gte];
  if ('placedTag' in c && c.gte && c.gte > 1) return [Math.min(c.gte, placedWithTag(c, state, ctx)), c.gte];
  if ('menu' in c && c.menu.gte > 1) return [Math.min(c.menu.gte, state.menu.length), c.menu.gte];
  if ('servedRecipe' in c && c.gte > 1) return [Math.min(c.gte, state.stats.totals.recipes?.[c.servedRecipe] ?? 0), c.gte];
  if ('santaTreat' in c && ctx.santaTreat) return [Math.min(c.santaTreat.gte, ctx.santaTreat().made), c.santaTreat.gte];
  if ('santaTreatServed' in c && ctx.santaTreat) return [Math.min(c.santaTreatServed.gte, ctx.santaTreat().served), c.santaTreatServed.gte];
  if (!('cleaned' in c)) return undefined;
  const spots = ctx.dirt.filter((d) => !d.clearedBy && d.tags.includes(c.cleaned));
  return [spots.filter((d) => isCleaned(state, d)).length, spots.length];
}

/** Fim do dia: os passos feitos das metas ativas ficam marcados (amanhã, saem da lista do balão). */
export function markGoalStepsDone(story: StoryData, state: GameState, ctx: StoryContext, day: number): void {
  for (const g of currentGoals(story, state, ctx)) {
    g.steps.forEach((s, i) => {
      if (s.done && !s.doneBefore) (state.goalStepsDone ??= {})[`${g.beatId}#${i}`] = day;
    });
  }
}

/** Metas para mostrar no diário. */
/** As moedas que uma condição pede ("money": gte), ou 0. */
function moneyAsked(c: Condition): number {
  if ('money' in c) return c.money.gte ?? 0;
  if ('any' in c) return Math.max(0, ...c.any.map(moneyAsked));
  if ('all' in c) return Math.max(0, ...c.all.map(moneyAsked));
  return 0;
}

/** Uma meta aberta pede para juntar moedas, ela não tem tudo e ainda falta comprar algo? (data/story.json: passo com "money") */
export function savingForGoal(story: StoryData, state: GameState, ctx: StoryContext): boolean {
  return activeBeats(story, state, ctx).some((b) => {
    const steps = b.goal?.steps ?? [];
    const toBuy = steps.some((s) => ('owned' in s.when || 'ownedTag' in s.when || moneyAsked(s.when) > 0) && !evaluate(s.when, state, ctx));
    return toBuy && steps.some((s) => moneyAsked(s.when) > state.money);
  });
}

export function currentGoals(story: StoryData, state: GameState, ctx: StoryContext): GoalView[] {
  return activeBeats(story, state, ctx)
    .filter((b) => b.goal)
    .map((b) => ({
      beatId: b.id,
      title: b.goal!.title,
      ...(b.goal!.together ? { together: true } : {}),
      ...(b.goal!.long !== undefined ? { long: b.goal!.steps.some((s) => s.late && state.day >= s.late.fromDay) ? '' : b.goal!.long } : {}),
      steps: b.goal!.steps.map((s, i) => {
        // Receita de um gato: as doses dadas de todas, e se a de hoje já foi.
        const treatment = s.doses ? state.cats[s.doses]?.sickness?.treatment : undefined;
        const late = !!s.late && state.day >= s.late.fromDay;
        const done = !late && evaluate(s.when, state, ctx);
        return {
          text: late ? s.late!.text : s.text,
          done,
          ...(done && state.goalStepsDone?.[`${b.id}#${i}`] !== undefined ? { doneBefore: true } : {}),
          ...(s.optional ? { optional: true } : {}),
          ...(s.daily ? { daily: true, doneToday: dailyDoneToday(s.when, state) } : {}),
          ...(s.detail ? { detail: s.detail } : {}),
          ...(s.icon ? { icon: s.icon } : {}),
          devNote: s.devNote,
          progress: treatment ? ([treatment.dosesGiven, treatment.days] as [number, number]) : progressOf(s.when, state, ctx),
          ...(treatment ? { doneToday: treatment.lastDoseDay === state.day } : {}),
          waitUntil: 'timer' in s.when ? state.timers[s.when.timer] : undefined,
        };
      }),
    }));
}
