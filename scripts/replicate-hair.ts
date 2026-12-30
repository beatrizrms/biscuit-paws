// npm run replicate-hair -- <pasta do cabelo> [conjunto]
// Leva um cabelo novo da protagonista para as poses que o PixelLab não vestiu (decisão 323).
// No PixelLab o cabelo é vestido só na parada (de graça) e na ação; aqui, cada quadro das outras animações
// (caminhada, bandeja, varrer, sentada...) recebe o cabelo da parada da mesma direção, deslocado pelo quanto a
// cabeça careca andou em relação à parada. A cabeça = as 30 linhas de cima da camada do corpo (bare); as tranças
// e outros cabelos longos são maus guias, porque escondem o desencaixe.
// Só cria as animações que o cabelo ainda não tem: nunca sobrescreve um quadro já ajustado no editor.
// Exemplo: npm run replicate-hair -- items/hair-high-ponytail-e606b76b
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const [hairLayer, set = 'assets/_pixellab/personagens/protagonista_v2/feminina'] = process.argv.slice(2);
if (!hairLayer) {
  console.error('uso: npm run replicate-hair -- items/<pasta do cabelo> [conjunto]');
  process.exit(1);
}
/** Linhas do topo da cabeça usadas para medir o deslocamento. */
const HEAD_ROWS = 30;
/** Deslocamento máximo procurado, em pixels da arte. */
const SEARCH = 30;

const BODY = `${set}/bare/animations`;
const HAIR = `${set}/${hairLayer}/animations`;
if (!existsSync(HAIR)) throw new Error(`${HAIR} não existe (o cabelo precisa estar vestido na parada)`);

const read = (file: string) => PNG.sync.read(readFileSync(file));
/** Pasta da animação pelo nome (o PixelLab acrescenta "-<id>"). */
const animDir = (root: string, name: string) => readdirSync(root).find((d) => d.split('-')[0] === name);
const opaque = (p: PNG, x: number, y: number) => x >= 0 && y >= 0 && x < p.width && y < p.height && p.data[(y * p.width + x) * 4 + 3]! >= 128;

/** Pixels das HEAD_ROWS linhas de cima do corpo. */
function head(p: PNG): [number, number][] {
  let top = -1;
  for (let y = 0; y < p.height && top < 0; y++) for (let x = 0; x < p.width; x++) if (opaque(p, x, y)) { top = y; break; }
  const pts: [number, number][] = [];
  for (let y = top; y < top + HEAD_ROWS; y++) for (let x = 0; x < p.width; x++) if (opaque(p, x, y)) pts.push([x, y]);
  return pts;
}

/** Deslocamento que mais encaixa a cabeça da parada na cabeça do quadro (só contra a cabeça, nunca o tronco). */
function fit(src: [number, number][], body: PNG): { dx: number; dy: number; score: number } {
  const dst = head(body);
  const set = new Set(dst.map(([x, y]) => y * 10000 + x));
  let best = { dx: 0, dy: 0, score: -1 };
  for (let dy = -SEARCH; dy <= SEARCH; dy++)
    for (let dx = -SEARCH; dx <= SEARCH; dx++) {
      let hit = 0;
      for (const [x, y] of src) if (set.has((y + dy) * 10000 + x + dx)) hit++;
      const score = hit / Math.max(src.length, dst.length);
      if (score > best.score) best = { dx, dy, score };
    }
  return best;
}

/**
 * O cabelo deslocado, num quadro do tamanho do corpo. dx e dy vêm de fit, em coordenadas do arquivo: já incluem a
 * margem entre a parada (188 px) e a outra pose (192 px). Só se soma a diferença entre o cabelo e o corpo da parada
 * (idleW x idleH); somar a do quadro de destino de novo deixava o cabelo 2 px fora do lugar.
 */
function shifted(p: PNG, dx: number, dy: number, w: number, h: number, idleW: number, idleH: number): PNG {
  const out = new PNG({ width: w, height: h });
  const ox = (idleW - p.width) / 2, oy = (idleH - p.height) / 2;
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const X = x + dx + ox, Y = y + dy + oy;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      p.data.copy(out.data, (Y * w + X) * 4, (y * p.width + x) * 4, (y * p.width + x) * 4 + 4);
    }
  return out;
}

const idleHair = animDir(HAIR, 'idle');
const idleBody = animDir(BODY, 'idle');
if (!idleHair || !idleBody) throw new Error('falta a parada (idle) no cabelo ou no corpo');

let made = 0;
for (const anim of readdirSync(BODY)) {
  if (animDir(HAIR, anim.split('-')[0]!)) continue; // já tem (vestido no PixelLab ou ajustado no editor)
  for (const dir of readdirSync(`${BODY}/${anim}`)) {
    if (!existsSync(`${HAIR}/${idleHair}/${dir}`)) { console.warn(`  ${anim}/${dir}: o cabelo não tem a parada nessa direção`); continue; }
    const hair = read(`${HAIR}/${idleHair}/${dir}/frame_000.png`);
    const idle = read(`${BODY}/${idleBody}/${dir}/frame_000.png`);
    const src = head(idle);
    const out = `${HAIR}/${anim}/${dir}`;
    mkdirSync(out, { recursive: true });
    let worst = 1;
    for (const f of readdirSync(`${BODY}/${anim}/${dir}`).filter((n) => n.endsWith('.png'))) {
      const body = read(`${BODY}/${anim}/${dir}/${f}`);
      const { dx, dy, score } = fit(src, body);
      worst = Math.min(worst, score);
      writeFileSync(`${out}/${f}`, PNG.sync.write(shifted(hair, dx, dy, body.width, body.height, idle.width, idle.height)));
      made++;
    }
    console.log(`  ${anim}/${dir}: pior encaixe ${(worst * 100).toFixed(0)}%${worst < 0.9 ? ' (conferir no editor)' : ''}`);
  }
}
console.log(`✓ ${hairLayer}: ${made} quadros criados`);
