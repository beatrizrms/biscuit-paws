// A cadeira chega perto da mesa que está na frente dela (data/items.json: tuck), só no desenho.
import { describe, expect, it } from 'vitest';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();

function withTable(chair: string, at: [number, number], table = 'item.table_round') {
  const state = newGameState(50);
  state.location = content.map.id;
  state.placed = [{ uid: 't', item: table, at: [8, 8] }, { uid: 'c', item: chair, at }];
  return new GameSession(content, state);
}

describe('cadeira perto da mesa', () => {
  it('de cada lado, chega para o lado da mesa; o desenho, quem senta e o cliente usam o mesmo ajuste', () => {
    for (const [chair, at, tuck] of [
      ['item.chair_left', [9, 8], [-5, 0]],
      ['item.chair_right', [7, 8], [5, 0]],
      ['item.chair_front', [8, 7], [0, 2]],
      ['item.chair_back', [8, 9], [0, -8]],
    ] as [string, [number, number], [number, number]][]) {
      const s = withTable(chair, at);
      expect(s.mapData(content.map.id).objects.find((o) => o.id.endsWith('c') && o.at[0] === at[0] && o.at[1] === at[1])?.nudge, chair).toEqual(tuck);
      expect(s.chairTuckAt(at)).toEqual(tuck);
      if (chair !== 'item.chair_back') {
        expect(s.seat('c')?.nudge).toEqual(tuck);
        // A célula continua sendo só a dela: clicar na mesa não senta.
        expect(s.seatCells(s.seat('c')!)).toEqual([at]);
      }
    }
  });

  it('na mesa mais larga, chega menos (a perna de quem senta não toca nela)', () => {
    expect(withTable('item.chair_left', [9, 8], 'item.table_square').chairTuckAt([9, 8])).toEqual([-3, 0]);
    expect(withTable('item.chair_back', [8, 9], 'item.table_square').chairTuckAt([8, 9])).toEqual([0, -8]);
  });

  it('virada para outro lado ou longe da mesa, fica no meio da célula', () => {
    expect(withTable('item.chair_right', [9, 8]).chairTuckAt([9, 8])).toEqual([0, 0]);
    expect(withTable('item.chair_left', [10, 8]).chairTuckAt([10, 8])).toEqual([0, 0]);
  });
});
