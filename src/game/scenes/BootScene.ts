import Phaser from 'phaser';
import { vehicleArt } from '../../core/traffic';
import { itemIconKey } from '../careBubbles';
import { broom, content, emotes, serviceArt } from '../content';
import { preloadAudio } from '../audio/AudioManager';
import { t } from '../i18n';
import { GAME_HEIGHT, GAME_WIDTH, setupCamera } from '../screen';
import { initServices } from '../services';
import { startGame } from '../startGame';
import { catTexture, loadCatSheet } from '../entities/Cat';
import { npcTexture } from '../entities/Npc';
import { iconSheetKey } from '../icons';
import { insetSheetFrames, sheetFrameSize, writeSigns } from '../tileArt';
import tilesetsJson from '../../../data/tilesets.json';
import { preloadCreatorLayers } from '../playerLook';
import { ROBOT_IMAGE, ROBOT_KEY } from '../RobotVacuumView';
import { WAITER_DIRS, waiterImage, waiterKey } from '../WaiterRobotView';
import { themeColor, themeHex } from '../theme';
import { FONT } from '../fonts';

/**
 * Carrega a arte e o áudio (com barra de carregamento) e vai para a Home.
 * Atalhos de teste na URL: ?novo começa um jogo novo no slot 1; ?jogar continua o save mais recente (ou começa um novo).
 * Cada folha do catálogo vira uma textura com o id dela.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    setupCamera(this).centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    // Barra de carregamento (desenhada, sem arte).
    const w = 220;
    const x = (GAME_WIDTH - w) / 2;
    const y = GAME_HEIGHT / 2;
    this.add.text(GAME_WIDTH / 2, y - 16, t('boot.loading'), { fontFamily: FONT, fontSize: '16px', color: themeColor('--c-paper', '#fbf5e8') }).setOrigin(0.5);
    this.add.rectangle(x - 2, y - 2, w + 4, 12, themeHex('--c-ink2', '#6e6252')).setOrigin(0);
    this.add.rectangle(x, y, w, 8, themeHex('--c-paper2', '#f1e7d3')).setOrigin(0);
    const bar = this.add.rectangle(x, y, 1, 8, themeHex('--c-olive', '#7c8a4e')).setOrigin(0);
    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => bar.setSize(Math.max(1, Math.round(w * p)), 8));
    preloadAudio(this.load);
    const { sheets } = content.catalog;
    for (const [id, sheet] of Object.entries(sheets)) {
      const size = sheetFrameSize(id);
      this.load.spritesheet(id, sheet.image, { frameWidth: size, frameHeight: size });
    }
    // Todas as folhas dos gatos: os gerados pelas chegadas podem ter qualquer pelagem.
    // As de perto (closeups) são grandes: quem amplia o gato carrega a dele.
    const closeups = new Set(Object.values(content.catSprites.closeups ?? {}));
    for (const variant of Object.keys(content.catSprites.variants)) if (!closeups.has(variant)) loadCatSheet(this, variant);
    for (const npc of Object.values(content.npcs)) {
      this.load.spritesheet(npcTexture(npc.id), npc.sheet, { frameWidth: npc.frameWidth, frameHeight: npc.frameHeight });
    }
    this.load.image('broom', broom.image);
    // Partículas do clima (arte de 64 px: a folha do vento, o risco da chuva e o floco de neve; sem elas, o WeatherLayer
    // desenha as suas).
    this.load.image('weather-leaf', 'assets/fx/weather_leaf.png');
    this.load.image('weather-streak', 'assets/fx/weather_rain.png');
    this.load.image('weather-flake', 'assets/fx/weather_snow.png');
    this.load.image('broom_hold', broom.hold.image);
    this.load.image('emotes', emotes.image);
    for (const [name, path] of Object.entries(emotes.hd ?? {})) this.load.image(`emote_hd:${name}`, path);
    this.load.image(ROBOT_KEY, ROBOT_IMAGE);
    for (const dir of WAITER_DIRS) this.load.image(waiterKey(dir), waiterImage(dir));
    this.load.image('van_left', content.delivery.van.left);
    // O ônibus do ponto (sem a arte, o furgão faz o papel).
    const busArt = content.world.bus?.vehicle;
    if (busArt) this.load.image('bus_left', busArt.left);
    // Carros da rua (e o ônibus e o furgão passando), de lado para cada sentido.
    for (const v of content.world.traffic?.vehicles ?? []) {
      for (const dir of ['left', 'right'] as const) for (const art of vehicleArt(v, dir)) this.load.image(art.key, art.image);
    }
    // Ícones como texturas do Phaser (bebidas nas mãos e nos balões) e equipamentos animados.
    this.load.image(iconSheetKey(), content.icons.image);
    for (const [id, sheet] of Object.entries(content.icons.sheets ?? {})) this.load.image(iconSheetKey(id), sheet.image);
    // Itens com imagem própria nos balões dos gatos (health.json: care.bubbles, ex.: a varinha do pedido de brincar).
    for (const b of Object.values(content.health.care.bubbles)) {
      const item = b.item ? content.items[b.item] : undefined;
      if (item?.iconImage) this.load.image(itemIconKey(item.id), item.iconImage);
    }
    const art = serviceArt;
    for (const [k, path] of Object.entries({ bubble_normal: art.bubble.normal, bubble_impatient: art.bubble.impatient, bubble_furious: art.bubble.furious, coin16: art.coin, review_happy: art.review.happy, review_sad: art.review.sad, review_star: art.review.star })) this.load.image(k, path);
    art.bubble.waiting.forEach((p, i) => this.load.image(`bubble_wait_${i}`, p));
    art.progress.forEach((p, i) => this.load.image(`progress_${i}`, p));
    art.readyMarker.forEach((p, i) => this.load.image(`ready_${i}`, p));
    for (const sheet of tilesetsJson.sheets) {
      if ('animation' in sheet) {
        const size = sheetFrameSize(sheet.id);
        this.load.spritesheet(`anim:${sheet.id}`, sheet.image, { frameWidth: size, frameHeight: size });
      }
    }
    this.load.image('van_right', content.delivery.van.right);
    // Personagem: a frente de toda peça e a caminhada das completas (o criador mostra qualquer combinação; as poses vêm ao começar o jogo).
    preloadCreatorLayers(this.load);
  }

  async create(): Promise<void> {
    writeSigns(this);
    // As folhas de tiles sem as linhas do celular (cada quadro lê só a própria peça: tileArt.insetSheetFrames).
    for (const id of Object.keys(content.catalog.sheets)) insetSheetFrames(this, id);
    // Quadros da vassoura (tamanhos diferentes na mesma folha).
    const tex = this.textures.get('broom');
    for (const [name, [x, y, w, h]] of Object.entries(broom.frames)) tex.add(name, 0, x, y, w, h);
    const emoteTex = this.textures.get('emotes');
    for (const [name, [x, y, w, h]] of Object.entries(emotes.frames)) emoteTex.add(name, 0, x, y, w, h);
    // As fontes do jogo antes do texto desenhado no canvas (dicas do E, balões, mini games): sem elas, o Phaser
    // desenharia com a fonte reserva. Se o navegador não tiver a API, segue sem esperar.
    await Promise.all(['8px Monogram', '16px Monogram'].map((f) => document.fonts?.load(f).catch(() => [])));
    const { saves } = await initServices(this.game);
    const params = new URLSearchParams(window.location.search);
    if (params.has('novo')) {
      await startGame(this, { mode: 'new', slot: 'slot1' });
      return;
    }
    // Reiniciar o dia (pausa): o slot já tem a foto do começo do dia; carrega direto.
    const daySlot = params.get('dia');
    if (daySlot === 'slot1' || daySlot === 'slot2' || daySlot === 'slot3') {
      const r = await startGame(this, { mode: 'load', from: daySlot });
      if (r.ok) return;
    }
    if (params.has('jogar')) {
      const recent = await saves.mostRecent();
      const r = recent ? await startGame(this, { mode: 'load', from: recent }) : { ok: false as const, error: '' };
      if (!r.ok) await startGame(this, { mode: 'new', slot: 'slot1' });
      return;
    }
    this.scene.start('MainMenu');
  }
}
