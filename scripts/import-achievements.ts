// Conquistas e livro de receitas (npm run conquistas): as molduras (a dourada é do PixelLab; prata e bronze são a mesma,
// com as cores trocadas), os desenhos 32 x 32 do meio, o ícone do app, o do livro, o carimbo e as duas páginas (a esquerda
// é a direita espelhada). Fontes (fora do Git): assets/_pixellab/conquistas_livro.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { selfOutline } from './art/self-outline';

const SRC = 'assets/_pixellab/conquistas_livro';
const MEDALS = 'public/assets/ui/achievements';
const BOOK = 'public/assets/ui/book';
type Rgb = [number, number, number];
const read = (f: string) => PNG.sync.read(fs.readFileSync(path.join(SRC, f)));
const write = (f: string, p: PNG) => fs.writeFileSync(f, PNG.sync.write(p));
for (const d of [MEDALS, BOOK]) fs.mkdirSync(d, { recursive: true });

/** Do escuro ao claro: o metal de cada moldura. */
const METALS: Record<string, Rgb[]> = {
  silver: [[74, 72, 92], [122, 124, 146], [164, 170, 190], [204, 210, 224], [244, 247, 252]],
  bronze: [[92, 44, 34], [134, 70, 44], [176, 102, 62], [212, 146, 98], [246, 210, 172]],
};
const lum = (c: Rgb) => (3 * c[0] + 6 * c[1] + c[2]) / 10;

/** Fica como está: o contorno escuro e o miolo creme. */
const keep = (c: Rgb, x: number, y: number) => lum(c) < 30 || Math.hypot(x - 31.5, y - 33) < 18.5;
function recolor(gold: PNG, tones: Rgb[]): PNG {
  const out = new PNG({ width: gold.width, height: gold.height });
  gold.data.copy(out.data);
  for (let i = 0; i < gold.data.length; i += 4) {
    if (!gold.data[i + 3]) continue;
    const c: Rgb = [gold.data[i]!, gold.data[i + 1]!, gold.data[i + 2]!];
    const p = i / 4;
    if (keep(c, p % gold.width, Math.floor(p / gold.width))) continue;
    const t = Math.min(0.999, Math.max(0, (lum(c) - 60) / 170));
    out.data.set(tones[Math.floor(t * tones.length)]!, i);
  }
  return out;
}

/** O contorno quase preto do gerador vira o da cor da peça (decisão 325). */
function soft(p: PNG): PNG {
  selfOutline(p, 0, 0, p.width, p.height);
  return p;
}
/** O da moldura: as linhas de dentro também, num tom escuro do metal. */
const EDGE: Record<string, Rgb> = { gold: [140, 84, 38], silver: [106, 108, 130], bronze: [124, 66, 42] };
function softFrame(p: PNG, edge: Rgb): PNG {
  for (let i = 0; i < p.data.length; i += 4) if (p.data[i + 3] && lum([p.data[i]!, p.data[i + 1]!, p.data[i + 2]!]) < 30) p.data.set(edge, i);
  return p;
}

const gold = read('moldura_ouro_limpa.png');
for (const [name, tones] of Object.entries(METALS)) write(`${MEDALS}/frame_${name}.png`, softFrame(recolor(gold, tones), EDGE[name]!));
write(`${MEDALS}/frame_gold.png`, softFrame(gold, EDGE.gold!));

for (const f of fs.readdirSync(path.join(SRC, 'desenhos'))) if (f.endsWith('.png') && !f.startsWith('ui_')) write(`${MEDALS}/${f}`, soft(read(`desenhos/${f}`)));
write(`${MEDALS}/first_friend.png`, soft(read('gato_laranja.png')));
write('public/assets/ui/phone/ui_phone_app_achievements.png', soft(read('desenhos/ui_conquistas.png')));
write(`${BOOK}/icon.png`, soft(read('desenhos/ui_livro.png')));
fs.copyFileSync(path.join(SRC, 'desenhos/ui_carimbo.png'), `${BOOK}/stamp.png`);

// A página: só o papel (sem a mesa e sem a beirada da página do outro lado).
const CUT = { x: 74, y: 18, w: 384, h: 488 };
const page = read('pagina_direita.png');
for (const side of ['right', 'left'] as const) {
  const out = new PNG({ width: CUT.w, height: CUT.h });
  for (let y = 0; y < CUT.h; y++) {
    for (let x = 0; x < CUT.w; x++) {
      const from = ((y + CUT.y) * page.width + CUT.x + (side === 'right' ? x : CUT.w - 1 - x)) * 4;
      page.data.copy(out.data, (y * CUT.w + x) * 4, from, from + 4);
    }
  }
  write(`${BOOK}/page_${side}.png`, out);
}
console.log('conquistas e livro: pronto');
