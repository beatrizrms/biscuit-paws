import { desktop } from './desktop';
import { FileStorage } from './fileStorage';
import { LocalStorage } from './localStorage';
import type { Storage } from './storage';

/** Onde os saves ficam: em arquivos no programa de computador, na memória do navegador no resto (celular incluído). */
export function createStorage(): Storage {
  const desk = desktop();
  return desk ? new FileStorage(desk) : new LocalStorage();
}

/**
 * Pede ao navegador para não apagar os saves quando faltar espaço no aparelho (o celular faz isso com páginas pouco
 * usadas). Quem decide é o navegador; no programa de computador não precisa.
 */
export function keepStorage(): void {
  if (!desktop()) void navigator.storage?.persist?.().catch(() => false);
}
