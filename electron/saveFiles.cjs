// Os saves em arquivo do jogo no computador: um arquivo por chave (slot1.json, slot1.bak.json, auto.json...) e as
// cópias que a pessoa exporta, na subpasta "copias". Só Node, sem Electron: é testado em tests/core/saveFiles.test.ts.
// Tudo síncrono, de propósito: as gravações nunca se cruzam (os arquivos são pequenos).
const fs = require('node:fs');
const path = require('node:path');

/** Letras, números, ponto, hífen e sublinhado: a chave nunca sai da pasta. */
const KEY = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;
const EXT = '.json';
/** O maior arquivo aceito numa importação (um save tem bem menos de 1 MB). */
const MAX_BYTES = 20 * 1024 * 1024;

/** O antivírus ou a nuvem podem segurar o arquivo por um instante no Windows: tenta de novo algumas vezes. */
function retry(fn) {
  for (let i = 0; ; i++) {
    try {
      return fn();
    } catch (e) {
      if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * (i + 1));
    }
  }
}

/**
 * Grava por inteiro ou não grava: escreve num arquivo provisório e só então troca pelo de verdade. Faltar luz no meio
 * deixa o save anterior intacto.
 */
function writeWhole(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, text, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  retry(() => fs.renameSync(tmp, file));
}

function readOrNull(file) {
  try {
    return retry(() => fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

function createSaveFiles(dir) {
  const copies = path.join(dir, 'copias');
  const fileOf = (key) => {
    if (typeof key !== 'string' || !KEY.test(key)) throw new Error(`chave de save inválida: ${key}`);
    return path.join(dir, key + EXT);
  };
  const copyFile = (name) => {
    if (typeof name !== 'string' || !name.endsWith(EXT) || !KEY.test(name)) throw new Error(`nome de cópia inválido: ${name}`);
    return path.join(copies, name);
  };
  return {
    dir,
    copies,
    load: (key) => readOrNull(fileOf(key)),
    save: (key, text) => writeWhole(fileOf(key), String(text)),
    remove: (key) => retry(() => fs.rmSync(fileOf(key), { force: true })),
    list: () => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(EXT)).map((f) => f.slice(0, -EXT.length)) : []),
    /** Guarda uma cópia sem passar por cima de outra: com o nome repetido, ganha um número. Devolve o nome usado. */
    writeCopy(name, text) {
      copyFile(name);
      const base = name.slice(0, -EXT.length);
      let used = name;
      for (let n = 2; fs.existsSync(copyFile(used)); n++) used = `${base}-${n}${EXT}`;
      writeWhole(copyFile(used), String(text));
      return used;
    },
    readCopy: (name) => readOrNull(copyFile(name)),
    /** As cópias, da mais nova para a mais velha. */
    listCopies: () =>
      fs.existsSync(copies)
        ? fs
            .readdirSync(copies)
            .filter((f) => f.endsWith(EXT) && KEY.test(f))
            .map((name) => ({ name, at: fs.statSync(path.join(copies, name)).mtimeMs }))
            .sort((a, b) => b.at - a.at)
        : [],
    /** Um arquivo de qualquer pasta, escolhido na janela do sistema. */
    readOutside(file) {
      if (fs.statSync(file).size > MAX_BYTES) throw new Error('arquivo grande demais');
      return fs.readFileSync(file, 'utf8');
    },
  };
}

module.exports = { createSaveFiles };
