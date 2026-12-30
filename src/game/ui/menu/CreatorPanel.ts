// Criar personagem (Novo jogo, depois do slot): nome e aparência, com prévia animada que gira.
// Mouse, toque e teclado (setas para cima/baixo trocam de linha; para os lados trocam a opção).
// Mostra o manequim com roupa e cabelo (decisões 077, 083 e 087): corpo, pele, olhos, penteado, cor do cabelo e roupa.
// As regras (opções, peça de reserva, sorteio) moram em src/core/appearance.ts.
import type Phaser from 'phaser';
import { cleanPlayerName, creatorOptions, CREATOR_KEYS, cycle, isBald, mannequinFor, randomAppearance, type Appearance } from '../../../core/appearance';
import { DEFAULT_PRONOUN, PRONOUNS, type Pronoun } from '../../../core/pronoun';
import { createRng } from '../../../core/rng';
import type { PlayerState } from '../../../core/state';
import { content } from '../../content';
import { t } from '../../i18n';
import { composeLayers, loadPreview, previewAnimates } from '../../playerLook';
import { esc, popLayer, pushLayer, type MenuLayer } from './MenuKit';

const C = content.character;
// Ordem de girar: as 8 direções (a folha da caminhada tem as diagonais; a linha de cada uma vem de sheet.rows).
const DIRS = ['down', 'down-left', 'left', 'up-left', 'up', 'up-right', 'right', 'down-right'] as const;
const ROW_OF = Object.fromEntries(DIRS.map((d) => [d, Math.max(0, C.sheet.rows.indexOf(d))])) as Record<(typeof DIRS)[number], number>;

const M = C.mannequin;
/**
 * Quadro da prévia: 1 pixel da folha = 1 px da tela de menu. O tamanho vem dos dados (nunca do CSS), para não esticar: o do
 * maior corpo, com os pés sempre no mesmo lugar (a tela não mexe ao trocar de corpo).
 */
const BODIES = C.bodies.map((b) => mannequinFor(M, b.id));
const FRAME = { w: Math.max(...BODIES.map((b) => b.frameWidth)), h: Math.max(...BODIES.map((b) => b.frameHeight)) };

/** As linhas da tela, na ordem (t('creator.<key>') é o rótulo). */
const ROWS = CREATOR_KEYS;
const label = (key: keyof Appearance) => t(`creator.${key}`);

export interface CreatorHandlers {
  onDone(player: PlayerState): void;
  onBack(): void;
}

export function openCreator(root: HTMLElement, textures: Phaser.Textures.TextureManager, handlers: CreatorHandlers): void {
  let look: Appearance = { ...C.default };
  let name = '';
  // Ela ou ele: só muda o gênero de algumas falas ({g:feminino|masculino}); a aparência é livre.
  let pronoun: Pronoun = DEFAULT_PRONOUN;
  // Até escolher o pronome à mão, ele acompanha o corpo.
  let pronounChosen = false;
  let dirIndex = 0;
  let presetIndex = -1;
  let column = 0;
  const rng = createRng(Date.now() >>> 0);

  const el = document.createElement('div');
  el.className = 'menu-layer menu-creator';
  el.innerHTML = `<div class="menu-panel creator">
      <h2>${t('creator.title')}</h2>
      <div class="creator-body">
        <div class="creator-preview">
          <canvas class="frame" width="${FRAME.w}" height="${FRAME.h}" style="width: ${FRAME.w}px; height: ${FRAME.h}px"></canvas>
          <p class="creator-note" hidden>${t('creator.previewOnly')}</p>
          <div class="menu-row turn"><button class="menu-btn small" data-act="turn-left" data-bumper="-1" aria-label="${t('creator.turnLeft')}">⟲</button><button class="menu-btn small" data-act="turn-right" data-bumper="1" aria-label="${t('creator.turnRight')}">⟳</button></div>
          <div class="menu-row"><button class="menu-btn small" data-act="random">${t('creator.random')}</button><button class="menu-btn small" data-act="preset">${t('creator.preset')}</button></div>
        </div>
        <div class="creator-options">
          <label class="creator-name">${t('creator.name')}<input type="text" maxlength="14" autocomplete="off" spellcheck="false" placeholder="${esc(t('creator.namePlaceholder'))}" /></label>
          <div class="creator-pronoun" role="radiogroup" aria-label="${t('creator.pronoun')}"><span>${t('creator.pronoun')}</span>${PRONOUNS.map((p) => `<button class="menu-btn small" role="radio" data-pronoun="${p}">${t(`creator.pronoun_${p}`)}</button>`).join('')}</div>
          <div class="creator-rows"></div>
        </div>
      </div>
      <p class="creator-error" role="alert"></p>
      <div class="menu-row"><button class="menu-btn" data-act="back">${t('creator.back')}</button><button class="menu-btn primary" data-act="done">${t('creator.done')}</button></div>
    </div>`;
  root.appendChild(el);

  // Folha montada fora da página; a prévia mostra um quadro dela. Peça só de frente vira um quadro parado.
  let sheet = document.createElement('canvas');
  let still = false;
  // O corpo da folha montada (a prévia antiga fica até a nova carregar).
  let art = mannequinFor(M, look.body);
  const note = el.querySelector('.creator-note') as HTMLElement;
  const frame = el.querySelector('canvas.frame') as HTMLCanvasElement;
  const rowsEl = el.querySelector('.creator-rows') as HTMLElement;
  const input = el.querySelector('.creator-name input') as HTMLInputElement;
  const error = el.querySelector('.creator-error') as HTMLElement;

  const visible = (key: keyof Appearance) => {
    if (key === 'hairColor' && isBald(look)) return false;
    return true;
  };

  const renderRows = () => {
    const focused = (document.activeElement as HTMLElement | null)?.dataset.cycle;
    rowsEl.innerHTML = ROWS.filter(visible)
      .map((key) => {
        const opt = creatorOptions(C, key, look.body).find((o) => o.id === look[key]);
        return `<div class="creator-row"><span class="label">${label(key)}</span>
          <button class="arrow" data-step="-1" data-key="${key}" tabindex="-1" aria-label="${t('creator.prev')}">‹</button>
          <button class="value" data-cycle="${key}">${esc(opt?.name ?? '')}</button>
          <button class="arrow" data-step="1" data-key="${key}" tabindex="-1" aria-label="${t('creator.next')}">›</button></div>`;
      })
      .join('');
    if (focused) (rowsEl.querySelector(`[data-cycle="${focused}"]`) as HTMLElement | null)?.focus();
  };

  const redrawSheet = () => {
    still = !previewAnimates(look);
    art = mannequinFor(M, look.body);
    sheet = composeLayers(textures, look, still ? 'front' : 'walk', false);
    note.hidden = !still;
  };

  const drawFrame = () => {
    const ctx = frame.getContext('2d')!;
    const { frameWidth: w, frameHeight: h } = art;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, frame.width, frame.height);
    const [col, row] = still ? [0, 0] : [column, ROW_OF[DIRS[dirIndex]!]];
    ctx.drawImage(sheet, col * w, row * h, w, h, (FRAME.w - w) / 2, FRAME.h - h, w, h);
  };

  const changed = () => {
    renderRows();
    if (!pronounChosen) {
      pronoun = look.body === 'male' ? 'he' : DEFAULT_PRONOUN;
      showPronoun();
    }
    // As cores vêm de arquivos: a prévia antiga fica até a nova carregar (e só a última escolha vale).
    const wanted = look;
    void loadPreview(wanted).then(() => {
      if (wanted !== look || !el.isConnected) return;
      redrawSheet();
      drawFrame();
    });
  };

  const change = (key: keyof Appearance, step: 1 | -1) => {
    look = cycle(C, look, key, step);
    changed();
  };

  // Prévia andando (os quadros da caminhada, 8 por segundo).
  const timer = window.setInterval(() => {
    column = (column + 1) % (M.frames.walk ?? C.sheet.columns);
    drawFrame();
  }, 125);

  const finish = (done: boolean) => {
    if (done) {
      const clean = cleanPlayerName(name);
      if (!clean) {
        error.textContent = t('creator.nameRequired');
        input.focus();
        return;
      }
      window.clearInterval(timer);
      popLayer(layer);
      handlers.onDone({ name: clean, appearance: { ...look }, pronoun });
      return;
    }
    window.clearInterval(timer);
    popLayer(layer);
    handlers.onBack();
  };

  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.step) return change(b.dataset.key as keyof Appearance, Number(b.dataset.step) === 1 ? 1 : -1);
    if (b.dataset.cycle) return change(b.dataset.cycle as keyof Appearance, 1);
    if (b.dataset.pronoun) {
      pronoun = b.dataset.pronoun as Pronoun;
      pronounChosen = true;
      return showPronoun();
    }
    const act = b.dataset.act;
    if (act === 'turn-left' || act === 'turn-right') {
      dirIndex = (dirIndex + (act === 'turn-right' ? 1 : DIRS.length - 1)) % DIRS.length;
      drawFrame();
    } else if (act === 'random') {
      look = randomAppearance(C, rng);
      changed();
    } else if (act === 'preset') {
      presetIndex = (presetIndex + 1) % C.presets.length;
      look = { ...C.presets[presetIndex]! };
      changed();
    } else if (act === 'done') finish(true);
    else if (act === 'back') finish(false);
  });
  // Setas para os lados numa linha: troca a opção (o MenuKit deixa passar, ver data-cycle).
  el.addEventListener('keydown', (e) => {
    const key = (document.activeElement as HTMLElement | null)?.dataset.cycle as keyof Appearance | undefined;
    if (!key || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    change(key, e.key === 'ArrowRight' ? 1 : -1);
  });
  input.addEventListener('input', () => {
    name = input.value;
    error.textContent = '';
  });
  input.addEventListener('keydown', (e) => {
    // As letras do nome não vão para outros atalhos (Esc continua com o menu: volta).
    e.stopPropagation();
    if (e.key === 'Enter') finish(true);
  });

  const showPronoun = () =>
    el.querySelectorAll<HTMLButtonElement>('[data-pronoun]').forEach((b) => {
      const on = b.dataset.pronoun === pronoun;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });

  const layer: MenuLayer = { el, onBack: () => finish(false) };
  changed();
  pushLayer(layer, input);
}
