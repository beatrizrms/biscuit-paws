// Arco da Dona Neusa e do pão do seu Antônio (decisão 317, docs/ROTEIRO_C1.md): a lata no porão, a conversa, a aula
// de domingo e a visita no quintal, com as peças novas da história (point, talk, hearts, servedRecipe, afterBeat).
import { describe, expect, it } from 'vitest';
import { newsForDay } from '../../src/core/jobs';
import { pairKey, PLAYER, pointsForHearts } from '../../src/core/relationships';
import { weekdayOf } from '../../src/core/schedule';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { recordServed } from '../../src/core/stats';
import { loadContent } from './content';

const content = loadContent();
const ARC = ['story.antonio_tin', 'story.neusa_tin', 'story.neusa_tin_visit', 'story.neusa_lesson', 'story.neusa_yard'];
const START = content.seasons.startWeekday;
const nextWeekday = (from: number, weekday: number) => Array.from({ length: 7 }, (_, i) => from + i).find((d) => weekdayOf(d, START) === weekday)!;

/** Tudo da história antes do arco já feito; o porão pronto há `basementDays` dias. */
function cafe(day = 80, basementDays = 3) {
  const state = newGameState(500, 'map.cafe_main', 10 * 60);
  const session = new GameSession(content, state);
  state.day = day;
  Object.assign(state.flags, { 'prologue.done': true, 'met.old_neighbor': true });
  for (const b of content.story.beats) {
    if (ARC.includes(b.id)) continue;
    state.story.completed.push(b.id);
    state.story.completedOn[b.id] = day - 30;
  }
  state.story.completedOn['story.back_room'] = day - basementDays;
  const advance = () => session['advanceStory']();
  return { state, session, advance };
}

const tinPoint = (session: GameSession) => session.pendingJobPoints('map.cafe_main').find((p) => p.id === 'pt.antonio_tin');

describe('Dona Neusa: a lata de receitas', () => {
  it('o "!" aparece 3 dias depois do porão pronto, e o E entrega a lata', () => {
    const early = cafe(80, 2);
    expect(tinPoint(early.session)).toBeUndefined();
    const { state, session } = cafe(80, 3);
    expect(tinPoint(session)?.at).toEqual([24, 4]);
    expect(session.doJobPoint('pt.antonio_tin').ok).toBe(true);
    expect(state.inventory['item.antonio_recipe_tin']).toBe(1);
    expect(state.story.completed).toContain('story.antonio_tin');
    expect(tinPoint(session)).toBeUndefined();
    expect(session.goals().some((g) => g.beatId === 'story.neusa_tin')).toBe(true);
  });

  it('a conversa com ela no passeio conta a história no lugar da fala do dia e vale corações', () => {
    const { state, session } = cafe();
    session.doJobPoint('pt.antonio_tin');
    expect(session.neighborHasChat('npc.neusa')).toBe(true);
    const before = state.relationships[pairKey(PLAYER, 'npc.neusa')] ?? 0;
    expect(session.storyTalk('npc.neusa')).toBe('dlg.neusa_antonio');
    expect(state.story.completed).toContain('story.neusa_tin');
    expect((state.relationships[pairKey(PLAYER, 'npc.neusa')] ?? 0) - before).toBeGreaterThanOrEqual(30);
    // Uma vez só: depois, a conversa do dia de sempre.
    expect(session.storyTalk('npc.neusa')).toBeNull();
  });

  it('nada trava: sem encontrar com ela em 4 dias, ela bate no café', () => {
    const { state, session, advance } = cafe();
    session.doJobPoint('pt.antonio_tin');
    const scripts: string[] = [];
    session.bus.on('script.requested', ({ scriptId }) => scripts.push(scriptId));
    state.day += 3;
    advance();
    expect(scripts).toEqual([]);
    state.day += 1;
    advance();
    expect(scripts).toEqual(['scr.neusa_tin_visit']);
    expect(state.story.completed).toEqual(expect.arrayContaining(['story.neusa_tin_visit', 'story.neusa_tin']));
  });
});

describe('Dona Neusa: a aula e o quintal', () => {
  it('ensina o pão de domingo no domingo de manhã, no café', () => {
    const { state, session, advance } = cafe();
    session.doJobPoint('pt.antonio_tin');
    session.storyTalk('npc.neusa');
    expect(session.service.recipeStatus('recipe.antonio_bread')).toBe('locked');
    const sunday = nextWeekday(state.day + 1, 6);
    state.day = sunday - 1; // sábado: ainda não
    advance();
    expect(state.story.completed).not.toContain('story.neusa_lesson');
    state.day = sunday;
    state.time = 12 * 60; // domingo, mas tarde demais
    advance();
    expect(state.story.completed).not.toContain('story.neusa_lesson');
    state.time = 8 * 60;
    advance();
    expect(state.story.completed).toContain('story.neusa_lesson');
    expect(session.service.recipeStatus('recipe.antonio_bread')).not.toBe('locked');
    expect(state.inventory['item.honey']).toBeGreaterThanOrEqual(1);
  });

  it('o fim: quintal pronto, 4 corações e 10 pães vendidos; ela vem ao quintal, sai a manchete e a conquista dá a foto', () => {
    const { state, session, advance } = cafe();
    session.doJobPoint('pt.antonio_tin');
    session.storyTalk('npc.neusa');
    state.flags['taught.recipe.antonio_bread'] = true;
    state.story.completed.push('story.neusa_lesson');
    state.story.completedOn['story.neusa_lesson'] = state.day;
    state.rooms['room.backyard'] = 'restored';
    state.relationships[pairKey(PLAYER, 'npc.neusa')] = pointsForHearts(content.relationships, 'npc.neusa', 3);
    expect(session.goals().some((g) => g.beatId === 'story.neusa_yard')).toBe(false); // corações de menos
    state.relationships[pairKey(PLAYER, 'npc.neusa')] = pointsForHearts(content.relationships, 'npc.neusa', 4);
    const goal = () => session.goals().find((g) => g.beatId === 'story.neusa_yard');
    expect(goal()?.steps[0]?.progress).toEqual([0, 10]);
    for (let i = 0; i < 10; i++) recordServed(state.stats, 'recipe.antonio_bread');
    expect(goal()?.steps[0]?.done).toBe(true);
    state.time = 11 * 60;
    session.setPlayerCell([10, 5]); // no salão: ela espera no quintal
    advance();
    expect(state.story.completed).not.toContain('story.neusa_yard');
    session.setPlayerCell([37, 9]);
    advance();
    expect(state.story.completed).toContain('story.neusa_yard');
    expect(state.flags['arc.neusa']).toBe(true);
    expect(session.milestoneValues().storyArcs).toBe(1);
    advance(); // a conquista é conferida na próxima volta da história (o relógio faz isso a cada minuto)
    expect(state.milestones.reached['milestone.stories_1']).toBeDefined();
    expect(state.inventory['item.antonio_photo']).toBe(1);
    // A manchete sai no dia seguinte (só nele).
    const done = state.story.completedOn;
    expect(newsForDay(content.news, state.day + 1, undefined, done).map((n) => n.id)).toEqual(['news.antonio_bread']);
    expect(newsForDay(content.news, state.day + 2, undefined, done).map((n) => n.id)).not.toContain('news.antonio_bread');
  });

  it('a foto do seu Antônio não aparece à venda e a receita usa ingredientes que existem', () => {
    const photo = content.items['item.antonio_photo']!;
    expect(photo.tags).not.toContain('decor');
    const bread = content.recipes['recipe.antonio_bread']!;
    for (const id of Object.keys(bread.ingredients)) expect(content.items[id]).toBeDefined();
    expect(content.milestones.milestones.find((m) => m.id === 'milestone.stories_1')?.reward.ids).toEqual(['item.antonio_photo']);
  });
});
