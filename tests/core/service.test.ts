import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { EventName } from '../../src/core/events';
import { GameSession } from '../../src/core/session';
import { newGameState, nowAbs } from '../../src/core/state';
import { validateRecipes, type RecipeDef } from '../../src/core/recipes';
import { loadContent } from './content';
import { learnRecipes } from './learn';

const content = loadContent();
/** Avança o relógio minuto a minuto (como o jogo, quadro a quadro). */
const advance = (session: GameSession, m: number) => {
  for (let i = 0; i < m; i++) session.tickClock(1 / content.dayNight.minutesPerSecond);
};
/** Todos os marcos até as cadeiras concluídos (a quest do primeiro cliente vem depois). */
const untilChairs = content.story.beats.slice(0, content.story.beats.findIndex((b) => b.id === 'story.chairs') + 1).map((b) => b.id);

/** Café pronto para o primeiro cliente: depois das cadeiras, com balcão, cafeteira, mesa, cadeira, louça da Gabi e café. */
function openCafe(opts: { counter?: boolean; coffee?: boolean; served?: number; day?: number; noChair?: boolean } = {}) {
  const state = newGameState(500, 'map.cafe_main', 9 * 60);
  if (opts.day) state.day = opts.day;
  state.flags['has.cat'] = true;
  // Clientes já atendidos: as receitas da evolução destrancam por aqui (o café novo só tem o café preto).
  state.service.served = opts.served ?? 0;
  state.story.completed.push(...untilChairs);
  const session = new GameSession(content, state);
  learnRecipes(session);
  const events: { name: EventName; payload: unknown }[] = [];
  session.bus.onAny((name, payload) => events.push({ name, payload }));
  const put = (item: string, at: [number, number]) => {
    expect(session.buy(item)).toEqual({ ok: true });
    expect(session.place(item, at)).toEqual({ ok: true });
  };
  if (opts.counter !== false) put('item.counter_single', [4, 5]);
  // A cafeteira vai em cima de um balcão.
  put('item.counter_single', [7, 5]);
  put('item.coffee_machine', [7, 5]);
  put('item.table_round', [10, 8]);
  put('item.chair_front', [11, 8]);
  // Só o lugar em pé (os testes do balcão): sem a cadeira, o cliente não tem mesa para preferir.
  if (opts.noChair) session.pickUp(state.placed.find((p) => content.items[p.item]?.tags.includes('chair'))!.uid);
  session.receiveItem('item.dishes_set');
  if (opts.coffee !== false) {
    session.buy('item.coffee_ground');
    session.buy('item.paper_filter');
    session.service.storeInPantry(); // da mochila para a despensa: só assim vale nas receitas
  }
  return { session, events, sv: session.service, state };
}

/** Muda o horário como se já fosse o de hoje (no jogo, mudar no app só vale amanhã). */
const scheduleNow = (session: GameSession, schedule: Parameters<GameSession['service']['setSchedule']>[0]) => {
  const r = session.service.setSchedule(schedule);
  session.state.service.today = undefined;
  return r;
};

const coffeeMachineUid = (session: GameSession) => session.state.placed.find((p) => p.item === 'item.coffee_machine')!.uid;

describe('receitas e cardápio', () => {
  it('porções que a despensa rende: o ingrediente que acaba primeiro manda; sem nenhuma, diz o que falta', () => {
    const { sv } = openCafe();
    const r = content.recipes['recipe.black_coffee']!;
    const expected = Math.min(...Object.entries(r.ingredients).map(([item, n]) => Math.floor(sv.doses(item) / n)));
    expect(expected).toBeGreaterThan(0);
    const got = sv.servingsFromPantry(r.id);
    expect(got).toMatchObject({ servings: expected, missing: [] });
    // Cada ingrediente sozinho: quanto ele rende; o menor é o total.
    expect(got.each.map((e) => e.item)).toEqual(Object.keys(r.ingredients));
    expect(Math.min(...got.each.map((e) => e.servings))).toBe(expected);
    const empty = openCafe({ coffee: false }).sv;
    const none = empty.servingsFromPantry(r.id);
    expect(none.servings).toBe(0);
    expect(none.missing.sort()).toEqual(Object.keys(r.ingredients).sort());
  });

  it('sem o ingrediente na despensa, o que já está pronto sem dono continua no cardápio até acabar', () => {
    const { sv, state } = openCafe({ coffee: false });
    sv.toggleMenu('recipe.black_coffee');
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('ingredients');
    // Um café adiantado no balcão: dá para pedir.
    state.surfaces.push({ at: [4, 5], item: { kind: 'drink', recipe: 'recipe.black_coffee', vessel: 'cup' } });
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('available');
    expect(sv.orderable().map((r) => r.id)).toContain('recipe.black_coffee');
    // Um cliente já pediu ele: o pronto tem dono, e sem ingrediente volta a esgotar.
    state.service.customers.push({ id: 'cx', look: 0, stage: 'waiting', kind: 'standing', spot: [4, 6], dishAt: [4, 5], recipe: 'recipe.black_coffee', until: 99999999, favorite: null, wantsPremium: false } as never);
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('ingredients');
  });

  it('esgotado por falta de equipamento, ingrediente ou louça limpa', () => {
    const state = newGameState(500, 'map.cafe_main', 9 * 60);
    const session = new GameSession(content, state);
    const sv = session.service;
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('equipment');
    // Sem balcão: nem dá para pôr a cafeteira na mão.
    expect(session.missingHost('item.coffee_machine')).toBe('no_free_counter');
    expect(session.missingHost('item.counter_single')).toBeNull();
    session.buy('item.counter_single');
    session.place('item.counter_single', [7, 5]);
    session.buy('item.coffee_machine');
    expect(session.place('item.coffee_machine', [8, 5])).toEqual({ ok: false, reason: 'needs_counter' });
    expect(session.missingHost('item.coffee_machine')).toBeNull();
    expect(session.place('item.coffee_machine', [7, 5])).toEqual({ ok: true });
    // Único balcão ocupado: o bule também não tem onde ir.
    expect(session.missingHost('item.teapot')).toBe('no_free_counter');
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('ingredients');
    session.buy('item.coffee_ground');
    session.buy('item.paper_filter');
    // Comprado e ainda na mochila: não vale; guardado na despensa, vale.
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('ingredients');
    expect(sv.storeInPantry()).toEqual({ ok: true });
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('vessel');
    session.receiveItem('item.dishes_set');
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('available');
    // Café novo: só o café preto. O chá destranca com clientes atendidos e aí pede o bule.
    expect(sv.recipeStatus('recipe.black_tea')).toBe('locked');
    session.state.service.served = 30;
    learnRecipes(session);
    expect(sv.recipeStatus('recipe.black_tea')).toBe('equipment');
    expect(sv.recipeStatus('recipe.orange_juice')).toBe('equipment');
    // Receitas para depois ficam bloqueadas até a condição delas.
    expect(sv.recipeStatus('recipe.cafe_latte')).toBe('locked');
  });

  it('a louça da Gabi: 6 xícaras, 6 copos e 6 pratos', () => {
    const { state } = openCafe();
    expect(state.dishes).toEqual({ cup: 6, glass: 6, plate: 6 });
  });

  it('um pacote rende doses (pó de café: 10)', () => {
    const { sv } = openCafe();
    expect(sv.doses('item.coffee_ground')).toBe(10);
    expect(sv.doses('item.tea_black_bag')).toBe(0);
  });

  it('pedido errado: dá para entregar, ele toma o que recebeu, paga sem gorjeta e a nota cai (review.wrongOrder)', () => {
    const seatChance = content.service.seatChance;
    content.service.seatChance = 0;
    onTestFinished(() => void (content.service.seatChance = seatChance));
    const { session, sv, state } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    const c = state.service.customers[0]!;
    expect(c.recipe).toBe('recipe.black_coffee');
    state.hands.push({ kind: 'drink', recipe: 'recipe.black_tea', vessel: 'cup', quality: 'simple' });
    expect(sv.customerToServe([[4, 7]])).toBe(c);
    expect(sv.wrongFor(c)).toBe(true);
    const stars: number[] = [];
    session.bus.on('customer.left', (e) => e.stars !== undefined && stars.push(e.stars));
    const money = state.money;
    expect(sv.serve(c.id)).toEqual({ ok: true });
    expect(c.wrongOrder).toBe(true);
    expect(c.recipe).toBe('recipe.black_tea');
    expect(state.money).toBe(money + content.recipes['recipe.black_tea']!.price); // sem gorjeta
    advance(session, content.service.consumeMinutes.standing + 1);
    expect(stars[0]).toBeLessThanOrEqual(content.service.review.start - content.service.review.wrongOrder!);
  });

  it('dois clientes na mesma mesa: a bebida vai para quem pediu, nunca vira pedido errado do vizinho', () => {
    const { sv, state } = openCafe();
    const now = state.day * 1440 + state.time;
    const at = (id: string, recipe: string, spot: [number, number]) => ({ id, look: 0, stage: 'waiting' as const, kind: 'table' as const, spot, dishAt: [10, 8] as [number, number], recipe, until: now + 60, favorite: null, wantsPremium: false });
    // A (café) está primeiro na lista e mais perto; B (chá) do outro lado da mesma mesa.
    state.service.customers.push(at('cA', 'recipe.black_coffee', [9, 8]), at('cB', 'recipe.black_tea', [11, 8]));
    state.hands.push({ kind: 'drink', recipe: 'recipe.black_tea', vessel: 'cup', quality: 'simple' });
    const feet: [number, number][] = [[9, 9]];
    const c = sv.customerToServe(feet)!;
    expect(c.id).toBe('cB');
    expect(sv.wrongFor(c)).toBe(false);
    expect(sv.serve(c.id)).toEqual({ ok: true });
    expect(state.service.customers.find((x) => x.id === 'cB')?.wrongOrder).toBeUndefined();
    expect(state.service.customers.find((x) => x.id === 'cA')?.stage).toBe('waiting');
  });

  it('a bebida pode ir para a mesa alta (stand) e voltar para a mão', () => {
    const { session, sv, state } = openCafe();
    session.receiveItem('item.table_tall_round');
    expect(session.place('item.table_tall_round', [14, 8])).toEqual({ ok: true });
    state.hands.push({ kind: 'drink', recipe: 'recipe.black_coffee', vessel: 'cup', quality: 'simple' });
    const feet: [number, number][] = [[14, 10]];
    expect(sv.canPutDown([14, 9], feet, false)).toBe(true);
    expect(sv.putDown([14, 9], feet, false)).toEqual({ ok: true });
    expect(sv.surfaceAt([14, 9])?.item.kind).toBe('drink');
    expect(sv.pickUp([14, 9])).toEqual({ ok: true });
    expect(state.hands).toHaveLength(1);
  });

  it('o quadro tem slots (dados) e só aceita receita desbloqueada', () => {
    const { session, sv, state } = openCafe({ served: 30 });
    expect(sv.toggleMenu('recipe.cafe_latte')).toEqual({ ok: false, reason: 'not_unlocked' });
    expect(sv.toggleMenu('recipe.black_coffee')).toEqual({ ok: true });
    expect(state.menu).toEqual(['recipe.black_coffee']);
    // Esgotado entra no quadro, mas não é pedido.
    expect(sv.toggleMenu('recipe.black_tea')).toEqual({ ok: true });
    expect(sv.orderable().map((r) => r.id)).toEqual(['recipe.black_coffee']);
    expect(sv.toggleMenu('recipe.orange_juice')).toEqual({ ok: true });
    state.service.served = 480;
    state.business = 'inaugurated'; // o chá verde conta desde a inauguração
    learnRecipes(session);
    expect(sv.toggleMenu('recipe.green_tea')).toEqual({ ok: true });
    expect(sv.toggleMenu('recipe.lemonade')).toEqual({ ok: false, reason: 'menu_full' });
    expect(sv.toggleMenu('recipe.black_tea')).toEqual({ ok: true }); // tirar
    expect(state.menu).not.toContain('recipe.black_tea');
  });

  it('regra da casa nos dados: onde cada louça pode ser servida precisa ser válido', () => {
    const bad: RecipeDef = { ...content.recipes['recipe.black_coffee']! };
    const errors = validateRecipes(
      { schemaVersion: 3, recipes: [bad] },
      { ...content.service, servedAt: { ...content.service.servedAt, plate: [] } },
      content.carry,
      { items: new Set(Object.keys(content.items)), icons: new Set(['cafe_preto']), itemTags: new Set(Object.values(content.items).flatMap((i) => i.tags)) },
    );
    expect(errors.join()).toMatch(/servedAt "plate"/);
  });
});

describe('ciclo do pedido', () => {
  it('cliente pede -> prepara -> pega -> entrega -> paga -> deixa a louça suja -> lava', () => {
    // Este acompanha o cliente do balcão (com a mesa ao lado, para a conta dos lugares): ninguém prefere sentar aqui.
    const seatChance = content.service.seatChance;
    content.service.seatChance = 0;
    onTestFinished(() => void (content.service.seatChance = seatChance));
    const { session, sv, state, events } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    expect(state.service.customers).toHaveLength(1);
    const c = state.service.customers[0]!;
    expect(c).toMatchObject({ stage: 'waiting', recipe: 'recipe.black_coffee', spot: [4, 6], dishAt: [4, 5] });

    // Prepara na cafeteira: barra de progresso e, depois, a bebida no equipamento.
    const machine = coffeeMachineUid(session);
    expect(sv.prepare(machine)).toEqual({ ok: true });
    expect(sv.prepare(machine)).toEqual({ ok: false, reason: 'station_busy' });
    advance(session, 5);
    expect(sv.prepProgress(machine)).toBeCloseTo(0.5, 1);
    advance(session, 6);
    expect(sv.surfaceAt([7, 5])?.item).toEqual({ kind: 'drink', recipe: 'recipe.black_coffee', vessel: 'cup', quality: 'simple' });
    expect(sv.doses('item.coffee_ground')).toBe(9);
    expect(state.dishes.cup).toBe(5);

    // Pega (uma coisa por vez) e entrega.
    expect(sv.pickUp([7, 5])).toEqual({ ok: true });
    expect(state.hands).toHaveLength(1);
    expect(sv.customerToServe([[4, 7]])).toBe(state.service.customers[0]);
    const money = state.money;
    c.wantsPremium = false;
    expect(sv.serve(c.id)).toEqual({ ok: true });
    // Atendido com paciência de sobra: paga 12 e deixa 20% de gorjeta.
    expect(state.money).toBe(money + 12 + 2);
    expect(state.service.served).toBe(1);
    expect(events.some((e) => e.name === 'customer.served')).toBe(true);

    // Consome e vai embora: a xícara suja fica no balcão, na hora (o aviso dish.left vem com ela já lá, para o desenho).
    let atLeft: unknown = null;
    session.bus.on('dish.left', ({ at }) => (atLeft = sv.surfaceAt(at)?.item));
    advance(session, content.service.consumeMinutes.standing + 1);
    expect(atLeft).toEqual({ kind: 'dirty', vessel: 'cup' });
    expect(state.service.customers.some((x) => x.id === c.id)).toBe(false);
    expect(sv.surfaceAt([4, 5])?.item).toEqual({ kind: 'dirty', vessel: 'cup' });
    expect(sv.capacity().total).toBe(2); // 1 em pé + 1 sentado: os lugares limitam antes da louça

    // Recolhe, deixa na pia e lava (leva uns minutos): volta para o estoque limpo.
    sv.pickUp([4, 5]);
    expect(sv.sinkNear([[1, 3]])).toBe(true);
    expect(sv.sinkAction()).toBe('deposit');
    expect(sv.depositDirty()).toEqual({ ok: true });
    expect(sv.sinkAction()).toBe('wash');
    expect(sv.startWash()).toEqual({ ok: true });
    expect(state.dishes.cup).toBe(5);
    advance(session, content.service.washMinutesPerDish + 1);
    expect(state.dishes.cup).toBe(6);
  });

  it('dois pedidos iguais na mesma mesa: a entrega vai para quem espera há mais tempo', () => {
    const { sv, state } = openCafe();
    const base = { look: 0, stage: 'waiting' as const, kind: 'table' as const, dishAt: [4, 6] as [number, number], recipe: 'recipe.black_coffee', favorite: null, wantsPremium: false };
    state.service.customers.push({ ...base, id: 'novo', spot: [3, 6], until: 900 }, { ...base, id: 'antigo', spot: [5, 6], until: 600 });
    state.hands = [{ kind: 'drink', recipe: 'recipe.black_coffee', vessel: 'cup', quality: 'simple' }];
    expect(sv.customerToServe([[4, 7]])?.id).toBe('antigo');
  });

  it('ela escolhe a receita no equipamento (sem limite de itens sem dono); só um pronto em cima do equipamento', () => {
    const { session, sv, state } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    const machine = coffeeMachineUid(session);
    // Sem receita escolhida e ninguém pediu: nada (a cena abre a lista com as opções).
    expect(sv.prepare(machine)).toEqual({ ok: false, reason: 'nothing_to_prepare' });
    expect(sv.extraRecipes(machine)).toEqual(['recipe.black_coffee']);
    // Fora do cardápio, não.
    expect(sv.prepare(machine, 'recipe.cafe_latte')).toEqual({ ok: false, reason: 'nothing_to_prepare' });
    expect(sv.prepare(machine, 'recipe.black_coffee')).toEqual({ ok: true });
    expect(sv.doses('item.coffee_ground')).toBe(9);
    // Pronto e levado para o balcão: dá para fazer outro (vai para as mesas; sem limite de sem dono).
    state.service.preps = [];
    state.surfaces.push({ at: [4, 5], item: { kind: 'drink', recipe: 'recipe.black_coffee', vessel: 'cup', quality: 'simple' } });
    expect(sv.extraRecipes(machine)).toEqual(['recipe.black_coffee']);
    expect(sv.prepare(machine, 'recipe.black_coffee')).toEqual({ ok: true });
    // Pronto em cima da cafeteira: ela só segura um; outro, só depois de tirar.
    state.service.preps = [];
    const at = state.placed.find((p) => p.uid === machine)!.at;
    state.surfaces.push({ at: [at[0], at[1]], item: { kind: 'drink', recipe: 'recipe.black_coffee', vessel: 'cup', quality: 'simple' } });
    expect(sv.prepare(machine, 'recipe.black_coffee')).toEqual({ ok: false, reason: 'station_busy' });
  });

  it('sem ingrediente ou sem louça limpa, a receita fica esgotada e ninguém pede', () => {
    const { session, sv, state } = openCafe({ coffee: false });
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 30);
    expect(state.service.customers).toHaveLength(0);
    expect(sv.recipeStatus('recipe.black_coffee')).toBe('ingredients');
  });

  it('avisa por que ninguém entra: quadro vazio, sem ingrediente, sem louça limpa', () => {
    const { session, sv, state } = openCafe({ coffee: false });
    expect(sv.arrivalsBlocked()).toBe('empty_menu');
    sv.toggleMenu('recipe.black_coffee');
    expect(sv.arrivalsBlocked()).toBe('ingredients');
    session.buy('item.coffee_ground');
    session.buy('item.paper_filter');
    sv.storeInPantry();
    expect(sv.arrivalsBlocked()).toBeNull();
    state.dishes = { cup: 0, glass: 0, plate: 0 };
    expect(sv.arrivalsBlocked()).toBe('vessel');
    state.time = 20 * 60; // fechado: sem aviso
    expect(sv.arrivalsBlocked()).toBeNull();
  });

  it('com 2 ou mais gatos doentes sem tratamento, nenhum cliente novo entra; tratados ou sarados, voltam', () => {
    const { session, sv, state } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    const sick = { disease: content.health.diseases[0]!.id, since: state.day, treatment: null };
    const cat = (id: string) => ({ sheltered: true, name: id, map: 'map.cafe_main', shelteredOn: 1, health: 20, sickness: { ...sick } });
    state.cats['cat.first_stray'] = cat('A');
    state.cats['cat.second'] = cat('B');
    expect(session.customersAway()).toBe(true);
    expect(session.chores().some((c) => c.kind === 'sick')).toBe(false); // antes do prólogo a rotina não aparece
    advance(session, 60);
    expect(state.service.customers).toHaveLength(0);
    // Em tratamento (com a receita da clínica) não conta: o café volta a receber gente.
    state.cats['cat.second']!.sickness!.treatment = { days: 3, dosesGiven: 0, lastDoseDay: null };
    expect(session.customersAway()).toBe(false);
    state.cats['cat.second']!.sickness!.treatment = null;
    expect(session.customersAway()).toBe(true);
    // Um só doente: o café volta a receber gente.
    state.cats['cat.second']!.sickness = null;
    expect(session.customersAway()).toBe(false);
    advance(session, 60);
    expect(state.service.customers.length).toBeGreaterThan(0);
  });

  it('almoço: por 1 h ninguém novo chega; sem almoço, chega gente no mesmo horário', () => {
    const { session, sv, state } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    const all = Array(7).fill(true);
    expect(scheduleNow(session, { days: all, open: '09:00', close: '18:00', lunch: '09:00' })).toEqual({ ok: true });
    advance(session, 55);
    expect(sv.lunchNow()).toBe(true);
    expect(state.service.customers).toHaveLength(0);
    expect(scheduleNow(session, { days: all, open: '09:00', close: '18:00', lunch: null })).toEqual({ ok: true });
    advance(session, 60);
    expect(state.service.customers.length).toBeGreaterThan(0);
  });

  it('almoço: a paciência de quem espera fica parada; volta a correr depois', () => {
    const { session, sv, state } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    const all = Array(7).fill(true);
    expect(scheduleNow(session, { days: all, open: '09:00', close: '18:00', lunch: null })).toEqual({ ok: true });
    advance(session, 6);
    const c = state.service.customers.find((x) => x.stage === 'waiting')!;
    expect(c).toBeDefined();
    // Almoço das 09:00 às 10:00 (já começou): o relógio anda e a paciência dele não.
    expect(scheduleNow(session, { days: all, open: '09:00', close: '18:00', lunch: '09:00' })).toEqual({ ok: true });
    const left = c.until - nowAbs(state);
    advance(session, 40);
    // O relógio pulando vários minutos de uma vez também conta.
    session.tickClock(5.5 / content.dayNight.minutesPerSecond);
    expect(sv.lunchNow()).toBe(true);
    expect(state.service.customers).toContain(c);
    expect(Math.abs(c.until - nowAbs(state) - left)).toBeLessThan(1);
    // Acabou o almoço: a paciência volta a correr e ele desiste.
    advance(session, 15 + content.service.patienceMinutes);
    expect(state.service.customers).not.toContain(c);
  });

  it('nota do café: começa sem nota; quem desiste entra na média com a nota de desistência', () => {
    const { session, sv } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    expect(session.rating()).toEqual({ average: null, count: 0 });
    advance(session, 6 + content.service.patienceMinutes + 1);
    expect(session.rating().count).toBeGreaterThan(0);
    expect(session.rating().average).toBe(content.service.review.gaveUp);
  });

  it('mudar o horário no app só vale amanhã: hoje segue o de quando o dia começou (almoço, fechamento e dias)', () => {
    const { session, sv, state } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    const all = Array(7).fill(true);
    expect(scheduleNow(session, { days: all, open: '09:00', close: '18:00', lunch: '09:00' })).toEqual({ ok: true });
    advance(session, 6);
    expect(sv.lunchNow()).toBe(true);
    // Empurrar o almoço, fechar às 15h e fechar o dia de hoje: nada muda hoje.
    const today = sv.weekday();
    const later = { days: all.map((_, i) => i !== today), open: '09:00', close: '15:00', lunch: '13:00' };
    expect(sv.setSchedule(later)).toEqual({ ok: true });
    expect(sv.scheduleChangesTomorrow()).toBe(true);
    expect(sv.lunchNow()).toBe(true);
    state.location = 'map.street'; // a plaquinha fica na porta do café, na rua
    expect(session.placeHours('door.cafe')?.lunch).toEqual({ from: '09:00', to: '10:00', now: true });
    // A semana da plaquinha mostra o horário novo; hoje, o de hoje (aberto até as 18h).
    expect(session.placeHours('door.cafe')).toMatchObject({ close: '15:00', today: { opens: true, open: '09:00', close: '18:00' } });
    state.location = 'map.cafe_main';
    state.time = 10 * 60 + 6;
    expect(sv.lunchNow()).toBe(false); // o almoço de hoje acabou às 10h; o das 13h é de amanhã
    state.time = 13 * 60 + 10;
    expect(sv.lunchNow()).toBe(false);
    state.time = 16 * 60;
    expect(sv.isOpen()).toBe(true); // hoje ainda fecha às 18h
    // Amanhã vale o horário novo.
    session.endDay('home');
    state.time = 13 * 60 + 10;
    expect(sv.lunchNow()).toBe(sv.opensOn(state.day));
    state.time = 16 * 60;
    expect(sv.isOpen()).toBe(false);
  });

  it('cliente sem atendimento perde a paciência e vai embora sem pagar', () => {
    const { session, sv, state, events } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    const money = state.money;
    advance(session, content.service.patienceMinutes + 1);
    expect(events.some((e) => e.name === 'customer.left' && (e.payload as { happy: boolean }).happy === false)).toBe(true);
    expect(state.money).toBe(money);
  });

  it('com cadeira livre, ninguém fica em pé; sem cadeira livre, o próximo fica (decisão 367)', () => {
    let both = 0;
    for (let day = 10; day < 40; day++) {
      const { session, sv, state } = openCafe({ day });
      sv.toggleMenu('recipe.black_coffee');
      advance(session, 6);
      if (!state.service.customers[0]) continue;
      expect(state.service.customers[0].kind).toBe('table');
      state.service.nextCustomerAt = 0;
      advance(session, 1);
      if (!state.service.customers[1]) continue;
      expect(state.service.customers[1].kind).toBe('standing');
      both++;
    }
    expect(both).toBeGreaterThan(20);
  });

  it('lotado, o cliente espera na fila e senta quando liberar', () => {
    const { session, sv, state } = openCafe();
    // Só o lugar em pé: tira a cadeira (o café continua em funcionamento parcial).
    const chair = state.placed.find((p) => content.items[p.item]?.tags.includes('chair'))!;
    session.pickUp(chair.uid);
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    expect(sv.capacity().total).toBe(1);
    // Força o próximo a chegar já.
    state.service.nextCustomerAt = 0;
    advance(session, 1);
    const queued = state.service.customers.find((c) => c.stage === 'queue');
    expect(queued).toBeDefined();
    expect(content.service.queue).toContainEqual(queued!.spot);
  });

  it('capacidade: lugares e louça do cardápio; louça suja não conta', () => {
    const { sv, state } = openCafe();
    expect(state.dishes).toEqual({ cup: 6, glass: 6, plate: 6 }); // presente da Gabi
    // Quadro vazio: conta toda a louça (prato inclusive: a cadeira serve para comer).
    expect(sv.capacity()).toEqual({ total: 2, standing: 1, seated: 1, canEat: true });
    sv.toggleMenu('recipe.black_coffee');
    // 1 lugar em pé no balcão + 1 cadeira na mesa; café pode ser tomado nos dois.
    expect(sv.capacity()).toEqual({ total: 2, standing: 1, seated: 1, canEat: false });
    state.dishes.cup = 1;
    state.surfaces.push({ at: [4, 5], item: { kind: 'dirty', vessel: 'cup' } });
    expect(sv.capacity().total).toBe(1);
  });

  it('o atendimento abre no funcionamento parcial (cadeiras, cafeteira, mesa e cadeira), no horário', () => {
    const { sv, state } = openCafe();
    expect(state.business).toBe('soft_open');
    expect(sv.isOpen()).toBe(true);
    state.time = 19 * 60;
    expect(sv.isOpen()).toBe(false);
    state.time = 10 * 60;
    state.business = 'closed';
    expect(sv.isOpen()).toBe(false);
  });

  it('o negócio só avança: tirar a cadeira depois não fecha o café', () => {
    const { session, state } = openCafe();
    const chair = state.placed.find((p) => content.items[p.item]?.tags.includes('chair'))!;
    expect(session.pickUp(chair.uid)).toEqual({ ok: true });
    expect(state.business).toBe('soft_open');
  });

  it('pedido de mesa senta na cadeira ao lado da mesa e deixa o prato na mesa', () => {
    const { sv } = openCafe();
    expect(sv.spots().filter((s) => s.kind === 'table')).toEqual([{ kind: 'table', spot: [11, 8], dishAt: [10, 8] }]);
    expect(sv.spots().filter((s) => s.kind === 'standing').map((s) => s.spot)).toEqual([[4, 6]]);
  });

  it('lugar fechado por móveis (sem caminho desde a porta) não é oferecido: ninguém atravessa móvel para sentar', () => {
    const { sv, state } = openCafe();
    expect(sv.spots().some((s) => s.kind === 'table')).toBe(true);
    // Cerca a cadeira (11, 8): a mesa já está à esquerda; fecha em cima, embaixo e à direita (direto no estado, como
    // um save antigo, sem passar pela regra de posicionar).
    for (const at of [[11, 7], [11, 9], [12, 8]] as [number, number][]) state.placed.push({ uid: 'block' + at.join('_'), item: 'item.counter_single', at });
    expect(sv.spots().some((s) => s.kind === 'table')).toBe(false);
    expect(sv.spots().some((s) => s.kind === 'standing')).toBe(true);
  });
});

describe('despensa de volta para a mochila', () => {
  it('um pacote fechado por vez; o aberto fica', () => {
    const { sv, state } = openCafe();
    const id = 'item.paper_filter';
    const packs = state.pantry[id]!;
    expect(packs).toBeGreaterThan(0);
    expect(sv.takeFromPantry(id)).toEqual({ ok: true });
    expect(state.inventory[id]).toBe(1);
    expect(state.pantry[id] ?? 0).toBe(packs - 1);
    // Só doses soltas (pacote aberto): não volta.
    delete state.pantry[id];
    state.pantryOpen[id] = 3;
    expect(sv.takeFromPantry(id)).toEqual({ ok: false, reason: 'pantry_opened_only' });
    expect(sv.takeFromPantry('item.milk')).toEqual({ ok: false, reason: 'nothing_here' });
  });

  it('o lembrete de guardar só conta o que está na mochila (o que está na barra ela pôs lá de propósito)', () => {
    const { session, sv, state } = openCafe();
    expect(sv.takeFromPantry('item.paper_filter')).toEqual({ ok: true });
    expect(sv.ingredientsToStore()).toEqual(['item.paper_filter']);
    expect(session.assignToHotbar('item.paper_filter', 3)).toEqual({ ok: true });
    expect(sv.ingredientsToStore()).toEqual([]);
    expect(sv.ingredientsInBag()).toBe(0);
    expect(state.inventory['item.paper_filter']).toBe(1);
  });
});

describe('paciência com ela fora do café', () => {
  it('fora do café, quem espera perde paciência a awayPatienceRate do normal; dentro, no ritmo de sempre', () => {
    const rate = content.service.awayPatienceRate!;
    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThan(1);
    const left = (away: boolean) => {
      const { sv, state } = openCafe();
      state.service.nextCustomerAt = 99999999; // ninguém novo chega no meio
      state.service.customers.push({ id: 'c1', look: 0, stage: 'waiting', kind: 'standing', spot: [4, 6], dishAt: [4, 5], recipe: 'recipe.black_coffee', until: nowAbs(state) + 90, favorite: null, wantsPremium: false } as never);
      if (away) state.location = 'map.market';
      sv.tick();
      for (let i = 0; i < 40; i++) {
        state.time += 1;
        sv.tick();
      }
      const c = state.service.customers.find((x) => x.id === 'c1')!;
      return c.until - nowAbs(state);
    };
    expect(left(false)).toBeCloseTo(50);
    expect(left(true)).toBeCloseTo(90 - 40 * rate);
  });
});

describe('mãos', () => {
  it('soltar só ao lado dela, numa superfície ou no chão livre; uma coisa por célula', () => {
    const { session, sv, state } = openCafe();
    state.hands.push({ kind: 'dirty', vessel: 'cup' });
    expect(sv.putDown([9, 9], [[3, 9]])).toEqual({ ok: false, reason: 'cannot_put_here' }); // longe
    expect(sv.putDown([4, 5], [[4, 6]])).toEqual({ ok: true }); // no balcão
    state.hands.push({ kind: 'dirty', vessel: 'glass' });
    expect(sv.putDown([4, 5], [[4, 6]])).toEqual({ ok: false, reason: 'cannot_put_here' }); // já tem algo
    expect(sv.putDown([5, 6], [[4, 6]])).toEqual({ ok: true }); // no chão
    expect(session.service.surfaceAt([5, 6])).toBeDefined();
  });

  it('móvel sem tampo na célula (arranhador): não dá para soltar nada ali', () => {
    const { sv, state } = openCafe();
    state.placed.push({ uid: 's1', item: 'item.scratch_post', at: [5, 7] });
    state.hands.push({ kind: 'dirty', vessel: 'cup' });
    expect(sv.canPutDown([5, 7], [[5, 8]])).toBe(false);
    expect(sv.putDown([5, 8], [[5, 9]])).toEqual({ ok: true }); // o chão do lado, sim
  });

  it('louça suja e pedido pronto não vão juntos, nas mãos nem na bandeja', () => {
    const { sv, state } = openCafe();
    state.tray = true;
    state.hands.push({ kind: 'dirty', vessel: 'cup' });
    state.surfaces.push({ at: [4, 5], item: { kind: 'drink', recipe: 'recipe.black_coffee', vessel: 'cup' } });
    expect(sv.pickUp([4, 5])).toEqual({ ok: false, reason: 'mixed_dishes' });
    state.surfaces.push({ at: [5, 5], item: { kind: 'dirty', vessel: 'glass' } });
    expect(sv.pickUp([5, 5])).toEqual({ ok: true }); // suja com suja
    state.hands = [{ kind: 'drink', recipe: 'recipe.black_coffee', vessel: 'cup' }];
    state.surfaces.push({ at: [6, 5], item: { kind: 'dirty', vessel: 'cup' } });
    expect(sv.pickUp([6, 5])).toEqual({ ok: false, reason: 'mixed_dishes' });
  });

  it('carregar deixa mais lenta; petisco na mão vai para o gato', () => {
    const { session, sv, state } = openCafe();
    state.cats['cat.first_stray'] = { sheltered: true, name: 'Botinhas', map: 'map.cafe_main', shelteredOn: 1, health: 80, sickness: null };
    expect(sv.speed()).toBe(1);
    session.buy('item.cat_treat_biscuit');
    expect(sv.hold('item.cat_treat_biscuit')).toEqual({ ok: true });
    expect(sv.speed()).toBeCloseTo(1 - content.carry.speedPenaltyPerItem);
    expect(sv.hold('item.cat_treat_biscuit')).toEqual({ ok: false, reason: 'hands_full' });
    const before = state.relationships['player|cat.first_stray'] ?? 0;
    expect(sv.giveToCat('cat.first_stray')).toEqual({ ok: true });
    expect(state.relationships['player|cat.first_stray']).toBe(before + content.relationships.treatFirstPoints);
    expect(state.hands).toEqual([]);
  });

  it('guardar na mochila o item da mão', () => {
    const { session, sv, state } = openCafe();
    session.buy('item.cat_treat_biscuit');
    sv.hold('item.cat_treat_biscuit');
    expect(state.inventory['item.cat_treat_biscuit']).toBeUndefined();
    expect(sv.stow()).toEqual({ ok: true });
    expect(state.inventory['item.cat_treat_biscuit']).toBe(1);
  });
});

describe('quest: o primeiro cliente', () => {
  it('só começa com cafeteira, mesa e cadeira; termina ao atender e abre o café', () => {
    const { session, sv, state } = openCafe();
    expect(session.goals().map((g) => g.title)).toEqual(['O primeiro cliente']);
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    sv.prepare(coffeeMachineUid(session));
    advance(session, 11);
    sv.pickUp([7, 5]);
    sv.serve(state.service.customers[0]!.id);
    expect(state.flags['cafe.open']).toBe(true);
    // Depois do primeiro cliente vem a inauguração (reforma completa + placa).
    // Depois do primeiro cliente vem a inauguração (os cômodos só bem depois).
    expect(session.goals().map((g) => g.title)).toEqual(['A inauguração']);
  });

  it('passo feito: riscado só no dia em que foi feito; no dia seguinte, marcado para sair da lista', () => {
    const { session, sv, state } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    sv.prepare(coffeeMachineUid(session));
    advance(session, 11);
    sv.pickUp([7, 5]);
    sv.serve(state.service.customers[0]!.id);
    const step = () => session.goals()[0]!.steps.find((s) => s.done);
    // O cardápio da estreia já tem 1 receita; com mais duas, o passo fica feito.
    state.menu = ['recipe.black_coffee', 'recipe.black_tea', 'recipe.orange_juice'];
    expect(step()).toBeDefined();
    expect(step()!.doneBefore).toBeUndefined();
    session.endDay();
    expect(session.goals()[0]!.title).toBe('A inauguração');
    expect(step()!.doneBefore).toBe(true);
  });

  it('sem a mesa e a cadeira, a quest não aparece', () => {
    const state = newGameState(500, 'map.cafe_main', 9 * 60);
    state.story.completed.push(...untilChairs);
    const session = new GameSession(content, state);
    session.buy('item.counter_single');
    session.place('item.counter_single', [7, 5]);
    session.buy('item.coffee_machine');
    session.place('item.coffee_machine', [7, 5]);
    expect(session.goals()).toEqual([]);
  });
});

describe('fase 2: bandeja, pesados e gato no colo', () => {
  it('com a bandeja selecionada na barra, leva até 6 louças (só louça) e fica um pouco mais lenta', () => {
    const { session, sv, state } = openCafe();
    expect(sv.toggleTray()).toEqual({ ok: false, reason: 'no_tray' });
    expect(session.buy('item.tray')).toEqual({ ok: true });
    expect(session.buy('item.tray')).toEqual({ ok: false, reason: 'already_owned' });
    expect(session.selectHotbarItem('item.tray')).toBe(true);
    expect(state.tray).toBe(true);
    // Vazia, a bandeja não deixa lenta (nem andando nem correndo).
    expect(sv.speed()).toBe(1);
    expect(sv.carrying()).toBe(false);
    const spots: [number, number][] = [[4, 6], [5, 6], [6, 6], [6, 7], [5, 7], [4, 7], [3, 7]];
    for (const at of spots) state.surfaces.push({ at, item: { kind: 'dirty', vessel: 'cup' } });
    for (const at of spots.slice(0, 6)) expect(sv.pickUp(at)).toEqual({ ok: true });
    expect(sv.pickUp(spots[6]!)).toEqual({ ok: false, reason: 'hands_full' });
    // Cheia (6): cada louça na bandeja pesa só penaltyPerItem (2%).
    expect(sv.speed()).toBeCloseTo(content.carry.tray.speedFactor - 6 * content.carry.tray.penaltyPerItem!);
    session.buy('item.cat_treat_biscuit');
    expect(sv.hold('item.cat_treat_biscuit')).toEqual({ ok: false, reason: 'not_on_tray' });
    // Na pia (cabem 6), as seis de uma vez.
    expect(sv.depositDirty()).toEqual({ ok: true });
    expect(sv.sinkLoad()).toBe(6);
    // Trocar de item na barra guarda a bandeja.
    session.selectHotbarSlot((state.hotbar.slots.indexOf('item.tray') + 1) % state.hotbar.slots.length);
    expect(state.tray).toBe(false);
  });

  it('sem a bandeja selecionada, uma louça por vez; com várias nas mãos, a bandeja só sai quando sobrar uma', () => {
    const { session, sv, state } = openCafe();
    session.buy('item.tray');
    const traySlot = state.hotbar.slots.indexOf('item.tray');
    const other = (traySlot + 1) % state.hotbar.slots.length;
    session.selectHotbarSlot(other);
    expect(state.tray).toBe(false);
    for (const at of [[4, 6], [5, 6], [6, 6]] as [number, number][]) state.surfaces.push({ at, item: { kind: 'dirty', vessel: 'cup' } });
    expect(sv.pickUp([4, 6])).toEqual({ ok: true });
    expect(sv.pickUp([5, 6])).toEqual({ ok: false, reason: 'hands_full' });
    // Com a bandeja, pega mais uma; trocando de item com duas nas mãos, a bandeja fica até sobrar uma.
    session.selectHotbarSlot(traySlot);
    expect(sv.pickUp([5, 6])).toEqual({ ok: true });
    session.selectHotbarSlot(other);
    expect(state.tray).toBe(true);
    expect(sv.pickUp([6, 6])).toEqual({ ok: true }); // ainda com a bandeja
    expect(sv.depositDirty()).toEqual({ ok: true });
    expect(state.tray).toBe(false);
  });

  it('com a bandeja selecionada e as mãos vazias, pegar o gato larga a bandeja', () => {
    const { session, sv, state } = openCafe();
    session.buy('item.tray');
    session.selectHotbarItem('item.tray');
    expect(state.tray).toBe(true);
    state.cats['cat.first_stray'] = { sheltered: true, name: 'Pipoca', map: 'map.cafe_main', shelteredOn: 1 } as (typeof state.cats)[string];
    expect(sv.pickUpCat('cat.first_stray')).toEqual({ ok: true });
    expect(state.tray).toBe(false);
  });

  it('saco: vai para a mochila e a barra; só na mão (e lenta) quando selecionado; no café, E guarda e vira porções', () => {
    const { session, sv, state } = openCafe();
    state.location = 'map.market';
    expect(session.buy('item.cat_food_sack')).toEqual({ ok: true });
    expect(state.inventory['item.cat_food_sack']).toBe(1);
    expect(state.hotbar.slots).toContain('item.cat_food_sack');
    // Outro item selecionado: nada na mão, velocidade normal.
    session.selectHotbarSlot((state.hotbar.slots.indexOf('item.cat_food_sack') + 1) % state.hotbar.slots.length);
    expect(state.hands).toEqual([]);
    expect(sv.speed()).toBe(1);
    // Selecionado: na mão e lenta.
    expect(session.selectHotbarItem('item.cat_food_sack')).toBe(true);
    expect(state.hands).toEqual([{ kind: 'heavy', item: 'item.cat_food_sack' }]);
    expect(sv.speed()).toBe(content.carry.heavy.speedFactor);
    expect(sv.storeHeavy()).toEqual({ ok: false, reason: 'not_at_home' });
    state.location = 'map.cafe_main';
    const sackSlot = state.hotbar.active;
    expect(sv.storeHeavy()).toEqual({ ok: true });
    expect(state.inventory['item.cat_food_basic']).toBe(5);
    expect(state.inventory['item.cat_food_sack']).toBeUndefined();
    expect(state.hands).toEqual([]);
    // As porções ficam no quadrado do saco, ativas (o saco não some da barra sem nada no lugar).
    expect(state.hotbar.slots[sackSlot]).toBe('item.cat_food_basic');
    expect(session.activeItem()).toBe('item.cat_food_basic');
  });

  it('gato no colo: mãos livres, mais lenta, só põe no chão dentro do café', () => {
    const { sv, state } = openCafe();
    state.cats['cat.first_stray'] = { sheltered: true, name: 'Botinhas', map: 'map.cafe_main', shelteredOn: 1, health: 80, sickness: null };
    expect(sv.pickUpCat('cat.first_stray')).toEqual({ ok: true });
    expect(sv.carriedCat()).toBe('cat.first_stray');
    expect(sv.speed()).toBe(content.carry.cat.speedFactor);
    state.location = 'map.street';
    expect(sv.putDownCat()).toEqual({ ok: false, reason: 'not_at_home' });
    state.location = 'map.cafe_main';
    expect(sv.putDownCat()).toEqual({ ok: true });
    expect(sv.carriedCat()).toBeUndefined();
  });

  it('fim do dia: o saco continua na mochila (não vira porções sozinho) e o gato volta para casa', () => {
    const { session, sv, state } = openCafe();
    session.buy('item.cat_food_sack');
    session.endDay('home');
    expect(state.inventory['item.cat_food_sack']).toBe(1);
    state.cats['cat.first_stray'] = { sheltered: true, name: 'Botinhas', map: 'map.cafe_main', shelteredOn: 1, health: 80, sickness: null };
    sv.pickUpCat('cat.first_stray');
    session.endDay('home');
    expect(state.hands).toEqual([]);
  });
});

describe('fase 2: forno e receitas em etapas', () => {
  /** Café com fogão, forno, vitrine, mesa, cadeira e ingredientes do pão de queijo; o quadro só com ele. */
  const bakery = () => {
    const ctx = openCafe({ served: 60 });
    const { session, sv } = ctx;
    session.state.business = 'inaugurated'; // o pão de queijo conta desde a inauguração
    session.state.money += 1000;
    for (const [id, at] of [['item.counter_single', [2, 8]], ['item.counter_single', [4, 8]], ['item.stove', [2, 8]], ['item.oven', [4, 8]], ['item.display_case', [6, 8]]] as const) {
      expect([session.buy(id), session.place(id, [at[0], at[1]])], id).toEqual([{ ok: true }, { ok: true }]);
    }
    for (const id of ['item.flour', 'item.eggs', 'item.milk']) session.buy(id);
    sv.storeInPantry();
    sv.toggleMenu('recipe.cheese_bread');
    return ctx;
  };
  const uid = (session: GameSession, item: string) => session.state.placed.find((p) => p.item === item)!.uid;

  it('pão de queijo: o bowl sai do fogão, vai ao forno, a assadeira (4 porções) vai para a vitrine e de lá sai o prato com 3', () => {
    const { session, sv, state } = bakery();
    expect(sv.recipeStatus('recipe.cheese_bread')).toBe('available');
    advance(session, 6);
    const c = state.service.customers[0]!;
    expect(c).toMatchObject({ kind: 'table', recipe: 'recipe.cheese_bread', spot: [11, 8], dishAt: [10, 8] });
    // Etapa 1: fogão. O forno ainda não tem o que fazer.
    expect(sv.prepare(uid(session, 'item.oven'))).toEqual({ ok: false, reason: 'nothing_to_prepare' });
    expect(sv.prepare(uid(session, 'item.stove'))).toEqual({ ok: true });
    advance(session, 7);
    expect(sv.surfaceAt([2, 8])?.item).toMatchObject({ kind: 'wip', recipe: 'recipe.cheese_bread', step: 1 });
    sv.pickUp([2, 8]);
    // A massa crua (o bowl) não se entrega.
    expect(sv.serve(c.id)).toEqual({ ok: false, reason: 'not_ready' });
    expect(sv.prepare(uid(session, 'item.oven'))).toEqual({ ok: true });
    advance(session, 21);
    // A assadeira inteira (4 porções) sai em cima do forno; ela leva à vitrine.
    expect(sv.surfaceAt([4, 8])?.item).toMatchObject({ kind: 'cake', recipe: 'recipe.cheese_bread', portions: 4 });
    sv.pickUp([4, 8]);
    expect(sv.storeInDisplay(uid(session, 'item.display_case'))).toEqual({ ok: true });
    expect(sv.displayPortions('recipe.cheese_bread')).toBe(4);
    // Da vitrine: uma porção (o prato com 3 pães de queijo) na mão, para servir.
    expect(sv.takeFromDisplay(uid(session, 'item.display_case'), 0)).toEqual({ ok: true });
    expect(sv.displayPortions('recipe.cheese_bread')).toBe(3);
    expect(sv.serve(c.id)).toEqual({ ok: true });
    // Come na mesa e deixa o prato sujo na mesa.
    advance(session, content.service.consumeMinutes.table + 1);
    expect(sv.surfaceAt([10, 8])?.item).toEqual({ kind: 'dirty', vessel: 'plate' });
  });

  it('sem vitrine: a assadeira vai para o balcão e serve dali, uma porção por vez; a dica da vitrine sai uma vez', () => {
    const { session, sv, state, events } = bakery();
    state.placed = state.placed.filter((p) => p.item !== 'item.display_case');
    expect(sv.recipeStatus('recipe.cheese_bread')).toBe('available');
    expect(sv.missingEquipment('recipe.cheese_bread')).toBeUndefined();
    expect(sv.prepare(uid(session, 'item.stove'), 'recipe.cheese_bread')).toEqual({ ok: true });
    advance(session, 7);
    sv.pickUp([2, 8]);
    expect(sv.prepare(uid(session, 'item.oven'))).toEqual({ ok: true });
    advance(session, 21);
    expect(events.filter((e) => e.name === 'hint.display')).toHaveLength(1);
    // Leva a assadeira para um balcão e tira as porções dali.
    sv.pickUp([4, 8]);
    state.surfaces.push({ at: [2, 9], item: state.hands.pop()! }); // como se ela soltasse no balcão
    expect(sv.displayPortions('recipe.cheese_bread')).toBe(4);
    expect(sv.takeFromCake([2, 9])).toEqual({ ok: true });
    expect(state.hands).toMatchObject([{ kind: 'drink', recipe: 'recipe.cheese_bread' }]);
    expect(sv.displayPortions('recipe.cheese_bread')).toBe(3);
    state.hands = [];
    for (let i = 0; i < 3; i++) {
      expect(sv.takeFromCake([2, 9])).toEqual({ ok: true });
      state.hands = [];
    }
    expect(sv.surfaceAt([2, 9])).toBeUndefined(); // acabou: a assadeira some
    expect(state.flags['hint.display']).toBe(true);
  });

  it('toda receita do forno sai em fornada (menos a pirâmide de macarons), cada uma com a sua quantidade', () => {
    const oven = Object.values(content.recipes).filter((r) => r.steps.some((x) => x.equipment === 'oven'));
    expect(oven.filter((r) => !r.batch).map((r) => r.id)).toEqual(['recipe.macaron_tower']);
    expect(content.recipes['recipe.cheese_bread']!.batch!.yields).toBe(4);
    for (const r of oven) if (r.batch) expect(r.display, r.id).toBe(true);
  });

  it('sem o forno, a receita fica esgotada dizendo o que falta', () => {
    const { session, sv } = openCafe({ served: 60 });
    session.state.business = 'inaugurated'; // o pão de queijo conta desde a inauguração
    session.state.money += 1000;
    for (const [id, at] of [['item.counter_single', [2, 8]], ['item.stove', [2, 8]], ['item.display_case', [6, 8]]] as const) {
      session.buy(id);
      session.place(id, [at[0], at[1]]);
    }
    expect(sv.recipeStatus('recipe.cheese_bread')).toBe('equipment');
    expect(sv.missingEquipment('recipe.cheese_bread')).toBe('oven');
  });
});

describe('fase 2: qualidade e preferências', () => {
  it('com café em grãos sai premium: mais caro; quem gosta de premium deixa gorjeta só assim', () => {
    const { session, sv, state, events } = openCafe();
    session.buy('item.coffee_beans_bag');
    sv.storeInPantry();
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    const c = state.service.customers[0]!;
    c.wantsPremium = true;
    sv.prepare(coffeeMachineUid(session));
    advance(session, 11);
    expect(sv.surfaceAt([7, 5])?.item).toMatchObject({ quality: 'premium' });
    // Usou o grão (premium) e não o pó.
    expect(sv.doses('item.coffee_ground')).toBe(10);
    sv.pickUp([7, 5]);
    const money = state.money;
    sv.serve(c.id);
    const served = events.filter((e) => e.name === 'customer.served').at(-1)!.payload as { price: number; tip: number };
    expect(served.price).toBe(Math.round(12 * content.service.premiumPriceMultiplier));
    expect(served.tip).toBeGreaterThan(0);
    expect(state.money).toBe(money + served.price + served.tip);
  });

  it('quem gosta de premium e recebe o simples não dá gorjeta', () => {
    const { session, sv, state, events } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    const c = state.service.customers[0]!;
    c.wantsPremium = true;
    sv.prepare(coffeeMachineUid(session));
    advance(session, 11);
    sv.pickUp([7, 5]);
    sv.serve(c.id);
    expect((events.filter((e) => e.name === 'customer.served').at(-1)!.payload as { tip: number }).tip).toBe(0);
  });

  it('o favorito pesa no pedido (sorteio com semente: sempre o mesmo resultado)', () => {
    const a = openCafe();
    const b = openCafe();
    for (const { session, sv } of [a, b]) {
      sv.toggleMenu('recipe.black_coffee');
      advance(session, 6);
    }
    expect(a.state.service.customers.map((c) => [c.look, c.favorite, c.wantsPremium, c.recipe])).toEqual(
      b.state.service.customers.map((c) => [c.look, c.favorite, c.wantsPremium, c.recipe]),
    );
  });
});

describe('equipamentos em cima do balcão', () => {
  it('só vão em cima de um balcão livre; o balcão não sai com algo em cima; não vira lugar de cliente', () => {
    const { session, sv, state } = openCafe({ served: 15 });
    const machine = state.placed.find((p) => p.item === 'item.coffee_machine')!;
    const counter = state.placed.find((p) => p.item === 'item.counter_single' && p.at[0] === 7)!;
    // Já tem a cafeteira em cima: o bule não cabe no mesmo balcão.
    session.state.money += 100;
    session.buy('item.teapot');
    expect(session.place('item.teapot', [7, 5])).toEqual({ ok: false, reason: 'occupied' });
    // Recolher o balcão com a cafeteira em cima não pode; a cafeteira sai primeiro.
    expect(session.pickUp(counter.uid)).toEqual({ ok: false, reason: 'has_something_on_top' });
    expect(session.placedAt([7, 5])?.uid).toBe(machine.uid);
    // O balcão da cafeteira não é lugar de cliente em pé; o outro é.
    expect(sv.spots().filter((s) => s.kind === 'standing').map((s) => s.spot)).toEqual([[4, 6]]);
    // No mapa, a cafeteira fica em cima do tampo.
    expect(session.mapData().objects.find((o) => o.id === 'placed.' + machine.uid)?.lift).toBe(content.world.counterLift);
  });
});

describe('enfeites pequenos (orFloor): no balcão ou no chão', () => {
  it('sem balcão livre ainda dá para posicionar; no chão fica sem subir, no balcão sobe até o tampo', () => {
    const { session, state } = openCafe({ counter: false });
    session.receiveItem('item.xmas_mug');
    session.receiveItem('item.xmas_candle');
    // O único balcão tem a cafeteira: sem apoio livre, mas o chão serve.
    expect(session.missingHost('item.xmas_mug')).toBeNull();
    expect(session.missingHost('item.teapot')).toBe('no_free_counter');
    expect(session.place('item.xmas_mug', [3, 7])).toEqual({ ok: true });
    const mug = state.placed.find((p) => p.item === 'item.xmas_mug')!;
    expect(session.mapData().objects.find((o) => o.id === 'placed.' + mug.uid)?.lift).toBeUndefined();
    // Num balcão ocupado, não.
    expect(session.place('item.xmas_candle', [7, 5])).toEqual({ ok: false, reason: 'occupied' });
    // Num balcão livre, vai em cima.
    session.state.money += 100;
    session.buy('item.counter_single');
    expect(session.place('item.counter_single', [4, 5])).toEqual({ ok: true });
    expect(session.place('item.xmas_candle', [4, 5])).toEqual({ ok: true });
    const candle = state.placed.find((p) => p.item === 'item.xmas_candle')!;
    expect(session.mapData().objects.find((o) => o.id === 'placed.' + candle.uid)?.lift).toBe(content.world.counterLift);
  });
});

describe('mudar móvel de lugar', () => {
  function counterWithMachine() {
    const state = newGameState(500, 'map.cafe_main', 9 * 60);
    const session = new GameSession(content, state);
    session.buy('item.counter_single');
    session.place('item.counter_single', [7, 5]);
    session.buy('item.coffee_machine');
    session.place('item.coffee_machine', [7, 5]);
    const counter = state.placed.find((p) => p.item === 'item.counter_single')!;
    const machine = state.placed.find((p) => p.item === 'item.coffee_machine')!;
    return { session, state, counter, machine };
  }

  it('o balcão leva junto a cafeteira e a louça de cima; não passa pela mochila', () => {
    const { session, state, counter, machine } = counterWithMachine();
    state.surfaces.push({ at: [7, 5], item: { kind: 'dirty', vessel: 'mug' } as never });
    expect(session.movingGroup(counter.uid).map((p) => p.item)).toEqual(['item.counter_single', 'item.coffee_machine']);
    expect(session.move(counter.uid, [9, 7])).toEqual({ ok: true });
    expect(counter.at).toEqual([9, 7]);
    expect(machine.at).toEqual([9, 7]);
    expect(state.surfaces[0]!.at).toEqual([9, 7]);
    expect(state.inventory['item.counter_single'] ?? 0).toBe(0);
    // A cafeteira continua no balcão (a mesma peça, o mesmo uid).
    expect(session.service.stationsFor('coffee_machine').map((s) => s.uid)).toContain(machine.uid);
  });

  it('o lugar novo é conferido sem contar a própria peça (pode ir para a célula do lado); parede não', () => {
    const { session, counter } = counterWithMachine();
    expect(session.moveProblem(counter.uid, [8, 5])).toBeNull();
    expect(session.moveProblem(counter.uid, [7, 0])).not.toBeNull();
    expect(session.move(counter.uid, [7, 0]).ok).toBe(false);
    expect(counter.at).toEqual([7, 5]);
  });

  it('só a de cima (cafeteira) vai para outro balcão livre; sem balcão, não', () => {
    const { session, machine } = counterWithMachine();
    expect(session.movingGroup(machine.uid).map((p) => p.item)).toEqual(['item.coffee_machine']);
    expect(session.move(machine.uid, [10, 6])).toEqual({ ok: false, reason: 'needs_counter' });
    session.buy('item.counter_single');
    session.place('item.counter_single', [10, 6]);
    expect(session.move(machine.uid, [10, 6])).toEqual({ ok: true });
  });

  it('guardar na mochila leva os dois; com louça em cima, primeiro tira a louça', () => {
    const { session, state, counter } = counterWithMachine();
    state.surfaces.push({ at: [7, 5], item: { kind: 'dirty', vessel: 'mug' } as never });
    expect(session.storePlaced(counter.uid)).toEqual({ ok: false, reason: 'has_something_on_top' });
    state.surfaces.length = 0;
    expect(session.storePlaced(counter.uid)).toEqual({ ok: true });
    expect(state.placed.filter((p) => !p.uid.startsWith('fx.'))).toHaveLength(0);
    expect(state.inventory['item.counter_single']).toBe(1);
    expect(state.inventory['item.coffee_machine']).toBe(1);
  });
});

describe('avaliação dos clientes (estrelas)', () => {
  const left = (events: { name: EventName; payload: unknown }[]) =>
    events.filter((e) => e.name === 'customer.left').map((e) => e.payload as { happy: boolean; stars?: number; reputation?: number });

  /** Atende o primeiro cliente (café preto) depois de `waitMin` minutos sentado esperando. */
  function serveAfter(waitMin: number, clean: boolean) {
    const { session, sv, state, events } = openCafe({ noChair: true });
    sv.toggleMenu('recipe.black_coffee');
    if (clean) for (const d of session.visibleDirt()) state.cleaned.push(d.id);
    advance(session, 6);
    const c = state.service.customers[0]!;
    c.wantsPremium = false;
    advance(session, waitMin);
    sv.prepare(coffeeMachineUid(session));
    advance(session, 11);
    sv.pickUp([7, 5]);
    expect(sv.serve(c.id)).toEqual({ ok: true });
    advance(session, content.service.consumeMinutes.standing + 1);
    return { session, state, events };
  }

  it('rápido e salão limpo: 5 estrelas; a reputação vem no fim do dia, pela média do dia', () => {
    const { state, events, session } = serveAfter(0, true);
    // A xícara suja que ele deixou conta como sujeira só depois que ele saiu.
    expect(left(events)).toEqual([{ customerId: 'c1', happy: true, stars: 5, reputation: 0 }]);
    expect(state.reputation.value).toBe(0);
    expect(state.stats.today.stars).toEqual([5]);
    expect(session.hallDirt()).toBe(1);
    // Estatísticas do dia: um atendido e as doses do café preto.
    expect(state.stats.today).toMatchObject({ served: 1, gaveUp: 0, doses: content.recipes['recipe.black_coffee']!.ingredients });
  });

  it('esperou muito sentado: perde estrelas; salão sujo também', () => {
    // Metade da paciência esperando e mais o preparo: passa da primeira faixa sentado.
    const slow = left(serveAfter(content.service.patienceMinutes * 0.5, true).events)[0]!;
    expect(slow.stars).toBe(5 - 1);
    const dirty = serveAfter(0, false);
    expect(dirty.session.visibleDirt().length).toBeGreaterThan(0);
    expect(left(dirty.events)[0]!.stars).toBeLessThan(5);
  });

  it('desistiu sentado ou na fila: 2 estrelas e a reputação cai no fim do dia', () => {
    const { session, sv, state, events } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    // Só o lugar em pé: o segundo cliente vai para a fila.
    const chair = state.placed.find((p) => content.items[p.item]?.tags.includes('chair'))!;
    session.pickUp(chair.uid);
    state.reputation.value = 10;
    advance(session, 6);
    state.service.nextCustomerAt = 0;
    advance(session, 1);
    expect(state.service.customers.map((c) => c.stage).sort()).toEqual(['queue', 'waiting']);
    // O sentado desiste; o da fila senta (paciência nova) e desiste depois.
    advance(session, 2 * content.service.patienceMinutes + 3);
    const gaveUp = left(events).filter((e) => !e.happy);
    expect(gaveUp.length).toBeGreaterThanOrEqual(2); // o sentado e o da fila
    expect(gaveUp.every((e) => e.stars === content.service.review.gaveUp)).toBe(true);
    expect(state.stats.today.gaveUp).toBe(gaveUp.length);
    // A reputação cai só no fim do dia, pela média do dia (2 estrelas: -1).
    expect(state.reputation.value).toBe(10);
    session.endDay('home');
    expect(state.reputation.value).toBeLessThan(10);
  });
});

describe('lavar na pia é à mão', () => {
  it('fora da frente da pia a lavagem pausa (a barra fica parada); de volta, só continua com o E, de onde parou', () => {
    const { session, sv, state } = openCafe();
    state.sink.load = { cup: 4, glass: 0, plate: 0 }; // 4 peças x 3 min = 12 min
    state.service.nextCustomerAt = 1e9;
    expect(sv.startWash()).toEqual({ ok: true });
    const cups = state.dishes.cup;
    advance(session, 6);
    const half = sv.washProgress()!;
    expect(half).toBeGreaterThan(0.3);
    // Saiu da pia: 20 minutos depois, nada lavou e a barra não andou.
    sv.setSinkAttended(false);
    expect(sv.sinkPaused()).toBe(true);
    advance(session, 20);
    expect(state.dishes.cup).toBe(cups);
    expect(sv.washProgress()).toBeCloseTo(half, 1);
    // Voltou: parada até o E; com o E, termina no que faltava (uns 6 minutos). A louça conta na pia até ficar limpa.
    sv.setSinkAttended(true);
    expect(sv.sinkPaused()).toBe(true);
    expect(sv.sinkLoad()).toBe(4);
    advance(session, 5);
    expect(sv.washProgress()).toBeCloseTo(half, 1);
    expect(sv.sinkAction()).toBe('resume');
    expect(sv.resumeWash()).toEqual({ ok: true });
    expect(sv.sinkPaused()).toBe(false);
    advance(session, 4);
    expect(state.dishes.cup).toBe(cups);
    advance(session, 4);
    expect(state.dishes.cup).toBe(cups + 4);
    expect(sv.sinkLoad()).toBe(0);
  });
});

describe('vários equipamentos ao alcance', () => {
  it('o que tem trabalho é o que tem cliente esperando um pedido dele (o bule ao lado da cafeteira)', () => {
    const state = newGameState(500, 'map.cafe_main', 10 * 60);
    state.business = 'soft_open';
    state.story.completed.push(...content.story.beats.map((b) => b.id));
    const session = new GameSession(content, state);
    state.placed.push({ uid: 'cm', item: 'item.coffee_machine', at: [3, 4] }, { uid: 'tp', item: 'item.teapot', at: [4, 4] });
    const sv = session.service;
    expect(sv.stationHasWork('cm')).toBe(false);
    expect(sv.stationHasWork('tp')).toBe(false);
    state.service.customers.push({ id: 'c1', look: 0, stage: 'waiting', kind: 'standing', spot: [4, 5], dishAt: [4, 4], recipe: 'recipe.black_tea', until: 99999, favorite: null, wantsPremium: false });
    expect(sv.stationHasWork('tp')).toBe(true);
    expect(sv.stationHasWork('cm')).toBe(false);
  });

  it('sem pedido: diz se é porque nada foi liberado, se não está no cardápio ou se ninguém pediu', () => {
    const state = newGameState(500, 'map.cafe_main', 10 * 60);
    state.business = 'soft_open';
    state.story.completed.push(...content.story.beats.map((b) => b.id));
    const session = new GameSession(content, state);
    state.placed.push({ uid: 'tp', item: 'item.teapot', at: [4, 4] });
    const sv = session.service;
    const tea = content.recipes['recipe.black_tea']!;
    if (sv.recipeStatus(tea.id) === 'locked') expect(sv.prepare('tp')).toEqual({ ok: false, reason: 'equipment_locked' });
    vi.spyOn(sv, 'recipeStatus').mockReturnValue('available');
    state.menu = state.menu.filter((id) => content.recipes[id]?.steps[0]?.equipment !== 'teapot');
    expect(sv.prepare('tp')).toEqual({ ok: false, reason: 'equipment_off_menu' });
    state.menu.push(tea.id);
    expect(sv.prepare('tp')).toEqual({ ok: false, reason: 'nothing_to_prepare' });
    // No cardápio mas sem louça limpa ou sem ingrediente: diz isso, não que ninguém pediu.
    vi.mocked(sv.recipeStatus).mockReturnValue('vessel');
    expect(sv.prepare('tp')).toEqual({ ok: false, reason: 'no_vessel' });
    vi.mocked(sv.recipeStatus).mockReturnValue('ingredients');
    expect(sv.prepare('tp')).toEqual({ ok: false, reason: 'no_ingredients' });
  });
});

describe('soltar louça', () => {
  it('sem permitir o chão (o E), só solta em balcão, mesa ou equipamento', () => {
    const state = newGameState(500, 'map.cafe_main', 10 * 60);
    state.story.completed.push(...content.story.beats.map((b) => b.id));
    const session = new GameSession(content, state);
    const sv = session.service;
    state.hands.push({ kind: 'dirty', vessel: 'cup' });
    const feet: [number, number][] = [[8, 7]];
    expect(sv.canPutDown([8, 6], feet, false)).toBe(false); // chão livre
    expect(sv.putDown([8, 6], feet, false)).toEqual({ ok: false, reason: 'cannot_put_here' });
    expect(state.hands).toHaveLength(1);
    expect(sv.canPutDown([8, 6], feet)).toBe(true); // clicando, o chão vale
    state.placed.push({ uid: 't1', item: 'item.table_round', at: [8, 6] });
    expect(sv.canPutDown([8, 6], feet, false)).toBe(true); // mesa
  });
});


describe('espremedor: suco de fruta fresca, sempre premium', () => {
  /** Café com 15 clientes (o suco de laranja destrancado), um equipamento de suco num balcão e polpa, fruta e açúcar. */
  function juiceBar(equipment: 'item.blender' | 'item.juicer') {
    const ctx = openCafe({ served: 30 });
    const { session, state, sv } = ctx;
    state.money = 2000;
    expect(session.buy(equipment)).toEqual({ ok: true });
    expect(session.place(equipment, [4, 5])).toEqual({ ok: true });
    for (const id of ['item.pulp_orange', 'item.orange', 'item.sugar']) session.buy(id);
    sv.storeInPantry();
    sv.toggleMenu('recipe.orange_juice');
    const uid = state.placed.find((p) => p.item === equipment)!.uid;
    return { ...ctx, uid };
  }

  it('o espremedor aparece no Market junto com o suco', () => {
    expect(openCafe().session.itemUnlocked('item.juicer')).toBe(false);
    expect(openCafe({ served: 30 }).session.itemUnlocked('item.juicer')).toBe(true);
  });

  it('no liquidificador o suco usa a polpa e sai simples', () => {
    const { sv, state, uid } = juiceBar('item.blender');
    expect(sv.recipeStatus('recipe.orange_juice')).toBe('available');
    const orange = sv.doses('item.orange');
    expect(sv.prepare(uid, 'recipe.orange_juice')).toEqual({ ok: true });
    expect(state.service.preps.at(-1)).toMatchObject({ recipe: 'recipe.orange_juice', quality: 'simple' });
    expect(sv.doses('item.orange')).toBe(orange);
  });

  it('no espremedor o suco usa a fruta fresca e sai premium', () => {
    const { sv, state, uid } = juiceBar('item.juicer');
    expect(sv.recipeStatus('recipe.orange_juice')).toBe('available');
    expect(sv.missingEquipment('recipe.orange_juice')).toBeUndefined();
    const pulp = sv.doses('item.pulp_orange');
    const orange = sv.doses('item.orange');
    expect(sv.prepare(uid, 'recipe.orange_juice')).toEqual({ ok: true });
    expect(state.service.preps.at(-1)).toMatchObject({ recipe: 'recipe.orange_juice', quality: 'premium' });
    expect(sv.doses('item.orange')).toBe(orange - 1);
    expect(sv.doses('item.pulp_orange')).toBe(pulp);
  });

  it('só com o espremedor e sem fruta: falta ingrediente', () => {
    const { sv, state } = juiceBar('item.juicer');
    delete state.pantry['item.orange'];
    delete state.pantryOpen['item.orange'];
    expect(sv.recipeStatus('recipe.orange_juice')).toBe('ingredients');
  });
});

describe('a fama traz gente (reputationArrival)', () => {
  /** Clientes que chegam num dia inteiro de café inaugurado, com a reputação dada (a fila não lota: muita louça). */
  function arrivalsInADay(reputation: number, day: number): number {
    const { session, sv, state } = openCafe({ day });
    state.business = 'inaugurated';
    state.reputation.value = reputation;
    for (let i = 0; i < 6; i++) session.receiveItem('item.dishes_set');
    sv.toggleMenu('recipe.black_coffee');
    // Ninguém fica: quem chega some na hora (só contamos as chegadas).
    let arrived = 0;
    session.bus.on('customer.arrived', () => arrived++);
    for (let m = 0; m < 8 * 60; m++) {
      advance(session, 1);
      state.service.customers = [];
    }
    return arrived;
  }

  it('o fator segue a maior faixa alcançada: 1 no começo, menor com a fama', () => {
    const { sv, state } = openCafe();
    const bands = content.service.reputationArrival!;
    for (const b of bands) {
      state.reputation.value = b.at;
      expect(sv.reputationArrivalFactor()).toBe(b.factor);
    }
    state.reputation.value = 0;
    expect(sv.reputationArrivalFactor()).toBe(1);
  });

  it('com a reputação lá em cima, chegam bem mais clientes no dia que no começo', () => {
    let low = 0, high = 0;
    for (const day of [31, 32, 33, 34]) {
      low += arrivalsInADay(0, day);
      high += arrivalsInADay(85, day);
    }
    if (process.env.SHOW_ARRIVALS) console.log("chegadas em 4 dias", { low, high });
    expect(high).toBeGreaterThan(low * 1.6);
    // Simula 8 dias inteiros (uns 2 s sozinho): com a suíte toda junto passava dos 5 s às vezes.
  }, 30_000);
});

describe('clientes: sem a mesma pessoa duas vezes no café', () => {
  it('quem chega tem um visual que ninguém no café está usando (repete só com todos já lá dentro)', () => {
    const { session, sv, state } = openCafe();
    sv.toggleMenu('recipe.black_coffee');
    const looks = session.content.service.customerLooks.length;
    for (let i = 0; i < 40 && state.service.customers.length < Math.min(looks, 6); i++) advance(session, 6);
    const now = state.service.customers.map((c) => c.look);
    expect(now.length).toBeGreaterThan(1);
    expect(new Set(now).size).toBe(now.length);
  });
});

describe('gatos perto do cliente (decisão 310)', () => {
  /** Um gato no café com o bem-estar pedido, na célula ao lado do lugar do cliente (ou longe). */
  function withCat(mood: 'happy' | 'sad' | 'none', far = false) {
    const ctx = openCafe();
    const { session, sv, state } = ctx;
    sv.toggleMenu('recipe.black_coffee');
    advance(session, 6);
    const c = state.service.customers.find((x) => x.stage === 'waiting')!;
    if (mood !== 'none') {
      const good = mood === 'happy';
      state.cats['cat.qa'] = { sheltered: true, name: 'Qa', map: 'map.cafe_main', shelteredOn: 1, health: good ? 100 : 20, sickness: null, happiness: good ? 100 : 10, hygiene: good ? 100 : 10 };
      state.relationships['player|cat.qa'] = good ? 1000 : 0;
      const cell: [number, number] = far ? [c.spot[0] + 8, c.spot[1]] : [c.spot[0], c.spot[1] + 1];
      session.setCatLocator(() => [{ id: 'cat.qa', cell }]);
    }
    return { ...ctx, c };
  }

  it('bem-estar: metade corações, metade as barras', () => {
    const { session } = withCat('happy');
    expect(session.catWellbeing('cat.qa')).toBe(100);
    const { session: s2 } = withCat('sad');
    expect(s2.catWellbeing('cat.qa')).toBeLessThan(content.service.catBonus!.sadBelow);
  });

  it('gato feliz perto: a espera dura mais e a gorjeta sobe; mal cuidado perto: dura menos; longe não conta', () => {
    const shift = (mood: 'happy' | 'sad' | 'none', far = false) => {
      const { session, c } = withCat(mood, far);
      const before = c.until;
      advance(session, 10);
      return c.until - before;
    };
    expect(shift('none')).toBe(0);
    expect(shift('happy')).toBeGreaterThan(0);
    expect(shift('sad')).toBeLessThan(0);
    expect(shift('happy', true)).toBe(0);
  });

  it('gorjeta: gato feliz perto multiplica e avisa (catTip)', () => {
    const tipWith = (mood: 'happy' | 'none') => {
      const { session, sv, events, c } = withCat(mood);
      c.wantsPremium = false; // o sorteio de quem só dá gorjeta no premium não entra aqui
      sv.prepare(coffeeMachineUid(session));
      advance(session, 11);
      sv.pickUp([7, 5]);
      sv.serve(c.id);
      return events.filter((e) => e.name === 'customer.served').at(-1)!.payload as { tip: number; catTip?: boolean };
    };
    const plain = tipWith('none');
    const cat = tipWith('happy');
    expect(plain.catTip).toBeUndefined();
    expect(cat.catTip).toBe(true);
    expect(cat.tip).toBeGreaterThan(plain.tip);
  });
});
