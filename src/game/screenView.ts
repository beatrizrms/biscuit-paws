import type Phaser from 'phaser';
import { snapOffset, viewPlan, type ViewPlan } from '../core/screenScale';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './screen';

/**
 * Em telas com escala do Windows de 125% ou 150%, cada pixel do canvas ocuparia 1,25 ou 1,5 pixel da tela, e a arte
 * saía com pixels de tamanhos diferentes (decisão 329). Aqui um canvas por cima mostra cada quadro já no tamanho exato
 * da tela: amplia em escala inteira e depois reduz suavizando. O canvas do Phaser continua embaixo, recebendo o mouse.
 */
export class ScreenView {
  private view: HTMLCanvasElement | null = null;
  private big: HTMLCanvasElement | null = null;
  private plan: ViewPlan | null = null;

  constructor(private game: Phaser.Game, private stage: HTMLElement) {
    game.events.on('postrender', this.draw, this);
  }

  /** `cssZoom`: px CSS por pixel do canvas. Chamar sempre que o tamanho da tela muda. */
  layout(cssZoom: number): void {
    const dpr = window.devicePixelRatio || 1;
    const [width, height] = [CANVAS_WIDTH, CANVAS_HEIGHT];
    this.plan = viewPlan(cssZoom * dpr, width, height);
    if (!this.plan) {
      this.view?.remove();
      this.view = this.big = null;
      return;
    }
    if (!this.view || !this.big) {
      this.big = document.createElement('canvas');
      this.view = document.createElement('canvas');
      this.view.className = 'screen-view';
      // Primeiro filho: por cima do canvas do Phaser (que não tem posição) e por baixo da interface.
      this.stage.prepend(this.view);
    }
    resize(this.big, width * this.plan.up, height * this.plan.up);
    resize(this.view, this.plan.width, this.plan.height);
    const at = this.stage.getBoundingClientRect();
    Object.assign(this.view.style, {
      width: `${this.plan.width / dpr}px`,
      height: `${this.plan.height / dpr}px`,
      left: `${snapOffset(at.left, dpr)}px`,
      top: `${snapOffset(at.top, dpr)}px`,
    });
  }

  /** Logo depois de o Phaser desenhar: o quadro do WebGL só pode ser copiado neste momento. */
  private draw(): void {
    if (!this.plan || !this.view || !this.big) return;
    const big = this.big.getContext('2d', { alpha: false });
    const view = this.view.getContext('2d', { alpha: false });
    if (!big || !view) return;
    big.imageSmoothingEnabled = false; // mudar o tamanho do canvas volta isto ao padrão
    big.drawImage(this.game.canvas, 0, 0, this.big.width, this.big.height);
    view.imageSmoothingEnabled = true;
    view.drawImage(this.big, 0, 0, this.view.width, this.view.height);
  }
}

/** Só quando muda: dar tamanho a um canvas apaga o que está nele. */
function resize(canvas: HTMLCanvasElement, width: number, height: number): void {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}
