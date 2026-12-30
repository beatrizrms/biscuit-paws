/** Como mostrar o canvas do jogo numa escala que não é inteira nos pixels da tela (decisão 329). */
export interface ViewPlan {
  /** Ampliação inteira, pixel a pixel, antes de reduzir (a primeira inteira acima da escala da tela). */
  up: number;
  /** Tamanho final, em pixels de verdade da tela. */
  width: number;
  height: number;
}

/** Diferença até a escala inteira que não chega a deslocar meio pixel na largura toda do canvas. */
const EPSILON = 0.0004;

/**
 * `ratio`: quantos pixels da tela cada pixel do canvas ocupa (com o Windows em 150%, 1,5). Escala inteira: null, o
 * navegador amplia certo sozinho. Se não, ampliar direto deixaria uns pixels com o dobro do tamanho dos vizinhos.
 */
export function viewPlan(ratio: number, width: number, height: number): ViewPlan | null {
  if (!(ratio > 0) || (ratio >= 1 && Math.abs(ratio - Math.round(ratio)) < EPSILON)) return null;
  return { up: Math.ceil(ratio), width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

/** Até esta fração da tela, vale ficar na escala exata (a arte sai nítida e a sobra quase não se vê). */
const CRISP_MIN = 0.97;

/**
 * Escala do jogo na janela do computador (px CSS por px do jogo): ocupa a tela toda, sem mudar a proporção
 * (decisão 336). `renderScale`: pixels do canvas por px do jogo.
 */
export function fillZoom(fit: number, dpr: number, renderScale: number): number {
  const exact = (Math.floor((fit * dpr) / renderScale + EPSILON) * renderScale) / dpr;
  return exact >= fit * CRISP_MIN ? Math.min(exact, fit) : fit;
}

/** Quanto deslocar (px CSS) para a posição cair num pixel inteiro da tela. */
export function snapOffset(cssPos: number, dpr: number): number {
  return Math.round(cssPos * dpr) / dpr - cssPos;
}
