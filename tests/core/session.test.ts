import { describe, expect, it } from 'vitest';
import type { EventName } from '../../src/core/events';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { doorAt } from '../../src/core/map';
import { loadContent } from './content';
import { learnRecipes } from './learn';

const content = loadContent();
/** Com as etapas do Market aos poucos: a história do começo tem que conseguir comprar o que cada meta pede. */
const storyContent = loadContent({ marketStages: true });

function newSession(withCat = true, c = content) {
  const state = newGameState(c.economy.startingMoney);
  // A maioria dos testes compra itens de gato: libera direto (o fluxo do gato tem testes próprios).
  if (withCat) state.flags['has.cat'] = true;
  // A árvore de gato (o móvel grande dos testes) vem com o selo de 3 gatos.
  state.milestones.reached['milestone.cats_3'] = 1;
  // A vassoura da corretora (o roteiro não roda nos testes): já entra ativa no primeiro espaço da barra.
  state.inventory['item.broom'] = 1;
  const session = new GameSession(c, state);
  const events: { name: EventName; payload: unknown }[] = [];
  session.bus.onAny((name, payload) => events.push({ name, payload }));
  return { session, events, dialogues: () => events.filter((e) => e.name === 'dialogue.requested').map((e) => e.payload) };
}

/** Limpa toda a sujeira que sai com faxina (sem checar distância). */
function cleanAll(session: GameSession) {
  for (const d of session.visibleDirt().filter((x) => !x.clearedBy)) expect(session.clean(d.id)).toEqual({ ok: true });
}

/** Começa um jogo novo: a cena dos pensamentos e depois a rua. */
function startOnStreet(session: GameSession) {
  session.start(true);
  session.finishCutscene('cs.prologue_thoughts');
}

/** O que o roteiro da corretora faz na sessão: entra no café, entrega a chave e termina. */
function realtorTour(session: GameSession) {
  session.enter('map.cafe_main');
  session.receiveItem('item.key_bakery');
  session.finishScript('scr.realtor_tour');
}

/** Começa um jogo novo (na rua), a corretora mostra o café, faxina e o gatinho (com nome). */
function startInCafe(session: GameSession) {
  startOnStreet(session);
  realtorTour(session);
  cleanAll(session);
  session.finishCutscene('cs.meow_door');
  expect(session.nameCat('cat.first_stray', 'Botinhas')).toEqual({ ok: true });
}

/** Do gatinho com nome até o fim do prólogo: tigelas, ração, alimentar, cartão final (dia 2). */
function finishPrologue(session: GameSession) {
  buyAndPlace(session, 'item.water_bowl', [13, 9]);
  expect(session.buy('item.cat_food_basic')).toEqual({ ok: true });
  buyAndPlace(session, 'item.food_bowl', [14, 9]);
  const bowl = session.bowlNear([[14, 8]])!;
  expect(session.selectHotbarItem('item.cat_food_basic')).toBe(true);
  expect(session.feedFromBowl(bowl)).toEqual({ ok: true });
  session.selectHotbarItem('item.broom'); // de volta à vassoura (varrer e pedidos)
  session.finishCutscene('cs.prologue_end');
}

/**
 * Dia 2: o cocô no salão (recolhe com a vassoura), a fala da "esquecida" e o cantinho do gato:
 * caixa de areia e caminha.
 */
/** Compra areia e enche a caixa. */
function fillLitter(session: GameSession) {
  expect(session.buy('item.cat_litter')).toEqual({ ok: true });
  session.selectHotbarItem('item.cat_litter');
  expect(session.refillLitter(session.state.placed.find((p) => p.item === 'item.litter_box')!.uid)).toEqual({ ok: true });
  session.selectHotbarItem('item.broom');
}

function warmCorner(session: GameSession) {
  session.enter('map.cafe_main');
  expect(session.clean('dirt.cat_poop')).toEqual({ ok: true });
  buyAndPlace(session, 'item.litter_box', [11, 9]);
  fillLitter(session);
  buyAndPlace(session, 'item.cat_bed', [12, 9]);
  session.tickClock(1 / content.dayNight.minutesPerSecond);
}

/** Aceita um pedido da vila e faz todos os pontos, passo a passo. */
function doJob(session: GameSession, jobId: string) {
  expect(session.acceptJob(jobId)).toEqual({ ok: true });
  const job = content.jobs[jobId]!;
  for (const step of job.steps) for (const p of step.points) expect(session.doJobPoint(p)).toEqual({ ok: true });
  expect(session.activeJobs()).toEqual([]);
}

/** Compra e posiciona; falha o teste se algo der errado. */
function buyAndPlace(session: GameSession, itemId: string, at: [number, number]) {
  expect(session.buy(itemId)).toEqual({ ok: true });
  expect(session.place(itemId, at)).toEqual({ ok: true });
}

describe('começo da história', () => {
  it('um jogo novo abre com a cena dos pensamentos; a rua e a fala vêm depois dela', () => {
    const { session, dialogues, events } = newSession(true, storyContent);
    session.start(true);
    expect(events.filter((e) => e.name === 'cutscene.requested').map((e) => e.payload)).toEqual([{ cutsceneId: 'cs.prologue_thoughts' }]);
    expect(dialogues()).toEqual([]);
    expect(session.goals()).toEqual([]);
    session.finishCutscene('cs.prologue_thoughts');
    expect(session.state.flags['seen.cs.prologue_thoughts']).toBe(true);
    expect(dialogues()).toEqual([{ dialogueId: 'dlg.intro' }]);
  });

  it('um jogo novo começa na rua: a fala de chegada e, em seguida, o roteiro da corretora', () => {
    const { session, dialogues, events } = newSession(true, storyContent);
    startOnStreet(session);
    expect(session.location()).toBe('map.street');
    expect(session.atHome()).toBe(false);
    expect(session.state.money).toBe(150);
    expect(dialogues()).toEqual([{ dialogueId: 'dlg.intro' }]);
    expect(events.filter((e) => e.name === 'script.requested').map((e) => e.payload)).toEqual([{ scriptId: 'scr.realtor_tour' }]);
    expect(session.state.flags['bought.old_bakery']).toBeUndefined(); // só compra lá dentro
    expect(session.state.inventory['item.key_bakery']).toBeUndefined();
  });

  it('a corretora leva para dentro e entrega a chave; depois vem o interior e a faxina', () => {
    const { session, dialogues, events } = newSession(true, storyContent);
    startOnStreet(session);
    realtorTour(session);
    expect(session.atHome()).toBe(true);
    expect(session.state.visited).toEqual(['map.street', 'map.cafe_main']);
    expect(events.some((e) => e.name === 'map.entered')).toBe(true);
    expect(session.state.flags['received.item.key_bakery']).toBe(true); // a chave não fica na mochila
    expect(session.state.inventory['item.key_bakery']).toBeUndefined();
    expect(session.state.flags['bought.old_bakery']).toBe(true);
    expect(session.state.flags['seen.scr.realtor_tour']).toBe(true);
    expect(dialogues()).toEqual([{ dialogueId: 'dlg.intro' }, { dialogueId: 'dlg.inside' }]);
    expect(session.goals().map((g) => g.title)).toEqual(['Uma boa faxina']);
    // A primeira meta liga a lição do subconsciente; abriu uma vez, não volta.
    expect(session.lessonOn('goals')).toBe(true);
    session.lessonDone('goals');
    expect(session.lessonOn('goals')).toBe(false);
    // Sair e voltar não repete a fala.
    session.enter('map.street');
    session.enter('map.cafe_main');
    expect(dialogues()).toHaveLength(2);
  });

  it('cada mapa tem os seus dados; só o café leva móveis e reforma', () => {
    const { session } = newSession();
    startInCafe(session);
    buyAndPlace(session, 'item.cat_bed', [12, 9]);
    expect(session.mapData('map.street').objects.some((o) => o.tile === 'cat_bed')).toBe(false);
    expect(session.mapData().objects.some((o) => o.tile === 'cat_bed')).toBe(true);
    expect(() => session.enter('map.lua')).toThrow(/desconhecido/);
  });

  it('o prólogo inteiro dá para fazer com o dinheiro inicial', () => {
    const { session, dialogues } = newSession(true, storyContent);
    startInCafe(session);

    // Água e comida: tigela de água, ração do mercado, tigela de ração.
    buyAndPlace(session, 'item.water_bowl', [13, 9]);
    expect(session.goals()[0]!.steps.map((s) => s.done)).toEqual([true, false, false]);
    expect(session.buy('item.cat_food_basic')).toEqual({ ok: true });
    buyAndPlace(session, 'item.food_bowl', [14, 9]);
    expect(session.goals().map((g) => g.title)).toEqual(['Hora de comer']);
    // Alimentar: só com a ração ativa na barra (sem ela, o E pede para escolher). Pontinhos de afeto, cartão final e fim do dia.
    expect(session.feedFromBowl(session.bowlNear([[14, 8]])!)).toEqual({ ok: false, reason: 'needs_food' });
    expect(session.selectHotbarItem('item.cat_food_basic')).toBe(true);
    expect(session.feedFromBowl(session.bowlNear([[14, 8]])!)).toEqual({ ok: true });
    expect(session.state.relationships['player|cat.first_stray']).toBe(content.relationships.feedPoints);
    session.finishCutscene('cs.prologue_end');
    expect(session.state.day).toBe(2);
    expect(session.state.flags['prologue.done']).toBe(true);
    expect(dialogues().map((d) => (d as { dialogueId: string }).dialogueId)).toEqual([
      'dlg.intro',
      'dlg.inside',
      'dlg.cleaned',
      'dlg.cat_named',
      'dlg.ready_to_feed',
      'dlg.first_meal',
    ]);
  });

  it('os primeiros dias: uma quest por vez, dinheiro com pedidos, Dona Neusa pela cafeteira, Gabi pelas mesas', () => {
    const { session, events } = newSession(true, storyContent);
    startInCafe(session);
    finishPrologue(session);
    const titles = () => session.goals().map((g) => g.title);
    const scripts = () => events.filter((e) => e.name === 'script.requested').map((e) => (e.payload as { scriptId: string }).scriptId);
    const cutscenes = () => events.filter((e) => e.name === 'cutscene.requested').map((e) => (e.payload as { cutsceneId: string }).cutsceneId);

    // Dia 2: no café, o cocô no salão; recolhido, o cantinho (caixa de areia e caminha). Uma quest por vez.
    session.enter('map.cafe_main');
    expect(titles()).toEqual(['Que cheiro é esse?']);
    expect(session.clean('dirt.cat_poop')).toEqual({ ok: true });
    expect(events).toContainEqual({ name: 'dialogue.requested', payload: { dialogueId: 'dlg.forgot_litter' } });
    expect(titles()).toEqual(['Tudo que um gatinho precisa']);
    buyAndPlace(session, 'item.cat_bed', [12, 9]);
    expect(titles()).toEqual(['Tudo que um gatinho precisa']);
    buyAndPlace(session, 'item.litter_box', [11, 9]);
    // A caixa vem vazia: a compra da areia é o passo logo depois dela.
    expect(session.state.placed.find((p) => p.item === 'item.litter_box')!.refilledOn).toBeUndefined();
    expect(session.goals()[0]!.steps.map((s) => [s.text, s.done])).toEqual([['Encomende uma caixa de areia', true], ['Compre areia e encha a caixa', false], ['Encomende uma caminha', true]]);
    fillLitter(session);
    session.tickClock(1 / content.dayNight.minutesPerSecond);
    expect(titles()).toEqual(['Uma cafeteira']);
    // A cafeteira e o balcão não cabem no dinheiro: precisa dos pedidos da vila.
    expect(session.state.money).toBeLessThan(205);
    expect(session.buy('item.coffee_machine')).toEqual({ ok: false, reason: 'no_money' });
    for (const job of ['job.market_shelves', 'job.clear_snow', 'job.delivery', 'job.flyers', 'job.market_crates', 'job.parcel_house_a']) doJob(session, job);
    expect(session.state.money).toBeGreaterThanOrEqual(205);
    expect(session.goals()[0]!.steps.map((s) => s.done)).toEqual([true, false, false, false]);
    // Comprar não basta: a Dona Neusa só vem com a cafeteira montada em cima do balcão.
    expect(session.buy('item.coffee_machine')).toEqual({ ok: true });
    expect(session.buy('item.counter_single')).toEqual({ ok: true });
    expect(session.goals()[0]!.steps.map((s) => s.done)).toEqual([true, true, true, false]);
    expect(scripts()).not.toContain('scr.neusa_visit');
    expect(session.place('item.counter_single', [7, 5])).toEqual({ ok: true });
    expect(scripts()).not.toContain('scr.neusa_visit');
    expect(session.place('item.coffee_machine', [7, 5])).toEqual({ ok: true });
    // Montou: a fala da cafeteira e a Dona Neusa (e o pintor).
    expect(events.some((e) => e.name === 'dialogue.requested' && (e.payload as { dialogueId: string }).dialogueId === 'dlg.coffee_ready')).toBe(true);
    expect(scripts()).toContain('scr.neusa_visit');
    expect(session.painterUnlocked()).toBe(true);
    // A meta das mesas já no mesmo dia (decisão 293: antes só no dia seguinte, e ela ficava sem saber o que fazer).
    expect(titles()).toEqual(['Mesa e cadeira']);
    session.endDay('home');
    expect(titles()).toEqual(['Mesa e cadeira']);
    // Dia 3: comprar a mesa e a cadeira faz a Gabi ligar (ela já está com dinheiro dos pedidos).
    for (const job of ['job.market_shelves', 'job.clear_snow', 'job.delivery', 'job.flyers']) doJob(session, job);
    session.state.time = 9 * 60;
    expect(session.buy('item.table_round')).toEqual({ ok: true });
    expect(cutscenes()).not.toContain('cs.gabi_call');
    expect(session.buy('item.chair_front')).toEqual({ ok: true });
    expect(cutscenes()).toContain('cs.gabi_call');
    session.finishCutscene('cs.gabi_call');
    // Espera com hora marcada: a meta diz a hora e conclui sozinha pelo relógio, em qualquer lugar.
    expect(titles()).toEqual(['A visita da Gabi']);
    expect(session.timerClock('gabi.arrival')).toBe(9 * 60 + 90);
    expect(session.waitTarget()).toBeDefined();
    session.enter('map.market');
    session.tickClock(89 / content.dayNight.minutesPerSecond);
    expect(scripts()).not.toContain('scr.gabi_visit');
    session.tickClock(2 / content.dayNight.minutesPerSecond);
    expect(scripts()).toContain('scr.gabi_visit');
    expect(session.waitTarget()).toBeUndefined();
    // Durante a visita, nada novo aparece.
    expect(titles()).toEqual([]);
    session.finishScript('scr.gabi_visit');
    // Sem a meta das cadeiras (a cadeira já veio com a mesa): montar as duas só dá a fala, sem evento.
    expect(titles()).not.toContain('Cadeiras');
    const before = events.length;
    session.state.inventory['item.table_round'] = 1;
    expect(session.place('item.table_round', [4, 8])).toEqual({ ok: true });
    session.state.inventory['item.chair_front'] = 1;
    expect(session.place('item.chair_front', [3, 8])).toEqual({ ok: true });
    expect(events.slice(before).some((e) => e.name === 'dialogue.requested' && (e.payload as { dialogueId: string }).dialogueId === 'dlg.chairs_done')).toBe(true);
    expect(events.slice(before).some((e) => e.name === 'script.requested' || e.name === 'cutscene.requested')).toBe(false);
  });

  it('a Gabi não liga de noite: se as mesas forem compradas tarde, liga na manhã seguinte', () => {
    const { session, events } = newSession(true, storyContent);
    startInCafe(session);
    finishPrologue(session);
    warmCorner(session);
    session.addMoney(1000, 'test');
    session.buy('item.coffee_machine');
    session.buy('item.counter_single');
    session.place('item.counter_single', [7, 5]);
    session.place('item.coffee_machine', [7, 5]);
    session.endDay('home');
    session.state.time = 20 * 60;
    session.buy('item.table_round');
    session.buy('item.chair_front');
    const called = () => events.some((e) => e.name === 'cutscene.requested' && (e.payload as { cutsceneId: string }).cutsceneId === 'cs.gabi_call');
    expect(called()).toBe(false);
    session.endDay('home');
    session.tickClock(16 / content.dayNight.minutesPerSecond);
    expect(called()).toBe(true);
  });

  it('recolher um móvel não desfaz um marco concluído', () => {
    const { session } = newSession();
    startInCafe(session);
    finishPrologue(session);
    warmCorner(session);
    buyAndPlace(session, 'item.cushion_pink', [10, 9]);
    const bed = session.state.placed.find((p) => p.item === 'item.cat_bed')!;
    expect(session.pickUp(bed.uid)).toEqual({ ok: true });
    expect(session.state.story.completed).toContain('story.warm_corner');
  });
});

describe('o cocô do dia 2', () => {
  it('aparece enquanto a meta dele não for cumprida, mesmo em save que já passou da caminha', () => {
    const { session } = newSession();
    startInCafe(session);
    finishPrologue(session);
    session.state.story.completed.push('story.warm_corner'); // save antigo: caminha já posta
    session.state.day = 5;
    session.enter('map.cafe_main');
    expect(session.goals().map((g) => g.title)).toEqual(['Que cheiro é esse?']);
    expect(session.visibleDirt().some((d) => d.id === 'dirt.cat_poop')).toBe(true);
  });

  it('com um móvel na célula, vai para a célula livre mais próxima', () => {
    const { session } = newSession();
    startInCafe(session);
    finishPrologue(session);
    session.enter('map.cafe_main');
    const spot = content.map.dirt!.find((d) => d.id === 'dirt.cat_poop')!.at;
    buyAndPlace(session, 'item.cushion_pink', [spot[0], spot[1]]);
    const poop = session.visibleDirt().find((d) => d.id === 'dirt.cat_poop')!;
    expect(poop.at).not.toEqual(spot);
    expect(Math.max(Math.abs(poop.at[0] - spot[0]), Math.abs(poop.at[1] - spot[1]))).toBe(1);
    expect(session.dirtAt(poop.at)?.id).toBe('dirt.cat_poop');
  });
});

describe('dinheiro e inventário', () => {
  it('comprar desconta o preço e vai para o inventário', () => {
    const { session, events } = newSession();
    session.start(true);
    events.length = 0;
    expect(session.buy('item.cat_bed')).toEqual({ ok: true });
    expect(session.state.money).toBe(125);
    expect(session.state.inventory).toEqual({ 'item.broom': 1, 'item.cat_bed': 1 });
    expect(events.map((e) => e.name)).toEqual(['money.changed', 'item.bought']);
  });

  it('não compra sem dinheiro suficiente', () => {
    const { session } = newSession();
    expect(session.buy('item.cat_tree')).toEqual({ ok: false, reason: 'no_money' });
    expect(session.state.money).toBe(150);
  });

  it('não compra item desconhecido', () => {
    expect(newSession().session.buy('item.dragon')).toEqual({ ok: false, reason: 'unknown_item' });
  });

  it('só posiciona o que está no inventário', () => {
    const { session } = newSession();
    expect(session.place('item.cat_bed', [12, 9])).toEqual({ ok: false, reason: 'not_in_inventory' });
  });

  it('recolher devolve ao inventário e o uid não é reaproveitado', () => {
    const { session } = newSession();
    buyAndPlace(session, 'item.cactus', [10, 8]);
    expect(session.state.placed.filter((p) => !p.uid.startsWith('fx.'))[0]!.uid).toBe('p1');
    expect(session.pickUp('p1')).toEqual({ ok: true });
    expect(session.state.inventory).toEqual({ 'item.broom': 1, 'item.cactus': 1 });
    expect(session.place('item.cactus', [10, 8])).toEqual({ ok: true });
    expect(session.state.placed.filter((p) => !p.uid.startsWith('fx.'))[0]!.uid).toBe('p2');
  });

  it('acha o móvel da jogadora pela célula, inclusive nas células de cima de peças altas', () => {
    const { session } = newSession();
    session.state.money = 1000;
    buyAndPlace(session, 'item.cat_tree', [12, 6]); // ocupa (12..13, 6..8)
    expect(session.placedAt([13, 6])?.item).toBe('item.cat_tree');
    expect(session.placedAt([11, 6])).toBeUndefined();
    expect(session.pickUp('nao-existe')).toEqual({ ok: false, reason: 'not_found' });
  });
});

describe('pintor (reforma)', () => {
  /** Sessão com o pintor já apresentado pela Dona Neusa. */
  function painterSession() {
    const s = newSession();
    s.session.state.flags['painter.available'] = true;
    return s;
  }

  it('fica bloqueado até a Dona Neusa indicar o pintor', () => {
    const { session } = newSession();
    expect(session.painterUnlocked()).toBe(false);
    expect(session.quoteRepair('inside')).toEqual({ ok: false, reason: 'locked' });
    expect(session.state.money).toBe(150);
  });

  it('a visita da Dona Neusa (pela cafeteira) libera o pintor', () => {
    const { session } = newSession();
    startInCafe(session);
    finishPrologue(session);
    warmCorner(session);
    expect(session.painterUnlocked()).toBe(false);
    session.addMoney(500, 'test');
    session.buy('item.coffee_machine');
    expect(session.painterUnlocked()).toBe(false); // comprada não basta: precisa montar no balcão
    session.buy('item.counter_single');
    session.place('item.counter_single', [7, 5]);
    session.place('item.coffee_machine', [7, 5]);
    expect(session.painterUnlocked()).toBe(true);
  });

  it('acabamento da superfície muda o mapa; outra superfície não muda (as obras em si: construction.test.ts)', () => {
    const { session } = painterSession();
    session.start(true);
    expect(session.mapData().legend.M).toBe('floor_concrete_old');
    session.state.finishes['surface.hall_floor'] = 'finish.wood_planks';
    expect(session.mapData().legend.M).toBe('floor_wood_b');
    expect(session.mapData().legend.X).toBe('floor_concrete_old');
  });

  it('recusa troca de acabamento que não serve na superfície', () => {
    const { session } = painterSession();
    session.state.construction.repaired = ['inside', 'outside'];
    expect(session.quoteFinish('surface.hall_floor', 'finish.wallpaper_mint', [9, 6], [10, 7])).toEqual({ ok: false, reason: 'wrong_surface' });
    expect(session.quoteFinish('surface.roof', 'finish.wood_planks', [9, 6], [10, 7])).toEqual({ ok: false, reason: 'wrong_surface' });
    session.state.money = 1;
    expect(session.quoteFinish('surface.hall_floor', 'finish.wood_planks', [9, 6], [10, 7])).toEqual({ ok: false, reason: 'no_money' });
  });

  it('móveis continuam no lugar depois da reforma', () => {
    const { session } = painterSession();
    buyAndPlace(session, 'item.cat_bed', [12, 9]);
    session.state.finishes['surface.hall_floor'] = 'finish.tile_mint';
    expect(session.mapData().objects.some((o) => o.tile === 'cat_bed')).toBe(true);
  });
});

describe('devolução', () => {
  it('devolve item da bolsa com reembolso total (refundRate 1)', () => {
    const { session, events } = newSession();
    session.buy('item.sofa');
    events.length = 0;
    expect(session.state.money).toBe(30);
    expect(session.refund('item.sofa')).toEqual({ ok: true });
    expect(session.state.money).toBe(150);
    expect(session.state.inventory).toEqual({ 'item.broom': 1 });
    expect(events.map((e) => e.name)).toEqual(['money.changed', 'item.refunded']);
  });

  it('só devolve o que está na bolsa (móvel posicionado precisa ser recolhido antes)', () => {
    const { session } = newSession();
    buyAndPlace(session, 'item.cactus', [10, 8]);
    expect(session.refund('item.cactus')).toEqual({ ok: false, reason: 'not_in_inventory' });
    session.pickUp(session.state.placed.filter((p) => !p.uid.startsWith('fx.'))[0]!.uid);
    expect(session.refund('item.cactus')).toEqual({ ok: true });
    expect(session.state.money).toBe(150);
  });

  it('presente não se devolve: só o que foi comprado (e só quantos foram comprados)', () => {
    const { session } = newSession();
    session.receiveItem('item.paw_rug'); // presente de selo
    expect(session.refundable('item.paw_rug')).toBe(false);
    expect(session.refund('item.paw_rug')).toEqual({ ok: false, reason: 'not_refundable' });
    // Um comprado e um ganho do mesmo item: devolve um só.
    session.buy('item.cactus');
    session.receiveItem('item.cactus');
    expect(session.refund('item.cactus')).toEqual({ ok: true });
    expect(session.state.inventory['item.cactus']).toBe(1);
    expect(session.refund('item.cactus')).toEqual({ ok: false, reason: 'not_refundable' });
  });

  it('save de antes do registro de compras: devolve como antes', () => {
    const { session } = newSession();
    delete session.state.bought;
    session.receiveItem('item.paw_rug');
    expect(session.refund('item.paw_rug')).toEqual({ ok: true });
  });
});

describe('faxina', () => {
  it('limpar as teias e o chão conclui a faxina e libera o cantinho quente', () => {
    const { session, dialogues } = newSession();
    startOnStreet(session);
    realtorTour(session);
    const webs = session.visibleDirt().filter((d) => d.tags.includes('web'));
    webs.forEach((d) => session.clean(d.id));
    expect(session.goals()[0]!.steps.map((s) => s.done)).toEqual([true, false, false]);
    cleanAll(session);
    expect(dialogues().at(-1)).toEqual({ dialogueId: 'dlg.cleaned' });
    expect(session.goals().map((g) => g.title)).toEqual(['Esse miado...']);
  });

  it('precisa estar perto (até 2 células) e não limpa duas vezes', () => {
    const { session } = newSession();
    const bucket = 'dirt.leak_bucket'; // em (8, 5)
    expect(session.clean(bucket, [[8, 9]])).toEqual({ ok: false, reason: 'too_far' });
    expect(session.clean(bucket, [[9, 7]])).toEqual({ ok: true });
    expect(session.clean(bucket, [[9, 7]])).toEqual({ ok: false, reason: 'not_found' });
    expect(session.dirtAt([8, 5])).toBeUndefined();
  });

  it('o balde da goteira sai com a mão livre; a poeira continua pedindo a vassoura', () => {
    const { session } = newSession();
    session.selectHotbarSlot(-1); // a mão livre
    expect(session.activeItem()).toBeNull();
    expect(session.clean('dirt.dust_a')).toEqual({ ok: false, reason: 'needs_broom' });
    expect(session.clean('dirt.leak_bucket', [[9, 7]])).toEqual({ ok: true });
    expect(session.dirtAt([8, 5])).toBeUndefined();
  });

  it('E com a vassoura: a sujeira mais perto dos pés (até 2 células), sem manchas da reforma', () => {
    const { session } = newSession();
    const near = session.dirtNear([[9, 7]]);
    expect(near).toBeDefined();
    expect(near!.clearedBy).toBeFalsy();
    expect(session.cleanProblem(near!.id, [[9, 7]])).not.toBe('too_far');
    // A mais perto vence: em cima da sujeira, é ela.
    const dust = session.visibleDirt().find((d) => d.id === 'dirt.dust_hall')!;
    expect(session.dirtNear([dust.at])?.id).toBe('dirt.dust_hall');
    cleanAll(session);
    expect(session.dirtNear([[9, 7]])).toBeUndefined();
  });

  it('manchas e rachaduras não saem com faxina; somem com a reforma', () => {
    const { session } = newSession();
    expect(session.clean('dirt.stain_water')).toEqual({ ok: false, reason: 'needs_repair' });
    expect(session.dirtAt([4, 1])?.id).toBe('dirt.stain_water');
    session.state.finishes['surface.wallpaper'] = 'finish.wallpaper_mint'; // o reparo interno faz isso em todas
    expect(session.visibleDirt().some((d) => d.clearedBy === 'surface.wallpaper')).toBe(false);
    expect(session.visibleDirt().some((d) => d.clearedBy === 'surface.hall_floor')).toBe(true);
  });

  it('a sujeira limpa some do mapa desenhado', () => {
    const { session } = newSession();
    const before = session.mapData().dirt!.length;
    session.clean('dirt.papers');
    expect(session.mapData().dirt!.length).toBe(before - 1);
  });

  it('saves antigos ("*") já vêm com a faxina feita, mas as manchas continuam', () => {
    const { session } = newSession();
    session.state.cleaned = ['*'];
    expect(session.visibleDirt().every((d) => d.clearedBy)).toBe(true);
  });
});

describe('chave e portas', () => {
  const streetDoor = () => content.maps['map.street']!.doors!.find((d) => d.id === 'door.cafe')!;

  it('a porta da padaria fica trancada até a corretora entregar a chave', () => {
    const { session, dialogues } = newSession();
    session.start(true);
    expect(session.canUseDoor(streetDoor())).toBe(false);
    session.doorLocked(streetDoor());
    expect(dialogues()).toEqual([{ dialogueId: 'dlg.door_locked_bakery' }]);

    session.finishCutscene('cs.prologue_thoughts'); // chegada
    expect(session.state.inventory['item.key_bakery']).toBeUndefined();
    realtorTour(session); // a corretora entrega a chave
    expect(session.state.flags['received.item.key_bakery']).toBe(true); // a chave não fica na mochila
    expect(session.state.inventory['item.key_bakery']).toBeUndefined();
    expect(session.canUseDoor(streetDoor())).toBe(true);
  });

  it('a chave não se compra nem se devolve', () => {
    const { session } = newSession();
    startOnStreet(session);
    expect(session.buy('item.key_bakery')).toEqual({ ok: false, reason: 'unknown_item' });
    expect(session.refund('item.key_bakery')).toEqual({ ok: false, reason: 'unknown_item' });
    expect(session.state.money).toBe(150);
  });

  it('porta sem requisito está sempre aberta', () => {
    const { session } = newSession();
    const inside = content.map.doors!.find((d) => d.id === 'door.street')!;
    expect(session.canUseDoor(inside)).toBe(true);
  });
});

describe('o gatinho na porta', () => {
  function cleanedCafe() {
    const s = newSession(false);
    s.session.start(true);
    s.session.finishCutscene('cs.prologue_thoughts');
    realtorTour(s.session);
    cleanAll(s.session);
    return s;
  }
  const insideDoor = () => content.map.doors!.find((d) => d.id === 'door.street')!;

  it('antes do gato, as coisas de gato estão travadas', () => {
    const { session } = newSession(false);
    expect(session.itemUnlocked('item.cat_bed')).toBe(false);
    expect(session.buy('item.cat_bed')).toEqual({ ok: false, reason: 'locked' });
    expect(session.itemUnlocked('item.table_round')).toBe(true);
    expect(session.itemUnlocked('item.honey')).toBe(false); // nenhuma receita usa mel ainda
  });

  it('depois da faxina, a porta de dentro mostra o gatinho em vez de sair', () => {
    const { session, events } = cleanedCafe();
    expect(session.doorIntercept(insideDoor())).toBe('cs.meow_door');
    expect(events.at(-1)).toEqual({ name: 'cutscene.requested', payload: { cutsceneId: 'cs.meow_door' } });
  });

  it('a porta só intercepta uma vez, e não antes da faxina', () => {
    const { session } = newSession(false);
    session.start(true);
    expect(session.doorIntercept(insideDoor())).toBeUndefined();
    const s2 = cleanedCafe();
    s2.session.finishCutscene('cs.meow_door');
    expect(s2.session.doorIntercept(insideDoor())).toBeUndefined();
  });

  it('a cena abriga o gato; a caixa de nome valida e o nome destrava a próxima meta', () => {
    const { session, events, dialogues } = cleanedCafe();
    session.finishCutscene('cs.meow_door');
    expect(session.shelteredCats()).toEqual(['cat.first_stray']);
    expect(events.some((e) => e.name === 'cat.sheltered')).toBe(true);
    expect(session.itemUnlocked('item.cat_bed')).toBe(true);
    expect(session.goals()).toEqual([]); // espera o nome

    expect(session.suggestCatName('cat.first_stray', 0)).toBe('Botinhas');
    expect(session.suggestCatName('cat.first_stray', 1)).toBe('Pão de Mel');
    expect(session.nameCat('cat.first_stray', '   ')).toEqual({ ok: false, reason: 'invalid_name' });
    expect(session.nameCat('cat.first_stray', 'Um nome comprido demais')).toEqual({ ok: false, reason: 'invalid_name' });
    expect(session.nameCat('cat.first_stray', '  Pipoca  ')).toEqual({ ok: true });
    expect(session.catName('cat.first_stray')).toBe('Pipoca');
    expect(dialogues().at(-1)).toEqual({ dialogueId: 'dlg.cat_named' });
    expect(session.goals().map((g) => g.title)).toEqual(['Água e comida']);
  });

  it('não dá nome a gato que não mora aqui; a Tekinha tem nome fixo', () => {
    const { session } = newSession(false);
    expect(session.nameCat('cat.first_stray', 'Pipoca')).toEqual({ ok: false, reason: 'not_sheltered' });
    expect(session.catName('cat.tekinha')).toBe('Tekinha');
  });
});

describe('corações', () => {
  it('pontos viram corações, com evento quando muda', () => {
    const { session, events } = newSession();
    session.state.cats['cat.first_stray'] = { sheltered: true, name: 'Pipoca', map: 'map.cafe_main', shelteredOn: 1, health: 80, sickness: null };
    session.addCatAffection('cat.first_stray', 60);
    expect(session.catHearts('cat.first_stray')).toBe(0);
    session.addCatAffection('cat.first_stray', 60);
    expect(session.catHearts('cat.first_stray')).toBe(1);
    expect(events.filter((e) => e.name === 'cat.affection_changed').map((e) => e.payload)).toEqual([
      { catId: 'cat.first_stray', from: 0, to: 1 },
    ]);
    session.addCatAffection('cat.first_stray', 99_999);
    expect(session.catHearts('cat.first_stray')).toBe(10);
    session.addCatAffection('cat.first_stray', -99_999);
    expect(session.catHearts('cat.first_stray')).toBe(0);
  });
});

describe('mercado', () => {
  it('a porta do mercado leva para dentro; a saída é andando para baixo', () => {
    const street = content.maps['map.street']!;
    const market = content.maps['map.market']!;
    const resolved = (m: typeof street) => ({ doors: m.doors ?? [] });
    expect(doorAt(resolved(street), [24, 8], 'up')?.to).toBe('map.market');
    expect(doorAt(resolved(market), [10, 11], 'up')).toBeUndefined();
    expect(doorAt(resolved(market), [10, 11], 'down')?.to).toBe('map.street');
  });

  it('o caixa abre a loja de perto (E) ou clicando nele de perto', () => {
    const { session } = newSession();
    session.enter('map.market');
    expect(session.interactionAt([[13, 11]])?.action).toEqual({ shop: 'shop.market' });
    expect(session.interactionAt([[13, 11]], [13, 9])?.id).toBe('int.market_cashier');
    expect(session.interactionAt([[18, 11]])).toBeUndefined(); // longe
    expect(session.interactionAt([[13, 11]], [12, 5])).toBeUndefined(); // clicou em outra coisa
  });

  it('compra ração no caixa: vai para a bolsa e marca o passo da meta', () => {
    const { session } = newSession(false);
    startInCafe(session);
    expect(session.goals()[0]!.title).toBe('Água e comida');
    expect(session.shopItems('shop.market')).toContain('item.cat_food_basic');
    expect(session.buy('item.cat_food_basic')).toEqual({ ok: true });
    expect(session.state.inventory['item.cat_food_basic']).toBe(1);
    expect(session.goals()[0]!.steps.map((s) => s.done)).toEqual([false, true, false]);
  });
});

describe('louça à venda', () => {
  it('cada pacote comprado soma ao estoque de louça limpa (não fica na mochila); o presente da Gabi entra uma vez só', () => {
    const { session } = newSession();
    session.state.money = 500;
    const before = session.state.dishes.cup;
    expect(session.buy('item.dishes_cups')).toEqual({ ok: true });
    expect(session.buy('item.dishes_cups')).toEqual({ ok: true });
    expect(session.state.dishes.cup).toBe(before + 12);
    expect(session.state.inventory['item.dishes_cups']).toBeUndefined();
    session.receiveItem('item.dishes_set');
    session.receiveItem('item.dishes_set');
    expect(session.state.dishes.cup).toBe(before + 18);
  });
});

describe('alimentar e fim do dia', () => {
  it('sem ração na bolsa ou sem gato, a tigela não serve', () => {
    const { session } = newSession();
    startInCafe(session);
    buyAndPlace(session, 'item.food_bowl', [14, 9]);
    const bowl = session.bowlNear([[14, 8]])!;
    expect(session.feedFromBowl(bowl)).toEqual({ ok: false, reason: 'no_food' });
    expect(session.feedFromBowl('p999')).toEqual({ ok: false, reason: 'not_found' });

    const noCat = newSession();
    noCat.session.enter('map.cafe_main');
    noCat.session.buy('item.cat_food_basic');
    buyAndPlace(noCat.session, 'item.food_bowl', [14, 9]);
    expect(noCat.session.feedFromBowl(noCat.session.bowlNear([[14, 8]])!)).toEqual({ ok: false, reason: 'no_cat' });
  });

  it('a tigela só é achada de perto, dentro do café', () => {
    const { session } = newSession();
    startInCafe(session);
    buyAndPlace(session, 'item.food_bowl', [14, 9]);
    expect(session.bowlNear([[14, 6]])).toBeUndefined();
    expect(session.bowlNear([[13, 8]])).toBeDefined();
    expect(session.bowlNear([[13, 8]], [2, 2])).toBeUndefined(); // clicou em outro lugar
    session.enter('map.street');
    expect(session.bowlNear([[13, 8]])).toBeUndefined();
  });

  it('comer gasta uma ração e dá pontinhos de afeto', () => {
    const { session, events } = newSession();
    startInCafe(session);
    session.buy('item.cat_food_basic');
    session.buy('item.cat_food_basic');
    buyAndPlace(session, 'item.food_bowl', [14, 9]);
    session.selectHotbarItem('item.cat_food_basic');
    session.feedFromBowl(session.bowlNear([[14, 8]])!);
    expect(session.state.inventory['item.cat_food_basic']).toBe(1);
    expect(events.some((e) => e.name === 'cat.fed')).toBe(true);
    // Encher a tigela dá alguns pontinhos (não um coração inteiro).
    expect(session.state.relationships['player|cat.first_stray']).toBe(content.relationships.feedPoints);
    expect(session.catHearts('cat.first_stray')).toBe(0);
  });

  it('o fim do dia passa para o dia seguinte e avisa', () => {
    const { session, events } = newSession();
    session.endDay();
    expect(session.state.day).toBe(2);
    expect(events.find((e) => e.name === 'day.ended')?.payload).toEqual({ day: 1, reason: 'story', earned: 0, jobs: 0, served: 0 });
  });
});

describe('relógio', () => {
  const { minutesPerSecond } = content.dayNight;

  it('a chegada na rua é às 8h', () => {
    const { session } = newSession();
    startOnStreet(session);
    expect(session.state.time).toBe(8 * 60);
  });

  it('o relógio anda conforme os segundos reais', () => {
    const { session } = newSession();
    session.state.time = 600;
    session.tickClock(10);
    expect(session.state.time).toBeCloseTo(600 + 10 * minutesPerSecond);
  });

  it('o fim do dia leva para a rua, de manhã, no dia seguinte', () => {
    const { session, events } = newSession();
    session.state.location = 'map.cafe_main';
    session.state.time = 22 * 60;
    session.endDay();
    expect(session.state.day).toBe(2);
    expect(session.state.time).toBe(7 * 60);
    expect(session.location()).toBe(content.world.morning.map);
    expect(session.morningSpawn()).toEqual(content.world.bus!.arriveAt);
    const names = events.map((e) => e.name);
    expect(names.indexOf('day.ended')).toBeLessThan(names.indexOf('day.started'));
    expect(events.find((e) => e.name === 'day.started')?.payload).toEqual({ day: 2 });
  });

  it('às 2h da madrugada, no mais tardar, o dia acaba sozinho (hora-limite: ela vai para casa e acorda no horário)', () => {
    const { session } = newSession();
    session.state.time = 26 * 60 - 1;
    session.tickClock(5);
    expect(session.state.day).toBe(2);
    // A hora-limite (tests/core/curfew.test.ts) vem antes do desmaio: sem a penalidade de acordar tarde.
    expect(session.state.time).toBe(7 * 60);
  });
});

describe('lousa da porta (peça fixa)', () => {
  const chalkboardOnStreet = (session: GameSession) => session.mapData('map.street').objects.some((o) => o.id === 'obj.chalkboard');

  /** Reforma completa: acabamento em toda superfície obrigatória (data/business.json). */
  const renovate = (session: GameSession) => {
    session.state.construction.repaired = ['inside', 'outside'];
  };

  it('só dá para comprar a placa depois da reforma completa', () => {
    const { session } = newSession();
    expect(session.buy('item.cafe_sign')).toEqual({ ok: false, reason: 'locked' });
    renovate(session);
    const money = session.state.money;
    expect(session.buy('item.cafe_sign')).toEqual({ ok: true });
    expect(session.state.money).toBe(money - content.items['item.cafe_sign']!.price);
  });

  it('a rua só mostra a placa depois da inauguração (com a placa recebida)', () => {
    const { session } = newSession();
    renovate(session);
    session.buy('item.cafe_sign');
    expect(chalkboardOnStreet(session)).toBe(false); // funcionamento parcial: sem placa
    session.state.business = 'inaugurated';
    expect(chalkboardOnStreet(session)).toBe(true);
  });

  it('a meta da inauguração: os reparos internos e os da fachada são passos separados (decisão 297)', () => {
    const state = newGameState(500, 'map.cafe_main', 10 * 60);
    const beats = content.story.beats.map((x) => x.id);
    state.story.completed.push(...beats.slice(0, beats.indexOf('story.first_customer') + 1));
    state.business = 'soft_open';
    const session = new GameSession(content, state);
    const step = (text: string) => session.goals()[0]!.steps.find((s) => s.text === text)!;
    expect(step('Faça os reparos internos com o Tião').done).toBe(false);
    state.construction.repaired.push('inside');
    expect(step('Faça os reparos internos com o Tião').done).toBe(true);
    expect(step('Faça os reparos da fachada com o Tião').done).toBe(false);
    state.construction.repaired.push('outside');
    expect(step('Faça os reparos da fachada com o Tião').done).toBe(true);
  });

  it('a inauguração: reforma completa (com a fachada) + placa + primavera; o negócio passa a inaugurado', () => {
    const state = newGameState(500, 'map.cafe_main', 10 * 60);
    const beats = content.story.beats.map((x) => x.id);
    state.story.completed.push(...beats.slice(0, beats.indexOf('story.first_customer') + 1));
    state.business = 'soft_open';
    const session = new GameSession(content, state);
    const events: EventName[] = [];
    session.bus.onAny((name) => events.push(name));
    expect(session.goals().map((g) => g.title)).toEqual(['A inauguração']);
    renovate(session);
    session.buy('item.cafe_sign');
    // Pronta antes do dia 26: espera (o passo mostra quantos dias faltam).
    expect(session.state.business).toBe('soft_open');
    // O passo em destaque é a inauguração (decisão 297); os reparos e a lousa vêm embaixo, já feitos.
    const required = session.goals()[0]!.steps.filter((s) => !s.optional);
    expect(required[0]!.text).toBe('Inaugure o café no dia 26');
    expect(required.filter((s) => !s.done).map((s) => s.text)).toEqual(['Inaugure o café no dia 26']);
    // Passou do dia 26 sem inaugurar: o passo perde a data e não aparece como feito.
    session.state.day = 27;
    const late = session.goals()[0]!.steps[0]!;
    expect([late.text, late.done]).toEqual(['Inaugure o café', false]);
    session.state.day = 26; // logo depois do Natal
    session.tickClock(2); // o relógio reavalia a história a cada minuto
    expect(session.season()).toBe('winter');
    expect(session.state.business).toBe('inaugurated');
    expect(events).toContain('business.changed');
    expect(chalkboardOnStreet(session)).toBe(true);
  });

  it('a inauguração não cai em dia de festa: pronta na véspera de Ano Novo (30), fica para o dia seguinte', () => {
    const state = newGameState(5000, 'map.cafe_main', 10 * 60);
    const beats = content.story.beats.map((x) => x.id);
    state.story.completed.push(...beats.slice(0, beats.indexOf('story.first_customer') + 1), 'story.opening_nudge_repairs', 'story.opening_nudge_sign', 'story.opening_nudge_prep');
    state.business = 'soft_open';
    state.day = 30;
    const session = new GameSession(content, state);
    renovate(session);
    session.buy('item.cafe_sign');
    session.tickClock(2);
    expect(session.isEventDay()).toBe(true);
    expect(session.state.business).toBe('soft_open');
    session.state.day = 31;
    session.tickClock(2);
    expect(session.isEventDay()).toBe(false);
    expect(session.state.business).toBe('inaugurated');
  });

  it('pronta à noite: a inauguração fica para a manhã seguinte (só entre 8h e 18h)', () => {
    const state = newGameState(5000, 'map.cafe_main', 21 * 60);
    const beats = content.story.beats.map((x) => x.id);
    state.story.completed.push(...beats.slice(0, beats.indexOf('story.first_customer') + 1), 'story.opening_nudge_repairs', 'story.opening_nudge_sign', 'story.opening_nudge_prep');
    state.business = 'soft_open';
    state.day = 27;
    const session = new GameSession(content, state);
    renovate(session);
    session.buy('item.cafe_sign');
    session.tickClock(2);
    expect(session.state.business).toBe('soft_open');
    session.state.day = 28;
    session.state.time = 7 * 60 + 50;
    session.tickClock(2);
    expect(session.state.business).toBe('soft_open'); // 7h52: ainda não
    session.tickClock(10);
    expect(session.state.business).toBe('inaugurated'); // 8h
  });

  it('o empurrão da Gabi: no dia 23, sem os reparos, ela liga lembrando o que falta (uma vez)', () => {
    const state = newGameState(5000, 'map.cafe_main', 10 * 60);
    const beats = content.story.beats.map((x) => x.id);
    state.story.completed.push(...beats.slice(0, beats.indexOf('story.first_customer') + 1));
    state.business = 'soft_open';
    state.day = 22;
    const session = new GameSession(content, state);
    const scenes: string[] = [];
    session.bus.on('cutscene.requested', ({ cutsceneId }) => scenes.push(cutsceneId));
    session.tickClock(2);
    expect(scenes).not.toContain('cs.opening_nudge_repairs');
    session.state.day = 23;
    session.tickClock(2);
    expect(scenes).toContain('cs.opening_nudge_repairs');
    expect(session.state.flags['opening.nudged']).toBe(true);
    session.state.day = 24;
    session.tickClock(2);
    expect(scenes.filter((x) => x.startsWith('cs.opening_nudge'))).toHaveLength(1);
  });

  it('compra uma vez só e não tem devolução', () => {
    const { session } = newSession();
    renovate(session);
    session.buy('item.cafe_sign');
    expect(session.buy('item.cafe_sign')).toEqual({ ok: false, reason: 'already_owned' });
    expect(session.refund('item.cafe_sign').ok).toBe(false);
  });
});

describe('progresso da faxina na meta', () => {
  it('conta as teias limpas', () => {
    const { session } = newSession();
    startOnStreet(session);
    realtorTour(session);
    const webs = () => session.goals()[0]!.steps[0]!;
    const total = webs().progress![1];
    expect(webs().progress).toEqual([0, total]);
    session.clean('dirt.web_spider');
    expect(webs().progress).toEqual([1, total]);
  });
});

describe('dia 2: a Gabi', () => {
  const requested = (events: { name: EventName; payload: unknown }[], name: EventName, key: string) =>
    events.filter((e) => e.name === name).map((e) => (e.payload as Record<string, string>)[key]);

  it('o presente não se compra nem se devolve', () => {
    const { session } = newSession();
    expect(session.buy('item.dishes_set').ok).toBe(false);
    session.receiveItem('item.dishes_set');
    expect(session.refund('item.dishes_set').ok).toBe(false);
  });
});

describe('mercado: matéria-prima', () => {
  it('vende a matéria-prima (café, chá, frutas, despensa) e as receitas usam só itens do mercado', () => {
    const { session } = newSession();
    const sold = new Set(session.shopItems('shop.market'));
    // O café a granel saiu do mercado (nenhuma receita usava); o ID continua para saves antigos.
    const retired = ['item.coffee_beans_loose'];
    const ingredients = Object.values(content.items).filter((i) => i.tags.includes('ingredient') && !retired.includes(i.id));
    expect(ingredients.length).toBe(33); // 18 de bebidas + 5 da padaria + 6 da confeitaria (sal, óleo, calabresa, carne, frango, amêndoas) + abóbora, maçã e coco + a mistura de chocolate quente (só no Natal)
    for (const i of ingredients) expect(sold.has(i.id)).toBe(true);
    for (const id of retired) expect(sold.has(id)).toBe(false);
    for (const r of Object.values(content.recipes)) for (const id of Object.keys(r.ingredients)) expect(sold.has(id)).toBe(true);
    expect(session.buy('item.coffee_ground')).toEqual({ ok: true });
    expect(session.state.inventory['item.coffee_ground']).toBe(1);
  });
});

describe('pedidos da vila', () => {
  const afterPrologue = () => {
    const ctx = newSession();
    startInCafe(ctx.session);
    finishPrologue(ctx.session);
    return ctx;
  };

  it('só aparecem depois do prólogo', () => {
    const { session } = newSession();
    expect(session.availableJobs()).toEqual([]);
    expect(afterPrologue().session.availableJobs().length).toBe(9);
  });

  it('um de cada vez; paga ao concluir e conta no resumo do dia', () => {
    const { session, events } = afterPrologue();
    const money = session.state.money;
    expect(session.acceptJob('job.market_shelves')).toEqual({ ok: true });
    expect(session.acceptJob('job.flyers')).toEqual({ ok: false, reason: 'job_full' });
    expect(session.pendingJobPoints('map.market').map((p) => p.id)).toEqual(['pt.shelf_1', 'pt.shelf_2', 'pt.shelf_3']);
    session.doJobPoint('pt.shelf_1');
    expect(session.jobStepProgress('job.market_shelves')).toEqual([1, 3]);
    session.doJobPoint('pt.shelf_2');
    session.doJobPoint('pt.shelf_3');
    expect(session.state.money).toBe(money + 25);
    expect(session.state.today).toEqual({ earned: 25, jobs: 1 });
    expect(events.some((e) => e.name === 'job.completed')).toBe(true);
    // Uma vez por dia.
    expect(session.acceptJob('job.market_shelves')).toEqual({ ok: false, reason: 'job_unavailable' });
    session.endDay('home');
    expect(session.acceptJob('job.market_shelves')).toEqual({ ok: true });
  });

  it('a entrega: pega a caixa no mercado e entrega na loja; os passos vão em ordem', () => {
    const { session } = afterPrologue();
    session.acceptJob('job.delivery');
    expect(session.pendingJobPoints('map.street')).toEqual([]);
    expect(session.doJobPoint('pt.parcel_dropoff')).toEqual({ ok: false, reason: 'not_found' });
    session.doJobPoint('pt.parcel_pickup');
    expect(session.state.inventory['item.parcel']).toBe(1);
    expect(session.pendingJobPoints('map.street').map((p) => p.id)).toEqual(['pt.parcel_dropoff']);
    session.doJobPoint('pt.parcel_dropoff');
    expect(session.state.inventory['item.parcel']).toBeUndefined();
  });

  it('pedido pela metade não passa para o dia seguinte (e a caixa volta)', () => {
    const { session } = afterPrologue();
    session.acceptJob('job.delivery');
    session.doJobPoint('pt.parcel_pickup');
    session.endDay('home');
    expect(session.activeJobs()).toEqual([]);
    expect(session.state.inventory['item.parcel']).toBeUndefined();
  });

  it('a neve aparece no mapa só enquanto o pedido está aceito', () => {
    const { session } = afterPrologue();
    const snow = () => session.mapData('map.street').objects.filter((o) => o.id.startsWith('marker.')).length;
    expect(snow()).toBe(0);
    session.acceptJob('job.clear_snow');
    expect(snow()).toBe(3);
    session.doJobPoint('pt.snow_1');
    expect(snow()).toBe(2);
  });

  it('varrer a neve exige a vassoura ativa; o ponto é achado mesmo de longe', () => {
    const { session } = afterPrologue();
    session.acceptJob('job.clear_snow');
    expect(session.jobPointAt([7, 9])?.id).toBe('pt.snow_2');
    expect(session.jobPointNear([[15, 9]], [7, 9])).toBeUndefined();
    session.selectHotbarSlot(5);
    expect(session.jobPointProblem('pt.snow_2')).toBe('needs_broom');
    expect(session.doJobPoint('pt.snow_2')).toEqual({ ok: false, reason: 'needs_broom' });
    session.selectHotbarSlot(0);
    expect(session.doJobPoint('pt.snow_2')).toEqual({ ok: true });
  });

  it('as entregas: a caixa vai da coleta no mercado até a porta da casa', () => {
    const { session } = afterPrologue();
    for (const [job, pickup, dropoff] of [
      ['job.parcel_house_a', 'pt.parcel_pickup_house_a', 'pt.parcel_dropoff_house_a'],
      ['job.parcel_house_c', 'pt.parcel_pickup_house_c', 'pt.parcel_dropoff_house_c'],
    ] as const) {
      expect(session.acceptJob(job)).toEqual({ ok: true });
      expect(session.doJobPoint(dropoff)).toEqual({ ok: false, reason: 'not_found' });
      expect(session.doJobPoint(pickup)).toEqual({ ok: true });
      expect(session.state.inventory['item.parcel']).toBe(1);
      expect(content.items['item.parcel']!.carrySprite).toBe('parcel');
      expect(session.doJobPoint(dropoff)).toEqual({ ok: true });
      expect(session.state.inventory['item.parcel'] ?? 0).toBe(0);
      expect(session.activeJobs()).toEqual([]);
    }
  });

  it('a cafeteira (com o balcão) cabe em um dia de pedidos, mesmo sem fazer todos', () => {
    const { session } = afterPrologue();
    warmCorner(session);
    const total = Object.values(content.jobs).reduce((n, j) => n + j.reward, 0);
    const needed = content.items['item.coffee_machine']!.price + content.items['item.counter_single']!.price;
    // Folga: dá para pular dois pedidos do dia (ou comprar mais ração) e ainda chegar lá.
    expect(session.state.money + total).toBeGreaterThanOrEqual(needed + 50);
  });

  it('o jornal tem notícias marcadas para o dia e um sorteio estável depois', () => {
    const { session } = afterPrologue();
    expect(session.news().map((n) => n.id)).toEqual(['news.coldest_night', 'news.bakery_sold']);
    session.state.day = 9;
    const a = session.news();
    expect(a).toHaveLength(1);
    expect(session.news()).toEqual(a);
  });

  it('fora do inverno, o jornal não fala de neve (nem repete a manchete em dias seguidos)', () => {
    const { session } = afterPrologue();
    const seen: string[] = [];
    for (let day = 31; day <= 60; day++) {
      session.state.day = day;
      expect(session.seasonDay().season).toBe('spring');
      const [n] = session.news();
      expect(n).toBeDefined();
      expect(`${n!.headline} ${n!.text}`.toLowerCase()).not.toContain('neve');
      seen.push(n!.id);
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });
});

describe('passagem dos dias e rotina', () => {
  it('só dá para ir para casa a partir das 17h; o resumo vai no fim do dia', () => {
    const { session, events } = newSession();
    session.state.time = 16 * 60;
    expect(session.canGoHome()).toBe(false);
    session.goHome();
    expect(session.state.day).toBe(1);
    session.state.time = 17 * 60;
    session.addMoney(30, 'job:test');
    session.goHome();
    expect(session.state.day).toBe(2);
    expect(session.state.time).toBe(7 * 60);
    expect(events.find((e) => e.name === 'day.ended')?.payload).toEqual({ day: 1, reason: 'home', earned: 30, jobs: 0, served: 0 });
    expect(session.state.today).toEqual({ earned: 0, jobs: 0 });
  });

  it('devolver item não conta como dinheiro ganho', () => {
    const { session } = newSession();
    session.buy('item.cactus');
    session.refund('item.cactus');
    expect(session.state.today.earned).toBe(0);
  });

  it('o gato come uma vez por dia; a rotina mostra comida e poeira', () => {
    const { session } = newSession();
    startInCafe(session);
    finishPrologue(session);
    session.enter('map.cafe_main');
    const bowl = session.bowlNear([[14, 8]])!;
    session.buy('item.cat_food_basic');
    session.selectHotbarItem('item.cat_food_basic');
    expect(session.chores().find((c) => c.kind === 'feed')?.done).toBe(false);
    expect(session.feedFromBowl(bowl)).toEqual({ ok: true });
    expect(session.feedFromBowl(bowl)).toEqual({ ok: false, reason: 'already_fed' });
    expect(session.chores().find((c) => c.kind === 'feed')?.done).toBe(true);
  });

  it('de manhã volta um pouco de poeira (depois do prólogo)', () => {
    const { session } = newSession();
    startInCafe(session);
    finishPrologue(session);
    const dust = () => session.visibleDirt().filter((d) => d.tags.includes('daily')).length;
    expect(dust()).toBe(content.world.dailyDirt);
    for (const d of session.visibleDirt().filter((x) => x.tags.includes('daily'))) session.clean(d.id);
    expect(dust()).toBe(0);
    session.endDay('home');
    expect(dust()).toBe(content.world.dailyDirt);
  });

  it('com o robô aspirador no café, a poeira do dia amanhece limpa (a que voltaria e a que sobrou)', () => {
    const { session } = newSession();
    startInCafe(session);
    finishPrologue(session);
    const dust = () => session.visibleDirt().filter((d) => d.tags.includes('daily')).length;
    expect(dust()).toBe(content.world.dailyDirt);
    session.state.money += 1000;
    expect(session.buy('item.robot_vacuum')).toEqual({ ok: false, reason: 'locked' }); // vem com o conquista Salão impecável
    session.state.milestones.reached['milestone.machine_vacuum'] = session.state.day;
    expect(session.buy('item.robot_vacuum')).toEqual({ ok: true });
    expect(session.place('item.robot_vacuum', [1, 8])).toEqual({ ok: true });
    expect(session.robotVacuum()?.item).toBe('item.robot_vacuum');
    // Hoje ela não varreu: amanhã já está limpo, e a rotina de varrer conta como feita.
    session.endDay('home');
    expect(dust()).toBe(0);
    expect(session.chores().find((c) => c.kind === 'sweep')?.done).not.toBe(false);
    // Sem o robô, a poeira volta.
    expect(session.pickUp(session.robotVacuum()!.uid)).toMatchObject({ ok: true });
    session.endDay('home');
    expect(dust()).toBe(content.world.dailyDirt);
  });

  it('a poeira volta em lugares sorteados do chão (livres), variando de um dia para o outro', () => {
    const { session } = newSession();
    startInCafe(session);
    finishPrologue(session);
    const spots = new Set<string>();
    for (let day = 0; day < 6; day++) {
      for (const d of session.visibleDirt().filter((x) => x.tags.includes('daily'))) session.clean(d.id);
      session.endDay('home');
      const map = session.mapData();
      for (const d of session.visibleDirt().filter((x) => x.tags.includes('daily'))) {
        spots.add(d.at.join(','));
        // Nunca embaixo de móvel nem em célula sólida.
        expect(session.state.placed.some((p) => p.at[0] === d.at[0] && p.at[1] === d.at[1])).toBe(false);
        expect(map.objects.some((o) => o.at[0] === d.at[0] && o.at[1] === d.at[1] && content.catalog.tiles[o.tile]?.solid)).toBe(false);
      }
    }
    // Com só 4 pontos fixos no mapa, seriam no máximo 4 lugares; sorteando no chão, aparecem mais.
    expect(spots.size).toBeGreaterThan(4);
  });
});

/** Solta as caixas que ela carrega, uma ao lado da outra a partir do canto de sempre. */
function dropAll(session: GameSession): void {
  const [c, r] = content.delivery.inside.at;
  for (let dc = 0; session.boxesAt('carried') > 0 && dc < 12; dc++) session.dropParcel([c - dc, r]);
}

describe('correio: compras do catálogo chegam na porta', () => {
  const minutes = (m: number) => m / content.dayNight.minutesPerSecond;
  const inCafe = () => {
    const ctx = newSession();
    startInCafe(ctx.session);
    ctx.session.state.time = 10 * 60;
    return ctx;
  };

  it('encomendar desconta na hora e a caixa chega 1h depois na porta', () => {
    const { session, events } = inCafe();
    const money = session.state.money;
    expect(session.order('item.cactus')).toEqual({ ok: true });
    expect(session.state.money).toBe(money - content.items['item.cactus']!.price);
    expect(session.state.inventory['item.cactus']).toBeUndefined();
    expect(session.nextArrival()).toBe(session.state.day * 1440 + 11 * 60);
    session.tickClock(minutes(59));
    expect(session.deliveriesAt('door')).toBe(0);
    session.tickClock(minutes(2));
    expect(session.deliveriesAt('door')).toBe(1);
    expect(events.some((e) => e.name === 'delivery.arrived')).toBe(true);
  });

  it('celular: tocar só põe no pedido; confirmar compra (tudo ou nada pelo dinheiro), limitado às caixas que cabem na porta', () => {
    const { session } = inCafe();
    // Tapete 3x2: maior que a caixa, vai sozinho; cabem 3 caixas na porta.
    const price = content.items['item.rug_b']!.price;
    session.state.money = price * 2;
    expect(session.addToOrder('item.rug_b')).toEqual({ ok: true });
    expect(session.addToOrder('item.rug_b')).toEqual({ ok: true });
    expect(session.state.money).toBe(price * 2); // nada cobrado ainda
    expect(session.state.deliveries).toHaveLength(0);
    expect(session.orderTotal()).toBe(price * 2);
    expect(session.addToOrder('item.rug_b')).toEqual({ ok: true });
    expect(session.addToOrder('item.rug_b')).toEqual({ ok: false, reason: 'door_full' });
    // Sem dinheiro para os 3: não compra nenhum.
    expect(session.checkoutOrder()).toEqual({ ok: false, reason: 'no_money', ordered: 0 });
    expect(session.state.money).toBe(price * 2);
    session.removeFromOrder('item.rug_b');
    const r = session.checkoutOrder();
    expect(r).toMatchObject({ ok: true, ordered: 2 });
    expect(session.state.money).toBe(0);
    expect(session.state.deliveries).toHaveLength(2);
    expect(session.pendingDeliveries()).toBe(2);
    expect(session.orderCart.isEmpty()).toBe(true);
    expect(session.checkoutOrder()).toEqual({ ok: false, reason: 'cart_empty', ordered: 0 });
  });

  it('itens pequenos dividem caixa: 4 de 1 tile numa caixa; o limite conta caixas, não itens', () => {
    const { session } = inCafe();
    session.state.money = 10_000;
    const cap = content.delivery.box.capacity;
    // Cabem 3 caixas x 4 espaços = 12 vasinhos; o 13º não.
    for (let i = 0; i < cap * content.delivery.maxPending; i++) expect(session.addToOrder('item.cactus')).toEqual({ ok: true });
    expect(session.addToOrder('item.cactus')).toEqual({ ok: false, reason: 'door_full' });
    session.removeFromOrder('item.cactus');
    session.removeFromOrder('item.cactus');
    session.addToOrder('item.plant_pot');
    expect(session.checkoutOrder()).toMatchObject({ ok: true, ordered: 11 });
    expect(session.pendingDeliveries()).toBe(3);
    expect(new Set(session.state.deliveries.map((d) => d.box)).size).toBe(3);
  });

  it('fora do horário do correio, chega no dia seguinte às 9h', () => {
    const { session } = inCafe();
    session.state.time = 17 * 60 + 30;
    session.order('item.cactus');
    expect(session.nextArrival()).toBe((session.state.day + 1) * 1440 + 9 * 60);
  });

  it('no máximo 3 caixas a caminho ou na porta; depois de retirar, pode comprar de novo', () => {
    const { session } = inCafe();
    session.addMoney(500, 'test');
    for (let i = 0; i < 3; i++) expect(session.order('item.cactus')).toEqual({ ok: true });
    expect(session.order('item.cactus')).toEqual({ ok: false, reason: 'door_full' });
    session.tickClock(minutes(61));
    session.enter('map.street');
    session.pickUpParcels();
    expect(session.order('item.cactus')).toEqual({ ok: true });
  });

  it('caixa: solta onde ela quiser (uma por célula, só no café), pega de volta fechada e abre a que escolher', () => {
    const { session } = inCafe();
    session.addMoney(500, 'test');
    session.order('item.cactus');
    session.order('item.plant_pot');
    session.tickClock(minutes(61));
    session.enter('map.street');
    session.pickUpParcels();
    expect(session.dropParcel([10, 9])).toEqual({ ok: false, reason: 'parcel_only_inside' });
    session.enter('map.cafe_main');
    const [c, r] = content.delivery.inside.at;
    expect(session.dropParcel([c, r])).toEqual({ ok: true });
    expect(session.dropParcel([c, r])).toEqual({ ok: false, reason: 'cannot_put_here' });
    expect(session.dropParcel([c - 2, r])).toEqual({ ok: true });
    expect(session.floorBoxes().map((b) => b.at)).toEqual([[c, r], [c - 2, r]]);
    // Pega a primeira de volta (fechada) e solta em outro lugar.
    const first = session.floorBoxes()[0]!;
    expect(session.carryParcel(first.box)).toEqual({ ok: true });
    expect(session.boxesAt('carried')).toBe(1);
    expect(session.dropParcel([c - 4, r])).toEqual({ ok: true });
    // Abre a que ela escolher.
    const second = session.floorBoxes().find((b) => b.at[0] === c - 2)!;
    expect(session.unpackParcel(second.box)).toEqual({ ok: true, itemIds: second.itemIds });
    expect(session.floorBoxes().map((b) => b.at)).toEqual([[c - 4, r]]);
  });

  it('caixa: não solta longe dela nem num cômodo ainda fechado (sumia lá)', () => {
    const { session } = inCafe();
    session.addMoney(500, 'test');
    session.order('item.cactus');
    session.tickClock(minutes(61));
    session.enter('map.street');
    session.pickUpParcels();
    session.enter('map.cafe_main');
    const [c, r] = content.delivery.inside.at;
    expect(session.dropParcel([c - 3, r], [[c, r]])).toEqual({ ok: false, reason: 'too_far' });
    // O quartinho dos fundos começa trancado: a célula dele não vale, mesmo sem parede.
    const back = content.rooms.rooms.find((x) => x.id === 'room.back_room')!.area;
    const inside: [number, number] = [back.from[0] + 2, back.from[1] + 5];
    expect(session.dropParcel(inside)).toEqual({ ok: false, reason: 'cannot_put_here' });
    expect(session.dropParcel([c - 1, r], [[c, r]])).toEqual({ ok: true });
  });

  it('pega na porta, leva para dentro e abre: cada caixa sai inteira (pedidos separados, caixas separadas)', () => {
    const { session } = inCafe();
    session.addMoney(500, 'test');
    session.order('item.cactus');
    session.order('item.plant_pot');
    session.tickClock(minutes(61));
    session.enter('map.street');
    const door = content.delivery.door.at;
    expect(session.parcelsNear([[door[0], door[1] + 1]])).toBe('door');
    expect(session.pickUpParcels()).toEqual({ ok: true });
    expect(session.boxesAt('carried')).toBe(2);
    session.enter('map.cafe_main');
    // Entrar não solta: as caixas continuam nos braços até ela soltar.
    expect(session.boxesAt('carried')).toBe(2);
    dropAll(session);
    expect(session.boxesAt('inside')).toBe(2);
    const inside = content.delivery.inside.at;
    expect(session.parcelsNear([[inside[0], inside[1] + 1]])).toBe('inside');
    expect(session.unpackParcel()).toEqual({ ok: true, itemIds: ['item.cactus'] });
    expect(session.state.inventory['item.cactus']).toBe(1);
    expect(session.unpackParcel()).toEqual({ ok: true, itemIds: ['item.plant_pot'] });
    expect(session.unpackParcel()).toEqual({ ok: false, reason: 'nothing_here' });
  });

  it('a caixa com vários itens: uma caixa na porta, e abrir tira tudo de uma vez', () => {
    const { session, events } = inCafe();
    session.addMoney(500, 'test');
    session.addToOrder('item.cactus');
    session.addToOrder('item.plant_pot');
    session.addToOrder('item.cactus');
    session.checkoutOrder();
    session.tickClock(minutes(61));
    expect(session.boxesAt('door')).toBe(1);
    session.enter('map.street');
    session.pickUpParcels();
    session.enter('map.cafe_main');
    dropAll(session);
    const r = session.unpackParcel();
    expect(r.ok && [...r.itemIds].sort()).toEqual(['item.cactus', 'item.cactus', 'item.plant_pot']);
    expect(session.state.inventory['item.cactus']).toBe(2);
    expect(session.boxesAt('inside')).toBe(0);
    void events;
  });

  it('a lousa (peça fixa) também vem pelo correio e só uma vez', () => {
    const { session } = inCafe();
    session.state.construction.repaired = ['inside', 'outside'];
    session.state.business = 'inaugurated';
    session.order('item.cafe_sign');
    expect(session.order('item.cafe_sign')).toEqual({ ok: false, reason: 'already_owned' });
    expect(session.mapData('map.street').objects.some((o) => o.id === 'obj.chalkboard')).toBe(false);
    session.tickClock(minutes(61));
    session.enter('map.street');
    session.pickUpParcels();
    session.enter('map.cafe_main');
    dropAll(session);
    session.unpackParcel();
    expect(session.mapData('map.street').objects.some((o) => o.id === 'obj.chalkboard')).toBe(true);
  });

  it('Dona Neusa vem quando a cafeteira é montada no balcão; a Gabi liga quando as mesas chegam na porta', () => {
    const { session, events } = newSession();
    startInCafe(session);
    finishPrologue(session);
    session.enter('map.cafe_main');
    warmCorner(session);
    session.addMoney(1000, 'test');
    const scripts = () => events.filter((e) => e.name === 'script.requested').map((e) => (e.payload as { scriptId: string }).scriptId);
    const called = () => events.some((e) => e.name === 'cutscene.requested' && (e.payload as { cutsceneId: string }).cutsceneId === 'cs.gabi_call');
    session.state.time = 10 * 60;
    session.order('item.counter_single');
    session.order('item.coffee_machine');
    // Encomendou os dois: só falta montar. A caixa chegar ou abrir ainda não traz a Dona Neusa.
    expect(session.goals()[0]!.steps.map((s) => s.done)).toEqual([true, true, true, false]);
    session.tickClock(minutes(61));
    session.enter('map.street');
    session.pickUpParcels();
    session.enter('map.cafe_main');
    dropAll(session);
    expect(session.unpackParcel()).toMatchObject({ ok: true });
    expect(session.unpackParcel()).toMatchObject({ ok: true });
    expect(scripts()).not.toContain('scr.neusa_visit');
    expect(session.place('item.counter_single', [7, 5])).toEqual({ ok: true });
    expect(session.place('item.coffee_machine', [7, 5])).toEqual({ ok: true });
    expect(scripts()).toContain('scr.neusa_visit');
    // Dia seguinte: mesas pelo correio.
    session.endDay('home');
    session.state.time = 10 * 60;
    session.order('item.table_round');
    session.order('item.chair_front');
    expect(called()).toBe(false);
    session.tickClock(minutes(61));
    expect(called()).toBe(true);
  });
});

describe('barra de itens', () => {
  it('a vassoura entra sozinha no primeiro espaço e fica ativa', () => {
    const { session } = newSession();
    expect(session.state.hotbar.slots[0]).toBe('item.broom');
    expect(session.activeItem()).toBe('item.broom');
  });

  it('varrer sujeira exige a vassoura ativa', () => {
    const { session } = newSession();
    startOnStreet(session);
    realtorTour(session);
    const dirt = session.visibleDirt().find((d) => !d.clearedBy)!;
    session.selectHotbarSlot(3);
    expect(session.activeItem()).toBeNull();
    expect(session.clean(dirt.id)).toEqual({ ok: false, reason: 'needs_broom' });
    session.selectHotbarSlot(0);
    expect(session.clean(dirt.id)).toEqual({ ok: true });
  });

  it('pôr um item no espaço ativo troca de lugar com o que já estava na barra', () => {
    const { session, events } = newSession();
    expect(session.buy('item.cat_food_basic')).toEqual({ ok: true });
    session.selectHotbarSlot(2);
    expect(session.assignToHotbar('item.cat_food_basic')).toEqual({ ok: true });
    expect(session.assignToHotbar('item.broom')).toEqual({ ok: true });
    expect(session.state.hotbar.slots.slice(0, 3)).toEqual(['item.cat_food_basic', null, 'item.broom']);
    expect(session.activeItem()).toBe('item.broom');
    expect(events.some((e) => e.name === 'hotbar.changed')).toBe(true);
  });

  it('pôr num espaço escolhido, trocar dois espaços e tirar da barra', () => {
    const { session } = newSession();
    session.buy('item.cat_food_basic');
    expect(session.assignToHotbar('item.cat_food_basic', 5)).toEqual({ ok: true });
    expect(session.state.hotbar.slots[5]).toBe('item.cat_food_basic');
    expect(session.state.hotbar.slots[1]).toBeNull(); // saiu do espaço onde tinha entrado sozinha
    session.moveHotbarSlot(0, 5);
    expect([session.state.hotbar.slots[0], session.state.hotbar.slots[5]]).toEqual(['item.cat_food_basic', 'item.broom']);
    session.clearHotbarSlot(5);
    expect(session.state.hotbar.slots).not.toContain('item.broom');
    expect(session.state.inventory['item.broom']).toBe(1); // continua na mochila
  });

  it('o que ela tirou da barra não volta sozinho; item novo entra', () => {
    const { session } = newSession();
    session.clearHotbarSlot(0);
    session.buy('item.cat_food_basic');
    expect(session.state.hotbar.slots).not.toContain('item.broom');
    expect(session.state.hotbar.slots).toContain('item.cat_food_basic');
  });

  it('móvel e item que ela não tem não vão para a barra', () => {
    const { session } = newSession();
    expect(session.buy('item.cactus')).toEqual({ ok: true });
    expect(session.assignToHotbar('item.cactus')).toEqual({ ok: false, reason: 'unknown_item' });
    expect(session.assignToHotbar('item.cat_food_basic')).toEqual({ ok: false, reason: 'not_in_inventory' });
  });
});

describe('usar itens da barra', () => {
  it('ração e petisco entram sozinhos na barra; a vassoura continua ativa', () => {
    const { session } = newSession();
    session.buy('item.cat_food_basic');
    session.buy('item.cat_treat_biscuit');
    expect(session.state.hotbar.slots.slice(0, 3)).toEqual(['item.broom', 'item.cat_food_basic', 'item.cat_treat_biscuit']);
    expect(session.activeItem()).toBe('item.broom');
  });

  it('a ração escolhida é a que vai para a tigela (simples ou premium)', () => {
    const { session, events } = newSession();
    startInCafe(session);
    session.buy('item.cat_food_basic');
    session.buy('item.cat_food_premium');
    buyAndPlace(session, 'item.food_bowl', [14, 9]);
    session.selectHotbarItem('item.cat_food_premium');
    expect(session.feedFromBowl(session.bowlNear([[14, 8]])!)).toEqual({ ok: true });
    expect(session.state.inventory['item.cat_food_premium'] ?? 0).toBe(0);
    expect(session.state.inventory['item.cat_food_basic']).toBe(1);
    expect(events.find((e) => e.name === 'cat.fed')?.payload).toMatchObject({ itemId: 'item.cat_food_premium' });
  });

  it('petisco ativo: dá ao gato direto da mochila e ganha pontos', () => {
    const { session } = newSession();
    startInCafe(session);
    session.buy('item.cat_treat_biscuit');
    expect(session.holdingTreat()).toBe(false);
    expect(session.treatCat('cat.first_stray')).toEqual({ ok: false, reason: 'needs_treat' });
    session.selectHotbarItem('item.cat_treat_biscuit');
    expect(session.holdingTreat()).toBe(true);
    const before = session.state.relationships['player|cat.first_stray'] ?? 0;
    expect(session.treatCat('cat.first_stray')).toEqual({ ok: true });
    expect(session.state.relationships['player|cat.first_stray']).toBe(before + content.relationships.treatFirstPoints);
    expect(session.state.inventory['item.cat_treat_biscuit'] ?? 0).toBe(0);
  });
});

describe('evolução das receitas', () => {
  it('o café começa só com o café preto; as outras destrancam com clientes atendidos, com aviso', () => {
    const { session, events } = newSession();
    session.start(true);
    const unlocked = () => session.service.unlockedRecipes().map((r) => r.id);
    expect(unlocked()).toEqual(['recipe.black_coffee']);
    session.state.service.served = 15;
    session.service.toggleMenu('recipe.black_coffee'); // qualquer ação avança a história
    expect(unlocked()).toContain('recipe.black_tea');
    expect(events.filter((e) => e.name === 'recipe.unlocked').map((e) => e.payload)).toEqual([{ recipeId: 'recipe.black_tea' }]);
    // Avisa uma vez só.
    session.service.toggleMenu('recipe.black_coffee');
    expect(events.filter((e) => e.name === 'recipe.unlocked')).toHaveLength(1);
  });

  it('o equipamento e os ingredientes só aparecem quando alguma receita destrancada usa eles', () => {
    const { session } = newSession();
    expect(session.itemUnlocked('item.coffee_machine')).toBe(true);
    expect(session.itemUnlocked('item.coffee_ground')).toBe(true);
    expect(session.itemUnlocked('item.teapot')).toBe(false);
    expect(session.itemUnlocked('item.tea_black_bag')).toBe(false);
    expect(session.buy('item.teapot')).toEqual({ ok: false, reason: 'locked' });
    session.state.service.served = 15;
    learnRecipes(session);
    expect(session.itemUnlocked('item.teapot')).toBe(true);
    expect(session.itemUnlocked('item.tea_black_bag')).toBe(true);
    // O forno só com o pão de queijo; móveis e coisas de gato não mudam.
    expect(session.itemUnlocked('item.oven')).toBe(false);
    expect(session.itemUnlocked('item.table_round')).toBe(true);
    expect(session.itemUnlocked('item.honey')).toBe(false); // nenhuma receita usa mel ainda
  });

  it('save antigo: receitas já destrancadas não avisam de novo ao abrir', () => {
    const { session, events } = newSession();
    session.state.service.served = 20;
    session.start(false);
    expect(events.some((e) => e.name === 'recipe.unlocked')).toBe(false);
  });
});

describe('meus gatos', () => {
  it('ficha do gato abrigado: nome, personalidade, corações, comeu hoje e dias no café', () => {
    const { session } = newSession();
    expect(session.catProfiles()).toEqual([]);
    startInCafe(session);
    const [p] = session.catProfiles();
    expect(p).toMatchObject({ id: 'cat.first_stray', name: 'Botinhas', variant: 'ruivo', personality: 'brave', hearts: 0, maxHearts: 10, fedToday: false, daysInCafe: 1 });
    finishPrologue(session); // come (pontinhos de afeto) e o dia vira
    expect(session.catProfiles()[0]).toMatchObject({ hearts: 0, fedToday: false, daysInCafe: 2 });
    session.state.day = 7;
    expect(session.catProfiles()[0]!.daysInCafe).toBe(7);
  });

  it('a Tekinha (só lembrança) não aparece', () => {
    const { session } = newSession();
    startInCafe(session);
    expect(session.catProfiles().map((p) => p.id)).not.toContain('cat.tekinha');
  });
});


describe('debug da história e dos cômodos', () => {
  it('pular introdução: conclui até o fim do prólogo, com o gato abrigado e com nome; depois um marco por vez', () => {
    const { session } = newSession(false);
    const n = session.debugCompleteStory('story.prologue_end');
    expect(n).toBeGreaterThan(5);
    expect(session.state.story.completed).toContain('story.prologue_end');
    expect(session.state.story.completed).not.toContain('story.inauguration');
    expect(session.shelteredCats().length).toBeGreaterThan(0);
    expect(session.shelteredCats().every((id) => session.state.cats[id]!.name)).toBe(true);
    const next = session.debugCompleteBeat();
    expect(next).toBeTruthy();
    expect(session.state.story.completed).toContain(next!);
  });

  it('pular introdução: ela fica com o que os roteiros pulados dariam (a chave da padaria, a vassoura)', () => {
    const { session } = newSession(false);
    session.debugCompleteStory('story.prologue_end');
    expect(session.state.flags['received.item.key_bakery']).toBe(true);
    expect(session.state.inventory['item.broom']).toBe(1);
    expect(session.state.flags['seen.scr.realtor_tour']).toBe(true);
    // Save de debug que pulou antes (sem a chave): pular de novo conserta, sem dar a vassoura em dobro.
    delete session.state.flags['received.item.key_bakery'];
    const before = session.state.story.completed.length;
    expect(session.debugCompleteStory('story.prologue_end')).toBe(0);
    expect(session.state.story.completed).toHaveLength(before);
    expect(session.state.flags['received.item.key_bakery']).toBe(true);
    expect(session.state.inventory['item.broom']).toBe(1);
  });

  it('concluir marco (um por vez): o marco da visita da corretora já entrega a chave', () => {
    const { session } = newSession(false);
    for (let i = 0; i < 10 && !session.state.story.completed.includes('story.realtor_tour'); i++) session.debugCompleteBeat();
    expect(session.state.story.completed).toContain('story.realtor_tour');
    expect(session.state.flags['received.item.key_bakery']).toBe(true);
  });

  it('concluir história: todos os marcos; abrir cômodos: todos reformados, com as passagens abertas', () => {
    const { session } = newSession(false);
    session.debugCompleteStory();
    expect(session.state.story.completed).toEqual(expect.arrayContaining(content.story.beats.map((b) => b.id)));
    expect(session.debugCompleteBeat()).toBeNull();
    session.debugUnlockRooms();
    for (const room of content.rooms.rooms) expect(session.roomState(room.id)).toBe('restored');
    for (const d of content.rooms.doors) expect(session.doorState(d.id)).toBe('open');
  });
});

describe('Market: ferramentas', () => {
  it('a varinha (ferramenta vendida no Market) entra no pedido; a vassoura e a bandeja, não', () => {
    const session = new GameSession(content, newGameState(500, 'map.cafe_main'));
    session.debugCompleteStory();
    expect(session.addToOrder('item.cat_wand')).toEqual({ ok: true });
    expect(session.addToOrder('item.broom')).toEqual({ ok: false, reason: 'unknown_item' });
    expect(session.addToOrder('item.tray')).toEqual({ ok: false, reason: 'unknown_item' });
  });
});

describe('Vila Hoje: o "Bzz!" da manhã', () => {
  it('só na primeira manhã depois do prólogo', () => {
    const session = new GameSession(content, newGameState(0, 'map.cafe_main'));
    expect(session.firstNewsMorning()).toBe(false); // antes do prólogo, nada
    session.state.flags['prologue.done'] = true;
    expect(session.firstNewsMorning()).toBe(true);
    expect(session.firstNewsMorning()).toBe(false);
  });
});

describe('Inauguração com o gatinho doente no meio', () => {
  it('a meta da inauguração (data marcada) continua ativa com o marco exclusivo do gato doente', () => {
    const session = new GameSession(storyContent, newGameState(0, 'map.cafe_main', 600));
    session.debugCompleteStory('story.first_customer');
    const done = session.state.story.completed;
    if (done.includes('story.vet_visit')) done.splice(done.indexOf('story.vet_visit'), 1);
    const ids = session.goals().map((g) => g.beatId);
    expect(ids).toContain('story.vet_visit');
    expect(ids).toContain('story.inauguration');
  });
});

describe('Market aos poucos: plantas para a inauguração', () => {
  it('com o café aberto (a meta da inauguração pede 3 plantas), as plantas já estão à venda', () => {
    const session = new GameSession(storyContent, newGameState(500, 'map.cafe_main', 600));
    session.debugCompleteStory('story.first_customer');
    expect(session.state.flags['cafe.open']).toBe(true);
    expect(session.itemUnlocked('item.plant_pot')).toBe(true);
    expect(session.itemUnlocked('item.cactus')).toBe(true);
    expect(session.state.business).not.toBe('inaugurated');
  });
});
