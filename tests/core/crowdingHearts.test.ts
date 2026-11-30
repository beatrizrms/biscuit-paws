import { describe, expect, it } from 'vitest';
import { heartsFor, pointsForHearts } from '../../src/core/relationships';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();
const rel = content.relationships;

describe('corações da amizade em curva (decisão 315)', () => {
  it('pessoas: corações de 100 a 300 pontos, 2.000 até 10', () => {
    expect(pointsForHearts(rel, 'npc.gabi', 3)).toBe(350);
    expect(pointsForHearts(rel, 'npc.gabi', 8)).toBe(1400);
    expect(pointsForHearts(rel, 'npc.gabi', 10)).toBe(2000);
    expect(heartsFor(rel, 'npc.gabi', 349)).toBe(2);
    expect(heartsFor(rel, 'npc.gabi', 350)).toBe(3);
    expect(heartsFor(rel, 'npc.gabi', 99999)).toBe(10);
  });

  it('gatos: continuam 100 pontos por coração', () => {
    expect(pointsForHearts(rel, 'cat.first_stray', 10)).toBe(1000);
    expect(heartsFor(rel, 'cat.first_stray', 350)).toBe(3);
  });

  it('a conversa do dia vale 5', () => {
    expect(content.friendship.points.chat).toBe(5);
  });
});

describe('medidor de gatos e a marca da feira (decisão 315)', () => {
  function cafe() {
    const state = newGameState(500, 'map.cafe_main', 11 * 60);
    const session = new GameSession(content, state);
    const events: string[] = [];
    session.bus.on('cats.crowded', () => events.push('crowded'));
    return { state, session, events };
  }

  it('antes da primeira feira: mostra quantos cabem, sem marca nem aviso (a primeira começa sozinha)', () => {
    const { session, state } = cafe();
    const c = session.catCrowding();
    expect(c.capacity).toBe(session.catCapacity());
    expect(c.mark?.ready).toBe(false);
    state.rooms['room.backyard'] = 'restored'; // quintal pronto, mas a feira ainda não aconteceu
    expect(session.catCrowding().mark?.ready).toBe(false);
  });

  it('depois da primeira feira: marca em 80% da capacidade e aviso ao chegar nela', () => {
    const { session, state, events } = cafe();
    state.rooms['room.back_room'] = 'restored';
    state.rooms['room.backyard'] = 'restored';
    state.milestones.reached['milestone.fairs_1'] = 40;
    const cap = session.catCapacity();
    const at = Math.ceil(cap * 0.8);
    expect(session.catCrowding().mark).toMatchObject({ festivalId: 'fest.adoption_fair', at, ready: true });
    for (let i = 0; i < at - 1; i++) session.shelterCat(`cat.gen.t${i}`);
    expect(events).toEqual([]);
    session.shelterCat(`cat.gen.t${at}`);
    expect(events).toEqual(['crowded']);
    session.shelterCat('cat.gen.extra');
    expect(events).toEqual(['crowded']); // passou da marca: não repete
  });
});
