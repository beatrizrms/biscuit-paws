# Estudo do contorno de toda a arte e plano de correção (29/12/2026)

Estado: **estudo pronto; nenhuma arte foi alterada.** O plano espera a aprovação da Beatriz, etapa por etapa.

> **Mudança de rumo (29/12/2026):** em vez do marrom fixo, a Beatriz quer testar o contorno num tom mais escuro da própria
> peça, como no avatar. Regra do teste: madeira a 42% da cor de dentro (aparece sobre o piso de madeira), branco e creme
> com borda cinza, o resto a 50%; preto continua preto. Fachadas por último; itens pequenos depois.
> Teste: `node scripts/qa/outline-scene.cjs` (`assets/_pixellab/_pedidos/contorno_cena_*.png`). Se ela aprovar, a regra e o
> plano abaixo (do marrom fixo) são reescritos; as etapas 4 e 5 (arte nova) valem nos dois casos.

## A regra
1. **Contorno de fora:** marrom-escuro, 1 px, de `#1e0f06` a `#5c3420`; cor de referência `#341c0f`.
2. **Linhas de dentro:** tom escuro do próprio material (o friso verde do balcão, por exemplo).
3. **Plantas e folhagem:** verde-escuro.
4. **Sem contorno:** chão, sujeira, neve por cima, efeitos e peças que se emendam (paredes).
5. **Pelo preto** (gato preto e frajola): continua preto; em marrom vira um halo.

## Como foi medido
`node scripts/qa/outline-audit.cjs` (só leitura) mede a cor da borda de fora de cada peça, com a mesma regra do
`outlinePass` de `scripts/import-pixellab.ts`, e gera `test-results/contorno/fora.html` com as suspeitas. São 1.188
imagens; as 212 que o número apontou foram olhadas uma a uma. "Folha de personagem" conta como uma imagem.
`node scripts/qa/outline-preview.cjs` simula a correção.

| Mapas e ícones | Peças |
|---|---|
| Contorno marrom, no padrão | 543 |
| Sem contorno ou verde de propósito | 302 |
| Apontadas pela medição | 86 |
| **Total** | **931** |

Boa parte das 86 está certa (flores claras, plantas pendentes, cercas vivas) ou não é usada no jogo.

## O que está fora e o jogo usa

| Grupo | Peças | Problema |
|---|---|---|
| Móveis e objetos | `chair_front`, `picture_paw`, `cushion_pink`, `water_bowl_cheia`, `prop_lixeira`, `eq_cafeteira`, `quarto_pufe_salvia`, `counter_a_left/mid/right/single`, `market_banca_b`, `pet_novelo_verde` (13) | preto, vinho ou verde |
| Quadros | `vet_quadro_avisos`, `quarto_quadro_lua` (2) | sem contorno |
| Robôs | aspirador e garçom em 4 direções (5) | preto |
| Veículos | ônibus e carro azul, 2 lados (4) | preto, azul |
| Ícones | pote de biscoitos, chave da padaria, chave enferrujada, vassoura, saquinho de chá verde (5) | preto, verde |
| Fachadas | as 10 da rua e a entrada do beco (11) | vinho por dentro e por fora; na rosa, verde |
| NPCs | Jacque, Fernanda, carteira, cliente 05 (4) | preto |
| Gatos | branco, cinza, blue point (3) | azulado |
| Retratos | 9 | preto; arte grande, só no diálogo |
| Provisórios em 32 px | ponto de ônibus, cartaz e fita da inauguração (3) | vinho **e** estilo antigo |
| Louça nas mesas | `tile_dishes_16` (9 desenhos de 16 px) | o jogo não usava mais (a louça vem dos ícones); apagada em 30/12 |
| Interface | carrinho (2), balões de pedido e espera (4), moldura do celular, ícone de classificados, 2 ícones de ação (10) | vinho |
| Protagonista | roupa atual | contorno da cor da roupa; **parada até a Beatriz liberar** |

Os outros NPCs, gatos, comidas e minigames estão no padrão. O contorno vinho dos NPCs citado numa primeira medição era
dos arquivos antigos (`characters/npcs/*.png`, `characters/customers/`), que o jogo não carrega mais.

## Plano

| Etapa | O que faz | Como | Gerações |
|---|---|---|---|
| 1 | 29 imagens: móveis, quadros, robôs, veículos e ícones | troca de cor da borda no import (`OUTLINE_RECOLOR` / `OUTLINE_ADD`) | 0 |
| 2 | 11 fachadas, com as versões de cada estação | troca do vinho escuro por marrom, também nas linhas de dentro; regra própria para as cores rosa, menta e céu | 0 |
| 3 | 4 NPCs e 3 gatos | troca de cor só na borda, em todos os quadros; conferir animado | 0 |
| 4 | Ponto de ônibus (1x2), cartaz (1x1), fita (3x1) | arte nova no PixelLab, com os móveis do jogo como referência | 17 |
| 5 | Louça das mesas e todos os ícones | regra da cor da peça; sem arte nova (a louça já era do PixelLab) | 0 |
| 6 | Minigames (14 peças), balões, carrinho e interface | regra da cor da peça; nos balões e na carinha clara, cor fixa (`flatOutline`); os ícones do celular entram por `phone-icons.ts` e a moldura fica como está | 0 |
| 7 | Roupas da protagonista | decidir depois da limpeza dela: contorno marrom ou da cor da roupa | 0 |
| 8 | Arquivos sem uso (NPCs e clientes antigos, botões e painéis antigos) | confirmar um a um, guardar em `biscuit-paws-bkp`, só com o ok dela | 0 |

Retratos ficam como estão, a não ser que ela peça.

**Em cada etapa:** cópia da arte de antes, prévia de antes e depois, ok da Beatriz, aplicar, `npm run check`,
`npm test`, prints dos mapas e a medição de novo.

**Para não voltar a sair do padrão:** peça nova passa pela medição antes de entrar no jogo.

## Andamento (29/12/2026)
- Regra da cor da peça aprovada (decisão 325) e aplicada no café: 195 peças em 16 folhas, conferidas uma a uma e no jogo.
- Cópia da arte de antes: `Documents/biscuit-paws-bkp/2026-12-29_antes_contorno`.
- 30/12/2026: aplicada nos 13 gatos e nas folhas de NPCs e clientes, em todos os quadros.
- 30/12/2026: aplicada no mercado, na clínica, no quintal, na praça, no beco, nos objetos da rua, nos veículos e nos robôs.
- 30/12/2026: ponto de ônibus, cartaz e fita da inauguração com arte nova do PixelLab (17 gerações, `assets/_pixellab/lote_inauguracao`, folha `pixellab_inauguracao`; a patinha do cartaz foi redesenhada à mão).
- 30/12/2026: aplicada nos 196 ícones (4 folhas) e na mãozinha da barra; a louça e os pedidos nas mesas usam esses mesmos desenhos. Cópia de antes: `Documents/biscuit-paws-bkp/2026-12-30_antes_contorno_icones`. As folhas antigas `tile_dishes_16` e `icon_sheet_dishes`, sem uso, foram apagadas.
- 30/12/2026: aplicada nos minigames, balões de pedido e de espera (marrom e rosa-escuro), carrinho, avaliação, moeda, coração, mochila, metas, quadro do cardápio e ações de guardar. Saíram 61 arquivos que nenhuma branch usava (menus, minigames e equipamentos antigos). Ficam os 7 da branch `claude/art-pending-declared-85f38e`, ainda fora do main (chuva, neve, balão "Fuzzzz", ícone do app, atalho do Market e a foto do seu Antônio).
- 30/12/2026: fachadas feitas com a arte nova (decisão 330); faltam a entrada do beco e o portão da praça.
- 30/12/2026: aplicada nos 7 ícones do celular e no celularzinho do atalho (`scripts/art/phone-icons.ts`, em `npm run outline`), com marrom ou rosa-escuro onde a regra daria cinza. A moldura fica como está: já é ameixa-escura.
- Próximo: conferir as fachadas novas; refazer a entrada do beco e o portão da praça.
