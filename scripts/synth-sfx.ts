// npx tsx scripts/synth-sfx.ts [pasta] (npm run synth-sfx): efeito feito por código, em public/assets/audio/sfx (fora do Git).
// - sino de porta de loja (door_bell): um sininho de latão que balança, com batidas irregulares e sem melodia.
// - lavar louça na pia, com áudio do PixelLab: a água abrindo (dish_water_on), as batidas de louça em repetição, com a
//   mesma água baixa por baixo (dish_washing), e o prato no escorredor (dishes_clink).
// Sempre igual (sorteio com semente). Mudou aqui: rode de novo.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRng } from '../src/core/rng';

const OUT = process.argv[2] ?? 'public/assets/audio/sfx';
/** Originais do PixelLab (fora do Git). */
const SRC = process.argv[3] ?? 'assets/_pixellab/10_audio';
const SR = 44100;
const rng = createRng(20270101);
const rand = (a: number, b: number) => a + rng.next() * (b - a);
const buf = (s: number) => new Float64Array(Math.round(s * SR));

/** Um som que vibra e some: parciais [razão, força, tempo de queda em s]. */
function strike(out: Float64Array, at: number, freq: number, gain: number, partials: [number, number, number][]): void {
  const start = Math.round(at * SR);
  for (const [ratio, amp, decay] of partials) {
    const f = freq * ratio;
    if (f > SR * 0.45) continue;
    const phase = rand(0, Math.PI * 2);
    const n = Math.round(decay * 6 * SR);
    for (let i = 0; i < n; i++) {
      const k = start + i;
      if (k >= out.length) break;
      const t = i / SR;
      out[k]! += Math.sin(2 * Math.PI * f * t + phase) * amp * gain * Math.exp(-t / decay) * Math.min(1, t / 0.0006);
    }
  }
}

/** O estalo do contato: um tico de ruído. */
function tick(out: Float64Array, at: number, gain: number, ms: number): void {
  const start = Math.round(at * SR);
  const n = Math.round((ms / 1000) * SR);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const k = start + i;
    if (k >= out.length) break;
    const w = rand(-1, 1);
    out[k]! += (w - last) * 0.5 * gain * Math.exp((-5 * i) / n);
    last = w;
  }
}

function save(name: string, data: Float64Array, peak: number, fadeOut = 0): void {
  const max = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const fade = fadeOut * SR;
  const wav = Buffer.alloc(44 + data.length * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + data.length * 2, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24);
  wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(data.length * 2, 40);
  data.forEach((v, i) => wav.writeInt16LE(Math.round((v / max) * peak * (fade ? Math.min(1, (data.length - i) / fade) : 1) * 32767), 44 + i * 2));
  writeFileSync(`${OUT}/${name}.wav`, wav);
  console.log(`✓ ${name}.wav (${(data.length / SR).toFixed(1)} s)`);
}

mkdirSync(OUT, { recursive: true });

// Sino de porta: a porta empurra a mola, o badalo bate forte e vai perdendo força, cada vez mais espaçado.
{
  const out = buf(1.9);
  // Pares quase iguais: o tremido do latão de verdade.
  const BELL: [number, number, number][] = [[1, 0.5, 0.42], [1.004, 0.4, 0.38], [1.52, 0.16, 0.2], [2.41, 0.5, 0.26], [2.418, 0.3, 0.22], [3.86, 0.28, 0.12], [5.2, 0.16, 0.06]];
  const hits: [number, number][] = [[0.02, 1], [0.095, 0.55], [0.185, 0.85], [0.265, 0.4], [0.375, 0.6], [0.475, 0.26], [0.61, 0.36], [0.8, 0.18], [1.02, 0.09]];
  for (const [t, g] of hits) {
    strike(out, t, 2150 * rand(0.997, 1.003), g, BELL);
    tick(out, t, g * 0.35, 4);
  }
  save('sfx_shop_bell', out, 0.8, 0.3);
}

/** WAV de 16 bits em mono, de `from` a `to` (s). */
function load(name: string, from = 0, to = Infinity): Float64Array {
  const b = readFileSync(`${SRC}/${name}.wav`);
  const [ch, rate] = [b.readUInt16LE(22), b.readUInt32LE(24)];
  if (rate !== SR || b.readUInt16LE(34) !== 16) throw new Error(`${name}: precisa ser 44,1 kHz e 16 bits`);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  const frames = Math.floor(Math.min(b.readUInt32LE(o + 4), b.length - o - 8) / 2 / ch);
  const start = Math.round(from * SR);
  const n = Math.min(frames, Math.round(to * SR)) - start;
  return Float64Array.from({ length: n }, (_, i) => {
    let v = 0;
    for (let c = 0; c < ch; c++) v += b.readInt16LE(o + 8 + ((start + i) * ch + c) * 2) / 32768;
    return v / ch;
  });
}

/** Põe um trecho por cima, com as pontas suaves; o que passa do fim volta ao começo (repetição). */
function lay(out: Float64Array, clip: Float64Array, at: number, gain: number, edge = 0.02): void {
  const e = edge * SR;
  const start = Math.round(at * SR);
  clip.forEach((v, i) => (out[(start + i) % out.length]! += v * gain * Math.min(1, i / e, (clip.length - i) / e)));
}

if (existsSync(`${SRC}/sfx_dish_washing.wav`)) {
  /** Quanto a água baixa quando a louça começa. */
  const BED = 0.3;
  const on = load('sfx_dish_water_on', 0.08, 1.38);
  on.forEach((v, i) => (on[i] = v * (1 - (1 - BED) * Math.min(1, Math.max(0, (i / SR - 0.8) / 0.5)))));

  const loop = buf(5.6);
  // A água corrida, em pedaços que se cruzam (a força total não muda na emenda).
  const run = load('sfx_dish_water_on', 0.3, 1.7);
  const cross = 0.28;
  for (let k = 0; k < 5; k++) lay(loop, run, k * (run.length / SR - cross), BED, cross);
  // As batidas: o trecho forte primeiro; no trecho calmo, mais algumas peças por cima.
  lay(loop, load('sfx_dish_washing', 3.45, 5.65), 0, 1);
  lay(loop, load('sfx_dish_washing', 0.58, 3.45), 2.2, 1);
  lay(loop, load('sfx_dish_washing', 4.68, 5.5), 2.75, 0.7);
  lay(loop, load('sfx_dish_washing', 3.5, 3.95), 3.75, 0.6);
  lay(loop, load('sfx_dish_washing', 5.05, 5.5), 4.45, 0.75);
  lay(loop, load('sfx_dish_done', 0.05, 0.5), 5.05, 1.2);
  // Os dois na mesma escala: a água não muda de volume na passagem.
  const top = (d: Float64Array) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const most = Math.max(top(on), top(loop));
  save('sfx_dish_water_on', on, (0.9 * top(on)) / most);
  save('sfx_dish_washing_loop', loop, (0.9 * top(loop)) / most);
  save('sfx_dish_done', load('sfx_dish_done', 0.05, 0.7), 0.7, 0.1);
} else console.warn(`faltam os originais da louça em ${SRC}`);
