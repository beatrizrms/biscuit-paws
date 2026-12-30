// Interface de armazenamento. No navegador: localStorage. No programa de computador (Electron): arquivos em disco.
// Assíncrona de propósito, porque ler arquivos no Electron é assíncrono. Quem escolhe é createStorage.ts.

export interface Storage {
  load(key: string): Promise<string | null>;
  save(key: string, json: string): Promise<void>;
  remove(key: string): Promise<void>;
  list(): Promise<string[]>;
}
