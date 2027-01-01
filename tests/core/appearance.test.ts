import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleanPlayerName, creatorOptions, CREATOR_KEYS, cycle, layerPieces, layerRamps, mannequinFor, normalizeAppearance, POSES, randomAppearance, validateCharacter, withBody } from '../../src/core/appearance';
import { createRng } from '../../src/core/rng';
import { hslToRgb, REGION, type Ramp } from '../../src/core/recolor';
import { knownIds, parseSave } from '../../src/core/save';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();
const C = content.character;

describe('aparência: escolhas', () => {
  it('girar a opção dá a volta', () => {
    // As opções que o criador mostra (só as peles com cor).
    const skins = creatorOptions(C, 'skin');
    const last = skins.at(-1)!.id;
    expect(cycle(C, { ...C.default, skin: last }, 'skin', 1).skin).toBe(skins[0]!.id);
    expect(cycle(C, { ...C.default, skin: skins[0]!.id }, 'skin', -1).skin).toBe(last);
  });

  it('sorteio repetível com a mesma semente, sempre válido e só com opções do criador', () => {
    const a = randomAppearance(C, createRng(7));
    expect(randomAppearance(C, createRng(7))).toEqual(a);
    for (let s = 0; s < 50; s++) {
      const r = randomAppearance(C, createRng(s));
      expect(normalizeAppearance(C, r).fixed).toEqual([]);
      for (const key of CREATOR_KEYS) expect(creatorOptions(C, key, r.body).map((o) => o.id)).toContain(r[key]);
    }
  });

  it('escolha que não existe volta ao padrão', () => {
    const { appearance, fixed } = normalizeAppearance(C, { ...C.default, hairStyle: 'moicano', skin: 42 });
    expect(appearance.hairStyle).toBe(C.default.hairStyle);
    expect(fixed).toEqual(['skin', 'hairStyle']);
  });

  it('três tons de pele; save com um tom que saiu do jogo passa para o padrão', () => {
    expect(creatorOptions(C, 'skin').map((o) => o.id)).toEqual(['tan', 'brown', 'dark']);
    for (const skin of ['light', 'pale', 'east_asian']) {
      const { appearance, fixed } = normalizeAppearance(C, { ...C.default, hairColor: 'blond', skin });
      expect(appearance).toEqual({ ...C.default, hairColor: 'blond', skin: 'tan' });
      expect(fixed).toEqual(['skin']);
    }
  });

  it('nome: sem espaços sobrando e com limite', () => {
    expect(cleanPlayerName('  Ana   Lu  ')).toBe('Ana Lu');
    expect(cleanPlayerName('   ')).toBe('');
    expect(cleanPlayerName('a'.repeat(30))).toHaveLength(14);
  });
});

describe('aparência no save', () => {
  const known = knownIds(content);

  it('save_v12 guarda nome e aparência; escolha que sumiu volta ao padrão', () => {
    const raw = readFileSync('tests/fixtures/save_v12.json', 'utf8');
    const { state } = parseSave(raw, known);
    expect(state.player.name).toBe('Bia');
    expect(state.player.appearance?.hairStyle).toBe('curly');
    const broken = JSON.parse(raw);
    broken.player.appearance.top = 'armadura';
    expect(parseSave(JSON.stringify(broken), known).state.player.appearance?.top).toBe(C.default.top);
  });

  it('save antigo (v11): sem nome e com a aparência padrão', () => {
    const { state } = parseSave(readFileSync('tests/fixtures/save_v11.json', 'utf8'), known);
    expect(state.player).toEqual({ name: '', appearance: null, pronoun: 'she' });
    expect(new GameSession(content, state).appearance()).toEqual(C.default);
  });

  it('jogo novo começa sem nome (o criador preenche)', () => {
    expect(newGameState(100).player).toEqual({ name: '', appearance: null, pronoun: 'she' });
  });
});

describe('aparência: corpo feminino e masculino', () => {
  const M = C.mannequin;
  const male = withBody(C, C.default, 'male');

  it('cada corpo oferece só as suas roupas e os seus cabelos, todos animados no jogo', () => {
    expect(creatorOptions(C, 'body').map((o) => o.id)).toEqual(['female', 'male']);
    expect(creatorOptions(C, 'top', 'male')).toHaveLength(4);
    expect(creatorOptions(C, 'hairStyle', 'male')).toHaveLength(8); // 7 penteados e careca
    for (const { id } of creatorOptions(C, 'top', 'male')) expect(layerPieces(M, { ...male, top: id }).outfitInGame).toBe(id);
    for (const { id } of creatorOptions(C, 'hairStyle', 'male')) if (id !== 'none') expect(layerPieces(M, { ...male, hairStyle: id }).hairInGame).toBe(id);
  });

  it('trocar de corpo guarda pele, olhos e cores e troca só o que o outro não tem', () => {
    const a = { ...C.default, skin: 'dark', eyes: 'green', hairColor: 'pink' };
    const m = cycle(C, a, 'body', 1);
    expect(m).toEqual({ ...a, body: 'male', top: 'blue_hoodie', hairStyle: 'spiky_quiff' });
    expect(cycle(C, m, 'body', 1).body).toBe('female');
    expect(withBody(C, { ...a, hairStyle: 'none' }, 'male').hairStyle).toBe('none'); // careca vale nos dois
    expect(cycle(C, m, 'top', 1).top).toBe('orange_hoodie');
  });

  it('roupa do outro corpo (arquivo editado) vira a de reserva', () => {
    expect(layerPieces(M, { ...male, top: 'white_dress', hairStyle: 'braids' })).toMatchObject({ outfitInGame: 'blue_hoodie', hairInGame: 'spiky_quiff' });
  });

  it('o sorteio traz os dois corpos', () => {
    const rng = createRng(3);
    expect(new Set(Array.from({ length: 30 }, () => randomAppearance(C, rng).body))).toEqual(new Set(['female', 'male']));
  });

  it('acusa corpo sem arte, corpo desconhecido e roupa repetida em dois corpos', () => {
    const bodies = { ...M.bodies, alien: M.bodies.male!, male: { ...M.bodies.male!, outfits: { ...M.bodies.male!.outfits, hoodie: true } } };
    const errors = validateCharacter({ ...C, bodies: [...C.bodies, { id: 'ghost', name: 'X' }], mannequin: { ...M, bodies } });
    expect(errors.some((e) => e.includes('"alien"'))).toBe(true);
    expect(errors.some((e) => e.includes('(ghost)'))).toBe(true);
    expect(errors.some((e) => e.includes('"hoodie" já é de outro corpo'))).toBe(true);
  });

  it('save: o masculino é guardado; save antigo com aparência fica com o corpo feminino', () => {
    const known = knownIds(content);
    const now = parseSave(readFileSync('tests/fixtures/save_v44.json', 'utf8'), known).state.player;
    expect(now).toMatchObject({ name: 'Leo', pronoun: 'he', appearance: { body: 'male', top: 'blue_hoodie', hairStyle: 'spiky_quiff' } });
    expect(parseSave(readFileSync('tests/fixtures/save_v12.json', 'utf8'), known).state.player.appearance?.body).toBe('female');
  });

  it('as mãos de toda roupa foram medidas', () => {
    const hands = JSON.parse(readFileSync('data/hand_anchors.json', 'utf8')) as { outfits: Record<string, unknown> };
    const all = C.bodies.flatMap(({ id }) => Object.keys(mannequinFor(M, id).outfits));
    expect(Object.keys(hands.outfits).sort()).toEqual(all.sort());
  });
});

describe('aparência: dados do manequim', () => {
  const m = C.mannequin;

  it('os dados atuais são válidos e toda pose tem animação', () => {
    expect(validateCharacter(C)).toEqual([]);
    for (const pose of POSES) expect(m.anims).toContain(m.poseAnim[pose]);
  });

  it('acusa pose sem animação, quadro que não divide pela resolução e reserva sem animação', () => {
    const bad = { ...C, mannequin: { ...m, frameWidth: 81, poseAnim: { ...m.poseAnim, wash: 'dance' }, outfits: { ...m.outfits, [m.fallback.outfit]: false } } };
    const errors = validateCharacter(bad);
    expect(errors.some((e) => e.includes('"wash"'))).toBe(true);
    expect(errors.some((e) => e.includes('múltiplo de resolution'))).toBe(true);
    expect(errors.some((e) => e.includes('roupa de reserva'))).toBe(true);
  });

  it('padrão e exemplos usam só peças e cores do criador', () => {
    for (const a of [C.default, ...C.presets]) for (const key of CREATOR_KEYS) expect(creatorOptions(C, key, a.body).map((o) => o.id)).toContain(a[key]);
  });
});

describe('aparência: manequim em camadas', () => {
  const L = C.mannequin;

  it('peça só de frente: o criador mostra a escolhida e o jogo usa a de reserva', () => {
    // Exemplo próprio (hoje todas as peças têm animação): casaco e afro marcados como só de frente.
    const onlyFront = { ...L, outfits: { ...L.outfits, winter_coat: false }, hair: { ...L.hair, afro: false } };
    const p = layerPieces(onlyFront, { ...C.default, top: 'winter_coat', hairStyle: 'afro' });
    expect(p).toEqual({ outfit: 'winter_coat', outfitInGame: L.fallback.outfit, hair: 'afro', hairInGame: L.fallback.hair });
  });

  it('todas as roupas e cabelos do criador andam no jogo (nenhum cai na peça de reserva)', () => {
    expect(creatorOptions(C, 'top')).toHaveLength(9);
    expect(creatorOptions(C, 'hairStyle')).toHaveLength(10); // 9 penteados e careca
    for (const { id } of creatorOptions(C, 'top')) expect(layerPieces(L, { ...C.default, top: id }).outfitInGame).toBe(id);
    for (const { id } of creatorOptions(C, 'hairStyle')) if (id !== 'none') expect(layerPieces(L, { ...C.default, hairStyle: id }).hairInGame).toBe(id);
  });

  it('careca não tem cabelo; roupa sem arte (do criador antigo) vira a de reserva', () => {
    const p = layerPieces(L, { ...C.default, top: 'apron', hairStyle: 'none' });
    expect(p.outfit).toBe(L.fallback.outfit);
    expect(p.hair).toBeNull();
    expect(p.hairInGame).toBeNull();
  });

  it('cores: só pele e cabelo têm rampa; a roupa fica nas cores do desenho', () => {
    const r = layerRamps(L, { ...C.default, hairColor: 'blond', skin: 'dark', topColor: 'green' });
    expect(r[REGION.hair]?.hue).toBe(L.ramps.hair.blond![0]);
    expect(r[REGION.skin]?.light).toEqual([L.ramps.skin.dark![2], L.ramps.skin.dark![3]]);
    expect(r[REGION.top]).toBeUndefined();
    expect(r[REGION.bottom]).toBeUndefined();
  });

  it('sobrancelha segue a cor do cabelo, mais escura que o tom médio dele', () => {
    for (const hairColor of Object.keys(L.ramps.hair)) {
      const r = layerRamps(L, { ...C.default, hairColor });
      const [hair, brow] = [r[REGION.hair]!, r[REGION.brow]!];
      expect(brow.hue).toBe(hair.hue);
      expect(brow.light[0]).toBe(brow.light[1]);
      expect(brow.light[0]).toBeLessThan((hair.light[0] + hair.light[1]) / 2);
    }
  });

  it('bochecha e boca acompanham o tom de pele, mais vermelhas', () => {
    for (const skin of Object.keys(L.ramps.skin)) {
      const r = layerRamps(L, { ...C.default, skin });
      const [s, cheek, lips] = [r[REGION.skin]!, r[REGION.cheek]!, r[REGION.lips]!];
      expect(cheek.hue).toBe((s.hue + L.blush.cheek[skin]![0] + 360) % 360);
      expect(lips.hue).toBe((s.hue + L.blush.lips[0] + 360) % 360);
      expect(lips.sat).toBeGreaterThan(s.sat);
      expect(cheek.sat).toBeGreaterThan(s.sat);
      expect(cheek.light[1]).toBeCloseTo(s.light[1] + L.blush.cheek[skin]![2]);
    }
  });

  it('contorno da pele: a mesma proporção mais escura em todos os tons', () => {
    const lum = (r: Ramp, l: number) => hslToRgb(r.hue, r.sat, l).reduce((n, v, i) => n + v * [0.3, 0.59, 0.11][i]!, 0);
    for (const skin of Object.keys(L.ramps.skin)) {
      const r = layerRamps(L, { ...C.default, skin });
      const [s, line] = [r[REGION.skin]!, r[REGION.outline]!];
      expect(lum(line, line.light[0] / 0.92) / lum(s, s.light[1])).toBeCloseTo(0.48, 1);
    }
    const errors = validateCharacter({ ...C, mannequin: { ...L, outline: [1.2, 0.4, 0.4], hairOutline: { verde: 0.5 } } });
    expect(errors.some((e) => e.includes('mannequin.outline'))).toBe(true);
    expect(errors.some((e) => e.includes('hairOutline.verde'))).toBe(true);
  });

  it('olhos: cinco cores, cada uma com um tom para cada tom da íris do desenho', () => {
    expect(creatorOptions(C, 'eyes').map((o) => o.id)).toEqual(['brown', 'black', 'blue', 'green', 'hazel']);
    expect(L.eyes.brown).toEqual(L.iris); // o castanho é o próprio desenho
    for (const tones of Object.values(L.eyes)) expect(tones).toHaveLength(L.iris.length);
    expect(cycle(C, { ...C.default, eyes: 'hazel' }, 'eyes', 1).eyes).toBe('brown');
    const errors = validateCharacter({ ...C, mannequin: { ...L, eyes: { ...L.eyes, blue: ['1d2f4f'], violet: L.iris } } });
    expect(errors.some((e) => e.includes('mannequin.eyes.blue'))).toBe(true);
    expect(errors.some((e) => e.includes('"violet"'))).toBe(true);
  });

  it('o criador só oferece peças com arte e cores com rampa', () => {
    expect(creatorOptions(C, 'top').map((o) => o.id).sort()).toEqual(Object.keys(L.outfits).sort());
    expect(creatorOptions(C, 'hairStyle').map((o) => o.id)).toContain('none');
    for (const o of creatorOptions(C, 'hairColor')) expect(L.ramps.hair[o.id]).toBeDefined();
    const random = randomAppearance(C, createRng(7));
    expect(Object.keys(mannequinFor(L, random.body).outfits)).toContain(random.top);
  });
});
