// npm run outline: contorno da cor da peça nos ícones do celular e nos do menu de atalhos (decisões 325 e 368). Parte sempre
// da arte original em assets/. A moldura fica como está: ela já é escura, e a regra quase não muda nada nela.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { BUBBLE_BROWN, BUBBLE_ROSE, selfOutline } from './self-outline';

const APPS = 'assets/_pixellab/icones_celular';
const UI = 'public/assets/ui';
/** O tecido verde da mochila, no escuro. */
const CLOTH_GREEN: [number, number, number] = [70, 94, 80];
/** Original, destino e a cor que entra onde a regra daria cinza (papel creme e brilho). */
const ICONS: [string, string, [number, number, number]][] = [
  ...['calendar', 'catpay', 'clock', 'notes', 'stats'].map((n): [string, string, [number, number, number]] => [`${APPS}/app_${n}.png`, `${UI}/phone/ui_phone_app_${n}.png`, BUBBLE_BROWN]),
  [`${APPS}/app_social.png`, `${UI}/phone/ui_phone_app_social.png`, BUBBLE_ROSE],
  ['assets/_originais_pacotes/celular/pack/celular/icones/app_classificados.png', `${UI}/phone/ui_phone_app_classifieds.png`, BUBBLE_BROWN],
  ['assets/_pixellab/atalhos/phone.png', `${UI}/quick/phone.png`, BUBBLE_ROSE],
  ...['goals', 'menuBoard'].map((n): [string, string, [number, number, number]] => [`assets/_pixellab/atalhos/${n}.png`, `${UI}/quick/${n}.png`, BUBBLE_BROWN]),
  ['assets/_pixellab/atalhos/backpack.png', `${UI}/quick/backpack.png`, CLOTH_GREEN],
];
/** Abaixo desta saturação, o contorno novo conta como cinza. */
const GREY_SAT = 0.2;

for (const [from, to, tone] of ICONS) {
  const png = PNG.sync.read(readFileSync(from));
  const src = Buffer.from(png.data);
  const n = selfOutline(png, 0, 0, png.width, png.height, { allLines: true });
  for (let i = 0; i < src.length; i += 4) {
    const r = png.data[i]!, g = png.data[i + 1]!, b = png.data[i + 2]!, max = Math.max(r, g, b);
    if ((r !== src[i] || g !== src[i + 1]) && (max - Math.min(r, g, b)) / max < GREY_SAT) png.data.set(tone, i);
  }
  writeFileSync(to, PNG.sync.write(png));
  console.log(`${to}: ${n} px de contorno`);
}
