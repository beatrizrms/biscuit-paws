// Acabamento das cenas ao ar livre (decisão 348): o chão pintado numa imagem só, os tufos e plantas, a sombra que o sol
// joga (das peças, numa imagem; de quem anda, o próprio desenho inclinado), a luz quente do canto e a água do chafariz.
// As contas são do núcleo (src/core/scenery.ts e fountain.ts); os números, de data/scenery.json.
import Phaser from 'phaser';
import { fountainFrames } from '../core/fountain';
import { DEPTH, type MapData, type MapSprite, type ResolvedMap } from '../core/map';
import { createRng } from '../core/rng';
import { seasonalTile } from '../core/calendar';
import { anchorOf, baseOf, groundCells, paintBed, paintGround, shearParts, sunStrength, trimmed, tuftPixels, type MapScenery, type Pixels } from '../core/scenery';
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
  /** Some com um móvel na célula. */
  yields?: boolean;
}

/** O pedaço do mapa com acabamento (o mapa inteiro, ou só um cômodo), em células. */
interface Region {
  c: number;
  r: number;
  cols: number;
  rows: number;
}

export class SceneryLayer {
  private things: Phaser.GameObjects.GameObject[] = [];
  private shadows: Phaser.GameObjects.Image | null = null;
  private glow: Phaser.GameObjects.Image | null = null;
  /** A sombra de cada um que anda: duas caixas (giro e escala, giro) inclinam o próprio desenho. */
  private walkers: { box: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image }[] = [];
  private active = false;
  /** O chão de cada mapa (estação e piso em que foi pintado): só refaz se mudar. */
  private painted = new Map<string, { key: string; plants: Plant[] }>();
  private plants: Plant[] = [];
  private region: Region = { c: 0, r: 0, cols: 0, rows: 0 };
  private tileSize = 32;

  /** `tag`: separa as imagens geradas de quem usa ao mesmo tempo (o mundo fica parado atrás dos mini games). */
  constructor(private scene: Phaser.Scene, private tag = '') {}

  private key(name: string, mapId = ''): string {
    return name + this.tag + mapId;
  }

  /**
   * Refaz com o mapa. `restored`: o cômodo está reformado? (acabamento só de um cômodo). Devolve que peças do piso ele
   * pintou (os tiles delas não precisam ser desenhados), ou null.
   */
  setMap(map: ResolvedMap, data: MapData, season: string, restored: (room: string) => boolean): ((s: MapSprite) => boolean) | null {
    this.things.forEach((o) => o.destroy());
    this.things = [];
    this.shadows = null;
    this.walkers.forEach((w) => w.box.destroy());
    this.walkers = [];
    this.glow?.destroy();
    this.glow = null;
    this.addFountains(map);
    const cfg = content.scenery.maps[map.id];
    this.active = false;
    // Ao sair, o chão pintado fica guardado: voltar é na hora (só a primeira entrada de cada estação pinta).
    if (!cfg || (cfg.room && !restored(cfg.room))) return null;
    const area = cfg.room ? content.rooms.rooms.find((r) => r.id === cfg.room)?.area : undefined;
    this.region = area ? { c: area.from[0], r: area.from[1], cols: area.to[0] - area.from[0] + 1, rows: area.to[1] - area.from[1] + 1 } : { c: 0, r: 0, cols: map.cols, rows: map.rows };
    this.tileSize = map.tileSize;
    if (!this.paint(map, data, season, cfg)) return null;
    this.active = true;
    const [x0, y0] = [this.region.c * map.tileSize, this.region.r * map.tileSize];
    this.things.push(this.scene.add.image(x0, y0, this.key(GROUND, map.id)).setOrigin(0).setScale(1 / RES).setDepth(GROUND_DEPTH));
    // Um móvel posto em cima da planta: ela some até ele sair.
    const taken = new Set(map.sprites.filter((s) => s.obj && s.depth >= STANDING).map((s) => `${s.col},${s.row}`));
    const shown = this.plants.map((p) => !p.yields || !taken.has(`${Math.floor(p.x / map.tileSize)},${Math.floor((p.y - 1) / map.tileSize)}`));
    this.plants.forEach((p, i) => {
      if (shown[i]) this.things.push(this.scene.add.image(Math.round(p.x * RES - p.w / 2) / RES, p.y - p.h / RES, this.key(PLANTS, map.id), i).setOrigin(0).setScale(1 / RES).setDepth(p.y));
    });
    this.castShadows(map, cfg, this.plants.filter((_, i) => shown[i]));
    this.addGlow();
    return (s) => s.depth <= DEPTH.floorOverlay && this.inRegion(s);
  }

  private inRegion(s: { col: number; row: number }): boolean {
    const { c, r, cols, rows } = this.region;
    return s.col >= c && s.col < c + cols && s.row >= r && s.row < r + rows;
  }

  // ---------- Chão e plantas ----------

  private paint(map: ResolvedMap, data: MapData, season: string, cfg: MapScenery): boolean {
    const { region } = this;
    const [ground$, plants$] = [this.key(GROUND, map.id), this.key(PLANTS, map.id)];
    const floor = map.sprites.filter((s) => s.depth <= DEPTH.floorOverlay && this.inRegion(s));
    // As peças entram na chave só pelo lugar das que seguram plantas ou os anéis.
    const anchors = [...new Set([...cfg.plants, ...(cfg.beds?.list ?? []), ...(cfg.ground.rings ? [cfg.ground.rings] : [])].flatMap((p) => p.of ?? []))].map((id) => baseOf(data, content.catalog, id)?.join(',') ?? '-');
    const key = `${season}|${floor.map((s) => s.frame).join(',')}|${anchors.join(';')}`;
    const before = this.painted.get(map.id);
    if (before?.key === key && this.scene.textures.exists(ground$) && this.scene.textures.exists(plants$)) {
      this.plants = before.plants;
      return true;
    }

    const ts = map.tileSize;
    const w = region.cols * ts * RES;
    const h = region.rows * ts * RES;
    const [ox, oy] = [region.c * ts, region.r * ts];
    const [canvas, ctx] = makeCanvas(w, h);
    if (!ctx) return false;
    for (const s of floor) this.drawCell(ctx, s, (s.col - region.c) * ts * RES, (s.row - region.r) * ts * RES, ts * RES);
    const image = ctx.getImageData(0, 0, w, h);
    const rng = createRng(cfg.seed);
    const ring = cfg.ground.rings;
    const at = ring && baseOf(data, content.catalog, ring.of);
    const top = (this.horizon(map, cfg) - oy) * RES;
    const all = groundCells(data, cfg.ground.kinds);
    const cells = Int8Array.from({ length: region.cols * region.rows }, (_, i) => all[(region.r + Math.floor(i / region.cols)) * map.cols + region.c + (i % region.cols)]!);
    const lawn = cfg.ground.lawn?.color[season] ? this.tileArt(cfg.ground.lawn.tile) : null;
    const ground = paintGround({ lawn, px: image.data, w, h, cells, cell: ts * RES, top, res: RES, center: at ? [at[0] - ox, at[1] - oy + (ring.dy ?? 0)] : null }, cfg.ground, season, rng);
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
          const t = tuftPixels(rng, rng.int(1, 4), ground.grass);
          if (tufts.flat) stamp(image, t, Math.round((i % w) - t.w / 2), Math.floor(i / w) - t.h);
          else this.plants.push({ ...t, x: ox + (i % w) / RES, y: oy + Math.floor(i / w) / RES, shadow: false });
        }
      }
    }
    for (const b of cfg.beds?.list ?? []) {
      const foot = anchorOf(data, content.catalog, b);
      const color = (list: Record<string, [number, number, number]>) => list[season] ?? list.default!;
      if (foot) paintBed(image.data, w, { x: Math.round((foot[0] + b.from - ox) * RES), y: Math.round((foot[1] - oy) * RES), w: (b.to - b.from) * RES, h: b.depth * RES }, color(cfg.beds!.soil), color(cfg.beds!.edge), rng);
    }
    ctx.putImageData(image, 0, 0);
    const art = new Map<string, Pixels | null>();
    for (const p of cfg.plants) {
      const foot = anchorOf(data, content.catalog, p);
      if (!foot || p.notIn?.includes(season)) continue;
      const key = `${p.tile}|${p.flip ?? false}`;
      if (!art.has(key)) art.set(key, this.plantArt(map.id, p.tile, season, p.flip));
      const plant = art.get(key);
      if (plant) this.plants.push({ ...plant, x: foot[0] + p.dx, y: foot[1] + p.dy, shadow: true, yields: p.yields });
    }
    this.replaceTexture(ground$, canvas);
    this.packPlants(plants$);
    this.painted.set(map.id, { key, plants: this.plants });
    return true;
  }

  /** A primeira linha que é chão (abaixo do céu e da sebe do fundo), em px do jogo. */
  private horizon(map: ResolvedMap, cfg: MapScenery): number {
    if (cfg.top !== undefined) return cfg.top * map.tileSize;
    const walls = map.sprites.filter((s) => s.depth === 1 && !s.obj);
    return walls.length > 0 ? (Math.max(...walls.map((s) => s.row)) + 1) * map.tileSize : 0;
  }

  /** O desenho de uma planta, na versão da estação. */
  private plantArt(mapId: string, tile: string, season: string, flip = false): Pixels | null {
    const { catalog, seasons } = content;
    // O jardim fica dentro do mapa do café, que não muda com a estação: lá valem as regras da rua.
    const cfg = seasons.maps[mapId] ?? seasons.maps['map.street'];
    const art = this.tileArt((cfg && seasonalTile(cfg, season, seasons.base, tile, (t) => !!catalog.tiles[t])) ?? tile);
    return art && trimmed(art, flip);
  }

  /** Os px de um tile inteiro. */
  private tileArt(tile: string): Pixels | null {
    const { catalog } = content;
    const def = catalog.tiles[tile];
    if (!def) return null;
    const size = content.catalog.tileSize * RES;
    const [w, h] = [def.w * size, def.h * size];
    const [, ctx] = makeCanvas(w, h);
    if (!ctx) return null;
    for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) this.drawCell(ctx, { sheet: def.sheet, frame: frameOf(catalog, def, dx, dy) }, dx * size, dy * size, size);
    return { w, h, px: ctx.getImageData(0, 0, w, h).data };
  }

  /** Todas as plantas numa folha só (um desenho para a placa de vídeo). */
  private packPlants(key: string): void {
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
    const texture = this.replaceTexture(key, canvas);
    this.plants.forEach((p, i) => texture?.add(i, 0, spots[i]![0], spots[i]![1], p.w, p.h));
  }

  // ---------- Sol ----------

  /** A silhueta de cada peça em pé (e das plantas), deitada a partir da base, tudo numa imagem de uma cor só. */
  private castShadows(map: ResolvedMap, cfg: MapScenery, plants: readonly Plant[]): void {
    const ts = map.tileSize * RES;
    const { sun } = content.scenery;
    const { region } = this;
    const [ox, oy] = [region.c * ts, region.r * ts];
    const horizon = this.horizon(map, cfg) * RES;
    const [canvas, ctx] = makeCanvas(region.cols * ts, region.rows * ts);
    if (!ctx) return;
    const lay = (img: HTMLCanvasElement, x: number, y: number, foot: number) => {
      // O ponto (x, y) da peça, a h px da base, cai em (x + dx * h, base - dy * h).
      ctx.setTransform(1, 0, -sun.dx, sun.dy, x + sun.dx * foot, y + foot - sun.dy * foot);
      ctx.drawImage(img, 0, 0);
    };
    const pieces = new Map<string, MapSprite[]>();
    for (const s of map.sprites) if (s.obj && s.depth >= STANDING && this.inRegion(s) && !s.obj.startsWith('marker.') && !sun.noShadow.some((t) => s.tile.startsWith(t))) pieces.set(s.obj, [...(pieces.get(s.obj) ?? []), s]);
    for (const cells of pieces.values()) {
      const c0 = Math.min(...cells.map((s) => s.col));
      const r0 = Math.min(...cells.map((s) => s.row));
      // Em cima de outra peça (lift) não joga sombra no chão; fora da grade (nudge), a sombra vai junto.
      const dy = cells[0]!.dy ?? 0;
      if (Math.abs(cells[0]!.depth + dy - (Math.max(...cells.map((s) => s.row)) + 1) * map.tileSize) > 0.5) continue;
      const [piece, pctx] = makeCanvas((Math.max(...cells.map((s) => s.col)) - c0 + 1) * ts, (Math.max(...cells.map((s) => s.row)) - r0 + 1) * ts);
      if (!pctx) continue;
      for (const s of cells) this.drawCell(pctx, s, (s.col - c0) * ts, (s.row - r0) * ts, ts);
      lay(piece, c0 * ts - ox + (cells[0]!.dx ?? 0) * RES, r0 * ts - oy - dy * RES, lastRow(pctx, piece.width, piece.height) - 1);
    }
    for (const p of plants) {
      if (!p.shadow) continue;
      const [piece, pctx] = makeCanvas(p.w, p.h);
      pctx?.putImageData(new ImageData(p.px as Uint8ClampedArray<ArrayBuffer>, p.w, p.h), 0, 0);
      lay(piece, Math.round(p.x * RES - p.w / 2) - ox, p.y * RES - p.h - oy, p.h - 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = sun.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Nada de sombra no céu e na sebe do fundo.
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, horizon - oy);
    this.replaceTexture(this.key(SHADOWS), canvas);
    this.shadows = this.scene.add.image(ox / RES, oy / RES, this.key(SHADOWS)).setOrigin(0).setScale(1 / RES).setDepth(SUN_DEPTH);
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
    // Quem joga é o primeiro da lista: dentro do café, a luz do jardim não entra.
    const { c, r, cols, rows } = this.region;
    const ts = this.tileSize;
    const inside = (a: { x: number; y: number }) => a.x >= c * ts && a.x < (c + cols) * ts && a.y >= r * ts && a.y <= (r + rows) * ts;
    this.glow?.setAlpha(actors[0] && inside(actors[0]) ? sun.glow.alpha * on : 0);
    const color = rgbToHex(hexToRgb(sun.color));
    const lean = shearParts(sun.dx, sun.dy);
    let n = 0;
    for (const a of actors) {
      const s = a.sprite;
      if (!s?.active || !a.visible || on <= 0 || !inside(a)) continue;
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

  /** Fim da cena: solta as imagens geradas (as do mundo ficam: ele volta ao mesmo mapa). */
  destroy(): void {
    this.active = false;
    this.things.forEach((o) => o.destroy());
    this.walkers.forEach((w) => w.box.destroy());
    this.glow?.destroy();
    [this.things, this.walkers, this.shadows, this.glow] = [[], [], null, null];
    for (const key of [this.key(SHADOWS), ...[...this.painted.keys()].flatMap((id) => [this.key(GROUND, id), this.key(PLANTS, id)])]) if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    this.painted.clear();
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
