import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mapInSeason, validateMapSeasons } from '../../src/core/calendar';
import { validateContent } from '../../src/core/content';
import { openSpot, settle } from '../../src/core/openSpot';
import { layoutMap, resolveMap, solidBoxes, solidGrid, validateMap, type MapData } from '../../src/core/map';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { signsOnSheets, signSize, validateSigns } from '../../src/core/signs';
import { ambienceOf } from '../../src/core/ambience';
import { blockedGrid, sceneWarnings, usedCells, validateScenes, walkLine } from '../../src/core/sceneCheck';
import { patchScene, save, type Files, type SavedScene } from '../../tools/scene-editor/apply';
import { isLocal } from '../../tools/scene-editor/plugin';
import { cellsBetween, eraseGround, groundPalette, layerOf, paintGround } from '../../tools/scene-editor/ground';
import { addPiece, docId, duplicatePiece, flipPiece, lightFor, movePiece, moveSign, neededBy, newPieceId, overlayFor, pixelsOf, removePiece, SCENES, sceneDoc, showPiece, VIEWS, type SceneDoc } from '../../tools/scene-editor/ops';
import { newWarnings, sceneArea, sceneErrors, sceneMap } from '../../tools/scene-editor/sceneMap';
import { createHash } from 'node:crypto';
import { loadContent, rawContent } from './content';

const raw = rawContent();
const S = raw.seasons;
const exists = (t: string) => !!raw.catalog.tiles[t];
const scene = (id: string) => SCENES.find((s) => s.id === id)!;
const street = scene('street');
const base = sceneDoc(raw, street);
const streetMap = raw.maps.find((m) => m.id === 'map.street')!;
const inSeason = (doc: SceneDoc, season: string): MapData => mapInSeason(S, { ...streetMap, ...doc }, season, exists);
/** O ajuste fino que a peça tem hoje: os testes não dependem de como a rua está arrumada. */
const fineOf = (id: string): [number, number] => base.objects.find((o) => o.id === id)!.nudge ?? [0, 0];
const at = (m: MapData | SceneDoc, id: string) => m.objects.find((o) => o.id === id)?.at;

/** Um lugar livre na calçada para o banco (3 x 1 no máximo), sem depender de onde as peças estão hoje. */
const free = (doc: SceneDoc, id: string): [number, number] => {
  const old = doc.objects.find((o) => o.id === id)!.at;
  for (let c = 0; c < streetMap.size.cols; c++) {
    if (c === old[0]) continue;
    const next = movePiece(doc, id, [c, old[1]], { all: true });
    if (sceneErrors(raw, street, next).length === 0 && validateScenes({ ...raw, maps: raw.maps.map((m) => (m.id === streetMap.id ? { ...m, ...next } : m)) }).length === 0) return [c, old[1]];
  }
  throw new Error('sem lugar');
};

describe('peças por estação', () => {
  it('seasons e seasonAt: some, muda de lugar e leva a luz e a interação', () => {
    const lamp = at(base, 'obj.lamp_1')!;
    const light = base.lights.find((l) => l.of === 'obj.lamp_1')!;
    const moved = movePiece(base, 'obj.lamp_1', [lamp[0] + 1, lamp[1]], { season: 'summer' }, fineOf('obj.lamp_1'));
    const summer = inSeason(moved, 'summer');
    expect(at(summer, 'obj.lamp_1')).toEqual([lamp[0] + 1, lamp[1]]);
    expect(summer.lights!.find((l) => l.of === 'obj.lamp_1')!.at).toEqual([light.at[0] + 1, light.at[1]]);
    expect(at(inSeason(moved, 'winter'), 'obj.lamp_1')).toEqual(lamp);
    const gone = inSeason(removePiece(base, 'obj.bus_stop', { season: 'spring' }, S.order), 'spring');
    expect(at(gone, 'obj.bus_stop')).toBeUndefined();
    expect(gone.interactions!.some((i) => i.id === 'int.bus_stop')).toBe(false);
  });

  it('vale também na estação da arte de base e nos mapas sem arte de estação', () => {
    const doc = removePiece(base, 'obj.bench', { season: 'winter' }, S.order);
    expect(at(inSeason(doc, 'winter'), 'obj.bench')).toBeUndefined();
    expect(at(inSeason(doc, 'spring'), 'obj.bench')).toBeDefined();
    const vet = raw.maps.find((m) => m.id === 'map.vet_clinic')!;
    const some = { ...vet, objects: vet.objects.map((o, i) => (i ? o : { ...o, seasons: ['summer'] })) };
    expect(mapInSeason(S, some, 'winter', exists).objects.length).toBe(vet.objects.length - 1);
  });

  it('duas peças na mesma célula valem em estações diferentes, e não na mesma', () => {
    const tile = 'prop_banco';
    const cell = at(base, 'obj.bench')!;
    const other = addPiece(base, { id: 'obj.street_x_1', tile, at: cell, nudge: fineOf('obj.bench'), seasons: ['summer'] });
    expect(sceneErrors(raw, street, other).join()).toMatch(/peça igual no mesmo ponto.*Verão/);
    expect(sceneErrors(raw, street, removePiece(other, 'obj.bench', { season: 'summer' }, S.order))).toEqual([]);
  });

  it('a validação recusa estação desconhecida, lugar onde não aparece, vínculo perdido e estação no café', () => {
    const bad = { ...streetMap, objects: streetMap.objects.map((o) => (o.id === 'obj.bench' ? { ...o, seasons: ['winter', 'nope'], seasonAt: { spring: o.at } } : o)), lights: [{ at: [1, 1] as [number, number], of: 'obj.nada' }] };
    const errors = validateMapSeasons(S, bad, raw.catalog).join('\n');
    expect(errors).toMatch(/estação desconhecida "nope"/);
    expect(errors).toMatch(/seasonAt em "spring"/);
    expect(errors).toMatch(/obj\.nada/);
    const cafe = { ...raw, maps: raw.maps.map((m) => (m.id === raw.world.homeMap ? { ...m, objects: m.objects.map((o) => ({ ...o, seasons: ['winter'] })) } : m)) };
    expect(validateScenes(cafe).join()).toMatch(/o café não troca/);
  });

  it('peça no lugar de um pedido pode: o monte de neve vai para o lado', () => {
    const point = raw.jobs.points.find((p) => p.map === 'map.street' && p.marker)!;
    const doc = addPiece(base, { id: 'obj.street_x_2', tile: 'prop_vaso_planta', at: point.at });
    const maps = raw.maps.map((m) => (m.id === 'map.street' ? { ...m, ...doc } : m));
    expect(validateScenes({ ...raw, maps })).toEqual([]);
    const map = inSeason(doc, 'winter');
    const [marker] = settle(map, raw.catalog, [{ id: 'm', tile: point.marker!, at: point.at }]);
    expect(marker!.at).not.toEqual(point.at);
    expect(Math.max(Math.abs(marker!.at[0] - point.at[0]), Math.abs(marker!.at[1] - point.at[1]))).toBeLessThanOrEqual(3);
    expect(validateMap({ ...map, objects: [...map.objects, marker!] }, raw.catalog)).toEqual([]);
  });
});

describe('avisos do caminho', () => {
  it('floreira e árvore na calçada por onde os vizinhos passam: sem aviso, e quem é posto ali fica ao lado', () => {
    const empty: SceneDoc = { ...base, objects: base.objects.filter((o) => raw.catalog.tiles[o.tile]!.layer === 'wall'), lights: [], interactions: [] };
    let doc = addPiece(empty, { id: 'obj.street_x_4', tile: 'prop_planta_canteiro_flores', at: [10, 8], nudge: [16, 0] });
    doc = addPiece(doc, { id: 'obj.street_x_5', tile: 'prop_arvore_rua_copada', at: [11, 3] });
    expect(newWarnings(raw, street, doc, empty)).toEqual([]);
    const map = inSeason(doc, 'winter');
    const solid = solidGrid(map, raw.catalog);
    expect(solid[9]![10]).toBe(true);
    for (const at of [[10, 9], [11, 9], [13, 9]] as [number, number][]) {
      const [c, r] = openSpot(map, raw.catalog, at);
      expect(solid[r]![c]).toBe(false);
    }
    expect(openSpot(map, raw.catalog, [10, 9])).toEqual([10, 10]);
    expect(openSpot(map, raw.catalog, [10, 9], [[10, 10]])).not.toEqual([10, 10]);
    // Lugar livre, porta e parede: como estão.
    for (const at of [[20, 9], [17, 8], [2, 3]] as [number, number][]) expect(openSpot(map, raw.catalog, at)).toEqual(at);
  });

  it('calçada fechada de um lado ao outro avisa, com a peça', () => {
    let doc = base;
    for (const r of [8, 9, 10, 11]) doc = addPiece(doc, { id: `obj.street_x_w${r}`, tile: 'yard_vaso_arvore_a', at: [10, r + 1 - raw.catalog.tiles.yard_vaso_arvore_a!.h] });
    const w = newWarnings(raw, street, doc, base).find((x) => x.key === 'walk');
    expect(w?.piece).toMatch(/^obj\.street_x_w/);
  });

  it('peça na frente da porta', () => {
    const door = streetMap.doors!.find((d) => d.id === 'door.market')!;
    const doc = addPiece(base, { id: 'obj.street_x_3', tile: 'prop_vaso_planta', at: door.at, seasons: ['autumn'] });
    const warnings = newWarnings(raw, street, doc, base);
    expect(warnings.map((w) => w.season)).toContain('autumn');
    expect(warnings.every((w) => w.season === 'autumn')).toBe(true);
    expect(warnings.some((w) => w.text.includes('a porta Mercado'))).toBe(true);
    expect(newWarnings(raw, street, base, base)).toEqual([]);
    expect(sceneWarnings(raw, streetMap, usedCells(raw)).some((w) => w.key.startsWith('door:') || w.key.startsWith('int:'))).toBe(false);
  });

  it('a linha do passeio passa por todas as células', () => {
    expect(walkLine([[1, 9], [4, 9], [4, 7]])).toEqual([[1, 9], [2, 9], [3, 9], [4, 9], [4, 8], [4, 7]]);
  });
});

describe('edições da cena', () => {
  it('mover em todas apaga os lugares próprios de cada estação e leva a luz', () => {
    const [c, r] = at(base, 'obj.lamp_1')!;
    const a = movePiece(base, 'obj.lamp_1', [c + 1, r], { season: 'spring' });
    const b = movePiece(a, 'obj.lamp_1', [c + 2, r], { all: true }, fineOf('obj.lamp_1'));
    const lamp = b.objects.find((o) => o.id === 'obj.lamp_1')!;
    expect(lamp.at).toEqual([c + 2, r]);
    expect(lamp.seasonAt).toBeUndefined();
    const before = base.lights.find((l) => l.of === 'obj.lamp_1')!.at;
    expect(b.lights.find((l) => l.of === 'obj.lamp_1')!.at).toEqual([before[0] + 2, before[1]]);
    expect(movePiece(a, 'obj.lamp_1', [c, r], { season: 'spring' }, fineOf('obj.lamp_1'))).toEqual(base);
  });

  it('tirar e devolver numa estação volta ao começo; tirar da última apaga', () => {
    const off = removePiece(base, 'obj.bench', { season: 'summer' }, S.order);
    expect(off.objects.find((o) => o.id === 'obj.bench')!.seasons).toEqual(['winter', 'spring', 'autumn']);
    expect(showPiece(off, 'obj.bench', 'summer', S.order)).toEqual(base);
    let doc = base;
    for (const s of S.order) doc = removePiece(doc, 'obj.bench', { season: s }, S.order);
    expect(at(doc, 'obj.bench')).toBeUndefined();
    expect(removePiece(base, 'obj.lamp_1', { all: true }, S.order).lights.some((l) => l.of === 'obj.lamp_1')).toBe(false);
  });

  it('duplicar, espelhar, neve e luz da peça nova', () => {
    const [c, r] = at(base, 'obj.lamp_1')!;
    const copy = duplicatePiece(base, 'obj.lamp_1', 'obj.street_y_1', [c + 3, r], { season: 'autumn' });
    expect(copy.objects.at(-1)).toMatchObject({ id: 'obj.street_y_1', at: [c + 3, r], seasons: ['autumn'] });
    expect(copy.lights.at(-1)!.of).toBe('obj.street_y_1');
    expect(flipPiece(flipPiece(base, 'obj.bench'), 'obj.bench')).toEqual(base);
    expect(overlayFor(raw, 'map.street', 'prop_banco')).toBe('snow_prop_banco');
    expect(overlayFor(raw, 'map.praca', 'prop_banco')).toBe('snow_praca_banco');
    expect(lightFor(raw, 'map.street', 'prop_poste')).toBeDefined();
    expect(lightFor(raw, 'map.street', 'prop_banco')).toBeUndefined();
  });

  it('o que o jogo precisa não sai; ID novo nunca repete', () => {
    const need = (id: string) => neededBy(raw, base, base.objects.find((o) => o.id === id)!);
    expect(need('obj.bus_stop')).toBeTruthy();
    expect(need('obj.chalkboard')).toBeTruthy();
    expect(need('obj.facade_cafe')).toBeTruthy();
    expect(need('obj.bench')).toBeNull();
    const first = newPieceId(street, 'prop_banco', new Set(), 1000);
    expect(newPieceId(street, 'prop_banco', new Set([first]), 1000)).not.toBe(first);
  });

  it('todas as cenas montam em todas as estações', () => {
    for (const s of SCENES) for (const season of S.order) expect(() => sceneMap(raw, s, sceneDoc(raw, s), season), `${s.id} ${season}`).not.toThrow();
    for (const s of SCENES) expect(sceneErrors(raw, s, sceneDoc(raw, s)), s.id).toEqual([]);
  });
});

describe('o editor mostra o que o jogo mostra', () => {
  it('as mesmas células, na mesma ordem, em cada estação', () => {
    const content = loadContent();
    for (const s of SCENES.filter((x) => x.seasonal && x.id !== 'minigame_chase')) {
      S.order.forEach((season, i) => {
        const session = new GameSession(content, { ...newGameState(0, s.map), day: i * S.daysPerSeason + 2 });
        const game = resolveMap(session.mapData(s.map), content.catalog);
        const doc = sceneDoc(raw, s);
        const shown = { ...doc, objects: doc.objects.filter((o) => !o.when) };
        const editor = layoutMap(sceneMap(raw, s, shown, season), raw.catalog);
        expect(editor.sprites, `${s.id} ${season}`).toEqual(game.sprites);
        expect(editor.snowCaps, `${s.id} ${season}`).toEqual(game.snowCaps);
      });
    }
  });
});

describe('o que impede de salvar aparece durante a edição', () => {
  it('peça no lugar da neve de um pedido da vila não impede (a neve vai para o lado)', () => {
    const street = SCENES.find((s) => s.map === 'map.street')!;
    const doc = sceneDoc(raw, street);
    expect(sceneErrors(raw, street, doc)).toEqual([]);
    // Só o poste e o que está na parede: nenhuma outra peça para se sobrepor a ele.
    const wall = (t: string) => raw.catalog.tiles[t]!.layer === 'wall';
    const lamp = { ...doc, lights: [], objects: doc.objects.flatMap((o) => (o.id === 'obj.lamp_1' ? [{ ...o, at: [7, 6] as [number, number] }] : wall(o.tile) || doc.interactions.some((i) => i.of === o.id) ? [o] : [])) };
    expect(sceneErrors(raw, street, lamp).join()).not.toContain('pt.snow_1');
  });
});

describe('ajuste fino (nudge)', () => {
  const lamp = base.objects.find((o) => o.id === 'obj.lamp_1')!;
  const light = base.lights.find((l) => l.of === lamp.id)!;
  const [nx, ny] = fineOf(lamp.id);

  it('leva o desenho, a neve, a sombra, a colisão, a luz e a ordem de quem fica na frente', () => {
    const moved = movePiece(base, lamp.id, lamp.at, { all: true }, [nx + 16, ny - 8]);
    const [a, b] = [inSeason(base, 'winter'), inSeason(moved, 'winter')];
    const of = (m: MapData) => layoutMap(m, raw.catalog).sprites.filter((s) => s.obj === lamp.id);
    of(b).forEach((s, i) => {
      const old = of(a)[i]!;
      expect([s.col, s.row, (s.dx ?? 0) - (old.dx ?? 0), (s.dy ?? 0) - (old.dy ?? 0)]).toEqual([old.col, old.row, 16, 8]);
      expect(s.depth).toBeLessThan(old.depth);
    });
    const only = (m: MapData) => ({ ...m, objects: m.objects.filter((o) => o.id === lamp.id) });
    const [boxA] = solidBoxes({ ...only(a), layers: { floor: a.layers.floor, walls: [] } }, raw.catalog).slice(-1);
    const [boxB] = solidBoxes({ ...only(b), layers: { floor: b.layers.floor, walls: [] } }, raw.catalog).slice(-1);
    if (raw.catalog.tiles[lamp.tile]!.solid) expect([boxB!.x - boxA!.x, boxB!.y - boxA!.y]).toEqual([16, -8]);
    const shadow = (m: MapData) => ambienceOf(only(m), raw.catalog, raw.dayNight.ambience, false).shadows[0]!;
    expect([shadow(b).x - shadow(a).x, shadow(b).top - shadow(a).top]).toEqual([16, -8]);
    expect(moved.lights.find((l) => l.of === lamp.id)!.at).toEqual([light.at[0] + 0.5, light.at[1] - 0.25]);
    expect(movePiece(moved, lamp.id, lamp.at, { all: true }, [nx, ny])).toEqual(base);
  });

  it('numa estação só: vale nela, a luz acompanha, e voltar ao lugar limpa os campos', () => {
    const moved = movePiece(base, lamp.id, lamp.at, { season: 'summer' }, [nx + 16, ny]);
    const o = moved.objects.find((x) => x.id === lamp.id)!;
    expect(pixelsOf(o, 'summer')[0] - pixelsOf(o, 'winter')[0]).toBe(16);
    const lightIn = (s: string) => inSeason(moved, s).lights!.find((l) => l.of === lamp.id)!.at[0];
    expect(lightIn('summer') - lightIn('winter')).toBeCloseTo(0.5);
    expect(validateMapSeasons(S, { ...streetMap, ...moved }, raw.catalog)).toEqual([]);
    expect(movePiece(moved, lamp.id, lamp.at, { season: 'summer' }, [nx, ny])).toEqual(base);
  });

  it('ajuste grande demais não passa, e passagem apertada conta como fechada', () => {
    expect(validateMapSeasons(S, { ...streetMap, ...movePiece(base, lamp.id, lamp.at, { all: true }, [40, 0]) }, raw.catalog).join()).toContain('ajuste fino');
    const tile = Object.values(raw.catalog.tiles).find((t) => t.solid && t.w === 1 && t.h === 1 && t.layer === 'object')!.name;
    const row = '.....';
    const room = (nudge: [number, number]): MapData => ({ schemaVersion: 1, id: 'map.t', tileSize: 32, size: { cols: 5, rows: 1 }, legend: {}, layers: { floor: [row], walls: [row] }, spawn: { player: [2, 0] }, objects: [{ id: 'obj.a', tile, at: [1, 0], nudge }] });
    expect(blockedGrid(room([8, 0]), raw.catalog)[0]![2]).toBe(false);
    expect(blockedGrid(room([20, 0]), raw.catalog)[0]![2]).toBe(true);
  });
});

describe('letreiros', () => {
  const market = base.signs!.find((s) => s.id === 'sign.market')!;

  it('os de hoje cabem nas fachadas e aparecem em todas as estações', () => {
    expect(validateSigns(raw.catalog, streetMap)).toEqual([]);
    const list = [...signsOnSheets(raw.catalog, streetMap.signs!, S.order).values()].flat();
    for (const s of streetMap.signs!) expect(list.some((x) => x.sign.id === s.id), s.id).toBe(true);
    // A fachada da praça tem um desenho por estação: o letreiro vai em cada um.
    expect(list.filter((x) => x.sign.id === 'sign.praca').length).toBeGreaterThan(1);
  });

  it('mudar de lugar não mexe no resto, e fora da fachada não salva', () => {
    const moved = moveSign(base, market.id, [market.at[0] - 5, market.at[1] + 1]);
    expect(moved.objects).toBe(base.objects);
    expect(sceneErrors(raw, street, moved)).toEqual([]);
    const text = readFileSync(street.file, 'utf8');
    const lines = patchScene(text, street, moved).split('\n');
    const old = text.split('\n');
    expect(lines.length).toBe(old.length);
    expect(lines.filter((l, i) => l !== old[i]).length).toBe(1);
    const wide = raw.catalog.tiles.facade_mercado!.w * 64;
    expect(sceneErrors(raw, street, moveSign(base, market.id, [wide - signSize(market.text, market.size).w + 1, 0])).join()).toContain('sai da fachada');
  });

  it('o servidor só aceita mudança de lugar', () => {
    const files: Files = { read: (f) => readFileSync(f, 'utf8'), write: () => { throw new Error('não era para gravar'); } };
    const hash = createHash('sha1').update(files.read(street.file)).digest('hex');
    const doc = { ...base, signs: base.signs!.map((s) => (s.id === market.id ? { ...s, text: 'MERCEARIA' } : s)) };
    const r = save([{ id: street.id, hash, doc }], files, raw);
    expect(r.ok).toBe(false);
  });
});

describe('salvar no JSON', () => {
  const text = (id: string) => readFileSync(scene(id).file, 'utf8');
  const lines = (a: string, b: string) => {
    const old = new Set(a.split('\n'));
    return b.split('\n').filter((l) => !old.has(l));
  };

  it('sem mudança, o arquivo fica idêntico', () => {
    for (const s of SCENES) expect(patchScene(text(s.id), s, sceneDoc(raw, s))).toBe(text(s.id));
  });

  it('mover muda só a linha da peça, em cada formato', () => {
    const bench = at(base, 'obj.bench')!;
    const out = patchScene(text('street'), street, movePiece(base, 'obj.bench', [bench[0] + 1, bench[1]], { all: true }));
    expect(lines(text('street'), out)).toEqual([`    { "id": "obj.bench", "tile": "prop_banco", "at": [${bench[0] + 1}, ${bench[1]}], "overlay": "snow_prop_banco" },`]);
    const praca = scene('praca');
    const doc = sceneDoc(raw, praca);
    const b1 = at(doc, 'obj.praca_banco_1')!;
    const compact = patchScene(text('praca'), praca, movePiece(doc, 'obj.praca_banco_1', [b1[0] + 1, b1[1]], { season: 'summer' }));
    expect(lines(text('praca'), compact)).toEqual([`    {"id":"obj.praca_banco_1","tile":"prop_banco","at":[${b1}],"overlay":"snow_praca_banco","seasonAt":{"summer":[${b1[0] + 1},${b1[1]}]}},`]);
  });

  it('adicionar e tirar, no formato dos vizinhos, e desfazer volta ao texto original', () => {
    for (const id of ['street', 'praca', 'minigame_chase', 'market']) {
      const s = scene(id);
      const doc = sceneDoc(raw, s);
      const added = addPiece(doc, { id: `obj.${id}_z_1`, tile: 'prop_vaso_planta', at: [1, 1], seasons: ['spring'] });
      const out = patchScene(text(id), s, added);
      expect(JSON.parse(out).objects.at(-1).id).toBe(`obj.${id}_z_1`);
      expect(patchScene(out, s, doc)).toBe(text(id));
      const without = { ...doc, objects: doc.objects.slice(1) };
      expect(JSON.parse(patchScene(text(id), s, without)).objects).toEqual(without.objects);
    }
  });

  it('as árvores do quintal gravam em placeItems, sem mexer nos outros cômodos', () => {
    const yard = scene('backyard');
    const doc = sceneDoc(raw, yard);
    const out = patchScene(text('backyard'), yard, movePiece(doc, 'place.3', [28, 5], { all: true }));
    expect(lines(text('backyard'), out).length).toBe(1);
    expect(JSON.parse(out).rooms.find((r: { id: string }) => r.id === 'room.backyard').placeItems[3].at).toEqual([28, 5]);
  });

  /** Arquivos de mentira: nada é gravado em data/. */
  const memory = () => {
    const store = new Map<string, string>(SCENES.map((s) => [s.file, readFileSync(s.file, 'utf8')]));
    const files: Files = { read: (f) => store.get(f)!, write: (f, t) => void store.set(f, t) };
    const pack = (id: string, doc: SceneDoc): SavedScene => ({ id, doc, hash: createHash('sha1').update(files.read(scene(id).file)).digest('hex') });
    return { files, pack, store };
  };

  it('grava só o que é válido, e o conteúdo continua válido', () => {
    const { files, pack } = memory();
    const ok = movePiece(base, 'obj.bench', free(base, 'obj.bench'), { all: true });
    expect(save([pack('street', ok)], files, raw)).toMatchObject({ ok: true, files: ['data/maps/street.json'] });
    const saved = JSON.parse(files.read('data/maps/street.json')) as MapData;
    expect(validateContent({ ...raw, maps: raw.maps.map((m) => (m.id === saved.id ? saved : m)) })).toEqual([]);
  });

  it('recusa peça repetida no mesmo ponto, cena desconhecida, arquivo mudado e campo que não é da peça', () => {
    const { files, pack, store } = memory();
    const original = store.get('data/maps/street.json');
    const bench = base.objects.find((o) => o.id === 'obj.bench')!;
    const over = addPiece(base, { ...bench, id: 'obj.street_x_6' });
    expect(save([pack('street', over)], files, raw).ok).toBe(false);
    expect(save([{ ...pack('street', base), id: '../package' }], files, raw).ok).toBe(false);
    expect(save([{ ...pack('street', base), hash: 'velho' }], files, raw)).toMatchObject({ ok: false, conflict: ['Rua'] });
    const odd = { ...base, objects: base.objects.map((o, i) => (i ? o : { ...o, script: 'x' })) } as SceneDoc;
    expect(save([pack('street', odd)], files, raw).ok).toBe(false);
    expect(save([pack('street', { ...base, interactions: [] })], files, raw).ok).toBe(false);
    expect(store.get('data/maps/street.json')).toBe(original);
  });

  it('só atende este computador', () => {
    const req = (ip: string, host: string, origin?: string) => ({ socket: { remoteAddress: ip }, headers: { host, origin } });
    expect(isLocal(req('::1', 'localhost:5173'))).toBe(true);
    expect(isLocal(req('::ffff:127.0.0.1', '127.0.0.1:5173', 'http://127.0.0.1:5173'))).toBe(true);
    expect(isLocal(req('192.168.0.9', '192.168.0.2:5173'))).toBe(false);
    expect(isLocal(req('127.0.0.1', 'site.exemplo:5173'))).toBe(false);
    expect(isLocal(req('127.0.0.1', 'localhost:5173', 'http://site.exemplo'))).toBe(false);
  });
});

describe('chão e paredes', () => {
  const text = (id: string) => readFileSync(scene(id).file, 'utf8');
  const tileAt = (m: MapData | SceneDoc, layer: 'floor' | 'walls' | 'overlay', [c, r]: [number, number]) => m.legend![m.layers![layer]?.[r]?.[c] ?? '.'];
  const praca = scene('praca');
  const pracaDoc = sceneDoc(raw, praca);

  it('na rua, a neve acompanha o chão, e cada estação usa a arte dela', () => {
    const at: [number, number] = [12, 8];
    const smooth = paintGround(raw, street, base, [at], { tile: 'street_calcada_limpa', name: '' }, false);
    expect(tileAt(smooth, 'overlay', at)).toBe('snow_street_calcada_limpa');
    const grass = paintGround(raw, street, base, [at], { tile: 'parque_v2_gggg', name: '', auto: 'g' }, false);
    expect(tileAt(grass, 'overlay', at)).toBeUndefined();
    expect(tileAt(inSeason(grass, 'summer'), 'floor', at)).toBe('summer_parque_v2_gggg');
    expect(sceneErrors(raw, street, grass)).toEqual([]);
    const gone = eraseGround(raw, street, base, [at], 'floor');
    expect([tileAt(gone, 'floor', at), tileAt(gone, 'overlay', at)]).toEqual([undefined, undefined]);
  });

  it('grama e caminho acertam as bordas dos vizinhos: todo canto combina com os quadros em volta', () => {
    const path = paintGround(raw, praca, pracaDoc, [[4, 12], [5, 12], [5, 13]], { tile: 'parque_v2_pppp', name: '', auto: 'p' }, false);
    const code = (c: number, r: number) => tileAt(path, 'floor', [c, r])!.slice(-4);
    expect([code(4, 12), code(3, 11), code(6, 14), code(4, 13)]).toEqual(['pppp', 'gggp', 'pggg', 'ppgp']);
    // As linhas de cima ficam atrás do céu e da sebe.
    for (let r = 3; r < 15; r++) for (let c = 0; c < 29; c++) {
      expect(code(c, r)[1] + code(c, r)[3]!, `${c},${r}`).toBe(code(c + 1, r)[0] + code(c + 1, r)[2]!);
      expect(code(c, r).slice(2), `${c},${r}`).toBe(code(c, r + 1).slice(0, 2));
    }
    const back = paintGround(raw, praca, path, [[4, 12], [5, 12], [5, 13]], { tile: 'parque_v2_gggg', name: '', auto: 'g' }, false);
    expect(tileAt(back, 'floor', [4, 13])).toBe('parque_v2_gggg');
  });

  it('o chão só tira a parede quando a pincelada começa nela', () => {
    const hedge: [number, number] = [5, 2];
    const grass = { tile: 'parque_v2_gggg', name: '', auto: 'g' as const };
    expect(tileAt(paintGround(raw, praca, pracaDoc, [hedge], grass, false), 'walls', hedge)).toBe('parque_sebe_topo');
    expect(tileAt(paintGround(raw, praca, pracaDoc, [hedge], grass, true), 'walls', hedge)).toBeUndefined();
  });

  it('todo tile da paleta pode ser pintado em toda cena, em todas as estações', () => {
    for (const s of [...SCENES.filter((x) => x.id !== 'backyard'), ...VIEWS]) {
      const doc = sceneDoc(raw, SCENES.find((x) => x.id === docId(s))!);
      const { from } = sceneArea(raw, s);
      for (const t of groundPalette(raw, s, doc).flatMap((g) => g.tiles)) {
        const next = paintGround(raw, s, doc, [from], t, true);
        expect(tileAt(next, layerOf(raw, t.tile), from), `${s.id} ${t.tile}`).toBe(t.tile);
        for (const season of S.order) expect(raw.catalog.tiles[tileAt(sceneMap(raw, s, next, season), layerOf(raw, t.tile), from)!], `${s.id} ${t.tile}`).toBeDefined();
      }
    }
  });

  it('grava só as linhas pintadas e a letra nova', () => {
    for (const id of ['street', 'praca', 'alley', 'market', 'vet_clinic', 'minigame_chase', 'cafe_main']) {
      const s = scene(id);
      const doc = sceneDoc(raw, s);
      const fresh = groundPalette(raw, s, doc).flatMap((g) => g.tiles).find((t) => !t.char && !t.auto && layerOf(raw, t.tile) === 'floor')!;
      const next = paintGround(raw, s, doc, [[3, 9]], fresh, false);
      const [a, b] = [text(id), patchScene(text(id), s, next)];
      expect(JSON.parse(b).layers, id).toEqual(next.layers);
      expect(JSON.parse(b).legend, id).toEqual(next.legend);
      const old = new Set(a.split('\n'));
      expect(b.split('\n').filter((l) => !old.has(l)).length, id).toBeLessThanOrEqual(5);
      expect(patchScene(b, s, doc), id).toBe(a);
    }
  });

  it('depois de salvar, desfazer e salvar de novo devolve o arquivo', () => {
    const disk = new Map([[street.file, text('street')]]);
    const files: Files = { read: (f) => disk.get(f) ?? readFileSync(f, 'utf8'), write: (f, t) => void disk.set(f, t) };
    const hash = () => createHash('sha1').update(disk.get(street.file)!).digest('hex');
    const painted = paintGround(raw, street, base, [[12, 8]], { tile: 'floor_oak', name: '' }, false);
    expect(save([{ id: 'street', hash: hash(), doc: painted }], files, raw).ok).toBe(true);
    const saved = { ...raw, maps: raw.maps.map((m) => (m.id === 'map.street' ? (JSON.parse(disk.get(street.file)!) as MapData) : m)) };
    expect(save([{ id: 'street', hash: hash(), doc: base }], files, saved).ok).toBe(true);
    expect(disk.get(street.file)).toBe(text('street'));
  });

  it('o servidor recusa mudar uma letra das superfícies do café, e a parede nova fecha o caminho', () => {
    const hash = createHash('sha1').update(text('cafe_main')).digest('hex');
    const files: Files = { read: (f) => readFileSync(f, 'utf8'), write: () => { throw new Error('não devia gravar'); } };
    const cafe = sceneDoc(raw, scene('cafe_main'));
    const bad = save([{ id: 'cafe_main', hash, doc: { ...cafe, legend: { ...cafe.legend, M: 'floor_walnut' } } }], files, raw);
    expect(bad.ok).toBe(false);
    const door = streetMap.doors![0]!.at;
    const wall = { tile: 'wall_brick', name: '' };
    const around = cellsBetween([door[0] - 1, door[1]], [door[0] + 1, door[1] + 2], true);
    const closed = paintGround(raw, street, base, around, wall, false);
    expect(sceneErrors(raw, street, closed).length + newWarnings(raw, street, closed, base).length).toBeGreaterThan(0);
  });
});
