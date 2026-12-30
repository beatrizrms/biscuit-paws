import { describe, expect, it } from 'vitest';
import { catWalkAnim } from '../../src/core/cats';
import { loadContent } from './content';

describe('gato andando em 8 direções', () => {
  it('reto nas quatro, diagonal quando os dois lados pesam', () => {
    expect(catWalkAnim(10, 0)).toBe('walk_right');
    expect(catWalkAnim(-10, 3)).toBe('walk_left');
    expect(catWalkAnim(0, 10)).toBe('walk_down');
    expect(catWalkAnim(3, -10)).toBe('walk_up');
    expect(catWalkAnim(10, 10)).toBe('walk_down_right');
    expect(catWalkAnim(-10, 6)).toBe('walk_down_left');
    expect(catWalkAnim(6, -10)).toBe('walk_up_right');
    expect(catWalkAnim(-10, -10)).toBe('walk_up_left');
  });

  it('folha sem as diagonais: a direção que mais pesa', () => {
    const four = (name: string) => name.split('_').length === 2;
    expect(catWalkAnim(10, 8, four)).toBe('walk_right');
    expect(catWalkAnim(-8, -10, four)).toBe('walk_up');
  });

  it('todas as direções existem em cat_sprites.json; as diagonais são opcionais', () => {
    const animations = loadContent().catSprites.animations;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      const row = animations.find((a) => a.name === catWalkAnim(dx, dy));
      expect(row).toBeDefined();
      expect(row!.optional ?? false).toBe(dx !== 0 && dy !== 0);
    }
  });
});
