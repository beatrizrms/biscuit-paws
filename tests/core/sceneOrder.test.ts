// A doença do primeiro gato vem às 7:30 (data/story.json: story.cat_falls_ill), não assim que ela entra no café.
import { describe, expect, it } from 'vitest';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();

describe('manhã em que o primeiro gato adoece', () => {
  it('às 7:00 no café ainda não; às 7:30, sim', () => {
    const state = newGameState(500, 'map.cafe_main', 7 * 60);
    const beats = content.story.beats.map((b) => b.id);
    state.story.completed = beats.slice(0, beats.indexOf('story.cat_falls_ill'));
    state.cats['cat.first_stray'] = { sheltered: true, name: 'Pipoca', map: 'map.cafe_main', shelteredOn: 1, health: 80, sickness: null } as unknown as (typeof state.cats)[string];
    state.day = 6;
    const session = new GameSession(content, state);
    session.tickClock(2);
    expect(state.time).toBeLessThan(7 * 60 + 30);
    expect(state.story.completed).not.toContain('story.cat_falls_ill');
    state.time = 7 * 60 + 30;
    session.tickClock(2);
    expect(state.story.completed).toContain('story.cat_falls_ill');
    expect(state.cats['cat.first_stray']!.sickness).not.toBeNull();
  });
});
