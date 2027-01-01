// Livro de receitas (decisão 397): duas páginas abertas. Cada capítulo tem o índice dele (as receitas que ela sabe e as que
// faltam, em branco, sem dizer quais) e depois uma página por receita aprendida. Virar a página: setas, LB/RB ou os botões.
// Só desenha: as páginas vêm do núcleo (session.recipeBook, src/core/recipeBook.ts).
import type { BookPage, BookView } from '../../core/recipeBook';
import type { GameSession } from '../../core/session';
import { content, uiText } from '../content';
import { services } from '../services';
import { padNav } from '../padNav';
import { byInput } from '../touch';
import { iconHtml } from './ShopPanel';
import { seasonLabel } from './StatsApp';
import { keyHintHtml } from './keyHint';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Uma abertura do livro: o índice do capítulo (recipe null) ou a página de uma receita. */
interface Spread {
  chapter: number;
  recipe: string | null;
}

export class RecipeBookPanel {
  private el: HTMLElement;
  private open = false;
  /** Onde ela parou: o livro abre no mesmo lugar. */
  private at: Spread = { chapter: 0, recipe: null };
  private writing = false;
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
    e.preventDefault();
    this.turn(e.code === 'ArrowRight' ? 1 : -1);
  };

  constructor(root: HTMLElement, private session: GameSession, private onChange: () => void) {
    this.el = document.createElement('section');
    this.el.className = 'panel catalog recipe-book';
    this.el.setAttribute('aria-label', uiText.recipeBook.title);
    root.appendChild(this.el);
  }

  isOpen(): boolean {
    return this.open;
  }

  show(recipeId?: string, writing = false): void {
    const chapter = recipeId ? content.recipeBook.chapters.findIndex((c) => c.recipes.includes(recipeId)) : -1;
    if (chapter >= 0) this.at = { chapter, recipe: recipeId! };
    this.writing = writing;
    if (!this.open) window.addEventListener('keydown', this.onKey);
    this.open = true;
    this.render();
    this.el.classList.add('open');
    this.onChange();
  }

  close(): void {
    if (!this.open) return;
    window.removeEventListener('keydown', this.onKey);
    this.open = false;
    this.el.classList.remove('open');
    this.onChange();
  }

  /** As aberturas do livro, em ordem. */
  private spreads(book: BookView): Spread[] {
    return book.chapters.flatMap((c, chapter) => [{ chapter, recipe: null }, ...c.pages.filter((p) => p.known).map((p) => ({ chapter, recipe: p.recipeId }))]);
  }

  private turn(step: 1 | -1): void {
    const all = this.spreads(this.session.recipeBook());
    const i = all.findIndex((s) => s.chapter === this.at.chapter && s.recipe === this.at.recipe);
    const next = all[i + step];
    if (next) this.go(next, step);
  }

  /** `step`: para que lado a folha vira; sem ele, pela ordem das aberturas. */
  private go(to: Spread, step?: 1 | -1): void {
    const all = this.spreads(this.session.recipeBook());
    const place = (s: Spread) => all.findIndex((x) => x.chapter === s.chapter && x.recipe === s.recipe);
    const dir = step ?? Math.sign(place(to) - place(this.at));
    const old = this.el.querySelector<HTMLElement>('.rb-pages');
    this.at = to;
    this.writing = false;
    // PLACEHOLDER(som): o papel virando ainda não tem som próprio.
    services().audio.sfx('menu_open');
    this.render();
    if (old && dir) this.flip(old, dir > 0);
  }

  /**
   * A folha virando: por cima das páginas novas (já prontas, o controle não espera), a página velha que ainda
   * aparece e a folha, com a página velha na frente e a nova no verso. Virar de novo no meio troca a folha.
   */
  private flip(old: HTMLElement, forward: boolean): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const now = this.el.querySelector<HTMLElement>('.rb-pages')!;
    const copy = (from: HTMLElement, side: 'left' | 'right') => {
      const page = from.querySelector(`:scope > .rb-page.${side}`)!.cloneNode(true) as HTMLElement;
      page.querySelectorAll('button').forEach((b) => {
        for (const a of [...b.attributes]) if (a.name.startsWith('data-')) b.removeAttribute(a.name);
        b.disabled = true;
      });
      return page;
    };
    const layer = document.createElement('div');
    layer.className = `rb-flip ${forward ? 'next' : 'prev'}`;
    layer.setAttribute('aria-hidden', 'true');
    const leaf = document.createElement('div');
    leaf.className = 'rb-leaf';
    leaf.append(copy(old, forward ? 'right' : 'left'), copy(now, forward ? 'left' : 'right'));
    layer.append(copy(old, forward ? 'left' : 'right'), leaf);
    leaf.addEventListener('animationend', () => layer.remove());
    now.appendChild(layer);
  }

  private render(): void {
    const t = uiText.recipeBook;
    const book = this.session.recipeBook();
    const all = this.spreads(book);
    const i = Math.max(0, all.findIndex((s) => s.chapter === this.at.chapter && s.recipe === this.at.recipe));
    const at = (this.at = all[i]!);
    const page = at.recipe ? book.chapters[at.chapter]!.pages.find((p) => p.recipeId === at.recipe)! : null;
    const arrow = (step: 1 | -1) => `<button class="rb-turn" tabindex="-1" data-step="${step}" data-bumper="${step}"${all[i + step] ? '' : ' disabled'}>${step > 0 ? '›' : '‹'}</button>`;
    this.el.innerHTML = `<div class="rb-pages${this.writing ? ' writing' : ''}">
        <div class="rb-page left">${page ? this.coverHtml(page) : this.chaptersHtml(book)}</div>
        <div class="rb-page right">${page ? this.recipeHtml(page) : this.listHtml(book)}</div>
      </div>
      <div class="rb-nav">${page ? `<button class="menu-btn small tertiary p-back">${esc(t.index)}</button>` : ''}
        <span class="rb-hint">${keyHintHtml(byInput(t.hint, '', t.hintPad))}</span>
        <span class="rb-steps">${arrow(-1)}<span class="rb-num" role="button" tabindex="0" data-cycle${page ? ' data-pad-first' : ''}>${i + 1} / ${all.length}</span>${arrow(1)}</span><button class="menu-btn small tertiary close">${esc(t.close)}</button></div>`;
    this.el.querySelector('.close')!.addEventListener('click', () => this.close());
    this.el.querySelector('.p-back')?.addEventListener('click', () => {
      // De volta ao índice: o destaque do controle fica na receita que ela estava lendo.
      const from = this.at.recipe;
      this.go({ chapter: this.at.chapter, recipe: null });
      const row = this.el.querySelector<HTMLElement>(`[data-recipe="${from}"]`);
      if (row) padNav.focus(row);
    });
    this.el.querySelector('.rb-num')!.addEventListener('click', () => this.turn(1));
    this.el.querySelectorAll<HTMLElement>('[data-step]').forEach((b) => b.addEventListener('click', () => this.turn(Number(b.dataset.step) as 1 | -1)));
    this.el.querySelectorAll<HTMLElement>('[data-chapter]').forEach((b) => b.addEventListener('click', () => this.go({ chapter: Number(b.dataset.chapter), recipe: null })));
    this.el.querySelectorAll<HTMLElement>('[data-recipe]').forEach((b) => b.addEventListener('click', () => this.go({ chapter: this.at.chapter, recipe: b.dataset.recipe! })));
  }

  /** Índice, página da esquerda: os capítulos. */
  private chaptersHtml(book: BookView): string {
    const t = uiText.recipeBook;
    const count = (n: number, total: number) => t.count.replace('{n}', String(n)).replace('{total}', String(total));
    return `<h2>${esc(t.title)}</h2><p class="rb-total">${esc(t.total.replace('{n}', String(book.known)).replace('{total}', String(book.total)))}</p>
      <div class="rb-chapters">${book.chapters.map((c, i) => `<button data-chapter="${i}" class="${i === this.at.chapter ? 'on' : ''}"><span>${esc(c.name)}</span><i>${esc(count(c.known, c.pages.length))}</i></button>`).join('')}</div>`;
  }

  /** Índice, página da direita: as receitas do capítulo; as que faltam, só a linha em branco. */
  private listHtml(book: BookView): string {
    const c = book.chapters[this.at.chapter]!;
    const first = c.pages.find((p) => p.known);
    const row = (p: BookPage) => {
      if (!p.known) return `<span class="rb-row blank"><b>${esc(uiText.recipeBook.unknown)}</b><i></i></span>`;
      const r = content.recipes[p.recipeId]!;
      return `<button class="rb-row" data-recipe="${p.recipeId}"${p === first ? ' data-pad-first' : ''}>${iconHtml(r.icon, 16)}<span>${esc(r.name)}</span></button>`;
    };
    return `<h3>${esc(c.name)}</h3><div class="rb-list">${c.pages.map(row).join('')}</div>`;
  }

  /** Receita, página da esquerda: o desenho, o nome, quantas vezes foi servida e como ela aprendeu. */
  private coverHtml(p: BookPage): string {
    const t = uiText.recipeBook;
    const r = content.recipes[p.recipeId]!;
    const teacher = p.taughtBy ? content.npcs[p.taughtBy]?.name : undefined;
    const learned = teacher ? (p.day !== null ? t.learnedOnWith : t.learnedWith) : p.day !== null ? t.learnedOn : '';
    const served = p.served === 0 ? t.served.none : p.served === 1 ? t.served.one : t.served.many.replace('{n}', p.served.toLocaleString('pt-BR'));
    return `<div class="rb-photo">${iconHtml(r.icon, 96)}</div><h2 class="rb-ink">${esc(r.name)}</h2>
      <p class="rb-ink">${esc(served)}</p>${learned ? `<p class="rb-ink">${esc(learned.replace('{day}', String(p.day)).replace('{name}', teacher ?? ''))}</p>` : ''}
      ${p.stamped ? '<span class="rb-stamp"></span>' : ''}`;
  }

  /** Receita, página da direita: ingredientes, preparo, preço, época e quem ama (o que ela já descobriu). */
  private recipeHtml(p: BookPage): string {
    const t = uiText.recipeBook;
    const r = content.recipes[p.recipeId]!;
    const item = (id: string, n: number) => `<li>${iconHtml(content.items[id]?.icon, 16)}<span>${esc(content.items[id]?.name ?? id)}</span>${n > 1 ? `<i>×${n}</i>` : ''}</li>`;
    const steps = r.steps.map((s) => `<li><span>${esc(content.service.equipment[s.equipment]?.name ?? s.equipment)}</span><i>${esc(t.minutes.replace('{n}', String(s.minutes)))}</i></li>`);
    const loved = p.lovedBy.map((npc) => content.npcs[npc]?.name).filter((n): n is string => !!n);
    const fact = (label: string, value: string) => `<p class="rb-fact"><b>${esc(label)}</b><span>${value}</span></p>`;
    return `<h3>${esc(t.ingredients)}${r.batch ? ` <small>${esc(t.makes.replace('{n}', String(r.batch.yields)))}</small>` : ''}</h3><ul>${Object.entries(r.ingredients).map(([id, n]) => item(id, n)).join('')}</ul>
      <h3>${esc(t.how)}</h3><ul>${steps.join('')}</ul>
      <div class="rb-facts">${fact(t.price, `<img class="coin-img" src="assets/ui/hud/ui_coin_32.png" alt="" />${this.session.service.priceOf(r.id).toLocaleString('pt-BR')}`)}
      ${fact(t.when, esc(seasonLabel(r) || t.allYear))}${loved.length ? fact(t.lovedBy, esc(loved.join(', '))) : ''}</div>`;
  }
}
