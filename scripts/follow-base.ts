// npm run follow-base -- [animação] [conjunto] [--gravar] [--item=<início do nome>] [--dir=<direção>] [--ref=<quadro>]
// Faz as roupas acompanharem o corpo (bare) quadro a quadro numa animação (decisão 324).
// Nos looks novos da protagonista, a parada (idle) veio com um único quadro repetido nos 9, enquanto o corpo
// balança e inclina (o tronco vai até 3 px para o lado e os pés ficam). Para cada roupa e direção:
// 1. o quadro de referência é aquele em que a roupa menos deixa o contorno do corpo vazando pela borda;
// 2. em cada outro quadro, mede quanto o corpo andou em relação à referência em cada altura (faixa de 9 linhas;
//    para cima/baixo vale o do corpo inteiro) e move a roupa o mesmo tanto, descontando o que ela já anda sozinha.
// É o mesmo cálculo do botão "acompanhar a base" do editor de pixels. Sem --gravar só mostra o que faria.
// Com --gravar, a versão anterior de cada quadro vai para assets/_pixellab/_historico/<data>/ (como o editor faz).
// Só mexe em roupas (top, bottoms, shoes); cabelo tem o próprio script (replicate-hair).
// Roupa que muda de quadro a quadro (já anima, ou foi retocada no editor) fica de fora. Para refazer uma direção
// assim a partir de um quadro bom, diga qual com --ref (número do quadro como no editor, de 1 a 9): os outros quadros
// passam a ser esse, movido junto com o corpo (os retoques deles se perdem; ficam no _historico).
// Exemplo: npm run follow-base -- idle assets/_pixellab/personagens/protagonista_v2/feminina --gravar
// Exemplo: npm run follow-base -- idle --item=top-look-blazer --dir=north-east --ref=1 --gravar
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
const gravar = args.includes('--gravar');
const [animName = 'idle', set = 'assets/_pixellab/personagens/protagonista_v2/feminina'] = args.filter((a) => !a.startsWith('--'));
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const soItem = opt('item'), soDir = opt('dir'), refForcado = opt('ref') ? +opt('ref')! - 1 : null;
if (refForcado !== null && (!soItem || !soDir)) throw new Error('--ref precisa de --item e --dir');
const ROOT = 'assets/_pixellab';
/** Maior deslocamento procurado, em pixels da arte. */
const R = 6;
/** Meia altura da faixa de linhas usada para medir o deslocamento para o lado. */
const BAND = 4;

const read = (file: string) => PNG.sync.read(readFileSync(file));
const animDir = (root: string) => (existsSync(root) ? readdirSync(root).find((d) => d.split('-')[0] === animName) : undefined);
const op = (p: PNG, x: number, y: number) => x >= 0 && y >= 0 && x < p.width && y < p.height && p.data[(y * p.width + x) * 4 + 3]! >= 128;

/** (dx, dy) que, aplicado em img, mais encaixa em ref (pela opacidade). */
function bestShift(ref: PNG, img: PNG): [number, number] {
  let best: [number, number] = [0, 0], bm = Infinity;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      let m = 0;
      for (let y = 0; y < ref.height && m <= bm; y++) for (let x = 0; x < ref.width; x++) if (op(ref, x, y) !== op(img, x - dx, y - dy)) m++;
      if (m < bm || (m === bm && Math.abs(dx) + Math.abs(dy) < Math.abs(best[0]) + Math.abs(best[1]))) { bm = m; best = [dx, dy]; }
    }
  return best;
}

/** Linhas com corpo: [primeira, última]. */
function rowsOf(p: PNG): [number, number] {
  let t = -1, b = -1;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (op(p, x, y)) { if (t < 0) t = y; b = y; break; }
  return [t, b];
}
/** (dx, dy) que encaixa as linhas y0..y1 de img nas de ref. */
function regionShift(ref: PNG, img: PNG, y0: number, y1: number): [number, number] {
  let best: [number, number] = [0, 0], bm = Infinity;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -R; dx <= R; dx++) {
    let m = 0;
    for (let y = y0; y <= y1 && m <= bm; y++) for (let x = 0; x < ref.width; x++) if (op(ref, x, y) !== op(img, x - dx, y - dy)) m++;
    if (m < bm || (m === bm && Math.abs(dx) + Math.abs(dy) < Math.abs(best[0]) + Math.abs(best[1]))) { bm = m; best = [dx, dy]; }
  }
  return best;
}
/** Para cada linha y de ref: o (dx, dy) que leva img até ref. Para o lado: medido em cada altura (faixa de
 *  2*BAND+1 linhas), então o tronco pode inclinar com os pés parados. Para cima/baixo: medido na cabeça (30 linhas
 *  de cima) e nos pés (12 de baixo) e variando em linha reta entre os dois (a respiração sobe o tronco, o pé fica). */
function rowShifts(ref: PNG, img: PNG): { dx: Int8Array; dy: Int8Array } {
  const H = ref.height, [top, bot] = rowsOf(ref);
  const yHead = regionShift(ref, img, top, Math.min(bot, top + 29))[1], yFeet = regionShift(ref, img, Math.max(top, bot - 11), bot)[1];
  const cHead = top + 15, cFeet = bot - 6;
  const dy = new Int8Array(H);
  for (let y = 0; y < H; y++) { const t = Math.min(1, Math.max(0, (y - cHead) / Math.max(1, cFeet - cHead))); dy[y] = Math.round(yHead + (yFeet - yHead) * t); }
  const mis: Int32Array[] = [];
  for (let dx = -R; dx <= R; dx++) {
    const m = new Int32Array(H);
    for (let y = 0; y < H; y++) { let c = 0; for (let x = 0; x < ref.width; x++) if (op(ref, x, y) !== op(img, x - dx, y - dy[y]!)) c++; m[y] = c; }
    mis.push(m);
  }
  const raw = new Int8Array(H);
  for (let y = 0; y < H; y++) {
    let best = 0, bm = Infinity;
    for (let k = 0; k < mis.length; k++) {
      let t = 0;
      for (let yy = Math.max(0, y - BAND); yy <= Math.min(H - 1, y + BAND); yy++) t += mis[k]![yy]!;
      const d = k - R;
      if (t < bm || (t === bm && Math.abs(d) < Math.abs(best))) { bm = t; best = d; }
    }
    raw[y] = best;
  }
  const dx = new Int8Array(H); // mediana de 5 linhas: tira saltos soltos
  for (let y = 0; y < H; y++) { const w = []; for (let yy = Math.max(0, y - 2); yy <= Math.min(H - 1, y + 2); yy++) w.push(raw[yy]!); w.sort((a, b) => a - b); dx[y] = w[w.length >> 1]!; }
  return { dx, dy };
}

/** Cópia de img movida: o pixel (x, y) vem de (x - dx[y] - ox, y - dy[y] - oy). */
function moveRows(img: PNG, dx: Int8Array, dy: Int8Array, ox: number, oy: number): PNG {
  const out = new PNG({ width: img.width, height: img.height });
  for (let y = 0; y < img.height; y++) {
    const Y = y - dy[y]! - oy; if (Y < 0 || Y >= img.height) continue;
    for (let x = 0; x < img.width; x++) {
      const X = x - dx[y]! - ox; if (X < 0 || X >= img.width) continue;
      const s = (Y * img.width + X) * 4; img.data.copy(out.data, (y * img.width + x) * 4, s, s + 4);
    }
  }
  return out;
}

/** A roupa é a mesma em todos os quadros, no máximo deslocada por inteiro? Devolve o deslocamento de cada quadro
 *  em relação ao primeiro, ou null se ela muda de forma (já anima sozinha: não mexer). */
function staticShifts(cloth: PNG[]): [number, number][] | null {
  const out: [number, number][] = [];
  for (const c of cloth) {
    const [sx, sy] = bestShift(c, cloth[0]!);
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const X = x - sx, Y = y - sy, a = (y * c.width + x) * 4;
      const inside = X >= 0 && Y >= 0 && X < c.width && Y < c.height, b = (Y * c.width + X) * 4;
      const ca = c.data[a + 3]! >= 128, cb = inside && cloth[0]!.data[b + 3]! >= 128;
      if (ca !== cb) return null;
      if (ca && (c.data[a] !== cloth[0]!.data[b] || c.data[a + 1] !== cloth[0]!.data[b + 1] || c.data[a + 2] !== cloth[0]!.data[b + 2])) return null;
    }
    out.push([sx, sy]);
  }
  return out;
}

/** Quanto do corpo vaza pela borda da roupa: pixels do corpo à mostra que ficam entre a roupa e o fundo
 *  (roupa de um lado, nada do outro), na horizontal ou na vertical. É a faixa que aparece quando a roupa desencaixa. */
function leak(body: PNG, cloth: PNG): number {
  let n = 0;
  const vis = (x: number, y: number) => op(body, x, y) && !op(cloth, x, y), bg = (x: number, y: number) => !op(body, x, y) && !op(cloth, x, y);
  for (let y = 0; y < body.height; y++)
    for (let x = 0; x < body.width; x++) {
      if (!vis(x, y)) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]] as const)
        for (let w = 1; w <= 2; w++) { // faixa de até 2 px
          const a = [x - dx, y - dy], b = [x + w * dx, y + w * dy];
          let mid = true; for (let k = 1; k < w; k++) if (!vis(x + k * dx, y + k * dy)) mid = false;
          if (mid && ((op(cloth, a[0]!, a[1]!) && bg(b[0]!, b[1]!)) || (bg(a[0]!, a[1]!) && op(cloth, b[0]!, b[1]!)))) { n++; w = 3; }
        }
    }
  return n;
}

const bodyAnim = animDir(`${set}/bare/animations`);
if (!bodyAnim) throw new Error(`o corpo não tem a animação ${animName}`);
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
let total = 0;
for (const item of readdirSync(`${set}/items`).filter((i) => /^(top|bottoms|shoes)/.test(i) && (!soItem || i.startsWith(soItem))).sort()) {
  const anim = animDir(`${set}/items/${item}/animations`);
  if (!anim) continue;
  const resumo: string[] = [];
  for (const dir of readdirSync(`${set}/items/${item}/animations/${anim}`).sort()) {
    const cdir = `${set}/items/${item}/animations/${anim}/${dir}`, bdir = `${set}/bare/animations/${bodyAnim}/${dir}`;
    if (!existsSync(bdir) || (soDir && dir !== soDir)) continue;
    const frames = readdirSync(cdir).filter((f) => f.endsWith('.png') && existsSync(`${bdir}/${f}`)).sort();
    if (frames.length < 2) continue;
    const body = frames.map((f) => read(`${bdir}/${f}`)), cloth = frames.map((f) => read(`${cdir}/${f}`));
    const forcado = refForcado !== null;
    if (forcado && !cloth[refForcado]) throw new Error(`${dir} não tem o quadro ${refForcado + 1}`);
    const own = forcado ? frames.map((): [number, number] => [0, 0]) : staticShifts(cloth);
    if (!own) continue; // a roupa já anima sozinha nesta direção
    const leaks = frames.map((_, i) => leak(body[i]!, cloth[i]!));
    const ref = forcado ? refForcado : leaks.indexOf(Math.min(...leaks));
    const moves: string[] = [];
    let changed = 0;
    for (let i = 0; i < frames.length; i++) {
      if (i === ref) { moves.push('ref'); continue; }
      const m = rowShifts(body[i]!, body[ref]!);
      // a roupa do quadro i é a da referência deslocada por own[i] - own[ref]: desfaz isso e aplica o movimento do corpo
      const ox = -(own[i]![0] - own[ref]![0]), oy = -(own[i]![1] - own[ref]![1]);
      const rows = [...m.dx.keys()].filter((y) => { for (let x = 0; x < body[i]!.width; x++) if (op(cloth[ref]!, x, y)) return true; return false; });
      const lado = rows.map((y) => m.dx[y]!), alto = rows.map((y) => m.dy[y]!);
      moves.push(`${Math.min(...lado)}..${Math.max(...lado)}${alto.some((v) => v) ? `↕${Math.min(...alto)}..${Math.max(...alto)}` : ''}`);
      if (!forcado && !ox && !oy && rows.every((y) => !m.dx[y] && !m.dy[y])) continue;
      changed++;
      if (!gravar) continue;
      const file = `${cdir}/${frames[i]}`, bak = join(ROOT, '_historico', stamp, relative(ROOT, file));
      mkdirSync(dirname(bak), { recursive: true });
      copyFileSync(file, bak);
      // com --ref, o quadro novo sai da referência; senão, do próprio quadro (que é a referência deslocada)
      writeFileSync(file, PNG.sync.write(moveRows(forcado ? cloth[ref]! : cloth[i]!, m.dx, m.dy, ox, oy)));
    }
    total += changed;
    if (changed) resumo.push(`  ${dir}: ref ${frames[ref]!.replace(/\D/g, '').replace(/^0+(?=\d)/, '')}, ${changed} quadro(s) [${moves.join(' ')}]${forcado ? ` (corpo vazando antes: ${leaks.join(' ')})` : ''}`);
  }
  if (resumo.length) console.log(`${item}\n${resumo.join('\n')}`);
}
console.log(gravar ? `✓ ${total} quadros movidos (anteriores em ${ROOT}/_historico/${stamp})` : `${total} quadros a mover. Rode com --gravar para aplicar.`);
