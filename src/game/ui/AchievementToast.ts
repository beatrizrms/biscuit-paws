// O aviso de conquista, no canto: a medalha, o nome e um som. Não pausa nada; várias juntas entram em fila, uma de cada vez.
import { content, uiText } from '../content';
import { services } from '../services';
import { medalHtml } from './AchievementsApp';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const SHOW_MS = 4200;
const GAP_MS = 350;

export class AchievementToast {
  private queue: string[] = [];
  private busy = false;

  /** `hold`: agora não (a noite passando); o aviso espera. */
  constructor(private root: HTMLElement, private hold: () => boolean) {}

  add(id: string): void {
    const def = content.achievements.achievements.find((a) => a.id === id);
    if (def) this.push(`${medalHtml(def)}<div><small>${esc(uiText.achievementsApp.toast)}</small><strong>${esc(def.name)}</strong></div>`);
  }

  /** Save de antes das conquistas: um aviso só, com quantas ela já tinha. */
  caughtUp(n: number): void {
    const t = uiText.achievementsApp.caughtUp;
    this.push(`<span class="medal gold earned"><b>★</b></span><div><small>${esc(uiText.achievementsApp.app)}</small><strong>${esc(n === 1 ? t.one : t.many.replace('{n}', String(n)))}</strong></div>`);
  }

  private push(html: string): void {
    this.queue.push(html);
    if (!this.busy) this.next();
  }

  private next(): void {
    if (this.queue.length === 0) {
      this.busy = false;
      return;
    }
    this.busy = true;
    if (this.hold()) {
      window.setTimeout(() => this.next(), 500);
      return;
    }
    const el = document.createElement('div');
    el.className = 'ach-toast';
    el.setAttribute('role', 'status');
    el.innerHTML = this.queue.shift()!;
    this.root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    services().audio.sfx('success');
    window.setTimeout(() => el.classList.remove('show'), SHOW_MS);
    window.setTimeout(() => {
      el.remove();
      this.next();
    }, SHOW_MS + GAP_MS);
  }
}
