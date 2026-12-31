// Palavras-chave do subconsciente (data/glossary.json): acha, no texto de uma meta, as palavras que abrem uma
// explicação. Puro: o desenho (o destaque e a janelinha) é do src/game/ui/GameUi.ts.

export interface GlossaryTerm {
  id: string;
  title: string;
  text: string;
  /** Trechos que ligam a palavra; os colchetes marcam a parte destacada ("[Monte] a vitrine"). */
  match: string[];
}

export interface Glossary {
  schemaVersion: number;
  maxPerLine: number;
  terms: GlossaryTerm[];
}

/** Um pedaço do texto; com `term`, é palavra-chave. */
export interface GlossaryPart {
  text: string;
  term?: string;
}

const LETTER = /[\p{L}\p{N}]/u;

/** O trecho sem os colchetes, e onde fica a parte destacada dentro dele. */
function parsePattern(pattern: string): { phrase: string; from: number; to: number } {
  const open = pattern.indexOf('[');
  const close = pattern.indexOf(']');
  if (open < 0) return { phrase: pattern.toLowerCase(), from: 0, to: pattern.length };
  return { phrase: pattern.replace(/[[\]]/g, '').toLowerCase(), from: open, to: close - 1 };
}

/** Onde o trecho aparece como palavra inteira no texto (em minúsculas). */
function positions(lower: string, phrase: string): number[] {
  const out: number[] = [];
  for (let i = lower.indexOf(phrase); i >= 0; i = lower.indexOf(phrase, i + 1)) {
    if (!LETTER.test(lower[i - 1] ?? ' ') && !LETTER.test(lower[i + phrase.length] ?? ' ')) out.push(i);
  }
  return out;
}

/**
 * Divide o texto em pedaços, com as palavras-chave marcadas: cada termo uma vez, até maxPerLine, da esquerda para a
 * direita. `names`: nomes escolhidos no jogo (os gatos), que nunca viram palavra-chave (um gato chamado "Areia").
 */
export function glossaryParts(glossary: Glossary, text: string, names: readonly string[] = []): GlossaryPart[] {
  const lower = text.toLowerCase();
  const taken: [number, number][] = names
    .filter((n) => n.length > 0)
    .flatMap((n) => positions(text, n).map((i): [number, number] => [i, i + n.length]));
  const free = (from: number, to: number) => taken.every(([a, b]) => to <= a || from >= b);
  const hits: { from: number; to: number; term: string }[] = [];
  for (const term of glossary.terms) {
    const found = term.match
      .flatMap((m) => {
        const p = parsePattern(m);
        return positions(lower, p.phrase).map((i) => ({ from: i + p.from, to: i + p.to, term: term.id }));
      })
      .filter((h) => free(h.from, h.to))
      .sort((a, b) => a.from - b.from)[0];
    if (!found) continue;
    taken.push([found.from, found.to]);
    hits.push(found);
  }
  hits.sort((a, b) => a.from - b.from);
  const out: GlossaryPart[] = [];
  let at = 0;
  for (const h of hits.slice(0, glossary.maxPerLine)) {
    if (h.from > at) out.push({ text: text.slice(at, h.from) });
    out.push({ text: text.slice(h.from, h.to), term: h.term });
    at = h.to;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** Os problemas do arquivo (vazio = tudo certo). `mention`: acusa tecla ou caminho de menu no texto (content.ts). */
export function validateGlossary(glossary: Glossary, mention: (text: string) => string | null): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const phrases = new Set<string>();
  if (glossary.maxPerLine < 1) errors.push('glossary: maxPerLine deve ser pelo menos 1');
  for (const t of glossary.terms) {
    const where = `glossary "${t.id}"`;
    if (!t.id.startsWith('term.')) errors.push(`${where}: id deve começar com "term."`);
    if (ids.has(t.id)) errors.push(`${where}: id repetido`);
    ids.add(t.id);
    if (!t.title || !t.text) errors.push(`${where}: falta título ou explicação`);
    const hit = mention(t.text);
    if (hit) errors.push(`${where}: a explicação cita controle ou menu ("${hit}")`);
    if (t.match.length === 0) errors.push(`${where}: sem nenhum trecho em match`);
    for (const m of t.match) {
      if (!/^[^[\]]+$|^[^[\]]*\[[^[\]]+\][^[\]]*$/.test(m)) errors.push(`${where}: colchetes errados em "${m}"`);
      if (phrases.has(m.toLowerCase())) errors.push(`${where}: trecho repetido "${m}"`);
      phrases.add(m.toLowerCase());
    }
  }
  return errors;
}
