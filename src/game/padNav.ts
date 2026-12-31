// Janelas com o controle de videogame: um destaque verde anda pelo que dá para clicar na janela de cima (Market,
// mochila, cardápio, celular, metas abertas, caixas de escolha) e vai para o mais perto na direção apertada; o A
// clica nele. Não precisa de nada nas janelas: vale o que já é botão ou tem a mãozinha do mouse (cursor: pointer).

import { isTextField, openPadKeyboard } from './ui/menu/PadKeyboard';

/** As janelas onde o destaque anda (a de cima é a última na página). */
const LAYERS = '.panel.catalog, .phone-ui, .hud-goals.open, .confirm-layer';
/** Os menus (Home, pausa, criar personagem, saves): o destaque é o próprio foco, para o teclado seguir dali. */
export const MENU_LAYERS = '.menu-home, .menu-layer';
const BASE = '[data-pad-qty], button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
/** Fechar e voltar: nunca o destaque de quando a janela abre. */
const CLOSE = '.close, .p-close, .p-back';
/** Onde o destaque já começa, se der para clicar: o Comprar do caixa do mercado (ShopPanel), o item da mochila (BackpackPanel). */
const FIRST = '[data-act="pay"], [data-pad-first]';

export type Dir = 'up' | 'down' | 'left' | 'right';

function visible(el: HTMLElement): boolean {
  if (el.getClientRects().length === 0) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}

/** A janela de cima aberta agora (só as do seletor, quando há), ou null. */
export function topLayer(only = LAYERS): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(only)].filter(visible);
  return all[all.length - 1] ?? null;
}

/** O que dá para clicar na janela: botões e campos, e o que mostra a mãozinha (o de fora, não os pedaços dele). */
/**
 * Janelas em que só alguns pontos valem para o destaque (o resto também tem a mãozinha, mas não é botão): nas metas
 * abertas, o X de fechar e o "Esperar" (o título inteiro fecha no clique, mas destacado parecia um campo).
 */
const ONLY: [layer: string, targets: string][] = [['.hud-goals', 'h2 .toggle, button:not([disabled])']];

function targets(layer: HTMLElement): HTMLElement[] {
  const only = ONLY.find(([l]) => layer.matches(l))?.[1];
  if (only) return [...layer.querySelectorAll<HTMLElement>(only)].filter(visible);
  const out: HTMLElement[] = [];
  for (const el of layer.querySelectorAll<HTMLElement>('*')) {
    // O − e o + de um item: o destaque fica no item inteiro (data-pad-qty) e os lados mudam a quantidade.
    if (el.matches('[data-pad-skip]')) continue;
    const item = el.closest('[data-pad-qty]');
    if (item && item !== el) continue;
    if (el.matches('[tabindex="-1"]')) continue; // as setinhas do criador: o valor entre elas já troca para os lados
    if (el.matches(BASE)) {
      if (!(el as HTMLButtonElement).disabled && visible(el)) out.push(el);
      continue;
    }
    if (el.closest('button')) continue;
    if (getComputedStyle(el).cursor !== 'pointer') continue;
    const parent = el.parentElement;
    if (parent && parent !== layer && getComputedStyle(parent).cursor === 'pointer') continue;
    if (visible(el)) out.push(el);
  }
  return out;
}

/** A área que rola dentro da janela (a maior), ou null. */
function scroller(layer: HTMLElement): HTMLElement | null {
  let best: HTMLElement | null = null;
  for (const el of [layer, ...layer.querySelectorAll<HTMLElement>('*')]) {
    if (el.scrollHeight <= el.clientHeight + 4) continue;
    const y = getComputedStyle(el).overflowY;
    if ((y === 'auto' || y === 'scroll') && (!best || el.clientHeight > best.clientHeight)) best = el;
  }
  return best;
}

/**
 * O elemento está longe da vista da área que rola (mais de meia tela para fora): entre ele e a vista tem texto para
 * ler, então o direcional rola em vez de pular. Logo ali fora (o próximo cartão do Market), pula direto.
 */
function farFromView(el: HTMLElement, sc: HTMLElement): boolean {
  if (!sc.contains(el)) return false;
  const r = el.getBoundingClientRect();
  const v = sc.getBoundingClientRect();
  const out = r.top > v.bottom ? r.top - v.bottom : r.bottom < v.top ? v.top - r.bottom : 0;
  return out > v.height * 0.5;
}

function center(r: DOMRect): { x: number; y: number } {
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

class PadNav {
  private current: HTMLElement | null = null;
  /** Onde o destaque estava (a janela redesenha depois de um clique: o novo fica no mesmo lugar). */
  private lastAt: { x: number; y: number } | null = null;
  /** O item destacado (data-pad-qty): redesenhado com outra quantidade, o destaque volta para ele. */
  private lastItem: string | null = null;
  private layer: HTMLElement | null = null;
  /** As metas embaixo da explicação de uma palavra-chave: ao fechar, o destaque volta para a palavra. */
  private under: { layer: HTMLElement; at: { x: number; y: number } } | null = null;

  /** A cada quadro com o controle: segue a janela de cima e mantém um destaque nela; null tira o destaque. */
  sync(layer: HTMLElement | null): void {
    if (layer !== this.layer) {
      const back = this.under?.layer === layer ? this.under.at : null;
      this.under = layer?.matches('.g-term') && this.layer && this.lastAt ? { layer: this.layer, at: this.lastAt } : null;
      this.layer = layer;
      this.lastAt = back;
      this.lastItem = null;
      this.set(null);
    }
    if (!layer) return;
    // Menus: o destaque segue o foco (a tela escolheu onde começar, ou redesenhou a linha).
    const active = document.activeElement as HTMLElement | null;
    if (layer.matches(MENU_LAYERS) && active && active !== this.current && layer.contains(active) && targets(layer).includes(active)) return this.set(active);
    if (this.current && this.current.isConnected && layer.contains(this.current) && visible(this.current)) return;
    const list = targets(layer);
    if (list.length === 0) return this.set(null);
    const same = this.lastItem !== null ? list.find((el) => el.dataset.padQty === this.lastItem) : undefined;
    this.set(same ?? (this.lastAt ? this.nearest(list, this.lastAt) : list.find((el) => el.matches(FIRST)) ?? list.find((el) => !el.matches(CLOSE)) ?? list[0]!));
  }

  /** Leva o destaque para este elemento (a janela escolheu: o item clicado na mochila põe o destaque nas ações dele). */
  focus(el: HTMLElement): void {
    if (this.layer?.contains(el)) this.set(el);
  }

  /** O direcional: vai para o mais perto naquela direção (o que está mais alinhado ganha). */
  move(dir: Dir): void {
    if (!this.layer || !this.current) return;
    if ((dir === 'left' || dir === 'right') && this.sideways(this.current, dir === 'right' ? 1 : -1)) return;
    if (this.inFlow(this.current) && this.flowMove(dir)) return;
    const at = this.current.getBoundingClientRect();
    const from = center(at);
    const sideways = dir === 'left' || dir === 'right';
    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (const el of targets(this.layer)) {
      if (el === this.current || el.contains(this.current) || this.current.contains(el)) continue;
      const r = el.getBoundingClientRect();
      const to = center(r);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      if (along <= 2) continue;
      // Para os lados, o que está na mesma linha ganha sempre (o botão do lado, e não o campo largo de cima); para cima e
      // para baixo, a mesma coluna vale mais, mas a linha seguinte ganha de um botão distante.
      const inLine = sideways ? r.top < at.bottom - 1 && r.bottom > at.top + 1 : r.left < at.right - 1 && r.right > at.left + 1;
      const score = along + (inLine ? 0.2 : sideways ? 3 : 1) * Math.abs(sideways ? dy : dx) + (sideways && !inLine ? 1e4 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    // Para cima e para baixo, numa janela que rola (as notícias, a cartilha): o que está fora da vista espera a rolagem;
    // sem nada clicável à vista naquela direção, o direcional rola o texto (antes, só dava para ir do voltar ao fechar).
    if (dir === 'up' || dir === 'down') {
      const sc = scroller(this.layer);
      if (sc && (!best || farFromView(best, sc))) {
        const before = sc.scrollTop;
        sc.scrollBy({ top: (dir === 'down' ? 1 : -1) * Math.round(sc.clientHeight * 0.6) });
        // Já no fim (ou no começo): aí sim vai para o que estiver lá.
        if (sc.scrollTop !== before || !best) return;
      }
    }
    if (best) this.set(this.inFlow(best) ? this.rowStart(best) : best);
  }

  private inFlow(el: HTMLElement): boolean {
    return el.closest('[data-pad-flow]') !== null;
  }

  /** Os pontos dos cartões em duas colunas (data-pad-flow), na ordem de leitura; as cores de um item contam como um só. */
  private flowStops(): HTMLElement[] {
    return targets(this.layer!).filter((el) => {
      if (!this.inFlow(el)) return false;
      const group = el.closest('.swatches');
      return !group || el === (group.querySelector('.swatch.on') ?? group.querySelector('button'));
    });
  }

  /**
   * Nos cartões do Market os lados mudam a quantidade, então para cima e para baixo passam por todos, na ordem de
   * leitura. Nas cores (e no Devolver), os lados ficam dentro do mesmo item. false: saiu dos cartões (vale a regra geral).
   */
  private flowMove(dir: Dir): boolean {
    const cur = this.current!;
    if (dir === 'left' || dir === 'right') {
      const row = cur.closest('.swatches');
      const all = row ? [...row.querySelectorAll<HTMLElement>('button')] : [];
      const next = all[all.indexOf(cur) + (dir === 'right' ? 1 : -1)];
      if (next) this.set(next);
      return true;
    }
    const stops = this.flowStops();
    const group = cur.closest('.swatches');
    const i = stops.findIndex((el) => el === cur || (group !== null && el.closest('.swatches') === group));
    const next = stops[i + (dir === 'down' ? 1 : -1)];
    if (i < 0 || !next) return false;
    this.set(next);
    return true;
  }

  /** Entrou nos cartões vindo de fora: começa pelo primeiro da linha. */
  private rowStart(el: HTMLElement): HTMLElement {
    const top = el.getBoundingClientRect().top;
    return this.flowStops().find((x) => Math.abs(x.getBoundingClientRect().top - top) < 4) ?? el;
  }

  /** Pede à janela mais um (ou menos um) deste item. */
  private quantity(el: HTMLElement, step: 1 | -1): void {
    el.dispatchEvent(new CustomEvent<{ step: 1 | -1 }>('padqty', { bubbles: true, detail: { step } }));
  }

  /** Para os lados, o próprio elemento muda: a quantidade do item, o volume (controle deslizante) e as opções que giram (data-cycle). */
  private sideways(el: HTMLElement, step: 1 | -1): boolean {
    if (el instanceof HTMLInputElement && el.type === 'range') {
      if (step > 0) el.stepUp();
      else el.stepDown();
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    if (el.dataset.padQty !== undefined) {
      this.quantity(el, step);
      return true;
    }
    if (el.dataset.cycle === undefined) return false;
    el.parentElement?.querySelector<HTMLElement>(`[data-step="${step}"]`)?.click();
    return true;
  }

  /** O analógico direito: rola o texto da janela (px por quadro; para cima, negativo). */
  scroll(dy: number): void {
    const sc = this.layer ? scroller(this.layer) : null;
    if (sc) sc.scrollTop += dy;
  }

  /** O A: clica no destacado. Devolve false sem nada para clicar (aí o A vira o Enter). */
  press(): boolean {
    if (!this.current) return false;
    const el = this.current;
    // Campo de texto: não há teclado no controle, então abre o da tela.
    if (isTextField(el)) openPadKeyboard(el);
    // A linha de um item (não é botão): o A põe mais um.
    else if (el.dataset.padQty !== undefined && !(el instanceof HTMLButtonElement)) this.quantity(el, 1);
    else el.click();
    return true;
  }

  /** LB/RB: a aba anterior ou a seguinte (as abas são os [data-tab]), quando a janela tem abas. */
  tab(step: 1 | -1): boolean {
    if (!this.layer) return false;
    // Uma janela pode dar outro uso a eles (no criador, giram a personagem).
    const own = this.layer.querySelector<HTMLElement>(`[data-bumper="${step}"]`);
    if (own) {
      own.click();
      return true;
    }
    const tabs = [...this.layer.querySelectorAll<HTMLElement>('[data-tab]')].filter(visible);
    if (tabs.length < 2) return false;
    const on = tabs.findIndex((t) => t.classList.contains('on') || t.classList.contains('active') || t.getAttribute('aria-selected') === 'true');
    tabs[(Math.max(0, on) + step + tabs.length) % tabs.length]!.click();
    return true;
  }

  /** O B: a janela pode ter um passo de volta (mochila: das ações para o item); no celular, do app para a tela inicial. */
  back(): boolean {
    if (this.current && !this.current.dispatchEvent(new CustomEvent('padback', { bubbles: true, cancelable: true }))) return true;
    const back = this.layer?.querySelector<HTMLElement>('.p-back');
    if (!back || !visible(back)) return false;
    back.click();
    return true;
  }

  private nearest(list: HTMLElement[], at: { x: number; y: number }): HTMLElement {
    let best = list[0]!;
    let bestD = Infinity;
    for (const el of list) {
      const c = center(el.getBoundingClientRect());
      const d = Math.hypot(c.x - at.x, c.y - at.y);
      if (d < bestD) {
        bestD = d;
        best = el;
      }
    }
    return best;
  }

  private set(el: HTMLElement | null): void {
    if (el === this.current) return;
    this.current?.classList.remove('pad-focus');
    this.current = el;
    if (!el) return;
    el.classList.add('pad-focus');
    // Um destaque só: o foco do navegador que ficou em outro botão desta janela também desenha uma moldura.
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== el && !isTextField(active) && this.layer?.contains(active)) active.blur();
    // A janela acompanha (a mochila mostra os detalhes do item destacado).
    el.dispatchEvent(new CustomEvent('padfocus', { bubbles: true }));
    if (this.layer?.matches(MENU_LAYERS) && el !== document.activeElement) el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.lastAt = center(el.getBoundingClientRect());
    this.lastItem = el.dataset.padQty ?? null;
  }
}

/** O destaque das janelas (um só). */
export const padNav = new PadNav();
