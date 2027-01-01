// Carros da rua (npm run carros): cada modelo é uma arte só, com a lataria em verde vivo, e daqui saem as cores e o lado
// espelhado. O furgão é ampliado em 4/3 (o PixelLab desenhou menor que o pedido) e leva o letreiro depois do espelho.
// Fontes (fora do Git): assets/_pixellab/carros_pintaveis. As cores de cada modelo: data/world.json (traffic.vehicles.colors).
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { signCells, signSize } from '../src/core/signs';
import { cleanCar, flatPanel, paintCar, trimTailPanel } from './art/car-paint';
import { growFourThirds } from './art/grow';

type Rgb = [number, number, number];
const SRC = 'assets/_pixellab/carros_pintaveis';
const OUT = 'public/assets/objects/vehicles';
const PAINT: Record<string, Rgb> = { red: [214, 62, 50], blue: [74, 112, 178], cream: [240, 220, 180], yellow: [236, 178, 66], mint: [142, 190, 150] };
const VAN: Rgb = [240, 226, 196];

const read = (name: string) => PNG.sync.read(fs.readFileSync(path.join(SRC, `${name}_verde.png`)));
const write = (name: string, png: PNG) => fs.writeFileSync(path.join(OUT, `${name}.png`), PNG.sync.write(png));

/** Só o desenho, com as rodas na base; largura par (ele é desenhado em meia escala, pelo meio). */
function crop(png: PNG): PNG {
  let [x0, y0, x1, y1] = [png.width, png.height, -1, -1];
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) if (png.data[(y * png.width + x) * 4 + 3]! > 127) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
  const out = new PNG({ width: w + (w % 2), height: h });
  PNG.bitblt(png, out, x0, y0, w, h, 0, 0);
  return out;
}

function mirror(png: PNG): PNG {
  const out = new PNG({ width: png.width, height: png.height });
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) png.data.copy(out.data, (y * png.width + png.width - 1 - x) * 4, (y * png.width + x) * 4, (y * png.width + x + 1) * 4);
  return out;
}

/** O letreiro do furgão, centrado em (cx, cy). */
function lettered(png: PNG, text: string, cx: number, cy: number): PNG {
  const k = 3;
  const { w, h } = signSize(text, k);
  const [x0, y0] = [Math.round(cx - w / 2), Math.round(cy - h / 2)];
  for (const c of signCells(text, k)) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
    const i = ((y0 + c.y + y) * png.width + x0 + c.x + x) * 4;
    (c.shadow ? [214, 204, 186] : [44, 84, 168]).forEach((v, j) => (png.data[i + j] = v));
  }
  return png;
}

fs.mkdirSync(OUT, { recursive: true });
const models: Record<string, PNG> = {
  // No compacto, a faixa vermelha em volta da lanterna vira lataria (a luz fica na área guardada).
  compact: trimTailPanel(cleanCar(read('compacto')), { x0: 228, y0: 57, x1: 241, y1: 77 }),
  sedan: cleanCar(read('seda')),
  beetle: cleanCar(read('fusca')),
};
for (const [model, car] of Object.entries(models)) for (const [color, rgb] of Object.entries(PAINT)) {
  const left = crop(paintCar(car, rgb));
  write(`obj_car_${model}_${color}_left`, left);
  write(`obj_car_${model}_${color}_right`, mirror(left));
}
const van = paintCar(flatPanel(cleanCar(growFourThirds(crop(read('furgao')))), 136, 24, 308, 134), VAN);
write('obj_van_delivery_left', lettered(crop(van), 'DELIVERY', 222, 72));
write('obj_van_delivery_right', lettered(mirror(crop(van)), 'DELIVERY', crop(van).width - 222, 72));
console.log(`${OUT}: ${Object.keys(models).length} carros em ${Object.keys(PAINT).length} cores e o furgão, para os dois lados`);
