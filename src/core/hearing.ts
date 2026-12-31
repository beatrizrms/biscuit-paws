// Som que sai de um lugar (o sino da porta do café): quanto se ouve de onde ela está. Puro: o jogo só toca.
import type { Cell } from './map';

/** Num mapa: um volume fixo (0 a 1), ou o volume na origem (`at`), caindo até sumir a `silentAt` células dela. */
export type Heard = number | { at: Cell; gain: number; silentAt: number };

/** O volume (0 a 1) do som para quem está em `cell` do mapa; mapa fora da lista: não se ouve. */
export function heardGain(heard: Record<string, Heard>, mapId: string, cell: Cell): number {
  const h = heard[mapId];
  if (h === undefined) return 0;
  if (typeof h === 'number') return h;
  const d = Math.hypot(cell[0] - h.at[0], cell[1] - h.at[1]);
  return Math.max(0, h.gain * (1 - d / h.silentAt));
}
