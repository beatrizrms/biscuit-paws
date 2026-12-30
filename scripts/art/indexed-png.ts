// PNG com paleta (tipo 3): a arte tem poucas cores, e trocar a cor é trocar a paleta. Sem perda; uns 4x menor que RGBA.
import { crc32, deflateSync } from 'node:zlib';
import type { PNG } from 'pngjs';

export interface Indexed {
  width: number;
  height: number;
  /** RGBA de cada cor; a primeira é a transparente. */
  palette: Uint8ClampedArray;
  /** Bits por pixel. */
  depth: 1 | 2 | 4 | 8;
  /** Pixels já comprimidos (iguais em todas as cores). */
  idat: Buffer;
}

export function indexPixels(p: PNG): Indexed {
  const { width, height, data } = p;
  const index = new Map<number, number>();
  const colors: number[] = [0, 0, 0, 0];
  const at = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] === 0) continue;
    const key = data.readUInt32BE(i * 4);
    let n = index.get(key);
    if (n === undefined) {
      n = colors.length / 4;
      if (n > 255) throw new Error('mais de 255 cores: não cabe numa paleta');
      index.set(key, n);
      colors.push(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!, data[i * 4 + 3]!);
    }
    at[i] = n;
  }
  const count = colors.length / 4;
  const depth = count <= 2 ? 1 : count <= 4 ? 2 : count <= 16 ? 4 : 8;
  const stride = Math.ceil((width * depth) / 8) + 1; // o primeiro byte de cada linha é o filtro (0)
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const bit = x * depth;
      raw[y * stride + 1 + (bit >> 3)]! |= at[y * width + x]! << (8 - depth - (bit & 7));
    }
  return { width, height, palette: new Uint8ClampedArray(colors), depth, idat: deflateSync(raw, { level: 9 }) };
}

const chunk = (type: string, body: Buffer): Buffer => {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
  return out;
};

/** O arquivo PNG com a paleta dada (a de `ix` ou uma recolorida, no mesmo tamanho). */
export function writeIndexed(ix: Indexed, palette: Uint8ClampedArray = ix.palette): Buffer {
  const n = palette.length / 4;
  const head = Buffer.alloc(13);
  head.writeUInt32BE(ix.width, 0);
  head.writeUInt32BE(ix.height, 4);
  head.set([ix.depth, 3, 0, 0, 0], 8);
  const rgb = Buffer.alloc(n * 3), alpha = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    rgb.set(palette.subarray(i * 4, i * 4 + 3), i * 3);
    alpha[i] = palette[i * 4 + 3]!;
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('PLTE', rgb), chunk('tRNS', alpha), chunk('IDAT', ix.idat), chunk('IEND', Buffer.alloc(0))]);
}
