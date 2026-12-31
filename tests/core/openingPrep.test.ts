// Preparativos da inauguração (data/business.json: openingPrep; passos optional de story.inauguration).
import { describe, expect, it } from 'vitest';
import { knownIds, parseSave, serializeSave } from '../../src/core/save';
import { GameSession } from '../../src/core/session';
import { newGameState } from '../../src/core/state';
import { loadContent } from './content';

const content = loadContent();
const cfg = content.business.openingPrep!;

/** Café já atendendo (primeiro cliente feito), ainda sem inaugurar. */
function cafe() {
  const state = newGameState(500, 'map.street', 10 * 60);
  state.story.completed.push('story.first_customer');
  state.business = 'soft_open';
  const session = new GameSession(content, state);
  const events: string[] = [];
  session.bus.onAny((n) => events.push(n));
  return { state, session, events };
}

describe('preparativos da inauguração', () => {
  it('a Jacque viu o cartaz: no dia seguinte ao primeiro, ela se apresenta no café (sem contar como convite); a feira não repete', () => {
    const { session, state } = cafe();
    const beats = content.story.beats.map((b) => b.id);
    state.story.completed = beats.slice(0, beats.indexOf('story.first_customer') + 1);
    state.location = content.map.id;
    const scripts: string[] = [];
    session.bus.on('script.requested', ({ scriptId }) => scripts.push(scriptId));
    expect(session.doJobPoint(cfg.posters[0]!)).toEqual({ ok: true });
    session.tickClock(2);
    expect(state.story.completed).toContain('story.first_poster');
    expect(scripts).not.toContain('scr.jacque_meet_poster'); // no mesmo dia, não
    state.day += 1;
    state.time = 10 * 60 + 5;
    session.tickClock(2);
    expect(scripts).toContain('scr.jacque_meet_poster');
    expect(state.flags['met.jacque']).toBe(true);
    expect(state.openingPrep?.invited ?? []).not.toContain('npc.jacque');
    // A feira de adoção (o plano B) não começa para quem já conheceu a Jacque.
    const fair = content.story.beats.find((b) => b.id === 'story.jacque_meet')!;
    expect(JSON.stringify(fair.start)).toContain('met.jacque');
  });

  it('a conversa que convida: o convite, a resposta e a pista de outro amigo que falta (só no dia do convite)', () => {
    const { session, state } = cafe();
    state.flags['met.old_neighbor'] = true;
    state.flags['builder.called'] = true;
    expect(session.inviteTalk('npc.gabi')).toBeNull();
    session.noteFriendChat('npc.gabi');
    const talk = session.inviteTalk('npc.gabi')!;
    expect(talk.ask).toBe(cfg.invite!.ask);
    expect(talk.yes).toBe(cfg.invite!.yes['npc.gabi']);
    // A pista é de outro amigo que ela conhece e ainda não convidou (nunca da própria Gabi), com lugar e horário.
    const others = ['npc.neusa', 'npc.builder'].map((n) => cfg.invite!.whereabouts[n]!);
    expect(others.some((w) => talk.hint!.startsWith(w))).toBe(true);
    expect(session.inviteTalk('npc.neusa')).toBeNull();
    state.day += 1;
    expect(session.inviteTalk('npc.gabi')).toBeNull();
  });

  it('nos preparativos, os amigos passeiam mais (pelo menos friendWalkChance dos dias)', () => {
    const { session, state } = cafe();
    state.flags['met.old_neighbor'] = true;
    state.time = 9 * 60;
    const days = (on: boolean) => {
      state.business = on ? 'soft_open' : 'inaugurated';
      let n = 0;
      for (let d = 1; d <= 200; d++) {
        state.day = d;
        if (session.neighborWalksNow('map.street').some((w) => w.npc === 'npc.neusa')) n++;
      }
      return n;
    };
    const prep = days(true);
    const after = days(false);
    expect(prep).toBeGreaterThan(after);
    expect(prep / 200).toBeGreaterThan(cfg.friendWalkChance! - 0.1);
  });

  it('a Fernanda na clínica conversa como os outros: a fala do dia, os corações e o convite', () => {
    const { session, state } = cafe();
    expect(session.neighborHasChat('npc.fernanda')).toBe(true);
    const line = session.neighborChat('npc.fernanda');
    expect(content.npcTalks.find((t) => t.npc === 'npc.fernanda')!.chat).toContain(line);
    expect(state.openingPrep?.invited).toEqual(['npc.fernanda']);
    expect(state.relationships['player|npc.fernanda'] ?? 0).toBeGreaterThan(0);
  });

  it('o Tião volta para casa pela rua no fim da tarde (com ou sem obra) e a conversa conta o convite', () => {
    const { session, state } = cafe();
    state.flags['builder.called'] = true;
    const def = content.npcWalks.find((w) => w.npc === 'npc.builder')!;
    expect(def.map).toBe('map.street');
    // Algum dia da semana ele passa (sorteio pelo dia), entre 17h e 19h.
    state.time = 17 * 60 + 30;
    let day = 0;
    for (let d = 1; d <= 30 && !day; d++) {
      state.day = d;
      if (session.neighborWalksNow('map.street').some((w) => w.npc === 'npc.builder')) day = d;
    }
    expect(day).toBeGreaterThan(0);
    state.time = 12 * 60;
    expect(session.neighborWalksNow('map.street').some((w) => w.npc === 'npc.builder')).toBe(false);
    expect(session.neighborChat('npc.builder')).toBeTruthy();
    expect(state.openingPrep?.invited).toEqual(['npc.builder']);
  });

  it('os cartazes: a loja de móveis e o ponto de ônibus (rua) e um poste da praça; colado, o cartaz aparece no lugar', () => {
    const { session, state, events } = cafe();
    const pending = () => [...session.pendingJobPoints('map.street'), ...session.pendingJobPoints('map.praca')].map((p) => p.id);
    expect(pending()).toEqual(expect.arrayContaining(cfg.posters));
    // Um por dia: o segundo no mesmo dia não vale (e o "!" some até amanhã).
    expect(session.doJobPoint(cfg.posters[0]!)).toEqual({ ok: true });
    expect(session.doJobPoint(cfg.posters[1]!).ok).toBe(false);
    expect(pending().some((id) => cfg.posters.includes(id))).toBe(false);
    for (const id of cfg.posters.slice(1)) {
      state.day += 1;
      expect(session.doJobPoint(id)).toEqual({ ok: true });
    }
    expect(state.openingPrep?.posters).toEqual(cfg.posters);
    expect(events.filter((e) => e === 'opening.poster')).toHaveLength(3);
    expect(pending().some((id) => cfg.posters.includes(id))).toBe(false);
    const drawn = [...session.mapData('map.street').objects, ...session.mapData('map.praca').objects].filter((o) => o.id.startsWith('obj.pt.opening_poster'));
    expect(drawn).toHaveLength(3);
    // Na parede, o tile e a altura de sempre; nos postes, o tile de objeto (ordenado com o poste), com a altura e o deslocamento do ponto.
    expect(drawn.find((o) => o.id === 'obj.' + cfg.posters[0])).toMatchObject({ tile: cfg.posterTile, lift: cfg.posterLift });
    expect(drawn.find((o) => o.id === 'obj.pt.opening_poster_3')).toMatchObject({ tile: 'ph_opening_poster_post', shiftX: 16 });
    // Papel colado não junta neve (a neve não acompanhava o deslocamento e ficava solta ao lado do poste).
    expect(drawn.some((o) => o.snowCap)).toBe(false);
  });

  it('antes do primeiro cliente ou depois de inaugurar, não há cartazes nem convites', () => {
    const state = newGameState(500, 'map.street', 10 * 60);
    const session = new GameSession(content, state);
    expect(session.openingPrepActive()).toBe(false);
    expect(session.pendingJobPoints('map.street').some((p) => cfg.posters.includes(p.id))).toBe(false);
  });

  it('plantas: comprar e receber não conta; a 3ª colocada risca o passo e avisa uma vez', () => {
    const { session, state } = cafe();
    const beats = content.story.beats.map((b) => b.id);
    state.story.completed = beats.slice(0, beats.indexOf('story.inauguration'));
    state.location = content.map.id;
    const rung: number[] = [];
    session.bus.on('goal.step_done', ({ beatId, step }) => beatId === 'story.inauguration' && rung.push(step));
    const i = content.story.beats.find((b) => b.id === 'story.inauguration')!.goal!.steps.findIndex((s) => 'placedTag' in s.when);
    const step = () => session.goals().find((g) => g.beatId === 'story.inauguration')!.steps[i]!;
    const plant = Object.values(content.items).find((x) => x.tags.includes('plant'))!.id;
    session.tickClock(2);
    state.inventory[plant] = 3;
    session.tickClock(2);
    expect(step().done).toBe(false);
    expect(step().progress).toEqual([0, 3]);
    const put = (n: number) => {
      state.placed.push({ uid: `t${n}`, item: plant, at: [2 + n, 5] } as never);
      session.tickClock(2);
    };
    put(1);
    put(2);
    expect(rung).not.toContain(i);
    put(3);
    expect(step().done).toBe(true);
    expect(rung.filter((x) => x === i)).toHaveLength(1);
    // Tirar e pôr de volta não toca outra vez.
    const back = state.placed.pop()!;
    session.tickClock(2);
    state.placed.push(back);
    session.tickClock(2);
    expect(rung.filter((x) => x === i)).toHaveLength(1);
  });

  it('o amigo que falta convidar vai e volta no horário dele até a conversa; com o convite de hoje já feito, ela avisa que fica para amanhã', () => {
    const { session, state } = cafe();
    state.flags['met.jacque'] = true;
    state.time = 17 * 60;
    const walk = () => session.neighborWalksNow('map.street').find((w) => w.npc === 'npc.jacque');
    const first = walk()!;
    session.markNeighborWalked('npc.jacque');
    const second = walk()!;
    expect(second.from).toEqual(first.to);
    expect(second.to).toEqual(first.from);
    session.noteFriendChat('npc.gabi'); // o convite de hoje
    expect(session.inviteWait('npc.gabi')).toBeNull();
    session.neighborChat('npc.jacque');
    expect(state.openingPrep?.invited).toEqual(['npc.gabi']);
    expect(session.inviteWait('npc.jacque')).toContain('Jacque');
    session.markNeighborWalked('npc.jacque');
    expect(walk()).toBeUndefined(); // já conversaram hoje
    state.day += 1;
    expect(walk()).toBeDefined();
    session.neighborChat('npc.jacque');
    expect(state.openingPrep?.invited).toEqual(['npc.gabi', 'npc.jacque']);
    expect(session.inviteTalk('npc.jacque')).not.toBeNull();
    // Já conversou hoje antes de os preparativos valerem: a conversa seguinte ainda convida.
    const late = cafe();
    late.state.business = 'inaugurated';
    late.session.noteFriendChat('npc.gabi');
    late.state.business = 'soft_open';
    late.session.noteFriendChat('npc.gabi');
    expect(late.state.openingPrep?.invited).toEqual(['npc.gabi']);
  });

  it('convidar: conversar com amigos durante os preparativos conta (cada um uma vez)', () => {
    const { session, state } = cafe();
    session.noteFriendChat('npc.gabi');
    session.noteFriendChat('npc.neusa'); // mesmo dia: um convite por dia
    expect(state.openingPrep?.invited).toEqual(['npc.gabi']);
    state.day += 1;
    session.noteFriendChat('npc.gabi');
    session.noteFriendChat('npc.neusa');
    expect(state.openingPrep?.invited).toEqual(['npc.gabi', 'npc.neusa']);
  });

  it('os passos extras não seguram a inauguração; feitos, dão reputação e mais clientes no dia', () => {
    const { session, state } = cafe();
    const beat = content.story.beats.find((b) => b.id === 'story.inauguration')!;
    expect(beat.goal!.steps.filter((s) => s.optional)).toHaveLength(4);
    expect(beat.effects?.some((e) => 'openingBonus' in e)).toBe(true);
    for (const id of cfg.posters) {
      session.doJobPoint(id);
      state.day += 1;
    }
    for (const npc of ['npc.gabi', 'npc.neusa', 'npc.joca']) {
      session.noteFriendChat(npc);
      state.day += 1;
    }
    const rep = session.reputation();
    (session as unknown as { applyEffect(e: unknown): void }).applyEffect({ openingBonus: true });
    expect(state.openingPrep?.steps).toBe(2);
    expect(session.reputation()).toBe(rep + 2 * cfg.reputationPerStep);
    expect(session.openingArrivalFactor()).toBeCloseTo(1 - 2 * cfg.arrivalFactorPerStep, 5);
    state.day += 1;
    expect(session.openingArrivalFactor()).toBe(1);
  });

  it('o save guarda os preparativos', () => {
    const { session, state } = cafe();
    session.doJobPoint(cfg.posters[0]!);
    session.noteFriendChat('npc.gabi');
    expect(parseSave(serializeSave(state, new Date(0)), knownIds(content)).state.openingPrep).toEqual(state.openingPrep);
  });
});
