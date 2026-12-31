// O sino da porta do café (data/audio.json: events, heard; src/core/hearing.ts).
import { describe, expect, it } from 'vitest';
import audio from '../../data/audio.json';
import { heardGain, type Heard } from '../../src/core/hearing';
import { loadContent } from './content';

const content = loadContent();
const bell = audio.events.find((e) => e.sfx === 'door_bell')! as unknown as { event: string; heard: Record<string, Heard> };

describe('sino da porta do café', () => {
  it('toca uma vez por cliente, ao entrar (não de novo quando sai da fila e senta)', () => {
    expect(bell.event).toBe('customer.entered');
    expect(audio.events.filter((e) => e.sfx === 'door_bell')).toHaveLength(1);
  });

  it('inteiro no café; na rua, mais baixo quanto mais longe da porta, e ainda se ouve nos vizinhos', () => {
    const doors = content.maps['map.street']!.doors!;
    const cafe = doors.find((d) => d.to === 'map.cafe_main')!.at;
    const at = (col: number) => heardGain(bell.heard, 'map.street', [col, 9]);
    expect((bell.heard['map.street'] as { at: number[] }).at).toEqual(cafe);
    expect(heardGain(bell.heard, 'map.cafe_main', [5, 5])).toBe(1);
    expect(at(cafe[0])).toBeLessThan(1);
    for (let c = cafe[0]; c < 43; c++) expect(at(c + 1)).toBeLessThanOrEqual(at(c));
    const market = doors.find((d) => d.to === 'map.market')!.at[0];
    expect(at(market)).toBeGreaterThan(0.25);
    expect(at(cafe[0] - (market - cafe[0]))).toBeGreaterThan(0.25); // a loja do outro lado
    expect(at(43)).toBe(0);
    const inMarket = heardGain(bell.heard, 'map.market', [5, 5]);
    expect(inMarket).toBeGreaterThan(0.1);
    expect(inMarket).toBeLessThan(at(market));
    expect(heardGain(bell.heard, 'map.praca', [5, 5])).toBe(0);
  });
});
