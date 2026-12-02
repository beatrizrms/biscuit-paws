// Pedidos da vila (bicos) e o jornal do celular ("Vila Hoje"). Puro: sem Phaser, DOM ou window.
// Um pedido tem passos; cada passo pede que a personagem visite pontos do mapa (tecla E ou clique de perto).
// Quem decide aceitar, avançar e pagar é a GameSession; aqui ficam os tipos, a validação e as escolhas do dia.
import type { Cell } from './map';
import { createRng } from './rng';

/** Ponto de um pedido: um lugar do mapa onde ela faz algo. */
export interface JobPoint {
  id: string;
  map: string;
  at: Cell;
  /** Distância máxima (em células) entre os pés e o ponto (padrão 1). */
  reach?: number;
  /** "press": só apertar E; "sweep": varre com a vassoura; "minigame": abre um mini game (o ponto conta se der certo). */
  action: 'press' | 'sweep' | 'minigame';
  /** Com action "minigame": qual jogo, em que dificuldade e, se o jogo usa, com que item (o café da entrega, o petisco). */
  minigame?: { id: string; difficulty: 'easy' | 'normal' | 'hard'; itemId?: string };
  /** Tile desenhado no ponto enquanto ele estiver pendente (ex.: monte de neve). */
  marker?: string;
  /** Quadro de data/emotes.json desenhado no ponto enquanto pendente, no lugar do "!". */
  sprite?: string;
  /** Ícone de data/icons.json desenhado no chão do ponto enquanto pendente (ex.: a caixa para pegar, a mesma do correio). */
  icon?: string;
  /** Item que ela recebe ao fazer o ponto (ex.: a caixa da entrega). */
  gives?: string;
  /** Item que ela entrega ao fazer o ponto (precisa ter). */
  takes?: string;
  /** Sem "!" nem marcador: quem criou o ponto desenha o que ele é (as caixas da CED no beco). */
  quiet?: boolean;
}

export interface JobStep {
  /** Texto que a jogadora vê no balão. */
  text: string;
  /** Pontos que precisam ser feitos (em qualquer ordem) para o passo valer. */
  points: string[];
}

export interface JobDef {
  id: string;
  title: string;
  /** Quem pede (morador, loja). */
  giver: string;
  description: string;
  /** Mapa principal do pedido (para a lista). */
  location: string;
  /** Moedas pagas ao concluir. */
  reward: number;
  /**
   * daily: pode ser feito uma vez por dia; once: uma vez no jogo; sporadic: aparece só em alguns dias (sorteio
   * pelo dia, com a chance de `chance`) e, nesses dias, uma vez.
   */
  repeat: 'daily' | 'once' | 'sporadic';
  /** sporadic: chance (0 a 1) de aparecer num dia. */
  chance?: number;
  /** Condição para aparecer (ex.: depois do prólogo). Usa as condições da história. */
  available?: Record<string, unknown>;
  steps: JobStep[];
}

export interface JobsData {
  schemaVersion: 1;
  /** Quantos pedidos ao mesmo tempo (1 nos primeiros dias). */
  maxActive: number;
  /**
   * Quantos pedidos de todo dia (repeat daily) a vila oferece por dia, sorteados pelo dia (sem o campo: todos). Os
   * esporádicos e os de uma vez só entram além deles.
   */
  offersPerDay?: number;
  points: JobPoint[];
  jobs: JobDef[];
}

/**
 * Pedido esporádico aparece neste dia? Sorteio com semente do id e do dia: o mesmo dia dá sempre a mesma
 * resposta (abrir e fechar o jogo não muda) e cada pedido sorteia separado.
 */
export function sporadicToday(jobId: string, day: number, chance: number): boolean {
  let h = 0;
  for (const ch of jobId) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return createRng((h ^ (day * 2654435761)) >>> 0).next() < chance;
}

/** No máximo quantos pedidos da mesma pessoa entre os oferecidos no dia (enquanto houver de outras). */
const OFFERS_PER_GIVER = 2;

/**
 * Os pedidos de todo dia que a vila oferece neste dia: `count` deles, sorteados com a semente do dia (abrir e fechar o
 * jogo não muda a lista; o dia seguinte traz outros), com no máximo OFFERS_PER_GIVER da mesma pessoa enquanto houver
 * de outras. `jobs`: os que valem hoje (a condição de cada um), feitos ou não.
 */
export function dailyOffers(jobs: readonly { id: string; giver: string }[], day: number, count: number): Set<string> {
  const rng = createRng((day * 2654435761) >>> 0);
  const pool = [...jobs].sort((a, b) => (a.id < b.id ? -1 : 1));
  // Fisher-Yates com o sorteio do dia.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const picked: { id: string; giver: string }[] = [];
  const byGiver = (g: string) => picked.filter((p) => p.giver === g).length;
  for (const j of pool) if (picked.length < count && byGiver(j.giver) < OFFERS_PER_GIVER) picked.push(j);
  // Sobrou vaga (quase tudo da mesma pessoa): completa com o que ficou de fora.
  for (const j of pool) if (picked.length < count && !picked.includes(j)) picked.push(j);
  return new Set(picked.map((p) => p.id));
}

/** Notícia do "Vila Hoje": fixa num dia (`day`) ou do sorteio a partir de um dia (`fromDay`). */
export interface NewsItem {
  id: string;
  headline: string;
  text: string;
  day?: number;
  fromDay?: number;
  /** Só nessa estação (ex.: notícia de neve só no inverno). Sem isso, vale o ano todo. */
  season?: string;
  /** Manchete da história: sai no dia seguinte ao fim deste marco (story.json), no lugar do sorteio. */
  afterBeat?: string;
}

/** Uma dica da Cartilha do gato (uma por dia, no Vila Hoje). */
export interface CatTip {
  id: string;
  title: string;
  text: string;
  /** Só entra na rotação quando vale (ex.: o pote automático, depois da inauguração). */
  when?: unknown;
}

export interface NewsData {
  schemaVersion: 1;
  /** Nome do app no celular. */
  app: string;
  items: NewsItem[];
  /** Cartilha do gato: o título da seção e as dicas, em ordem. */
  tipsTitle?: string;
  tips?: CatTip[];
  /** Notinhas de gato solto pela vila (uma por chegada) e o aviso da primeira vez. */
  catNotes?: CatNotes;
}

/**
 * Gato à vista: enquanto uma chegada espera ser achada, o jornal do dia abre com uma notinha vaga (sem dizer onde).
 * Na primeira vez, quem conversa com ela no passeio avisa do anúncio (a primeira pessoa de firstTip cujo when vale).
 */
export interface CatNotes {
  label: string;
  firstTip: { npc: string; when?: unknown; text: string }[];
  notes: { arrival: string; headline: string; text: string }[];
}

/** A dica da Cartilha do dia: em ordem, uma por dia (dia 1 = a primeira); depois da última, recomeça. */
export function tipForDay(data: NewsData, day: number, holds: (when: unknown) => boolean = () => true): CatTip | null {
  // Só as que já valem para ela (when); a ordem é a dos dados, e no fim recomeça.
  const tips = (data.tips ?? []).filter((t) => t.when === undefined || holds(t.when));
  if (tips.length === 0) return null;
  return tips[(((Math.max(1, day) - 1) % tips.length) + tips.length) % tips.length]!;
}

/** Notícias de um dia: as marcadas para aquele dia; sem nenhuma, uma das outras (as da estação), em rodízio (nunca a mesma em dias seguidos). */
export function newsForDay(data: NewsData, day: number, season?: string, completedOn: Readonly<Record<string, number>> = {}): NewsItem[] {
  // A manchete da história (afterBeat): no dia seguinte ao fim do marco.
  const story = data.items.filter((n) => n.afterBeat !== undefined && completedOn[n.afterBeat] !== undefined && completedOn[n.afterBeat]! + 1 === day);
  const fixed = [...story, ...data.items.filter((n) => n.day === day)];
  if (fixed.length > 0) return fixed;
  const pool = data.items.filter((n) => n.day === undefined && n.afterBeat === undefined && (n.fromDay ?? 1) <= day && (n.season === undefined || season === undefined || n.season === season));
  if (pool.length === 0) return [];
  return [pool[Math.max(0, day) % pool.length]!];
}

export function validateJobs(
  jobs: JobsData,
  news: NewsData,
  refs: { maps: ReadonlySet<string>; items: ReadonlySet<string>; tiles: ReadonlySet<string>; sprites: ReadonlySet<string>; icons?: ReadonlySet<string> },
): string[] {
  const errors: string[] = [];
  if (!(jobs.maxActive >= 1)) errors.push('jobs: maxActive precisa ser 1 ou mais');
  if (jobs.offersPerDay !== undefined && !(Number.isInteger(jobs.offersPerDay) && jobs.offersPerDay >= 1)) errors.push('jobs: offersPerDay precisa ser um inteiro >= 1');
  const pointIds = new Set<string>();
  for (const p of jobs.points) {
    const where = `jobs: ponto "${p.id}"`;
    if (!p.id.startsWith('pt.')) errors.push(`${where}: id deve começar com "pt."`);
    if (pointIds.has(p.id)) errors.push(`${where}: id repetido`);
    pointIds.add(p.id);
    if (!refs.maps.has(p.map)) errors.push(`${where}: mapa inexistente "${p.map}"`);
    if (!['press', 'sweep', 'minigame'].includes(p.action)) errors.push(`${where}: ação inválida "${p.action}"`);
    if (p.action === 'minigame' && !p.minigame) errors.push(`${where}: action "minigame" precisa de "minigame": { id, difficulty }`);
    if (p.marker && !refs.tiles.has(p.marker)) errors.push(`${where}: tile inexistente "${p.marker}"`);
    if (p.sprite && !refs.sprites.has(p.sprite)) errors.push(`${where}: quadro inexistente em emotes.json "${p.sprite}"`);
    if (p.icon && refs.icons && !refs.icons.has(p.icon)) errors.push(`${where}: ícone inexistente em icons.json "${p.icon}"`);
    for (const item of [p.gives, p.takes]) if (item && !refs.items.has(item)) errors.push(`${where}: item inexistente "${item}"`);
  }
  const jobIds = new Set<string>();
  for (const j of jobs.jobs) {
    const where = `jobs: "${j.id}"`;
    if (!j.id.startsWith('job.')) errors.push(`${where}: id deve começar com "job."`);
    if (jobIds.has(j.id)) errors.push(`${where}: id repetido`);
    jobIds.add(j.id);
    if (!refs.maps.has(j.location)) errors.push(`${where}: mapa inexistente "${j.location}"`);
    if (!(j.reward > 0)) errors.push(`${where}: recompensa precisa ser positiva`);
    if (!['daily', 'once', 'sporadic'].includes(j.repeat)) errors.push(`${where}: repeat inválido "${j.repeat}"`);
    if (j.repeat === 'sporadic' && !(j.chance !== undefined && j.chance > 0 && j.chance <= 1)) errors.push(`${where}: sporadic precisa de chance entre 0 e 1`);
    if (j.steps.length === 0) errors.push(`${where}: sem passos`);
    for (const s of j.steps) {
      if (s.points.length === 0) errors.push(`${where}: passo sem pontos`);
      for (const p of s.points) if (!pointIds.has(p)) errors.push(`${where}: ponto inexistente "${p}"`);
    }
  }
  const newsIds = new Set<string>();
  for (const n of news.items) {
    if (!n.id.startsWith('news.')) errors.push(`news: id "${n.id}" deve começar com "news."`);
    if (newsIds.has(n.id)) errors.push(`news: id repetido "${n.id}"`);
    newsIds.add(n.id);
    if (!n.headline || !n.text) errors.push(`news: "${n.id}" sem manchete ou texto`);
  }
  const tipIds = new Set<string>();
  for (const t of news.tips ?? []) {
    if (!t.id.startsWith('tip.')) errors.push(`news: dica "${t.id}" deve começar com "tip."`);
    if (tipIds.has(t.id)) errors.push(`news: dica repetida "${t.id}"`);
    tipIds.add(t.id);
    if (!t.title || !t.text) errors.push(`news: dica "${t.id}" sem título ou texto`);
  }
  if ((news.tips?.length ?? 0) > 0 && !news.tipsTitle) errors.push('news: tips sem tipsTitle');
  return errors;
}
