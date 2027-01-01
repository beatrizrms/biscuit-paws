// Tipos do conteúdo em data/*.json e validação das referências entre eles.
// Puro: sem Phaser, DOM ou window.
import { NO_VARIANTS, validateVariants, type VariantsData } from './variants';
import { validateReview } from './review';
import { validateWalks, type NeighborWalkDef } from './neighborWalks';
import { validateAmbient, type AmbientDef } from './ambientPeople';
import { validateTraffic, type TrafficDef } from './traffic';
import { validateStorage, type StorageDef } from './storage';
import { validateCats, type CatDef, type CatsData, type CatSpritesData } from './cats';
import { validateFestivals, type FestivalDef, type FestivalsData } from './festival';
import { validateCrowd, type CrowdDef } from './festivalCrowd';
import { validateFairSetup, type FairSetupData, type FairSetupParams } from './fairSetup';
import { validateScenery, type SceneryData } from './scenery';
import { validateCostume, type CostumeData, type CostumeParams } from './costume';
import { validatePhoto, type PhotoData, type PhotoParams } from './photo';
import { cutsceneTexts, validateCutscenes, type CutsceneDef, type CutscenesData } from './cutscene';
import { validateNpcWalk, validateScripts, type NpcDef, type NpcsData, type NpcTalkDef, type ScriptsData, type ScriptStep } from './script';
import { validateSigns } from './signs';
import { openSpot } from './openSpot';
import { reachableCells, solidGrid, type Cell, type MapData, type SurfaceDef, type SurfaceKind } from './map';
import { validateDayNight, type DayNightConfig } from './time';
import { validateLights } from './lights';
import { validateCharacter, type CharacterData } from './appearance';
import { ROOM_STATES, validateRooms, type RoomsData, type RoomState } from './rooms';
import { mapInSeason, validateMapSeasons, validateSeasons, type SeasonsData } from './calendar';
import { validateScenes } from './sceneCheck';
import { BUSINESS_STAGES, validateBusiness, type BusinessData, type BusinessStage } from './business';
import { validateConstruction, type ConstructionData } from './construction';
import { NO_UPGRADES, validateUpgrades, type UpgradesData } from './upgrades';
import { validateRecipes, type CarryConfig, type RecipeDef, type RecipesData, type ServiceConfig, type Vessel } from './recipes';
import { validateFriendRewards } from './friendRewards';
import { validateJobs, type JobDef, type JobPoint, type JobsData, type NewsData } from './jobs';
import { validateHealth, type HealthConfig } from './health';
import { validateClinic, type ClinicConfig } from './clinic';
import { validateCed, validateCedText, type CedConfig, type CedText } from './ced';
import { validateCampaign } from './cedCampaign';
import { giftKindOf, togoItemId, validateFriendship, type FriendshipData } from './friendship';
import { validateMiniGames, type MiniGamesConfig } from './minigame';
import { validateFishTable } from './fishing';
import { validateAdoption, validateCafeTraits, type AdoptionData } from './adoption';
import { validateAdoptionOnline } from './adoptionOnline';
import { validateArrivals, type ArrivalsData } from './arrivals';
import { validateRequests, type RequestsData } from './requests';
import { validateGatherings, type GatheringDef } from './gatherings';
import { validateCatProfiles, type CatProfilesData } from './catGen';
import { validateReputation, type ReputationConfig } from './reputation';
import { validateAchievements, type AchievementsData } from './achievements';
import { validateRecipeBook, type RecipeBookData } from './recipeBook';
import { milestoneRefs, validateMilestones, type MilestonesData } from './milestones';
import { validateSecretSanta, type SecretSantaData } from './secretSanta';
import { validateHalloween, type HalloweenData } from './halloween';
import { validateNewYear, type NewYearData } from './newYear';

/** data/festive.json: a caixa de enfeites de Natal, o amigo secreto e os fogos de Ano Novo. */
export interface FestiveBox {
  item: string;
  tag: string;
  opensIn: string;
}

export interface FestiveData {
  schemaVersion: 1;
  /** Caixas de enfeites (a primeira é a do Natal): os móveis com a tag vão para ela no fim da estação opensIn. */
  boxes: FestiveBox[];
  secretSanta: SecretSantaData;
  /** Noite das Abóboras (halloween.ts). */
  halloween: HalloweenData;
  newYear: NewYearData;
  /** Encontros da estação (gatherings.ts): o piquenique da primavera, a noite do sorvete. */
  gatherings?: GatheringDef[];
}
import { validateDelivery } from './delivery';
import { validateHideouts } from './kittenHunt';
import { validateLattePatterns } from './latte';
import type { RelationshipsConfig } from './relationships';
import type { TileCatalog } from './tiles';
import { validateScheduleRules } from './schedule';

/** furniture: vai para o café (catálogo). consumable: ração, remédio... key: chaves. */
/** fixture: peça de lugar fixo (ex.: a lousa da porta). Compra uma vez e aparece sozinha no mapa. */
/** gift: presente da história (não se compra nem se devolve). */
export type ItemKind = 'furniture' | 'consumable' | 'key' | 'tool' | 'fixture' | 'gift';

export interface ItemDef {
  id: string;
  name: string;
  price: number;
  /** Sem kind = furniture. */
  kind?: ItemKind;
  /** Tile do móvel no café (obrigatório para furniture). */
  tile?: string;
  /** Condição para poder comprar (ex.: itens de gato só depois de ter um gato). */
  requires?: Condition;
  /** Ícone (data/icons.json), para itens que não são móveis. */
  icon?: string;
  /** Imagem própria do ícone (ex.: a chave), quando não está na folha de ícones. Num móvel, vale também para a miniatura (o robô aspirador mostra o robô, não a base). */
  iconImage?: string;
  /** Imagem grande (256 px) para quando o item aparece no centro da tela (GameUi.showItem). Sem ela, vale o ícone. */
  revealImage?: string;
  /** Quadro de data/emotes.json desenhado acima da cabeça dela enquanto tiver o item (ex.: a caixa de uma entrega). */
  carrySprite?: string;
  /** Uso a partir da barra (item ativo): "food_bowl" = encher a tigela; "litter_box" = pôr areia na caixa; "cat" = dar ao gato (petisco); "wand"/"brush" = abrir o cuidado no gato (varinha, escova). */
  use?: ItemUse;
  /** Ração: multiplica a saúde que o gato ganha no fim do dia por ter comido (health.json: daily.fed). Padrão 1. */
  healthMultiplier?: number;
  /** Ingredientes: doses que um pacote rende (padrão 1). */
  servings?: number;
  /** Vai em cima de outro móvel com esta tag (ex.: a cafeteira em cima do balcão, tag "bar"). */
  placeOn?: string;
  /** Com placeOn: também pode ficar solta no chão, sem apoio (os enfeites pequenos de Natal). */
  orFloor?: boolean;
  /**
   * Cadeira: com uma mesa do lado para onde ela olha (o sinal do deslocamento), chega tantos px [x, y] perto dela, com
   * quem está sentado junto. Continua na própria célula nas contas de lugar e de caminho.
   */
  tuck?: [number, number];
  /** Mesa: o máximo que a cadeira de lado chega perto (px), para a perna de quem senta não tocar nela. */
  sideTuck?: number;
  /** Apoio (tag surface/bar): quanto o que vai em cima sobe até o tampo (px); sem o campo, world.counterLift. */
  topLift?: number;
  /**
   * Apoio alto (a mesa alta, 1x2): só a linha de baixo tem tampo; a de cima é o desenho subindo. Sem o campo, todas as
   * células recebem (bancada de parede deitada, mesa grande 2x2).
   */
  topBaseRow?: boolean;
  /**
   * Louça e objetos soltos no tampo: a que altura (px acima da base da célula) fica a base deles, logo atrás da borda da
   * frente do tampo (medido na arte). Lista: um valor por linha do tile, de cima para baixo (mesa 2x2). Sem o campo,
   * topLift (ou counterLift) mais world.surfaceDepth.
   */
  surfaceY?: number | number[];
  /** Tampo fora do meio da célula (a bancada lateral, encostada na parede): quanto a louça anda para o lado (px). */
  surfaceX?: number;
  /**
   * Para tomar em pé (bancada de parede, mesa alta): de que lados das células o cliente fica, virado para ela. Só a
   * linha de baixo (a peça alta sobe no desenho), ou todas (`allRows`: a bancada da parede do lado, deitada no chão).
   */
  stand?: { sides: ('up' | 'down' | 'left' | 'right')[]; allRows?: boolean; lean?: number };
  /** Vitrine: guarda `slots` doces (receitas com display); com algo dentro, desenha `fullTile` no lugar de `tile`. */
  display?: { slots: number; fullTile?: string };
  /**
   * Tigela e caixa de areia: a arte cheia (`full`, no dia em que ela encheu ou trocou: PlacedItem.refilledOn) e a vazia
   * (`empty`, nos outros dias). Nos automáticos (autoDays), cheia com ração ou areia guardada (PlacedItem.stock > 0).
   * Sem uma delas, vale o `tile` de sempre.
   */
  fillTiles?: { full?: string; empty?: string };
  /** Só à venda nestas estações (a fruta fresca da época); sem o campo, o ano todo. */
  seasons?: string[];
  /** Só pode ser posicionado neste cômodo (ex.: módulos do playground no quintal). */
  room?: string;
  /** Planta que cresce: depois de `days` dias posicionada, vira o item `into` (a muda vira árvore jovem...). */
  grows?: { days: number; into: string };
  /** O tile muda com a estação (`<estação>_<tile>` quando existe; o tile sem prefixo é o do inverno). */
  seasonalTile?: boolean;
  /** Lava-louças: quantas peças cabem e quanto dura um ciclo (qualquer quantidade). E deposita a louça suja / liga. */
  washer?: { capacity: number; cycleMinutes: number };
  /**
   * Robô garçom: leva a louça suja das mesas e do balcão para a pia ou a lava-louças (células por minuto de jogo; pausa
   * entre viagens). serves (o upgrade): também leva os pedidos prontos para quem pediu aquilo e está esperando.
   */
  waiter?: { cellsPerMinute: number; restMinutes: number; serves?: boolean };
  /** Baú (a caixa pet): espaços e tags aceitas; E no móvel abre o baú dele (src/core/storage.ts). */
  storage?: StorageDef;
  /** Saco pesado: ao guardar no café, vira estas porções (ex.: 5 rações simples). */
  storesAs?: { item: string; qty: number };
  /** Dá para comer puro (fruta fresca, leite, chocolate, amêndoas): T com ele ativo na barra, ou Comer na mochila. */
  edible?: boolean;
  /** Conjunto de louça: quanto entra no estoque limpo ao receber (ex.: o presente da Gabi). */
  dishes?: Partial<Record<Vessel, number>>;
  /**
   * false: ao receber, não vai para a mochila (a chave da padaria só aparece na entrega; o presente da Gabi vira louça).
   * Fica a marca received.<id>, e a condição "owned" conta com ela (a porta do café pede a chave).
   */
  inBag?: boolean;
  tags: string[];
  deprecated?: boolean;
  /** Texto curto do que o item faz (loja, Market e mochila). */
  description?: string;
  /** Giro de cor (graus) no desenho do móvel: o mesmo tile com outra cor (ex.: o pote automático). */
  hue?: number;
  /** Automático (pote de ração, caixa de areia): guarda até tantos dias e serve sozinho, um por dia. */
  autoDays?: number;
}

/** Lojas (data/shops.json): o que cada uma vende. */
export interface ShopsData {
  schemaVersion: 1;
  shops: Record<string, { name: string; items: string[] }>;
}

/** Ícones dos itens (data/icons.json, do pacote catalogo_compras). */
export interface IconsData {
  schemaVersion: 1;
  image: string;
  tileSize: number;
  columns: number;
  /** Outras folhas de ícones (o ícone aponta com `sheet`); tileSize da folha quando não é o padrão (arte nova em 64 px). */
  sheets?: Record<string, { image: string; columns: number; tileSize?: number }>;
  /** hue: giro de cor (graus) do mesmo ícone (ex.: os sacos de 10 kg). */
  icons: Record<string, { col: number; row: number; sheet?: string; hue?: number }>;
}

export interface ItemsData {
  schemaVersion: 1;
  items: ItemDef[];
  /** Assistência técnica: grupos de peças que trocam entre si no lugar (src/core/upgrades.ts). */
  upgrades?: UpgradesData;
  /** Famílias: girar (a cadeira) e o balcão que se completa (src/core/variants.ts). */
  variants?: VariantsData;
  /** Market aos poucos: etapas (condição + itens) em que os itens entram à venda. */
  marketStages?: MarketStage[];
}

/** Uma etapa do Market aos poucos: os itens só aparecem à venda quando `when` vale. */
export interface MarketStage {
  id: string;
  when: Condition;
  items: string[];
}

/** Acabamento que o pintor aplica numa superfície (piso, papel de parede, lambri). */
export interface FinishDef {
  id: string;
  name: string;
  tile: string;
  kind: SurfaceKind;
  price: number;
}

export interface FinishesData {
  schemaVersion: 1;
  /** Flag que libera o pintor (sem ela, a seção Reforma não aparece). */
  unlockFlag?: string;
  finishes: FinishDef[];
  /** A fachada do café na rua como superfície do pintor: o acabamento troca o tile deste objeto deste mapa. */
  facade?: { surface: SurfaceDef; map: string; object: string };
  /** Obras com o construtor (reparos e troca de acabamento por área; src/core/construction.ts). */
  construction: ConstructionData;
}

export interface EconomyData {
  schemaVersion: 1;
  startingMoney: number;
  currency: string;
  /** Fração do preço devolvida ao devolver um item da bolsa (0 a 1). */
  refundRate: number;
}

/** Condição de história, escrita em JSON. */
/** Onde um item da barra é usado. */
export type ItemUse = 'food_bowl' | 'litter_box' | 'cat' | 'medicine' | 'wand' | 'brush';
export const ITEM_USES: readonly ItemUse[] = ['food_bowl', 'litter_box', 'cat', 'medicine', 'wand', 'brush'];

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { flag: string }
  | { beat: string }
  | { placed: string; gte?: number }
  /** Quantos móveis posicionados têm esta tag (ex.: "chair" conta cadeiras de qualquer tipo). */
  /** Peças posicionadas com a tag (exceptItem: sem este item, ex.: os enfeites de Natal sem a árvore). */
  | { placedTag: string; gte?: number; exceptItem?: string }
  /** Quantos itens dela estão posicionados dentro do cômodo (o porão com a cama e mais alguma coisa). */
  | { roomItems: { room: string; gte: number } }
  /** Quantas comidas de vitrine diferentes (recipes.json: display) ela já serviu a clientes (flags served.recipe.*). */
  | { servedDisplay: { gte: number } }
  | { owned: string; gte?: number }
  /** A personagem já entrou neste mapa. */
  | { visited: string }
  /** A jogadora já deu nome a este gato. */
  | { catNamed: string }
  /** Toda a sujeira do café com esta tag (das que saem com faxina) já foi limpa. */
  | { cleaned: string }
  | { money: { gte: number } }
  /** A partir de um dia (ex.: { gte: 2 }). */
  | { day: { gte: number } }
  /** A partir de uma hora do dia ("08:30"). */
  | { clock: { gte: string } }
  /** A personagem está neste mapa agora. */
  | { location: string }
  /** Receitas no quadro do cardápio. */
  | { menu: { gte: number } }
  /** Uma receita do quadro já tem os ingredientes na despensa. */
  | { menuStocked: true }
  /** Preparativos da inauguração: cartazes colados e amigos convidados. */
  | { openingPosters: { gte: number } }
  | { openingInvites: { gte: number } }
  /** Hoje é dia de festa: Natal, véspera de Ano Novo, Halloween, encontro da estação ou evento no quintal. */
  | { eventDay: true }
  /** Hoje é o dia da ceia de Natal (festive.secretSanta). */
  | { christmasDay: true }
  /** Já passou a hora de fechar do horário de hoje (o fim do expediente; app Horário). */
  | { afterHours: true }
  /**
   * O quitute da ceia deste ano (festive.secretSanta.treat): deixado nas mesas no dia da ceia, contando os já tomados
   * (santaTreat), e os tomados pelos convidados (santaTreatServed). christmasTreat: hoje é a ceia e este id é o quitute
   * do ano (a receita ou a mistura do mercado).
   */
  | { santaTreat: { gte: number } }
  | { santaTreatServed: { gte: number } }
  | { christmasTreat: string }
  /** Clientes atendidos (no jogo todo). */
  | { served: { gte: number } }
  /** Já está com ela (caixa aberta: na bolsa ou posicionado). Encomendas não contam. */
  | { received: string }
  /** Entregas deste item que já chegaram a uma etapa ("door": na porta; "inside": dentro do café). Abertas contam. */
  | { delivery: string; stage: 'door' | 'carried' | 'inside'; gte?: number }
  /** O mesmo, por tag (ex.: as duas mesas chegaram). */
  | { deliveryTag: string; stage: 'door' | 'carried' | 'inside'; gte?: number }
  /** O marco já terminou num dia anterior (começa no dia seguinte). */
  | { nextDay: string }
  /** Já se passaram pelo menos `gte` dias desde que o marco terminou (ex.: a feira, uma semana depois do quintal). */
  | { daysSince: { beat: string; gte: number } }
  /** O relógio marcado chegou (ex.: a hora da chegada da Gabi). */
  | { timer: string }
  /** Quantos itens com esta tag ela tem (na bolsa + posicionados). */
  | { ownedTag: string; gte?: number }
  /** O negócio já chegou a este estágio (inaugurado também conta como funcionamento parcial). */
  | { business: BusinessStage }
  /** Reforma completa: os dois reparos do construtor feitos (interno e da fachada; data/finishes.json construction). */
  | { renovated: true }
  /** Um dos reparos do Tião feito: o de dentro (inside) ou o da fachada (outside). */
  | { repaired: 'inside' | 'outside' }
  /** A vaquinha da CED em andamento (a missão da CED: data/ced.json). */
  | { cedActive: true }
  /** O cômodo já chegou a este estado (data/rooms.json). */
  | { room: string; atLeast: RoomState }
  /** Gatos abrigados. */
  | { cats: { gte: number } }
  /** Hoje é o dia deste evento (data/festivals.json), em andamento ou já encerrado hoje. */
  | { festivalToday: string }
  /** O evento de hoje já está montado no quintal (placa, decoração e a feira nos caixotes) ou já aconteceu. */
  | { festivalMounted: true }
  /** Todos os gatos abrigados já castrados (ela sabe: passaram pela clínica) e sem doença (ex.: para ter a feira). */
  | { catsReady: true }
  /** Gatos que podem ir à feira de adoção (castrados, sem doença, fora da clínica, fora os da história). */
  | { fairCats: { gte: number } }
  /** A partir da primeira vez que esta estação chega (data/seasons.json). Ex.: a inauguração, na primavera. */
  | { fromSeason: string }
  /** O selo do café já foi conquistado (data/milestones.json). Só selos de quantidade podem segurar a história. */
  | { milestone: string }
  /** A estação de hoje (ex.: a guirlanda da Dona Neusa, só no inverno). */
  | { season: string }
  /** O dia da semana de hoje está na lista (0 = segunda ... 6 = domingo; ex.: a Camila na praça aos sábados). */
  | { weekday: number[] }
  /** O amigo vem para o amigo secreto deste ano: ela já o conhece (data/festive.json: secretSanta.friends). */
  | { santaGuest: string }
  /** O amigo vem para a festa de Halloween deste ano: ela já o conhece (data/festive.json: halloween.friends). */
  | { halloweenGuest: string }
  /** Ela está no café, neste cômodo (data/rooms.json; ex.: as cenas de Natal só começam com ela no salão). */
  | { playerRoom: string }
  /** Ela está com um gato no colo agora. */
  | { carryingCat: true }
  /** Corações com a pessoa (data/relationships.json). */
  | { hearts: { npc: string; gte: number } }
  /** Quantas vezes esta receita já foi servida a clientes (no jogo todo). */
  | { servedRecipe: string; gte: number };

export type Effect =
  | { dialogue: string }
  | { setFlag: string }
  | { addMoney: number }
  | { cutscene: string }
  | { giveItem: string }
  /** Abriga um gato no café (abre a caixa de nome). */
  | { shelterCat: string }
  /** Adoece um gato abrigado com uma doença sorteada (ex.: o primeiro gato no dia 6). */
  | { makeSick: string }
  /** As falas e cenas seguintes esperam este gato ir até o pote e comer (evento meal.wait; quem espera é a interface). */
  | { waitMeal: string }
  /** Termina o dia (a protagonista vai para casa; amanhece no dia seguinte). */
  | { endDay: true }
  /** Roteiro no mundo (data/scripts.json): ex.: a corretora mostra a padaria. */
  | { script: string }
  /** Acerta o relógio (ex.: a chegada é às "08:00" do dia seguinte aos pensamentos). */
  | { setTime: string }
  /** Marca um relógio: daqui a `minutes` minutos de jogo (condição { timer }). */
  | { startTimer: string; minutes: number }
  /** Avança o negócio (ex.: a inauguração). Nunca volta. */
  | { setBusiness: BusinessStage }
  /** Descobre um cômodo (com o momento dele: fala + destaque). Ex.: um vizinho conta. */
  | { discoverRoom: string }
  /** Inauguração: o bônus dos preparativos feitos (passos optional do marco): reputação e mais clientes no dia. */
  | { openingBonus: true }
  /** Pontos de amizade com a pessoa (ex.: a conversa da lata de receitas vale mais que a do dia). */
  | { friendPoints: string; points: number };

export interface GoalStep {
  /** Texto que a jogadora vê: curto, começando pelo verbo. */
  text: string;
  /** Linha menor embaixo do passo da vez (o como, o quando). */
  detail?: string;
  /** Ícone do passo (data/icons.json). */
  icon?: string;
  /** Receita deste gato: o balão mostra as doses (bolinhas) e se já tomou hoje. */
  doses?: string;
  /** Nota de desenvolvimento: só aparece no modo debug. */
  devNote?: string;
  /** Extra: aparece e conta (bônus), mas não segura o fim da meta. */
  optional?: boolean;
  /** Um por dia (cartazes, convites): o balão marca "1 por dia" e "hoje ✓" quando o de hoje já foi. */
  daily?: boolean;
  /**
   * Passo com data marcada que pode passar (a inauguração no dia 26): de fromDay em diante o texto vira este, sem a data,
   * e o passo só fica feito quando a meta termina.
   */
  late?: { fromDay: number; text: string };
  when: Condition;
}

export interface Beat {
  id: string;
  act: number;
  /** Marcos que precisam estar concluídos antes deste começar. */
  after?: string[];
  /** Condição para o marco COMEÇAR (aparecer no balão). Ex.: { nextDay: "story.x" }. */
  start?: Condition;
  /**
   * Exclusivo: enquanto estiver ativo, os marcos seguintes do arquivo não começam
   * (uma quest por vez, nos primeiros dias). Sem a flag, marcos correm em paralelo.
   */
  exclusive?: boolean;
  /**
   * Não fica escondido por um marco exclusivo de antes (a inauguração tem data marcada: o gatinho doente no meio não
   * pode sumir com ela do balão).
   */
  notHeld?: boolean;
  /** Condição extra para concluir. Se houver meta, todos os passos também precisam valer. */
  when?: Condition;
  /** Meta visível no diário enquanto o marco estiver ativo. */
  /** together: os passos não têm ordem (o balão mostra todos iguais). */
  /** long: meta que dura semanas (a data dela, "dia 26"): no subconsciente, vista uma vez, fica recolhida numa linha. */
  goal?: { title: string; steps: GoalStep[]; together?: boolean; long?: string };
  /**
   * Ponto da história (data/jobs.json): enquanto o marco está ativo, o "!" fica no mapa; o E marca a flag
   * `found.<ponto>` e entrega o `gives` do ponto (com a fala `foundDialogue` do marco, se houver).
   */
  point?: string;
  /** Fala do achado do ponto (mostrada depois do item grande). */
  foundDialogue?: string;
  /**
   * Conversa da história: enquanto o marco está ativo, o E na pessoa (passeio ou lugar) diz esta fala no lugar da
   * conversa do dia e marca a flag `talked.<marco>`.
   */
  talk?: { npc: string; dialogue: string };
  effects: Effect[];
}

export interface StoryData {
  schemaVersion: 1;
  beats: Beat[];
}

export interface DialogueLine {
  speaker: string;
  text: string;
  /** NPC que fala (mostra o retrato dele). */
  npc?: string;
  /** Som tocado quando a fala aparece (chave de data/audio.json: sfx). */
  sound?: string;
}

export interface DialogueData {
  schemaVersion: 1;
  dialogues: Record<string, { lines: DialogueLine[] }>;
}

/** data/world.json: onde o jogo começa e qual mapa é o café (onde se decora e reforma). */
/** Um destino do ônibus. Hoje só casa (goHome); outros lugares entram aqui depois. */
export interface BusDestination {
  id: string;
  label: string;
  goHome?: boolean;
}

export interface WorldData {
  schemaVersion: 1;
  startMap: string;
  homeMap: string;
  /** Estação atual (dados de todas já existem; o prólogo é no inverno). */
  season: string;
  /** Onde ela aparece de manhã, vindo de casa. */
  morning: { map: string; spawn: Cell };
  /** Ponto de ônibus (interação bus): os destinos, na ordem; goHome encerra o dia a qualquer hora. */
  /** Carros passando na rua (src/core/traffic.ts). */
  traffic?: TrafficDef;
  /**
   * Ponto de ônibus: destinos, a arte do ônibus e arriveAt (a célula do ponto, no mapa da manhã: quem foi para casa de
   * ônibus volta de ônibus, descendo ali).
   */
  bus?: { destinations: BusDestination[]; vehicle?: { left: string; right: string; scale?: number }; arriveAt?: Cell };
  /** Portas do café onde ela pode encerrar o dia (a partir de dayNight.goHomeFrom). */
  goHomeDoors: string[];
  /** Quadros do HUD que só aparecem quando a condição vale (no começo, a reputação e o clima ainda não importam). */
  hud?: { reputation?: Condition; weather?: Condition };
  /** Mapas onde o carrinho de compras aparece num balão em cima da cabeça dela (o mercado). Fora deles, no HUD. */
  cartBalloonMaps?: string[];
  /** Cômodo do café onde as cenas começam (com ela em outro cômodo, esperam ela voltar). */
  sceneRoom: string;
  /** Quantas poeiras do café voltam a cada manhã (rotina de varrer). */
  dailyDirt: number;
  /** Pixels que um equipamento sobe quando está em cima do balcão. */
  counterLift?: number;
  /**
   * Louça e objetos soltos num tampo sem item.surfaceY (balcões, móveis do quarto): a base fica este tanto (px) acima
   * do topLift do móvel (ou do counterLift), para dentro do tampo, longe da borda da frente.
   */
  surfaceDepth?: number;
  /** Ação -> item que precisa estar ativo na barra (sweep: varrer sujeira e neve). */
  tools: { sweep: string };
  /**
   * Onde ela dorme. null = em casa, fora do mapa (transição "Você foi para casa").
   * Ponto de extensão: quando o quartinho do café for destrancado, vira o id desse mapa.
   */
  sleepMap: string | null;
  /**
   * Colisão da base dos móveis: quanto da célula de baixo bloqueia, de baixo para cima (0.5 = a metade de baixo;
   * 1 = a célula inteira). Paredes e pisos sólidos bloqueiam a célula inteira. Sem isso, 1.
   */
  objectBaseDepth?: number;
  /** Peças baixas, vistas por cima (as bancas de frutas): quanto da célula elas fecham, no lugar de objectBaseDepth. */
  deepBaseTiles?: Record<string, number>;
  /** Tiles não sólidos que a personagem não atravessa (potes, caminhas); os gatos continuam usando. */
  playerBlockTiles?: string[];
  /** Tiles não sólidos que os gatos também não atravessam, menos quando vão comer (os potes). */
  catBlockTiles?: string[];
}

/** Todo o conteúdo que uma sessão de jogo precisa. */
export interface Content {
  catalog: TileCatalog;
  /** O mapa do café (onde se decora e reforma). */
  map: MapData;
  /** Todos os mapas, por id (inclui o café). */
  maps: Record<string, MapData>;
  world: WorldData;
  items: Record<string, ItemDef>;
  finishes: Record<string, FinishDef>;
  /** Flag que libera o pintor. */
  painterUnlockFlag?: string;
  construction: ConstructionData;
  /** Assistência técnica (upgrade de móvel no lugar). */
  upgrades: UpgradesData;
  variants: VariantsData;
  marketStages: MarketStage[];
  economy: EconomyData;
  story: StoryData;
  dialogue: DialogueData;
  cats: Record<string, CatDef>;
  catSprites: CatSpritesData;
  cutscenes: Record<string, CutsceneDef>;
  relationships: RelationshipsConfig;
  shops: ShopsData['shops'];
  icons: IconsData;
  npcs: Record<string, NpcDef>;
  /** Passeios de vizinhos na rua (data/npcs.json: walks). */
  npcWalks: NeighborWalkDef[];
  npcTalks: NpcTalkDef[];
  scripts: Record<string, { steps: ScriptStep[]; here?: boolean; clearStage?: boolean }>;
  dayNight: DayNightConfig;
  recipes: Record<string, RecipeDef>;
  service: ServiceConfig;
  carry: CarryConfig;
  delivery: DeliveryConfig;
  health: HealthConfig;
  minigames: MiniGamesConfig;
  business: BusinessData;
  character: CharacterData;
  rooms: RoomsData;
  seasons: SeasonsData;
  /** Match de adoção: gatos do abrigo, famílias e regras (data/adoption.json). */
  adoption: AdoptionData;
  /** Reputação felina: valor inicial, limiares (data/reputation.json). */
  reputation: ReputationConfig;
  /** Selos do café: trilhas e metas (data/milestones.json). */
  milestones: MilestonesData;
  /** Conquistas colecionáveis (data/achievements.json) e o livro de receitas (data/recipe_book.json). */
  achievements: AchievementsData;
  recipeBook: RecipeBookData;
  /** Datas festivas: a caixa de enfeites de Natal (data/festive.json). */
  festive: FestiveData;
  /** Pedidos dos amigos (data/requests.json). */
  requests: RequestsData;
  /** Perfis de gato (personalidades, condições, sorteio de gatos gerados: data/cat_profiles.json). */
  catProfiles: CatProfilesData;
  clinic: ClinicConfig;
  /** Falas da Fernanda sobre a clínica (data/vet_text.json; pt-BR, para revisão com um veterinário). */
  vetText: VetText;
  /** CED e a vaquinha pelo CatPay (data/ced.json). */
  ced: CedConfig;
  /** Falas e cenas da CED (data/ced_text.json; as cenas entram em cutscenes). */
  cedText: CedText;
  /** Chegadas de gatos (data/arrivals.json). */
  arrivals: ArrivalsData;
  /** Eventos de festival (data/festivals.json). */
  festivals: FestivalDef[];
  /** A plateia dos eventos no quintal (data/festivals.json: crowd), ou null. */
  festivalCrowd: CrowdDef | null;
  /** Figurantes na praça e na rua (data/npcs.json: ambient). */
  ambient: AmbientDef | null;
  /** Montar a feira (data/fair_setup.json). */
  fairSetup: FairSetupData;
  /** Concurso de fantasia (data/costume.json). */
  costume: CostumeData;
  /** Acabamento das cenas ao ar livre (data/scenery.json). */
  scenery: SceneryData;
  /** Foto perfeita (data/photo.json). */
  photo: PhotoData;
  /** Amizade com os vizinhos e a SocialVilla (data/friendship.json). */
  friendship: FriendshipData;
  /** A fachada do café (superfície do pintor na rua), se configurada. */
  facade: FinishesData['facade'] | null;
  jobs: Record<string, JobDef>;
  jobPoints: Record<string, JobPoint>;
  maxActiveJobs: number;
  /** Pedidos de todo dia oferecidos por dia (data/jobs.json: offersPerDay); sem o campo, todos. */
  jobOffersPerDay?: number;
  news: NewsData;
}


export interface RawContent {
  catalog: TileCatalog;
  maps: MapData[];
  world: WorldData;
  items: ItemsData;
  finishes: FinishesData;
  economy: EconomyData;
  story: StoryData;
  dialogue: DialogueData;
  cats: CatsData;
  catSprites: CatSpritesData;
  cutscenes: CutscenesData;
  relationships: RelationshipsConfig;
  shops: ShopsData;
  icons: IconsData;
  npcs: NpcsData;
  scripts: ScriptsData;
  dayNight: DayNightConfig;
  recipes: RecipesData;
  service: ServiceConfig;
  carry: CarryConfig;
  emotes: { frames: Record<string, unknown> };
  jobs: JobsData;
  news: NewsData;
  delivery: DeliveryConfig;
  health: HealthConfig;
  minigames: MiniGamesConfig;
  business: BusinessData;
  character: CharacterData;
  rooms: RoomsData;
  seasons: SeasonsData;
  adoption: AdoptionData;
  reputation: ReputationConfig;
  milestones: MilestonesData;
  /** Conquistas colecionáveis (data/achievements.json) e o livro de receitas (data/recipe_book.json). */
  achievements: AchievementsData;
  recipeBook: RecipeBookData;
  festive: FestiveData;
  requests: RequestsData;
  catProfiles: CatProfilesData;
  clinic: ClinicConfig;
  /** Falas da Fernanda sobre a clínica (data/vet_text.json; pt-BR, para revisão com um veterinário). */
  vetText: VetText;
  /** CED e a vaquinha pelo CatPay (data/ced.json). */
  ced: CedConfig;
  /** Falas e cenas da CED (data/ced_text.json; as cenas entram em cutscenes). */
  cedText: CedText;
  arrivals: ArrivalsData;
  festivals: FestivalsData;
  fairSetup: FairSetupData;
  costume: CostumeData;
  /** Acabamento das cenas ao ar livre (data/scenery.json). */
  scenery: SceneryData;
  photo: PhotoData;
  friendship: FriendshipData;
}

/** Correio (data/delivery.json). */
export interface DeliveryConfig {
  schemaVersion: 1;
  /** Minutos de jogo entre o pedido e a chegada. */
  minutes: number;
  /** O correio só entrega nesse horário; fora dele, chega no dia seguinte, em `from`. */
  from: string;
  until: string;
  /** Quantas compras podem estar a caminho ou na porta (depois disso, o catálogo pede para retirar). */
  maxPending: number;
  /** Caixa: quantos espaços cabem (item de 1 tile ou que não é móvel ocupa 1; móvel maior, a área dele). */
  box: { capacity: number };
  /** Onde as caixas ficam empilhadas na rua e dentro do café. */
  door: { map: string; at: Cell };
  inside: { at: Cell };
  /** NPC que entrega e o furgão (vistas de lado). */
  carrier: string;
  /** Imagens do furgão de lado; scale: 0,5 para a arte em 64 px (decisão 052), 1 para a antiga. */
  van: { left: string; right: string; scale?: number };
  /** Ícone (data/icons.json) da caixa de papelão: na pilha da porta, na chegada e nas mãos. */
  parcelIcon: string;
}

export function buildContent(raw: RawContent): Content {
  const maps: Record<string, MapData> = {};
  for (const m of raw.maps) maps[m.id] = m;
  const home = maps[raw.world.homeMap];
  if (!home) throw new Error(`world.json: homeMap "${raw.world.homeMap}" não existe`);
  const items: Record<string, ItemDef> = {};
  for (const item of raw.items.items) items[item.id] = item;
  // Bebida ou doce "para viagem": cada receita vira um item da mochila (para dar de presente fora do café), com o nome
  // e o ícone dela. Gerado aqui: o ID sai do ID da receita (estável) e o save guarda só ele e a quantidade.
  for (const r of raw.recipes.recipes) {
    const id = togoItemId(r.id);
    if (!items[id]) items[id] = { id, name: r.name, price: 0, kind: 'consumable', tags: ['togo'], ...(r.icon ? { icon: r.icon } : {}) };
  }
  const finishes: Record<string, FinishDef> = {};
  for (const finish of raw.finishes.finishes) finishes[finish.id] = finish;
  return { catalog: raw.catalog, map: home, maps, world: raw.world, items, finishes, painterUnlockFlag: raw.finishes.unlockFlag, construction: raw.finishes.construction, upgrades: raw.items.upgrades ?? NO_UPGRADES, variants: raw.items.variants ?? NO_VARIANTS, marketStages: raw.items.marketStages ?? [], economy: raw.economy, story: raw.story, dialogue: raw.dialogue,
    cats: Object.fromEntries(raw.cats.cats.map((c) => [c.id, c])), catSprites: raw.catSprites, cutscenes: { ...raw.cutscenes.cutscenes, ...raw.cedText.cutscenes }, relationships: raw.relationships,
    shops: raw.shops.shops, icons: raw.icons,
    npcs: Object.fromEntries(raw.npcs.npcs.map((n) => [n.id, n])), npcWalks: raw.npcs.walks ?? [], npcTalks: raw.npcs.talks ?? [], scripts: raw.scripts.scripts, dayNight: raw.dayNight, recipes: Object.fromEntries(raw.recipes.recipes.map((r) => [r.id, r])), service: raw.service, carry: raw.carry, jobs: Object.fromEntries(raw.jobs.jobs.map((j) => [j.id, j])), jobPoints: Object.fromEntries(raw.jobs.points.map((p) => [p.id, p])), maxActiveJobs: raw.jobs.maxActive, ...(raw.jobs.offersPerDay ? { jobOffersPerDay: raw.jobs.offersPerDay } : {}), news: raw.news, delivery: raw.delivery, health: raw.health, minigames: raw.minigames, business: raw.business, character: raw.character, rooms: raw.rooms, seasons: raw.seasons, adoption: raw.adoption, reputation: raw.reputation, milestones: raw.milestones, achievements: raw.achievements, recipeBook: raw.recipeBook, festive: raw.festive, requests: raw.requests, catProfiles: raw.catProfiles, clinic: raw.clinic, vetText: raw.vetText, ced: raw.ced, cedText: raw.cedText, arrivals: raw.arrivals, festivals: raw.festivals.festivals, festivalCrowd: raw.festivals.crowd ?? null, ambient: raw.npcs.ambient ?? null, fairSetup: raw.fairSetup, scenery: raw.scenery, costume: raw.costume, photo: raw.photo, friendship: raw.friendship, facade: raw.finishes.facade ?? null };
}

/** Palavras de bastidor que não podem aparecer em textos da jogadora (use "devNote"). */
const DEV_WORDS = /\b(marcos?|debug|placeholder)\b/i;
const DEV_MARKERS = /\b(TODO|FIXME|WIP)\b/; // só em maiúsculas: "todo dia" é português comum

/**
 * Textos do jogo (metas, falas, cenas, dicas) só dizem a ação e o objeto: sem tecla ("(E)", "aperte C"), sem clique e
 * sem caminho de menu ("aba Pet"). Os controles moram na página "Como jogar" e na dica do E em cima das coisas
 * (docs/PLANO_TEXTOS_METAS.md). As instruções dos mini games ficam de fora: lá a tecla é o assunto.
 */
export function controlMention(text: string): string | null {
  const m =
    text.match(/\((?:E|C|M|P|I|F|Q|T|R|G|Esc|Enter)\)/) ??
    text.match(/\b(?:tecla|teclas|clique|clicar|clicando|aperte|apertar|apertando)\b/i) ??
    text.match(/\baba\s+[A-ZÁÉÍÓÚÂÊÔÃÕ]\p{L}*/u);
  return m ? m[0] : null;
}

/** Confere IDs, prefixos e referências cruzadas. Lista vazia = tudo certo. */
export function validateContent(raw: RawContent): string[] {
  const dupScenes = Object.keys(raw.cedText.cutscenes).filter((id) => id in raw.cutscenes.cutscenes);
  // As cenas da CED moram em ced_text.json mas são cenas como as outras: valida tudo junto.
  raw = { ...raw, cutscenes: { ...raw.cutscenes, cutscenes: { ...raw.cutscenes.cutscenes, ...raw.cedText.cutscenes } } };
  // Cada mapa em cada estação: peças em estações diferentes podem dividir a célula.
  const errors = raw.maps.flatMap((m) => validateMapSeasons(raw.seasons, m, raw.catalog));
  for (const m of raw.maps) errors.push(...validateSigns(raw.catalog, m));
  errors.push(...validateScenes(raw));
  for (const id of dupScenes) errors.push(`ced_text: cena "${id}" repetida em cutscenes.json`);
  const err = (msg: string) => errors.push(msg);
  const playerText = (where: string, text: string) => {
    if (DEV_WORDS.test(text) || DEV_MARKERS.test(text)) err(`${where}: texto da jogadora parece nota de desenvolvimento ("${text}"); use "devNote"`);
  };
  const gameText = (where: string, text: string) => {
    playerText(where, text);
    const hit = controlMention(text);
    if (hit) err(`${where}: texto do jogo cita controle ou menu ("${hit}" em "${text}"); isso vai na página Como jogar`);
  };

  // Mapas e portas
  const mapIds = new Set<string>();
  for (const m of raw.maps) {
    if (!m.id.startsWith('map.')) err(`mapa: id "${m.id}" deve começar com "map."`);
    if (mapIds.has(m.id)) err(`mapa: id repetido "${m.id}"`);
    mapIds.add(m.id);
  }
  if (!mapIds.has(raw.world.startMap)) err(`world: startMap "${raw.world.startMap}" não existe`);
  if (!mapIds.has(raw.world.homeMap)) err(`world: homeMap "${raw.world.homeMap}" não existe`);
  if (!raw.items.items.some((i) => i.id === raw.world.tools?.sweep && i.kind === 'tool')) err(`world: tools.sweep "${raw.world.tools?.sweep}" não é uma ferramenta (kind "tool") de items.json`);
  if (!mapIds.has(raw.world.morning.map)) err(`world: morning.map "${raw.world.morning.map}" não existe`);
  if (!raw.rooms.rooms.some((r) => r.id === raw.world.sceneRoom)) err(`world: sceneRoom "${raw.world.sceneRoom}" não é cômodo`);
  for (const e of validateTraffic(raw.world.traffic, new Set(raw.maps.map((m) => m.id)))) err(e);
  for (const d of raw.world.bus?.destinations ?? []) if (!d.goHome) err(`world: destino do ônibus "${d.id}" sem para onde ir (goHome)`);
  if (raw.maps.some((m) => (m.interactions ?? []).some((it) => 'bus' in it.action)) && !raw.world.bus?.destinations.length) err('world: tem ponto de ônibus no mapa e nenhum destino em bus.destinations');
  for (const d of raw.world.goHomeDoors) if (!(raw.maps.find((m) => m.id === raw.world.homeMap)?.doors ?? []).some((x) => x.id === d)) err(`world: goHomeDoors "${d}" não é porta do café`);
  {
    const dv = raw.delivery;
    if (!(dv.minutes > 0) || !(dv.maxPending >= 1)) err('delivery: minutes e maxPending precisam ser positivos');
    if (!(Number.isInteger(dv.box?.capacity) && dv.box.capacity >= 1)) err('delivery: box.capacity precisa ser um inteiro positivo');
    errors.push(...validateDayNight({ ...raw.dayNight, dayStart: dv.from, passOut: dv.until }).filter((e) => e.includes('hora inválida')).map((e) => `delivery: ${e}`));
    if (!mapIds.has(dv.door.map)) err(`delivery: mapa inexistente "${dv.door.map}"`);
    if (!raw.npcs.npcs.some((n) => n.id === dv.carrier)) err(`delivery: NPC inexistente "${dv.carrier}"`);
  }
  errors.push(...validateMiniGames(raw.minigames, { maps: mapIds, icons: new Set(Object.keys(raw.icons.icons)) }));
  for (const g of Object.values(raw.minigames.games)) if (g.fish) errors.push(...validateFishTable(g.fish, { items: new Set(raw.items.items.map((i) => i.id)) }));
  for (const g of Object.values(raw.minigames.games)) {
    if (!g.patterns) continue;
    const used = Object.values(g.difficulties).flatMap((d) => (d.patterns as string[] | undefined) ?? []);
    errors.push(...validateLattePatterns(g.patterns, g.guideSize ?? 128, used));
  }
  for (const g of Object.values(raw.minigames.games)) {
    if (!g.hideouts) continue;
    const most = Math.max(...Object.values(g.difficulties).map((d) => Number(d.hideouts ?? 0)));
    errors.push(...validateHideouts(g.hideouts, new Set(g.hideoutKinds ?? []), most));
    if (!g.heat?.length || !(Number(g.heatRange) > 0)) err('minigames: kitten_hunt precisa de heat e heatRange');
  }
  for (const g of Object.values(raw.minigames.games)) {
    if (!g.items || !g.obstacles) continue;
    const most = Math.max(...Object.values(g.difficulties).map((d) => Number(d.obstacles ?? 0)));
    errors.push(...validateDelivery(g.items, g.obstacles, most, new Set(Object.keys(raw.icons.icons))));
  }
  errors.push(...validateReputation(raw.reputation));
  {
    for (const box of raw.festive.boxes) {
      const item = raw.items.items.find((i) => i.id === box.item);
      if (!item) err(`festive: a caixa "${box.item}" não existe`);
      else if ((item.kind ?? 'furniture') === 'furniture') err(`festive: a caixa "${box.item}" não pode ser móvel`);
      if (!raw.seasons.order.includes(box.opensIn)) err(`festive: estação inexistente "${box.opensIn}"`);
      if (!raw.items.items.some((i) => i.tags.includes(box.tag))) err(`festive: nenhum item tem a tag "${box.tag}"`);
    }
    const tags = raw.festive.boxes.map((b) => b.tag);
    if (new Set(tags).size !== tags.length) err('festive: duas caixas com a mesma tag');
    if (raw.festive.boxes.length === 0) err('festive: precisa da caixa de Natal');
    errors.push(
      ...validateSecretSanta(raw.festive.secretSanta, {
        items: new Map(raw.items.items.map((i) => [i.id, i])),
        npcs: new Set(raw.npcs.npcs.map((n) => n.id)),
        dialogues: new Set(Object.keys(raw.dialogue.dialogues)),
        scripts: new Set(Object.keys(raw.scripts.scripts)),
        seasons: raw.seasons,
      }),
      ...validateHalloween(raw.festive.halloween, {
        items: new Map(raw.items.items.map((i) => [i.id, i])),
        recipes: new Set(raw.recipes.recipes.map((r) => r.id)),
        npcs: new Set(raw.npcs.npcs.map((n) => n.id)),
        dialogues: new Set(Object.keys(raw.dialogue.dialogues)),
        scripts: new Set(Object.keys(raw.scripts.scripts)),
        seasons: raw.seasons,
      }),
      ...validateGatherings(raw.festive.gatherings ?? [], {
        seasons: raw.seasons,
        npcs: new Set(raw.npcs.npcs.map((n) => n.id)),
        scripts: new Set(Object.keys(raw.scripts.scripts)),
        items: new Set(raw.items.items.map((i) => i.id)),
        tiles: new Set(Object.keys(raw.catalog.tiles)),
      }),
      ...validateNewYear(raw.festive.newYear, { seasons: raw.seasons, scripts: new Set(Object.keys(raw.scripts.scripts)), passOut: raw.dayNight.passOut }),
    );
  }
  {
    const ids: Record<string, Set<string>> = {
      recipe: new Set(raw.recipes.recipes.map((r) => r.id)),
      room: new Set(raw.rooms.rooms.map((r) => r.id)),
      item: new Set(raw.items.items.map((i) => i.id)),
      event: new Set(raw.festivals.festivals.map((f) => f.id)),
      gift: new Set(raw.items.items.map((i) => i.id)),
      costume: new Set(raw.costume.pieces.map((p) => p.id)),
      voucher: new Set(['voucher.neuter']),
    };
    // Nada da história, dos cômodos ou dos eventos pode esperar um selo de sequência.
    const storyRefs = milestoneRefs([raw.story, raw.rooms, raw.festivals, raw.business]);
    errors.push(...validateAchievements(raw.achievements));
    errors.push(...validateRecipeBook(raw.recipeBook, raw.recipes.recipes, new Set(raw.npcs.npcs.map((n) => n.id)), { items: new Set(raw.items.items.map((i) => i.id)), dialogues: new Set(Object.keys(raw.dialogue.dialogues)) }));
    errors.push(...validateMilestones(raw.milestones, (kind, id) => !!ids[kind]?.has(id), storyRefs));
  }
  const adoptGame = raw.minigames.games.adoption;
  errors.push(...validateCafeTraits(raw.adoption.fair, raw.adoption.traits));
  errors.push(...validateAdoptionOnline(raw.adoption.online));
  if (adoptGame) errors.push(...validateAdoption(raw.adoption, { variants: new Set(Object.keys(raw.catSprites.variants)), maxPairs: Math.max(...Object.values(adoptGame.difficulties).map((d) => Number(d.pairs ?? 0))) }));
  for (const [id, g] of Object.entries(raw.minigames.games)) {
    for (const t of [...(g.backdrop?.floor ?? []), g.backdrop?.rug]) if (t && !raw.catalog.tiles[t]) err(`minigames: "${id}" usa no fundo um tile inexistente "${t}"`);
    const k = g.backdrop?.rugScale;
    if (k !== undefined && !(Number.isInteger(k) && k >= 1)) err(`minigames: "${id}": backdrop.rugScale deve ser um inteiro >= 1`);
    const f = g.backdrop?.floorScale;
    if (f !== undefined && !(Number.isInteger(f) && f >= 1)) err(`minigames: "${id}": backdrop.floorScale deve ser um inteiro >= 1`);
  }
  for (const [id, g] of Object.entries(raw.minigames.games)) if (g.treatItem && !raw.items.items.some((i) => i.id === g.treatItem)) err(`minigames: "${id}" usa petisco inexistente "${g.treatItem}"`);
  for (const p of raw.jobs.points) if (p.minigame && !raw.minigames.games[p.minigame.id]) err(`jobs: ponto "${p.id}" abre um mini game inexistente "${p.minigame.id}"`);
  // O item do ponto: na entrega, um item de entrega (minigames.json: items); nos outros, um item do jogo (o petisco).
  for (const p of raw.jobs.points) {
    const item = p.minigame?.itemId;
    if (!item) continue;
    const game = raw.minigames.games[p.minigame!.id];
    const ok = game?.items ? game.items.some((i) => i.id === item) : raw.items.items.some((i) => i.id === item);
    if (!ok) err(`jobs: ponto "${p.id}" abre o mini game com item inexistente "${item}"`);
  }
  errors.push(...validateClinic(raw.clinic, { items: new Set(raw.items.items.map((i) => i.id)), npcs: new Set(raw.npcs.npcs.map((n) => n.id)) }));
  errors.push(...validateVetText(raw.vetText));
  errors.push(...validateCed(raw.ced, { items: new Set(raw.items.items.map((i) => i.id)), npcs: new Set(raw.npcs.npcs.map((n) => n.id)) }));
  errors.push(...validateCampaign(raw.ced.campaign, { maps: mapIds, npcs: new Set(raw.npcs.npcs.map((n) => n.id)) }));
  errors.push(...validateCedText(raw.cedText));
  errors.push(...validateHealth(raw.health, { items: new Set(raw.items.items.map((i) => i.id)), maps: mapIds, npcs: new Set(raw.npcs.npcs.map((n) => n.id)) }));
  errors.push(...validateJobs(raw.jobs, raw.news, { maps: mapIds, items: new Set(raw.items.items.map((i) => i.id)), tiles: new Set(Object.keys(raw.catalog.tiles)), sprites: new Set(Object.keys(raw.emotes.frames)), icons: new Set(Object.keys(raw.icons.icons)) }));
  for (const i of raw.items.items) if (i.use && !ITEM_USES.includes(i.use)) err(`items: "${i.id}" use inválido "${i.use}"`);
  errors.push(...validateUpgrades(raw.items.upgrades ?? NO_UPGRADES, Object.fromEntries(raw.items.items.map((i) => [i.id, i])), raw.catalog));
  errors.push(...validateVariants(raw.items.variants ?? NO_VARIANTS, new Map(raw.items.items.map((i) => [i.id, i.price]))));
  {
    const ids = new Set(raw.items.items.map((i) => i.id));
    const seen = new Set<string>();
    for (const st of raw.items.marketStages ?? []) {
      if (!st.id.startsWith('market.')) err(`items.marketStages: id "${st.id}" deve começar com "market."`);
      for (const id of st.items) {
        if (!ids.has(id)) err(`items.marketStages "${st.id}": item inexistente "${id}"`);
        if (seen.has(id)) err(`items.marketStages "${st.id}": "${id}" já está em outra etapa`);
        seen.add(id);
      }
    }
  }
  for (const i of raw.items.items) if (i.carrySprite && !(i.carrySprite in raw.emotes.frames)) err(`items: "${i.id}" carrySprite inexistente em emotes.json "${i.carrySprite}"`);
  // Todo ponto de pedido precisa ser alcançável a pé a partir do spawn do mapa (ele ou um vizinho).
  for (const p of raw.jobs.points) {
    const m = raw.maps.find((x) => x.id === p.map);
    if (!m) continue;
    // Portas que levam a outro ponto do próprio mapa (salão -> jardim) também contam como caminho.
    const jumps = (m.doors ?? []).filter((d) => d.to === m.id).map((d) => ({ from: d.at, to: d.spawn }));
    // Em todas as estações: as peças fixas podem mudar de lugar (seasonAt). Fora do café, a personagem e o que o
    // pedido põe no chão (marker) saem de baixo de uma peça da cena.
    const near = (season: string) => {
      const now = mapInSeason(raw.seasons, m, season, (t) => !!raw.catalog.tiles[t]);
      const spot = (at: Cell) => (m.id === raw.world.homeMap ? at : openSpot(now, raw.catalog, at));
      const [c, r] = p.marker ? spot(p.at) : p.at;
      const reach = reachableCells(solidGrid(now, raw.catalog), spot(m.spawn.player), jumps);
      return [[c, r], [c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].some(([x, y]) => reach[y!]?.[x!]);
    };
    if (!raw.seasons.order.every(near)) err(`jobs: ponto "${p.id}" em (${p.at.join()}) de "${p.map}" não dá para alcançar a pé`);
  }
  if (raw.world.sleepMap !== null && !mapIds.has(raw.world.sleepMap)) err(`world: sleepMap "${raw.world.sleepMap}" não existe`);
  for (const tile of raw.world.playerBlockTiles ?? []) if (!raw.catalog.tiles[tile]) err(`world: playerBlockTiles: tile "${tile}" não existe`);
  for (const [tile, d] of Object.entries(raw.world.deepBaseTiles ?? {})) if (!raw.catalog.tiles[tile] || !(d > 0 && d <= 1)) err(`world: deepBaseTiles: "${tile}" não existe ou não está entre 0 e 1`);
  for (const tile of raw.world.catBlockTiles ?? []) if (!raw.catalog.tiles[tile]) err(`world: catBlockTiles: tile "${tile}" não existe`);
  errors.push(...validateDayNight(raw.dayNight));
  errors.push(...validateScenery(raw.scenery, raw.maps, raw.catalog));
  errors.push(...validateLights(raw.dayNight.lightTiles, raw.dayNight.lightsOn, raw.catalog));
  const restore = raw.dayNight.energy.restore;
  for (const t of restore.coffee.tiers) for (const id of t.ingredients) if (!raw.items.items.some((i) => i.id === id)) err(`daynight: energy.restore.coffee: ingrediente "${id}" não existe (nível ${t.name})`);
  for (const tile of Object.keys(restore.seat.tiles)) if (!raw.catalog.tiles[tile]) err(`daynight: energy.restore.seat: tile "${tile}" não existe`);
  for (const m of raw.maps) {
    for (const n of m.npcs ?? []) {
      const def = raw.npcs.npcs.find((x) => x.id === n.npc);
      if (!def) {
        err(`${m.id}: NPC inexistente "${n.npc}"`);
        continue;
      }
      for (const a of [n.anim, n.idle?.anim, n.busy?.anim]) if (a && !def.extras[a]) err(`${m.id}: ${n.npc} não tem a animação "${a}"`);
      if (n.idle && !(n.idle.pauseMs[0] >= 0 && n.idle.pauseMs[1] >= n.idle.pauseMs[0])) err(`${m.id}: ${n.npc}: idle.pauseMs inválido`);
      if (n.busy && !(m.interactions ?? []).some((i) => i.id === n.busy!.interaction)) err(`${m.id}: ${n.npc}: interação "${n.busy.interaction}" não existe no mapa`);
    }
    for (const door of m.doors ?? []) {
      const target = raw.maps.find((t) => t.id === door.to);
      if (!target) err(`${m.id}: porta "${door.id}" leva a "${door.to}", que não existe`);
      else {
        const [c, r] = door.spawn;
        if (c < 0 || r < 0 || c >= target.size.cols || r >= target.size.rows) err(`${m.id}: porta "${door.id}" chega fora de "${door.to}"`);
      }
    }
  }
  const home = raw.maps.find((m) => m.id === raw.world.homeMap);
  const doorChecks: { where: string; requires?: Condition; locked?: string; intercept?: { when: Condition; cutscene?: string; script?: string } }[] = raw.maps.flatMap((m) =>
    (m.doors ?? []).map((d) => ({
      where: `${m.id}: porta "${d.id}"`,
      requires: d.requires as Condition | undefined,
      locked: d.locked,
      intercept: d.intercept as { when: Condition; cutscene?: string; script?: string } | undefined,
    })),
  );

  // Gatos e cenas
  errors.push(...validateCats(raw.cats, raw.catSprites));
  const catIds = new Set(raw.cats.cats.map((c) => c.id));
  const animations = new Set(raw.catSprites.animations.map((a) => a.name));
  errors.push(...validateCutscenes(raw.cutscenes, catIds, animations));
  const cutsceneIds = new Set(Object.keys(raw.cutscenes.cutscenes));
  const npcIds = new Set(raw.npcs.npcs.map((n) => n.id));
  const scriptIds = new Set(Object.keys(raw.scripts.scripts));
  for (const n of raw.npcs.npcs) if (!n.id.startsWith('npc.')) err(`npc: id "${n.id}" deve começar com "npc."`);
  errors.push(...raw.npcs.npcs.flatMap(validateNpcWalk));
  for (const t of raw.npcs.talks ?? []) {
    if (!npcIds.has(t.npc)) errors.push(`talks ${t.npc}: NPC inexistente`);
    if (t.chat.length === 0) errors.push(`talks ${t.npc}: precisa de pelo menos uma fala`);
  }
  errors.push(...validateWalks(raw.npcs.walks, { npcs: npcIds, maps: new Set(raw.maps.map((m) => m.id)), variants: new Set(Object.keys(raw.catSprites.variants)) }));
  errors.push(
    ...validateScripts(raw.scripts, {
      npcs: npcIds,
      maps: new Set(raw.maps.map((m) => m.id)),
      dialogues: new Set(Object.keys(raw.dialogue.dialogues)),
      items: new Set(raw.items.items.map((i) => i.id)),
      cats: catIds,
      balloons: new Set(Object.keys(raw.emotes.frames)),
      npcAnims: (id) => new Set(Object.keys(raw.npcs.npcs.find((n) => n.id === id)?.extras ?? {})),
      rooms: new Set(raw.rooms.rooms.map((r) => r.id)),
      doors: new Set(raw.rooms.doors.map((d) => d.id)),
    }),
  );
  for (const [id, d] of Object.entries(raw.dialogue.dialogues)) {
    for (const l of d.lines) if (l.npc && !npcIds.has(l.npc)) err(`dialogue "${id}": NPC inexistente "${l.npc}"`);
  }

  const itemIds = new Set<string>();
  for (const item of raw.items.items) {
    if (!item.id.startsWith('item.')) err(`items: id "${item.id}" deve começar com "item."`);
    if (itemIds.has(item.id)) err(`items: id repetido "${item.id}"`);
    itemIds.add(item.id);
    const kind = item.kind ?? 'furniture';
    if (!['furniture', 'consumable', 'key', 'tool', 'fixture', 'gift'].includes(kind)) err(`items: "${item.id}" tem kind inválido`);
    if (item.grows && (!raw.items.items.some((x) => x.id === item.grows!.into) || !(item.grows.days >= 1))) err(`items: "${item.id}" cresce para item inexistente ou em dias inválidos`);
    if (kind === 'furniture' && !item.tile) err(`items: "${item.id}" é móvel e precisa de tile`);
    // A condição pode estar dentro de all/any (ex.: a placa: inaugurado e recebida).
    if (kind === 'fixture' && !raw.maps.some((m) => m.objects.some((o) => JSON.stringify(o.when ?? {}).includes(`"received":"${item.id}"`))))
      err(`items: "${item.id}" é peça fixa e nenhum objeto de mapa aparece com ela (when: { received })`);
    if (item.tile && !raw.catalog.tiles[item.tile]) err(`items: "${item.id}" usa tile inexistente "${item.tile}"`);
    for (const t of [item.fillTiles?.full, item.fillTiles?.empty]) if (t && !raw.catalog.tiles[t]) err(`items: "${item.id}" usa em fillTiles um tile inexistente "${t}"`);
    if (!Number.isInteger(item.price) || item.price < 0) err(`items: "${item.id}" tem preço inválido`);
  }

  const LAYER_OF: Record<SurfaceKind, string> = { floor: 'floor', wall: 'wall', wainscot: 'wall', facade: 'wall' };
  const finishIds = new Set<string>();
  for (const f of raw.finishes.finishes) {
    if (!f.id.startsWith('finish.')) err(`finishes: id "${f.id}" deve começar com "finish."`);
    if (finishIds.has(f.id)) err(`finishes: id repetido "${f.id}"`);
    finishIds.add(f.id);
    const tile = raw.catalog.tiles[f.tile];
    if (!tile) err(`finishes: "${f.id}" usa tile inexistente "${f.tile}"`);
    else if (tile.layer !== LAYER_OF[f.kind]) err(`finishes: "${f.id}" é ${f.kind}, mas o tile "${f.tile}" é da camada "${tile.layer}"`);
    if (!Number.isInteger(f.price) || f.price < 0) err(`finishes: "${f.id}" tem preço inválido`);
  }
  const surfaceIds = new Set<string>();
  const facade = raw.finishes.facade;
  if (facade) {
    surfaceIds.add(facade.surface.id);
    const fmap = raw.maps.find((m) => m.id === facade.map);
    if (!fmap) err(`finishes: fachada em mapa inexistente "${facade.map}"`);
    else if (!fmap.objects.some((o) => o.id === facade.object)) err(`finishes: fachada: objeto inexistente "${facade.object}" em "${facade.map}"`);
    if (facade.surface.kind !== 'facade') err('finishes: a superfície da fachada precisa ser kind "facade"');
  }
  for (const d of home?.dirt ?? []) {
    if (d.clearedBy && !(home?.surfaces ?? []).some((s) => s.id === d.clearedBy)) err(`mapa: sujeira "${d.id}" sai com "${d.clearedBy}", que não existe`);
  }
  for (const s of home?.surfaces ?? []) {
    if (!s.id.startsWith('surface.')) err(`mapa: superfície "${s.id}" deve começar com "surface."`);
    if (surfaceIds.has(s.id)) err(`mapa: superfície repetida "${s.id}"`);
    surfaceIds.add(s.id);
    if (!home!.legend[s.legend]) err(`mapa: superfície "${s.id}" usa a letra "${s.legend}", que não está na legenda`);
    if (!raw.finishes.finishes.some((f) => f.kind === s.kind)) err(`mapa: nenhum acabamento serve para "${s.id}" (${s.kind})`);
  }
  errors.push(...validateConstruction(raw.finishes.construction, { npcs: new Set(raw.npcs.npcs.map((n) => n.id)), finishes: finishIds, surfaces: surfaceIds }));

  if (!Number.isInteger(raw.economy.startingMoney) || raw.economy.startingMoney < 0) {
    err('economy: startingMoney inválido');
  }
  if (!(raw.economy.refundRate >= 0 && raw.economy.refundRate <= 1)) err('economy: refundRate deve ficar entre 0 e 1');

  const itemTags = new Set(raw.items.items.flatMap((i) => i.tags));
  const dialogueIds = new Set(Object.keys(raw.dialogue.dialogues));
  for (const id of dialogueIds) {
    if (!id.startsWith('dlg.')) err(`dialogue: id "${id}" deve começar com "dlg."`);
    if ((raw.dialogue.dialogues[id]?.lines.length ?? 0) === 0) err(`dialogue: "${id}" não tem falas`);
  }

  const beatIds = new Set<string>();
  for (const beat of raw.story.beats) {
    if (!beat.id.startsWith('story.')) err(`story: id "${beat.id}" deve começar com "story."`);
    if (beatIds.has(beat.id)) err(`story: id repetido "${beat.id}"`);
    beatIds.add(beat.id);
  }

  const timerIds = new Set(raw.story.beats.flatMap((b) => b.effects.flatMap((e) => ('startTimer' in e ? [e.startTimer] : []))));
  const checkCondition = (where: string, c: Condition): void => {
    if ('all' in c) c.all.forEach((x) => checkCondition(where, x));
    else if ('any' in c) c.any.forEach((x) => checkCondition(where, x));
    else if ('not' in c) checkCondition(where, c.not);
    else if ('cleaned' in c) {
      if (!(home?.dirt ?? []).some((d) => !d.clearedBy && d.tags.includes(c.cleaned))) err(`${where}: nenhuma sujeira com a tag "${c.cleaned}"`);
    } else if ('catNamed' in c) {
      if (!catIds.has(c.catNamed)) err(`${where}: gato inexistente "${c.catNamed}"`);
    } else if ('daysSince' in c) {
      if (!beatIds.has(c.daysSince.beat)) err(`${where}: marco inexistente "${c.daysSince.beat}"`);
      if (!(c.daysSince.gte >= 0)) err(`${where}: daysSince.gte precisa ser 0 ou mais`);
    } else if ('nextDay' in c) {
      if (!beatIds.has(c.nextDay)) err(`${where}: marco inexistente "${c.nextDay}"`);
    } else if ('ownedTag' in c) {
      if (!itemTags.has(c.ownedTag)) err(`${where}: nenhum item tem a tag "${c.ownedTag}"`);
    } else if ('timer' in c) {
      if (!timerIds.has(c.timer)) err(`${where}: nenhum efeito marca o relógio "${c.timer}"`);
    } else if ('received' in c) {
      if (!itemIds.has(c.received)) err(`${where}: item inexistente "${c.received}"`);
    } else if ('delivery' in c) {
      if (!itemIds.has(c.delivery)) err(`${where}: item inexistente "${c.delivery}"`);
    } else if ('deliveryTag' in c) {
      if (!itemTags.has(c.deliveryTag)) err(`${where}: nenhum item tem a tag "${c.deliveryTag}"`);
    } else if ('location' in c) {
      if (!mapIds.has(c.location)) err(`${where}: mapa inexistente "${c.location}"`);
    } else if ('clock' in c) {
      if (!/^\d{1,2}:\d{2}$/.test(c.clock.gte)) err(`${where}: hora inválida "${c.clock.gte}"`);
    } else if ('visited' in c) {
      if (!mapIds.has(c.visited)) err(`${where}: mapa inexistente "${c.visited}"`);
    } else if ('beat' in c) {
      if (!beatIds.has(c.beat)) err(`${where}: marco inexistente "${c.beat}"`);
    } else if ('carryingCat' in c) {
      if (c.carryingCat !== true) err(`${where}: carryingCat precisa ser true`);
    } else if ('hearts' in c) {
      if (!raw.npcs.npcs.some((n) => n.id === c.hearts.npc)) err(`${where}: hearts de um NPC inexistente "${c.hearts.npc}"`);
      if (!(c.hearts.gte >= 1)) err(`${where}: hearts.gte precisa ser 1 ou mais`);
    } else if ('servedRecipe' in c) {
      if (!raw.recipes.recipes.some((r) => r.id === c.servedRecipe)) err(`${where}: receita inexistente "${c.servedRecipe}"`);
      if (!(Number.isInteger(c.gte) && c.gte >= 1)) err(`${where}: servedRecipe precisa de gte inteiro >= 1`);
    } else if ('playerRoom' in c) {
      if (!raw.rooms.rooms.some((r) => r.id === c.playerRoom)) err(`${where}: cômodo inexistente "${c.playerRoom}"`);
    } else if ('santaGuest' in c) {
      if (!raw.festive.secretSanta.friends.some((f) => f.npc === c.santaGuest)) err(`${where}: "${c.santaGuest}" não está no amigo secreto`);
    } else if ('halloweenGuest' in c) {
      if (!raw.festive.halloween.friends.some((f) => f.npc === c.halloweenGuest)) err(`${where}: "${c.halloweenGuest}" não está na festa de Halloween`);
    } else if ('season' in c) {
      if (!raw.seasons.order.includes(c.season)) err(`${where}: estação inexistente "${c.season}"`);
    } else if ('weekday' in c) {
      if (!Array.isArray(c.weekday) || c.weekday.length === 0 || c.weekday.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) err(`${where}: weekday precisa ser uma lista de 0 (segunda) a 6 (domingo)`);
    } else if ('milestone' in c) {
      if (!raw.milestones.milestones.some((m) => m.id === c.milestone)) err(`${where}: selo inexistente "${c.milestone}"`);
    } else if ('fromSeason' in c) {
      if (!raw.seasons.order.includes(c.fromSeason)) err(`${where}: estação inexistente "${c.fromSeason}"`);
    } else if ('servedDisplay' in c) {
      if (!Number.isInteger(c.servedDisplay.gte) || c.servedDisplay.gte < 1) err(`${where}: servedDisplay.gte precisa ser um inteiro >= 1`);
    } else if ('roomItems' in c) {
      if (!raw.rooms.rooms.some((r) => r.id === c.roomItems.room)) err(`${where}: cômodo inexistente "${c.roomItems.room}"`);
    } else if ('room' in c) {
      if (!raw.rooms.rooms.some((r) => r.id === c.room)) err(`${where}: cômodo inexistente "${c.room}"`);
      if (!(ROOM_STATES as readonly string[]).includes(c.atLeast)) err(`${where}: estado de cômodo inválido "${c.atLeast}"`);
    } else if ('business' in c) {
      if (!(BUSINESS_STAGES as readonly string[]).includes(c.business)) err(`${where}: estágio do negócio inválido "${c.business}"`);
    } else if ('placedTag' in c) {
      if (!itemTags.has(c.placedTag)) err(`${where}: nenhum item tem a tag "${c.placedTag}"`);
    } else if ('placed' in c || 'owned' in c) {
      const id = 'placed' in c ? c.placed : c.owned;
      if (!itemIds.has(id)) err(`${where}: item inexistente "${id}"`);
    }
  };  for (const t of raw.news.tips ?? []) if (t.when !== undefined) checkCondition(`news: dica "${t.id}"`, t.when as Condition);


  for (const job of raw.jobs.jobs) if (job.available) checkCondition(`jobs: "${job.id}"`, job.available as Condition);
  for (const item of raw.items.items) {
    if (item.requires) checkCondition(`items: "${item.id}"`, item.requires);
    if (item.icon && !raw.icons.icons[item.icon]) err(`items: "${item.id}" usa ícone inexistente "${item.icon}"`);
  }
  errors.push(...validateRecipes(raw.recipes, raw.service, raw.carry, { items: itemIds, icons: new Set(Object.keys(raw.icons.icons)), itemTags, seasons: new Set(raw.seasons.order) }));
  for (const r of raw.recipes.recipes) if (r.unlock) checkCondition(`recipes: "${r.id}"`, r.unlock);
  for (const m of raw.maps) for (const n of m.npcs ?? []) if (n.when) checkCondition(`${m.id}: ${n.npc} when`, n.when);
  checkCondition('service: enabledWhen', raw.service.enabledWhen);
  checkCondition('business: softOpenWhen', raw.business.softOpenWhen);
  if (raw.business.upgradesWhen) checkCondition('business: upgradesWhen', raw.business.upgradesWhen);
  if (raw.business.upgradeTag && !raw.items.items.some((i) => i.tags.includes(raw.business.upgradeTag!))) err(`business: nenhum item tem a tag de upgrade "${raw.business.upgradeTag}"`);
  for (const r of raw.rooms.rooms) {
    if (r.discover?.when) checkCondition(`rooms: "${r.id}" discover`, r.discover.when);
    if (r.restore?.when) checkCondition(`rooms: "${r.id}" restore`, r.restore.when);
  }
  errors.push(...validateBusiness(raw.business, surfaceIds));
  errors.push(...validateReview(raw.service.review));
  errors.push(...validateCharacter(raw.character));
  errors.push(...validateScheduleRules(raw.service.schedule, raw.seasons.startWeekday));
  // Chegadas de gatos e perfis (personalidades, condições, gatos gerados).
  const variants = new Set(Object.keys(raw.catSprites.variants));
  errors.push(
    ...validateCatProfiles(raw.catProfiles, {
      variants,
      catPersonalities: raw.cats.cats.map((c) => c.personality),
      items: new Set(raw.items.items.map((i) => i.id)),
      points: new Set(raw.jobs.points.map((p) => p.id)),
      maps: mapIds,
    }),
  );
  errors.push(
    ...validateRequests(raw.requests, {
      npcs: new Set(raw.npcs.npcs.map((n) => n.id)),
      recipes: new Set(raw.recipes.recipes.map((r) => r.id)),
      items: new Set(raw.items.items.map((i) => i.id)),
      games: new Set(Object.keys(raw.minigames.games ?? {})),
    }),
  );
  errors.push(
    ...validateArrivals(
      raw.arrivals,
      {
        maps: mapIds,
        seasons: new Set(raw.seasons.order),
        weather: new Set(Object.values(raw.seasons.weather ?? {}).flatMap((w) => Object.keys(w))),
        cats: new Set(raw.cats.cats.map((c) => c.id)),
        personalities: new Set(Object.keys(raw.catProfiles.personalities)),
        conditions: new Set(Object.keys(raw.catProfiles.conditions)),
        variants,
        npcs: npcIds,
        dialogues: dialogueIds,
        cutscenes: new Set(Object.keys(raw.cutscenes.cutscenes)),
        scripts: scriptIds,
        points: new Set(raw.jobs.points.map((p) => p.id)),
        minigames: new Set(Object.keys(raw.minigames.games)),
        items: new Set(raw.items.items.map((i) => i.id)),
      },
      (where, c) => checkCondition(where, c as Condition),
    ),
  );
  errors.push(
    ...validateFestivals(raw.festivals, {
      points: new Set(raw.jobs.points.map((p) => p.id)),
      tiles: new Set(Object.keys(raw.catalog.tiles)),
      games: new Set(Object.keys(raw.minigames.games)),
      dialogues: dialogueIds,
      thresholds: new Set(raw.reputation.thresholds.map((t) => t.id)),
      seasons: new Set(raw.seasons.order),
    }),
  );
  errors.push(...validateCrowd(raw.festivals.crowd, new Set(raw.npcs.npcs.map((n) => n.id))));
  errors.push(...validateAmbient(raw.npcs.ambient, new Set(raw.npcs.npcs.map((n) => n.id)), new Set(raw.maps.map((m) => m.id))));
  errors.push(...validateFairSetup(raw.fairSetup, raw.minigames.games.fair_setup?.difficulties as Record<string, FairSetupParams> | undefined, raw.catalog.tiles));
  errors.push(
    ...validateCostume(
      raw.costume,
      { thresholds: new Set(raw.reputation.thresholds.map((t) => t.id)) },
      raw.minigames.games.costume?.difficulties as Record<string, CostumeParams> | undefined,
    ),
  );
  errors.push(
    ...validatePhoto(
      raw.photo,
      new Set(raw.catSprites.animations.map((a) => a.name)),
      raw.minigames.games.photo?.difficulties as Record<string, PhotoParams> | undefined,
    ),
  );
  // A atividade abre o mini game do ponto dela: os dois precisam bater.
  for (const f of raw.festivals.festivals)
    for (const x of f.activities) {
      const pt = raw.jobs.points.find((p) => p.id === x.point);
      if (pt && (pt.action !== 'minigame' || pt.minigame?.id !== x.game)) errors.push(`festivals: "${f.id}": o ponto "${x.point}" não abre o mini game "${x.game}"`);
    }
  for (const f of raw.festivals.festivals) if (f.when !== undefined) checkCondition(`festivals: "${f.id}"`, f.when as Condition);
  for (const f of raw.festivals.festivals) if (f.crowded?.when !== undefined) checkCondition(`festivals: "${f.id}": crowded`, f.crowded.when as Condition);
  for (const e of raw.seasons.events ?? []) {
    if (e.hideWhen) checkCondition(`seasons: evento "${e.id}"`, e.hideWhen as Condition);
    if (e.showWhen) checkCondition(`seasons: evento "${e.id}"`, e.showWhen as Condition);
  }
  // Passos de roteiro com condição (when): só rodam se ela valer na hora.
  for (const [id, s] of Object.entries(raw.scripts.scripts)) s.steps.forEach((step, i) => step.when && checkCondition(`roteiro "${id}" passo ${i}`, step.when as Condition));
  for (const f of raw.festive.secretSanta.friends) checkCondition(`festive.secretSanta: ${f.npc}`, f.known);
  checkCondition('festive.secretSanta: proposalWhen', raw.festive.secretSanta.proposalWhen);
  for (const f of raw.festive.halloween.friends) checkCondition(`festive.halloween: ${f.npc}`, f.known);
  checkCondition('festive.halloween: proposalWhen', raw.festive.halloween.proposalWhen);
  checkCondition('festive.halloween: partyWhen', raw.festive.halloween.partyWhen);
  checkCondition('festive.newYear: when', raw.festive.newYear.when);
  {
    const itemsById: Record<string, { tags: string[] }> = Object.fromEntries(raw.items.items.map((i) => [i.id, i]));
    errors.push(
      ...validateFriendship(raw.friendship, {
        npcs: new Set(raw.npcs.npcs.map((n) => n.id)),
        items: new Set(raw.items.items.map((i) => i.id)),
        recipes: new Set(raw.recipes.recipes.map((r) => r.id)),
        kindOf: (k) => giftKindOf(k, itemsById),
        checkCondition,
      }),
    );
    for (const f of raw.friendship.friends) {
      for (const r of ['loved', 'liked', 'neutral', 'disliked'] as const) f.thanks[r].forEach((l) => playerText(`friendship "${f.npc}"`, l.text));
      f.posts.forEach((p) => playerText(`friendship "${p.id}"`, p.text));
      errors.push(
        ...validateFriendRewards(f.npc, f.rewards, {
          items: new Set(raw.items.items.map((i) => i.id)),
          recipes: new Set(raw.recipes.recipes.map((r) => r.id)),
          maxHearts: raw.relationships.maxHearts,
          recipeUnlock: (id) => raw.recipes.recipes.find((r) => r.id === id)?.unlock,
        }),
      );
      (f.rewards ?? []).forEach((r) => playerText(`friendship "${f.npc}": recompensa de ${r.hearts} corações`, r.text));
    }
  }
  for (const [prefix, costs] of Object.entries(raw.relationships.heartCosts ?? {})) {
    if (!Array.isArray(costs) || costs.length > raw.relationships.maxHearts || costs.some((c) => !Number.isInteger(c) || c <= 0))
      errors.push(`relationships: heartCosts "${prefix}" precisa de até ${raw.relationships.maxHearts} custos inteiros maiores que 0`);
  }
  checkCondition('festive.newYear: startWhen', raw.festive.newYear.startWhen);
  checkCondition('festive.secretSanta: partyWhen', raw.festive.secretSanta.partyWhen);
  errors.push(...validateSeasons(raw.seasons, { maps: mapIds, tiles: new Set(Object.keys(raw.catalog.tiles)) }));
  errors.push(
    ...validateRooms(raw.rooms, {
      cols: home?.size.cols ?? 0,
      rows: home?.size.rows ?? 0,
      items: itemIds,
      tiles: new Set(Object.keys(raw.catalog.tiles)),
      dialogues: dialogueIds,
      beats: beatIds,
      dirtTags: new Set((home?.dirt ?? []).flatMap((d) => d.tags)),
    }),
  );
  for (const item of raw.items.items) if (item.room && !raw.rooms.rooms.some((r) => r.id === item.room)) err(`items: "${item.id}" só vai em cômodo inexistente "${item.room}"`);
  for (const d of home?.dirt ?? []) {
    if (d.gives && !itemIds.has(d.gives)) err(`mapa: sujeira "${d.id}" esconde item inexistente "${d.gives}"`);
    if (d.foundDialogue && !dialogueIds.has(d.foundDialogue)) err(`mapa: sujeira "${d.id}" com fala inexistente "${d.foundDialogue}"`);
    if (d.when) checkCondition(`mapa: sujeira "${d.id}"`, d.when as Condition);
  }
  for (const r of raw.rooms.rooms) if (r.firstDialogue && !dialogueIds.has(r.firstDialogue)) err(`rooms: "${r.id}" com fala inexistente "${r.firstDialogue}"`);
  for (const id of raw.service.customerLooks) if (!npcIds.has(id)) err(`service: customerLooks tem NPC inexistente "${id}"`);
  for (const item of raw.items.items) {
    if (item.healthMultiplier !== undefined && !(item.healthMultiplier > 0)) err(`items: "${item.id}" healthMultiplier inválido`);
    if (item.servings !== undefined && !(Number.isInteger(item.servings) && item.servings >= 1)) err(`items: "${item.id}" servings inválido`);
    if (item.placeOn && !itemTags.has(item.placeOn)) err(`items: "${item.id}" vai em cima de "${item.placeOn}", tag que nenhum item tem`);
    if (item.orFloor && !item.placeOn) err(`items: "${item.id}" tem orFloor sem placeOn`);
    if (item.storesAs && (!itemIds.has(item.storesAs.item) || !(item.storesAs.qty >= 1))) err(`items: "${item.id}" storesAs inválido`);
    if (item.storesAs && !item.tags.includes(raw.carry.heavy.tag)) err(`items: "${item.id}" tem storesAs mas não é pesado (tag "${raw.carry.heavy.tag}")`);
    if (item.washer && !(Number.isInteger(item.washer.capacity) && item.washer.capacity >= 1 && item.washer.cycleMinutes > 0)) err(`items: "${item.id}" washer: capacity (inteiro >= 1) e cycleMinutes (> 0)`);
    if (item.storage) {
      validateStorage(item.id, item.storage).forEach((e) => err(`items: ${e}`));
      if ((item.kind ?? 'furniture') !== 'furniture') err(`items: "${item.id}" tem storage mas não é móvel`);
      for (const tag of item.storage.accepts ?? []) if (!itemTags.has(tag)) err(`items: "${item.id}" storage aceita a tag "${tag}", que nenhum item tem`);
    }
  }
  for (const [id, icon] of Object.entries(raw.icons.icons)) {
    if (icon.sheet && !raw.icons.sheets?.[icon.sheet]) err(`icons: "${id}" usa folha inexistente "${icon.sheet}"`);
  }
  for (const [id, shop] of Object.entries(raw.shops.shops)) {
    if (!id.startsWith('shop.')) err(`shops: id "${id}" deve começar com "shop."`);
    playerText(`shop "${id}"`, shop.name);
    for (const item of shop.items) if (!itemIds.has(item)) err(`shops: "${id}" vende item inexistente "${item}"`);
  }
  for (const m of raw.maps) {
    for (const it of m.interactions ?? []) {
      if ('shop' in it.action && !raw.shops.shops[it.action.shop]) err(`${m.id}: interação "${it.id}" abre loja inexistente "${it.action.shop}"`);
      if ('curtain' in it.action) {
        const { curtain, dialogue } = it.action;
        const obj = m.objects.find((o) => o.id === curtain);
        if (!obj?.curtainOpen) err(`${m.id}: interação "${it.id}" abre a cortina de "${curtain}", que não existe ou não tem curtainOpen`);
        else if (!raw.catalog.tiles[obj.curtainOpen]) err(`${m.id}: "${curtain}" com curtainOpen inexistente "${obj.curtainOpen}"`);
        const wild = obj?.curtainOvergrown;
        if (wild && !raw.catalog.tiles[wild.tile]) err(`${m.id}: "${curtain}" com curtainOvergrown.tile inexistente "${wild.tile}"`);
        if (wild && !raw.rooms.rooms.some((r) => r.id === wild.room)) err(`${m.id}: "${curtain}" com curtainOvergrown.room inexistente "${wild.room}"`);
        const alt = it.action.dialogueAlt;
        if (alt && !raw.dialogue.dialogues[alt.dialogue]) err(`${m.id}: interação "${it.id}" com fala alternativa inexistente "${alt.dialogue}"`);
        if (dialogue && !raw.dialogue.dialogues[dialogue]) err(`${m.id}: interação "${it.id}" com fala inexistente "${dialogue}"`);
      }
      if ('hours' in it.action) {
        const door = (m.doors ?? []).find((d) => d.id === (it.action as { hours: string }).hours);
        if (!door) err(`${m.id}: plaquinha "${it.id}" de porta inexistente neste mapa`);
        else if (!door.hours && door.to !== raw.world.homeMap) err(`${m.id}: plaquinha "${it.id}": a porta "${door.id}" não tem horário (nem é a do café)`);
      }
      if ('shelf' in it.action) {
        const shop = raw.shops.shops[it.action.shelf];
        if (!shop) err(`${m.id}: prateleira "${it.id}" de loja inexistente "${it.action.shelf}"`);
        else {
          const tags = it.action.tags;
          if (!shop.items.some((id) => raw.items.items.find((x) => x.id === id)?.tags.some((t) => tags.includes(t)))) err(`${m.id}: prateleira "${it.id}" não tem nenhum item com as tags ${tags.join(', ')}`);
        }
      }
    }
  }
  for (const d of doorChecks) {
    if (d.intercept) {
      checkCondition(d.where, d.intercept.when);
      const { cutscene, script } = d.intercept;
      if ((cutscene === undefined) === (script === undefined)) err(`${d.where}: intercept precisa de "cutscene" ou de "script" (um dos dois)`);
      if (cutscene !== undefined && !cutsceneIds.has(cutscene)) err(`${d.where}: cena inexistente "${cutscene}"`);
      if (script !== undefined && !scriptIds.has(script)) err(`${d.where}: roteiro inexistente "${script}"`);
    }
    if (d.requires) checkCondition(d.where, d.requires);
    if (d.locked && !dialogueIds.has(d.locked)) err(`${d.where}: fala de trancada inexistente "${d.locked}"`);
  }

  for (const beat of raw.story.beats) {
    const where = `story "${beat.id}"`;
    for (const dep of beat.after ?? []) if (!beatIds.has(dep)) err(`${where}: "after" aponta para "${dep}", que não existe`);
    if (beat.when) checkCondition(where, beat.when);
    if (beat.start) checkCondition(where, beat.start);
    if (beat.point !== undefined && !raw.jobs.points.some((p) => p.id === beat.point)) err(`${where}: ponto inexistente "${beat.point}"`);
    if (beat.foundDialogue !== undefined && !dialogueIds.has(beat.foundDialogue)) err(`${where}: fala inexistente "${beat.foundDialogue}"`);
    if (beat.talk) {
      if (!raw.npcs.npcs.some((n) => n.id === beat.talk!.npc)) err(`${where}: talk com NPC inexistente "${beat.talk.npc}"`);
      if (!dialogueIds.has(beat.talk.dialogue)) err(`${where}: talk com fala inexistente "${beat.talk.dialogue}"`);
    }
    beat.goal?.steps.forEach((s) => {
      checkCondition(where, s.when);
      if (s.icon && !raw.icons.icons[s.icon]) err(`${where}: ícone inexistente "${s.icon}"`);
      if (s.doses && !raw.cats.cats.some((c) => c.id === s.doses)) err(`${where}: doses de um gato inexistente "${s.doses}"`);
    });
    for (const effect of beat.effects) {
      if ('dialogue' in effect && !dialogueIds.has(effect.dialogue)) err(`${where}: fala inexistente "${effect.dialogue}"`);
      if ('waitMeal' in effect && !raw.cats.cats.some((c) => c.id === effect.waitMeal)) err(`${where}: waitMeal de um gato inexistente "${effect.waitMeal}"`);
      if ('cutscene' in effect && !cutsceneIds.has(effect.cutscene)) err(`${where}: cena inexistente "${effect.cutscene}"`);
      if ('giveItem' in effect && !itemIds.has(effect.giveItem)) err(`${where}: item inexistente "${effect.giveItem}"`);
      if ('setTime' in effect && !/^\d{1,2}:\d{2}$/.test(effect.setTime)) err(`${where}: hora inválida "${effect.setTime}"`);
      if ('discoverRoom' in effect && !raw.rooms.rooms.some((r) => r.id === effect.discoverRoom)) err(`${where}: cômodo inexistente "${effect.discoverRoom}"`);
      if ('setBusiness' in effect && !(BUSINESS_STAGES as readonly string[]).includes(effect.setBusiness)) err(`${where}: estágio do negócio inválido "${effect.setBusiness}"`);
      if ('startTimer' in effect && !(effect.minutes > 0)) err(`${where}: relógio "${effect.startTimer}" sem minutos`);
      if ('script' in effect && !scriptIds.has(effect.script)) err(`${where}: roteiro inexistente "${effect.script}"`);
      if ('shelterCat' in effect && !catIds.has(effect.shelterCat)) err(`${where}: gato inexistente "${effect.shelterCat}"`);
      if ('makeSick' in effect && !catIds.has(effect.makeSick)) err(`${where}: gato inexistente "${effect.makeSick}"`);
      if ('friendPoints' in effect && !raw.npcs.npcs.some((n) => n.id === effect.friendPoints)) err(`${where}: friendPoints de um NPC inexistente "${effect.friendPoints}"`);
      // Gato de lembrança (a Tekinha) só existe nas memórias da protagonista: não é abrigado nem adoece.
      for (const id of ['shelterCat' in effect ? effect.shelterCat : null, 'makeSick' in effect ? effect.makeSick : null]) {
        if (id && raw.cats.cats.find((c) => c.id === id)?.memory) err(`${where}: "${id}" é um gato de lembrança e não pode ser abrigado nem adoecer`);
      }
    }
  }

  for (const n of raw.news.items) if (n.afterBeat !== undefined && !beatIds.has(n.afterBeat)) err(`news: "${n.id}" com afterBeat inexistente "${n.afterBeat}"`);

  // Textos que a jogadora vê não podem ter notas de desenvolvimento (playerText, declarado no início).
  raw.items.items.forEach((i) => playerText(`item "${i.id}"`, i.name));
  raw.finishes.finishes.forEach((f) => playerText(`finish "${f.id}"`, f.name));
  (home?.surfaces ?? []).forEach((s) => playerText(`surface "${s.id}"`, s.name));
  for (const beat of raw.story.beats) {
    if (beat.goal) gameText(`story "${beat.id}"`, beat.goal.title);
    beat.goal?.steps.forEach((s) => [s.text, s.detail].forEach((t) => t && gameText(`story "${beat.id}"`, t)));
  }
  for (const [id, d] of Object.entries(raw.dialogue.dialogues)) d.lines.forEach((l) => gameText(`dialogue "${id}"`, l.text));
  for (const [id, cs] of Object.entries(raw.cutscenes.cutscenes)) cutsceneTexts(cs).forEach((t) => gameText(`cutscene "${id}"`, t));
  for (const tip of raw.news.tips ?? []) gameText(`news: dica "${tip.id}"`, tip.text);
  // Gato à vista: cada notinha é de uma chegada que existe (uma só por chegada); quem avisa conversa no passeio ou num lugar.
  const catNotes = raw.news.catNotes;
  if (catNotes) {
    const arrivalIds = new Set(raw.arrivals.arrivals.map((a) => a.id));
    const chatters = new Set([...(raw.npcs.walks ?? []).map((w) => w.npc), ...(raw.npcs.talks ?? []).map((t) => t.npc)]);
    const seen = new Set<string>();
    for (const n of catNotes.notes) {
      const where = `news: notinha de "${n.arrival}"`;
      if (!arrivalIds.has(n.arrival)) errors.push(`${where}: chegada inexistente`);
      if (seen.has(n.arrival)) errors.push(`${where}: repetida`);
      seen.add(n.arrival);
      gameText(where, n.headline);
      gameText(where, n.text);
    }
    if (catNotes.firstTip.length === 0) errors.push('news: catNotes.firstTip precisa de alguém');
    for (const t of catNotes.firstTip) {
      if (!chatters.has(t.npc)) errors.push(`news: catNotes.firstTip "${t.npc}" não passeia nem conversa num lugar`);
      gameText(`news: aviso de ${t.npc}`, t.text);
    }
  }

  return errors;
}

/** Falas da Fernanda (data/vet_text.json): seções -> chave -> texto. */
export type VetText = { schemaVersion: 1 } & Record<string, Record<string, string> | number | string>;

/** As falas que o jogo chama precisam existir. */
export function validateVetText(t: VetText): string[] {
  const need: Record<string, string[]> = {
    intake: ['hello', 'helloSick', 'helloAgain', 'tests', 'testsNegative', 'healthy', 'sick', 'neutered', 'earTipped', 'intact', 'tooYoung', 'tooThin', 'tooWeak', 'sickFirst', 'noBeds', 'noSlots', 'stayOvernight', 'takeHome', 'takeHomeSick', 'takeHomeSickAlone'],
    neuter: ['why', 'alreadyNeutered', 'booked', 'delivered', 'deliveredNoPen', 'diapers', 'released', 'aftercare', 'complication', 'complicationFixed', 'missedFeed'],
    discount: ['friend'],
    pickup: ['ready', 'notYet'],
    adoption: ['waitingAge', 'needsNeuter'],
  };
  const errors: string[] = [];
  for (const [section, keys] of Object.entries(need)) {
    const s = t[section];
    for (const k of keys) if (!s || typeof s !== 'object' || typeof s[k] !== 'string') errors.push(`vet_text: falta ${section}.${k}`);
  }
  return errors;
}
