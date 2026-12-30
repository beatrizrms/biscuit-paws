// Água do chafariz em movimento, feita do próprio desenho dele (sem arte nova): os fios caem, o jato sobe e se abre em
// gotas, e onde a água bate nascem ondas que se alargam. Devolve só os pixels de água de cada quadro, para desenhar por
// cima da peça. Posições em data/scenery.json (fountains), em px da arte. Puro: sem Phaser, DOM ou window.
import { createRng } from './rng';

export interface FountainConfig {
  frames: number;
  fps: number;
  /** Fios de água: retângulo de cada um [x0, y0, x1, y1]. */
  streams: [number, number, number, number][];
  /** Onde a água bate: centro e raio (na largura) das ondas. */
  splashes: { at: [number, number]; radius: number; foam: number }[];
  /** O jato de cima: retângulo dele, o topo de onde saem as gotas, e onde elas caem (altura e meia largura). */
  jet: { box: [number, number, number, number]; from: [number, number]; to: number; spread: number; rise: number };
}

const WHITE = [240, 250, 250] as const;
const PALE = [176, 220, 228] as const;
/** Vermelho mínimo da água que corre (a da bacia é mais azul e escura). */
const RUNNING = 112;
/** As ondas são vistas de cima e de lado: achatadas. */
const FLAT = 2.1;

/** Pixel de água: azul, ou claro sem o amarelado da pedra. */
export function isWater(r: number, g: number, b: number, a: number): boolean {
  return a > 200 && b > r + 6 && g > r - 4 && r + g + b > 170;
}

export function fountainFrames(src: ArrayLike<number>, w: number, h: number, cfg: FountainConfig): Uint8ClampedArray[] {
  const water = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) water[i] = isWater(src[i * 4]!, src[i * 4 + 1]!, src[i * 4 + 2]!, src[i * 4 + 3]!) ? 1 : 0;
  const inside = (box: readonly number[], x: number, y: number) => x >= box[0]! && x <= box[2]! && y >= box[1]! && y <= box[3]!;
  const falling = (x: number, y: number) => cfg.streams.find((s) => inside(s, x, y));
  const waveAt = (x: number, y: number) => cfg.splashes.find((s) => Math.hypot(x - s.at[0], (y - s.at[1]) * FLAT) <= s.radius);

  // Embaixo das ondas, a água lisa: a média da água em volta, sem os anéis parados do desenho.
  const calm = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!water[y * w + x] || !waveAt(x, y)) continue;
      const s = [0, 0, 0, 0];
      for (let v = Math.max(0, y - 5); v <= Math.min(h - 1, y + 5); v++) {
        for (let u = Math.max(0, x - 9); u <= Math.min(w - 1, x + 9); u++) {
          const p = (v * w + u) * 4;
          // A espuma branca e os fios ficam de fora da média.
          if (!water[v * w + u] || src[p]! > 125 || falling(u, v)) continue;
          for (let c = 0; c < 3; c++) s[c]! += src[p + c]!;
          s[3]!++;
        }
      }
      for (let c = 0; c < 3; c++) calm[(y * w + x) * 3 + c] = s[3] ? s[c]! / s[3] : src[(y * w + x) * 4 + c]!;
    }
  }

  const rng = createRng(3);
  // As falhas de cada coluna dos fios: a mesma lista em todos os quadros, só que mais abaixo.
  const LOOP = 40;
  const dash = Array.from({ length: w }, () => Array.from({ length: LOOP / 4 }, () => rng.next()));
  const drops = Array.from({ length: 10 }, (_, i) => ({ side: i % 2 ? 1 : -1, reach: 0.45 + rng.next() * 0.55, phase: i / 10, high: 0.6 + rng.next() * 0.4 }));

  return Array.from({ length: cfg.frames }, (_, f) => {
    const t = f / cfg.frames;
    const out = new Uint8ClampedArray(w * h * 4);
    const plot = (x: number, y: number, c: ArrayLike<number>, k = 1) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = (y * w + x) * 4;
      out[p] = c[0]! * k;
      out[p + 1] = c[1]! * k;
      out[p + 2] = c[2]! * k;
      out[p + 3] = 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!water[i]) continue;
        const own = [src[i * 4]!, src[i * 4 + 1]!, src[i * 4 + 2]!];
        // Só o que o desenho já tem de água clara cai: a água da bacia atrás do fio continua parada.
        if (own[0]! > RUNNING && (falling(x, y) || inside(cfg.jet.box, x, y))) {
          // No jato, a água sobe; nos fios, desce.
          const dir = inside(cfg.jet.box, x, y) ? 1 : -1;
          const v = dash[x]![Math.floor((((y + dir * Math.round(t * LOOP)) % LOOP) + LOOP) % LOOP / 4)]!;
          if (v > 0.72) plot(x, y, WHITE);
          else plot(x, y, own, v < 0.3 ? 0.8 : v < 0.5 ? 0.92 : 1);
          continue;
        }
        const s = waveAt(x, y);
        if (s) {
          const d = Math.hypot(x - s.at[0], (y - s.at[1]) * FLAT) / s.radius;
          const base = [calm[i * 3]!, calm[i * 3 + 1]!, calm[i * 3 + 2]!];
          // Duas ondas por volta, que clareiam no caminho e somem na ponta.
          const wave = (((d * 2 - t) % 1) + 1) % 1;
          const strength = 1 - d;
          if (wave < 0.24 && strength > 0.1) plot(x, y, base.map((c, k) => c + (PALE[k]! - c) * Math.min(0.85, 0.25 + strength * 0.8)));
          else plot(x, y, base, wave < 0.5 ? 0.93 : 1);
          continue;
        }
        // Água parada: reflexos curtos que andam devagar.
        const glint = Math.sin(x * 0.42 + Math.sin(y * 0.9) * 2 + t * Math.PI * 2) * Math.sin(y * 1.3 - t * Math.PI * 2);
        plot(x, y, own, glint > 0.72 ? 1.16 : glint < -0.8 ? 0.93 : 1);
      }
    }
    // Espuma onde a água bate: salta e cai, diferente em cada quadro.
    const foam = createRng(100 + f);
    for (const s of cfg.splashes) {
      for (let k = 0; k < s.foam; k++) {
        const a = foam.next() * Math.PI * 2;
        const r = foam.next() * s.foam * 0.28;
        const x = Math.round(s.at[0] + Math.cos(a) * r);
        const y = Math.round(s.at[1] + (Math.sin(a) * r) / FLAT - (foam.next() < 0.3 ? foam.next() * s.foam * 0.3 : 0));
        plot(x, y, k % 3 ? WHITE : PALE);
        if (k % 2) plot(x + 1, y, WHITE);
      }
    }
    // Gotas do jato: sobem um pouco do topo e caem dos dois lados, na taça de cima.
    const { from, to, spread, rise } = cfg.jet;
    for (const d of drops) {
      const u = (t + d.phase) % 1;
      const x = Math.round(from[0] + d.side * d.reach * spread * u);
      const y = Math.round(from[1] - 4 * rise * d.high * u * (1 - u) * 1.2 + (to - from[1]) * u * u);
      plot(x, y, u < 0.7 ? WHITE : PALE);
      plot(x, y + 1, PALE);
    }
    return out;
  });
}
