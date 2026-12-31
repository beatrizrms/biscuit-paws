// npx tsx scripts/import-fluxo.ts: copia as peças de interface do pacote "Fluxo do café, onda 1"
// (assets/_originais_pacotes/fluxo_cafe_onda1, fora do Git) para public/assets (também fora do Git),
// já com os nomes da convenção (docs/ASSET_REORGANIZATION.md).
// Não muda os arquivos originais. Rode de novo se o pacote for atualizado.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { paletteBar } from './art/progress-bar';
import { BUBBLE_BROWN, BUBBLE_ROSE, flatOutline } from './art/self-outline';

const SRC = 'assets/_originais_pacotes/fluxo_cafe_onda1/fluxo_cafe';
const OUT = 'public/assets';
mkdirSync(`${OUT}/ui/hud`, { recursive: true });

// Marcador que pulsa no balcão.
for (const i of [1, 2]) copyFileSync(`${SRC}/estacoes/balcao_marcador_${i}.png`, `${OUT}/ui/hud/ui_ready_marker_${i}.png`);

// Interface (nome no pacote -> nome no jogo).
const ui: Record<string, string> = {
  balao_pedido: 'ui_order_bubble',
  balao_pedido_impaciente: 'ui_order_bubble_impatient',
  balao_pedido_furioso: 'ui_order_bubble_furious',
  balao_aguardando_1: 'ui_waiting_bubble_1',
  balao_aguardando_2: 'ui_waiting_bubble_2',
  balao_aguardando_3: 'ui_waiting_bubble_3',
  cardapio_4_slots: 'ui_menu_board_4',
  cardapio_6_slots: 'ui_menu_board_6',
  cardapio_8_slots: 'ui_menu_board_8',
  marca_esgotado: 'ui_sold_out_mark',
  slot_esgotado_veu: 'ui_sold_out_veil',
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`barra_progresso_${i}`, `ui_progress_bar_${i}`])),
};
for (const [from, to] of Object.entries(ui)) {
  // Balão branco e balão de espera: contorno marrom e rosa-escuro (os de impaciência já vêm na cor deles).
  const tone = to === 'ui_order_bubble' ? BUBBLE_BROWN : to.startsWith('ui_waiting_bubble') ? BUBBLE_ROSE : null;
  if (tone) writeFileSync(`${OUT}/ui/hud/${to}.png`, PNG.sync.write(flatOutline(PNG.sync.read(readFileSync(`${SRC}/ui/${from}.png`)), tone)));
  else if (to.startsWith('ui_progress_bar')) writeFileSync(`${OUT}/ui/hud/${to}.png`, PNG.sync.write(paletteBar(PNG.sync.read(readFileSync(`${SRC}/ui/${from}.png`)))));
  else copyFileSync(`${SRC}/ui/${from}.png`, `${OUT}/ui/hud/${to}.png`);
}
console.log(`fluxo do café: ${Object.keys(ui).length} peças de interface`);
