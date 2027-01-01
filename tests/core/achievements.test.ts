import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateAchievements } from '../../src/core/achievements';
import type { EventName } from '../../src/core/events';
import { validateRecipeBook } from '../../src/core/recipeBook';
import { knownIds, parseSave, serializeSave } from '../../src/core/save';
import { GameSession } from '../../src/core/session';
import { newGameState, type GameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();
const known = knownIds(content);

function play(state: GameState = newGameState(500, 'map.cafe_main', 9 * 60)) {
  const session = new GameSession(content, state);
  const events: { name: EventName; payload: unknown }[] = [];
  session.bus.onAny((name, payload) => events.push({ name, payload }));
  const earned = () => events.filter((e) => e.name === 'achievement.earned').map((e) => (e.payload as { achievementId: string }).achievementId);
  return { session, state: session.state, events, earned };
}

describe('conquistas', () => {
  it('dados: 24 conquistas válidas', () => {
    expect(validateAchievements(content.achievements)).toEqual([]);
    expect(content.achievements.achievements).toHaveLength(24);
    const bad = { ...content.achievements, achievements: [{ id: 'x', group: 'nope', name: 'X', hint: 'x', stat: 'served' as const, frame: 'gold' as const, image: '' }] };
    expect(validateAchievements(bad).length).toBeGreaterThanOrEqual(3);
  });

  it('sai uma vez só, com o dia, e sem moedas', () => {
    const { session, state, earned } = play();
    state.day = 9;
    const money = state.money;
    for (let i = 0; i < 25; i++) session.bus.emit('cat.treated', { catId: 'cat.x', itemId: 'item.x', heart: false });
    expect(earned()).toEqual(['achievement.treat_time']);
    expect(state.achievements.earned).toEqual({ 'achievement.treat_time': 9 });
    expect(state.money).toBe(money);
  });

  it('contadores: louça pela quantidade, só 5 estrelas, adoção que saiu do café', () => {
    const { session, state } = play();
    session.bus.emit('dish.washed', { count: 3 });
    session.bus.emit('customer.left', { customerId: 'c1', happy: true, stars: 4 });
    session.bus.emit('customer.left', { customerId: 'c2', happy: true, stars: 5 });
    session.bus.emit('cat.adopted', { catId: 'cat.a', verdict: 'ok', leftCafe: false });
    session.bus.emit('cat.adopted', { catId: 'cat.b', verdict: 'good', leftCafe: true });
    session.bus.emit('adoption_online.adopted', { cats: ['cat.c', 'cat.d'] });
    expect(state.achievements.counts).toEqual({ dishes: 3, fiveStars: 1, adoptions: 3 });
  });

  it('a noite em claro é ficar até as 2h, não a hora-limite de dia normal', () => {
    for (const [reason, n] of [['curfew', 0], ['sleep', 0], ['tired', 1]] as const) {
      const { session, state } = play();
      session.endDay(reason);
      expect(state.achievements.counts.lateNights ?? 0).toBe(n);
    }
  });

  it('secreta: escondida até sair', () => {
    const { session, state } = play();
    const joca = () => session.achievementAlbum().groups.flatMap((g) => g.items).find((i) => i.def.id === 'achievement.four_paws')!;
    expect(joca().hidden).toBe(true);
    state.friends['npc.joca'] = { tastes: { 'recipe.bread': 'liked' } };
    session.bus.emit('dish.washed', { count: 1 });
    expect(joca()).toMatchObject({ hidden: false, day: state.day });
  });

  it('save antigo: as que já valiam entram num aviso só, e não repetem', () => {
    const { state } = parseSave(readFileSync('tests/fixtures/save_v44.json', 'utf8'), known);
    expect(state.achievements.catchUp).toBe(true);
    const a = play(state);
    a.session.start(false);
    const count = Object.keys(state.achievements.earned).length;
    expect(count).toBeGreaterThan(0);
    expect(Object.values(state.achievements.earned).every((d) => d === 0)).toBe(true);
    expect(a.events.filter((e) => e.name === 'achievements.caught_up').map((e) => e.payload)).toEqual([{ count }]);
    expect(a.earned()).toEqual([]);
    const again = play(parseSave(serializeSave(state, new Date(0)), known).state);
    again.session.start(false);
    expect(again.events.some((e) => e.name === 'achievements.caught_up')).toBe(false);
  });
});

describe('save v45', () => {
  it('guarda as conquistas e o livro; lixo sai', () => {
    const { state } = parseSave(readFileSync('tests/fixtures/save_v45.json', 'utf8'), known);
    expect(state.achievements).toEqual({ earned: { 'achievement.first_friend': 3, 'achievement.open_doors': 4 }, counts: { treats: 7 }, partySeasons: ['spring'] });
    expect(state.recipeBook).toEqual({ startedOn: 7 });
  });
});

describe('livro de receitas', () => {
  it('dados: cada receita do cardápio num capítulo só', () => {
    expect(content.recipeBook.chapters.flatMap((c) => c.recipes)).toHaveLength(Object.values(content.recipes).filter((r) => !r.special).length);
    const short = { ...content.recipeBook, chapters: content.recipeBook.chapters.slice(1) };
    expect(validateRecipeBook(short, Object.values(content.recipes), new Set(['npc.neusa', 'npc.camila']), { items: new Set(['item.recipe_book']), dialogues: new Set(Object.keys(content.dialogue)) }).join()).toMatch(/sem capítulo/);
  });

  const pass = (session: ReturnType<typeof play>['session'], m: number) => {
    for (let i = 0; i < m; i++) session.tickClock(1 / content.dayNight.minutesPerSecond);
  };

  /** O café funcionando, com uma mesa e uma cadeira, no dia e na hora da visita. */
  function visitDay(day = 14) {
    const p = play();
    const { state } = p;
    Object.assign(state.flags, { 'prologue.done': true, 'met.old_neighbor': true, 'seen.scr.gabi_visit': true });
    state.business = 'soft_open';
    state.service.served = 15;
    const beats = content.story.beats;
    state.story.completed.push(...beats.slice(0, beats.findIndex((b) => b.id === 'story.chairs') + 1).map((b) => b.id));
    state.placed.push({ uid: 'c', item: 'item.counter_single', at: [7, 5] }, { uid: 'tp', item: 'item.teapot', at: [7, 5] }, { uid: 't', item: 'item.table_round', at: [10, 8] }, { uid: 'ch', item: 'item.chair_front', at: [11, 8] });
    for (const id of ['recipe.black_coffee', 'recipe.black_tea']) state.flags[`recipe.known.${id}`] = true;
    state.recipesOn['recipe.black_tea'] = 7;
    state.day = day;
    state.time = 11 * 60;
    return p;
  }

  it('a Camila visita a partir do dia 14, com o café aberto, o chá conhecido e num dia calmo', () => {
    const { session, state } = visitDay();
    expect(session.service.isOpen()).toBe(true);
    expect(session.recipeBookPending()).toBe(true);
    const no = (change: () => void, undo: () => void) => {
      change();
      expect(session.recipeBookPending()).toBe(false);
      undo();
      expect(session.recipeBookPending()).toBe(true);
    };
    no(() => (state.day = 13), () => (state.day = 14));
    no(() => (state.time = 9 * 60 + 30), () => (state.time = 11 * 60));
    no(() => (state.time = 17 * 60), () => (state.time = 11 * 60));
    no(() => (state.day = 18), () => (state.day = 15)); // o sorteio do amigo secreto
    no(() => delete state.flags['recipe.known.recipe.black_tea'], () => (state.flags['recipe.known.recipe.black_tea'] = true));
  });

  it('a inauguração em andamento não segura a visita; um cartaz colado espera a Jacque vir antes', () => {
    const { session, state } = visitDay();
    state.story.completed.push('story.first_customer');
    expect(session.exclusiveActive()).toBe(true);
    expect(session.recipeBookPending()).toBe(true);
    state.story.completed.push('story.first_poster');
    state.story.completedOn['story.first_poster'] = 14;
    expect(session.recipeBookPending()).toBe(false);
    state.story.completed.push('story.jacque_meet_poster');
    state.story.completedOn['story.jacque_meet_poster'] = 15;
    state.day = 15;
    expect(session.recipeBookPending()).toBe(false);
    state.day = 16;
    expect(session.recipeBookPending()).toBe(true);
  });

  it('o livro vai para a mochila, e os dois passam a se conhecer', () => {
    const { session, state, earned } = visitDay();
    expect(session.friendKnown('npc.camila')).toBe(false);
    session.startRecipeBook();
    session.startRecipeBook();
    expect(state.inventory['item.recipe_book']).toBe(1);
    expect(session.friendKnown('npc.camila')).toBe(true);
    expect(session.recipeBookPending()).toBe(false);
    expect(earned()).toContain('achievement.first_page');
    const book = session.recipeBook();
    expect(book.known).toBe(2);
    expect(book.chapters[0]!.pages[1]).toMatchObject({ recipeId: 'recipe.black_tea', known: true, day: 7, taughtBy: null });
    expect(book.chapters[1]!.pages[0]!.known).toBe(false);
  });

  it('sem mesa livre a convidada espera sem perder a paciência; com o café fechado, vai embora sem avaliar', () => {
    const { session, state } = visitDay();
    const sv = session.service;
    state.menu = [];
    sv.addGuest('npc.camila', ['recipe.black_tea']);
    const guest = () => state.service.customers.find((c) => c.npc === 'npc.camila');
    expect(guest()!.stage).toBe('queue');
    for (let i = 0; i < 20; i++) pass(session, 15);
    expect(guest()).toBeTruthy();
    while (sv.isOpen()) pass(session, 15);
    pass(session, 1);
    expect(guest()).toBeUndefined();
    expect(state.stats.reviews ?? []).toHaveLength(0);
  });

  it('com mesa e ingredientes, ela senta e pede o chá preto', () => {
    const { session, state } = visitDay();
    const sv = session.service;
    state.menu = ['recipe.black_coffee', 'recipe.black_tea'];
    for (const r of state.menu) {
      for (const [id, n] of Object.entries(content.recipes[r]!.ingredients)) state.pantry[id] = n * 5;
    }
    state.dishes.cup = 4;
    sv.addGuest('npc.camila', ['recipe.black_tea']);
    expect(state.service.customers[0]).toMatchObject({ npc: 'npc.camila', stage: 'waiting', kind: 'table', recipe: 'recipe.black_tea' });
  });

  it('a página conta quem ensinou, as vezes servida e quem ama (só gosto descoberto)', () => {
    const { session, state } = play();
    for (const id of ['recipe.cafe_latte', 'recipe.antonio_bread']) {
      state.flags[`recipe.known.${id}`] = true;
      state.flags[`taught.${id}`] = true;
    }
    state.stats.totals.recipes = { 'recipe.cafe_latte': 50 };
    state.friends['npc.gabi'] = { tastes: { 'recipe.cafe_latte': 'loved' } };
    const pages = session.recipeBook().chapters.flatMap((c) => c.pages);
    expect(pages.find((p) => p.recipeId === 'recipe.cafe_latte')).toMatchObject({ taughtBy: 'npc.gabi', served: 50, stamped: true, lovedBy: ['npc.gabi'] });
    expect(pages.find((p) => p.recipeId === 'recipe.antonio_bread')).toMatchObject({ taughtBy: 'npc.neusa', stamped: false, lovedBy: [] });
  });
});
