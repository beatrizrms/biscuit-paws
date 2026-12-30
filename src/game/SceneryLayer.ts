// Acabamento das cenas ao ar livre (decisão 346): o chão pintado numa imagem só, os tufos e plantas, a sombra que o sol
// joga (das peças, numa imagem; de quem anda, o próprio desenho inclinado), a luz quente do canto e a água do chafariz.
// As contas são do núcleo (src/core/scenery.ts e fountain.ts); os números, de data/scenery.json.
import Phaser from 'phaser';
import { fountainFrames } from '../core/fountain';
import type { MapData, MapSprite, ResolvedMap } from '../core/map';
import { createRng } from '../core/rng';
import { seasonalTile } from '../core/calendar';
import { baseOf, groundCells, paintGround, shearParts, sunStrength, trimmed, tuftPixels, type Pixels } from '../core/scenery';
import { frameOf } from '../core/tiles';
import { hexToRgb, rgbToHex } from '../core/time';
import { content } from './content';
import type { GroundShadow } from './groundShadow';
import { fixedScreenRect } from './screen';

const GROUND = 'scenery-ground';
const PLANTS = 'scenery-plants';
const SHADOWS = 'scenery-shadows';
const GLOW = 'scenery-glow';
/** O chão pintado fica no lugar do piso; a sombra do sol, logo acima da de contato (FLOOR_FX_DEPTH = 0,7). */
const GROUND_DEPTH = 0.01;
const SUN_DEPTH = 0.705;
const GLOW_DEPTH = 148_900;
/** Px da imagem por px do jogo (a arte de 64 px por tile). */
const RES = 2;
/** Peça que fica em pé no chão: a partir desta profundidade a ordem é pela base (y-sort). */
const STANDING = 32;

interface Plant extends Pixels {
  /** Meio da base, em px do jogo. */
  x: number;
  y: number;
  shadow: boolean;
}

export class SceneryLayer {
  private things: Phaser.GameObjects.GameObject[] = [];
  private shadows: Phaser.GameObjects.Image | null = null;
  private glow: Phaser.GameObjects.Image | null = null;
  /** A sombra de cada um que anda: duas caixas (giro e escala, giro) inclinam o próprio desenho. */
  private walkers: { box: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image }[] = [];
  private active = false;
  /** O chão desenhado agora (mapa, estação e piso): só refaz se mudar. */
  private groundKey = '';
  private plants: Plant[] = [];

  constructor(private scene: Phaser.Scene) {}

  /** Refaz com o mapa. Devolve se pintou o piso (aí os tiles dele não precisam ser desenhados). */
  setMap(map: ResolvedMap, data: MapData, season: string): boolean {
    this.things.forEach((o) => o.destroy());
    this.things = [];
    this.shadows = null;
    this.walkers.forEach((w) => w.box.destroy());
    this.walkers = [];
    this.glow?.destroy();
    this.glow = null;
    this.addFountains(map);
    const cfg = content.scenery.maps[map.id];
    this.active = !!cfg;
    // Ao sair, o chão pintado fica guardado: voltar é na hora (só a primeira entrada de cada estação pinta).
    if (!cfg) return false;
    if (!this.paint(map, data, season)) {
      this.active = false;
      return false;
    }
    this.things.push(this.scene.add.image(0, 0, GROUND).setOrigin(0).setScale(1 / RES).setDepth(GROUND_DEPTH));
    this.plants.forEach((p, i) => this.things.push(this.scene.add.image(Math.round(p.x * RES - p.w / 2) / RES, p.y - p.h / RES, PLANTS, i).setOrigin(0).setScale(1 / RES).setDepth(p.y)));
    this.castShadows(map);
    this.addGlow();
    return true;
  }

  // ---------- Chão e plantas ----------

  private paint(map: ResolvedMap, data: MapData, season: string): boolean {
    const cfg = content.scenery.maps[map.id]!;
    const floor = map.sprites.filter((s) => s.depth === 0);
    // As peças entram na chave só pelo lugar das que seguram plantas ou os anéis.
    const anchors = [...new Set([...cfg.plants.map((p) => p.of), ...(cfg.ground.rings ? [cfg.ground.rings.of] : [])])].map((id) => baseOf(data, content.catalog, id)?.join(',') ?? '-');
    const key = `${map.id}|${season}|${floor.map((s) => s.frame).join(',')}|${anchors.join(';')}`;
    if (key === this.groundKey && this.scene.textures.exists(GROUND) && this.scene.textures.exists(PLANTS)) return true;

    const ts = map.tileSize;
    const w = map.cols * ts * RES;
    const h = map.rows * ts * RES;
    const [canvas, ctx] = makeCanvas(w, h);
    if (!ctx) return false;
    for (const s of floor) this.drawCell(ctx, s, s.col * ts * RES, s.row * ts * RES, ts * RES);
    const image = ctx.getImageData(0, 0, w, h);
    const rng = createRng(cfg.seed);
    const ring = cfg.ground.rings;
    const at = ring && baseOf(data, content.catalog, ring.of);
    const top = this.horizon(map) * RES;
    const ground = paintGround({ px: image.data, w, h, cells: groundCells(data), cell: ts * RES, top, res: RES, center: at ? [at[0], at[1] + (ring.dy ?? 0)] : null }, cfg.ground, season, rng);
    this.plants = [];
    const tufts = cfg.ground.tufts;
    if (tufts && !tufts.noTufts?.includes(season)) {
      const pick = (list: number[]) => list[rng.int(0, list.length - 1)]!;
      // Os da beira são do chão; os soltos ficam em pé (quem passa atrás some até o tornozelo).
      if (ground.edge.length > 0) {
        for (let k = 0; k < tufts.edge; k++) {
          const i = pick(ground.edge);
          const t = tuftPixels(rng, rng.int(2, 5), ground.grass);
          stamp(image, t, Math.round((i % w) - t.w / 2), Math.floor(i / w) + 4 - t.h);
        }
      }
      if (ground.open.length > 0) {
        for (let k = 0; k < tufts.open; k++) {
          const i = pick(ground.open);
          this.plants.push({ ...tuftPixels(rng, rng.int(1, 4), ground.grass), x: (i % w) / RES, y: Math.floor(i / w) / RES, shadow: false });
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    const art = new Map<string, Pixels | null>();
    for (const p of cfg.plants) {
      const foot = baseOf(data, content.catalog, p.of);
      if (!foot || p.notIn?.includes(season)) continue;
      const key = `${p.tile}|${p.flip ?? false}`;
      if (!art.has(key)) art.set(key, this.plantArt(map.id, p.tile, season, p.flip));
      const plant = art.get(key);
      if (plant) this.plants.push({ ...plant, x: foot[0] + p.dx, y: foot[1] + p.dy, shadow: true });
    }
    this.replaceTexture(GROUND, canvas);
    this.packPlants();
    this.groundKey = key;
    return true;
  }

  /** A primeira linha que é chão (abaixo do céu e da sebe do fundo), em px do jogo. */
  private horizon(map: ResolvedMap): number {
    const walls = map.sprites.filter((s) => s.depth === 1 && !s.obj);
    return walls.length > 0 ? (Math.max(...walls.map((s) => s.row)) + 1) * map.tileSize : 0;
  }

  /** O desenho de uma planta, na versão da estação. */
  private plantArt(mapId: string, tile: string, season: string, flip = false): Pixels | null {
    const { catalog, seasons } = content;
    const cfg = seasons.maps[mapId];
    const def = catalog.tiles[(cfg && seasonalTile(cfg, season, seasons.base, tile, (t) => !!catalog.tiles[t])) ?? tile];
    if (!def) return null;
    const size = content.catalog.tileSize * RES;
    const [w, h] = [def.w * size, def.h * size];
    const [, ctx] = makeCanvas(w, h);
    if (!ctx) return null;
    for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) this.drawCell(ctx, { sheet: def.sheet, frame: frameOf(catalog, def, dx, dy) }, dx * size, dy * size, size);
    return trimmed({ w, h, px: ctx.getImageData(0, 0, w, h).data }, flip);
  }

  /** Todas as plantas numa folha só (um desenho para a placa de vídeo). */
  private packPlants(): void {
    const width = 1024;
    let [x, y, row] = [0, 0, 0];
    const spots = this.plants.map((p) => {
      if (x + p.w > width) [x, y, row] = [0, y + row + 1, 0];
      const spot = [x, y] as const;
      x += p.w + 1;
      row = Math.max(row, p.h);
      return spot;
    });
    const [canvas, ctx] = makeCanvas(width, Math.max(1, y + row));
    this.plants.forEach((p, i) => ctx?.putImageData(new ImageData(p.px as Uint8ClampedArray<ArrayBuffer>, p.w, p.h), spots[i]![0], spots[i]![1]));
    const texture = this.replaceTexture(PLANTS, canvas);
    this.plants.forEach((p, i) => texture?.add(i, 0, spots[i]![0], spots[i]![1], p.w, p.h));
  }

  // ---------- Sol ----------

  /** A silhueta de cada peça em pé (e das plantas), deitada a partir da base, tudo numa imagem de uma cor só. */
  private castShadows(map: ResolvedMap): void {
    const ts = map.tileSize * RES;
    const { sun } = content.scenery;
    const [canvas, ctx] = makeCanvas(map.cols * ts, map.rows * ts);
    if (!ctx) return;
    const lay = (img: HTMLCanvasElement, x: number, y: number, foot: number) => {
      // O ponto (x, y) da peça, a h px da base, cai em (x + dx * h, base - dy * h).
      ctx.setTransform(1, 0, -sun.dx, sun.dy, x + sun.dx * foot, y + foot - sun.dy * foot);
      ctx.drawImage(img, 0, 0);
    };
    const pieces = new Map<string, MapSprite[]>();
    for (const s of map.sprites) if (s.obj && s.depth >= STANDING && !s.dy) pieces.set(s.obj, [...(pieces.get(s.obj) ?? []), s]);
    for (const cells of pieces.values()) {
      const c0 = Math.min(...cells.map((s) => s.col));
      const r0 = Math.min(...cells.map((s) => s.row));
      const [piece, pctx] = makeCanvas((Math.max(...cells.map((s) => s.col)) - c0 + 1) * ts, (Math.max(...cells.map((s) => s.row)) - r0 + 1) * ts);
      if (!pctx) continue;
      for (const s of cells) this.drawCell(pctx, s, (s.col - c0) * ts, (s.row - r0) * ts, ts);
      lay(piece, c0 * ts + (cells[0]!.dx ?? 0) * RES, r0 * ts, lastRow(pctx, piece.width, piece.height) - 1);
    }
    for (const p of this.plants) {
      if (!p.shadow) continue;
      const [piece, pctx] = makeCanvas(p.w, p.h);
      pctx?.putImageData(new ImageData(p.px as Uint8ClampedArray<ArrayBuffer>, p.w, p.h), 0, 0);
      lay(piece, Math.round(p.x * RES - p.w / 2), p.y * RES - p.h, p.h - 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = sun.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Nada de sombra no céu e na sebe do fundo.
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, this.horizon(map) * RES);
    this.replaceTexture(SHADOWS, canvas);
    this.shadows = this.scene.add.image(0, 0, SHADOWS).setOrigin(0).setScale(1 / RES).setDepth(SUN_DEPTH);
    this.things.push(this.shadows);
  }

  private addGlow(): void {
    const tex = this.scene.textures;
    if (!tex.exists(GLOW)) {
      const [canvas, ctx] = makeCanvas(160, 90);
      if (!ctx) return;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 160);
      const [r, gr, b] = hexToRgb(content.scenery.sun.glow.color);
      g.addColorStop(0, `rgba(${r},${gr},${b},1)`);
      g.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 160, 90);
      tex.addCanvas(GLOW, canvas)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    this.glow = this.scene.add.image(0, 0, GLOW).setOrigin(0).setScrollFactor(0).setDepth(GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
    this.refit();
  }

  /** A câmera mudou de zoom: a luz volta a cobrir a tela inteira. */
  refit(): void {
    const view = fixedScreenRect(this.scene);
    this.glow?.setPosition(view.x, view.y).setDisplaySize(view.w, view.h);
  }

  /** A cada quadro: a sombra de quem anda e a força do sol. */
  update(actors: readonly GroundShadow[], daylight: number, weather: string): void {
    if (!this.active) return;
    const { sun } = content.scenery;
    const on = sunStrength(sun, daylight, weather);
    this.shadows?.setAlpha(sun.alpha * on);
    this.glow?.setAlpha(sun.glow.alpha * on);
    const color = rgbToHex(hexToRgb(sun.color));
    const lean = shearParts(sun.dx, sun.dy);
    let n = 0;
    for (const a of actors) {
      const s = a.sprite;
      if (!s?.active || !a.visible || on <= 0) continue;
      let w = this.walkers[n];
      if (!w) {
        const img = this.scene.add.image(0, 0, s.texture.key);
        w = { img, box: this.scene.add.container(0, 0, [img]).setRotation(lean.outer).setScale(lean.sx, lean.sy).setDepth(SUN_DEPTH + 0.001) };
        img.setRotation(lean.inner).setTintFill(color);
        this.walkers.push(w);
      }
      n++;
      // A origem do desenho vai para os pés: é em volta deles que a sombra deita.
      const foot = (a.y + a.h * 0.2 - (s.y - s.displayHeight * s.originY)) / s.displayHeight;
      w.img.setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, foot).setScale(s.scaleX, s.scaleY).setFlipX(s.flipX);
      w.box.setPosition(s.x, a.y + a.h * 0.2).setAlpha(sun.alpha * on * s.alpha).setVisible(true);
    }
    for (; n < this.walkers.length; n++) this.walkers[n]!.box.setVisible(false);
  }

  // ---------- Água ----------

  /** A água dos chafarizes do mapa (data/scenery.json: fountains), por cima da peça: só os pixels de água, animados. */
  private addFountains(map: ResolvedMap): void {
    const ts = map.tileSize * RES;
    for (const [tile, cfg] of Object.entries(content.scenery.fountains)) {
      const def = content.catalog.tiles[tile];
      const all = map.sprites.filter((s) => s.obj && s.tile === tile);
      if (!def || all.length === 0) continue;
      const w = def.w * ts;
      const h = def.h * ts;
      const key = `water:${tile}`;
      if (!this.scene.textures.exists(key)) {
        const [, ctx] = makeCanvas(w, h);
        if (!ctx) continue;
        for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) this.drawCell(ctx, { sheet: def.sheet, frame: frameOf(content.catalog, def, dx, dy) }, dx * ts, dy * ts, ts);
        const frames = fountainFrames(ctx.getImageData(0, 0, w, h).data, w, h, cfg);
        const [sheet, sctx] = makeCanvas(w * 4, h * Math.ceil(frames.length / 4));
        frames.forEach((px, i) => sctx?.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, w, h), (i % 4) * w, Math.floor(i / 4) * h));
        const texture = this.scene.textures.addCanvas(key, sheet);
        frames.forEach((_, i) => texture?.add(i, 0, (i % 4) * w, Math.floor(i / 4) * h, w, h));
      }
      if (!this.scene.anims.exists(key)) this.scene.anims.create({ key, frames: Array.from({ length: cfg.frames }, (_, frame) => ({ key, frame })), frameRate: cfg.fps, repeat: -1 });
      for (const id of new Set(all.map((s) => s.obj!))) {
        const cells = all.filter((s) => s.obj === id);
        const x = Math.min(...cells.map((s) => s.col)) * map.tileSize + (cells[0]!.dx ?? 0);
        const y = Math.min(...cells.map((s) => s.row)) * map.tileSize - (cells[0]!.dy ?? 0);
        // Acima da neve da peça (a água corrente não acumula neve).
        this.things.push(this.scene.add.sprite(x, y, key, 0).setOrigin(0).setScale(1 / RES).setFlipX(!!cells[0]!.flipX).setDepth(cells[0]!.depth + 0.9).play(key));
      }
    }
  }

  // ---------- Utilidades ----------

  private drawCell(ctx: CanvasRenderingContext2D, s: Pick<MapSprite, 'sheet' | 'frame' | 'flipX'>, x: number, y: number, size: number): void {
    const f = this.scene.textures.getFrame(s.sheet, s.frame);
    if (!f) return;
    ctx.save();
    ctx.translate(s.flipX ? x + size : x, y);
    if (s.flipX) ctx.scale(-1, 1);
    ctx.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, size, size);
    ctx.restore();
  }

  private replaceTexture(key: string, canvas: HTMLCanvasElement): Phaser.Textures.CanvasTexture | null {
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    return this.scene.textures.addCanvas(key, canvas);
  }
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx) ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

/** Copia os pixels desenhados de `p` para dentro da imagem. */
function stamp(image: ImageData, p: Pixels, x: number, y: number): void {
  for (let v = 0; v < p.h; v++) {
    for (let u = 0; u < p.w; u++) {
      const from = (v * p.w + u) * 4;
      if (!p.px[from + 3] || x + u < 0 || x + u >= image.width || y + v < 0 || y + v >= image.height) continue;
      image.data.set(p.px.subarray(from, from + 4), ((y + v) * image.width + x + u) * 4);
    }
  }
}

/** A última linha desenhada (px), mais um. */
function lastRow(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  const { data } = ctx.getImageData(0, 0, w, h);
  for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]! > 100) return y + 1;
  return h;
}
