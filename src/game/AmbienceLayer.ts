// Luz e sombra de ambiente por cima da arte (sem mudar os PNGs): sombras de contato embaixo dos objetos e de quem
// anda, o escurecido onde a parede encontra o piso, a luz das janelas no piso (some à noite) e a vinheta.
// As formas vêm do núcleo (src/core/ambience.ts); aqui só se desenha. Fica acima do piso e abaixo dos objetos.
import Phaser from 'phaser';
import { drawnFoot, type Ambience, type AmbienceConfig, type DrawnFoot } from '../core/ambience';
import type { WallShadows } from '../core/wallShadow';
import { hexToRgb, rgbToHex } from '../core/time';
import { content } from './content';
import { ensureShadowTexture, FLOOR_FX_DEPTH, placeShadow, SHADOW_TEXTURE, type GroundShadow } from './groundShadow';
import { fixedScreenRect } from './screen';

const VIGNETTE_TEXTURE = 'ambience-vignette';
/** Abaixo da cor do dia/noite (150 000): a vinheta escurece junto com a noite. */
const VIGNETTE_DEPTH = 149_000;
/** Acima do papel de parede e do lambri (1), embaixo dos acabamentos (1.1) e do que está pendurado (1.5). */
const WALL_SHADOW_DEPTH = 1.05;
/** Pixels da sombra por pixel do mundo: os mesmos da arte de 64 px. */
const WALL_SHADOW_SCALE = 2;
/** Camadas da luz da janela (de fora para dentro): mais camadas = borda mais macia. */
const WINDOW_STEPS = 4;

export class AmbienceLayer {
  private statics: Phaser.GameObjects.GameObject[] = [];
  private windowGfx: Phaser.GameObjects.Graphics | null = null;
  private wallShadow: { image: Phaser.GameObjects.Image; key: string; shape: string } | null = null;
  private actorShadows: Phaser.GameObjects.Image[] = [];
  private vignette: Phaser.GameObjects.Image;
  /** Base desenhada de cada peça (medida na arte uma vez): onde a sombra encosta. */
  private feet = new Map<string, DrawnFoot | null>();
  /** Vãos fechados de cada quadro que joga sombra na parede (medidos uma vez). */
  private holes = new Map<string, HTMLCanvasElement | null>();
  /** Pixels de cada folha (lidos uma vez), para medir as bases. */
  private pixels = new Map<string, { data: Uint8ClampedArray; width: number } | null>();

  constructor(
    private scene: Phaser.Scene,
    private cfg: AmbienceConfig,
  ) {
    AmbienceLayer.createTextures(scene);
    const view = fixedScreenRect(scene);
    this.vignette = scene.add
      .image(view.x, view.y, VIGNETTE_TEXTURE)
      .setOrigin(0)
      .setDisplaySize(view.w, view.h)
      .setScrollFactor(0)
      .setDepth(VIGNETTE_DEPTH)
      .setAlpha(cfg.vignetteAlpha);
  }

  /** A câmera mudou de zoom (a vista geral da obra): a vinheta volta a cobrir a tela inteira. */
  refit(): void {
    const view = fixedScreenRect(this.scene);
    this.vignette.setPosition(view.x, view.y).setDisplaySize(view.w, view.h);
  }

  /** Texturas macias geradas uma vez (gradientes; não são arte do pacote). */
  private static createTextures(scene: Phaser.Scene): void {
    const tex = scene.textures;
    ensureShadowTexture(scene);
    if (!tex.exists(VIGNETTE_TEXTURE)) {
      const w = 320;
      const h = 180;
      const c = tex.createCanvas(VIGNETTE_TEXTURE, w, h)!;
      const ctx = c.getContext();
      const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.62);
      g.addColorStop(0, 'rgba(30,18,24,0)');
      g.addColorStop(1, 'rgba(30,18,24,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      c.refresh();
    }
  }

  /** Troca as formas ao mudar de mapa (ou ao mudar os móveis). */
  setAmbience(a: Ambience): void {
    this.statics.forEach((o) => o.destroy());
    this.statics = [];
    this.windowGfx?.destroy();
    this.windowGfx = null;
    const cfg = this.cfg;
    for (const s of a.shadows) {
      // Na base desenhada (pote, caminha e arranhador não encostam no fundo da célula): senão parecem flutuar.
      const foot = this.footOf(s.tile);
      if (foot) this.statics.push(this.shadowImage(s.left + (foot.left + foot.right) / 2, s.top + foot.bottom - 1, (foot.right - foot.left) * cfg.shadowWidth + 4));
      else this.statics.push(this.shadowImage(s.x, s.y, s.w));
    }
    // Faixas junto da parede: degradê por canto (escuro do lado da parede). Num só Graphics, contínuo de um tile
    // para o outro (com uma textura girada por tile apareciam falhas nas emendas).
    const edges = this.scene.add.graphics().setDepth(FLOOR_FX_DEPTH);
    const ink = 0x28181e;
    const on = cfg.edgeAlpha;
    for (const e of a.edges) {
      const [tl, tr, bl, br] = e.wall === 'up' ? [on, on, 0, 0] : e.wall === 'left' ? [on, 0, on, 0] : [0, on, 0, on];
      edges.fillGradientStyle(ink, ink, ink, ink, tl, tr, bl, br).fillRect(e.x, e.y, e.w, e.h);
    }
    this.statics.push(edges);
    if (a.windows.length > 0) {
      // Luz somada (ADD): clareia o piso sem apagar a arte. Camadas encolhendo para o meio = borda macia.
      const g = this.scene.add.graphics().setDepth(FLOOR_FX_DEPTH + 0.01).setBlendMode(Phaser.BlendModes.ADD);
      const color = rgbToHex(hexToRgb(cfg.windowColor));
      for (const w of a.windows) {
        const cx = w.points.reduce((s, p) => s + p[0], 0) / w.points.length;
        const cy = w.points.reduce((s, p) => s + p[1], 0) / w.points.length;
        for (let i = 0; i < WINDOW_STEPS; i++) {
          const k = 1 - i * 0.12;
          g.fillStyle(color, 1 / WINDOW_STEPS);
          g.fillPoints(w.points.map(([x, y]) => new Phaser.Math.Vector2(cx + (x - cx) * k, cy + (y - cy) * k)), true);
        }
      }
      this.windowGfx = g;
    }
  }

  /**
   * Sombra na parede: a silhueta do que está pendurado ou encostado nela, deslocada, e a faixa embaixo da moldura do
   * teto. Uma imagem só, pintada fora da tela: onde duas silhuetas se cruzam, não escurece em dobro.
   */
  setWallShadows(w: WallShadows | null): void {
    const shape = w ? JSON.stringify(w) : '';
    if (shape === (this.wallShadow?.shape ?? '')) return;
    this.clearWallShadow();
    if (!w || w.walls.length === 0) return;
    const cfg = this.cfg.wallShadow;
    const ts = content.catalog.tileSize;
    const k = WALL_SHADOW_SCALE;
    const x0 = Math.min(...w.walls.map((c) => c.x)), y0 = Math.min(...w.walls.map((c) => c.y));
    const width = (Math.max(...w.walls.map((c) => c.x)) + ts - x0) * k, height = (Math.max(...w.walls.map((c) => c.y)) + ts - y0) * k;
    const shadow = document.createElement('canvas');
    shadow.width = width;
    shadow.height = height;
    const ctx = shadow.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (const s of w.shapes) {
      const frame = this.scene.textures.exists(s.sheet) ? this.scene.textures.get(s.sheet).get(s.frame) : null;
      if (!frame) continue;
      ctx.save();
      ctx.translate((s.x - x0 + (s.flipX ? ts : 0)) * k, (s.y - y0) * k);
      if (s.flipX) ctx.scale(-1, 1);
      ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, ts * k, ts * k);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = cfg.color;
    ctx.fillRect(0, 0, width, height);
    // Peça vazada (o cartaz com moldura): a sombra não aparece por dentro dela.
    ctx.globalCompositeOperation = 'destination-out';
    for (const s of w.shapes) {
      const holes = this.holesOf(s.sheet, s.frame);
      if (!holes) continue;
      ctx.save();
      ctx.translate((s.x - s.shift[0] - x0 + (s.flipX ? ts : 0)) * k, (s.y - s.shift[1] - y0) * k);
      if (s.flipX) ctx.scale(-1, 1);
      ctx.drawImage(holes, 0, 0, ts * k, ts * k);
      ctx.restore();
    }

    const key = `ambience-wall-shadow-${Phaser.Math.RND.uuid()}`;
    const texture = this.scene.textures.createCanvas(key, width, height)!;
    const out = texture.getContext();
    out.beginPath();
    for (const c of w.walls) out.rect((c.x - x0) * k, (c.y - y0) * k, ts * k, ts * k);
    out.clip();
    out.globalAlpha = cfg.alpha;
    out.drawImage(shadow, 0, 0);
    out.globalAlpha = cfg.crown.alpha;
    out.fillStyle = cfg.color;
    for (const c of w.crowns) out.fillRect((c.x - x0) * k, (c.y - y0) * k, ts * k, c.h * k);
    texture.refresh();
    const image = this.scene.add.image(x0, y0, key).setOrigin(0).setScale(1 / k).setDepth(WALL_SHADOW_DEPTH);
    this.wallShadow = { image, key, shape };
  }

  /** Os vãos fechados de um quadro (transparente que não chega à borda), pintados. null = não tem. */
  private holesOf(sheet: string, index: number): HTMLCanvasElement | null {
    const id = `${sheet}:${index}`;
    if (this.holes.has(id)) return this.holes.get(id)!;
    const texture = this.scene.textures.exists(sheet) ? this.scene.textures.get(sheet) : null;
    const px = texture && this.sheetPixels(sheet, texture);
    let out: HTMLCanvasElement | null = null;
    if (texture && px) {
      const { cutX, cutY, cutWidth: w, cutHeight: h } = texture.get(index);
      const empty = (x: number, y: number) => (px.data[((cutY + y) * px.width + cutX + x) * 4 + 3] ?? 0) < 40;
      const outside = new Uint8Array(w * h);
      const todo: number[] = [];
      const visit = (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= w || y >= h || outside[y * w + x] || !empty(x, y)) return;
        outside[y * w + x] = 1;
        todo.push(x, y);
      };
      for (let x = 0; x < w; x++) { visit(x, 0); visit(x, h - 1); }
      for (let y = 0; y < h; y++) { visit(0, y); visit(w - 1, y); }
      while (todo.length) {
        const y = todo.pop()!, x = todo.pop()!;
        visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1);
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (outside[y * w + x] || !empty(x, y)) continue;
        if (!out) { out = document.createElement('canvas'); out.width = w; out.height = h; }
        out.getContext('2d')!.fillRect(x, y, 1, 1);
      }
    }
    this.holes.set(id, out);
    return out;
  }

  private clearWallShadow(): void {
    if (!this.wallShadow) return;
    this.wallShadow.image.destroy();
    this.scene.textures.remove(this.wallShadow.key);
    this.wallShadow = null;
  }

  /**
   * A cada quadro: sombras de quem anda (personagem, gatos, NPCs, clientes) e a luz das janelas pela hora
   * (`daylight`: 1 de dia, 0 à noite).
   */
  update(actors: readonly GroundShadow[], daylight: number): void {
    while (this.actorShadows.length < actors.length) this.actorShadows.push(this.shadowImage(0, 0, 16));
    this.actorShadows.forEach((img, i) => {
      const a = actors[i];
      if (a) placeShadow(img, a);
      else img.setVisible(false);
    });
    this.windowGfx?.setAlpha(this.cfg.windowAlpha * Math.max(0, Math.min(1, daylight)));
  }

  /**
   * Base desenhada da peça, em px do mundo a partir do canto dela: a última linha com pixel (bottom) e, na faixa
   * logo acima, onde a arte começa e termina (left, right). null = não deu para medir (fica a base da célula).
   */
  private footOf(tile: string): DrawnFoot | null {
    if (this.feet.has(tile)) return this.feet.get(tile)!;
    const def = content.catalog.tiles[tile];
    const texture = def && this.scene.textures.exists(def.sheet) ? this.scene.textures.get(def.sheet) : null;
    const px = def && texture ? this.sheetPixels(def.sheet, texture) : null;
    const foot = def && px ? drawnFoot(content.catalog, def, (x, y) => (px.data[(y * px.width + x) * 4 + 3] ?? 0) >= 40) : null;
    this.feet.set(tile, foot);
    return foot;
  }

  /** Os pixels da folha inteira (uma leitura por folha). */
  private sheetPixels(sheet: string, texture: Phaser.Textures.Texture): { data: Uint8ClampedArray; width: number } | null {
    if (this.pixels.has(sheet)) return this.pixels.get(sheet)!;
    const img = texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    let out: { data: Uint8ClampedArray; width: number } | null = null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      out = { data: ctx.getImageData(0, 0, img.width, img.height).data, width: img.width };
    } catch {
      out = null; // sem acesso aos pixels: as sombras ficam na base da célula
    }
    this.pixels.set(sheet, out);
    return out;
  }

  private shadowImage(x: number, y: number, w: number): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, SHADOW_TEXTURE).setDisplaySize(w, this.cfg.shadowHeight).setDepth(FLOOR_FX_DEPTH).setAlpha(this.cfg.shadowAlpha);
  }

  destroy(): void {
    this.statics.forEach((o) => o.destroy());
    this.clearWallShadow();
    this.actorShadows.forEach((o) => o.destroy());
    this.windowGfx?.destroy();
    this.vignette.destroy();
  }
}
