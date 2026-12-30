// Redução de pixel art pela metade sem quebrar o contorno. Puro: recebe e devolve RGBA.

/** No bloco, o pixel conta como contorno quando a luz dele é menor que isto vezes a do mais claro (decisão 325: o contorno é a cor da peça a 42-50%). */
const OUTLINE_RATIO = 0.6;

/**
 * Metade de uma imagem de pixel art (RGBA), bloco 2x2 por pixel. Pular um pixel sim, um não (o que a placa faz ao
 * desenhar em meia escala) quebra o contorno e some com detalhes; a média pura deixa a borda mole. Aqui: o bloco vira a
 * média dos pixels opacos, o contorno ganha quando está na borda do desenho ou ocupa meio bloco, e a transparência é
 * sim ou não.
 */
export function halvePixelArt(src: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
  const ow = w >> 1;
  const oh = h >> 1;
  const out = new Uint8ClampedArray(ow * oh * 4);
  const at = (i: number) => src[i] ?? 0;
  const luma = (i: number) => 0.3 * at(i) + 0.59 * at(i + 1) + 0.11 * at(i + 2);
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const opaque: number[] = [];
      for (let k = 0; k < 4; k++) {
        const i = ((y * 2 + (k >> 1)) * w + x * 2 + (k & 1)) * 4;
        if (at(i + 3) > 127) opaque.push(i);
      }
      if (opaque.length < 2) continue;
      const line = OUTLINE_RATIO * Math.max(...opaque.map(luma));
      const dark = opaque.filter((i) => luma(i) < line);
      const use = (opaque.length < 4 && dark.length >= 1) || dark.length >= 2 ? dark : opaque;
      const o = (y * ow + x) * 4;
      for (let c = 0; c < 3; c++) out[o + c] = Math.round(use.reduce((sum, i) => sum + at(i + c), 0) / use.length);
      out[o + 3] = 255;
    }
  }
  return out;
}
