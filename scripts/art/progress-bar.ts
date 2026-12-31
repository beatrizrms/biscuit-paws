// Barra de progresso do mundo (preparo, consertos, louça): o pacote veio rosa; aqui vai para a paleta do jogo
// (src/game/ui/theme.css): verde-oliva no preenchimento, papel no fundo e tinta marrom no contorno (decisão 369).
import type { PNG } from 'pngjs';

const TO: Record<string, string> = {
  ffd3d8: 'c9cf9e',
  f6a5b4: '9dab6a',
  d97890: '7c8a4e',
  d9d4d6: 'f1e7d3',
  a99fa6: 'ddcbaa',
  '3b2a32': '3a3127',
};

/** Troca as cores da barra (muda o próprio PNG e o devolve). */
export function paletteBar(png: PNG): PNG {
  for (let i = 0; i < png.data.length; i += 4) {
    if (!png.data[i + 3]) continue;
    const to = TO[png.data.subarray(i, i + 3).toString('hex')];
    if (to) Buffer.from(to, 'hex').copy(png.data, i);
  }
  return png;
}
