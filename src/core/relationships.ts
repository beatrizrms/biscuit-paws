// Corações entre quem quer que seja (gato e protagonista, vizinho e protagonista, NPC e gato).
// Puro: sem Phaser, DOM ou window. Os pontos ficam no save; os corações são calculados.
import type { GameState } from './state';

export const PLAYER = 'player';

export interface RelationshipsConfig {
  schemaVersion: 1;
  pointsPerHeart: number;
  maxHearts: number;
  /** Pontos que o gato ganha ao comer da tigela. */
  feedPoints: number;
  /** Pontos por petisco dado na mão. */
  treatPoints: number;
  /** O primeiro petisco do dia de cada gato (um coração inteiro). */
  treatFirstPoints: number;
  /** Mini game de cuidado com o gato (escova, varinha, remédio): pontos pelo resultado (falhou: nada). */
  careGamePoints?: { ok: number; great: number };
  /** Descuido: saúde, alegria ou higiene em zero por `days` dias seguidos tira `hearts` coração(ões). */
  neglect?: { days: number; hearts: number; runAwayDays?: number; runAwayReputation?: number; neverRunAway?: string[] };
  /**
   * Custo de cada coração (do 1º ao último) para quem tem o id com este prefixo; ex.: "npc." com [100, 100, 150, ...] deixa
   * a amizade mais lenta perto do topo (decisão 315). Sem prefixo que case, todo coração custa pointsPerHeart (os gatos).
   */
  heartCosts?: Record<string, number[]>;
}

/** O custo de cada coração para quem recebe `to` (maxHearts posições). */
export function heartCostsFor(config: RelationshipsConfig, to: string): number[] {
  const prefix = Object.keys(config.heartCosts ?? {}).find((k) => to.startsWith(k));
  const curve = prefix ? config.heartCosts![prefix]! : [];
  return Array.from({ length: config.maxHearts }, (_, i) => curve[i] ?? config.pointsPerHeart);
}

/** Pontos para chegar a `n` corações com `to` (0 = nenhum). */
export function pointsForHearts(config: RelationshipsConfig, to: string, n: number): number {
  return heartCostsFor(config, to).slice(0, Math.max(0, n)).reduce((a, b) => a + b, 0);
}

/** Corações que `pts` pontos valem com `to`. */
export function heartsFor(config: RelationshipsConfig, to: string, pts: number): number {
  let n = 0;
  let need = 0;
  for (const cost of heartCostsFor(config, to)) {
    need += cost;
    if (pts < need) break;
    n++;
  }
  return n;
}

/** Chave do par, sempre na mesma ordem em que foi pedida (quem sente -> por quem). */
export function pairKey(from: string, to: string): string {
  return `${from}|${to}`;
}

export function points(state: GameState, from: string, to: string): number {
  return state.relationships[pairKey(from, to)] ?? 0;
}

export function hearts(state: GameState, config: RelationshipsConfig, from: string, to: string): number {
  return heartsFor(config, to, points(state, from, to));
}

/** Soma pontos (sem passar do máximo nem ficar negativo) e devolve [antes, depois] em corações. */
export function addPoints(state: GameState, config: RelationshipsConfig, from: string, to: string, delta: number): [number, number] {
  const before = hearts(state, config, from, to);
  const max = pointsForHearts(config, to, config.maxHearts);
  state.relationships[pairKey(from, to)] = Math.max(0, Math.min(max, points(state, from, to) + delta));
  return [before, hearts(state, config, from, to)];
}
