import { describe, expect, it } from 'vitest';
import sprites from '../../data/cat_sprites.json';
import { catCloseup, catResolution, type CatSpritesData } from '../../src/core/cats';

const data = sprites as unknown as CatSpritesData;

describe('folha de perto dos gatos', () => {
  it('toda pelagem e todo filhote têm a folha com o dobro do detalhe', () => {
    const looks = Object.keys(data.variants).filter((v) => !v.startsWith('closeup_'));
    for (const look of looks) {
      const big = catCloseup(data, look);
      expect(data.variants[big], look).toBeTruthy();
      expect(catResolution(data, big), look).toBe(catResolution(data, look) * 2);
    }
  });

  it('pelagem sem folha de perto usa a comum', () => {
    expect(catCloseup({ ...data, closeups: {} }, 'ruivo')).toBe('ruivo');
  });
});
