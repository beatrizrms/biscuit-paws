import type { Cell } from './map';
import type { RequestsState } from './requests';
import type { GatheringsState } from './gatherings';
// Save versionado com migrações. Puro: sem Phaser, DOM ou window.
// Regras em docs/DATA_CONTRACTS.md: só IDs e números; IDs que sumiram são ignorados com aviso.
import { newConstruction, type ConstructionState } from './construction';
import type { HandItem } from './carry';
import { HOTBAR_SIZE, newHotbar } from './hotbar';
import type { GameState, PlacedItem } from './state';
import { DEFAULT_PRONOUN, isPronoun } from './pronoun';
import { isBusinessStage } from './business';
import { cleanPlayerName, normalizeAppearance, type CharacterData } from './appearance';
import { normalizeRoomsState, type RoomsData } from './rooms';
import { WEEK, type Schedule } from './schedule';
import type { ArrivalsState } from './arrivals';
import type { CatDef } from './cats';
import { newFestivals, type ActivityResult, type FestivalsState } from './festival';
import type { ReputationState } from './reputation';
import { normalizeStats } from './stats';
import type { MilestonesState } from './milestones';
import { normalizeAchievements } from './achievements';
import { normalizeRecipeBook } from './recipeBook';
import type { SantaRecord, SantaResult } from './secretSanta';
import type { HalloweenRecord, HalloweenResult } from './halloween';
import { newClinic, type Aftercare, type CatClinicStage, type ClinicState } from './clinic';
import { normalizeAdoptionOnline } from './adoptionOnline';
import { newCed, type CedState } from './ced';
import type { CampaignState } from './cedCampaign';
import type { Crowdfund } from './crowdfund';
import type { CatRepro } from './repro';
import type { FriendState, GiftReaction, SocialState } from './friendship';

export const SAVE_SCHEMA_VERSION = 45;

export interface SaveV45 extends GameState {
  schemaVersion: 45;
  savedAt: string;
}

type RawSave = Record<string, unknown>;

/**
 * Migradores: MIGRATIONS[n] transforma um save da versão n na versão n + 1.
 * Ao mudar o formato: suba SAVE_SCHEMA_VERSION, escreva o migrador e guarde
 * um fixture da versão antiga em tests/fixtures/.
 */
const MIGRATIONS: Record<number, (save: RawSave) => RawSave> = {
  /** v1 -> v2: entra a reforma do pintor (superfície -> acabamento). Saves antigos começam sem reforma. */
  1: (save) => ({ ...save, schemaVersion: 2, finishes: {} }),
  /** v2 -> v3: entram a rua e a sujeira. Saves antigos estavam dentro do café, que fica sem sujeira (já arrumado). */
  2: (save) => ({ ...save, schemaVersion: 3, location: 'map.cafe_main', visited: ['map.street', 'map.cafe_main'], cleaned: ['*'] }),
  /** v3 -> v4: gatos com nome e mapa; corações entre pares. Saves antigos não tinham gatos. */
  3: (save) => ({ ...save, schemaVersion: 4, cats: {}, relationships: {} }),
  /** v4 -> v5: hora do dia (ciclo dia/noite). Saves antigos ficam às 8h. */
  4: (save) => ({ ...save, schemaVersion: 5, time: 8 * 60 }),
  /** v5 -> v6: dia em que cada marco terminou, relógios da história, resumo do dia e pedidos da vila. */
  5: (save) => ({
    ...save,
    schemaVersion: 6,
    story: { ...(save.story as object), completedOn: {} },
    timers: {},
    today: { earned: 0, jobs: 0 },
    jobs: { active: [], progress: {}, doneOn: {} },
  }),
  /** v6 -> v7: compras do catálogo chegam pelo correio. Saves antigos não têm entregas. */
  6: (save) => ({ ...save, schemaVersion: 7, deliveries: [] }),
  /** v7 -> v8: cardápio, doses abertas, louça, mãos, superfícies e atendimento. A louça da Gabi entra no estoque ao abrir o jogo. */
  7: (save) => ({
    ...save,
    schemaVersion: 8,
    menu: [],
    pantryOpen: {},
    dishes: { cup: 0, glass: 0, plate: 0 },
    hands: [],
    surfaces: [],
    service: { customers: [], preps: [], nextCustomerAt: null, nextCustomerId: 1, served: 0 },
  }),
  /** v8 -> v9: bandeja, pia como estação, etapas de preparo e preferências dos clientes. */
  8: (save) => {
    const service = (save.service ?? {}) as { preps?: Record<string, unknown>[]; customers?: Record<string, unknown>[] };
    return {
      ...save,
      schemaVersion: 9,
      tray: false,
      sink: { load: { cup: 0, glass: 0, plate: 0 }, washing: null },
      service: {
        ...service,
        preps: (service.preps ?? []).map((p) => ({ step: 0, quality: 'simple', ...p })),
        customers: (service.customers ?? []).map((c) => ({ favorite: null, wantsPremium: false, ...c })),
      },
    };
  },
  /** v9 -> v10: barra de itens. Começa vazia; a vassoura (e outras ferramentas) entra sozinha ao abrir o jogo. */
  9: (save) => ({ ...save, schemaVersion: 10, hotbar: newHotbar() }),
  /**
   * v10 -> v11: estágio do negócio. Saves antigos começam "fechado"; ao abrir, a sessão avança sozinha
   * para "funcionamento parcial" se o café já tem o mínimo (data/business.json). Inaugurar é um marco novo.
   */
  10: (save) => ({ ...save, schemaVersion: 11, business: 'closed' }),
  /** v11 -> v12: nome e aparência da protagonista. Saves antigos ficam sem nome e com a aparência padrão. */
  11: (save) => ({ ...save, schemaVersion: 12, player: { name: '', appearance: null } }),
  /**
   * v12 -> v13: o dia em que cada gato foi abrigado (app "Meus gatos": dias no café), a saúde e a doença, e o fiado.
   * Nos saves antigos o único gato abrigado é o do prólogo, que chega no dia 1, saudável (saúde 80 = health.start).
   */
  12: (save) => ({
    ...save,
    schemaVersion: 13,
    cats: Object.fromEntries(Object.entries((save.cats ?? {}) as Record<string, object>).map(([id, c]) => [id, { shelteredOn: 1, health: 80, sickness: null, ...c }])),
    debt: 0,
  }),
  /** v13 -> v14: cômodos e passagens. Saves antigos: tudo no estado inicial dos dados (o salão como estiver). */
  13: (save) => ({ ...save, schemaVersion: 14, rooms: {}, doors: {} }),
  /** v14 -> v15: horário de funcionamento escolhido pela jogadora. Saves antigos: o padrão dos dados. */
  14: (save) => ({ ...save, schemaVersion: 15, schedule: null }),
  /** v15 -> v16: reputação felina. Saves antigos começam no valor inicial dos dados (parseSave preenche). */
  15: (save) => ({ ...save, schemaVersion: 16, reputation: null }),
  /** v16 -> v17: feira de adoção. Saves antigos: nenhuma feira em andamento nem feita. */
  16: (save) => ({ ...save, schemaVersion: 17, fair: null }),
  /** v17 -> v18: chegadas de gatos e gatos gerados. Saves antigos: nenhuma chegada nem gato gerado. */
  17: (save) => ({ ...save, schemaVersion: 18, arrivals: null, catDefs: {} }),
  /** v18 -> v19: dicas "E" do tutorial (quantas vezes usou cada tipo de coisa). Saves antigos: o tutorial começa de novo. */
  18: (save) => ({ ...save, schemaVersion: 19, hintUses: {} }),
  /** v19 -> v20: felicidade e higiene dos gatos. Saves antigos: todo gato começa com 70 nos dois (o care.start de hoje). */
  19: (save) => ({
    ...save,
    schemaVersion: 20,
    cats: Object.fromEntries(Object.entries((save.cats ?? {}) as Record<string, object>).map(([id, c]) => [id, { happiness: 70, hygiene: 70, ...c }])),
  }),
  /** v20 -> v21: ela ou ele (escolha do criador). Saves antigos: ela (o jogo foi escrito assim até aqui). */
  20: (save) => ({ ...save, schemaVersion: 21, player: { ...((save.player ?? {}) as object), pronoun: DEFAULT_PRONOUN } }),
  /**
   * v21 -> v22: a feira de adoção vira um festival (fest.adoption_fair). Panfletos -> preparação; marcada -> marcada;
   * a estação da última feira vira o primeiro dia dela (30 dias por estação naquela época); o dia em que aconteceu fica.
   */
  21: (save) => {
    const { fair, ...rest } = save as RawSave & { fair?: { stage?: string; day?: number | null; done?: string[]; lastSeason?: number | null; heldOn?: number | null } | null };
    const id = 'fest.adoption_fair';
    const f = fair ?? {};
    const active =
      f.stage === 'flyers' ? { id, stage: 'prep', day: null, done: f.done ?? [], results: [] }
      : f.stage === 'scheduled' && typeof f.day === 'number' ? { id, stage: 'scheduled', day: f.day, done: f.done ?? [], results: [] }
      : null;
    const last = typeof f.lastSeason === 'number' ? { [id]: f.lastSeason * 30 + 1 } : {};
    const heldOn = typeof f.heldOn === 'number' ? { id, day: f.heldOn } : null;
    return { ...rest, schemaVersion: 22, festivals: { active, last, heldOn } };
  },
  /** v22 -> v23: a melhor foto (foto perfeita). Saves antigos: nenhuma foto ainda. */
  22: (save) => ({ ...save, schemaVersion: 23, bestPhoto: null }),
  /** v23 -> v24: lista de compras (app Notas). Saves antigos: lista vazia. */
  23: (save) => ({ ...save, schemaVersion: 24, shoppingList: [] }),
  /**
   * v24 -> v25: obras com o construtor (o pintor que deixava pronto na hora saiu). Saves antigos: o reparo interno
   * conta como feito se as 4 superfícies do café já tinham acabamento novo; o externo, se a fachada tinha. Nenhuma obra.
   */
  24: (save) => {
    const f = (save.finishes ?? {}) as Record<string, string>;
    const repaired = [
      ...(['surface.wallpaper', 'surface.wainscot', 'surface.hall_floor', 'surface.counter_floor'].every((s) => f[s]) ? ['inside'] : []),
      ...(f['surface.facade'] ? ['outside'] : []),
    ];
    return { ...save, schemaVersion: 25, construction: { repaired, quote: null, job: null, askPending: false, cells: {} } };
  },
  /**
   * v25 -> v26: despensa. Saves antigos: os ingredientes da mochila já estavam "no café" (as receitas usavam de
   * lá); a leitura (pantry null) passa todos para a despensa, para o café não parar.
   */
  25: (save) => ({ ...save, schemaVersion: 26, pantry: null }),
  /**
   * v26 -> v27: estatísticas do café (app Café em números e selos). Saves antigos começam do zero (o total de
   * atendidos já existia em service.served e os gatos já abrigados vêm de cats).
   */
  26: (save) => ({ ...save, schemaVersion: 27, stats: null }),
  /**
   * v27 -> v28: selos do café. Saves antigos: nenhum anotado; a leitura marca catchUp e a primeira conferida da sessão
   * anota os que já valem sem avisar nem dar presente (as receitas já estavam destrancadas por clientes atendidos).
   */
  27: (save) => ({ ...save, schemaVersion: 28, milestones: null }),
  /** v28 -> v29: baús do café (a caixa pet). Saves antigos não têm nenhum: começam vazios. */
  28: (save) => ({ ...save, schemaVersion: 29, petBoxes: {} }),
  /** v29 -> v30: vitrines da confeitaria. Saves antigos: nenhuma vitrine com doces. */
  29: (save) => ({ ...save, schemaVersion: 30, displays: {} }),
  /** v30 -> v31: lava-louças. Saves antigos não têm nenhuma. */
  30: (save) => ({ ...save, schemaVersion: 31, washers: {} }),
  /** v31 -> v32: desgaste dos equipamentos (quebra e conserto). Saves antigos: tudo novo, contador do zero. */
  31: (save) => ({ ...save, schemaVersion: 32, wear: {} }),
  /** v32 -> v33: caixa de enfeites de Natal. Saves antigos: caixa vazia. */
  32: (save) => ({ ...save, schemaVersion: 33, xmasBox: {} }),
  /** v33 -> v34: amigo secreto de Natal. Saves antigos: nenhum ainda. */
  33: (save) => ({ ...save, schemaVersion: 34, secretSanta: null }),
  /** v34 -> v35: gato que acabou de chegar (cats[].settling). Saves antigos: todos já estão de boa. */
  34: (save) => ({ ...save, schemaVersion: 35 }),
  /**
   * v35 -> v36: castração e consulta de entrada (clinic.ts). Saves antigos: clínica zerada; os gatos ganham o estado
   * reprodutivo ao carregar (session: sorteio com semente pelo id), sem consulta pendente (já estão com os outros).
   */
  35: (save) => ({ ...save, schemaVersion: 36, clinic: null }),
  /** v36 -> v37: CED e a vaquinha pelo CatPay (ced.ts). Saves antigos: CED desligada (a Fernanda chama quando a condição valer). */
  36: (save) => ({ ...save, schemaVersion: 37, ced: null }),
  /** v37 -> v38: a arte antiga dos gatos (Cosy Cats) saiu; gato gerado com cor antiga ganha a pelagem nova parecida. */
  37: (save) => {
    const defs = (save.catDefs ?? {}) as Record<string, { variant?: string }>;
    const catDefs = Object.fromEntries(Object.entries(defs).map(([id, d]) => [id, d && typeof d.variant === 'string' && OLD_VARIANTS[d.variant] ? { ...d, variant: OLD_VARIANTS[d.variant] } : d]));
    return { ...save, schemaVersion: 38, catDefs };
  },
  /** v38 -> v39: Noite das Abóboras (halloween.ts). Saves antigos: nenhuma festa ainda. */
  38: (save) => ({ ...save, schemaVersion: 39, halloween: null }),
  /** v39 -> v40: a caixa do correio fica onde ela soltou (deliveries[].at). Saves antigos: no canto de sempre (a sessão põe). */
  39: (save) => ({ ...save, schemaVersion: 40 }),
  /** v40 -> v41: amizade com os vizinhos e a SocialVilla (friendship.ts). Saves antigos: nada descoberto, feed vazio. */
  40: (save) => ({ ...save, schemaVersion: 41, friends: {}, social: { feed: [], seen: [] } }),
  /** v41 -> v42: o dia em que cada receita entrou (as receitas nas conquistas). Saves antigos: as conhecidas sem o dia. */
  41: (save) => ({ ...save, schemaVersion: 42, recipesOn: {} }),
  /** v42 -> v43: adoção on-line pela SocialVilla (adoptionOnline.ts). Saves antigos: ainda sem a ideia. */
  42: (save) => ({ ...save, schemaVersion: 43, adoptionOnline: null }),
  /** v43 -> v44: o corpo da personagem (feminino ou masculino). Saves antigos: o feminino, o único que existia. */
  43: (save) => {
    const player = (save.player ?? {}) as { appearance?: object | null };
    return { ...save, schemaVersion: 44, player: { ...player, appearance: player.appearance ? { ...player.appearance, body: 'female' } : null } };
  },
  /** v44 -> v45: conquistas colecionáveis (as que já valem entram juntas ao abrir) e o livro de receitas (a ideia vem na próxima vez no salão). */
  44: (save) => ({ ...save, schemaVersion: 45, achievements: { earned: {}, counts: {}, partySeasons: [], catchUp: true }, recipeBook: { startedOn: null } }),
};

const REACTIONS = new Set(['loved', 'liked', 'neutral', 'disliked']);
const isInt = (n: unknown): n is number => Number.isInteger(n);

/** Amizade (v41): só gostos com reação conhecida e números inteiros. */
function normalizeFriends(raw: unknown): Record<string, FriendState> {
  const out: Record<string, FriendState> = {};
  for (const [npc, f] of Object.entries((raw ?? {}) as Record<string, Partial<FriendState> | null>)) {
    if (!f || typeof f !== 'object') continue;
    const tastes = Object.fromEntries(Object.entries(f.tastes ?? {}).filter((e): e is [string, GiftReaction] => REACTIONS.has(String(e[1]))));
    out[npc] = { tastes, ...(isInt(f.giftWeek) ? { giftWeek: f.giftWeek } : {}), ...(isInt(f.giftsInWeek) ? { giftsInWeek: f.giftsInWeek } : {}), ...(isInt(f.chatDay) ? { chatDay: f.chatDay } : {}), ...(Array.isArray(f.rewards) ? { rewards: (f.rewards as unknown[]).filter(isInt) } : {}), ...(isInt(f.rushDay) ? { rushDay: f.rushDay } : {}), ...(isInt(f.rushLeft) ? { rushLeft: f.rushLeft } : {}), ...(isInt(f.perkDay) ? { perkDay: f.perkDay } : {}) };
  }
  return out;
}

/** SocialVilla (v41): posts publicados (id e dia) e vistos (ids). Post que sumiu dos dados: a sessão ignora. */
function normalizeSocial(raw: unknown): SocialState {
  const s = (raw ?? {}) as Partial<SocialState>;
  return {
    feed: (Array.isArray(s.feed) ? s.feed : []).filter((f) => f && typeof f.post === 'string' && isInt(f.day)).map((f) => ({ post: f.post, day: f.day })),
    seen: (Array.isArray(s.seen) ? s.seen : []).filter((p): p is string => typeof p === 'string'),
  };
}

/** Cor antiga do Cosy Cats -> a pelagem nova mais parecida (migração v38). */
const OLD_VARIANTS: Record<string, string> = {"biscuit": "siames", "custard": "creme", "domino": "frajola", "freckle": "red_point", "hazel": "tigrado", "marmalade": "ruivo", "midnight": "preto", "misty": "cinza", "patches": "tricolor", "pebble": "lynx_point", "snowdrop": "branco", "toffee": "escaminha"};

export function serializeSave(state: GameState, now: Date): string {
  const save: SaveV45 = { schemaVersion: 45, savedAt: now.toISOString(), ...state };
  return JSON.stringify(save);
}

export interface LoadResult {
  state: GameState;
  warnings: string[];
}

/** IDs que existem no conteúdo atual (o resto é ignorado ao carregar). */
export interface KnownIds {
  items: ReadonlySet<string>;
  finishes: ReadonlySet<string>;
  surfaces: ReadonlySet<string>;
  maps: ReadonlySet<string>;
  cats: ReadonlySet<string>;
  jobs: ReadonlySet<string>;
  recipes: ReadonlySet<string>;
  /** Doenças de data/health.json (doença que sumiu: o gato fica saudável). */
  diseases: ReadonlySet<string>;
  /** Onde começar se o local salvo não existir mais. */
  startMap: string;
  /** Opções da aparência (escolha que sumiu volta ao padrão). */
  character: CharacterData;
  /** Cômodos e passagens (estado que sumiu volta ao inicial). */
  rooms: RoomsData;
  /** Reputação de quem não tem (saves antigos). */
  reputationStart?: number;
  /** Itens que não ficam na mochila (inBag false): num save antigo, saem dela e viram a marca received.<id>. */
  notInBag?: ReadonlySet<string>;
  /** Ingredientes (tag ingredient): na migração da despensa, saem da mochila. */
  ingredients?: ReadonlySet<string>;
  /** Chegadas de data/arrivals.json (a que sumiu sai da fila). */
  arrivals?: ReadonlySet<string>;
  /** Festivais de data/festivals.json (o em andamento que sumiu é esquecido). */
  festivals?: ReadonlySet<string>;
  /** Selos de data/milestones.json (o que sumiu é esquecido). */
  milestones?: ReadonlySet<string>;
  /** Conquistas de data/achievements.json (a que sumiu é esquecida). */
  achievements?: ReadonlySet<string>;
}

/** Lê um save de qualquer versão conhecida e devolve o estado atual. */
export function parseSave(json: string, known: KnownIds): LoadResult {
  let save = JSON.parse(json) as RawSave;
  let version = Number(save.schemaVersion);
  if (!Number.isInteger(version) || version < 1) throw new Error('Save sem schemaVersion válida');
  if (version > SAVE_SCHEMA_VERSION) throw new Error(`Save da versão ${version}, mais nova que este jogo (${SAVE_SCHEMA_VERSION})`);
  while (version < SAVE_SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new Error(`Falta o migrador da versão ${version}`);
    save = migrate(save);
    version++;
  }

  const migrated = (save as { pantry?: unknown }).pantry === null;
  const v2 = save as unknown as Partial<SaveV45>;
  // Gatos gerados pelas chegadas: a definição vem no próprio save e conta como gato conhecido.
  const catDefs = normalizeCatDefs(v2.catDefs);
  const knownCat = (id: string) => known.cats.has(id) || !!catDefs[id];
  // A chave da padaria e o presente da Gabi não ficam mais na mochila: viram a marca de que chegaram.
  for (const id of known.notInBag ?? []) {
    if (!v2.inventory?.[id]) continue;
    delete (v2.inventory as Record<string, number>)[id];
    v2.flags = { ...(v2.flags ?? {}), [`received.${id}`]: true };
  }
  // Migração da despensa (v26): os ingredientes saem da mochila e entram na despensa.
  const migratedPantry: Record<string, number> = {};
  if (migrated && v2.inventory) {
    for (const [id, n] of Object.entries(v2.inventory)) {
      if (!known.ingredients?.has(id)) continue;
      migratedPantry[id] = n;
      delete (v2.inventory as Record<string, number>)[id];
    }
  }
  const warnings: string[] = [];
  const knownItem = (id: string, where: string) => {
    if (known.items.has(id)) return true;
    warnings.push(`${where}: item "${id}" não existe mais; ignorado`);
    return false;
  };

  // Bebida de receita que sumiu ou item que sumiu: o objeto da mão/superfície é ignorado.
  const knownHand = (h: HandItem) =>
    h.kind === 'item' || h.kind === 'heavy' ? known.items.has(h.item) : h.kind === 'drink' || h.kind === 'wip' || h.kind === 'cake' ? known.recipes.has(h.recipe) : h.kind === 'cat' ? knownCat(h.catId) : true;
  const inventory: Record<string, number> = {};
  for (const [id, qty] of Object.entries(v2.inventory ?? {})) {
    if (knownItem(id, 'inventário') && qty > 0) inventory[id] = qty;
  }

  const finishes: Record<string, string> = {};
  for (const [surface, finish] of Object.entries(v2.finishes ?? {})) {
    if (known.surfaces.has(surface) && known.finishes.has(finish)) finishes[surface] = finish;
    else warnings.push(`reforma: "${surface}" -> "${finish}" não existe mais; volta ao original`);
  }

  const state: GameState = {
    day: v2.day ?? 1,
    time: typeof v2.time === 'number' && v2.time >= 0 ? v2.time : 8 * 60,
    money: v2.money ?? 0,
    flags: { ...(v2.flags ?? {}) },
    inventory,
    ...(v2.bought && typeof v2.bought === 'object' ? { bought: Object.fromEntries(Object.entries(v2.bought as Record<string, unknown>).filter(([id, n]) => known.items.has(id) && Number.isInteger(n) && (n as number) > 0)) as Record<string, number> } : {}),
    ...(v2.openingPrep && typeof v2.openingPrep === 'object' ? { openingPrep: { posters: (Array.isArray(v2.openingPrep.posters) ? v2.openingPrep.posters : []).filter((x: unknown): x is string => typeof x === 'string'), invited: (Array.isArray(v2.openingPrep.invited) ? v2.openingPrep.invited : []).filter((x: unknown): x is string => typeof x === 'string'), ...(Number.isInteger(v2.openingPrep.posterDay) ? { posterDay: v2.openingPrep.posterDay as number } : {}), ...(Number.isInteger(v2.openingPrep.inviteDay) ? { inviteDay: v2.openingPrep.inviteDay as number } : {}), ...(Number.isInteger(v2.openingPrep.openedOn) ? { openedOn: v2.openingPrep.openedOn as number } : {}), ...(Number.isInteger(v2.openingPrep.steps) ? { steps: v2.openingPrep.steps as number } : {}) } } : {}),
    ...(Array.isArray(v2.hallDialogues) ? { hallDialogues: (v2.hallDialogues as unknown[]).filter((x): x is string => typeof x === 'string') } : {}),
    ...(v2.marketStagesOn && typeof v2.marketStagesOn === 'object' ? { marketStagesOn: Object.fromEntries(Object.entries(v2.marketStagesOn as Record<string, unknown>).filter((e): e is [string, number] => Number.isInteger(e[1]))) } : {}),
    ...(v2.goalStepsDone && typeof v2.goalStepsDone === 'object' ? { goalStepsDone: Object.fromEntries(Object.entries(v2.goalStepsDone as Record<string, unknown>).filter((e): e is [string, number] => Number.isInteger(e[1]))) } : {}),
    placed: (v2.placed ?? []).filter((p) => knownItem(p.item, `móvel ${p.uid}`)).map((p) => normalizePlaced(p, known)),
    nextUid: v2.nextUid ?? 1,
    story: { completed: [...(v2.story?.completed ?? [])], completedOn: { ...(v2.story?.completedOn ?? {}) } },
    cats: Object.fromEntries(
      Object.entries(v2.cats ?? {})
        .filter(([id]) => {
          if (knownCat(id)) return true;
          warnings.push(`gato "${id}" não existe mais; ignorado`);
          return false;
        })
        .map(([id, c]) => {
          const s = c.sickness;
          // Doença que sumiu dos dados: o gato fica saudável (com aviso).
          const sickness = s && known.diseases.has(s.disease) ? { ...s, treatment: s.treatment ? { ...s.treatment } : null } : null;
          if (s && !sickness) warnings.push(`doença "${s.disease}" não existe mais; ${id} ficou saudável`);
          // Felicidade e higiene fora de 0..100 (ou quebradas): somem, e a leitura usa o valor inicial (care.ts: careOf).
          const care = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 100 ? Math.round(v) : undefined);
          const { happiness: _h, hygiene: _g, settling: _s, repro: _r, tests: _t, clinic: _c, aftercare: _a, cold: _f, ...rest } = c;
          const happiness = care(c.happiness);
          const hygiene = care(c.hygiene);
          return [
            id,
            {
              ...rest,
              shelteredOn: Number.isInteger(c.shelteredOn) && c.shelteredOn >= 1 ? c.shelteredOn : 1,
              health: typeof c.health === 'number' ? c.health : 80,
              sickness,
              ...(happiness !== undefined ? { happiness } : {}),
              ...(hygiene !== undefined ? { hygiene } : {}),
              ...(c.settling === true ? { settling: true } : {}),
              ...(typeof c.cold === 'number' && c.cold >= 0 ? { cold: Math.round(c.cold) } : {}),
              ...(Number.isInteger(c.settleFails) && (c.settleFails as number) > 0 ? { settleFails: c.settleFails as number } : {}),
              ...catClinicFields(c),
            },
          ];
        }),
    ),
    relationships: { ...(v2.relationships ?? {}) },
    finishes,
    location: v2.location && known.maps.has(v2.location) ? v2.location : known.startMap,
    visited: (v2.visited ?? []).filter((m) => known.maps.has(m)),
    cleaned: [...(v2.cleaned ?? [])],
    timers: { ...(v2.timers ?? {}) },
    today: { earned: v2.today?.earned ?? 0, jobs: v2.today?.jobs ?? 0 },
    jobs: {
      active: (v2.jobs?.active ?? []).filter((id) => {
        if (known.jobs.has(id)) return true;
        warnings.push(`pedido "${id}" não existe mais; ignorado`);
        return false;
      }),
      progress: Object.fromEntries(Object.entries(v2.jobs?.progress ?? {}).filter(([id]) => known.jobs.has(id))),
      doneOn: Object.fromEntries(Object.entries(v2.jobs?.doneOn ?? {}).filter(([id]) => known.jobs.has(id))),
    },
    deliveries: (v2.deliveries ?? [])
      .filter((d) => knownItem(d.item, `entrega ${d.uid}`))
      .map((d) => {
        const { at, ...rest } = d;
        const cell = Array.isArray(at) && at.length === 2 && at.every(Number.isInteger) ? { at: [at[0], at[1]] as Cell } : {};
        return { ...rest, ...(rest.stage === 'inside' ? cell : {}) };
      }),
    menu: (v2.menu ?? []).filter((id) => {
      if (known.recipes.has(id)) return true;
      warnings.push(`cardápio: receita "${id}" não existe mais; saiu do quadro`);
      return false;
    }),
    pantryOpen: Object.fromEntries(Object.entries(v2.pantryOpen ?? {}).filter(([id]) => known.items.has(id))),
    pantry: Object.fromEntries(
      Object.entries(v2.pantry ?? migratedPantry).filter((e): e is [string, number] => known.items.has(e[0]) && typeof e[1] === 'number' && e[1] > 0),
    ),
    // Baús: só os de móveis que continuam no café e itens que existem; quantidade positiva.
    petBoxes: Object.fromEntries(
      Object.entries(v2.petBoxes ?? {})
        .filter(([uid]) => (v2.placed ?? []).some((pl) => pl.uid === uid))
        .map(([uid, box]) => [uid, Object.fromEntries(Object.entries(box ?? {}).filter((e): e is [string, number] => knownItem(e[0], `caixa ${uid}`) && typeof e[1] === 'number' && Number.isInteger(e[1]) && e[1] > 0))]),
    ),
    dishes: { cup: v2.dishes?.cup ?? 0, glass: v2.dishes?.glass ?? 0, plate: v2.dishes?.plate ?? 0 },
    hands: (v2.hands ?? []).filter((h) => knownHand(h)),
    surfaces: (v2.surfaces ?? []).filter((s) => knownHand(s.item)).map((s) => ({ at: [s.at[0], s.at[1]] as [number, number], item: s.item })),
    service: {
      customers: (v2.service?.customers ?? []).filter((c) => !c.recipe || known.recipes.has(c.recipe)),
      preps: (v2.service?.preps ?? []).filter((p) => known.recipes.has(p.recipe)),
      nextCustomerAt: v2.service?.nextCustomerAt ?? null,
      nextCustomerId: v2.service?.nextCustomerId ?? 1,
      served: v2.service?.served ?? 0,
      ...(Number.isInteger(v2.service?.servedAtOpening) && v2.service!.servedAtOpening! >= 0 ? { servedAtOpening: v2.service!.servedAtOpening } : {}),
      ...(v2.service?.today && Number.isInteger(v2.service.today.day) && Array.isArray(v2.service.today.schedule?.days) ? { today: { day: v2.service.today.day, schedule: v2.service.today.schedule } } : {}),
    },
    tray: v2.tray === true,
    // Desgaste: só de móveis que continuam no café; números estranhos são descartados.
    wear: Object.fromEntries(
      Object.entries(v2.wear ?? {})
        .filter(([uid, w]) => (v2.placed ?? []).some((pl) => pl.uid === uid) && Number.isInteger(w?.uses) && w.uses >= 0 && Number.isInteger(w?.breaksAt) && w.breaksAt >= 1)
        .map(([uid, w]) => [uid, { uses: w.uses, breaksAt: w.breaksAt, ...(w.broken ? { broken: true } : {}), ...(typeof w.repairUntil === 'number' ? { repairUntil: w.repairUntil } : {}) }]),
    ),
    // Lava-louças: só as que continuam no café (louça de uma que sumiu se perde).
    washers: Object.fromEntries(
      Object.entries(v2.washers ?? {})
        .filter(([uid]) => (v2.placed ?? []).some((pl) => pl.uid === uid))
        .map(([uid, w]) => [
          uid,
          {
            load: { cup: w?.load?.cup ?? 0, glass: w?.load?.glass ?? 0, plate: w?.load?.plate ?? 0 },
            washing: w?.washing ? { readyAt: w.washing.readyAt, load: { cup: w.washing.load?.cup ?? 0, glass: w.washing.load?.glass ?? 0, plate: w.washing.load?.plate ?? 0 } } : null,
          },
        ]),
    ),
    sink: {
      load: { cup: v2.sink?.load?.cup ?? 0, glass: v2.sink?.load?.glass ?? 0, plate: v2.sink?.load?.plate ?? 0 },
      washing: v2.sink?.washing ? { readyAt: v2.sink.washing.readyAt, load: { ...v2.sink.washing.load } } : null,
    },
    hotbar: {
      slots: Array.from({ length: HOTBAR_SIZE }, (_, i) => {
        const id = v2.hotbar?.slots?.[i] ?? null;
        return id && known.items.has(id) ? id : null;
      }),
      active: Number.isInteger(v2.hotbar?.active) && v2.hotbar!.active >= -1 && v2.hotbar!.active < HOTBAR_SIZE ? v2.hotbar!.active : 0, // -1: a mão livre
    },
    business: isBusinessStage(v2.business) ? v2.business : 'closed',
    debt: typeof v2.debt === 'number' && v2.debt > 0 ? v2.debt : 0,
    player: {
      name: typeof v2.player?.name === 'string' ? cleanPlayerName(v2.player.name) : '',
      appearance: v2.player?.appearance ? normalizeAppearance(known.character, v2.player.appearance).appearance : null,
      pronoun: isPronoun(v2.player?.pronoun) ? v2.player.pronoun : DEFAULT_PRONOUN,
    },
    ...normalizeRoomsState(known.rooms, { rooms: v2.rooms, doors: v2.doors }),
    festivals: normalizeFestivals(v2.festivals, known.festivals, warnings),
    requests: normalizeRequests(v2.requests),
    bestPhoto: normalizeBestPhoto(v2.bestPhoto, knownCat),
    construction: normalizeConstruction(v2.construction, known),
    shoppingList: [...new Set((Array.isArray(v2.shoppingList) ? v2.shoppingList : []).filter((id): id is string => typeof id === 'string' && known.items.has(id)))],
    arrivals: normalizeArrivals(v2.arrivals, known.arrivals, knownCat),
    catDefs,
    clinic: normalizeClinic(v2.clinic),
    ced: normalizeCed(v2.ced),
    adoptionOnline: normalizeAdoptionOnline(v2.adoptionOnline, knownCat),
    hintUses: Object.fromEntries(
      Object.entries(v2.hintUses ?? {}).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isInteger(e[1]) && e[1] > 0),
    ),
    reputation: normalizeReputation(v2.reputation, known.reputationStart ?? 0),
    stats: normalizeStats(v2.stats, (id) => known.items.has(id)),
    milestones: normalizeMilestones(v2.milestones, known.milestones),
    achievements: normalizeAchievements(v2.achievements, known.achievements),
    recipeBook: normalizeRecipeBook(v2.recipeBook),
    // Vitrines: só as de móveis posicionados, com receitas que existem e fatias inteiras.
    // Caixa de Natal: só itens que existem, em quantidades inteiras.
    secretSanta: normalizeSanta(v2.secretSanta, known.items),
    halloween: normalizeHalloween(v2.halloween, known.items),
    friends: normalizeFriends(v2.friends),
    social: normalizeSocial(v2.social),
    recipesOn: Object.fromEntries(Object.entries((v2.recipesOn ?? {}) as Record<string, unknown>).filter((e): e is [string, number] => known.recipes.has(e[0]) && isInt(e[1]))),
    gatherings: Object.fromEntries(
      Object.entries((v2.gatherings ?? {}) as Record<string, { year?: unknown; stage?: unknown }>).filter(
        ([, r]) => r && Number.isInteger(r.year) && ['invited', 'done', 'missed'].includes(String(r.stage)),
      ),
    ) as GatheringsState,
    xmasBox: Object.fromEntries(Object.entries((v2.xmasBox ?? {}) as Record<string, unknown>).filter((e): e is [string, number] => known.items.has(e[0]) && Number.isInteger(e[1]) && (e[1] as number) > 0)),
    displays: Object.fromEntries(
      Object.entries(v2.displays ?? {})
        .filter(([uid]) => (v2.placed ?? []).some((p) => p.uid === uid))
        .map(([uid, slots]) => [
          uid,
          (Array.isArray(slots) ? slots : [])
            .filter((d) => d && known.recipes.has(d.recipe) && Number.isInteger(d.portions) && d.portions >= 1)
            .map((d) => ({ recipe: d.recipe, portions: d.portions, ...(d.quality === 'premium' ? { quality: 'premium' as const } : {}) })),
        ])
        .filter(([, slots]) => (slots as unknown[]).length > 0),
    ),
    schedule: validSchedule(v2.schedule)
      ? {
          days: [...v2.schedule.days],
          open: v2.schedule.open,
          close: v2.schedule.close,
          // Almoço: campo opcional (sem ele, o do horário padrão); null = sem almoço.
          ...(v2.schedule.lunch === null || (typeof v2.schedule.lunch === 'string' && /^\d{1,2}:\d{2}$/.test(v2.schedule.lunch)) ? { lunch: v2.schedule.lunch } : {}),
          // A duração do almoço escolhida no app (opcional: sem ela, a padrão).
          ...(typeof v2.schedule.lunchMinutes === 'number' && Number.isInteger(v2.schedule.lunchMinutes) && v2.schedule.lunchMinutes > 0 ? { lunchMinutes: v2.schedule.lunchMinutes } : {}),
        }
      : null,
    // Energia: campo opcional (sem ele, cheia); valor estranho é descartado.
    ...(typeof v2.energy === 'number' && Number.isFinite(v2.energy) && v2.energy >= 0 ? { energy: v2.energy } : {}),
    ...(typeof v2.lastCoffeeAt === 'number' && Number.isFinite(v2.lastCoffeeAt) ? { lastCoffeeAt: v2.lastCoffeeAt } : {}),
    // Cortinas abertas: campo opcional (sem ele, fechadas); só ids em texto.
    ...(typeof v2.litterMissedDays === 'number' && Number.isInteger(v2.litterMissedDays) && v2.litterMissedDays > 0 ? { litterMissedDays: v2.litterMissedDays } : {}),
    // Poeira do dia em lugar sorteado: campo opcional (sem ele, o lugar do mapa); só células de números inteiros.
    ...(v2.dirtAt && typeof v2.dirtAt === 'object'
      ? {
          dirtAt: Object.fromEntries(
            Object.entries(v2.dirtAt as Record<string, unknown>).filter(
              (e): e is [string, [number, number]] => Array.isArray(e[1]) && e[1].length === 2 && e[1].every((n) => Number.isInteger(n)),
            ),
          ),
        }
      : {}),
    ...(Array.isArray(v2.openCurtains) ? { openCurtains: [...new Set(v2.openCurtains.filter((id: unknown): id is string => typeof id === 'string'))] } : {}),
  };
  if (v2.location && !known.maps.has(v2.location)) warnings.push(`local "${v2.location}" não existe mais; volta ao início`);
  return { state, warnings };
}

/** Selos: só ids com o dia (número inteiro); sem o campo (save antigo), catchUp. */
function normalizeMilestones(m: unknown, known?: ReadonlySet<string>): MilestonesState {
  if (!m || typeof m !== 'object') return { reached: {}, catchUp: true };
  const x = m as Partial<MilestonesState>;
  const reached = Object.fromEntries(Object.entries(x.reached ?? {}).filter((e): e is [string, number] => (!known || known.has(e[0])) && Number.isInteger(e[1]) && e[1] >= 1));
  return { reached, ...(x.catchUp === true ? { catchUp: true } : {}) };
}

/** Definições de gatos gerados (só as com o formato certo). */
function normalizeCatDefs(defs: unknown): Record<string, CatDef> {
  const out: Record<string, CatDef> = {};
  for (const [id, d] of Object.entries((defs ?? {}) as Record<string, Partial<CatDef>>)) {
    if (!d || typeof d.variant !== 'string' || typeof d.personality !== 'string') continue;
    out[id] = {
      id,
      variant: d.variant,
      personality: d.personality,
      nameSuggestions: Array.isArray(d.nameSuggestions) ? d.nameSuggestions.filter((n): n is string => typeof n === 'string') : [],
      ...(d.adoptionTraits ? { adoptionTraits: { ...d.adoptionTraits } } : {}),
      tags: Array.isArray(d.tags) ? d.tags.filter((t): t is string => typeof t === 'string') : [],
    };
  }
  return out;
}

/** Chegadas salvas (as que sumiram dos dados saem da fila; a em andamento que sumiu é cancelada). */
function normalizeArrivals(a: unknown, knownArrivals: ReadonlySet<string> | undefined, knownCat: (id: string) => boolean): ArrivalsState {
  const x = a as Partial<ArrivalsState> | null | undefined;
  const ok = (id: unknown): id is string => typeof id === 'string' && (!knownArrivals || knownArrivals.has(id));
  const act = x?.active;
  const active =
    act && ok(act.id) && typeof act.catId === 'string' && knownCat(act.catId)
      ? {
          id: act.id,
          catId: act.catId,
          condition: String(act.condition ?? 'healthy'),
          startedOn: Number(act.startedOn) || 1,
          step: Number(act.step) || 0,
          ...(typeof act.startedAt === 'number' ? { startedAt: act.startedAt } : {}),
          ...(typeof act.leaderId === 'string' && knownCat(act.leaderId) ? { leaderId: act.leaderId } : {}),
          ...(typeof act.tip === 'number' ? { tip: act.tip } : {}),
          ...(typeof act.fed === 'number' ? { fed: act.fed } : {}),
          // (needs: a espera na porta por ração/cobertor/vet saiu; o gato de um save antigo entra no café no próximo minuto.)
          ...(act.treated ? { treated: true } : {}),
          ...(typeof act.fedOn === 'number' ? { fedOn: act.fedOn } : {}),
          ...(Array.isArray(act.extraCats) ? { extraCats: act.extraCats.filter((id): id is string => typeof id === 'string' && knownCat(id)) } : {}),
        }
      : null;
  return {
    active,
    queue: Array.isArray(x?.queue) ? x.queue.filter(ok) : [],
    last: Object.fromEntries(Object.entries(x?.last ?? {}).filter(([id, d]) => ok(id) && typeof d === 'number')),
    nextOn: typeof x?.nextOn === 'number' ? x.nextOn : null,
    seq: typeof x?.seq === 'number' && x.seq >= 0 ? x.seq : 0,
    shelterPool: Array.isArray(x?.shelterPool) ? x.shelterPool.filter((id): id is string => typeof id === 'string' && knownCat(id)) : [],
    ...(x?.retryOn ? { retryOn: Object.fromEntries(Object.entries(x.retryOn).filter(([id, d]) => ok(id) && typeof d === 'number')) } : {}),
  };
}

/** Festivais salvos; o evento em andamento que sumiu dos dados é esquecido. */
/** Pedidos dos amigos: só os que ainda existem nos dados (o id some, o pedido some). Saves antigos: nenhum. */
function normalizeRequests(r: unknown): RequestsState {
  const x = r as Partial<RequestsState> | null | undefined;
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  return {
    active: (Array.isArray(x?.active) ? x.active : []).filter((a) => a && typeof a.id === 'string' && num(a.since) && num(a.progress)).map((a) => ({ id: a.id, since: a.since, progress: a.progress })),
    done: Object.fromEntries(Object.entries(x?.done ?? {}).filter(([, n]) => num(n))),
    nextOn: num(x?.nextOn) ? (x!.nextOn as number) : null,
    // A visita marcada (o amigo ainda vai passar para pedir); saves antigos não têm.
    ...(x?.visit && typeof x.visit.id === 'string' && num(x.visit.on) && num(x.visit.at) ? { visit: { id: x.visit.id, on: x.visit.on, at: x.visit.at } } : {}),
  };
}

function normalizeFestivals(f: unknown, known: ReadonlySet<string> | undefined, warnings: string[]): FestivalsState {
  const x = f as Partial<FestivalsState> | null | undefined;
  if (!x || typeof x !== 'object') return newFestivals();
  const num = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) ? n : null);
  const ok = (id: unknown): id is string => typeof id === 'string' && (!known || known.has(id));
  const strings = (a: unknown) => (Array.isArray(a) ? a.filter((v): v is string => typeof v === 'string') : []);
  let active: FestivalsState['active'] = null;
  const a = x.active;
  if (a && ok(a.id) && (a.stage === 'prep' || (a.stage === 'scheduled' && num(a.day) !== null))) {
    const results = Array.isArray(a.results)
      ? a.results.filter((r): r is ActivityResult => !!r && typeof r.game === 'string' && ['fail', 'ok', 'great'].includes(r.outcome) && typeof r.coins === 'number')
      : [];
    active = {
      id: a.id,
      stage: a.stage,
      day: num(a.day),
      done: strings(a.done),
      results: results.map(({ setup, contest, ...r }) => ({
        ...r,
        ...(contest && typeof contest.catId === 'string' && typeof contest.theme === 'string' && typeof contest.rank === 'number' ? { contest: { catId: contest.catId, theme: contest.theme, rank: contest.rank } } : {}),
        skipped: !!r.skipped,
        ...(setup && Array.isArray(setup.cats) && typeof setup.visitors === 'number' && typeof setup.extraFamilies === 'number'
          ? { setup: { cats: strings(setup.cats), visitors: setup.visitors, extraFamilies: setup.extraFamilies } }
          : {}),
      })),
    };
  } else if (a) warnings.push(`festival "${String(a.id)}" não existe mais; esquecido`);
  const last = Object.fromEntries(Object.entries(x.last ?? {}).filter((e): e is [string, number] => ok(e[0]) && num(e[1]) !== null));
  const h = x.heldOn;
  const heldOn = h && ok(h.id) && num(h.day) !== null ? { id: h.id, day: h.day } : null;
  const held = Object.fromEntries(Object.entries(x.held ?? {}).filter((e): e is [string, number] => ok(e[0]) && num(e[1]) !== null && e[1] > 0));
  return { active, last, heldOn, ...(Object.keys(held).length ? { held } : {}) };
}

/** A melhor foto salva (quebrada = nenhuma); gatos que sumiram saem da lista. */
/** Móvel posicionado: só os campos que existem; areia do dia e o estoque do automático (inteiros, item conhecido). */
function normalizePlaced(p: PlacedItem, known: KnownIds): PlacedItem {
  const out: PlacedItem = { uid: p.uid, item: p.item, at: [p.at[0], p.at[1]] };
  if (Number.isInteger(p.refilledOn)) out.refilledOn = p.refilledOn;
  if (Number.isInteger(p.plantedOn)) out.plantedOn = p.plantedOn;
  if (Number.isInteger(p.stock) && p.stock! > 0 && p.stockItem && known.items.has(p.stockItem)) {
    out.stock = p.stock;
    out.stockItem = p.stockItem;
  }
  return out;
}

function normalizeBestPhoto(p: unknown, knownCat: (id: string) => boolean): GameState['bestPhoto'] {
  const x = p as Partial<NonNullable<GameState['bestPhoto']>> | null | undefined;
  if (!x || typeof x.pose !== 'string' || typeof x.score !== 'number' || typeof x.day !== 'number') return null;
  const catIds = Array.isArray(x.catIds) ? x.catIds.filter((id): id is string => typeof id === 'string' && knownCat(id)) : [];
  return { pose: x.pose, score: x.score, catIds, day: x.day };
}

/** Reputação salva (ou a inicial, em save antigo ou quebrado). */
function normalizeReputation(r: unknown, start: number): ReputationState {
  const x = r as Partial<ReputationState> | null | undefined;
  if (!x || typeof x.value !== 'number' || !Number.isFinite(x.value)) return { value: start, reached: [], log: [] };
  return {
    value: Math.max(0, x.value),
    reached: Array.isArray(x.reached) ? x.reached.filter((id): id is string => typeof id === 'string') : [],
    log: Array.isArray(x.log) ? x.log.filter((e) => e && typeof e.amount === 'number' && typeof e.reason === 'string' && typeof e.day === 'number') : [],
  };
}

/** Horário salvo com o formato certo (as regras de horas a sessão confere; inválido volta ao padrão). */
function validSchedule(s: unknown): s is Schedule {
  const x = s as Schedule | null | undefined;
  const clock = (t: unknown) => typeof t === 'string' && /^\d{1,2}:\d{2}$/.test(t);
  return !!x && Array.isArray(x.days) && x.days.length === WEEK && x.days.every((d) => typeof d === 'boolean') && clock(x.open) && clock(x.close);
}

/** Os IDs conhecidos a partir do conteúdo. */
/** Amigo secreto: registro com ano, quem ela tirou e etapa; item que sumiu dos dados é esquecido. */
function normalizeSanta(raw: unknown, items: ReadonlySet<string>): SantaRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Number.isInteger(r.year) || typeof r.drawn !== 'string' || !['drawn', 'done', 'missed'].includes(r.stage as string)) return null;
  const out: SantaRecord = { year: r.year as number, drawn: r.drawn, stage: r.stage as SantaRecord['stage'] };
  if (['loved', 'liked', 'none'].includes(r.result as string)) out.result = r.result as SantaResult;
  if (typeof r.gift === 'string' && items.has(r.gift)) out.gift = r.gift;
  if (typeof r.giver === 'string') out.giver = r.giver;
  if (typeof r.received === 'string' && items.has(r.received)) out.received = r.received;
  return out;
}

/** A festa de Halloween do save (v39); quebrada = nenhuma. */
function normalizeHalloween(raw: unknown, items: ReadonlySet<string>): HalloweenRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Number.isInteger(r.year) || typeof r.drawn !== 'string' || !['invited', 'done', 'missed'].includes(r.stage as string)) return null;
  const out: HalloweenRecord = { year: r.year as number, drawn: r.drawn, stage: r.stage as HalloweenRecord['stage'] };
  if (['loved', 'liked', 'none'].includes(r.result as string)) out.result = r.result as HalloweenResult;
  if (typeof r.gift === 'string' && items.has(r.gift)) out.gift = r.gift;
  if (r.ate && typeof r.ate === 'object') {
    out.ate = Object.fromEntries(Object.entries(r.ate as Record<string, unknown>).filter((e): e is [string, string | null] => e[1] === null || typeof e[1] === 'string'));
  }
  return out;
}

export function knownIds(content: {
  items: Record<string, unknown>;
  finishes: Record<string, unknown>;
  map: { surfaces?: { id: string }[] };
  maps: Record<string, unknown>;
  cats: Record<string, unknown>;
  jobs: Record<string, unknown>;
  recipes: Record<string, unknown>;
  world: { startMap: string };
  character: CharacterData;
  health: { diseases: { id: string }[] };
  rooms: RoomsData;
  facade?: { surface: { id: string } } | null;
  reputation?: { start: number };
  arrivals?: { arrivals: { id: string }[] };
  festivals?: { id: string }[];
  milestones?: { milestones: { id: string }[] };
  achievements?: { achievements: { id: string }[] };
}): KnownIds {
  return {
    items: new Set(Object.keys(content.items)),
    finishes: new Set(Object.keys(content.finishes)),
    surfaces: new Set([...(content.map.surfaces ?? []).map((s) => s.id), ...(content.facade ? [content.facade.surface.id] : [])]),
    maps: new Set(Object.keys(content.maps)),
    cats: new Set(Object.keys(content.cats)),
    jobs: new Set(Object.keys(content.jobs)),
    recipes: new Set(Object.keys(content.recipes)),
    diseases: new Set(content.health.diseases.map((d) => d.id)),
    startMap: content.world.startMap,
    character: content.character,
    rooms: content.rooms,
    reputationStart: content.reputation?.start ?? 0,
    ...(content.arrivals ? { arrivals: new Set(content.arrivals.arrivals.map((a) => a.id)) } : {}),
    ...(content.festivals ? { festivals: new Set(content.festivals.map((f) => f.id)) } : {}),
    ...(content.milestones ? { milestones: new Set(content.milestones.milestones.map((m) => m.id)) } : {}),
    ...(content.achievements ? { achievements: new Set(content.achievements.achievements.map((a) => a.id)) } : {}),
    notInBag: new Set(Object.entries(content.items).filter(([, i]) => (i as { inBag?: boolean }).inBag === false).map(([id]) => id)),
    ingredients: new Set(Object.entries(content.items).filter(([, i]) => (i as { tags?: string[] }).tags?.includes('ingredient')).map(([id]) => id)),
  };
}

/** Obras (v25): reparos, orçamento e obra só com acabamentos e superfícies que existem; células "col,row" válidas. */
function normalizeConstruction(c: unknown, known: KnownIds): ConstructionState {
  const x = (c ?? {}) as Partial<ConstructionState>;
  const out = newConstruction();
  out.repaired = (Array.isArray(x.repaired) ? x.repaired : []).filter((k): k is 'inside' | 'outside' => k === 'inside' || k === 'outside');
  const job = (j: unknown): ConstructionState['job'] => {
    const v = j as ConstructionState['job'];
    if (!v || !['inside', 'outside', 'finish', 'facade', 'room_open', 'room_clear', 'room_restore'].includes(v.kind)) return null;
    if (v.roomId && !known.rooms.rooms.some((r) => r.id === v.roomId)) return null;
    if (v.finishId && !known.finishes.has(v.finishId)) return null;
    if (v.surfaceId && !known.surfaces.has(v.surfaceId)) return null;
    return v;
  };
  out.quote = job(x.quote);
  out.job = job(x.job);
  out.askPending = x.askPending === true;
  for (const [key, finish] of Object.entries(x.cells ?? {})) if (/^\d+,\d+$/.test(key) && known.finishes.has(finish)) out.cells[key] = finish;
  return out;
}

/** Estado da clínica (v36): consultas, desconto e a agenda (dia -> cirurgias); quebrado ou ausente = zerado. */
function normalizeClinic(c: unknown): ClinicState {
  const x = (c ?? {}) as Partial<ClinicState>;
  const out = newClinic();
  out.consults = Number.isInteger(x.consults) && x.consults! >= 0 ? x.consults! : 0;
  out.friendSaid = x.friendSaid === true;
  out.debt = typeof x.debt === 'number' && x.debt > 0 ? Math.round(x.debt) : 0;
  if (Number.isInteger(x.vouchers) && x.vouchers! > 0) out.vouchers = x.vouchers;
  const deliveries = (Array.isArray(x.deliveries) ? x.deliveries : []).filter((d) => d && typeof d.catId === 'string' && Number.isInteger(d.isolationDays) && Number.isInteger(d.aftercareDays) && Number.isInteger(d.cans))
    .map((d) => ({ catId: d.catId, inPen: d.inPen === true, first: d.first === true, isolationDays: d.isolationDays, aftercareDays: d.aftercareDays, cans: d.cans, inflamed: d.inflamed === true }));
  if (deliveries.length) out.deliveries = deliveries;
  for (const [day, n] of Object.entries(x.surgeries ?? {})) if (/^\d+$/.test(day) && Number.isInteger(n) && n > 0) out.surgeries[day] = n;
  return out;
}

/** Campos da castração no gato (v36), só os bem formados. Sem repro: a sessão sorteia ao carregar. */
function catClinicFields(c: { repro?: unknown; tests?: unknown; clinic?: unknown; aftercare?: unknown; quarantine?: unknown; curedOn?: unknown; neglectDays?: unknown; zeroDays?: unknown; ranAway?: unknown }): { repro?: CatRepro; tests?: Record<string, 'negative' | 'positive'>; clinic?: CatClinicStage; aftercare?: Aftercare; quarantine?: boolean; curedOn?: number; neglectDays?: number; zeroDays?: number; ranAway?: boolean } {
  const out: { repro?: CatRepro; tests?: Record<string, 'negative' | 'positive'>; clinic?: CatClinicStage; aftercare?: Aftercare; quarantine?: boolean; curedOn?: number; neglectDays?: number; zeroDays?: number; ranAway?: boolean } = {};
  const r = c.repro as Partial<CatRepro> | undefined;
  if (
    r &&
    (r.status === 'intact' || r.status === 'neutered') &&
    (r.sex === 'male' || r.sex === 'female') &&
    Number.isFinite(r.birthDay) &&
    typeof r.weightFactor === 'number' &&
    r.weightFactor > 0 &&
    (r.known === 'unknown' || r.known === 'intact' || r.known === 'neutered')
  ) {
    // Marca na orelha é sempre castrado (e se sabe).
    const earTipped = r.earTipped === true;
    out.repro = {
      status: earTipped ? 'neutered' : r.status,
      sex: r.sex,
      birthDay: r.birthDay!,
      weightFactor: r.weightFactor,
      earTipped,
      known: earTipped ? 'neutered' : r.known,
      origin: r.origin === 'colony' ? 'colony' : 'shelter',
    };
  }
  const t = c.tests as Record<string, unknown> | undefined;
  if (t && typeof t === 'object') out.tests = Object.fromEntries(Object.entries(t).filter((e): e is [string, 'negative' | 'positive'] => e[1] === 'negative' || e[1] === 'positive'));
  const st = c.clinic as Partial<{ stage: string; until: number; procedure: string; returnBy: string; complication: boolean; boxed: boolean }> | undefined;
  if (st?.stage === 'intake') out.clinic = { stage: 'intake' };
  else if (st?.stage === 'ward' && Number.isInteger(st.until)) out.clinic = { stage: 'ward', until: st.until!, returnBy: st.returnBy === 'vet' ? 'vet' : 'player', ...(typeof st.procedure === 'string' ? { procedure: st.procedure } : {}) };
  else if (st?.stage === 'isolation' && Number.isInteger(st.until) && typeof st.procedure === 'string') out.clinic = { stage: 'isolation', until: st.until!, procedure: st.procedure, ...(st.complication === true ? { complication: true } : {}), ...(st.boxed === true ? { boxed: true } : {}) };
  const a = c.aftercare as Partial<Aftercare> | undefined;
  if (a && Number.isInteger(a.days) && Number.isInteger(a.dosesGiven)) out.aftercare = { days: a.days!, dosesGiven: a.dosesGiven!, lastDoseDay: Number.isInteger(a.lastDoseDay) ? a.lastDoseDay! : null };
  if (c.quarantine === true) out.quarantine = true;
  if (Number.isInteger(c.curedOn)) out.curedOn = c.curedOn as number;
  if (Number.isInteger(c.neglectDays) && (c.neglectDays as number) > 0) out.neglectDays = c.neglectDays as number;
  if (Number.isInteger(c.zeroDays) && (c.zeroDays as number) > 0) out.zeroDays = c.zeroDays as number;
  if (c.ranAway === true) out.ranAway = true;
  return out;
}

/** Vaquinha do save (v37): só a bem formada (números, listas); quebrada = nenhuma. */
function normalizeCrowdfund(c: unknown): Crowdfund | null {
  const x = c as Partial<Crowdfund> | null;
  if (!x || typeof x.id !== 'string' || typeof x.target !== 'number' || !Array.isArray(x.items)) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return {
    id: x.id,
    purpose: typeof x.purpose === 'string' ? x.purpose : '',
    target: x.target,
    raised: num(x.raised),
    balance: num(x.balance),
    items: x.items.filter((i) => i && typeof i.id === 'string' && typeof i.price === 'number').map((i) => ({ id: i.id, name: String(i.name ?? i.id), price: i.price })),
    deadline: typeof x.deadline === 'number' ? x.deadline : null,
    status: x.status === 'active' || x.status === 'done' || x.status === 'inactive' ? x.status : 'inactive',
    startedOn: num(x.startedOn) || 1,
    donations: (Array.isArray(x.donations) ? x.donations : []).filter((d) => d && typeof d.donor === 'string' && typeof d.amount === 'number'),
    spends: (Array.isArray(x.spends) ? x.spends : []).filter((d) => d && typeof d.item === 'string' && typeof d.amount === 'number'),
    toppedUp: num(x.toppedUp),
  };
}

/** Estado da CED (v37); ausente ou quebrado = desligada. */
function normalizeCed(c: unknown): CedState {
  const x = (c ?? {}) as Partial<CedState>;
  const out = newCed();
  if (x.stage === 'collecting' || x.stage === 'funded' || x.stage === 'ready') out.stage = x.stage;
  out.crowdfund = normalizeCrowdfund(x.crowdfund);
  out.history = (Array.isArray(x.history) ? x.history : []).map(normalizeCrowdfund).filter((v): v is Crowdfund => !!v);
  for (const [k, v] of Object.entries(x.donatedOn ?? {})) if (Number.isInteger(v)) out.donatedOn[k] = v;
  out.scheduled = (Array.isArray(x.scheduled) ? x.scheduled : []).filter((d) => d && typeof d.donor === 'string' && Number.isFinite(d.at) && Number.isFinite(d.amount));
  out.campaignCats = Number.isInteger(x.campaignCats) ? x.campaignCats! : 0;
  out.pendingScene = typeof x.pendingScene === 'string' ? x.pendingScene : null;
  // Sem o dia da campanha (save de antes): a sessão marca quando precisar (ced.campaignDay).
  out.campaignDay = Number.isInteger(x.campaignDay) ? x.campaignDay! : null;
  // A campanha no beco: guardada como veio (cedCampaign.ts confere o que usa); sem ela, null.
  const campaignOk = (v: unknown): v is CampaignState => !!v && typeof v === 'object' && Array.isArray((v as CampaignState).cats) && Number.isInteger((v as CampaignState).day);
  out.campaign = campaignOk(x.campaign) ? x.campaign : null;
  out.pastCampaigns = (Array.isArray(x.pastCampaigns) ? x.pastCampaigns : []).filter(campaignOk);
  // Arrecadando sem vaquinha (save quebrado): volta a desligada.
  if (out.stage === 'collecting' && !out.crowdfund) out.stage = 'off';
  return out;
}
