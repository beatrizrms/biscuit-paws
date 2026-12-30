// Troca pedaços de um JSON escrito à mão sem mexer no resto: cada lista muda só nos elementos editados, e cada elemento
// só nos campos que mudaram. Os mapas têm formatos diferentes (uma peça por linha, tudo aberto, sem espaços), e o que é
// novo copia o formato dos vizinhos.

type Json = unknown;
type Style = 'compact' | 'spaced' | 'open';
interface Span { start: number; end: number }

export const same = (a: Json, b: Json): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a).filter((k) => (a as Record<string, Json>)[k] !== undefined);
  const kb = Object.keys(b).filter((k) => (b as Record<string, Json>)[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => same((a as Record<string, Json>)[k], (b as Record<string, Json>)[k]));
};

const skip = (t: string, i: number) => {
  while (/\s/.test(t[i] ?? '')) i++;
  return i;
};

/** Onde termina o valor que começa em `i`. */
function valueEnd(t: string, i: number): number {
  if (t[i] === '"') {
    for (i++; t[i] !== '"'; i++) if (t[i] === '\\') i++;
    return i + 1;
  }
  if (t[i] !== '{' && t[i] !== '[') {
    while (i < t.length && !/[\s,\]}]/.test(t[i]!)) i++;
    return i;
  }
  let depth = 0;
  for (; i < t.length; i++) {
    if (t[i] === '"') i = valueEnd(t, i) - 1;
    else if (t[i] === '{' || t[i] === '[') depth++;
    else if ((t[i] === '}' || t[i] === ']') && --depth === 0) return i + 1;
  }
  throw new Error('JSON sem fim');
}

function elements(t: string, arr: Span): Span[] {
  const out: Span[] = [];
  let i = skip(t, arr.start + 1);
  while (t[i] !== ']') {
    const end = valueEnd(t, i);
    out.push({ start: i, end });
    i = skip(t, end);
    if (t[i] === ',') i = skip(t, i + 1);
  }
  return out;
}

function members(t: string, obj: Span): { key: string; start: number; value: Span }[] {
  const out: { key: string; start: number; value: Span }[] = [];
  let i = skip(t, obj.start + 1);
  while (t[i] !== '}') {
    const start = i;
    const keyEnd = valueEnd(t, i);
    const from = skip(t, skip(t, keyEnd) + 1);
    const value = { start: from, end: valueEnd(t, from) };
    out.push({ key: JSON.parse(t.slice(start, keyEnd)) as string, start, value });
    i = skip(t, value.end);
    if (t[i] === ',') i = skip(t, i + 1);
  }
  return out;
}

function find(t: string, path: (string | number)[]): Span | undefined {
  let at: Span = { start: skip(t, 0), end: t.length };
  for (const p of path) {
    const next = typeof p === 'number' ? elements(t, at)[p] : members(t, at).find((m) => m.key === p)?.value;
    if (!next) return undefined;
    at = next;
  }
  return at;
}

const styleOf = (raw: string): Style => (raw.includes('\n') ? 'open' : /[:,]\s|^\{\s/.test(raw.replace(/"(\\.|[^"\\])*"/g, '""')) ? 'spaced' : 'compact');

function write(v: Json, style: Style, indent: string): string {
  if (style === 'compact') return JSON.stringify(v);
  if (style === 'open') return JSON.stringify(v, null, 2).replace(/\n/g, `\n${indent}`);
  if (Array.isArray(v)) return `[${v.map((x) => write(x, style, indent)).join(', ')}]`;
  if (v && typeof v === 'object') {
    const parts = Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${JSON.stringify(k)}: ${write(x, style, indent)}`);
    return parts.length ? `{ ${parts.join(', ')} }` : '{}';
  }
  return JSON.stringify(v);
}

/** O recuo da linha onde está a posição `i`. */
const indentAt = (t: string, i: number) => /^[ \t]*/.exec(t.slice(t.lastIndexOf('\n', i - 1) + 1))![0];

/** O objeto `raw` com os campos de `next`: mexe só no que mudou. */
function patchObject(raw: string, next: Record<string, Json>, indent: string): string {
  const style = styleOf(raw);
  const old = JSON.parse(raw) as Record<string, Json>;
  const own = members(raw, { start: 0, end: raw.length });
  const kept = own.filter((m) => next[m.key] !== undefined);
  const parts = kept.map((m) => {
    const key = raw.slice(m.start, m.value.start);
    const was = raw.slice(m.value.start, m.value.end);
    return key + (same(old[m.key], next[m.key]) ? was : write(next[m.key], was.startsWith('[') || was.startsWith('{') ? styleOfValue(was, style) : style, `${indent}  `));
  });
  for (const [k, v] of Object.entries(next)) {
    if (v === undefined || own.some((m) => m.key === k)) continue;
    parts.push(`${JSON.stringify(k)}:${style === 'compact' ? '' : ' '}${write(v, style, `${indent}  `)}`);
  }
  if (style === 'open') return `{\n${parts.map((p) => `${indent}  ${p}`).join(',\n')}\n${indent}}`;
  return style === 'spaced' ? `{ ${parts.join(', ')} }` : `{${parts.join(',')}}`;
}

/** `[1, 2]` numa peça aberta continua numa linha; `[1,2]` numa peça com espaços ganha o espaço. */
const styleOfValue = (was: string, around: Style): Style => (was.includes('\n') ? 'open' : around === 'compact' ? 'compact' : 'spaced');

/**
 * O texto com a lista em `path` trocada por `next`. `match`: qual elemento antigo é este (o índice, ou -1 se é novo);
 * sem achar, o elemento é escrito no formato do último da lista.
 */
export function patchArray(text: string, path: (string | number)[], next: readonly Json[], match: (item: Json, old: readonly Json[], used: ReadonlySet<number>) => number): string {
  const span = find(text, path);
  if (!span || text[span.start] !== '[') throw new Error(`"${path.join('.')}" não é uma lista do arquivo`);
  const spans = elements(text, span);
  const old = spans.map((s) => JSON.parse(text.slice(s.start, s.end)) as Json);
  if (same(old, next)) return text;
  const outer = indentAt(text, span.start);
  const inner = spans[0] && text.slice(span.start, spans[0].start).includes('\n') ? indentAt(text, spans[0].start) : `${outer}  `;
  const leadOf = (i: number) => {
    const from = i === 0 ? span.start + 1 : text.indexOf(',', spans[i - 1]!.end) + 1;
    return text.slice(from, spans[i]!.start);
  };
  const last = spans.length - 1;
  const lastRaw = last >= 0 ? text.slice(spans[last]!.start, spans[last]!.end) : '';
  const used = new Set<number>();
  const parts = next.map((item) => {
    const i = match(item, old, used);
    if (i < 0) return (last >= 0 ? leadOf(last) : `\n${inner}`) + write(item, last >= 0 ? styleOf(lastRaw) : 'spaced', inner);
    used.add(i);
    const raw = text.slice(spans[i]!.start, spans[i]!.end);
    return leadOf(i) + (same(old[i], item) ? raw : patchObject(raw, item as Record<string, Json>, inner));
  });
  const tail = last >= 0 ? text.slice(spans[last]!.end, span.end - 1) : `\n${outer}`;
  const out = text.slice(0, span.start) + (parts.length ? `[${parts.join(',')}${tail}]` : '[]') + text.slice(span.end);
  if (!same(parseAt(out, path), next)) throw new Error(`"${path.join('.')}": o texto novo não bate com a edição`);
  return out;
}

/** O texto com as linhas de texto (as camadas do mapa) trocadas: mesmo número de linhas, só mudam as pintadas. */
export function patchRows(text: string, path: (string | number)[], next: readonly string[]): string {
  const span = find(text, path);
  const spans = span && elements(text, span);
  if (!spans || spans.length !== next.length) throw new Error(`"${path.join('.')}" tem outro número de linhas no arquivo`);
  let out = text;
  for (let i = spans.length - 1; i >= 0; i--) out = out.slice(0, spans[i]!.start) + JSON.stringify(next[i]) + out.slice(spans[i]!.end);
  return out;
}

/** O texto com os campos de um objeto simples (a legenda do mapa) trocados: os que não mudaram ficam como estão. */
export function patchFields(text: string, path: (string | number)[], next: Record<string, Json>): string {
  const span = find(text, path);
  if (!span || text[span.start] !== '{') throw new Error(`"${path.join('.')}" não é um objeto do arquivo`);
  const was = text.slice(span.start, span.end);
  if (same(JSON.parse(was), next)) return text;
  return text.slice(0, span.start) + patchObject(was, next, indentAt(text, span.start)) + text.slice(span.end);
}

function parseAt(text: string, path: (string | number)[]): Json {
  let v = JSON.parse(text) as Json;
  for (const p of path) v = (v as Record<string | number, Json>)[p];
  return v;
}

/** Acha pelo id. */
export const byId = (item: Json, old: readonly Json[]) => old.findIndex((o) => (o as { id?: string }).id === (item as { id?: string }).id);

/** Sem id (luzes, árvores do quintal): primeiro o igual; depois o próximo do mesmo dono (`key`). */
export const byKey = (key: string) => (item: Json, old: readonly Json[], used: ReadonlySet<number>) => {
  const exact = old.findIndex((o, i) => !used.has(i) && same(o, item));
  if (exact >= 0) return exact;
  const k = (item as Record<string, Json>)[key];
  return k === undefined ? -1 : old.findIndex((o, i) => !used.has(i) && (o as Record<string, Json>)[key] === k);
};
