// Movimento da personagem a partir das teclas. Puro: sem Phaser, DOM ou window.

export type Direction = 'down' | 'left' | 'right' | 'up';
/** Para onde o desenho olha: as 4 direções e as diagonais (a interação continua nas 4). */
export type Diagonal = 'down-left' | 'down-right' | 'up-left' | 'up-right';
export type View = Direction | Diagonal;

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export interface Movement {
  vx: number;
  vy: number;
  moving: boolean;
  facing: Direction;
  /** O desenho: a diagonal quando anda na diagonal (duas teclas), senão a mesma de facing. */
  view: View;
}

/**
 * Converte teclas em velocidade (px/s). Na diagonal a velocidade é normalizada,
 * para não andar mais rápido. A direção atual é mantida enquanto ainda for válida,
 * para a animação não "piscar" ao apertar uma segunda tecla.
 */
export function movementFromInput(input: InputState, speed: number, current: Direction): Movement {
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (dx === 0 && dy === 0) return { vx: 0, vy: 0, moving: false, facing: current, view: current };

  const len = Math.hypot(dx, dy);
  const active: Direction[] = [];
  if (dx < 0) active.push('left');
  if (dx > 0) active.push('right');
  if (dy < 0) active.push('up');
  if (dy > 0) active.push('down');
  const facing = active.includes(current) ? current : active[0]!;

  const view: View = dx && dy ? (`${dy > 0 ? 'down' : 'up'}-${dx > 0 ? 'right' : 'left'}` as Diagonal) : facing;
  return { vx: (dx / len) * speed, vy: (dy / len) * speed, moving: true, facing, view };
}

/** Correr (R segurado): quanto mais rápido, sem nada nas mãos ou carregando algo. */
export interface RunConfig {
  factor: number;
  carryingFactor: number;
  /** O botão Correr do celular: um pouco mais rápido que o direcional na borda (sem isto, igual a factor). */
  buttonFactor?: number;
  buttonCarryingFactor?: number;
}

/**
 * Multiplicador da velocidade: andando, 1; correndo, factor; correndo carregando algo, um pouco menos. 'button': o
 * botão Correr do celular, um pouco mais rápido.
 */
export function runFactor(running: boolean | 'button', carrying: boolean, cfg: RunConfig): number {
  if (!running) return 1;
  if (running === 'button') return carrying ? (cfg.buttonCarryingFactor ?? cfg.carryingFactor) : (cfg.buttonFactor ?? cfg.factor);
  return carrying ? cfg.carryingFactor : cfg.factor;
}
