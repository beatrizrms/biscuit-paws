import { describe, expect, it } from 'vitest';
import sprites from '../../data/cat_sprites.json';
import { catCloseup, catResolution, type CatSpritesData } from '../../src/core/cats';

const data = sprites as unknown as CatSpritesData;

describe('folha de perto dos gatos', () => {
  it('o ruivo usa a folha com o dobro do detalhe', () => {
    const big = catCloseup(data, 'ruivo');
    expect(data.variants[big]).toBeTruthy();
    expect(catResolution(data, big)).toBe(catResolution(data, 'ruivo') * 2);
  });

  it('pelagem sem folha de perto usa a comum', () => {
    expect(catCloseup({ ...data, closeups: {} }, 'ruivo')).toBe('ruivo');
  });
});
