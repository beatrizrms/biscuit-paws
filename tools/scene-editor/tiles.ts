// A paleta: quais desenhos dá para pôr nesta cena, em que grupo e com que nome.
import { seasonalTile } from '../../src/core/calendar';
import type { RawContent } from '../../src/core/content';
import { isYard, type SceneInfo } from './ops';

export interface PaletteTile {
  tile: string;
  name: string;
  /** Desenho que só existe nesta estação: a peça nasce só nela. */
  only?: string;
  /** Item da loja (as árvores do quintal). */
  item?: string;
}

/** Só servem para grade, para o desenho de um estado ou para testes: não vão na paleta. */
const HIDDEN = /^(snow_(?!monte)|trim_|wall_(?!clock|shelf)|floor_(?!rug)|street_|market_chao|market_parede|vet_piso|vet_parede|yard_grama_[abc]$|yard_pedra|yard_sebe|yard_fundo|yard_brilho|parque_|praca_v[23]_|beco_muro|beco_chao|pl1_|ph_(?!bus_stop|fair)|room_(parede|porta)|fair_)|_(cheia|cheio|vazia|night|cadeado)$/;
const GROUPS: [string, RegExp][] = [
  ['Rua e praça', /^(prop_|praca_|beco_|ph_bus_stop|snow_)/],
  ['Plantas e jardim', /^(yard_|plant|decor_(floreira|regador|vaso|planta|cacto|pendente))/],
  ['Enfeites', /^(decor_|ph_fair|pet_|quarto_quadro)/],
  ['Mercado e clínica', /^(market_|vet_)/],
  ['Fachadas', /^facade_/],
  ['Sujeira', /^dirt_/],
];

/** Os nomes dos desenhos não têm acento, e alguns estão em inglês. */
const WORDS: Record<string, string> = {
  arvore: 'árvore', balcao: 'balcão', balanca: 'balança', balanco: 'balanço', cacamba: 'caçamba', cafe: 'café', chao: 'chão', ceu: 'céu',
  facade: 'fachada', lampada: 'lâmpada', luminaria: 'luminária', macas: 'maçãs', media: 'média', moveis: 'móveis', papeis: 'papéis', praca: 'praça',
  recepcao: 'recepção', rustico: 'rústico', rustica: 'rústica', sofa: 'sofá', topiaria: 'topiária', veterinaria: 'veterinária', window: 'janela', door: 'porta', chair: 'cadeira', table: 'mesa', counter: 'balcão', shelf: 'prateleira', bookshelf: 'estante', round: 'redonda', square: 'quadrada',
  tall: 'alta', left: 'esquerda', right: 'direita', esq: 'esquerdo', dir: 'direito', front: 'frente', back: 'costas', mid: 'meio', single: 'inteiro', plant: 'planta', wall: 'parede', clock: 'relógio', rug: 'tapete', doormat: 'capacho', gondola: 'gôndola', snow: '',
};
const NAMES: Record<string, string> = {
  ph_bus_stop: 'Ponto de ônibus',
  prop_arvore_rua_copada: 'Árvore de rua copada', prop_arvore_rua_aberta: 'Árvore de rua aberta', prop_arvore_rua_estreita: 'Árvore de rua estreita', prop_arvore_rua_inclinada: 'Árvore de rua inclinada', prop_arvore_rua_dupla: 'Árvore de rua dupla', prop_arvore_rua_caida: 'Árvore de rua caída',
  prop_arvore: 'Árvore em canteiro', prop_enfeite_a: 'Enfeite da estação A', prop_enfeite_b: 'Enfeite da estação B', prop_enfeite_c: 'Enfeite da estação C', prop_enfeite_d: 'Enfeite da estação D',
  prop_vaso_planta: 'Vaso de planta', prop_caixa_correio: 'Caixa de correio', prop_caixote_macas: 'Caixote de maçãs', prop_caixote_laranjas: 'Caixote de laranjas', prop_abeto_natal: 'Pinheiro de Natal', prop_lousa_cafe: 'Lousa do café', snow_monte_neve: 'Monte de neve',
  ph_fair_bunting: 'Bandeirinhas', ph_fair_balloons: 'Balões', beco_sacos_lixo: 'Sacos de lixo', praca_hotdog: 'Carrinho de hot dog', praca_pipoca: 'Carrinho de pipoca', praca_banca: 'Banca de jornal', autumn_prop_aboboras: 'Abóboras',
};

/** "prop_vaso_planta" -> "Vaso planta"; com item na loja, o nome dele. */
export function tileName(raw: RawContent, tile: string): string {
  if (NAMES[tile]) return NAMES[tile]!;
  const item = raw.items.items.find((i) => i.tile === tile);
  if (item) return item.name;
  const season = raw.seasons.order.find((s) => tile.startsWith(`${s}_`));
  const words = (season ? tile.slice(season.length + 1) : tile).replace(/^(prop|ph|decor|street|market|vet|yard|room|quarto)_/, '').split('_').map((w) => WORDS[w] ?? w).filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Palavras dos tiles de chão e parede. */
const GROUND: Record<string, string> = {
  floor: 'piso', wall: 'parede', plaster: 'reboco', wainscot: 'lambri', old: '(velho)', wood: 'madeira', oak: 'carvalho', check: 'xadrez', tile: 'azulejo', stripe: 'listras', cream: 'creme', sage: 'sálvia',
  pink: 'rosa', mint: 'menta', blue: 'azul', terra: 'terracota', asfalto: 'asfalto', calcada: 'calçada', agua: 'água', vinil: 'vinil', divisoria: 'divisória', lateral: 'lateral', rodape: 'rodapé',
};
const GROUND_NAMES: Record<string, string> = {
  street_calcada_limpa: 'Calçada lisa', street_meio_fio: 'Meio-fio', street_asfalto_faixa: 'Asfalto com faixa', parque_sebe_topo: 'Sebe da praça', ph_basement_wall: 'Parede do porão', ph_basement_floor: 'Piso do porão', trim_divider_old: 'Divisória do café',
  street_terra_a: 'Terra a', street_terra_b: 'Terra b', parque_v2_gggg: 'Grama', parque_v2_pppp: 'Caminho', room_parede_divisoria: 'Parede divisória',
};

/** O nome de um tile de chão ou parede: o do acabamento, se ele é vendido na reforma do café. */
export function groundName(raw: RawContent, tile: string): string {
  if (GROUND_NAMES[tile]) return GROUND_NAMES[tile]!;
  const finish = raw.finishes.finishes.find((f) => f.tile === tile);
  if (finish) return finish.name;
  const park = /^parque_v([23])_([gp]{4})$/.exec(tile);
  if (park) return `Borda ${park[2]}${park[1] === '3' ? ' B' : ''}`;
  const words = tile.replace(/^(street|beco|market|vet|yard)_/, '').split('_').map((w) => GROUND[w] ?? WORDS[w] ?? w).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** O desenho de um tile na estação, ou undefined se ele não aparece nela. */
export function artIn(raw: RawContent, map: string, tile: string, season: string): string | undefined {
  const cfg = raw.seasons.maps[map];
  return cfg ? seasonalTile(cfg, season, raw.seasons.base, tile, (t) => !!raw.catalog.tiles[t]) : tile;
}

export function paletteFor(raw: RawContent, scene: SceneInfo, used: ReadonlySet<string>): { name: string; tiles: PaletteTile[] }[] {
  const { tiles } = raw.catalog;
  if (isYard(scene)) {
    const items = raw.items.items.filter((i) => i.tile?.startsWith('yard_') && tiles[i.tile] && tiles[i.tile]!.layer === 'object');
    return [{ name: 'Itens do quintal', tiles: items.map((i) => ({ tile: i.tile!, name: i.name, item: i.id })) }];
  }
  const groups = new Map<string, PaletteTile[]>([['Já nesta cena', []], ['Só desta estação', []], ...GROUPS.map(([n]): [string, PaletteTile[]] => [n, []]), ['Móveis e outros', []]]);
  for (const def of Object.values(tiles)) {
    const only = scene.seasonal ? raw.seasons.order.find((s) => def.name.startsWith(`${s}_`)) : undefined;
    const plain = raw.seasons.order.map((s) => (def.name.startsWith(`${s}_`) ? def.name.slice(s.length + 1) : '')).find(Boolean) ?? def.name;
    if (plain !== def.name && (!only || tiles[plain])) continue; // a arte da estação entra pela peça de sempre
    if (HIDDEN.test(plain)) continue;
    const t: PaletteTile = { tile: def.name, name: tileName(raw, def.name), ...(only ? { only } : {}) };
    if (def.name.startsWith('facade_')) groups.get('Fachadas')!.push(t);
    else if (used.has(def.name)) groups.get('Já nesta cena')!.push(t);
    else if (only) groups.get('Só desta estação')!.push(t);
    else groups.get(GROUPS.find(([, r]) => r.test(plain))?.[0] ?? 'Móveis e outros')!.push(t);
  }
  return [...groups].map(([name, list]) => ({ name, tiles: list.sort((a, b) => a.name.localeCompare(b.name, 'pt')) }));
}
