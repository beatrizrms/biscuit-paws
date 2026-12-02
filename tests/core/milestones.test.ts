import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { EventName } from '../../src/core/events';
import { milestoneRefs, validateMilestones, type MilestonesData } from '../../src/core/milestones';
import { knownIds, parseSave } from '../../src/core/save';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';
import { learnRecipes } from './learn';

const content = loadContent();
const known = knownIds(content);

function cafe() {
  const state = newGameState(500, 'map.cafe_main', 9 * 60);
  state.flags['has.cat'] = true;
  const session = new GameSession(content, state);
  const events: { name: EventName; payload: unknown }[] = [];
  session.bus.onAny((name, payload) => events.push({ name, payload }));
  const reached = () => events.filter((e) => e.name === 'milestone.reached').map((e) => (e.payload as { milestoneId: string }).milestoneId);
  return { session, state, events, reached };
}

describe('selos: dados', () => {
  const data: MilestonesData = {
    schemaVersion: 1,
    tracks: [
      { id: 'customers', name: 'Clientes', kind: 'count', stat: 'served' },
      { id: 'care', name: 'Cuidado', kind: 'streak', stat: 'streak.cats_cared' },
    ],
    milestones: [
      { id: 'milestone.a', track: 'customers', name: 'A', at: 5, reward: { kind: 'recipe', ids: ['recipe.x'] } },
      { id: 'milestone.b', track: 'care', name: 'B', at: 3, reward: { kind: 'room', ids: ['room.y'] } },
    ],
  };
  const exists = () => true;

  it('os dados do jogo passam na validação', () => {
    const refs = milestoneRefs([content.story, content.rooms, content.festivals, content.business]);
    expect(validateMilestones(content.milestones, exists, refs)).toEqual([]);
    expect(refs).toContain('milestone.customers_40');
  });

  it('sequência só dá presente ou receita bônus, e não segura a história', () => {
    const errors = validateMilestones(data, exists, ['milestone.b', 'milestone.c']);
    expect(errors.join('\n')).toMatch(/milestone.b" é de sequência: só presentes/);
    expect(errors.join('\n')).toMatch(/"milestone.b" é de sequência e não pode segurar/);
    expect(errors.join('\n')).toMatch(/selo que não existe "milestone.c"/);
  });

  it('acusa recompensa que não existe', () => {
    expect(validateMilestones(data, (kind) => kind !== 'recipe', []).join()).toMatch(/dá recipe que não existe "recipe.x"/);
  });

  it('acha os selos citados dentro de all/any/not', () => {
    expect(milestoneRefs({ all: [{ beat: 'x' }, { not: { milestone: 'milestone.a' } }, { any: [{ milestone: 'milestone.b' }] }] })).toEqual(['milestone.a', 'milestone.b']);
  });
});

describe('selos na sessão', () => {
  it('15 clientes: o selo sai uma vez e o chá preto destranca', () => {
    const { session, state, reached } = cafe();
    expect(session.service.recipeStatus('recipe.black_tea')).toBe('locked');
    state.service.served = 15;
    session.start(false);
    learnRecipes(session);
    expect(reached()).toEqual(['milestone.customers_6']);
    expect(state.milestones.reached['milestone.customers_6']).toBe(state.day);
    expect(session.service.recipeStatus('recipe.black_tea')).not.toBe('locked');
    session.addReputation(1, 'teste');
    expect(reached()).toEqual(['milestone.customers_6']);
  });

  it('o porão espera a inauguração: 40 clientes sem inaugurar, o selo fica bloqueado', () => {
    const { session, state, reached } = cafe();
    state.service.served = 40;
    session.start(false);
    learnRecipes(session);
    expect(reached()).not.toContain('milestone.customers_40');
    const track = session.milestoneTracks().find((t) => t.track.id === 'customers')!;
    // Antes da inauguração: só o chá preto e o suco; o latte (25) também espera a inauguração.
    expect(track.next).toMatchObject({ def: { id: 'milestone.customers_25' }, value: 25, blocked: true });
    expect(track.reached.map((m) => m.id)).toEqual(['milestone.customers_6', 'milestone.customers_15']);
    // Falta só o porão (40) depois do latte.
    expect(track.hidden).toBe(1);
    // As outras receitas contam desde a inauguração: antes dela, 0.
    const open = session.milestoneTracks().find((t) => t.track.id === 'customers_open')!;
    expect(open.reached).toEqual([]);
    expect(open.next?.value).toBe(0);
  });

  it('a reputação que cai não tira o selo', () => {
    const { session, state, reached } = cafe();
    session.addReputation(25, 'teste');
    expect(reached()).toContain('milestone.reputation_20');
    session.addReputation(-20, 'teste');
    expect(state.milestones.reached['milestone.reputation_20']).toBeDefined();
    const rep = session.milestoneTracks().find((t) => t.track.id === 'reputation')!;
    expect(rep.reached.map((m) => m.id)).toEqual(['milestone.reputation_20']);
    expect(rep.next?.value).toBe(5);
  });

  it('a árvore de gato só aparece no Market com 3 gatos já abrigados (adotado conta)', () => {
    const { session, state } = cafe();
    expect(session.itemUnlocked('item.cat_tree')).toBe(false);
    for (const id of ['cat.a', 'cat.b', 'cat.c']) state.cats[id] = { sheltered: id !== 'cat.c', name: id, map: 'map.cafe_main', shelteredOn: 1, health: 80, sickness: null };
    expect(session.itemUnlocked('item.cat_tree')).toBe(true);
    expect(session.itemUnlocked('item.cat_condo')).toBe(false);
  });

  it('sequência de 3 dias sem desistência: o vaso de flores vai para a mochila', () => {
    const { session, state, reached } = cafe();
    state.stats.streaks.no_gave_up = { current: 3, best: 3 };
    session.start(false);
    learnRecipes(session);
    expect(reached()).toEqual(['milestone.no_gave_up_3']);
    expect(state.inventory['item.flower_vase']).toBe(1);
  });

  it('3 dias de bigodes bem cuidados: três petiscos', () => {
    const { session, state } = cafe();
    state.stats.streaks.cats_cared = { current: 0, best: 3 };
    session.start(false);
    learnRecipes(session);
    expect(state.inventory['item.cat_treat_biscuit']).toBe(3);
  });

  it('7 dias de bigodes bem cuidados: a receita bônus do biscoito de patinha', () => {
    const { session, state } = cafe();
    expect(session.service.recipeStatus('recipe.paw_cookie')).toBe('locked');
    state.stats.streaks.cats_cared = { current: 7, best: 7 };
    session.start(false);
    learnRecipes(session);
    expect(session.service.recipeStatus('recipe.paw_cookie')).not.toBe('locked');
  });
});

describe('selos no save', () => {
  it('save_v28 guarda os selos; selo que sumiu dos dados é esquecido', () => {
    const { state } = parseSave(readFileSync('tests/fixtures/save_v28.json', 'utf8'), known);
    expect(state.milestones).toEqual({ reached: { 'milestone.customers_6': 4, 'milestone.customers_15': 7, 'milestone.customers_25': 11 } });
  });

  it('save antigo (v27): a primeira conferida anota os selos que já valem, sem avisar nem dar presente', () => {
    const old = JSON.parse(readFileSync('tests/fixtures/save_v27.json', 'utf8'));
    old.service = { ...old.service, served: 30 };
    old.stats.streaks.no_gave_up = { current: 4, best: 4 };
    const { state } = parseSave(JSON.stringify(old), known);
    expect(state.milestones.catchUp).toBe(true);
    const session = new GameSession(content, state);
    const events: string[] = [];
    session.bus.onAny((name) => events.push(name));
    session.start(false);
    learnRecipes(session);
    expect(Object.keys(state.milestones.reached).sort()).toEqual([
      'milestone.cats_cared_3', // o fixture tem 11 dias de bigodes bem cuidados
      'milestone.cats_cared_7',
      'milestone.customers_15',
      'milestone.customers_25',
      'milestone.customers_6',
      'milestone.no_gave_up_3',
    ]);
    expect(state.milestones.catchUp).toBeUndefined();
    expect(events).not.toContain('milestone.reached');
    expect(state.inventory['item.flower_vase']).toBeUndefined();
    expect(state.inventory['item.cat_treat_biscuit']).toBeUndefined();
  });
});

describe('meta longa (o próximo selo no balão)', () => {
  it('sem meta da história, aponta o selo mais perto, com o progresso; sem selos pela frente, nada', () => {
    const state = newGameState(500, 'map.cafe_main', 10 * 60);
    state.story.completed.push(...content.story.beats.map((b) => b.id));
    state.service.served = 9;
    const session = new GameSession(content, state);
    const next = session.nextAchievement()!;
    expect(next).not.toBeNull();
    expect(next.value).toBeLessThan(next.at);
    // É o de maior fração entre as trilhas abertas.
    const ratios = session.milestoneTracks().filter((t) => t.next && !t.next.blocked && t.next.value < t.next.def.at).map((t) => t.next!.value / t.next!.def.at);
    expect(next.value / next.at).toBe(Math.max(...ratios));
    // Todos conquistados: nada.
    for (const m of content.milestones.milestones) state.milestones.reached[m.id] = 1;
    expect(session.nextAchievement()).toBeNull();
  });
});

describe('ritmo das receitas: o inverno antes da inauguração', () => {
  const inaugurate = (session: GameSession) => (session as unknown as { applyEffect(e: unknown): void }).applyEffect({ setBusiness: 'inaugurated' });
  const recipes = (session: GameSession) => session.service.unlockedRecipes().map((r) => r.id);

  it('antes da inauguração, mesmo com muitos clientes, só café preto, chá preto e suco; o latte chega na inauguração', () => {
    const { session, state } = cafe();
    state.service.served = 120;
    session.start(false);
    learnRecipes(session);
    expect(recipes(session)).toEqual(expect.arrayContaining(['recipe.black_coffee', 'recipe.black_tea', 'recipe.orange_juice']));
    for (const id of ['recipe.cafe_latte', 'recipe.cheese_bread', 'recipe.green_tea', 'recipe.hot_chocolate']) expect(recipes(session)).not.toContain(id);
    // Inaugurou: o latte vem junto; o resto conta os clientes dali em diante (não sai tudo de uma vez).
    inaugurate(session);
    session.start(false);
    learnRecipes(session);
    expect(state.service.servedAtOpening).toBe(120);
    expect(recipes(session)).toContain('recipe.cafe_latte');
    expect(recipes(session)).not.toContain('recipe.cheese_bread');
    state.service.served = 120 + 60;
    session.start(false);
    learnRecipes(session);
    expect(recipes(session)).toContain('recipe.cheese_bread');
    expect(recipes(session)).not.toContain('recipe.green_tea');
  });

  it('save inaugurado sem o registro (de antes desta regra): conta o total, nada some', () => {
    const { session, state } = cafe();
    state.business = 'inaugurated';
    state.service.served = 240;
    session.start(false);
    learnRecipes(session);
    expect(session.servedSinceOpening()).toBe(240);
    expect(recipes(session)).toEqual(expect.arrayContaining(['recipe.cheese_bread', 'recipe.green_tea', 'recipe.strawberry_juice']));
  });

  it('antes da inauguração, o intervalo entre clientes dobra (service.softOpenArrivalFactor)', () => {
    expect(content.service.softOpenArrivalFactor).toBe(2);
  });
});

describe('metas da estação (contador que zera)', () => {
  const day = (season: string, d = 1) => content.seasons.order.indexOf(season) * content.seasons.daysPerSeason + d;
  const open = (d: number) => {
    const state = newGameState(5000, 'map.cafe_main', 9 * 60);
    state.day = d;
    state.business = 'inaugurated';
    state.service.servedAtOpening = 0;
    const session = new GameSession(content, state);
    session.start(false);
    return { session, state };
  };
  const serve = (state: ReturnType<typeof open>['state'], n: number) => {
    state.stats.today.served += n;
    state.service.served += n;
  };

  it('200 clientes na estação: a primeira da fila dela; 450: a segunda; mais nenhuma nesta estação', () => {
    const { session, state } = open(day('spring', 3));
    const tick = () => session.tickClock(1 / content.dayNight.minutesPerSecond);
    serve(state, 199);
    tick();
    expect(state.milestones.reached['milestone.season_spring_1']).toBeUndefined();
    const view = session.milestoneTracks().find((t) => t.track.id === 'season_spring')!;
    expect(view.next).toMatchObject({ def: { id: 'milestone.season_spring_1' }, at: 200, value: 199 });
    expect(session.milestoneTracks().some((t) => t.track.id === 'season_summer')).toBe(false);
    serve(state, 1);
    tick();
    expect(state.milestones.reached['milestone.season_spring_1']).toBe(state.day);
    serve(state, 1000);
    tick();
    expect(state.milestones.reached['milestone.season_spring_2']).toBe(state.day);
    expect(state.milestones.reached['milestone.season_spring_3']).toBeUndefined();
    expect(session.milestoneTracks().find((t) => t.track.id === 'season_spring')!.next).toBeNull();
  });

  it('no ano seguinte o contador zerou e a fila continua de onde parou', () => {
    const year = content.seasons.daysPerSeason * content.seasons.order.length;
    const { session, state } = open(day('spring', 2) + year);
    state.milestones.reached['milestone.season_spring_1'] = day('spring', 10);
    // Os clientes do ano passado não contam (o registro só tem os dias desta estação).
    state.stats.days = [{ day: day('spring', 10), open: true, served: 500, gaveUp: 0, earned: 0, doses: {}, cats: 0, untreated: 0 }];
    expect(session.servedThisSeason()).toBe(0);
    serve(state, 200);
    session.tickClock(1 / content.dayNight.minutesPerSecond);
    expect(state.milestones.reached['milestone.season_spring_2']).toBe(state.day);
    expect(state.milestones.reached['milestone.season_spring_3']).toBeUndefined();
  });

  it('toda receita tem de onde vir: uma conquista, uma festa, a história ou o começo', () => {
    const fromMilestone = new Set(content.milestones.milestones.flatMap((m) => (m.reward.kind === 'recipe' ? m.reward.ids : [])));
    // A história ensina (ex.: o pão do seu Antônio, decisão 317): um marco marca a flag do unlock.
    const storyFlags = content.story.beats.flatMap((b) => b.effects.flatMap((e) => ('setFlag' in e ? [e.setFlag] : [])));
    for (const r of Object.values(content.recipes)) {
      const u = JSON.stringify(r.unlock ?? {});
      const fromStory = storyFlags.some((f) => u === JSON.stringify({ flag: f }));
      const ok = !r.unlock || fromMilestone.has(r.id) || fromStory || u.includes('business') || u.includes('christmasTreat');
      expect(ok, r.id).toBe(true);
    }
  });
});

describe('save de antes das metas da estação', () => {
  it('conquista cujas receitas ela já sabe fica conquistada no dia em que aprendeu (sem tela, sem gastar a meta)', () => {
    const state = newGameState(5000, 'map.cafe_main', 9 * 60);
    state.day = content.seasons.daysPerSeason + 5; // primavera
    state.flags['recipe.known.recipe.strawberry_tart_slice'] = true;
    state.flags['recipe.known.recipe.iced_berry_tea'] = true;
    state.recipesOn['recipe.strawberry_tart_slice'] = 3;
    state.recipesOn['recipe.iced_berry_tea'] = 3;
    const session = new GameSession(content, state);
    expect(state.milestones.reached['milestone.season_spring_1']).toBe(3);
    expect(state.milestones.reached['milestone.season_spring_2']).toBeUndefined();
    // A meta desta primavera continua: a primeira dela agora dá a próxima da fila.
    state.business = 'inaugurated';
    state.service.servedAtOpening = 0;
    const view = session.milestoneTracks().find((t) => t.track.id === 'season_spring')!;
    expect(view.next).toMatchObject({ def: { id: 'milestone.season_spring_2' }, at: 200 });
  });
});
