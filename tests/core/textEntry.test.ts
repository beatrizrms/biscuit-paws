import { describe, expect, it } from 'vitest';
import { eraseChar, startsWord, typeChar } from '../../src/core/textEntry';
import ptBR from '../../data/i18n/pt-BR.json';

describe('escrever com o teclado na tela', () => {
  it('escreve até o limite e não passa dele', () => {
    expect(typeChar('Bi', 'a', 14)).toBe('Bia');
    expect(typeChar('Bia', 'x', 3)).toBe('Bia');
  });
  it('espaço no começo ou repetido não entra', () => {
    expect(typeChar('', ' ', 14)).toBe('');
    expect(typeChar('Ana', ' ', 14)).toBe('Ana ');
    expect(typeChar('Ana ', ' ', 14)).toBe('Ana ');
  });
  it('a primeira letra de cada palavra sai maiúscula', () => {
    expect([startsWord(''), startsWord('Ana '), startsWord('Ana')]).toEqual([true, true, false]);
  });
  it('apaga uma letra por vez, com acento e tudo', () => {
    expect(eraseChar('João')).toBe('Joã');
    expect(eraseChar('Joa\u0303')).toBe('Jo');
    expect(eraseChar('')).toBe('');
  });
  it('o teclado tem fileiras do mesmo tamanho, sem letra repetida, e todas as letras do português', () => {
    const rows = ptBR.keyboard.rows.map((r) => r.split(' '));
    expect(new Set(rows.map((r) => r.length)).size).toBe(1);
    const all = rows.flat();
    expect(new Set(all).size).toBe(all.length);
    for (const c of 'abcdefghijklmnopqrstuvwxyzçáâãàéêíóôõú0123456789') expect(all).toContain(c);
  });
});
