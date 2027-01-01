# Contratos de dados

Todos os arquivos em `data/` têm `schemaVersion` e IDs estáveis (veja `ARCHITECTURE.md`).

## Mapa (`data/maps/*.json`)

Esquema versão 1:

```jsonc
{
  "schemaVersion": 1,
  "id": "map.cafe_main",
  "tileSize": 32,
  "size": { "cols": 16, "rows": 11 },

  // Letra usada nas camadas de grade -> nome do tile no catálogo
  "legend": {
    "P": "wall_stripe_pink",
    "R": "wall_wainscot",
    "X": "floor_check_pink",
    "M": "floor_wood_a"
  },

  // Cada linha tem exatamente "cols" caracteres. "." = vazio.
  "layers": {
    "floor": [ "...", "..." ],
    "walls": [ "...", "..." ]
  },

  // Peças que podem ocupar várias células. A origem é o canto superior esquerdo.
  "objects": [
    { "id": "obj.counter_left", "tile": "counter_left", "at": [0, 4] }
  ],

  "spawn": { "player": [8, 8] }
}
```

Regras:
- `tile` é sempre o **nome** do catálogo (`tiles.json`, gerado de `tiles.csv`).
- O tamanho de cada peça (`width_tiles` x `height_tiles`) vem do catálogo, e não do mapa.
- `id` de objeto é único dentro do mapa e estável.
- Solidez: vem do catálogo (`solid: true`) ou das camadas de parede. O mapa não repete essa informação.
- Validar em `npm run check`: nomes existentes, dentro dos limites, sem sobreposição de objetos sólidos, linhas com o comprimento certo.
- Opções de um objeto: `lift` (desenhado tantos pixels acima, em cima de outro móvel; sem sombra no chão), `shiftX` (desenhado tantos pixels para a direita: emenda peças cuja arte não ocupa a célula toda, como as prateleiras do corredor do mercado; a sombra vai junto, a célula e a solidez não mudam), `flipX` (espelhado, inclusive a parte que sobe acima da peça: duas peças iguais lado a lado não parecem cópias), `overlay`, `snowCap`, `when`, `inWall`, `drop` (desenhado tantos pixels abaixo, sem mudar célula nem camada: a janela embaixo da moldura).
- **Peça por estação** (em qualquer mapa menos o do café): `"seasons": ["autumn"]` = só existe nessas estações (sem o campo, em todas); `"seasonAt": { "summer": [26, 7] }` = outro lugar nessa estação (`at` vale nas demais). Uma luz ou interação com `"of": "obj.lamp_1"` acompanha a peça quando ela muda de lugar e some com ela. O `check` valida o mapa em todas as estações, com as células que os pedidos, encontros e a inauguração usam. Quem escreve esses campos é o editor de cena (`tools/scene-editor`, decisão 343).
- **Ajuste fino** de um objeto: `"nudge": [16, -8]` = tantos pixels do jogo (32 por célula, de -32 a 32) para a direita e para baixo. Leva junto o desenho, a neve, a sombra, a colisão e a ordem de quem fica na frente; `at` segue sendo a célula nas contas de caminho e de lugar ocupado. `"seasonNudge": { "summer": [8, 0] }`: o ajuste do lugar próprio da estação (exige o `seasonAt` dela).
- **Letreiros** do mapa: `"signs": [{ "id", "text", "tiles", "at", "size", "ink", "shadow" }]`, escritos por código por cima das fachadas (`src/core/signs.ts`). `tiles`: as fachadas que têm o texto, sem o prefixo da estação; `at`: canto do texto dentro da fachada, em pixels da arte (64 por célula); `size`: lado de cada quadradinho da letra. As imagens das fachadas não têm texto (decisão 344).
- `trims`: acabamentos em volta dos cômodos (moldura, pilar, topo das paredes). Só desenho: não ocupam célula, não bloqueiam e podem ficar fora da grade. `repeat` [colunas, linhas], `dx` em pixels, `front` (por cima dos outros) e `when`.
- `renewed`: tile velho -> tile novo, trocado na legenda, nas portas escondidas e nos `trims` quando o reparo interno termina (mesmo tamanho, camada e solidez).
- `margin` (`left`, `bottom`): quantos pixels de acabamento a câmera do café mostra para fora da grade.
- Paredes dos lados (mercado): `market_parede_lateral_esq` / `_dir`, a faixa do topo da parede na borda de dentro da célula; a célula de fora fica sem piso (fundo do mapa), para a sombra da parede encostar na faixa.

### Café inicial (16 x 11)

Legenda: P parede rosa, R rodapé, X xadrez rosa, M madeira, B balcão, T mesa, c cadeira, V vaso.

```text
coluna:  0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15
linha 0  P P P P P P P P P P P  P  P  P  P  P
linha 1  P P P P P P P P P P P  P  P  P  P  P
linha 2  R R R R R R R R R R R  R  R  R  R  R
linha 3  X X X X X X X X M M M  M  M  M  M  M
linha 4  B B B B B B B B M M V  M  M  M  M  M
linha 5  M M M M M M M M M M M  M  M  M  M  M
linha 6  M M M M M M M M M M M  M  M  M  M  M
linha 7  M M M c T c M M M M M  M  M  M  M  M
linha 8  M M M M M M M M M M M  M  M  M  M  M
linha 9  M M M M M M M M M M M  M  M  M  M  M
linha 10 M M M M M M M M M M M  M  M  M  M  M
```

Balcão: `counter_left` em (0,4), `counter_mid` em (1..6,4), `counter_right` em (7,4).
Mesa `table_round` em (4,7), cadeiras `chair_front` em (3,7) e `chair_back` em (5,7), `plant_pot` em (10,4).

**Atualização (decisão 015):** o mapa base agora é a **loja vazia**: só as peças do prédio (janelas, porta, capacho e balcão). Mesa, cadeiras, vaso e o resto são comprados e posicionados pela jogadora, e ficam no save (`placed`), não no mapa.

Peças extras sugeridas (decoração, no mesmo estilo): janelas `window` (2x2) e `door` (1x2) na parede, `menu_board`, `wall_clock`, `picture_paw`, `sofa`, `cat_tree`, `bookshelf`, `rug`. Confira posições no print antes de fixar.

## Gatos (`data/cats.json`)

Opcional: `arrivesSick: true` (já chega doente; ver Saúde).

```jsonc
{
  "schemaVersion": 1,
  "cats": [
    {
      "id": "cat.mimi",
      "name": "Mimi",
      "personality": "shy",
      "tags": ["season:winter", "origin:street"],
      "likes": ["item.fish_biscuits"],
      "deprecated": false
    }
  ]
}
```

## Itens (`data/items.json`)

```jsonc
{
  "schemaVersion": 1,
  "items": [
    { "id": "item.cat_bed", "name": "Caminha de gato", "price": 25, "tile": "cat_bed", "tags": ["furniture", "for:cats"] },
    { "id": "item.latte", "name": "Latte", "price": 12, "tile": "latte", "tags": ["drink"] }
  ]
}
```

- Tags com função: `food_bowl` (tigela onde se põe ração: E ou clique de perto), `food` (consumível que enche a tigela).
- `requires` (opcional): condição para poder comprar. Os itens de gato têm `{ "flag": "has.cat" }` (só depois do primeiro gato).
- `kind`: `furniture` (padrão; vai para o catálogo e precisa de `tile`), `consumable` (ração, remédio) ou `key` (não se compra nem se devolve). `fixture`: peça de lugar fixo (ex.: `item.cafe_sign`, a lousa): compra-se uma vez no catálogo, sem devolução, e aparece sozinha no mapa pelo objeto que tem `"when": { "received": "item.id" }` (depois que a caixa do correio é aberta).
- `price`: preço de compra, em moedas (inteiro).
- `tile`: nome no catálogo de tiles. A camada do tile (`floor`, `wall`, `object`) decide onde o móvel pode ficar.
- Tags usadas hoje: `for:cats`, `for:guests`, `decor` (seções do catálogo, definidas em `data/ui_text.json`) e `table`, `chair` (contadas pela história). Aba Cômodos: `area:kitchen` (Cozinha), `area:bedroom` (Quarto), `area:yard` (Quintal) e `area:other` (Outros, serve em qualquer lugar); liberadas por `requires` (ex.: quintal reformado). `room`: a peça só pode ficar naquele cômodo.

### Campos opcionais do mapa (rua, portas)

```jsonc
{
  "background": "#a9d4ea",                 // cor atrás do mapa (o céu da rua)
  "layers": { "floor": [...], "walls": [...], "overlay": [...] },   // overlay: por cima do piso (neve na calçada)
  "objects": [
    { "id": "obj.bench", "tile": "prop_banco", "at": [5, 8], "overlay": "snow_prop_banco" },  // neve por cima, mesmo tamanho
    { "id": "obj.chalkboard", "tile": "prop_lousa_cafe", "at": [16, 8], "when": { "all": [{ "business": "inaugurated" }, { "received": "item.cafe_sign" }] } }  // só depois da inauguração
  ],
  "doors": [
    { "id": "door.cafe", "at": [17, 8], "to": "map.cafe_main", "spawn": [14, 4], "facing": "down" }
  ]
}
```

Porta: andar **para cima** na célula `at` leva ao mapa `to`, na célula `spawn`. Opcional: `"intercept": { "when": condição, "cutscene": "cs.id" }` ou `{ "when": condição, "script": "scr.id" }` (em vez de atravessar, mostra a cena, ex.: o gatinho na porta, ou roda um roteiro no mundo, ex.: a clínica que inaugurou, que leva para dentro com o passo `enter`; o roteiro marca `seen.scr.id` no fim, e a condição costuma usar isso para não repetir), `"requires"` (condição, ex.: `{ "owned": "item.key_bakery" }`), `"locked"` (fala mostrada quando trancada) e `"hours"` (estabelecimento: `{ name, days: [7, segunda a domingo], open, close }`; fora do horário não entra, o intercept não roda e sai o evento `door.closed` com quando abre; quem já está dentro termina; trancada pela história, vale a fala de trancada). Depois de passar, só outra porta funciona quando a seta para cima for solta.
Pisos marcados como sólidos (água) bloqueiam como paredes; o asfalto da rua é andável (decisão 103).

### Sujeira do café (`dirt`, no mapa)

```jsonc
"dirt": [
  { "id": "dirt.web_window", "tile": "dirt_teia_janela", "at": [10, 0], "tags": ["web"] },
  { "id": "dirt.stain_water", "tile": "dirt_mancha_agua", "at": [4, 1], "tags": ["stain"], "clearedBy": "surface.wallpaper" }
]
```

Sem `clearedBy`: sai com faxina (clique, a até 2 células da personagem; fica em `cleaned` no save). Com `clearedBy`: só some quando aquela superfície tem acabamento novo (o reparo interno faz isso em todas). Com `when` (condição): só aparece a partir dela e fica fora do "tudo limpo" (`"*"`) dos saves antigos (ex.: `dirt.cat_poop`, o cocô do dia 2, até ser recolhido). Se a célula tiver um móvel da jogadora, ela vai para a célula livre mais próxima. Com `heavy: true` (mato alto do quintal): a vassoura não tira; sai na limpeza pesada do Tião (`clear` do cômodo em `data/rooms.json`).
Condição de história: `{ "cleaned": "web" }` = toda a sujeira com essa tag (das que saem com faxina) já foi limpa.

## Cenas sem mapa (`data/cutscenes.json`)

```jsonc
"cs.prologue_thoughts": {
  "background": "#241c33", "snow": true,
  "steps": [
    { "type": "text", "speaker": "", "text": "Época de Natal..." },
    { "type": "cat", "cat": "cat.tekinha", "animation": "sleep", "caption": "Tekinha" },
    { "type": "hide" },
    { "type": "phone", "mode": "lock", "app": "Classificados", "title": "VENDE-SE...", "lines": [], "time": "23:47", "date": "Quarta-feira, 24 de dezembro" },  // tela de bloqueio com notificação
    { "type": "phone", "app": "Classificados", "title": "VENDE-SE...", "lines": ["..."] },
    { "type": "card", "text": "NESSA NOITE..." }
  ]
}
```

A história dispara com o efeito `{ "cutscene": "cs.id" }`. Ao terminar, a flag `seen.cs.id` fica marcada (use em `when`).

## Gatos (`data/cats.json`, `data/cat_sprites.json`)

`id` é permanente; o nome escolhido pela jogadora fica no save. Gatos sem `name` fixo precisam de `nameSuggestions` (caixa de nome ao abrigar).
`variant`: pelagem (`cat_sprites.json`: 6 colunas x 17 linhas, quadros de 64 desenhados em 32; animações sit, walk_* nas 8 direções, sleep, play, eat_*, startle_in_* e startle_*). `kittens` (pelagem -> variante): a folha de filhote, usada até os 6 meses (`session.catLook`). `closeups` (folha -> variante): a folha de perto, com o dobro do detalhe (quadros de 128, `resolutions` 4), para onde o gato aparece ampliado; sem ela, a comum (`catCloseup`). `memory: true`: só aparece em lembranças (Tekinha).

`objectUses` (tile -> lugares): o que os gatos fazem nos objetos deles. Cada lugar tem `action` (`sleep`, `play`, `sit`) e `cell` (célula relativa ao canto do objeto, onde ele fica: a caminha, ao lado do arranhador) **ou** `px` (em cima do objeto, em pixels do jogo a partir do canto: as plataformas da árvore; ele chega pela célula livre na frente). Um gato por lugar; o jogo sorteia (`src/core/cats.ts`: `catSpots`, `nextCatGoal`). Objeto novo de gato: uma entrada aqui.

## Lojas e ícones (`data/shops.json`, `data/icons.json`)

```jsonc
{ "schemaVersion": 1, "shops": { "shop.market": { "name": "Mercado da Vila", "items": ["item.cat_food_basic", "..."] } } }
```

O preço vem de `items.json`. Itens consumíveis têm `icon` (nome em `data/icons.json`, folha do pacote `catalogo_compras`).
No mapa, `"interactions"`, com tecla **E** perto (até `reach` células) ou clique na célula:
- `{ "shelf": "shop.market", "tags": ["pet"] }`: **prateleira**. Mostra os itens da loja com essas tags, com `+`/`−` para pôr no **carrinho**. Nada é cobrado.
- `{ "shop": "shop.market" }`: **caixa**. Mostra o carrinho, o total de itens e de moedas, o dinheiro dela e o botão de pagar. Sem dinheiro, avisa quanto falta (o botão fica desligado) e dá para tirar itens ali.

Carrinho (`src/core/cart.ts` + `session.addToCart/removeFromCart/checkout`): a compra é tudo ou nada, no caixa. Ferramenta e peça fixa: 1 só; saco pesado: 1 por compra (vai para as mãos, que precisam estar livres). O carrinho **fica** ao sair do mercado (dá para buscar dinheiro e voltar; o HUD lembra "Carrinho: n · total"), **esvazia ao dormir** e **não vai para o save** (nada foi pago). Eventos `cart.changed` e `cart.checked_out`; cada unidade paga também emite `item.bought`.
Portas aceitam `"direction"` (padrão `up`): a saída do mercado é `down` (a frente do cômodo é aberta).

## Roteiros e NPCs (`data/scripts.json`, `data/npcs.json`)

Roteiro = lista de passos executados em ordem; cada um espera o anterior terminar:
`npcSpawn`, `npcWalk`, `npcAnim` (extras do NPC: acenar, segurando_chaves...), `npcFace`, `npcLeave`, `playerWalk`, `playerFace`,
`dialogue` (espera a fala fechar), `enter` (fade para outro mapa levando a personagem e NPCs), `showItem` (item grande no centro), `giveItem`, `wait`, `discoverRoom` (o cômodo aparece: a porta escondida surge, com o momento da descoberta) e `openDoor` (abre a porta com o item que ela pede, ex.: a chave no cadeado).
A história dispara com `{ "script": "scr.id" }`; ao terminar, flag `seen.scr.id`.
Qualquer passo pode ter `"when"` (condição da história): sem ela valer na hora, o passo é pulado (ex.: na ceia de Natal, só os amigos que ela conhece entram, com `{ "santaGuest": ... }`). Passos do amigo secreto: `{ "secretSanta": "give" }` (o roteiro para e ela vai até quem tirou: o E abre a escolha do presente da mochila, `santaGiftOptions`, ou "não trouxe"; `secretSantaExchange(itemId)` pede o `partyEndScript`), `{ "secretSanta": "reaction" }` (a fala de quem recebeu) e `{ "secretSanta": "receive" }` (quem a tirou entrega o dela, mostrado grande; sem ícone, a miniatura da peça). `{ "setTime": "22:30" }`: adianta o relógio (nunca volta). Todo roteiro espera a vez: a fala que o pediu acabar e, com ela em outro cômodo do café, ela voltar para `world.json: sceneRoom` (o salão); enquanto espera, o jogo corre (relógio e portas) e ela anda livre. `{ "fireworks": 45000 }`: fogos no céu por tantos ms, sem esperar (os passos seguintes rodam com os fogos estourando; trocar de mapa apaga). `{ "ribbon": "show", "at": [16, 8] }`: a fita da inauguração (`ph_opening_ribbon`, 3 tiles, `at` é a célula da esquerda); `{ "ribbon": "cut" }`: corta (o laço some, cada lado cai, toca o jingle `inauguration`; o passo espera os pedaços caírem). No roteiro, `"clearStage": true`: enquanto ele roda, o "!" dos pedidos e a chegada de gato em andamento saem de cena (voltam no fim). Em qualquer roteiro, quem entra em cena (`npcSpawn`) e está parado na rua por uma chegada de gato não fica em dobro: a cópia da chegada some até o fim do roteiro.
NPCs: folha 32x64, `walk` (linha por direção), `extras` (quadros; `extrasFps`: quadros por segundo, padrão 3; `extrasShift`: recuo em px do mapa por animação, usado em `Npc.loopAt`), `portrait` (aparece nas falas com `"npc": "npc.id"`). Arte nova (PixelLab, `npm run npcs`): `resolution: 2`, quadros 112x128 (pessoas) ou 64x64 (o Joca). Clientes: `sit` (linha do sentado por direção, `sitFrames` quadros, padrão 3): na mesa, o cliente senta virado para a mesa e a cadeira do mapa fica por baixo (na cadeira de costas, por cima dele). Kits do import (`scripts/import-npcs.ts`): completo (caminhada, acenar, segurar), só caminhada, cliente (caminhada e sentado) e cachorro.
**Passeios de vizinhos** (`data/npcs.json: walks`, `src/core/neighborWalks.ts`): `{ npc, map, when, chance, hours: [de, até], path: [ponta, ponta], companions?: [npc], cats: [{ name, variant }], catsPerWalk: [mín, máx], chat: [...], points }`. Em cada dia (sorteio pelo dia: `chance`), no horário, com `when` valendo e ela no mapa, o vizinho atravessa de uma ponta à outra (sentido também sorteado; o caminho desvia do que é sólido) com os `companions` (NPCs, ex.: o Joca) e de `catsPerWalk[0]` a `catsPerWalk[1]` dos gatos dele atrás (só desenho, `WalkFollowers`; não são gatos do café); uma vez por dia. E nele: ele para, vira para ela e diz a próxima fala de `chat` (em ordem); a primeira conversa do dia dá `points` de coração (evento `npc.chatted`). `barks` (opcional): passando a até 3 células dela, uma vez por passeio, o vizinho para, acena e solta um balão curto sorteado pelo dia (`{cat}` = um dos gatos que vão com ele); não conta como conversa. `talks` (`{ npc, chat: [...], points? }`): quem não passeia mas conversa no lugar dela (a Fernanda na clínica): E nela, a fala do dia como nos passeios (`session.neighborChat`). No mapa, `npcs[].roam` (`{ spots: [{ at, facing }], pauseMs: [mín, máx], summonedBy? }`): o NPC anda de um canto sorteado a outro, parando um tempo; `summonedBy` é a interação que o chama (`int.vet_exam`): ele vem para o `at`/`facing` dele e a interação abre quando chega. Condição de história `{ "festivalToday": "fest.id" }`: hoje é o dia do evento (em andamento ou encerrado hoje).
**Plantas** (`data/items.json`): `grows: { days, into }` (planta posicionada vira o item `into` depois de `days` dias; peça mais alta sobe pela base; sem espaço, espera; `plantedOn` no save) e `seasonalTile` (o tile muda com a estação: `<estação>_<tile>`). Tag `tree`: no Mover, Q remove de vez. **Cômodos** (`data/rooms.json`): `firstLook` (roteiro da primeira vez que ela entra no cômodo aberto com sujeira pesada) `placeItems` (peças posicionadas quando o cômodo abre, uma vez: as árvores do quintal) e `winterPatches: { tiles, wideTile?, share }` (no inverno, poças de neve nas células livres de grama, sorteio fixo por célula). **Roteiros:** `here: true` começa onde ela está; passo `{ roomQuote, kind, busy?, noMoney? }` pede a obra ao Tião (a ligação) e, sem dar, diz a fala.
A vassoura fica em `data/tools.json` (quadros, ponto do cabo, tempo de varrer).
Itens podem ter `iconImage` (ex.: a chave), `kind: "tool"` (não se compra nem se devolve) e `carrySprite` (quadro de `data/emotes.json` desenhado acima da cabeça dela enquanto tiver o item; ex.: a caixa de uma entrega). `use` diz o que o item faz quando está ativo na barra: `"food_bowl"` (ração: encher a tigela; a escolhida, simples ou premium), `"litter_box"` (areia: pôr na caixa de areia) ou `"cat"` (petisco: dar ao gato). `description` (texto curto na prateleira, no Market e na mochila), `hue` (giro de cor em graus: o mesmo tile ou ícone com outra cor, como os sacos de 10 kg; nos ícones, `hue` em `data/icons.json`), `autoDays` (automático: guarda até tantos dias). Assistência técnica (`src/core/upgrades.ts`): `upgrades` no fim de `items.json` = `fee` (taxa do serviço) e `groups` (`id` `upg.*`, `name`, `items`: peças do mesmo tamanho e camada que trocam entre si no lugar; cada item num grupo só; todos vão no mesmo lugar: no chão, ou em cima de um apoio e/ou no chão). A troca custa a diferença entre as peças (só se a nova for mais cara; sem troco) + `fee`; o móvel mantém o uid e o lugar, o que está em cima fica, e o estoque de um automático volta para a mochila. Comprar a peça do zero é uma compra normal (ela fica com as duas). Tigela e caixa de areia (`src/core/petcare.ts`): uma porção de ração por dia serve todos os gatos do café (na tela, eles vão ao pote um de cada vez e, ao longo do dia, um que já comeu volta para beliscar de tempos em tempos; o balão diz "Ração para os gatos" com quantos já comeram (x/y), mesmo com um gato só); a caixa precisa de areia todo dia, e no fim de um dia sem areia limpa a higiene dos gatos cai mais `health.json: care.litterMissed`. Automáticos (pote de ração e caixa de areia, `autoDays: 10`): E com a ração/areia na barra guarda a da mochila (até o limite; outra ração só depois de acabar a de antes); o pote serve na hora quem ainda não comeu no dia (abasteceu com os gatos com fome, gato que chegou depois), gastando um dia por dia (`refilledOn` marca o dia em que ele já serviu); no fim do dia, se ninguém encheu a tigela/trocou a areia, gastam uma; com 2 dias ou menos, avisa. O estoque fica no móvel (`placed[].stock`, `stockItem`; caixa comum: `refilledOn`). Itens com `use` entram sozinhos na barra, como as ferramentas. Tempos da animação de usar (ícone na mão, despejar, dar) em `data/tools.json: use`.

**Quebra** (`data/service.json: breakdown`): `{ "minUses": 300, "maxUses": 500, "repairPrice": 20, "repairMinutes": 15 }`. Cada etapa de preparo (`prepare`) e cada ciclo da lava-louças (`startWasher`) conta 1 uso em `wear[uid]`; o limite (`breaksAt`) é sorteado com o RNG do jogo no primeiro uso. No limite: `broken` (evento `equipment.broke`); quebrado não prepara nem liga (`broken`) e não vai para a mochila (`equipment_broken`). `callRepair(uid)`: paga `repairPrice` (`no_money`), o Tião fica até `repairUntil` (evento `equipment.repair_started`); ao terminar, `equipment.repaired` e o contador recomeça com outro sorteio.

**Lava-louças** (`washer` num móvel): `{ "capacity": 12, "cycleMinutes": 12 }` (`item.dishwasher`). Funciona como a pia (`washerNear`, `washerAction`, `depositInWasher`, `startWasher`, `washerProgress` em `src/core/service.ts`), mas o ciclo dura `cycleMinutes` com qualquer quantidade; cheia: `washer_full`; com louça dentro não vai para a mochila (`washer_busy`). Estado no save: `washers[uid]`.

**Baús** (`storage` num móvel; `src/core/storage.ts`): `{ "slots": 8, "accepts": ["pet"] }` (a caixa pet, `item.pet_box`). Cada espaço guarda um tipo de item em qualquer quantidade; aceita os itens (não móveis) com uma das tags de `accepts`. O conteúdo fica no save por móvel (`petBoxes[uid]`). E no móvel abre a mochila com o baú embaixo: guardar/pegar (clique ou arraste) e **empilhar** (só o que já está no baú sai da mochila; a despensa tem o dela: `stackInPantry`). O saco pesado que está nas mãos não entra (`in_hands`); cheio: `storage_full`; tag que não aceita: `not_accepted`. Recolher o móvel devolve o conteúdo para a mochila.

## Mundo (`data/world.json`)

```jsonc
{
  "schemaVersion": 1,
  "startMap": "map.street",
  "homeMap": "map.cafe_main",
  "season": "winter",                                  // estação atual (escolhe as cores do dia/noite)
  "morning": { "map": "map.street", "spawn": [16, 9] }, // onde ela aparece de manhã, vindo de casa
  "sleepMap": null,                                     // onde dorme; null = em casa, fora do mapa
  "goHomeDoors": ["door.street"],                       // portas do café onde ela pode encerrar o dia
  "dailyDirt": 2,                                       // poeiras (tag "daily") que voltam a cada manhã
  "objectBaseDepth": 0.5,                               // parte de baixo da célula da base de um móvel que bloqueia (0.1 a 1)
  "playerBlockTiles": ["food_bowl", "cat_bed"]          // não sólidos (os gatos usam), mas a personagem não atravessa
}
```

`objectBaseDepth`: a base de um móvel sólido só bloqueia essa fração de baixo da célula, para ela chegar perto e passar por trás (o y-sort cuida do desenho). Paredes, chão sólido e peças `inWall` bloqueiam a célula inteira. A grade de células (caminhos, posicionar móveis) não muda.

`startMap`: onde um jogo novo começa. `homeMap`: o café, único mapa onde dá para decorar e reformar.
`sleepMap` é o ponto de extensão para dormir fora de casa (hoje quem faz isso é o porão reformado, pelo cômodo com `sleep`): hoje o fim do dia mostra "Você foi para casa." e ela amanhece em `morning`.

## Acabamento das cenas ao ar livre (`data/scenery.json`)
Regras em `src/core/scenery.ts` e `src/core/fountain.ts`; desenho em `src/game/SceneryLayer.ts`.
- `sun`: `dx`, `dy` (para onde vai cada px de altura na sombra), `color`, `alpha`, `weather` (fração do sol em cada clima), `noShadow` (começo do nome dos tiles sem sombra, como as fachadas) e `glow` (a luz quente do canto).
- `fountains`: tile -> `frames`, `fps`, `streams` (fios), `splashes` (onde a água bate) e `jet`, em px da arte da peça.
- `maps`: mapa -> `seed`, `ground` (contraste, cores, `rings` em volta de uma peça, `tufts`) e `plants` (`tile` = a planta, que muda com a estação; `of` = id da peça em que ela se encosta; `dx`, `dy` em px do jogo; `flip` = espelhada; `notIn` = estações em que some). Só enfeite: não fecham o caminho. Mudou a peça de lugar, a planta vai junto; tirou a peça do mapa, a planta some. No lugar de `of`, `at` = um ponto fixo em células (um dos dois, nunca os dois); `yields` = some enquanto houver um móvel na célula.
- Opcionais de cada mapa: `room` (só naquele cômodo, e só depois de reformado: o quintal), `top` (primeira linha que é chão; sem ele, a de baixo da última parede), `beds` (canteiros de terra: cores `soil` e `edge` por estação e `list` com `of` ou `at`, `from`, `to` e `depth` em px do jogo), `ground.kinds` (começo do nome do tile: 1 grama, 0 pedra, -1 mistura) e `ground.stone` (cor média da pedra, quando não há célula só de pedra).

## Dia e noite (`data/daynight.json`)

```jsonc
{
  "schemaVersion": 1,
  "minutesPerSecond": 1.2,     // minutos de jogo por segundo real (um dia ≈ 16 min; o relógio para só em falas, cenas e transições)
  "dayStart": "07:00",         // hora em que ela chega de manhã
  "passOut": "26:00",          // teto do relógio: desmaio de sono (na prática, a hora-limite chega antes)
  "goHomeFrom": "17:00",       // a partir daí, a porta do café pergunta se ela quer encerrar o dia
  "curfew": "24:00",           // hora-limite: ela vai para casa sozinha ("amanhã tem expediente")
  "curfewBeforeDayOff": "26:00", // hora-limite na véspera de um dia em que o café não abre ("preciso ir descansar")
  "curfewReminder": 60,        // minutos antes da hora-limite: o aviso "está ficando tarde" (0 = sem aviso)
  "energy": {                  // energia da protagonista (src/core/energy.ts)
    "max": 100, "lowAt": 25,   // com lowAt ou menos, cansada: anda a tiredSpeed e não corre; com 0, a emptySpeed
    "tiredSpeed": 0.8, "emptySpeed": 0.6,
    "wakeAfterLateNight": 75,  // acorda com isso se o dia acabou depois da meia-noite (senão, cheia)
    "costs": { "dirt.cleaned": 2, "dish.washed": 1 }, // evento -> gasto (só os de ENERGY_EVENTS; louça: por peça; mini game pulado: nada)
    "restore": {               // como ela se recompõe (ícone de raio em cima da cabeça)
      "coffee": { "recipes": ["recipe.black_coffee"], "amount": 25 }, // E com um desses prontos na mão e nada por perto: toma; a xícara fica suja na mão
      "seat": { "perMinute": 3, "tiles": { "sofa": { "facing": "down", "feet": 3 } } }, // E perto de um sofá ou cadeira (pelo tile): senta virada para facing (mesmo com a energia cheia), pés feet px abaixo da base; ganha por minuto até encher e fica sentada até andar ou E de novo; cadeira com cliente não serve, e a dela sai dos lugares dos clientes
      "play": { "games": ["wand"], "amount": 10 }                    // mini game de brincar com o gato que deu certo: ganha em vez de gastar
    }
  },
  "wakeAfterPassOut": "10:00", // se desmaiou, o dia seguinte começa mais tarde
  "indoorStrength": 0.35,      // mapas "indoor" recebem só 55% da cor
  "keyframes": [{ "time": "07:00", "color": "#ffe8d0" }, { "time": "12:00", "color": "#ffffff" }],
  "seasons": { "winter": { "keyframes": [...] } }   // troca as horas-chave numa estação (inverno: escurece cedo e mais frio)
}
```

A cor do momento é interpolada entre as horas-chave (`src/core/time.ts`, `tintAt`) e pintada em MULTIPLY sobre o mundo.
Horas depois da meia-noite usam 24+ (`"26:00"`). Cores pedidas: manhã `#ffe8d0`, meio-dia `#ffffff`, tarde `#ffd9a8`, entardecer `#c9a0c8`, noite `#4a5a9a` (nunca preto puro).

No mapa: `"lighting": "outdoor" | "indoor"` e `"lights": [{ "at": [x, y], "radius": 46, "color": "#ffe2a0" }]`
(posição em células, pode ter fração; raio em pixels). As luzes brilham com ADD e acendem conforme escurece (o escuro de fora, também dentro do café). Lâmpadas: `daynight.json: lightTiles` (tile -> lista de `{ "at": [dx, dy], "radius", "color" }`, a lâmpada na peça) dá uma luz a cada objeto com aquela peça, móveis dela também; peça com luz feita à mão a menos de 0,75 célula não ganha outra. `lightsOn: { "from": "18:00", "alpha": 0.6, "fadeMinutes": 40 }`: dali em diante as lâmpadas ficam acesas pelo menos `alpha` (`src/core/lights.ts`).

**Luz e sombra de ambiente** (`ambience`, `src/core/ambience.ts` + `src/game/AmbienceLayer.ts`): por cima da arte, sem mudar os PNGs. `shadowAlpha`, `shadowHeight`, `shadowWidth` (da largura da base desenhada): sombra de contato encostada na base desenhada de cada objeto no chão (medida nos pixels da arte, não na célula) (camada `object`, sem `lift`; inclui os móveis colocados) e, com `actorShadow.person` / `cat` (largura em px), embaixo de quem anda. `edgeSize`, `edgeAlpha`: faixa escura onde a parede (camada `walls` do mapa) encontra o piso, em cima e dos lados das paredes verticais. `windowTiles`, `windowLength` (células), `windowSkew` (px), `windowColor`, `windowAlpha`: luz quente das janelas no piso, só em mapas `lighting: indoor`, forte de dia e apagada à noite (segue o escuro da cor de fora). `vignetteAlpha`: escurecido nas bordas da tela. Tudo fica acima do piso e abaixo dos objetos. `actorShadow`: sombra de quem anda; a do gato tem a largura das patas na pose mais `catPad` (mínimo `cat`).

## Folhas extras de tiles (`data/tilesets.json`)

Cada folha nova (rua, neve, sujeira) aponta para a imagem em `public/` e para um JSON de peças em `data/tilesets/`
(`col`, `row`, `w_tiles`, `h_tiles`). Os nomes no catálogo ganham um prefixo (`street_`, `facade_`, `prop_`, `snow_...`, `dirt_`).
`layer` e `solid` valem para a folha toda; `overrides` muda peças específicas. Fachadas são camada `wall` (fundo, sólidas na base). `base` (`[primeira, última]` coluna, em `overrides`): a parte da peça que toca o chão, quando não é a largura toda (o pé da árvore de copa larga). Só ela fecha o caminho e ocupa a célula.

## Reforma: superfícies (no mapa) e acabamentos (`data/finishes.json`)

O mapa lista as **superfícies** que o construtor pode trocar. Cada uma é uma letra da legenda. O acabamento da superfície vale para todas as células dela; uma obra por área (troca de acabamento) grava o acabamento por célula (`construction.cells` no save), por cima.

```jsonc
// em data/maps/cafe_main.json (campo opcional)
"surfaces": [
  { "id": "surface.hall_floor", "name": "Piso do salão", "legend": "M", "kind": "floor" },
  { "id": "surface.wallpaper", "name": "Papel de parede", "legend": "P", "kind": "wall" }
]
```

Os **acabamentos** são o que o pintor vende. `kind` diz em que superfície serve (`floor`, `wall`, `wainscot`).

```jsonc
{
  "schemaVersion": 1,
  "finishes": [
    { "id": "finish.wood_planks", "name": "Tábuas de madeira", "tile": "floor_wood_b", "kind": "floor", "price": 60 }
  ]
}
```

Sem reforma, a superfície usa o tile da legenda (o velho). O `npm run check` confere letras, camadas dos tiles e IDs.

**Obras** (`finishes.json: construction`, `src/core/construction.ts`): `npc` (o construtor), `hoursPerTile`, `hoursPerDay`, `laborPerTile`, `materialPerTile` (por kind: floor, wall, wainscot), `repairs.inside` (`price`, `days`, `finishes`: superfície -> acabamento original novo, `site`: onde ele trabalha), `repairs.outside` (`price`, `days`, `site` com `map`), `facadeDays`, `tapeTile` (a fita da área isolada), `isolatedShare` (opcional, 0 a 1, padrão 1: a parte da área da troca de acabamento isolada por dia, numa faixa que anda da esquerda para a direita a cada dia da obra). Uma obra por vez; o `price` do acabamento só vale para a cor da fachada (as outras pagam por tile).

## Economia (`data/economy.json`)

```jsonc
{ "schemaVersion": 1, "startingMoney": 150, "currency": "moedas" }
```

## História (`data/story.json`)

A história é uma lista de **marcos** (`beats`). Cada marco tem uma condição e efeitos: *quando X, faça Y*.

```jsonc
{
  "schemaVersion": 1,
  "beats": [
    {
      "id": "story.first_seats",          // estável, começa com "story."
      "act": 1,
      "after": ["story.warm_corner"],     // só começa depois destes
      "goal": {                           // meta mostrada no diário enquanto o marco está ativo
        "title": "Um lugar para sentar",
        "steps": [
          { "text": "Coloque uma mesa", "when": { "placedTag": "table" } },
          { "text": "Coloque duas cadeiras", "when": { "placedTag": "chair", "gte": 2 } },
          // opcionais: detail (linha menor embaixo do passo da vez), icon (data/icons.json) e doses (o gato da
          // receita: o balão mostra as doses em bolinhas e "hoje: feito")
          { "text": "Dar o remédio para {cat:cat.first_stray}", "detail": "Uma dose por dia, até acabar a receita.", "icon": "remedio", "doses": "cat.first_stray", "when": { "flag": "vet.cured" } }
        ]
      },
      "when": { "money": { "gte": 0 } },  // opcional: condição extra
      "effects": [{ "dialogue": "dlg.neighbor_visit" }, { "setFlag": "met.old_neighbor" }, { "addMoney": 50 }]
    }
  ]
}
```

Cada passo pode ter `"devNote"`: nota para a equipe, que só aparece no modo debug e é removida do build de produção. Nunca escreva bastidores ("no próximo marco", "TODO") no `text`; o `npm run check` acusa.

Um marco termina quando todos os `after` estão concluídos, todos os passos da meta valem e o `when` vale. Marcos concluídos nunca voltam atrás.

Campos de ordem (v6):
- `"start"`: condição para o marco **começar** (aparecer no balão). Ex.: `{ "nextDay": "story.coffee_machine" }` (só no dia seguinte). Também `{ "daysSince": { "beat": "story.backyard", "gte": 7 } }`: pelo menos 7 dias depois de o marco terminar.
- `"exclusive": true`: enquanto o marco estiver ativo, os seguintes do arquivo não começam (uma quest por vez, nos primeiros dias). Marcos sem a flag correm em paralelo: é assim que a fase seguinte vai ter várias quests ao mesmo tempo, só mudando os dados.
- `"notHeld": true`: o marco não é segurado por um exclusivo de antes (aparece junto). Ex.: a inauguração, que tem data marcada, continua no balão com o gatinho doente no meio.

Condições (também `{ "visited": "map.id" }`, `{ "catNamed": "cat.id" }`): `{ "all": [...] }`, `{ "any": [...] }`, `{ "not": ... }`, `{ "flag": "id" }`, `{ "beat": "story.id" }`,
`{ "placed": "item.id", "gte": n }`, `{ "placedTag": "tag", "gte": n }`, `{ "owned": "item.id", "gte": n }`, `{ "money": { "gte": n } }`.

Os efeitos são aplicados antes do evento `story.beat_completed`, para a interface saber que uma fala abriu e segurar o dinheiro e o diário até ela acabar.

Condições do relógio e do lugar: `{ "day": { "gte": 2 } }`, `{ "clock": { "gte": "08:30" } }`, `{ "location": "map.cafe_main" }` (o relógio reavalia a história a cada minuto de jogo), `{ "nextDay": "story.id" }` (o marco terminou num dia anterior), `{ "timer": "gabi.arrival" }` (o relógio marcado chegou), `{ "ownedTag": "table", "gte": 2 }` (itens com a tag, na bolsa ou posicionados). `owned` e `ownedTag` contam também o que já foi **encomendado** pelo correio. `{ "received": "item.id" }`: só o que já chegou e foi aberto. `{ "delivery": "item.id", "stage": "door" | "carried" | "inside", "gte": 1 }` e `{ "deliveryTag": "table", "stage": "door", "gte": 2 }`: a entrega já chegou àquela etapa (abertas contam).

Efeitos: `{ "endDay": true }` (fim do dia), `{ "setTime": "08:00" }` (acerta o relógio), `{ "startTimer": "gabi.arrival", "minutes": 90 }` (marca um relógio; um passo com `{ "timer": ... }` mostra o botão "Esperar" e o texto pode usar `{timer:gabi.arrival}` para a hora), `{ "shelterCat": "cat.id" }` (abriga e abre a caixa de nome), `{ "giveItem": "item.id" }`, `{ "cutscene": "cs.id" }`, `{ "dialogue": "dlg.id" }`, `{ "setFlag": "id" }`, `{ "addMoney": n }`, `{ "friendPoints": "npc.id", "points": 30 }` (pontos de amizade com a pessoa).

Peças da história (decisão 317): `"point": "pt.id"` no marco põe o "!" do ponto (`data/jobs.json`) no mapa enquanto o marco está ativo; o E marca a flag `found.<ponto>` e entrega o `gives` do ponto, grande, com a fala `"foundDialogue"` do marco. `"talk": { "npc": "npc.id", "dialogue": "dlg.id" }`: enquanto o marco está ativo, o E na pessoa (passeio ou lugar) diz essa fala no lugar da conversa do dia, conta como a conversa do dia e marca a flag `talked.<marco>`. Condições `{ "hearts": { "npc": "npc.id", "gte": 4 } }` (corações com a pessoa) e `{ "servedRecipe": "recipe.id", "gte": 10 }` (vezes que a receita foi servida no jogo todo, `stats.totals.recipes`; o balão mostra o progresso). Fim de um arco de pessoa: `{ "setFlag": "arc.<pessoa>" }` (conta na trilha Histórias da vila).

## Falas (`data/dialogue.json`)

**Gênero da protagonista:** escreva com o mínimo de gênero possível ("você", primeira pessoa, "Que cabeça a minha!" em vez de "Esquecida!"). Quando não dá, use `{g:feminino|masculino}` ("Bom dia, {g:querida|querido}!"): a forma vem do pronome escolhido no criador (`player.pronoun`, `src/core/pronoun.ts`). As formas são texto puro (sem outros marcadores dentro). Só vale em textos que passam por `fillNames` (`src/game/ui/text.ts`): hoje `dialogue.json`, `cutscenes.json` e `news.json`; o teste `tests/core/pronoun.test.ts` acusa marcador quebrado ou fora desses arquivos.

```jsonc
{
  "schemaVersion": 1,
  "dialogues": {
    "dlg.intro": { "lines": [{ "speaker": "", "text": "Dezembro..." }, { "speaker": "Você", "text": "..." }] }
  }
}
```

`speaker` vazio = narração (aparece em itálico). `{cat:cat.id}` no texto vira o nome que a jogadora deu ao gato.

## Saúde dos gatos e clínica (`data/health.json`)

Saúde de 0 a `max` (gato novo: `start`). No fim do dia: `daily.fed` se comeu, `daily.hungry` se não comeu (descuido), `daily.sickUntreated` a mais se está doente sem a dose do dia. Abaixo de `sickBelow` adoece: doença sorteada de `diseases` (fictícias, ids `disease.*`) e a saúde cai para `sickHealth`. `randomIllness`: chance por gato por dia de adoecer à toa, a partir de `fromDay` e só com a flag `requiresFlag` (`clinic.open`). Gato com `arrivesSick: true` em `cats.json` já chega doente. `contagion`: um gato doente há mais de `afterDays` dias (sem tratamento, se `onlyUntreated`) passa a mesma doença; no fim do dia, cada gato saudável do mesmo lugar pega com `chancePerDay` (evento `cat.infected`). `customers.stopAtSickCats`: com tantos gatos doentes sem tratamento (os que já têm a receita da clínica não contam), nenhum cliente novo entra no café (quem já está fica); a rotina "HOJE" avisa e a manhã começa com o evento `customers.away`. Efeito de história `{ "makeSick": "cat.x" }` adoece um gato (o dia 6). Sorteios com semente (dia + gato): `src/core/health.ts`.

Consulta (`session.consultQuote` / `consult`): na clínica (`clinic.map`), com o gato no colo e doente; receita de `prescription.minDays` a `maxDays` dias sorteados; custa `prices.consult` + `prices.medicinePerDay` por dia; o remédio (`medicine.item`, `use: "medicine"`) vai para a mochila (um por dia). `credit`: a primeira consulta sem dinheiro fica fiado (`state.debt`, flag `vet.credit_used`); `repayShare` de cada ganho paga a dívida. Dose (`medicateCat`): uma por dia, com o remédio ativo na barra; cada dose cura `medicine.healPerDose`; tomou todas, sara (flag `vet.cured`). Flags da história: `clinic.open`, `vet.consulted`, `vet.cured`.

Cuidados (`care`, `src/core/care.ts`): felicidade e higiene de 0 a `care.max` por gato (`cats[].happiness`, `cats[].hygiene`; gato novo: `care.start`). No fim do dia caem `care.daily`. Abaixo de `care.low`, um balão em cima do gato no café avisa (remédio, sujo, triste, nessa ordem; por enquanto é a única consequência). `care.bubbles[necessidade]`: a arte do balão, `{ icon }` (ícone da folha dentro do balão de pedido dos clientes, em meia escala) ou `{ emote }` (um balão pronto de `emotes.json`). `care.gains[jogo]`: quanto um mini game de cuidado com o gato (`params.catId`) sobe cada atributo, por resultado (`ok`, `great`); falhar ou pular não sobe. "Precisa de remédio" não é campo: é o gato doente com receita e a dose de hoje pendente.

Mapas podem ter `npcs` fixos (`[{ "npc": "npc.fernanda", "at": [13, 7], "facing": "up" }]`) e a interação `{ "action": { "vet": true } }` (a consulta).

## Corações (`data/relationships.json`)

`pointsPerHeart`, `maxHearts` e `feedPoints` (pontos ao comer da tigela). Os pontos ficam no save em `relationships`, por par (`"player|cat.first_stray": 120`); os corações são calculados. Serve para gato, vizinho, cliente e NPC↔gato. `heartCosts` (opcional, `{ prefixo: [custo do 1º, do 2º, ...] }`): para quem tem o id com o prefixo, cada coração custa o seu valor (`"npc."`: de 100 a 300, 2.000 até 10; decisão 315); sem prefixo que case, `pointsPerHeart`.

## Textos da interface (`data/ui_text.json`)

Dicas, seções do catálogo e mensagens de erro. Ficam em dados para facilitar uma tradução futura.

## Save

```jsonc
{
  "schemaVersion": 5,
  "savedAt": "2026-12-01T10:00:00Z",
  "day": 3,
  "time": 1050,                                      // v5: minutos desde 00:00 (17:30)
  "money": 120,
  "flags": { "met.old_neighbor": true },
  "inventory": { "item.cushion_pink": 1 },           // comprados e não posicionados
  "placed": [{ "uid": "p1", "item": "item.cat_bed", "at": [12, 9] }],
  "nextUid": 2,                                      // uids nunca se repetem
  "story": { "completed": ["story.intro"] },
  "cats": {
    "cat.mimi": { "sheltered": true, "affection": 4 }
  },
  "finishes": { "surface.hall_floor": "finish.wood_planks" },  // v2: acabamento da superfície (reparo interno, cor da fachada)
  "construction": { "repaired": ["inside"], "quote": null, "job": null, "askPending": false, "cells": { "9,6": "finish.wood_planks" } },  // v25: obras
  "cats": { "cat.first_stray": { "sheltered": true, "name": "Pipoca", "map": "map.cafe_main" } },  // v4
  "relationships": { "player|cat.first_stray": 120 },                                     // v4
  "location": "map.street",                                  // v3: onde a personagem está
  "visited": ["map.street", "map.cafe_main"],                 // v3: mapas onde já entrou
  "cleaned": ["dirt.web_window_left"],                        // v3: sujeiras já limpas ("*" = todas)
  "hotbar": { "slots": ["item.broom", null, null, null, null, null, null, null], "active": 0 }  // v10: barra de itens
}
```

Histórico de versões: **v1** (primeiro save) -> **v2** (entra `finishes`; o migrador põe `{}`) -> **v3** (entram `location`, `visited`, `cleaned`; saves antigos ficam dentro do café, já limpo) -> **v4** (`cats` com nome e mapa; `relationships`) -> **v5** (`time`, hora do dia; saves antigos ficam às 8h) -> **v6** (`story.completedOn`, `timers`, `today`, `jobs`, `cats[].fedOn`) -> **v7** (`deliveries`: compras do catálogo pelo correio) -> **v8** (`menu`, `pantryOpen`, `dishes`, `hands`, `surfaces`, `service`: atendimento) -> **v9** (`tray`, `sink`, etapas de preparo e preferências) -> **v10** (`hotbar`: 8 espaços com IDs de itens e o espaço ativo; o migrador põe a barra vazia e a vassoura entra sozinha ao abrir) -> **v11** (`business`: `closed` | `soft_open` | `inaugurated`; o migrador põe `closed` e, ao abrir, a sessão passa para `soft_open` se o café já tem o mínimo) -> **v12** (`player`: `{ name, appearance }`; o migrador põe `{ name: "", appearance: null }` = sem nome e aparência padrão) -> **v13** (`cats[].shelteredOn`: dia em que o gato foi abrigado; `cats[].health` e `cats[].sickness` (`{ disease, since, treatment: { days, dosesGiven, lastDoseDay } | null }`); `debt`: o fiado da clínica. O migrador põe `shelteredOn: 1`, `health: 80`, `sickness: null` e `debt: 0`; doença que sumiu dos dados deixa o gato saudável, com aviso) -> **v14** (`rooms` e `doors`: estado de cada cômodo e passagem; só o que mudou do `initial` de `data/rooms.json`; o migrador põe `{}`) -> **v15** (`schedule`: horário de funcionamento escolhido no app Horário, `{ days: boolean[7], open, close }` (0 = segunda); `null` = o padrão de `service.json`; o migrador põe `null`, e formato quebrado ou fora das regras volta ao padrão). -> **v16** (`reputation`: `{ value, reached, log }`, a reputação felina; o migrador põe `null` e a leitura usa o `start` de `data/reputation.json`). -> **v17** (`fair`: `{ stage, day, done, lastSeason, heldOn }`, a feira de adoção; o migrador põe `null` e a leitura deixa parada). -> **v18** (`arrivals`: `{ active, queue, last, nextOn, seq, shelterPool }`; `catDefs`: definições dos gatos gerados (contam como gatos conhecidos ao carregar); `cats[].provisionalUntil` (provisório, café cheio); o migrador põe vazio) -> **v19** (`hintUses`: quantas vezes ela usou o E em cada tipo de coisa, para o tutorial da dica "E"; os tipos são as chaves de `ui_text.json: hints`; o migrador põe `{}` e o tutorial recomeça). -> **v20** (`cats[].happiness`, `cats[].hygiene`: cuidados, 0 a 100; o migrador põe 70 nos dois; valor quebrado some e a leitura usa `health.json: care.start`). -> **v21** (`player.pronoun`: `she` | `he`, escolhido no criador; o migrador põe `she`, como o jogo foi escrito até aqui). -> **v22** (`festivals`: `{ active: { id, stage: prep|scheduled, day, done, results } | null, last: { [id]: dia }, heldOn: { id, day } | null }` no lugar de `fair`; o migrador converte a feira em `fest.adoption_fair`; evento que sumiu dos dados é esquecido, com aviso). -> **v23** (`bestPhoto`: `{ pose, score, catIds, day } | null`, a melhor foto da foto perfeita; o migrador põe `null`; gato que sumiu sai da lista). (v24 e v25: veja `src/core/save.ts`.) -> **v26** (`pantry`: `{ [itemId]: pacotes }`, a despensa; as receitas usam as doses daqui e de `pantryOpen`; o migrador põe `null` e a leitura passa para a despensa os ingredientes (tag `ingredient`) que estavam na mochila, para o café não parar). -> **v27** (`stats`: estatísticas do café, `src/core/stats.ts`: `today` (`served`, `gaveUp`, `doses`, `sickAtStart`: gatos doentes ao amanhecer), `days` (os últimos 28 dias fechados: `{ day, open, served, gaveUp, earned, doses, cats, untreated }`), `totals` (`openDays`, `gaveUp`, `doses`) e `streaks` (`no_gave_up`, `cats_cared`: `{ current, best }`); o migrador põe `null` e a leitura começa do zero; ingrediente que sumiu dos dados é esquecido). -> **v28** (`milestones`: `{ reached: { [id]: dia } }`, os selos do café conquistados; o migrador põe `null` e a leitura marca `catchUp`: a primeira conferida da sessão anota os selos que já valem sem avisar nem dar presente; selo que sumiu dos dados é esquecido). -> **v29** (`petBoxes`: `{ [uid do móvel]: { [itemId]: quantidade } }`, o conteúdo das caixas pet; o migrador põe `{}`; caixa que não está mais em `placed` e item que sumiu dos dados são esquecidos). -> **v30** (`displays`: `{ [uid da vitrine]: [{ recipe, portions, quality? }] }`, o que está em cada vitrine; o migrador põe `{}`; vitrine que não está posicionada e receita que sumiu são esquecidas; na mão, o objeto novo `{ kind: "cake", recipe, portions }`, o bolo inteiro). -> **v31** (`washers`: `{ [uid do móvel]: { load, washing } }`, a louça de cada lava-louças, no formato da pia; o migrador põe `{}`; a de um móvel que sumiu se perde). -> **v32** (`wear`: `{ [uid do móvel]: { uses, breaksAt, broken?, repairUntil? } }`, o desgaste dos equipamentos; o migrador põe `{}`; móvel que sumiu é esquecido). -> **v33** (`xmasBox`: `{ [itemId]: quantidade }`, os enfeites guardados na caixa de Natal; o migrador põe `{}`; item que sumiu dos dados é esquecido). -> **v34** (`secretSanta`: `{ year, drawn, stage: drawn | done | missed, result?, gift?, giver?, received? } | null`, o amigo secreto do ano; o de um ano passado é ignorado; o migrador põe `null`). -> **v35** (`cats[].settling`: o gato que acabou de chegar e ainda precisa da confiança (mini game trust; E nele abre o jogo); ausente = de boa; o migrador não muda nada). Fixtures: `tests/fixtures/save_v1.json` a `save_v35.json`.

Barra de itens (`src/core/hotbar.ts`): vão para a barra itens da mochila que não são móveis nem fixos. Ferramenta (`kind: "tool"`) entra sozinha no primeiro espaço livre. Item que acabou deixa o espaço vazio na tela. `world.tools.sweep` diz qual item precisa estar no espaço ativo para varrer sujeira e neve (sem ele: `needs_broom`).

Regras:
- Hoje o save fica no `localStorage`, via `src/platform/`: slots `biscuit-paws:slot1..slot3` (manuais) e `biscuit-paws:auto` (autosave), cada um com backup da versão anterior em `<slot>.bak`; `auto.origin` (de qual slot manual veio o autosave) e `current-slot`. O modo debug usa os mesmos nomes com prefixo `debug-`. `?novo` na URL começa um jogo novo no slot 1 (pula a Home); `?jogar` continua o mais recente.
- Quando grava: autosave a cada mudança (no máximo 1 a cada 1,5 s, e na hora de fechar a página); o slot manual no fim de cada dia e no "Salvar" da pausa. A versão do save continua no campo `schemaVersion` (decisão: não renomear para `saveVersion`).
- Save corrompido não trava: a tela de saves mostra "corrompido" e oferece restaurar o backup ou apagar. Importar (arquivo .json) passa pela mesma validação e migrações (`src/core/saveSlots.ts: readSave`).
- Só IDs e números/booleanos/strings simples.
- Mudou algo: suba `schemaVersion`, escreva `migrate_vN_to_vN+1`, guarde um fixture da versão antiga em `tests/fixtures/`.
- IDs que sumirem dos dados de conteúdo não podem quebrar o carregamento: ignore e registre um aviso.

## Receitas (`data/recipes.json`)

```jsonc
{ "id": "recipe.black_coffee", "name": "Café preto", "icon": "cafe_preto", "ingredients": { "item.coffee_ground": 1, "item.paper_filter": 1 } }
```

Ainda sem mecânica de preparo: os ingredientes são itens `consumable` com a tag `ingredient` (vendidos no mercado, em seções pela tag `coffee`, `tea`, `fruit`, `pantry`; títulos em `ui_text.shop.sections`).

## Ícones (`data/icons.json`) e balões (`data/emotes.json`)

Ícone: `{ "col": 0, "row": 0, "sheet": "materia_prima" }`; sem `sheet`, usa a folha padrão (`image`). Folhas extras em `sheets`.
Balões 16x16 (`exclamation`, `heart`, `plus1`) usados nos roteiros: `{ "emote": "npc.joca" | "player" | "cat.id", "balloon": "heart", "ms": 1100 }`.
Outros passos de roteiro: `{ "catWalk": "cat.id", "to": [11, 5] }` (o gato vem e senta) e `{ "npcToCat": "npc.joca", "cat": "cat.id" }` (o NPC vai até o lado do gato).
Itens `kind: "gift"`: presentes da história (ex.: `item.dishes_set`, da Gabi); não se compram nem se devolvem.
Celular em ligação: passo `{ "type": "phone", "mode": "call", "app": "Gabi", "title": "chamando...", "caller": "npc.gabi", "lines": [] }`.

## Mini games (`data/minigames.json`)

`introMs` (instruções antes de começar), `skipRewardShare` (pular paga essa fração das moedas de "ok"). Cada jogo em `games.<id>`: `name`, `instructions`, `rewards` por dificuldade (`easy`/`normal`/`hard`: `{ ok, great }`; "fail" não paga) e `difficulties` com os parâmetros do jogo. Resultado (`src/core/minigame.ts`): `{ gameId, outcome: "fail" | "ok" | "great", score, coinsEarned, skipped }`; as moedas sempre vêm dos dados (`makeResult`), nunca da cena. `session.finishMiniGame(result, params)` paga e, com `params.jobPoint`, conta o ponto do pedido se não falhou (evento `minigame.finished`).

Gato em fuga (`chase`): `map` (arena: `data/maps/minigame_chase.json`, segue a estação como a rua), `catSpawn`, `spots` (células possíveis de esconderijo: `box`, `trash`, `bush`, `car`) e, por dificuldade, `timeSec`, `catSpeed`, `turnEveryMs`, `hideChance`, `hidingSpots`, `hideMs`, `noticeRadius`, `catchRadius`, `greatTimeShare`.

Pescaria (`fishing`): `fish` (tabela: `id`, `name`, `rarity` = junk/common/uncommon/rare/legendary, `speed` e `zone` em frações da barra, `value` = moedas extras, `item` = vai para a mochila, `icon` = quadro da folha de peixes) e `sounds` (efeitos de `data/audio.json`: `bite`, `catch`, `escape`). Por dificuldade: `timeSec`, `waitMs`, `biteWindowMs`, `rarityWeights`, `zoneScale`, `speedScale`, `progressGain`, `progressLoss`, `startProgress`, `lift`, `gravity`, `greatAccuracy` (fração do tempo dentro da zona). O resultado traz o `itemId` do peixe (a sessão põe na mochila) e o valor dele soma às moedas. Sorteio e física da barra: `src/core/fishing.ts`.

Latte art (`latte`): `patterns` (cada um: `id`, `name`, `lines` = linhas de pontos `[x, y]` de 0 a `guideSize`; padrão novo = outra entrada, sem código), `guideSize`, `cupCenter` (centro do café na arte da xícara), `guideScale`, `cupScale` (xícara na tela; 1 = o dobro da medida do pacote, para dar para desenhar), `milkWidth`. Por dificuldade: `timeSec`, `patterns` (quais sorteia), `tolerance`, `starAt` (nota mínima para 1, 2 e 3 estrelas), `tipPerStar` (gorjeta, soma às moedas) e `coverageWeight`. Nota (`src/core/latte.ts`): cobertura do contorno e precisão do traço; 0 estrelas = fail, 1-2 = ok, 3 = great.

Todo jogo pode ter `tutorial` (`{ "icon": "<icons.json>", "lines": [1 a 3 linhas] }`), mostrado na intro; sem `timeSec` na dificuldade, não há cronômetro.

Caça ao filhote (`kitten_hunt`): `map` + `view` (`[col, row, largura, altura]`: o pedaço da arena na tela fixa), `hideouts` (`{ id, kind, at }` em células), `hideoutKinds` (tipos com arte: caixa, lixeira, arbusto e carro do Gato em fuga; cesto, caixote e vaso provisórios), `heatRange` (células em que o calor chega a 0), `heat` (`{ min, label, color, rate }`: o nível da dica e o tom do miado), `sounds` (`hint`, `found`). Por dificuldade: `hideouts` (quantos aparecem), `tries`, `kittens` (`[mín, máx]`), `greatTries`, `timeSec` (opcional). Regra: `src/core/kittenHunt.ts`.

Entrega relâmpago (`delivery`): `map`, `start` e `goal` (células), `goalRadius` (px), `stunMs`, `graceMs`, `hitRadius` (`{ pedestrian, bike }`, px), `sounds` (`bump`, `arrive`), `items` (`{ id, name, icon, verb, decayPerSec, hitLoss }`: qualidade de 0 a 100) e `obstacles` (`{ kind: pedestrian|bike, path: [[c,r],[c,r]], speed }`: vai e volta). Por dificuldade: `obstacles` (quantas rotas, as primeiras), `speedScale`, `decayScale`, `timeSec` (opcional), `greatQuality` (0,5). O mini game pode ser aberto com `itemId` (id de um item de entrega) para escolher o pedido. Regra: `src/core/delivery.ts`.

Confiança do gato (`trust`): `map`, `view`, `catAt` (célula do gato), `treatItem` (item que vale um petisco a mais quando passado em `params.itemId`), `sounds` (`hiss`, `scare`, `trust` (ronronar em repetição), `treat`, `done`). Sem `timeSec`. Por dificuldade: distâncias (`startDistance`, `nearDistance`, `minDistance`), `approachSpeed`, `backSpeed`, tensão (`tensionRate`, `farTension`, `relaxRate`, `alertAt`, `hissAt`), confiança (`gainPerSec`, `movingGain`), sustos (`scareLoss`, `scarePushback`, `maxScares`, `scareCooldownMs`) petiscos (`treats`, `treatGain`, `treatSec`, `treatCalm`) e o humor que muda sozinho: espaço pessoal (`comfortRange` [min, max] px, sorteado a cada `comfortEverySec` [min, max] s; mais perto que ele, a tensão sobe `crowdRate` por segundo mesmo parada e a confiança não sobe), `closeBonus` (respeitando o espaço, até 1 + closeBonus vezes mais confiança colada no gato) e sustinhos do nada (`startleEverySec` [min, max] s, `startleTension`). Aleatório com o RNG da cena (`newTrust(p, rng)`, `stepTrust(..., rng)`). Regra: `src/core/trust.ts`.

Match de adoção (`adoption`, em `minigames.json` só nome, tutorial, sons e dificuldades `pairs` (3/4/5) e `okAt`). O conteúdo fica em **`data/adoption.json`**: `traits` (grupo -> valor -> nome na tela), `cats` (`{ id: "adopt.*", name, variant, traits: { personality, age, coat } }`), `families` (`{ id: "fam.*", name, description, scores: { "grupo.valor": pontos }, notes: { "grupo.valor": "porquê" } }`), `verdicts` (`goodAt`, `badAt`), `reputation` (`good`, `ok`, `bad`: por adoção) e `protectedCats` (gatos do café que nunca saem por adoção). Regra: `src/core/adoption.ts`; evento `cat.adopted` (`catId, verdict, leftCafe`). `adoption.json: fair`: `personalityFrom` (personalidade do gato do café -> jeito) e `defaultTraits`, para os gatos do café na mesa de uma feira. Gatos do café podem ter `adoptionTraits` em `cats.json`.

**Festivais** (`data/festivals.json`, regra em `src/core/festival.ts`; a feira de adoção é um deles): `festivals[]` com `id` (`fest.*`), `name`, `idea` (fala da protagonista quando o evento fica disponível), `unlockReputation` (limiar de `reputation.json`), `when` (condição das metas), `date` (`{ season, day, noticeDays }`: a ideia vem `noticeDays` antes, o evento é na data), `cooldownDays` (intervalo entre edições), `crowded` (`{ share, when }`: a marca no medidor do app Meus gatos em `share` da capacidade, arredondado para cima; ao chegar nela com `when` valendo, o evento `cats.crowded` e o aviso de organizar; decisão 315), `prep` (`{ points, daysAfter }`: pontos de `jobs.json` em qualquer ordem; o dia fica marcado `daysAfter` depois; sem `prep`, já fica marcado), `closePoint` (`{ point, tile }`: a placa, fecha o atendimento no dia), `decorations` (`{ point, tile }[]`: o tile aparece no mapa depois de feito, até o fim do dia), `activities` (`{ point, game }[]`, em ordem: o ponto precisa abrir o mini game `game`; com `adoption`, os gatos do café vão para a mesa), `rewards` (`{ coins, reputation }`, no fim) e `texts` (`prep`, `close`, `decor`, `activities: { game: texto }`: as linhas do balão). Eventos: `festival.started` (`festivalId`), `festival.progress` (`festivalId, step: prep|close|decor|ready, pointId`), `festival.scheduled` (`festivalId, day`), `festival.missed` (`festivalId, day`), `festival.finished` (`festivalId, results, coins, reputation, adopted`). Textos de interface em `ui_text.json: festival`.

**Foto perfeita** (`photo`, regra em `src/core/photo.ts`): `data/photo.json` com `arena` (onde os gatos andam, px lógicos), `frame` (`w`, `h` do visor), `poses` (`walk|sit|play|loaf|cute`: `name`, `anim` da folha do gato, `moment` 0 a 1, `weight`, `duration` [min, max] s), `cuteChance` e `scoring` (`moment`, `framing`, `pair`: somam 100). Em `minigames.json`, `photo.difficulties`: `cats` (1 ou 2), `shots`, `cuteWindow` (s), `speed`, `okAt`, `greatAt`. Os gatos vêm de `params.contestCats`. Resultado: `MiniGameResult.photo` (`pose`, `score`, `catIds`), guardado na atividade do festival (`results[].photo`) e, se for a melhor, em `bestPhoto`; evento `photo.best`.

**Concurso de fantasia** (`costume`, regra em `src/core/costume.ts`): `data/costume.json` com `slots` (`head|neck|back`: `name`; a arte já vem na posição do gato sentado), `colors` (`{ name, hex }`), `colorPairs`, `pieces` (`{ id: "costume.*", slot, name, color, style, themes, unlockReputation?, adultOnly? }`), `themes` (`{ id: "theme.*", name, tags }`), `scoring` (`theme`, `themeCap`, `color`, `style`, `variety`), `rivals` (`{ cat, owner }`) e `prizes` (moedas por colocação 1, 2, 3). Em `minigames.json`, `costume.difficulties`: `seconds` (0 = sem tempo), `rivals`, `rivalRange`. Parâmetros: `params.contestCats` (gatos do café) e `params.costumePieces` (ids liberados). Resultado: `MiniGameResult.contest` (`catId`, `theme`, `rank`), guardado na atividade do festival (`results[].contest`).

**Montar a feira** (`fair_setup`, regra em `src/core/fairSetup.ts`): `data/fair_setup.json` com `board` (`cols`, `rows`, `gate`: células do portão, `blocked`: o que já está no quintal), `items` (uma peça de cada tipo `table|carrier|pen|sign|treats`: `{ id: "fair.*", kind, name, size: [w, h], capacity?, tile?, topTile? }`; só caixa e cercadinho têm `capacity`; `tile` é a arte do catálogo, com a base embaixo da área da peça), `board.floor`, `board.gateFloor` e `board.decor` (`{ tile, at }`, só desenho; as células precisam estar em `blocked`), `scoring` (`housed`, `access`, `sign`, `treats`: pesos que somam 100; `signNear`, `treatsNear`: distâncias em células contando a diagonal, 0 = encostado), `visitors` (`max`, `families: [{ at, extra }]`) e `maxFamilies`. Em `minigames.json`, `fair_setup.difficulties`: `cats` (quantos levar), `stock` (peças por tipo), `okAt`, `greatAt` (pontos de 0 a 100). Resultado: `MiniGameResult.fairSetup` (`cats`, `visitors`, `extraFamilies`), guardado na atividade do festival (`festivals.active.results[].setup`); a mesa de adoção recebe os gatos escolhidos (`params.adoptCats`) e `params.extraFamilies`. Com mais gatos que os `pairs` da mesa, o Match vai em rodadas de até `pairs` gatos (`splitRounds`, em `src/core/adoption.ts`), cada uma com as famílias a mais; famílias que já levaram um gato não voltam na mesma feira (decisão 316).

## Reputação felina (`data/reputation.json`)

`start` (jogo novo e saves antigos), `max` (100), `logSize` (registros de motivo guardados), `thresholds` (`{ id: "rep.*", at, name }`: ao passar subindo, evento `reputation.threshold_reached` uma vez). Quanto vale: `reputation` (`{ fail?, ok?, great? }`) em cada jogo de `minigames.json` e `reputation` (`good`, `ok`, `bad`) por adoção em `adoption.json`. Regra: `src/core/reputation.ts`; na sessão, `addReputation(amount, reason)` e `reputation()`; evento `reputation.changed`.

## Conquistas colecionáveis (`data/achievements.json`)

Só para colecionar, sem prêmio (`src/core/achievements.ts`, decisão 396; app Conquistas do celular). `groups[]`: `{ id, name }`. `achievements[]`: `id` (`achievement.*`, nunca muda), `group`, `name`, `hint` (o que fazer, sem dizer onde), `stat` (um de `ACHIEVEMENT_STATS`), `at` (quanto precisa) ou `share` (só em `recipes`: a parte das receitas do jogo), `secret` (??? até sair), `frame` (`bronze`, `silver` ou `gold`: a moldura 64 x 64) e `image` (o desenho 32 x 32 do meio). Save v45, `achievements`: `earned` (id -> dia; 0 = já valia quando chegaram), `counts`, `partySeasons` e `catchUp` (save antigo ainda não conferido). Eventos: `achievement.earned` (`achievementId`) e `achievements.caught_up` (`count`).

## Livro de receitas (`data/recipe_book.json`)

`chapters[]`: `{ id, name, recipes[] }`, com cada receita do cardápio num capítulo só (o check acusa falta e repetição; as `special` ficam fora); `stampAt` (servidas para o carimbo), `teachers` (receita -> NPC que ensina na história; as da amizade vêm de `friendship.json`), `item` (o livro na mochila) e `visit` (a visita em que ele é dado: `npc`, `met` (a flag de que se conhecem), `when` (condição, com o café aberto), `known` (já se conheciam), `dialogues` e `order` (o que pede, na ordem de preferência)). Regra em `src/core/recipeBook.ts`; save v45, `recipeBook.startedOn` (null até a cena terminar); evento `recipe_book.started`. Na sessão: `recipeBookPending()`, `startRecipeBook()` e `recipeBook()`; no café, `service.guestPreview()` e `service.addGuest(npc, order)` (o convidado vira cliente, com `npc` e `order` no save).

## Metas do café (`data/milestones.json`; antes, selos)

Metas por trilha, como os marcos de população de um jogo de cidade (regra em `src/core/milestones.ts`; tela: app Café em números, aba Metas do café). `tracks[]`: `{ id, name, kind, stat }`, com `stat` = `served` (clientes atendidos no jogo todo), `catsEver` (gatos que já passaram pelo café; adotados contam), `reputation` (agora), `storyArcs` (histórias da vila terminadas: flags `arc.*`) ou `streak.no_gave_up` / `streak.cats_cared` (a **melhor** sequência, que nunca diminui; `src/core/stats.ts`); `kind` = `count` (quantidade fixa: recompensas que importam) ou `streak` (sequência sem recaída: só `gift` ou `recipe` bônus). `milestones[]`: `id` (`milestone.*`), `track`, `name`, `at` (o número), `when` + `whenText` (condição a mais e o texto na tela; ex.: o porão só depois da inauguração), `reward` (`{ kind: recipe | room | item | event | gift, ids }`) e `effects` (opcional, como os da história). `recipe`/`room`/`item`/`event`: o selo só mostra; quem destrava é a condição **`{ "milestone": id }`** na receita (`unlock`), no cômodo (`discover.when`) ou no item (`requires`); os eventos de reputação ainda usam `unlockReputation` com o mesmo limiar. `gift`: os itens vão para a mochila ao conquistar (repita o id para mais de um). A condição `{ "milestone": id }` vale se o selo foi anotado **ou** se já vale agora. O check acusa: recompensa inexistente, trilha errada e qualquer selo de sequência citado pela história, cômodos, eventos ou negócio. Selo conquistado nunca volta atrás (mesmo que a reputação caia). Evento `milestone.reached` (`milestoneId`; os presentes já estão na mochila). Na sessão: `milestoneTracks()` (conquistados, o próximo com o progresso e `blocked` quando falta o `when`, e quantos faltam depois) e `milestoneValues()`.

Pedido que abre um mini game: ponto com `"action": "minigame"` e `"minigame": { "id": "chase", "difficulty": "normal", "itemId"?: "..." }` (ex.: `job.runaway_cat`; `itemId`: o pedido da entrega ou o petisco da confiança).

## Pedidos da vila (`data/jobs.json`) e jornal (`data/news.json`)

```jsonc
{
  "maxActive": 1,                         // quantos pedidos ao mesmo tempo
  "points": [
    { "id": "pt.snow_1", "map": "map.street", "at": [7, 8], "action": "sweep", "marker": "snow_monte_neve" },
    { "id": "pt.parcel_pickup", "map": "map.market", "at": [18, 7], "action": "press", "gives": "item.parcel" }
  ],
  "jobs": [
    {
      "id": "job.clear_snow", "title": "Tirar a neve da calçada", "giver": "Loja de Móveis",
      "description": "...", "location": "map.street", "reward": 30,
      "repeat": "daily",                    // daily: uma vez por dia; once: uma vez no jogo; sporadic: só nos dias sorteados (com "chance": 0 a 1)
      "available": { "beat": "story.prologue_end" },
      "steps": [{ "text": "Varrer 3 montes de neve...", "points": ["pt.snow_1", "pt.snow_2", "pt.snow_3"] }]
    }
  ]
}
```

Ponto: `press` (E ou clique de perto) ou `sweep` (varre com a vassoura). `marker`: tile desenhado enquanto o ponto está pendente. `sprite`: quadro de `data/emotes.json` desenhado no chão do ponto no lugar do "!" (ex.: a caixa para pegar no estoque). `gives`/`takes`: item recebido/entregue (itens com a tag `job` somem no fim do dia). Os passos vão em ordem; os pontos de um passo, em qualquer ordem. Pedido pela metade não passa para o dia seguinte. O `npm run check` exige que todo ponto (ou um vizinho dele) seja alcançável a pé a partir do spawn do mapa: cuidado com dois objetos sólidos que só se tocam na diagonal, porque eles fecham a passagem.
Aceitar: no celular (tecla P, app "Vila Hoje") ou no mural do mercado (interação `{ "action": { "board": true } }`).

Jornal: `{ "id": "news.x", "headline": "...", "text": "...", "day": 2 }` (fixa num dia) ou `"fromDay": 4` (sorteio: uma por dia, sempre a mesma para aquele dia) ou `"afterBeat": "story.id"` (manchete da história: sai só no dia seguinte ao fim do marco, no lugar do sorteio).

## Rotina do dia

Depois do prólogo, o balão mostra "hoje": comida para cada gato do café (uma vez por dia; `cats[].fedOn`) e a poeira que voltou (sujeiras com a tag `daily`, `world.dailyDirt` por manhã). O fim do dia (`day.ended`) leva o resumo: moedas ganhas (sem devoluções), pedidos feitos e os corações dos gatos.

## Correio (`data/delivery.json`)

```jsonc
{
  "minutes": 60,                       // o pedido chega 1 hora (de jogo) depois
  "from": "09:00", "until": "18:00",   // horário do correio; fora dele, chega amanhã às 09:00
  "maxPending": 3,                     // caixas (não itens) a caminho + na porta; depois disso o catálogo pede para retirar
  "box": { "capacity": 4 },            // espaços de uma caixa: item que não é móvel ou móvel de 1 tile = 1, móvel maior = área em tiles
  "door": { "map": "map.street", "at": [15, 8] },   // pilha na porta do café (rua)
  "inside": { "at": [15, 4] },                     // pilha dentro do salão
  "carrier": "npc.mail_carrier",
  "van": { "left": "assets/objects/vehicles/obj_van_left.png", "right": "assets/objects/vehicles/obj_van_right.png" }
}
```

Compra no catálogo = encomenda: desconta na hora, a caixa chega na porta (o furgão e a entregadora aparecem se ela estiver na rua). Etapas: `shipping` -> `door` (E perto da pilha: pega todas) -> `carried` (caixas na cabeça) -> `inside` (ao entrar no café) -> abrir (E na pilha do salão): tudo o que veio na caixa vai para a bolsa; com móveis, ela escolhe posicionar agora (um depois do outro) ou guardar. Ao confirmar o pedido, os itens são empacotados (`src/core/parcels.ts`: o maior primeiro, cada um na primeira caixa onde cabe; maior que a caixa vai sozinho) e cada entrega guarda a sua caixa (`deliveries[].box`; sem ela, a caixa é só dela, como nos saves antigos). A pilha e o limite contam caixas (`session.boxesAt`, `pendingDeliveries`). Compras no caixa do mercado continuam na hora.

## Atendimento (Fase 1): receitas, cardápio, mãos e louça

`data/recipes.json` (schemaVersion 2):

```jsonc
{
  "id": "recipe.black_coffee", "name": "Café preto", "icon": "cafe_preto",
  "ingredients": { "item.coffee_ground": 1, "item.paper_filter": 1 },   // doses
  "equipment": "coffee_machine",        // chave em service.json: equipment (cafeteira, bule, liquidificador)
  "vessel": "cup",                      // cup (xícara), glass (copo), plate (prato)
  // a louça (vessel) diz onde é servida: service.json, servedAt
  "prepMinutes": 10, "price": 12,
  "unlock": { "milestone": "milestone.customers_25" }   // opcional: condição para aparecer no quadro (hoje: o selo)
  // "alternative": { "equipment": "juicer", "ingredients": {...} }   // opcional, só 1 etapa: outro equipamento, sempre premium
  // "display": true   // opcional: confeitaria, precisa de uma vitrine (item com display: { slots, fullTile })
  // "batch": { "yields": 6, "name": "Bolo de morango", "icon": "bolo_morango" }   // opcional: fornada, rende o bolo inteiro (vai para a vitrine); o cliente pede a fatia
  // "temp": "hot" | "cold"   // opcional: a procura muda com a estação e o clima (service.json: demand)
  // "seasons": ["winter"]   // opcional: só nessas estações (fora: status "season", sai do quadro na virada, evento menu.season)
  // "window": { "season": "winter", "from": 1, "to": 7, "name": "Semana do Natal" }   // opcional: só nesses dias
}
```

Evolução das receitas: o café abre só com o café preto; as outras destrancam por clientes atendidos (`served`): chá preto 6, suco de laranja 15, latte 25, pão de queijo 35, chá verde 45, suco de morango 55, limonada 65, bolo 80. Ao destrancar, um aviso aparece uma vez (evento `recipe.unlocked`, flag `recipe.known.<id>`; na abertura de um save só marca, sem aviso). Equipamentos (tags de `service.json: equipment`) e ingredientes (tag `ingredient`) só aparecem no catálogo e no mercado quando alguma receita destrancada usa eles; ingrediente que nenhuma receita usa fica escondido.

`data/service.json`: `menuSlots` (4), `servedAt` (onde cada louça pode ser servida: xícara e copo `["standing", "table"]`, prato `["table"]`), horário (`schedule`: `default` com `days` (segunda a domingo), `open` e `close`; `earliest`/`latest`, `stepMinutes`, `minHours`: as regras do app Horário; fora do horário não entra cliente novo, a fila vai embora e quem já está no lugar termina; ela só encerra o dia quando o último cliente sair), chegada (`firstArrivalMinutes`, `arrivalEveryMinutes`), `patienceMinutes`,  `shoppingListBelow` (lista de compras: ingrediente do cardápio com menos doses que isto, contando a troca premium, é anotado pelo botão do cardápio; save v24: `shoppingList`, IDs na ordem, somem no `item.bought`), `consumeMinutes`, `review` (avaliação ao sair, `src/core/review.ts`: `start`; `queue`, `seated` e `dirt` são faixas `{ over, minus }` (a maior alcançada tira `minus` estrelas; espera em fração da paciência gasta, sujeira em contagem); `gaveUp` (nota de quem desiste); `reputation` (`"1"` a `"5"`: reputação por nota); o evento `customer.left` leva `stars` e `reputation`), `enabledWhen` (`{ "business": "soft_open" }`: a partir do funcionamento parcial), `queue` (células da fila), `sink` (pia), `pantry` (a célula da frente do armário da cozinha, a despensa: E ali abre a despensa e guarda os ingredientes da mochila), `equipment` (chave -> tag do móvel), `standingTag` (`bar`: balcões onde o cliente fica em pé), `tableTag`, `chairTag`, `surfaceTags`, `vessels` (nome e ícone), `customerTints` (clientes provisórios).

`data/carry.json`: `carryCapacity` (1 na Fase 1) e `speedPenaltyPerItem`. Bandeja (`tray.item`): vale quando está **selecionada na barra de itens** (`service.syncTray`); com ela, leva até `tray.capacity` louças; sem ela, uma por vez. Com mais louça nas mãos do que cabe sem bandeja, ela só sai quando sobrar o que cabe. Gato ou saco pesado com as mãos vazias: larga a bandeja. No jogo, bandeja ou louça na mão aparecem sempre como a bandeja nas mãos com uma louça em cima (o número não aparece).

Itens: `servings` (doses por pacote; pó de café 10), `dishes` (conjunto de louça: `item.dishes_set`, presente da Gabi = 6 xícaras + 6 copos + 6 pratos) e `inBag` (`false`: ao receber, não vai para a mochila; fica a marca `received.<id>`, que a condição `owned` conta: a chave da padaria e o presente da Gabi, que vira louça limpa. Save antigo com eles na mochila: a leitura tira e grava a marca).

Regras:
- **Esgotado**: falta equipamento posicionado, dose de ingrediente ou louça limpa livre. Aparece no quadro e não é pedido.
- **Capacidade** (`src/core/capacity.ts`), sem teto fixo: cada cliente ocupa um lugar (em pé na frente de um balcão, ou cadeira junto de mesa) e uma peça de louça. Quem fica em pé só usa louça servida em pé (beber: xícara ou copo); quem senta usa qualquer uma servida na mesa (comer: prato só sentado). Louça contada por tipo: limpa + já servida (a suja não conta), só a das receitas do quadro (quadro vazio: toda). O resultado diz o total, o máximo em pé, o máximo sentado e se dá para comer; aparece no quadro do cardápio (M). Lotado, quem chega espera na fila.
- **Ciclo**: cliente chega (em pé na frente de um balcão `bar`, ou na fila) e pede algo do quadro -> E no equipamento prepara o pedido mais antigo (barra de progresso; ingredientes e louça saem quando fica pronto) -> E pega -> E perto do cliente entrega (ele paga) -> consome -> deixa a louça suja no balcão (ou na mesa) -> E pega -> E na pia lava (volta para o estoque limpo).
- **Mãos x mochila**: mochila = `inventory` (abstrato, tecla I). Mãos = `hands` (bebida, louça suja, item como petisco). Soltar: balcão, mesa, equipamento ou chão livre, ao lado dela, uma coisa por célula.

Condições novas: `{ "menu": { "gte": 1 } }` (receitas no quadro), `{ "served": { "gte": 1 } }` (clientes atendidos).

Arte do atendimento (`data/service_art.json`, só a interface usa): quadro do cardápio por número de slots (imagem + posição do ícone e do preço de cada slot), véu e marca de esgotado, balão do pedido (normal, impaciente abaixo de `impatientBelow` da paciência, furioso abaixo de `furiousBelow`; ícone no `iconSlot`; `scale`: tamanho no mundo; `patienceBar`: barra de paciência em cima do balão, encolhe até o cliente desistir, cor pelo humor), `dishIcons` (louça na mão e no balcão na arte nova: pedido pronto = ícone da receita, suja = `dirty[louça]`, `scale` = tamanho em relação ao ícone), `trayOnHands` (meio da bandeja em relação ao ponto medido das mãos, por direção; `trayHand` vale só sem a medida), `trayHold` (de frente e de costas, a bandeja reta; de lado, a de perspectiva, espelhada para a esquerda), balão "aguardando" (fila), barra de progresso (9 quadros), moeda e louça 16x16 no mundo (linha por louça, coluna limpa/cheia/suja). Os arquivos vêm de `scripts/import-fluxo.ts`. Clientes: `service.json: customerLooks` (NPCs `npc.customer_01..10`).

Móveis em cima de outros: `"placeOn": "bar"` no item (cafeteira, bule, liquidificador, fogão, forno) — só pode ser posicionado numa célula com um balcão (tag `bar`) livre; é desenhado `world.counterLift` pixels acima (no tampo). O balcão com algo em cima não pode ser recolhido e não vira lugar de cliente em pé. Sem nenhum balcão livre, o item nem vai para a mão: fica na mochila com um aviso.

## Home, textos, som e configurações

- `data/game.json`: `title` (o nome mostrado na Home) e `locale`.
- `data/i18n/pt-BR.json`: textos da Home, saves, opções, créditos e pausa. Outro idioma: outro arquivo com as mesmas chaves (`t("home.continue")`, com `{nome}` para valores).
- `data/audio.json`: dois canais, `music` e `ambient`; cada faixa tem `file` (caminho em public/, `null` = ainda sem arquivo: o canal fica pronto e mudo) e `loop`. `scenes`: música e ambiente da Home e de cada mapa. `fadeMs`: transição.
- Configurações de som (`biscuit-paws:settings`, à parte do save, valem para todos os slots): `{ version, music: { on, volume }, ambient: { on, volume } }`. Aplicadas já na Home. O áudio só toca depois do primeiro toque/clique (o navegador exige).

## Negócio: estágios e inauguração (`data/business.json`)

```jsonc
{
  "schemaVersion": 1,
  "softOpenWhen": { "all": [{ "beat": "story.chairs" }, { "placed": "item.coffee_machine" }, { "placedTag": "table" }, { "placedTag": "chair" }] },
  "requiredSurfaces": ["surface.wallpaper", "surface.wainscot", "surface.hall_floor", "surface.counter_floor"]
}
```

- `state.business` (save v11): `closed` (fechado) -> `soft_open` (funcionamento parcial: atende com o mínimo e já ganha dinheiro, **sem placa**) -> `inaugurated` (com placa). Só avança: tirar a mesa depois não fecha o café. Evento `business.changed`.
- `closed` -> `soft_open`: sozinho, quando `softOpenWhen` vale (a sessão confere sempre que a história é reavaliada).
- `soft_open` -> `inaugurated`: efeito `{ "setBusiness": "inaugurated" }`, do marco `story.inauguration` (depois do primeiro cliente). As metas são: reforma completa (`{ "renovated": true }`: os dois reparos do construtor, interno e externo) e a placa recebida.
- A placa (`item.cafe_sign`) tem `"requires": { "renovated": true }`: só aparece à venda depois da reforma. Na fachada, a lousa só aparece inaugurado.
- Condições: `{ "business": "soft_open" }` (já chegou a esse estágio; inaugurado conta) e `{ "renovated": true }`.
- Upgrades: `upgradeTag` (`"upgrade"`) e `upgradesWhen` (`{ "business": "inaugurated" }`): item com a tag só aparece para comprar (Market, mercado e Assistência técnica: `itemUnlocked`) quando a condição vale. Hoje: lava-louças, pote de ração e caixa de areia automáticos.

## Personagem principal (`data/character.json`)

- Escolhida só no início do jogo: Novo jogo -> slot -> **Sua personagem** (nome obrigatório, até 14 letras; pronome ela/ele) -> prólogo. Não muda depois.
- **Manequim em camadas** (decisões 077, 083 e 087): o manequim do PixelLab (64 px por tile) com a **roupa** (figura inteira, nas cores do desenho) e o **cabelo** por cima. Mudam de cor a **pele** (por código, `src/core/recolor.ts`), os **olhos** e o **cabelo** com a sobrancelha (arquivos já prontos em cada cor, decisão 333). O criador mostra `skin, eyes, hairStyle, hairColor, top` (`CREATOR_KEYS`) e só as opções com arte ou cor (`creatorOptions`). O **contorno** da pele é a região 9 da máscara: o tom de pele vezes `mannequin.outline`; `mannequin.hairOutline` diz, por cor de cabelo, a menor luz do contorno (decisão 405).
- Opções com **IDs em inglês e estáveis** (o save guarda só eles): `skins`, `hair` (`styles` com `none` = careca, `colors`), `top` (`styles`). `top.colors`, `bottom`, `shoes` e `accessories` são do criador antigo: os IDs continuam nos dados para os saves antigos, mas não têm efeito.
- Save (v12): `state.player = { name, appearance, pronoun }`; `appearance` tem `skin, eyes, hairStyle, hairColor, top, topColor, bottom, bottomColor, shoes, shoesColor, glasses, head`. `null` = `default` dos dados. Escolha que sumiu dos dados volta ao padrão ao carregar; escolha que existe mas não tem arte (ex.: roupa do criador antigo) usa a peça de reserva.
- `mannequin`: `basePath` (em public/), `resolution` (2 = arte em 64 px; o sprite é desenhado na escala 1/resolution e a caixa dos pés de `player.json` é multiplicada por ela), `frameWidth` x `frameHeight` (80 x 128), `anims` (`walk, idle, tray, carry, work`), `poseAnim` (animação de cada pose do jogo), `outfits` e `hair` (ID -> `true` = todas as animações; `false` = só a imagem de frente: o criador mostra, parada, e no jogo vale `fallback`), `ramps.skin` e `ramps.hair` (ID -> `[matiz, saturação, luz mínima, luz máxima]`).
- `bodies` (os corpos do criador) e `mannequin.bodies.<id>` (decisão 339): o corpo que não é o padrão tem `basePath`, `frameWidth`, `frameHeight`, `outfits`, `hair` e `fallback` próprios; o resto do `mannequin` vale para todos. Uma roupa é de um corpo só. No save, `player.appearance.body` (v44).
- Arquivos (de `npm run mannequin`, em `basePath`): `outfit_<id>_<anim>.png` + `_mask.png` (canal vermelho: 1 = pele, achada pela paleta do rosto e longe das cores da roupa), `hair/<id>/<cor>/<anim>.png` (só os fios), `brows/<cor do cabelo>/<anim>.png`, `eyes/<cor>/<anim>.png` (`mannequin.eyes`: um tom para cada tom de `mannequin.iris`) e `front` de cada peça para a prévia. Folhas com 4 colunas e linhas baixo, esquerda, direita, cima.
- `poses`: `tray` e `cat` **andam** (a bandeja e o gato no colo são desenhados pelo jogo; caixas nas mãos usam a pose `cat`); `sweep`, `wash`, `operate`, `stir` e `wipe_table` são **paradas** e usam a animação de ação (`actionMs` = quanto dura; varrer segue a vassoura). As mãos do manequim estão sempre vazias.
- `presets`: os exemplos do botão "Exemplos" (só com opções do criador). "Aleatório" sorteia com RNG injetado entre as opções do criador.
- Textos: `{player}` nas falas vira o nome dela (falas dela usam `"speaker": "{player}"`). Sem nome (save antigo), `", {player}"` some com a vírgula e o falante vira "Você" (`ui_text.playerFallback`).
- Mãos (`data/hand_anchors.json`, gerado por `npm run hands`, não editar à mão): roupa -> animação (`tray`, `carry`, `work`) -> direção -> 4 quadros, cada um o ponto das mãos em pixels da arte a partir do meio dos pés. Cada roupa foi desenhada à parte e põe as mãos num lugar diferente. O jogo prende a bandeja, a louça, o gato no colo, as caixas e a vassoura a esse ponto no quadro de agora (`Player.handPoint()`); na caminhada comum vale o `handAnchor` fixo de `service_art.json`.
- Peça nova: gerar no PixelLab com o mesmo movimento do manequim, pôr os quadros em `assets/_pixellab/personagens/protagonista/manequim/`, registrar em `scripts/import-mannequin.ts` (`FULL` ou `FRONT`) e no `data/character.json` (`top.styles`/`hair.styles` + `mannequin.outfits`/`hair`), e rodar `npm run mannequin` e `npm run hands`.

## Cômodos do café (`data/rooms.json`)

O café é **um mapa só** (`data/maps/cafe_main.json`, 44 x 11): Salão (colunas 0-15) | parede | Porão (17-24; o antigo quartinho, mesmo ID `room.back_room`, com a escadinha de 2 tiles na passagem) | parede | Quintal secreto (26-43). Salão e porão são contínuos (sem fade). O quintal não tem passagem pela parede: a porta dele fica na parede de cima do salão (os fundos), e quem leva até lá são as portas do mapa que apontam para o próprio mapa (`door.to_backyard` e `door.from_backyard` em `cafe_main.json`, com `requires` do quintal aberto); a validação de alcance conta essas portas como caminho. A câmera só vai até onde ela conhece (cômodos não ocultos).

- **Cômodo** (`rooms[]`): `id` estável (`room.*`), `name`, `initial` (estado num jogo novo), `area` (células, inclusive), `outdoor` (luz de fora), `discover`, `unlock`, `restore`, `capacity` (`cats`, `customers`), `features`, `sleep` (cama e onde acorda), `look` / `variants` + `variant`.
- **Estados:** `locked` (oculto, escuro) -> `discovered` (ela sabe; meio-escuro; a passagem vira porta fechada) -> `abandoned` (aberto, sujo) -> `restored` (reformado). Só avançam.
- **Ritmo:** os cômodos vêm depois do café andar sozinho. Quartinho: inauguração (a partir do dia 26) + o selo `{ "milestone": "milestone.customers_40" }` (40 clientes); quintal: quartinho reformado + 100 clientes. Quando existirem "nível de clientes" e "desafios diários", basta trocar estas condições em `discover.when`.
- **Descoberta** (`discover`): `trigger` = `key_found` | `cat_leads` | `neighbor_tells` | `renovation` (muda só a cena: `cat_leads` põe o gato miando na porta), `when` (condição; automático), `dialogue` e `highlight` (porta que pulsa, com a câmera indo até ela). O efeito `{ "discoverRoom": "room.x" }` descobre por uma fala/marco.
- **Abrir** (`unlock`): `cost` (obra paga no catálogo, seção Obras), `minCats`, `beats`. Porta com `requires.item` (a chave) abre com **E** na porta, se ela tiver o item (`consumesItem` gasta). Com `builder` (`days`, `site`: célula e para onde ele olha), a obra é do Tião: ligação, orçamento adiantado, uma obra por vez, e ele trabalha os dias no `site`; o mesmo vale para `restore.builder` (a limpeza continua antes). `clear` (`cost`, `label`, `builder`): limpeza pesada do Tião, antes da reforma, que tira a sujeira `heavy` do cômodo.
- **Reformar** (`restore`): limpar toda a sujeira com `dirtTag` e pagar `cost` (Obras); ou sozinho quando `when` valer (o salão: `{ "renovated": true }`). A sujeira de cômodo fechado não aparece nem se limpa; no mapa, a dos cômodos tem a tag `room` (o "\*" de saves antigos não a limpa). Sujeira com `gives` esconde um item (a chave), com `foundDialogue`.
- **Visual** (`look`, e `variants[variant]` por cima): `legend` e `legendByState` trocam o tile de letras do mapa; `objects` e `objectsByState` põem peças. Quintal: `variant` = `hedge` (sebe; a variante de tijolo saiu na arte nova, decisão 065).
- **Passagens** (`doors[]`): `id` (`door.*`), `at`, `from`, `to`, `initial` (`hidden` | `locked` | `open`), `tiles.hidden` (parece parede; sem ele, escondida não desenha nada), `tiles.locked`, `tiles.open` (sem ele, aberta é chão; com ele, a porta continua desenhada, como a do jardim) e `tiles.lockedOverlay` (por cima, trancada: o cadeado); `drop` desce o desenho da porta e do cadeado tantos pixels, para encostar no piso. Porta no vão de uma parede divisória: a célula dela e as dos dois lados não aceitam móveis; porta embutida na parede de cima: ela, a célula de cima e a da frente. Objeto do mapa com `inWall` pode ter a base na parede (porta embutida).
- **Capacidade de gatos** = soma de `capacity.cats` dos cômodos abertos (aparece no catálogo). `capacity.customers` é só informação: o atendimento não tem teto fixo.
- **Funcionalidades** (com o cômodo reformado): `sleep` = a cama oferece "dormir no café" depois de `goHomeFrom`; ela acorda em `sleep.wake` (também depois de desmaiar), e a porta da fachada não manda mais para casa. `playground` = módulos (itens com a tag de `playground.tag` e `"room": "room.backyard"`, liberados por `requires`: quintal reformado e `{ "cats": { "gte": 10 } }`) dão `pointsPerModulePerDay` de afeto a cada gato por dia.
- `separateView` (opcional): lugar à parte, que se alcança por uma porta e não é vizinho de verdade (o quintal, que no mapa fica do lado do porão): dentro dele a câmera mostra só ele e o que está em volta fica escuro; fora dele, ele fica fora da câmera do café.
- Itens com `room` só podem ser posicionados naquele cômodo. Condições novas: `{ "room": "room.x", "atLeast": "abandoned" }`, `{ "cats": { "gte": 10 } }`, `{ "catsReady": true }` (todos os gatos abrigados castrados, e ela sabe, e sem doença; a feira de adoção pede), `{ "menuStocked": true }` (uma receita do quadro tem os ingredientes na despensa).
- `items.json: variants.colors`: `{ name, items: { "item.x": "#rrggbb" } }`, o mesmo desenho em cores diferentes (um cartão só no Market e nas novidades). A cor sai do desenho, e todas têm o mesmo preço (decisão 362).
- **Novo cômodo** (cozinha, sótão, porão...): área livre no mapa (parede divisória e passagem) + uma entrada em `rooms` e em `doors`. Arte: `npm run backyard` importa o quintal e desenha os provisórios.

## Calendário e estações (`data/seasons.json`)

- `daysPerSeason` (30), `order` (inverno, primavera, verão, outono; o jogo começa na primeira, na época de Natal; o Natal é o dia 25 do inverno), `names` (no HUD: "Inverno 12 · dom"). A estação sai de `state.day`: o save não guarda nada novo.
- `startWeekday`: dia da semana do dia 1 (0 = segunda; 2 = quarta, o primeiro dia do jogo). Usado no HUD, no app Horário e no Calendário.
- App **Calendário**: `seasonStarts` (título do primeiro dia de cada estação) e `events` (`{ "id": "cal.*", "title", "day" | "fromSeason", "everyYear"?, "hideWhen"? }`): Natal e Ano Novo todo ano, a inauguração (`day: 26`, some depois de `story.inauguration`), o sorteio do amigo secreto (dia 18). `session.calendar(from, to)` junta tudo (`src/core/calendar.ts: calendarEntries`).
- `maps`: mapas que mudam com a estação (a rua). Tiles com os `prefixes` ganham o da estação (`street_calcada_a` -> `spring_street_calcada_a`); peças com `snowPrefix` (neve, montes, a neve por cima de objetos) somem fora do inverno; o que não existe na estação (abeto de Natal, pegadas) some. A cor do dia e da noite usa a estação do dia (`daynight.json: seasons`).
- Condição `{ "fromSeason": "spring" }`: a partir da primeira vez que a estação chega (dia 31). Texto `{daysUntil:spring}`: dias que faltam. Condição `{ "season": "winter" }`: a estação de hoje (todo ano; ex.: a guirlanda que a Dona Neusa traz no primeiro inverno). Condição `{ "weekday": [5] }`: o dia da semana de hoje está na lista (0 = segunda ... 6 = domingo; ex.: a Camila na praça aos sábados).
- NPCs do mapa (`npcs` em `data/maps/*.json`) aceitam `when` (condição): só aparecem quando vale (avaliado ao entrar no mapa; no dia do encontro da estação, os que têm `when` não aparecem). Com conversa em `npcs.json: talks`, E conversa e dá presente, como a Fernanda na clínica.
- Favor `weekly_item` (friendship.json, recompensa de 10 corações) aceita `alt`: semana sim, semana não chegam os itens de `alt` no lugar de `items` (a Camila: ração e areia). `ced.json: campaign.partner` (`{ npc, at }`): quem fica no beco ao lado da Fernanda no dia da campanha.
- **Caixa de enfeites de Natal** (`data/festive.json: box`): `{ item, tag, opensIn }`. Na virada do último dia do inverno, os móveis com a `tag` (`xmas`), posicionados ou na mochila, vão para a caixa (`state.xmasBox`, save v33) e o `item` (`item.xmas_box`, kind `key`) fica na mochila; o que estava em cima de um enfeite volta para a mochila. A caixa só abre na estação `opensIn`: pela mochila, "abrir" tira um enfeite por vez e já entra no modo de posicionar; posicionou, sai o próximo (Esc para; o resto continua na caixa). Vazia, a caixa some. Os presentes (`xmas_gift`) não entram. Na sessão: `packXmasBox()`, `openXmasBox()` (`box_closed` | `box_empty`), `xmasBoxCount()`. Eventos `xmas.packed` (`count`) e `xmas.box_opened` (`itemId`, `left`). O check acusa item de caixa inexistente ou móvel, estação errada e tag sem nenhum item.
- **Amigo secreto** (`data/festive.json: secretSanta`; regra em `src/core/secretSanta.ts`): `season`, `drawDay` (18), `day` (25), `closeAt` ("12:00"), `partyAt` ("19:00"), `proposer` (`npc.gabi`), `proposalWhen` (condição: depois do prólogo, no salão do café, das 9h às 18h), `proposalScript` (`scr.xmas_santa_draw`), `partyScript` (`scr.xmas_party`), `partyWhen` (a ceia só começa com ela no salão; até lá, ela anda livre), `partyEndScript` (`scr.xmas_party_end`: depois da entrega, a reação, o presente dela e o fim da noite), `partyLights` (na noite da ceia, a cor de dentro do café é a desta hora: as luzes acesas), `giftTag` (`xmas_gift`), `points` (`loved`, `liked`, `party`: pontos de coração), `playerGifts` (`first`: o globo de neve do café no primeiro amigo secreto; `later`: sorteado nos outros anos), `stockings` (`{ item, happiness, points }`), `noGiftDialogue`, `receiveDialogue` e `friends[]` (`{ npc, name, known, likes, hint, dialogues: { loved, liked } }`: `name` como entra na frase, "a Dona Neusa"; `known` = condição de já conhecer; `likes` = o presente preferido; `hint` = a dica). Entre `drawDay` e a véspera, com o `proposer` conhecido e `proposalWhen` valendo, ela tira um dos amigos conhecidos (`state.secretSanta`, save v34; um por ano) e o roteiro da proposta roda. No Natal: o atendimento fecha em `closeAt`; em `partyAt` sai o aviso de que a ceia começou (`event.starting`, `id: xmas_party`) e o roteiro da ceia começa quando `partyWhen` vale (ela no salão). Nada trava: perdeu a ceia, ela fica `missed` e quem a tirou deixa o presente dela na porta (`xmas.santa_missed` com `itemId`). A troca usa o presente da mochila: o `likes` vale `loved`, outro com a `giftTag` vale `liked`, nenhum vale `none` (`noGiftDialogue`); todo convidado ganha `points.party`. Quem a tirou é sorteado entre os convidados. Meia (`stockings.item`) posicionada: na manhã de Natal, cada gato do café ganha alegria e pontos. Dia acabou sem a ceia: `missed`. Na sessão: `santaGuests()`, `santaRecord()`, `secretSanta()` (para a interface), `checkSecretSanta()` (a cada minuto), `secretSantaExchange()`, `secretSantaReceive()`, `santaPartyPending()`. Eventos `xmas.santa_drawn`, `xmas.santa_exchanged` (`npc`, `result`, `itemId`), `xmas.santa_missed`, `xmas.day` (`closeAt`, `partyAt`, `party`, `stockingCats`). Condição `{ "santaGuest": "npc.x" }`: o amigo vem este ano (já é conhecido). Condição `{ "playerRoom": "room.hall" }`: ela está no café, nesse cômodo (o jogo avisa a célula dela a cada quadro: `session.setPlayerCell`). Textos: `{santa:name}`, `{santa:hint}`, `{santa:giver}` (`src/game/ui/text.ts`); interface em `ui_text.json: secretSanta`.
- **Ceia preparada** (`secretSanta.treat` e `secretSanta.prep`): `treat` = `{ points, chancePerMinute, take: { npc: fala }, refuse?: { npc: fala }, years: [{ recipe, name?, mix?, plural, call?, callWhen?, take?, refuse? }] }` (`recipe`: uma receita `special`; `name`: o nome nas falas; `call`: a ligação da manhã, se `callWhen` vale) (o quitute do ano: `years[(ano - 1) % n]`; `{treat}` = o nome da receita em minúsculas, `{treats}` = `plural`; as falas do ano valem por cima das de sempre). `prep` = `{ title, extrasTitle, pointsPerStep, steps: [{ text, when }] }` (a meta do ano, do sorteio ao fim da ceia, gerada pela sessão: `session.goals()` junta com as da história; `beatId` `xmas.party_prep`). Condições novas: `{ "christmasDay": true }`, `{ "christmasTreat": "<receita ou mistura>" }` (hoje é a ceia e o id é o quitute do ano: a receita usa no `unlock`, a mistura no `requires`), `{ "santaTreat": { "gte": n } }` (o quitute nas mesas no dia da ceia + os já pegos), `{ "santaTreatServed": { "gte": n } }` (os pegos pela turma); `placedTag` aceita `exceptItem`. `partyChat` aceita fala `{ text, when }`. O save guarda `secretSanta.treatTaken` (opcional). Evento `xmas.treat_taken`, `xmas.prep_bonus`; `xmas.day` leva `treat: { name, mix, called }`. Receita com `"special": true`: fora do cardápio, dos pedidos, da entrega a cliente e das receitas aprendidas, sem preço; sai pela escolha no equipamento; avisa todo ano em que libera; o que sobrar pronto some no fim do dia e a louça volta limpa. Item novo à venda (lojas ou Market, preço > 0): evento `item.unlocked` (flag `item.known.<id>`; ao abrir o jogo, só marca).
- **Ano Novo** (`data/festive.json: newYear`; regra em `src/core/newYear.ts`): `season` e `day` (a véspera, inverno 30), `gatherAt` ("23:30": a vizinhança chama para a rua), `curfew` ("25:00": a hora-limite da véspera, depois da meia-noite e até o desmaio), `when` (condição: depois do prólogo), `startWhen` (o roteiro só começa com ela na rua ou no salão), `script` (`scr.new_year`), `points` (coração com cada amigo) e `fireworks` (`everyMs`, `particles`, `speed`, `lifespan`: `[mín, máx]`; `colors`). Em `gatherAt` sai o aviso "Fogos começando agora" (evento `event.starting`, `id: new_year`) e a cena começa quando `startWhen` vale (ela na rua ou no salão); nada trava: se a véspera acabar sem os fogos, só um aviso no dia seguinte (`newyear.missed`). Em `gatherAt`, uma vez por ano (flag `newyear.seen.<ano>`), o roteiro leva ela para a calçada do café; os amigos que ela conhece (os de `secretSanta.friends`, condição `santaGuest`) chegam dos dois lados, contam até a meia-noite e os fogos estouram no céu (desenhados por código, `src/game/FireworksLayer.ts`, por cima da cor da noite). Eventos `newyear.eve` (manhã do último dia, o aviso) e `newyear.started` (`friends`). Na sessão: `newYearPending()`, `checkNewYear()` (a cada minuto).
- `weatherFixed` (`[{ season, from, to, weather }]`): clima garantido nesses dias, por cima do sorteio. Hoje: neve na véspera e no dia de Natal (inverno 24 e 25).
- **Inauguração** (`story.inauguration`): os reparos de dentro e de fora (`renovated`) + a placa + `{ "all": [{ "day": { "gte": 26 } }, { "not": { "eventDay": true } }] }` (condição `eventDay`: hoje é Natal, véspera de Ano Novo, Halloween, encontro da estação ou evento no quintal; `session.isEventDay()`). O passo mostra quanto falta (`{untilDay:26}` no texto: "faltam N dias", "falta 1 dia", "é hoje!", "a data já passou"; frases em `ui_text.json: goals.untilDay`). O marco tem `when` de 8h a 18h: pronta à noite, a festa fica para a manhã seguinte. Ao inaugurar, o roteiro `scr.inauguration`: na rua (com o `decor` de `business.json: openingPrep`), a fita na porta e o corte; depois todos entram no salão para os comentários e os votos de sucesso (cada convidado com o `when` de quem ela conhece), e saem. Antes dela no arquivo, `story.opening_nudge_repairs` / `_sign` / `_prep`: a ligação da Gabi no dia 23 (uma vez, flag `opening.nudged`) com o que falta.
- **Fachada** (`finishes.json: facade`): a superfície `surface.facade` (kind `facade`) troca o tile do objeto `obj.facade_cafe` da rua (menta, rosa, céu; com neve no inverno). A cor vem do reparo externo (e de uma obra de pintura depois).
- Arte: `npm run seasons` importa a rua de primavera, verão e outono.

## Cenas: passo de imagem (`data/cutscenes.json`)

`{ "type": "image", "image": "assets/ui/scenes/...png", "byFacade": { "finish.facade_pink": "..." }, "sound": "inauguration" }`: imagem de tela cheia; `byFacade` escolhe pela cor da fachada (sem arte da cor, vale `image`); `sound`: jingle de `audio.json` ao aparecer. Passo sem texto: emenda no próximo.

## Áudio v2 (`data/audio.json`)

- Grupos: `music` e `jingles` (volume "Música" das Opções), `ambient` e `sfx` (volume "Sons ambientes"). Faixa: `file` ([ogg, mp3]; null = mudo), `loop`, `gain` (mixagem).
- `scenes`: por lugar, `day` e `night` (de `nightFrom` a `nightUntil`) com música e ambiente; `busyAmbient`: burburinho quando há clientes no café; `overrides`: exceções por estação (`seasons`), dia da estação (`day`) e dia ou noite (`night`), que trocam `music`/`ambient` na ordem (a rua: cigarras nas noites de primavera e verão, vento nas de outono e inverno, a música de Natal no dia 25 do inverno). Os fogos tocam `sfx: firework` a cada estouro, com o tom variando.
- `events`: evento do núcleo -> `sfx` ou `jingle` (ex.: `customer.served` -> moeda, `day.started` -> jingle do dia novo). `loops`: cafeteira/liquidificador/bule, fogão/forno, pia e gato no colo tocam em repetição enquanto acontecem (`src/game/audio/SoundEvents.ts`).
- Menus: clique, abrir e fechar; avisos de problema: som de erro. Arte e som: `npm run ui-audio`.

## Chegada de gatos (`data/arrivals.json`, `data/cat_profiles.json`)

- **arrivals.json**: `pacing.phases` (`{ untilDay?, everyDays: [mín, máx] }`: intervalo entre chegadas sorteadas; hoje [5, 14]), `minDaysBetween` (dias mínimos entre o fim de uma chegada e o começo da próxima; hoje 5), `autoStartWhen` (condição; hoje 3 gatos), `queueMax`, `provisional.days` e `arrivals`. Cada chegada: `id` ("arr.*"), `model` (na_porta, pegadas, preso, vizinho_traz, gato_leva, ninhada, dentro_do_cafe, entrega, em_perigo, mural), `kind` (scripted | random), `repeatable`, `minGapDays`, `weight`, `trigger` (`days` [de, até], `hours` [de, até], `seasons`, `weather`, `cats` {gte, lte}, `reputation` {gte}, `when`: condição da história), `place` (`{ kind: cafe_door|street|roof|market|backyard|inside_cafe|clinic, map?, at?, trail?, fadeMinutes?, route? }`: `trail` e `fadeMinutes` nas pegadas; `route` no gato_leva, o fim é onde o gato novo espera), `clue` (meow|footprints|neighbor|poster|leader|noise|inside|box|danger|litter|routine|none), `priority` (fura a fila e os marcos exclusivos), `litter` (filhotes juntos), `cat` (`{ id }` de cats.json ou `{ generate: { personality?, condition?, variant? } }`), `condition`, `needsInside` (necessidades da condição que ficam para dentro do café: com `["food"]`, o gato que a Dona Neusa traz entra direto e come do pote), `steps` (vazio = as do modelo, `src/core/arrivalModels.ts`; ou `{ meet: true }` (ir até `place`), `{ dialogue }`, `{ cutscene }` (o passo de gato `"cat": "arrival"` mostra o gato da chegada), `{ script }`, `{ clue: ponto }`, `{ minigame: { id, difficulty (easy|normal|hard|auto), itemId? } }` (ponto no `place.at`; tenta de novo se não der), `{ choice: chave de ui_text arrivals.choices }`, `{ poster: true }`, `{ feed: { times, item, hours: [de, até] } }` (gato carteiro: vários dias; uma refeição por dia, cada uma uma célula mais perto em `place.route`), `{ ask: [{ npc, tip, difficulty, points }] }` (dicas dos vizinhos: a escolhida vira a dificuldade "auto" do mini game seguinte e dá `points` a quem ajudou)), `result` (`startPoints`, `npc: { id, points }`, `money`, `reputation`) e `whenFull` (provisional | adoption | postpone).
- **cat_profiles.json**: `personalities` (`{ trust: easy|normal|hard, heartsToTrust, pillWindow? }`; `trust` também é a dificuldade dos cuidados (varinha, escova, remédio); `pillWindow`: quanto dura a distração no remédio escondido (1 = normal, desconfiado menos); toda personalidade de cats.json precisa de perfil), `conditions` (`{ health, sick?, age?: kitten|senior }`; regra geral: o gato aceito entra no café na hora, sem esperar nada na porta), `rescueVetCost` (a consulta do gato ferido que ela leva correndo à clínica, no em_perigo), `generated` (`variants`, `names`, `personalityWeights`, `conditionWeights`, `coat` por variante). Nomes na tela: `ui_text.json: cats.personalities`, `cats.conditions`.
- **Clima** (`seasons.json: weather`): pesos por estação (`snow`, `rain`, `sun`), sorteado por dia (`weatherOf`), sem nada no save.
- Modelos prontos: `na_porta` (meet -> cs.arrival_door -> choice take_in), `vizinho_traz` (meet -> choice neighbor_offer; precisa de `result.npc`), `mural` (poster), `pegadas` (meet no esconderijo -> choice; precisa de `place.trail`), `gato_leva` (meet -> `{ lead: true }` -> choice; precisa de `place.route` e de um gato do café para guiar), `preso` (trust auto -> choice; `place.lift` desenha o gato no alto), `ninhada` (meet -> kitten_hunt hard -> choice take_in_litter; `litter`: filhotes juntos), `dentro_do_cafe` (kitten_hunt easy -> trust auto -> choice), `entrega` (meet -> cs.arrival_box -> choice keep_box_cat; os dados acrescentam pistas), `em_perigo` (chase easy -> delivery normal com `hurt_cat`; use `priority`). Textos: `ui_text.json: arrivals` (pista, metas, perguntas, cartaz, fim), com os marcadores `{arrival:condition}`, `{arrival:personality}`, `{arrival:npc}`, `{arrival:leader}`.
- Eventos: `arrival.queued`, `arrival.choice` (`arrivalId, key`), `arrival.started` (`arrivalId, catId, model`), `arrival.step`, `arrival.finished` (`outcome`: accepted|declined|failed; `placement`: sheltered|provisional|shelter_pool|null), `arrival.provisional_settled`, `arrival.provisional_expired`.

### Como acrescentar uma chegada

Uma chegada nova é só dado em `data/arrivals.json` (e textos em `ui_text.json: arrivals` / falas em `dialogue.json`). Escolha o modelo, o gatilho, o lugar e o gato; deixe `steps` vazio para as etapas padrão do modelo, ou escreva as suas (`meet`, `dialogue`, `cutscene`, `script`, `clue`, `ask`, `minigame`, `choice`, `poster`, `lead`). `npm run check` acusa o que faltar. Moldes para as próximas ideias:

- **Gato da moradora idosa**: `vizinho_traz` com `result.npc` = a moradora (NPC novo em npcs.json), `cat.generate.condition: "senior"`, uma fala em `steps` (`meet` -> `dialogue` -> `choice: neighbor_offer`), `whenFull: "provisional"`.
- **Gato que conhece o prédio e leva a um cômodo escondido**: `gato_leva` com `place.map: "map.cafe_main"` e `place.route` até a porta do cômodo; o gatilho pode pedir `{ "room": "room.x", "atLeast": "discovered" }` em `when`; o efeito no cômodo vem da história (data/rooms.json).
- **Tempestade de neve**: qualquer modelo com `trigger.weather: ["snow"]` e `seasons: ["winter"]`; para urgência, `priority: true` e `condition: "cold"`.
- **Gata prenhe**: `ninhada` com `litter` (filhotes) e um gatilho de vários dias (`days: [de, até]`), ou `na_porta` com `condition: "hungry"`; quando houver gestação, um campo novo no gato (`litterIn: dias`) e o efeito na virada do dia (ArrivalSystem.dayEnded).
- **Gato que só confia em um NPC**: `preso` (ou `dentro_do_cafe`) com uma etapa `ask` em que só a dica desse NPC tem `difficulty: "easy"` e bons `points`; ou `script` com o NPC chegando antes do mini game.
