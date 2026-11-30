// Camila (ONG Camomila) e Núbia (decisão 313): quando cada uma aparece, onde fica e os favores dos 10 corações.
import { describe, expect, it } from 'vitest';
import { weeklyItemsOn } from '../../src/core/friendRewards';
import { pairKey, PLAYER, pointsForHearts } from '../../src/core/relationships';
import { weekdayOf } from '../../src/core/schedule';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();
const START = content.seasons.startWeekday;
const heartPts = (npc: string, n: number) => pointsForHearts(content.relationships, npc, n);
/** O próximo dia com este dia da semana (0 = segunda). */
const nextWeekday = (from: number, weekday: number) => Array.from({ length: 7 }, (_, i) => from + i).find((d) => weekdayOf(d, START) === weekday)!;

function cafe(day = 60, location = 'map.cafe_main') {
  const state = newGameState(500, location, 10 * 60);
  const session = new GameSession(content, state);
  Object.assign(state.flags, { 'prologue.done': true, 'seen.scr.gabi_visit': true, 'met.old_neighbor': true });
  state.day = day;
  return { state, session };
}
const camilaOnPraca = (session: GameSession) => (session.mapData('map.praca').npcs ?? []).some((n) => n.npc === 'npc.camila');

describe('Camila, da ONG Camomila', () => {
  it('só vira amiga depois do encontro no dia da CED (a cena da campanha traz ela)', () => {
    const { state, session } = cafe();
    expect(session.friendsList().some((f) => f.npc === 'npc.camila')).toBe(false);
    state.flags['seen.scr.ced_meet'] = true;
    expect(session.friendsList().some((f) => f.npc === 'npc.camila')).toBe(true);
    const meet = content.scripts['scr.ced_meet']!.steps;
    expect(meet.some((s) => 'npcSpawn' in s && s.npcSpawn === 'npc.camila')).toBe(true);
    expect(meet.some((s) => 'dialogue' in s && s.dialogue === 'dlg.camila_meet')).toBe(true);
    expect(content.ced.campaign.partner?.npc).toBe('npc.camila');
  });

  it('fica na praça aos sábados, das 9h às 13h, e só depois de conhecida', () => {
    const saturday = nextWeekday(60, 5);
    const { state, session } = cafe(saturday);
    expect(camilaOnPraca(session)).toBe(false); // ainda não conhece
    state.flags['seen.scr.ced_meet'] = true;
    expect(camilaOnPraca(session)).toBe(true);
    state.time = 13 * 60;
    expect(camilaOnPraca(session)).toBe(false);
    state.time = 10 * 60;
    state.day = saturday + 1;
    expect(camilaOnPraca(session)).toBe(false); // domingo
    // Conversa como a Fernanda na clínica (fala do dia) e dá corações.
    state.day = saturday;
    expect(session.neighborChat('npc.camila')).toBeTruthy();
    expect(state.relationships[pairKey(PLAYER, 'npc.camila')] ?? 0).toBeGreaterThan(0);
  });

  it('10 corações: todo sábado chega uma doação, alternando ração e areia', () => {
    const perk = content.friendship.friends.find((f) => f.npc === 'npc.camila')!.rewards!.find((r) => r.hearts === 10)!.perk!;
    expect(perk.kind).toBe('weekly_item');
    if (perk.kind !== 'weekly_item') return;
    const a = weeklyItemsOn(perk, 0);
    const b = weeklyItemsOn(perk, 7);
    expect(a).toEqual({ 'item.cat_food_sack': 1 });
    expect(b).toEqual({ 'item.litter_sack': 1 });
    // No jogo: dois sábados seguidos, uma de cada.
    const saturday = nextWeekday(60, 5);
    const { state, session } = cafe(saturday - 1);
    state.flags['seen.scr.ced_meet'] = true;
    state.relationships[pairKey(PLAYER, 'npc.camila')] = heartPts('npc.camila', 10);
    session.claimFriendRewards('npc.camila');
    for (let i = 0; i < 8; i++) session.endDay('home');
    const got = state.deliveries.filter((d) => d.box?.startsWith('friend.npc.camila')).map((d) => d.item).sort();
    expect(got).toEqual(['item.cat_food_sack', 'item.litter_sack']);
  });

  it('3 corações: ensina a torta de maçã antes da conquista (no outono, a estação dela)', () => {
    const { state, session } = cafe(content.seasons.daysPerSeason * 3 + 5);
    state.flags['seen.scr.ced_meet'] = true;
    expect(session.service.recipeStatus('recipe.apple_pie_slice')).toBe('locked');
    state.relationships[pairKey(PLAYER, 'npc.camila')] = heartPts('npc.camila', 3);
    session.claimFriendRewards('npc.camila');
    expect(session.service.recipeStatus('recipe.apple_pie_slice')).not.toBe('locked');
  });
});

describe('Núbia', () => {
  it('aparece no piquenique das flores: a primeira vez se apresenta; nas seguintes já está na toalha', () => {
    const steps = content.scripts['scr.picnic_party']!.steps;
    const meet = steps.find((s) => 'dialogue' in s && s.dialogue === 'dlg.nubia_meet')!;
    expect(meet.when).toEqual({ not: { flag: 'seen.scr.picnic_party' } });
    const { state, session } = cafe();
    expect(session.friendsList().some((f) => f.npc === 'npc.nubia')).toBe(false);
    state.flags['seen.scr.picnic_party'] = true;
    expect(session.friendsList().some((f) => f.npc === 'npc.nubia')).toBe(true);
  });

  it('vai às festas do quintal junto com os outros amigos (Camila também)', () => {
    const friends = (content.festivalCrowd?.friends ?? []).map((f) => f.npc);
    expect(friends).toEqual(expect.arrayContaining(['npc.camila', 'npc.nubia']));
  });

  it('conta da casa na Noite do sorvete e, uma semana depois, bate no café: mudou para a vila e passeia pela rua de manhã', () => {
    const { state, session } = cafe(80);
    state.story.completed = content.story.beats.filter((b) => !b.id.startsWith('story.nubia')).map((b) => b.id);
    const scripts: string[] = [];
    session.bus.on('script.requested', ({ scriptId }) => scripts.push(scriptId));
    Object.assign(state.flags, { 'seen.scr.picnic_party': true, 'seen.scr.icecream_party': true });
    session.tickClock(2);
    expect(state.story.completed).toContain('story.nubia_house_hunt');
    state.day += 6;
    session.tickClock(2);
    expect(scripts).not.toContain('scr.nubia_moved');
    state.day += 1;
    state.time = 10 * 60 + 5;
    session.tickClock(2);
    expect(scripts).toContain('scr.nubia_moved');
    expect(state.flags['nubia.resident']).toBe(true);
    // Na rua, de manhã (9h às 11h), passeia em metade dos dias.
    state.location = 'map.street';
    state.time = 9 * 60 + 30;
    const days = Array.from({ length: 20 }, (_, i) => state.day + i).filter((d) => {
      state.day = d;
      return session.neighborWalksNow('map.street').some((w) => w.npc === 'npc.nubia');
    });
    expect(days.length).toBeGreaterThan(0);
  });

  it('10 corações: todo domingo, os ingredientes de duas porções do cupcake de baunilha na porta', () => {
    const sunday = nextWeekday(60, 6);
    const { state, session } = cafe(sunday - 1);
    state.flags['seen.scr.picnic_party'] = true;
    state.relationships[pairKey(PLAYER, 'npc.nubia')] = heartPts('npc.nubia', 10);
    session.claimFriendRewards('npc.nubia');
    expect(state.flags['taught.recipe.vanilla_cupcake']).toBe(true);
    session.endDay('home');
    const items = state.deliveries.filter((d) => d.box?.startsWith('friend.npc.nubia')).map((d) => d.item);
    for (const [id, n] of Object.entries(content.recipes['recipe.vanilla_cupcake']!.ingredients)) expect(items.filter((x) => x === id)).toHaveLength(n * 2);
  });
});
