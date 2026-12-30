// Escrever sem teclado (o teclado na tela, para o controle de videogame): só as regras do texto.
// Puro: sem Phaser, DOM ou window.

/** A próxima letra sai maiúscula sozinha: no começo do nome e depois de um espaço ("Ana Clara"). */
export function startsWord(value: string): boolean {
  return value === '' || value.endsWith(' ');
}

/** O texto com mais uma letra (sem passar do limite; espaço no começo ou repetido não entra). */
export function typeChar(value: string, char: string, max: number): string {
  if (char === ' ' && startsWord(value)) return value;
  return [...value].length >= max ? value : value + char;
}

/** O texto sem a última letra (inteira, mesmo com acento em duas partes). */
export function eraseChar(value: string): string {
  return [...value.normalize('NFC')].slice(0, -1).join('');
}
