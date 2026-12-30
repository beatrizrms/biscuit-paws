// O lado do servidor (só no npm run dev): lê o conteúdo e grava as cenas editadas nos arquivos de data/.
// Carregado pelo plugin (plugin.ts) a cada pedido, sempre com as regras atuais de src/core.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { validateContent, type RawContent } from '../../src/core/content';
import { readRawContent } from '../../scripts/content-node';
import { roomLetters } from './ground';
import { byId, byKey, patchArray, patchFields, patchRows, same } from './jsonPatch';
import { isYard, placeItems, SCENES, sceneDoc, withDocs, type SceneDoc, type SceneInfo } from './ops';
import { sceneErrors } from './sceneMap';

export interface SavedScene {
  id: string;
  /** A versão do arquivo que a pessoa abriu: se ele mudou desde então, não grava por cima. */
  hash: string;
  doc: SceneDoc;
}

export type SaveResult = { ok: true; hashes: Record<string, string>; files: string[] } | { ok: false; conflict?: string[]; errors: string[] };

export interface Files {
  read(file: string): string;
  write(file: string, text: string): void;
}

export const writeText = (f: string, t: string) => writeFileSync(f, t);
const disk: Files = { read: (f) => readFileSync(f, 'utf8'), write: writeText };
const hashOf = (text: string) => createHash('sha1').update(text).digest('hex');

export function load() {
  return { raw: readRawContent(), hashes: hashes(disk) };
}

const hashes = (files: Files) => Object.fromEntries(SCENES.map((s) => [s.id, hashOf(files.read(s.file))]));

/** Os campos que uma peça pode ter: o resto que vier no pedido é recusado. */
const PIECE_KEYS = new Set(['id', 'tile', 'at', 'item', 'overlay', 'when', 'lift', 'shiftX', 'drop', 'flipX', 'inWall', 'seasons', 'seasonAt', 'nudge', 'seasonNudge', 'curtainOpen', 'curtainOvergrown']);
const isCell = (at: unknown) => Array.isArray(at) && at.length === 2 && at.every((n) => Number.isInteger(n));

/** O pedido só pode mexer nas peças e levar junto a luz e a interação delas. */
function shapeErrors(raw: RawContent, scene: SceneInfo, doc: SceneDoc, before: SceneDoc): string[] {
  const errors: string[] = [];
  if (!Array.isArray(doc?.objects) || !Array.isArray(doc.lights) || !Array.isArray(doc.interactions)) return [`${scene.name}: pedido incompleto`];
  for (const o of doc.objects) {
    if (typeof o.id !== 'string' || typeof o.tile !== 'string' || !isCell(o.at) || !Object.values(o.seasonAt ?? {}).every(isCell)) errors.push(`${scene.name}: peça inválida (${String(o.id)})`);
    for (const k of Object.keys(o)) if (!PIECE_KEYS.has(k)) errors.push(`${scene.name}: a peça ${o.id} tem um campo desconhecido ("${k}")`);
    const old = before.objects.find((x) => x.id === o.id);
    if (old && old.tile !== o.tile) errors.push(`${scene.name}: a peça ${o.id} não pode trocar de desenho`);
    if (!old && !isYard(scene) && !/^obj\.[a-z0-9_]+$/.test(o.id)) errors.push(`${scene.name}: id inválido "${o.id}"`);
  }
  for (const l of doc.lights) if (!l.of && !before.lights.some((x) => same(x, l))) errors.push(`${scene.name}: luz solta nova ou mudada`);
  const plain = (d: SceneDoc) => d.interactions.map(({ at: _, ...rest }) => rest);
  if (!same(plain(doc), plain(before))) errors.push(`${scene.name}: os pontos de interação só podem mudar de lugar`);
  const fixed = (d: SceneDoc) => (d.signs ?? []).map(({ at: _, ...rest }) => rest);
  if (!same(fixed(doc), fixed(before)) || !(doc.signs ?? []).every((s) => isCell(s.at))) errors.push(`${scene.name}: os letreiros só podem mudar de lugar`);
  if (!before.layers !== !doc.layers || !before.legend !== !doc.legend) return [...errors, `${scene.name}: pedido sem o chão e as paredes`];
  if (doc.layers && doc.legend) {
    const rows = Object.values(doc.layers);
    if (!same(Object.keys(doc.layers).sort(), Object.keys(before.layers!).sort()) || !rows.every((l) => Array.isArray(l) && l.every((r) => typeof r === 'string'))) errors.push(`${scene.name}: camadas inválidas`);
    // As letras das superfícies e dos cômodos do café têm outros usos: ficam como estão. As outras são só da pintura.
    const fixed = new Set([...roomLetters(raw), ...(raw.maps.find((m) => m.id === scene.map)?.surfaces ?? []).map((x) => x.legend)]);
    for (const [k, t] of Object.entries(before.legend!)) if (fixed.has(k) && doc.legend[k] !== t) errors.push(`${scene.name}: a letra "${k}" da legenda não pode mudar`);
    if (!Object.values(doc.legend).every((t) => typeof t === 'string')) errors.push(`${scene.name}: legenda inválida`);
  }
  return errors;
}

/** O texto novo de um arquivo com a cena editada. */
export function patchScene(text: string, scene: SceneInfo, doc: SceneDoc): string {
  if (isYard(scene)) {
    const index = (JSON.parse(text) as { rooms: { id: string }[] }).rooms.findIndex((r) => r.id === scene.room);
    return patchArray(text, ['rooms', index, 'placeItems'], placeItems(doc), byKey('item'));
  }
  const map = JSON.parse(text) as { lights?: unknown[]; interactions?: unknown[]; signs?: unknown[] };
  let out = patchArray(text, ['objects'], doc.objects, byId);
  if (map.lights) out = patchArray(out, ['lights'], doc.lights, byKey('of'));
  if (map.signs && doc.signs) out = patchArray(out, ['signs'], doc.signs, byId);
  if (map.interactions) out = patchArray(out, ['interactions'], doc.interactions, byId);
  if (doc.legend) out = patchFields(out, ['legend'], doc.legend);
  for (const [name, rows] of Object.entries(doc.layers ?? {})) if (rows) out = patchRows(out, ['layers', name], rows);
  return out;
}

/** Valida tudo (o conteúdo inteiro, em todas as estações) e só então grava. */
export function save(scenes: SavedScene[], files: Files = disk, raw = readRawContent()): SaveResult {
  const errors: string[] = [];
  const conflict: string[] = [];
  const docs = new Map<string, SceneDoc>();
  const writes: { file: string; text: string }[] = [];
  for (const s of scenes) {
    const scene = SCENES.find((x) => x.id === s.id);
    if (!scene) return { ok: false, errors: [`Cena desconhecida: ${String(s.id)}`] };
    const text = files.read(scene.file);
    if (hashOf(text) !== s.hash) {
      conflict.push(scene.name);
      continue;
    }
    const shape = shapeErrors(raw, scene, s.doc, sceneDoc(raw, scene));
    errors.push(...(shape.length ? shape : sceneErrors(raw, scene, s.doc)));
    if (shape.length) continue;
    docs.set(scene.id, s.doc);
    writes.push({ file: scene.file, text: patchScene(text, scene, s.doc) });
  }
  if (conflict.length) return { ok: false, conflict, errors: [`Mudou no arquivo depois que você abriu: ${conflict.join(', ')}`] };
  if (!errors.length) errors.push(...validateContent(withDocs(raw, docs)));
  if (errors.length) return { ok: false, errors: [...new Set(errors)] };
  for (const w of writes) files.write(w.file, w.text);
  return { ok: true, hashes: hashes(files), files: writes.map((w) => w.file) };
}
