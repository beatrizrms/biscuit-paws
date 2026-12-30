// Como a página foi aberta, a tela cheia e a saída do jogo (as duas últimas, só no programa de computador).
import { desktop } from './desktop';

/** A página foi recarregada (F5), e não aberta de novo? No navegador, a entrada de navegação diz o tipo. */
export function pageWasReloaded(): boolean {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'reload';
}

/** Dá para sair do jogo por aqui? (No navegador, quem fecha é a aba.) */
export const canQuit = (): boolean => desktop() !== null;

export function quitGame(): void {
  void desktop()?.quit();
}

/** A janela está em tela cheia? null = quem cuida disso é o navegador. */
export async function windowFullscreen(on?: boolean): Promise<boolean | null> {
  return (await desktop()?.fullscreen(on)) ?? null;
}
