import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { builderSpot, isolatedCells, isRenovated, jobDays, newConstruction, surfaceCells } from '../../src/core/construction';
import { resolveMap, type Cell } from '../../src/core/map';
import { knownIds, parseSave, serializeSave } from '../../src/core/save';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();
const c = content.construction;
const surface = (id: string) => content.map.surfaces!.find((s) => s.id === id)!;

/** No café, com o Tião liberado (a Dona Neusa já falou dele). */
function session(money = 2000): GameSession {
  const state = newGameState(money, 'map.cafe_main', 10 * 60);
  state.flags['painter.available'] = true;
  return new GameSession(content, state);
}

/** Aceita o orçamento e passa os dias até a obra terminar. */
function acceptAndWait(s: GameSession): void {
  expect(s.answerQuote(true)).toEqual({ ok: true });
  const end = s.state.construction.job!.endDay!;
  while (s.state.day <= end) s.endDay('home');
}

describe('obras: contas', () => {
  it('dias: 0,5 h por tile, 8 h por dia, arredondando para cima (mínimo 1)', () => {
    expect(jobDays(1, c)).toBe(1);
    expect(jobDays(16, c)).toBe(1);
    expect(jobDays(17, c)).toBe(2);
    expect(jobDays(48, c)).toBe(3);
  });

  it('parede pega a coluna inteira da superfície; piso, só o retângulo', () => {
    const wall = surfaceCells(content.map, surface('surface.wallpaper'), [2, 5], [3, 6]);
    expect(wall.length).toBeGreaterThan(0);
    expect(new Set(wall.map(([col]) => col))).toEqual(new Set([2, 3]));
    // Todas as linhas do papel de parede naquelas colunas (não só as do retângulo).
    const rows = content.map.layers.walls.map((line, r) => (line[2] === surface('surface.wallpaper').legend ? r : -1)).filter((r) => r >= 0);
    expect(wall.filter(([col]) => col === 2).map(([, r]) => r)).toEqual(rows);
    const floor = surfaceCells(content.map, surface('surface.hall_floor'), [9, 6], [10, 7]);
    expect(floor).toEqual([[9, 6], [10, 6], [9, 7], [10, 7]]);
  });
});

describe('obras: reparos', () => {
  it('reparo interno: ligação, paga adiantado, ele vem amanhã, 2 dias; tira as manchas e conta para a inauguração', () => {
    const s = session();
    const events: string[] = [];
    s.bus.onAny((name) => events.push(name));
    const stains = () => s.visibleDirt().filter((d) => d.clearedBy).length;
    expect(stains()).toBeGreaterThan(0);
    expect(s.quoteRepair('inside')).toEqual({ ok: true });
    expect(events).toContain('construction.call');
    // Pedido repetido com o orçamento aberto (toque duplo, celular e Tião ao mesmo tempo): recusado, uma ligação só.
    expect(s.quoteRepair('inside')).toEqual({ ok: false, reason: 'busy' });
    expect(events.filter((e) => e === 'construction.call')).toHaveLength(1);
    const before = s.state.money;
    expect(s.answerQuote(true)).toEqual({ ok: true });
    expect(s.state.money).toBe(before - c.repairs.inside.price);
    expect(s.state.construction.job).toMatchObject({ kind: 'inside', startDay: 2, endDay: 3 });
    // Uma obra por vez.
    expect(s.quoteRepair('outside', 'finish.facade_mint')).toEqual({ ok: false, reason: 'busy' });
    // Hoje ele ainda não está; amanhã está no café.
    expect(s.builderAt('map.cafe_main')).toBeNull();
    s.endDay('home');
    // Amanhece às 07:00: ele chega às 08:00 e vai embora depois de 8 horas (16:00).
    expect(s.builderAt('map.cafe_main')).toBeNull();
    s.state.time = 10 * 60;
    expect(s.builderAt('map.cafe_main')).toEqual(c.repairs.inside.site);
    expect(s.mapData().npcs?.some((n) => n.npc === c.npc && n.anim === 'martelando')).toBe(true);
    s.endDay('home');
    expect(stains()).toBeGreaterThan(0); // ainda no último dia
    s.endDay('home');
    expect(stains()).toBe(0);
    expect(s.state.construction.repaired).toEqual(['inside']);
    expect(s.state.construction.askPending).toBe(true);
    expect(isRenovated(s.state.construction)).toBe(false);
    s.answerBuilder(false);
    expect(s.state.construction.askPending).toBe(false);
  });

  it('reparo externo: a fachada vira a nova na cor escolhida; os dois juntos contam para a inauguração', () => {
    const s = session();
    expect(s.quoteRepair('outside', 'finish.wood_planks')).toEqual({ ok: false, reason: 'unknown_finish' });
    expect(s.quoteRepair('outside', 'finish.facade_pink')).toEqual({ ok: true });
    acceptAndWait(s);
    expect(s.state.finishes['surface.facade']).toBe('finish.facade_pink');
    expect(s.quoteRepair('inside')).toEqual({ ok: true });
    acceptAndWait(s);
    expect(isRenovated(s.state.construction)).toBe(true);
    expect(s.quoteRepair('inside')).toEqual({ ok: false, reason: 'already_repaired' });
  });

  it('sem a Dona Neusa falar dele, não dá para chamar', () => {
    const s = new GameSession(content, newGameState(2000, 'map.cafe_main'));
    expect(s.quoteRepair('inside')).toEqual({ ok: false, reason: 'locked' });
  });
});

describe('obras: troca de acabamento por área', () => {
  const a: Cell = [9, 6];
  const b: Cell = [12, 9];

  it('só depois do reparo interno', () => {
    const s = session();
    expect(s.quoteFinish('surface.hall_floor', 'finish.wood_planks', a, b)).toEqual({ ok: false, reason: 'repair_first' });
  });

  it('ela compra o material; recusar o orçamento devolve o material', () => {
    const s = session();
    s.state.construction.repaired = ['inside', 'outside'];
    const before = s.state.money;
    const q = s.finishQuote('surface.hall_floor', 'finish.wood_planks', a, b)!;
    expect(q.cells.length).toBe(16);
    expect(q).toMatchObject({ material: 16 * c.materialPerTile.floor!, labor: 16 * c.laborPerTile, days: 1 });
    expect(s.quoteFinish('surface.hall_floor', 'finish.wood_planks', a, b)).toEqual({ ok: true });
    expect(s.state.money).toBe(before - q.material);
    expect(s.answerQuote(false)).toEqual({ ok: true });
    expect(s.state.money).toBe(before);
    expect(s.state.construction.quote).toBeNull();
  });

  it('piso é um só: a área pega o salão e o balcão juntos', () => {
    const s = session();
    s.state.construction.repaired = ['inside', 'outside'];
    // Colunas 6 a 9, linhas 3 e 4: metade balcão (X), metade salão (M).
    const q = s.finishQuote('surface.hall_floor', 'finish.wood_planks', [6, 3], [9, 4])!;
    expect(q.cells.length).toBe(8);
    expect(s.finishQuote('surface.counter_floor', 'finish.wood_planks', [6, 3], [9, 4])!.cells.length).toBe(8);
  });

  it('o porão também: piso e parede entram junto com os do salão, mas só com o porão aberto', () => {
    const s = session();
    s.state.construction.repaired = ['inside', 'outside'];
    // Do salão (colunas 14 e 15) até dentro do porão (17 e 18), linha 5.
    expect(s.finishQuote('surface.hall_floor', 'finish.wood_planks', [14, 5], [18, 5])!.cells).toEqual([[14, 5], [15, 5]]);
    s.state.rooms['room.back_room'] = 'abandoned';
    expect(s.finishQuote('surface.hall_floor', 'finish.wood_planks', [14, 5], [18, 5])!.cells).toEqual([[14, 5], [15, 5], [17, 5], [18, 5]]);
    // Parede: as colunas do porão entram com o papel de parede (o tipo é um só), a parede inteira, com a faixa do
    // rodapé/lambri (o lambri não é obrigatório).
    const wall = s.finishQuote('surface.wallpaper', 'finish.wallpaper_mint', [18, 0], [18, 0])!;
    expect(wall.cells).toEqual([[18, 0], [18, 1], [18, 2]]);
  });

  it('a parede pode ficar sem lambri: o papel de parede cobre a faixa do lambri; o lambri, se ela quiser, vai depois por cima', () => {
    const s = session();
    s.state.construction.repaired = ['inside', 'outside'];
    const lambri = Object.values(content.finishes).find((f) => f.kind === 'wainscot')!.id;
    // Coluna 5 do salão: papel de parede (linhas 0, 1) e lambri (linha 2).
    expect(s.finishQuote('surface.wallpaper', 'finish.wallpaper_mint', [5, 0], [5, 0])!.cells).toEqual([[5, 0], [5, 1], [5, 2]]);
    s.state.construction.cells['5,2'] = 'finish.wallpaper_mint';
    expect(s.mapData().legend[s.mapData().layers.walls[2]![5]!]).toBe(content.finishes['finish.wallpaper_mint']!.tile);
    // O lambri continua só na faixa de baixo.
    expect(s.finishQuote('surface.wainscot', lambri, [5, 0], [5, 0])!.cells).toEqual([[5, 2]]);
  });

  it('Ctrl + arrastar: duas áreas separadas viram uma obra só; célula repetida conta uma vez', () => {
    const s = session();
    s.state.construction.repaired = ['inside', 'outside'];
    const one = s.finishQuote('surface.hall_floor', 'finish.wood_planks', a, b)!;
    const far: [Cell, Cell] = [[b[0] + 2, a[1]], [b[0] + 3, a[1] + 1]];
    const other = s.finishQuote('surface.hall_floor', 'finish.wood_planks', far[0], far[1])!;
    expect(other.cells.length).toBeGreaterThan(0);
    const both = s.finishQuote('surface.hall_floor', 'finish.wood_planks', a, b, [far])!;
    expect(both.cells.length).toBe(one.cells.length + other.cells.length);
    // A mesma área duas vezes não cobra em dobro.
    expect(s.finishQuote('surface.hall_floor', 'finish.wood_planks', a, b, [[a, b]])!.cells.length).toBe(one.cells.length);
    expect(s.quoteFinish('surface.hall_floor', 'finish.wood_planks', a, b, [far])).toEqual({ ok: true });
    expect(s.state.construction.quote?.cells?.length).toBe(both.cells.length);
  });

  it('a primeira ligação para o Tião é a de apresentação; as seguintes, a curta', () => {
    const s = session();
    const calls: boolean[] = [];
    s.bus.on('construction.call', ({ first }) => calls.push(first));
    expect(s.quoteRepair('inside')).toEqual({ ok: true });
    expect(s.answerQuote(false)).toEqual({ ok: true });
    expect(s.quoteRepair('inside')).toEqual({ ok: true });
    expect(calls).toEqual([true, false]);
  });

  it('obra nova combinada antes de ele vir perguntar: builderNextJob diz qual é e quando começa', () => {
    const s = session();
    expect(s.builderNextJob()).toBeNull();
    s.state.construction.repaired = ['inside'];
    s.state.construction.askPending = true; // a obra anterior acabou: ele vai vir perguntar
    expect(s.quoteRepair('outside', Object.values(content.finishes).find((f) => f.kind === 'facade')!.id)).toEqual({ ok: true });
    expect(s.answerQuote(true)).toEqual({ ok: true });
    const next = s.builderNextJob()!;
    expect(next.job.kind).toBe('outside');
    expect(next.startDay).toBe(s.state.day + 1);
  });

  it('falar com o Tião trabalhando diz quantos dias faltam (hoje, amanhã, N); longe dele ou fora do expediente, nada', () => {
    const s = session();
    s.state.construction.repaired = ['inside', 'outside'];
    expect(s.quoteFinish('surface.hall_floor', 'finish.wood_planks', [9, 4], [15, 9])).toEqual({ ok: true });
    expect(s.answerQuote(true)).toEqual({ ok: true });
    s.endDay('home');
    s.state.location = 'map.cafe_main';
    s.state.time = 10 * 60;
    const at = s.builderAt('map.cafe_main')!.at;
    const job = s.state.construction.job!;
    const near: [number, number][] = [[at[0] + 1, at[1]]];
    expect(s.builderNear(near)?.daysLeft).toBe(job.endDay! - s.state.day);
    expect(s.builderNear([[at[0] + 4, at[1]]])).toBeNull();
    // Dia a dia, a contagem desce até 0 ("hoje eu termino") no último dia de obra.
    const seen: number[] = [];
    for (let i = 0; i < 10 && s.state.construction.job; i++) {
      s.state.time = 10 * 60;
      s.state.location = 'map.cafe_main'; // de manhã ela chega pela rua
      const spot = s.builderAt('map.cafe_main');
      if (spot) seen.push(s.builderNear([[spot.at[0] + 1, spot.at[1]]])!.daysLeft);
      s.endDay('home');
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.at(-1)).toBe(0);
    expect(seen.every((n, i) => i === 0 || n === seen[i - 1]! - 1)).toBe(true);
    // Fora do expediente ou sem obra: nada.
    s.state.time = 22 * 60;
    expect(s.builderNear(near)).toBeNull();
  });

  it('aceita: área isolada (fita, não dá para pisar), ele trabalha ao lado; no fim, só aquelas células mudam', () => {
    const s = session();
    s.state.construction.repaired = ['inside', 'outside'];
    s.state.finishes['surface.hall_floor'] = 'finish.check_pink';
    expect(s.quoteFinish('surface.hall_floor', 'finish.wood_planks', a, b)).toEqual({ ok: true });
    expect(s.answerQuote(true)).toEqual({ ok: true });
    s.endDay('home');
    const map = s.mapData();
    // Ele não faz tudo no mesmo dia: só uma parte da área fica isolada (a primeira faixa, à esquerda).
    const tape = map.objects.filter((o) => o.tile === c.tapeTile);
    expect(tape.length).toBe(Math.ceil(16 * c.isolatedShare!));
    expect(Math.min(...tape.map((o) => o.at[0]))).toBe(9);
    const solid = resolveMap(map, content.catalog).solid;
    expect(solid[6]![9]).toBe(true);
    // Encostado na parede do fundo, na coluna à esquerda da área (no expediente).
    s.state.time = 10 * 60;
    expect(s.builderAt('map.cafe_main')).toEqual({ at: [8, 3], facing: 'right' });
    s.endDay('home');
    const done = s.mapData();
    const tileAt = (col: number, row: number) => done.legend[done.layers.floor[row]![col]!];
    expect(tileAt(10, 7)).toBe('floor_wood_b');
    expect(tileAt(13, 7)).toBe('floor_check_pink');
    expect(done.objects.some((o) => o.tile === c.tapeTile)).toBe(false);
    // As mesmas células com o mesmo acabamento: nada para trocar.
    expect(s.quoteFinish('surface.hall_floor', 'finish.wood_planks', a, b)).toEqual({ ok: false, reason: 'no_cells' });
  });
});

describe('obras: a área isolada anda a cada dia', () => {
  it('só isolatedShare da área por dia, numa faixa que vai da esquerda (1º dia) até a direita (último dia)', () => {
    expect(c.isolatedShare).toBe(0.3);
    const cells = surfaceCells(content.map, surface('surface.hall_floor'), [0, 0], [99, 99]);
    expect(cells.length).toBeGreaterThan(16);
    const s = newConstruction();
    s.job = { kind: 'finish', surfaceId: 'surface.hall_floor', finishId: 'finish.wood_planks', cells, material: 0, labor: 0, days: 3, startDay: 2, endDay: 4 };
    const size = Math.ceil(cells.length * c.isolatedShare!);
    const cols = cells.map(([col]) => col);
    const keys = (day: number) => isolatedCells(s, content.map, day, c).map(([col, row]) => `${col},${row}`);
    for (const day of [2, 3, 4]) expect(keys(day).length).toBe(size);
    expect(new Set([...keys(2), ...keys(3), ...keys(4)]).size).toBe(size * 3);
    const day2 = isolatedCells(s, content.map, 2, c);
    const day4 = isolatedCells(s, content.map, 4, c);
    expect(Math.min(...day2.map(([col]) => col))).toBe(Math.min(...cols));
    expect(Math.max(...day4.map(([col]) => col))).toBe(Math.max(...cols));
    // Ele trabalha ao lado da faixa do dia.
    expect(builderSpot(s, content.map, 4, c)!.at[0]).toBe(Math.min(...day4.map(([col]) => col)) - 1);
    expect(isolatedCells(s, content.map, 5, c)).toEqual([]);
  });
});

describe('obras: a área isolada não quebra o mapa', () => {
  it('a fita pula a entrada do café e os móveis (o mapa continua válido)', () => {
    const s = session();
    s.state.construction.repaired = ['inside', 'outside'];
    const spawn = content.map.spawn.player;
    expect(s.quoteFinish('surface.hall_floor', 'finish.wood_planks', [spawn[0] - 1, spawn[1] - 1], [spawn[0] + 1, spawn[1] + 1])).toEqual({ ok: true });
    s.answerQuote(true);
    s.endDay('home');
    const map = s.mapData();
    expect(() => resolveMap(map, content.catalog)).not.toThrow();
    expect(map.objects.some((o) => o.tile === c.tapeTile && o.at[0] === spawn[0] && o.at[1] === spawn[1])).toBe(false);
  });
});

describe('obras: save', () => {
  it('a obra em andamento e as células voltam do save', () => {
    const s = session();
    s.state.construction.repaired = ['inside'];
    s.state.construction.cells['9,6'] = 'finish.wood_planks';
    expect(s.quoteRepair('outside', 'finish.facade_sky')).toEqual({ ok: true });
    s.answerQuote(true);
    const back = parseSave(serializeSave(s.state, new Date()), knownIds(content)).state;
    expect(back.construction).toEqual(s.state.construction);
  });

  it('v24 -> v25: reparos contam como feitos se as superfícies já tinham acabamento', () => {
    const v24 = JSON.parse(readFileSync('tests/fixtures/save_v24.json', 'utf8'));
    const all = { ...v24, finishes: { 'surface.wallpaper': 'finish.wallpaper_mint', 'surface.wainscot': 'finish.wainscot_varnished', 'surface.hall_floor': 'finish.check_pink', 'surface.counter_floor': 'finish.wood_parquet', 'surface.facade': 'finish.facade_mint' } };
    expect(parseSave(JSON.stringify(all), knownIds(content)).state.construction.repaired).toEqual(['inside', 'outside']);
    const some = { ...v24, finishes: { 'surface.wallpaper': 'finish.wallpaper_mint' } };
    expect(parseSave(JSON.stringify(some), knownIds(content)).state.construction).toMatchObject({ repaired: [], job: null, cells: {} });
  });
});

describe('obras: expediente do Tião', () => {
  it('chega às 08:00 e vai embora depois de 8 horas; a cena é avisada na chegada e na saída', () => {
    const s = session();
    expect(s.quoteRepair('inside')).toEqual({ ok: true });
    expect(s.answerQuote(true)).toEqual({ ok: true });
    s.endDay('home');
    const shifts: boolean[] = [];
    s.bus.on('construction.shift', ({ working }) => shifts.push(working));
    const at = (clock: string) => {
      const [h, m] = clock.split(':').map(Number);
      s.tickClock(((h! * 60 + m! - s.state.time) / content.dayNight.minutesPerSecond));
      return s.builderAt('map.cafe_main');
    };
    expect(at('07:30')).toBeNull();
    expect(at('08:05')).toEqual(c.repairs.inside.site);
    expect(at('15:55')).toEqual(c.repairs.inside.site);
    expect(at('16:05')).toBeNull();
    expect(shifts).toEqual([true, false]);
  });
});

describe('obras: cone e fita em volta do Tião', () => {
  it('reparo interno: cone ao lado dele e fita embaixo, o dia todo; mapa válido; sem obra, nada', () => {
    const s = session();
    expect(s.quoteRepair('inside')).toEqual({ ok: true });
    expect(s.answerQuote(true)).toEqual({ ok: true });
    const marks = () => s.mapData().objects.filter((o) => o.id.startsWith('obj.construction.site_')).map((o) => `${o.tile}@${o.at.join(',')}`);
    expect(marks()).toEqual([]); // hoje ainda não
    s.endDay('home');
    const [x, y] = c0();
    expect(marks().sort()).toEqual([`${c.coneTile}@${x - 1},${y}`, `${c.tapeTile}@${x},${y + 1}`].sort());
    expect(() => resolveMap(s.mapData(), content.catalog)).not.toThrow();
  });

  it('reparo da fachada: as marcas ficam na rua, não no café', () => {
    const s = session();
    expect(s.quoteRepair('outside', 'finish.facade_mint')).toEqual({ ok: true });
    expect(s.answerQuote(true)).toEqual({ ok: true });
    s.endDay('home');
    expect(s.mapData('map.street').objects.some((o) => o.tile === c.coneTile)).toBe(true);
    expect(s.mapData().objects.some((o) => o.tile === c.coneTile)).toBe(false);
    expect(() => resolveMap(s.mapData('map.street'), content.catalog)).not.toThrow();
  });
});

function c0(): [number, number] {
  return [...c.repairs.inside.site.at] as [number, number];
}

describe('reparo interno mantém o café do começo', () => {
  it('as superfícies voltam à versão nova do mesmo acabamento (sem trocar a cor nem o piso)', () => {
    const content = loadContent();
    const repair = content.construction.repairs.inside.finishes;
    const legend = content.map.legend;
    const tileOf = (finishId: string) => content.finishes[finishId]?.tile;
    // O piso do salão e a parede do começo são as versões gastas (_old) do que o reparo devolve.
    expect(legend['M']).toBe(`${tileOf(repair['surface.hall_floor']!)}_old`);
    expect(legend['P']).toBe(`${tileOf(repair['surface.wallpaper']!)}`.replace('_cream', '_old'));
  });
});

describe('o Tião não trabalha em cima dos móveis dela', () => {
  it('um pote no lugar da obra: ele vai para o livre ao lado, na mesma parede; a fita e o cone vão junto', () => {
    const s = session();
    expect(s.quoteRepair('inside')).toEqual({ ok: true });
    expect(s.answerQuote(true)).toEqual({ ok: true });
    s.endDay('home');
    s.state.time = 10 * 60;
    const site = s.builderAt('map.cafe_main')!.at;
    s.state.placed.push({ uid: 'bowl_x', item: 'item.food_bowl', at: [site[0], site[1]] });
    const moved = s.builderAt('map.cafe_main')!.at;
    expect(moved).not.toEqual(site);
    expect(moved[0]).toBe(site[0]);
    expect(Math.abs(moved[1] - site[1])).toBe(1);
    expect(s.mapData().npcs!.find((n) => n.npc === c.npc)!.at).toEqual(moved);
  });
});
