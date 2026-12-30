// Importar no programa de computador: a lista das cópias que ela exportou (dá para usar só com o controle) e, para um
// arquivo de outra pasta, a janela do sistema. Devolve o texto escolhido, ou null se ela voltar.
import { desktop } from '../../../platform/desktop';
import { t } from '../../i18n';
import { esc, menuToast, popLayer, pushLayer, type MenuLayer } from './MenuKit';

export async function openCopies(root: HTMLElement): Promise<string | null> {
  const desk = desktop()!;
  const copies = await desk.listCopies().catch(() => []);
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'menu-layer';
    const when = (at: number) => new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    el.innerHTML = `<div class="menu-panel copies"><h2>${t('copies.title')}</h2>
      ${copies.length ? `<div class="copies-list">${copies.map((c) => `<button class="menu-btn" data-copy="${esc(c.name)}">${esc(c.name.replace(/\.json$/, ''))}<span class="slot-date">${esc(when(c.at))}</span></button>`).join('')}</div>` : `<p class="menu-note">${t('copies.empty')}</p>`}
      <div class="menu-row"><button class="menu-btn" data-act="folder">${t('copies.folder')}</button><button class="menu-btn" data-act="browse">${t('copies.browse')}</button><button class="menu-btn" data-act="back">${t('copies.back')}</button></div></div>`;
    root.appendChild(el);
    const layer: MenuLayer = { el, onBack: () => finish(null) };
    const finish = (text: string | null) => {
      popLayer(layer);
      resolve(text);
    };
    /** null = desistiu na janela do sistema: continua nesta lista. */
    const use = (read: Promise<string | null>) => void read.then((text) => text !== null && finish(text)).catch(() => menuToast(root, t('slots.readFailed')));
    el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (b?.dataset.copy) use(desk.readCopy(b.dataset.copy));
      else if (b?.dataset.act === 'browse') use(desk.pickFile());
      else if (b?.dataset.act === 'folder') void desk.openCopiesFolder();
      else if (b?.dataset.act === 'back') finish(null);
    });
    pushLayer(layer);
  });
}
