import type { Desktop } from './desktop';
import type { Storage } from './storage';

/** Armazenamento em arquivos (jogo no computador): cada chave é um arquivo na pasta de saves do sistema. */
export class FileStorage implements Storage {
  private closing = false;

  constructor(private desk: Desktop) {
    // Fechando a janela, uma gravação que espera resposta se perderia: daí em diante, grava na hora. (Na captura, para
    // valer antes de quem grava no pagehide.)
    window.addEventListener('pagehide', () => (this.closing = true), true);
  }

  load(key: string): Promise<string | null> {
    return this.desk.load(key);
  }

  async save(key: string, json: string): Promise<void> {
    if (!this.closing) return this.desk.save(key, json);
    if (!this.desk.saveNow(key, json)) throw new Error('save não gravado');
  }

  remove(key: string): Promise<void> {
    return this.desk.remove(key);
  }

  list(): Promise<string[]> {
    return this.desk.list();
  }
}
