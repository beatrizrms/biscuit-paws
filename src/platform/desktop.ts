// O jogo aberto como programa de computador (Electron): o que o programa oferece à página (electron/preload.cjs).
// No navegador, não existe: desktop() devolve null.

export interface SaveCopy {
  name: string;
  /** Quando foi guardada (ms). */
  at: number;
}

export interface Desktop {
  load(key: string): Promise<string | null>;
  save(key: string, text: string): Promise<void>;
  /** Grava e só volta depois de gravado (para a hora de fechar a janela). false = não deu. */
  saveNow(key: string, text: string): boolean;
  remove(key: string): Promise<void>;
  list(): Promise<string[]>;
  listCopies(): Promise<SaveCopy[]>;
  readCopy(name: string): Promise<string | null>;
  /** Devolve o nome usado (com um número, se já havia uma com esse nome). */
  writeCopy(name: string, text: string): Promise<string>;
  openCopiesFolder(): Promise<void>;
  /** A janela do sistema para escolher um arquivo (null = desistiu). */
  pickFile(): Promise<string | null>;
  /** Sem valor, só diz se está em tela cheia. */
  fullscreen(on?: boolean): Promise<boolean>;
  quit(): Promise<void>;
}

export function desktop(): Desktop | null {
  return (window as unknown as { biscuitDesktop?: Desktop }).biscuitDesktop ?? null;
}
