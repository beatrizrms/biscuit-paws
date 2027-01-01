// App "Conquistas" do celular (decisão 396): o álbum das conquistas colecionáveis, por grupo. As que faltam ficam apagadas,
// com a dica e o progresso; as secretas, só "???". Embaixo, a ficha da que está escolhida (mouse, toque ou controle).
// Só desenha: as contas são do núcleo (session.achievementAlbum, src/core/achievements.ts).
import type { AchievementDef, AchievementView } from '../../core/achievements';
import type { GameSession } from '../../core/session';
import { uiText } from '../content';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** A medalha: a moldura (bronze, prata ou ouro) com o desenho no meio. */
export function medalHtml(def: AchievementDef, state: 'earned' | 'missing' | 'secret' = 'earned'): string {
  return `<span class="medal ${def.frame} ${state}">${state === 'secret' ? '<b>?</b>' : `<img src="${def.image}" alt="" />`}</span>`;
}

const stateOf = (v: AchievementView) => (v.day !== null ? 'earned' : v.hidden ? 'secret' : 'missing');

export class AchievementsApp {
  private chosen: string | null = null;

  constructor(private session: GameSession) {}

  render(body: HTMLElement): void {
    const t = uiText.achievementsApp;
    const album = this.session.achievementAlbum();
    const all = album.groups.flatMap((g) => g.items);
    // Começa na última que ela ganhou (ou na primeira).
    const last = all.filter((v) => v.day !== null).sort((a, b) => b.day! - a.day!)[0];
    const chosen = all.find((v) => v.def.id === this.chosen) ?? last ?? all[0]!;
    const groups = album.groups
      .map((g) => `<h3>${esc(g.group.name)}</h3><div class="a-grid">${g.items
        .map((v) => `<button class="a-item${v === chosen ? ' on' : ''}" data-ach="${v.def.id}"${v === chosen ? ' data-pad-first' : ''} aria-label="${esc(v.hidden ? t.secretName : v.def.name)}">${medalHtml(v.def, stateOf(v))}</button>`)
        .join('')}</div>`)
      .join('');
    body.innerHTML = `<div class="a-top"><span class="bar"><span class="fill" style="width:${Math.round((album.earned / album.total) * 100)}%"></span></span><b>${esc(t.count.replace('{n}', String(album.earned)).replace('{total}', String(album.total)))}</b></div>
      <div class="a-scroll">${groups}</div><div class="a-card">${this.card(chosen)}</div>`;
    const choose = (b: HTMLElement) => {
      const v = all.find((x) => x.def.id === b.dataset.ach);
      if (!v) return;
      this.chosen = v.def.id;
      body.querySelectorAll('.a-item.on').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      body.querySelector('.a-card')!.innerHTML = this.card(v);
    };
    body.querySelectorAll<HTMLElement>('[data-ach]').forEach((b) => {
      for (const ev of ['click', 'padfocus', 'mouseenter', 'focus']) b.addEventListener(ev, () => choose(b));
    });
  }

  private card(v: AchievementView): string {
    const t = uiText.achievementsApp;
    const text = v.hidden ? t.secretHint : v.def.hint;
    const foot = v.day !== null
      ? `<span class="a-when">${esc(v.day > 0 ? t.earnedOn.replace('{day}', String(v.day)) : t.earnedBefore)}</span>`
      : v.hidden || v.at <= 1 ? ''
      : `<span class="a-progress"><span class="bar"><span class="fill" style="width:${Math.round((v.value / v.at) * 100)}%"></span></span><i>${esc(t.progress.replace('{value}', v.value.toLocaleString('pt-BR')).replace('{at}', v.at.toLocaleString('pt-BR')))}</i></span>`;
    return `${medalHtml(v.def, stateOf(v))}<div><strong>${esc(v.hidden ? t.secretName : v.def.name)}</strong><span>${esc(text)}</span>${foot}</div>`;
  }
}
