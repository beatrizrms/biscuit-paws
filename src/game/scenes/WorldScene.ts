import Phaser from 'phaser';
import { assignBenchSpots, type BenchSpot } from '../../core/benchSpots';
import { nextRotation } from '../../core/variants';
import { pad } from '../gamepad';
import { touch, touchKey, type TouchAction } from '../touch';
import { fillControls } from '../../core/controls';
import { fillNames } from '../ui/text';
import { WalkFollowers } from '../WalkFollowers';
import type { LeashDef, WalkCat } from '../../core/neighborWalks';
import { cellsOf, doorAt, type DirtSpot, type NpcRoam, playerBlockBoxes, resolveMap, solidBoxes, solidRects, ySortDepth, type Cell, type Facing, type MapDoor, type MapInteraction, type PixelRect, type ResolvedMap } from '../../core/map';
import { HAND, HOTBAR_SIZE } from '../../core/hotbar';
import type { DayEndReason } from '../../core/events';
import { spreadBoxes } from '../../core/spread';
import { nowAbs } from '../../core/state';
import { stationKind } from '../../core/petcare';
import type { GameSession, Seat } from '../../core/session';
import { vehicleKey, type TrafficPass } from '../../core/traffic';
import { frameOf, sheetResolution } from '../../core/tiles';
import { snowCapCanvas, snowCapCells } from '../snowCapArt';
import { Player } from '../entities/Player';
import { CatSprite, catScale, catTexture, catWalkKey, type CatPlaces } from '../entities/Cat';
import { NpcSprite } from '../entities/Npc';
import { findPath, smoothPath } from '../../core/path';
import { plantBoxes } from '../../core/scenery';
import { pickETarget, type ECandidate } from '../../core/eTarget';
import { themeColor } from '../theme';
import { CustomerSprite } from '../entities/Customer';
import { iconFrame, iconFrameHalf, iconSheetKey } from '../icons';
import { addMapSprite, addTileImage, applyHue, tileScale } from '../tileArt';
import { RobotVacuumView } from '../RobotVacuumView';
import { WaiterRobotView } from '../WaiterRobotView';
import { MiniGameRegistry } from '../minigames/MiniGameRegistry';
import { actorsOf } from '../../core/arrivalModels';
import type { MiniGameParams, MiniGameResult } from '../../core/minigame';
import tilesetsJson from '../../../data/tilesets.json';
import type { HandItem } from '../../core/carry';
import { ScriptRunner, type ScriptStage } from '../ScriptRunner';
import { createRng, cellHash } from '../../core/rng';
import { isDebugOn } from '../debug';
import { RENDER_SCALE, VIEW_HEIGHT, VIEW_WIDTH, WORLD_ZOOM, fixedScreenRect, setupWorldCamera } from '../screen';
import type { DebugPanel } from '../ui/DebugPanel';
import { GameUi } from '../ui/GameUi';
import { broom, catObjectUses, content, controls, emoteImage, itemUse, serviceArt, uiText } from '../content';
import { DayNightLayer } from '../DayNightLayer';
import { WeatherLayer } from '../WeatherLayer';
import { seasonOf } from '../../core/calendar';
import { FireworksLayer } from '../FireworksLayer';
import type { ManualSlot } from '../../core/saveSlots';
import { services } from '../services';
import { restartDay, saveNow } from '../startGame';
import { openPause } from '../ui/menu/PauseMenu';
import { pageWasReloaded } from '../../platform/navigation';
import { t } from '../i18n';
import { darkness, formatClock, tintAt } from '../../core/time';
import { ambienceOf } from '../../core/ambience';
import { wallShadowsOf } from '../../core/wallShadow';
import { AmbienceLayer } from '../AmbienceLayer';
import { SceneryLayer } from '../SceneryLayer';
import { catShadow, personShadow } from '../groundShadow';
import type { Pose } from '../../core/appearance';
import { poseHoldsTool, poseTexture } from '../playerLook';
import { RoomView } from '../rooms/RoomView';
import { SoundEvents } from '../audio/SoundEvents';
import { InteractHint } from '../InteractHint';
import { CartBalloon } from '../CartBalloon';
import { PLACED_PREFIX } from '../../core/placement';
import type { PlacedItem } from '../../core/state';
import { CareBubbles, type CareStatus } from '../careBubbles';
import type { CareNeed } from '../../core/care';
import { runFactor } from '../../core/movement';
import playerJson from '../../../data/player.json';
import { AreaSelect } from '../AreaSelect';
import { daysText, workName } from '../ui/constructionText';
import { catSexText, vetLine } from '../ui/vetText';
import { parseClock } from '../../core/time';
import { lightsFloor } from '../../core/lights';
import { catSpots } from '../../core/cats';
import type { ClinicDelivery } from '../../core/clinic';
import { MomentQueue } from '../MomentQueue';
import { FONT, monoSize } from '../fonts';

/** Caixa de entrega: escala na pilha (0,5 = 32 px como a antiga) e nas mãos, e o passo da pilha. */
const PARCEL_PILE_SCALE = 0.5;
/** Quanto tempo o balão com o nome do gato fica (Meus gatos). */
const CAT_LABEL_MS = 5000;
/** Quem anda e dá de cara com ela para e espera até este tempo (ms); depois passa por ela, para nada travar. */
const NPC_WAIT_MS = 2500;
/** Quanto antes de encostar ele para (px do jogo). */
const NPC_STOP_PX = 6;
/** Empurrando quem espera na fila por este tempo (ms), ela passa: a fila não fecha a porta. */
const QUEUE_PUSH_MS = 600;

/** O corpo de uma pessoa do mapa e a vez de cada um passar (syncNpcBlockers). */
interface NpcBlocker {
  zone: Phaser.GameObjects.Zone;
  /** Há quanto tempo ele espera ela sair da frente (ou ela empurra alguém da fila), em ms. */
  waited: number;
  /** Parado por causa dela. */
  held: boolean;
  /** Os dois se atravessam até se separarem (esperou demais, ou já estavam um em cima do outro). */
  passing: boolean;
}

/** Cercadinho (3x2): as 4 vagas dos gatos (x dos pés, px do mundo a partir do canto) e a linha dos pés. */
const PEN_SLOTS_X = [26, 42, 58, 74];
const PEN_FEET_Y = 43;
/** A cerca da frente começa nesta fração da fileira de baixo (o que fica por cima dos gatos). */
const PEN_FENCE_FROM = 14 / 64;

/** A caixinha de transporte (tile do catálogo): o gato no colo fora do café e quem espera sem cercadinho. */
function clinicBoxTile(view: '' | '_lado' | '_costas' = ''): { sheet: string; frame: number } | null {
  const def = content.catalog.tiles[`vet_caixinha_gato${view}`];
  return def ? { sheet: def.sheet, frame: frameOf(content.catalog, def) } : null;
}
/** A caixinha nas mãos fica sempre nesta altura (px do jogo acima dos pés dela), em toda direção e em todo passo. */
const BOX_CARRY_HEIGHT = 22;
const PARCEL_PILE_STEP = 12;
const PARCEL_HAND_SCALE = 0.36;
const PARCEL_HAND_STEP = 9;
/** Ajuste da caixa em relação ao ponto da mão (positivo = mais para baixo): a base nas mãos, sem cobrir o rosto. */
const PARCEL_HAND_DROP = 5;

const playerRun = playerJson.run;

/** Tipos de coisa da dica "E" (os textos ficam em ui_text.json: hints). */
/** O joelho dos figurantes sentados é mais baixo no desenho que o dela: os pés sobem isto, para a dobra ficar na beirada. */
const NPC_KNEE = 3;
/** Primeira refeição: a fala entra com ele ainda comendo (faltando isto), e a espera tem um limite. */
const MEAL_REST_MS = 2500;
const MEAL_WAIT_MAX_MS = 20_000;
type HintKind = keyof typeof uiText.hints;

/**
 * O que o E faz agora: a dica (onde e o quê; null: o E age sem balão, como soltar a louça) e a ação. A dica e o E
 * saem do mesmo plano (planE), então o balão nunca diz uma coisa com o E fazendo outra.
 */
/** `count`: o contador ao lado do texto da dica ("Pia 3/6", "Pegar 2/6" com a bandeja). */
/** O que ela usa de costas (máquinas, utensílios, pia, lava-louças, despensa, balcão, vitrine, conserto). */
const STATION_HINTS: ReadonlySet<string> = new Set(['station', 'sink', 'washer', 'pantry', 'surface', 'display', 'repair']);
type EPlan = { hint: { x: number; y: number; kind: HintKind; count?: string } | null; run: () => boolean };

/**
 * Desempate do E entre coisas igualmente na frente dela (src/core/eTarget.ts): menor vence. A frente dela e a
 * ferramenta na mão vêm antes disto; o que é estado (entregar ao cliente, soltar o saco, levantar) vem antes de tudo.
 */
// job (o ponto "!" de um pedido aceito, temporário): antes do atendimento e das interações do mesmo lugar (a prateleira).
const E_TIER = { parcels: 1, catSettling: 2, job: 2, service: 3, pen: 3, cat: 4, interaction: 4, dirt: 5, bowl: 5, bowlEmpty: 8, seat: 9, putDown: 9 } as const;

type Keys = Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd' | 'run', Phaser.Input.Keyboard.Key>;

const GHOST_BAD = 0xd9475d;

/** Os móveis que têm troca piscam (sobe e desce a transparência) enquanto ela escolhe na assistência técnica. */
const UPGRADE_BLINK_MS = 420;
/** Meia largura do desenho dela (px), sem a folga do quadro: do lado do banco, a dica fica no banco em vez de subir para a cabeça dela. */
const SIT_HINT_HALF = 10;
/** Gato na caixinha: o balão de cuidado fica em cima dela (px acima do topo da caixinha, contando o ABOVE_FEET do balão). */
const ABOVE_BOX = 20;
/** Mudar de lugar com mais de um móvel perto: o escolhido fica dourado e uma seta pula em cima dele. */
const PICK_TINT = 0xffd36e;
/** Setas e WASD com o fantasma na mão: uma célula por toque. */
const GHOST_STEPS: Record<string, Cell> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const GHOST_DEPTH = 100_000;
/** A sujeira até tantas células dela deixa o HUD transparente em cima (a varrida alcança 2); recalcula a cada tanto (ms). */
const DIRT_FADE_CELLS = 3;
const DIRT_FADE_EVERY_MS = 150;
/** Vizinho passeando: o balãozinho sai quando ele passa a até tantas células dela e fica tanto tempo (ms). */
const NEIGHBOR_BARK_CELLS = 3;
const NEIGHBOR_BARK_MS = 3200;
/** Plateia dos eventos: a cada quanto tempo alguém de um grupinho fala, e quanto o balão fica. */
const CROWD_TALK_EVERY_MS = 2400;
const CROWD_TALK_MS = 2200;
/** Quem passeia na plateia para um pouco em cada ponto. */
const CROWD_PAUSE_MS = 1400;
/** Velocidade dos carros passando na rua (px do mundo por segundo). */
const TRAFFIC_SPEED = 170;
/** No máximo quantos veículos na rua ao mesmo tempo, quantos esperam na fila e o espaço entre um e outro (px do mundo). */
const TRAFFIC_MAX = 2;
const TRAFFIC_QUEUE = 2;
const TRAFFIC_GAP = 200;
/** Na praça, alguém de um grupinho fala a cada tanto (mais devagar que na plateia da festa). */
const AMBIENT_TALK_EVERY_MS = 4200;
/** Celular: segurando o direcional com o fantasma na mão, uma célula a cada tanto (ms). */
const TOUCH_NUDGE_MS = 220;
/** Caminhada de roteiro: sem chegar mais perto por tanto tempo (ms), ela muda de eixo e depois desiste. */
const AUTOWALK_STUCK_MS = 700;
/** A cada quantos minutos de jogo (mín, máx) um gato que já comeu volta ao pote para beliscar. */
const SNACK_EVERY_MIN = [150, 240] as const;
const FADE_MS = 160;
/** Quantas vezes o relógio corre mais rápido ao "Esperar". */
const WAIT_SPEED = 40;

const NO_INPUT = { up: false, down: false, left: false, right: false };
/** Sem a folha da pose sentada, no sofá: a borda do assento acima da base e o quadril acima dos pés (corte provisório). */
const SOFA_SEAT = 9;
const HIP_HEIGHT = 28;
/** Quanto tempo o ícone "se recompondo" fica depois de um café ou de brincar com o gato (ms). */
const RECOVER_ICON_MS = 1800;

/**
 * O mundo: desenha o mapa onde a personagem está (rua, café...), move a jogadora,
 * troca de mapa pelas portas e, dentro do café, cuida do modo de posicionar móveis.
 */
/** Chegada pegadas: o gato escondido aparece quando ela chega a tantas células. */
const ARRIVAL_REVEAL_CELLS = 2.5;
/** Chegada gato_leva: o guia espera se ela ficar mais longe que isto (células) e anda a esta velocidade (px/s). */
const ARRIVAL_GUIDE_WAIT_CELLS = 3;
const ARRIVAL_GUIDE_SPEED = 55;

export class WorldScene extends Phaser.Scene implements ScriptStage {
  session!: GameSession;
  private isNew = false;
  /** A partida começou pela Home (e não direto pela URL, com ?jogar): o F5 não precisa voltar pausado. */
  private fromHome = false;
  /** Slot manual desta partida (o autosave lembra dele). */
  private slot: ManualSlot = 'slot1';
  ui!: GameUi;
  private player!: Player;
  private keys!: Keys;
  private mapImages?: Phaser.GameObjects.Group;
  private solids?: Phaser.Physics.Arcade.StaticGroup;
  private solidCollider?: Phaser.Physics.Arcade.Collider;
  /** Potes e caminhas: colidem só com ela (world.playerBlockTiles). */
  private playerSolids?: Phaser.Physics.Arcade.StaticGroup;
  private playerSolidCollider?: Phaser.Physics.Arcade.Collider;
  /** Potes: os gatos não atravessam, menos quem está indo comer ou comendo (world.catBlockTiles). */
  private catSolids?: Phaser.Physics.Arcade.StaticGroup;
  /** Com que hora (dia/noite) o mapa foi desenhado: virou (18h), o céu do quintal troca (redesenha o café). */
  private shownVariantNight = false;
  /** Clientes no lugar (sentados ou em pé no balcão): a célula deles vira sólida só para ela (refeito quando mudam). */
  private customerSolids?: Phaser.Physics.Arcade.StaticGroup;
  private customerCollider?: Phaser.Physics.Arcade.Collider;
  private customerSolidKey = '';
  /** NPCs (Gabi, Dona Neusa, o Tião...): um corpo nos pés de cada um, que acompanha o NPC; só bloqueia com ele parado. */
  private npcBlockers?: Phaser.Physics.Arcade.Group;
  private npcBlockerCollider?: Phaser.Physics.Arcade.Collider;
  private npcBlockerOf = new Map<NpcSprite, NpcBlocker>();
  /**
   * Posicionando: um item da mochila, ou (moveUid) um móvel do café mudando de lugar, com o que está em cima dele
   * (riders: fantasmas que acompanham, já na altura do tampo).
   */
  /** Marcando a área de uma obra (troca de acabamento). */
  private areaSelect: AreaSelect | null = null;
  /** Fila dos momentos que acontecem sozinhos no mundo (MomentQueue): um de cada vez, nenhum se perde. */
  private moments = new MomentQueue();
  /** Vizinhos passeando neste mapa agora (data/npcs.json: walks) e os gatos que vão atrás. */
  private readonly neighborWalks = new Map<string, WalkFollowers>();
  private neighborWalksCheckedAt = -Infinity;
  /** Quem já soltou o balãozinho neste passeio (uma vez por passeio, quando passa perto dela). */
  private readonly walkBarked = new Set<string>();
  /** A plateia do evento no quintal (session.festivalCrowd): quem está aqui, e a vez da conversa. */
  /** Os bonecos da plateia (o próprio sprite: um roteiro que chama o mesmo NPC troca o boneco, e o dele não é da plateia). */
  private readonly crowd = new Map<string, NpcSprite>();
  private crowdGroups: string[][] = [];
  private crowdCheckedAt = -Infinity;
  private crowdTalkAt = 0;
  private crowdTurn = 0;
  /** Figurantes da praça e da rua (session.ambientPeople): os bonecos, o bloco do sorteio na tela e a vez da conversa. */
  private readonly ambient = new Map<string, NpcSprite>();
  /** Quem anda pelo lugar (a Fernanda na clínica): o NPC e o jeito de andar; summoned: chamada (vindo ou na consulta). */
  private readonly roamers = new Map<string, { sprite: NpcSprite; roam: NpcRoam; home: { at: Cell; facing: Facing }; summoned: boolean }>();
  /** NPCs parados do mapa que têm conversa (npcs.json: talks; a Camila na praça): E conversa e dá presente. */
  private readonly talkers = new Set<string>();
  private ambientBlock: number | null = null;
  /** Acabou de entrar no mapa: a turma já está lá (sem aparecer devagar). */
  private ambientFresh = true;
  private ambientGroups: string[][] = [];
  private ambientCheckedAt = -Infinity;
  private ambientTalkAt = 0;
  private ambientTurn = 0;
  /** Quem está atravessando a rua (session.ambientPassersNow) e as travessias já começadas neste mapa. */
  private readonly passers = new Map<string, NpcSprite>();
  private readonly passesStarted = new Set<string>();
  /** Carros passando na rua: os que estão na tela e o último minuto já olhado (null = acabou de entrar no mapa). */
  private trafficImages: Phaser.GameObjects.Image[] = [];
  /** Veículos da agenda esperando espaço para entrar na rua (no máximo TRAFFIC_QUEUE; os de sobra não passam). */
  private trafficQueue: TrafficPass[] = [];
  private trafficMinute: number | null = null;
  /** O ônibus está levando ela (sem andar nem agir até o dia encerrar). */
  private ridingBus = false;
  /** O Tião consertando um equipamento (fora do mapa de NPCs: pode coincidir com ele na obra). */
  private repairNpcs = new Map<string, NpcSprite>();
  /** "!" em cima de cada equipamento quebrado. */
  private brokenIcons = new Map<string, Phaser.GameObjects.Image>();
  /** Barra do conserto em cima do equipamento (separada das barras de preparo, que são refeitas a cada quadro). */
  private repairBars = new Map<string, Phaser.GameObjects.Image>();
  /** O enfeite no fantasma saiu da caixa de Natal: ao posicionar, sai o próximo. */
  /** O enfeite sendo posicionado saiu desta caixa (Natal ou Halloween): posicionou, sai o próximo. */
  private placingFromBox: string | null = null;
  /**
   * Quando o móvel foi para a mão (performance.now): setas apertadas antes disso não andam com o fantasma. Num quadro
   * lento, o Phaser entrega a seta da caminhada depois do F que pegou o móvel, e ele andava uma casa a mais.
   */
  private placingSince = 0;
  /** Os próximos móveis da caixa do correio a posicionar (um depois do outro). */
  private parcelQueue: string[] = [];
  /** O balão com o nome do gato (Meus gatos > tocar no gato). */
  private catLabel?: Phaser.GameObjects.Container;
  /** `as`: a peça girada (outra da mesma família, items.json: variants); sem, a do próprio item. */
  private placing: { itemId: string; as?: string; ghosts: Phaser.GameObjects.Image[]; at: Cell; moveUid?: string; riders?: { ghosts: Phaser.GameObjects.Image[]; w: number; lift: number }[] } | null = null;
  /** Imagens do mapa por objeto (id): o móvel sendo mudado de lugar fica esmaecido no lugar de origem. */
  private objectImages = new Map<string, Phaser.GameObjects.Image[]>();
  /** Clínica: gatos que a cena segura (isolados ou internados: sem andar nem colidir) e as caixinhas do canto. */
  private clinicHeld = new Set<string>();
  private isoBoxes = new Map<string, Phaser.GameObjects.Image>();
  private debugPanel?: DebugPanel;
  private changingMap = false;
  private dayNight!: DayNightLayer;
  /** Chuva, neve e folhas ao vento nas áreas ao ar livre; o clima mostrado agora (para refazer quando mudar). */
  private weatherFx!: WeatherLayer;
  private fireworksFx!: FireworksLayer;
  private shownWeather = '';
  /** Dia em que o clima foi desenhado (a cor das folhas depende da estação). */
  private shownWeatherDay = 0;
  /** Cômodos do café: escuro, destaque, câmera, luz de fora. */
  private roomView: RoomView | null = null;
  private robotView?: RobotVacuumView;
  private waiterView?: WaiterRobotView;
  /** Sons ligados aos eventos e ao lugar. */
  private sounds: SoundEvents | null = null;
  /** Varrendo (a jogadora fica parada até terminar). */
  private sweeping = false;
  /** Um mini game está aberto (o mundo está pausado embaixo). */
  private miniGameOpen = false;
  /** Tocando a animação de usar um item da barra (ração na tigela, petisco no gato). */
  private usingItem = false;
  /** "Esperar": o relógio corre depressa até a meta de espera concluir. */
  /** "Esperar": o relógio corre depressa até este momento absoluto. */
  private waitUntilAbs: number | null = null;
  /** Dica "E" em cima do que dá para usar agora. */
  private hint!: InteractHint;
  /** O carrinho do mercado em cima da cabeça dela (no mercado, com algo nele). */
  private cartBalloon!: CartBalloon;
  private cartNow = { count: 0, total: 0 };
  private hintCheckedAt = 0;
  /** Balão de cuidado em cima de cada gato (remédio, banho, carinho); o que falta é relido 2 vezes por segundo. */
  private careBubbles!: CareBubbles;
  /** Luz e sombra de ambiente (sombras de contato, parede com piso, luz das janelas, vinheta). */
  private ambience!: AmbienceLayer;
  private scenery!: SceneryLayer;
  private careNeeds = new Map<string, CareNeed[]>();
  private careCheckedAt = -Infinity;
  private parcelImages: Phaser.GameObjects.Image[] = [];
  private surfaceIcons: Phaser.GameObjects.Image[] = [];
  private handIcons: Phaser.GameObjects.Image[] = [];
  private handsKey = '';
  private carriedCatSprite: Phaser.GameObjects.Sprite | null = null;
  private sinkSprite: Phaser.GameObjects.Sprite | null = null;
  private sinkBar: Phaser.GameObjects.Image | null = null;
  private sinkCleanUntil = 0;
  private equipAnims = new Map<string, Phaser.GameObjects.Sprite>();
  private progressBars = new Map<string, Phaser.GameObjects.Image>();
  private customerViews = new Map<string, CustomerSprite>();
  private customersFresh = true;
  /** De onde o convidado sai andando para a mesa (onde a conversa com ele acabou). */
  private guestFrom: Cell | null = null;
  private carriedImages: Phaser.GameObjects.Image[] = [];
  /** Caixas que chegaram e ainda não foram deixadas pela entregadora (animação na rua). */
  private arriving = 0;
  private vanQueue: string[] = [];
  private vanBusy = false;
  private vanObjects: Phaser.GameObjects.GameObject[] = [];
  private jobIcons: Phaser.GameObjects.Image[] = [];
  /** A campanha da CED no beco: as caixas (e a que balança) e os gatos da colônia (fora da lista dos gatos do café). */
  private cedActors: Phaser.GameObjects.GameObject[] = [];
  private cedCats = new Map<string, CatSprite>();
  /** Algo da chegada de gato ou dos pedidos está escondido por um roteiro (clearStage, ou a mesma pessoa em cena): no fim, desenha de novo. */
  private stageCleared = false;
  /** Gato (e vizinho) da chegada esperando no mapa. */
  private arrivalActors: Phaser.GameObjects.GameObject[] = [];
  /** A fita da inauguração na porta, em três pedaços (só durante a cena). */
  private ribbonPieces: Phaser.GameObjects.Image[] = [];
  /** pegadas: o gato escondido (só aparece de perto) e quantas pegadas estão desenhadas (a neve cobre com o tempo). */
  private arrivalHidden: Phaser.GameObjects.Sprite | null = null;
  private arrivalTrailKey: number | null = null;
  /** Gato carteiro: onde ele está desenhado ('' = fora do horário). */
  private arrivalFeedKey = '';
  /** gato_leva: o gato do café que guia e a próxima célula do caminho. */
  private arrivalGuide: { sprite: Phaser.GameObjects.Sprite; next: number; variant: string } | null = null;
  private lastDay: { reason: DayEndReason; earned: number; jobs: number; served: number } | null = null;
  /** Onde ela estava quando sentou no sofá (para levantar no mesmo lugar). */
  private restFrom: { x: number; y: number } | null = null;
  private recoverIcon!: Phaser.GameObjects.Image;
  private recoverIconUntil = 0;
  private cats: CatSprite[] = [];
  private npcs = new Map<string, NpcSprite>();
  private scripts!: ScriptRunner;
  /** Esperas dos roteiros: resolvem quando a condição vale (conferido a cada quadro). */
  private waiters: { until: () => boolean; resolve: () => void }[] = [];
  /** Caminhada da jogadora guiada por roteiro. */
  /**
   * Caminhada de roteiro (playerWalk): o alvo, a menor distância já alcançada e desde quando ela não melhora (para
   * perceber que travou num móvel ou parede) e se já tentou ir primeiro na vertical.
   */
  /** A fila do pote (ids de gatos esperando a vez), o pote da última ração e quando um gato volta para beliscar. */
  private eatQueue: string[] = [];
  private bowlUid = '';
  private nextSnackAt = 0;
  private autoWalk: { x: number; y: number; resolve: () => void; best?: number; since?: number; verticalFirst?: boolean; lastDx?: number; lastDy?: number } | null = null;
  private catColliders: Phaser.Physics.Arcade.Collider[] = [];
  /** Depois de passar por uma porta, só usa outra quando a jogadora soltar a seta para cima (sem vai e vem). */
  private doorLocked = false;
  map!: ResolvedMap;

  constructor() {
    super('World');
  }

  init(data: { session: GameSession; isNew: boolean; slot: ManualSlot; fromHome?: boolean }): void {
    this.session = data.session;
    this.isNew = data.isNew;
    this.fromHome = !!data.fromHome;
    this.slot = data.slot;
  }

  create(): void {
    setupWorldCamera(this);
    const uiRoot = document.getElementById('ui')!;
    this.ui = new GameUi(uiRoot, this.session, { onPlace: (id) => this.startPlacing(id), onWait: (until) => (this.waitUntilAbs = until), onSelectArea: (s, f) => this.startAreaSelect(s, f), onPickUpgrade: () => this.startUpgradePick(), onLocateCat: (id) => this.locateCat(id), onSpeak: (npc) => this.faceTalkers(npc), sceneBusy: () => this.scripts?.isRunning() ?? false }, isDebugOn());

    this.player = new Player(this, 0, 0);
    // Depois da física: o que ela segura e as sombras usam a posição deste quadro (no update, ficavam um quadro atrás).
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.followActors, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.followActors, this));
    this.dayNight = new DayNightLayer(this);
    this.weatherFx = new WeatherLayer(this);
    this.fireworksFx = new FireworksLayer(this);
    this.scripts = new ScriptRunner(this.session, this);
    this.hint = new InteractHint(this);
    // Controle de videogame: o A é o E no mundo, o Enter nas falas e janelas, a ação nos mini games (gamepad.ts).
    // Janela aberta (Market, mochila, cardápio, celular): o destaque anda por ela; fala por cima da janela vem antes.
    pad.context = () =>
      this.miniGameOpen ? 'minigame' : this.areaSelect ? 'area' : this.ui.isDialogueOpen() ? 'ui' : this.ui.isPanelOpen() || this.ui.isCatalogOpen() || this.ui.isGoalsOpen() ? 'panel' : this.ui.isBusy() ? 'ui' : this.placing || this.movePick || this.pickingUpgrade ? 'placing' : 'world';
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (pad.context = () => 'ui'));
    this.cartBalloon = new CartBalloon(this);
    this.session.bus.on('cart.changed', ({ count, total }) => (this.cartNow = { count, total }));
    this.careBubbles = new CareBubbles(this, this.session.content.health.care);
    this.ambience = new AmbienceLayer(this, this.session.content.dayNight.ambience);
    this.scenery = new SceneryLayer(this);
    this.loadMap(this.session.location());

    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = this.input.keyboard!.addKeys({
      up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT, w: K.W, a: K.A, s: K.S, d: K.D,
      // Correr: a tecla de data/controls.json (run).
      run: K[(controls.actions.run?.keys?.[0] ?? 'R') as keyof typeof K],
      // Sem captura: senão W, A, S, D não dá para digitar na caixa de nome do gato.
    }, false) as Keys;
    // Teclas de ação por evento: um toque rápido nunca se perde. Quais teclas: data/controls.json (cada ação).
    // Market (C): o Market do celular (compra online: funciona em qualquer lugar; posicionar só dentro do café).
    const openMarket = () => {
      if (this.ui.isDialogueOpen()) return;
      this.cancelPlacing();
      this.ui.toggleCatalog();
    };
    this.onAction('market', openMarket);
    // T: come ou bebe o que está pronto na mão (recompõe energia: cafeína mais, depois açúcar; um por hora do jogo).
    this.onAction('eat', () => {
      if (this.ui.isDialogueOpen() || this.ui.isBusy()) return;
      // Com o móvel na mão, o botão do T é o Girar (no celular).
      if (this.placing) return this.rotatePlacing();
      this.tryDrinkCoffee();
    });
    // G: gira o móvel na mão (a cadeira, a banqueta...).
    this.onAction('rotate', () => this.placing && !this.ui.isBusy() && this.rotatePlacing());
    for (const ev of ['hands.changed', 'hotbar.changed', 'item.received', 'energy.recovered'] as const) this.session.bus.on(ev, () => this.refreshDrinkButton());
    this.refreshDrinkButton();
    // Q: mudando um móvel de lugar, guarda na mochila.
    // Guardar: o móvel que estava no café volta para a mochila; o que estava saindo da mochila só volta (cancela).
    this.onAction('store', () => {
      if (this.ui.isBusy()) return;
      if (this.placing && !this.placing.moveUid) {
        this.parcelQueue = [];
        return this.cancelPlacing();
      }
      this.storeMoving();
    });
    // F: muda de lugar o móvel ao lado dela, pelo teclado (o botão direito faz o mesmo com o mouse). Com o fantasma
    // na mão, F (ou Enter) solta; setas e WASD andam com ele uma célula por toque e a personagem fica parada.
    this.onAction('moveFurniture', () => {
      if (this.ui.isBusy() || this.areaSelect || this.changingMap || this.scripts.isRunning()) return;
      if (this.pickingUpgrade) return this.pickUpgradeNear();
      if (this.movePick) return this.cycleMovePick();
      if (this.placing) return this.dropPlacing();
      if (!this.session.atHome()) return this.ui.toastText('notHome');
      const uids = this.furnitureCandidates();
      if (uids.length === 0) return this.ui.problem('no_furniture_near');
      this.chooseToMove(uids);
    });
    // Enter (confirm e drop; o F do drop já é o do Mover, acima).
    this.onAction(['confirm', 'drop'], () => {
      if (this.ui.isBusy()) return;
      if (this.pickingUpgrade) this.pickUpgradeNear();
      else if (this.movePick) this.confirmMovePick();
      else if (this.placing) this.dropPlacing();
    });
    // Direto do navegador, não da fila do Phaser: num quadro lento a fila é lida duas vezes e uma seta virava dois
    // passos. Segurar a seta não repete (como antes); setas de antes do móvel ir para a mão não contam.
    const ghostKey = (e: KeyboardEvent) => {
      const step = GHOST_STEPS[e.code];
      if (!step || e.repeat || !this.placing || this.ui.isBusy() || e.timeStamp < this.placingSince) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.nudgeGhost(step);
    };
    window.addEventListener('keydown', ghostKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', ghostKey));
    this.onAction(['pause', 'cancel'], () => {
      if (this.areaSelect) return; // a seleção da área trata o Esc (cancela)
      if (this.pickingUpgrade) this.finishUpgradePick(null);
      else if (this.movePick) this.endMovePick();
      else if (this.placing) {
        this.parcelQueue = []; // o resto da caixa fica na mochila
        this.cancelPlacing();
      } else if (this.ui.isCatalogOpen() || this.ui.isPanelOpen()) {
        this.ui.closeCatalog();
        this.ui.closeShop();
      } else if (!this.ui.isBusy() && !this.changingMap && !this.scripts.isRunning()) this.openPause();
    });
    // E: interagir com o que estiver perto (o caixa do mercado...). E de novo fecha a loja.
    this.onAction('interact', () => {
      if (this.areaSelect) return;
      if (this.ui.isPanelOpen()) return this.ui.closeShop();
      if (this.ui.isBusy() || this.sceneHold) return;
      if (this.pickingUpgrade) return this.pickUpgradeNear();
      if (this.movePick) return this.confirmMovePick();
      // Com o móvel na mão (mudando de lugar ou posicionando), E solta: não usa o que está perto (a cafeteira...).
      if (this.placing) return this.dropPlacing();
      const plan = this.planE();
      if (plan?.run()) this.faceStation(plan);
    });
    // P: o celular ("Vila Hoje"), depois do prólogo.
    // M: quadro do cardápio; I: mochila (no café ou em qualquer lugar, depois do prólogo).
    const openMenuBoard = () => {
      if (this.ui.isBusy()) return this.ui.isPanelOpen() && this.ui.closeShop();
      if (!this.session.atHome()) return this.ui.toastText('notHome');
      this.ui.openMenuBoard();
    };
    this.onAction('menuBoard', openMenuBoard);
    const openBackpack = () => {
      if (this.ui.isBusy()) return this.ui.isPanelOpen() && this.ui.closeShop();
      // Posicionando: o item volta para a mochila (o que estava no mapa é recolhido) e a mochila abre (ex.: pôr na barra).
      if (this.placing) {
        this.parcelQueue = [];
        if (this.placing.moveUid) this.storeMoving();
        else this.cancelPlacing();
      }
      this.ui.openBackpack();
    };
    this.onAction('backpack', openBackpack);
    const openPhone = () => {
      if (this.ui.isNewsOpen()) return this.ui.closeShop();
      // Antes do fim do prólogo, o celular abre só com o Market (NewsPanel).
      if (this.ui.isBusy()) return;
      this.ui.openNews('phone');
    };
    this.onAction('phone', openPhone);
    // O losango de atalhos (Tab, Y no controle, Menu no toque): celular, mochila, cardápio e metas num lugar só.
    // Com uma janela aberta, fecha a janela (o mesmo botão entra e sai).
    const openRecipeBook = () => {
      if (this.ui.isBusy()) return this.ui.isPanelOpen() && this.ui.closeShop();
      if (!this.session.recipeBookOpen()) return this.ui.toast(uiText.recipeBook.notYet);
      this.ui.openRecipeBook();
    };
    this.onAction('recipeBook', openRecipeBook);
    const quick = { phone: openPhone, backpack: openBackpack, menuBoard: openMenuBoard, market: openMarket, goals: () => this.ui.toggleGoals() };
    this.onAction('quickMenu', () => {
      if (this.ui.isQuickMenuOpen()) return this.ui.closeQuickMenu();
      if (this.ui.isGoalsOpen()) return this.ui.toggleGoals();
      if (this.ui.isPanelOpen() || this.ui.isCatalogOpen()) {
        this.ui.closeCatalog();
        return this.ui.closeShop();
      }
      if (this.ui.isBusy() || this.placing || this.areaSelect || this.changingMap || this.scripts.isRunning()) return;
      this.ui.openQuickMenu((opens) => quick[opens]());
    });
    // Barra de itens: 1 a 8 escolhem o espaço (também com a mochila aberta); a roda do mouse passa de um em um.
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 0 || n > HOTBAR_SIZE) return;
      if (this.ui.isBusy() && !this.ui.isPanelOpen()) return;
      // 0: a mão livre (nada na mão).
      if (n === 0) return this.session.selectHotbarSlot(HAND);
      if (this.ui.backpackNumberKey(n)) return;
      this.session.selectHotbarSlot(n - 1);
    });
    const stepHotbar = (dir: number) => {
      if (this.ui.isBusy() || this.placing || dir === 0) return;
      // A roda passa pela mão livre também (de -1 a HOTBAR_SIZE - 1).
      const { active } = this.session.state.hotbar;
      const n = HOTBAR_SIZE + 1;
      this.session.selectHotbarSlot(((active + 1 + (dir > 0 ? 1 : -1) + n) % n) - 1);
    };
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => stepHotbar(dy));
    // LB/RB do controle de videogame: um espaço por toque, como a roda.
    pad.onHotbar = (dir) => this.scene.isActive() && !this.miniGameOpen && stepHotbar(dir);
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.moveGhost(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointerDown(p));

    const rebuildIfHome = () => this.session.atHome() && this.buildMap();
    this.session.bus.on('item.placed', rebuildIfHome);
    // Caixa de enfeites aberta: o enfeite que saiu vai direto para o fantasma de posicionar.
    this.session.bus.on('xmas.box_opened', ({ itemId, box }) => {
      this.startPlacing(itemId);
      this.placingFromBox = this.placing ? box : null;
    });
    this.session.bus.on('item.picked_up', rebuildIfHome);
    this.session.bus.on('item.removed', rebuildIfHome);
    this.session.bus.on('plant.grew', rebuildIfHome);
    this.session.bus.on('item.moved', rebuildIfHome);
    this.session.bus.on('item.upgraded', rebuildIfHome);
    // Tigela enchida e areia trocada: a arte cheia (item.fillTiles).
    this.session.bus.on('bowl.filled', rebuildIfHome);
    // Pote e caixa automáticos: abasteceu, a arte cheia (com ração ou areia guardada).
    this.session.bus.on('pet.loaded', rebuildIfHome);
    // Vitrine: a arte cheia (display.fullTile) com algo dentro, a vazia sem nada. Só redesenha quando ela passa de uma
    // para a outra (o primeiro doce que entra, o último que sai), não a cada fatia.
    const displayDrawn = new Map<string, boolean>();
    const displayChanged = ({ uid }: { uid: string }) => {
      if (!uid) return;
      const stocked = (this.session.state.displays[uid]?.length ?? 0) > 0;
      if (displayDrawn.get(uid) === stocked) return;
      displayDrawn.set(uid, stocked);
      rebuildIfHome();
    };
    this.session.bus.on('display.stored', displayChanged);
    this.session.bus.on('display.taken', displayChanged);
    this.session.bus.on('litter.refilled', rebuildIfHome);
    // O Tião chega às 08:00 e vai embora no fim do expediente: aparece martelando ou some, se ela estiver no mapa da obra.
    this.session.bus.on('equipment.repair_started', ({ uid }) => this.showRepairNpc(uid));
    this.session.bus.on('equipment.repaired', ({ uid }) => {
      const npc = this.repairNpcs.get(uid);
      this.repairNpcs.delete(uid);
      void npc?.leave();
    });
    this.session.bus.on('construction.shift', ({ working, map }) => {
      if (map !== this.map.id || this.moments.has('builder')) return;
      const npcId = this.session.content.construction.npc;
      const spot = this.session.builderAt(map);
      if (working && spot) {
        this.spawnNpc(npcId, spot.at, spot.facing);
        this.npcs.get(npcId)?.loopAt('martelando', spot.at, this.map.tileSize);
      } else if (!working) {
        // Fim do expediente: ele anda até a saída (a porta da rua, no café) e some lá, em vez de sumir no lugar.
        const npc = this.npcs.get(npcId);
        this.npcs.delete(npcId);
        if (npc) void this.walkOutAndLeave(npc);
      }
    });
    this.session.bus.on('surface.painted', rebuildIfHome);
    this.session.bus.on('dirt.cleaned', rebuildIfHome);
    this.session.bus.on('curtain.toggled', rebuildIfHome);
    // Cômodos: o mapa, a câmera (só o que ela conhece) e a luz do quintal mudam; descobrir tem um momento.
    for (const ev of ['room.opened', 'room.restored'] as const) this.session.bus.on(ev, () => this.session.atHome() && this.refreshRooms());
    this.session.bus.on('room.discovered', ({ trigger, highlight }) => {
      if (!this.session.atHome()) return;
      this.refreshRooms();
      if (highlight) void this.discoveryMoment(highlight, trigger);
    });
    this.session.bus.on('item.received', ({ itemId }) => {
      // A chave achada na sujeira: destaca a porta que ela abre, se a porta já está à vista (a do quintal ainda está
      // escondida quando ela acha a chave: é um mistério até a cena do jardim secreto).
      const door = this.session.content.rooms.doors.find((d) => d.requires?.item === itemId);
      if (door && this.session.atHome() && this.session.doorState(door.id) !== 'hidden') this.roomView?.highlight(door.at);
    });
    // Pontos de pedido: marcadores (neve...) e o "!" em cima de cada ponto pendente.
    for (const ev of ['arrival.started', 'arrival.step', 'arrival.finished', 'job.accepted', 'job.progress', 'job.completed', 'festival.started', 'festival.scheduled', 'festival.progress', 'festival.finished', 'festival.missed', 'opening.poster', 'room.discovered'] as const) this.session.bus.on(ev, () => this.refreshJobPoints(true));
    // O "!" do porão aparece quando o último cliente sai (e some se alguém entra): só os marcadores, sem redesenhar o mapa.
    for (const ev of ['customer.left', 'customer.arrived'] as const) this.session.bus.on(ev, () => this.refreshJobPoints());
    // O "!" da história (story.json: point): aparece e some com os marcos.
    this.session.bus.on('story.beat_completed', () => this.refreshJobPoints());
    for (const ev of ['ced.capture_started', 'ced.trap_set', 'ced.cat_scared', 'ced.cat_back', 'ced.cat_inside', 'ced.cat_caught', 'ced.capture_ended', 'ced.cat_kept', 'ced.release_others', 'ced.cat_released', 'ced.campaign_done', 'ced.cat_adopted'] as const) this.session.bus.on(ev, () => this.refreshJobPoints());
    this.session.bus.on('day.ended', (summary) => (this.lastDay = summary));
    // Correio: o furgão chega se ela estiver na rua; senão, só o aviso.
    this.session.bus.on('delivery.arrived', ({ deliveryId }) => {
      if (this.session.location() === this.session.content.delivery.door.map) {
        this.arriving++;
        this.vanQueue.push(deliveryId);
        void this.playVan();
      } else this.ui.toast(uiText.delivery.arrivedAway);
    });
    for (const ev of ['delivery.ordered', 'delivery.picked_up', 'delivery.unpacked', 'delivery.dropped'] as const) this.session.bus.on(ev, () => this.refreshParcels());
    for (const ev of ['hands.changed', 'prep.ready', 'prep.started', 'customer.left', 'customer.served', 'dish.washed', 'dish.left', 'waiter.picked', 'waiter.serving', 'waiter.served'] as const) this.session.bus.on(ev, () => this.refreshSurfaces());
    this.session.bus.on('customer.left', ({ customerId, happy, stars, reputation }) => stars !== undefined && this.showReview(customerId, happy, stars, reputation ?? 0));
    this.session.bus.on('dish.washed', () => (this.sinkCleanUntil = this.time.now + 1500));
    // Onde os gatos estão (o núcleo decide o efeito deles no atendimento: catMood.ts).
    this.session.setCatLocator(() => (this.map.id === this.session.content.map.id ? this.cats.filter((c) => c.active && c.visible).map((c) => ({ id: c.catId, cell: c.cell() })) : []));
    this.session.bus.on('customer.served', ({ customerId, price, tip, wanted, recipeId, catTip }) => {
      const view = this.customerViews.get(customerId);
      if (!view) return;
      // Gato feliz perto deixou a gorjeta maior: um coraçãozinho sobe de quem pagou.
      if (catTip) {
        const heart = this.add.text(view.sprite.x, view.sprite.y - 86, '♥', { fontFamily: FONT, fontSize: '12px', color: '#d97890', stroke: '#fff4e0', strokeThickness: 3 }).setOrigin(0.5).setDepth(99_600);
        this.tweens.add({ targets: heart, y: heart.y - 14, alpha: 0, delay: 700, duration: 900, onComplete: () => heart.destroy() });
      }
      // Pedido errado: ele mesmo reclama, num balão de fala.
      if (wanted) {
        const name = (id: string) => this.session.content.recipes[id]?.name ?? id;
        this.speechBubble(view.sprite, uiText.service.wrongBubble.replace('{wanted}', name(wanted)).replace('{name}', name(recipeId)), 3500, 18);
      }
      const x = view.sprite.x;
      const y = view.sprite.y - 66;
      // A moeda é 32 x 32 (PixelLab): pela metade, 16 px no mundo, nítida.
      const coin = this.add.image(x - 8, y, 'coin16').setScale(0.5).setDepth(99_600);
      const label = this.add.text(x + 2, y, `+${price + tip}`, { fontFamily: FONT, fontSize: '8px', color: '#7a4f1c', stroke: '#fff4e0', strokeThickness: 3 }).setOrigin(0, 0.5).setDepth(99_600);
      this.tweens.add({ targets: [coin, label], y: y - 16, alpha: 0, delay: 500, duration: 900, onComplete: () => (coin.destroy(), label.destroy()) });
      // Moedinhas saltando de quem pagou e, na bebida quente, o vapor subindo (guia de estilo, seção 7).
      this.coinBurst(x, view.sprite.y - 40);
      if (this.session.content.recipes[recipeId]?.vessel === 'cup') this.time.delayedCall(120, () => view.steam());
    });
    this.session.bus.on('crowdfund.donated', ({ customerId, amount }) => {
      const view = customerId ? this.customerViews.get(customerId) : undefined;
      if (!view) return;
      const x = view.sprite.x;
      const y = view.sprite.y - 84;
      const label = this.add.text(x, y, `♥ +${amount}`, { fontFamily: FONT, fontSize: '8px', color: '#d97890', stroke: '#fff4e0', strokeThickness: 3 }).setOrigin(0.5).setDepth(99_600);
      this.tweens.add({ targets: label, y: y - 16, alpha: 0, delay: 900, duration: 1000, onComplete: () => label.destroy() });
    });
    this.session.bus.on('cat.sheltered', ({ catId }) => this.spawnCat(catId, this.feetCell()));
    // Petisco: sobe um coração, mesmo quando os pontos ainda não completaram mais um.
    this.session.bus.on('cat.treated', ({ catId, heart }) => heart || this.floatHeart(catId));
    this.session.bus.on('cat.affection_changed', ({ catId, from, to }) => to > from && this.floatHeart(catId));
    // Ração no pote: todos comeram (núcleo), mas vão até o pote um de cada vez (a fila do pote).
    this.session.bus.on('cat.fed', ({ catId, bowlUid }) => {
      this.bowlUid = bowlUid;
      if (!this.eatQueue.includes(catId)) this.eatQueue.push(catId);
    });
    // Fim do dia: ela vai para casa (transição) e amanhece chegando pela rua.
    // Ponto de extensão: com o quartinho (world.sleepMap), ela dorme no café em vez de ir para casa.
    // Energia: sentar/levantar do sofá e o ícone depois de um café ou de brincar com o gato.
    // Ceia de Natal: quem pegou o quitute na mesa fala (balão) e ganha corações; a louça fica suja na mesa.
    this.session.bus.on('xmas.treat_taken', ({ npc, line, points }) => {
      const sprite = this.npcs.get(npc);
      if (!sprite) return;
      this.floatHearts(sprite.x, sprite.y - sprite.displayHeight, points);
      this.speechBubble(sprite, fillNames(this.session, line), 3500);
      this.refreshSurfaces();
    });
    this.session.bus.on('rest.changed', ({ uid }) => (uid ? this.sitOn(uid) : this.standUp()));
    this.session.bus.on('energy.recovered', () => (this.recoverIconUntil = this.time.now + RECOVER_ICON_MS));
    // O balão da folha de ícones (64 px, no tamanho dos balões de cuidado); sem a folha, o desenhado por código.
    const recover = this.textures.exists(iconSheetKey('pixellab')) ? iconFrameHalf(this, 'recompondo') : undefined;
    this.recoverIcon = (recover ? this.add.image(0, 0, recover.key, recover.frame).setScale(recover.scale * 0.5) : this.add.image(0, 0, recoverIconTexture(this)).setScale(0.5)).setVisible(false);
    this.session.bus.on('day.started', ({ day }) => {
      this.changingMap = true;
      const cam = this.cameras.main;
      cam.fadeOut(400, 27, 33, 64);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, async () => {
        this.waitUntilAbs = null;
        await this.ui.showDayTransition(day, this.lastDay ?? undefined);
        this.loadMap(this.session.location(), this.session.morningSpawn(), 'down');
        // Dormiu em casa: chega de ônibus (ela some até ele parar no ponto).
        if (this.session.arrivingByBus()) this.player.setAlpha(0);
        cam.fadeIn(600, 27, 33, 64);
        this.changingMap = false;
        if (this.session.arrivingByBus()) void this.arriveByBus();
        // O "Bzz! Chegou o Vila Hoje" só na primeira manhã (depois, ela já sabe que o jornal chega todo dia).
        if (this.session.firstNewsMorning()) this.ui.toast(uiText.news.arrived);
      });
    });

    if (import.meta.env.DEV) {
      exposeDebug(this);
      // Testes de tela (tests/e2e/fast.ts): cenas e movimentos dos personagens mais rápidos.
      const speed = (window as unknown as { __biscuitPawsSpeed?: number }).__biscuitPawsSpeed;
      if (speed) this.time.timeScale = this.tweens.timeScale = speed;
      if (isDebugOn()) {
        void import('../debugTools').then((m) => (this.debugPanel = m.attachDebugTools(this, uiRoot)));
      }
    }
    // Som: eventos -> efeitos e jingles; música e ambiente do lugar (dia/noite) a cada quadro (data/audio.json).
    this.sounds = new SoundEvents(this.session, services().audio, () => this.feetCell());
    this.session.start(this.isNew);
    // F5: o jogo salvo volta pausado (menu de pausa aberto e música parada), onde ela estiver; uma vez por carregamento.
    // Jogo novo começa direto, sem a pausa; pela Home também (ela já escolheu continuar).
    if (!reloadPauseShown && !this.isNew && !this.fromHome && pageWasReloaded()) {
      reloadPauseShown = true;
      this.time.delayedCall(0, () => this.openPause());
    }
  }

  /** Pausa: Continuar, Opções, Salvar, Voltar ao menu (salva antes). */
  private openPause(): void {
    this.ui.paused = true;
    touch.setHidden(true);
    services().audio.setPaused(true);
    // Congela tudo: a cena inteira para (gatos, clientes, animações, tweens, física e relógio); o menu é HTML e segue.
    this.scene.pause();
    openPause(document.getElementById('ui')!, {
      save: async () => {
        await saveNow(this.session, this.slot);
        return t(`slot.${this.slot}`);
      },
      restartDay: async () => {
        services().audio.fadeOutAll();
        const ok = await restartDay(this.slot);
        if (!ok) this.ui.toast(t('pause.noDayStart'), 4000);
      },
      toMenu: async () => {
        await saveNow(this.session, this.slot);
        services().audio.fadeOutAll();
        this.scene.resume(); // o fade da câmera só anda com a cena rodando
        this.cameras.main.fadeOut(400, 27, 33, 64);
        // Recarrega sem os atalhos da URL: volta à Home com tudo limpo.
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => (window.location.href = window.location.pathname));
      },
      onClose: () => {
        this.scene.resume();
        this.ui.paused = false;
        touch.setHidden(false);
        services().audio.setPaused(this.frozen);
      },
    });
  }

  /** O mundo está congelado (GameUi.pausesWorld). */
  private frozen = false;

  /** Congela ou solta tudo: física, animações, tweens, partículas (neve, chuva), relógio da cena e som. O teclado da cena segue valendo. */
  private freeze(on: boolean): void {
    if (this.frozen === on) return;
    this.frozen = on;
    this.time.paused = on;
    services().audio.setPaused(on);
    for (const o of this.children.list) if (o instanceof Phaser.GameObjects.Particles.ParticleEmitter) on ? o.pause() : o.resume();
    if (on) {
      this.physics.world.pause();
      this.tweens.pauseAll();
      this.anims.pauseAll();
      this.hint.show(null);
    } else {
      this.physics.world.resume();
      this.tweens.resumeAll();
      this.anims.resumeAll();
    }
  }

  update(): void {
    this.sounds?.update();
    // Menu de atalhos ou o que ele abre: o jogo inteiro espera (não só o relógio).
    this.freeze(this.ui.pausesWorld() && !this.changingMap && !this.miniGameOpen);
    if (this.frozen) return touch.setHidden(true);
    // Clima ou estação novos (o vento continua, mas a estação virou: as folhas trocam de cor).
    if (this.session.weather() !== this.shownWeather || this.session.state.day !== this.shownWeatherDay) this.refreshWeather();
    // Roteiro com clearStage (a inauguração): sem o "!" dos pedidos nem a chegada de gato no meio da cena.
    const clear = !!this.session.content.scripts[this.scripts.currentId() ?? '']?.clearStage;
    if (clear && !this.stageCleared) {
      this.stageCleared = true;
      this.hideStageMarks();
    } else if (this.stageCleared && !this.scripts.isRunning()) {
      this.stageCleared = false;
      this.refreshJobPoints();
    }
    if (!this.stageCleared) this.updateArrivalActors(this.game.loop.delta);
    this.syncNpcBlockers();
    const k = this.keys;
    const busy = this.ui.isBusy() || this.ridingBus || this.sceneHold || this.changingMap || this.scripts.isRunning() || this.sweeping || this.usingItem || this.player.isActing() || this.areaSelect !== null || this.seasonRevealing;
    // Momentos que esperam a vez (a Fernanda com o gato operado, a fala da obra, o Tião perguntando): um de cada vez,
    // só com a tela livre (o resumo do dia fechado, sem fala nem cena) e quando a condição de cada um vale.
    // Conversa acabou: quem falou por último não vale para a próxima (decisão 292).
    if (!this.ui.isDialogueOpen()) this.lastTalker = null;
    this.syncMoments();
    this.moments.tick(!busy);
    if (this.waitUntilAbs !== null && nowAbs(this.session.state) >= this.waitUntilAbs) this.waitUntilAbs = null;
    this.updateEatQueue();
    this.updateMealWait();
    // Onde ela está (as cenas de Natal e Ano Novo só começam com ela no salão).
    if (!this.changingMap) this.session.setPlayerCell(this.feetCell());
    // O relógio para em falas, cenas, roteiros e transições, e com o celular ou a mochila abertos (GameUi.pausesClock).
    const clockPaused = this.ui.pausesClock() || this.changingMap || this.sceneHold || this.scripts.isRunning() || this.sweeping || this.usingItem;
    if (!clockPaused) this.session.tickClock((this.game.loop.delta / 1000) * (this.waitUntilAbs !== null ? WAIT_SPEED : 1));
    this.updateDayNight();
    const input = this.autoWalk
      ? this.autoWalkInput()
      : busy || this.placing || this.movePick
      ? NO_INPUT
      : {
          // Teclado ou o direcional de toque.
          up: k.up.isDown || k.w.isDown || touch.dir.up,
          down: k.down.isDown || k.s.isDown || touch.dir.down,
          left: k.left.isDown || k.a.isDown || touch.dir.left,
          right: k.right.isDown || k.d.isDown || touch.dir.right,
        };
    this.updateTouchPlacing(busy);
    this.updateNeighborWalks();
    this.updateCrowd();
    this.updateAmbient();
    this.updateTraffic();
    this.updateCedCats();
    // Controles de toque só quando ela pode andar e agir: com qualquer coisa por cima do jogo (fala, pergunta, cena,
    // placa, janela, pausa), somem (a camada deles fica acima da interface e cobriria os botões da janela). Na seleção
    // da área da reforma (o pintor), também: o toque é para escolher os tiles, e os botões cobriam o piso.
    touch.setHidden(this.ui.isBusy() || this.areaSelect !== null);
    // Sentada no sofá: fica parada; andar levanta.
    if (this.session.resting() && (input.up || input.down || input.left || input.right)) this.session.stopRest();
    if (!this.session.resting()) {
      // Cansada (pouca energia), anda mais devagar e não corre.
      this.player.speedFactor = this.session.service.speed() * this.session.energySpeed();
      // R segurado: corre (carregando algo, um pouco menos). Guiada por roteiro, anda normal.
      // O botão Correr do celular corre um pouco mais que o direcional na borda (e que o R).
      const running = !this.autoWalk && (k.run.isDown || touch.run) && this.session.canRun();
      this.player.runFactor = runFactor(running && touch.runButton ? 'button' : running, this.session.service.carrying(), playerRun);
      this.player.move(input);
      this.player.updateDepth();
    }
    this.updateRecoverIcon();
    this.layoutClinicCats();
    for (const cat of this.cats) if (cat.visible && !this.clinicHeld.has(cat.catId)) cat.tick(this.time.now);
    // Dica "E": recalcula 10 vezes por segundo (procurar o que está perto passa pelos pedidos todos).
    if (busy || this.placing || this.movePick) this.hint.show(null);
    else if (this.time.now - this.hintCheckedAt >= 100) {
      this.hintCheckedAt = this.time.now;
      const at = this.eTarget();
      // A plaquinha não tampa a personagem: se cairia em cima dela, sobe para cima da cabeça.
      const body = { x: this.player.x, top: this.player.y - this.player.displayHeight, bottom: this.player.y, halfW: at?.kind === 'sit' ? SIT_HINT_HALF : this.player.displayWidth / 2 };
      this.hint.show(at ? { ...at, label: uiText.hints[at.kind] + (at.count ? ` ${at.count}` : '') } : null, body);
    }
    // O carrinho em cima da cabeça dela, no mercado (fora dele, o HUD lembra de pagar).
    const shopping = this.cartNow.count > 0 && (this.session.content.world.cartBalloonMaps ?? []).includes(this.map.id) && !this.changingMap;
    this.cartBalloon.show(shopping ? { x: this.player.x, y: this.player.y - this.player.displayHeight, text: `${this.cartNow.count} · ${this.cartNow.total}` } : null);
    this.hideBangsUnderHint();
    this.updateCareBubbles();
    this.fadeHudOverWorld();
    for (const w of this.waiters.filter((x) => x.until())) {
      this.waiters.splice(this.waiters.indexOf(w), 1);
      w.resolve();
    }
    if (this.placing) this.refreshGhost();
    this.updateCarried();
    this.updateService();

    // Direção em que ela está andando (uma só): as portas pedem uma direção (para cima, ou para baixo na saída do mercado).
    const moving = input.up && !input.down ? 'up' : input.down && !input.up ? 'down' : input.left && !input.right ? 'left' : input.right && !input.left ? 'right' : null;
    if (!moving && !this.changingMap) this.doorLocked = false;
    const door = doorAt(this.map, this.feetCell(), moving);
    if (door && !this.placing && !this.doorLocked && !this.scripts.isRunning()) {
      // Festa no café: a porta da rua pergunta antes (a cena da porta, se houver, fica para a próxima vez).
      if (this.session.festivePartyOn() && this.session.content.world.goHomeDoors.includes(door.id)) this.askEndParty();
      else if (this.session.doorIntercept(door)) this.doorLocked = true; // a porta mostrou uma cena
      else if (this.session.canUseDoor(door) && this.session.content.world.goHomeDoors.includes(door.id) && this.session.canGoHome()) this.askGoHome(door);
      else if (this.session.canUseDoor(door) && this.session.content.world.goHomeDoors.includes(door.id) && this.session.goHomeProblem() === 'customers_inside') {
        // Já é hora, mas ainda tem cliente: ela pode sair para a rua, só não encerra o dia.
        this.ui.problem('customers_inside');
        this.useDoor(door);
      }
      else if (this.session.canUseDoor(door)) this.useDoor(door);
      else {
        this.doorLocked = true; // avisa uma vez por aperto
        this.session.doorLocked(door);
      }
    }
  }

  // ---------- Mapas e portas ----------

  /** Mostra um mapa e põe a personagem em `spawn` (ou no ponto de partida do mapa). */
  private loadMap(mapId: string, spawn?: Cell, facing: Facing = 'down'): void {
    this.cancelPlacing();
    this.fireworksFx?.stop();
    this.ui.closeCatalog();
    this.catColliders.forEach((c) => c.destroy());
    this.catColliders = [];
    this.cats.forEach((c) => c.destroy());
    this.cats = [];
    this.catPlaces.taken.clear();
    this.careBubbles?.clear();
    this.careCheckedAt = -Infinity;
    this.npcs.forEach((n) => n.destroy());
    this.npcs.clear();
    this.neighborWalks.forEach((f) => f.destroy());
    this.neighborWalks.clear();
    this.crowd.clear();
    this.crowdGroups = [];
    this.player.setAlpha(1); // voltando do ônibus (ela sumiu dentro dele)
    this.trafficImages.forEach((img) => img.destroy());
    this.trafficImages = [];
    this.trafficQueue = [];
    this.trafficMinute = null;
    this.ambient.clear();
    this.passers.clear();
    this.passesStarted.clear();
    this.ambientGroups = [];
    this.ambientBlock = null;
    this.ambientFresh = true;
    // A virada da estação: a primeira vez na rua na estação nova, ela aparece como na anterior e muda na frente dela.
    const prevSeason = this.seasonRevealing ? null : this.session.seasonRevealPending(mapId);
    if (prevSeason) this.session.previewSeason(prevSeason);
    this.buildMap(mapId);
    const ts = this.map.tileSize;
    const width = this.map.cols * ts;
    const height = this.map.rows * ts;
    this.physics.world.setBounds(0, 0, width, height);

    const cam = this.cameras.main;
    cam.setBackgroundColor(this.map.background ?? '#2b1d1a');
    const [col, row] = this.session.openSpot(mapId, spawn ?? this.map.spawn);
    this.placePlayer(col, row);
    this.player.face(facing);
    this.applyCamera();
    if (prevSeason) {
      this.session.previewSeason(null);
      void this.seasonReveal(mapId);
    }

    // Gatos que moram neste mapa.
    // Os do playground começam no quintal, perto de um módulo (session.playgroundCats).
    const playground = new Map(mapId === this.session.content.map.id ? this.session.playgroundCats().map((p) => [p.catId, p.near] as const) : []);
    for (const catId of this.session.shelteredCats()) {
      if (this.session.state.cats[catId]!.map === mapId) this.spawnCat(catId, playground.get(catId));
    }
    // NPCs que ficam no mapa (a Fernanda no balcão da clínica).
    this.roamers.clear();
    this.talkers.clear();
    for (const n of this.session.mapData(mapId).npcs ?? []) {
      this.spawnNpc(n.npc, n.at, n.facing);
      // Parado no lugar e com conversa (npcs.json: talks): a Camila na praça.
      if (this.session.content.npcTalks.some((t) => t.npc === n.npc)) this.talkers.add(n.npc);
      if (n.roam) {
        const sprite = this.npcs.get(n.npc)!;
        this.roamers.set(n.npc, { sprite, roam: n.roam, home: { at: n.at, facing: n.facing ?? 'down' }, summoned: false });
        void this.roamLoop(n.npc, sprite);
      }
      if (n.anim) this.npcs.get(n.npc)?.loopAt(n.anim, n.at, this.map.tileSize); // o Tião martelando na obra
      // A atendente do mercado: mexe à toa com pausas e, com ela no caixa, passa as compras.
      if (n.idle || n.busy) this.npcs.get(n.npc)?.attend(n.idle, n.busy, () => this.session.interactionAt(this.playerCells())?.id === n.busy?.interaction);
    }
    this.refreshJobPoints();
    this.stopVan();
    this.refreshParcels();
    this.clearCustomers();
    this.refreshSurfaces();
  }

  /** No ponto de ônibus: para onde ir (casa, por enquanto) ou ficar. */
  private askBus(): void {
    if (this.ridingBus) return;
    const t = uiText.bus;
    const dests = this.session.busDestinations();
    // Ela mora no café (já dormiu na cama de lá): o ônibus não leva mais para casa.
    if (dests.length === 0) return this.ui.toast(t.liveHere);
    void this.ui.choose(t.question, [...dests.map((d) => d.label), t.stay]).then((i) => {
      const dest = dests[i];
      if (!dest) return;
      const problem = this.session.busProblem(dest.id);
      if (problem) return this.ui.problem(problem);
      if (this.ridingBus) return;
      void this.rideBus().then(() => this.session.takeBus(dest.id));
    });
  }

  /**
   * O ônibus chega pela rua e para na frente dela (ela fica atrás dele, na calçada), ela some, e ele vai embora pela
   * outra ponta. Arte: data/world.json bus.vehicle (sem ela, o furgão do correio faz o papel).
   */
  private async rideBus(): Promise<void> {
    this.ridingBus = true;
    this.player.stop?.();
    const ts = this.map.tileSize;
    // Pela mesma faixa dos carros, no asfalto (seguir os pés dela punha o ônibus em cima da calçada).
    const curbY = this.roadY();
    const art = this.textures.exists('bus_left') ? 'bus_left' : 'van_left';
    const scale = art === 'bus_left' ? (this.session.content.world.bus?.vehicle?.scale ?? 0.5) : (this.session.content.delivery.van.scale ?? 1);
    const bus = this.add.image(this.map.cols * ts + 160, curbY, art).setOrigin(0.5, 1).setScale(scale).setDepth(Math.max(ySortDepth(curbY), this.player.depth + 1));
    this.vanObjects.push(bus);
    await this.tweenTo(bus, this.player.x, 2200);
    await this.wait(500);
    // Embarca por trás dele: desce até o ônibus enquanto some (da calçada larga, sumir parada ficava à vista).
    this.tweens.add({ targets: this.player, y: Math.max(this.player.y, curbY - 40), duration: 400 });
    this.tweens.add({ targets: this.player, alpha: 0, delay: 200, duration: 250 });
    await this.wait(700);
    await this.tweenTo(bus, -160, 2200);
    bus.destroy();
    this.ridingBus = false;
  }

  /**
   * De manhã, depois de dormir em casa: o ônibus chega pela rua, para no ponto, ela aparece na calçada e ele vai
   * embora (o contrário da ida, rideBus).
   */
  private async arriveByBus(): Promise<void> {
    this.ridingBus = true;
    this.player.setAlpha(0);
    const ts = this.map.tileSize;
    const curbY = this.roadY();
    const art = this.textures.exists('bus_left') ? 'bus_left' : 'van_left';
    const scale = art === 'bus_left' ? (this.session.content.world.bus?.vehicle?.scale ?? 0.5) : (this.session.content.delivery.van.scale ?? 1);
    const bus = this.add.image(this.map.cols * ts + 160, curbY, art).setOrigin(0.5, 1).setScale(scale).setDepth(Math.max(ySortDepth(curbY), this.player.depth + 1));
    this.vanObjects.push(bus);
    await this.tweenTo(bus, this.player.x, 2200);
    await this.wait(400);
    this.tweens.add({ targets: this.player, alpha: 1, duration: 300 });
    await this.wait(600);
    await this.tweenTo(bus, -160, 2200);
    bus.destroy();
    this.player.setAlpha(1);
    this.ridingBus = false;
    this.session.busArrived();
  }

  /** Na cama do quartinho: dormir no café (depois do horário de ir para casa). */
  private askSleep(): void {
    const problem = this.session.goHomeProblem();
    if (problem) return this.ui.problem(problem);
    const r = uiText.rooms;
    void this.ui.confirm(r.sleepQuestion, r.sleepYes, r.sleepNo).then((yes) => {
      if (yes) this.session.sleepInCafe();
    });
  }

  /** Na porta do café, à tarde: encerrar o dia ou só sair para a rua. Com o quartinho, ela dorme no café. */
  private askGoHome(door: MapDoor): void {
    this.doorLocked = true;
    if (this.session.sleepRoom()) {
      this.ui.toast(uiText.rooms.goHomeSleep.replace('{time}', this.session.content.dayNight.goHomeFrom));
      return this.useDoor(door);
    }
    const t = uiText.goHome;
    void this.ui.confirm(t.question, t.yes, t.no).then((yes) => {
      if (yes) this.session.goHome();
      else this.useDoor(door);
    });
  }

  /** Festa no café e ela na porta da rua: sair encerra a festa (os convidados vão embora); senão, fica. */
  private askEndParty(): void {
    this.doorLocked = true;
    const t = uiText.party;
    void this.ui.confirm(this.session.partyGiftPending() ? t.questionNoGift : t.question, t.yes, t.no).then((yes) => {
      if (yes) this.session.endFestiveParty();
    });
  }

  private useDoor(door: MapDoor): void {
    this.changingMap = true;
    this.doorLocked = true;
    const cam = this.cameras.main;
    cam.fadeOut(FADE_MS, 43, 29, 26);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.session.enter(door.to);
      this.loadMap(door.to, door.spawn, door.facing);
      cam.fadeIn(FADE_MS, 43, 29, 26);
      this.changingMap = false;
    });
  }

  /** (Re)desenha o mapa e a colisão. Sem `mapId`, redesenha o mapa atual (ex.: um móvel mudou). */
  /** A virada da estação na rua acontecendo (ela fica parada olhando). */
  private seasonRevealing = false;

  /**
   * A rua desenhada como na estação anterior (loadMap) vira a de agora: espera a tela do dia e a câmera clarearem,
   * guarda a imagem da tela, redesenha o mapa na estação nova e a imagem antiga some devagar por cima.
   */
  private async seasonReveal(mapId: string): Promise<void> {
    this.seasonRevealing = true;
    await this.wait(900);
    while (this.changingMap || this.ui.isBusy()) await this.wait(200);
    // Saiu do mapa antes (não marca: na próxima vez na rua, de novo).
    if (this.session.location() !== mapId || this.map.id !== mapId) {
      this.seasonRevealing = false;
      return;
    }
    this.session.seasonRevealed();
    await this.wait(700);
    const shot = await new Promise<HTMLImageElement>((resolve) => this.game.renderer.snapshot((img) => resolve(img as HTMLImageElement)));
    const key = 'season_reveal_shot';
    if (this.textures.exists(key)) this.textures.remove(key);
    this.textures.addImage(key, shot);
    this.buildMap(mapId);
    this.applyCamera();
    const v = fixedScreenRect(this);
    const old = this.add.image(v.x, v.y, key).setOrigin(0).setDisplaySize(v.w, v.h).setScrollFactor(0).setDepth(200_000);
    this.tweens.add({
      targets: old,
      alpha: 0,
      duration: 2400,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        old.destroy();
        if (this.textures.exists(key)) this.textures.remove(key);
        this.seasonRevealing = false;
      },
    });
  }

  /** Um móvel foi posto onde o Tião trabalha: ele vai para o lugar livre ao lado. */
  private settleBuilder(): void {
    const npc = this.npcs.get(this.session.content.construction.npc);
    const spot = npc?.active && !this.moments.has('builder') && !this.scripts.isRunning() ? this.session.builderAt(this.map.id) : null;
    if (!npc || !spot || npc.heading) return;
    npc.loopAt('martelando', spot.at, this.map.tileSize);
  }

  private buildMap(mapId = this.session.location()): void {
    this.endMovePick(); // os desenhos dos móveis vão ser refeitos (o pisca sairia do lugar)
    this.map =resolveMap(this.session.mapData(mapId), this.session.content.catalog);
    this.shownVariantNight = this.session.variantNight();
    // As luzes: as do mapa e uma em cada lâmpada (posicionou ou mudou um abajur: a luz vai junto).
    this.dayNight.setLights(this.session.mapLights(mapId), this.map.tileSize);
    const ts = this.map.tileSize;

    this.mapImages?.destroy(true);
    this.mapImages = this.add.group();
    this.objectImages.clear();
    // Ao ar livre com acabamento (data/scenery.json), o piso é uma imagem só, já pintada.
    const painted = this.scenery.setMap(this.map, this.session.mapData(mapId), this.session.season(), (room) => this.session.roomState(room) === 'restored');
    for (const s of this.map.sprites) {
      if (painted?.(s)) continue;
      const img = addMapSprite(this, s, ts);
      // Sujeira com cor chapada (a teia clara na pedra do porão).
      if (s.fill) img.setTintFill(Phaser.Display.Color.HexStringToColor(s.fill).color);
      // Móvel com outra cor (o mesmo desenho, ex.: os automáticos): giro de cor do item.
      if (s.obj?.startsWith(PLACED_PREFIX)) {
        const placed = this.session.state.placed.find((p) => PLACED_PREFIX + p.uid === s.obj);
        applyHue(img, placed ? this.session.content.items[placed.item]?.hue : undefined);
      }
      this.mapImages.add(img);
      if (s.obj) this.objectImages.set(s.obj, [...(this.objectImages.get(s.obj) ?? []), img]);
    }
    this.drawSnowCaps(ts);
    this.buildPenFronts();
    // Luz e sombra de ambiente: refeitas junto com o mapa (inclui os móveis colocados).
    const { content } = this.session;
    // O céu das janelas abertas (as que jogam luz) segue a hora de fora: à noite, o vidro escurece.
    const indoorMap = content.maps[this.map.id]?.lighting === 'indoor';
    const glass = indoorMap ? this.map.sprites.filter((s) => s.obj && content.dayNight.ambience.windowTiles.includes(s.tile)) : [];
    this.dayNight.setWindowGlass(glass.map((s) => ({ x: s.col * ts, y: s.row * ts - (s.dy ?? 0), sheet: s.sheet, frame: s.frame })));
    this.ambience?.setAmbience(ambienceOf(this.session.mapData(mapId), content.catalog, content.dayNight.ambience, indoorMap));
    this.ambience?.setWallShadows(indoorMap ? wallShadowsOf(this.map, this.session.mapData(mapId), content.catalog, content.dayNight.ambience.wallShadow) : null);

    this.solidCollider?.destroy();
    this.solids?.destroy(true);
    this.solids = this.physics.add.staticGroup();
    // Paredes inteiras; a base dos móveis só na parte de baixo da célula (world.objectBaseDepth): ela passa por trás.
    for (const b of solidBoxes(this.session.mapData(mapId), this.session.content.catalog, this.session.content.world.objectBaseDepth, this.session.content.world.deepBaseTiles)) {
      this.solids.add(this.add.zone(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h));
    }
    this.solidCollider = this.physics.add.collider(this.player, this.solids);
    // Potes e caminhas: só ela não atravessa (os gatos comem em volta e deitam na caminha).
    this.playerSolidCollider?.destroy();
    this.playerSolids?.destroy(true);
    this.playerSolids = this.physics.add.staticGroup();
    const { world } = this.session.content;
    for (const b of playerBlockBoxes(this.session.mapData(mapId), this.session.content.catalog, world.playerBlockTiles ?? [], world.objectBaseDepth)) {
      this.playerSolids.add(this.add.zone(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h));
    }
    // As moitas do acabamento (data/scenery.json): ela passa por trás, não por dentro.
    const scenery = content.scenery.maps[mapId];
    if (scenery && (!scenery.room || this.session.roomState(scenery.room) === 'restored')) {
      for (const b of plantBoxes(this.session.mapData(mapId), content.catalog, scenery, this.session.season())) {
        this.playerSolids.add(this.add.zone(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h));
      }
    }
    this.playerSolidCollider = this.physics.add.collider(this.player, this.playerSolids);
    this.settleBuilder();
    this.catSolids?.destroy(true);
    this.catSolids = this.physics.add.staticGroup();
    for (const b of playerBlockBoxes(this.session.mapData(mapId), this.session.content.catalog, world.catBlockTiles ?? [], world.objectBaseDepth)) {
      this.catSolids.add(this.add.zone(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h));
    }
    this.catColliders.forEach((c) => c.destroy());
    this.catColliders = this.cats.flatMap((cat) => this.catCollidersOf(cat));
    this.roomView ??= new RoomView(this, this.session, ts);
    this.roomView.refresh(mapId === this.session.content.map.id);
    this.robotView ??= new RobotVacuumView(this, this.session);
    this.robotView.refresh(mapId, ts, () => this.map.solid);
    this.waiterView ??= new WaiterRobotView(this, this.session, (what) => {
      // Na bandeja, o mesmo ícone do balcão (a louça suja ou o pedido pronto), no tamanho de lá.
      const item = ('recipe' in what ? { kind: 'drink', recipe: what.recipe, vessel: 'cup' } : { kind: 'dirty', vessel: what.vessel }) as HandItem;
      const img = this.handItemImage(item);
      return img?.setScale((img.getData('iconScale') as number | undefined) ?? 1);
    });
    this.waiterView.refresh(mapId, ts, () => this.map.solid);
  }

  /** Cômodos mudaram: mapa, escuro, câmera e luz de fora. */
  private refreshRooms(): void {
    this.buildMap();
    this.applyCamera();
  }

  /** Clima do dia nas áreas ao ar livre: o mapa inteiro nos mapas da estação (a rua); no café, as áreas abertas (o quintal). */
  private refreshWeather(): void {
    const ts = this.map.tileSize;
    const seasons = this.session.content.seasons;
    const home = this.map.id === this.session.content.map.id;
    const areas = seasons.maps[this.map.id] ? [{ x: 0, y: 0, w: this.map.cols * ts, h: this.map.rows * ts }] : home ? (this.roomView?.outdoorAreas() ?? []) : [];
    this.shownWeather = this.session.weather();
    this.shownWeatherDay = this.session.state.day;
    // As cores podem mudar com a estação (as folhas do vento: rosas e verdes na primavera, verdes no verão, laranjas no outono).
    const fx = seasons.weatherFx?.[this.shownWeather];
    const colors = fx?.seasonColors?.[seasonOf(seasons, this.session.state.day)];
    this.weatherFx.set(fx && colors ? { ...fx, colors } : fx, areas, ts);
  }

  /**
   * Câmera: em mapa maior que a tela, segue a personagem. No café, só até onde ela conhece (os cômodos
   * descobertos); andar entre cômodos é contínuo (sem fade: o fade fica só na porta da fachada).
   */
  private applyCamera(): void {
    const ts = this.map.tileSize;
    const home = this.map.id === this.session.content.map.id;
    // Lugar à parte (o quintal): o que está em volta dele no mapa fica escuro (a sobra da tela não mostra o vizinho).
    this.roomView?.isolate(home ? this.roomView.separateArea(this.feetCell()) : null, Phaser.Display.Color.HexStringToColor(this.map.background ?? '#2b1d1a').color);
    // Os acabamentos fora da grade (a moldura da clínica e do mercado) entram na vista.
    const { left = 0, bottom = 0 } = this.session.mapData(this.map.id).margin ?? {};
    const area = (home && this.roomView?.cameraArea(this.feetCell())) || { x: -left, y: 0, w: this.map.cols * ts + left, h: this.map.rows * ts + bottom };
    const cam = this.cameras.main;
    this.dayNight.setOutdoorAreas(home ? (this.roomView?.outdoorAreas() ?? []) : []);
    this.refreshWeather();
    // Na vista geral da obra (seleção de área), a câmera fica parada mostrando o café inteiro.
    if (this.overview) return;
    if (area.w <= VIEW_WIDTH && area.h <= VIEW_HEIGHT) {
      cam.stopFollow();
      cam.removeBounds();
      cam.centerOn(area.x + area.w / 2, area.y + area.h / 2);
      return;
    }
    // Se sobrar largura, centraliza; se sobrar altura, a sobra fica em cima (céu), nunca embaixo do chão.
    const bx = area.w < VIEW_WIDTH ? area.x + (area.w - VIEW_WIDTH) / 2 : area.x;
    const by = area.h < VIEW_HEIGHT ? area.y + area.h - VIEW_HEIGHT : area.y;
    cam.setBounds(bx, by, Math.max(area.w, VIEW_WIDTH), Math.max(area.h, VIEW_HEIGHT));
    // Segue com um leve atraso (câmera suave, guia de estilo, seção 7); ao chegar no mapa ou cômodo, já começa no
    // lugar dela (sem deslizar desde o mapa anterior).
    cam.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    cam.centerOn(this.player.x, this.player.y);
  }

  /** Momento da descoberta: a câmera vai até a porta, ela pulsa; o gato leva até lá (cat_leads). */
  private async discoveryMoment(doorId: string, trigger: string): Promise<void> {
    const door = this.session.content.rooms.doors.find((d) => d.id === doorId);
    if (!door) return;
    const ts = this.map.tileSize;
    const [c, r] = door.at;
    if (trigger === 'cat_leads') {
      // O gato do café aparece sentado na frente da porta e mia para ela.
      const cat = this.cats.find((x) => x.visible);
      if (cat) {
        cat.setPosition((c - 1) * ts + ts / 2, (r + 1) * ts - 6);
        (cat.body as Phaser.Physics.Arcade.Body).reset(cat.x, cat.y);
        cat.stay(4000, this.time.now);
        void this.emote(cat.catId, 'exclamation', 1400);
      }
    }
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan(c * ts + ts / 2, r * ts + ts / 2, 600, 'Sine.easeInOut');
    this.roomView?.highlight(door.at);
    await this.wait(2200);
    cam.pan(this.player.x, this.player.y - ts, 500, 'Sine.easeInOut');
    await this.wait(520);
    this.applyCamera();
  }

  // ---------- Clínica no café: cercadinho e caixinha ----------

  /** Os cercadinhos posicionados neste mapa. */
  private placedPens(): PlacedItem[] {
    if (!this.session.atHome()) return [];
    const item = this.session.content.clinic.pen.item;
    return this.session.state.placed.filter((p) => p.item === item);
  }

  /** A cerca da frente de cada cercadinho, de novo por cima dos gatos lá dentro (a fileira de baixo, da cerca para baixo). */
  private buildPenFronts(): void {
    for (const p of this.placedPens()) {
      const imgs = this.objectImages.get(PLACED_PREFIX + p.uid) ?? [];
      const bottom = Math.max(...imgs.map((i) => i.y));
      for (const img of imgs.filter((i) => i.y === bottom)) {
        const fw = img.frame.width;
        const cut = Math.round(fw * PEN_FENCE_FROM);
        const front = this.add.image(img.x, img.y, img.texture.key, img.frame.name).setOrigin(0).setScale(img.scaleX).setCrop(0, cut, fw, img.frame.height - cut).setDepth(img.depth + 2);
        this.mapImages?.add(front);
      }
    }
  }

  /**
   * A cada quadro: internado some; isolado (esperando a consulta ou se recuperando) fica numa vaga do cercadinho
   * (sentado ou dormindo) ou, sem vaga, na caixinha num canto; quem volta para a turma é solto na frente do cercadinho.
   */
  private layoutClinicCats(): void {
    if (!this.session.atHome()) {
      // Fora do café, as caixinhas do canto do salão não existem: sem isto, a imagem ficava no mesmo lugar no mercado.
      for (const img of this.isoBoxes.values()) img.destroy();
      this.isoBoxes.clear();
      return;
    }
    const ts = this.map.tileSize;
    const carried = this.session.service.carriedCat();
    const a = this.session.penAssignments();
    const slots = new Map<string, { x: number; y: number; depth: number }>();
    for (const p of this.placedPens()) {
      const depth = Math.max(...(this.objectImages.get(PLACED_PREFIX + p.uid) ?? []).map((i) => i.depth)) + 1;
      (a.pen[p.uid] ?? []).forEach((id, i) => slots.set(id, { x: p.at[0] * ts + PEN_SLOTS_X[i % PEN_SLOTS_X.length]!, y: p.at[1] * ts + PEN_FEET_Y, depth }));
    }
    const inBox = new Set(a.box);
    for (const cat of this.cats) {
      const id = cat.catId;
      if (id === carried) continue;
      const place = this.session.catPlace(id);
      const body = cat.body as Phaser.Physics.Arcade.Body;
      if (place === 'with_others') {
        if (this.clinicHeld.delete(id)) {
          // Saiu do cercadinho (ou voltou da clínica): solto num lugar livre perto de onde estava.
          const [c, r] = this.freeCellNear(cat.cell(), createRng(cellHash(id.length, ts)));
          body.enable = true;
          cat.setPosition(c * ts + ts / 2, (r + 1) * ts - 6).setVisible(true);
          body.reset(cat.x, cat.y);
        }
        continue;
      }
      this.clinicHeld.add(id);
      body.enable = false;
      cat.setVelocity(0, 0);
      const slot = slots.get(id);
      if (place === 'ward' || !slot) cat.setVisible(false);
      else {
        cat.setVisible(true).setPosition(slot.x, slot.y).setDepth(slot.depth);
        // Esperando a consulta: sentado; voltou da cirurgia: dormindo.
        const anim = `${catTexture(this.session.catLook(id) ?? '')}-${this.session.state.cats[id]?.clinic?.stage === 'isolation' ? 'sleep' : 'sit'}`;
        if (cat.anims.currentAnim?.key !== anim) cat.play(anim, true);
      }
      if (place === 'isolated' && inBox.has(id) && !this.isoBoxes.has(id)) this.isoBoxes.set(id, this.boxImage(id));
    }
    for (const [id, img] of this.isoBoxes) {
      if (inBox.has(id) && id !== carried) continue;
      img.destroy();
      this.isoBoxes.delete(id);
      // Saiu da caixinha (foi para o cercadinho ou para a turma): o lugar fica livre para outra.
      if (!inBox.has(id)) this.boxSpots.delete(id);
    }
  }

  /** A caixinha de um gato que espera sem cercadinho, num canto livre do salão. */
  private boxImage(catId: string): Phaser.GameObjects.Image {
    const ts = this.map.tileSize;
    const box = clinicBoxTile()!;
    const [c, r] = this.boxSpots.get(catId) ?? this.freeBoxCell();
    this.boxSpots.set(catId, [c, r]);
    const bottom = (r + 1) * ts;
    return this.add.image((c + 0.5) * ts, bottom, box.sheet, box.frame).setOrigin(0.5, 1).setScale(tileScale(box.sheet)).setDepth(ySortDepth(bottom));
  }

  /**
   * Um lugar para mais uma caixinha: a célula livre mais perto da entrada que nenhuma outra caixinha usa (antes era
   * sorteado e, numa ninhada, duas caíam no mesmo lugar: parecia faltar gato).
   */
  private freeBoxCell(): Cell {
    const taken = new Set([...this.boxSpots.values()].map(([c, r]) => `${c},${r}`));
    const [c0, r0] = this.map.spawn;
    for (let d = 0; d <= 6; d++) {
      for (let dr = -d; dr <= d; dr++) {
        for (let dc = -d; dc <= d; dc++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== d) continue;
          const c = c0 + dc, r = r0 + dr;
          if (this.map.solid[r]?.[c] === false && !taken.has(`${c},${r}`)) return [c, r];
        }
      }
    }
    return [c0, r0];
  }

  /** O cercadinho ao alcance dela (ou o da célula clicada). */
  private penNear(target?: Cell): string | null {
    const feet = this.playerCells();
    const near = (cells: Cell[]) => cells.some((c) => (!target || (c[0] === target[0] && c[1] === target[1])) && feet.some((f) => Math.max(Math.abs(f[0] - c[0]), Math.abs(f[1] - c[1])) <= 1));
    for (const p of this.placedPens()) {
      const cells: Cell[] = [];
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) cells.push([p.at[0] + dx, p.at[1] + dy]);
      if (near(cells)) return p.uid;
    }
    return null;
  }

  /**
   * A caixinha de transporte no colo (castrado sem vaga): perto do cercadinho, o gato sai dela e vai para lá; longe,
   * ela põe a caixinha no chão, na frente dela (ele continua dentro).
   */
  private putDownBoxedCat(catId: string, target?: Cell): boolean {
    const pen = this.penNear(target);
    if (pen) {
      const r = this.session.releaseIntoPen(pen);
      if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
      return true;
    }
    const ahead = target ?? this.facingCell();
    const free = this.map.solid[ahead[1]]?.[ahead[0]] === false && !this.session.placedAt(ahead);
    const r = this.session.service.putDownCat();
    if (!r.ok) {
      this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
      return true;
    }
    this.boxSpots.set(catId, free ? ahead : this.feetCell());
    return true;
  }

  /**
   * Gato com doença que passa (a Fungadinha) no colo: perto do cercadinho com vaga, vai para lá (isolado); longe, o
   * aviso com a escolha: colocar no cercadinho (se algum tem vaga) ou deixar na caixinha (isolado, na frente dela), ou
   * soltar com a turma (pode passar a doença).
   */
  private putDownSickCat(catId: string, target?: Cell): boolean {
    const pen = this.penNear(target);
    if (pen && (this.session.penAssignments().pen[pen]?.length ?? 0) < this.session.content.clinic.pen.slots) {
      const r = this.session.putDownSick(true);
      if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
      return true;
    }
    const t = uiText.health;
    const name = this.session.catName(catId);
    const disease = this.session.content.health.diseases.find((d) => d.id === this.session.state.cats[catId]?.sickness?.disease)?.name ?? '';
    const ahead = target ?? this.facingCell();
    const free = this.map.solid[ahead[1]]?.[ahead[0]] === false && !this.session.placedAt(ahead);
    const at = free ? ahead : this.feetCell();
    // Só ele no café: não há de quem isolar, vai para o chão sem pergunta.
    if (!this.session.hasOtherCats(catId)) {
      const r = this.session.putDownSick(false);
      if (r.ok) this.dropCat(catId, at);
      else this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
      return true;
    }
    // Algum cercadinho com vaga: a opção é ele (o isolado vai sozinho para a vaga); sem vaga, a caixinha.
    const slots = this.session.content.clinic.pen.slots;
    const penRoom = Object.values(this.session.penAssignments().pen).some((cats) => cats.length < slots);
    void this.ui.choose(catSexText(this.session, t.sickDrop, catId).replace('{cat}', name).replace('{disease}', disease), [penRoom ? t.sickDropPen : t.sickDropBox, t.sickDropFree]).then((i) => {
      if (i !== 0 && i !== 1) return;
      const r = this.session.putDownSick(i === 0);
      if (!r.ok) return this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
      // Isolado: no cercadinho com vaga (a arrumação da clínica põe ele lá) ou na caixinha, na frente dela.
      if (i === 0) {
        if (!penRoom) this.boxSpots.set(catId, at);
      } else {
        this.dropCat(catId, at);
        this.ui.toast(catSexText(this.session, t.sickFreed, catId).replace('{cat}', name).replace('{disease}', disease), 4000);
      }
    });
    return true;
  }

  /** E no cercadinho (ou na caixinha do canto): com a latinha, alimenta quem está lá; de mãos livres, pega um gato. */
  private penInteract(target?: Cell): boolean {
    const choice = this.penChoice(target);
    return choice ? this.penDo(choice) : false;
  }

  /**
   * O que o E faz no cercadinho (ou na caixinha) ao alcance: alimentar (alguém com fome e a latinha na mochila), avisar
   * que ninguém precisa (com a latinha ativa) ou pegar um gato (mãos livres: quem precisa ir à clínica primeiro). null:
   * nada (longe, ou com algo na mão: o E segue para o gato, o remédio escondido do pós-cirurgia).
   */
  private penChoice(target?: Cell): { where: string; boxCat?: string; act: 'feed' | 'nobody' | 'pick' | 'medicine'; pick?: string; hint: EPlan['hint'] } | null {
    if (!this.session.atHome()) return null;
    const feet = this.playerCells();
    const ts = this.map.tileSize;
    const near = (cells: Cell[]) => cells.some((c) => (!target || (c[0] === target[0] && c[1] === target[1])) && feet.some((f) => Math.max(Math.abs(f[0] - c[0]), Math.abs(f[1] - c[1])) <= 1));
    const a = this.session.penAssignments();
    let where: string | null = this.penNear(target);
    // A caixinha ao alcance: pega aquela (com várias no chão, a que está perto dela).
    let boxCat: string | undefined;
    if (!where) for (const [id, img] of this.isoBoxes) if (!boxCat && near([[Math.floor(img.x / ts), Math.floor((img.y - 1) / ts)]])) (where = 'box'), (boxCat = id);
    if (!where) return null;
    const st = this.session.state;
    // A dica: em cima da caixinha, do gato ou do cercadinho.
    const boxTop = (id: string) => {
      const img = this.isoBoxes.get(id);
      return img ? { x: img.x, y: img.y - img.displayHeight - 4 } : null;
    };
    const penTop = () => {
      const p = this.placedPens().find((x) => x.uid === where);
      return p ? { x: (p.at[0] + 1.5) * ts, y: p.at[1] * ts } : null;
    };
    const spot = (kind: HintKind, catId?: string) => {
      const sprite = catId ? this.cats.find((c) => c.catId === catId && c.visible) : undefined;
      if (sprite) return this.hintCat(sprite, kind);
      const at = (catId ? boxTop(catId) : null) ?? (boxCat ? boxTop(boxCat) : null) ?? penTop();
      return at ? { ...at, kind } : null;
    };
    // Remédio ativo: o remédio escondido, num gato daqui (o que ainda pode tomar a dose de hoje primeiro). Sem nenhum
    // que possa tomar agora, sem dica: o E só explica (já tomou hoje, sem receita).
    if (this.session.holdingMedicine()) {
      const here = boxCat ? [boxCat] : where === 'box' ? a.box : (a.pen[where] ?? []);
      const pick = here.find((id) => !this.session.medicineProblem(id)) ?? here[0];
      if (!pick) return null;
      return { where, boxCat, act: 'medicine', pick, hint: this.session.medicineProblem(pick) ? null : spot('cat_medicine', pick) };
    }
    // A latinha vem da mochila: com alguém com fome lá, o E alimenta; senão (todos comeram), pega o gato.
    if (this.session.canFeedIsolated(where)) return { where, boxCat, act: 'feed', hint: spot('pen_feed') };
    if (this.session.activeItem() === this.session.content.clinic.pen.food) return { where, boxCat, act: 'nobody', hint: null };
    // Outra ferramenta ativa: o E segue para o gato.
    if (st.hands.length > 0 || st.tray || this.session.careGameInHand()) return null;
    // De mãos livres: pega quem precisa ir à clínica primeiro (consulta ou pontinho), senão o primeiro.
    const cats = where === 'box' ? a.box : (a.pen[where] ?? []);
    const urgent = cats.find((id) => { const c = st.cats[id]?.clinic; return c?.stage === 'intake' || (c?.stage === 'isolation' && c.complication); });
    const pick = boxCat ?? urgent ?? cats[0];
    if (!pick) return null;
    return { where, boxCat, act: 'pick', pick, hint: spot('cat_pickup', pick) };
  }

  private penDo(choice: { where: string; boxCat?: string; act: 'feed' | 'nobody' | 'pick' | 'medicine'; pick?: string }): boolean {
    if (choice.act === 'feed') {
      // Um por vez: o da caixinha que ela escolheu, ou o próximo com fome do cercadinho.
      const r = this.session.feedIsolated(choice.where, choice.boxCat);
      if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
      else {
        const t = uiText.problems;
        const left = this.session.hungryIsolated(choice.where).length;
        const name = this.session.catName(r.fed[0]!);
        const food = this.session.content.items[r.item]?.name ?? '';
        this.ui.toast((left > 0 ? t.recoveryMore : t.recoveryFed).replace('{cat}', name).replace('{food}', food).replace('{n}', String(left)), 3000);
      }
      return true;
    }
    if (choice.act === 'nobody') {
      this.ui.problem('nobody_here');
      return true;
    }
    if (choice.act === 'medicine' && choice.pick) {
      const problem = this.session.medicineProblem(choice.pick);
      if (problem) this.ui.problem(problem);
      else void this.openMiniGame('pill', { difficulty: this.session.careDifficulty(choice.pick), catId: choice.pick });
      return true;
    }
    const r = this.session.service.pickUpCat(choice.pick!);
    if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
    return true;
  }

  /** Põe um gato no mapa atual, perto de `near` (ou num lugar livre qualquer). */
  private spawnCat(catId: string, near?: Cell): void {
    const state = this.session.state.cats[catId];
    const def = this.session.catDef(catId);
    if (!state || !def || state.map !== this.map.id) return;
    const rng = createRng(cellHash(catId.length, this.cats.length + 1) ^ 0x9e37);
    const [c, r] = this.freeCellNear(near ?? this.map.spawn, rng);
    const ts = this.map.tileSize;
    const cat = new CatSprite(this, catId, this.session.catLook(catId)!, c * ts + ts / 2, (r + 1) * ts - 6, rng, ts, () => this.catWalkGrid(), this.catPlaces);
    this.cats.push(cat);
    this.catColliders.push(...this.catCollidersOf(cat));
  }

  /** Onde o gato passeia à toa: o chão livre, sem os potes (ele só vai até o pote para comer). */
  private catWalkGrid(): boolean[][] {
    const tiles = this.session.content.world.catBlockTiles ?? [];
    const grid = this.map.solid.map((row) => [...row]);
    for (const o of this.session.mapData(this.map.id).objects) if (tiles.includes(o.tile) && grid[o.at[1]]) grid[o.at[1]]![o.at[0]] = true;
    return grid;
  }

  /** Paredes e móveis; os potes, menos quando ele vai comer (a cabeça vai até o pote); e ela. */
  private catCollidersOf(cat: CatSprite): Phaser.Physics.Arcade.Collider[] {
    return [this.physics.add.collider(cat, this.solids!), this.physics.add.collider(cat, this.catSolids!, undefined, () => !cat.eating(this.time.now)), this.playerCatCollider(cat)];
  }

  /** Ela não atravessa o gato (nem ele a ela): fora do colo (escondido) e de roteiros. */
  private playerCatCollider(cat: CatSprite): Phaser.Physics.Arcade.Collider {
    return this.physics.add.collider(this.player, cat, undefined, () => cat.visible && !this.scripts.isRunning());
  }

  /** Os objetos dos gatos neste mapa (caminha, arranhador, árvore...) e os lugares ocupados (um gato por lugar). */
  private readonly catPlaces: CatPlaces = {
    spots: () => catSpots(this.session.mapData(this.map.id).objects, this.session.content.catalog.tiles, catObjectUses, this.map.solid, this.map.tileSize),
    taken: new Set<string>(),
  };

  private freeCellNear([c0, r0]: Cell, rng: { int(min: number, max: number): number }): Cell {
    for (let i = 0; i < 30; i++) {
      const c = c0 + rng.int(-2, 2);
      const r = r0 + rng.int(0, 2);
      if (this.map.solid[r]?.[c] === false) return [c, r];
    }
    return [c0, r0];
  }

  private placePlayer(col: number, row: number): void {
    const ts = this.map.tileSize;
    (this.player.body as Phaser.Physics.Arcade.Body).reset(col * ts + ts / 2, (row + 1) * ts - 8);
    this.player.updateDepth();
  }

  private feetCell(): Cell {
    const ts = this.map.tileSize;
    return [Math.floor(this.player.x / ts), Math.floor((this.player.y - 1) / ts)];
  }

  // ---------- Posicionar móveis (só dentro do café) ----------

  private startPlacing(itemId: string): void {
    this.cancelPlacing();
    // Sem balcão livre: não entra no modo de posicionar (todo clique daria erro); fica na mochila.
    const missing = this.session.missingHost(itemId);
    if (missing) return this.ui.problem(missing);
    const { catalog, items } = this.session.content;
    const def = catalog.tiles[items[itemId]!.tile ?? '']!;
    const ghosts: Phaser.GameObjects.Image[] = [];
    for (let dy = 0; dy < def.h; dy++) {
      for (let dx = 0; dx < def.w; dx++) {
        ghosts.push(
          addTileImage(this, 0, 0, def.sheet, frameOf(catalog, def, dx, dy)).setAlpha(0.8).setDepth(GHOST_DEPTH),
        );
      }
    }
    // Começa na frente dela (dá para levar com as setas); mexendo o mouse, o fantasma vai para o cursor.
    const [fc, fr] = this.feetCell();
    this.placing = { itemId, ghosts, at: [fc, Math.max(0, fr + 1 - (def.h - 1))] };
    this.placingSince = performance.now();
    this.ui.setHint('placing');
    this.refreshGhost();
    this.refreshDrinkButton();
  }

  /**
   * As teclas destas ações (data/controls.json), cada uma uma vez: Enter de confirmar e de soltar é um ouvinte só. O
   * F do soltar fica com o Mover (que solta com o móvel na mão).
   */
  private onAction(actions: string | string[], fn: () => void): void {
    const own = new Set(controls.actions.moveFurniture?.keys ?? []);
    const list = Array.isArray(actions) ? actions : [actions];
    const keys = new Set(list.flatMap((a) => controls.actions[a]?.keys ?? []));
    for (const key of keys) if (list.includes('moveFurniture') || !own.has(key)) this.onKey(key, fn);
  }

  /**
   * Tecla de ação, uma vez por toque. O Phaser às vezes entrega o mesmo keydown de novo ao soltar a tecla
   * (apertar e soltar no mesmo quadro): sem isto, um toque rápido no C abria e fechava o Market.
   */
  private onKey(key: string, fn: () => void): void {
    // O botão de toque da mesma tecla faz o mesmo (só com o mundo ativo: num mini game, os botões são do jogo).
    touch.on(key as TouchAction, () => this.scene.isActive() && !this.miniGameOpen && fn());
    let last: KeyboardEvent | null = null;
    this.input.keyboard!.on(`keydown-${key}`, (e: KeyboardEvent) => {
      if (e === last) return;
      last = e;
      fn();
    });
  }

  /**
   * No toque, o botão do T: com um móvel que gira na mão, Girar; senão, Tomar (bebida) ou Comer (prato), só com algo
   * pronto na mão.
   */
  private refreshDrinkButton(): void {
    if (this.placing && nextRotation(this.session.content.variants, this.placing.as ?? this.placing.itemId)) return touch.showDrink(uiText.touch.turn);
    const snack = this.session.snackInHands();
    touch.showDrink(snack ? (snack.food ? uiText.touch.eat : uiText.touch.drink) : this.session.edibleActive() ? uiText.touch.eat : null);
  }

  /** Gira o móvel na mão: a próxima peça da família (o fantasma troca e o lugar é conferido de novo). */
  private rotatePlacing(): void {
    if (!this.placing) return;
    const next = nextRotation(this.session.content.variants, this.placing.as ?? this.placing.itemId);
    if (!next) return;
    const { catalog, items } = this.session.content;
    const def = catalog.tiles[items[next]!.tile ?? '']!;
    this.placing.ghosts.forEach((g) => g.destroy());
    const ghosts: Phaser.GameObjects.Image[] = [];
    for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) ghosts.push(addTileImage(this, 0, 0, def.sheet, frameOf(catalog, def, dx, dy)).setAlpha(0.8).setDepth(GHOST_DEPTH));
    this.placing.ghosts = ghosts;
    this.placing.as = next === this.placing.itemId ? undefined : next;
    this.refreshGhost();
  }

  /** Botão direito (ou F) num móvel do café: muda de lugar sem passar pela mochila; o que está em cima vai junto. */
  private startMoving(uid: string, fromKeys = false): void {
    this.endMovePick();
    this.cancelPlacing();
    const group = this.session.movingGroup(uid);
    const host = group[0];
    if (!host) return;
    const { catalog, items } = this.session.content;
    const ghostsOf = (itemId: string) => {
      const def = catalog.tiles[items[itemId]!.tile ?? '']!;
      const out: Phaser.GameObjects.Image[] = [];
      for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) out.push(addTileImage(this, 0, 0, def.sheet, frameOf(catalog, def, dx, dy)).setAlpha(0.8).setDepth(GHOST_DEPTH));
      return { ghosts: out, w: def.w };
    };
    const lift = this.session.content.world.counterLift ?? 0;
    const riders = group.slice(1).map((p) => ({ ...ghostsOf(p.item), lift }));
    riders.forEach((r) => r.ghosts.forEach((g) => g.setDepth(GHOST_DEPTH + 1)));
    this.placing = { itemId: host.item, ghosts: ghostsOf(host.item).ghosts, at: [host.at[0], host.at[1]], moveUid: uid, riders };
    this.placingSince = performance.now();
    // O original fica no lugar, esmaecido, até soltar (cancelar não muda nada).
    for (const p of group) this.objectImages.get(PLACED_PREFIX + p.uid)?.forEach((img) => img.setAlpha(0.35));
    this.ui.setHint(this.isTree(uid) ? 'movingTree' : 'moving');
    this.refreshDrinkButton();
    // Pelo teclado, o fantasma começa no lugar do móvel; pelo mouse, no cursor.
    if (fromKeys) this.refreshGhost();
    else this.moveGhost(this.input.activePointer);
  }

  // ---------- Assistência técnica: escolher o móvel para trocar ----------

  /** Escolhendo o móvel da assistência (os que têm troca brilham). */
  private pickingUpgrade = false;

  startUpgradePick(): void {
    if (!this.session.atHome()) return this.ui.toastText('notHome');
    this.cancelPlacing();
    this.pickingUpgrade = true;
    this.ui.setHint('upgradePick');
    this.tintUpgradable(true);
  }

  /** Termina a escolha: com um móvel, abre o Market nas trocas dele. */
  private finishUpgradePick(uid: string | null): void {
    this.pickingUpgrade = false;
    this.tintUpgradable(false);
    this.ui.setHint('walk');
    if (uid) this.ui.openUpgrade(uid);
  }

  /** Os móveis com troca brilham enquanto ela escolhe. */
  private tintUpgradable(on: boolean): void {
    for (const p of this.session.state.placed) {
      if (this.session.upgradeOptions(p.uid).length === 0) continue;
      this.objectImages.get(PLACED_PREFIX + p.uid)?.forEach((img) => {
        this.tweens.killTweensOf(img);
        img.setAlpha(1);
        if (on) this.tweens.add({ targets: img, alpha: 0.45, duration: UPGRADE_BLINK_MS, yoyo: true, repeat: -1 });
      });
    }
  }

  /** O móvel com troca nesta célula (num balcão com cafeteira, o balcão). */
  private upgradableAt(cell: Cell): string | null {
    const placed = this.session.placedAt(cell);
    if (!placed) return null;
    const { items } = this.session.content;
    const host = this.session.hostUnder(placed);
    const uid = (host ?? placed).uid;
    return this.session.upgradeOptions(uid).length > 0 ? uid : null;
  }

  /** E, F ou Enter escolhendo: o móvel com troca da frente dela (ou encostado). */
  private pickUpgradeNear(): void {
    const uid = this.furnitureNearPlayer((id) => this.session.upgradeOptions(id).length > 0);
    if (uid) this.finishUpgradePick(uid);
    else this.ui.problem('no_upgradable_near');
  }

  /** Solta o fantasma onde ele está: posiciona o item novo ou muda o móvel de lugar. */
  private dropPlacing(): void {
    if (!this.placing) return;
    const { itemId, at, moveUid } = this.placing;
    const def = this.ghostDef();
    const turned = this.placing.as;
    const result = moveUid ? this.session.move(moveUid, at, this.playerCells(), turned) : this.session.place(itemId, at, this.playerCells(), turned);
    if (!result.ok) return this.ui.problem(result.reason);
    // Gato à toa em cima de onde o móvel foi parar (ex.: o cercadinho): sai para o lado, não fica "dentro" dele.
    this.shooCatsFrom(at, def.w, def.h);
    // Da caixa de Natal: posicionou, sai o próximo enfeite (até a caixa esvaziar).
    const chain = !moveUid ? this.placingFromBox : null;
    this.cancelPlacing();
    if (chain && this.session.xmasBoxCount(chain) > 0) this.session.openXmasBox(chain);
    // Caixa do correio com vários móveis: posicionou um, sai o próximo (Esc para; o resto fica na mochila).
    else if (!moveUid && this.parcelQueue.length > 0) {
      const next = this.parcelQueue.shift()!;
      if ((this.session.state.inventory[next] ?? 0) > 0) this.startPlacing(next);
    }
  }

  /** Tira os gatos soltos (não os do cercadinho/caixinha) de cima de um móvel recém-posicionado: a célula livre mais perto. */
  private shooCatsFrom([c0, r0]: Cell, w: number, h: number): void {
    const inside = ([c, r]: Cell) => c >= c0 && c < c0 + w && r >= r0 && r < r0 + h;
    const ts = this.map.tileSize;
    for (const cat of this.cats) {
      if (!cat.visible || this.clinicHeld.has(cat.catId) || !inside(cat.cell())) continue;
      let to: Cell | null = null;
      for (let d = 1; d <= 6 && !to; d++) {
        for (let r = r0 - d; r < r0 + h + d && !to; r++) {
          for (let c = c0 - d; c < c0 + w + d && !to; c++) {
            if (inside([c, r]) || this.map.solid[r]?.[c] !== false || this.session.placedAt([c, r])) continue;
            to = [c, r];
          }
        }
      }
      if (!to) continue;
      cat.setPosition(to[0] * ts + ts / 2, (to[1] + 1) * ts - 6);
      (cat.body as Phaser.Physics.Arcade.Body).reset(cat.x, cat.y);
      cat.stay(800, this.time.now);
    }
  }

  /** Setas com o fantasma na mão: uma célula por toque, sem sair do mapa. */
  private nudgeGhost([dc, dr]: Cell): void {
    if (!this.placing) return;
    const def = this.ghostDef();
    const [c, r] = this.placing.at;
    this.placing.at = [Phaser.Math.Clamp(c + dc, 0, this.map.cols - def.w), Phaser.Math.Clamp(r + dr, 0, this.map.rows - def.h)];
    this.refreshGhost();
  }

  /**
   * O móvel da jogadora que a assistência pega: o da frente dela, senão um encostado nela. Balcão com cafeteira: pega
   * o balcão (ela vai junto).
   */
  private furnitureNearPlayer(accept: (uid: string) => boolean = () => true): string | null {
    for (const cell of this.cellsNearPlayer()) {
      const placed = this.session.placedAt(cell);
      if (!placed) continue;
      const host = this.session.hostUnder(placed);
      const uid = (host ?? placed).uid;
      if (accept(uid)) return uid;
    }
    return null;
  }

  /** As células perto dela, a da frente primeiro. Olhando para cima, também as da parede (quadros, relógio). */
  private cellsNearPlayer(): Cell[] {
    const [c, r] = this.feetCell();
    const dir = this.player.facingDirection();
    const ahead: Cell[] =
      dir === 'up' ? [[c, r - 1], [c, r - 2], [c, r - 3]] : dir === 'down' ? [[c, r + 1]] : dir === 'left' ? [[c - 1, r]] : [[c + 1, r]];
    const around = ([[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([dc, dr]): Cell => [c + dc, r + dr]);
    return [...ahead, ...around];
  }

  /**
   * Os móveis que o F pode mudar de lugar, o da frente primeiro. Numa célula, cada peça conta: o globo em cima do
   * balcão, o balcão (com o globo) e o tapete embaixo.
   */
  private furnitureCandidates(cells: readonly Cell[] = this.cellsNearPlayer()): string[] {
    const out: string[] = [];
    for (const cell of cells) for (const p of this.session.placedAllAt(cell)) if (!out.includes(p.uid)) out.push(p.uid);
    return out;
  }

  // ---------- Celular: botões e direcional enquanto posiciona ou escolhe ----------

  /** O que os botões de toque mostram agora (só mexe no DOM quando muda). */
  private touchLabels = "";
  /** Quando o direcional andou com o fantasma pela última vez (uma célula por passo, sem disparar). */
  private touchNudgeAt = 0;

  /**
   * No celular não há setas: o direcional leva o fantasma uma célula por passo. E os botões mudam de nome:
   * escolhendo o móvel, Mover vira "Próximo" e E vira "OK"; com o móvel na mão, Mover vira "Soltar".
   */
  private updateTouchPlacing(busy: boolean): void {
    const labels = this.movePick ? "pick" : this.placing ? "place" : "";
    if (labels !== this.touchLabels) {
      this.touchLabels = labels;
      const t = uiText.touch;
      touch.setLabel(touchKey('moveFurniture'), labels === "pick" ? t.next : labels === "place" ? t.drop : undefined);
      touch.setLabel(touchKey('interact'), labels === "pick" ? t.ok : undefined);
    }
    const d = touch.dir;
    const step: Cell | null = d.left ? [-1, 0] : d.right ? [1, 0] : d.up ? [0, -1] : d.down ? [0, 1] : null;
    if (!step) return void (this.touchNudgeAt = 0);
    if (busy || this.time.now - this.touchNudgeAt < TOUCH_NUDGE_MS) return;
    this.touchNudgeAt = this.time.now;
    if (this.placing) this.nudgeGhost(step);
    else if (this.movePick) this.cycleMovePick(step[0] < 0 || step[1] < 0 ? -1 : 1);
  }

  // ---------- Mudar de lugar: escolher o móvel (quando há mais de um perto) ----------

  /** Escolhendo qual móvel mudar de lugar: o destacado pisca; F passa para o próximo, E ou Enter escolhe. */
  private movePick: { uids: string[]; i: number } | null = null;
  /** A seta em cima do móvel escolhido. */
  private pickArrow: Phaser.GameObjects.Graphics | null = null;

  /** Um móvel só: muda de lugar direto. Mais de um: destaca o primeiro para ela escolher. */
  private chooseToMove(uids: string[]): void {
    if (uids.length === 1) return this.startMoving(uids[0]!, true);
    this.cancelPlacing();
    this.movePick = { uids, i: 0 };
    this.player.setVelocity(0, 0);
    this.ui.setHint('movePick');
    this.highlightMovePick();
  }

  private cycleMovePick(by = 1): void {
    if (!this.movePick) return;
    const n = this.movePick.uids.length;
    this.movePick.i = (this.movePick.i + by + n) % n;
    this.highlightMovePick();
  }

  private confirmMovePick(): void {
    const uid = this.movePick?.uids[this.movePick.i];
    this.endMovePick();
    if (uid) this.startMoving(uid, true);
  }

  private endMovePick(): void {
    if (!this.movePick) return;
    this.movePick = null;
    this.highlightMovePick();
    this.ui.setHint('walk');
  }

  /** O escolhido (e o que vai junto com ele) pisca; o resto fica normal. */
  private highlightMovePick(): void {
    const uid = this.movePick?.uids[this.movePick.i];
    const group = uid ? this.session.movingGroup(uid) : [];
    const ids = new Set(group.map((p) => p.uid));
    for (const p of this.session.state.placed) {
      this.objectImages.get(PLACED_PREFIX + p.uid)?.forEach((img) => {
        this.tweens.killTweensOf(img);
        img.setAlpha(1).clearTint();
        if (!ids.has(p.uid)) return;
        img.setTint(PICK_TINT);
        this.tweens.add({ targets: img, alpha: 0.55, duration: UPGRADE_BLINK_MS, yoyo: true, repeat: -1 });
      });
    }
    // A seta: em cima do topo do grupo (o que vai em cima, subido até o tampo), por cima da personagem.
    if (this.pickArrow) this.tweens.killTweensOf(this.pickArrow);
    this.pickArrow?.destroy();
    this.pickArrow = null;
    if (group.length === 0) return;
    const ts = this.map.tileSize;
    const { catalog, items, world } = this.session.content;
    const lift = world.counterLift ?? 0;
    let top = Infinity;
    let cx = 0;
    for (const [i, p] of group.entries()) {
      const def = catalog.tiles[items[p.item]?.tile ?? ""];
      const y = p.at[1] * ts - (i > 0 ? lift : 0);
      if (i === 0) cx = (p.at[0] + (def?.w ?? 1) / 2) * ts;
      top = Math.min(top, y);
    }
    const g = this.add.graphics().setDepth(GHOST_DEPTH + 2);
    g.fillStyle(0x3b2a20, 1).fillTriangle(-9, -14, 9, -14, 0, 0);
    g.fillStyle(PICK_TINT, 1).fillTriangle(-6, -12, 6, -12, 0, -3);
    g.setPosition(cx, top - 2);
    this.tweens.add({ targets: g, y: top - 8, duration: UPGRADE_BLINK_MS, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.pickArrow = g;
  }

  /** Q enquanto muda de lugar: guarda o móvel (e o que está em cima) na mochila; árvore do quintal: remove (pergunta). */
  private storeMoving(): void {
    const uid = this.placing?.moveUid;
    if (!uid) return;
    if (this.isTree(uid)) {
      const t = uiText.trees;
      void this.ui.confirm(t.removeAsk, t.yes, t.no).then((yes) => {
        if (!yes) return;
        const r = this.session.removeTree(uid);
        if (!r.ok) return this.ui.problem(r.reason);
        this.cancelPlacing();
        this.ui.toast(t.removed);
      });
      return;
    }
    const r = this.session.storePlaced(uid);
    if (!r.ok) return this.ui.problem(r.reason);
    this.cancelPlacing();
  }

  /** Uma árvore do quintal (tag tree): Q remove em vez de guardar. */
  private isTree(uid: string): boolean {
    const p = this.session.state.placed.find((x) => x.uid === uid);
    return !!p && !!this.session.content.items[p.item]?.tags.includes('tree');
  }

  private cancelPlacing(): void {
    this.endMovePick();
    this.placing?.ghosts.forEach((g) => g.destroy());
    this.placing?.riders?.forEach((r) => r.ghosts.forEach((g) => g.destroy()));
    if (this.placing?.moveUid) for (const imgs of this.objectImages.values()) imgs.forEach((img) => img.setAlpha(1));
    this.placing = null;
    this.placingFromBox = null;
    this.ui?.setHint('walk');
    if (this.session) this.refreshDrinkButton();
  }

  /** O cursor aponta para a célula da base (canto inferior esquerdo) da peça. */
  private moveGhost(pointer: Phaser.Input.Pointer): void {
    if (this.debugPanel) this.debugPanel.setCell(...this.cellAt(pointer));
    if (!this.placing) return;
    const [col, row] = this.cellAt(pointer);
    const def = this.ghostDef();
    this.placing.at = [col, row - (def.h - 1)];
    this.refreshGhost();
  }

  private refreshGhost(): void {
    if (!this.placing) return;
    const ts = this.map.tileSize;
    const def = this.ghostDef();
    const [c0, r0] = this.placing.at;
    const { moveUid } = this.placing;
    const { as } = this.placing;
    const ok = (moveUid ? this.session.moveProblem(moveUid, this.placing.at, this.playerCells(), as) : this.session.checkPlacement(as ?? this.placing.itemId, this.placing.at, this.playerCells())) === null;
    // Em cima de um apoio (vaso na mesa), sobe até o tampo, como fica depois de posto.
    const lift = this.session.placeLift(as ?? this.placing.itemId, this.placing.at, moveUid);
    // Lugar bom: as cores do próprio móvel (um tom por cima mudava a cor dele: o vaso rosa parecia verde); ruim: vermelho.
    const tint = (g: Phaser.GameObjects.Image) => (ok ? g.clearTint() : g.setTint(GHOST_BAD));
    this.placing.ghosts.forEach((g, i) => {
      tint(g.setPosition((c0 + (i % def.w)) * ts, (r0 + Math.floor(i / def.w)) * ts - lift).setDepth(GHOST_DEPTH));
    });
    // O que vai em cima: na célula de origem do apoio, subido até o tampo.
    for (const r of this.placing.riders ?? []) r.ghosts.forEach((g, i) => tint(g.setPosition((c0 + (i % r.w)) * ts, (r0 + Math.floor(i / r.w)) * ts - r.lift)));
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.ui.isBusy() || this.areaSelect) return;
    if (this.pickingUpgrade) {
      // Assistência: o clique escolhe o móvel (botão direito cancela).
      if (pointer.rightButtonDown()) return this.finishUpgradePick(null);
      const uid = this.upgradableAt(this.cellAt(pointer));
      if (uid) this.finishUpgradePick(uid);
      else this.ui.problem('no_upgrade');
      return;
    }
    if (this.movePick) {
      // Escolhendo: clicar numa peça da lista escolhe ela; fora (ou botão direito), cancela.
      const uid = this.furnitureCandidates([this.cellAt(pointer)]).find((u) => this.movePick!.uids.includes(u));
      this.endMovePick();
      if (uid && !pointer.rightButtonDown()) this.startMoving(uid);
      return;
    }
    // Toque ou clique em cima de uma sujeira que a vassoura limpa: ela vem primeiro (a teia em cima do armário não abre
    // a despensa).
    const tapped = !pointer.rightButtonDown() && !this.placing && this.session.atHome() ? this.session.dirtAt(this.cellAt(pointer)) : undefined;
    if (tapped && !tapped.clearedBy && !tapped.heavy) {
      if (this.sweeping) return;
      const problem = this.session.cleanProblem(tapped.id, this.playerCells());
      if (problem) return this.ui.problem(problem);
      void this.sweep(tapped.id, pointer.worldX, pointer.worldY);
      return;
    }
    if (!pointer.rightButtonDown() && !this.placing && this.interact(this.cellAt(pointer))) return;
    if (!this.session.atHome()) return;
    if (this.placing) {
      if (pointer.rightButtonDown()) return this.cancelPlacing();
      this.moveGhost(pointer);
      this.dropPlacing();
      return;
    }
    if (!pointer.rightButtonDown()) {
      // Clique: limpar a sujeira (de perto).
      const dirt = this.session.dirtAt(this.cellAt(pointer));
      if (!dirt || this.sweeping) return;
      const problem = this.session.cleanProblem(dirt.id, this.playerCells());
      if (problem) return this.ui.problem(problem);
      void this.sweep(dirt.id, pointer.worldX, pointer.worldY);
      return;
    }
    {
      // Botão direito: mudar o móvel de lugar (o que está em cima vai junto; Q guarda na mochila). Com mais de uma peça
      // na célula (o globo em cima do balcão), destaca para ela escolher (F passa, E ou clique escolhe).
      const uids = this.furnitureCandidates([this.cellAt(pointer)]);
      if (uids.length === 1) this.startMoving(uids[0]!);
      else if (uids.length > 1) this.chooseToMove(uids);
    }
  }

  /**
   * O "!" (ponto de trabalho, equipamento quebrado) some enquanto a dica do E está em cima dele (os dois juntos ficavam
   * embaralhados); quando ela se afasta e a dica sai, ele volta.
   */
  private hideBangsUnderHint(): void {
    const hint = this.hint.bounds();
    // (A seta dos pontos com marcador, como o monte de neve, é um desenho, sem quadro: fica de fora.)
    const bangs = [...this.jobIcons.filter((i) => i.frame?.name === 'exclamation'), ...this.brokenIcons.values()];
    for (const icon of bangs) {
      if (!icon.active) continue;
      icon.setAlpha(hint && Phaser.Geom.Intersects.RectangleToRectangle(hint, icon.getBounds()) ? 0 : 1);
    }
  }

  /** Sujeira perto dela (pontos do mundo), recalculada de tempos em tempos para o HUD não cobrir. */
  private dirtNear: { x: number; y: number }[] = [];
  private dirtFadeAt = -Infinity;

  /** Pontos do mundo que não podem ficar escondidos pelo HUD: o mouse e a personagem (cabeça e pés). */
  private fadeHudOverWorld(): void {
    const rect = this.game.canvas.getBoundingClientRect();
    const view = this.cameras.main.worldView;
    // Pela vista de agora (na vista geral da obra, a câmera mostra mais que VIEW_WIDTH).
    const zoom = rect.width / view.width;
    const toClient = (x: number, y: number) => ({ x: rect.left + (x - view.x) * zoom, y: rect.top + (y - view.y) * zoom });
    const p = this.input.activePointer;
    const feet = toClient(this.player.x, this.player.y);
    const points = [toClient(this.player.x, this.player.y - 56), feet];
    if (p.event) points.push(toClient(p.worldX, p.worldY));
    // A sujeira perto dela não fica escondida: o HUD e o balão ficam transparentes em cima dela.
    if (this.time.now - this.dirtFadeAt >= DIRT_FADE_EVERY_MS) {
      this.dirtFadeAt = this.time.now;
      const ts = this.map.tileSize;
      const [fc, fr] = this.feetCell();
      const { catalog } = this.session.content;
      this.dirtNear = this.session.atHome()
        ? this.session.visibleDirt().filter((d) => catalog.tiles[d.tile]).flatMap((d) => cellsOf(d.at, catalog.tiles[d.tile]!)).filter(([c, r]) => Math.max(Math.abs(c - fc), Math.abs(r - fr)) <= DIRT_FADE_CELLS).map(([c, r]) => ({ x: (c + 0.5) * ts, y: (r + 0.5) * ts }))
        : [];
    }
    this.ui.updateHudFade(points, feet, this.dirtNear.map((d) => toClient(d.x, d.y)));
  }

  /** Cor do momento sobre o mundo e relógio no HUD. */
  /** Sombras de quem anda e a luz das janelas pela hora (de dia forte, à noite some). */
  private updateAmbience(): void {
    const { content } = this.session;
    const player = personShadow(this.player);
    // Sentada no sofá: sem sombra no chão (os pés estão escondidos).
    const actors = [{ ...player, visible: player.visible && !this.session.resting() }];
    // Gatos do café e os da rua (colônia, os que esperam ou guiam e os do passeio); em cima de um móvel, sem sombra no chão.
    for (const c of [...this.cats, ...this.cedCats.values()]) if (!c.onTop()) actors.push(catShadow(c));
    for (const a of this.arrivalActors) if (a instanceof Phaser.GameObjects.Sprite && a.texture.key.startsWith('cat.') && !a.getData('lifted')) actors.push(catShadow(a));
    for (const w of this.neighborWalks.values()) for (const s of w.actors()) actors.push(s.texture.key.startsWith('cat.') ? catShadow(s) : personShadow(s));
    for (const n of this.npcs.values()) actors.push(personShadow(n));
    for (const v of this.customerViews.values()) actors.push(personShadow(v.sprite));
    const daylight = 1 - darkness(tintAt(this.session.state.time, content.dayNight, this.session.season(), false));
    this.ambience.update(actors, daylight);
    this.scenery.update(actors, daylight, this.session.weather());
  }

  private updateDayNight(): void {
    const { content } = this.session;
    const indoor = content.maps[this.map.id]?.lighting === 'indoor';
    const t = this.session.state.time;
    const season = this.session.season();
    // Noite de Natal: o café com as luzes acesas (a cor de dentro de uma hora clara); a rua segue a noite.
    const lit = indoor && this.map.id === content.map.id ? this.session.cafeLightsAs() : null;
    const color = tintAt(lit ?? t, content.dayNight, season, indoor);
    // Dia de evento montado no quintal: a noite lá fora mais clara (as luzes da festa).
    const out = indoor ? tintAt(t, content.dayNight, season, false) : undefined;
    const lift = this.session.outdoorNightLift();
    const outdoor = out && lift > 0 ? (out.map((v) => Math.round(v + (255 - v) * lift)) as typeof out) : out;
    this.dayNight.update(color, outdoor, lightsFloor(content.dayNight.lightsOn, t));
    this.ui.setClock(formatClock(t));
    // Anoiteceu (ou amanheceu): as peças com arte de noite (o céu do quintal) trocam.
    if (this.session.atHome() && !this.changingMap && this.session.variantNight() !== this.shownVariantNight) this.buildMap();
  }

  /**
   * Abre um mini game (pedido da vila, história ou atalho de debug): pausa o mundo, joga e, na volta, paga as
   * moedas e conta o ponto do pedido pela sessão. Devolve o resultado para quem chamou.
   */
  async openMiniGame(gameId: string, params: MiniGameParams): Promise<MiniGameResult | null> {
    if (this.miniGameOpen) return null;
    this.miniGameOpen = true;
    this.cancelPlacing();
    this.ui.closeCatalog();
    this.ui.closeShop();
    this.player.setVelocity(0, 0);
    touch.setHidden(false);
    try {
      const result = await MiniGameRegistry.open(this, gameId, params, {
        season: this.session.season(),
        catVariant: miniGameCatVariant(this, params.catId),
        ...(params.catId ? { pillWindow: this.session.pillWindow(params.catId) } : {}),
        // Semente: dia e hora do jogo (repetível no mesmo save, diferente a cada partida do dia).
        seed: this.session.state.day * 100_003 + Math.floor(this.session.state.time),
      });
      this.session.finishMiniGame(result, params);
      return result;
    } finally {
      this.miniGameOpen = false;
    }
  }

  /**
   * Interage com o que estiver ao alcance (E: o plano do planE, o mesmo da dica) ou só com a célula clicada. Devolve
   * se fez algo.
   */
  private interact(target?: Cell): boolean {
    if (!target) return this.planE()?.run() ?? false;
    if (this.sceneHold) return true; // uma cena está começando
    // Clique ou toque: vale o que foi clicado.
    if (this.talkToBuilder(target)) return true;
    if (this.trySantaGive(target)) return true;
    if (this.tryHalloweenGive(target)) return true;
    if (this.tryPartyChat(target)) return true;
    if (this.tryNeighborChat(target)) return true;
    if (this.parcelInteract(target)) return true;
    if (this.penInteract(target)) return true;
    if (this.session.atHome() && this.serviceInteract(target)) return true;
    const point = this.session.jobPointNear(this.playerCells(), target);
    if (point) return this.useJobPoint(point);
    // Clique num ponto de pedido de longe: avisa em vez de não fazer nada.
    if (this.session.jobPointAt(target)) {
      this.ui.problem('too_far');
      return true;
    }
    const it = this.session.interactionAt(this.playerCells(), target);
    if (it) return this.useInteraction(it);
    const { bowl, box } = this.stationForHand(this.playerCells(), target);
    if (bowl || box) return this.useBowlOrBox(bowl, box);
    return this.trySettleCat(target) || this.tryCareGame(target) || this.tryTreatCat(target) || this.tryPickUpCat(target) || this.tryRest(target);
  }

  /**
   * O que o E faz agora, na ordem de prioridade. A dica mostra o `hint` deste plano e o E roda o `run`: uma decisão
   * só, então os dois nunca discordam. Coisa nova no E entra aqui (e em interact, para o clique). null: nada por perto.
   */
  private planE(): EPlan | null {
    const s = this.session;
    const ts = this.map.tileSize;
    const feet = this.playerCells();
    const plan = (hint: EPlan['hint'], run: () => boolean): EPlan => ({ hint, run });
    // Antes de tudo, só o que é o momento de um evento ou o que está nas mãos: a troca de presentes da ceia (ou do
    // Halloween) com o convidado do lado, e soltar as caixas da entrega que ela carrega.
    const guest = this.santaGuestNear();
    if (guest && (s.santaGivingNow() || s.halloweenGivingNow())) {
      const [npc, sprite] = guest;
      const santa = s.santaGivingNow();
      const drawn = (santa ? s.santaRecord() : s.halloweenRecord())?.drawn;
      return plan(this.hintNpc(sprite, npc === drawn ? 'santa_give' : 'party_chat'), () => (santa ? this.trySantaGive() : this.tryHalloweenGive()));
    }
    if (s.atHome() && s.boxesAt('carried') > 0) return plan(this.hintAbovePlayer('parcel_drop'), () => this.parcelInteract());
    // Gente perto (o Tião na obra, convidados da festa, amigos passeando) entra na mesma regra de tudo: quem está na
    // frente dela vence (antes, o Tião do lado tomava o E da despensa bem na frente).
    const people: ECandidate<EPlan>[] = [];
    if (s.builderNear(feet)) {
      const at = s.builderAt(s.location())!.at;
      const tiao = s.content.construction.npc;
      // Com um presente à mão (e ainda sem o desta semana): dar ou só conversar.
      const talk = s.giftProblem(tiao) === null
        ? plan({ x: (at[0] + 0.5) * ts, y: (at[1] - 1.6) * ts, kind: 'friend_gift' }, () => this.tryFriendGift(tiao, () => this.talkToBuilder()))
        : plan({ x: (at[0] + 0.5) * ts, y: (at[1] - 1.6) * ts, kind: 'builder' }, () => this.talkToBuilder());
      people.push({ cells: [at], tier: E_TIER.interaction, value: talk });
    }
    if (guest) {
      const [npc, sprite] = guest;
      const cell: Cell = [Math.floor(sprite.x / ts), Math.floor(sprite.y / ts)];
      const chat = s.festivePartyOn() && s.partyHasChat(npc);
      const walking = (this.neighborWalks.has(npc) || this.roamers.has(npc) || this.talkers.has(npc)) && s.neighborHasChat(npc);
      // Amigo, com um presente à mão (e ainda sem o desta semana): dar ou só conversar.
      const talk = s.giftProblem(npc) === null
        ? plan(this.hintNpc(sprite, 'friend_gift'), () => this.tryFriendGift(npc, () => (chat ? this.tryPartyChat() : walking ? this.tryNeighborChat() : false), sprite))
        : chat ? plan(this.hintNpc(sprite, 'party_chat'), () => this.tryPartyChat())
        : walking ? plan(this.hintNpc(sprite, 'party_chat'), () => this.tryNeighborChat())
        : null;
      if (talk) people.push({ cells: [cell], tier: E_TIER.interaction, value: talk });
    }
    // As caixas da entrega na porta do café (na rua).
    if (s.parcelsNear(feet) === 'door') {
      const door = s.deliveryDoor();
      people.push({ cells: [door], tier: E_TIER.parcels, value: plan(this.hintCell(door, 'parcels_door'), () => this.parcelInteract()) });
    }
    // O resto (sujeira, equipamento, gato, pote, janela, ponto de pedido...): uma regra só, em src/core/eTarget.ts. O que
    // está bem na frente dela vence; no empate, o que combina com a ferramenta na mão; depois o tipo; depois o mais perto.
    return pickETarget([...people, ...this.eCandidates()], feet, this.feetCell(), this.player.facingDirection());
  }

  /**
   * Tudo o que o E poderia fazer agora ao alcance dela, com as células de cada coisa e o tipo (E_TIER). Coisa nova no
   * E entra aqui (e em interact, para o clique).
   */
  private eCandidates(): ECandidate<EPlan>[] {
    const s = this.session;
    const feet = this.playerCells();
    const out: ECandidate<EPlan>[] = [];
    const add = (cells: readonly Cell[], tier: number, hint: EPlan['hint'], run: () => boolean, extra: { tool?: boolean; sticky?: boolean; weak?: boolean } = {}) => {
      out.push({ cells, tier, ...extra, value: { hint, run } });
    };
    // As caixas da entrega no chão do café: abrir ou carregar.
    if (s.parcelsNear(feet) === 'inside') {
      const box = s.floorBoxNear(feet)!;
      add([box.at], E_TIER.parcels, this.hintCell(box.at, 'parcels_inside'), () => this.parcelInteract());
    }
    // O atendimento do café (cliente, pia, lava-louças, despensa, caixa pet, equipamentos, vitrine, balcão).
    if (s.atHome()) out.push(...this.serviceCandidates());
    // Com a ração ou a areia na mão e o pote pronto, o pote é o óbvio: os gatos em volta dele não tomam o E.
    const handReady = this.handStationReady();
    // Os gatos do café ao lado dela (fora do cercadinho): o que está chegando (confiança) antes dos outros.
    if (s.atHome() && !handReady) {
      const near = (at: Cell) => feet.some((f) => Math.max(Math.abs(f[0] - at[0]), Math.abs(f[1] - at[1])) <= 1);
      for (const cat of this.cats) {
        if (!cat.visible || this.clinicHeld.has(cat.catId) || !near(cat.cell())) continue;
        const kind = this.catHint(cat);
        if (kind) add([cat.cell()], s.catSettling(cat.catId) ? E_TIER.catSettling : E_TIER.cat, this.hintCat(cat, kind), () => this.catAct(cat));
      }
    }
    // O cercadinho (ou a caixinha): a latinha (ferramenta na mão), ou pegar o gato.
    const pen = this.penChoice();
    if (pen) add(this.penCells(pen), E_TIER.pen, pen.hint, () => this.penDo(pen), { tool: pen.act === 'feed' || (pen.act === 'medicine' && !!pen.hint), weak: pen.act === 'nobody' || (pen.act === 'medicine' && !pen.hint) });
    // Interações do mapa (a janela, uma plaquinha, as prateleiras): a célula de cada uma e a peça inteira (a janela, na
    // cortina; a banca ou a gôndola embaixo dela). Todas ao alcance entram: a que está na frente dela vence.
    for (const it of s.interactionsAt(feet)) add(this.interactionCells(it), E_TIER.interaction, this.hintCell(it.at, this.intKind(it)), () => this.useInteraction(it));
    // A sujeira, com a vassoura na mão: toda a que dá para varrer daqui. Sem a vassoura, ela não toma o E de nada.
    // O que sai com a mão (o balde da goteira): também com a mão livre.
    const broom = s.activeItem() === s.content.world.tools.sweep;
    if (s.atHome() && (broom || s.activeItem() === null)) {
      const { catalog } = s.content;
      for (const d of s.visibleDirt()) {
        const def = catalog.tiles[d.tile];
        if (!def || d.clearedBy || d.heavy || (!broom && !d.byHand) || s.cleanProblem(d.id, feet) !== null) continue;
        add(cellsOf(d.at, def), E_TIER.dirt, this.hintFloor(d.at, d.byHand ? 'dirt_bucket' : 'dirt'), () => this.sweepDirt(d), { tool: broom });
      }
    }
    // Ponto de pedido (a decoração da feira, um mini game). O que pede a vassoura na barra: sem ela, nada de dica (só explica).
    const point = s.jobPointNear(feet);
    if (point) {
      // Sem a vassoura ou com o gato na caixa de transporte: sem dica, o E só explica.
      const needsTool = ['needs_broom', 'carrying_cat'].includes(s.jobPointProblem(point.id) ?? '');
      const ced = /^pt\.ced_(trap|close|release|take)\./.exec(point.id)?.[1];
      const kind: HintKind = ced ? (`ced_${ced}` as HintKind) : point.id.startsWith('pt.opening_poster') ? 'opening_poster' : point.id === 'pt.basement_find' ? 'basement_find' : point.gives ? 'job_pickup' : point.takes ? 'job_deliver' : point.action === 'sweep' ? 'job_sweep' : point.action === 'minigame' ? 'job_minigame' : 'job';
      add([point.at], E_TIER.job, needsTool ? null : this.hintCell(point.at, kind), () => this.useJobPoint(point), { weak: needsTool });
    }
    // A tigela ou a caixa de areia: com a ração/areia ativa na barra, encher (ou o porquê de não dar); sem, diz o que falta.
    const { bowl, box: litter } = this.stationForHand(feet);
    const station = bowl ?? litter;
    if (station) {
      const supply = bowl ? s.supplyFor('food_bowl') : s.supplyFor('litter_box');
      const at = s.state.placed.find((x) => x.uid === station)!.at;
      const action = !supply ? null : bowl ? (s.feedProblem(bowl) ? null : this.hintFloor(at, 'bowl')) : s.litterProblem(litter!) ? null : this.hintFloor(at, 'litter');
      // Automático: os dias que ainda tem guardados, sempre (cheio ou sem nada na mão, a dica mostra só os dias).
      const stock = s.stationStock(station);
      const days = stock === undefined ? undefined : (stock === 1 ? uiText.pet.dayLeft : uiText.pet.daysLeft).replace('{n}', String(stock));
      const hint = days === undefined ? action : { ...(action ?? this.hintFloor(at, bowl ? 'auto_food' : 'auto_litter')!), count: days };
      // Sem a ração/areia na mão (ou já cheio): só diz o que falta, e perde de qualquer ação de verdade em volta.
      add(this.placedCells(station), supply ? E_TIER.bowl : E_TIER.bowlEmpty, hint, () => this.useBowlOrBox(bowl, litter), { tool: !!supply && !!action, weak: !action });
    }
    // Sofá ou cadeira: senta. Sentada, o E levanta (antes de tudo).
    if (s.resting()) add([], 0, null, () => this.tryRest(), { sticky: true });
    else {
      // De mãos ocupadas não dá para sentar: a cadeira do lado não toma o E de pôr a bebida na mesa (só explica).
      const seat = s.seatNear(feet, undefined, 1, this.feetRect());
      const at = seat ? s.seat(seat) : undefined;
      if (at) add(s.seatCells(at), E_TIER.seat, at.bench ? this.hintBench(at) : null, () => this.tryRest(), { weak: s.state.hands.length > 0 });
    }
    return out;
  }

  /** As células de uma peça posicionada (pelo uid). */
  private placedCells(uid: string): Cell[] {
    const s = this.session;
    const p = s.state.placed.find((x) => x.uid === uid);
    if (!p) return [];
    const def = s.content.catalog.tiles[s.content.items[p.item]?.tile ?? ''];
    return def ? cellsOf(p.at, def) : [p.at];
  }

  /** As células de uma interação do mapa: o ponto dela e, na cortina, a janela inteira. */
  private interactionCells(it: MapInteraction): Cell[] {
    const { tiles } = this.session.content.catalog;
    const obj = 'curtain' in it.action ? this.map.sprites.find((x) => x.obj === (it.action as { curtain: string }).curtain) : undefined;
    const objDef = obj ? tiles[obj.tile] : undefined;
    const placedObj = obj && objDef ? this.session.mapData().objects.find((o) => o.id === obj.obj) : undefined;
    // A peça sólida embaixo da interação (a banca de frutas, a gôndola): ela inteira conta como "na frente".
    const under = 'shelf' in it.action && this.session.mapData().objects.find((o) => {
      const def = tiles[o.tile];
      return !!def?.solid && cellsOf(o.at, def).some(([c, r]) => c === it.at[0] && r === it.at[1]);
    });
    const underDef = under ? tiles[under.tile] : undefined;
    return [it.at, ...(placedObj && objDef ? cellsOf(placedObj.at, objDef) : []), ...(under && underDef ? cellsOf(under.at, underDef) : [])];
  }

  /** As células do cercadinho (3x2) ou da caixinha escolhida. */
  private penCells(pen: { where: string; boxCat?: string }): Cell[] {
    const ts = this.map.tileSize;
    if (pen.where === 'box') {
      const img = pen.boxCat ? this.isoBoxes.get(pen.boxCat) : undefined;
      return img ? [[Math.floor(img.x / ts), Math.floor((img.y - 1) / ts)]] : [];
    }
    const p = this.placedPens().find((x) => x.uid === pen.where);
    if (!p) return [];
    const cells: Cell[] = [];
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) cells.push([p.at[0] + dx, p.at[1] + dy]);
    return cells;
  }


  /** O E neste gato: confiança (o que chegou), cuidado na mão, remédio ou petisco, colo (a mesma ordem do catHint). */
  private catAct(cat: CatSprite): boolean {
    const at = cat.cell();
    return this.trySettleCat(at) || this.tryCareGame(at) || this.tryTreatCat(at) || this.tryPickUpCat(at);
  }

  /** Ponto de pedido: o mini game, a vassoura ou o ponto na hora (ou por que não dá). */
  private useJobPoint(point: NonNullable<ReturnType<GameSession['jobPointNear']>>): boolean {
    const problem = this.session.jobPointProblem(point.id);
    if (problem) {
      this.ui.problem(problem);
      return true;
    }
    if (point.action === 'minigame' && point.minigame) {
      // O ponto só conta se o jogo der certo (session.finishMiniGame faz o doJobPoint).
      void this.openMiniGame(point.minigame.id, {
        difficulty: point.minigame.difficulty,
        jobPoint: point.id,
        ...(point.minigame.itemId ? { itemId: point.minigame.itemId } : {}),
        ...this.session.miniGameExtras(point.id), // a mesa da feira leva os gatos do café
      });
    } else if (point.action === 'sweep') {
      if (this.sweeping) return true;
      const ts = this.map.tileSize;
      void this.playSweep((point.at[0] + 0.5) * ts, (point.at[1] + 0.5) * ts).then(() => this.doJobPoint(point.id));
    } else this.doJobPoint(point.id);
    return true;
  }

  /** Interação do mapa: loja, prateleira, consulta, porta, cama, horário, cortina ou o mural. */
  private useInteraction(it: MapInteraction): boolean {
    if ('shop' in it.action) this.ui.openShop(it.action.shop);
    else if ('shelf' in it.action) {
      // Nada à venda para ela ainda (ex.: as mudas, antes do quintal): só o aviso, sem abrir a prateleira vazia.
      const tags = it.action.tags;
      const any = this.session.shopItems(it.action.shelf).some((id) => this.session.content.items[id]?.tags.some((t) => tags.includes(t)) && this.session.itemUnlocked(id));
      if (any) this.ui.openShelf(it.action.shelf, tags);
      else this.ui.toast(it.action.emptyText ?? uiText.shop.shelfEmpty, 3500);
    }
    else if ('vet' in it.action) void this.summonRoamer(it.id).then(() => this.ui.openConsult());
    else if ('door' in it.action) this.session.useRoomDoor(it.action.door); // trancada: a fala avisa; com a chave, abre
    else if ('sleep' in it.action) this.askSleep();
    else if ('hours' in it.action) this.ui.showHours(it.action.hours);
    else if ('bus' in it.action) this.askBus();
    else if ('curtain' in it.action) this.session.toggleCurtain(it.action.curtain, it.action.dialogue, it.action.dialogueWhen, it.action.dialogueAlt);
    else this.ui.openNews('board');
    return true;
  }

  private intKind(it: MapInteraction): HintKind {
    // A cortina aberta: a dica é fechar.
    if ('curtain' in it.action && this.session.curtainOpen(it.action.curtain)) return 'int_curtain_close';
    return `int_${Object.keys(it.action)[0] as keyof MapInteraction['action'] & string}` as HintKind;
  }

  /**
   * Tigela de ração: a ração ativa vai para a mão, ela despeja e o gato vem comer. Caixa de areia: a areia ativa vai
   * para a mão e ela despeja (automáticos: abastece). Sem dar, diz por quê.
   */
  private useBowlOrBox(bowl?: string, box?: string): boolean {
    if (this.usingItem) return true;
    const ts = this.map.tileSize;
    if (box) {
      const problem = this.session.litterProblem(box);
      if (problem) {
        this.ui.problem(problem);
        return true;
      }
      const litter = this.session.supplyFor('litter_box')!;
      const at = this.session.state.placed.find((p) => p.uid === box)!.at;
      void this.playUse(litter, (at[0] + 0.5) * ts, (at[1] + 0.5) * ts, 'pour').then(() => {
        const result = this.session.refillLitter(box);
        if (!result.ok) this.ui.problem(result.reason);
      });
      return true;
    }
    if (!bowl) return true;
    const problem = this.session.feedProblem(bowl);
    if (problem) {
      this.ui.problem(problem);
      return true;
    }
    const food = this.session.supplyFor('food_bowl')!;
    const placed = this.session.state.placed.find((p) => p.uid === bowl)!;
    void this.playUse(food, (placed.at[0] + 0.5) * ts, (placed.at[1] + 0.5) * ts, 'pour').then(() => {
      const result = this.session.feedFromBowl(bowl);
      if (!result.ok) this.ui.problem(result.reason);
    });
    return true;
  }

  /** Posições da dica: em cima da célula, rente ao chão (a mais perto), acima da cabeça do gato e do NPC. */
  private hintCell([c, r]: Cell, kind: HintKind): EPlan['hint'] {
    const ts = this.map.tileSize;
    return { x: (c + 0.5) * ts, y: r * ts, kind };
  }

  /** Colada no encosto do banco; com alguém sentado nele, no alto da peça, para não tampar o rosto. */
  private hintBench(seat: Seat): EPlan['hint'] {
    const ts = this.map.tileSize;
    const x = seat.at[0] * ts + seat.nudge[0];
    const y = seat.at[1] * ts + seat.nudge[1];
    const taken = (seat.def.spots ?? []).some(([sx, sy]) => [...this.npcs.values()].some((n) => n.active && n.visible && Math.abs(n.x - x - sx) < 14 && Math.abs(n.y - y - sy) < 24));
    return { x: x + (seat.w * ts) / 2, y: y + (taken ? 0 : (seat.def.top ?? 0)), kind: 'sit' };
  }

  private hintFloor([c, r]: Cell, kind: HintKind): EPlan['hint'] {
    const ts = this.map.tileSize;
    return { x: (c + 0.5) * ts, y: (r + 0.4) * ts, kind };
  }

  /** Em cima da cabeça dela (soltar a caixa que carrega): na célula da frente, a plaquinha tampava a personagem e a caixa. */
  private hintAbovePlayer(kind: HintKind): NonNullable<EPlan['hint']> {
    return { x: this.player.x, y: this.player.y - this.player.displayHeight - 4, kind };
  }

  /** Nos gatos, um pouco mais alto: o balão de cuidado (careBubbles) fica logo acima da cabeça. */
  private hintCat(c: CatSprite, kind: HintKind): NonNullable<EPlan['hint']> {
    return { x: c.x, y: c.y - c.displayHeight * 0.9 - 12, kind };
  }

  private hintNpc(n: NpcSprite, kind: HintKind): EPlan['hint'] {
    return { x: n.x, y: n.y - n.displayHeight - 4, kind };
  }

  /** Varre esta sujeira (ou diz por que não dá). */
  private sweepDirt(dirt: DirtSpot): boolean {
    if (this.sweeping) return true;
    const problem = this.session.cleanProblem(dirt.id, this.playerCells());
    if (problem) {
      this.ui.problem(problem);
      return true;
    }
    const ts = this.map.tileSize;
    const def = this.session.content.catalog.tiles[dirt.tile]!;
    void this.sweep(dirt.id, (dirt.at[0] + def.w / 2) * ts, (dirt.at[1] + def.h / 2) * ts);
    return true;
  }


  /** Onde o E agiria agora (o topo do objeto, em pixels) e em que tipo de coisa: a dica do planE. null: sem dica. */
  private eTarget(): { x: number; y: number; kind: HintKind; count?: string } | null {
    // Com o móvel na mão, o E solta: sem a dica do que está perto.
    if (this.placing) return null;
    return this.planE()?.hint ?? null;
  }

  /** O que o E faz neste gato agora (a dica), ou null: confiança (o que chegou), cuidado na mão, remédio, petisco, colo. */
  private catHint(cat: CatSprite): HintKind | null {
    const s = this.session;
    if (s.catSettling(cat.catId)) return 'cat_trust';
    const care = s.careGameInHand();
    if (care) return care === 'wand' ? 'cat_wand' : 'cat_brush';
    if (s.holdingMedicine()) return s.medicineProblem(cat.catId) === 'already_dosed' ? 'cat_medicine_done' : 'cat_medicine';
    if (s.holdingTreat()) return 'cat_treat';
    if (s.state.hands.length === 0 && !s.state.tray) return 'cat_pickup';
    return null;
  }

  /** Balões de cuidado: seguem os gatos visíveis; o que cada um precisa vem da sessão (care.ts). */
  private updateCareBubbles(): void {
    if (this.time.now - this.careCheckedAt >= 500) {
      this.careCheckedAt = this.time.now;
      this.careNeeds = new Map(this.cats.map((c) => [c.catId, this.session.catCare(c.catId)?.needs ?? []]));
    }
    // O balão leva o que ele precisa e o sinal da clínica (operado, doente, doença que passa já diagnosticada); o gato na
    // caixinha (invisível) tem o balão em cima da caixinha.
    const st = this.session.state;
    const status = (id: string): CareStatus | null => {
      const s = st.cats[id];
      return s?.clinic?.stage === 'isolation' ? 'op' : s?.sickness?.treatment && this.session.catContagious(id) ? 'contagious' : s?.sickness ? 'sick' : null;
    };
    const entries = this.cats.flatMap((c) => {
      const box = this.isoBoxes.get(c.catId);
      const at = c.visible ? { x: c.x, y: c.y, depth: c.depth } : box?.active ? { x: box.x, y: box.y - box.displayHeight + ABOVE_BOX, depth: box.depth } : null;
      return at && this.session.atHome() ? [{ catId: c.catId, ...at, needs: this.careNeeds.get(c.catId) ?? [], status: status(c.catId) }] : [];
    });
    this.careBubbles.update(entries);
  }

  /** Varinha ou escova ativa na barra e um gato do café perto: abre o mini game de cuidado com ele. */
  private tryCareGame(target?: Cell): boolean {
    const game = this.session.careGameInHand();
    if (!game) return false;
    const feet = this.playerCells();
    const near = (at: Cell) => feet.some((f) => Math.max(Math.abs(f[0] - at[0]), Math.abs(f[1] - at[1])) <= 1);
    // Isolado (cercadinho, caixinha): repouso, sem brincadeira nem escova.
    const cat = this.cats.find((c) => c.visible && !this.clinicHeld.has(c.catId) && near(c.cell()) && (!target || (c.cell()[0] === target[0] && c.cell()[1] === target[1])));
    if (!cat) return false;
    void this.openMiniGame(game, { difficulty: this.session.careDifficulty(cat.catId), catId: cat.catId });
    return true;
  }

  /** O convidado da ceia ao alcance (célula dos pés dele a até 1 da dela), ou o clicado. */
  private santaGuestNear(target?: Cell): [string, NpcSprite] | undefined {
    const ts = this.map.tileSize;
    const feet = this.playerCells();
    return [...this.npcs].find(([, n]) => {
      const c: Cell = [Math.floor(n.x / ts), Math.floor(n.y / ts)];
      if (target && (target[0] !== c[0] || target[1] !== c[1])) return false;
      return feet.some((f) => Math.max(Math.abs(f[0] - c[0]), Math.abs(f[1] - c[1])) <= 1);
    });
  }

  /**
   * Ceia do amigo secreto, na hora de entregar: E em quem ela tirou abre a escolha dos presentes de Natal da mochila
   * (ou "não trouxe"); sem nenhum presente, ela entrega nada (a turma ri). Em outro convidado: lembra quem é.
   */
  private trySantaGive(target?: Cell): boolean {
    const s = this.session;
    if (!s.santaGivingNow()) return false;
    const guest = this.santaGuestNear(target);
    if (!guest) return false;
    const t = uiText.secretSanta;
    const drawn = s.santaRecord()!.drawn;
    const name = s.content.festive.secretSanta.friends.find((f) => f.npc === drawn)?.name ?? '';
    if (guest[0] !== drawn) {
      if (this.tryPartyChat(target)) return true;
      this.ui.toast(t.otherGuest.replace('{name}', name), 3000);
      return true;
    }
    const options = s.santaGiftOptions();
    if (options.length === 0) {
      s.secretSantaExchange(null);
      return true;
    }
    const labels = [...options.map((id) => s.content.items[id]?.name ?? id), t.giveNone];
    void this.ui.choose(t.giveAsk.replace('{name}', name), labels).then((i) => s.secretSantaExchange(i < options.length ? options[i]! : null));
    return true;
  }

  /**
   * A cada fala: quem está perto dela na cena (até 4 células), parado (sem animação nem caminhada) e fora da plateia
   * da festa, se vira para ela (as cenas deixavam alguém de costas no fim da caminhada).
   */
  /** Quem falou por último na conversa (a personagem continua virada para essa pessoa quando é a vez dela). */
  private lastTalker: string | null = null;

  /**
   * Uma fala apareceu: quem está conversando fica virado um para o outro (decisão 292). A personagem vira para quem fala
   * (ou, na vez dela, para quem falou por último) e os NPCs perto viram para ela.
   */
  private faceTalkers(speaker?: string): void {
    const ts = this.map.tileSize;
    if (speaker) this.lastTalker = speaker;
    const talker = this.lastTalker ? this.npcs.get(this.lastTalker) : undefined;
    if (talker?.active && !this.session.resting()) {
      const dx = talker.x - this.player.x;
      const dy = talker.y - this.player.y;
      if (Math.hypot(dx, dy) <= 6 * ts) this.player.face(Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    }
    for (const [id, npc] of this.npcs) {
      if (!npc.active || npc.anims.isPlaying || this.crowd.get(id) === npc || this.ambient.get(id) === npc || this.passers.get(id) === npc || this.neighborWalks.has(id)) continue;
      if (this.tweens.getTweensOf(npc).some((t) => t.isPlaying())) continue;
      const dx = this.player.x - npc.x;
      const dy = this.player.y - npc.y;
      if (Math.hypot(dx, dy) > 4 * ts) continue;
      npc.face(Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    }
  }

  // ---------- Neve do inverno por cima das coisas ----------

  /**
   * Inverno ao ar livre (map.snowCaps, a regra geral do núcleo): a neve por cima de cada peça, feita do próprio
   * desenho dela (os quadros da folha montados numa imagem; snowCapPixels segue o contorno de cima). A textura fica
   * guardada pelo desenho (a mesma peça em outro lugar usa a mesma).
   */
  private drawSnowCaps(ts: number): void {
    for (const cap of this.map.snowCaps) {
      const parts = this.map.sprites.filter((s) => s.obj === cap.obj || s.dirt === cap.obj);
      const sheet = parts[0]?.sheet;
      if (!sheet || parts.some((p) => p.sheet !== sheet)) continue;
      const res = sheetResolution(content.catalog, sheet);
      const cells = snowCapCells(parts, cap.col);
      const key = `snowcap:${sheet}:${cells.cells.map((p) => `${p.x},${p.y},${p.frame}${p.flipX ? 'f' : ''}`).join(';')}`;
      if (!this.textures.exists(key)) {
        const canvas = snowCapCanvas(cells, ts * res, res, (frame) => {
          const f = this.textures.getFrame(sheet, frame);
          return f ? { image: f.source.image as CanvasImageSource, x: f.cutX, y: f.cutY } : null;
        });
        if (!canvas) continue;
        this.textures.addCanvas(key, canvas);
      }
      const img = this.add.image(cap.col * ts + (cap.dx ?? 0), cells.top * ts - cap.dy, key).setOrigin(0).setScale(1 / res).setDepth(cap.depth);
      this.mapImages?.add(img);
      this.objectImages.set(cap.obj, [...(this.objectImages.get(cap.obj) ?? []), img]);
    }
  }

  // ---------- Plateia dos eventos no quintal ----------

  /**
   * No dia do evento (session.festivalCrowd): a plateia aparece no quintal (grupinhos parados, virados uns para os
   * outros, e alguns passeando) e some quando vai embora. De tempos em tempos alguém de um grupinho fala (um balão).
   */
  private updateCrowd(): void {
    if (this.changingMap || this.scripts.isRunning()) return;
    if (this.time.now - this.crowdCheckedAt >= 500) {
      this.crowdCheckedAt = this.time.now;
      const layout = this.session.festivalCrowd(this.map.id);
      if (layout && this.crowd.size === 0) this.spawnCrowd(layout);
      else if (!layout && this.crowd.size > 0) this.clearCrowd();
    }
    if (this.crowdGroups.length === 0 || this.ui.isBusy() || this.time.now < this.crowdTalkAt) return;
    this.crowdTalkAt = this.time.now + CROWD_TALK_EVERY_MS;
    const lines = this.session.content.festivalCrowd?.lines ?? [];
    const group = this.crowdGroups[this.crowdTurn % this.crowdGroups.length]!;
    const id = group[Math.floor(this.crowdTurn / this.crowdGroups.length) % group.length]!;
    const speaker = this.npcs.get(id) === this.crowd.get(id) ? this.crowd.get(id) : undefined;
    const line = lines[this.crowdTurn % Math.max(1, lines.length)];
    this.crowdTurn++;
    if (speaker?.active && line) this.speechBubble(speaker, line, CROWD_TALK_MS);
  }

  private spawnCrowd(layout: NonNullable<ReturnType<GameSession['festivalCrowd']>>): void {
    this.crowdGroups = layout.groups.map((g) => g.map((m) => m.npc));
    for (const group of layout.groups) {
      for (const m of group) {
        if (this.npcs.has(m.npc)) continue;
        this.spawnNpc(m.npc, m.at, m.facing);
        this.crowd.set(m.npc, this.npcs.get(m.npc)!);
      }
    }
    for (const w of layout.walkers) {
      if (this.npcs.has(w.npc)) continue;
      this.spawnNpc(w.npc, w.path[0]!, 'down');
      this.crowd.set(w.npc, this.npcs.get(w.npc)!);
      void this.crowdWander(w.npc, w.path);
    }
  }

  /** Quem passeia vai de um ponto a outro, para um pouco em cada um e recomeça, enquanto a plateia estiver aqui. */
  private async crowdWander(id: string, path: Cell[]): Promise<void> {
    const npc = this.crowd.get(id);
    // Para quando o boneco não é mais o da plateia (um roteiro chamou o mesmo NPC) ou a plateia foi embora.
    for (let i = 1; npc?.active && this.crowd.get(id) === npc && this.npcs.get(id) === npc; i++) {
      await this.npcWalk(id, path[i % path.length]!);
      if (!npc.active) return;
      npc.face('down');
      await new Promise<void>((done) => this.time.delayedCall(CROWD_PAUSE_MS, done));
    }
  }

  private clearCrowd(): void {
    for (const [id, npc] of this.crowd) {
      // Só o boneco da plateia: se um roteiro trocou pelo dele, fica.
      if (this.npcs.get(id) !== npc) continue;
      npc.destroy();
      this.npcs.delete(id);
    }
    this.crowd.clear();
    this.crowdGroups = [];
  }

  // ---------- Movimento na praça e na rua ----------

  /**
   * Das 9h às 21h (data/npcs.json: ambient): na praça, gente sentada nos bancos, nas barracas, em grupinhos e
   * passeando; a cada bloco de horas a turma troca (uns somem devagar, outros aparecem). Na rua, gente atravessando.
   */
  private updateAmbient(): void {
    if (this.changingMap || this.scripts.isRunning()) return;
    if (this.time.now - this.ambientCheckedAt >= 500) {
      this.ambientCheckedAt = this.time.now;
      const layout = this.session.ambientPeople(this.map.id);
      const block = layout?.block ?? null;
      if (block !== this.ambientBlock) {
        // Ao chegar no mapa, já estão no lugar; com ela olhando, quem sai anda até a saída e quem chega entra andando.
        if (this.ambientFresh || !layout) {
          this.clearAmbient();
          if (layout) this.spawnAmbient(layout, false);
        } else this.swapAmbient(layout);
        this.ambientBlock = block;
      }
      this.ambientFresh = false;
      for (const p of this.session.ambientPassersNow(this.map.id)) {
        const key = `${p.npc}@${p.at}`;
        if (this.passesStarted.has(key) || this.npcs.has(p.npc)) continue;
        this.passesStarted.add(key);
        void this.startPasser(p.npc, p.from, p.to);
      }
    }
    if (this.ambientGroups.length === 0 || this.ui.isBusy() || this.time.now < this.ambientTalkAt) return;
    this.ambientTalkAt = this.time.now + AMBIENT_TALK_EVERY_MS;
    const lines = this.session.content.ambient?.lines ?? [];
    const group = this.ambientGroups[this.ambientTurn % this.ambientGroups.length]!;
    const id = group[Math.floor(this.ambientTurn / this.ambientGroups.length) % group.length]!;
    const speaker = this.npcs.get(id) === this.ambient.get(id) ? this.ambient.get(id) : undefined;
    const line = lines[(this.ambientTurn * 7 + this.session.state.day) % Math.max(1, lines.length)];
    this.ambientTurn++;
    if (speaker?.active && line) this.speechBubble(speaker, line, CROWD_TALK_MS);
  }

  /** Um figurante já no lugar (ao chegar no mapa). */
  private placeAmbient(id: string, at: Cell, facing: Facing, _fade = false, exact = false): NpcSprite | undefined {
    if (this.npcs.has(id)) return undefined;
    this.spawnNpc(id, at, facing, exact);
    const npc = this.npcs.get(id);
    if (!npc) return undefined;
    this.ambient.set(id, npc);
    return npc;
  }

  /** A saída do mapa mais perto (a porta), onde quem chega aparece e quem vai embora some. */
  private ambientExit(from: Cell): Cell {
    const doors = this.map.doors ?? [];
    const best = [...doors].sort((a, b) => Math.hypot(a.at[0] - from[0], a.at[1] - from[1]) - Math.hypot(b.at[0] - from[0], b.at[1] - from[1]))[0];
    return best ? [best.at[0], best.at[1]] : this.map.spawn;
  }

  /** Anda pelas células livres até a célula (que pode ser o banco: o destino fica livre para a conta). */
  private async ambientWalk(npc: NpcSprite, to: Cell): Promise<void> {
    const ts = this.map.tileSize;
    const grid = this.map.solid.map((row) => [...row]);
    if (grid[to[1]]) grid[to[1]]![to[0]] = false;
    const from: Cell = [Math.floor(npc.x / ts), Math.floor((npc.y - 1) / ts)];
    if (grid[from[1]]) grid[from[1]]![from[0]] = false;
    const route = findPath(grid, from, to);
    for (const corner of route ? smoothPath(grid, route) : [to]) {
      if (!npc.active) return;
      await npc.walkStraight(corner);
    }
  }

  /**
   * A turma troca com ela olhando: quem não fica anda até a saída e some ali; quem fica vai para o lugar novo; quem
   * chega entra pela saída e anda até o lugar dele (senta no banco, vira para a barraca ou para o grupinho).
   */
  private swapAmbient(layout: NonNullable<ReturnType<GameSession['ambientPeople']>>): void {
    const ts = this.map.tileSize;
    const targets = new Map<string, { at: Cell; facing: Facing; seat?: BenchSpot; path?: Cell[] }>();
    const seats = this.benchSeats(layout);
    for (const sp of layout.spots) {
      if (sp.pose !== 'sit') targets.set(sp.npc, { at: sp.at, facing: sp.facing });
      const seat = sp.pose === 'sit' ? seats.get(sp.npc) : undefined;
      // Anda até a frente do lugar dele e senta. Sem lugar no banco, não aparece.
      if (seat) targets.set(sp.npc, { at: [Math.floor(seat.x / ts), Math.floor((seat.y - 1) / ts)], facing: sp.facing, seat });
    }
    for (const m of layout.groups.flat()) targets.set(m.npc, { at: m.at, facing: m.facing });
    for (const w of layout.walkers) targets.set(w.npc, { at: w.path[0]!, facing: 'down', path: w.path });
    // Quem vai embora: sai da turma e anda até a saída.
    for (const [id, npc] of [...this.ambient]) {
      if (targets.has(id) || this.npcs.get(id) !== npc) continue;
      this.ambientLeave(id, npc);
    }
    this.ambientGroups = layout.groups.map((g) => g.map((m) => m.npc));
    for (const [id, t] of targets) {
      let npc = this.ambient.get(id);
      if (!npc || this.npcs.get(id) !== npc) {
        // Quem chega: aparece na saída mais perto do lugar dele.
        if (this.npcs.has(id)) continue;
        npc = this.placeAmbient(id, this.ambientExit(t.at), 'up');
        if (!npc) continue;
      }
      const who = npc;
      void this.ambientWalk(who, t.at).then(() => {
        if (!who.active || this.ambient.get(id) !== who) return;
        if (t.path) return void this.ambientWander(id, t.path);
        who.face(t.facing);
        if (!t.seat) return;
        // Ela sentou ali enquanto a pessoa vinha: a pessoa vai embora.
        if (this.playerSitsAt(t.seat)) this.ambientLeave(id, who);
        else this.sitNpc(who, t.facing, t.seat);
      });
    }
  }

  /** Sai da turma e anda até a saída, onde some. */
  private ambientLeave(id: string, npc: NpcSprite): void {
    const ts = this.map.tileSize;
    this.ambient.delete(id);
    this.npcs.delete(id);
    void this.ambientWalk(npc, this.ambientExit([Math.floor(npc.x / ts), Math.floor(npc.y / ts)])).then(() => {
      if (npc.active) void npc.leave();
    });
  }

  private spawnAmbient(layout: NonNullable<ReturnType<GameSession['ambientPeople']>>, fade: boolean): void {
    const seats = this.benchSeats(layout);
    for (const s of layout.spots) {
      const seat = seats.get(s.npc);
      if (s.pose === 'sit' && !seat) continue;
      const npc = this.placeAmbient(s.npc, s.at, s.facing, fade, s.pose === 'sit');
      if (npc && seat) this.sitNpc(npc, s.facing, seat);
    }
    this.ambientGroups = layout.groups.map((g) => g.map((m) => m.npc));
    for (const m of layout.groups.flat()) this.placeAmbient(m.npc, m.at, m.facing, fade);
    for (const w of layout.walkers) if (this.placeAmbient(w.npc, w.path[0]!, 'down', fade)) void this.ambientWander(w.npc, w.path);
  }

  /** Quem passeia pela praça vai de um ponto a outro, parando um pouco em cada, enquanto a turma for a mesma. */
  private async ambientWander(id: string, path: Cell[]): Promise<void> {
    const npc = this.ambient.get(id);
    const ts = this.map.tileSize;
    for (let i = 1; npc?.active && this.ambient.get(id) === npc && this.npcs.get(id) === npc; i++) {
      // Pelas células livres, sem tirar a personagem do caminho (o npcWalk das cenas faz ela dar um passo).
      const route = findPath(this.map.solid, [Math.floor(npc.x / ts), Math.floor(npc.y / ts)], path[i % path.length]!);
      for (const corner of route ? smoothPath(this.map.solid, route) : []) {
        if (!npc.active || this.npcs.get(id) !== npc) return;
        await npc.walkStraight(corner);
      }
      if (!npc.active) return;
      npc.face('down');
      await new Promise<void>((done) => this.time.delayedCall(CROWD_PAUSE_MS * 2, done));
    }
  }

  /**
   * Quem anda pelo lugar (a Fernanda): de um canto a outro (spots), parando um pouco em cada. Para enquanto conversa
   * (held), enquanto há fala ou painel aberto, e quando é chamada (summoned); some quando o mapa troca.
   */
  private async roamLoop(id: string, sprite: NpcSprite): Promise<void> {
    const ts = this.map.tileSize;
    const mine = () => sprite.active && this.npcs.get(id) === sprite && this.roamers.get(id)?.sprite === sprite;
    const wait = (ms: number) => new Promise<void>((done) => this.time.delayedCall(ms, done));
    let last = -1;
    while (mine()) {
      const r = this.roamers.get(id)!;
      if (r.summoned || sprite.getData('held') || this.ui.isBusy() || this.scripts.isRunning()) {
        await wait(400);
        continue;
      }
      const options = r.roam.spots.map((_, i) => i).filter((i) => i !== last);
      const pick = options[Math.floor(Math.random() * options.length)] ?? 0;
      last = pick;
      const spot = r.roam.spots[pick]!;
      const route = findPath(this.map.solid, [Math.floor(sprite.x / ts), Math.floor(sprite.y / ts)], spot.at);
      for (const corner of route ? smoothPath(this.map.solid, route) : []) {
        if (!mine() || r.summoned) break;
        while (mine() && sprite.getData('held')) await wait(200);
        await sprite.walkStraight(corner);
      }
      if (!mine() || r.summoned) continue;
      sprite.face(spot.facing);
      const [a, b] = r.roam.pauseMs;
      await wait(a + Math.random() * (b - a));
    }
  }

  /** A interação chama quem anda pelo lugar (a consulta chama a Fernanda): ela vem para o lugar dela; resolve quando chega. */
  private async summonRoamer(interactionId: string): Promise<void> {
    const entry = [...this.roamers.values()].find((r) => r.roam.summonedBy === interactionId);
    if (!entry || !entry.sprite.active) return;
    entry.summoned = true;
    const { sprite, home } = entry;
    const ts = this.map.tileSize;
    // Espera o passo que ela está dando terminar e vai pelo caminho livre até o lugar dela.
    await new Promise<void>((done) => this.time.delayedCall(50, done));
    const route = findPath(this.map.solid, [Math.floor(sprite.x / ts), Math.floor(sprite.y / ts)], home.at);
    for (const corner of route ? smoothPath(this.map.solid, route) : []) {
      if (!sprite.active) return;
      await sprite.walkStraight(corner);
    }
    sprite.face(home.facing);
    // Ela fica ali enquanto a consulta estiver aberta; depois volta a andar.
    const release = () => {
      if (this.ui.isBusy()) return void this.time.delayedCall(300, release);
      entry.summoned = false;
    };
    this.time.delayedCall(600, release);
  }

  /** A turma do bloco vai embora (some devagar); um roteiro que trocou o boneco de alguém fica com o dele. */
  private clearAmbient(): void {
    for (const [id, npc] of this.ambient) {
      if (this.npcs.get(id) !== npc) continue;
      this.npcs.delete(id);
      if (npc.active) void npc.leave();
    }
    this.ambient.clear();
    this.ambientGroups = [];
  }

  /** Alguém atravessa a rua: aparece numa ponta (ou saindo de uma porta), anda até a outra e some. */
  private async startPasser(id: string, from: Cell, to: Cell): Promise<void> {
    const path = findPath(this.map.solid, from, to);
    if (!path) return;
    this.spawnNpc(id, from, to[0] > from[0] ? 'right' : 'left');
    const npc = this.npcs.get(id);
    if (!npc) return;
    this.passers.set(id, npc);
    npc.setAlpha(0);
    this.tweens.add({ targets: npc, alpha: 1, duration: 400 });
    const mine = () => npc.active && this.npcs.get(id) === npc;
    for (const corner of smoothPath(this.map.solid, path)) {
      if (!mine()) break;
      await npc.walkStraight(corner);
    }
    if (this.passers.get(id) === npc) this.passers.delete(id);
    if (!mine()) return;
    this.npcs.delete(id);
    await npc.leave();
  }

  // ---------- Carros passando na rua ----------

  /**
   * A cada minuto de jogo: os veículos da agenda do dia que entram agora atravessam a rua inteira (data/world.json:
   * traffic). No máximo TRAFFIC_MAX na rua ao mesmo tempo, e o próximo só entra quando o da frente já andou
   * TRAFFIC_GAP (todos na mesma velocidade: a distância se mantém); quem chega sem espaço espera na fila. Nada passa
   * enquanto o furgão do correio entrega ou o ônibus do ponto a leva.
   */
  private updateTraffic(): void {
    const now = Math.floor(this.session.state.time);
    const from = this.trafficMinute;
    this.trafficMinute = now;
    if (this.changingMap) return;
    if (from !== null && now > from) {
      for (const pass of this.session.trafficBetween(this.map.id, from, now)) if (this.trafficQueue.length < TRAFFIC_QUEUE) this.trafficQueue.push(pass);
    }
    const next = this.trafficQueue[0];
    if (next && this.trafficRoomFor(next.dir)) {
      this.trafficQueue.shift();
      this.driveBy(next.vehicle, next.dir, next.color);
    }
  }

  /** Cabe mais um entrando por este lado: menos de TRAFFIC_MAX na rua e o último a entrar já se afastou da ponta. */
  private trafficRoomFor(dir: 'left' | 'right'): boolean {
    if (this.vanBusy || this.ridingBus || this.trafficImages.length >= TRAFFIC_MAX) return false;
    const width = this.map.cols * this.map.tileSize;
    // A traseira de cada um que vai para o mesmo lado precisa estar a TRAFFIC_GAP da ponta por onde o novo entra.
    return this.trafficImages.every((img) => {
      if (img.getData('dir') !== dir) return true;
      const back = dir === 'left' ? img.x + img.displayWidth / 2 : img.x - img.displayWidth / 2;
      return dir === 'left' ? back < width - TRAFFIC_GAP : back > TRAFFIC_GAP;
    });
  }

  /** Onde ficam as rodas de tudo o que anda na rua (data/world.json: traffic.wheelsUp). */
  private roadY(): number {
    return this.map.rows * this.map.tileSize - (this.session.content.world.traffic?.wheelsUp ?? 4);
  }

  private driveBy(vehicleId: string, dir: 'left' | 'right', color?: string): void {
    const def = this.session.content.world.traffic?.vehicles.find((v) => v.id === vehicleId);
    const key = vehicleKey(vehicleId, dir, color);
    if (!def || !this.textures.exists(key)) return;
    const ts = this.map.tileSize;
    const roadY = this.roadY();
    const img = this.add.image(0, roadY, key).setOrigin(0.5, 1).setScale(def.scale).setDepth(ySortDepth(roadY));
    const half = img.displayWidth / 2 + 8;
    const width = this.map.cols * ts;
    img.x = dir === 'left' ? width + half : -half;
    img.setData('dir', dir);
    this.trafficImages.push(img);
    this.tweens.add({
      targets: img,
      x: dir === 'left' ? -half : width + half,
      duration: ((width + half * 2) / TRAFFIC_SPEED) * 1000,
      onComplete: () => {
        this.trafficImages = this.trafficImages.filter((i) => i !== img);
        img.destroy();
      },
    });
  }

  // ---------- Vizinhos passeando na rua ----------

  /** Os gatos seguem quem passeia; a cada meio segundo, começa o passeio de quem está na hora (um por dia). */
  private updateNeighborWalks(): void {
    for (const f of this.neighborWalks.values()) f.update();
    // Passou perto dela: um balãozinho com aceno (uma vez por passeio; não com fala ou cena na tela).
    if (!this.ui.isBusy() && !this.scripts.isRunning() && !this.changingMap) {
      for (const id of this.neighborWalks.keys()) {
        const npc = this.npcs.get(id);
        if (!npc || this.walkBarked.has(id) || Math.hypot(npc.x - this.player.x, npc.y - this.player.y) > NEIGHBOR_BARK_CELLS * this.map.tileSize) continue;
        this.walkBarked.add(id);
        void this.neighborBark(id, npc);
      }
    }
    if (this.time.now - this.neighborWalksCheckedAt < 500 || this.changingMap || this.scripts.isRunning()) return;
    this.neighborWalksCheckedAt = this.time.now;
    for (const w of this.session.neighborWalksNow(this.map.id)) if (!this.neighborWalks.has(w.npc) && !this.npcs.has(w.npc)) void this.startNeighborWalk(w);
  }

  /** O vizinho entra numa ponta da rua, atravessa (desviando do que for sólido) com os gatos atrás e some na outra. */
  private async startNeighborWalk(w: { npc: string; from: Cell; to: Cell; cats: WalkCat[]; companions: string[]; leash?: LeashDef }): Promise<void> {
    this.session.markNeighborWalked(w.npc);
    this.walkBarked.delete(w.npc);
    const free = ([c, r]: Cell): Cell => {
      for (let d = 0; d < 6; d++) for (const [dc, dr] of [[0, 0], [0, -d], [0, d], [d, 0], [-d, 0]] as const) if (this.map.solid[r + dr]?.[c + dc] === false) return [c + dc, r + dr];
      return [c, r];
    };
    const from = free(w.from);
    const to = free(w.to);
    this.spawnNpc(w.npc, from, to[0] > from[0] ? 'right' : 'left');
    const npc = this.npcs.get(w.npc);
    if (!npc) return;
    const companions = w.companions.map((id) => this.session.content.npcs[id]).filter((d): d is NonNullable<typeof d> => !!d);
    const followers = new WalkFollowers(this, npc, w.cats, companions, this.map.tileSize, w.leash);
    this.neighborWalks.set(w.npc, followers);
    const path = findPath(this.map.solid, from, to);
    // Para se uma cena chamou o mesmo NPC (o boneco dela entra no lugar): o passeio não mexe no boneco da cena.
    const mine = () => npc.active && this.npcs.get(w.npc) === npc;
    for (const corner of path ? smoothPath(this.map.solid, path) : [to]) {
      if (!mine()) break;
      await npc.walkStraight(corner);
    }
    if (this.neighborWalks.get(w.npc) !== followers) return; // trocou de mapa no meio
    this.neighborWalks.delete(w.npc);
    followers.leave();
    if (!mine()) return;
    this.npcs.delete(w.npc);
    await npc.leave();
  }

  /** O balãozinho do passeio: ela para, vira para a personagem, acena com a fala em cima da cabeça e segue andando. */
  private async neighborBark(id: string, npc: NpcSprite): Promise<void> {
    const text = this.session.neighborBark(id);
    if (!text) return;
    const tweens = this.tweens.getTweensOf(npc);
    tweens.forEach((t) => t.pause());
    npc.setData('barking', true);
    const dx = this.player.x - npc.x;
    npc.face(dx < 0 ? 'left' : 'right');
    this.speechBubble(npc, fillNames(this.session, text), NEIGHBOR_BARK_MS);
    await npc.act('acenar', 1100);
    if (npc.active) npc.setData('barking', false);
    // Parada para uma conversa ou um presente no meio do aceno: quem segue o passeio é a conversa, depois.
    if (!npc.active || npc.getData('held')) return;
    tweens.forEach((t) => t.isPaused() && t.resume());
    npc.resumeWalk();
  }

  /** Balão de fala creme com borda rosa em cima de alguém (acompanha quem fala) por `ms`. */
  private speechBubble(target: Phaser.GameObjects.Sprite, text: string, ms: number, lift = 0): void {
    const label = this.add.text(0, -9, text, { fontFamily: FONT, fontSize: '8px', color: '#5c3428', resolution: 4, align: 'center', wordWrap: { width: 150 } }).setOrigin(0.5, 1);
    const w = Math.ceil(label.width) + 12;
    const h = Math.ceil(label.height) + 6;
    const g = this.add.graphics();
    g.fillStyle(0xfff4e0, 1).fillRoundedRect(-w / 2, -6 - h, w, h, 5);
    g.lineStyle(1.5, 0xd97890, 1).strokeRoundedRect(-w / 2, -6 - h, w, h, 5);
    g.fillStyle(0xfff4e0, 1).fillTriangle(-4, -6.5, 4, -6.5, 0, -1);
    g.lineStyle(1.5, 0xd97890, 1).lineBetween(-4, -6, 0, -1).lineBetween(4, -6, 0, -1);
    const top = () => target.y - target.displayHeight + 6 - lift;
    const bubble = this.add.container(target.x, top(), [g, label]).setDepth(160_000).setAlpha(0);
    const follow = () => bubble.active && target.active && bubble.setPosition(target.x, top());
    this.events.on('update', follow);
    this.tweens.add({ targets: bubble, alpha: 1, duration: 150 });
    this.time.delayedCall(ms, () => {
      this.events.off('update', follow);
      this.tweens.add({ targets: bubble, alpha: 0, duration: 300, onComplete: () => bubble.destroy() });
    });
  }

  /** O vizinho passeando do lado dela (o NPC e a id). */
  private walkerNear(target?: Cell): [string, NpcSprite] | undefined {
    const guest = this.santaGuestNear(target);
    return guest && (this.neighborWalks.has(guest[0]) || this.roamers.has(guest[0]) || this.talkers.has(guest[0])) ? guest : undefined;
  }

  /** E em quem passeia: a próxima fala (a primeira do dia dá corações). */
  private tryNeighborChat(target?: Cell): boolean {
    const guest = this.walkerNear(target);
    const before = guest ? this.session.state.relationships[`player|${guest[0]}`] ?? 0 : 0;
    // Uma conversa da história esperando (story.json: talk): no lugar da fala do dia.
    const story = guest && this.session.storyTalk(guest[0]);
    const line = guest && (story ? '' : this.session.neighborChat(guest[0]));
    if (!guest || (!story && !line)) return false;
    // A primeira conversa do dia vale corações: o "+♥" em cima dele.
    const gained = (this.session.state.relationships[`player|${guest[0]}`] ?? 0) - before;
    if (gained > 0) this.floatHearts(guest[1].x, guest[1].y - guest[1].displayHeight, gained);
    // Para de andar, vira para ela enquanto conversam e segue o passeio depois da fala.
    const npc = guest[1];
    const tweens = this.tweens.getTweensOf(npc);
    tweens.forEach((t) => t.pause());
    npc.setData('held', true);
    const [dx, dy] = [this.player.x - npc.x, this.player.y - npc.y];
    npc.face(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    // Convidou hoje (preparativos da inauguração): no lugar da conversa de sempre, o convite, a resposta e a pista.
    const invite = story ? null : this.session.inviteTalk(guest[0]);
    const say = story
      ? this.ui.say((this.session.content.dialogue.dialogues[story]?.lines ?? []).map((l) => ({ speaker: l.speaker, text: l.text, ...(l.npc ? { npc: l.npc } : {}) })))
      : invite
        ? this.ui.playerSay(fillNames(this.session, invite.ask)).then(() => this.ui.npcSay(guest[0], fillNames(this.session, invite.yes)))
        : this.ui.npcSay(guest[0], fillNames(this.session, line || ''));
    void say.then(async () => {
      if (invite?.hint) await this.ui.npcSay(guest[0], fillNames(this.session, invite.hint));
      const wait = story ? null : this.session.inviteWait(guest[0]);
      if (wait) await this.ui.playerSay(wait);
      await this.friendRewardTalk(guest[0]);
      npc.setData('held', false);
      tweens.forEach((t) => t.isPaused() && t.resume());
      if (npc.active) npc.resumeWalk();
    });
    return true;
  }

  /** Na festa, E num convidado: a próxima fala dele (data/festive.json: partyChat). */
  /**
   * E num amigo com um presente à mão (a bebida ou o doce da mão, ou o item ativo da barra): pergunta se é para dar ou
   * só conversar (`talk`). Dando: a fala de agradecimento, o "+♥" em cima dele e o aviso de coração novo.
   */
  private tryFriendGift(npc: string, talk: () => boolean, sprite?: NpcSprite): boolean {
    const s = this.session;
    const gift = s.giftAtHand();
    if (!gift) return talk();
    const t = uiText.friends;
    const name = s.content.npcs[npc]?.name ?? '';
    // Quem passeia para enquanto ela oferece (e segue o passeio depois da fala).
    const walk = sprite ? this.tweens.getTweensOf(sprite) : [];
    walk.forEach((tw) => tw.pause());
    sprite?.setData('held', true);
    if (sprite) {
      const [dx, dy] = [this.player.x - sprite.x, this.player.y - sprite.y];
      sprite.face(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    }
    const resume = () => {
      sprite?.setData('held', false);
      walk.forEach((tw) => tw.isPaused() && tw.resume());
      if (sprite?.active) sprite.resumeWalk();
    };
    void this.ui.confirm(t.giveAsk.replace('{item}', gift.name).replace('{name}', name), t.give, t.talk).then((yes) => {
      if (!yes) {
        resume();
        return void talk();
      }
      const r = s.giveGift(npc);
      if (!r.ok) {
        if (r.line) void this.ui.npcSay(npc, r.line).then(resume);
        else (this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]), resume());
        return;
      }
      const at = sprite ? { x: sprite.x, y: sprite.y - sprite.displayHeight } : { x: this.player.x, y: this.player.y - this.player.displayHeight };
      this.floatHearts(at.x, at.y, r.points);
      void this.ui.npcSay(npc, fillNames(s, r.line)).then(async () => {
        this.friendNotes(npc, name, r.hearts, r.discovered ? { gift: s.state.friends[npc]?.tastes ?? {}, reaction: r.reaction } : null);
        await this.friendRewardTalk(npc);
        resume();
      });
    });
    return true;
  }

  /** Depois da fala do presente: o aviso de coração novo e do gosto descoberto. */
  private friendNotes(npc: string, name: string, [before, after]: [number, number], found: { gift: Record<string, string>; reaction: string } | null): void {
    const t = uiText.friends;
    if (after > before) this.ui.toast(t.heartUp.replace('{name}', name).replace('{n}', String(after)).replace('{hearts}', after === 1 ? t.heart : t.hearts), 3200);
    if (!found) return;
    const key = Object.keys(found.gift).at(-1);
    if (!key) return;
    const s = this.session;
    const item = (key.startsWith('recipe.') ? s.content.recipes[key]?.name : s.content.items[key]?.name) ?? '';
    const reaction = t.reactions[found.reaction as keyof typeof t.reactions] ?? '';
    this.ui.toast(t.discovered.replace('{name}', name).replace('{reaction}', reaction).replace('{item}', item.toLowerCase()), 3200);
  }

  /** Depois da conversa: o que a pessoa (ou quem passeia junto) tem para dar pelos corações, com o aviso do que ganhou. */
  private async friendRewardTalk(npc: string): Promise<void> {
    for (const r of this.session.claimFriendRewards(npc)) {
      await this.ui.npcSay(r.npc, fillNames(this.session, r.text));
      if (r.got.length > 0) this.ui.toast(uiText.friends.rewardGot.replace('{items}', r.got.join(', ')), 3200);
    }
  }

  /** "+♥" (ou "−♥") subindo de onde estava a pessoa: a amizade mudou. */
  private floatHearts(x: number, y: number, points: number): void {
    if (points === 0) return;
    const label = points > 0 ? `+${'♥'.repeat(points >= 80 ? 3 : points >= 40 ? 2 : 1)}` : '−♥';
    // Acima do balãozinho de aceno (que fica logo em cima da cabeça).
    y -= 22;
    const txt = this.add
      .text(x, y, label, { fontFamily: FONT, fontSize: '32px', color: points > 0 ? themeColor('--heart', '#c46a4a') : themeColor('--c-ink3', '#9a8f80'), stroke: themeColor('--c-paper', '#fbf5e8'), strokeThickness: 6 })
      .setOrigin(0.5, 1)
      .setScale(0.5)
      .setDepth(9000);
    this.tweens.add({ targets: txt, y: y - 22, alpha: { from: 1, to: 0 }, duration: 2000, ease: 'Quad.easeIn', onComplete: () => txt.destroy() });
  }

  private tryPartyChat(target?: Cell): boolean {
    if (!this.session.festivePartyOn()) return false;
    const guest = this.santaGuestNear(target);
    const line = guest && this.session.partyChat(guest[0]);
    if (!guest || !line) return false;
    // A conversa do dia vale corações com o amigo (uma vez por dia).
    const points = this.session.noteFriendChat(guest[0]);
    if (points) this.floatHearts(guest[1].x, guest[1].y - guest[1].displayHeight, points);
    // Vira para ela antes de falar.
    const [dx, dy] = [this.player.x - guest[1].x, this.player.y - guest[1].y];
    guest[1].face(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    void this.ui.npcSay(guest[0], fillNames(this.session, line)).then(() => this.friendRewardTalk(guest[0]));
    return true;
  }

  /** Festa de Halloween, na hora do presente: E em quem ela tirou abre a escolha (ou "não trouxe"); em outro, lembra quem é. */
  private tryHalloweenGive(target?: Cell): boolean {
    const s = this.session;
    if (!s.halloweenGivingNow()) return false;
    const guest = this.santaGuestNear(target);
    if (!guest) return false;
    const t = uiText.halloween;
    const drawn = s.halloweenRecord()!.drawn;
    const name = s.content.festive.halloween.friends.find((f) => f.npc === drawn)?.name ?? '';
    if (guest[0] !== drawn) {
      if (this.tryPartyChat(target)) return true;
      this.ui.toast(t.otherGuest.replace('{name}', name), 3000);
      return true;
    }
    const options = s.halloweenGiftOptions();
    if (options.length === 0) {
      s.halloweenExchange(null);
      return true;
    }
    const labels = [...options.map((id) => s.content.items[id]?.name ?? id), t.giveNone];
    void this.ui.choose(t.giveAsk.replace('{name}', name), labels).then((i) => s.halloweenExchange(i < options.length ? options[i]! : null));
    return true;
  }

  /** A caixa da entrega ao alcance (na porta: pega todas; dentro do café: abre uma e o móvel vai para a mão). */
  private parcelInteract(target?: Cell): boolean {
    const parcels = this.session.parcelsNear(this.playerCells(), target);
    if (parcels === 'door') {
      const result = this.session.pickUpParcels();
      if (!result.ok) this.ui.problem(result.reason);
      return true;
    }
    // Carregando caixas no café: solta uma na frente dela (ou na célula clicada).
    if (this.session.atHome() && this.session.boxesAt('carried') > 0) {
      const dropped = this.session.dropParcel(target ?? this.facingCell(), this.playerCells());
      if (dropped.ok) return true;
      if (parcels !== 'inside') {
        this.ui.problem(dropped.reason);
        return true;
      }
    }
    if (parcels === 'inside') {
      const floorBox = this.session.floorBoxNear(this.playerCells(), target)!;
      const t = uiText.delivery;
      const items = this.session.content.items;
      const names = floorBox.itemIds.map((id) => items[id]?.name ?? id).join(', ');
      void this.ui.choose(t.boxAsk.replace('{name}', names), [t.boxOpen, t.boxCarry, t.boxLeave]).then((i) => {
        if (i === 0) this.openFloorBox(floorBox.box);
        else if (i === 1) {
          const r = this.session.carryParcel(floorBox.box);
          if (!r.ok) this.ui.problem(r.reason);
        }
      });
      return true;
    }
    return false;
  }

  /** Abre a caixa do chão: tudo vai para a mochila e os móveis saem um depois do outro para posicionar. */
  private openFloorBox(box: string): void {
    {
      const result = this.session.unpackParcel(box);
      if (!result.ok) {
        this.ui.problem(result.reason);
        return;
      }
      // Tudo da caixa já está na mochila. Os móveis: ela escolhe posicionar agora (um depois do outro, como tirando da
      // caixa) ou guardar.
      const items = this.session.content.items;
      // O que vai em cima de outro móvel (a cafeteira, no balcão) sai por último: o apoio da mesma caixa vai antes.
      const furniture = result.itemIds
        .filter((id) => (items[id]?.kind ?? 'furniture') === 'furniture')
        .sort((a, b) => Number(!!items[a]?.placeOn) - Number(!!items[b]?.placeOn));
      if (furniture.length > 0) {
        const t = uiText.delivery;
        const names = furniture.map((id) => items[id]?.name ?? id).join(', ');
        void this.ui.choose(t.unpackAsk.replace('{name}', names), [t.unpackPlace, t.unpackStore]).then((i) => {
          if (i !== 0) return this.ui.toast(t.unpackStored.replace('{name}', names));
          this.parcelQueue = furniture.slice(1);
          this.startPlacing(furniture[0]!);
        });
      }
    }
  }


  /** Com a ração ou a areia na mão e o pote/caixa de areia ao alcance (e dá para usar): o óbvio é o pote. */
  private handStationReady(): boolean {
    const { bowl, box } = this.stationForHand(this.playerCells());
    return (!!bowl && !this.session.feedProblem(bowl)) || (!!box && !this.session.litterProblem(box));
  }

  /** Gato que acabou de chegar, perto: o E abre a confiança dele (ele ainda não deixa pegar no colo nem fazer carinho). */
  private trySettleCat(target?: Cell): boolean {
    if (!this.session.atHome()) return false;
    const feet = this.playerCells();
    const near = (at: Cell) => feet.some((f) => Math.max(Math.abs(f[0] - at[0]), Math.abs(f[1] - at[1])) <= 1);
    const cat = this.cats.find((c) => c.visible && !this.clinicHeld.has(c.catId) && this.session.catSettling(c.catId) && near(c.cell()) && (!target || (c.cell()[0] === target[0] && c.cell()[1] === target[1])));
    if (!cat) return false;
    void this.openMiniGame('trust', { difficulty: this.session.settleDifficulty(cat.catId), catId: cat.catId });
    return true;
  }

  /**
   * A fila do pote: um gato por vez vai até o pote (quem comeu hoje, na ordem em que a ração serviu). Com a fila vazia,
   * de tempos em tempos um gato que já comeu volta para beliscar (algumas vezes no dia). Só desenho: quem comeu é o núcleo.
   */
  /** Desde quando a história espera o gato comer (0: não espera). */
  private mealSince = 0;

  /**
   * A primeira refeição: a fala e a cena esperam ele ir até o pote e comer um pouco (GameUi.mealDone). Se ele não
   * conseguir chegar (ou ela sair do café), a história segue assim mesmo.
   */
  private updateMealWait(): void {
    const catId = this.ui.waitingMeal();
    if (!catId) return void (this.mealSince = 0);
    const now = this.time.now;
    this.mealSince ||= now;
    const cat = this.cats.find((c) => c.catId === catId);
    const left = cat?.mealLeft(now) ?? null;
    if (!cat || this.changingMap || (left !== null && left < MEAL_REST_MS) || now - this.mealSince > MEAL_WAIT_MAX_MS) this.ui.mealDone();
  }

  private updateEatQueue(): void {
    if (this.map.id !== this.session.content.map.id) return;
    const now = this.time.now;
    if (this.cats.some((c) => c.eating(now))) return;
    const st = this.session.state;
    const bowl = st.placed.find((p) => p.uid === this.bowlUid) ?? st.placed.find((p) => stationKind(this.session.content.items[p.item]) === 'food_bowl');
    if (!bowl) return;
    let next = this.eatQueue.shift();
    if (!next && nowAbs(st) >= this.nextSnackAt) {
      const fed = this.cats.filter((c) => st.cats[c.catId]?.fedOn === st.day);
      next = fed.length ? fed[Math.floor(Math.random() * fed.length)]!.catId : undefined;
      this.nextSnackAt = nowAbs(st) + SNACK_EVERY_MIN[0] + Math.random() * (SNACK_EVERY_MIN[1] - SNACK_EVERY_MIN[0]);
    }
    const cat = next ? this.cats.find((c) => c.catId === next) : undefined;
    if (!cat) return;
    // Come de lado, com a cabeça no pote: a célula livre ao lado (a mais perto dele); sem nenhuma, senta na frente.
    const [bc, br] = bowl.at;
    // Livre = chão sem móvel (cadeira e pote não são sólidos, mas não são lugar de comer).
    const free = (c: number) => this.map.solid[br]?.[c] === false && !this.session.placedAt([c, br]);
    const sides = ([[bc - 1, 'right'], [bc + 1, 'left']] as const).filter(([c]) => free(c));
    const [cc] = cat.cell();
    const side = sides.sort((x, y) => Math.abs(x[0] - cc) - Math.abs(y[0] - cc))[0];
    if (side) cat.goEat([side[0], br], now, side[1]);
    else cat.goEat([bc, br + 1], now);
  }

  /** Petisco ou remédio ativo na barra e um gato perto: vai da mão até o gato. */
  private tryTreatCat(target?: Cell): boolean {
    const medicine = this.session.holdingMedicine();
    if ((!this.session.holdingTreat() && !medicine) || !this.session.atHome() || this.usingItem) return false;
    const feet = this.playerCells();
    const near = (at: Cell) => feet.some((f) => Math.max(Math.abs(f[0] - at[0]), Math.abs(f[1] - at[1])) <= 1);
    const ts = this.map.tileSize;
    const boxCell = (img: Phaser.GameObjects.Image): Cell => [Math.floor(img.x / ts), Math.floor((img.y - 1) / ts)];
    // Gato na caixinha (sem vaga no cercadinho): o remédio vai pela caixinha.
    const inBox = [...this.isoBoxes].find(([, img]) => near(boxCell(img)) && (!target || (boxCell(img)[0] === target[0] && boxCell(img)[1] === target[1])))?.[0];
    const cat = this.cats.find((c) => c.visible && near(c.cell()) && (!target || (c.cell()[0] === target[0] && c.cell()[1] === target[1]))) ?? (inBox ? this.cats.find((c) => c.catId === inBox) : undefined);
    if (!cat) return false;
    const item = this.session.activeItem()!;
    if (medicine) {
      // Remédio: confere antes (uma dose por dia, só com receita) para não tocar a animação à toa.
      const problem = this.session.medicineProblem(cat.catId);
      if (problem) {
        this.ui.problem(problem);
        return true;
      }
      // A dose é o remédio escondido: esconder o comprimido na comida e oferecer na hora certa (a sessão dá a dose
      // se der certo; falhou, dá para tentar de novo).
      void this.openMiniGame('pill', { difficulty: this.session.careDifficulty(cat.catId), catId: cat.catId });
      return true;
    }
    void this.playUse(item, cat.x, cat.y - 10, 'give').then(() => {
      const result = this.session.treatCat(cat.catId);
      if (!result.ok) this.ui.problem(result.reason);
    });
    return true;
  }

  /**
   * Usar um item da barra, sem mudar nada no jogo: o ícone aparece na mão dela, vai até o alvo e
   * despeja (grãos caindo na tigela) ou é entregue (some no gato). Placeholder até a pose "despejar".
   */
  private async playUse(itemId: string, x: number, y: number, how: 'pour' | 'give'): Promise<void> {
    const item = this.session.content.items[itemId];
    const f = item?.icon ? iconFrame(this, item.icon) : undefined;
    if (!f) return;
    this.usingItem = true;
    const dx = x - this.player.x;
    const dy = y - (this.player.y - 16);
    this.player.face(Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    const [ax, ay] = serviceArt.handAnchor[this.player.facingDirection()];
    const icon = this.add
      .image(this.player.x - 16 + ax, this.player.y - 64 + ay, f.key, f.frame)
      .setScale(0)
      .setDepth(this.player.depth + 2);
    await this.tweenProps(icon, { scale: 0.5 * f.scale }, itemUse.pickMs);
    if (how === 'pour') {
      // Fica na mão: só estica o braço um pouco na direção da tigela e inclina; os grãos caem dele até a tigela.
      const reach = 0.55;
      const px = icon.x + (x - icon.x) * reach;
      const py = icon.y + (y - 14 - icon.y) * reach;
      await this.tweenProps(icon, { x: px, y: py, angle: dx < 0 ? -70 : 70 }, itemUse.moveMs);
      const grainMs = itemUse.pourMs / itemUse.grains;
      const color = Phaser.Display.Color.HexStringToColor(itemUse.grainColor).color;
      for (let i = 0; i < itemUse.grains; i++) {
        const g = this.add.rectangle(px + (i % 3) - 1, py + 4, 2, 2, color).setDepth(icon.depth - 1);
        this.tweens.add({ targets: g, x: x + (i % 3) - 1, y: y + 2, duration: grainMs * 2, ease: 'Quad.easeIn', onComplete: () => g.destroy() });
        await this.wait(grainMs);
      }
    } else {
      await this.tweenProps(icon, { x, y, scale: 0.35 }, itemUse.giveMs);
    }
    await this.tweenProps(icon, { alpha: 0 }, 120);
    icon.destroy();
    this.usingItem = false;
  }

  private tweenProps(target: Phaser.GameObjects.GameObject, props: Record<string, number>, duration: number): Promise<void> {
    return new Promise((resolve) => this.tweens.add({ targets: target, ...props, duration, ease: 'Sine.easeInOut', onComplete: () => resolve() }));
  }

  /** Coraçãozinho que sobe e some em cima do gato. */
  /** Meus gatos: um balão com o nome em cima do gato por uns segundos, acompanhando ele. false = não está à vista. */
  private locateCat(catId: string): boolean {
    const cat = this.cats.find((c) => c.catId === catId && c.visible);
    if (!cat) return false;
    this.catLabel?.destroy();
    // Balão creme com borda rosa e a pontinha para o gato, acima da luz do dia (a cor da manhã/noite não apaga).
    const text = this.add.text(0, -9, this.session.catName(catId), { fontFamily: FONT, fontSize: '8px', color: '#5c3428', resolution: 4 }).setOrigin(0.5, 1);
    const w = Math.ceil(text.width) + 10;
    const h = Math.ceil(text.height) + 4;
    const g = this.add.graphics();
    g.fillStyle(0xfff4e0, 1).fillRoundedRect(-w / 2, -7 - h, w, h, 5);
    g.lineStyle(1.5, 0xd97890, 1).strokeRoundedRect(-w / 2, -7 - h, w, h, 5);
    g.fillStyle(0xfff4e0, 1).fillTriangle(-4, -7.5, 4, -7.5, 0, -2);
    g.lineStyle(1.5, 0xd97890, 1).lineBetween(-4, -7, 0, -2).lineBetween(4, -7, 0, -2);
    const label = this.add.container(cat.x, cat.y - 30, [g, text]).setDepth(160_000);
    this.catLabel = label;
    const follow = () => label.active && label.setPosition(cat.x, cat.y - 30);
    this.events.on('update', follow);
    this.tweens.add({ targets: label, y: '-=3', yoyo: true, repeat: 9, duration: 250 });
    this.time.delayedCall(CAT_LABEL_MS, () => {
      this.events.off('update', follow);
      if (this.catLabel === label) this.catLabel = undefined;
      this.tweens.add({ targets: label, alpha: 0, duration: 300, onComplete: () => label.destroy() });
    });
    return true;
  }

  private floatHeart(catId: string): void {
    const cat = this.cats.find((c) => c.catId === catId);
    if (!cat) return;
    const heart = this.add
      // Acima do balão do que ele precisa (ração, varinha), para não sumir atrás dele.
      .text(cat.x, cat.y - 50, '♥', { fontFamily: FONT, fontSize: '32px', color: '#d97890', stroke: '#fff4e0', strokeThickness: 6 })
      .setOrigin(0.5)
      .setScale(0.5)
      .setDepth(100_000);
    this.tweens.add({ targets: heart, y: heart.y - 18, alpha: 0, duration: 1200, ease: 'Quad.easeOut', onComplete: () => heart.destroy() });
  }

  /** Varre: vassoura na mão balançando, poeira subindo, brilho no fim; aí a sujeira some. */
  private async sweep(dirtId: string, x: number, y: number): Promise<void> {
    // O balde sai com a mão: sem a varrida.
    if (!this.session.visibleDirt().find((d) => d.id === dirtId)?.byHand) await this.playSweep(x, y);
    const result = this.session.clean(dirtId, this.playerCells());
    if (!result.ok) this.ui.problem(result.reason);
  }

  private doJobPoint(pointId: string): void {
    const result = this.session.doJobPoint(pointId);
    if (!result.ok) this.ui.problem(result.reason);
  }

  /** Pontos de pedido pendentes neste mapa: marcadores (redesenha o mapa), o quadro do ponto (a caixa) ou um "!". */
  private refreshJobPoints(rebuild = false): void {
    if (rebuild) this.buildMap();
    this.refreshArrivalActors();
    this.jobIcons.forEach((i) => i.destroy());
    const ts = this.map.tileSize;
    const pending = this.session.pendingJobPoints();
    // Ponto com marcador no mapa (os caixotes da feira, a mesa de adoção): uma seta pulando em cima mostra que é
    // ali (só o passo da vez fica pendente, então a seta segue a ordem).
    const arrows = pending
      .filter((p) => p.marker)
      .map((p) => {
        const def = this.session.content.catalog.tiles[p.marker!];
        const g = this.add.graphics().setDepth(99_000);
        g.fillStyle(0x3b2a20, 1).fillTriangle(-9, -14, 9, -14, 0, 0);
        g.fillStyle(PICK_TINT, 1).fillTriangle(-6, -12, 6, -12, 0, -3);
        const top = p.at[1] * ts - 4;
        g.setPosition((p.at[0] + (def?.w ?? 1) / 2) * ts, top);
        this.tweens.add({ targets: g, y: top - 6, duration: UPGRADE_BLINK_MS, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        return g as unknown as Phaser.GameObjects.Image;
      });
    const icons = pending
      .filter((p) => !p.marker && !p.quiet)
      .map((p) => {
        if (p.icon) {
          // Caixa para pegar (ícone da folha nova): no chão da célula, do tamanho das caixas do correio na porta.
          const bottom = (p.at[1] + 1) * ts - 2;
          const f = iconFrame(this, p.icon);
          if (f) return this.add.image((p.at[0] + 0.5) * ts, bottom, f.key, f.frame).setScale(PARCEL_PILE_SCALE * f.scale * 2).setOrigin(0.5, 1).setDepth(ySortDepth(bottom));
        }
        if (p.sprite) {
          // Fica no chão da célula, como as caixas do correio.
          const bottom = (p.at[1] + 1) * ts - 2;
          return this.add.image((p.at[0] + 0.5) * ts, bottom, 'emotes', p.sprite).setOrigin(0.5, 1).setDepth(ySortDepth(bottom));
        }
        const icon = this.add.image((p.at[0] + 0.5) * ts, p.at[1] * ts - 2, 'emotes', 'exclamation').setOrigin(0.5, 1).setDepth(99_000);
        this.tweens.add({ targets: icon, y: icon.y - 3, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        return icon;
      });
    this.jobIcons = [...arrows, ...icons];
    if (this.session.content.scripts[this.scripts.currentId() ?? '']?.clearStage) this.hideStageMarks();
    this.refreshCedAlley();
  }

  /**
   * A campanha da CED no beco (core/cedCampaign.ts): os gatos da colônia no lugar de cada um (o que vem chegando na
   * caixa aparece mais perto quanto mais perto de entrar; o que fugiu some até voltar), as caixas de transporte (a com
   * o gato dentro balança; na manhã da soltura, as dos que voltam) e a Fernanda na esquina.
   */
  private refreshCedAlley(): void {
    this.cedActors.forEach((a) => a.destroy());
    this.cedActors = [];
    this.cedCats.forEach((c) => c.destroy());
    this.cedCats.clear();
    const camp = this.session.cedCampaign;
    const c = camp.st;
    if (!c || this.map.id !== camp.cfg.map) return;
    const ts = this.map.tileSize;
    const box = this.session.content.catalog.tiles['vet_caixa_transporte'];
    for (const cat of c.cats) {
      const [sc, sr] = camp.spotAt(cat);
      const boxed = cat.status === 'waiting' || cat.status === 'inside' || (cat.status === 'caught' && c.stage === 'release');
      if (boxed && box) {
        const img = addTileImage(this, sc * ts, sr * ts, box.sheet, frameOf(this.session.content.catalog, box, 0, 0)).setDepth(ySortDepth((sr + 1) * ts - 1));
        this.cedActors.push(img);
        if (cat.status === 'inside') this.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 140, yoyo: true, repeat: -1 });
      }
      const visible = cat.status === 'free' || cat.status === 'released' || (cat.status === 'waiting' && cat.scaredUntil === null);
      if (!visible) continue;
      const rng = createRng(cellHash(sc, sr) ^ 0xced);
      const sprite = new CatSprite(this, `colony:${cat.id}`, cat.def.variant, sc * ts + ts / 2, (sr + 1) * ts - 6, rng, ts, () => this.catWalkGrid());
      sprite.stay(1e9, this.time.now);
      sprite.setDepth(ySortDepth(sprite.y));
      this.cedCats.set(cat.id, sprite);
    }
    const onDuty = c.stage === 'capture' || (c.stage === 'release' && c.releaseTalked);
    if (onDuty && !this.npcs.has('npc.fernanda') && !this.scripts.isRunning()) this.spawnNpc('npc.fernanda', camp.cfg.fernandaAt, 'down');
    // A Camila, da ONG, fica do lado dela (desde o encontro do dia da campanha).
    const partner = camp.cfg.partner;
    if (partner && onDuty && !this.npcs.has(partner.npc) && !this.scripts.isRunning()) this.spawnNpc(partner.npc, partner.at, 'down');
  }

  /** O gato que vem chegando na caixa: de longe (à direita) até a caixa, pela espera que já passou. */
  private updateCedCats(): void {
    if (this.cedCats.size === 0) return;
    const camp = this.session.cedCampaign;
    const ts = this.map.tileSize;
    for (const [id, sprite] of this.cedCats) {
      const cat = camp.cat(id);
      if (!cat || cat.status !== 'waiting') continue;
      const [sc, sr] = camp.spotAt(cat);
      const away = 3 * (1 - Math.min(1, cat.progress / Math.max(1, cat.need)));
      sprite.setPosition(Math.min(this.map.cols - 0.5, sc + 0.5 + away) * ts, (sr + 1) * ts - 6);
      sprite.setFlipX(true).setDepth(ySortDepth(sprite.y));
    }
  }

  /**
   * Chegada de gato no mapa: quem espera no lugar do encontro (o gato; no vizinho_traz, o vizinho ao lado), as pegadas
   * (pegadas: só as que a neve ainda não cobriu; o gato escondido só aparece de perto) e o gato do café que guia
   * (gato_leva: anda pelo caminho esperando por ela; no fim, o gato novo).
   */
  private refreshArrivalActors(): void {
    this.arrivalActors.forEach((a) => a.destroy());
    this.arrivalActors = [];
    this.arrivalHidden = null;
    this.arrivalGuide = null;
    this.arrivalTrailKey = null;
    const a = this.session.arrivals.active();
    const step = this.session.arrivals.currentStep();
    const ts = this.map.tileSize;
    if (!a || !step || a.def.place.map !== this.map.id) return;
    const who = actorsOf(a.def);
    const sitCat = (catId: string | undefined, [c, r]: [number, number], lift = 0, pose: 'sit' | 'sleep' = 'sit') => {
      const variant = catId ? this.session.catLook(catId) : undefined;
      if (!variant || !this.textures.exists(catTexture(variant))) return null;
      CatSprite.createAnimations(this, variant);
      const feet = (r + 1) * ts - 4 - lift;
      const cat = this.add.sprite((c + 0.5) * ts + (a.def.place.dx ?? 0), feet, catTexture(variant), 0).setOrigin(0.5, 28 / 32).setScale(catScale(variant)).setDepth(ySortDepth(feet));
      cat.play(`${catTexture(variant)}-${pose}`);
      // Em cima de um móvel (o banco): na frente dele.
      if (lift > 0) cat.setDepth(ySortDepth((r + 1) * ts) + 2).setData('lifted', true);
      this.arrivalActors.push(cat);
      return cat;
    };
    const at = a.def.place.at;
    // Gato carteiro: aparece no horário, cada dia uma célula mais perto (some depois de comer).
    const feed = 'feed' in step ? this.session.arrivals.feedSpot() : null;
    if (feed) sitCat(a.catId, feed);
    this.arrivalFeedKey = feed ? feed.join(',') : '';
    // Etapa de mini game (e as dicas antes dela): o gato fica no lugar (preso no alto do poste: place.lift).
    if (('minigame' in step || 'ask' in step) && at && who.cat) sitCat(a.catId, at, a.def.place.lift ?? 0, a.def.place.pose);
    // Dicas: os vizinhos em volta, olhando para cima.
    if ('ask' in step && at) {
      step.ask.forEach((o, i) => {
        const npc = this.session.content.npcs[o.npc];
        if (!npc) return;
        const sprite = new NpcSprite(this, npc, (at[0] - 1 + i * 1.5) * ts, (at[1] + 1) * ts + 6, ts);
        sprite.face('up');
        this.arrivalActors.push(sprite);
      });
    }
    if ('meet' in step && at) {
      if (who.parcel) {
        // A caixa que mia (o quadro da caixa de entrega dos balões).
        const bottom = (at[1] + 1) * ts - 2;
        this.arrivalActors.push(this.parcelImage(PARCEL_PILE_SCALE).setPosition((at[0] + 0.5) * ts, bottom).setDepth(ySortDepth(bottom)));
      }
      if (who.trail) {
        // As pegadas (ph_footprints: a arte do PixelLab, provisorios/obj_2, troca o desenho por código pelo nome).
        const def = this.session.content.catalog.tiles['ph_footprints'];
        if (def) for (const [c, r] of this.session.arrivals.trailNow()) this.arrivalActors.push(addTileImage(this, c * ts, r * ts, def.sheet, frameOf(this.session.content.catalog, def)).setDepth(1));
        this.arrivalTrailKey = this.session.arrivals.trailNow().length;
      }
      if (who.cat) {
        const cat = sitCat(a.catId, at, a.def.place.lift ?? 0, a.def.place.pose);
        if (cat && who.hidden) {
          cat.setVisible(false);
          this.arrivalHidden = cat;
        }
      }
      const npc = who.npc ? this.session.content.npcs[who.npc] : undefined;
      if (npc) {
        const sprite = new NpcSprite(this, npc, (at[0] - 0.5) * ts, (at[1] + 1) * ts, ts);
        sprite.face('right');
        this.arrivalActors.push(sprite);
      }
      if (who.leader) sitCat(a.leaderId, at);
    }
    const route = a.def.place.route;
    if ('lead' in step && route && route.length > 0) {
      sitCat(a.catId, route[route.length - 1]!); // o gato novo espera no fim do caminho
      const guide = sitCat(a.leaderId, at ?? route[0]!);
      if (guide) this.arrivalGuide = { sprite: guide, next: 0, variant: this.session.catLook(a.leaderId!)! };
    }
  }

  /** A cada quadro: o gato escondido aparece de perto; o guia anda pelo caminho esperando por ela; a neve cobre as pegadas. */
  private updateArrivalActors(delta: number): void {
    const ts = this.map.tileSize;
    if (this.arrivalHidden) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.arrivalHidden.x, this.arrivalHidden.y);
      this.arrivalHidden.setVisible(d < ARRIVAL_REVEAL_CELLS * ts);
    }
    if (this.arrivalTrailKey !== null && this.session.arrivals.trailNow().length !== this.arrivalTrailKey) this.refreshArrivalActors();
    // Gato carteiro: chegou ou passou o horário (ou ele comeu): redesenha.
    const feed = this.session.arrivals.feedSpot();
    if ((feed ? feed.join(',') : '') !== this.arrivalFeedKey) this.refreshJobPoints();
    const g = this.arrivalGuide;
    const route = this.session.arrivals.active()?.def.place.route;
    if (!g || !route || g.next >= route.length) return;
    // Ficou para trás (longe e mais longe do destino que o guia): o guia senta e espera. Se ela foi na frente, ele segue.
    const [ec, er] = route[route.length - 1]!;
    const toEnd = (x: number, y: number) => Phaser.Math.Distance.Between(x, y, (ec + 0.5) * ts, (er + 1) * ts - 4);
    const far =
      Phaser.Math.Distance.Between(this.player.x, this.player.y, g.sprite.x, g.sprite.y) > ARRIVAL_GUIDE_WAIT_CELLS * ts &&
      toEnd(this.player.x, this.player.y) > toEnd(g.sprite.x, g.sprite.y);
    const tex = catTexture(g.variant);
    if (far) {
      g.sprite.play(`${tex}-sit`, true);
      return;
    }
    const [c, r] = route[g.next]!;
    const tx = (c + 0.5) * ts;
    const ty = (r + 1) * ts - 4;
    const step = (ARRIVAL_GUIDE_SPEED * delta) / 1000;
    const dx = tx - g.sprite.x;
    const dy = ty - g.sprite.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= step) {
      g.sprite.setPosition(tx, ty);
      g.next++;
      if (g.next >= route.length) g.sprite.play(`${tex}-sit`, true);
    } else {
      g.sprite.setPosition(g.sprite.x + (dx / dist) * step, g.sprite.y + (dy / dist) * step);
      g.sprite.play(catWalkKey(this, g.variant, dx, dy), true);
    }
    g.sprite.setDepth(ySortDepth(g.sprite.y));
  }

  // ---------- Atendimento ----------

  /**
   * Tigela ou caixa de areia ao alcance. Com as duas perto (lado a lado), vale a que está bem na frente dela; senão, a
   * mais perto da célula da frente (como os equipamentos do café: stationInReach).
   */
  private stationForHand(feet: readonly Cell[], target?: Cell): { bowl?: string; box?: string } {
    const bowl = this.session.bowlNear(feet, target);
    const box = this.session.litterNear(feet, target);
    if (!bowl || !box) return bowl ? { bowl } : box ? { box } : {};
    const [fc, fr] = this.facingCell();
    const { tiles } = this.session.content.catalog;
    const dist = (uid: string) => {
      const p = this.session.state.placed.find((x) => x.uid === uid)!;
      const def = tiles[this.session.content.items[p.item]?.tile ?? ''];
      const cells: Cell[] = def ? cellsOf(p.at, def) : [p.at];
      return Math.min(...cells.map(([c, r]) => Math.abs(c - fc) + Math.abs(r - fr)));
    };
    return dist(box) < dist(bowl) ? { box } : { bowl };
  }


  /** Perto do Tião trabalhando (ou clicou nele): ele diz quantos dias faltam (hoje, amanhã ou N dias). */
  private talkToBuilder(target?: Cell): boolean {
    const b = this.session.builderNear(this.playerCells(), target);
    if (!b) return false;
    const t = uiText.construction;
    const work = workName(b.job);
    const text = b.daysLeft === 0 ? t.talkToday : b.daysLeft === 1 ? t.talkTomorrow : t.talkDays.replace('{n}', daysText(b.daysLeft));
    const npc = this.session.content.construction.npc;
    // A conversa do dia vale corações com o Tião (uma vez por dia).
    const points = this.session.noteFriendChat(npc);
    if (points) {
      const at = this.session.builderAt(this.session.location())!.at;
      this.floatHearts((at[0] + 0.5) * this.map.tileSize, (at[1] - 1.2) * this.map.tileSize, points);
    }
    // Convidou hoje: o convite, a resposta e a pista (depois do que ele diz da obra).
    const invite = this.session.inviteTalk(npc);
    void this.ui.npcSay(npc, text.replace('{work}', work)).then(async () => {
      await this.friendRewardTalk(npc);
      const wait = this.session.inviteWait(npc);
      if (wait) await this.ui.playerSay(wait);
      if (!invite) return;
      await this.ui.playerSay(fillNames(this.session, invite.ask));
      await this.ui.npcSay(npc, fillNames(this.session, invite.yes));
      if (invite.hint) await this.ui.npcSay(npc, fillNames(this.session, invite.hint));
    });
    return true;
  }

  /** Célula na frente dela (para soltar o que está nas mãos). */
  private facingCell(): Cell {
    const [c, r] = this.feetCell();
    const d = this.player.facingDirection();
    return d === 'up' ? [c, r - 1] : d === 'down' ? [c, r + 1] : d === 'left' ? [c - 1, r] : [c + 1, r];
  }

  /** E ou clique no café: entregar, lavar, dar ao gato, preparar/pegar no equipamento, pegar ou soltar. */
  private serviceInteract(target?: Cell): boolean {
    const plan = this.servicePlan(target);
    if (!plan?.run()) return false;
    this.faceStation(plan);
    return true;
  }

  /** Usou uma máquina, um utensílio, a pia, a despensa, o balcão ou a vitrine: ela fica de costas, virada para eles. */
  private faceStation(plan: EPlan): void {
    if (plan.hint && STATION_HINTS.has(plan.hint.kind)) this.player.face('up');
  }

  /** O clique no atendimento: o primeiro do que vale na célula clicada (a ordem da lista). */
  private servicePlan(target?: Cell): EPlan | null {
    return this.serviceCandidates(target)[0]?.value ?? null;
  }

  /**
   * O atendimento do café ao alcance (`target`: só o clicado), com as células e o tipo de cada coisa: entregar ao
   * cliente, pia, lava-louças, despensa, caixa pet, o que está nas mãos, equipamento, vitrine, pegar e soltar. No E,
   * quem decide é pickETarget (o que está na frente dela); no clique, vale a ordem desta lista.
   */
  private serviceCandidates(target?: Cell): ECandidate<EPlan>[] {
    const out: ECandidate<EPlan>[] = [];
    const sv = this.session.service;
    const st = this.session.state;
    const feet = this.playerCells();
    const report = (r: { ok: true } | { ok: false; reason: string }) => {
      if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
      return true;
    };
    // Sem dica (o conserto já a caminho, a vitrine vazia): só explica, e perde de qualquer ação de verdade (soltar no balcão não).
    const add = (cells: readonly Cell[], tier: number, hint: EPlan['hint'], run: () => boolean, sticky = false) => {
      out.push({ cells, tier, sticky, weak: !hint && !sticky && tier !== E_TIER.putDown, value: { hint, run } });
    };
    const placedAt = (uid: string) => st.placed.find((p) => p.uid === uid)!.at;
    // Só quem já chegou ao lugar (sentado na cadeira): andando até a mesa, ainda não dá para atender.
    const seated = <C extends { id: string }>(c: C | undefined): C | undefined => (c && this.customerViews.get(c.id)?.arrived !== false ? c : undefined);
    const customer = seated(sv.customerToServe(feet, target));
    // Com o pedido na mão e o cliente ao alcance, entregar vence tudo em volta.
    if (customer) add([customer.spot], E_TIER.service, this.hintCell(customer.spot, sv.wrongFor(customer) ? 'customer_wrong' : 'customer'), () => report(sv.serve(customer.id)), true);
    // Só a massa (semipronto) na mão, perto de quem espera: o E no cliente avisa que ainda não está pronto.
    const waiting = !customer && !target && st.hands.some((h) => h.kind === 'wip') ? seated(sv.waitingCustomerNear(feet)) : undefined;
    // Não é "só explica" (weak): virada para o cliente, o aviso vence soltar a massa na mesa dele.
    if (waiting) out.push({ cells: [waiting.spot], tier: E_TIER.service, value: { hint: null, run: () => report(sv.serve(waiting.id)) } });
    // Pia: com louça suja na mão, deixa lá; com as mãos livres e louça na pia, começa a lavar.
    const sink = sv.sinkCell();
    if (sv.sinkNear(feet) && (!target || (target[0] === sink[0] && target[1] === sink[1]))) {
      const act = sv.sinkAction();
      // A louça na pia sobre o que cabe nela (3/6).
      const sinkHint = { ...this.hintCell(sink, 'sink')!, count: `${sv.sinkLoad()}/${sv.sinkCapacity()}` };
      if (act === 'deposit') add([sink], E_TIER.service, sinkHint, () => report(sv.depositDirty()));
      else if (act === 'wash') add([sink], E_TIER.service, sinkHint, () => report(this.withPose(sv.startWash(), 'wash')));
      else if (act === 'resume') add([sink], E_TIER.service, sinkHint, () => report(this.withPose(sv.resumeWash(), 'wash')));
    }
    // Lava-louças: com louça suja na mão, põe lá; com as mãos livres e louça dentro, liga.
    const washer = sv.washerNear(feet, target);
    if (washer && sv.isBroken(washer) && st.hands.length === 0) add(this.placedCells(washer), E_TIER.service, sv.isRepairing(washer) ? null : this.hintCell(placedAt(washer), 'repair'), () => this.askRepair(washer));
    else if (washer) {
      const act = sv.washerAction(washer);
      // A louça dentro sobre o que cabe (5/12), como na pia.
      const washerHint = { ...this.hintCell(placedAt(washer), 'washer')!, count: `${sv.washerLoad(washer)}/${sv.washerCapacity(washer)}` };
      if (act === 'deposit') add(this.placedCells(washer), E_TIER.service, washerHint, () => report(sv.depositInWasher(washer)));
      else if (act === 'wash') add(this.placedCells(washer), E_TIER.service, washerHint, () => report(this.withPose(sv.startWasher(washer), 'operate')));
    }
    // Armário da cozinha, de mãos livres: abre a despensa (o armário ocupa a célula da frente e a de cima).
    const pantry = sv.pantryCell();
    const onPantry = !target || (target[0] === pantry[0] && (target[1] === pantry[1] || target[1] === pantry[1] - 1));
    // O equipamento ou a janela bem na frente dela ganham da despensa do lado: quem decide é pickETarget, pela frente.
    if (st.hands.length === 0 && sv.pantryNear(feet) && onPantry) {
      add([pantry, [pantry[0], pantry[1] - 1]], E_TIER.service, this.hintCell(pantry, 'pantry'), () => {
        this.ui.openPantry();
        return true;
      });
    }
    // Caixa pet, de mãos livres: abre a mochila com o baú dela (equipamento bem na frente ganha, como na despensa).
    const petBox = st.hands.length === 0 ? this.session.storageNear(feet, target) : undefined;
    if (petBox) {
      add(this.placedCells(petBox), E_TIER.service, this.hintCell(placedAt(petBox), 'pet_box'), () => {
        this.ui.openPetBox(petBox);
        return true;
      });
    }
    // Saco pesado: no café, vai para o estoque.
    if (st.hands.some((h) => h.kind === 'heavy')) {
      add([], 0, null, () => report(sv.storeHeavy()), true);
      return out;
    }
    // Gato no colo: põe no chão, na frente dela.
    const carried = sv.carriedCat();
    // Gato no colo (ou na caixinha): o E é pôr no chão, antes de tudo.
    if (carried && this.session.catBoxed(carried)) return [...out, { cells: [], tier: 0, sticky: true, value: { hint: null, run: () => this.putDownBoxedCat(carried, target) } }];
    // Doença que passa, já diagnosticada: ela escolhe isolar (antes da consulta, ela não sabe o que é).
    if (carried && this.session.catKnownContagious(carried)) return [...out, { cells: [], tier: 0, sticky: true, value: { hint: null, run: () => this.putDownSickCat(carried, target) } }];
    if (carried) {
      add([], 0, null, () => {
        const r = sv.putDownCat();
        if (r.ok) this.dropCat(carried, this.facingCell());
        return report(r);
      }, true);
      return out;
    }
    const near = (at: Cell) => feet.some((f) => Math.max(Math.abs(f[0] - at[0]), Math.abs(f[1] - at[1])) <= 1);
    if (st.hands.some((h) => h.kind === 'item') && !target) {
      const cat = this.cats.find((c) => c.visible && near(c.cell()));
      if (cat) add([cat.cell()], E_TIER.service, this.hintCat(cat, 'cat_treat'), () => report(sv.giveToCat(cat.catId)));
    }
    // Equipamento ao alcance: pegar o que está pronto ou começar o preparo.
    const station = this.stationInReach(feet, target);
    // Todos os equipamentos ao alcance são candidatos (o da frente dela vence em pickETarget); no clique, o clicado.
    for (const station of this.stationsInReach(feet, target)) {
      if (sv.isBroken(station.uid)) {
        add(station.cells, E_TIER.service, sv.isRepairing(station.uid) ? null : this.hintCell(station.at, 'repair'), () => this.askRepair(station.uid));
        continue;
      }
      const equipment = sv.equipmentOf(station.uid);
      const bringsWip = st.hands.some((h) => h.kind === 'wip' && sv.recipe(h.recipe)?.steps[h.step]?.equipment === equipment);
      // Algo pronto em cima (para pegar) ou trabalho para ele: um pouco antes dos outros equipamentos do lado.
      const busy = sv.stationHasWork(station.uid) ? -1 : 0;
      // Trabalhando (a barra em cima dele): sem dica até ficar pronto; o E ali só avisa que está ocupado.
      if (sv.prepProgress(station.uid) !== undefined) add(station.cells, E_TIER.service, null, () => this.prepareAt(station.uid, equipment));
      else if (sv.surfaceAt(station.at) && st.hands.length < sv.handsCapacity()) add(station.cells, E_TIER.service + busy, this.hintCell(station.at, 'station'), () => report(sv.pickUp(station.at)));
      else if (st.hands.length === 0 || bringsWip) add(station.cells, E_TIER.service + busy, this.hintCell(station.at, 'station'), () => this.prepareAt(station.uid, equipment));
    }
    // Vitrine ao alcance com um doce (ou o bolo inteiro) na mão: guarda.
    const display = this.displayInReach(feet, target);
    if (display && st.hands.some((h) => sv.storable(h))) add(this.placedCells(display.uid), E_TIER.service, this.hintCell(placedAt(display.uid), 'display'), () => report(sv.storeInDisplay(display.uid)));
    // Pegar de uma superfície (a clicada ou a mais perto).
    const surface = target ? sv.surfaceAt(target) : st.surfaces.find((x) => near(x.at));
    // A assadeira (ou o bolo inteiro) num balcão ou mesa, fora do forno: serve dali, uma porção por vez. Com vitrine no
    // café, ela escolhe: tirar uma porção ou levar a assadeira (para a vitrine). Em cima do forno, pega inteira.
    const onStation = !!surface && sv.allStations().some((x) => x.at[0] === surface.at[0] && x.at[1] === surface.at[1]);
    if (surface && near(surface.at) && surface.item.kind === 'cake' && !onStation && st.hands.length < sv.handsCapacity()) {
      const at = surface.at;
      add([at], E_TIER.service, this.hintCell(at, 'surface'), () => {
        if (sv.displaysPlaced().length === 0 || st.hands.length > 0) return report(sv.takeFromCake(at));
        const t = uiText.service;
        void this.ui.choose(t.cakeAsk, [t.cakeTake, t.cakeCarry, t.extraCancel]).then((i) => {
          if (i === 0) report(sv.takeFromCake(at));
          else if (i === 1) report(sv.pickUp(at));
        });
        return true;
      });
    } else if (surface && near(surface.at) && st.hands.length < sv.handsCapacity()) {
      // Pegar é na hora: a louça vai direto para a mão ou a bandeja (sem pose de ação).
      // Com a bandeja: quanto já tem nela sobre o que cabe (2/6).
      const pickHint = st.tray ? { ...this.hintCell(surface.at, 'surface')!, count: `${st.hands.length}/${sv.handsCapacity()}` } : this.hintCell(surface.at, 'surface');
      add([surface.at], E_TIER.service, pickHint, () => report(sv.pickUp(surface.at)));
    }
    // Vitrine com as mãos livres: escolhe o que tirar (do bolo inteiro, sai uma fatia).
    else if (display && st.hands.length < sv.handsCapacity()) {
      const hint = sv.displayStock(display.uid).length > 0 ? this.hintCell(placedAt(display.uid), 'display') : null;
      add(this.placedCells(display.uid), E_TIER.service, hint, () => {
        const stock = sv.displayStock(display.uid);
        if (stock.length === 0) return report({ ok: false, reason: 'display_empty' });
        // Como a barra: cada espaço com o ícone da porção e quantas sobram; tocar tira uma para a mão.
        const recipes = this.session.content.recipes;
        const slots = this.session.content.items[st.placed.find((p) => p.uid === display.uid)?.item ?? '']?.display?.slots ?? stock.length;
        const view = stock.map((d) => ({ icon: recipes[d.recipe]?.icon, name: (recipes[d.recipe]?.name ?? d.recipe) + (d.quality === 'premium' ? ` ${uiText.service.premium}` : ''), portions: d.portions, premium: d.quality === 'premium' }));
        void this.ui.chooseDisplay(uiText.service.displayAsk, slots, view).then((i) => {
          if (i >= 0 && i < stock.length) report(sv.takeFromDisplay(display.uid, i));
        });
        return true;
      });
    }
    // Soltar: na célula clicada (até no chão) ou, com o E, num balcão, mesa ou equipamento na frente. Louça (xícara, prato,
    // suja ou com pedido) o E solta também no chão livre da frente: com a pia cheia e sem mesa livre, dá para largar.
    if (st.hands.length > 0) {
      const at = target ?? this.facingCell();
      const last = st.hands[st.hands.length - 1]!;
      const floor = !!target || last.kind === 'drink' || last.kind === 'dirty';
      if (sv.canPutDown(at, feet, floor)) add([at], E_TIER.putDown, this.hintCell(at, 'put_down'), () => report(sv.putDown(at, feet, floor)));
    }
    return out;
  }

  /** Preparar no equipamento: ela escolhe qual receita (as que dá para fazer ali agora); massa na mão continua direto. */
  private prepareAt(uid: string, equipment: string | undefined): boolean {
    const sv = this.session.service;
    const report = (r: { ok: true } | { ok: false; reason: string }) => {
      if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
      return true;
    };
    const pose = equipment === 'stove' ? 'stir' : 'operate';
    // Massa da etapa anterior na mão: continua direto.
    if (sv.carriesDoughFor(uid)) return report(this.withPose(sv.prepare(uid), pose));
    // Ela escolhe a receita: as que dá para fazer aqui agora (do cardápio e o especial do dia). Uma só: já começa.
    // Com fornada ainda na vitrine, sempre pergunta (e mostra quantas tem), para não fazer outra sem querer.
    const options = sv.prepareOptions(uid);
    const stocked = (id: string) => sv.displayPortions(id);
    if (options.length === 0) return report(this.withPose(sv.prepare(uid), pose));
    if (options.length === 1 && stocked(options[0]!) === 0) return report(this.withPose(sv.prepare(uid, options[0]), pose));
    const names = options.map((id) => {
      // Bolo, torta, panetone: ela faz o inteiro (as fatias são as porções); o nome é o dele.
      const r = this.session.content.recipes[id];
      const name = (r?.batch?.whole ? r.batch.name : r?.name) ?? id;
      return stocked(id) > 0 ? (r?.batch?.whole ? uiText.service.extraInDisplayWhole : uiText.service.extraInDisplay).replace('{name}', name).replace('{n}', String(stocked(id))) : name;
    });
    void this.ui.choose(uiText.service.extraAsk, [...names, uiText.service.extraCancel]).then((i) => {
      if (i < options.length) report(this.withPose(sv.prepare(uid, options[i]), pose));
    });
    return true;
  }

  /** Vitrine ao alcance dos pés (`target`: só a clicada), ou undefined. */
  private displayInReach(feet: readonly Cell[], target?: Cell): { uid: string } | undefined {
    const c = this.session.content;
    for (const p of this.session.service.displaysPlaced()) {
      const def = c.catalog.tiles[c.items[p.item]?.tile ?? ''];
      const cells: Cell[] = def ? cellsOf(p.at, def) : [p.at];
      const hit = target
        ? cells.some(([x, y]) => x === target[0] && y === target[1])
        : cells.some(([x, y]) => feet.some((f) => Math.max(Math.abs(f[0] - x), Math.abs(f[1] - y)) <= 1));
      if (hit) return p;
    }
    return undefined;
  }


  /**
   * Equipamento ao alcance dos pés (`target`: só o clicado). Com vários (cafeteira e bule lado a lado): o que está
   * bem na frente dela; senão, o que tem trabalho (pronto para pegar, massa para ele, cliente esperando); senão, o
   * mais perto da célula da frente.
   */
  /** Todos os equipamentos ao alcance dos pés (`target`: só o clicado). */
  private stationsInReach(feet: readonly Cell[], target?: Cell): { uid: string; at: Cell; cells: Cell[] }[] {
    const near = (at: Cell) => feet.some((f) => Math.max(Math.abs(f[0] - at[0]), Math.abs(f[1] - at[1])) <= 1);
    return this.session.service.allStations().filter((s) => s.cells.some((c) => near(c) && (!target || (c[0] === target[0] && c[1] === target[1]))));
  }

  private stationInReach(feet: readonly Cell[], target?: Cell): { uid: string; at: Cell; cells: Cell[] } | undefined {
    const sv = this.session.service;
    const all = this.stationsInReach(feet, target);
    if (all.length <= 1) return all[0];
    // Bem na frente dela: esse (faz o pedido ou diz por que não dá), mesmo que o do lado tenha algo pronto.
    const [fc, fr] = this.facingCell();
    const ahead = all.find((s) => s.cells.some(([c, r]) => c === fc && r === fr));
    if (ahead) return ahead;
    const busy = all.find((s) => sv.stationHasWork(s.uid));
    if (busy) return busy;
    const dist = (s: { cells: Cell[] }) => Math.min(...s.cells.map(([c, r]) => Math.abs(c - fc) + Math.abs(r - fr)));
    return [...all].sort((a, b) => dist(a) - dist(b))[0];
  }

  /** Deu certo: ela faz a pose da ação por um instante (data/character.json, actionMs). */
  private withPose<R extends { ok: boolean }>(result: R, pose: Pose): R {
    if (result.ok) void this.player.playAction(pose, this.session.content.character.poses[pose].actionMs ?? 800);
    return result;
  }

  /** Quanto um móvel posicionado foi desenhado para cima (equipamento em cima do balcão). */
  private liftOf(uid: string): number {
    return this.map.sprites.find((s) => s.dy && this.session.state.placed.some((p) => p.uid === uid && p.at[0] === s.col && p.at[1] === s.row))?.dy ?? 0;
  }

  /** Itens deixados no café (bebidas prontas, louça suja) como ícones nas células. */
  private refreshSurfaces(): void {
    this.surfaceIcons.forEach((i) => i.destroy());
    this.surfaceIcons = [];
    if (!this.session.atHome()) return;
    const ts = this.map.tileSize;
    if (!this.anims.exists('ready-pulse')) {
      this.anims.create({ key: 'ready-pulse', frames: serviceArt.readyMarker.map((_, i) => ({ key: `ready_${i}` })), frameRate: 3, repeat: -1 });
    }
    // O pedido que o robô garçom está levando sai do balcão (no núcleo ele só sai quando entrega).
    const carrying = this.session.service.waiterCarrying();
    for (const s of this.session.state.surfaces) {
      if (carrying && s.at[0] === carrying[0] && s.at[1] === carrying[1] && s.item.kind === 'drink') continue;
      // Em cima do móvel da célula (balcão, mesa, mesa alta): no meio do tampo, a altura dele (item.topLift ou
      // counterLift) mais world.surfaceDepth para dentro (antes ficava na borda da frente). Em cima de um equipamento (a
      // cafeteira no balcão): na frente dele, como antes. Solta no chão (o E na frente, sem móvel): no piso, sem subir.
      const base = (s.at[1] + 1) * ts;
      const world = this.session.content.world;
      const items = this.session.content.items;
      const lift = world.counterLift ?? 0;
      const here = this.session.placedAllAt(s.at);
      const host = here.find((x) => !items[x.item]?.placeOn);
      const onEquipment = here.some((x) => items[x.item]?.placeOn);
      const higher = Math.max(0, ...here.map((x) => (items[x.item]?.topLift ?? 0) - lift));
      const y = this.session.service.onFloor(s.at)
        ? base - 4
        : onEquipment || !host
        ? base - 12 - higher
        : base - this.surfaceY(host, s.at);
      // No móvel de duas linhas (a mesa 2x2), a louça da linha de cima fica na frente do tampo: a profundidade é a da base dele.
      const hostDef = host ? this.session.content.catalog.tiles[items[host.item]?.tile ?? ''] : undefined;
      const front = host && hostDef && !onEquipment ? Math.max(base, (host.at[1] + hostDef.h) * ts) : base;
      const dx = host && !onEquipment && !this.session.service.onFloor(s.at) ? items[host.item]?.surfaceX ?? 0 : 0;
      // Pronto para pegar (pedido ou massa): o tracejado pulsa embaixo da louça, onde ela estiver (tampo ou chão). Na
      // arte (32 x 32), a oval fica no alto da imagem (centro na linha 6): o centro vai um pouco acima da base da louça.
      if (s.item.kind === 'drink' || s.item.kind === 'wip') {
        const marker = this.add.sprite((s.at[0] + 0.5) * ts + dx, y - 5, 'ready_0').setOrigin(0.5, 6 / 32).setDepth(ySortDepth(front) + 4);
        marker.play('ready-pulse');
        this.surfaceIcons.push(marker as unknown as Phaser.GameObjects.Image);
      }
      const img = this.handItemImage(s.item);
      if (!img) continue;
      img.setPosition((s.at[0] + 0.5) * ts + dx, y).setOrigin(0.5, 1).setScale((s.item.kind === 'item' ? 0.6 : 1) * ((img.getData('iconScale') as number | undefined) ?? 1)).setDepth(ySortDepth(front) + 5);
      this.surfaceIcons.push(img);
    }
  }

  /** A que altura fica a base da louça solta no tampo deste móvel, nesta célula (item.surfaceY, por linha do tile). */
  private surfaceY(host: { item: string; at: Cell }, at: Cell): number {
    const def = this.session.content.items[host.item];
    const w = this.session.content.world;
    const y = def?.surfaceY;
    if (Array.isArray(y)) return y[Math.max(0, Math.min(y.length - 1, at[1] - host.at[1]))] ?? 0;
    return y ?? (def?.topLift ?? w.counterLift ?? 0) + (w.surfaceDepth ?? 0);
  }

  /** Imagem do que está na mão (bebida: ícone da receita; louça suja: ícone apagado; item: ícone do item). */
  private handItemImage(item: HandItem): Phaser.GameObjects.Image | undefined {
    const c = this.session.content;
    // Pedido pronto (o ícone da receita, o mesmo do balão) e louça suja (ícone da louça): arte nova, no tamanho da louça.
    if (item.kind === 'drink' || item.kind === 'dirty') {
      const di = serviceArt.dishIcons;
      const f = iconFrame(this, item.kind === 'drink' ? c.recipes[item.recipe]?.icon ?? '' : di.dirty[item.vessel] ?? '');
      if (f) return this.add.image(0, 0, f.key, f.frame).setData('iconScale', f.scale * di.scale);
    }
    if (item.kind === 'cat') return undefined; // o gato no colo é desenhado à parte (animado)
    const icon =
      item.kind === 'wip' ? (c.recipes[item.recipe]?.wipIcon ?? c.recipes[item.recipe]?.icon)
      : item.kind === 'cake' ? c.recipes[item.recipe]?.batch?.icon
      : item.kind === 'item' || item.kind === 'heavy' ? c.items[item.item]?.icon
      : undefined;
    const f = icon ? iconFrame(this, icon) : undefined;
    if (!f) return undefined;
    const img = this.add.image(0, 0, f.key, f.frame).setData('iconScale', f.scale);
    // Sem a arte do semipronto (o bowl), a massa é o pronto mais claro.
    if (item.kind === 'wip' && !c.recipes[item.recipe]?.wipIcon) img.setTint(0xf2dcb8);
    return img;
  }

  /** Tamanho do objeto na mão (petisco e massa pequenos; saco grande). */
  private handScale(item: HandItem | undefined): number {
    if (!item) return 1;
    // O bolo (ou a torta) inteiro na mão: menor que o tamanho cheio (ocupava a célula toda e cobria a personagem).
    return item.kind === 'heavy' ? 0.85 : item.kind === 'cake' ? 0.75 : item.kind === 'wip' ? 0.7 : item.kind === 'item' ? 0.55 : 1;
  }

  /** Pega o gato que estiver ao lado (mãos livres). */
  /** E perto de um sofá ou cadeira do café: senta e se recompõe (levanta ao andar, com E de novo ou ao encher). */
  private tryRest(target?: Cell): boolean {
    if (this.session.resting()) {
      this.session.stopRest();
      return true;
    }
    const uid = this.session.seatNear(this.playerCells(), target, 1, this.feetRect());
    if (!uid) return false;
    // Banco: num lugar livre (sem ninguém nem gato), o mais perto dela.
    const seat = this.session.seat(uid)!;
    const spot = this.freeSpot(seat);
    if (!spot) {
      this.ui.problem('seat_taken');
      return true;
    }
    this.restSpot = spot;
    const r = this.session.startRest(uid);
    if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
    return true;
  }

  /** O lugar do banco em que ela sentou (px do mundo: o meio dos pés). */
  private restSpot: { x: number; y: number } | null = null;

  private freeSpot(seat: Seat): { x: number; y: number } | null {
    const ts = this.map.tileSize;
    const x0 = seat.at[0] * ts + seat.nudge[0];
    const y0 = seat.at[1] * ts + seat.nudge[1];
    const spots = (seat.def.spots ?? [[(seat.w * ts) / 2, seat.h * ts + seat.def.feet]]).map(([x, y]) => ({ x: x0 + x!, y: y0 + y! }));
    if (!seat.bench) return this.nearestSpot(spots);
    const others = [...this.npcs.values(), ...this.cats, ...this.arrivalActors.filter((a) => a instanceof Phaser.GameObjects.Sprite)].filter((o) => o.active && o.visible);
    return this.nearestSpot(spots.filter((s) => !others.some((o) => Math.abs(o.x - s.x) < 14 && Math.abs(o.y - s.y) < 24)));
  }

  /** O lugar de cada figurante sentado, para a turma inteira de uma vez (o lugar em que ela está fica de fora). */
  private benchSeats(layout: NonNullable<ReturnType<GameSession['ambientPeople']>>): Map<string, BenchSpot> {
    const ts = this.map.tileSize;
    const benches = this.session.benches().filter((b) => b.def.facing === 'down').map((b) => {
      const [x0, y0] = [b.at[0] * ts + b.nudge[0], b.at[1] * ts + b.nudge[1]];
      return (b.def.spots ?? []).map(([x, y]) => ({ x: x0 + x, y: y0 + y, base: y0 + b.h * ts })).filter((s) => !this.playerSitsAt(s));
    });
    const sitters = layout.spots.filter((s) => s.pose === 'sit').map((s) => ({ id: s.npc, at: s.at }));
    return assignBenchSpots(sitters, benches, ts);
  }

  /** Senta um figurante no lugar dele: a dobra do joelho na beirada da madeira, desenhado na frente do banco. */
  private sitNpc(npc: NpcSprite, facing: Facing, seat: BenchSpot): void {
    if (!npc.sit(facing)) return;
    npc.setPosition(seat.x, seat.y - NPC_KNEE);
    npc.setDepth(ySortDepth(seat.base) + 1);
  }

  private nearestSpot(spots: { x: number; y: number }[]): { x: number; y: number } | null {
    const far = (s: { x: number; y: number }) => Math.hypot(s.x - this.player.x, s.y - this.player.y);
    return [...spots].sort((a, b) => far(a) - far(b))[0] ?? null;
  }

  /** Ela está sentada (ou sentando) neste lugar do banco? */
  private playerSitsAt(spot: { x: number; y: number }): boolean {
    return this.session.resting() !== null && Math.abs(this.player.x - spot.x) < 14 && Math.abs(this.player.y - spot.y) < 24;
  }

  /** T com um café pronto na mão: ela toma (a xícara fica suja na mão). Um por hora do jogo. */
  private tryDrinkCoffee(): void {
    const eat = !this.session.holdingCoffee() ? this.session.edibleActive() : null;
    if (!this.session.holdingCoffee() && !eat) return;
    const r = eat ? this.session.eatItem(eat) : this.session.drinkCoffee();
    if (r.ok) return;
    if (r.reason === 'coffee_too_soon') this.ui.problem('coffee_too_soon', { n: String(this.session.coffeeWait()) });
    else this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
  }

  /**
   * Senta no sofá. PLACEHOLDER(arte): sem pose sentada, ela fica de frente na frente do encosto, com as pernas
   * cortadas na borda do assento (o quadril no assento).
   */
  private sitOn(uid: string): void {
    const place = this.session.seat(uid);
    const spot = this.restSpot ?? (place ? this.freeSpot(place) : null);
    this.restSpot = null;
    if (!place || !spot) return;
    const seat = place.def;
    const ts = this.map.tileSize;
    const base = (place.at[1] + place.h) * ts + place.nudge[1];
    this.restFrom = { x: this.player.x, y: this.player.y };
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.reset(this.player.x, this.player.y);
    body.enable = false;
    const x = spot.x;
    // Sentada virada para onde o móvel olha (sofá: de frente, na frente do encosto), com os pés no chão.
    if (this.player.sit(seat.facing)) {
      this.player.setPosition(x, spot.y);
      this.player.setDepth(ySortDepth(base) + 1);
      return;
    }
    // Sem a folha (assets não importados): cortada na borda do assento.
    const seatY = base - SOFA_SEAT;
    this.player.setPosition(x, seatY - 2 + HIP_HEIGHT);
    this.player.face(seat.facing);
    this.player.move(NO_INPUT);
    // Só o que fica acima da borda do assento aparece (crop em pixels do quadro, antes da escala).
    const top = this.player.y - this.player.displayHeight * this.player.originY;
    this.player.setCrop(0, 0, this.player.frame.width, (seatY - top) / this.player.scaleY);
    this.player.setDepth(ySortDepth(base) + 1);
  }

  /** Levanta do sofá: volta para onde estava quando sentou. */
  private standUp(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    this.player.setCrop();
    this.player.standUp();
    const from = this.restFrom ?? { x: this.player.x, y: this.player.y };
    this.restFrom = null;
    body.reset(from.x, from.y);
    this.player.updateDepth();
  }

  /** Ícone "se recompondo" em cima da cabeça (no sofá, o tempo todo; depois do café ou da brincadeira, um instante). */
  private updateRecoverIcon(): void {
    const show = this.session.resting() !== null || this.time.now < this.recoverIconUntil;
    if (!show) {
      this.recoverIcon.setVisible(false);
      return;
    }
    const bob = Math.sin(this.time.now / 260) * 1.5;
    this.recoverIcon
      .setVisible(true)
      .setPosition(this.player.x, this.player.y - this.player.displayHeight - 4 + bob)
      .setDepth(this.player.depth + 1);
  }

  private tryPickUpCat(target?: Cell): boolean {
    const st = this.session.state;
    if (st.hands.length > 0 || st.tray || !this.session.atHome()) return false;
    const feet = this.playerCells();
    const near = (at: Cell) => feet.some((f) => Math.max(Math.abs(f[0] - at[0]), Math.abs(f[1] - at[1])) <= 1);
    const cat = this.cats.find((c) => c.visible && near(c.cell()) && (!target || (c.cell()[0] === target[0] && c.cell()[1] === target[1])));
    if (!cat) return false;
    const r = this.session.service.pickUpCat(cat.catId);
    if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
    return true;
  }

  /** Põe o gato no chão, na célula da frente (ou nos pés dela, se a da frente estiver ocupada). */
  private dropCat(catId: string, at: Cell): void {
    const cat = this.cats.find((c) => c.catId === catId);
    if (!cat) return;
    const ts = this.map.tileSize;
    const solid = this.map.solid[at[1]]?.[at[0]] !== false;
    const [c, r] = solid ? this.feetCell() : at;
    cat.setPosition(c * ts + ts / 2, (r + 1) * ts - 6).setVisible(true);
    (cat.body as Phaser.Physics.Arcade.Body).reset(cat.x, cat.y);
  }

  /** A cada quadro, depois que a física moveu todo mundo: o que ela segura e as sombras acompanham o corpo. */
  private followActors(): void {
    this.placeCarried();
    this.placeHeld();
    this.updateAmbience();
  }

  /** A cada quadro: o que ela carrega, barras de preparo, equipamentos animados e os clientes. */
  private updateService(): void {
    const st = this.session.state;
    const sv = this.session.service;
    // Mãos: o ícone vai na frente dela.
    // Caixas nas mãos: a pose de carregar, a mesma do gato no colo, sem gato desenhado.
    const boxes = this.carriedImages.length > 0;
    // A bandeja muda com a direção (de frente e de costas, a de frente; de lado, a diagonal).
    const trayView = st.tray ? (['up', 'down'].includes(this.player.facingDirection()) ? 'front' : this.player.facingDirection()) : '';
    const key = JSON.stringify([st.hands, st.tray, boxes, this.session.atHome(), trayView]);
    if (key !== this.handsKey) {
      this.handsKey = key;
      this.handIcons.forEach((i) => i.destroy());
      this.carriedCatSprite?.destroy();
      this.carriedCatSprite = null;
      const catId = sv.carriedCat();
      // Bandeja só quando está selecionada na barra: nas mãos, com uma louça em cima, mesmo levando várias (o número
      // não aparece). Sem ela, a louça (uma por vez) vai direto nas mãos, na mesma pose de mãos à frente.
      const onTray = st.tray;
      // Toda comida (louça, bolo, bowl com a mistura, fruta, para viagem) vai como a louça: nas mãos à frente, com a base
      // na altura delas. Só o saco (pesado) e o gato têm o jeito deles.
      const dish = !onTray ? st.hands.find((h) => h.kind === 'drink' || h.kind === 'dirty' || h.kind === 'cake' || h.kind === 'wip' || h.kind === 'item') : undefined;
      // Pose de carregar (bandeja, gato no colo): a personagem anda com ela, de mãos vazias; o jogo desenha o objeto.
      this.player.setCarryPose(onTray || dish ? 'tray' : catId || boxes ? 'cat' : null);
      if (dish) {
        const item = this.handItemImage(dish);
        item?.setScale(this.handScale(dish) * ((item.getData('iconScale') as number | undefined) ?? 1)).setOrigin(0.5, 1).setData('handOffset', [0, DISH_HAND_LIFT]).setData('dish', true);
        this.handIcons = item ? [item] : [];
      } else if (onTray) {
        const hold = serviceArt.trayHold[trayView === 'front' ? 'front' : 'side'];
        const tray = iconFrame(this, hold.icon);
        const top = st.hands[0];
        const item = top ? this.handItemImage(top) : undefined;
        // A bandeja com a base nas mãos (como a louça); a louça em cima, no meio do tampo dela.
        // De lado, a bandeja em perspectiva, espelhada para o lado em que ela olha.
        const trayImg = tray ? this.add.image(0, 0, tray.key, tray.frame).setScale(tray.scale).setOrigin(0.5, hold.bottom / 64).setFlipX(this.player.facingDirection() === 'left').setData('handOffset', [0, DISH_HAND_LIFT]).setData('onTray', true) : undefined;
        const surface = DISH_HAND_LIFT - (trayImg ? ((hold.bottom - hold.surface) / 64) * trayImg.displayHeight : 0);
        item?.setScale(this.handScale(top) * ((item.getData('iconScale') as number | undefined) ?? 1)).setOrigin(0.5, 1).setData('handOffset', [0, surface]).setData('onTray', true);
        this.handIcons = [...(trayImg ? [trayImg] : []), ...(item ? [item] : [])];
      } else {
        this.handIcons = st.hands
          .map((h) => ({ h, img: this.handItemImage(h) }))
          .filter((x): x is { h: HandItem; img: Phaser.GameObjects.Image } => !!x.img)
          .map(({ h, img }) => img.setScale(this.handScale(h) * ((img.getData('iconScale') as number | undefined) ?? 1)).setOrigin(0.5, 0.5));
      }
      // Gato no colo: aparece deitado nos braços (a pose de dormir do gato) em qualquer mapa; no café, some do chão.
      // Fora do café (rua, clínica) o gato não está entre os gatos do mapa, mas continua no colo.
      if (catId) {
        for (const cat of this.cats) if (cat.catId === catId) cat.setVisible(false).setVelocity(0, 0);
        const variant = this.session.catLook(catId) ?? '';
        CatSprite.createAnimations(this, variant); // fora do café o gato pode não ter aparecido no mapa ainda
        // Fora do café (indo ou voltando da clínica), ele vai na caixinha de transporte.
        // No café também, se ele está na caixinha (castrado sem vaga): só sai dela no cercadinho.
        const box = !this.session.atHome() || this.session.catBoxed(catId) ? clinicBoxTile() : null;
        if (box) this.carriedCatSprite = this.add.sprite(0, 0, box.sheet, box.frame).setOrigin(0.5, 0.95).setScale(tileScale(box.sheet)).setData('box', true);
        // Na pose de dormir o corpo fica na parte de baixo do quadro: origem 1,05 põe o gato na altura das mãos.
        else this.carriedCatSprite = this.add.sprite(0, 0, catTexture(variant), 0).setOrigin(0.5, 0.8).setScale(catScale(variant)).play(`${catTexture(variant)}-sleep`);
      }
    }
    // Lavar na pia é à mão: só anda com ela em frente à pia (fora do café, também não).
    sv.setSinkAttended(this.session.atHome() && sv.sinkNear(this.playerCells()));
    if (!this.session.atHome()) return;
    // Preparo: barra em cima do equipamento e animação (bule, liquidificador).
    const ts = this.map.tileSize;
    const working = new Set<string>();
    for (const prep of st.service.preps) {
      const placed = st.placed.find((p) => p.uid === prep.stationUid);
      const progress = sv.prepProgress(prep.stationUid);
      if (!placed || progress === undefined) continue;
      working.add(placed.uid);
      const frame = Math.min(serviceArt.progress.length - 1, Math.round(progress * (serviceArt.progress.length - 1)));
      let bar = this.progressBars.get(placed.uid);
      if (!bar) {
        bar = this.add.image((placed.at[0] + 0.5) * ts, placed.at[1] * ts - 2 - this.liftOf(placed.uid), 'progress_0').setOrigin(0.5, 1).setDepth(99_400);
        this.progressBars.set(placed.uid, bar);
      }
      bar.setTexture(`progress_${frame}`);
      if (!this.equipAnims.has(placed.uid)) {
        const def = this.session.content.catalog.tiles[this.session.content.items[placed.item]?.tile ?? ''];
        // Folhas com "animation" em data/tilesets.json: quadros do preparo (bule, liquidificador, cafeteira...).
        const sheet = def && (tilesetsJson.sheets as { id: string; animation?: { columns: number; work: number[] } }[]).find((s) => s.id === def.sheet);
        if (def && sheet?.animation) {
          const { columns, work } = sheet.animation;
          const key = `anim:${sheet.id}`;
          const first = def.row * columns + work[0]!;
          const anim = `work-${sheet.id}-${def.row}`;
          if (!this.anims.exists(anim)) this.anims.create({ key: anim, frames: this.anims.generateFrameNumbers(key, { start: first, end: def.row * columns + work[1]! }), frameRate: 6, repeat: -1 });
          const sprite = this.add.sprite(placed.at[0] * ts, placed.at[1] * ts - this.liftOf(placed.uid), key, first).setOrigin(0).setScale(tileScale(sheet.id)).setDepth(ySortDepth((placed.at[1] + 1) * ts) + 2);
          sprite.play(anim);
          this.equipAnims.set(placed.uid, sprite);
        }
      }
    }
    // Lava-louças lavando: a mesma barra de progresso, em cima dela.
    for (const placed of st.placed) {
      const progress = sv.washerProgress(placed.uid);
      if (progress === undefined) continue;
      working.add(placed.uid);
      const frame = Math.min(serviceArt.progress.length - 1, Math.round(progress * (serviceArt.progress.length - 1)));
      let bar = this.progressBars.get(placed.uid);
      if (!bar) {
        bar = this.add.image((placed.at[0] + 0.5) * ts, placed.at[1] * ts - 2, 'progress_0').setOrigin(0.5, 1).setDepth(99_400);
        this.progressBars.set(placed.uid, bar);
      }
      bar.setTexture(`progress_${frame}`);
    }
    for (const [uid, sprite] of this.equipAnims) {
      if (working.has(uid)) continue;
      sprite.destroy();
      this.equipAnims.delete(uid);
    }
    for (const [uid, bar] of this.progressBars) {
      if (working.has(uid)) continue;
      bar.destroy();
      this.progressBars.delete(uid);
    }
    this.updateBroken();
    this.updateSink();
    this.syncCustomers();
  }

  /** O que ela segura (louça, bandeja, gato) no ponto das mãos. */
  private placeHeld(): void {
    const dir = this.player.facingDirection();
    // As mãos no quadro de agora (data/hand_anchors.json): o que ela segura acompanha o passo e a pose. Sem a medida
    // (caminhada comum), o ponto fixo da direção.
    const hand = this.player.handPoint();
    const [ax, ay] = serviceArt.handAnchor[dir];
    const hx = hand?.x ?? this.player.x - 16 + ax;
    const hy = hand?.y ?? this.player.y - 64 + ay;
    const front = this.player.depth + (dir === 'up' ? -1 : 2);
    this.handIcons.forEach((img, i) => {
      const off = img.getData('handOffset') as [number, number] | undefined;
      // Bandeja e louça em cima: o meio da bandeja em relação às mãos, por direção.
      // Louça sem bandeja: o pires em cima das mãos (sem o ajuste da bandeja, que é funda).
      const tray: [number, number] = img.getData('onTray') ? (hand ? serviceArt.trayOnHands[dir] : serviceArt.trayHand[dir]) : img.getData('dish') && !hand ? serviceArt.trayHand[dir] : [0, 0];
      if (off) img.setPosition(hx + tray[0] + off[0], hy + tray[1] + off[1]).setDepth(front + (i > 0 ? 0.5 : 0));
      else img.setPosition(hx, hy - (this.session.state.tray ? 0 : i * 7)).setDepth(front);
    });
    // De lado as mãos ficam mais altas (no peito): o gato desce um pouco para não cobrir o rosto.
    const side = dir === 'left' || dir === 'right';
    // A caixinha gira com ela: de lado (espelhada para a esquerda) e de costas.
    const boxed = !!this.carriedCatSprite?.getData('box');
    if (this.carriedCatSprite && boxed) {
      const view = clinicBoxTile(side ? '_lado' : dir === 'up' ? '_costas' : '');
      if (view) this.carriedCatSprite.setFrame(view.frame);
    }
    const y = boxed ? this.player.y - BOX_CARRY_HEIGHT : hy + (side && hand ? CAT_SIDE_DROP : 0);
    this.carriedCatSprite?.setPosition(hx, y).setDepth(front).setFlipX(dir === 'left');
  }

  /** Moedinhas que pulam de um ponto e somem (pagamento). Só visual. */
  private coinBurst(x: number, y: number): void {
    for (let i = 0; i < COIN_BURST; i++) {
      const dx = (i - (COIN_BURST - 1) / 2) * 7;
      const coin = this.add.image(x, y, 'coin16').setScale(0.25).setDepth(99_590);
      this.tweens.add({ targets: coin, x: x + dx, duration: 520, delay: i * 60 });
      this.tweens.add({ targets: coin, y: y - 12 - (i % 2) * 3, duration: 260, delay: i * 60, ease: 'Quad.easeOut', yoyo: true });
      this.tweens.add({ targets: coin, alpha: 0, delay: 420 + i * 60, duration: 200, onComplete: () => coin.destroy() });
    }
  }

  /** Equipamento quebrado: "!" balançando em cima; com o Tião consertando, a barra do conserto no lugar. */
  private updateBroken(): void {
    const sv = this.session.service;
    const ts = this.map.tileSize;
    const live = new Set<string>();
    const repairing = new Set<string>();
    for (const uid of this.session.atHome() ? sv.brokenEquipment() : []) {
      const placed = this.session.state.placed.find((p) => p.uid === uid);
      if (!placed) continue;
      const top = placed.at[1] * ts - 2 - this.liftOf(uid);
      const progress = sv.repairProgress(uid);
      if (progress !== undefined) {
        // Conserto: a mesma arte da barra dos preparos.
        repairing.add(uid);
        let bar = this.repairBars.get(uid);
        if (!bar) {
          bar = this.add.image((placed.at[0] + 0.5) * ts, top, 'progress_0').setOrigin(0.5, 1).setDepth(99_400);
          this.repairBars.set(uid, bar);
        }
        bar.setTexture(`progress_${Math.min(serviceArt.progress.length - 1, Math.round(progress * (serviceArt.progress.length - 1)))}`);
        if (!this.repairNpcs.has(uid)) this.showRepairNpc(uid);
        continue;
      }
      live.add(uid);
      if (!this.brokenIcons.has(uid)) {
        const icon = this.add.image((placed.at[0] + 0.5) * ts, top, 'emotes', 'exclamation').setOrigin(0.5, 1).setDepth(99_000);
        this.tweens.add({ targets: icon, y: icon.y - 3, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.brokenIcons.set(uid, icon);
      }
    }
    for (const [uid, icon] of this.brokenIcons) {
      if (live.has(uid)) continue;
      icon.destroy();
      this.brokenIcons.delete(uid);
    }
    for (const [uid, bar] of this.repairBars) {
      if (repairing.has(uid)) continue;
      bar.destroy();
      this.repairBars.delete(uid);
    }
  }

  /** E no equipamento quebrado: pergunta se chama o Tião (preço do conserto); sim, ele vem na hora. */
  private askRepair(uid: string): boolean {
    const sv = this.session.service;
    const t = uiText.service;
    if (sv.isRepairing(uid)) {
      this.ui.toast(t.repairing, 2000);
      return true;
    }
    const item = this.session.content.items[this.session.state.placed.find((p) => p.uid === uid)?.item ?? ''];
    const price = String(this.session.content.service.breakdown?.repairPrice ?? 0);
    void this.ui.confirm(t.repairAsk.replace('{name}', item?.name ?? '').replace('{price}', price), t.repairYes.replace('{price}', price), t.repairNo).then((yes) => {
      if (!yes) return;
      const r = sv.callRepair(uid);
      if (!r.ok) this.ui.problem(r.reason as Parameters<GameUi['problem']>[0]);
    });
    return true;
  }

  /** Esconde os marcadores dos pedidos e quem está na chegada de gato (o gato, o vizinho, as pegadas). */
  private hideStageMarks(): void {
    for (const o of [...this.jobIcons, ...this.arrivalActors]) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible?.(false);
  }

  /** O Tião ao lado do equipamento, martelando (de preferência à esquerda, virado para ele). */
  private showRepairNpc(uid: string): void {
    if (!this.session.atHome() || this.repairNpcs.has(uid)) return;
    const placed = this.session.state.placed.find((p) => p.uid === uid);
    const def = this.session.content.npcs[this.session.content.construction.npc];
    if (!placed || !def) return;
    const [c, r] = placed.at;
    const free = ([x, y]: Cell) => this.map.solid[y]?.[x] === false;
    const spot = ([[c - 1, r], [c - 1, r + 1], [c, r + 1], [c + 1, r + 1]] as Cell[]).find(free);
    if (!spot) return;
    const ts = this.map.tileSize;
    const npc = new NpcSprite(this, def, spot[0] * ts + ts / 2, (spot[1] + 1) * ts - 4, ts);
    npc.loopAt('consertando', spot, ts);
    this.repairNpcs.set(uid, npc);
  }

  /** Pia: louça esperando (quadro com louça), lavando (animação + barra; pausada sem ela na frente), recém-lavada (louça limpa). */
  private updateSink(): void {
    const sv = this.session.service;
    const sheet = (tilesetsJson.sheets as { id: string; animation?: { columns: number; work: number[]; dirty?: number; clean?: number } }[]).find((s) => s.id === 'sink');
    if (!sheet?.animation) return;
    const ts = this.map.tileSize;
    const [c, r] = sv.sinkCell();
    if (!this.sinkSprite || !this.sinkSprite.active) {
      this.sinkSprite = this.add.sprite(c * ts, r * ts, 'anim:sink', 0).setOrigin(0).setScale(tileScale('sink')).setDepth(ySortDepth((r + 1) * ts) + 1).setVisible(false);
      const [a, b] = sheet.animation.work as [number, number];
      if (!this.anims.exists('sink-wash')) this.anims.create({ key: 'sink-wash', frames: this.anims.generateFrameNumbers('anim:sink', { start: a, end: b }), frameRate: 6, repeat: -1 });
    }
    const progress = sv.washProgress();
    if (progress !== undefined) {
      // Pausada (ela saiu da frente da pia): a água para e fica a louça esperando; a barra fica parada.
      if (sv.sinkPaused()) {
        this.sinkSprite.stop();
        if (sheet.animation.dirty !== undefined) this.sinkSprite.setVisible(true).setFrame(sheet.animation.dirty);
      } else if (!this.sinkSprite.anims.isPlaying) this.sinkSprite.setVisible(true).play('sink-wash');
      if (!this.sinkBar || !this.sinkBar.active) this.sinkBar = this.add.image((c + 0.5) * ts, r * ts - 2, 'progress_0').setOrigin(0.5, 1).setDepth(99_400);
      this.sinkBar.setTexture(`progress_${Math.min(serviceArt.progress.length - 1, Math.round(progress * (serviceArt.progress.length - 1)))}`);
      return;
    }
    this.sinkBar?.destroy();
    this.sinkBar = null;
    this.sinkSprite.stop();
    if (this.time.now < this.sinkCleanUntil && sheet.animation.clean !== undefined) this.sinkSprite.setVisible(true).setFrame(sheet.animation.clean);
    else if (sv.sinkLoad() > 0 && sheet.animation.dirty !== undefined) this.sinkSprite.setVisible(true).setFrame(sheet.animation.dirty);
    else this.sinkSprite.setVisible(false);
  }

  /**
   * A avaliação de quem saiu, subindo em cima dele: a carinha (feliz ou triste) e uma estrela por ponto da nota, com a
   * reputação embaixo (+2, −1). Arte em data/service_art.json: review; sem ela, as estrelas em texto.
   */
  private showReview(customerId: string, happy: boolean, stars: number, reputation: number): void {
    const view = this.customerViews.get(customerId);
    if (!view) return; // só existe no café: fora dele, ninguém vê
    const x = view.sprite.x;
    const y = view.sprite.y - 52;
    const style = (size: number, color: string) => ({ fontFamily: FONT, fontSize: `${monoSize(size)}px`, color, stroke: '#3b2a2f', strokeThickness: 2, resolution: 4 });
    const art = serviceArt.review;
    const face = happy && stars >= art.happyFrom ? 'review_happy' : 'review_sad';
    let row: Phaser.GameObjects.Container | Phaser.GameObjects.Text;
    if (this.textures.exists(face) && this.textures.exists('review_star')) {
      // Meia estrela (o premium dá 0,5 a mais): a última sai cortada ao meio.
      const full = Math.floor(stars);
      const keys = [face, ...Array<string>(full + (stars > full ? 1 : 0)).fill('review_star')];
      const icons = keys.map((k) => this.add.image(0, 0, k).setOrigin(0, 1).setScale(art.scale));
      if (stars > full) {
        const half = icons[icons.length - 1]!;
        half.setCrop(0, 0, half.width / 2, half.height);
      }
      const width = icons.reduce((w, i) => w + i.displayWidth, 0) + art.gap * (icons.length - 1);
      let left = -width / 2;
      for (const i of icons) {
        i.x = left;
        left += i.displayWidth + art.gap;
      }
      row = this.add.container(x, y, icons).setDepth(99_800);
    } else row = this.add.text(x, y, '★'.repeat(Math.round(stars)) + '☆'.repeat(5 - Math.round(stars)), style(11, '#f2c45a')).setOrigin(0.5, 1).setDepth(99_800);
    const rep = reputation ? this.add.text(x, y + 1, (reputation > 0 ? '+' : '−') + Math.abs(reputation) + ' ' + uiText.review.reputation, style(7, reputation > 0 ? '#a8e6a1' : '#ff9aa8')).setOrigin(0.5, 0).setDepth(99_800) : null;
    const targets = rep ? [row, rep] : [row];
    this.tweens.add({ targets, y: '-=14', duration: 1400, ease: 'Sine.easeOut' });
    this.tweens.add({ targets, alpha: 0, delay: 1700, duration: 500, onComplete: () => targets.forEach((t) => t.destroy()) });
  }

  /** Clientes: cria quem chegou (entra pela porta), anda até o lugar, balão do pedido; quem saiu vai embora. */
  private syncCustomers(): void {
    const cfg = this.session.content.service;
    const ts = this.map.tileSize;
    // Entram pela porta da rua (embaixo, no capacho).
    const street = this.session.content.map.doors?.find((d) => d.id === 'door.street');
    const door: Cell = street ? [street.at[0], street.at[1]] : [14, 10];
    const alive = new Set<string>();
    const inPlace: Cell[] = [];
    for (const c of this.session.state.service.customers) {
      alive.add(c.id);
      let view = this.customerViews.get(c.id);
      if (!view) {
        const def = this.session.content.npcs[c.npc ?? cfg.customerLooks[c.look % cfg.customerLooks.length]!];
        if (!def) continue;
        // Recém-chegado entra pela porta; ao abrir o café (trocar de mapa), já aparece no lugar.
        view = new CustomerSprite(this, def, this.customersFresh ? c.spot : (c.npc && this.guestFrom) || door, ts, (from, to) => {
          const path = findPath(this.map.solid, from, to);
          return path ? smoothPath(this.map.solid, path) : null;
        });
        this.customerViews.set(c.id, view);
        if (!this.customersFresh) void view.walkTo(c.spot, true);
        else view.arrived = true;
      } else if (view.target[0] !== c.spot[0] || view.target[1] !== c.spot[1]) void view.walkTo(c.spot, true);
      const shown = c.stage === 'waiting' ? c.recipe : c.stage === 'queue' ? null : undefined;
      if (view.shownRecipe !== shown) {
        view.shownRecipe = shown;
        view.showOrder(shown ? this.session.content.recipes[shown]?.icon : shown);
      }
      // Depois de pagar, fica no lugar consumindo (consumeMinutes): a barrinha mostra quanto falta para ir embora.
      view.showConsuming(
        c.stage === 'drinking' ? 1 - (c.until - nowAbs(this.session.state)) / cfg.consumeMinutes[c.kind] : undefined,
        c.recipe ? this.session.content.recipes[c.recipe]?.icon : undefined,
      );
      // Na fila (em pé) também tem paciência: a barra embaixo do ícone de espera.
      view.setQueuePatience(c.stage === 'queue' ? (c.until - nowAbs(this.session.state)) / cfg.patienceMinutes : undefined);
      if (c.stage === 'waiting') {
        const left = (c.until - nowAbs(this.session.state)) / cfg.patienceMinutes;
        const b = serviceArt.bubble;
        view.setMood(left < b.furiousBelow ? 'furious' : left < b.impatientBelow ? 'impatient' : 'normal');
        view.setPatience(left);
      } else view.setPatience(undefined);
      // Na mesa: chegou à cadeira, senta virado para a mesa (a cadeira do mapa fica por baixo).
      if (c.kind === 'table' && c.stage !== 'queue' && view.arrived && view.target[0] === c.spot[0] && view.target[1] === c.spot[1]) {
        const dx = c.dishAt[0] - c.spot[0];
        const dy = c.dishAt[1] - c.spot[1];
        const tuck = this.session.chairTuckAt(c.spot);
        view.sit(dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down', ySortDepth((c.spot[1] + 1) * ts + tuck[1]), tuck);
      }
      // Em pé no lugar: virado para a bancada, a mesa alta ou o balcão (de lado na bancada da parede do lado).
      if (c.kind === 'standing' && c.stage !== 'queue' && view.arrived && view.target[0] === c.spot[0] && view.target[1] === c.spot[1]) {
        const dx = c.dishAt[0] - c.spot[0];
        const dy = c.dishAt[1] - c.spot[1];
        view.sprite.face(dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down');
        // Encosta: a bancada da parede fica na beira da célula dela; sem isso, o cliente parece longe (item.stand.lean).
        const lean = this.standLean(c.dishAt);
        view.lean(Math.sign(dx) * lean, Math.sign(dy) * lean);
      }
      // No lugar (sentado ou em pé no balcão): ela não atravessa. Na fila, não (para não fechar a passagem da porta).
      const placed = c.stage !== 'queue' && view.arrived && view.target[0] === c.spot[0] && view.target[1] === c.spot[1];
      if (placed) inPlace.push(c.spot);
      view.sprite.setData('inPlace', placed).setData('queue', c.stage === 'queue');
      view.update();
    }
    this.customersFresh = false;
    this.guestFrom = null;
    this.syncCustomerSolids(inPlace);
    for (const [id, view] of this.customerViews) {
      if (alive.has(id) || view.leaving) {
        if (view.leaving) view.update();
        continue;
      }
      view.leaving = true;
      view.sprite.setData('inPlace', false).setData('queue', false);
      view.showOrder(undefined);
      view.showConsuming(undefined);
      view.setQueuePatience(undefined);
      void view.walkTo(door).then(() => (view.sprite.active ? view.sprite.leave() : undefined)).then(() => {
        view.destroy();
        this.customerViews.delete(id);
      });
    }
    // Mesa cheia: os balões vizinhos se afastam o mínimo para não encostar um no outro.
    const withBubble = [...this.customerViews.values()].flatMap((v) => {
      const box = v.bubbleBox();
      return box ? [{ v, box }] : [];
    });
    const offsets = spreadBoxes(withBubble.map((b) => b.box));
    withBubble.forEach(({ v }, i) => v.update(offsets[i]));
  }

  /** Quanto o cliente em pé encosta na peça desta célula (item.stand.lean, px do jogo); 0 no balcão. */
  private standLean(cell: Cell): number {
    const { items, catalog } = this.session.content;
    const p = this.session.state.placed.find((x) => {
      const def = catalog.tiles[items[x.item]?.tile ?? ''];
      return !!items[x.item]?.stand && !!def && cellsOf(x.at, def).some(([c, r]) => c === cell[0] && r === cell[1]);
    });
    return p ? (items[p.item]!.stand!.lean ?? 0) : 0;
  }

  /** Altura da caixa de colisão nos pés (a base dos móveis: world.objectBaseDepth da célula). */
  private baseHeight(): number {
    return Math.round(this.map.tileSize * Math.min(1, Math.max(0.1, this.session.content.world.objectBaseDepth ?? 1)));
  }

  /** Ela não atravessa cliente no lugar: a base da célula dele bloqueia, como a dos móveis. */
  private syncCustomerSolids(cells: readonly Cell[]): void {
    const key = cells.map(([c, r]) => `${c},${r}`).sort().join(' ');
    if (key === this.customerSolidKey && this.customerSolids) return;
    this.customerSolidKey = key;
    this.customerCollider?.destroy();
    this.customerSolids?.destroy(true);
    this.customerSolids = this.physics.add.staticGroup();
    const ts = this.map.tileSize;
    const h = this.baseHeight();
    for (const [c, r] of cells) this.customerSolids.add(this.add.zone(c * ts + ts / 2, (r + 1) * ts - h / 2, ts, h));
    // Num roteiro (ela andando sozinha), não trava no caminho.
    this.customerCollider = this.physics.add.collider(this.player, this.customerSolids, undefined, () => !this.scripts.isRunning());
  }

  /**
   * A cada quadro: um corpo centrado nos pés de cada pessoa do mapa (e dos clientes andando ou na fila), que acompanha
   * ela (vindo de baixo, a personagem para um pouco antes, sem cobrir a pessoa toda). Quem anda e a encontra na frente
   * para e espera; se ela não sai, passa por ela. Num roteiro ninguém bloqueia, para não travar a cena.
   */
  private syncNpcBlockers(): void {
    this.npcBlockers ??= this.physics.add.group();
    this.npcBlockerCollider ??= this.physics.add.collider(this.player, this.npcBlockers, undefined, (_p, z) => !this.scripts.isRunning() && (z as Phaser.GameObjects.Zone).getData('blocks') === true);
    // Cliente no lugar dele já tem a célula bloqueada (syncCustomerSolids).
    const walkingIn = [...this.customerViews.values()].filter((v) => !v.sprite.getData('inPlace')).map((v) => v.sprite);
    const people = new Set([...this.npcs.values(), ...walkingIn].filter((n) => n.active));
    for (const [npc, b] of this.npcBlockerOf) {
      if (people.has(npc)) continue;
      if (npc.active) this.holdNpc(npc, b, false);
      b.zone.destroy();
      this.npcBlockerOf.delete(npc);
    }
    const h = this.baseHeight();
    const dt = this.game.loop.delta;
    const script = this.scripts.isRunning();
    const me = this.player.body as Phaser.Physics.Arcade.Body;
    for (const npc of people) {
      let b = this.npcBlockerOf.get(npc);
      if (!b) {
        const zone = this.add.zone(npc.x, npc.y, Math.round(this.map.tileSize * 0.6), h);
        this.npcBlockers.add(zone);
        const body = zone.body as Phaser.Physics.Arcade.Body;
        body.setImmovable(true).setAllowGravity(false);
        body.pushable = false;
        body.moves = false;
        b = { zone, waited: 0, held: false, passing: false };
        this.npcBlockerOf.set(npc, b);
      }
      const { zone } = b;
      // Ela encosta no corpo dele, deslocado (dx, dy) e com uma folga?
      const meets = (dx: number, dy: number, pad: number) =>
        me.right > npc.x + dx - zone.width / 2 - pad && me.x < npc.x + dx + zone.width / 2 + pad && me.bottom > npc.y + dy - h / 2 - pad && me.y < npc.y + dy + h / 2 + pad;
      const there = !script && npc.visible && npc.alpha > 0.5;
      if (!there) {
        this.holdNpc(npc, b, false);
        b.waited = 0;
      } else if (b.passing) {
        if (!meets(0, 0, 2)) b.passing = false;
      } else if (meets(0, 0, -3)) {
        b.passing = true; // já estavam um em cima do outro: ninguém empurra ninguém
        this.holdNpc(npc, b, false);
      } else {
        const go = npc.heading;
        const ahead = !!go && meets(go.x * NPC_STOP_PX, go.y * NPC_STOP_PX, 0);
        const v = me.velocity;
        const pushing = !go && !!npc.getData('queue') && v.length() > 0 && meets(-Math.sign(v.x) * 3, -Math.sign(v.y) * 3, 0);
        this.holdNpc(npc, b, ahead);
        b.waited = ahead || pushing ? b.waited + dt : 0;
        if (b.waited > (ahead ? NPC_WAIT_MS : QUEUE_PUSH_MS)) {
          b.passing = true;
          b.waited = 0;
          this.holdNpc(npc, b, false);
        }
      }
      zone.setData('blocks', there && !b.passing);
      zone.setPosition(npc.x, npc.y);
    }
  }

  /** Para quem está andando (ela na frente) ou solta. Quem parou para conversar ou acenar é solto pela conversa. */
  private holdNpc(npc: NpcSprite, b: NpcBlocker, hold: boolean): void {
    if (npc.getData('held') || npc.getData('barking')) {
      b.held = false;
      return;
    }
    if (hold === b.held) return;
    b.held = hold;
    const tweens = this.tweens.getTweensOf(npc);
    if (hold) {
      tweens.forEach((t) => t.pause());
      npc.pauseWalk();
    } else {
      tweens.forEach((t) => t.isPaused() && t.resume());
      npc.resumeWalk();
    }
  }

  private clearCustomers(): void {
    this.syncCustomerSolids([]);
    this.customerViews.forEach((v) => v.destroy());
    this.customerViews.clear();
    this.equipAnims.forEach((s) => s.destroy());
    this.equipAnims.clear();
    this.progressBars.forEach((b) => b.destroy());
    this.progressBars.clear();
    this.brokenIcons.forEach((i) => i.destroy());
    this.brokenIcons.clear();
    this.repairBars.forEach((b) => b.destroy());
    this.repairBars.clear();
    this.repairNpcs.forEach((n) => n.destroy());
    this.repairNpcs.clear();
    this.sinkSprite?.destroy();
    this.sinkSprite = null;
    this.sinkBar?.destroy();
    this.sinkBar = null;
    this.handsKey = ''; // redesenha o que está nas mãos (o gato do mapa novo)
    this.customersFresh = true;
  }

  /** Caixas: a pilha na porta do café (rua, até 3) e cada caixa solta no chão do café, onde ela deixou. */
  private refreshParcels(): void {
    this.ui.setParcelsOnTheWay(this.arriving);
    this.parcelImages.forEach((i) => i.destroy());
    this.parcelImages = [];
    const cfg = this.session.content.delivery;
    const stack = (at: Cell, count: number) => {
      const ts = this.map.tileSize;
      const bottom = (at[1] + 1) * ts - 2;
      for (let i = 0; i < Math.min(count, cfg.maxPending); i++) {
        this.parcelImages.push(this.parcelImage(PARCEL_PILE_SCALE).setPosition((at[0] + 0.5) * ts, bottom - i * PARCEL_PILE_STEP).setDepth(ySortDepth(bottom) + i));
      }
    };
    const loc = this.session.location();
    if (loc === cfg.door.map) stack(this.session.deliveryDoor(), this.session.boxesAt('door') - this.arriving);
    if (this.session.atHome()) for (const b of this.session.floorBoxes()) stack(b.at, 1);
  }

  /** Caixa de papelão (ícone de data/delivery.json), com a base embaixo, na escala pedida (a arte é 64 px). */
  private parcelImage(scale: number): Phaser.GameObjects.Image {
    const f = iconFrame(this, this.session.content.delivery.parcelIcon);
    return (f ? this.add.image(0, 0, f.key, f.frame).setScale(scale * f.scale * 2) : this.add.image(0, 0, 'emotes', 'parcel').setScale(scale)).setOrigin(0.5, 1);
  }

  /** As caixas que ela carrega ficam nas mãos (ponto da mão da direção), empilhadas: as do correio e itens com carrySprite. */
  private updateCarried(): void {
    const { inventory } = this.session.state;
    const items = this.session.content.items;
    const frames = [
      ...Array<string>(this.session.boxesAt('carried')).fill('parcel'),
      ...Object.entries(inventory).flatMap(([id, qty]) => (items[id]?.carrySprite ? Array<string>(qty).fill(items[id]!.carrySprite!) : [])),
    ].slice(0, 3);
    while (this.carriedImages.length > frames.length) this.carriedImages.pop()!.destroy();
    while (this.carriedImages.length < frames.length) this.carriedImages.push(this.parcelImage(PARCEL_HAND_SCALE));
  }

  /** As caixas no ponto das mãos. */
  private placeCarried(): void {
    if (this.carriedImages.length === 0) return;
    const dir = this.player.facingDirection();
    const hand = this.player.handPoint();
    const [ax, ay] = serviceArt.handAnchor[dir];
    const hx = hand?.x ?? this.player.x - 16 + ax;
    const hy = hand?.y ?? this.player.y - 64 + ay;
    const front = this.player.depth + (dir === 'up' ? -1 : 2);
    this.carriedImages.forEach((img, i) => img.setPosition(hx, hy + PARCEL_HAND_DROP - i * PARCEL_HAND_STEP).setDepth(front + i * (dir === 'up' ? -0.01 : 0.01)));
  }

  /** Furgão do correio: chega pela rua, a entregadora deixa a caixa na porta e vai embora. Uma de cada vez. */
  private async playVan(): Promise<void> {
    if (this.vanBusy) return;
    this.vanBusy = true;
    const cfg = this.session.content.delivery;
    const ts = this.map.tileSize;
    const [dc, dr] = this.session.deliveryDoor();
    const [from, stop] = [this.openSpot([dc + 4, dr + 1]), this.openSpot([dc, dr + 1])];
    // Pela calçada, desviando das peças.
    const walk = async (npc: NpcSprite, a: Cell, b: Cell) => {
      const path = findPath(this.map.solid, a, b);
      for (const corner of path ? smoothPath(this.map.solid, path) : [b]) if (npc.active) await npc.walkStraight(corner);
    };
    while (this.vanQueue.length > 0 && this.session.location() === cfg.door.map) {
      this.vanQueue.shift();
      const roadY = this.roadY();
      const van = this.add.image(this.map.cols * ts + 120, roadY, 'van_left').setOrigin(0.5, 1).setScale(cfg.van.scale ?? 1).setDepth(ySortDepth(roadY));
      this.vanObjects.push(van);
      // A frente dele para um pouco depois da porta, para não esconder a entregadora nem a pilha.
      const stopX = (dc + 5) * ts + van.displayWidth / 2;
      await this.tweenTo(van, stopX, 1600);
      // Ela saiu da rua com o furgão ainda chegando: sem isto, a entregadora nascia no mapa novo, no lugar dela da rua.
      if (!van.active) break;
      const def = this.session.content.npcs[cfg.carrier]!;
      const carrier = new NpcSprite(this, def, from[0] * ts + ts / 2, (from[1] + 1) * ts - 4, ts);
      this.vanObjects.push(carrier);
      carrier.setAlpha(0);
      this.tweens.add({ targets: carrier, alpha: 1, duration: 250 });
      await walk(carrier, from, stop);
      carrier.face('up');
      // Deixa todas as caixas que chegaram até agora, uma em cima da outra (uma viagem só).
      while (this.arriving > 0 && carrier.active) {
        await carrier.act('segurando_pacote', 500);
        this.arriving--;
        this.refreshParcels();
      }
      if (!carrier.active) break;
      this.vanQueue = [];
      carrier.face('down');
      await this.wait(250);
      await walk(carrier, stop, from);
      // Ela entrou no café no meio: o furgão e a entregadora já sumiram (stopVan).
      if (!carrier.active) break;
      await carrier.leave();
      if (!van.active) break;
      await this.tweenTo(van, -120, 1600);
      van.destroy();
      this.vanObjects = [];
    }
    this.vanBusy = false;
  }

  private tweenTo(obj: Phaser.GameObjects.Image, x: number, ms: number): Promise<void> {
    return new Promise((resolve) => this.tweens.add({ targets: obj, x, duration: ms, ease: 'Sine.easeInOut', onComplete: () => resolve() }));
  }

  /** Saiu da rua no meio da entrega: some com o furgão; as caixas já estão na porta. */
  private stopVan(): void {
    this.vanObjects.forEach((o) => o.destroy());
    this.vanObjects = [];
    this.vanQueue = [];
    this.arriving = 0;
  }

  /** Animação de varrer (vassoura, poeira, brilho), sem mudar nada no jogo. */
  private async playSweep(x: number, y: number): Promise<void> {
    this.sweeping = true;
    services().audio.sfx('broom');
    const left = x < this.player.x;
    // O varrer é sempre numa diagonal: de costas (olhando para cima) nordeste ou noroeste, de frente sudeste ou
    // sudoeste; de lado, a de cima quando a sujeira está acima dela. O lado da diagonal é o da sujeira.
    const facing = this.player.facingDirection();
    const back = facing === 'up' || (facing !== 'down' && y < this.player.y - SWEEP_UP_PX);
    const view = `${back ? 'up' : 'down'}-${left ? 'left' : 'right'}` as const;
    this.player.face(back ? 'up' : 'down');
    const posed = this.textures.exists(poseTexture('sweep'));
    if (posed) void this.player.playAction('sweep', broom.sweepMs, view);
    // A vassoura já vem desenhada na pose (camada da mão): o jogo só põe a poeira.
    const drawn = posed && poseHoldsTool('sweep');
    // A vassoura na mão: o cabo vai onde estão as mãos no quadro atual da pose de ação, as cerdas no chão.
    // Inteira na frente dela, como quem segura: atrás do corpo, o cabo parecia atravessar a personagem.
    const hold = broom.hold;
    const img = this.textures.get('broom_hold').getSourceImage() as { width: number; height: number };
    const half = (depth: number, cropY: number, cropH: number) =>
      this.add
        .image(this.player.x, this.player.y, 'broom_hold')
        .setOrigin(hold.grip[0] / img.width, hold.grip[1] / img.height)
        .setScale(1 / hold.resolution)
        .setFlipX(!left) // a imagem tem as cerdas à esquerda: espelha para elas irem para o lado da sujeira
        // Mais deitada que o desenho: o cabo passa ao lado da cabeça, e não na frente do rosto.
        .setAngle(left ? BROOM_TILT : -BROOM_TILT)
        .setCrop(0, cropY, img.width, cropH)
        .setDepth(depth);
    const tools = drawn ? [] : [half(this.player.depth + 1, 0, img.height)];
    const followHands = () => {
      // As mãos no quadro de agora (data/hand_anchors.json); sem a medida, a posição média da ação.
      const hand = this.player.handPoint();
      const col = Number(this.player.frame.name) % hold.handDx.length;
      for (const t of tools) t.setPosition(hand?.x ?? this.player.x + (hold.handDx[col] ?? 0) / hold.resolution, hand?.y ?? this.player.y - hold.handHeight / hold.resolution);
    };
    const dust = this.add.image(x, y, 'broom', 'poeira_1').setDepth(100_000);
    const frameMs = 1000 / broom.sweepFps;
    // Passo curto: a vassoura acompanha a troca de quadro da personagem sem atraso.
    const STEP = 40;
    for (let t = 0; t < broom.sweepMs; t += STEP) {
      followHands();
      dust.setFrame(`poeira_${(Math.floor(t / frameMs) % 3) + 1}`);
      await this.wait(STEP);
    }
    tools.forEach((t) => t.destroy());
    for (const f of ['brilho_1', 'brilho_2', 'brilho_3']) {
      dust.setFrame(f);
      await this.wait(90);
    }
    dust.destroy();
    this.sweeping = false;
  }

  private ghostDef() {
    const { catalog, items } = this.session.content;
    return catalog.tiles[items[this.placing!.as ?? this.placing!.itemId]!.tile ?? '']!;
  }

  private cellAt(pointer: Phaser.Input.Pointer): Cell {
    const ts = this.map.tileSize;
    return [Math.floor(pointer.worldX / ts), Math.floor(pointer.worldY / ts)];
  }

  /** Os pés dela em pixels do mundo (o corpo da colisão). */
  private feetRect(): PixelRect {
    const b = this.player.body as Phaser.Physics.Arcade.Body;
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }

  /** Células tocadas pelos pés da jogadora (nada sólido pode ser posto ali). */
  private playerCells(): Cell[] {
    const ts = this.map.tileSize;
    const b = this.player.body as Phaser.Physics.Arcade.Body;
    const cells: Cell[] = [];
    for (let r = Math.floor(b.top / ts); r <= Math.floor((b.bottom - 0.01) / ts); r++) {
      for (let c = Math.floor(b.left / ts); c <= Math.floor((b.right - 0.01) / ts); c++) cells.push([c, r]);
    }
    return cells;
  }

  // ---------- Obras com o construtor ----------

  /** Troca de acabamento: ela marca a área no café (retângulo); confirmar abre a ligação com o orçamento. */
  /** Vista geral (a câmera afastada mostrando o café que ela conhece): só enquanto escolhe a área da obra. */
  private overview = false;

  /** Afasta a câmera até caber o café inteiro que ela conhece (sem passar do zoom de sempre). */
  private zoomToOverview(): void {
    const ts = this.map.tileSize;
    const area = this.roomView?.cameraArea(this.feetCell()) || { x: 0, y: 0, w: this.map.cols * ts, h: this.map.rows * ts };
    const fit = Math.min(1, VIEW_WIDTH / area.w, VIEW_HEIGHT / area.h);
    if (fit >= 1) return;
    this.overview = true;
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.removeBounds();
    cam.setZoom(RENDER_SCALE * WORLD_ZOOM * fit);
    cam.centerOn(area.x + area.w / 2, area.y + area.h / 2);
    this.dayNight.refit();
    this.ambience.refit();
    this.scenery.refit();
  }

  /** Volta a câmera de sempre (segue a personagem). */
  private zoomBack(): void {
    if (!this.overview) return;
    this.overview = false;
    setupWorldCamera(this);
    this.dayNight.refit();
    this.ambience.refit();
    this.scenery.refit();
    this.applyCamera();
  }

  private startAreaSelect(surfaceId: string, finishId: string): void {
    if (!this.session.atHome()) return this.ui.toast(uiText.construction.selectNotHere, 3000);
    this.cancelPlacing();
    this.zoomToOverview();
    const t = uiText.construction;
    this.areaSelect = new AreaSelect(
      this,
      {
        tileSize: this.map.tileSize,
        start: this.feetCell(),
        cols: this.map.cols,
        rows: this.map.rows,
        quote: ([first, ...more]) => {
          const [a, b] = first!;
          const q = this.session.finishQuote(surfaceId, finishId, a, b, more);
          if (!q) return null;
          return { cells: q.cells, text: t.selectInfo.replace('{n}', String(q.cells.length)).replace('{material}', String(q.material)).replace('{labor}', String(q.labor)).replace('{days}', daysText(q.days)) };
        },
        onConfirm: ([first, ...more]) => {
          const [a, b] = first!;
          this.areaSelect = null;
          this.zoomBack();
          const r = this.session.quoteFinish(surfaceId, finishId, a, b, more);
          if (!r.ok) this.ui.problem(r.reason as keyof typeof uiText.problems);
        },
        onCancel: () => {
          this.areaSelect = null;
          this.zoomBack();
        },
        onEmpty: () => this.ui.toast(t.selectEmpty, 2500),
      },
      { hint: fillControls(controls, t.selectHint, 'keys', ['area']), hintTouch: t.selectHintTouch, hintPad: fillControls(controls, t.selectHintPad, 'pad', ['area']), confirm: t.selectConfirm, cancel: t.selectCancel, more: t.selectMore },
    );
  }

  /** Onde ela deixou cada caixinha de transporte no chão (sem isto, a caixinha vai para um canto livre). */
  private boxSpots = new Map<string, Cell>();

  /**
   * Põe na fila o que está pendente no save (núcleo): a entrega de cada gato operado, a fala da obra que terminou de
   * noite e o Tião perguntando depois da obra. A ordem de entrada é a ordem em que acontecem.
   */
  /** Segura ela no lugar enquanto a cena começa (até a primeira fala abrir): saindo pela porta, a cena se perdia. */
  private sceneHold = false;

  /** Ela está mesmo dentro do café: mapa carregado e longe da porta da rua (entrando ou saindo, a cena espera). */
  private settledInCafe(): boolean {
    if (this.session.location() !== this.session.content.map.id || this.map.id !== this.session.content.map.id || this.changingMap) return false;
    const [c, r] = this.feetCell();
    return !this.map.doors.some((d) => this.session.content.world.goHomeDoors.includes(d.id) && Math.max(Math.abs(d.at[0] - c), Math.abs(d.at[1] - r)) < 2);
  }

  /** Uma cena da fila: prende ela desde o começo; solta quando a cena acaba (ou quando quem veio vai embora). */
  private async heldScene(run: () => Promise<void>): Promise<void> {
    this.sceneHold = true;
    try {
      await run();
    } finally {
      this.sceneHold = false;
    }
  }

  private syncMoments(): void {
    const s = this.session;
    const inCafe = () => this.settledInCafe();
    for (const d of s.pendingVetDeliveries()) this.moments.add({ key: `vet:${d.catId}`, ready: inCafe, run: () => this.heldScene(() => this.vetDeliveryScene(d)) });
    if (s.state.hallDialogues?.length) {
      this.moments.add({
        key: 'hall',
        ready: () => inCafe() && s.roomAt(this.feetCell())?.id === 'room.hall',
        run: async () => {
          if (s.releaseHallDialogues(this.feetCell())) await this.untilScreenFree();
        },
      });
    }
    if (s.state.construction.askPending) this.moments.add({ key: 'builder', ready: inCafe, run: () => this.heldScene(() => this.builderAsk()) });
    // A Camila visita o café e dá o livro de receitas (decisão 397). Interrompida antes de o livro chegar, volta ao carregar.
    if (!s.recipeBookOpen()) {
      this.moments.add({
        key: 'recipe-book',
        ready: () => inCafe() && s.roomAt(this.feetCell())?.id === 'room.hall' && !this.ui.hasUnlocksPending() && s.recipeBookPending(),
        run: () => this.heldScene(() => this.recipeBookVisit()),
      });
    }
    // Adoção on-line (decisão 291): a ideia de anunciar e o interessado que vem buscar o gato (com ela no café, no horário).
    const online = s.adoptionOnline;
    if (online && s.state.adoptionOnline.stage === 'idea') this.moments.add({ key: 'adopt:idea', ready: inCafe, run: () => this.heldScene(() => this.adoptionIdea()) });
    const visit = online?.pendingVisit();
    if (visit) {
      const [from, to] = s.content.adoption.online!.visitHours.map(parseClock);
      const now = () => s.state.time;
      this.moments.add({ key: `adopt:visit:${visit.day}`, ready: () => inCafe() && now() >= from! && now() < to! && !s.adoptionVisitHeld(), run: () => this.heldScene(() => this.adoptionVisit()) });
    }
    // A primeira vez dela num cômodo (o porão): a fala com o que ela pensa do lugar, enquanto ela ainda está lá.
    const first = s.firstVisitPending();
    if (first) {
      this.moments.add({
        key: `firstvisit:${first.roomId}`,
        ready: () => s.firstVisitPending()?.roomId === first.roomId,
        run: async () => {
          s.firstVisitTalk(first.roomId);
          await this.untilScreenFree();
        },
      });
    }
  }

  /** Espera a fala (ou a cena) que acabou de abrir terminar. */
  private async untilScreenFree(): Promise<void> {
    await this.wait(100);
    while (this.ui.isBusy() || this.scripts.isRunning()) await this.wait(200);
  }

  /** A Fernanda aparece ao lado da caixinha (ou do cercadinho) do gato, conta como foi e vai embora pela porta. */
  private async vetDeliveryScene(d: ClinicDelivery): Promise<void> {
    // Espera a entrada no mapa (o gato já no lugar dele).
    await this.wait(600);
    // O pontinho inflamado: ela conta primeiro (por isso os dias, as doses e as latinhas a mais).
    const lines = d.inflamed ? [vetLine(this.session, 'neuter.inflamed', {}, d.catId)] : [];
    lines.push(vetLine(this.session, d.inPen ? 'neuter.delivered' : 'neuter.deliveredNoPen', { days: d.isolationDays, aftercare: d.aftercareDays, cans: d.cans }, d.catId));
    // A primeira vez: o cercadinho com fraldas e as latinhas.
    if (d.first) lines.push(vetLine(this.session, 'neuter.diapers', {}, d.catId));
    const npcId = this.session.content.clinic.vet;
    const spot = this.besideClinicCat(d.catId);
    if (spot) {
      this.spawnNpc(npcId, spot.at, spot.facing);
      const npc = this.npcs.get(npcId)!;
      npc.setAlpha(0);
      this.tweens.add({ targets: npc, alpha: 1, duration: 250 });
    }
    for (const line of lines) await this.ui.npcSay(npcId, line);
    this.session.vetDeliveryShown(d.catId);
    const npc = this.npcs.get(npcId);
    this.npcs.delete(npcId);
    if (npc) await this.walkOutAndLeave(npc);
  }

  /** Uma célula livre ao lado de onde o gato isolado está (a caixinha do canto ou a vaga do cercadinho), virada para ele. */
  private besideClinicCat(catId: string): { at: Cell; facing: Facing } | null {
    const ts = this.map.tileSize;
    const cat = this.cats.find((c) => c.catId === catId);
    const box = this.isoBoxes.get(catId);
    const ref = box ?? (cat?.visible ? cat : null);
    if (!ref) return null;
    const [cc, cr]: Cell = [Math.floor(ref.x / ts), Math.floor((ref.y - 1) / ts)];
    const taken = this.playerCells();
    const free = ([c, r]: Cell) => this.map.solid[r]?.[c] === false && !this.session.placedAt([c, r]) && !taken.some(([x, y]) => x === c && y === r);
    // Do lado (de frente para a caixinha), embaixo (olhando para cima), e um pouco mais longe se o canto estiver cheio.
    const tries: [number, number, Facing][] = [[1, 0, 'left'], [-1, 0, 'right'], [0, 1, 'up'], [1, 1, 'left'], [-1, 1, 'right'], [2, 0, 'left'], [-2, 0, 'right'], [0, 2, 'up']];
    for (const [dx, dy, facing] of tries) {
      const at: Cell = [cc + dx, cr + dy];
      if (free(at)) return { at, facing };
    }
    return null;
  }

  /**
   * A Camila entra com fome, conversa, dá o livro (a receita mais nova é escrita na hora) e vira cliente: senta, pede,
   * paga e vai embora. Sem mesa livre, ela espera na fila; o jogo segue.
   */
  private async recipeBookVisit(): Promise<void> {
    const s = this.session;
    const { visit } = s.content.recipeBook;
    const talk = async (id: string) => {
      s.say(id);
      await this.untilScreenFree();
    };
    await this.wait(400);
    const door = this.map.doors.find((d) => s.content.world.goHomeDoors.includes(d.id))?.at ?? [14, 10];
    this.spawnNpc(visit.npc, [door[0], door[1]], 'up');
    await this.npcBeside(visit.npc);
    await this.npcs.get(visit.npc)?.act('acenar', 1000);
    await this.npcBeside(visit.npc);
    if (s.holds(visit.known)) await talk(visit.dialogues.helloKnown);
    else {
      await talk(visit.dialogues.hello);
      await talk(visit.dialogues.cafe);
    }
    await talk(visit.dialogues.book);
    s.startRecipeBook();
    this.ui.openRecipeBook(s.learnedRecipes().recipes[0]?.id, true);
    while (this.ui.isPanelOpen()) await this.wait(200);
    const now = s.service.guestPreview(visit.order);
    await talk(now.wanted ? visit.dialogues.order : visit.dialogues.menu);
    if (!now.seat) await talk(visit.dialogues.wait);
    const npc = this.npcs.get(visit.npc);
    const ts = this.map.tileSize;
    this.guestFrom = npc ? [Math.floor(npc.x / ts), Math.floor((npc.y - 1) / ts)] : null;
    this.npcs.delete(visit.npc);
    npc?.destroy();
    s.service.addGuest(visit.npc, visit.order);
    this.syncCustomers();
    this.ui.toast(uiText.recipeBook.where, 4500);
  }

  /** A ideia de anunciar os gatos na SocialVilla (decisão 291): a fala dela, e os anúncios começam. */
  private async adoptionIdea(): Promise<void> {
    await this.wait(400);
    const t = this.session.content.adoption.online!.texts;
    await this.ui.say([{ speaker: '{player}', text: t.idea! }]);
    this.session.adoptionOnline?.ideaShown();
  }

  /**
   * Alguém viu o anúncio e veio buscar (decisão 291): aparece perto dela, acena, conversa (tela, sem acesso à rua; o
   * filhote que vai sem castrar: quando castrar) e sai pela porta com o gato.
   */
  private async adoptionVisit(): Promise<void> {
    const s = this.session;
    const flow = s.adoptionOnline;
    const visit = flow?.pendingVisit();
    if (!flow || !visit) {
      flow?.visitDone();
      return;
    }
    await this.wait(400);
    const t = s.content.adoption.online!.texts;
    const looks = s.content.service.customerLooks;
    const inCafeNow = new Set(s.state.service.customers.map((c) => c.look % looks.length));
    const lookIndex = Array.from({ length: looks.length }, (_, i) => (visit.look + i) % looks.length).find((i) => !inCafeNow.has(i)) ?? visit.look % looks.length;
    const npcId = looks[lookIndex]!;
    const [pc, pr] = this.feetCell();
    const spot = ([[2, 0], [-2, 0], [0, 2], [1, 1], [-1, 1]] as const).map(([dx, dy]) => [pc + dx, pr + dy] as Cell).find(([c, r]) => this.map.solid[r]?.[c] === false && !s.placedAt([c, r]));
    if (spot) {
      this.spawnNpc(npcId, spot, spot[0] < pc ? 'right' : 'left');
      const npc = this.npcs.get(npcId);
      if (npc) {
        npc.setAlpha(0);
        this.tweens.add({ targets: npc, alpha: 1, duration: 250 });
        await npc.act('acenar', 1000);
        npc.face(spot[0] < pc ? 'right' : 'left');
      }
    }
    const one = visit.cats.length === 1;
    const first = visit.cats[0]!;
    const names = visit.cats.map((id) => s.catName(id));
    const list = names.length <= 1 ? names[0]! : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
    const cat = (text: string) => (one ? catSexText(s, text, first) : text).replace('{cat}', names[0]!).replace('{cats}', list);
    const them = { speaker: t.speaker!, npc: npcId };
    const me = { speaker: '{player}' };
    const lines: { speaker: string; text: string; npc?: string }[] = [
      { ...them, text: cat(one ? t.interest! : t.interestMany!) },
      { ...me, text: t.askScreens! },
      { ...them, text: t.answerScreens! },
      { ...me, text: t.askStreet! },
      { ...them, text: t.answerStreet! },
    ];
    // Filhote que vai sem castrar: quando já pode castrar.
    for (const id of visit.cats) {
      const days = s.kittenNeuterInDays(id);
      if (days === null) continue;
      lines.push({ ...me, text: catSexText(s, t.kittenNeuter!, id).replace('{cat}', s.catName(id)).replace('{days}', String(days)) });
      lines.push({ ...them, text: t.kittenAnswer! });
    }
    lines.push({ ...me, text: cat(one ? t.thanks! : t.thanksMany!) }, { ...them, text: t.bye! });
    await this.ui.say(lines);
    flow.visitDone();
    const npc = this.npcs.get(npcId);
    this.npcs.delete(npcId);
    if (npc) await this.walkOutAndLeave(npc);
  }

  /** O Tião terminou a obra: vem até ela, pergunta se quer mais algum serviço e vai embora (sim abre a aba Construção). */
  private async builderAsk(): Promise<void> {
    // Espera a entrada no mapa (a fila de momentos só chama com a tela livre).
    await this.wait(600);
    const npcId = this.session.content.construction.npc;
    const [pc, pr] = this.feetCell();
    const spot = ([[2, 0], [-2, 0], [0, 2], [1, 1], [-1, 1]] as const).map(([dx, dy]) => [pc + dx, pr + dy] as Cell).find(([c, r]) => this.map.solid[r]?.[c] === false);
    if (spot) {
      this.spawnNpc(npcId, spot, spot[0] < pc ? 'right' : 'left');
      await this.npcs.get(npcId)?.act('acenar', 1200);
      this.npcs.get(npcId)?.face(spot[0] < pc ? 'right' : 'left');
    }
    const t = uiText.construction;
    // Ela já ligou e combinou a próxima obra (antes de ele vir perguntar): ele avisa quando começa, sem perguntar.
    const next = this.session.builderNextJob();
    let more = false;
    if (next) {
      const what = workName(next.job);
      const text = next.startDay === this.session.state.day + 1 ? t.nextTomorrow : t.nextOnDay.replace('{n}', String(next.startDay));
      await this.ui.npcSay(npcId, text.replace('{work}', what));
    } else more = await this.ui.confirm(t.ask, t.askYes, t.askNo);
    this.session.answerBuilder(more);
    // Ele vai embora andando até a saída; o Market (se ela quis mais serviço) abre enquanto ele sai.
    const npc = this.npcs.get(npcId);
    this.npcs.delete(npcId);
    if (npc) void this.walkOutAndLeave(npc);
    if (more) this.ui.openConstruction(true);
  }

  /**
   * Um NPC indo embora a pé: anda pelas células livres (desvia de móveis e da fita) até a saída e some lá. No café, a
   * saída é a porta da rua (world.goHomeDoors); nos outros mapas, a ponta mais perto da linha dele. Sem caminho, some no lugar.
   */
  private async walkOutAndLeave(npc: NpcSprite): Promise<void> {
    this.sceneHold = false; // a conversa acabou: ela já pode andar
    const ts = this.map.tileSize;
    const from: Cell = [Math.floor(npc.x / ts), Math.floor(npc.y / ts)];
    const home = this.map.id === this.session.content.map.id;
    const door = home ? this.map.doors.find((d) => this.session.content.world.goHomeDoors.includes(d.id)) : undefined;
    const exit: Cell = door ? door.at : [from[0] < this.map.cols / 2 ? 0 : this.map.cols - 1, from[1]];
    const path = findPath(this.map.solid, from, exit);
    for (const corner of path ? smoothPath(this.map.solid, path) : []) {
      if (!npc.active) return;
      await npc.walkStraight(corner);
    }
    if (npc.active) await npc.leave();
  }

  // ---------- Roteiros (ScriptStage) ----------

  spawnNpc(npcId: string, at: Cell, facing: Facing = 'down', exact = false): void {
    const def = this.session.content.npcs[npcId];
    if (!def) return;
    // `exact`: quem senta no banco fica em cima dele (o lugar livre mais perto seria na frente).
    const [c, r] = exact ? at : this.openSpot(at, npcId);
    this.npcs.get(npcId)?.destroy();
    // Num roteiro, a mesma pessoa parada na rua por uma chegada de gato (ex.: a Neusa dando a dica) sai de cena, para não
    // ficar em dobro (no fim do roteiro, a chegada é desenhada de novo).
    if (this.scripts.isRunning()) {
      for (const a of this.arrivalActors) {
        if (!(a instanceof NpcSprite) || a.def.id !== npcId) continue;
        a.setVisible(false);
        this.stageCleared = true;
      }
    }
    const ts = this.map.tileSize;
    const npc = new NpcSprite(this, def, c * ts + ts / 2, (r + 1) * ts - 4, ts);
    npc.face(facing);
    this.npcs.set(npcId, npc);
  }

  /**
   * NPC andando numa cena: pelas células livres, desviando dos móveis, da personagem e dos outros NPCs (dá a volta
   * em quem estiver no caminho). Sem caminho livre (alguém tapando a porta), anda direto como antes.
   */
  async npcWalk(npcId: string, goal: Cell): Promise<void> {
    const npc = this.npcs.get(npcId);
    if (!npc) return;
    const to = this.openSpot(goal, npcId);
    const ts = this.map.tileSize;
    const from: Cell = [Math.floor(npc.x / ts), Math.floor(npc.y / ts)];
    const others = [...this.npcs].filter(([id]) => id !== npcId).map(([, n]): Cell => [Math.floor(n.x / ts), Math.floor(n.y / ts)]);
    const onPlayer = this.playerCells().some(([c, r]) => c === to[0] && r === to[1]);
    let grid = this.solidWith([...this.playerCells(), ...others], to);
    let path = onPlayer ? null : findPath(grid, from, to);
    if (!path) {
      // Ela é que tapa a passagem: dá um passo para o lado (uma célula livre fora do caminho dele) e ele passa.
      grid = this.solidWith(others, to);
      const around = findPath(grid, from, to);
      const aside = around && this.stepAsideCell(around);
      if (aside) {
        await this.playerWalk(aside);
        path = around;
      }
    }
    // Nem assim (obstáculo dos dois lados): anda direto, para a cena nunca travar.
    if (!path) return npc.walkTo(to);
    // Em linha reta (também na diagonal) sempre que o caminho deixa: sem as voltas em degrau da grade.
    for (const corner of smoothPath(grid, path)) {
      if (!npc.active) return;
      await npc.walkStraight(corner);
    }
  }

  /** O lugar marcado na cena, ou o livre mais perto se uma peça do mapa está ali (e sem outra pessoa nele). */
  private openSpot(at: Cell, npcId?: string): Cell {
    const ts = this.map.tileSize;
    return this.session.openSpot(this.map.id, at, [...this.npcs].filter(([id]) => id !== npcId).map(([, n]): Cell => [Math.floor(n.x / ts), Math.floor(n.y / ts)]));
  }

  /** Uma célula livre perto dela que não está no caminho do NPC (para ela sair da frente), ou null. */
  private stepAsideCell(path: readonly Cell[]): Cell | null {
    // Ela ocupa mais de uma célula (os pés): a célula escolhida e a vizinha de cima e do lado também ficam fora do caminho.
    const onPath = (c: number, r: number) => path.some(([pc, pr]) => Math.abs(pc - c) <= 1 && pr <= r && pr >= r - 1);
    const [pc, pr] = this.feetCell();
    for (let d = 1; d <= 4; d++) {
      for (const [dc, dr] of [[0, d], [0, -d], [d, 0], [-d, 0], [d, d], [-d, d], [d, -d], [-d, -d]] as const) {
        const [c, r] = [pc + dc, pr + dr];
        if (this.map.solid[r]?.[c] === false && !onPath(c, r) && ![...this.npcs.values()].some((n) => Math.floor(n.x / this.map.tileSize) === c && Math.floor(n.y / this.map.tileSize) === r)) return [c, r];
      }
    }
    return null;
  }

  /** A grade de colisão do mapa com estas células ocupadas a mais (menos o destino). */
  private solidWith(cells: readonly Cell[], except?: Cell): boolean[][] {
    const solid = this.map.solid.map((row) => [...row]);
    for (const [c, r] of cells) {
      if (except && c === except[0] && r === except[1]) continue;
      if (solid[r]?.[c] !== undefined) solid[r]![c] = true;
    }
    return solid;
  }

  async npcAct(npcId: string, anim: string, ms: number): Promise<void> {
    await this.npcs.get(npcId)?.act(anim, ms);
  }

  npcFace(npcId: string, facing: Facing): void {
    this.npcs.get(npcId)?.face(facing);
  }

  /**
   * O NPC vai para o lado da personagem (direita ou esquerda, a célula livre mais perto dele) e os dois ficam de lado,
   * um virado para o outro: conversa natural, em vez de ficar de frente para a tela.
   */
  async npcBeside(npcId: string): Promise<void> {
    const npc = this.npcs.get(npcId);
    if (!npc) return;
    const ts = this.map.tileSize;
    const [pc, pr] = this.feetCell();
    const at: Cell = [Math.floor(npc.x / ts), Math.floor(npc.y / ts)];
    const others = [...this.npcs].filter(([id]) => id !== npcId).map(([, n]): Cell => [Math.floor(n.x / ts), Math.floor(n.y / ts)]);
    const busy = (c: number, r: number) => this.map.solid[r]?.[c] !== false || others.some(([oc, or]) => oc === c && or === r);
    const spots = ([[pc + 1, pr], [pc - 1, pr]] as Cell[])
      .filter(([c, r]) => (c === at[0] && r === at[1]) || !busy(c, r))
      .sort((a, b) => Math.abs(a[0] - at[0]) + Math.abs(a[1] - at[1]) - (Math.abs(b[0] - at[0]) + Math.abs(b[1] - at[1])));
    const spot = spots[0];
    if (spot && (spot[0] !== at[0] || spot[1] !== at[1])) await this.npcWalk(npcId, spot);
    const nc = spot ? spot[0] : at[0];
    const nr = spot ? spot[1] : at[1];
    // Virados um para o outro: de lado quando estão na mesma linha; senão, pelo lado que está mais longe.
    const dx = nc - pc;
    const dy = nr - pr;
    const towardNpc: Facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    const opposite: Record<Facing, Facing> = { left: 'right', right: 'left', up: 'down', down: 'up' };
    this.player.face(towardNpc);
    npc.face(opposite[towardNpc]);
  }

  async npcLeave(npcId: string): Promise<void> {
    const npc = this.npcs.get(npcId);
    this.npcs.delete(npcId);
    await npc?.leave();
  }

  playerWalk(to: Cell): Promise<void> {
    const [c, r] = this.openSpot(to);
    const ts = this.map.tileSize;
    return new Promise((resolve) => (this.autoWalk = { x: c * ts + ts / 2, y: (r + 1) * ts - 8, resolve }));
  }

  playerFace(facing: Facing): void {
    this.player.face(facing);
  }

  enter(mapId: string, spawn: Cell, facing: Facing, npcs: { npc: string; at: Cell; facing?: Facing }[]): Promise<void> {
    return new Promise((resolve) => {
      const cam = this.cameras.main;
      cam.fadeOut(FADE_MS * 2, 43, 29, 26);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.session.enter(mapId);
        this.loadMap(mapId, spawn, facing);
        npcs.forEach((n) => this.spawnNpc(n.npc, n.at, n.facing));
        cam.fadeIn(FADE_MS * 2, 43, 29, 26);
        cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => resolve());
      });
    });
  }

  showItem(itemId: string): Promise<void> {
    return this.ui.showItem(itemId);
  }

  fireworks(ms: number): void {
    this.fireworksFx.play(ms, this.session.content.festive.newYear.fireworks);
  }

  /** A fita da inauguração (ph_opening_ribbon, 3 tiles): estendida na porta; no corte, o laço some e cada lado cai. */
  ribbon(action: 'show' | 'cut', at?: Cell): Promise<void> {
    const pieces = this.ribbonPieces;
    this.ribbonPieces = [];
    if (action === 'cut') {
      if (pieces.length < 3) return Promise.resolve();
      const [left, mid, right] = pieces as [Phaser.GameObjects.Image, Phaser.GameObjects.Image, Phaser.GameObjects.Image];
      services().audio.jingle('inauguration'); // o jingle da inauguração no corte
      return new Promise((resolve) => {
        this.tweens.add({ targets: mid, alpha: 0, y: mid.y + 6, duration: 350 });
        this.tweens.add({ targets: left, angle: 50, alpha: 0, duration: 700, delay: 120, ease: 'Quad.easeIn' });
        this.tweens.add({ targets: right, angle: -50, alpha: 0, duration: 700, delay: 120, ease: 'Quad.easeIn', onComplete: () => {
          pieces.forEach((p) => p.destroy());
          resolve();
        } });
      });
    }
    pieces.forEach((p) => p.destroy());
    const def = this.session.content.catalog.tiles['ph_opening_ribbon'];
    if (!def || !at) return Promise.resolve();
    const ts = this.map.tileSize;
    const first = frameOf(this.session.content.catalog, def);
    const depth = ySortDepth((at[1] + 1) * ts - 1);
    // O lado esquerdo gira pela ponta de fora (o pedestal da esquerda); o direito, pela da direita.
    this.ribbonPieces = [0, 1, 2].map((k) => {
      const img = addTileImage(this, (at[0] + k) * ts, at[1] * ts, def.sheet, first + k).setDepth(depth);
      if (k === 0) img.setOrigin(0, 0).setPosition(at[0] * ts, at[1] * ts);
      if (k === 2) img.setOrigin(1, 0).setPosition((at[0] + 3) * ts, at[1] * ts);
      return img;
    });
    return Promise.resolve();
  }

  until(check: () => boolean): Promise<void> {
    return new Promise((resolve) => this.waiters.push({ until: check, resolve }));
  }

  untilIdle(): Promise<void> {
    return new Promise((resolve) => this.waiters.push({ until: () => !this.ui.isBusy() && !this.changingMap && !this.ridingBus, resolve }));
  }

  wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  /** O gato vem até a célula e senta (desiste depois de alguns segundos, se algo bloquear). */
  async catWalk(catId: string, [c, r]: Cell): Promise<void> {
    const cat = this.cats.find((x) => x.catId === catId);
    if (!cat) return;
    cat.goEat([c, r], this.time.now);
    for (let t = 0; t < 5000; t += 100) {
      const [cc, cr] = cat.cell();
      if (cc === c && cr === r) break;
      await this.wait(100);
    }
  }

  /** O NPC vai até o lado do gato (o lado livre mais perto) e fica de frente para ele. */
  async npcToCat(npcId: string, catId: string): Promise<void> {
    const npc = this.npcs.get(npcId);
    const cat = this.cats.find((c) => c.catId === catId);
    if (!npc || !cat) return;
    cat.stay(9000, this.time.now);
    const [cc, cr] = cat.cell();
    const solid = this.map.solid;
    const free = ([c, r]: Cell) => r >= 0 && c >= 0 && r < solid.length && c < solid[0]!.length && !solid[r]![c];
    const ts = this.map.tileSize;
    const options: { cell: Cell; face: Facing }[] = [
      { cell: [cc - 1, cr], face: 'right' },
      { cell: [cc + 1, cr], face: 'left' },
      { cell: [cc, cr + 1], face: 'up' },
      { cell: [cc, cr - 1], face: 'down' },
    ];
    const pick = options
      .filter((o) => free(o.cell))
      .sort((a, b) => Math.hypot(a.cell[0] * ts - npc.x, a.cell[1] * ts - npc.y) - Math.hypot(b.cell[0] * ts - npc.x, b.cell[1] * ts - npc.y))[0];
    if (!pick) return;
    await npc.walkTo(pick.cell);
    npc.face(pick.face);
    cat.setFlipX(pick.face === 'left');
  }

  /** Balão de emoção que sobe um pouco em cima de alguém ("player", NPC ou gato). */
  emote(who: string, balloon: string, ms: number): Promise<void> {
    const target: { x: number; y: number; top: number } | undefined =
      who === 'player'
        ? { x: this.player.x, y: this.player.y, top: 60 }
        : this.npcs.has(who)
          ? { x: this.npcs.get(who)!.x, y: this.npcs.get(who)!.y, top: this.npcs.get(who)!.def.frameHeight / (this.npcs.get(who)!.def.resolution ?? 1) - 2 }
          : (() => {
              const cat = this.cats.find((c) => c.catId === who);
              return cat ? { x: cat.x, y: cat.y, top: 26 } : undefined;
            })();
    if (!target) return Promise.resolve();
    const icon = emoteImage(this, target.x + 6, target.y - target.top, balloon).setOrigin(0.5, 1).setDepth(100_000);
    this.tweens.add({ targets: icon, y: icon.y - 4, duration: 300, ease: 'Quad.easeOut' });
    return new Promise((resolve) =>
      this.time.delayedCall(ms, () => {
        this.tweens.add({ targets: icon, alpha: 0, duration: 200, onComplete: () => (icon.destroy(), resolve()) });
      }),
    );
  }

  /**
   * Teclas "falsas" que levam a jogadora até o alvo do roteiro (primeiro na horizontal). Se ela parar de chegar mais
   * perto (um móvel ou parede no caminho), tenta primeiro na vertical; travou de novo, desiste e fica onde está, e o
   * roteiro segue (antes, ela ficava empurrando a parede para sempre).
   */
  private autoWalkInput(): { up: boolean; down: boolean; left: boolean; right: boolean } {
    const t = this.autoWalk!;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    let dx = t.x - this.player.x;
    let dy = t.y - this.player.y;
    // Passou do alvo num eixo (com poucos quadros por segundo, um passo anda mais que a tolerância): encaixa nesse eixo,
    // senão ela ficava indo e voltando em volta do alvo (o piquenique, no iPhone).
    if (t.lastDx !== undefined && Math.sign(dx) !== 0 && Math.sign(dx) !== Math.sign(t.lastDx) && Math.abs(dx) < 24) {
      body.reset(t.x, this.player.y);
      dx = 0;
    }
    if (t.lastDy !== undefined && Math.sign(dy) !== 0 && Math.sign(dy) !== Math.sign(t.lastDy) && Math.abs(dy) < 24) {
      body.reset(this.player.x, t.y);
      dy = 0;
    }
    t.lastDx = dx;
    t.lastDy = dy;
    const done = () => {
      this.autoWalk = null;
      t.resolve();
      return NO_INPUT;
    };
    if (Math.abs(dx) <= 1.5 && Math.abs(dy) <= 1.5) {
      body.reset(t.x, t.y);
      return done();
    }
    const dist = Math.abs(dx) + Math.abs(dy);
    const now = this.time.now;
    if (t.best === undefined || dist < t.best - 1) {
      t.best = dist;
      t.since = now;
    } else if (now - (t.since ?? now) > AUTOWALK_STUCK_MS) {
      if (t.verticalFirst) return done();
      t.verticalFirst = true;
      t.best = dist;
      t.since = now;
    }
    const vertical = Math.abs(dy) > 1.5 && (t.verticalFirst || Math.abs(dx) <= 1.5);
    if (vertical) return { up: dy < 0, down: dy > 0, left: false, right: false };
    return { up: false, down: false, left: dx < 0, right: dx > 0 };
  }

  // ---------- Para testes e depuração ----------

  isScriptRunning(): boolean {
    return this.scripts.isRunning();
  }


  playerState(): { x: number; y: number; depth: number; map: string } {
    return { x: this.player.x, y: this.player.y, depth: this.player.depth, map: this.map.id };
  }

  teleportPlayer(col: number, row: number): void {
    this.placePlayer(col, row);
  }

  /** Vai direto para um mapa (como se tivesse passado pela porta). */
  /** Debug (F9): redesenha o mapa do zero depois de mudar a história ou os cômodos; com mapId, vai para ele. */
  debugReload(mapId?: string): void {
    this.ui.skipDialogue();
    if (mapId && mapId !== this.session.location()) return this.goTo(mapId);
    this.loadMap(this.session.location(), this.feetCell());
  }

  goTo(mapId: string, spawn?: Cell): void {
    this.session.enter(mapId);
    this.loadMap(mapId, spawn);
  }

  /** Para testes: confirma a caixa de nome. */
  confirmNaming(): void {
    this.ui.confirmNaming();
  }

  catCount(): number {
    return this.cats.length;
  }

  sessionState() {
    return this.session.state;
  }
}

/** Louça direto nas mãos (sem bandeja): a base fica tanto abaixo do meio das mãos (px lógicos). */
const DISH_HAND_LIFT = 3;
/** Gato no colo, de lado: quanto ele desce em relação ao ponto das mãos (pixels do jogo). */
const CAT_SIDE_DROP = 5;
/** Vassoura na mão: quanto ela deita além do desenho (graus). */
const BROOM_TILT = 22;
/** Olhando de lado, sujeira mais de meio tile acima dos pés: varre na diagonal de cima. */
const SWEEP_UP_PX = 16;
/** Câmera: quanto do caminho até ela anda a cada quadro (1 = presa nela, sem atraso). */
const CAMERA_LERP = 0.14;
/** Quantas moedinhas pulam de quem paga. */
const COIN_BURST = 3;

/** Variante do gato do mini game: o pedido, ou o primeiro abrigado, ou o gato de rua do prólogo. */
function miniGameCatVariant(scene: WorldScene, catId?: string): string {
  const id = catId ?? scene.session.shelteredCats()[0] ?? 'cat.first_stray';
  return scene.session.catLook(id) ?? 'ruivo';
}

/** Já abriu a pausa do F5 neste carregamento da página (voltar ao mundo depois não pausa de novo). */
let reloadPauseShown = false;

/** Em desenvolvimento, deixa a cena acessível no console e no Playwright. */
function exposeDebug(scene: WorldScene): void {
  (window as unknown as { __biscuitPaws: unknown }).__biscuitPaws = { world: scene, cafe: scene };
  // ?minijogo=chase[&dificuldade=hard]: abre o mini game direto (atalho de teste).
  const q = new URLSearchParams(window.location.search);
  const id = q.get('minijogo');
  if (id) {
    const d = q.get('dificuldade');
    scene.time.delayedCall(300, () => void scene.openMiniGame(id, { difficulty: d === 'easy' || d === 'hard' ? d : 'normal' }));
  }
}

/**
 * Ícone "se recompondo" de reserva (sem a folha de ícones): balãozinho creme com um raio verde (desenhado em 2x; a
 * cena usa escala 0.5). A arte é o ícone "recompondo" da folha de 64 px.
 */
function recoverIconTexture(scene: Phaser.Scene): string {
  const key = 'icon-recover';
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x5a3a28, 1).fillCircle(16, 15, 14);
  g.fillStyle(0xfff6e4, 1).fillCircle(16, 15, 12);
  g.fillStyle(0xfff6e4, 1).fillTriangle(11, 25, 17, 25, 9, 31);
  g.fillStyle(0x5a3a28, 1).fillTriangle(9, 31, 10, 28, 12, 29);
  g.fillStyle(0x5aa04a, 1).fillPoints([
    { x: 18, y: 5 }, { x: 10, y: 17 }, { x: 15, y: 17 }, { x: 13, y: 26 }, { x: 22, y: 13 }, { x: 17, y: 13 }, { x: 20, y: 5 },
  ], true);
  g.generateTexture(key, 32, 32);
  g.destroy();
  return key;
}
