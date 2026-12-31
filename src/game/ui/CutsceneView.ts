// Mostra as cenas sem mapa (data/cutscenes.json) em HTML, por cima do jogo.
// Só apresenta: quando a cena acaba, avisa a sessão (finishCutscene), que segue a história.
import { catCloseup } from '../../core/cats';
import { ARRIVAL_CAT, type CutsceneDef, type CutsceneStep } from '../../core/cutscene';
import type { GameSession } from '../../core/session';
import { formatClock } from '../../core/time';
import { content, phone, uiText } from '../content';
import { fillNames } from './text';
import { byInput } from '../touch';

const TYPE_SPEED_MS = 26;
const CAT_SCALE = 5;
/** Quadro da folha de perto (px). */
const CLOSEUP_PX = 128;

export class CutsceneView {
  /** Toca um som da cena (jingle); quem cria a cena liga no áudio. */
  onSound: ((id: string) => void) | null = null;
  private el: HTMLElement;
  private stage: HTMLElement;
  private textBox: HTMLElement;
  private queue: string[] = [];
  private playing: { id: string; def: CutsceneDef; index: number } | null = null;
  private typing: { full: string; target: HTMLElement; timer: number } | null = null;
  /** O ciclo de poses do gato na tela (passo cat com loop). */
  private catLoop = 0;

  constructor(
    root: HTMLElement,
    private session: GameSession,
    /** Chamado quando a cena abre ou fecha (a interface atualiza dicas, etc.). */
    private onChange: () => void,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'cutscene';
    this.el.innerHTML = `
      <div class="cs-snow"></div>
      <div class="cs-stage"></div>
      <div class="cs-text"><span class="speaker"></span><span class="text"></span></div>
      <div class="cs-hint">${byInput(uiText.hintDialogue, uiText.touchText.continue, uiText.padText.continue)}</div>`;
    root.appendChild(this.el);
    this.stage = this.el.querySelector('.cs-stage') as HTMLElement;
    this.textBox = this.el.querySelector('.cs-text') as HTMLElement;

    this.el.addEventListener('click', () => this.advance());
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen()) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.advance();
      }
    });
  }

  /** Modo debug: fecha a cena atual e as da fila, como se tivessem terminado. */
  skipAll(): void {
    if (this.typing) window.clearInterval(this.typing.timer);
    this.typing = null;
    while (this.playing) this.finish();
  }

  isOpen(): boolean {
    return this.playing !== null;
  }

  /** Toca a cena (ou põe na fila, se outra estiver tocando). */
  request(id: string): void {
    this.queue.push(id);
    if (!this.playing) this.next();
  }

  private next(): void {
    const id = this.queue.shift();
    if (!id) return;
    const def = content.cutscenes[id];
    if (!def) return this.session.finishCutscene(id);
    this.playing = { id, def, index: -1 };
    this.el.style.background = def.background;
    this.el.classList.toggle('snowing', def.snow === true);
    this.el.classList.add('open');
    this.stage.innerHTML = '';
    this.onChange();
    this.advance();
  }

  /** Completa o texto que está sendo escrito ou vai para o próximo passo. */
  private advance(): void {
    if (!this.playing) return;
    if (this.typing) {
      window.clearInterval(this.typing.timer);
      this.typing.target.textContent = this.typing.full;
      this.typing = null;
      return;
    }
    // Passos sem texto (gato, celular, esconder) emendam no próximo passo com texto.
    let step: CutsceneStep | undefined;
    do {
      this.playing.index++;
      step = this.playing.def.steps[this.playing.index];
      if (step) this.show(step);
    } while (step && step.type !== 'text' && step.type !== 'card');
    if (!step) this.finish();
  }

  private show(step: CutsceneStep): void {
    switch (step.type) {
      case 'text':
        this.textBox.classList.add('visible');
        this.textBox.classList.toggle('narrator', step.speaker === '');
        (this.textBox.querySelector('.speaker') as HTMLElement).textContent = fillNames(this.session, step.speaker);
        this.type(this.textBox.querySelector('.text') as HTMLElement, fillNames(this.session, step.text));
        if (step.sound) this.onSound?.(step.sound);
        break;
      case 'card':
        this.textBox.classList.remove('visible');
        this.stage.innerHTML = '<div class="cs-card"></div>';
        this.type(this.stage.querySelector('.cs-card') as HTMLElement, fillNames(this.session, step.text));
        break;
      case 'cat':
        this.stage.innerHTML = this.catHtml(step.cat, step.animation, step.caption);
        this.sharpenCat();
        this.startCatLoop(step.loop);
        break;
      case 'phone':
        this.stage.innerHTML = this.phoneHtml(step);
        if (step.sound) this.onSound?.(step.sound);
        break;
      case 'hide':
        this.stage.innerHTML = '';
        break;
      case 'image': {
        // A imagem da cor da fachada que ela escolheu (sem arte dessa cor: a padrão).
        const facade = content.facade ? this.session.state.finishes[content.facade.surface.id] : undefined;
        const src = (facade && step.byFacade?.[facade]) || step.image;
        this.stage.innerHTML = `<img class="cs-image" src="${src}" alt="" />`;
        if (step.sound) this.onSound?.(step.sound);
        break;
      }
    }
  }

  /** O celular do pacote: conteúdo por baixo, na área da tela; a moldura por cima. */
  private phoneHtml(step: Extract<CutsceneStep, { type: 'phone' }>): string {
    const [w, h] = phone.size;
    const s = phone.screen;
    const icon = step.appIcon ? phone.apps[step.appIcon] : undefined;
    if (step.mode === 'call') {
      // Ligação: retrato de quem liga, nome e "chamando...".
      const caller = step.caller ? content.npcs[step.caller] : undefined;
      return `<div class="cs-phone call" style="width:${w}px;height:${h}px">
        <div class="screen" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px">
          <img class="status" src="${phone.status}" alt="" />
          ${caller?.portrait ? `<img class="caller" src="${caller.portrait}" alt="" />` : ''}
          <div class="name">${esc(step.app)}</div>
          <div class="calling">${esc(step.title)}</div>
          <div class="buttons"><span class="decline"></span><span class="accept"></span></div>
        </div>
        <img class="frame" src="${phone.frame}" alt="" />
      </div>`;
    }
    if (step.mode === 'lock') {
      // Tela de bloqueio: hora, data e a notificação chegando (o celular vibra).
      return `<div class="cs-phone lock" style="width:${w}px;height:${h}px">
        <div class="screen" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px">
          <img class="status" src="${phone.status}" alt="" />
          <div class="clock">${esc(step.time === '{now}' ? formatClock(this.session.state.time) : (step.time ?? ''))}</div>
          <div class="date">${esc(step.date ?? '')}</div>
          <div class="notification">
            <span class="badge-wrap">${icon ? `<img src="${icon}" alt="" />` : ''}<img class="badge" src="${phone.notification}" alt="" /></span>
            <span class="text"><b>${esc(step.app)}</b><span>${esc(step.title)}</span></span>
          </div>
        </div>
        <img class="frame" src="${phone.frame}" alt="" />
      </div>`;
    }
    return `<div class="cs-phone" style="width:${w}px;height:${h}px">
      <div class="screen" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px">
        <img class="status" src="${phone.status}" alt="" />
        <div class="app">${icon ? `<img src="${icon}" alt="" />` : ''}<span>${esc(step.app)}</span></div>
        <div class="ad"><strong>${esc(step.title)}</strong>${step.lines.map((l) => `<span>${esc(l)}</span>`).join('')}</div>
      </div>
      <img class="frame" src="${phone.frame}" alt="" />
    </div>`;
  }

  /** Ajusta de leve o tamanho do gato para cada pixel da folha de perto cair em pixels inteiros da tela (sem serrilhar). */
  private sharpenCat(): void {
    const el = this.stage.querySelector('.cs-cat') as HTMLElement | null;
    const px = ((el?.getBoundingClientRect().width ?? 0) * window.devicePixelRatio) / CLOSEUP_PX;
    if (el && px > 0) el.style.transform = `scale(${(CAT_SCALE * Math.max(1, Math.round(px))) / px})`;
  }

  /** Troca a pose do gato a cada etapa do loop; para sozinho quando o gato sai do palco. */
  private startCatLoop(loop: { animation: string; seconds: number }[] | undefined): void {
    window.clearTimeout(this.catLoop);
    const el = this.stage.querySelector('.cs-cat') as HTMLElement | null;
    if (!el || !loop?.length) return;
    let i = 0;
    const tick = () => {
      if (!el.isConnected) return;
      i = (i + 1) % loop.length;
      const anim = content.catSprites.animations.find((a) => a.name === loop[i]!.animation);
      if (anim) {
        for (const decl of this.animStyle(anim)) {
          const [prop, value] = decl.split(':') as [string, string];
          el.style.setProperty(prop, value);
        }
        // Recomeça do primeiro quadro da pose nova.
        el.style.animationName = 'none';
        void el.offsetWidth;
        el.style.animationName = '';
      }
      this.catLoop = window.setTimeout(tick, loop[i]!.seconds * 1000);
    };
    this.catLoop = window.setTimeout(tick, loop[0]!.seconds * 1000);
  }

  /** A parte do estilo que muda com a animação (linha da folha, quadros e ritmo). */
  private animStyle(anim: { row: number; frames: number; fps: number }): string[] {
    const size = content.catSprites.frameSize;
    return [`background-position-y:${-anim.row * size}px`, `--frames:${anim.frames}`, `animation-duration:${anim.frames / anim.fps}s`, `animation-timing-function:steps(${anim.frames})`];
  }

  /** Um gato animado com os quadros da folha do Cosy Cats (CSS, sem Phaser). */
  private catHtml(catId: string, animation: string, caption?: string): string {
    // "arrival": o gato da chegada em andamento (pode ser gerado).
    if (catId === ARRIVAL_CAT) catId = this.session.arrivals.active()?.catId ?? '';
    const cat = this.session.catDef(catId);
    const sprites = content.catSprites;
    const anim = sprites.animations.find((a) => a.name === animation);
    if (!cat || !anim) return '';
    const size = sprites.frameSize;
    const style = [
      `background-image:url(${sprites.variants[catCloseup(sprites, this.session.catLook(catId)!)]})`,
      // Folha em 64 px: encolhida para o tamanho do jogo (o detalhe volta com o scale).
      `background-size:${sprites.columns * size}px auto`,
      ...this.animStyle(anim),
      `--frame-size:${size}px`,
      `transform:scale(${CAT_SCALE})`,
    ].join(';');
    return `<div class="cs-cat-wrap"><div class="cs-glow"></div><div class="cs-cat" style="${style}"></div>${
      caption ? `<div class="cs-caption">${esc(fillNames(this.session, caption))}</div>` : ''
    }</div>`;
  }

  private type(target: HTMLElement, full: string): void {
    target.textContent = '';
    let shown = 0;
    const typing = {
      full,
      target,
      timer: window.setInterval(() => {
        shown++;
        target.textContent = full.slice(0, shown);
        if (shown >= full.length) {
          window.clearInterval(typing.timer);
          this.typing = null;
        }
      }, TYPE_SPEED_MS),
    };
    this.typing = typing;
  }

  private finish(): void {
    const id = this.playing!.id;
    this.playing = null;
    this.el.classList.remove('open');
    this.textBox.classList.remove('visible');
    this.stage.innerHTML = '';
    this.onChange();
    this.session.finishCutscene(id);
    this.next();
  }
}

function esc(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}
