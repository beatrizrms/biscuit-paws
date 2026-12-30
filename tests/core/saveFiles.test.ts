// Os saves em arquivo do programa de computador (electron/saveFiles.cjs), numa pasta provisória.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { knownIds } from '../../src/core/save';
import { inspectSave } from '../../src/core/saveSlots';
import { buildContent } from '../../src/core/content';
import { rawContent } from './content';

const { createSaveFiles } = createRequire(import.meta.url)('../../electron/saveFiles.cjs');

let dir = '';
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'biscuit-saves-'))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('saves em arquivo', () => {
  it('grava, lê, lista e apaga; o que não existe é null', () => {
    const f = createSaveFiles(join(dir, 'saves'));
    expect(f.list()).toEqual([]);
    expect(f.load('slot1')).toBeNull();
    f.save('slot1', '{"a":"ção"}');
    f.save('slot1.bak', 'x');
    f.save('auto.origin', 'slot2');
    expect(f.load('slot1')).toBe('{"a":"ção"}');
    expect(f.list().sort()).toEqual(['auto.origin', 'slot1', 'slot1.bak']);
    f.remove('slot1');
    f.remove('slot1');
    expect(f.load('slot1')).toBeNull();
  });

  it('grava por inteiro: não sobra arquivo provisório, e um que sobrou de uma queda não atrapalha', () => {
    const f = createSaveFiles(dir);
    f.save('slot1', 'velho');
    writeFileSync(join(dir, 'slot1.json.tmp'), 'pela met');
    expect(f.load('slot1')).toBe('velho');
    expect(f.list()).toEqual(['slot1']);
    f.save('slot1', 'novo');
    expect(readdirSync(dir)).toEqual(['slot1.json']);
  });

  it('a chave nunca sai da pasta dos saves', () => {
    const f = createSaveFiles(dir);
    for (const bad of ['../fora', '..', 'a/b', 'a\\b', 'C:x', '', '.x', 'a..b']) expect(() => f.save(bad, 'x'), bad).toThrow();
    for (const bad of ['../x.json', 'x.txt', 'a/b.json']) expect(() => f.writeCopy(bad, 'x'), bad).toThrow();
  });

  it('as cópias nunca passam por cima umas das outras', () => {
    const f = createSaveFiles(dir);
    expect(f.writeCopy('biscuit-paws-slot1-dia9.json', 'um')).toBe('biscuit-paws-slot1-dia9.json');
    expect(f.writeCopy('biscuit-paws-slot1-dia9.json', 'dois')).toBe('biscuit-paws-slot1-dia9-2.json');
    expect(f.readCopy('biscuit-paws-slot1-dia9.json')).toBe('um');
    expect(f.listCopies()).toHaveLength(2);
    // As cópias não aparecem como saves.
    expect(f.list()).toEqual([]);
  });

  it('o save antigo de exemplo passa pelo arquivo e continua abrindo', () => {
    const f = createSaveFiles(dir);
    const name = readdirSync('tests/fixtures').filter((n) => n.endsWith('.json')).sort()[0]!;
    const json = readFileSync(join('tests/fixtures', name), 'utf8');
    f.save('slot1', json);
    expect(inspectSave(f.load('slot1'), knownIds(buildContent(rawContent()))).kind).toBe('ok');
  });
});
