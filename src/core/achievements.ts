// Conquistas colecionáveis (data/achievements.json, decisão 396): como os badges da Steam, só para colecionar. Cada uma
// sai uma vez, com o dia; nada no jogo espera por elas (as Metas do café, que liberam coisas, são milestones.ts).
// Os números vêm do estado quando dá (gatos, clientes, receitas) e de contadores próprios quando não (petiscos, louça).
// Puro: sem Phaser, DOM ou window.

export const ACHIEVEMENT_STATS = ['sheltered', 'catHearts', 'adoptions', 'cured', 'treats', 'served', 'inaugurated', 'fiveStars', 'dishes', 'bookStarted', 'recipes', 'goodNeighbors', 'neighborHearts', 'cedCampaigns', 'fairsHeld', 'partySeasons', 'newYears', 'jocaTreats', 'lateNights'] as const;
export type AchievementStat = (typeof ACHIEVEMENT_STATS)[number];
/** Os que têm contador próprio no save (o resto sai do estado do jogo). */
export const ACHIEVEMENT_COUNTERS = ['adoptions', 'cured', 'treats', 'fiveStars', 'dishes', 'lateNights'] as const;
export type AchievementCounter = (typeof ACHIEVEMENT_COUNTERS)[number];
export type AchievementValues = Record<AchievementStat, number>;

export interface AchievementDef {
  id: string;
  group: string;
  name: string;
  /** O que fazer (ou, já ganha, o que foi feito). */
  hint: string;
  stat: AchievementStat;
  at?: number;
  /** Só em recipes: a parte das receitas do jogo (0.5 = metade). */
  share?: number;
  /** Aparece como ??? até sair. */
  secret?: boolean;
  /** A moldura (assets/ui/achievements/frame_<frame>.png, 64 x 64). */
  frame: 'bronze' | 'silver' | 'gold';
  /** O desenho do meio (32 x 32). */
  image: string;
}

export interface AchievementsData {
  schemaVersion: number;
  groups: { id: string; name: string }[];
  achievements: AchievementDef[];
}

export interface AchievementsState {
  /** Id -> o dia em que saiu (0: já valia quando as conquistas chegaram ao jogo). */
  earned: Record<string, number>;
  counts: Partial<Record<AchievementCounter, number>>;
  /** Estações em que ela já foi a uma festa. */
  partySeasons: string[];
  /** Save de antes das conquistas: a primeira conferida junta todas num aviso só. */
  catchUp?: boolean;
}

export function newAchievements(): AchievementsState {
  return { earned: {}, counts: {}, partySeasons: [] };
}

export function normalizeAchievements(raw: unknown, known?: ReadonlySet<string>): AchievementsState {
  const x = (raw ?? {}) as Partial<Record<keyof AchievementsState, unknown>>;
  const entries = (o: unknown) => Object.entries((o ?? {}) as Record<string, unknown>).filter((e): e is [string, number] => Number.isInteger(e[1]) && (e[1] as number) >= 0);
  return {
    earned: Object.fromEntries(entries(x.earned).filter(([id]) => !known || known.has(id))),
    counts: Object.fromEntries(entries(x.counts).filter(([k]) => (ACHIEVEMENT_COUNTERS as readonly string[]).includes(k))),
    partySeasons: [...new Set((Array.isArray(x.partySeasons) ? x.partySeasons : []).filter((s): s is string => typeof s === 'string'))],
    ...(x.catchUp === true ? { catchUp: true } : {}),
  };
}

/** Quanto precisa (as de receitas, pela quantidade que o jogo tem). */
export function achievementGoal(a: AchievementDef, totalRecipes: number): number {
  return a.share !== undefined ? Math.ceil(totalRecipes * a.share) : a.at ?? 1;
}

/** As que passaram a valer e ainda não saíram, na ordem dos dados. */
export function newlyEarned(data: AchievementsData, s: AchievementsState, values: AchievementValues, totalRecipes: number): AchievementDef[] {
  return data.achievements.filter((a) => s.earned[a.id] === undefined && values[a.stat] >= achievementGoal(a, totalRecipes));
}

export interface AchievementView {
  def: AchievementDef;
  /** O dia em que saiu (0: antes de existirem), ou null: falta. */
  day: number | null;
  value: number;
  at: number;
  /** Secreta que ainda não saiu: a tela não mostra nome, dica nem progresso. */
  hidden: boolean;
}

export function achievementViews(data: AchievementsData, s: AchievementsState, values: AchievementValues, totalRecipes: number): { group: { id: string; name: string }; items: AchievementView[] }[] {
  return data.groups.map((group) => ({
    group,
    items: data.achievements
      .filter((a) => a.group === group.id)
      .map((def) => {
        const day = s.earned[def.id] ?? null;
        const at = achievementGoal(def, totalRecipes);
        return { def, day, at, value: Math.min(values[def.stat], at), hidden: day === null && def.secret === true };
      }),
  }));
}

export function validateAchievements(data: AchievementsData): string[] {
  const errors: string[] = [];
  const groups = new Set(data.groups.map((g) => g.id));
  const ids = new Set<string>();
  for (const a of data.achievements) {
    const err = (m: string) => errors.push(`achievements: "${a.id}" ${m}`);
    if (!/^achievement\.[a-z0-9_]+$/.test(a.id)) err('deve ser achievement.<nome>');
    if (ids.has(a.id)) err('repetida');
    ids.add(a.id);
    if (!groups.has(a.group)) err(`num grupo que não existe "${a.group}"`);
    if (!a.name || !a.hint) err('sem nome ou sem dica');
    if (!['bronze', 'silver', 'gold'].includes(a.frame)) err(`com moldura que não existe "${a.frame}"`);
    if (!a.image) err('sem desenho');
    if (!(ACHIEVEMENT_STATS as readonly string[]).includes(a.stat)) err(`com stat desconhecido "${a.stat}"`);
    if (a.share !== undefined ? a.stat !== 'recipes' || a.at !== undefined || !(a.share > 0 && a.share <= 1) : !(Number.isInteger(a.at) && a.at! > 0)) err('precisa de at maior que 0 (ou share até 1, só em recipes)');
  }
  return errors;
}
