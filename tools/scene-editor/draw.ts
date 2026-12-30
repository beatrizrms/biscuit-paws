// Desenha a cena como o jogo: as mesmas células (layoutMap), a mesma ordem, a neve e as sombras do chão.
import { ambienceOf, drawnFoot, type AmbienceConfig, type DrawnFoot } from '../../src/core/ambience';
import { layoutMap, type MapData, type MapSprite } from '../../src/core/map';
import { frameOf, sheetResolution, type TileCatalog, type TileDef } from '../../src/core/tiles';
import { signsOnSheets, type MapSign } from '../../src/core/signs';
import { sheetWithSigns } from '../../src/game/signArt';
import { snowCapCanvas, snowCapCells } from '../../src/game/snowCapArt';

/** Pixels da tela por pixel do mundo: a arte em 64 px por célula aparece inteira. */
export const K = 2;
/** Como no jogo (groundShadow.ts): acima do piso, abaixo das paredes e das peças. */
const FLOOR_FX = 0.7;

export interface Sheets {
  image(sheet: string): HTMLImageElement | HTMLCanvasElement | undefined;
  /** Escreve os letreiros nas fachadas, como o jogo faz ao abrir. */
  write(signs: readonly MapSign[]): void;
  solid(sheet: string, x: number, y: number): boolean;
}

/** Carrega as folhas do catálogo; as que faltam ficam de fora (`missing`). */
export async function loadSheets(catalog: TileCatalog, seasons: readonly string[]): Promise<Sheets & { missing: string[] }> {
  const images = new Map<string, HTMLImageElement>();
  const pixels = new Map<string, ImageData>();
  const signed = new Map<string, HTMLCanvasElement>();
  const missing: string[] = [];
  await Promise.all(Object.entries(catalog.sheets).map(([id, s]) => new Promise<void>((done) => {
    const img = new Image();
    img.onload = () => { images.set(id, img); done(); };
    img.onerror = () => { missing.push(id); done(); };
    img.src = `/${s.image}`;
  })));
  return {
    missing,
    image: (id) => signed.get(id) ?? images.get(id),
    write(signs) {
      signed.clear();
      for (const [id, list] of signsOnSheets(catalog, signs, seasons)) {
        const img = images.get(id);
        if (img) signed.set(id, sheetWithSigns(img, list));
      }
    },
    solid(id, x, y) {
      const img = images.get(id);
      if (!img) return false;
      let data = pixels.get(id);
      if (!data) {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0);
        data = ctx.getImageData(0, 0, img.width, img.height);
        pixels.set(id, data);
      }
      return (data.data[(y * data.width + x) * 4 + 3] ?? 0) >= 40;
    },
  };
}

export class Painter {
  private feet = new Map<string, DrawnFoot | null>();
  private caps = new Map<string, HTMLCanvasElement | null>();

  constructor(
    private catalog: TileCatalog,
    private sheets: Sheets,
    private ambience: AmbienceConfig,
  ) {}

  private frameXY(sheet: string, frame: number): { fs: number; x: number; y: number } {
    const fs = this.catalog.tileSize * sheetResolution(this.catalog, sheet);
    const { columns } = this.catalog.sheets[sheet]!;
    return { fs, x: (frame % columns) * fs, y: Math.floor(frame / columns) * fs };
  }

  private sprite(ctx: CanvasRenderingContext2D, s: MapSprite, ts: number): void {
    const img = this.sheets.image(s.sheet);
    if (!img) return;
    const { fs, x, y } = this.frameXY(s.sheet, s.frame);
    ctx.save();
    ctx.translate((s.col * ts + (s.dx ?? 0) + (s.flipX ? ts : 0)) * K, (s.row * ts - (s.dy ?? 0)) * K);
    if (s.flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, x, y, fs, fs, 0, 0, ts * K, ts * K);
    ctx.restore();
  }

  private foot(tile: string): DrawnFoot | null {
    if (!this.feet.has(tile)) {
      const def = this.catalog.tiles[tile]!;
      this.feet.set(tile, drawnFoot(this.catalog, def, (x, y) => this.sheets.solid(def.sheet, x, y)));
    }
    return this.feet.get(tile)!;
  }

  /** Desenha o mapa e devolve as células das peças (para achar o que está embaixo do mouse). `faded`: mais claras. */
  paint(ctx: CanvasRenderingContext2D, map: MapData, faded: ReadonlySet<string>): MapSprite[] {
    const ts = map.tileSize;
    const drawn = layoutMap({ ...map, objects: map.objects.filter((o) => this.catalog.tiles[o.tile]) }, this.catalog);
    const layers: { depth: number; draw: () => void }[] = drawn.sprites.map((s) => ({
      depth: s.depth,
      draw: () => {
        ctx.globalAlpha = s.obj && faded.has(s.obj) ? 0.55 : 1;
        this.sprite(ctx, s, ts);
        ctx.globalAlpha = 1;
      },
    }));
    layers.push({ depth: FLOOR_FX, draw: () => this.floorFx(ctx, map) });
    for (const cap of drawn.snowCaps) {
      const parts = drawn.sprites.filter((s) => s.obj === cap.obj);
      const sheet = parts[0]?.sheet;
      if (!sheet || parts.some((p) => p.sheet !== sheet)) continue;
      const cells = snowCapCells(parts, cap.col);
      const key = `${sheet}:${cells.cells.map((p) => `${p.x},${p.y},${p.frame},${p.flipX}`).join(';')}`;
      if (!this.caps.has(key)) {
        const res = sheetResolution(this.catalog, sheet);
        this.caps.set(key, snowCapCanvas(cells, ts * res, res, (frame) => {
          const image = this.sheets.image(sheet);
          return image ? { image, ...this.frameXY(sheet, frame) } : null;
        }));
      }
      const art = this.caps.get(key);
      if (art) layers.push({ depth: cap.depth, draw: () => ctx.drawImage(art, (cap.col * ts + (cap.dx ?? 0)) * K, (cells.top * ts - cap.dy) * K, cells.cols * ts * K, cells.rows * ts * K) });
    }
    ctx.imageSmoothingEnabled = false;
    layers.sort((a, b) => a.depth - b.depth).forEach((l) => l.draw());
    return drawn.sprites.filter((s) => s.obj);
  }

  /** Sombra embaixo das peças e a faixa escura onde a parede encontra o piso. */
  private floorFx(ctx: CanvasRenderingContext2D, map: MapData): void {
    const cfg = this.ambience;
    const a = ambienceOf(map, this.catalog, cfg, map.lighting === 'indoor');
    ctx.save();
    for (const s of a.shadows) {
      const foot = this.foot(s.tile);
      const x = foot ? s.left + (foot.left + foot.right) / 2 : s.x;
      const y = foot ? s.top + foot.bottom - 1 : s.y;
      const w = foot ? (foot.right - foot.left) * cfg.shadowWidth + 4 : s.w;
      ctx.save();
      ctx.globalAlpha = cfg.shadowAlpha;
      ctx.translate(x * K, y * K);
      ctx.scale((w * K) / 64, (cfg.shadowHeight * K) / 64);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
      g.addColorStop(0, 'rgba(40,24,30,1)');
      g.addColorStop(0.55, 'rgba(40,24,30,0.6)');
      g.addColorStop(1, 'rgba(40,24,30,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-32, -32, 64, 64);
      ctx.restore();
    }
    for (const e of a.edges) {
      const [x, y, w, h] = [e.x * K, e.y * K, e.w * K, e.h * K];
      const g = e.wall === 'up' ? ctx.createLinearGradient(0, y, 0, y + h) : e.wall === 'left' ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(x + w, 0, x, 0);
      g.addColorStop(0, `rgba(40,24,30,${cfg.edgeAlpha})`);
      g.addColorStop(1, 'rgba(40,24,30,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const w of a.windows) {
      ctx.fillStyle = cfg.windowColor;
      ctx.globalAlpha = cfg.windowAlpha / 4;
      const cx = w.points.reduce((s, p) => s + p[0], 0) / 4;
      const cy = w.points.reduce((s, p) => s + p[1], 0) / 4;
      for (let i = 0; i < 4; i++) {
        const k = 1 - i * 0.12;
        ctx.beginPath();
        for (const [x, y] of w.points) ctx.lineTo((cx + (x - cx) * k) * K, (cy + (y - cy) * k) * K);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Uma peça sozinha, no maior tamanho que cabe no quadrado (miniatura da paleta) ou no tamanho da cena. */
  piece(ctx: CanvasRenderingContext2D, def: TileDef, x: number, y: number, cell: number, flipX = false): void {
    const img = this.sheets.image(def.sheet);
    if (!img) return;
    for (let dy = -(def.rise ?? 0); dy < def.h; dy++) {
      for (let dx = 0; dx < def.w; dx++) {
        const f = this.frameXY(def.sheet, frameOf(this.catalog, def, flipX ? def.w - 1 - dx : dx, dy));
        ctx.save();
        ctx.translate(x + (dx + (flipX ? 1 : 0)) * cell, y + dy * cell);
        if (flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, f.x, f.y, f.fs, f.fs, 0, 0, cell, cell);
        ctx.restore();
      }
    }
  }

  /** O pixel desenhado desta célula da peça, no ponto (px do mundo), tem desenho? */
  hits(s: MapSprite, wx: number, wy: number, ts: number): boolean {
    const x = wx - s.col * ts - (s.dx ?? 0);
    const y = wy - s.row * ts + (s.dy ?? 0);
    if (x < 0 || y < 0 || x >= ts || y >= ts) return false;
    const f = this.frameXY(s.sheet, s.frame);
    const k = f.fs / ts;
    return this.sheets.solid(s.sheet, f.x + Math.floor((s.flipX ? ts - x - 0.001 : x) * k), f.y + Math.floor(y * k));
  }
}
