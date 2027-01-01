// Junta os arquivos de data/ num Content para a sessão de jogo.
import type { Glossary } from '../core/glossary';
import type Phaser from 'phaser';
import type { CatsData } from '../core/cats';
import type { ControlsConfig } from '../core/controls';
import tilesJson from '../../data/tiles.json';
import cafeJson from '../../data/maps/cafe_main.json';
import streetJson from '../../data/maps/street.json';
import worldJson from '../../data/world.json';
import itemsJson from '../../data/items.json';
import finishesJson from '../../data/finishes.json';
import economyJson from '../../data/economy.json';
import storyJson from '../../data/story.json';
import dialogueJson from '../../data/dialogue.json';
import uiTextJson from '../../data/ui_text.json';
import controlsJson from '../../data/controls.json';
import catsJson from '../../data/cats.json';
import catSpritesJson from '../../data/cat_sprites.json';
import cutscenesJson from '../../data/cutscenes.json';
import relationshipsJson from '../../data/relationships.json';
import shopsJson from '../../data/shops.json';
import iconsJson from '../../data/icons.json';
import npcsJson from '../../data/npcs.json';
import scriptsJson from '../../data/scripts.json';
import dayNightJson from '../../data/daynight.json';
import recipesJson from '../../data/recipes.json';
import serviceJson from '../../data/service.json';
import carryJson from '../../data/carry.json';
import serviceArtJson from '../../data/service_art.json';
import emotesJson from '../../data/emotes.json';
import jobsJson from '../../data/jobs.json';
import newsJson from '../../data/news.json';
import deliveryJson from '../../data/delivery.json';
import healthJson from '../../data/health.json';
import minigamesJson from '../../data/minigames.json';
import minigameChaseJson from '../../data/maps/minigame_chase.json';
import pracaJson from '../../data/maps/praca.json';
import alleyJson from '../../data/maps/alley.json';
import businessJson from '../../data/business.json';
import characterJson from '../../data/character.json';
import roomsJson from '../../data/rooms.json';
import seasonsJson from '../../data/seasons.json';
import adoptionJson from '../../data/adoption.json';
import reputationJson from '../../data/reputation.json';
import milestonesJson from '../../data/milestones.json';
import achievementsJson from '../../data/achievements.json';
import recipeBookJson from '../../data/recipe_book.json';
import festiveJson from '../../data/festive.json';
import requestsJson from '../../data/requests.json';
import catProfilesJson from '../../data/cat_profiles.json';
import clinicJson from '../../data/clinic.json';
import vetTextJson from '../../data/vet_text.json';
import cedJson from '../../data/ced.json';
import cedTextJson from '../../data/ced_text.json';
import friendshipJson from '../../data/friendship.json';
import arrivalsJson from '../../data/arrivals.json';
import festivalsJson from '../../data/festivals.json';
import fairSetupJson from '../../data/fair_setup.json';
import costumeJson from '../../data/costume.json';
import sceneryJson from '../../data/scenery.json';
import photoJson from '../../data/photo.json';
import phoneJson from '../../data/phone.json';
import glossaryJson from '../../data/glossary.json';
import toolsJson from '../../data/tools.json';
import marketJson from '../../data/maps/market.json';
import vetClinicJson from '../../data/maps/vet_clinic.json';
import { buildContent, type Content, type RawContent } from '../core/content';

export const content: Content = buildContent({
  catalog: tilesJson,
  maps: [cafeJson, streetJson, marketJson, vetClinicJson, minigameChaseJson, pracaJson, alleyJson],
  world: worldJson,
  items: itemsJson,
  finishes: finishesJson,
  economy: economyJson,
  story: storyJson,
  dialogue: dialogueJson,
  cats: catsJson,
  catSprites: catSpritesJson,
  cutscenes: cutscenesJson,
  relationships: relationshipsJson,
  shops: shopsJson,
  icons: iconsJson,
  npcs: npcsJson,
  scripts: scriptsJson,
  dayNight: dayNightJson,
  recipes: recipesJson,
  service: serviceJson,
  carry: carryJson,
  emotes: emotesJson,
  jobs: jobsJson,
  news: newsJson,
  delivery: deliveryJson,
  health: healthJson,
  minigames: minigamesJson,
  business: businessJson,
  character: characterJson,
  rooms: roomsJson,
  seasons: seasonsJson,
  adoption: adoptionJson,
  reputation: reputationJson,
  milestones: milestonesJson,
  achievements: achievementsJson,
  recipeBook: recipeBookJson,
  festive: festiveJson,
  requests: requestsJson,
  catProfiles: catProfilesJson,
  clinic: clinicJson,
  vetText: vetTextJson,
  ced: cedJson,
  cedText: cedTextJson,
  friendship: friendshipJson,
  arrivals: arrivalsJson,
  festivals: festivalsJson,
  fairSetup: fairSetupJson,
  costume: costumeJson,
  scenery: sceneryJson,
  photo: photoJson,
} as unknown as RawContent);

/** Arte do atendimento (quadro, balões, barra, louça no mundo, moeda). */
export const serviceArt = serviceArtJson as unknown as {
  boards: Record<string, { image: string; size: [number, number]; slots: { icon: [number, number, number, number]; price: [number, number, number, number] }[] }>;
  soldOut: { veil: string; mark: string };
  dishIcons: { scale: number; dirty: Record<string, string> };
  trayHand: Record<'down' | 'left' | 'right' | 'up', [number, number]>;
  /** O meio da bandeja em relação ao ponto medido das mãos (data/hand_anchors.json), por direção, em pixels do jogo. */
  trayOnHands: Record<'down' | 'left' | 'right' | 'up', [number, number]>;
  bubble: { normal: string; impatient: string; furious: string; iconSlot: [number, number, number, number]; impatientBelow: number; furiousBelow: number; scale: number; patienceBar: { x: number; y: number; w: number; h: number; border: string; back: string; colors: Record<'normal' | 'impatient' | 'furious', string> }; waiting: string[] };
  progress: string[];
  coin: string;
  review: { happy: string; sad: string; star: string; scale: number; gap: number; happyFrom: number };
  readyMarker: string[];
  trayIcons: string[];
  /** A bandeja nas mãos: de lado (side) e de frente ou de costas (front); bottom e surface em linhas da imagem de 64. */
  trayHold: Record<'side' | 'front', { icon: string; bottom: number; surface: number }>;
  handAnchor: Record<'down' | 'left' | 'right' | 'up', [number, number]>;
};

/** Balões de emoção (16x16) sobre personagens, gatos e NPCs. */
export const emotes = emotesJson as unknown as { image: string; frames: Record<string, [number, number, number, number]>; hd?: Record<string, string> };

/** Imagem de um emote: a versão em alta (emotes.json: hd, meia escala), se carregada; senão o quadro da folha. */
export function emoteImage(scene: Phaser.Scene, x: number, y: number, name: string): Phaser.GameObjects.Image {
  const hd = `emote_hd:${name}`;
  return scene.textures.exists(hd) ? scene.add.image(x, y, hd).setScale(0.5) : scene.add.image(x, y, 'emotes', name);
}

export const uiText = uiTextJson;
/** Palavras-chave do subconsciente e as explicações delas (data/glossary.json). */
export const glossary: Glossary = glossaryJson;
/** Teclas, botões do controle e do toque de cada ação (data/controls.json). */
export const controls = controlsJson as unknown as ControlsConfig;

/** O que os gatos fazem nos objetos deles, pelo tile (data/cats.json objectUses). */
export const catObjectUses = (catsJson as unknown as CatsData).objectUses ?? {};

/** Vassoura (quadros e tempos). */
export const broom = toolsJson.broom as unknown as {
  image: string;
  /** Vassoura na mão: segue as mãos da pose de ação (pontos em pixels da arte). */
  hold: { image: string; resolution: number; grip: [number, number]; handHeight: number; handDx: number[] };
  sweepMs: number;
  sweepFps: number;
  frames: Record<string, [number, number, number, number]>;
};

/** Usar um item da barra: tempos da animação (ícone na mão). */
export const itemUse = toolsJson.use as unknown as { pickMs: number; moveMs: number; pourMs: number; giveMs: number; grains: number; grainColor: string };

/** Celular das cenas (moldura e ícones). */
export const phone = phoneJson as unknown as { frame: string; size: [number, number]; screen: { x: number; y: number; w: number; h: number }; status: string; notification: string; apps: Record<string, string> };
