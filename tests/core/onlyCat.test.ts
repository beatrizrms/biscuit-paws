// Só um gato no café: não há de quem isolar. Com dois, há.
import { expect, it } from 'vitest';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

it('hasOtherCats: só conta os outros gatos abrigados', () => {
  const state = newGameState(500, 'map.cafe_main', 600);
  const cat = (sheltered: boolean) => ({ sheltered, name: 'Gato', map: 'map.cafe_main', shelteredOn: 1, health: 80, sickness: null }) as unknown as (typeof state.cats)[string];
  state.cats['cat.first_stray'] = cat(true);
  const session = new GameSession(loadContent(), state);
  expect(session.hasOtherCats('cat.first_stray')).toBe(false);
  state.cats['cat.mimi'] = cat(true);
  expect(session.hasOtherCats('cat.first_stray')).toBe(true);
});
