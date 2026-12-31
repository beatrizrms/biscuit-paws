// Editor de cena (npm run dev, /tools/scene-editor/): arruma as peças fixas dos mapas, em todas as estações ou numa só.
// O desenho e as regras são os do jogo (src/core); aqui fica só a tela. Quem grava é o servidor (apply.ts).
import { nudgeInSeason, placeInSeason } from '../../src/core/calendar';
import type { RawContent } from '../../src/core/content';
import { cellsOf, type Cell, type MapData, type MapSprite } from '../../src/core/map';
import type { SceneWarning } from '../../src/core/sceneCheck';
import { signSize, type MapSign } from '../../src/core/signs';
import type { SaveResult } from './apply';
import { K, loadSheets, Painter, type Sheets } from './draw';
import { cellsBetween, eraseGround, groundAt, groundPalette, layerOf, paintGround, topLayer, type GroundLayer, type GroundTile } from './ground';
import { addPiece, docId, duplicatePiece, flipPiece, isYard, lightFor, movePiece, moveSign, neededBy, newPieceId, overlayFor, pixelsOf, removePiece, SCENES, sceneDoc, showPiece, VIEWS, withDocs, type Piece, type SceneDoc, type SceneInfo, type Scope } from './ops';
import { newWarnings, ownErrors, sceneArea, sceneErrors, sceneMap } from './sceneMap';
import { artIn, paletteFor, tileName, type PaletteTile } from './tiles';

const DRAFT = 'biscuit-paws:scene-editor:draft';
const TS = 32;
const $ = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as T;

interface History { doc: SceneDoc; saved: SceneDoc; past: SceneDoc[]; future: SceneDoc[]; hash: string }

let raw: RawContent;
let painter: Painter;
let sheets: Sheets;
let written: MapSign[] | undefined;
let scene: SceneInfo = SCENES[0]!;
let season = 'winter';
let onlySeason = false;
let selected: string | null = null;
let stamp: PaletteTile | null = null;
let hover: Cell | null = null;
/** Peça sendo arrastada: onde o mouse pegou e onde ela estava, em pixels do jogo. */
let drag: { id: string; from: [number, number]; grab: [number, number]; doc: SceneDoc; last: string } | null = null;
/** Letreiro sendo arrastado: onde o mouse pegou e onde ele estava, em pixels da arte. */
let signDrag: { id: string; from: [number, number]; grab: [number, number]; doc: SceneDoc } | null = null;
/** Pintando o chão e as paredes, em vez de arrumar as peças. */
let ground = false;
let brush: GroundTile | null = null;
let eraser = false;
/** Pincelada: os quadros já passados e o que ela muda (o primeiro quadro decide se é na parede). */
let stroke: { from: Cell; last: Cell; cells: Map<string, Cell>; layer: GroundLayer; walls: boolean; doc: SceneDoc } | null = null;
let zoom = 0;
let sprites: MapSprite[] = [];
let errors: string[] = [];
let checked: { doc: SceneDoc; saved: SceneDoc } | undefined;
let warnings: SceneWarning[] = [];
let askWarnings = false;
let saving = false;
const scenes = new Map<string, History>();
const view = $<HTMLCanvasElement>('view');
const over = $<HTMLCanvasElement>('over');

const now = () => scenes.get(docId(scene))!;
const doc = () => stroke?.doc ?? drag?.doc ?? signDrag?.doc ?? now().doc;
const dirty = (id: string) => scenes.get(id)!.doc !== scenes.get(id)!.saved;
const scope = (): Scope => (onlySeason && scene.seasonal ? { season } : { all: true });
const seasonName = (s = season) => raw.seasons.names[s] ?? s;
/** "no inverno", "na primavera". */
const inThe = (s = season) => `${s === 'spring' ? 'na' : 'no'} ${seasonName(s).toLowerCase()}`;
const piece = (id: string | null) => doc().objects.find((o) => o.id === id);
const defOf = (o: { tile: string }) => raw.catalog.tiles[o.tile];
const nameOf = (o: Piece) => (o.item ? raw.items.items.find((i) => i.id === o.item)?.name : undefined) ?? tileName(raw, o.tile);
/** A peça aparece nesta estação? (a estação dela e a arte: o abeto de Natal só tem a de inverno) */
const cellNow = (o: Piece): Cell | null => (scene.seasonal && !artIn(raw, scene.map, o.tile, season) ? null : placeInSeason(o, season));
const background = (o: Piece) => !!o.inWall || defOf(o)?.layer === 'wall';
const locked = (o: Piece) => ground || background(o) && !$<HTMLInputElement>('unlock').checked;
const sceneOf = (id: string) => [...SCENES, ...VIEWS].find((s) => s.id === id)!;
const area = () => sceneArea(raw, scene);

function status(text: string, kind: '' | 'good' | 'bad' = ''): void {
  $('status').textContent = text;
  $('status').className = kind;
}

function el<T extends keyof HTMLElementTagNameMap>(tag: T, props: Partial<HTMLElementTagNameMap[T]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[T] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

// ---------- Edição ----------

function commit(next: SceneDoc, message: string): void {
  const h = now();
  if (JSON.stringify(next) === JSON.stringify(h.doc)) return refresh();
  h.past.push(h.doc);
  h.future = [];
  h.doc = JSON.stringify(next) === JSON.stringify(h.saved) ? h.saved : next;
  status(message);
  changed();
}

function changed(): void {
  askWarnings = false;
  const drafts = [...scenes].filter(([id]) => dirty(id)).map(([id, h]) => ({ id, doc: h.doc, hash: h.hash }));
  if (drafts.length) localStorage.setItem(DRAFT, JSON.stringify(drafts));
  else localStorage.removeItem(DRAFT);
  refresh();
}

function step(from: 'past' | 'future', to: 'past' | 'future'): void {
  const h = now();
  const next = h[from].pop();
  if (!next) return;
  h[to].push(h.doc);
  h.doc = next;
  status(from === 'past' ? 'Desfeito.' : 'Refeito.');
  changed();
}

const where = () => ('season' in scope() ? `só ${inThe()}` : scene.seasonal ? 'em todas as estações' : '');
const say = (text: string) => `${text} ${where()}`.trim() + '.';

/** A célula mais perto onde a peça cabe no mapa. */
function clamp(o: { tile: string }, [c, r]: Cell): Cell {
  const def = defOf(o)!;
  const { from, to } = area();
  return [Math.max(from[0], Math.min(to[0] - def.w + 1, c)), Math.max(from[1], Math.min(to[1] - def.h + 1, r))];
}

/** De quantos em quantos pixels a peça anda. As árvores do quintal são itens da loja: só quadro inteiro. */
const snap = (o: Piece) => (o.item ? TS : Number($<HTMLSelectElement>('snap').value));
const pixelsNow = (o: Piece) => pixelsOf(o, scene.seasonal ? season : undefined);

/**
 * A peça com o canto no ponto `p` (pixels do jogo), encaixada no passo escolhido. A célula dela é a mais perto; se essa
 * já tem outra peça, a do lado, com um ajuste fino maior: dá para encostar o que o desenho deixa.
 */
function placeAt(o: Piece, p: readonly [number, number]): SceneDoc {
  const step = snap(o);
  const def = defOf(o)!;
  const { from, to } = area();
  const [x, y] = [0, 1].map((i) => Math.max(from[i]! * TS, Math.min((to[i]! - (i ? def.h : def.w) + 1) * TS, Math.round(p[i]! / step) * step))) as [number, number];
  const cells = [Math.floor(x / TS), Math.ceil(x / TS)].flatMap((c) => [Math.floor(y / TS), Math.ceil(y / TS)].map((r): Cell => [c, r]));
  const off = ([c, r]: Cell) => Math.abs(x - c * TS) + Math.abs(y - r * TS);
  const tries = [...new Map(cells.map((c) => [c.join(), c])).values()].sort((a, b) => off(a) - off(b)).map((c) => movePiece(now().doc, o.id, c, scope(), [x - c[0] * TS, y - c[1] * TS]));
  if (tries.length === 1) return tries[0]!;
  const bad = tries.map((d) => ownErrors(raw, scene, d).length);
  return tries[bad.indexOf(Math.min(...bad))]!;
}

function move(o: Piece, p: [number, number]): void {
  commit(placeAt(o, p), say(`${nameOf(o)} mudou de lugar`));
}

// ---------- Letreiros ----------

/** A fachada do café aparece velha, como no começo do jogo; com a caixa marcada, reformada (é ela que tem letreiro). */
function shownTile(o: Piece): string {
  const cafe = raw.finishes.facade?.object;
  return o.id === cafe && $<HTMLInputElement>('show-cafe').checked ? raw.finishes.finishes.find((f) => f.kind === 'facade')?.tile ?? o.tile : o.tile;
}

/** Cada letreiro que aparece na cena, com a caixa dele em pixels da arte. */
function signBoxes(): { sign: MapSign; x: number; y: number; w: number; h: number }[] {
  return (doc().signs ?? []).flatMap((sign) => doc().objects.flatMap((o) => {
    const at = cellNow(o);
    if (!at || !sign.tiles.includes(shownTile(o))) return [];
    const { w, h } = signSize(sign.text, sign.size);
    const width = defOf(o)!.w * TS * K;
    const x = o.flipX ? width - sign.at[0] - w : sign.at[0];
    return [{ sign, x: at[0] * TS * K + x, y: at[1] * TS * K + sign.at[1], w, h }];
  }));
}
const signOf = (id: string | null) => doc().signs?.find((s) => s.id === id);

/** Dentro da fachada (a menor das que usam este letreiro). */
function clampSign(sign: MapSign, [x, y]: [number, number]): [number, number] {
  const { w, h } = signSize(sign.text, sign.size);
  const defs = sign.tiles.map((t) => raw.catalog.tiles[t]!);
  const max = (n: number, size: number) => Math.max(0, n * TS * K - size);
  return [Math.max(0, Math.min(max(Math.min(...defs.map((d) => d.w)), w), Math.round(x))), Math.max(0, Math.min(max(Math.min(...defs.map((d) => d.h)), h), Math.round(y)))];
}
const signMoved = (s: MapSign) => `Letreiro ${s.text} mudou de lugar em todas as estações.`;

function remove(o: Piece): void {
  const need = neededBy(raw, now().doc, o);
  if (need) return status(`${nameOf(o)} não pode sair da cena: ${need}. Dá para mudar de lugar.`, 'bad');
  selected = null;
  commit(removePiece(now().doc, o.id, scope(), raw.seasons.order), say(`${nameOf(o)} saiu da cena`));
}

function flip(o: Piece): void {
  if (o.item) return;
  commit(flipPiece(now().doc, o.id), `Espelhou: ${nameOf(o)}${scene.seasonal ? ' (vale para todas as estações)' : ''}.`);
}

const taken = () => new Set([...raw.maps.flatMap((m) => m.objects.map((o) => o.id)), ...now().doc.objects.map((o) => o.id)]);
const nextId = (tile: string) => (isYard(scene) ? `place.${Date.now().toString(36)}` : newPieceId(scene, tile, taken()));

function duplicate(o: Piece): void {
  const [c, r] = cellNow(o) ?? o.at;
  const { w } = defOf(o)!;
  const right = clamp(o, [c + w, r]);
  const to = right[0] === c + w ? right : clamp(o, [c - w, r]);
  const id = nextId(o.tile);
  const next = duplicatePiece(now().doc, o.id, id, to, scope());
  selected = id;
  commit(next, `Cópia de ${nameOf(o)} ao lado.`);
}

function stampAt(cell: Cell): Cell {
  const def = raw.catalog.tiles[stamp!.tile]!;
  return clamp(stamp!, [cell[0] - Math.floor((def.w - 1) / 2), cell[1] - def.h + 1]);
}

function add(cell: Cell, keep: boolean): void {
  const t = stamp!;
  const s = scope();
  const id = nextId(t.tile);
  const seasons = t.only ? [t.only] : 'season' in s ? [s.season] : undefined;
  const overlay = isYard(scene) ? undefined : overlayFor(raw, scene.map, t.tile);
  const usesLights = !!raw.maps.find((m) => m.id === scene.map)?.lights;
  const p: Piece = { id, tile: t.tile, at: stampAt(cell), ...(t.item ? { item: t.item } : {}), ...(overlay && raw.seasons.maps[scene.map] ? { overlay } : {}), ...(seasons ? { seasons } : {}) };
  const next = addPiece(now().doc, p, usesLights && !isYard(scene) ? lightFor(raw, scene.map, t.tile) : undefined);
  if (!keep) stamp = null;
  selected = id;
  commit(next, t.only ? `${t.name} entrou na cena, só ${inThe(t.only)}: o desenho é dessa estação.` : say(`${t.name} entrou na cena`));
  drawPalette();
}

// ---------- Chão e paredes ----------

const inArea = ([c, r]: Cell) => { const { from, to } = area(); return c >= from[0] && r >= from[1] && c <= to[0] && r <= to[1]; };

/** Passa o pincel (ou a borracha) até este quadro; `rect`: o retângulo desde onde o botão foi apertado. */
function brushTo(cell: Cell, rect: boolean): void {
  const s = stroke!;
  if (rect) s.cells.clear();
  for (const c of cellsBetween(rect ? s.from : s.last, cell, rect)) if (inArea(c)) s.cells.set(c.join(), c);
  s.last = cell;
  const cells = [...s.cells.values()];
  s.doc = eraser ? eraseGround(raw, scene, now().doc, cells, s.layer) : paintGround(raw, scene, now().doc, cells, brush!, s.walls);
  paint();
}

function pickBrush(cell: Cell): void {
  const t = inArea(cell) ? groundAt(raw, scene, now().doc, cell) : null;
  if (!t) return status('Este quadro está vazio.');
  setBrush(t);
}

function setBrush(t: GroundTile | null): void {
  brush = t;
  eraser = false;
  if (t) status(`${t.name}: pinte na cena. Shift faz um retângulo; o botão direito copia o tile de um quadro.`);
  drawPalette();
  tools();
  paintOver();
}

function setMode(on: boolean): void {
  // O quintal das árvores não tem chão próprio: ele é pintado na vista do café.
  if (on && isYard(scene)) return open(sceneOf('backyard_ground'));
  if (!on && scene.of) return open(scene.room === 'room.backyard' ? SCENES.find(isYard)! : sceneOf(scene.of));
  ground = on;
  selected = null;
  stamp = null;
  drawPalette();
  refresh();
}

/** O que aparece em cada modo. */
function tools(): void {
  $('mode-pieces').setAttribute('aria-pressed', String(!ground));
  $('mode-ground').setAttribute('aria-pressed', String(ground));
  $('ground-tools').hidden = !ground;
  $('snap-label').hidden = $('unlock-label').hidden = ground;
  $('tool-brush').setAttribute('aria-pressed', String(!eraser));
  $('tool-eraser').setAttribute('aria-pressed', String(eraser));
  $<HTMLInputElement>('search').placeholder = ground ? 'Buscar chão ou parede' : 'Buscar peça';
}

// ---------- Salvar ----------

/**
 * Grava o que está certo. Uma cena com problema não segura as outras: ela fica como está, sem salvar, e o recado diz qual.
 * Só leva para a outra cena quando não há mais nada a salvar.
 */
async function save(force = false): Promise<void> {
  const list = SCENES.filter((s) => dirty(s.id));
  if (!list.length || saving) return;
  const bad = list.filter((s) => sceneErrors(raw, s, scenes.get(s.id)!.doc).length);
  const worry = force ? [] : list.filter((s) => !bad.includes(s) && newWarnings(raw, s, scenes.get(s.id)!.doc, scenes.get(s.id)!.saved).length);
  let ready = list.filter((s) => !bad.includes(s) && !worry.includes(s));
  const names = (of: SceneInfo[]) => of.map((s) => s.name).join(', ');
  if (!ready.length) {
    const here = [...worry, ...bad].find((s) => s.id === docId(scene));
    const first = here ?? worry[0] ?? bad[0]!;
    if (!here) open(first);
    if (bad.includes(first)) return status(`Não salvou: ${names(bad)} tem problema para resolver (lista à direita).`, 'bad');
    askWarnings = true;
    refresh();
    return status(`Ainda não salvou: confira os avisos de ${first.name}, à direita.`, 'bad');
  }
  saving = true;
  refresh();
  const conflict: SceneInfo[] = [];
  const send = async (): Promise<SaveResult> => {
    const sent = ready.map((s) => ({ id: s.id, hash: scenes.get(s.id)!.hash, doc: scenes.get(s.id)!.doc }));
    let result: SaveResult;
    try {
      const r = await fetch('/__scene-editor/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scenes: sent }) });
      result = (await r.json()) as SaveResult;
    } catch {
      return { ok: false, errors: ['o servidor não respondeu. O npm run dev está aberto?'] };
    }
    if (result.ok) {
      raw = withDocs(raw, new Map(sent.map((s) => [s.id, s.doc])));
      // Só as dos arquivos gravados: a que ficou em conflito continua em conflito.
      for (const s of SCENES) if (result.files.includes(s.file)) scenes.get(s.id)!.hash = result.hashes[s.id]!;
      for (const s of sent) scenes.get(s.id)!.saved = s.doc;
      return result;
    }
    // O arquivo de uma cena mudou por fora: salva as outras.
    const stuck = ready.filter((s) => !result.ok && result.conflict?.includes(s.name));
    if (!stuck.length || stuck.length === ready.length) return result;
    conflict.push(...stuck);
    ready = ready.filter((s) => !stuck.includes(s));
    return send();
  };
  const result = await send();
  saving = false;
  if (!result.ok) {
    refresh();
    return status(`Não salvou: ${result.errors.map(readable).join(' | ')}${result.conflict ? '. Recarregue a página e escolha a versão do arquivo.' : ''}`, 'bad');
  }
  changed();
  const left = [
    bad.length ? `${names(bad)} não salvou: tem problema para resolver` : '',
    worry.length ? `${names(worry)} não salvou: tem avisos para conferir` : '',
    conflict.length ? `${names(conflict)} não salvou: o arquivo mudou por fora, recarregue a página` : '',
  ].filter(Boolean);
  status(`Salvo: ${names(ready)}. ${left.length ? `${left.join('. ')}.` : 'Recarregue o jogo para ver.'}`, left.length ? 'bad' : 'good');
}

/** Troca os IDs das mensagens pelo nome da peça. */
const readable = (text: string) => text.replace(/^map\.[a-z_]+: /, '')
  .replace(/"((?:obj|place)\.[^"]+)"/g, (_, id: string) => {
  const o = [...scenes.values()].flatMap((h) => h.doc.objects).find((x) => x.id === id);
  return o ? `"${nameOf(o)}"` : `"${id}"`;
});

// ---------- Desenho ----------

function mapNow(): MapData {
  const d = doc();
  return sceneMap(raw, scene, $<HTMLInputElement>('show-cafe').checked ? { ...d, objects: d.objects.map((o) => (shownTile(o) === o.tile ? o : { ...o, tile: shownTile(o), overlay: `snow_${shownTile(o)}` })) } : d, season);
}

/** Canto da cena no mapa e a sobra em volta (a moldura do café), em px do mundo. */
function frame() {
  const { from, to } = area();
  const margin = !scene.room || scene.room === 'room.hall' ? raw.maps.find((m) => m.id === scene.map)?.margin : undefined;
  const left = margin?.left ?? 0;
  return { x: from[0] * TS - left, y: from[1] * TS, w: (to[0] - from[0] + 1) * TS + left, h: (to[1] - from[1] + 1) * TS + (margin?.bottom ?? 0) };
}

function paint(): void {
  const f = frame();
  if (view.width !== f.w * K || view.height !== f.h * K) for (const c of [view, over]) Object.assign(c, { width: f.w * K, height: f.h * K });
  const stage = $<HTMLDivElement>('stage');
  stage.style.width = `${f.w * K * zoom}px`;
  stage.style.height = `${f.h * K * zoom}px`;
  const ctx = view.getContext('2d')!;
  const map = mapNow();
  const { signs } = doc();
  if (signs !== written) sheets.write((written = signs) ?? []);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = map.background ?? '#2b1d1a';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.translate(-f.x * K, -f.y * K);
  sprites = painter.paint(ctx, map, new Set(doc().objects.filter((o) => o.when).map((o) => o.id)));
  paintOver(map);
}

/** A arte de um tile de chão nesta estação; no café, a da reforma. */
function mapArt(t: GroundTile): string {
  const shown = t.char ? sceneMap(raw, scene, now().doc, season).legend[t.char] : undefined;
  return shown ?? artIn(raw, scene.map, t.tile, season) ?? t.tile;
}

function paintOver(map = mapNow()): void {
  const f = frame();
  const ctx = over.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, over.width, over.height);
  ctx.translate(-f.x * K, -f.y * K);
  const c = TS * K;
  const box = ([col, row]: readonly number[], w: number, h: number, color: string, fill = '', width = 3) => {
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(col! * c, row! * c, w * c, h * c); }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.strokeRect(col! * c + 1.5, row! * c + 1.5, w * c - 3, h * c - 3);
  };
  if ($<HTMLInputElement>('show-grid').checked) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= map.size.cols; x++) { ctx.moveTo(x * c + 0.5, 0); ctx.lineTo(x * c + 0.5, map.size.rows * c); }
    for (let y = 0; y <= map.size.rows; y++) { ctx.moveTo(0, y * c + 0.5); ctx.lineTo(map.size.cols * c, y * c + 0.5); }
    ctx.stroke();
  }
  if ($<HTMLInputElement>('show-marks').checked) {
    for (const d of map.doors ?? []) box(d.at, 1, 1, '#7fd0ff', 'rgba(127,208,255,0.22)');
    for (const i of map.interactions ?? []) {
      ctx.beginPath();
      ctx.arc((i.at[0] + 0.5) * c, (i.at[1] + 0.5) * c, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,205,107,0.75)';
      ctx.strokeStyle = '#5a3a10';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    }
  }
  const outline = (o: Piece, color: string, fill = '') => {
    const at = cellNow(o);
    const def = defOf(o);
    if (at && def) box(pixelsNow(o).map((n) => n / TS), def.w, def.h, color, fill, 4);
  };
  for (const id of badIds()) { const o = piece(id); if (o) outline(o, '#ff5b4a', 'rgba(255,91,74,0.3)'); }
  for (const w of warnings) if (w.season === season) box(w.at, 1, 1, '#ff9d3b', 'rgba(255,157,59,0.35)', 4);
  for (const b of signBoxes()) {
    const on = b.sign.id === selected;
    if (ground || (!on && !$<HTMLInputElement>('show-marks').checked)) continue;
    ctx.setLineDash(on ? [] : [6, 5]);
    ctx.strokeStyle = on ? '#ffffff' : 'rgba(255,205,107,0.95)';
    ctx.lineWidth = on ? 3 : 2;
    ctx.strokeRect(b.x - 5, b.y - 5, b.w + 10, b.h + 10);
    ctx.setLineDash([]);
  }
  const chosen = piece(selected);
  if (chosen) outline(chosen, '#ffffff');
  if (ground && hover && inArea(hover) && !stroke) {
    const art = brush && !eraser ? mapArt(brush) : undefined;
    if (art) {
      ctx.imageSmoothingEnabled = false;
      painter.piece(ctx, raw.catalog.tiles[art]!, hover[0] * c, hover[1] * c, c);
    }
    box(hover, 1, 1, '#ffffff');
  }
  if (stamp && hover) {
    const art = artIn(raw, scene.map, stamp.tile, season) ?? stamp.tile;
    const at = stampAt(hover);
    const def = raw.catalog.tiles[art]!;
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.75;
    painter.piece(ctx, def, at[0] * c, at[1] * c, c);
    ctx.globalAlpha = 1;
    box(at, def.w, def.h, '#ffffff');
  }
}

/** O nome da peça do aviso, na frente do texto. */
const warnName = (w: SceneWarning) => { const o = w.piece ? piece(w.piece) : undefined; return o ? `${nameOf(o)}: ` : ''; };

/** Escolhe a peça do aviso e rola a cena até ela (ou até a célula `at`). */
function reveal(id: string | null, at?: Cell): void {
  selected = (id && piece(id) ? id : null) ?? (at ? null : selected);
  refresh();
  const o = piece(selected);
  const def = o && defOf(o);
  const [x, y] = o && def ? pixelsNow(o).map((n, i) => n / TS + (i ? def.h : def.w) / 2) as [number, number] : at ?? [0, 0];
  if (!o && !at) return;
  const [box, room, f] = [over.getBoundingClientRect(), $('scroll').getBoundingClientRect(), frame()];
  const k = box.width / f.w;
  $('scroll').scrollBy({ left: box.left - room.left + (x * TS - f.x) * k - room.width / 2, top: box.top - room.top + (y * TS - f.y) * k - room.height / 2, behavior: 'smooth' });
}

/** Os problemas em português, um por par de peças: a regra acusa célula por célula. */
function problems(): { e: string; text: string }[] {
  const out = new Map<string, { e: string; text: string }>();
  for (const e of errors) {
    const text = readable(e).replace(/^objeto (".+?") se sobrepõe a (".+?") em (\(\d+,\d+\))/, '$1 e $2 estão no mesmo lugar, em $3');
    const key = text.replace(/\(\d+,\d+\)/, '');
    if (!out.has(key)) out.set(key, { e, text });
  }
  return [...out.values()];
}
const badIds = () => new Set(errors.filter((e) => !/\((\S+)\)$/.test(e) || e.endsWith(`(${seasonName()})`)).flatMap((e) => [...e.matchAll(/"((?:obj|place)\.[^"]+)"/g)].map((m) => m[1]!)));

// ---------- Painéis ----------

function refresh(): void {
  const { doc, saved } = now();
  // A conferência olha o jogo todo: só repete quando a cena mudou.
  if (checked?.doc !== doc || checked.saved !== saved) {
    checked = { doc, saved };
    errors = sceneErrors(raw, scene, doc);
    warnings = errors.length ? [] : newWarnings(raw, scene, doc, saved);
  }
  for (const b of $('seasons').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.season === season));
  $('scope-one').textContent = `só ${inThe()}`;
  $('scope-all').setAttribute('aria-pressed', String(!onlySeason || !scene.seasonal || ground));
  $('scope-one').setAttribute('aria-pressed', String(onlySeason && scene.seasonal && !ground));
  $('scope-one').disabled = !scene.seasonal || ground;
  $('undo').disabled = !now().past.length;
  $('redo').disabled = !now().future.length;
  const count = SCENES.filter((s) => dirty(s.id)).length;
  $('save').disabled = !count || saving;
  $('save').textContent = saving ? 'Salvando...' : 'Salvar';
  for (const o of $<HTMLSelectElement>('scene').options) o.textContent = `${sceneOf(o.value).name}${dirty(docId(sceneOf(o.value))) ? ' (não salva)' : ''}`;
  tools();
  drawSide();
  paint();
}

/** ", 16 px para a direita": o ajuste fino em palavras. */
function fine(o: Piece): string {
  const [x, y] = (scene.seasonal ? nudgeInSeason(o, season) : o.nudge) ?? [0, 0];
  return `${x ? `, ${Math.abs(x)} px para a ${x > 0 ? 'direita' : 'esquerda'}` : ''}${y ? `, ${Math.abs(y)} px para ${y > 0 ? 'baixo' : 'cima'}` : ''}`;
}

function groundSide(side: HTMLElement): void {
  const soft = (textContent: string) => el('p', { className: 'soft', textContent });
  side.append(el('h2', { textContent: 'Chão e paredes' }));
  side.append(el('p', {}, eraser ? 'Borracha: apaga a parede, ou o chão se não houver parede.' : brush ? el('strong', { textContent: brush.name }) : 'Escolha um tile à esquerda, ou clique com o botão direito num quadro da cena para copiar o dele.'));
  side.append(soft('Arraste para pintar. Com Shift, um retângulo inteiro.'));
  if (brush && !eraser) side.append(soft(layerOf(raw, brush.tile) === 'walls' ? 'Parede: a personagem não passa por ela.' : 'Chão: para trocar uma parede por chão, comece a pincelada em cima dela.'));
  if (scene.seasonal) side.append(soft('Vale para todas as estações; a arte de cada uma entra sozinha.'));
  if (scene.map === 'map.cafe_main') side.append(soft('O que está em "Já nesta cena" muda junto na reforma do jogo (papel de parede, piso...). Outro tile fica como você pintou, desde o começo.'));
}

function drawSide(): void {
  const side = $<HTMLElement>('side');
  const keep = side.scrollTop;
  side.replaceChildren();
  const o = piece(selected);
  if (ground) groundSide(side);
  else side.append(el('h2', { textContent: 'Peça escolhida' }));
  const sign = signOf(selected);
  if (ground) { /* groundSide */ } else if (sign) {
    side.append(
      el('p', {}, el('strong', { textContent: `Letreiro ${sign.text}` })),
      el('p', { className: 'soft', textContent: 'Arraste, ou use as setas: 1 pixel por vez, 8 com Shift. Vale para todas as estações.' }),
    );
  } else if (!o) side.append(el('p', { className: 'soft', textContent: 'Clique numa peça da cena para escolher; arraste para mudar de lugar.' }));
  else {
    const at = cellNow(o);
    const button = (label: string, run: () => void, title = '') => el('button', { textContent: label, onclick: run, title });
    side.append(el('p', {}, el('strong', { textContent: nameOf(o) }), at ? ` na coluna ${at[0]}, linha ${at[1]}${fine(o)}` : ` não aparece ${inThe()}`));
    const notes = [
      o.seasons ? `Aparece só ${o.seasons.map((s) => inThe(s)).join(', ')}.` : '',
      o.seasonAt ? `Tem outro lugar ${Object.keys(o.seasonAt).map((s) => inThe(s)).join(', ')}.` : '',
      o.when ? 'Aparece com a história (na cena, mais clara).' : '',
      background(o) && (raw.maps.find((m) => m.id === scene.map)?.doors?.length ?? 0) > 0 && o.tile.startsWith('facade_') ? 'A porta não acompanha a fachada.' : '',
    ].filter(Boolean);
    for (const n of notes) side.append(el('p', { className: 'soft', textContent: n }));
    const row = el('div', { className: 'row' });
    if (!o.item) row.append(button('Espelhar', () => flip(o), 'F'));
    row.append(button('Duplicar', () => duplicate(o), 'Ctrl+D'), button('Tirar', () => remove(o), 'Delete'));
    side.append(row);
  }

  if (errors.length) {
    side.append(el('h2', { textContent: 'Problemas (não dá para salvar)' }));
    side.append(el('ul', { className: 'bad-list' }, ...problems().map(({ e, text }) => el('li', {}, el('button', { className: 'link', textContent: text, onclick: () => {
      const s = raw.seasons.order.find((x) => e.endsWith(`(${seasonName(x)})`));
      if (s) season = s;
      reveal(/"((?:obj|place)\.[^"]+)"/.exec(e)?.[1] ?? null);
    } })))));
  }
  if (warnings.length) {
    const groups = new Map<string, SceneWarning[]>();
    for (const w of warnings) groups.set(w.key, [...(groups.get(w.key) ?? []), w]);
    side.append(el('h2', { textContent: 'Avisos' }));
    side.append(el('ul', { className: 'bad-list' }, ...[...groups.values()].map((list) => el('li', {}, el('button', {
      className: 'link',
      textContent: `${warnName(list[0]!)}${list[0]!.text}${scene.seasonal && list.length < raw.seasons.order.length ? ` (${list.map((w) => seasonName(w.season)).join(', ')})` : ''}`,
      onclick: () => {
        const w = list.find((x) => x.season === season) ?? list[0]!;
        season = w.season;
        reveal(w.piece ?? null, w.at);
      },
    })))));
    if (askWarnings) side.append(el('button', { className: 'main', textContent: 'Salvar mesmo assim', onclick: () => void save(true) }));
  }

  if (scene.seasonal && !ground) {
    const hidden = now().doc.objects.filter((x) => !cellNow(x));
    side.append(el('h2', { textContent: `Escondidas ${inThe()}` }));
    if (!hidden.length) side.append(el('p', { className: 'soft', textContent: 'Nenhuma.' }));
    side.append(el('ul', {}, ...hidden.map((x) => {
      const art = artIn(raw, scene.map, x.tile, season);
      const note = art ? '' : ` (só existe ${inThe(raw.seasons.base)})`;
      return el('li', { className: 'hidden-row' }, el('span', { textContent: nameOf(x) + note }), ...(art ? [el('button', { textContent: 'Mostrar', onclick: () => { selected = x.id; commit(showPiece(now().doc, x.id, season, raw.seasons.order), `${nameOf(x)} voltou ${inThe()}.`); } })] : []));
    })));
  }
  if (isYard(scene)) side.append(el('h2', { textContent: 'Sobre o quintal' }), el('p', { className: 'soft', textContent: 'Estas peças entram uma vez, quando o quintal abre. Num save em que ele já abriu, nada muda.' }));
  side.scrollTop = keep;
}

const openGroups = new Set(['Já nesta cena', 'Só desta estação', 'Praça']);

function drawPalette(): void {
  const query = $<HTMLInputElement>('search').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const plain = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const used = new Set(now().doc.objects.map((o) => o.tile));
  const tileButton = (t: PaletteTile) => {
    const def = raw.catalog.tiles[artIn(raw, scene.map, t.tile, season) ?? t.tile]!;
    const canvas = el('canvas', { width: 112, height: 112 });
    const rise = def.rise ?? 0;
    const cell = Math.min(64, 112 / Math.max(def.w, def.h + rise));
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = cell < 32;
    painter.piece(ctx, def, (112 - def.w * cell) / 2, (112 - (def.h + rise) * cell) / 2 + rise * cell, cell);
    const b = el('button', { className: 'tile', title: t.name }, canvas, el('span', { textContent: t.name }));
    b.setAttribute('aria-pressed', String(stamp?.tile === t.tile && stamp.item === t.item));
    b.onpointerdown = (e) => { b.releasePointerCapture(e.pointerId); fromPalette = t; };
    b.onclick = () => {
      stamp = stamp?.tile === t.tile && stamp.item === t.item ? null : t;
      if (stamp) status(`${t.name}: clique na cena para pôr (Shift para pôr várias, Esc para largar).`);
      drawPalette();
      paintOver();
    };
    return b;
  };
  const groundButton = (t: GroundTile) => {
    const canvas = el('canvas', { width: 112, height: 112 });
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    // Quatro iguais lado a lado: dá para ver como o tile emenda.
    for (const [x, y] of [[0, 0], [56, 0], [0, 56], [56, 56]] as const) painter.piece(ctx, raw.catalog.tiles[mapArt(t)]!, x, y, 56);
    const same = brush?.tile === t.tile && brush.char === t.char && brush.auto === t.auto;
    const b = el('button', { className: 'tile', title: t.name, onclick: () => { setBrush(same ? null : t); drawSide(); } }, canvas, el('span', { textContent: t.name }));
    b.setAttribute('aria-pressed', String(same && !eraser));
    return b;
  };
  const box = $<HTMLDivElement>('groups');
  box.replaceChildren();
  for (const g of ground ? groundPalette(raw, scene, now().doc) : paletteFor(raw, scene, used)) {
    const list = g.tiles.filter((t) => (ground || ((!t.only || t.only === season) && (t.item || !scene.seasonal || artIn(raw, scene.map, t.tile, season)))) && (!query || plain(`${t.name} ${t.tile}`).includes(query)));
    if (!list.length) continue;
    const grid = el('div', { className: 'grid' });
    const fill = () => { if (!grid.childElementCount) grid.append(...list.map(ground ? groundButton : tileButton)); };
    const d = el('details', { open: !!query || openGroups.has(g.name) || isYard(scene) }, el('summary', { textContent: `${g.name} (${list.length})` }), grid);
    if (d.open) fill();
    d.ontoggle = () => {
      if (d.open) { fill(); openGroups.add(g.name); } else if (!query) openGroups.delete(g.name);
    };
    box.append(d);
  }
  if (!box.childElementCount) box.append(el('p', { className: 'soft', textContent: ground ? 'Nenhum chão ou parede com esse nome.' : 'Nenhuma peça com esse nome.' }));
}

// ---------- Mouse e teclado ----------

let fromPalette: PaletteTile | null = null;

function world(e: PointerEvent): [number, number] {
  const r = over.getBoundingClientRect();
  const f = frame();
  return [f.x + ((e.clientX - r.left) / r.width) * f.w, f.y + ((e.clientY - r.top) / r.height) * f.h];
}
const cellAt = (e: PointerEvent): Cell => world(e).map((n) => Math.floor(n / TS)) as Cell;

/** A peça embaixo do ponto: a da frente que tem desenho ali; sem nenhuma, a que ocupa a célula. */
function pick([x, y]: [number, number]): Piece | undefined {
  const free = new Map(doc().objects.filter((o) => !locked(o)).map((o) => [o.id, o]));
  const front = [...sprites].sort((a, b) => b.depth - a.depth).filter((s) => free.has(s.obj!));
  const hit = front.find((s) => painter.hits(s, x, y, TS)) ?? front.find((s) => s.col === Math.floor(x / TS) && s.row === Math.floor(y / TS));
  return hit && free.get(hit.obj!);
}

/** O letreiro embaixo do ponto; uma peça desenhada na frente dele (o poste) ganha. */
function pickSign([x, y]: [number, number]): MapSign | undefined {
  const hit = signBoxes().find((b) => x * K >= b.x - 5 && x * K <= b.x + b.w + 5 && y * K >= b.y - 5 && y * K <= b.y + b.h + 5);
  if (!hit) return undefined;
  const front = pick([x, y]);
  return front && !background(front) ? undefined : hit.sign;
}

over.oncontextmenu = (e) => { if (ground) e.preventDefault(); };
over.onpointerdown = (e) => {
  if (ground && e.button === 2 && !stroke) { pickBrush(cellAt(e)); return drawSide(); }
  if (e.button !== 0) return;
  $('stage').focus({ preventScroll: true });
  if (ground) {
    const cell = cellAt(e);
    if (!brush && !eraser) return status('Escolha um tile à esquerda, ou clique com o botão direito num quadro para copiar o dele.');
    const layer = topLayer(now().doc, cell) ?? 'floor';
    stroke = { from: cell, last: cell, cells: new Map(), layer, walls: layer === 'walls', doc: now().doc };
    over.setPointerCapture(e.pointerId);
    return brushTo(cell, false);
  }
  if (stamp) return add(cellAt(e), e.shiftKey);
  const p = world(e);
  const hit = pickSign(p);
  if (hit) {
    selected = hit.id;
    signDrag = { id: hit.id, from: hit.at, grab: [p[0] * K, p[1] * K], doc: now().doc };
    over.setPointerCapture(e.pointerId);
    drawSide();
    return paintOver();
  }
  const o = pick(p);
  selected = o?.id ?? null;
  if (o) {
    drag = { id: o.id, from: pixelsNow(o), grab: p, doc: now().doc, last: '' };
    over.setPointerCapture(e.pointerId);
  }
  drawSide();
  paintOver();
};
over.onpointermove = (e) => {
  const cell = cellAt(e);
  if (ground) {
    over.style.cursor = 'crosshair';
    if (cell[0] === hover?.[0] && cell[1] === hover?.[1]) return;
    hover = cell;
    return stroke ? brushTo(cell, e.shiftKey) : paintOver();
  }
  if (signDrag) {
    const { id, from, grab } = signDrag;
    const [x, y] = world(e);
    const flipped = now().doc.objects.some((o) => o.flipX && signOf(id)!.tiles.includes(shownTile(o)));
    const next = moveSign(now().doc, id, clampSign(signOf(id)!, [from[0] + (x * K - grab[0]) * (flipped ? -1 : 1), from[1] + y * K - grab[1]]));
    if (JSON.stringify(next.signs) !== JSON.stringify(signDrag.doc.signs)) { signDrag.doc = next; paint(); }
  } else if (drag) {
    const o = now().doc.objects.find((x) => x.id === drag!.id)!;
    const p = world(e);
    const to: [number, number] = [drag.from[0] + p[0] - drag.grab[0], drag.from[1] + p[1] - drag.grab[1]];
    // Um clique que treme não muda a peça de lugar.
    if (!drag.last && Math.hypot(p[0] - drag.grab[0], p[1] - drag.grab[1]) < 2) return;
    const key = to.map((n) => Math.round(n / snap(o))).join();
    if (key !== drag.last) { drag.last = key; drag.doc = placeAt(o, to); paint(); }
  } else if (stamp && (cell[0] !== hover?.[0] || cell[1] !== hover?.[1])) { hover = cell; paintOver(); }
  over.style.cursor = stamp ? 'copy' : drag || signDrag ? 'grabbing' : pickSign(world(e)) || pick(world(e)) ? 'grab' : 'default';
};
over.onpointerup = () => {
  if (stroke) {
    const { doc: next, cells } = stroke;
    stroke = null;
    const n = `${cells.size} ${cells.size === 1 ? 'quadro' : 'quadros'}`;
    commit(next, eraser ? `Apagou ${n}.` : `${brush!.name}: pintou ${n}${scene.seasonal ? ' em todas as estações' : ''}.`);
    return drawPalette();
  }
  if (signDrag) {
    const { id, doc: next } = signDrag;
    signDrag = null;
    if (JSON.stringify(next) !== JSON.stringify(now().doc)) commit(next, signMoved(next.signs!.find((s) => s.id === id)!));
    return;
  }
  if (!drag) return;
  const { id, doc: next } = drag;
  drag = null;
  const o = next.objects.find((x) => x.id === id)!;
  // Só um clique: a posição não mudou e nada entra no desfazer.
  if (JSON.stringify(next) !== JSON.stringify(now().doc)) commit(next, say(`${nameOf(o)} mudou de lugar`));
};
over.onpointercancel = () => { stroke = null; drag = null; signDrag = null; paint(); };
over.onpointerleave = () => { if (hover) { hover = null; paintOver(); } };

// Arrastar da paleta direto para a cena.
window.addEventListener('pointermove', (e) => {
  if (!fromPalette || !e.buttons) return;
  const inside = e.target === over;
  if (inside && stamp !== fromPalette) { stamp = fromPalette; }
});
window.addEventListener('pointerup', (e) => {
  if (fromPalette && stamp === fromPalette && e.target === over) add(cellAt(e), false);
  fromPalette = null;
});

window.addEventListener('keydown', (e) => {
  const typing = e.target instanceof HTMLInputElement && e.target.type === 'search';
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key === 's') { e.preventDefault(); void save(); }
    if (typing) return;
    if (key === 'z') { e.preventDefault(); step(e.shiftKey ? 'future' : 'past', e.shiftKey ? 'past' : 'future'); }
    if (key === 'y') { e.preventDefault(); step('future', 'past'); }
    if (key === 'd') { e.preventDefault(); const o = piece(selected); if (o) duplicate(o); }
    return;
  }
  if (key === 'escape') { stroke = null; brush = null; eraser = false; stamp = null; selected = null; drag = null; signDrag = null; drawPalette(); refresh(); return; }
  if (ground && !typing && !(e.target instanceof HTMLSelectElement)) {
    if (key === 'b') $('tool-brush').click();
    if (key === 'e') $('tool-eraser').click();
  }
  const o = piece(selected);
  const dir = ({ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] } as Record<string, Cell>)[key];
  const sign = signOf(selected);
  if (sign && dir && !typing && !(e.target instanceof HTMLSelectElement)) {
    e.preventDefault();
    const n = e.shiftKey ? 8 : 1;
    return commit(moveSign(now().doc, sign.id, clampSign(sign, [sign.at[0] + dir[0] * n, sign.at[1] + dir[1] * n])), signMoved(sign));
  }
  if (typing || e.target instanceof HTMLSelectElement || !o || locked(o)) return;
  if (dir && cellNow(o)) {
    e.preventDefault();
    const [x, y] = pixelsNow(o);
    move(o, [x + dir[0] * snap(o), y + dir[1] * snap(o)]);
  }
  if (key === 'delete' || key === 'backspace') { e.preventDefault(); remove(o); }
  if (key === 'f') flip(o);
});

// ---------- Início ----------

function open(s: SceneInfo): void {
  scene = s;
  $<HTMLSelectElement>('scene').value = s.id;
  selected = null;
  stamp = null;
  drag = null;
  signDrag = null;
  stroke = null;
  brush = null;
  if (s.of) ground = true;
  else if (isYard(s)) ground = false;
  $('cafe-label').hidden = s.map !== raw.finishes.facade?.map;
  askWarnings = false;
  fit();
  drawPalette();
  refresh();
}

function setZoom(z: number): void {
  zoom = Math.max(0.25, Math.min(3, z));
  $('zoom').textContent = `${Math.round(zoom * 100)}%`;
}

/** A cena inteira na altura da tela (a rua rola para o lado). */
function fit(): void {
  const room = $('scroll');
  const f = frame();
  setZoom(Math.floor(Math.min((room.clientHeight - 18) / (f.h * K), Math.max(room.clientWidth / (f.w * K), 1)) * 20) / 20);
}

async function start(): Promise<void> {
  const r = await fetch('/__scene-editor/data');
  const got = (await r.json()) as { raw: RawContent; hashes: Record<string, string>; errors?: string[] };
  if (!r.ok) throw new Error(got.errors?.join(' ') ?? 'sem resposta');
  raw = got.raw;
  const loaded = await loadSheets(raw.catalog, raw.seasons.order);
  sheets = loaded;
  painter = new Painter(raw.catalog, sheets, raw.dayNight.ambience);
  for (const s of SCENES) {
    const d = sceneDoc(raw, s);
    scenes.set(s.id, { doc: d, saved: d, past: [], future: [], hash: got.hashes[s.id]! });
  }
  let note = 'Pronto. Clique numa peça ou escolha uma na paleta.';
  // O que ficou sem salvar da última vez (a página recarregou ou fechou).
  try {
    const drafts = JSON.parse(localStorage.getItem(DRAFT) ?? '[]') as { id: string; doc: SceneDoc; hash: string }[];
    for (const d of drafts) {
      const h = scenes.get(d.id);
      if (!h) continue;
      const name = SCENES.find((s) => s.id === d.id)!.name;
      if (d.hash !== h.hash && !confirm(`${name}: o arquivo mudou desde a sua última edição, que não foi salva. Usar a sua edição mesmo assim? (Cancelar fica com a do arquivo.)`)) continue;
      h.past = [h.doc];
      // Rascunho de antes de os letreiros e o chão entrarem no editor.
      h.doc = { ...(h.saved.signs ? { signs: h.saved.signs } : {}), ...(h.saved.layers ? { layers: h.saved.layers, legend: h.saved.legend } : {}), ...d.doc };
      note = 'Suas mudanças que não tinham sido salvas voltaram.';
    }
  } catch { localStorage.removeItem(DRAFT); }
  $('scene').append(...[...SCENES, ...VIEWS].map((s) => el('option', { value: s.id })));
  $<HTMLSelectElement>('scene').onchange = (e) => open(sceneOf((e.target as HTMLSelectElement).value));
  $('seasons').append(...raw.seasons.order.map((s) => {
    const b = el('button', { textContent: seasonName(s), onclick: () => { season = s; if (stamp?.only) stamp = null; drawPalette(); refresh(); } });
    b.dataset.season = s;
    return b;
  }));
  $('scope-all').onclick = () => { onlySeason = false; refresh(); };
  $('scope-one').onclick = () => { onlySeason = true; refresh(); };
  $('undo').onclick = () => step('past', 'future');
  $('redo').onclick = () => step('future', 'past');
  $('save').onclick = () => void save();
  $('zoom-in').onclick = () => { setZoom(zoom + 0.25); paint(); };
  $('zoom-out').onclick = () => { setZoom(zoom - 0.25); paint(); };
  $('search').oninput = drawPalette;
  $('mode-pieces').onclick = () => setMode(false);
  $('mode-ground').onclick = () => setMode(true);
  $('tool-brush').onclick = () => { eraser = false; drawPalette(); refresh(); };
  $('tool-eraser').onclick = () => { eraser = true; status('Borracha: arraste para apagar.'); drawPalette(); refresh(); };
  for (const id of ['show-grid', 'show-marks']) $(id).onchange = () => paintOver();
  $('show-cafe').onchange = () => refresh();
  // As setas voltam a mover a peça, e não a mudar o encaixe.
  $('snap').onchange = () => $('snap').blur();
  $('unlock').onchange = () => { const o = piece(selected); if (o && locked(o)) selected = null; refresh(); };
  open(SCENES[0]!);
  changed();
  status(loaded.missing.length ? `Faltam imagens: ${loaded.missing.join(', ')}` : note, loaded.missing.length ? 'bad' : '');
}

start().catch((e: unknown) => status(`Não abriu: ${e instanceof Error ? e.message : String(e)}`, 'bad'));

/** Para os testes no navegador e o console. */
Object.assign(window, { __sceneEditor: { get doc() { return now().doc; }, get season() { return season; }, cellsOf } });
