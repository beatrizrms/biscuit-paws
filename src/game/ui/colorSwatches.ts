// "Disponível nas cores": os quadradinhos embaixo de um item que existe em mais de uma cor (data/items.json:
// variants.colors). Na tela de novidades só mostram; no Market, tocar num deles escolhe a cor.
import type { ColorOption } from '../../core/variants';
import { content, uiText } from '../content';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Um quadradinho solto (ao lado do "2 no pedido", para saber de qual cor). */
export function swatchHtml(o: ColorOption): string {
  return `<span class="swatch" style="--swatch:${o.color}" title="${esc(content.items[o.id]?.name ?? '')}"></span>`;
}

/** A linha com todas as cores; com `picked`, são botões (data-color) e a escolhida fica marcada. */
export function swatchesHtml(options: readonly ColorOption[], picked?: string): string {
  const one = (o: ColorOption) => {
    if (picked === undefined) return swatchHtml(o);
    const name = esc(content.items[o.id]?.name ?? '');
    return `<button class="swatch${o.id === picked ? ' on' : ''}" data-color="${o.id}" style="--swatch:${o.color}" title="${name}" aria-label="${name}" aria-pressed="${o.id === picked}"></button>`;
  };
  return `<div class="swatches"><span class="swatches-label">${esc(uiText.colors.available)}</span><span class="swatches-row">${options.map(one).join('')}</span></div>`;
}
