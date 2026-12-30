// Teclado na tela, para escrever só com o controle de videogame (o nome dela, o nome do gato). Abre quando o A é
// apertado num campo de texto (gamepad.ts). O direcional anda pelas letras (padNav.ts) e o A escreve; os outros botões
// são atalhos: X apaga, Y espaço, LB/RB maiúscula, Start pronto, B desiste. O mouse clica nas letras e o teclado de
// verdade também escreve. As letras e os textos vêm de data/i18n (keyboard).
import type { PadButton } from '../../../core/controls';
import { eraseChar, startsWord, typeChar } from '../../../core/textEntry';
import { t, tList } from '../../i18n';
import { padEvents } from '../../touch';
import { esc, popLayer, pushLayer, type MenuLayer } from './MenuKit';

let current: ((button: PadButton) => void) | null = null;

/** O campo aceita texto (input sem tipo também). */
export function isTextField(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
  return el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === 'text');
}

/** Com o teclado aberto, os botões que não são o A nem o direcional são dele. Devolve se usou. */
export function padKeyboardButton(button: PadButton): boolean {
  if (!current || button === 'A') return false;
  current(button);
  return true;
}

/** Abre o teclado para este campo; o texto só vai para ele no Pronto. */
export function openPadKeyboard(field: HTMLInputElement | HTMLTextAreaElement): void {
  if (current) return;
  const max = field.maxLength > 0 ? field.maxLength : 60;
  let value = field.value;
  /** Maiúscula: sozinha no começo de cada palavra, até ela escolher; a escolha vale por uma letra. */
  let upper: boolean | null = null;
  const isUpper = () => upper ?? startsWord(value);

  const el = document.createElement('div');
  el.className = 'menu-layer pad-keyboard';
  const keys = tList('keyboard.rows')
    .map((row) => `<div class="pk-row">${row.split(' ').map((c) => `<button class="menu-btn small" data-char="${esc(c)}"></button>`).join('')}</div>`)
    .join('');
  const wide = (act: string, button: string, kind = '') => `<button class="menu-btn small ${kind}" data-act="${act}"><kbd>${button}</kbd>${esc(t(`keyboard.${act}`))}</button>`;
  el.innerHTML = `<div class="menu-panel"><h2>${esc(t('keyboard.title'))}</h2>
    <p class="pk-text" aria-live="polite"></p>${keys}
    <div class="pk-row pk-actions">${wide('shift', 'LB')}${wide('space', 'Y')}${wide('erase', 'X')}${wide('cancel', 'B')}${wide('done', 'Start', 'primary')}</div></div>`;
  document.getElementById('ui')!.appendChild(el);

  const text = el.querySelector('.pk-text') as HTMLElement;
  const render = () => {
    text.textContent = value;
    text.classList.toggle('full', [...value].length >= max);
    const up = isUpper();
    el.querySelectorAll<HTMLElement>('[data-char]').forEach((b) => (b.textContent = up ? b.dataset.char!.toLocaleUpperCase('pt-BR') : b.dataset.char!));
    el.querySelector('[data-act="shift"]')!.setAttribute('aria-pressed', String(up));
  };
  const write = (char: string) => {
    const next = typeChar(value, char, max);
    if (next !== value) upper = null;
    value = next;
    render();
  };
  const close = (keep: boolean) => {
    current = null;
    window.removeEventListener('keydown', onKey, true);
    popLayer(layer);
    if (keep) {
      field.value = value.trim();
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    window.setTimeout(() => field.focus(), 0);
  };
  const act = (name: string) => {
    if (name === 'shift') upper = !isUpper();
    else if (name === 'space') return write(' ');
    else if (name === 'erase') {
      value = eraseChar(value);
      upper = null;
    } else return close(name === 'done');
    render();
  };
  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (b?.dataset.char) write(b.textContent!);
    else if (b?.dataset.act) act(b.dataset.act);
  });
  // O teclado de verdade também escreve aqui, sem mexer no jogo por baixo.
  const onKey = (e: KeyboardEvent) => {
    if (padEvents.has(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') act('done');
    else if (e.key === 'Backspace') act('erase');
    else if (e.key.length === 1) write(e.key);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  const BUTTONS: Partial<Record<PadButton, string>> = { B: 'cancel', X: 'erase', Y: 'space', LB: 'shift', RB: 'shift', START: 'done' };
  current = (button) => {
    const name = BUTTONS[button];
    if (name) act(name);
  };
  const layer: MenuLayer = { el, onBack: () => close(false) };
  render();
  pushLayer(layer, el.querySelector<HTMLElement>('[data-char="a"]'));
}
