// Mercado com carrinho: as prateleiras põem itens no carrinho (com quantidade); o caixa mostra o
// total e cobra. A regra (preço, limites, tudo ou nada) mora na sessão (src/core/cart.ts + session.checkout).
import { keyHintHtml } from './keyHint';
import type { GameSession } from '../../core/session';
import { premiumIn } from '../../core/recipes';
import type { ItemDef } from '../../core/content';
import { content, uiText } from '../content';
import { hoverTips } from './hoverTip';

const ICON_PX = 16;
/** Na loja (caixa do mercado), maior: a lista é a vitrine. */
const SHOP_ICON_PX = 24;

const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

/** "A", "A e B", "A, B e C". */
export function listNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
}

/** Para que serve o item (balão de hover): a descrição e, se for o caso, as receitas em que ele é premium. */
export function itemTip(item: ItemDef): string {
  const premium = premiumIn(content.recipes, item.id);
  const extra = premium.length > 0 ? uiText.shop.premium.replace('{recipes}', listNames(premium.map((r) => r.name))) : '';
  return [item.description ?? '', extra].filter(Boolean).join(' ');
}

type Mode = { kind: 'shelf'; shopId: string; tags: string[] } | { kind: 'checkout'; shopId: string };

const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));

export class ShopPanel {
  private el: HTMLElement;
  private list: HTMLElement;
  private bar: HTMLElement;
  private mode: Mode | null = null;

  constructor(
    root: HTMLElement,
    private session: GameSession,
    private onChange: () => void,
    private onPaid: () => void,
    private onProblem: (reason: string) => void,
  ) {
    this.el = document.createElement('section');
    this.el.className = 'panel catalog shop';
    this.el.innerHTML = `<header><h2></h2><button class="menu-btn small tertiary close">${uiText.shop.close}</button></header><div class="list"></div><footer class="cart-bar"></footer>`;
    root.appendChild(this.el);
    this.list = this.el.querySelector('.list') as HTMLElement;
    hoverTips(this.list);
    this.bar = this.el.querySelector('.cart-bar') as HTMLElement;
    (this.el.querySelector('.close') as HTMLElement).addEventListener('click', () => this.close());
    // Um só ouvinte para os botões (a lista é redesenhada a cada mudança).
    this.el.addEventListener('click', (e) => this.onClick(e));
    // Controle: o destaque fica no item inteiro; o A (ou a direita) põe um, o X (ou a esquerda) tira (padNav).
    this.el.addEventListener('padqty', (e) => {
      const id = (e.target as HTMLElement).dataset.padQty!;
      this.change(id, (e as CustomEvent<{ step: number }>).detail.step);
    });
    // No caixa, Enter paga (o mesmo que clicar em Pagar).
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.repeat || this.mode?.kind !== 'checkout') return;
      e.preventDefault();
      this.pay();
    });
    session.bus.on('money.changed', () => this.render());
    session.bus.on('cart.changed', () => this.render());
  }

  isOpen(): boolean {
    return this.mode !== null;
  }

  /** Prateleira: os itens da loja com estas tags, para pôr no carrinho. */
  openShelf(shopId: string, tags: string[]): void {
    this.open({ kind: 'shelf', shopId, tags });
  }

  /** Caixa: o carrinho, o total e o botão de pagar. */
  openCheckout(shopId: string): void {
    this.open({ kind: 'checkout', shopId });
  }

  private open(mode: Mode): void {
    this.mode = mode;
    const shopName = content.shops[mode.shopId]?.name ?? '';
    (this.el.querySelector('h2') as HTMLElement).textContent = mode.kind === 'checkout' ? `${uiText.shop.cashierTitle} · ${shopName}` : shopName;
    this.el.classList.toggle('checkout', mode.kind === 'checkout');
    this.render();
    this.list.scrollTop = 0;
    this.el.classList.add('open');
    this.onChange();
  }

  close(): void {
    if (!this.mode) return;
    this.mode = null;
    this.el.classList.remove('open');
    this.onChange();
  }

  private onClick(e: MouseEvent): void {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    if (!btn || btn.disabled) return;
    const id = btn.dataset.item ?? '';
    const act = btn.dataset.act;
    if (act === 'add') this.change(id, 1);
    else if (act === 'sub') this.change(id, -1);
    else if (act === 'clear') this.session.emptyCart();
    else if (act === 'pay') this.pay();
  }

  /** Põe ou tira um do carrinho. */
  private change(id: string, step: number): void {
    if (step < 0) return void (this.session.cart.qty(id) > 0 && this.session.removeFromCart(id));
    const r = this.session.addToCart(id);
    if (!r.ok) this.onProblem(r.reason);
  }

  /** Paga o carrinho (botão ou Enter). */
  private pay(): void {
    const r = this.session.checkout();
    if (!r.ok) return this.onProblem(r.reason);
    this.onPaid();
    this.close();
  }

  /** "3 itens · 25 moedas". */
  private cartLine(): string {
    const count = this.session.cart.count();
    return fill(uiText.shop.cartLine, { count, items: count === 1 ? uiText.shop.itemOne : uiText.shop.itemMany, total: this.session.cartTotal() });
  }

  private qtyControls(id: string): string {
    const qty = this.session.cart.qty(id);
    return `<span class="qty" title="${uiText.shop.qtyTitle}">
        <button class="menu-btn small" data-act="sub" data-item="${id}" ${qty === 0 ? 'disabled' : ''} aria-label="menos">−</button>
        <span class="n">${qty}</span>
        <button class="menu-btn small" data-act="add" data-item="${id}" aria-label="${uiText.shop.add}">+</button>
      </span>`;
  }

  private render(): void {
    if (!this.mode) return;
    if (this.mode.kind === 'shelf') this.renderShelf(this.mode.shopId, this.mode.tags);
    else this.renderCheckout();
  }

  private renderShelf(shopId: string, tags: string[]): void {
    const { state } = this.session;
    // Só o que já serve: ingredientes e equipamentos aparecem com a receita que usa eles.
    const ids = this.session
      .shopItems(shopId)
      .filter((id) => content.items[id]!.tags.some((t) => tags.includes(t)) && this.session.itemUnlocked(id));
    const row = (id: string) => {
      const item = content.items[id]!;
      const owned = state.inventory[id] ?? 0;
      const tip = itemTip(item);
      return `<div class="row cart-row${this.session.cart.qty(id) > 0 ? ' in-cart' : ''}" data-row="${id}" data-pad-qty="${id}"${tip ? ` data-tip="${esc(tip)}"` : ''}>
          <span class="name">${shopIcon(item)}${item.name}${yieldHtml(item)}</span><span class="price" title="${uiText.shop.each}">${COIN}${item.price}</span>${this.qtyControls(id)}
          ${owned > 0 ? `<span class="owned">${owned} ${uiText.shop.inBag}</span>` : ''}
        </div>`;
    };
    // Seções pela primeira tag que bate (ui_text: shop.sections); o resto vai no fim, sem título.
    const sectionOf = (id: string) => uiText.shop.sections.find((s) => content.items[id]!.tags.includes(s.tag));
    this.list.innerHTML =
      uiText.shop.sections
        .map((s) => {
          const rows = ids.filter((id) => sectionOf(id) === s).map(row).join('');
          return rows ? `<h3>${s.title}</h3>${rows}` : '';
        })
        .join('') + ids.filter((id) => !sectionOf(id)).map(row).join('');
    this.bar.innerHTML = `<span class="total">${this.cartLine()}</span><span class="cart-hint">${uiText.shop.payAtCashier}</span><span class="pad-qty-hint">${keyHintHtml(uiText.padText.quantity)}</span>`;
  }

  private renderCheckout(): void {
    const { cart, state } = this.session;
    if (cart.isEmpty()) {
      this.list.innerHTML = `<p class="empty">${uiText.shop.emptyCart}</p>`;
      this.bar.innerHTML = '';
      return;
    }
    this.list.innerHTML = cart
      .lines()
      .map(({ itemId, qty }) => {
        const item = content.items[itemId]!;
        return `<div class="row cart-row in-cart" data-row="${itemId}" data-pad-qty="${itemId}">
            <span class="name">${shopIcon(item)}${item.name}</span><span class="price">${COIN}${item.price * qty}</span>${this.qtyControls(itemId)}
          </div>`;
      })
      .join('');
    const missing = this.session.cartShortfall();
    this.bar.innerHTML = `<span class="total">${this.cartLine()}</span>
      <span class="have">${fill(uiText.shop.youHave, { money: state.money })}</span>
      ${missing > 0 ? `<span class="missing">${fill(uiText.shop.missing, { missing })}</span>` : ''}
      <button class="menu-btn small tertiary clear" data-act="clear">${uiText.shop.removeAll}</button>
      <button class="menu-btn primary pay" data-act="pay" ${missing > 0 ? 'disabled' : ''}>${fill(uiText.shop.pay, { total: this.session.cartTotal() })} <span class="key">${uiText.shop.payKey}</span></button>`;
  }
}

/** A moeda do HUD, ao lado do preço (o preço não se confunde com a quantidade). */
const COIN = '<img class="coin-img" src="assets/ui/hud/ui_coin_32.png" alt="" />';

/** Ícone do item na loja: a imagem própria (iconImage) ou o da folha de ícones. */
/** Ingrediente que rende mais de uma dose (a dúzia de ovos, o pacote de farinha): "rende 12" ao lado do nome. */
export function yieldHtml(item: { servings?: number }): string {
  return (item.servings ?? 1) > 1 ? `<span class="yield">${uiText.shop.yields.replace('{n}', String(item.servings))}</span>` : '';
}

function shopIcon(item: { icon?: string; iconImage?: string }): string {
  return item.iconImage ? `<img class="icon" src="${item.iconImage}" alt="" style="width:${SHOP_ICON_PX}px;height:${SHOP_ICON_PX}px" />` : iconHtml(item.icon, SHOP_ICON_PX);
}

/** Ícone do item, recortado da folha de ícones (CSS, sem suavizar). */
export function iconHtml(icon: string | undefined, px = ICON_PX): string {
  const icons = content.icons;
  const pos = icon ? icons.icons[icon] : undefined;
  if (!pos) return '';
  const sheet = pos.sheet ? icons.sheets?.[pos.sheet] : undefined;
  const image = sheet?.image ?? icons.image;
  const columns = sheet?.columns ?? icons.columns;
  const size = sheet?.tileSize ?? icons.tileSize;
  const scale = px / size;
  const hue = pos.hue ? `filter:hue-rotate(${pos.hue}deg);` : '';
  return `<span class="icon" style="${hue}width:${px}px;height:${px}px;background-image:url(${image});background-size:${columns * px}px auto;background-position:${
    -pos.col * size * scale
  }px ${-pos.row * size * scale}px"></span>`;
}
