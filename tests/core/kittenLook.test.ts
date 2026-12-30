import { describe, expect, it } from 'vitest';
import { generateCat } from '../../src/core/catGen';
import { catLook, isKittenLook, validateCats } from '../../src/core/cats';
import { createRng } from '../../src/core/rng';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();
const sprites = content.catSprites;

describe('filhotes', () => {
  it('filhote usa a folha de filhote da pelagem; adulto, idoso e pelagem sem ela, a de adulto', () => {
    expect(catLook(sprites, 'preto', 'kitten')).toBe('kitten_preto');
    expect(catLook(sprites, 'preto', 'adult')).toBe('preto');
    expect(catLook(sprites, 'preto', 'senior')).toBe('preto');
    expect(catLook(sprites, 'ruivo', 'kitten')).toBe('ruivo');
    expect(isKittenLook(sprites, 'kitten_preto')).toBe(true);
    expect(isKittenLook(sprites, 'preto')).toBe(false);
  });

  it('gato gerado como filhote nasce numa pelagem com folha de filhote', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { def } = generateCat(createRng(seed), content.catProfiles, { condition: 'kitten' }, seed);
      expect(sprites.kittens?.[def.variant], def.variant).toBeTruthy();
      expect(def.adoptionTraits?.age).toBe('kitten');
    }
  });

  it('cresce: a folha passa a ser a de adulto aos 6 meses', () => {
    const session = new GameSession(content, newGameState(1, content.map.id));
    const { def } = generateCat(createRng(3), content.catProfiles, { condition: 'kitten', variant: 'frajola' }, 1);
    session.state.catDefs[def.id] = def;
    expect(session.catLook(def.id)).toBe('kitten_frajola'); // ainda na rua
    const month = content.clinic.repro.daysPerMonth;
    session.state.cats[def.id] = { repro: { birthDay: session.state.day - 2 * month } } as never;
    expect(session.catLook(def.id)).toBe('kitten_frajola');
    session.state.day += 4 * month;
    expect(session.catLook(def.id)).toBe('frajola');
  });

  it('acusa filhote sem folha', () => {
    const errors = validateCats({ schemaVersion: 1, cats: [] }, { ...sprites, kittens: { preto: 'kitten_sumiu' } });
    expect(errors.some((e) => e.includes('kitten_sumiu'))).toBe(true);
  });
});
