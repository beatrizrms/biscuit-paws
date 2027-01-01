import { describe, expect, it } from 'vitest';
import { collarAt } from '../../src/core/cats';
import { loadContent } from './content';

describe('coleira dos gatos (cat_sprites.json: collars)', () => {
  const { collars, animations } = loadContent().catSprites;

  it('todo andar e o sentado têm o pescoço marcado', () => {
    for (const a of animations.filter((x) => x.name === 'sit' || x.name.startsWith('walk_'))) expect(collarAt(collars, a.name, 0), a.name).not.toBeNull();
    expect(collarAt(collars, 'sleep', 0)).toBeNull();
  });

  it('para a esquerda é o espelho, e a cabeça desce igual', () => {
    for (const frame of [0, 1]) {
      const right = collarAt(collars, 'walk_right', frame)!;
      const left = collarAt(collars, 'walk_left', frame)!;
      expect(left.ring).toEqual([-right.ring[0] - 0.5, right.ring[1]]);
    }
  });
});
