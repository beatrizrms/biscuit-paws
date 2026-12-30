// npm run check: valida todo o conteúdo em data/ (mapas, itens, história, falas, economia, reforma).
import { readFileSync, readdirSync } from 'node:fs';
import { validateContent, type RawContent } from '../src/core/content';
import { validateControls, type ControlsConfig } from '../src/core/controls';
import type { MapData } from '../src/core/map';

const read = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T;
const maps = readdirSync('data/maps')
  .filter((f) => f.endsWith('.json'))
  .map((f) => read<MapData>(`data/maps/${f}`));

const raw: RawContent = {
  catalog: read('data/tiles.json'),
  maps,
  world: read('data/world.json'),
  items: read('data/items.json'),
  finishes: read('data/finishes.json'),
  economy: read('data/economy.json'),
  story: read('data/story.json'),
  dialogue: read('data/dialogue.json'),
  cats: read('data/cats.json'),
  catSprites: read('data/cat_sprites.json'),
  cutscenes: read('data/cutscenes.json'),
  relationships: read('data/relationships.json'),
  shops: read('data/shops.json'),
  icons: read('data/icons.json'),
  npcs: read('data/npcs.json'),
  scripts: read('data/scripts.json'),
  dayNight: read('data/daynight.json'),
  recipes: read('data/recipes.json'),
  service: read('data/service.json'),
  business: read('data/business.json'),
  character: read('data/character.json'),
  rooms: read('data/rooms.json'),
  seasons: read('data/seasons.json'),
  adoption: read('data/adoption.json'),
  reputation: read('data/reputation.json'),
  milestones: read('data/milestones.json'),
  festive: read('data/festive.json'),
  requests: read('data/requests.json'),
  catProfiles: read('data/cat_profiles.json'),
  clinic: read('data/clinic.json'),
  vetText: read('data/vet_text.json'),
  ced: read('data/ced.json'),
  cedText: read('data/ced_text.json'),
    friendship: read('data/friendship.json'),
  arrivals: read('data/arrivals.json'),
  festivals: read('data/festivals.json'),
  fairSetup: read('data/fair_setup.json'),
  costume: read('data/costume.json'),
  scenery: read('data/scenery.json'),
  photo: read('data/photo.json'),
  carry: read('data/carry.json'),
  emotes: read('data/emotes.json'),
  jobs: read('data/jobs.json'),
  news: read('data/news.json'),
  delivery: read('data/delivery.json'),
  health: read('data/health.json'),
  minigames: read('data/minigames.json'),
};

// Os controles (teclas, botões e toque) ficam fora do conteúdo do jogo: só a entrada e os textos dela.
const errors = [...validateContent(raw), ...validateControls(read<ControlsConfig>('data/controls.json'))];
if (errors.length > 0) {
  console.error(`✗ conteúdo com problemas:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(
  `✓ mapas (${maps.map((m) => m.id).join(', ')}), itens (${raw.items.items.length}), história (${raw.story.beats.length} marcos), falas, reforma`,
);
