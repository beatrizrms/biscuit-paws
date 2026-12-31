import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { controlMention } from '../../src/core/content';
import { glossaryParts, validateGlossary, type Glossary } from '../../src/core/glossary';
import { rawContent } from './content';

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, 'utf8'));
const glossary = read('glossary') as Glossary;
/** O texto com as palavras-chave entre colchetes. */
const marked = (text: string, names: string[] = []) => glossaryParts(glossary, text, names).map((p) => (p.term ? `[${p.text}]` : p.text)).join('');
const terms = (text: string) => glossaryParts(glossary, text).flatMap((p) => p.term ?? []);

/** Todos os textos que aparecem no subconsciente. */
function goalTexts(): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => (typeof v === 'string' ? out.push(v) : v && typeof v === 'object' && Object.values(v).forEach(walk));
  const raw = rawContent();
  for (const b of raw.story.beats) for (const s of b.goal?.steps ?? []) out.push(s.text);
  const ui = read('ui_text');
  walk(ui.chores);
  walk(ui.arrivals.goal);
  walk(ui.service.blocked);
  out.push(ui.goals.menuFirst, ui.goals.recipeGoal);
  for (const j of raw.jobs.jobs) for (const s of j.steps) out.push(s.text);
  for (const s of read('festive').secretSanta.prep.steps) out.push(s.text);
  return out;
}

describe('palavras-chave do subconsciente', () => {
  it('o arquivo é válido, e o validador acusa os erros', () => {
    expect(validateGlossary(glossary, controlMention)).toEqual([]);
    const bad: Glossary = { schemaVersion: 1, maxPerLine: 2, terms: [
      { id: 'term.a', title: 'A', text: 'Abra a aba Pet.', match: ['[a'] },
      { id: 'term.a', title: '', text: 'ok', match: [] },
    ] };
    expect(validateGlossary(bad, controlMention)).toHaveLength(5);
  });

  it('destaca só a palavra, com a explicação certa', () => {
    expect(marked('Faça os reparos internos com o Tião')).toBe('Faça os [reparos] internos com o Tião');
    expect(marked('Encomende a lousa do café')).toBe('[Encomende] a lousa do café');
    expect(marked('Varra o cocô e troque a areia')).toBe('[Varra] o cocô e troque a [areia]');
    expect(terms('Monte a vitrine no café')).toEqual(['term.assemble']);
    expect(terms('Monte o cardápio')).toEqual(['term.menu']);
    expect(marked('Convide 3 amigos')).toBe('[Convide] 3 amigos');
    expect(terms('Encomende uma tigela de ração')).toEqual(['term.order']);
  });

  it('palavra inteira, no máximo duas por linha e nunca o nome de um gato', () => {
    expect(terms('Trabalhosa')).toEqual([]);
    expect(terms('Varra, encomende, atenda e decore')).toHaveLength(2);
    expect(marked('Brinque com Cardápio', ['Cardápio'])).toBe('[Brinque] com Cardápio');
    expect(marked('Alimente CED', ['CED'])).toBe('Alimente CED');
  });

  it('não entrega o que é para procurar', () => {
    for (const t of ['Ache a chave do cadeado', 'Procure a clínica veterinária da vila', 'Siga a pista do gato']) expect(terms(t)).toEqual([]);
  });

  it('todo termo aparece em algum texto do jogo', () => {
    const used = new Set(goalTexts().flatMap(terms));
    expect(glossary.terms.map((t) => t.id).filter((id) => !used.has(id))).toEqual([]);
  });

  it('"Encomende" é o que só vem pelo celular: nenhuma meta manda comprar tigela, caixa de areia ou caminha', () => {
    expect(goalTexts().filter((t) => /compre uma (tigela|caixa|caminha)/i.test(t))).toEqual([]);
  });

  it('os números das explicações são os do jogo', () => {
    const text = (id: string) => glossary.terms.find((t) => t.id === id)!.text;
    const d = read('delivery');
    expect([d.minutes, d.from, d.until]).toEqual([60, '09:00', '18:00']);
    expect(text('term.order')).toContain('1 hora, das 9h às 18h');
    const street = JSON.stringify(read('maps/street'));
    expect(text('term.buy')).toContain('das 7h às 20h');
    expect(street).toMatch(/"(from|open|opens)":"07:00","(to|until|close|closes)":"20:00"/);
    expect(text('term.clinic')).toContain('das 9h às 18h');
    expect(street).toMatch(/"(from|open|opens)":"09:00","(to|until|close|closes)":"18:00"/);
    expect(read('jobs').maxActive).toBe(1);
  });
});
