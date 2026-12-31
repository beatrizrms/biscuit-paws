// O `test` dos testes de tela: as cenas, falas e transições correm mais depressa (o andar da personagem, a física e as
// regras do jogo ficam na velocidade normal). E2E_SPEED=1 roda na velocidade do jogo, para investigar um problema.
import { test as base, type Page } from '@playwright/test';

export const SPEED = Number(process.env.E2E_SPEED ?? 5);

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript((speed) => {
      // Lido em WorldScene (só no modo de desenvolvimento): relógio das cenas e movimentos dos personagens.
      Object.assign(window, { __biscuitPawsSpeed: speed });
      // O controle ligado no computador (alguém pode estar jogando) não entra no teste.
      navigator.getGamepads = () => [];
      // As esperas longas da interface (avisos, novidades, resumo do dia): no mínimo 1 s, para o teste conseguir ler.
      const original = window.setTimeout.bind(window);
      window.setTimeout = ((fn: TimerHandler, ms = 0, ...args: unknown[]) => original(fn, ms > 1000 ? Math.max(1000, ms / speed) : ms, ...args)) as typeof window.setTimeout;
    }, SPEED);
    await use(page);
  },
});
/**
 * Espaço para passar a fala ou cena aberta, só se ela ainda está aberta na hora da tecla. Com as cenas rápidas, uma tecla
 * que chega logo depois de fechar vira "usar" no mundo (limpava a sujeira ao lado, por exemplo).
 */
export async function tapSpace(page: Page, open = '.dialogue-layer.open, .cutscene.open, .item-reveal'): Promise<void> {
  await page.evaluate((sel) => {
    if (!document.querySelector(sel)) return;
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', keyCode: 32, bubbles: true, cancelable: true }));
  }, open);
}

export { expect, type Page } from '@playwright/test';
