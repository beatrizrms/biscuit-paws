// Livro de receitas (data/recipe_book.json, decisão 397): uma página por receita, em capítulos. A Camila dá o livro
// numa visita ao café; dali em diante toda receita nova já entra no livro. Puro: sem Phaser, DOM ou window.

import type { Condition } from './content';

/** As falas da visita. order: o primeiro pedido dá para fazer; menu: não dá (escolhe outra coisa); wait: sem mesa livre. */
const VISIT_LINES = ['hello', 'helloKnown', 'cafe', 'book', 'order', 'menu', 'wait'] as const;

/** A visita de quem dá o livro: conversa, entrega e vira cliente, sem pressa. */
export interface BookVisit {
  npc: string;
  /** A flag de que já se conhecem, marcada quando o livro chega. */
  met: string;
  when: Condition;
  /** Já se conheciam: cumprimenta sem se apresentar. */
  known: Condition;
  dialogues: Record<(typeof VISIT_LINES)[number], string>;
  order: string[];
}

export interface RecipeBookData {
  schemaVersion: number;
  /** Quantas vezes servida para ganhar o carimbo de patinha. */
  stampAt: number;
  /** Receita -> quem ensina na história. */
  teachers: Record<string, string>;
  /** O livro na mochila (items.json). */
  item: string;
  visit: BookVisit;
  chapters: { id: string; name: string; recipes: string[] }[];
}

export interface RecipeBookState {
  /** O dia em que ganhou o livro (null: ainda não tem). */
  startedOn: number | null;
}

export function newRecipeBook(): RecipeBookState {
  return { startedOn: null };
}

export function normalizeRecipeBook(raw: unknown): RecipeBookState {
  const day = (raw as Partial<RecipeBookState> | null | undefined)?.startedOn;
  return { startedOn: Number.isInteger(day) && day! >= 0 ? day! : null };
}

/** Uma página. Receita que falta: known false (a tela deixa em branco, sem dizer qual é). */
export interface BookPage {
  recipeId: string;
  known: boolean;
  /** O dia em que aprendeu (null: save antigo, sem o dia). */
  day: number | null;
  /** NPC que ensinou, quando foi um vizinho. */
  taughtBy: string | null;
  served: number;
  stamped: boolean;
  /** Vizinhos que amam (só gostos já descobertos). */
  lovedBy: string[];
}

export interface BookView {
  known: number;
  total: number;
  chapters: { id: string; name: string; known: number; pages: BookPage[] }[];
}

/** Cada receita do cardápio num capítulo só; professores que existem. */
export function validateRecipeBook(data: RecipeBookData, recipes: readonly { id: string; special?: boolean }[], npcs: ReadonlySet<string>, refs: { items: ReadonlySet<string>; dialogues: ReadonlySet<string> }): string[] {
  const errors: string[] = [];
  const normal = new Set(recipes.filter((r) => !r.special).map((r) => r.id));
  const seen = new Set<string>();
  for (const c of data.chapters) {
    for (const id of c.recipes) {
      if (!normal.has(id)) errors.push(`recipe_book: capítulo "${c.id}" com receita que não existe (ou especial) "${id}"`);
      if (seen.has(id)) errors.push(`recipe_book: receita repetida "${id}"`);
      seen.add(id);
    }
  }
  for (const id of normal) if (!seen.has(id)) errors.push(`recipe_book: receita sem capítulo "${id}"`);
  for (const [id, npc] of Object.entries(data.teachers)) if (!normal.has(id) || !npcs.has(npc)) errors.push(`recipe_book: teachers "${id}" -> "${npc}" não existe`);
  if (!(data.stampAt > 0)) errors.push('recipe_book: stampAt precisa ser maior que 0');
  if (!refs.items.has(data.item)) errors.push(`recipe_book: item inexistente "${data.item}"`);
  const v = data.visit;
  if (!npcs.has(v.npc)) errors.push(`recipe_book: visit com NPC inexistente "${v.npc}"`);
  for (const k of VISIT_LINES) if (!refs.dialogues.has(v.dialogues[k])) errors.push(`recipe_book: visit.dialogues.${k}: fala inexistente "${v.dialogues[k]}"`);
  if (v.order.length === 0) errors.push('recipe_book: visit.order vazio');
  for (const id of v.order) if (!normal.has(id)) errors.push(`recipe_book: visit.order com receita inexistente "${id}"`);
  return errors;
}
