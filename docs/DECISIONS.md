# Decisões (ADR curto)

Formato: data, decisão, motivo, consequência. Nunca apague: se mudar de ideia, adicione uma nova entrada.

## 001. 2D, não 3D
Motivo: custo de arte e de produção bem menor; combina com o estilo Stardew Valley.

## 002. Arte pronta (pixel art 32 x 32, leckie1989)
Motivo: não temos artista. Consequência: tudo em 32 x 32; licença proíbe compartilhar os arquivos.

## 003. Godot foi tentado e abandonado (nov/2026)
Motivo: o editor visual exigia muitos cliques em painéis, e a IA não enxerga a tela do usuário. Os problemas se acumularam em depurar a interface, e não no jogo.
Consequência: migrar para **Phaser 3 + TypeScript + Vite**, tudo em código e dados, que a IA consegue escrever, rodar e verificar sozinha.

## 004. Phaser 3 + TypeScript + Vite
Motivo: stack web (a desenvolvedora é de web), tudo em texto, testável com Playwright. Steam via Electron em marco futuro.
Consequência: empacotamento e algumas peças de motor (colisão, câmera) são nossas, e não vêm prontas como no Godot.

## 005. Mapas e conteúdo como dados, por nome de tile
Motivo: evolução sem quebrar compatibilidade; permitir trocar arte sem tocar no código.

## 006. Sem fiscal como antagonista; o inverno é a pressão
Motivo: tom aconchegante. Meta suave (aquecer os gatos até o Natal), sem derrota.

## 007. Clientes humanos; gatos vivem no café
Motivo: clareza do loop e do papel dos gatos.

## 008. Estações em fases, mas dados preparados desde já
Motivo: não quebrar saves quando entrarem novas estações (`tags`, `season`).

## 009. Nome oficial: Biscuit Paws (nov/2026)
Motivo: decisão da desenvolvedora. "Cat Café" era nome provisório.
Consequência: o jogo, a janela e a documentação usam "Biscuit Paws". O nome do pacote de arte (Cat Cafe 32x32) não muda.

## 010. Colisão só na base das peças altas, como em Stardew Valley (nov/2026)
Motivo: peças com mais de uma linha (árvore de gato, estante, planta alta) têm a parte de cima "em pé". A personagem pode passar atrás delas; o y-sort cuida do desenho.
Consequência: uma peça sólida bloqueia só a **última linha** de células (a base no chão). Paredes continuam sólidas por inteiro.

## 011. Camada de desenho no catálogo (nov/2026)
Motivo: tapete e capacho são planos (não podem cobrir a personagem) e enfeites de parede ficam presos à parede.
Consequência: `data/tiles.meta.json` (nosso) define `solid` e `layer` (`floor`, `wall`, `object`) de cada tile. `tiles.csv` fica igual ao do pacote. `build-tiles` junta os dois em `data/tiles.json`. Só a camada `object` entra no y-sort.

## 012. Bordas do mapa são limite (nov/2026)
Motivo: o desenho do café não tem paredes nas laterais nem embaixo.
Consequência: a personagem colide com os limites do mapa, além das células sólidas.

## 013. Interface em HTML por cima do canvas (nov/2026)
Motivo: texto desenhado num canvas de 640 x 360 fica borrado ou serrilhado. Em HTML fica nítido em qualquer escala, e é a área de conforto da desenvolvedora.
Consequência: `src/game/ui/` usa HTML + CSS (cores da paleta Cosy) num `#ui` escalado junto com o canvas. Mostra o estado da sessão e repassa cliques; não decide regras. Quando o Cosy UI Kit entrar, as molduras podem virar `border-image`.

## 014. História como dados: condição -> efeito (nov/2026)
Motivo: escrever e reordenar a história sem mexer em código.
Consequência: `data/story.json` (marcos, metas), `data/dialogue.json` (falas). O motor (`src/core/story.ts`) só avalia condições; a `GameSession` aplica os efeitos. Formato em `DATA_CONTRACTS.md`.

## 015. A loja começa vazia; móveis são da jogadora (nov/2026)
Motivo: o começo da história é a compra da padaria vazia, e decorar é parte central do jogo.
Consequência: `data/maps/cafe_main.json` tem só o prédio (paredes, piso, janelas, porta, balcão). Móveis comprados ficam no save (`placed`) e são somados ao mapa por `withPlaced`.

## 016. Save antecipado (era o Marco 3) (nov/2026)
Motivo: sem save, os móveis e o dinheiro sumiriam ao recarregar.
Consequência: save v1 com fixture em `tests/fixtures/save_v1.json`, armazenamento assíncrono em `src/platform/`, salvamento automático a cada mudança.

## 017. Modo debug só no desenvolvimento, com save separado (nov/2026)
Motivo: testar com atalhos (dinheiro, pular falas, ver colisão) sem que nada disso chegue à jogadora nem estrague o save "de verdade".
Consequência: F9 (ou `?debug=1`) liga/desliga em `npm run dev`. O debug usa o slot de save `slot-debug`; o normal usa `slot1`. O painel é carregado por import dinâmico e o Vite o remove do build; o plugin `stripDevNotes` (vite.config.ts) tira os `devNote` dos JSON no build. Notas para a equipe vão em `devNote`, nunca no texto da jogadora; o `npm run check` acusa "marco", "debug", "TODO"... em textos da jogadora.

## 018. A loja começa velha e sem balcão (nov/2026)
Motivo: a história começa numa padaria abandonada; montar o balcão e reformar fazem parte do progresso.
Consequência: o mapa base usa os tiles velhos (`*_old`, gerados por `npm run art`) e não tem balcão. As peças do balcão estão no catálogo (seção "Balcão", tag `counter`). O piso de madeira velha marca onde ficava o antigo balcão.

## 019. Pintor fica pronto na hora; save v2 (nov/2026)
Motivo: ainda não há ciclo do dia (Marco 2).
Consequência: `GameSession.paint` aplica o acabamento na hora e emite `surface.painted`. Quando houver dia, dá para trocar por "pronto amanhã" sem mudar o formato dos dados. O save subiu para v2 (campo `finishes`), com migrador da v1 e fixtures das duas versões.

## 021. Metas como subconsciente (nov/2026)
Motivo: o "diário" soava como lista de tarefas; o tom do jogo é íntimo e aconchegante.
Consequência: o painel vira um balão de pensamento ("subconsciente") e os textos das metas em `data/story.json` são escritos como pensamentos dela, em 1ª pessoa.

## 022. Sem renda, nada de ficar presa: pintor depois da Dona Lurdes e devolução total (nov/2026)
Motivo: antes dos clientes (Marco 4) não há como ganhar dinheiro; gastar tudo cedo travava a primeira meta.
Consequência: o pintor só aparece com a flag `painter.available` (`data/finishes.json: unlockFlag`), dada pela visita da Dona Lurdes, que indica o sobrinho pintor. Itens da bolsa podem ser devolvidos com `refundRate` (`data/economy.json`, hoje 1 = 100%). Quando houver renda, dá para baixar o reembolso só nos dados.

## 023. O jogo começa na rua; vários mapas com portas (nov/2026)
Motivo: a história começa diante da padaria velha, e a vizinhança é parte do jogo.
Consequência: `data/maps/street.json` (30 x 11, inverno) com as fachadas e objetos do pacote da rua; `data/world.json` diz onde começar e qual mapa é o café. O catálogo de tiles aceita várias folhas (`data/tilesets.json`). Uma única `WorldScene` troca de mapa pelas portas (sem reiniciar interface nem save) e a câmera segue a personagem quando o mapa é mais largo que a tela. O catálogo (C) só abre dentro do café. Save v3 (`location`, `visited`, `cleaned`).

## 024. Faxina por clique; manchas saem com a reforma (nov/2026)
Motivo: dar sensação de progresso no café abandonado e um motivo para chamar o pintor.
Consequência: sujeira em `dirt` no mapa do café (pacote sujeira, gerado por IA). Teias, poeira, papéis, cacos e o balde saem com clique de perto (meta "Uma boa faxina", antes do cantinho quente). Manchas na parede, rachaduras e o buraco de rato têm `clearedBy` e somem quando a superfície é reformada. Saves antigos vêm com `cleaned: ["*"]` (já limpos).

## 025. Bairro: Vila das Baunilhas (nov/2026)
Motivo: decisão da desenvolvedora (prólogo novo: o bairro onde a protagonista nasceu).
Consequência: o bairro do jogo é a Vila das Baunilhas; "Rua das Amoras" saiu das falas. O nome do jogo continua Biscuit Paws (decisão 009, definitiva).

## 026. Prólogo com cenas em HTML; gatos do Cosy Cats; nome escolhido pela jogadora (nov/2026)
Motivo: o prólogo tem momentos sem mapa (pensamentos, celular); a Tekinha e os gatos de rua precisam de sprites; cada gato novo é especial.
Consequência: `data/cutscenes.json` + `CutsceneView` (HTML por cima do jogo, mundo pausado). Tekinha = Misty (só lembrança); o gatinho de rua = Marmalade. Gatos têm id permanente (`cat.first_stray`); ao abrigar um gato novo abre uma caixa de nome com sugestão (`nameSuggestions`), e o nome vai para o save.

## 027. Itens de gato só depois do primeiro gato; gatos andam sozinhos (nov/2026)
Motivo: comprar caminha e tigelas antes de existir gato não fazia sentido na história.
Consequência: itens com `requires` (núcleo recusa a compra com `locked`; o catálogo esconde). A porta de dentro tem `intercept`: depois da faxina mostra o gatinho (`cs.meow_door`), que é abrigado, recebe nome (caixa com sugestão) e passeia pelo café (`nextCatGoal` no núcleo, com RNG). Corações genéricos por par (`relationships`). Save v4.

## 028. Mercado com caixa por interação (nov/2026)
Motivo: no prólogo não há ração; ela precisa ir ao mercado. Também prepara o sistema de interação (veterinário, vizinhos, gatos).
Consequência: `data/maps/market.json` convertido da cena do `mercado_interior` (20 x 12; entrada embaixo, porta com `direction: down`). Pontos de interação no mapa (tecla E ou clique de perto); o caixa abre a loja (`data/shops.json`) com ícones do `catalogo_compras`. Itens consumíveis (ração, petisco, areia) compram-se só ali. A câmera segue a personagem também na vertical quando o mapa é mais alto que a tela.

## 029. Fim do prólogo: alimentar, coração, cartão e fim do dia (nov/2026)
Motivo: fechar o prólogo como no roteiro, com o primeiro vínculo e o cartão "menos um gatinho...".
Consequência: tigela de ração (tag `food_bowl`) usada com E ou clique de perto gasta uma ração (tag `food`) e dá `feedPoints` de afeto. O efeito `endDay` passa o dia (`day.ended`); por enquanto ela "vai para casa" só no texto e amanhece no café. Cenas pedidas durante uma fala esperam a fala acabar (fila única na interface). O cantinho quente do Ato 1 virou caminha + almofada (as tigelas são do prólogo).

## 030. Tekinha usa o Pebble (nov/2026)
Motivo: pedido da desenvolvedora (lembra mais a gatinha dela).
Consequência: `cat.tekinha` passa da variante `misty` para `pebble` (Cosy Cats). A decisão 026 continua valendo no resto.

## 031. A corretora entrega a chave; roteiros no mundo (nov/2026)
Motivo: a compra precisava acontecer em cena, com uma pessoa, e não só em narração.
Consequência: `data/scripts.json` + `ScriptRunner` (NPCs andam, acenam, falam; todos entram com fade; item grande no centro). Primeiro NPC: a corretora (pacote `corretora_e_vassoura`, gerado por IA). A chave vem do roteiro, não mais da fala de chegada. O marco `story.enter_bakery` (id mantido) agora conclui quando o roteiro termina.

## 032. Varrer com a vassoura (nov/2026)
Motivo: limpar com um clique seco não dava sensação de trabalho; o pacote traz a vassoura animada.
Consequência: a corretora entrega `item.broom` (ferramenta). Clicar na sujeira de perto confere no núcleo (`cleanProblem`), toca a varrida (vassoura na mão, poeira, brilho, ~1,5 s, `data/tools.json`) e só então limpa. A personagem fica parada enquanto varre.

## 033. Ciclo dia/noite por cor e luzes (nov/2026)
Motivo: o prólogo precisa de noite de inverno; o dia precisa terminar (ir para casa) sem quarto ainda.
Consequência: `data/daynight.json` com horas-chave e ajuste por estação (inverno escurece às 17h15 e é mais azul). Uma camada de cor em MULTIPLY cobre o mundo e as luzes do mapa (`lights`) somam brilho com ADD conforme escurece; mapas `indoor` recebem a cor mais fraca. O relógio anda 0,7 min por segundo, parado em falas e cenas. Às 2h o dia acaba sozinho. Fim do dia: tela "Você foi para casa." e ela amanhece na rua às 7h (`world.morning`); `world.sleepMap` é o gancho para o quartinho. Save v5 (`time`).

## 034. A lousa da porta é comprada no catálogo online (nov/2026)
Motivo: pedido da desenvolvedora; a loja velha não deveria já ter a lousa do café.
Consequência: a lousa saiu da rua e virou `item.cafe_sign` (kind `fixture`, seção "Fachada"). Comprada, aparece sozinha na porta (objeto do mapa com `when`). O catálogo diz que é compra online e a entrega chega no café. A meta da faxina mostra quantas teias e sujeiras faltam (ex.: 1/4).

## 035. Dia 2: a Gabi e o Joca; Dona Lurdes em cena (nov/2026)
Motivo: pedido da desenvolvedora (mais marcos no dia 2) e novos pacotes de arte.
Consequência: marcos `story.gabi_call` (7h15 do dia 2, ligação no celular) e `story.gabi_visit` (a partir das 8h30, com ela no café): o Joca fareja o gatinho e a Gabi dá o conjunto de louças (`item.dishes_set`, kind `gift`). Condições `day`, `clock`, `location`. A Dona Lurdes deixou de ser só texto: entra no café por roteiro (`scr.lurdes_visit`). O mercado vende 19 itens de matéria-prima; as receitas ficam em `data/recipes.json` para o preparo futuro. Vassoura trocada pela do pacote `vassoura_nova`.

## 036. Primeiros dias: uma quest por vez, dinheiro com pedidos da vila (nov/2026)
Motivo: pedido da desenvolvedora. Os gatos entram pela história desde o anúncio; o dinheiro tem que vir aos poucos; uma coisa por vez no começo; a espera da Gabi não podia depender de uma ação impossível.
Consequência:
- O anúncio fala da "grande população de gatos" e ela deduz o problema; a fala do vizinho saiu da chegada.
- Ordem: cantinho quente (só a caminha) -> cafeteira (180) -> Dona Neusa (ex-Lurdes: `npc.neusa`, `scr.neusa_visit`; ela dá 50 e indica o pintor) -> no dia seguinte, mesas (60 cada) -> a Gabi liga e chega 90 min depois (`startTimer` + `{ timer }`, botão "Esperar"; chega onde ela estiver) -> cadeiras (sem evento).
- Marcos `exclusive` e `start`; condições `nextDay`, `timer`, `ownedTag`. `story.first_seats` e `npc.lurdes`/`scr.lurdes_visit` foram aposentados (nunca reaproveitar esses ids).
- Pedidos da vila em dados (`data/jobs.json`), jornal "Vila Hoje" no celular (`data/news.json`) e mural no mercado.
- Dia mais curto (1,2 min/s, ~16 min), ir para casa na porta do café depois das 17h, resumo do dia, desmaio às 2h acorda às 10h. Só falas, cenas e transições pausam o relógio; catálogo, loja e celular não (era um dos motivos da espera da Gabi parecer travada).
- Rotina: comida uma vez por dia e poeira que volta. Save v6.

## 037. Compras do catálogo chegam pelo correio (nov/2026)
Motivo: pedido da desenvolvedora; comprar e posicionar na hora não combinava com "comprando online".
Consequência: `data/delivery.json`; o catálogo encomenda (1h, das 9h às 18h, no máximo 3 caixas a caminho ou na porta). O furgão e a entregadora (pacote `correio`, gerado por IA na paleta Cosy; a folha veio ampliada 4x e o furgão 2x, reduzidos por amostragem) deixam as caixas empilhadas na porta; ela pega, leva para dentro e abre uma de cada vez. A Dona Neusa vem quando a caixa da cafeteira entra no café; a Gabi liga quando as duas mesas chegam na porta. Condições `received`, `delivery`, `deliveryTag`; `owned` conta encomendas. Save v7.

## 038. Atendimento, Fase 1: cardápio, mãos e louça (nov/2026)
Motivo: pedido da desenvolvedora (cardápio e itens carregáveis, em duas fases).
Consequência: `src/core/recipes.ts` (tipos e validação), `carry.ts` (mãos), `service.ts` (CafeService: cardápio, pedidos, preparo, louça, clientes; puro, com RNG com semente). Chá com bule e suco com liquidificador (pacote `equipamentos`, gerado por IA na paleta Cosy, 6 quadros animados); pia do pacote `pia` (antes um placeholder gerado por código). A louça da Gabi são 6 peças no total. O primeiro cliente só vem depois das cadeiras, com cafeteira, mesa e cadeira; a quest "O primeiro cliente" abre o café (`cafe.open`). Clientes provisórios: o sprite da personagem tingido. Doses por pacote (`servings`). Save v8.

## 039. Tela inicial, slots de save com backup e som (nov/2026)
Motivo: pedido da desenvolvedora (Home, menu principal, saves recuperáveis, opções de som).
Consequência: cenas Boot (barra de carregamento) -> MainMenu (rua no inverno ao entardecer, neve, postes acesos) -> World. Menus em HTML (`src/game/ui/menu/`) com teclado, mouse e toque. Saves: 3 slots manuais + autosave, backup da versão anterior, restaurar, exportar/importar .json (validado), corrompido não trava (`src/core/saveSlots.ts`, `src/game/SaveManager.ts`, `src/platform/files.ts`). O campo de versão continua `schemaVersion`. Slot manual grava no fim do dia e no "Salvar" da pausa; o autosave grava sempre. Som em dois canais com fade (`src/game/audio/AudioManager.ts`), sem arquivos ainda. Textos em `data/i18n/pt-BR.json`. O criador de personagem (pacote `personagem_principal`) fica para a próxima etapa, chamado pelo "Novo jogo".

## 040. Barra de itens e mochila em grade; varrer exige a vassoura ativa (nov/2026)
Motivo: ao clicar na neve, nada indicava qual item ela usava; pedido da desenvolvedora por uma mochila visual onde se escolhe o item da ação.
Consequência: barra fixa de 8 espaços embaixo da tela (teclas 1 a 8, roda do mouse, clique; some durante falas e cenas). A mochila (I) virou uma grade de ícones; clicar num item põe no espaço ativo (troca de lugar se já estava na barra). Varrer (sujeira do café e neve dos pedidos) só funciona com a vassoura no espaço ativo, regra no núcleo (`cleanProblem`, `doJobPoint`). Clicar num ponto de pedido de longe avisa "mais perto". Save v10 (`hotbar`). Apertar E, conversar e o resto continuam sem exigir item.

## 041. Mais pedidos da vila para juntar a cafeteira (nov/2026)
Motivo: jogando, os 4 pedidos diários não davam para a cafeteira (180) mais o balcão (25), ainda mais com dois deles presos atrás do vaso da rua.
Consequência: 8 pedidos diários depois do prólogo (entre 20 e 35 moedas cada): duas entregas novas (casa de tijolos e casa do fim da rua), neve na porta do mercado e caixotes do mercado. Um teste garante folga de 50 moedas sobre cafeteira + balcão num dia de pedidos. A caixa das entregas aparece no estoque (`sprite` do ponto) e acima da cabeça dela enquanto leva (`carrySprite` do item). A barra de itens sobe para o topo quando a personagem chega perto da beira de baixo da tela, para não tampar o chão.

## 042. Carrinho no mercado, estágios do negócio e capacidade pela louça (nov/2026)
Motivo: pedido da desenvolvedora (compras estilo e-commerce; placa só na inauguração; a Gabi dá a louça inicial; comer só sentado).
Consequência: prateleiras põem no carrinho e o caixa cobra tudo de uma vez; o carrinho fica ao sair do mercado, esvazia ao dormir e não vai para o save. `state.business` (save v11): fechado -> funcionamento parcial (cafeteira, 1 mesa, 1 cadeira, sem placa) -> inaugurado (marco story.inauguration: reforma completa + placa). Sai o teto fixo `maxCustomers`: a capacidade vem dos lugares e da louça por tipo (`servedAt`: beber em pé ou sentado, comer só sentado). A Gabi dá 6 xícaras, 6 copos e 6 pratos. Café, chá e suco do mercado continuam sendo os ingredientes que já existiam (ícones do pacote matéria-prima).

## 043. Usar itens da barra e evolução das receitas (nov/2026)
Motivo: a ração ia da mochila para a tigela sem a personagem fazer nada; e o quadro mostrava tudo logo de cara (pedido: começar com poucos itens e ir expandindo).
Consequência: itens com `use` (ração, petisco) entram sozinhos na barra; alimentar exige a ração ativa (a escolhida é a que vai, simples ou premium) e o petisco ativo vai direto ao gato. A cena toca a animação (ícone na mão, inclina, grãos caindo) e só então o núcleo confirma, como na varrida. Receitas destrancam por clientes atendidos, com aviso; o equipamento e os ingredientes aparecem no catálogo e no mercado junto com a receita que usa eles. As flags `recipe.*` antigas (nada acendia) saíram. Veterinário fica no roadmap.

## 044. Mochila em grade de espaços, ligada à barra (nov/2026)
Motivo: a mochila em cartões com nome e textos ficava poluída e parecia separada da barra (pedido da desenvolvedora, opção A de três).
Consequência: painel no centro com a barra (1 a 8) em cima e a grade da mochila embaixo, só ícone e quantidade; móveis guardados também entram na grade (miniatura do tile). Uma linha de detalhes mostra nome, para que serve e as ações (pôr na barra no primeiro espaço livre, tirar da barra, posicionar, segurar, bandeja). Arrastar da mochila para um espaço põe ali; dentro da barra troca; da barra para a grade tira. Com um item selecionado, 1 a 8 põe naquele espaço. A barra só ganha sozinha o que acabou de chegar: o que ela tirou de propósito não volta. Sem save novo (a barra já está no v10).

## 045. Personagem principal personalizável, com nome e poses (nov/2026)
Motivo: pedido da desenvolvedora (usar o pacote personagem_principal; escolher atributos no menu).
Consequência: Novo jogo -> slot -> criar personagem (nome + aparência, só no início do jogo) -> prólogo. A aparência vai para o save (v12) só como IDs; o jogo monta a folha das camadas ao começar. Sai a personagem provisória. As 7 poses do pacote entram já: bandeja e gato no colo andando; varrer, lavar, operar equipamento, mexer no fogão e recolher louça como animações curtas. O nome aparece nas falas ({player}).

## 046. Assets organizados por função, nomes em inglês e 16x16 só para itens pequenos (nov/2026)
Motivo: auditoria dos assets (`docs/ASSET_AUDIT.md`): pastas por pacote de entrega, nomes misturando português e inglês, sobras sem uso em `public/assets/`.
Consequência: os pacotes ficam intactos em `assets/_originais_pacotes/`; `public/assets/` passa a ter só o que o jogo carrega, por função (`env/`, `interiors/`, `objects/`, `characters/`, `ui/`, `icons/`), com nomes `prefixo_assunto_estado_estação` em inglês (`docs/ASSET_REORGANIZATION.md`). Sobras sem uso vão para `assets/_fora_do_jogo/` (guardadas, não apagadas). As camadas do criador de personagem mantêm os nomes do pacote (são os `asset` de `data/character.json`). A migração é feita por `scripts/migrate-assets.ts` (simulação por padrão, `--apply`, `--undo` pelo log em `assets/_migracao/`). Exceção à grade de 32: itens de fato pequenos (louça nas mesas, moeda, ícones pequenos) podem ser 16x16, desde que o pixel tenha o mesmo tamanho do resto (nada ampliado). A senhorinha se chama Dona Neusa em todo lugar. Próximo passo (outro pedido): dados citarem IDs de asset (`art.*`) via `data/assets.json`.

## 047. App "Meus gatos" no celular (nov/2026)
Motivo: pedido da desenvolvedora: ver os gatos abrigados e a relação com cada um.
Consequência: o celular (P) ganhou apps no topo: "Vila Hoje" (como antes) e "Meus gatos". Cada gato abrigado tem uma ficha com o gato sentado e animado (Cosy Cats, linha "sit"), nome, personalidade (textos em ui_text.json: cats.personalities), corações (0 a 10, "3/10"), se comeu hoje e há quantos dias está no café. A Tekinha, que é só lembrança, não aparece. Núcleo: `session.catProfiles()`. Save v13: `cats[].shelteredOn` (o migrador põe 1).

## 048. Saúde dos gatos e a clínica da Fernanda no dia 6 (nov/2026)
Motivo: pedido da desenvolvedora: barra de saúde, gato doente precisa de consulta, remédio por alguns dias e a clínica chegando no meio da primeira semana.
Consequência: saúde de 0 a 100 (`data/health.json`), que cai por descuido (dia sem comer), por eventos aleatórios (depois do dia 9, com a clínica aberta) e em gatos que já chegam doentes (`arrivesSick`); abaixo de 30, doença fictícia sorteada com semente. No dia 6, ao entrar no café, o primeiro gato adoece e a Fernanda chega (roteiro `scr.fernanda_visit`); a meta "Gatinho doente" é exclusiva e pausa a corrente principal até ele sarar (uma quest por vez). A clínica fica no fim da rua (rua com 36 colunas; porta trancada até `clinic.open`), com interior próprio (`map.vet_clinic`) e a Fernanda fixa ao lado da mesa de exame (campo novo `npcs` no mapa). Consulta com o gato no colo: diagnóstico, receita de 1 a 7 dias sorteados, consulta + remédio pagos na saída; a primeira pode ser fiado (metade de cada ganho paga). Remédio é item da barra (`use: "medicine"`), uma dose por dia. "Meus gatos" mostra a barra de saúde e a doença. Save v13 (junto com `shelteredOn`). Ninguém morre: é um jogo aconchegante.
Prejuízo (pedido da desenvolvedora): gato doente sem tratamento há mais de 2 dias passa a doença para os outros (50% por gato por dia); com 2 ou mais gatos doentes sem tratamento, nenhum cliente novo entra no café. Em tratamento não transmite nem espanta os clientes (ajuste de 2026-11-11: com a receita da clínica, o gato já não conta), para a jogadora sempre poder conter o contágio levando à clínica (`contagion.onlyUntreated` nos dados).

## 049. Cômodos do café: planta contínua, descoberta, obra e reforma (nov/2026)
Motivo: pedido da desenvolvedora (expansão do café: quartinho e quintal secreto, sistema por dados).
Consequência: o café vira um mapa só com áreas por cômodo (`data/rooms.json`); a câmera é contínua dentro dele e só mostra o que ela conhece. Estados locked -> discovered -> abandoned -> restored, com gatilhos de descoberta e um momento (fala + câmera + destaque). Dois custos: abrir (obra) e terminar a reforma (depois de limpar). Capacidade de gatos = soma dos cômodos abertos; a de clientes é só informação. Dormir no café com o quartinho reformado. Ritmo (pedido da desenvolvedora): cômodos só depois da inauguração e de o café ter movimento (clientes atendidos, dias); são recompensas que facilitam a vida, não o começo do jogo. Quintal com variante visual por dados (sebe por padrão). Save v14 (`rooms`, `doors`).

## 050. Estações de 30 dias; inauguração na primavera; pele da interface e áudio (nov/2026)
Motivo: pedido da desenvolvedora: o inverno é o mês para organizar e reformar ("será que em 1 mês eu consigo inaugurar essa loja?"); a arte da inauguração é de primavera. Chegaram também a arte dos menus e o áudio.
Consequência: calendário por dados (30 dias por estação, sem mudar o save); a rua troca de folhas com a estação; a fachada do café entra no pintor (a cor dela aparece na rua e escolhe a arte da inauguração, quando houver); a inauguração exige a primavera, com cena própria e jingle. Os cômodos deixam de pedir dias (a inauguração já é na primavera). Menus com molduras de 9 partes do pacote (sem logo por enquanto: o do pacote diz "CAT CAFE"). Áudio por dados: músicas de dia e de noite, ambientes, jingles e efeitos ligados a eventos.

## 051. Estilo visual novo, desenhado por código; itens assentados; cadeiras de lado (nov/2026)
Motivo: feedback de que o gráfico estava "muito quadrado"; referência enviada pela desenvolvedora (interior aconchegante com volume, luz de um lado e paleta quente).
Consequência: a arte passa a ser redesenhada por scripts em `scripts/art/` (paleta em `palette.ts`, primitivas em `lib.ts`): volume com tampo visível, luz de cima à esquerda, contorno marrom-escuro, madeira escura e acentos pastel. Cada folha mantém o mesmo tamanho e as mesmas posições, então mapas e dados não mudam; a folha anterior fica em `assets/_estilo_antigo/`. Fase 1: folha do café (`npm run art:cafe`); piso xadrez trocado por ladrilho pequeno de pouco contraste, para não marcar a grade. Itens que pareciam flutuar: sujeira aceita `lift` (negativo desce; o buraco de rato encosta no rodapé) e a registradora e o leitor do mercado sobem para o tampo do balcão. Cadeiras de perfil (`item.chair_left`, `item.chair_right`) com a tag `chair`, contadas como lugar. Próximas fases: balcões/equipamentos/louça, rua nas 4 estações, mercado e clínica, sujeira/ícones/interface e, por último, personagens e gatos.

## 052. Arte em 64 px por tile: canvas de 1280 x 720 com a lógica em 640 x 360 (nov/2026)
Motivo: a arte gerada no novo estilo perde o detalhe quando reduzida para 32 px por tile (comparação com 32 e 64 px); a desenvolvedora escolheu 64.
Consequência: `src/game/screen.ts` define `RENDER_SCALE` (2): o canvas tem 1280 x 720 e a câmera de cada cena usa zoom 2, então mapas, colisão, posições, saves e a interface HTML continuam em 640 x 360 e tile de 32. Objetos fixos na tela e rolagem direta da câmera usam `SCREEN_OFFSET_X/Y` (o zoom é a partir do centro, que é o que o seguir e os limites da câmera do Phaser suportam). Os testes de navegador abrem o jogo com `?escala=1` (sem placa de vídeo, 1280 x 720 cai para ~30 quadros/s) e têm 60 s de limite; a conferência visual roda em escala 2. Cada folha tem uma resolução (1 = 32 px, 2 = 64 px), tirada do `tileSize` do JSON de peças em `data/tilesets/` (32 ou 64; outro valor é erro do `npm run check`). Mapas, itens e saves continuam em tiles; o Phaser carrega a folha com quadros de 64 e desenha cada um na escala 0.5 (`src/game/tileArt.ts`), inclusive o fantasma de posicionar e as animações de equipamento e pia. As miniaturas HTML já usam tamanho fixo e não mudam. As folhas vão sendo trocadas uma a uma; a primeira em 64 px é o lote de teste do PixelLab (`npm run pixellab`).

## 053. Mini games: framework e o primeiro, Gato em fuga (nov/2026)
Motivo: pedido da desenvolvedora: mini games disparados por missões, com recompensa em moedas (fase 1: Gato em fuga, Pescaria e Latte art; começar pelo framework e pela fuga).
Consequência: regras no núcleo (`src/core/minigame.ts`: contrato de resultado, dificuldade, cronômetro `Countdown` avançado pela cena, moedas pelos dados; `src/core/chase.ts`: decisões do gato e resultado), números em `data/minigames.json`. Na tela, `MiniGameScene` (instruções -> jogando -> resultado, Esc pausa, "Pular" com 25% das moedas de "ok") e `MiniGameRegistry` (abre por id por cima do mundo, que fica pausado, e devolve o resultado); a interface deles é HTML com a moldura dos menus (nítida em qualquer escala). Controles passam por `MiniGameControls` (teclado e mouse hoje; gamepad depois entra só ali). Arte do pacote em 64 px desenhada na metade; o que faltar vira placeholder pela chave, sem mexer na lógica. A arena da fuga é um mapa de dados (segue a estação). Missão: ponto de pedido `action: "minigame"` (o ponto conta se não falhar); primeiro pedido: "Gatinho fujão" (`job.runaway_cat`). Atalho de teste: `?minijogo=chase&dificuldade=...` e botões no painel de debug.

## 054. Pescaria (nov/2026)
Motivo: segundo mini game da fase 1.
Consequência: lançar (E ou clique na água) -> esperar (boia balança) -> mordida ("!" e som; E dentro de biteWindowMs) -> barra de timing: segurar sobe o indicador, soltar cai; dentro da zona verde (o peixe, que se move) o progresso enche. Pescou: great com precisão >= greatAccuracy. Sorteio por raridade e física da barra no núcleo (`src/core/fishing.ts`, com semente), tabela de peixes nos dados; o peixe vira item (`item.fish_*`, ícones da folha do pacote) e vai para a mochila, e o valor dele soma às moedas (`makeResult` com `bonusCoins`/`itemId`; pular não traz peixe). Perdeu o peixe, lança de novo enquanto houver tempo. A cena base agora centra a câmera na área lógica (zoom da decisão 052). Placeholder: a pose da personagem pescando (o pacote não tem): ela fica na pose normal, virada para a água, com a vara desenhada por código. Ainda sem pedido no mundo (falta um lugar com água no mapa).

## 055. Latte art (nov/2026)
Motivo: terceiro mini game da fase 1.
Consequência: xícara vista de cima com um contorno-guia semitransparente (coração, patinha, estrela, folha) desenhado dos pontos dos dados (o `guias_pontos.json` do pacote, simplificado para um ponto a cada ~3 px); a jogadora desenha segurando o mouse (ou setas + E). Servir (Enter, botão ou fim do tempo) dá a nota no núcleo (`src/core/latte.ts`: cobertura do contorno e precisão do traço) -> 0 a 3 estrelas -> gorjeta somada às moedas. A xícara aparece no dobro da medida do pacote (`cupScale: 1`): na medida dele o contorno teria ~50 px e não dá para desenhar com o mouse. Correção junto: o ponteiro numa cena aberta por cima do mundo vinha em pixels do canvas; `MiniGameControls` converte pela câmera (vale para clicar no esconderijo e na água também). A cena base ganhou `hudButton` (o "Servir").

## 056. Catálogo vira o app Market do celular (nov/2026)
Motivo: o catálogo era uma lista estreita só de texto, difícil de ler; e comprar online combina com o celular.
Consequência: o celular (P) ganhou a moldura do pacote (`data/phone.json`, esticada pelas bordas com border-image, para a tela ficar maior sem borrar), barra de status e tela de início com os apps Vila Hoje, Meus gatos e Market. C abre direto no Market, em qualquer lugar (compra online); posicionar um item da bolsa continua só dentro do café. As abas ficam em `ui_text.json: market.tabs` (Pet = para os gatos; Móveis = balcão e vitrine + clientes; Eletro = tag `equipment`: cafeteira, bule, fogão, forno...; Decor; Construção = fachada + Obras + Reforma), cada uma com grupos por tag (`except` tira tags de um grupo). Cada item é um cartão em grade de 2 colunas com a miniatura recortada da própria folha de tiles (`ui/thumbs.ts`), nome, preço e estado (na bolsa, a caminho). A lógica do catálogo saiu do `GameUi` para `ui/MarketApp.ts`; o mural do mercado continua um painel simples.

## 057. Horário de funcionamento, calendário e a caixa de areia (nov/2026)
Motivo: o café abria num horário fixo, sem a jogadora saber nem escolher; ela podia ir para casa com clientes lá dentro; não havia como ver os dias importantes; e faltava a caixa de areia do gato.
Consequência: app **Horário** no celular, como um agendador: dias da semana e horas de abrir e fechar (de 30 em 30 min, entre 6h e 22h, pelo menos 2 h; regras em `service.json: schedule`), guardado no save (v15). Fora do horário não entra cliente novo e a fila vai embora; quem já está no lugar termina. Ela só encerra o dia (porta ou cama do quartinho) quando o último cliente sair (`goHomeProblem: customers_inside`); o desmaio das 2h continua valendo. App **Calendário**: a estação em grade (segunda a domingo; o jogo começa numa quarta), hoje, dias fechados pelo horário e marcações de `seasons.json` (começo das estações, Natal, Ano Novo, a inauguração); lista dos próximos 60 dias. O HUD mostra o dia da semana. **Caixa de areia**: no dia 2 aparece um cocô no salão (sujeira com `when`); recolher com a vassoura dispara a fala da "esquecida" e a meta "Um cantinho quente" pede a caixa de areia (Market, aba Pet, 15 moedas) e a caminha. Arte provisória desenhada por código (`npm run art:placeholders`), até a do PixelLab.

## 058. Mini games fase 2: framework e Caça ao filhote (nov/2026)
Motivo: a fase 2 traz 4 jogos novos e a reputação felina; o framework precisava de cronômetro opcional, arrastar e soltar e um tutorial na intro.
Consequência: `tutorial` nos dados (1 a 3 linhas + ícone de icons.json), `startTimer` sem segundos = sem tempo, `dragDrop.ts` (estados livre/válida/inválida, volta para casa), `controls.onMove` (setas como passos, para escolher alvos sem mouse), `setHudInfo` (linha no topo) e `audio.sfx(id, { rate })`. **Caça ao filhote** (`kitten_hunt`, regra em `src/core/kittenHunt.ts`): a rua da fuga em tela fixa (`view`), esconderijos sorteados de `hideouts`; cada clique gasta uma tentativa; errou, a dica de calor (`heat`: cor, nome e o miado mais agudo, por distância até o filhote escondido mais perto, `heatRange`); o difícil tem ninhada de 2 a 3. Great = achar todos com até `greatTries` (3) tentativas (no difícil, com 3 filhotes, só sem errar). Cesto, caixote e vaso são placeholders (`PLACEHOLDER(arte)`). Os dados do jogo novo ficam compactos (um esconderijo por linha) para editar à mão.

## 059. Entrega relâmpago (nov/2026)
Motivo: segundo jogo da fase 2, reaproveitando o movimento e a colisão do Gato em fuga.
Consequência: a mesma rua e a mesma personagem (`Player`, colisão do mapa, câmera que segue, seta para o alvo fora da tela). Saída `start` e porta `goal` nos dados. Obstáculos não são física: andam em pingue-pongue por rotas de duas células (`routePosition`, puro e testado), cada um começando num ponto diferente da rota; a dificuldade diz quantas rotas valem e a escala de velocidade. Esbarrão = distância menor que `hitRadius` do tipo (pedestre 11, bicicleta 16): para por `stunMs` (`speedFactor` 0), perde `hitLoss` do item e fica `graceMs` sem esbarrar de novo. A qualidade (0 a 100) cai `decayPerSec` x `decayScale`; chegar com mais de 50% = perfeito, chegar com algo = ok, estragar ou acabar o tempo = não deu. Item: o pedido em `params.itemId` (id do item de entrega) ou sorteado. Pedestres são os NPCs de cliente; bicicleta e porta são placeholders.

## 060. Confiança do gato (nov/2026)
Motivo: terceiro jogo da fase 2: paciência em vez de reflexo, sem cronômetro.
Consequência: a regra é uma tensão de 0 a 1 (`src/core/trust.ts`): sobe enquanto ela anda, mais quanto mais perto (`farTension` longe, 1 colada), e cai parada; o humor sai da tensão (`alertAt`, `hissAt`). Bufando + andando = susto (perde `scareLoss`, recua `scarePushback`; no máximo um a cada `scareCooldownMs`, para não somar 3 sustos num aperto só). A confiança sobe só com ele calmo e ela a até `nearDistance` (andando, `movingGain` disso). Petisco: os da dificuldade (2/1/0) + 1 se o jogo for aberto com `itemId` = `treatItem`; acelera `treatGain`x por `treatSec` e baixa a tensão na hora. Os números foram calibrados por simulação (teste: jogadora paciente faz "perfeito" em 32/37/43 s; quem segura sem parar leva 3 sustos). A personagem não usa física aqui: a distância é do núcleo e a cena só posiciona e anima. O gato não tem pose de bufar: treme, fica avermelhado e mostra o balão "Fff!" (placeholder).

## 061. Match de adoção (nov/2026)
Motivo: quarto jogo da fase 2: ler traços e perfis, usando o arrastar e soltar do framework.
Consequência: conteúdo próprio em `data/adoption.json` (traços, 10 gatos do abrigo `adopt.*` com cor do Cosy Cats, 8 famílias `fam.*`). Cada família dá pontos por traço (`scores`) e explica cada um (`notes`, obrigatório para quem pontua); a soma decide o veredito (`goodAt` 2, `badAt` -1) e o porquê é a nota do traço que mais pesou para o lado do veredito. O sorteio (`setupMatch`) garante que existe uma resposta toda boa (emparelhamento perfeito, algoritmo de Kuhn), senão o perfeito seria sorte. Resultado: todas boas = perfeito; pontos (boa 2, ok 1, ruim 0) acima de `okAt` = conseguiu. O jogo não tem cronômetro. **Integração com os gatos do café:** os gatos da partida vêm do abrigo da vila (o café só tem os da história). O resultado leva `adoptions` (mesmo quando não deu, menos ao pular); a sessão emite `cat.adopted` e, nas boas, chama `adoptOut(catId)`: gato abrigado no café sai (`sheltered: false`), mas os de `protectedCats` (os da história) nunca. Reputação por adoção (`reputation`: boa 3 > ok 1) já fica nos dados para a etapa (f). Mini games podem carregar cores de gato que o Boot não carregou (`loadCatVariants`).

## 062. Reputação felina da cidade (nov/2026)
Motivo: uma medida de quanto a vila confia na protagonista com os gatos, que mais tarde vai liberar coisas.
Consequência: valor de 0 a `max` (100) no save (v16: `reputation: { value, reached, log }`; saves antigos começam em `start`). API na sessão: `addReputation(amount, reason)` (presa entre 0 e max) emite `reputation.changed` (from, to, amount, reason) e guarda o motivo num log curto (`logSize`, para debug). Limiares (`thresholds`: 20, 40, 60, 80) só disparam `reputation.threshold_reached` com o id, uma vez cada (`reached`, mesmo que o valor caia e volte); os desbloqueios não existem ainda. Mini games: `reputation` por resultado em cada jogo de `minigames.json` (pular vale 0; a confiança do gato que falha tira 2); adoções: `adoption.json: reputation` por par (boa 3, ok 1). HUD: barrinha + número embaixo do dinheiro (o carrinho desceu uma linha); limiar cruzado = aviso com o nome. Debug (F9): +10, zerar (esquece os limiares para testar de novo) e o log no status.

## 063. Missões esporádicas: Entrega relâmpago e Gato assustado (nov/2026)
Motivo: os jogos da fase 2 entram na vila sem virar rotina diária.
Consequência: novo `repeat: "sporadic"` nos pedidos, com `chance` (0 a 1): o pedido só aparece nos dias sorteados (`sporadicToday`: semente do id do pedido e do dia; repetível e separado por pedido) e, nesses dias, uma vez. "Entrega relâmpago" (Seu Ademir, depois de conhecer a Dona Neusa, chance 0,35) e "Gato assustado" (Fernanda, depois da clínica abrir, chance 0,3). O ponto de mini game ganhou `itemId` opcional (o café da entrega; o petisco da Fernanda, que vale um petisco a mais), validado contra os itens do jogo.

## 064. Feira de adoção (nov/2026)
Motivo: o Match de adoção vira um evento que a protagonista organiza, quando o café tem gatos demais. Acontece no quintal secreto, um tempo depois dele ficar pronto.
Consequência: estado próprio no save (v17: `fair: { stage, day, done, lastSeason, heldOn }`; os pedidos comuns somem no fim do dia e a feira dura vários). Regra em `src/core/fair.ts`, configuração em `adoption.json: fair`. Começa sozinha (`advanceStory`) com `minCats` (9) abrigados, nenhuma feira na estação (contada desde o começo do jogo) e `startWhen` (condição nova `daysSince`: 7 dias depois de `story.backyard`, o quintal pronto). Etapas: panfletos (`flyers`) -> marcada `daysAfterFlyers` (3) dias depois (no Calendário, `cal.adoption_fair`) -> no dia, nesta ordem: placa na porta do café (fecha o atendimento o dia todo), decorações no quintal (bandeirinhas na cerca viva, balões no gramado) e a mesa no quintal (ponto de mini game com `marker`), que abre o match com os gatos do café (`miniGameExtras` -> `params.adoptCats`; traços de `cats.json: adoptionTraits` ou `personalityFrom` + `defaultTraits`; `protectedCats` nunca entram; o resto vem do abrigo). A feira acontece com qualquer resultado (as boas adotam: `adoptOut`). Dia perdido = volta ao começo (pode organizar de novo na estação). Os pontos são pontos de pedido (`pt.fair_*`) que a sessão mostra e trata sem pedido. **Regra dos 9 gatos ainda inalcançável**: hoje o jogo só abriga o gato da história; fica nos dados para quando houver mais, e o debug libera a feira. Arte provisória por código: placa, bandeirinhas, balões e mesa.

## 065. Arte nova do PixelLab no jogo, começando pelo café (nov/2026)
Motivo: a arte gerada no PixelLab em 64 px (decisões 051 e 052) foi aprovada ambiente por ambiente; falta trocar a arte antiga sem mexer em mapas, itens e saves.
Consequência: folha extra com `replaces: true` em `tilesets.json`: as peças têm o nome de tiles que já existem e trocam só a imagem (mesmo tamanho em tiles, solid/layer do tile antigo, a não ser por exceção); nenhum ID muda. `npm run pixellab` monta as folhas a partir de `assets/_pixellab/` (fora do Git): `pixellab_cafe` (móveis, balcões, janela, porta, capacho, plantas e coisas de gato do café) e `pixellab_cafe_cores`. Cores alternativas saem por troca de matiz no script (`recolor`), não pela IA: almofadas nas 5 cores, sofá menta (o item "Sofá menta" agora bate com a arte) e itens novos `item.sofa_rosa`, `item.sofa_ceu`, `item.cat_bed_rosa`, `item.cat_bed_lilas`. Pisos e paredes do café (os 8 acabamentos do pintor) vêm de `pixellab_cafe_superficies`; as versões velhas (antes da reforma) saem por código (`wear`: mais escuras e com sujeira, 4 variações, `variants` no JSON de peças). Equipamentos e pia: as folhas de animação (`equipment`, `coffee_maker`, `sink`) apontam para tiras novas em 64 px com o mesmo arranjo (parado, preparo, pronto; pia vazia, suja, lavando, limpa): o preparo vem do `animate_image` do PixelLab, o "pronto" e a louça por cima saem por código. Sujeira: `pixellab_sujeira` troca as peças `dirt_*` (teias grandes, poeira montada e raio de sol desenhados por código). Balcões de tampo fundo (os itens ficam em cima, não na frente): 3 modelos gerados como balcão de 3 tiles e fatiados por código (`counterPiece`); o modelo 1 troca os balcões do café (`counter_*`, `bar_balcao_*`) e a pia do jogo vira a peça única dele com a cuba; os modelos A (verde, gatinhos nas gavetas) e B (ripas, quadrado) são itens novos no Market (`item.counter_a_*`, `item.counter_b_*`). A cafeteira (`eq_cafeteira`) agora é a máquina de espresso. Peças podem ter `rise` (linhas de arte acima da peça, desenhadas sobre a célula de cima sem ocupá-la): a registradora sobre o balcão (`counter_register`) usa isso para não sair cortada. O buraco de rato ficou só o arco preto, encostado na base do rodapé. Mercado: layout novo da cena aprovada (gôndolas 3x2 de mercearia e pet na parede, 4 geladeiras, bancas de frutas 3x1 em corredores, caixa 3x2, cestas e carrinhos), parede de 2 tiles e um piso só; folha `pixellab_market` troca as peças antigas de mesmo tamanho e `pixellab_market_novos` traz as grandes (`market_gondola_*`, `market_banca_*`, `market_caixa`). O mural de pedidos é a moldura da lousa com papéis desenhados por código; a gôndola pet ganhou por código a coluna esquerda que faltava. Pontos dos pedidos e interações foram para as posições novas. Saíram do mercado as coisas de gato (árvore, aquário, caminhas); o capacho da saída é o verde do café. Clínica: layout da cena v2 aprovada (parede de 2 tiles com lambri azul, armário, cartazes, bancada com pia, gaiolas vazias, mesa de exame, banho, recepção, bancos de espera de lado e de frente, caixa de transporte), com as folhas `pixellab_vet` (troca) e `pixellab_vet_novos`; a Fernanda fica ao lado da mesa de exame e o tapete da entrada são dois capachos de patinha do café. Fachadas da rua: as novas trocam as antigas (`pixellab_fachadas`), com a mesma arte o ano todo (as versões spring_/summer_/autumn_ apontam para a mesma imagem, rua agnóstica); letreiros escritos por código com uma fonte de pixel (`signText`: CAFÉ, MÓVEIS, MERCADO, VETERINÁRIA); o café rosa e o céu saem da menta trocando as cores por código; a neve do inverno (`pixellab_fachadas_neve`) é desenhada por código sobre o contorno do telhado. Chão e objetos da rua (`pixellab_rua_chao`, `pixellab_rua_objetos`): trocam os antigos; poste (agora 3 tiles), banco e lousa encaixados no espaço antigo, sem mexer nos mapas. Base igual o ano todo; a estação vem por cima: pétalas (primavera) e folhas (outono) na calçada, árvore florida/verde/laranja/seca, floreira com tulipas/girassóis/abóboras/arbusto, e neve do inverno por código (calçada, meio-fio, poucos flocos no asfalto, neve em cima dos objetos). Guia e asfalto gerados de novo juntos (64x128, guia em cima e asfalto embaixo); o asfalto A sai liso por código (`smoothAsphalt`) e o B guarda as rachaduras, para o tile repetido não formar grade. Quintal secreto: layout da cena v2 aprovada (`pixellab_quintal` troca as peças antigas; `pixellab_quintal_novos` traz pérgola com forno numa peça só, árvore grande, topiaria, dracena, cadeiras, espreguiçadeiras e banco de lado); a sebe do fundo vira o tile da parede (trecho que repete sem emenda, `seamlessCols`) e a linha de baixo dela virou gramado; caminho de pedras orgânicas sai da porta; o quintal abandonado tem grama e pedras secas por código (`dryYard`). A variante de tijolo (brick/mix) saiu: folha, JSON de peças e o trecho do `npm run backyard`. Ícones: os 64 gerados vão para a folha `pixellab` de `data/icons.json` (64 px, `tileSize` por folha); no HTML o recorte usa o tamanho da folha e no Phaser `iconFrame` devolve a escala (0,5) que quem desenha aplica (balão do cliente, mão, entrega). Louça (limpa e suja, pilhas) e peixes também foram gerados e entram na mesma folha. Cômodos (`pixellab_comodos`, troca os provisórios): túnel, tora e cama do quartinho (2x1), casinha, cama ao sol, mato, folhas secas e a parede divisória desenhada por código (topo creme com borda de madeira). Portas sempre 1x2: as portas dos cômodos ganharam nomes novos (`room_porta_quarto`, `room_porta_quarto_cadeado`, a partir da porta creme gerada com o painel de cima repetido) e o jogo põe a base da porta na célula da passagem. Esconderijos da Caça ao filhote (cesto, caixote, vaso) copiados para public/assets/minigames/hunt. Limpeza final: peixes da Pescaria na folha de 64 px (desenhados em um quarto da escala), montes de neve por código, fundo da sebe com a sebe nova; o catálogo descarta folhas que ficaram sem nenhum tile (o jogo não baixa mais 10 folhas antigas) e o `icons.json` só tem a folha nova. Créditos, `ART_AND_LICENSE.md` e o texto de declaração de IA para a Steam atualizados. Provisórios na arte nova (`pixellab_provisorios`, troca os `ph_*`): caixa de areia, cocô (o pedaço de chão que veio junto sai por código), pegadas na neve, cavalete da feira ("FECH/ADO" em letra 3x5), bandeirinhas (as da rua), balões e mesa da feira (coração na plaquinha); ícone da mantinha (`item.cat_blanket`); bicicleta e porta do mini game Entrega. Guirlandas de Natal penduradas nas fachadas, dentro da camada de neve (só no inverno). Quatro enfeites novos na calçada (`prop_enfeite_a..d`, `pixellab_rua_enfeites`) trocam com a estação: boneco de neve e arbustos com neve no inverno (trenó, presentes e lanterna não fazem sentido soltos na calçada); hortênsia, floreira, cadeira de praia, girassóis, espantalho, folhas, caixote e abóboras nas outras. Ainda na arte antiga: cômodos e o lençol sobre móvel. Regras da arte nova: itens sempre vazios (gatos e pessoas são do jogo), 3 tiles de altura só para o que é maior que uma pessoa, ambientes externos neutros de estação (a estação vem por camadas, cores e objetos sazonais), letreiros lisos com o texto por código.

## 065b. Chegada de gatos: o núcleo (nov/2026)
Motivo: os gatos precisam chegar ao café de vários jeitos, com dados, sem escrever cada chegada no código.
Consequência: poucos MODELOS (na_porta, pegadas, preso, vizinho_traz, gato_leva, ninhada, dentro_do_cafe, entrega, em_perigo, mural) combinados com DADOS de cada chegada em `data/arrivals.json` (gatilho, lugar, pista, gato fixo ou gerado, condição, etapas, resultado, `whenFull`). Perfis em `data/cat_profiles.json`: personalidades (dificuldade da confiança, corações para confiar; somam-se tímido, curioso, ranzinza e carente a corajoso e doce), condições (saúde, doente, fome, o que precisa: ração, vet, aquecer; idade) e o sorteio de gatos gerados. Regras puras em `src/core/arrivals.ts` (gatilho, repetição, ritmo por fase, fila) e `src/core/catGen.ts` (gato por semente: cor, personalidade, condição, nomes sugeridos, traços de adoção); o ciclo em `src/core/arrivalSystem.ts` (como o CafeService): fila -> começa quando nenhum marco exclusivo da história está ativo -> cria o gato -> fim: abrigado (saúde e doença pela condição), provisório com prazo (café cheio), abrigo da vila (entra na feira) ou espera vaga. Provisório vira de casa quando abre vaga; prazo vencido sem vaga vai para o abrigo da vila. Escritas à mão (`scripted`) disparam pelo gatilho; as sorteadas (`random`) só depois de `autoStartWhen` (3 gatos) e no ritmo (2 a 3 dias nas 3 primeiras semanas, 4 a 7 depois). **Gato gerado mora no save** (v18: `catDefs`; a leitura do save aceita esses gatos) e o jogo lê qualquer gato por `session.catDef(id)`. **Clima** novo e simples: sorteado por dia pelos pesos da estação (`seasons.json: weather`), só para os gatilhos por enquanto. O "a nota do café" dos gatilhos é a reputação felina. O Boot passou a carregar todas as cores do Cosy Cats. As etapas de cada modelo vêm nas próximas etapas; `arrivals.json` ainda não tem chegadas.

## 066. Chegada de gatos (b): na_porta, vizinho_traz e mural (nov/2026)
Motivo: os primeiros modelos de chegada, os que não precisam de mini game.
Consequência: motor de etapas no `ArrivalSystem`: `meet` (ir até `place` e apertar E; ponto virtual `arrival:<id>` junto dos pontos de pedido), `dialogue` (segue sozinha), `cutscene` e `script` (esperam o fim), `clue` (ponto de jobs.json), `choice` (sim/não: `arrival.choice` -> `session.answerArrival`) e `poster` (cartaz). Sem mais etapas, o gato foi aceito. Cada modelo dá as etapas padrão (`src/core/arrivalModels.ts`); os dados podem trocar por `steps`; modelo sem etapas não pode ser usado (validação). **na_porta**: o gato espera na calçada (sprite do Cosy Cats no lugar), E nele abre `cs.arrival_door` (o passo `cat: "arrival"` mostra o gato da chegada, mesmo gerado) e a pergunta "Deixar entrar?". **vizinho_traz**: o vizinho (`result.npc`) espera ao lado do gato; aceitar dá os pontos a ele. **mural**: o cartaz aparece no mural do mercado e no Vila Hoje, com "Acolher"/"Agora não". Marcadores de texto da chegada: `{arrival:condition}`, `{arrival:personality}` (em minúscula) e `{arrival:npc}`. A caixa de nome abre sozinha para o gato novo (evento `cat.sheltered`). Exemplos em `arrivals.json`: `arr.door_meow`, `arr.neusa_brings`, `arr.board_poster` (sorteadas; o sorteio só liga com 3 gatos). Debug F9: um botão por chegada, que põe na fila agora.

## 067. Chegada de gatos (c): pegadas e gato_leva (nov/2026)
Motivo: os modelos de pista, em que ela segue algo pela rua.
Consequência: **pegadas**: `place.trail` (células) da porta até perto do esconderijo (`place.at`); a neve cobre do começo para o fim ao longo de `place.fadeMinutes` (`visibleTrail`, puro: seguir cedo é mais fácil, porque as primeiras somem antes); o gato escondido só aparece com ela a até 2,5 células. Etapas: meet -> "Deixar entrar?". **gato_leva**: um gato do café (abrigado de vez, sorteado: `leaderId` no save) aparece miando em `place.at` e anda por `place.route`; senta e espera se ela ficar para trás (longe e mais longe do destino que ele); no fim do caminho o gato novo espera (ponto `arrival:<id>:dest`). Sem gato do café para guiar, a chegada espera na fila. Etapa nova `{ lead: true }`; pista nova `leader`; marcador `{arrival:leader}`. A chegada guarda o minuto em que começou (`startedAt`). Pegadas são placeholder (`ph_footprints`). Exemplos: `arr.snow_trail` (inverno, neve, de manhã) e `arr.cat_leads`.

## 068. Chegada de gatos (d): os modelos com mini game (nov/2026)
Motivo: preso, ninhada, dentro_do_cafe, entrega e em_perigo reaproveitam os mini games que já existem.
Consequência: etapa `{ minigame: { id, difficulty, itemId? } }`: um ponto com "!" em `place.at` (ponto `arrival:<id>:mg<n>`, aberto como os pontos de pedido); deu certo, segue; não deu ou pulou, fica na etapa e dá para tentar de novo. `difficulty: "auto"` usa a confiança da personalidade do gato (`cat_profiles.json`: tímido e ranzinza = difícil). O mini game mostra o gato da chegada (`params.catId`). **preso**: Confiança do gato até descer (o gato desenhado no alto: `place.lift`). **ninhada**: Caça ao filhote no difícil; `litter` filhotes gerados (condição kitten) entram junto, cada um pela vaga. **dentro_do_cafe**: Caça ao filhote no fácil (procurar pelo som) + Confiança. **entrega**: caixa que mia na porta (`cs.arrival_box`, com bilhete); a caixa_de_entrega de exemplo pergunta pela vila em pistas no mercado e na clínica (`pt.arrival_ask_*`). **em_perigo**: `priority` (fura a fila e os marcos exclusivos); Gato em fuga + Entrega relâmpago levando o "Gatinho ferido" (item novo da entrega) até a clínica; sem pergunta; entra ferido (doente: a consulta da Fernanda cuida) e paga o vet (`result.money` negativo). Os 10 modelos têm etapas agora. Pistas novas: noise, inside, box, danger, litter.

## 069. Chegada de gatos (e): os gatos escritos à mão, eventos de exemplo e debug (nov/2026)
Motivo: os 3 primeiros gatos ensinam o jogo (o sorteio só depois); os exemplos do pedido e ferramentas para testar.
Consequência: **2º gato** (`arr.second_cat`, scripted): a Dona Neusa traz um gato com fome no dia 8 (só com 1 gato no café e depois de conhecê-la), com fala própria e 80 pontos para ela ao aceitar. **3º gato** (`arr.third_cat`): pegadas na neve no dia 12 de manhã (só com 2 gatos), gato tímido com frio. Depois deles o sorteio liga (`autoStartWhen`: 3 gatos). **Gato no poste** (`arr.cat_on_pole`): etapa nova `ask`: os vizinhos (Dona Neusa, Gabi, Entregadora) dão dicas; a escolhida vira a dificuldade da Confiança (calma = fácil, escada = difícil) e quem ajudou ganha pontos ao aceitar; +2 de reputação. **Vizinho cético** (`arr.skeptic_realtor`): a Corretora "não gosta de gatos" e deixa um; aceitar dá 80 pontos a ela e +3 de reputação (`result.reputation`: a aceitação dos gatos na vila). Interface de escolha entre várias opções (`ui.choose`, clique ou 1 a 9). **Debug F9**: um botão por chegada (força, ignorando o gatilho), clima forçado, +1 h, +1 dia, café cheio (só para as chegadas; não vai para o save), gerar gato com personalidade e condição escolhidas, e "gatilhos agora" (quais valem). Guia "Como acrescentar uma chegada" em DATA_CONTRACTS, com moldes para as próximas ideias.

## 070. Chegada de gatos (f): o gato carteiro (nov/2026)
Motivo: um gato tímido que se aproxima devagar, ao longo de vários dias.
Consequência: etapa `{ feed: { times, item, hours } }`: entre `hours` o gato aparece num ponto da calçada (`place.route[refeições]`: cada refeição, uma célula mais perto; sem rota, `place.at`); E ali gasta 1 `item` da mochila (sem ele: "falta o item") e conta uma refeição por dia (`fed`, `fedOn` na chegada em andamento, no save); depois de `times` refeições, segue (a pergunta). Fora do horário, ou já tendo comido hoje, ele não está lá. Exemplo `arr.mail_cat` (modelo na_porta com etapas próprias: 3 refeições de ração simples, 16h às 19h, tímido com fome, +120 de afeto ao entrar). Pista nova `routine`; evento `arrival.fed`.

## 071. Necessidades da condição antes de o gato entrar (nov/2026)
Motivo: um gato com fome, com frio ou ferido não deveria entrar no café sem cuidado nenhum.
Consequência: depois de aceito (fim das etapas), a chegada entra na fase das necessidades (`conditions[].needs` em cat_profiles.json; `needs` e `treated` na chegada em andamento, no save). O gato espera sentado no lugar dele (fim de `place.route`, `place.at` ou `needsPlace`, a porta do café, para o cartaz do mural). **food**: E no gato com qualquer ração de `needs.food.items` (sem: aviso "precisa de ração"); **warmth**: E no gato com o cobertor (`item.cat_blanket`, novo, 12 moedas, prateleira pet do mercado; ícone provisório); **vet**: falar com a Fernanda na clínica (`pt.arrival_vet`), pagando `needs.vet.cost` (20); ele entra tratado, sem a doença do ferido. O ferido urgente (em_perigo) já chega à clínica correndo: o vet conta (e cobra) sozinho, no lugar do antigo `result.money: -15`. A etapa feed (gato carteiro) conta como a ração. O resultado (afeto, corações, moedas) só vem quando ele entra. Eventos `arrival.needs`, `arrival.need_met`.

## 072. E para tudo, com a dica "E" do tutorial (nov/2026)
Motivo: a vassoura era a única ação do mundo só no mouse, e não havia sinal do que dá para usar.
Consequência: E perto da sujeira varre a mais perto (`session.dirtNear`, até 2 células; o clique continua). Ao chegar perto de algo que o E usaria, uma plaquinha "[E] ação" flutua em cima (`src/game/InteractHint.ts`; `WorldScene.eTarget` segue a ordem do `interact()` só olhando e diz o tipo de coisa, recalculada 10 vezes por segundo; some em falas, cenas e ao posicionar). É um tutorial: cada E que age num tipo de coisa conta (`hintUses`, save v19) e, depois de `world.hintTimes` (3), a dica daquele tipo some de vez (`session.hintWanted`). Textos em `ui_text.json: hints`. Sujeira só mostra a dica com a vassoura na mão; a tigela, com ração. A tecla de ação continua o E (o A é andar, no WASD).

## 073. Celular: pedido com confirmação, como o carrinho do mercado (nov/2026)
Motivo: no app Market um toque já comprava; fácil gastar sem querer.
Consequência: tocar no cartão põe uma unidade no pedido (`session.orderCart`, o mesmo `Cart` puro do mercado; não vai para o save e esvazia ao dormir). `orderMax` limita: fixo só 1 (nenhum se já tem ou está chegando) e o total cabe na porta (`delivery.maxPending`, contando o que já está a caminho). A barra embaixo mostra quantos itens e o total, com Limpar e Confirmar compra; `checkoutOrder` só compra se o dinheiro dá para tudo e encomenda unidade por unidade (`order`), parando no primeiro problema (o resto fica no pedido). Obras e pintor continuam com um toque (são uma escolha só, com o preço na linha).

## 074. Correr segurando R (nov/2026)
Motivo: atravessar a rua e o café ficava lento.
Consequência: segurar R multiplica a velocidade (`data/player.json: run.factor`, 1,6) sem custo nenhum (sem fôlego: jogo aconchegante). Carregando algo (mãos, bandeja, gato no colo, saco pesado), corre um pouco menos (`run.carryingFactor`, 1,3), por cima da velocidade de carregar. Regra pura em `core/movement.ts: runFactor`; a animação de andar acelera junto, e as poses ficam no ritmo delas. Guiada por roteiro, anda normal.

## 075. A personagem aparece como o manequim do PixelLab, em 64 px (nov/2026)
Motivo: a desenvolvedora quer ver no jogo as poses do manequim feito no PixelLab (careca, roupa íntima, para receber roupas e cabelos em camadas depois), antes de seguir com a geração.
Consequência: `data/character.json` ganhou o bloco opcional `mannequin` (folhas prontas, `resolution` 2, quadro 80x128). Enquanto ele existir, `playerLook.buildPlayerTextures` carrega essas folhas com as chaves da caminhada e das poses no lugar de juntar as camadas; o `Player` desenha na escala 1/resolution e multiplica a caixa dos pés. As 5 ações paradas usam a mesma folha de ação (só de frente e de costas; de lado repete a de frente). O manequim não tem objeto na mão: com ele (`poseDrawsProp` falso), a cena desenha bandeja, gato e vassoura como fazia sem a arte da pose. O criador e o save não mudaram (a escolha fica guardada, só não aparece); apagar o bloco volta às camadas. Folhas montadas por `npm run mannequin` (`scripts/import-mannequin.ts`).

## 076. Manequim anda com os pés juntos (nov/2026)
Motivo: no passo pronto (`move: walk`) o manequim abria os joelhos e pisava longe do centro (o quadril dele é largo), e a parada vinha das rotações, também de pés afastados.
Consequência: caminhada, bandeja, colo e parada foram refeitas no PixelLab com poses escritas quadro a quadro (skeleton-v3): cada pé pisa mais perto do centro (cerca de metade da distância) e os joelhos apontam para a frente; bandeja e colo só põem as mãos por cima dos mesmos passos. As peças em camadas (moletom, cabelo longo) foram refeitas com o mesmo movimento, para continuarem alinhadas. `npm run mannequin` usa essas versões (`m_walk2`, `m_tray2`, `m_carry2`, `m_idle2`); a parada tem 3 quadros e a folha repete o do meio na 4ª coluna. A ação parada não mudou.

## 078. Cuidados dos gatos: felicidade e higiene (fase 3a, nov/2026)
Motivo: base para os mini games de cuidado (varinha, escova, remédio escondido).
Consequência: `cats[].happiness` e `cats[].hygiene` (0 a 100, save v20; opcionais no tipo, a leitura usa `care.start`, para não obrigar todo código que cria gato a saber deles). Configuração dentro de `health.json: care` (é o bem-estar do gato, ao lado da saúde; evita mais um arquivo ligado em três carregadores). "Precisa de remédio" não virou flag: é derivado de `sickness.treatment` (doente com receita e dose de hoje pendente), para não haver duas verdades. A felicidade é separada dos corações: os corações medem a relação com ela; a felicidade, o bem-estar do dia. Por enquanto a única consequência é o balão em cima do gato (`src/game/careBubbles.ts`; depois trocado para a arte do jogo: o balão de pedido dos clientes com um ícone da folha, ou um emote pronto, por `health.json: care.bubbles`) e as barras no app Meus gatos. Debug (F9): linha Cuidados (gato, ±20, doente com receita).

## 077. Criador com o manequim em camadas: roupa, cabelo e cores por código (nov/2026)
Motivo: testar a personalização sobre o manequim (decisões 075 e 076) com o que já foi gerado, sem gastar gerações: 4 roupas e 6 penteados (só moletom e cabelo longo com todas as animações).
Consequência: `mannequin.layers` em `data/character.json`. A roupa é a figura inteira vestida, com uma máscara de regiões (pele, cima, baixo, sapato) feita por `npm run mannequin` (pela cor no moletom, pela cintura nas outras, tudo "cima" no vestido); o cabelo é recortado do personagem pintado de verde (cor-chave) usando o manequim alinhado. As cores são trocadas em `src/core/recolor.ts` (puro, testado): cada região vai para a faixa de luz da cor escolhida, mantendo sombra e brilho; a faixa original vem da imagem de frente da peça, para todas as folhas ficarem iguais. O criador mostra só as escolhas com arte (`creatorOptions`), com prévia andando quando as duas peças são completas, e parada de frente com um aviso quando não; no jogo, a peça só de frente vira a de reserva (`fallback`: moletom e cabelo longo) nas cores escolhidas. O save não mudou: são os mesmos IDs do criador. Sem `layers`, tudo volta como antes.

## 079. Brincar com a varinha (fase 3b, nov/2026)
Motivo: o primeiro mini game de cuidado (sobe a felicidade).
Consequência: regra pura em `core/wand.ts` (steering "arrive" com aceleração limitada; empolgação pela variação entre a velocidade da ponta e a média recente de ~0,6 s, que é a "previsão" do gato; previsível ou rápido demais por um tempo = um enjoo; bote depois de 0,5 s parada perto dele, bônus de balançar no agachar). A velocidade da ponta é suavizada (~0,08 s) porque o mouse não manda posição em todo quadro: sem isso, os quadros sem evento viravam "parada" e o seguinte um salto "rápido demais". Entra pelo mundo: `item.cat_wand` (tool, `use: wand`, prateleira pet) ativo + E num gato do café abre `wand` com `catId`; a dificuldade vem da personalidade (`cat_profiles.json: personalities[].trust`). Ao mexer nisso, o E deixou de pegar a sujeira sem a vassoura na mão (num café sujo, tomava o E dos gatos); o clique na sujeira continua avisando. Debug: os botões de mini game levam o gato da linha Cuidados.

## 080. Pronome da protagonista: ela ou ele (nov/2026)
Motivo: quem joga escolhe; as falas não podem supor "ela".
Consequência: o criador tem Pronome (Ela / Ele), guardado em `player.pronoun` (save v21; saves antigos ficam com ela). Regra de escrita: o mínimo de gênero possível; a revisão trocou o que dava por frases neutras (a corretora: "Você veio pela padaria, não é?"; "Que cabeça a minha!"; reputação "Xodó dos gatos"; o aviso do criador). Onde o gênero faz parte do jeito de falar, o marcador `{g:feminino|masculino}` bifurca (Dona Neusa "querida/querido", Gabi "sumida/sumido", jornal "nova dona/novo dono"). Resolvido em `fillNames` (por onde passam falas, cenas, toasts e o jornal, que passou a usar também); um teste varre os dados e só aceita o marcador nos arquivos que passam por ali. Os textos das telas de menu (i18n) e da interface não usam marcador: já são neutros.

## 081. Banho e escovação (fase 3c, nov/2026)
Motivo: o mini game de cuidado que sobe a higiene.
Consequência: regra pura em `core/grooming.ts`: cada nó pede uma distância escovada (só o caminho arrastado com o botão apertado conta; soltar e apertar noutro lugar não conta a viagem); zona sensível drena a paciência por pixel, zona gostosa recupera. Tudo em pixels do sprite de lado do Cosy Cats (`walk_right`, primeiro quadro), que a cena amplia (`bodyScale`, 8x): nós e zonas são dados em `minigames.json: grooming` (`mats`, `zones`), validados (raio, distância, dentro do sprite, dificuldade não pede mais nós do que há). A dificuldade escolhe quantos nós da lista entram (os primeiros): fácil só nós fora das zonas sensíveis; difícil inclui barriga, cauda e pata. Sem cronômetro: o limite é a paciência. Entra pelo mundo com `item.cat_brush` (tool, `use: brush`) como a varinha. A dica "E" nos gatos subiu um pouco para não cobrir o balão de cuidado.

## 082. Luz e sombra de ambiente (nov/2026)
Motivo: os objetos pareciam colados no piso, sem conexão entre si (referência de antes e depois da Beatriz).
Consequência: uma camada por cima da arte, sem mudar os PNGs: sombra de contato (elipse macia) embaixo de cada objeto no chão e de quem anda (personagem, gatos, NPCs, clientes), faixa escura onde a parede encontra o piso (inclusive dos lados das paredes verticais), luz quente das janelas no piso dos interiores (modo de cor somada, forte de dia e apagada à noite) e uma vinheta leve. As formas saem do mapa por uma função pura (`core/ambience.ts`, com teste), refeitas a cada `buildMap` (pega os móveis colocados); a camada (`game/AmbienceLayer.ts`) só desenha, acima do piso e abaixo de tudo que usa y-sort. A sombra encosta na base **desenhada** de cada peça, medida na arte uma vez (a última linha com pixel e a largura ali): pote, caminha e arranhador não encostam no fundo da célula e, com a sombra na base da célula, pareciam flutuar. As faixas da parede são um Graphics com degradê por canto (uma textura girada por tile deixava falhas nas emendas). Números em `daynight.json: ambience`.

## 083. Roupas da personagem com cores fixas; só pele e cabelo mudam (nov/2026)
Motivo: separar cima, baixo e calçado em cada roupa ficou caro e frágil (blazer e casaco têm bege parecido com pele e várias partes que se tocam); a desenvolvedora decidiu que a roupa já define o visual.
Consequência: cada roupa do manequim fica nas cores do desenho; o criador mostra pele, cabelo, cor do cabelo e roupa (saem cor da roupa e da parte de baixo). A máscara da roupa marca só a pele, pela paleta do rosto (pixel art repete as mesmas cores; o rosto careca é sempre pele) e nunca nos pés (todas têm calçado). `ramps` ficou com `skin` e `hair`. O save não muda: `topColor` e `bottomColor` continuam guardados, sem efeito. Roupas novas: blazer e casaco de inverno (só de frente por enquanto).

## 084. Mudar móvel de lugar com o que está em cima; saldo no celular (nov/2026)
Motivo: recolher para a mochila e posicionar de novo recusava o balcão com a cafeteira ("tem coisa em cima") e, ao cancelar, o móvel ficava na mochila. E o celular cobre as moedas do HUD.
Consequência: o botão direito num móvel entra no modo mudar (`session.movingGroup` / `moveProblem` / `move`): o móvel não sai do café; o que está em cima (mesma célula de origem do apoio) e a louça do balcão (`state.surfaces`) vão junto; o lugar novo é conferido como se ele já tivesse saído (pode ir para a célula do lado); os uids não mudam (equipamento continua o mesmo). Num balcão com cafeteira, o clique pega o balcão; Shift pega só a de cima. Q guarda tudo na mochila (`storePlaced`; com louça em cima, primeiro tira a louça). O original fica esmaecido (os sprites do mapa guardam o id do objeto: `MapSprite.obj`). O celular mostra o saldo na barra de status, atualizado no `money.changed` sem redesenhar o app.

## 085. Remédio escondido (fase 3d, nov/2026)
Motivo: o último cuidado: dar a dose sem o gato perceber.
Consequência: regra pura em `core/pill.ts`: passo 1, a pasta cobre as células de uma grade sobre o comprimido (cobertura em %); passo 2, o gato alterna distraído e atento (tempos sorteados pelo rng injetado), com um aviso nos últimos ms da distração; oferecer atento soma muita desconfiança, oferecer com a cobertura incompleta soma o quanto falta; cheia, ele foge. Great = comeu na primeira oferta. A janela de distração vem do jeito do gato (`cat_profiles.json: personalities[].pillWindow`) e a dificuldade da personalidade (`trust`). Integração: com o remédio na mão, o E no gato doente (depois das mesmas checagens de antes: receita, dose do dia) abre o jogo em vez de dar a dose direto; o sucesso dá a dose pela sessão (`applyDose`, o mesmo caminho do `medicateCat`), com o remédio da mão ou da mochila. **Ponto para a missão do vet:** um ponto de pedido com `minigame: { id: "pill" }` abre o jogo com o primeiro gato que precisa da dose hoje (`miniGameExtras`); o vet entrega o remédio (a consulta) e o jogo dá a dose. Pular não dá a dose.

## 086. NPCs na arte nova; debug da história; narrador destacado (nov/2026)
Motivo: Gabi, Corretora, Dona Neusa e Entregadora já tinham o kit do PixelLab (caminhada, acenar, segurar, retrato); testar a história toda sem jogar o prólogo; narrador e personagens se confundiam no quadro de fala.
Consequência: `npm run npcs` (`scripts/import-npcs.ts`) monta uma folha por NPC com quadros 112x128 (pés na base, centro pela caixa de todos os quadros da animação, para não tremer) e copia o retrato de 128; em `npcs.json` esses quatro ganham `resolution: 2` (o `NpcSprite` desenha na metade, como a protagonista). As poses "segurando..." são as mãos juntas, sem o objeto (o objeto por código fica para depois). O "carteiro" do jogo (`npc.mail_carrier`) recebeu a Entregadora. Debug (F9), linha História: `session.debugCompleteBeat` conclui o próximo marco ignorando a condição e o início (só a ordem vale), com os efeitos de estado e sem falas, cenas, roteiros e saltos de hora; gato abrigado assim já ganha nome (sem a caixa); `debugCompleteStory` também varre a sujeira de vassoura; `debugUnlockRooms` deixa todos os cômodos reformados com as passagens abertas. Narrador (fala com o personagem vazio): moldura lavanda do pacote (`ui_panel_lavender`) e texto itálico e negrito; nas cenas, faixa lilás.

## 087. Manequim em camadas é o sistema oficial da personagem (nov/2026)
Motivo: todas as peças (6 roupas, 10 penteados) já andam e fazem as poses no jogo; o código do pacote antigo de 32 px (camadas, poses com objeto desenhado) e o modo "teste" só atrapalhavam.
Consequência: `data/character.json` (schemaVersion 2) tem só o manequim (`mannequin`: peças, animações, rampas de cor) e as opções; sai o que era do pacote `personagem_principal` (`asset`, `layerOrder`, `basePath`, `catProp`, folhas do manequim pelado) e `npm run character`. O criador mostra pele, penteado, cor do cabelo e roupa; os outros IDs (olhos, calçado, acessórios, cores de roupa) continuam nos dados só para os saves antigos, sem efeito (o save não mudou). As poses não desenham objeto: o jogo desenha bandeja, gato no colo, caixas e vassoura sempre. Os exemplos do criador usam só peças que existem. A decisão 045 (criador com o pacote) fica como histórico.

## 087b. O quartinho vira porão; a porta do quintal vai para os fundos do salão (nov/2026)
Motivo: a Beatriz pensou no café com um porão (embaixo) e o jardim nos fundos (ao norte), no lugar de um quartinho e um quintal ao lado.
Consequência: mesmo mapa (escolha dela, em vez de mapas separados): o porão fica no lugar do quartinho, com o mesmo ID (`room.back_room`, os saves não mudam), parede de pedra e piso de lajotas (reformado: piso de madeira) e uma escadinha de 2 tiles na passagem entre o salão e o porão (degraus do claro ao escuro), para parecer que desce; objetos de um cômodo podem começar na passagem de uma porta dele. A porta do quintal (`door.backyard`) sai da parede entre o porão e o quintal (que vira parede) e vai para a parede de cima do salão; atravessar são portas do mapa que apontam para o próprio mapa (do salão ao quintal e de volta, pelo capacho embaixo), que só deixam passar com o quintal aberto. Para isso: portas de cômodo com `tiles.open` e `tiles.lockedOverlay` (o cadeado) e sem `tiles.hidden`; objeto de mapa `inWall`; a validação de alcance conta portas para o próprio mapa. Falas, metas e textos dizem porão. Arte provisória por código: `ph_basement_wall`, `ph_basement_floor`, `ph_basement_stairs`, `ph_back_door`, `ph_padlock`.

## 088. Eventos de festival; a feira de adoção vira o primeiro (fase 4e, nov/2026)
Motivo: a fase 4 pede eventos (feira, Dia do Gato, concurso, foto) com preparação, dia marcado e mini games. A feira já fazia quase isso, só que presa a ela. A Beatriz escolheu: a feira atual vira o evento; tudo acontece no quintal do café; e a ideia é da protagonista ("a feira acontece no café, e os gatos são do café"), não um convite de NPC.
Consequência: `data/festivals.json` + `src/core/festival.ts` substituem `adoption.json: fair` (só `personalityFrom`/`defaultTraits` ficam lá, para os gatos do café na mesa) e `src/core/fair.ts`. Cada evento tem a fala `idea` (dela), condições (`unlockReputation`, `when`, `date` com `noticeDays`, `cooldownDays`), preparação opcional (`prep`: os panfletos), e no dia: placa (`closePoint`, fecha o atendimento), decorações e `activities` (mini games, em ordem; qualquer resultado conta). No fim: `rewards` e o resumo (resultado de cada atividade, adoções, moedas, reputação). Um evento por vez; o dia perdido volta ao começo. Os textos do balão ficam no próprio evento (`texts`). Save v22: `festivals: { active, last, heldOn }`; o migrador converte o `fair` (panfletos -> preparação, marcada -> marcada, a estação da última feira -> o primeiro dia dela). Dois eventos agora: a feira (antes 1 por estação, agora intervalo de 30 dias) e o **Dia do Gato** (verão 8, com a reputação "rep.noticed" e o quintal reformado; por enquanto só a mesa de adoção, as próximas etapas põem concurso e foto). Os pontos de decoração mudaram de lugar porque, no quintal reformado, caíam em cima do forno, da topiaria e da árvore. Debug (F9), linha Eventos: um botão por evento (sem condição nem data) e "ir ao dia do evento".

## 090. A clínica inaugura no dia em que o gato adoece (nov/2026)

Antes: no dia 6 a Fernanda entrava no café, via o gato doente e dizia onde ficava a clínica. Agora a jogadora descobre sozinha: o gato adoece (fala dela pensando na obra do fim da rua), e a meta "Gatinho doente" começa com "ver se a obra no fim da rua já virou a clínica". Na porta, o `intercept` roda o roteiro `scr.clinic_opening` (a placa diz que a inauguração é hoje, ela entra e pergunta se pode trazer o gatinho); depois vem buscar o gato e a consulta, como antes.

Consequência: o `intercept` de porta aceita `script` além de `cutscene` (um dos dois). Saem `scr.fernanda_visit` e `dlg.fernanda_visit`; entram `dlg.clinic_opened_today` e `dlg.clinic_first_visit`. O gato no colo aparece em qualquer mapa (antes sumia na rua e na clínica) e vai deitado (pose `sleep` do Cosy Cats). Sem mudança de save.

## 089. Montar a feira: mini game de tabuleiro; visitantes viram famílias a mais (fase 4f, nov/2026)
Motivo: a fase 4 pede montar a feira reaproveitando grade e posicionamento, com regras de pontuação em dados e o resultado alimentando o Match de adoção. A Beatriz escolheu um mini game de tabuleiro (em vez de montar no próprio mapa do quintal) e "mais famílias para escolher" (em vez de mais pares).
Consequência: `src/core/fairSetup.ts` + `data/fair_setup.json` (tabuleiro 12x7 do quintal visto de cima, portão, o que já está no quintal, as 5 peças com tamanho e capacidade, pesos das regras, visitantes e faixas de famílias) e a cena `FairSetupScene`. Reaproveita a grade (células, peças de vários tamanhos, sem sobrepor) e o `reachableCells` do mapa para o caminho do portão. Regras (0 a 1, com pesos que somam 100): gatos acomodados, peças com caminho livre, cartaz perto do portão, petiscos perto dos gatos; sem a mesa da feira com caminho não há feira (o "Pronto" avisa em vez de dar 0). Perfeito = acima de greatAt com todos os gatos acomodados. Os gatos escolhidos são os acomodados (do café; os da história nunca vão). Visitantes = pontos x 8 / 100; 4+ = 1 família a mais, 7+ = 2, até 6 famílias no match (cabe na tela: as linhas e os cartões encolhem, com os traços em linha). O match aceita famílias a mais que gatos (`setupMatch(..., extraFamilies)`; confirma quando todo gato tem família). A montagem é a primeira atividade da feira de adoção e do Dia do Gato, num ponto novo do quintal (`pt.fair_setup`, caixotes `ph_fair_setup`); o resultado fica na atividade (`results[].setup`, no save) e a mesa usa. Arte: o tabuleiro usa a arte nova do jogo (gramado e pedras do quintal, topiaria e vasos, a caixa de transporte da clínica, a mesa da feira) e três peças geradas no PixelLab para ele (folha `pixellab_feira`: cercadinho, cartaz "adote" e mesa de petiscos); cada peça diz o tile dela em `fair_setup.json`. Provisório por código: só os caixotes do ponto no quintal (`ph_fair_setup`).

## 091. Concurso de fantasia; Concurso de fofura e o desfile no Dia do Gato (fase 4g, nov/2026)
Motivo: a fase 4 pede um concurso de fantasia (peças por lugar com etiquetas, tema sorteado, nota por tema + harmonia + variedade, concorrentes NPC e ranking) e os eventos "Dia do Gato" (feira + fantasia + foto) e "Concurso de fofura" (fantasia + foto).
Consequência: `src/core/costume.ts` + `data/costume.json` e a cena `CostumeScene`. Peças em 3 lugares (cabeça, pescoço, costas) com cor, estilo e temas; algumas liberadas por reputação (`unlockReputation`, sem nada novo no save). Nota de 0 a 100: etiquetas do tema em cada peça (até 2 por peça), pares de cores iguais ou que combinam (`colorPairs`), o mesmo estilo nas três e um bônus pequeno se tem mais de uma cor; os pesos fecham 100. Três concorrentes (nomes de `rivals`, sem repetir) com nota sorteada na faixa da dificuldade; empate fica com a protagonista. 1º = perfeito; 2º e 3º = deu certo; fora do pódio = não deu; moedas a mais por colocação (`prizes`). Tempo de 60 s (45 no difícil); acabou, desfila com o que tem. Qualquer gato do café desfila, inclusive os da história (não é adoção). A colocação fica na atividade do festival (`results[].contest`) e o resumo do evento mostra. O Dia do Gato ganha o desfile depois da mesa; o Concurso de fofura (primavera 20, com "De confiança" e o quintal reformado) é o terceiro evento; o desfile é no ponto dos balões do quintal (`pt.costume_stage`). Arte: o palco usa o gramado e as bandeirinhas do jogo; o gato é o do Cosy Cats ampliado 4x e as peças são provisórias por código no mesmo grid de pixel do gato (`costume_*`), com o desenho de cada forma na cena.

## 092. Foto perfeita; a melhor foto no save (fase 4h, nov/2026)
Motivo: a fase 4 pede a foto perfeita (visor no mouse, gatos trocando de pose, pose fofa com janela curta e sinal sutil, nota por momento + enquadramento + dupla, poucas fotos, vale a melhor, a melhor foto no save) e que ela entre no Dia do Gato e no Concurso de fofura.
Consequência: `src/core/photo.ts` + `data/photo.json` e a cena `PhotoScene`. O Cosy Cats não tem espreguiçar nem bocejar: as poses são andar, sentar, brincar (a animação "play") e cochilar ("sleep"), e a pose fofa é o gato sentado parado com dois brilhinhos piscando perto das orelhas (provisório por código, `photo_sparkle`); ela só vem do sentar (`cuteChance`) e dura a janela da dificuldade (0,8 / 0,6 / 0,45 s). Nota de 0 a 100: momento (pose fofa 1; as outras valem pouco; andando, 0), enquadramento (1 no centro do visor, 0 na borda) do gato que mais vale, e a dupla (os dois no visor); pesos 60/25/15. No fácil só um gato aparece (sem dupla), então o perfeito dele é 75 (a validação acusa limiar impossível). 6, 5 ou 4 fotos; vale a melhor. Os gatos são sorteados entre os do café (os da história também). Save v23: `bestPhoto` (`pose`, `score`, `catIds`, `day`), a melhor de sempre, sem galeria; uma nova melhor avisa com um toast (`photo.best`). A foto é a última atividade do Dia do Gato e do Concurso de fofura, num ponto na frente do forno do quintal (`pt.photo_spot`), e o resumo mostra a nota. O quintal ao fundo e os gatos (em dobro) usam a arte do jogo.

## 093. Balão de metas mais legível (nov/2026)
Motivo: a Beatriz achou as metas confusas de ler: tudo em itálico e do mesmo tamanho, frases longas com o progresso entre parênteses, passos feitos riscados ocupando espaço, história, tarefas do dia, atendimento e alerta misturados. Ela aprovou um mockup antes de aplicar.
Consequência: o balão tem seções (história, hoje, café) e o alerta numa faixa no fim (título até o ":" e o que fazer embaixo). A meta da história vira um cartão: o título com "✓ 2 de 3" (os feitos ficam resumidos; no debug aparecem), o passo da vez em destaque com ícone, texto curto começando pelo verbo e uma linha de detalhe menor, e o progresso em bolinhas (até 8; mais, o número). Passo de todo dia (doses) mostra "hoje: feito · volta amanhã". Tarefas do dia já feitas viram "✓ N feita(s) hoje"; o atendimento mostra as bolinhas dos clientes. Ícones da folha do jogo em cada linha. Sem itálico no corpo. Os passos da história ganham campos opcionais em dados: `detail`, `icon` e `doses` (o núcleo calcula as doses e se a de hoje já foi; sai a marca `{doses:}` do texto). Os outros textos da história continuam como estão; dá para ir encurtando com `detail`.

## 094. Obras com o construtor (o Tião): reparos e troca de acabamento por área (nov/2026)
Pedido: o pintor que deixava tudo pronto na hora vira um construtor (o Tião, sobrinho da Dona Neusa), com obra em dias, uma por vez, e escolha da área como no The Sims.
Consequência: `src/core/construction.ts` (puro, testado) + bloco `construction` em `data/finishes.json`. **Reparo interno** (200, 2 dias): devolve o acabamento original novo das 4 superfícies do café (sai mancha, rachadura e buraco de rato). **Reparo externo** (200, 2 dias): a fachada abandonada vira a nova, na cor que ela escolhe. Os dois são pré-requisito das outras obras e da inauguração (`{ renovated: true }` = os dois reparos; `requiredSurfaces` não conta mais). **Trocar acabamento**: na aba Construção ela escolhe o acabamento e marca a área no café (retângulo escuro, mouse ou setas; parede pega a coluna inteira daquela superfície, papel e lambri são obras separadas); ela compra o material na hora (piso 1, papel 2, lambri 1 por tile) e a mão de obra é 1 por tile; dias = tiles × 0,5 h / 8 h, arredondado para cima. **Fluxo**: ligação (cena `cs.builder_call`) com o orçamento, sim/não (não devolve o material); paga adiantado; ele vem no dia seguinte e trabalha os dias combinados (martelando ao lado da área; área isolada com fita, sólida; o café abre normal); no fim, no café, ele pergunta se ela quer mais algum serviço (sim abre a aba Construção). Pintar a fachada de outra cor depois do reparo: o preço do acabamento, 1 dia. Acabamento por célula no save (`construction.cells`), por cima do da superfície. Save v25 (migração: reparos contam como feitos se as superfícies já tinham acabamento). NPC `npc.builder` (PixelLab: caminhada, acenar, segurar, martelando para a direita com o martelo; quadros 144x128). O `paint()` instantâneo saiu.

## 095. Avaliação dos clientes em estrelas; espera em cada etapa (nov/2026)
Motivo: a Beatriz quis que o salão sujo e a demora custem reputação, com a nota visível (1 a 5 estrelas) e barras de espera em cada parte do atendimento, com um ícone de espera e outro de tomando. Até aqui os clientes não davam reputação nenhuma.
Consequência: `src/core/review.ts` + `service.json: review`. Ao sair, o cliente avalia: começa em 5 e perde a maior faixa alcançada de cada coisa: espera em pé (fila) e espera sentado (fração da paciência gasta até sentar e até ser atendido; guardadas no cliente, `waits`), e a sujeira do salão na hora (sujeira visível que sai com faxina dentro do salão + louça suja nas superfícies; rachaduras e manchas da reforma não contam, e a louça dele mesmo também não, porque ele avalia antes de deixar). Quem desiste dá 1★. Reputação por nota (escolha dela): 5★ +2, 4★ +1, 3★ 0, 2★ −1, 1★ −2. Novo: na fila a paciência também acaba (antes a fila esperava para sempre); quem está na fila quando o café fecha vai embora sem avaliar. Na tela: cada etapa tem a barra dela, que recomeça cheia (fila: embaixo do balão de espera; sentado: no balão do pedido, como já era; tomando: a barrinha com o ícone do que ele pediu), e as estrelas sobem em cima de quem sai, com a reputação.

## 096. Horário de funcionamento do mercado e da clínica (nov/2026)
Motivo: a Beatriz quis os estabelecimentos da vila com horário. Escolhas dela: mercado todo dia das 07:00 às 20:00, clínica de segunda a sábado das 09:00 às 18:00; quem está dentro quando fecha pode terminar; o horário aparece na porta; o Market do celular continua sempre aberto (entrega pelo correio).
Consequência: `hours` na porta da rua (`street.json`: `{ name, days, open, close }`, a mesma forma do horário do café, `schedule.ts`). Fora do horário: a porta não deixa entrar, o intercept não roda (a cena da inauguração da clínica espera o horário) e o aviso diz quando abre (hoje, amanhã ou o dia da semana; evento `door.closed`). Porta trancada pela história (a clínica ainda em obra) mostra a fala de trancada, não o horário. O gato ferido não depende da porta (a corrida até a clínica é o mini game de entrega).

## 097. Despensa: o armário da cozinha guarda os ingredientes das receitas (nov/2026)
Motivo: a Beatriz quis três espaços: a barra, a mochila e a despensa. As compras continuam indo para a mochila; de volta ao café, ela guarda na despensa (o armário que já vem com a loja, ao lado da pia), e só o que está lá conta para as receitas. Dá para ver a despensa no armário e pelo atalho da mochila.
Consequência: estado `pantry` (save v26; a migração passa para a despensa os ingredientes que estavam na mochila, porque antes as receitas usavam de lá). `doses` e o pacote aberto (`pantryOpen`) vêm da despensa. Armário fixo no mapa (`obj.pantry` em [1,2], 1x2) e a célula da frente em `service.json: pantry`; E nele (de mãos livres) abre a mochila na seção Despensa, com "guardar da mochila (N)", que passa todos os ingredientes (tag `ingredient`; ração, areia e o resto ficam). A despensa é só para ver (a escolha dela). Enquanto houver ingrediente na mochila, a rotina do balão mostra "Guardar as compras na despensa". Arte do armário: gerada no PixelLab (uma peça só, madeira clean, com a estante do café como âncora), no lugar do provisório `ph_pantry_cabinet`.

## 098. Gatos usam os objetos deles (nov/2026)
Pedido: os gatos interagem com os próprios objetos (dormir na caminha, brincar no arranhador). Sem efeito nas necessidades por enquanto (só visual).
Consequência: `data/cats.json: objectUses` diz, pelo tile, o que cada objeto oferece: `cell` (célula relativa ao canto: a caminha, ao lado do arranhador) ou `px` (em cima: as plataformas da árvore e da casinha), com a ação `sleep`, `play` ou `sit` (animações do Cosy Cats). `catSpots` (núcleo, testado) monta os lugares do mapa; `nextCatGoal` às vezes (40%) manda o gato a um lugar livre a até 12 células, pelo tempo da ação (dormir 15 a 30 s, brincar 6 a 10, sentar 6 a 12). Um gato por lugar. Em cima do objeto, o gato é desenhado na frente dele e sem colisão; ao terminar, desce para a célula da frente. Sem animação de arranhar no pacote: no arranhador e na tora ele usa a de brincar. Tigelas e caixa de areia continuam com o uso delas.

## 099. Hora-limite da noite (nov/2026)
Pedido: à meia-noite ela vai para casa sozinha ("Está muito tarde, amanhã tem expediente e preciso acordar cedo."); na véspera de um dia em que o café não abre, pode ficar até as 2h ("preciso ir descansar"). No futuro, ela poderá escolher entre ir para casa e dormir no porão.
Consequência: `daynight.json: curfew` (24:00) e `curfewBeforeDayOff` (26:00); véspera de folga = amanhã com o dia fechado no horário escolhido, o atendimento ainda não liberado ou um evento fechando o café (`service.opensOn`). Motivos novos em `day.ended`: `curfew` e `tired`, com a fala na tela de transição (a segunda neutra, "Não aguento mais de cansaço, preciso ir descansar.", sem `{g:}`). Ela acorda no horário de sempre: a hora-limite vem antes do desmaio (`passOut` fica só como teto do relógio). Com o porão reformado ela já dorme no café; a escolha futura entra em `GameSession.curfew()`.

## 100. A chave da padaria e o presente da Gabi não ficam na mochila (nov/2026)
Motivo: a Beatriz quis o presente da Gabi virando louça na despensa (não um pacote de presente na mochila) e a chave só mostrada na entrega, sem guardar.
Consequência: item com `inBag: false` não entra na mochila ao ser recebido; fica a marca `received.<id>`, e a condição `owned` conta com ela (a porta do café pede a chave). O presente continua virando 6 xícaras, 6 copos e 6 pratos limpos, e a louça limpa agora aparece na seção Despensa da mochila (saiu da faixa de cima). Saves antigos: a leitura tira os dois da mochila e grava a marca (o formato não muda). A chave enferrujada do quintal continua na mochila: ela é usada (e gasta) para abrir a porta.

## 101. Energia da protagonista, versão básica (nov/2026)
Pedido: um método de energia básico, e um lembrete às 23h da hora-limite.
Consequência: `daynight.json: energy` (`src/core/energy.ts`). Cada tarefa gasta um pouco, pelo evento que ela já dispara (limpar, preparar, servir, lavar louça por peça, mini game não pulado, alimentar, trocar areia). Com 25 ou menos ela anda mais devagar e não corre; com 0, mais devagar ainda (não bloqueia tarefas). Acorda cheia; se o dia acabou depois da meia-noite, com 75. Barra "Energia" no HUD, embaixo da reputação, e um aviso ao ficar cansada e ao zerar. Save: campo opcional `energy` (sem ele, cheia), sem subir a versão. Lembrete: `curfew.soon`, `curfewReminder` (60) minutos antes da hora-limite (23h, ou 1h na véspera de folga). Próximos passos possíveis: comer/beber algo para recuperar, cochilo, bloquear tarefas pesadas sem energia.

## 102. Recompor a energia: café, sofá e brincar com o gato (nov/2026)
Pedido: recuperar energia tomando um café, sentando num sofá por alguns minutos ou brincando com os gatos, com um ícone em cima da cabeça mostrando que ela está se recompondo.
Consequência: `daynight.json: energy.restore`. Café: E com um café pronto na mão (receitas listadas) e nada por perto: ela toma (+25) e a xícara fica suja na mão, para lavar. Sofá: E perto de um sofá do café (itens listados): ela senta e ganha 3 por minuto do jogo até encher (levanta sozinha), andar ou apertar E de novo; não vai para o save. Brincar com o gato (varinha, quando dá certo): +10 em vez de gastar. Ícone: balãozinho com raio verde em cima da cabeça (no sofá o tempo todo; café e brincadeira, um instante). Provisórios (PLACEHOLDER(arte)): o ícone é desenhado por código, e a protagonista não tem pose sentada: no sofá ela fica de frente, na frente do encosto, com as pernas cortadas na borda do assento.


## 103. A rua é andável e os objetos têm lógica de cena (nov/2026)
Contexto: na rua só dava para andar na calçada e no meio-fio (o asfalto era piso sólido), e os objetos pareciam jogados: caixa de correio na frente de porta, enfeite bloqueando a loja de móveis, árvore de Natal no mercado, banco com a base no meio-fio (parecia no asfalto).
Decisão: o asfalto deixa de ser sólido (rua e praça do mini game Gato em fuga, que ganha a rua como parte da arena). Banco e lousa do café na calçada (base na linha 8); caixa de correio no meio-fio da casa A; árvore de Natal na vitrine do café; enfeites ao lado das portas; postes nas divisas dos prédios. A praça do mini game virou dois canteiros (árvore, vasos, banco) nas pontas, com o centro livre. No inverno, os enfeites da calçada são boneco de neve e arbustos com neve.

## 104. Obras dos cômodos pelo Tião (nov/2026)
Contexto: abrir o porão e terminar as reformas do porão e do quintal eram compras instantâneas no catálogo, enquanto as outras obras já passavam pelo Tião (decisão 094).
Decisão: a obra do cômodo com `builder` em `data/rooms.json` (`unlock.builder`, `restore.builder`: dias e o lugar onde ele trabalha) vira um serviço do Tião, igual aos reparos: ela pede na aba Construção, ele liga com o orçamento (o mesmo preço de antes, pago adiantado), começa no dia seguinte e, no fim, o cômodo abre (as portas) ou fica reformado. Uma obra por vez, junto com as outras; só depois dos dois reparos; a reforma continua pedindo a limpeza antes. Abrir o porão: 1 dia, ao lado da passagem; reformar porão e quintal: 2 dias cada, dentro do cômodo. O cadeado do quintal continua abrindo com a chave. Sem `builder`, o cômodo segue com a obra paga na hora. Novos tipos de obra no save (`room_open`, `room_restore`, com `roomId` e `site`), sem mudar a versão: campos opcionais.

## 105. Quintal: limpeza pesada do Tião e decoração por conta dela (nov/2026)
Contexto: o quintal abandonado é mato e folhas; varrer mato alto com a vassoura não fazia sentido. E o quintal reformado já vinha montado (pérgola, cadeiras, espreguiçadeiras, luzinhas), sem espaço para ela decorar.
Decisão: o mato alto (`heavy` na sujeira) não sai com a vassoura; sai numa obra própria do Tião, a limpeza pesada (`clear` em `data/rooms.json`: 80 moedas, 1 dia), antes da reforma. As folhas secas ela continua varrendo. O quintal reformado começa só com a grama, o caminho de pedras e duas árvores; as peças que ele tinha viram itens do Market (aba Cômodos), liberados com o quintal reformado. A aba Cômodos separa por cômodo: Cozinha, Quarto, Quintal (só podem ficar no quintal) e Outros (servem em qualquer lugar: vasos, topiaria, dracena, banquinho). Cozinha e Quarto aparecem quando tiverem peças.

## 106. Atendente no caixa do mercado, de costas (nov/2026)
Contexto: o caixa do mercado estava sem ninguém, e a peça tinha uma parede em U atrás, bem onde ela deveria ir para pagar. O balcão da recepção da clínica tinha a mesma parede.
Decisão: a máquina do caixa fica virada para a câmera: a atendente fica do lado de baixo, de costas (corpo inteiro), e ela paga pelo lado de cima. As duas peças perderam a parede em U (edição no PixelLab, o resto igual). NPC parado no mapa ganha dois jeitos de se mexer, em `npcs` do mapa: `idle` (toca a animação uma vez e pausa um tempo sorteado em `pauseMs`) e `busy` (repete a animação enquanto ela está ao alcance da `interaction`, o caixa). O sorteio da pausa é só visual (não usa o RNG do núcleo). `extrasFps` no NPC acerta a velocidade das animações extras (padrão 3).

## 107. Decorações do quarto no PixelLab (nov/2026)
Contexto: a aba Cômodos (decisão 105) tinha a seção Quarto, mas nenhuma peça.
Decisão: 22 decorações geradas no PixelLab no estilo da cama do quartinho (folha `pixellab_quarto`), à venda na aba Cômodos só com o porão reformado. Quarto (só no porão): guarda-roupa 2x2, cômoda e escrivaninha 2x1, dois criados-mudos e baú. Outros (em qualquer lugar): pufes, cesto, mesinha, poltrona, luminária e cabideiro 1x2, tapete redondo 2x2 e, na parede, espelho, três quadros, luzinhas, relógio, prateleirinha e porta-retrato. Preços de 15 a 120 moedas.

## 108. Pose sentada da protagonista (nov/2026)
Pedido: modelos da personagem sentada de frente, que encaixem no sofá e nas cadeiras de frente; e de lado também.
Consequência: pose `sit` no manequim (`data/character.json`), gerada no PixelLab para as 16 peças e o manequim (skeleton-v3 `sit_seat`, sem móvel desenhado; 68 gerações com o teste). Na folha: baixo = `sit_front` (sul, quadro 1), esquerda = `sit_side` (oeste, quadro 1), direita = a esquerda espelhada; de costas ainda não tem (usa a de frente). De lado a figura é mais larga: `shiftX` recentraliza no recorte. No sofá ela senta de frente, na frente do encosto, com os pés no chão (`Player.sit`/`standUp`); sem a folha, volta o corte provisório. De lado, a camiseta e o casaco saíram com os joelhos mais encolhidos.


## 109. Mudar móvel de lugar pelo teclado: F (nov/2026)
Contexto: mudar um móvel de lugar (decisão 084) só funcionava com o botão direito do mouse e não aparecia em nenhuma dica.
Decisão: F (de "furniture"; o M continua no cardápio) pega o móvel da frente dela, senão um encostado nela (olhando para cima, também os da parede); balcão com cafeteira pega o balcão com ela. Com o fantasma na mão, setas e WASD andam com ele uma célula por toque (a personagem fica parada) e F ou Enter soltam; Q guarda, Esc cancela; o mouse continua valendo. Posicionar item novo do Market também aceita setas e Enter (o fantasma começa na frente dela). As dicas do rodapé mostram os controles.

## 110. Descansar nas cadeiras (nov/2026)
Pedido: sentar também nas cadeiras, como no sofá, para recuperar energia.
Consequência: `energy.restore.sofa` virou `restore.seat`, por tile: para onde ela olha e onde ficam os pés (sofás e cadeiras de frente: para baixo; cadeira esquerda/direita: de lado). A cadeira de costas fica de fora até existir a pose de costas. Cadeira com cliente sentado (ou a caminho) não serve ("Esse lugar está ocupado por um cliente."), e a cadeira em que ela está sai dos lugares livres dos clientes (`ServiceHost.playerSeat`).

## 111. Mini games na arte nova e com fundo do mundo (nov/2026)
Contexto: remédio, escovação, varinha, pescaria e latte ainda tinham peças desenhadas por código ou do pacote antigo, sobre fundos de cor chapada; a explicação sumia sozinha em 2 s; na pescaria, o E lançava e também puxava, e a barra (um risco fino numa moldura pequena) não deixava a regra clara.
Decisão: as peças vêm do PixelLab (mesmas chaves de textura; sem o arquivo, o desenho por código continua). O fundo de cada jogo pode ser feito dos tiles do mundo (`backdrop` em `data/minigames.json`: piso e tapete, com escala inteira). Proporção: peças na densidade do mundo quando estão perto do gato (a tigela é menor que ele); escova maior que os nós. `introMs` 0 = a explicação espera o botão. Pescaria: E lança e fisga, Enter (ou o mouse) segurado puxa; a barra mostra a caixa da jogadora (do tamanho da zona, centrada no indicador) e o peixe nadando: a regra é a mesma, só o desenho mudou, e a caixa bate na ponta e para (o indicador fica a meia caixa das pontas). Linha e vara são curvas com folga por etapa.

## 112. Assistência técnica: upgrade de móvel no lugar (nov/2026)
Contexto: trocar um móvel por outro do mesmo tipo (a peça do meio do balcão pela ponta, outro modelo de balcão, a cadeira virada para outro lado) exigia comprar a peça nova e guardar a antiga. E o pote de ração e a caixa de areia automáticos eram um caso à parte: comprados, só podiam ir em cima da peça comum, que sumia.
Decisão: grupos de troca nos dados (`upgrades` em `data/items.json`, `src/core/upgrades.ts`): balcão (todas as peças dos três modelos e a registradora), cadeira (4 lados), sofá, caminha, almofada (cores), tigela -> pote automático, caixa de areia -> automática, e os pares do quintal e do quarto. Nova aba "Assistência" no Market: ela escolhe o móvel no café (os que têm troca piscam; clique, ou E/F/Enter de perto), vê as peças em que ele pode virar com o preço e confirma. Paga a diferença (só se a nova for mais cara; sem troco) + 5 moedas do serviço (`fee`); o móvel fica no lugar com o mesmo uid, o que está em cima continua, e a ração ou areia guardada no automático volta para a mochila. O upgrade antigo saiu: comprar o pote ou a caixa automáticos do zero é uma compra normal e ela fica com a peça comum e a nova. As abas do Market agora quebram em duas linhas. Não mexe no save.

## 113. Expediente do Tião (nov/2026)
Contexto: nos dias de obra o Tião ficava no café a noite toda (às 22:00 ainda martelando).
Decisão: ele chega às 08:00 (`workFrom` em `data/finishes.json` construction) e vai embora depois de `hoursPerDay` horas (16:00). `builderAt` só devolve o lugar dele no expediente; a cada minuto a sessão avisa (`construction.shift`) quando ele chega ou vai embora, e a cena põe ele martelando ou tira ele (some devagar) se ela estiver no mapa da obra. A fita da obra continua o dia todo.

## 114. Cone e fita em volta do Tião (nov/2026)
Contexto: nos reparos e nas obras de cômodo o lugar dele não tinha nenhuma marca de obra (a fita só aparecia na troca de acabamento por área).
Decisão: nos dias de obra, um cone (`coneTile` em `data/finishes.json` construction) fica ao lado dele: atrás (do lado oposto à parede), senão uma linha abaixo, e só então na frente; nos reparos e obras de cômodo, um trecho de fita logo abaixo dele. Nada cai na entrada do mapa, em portas, móveis ou em cima dele. Na rua, enquanto ele trabalha, a peça solta da calçada que estiver no lugar dele (a árvore de Natal, a lousa) sai de lá. O cone é provisório, desenhado por código (`trafficCone` no `npm run pixellab`).

## 115. Entrada do café embaixo, só com o capacho (nov/2026)
Contexto: a porta da rua ficava na parede de cima do salão, mas na visão de cima não dá para ver a porta de quem entra pela frente; e o alto da parede vai ser o lugar da porta oculta do quintal secreto.
Decisão: a entrada e a saída do café ficam na face sul: `door.street` em [14,10] (`direction: down`: andar para baixo sobre o capacho sai para a rua), marcada só pelo capacho; a peça da porta na parede de cima saiu. Ela chega da rua em [14,9], virada para dentro. Acompanharam a porta: quem entra nos roteiros (Gabi, Joca, Dona Neusa) aparece no capacho e sai por ele; a corretora entra com ela logo acima da porta; os clientes entram pela porta da rua (lida do mapa); a fila do atendimento ([13,9], [12,9]), a pilha das entregas de dentro ([15,9]) e a placa de fechado da feira ([15,10]) foram para perto da entrada.

## 116. A frente do café na rua fica livre (nov/2026)
Contexto: a árvore de Natal ficava em frente ao café, bem onde a entregadora deixa os pacotes (e onde o Tião trabalha na fachada).
Decisão: a árvore de Natal foi para a vitrine do mercado ([22,7]). Nenhum objeto da rua (fora as fachadas) pode cobrir o lugar dos pacotes (`delivery.json` door), o lugar do Tião na fachada nem a chegada na rua, em nenhuma estação: um teste em `tests/core/map.test.ts` confere.

## 117. O jardim secreto: a corretora, a Dona Neusa e o Tião acham a porta (nov/2026)
Pedido: a chave enferrujada fica guardada como mistério ("De onde será essa chave? Vou guardá-la, quem sabe um dia eu descubro!"); um mês depois de abrir o porão, a corretora passa no café e comenta que a planta tinha um quintal; ela lembra do mato atrás da janela e chama a Dona Neusa, que elogia a reforma do sobrinho e lembra (sem muita certeza) que o quintal era ali, apontando a parede; o Tião é chamado, tira o papel de parede e o cimento, e acha a porta; a chave abre.
Consequência: marcos `story.back_room_opened` (silencioso: guarda o dia em que o porão abriu) e `story.secret_garden` (30 dias depois, com a chave, no café entre 09:00 e 18:00) que roda `scr.secret_garden`. Passos novos de roteiro: `discoverRoom` e `openDoor`. Saiu o gatilho antigo (porão reformado + 100 clientes + o gato miando para a parede; `dlg.room_backyard_found` removida). A chave continua embaixo do lençol do porão (limpeza); o destaque da porta ao achar a chave só aparece com a porta à vista.


## 118. Estatísticas do café: a base do raio X e dos selos (nov/2026)
Pedido: um "raio X" do café (como o painel da cidade do Cities Skylines) e selos (milestones) que destravam coisas: clientes atendidos no total e por dia, consumo de ingredientes por dia, reputação; e sequências de bom comportamento "sem recaída" (dias sem cliente desistir, dias sem gato doente sem tratamento).
Decisão: primeiro só os números, no núcleo (`src/core/stats.ts`, save v27: `stats`). O dia em andamento conta atendidos, desistentes (a paciência acabou; quem sai porque o café fechou não conta) e doses gastas no preparo; o fim do dia guarda um registro (os últimos 28 dias), soma os totais e anda as sequências. **Dia aberto** = o atendimento abria naquele dia (`service.opensOn`: liberado, dia aberto no horário e sem evento fechando o café), mesmo sem cliente. **Médias só da última semana**: os 7 dias fechados antes de hoje, divididos só pelos que abriram (folga não derruba a média); sem reputação média. Sequências: `no_gave_up` conta o dia com cliente atendido e zera com um desistente; `cats_cared` conta o dia com gato abrigado e zera se um gato que **amanheceu** doente termina o dia sem a dose do dia (quem adoece no meio do dia só precisa do remédio amanhã; é a mesma regra do `sickUntreated` da saúde). Dia que não conta não quebra; a melhor sequência nunca diminui. O total de atendidos continua em `service.served` e os gatos já abrigados são as entradas de `cats` (adotado continua contando; gato de lembrança não). Saves antigos começam do zero. Eventos `stats.day_closed` e `stats.streak_broken`.
Próximas etapas: o app do celular "Café em números" e os selos (`data/milestones.json`): de quantidade fixa (clientes, gatos abrigados, reputação) com as recompensas que importam (as receitas passam a destrancar pelo selo, com os mesmos números), e de sequência só com mimos (nada da história depende deles). Itens de recompensa que hoje estão à venda precisam ganhar a condição do selo.

## 119. App Café em números e nenhum gato adoece em dia de clínica fechada (nov/2026)
Pedido: ver as estatísticas no jogo; e um gato não deve adoecer num dia em que a clínica não atende (não haveria como tratar, e a sequência "bigodes bem cuidados" quebraria sem culpa dela).
Decisão: app **Café em números** no celular (`src/game/ui/StatsApp.ts`, textos em `ui_text.json: statsApp`), só desenhando `session.stats()`: Clientes (atendidos, hoje, média por dia da semana; gráfico de palitos dos últimos 14 dias, dia fechado listrado), Consumo por dia da semana (até 6 ingredientes, do mais gasto), Café (reputação com o nível, moedas por dia, dias abertos, desistências), Gatos (no café agora, já passaram por aqui) e as Sequências (agora e a melhor). Ícone desenhado no CSS (três barrinhas), como o relógio e o calendário. Com o app aberto, os números andam a cada cliente atendido ou que sai, mudança de reputação e fim de dia. Clínica: `session.clinicOpensOn(day)` lê o horário da porta que leva ao mapa da clínica (`health.json: clinic.map`; sem horário, todo dia). Na véspera de um dia de clínica fechada, a doença da saúde baixa espera (adoece na véspera do próximo dia de clínica, se a saúde continuar baixa) e o contágio não passa; no dia fechado, o sorteio da manhã não adoece ninguém. Gatos que chegam doentes (chegadas) continuam como antes: só precisam do remédio a partir do dia seguinte.

## 120. A obra isola só uma parte da área por dia (nov/2026)
Pedido: na troca de acabamento a fita cobria a área inteira todos os dias, o que travava o salão; ele não faz tudo no mesmo dia.
Decisão: `isolatedShare` em `data/finishes.json` construction (0,3): por dia só 30% das células da área ficam com fita (arredondado para cima, mínimo 1). As células são ordenadas coluna a coluna (da esquerda para a direita, de cima para baixo) e a faixa anda a cada dia: no 1º dia começa na ponta esquerda, no último termina na ponta direita, e nos do meio fica proporcional. O Tião trabalha ao lado da faixa do dia (a coluna à esquerda dela), então ele acompanha a obra. Em obras de 1 dia, só a primeira faixa. Sem aleatoriedade (repetível, e a área não salta de um lado para o outro). Nada muda no save.

## 121. Adiantar uma receita sem pedido e cliente sentado sólido (nov/2026)
Pedido: poder fazer uma bebida/comida sem ninguém ter pedido, mas sem ter mais de um pronto; e ela atravessava o cliente sentado na cadeira.
Decisão: sem pedido, E no equipamento abre uma lista com as receitas do cardápio (liberadas) que começam nele, mais "Nada agora"; com uma só, começa direto. `prepare(uid, receita)` no núcleo; pedido esperando sempre vem antes da receita escolhida. Limite: `extraPerEquipment` (1) em `data/service.json`, por equipamento da 1ª etapa (a cafeteira tem até 1 café/latte sem dono; o bule, 1 chá). Sem dono = a caminho (preparando, massa, na mão, no balcão ou na mesa) além dos pedidos esperando daquela receita; quando alguém pede, o pronto passa a ser dele e libera adiantar outro. No limite, aviso `extra_ready`. Nada no save. Colisão: a cadeira de cada cliente sentado ganha uma caixa sólida só para ela (a base da célula, como os móveis: `objectBaseDepth`), refeita quando alguém senta ou levanta; cadeira vazia continua atravessável (os clientes andam até ela).

## 122. Selos do café: metas por trilha, com a recompensa misteriosa (nov/2026)
Pedido: marcos como os de população de um jogo de cidade, com os anteriores e o seguinte à vista e a recompensa do seguinte só pelo tipo ("Nova receita ?"), sem tirar a surpresa. Quantidade fixa (clientes, gatos abrigados, reputação) com as recompensas que importam; sequências "sem recaída" com recompensas menos cruciais para a história.
Decisão: `data/milestones.json` + `src/core/milestones.ts`, save v28 (`milestones.reached`). Trilhas `count` (clientes atendidos, gatos que já passaram pelo café, reputação) e `streak` (a melhor sequência de "ninguém sai de mãos vazias" e de "bigodes bem cuidados": só presentes ou receita bônus; o check acusa selo de sequência segurando história, cômodo, evento ou negócio). Condição nova `{ "milestone": id }`: as 8 receitas da evolução (mesmos números de antes), o porão (40 clientes, depois da inauguração) e a árvore e a casinha de gato no Market (3 e 6 gatos; antes bastava ter gato) passaram a destrancar pelo selo. Os eventos de reputação continuam com `unlockReputation` (os selos de 20 e 40 só mostram o Dia do Gato e o Concurso de fofura); a feira (9 gatos no café agora) e o playground (10 gatos no café agora) ficaram como estavam, porque contam os gatos presentes, não os que já passaram. Presentes das sequências: vaso de flores, relógio de gato e tapete de patinhas (3, 7 e 14 dias sem desistência); 3 petiscos, a receita bônus **Biscoito de patinha** (liquidificador + forno, para não mudar o aviso do forno parado) e a caminha lilás (3, 7 e 14 dias de bigodes bem cuidados). O ícone do biscoito é o disco verde com pata do pedido 04 do PixelLab (`04_cafe_4/obj_5`, aprovado como almofada e sem uso), no fim da folha de ícones (`import-pixellab.ts`). Saves antigos: a primeira conferida anota os selos que já valem sem avisar nem dar presente. Tela: aba Selos no app Café em números; aviso "Selo conquistado: {nome}! {recompensa}" (receita de selo não repete o aviso de receita nova, porque o último aviso apaga o anterior). Selos com arte ou conteúdo novo (quadro de 100 clientes, chocolate quente, placa dourada, visita da Fernanda) entram quando o conteúdo existir.

## 123. Colisão com gatos, NPCs e clientes em pé (nov/2026)
Pedido: ela atravessava os gatos e os NPCs (depois do cliente sentado, decisão 121).
Decisão: **gatos**: um colisor entre ela e cada gato; os dois corpos com `pushable = false` (ninguém empurra ninguém: quem está andando para; o gato bloqueado desiste e escolhe outra meta). Gato no colo (escondido), em cima de móvel (sem corpo) ou durante roteiro não colide. **NPCs** (`npcs` do mapa: Gabi, Dona Neusa, Fernanda, o Tião...): um corpo de 0,6 tile × a base dos móveis (`objectBaseDepth`), centrado nos pés, que acompanha o NPC a cada quadro; só bloqueia com ele parado e fora de roteiro (andando ou numa cena, passa: não empurra ela nem trava o roteiro, que também anda com ela). **Clientes**: a caixa da cadeira (121) vale também para quem está em pé no balcão, no lugar; na fila, não (para não fechar a porta). Os clientes também não colidem durante roteiros. Tudo só na cena (`src/game`); o núcleo não muda.

## 124. Decoração e coisas de gato aprovadas entram no Market (nov/2026)
Pedido: incluir no Market as plantas e decorações aprovadas no PixelLab e ainda fora do jogo; novelos e coisas de gato na aba Pet; a geladeira de bebidas como decoração; a caixa com bilhete para as encomendas das missões; a caixa de areia do ícone como outro modelo na aba Pet. Em espera: registradora, banco e lixeira do mercado, guarda-roupa, tigelas, pilhas de louça, copo alto, caneca, plaquinhas de cardápio e o bule.
Decisão: 33 itens novos. Decor (folha `pixellab_decor`, nomes `decor_*`): palmeira-areca e oliveira (1x2), cacto bola e cacto de braços, suculenta, lírio-da-paz, tulipas, lavanda, 5 plantas penduradas e 3 quadros (parede), quadro creme e lousa de orelhinhas (2x1, parede), capacho de gatinho e tapete grande (chão, 3x2), geladeira de bebidas (1x2), vitrine vazia (balcão e vitrine), e para pôr em cima do balcão (`placeOn: bar`) 3 expositores e o pote de biscoitos. Pet (folha `pixellab_pet`, nomes `pet_*`): 4 novelos, cesta de novelos, almofada capitonê e caixa de areia verde (funciona como a comum). As variantes entram nos grupos da Assistência (cacto, planta alta, vaso, vaso de flores, planta pendurada, quadro de cardápio, vitrine, tapete, novelo, almofada, caixa de areia, quadro); os expositores não, porque peça em cima de outro móvel não entra em troca. A encomenda das missões (`item.parcel`, os pontos onde ela espera e a linha do pedido no balão) usa a `caixa_bilhete`; o correio do Market continua com a caixa comum.

## 125. Espremedor: suco de fruta fresca, sempre premium (nov/2026)
Pedido: o espremedor (a animação já existia) entra como equipamento e faz o suco premium.
Decisão: equipamento `juicer` (`service.json`) e o item `item.juicer` (Eletro, 110, em cima do balcão, tile `eq_espremedor`). Campo novo nas receitas, `alternative` (só receitas de uma etapa): outro equipamento com os próprios ingredientes, e sai sempre premium. Os três sucos ganharam `alternative` no espremedor com a fruta fresca e o açúcar, e perderam a troca premium da polpa pela fruta: no liquidificador o suco é sempre com polpa e simples. A receita fica disponível se um dos dois jeitos tiver o equipamento e os ingredientes; o E em cada equipamento faz o jeito dele. O espremedor aparece no Market junto com o primeiro suco; o quadro do cardápio mostra "premium (no espremedor, com a fruta fresca)".

## 126. Clima na tela: chuva, neve, folhas ao vento e a plaquinha no HUD (nov/2026)
Contexto: o clima já era sorteado por dia, mas só servia de gatilho para uma chegada (as pegadas na neve) e não aparecia em lugar nenhum.
Decisão: `session.weather()` (o sorteio do dia; o clima escolhido no debug F9 vale por cima, para testar). O outono troca boa parte do sol por **vento** (`seasons.json: weather`: vento 5, chuva 3, sol 2). `seasons.json: weatherFx` diz o que cai em cada clima (partícula `streak`, `flake` ou `leaf`, quantidade por tile, vida, velocidades, cores, giro e um véu que escurece na chuva); o sol não mostra nada. `src/game/WeatherLayer.ts` desenha com partículas do Phaser só nas áreas ao ar livre: o mapa inteiro nos mapas da estação (a rua) e, no café, as áreas abertas dos cômodos (o quintal reformado); acima dos objetos e abaixo da cor do dia/noite (a noite escurece a chuva). As partículas nascem em qualquer ponto da área e aparecem e somem devagar, então funcionam em área de qualquer tamanho. HUD: plaquinha embaixo da energia com o ícone e o nome (Sol, Chuva, Neve, Vento); ao lado da data não coube (encostava na barra de itens). Partículas e ícones desenhados por código (PLACEHOLDER(arte)).

## 127. Caixa pet: baú de 8 espaços e o "empilhar" (nov/2026)
Pedido: uma caixa pet para guardar ração, areia e brinquedos, com 8 espaços; à venda na aba Pet do Market; mecânica de armazenamento como a despensa e a mochila (tudo chega na mochila e depois vai para o storage); e um atalho de pilha como o do Stardew Valley, que leva da mochila para o storage o que ele já tem (repor), um em cada storage.
Decisão: `item.pet_box` (60 moedas, depois de ter gato; aba Pet, grupo **Organização**, tag `pet_storage`), com `storage: { slots: 8, accepts: ["pet"] }`: aceita os itens dos gatos que não são móveis (ração, sacos, areia, petiscos, varinha, escova, cobertor, remédio). Um espaço por tipo de item, quantidade livre. Regras puras em `src/core/storage.ts`; ações na sessão (`storeInStorage`, `takeFromStorage`, `stackIntoStorage`, `storageNear`); evento `storage.changed`. Save v29: `petBoxes` por uid do móvel; recolher a caixa devolve o conteúdo para a mochila. Cena: E na caixa, de mãos livres, abre a mochila com a caixa no lugar da despensa (guardar e pegar por clique ou arrastando; dica "E Caixa pet"). **Empilhar**: botão "empilhar (n)" na caixa e na despensa (`stackInPantry`: só os ingredientes que ela já tem), ao lado do "guardar da mochila", que continua. Arte: 1 imagem neutra gerada no PixelLab (Pro Flash 64x64, 5 gerações, o pote aprovado como âncora de estilo), `assets/_pixellab/automaticos/caixa_pet.png`, peça `pet_box` na folha `pixellab_pet` (depois das coisas de gato da decisão 124, sem mudar a posição delas).

## 128. Para que serve o item: dica no hover, para todos os itens (nov/2026)
Pedido: as dicas dos itens do mercado deviam aparecer no hover, não embaixo do nome; só 5 dos 134 itens tinham explicação.
Decisão: todo item tem `description` em `data/items.json`, escrita a partir da mecânica (o que os gatos fazem no móvel, receitas e doses, energia do sofá...). No Market (celular) e nas prateleiras do mercado, o texto sai de baixo do nome e vira um balão (`src/game/ui/hoverTip.ts`, atributo `data-tip`) que aparece com o mouse parado 1,5 s em cima; a linha "★ premium em ..." da prateleira entra no mesmo balão. A mochila usa a mesma descrição.

## 129. Ração premium dá 1,5x mais saúde (nov/2026)
Pedido: a ração premium deve dar 1,5x de saúde para o gato.
Decisão: campo `healthMultiplier` no item (1.5 na premium; ajustado depois para 1.25, 25% a mais, em 2026-11-12). O gato guarda a ração que comeu no dia (`CatState.fedWith`, opcional no save); no fim do dia, o ganho de `health.daily.fed` é multiplicado. Vale também para o pote automático abastecido com a premium.

## 130. Itens de gato separados em Alimentação, Cuidados, Brinquedos e Descanso (nov/2026)
Pedido: a prateleira de comida mostrava uma seção de gatos (a varinha e a escova tinham a tag `tool`, e a prateleira de mantimentos mostra utensílios); e as coisas de gato precisavam de categorias.
Decisão: varinha e escova sem a tag `tool`. Tags novas `cat:food`, `cat:care`, `cat:toy`, `cat:rest`: a prateleira pet do mercado mostra Alimentação, Cuidados e Brinquedos; a aba Pet do Market, Alimentação, Cuidados, Brinquedos, Descanso e Playground (quintal). Os grupos do Market têm `except: ["pet"]`, para a ração e a escova continuarem só no mercado.

## 131. Plaquinhas de horário nas fachadas (nov/2026)
Pedido: mostrar o horário dos estabelecimentos usando as plaquinhas que já existem na arte, sem placa nova.
Decisão: interação de mapa `{ "hours": "<id da porta>" }` em cima de cada plaquinha (mercado, clínica e café, em `street.json`). E ou clique mostra os dias, as horas e se está aberto agora ou quando abre; a do café usa o horário do app Horário (e o almoço, decisão 141). `session.placeHours`; o texto "hoje/amanhã/seg às" virou um helper só, usado também pela porta fechada.

## 132. O gato pede para brincar; 1 brinquedo a cada 3 gatos (nov/2026)
Pedido: quanto mais brinquedos e outros gatos, menos necessidade de brincar; o gato pede a cada 4 dias e, sem brinquedo, pede todo dia e fica triste; pelo menos 1 brinquedo a cada 3 gatos.
Decisão: `health.json: care.play` (`everyDays` 4, `maxDays` 8, `catsPerToy` 3, `toyTag` `cat:toy`, `missedHappiness` 12) e `daily.happiness` 0 (a felicidade não cai mais sozinha). Com brinquedo suficiente (móveis posicionados com a tag), o gato pede a cada 4 dias, +1 por brinquedo além do mínimo e por outro gato, até 8; ignorar só deixa o balão (ícone da varinha). Sem brinquedo suficiente, pede todo dia e cada dia sem brincar tira 12 de felicidade. Brincar com a varinha (mini game que deu certo) zera a contagem (`CatState.playedOn`). O subconsciente mostra "quer brincar" e "Brinquedos para os gatos (1 a cada 3)".

## 133. Cartilha do gato no Vila Hoje (nov/2026)
Pedido: uma dica por dia sobre gatos no site de notícias, deixando as regras explícitas.
Decisão: `data/news.json: tips` (15 dicas, `tipsTitle`), em ordem: dia 1 = a primeira e, depois da última, recomeça (`tipForDay`). Aparecem num quadrinho embaixo das notícias. Os números estão escritos no texto: quando uma regra mudar em `health.json`, `items.json` ou `rooms.json`, a dica muda junto (o teste confere a dos brinquedos).

## 134. O subconsciente lembra o que o balão do gato pede (nov/2026)
Pedido: o balão de pegadas de lama em cima do gato não dizia o que fazer.
Decisão: `session.chores()` ganha o tipo `care`: cada balão de cuidado (sujo, triste, remédio, quer brincar) vira uma linha no "hoje" com o mesmo ícone do balão e o que fazer ("Escovar {gato}: o pelo está sujo"); sem a escova ou a varinha, diz onde comprar.

## 135. Obra do Tião em várias áreas (nov/2026)
Pedido: precisava marcar duas áreas separadas; apertar Enter fechava a seleção e ligava para o Tião.
Decisão: Ctrl + arrastar (ou Ctrl + Espaço no teclado) guarda a área e começa outra; todas viram uma obra só, com um orçamento (célula em duas áreas conta uma vez). Enter sem área marcada não confirma ("Marque uma área antes de confirmar"), e o orçamento só aparece com área marcada.

## 136. Cortinas do café: luz, vista de galhos e a noite (nov/2026)
Pedido: a luz da janela só com a cortina aberta; ação para abrir; a dica "E" uma vez só e uma fala da primeira vez; antes da limpeza do quintal, a vista com galhos; à noite, vidro escuro e fala sem o sol; se o jardim já estiver aberto, nada de fala.
Decisão: objeto de mapa com `curtainOpen` (tile aberto) e `curtainOvergrown { room, tile }` (galhos enquanto o cômodo tem o mato pesado, `session.roomOvergrown`); interação `{ curtain, dialogue, dialogueWhen, dialogueAlt }`. Só as janelas abertas jogam luz (`daynight.json: windowTiles`). Fala `dlg.curtain_view` uma vez no jogo, só com o quintal fechado (`dialogueWhen`); das 18:00 às 07:00, `dlg.curtain_view_night`. Dica "E" uma vez só (`world.json: hintTimesBy`). Save: `openCurtains` (opcional). Arte: a janela aberta que já existia (`02_cafe_2/janela_aberta_128.png`) e a com galhos (edit_image_pro_flash sobre ela, 6 gerações), pela folha `pixellab_provisorios` (`ph_window_open`, `ph_window_branches`). À noite, `DayNightLayer.setWindowGlass` pinta só os pixels de céu do vidro com a cor de fora.

## 137. Entrega relâmpago: um cliente espera no lugar da porta (nov/2026)
Pedido: a barra do café acima da cabeça e, no lugar da porta que flutuava, um NPC aleatório esperando.
Decisão: o destino é um visitante do café sorteado (os mesmos dos pedestres), parado e virado para quem chega, com o balão de pedido mostrando o item. O pedido e a barrinha de qualidade ficam acima da cabeça, pela altura real do sprite.

## 138. Sacos de ração e areia: na mochila e na barra; na mão só selecionados (nov/2026)
Pedido: o saco de areia ia direto para as mãos, sem estar na barra; deve ir para a mochila e só ir para a mão (e deixar lenta) quando selecionado.
Decisão: o saco comprado vai para a mochila e entra sozinho na barra (itens com `storesAs`). Selecionado, fica nas mãos e deixa lenta (`service.syncHeavy`, como a bandeja); trocando de item, volta a ser só da mochila. No café, com ele selecionado, E guarda: sai um saco e entram as porções. Sai o limite de um saco por compra. Save antigo com saco nas mãos: o saco volta para a mochila.

## 139. O E vai no que está na frente dela (nov/2026)
Pedido: tigela e caixa de areia lado a lado (o E ia sempre na tigela); embaixo da janela, o E ia na despensa ou no bule.
Decisão: com a tigela e a caixa ao alcance, vale a que está na frente dela (ou a mais perto da célula da frente). Uma interação do mapa na direção em que ela olha, até o alcance dela (a janela, uma plaquinha), vence todo o atendimento em volta (despensa, pia, equipamento), menos um equipamento bem na frente dela (`WorldScene.interactionAhead`). A dica "E" segue a mesma regra; clique vale o que foi clicado.

## 140. Música: pausa, F5, tela de título e volume desligado (nov/2026)
Pedido: a música para no menu de pausa; depois de F5 o jogo volta pausado; a tela "Toque ou clique para começar" não toca nada; e a música desligada nas opções tocava um instante.
Decisão: `AudioManager.setMusicPaused` (para na hora e volta de onde parou, com fade). F5 (`src/platform/navigation.ts`) volta ao jogo com o menu de pausa aberto (só quando o jogo abre direto, com `?jogar`; pelo Continuar da Home, sem a pausa: ajuste de 2026-11-11). A tela de título chama `AudioManager.silence()`. O volume de cada som passa a ser guardado pelo gerenciador (`setVol`, que também escreve direto no ganho): antes, o fade lia o volume do navegador logo depois de criar o som (ainda 1) e cada faixa nova começava cheia; um fade novo cancela o anterior do mesmo som.

## 141. Horário de almoço (nov/2026)
Pedido: uma hora de almoço em que não chegam clientes; escolhida no app Horário; quem já está termina.
Decisão: `Schedule.lunch` (começo; null = sem almoço; sem o campo, o do padrão, 12:00) e `schedule.lunchMinutes` (60) em `service.json`. No almoço não chega cliente novo (a fila e quem já pediu continuam; o café segue aberto). App Horário: linha "Almoço" com ligar/desligar e −/+ de 30 em 30 min; status "Almoço agora · volta às 13:00"; a plaquinha do café inclui o almoço. O save guarda junto do horário.

## 142. Poeira do dia em lugares sorteados (nov/2026)
Pedido: variar os locais de sujeira.
Decisão: a poeira que volta de manhã cai numa célula livre sorteada do chão (semente do dia): sem móvel, parede, cômodo fechado nem outra sujeira, cabendo a peça inteira. O lugar fica no save (`dirtAt`, opcional), para não pular quando os móveis mudam.

## 143. Dois dias sem trocar a areia: cocô no chão (nov/2026)
Pedido: se a areia não for trocada por 2 dias, o gato começa a fazer cocô no chão.
Decisão: `health.json: care.litterPoop` (`afterDays` 2, `perCat` 1, `maxOnFloor` 3). O jogo conta os dias seguidos sem areia limpa (`litterMissedDays`, opcional no save) e zera ao trocar. A partir do 2º dia, no fim do dia, cada gato do café deixa um cocô num lugar livre sorteado (3 sujeiras de reserva no mapa, tag `litter_poop`, escondidas até a flag `litter.poop`; outra tag que o cocô do dia 2 da história, para não mexer naquele passo). Sai com a vassoura; o subconsciente mostra "Cocô no chão: varrer e trocar a areia da caixa"; a Cartilha avisa.

## 144. Falar com o Tião trabalhando mostra quantos dias faltam (nov/2026)
Pedido: interagir com o Tião durante a obra mostra quantos dias faltam para terminar.
Decisão: perto dele no expediente (ou clicando nele), E abre uma fala dele com o retrato: "Hoje eu termino!", "Termino amanhã." ou "Ainda faltam N dias para terminar.", com o nome da obra (`session.builderNear`, `GameUi.npcSay`). A dica "E Falar com o Tião" aparece em cima dele.

## 145. Confeitaria: vitrine com 6 espaços, fornadas de bolo e 19 receitas novas (nov/2026)
Pedido: criar as receitas das comidas que já tinham arte (sem as de arte antiga, como o milkshake e o chá na xícara); bolos com arte inteira viram fornada de 6 fatias; o que só tem a fatia vende a fatia avulsa, mais cara; croissants salgados de calabresa, carne e frango com a imagem do croissant; amêndoa gerada no PixelLab e o mel no croissant de amêndoa; e os doces precisam de uma vitrine, um mini depósito de 6 espaços (E com o doce na mão guarda; de mãos livres, a lista do que tirar; do bolo inteiro sai fatia por fatia).
Decisão: receitas com `display: true` só entram no cardápio com uma vitrine posicionada (item com `display: { slots, fullTile }`; o quadro diz "falta Vitrine"). `batch: { yields, name, icon }`: o preparo rende o bolo inteiro (objeto `cake` na mão, as duas mãos, sem louça; só vai num balcão ou na vitrine); o cliente pede a fatia. Guardar um doce devolve o prato limpo; tirar usa um prato limpo. O que está na vitrine conta como pedido já encaminhado (não assa outro bolo à toa) e deixa a receita disponível mesmo sem ingredientes. Vitrine com doces não pode ser recolhida, e desenha a arte cheia (vazia, a arte da vitrine vazia; a "Vitrine (vazia)" do Market foi aposentada). Save v30: `displays` (uid -> espaços). A "Fatia de bolo" virou a fatia do bolo de chocolate de gatinho (fornada, mesmo id). Receitas novas e selos de clientes: 100 bolo de morango; 110 pão (sal e óleo, sem vitrine); 120 croissant e pain au chocolat; 130 três biscoitos de peixinho; 140 cookie e croissant de amêndoa (amêndoas e mel); 150 bolo de matcha (chá verde em caixa); 160 fatia de limão (avulsa, 26); 180 croissants de calabresa, carne e frango (fogão e forno); 200 cupcakes de gatinho e de baunilha; 220 macarons; 250 macarons de gatinho e pirâmide de macarons. Ingredientes novos: sal, óleo, calabresa, carne, frango e amêndoas. Ícones: as peças dos pedidos 03 e 04 e, do pedido 07 (10 gerações), as amêndoas e a fatia de matcha. O forno parado continua dizendo "nada a preparar" quando já é etapa de uma receita liberada (o pão de queijo), mesmo com as receitas que começam nele ainda trancadas.

## 146. Lava-louças (nov/2026)
Pedido: a arte da lava-louças (de piso, solta), com item e mecânica.
Decisão: `item.dishwasher` (200 moedas, Market aba Eletro pela tag `equipment`; de piso, sem `placeOn`) com `washer: { capacity: 12, cycleMinutes: 20 }`. Funciona como a pia: E com louça suja na mão deposita (até 12), E de mãos livres liga; o ciclo dura 20 minutos com qualquer quantidade (a pia: 6 peças, 3 minutos cada) e lava junto com a pia; barra de progresso em cima dela, o som da água corre, avisos e linha no balão do subconsciente. Com louça dentro (esperando ou lavando) não vai para a mochila (`washer_busy`). Save v31: `washers` por uid do móvel. Arte: 1 imagem gerada no PixelLab (Pro Flash 64x64, 5 gerações, a pia como âncora de estilo), `assets/_pixellab/cafe_equip/lava_loucas.png`, numa folha nova `pixellab_eletro` (peça `eletro_lava_loucas`), para não mexer nas folhas compartilhadas. O forno já tinha arte (folha animada `equipment`, `eq_forno`).

## 147. Upgrades só depois da inauguração (nov/2026)
Pedido: os itens de upgrade só aparecem para comprar depois da inauguração; a lava-louças também é upgrade.
Decisão: tag `upgrade` nos itens (lava-louças, pote de ração automático, caixa de areia automática) e uma regra só em `data/business.json` (`upgradeTag`, `upgradesWhen: { "business": "inaugurated" }`), conferida em `itemUnlocked`, a porta única de compra: Market, prateleiras do mercado e as opções da Assistência técnica (a tigela que vira o pote automático também espera a inauguração). O que já está no café não muda. Upgrade novo: basta pôr a tag.

## 148. Equipamentos quebram; o Tião conserta na hora (nov/2026)
Pedido: eventos aleatórios de quebra de equipamento, entre 300 e 500 usos; ela chama o conserto do Tião, que vem na hora e cobra só 20 moedas.
Decisão: quebram os equipamentos de preparo (cada etapa = 1 uso) e a lava-louças (cada ciclo = 1 uso). O limite de cada um é sorteado (RNG do jogo) entre `minUses` e `maxUses` no primeiro uso; o uso que chega nele termina normalmente, e o equipamento fica quebrado: "!" em cima, aviso ao quebrar e alerta no balão do subconsciente até chamar. E no equipamento pergunta "Chamar o Tião para consertar? Ele vem na hora: 20 moedas"; sim, ele aparece ao lado martelando (fora do mapa de NPCs, para não brigar com ele na obra) com a barra do conserto; em 15 minutos do jogo volta a funcionar, com o contador do zero e outro sorteio. Quebrado não vai para a mochila (guardar e pôr de novo consertaria de graça). Números em `data/service.json: breakdown`; save v32 (`wear`). Textos sem gênero ("Precisa de conserto"), porque o nome do equipamento varia.

## 149. Cardápio das estações: base fixa, rodízio por estação, datas e procura (nov/2026)
Pedido: planejar as comidas por estação sem deixar a jogadora perdida com tantas opções; salgados em todas as estações (o croissant de manteiga no verão e um croissant salgado em cada outra); café e chá o ano todo; fruta fresca com época; a procura mudando com a estação e o clima; doces de Natal e Ano Novo; arte com 1 opção por item, pelo gosto dela.
Decisão: campos novos nas receitas: `temp` (hot/cold), `seasons` e `window` (dias de uma estação, com nome). Base do ano todo: café preto, café com leite, chá preto, chá verde, os três sucos, pão, pão de queijo, cookie, bolo de chocolate e biscoito de patinha. Rodízio: inverno (pain au chocolat, croissant de amêndoa, croissant de carne, chocolate quente, chá de camomila com mel); primavera (bolo de morango, cupcake de gatinho, biscoitos de peixinho de morango, croissant de frango, torta de morango em fornada, chá gelado de frutas vermelhas); verão (fatia de limão, cupcake de baunilha, macarons, croissant, biscoitos de peixinho, sorvete de morango, chá gelado de limão); outono (bolo de matcha, macarons de gatinho, biscoitos com glacê, croissant de calabresa, pão de mel, latte de abóbora). Janelas: panetone (fornada) na Semana do Natal (inverno 1 a 7), rabanada no Ano Novo (8 a 10), pirâmide de macarons na Semana do Dia do Gato (verão 5 a 11; no dia do festival o café fecha). Os 10 especiais destravam no selo de 50 clientes, "Cardápio da estação". Fora de época: status `season` (não entra no quadro); no começo de cada dia `seasonalMenu` tira do quadro o que saiu e o evento `menu.season` anuncia o que chegou (aviso no HUD). O quadro mostra só a época atual e o resto numa linha recolhida "Fora de época (N)", com a etiqueta de cada receita sazonal. Fruta fresca com `seasons` nos itens (laranja inverno e outono; morango e limão primavera e verão) e a abóbora nova (outono); ingrediente que só serve a receitas fora de época sai da prateleira. Procura (`service.json: demand`): o sorteio do pedido multiplica o peso de quente/gelado pela estação (inverno quente 1,6, gelado 0,5; verão quente 0,6, gelado 1,7) e pelo clima (chuva e neve favorecem o quente); com pesos iguais, o sorteio é o mesmo de antes. Avisos longos do HUD (4 s ou mais: selos, cardápio, receitas) agora esperam a vez em fila em vez de apagar o anterior. Arte: pedido 08 do PixelLab (10 gerações, 1 opção por item): os 8 especiais, a torta inteira, a abóbora, o panetone inteiro e em fatia e a rabanada.

## 150. Resultado do Match de adoção em cartões (nov/2026)
Pedido: o resultado do match estava só em texto, difícil de ler.
Decisão: um cartão por par: o retrato do gato (o mesmo quadro do tabuleiro, como imagem), "gato → família", um selo com o veredito na cor dele (verde Boa, amarelo Ok, vermelho Não combina, as mesmas do tabuleiro) e, embaixo, o traço que pesou destacado e o porquê em letra menor; o resumo virou três selos coloridos (o zerado fica apagado). Os mini games ganham o gancho opcional `resultHtml` (os outros continuam com a frase de `resultText`). Textos em `ui_text.json: minigames.adoption` (`count`); as frases antigas (`line`, `reason`, `summary`) saíram.

## 151. Quadro de horário no centro da tela (nov/2026)
Pedido: o horário das plaquinhas aparecia como aviso no topo, e clicar várias vezes fazia ele continuar aparecendo depois de entrar no estabelecimento; mostrar no centro da tela, como um mural.
Decisão: a plaquinha (decisão 131) abre um quadro centralizado (`GameUi.showHours`), com moldura de madeira, dois pregos e papel creme: o nome, o status de agora numa faixa (verde aberto, rosa fechado com quando abre, amarelo no almoço), a semana dia por dia (hoje em destaque, dias fechados escritos "fechado") e, no café, o almoço. Um por vez; E, Esc ou clique fecham, e o relógio para enquanto está aberto (o mesmo mecanismo da caixa de confirmação). O aviso curto da porta fechada continua, mas some ao trocar de mapa (evento `map.entered`).

## 152. O Tião vai embora andando até a porta (nov/2026)
Pedido: quando o Tião ia embora, ele simplesmente desaparecia; ele deve andar até a porta.
Decisão: `src/core/path.ts` (`findPath`, busca em largura pelas células livres, 4 direções; `pathCorners`, só as esquinas). No fim do expediente e depois de perguntar "mais algum serviço?", `WorldScene.walkOutAndLeave` faz ele andar desviando dos móveis e da fita até a saída e sumir lá: no café, a porta da rua (`world.goHomeDoors`); nos outros mapas (a obra da fachada), a ponta mais perto da linha dele. Sem caminho, some no lugar, como antes.

## 153. O Tião sabe da próxima obra; a ligação curta depois da primeira (nov/2026)
Pedido: ela contratou o reparo externo pelo telefone antes de entrar no café, e o Tião ainda veio perguntar "mais algum serviço?"; nesse caso ele deve dizer que terminou e que vai fazer a obra pedida. E, da segunda ligação em diante, o telefone não repete "a tia Neusa falou de você".
Decisão: `session.builderNextJob()` (obra já combinada que começa depois de hoje). Quando ele vem perguntar e já há uma, ele diz "Terminei o serviço por aqui! Agora vou fazer a obra que você me pediu: {obra}. Amanhã eu começo!" (ou "Começo no dia N"), sem a pergunta, e vai embora. A ligação passa por `session.callBuilder`, que manda `first` no evento `construction.call` (primeira vez no jogo: flag `builder.called`; save antigo com obra já feita conta como já ligou); depois da primeira, a cena é `cs.builder_call_again`, sem a apresentação.

## 154. Natal no dia 25 do inverno e os itens de Natal no Market (nov/2026)
Pedido: o jogo não começa na véspera de Natal, e sim na época de Natal; o Natal é o dia 25 do inverno. Itens de Natal só à venda no inverno; a árvore é o abeto de Natal que já existia na rua. Planejado o evento (próximas etapas): no dia 25 o café fecha às 12h e às 19h os amigos vêm para um amigo secreto (sorteio no dia 18, presente pelo gosto de cada um); no Ano Novo, fogos à meia-noite na rua.
Decisão: a abertura do prólogo diz "Época de Natal"; no Calendário, Natal no inverno 25 e "Véspera de Ano Novo: fogos à meia-noite" no inverno 30; o panetone passa para a Semana do Natal (19 a 25) e a rabanada para os dias 28 a 30. Itens de Natal (tag `xmas`, `seasons: ["winter"]`, grupo "Natal" no topo da aba Decor): árvore de Natal (o tile `prop_abeto_natal`), guirlanda, luzinhas e meia (parede), poinsétia, e para o balcão caneca natalina, globo de neve com gatinho e vela; o cachecol de tricô e os biscoitos de osso são só presentes (tag `xmas_gift`, como a poinsétia, a caneca, o globo com gatinho e a vela). O globo de neve do café (`item.snow_globe_cafe`) é o presente que ela ganha no amigo secreto e não fica à venda. Arte: pedido 09 do PixelLab (10 itens, 1 opção cada, 10 gerações).

## 155. A praça do Confiança do gato (nov/2026)
Pedido: um cenário melhor que a calçada com asfalto para o mini game na rua, no formato de uma praça (referência: céu e cidade ao fundo, árvores, bancos e postes na borda, piso amplo), com a identidade do jogo; piso de calçada de pedregulhos e transição da grama para os pedregulhos menos chapada, com tiles conectáveis e variações; depois, transição mais sutil e os bancos nos recuos de grama, com vasos de flores ao lado.
Decisão: mapa novo `map.minigame_praca` (24x12; a câmera mostra 20x12) só para o Confiança do gato (`minigames.json: trust`); Caça ao filhote (a história diz "na calçada em frente ao café"), Gato em fuga e Entrega relâmpago continuam na rua. De cima para baixo: o fundo de céu com casinhas do quintal, a sebe, a grama com as árvores plantadas (na frente da sebe: atrás dela o motor desenharia o tronco por cima das folhas), postes, os bancos nos recuos da borda com o vaso de flores ao lado, e a calçada de pedregulhos, com canteiros de grama nos cantos de baixo. Arte nova: tilesets de transição grama -> pedregulhos do PixelLab (`create_topdown_tileset` pro, 64 px, Wang por cantos): o primeiro (25 gerações, borda mais recortada) ficou guardado; os dois usados (50 gerações, borda sutil, ondulação 0,1, os mesmos pedregulho e grama colados) viraram a folha `pixellab_praca` (`praca_<v>_<NW><NE><SW><SE>`, g = grama, p = pedregulho). O mapa é gerado por `scripts/map-praca.ts` (semente fixa): a borda ondula em trechos de 3 a 6 colunas (curvas largas, sem serrilhado) e cada célula de borda sorteia uma das duas variações. Perspectiva de verdade (chão afunilando para o horizonte) ficou de fora: o jogo é todo em 3/4 de cima, e um fundo único pintado precisaria de 1280 px (o PixelLab vai até 256). Estações: árvores, bancos, postes e vasos trocam pelo prefixo `prop_` (`seasons.json`); a grama, a sebe e os pedregulhos são os mesmos o ano todo (no inverno, sem neve). `npm run pixellab -- praca` gera só esta folha (o `public/assets` é compartilhado entre os worktrees).

## 156. A caixa de enfeites de Natal (nov/2026)
Pedido: os enfeites de Natal não deviam custar caro, porque não ficam o ano todo; no fim, eles vão para uma caixa (a caixa com bilhete) na mochila, todos juntos, que só abre no inverno seguinte, e ao abrir os itens saem um por um para posicionar.
Decisão: preços baixos (árvore 25, guirlanda 8, luzinhas 6, meia 5; os presentes continuam com o preço de antes). Na virada do inverno 30, os móveis com a tag `xmas`, posicionados ou na mochila, vão para `state.xmasBox` (save v33) e o item `item.xmas_box` (ícone `caixa_bilhete`) fica na mochila; os presentes (`xmas_gift`) ficam. Pela mochila, "abrir (N enfeites)" só funciona no inverno e em casa; cada enfeite que sai entra direto no modo de posicionar, e ao posicionar sai o próximo (Esc interrompe sem perder nada). Regra em `data/festive.json`. A condição nova `{ "season": ... }` faz a Dona Neusa trazer uma guirlanda no primeiro inverno (a partir do dia 5, depois de conhecê-la, no café). O globo de neve do café passa a ser móvel (de balcão), para ela poder expor o presente.

## 157. Confiança do gato: o humor muda sozinho (nov/2026)
Pedido: depois de chegar perto, a confiança só subia (parada, o gato relaxava sempre): fácil demais. Melhor ir vendo o humor do gato e se ajustando, aleatoriamente, afastando e aproximando de novo.
Decisão: o gato tem um espaço pessoal sorteado (`comfortRange`) que muda a cada 3 a 6 s; mais perto que ele, a tensão sobe mesmo com ela parada (aviso "Ele quer espaço" e, depois, o "!") e a confiança para; ela recua um pouco, espera e volta. Respeitando o espaço, a confiança sobe mais rápido quanto mais perto (até o dobro colada). De vez em quando um barulho o assusta do nada ("Um barulho!", a tensão pula; mais vezes e mais forte no difícil). O susto que conta continua sendo bufar com ela andando. Ganho por segundo recalibrado para os tempos ficarem como antes com a jogadora atenta (fácil ~28 s, normal ~37 s, difícil 43 a 65 s, às vezes com um susto); ficar colada e parada não completa mais. Aleatório com o RNG da cena (semente). Os dois avisos juntos sobem um acima do outro. As chegadas "preso" e "dentro do café" usam o mesmo jogo (e a praça, decisão 155).

## 158. Lavar na pia é à mão (nov/2026)
Pedido: a barra de lavar louça continuava mesmo com a jogadora longe da pia.
Decisão: a lavagem na pia só anda com ela em frente à pia (`sinkNear`); fora (ou fora do café), pausa: a cada minuto o fim da lavagem anda junto com o relógio, a barra fica parada no último minuto lavado, a água e a animação param, o balão do subconsciente mostra "Pia: lavagem parada (volte à pia)" e, ao sair, um aviso "A louça espera você voltar à pia" (evento `sink.paused`). Voltando, continua de onde parou. A cena avisa o núcleo a cada quadro (`setSinkAttended`; sem cena, como nos testes, a pia lava direto). A lava-louças continua lavando sozinha (é máquina). Nada no save.

## 159. O amigo secreto de Natal (nov/2026)
Pedido: no Natal (inverno 25) o café fecha às 12h e, às 19h, os amigos vêm para um amigo secreto; sorteio no dia 18, proposto pela Gabi, só com quem ela já conhece; cada amigo gosta de um presente; ela ganha um globo de neve do café; meia de Natal com petisco para os gatos; neve garantida nos dias 24 e 25.
Decisão: regra em `data/festive.json: secretSanta` e `src/core/secretSanta.ts`. O sorteio acontece na primeira vez em que ela está no café (das 9h às 18h) entre os dias 18 e 24; a Gabi entra com o Joca, propõe, e o papelzinho mostra o nome e a dica (um pensamento dela). O balão mostra "Amigo secreto: presente para X" e avisa quando o presente certo está na mochila (a dica fica no título). Quem já é conhecido: Gabi e Joca (depois da visita da Gabi; o Joca participa e gosta de biscoito de osso), Dona Neusa (`met.old_neighbor`), Tião (`builder.called`), Fernanda (visitou a clínica) e a corretora (depois do tour). No Natal, o café fecha às 12h, ela não vai para casa antes da ceia, e às 19h o roteiro da ceia traz os convidados (passos com `when` e a condição nova `santaGuest`), faz a troca (`loved` +150, `liked` +60, todos +20 pela noite) e ela ganha o presente de quem a tirou (o globo de neve do café no primeiro ano; depois, um dos outros enfeites de Natal); a noite acaba às 22:30. Meia posicionada: na manhã de Natal, cada gato ganha alegria (+15) e coração. Clima garantido por dados (`seasons.json: weatherFixed`). Save v34 (`secretSanta`). Se o dia acabar sem a ceia, ela fica como perdida (com aviso).

## 160. Varinha: o bote precisa ser recarregado (nov/2026)
Pedido: deixando a varinha parada o tempo todo, o gato ficava dando bote sem parar e a empolgação enchia; o esperado era ele ficar entediado.
Decisão: depois de um bote, o próximo só vale depois de a ponta se mexer de novo (sem ser rápido demais) por `rearmSec` (0,8 / 1 / 1,2 s no fácil, normal e difícil): a presa precisa fugir. Parada perto dele sem bote disponível, a graça acaba: no mesmo tempo da linha reta previsível (`boredAfterSec`) ele enjoa (conta um enjoo e perde `boredLoss`), com o aviso "Presa parada, que tédio..." (motivo `still`). Varinha parada o jogo todo: 1 bote e depois só enjoo (falha). Jogando bem (fugir em zigue-zague e parar perto para o bote), completa a tempo nas três dificuldades.

## 161. Fogos de Ano Novo na rua (nov/2026)
Pedido: no Ano Novo, um evento de meia-noite na rua para ver os fogos, com os vizinhos.
Decisão: regra em `data/festive.json: newYear` e `src/core/newYear.ts`. Na véspera (inverno 30, depois do prólogo), a manhã avisa dos fogos, a hora-limite vai até 1h e ela não vai para casa antes da virada (pode sair do café). Às 23:30, uma vez por ano, o roteiro `scr.new_year` leva ela para a calçada do café; os amigos que ela conhece (a mesma lista do amigo secreto) chegam pelos dois lados e ficam olhando para o céu; contagem, meia-noite e fogos por 45 s enquanto cada um deseja feliz ano novo; cada amigo ganha +20 de coração. Antes da contagem, ela vira para o lado e lembra que os animais têm medo de fogos e que preparou um cantinho protegido para os gatos lá dentro (`dlg.ny_pets`), e a Gabi conta que o Joca está escondido atrás dela (`dlg.ny_joca`); depois dos votos de todos, ela deseja feliz ano novo e agradece por a terem recebido tão bem na vila (`dlg.ny_thanks`). As cenas de Natal e Ano Novo só começam com ela no salão (ou fora do café): em outro cômodo, ela anda livre até voltar (condição `playerRoom`). Pedidos da Beatriz. Os fogos são desenhados por código (`src/game/FireworksLayer.ts`: foguete com rastro, clarão e faíscas em cruz, blend ADD por cima da noite; cores e ritmo nos dados). Sem som por enquanto (não há efeito de fogos em `audio.json`). No fim, a noite volta para a rua às 00:20 e ela vai para casa quando quiser (até 1h).

## 162. Aba Natal no Market; o gato da Dona Neusa come lá dentro (nov/2026)
Pedidos: os itens de Natal numa aba própria do Market, não dentro de Decor; o gato que a Dona Neusa acha e entrega entra no café e come do pote lá (em vez de pedir ração na calçada).
Decisão: aba `xmas` ("Natal") em `ui_text.json: market.tabs`, antes de Decor, com os grupos Enfeites (tag `xmas` sem `xmas_gift`) e Presentes de Natal (`xmas_gift`); a aba tem `seasonal: true` e só aparece quando tem algo à venda (no inverno). A fala da Gabi no sorteio diz "na aba Natal". Chegadas: campo `needsInside` (`arr.second_cat` e `arr.neusa_brings` com `["food"]`): a fome não segura o gato na porta; aceito, ele entra e come do pote como os outros. Junto: com a caixa da entrega e o gato de uma chegada ao alcance, o E pega a caixa (o gato vale só com ela em cima do ponto); e o "pular introdução" do debug entrega o que os roteiros pulados dariam (a chave da padaria, a vassoura), sem concluir a história de novo num save que já passou do prólogo.

## 163. Gatos na arte nova: o Botinhas ruivo em 64 px (nov/2026)
Pedido: gatos novos no PixelLab, na identidade da arte nova, em 64 px, mantendo a proporção do Cosy Cats com os NPCs; o primeiro é o ruivo, no lugar do Botinhas, para testar no jogo. Poses a partir de fotos dela: dormir enrolado, bote (agachado e pata erguida), comer de lado e estranhar (costas arqueadas), com a cabeça do mesmo tamanho em todas.
Decisão: a folha segue o layout do Cosy Cats (6 colunas; sentado, andar nas 4 direções, dormir, brincar) com quadros de 64x64 e pés na linha 56, e ganha 4 linhas: `eat_right`/`eat_left` e `startle_right`/`startle_left`, marcadas `optional` em `data/cat_sprites.json` (folha sem a linha: quem pede usa sentado). `resolutions` diz a resolução de cada variante (2 = 64 px); `catScale`/`catTexScale` (`src/game/entities/Cat.ts`) aplicam a escala em todas as cenas e o corpo de colisão é medido em pixels da folha. Montagem por `npm run gatos` (`scripts/import-cats.ts`): cada linha alinhada pelos pés e pelo centro, esquerda espelhada, respiração do dormir e tremor do estranhar por código. Comer: o gato vai à célula livre (sem móvel) ao lado do pote mais perto dele e come virado para o pote, 9 px mais perto (o corpo de 14 px encosta na célula do pote); sem lado livre, senta na frente como antes. Desistindo do caminho, não come nem senta onde parou. Confiança do gato: no bufo, a pose de estranhar virado para ela (sem a pose, treme avermelhado) e o balão "Fuzzzz!", da largura do texto.
Escovação: o gato novo tem o corpo noutro lugar do quadro de lado e é mais esguio; `art64` em `data/minigames.json` (grooming) traz nós e zonas próprios e `bodyScale` 10 (o do Cosy continua com os de antes).
Outras pelagens (frajola, preto, siamês, tricolor, escaminha, cinza, branco, tigrado, blue point, red point, creme e lynx point, a da Tekinha): os 30 quadros únicos da folha do ruivo repintados pelo `transfer_outfit` do PixelLab a partir de uma referência (o ruivo sentado repintado), ~25 gerações cada; mesmas poses e enquadramento, então os nós da escovação e o comer servem para todas.
A Tekinha (só na lembrança do prólogo) é a lynx point, brincando; o passo `cat` das cenas aceita `loop` (poses em sequência, cada uma por `seconds`, repetindo enquanto o gato está na tela): ela brinca, senta e deita.
Consequência: os gatos sorteados podem sair em qualquer pelagem nova (mesmo layout, mesmos nós). O andar para baixo do ruivo tem a cabeça um pouco menor (template); fica assim por ora.

## 164. Regras gerais dos gatos: entram na hora, confiança na chegada, um por vez no pote (nov/2026)
Pedido: todo gato acolhido aparece na hora dentro do café; ao chegar, precisa do mini game da confiança para ficar de boa; a ração no pote serve todos, mas eles vão comer um de cada vez, algumas vezes no dia; a tarefa do dia é "Comida para Botinhas" com um gato e "Ração para os gatos" com mais; o pelo arrepiado quando a escova deixa o gato bravo.
Decisão: sai a espera na porta (ração, cobertor e vet antes de entrar; `needs`, `needsPlace`, o ponto `pt.arrival_vet`, os avisos e o `needsInside` da decisão 162): aceito, o gato entra no café; fome e frio se resolvem lá, o ferido entra doente; o em_perigo continua pagando a consulta (`cat_profiles.json: rescueVetCost`). Saves antigos com o gato esperando na porta: ele entra no próximo minuto. O gato principal entra com `settling` (save v35): o E nele abre a Confiança do gato (dificuldade pela personalidade), que ao dar certo o deixa de boa (evento `cat.settled`); quem já passou pela confiança na chegada entra tranquilo, e os filhotes seguem a mãe. Tarefas: `settle` ("Ganhar a confiança de X") e a comida numa linha só com mais de um gato (com quantos já comeram). Pote: a fila é só de desenho (`WorldScene`: um gato por vez, comendo de lado como na decisão 163, e um que já comeu volta para beliscar a cada 150 a 240 minutos de jogo). Escovação: na zona sensível, tufos de pelo (2 a 3 pixels do jogo, também na arte em 64 px, na cor do pelo com a ponta do contorno) se levantam nas costas e no rabo por meio segundo, desenhados por código (a folha do gato não tem esse quadro).

## 165. Jogo fluido: nada trava, um aviso por evento, perguntas uma por vez (nov/2026)
Pedido: as regras para o jogo ficar fluido (menos a da vassoura); avisos podem empilhar, os antigos somem; quando um evento começar, um aviso ("Fogos começando agora"), e se perder não tem problema.
Decisão: avisos em pilha (até 3; o mais antigo sai; texto repetido só renova o tempo). Perguntas (`confirm`, `choose`) em fila: uma de cada vez, depois das falas e da caixa de nome. Eventos: no começo, o aviso (`event.starting`); a ceia começa com ela no salão, os fogos com ela na rua ou no salão; sem bloqueio de ir para casa; perdeu a ceia, o presente dela fica na porta; perdeu os fogos, um aviso. Roteiros em geral: esperam ela estar no salão (`world.json: sceneRoom`) se estiver em outro cômodo do café, sem pausar o jogo enquanto esperam. E: a caixa da entrega primeiro; o gato bem na frente dela vence o balcão (com a ração ou a areia na mão e o pote/caixa ao alcance, o pote vem antes); a dica do gato que acabou de chegar é "Ganhar confiança". Pote e caixa de areia: a ração/areia da mochila vai sozinha (`session.supplyFor`: a ativa na barra, senão a primeira que ela tiver).

## 166. Almoço: a paciência fica parada (nov/2026)
Pedido: no almoço, quem espera não pode perder a paciência (não dava tempo de fazer nada); quem está tomando café continua.
Decisão: durante o almoço, `CafeService.tick` empurra o prazo (`until`) de quem está na fila ou esperando o pedido pelos minutos que passaram desde o tick anterior (`passed`, o mesmo da pia; o relógio pode pular mais de um). A barrinha e o humor ficam parados; a nota (espera usada) e a gorjeta também. Quem está consumindo segue normal. Sem campo novo no save.

## 167. Avaliação do cliente com carinha e estrela em arte (nov/2026)
Pedido: as estrelas da avaliação (texto ★☆) ficavam pixeladas; trocar por arte do PixelLab: carinha feliz, triste e a estrela, sem variações (estrela unitária: o jogo repete).
Decisão: 3 ícones de 24 x 24 (PixelLab, `create_1_direction_object`, desenhados em meia escala; fontes em assets/_pixellab/review_icones, copiadas por `npm run pixellab` para `public/assets/ui/hud/ui_review_*.png`). Quem sai mostra a carinha e uma estrela por ponto da nota (sem estrela vazia), com a reputação embaixo como antes. Feliz com `happyFrom` (3) estrelas ou mais e sem desistir; senão, triste. Dados em `data/service_art.json: review`; sem a arte, volta às estrelas em texto.

## 168. Nota do café em estrelas (nov/2026)
Pedido: a reputação em estrelas, começando zerada e fazendo a média das notas.
Decisão: nota separada da reputação felina (que continua de 0 a 100 por trás, com mini games, adoções, chegadas, eventos e os selos). A nota é a média das últimas `review.averageOf` (50) avaliações dos clientes (`data/service.json`); o save guarda as últimas 200 em `stats.reviews` (saves antigos começam sem nota, sem versão nova). No HUD, a linha "Reputação" mostra 5 estrelas apagadas e as douradas recortadas na largura da média, com o número (0,0 sem avaliações); o texto de ajuda mostra a nota e a reputação felina.

## 169. Enfeites pequenos de Natal no balcão ou no chão (nov/2026)
Pedido: a caneca natalina não saía da mochila: só ia em cima de um balcão livre, e não havia nenhum. Pode ficar no chão, no balcão, na mão ou na mochila.
Decisão: campo `orFloor` nos itens com `placeOn` (caneca natalina, globo de neve com gatinho e vela): numa célula com o apoio, vai em cima (sobe até o tampo, como antes); fora dele, vale como móvel de chão. Sem apoio livre, o "posicionar" da mochila continua liberado. A cafeteira, o bule e os outros itens de balcão seguem só no balcão.

## 170. Tomar café com T, um por hora (nov/2026)
Pedido: a energia não tinha um jeito visível de tomar café; com o café na mão, T toma e a energia sobe 30%; o próximo só depois de 1 h.
Decisão: `restore.coffee` em `data/daynight.json` passa a `amount` 30 (de 100) e `everyMinutes` 60. A tecla T toma o café pronto da mão (o E não toma mais, para não disputar com servir e interagir). O save guarda `lastCoffeeAt` (minuto absoluto; opcional, sem versão nova); antes da hora, o aviso diz quantos minutos faltam. Nada muda com a energia cheia (continua não tomando).

## 171. Gatos encostam nos objetos (nov/2026)
Pedido: a interação do gato precisa ser mais próxima dos objetos: encostar no arranhador, encostar a boca no pote e subir na caixa de areia e ficar parado.
Decisão: `objectUses` (data/cats.json) ganha `toward`: com o lugar ao lado do objeto, o gato chega tantos px mais perto e fica virado para ele (arranhador: 18 px, encostado na base). As caixas de areia (`ph_litter_box`, `pet_caixa_areia_verde`, `pet_auto_litter`) ganham um lugar em cima (`px` 16, 24): ele chega pela frente, sobe e fica sentado. No pote, comendo de lado, ele chega 21 px mais perto e sobe 10 px (era 9 e 0; `EAT_NUDGE` e `EAT_RISE` em Cat.ts): a boca fica sobre a abertura do pote, e o gato é desenhado na frente do pote (profundidade da base da célula do pote + 1).

## 172. Robô aspirador, toquinha e arranhador de papelão (nov/2026)
Pedido: um robô aspirador no Market por 600, para não precisar varrer todo dia: comprado e deixado num canto, quando ela chega de manhã ele já aspirou e passou pano e está voltando para a base. Junto, a toquinha e o arranhador de papelão horizontal que vieram na mesma geração.
Decisão: item `item.robot_vacuum` (tag `robot_vacuum`, tile `eletro_robo_base`, aba Eletro). Núcleo: com o robô posicionado, `dirtComesBack` deixa toda a poeira `daily` limpa de manhã (a rotina de varrer conta como feita). Cena (`src/game/RobotVacuumView.ts`): o robô estacionado na frente da base (a base encostada no alto da célula, junto da parede); na primeira entrada no café do dia, ele sai do lugar da poeira do dia mais longe e volta para a base, deixando um brilho de chão molhado que some; no dia em que foi comprado, não. Arte do PixelLab (assets/_pixellab/robo_aspirador; base na folha pixellab_eletro, toquinha e arranhador na pixellab_pet, no fim; o robô é uma imagem à parte de 80 x 80, `robo_aspirador.png`, desenhada em tamanho real). `item.cat_cave` (Toquinha, 40, cat:rest, os gatos dormem nela) e `item.scratch_pad_cardboard` (Arranhador de papelão, 30, cat:toy, eles sobem para brincar), na aba Pet.

## 173. Consulta de entrada e castração (base da CED) (nov/2026)
Pedido: implementar a castração dos gatos abrigados de forma genérica e em dados, como base do futuro CED (captura, esterilização e devolução), sem implementar a CED agora. Regras dela: o primeiro gato (o Botinhas) já chega castrado; os outros sorteiam; todo gato abrigado vai direto à consulta de entrada (testes de doenças transmissíveis antes de conhecer os outros); consulta paga, com desconto de amiga a partir da 5ª; na consulta, o gato inteiro e com idade fica internado e, de manhã, a Fernanda traz ao cercadinho; consulta + castração com tudo incluso (materiais só na CED); cercadinho para até 4 gatos; 3 dias isolado e remédio por 5 dias; caixinha de transporte com a silhueta de um gato entre o café e a clínica; latinha Recovery dada direto no cercadinho; sem caixa de areia (fraldas descartáveis).
Decisão: núcleo puro em três peças. `src/core/repro.ts`: estado reprodutivo (intact/neutered, com espaço para outros), sexo, idade em meses (1 mês a cada `daysPerMonth` dias), peso pela idade, marca na orelha (sempre castrado; reservada para a CED), origem (shelter; colony só o tipo) e o que a jogadora sabe (`known`: unknown até o exame ou a marca). Sorteio na criação, com semente pelo id do gato, por condição > modelo da chegada > padrão (chegada pode fixar com `repro.neutered`); gatos fixos com `repro` em `cats.json`. `src/core/clinic.ts`: procedimento genérico (`procedures`: requisitos de idade, peso e saúde, preço, cirurgias por dia, dias de cercadinho e de remédio, latinhas, complicação, `costSource` cafe/crowdfund, efeitos), leitos de internação (9), desconto, orçamento, testes (sempre negativos por ora) e o gancho da CED (`dischargeChoice`, com as falas em `vet_text.json: ced`). `src/core/clinicFlow.ts`: o caminho do gato (intake -> consulta -> ward -> isolation -> com os outros), o cercadinho (vagas por ordem de chegada; sem vaga, a caixinha num canto), a latinha, a manhã (a Fernanda traz, com o remédio e as latinhas; chance pequena de complicação, e outra por dia sem comer; resolve com uma ida à clínica, grátis), efeitos do castrado (confiança um nível mais fácil, remédio escondido com mais tempo) e a adoção (só depois de castrado e confirmado; novo demais: aguarda a idade, com o dia). O remédio do pós-cirurgia é o mesmo da doença (`care.ts: activeTreatment`). Isolados e internados não comem no pote, não passam nem pegam doença; internado conta como alimentado. Save v36 (`state.clinic` e os campos do gato; saves antigos ganham o estado reprodutivo ao carregar, sem consulta pendente; quem nunca foi examinado pode fazer a consulta de entrada a qualquer hora). Dados: `data/clinic.json` (números marcados `_validar`, para revisar com um veterinário) e `data/vet_text.json` (todas as falas da Fernanda). Interface: o balcão da clínica (`ConsultPanel`) cobre a consulta de doença, a de entrada, a ficha (castrar, deixar até amanhã, levar), o pontinho e a busca; o café desenha o cercadinho com a cerca da frente por cima dos gatos; a ficha "Meus gatos" mostra castrado, não castrado ou "não sei ainda", o cercadinho, o remédio e a adoção. Debug (F9): linha Castração.
Consequência: a CED entra trocando dados e ligando os ganchos (origem colony, marca na orelha ao devolver, `costSource: crowdfund`, a entrega dos gatos de colônia com `dischargeChoice`). Pendentes: ícone da latinha Recovery (usa o da ração premium) e a Gabi cobrindo o café na ausência (não há ausência no fluxo de agora: a Fernanda traz o gato).
Ajustes (pedido dela, mesmo dia): repouso de 3 dias e remédio de 3 dias (a Fernanda deixa as doses exatas); a ficha da clínica tem só dois botões, sem explicação embaixo (a fala da Fernanda em cima já explica): "Castrar" e "Hoje não! Volto outro dia"; sem castração a fazer agora (já castrado, novo demais), o único botão é "Levar para o café"; sem "deixar até amanhã" na interface (sem motivo; o núcleo guarda `leaveOvernight` para a CED). Fiado da clínica (`clinic.json: credit`): sem dinheiro e sem dívida, a consulta de entrada ou a castração ficam devendo; a dívida é paga junto (retroativa) na próxima castração, e com dívida não há outro fiado (`clinic.ts: payPlan`, `state.clinic.debt`). A latinha Recovery fica na mochila (sem `use`, não vai para a barra; ícone novo `lata_recovery`) e o E no cercadinho alimenta quem está com fome; depois, o E pega o gato. Consulta de doença de quem nunca fez os testes (o Botinhas, doente quando a clínica abre): a Fernanda aproveita e faz FIV, FeLV e o checkup (`clinicFlow.checkup`). Marca na orelha: só o dado e a fala, sem arte.

## 174. Amigo secreto: a entrega pela mochila; luzes da ceia; encomenda posicionar ou guardar (nov/2026)
Pedido: na ceia, dar tempo de escolher o presente na mochila e entregar a quem tirou (sem presente, ela entende); o sorteado mudou no dia (era a Gabi, virou a Dona Neusa); as luzes do salão acesas nesse dia; o presente que ela ganha não aparecia; a encomenda sem opção de guardar na mochila, e o I durante o posicionamento.
Decisão: a ceia em duas partes (`scr.xmas_party` para no passo `secretSanta: give`; o E em quem ela tirou abre a escolha dos presentes de Natal da mochila ou "Não trouxe presente"; outro convidado lembra quem é; depois `scr.xmas_party_end` com a reação, o presente dela e o fim da noite). A troca de pessoa era o botão de debug "Ceia", que sorteava de novo: agora mantém o sorteio do ano. Luzes: da hora da ceia em diante, no Natal, o café usa a cor de `partyLights` (16:30). O item grande no centro usa a miniatura da peça quando o item não tem ícone (o globo de neve do café). Encomenda de móvel: pergunta "posicionar agora / guardar na mochila"; o I posicionando guarda (ou recolhe o móvel) e abre a mochila.

## 175. Sons da rua por estação, música de Natal e fogos (nov/2026)
Pedido: o barulho da rua à noite estava esquisito (grilos o ano todo): cigarras; no dia de Natal, música de Natal na rua; som nos fogos. Uma versão de cada.
Decisão: áudio do PixelLab (38 gerações): cigarras e vento (20 s, em loop), música de Natal (90 s; a ferramenta faz duas, usamos a primeira) e o estouro de fogos (3 s). Sem conversor no PC: WAV nos efeitos e no ambiente, MP3 na música. `scenes` ganhou `overrides` por estação, dia e noite: cigarras nas noites de primavera e verão, vento nas de outono e inverno (cigarra não canta no inverno), música de Natal o dia 25 inteiro na rua. O estouro toca a cada explosão desenhada, com o tom variando. Originais em `assets/_pixellab/10_audio` (a 2ª versão da música fica guardada lá).

## 176. Controles de toque (primeira versão) (nov/2026)
Pedido: jogar no celular.
Decisão: camada de toque própria (`src/game/touch.ts`, `#touch` ao lado do `#ui`, na mesma escala): direcional virtual (8 direções; na borda, corre), botão de ação (E) e atalhos (Esc, P, C, M, I, F), que chamam as mesmas ações das teclas (`onKey` do mundo; ação e pausa dos mini games). Aparece pelo último controle usado (toque mostra; teclado ou mouse esconde) e já começa visível em tela de toque sem mouse (`pointer: coarse`); `?toque` força no PC. Nos mini games, só o direcional e o E (segurar o E conta como segurar a ação). A página não dá zoom nem rola com o dedo. Ainda não: interface maior para telas pequenas, andar tocando no chão, gamepad.

## 177. O quintal não mostra o porão do lado (nov/2026)
Pedido: ao desbloquear o quintal, aparecia um pedaço do porão à esquerda, mas o quintal se alcança pela porta na parede de cima do salão.
Decisão: no mapa do café os cômodos ficam lado a lado (salão, porão, quintal) e a câmera mostrava todos os abertos juntos. O cômodo ganhou `separateView` (o quintal): dentro dele, a câmera mostra só ele e o que está em volta fica escuro (o quintal é mais estreito que a tela); no café, a câmera junta só os vizinhos de verdade (salão e porão, ligados pela escadinha).

## 178. CED etapa A: a vaquinha pelo CatPay (nov/2026)
Pedido: a CED (captura, esterilização e devolução) em etapas, parando em cada uma para ela testar: (A) vaquinha e CatPay, (B) regiões e colônias com o app "Mapa da vila", (C) a campanha com a Fernanda (o mini game Chase, uma rodada por gato) e a Gabi cobrindo o café com salário fixo, (D) o gato escolhido e o item da região. Regras da etapa A: a Fernanda chama a protagonista por telefone e explica a CED (ela sabe da importância de controlar a população, mas não consegue sozinha; faz a mão de obra por conta e precisa de ajuda para arrecadar os materiais da cirurgia e do pós e, no dia, para capturar e trazer os gatos); o app CatPay só aparece a partir daí e, sem vaquinha, mostra "nenhuma vaquinha ativa"; a compra é automática: a Fernanda liga ("meu fornecedor está aguardando o pagamento… você conseguiu o valor todo?" "Consegui!" "Oba!! Vamos conseguir pegar 4 gatinhos na campanha!!"); a primeira campanha fecha o café, então a ligação para a Gabi só conta da campanha.
Decisão: núcleo puro em duas peças. `src/core/crowdfund.ts`: a vaquinha genérica (meta, arrecadado, saldo separado do caixa, itens de destino, prazo opcional, doações com a origem balcão/app/ajuda/caixa, extrato de gastos com "para que foi usado", o teto do caixa). `src/core/ced.ts` (`CedFlow`, a sessão só delega): a chamada da Fernanda (`ced.json: intro.when`, hoje: depois da primeira castração, de dia), a meta (gatos x kit de materiais), a plaquinha do CatPay (`item.catpay_sign`, no balcão; com ela os clientes doam bem mais ao pagar), as doações pelo app mesmo longe do café (cada morador sorteia de manhã se doa e a que horas, pela nota do café e pelos corações com ela), uma doação por pessoa por dia, o anti-travamento (vaquinha parada há dias: a Dona Neusa dá uma força no fim do dia), o caixa dela completando até 30% da meta, e a meta batida: cena do fornecedor -> compra de um kit por gato (no extrato) -> ligação para a Gabi -> `ced.ready` e a flag `ced.campaign_ready` (gancho da etapa C). As cenas da CED esperam a vez (fora de cena exclusiva da história e no salão ou fora do café). Save v37 (`state.ced`; saves antigos com a CED desligada). Dados: `data/ced.json` (números) e `data/ced_text.json` (avisos e as três cenas, pt-BR, à parte para revisão; as cenas entram em `cutscenes` e são validadas com as outras; `{ced:cats}` = gatos da campanha). Interface: app CatPay no celular (`CatPayApp`: cartão com a barra da meta e o saldo, o botão "Completar N do caixa", as doações e o extrato, inclusive da vaquinha encerrada); cada doação vira um aviso, sem pausar o jogo; no balcão, um coraçãozinho rosa com o valor sobe do cliente. Debug (F9): linha CED (começar, doação no balcão, pelo app, ajuda do vizinho, completar a meta).
Consequência: pendentes de arte: a plaquinha do CatPay (usa a placa da clínica), o ícone do app (desenhado por CSS). A Gabi cobrindo o café, a campanha e o mapa vêm nas etapas B e C. Não agora (fase 3): medidor de carinho da vila, receitas com o item da região, horta de catnip.

## 179. O Cosy Cats sai do jogo (nov/2026)
Pedido: tirar tudo o que ainda usava a arte antiga dos gatos (Cosy Cats), já que todos foram refeitos no PixelLab.
Decisão: o que ainda usava as cores antigas trocou pela pelagem nova mais parecida: biscuit -> siames, custard -> creme, domino -> frajola, freckle -> red_point, hazel -> tigrado, marmalade -> ruivo, midnight -> preto, misty -> cinza, patches -> tricolor, pebble -> lynx_point, snowdrop -> branco, toffee -> escaminha. Isso vale para o sorteio dos gatos gerados (`cat_profiles.json`: as 12 pelagens novas; o lynx point fica só com a Tekinha), os gatos do abrigo (`adoption.json`), as duas chegadas com cor fixa e a cor reserva dos mini games. As 12 folhas antigas saíram de `cat_sprites.json` (não carregam mais) e dos créditos. Save v38: gato gerado com cor antiga ganha a nova pela mesma tabela. O concurso de fantasia foi conferido: as peças continuam no lugar na arte nova.
Consequência: os PNGs antigos (`public/assets/characters/cats/cat_biscuit.png` e os outros 11) podem ser apagados depois que o main tiver esta mudança (a pasta de assets é compartilhada entre o checkout do main e os worktrees).

## 180. Itens pequenos na mesma caixa do correio (nov/2026)
Pedido: o Market limitava a 3 caixas, mas vários itens (principalmente os pequenos) podem vir na mesma caixa; ao abrir, os itens saem um por um para posicionar.
Decisão: ao confirmar o pedido, os itens são empacotados em caixas de `delivery.json: box.capacity` (4) espaços: item que não é móvel ou móvel de 1 tile ocupa 1, móvel maior ocupa a área da peça em tiles, e o que passa da caixa vai sozinho (o maior primeiro, cada um na primeira caixa onde cabe). O limite `maxPending` (3) passa a contar caixas. A entrega guarda a caixa (`deliveries[].box`, opcional: sem ela, a caixa é só dela; saves antigos continuam iguais). Abrir a caixa tira tudo para a mochila (um aviso só com o que veio); com móveis, a pergunta é uma só e, posicionando, eles saem um depois do outro (Esc para; o resto fica na mochila).

## 181. Vasos pequenos no balcão (nov/2026)
Pedido: ao tentar pôr um vaso no balcão, o jogo dizia que já tinha algo ali.
Decisão: os vasos eram móveis só de chão (a célula do balcão contava como ocupada). Os vasos pequenos (1 tile: vaso de planta, de flores, de folhagem, suculenta, tulipas, lavanda, poinsétia e lírio-da-paz) ganharam `placeOn: bar` + `orFloor`: numa célula de balcão ficam em cima dele, no chão ficam no chão (como a caneca natalina). As trocas da Assistência aceitam itens assim, desde que o grupo inteiro vá no mesmo lugar. Junto: o apoio passa a aceitar um item em cada célula da fileira de cima da peça (`hostTopCells`), para móveis largos no futuro; o que está em cima vai junto ao mover ou guardar (`itemsOnTop`, `session.hostUnder`).

## 182. Peças pequenas no chão ou em superfícies; porta escondida não bloqueia (nov/2026)
Pedidos: a prateleira não ia na parede ("fica na frente da passagem", mas não havia porta à vista) e o vaso não ia em cima do balcão. Todos os itens pequenos (vasos e decorações de mesa) podem ficar tanto no chão quanto em superfícies.
Amplia a 181 (que punha os vasos só no balcão e contava a fileira de cima dos apoios largos).
Decisão: tag `surface` nos apoios (balcões, mesa redonda, mesa do jardim, cômoda, escrivaninha, criados-mudos, baú, mesinha lateral), com `topLift` (quanto o que vai em cima sobe; os balcões usam `world.counterLift`). Os 25 itens pequenos (vasos e plantas de 1 célula, enfeites de mesa, expositores, enfeites pequenos de Natal, plaquinha do CatPay e globo do café) têm `placeOn: "surface"` e `orFloor`. Os apoios de mais de uma célula aceitam uma peça por célula (`footprintOf` em placement.ts; elas vão junto ao mover). Mesa de cliente com algo em cima não serve de lugar sentado. A cafeteira e os equipamentos seguem com `placeOn: "bar"` (só balcão). Upgrade aceita grupos de peças pequenas com a mesma regra. Porta escondida não bloqueia a posição; ao descobrir o cômodo, o que estiver nas células da porta vai para a mochila (evento `door.cleared`, aviso).

## 183. Mudar de lugar: escolher o móvel quando há mais de um perto (nov/2026)
Pedido: o globo estava num balcão; ao mover, foi o balcão inteiro para cima do tapete; de volta, o globo ficou preso no tapete. Perto de vários móveis, não dava para saber qual o F ia pegar.
Decisão: (1) só conta como "em cima" de um móvel o item que pode ir nele (a tag do apoio, ex.: `surface`): um vaso ou globo no chão por cima do tapete não fica preso ao tapete (`ridersOf` confere a tag; antes, qualquer peça pequena numa célula do tapete ia junto com ele). Saves com o globo "preso" voltam ao normal sozinhos. (2) F com mais de um móvel perto (ou botão direito numa célula com mais de uma peça) entra no modo escolher: cada peça conta separada (o globo, o balcão com o globo, o tapete embaixo; `session.placedAllAt`), a da frente primeiro. O escolhido fica dourado, pisca e ganha uma seta em cima; F passa para o próximo, E/Enter/clique escolhe, Esc cancela. Com um móvel só, vai direto para o fantasma. O Shift + botão direito saiu (a escolha substitui).

## 184. Mover móvel no celular; rachadura embaixo do tapete (nov/2026)
Pedidos: o esquema do F (escolher o móvel) não funcionava no celular; o tapete precisa ficar por cima das rachaduras do chão.
Decisão: no toque, os botões mudam de nome conforme o momento (`touch.setLabel`): escolhendo, **Mover** vira "Próximo" e **E** vira "OK"; com o móvel na mão, **Mover** vira "Soltar". O direcional leva o fantasma uma célula por passo (220 ms segurando) e, escolhendo, passa de um móvel para o outro. A dica do rodapé tem textos de toque (`ui_text.touchHints`), trocados quando muda o controle. A sujeira de reforma do piso (tag `repair`: as rachaduras) fica embaixo dos móveis de piso (`DEPTH.floorCrack`); a sujeira de varrer continua por cima.

## 185. Roupinhas do concurso de fantasia no PixelLab (nov/2026)
Pedido: gerar as peças do concurso de fantasia no PixelLab, usando a peça pixelada (por código) como âncora de tamanho e outra imagem como estilo; uma opção de cada, sem variações.
Decisão: 14 peças com `edit_image_pro_flash` (método reference, 5 gerações cada, 70 no total): a fonte é a peça por código já no tamanho final sobre o gato novo (`assets/_pixellab/fantasia/ancoras`, 64x64) e a referência de estilo é o ícone da escova (o mesmo da latinha Recovery). A golinha rosa e a capa azul saem da branca e da lilás por troca de cor no `npm run pixellab`, que também recorta cada peça no contorno e grava em `public/assets/minigames/costume/<id>.png`. O concurso carrega esses arquivos (desenhados em meia escala, como toda a arte de 64 px); sem o arquivo, a peça volta a ser desenhada por código com a escala do lugar (`costume.json: slots.scale`).

## 186. O pacote Cat Cafe e o mercado antigo saem do jogo (nov/2026)
Pedido: apagar o que sobrava da arte antiga sem uso.
Decisão: os 14 tiles da folha do café que ainda vinham do pacote Cat Cafe (leckie1989: cafeteira, bolos, latte e outros, sem mapa, item ou código que os use) saíram de `data/tiles.csv` e `data/tiles.meta.json`; as 32 peças do mercado antigo em 32 px que a arte do PixelLab não trocou (e nenhum mapa usava) saíram de `data/tilesets/mercado_interior_tileset.json` e das exceções em `data/tilesets.json`. Sem tiles, as folhas `cafe` (`tile_cafe_worn.png`) e `market` (`tile_market.png`) saem do catálogo sozinhas e o jogo não as baixa mais. O CSV continua dando nome, tamanho e colisão aos tiles que a arte do PixelLab troca (`replaces`). Créditos sem o pacote.
Consequência: os PNGs `public/assets/interiors/cafe/tile_cafe_worn.png` e `public/assets/interiors/market/tile_market.png` podem ser apagados depois que o main tiver esta mudança (pasta de assets compartilhada).

## 187. Folhas do vento, patê, cadeado, lençol e pegadas no PixelLab; folhas por estação (nov/2026)
Pedido: gerar arte para o que ainda era desenhado por código ou estava em 32 px: folhas caindo (bem pequenas), pegadas na neve, bolinha de patê, lençol sobre o móvel do porão e o cadeado; uma imagem de cada. Depois: folhas verdes (primavera e verão), rosas (primavera) e laranjas (outono).
Decisão: 5 peças com `edit_image_pro_flash` sobre a imagem atual no tamanho final (âncoras em `assets/_pixellab/lote_pecas6/ancoras`; telas de 32 no mínimo), 25 gerações. Folha e patê vão recortados para `public/assets/fx/weather_leaf.png` e `public/assets/minigames/pill/paste.png` (meia escala, como toda a arte de 64 px; sem o arquivo, o desenho por código volta). Lençol (2x1), cadeado e pegadas entram no fim da folha `pixellab_provisorios` trocando a imagem pelo nome; as folhas antigas de 32 px que só eles usavam (`dirt`, `placeholders`, `street_props` de inverno) saem do catálogo sozinhas. O tapete por código da varinha não foi gerado: o minigame já usa o tapete do café. As pegadas (`prop_pegadas`) não estão em nenhum mapa. Folhas por estação: `weatherFx.seasonColors` (data/seasons.json) troca as cores do vento por estação (a folha é clara e o jogo pinta); o vento passa a sair também na primavera e no verão (peso 2).
Ajuste (pedido dela, mesmo dia): o lençol foi refeito do zero, sem a imagem antiga como âncora (`create_image_pro_flash`, 128x64, 6 gerações, estilo da poeira do café): uma poltrona velha coberta com lençol empoeirado (`lote_pecas6/lencol_poltrona.png`).

## 188. Poltronas do salão, enfeites de Halloween e o lençol jogado no chão (nov/2026)
Pedido: poltronas para o salão (4 modelos), aproveitar as gerações para enfeites de Halloween que só aparecem no outono (mesma dinâmica do Natal; servem de presente) e o lençol do porão jogado no chão.
Decisão: 16 imagens com `create_image_pro_flash` (1 por peça, 82 gerações; `assets/_pixellab/lote_halloween`), com a poltrona do quartinho e os enfeites de Natal como estilo. Poltronas (`item.armchair_mint`, `_pink`, `_lilac`, `_cream`, 1x1): ela senta para descansar como no sofá (`daynight.json: restore.seat.tiles`). Halloween (`item.hw_*`, tag `halloween`, `seasons: ["autumn"]`): abóbora, trio de abóboras, espantalho (1x2), guirlanda, bandeirinhas de morcego e teia (parede); fantasminha, caldeirão de doces, lanterna e chapéu de bruxa vão no balcão ou no chão e têm a tag `halloween_gift`. Market: aba Halloween (sazonal, só no outono), com Enfeites e Presentes de Halloween. Caixas de enfeites: `festive.box` virou `festive.boxes` (Natal no inverno, Halloween no outono); os guardados das duas continuam em `state.xmasBox` (a tag do item diz a caixa; o save não muda), e cada caixa só tira os seus. Ícone novo `caixa_halloween`. O lençol do porão (`dirt_lencol_sobre_movel`, mesmo id) agora é um lençol embolado no chão.
Consequência: os presentes de Halloween ainda não têm onde ser dados (só o amigo secreto de Natal troca presentes).

## 189. Comidas da Semana do Halloween (nov/2026)
Pedido: comidas de Halloween como o panetone do Natal, que vão para balcões e mesas e são comidas pelos NPCs no evento de Halloween.
Decisão: 6 ícones no PixelLab (`create_image_pro_flash` 64x64, ícones do panetone como estilo, 30 gerações; `assets/_pixellab/comidas_halloween`). Receitas da Semana do Halloween (outono, 24 a 30, `window`), destrancadas com o selo "Cardápio da estação" como as de Natal, todas na vitrine: bolo de abóbora (inteiro rende 6 fatias, `recipe.pumpkin_cake_slice`), cookies de fantasminha, cupcake de teia e doce de abóbora (`recipe.pumpkin_coconut_sweet`; o coco não entra nos ingredientes, que não têm coco). A maçã do amor tem ícone, mas ainda não tem receita (falta o ingrediente maçã). Comida na mesa e os NPCs comendo vêm com o evento.

## 190. Noite das Abóboras, etapa 1: a festa da Dona Neusa (nov/2026)
Pedido: um evento de Halloween próprio, no último dia do outono (dia 30): a Dona Neusa convida; ela tira um amigo para dar um presente de Halloween; as comidas de Halloween vão para balcões e mesas e os NPCs comem na festa; depois, o desfile de fantasias dos gatos (etapas 2 e 3). Também: maçã e coco como ingredientes (verão e outono).
Decisão: núcleo em `src/core/halloween.ts` (como o amigo secreto: convite na Semana do Halloween, de inviteDay até a véspera, com ela no salão; o café fecha em closeAt; a festa em partyAt, com as luzes do café acesas). Na festa, o passo de roteiro `halloween: feast` faz cada convidado comer uma comida de Halloween posta nos balcões e mesas (as superfícies do atendimento): o favorito (`friends[].food`) vale mais corações; o prato vira louça suja e o bolo inteiro perde uma fatia; sem comida, ninguém fica bravo. Depois `halloween: give`: E em quem ela tirou abre a escolha do presente da mochila (tag `halloween_gift`; sem presente, "doces ou travessuras" e a turma ri). Perdeu a festa: sem castigo. Save v39 (`state.halloween`). Dados: `festive.json: halloween` (amigos com presente e doce favoritos), roteiros `scr.hw_*`, falas `dlg.hw_*`, condição `halloweenGuest`, marcadores `{halloween:name|hint|foods}`. Debug (F9): "Convite Halloween" e "Festa Halloween". Ingredientes novos `item.apple` e `item.coconut` (verão e outono, no mercado); a maçã do amor entra na Semana do Halloween e o doce de abóbora passa a levar coco.

## 191. Água de coco e torta de maçã (verão e outono) (nov/2026)
Pedido: com a maçã e o coco no verão e no outono, a água de coco e a torta de maçã.
Decisão: 3 ícones no PixelLab (`create_image_pro_flash` 64x64, 15 gerações; o chá gelado e a torta de morango como estilo; `assets/_pixellab/comidas_halloween`). `recipe.coconut_water` (copo, gelada, no liquidificador) e `recipe.apple_pie_slice` (a torta inteira rende 6 fatias, vitrine), no verão e no outono, destrancadas no selo Cardápio da estação. As 10 roupas de Halloween dos gatos (50 gerações, `assets/_pixellab/fantasia_halloween`) já estão geradas e entram com o concurso de Halloween (etapa 2).

## 192. Enfeite fora de época sempre vai para a caixa (nov/2026)
Pedido: os enfeites de Natal não foram para a caixa (ela pulou pelo debug direto para o Halloween).
Decisão: a caixa só enchia na virada da estação (o fim de dia normal); os pulos do debug e saves carregados em outra estação passavam por cima. Agora `packOutOfSeason` guarda na caixa todo enfeite fora da estação dele (Natal fora do inverno, Halloween fora do outono), posicionado ou na mochila: no amanhecer, ao carregar o jogo e depois dos pulos do debug. Na estação da caixa, nada sai do lugar.

## 193. A festa continua até ela sair pela porta; controles de toque somem com janelas (nov/2026)
Pedidos: deixar um tempo da festa com as pessoas lá para interagir, e só encerrar quando ela for sair pela porta, com uma pergunta; no celular, os controles não devem aparecer na Home nem por cima do mercado, do cardápio e do celular.
Decisão: a ceia de Natal e a Noite das Abóboras deixam de acabar sozinhas depois da troca. O `partyEndScript` agora é só a reação (e o presente dela) e uma fala de "a festa continua"; a despedida foi para `partyCloseScript` (`scr.xmas_party_close`, `scr.hw_party_close`), sem pular a hora (`setTime` saiu: o relógio anda enquanto ela conversa). A sessão guarda a festa em andamento (`festivePartyOn`, fora do save; acaba com o dia). E num convidado mostra a próxima fala de `partyChat` (em ordem, voltando ao começo; dica "Conversar"); na hora do presente, os outros convidados também conversam. Na porta da rua (`world.goHomeDoors`), com festa, ela pergunta antes de tudo (antes até da cena da porta): "Encerrar a festa" roda o `partyCloseScript` (os convidados vão embora e ela fica no salão); "Ficar mais um pouco" não muda nada. Sem ter entregado o presente, a pergunta avisa (encerrar conta como não ter ido à troca). Toque: `touch.setHidden` esconde os controles na Home (começam escondidos), na pausa e com mercado, cardápio, celular ou mochila abertos; nos mini games eles voltam.

## 194. Robô aspirador mostra o robô no Market; debug com listas (nov/2026)
Pedidos: o Market mostrava a base do robô (uma caixinha) em vez do robô; no debug, os mini games eram 39 botões (jogo x dificuldade) e não havia como ir para outra estação.
Decisão: `iconImage` num móvel passa a valer também para a miniatura da interface (`itemThumbHtml`): o robô aspirador usa a imagem do próprio robô (a mesma que anda pelo café); no café continua a base. No painel de debug, os mini games viraram duas listas (jogo e dificuldade) e um botão **jogar**; e uma lista de estações com "ir para a estação" (`session.debugGoToSeason`: dia 1 da estação, sempre para a frente, pela virada de dia normal).

## 195. Debug: atalhos com os pré-requisitos, a inauguração e o painel em grupos (nov/2026)
Pedido: os atalhos de evento do debug não funcionavam sem os pré-requisitos (a feira pede 9 gatos e o quintal); faltava um atalho para a inauguração; o painel estava bagunçado.
Decisão: `session.debugSatisfy(condição)` deixa uma condição dos dados verdadeira (gatos sorteados com nome único e já com a turma, marcos e há quantos dias, cômodos abertos ou reformados, flags, mapas, dinheiro, selos, reforma, itens recebidos, estação); o que depende de onde ela está ou da hora fica com o atalho. Os eventos do quintal cumprem o `when`, a reputação mínima e reformam o cômodo onde ficam as atividades; Natal, Ano Novo e Halloween deixam a turma toda conhecida. `debugReachBeat` chega num marco com tudo o que ele pede (a inauguração: reforma, placa e primavera, e a cena). O painel virou grupos que abrem e fecham (lembrados), com listas de seleção: "Ir para" (todos os eventos e a inauguração), Tempo e clima, História, Gatos (o escolhido vale para Castração e Mini games), Castração, Chegadas, CED, Mini games, Dinheiro e reputação, Ferramentas. Os botões de evento recarregam o mapa antes de começar (a fala da ideia do evento sumia).

## 196. Market: cômodos dentro do Decor; abas da estação por último (nov/2026)
Pedido: a aba Cômodos vira subcategoria do Decor (Decoração, Cozinha, Quarto, Quintal, Outros); as abas especiais de Natal e Halloween ficam sempre por último.
Decisão: `ui_text.json: market.tabs` na ordem Pet, Móveis, Eletro, Decor, Assistência, Construção, Halloween, Natal; os grupos de área (`area:*`) entraram na aba Decor. Cada item aparece numa aba só (o primeiro grupo que bate); as abas da estação têm a vez primeiro nessa escolha (`MarketApp`), senão os enfeites, que também são "decor", iam para o Decor e a aba da estação sumia. A fala do Tião aponta para a aba Decor.

## 197. Robô aspirador e NPCs das cenas desviam (nov/2026)
Pedido: o robô aspirador não pode atravessar os móveis; nas cenas, os personagens dão a volta em quem estiver no caminho; e se travar entre um obstáculo e um personagem?
Decisão: o robô volta para a base pelas células livres (`findPath` da grade de colisão, de esquina em esquina). Nas cenas, `npcWalk` anda pelas células livres desviando dos móveis, da personagem e dos outros NPCs. Se ela é o que tapa a passagem (ou está no destino), ela dá um passo para o lado (uma célula livre fora do caminho) e ele passa; só sem nenhuma saída o NPC anda direto, para a cena nunca travar. Na lista de doces do convite de Halloween, quem convida fala de si em primeira pessoa (`foodHintSelf`).

## 198. Caixas do correio: carregar, soltar onde quiser e abrir quando quiser (nov/2026)
Pedido: ao entrar, as caixas caíam sozinhas no chão do salão e só dava para abrir ali; para levar ao jardim era item por item. Ela quer entrar com a caixa, soltar onde quiser, pegar e carregar de novo, sem abrir na hora.
Decisão: entrar no café não solta mais as caixas (continuam nos braços, `stage: carried`). `dropParcel(célula)` solta uma caixa numa célula livre do café (salão, porão ou quintal; uma por célula; fora do café, não): ela fica fechada no chão com a célula guardada (`deliveries[].at`, save v40; as antigas ficam no canto de sempre). E perto de uma caixa no chão abre a escolha Abrir (`unpackParcel(caixa)`: como antes, os móveis saem um depois do outro para posicionar ali), Carregar (`carryParcel`: volta para os braços, fechada) ou Deixar. Dicas: "Soltar a caixa aqui" na frente dela e "Caixa: abrir ou carregar" em cima da caixa. A caixa no chão não bloqueia a passagem.

## 199. Meus gatos: tocar no gato mostra onde ele está (nov/2026)
Pedido: com muitos gatos, dois da mesma pelagem confundem; no app Meus gatos, tocar no gato destaca ele na cena com um balão com o nome por uns 5 s.
Decisão: o cartão do gato no app é clicável: fecha o celular (ele cobre metade da tela) e a cena mostra um balão creme com borda rosa e a pontinha para o gato, acima da luz do dia, acompanhando ele por 5 s (`CAT_LABEL_MS`). Gato fora da vista (clínica, outro mapa): aviso "{nome} não está à vista agora". Correção junto: o clique no app subia até o próprio celular (que guarda o app aberto em data-app) e era lido como abrir o app de novo.

## 200. Selos e desbloqueios numa tela no centro (nov/2026)
Pedido: os selos (conquistas e desbloqueios) apareciam como aviso de texto; quer uma tela cheia, no centro, com um retângulo para cada item liberado e o motivo (o marco).
Decisão: `GameUi.showUnlocks` (no mesmo esquema da revelação de item: o jogo pausa; Espaço, Enter, Esc ou "Oba!" fecha). Cada selo vira um grupo com o nome, o motivo ("Clientes atendidos: 50"; sequência: "7 dias seguidos") e um retângulo por recompensa (ícone, nome e o tipo: Nova receita, Novo no Market, Novo cômodo, Novo evento, Presente). As receitas que um selo destranca sem estar na lista dele (as da estação) entram no grupo do selo; as destrancadas sem selo na tela, num grupo "No caderno de receitas". O que acontece no mesmo momento (até 1,5 s) entra numa tela só, e ela espera falas, cenas e janelas fecharem.

## 201. Volta da castração: cena da Fernanda e a caixinha de transporte (nov/2026)
Pedido: a devolução do gato operado acontecia com ela ainda na rua (de manhã); deve ser dentro do café, com a Fernanda ao lado da caixa de transporte, e depois ela vai embora. Sem cercadinho, o gato fica na caixinha: E carrega a caixinha (continua caixinha) e ele só sai dela no cercadinho; com cercadinho, a Fernanda já devolve lá (com a fala de quem tem cercadinho). Quando ele se recupera, amanhece com os outros (como antes).
Decisão: o núcleo continua devolvendo de manhã (`clinicFlow.morning`); a cena (`WorldScene.vetDeliveryScene`) espera ela entrar no café: a NPC de `clinic.vet` aparece numa célula livre ao lado da caixinha (ou do cercadinho), fala no balão de fala e sai andando pela porta (`walkOutAndLeave`). As outras falas da Fernanda sobre o café (saída do cercadinho, complicação) também esperam ela entrar. Sem vaga, o estágio `isolation` ganha `boxed: true` (opcional; o save só guarda se for true): `penAssignments` deixa o gato na caixinha mesmo com cercadinho comprado, e só `releaseIntoPen` (com a caixinha no colo, perto do cercadinho com vaga) tira o `boxed`. A caixinha que ela põe no chão fica onde ela deixou (a cena guarda; ao recarregar, volta para um canto livre). As falas de personagens sempre no balão de fala (não em aviso), e o balão fica por cima de tudo do jogo (só os menus por cima dele).

## 202. Feira passo a passo, céu do quintal por estação e Fungadinha isolada (nov/2026)
Pedido: a feira não deixava claro onde começar e a mesa de adoção "aparecia" sem aviso; o match deve ter só os gatos do café; a feira só com todos castrados e saudáveis; o quintal iluminado à noite, com um céu para cada estação, de dia e de noite; e gatos com doença transmissível (tipo gripe) isolados durante o tratamento.
Decisão: setinha pulando em cima do passo da vez da feira (os pontos com marcador) e o evento `festival.progress` (step `activity`) depois de cada atividade, para a cena redesenhar (antes, a mesa ficava invisível). O match da feira (`setupMatch` com `onlyFixed`) usa só os gatos do café escolhidos na montagem (sem ninguém escolhido, todos os adotáveis); quem dá match bom sai dos abrigados. Condição nova `catsReady` (todos castrados, e ela sabe, e sem doença) no `when` da feira. Decoração da feira em cima de um móvel dela vai para a célula livre do lado (antes quebrava o mapa e travava o jogo). Lâmpadas: `daynight.json: lightTiles` e `lightsOn` (src/core/lights.ts). Céu: `seasons.json: tileVariants` (a arte da estação, e de noite a partir de `nightFrom`), 7 imagens novas no PixelLab (`pro flash` em 192x128, 6 gerações cada). Doença: `diseases[].contagious` (só a Fungadinha da Neve): só ela contagia, e em tratamento também (`contagion.onlyUntreated: false`); isolar é escolha dela: soltar no cercadinho, ou no aviso "Colocar no cercadinho" (com vaga) ou "Deixar na caixinha" (`CatState.quarantine`, opcional no save, sai quando sara); "Soltar mesmo assim" deixa com a turma e pode passar. O remédio também vai pela caixinha.

## 203. Corações: tigela não dá mais um coração inteiro; cuidado conta; descuido tira (nov/2026)
Pedido: encher a tigela dava 1 coração por dia (10 dias e qualquer gato chegava ao máximo), enquanto cuidar do gato não contava e nada tirava afeto.
Decisão: `relationships.json`: `feedPoints` 30 (tigela que ela encheu ou pote automático, que agora dá o mesmo afeto; a latinha do cercadinho não conta), `careGamePoints` { ok: 10, great: 20 } nos mini games de cuidado (escova, varinha, remédio; falhar não dá), `neglect` { days: 2, hearts: 1 }: com a saúde, a alegria ou a higiene em zero por 2 dias seguidos (contagem em `CatState.neglectDays`, opcional no save), o gato perde 1 coração e aparece um aviso; fora do zero, a contagem zera.

## 204. HUD enxuto no começo; a sujeira perto dela não fica escondida (nov/2026)
Pedidos: no celular, o HUD e o balão cobrem a sujeira da parede de cima; e no começo do jogo os quadros do canto superior direito não são necessários.
Decisão: a sujeira até 3 células dela (a varrida alcança 2) deixa transparentes o balão, o dinheiro, a reputação, a energia e o clima que estiverem por cima (a mesma regra de quando ela ou o mouse passam embaixo). Reputação e clima só aparecem com a condição de `world.hud` (`business: soft_open`: quando o café começa a atender); os quadros da coluna sobem sem deixar buraco (`layoutHudStack`). Data, hora, moedas e energia ficam desde o início (a faxina gasta energia; a reforma usa moedas).

## 205. Sujeira primeiro, na direção em que ela olha (nov/2026)
Pedido: não dava para limpar a teia do canto de cima porque o toque abria a despensa (o armário do lado); a sujeira vem primeiro, sempre na direção em que a personagem está.
Decisão: com a vassoura na mão, a sujeira à frente dela (na direção do olhar, até o alcance da vassoura; olhando para cima, a parede de cima) é a primeira coisa do E (`dirtAhead`, antes do Tião, da festa, das caixas, dos gatos e do atendimento) e a dica do E aponta para ela. Tocar ou clicar exatamente numa sujeira que a vassoura limpa varre antes de tentar interagir com o que está perto. O quadro do HUD que fica transparente sobre a sujeira deixa o toque passar (`pointer-events: none`), para tocar na teia embaixo do balão.

## 206. Feira: só gatos castrados na lista (nov/2026)
Pedido: na montagem da feira, mostrar só os gatos castrados.
Decisão: os gatos do café entram na feira (montagem e mesa de adoção) só com a castração confirmada (`repro.known: neutered`), além de fora do cercadinho/clínica como antes; sem registro de castração (gato gerado pelo debug, save antigo), não entram. Os gatos que foram para o abrigo da vila (café cheio) continuam entrando: o abrigo castra antes da feira.

## 207. O abrigo é o café: sem "abrigo da vila" (nov/2026)
Pedido: não existe abrigo fora do café; com o café cheio, só chega o próximo gato quando houver vaga; o mini game de adoção usa só os gatos do café.
Decisão: com o café cheio, nenhuma chegada começa (a fila espera abrir vaga, pela adoção na feira); `whenFull` ficou sem efeito. A chegada aceita sempre põe o gato no café (os filhotes de uma ninhada entram juntos, mesmo passando da vaga). Sem provisório: o de saves antigos fica de vez na virada do dia, e quem estava no "abrigo da vila" (`arrivals.shelterPool`) volta para o café ao carregar (`absorbShelterPool`; a lista fica vazia). Na feira (montagem e mesa de adoção) só os gatos castrados do café; sem nenhum, a montagem e a mesa avisam (`no_fair_cats`) em vez de abrir com gatos de fora. A lista fixa de `adoption.json` fica só para o debug. Debug "gerar gato" põe no café, sem provisório.

## 208. Feira só começa com gato que possa ir (nov/2026)
Pedido: checar os gatos castrados já na hora de montar a feira, para não chegar no dia sem gatos.
Decisão: condição `fairCats: { gte }` (gatos do café castrados com a castração confirmada, sem doença, fora do cercadinho/clínica e fora os da história; `session.fairCatIds`, a mesma lista da montagem e da mesa). As duas feiras pedem pelo menos 1 no gatilho (`when`): a Feira de adoção (que já pedia `catsReady`) e o Dia do Gato (que não checava nada e podia chegar sem gatos). Sem gato apto, o evento não começa (o Dia do Gato pode começar mais tarde na janela da ideia, se um gato ficar apto). No dia, se ninguém puder ir, a montagem e a mesa avisam (`no_fair_cats`). O atalho do debug cumpre a condição (castra os primeiros gatos do café e, num jogo novo, gera os que faltam).

## 209. Tião ali: sem ligação; uma obra por vez (nov/2026)
Pedido: quando o Tião termina e pergunta se ela quer outro serviço, o "sim" abria a ligação, sem sentido com ele ali; ir direto para a escolha; pelo celular, a ligação continua; não deixar pedir obra com outra em andamento.
Decisão: o "sim" abre o Market na Construção marcando aquela aberta do celular (`GameUi.openConstruction(true)`, contada por `NewsPanel.opens`): a obra escolhida nela vai direto para o orçamento do Tião (`askQuote`), sem a cena da ligação, inclusive a troca de acabamento (que fecha o celular para escolher a área). Abrindo o celular de novo, é ligação. Idempotência: o núcleo já recusa (`busy`) qualquer pedido com obra marcada/em andamento ou orçamento aberto (`quoteBlocker`); o teste cobre o pedido repetido com o orçamento aberto (uma ligação só).

## 210. Forno a lenha separado da pérgola (nov/2026)
Pedido: a pérgola com forno estava encavalada (as colunas por cima do forno); separar.
Decisão: `item.yard_wood_oven` (Forno a lenha, 2x2, quintal reformado) usa a arte do forno de pedra que já existia (`yard_bancada_forno_pedra`). A `item.yard_pergola_oven` fica `deprecated` (some do Market; quem já posicionou continua com ela). A pérgola coberta nova foi cancelada (as gerações não ficaram com a vista do jogo).

## 211. Jacque, a vizinha gateira, e os passeios na rua (nov/2026)
Pedido: NPC Jacque (cabelo preto cacheado na altura do ombro, óculos de armação grossa, pele branca, piercing no septo, roupas pretas com estampa de gato), com 6 gatos (Sabrina e Cacau pretinhas, Branquinho branco, Jojo frajola, Amora tigrada, Feijão siamês); vizinha da rua; alguns gatos passeiam com ela; aparece mais para a frente no jogo; diz que é gateira e que acabou de se mudar.
Decisão: arte no PixelLab (34 gerações: base v3 128, caminhada skeleton-v3 nas 4 direções, acenar, segurando, retrato; o piercing que a IA pôs na boca foi corrigido à mão nas rotações e nos quadros; ver assets/_pixellab/personagens/jacque). `npc.jacque` (kit completo, `npm run npcs`). Primeira aparição: marco `story.jacque_meet` (depois da inauguração, no dia da Feira de adoção, com ela no café, 10h às 17h): bate na porta, se apresenta (`dlg.jacque_meet`) e marca `met.jacque`; condição nova `festivalToday`. Depois: passeios de vizinhos (`data/npcs.json: walks`, `neighborWalks.ts`): metade dos dias, 16:30 às 18:30, de uma ponta da rua à outra com 1 ou 2 gatos (seguem o rastro dela, `WalkFollowers`, pelagens que já existem; não são gatos do café); E: ela para, vira e conta uma coisa dos gatos; a primeira conversa do dia dá 10 pontos de coração. O passeio serve para outros vizinhos no futuro (só dados). Depois (mesmo dia): a conversa sorteia a frase (semente pelo dia e pela conversa, nunca a mesma da vez anterior), com o contexto que ela deu: o Branquinho tem alergia (o olho às vezes não está legal), a Jojo (frajola) é a conversadeira, o Feijão (siamês) é safado e faz xixi no pote de comida, e todos adoram acompanhar a mamãe nas reuniões do trabalho. Frases sobre as pelagens também (o Branquinho "maionese" no sol...). Uma frase por dia (pedido: "se não vai gastar tudo"): `chatOfDay` embaralha a ordem por volta, então todas saem uma vez antes de repetir; E de novo no mesmo dia repete a frase do dia (sem fala de "amanhã tem mais", a pedido) e ela segue andando; passando perto dela (até 3 células), uma vez por passeio, ela para, vira, acena e solta um balãozinho curto (`barks`, com {cat} = um dos gatos do dia; não gasta a frase do dia nem dá coração); corações uma vez por dia.

## 212. Gabi e Dona Neusa também passeiam (nov/2026)
Pedido: fazer o mesmo da Jacque com outros personagens (Gabi, Dona Neusa), para a cidade não ficar vazia; não todos, nem todo dia.
Decisão: só dados nos passeios (`data/npcs.json: walks`): Dona Neusa na rua de manhã (8:30–10:30, chance 1/3, depois de conhecê-la), Gabi na praça no almoço (12:00–14:00, 1/3, depois da visita dela), cada uma com 8 frases (uma por dia) e balõezinhos próprios; os horários não se cruzam com a Jacque (fim da tarde). Novo `companions` (NPCs que vão junto em todo passeio): o Joca segue a Gabi pelo rastro (caminhada dele; parado, sentado), como os gatos da Jacque (`WalkFollowers` aceita NPC). Os textos de `npcs.json` passam por fillNames (podem usar {player} e {g:...}).

## 213. Praça no inverno: pedras de volta, neve só onde assenta, chegada no centro (nov/2026)
Pedido: a neve da praça ficou bugada; ao entrar, chegar no centro virada para baixo; voltar com a porção de pedras (como na fachada da praça).
Decisão: o chão de inverno (`parque_*`) usa o mesmo desenho das outras estações (a praça de pedras e o caminho) com a grama trocada por neve pixel a pixel (`snowyGrass`: verde vira o tile de neve); as pedras ficam limpas. A neve por cima das peças (`snowTop`) só assenta em desenho firme (3 dos 4 pixels de baixo também desenhados) e em trechos quase planos de 4+ colunas, sem os pontinhos sorteados acima do contorno (que viravam espinhos); o canteiro redondo ganhou neve própria (`snowPlanter`): cobre o miolo inteiro (a terra e as flores, num monte arredondado) e deixa só o anel de pedra (os 34 px do `snowTop` viravam um bloco liso com os talos furando). As portas da rua para a praça põem ela em [15, 10], logo abaixo do chafariz, virada para baixo. Depois (pedido: "a entrada da praça tá pela esquerda, quero que seja por baixo"): o caminho de pedras desce da praça calçada até a borda de baixo (colunas 14 a 16); a entrada e a saída são por ali (portas na linha 15, andando para baixo volta à rua); da rua ela chega em [15, 14], virada para cima (de frente para o chafariz). O canteiro da frente saiu (ficava no caminho); fica o de trás do chafariz. Mais árvores no jardim, sem fileira (`scatterTrees` no gerador): posições sorteadas com a semente do mapa, só em grama livre (a área inteira da árvore fora do calçamento e dos caminhos, sem encostar em outra peça); primeiro as maiores onde ainda cabem, depois as jovens (10 a mais: 3 finas e 7 jovens; as médias e grandes já não cabiam).

## 214. Jardim (quintal): sujeira pesada, o susto, árvores removíveis, mudas e gramas (nov/2026)
Pedido: o quintal abre bem sujo (galhos, toras, folhas secas); ela se apavora e liga para o Tião fazer a limpeza pesada (em obra: balão de que vai precisar esperar; nada fica pendente, depois é pela pergunta dele no fim da obra ou pelo Market); remover árvores; comprar mudas de árvore numa seção de plantas no mercado; grama alta e baixa como decoração (vendidas como muda), sem colisão.
Decisão: arte nova do PixelLab (27 gerações, `create_image_pro_flash`, âncora as folhas secas): galhos, tora (2x1), muda, grama alta e a banca de plantas do mercado (folha `pixellab_jardim`); a grama baixa é a alta aparada, por código. Sujeira pesada nova do quintal (galhos, toras, grama alta; só o Tião tira) e mais folhas secas; save com a limpeza pesada já feita marca a sujeira pesada nova como limpa. `rooms.json`: `firstLook` (roteiro da primeira vez que ela entra no cômodo aberto com sujeira pesada; uma vez) = `scr.yard_first_look` (`here`: começa onde ela está, sem esperar o salão), com o passo novo `roomQuote` (a ligação com o orçamento; `busy`/`noMoney`: a fala de quando não dá). As árvores antigas deixaram de ser fixas: `restore.placeItems` põe `item.yard_big_tree` posicionadas quando a reforma termina (save já reformado ganha uma vez, marca `placed.<cômodo>`). Itens com tag `tree`: no Mover, Q (Mochila no celular) pergunta e remove de vez. Mudas: `grows` (dias e o próximo item: muda 3 dias → árvore jovem 4 dias → árvore fina; sobe pela base; sem espaço, espera), `plantedOn` no save; `seasonalTile` (as árvores de praça mudam de cor com a estação também no quintal). Depois (pedido: "o quintal sujo é pra ter árvores espalhadas"): as árvores vêm quando o cômodo ABRE (`placeItems` no cômodo, não na reforma): uma grande, três médias (duas cores, `item.yard_tree_medium`/`_b`), duas finas e três jovens espalhadas, fora da sujeira, do caminho, da entrada e do ponto de trabalho do Tião (save já aberto ou reformado ganha uma vez). No inverno, poças de neve irregulares (por código, `snowPuddle`: a textura da neve do chão numa mancha de borda ondulada; 4 de 1 tile e uma larga) nos pedaços livres de grama dos cômodos com `winterPatches` (o quintal, aberto ou reformado): fora de parede, pedra do caminho, sujeira e peças; sorteio fixo por célula (40%). Banca de plantas no mercado da vila (prateleira `garden`): muda de árvore (15), grama alta (6) e grama baixa (4), só posicionáveis no quintal reformado; as gramas não têm colisão.

## 215. Ponto inflamado: a Fernanda vê na entrega e soma 1 em tudo (nov/2026)
Pedido: ela entregava o gato e já mandava levar de volta à clínica; ela não tem como saber a distância que inflamou, então fala na entrega; a complicação soma +1 em tudo.
Decisão: o sorteio (`complication.chance`) é na entrega; inflamado, a Fernanda conta primeiro (`neuter.inflamed`) e a volta soma `complication.extra` (1) nos dias de cercadinho, nas doses do remédio e nas latinhas de Recovery (a fala da entrega já mostra os números novos). Não há ida à clínica por isso. A complicação por dia sem comer continua como antes.

## 216. Celular: o jogo ocupa a tela e os controles vão para os lados (nov/2026)
Pedido: revisão de UX no celular. Com escala inteira, o jogo ficava em 1x (até um terço da tela preta), os botões tinham 20 a 22 px, os controles cobriam o jogo, os textos falavam de teclas e a mochila passava da tela.
Decisão: com tela de toque (ou `?toque`), a escala é a que cabe, mesmo não inteira; no computador continua inteira. No celular deitado, as faixas dos lados (descontado o entalhe) recebem a barra de itens em pé e o direcional (esquerda) e os atalhos, a tela cheia e o E (direita); faixa estreita, o direcional entra um pouco no jogo. `html.touch-mode` (o último controle foi o toque) deixa alvos maiores (barra 28 px, atalhos 40 x 25, fechar com área maior, perguntas mais altas e sem os números), a dica do rodapé num fundo escuro (vazia no andar e nas falas) e textos sem teclas (`keyless`, `byInput`, `touchText` em `data/ui_text.json`). Mini games: `tutorial.touchLines`; na montagem da feira, tocar de novo na peça escolhida tira (sem botão direito). A mochila rola por dentro e cabe na tela.
Depois, no iPhone 14: o entalhe tira uns 47 px de cada lado; o jogo encolhe até 15% (lá, uns 4%) para cada faixa ter 42 px do jogo fora do recorte (`?recorte=N` simula no PC). Letras no celular: os `font-size` da interface passam por `--fs` (1,1 no toque) e `--fs-min` (7,5 px no toque); no computador, 1 e 0.

## 217. Brechas críticas do QA "jogar errado" (nov/2026)
Pedido: começar pelos achados mais críticos de docs/QA_JOGAR_ERRADO.md.
Decisão: (1) um almoço por dia: quando o de hoje começa, fica travado em `service.lunch` (no save); mudar o almoço no app depois disso só vale amanhã, e desligar encerra o de hoje sem abrir outro (antes, empurrar o almoço para a meia hora atual congelava a paciência para sempre). (2) chegada de gato sem resposta: com `arrivals.json: expire.days` (4) dias ainda na primeira etapa, o gato segue o caminho dele (aviso) e a vez passa; a escrita à mão sem repetir (o 2º e o 3º gato) volta a tentar `retryDays` (3) depois (`retryOn`). Antes, ignorar a Dona Neusa com o 2º gato travava todas as chegadas do jogo. (3) a feira de adoção (sem data) não é marcada para o sorteio e a ceia do Natal, o Ano Novo, nem o convite e a festa do Halloween: a ideia espera a data passar. `scripts/qa/brechas.ts` confere as três como fechadas.

## 218. Meta longa no balão: o próximo selo (nov/2026)
Pedido: o jogo sem continuidade depois da história (QA "jogar errado", A4): misturar meta longa, evento fixo por estação e visitas com pedidos. Este é o primeiro passo.
Decisão: sem meta da história, o balão do subconsciente mostra o próximo selo mais perto (`session.nextAchievement()`: a maior fração já feita, entre os que não esperam condição e ainda não foram alcançados), com a trilha, o progresso ("9 de 15", bolinhas até 12) e o tipo de recompensa. Os eventos por estação e as visitas com pedidos vêm depois, com desenho aprovado.

## 219. Pedidos dos amigos (nov/2026)
Pedido: continuidade depois da história (QA "jogar errado", A4): amigos passam no café com pedidos; os pedidos não expiram (podem atravessar estações).
Decisão: `data/requests.json` + `src/core/requests.ts`. Fora da história (sem meta no balão), a cada 4 a 7 dias (sorteado), de manhã, um amigo já conhecido (`when`) faz um pedido: servir uma receita liberada N vezes (`serve`), ter um móvel posicionado (`place`), cuidar dos gatos N vezes, num mini game ou em qualquer um (`care`), ou trazer um item do mercado, entregue sozinho quando está na mochila (`bring`). Até 2 abertos, um por amigo; não expiram. A fala do amigo aparece num aviso; a linha fica no balão ("hoje") com as bolinhas; pronto, o agradecimento e a recompensa: corações com quem pediu, moedas e às vezes um presente. Alguns voltam depois de feitos (`repeatable`). O save guarda os abertos, os feitos e o próximo dia (`requests`). 10 pedidos para começar (Gabi, Joca, Dona Neusa, Fernanda, Tião).

## 220. Encontros da estação: piquenique das flores e noite do sorvete (nov/2026)
Pedido: um evento fixo por estação onde faltava (primavera e verão), como o desenho aprovado (QA "jogar errado", A4).
Decisão: módulo genérico `src/core/gatherings.ts` e `data/festive.json: gatherings`. Na semana antes (`proposeDay` até a véspera), o amigo (`proposer`) passa no café com ela no salão (roteiro `proposalScript`); no dia, o café fecha em `closeAt` e, em `partyAt`, com ela na praça (`partyWhen`), os amigos conhecidos chegam da rua, ficam em volta da fonte (`partyScript`) e vão embora no fim. Preparo: `placedTag` (o piquenique: 3 plantas no café, reputação a mais) ou `demand` (a noite do sorvete: gelados em dobro na procura do dia). Recompensas: reputação, corações com cada convidado, presente (garrafa de lavanda) ou flag (`gathering.icecream_night` libera o sorvete de morango, que antes só vinha com o selo de 50 clientes). Convidado e não foi: perdido, com aviso. A feira de adoção não cai nesses dias (entram nas datas fixas). O save guarda o encontro do ano (`gatherings`). Sem arte nova: o encontro é na praça (pedido da Bi, em vez do salão).

## 221. Confiança do gato na praça da vila, na estação do jogo (nov/2026)
Pedido: os mini games que acontecem em praça usam o layout da praça que criamos por último, reaproveitando a estação atual.
Decisão: o Confiança do gato (o único mini game em praça) passa a usar `map.praca` (a praça da vila, com fonte, quiosque e carrinhos), em vez de `map.minigame_praca`; a cena já desenha o mapa na estação do jogo (`mapInSeason`), e a praça da vila troca pedregulhos, grama e enfeites por estação (no inverno, neve). Câmera em [10,1,20,12]; o gato no caminho de pedregulhos da linha 7, à direita da fonte (célula 26,7), e ela chega pela esquerda pelo mesmo caminho, sem passar pela fonte. O mapa antigo fica guardado (sem uso), com o teste dele.

## 222. Amizade com os vizinhos e a SocialVilla: o núcleo (nov/2026)
Pedido: mecânica de relacionamento com os personagens (corações, presentes fora dos eventos, falas) e a visualização numa rede social no celular, a SocialVilla.
Decisão (etapa 1, só o núcleo): `data/friendship.json` + `src/core/friendship.ts`. Gabi, Joca, Dona Neusa, Tião, Fernanda e Jacque têm gostos escondidos (ama, gosta, não gosta; os dos eventos de Natal e Halloween entram como ama). Qualquer item da mochila é presente (menos ferramentas, chaves e coisas de uso, como a ração), e também a bebida ou o doce do café, da mão ou "para viagem" (cada receita gera o item `item.togo.<receita>`, guardado da mão na mochila; a louça volta limpa). Um presente por pessoa por semana do calendário; ama +80, gosta +40, neutro +5, não gosta −15; a conversa do dia +10 (o dia agora fica no save). A fala de agradecimento combina com a reação e com o tipo do presente (feito no café, ingrediente, planta ou objeto); o check acusa tipo sem fala. Gosto descoberto: pelo presente, pelo post da SocialVilla (só quando ela abre o app; post não visto volta no dia seguinte com a data nova, e nada novo entra) ou pela dica do evento (o sorteio do Natal, o convite do Halloween). Posts só de quem ela já conhece. Save v41 (`friends`, `social`). Interação (E para dar presente, cliente sentado é atendido) e o app vêm nas etapas 2 e 3; recompensas por coração, depois.

## 223. Fechar mais cedo com fila, entrada isolada e a hora do almoço na plaquinha (nov/2026)
Pedido: as correções só de código que sobraram do QA "jogar errado".
Decisão: (1) a primeira mudança de horário do dia guarda o fechamento que valia (`service.dayClose`, no save); se o café fechar antes dele, quem estava na fila desiste com a nota de desistência (antes, fechar e reabrir esvaziava a fila sem bronca). Fechar no horário normal segue sem bronca. (2) `checkPlacement` recusa ("fica na frente da passagem") um móvel sólido que deixaria alguma chegada ao café (porta da rua, quintal aberto) sem caminho até o ponto de partida do café, conferido com `findPath` antes e depois. (3) Durante o almoço, a plaquinha e o status mostram a hora do almoço de hoje (travado), mesmo que o app já tenha outra para amanhã.

## 224. Horário só muda no dia seguinte; gato largado foge; presente não se devolve (nov/2026)
Pedidos: só dá para mudar o horário dos dias seguintes, não o do dia atual; gato abandonado deixa o café, com aviso e alguma penalidade (reputação); presentes não são reembolsáveis, só o que foi comprado.
Decisão: (1) `setSchedule` guarda, na primeira mudança do dia, o horário de hoje (`service.today`, no save); `todaySchedule()` é o que vale hoje (abrir, fechar, almoço, próxima abertura) e `schedule()` é o escolhido no app (os próximos dias). O app Horário mostra o status de hoje e, quando muda, "Horário novo a partir de amanhã. Hoje: ...". Substitui as duas correções anteriores (o almoço travado da 217 e a fila que desistia ao fechar cedo da 223): com a regra nova, nenhuma das duas brechas existe. (2) Com saúde, alegria ou higiene em zero por `relationships.neglect.runAwayDays` (4) dias seguidos, o gato foge do café (`ranAway`; fora do abrigo, não volta), com o aviso "{gato} não tinha tudo de que precisava aqui e fugiu do café" e `runAwayReputation` (−5). Os gatos protegidos da história (`adoption.protectedCats`) não fogem. (3) `state.bought` conta o que foi comprado (compra direta, carrinho e encomenda); a devolução só aceita o que está ali (e desconta), e o botão de devolver só aparece para o que dá. Save de antes do registro (sem o campo) devolve como antes.

## 225. O E com uma regra só: a frente dela (nov/2026)
Pedido: muitos conflitos com sujeira no chão e itens interagíveis por perto; "corrigir de uma vez por todas".
Decisão: o alvo do E sai de `src/core/eTarget.ts` (puro, testado), não de uma fila de exceções na cena. O jogo monta os candidatos ao alcance (células e tipo) e a regra escolhe: (1) o que é estado vence tudo (entregar ao cliente com o pedido na mão, soltar o saco pesado ou o gato do colo, levantar da cadeira); (2) ação de verdade antes do que só explica o que falta (o pote sem a ração na mão, o conserto já a caminho); (3) o que está bem na frente dela (a célula para onde ela olha, ou nos pés) > a diagonal da frente ou uma célula adiante > o lado; (4) no empate, o que combina com a ferramenta na mão (vassoura → sujeira; ração ou areia → o pote; latinha → o cercadinho); (5) o tipo (`E_TIER` na cena); (6) o mais perto da célula da frente. Sem a vassoura, a sujeira não é candidata. A dica e a ação continuam sendo a mesma decisão. No clique, vale o que foi clicado (a ordem antiga). Para escolher entre duas coisas lado a lado, ela vira para a que quer.

## 226. Arte já gerada em uso: clima, brilho da foto e balão de coração (nov/2026)
Pedido: arrumar tudo o que ficou pendente, inclusive usar a arte que já tinha sido gerada e não estava em uso.
Decisão: os ícones de 24 x 24 que vieram junto das carinhas da avaliação (assets/_pixellab/review_icones: sol, chuva, neve, vento, brilho e coração) são copiados por `npm run pixellab` para `public/assets/ui/hud/ui_<nome>.png`. O HUD do clima usa a imagem (o SVG por código fica para clima sem arte); o brilho da pose fofa (mini game da foto) carrega a arte com a mesma chave, em meia escala; `data/emotes.json: hd` dá a versão em alta de um emote (o coração), desenhada em meia escala no lugar do quadro da folha, nos balões de cuidado e nos emotes do mundo. O cadeado já usava a corrente da reserva (decisão 187). Ficam para arte nova (com resumo e ok antes): a animação de arranhar e os enfeites do piquenique e da noite do sorvete.

## 227. Enfeites dos encontros na praça (nov/2026)
Pedido: gerar os enfeites do piquenique e da noite do sorvete (o gato arranhando fica para depois); depois, a toalha em 3x2 e o carrinho em 2x2 (a primeira versão saiu pequena), duas toalhas no piquenique, três carrinhos na noite do sorvete, e os figurantes podem ficar (é um evento da vila).
Decisão: peças do PixelLab (Pro Flash, 1 imagem cada; assets/_pixellab/encontros; 30 gerações ao todo, com a refação) no fim da folha da praça (`pixellab_beco`): `praca_picnic_toalha` (3x2, chão, dá para passar por cima), `praca_carrinho_sorvete` (2x2, como a pipoca) e `praca_varal_luzes` (2x1, não bloqueia). `festive.json: gatherings.decor` lista os enfeites (tile, célula) e o mapa do encontro os mostra de uma hora antes até acabar: duas toalhas, uma de cada lado do chafariz; três carrinhos (os dois lados e embaixo) e dois varais. Os figurantes da praça ficam no encontro (substitui a praça vazia), fora das células dos enfeites, de onde ela e os amigos param e do caminho deles no roteiro (com uma de folga); os amigos do encontro não aparecem como figurantes e não fazem o passeio de vizinho. Os lugares fixos dos figurantes (bancos, barracas) também respeitam essas células.

## 228. A dica "E" aparece sempre (nov/2026)
Pedido: "contradizendo o que eu disse uma vez", sempre mostrar a dica em cima de um item interagível, mesmo que ela já tenha feito aquilo; nas interações que precisam de um item selecionado na barra, só com ele selecionado.
Decisão: acabou o tutorial que escondia a plaquinha "[E] ação" depois de alguns usos (`world.hintTimes` = 3 e `hintTimesBy`, a cortina com 1; substitui essa parte das decisões 072 e 136). A plaquinha aparece sempre em cima do que o E usaria agora, menos quando a ação pede um item ativo na barra e ele não está selecionado (a vassoura na sujeira e nos pontos de varrer, a ração ou a areia no pote, a varinha, a escova, o remédio e o petisco no gato): aí não tem dica, e o E só explica o que falta. O campo `hintUses` continua no save (sem uso), para não precisar de migração.

## 229. Bancadas de parede e mesas altas para tomar em pé; mesas maiores (nov/2026)
Pedido: o cliente em pé ficava parado na frente do balcão de trabalho, de costas e atrapalhando. Arte nova: bancada de parede, mesas altas e mesas de altura normal maiores (quadradas e de tampo largo).
Decisão: 7 peças do PixelLab (Pro Flash, 1 imagem cada, com a mesa redonda como estilo; 41 gerações) na folha `pixellab_mesas`: bancada de parede da frente (peça de parede, só na última linha da parede, com chão embaixo: `wall_base`), bancada da parede lateral (a da direita é a da esquerda espelhada), mesa alta redonda e quadrada (1x2), mesa oval larga (2x1), mesa quadrada (1x1) e quadrada grande (2x2). Itens com `stand` (lados onde o cliente fica, `allRows` na bancada lateral, `lean`: quanto ele encosta, em px) viram os lugares em pé, com o cliente virado para a peça; com alguma no café, a frente do balcão deixa de ser lugar (sem nenhuma, vale o balcão, como antes). As mesas novas (tag table) recebem cadeiras em volta como a redonda. Tudo no Market (Móveis, Para os clientes).

## 230. Amizade, etapa 2: dar presente e conversar (nov/2026)
Pedido: a etapa 2 da amizade (decisão 222): o E para conversar e dar presente, o "+♥" e guardar bebida ou doce na mochila.
Decisão: E num amigo conhecido (passeando, na festa, o Tião na obra) com um presente à mão (a bebida ou o doce na mão, ou o item ativo da barra) e ainda sem o presente da semana pergunta "Dar X para Y?" (Dar / Só conversar); a dica mostra "Dar presente". Dando: a fala de agradecimento da reação, "+♥" subindo em cima da pessoa (−♥ no que ela não gosta), aviso de coração novo e do gosto descoberto. Sem presente, ou já com o da semana, o E só conversa. A conversa do dia vale +10 com qualquer amigo (passeio, festa, Tião na obra), uma vez por dia, com o "+♥". Quem passeia para e fica virado para ela durante a pergunta e a fala (o aceno não retoma a caminhada no meio). Na mochila, "guardar na mochila" leva a bebida ou o doce da mão para a barra, "para viagem", já selecionado.

## 231. SocialVilla: o app dos amigos no celular (nov/2026)
Pedido: a etapa 3 da amizade (decisões 222 e 230): ver os amigos, os corações e os posts com as pistas dos gostos.
Decisão: app SocialVilla no celular (`src/game/ui/SocialApp.ts`), quando ela conhece alguém, com a bolinha de novidade quando há post sem ver. Aba Feed: os posts (o mais novo primeiro, com o retrato, quem postou, hoje/ontem/há N dias, o selo "novo" e "pista anotada em Amigos" nos que revelam um gosto); abrir o feed marca os posts como vistos e anota os gostos. Aba Amigos: retrato, corações, se conversou hoje, se já ganhou o presente da semana e os gostos descobertos por reação (Ama, Gosta, Não gosta, Ok), com "?" para os que faltam descobrir. O Joca (sem retrato) usa o primeiro quadro da folha dele. Ícone desenhado por CSS (balão com coração) até a arte nova. Dar presente da mochila gasta uma unidade só (3 laranjas: dá 1).

## 232. O balão recolhe com ela embaixo; notas de dev com botão no debug (nov/2026)
Pedido: quando ela vai para baixo do balão do subconsciente, ele recolhe e fica transparente (atrapalhava); um botão no debug para ligar e desligar as informações em vermelho do balão.
Decisão: com o balão aberto e ela embaixo, ele recolhe (só o título) e fica transparente; a área dele aberto fica guardada, e ele volta a abrir quando ela sai dali (sem ficar abrindo e fechando na borda). Se ela abrir com um clique, vale o clique. No debug, Ferramentas > **notas no balão** esconde e mostra as `devNote` (em vermelho), lembrado no aparelho (`biscuit-paws:debug-dev-notes`).

## 233. Selos viram Conquistas; cada receita nova é uma conquista (nov/2026)
Pedido: tirar o nome "selos" e tratar tudo como "conquistas"; cada receita nova aparecer nas conquistas.
Decisão: na tela, "selo" vira "conquista" (aba Conquistas do app Café em números, o aviso "Nova conquista!", a meta do balão "Próxima conquista"); os IDs `milestone.*` e o código continuam. A aba Conquistas ganha a seção Receitas no topo: cada receita aprendida, a mais nova primeiro, com o dia em que entrou, e quantas faltam descobrir. Save v42: `recipesOn` (o dia de cada receita; nos saves antigos, as já conhecidas aparecem sem o dia, no fim).

## 234. Quadro do cardápio compacto, com custo e lucro (nov/2026)
Pedido: com muitas receitas destrancadas, o quadro virava uma lista enorme de cartões (2 e meio por tela); mostrar preço de custo, venda e lucro.
Decisão: abas pela louça (Quentes = xícara, Geladas = copo, Comidas = prato), uma linha por receita (bolinha de situação: verde disponível, laranja falta ingrediente ou louça, cinza falta equipamento; ícone, nome, "nova" nos 7 dias depois de aprender, "no quadro", preço); tocar abre os detalhes (ingredientes, etapas, Custo · Venda · Lucro por porção, situação) e o botão de pôr ou tirar. O custo (`service.costOf`) é o preço de cada pacote dividido pelas doses que rende; a fornada divide pelas fatias; premium usa as trocas. Fora de época fica recolhido, com a conta por estação e as semanas especiais juntas em "Eventos".

## 235. Preços: chás gelados e bolos em fornada (nov/2026)
Pedido: a conta de custo e lucro (decisão anterior) mostrou chás gelados quase sem lucro e bolos em fatia com custo quase zero.
Decisão: chá gelado de frutas vermelhas 11 → 16 e de limão 11 → 15 (lucro 5,5 cada). Os bolos e tortas em fornada usam 3 doses de cada ingrediente (um bolo inteiro gasta mais farinha, ovos, manteiga...): o custo por fatia sobe para 2,5 a 5,8 e o lucro fica entre 12 e 17,5, no nível dos outros doces. Os preços das fatias não mudam. A fatia de bolo de limão (sem fornada) cai de 26 para 20 (lucro 14,3), no nível das outras fatias.

## 236. O inverno antes da inauguração é um funcionamento de teste (nov/2026)
Pedido: no dia 10 já havia 6 receitas liberadas e não dava tempo de comprar tudo; deixar a maioria das coisas para perto da inauguração.
Decisão: (1) antes da inauguração, o intervalo entre clientes dobra (`service.json: softOpenArrivalFactor` = 2: metade dos clientes); (2) só café preto, chá preto (6 clientes) e suco de laranja (15) antes de inaugurar; o selo do latte (25) espera a inauguração (`when: business inaugurated`), então o latte chega no dia dela; (3) os selos das outras receitas (do pão de queijo, 35, ao fim) passam para a trilha nova "Clientes desde a inauguração" (`servedOpen` = atendidos menos `service.servedAtOpening`, anotado na inauguração; antes dela, 0), com os mesmos números: nada sai de uma vez no dia 31. Os IDs dos selos não mudam; selo conquistado continua. As receitas da estação (selo de 50) também contam desde a inauguração: o primeiro inverno fica sem receitas de inverno, que aparecem no inverno seguinte; a troca de estação segue igual. Save inaugurado sem `servedAtOpening` conta o total (nada some); save antigo (catchUp) também ganha as receitas pelo total, como antes.

## 237. Gato isolado: repouso, sem banho nem brincadeira (nov/2026)
Pedido: o gato no cercadinho pedia banho e brincadeira; fica subentendido repouso e que o cercadinho é limpo.
Decisão: isolado (consulta de entrada, pós-cirurgia, doença que passa: cercadinho ou caixinha), o balão e as tarefas só pedem o remédio; a alegria e a higiene não caem no fim do dia e o pedido de brincar só começa a contar quando ele volta para a turma. A varinha e a escova não abrem com um gato isolado. Balão de fome (o ícone da ração) em qualquer gato que passou um dia inteiro sem comer (nem ontem nem hoje), também no cercadinho; não vira tarefa (a ração já tem a dela).

## 238. No celular, tudo maior (nov/2026)
Pedido: aumentar um pouco a proporção de tudo no celular, sem distorcer.
Decisão: o jogo inteiro (640 x 360) já ocupa a altura da tela; para crescer, o mapa mostra menos: no celular (`pointer: coarse` ou `?toque`), a câmera do mapa usa zoom 1,25 (`screen.ts: WORLD_ZOOM`; vista de 512 x 288, 16 x 9 tiles) e segue a personagem com os mesmos limites de antes (`VIEW_WIDTH`/`VIEW_HEIGHT`); a proporção 16:9 não muda. As camadas fixas na tela (cor do dia, vinheta) cobrem a vista pelo zoom da cena (`fixedScreenRect`). A interface: `--fs` 1,25 e mínimo de 8,5 px no toque (era 1,1 e 7,5); as caixas da coluna da direita se empilham pela altura medida. A tela inicial e os mini games continuam com a vista inteira. Consequência: no café, parte da parede de cima fica fora da vista quando ela está embaixo (a câmera acompanha).

## 239. Remédio escondido: cobrir é o jogo; a cena em close (nov/2026)
Pedido: no mini game do remédio, tudo fora de proporção (tapete, gato, pote, bisnaga); e cobrir ou não o comprimido não mudava nada (muito fácil).
Decisão: (1) regra (`core/pill.ts`): oferecer com a cobertura abaixo de `minCover` (fácil 0,8, normal 0,9, difícil 1) = ele sente o cheiro e não come (resultado `smelled`): a desconfiança sobe pelo quanto falta (`incompletePenalty` 60/70/80) e ela volta a cobrir (o Pronto recomeça o vaivém). Antes, distraído, ele comia com 0% coberto. Sem cobrir nada, a segunda oferta passa da desconfiança cheia e ele foge. (2) Proporção: a cena é um close, tudo na mesma escala: `backdrop.floorScale` novo (o assoalho 3x, inteiro, validado como o `rugScale`), tapete 2x, gato 3,5x, pote 0,6 da arte (~1 tábua), bisnaga 0,75 (~um terço).

## 240. O gato laranja do banco da praça vira chegada (nov/2026)
Pedido: a notícia do Vila Hoje "Gato laranja é visto no banco da praça" era só ambientação; virar uma chegada de gato.
Decisão: `arr.bench_cat` (uma vez só): depois que a notícia saiu no jornal (a virada do dia marca `news.seen.<id>` das notícias do dia), à tarde (13h a 17h30) o aviso diz que ele está de novo no banco; na praça, o gato laranja (ruivo, carinhoso, saudável) dorme em cima do banco; E perto dele, a confiança (fácil) e a escolha de deixar entrar. Novidades no modelo das chegadas: lugar `square`, pista `bench`, `place.pose` (sentado ou dormindo) e `place.dx` (no meio do banco de 2 células); com `lift`, o gato fica na frente do móvel.

## 241. Preparativos da inauguração (nov/2026)
Pedido: depois das metas principais, a espera pela primavera ficava só no atendimento do salão (chato); estudo: dinheiro não é o gargalo (as compras e os reparos juntam em poucos dias); a obra do Tião, um serviço por vez, é o que leva tempo. E o balão dizia que a troca de piso e pintura era obrigatória, mas a condição { renovated } pede só os reparos.
Decisão: passos `optional` nas metas da história (aparecem e contam, não seguram o fim; story.ts). A inauguração ganhou 4: colar 3 cartazes da inauguração nas fachadas da rua (pontos `pt.opening_poster_*`, fora de qualquer pedido, só com o café atendendo e antes de inaugurar; o cartaz, `ph_opening_poster`, desenhado em código na folha `placeholders_extra`, fica na parede, levantado `posterLift`, até o fim do dia da inauguração), convidar 3 amigos (a conversa com um amigo durante os preparativos conta; condição `openingInvites`), o cardápio da estreia (3 receitas) e 3 plantas. Efeito `openingBonus` na inauguração: cada passo feito dá `reputationPerStep` (2) e, no dia, o intervalo entre clientes cai `arrivalFactorPerStep` (15%) por passo. Save: `openingPrep` (opcional). O balão mostra o próximo evento do calendário durante a espera (o sorteio do amigo secreto entrou no calendário, dia 18). O primeiro passo agora diz o que é exigido: os reparos de dentro e de fora com o Tião. Ajuste (mesmo pedido): para não dar para fazer tudo num dia, um cartaz por dia (o "!" do próximo só no dia seguinte) e um convite por dia (`posterDay`, `inviteDay`); quem não cumprir a tempo inaugura igual, só sem o bônus (aviso "o movimento é o de sempre").

## 242. Subconsciente: ícone no canto, painel no centro (nov/2026)
Pedido: o balão do subconsciente estava grande e atrapalhava a tela; deixar um ícone e, ao clicar, abrir no centro da tela.
Decisão: fechado, o balão é um ícone redondo de pensamento (três pontinhos e as bolinhas do balão) no canto de cima, com o "!" vermelho quando há aviso importante (pedido parado, ninguém entra); continua ficando transparente quando ela passa embaixo. Clique ou toque abre o mesmo conteúdo num painel no centro (280 px, rola, fundo escurecido); fecha pelo ✕ do título, tocando fora ou com Esc. Sai o recolher automático da decisão 232 (o balão aberto que recolhia com ela embaixo), que não faz sentido com o painel no centro.

## 243. Interface com a paleta oliva e café, toda desenhada no código e com as cores num lugar só (nov/2026)
Pedido: o jogo estava predominantemente rosa; a ideia é atingir também o público masculino, com tons pastéis, marrom e verde oliva. Escolhida a paleta "oliva e café"; as molduras de imagem (painéis, fitas, botões, o quadro do cardápio) saem e tudo vira código; as cores centralizadas.
Decisão: `src/game/ui/theme.css` (carregado antes de tudo) tem TODAS as cores da interface (`--c-*`: tinta, papel, madeira, oliva, café, terracota, verde, manteiga, azul, lousa) e as das peças (`--panel-*`, `--btn-*`, `--ribbon-*`, `--heart`); ui.css, skin.css, menu.css e touch.css só usam essas variáveis (`scripts/theme-css.ts` converteu as cores soltas pela regra rosa → oliva, lilás → café, vermelho forte → terracota, menta → oliva, lousa verde → lousa café; o teste `themeCss` acusa cor solta que voltar). Painéis, botões e fitas de título são CSS (a borda grossa de antes ficou da cor do fundo e a moldura é sombra: nada mudou de lugar); o quadro do cardápio é uma lousa café desenhada no código. O que o Phaser desenha com cor da interface (a barra de carregar, o "+♥") lê a variável por `src/game/theme.ts`. A pixel art do jogo (papel de parede rosa, cortinas, piso) não mudou.

## 244. Pisos e paredes neutros, e o café do começo sem rosa (nov/2026)
Pedido: tiles de piso e parede neutros para o começo e outras opções de cor para escolher.
Decisão: 16 texturas do PixelLab (create_tiles_pro, 15 gerações, assets/_pixellab/cafe_superficies_neutras) e as variações por código na folha `pixellab_cafe_neutros`: 13 pisos (carvalho, nogueira, espinha de peixe, terracota, hidráulico oliva/azul/terracota, xadrez café/sálvia/preto, cimento queimado, pastilha sálvia/azul) e 15 paredes (reboco creme e pinturas sálvia, oliva, café com leite, azul acinzentado e terracota, desenhadas no código para emendar lisas; tijolinho, listras café/sálvia/azul, raminhos oliva/terracota, ripado, azulejo metrô, xadrez escocês). Todos viram acabamentos do pintor (finishes.json). O café do começo usa as versões gastas novas (`floor_oak_old`, `wall_plaster_old`) no lugar do xadrez e das listras rosa; os acabamentos rosa e menta continuam à venda. A troca de cor do script aceita `maxLight` e `setSat` (trocar o marrom sem pegar o creme do mesmo matiz) e as folhas novas podem ter variações com pesos (overrides.variantWeights). O reboco e a pintura oliva do PixelLab saíram manchados na emenda e foram trocados pelos desenhados no código; o espinha de peixe tem uma risca leve na emenda.

## 245. Cortinas de linho (nov/2026)
Pedido: as cortinas rosa das janelas do café, depois dos pisos e paredes neutros.
Decisão: a janela fechada, a aberta e a aberta com galhos trocam o rosa por um linho creme quente por código (recolor no import-pixellab, sem gerar arte).

## 246. Inauguração no dia 26, logo depois do Natal (nov/2026)
Pedido: a inauguração passa da primavera para o fim do inverno (primeiro o dia 24; depois o dia 26, para ficar livre da ceia e da troca do amigo secreto no dia 25). Arte de inverno, aproveitando o que já existe da rua. Se não estiver pronto, acontece no primeiro dia pronto depois da data, fora de dias de festa como Natal e Ano Novo (então pode cair em qualquer estação). E um empurrãozinho: chegando perto sem tudo feito, a Gabi liga lembrando o que precisa fazer, que ela tinha prometido até a data.
Decisão: o passo da data vira `{ day ≥ 26 } e não { eventDay }` (condição nova `eventDay`, `session.isEventDay()`: Natal, véspera de Ano Novo, Halloween, encontro da estação, evento no quintal); o texto mostra `{daysUntilDay:26}`. O calendário marca a inauguração no dia 26 (`cal.inauguration`). Ligação da Gabi (`story.opening_nudge_repairs` / `_sign` / `_prep`, cenas `cs.opening_nudge_*`): a partir do dia 23, das 9h às 19h, uma vez só (`opening.nudged`), com o primeiro que falta: os reparos, a lousa ou (só até o dia 25) os preparativos opcionais. Esses marcos ficam antes da inauguração no arquivo, porque a lista de marcos ativos para no primeiro exclusivo. A cena antiga (`cs.inauguration`, arte de primavera) dá lugar a um roteiro na rua, `scr.inauguration`, com a arte que já existe: balões e bandeirinhas na frente do café (`openingPrep.decor`, desenhados só no dia da inauguração), os amigos que ela já conhece (Gabi e Joca, Dona Neusa, Tião, Fernanda, a corretora) chegando e fazendo fila como no Ano Novo (a festa mudou na decisão 247). Se a mesma pessoa estiver parada na rua por uma chegada de gato, ela sai de cena enquanto o roteiro a usa (não fica em dobro).

## 247. Inauguração: corte da fita e todos no salão, sem fogos (nov/2026)
Pedido: a inauguração não precisa de fogos, só o corte da fita; aí todos entram e fazem comentários legais sobre o salão e desejam sucesso, sem muita surpresa (a turma esteve no café no dia anterior, no amigo secreto). A cena antiga pode ser apagada.
Decisão: passo de roteiro novo `ribbon` (`show` com `at` / `cut`; WorldScene.ribbon): a fita (`ph_opening_ribbon`, 3x1, desenhada em código na folha `placeholders_extra`: pedestais dourados, fita vermelha, laço no meio) fica na calçada em frente à porta do café; no corte, o laço some, cada lado gira e cai para o seu lado e toca o jingle da inauguração. `scr.inauguration`: a turma chega na rua como antes, ela corta a fita ("Viva o Biscuit Paws!"), todos entram no salão (ela primeiro; cada convidado só se ela já o conhece, como na fila), cada um diz uma coisa do café e deseja sucesso (o Joca, um coração), ela agradece, o café é inaugurado e a turma vai embora. Os textos não usam "ontem" (a inauguração atrasada pode cair longe do Natal). Saem a cena `cs.inauguration` (arte de primavera; as imagens ficam sem uso) e os fogos.

## 248. Inauguração: ajustes do QA (nov/2026)
Pedido: QA da inauguração em todos os cenários (pronta bem antes, um e dois dias antes, no dia, no Natal, depois do Natal, na véspera de Ano Novo, depois de virar a estação, no verão, em dias de encontro e no Halloween) e corrigir o que aparecesse.
Resultado do QA: a data e o adiamento funcionaram em todos (dia 26 ou o primeiro dia pronto depois, nunca em dia de festa; a ligação da Gabi uma vez só). Quatro problemas, corrigidos aqui: (1) "faltam 1 dias" e (2) "faltam 0 dias" no dia e depois dele: o marcador novo `{untilDay:26}` escreve "faltam N dias", "falta 1 dia", "é hoje!" ou "a data já passou" (`ui_text.json: goals.untilDay`); (3) a festa acontecia à noite se ela ficasse pronta tarde: o marco ganhou `when` de 8h a 18h (pronta depois das 18h, fica para as 8h do dia seguinte); (4) com uma chegada de gato na rua, o "!" e o gato ficavam no meio da festa: `clearStage` no roteiro esconde os marcadores dos pedidos e a chegada enquanto ele roda, e desenha de novo no fim. O esconder a mesma pessoa da chegada (decisão 246) passou a valer só durante roteiros: nos passeios da vizinhança, a Neusa da chegada sumia.

## 249. Cartazes da inauguração: novos lugares, na parede e no poste; botões do toque em bege (nov/2026)
Pedido: dava para passar por trás do cartaz colado na parede; mudar os lugares para a loja de móveis, o ponto de ônibus (passando por trás do poste, por trás do cartaz também) e um poste da praça; e os botões do toque no bege da paleta.
Decisão: o cartaz na parede (`ph_opening_poster`) vai para a camada da parede (sempre atrás da personagem). `openingPrep.posterSpots`: por ponto, outro tile, `lift` e `shiftX` (novo em MapObject: pixels para a direita). Nos postes, `ph_opening_poster_post` (a mesma arte como objeto, ordenado com o poste; com lift, fica um degrau na frente dele): no ponto de ônibus, no quadro de horários; na praça, no meio do poste de 2 tiles (`prop_poste` em [8,3]). Os IDs dos pontos não mudam (`pt.opening_poster_2` e `_3` mudaram de lugar; cartaz já colado aparece no lugar novo). Ao colar, a rua redesenha na hora. Os botões do toque (`touch.css: .t-btn`) ficam em `--c-sand`.

## 250. Fernanda andando pela clínica e o Tião voltando para casa pela rua (nov/2026)
Pedido: para a meta de convidar amigos, como o jogador acha cada um? O Tião só existia em obra (sem obra, inviável) e a conversa com a Fernanda não contava. A Fernanda passa a andar pela clínica; só fica na mesa quando ela pede a consulta; E direto nela é conversa, como com os outros.
Decisão: `npcs[].roam` no mapa (a Fernanda vai entre o armário, a pia, a gaiola, o balcão da recepção, a balança e a mesa de exame, parando 3 a 7 s; para enquanto conversa, com painel aberto ou numa cena) e `summonedBy`: E na mesa de exame chama ela, que vem para o lado da mesa, e a consulta abre quando ela chega (fica ali enquanto o painel está aberto). `npcs.json: talks`: as falas do dia da Fernanda (8); E nela usa a mesma conversa dos passeios (corações da amizade e o convite da inauguração). Na E, ela entra na regra única (`pickETarget`, nível das interações): virada para a mesa, consulta; virada para ela, conversa. O Tião ganhou um passeio na rua (17h às 19h, 1 em 3 dias, depois de conhecê-lo), voltando para casa: o expediente dele acaba às 16h, então vale com ou sem obra; 8 falas e 3 balõezinhos.

## 251. Convites da inauguração: pistas faladas e amigos passeando mais (nov/2026)
Pedido: as sugestões que ficaram da conversa sobre achar os amigos (pistas sem revelar o lugar exato e mais chance de encontrá-los nos preparativos).
Decisão: `openingPrep.friendWalkChance` (0,5): enquanto os preparativos valem, o passeio de cada amigo (os de friendship.json) acontece com pelo menos essa chance por dia (a Neusa e a Gabi iam de 1 em 3 para 1 em 2; o Tião também; a Jacque já era 1 em 2). `openingPrep.inviteHints`: na conversa que convida, logo depois da fala do dia, o amigo conta onde costuma achar outro (Gabi → a Neusa cedo na rua; Neusa → o Tião no fim da tarde; Tião e Fernanda → a Gabi na praça no almoço; Jacque → a Fernanda na clínica), sem a célula. Só no dia do convite (`session.inviteHint`). (Substituído pela decisão 301.)

## 252. A Jacque chega pelo cartaz da inauguração (a feira vira o plano B) (nov/2026)
Pedido: a Jacque só aparecia na feira de adoção, depois da inauguração; ela deve se apresentar quando as missões dos preparativos liberam, sem que o encontro conte como convite; a feira fica como plano B para quem não colar os cartazes. E revisar as falas para os dois casos.
Decisão: marco `story.first_poster` (só marca o dia do primeiro cartaz) e `story.jacque_meet_poster` (no dia seguinte, das 10h às 17h, com ela no café; os dois antes da inauguração no arquivo): o roteiro `scr.jacque_meet_poster` (ela entra pela porta do café, se apresenta: "Vi o cartaz da inauguração e não resisti") e a flag `met.jacque`. O encontro não chama a conversa da amizade, então não é o convite: para convidar, conversar com ela no passeio. `story.jacque_meet` (a feira) só começa sem `met.jacque`. A amizade da Jacque passa a valer pela flag (`known: { flag: met.jacque }`). Revisão das falas: as dos passeios, os balõezinhos, os agradecimentos e os posts falam só dos gatos e do dia a dia (servem nos dois casos); a apresentação tem duas versões (cartaz e feira). Conhecida pelo cartaz, ela vai à festa da inauguração (na fila da rua e no salão, com `dlg.inaug_jacque`: guardou o cartaz de lembrança) e, na 1ª feira de adoção, aparece no quintal e comenta a feira, sem se apresentar (`story.jacque_fair_visit`, `scr.jacque_fair_visit`, o mesmo caminho da apresentação com `dlg.jacque_fair_visit`; uma vez só).

## 253. Ceia de Natal preparada: a meta do ano e o quitute nas mesas (nov/2026)
Pedido: no dia do amigo secreto, uma meta de enfeitar o salão (árvore de Natal e 3 decorações) e o chocolate quente, que as falas já citavam: liberar no dia 25 e pedir para preparar 3. O jogador compra "mistura para chocolate quente" no mercado, só no Natal (aparece de manhã), feita no bule. Sem fazer, as falas mudam. Os preparativos dão corações a todos os amigos. Não precisa servir: deixar nas mesas, e eles pegam (aleatoriamente). E o quitute parametrizável: cada ceia, um diferente, inclusive nas falas.
Decisão: a meta é da ceia, todo ano (não um marco da história): `secretSanta.prep` (título, passos opcionais com `when`, `pointsPerStep`), mostrada do sorteio até o fim da ceia (`session.santaPrepGoal`). O quitute do ano (`secretSanta.treat.years`, em ordem e recomeçando; o primeiro, `recipe.hot_chocolate` com `item.hot_chocolate_mix`): a receita libera no dia da ceia (`unlock: any [conquista, { christmasTreat }]`), a mistura fica à venda só nesse dia (`requires: { christmasTreat }`) e vira a receita pelo jeito alternativo (bule). Aviso de manhã junto com o do Natal. Na ceia, depois da troca, a cada minuto, com `chancePerMinute` (0,08; RNG com semente pelo dia e a hora), um convidado que ainda não pegou pega o quitute numa mesa ou balcão: fala (`take`, com `{treat}`), corações (`points`) e a louça suja fica ali; quem está em `refuse` (o Joca) não pega. No fim da ceia, cada passo feito vale `pointsPerStep` para cada convidado. Falas: `partyChat` com `{ text, when }` (a da Gabi sobre o quitute só se alguém pegou; sobre a árvore só se ela existe; senão, a versão sem) e a abertura e a despedida em duas versões nos roteiros. O balão mostra mais de uma meta da história (as com passo obrigatório em cima); `GoalView.extrasTitle` troca o título do bloco opcional. Arte da mistura: provisória, o ícone do chocolate.

## 254. Especial de Natal fora do cardápio, novidades sempre na tela e escolher a receita no equipamento (nov/2026)
Pedido: liberar a mistura liberou a receita do chocolate quente no cardápio; o especial deve servir só para a ceia (só no dia), aparecer como uma conquista no começo do dia, e o chocolate quente normal continua como antes (depois da inauguração, no fogão). A Dona Neusa liga de manhã contando da mistura. Todo item novo deve aparecer assim no centro da tela. No E do equipamento, ela escolhe a receita (das que dá para fazer), sem complexidade; e sem o limite de 1 sem dono (agora dá para pôr nas mesas), só um apoiado na máquina.
Decisão: receita nova `recipe.hot_chocolate_xmas` ("Chocolate quente de Natal", `special: true`, bule, só a mistura, `unlock: { christmasTreat }`); `recipe.hot_chocolate` volta a só a conquista dos 50 clientes, no fogão, sem o jeito do bule. Especial: fora do quadro do cardápio (`toggleMenu` recusa), dos pedidos, da entrega a cliente (nem como pedido errado), das receitas aprendidas e da conta de custo; sem preço; avisa todo ano (flag `recipe.special.<id>.<ano>`); no fim do dia o que sobrou pronto some e a louça volta limpa. O quitute do ano ganhou `name` (o nome nas falas) e `call` / `callWhen` (a ligação da manhã: `cs.xmas_treat_neusa_cocoa`, às `treat.callAt` (7h20), se ela conhece a Neusa; senão, o aviso; o especial e a mistura só liberam depois da ligação, então a tela de novidades entra quando ela fecha). Tela de novidades: itens novos à venda (lojas ou Market, preço > 0) entram nela (`item.unlocked`, flag `item.known.<id>`; ao abrir o jogo só marca), com o grupo "Novo à venda"; o especial tem o grupo "Especial de Natal". Equipamento: o E abre a lista das receitas que dá para fazer ali agora (do cardápio, disponíveis, e os especiais do dia; uma só: já começa; massa na mão continua direto); a receita escolhida sai mesmo com cliente esperando outra. Sem o limite de itens sem dono (`extraPerEquipment` e o aviso `extra_ready` saem); continua um pronto por equipamento (`station_busy`). Bolo com fatias na vitrine não aparece na lista (não assa outro à toa). O quitute pego na ceia só conta das mesas e balcões, não de cima do equipamento.

## 255. Ração e areia só com o item ativo na barra (nov/2026)
Pedido: a areia e a ração estavam deixando fazer a ação mesmo sem o item selecionado na barra.
Decisão: `session.supplyFor` passa a devolver só o item ativo na barra (antes, sem ele, pegava a primeira ração ou areia da mochila: o atalho da decisão do jogo fluido, "um E no pote basta"). Sem o item ativo, o pote e a caixa (comuns e automáticos) dão o aviso de escolher (`needs_food` / `needs_litter`), e a dica do E só aparece com ele ativo (como os outros itens que precisam estar na barra).

## 256. O porão só no fim do expediente do dia seguinte à inauguração (nov/2026)
Pedido: só abrir o porão no final do expediente do dia pós inauguração.
Decisão: a ligação da Dona Neusa (`story.basement_call`) troca a janela das 9h às 19h pela condição nova `{ afterHours: true }` (já passou a hora de fechar do horário de hoje, `service.todaySchedule().close`); continua a partir do dia seguinte à inauguração e com os 40 clientes. Ajuste (mesmo pedido): em vez do cronômetro, depois da ligação, com o café vazio (nenhum cliente), um "!" aparece na parede da porta escondida (`pt.basement_find`, em [16,7]; dica "Olhar a parede"); o E nele marca `basement.found` e a descoberta do `rooms.json` acontece (a fala e a porta). Como o "!" é conferido pelo estado (ligação feita, porta escondida, café vazio), aparece também em saves antigos em que a ligação já tinha acontecido. A cena redesenha os marcadores quando um cliente entra ou sai.

## 257. Chegadas de gato espaçadas (nov/2026)
Pedido: três avisos juntos às 7h (o gato da Dona Neusa entrando no café, com dois avisos que diziam o mesmo, e as pegadas de outro gato começando no mesmo minuto): rápido demais e sem sentido juntos; as aparições de gatos precisam ser espaçadas em vários dias.
Decisão: `arrivals.json: minDaysBetween` (3): depois que uma chegada termina (`ArrivalsState.lastFinishedOn`), a próxima, da fila ou sorteada, só começa minDaysBetween dias depois. O atalho do debug (Chegadas) começa na hora, sem esperar. Gato que entra assustado: só o aviso com o nome dele ("Mingau chegou no café meio assustada..."); o "Um gato novo no café!" não sai junto.

## 258. Ritmo das chegadas: de 5 a 14 dias (nov/2026)
Pedido: as chegadas sorteadas (depois do 3º gato) entre 5 e 14 dias, ao acaso; nada menos que 5.
Decisão: `arrivals.json: pacing` com uma fase só, `everyDays: [5, 14]` (saem as fases de 2–3 dias até o dia 21 e de 4–7 depois). `minDaysBetween` sobe de 3 para 5 (decisão 257): nenhuma chegada, da fila ou escrita à mão, começa menos de 5 dias depois do fim da anterior. O debug continua começando na hora.

## 259. Pedidos dos amigos com visita; a tigela serve quem entra depois (nov/2026)
Pedido: o pedido da Dona Neusa aparecia só como aviso de manhã ("ficou ruim"); esses pedidos devem mostrar a pessoa indo ao café e falando, entre 9h e 12h. Ela também pedia um vaso de tulipas que não dava para comprar. E a rotina "Encha a tigela de ração" ficava em 2/3 com a tigela já cheia.
Decisão: `requests.json: visitHours` (["09:00", "12:00"]). O pedido sorteado de manhã fica marcado (`RequestsState.visit`: id, dia e minuto sorteado entre as horas); na hora, com ela no café, a sessão chama o roteiro `scr.request_visit` (o NPC "@visitor" entra pela porta, fala a intro no balão de fala com o retrato, passo `requestIntro`, e sai). Só no fim do roteiro o pedido abre (linha no balão). Sem ela no café até o fim das horas, a visita passa para o dia seguinte. As intros ficaram sem o nome na frente (o balão de fala já mostra quem fala); o agradecimento continua no aviso. Pedido de pôr ou trazer item só com o item à venda (`itemUnlocked`; as tulipas, depois da inauguração). Tigela: o gato que entra no café depois de ela encher (saiu do cercadinho, chegou) come da tigela de hoje sozinho (`cat.fed` com `late`, sem gastar energia).

## 260. Louça e fornada: onde soltar, sem misturar, contadores (nov/2026)
Pedido: a fornada (bolo inteiro) ia até em cima do arranhador; sem pia nem mesa livre, não dava para largar a xícara ou o prato; dava para pegar um pedido pronto com louça suja na bandeja (e entregar errado); e ver a capacidade da pia e da bandeja.
Decisão: soltar algo numa célula com móvel sem tampo (arranhador, caminha, vaso) não dá; a fornada só vai em mesa ou balcão livre (tags table, stand e bar), nunca em equipamento ou chão. Com o E, louça (suja ou com pedido) também vai no chão livre da frente (antes, só clicando na célula). Louça suja e pedido pronto não vão juntos, nas mãos nem na bandeja (problema `mixed_dishes`). A dica do E mostra o contador: "Pia 3/6" (louça na pia sobre a capacidade) e, com a bandeja, "Pegar 2/6".

## 261. Ritmo das receitas: uma conquista a cada 4 a 8 dias e as de estação só na época (nov/2026)
Pedido: na primavera, a conquista "Cardápio da estação" liberava 17 receitas de uma vez (de inverno, Natal, Halloween...), e com cerca de 7 clientes por dia vinha receita nova quase todo dia, sem tempo de trocar o cardápio.
Decisão: as conquistas de clientes desde a inauguração ficam espaçadas (35, 60, 90, 120, 150, 185, 220, 260, 300, 340, 385, 430, 475, 525, 580, 640, 700: a última perto de um ano de jogo); os ids continuam os mesmos (`milestone.customers_50` agora vale 90) e dois nomes que diziam o número mudaram ("Xícaras sem fim", "Sorrisos de sobra"). Receita de estação (`seasons` ou `window`) que ela nunca aprendeu fica trancada fora da época (`recipeStatus`): a conquista ensina só as da estação de agora, e as outras chegam com a tela de receita nova no primeiro dia da época delas ("Chegou a época delas"). Nos anos seguintes elas só voltam ao quadro com o aviso do cardápio da estação. Saves antigos: o que já foi aprendido continua.

## 262. No máximo 3 receitas novas por dia (fila) (nov/2026)
Pedido: mesmo espaçadas, várias receitas chegavam no mesmo dia (o primeiro dia de uma estação junta as de época com as das conquistas); no máximo umas 3 por dia. As receitas só precisam acompanhar os equipamentos que pedem.
Decisão: `milestones.json: recipesPerDay` (3). Receita com condição (`unlock`) só vale depois de aprendida (`recipe.known.<id>`; antes disso, `recipeStatus` = locked, e o equipamento e os ingredientes dela continuam fora da loja, então chegam junto com ela). A fila (`service.recipesToLearn`): as que já valem, na época, ainda não aprendidas, na ordem em que as conquistas foram alcançadas; `announceRecipes` ensina até recipesPerDay por dia (conta as aprendidas hoje) e as outras ficam para os dias seguintes. A conquista mostra só as receitas já aprendidas e avisa que as outras chegam nos próximos dias ou na época delas. Save de antes do registro do dia: ao abrir, tudo o que já vale entra sem aviso, como antes. Testes que montam o estado direto usam `tests/core/learn.ts` (aprende a fila de uma vez).

## 263. Pia: a lavagem só anda com o E e a louça fica na pia até ficar limpa (nov/2026)
Pedido: a louça sumia da pia antes de a barra terminar; e, depois de sair, bastava encostar na pia para a barra voltar a andar; deveria precisar do E.
Decisão: a lavagem anda só depois do E (`startWash` ou, parada, `resumeWash`; `sinkAction` = resume). Saindo da frente da pia, para (aviso "A lavagem parou: volte à pia e aperte E para continuar."); voltando, continua parada até o E. Ao abrir o jogo com louça lavando, também espera o E. A louça sendo lavada continua contando na pia (`sinkLoad` soma as esperando e as lavando: a dica "Pia 3/6" e a capacidade) e só sai dela limpa, quando a barra termina.

## 264. Fornada com estoque na vitrine: continua na lista do E, com a quantidade (nov/2026)
Pedido: no fogão, para fazer pão de queijo, aparecia "Nenhum cliente pediu nada deste equipamento agora." e não deixava fazer.
Decisão: a receita de vitrine com porções guardadas não sai mais da lista do equipamento (antes saía, "não assa outro à toa", decisão 254, e sem opção nenhuma vinha a mensagem de sem pedido). A lista (`service.prepareOptions`) mostra "Pão de queijo (4 na vitrine)" e, com estoque, a cena sempre pergunta (mesmo com uma opção só), para não fazer outra fornada sem querer. Fornada não precisa de prato limpo para começar (só para servir). Com estoque na vitrine e sem ingrediente para outra, o aviso é o de falta de ingrediente.

## 265. Mesa alta: só a célula de baixo tem tampo; controles de toque somem na seleção da reforma (nov/2026)
Pedido: um vaso de tulipas aparecia perto de uma mesa alta, mas preso à mesa de baixo (não dava para mover um sem o outro); e, na seleção dos tiles da reforma, os controles de toque atrapalhavam.
Decisão: `items.json: topBaseRow` nas mesas altas (1x2): só a linha de baixo recebe coisas em cima (`footprintOf`). Antes, as duas células recebiam; o vaso posto na de cima subia o tampo (30 px) a partir dela e ficava desenhado uma célula acima, longe da própria mesa, e ia junto com ela. A bancada de parede (deitada) e as mesas 2x2 continuam com todas as células. Save com o vaso na célula de cima: ao abrir, ele se sobrepõe à mesa e volta para a mochila (o conserto de saves que já existe). Na seleção da área do pintor, os controles de toque somem (a seleção tem os próprios botões).

## 266. Conquistas de receita com intervalo de 5 dias (nov/2026)
Pedido: com uns 20 clientes por dia, as conquistas de receita ainda vinham rápido demais (os números de clientes fixos não acompanham o café crescendo).
Decisão: `milestones.json: recipeGap` ({ days: 5, tracks: [customers_open] }): além do número de clientes, a conquista de receita dessas trilhas só chega 5 dias depois da anterior, uma de cada vez, a menor primeiro (`recipeGapWait`; `checkMilestones`). As 17 conquistas levam pelo menos uns 85 dias (quase um ano de jogo). As de antes da inauguração (6, 15 e 25 clientes) não esperam. Na aba Conquistas, a próxima com o número alcançado mostra "chega em N dias". Saves: o que já foi conquistado continua.

## 267. Receitas em dois anos: metas da estação (contador que zera) e o contador geral dobrando (nov/2026)
Pedido: mesmo com o intervalo de 5 dias, as conquistas encavalavam, podiam cair fora da estação da receita e o jogador não entendia a espera. Planejar dois anos de jogo, com metas por estação (um contador que zera a cada ano) e o contador geral dobrando.
Decisão: sai o intervalo (recipeGap, decisão 266). Trilhas novas `season_winter`, `season_spring`, `season_summer` e `season_autumn` (kind season, stat servedSeason: clientes desta estação, depois da inauguração; o registro dos dias passou a guardar 30, uma estação). Cada estação dá até duas conquistas: a meta de 200 clientes dá a próxima da fila da estação e a de 450 a seguinte; o que não sair fica para a mesma estação do ano que vem (a fila: 1º ano as duas primeiras, 2º ano as outras). A trilha só aparece na estação dela; com as metas da estação feitas, "Mais receitas dela no ano que vem!". Filas: inverno (chocolate quente + camomila / pain au chocolat / croissant de amêndoa / croissant de carne), primavera (torta de morango + chá gelado de frutas vermelhas / bolo de morango / peixinho de morango / croissant de frango + cupcake de gatinho), verão (chá gelado de limão + sorvete / croissant + água de coco / bolo de limão + peixinho / cupcake de baunilha + macarons), outono (latte de abóbora + pão de mel / torta de maçã + matcha / peixinho com glacê + croissant de calabresa / macarons de gatinho). Contador geral (sempre o dobro): chá preto 15, suco de laranja 30, latte na inauguração, pão de queijo 60, chá verde 120, suco de morango 240, limão 480, bolo de chocolate 960, pão 1.920, cookie 3.840. Receitas de festa (panetone, rabanada, as cinco de Halloween, pirâmide de macarons): `unlock: { business: inaugurated }`, chegam na primeira festa depois da inauguração (a janela delas). Saem as conquistas de 50, 100, 120, 130, 150, 160, 180, 200, 220 e 250 clientes (os ids não voltam). Save antigo: conquista de receita cujas receitas ela já sabe fica conquistada no dia em que aprendeu.

## 268. Quadro do cardápio mais visual (nov/2026)
Pedido: a receita aberta tinha texto demais e não dava para saber como fazer o premium; reduzir texto e espaço, com moeda ao lado de todo preço; anotar o que falta logo abaixo da lousa; capacidade numa linha curta; louça limpa no fim.
Decisão: a receita aberta virou uma conta com os ícones dos ingredientes (quanto cada um rende, = quantas porções), uma faixa amarela do premium (preço premium e a troca ingrediente comum → premium, com quanto a despensa rende; o jeito alternativo mostra o equipamento e os ingredientes; `service.premiumView`), etiquetas pequenas (etapas, estação, fornada), só o lucro e o botão. Saíram a lista de ingredientes por nome, custo e venda, as linhas de rendimento e o "Esgotado: faltam ingredientes" (fica só o motivo que os ícones não mostram: equipamento, louça). Moeda do HUD em todo preço (lista, lousa, premium, lucro). Topo: botão de anotar embaixo da lousa; "Capacidade: N clientes (X em pé / Y sentados)" (texto, sem ícones: ficaram ruins); a linha da comida saiu; a louça limpa foi para o fim.

## 269. Isolados à espera da consulta, dias dos automáticos e desconto no upgrade (nov/2026)
Pedido: gato novo no cercadinho, sem consulta (a clínica fecha aos domingos e às 18h), aparecia como "em recuperação"; saber quantos dias restam nos potes automáticos; o upgrade da tigela e da caixa de areia precisa sair mais barato que comprar o automático novo.
Decisão: a linha do cercadinho é `pen_wait` ("Alimente os gatos isolados") quando todos só esperam a consulta de entrada; com alguém operado ou em tratamento, continua `pen_food` (comida e remédio). Perto do pote ou da caixa de areia automáticos, a dica do E sempre mostra os dias guardados ("Ração guardada · 7 dias"; com a ração ou a areia na barra, "Encher a tigela · 7 dias"). `items.json: upgrades.groups[].discount` (0,2 na tigela e na caixa de areia; o robô garçom e os outros grupos sem desconto): o upgrade paga a diferença de preço com 20% de desconto + a taxa (tigela → pote automático: 119 contra 150; caixa → automática: 137 contra 180).

## 270. Tipografia: Pixelify Sans nos números e títulos, Nunito nos textos (nov/2026)
Pedido: o jogo estava com cara de amador; a fonte de sistema (Trebuchet MS) em toda a interface, sem relação com o pixel art, era o primeiro sinal (docs/PLANO_POLIMENTO.md, fase 1). Entre as opções testadas em print (Pixelify Sans + Nunito, Fredoka, Pixelify em tudo, VT323, Silkscreen, Jersey 10, Tiny5, DotGothic16, Press Start 2P), a Beatriz escolheu Pixelify Sans + Nunito.
Decisão: Nunito (600) é a fonte padrão de toda a interface e do texto desenhado no canvas (dicas do E, balões, mini games); Pixelify Sans (600) nos números e títulos (hora, moedas, contadores, preços, títulos dos painéis, nome de quem fala, título do jogo). As duas vêm embutidas pelos pacotes @fontsource (latin, funcionam offline, inclusive na Steam); a cena de carregamento espera as fontes antes de desenhar texto no canvas. Licença OFL 1.1 (CREDITS.md). O "5" da Pixelify parece um "S" em tamanho pequeno: vale ficar de olho nos contadores.

## 271. Interface mais limpa: HUD num painel, faixa de teclas só no prólogo, fala alinhada, entrada dos painéis (nov/2026)
Pedido: continuar a fase 1 do plano de polimento (docs/PLANO_POLIMENTO.md) e arrumar o nome de quem fala, desalinhado na caixa de fala.
Decisão: hora e moedas, nota do café e energia viram um painel só (`.hud-stack`), na mesma largura, separados por uma linha fina; ele fica transparente inteiro quando a personagem passa por baixo. A faixa de teclas do rodapé aparece só no prólogo (as teclas ficam no Como jogar); as dicas dos modos de posicionar e mover e a da fala continuam. O nome de quem fala sai da borda e fica dentro da caixa, na coluna do texto, alinhado ao topo do retrato. O emoji do botão "Anotar o que falta" virou o ícone do jogo. Painéis, celular, caixa de fala, balão e menus entram com um esmaecer curto (0,12 a 0,14 s; desligado com "reduzir movimento"); a animação usa translate/scale, sem desfazer o transform de quem se centraliza com ele.

## 272. Fim da fase 1: caixa de fala compacta e ícones do celular em pixel art (nov/2026)
Pedido: terminar a fase 1 do plano de polimento.
Decisão: a caixa de fala fica mais estreita (até 460 px, centrada), mais baixa e com o retrato menor (40 px), sem o espaço vazio de antes. Os seis apps do celular que usavam desenho em CSS (Horário, Calendário, Notas, Café em números, SocialVilla, CatPay) ganham ícones do PixelLab no estilo dos objetos (30 gerações); o Calendário é a folha em branco com o número do dia por cima, na fonte pixel. Os caminhos ficam em `data/phone.json: apps`.

## 273. Guia de estilo, fase 0 do polimento (nov/2026)
Pedido: deixar a refação dos personagens por último e fazer antes tudo o que der.
Decisão: `docs/GUIA_DE_ESTILO.md` vira a regra para o que entra no jogo: escala em tiles, proporção dos personagens, itens na mão, objetos, mapas, interface, movimento e texto. A medida da cabeça segue as referências escolhidas pela Beatriz (Tião, Fernanda e os clientes 01, 03, 04, 09 e 10). Estão fora do padrão, com o rosto maior, a protagonista, a corretora, a Gabi, a Dona Neusa e os clientes 02, 05 e 08; eles serão refeitos por último (fase 2). `npm run lineup` põe todos os personagens lado a lado, alinhados pelos pés e com as referências marcadas, para conferir um personagem novo antes de aprovar.

## 274. Itens presos às mãos, fase 3 do polimento (nov/2026)
Pedido: a vassoura e a bandeja não encaixavam na mão da personagem.
Causa: cada roupa da protagonista foi desenhada à parte e põe as mãos num lugar diferente (no moletom, de lado, as mãos ficam bem mais à frente que no vestido), mas o jogo usava um ponto fixo por direção.
Decisão: `npm run hands` mede as mãos na máscara da pele de cada quadro das poses de segurar (bandeja, colo e ação), por roupa e direção, e grava `data/hand_anchors.json`. A bandeja, a louça, o gato no colo, as caixas e a vassoura ficam presos a esse ponto no quadro de agora (`Player.handPoint()`) e acompanham o passo. De lado, a bandeja vira junto com ela (a de perspectiva, espelhada para o lado em que ela olha) e fica na altura do peito, sem cobrir o rosto; o gato no colo fica com o corpo nos braços, não em cima deles. A vassoura vai inteira na frente do corpo e mais deitada (antes, o cabo passava por trás e parecia atravessar a personagem). Sem medida (caminhada comum), continua o ponto fixo de antes.

## 275. Movimento, fase 7 do polimento (nov/2026)
Pedido: fazer antes dos personagens tudo o que não depende de arte nova.
Decisão:
- **Caminhos naturais:** os NPCs (cenas, passeios, quem atravessa a rua, quem vai embora) andam em linha reta, também na diagonal, até o ponto mais longe do caminho que dá para alcançar sem raspar num móvel (`smoothPath` em `src/core/path.ts`), em vez dos degraus da grade. A caminhada usa a direção que mais pesa no trecho. Os clientes continuam pelas esquinas, por causa das mesas.
- **Respirar parado:** a protagonista e os NPCs em pé, sem animação tocando, sobem o corpo 1 pixel do jogo e voltam, num ciclo de 2,8 s, cada um no seu tempo (`src/game/breathing.ts`). Sentada, não.
- **Câmera suave:** segue a protagonista com um leve atraso; ao trocar de mapa ou de cômodo, começa já no lugar dela.
- **Resposta ao servir:** moedinhas pulam de quem paga, e a bebida quente solta vapor no anel de consumo.

## 276. Texto, fase 8 do polimento (nov/2026)
Pedido: mostrar mais por ícone e falar menos (aprovado pela Beatriz na lista de antes e depois).
Decisão:
- **Explicações mais curtas:** upgrade da assistência ("Troca o móvel por outro do mesmo tipo, no mesmo lugar. Você paga a diferença + [moeda] 5 do serviço."), horário de funcionamento, mochila, vitrine, móveis fora do lugar ao carregar, obras do Tião e sujeira pesada. Este último deixou de dizer em que aba comprar: achar onde comprar faz parte do jogo.
- **Faixas de teclas desenhadas:** ao posicionar, mover, escolher o móvel, marcar a área da obra, nas falas e no prólogo, cada tecla é uma tecla desenhada (Pixelify, em relevo) com uma palavra ao lado: **[Enter] Pôr · [G] Girar · [I] Guardar · [Esc] Cancelar** (`src/game/ui/keyHint.ts`; texto no formato "tecla: ação · ..."). No toque continuam as frases dos botões.
- Os avisos de cerca de 100 caracteres (gato doente, fiado na clínica, gostos no SocialVilla) ficam como estavam.

## 277. Mapas, fase 6 do polimento: piso novo, clínica em cantinhos e mercado com corredores (nov/2026)
Pedido: tirar a grade do piso e a cara de "tabuleiro" do mercado e da clínica; no mercado, corredores de verdade, nada solto.
Decisão:
- **Piso** (PixelLab, `create_tiles_pro` sem borda escura, 15 gerações): lajota creme no mercado (`market_chao_c`) e vinil sálvia na clínica (`vet_piso_vinil`), cada um com 2 variações sorteadas por célula. O brilho que repetia em grade sai no import (`remapColors`).
- **Clínica em cantinhos:** exame à esquerda (pia, banho, mesa, carrinho; a Fernanda atende de frente para a mesa), gaiolas no fundo, espera à direita.
- **Mercado:** paredes dos lados (faixa fina, sem piso por fora); duas fileiras de prateleiras de corredor com o expositor de perfil nas pontas; estante contínua de hortifrúti na parede da esquerda; ilha de bancas à direita com corredores em volta; freezers, pães, ovos e geleias perto do caixa; carrinho e cestos na entrada. Saíram os carrinhos empilhados, os caixotes soltos, os vasinhos e as placas penduradas.
- **Arte nova do mercado** (PixelLab, 172 gerações no total): freezer de ilha, 16 itens pequenos, a prateleira de corredor e o expositor (endireitados de frente e girados para os lados, `create_8_direction_object`) e as bancas de hortifrúti de perfil em tamanho grande. Teste que não entrou: a geladeira de perfil (vira um painel liso na nossa câmera).
- **Mapa:** objetos ganham `flipX` (espelhar); `shiftX` e `flipX` valem também para a parte da arte que sobe acima da peça; a sombra de contato segue o `shiftX`.
- A regra da perspectiva e do "nada solto" foi para o guia de estilo (seção 5).

## 278. Mapas, fase 6 do polimento: praça, beco e neve da rua (nov/2026)
Pedido: continuar a fase 6 (nada solto) na rua, na praça e no beco.
Decisão:
- **Praça:** saem as 17 mudinhas soltas na grama; o escorregador encosta no balanço (o parquinho) e a pipoca vai para o lado do cachorro-quente. Feito no gerador (`scripts/map-rua-extra.ts`), depois do sorteio, para as outras árvores não mudarem de lugar.
- **Beco:** o muro ganha as duas portas dos fundos das casas (`beco_porta`, `inWall`), cada uma com o seu cantinho encostado no muro (caixote e vaso; lixeira e sacos); os sacos soltos no meio do chão vão para o monte da caçamba.
- **Rua:** o monte de neve deixa de ser uma bola e vira um montinho baixo e irregular na beira da calçada (`snowPile` no import, por código).

## 279. Logo e tela inicial, fase 5 do polimento (nov/2026)
Pedido: tirar a cara de amador da primeira impressão (o título era só a fonte com sombra e o "toque para começar" uma pílula).
Decisão:
- **Logo:** o emblema é o frajola de um olho só das fotos da Beatriz, segurando um biscoito com patinha, no estilo dos retratos dos NPCs (PixelLab, Pro Flash 128x128 com o retrato da Fernanda como âncora; uma edição do rosto), retocado à mão por ela no Pixelorama (as manchinhas na faixa branca e a mancha do nariz). Fica num medalhão redondo com borda de madeira, em cima do nome. O nome é escrito por código (Pixelify Sans, creme com contorno marrom e sombra mel), para as letras nunca saírem tortas.
- **Tela inicial:** o fundo continua a rua animada; o logo entra devagar; o "toque ou clique para começar" perde a pílula e pulsa; os botões viram placas de papel com borda de madeira, com destaque no escolhido; tudo cabe na tela.
- A abertura já era uma cena (a Tekinha, o celular com o anúncio), e ficou como está.

## 280. Contornos padronizados, fase 4 do polimento (nov/2026)
Pedido: todo objeto com o mesmo contorno (guia de estilo, seção 4: marrom-escuro fino).
Medição: das 574 peças, 379 já tinham o contorno marrom; 129 não têm contorno de propósito (paredes, pisos, neve, sujeira, janelas, o meio dos balcões que se emendam); 44 tinham contorno preto ou cinza (quase todos os móveis antigos do café, a lousa da rua, o pote de biscoitos, o freezer e os expositores do mercado, as mudinhas, os globos de Natal); uns 10 não tinham contorno nenhum (as geladeiras, a gôndola pet, a vitrine).
Decisão: uma etapa no import (`scripts/import-pixellab.ts`, listas `OUTLINE_RECOLOR` e `OUTLINE_ADD`, por nome do catálogo), sem gerar arte: a borda escura das peças de contorno preto ou cinza vira marrom, do mais escuro (#1e0f06) ao marrom do guia (#5c3420), guardando a diferença entre os tons; nas peças sem contorno, o anel da borda vira marrom-escuro. Só a borda de fora muda (a que encosta no transparente de fora da peça): o miolo e os vãos de dentro ficam iguais, por exemplo os doces atrás do vidro da vitrine, que não ganham contorno (pedido da Beatriz). Plantas e folhagem, o expositor de doces e o novelo ficam de fora do contorno novo (com borda em cada folha ou miúdos, ficavam pesados). Ficaram 46 peças; a tigela de água cheia (folha pixellab_cheios, feita à mão, sem script) e as lousas das outras estações ficam para quando forem refeitas. Peça nova: entrar numa das listas.

## 281. Personagens no padrão: a Gabi refeita, fase 2 do polimento (nov/2026)
Pedido: refazer os personagens fora da proporção (cabeça grande), começando por um teste com a Gabi.
Decisão:
- **O padrão é a cliente 04** (npc.customer_04): proporção, traço e contorno, e ela está bem de frente. Todo personagem refeito parte do quadro de frente dela (edição Pro Flash trocando só cabelo, rosto e roupa); a frente é aprovada antes de girar e animar. Gerar do zero (v3 por texto) saiu cabeçudo, e pedir "cabeça menor" deixou esguio demais.
- **Gabi:** mesma Gabi (castanho-claro longo, franja, presilha de flor), roupa delicada e adulta (cardigã rosa-antigo, blusa creme, saia midi bege, botinhas). Girada para 4 direções (v3 com a frente como referência); andar pelo modelo de caminhada (frente, lado e, de costas, pelo modo skeleton-v3, porque o modelo comum desenhava de frente; o outro lado espelhado); acenar e duas poses de segurar (o café na linha 5, a caixa na linha 6; antes as duas usavam o mesmo quadro). Kit `fullBox` em `scripts/import-npcs.ts`, pasta `assets/_pixellab/personagens/gabi2/` (a `gabi/` é a antiga). 35 gerações com as tentativas.

## 282. A Jacque refeita no padrão (nov/2026)
Pedido: refazer a Jacque, que estava cabeçuda e larga, depois da Gabi.
Decisão: primeiro a ficha aprovada pela Beatriz (pele, cabelo preto cacheado na altura do ombro com só um pouco de volume, óculos redondos de armação grossa, argola no septo e nada na boca, camiseta preta com gatinho branco, calça jeans preta, coturno, pulseira); a frente feita do quadro da cliente 04, com a figura antiga da Jacque como imagem de referência das cores (as cores vieram certas de primeira); depois girada, andar (costas pelo skeleton-v3), acenar, a pose de mãos juntas e o retrato (do retrato da Fernanda, com a figura nova como referência de cor). Pasta `assets/_pixellab/personagens/jacque2/`; a `jacque/` antiga, com o piercing corrigido à mão, fica guardada. 25 gerações.

## 283. A corretora refeita no padrão (nov/2026)
Pedido: a corretora depois da Jacque.
Decisão: ficha aprovada (chanel castanho-avermelhado na altura do queixo, blazer azul-acinzentado com broche vermelho e crachá, camisa branca, saia lápis azul-marinho, sapato baixo); frente a partir da cliente 04 com a figura antiga como referência de cor; girada, andar (costas pelo skeleton-v3), acenar, e as duas poses que antes eram o mesmo quadro de mãos juntas agora com objeto: o molho de chaves levantado (linha 5) e a prancheta (linha 6, kit `fullBox`); retrato do da Fernanda com a figura nova como referência. Pasta `assets/_pixellab/personagens/corretora2/`. 27 gerações.

## 284. A Dona Neusa refeita no padrão (nov/2026)
Pedido: a Dona Neusa depois da corretora.
Decisão: ficha aprovada (coque branco-acinzentado, óculos redondos finos, cachecol vermelho, cardigã verde-oliva, saia longa roxa); frente a partir da cliente 04, um pouco mais baixa (110 px) e cheinha, por ser idosa, com a figura antiga como referência de cor; girada, andar (costas pelo skeleton-v3), acenar com uma mão só (a antiga acenava com as duas), a xícara de chocolate quente (linha 5) e a bolsa (linha 6, kit `fullBox`; antes as duas eram o mesmo quadro); retrato: o feito do da Fernanda saiu jovem demais e foi refeito a partir do retrato antigo dela (já idoso, com rugas), com a figura nova como referência de cor (olhos castanho-claros, óculos finos, cachecol vermelho vivo). No quadro da bolsa vieram riscos de "susto" soltos em cima da cabeça, tirados por código (só fica o maior grupo de pixels). Pasta `assets/_pixellab/personagens/neusa2/`. 27 gerações.

## 285. Os clientes 02, 05, 07 e 08 refeitos no padrão (nov/2026)
Pedido: refazer os clientes fora do padrão (rosto maior) depois dos NPCs; a cliente 07 com a pele morena; sentados sem cadeira.
Decisão: frente de cada um a partir da cliente 04 (mulheres) ou do cliente 01 (homens), com a figura antiga como referência de cor; girados, andar (costas pelo skeleton-v3) e sentar. O sentar é o movimento de sentar do skeleton-v3 (8 quadros), pedido **sem cadeira**: o jogo desenha a cadeira do mapa por baixo e alinha o cliente pelos pés. A folha usa os 2 últimos quadros, já sentado (kit `customer2` em `scripts/import-npcs.ts`, pastas `cliente<n>_v2`, que substituem as antigas). Na primeira tentativa o sentar de lado do 02, 05 e 07 veio com cadeira e foi refeito. A pele morena do 07 foi trocada por código (troca de paleta, sem mexer nas cores da roupa). Os clientes 01 e 05 continuam com a cabeça um pouco maior; a Beatriz aceitou assim.

## 286. O contorno do Tião corrigido por código; ele e o cliente 09 ficam com o desenho antigo (nov/2026)
Pedido: refazer o Tião (contorno claro e acinzentado) e o cliente 09 (mais largo e baixo que os outros).
Decisão: as frentes novas, editadas da frente do cliente 01, saíram limpas e genéricas: perderam a personalidade dos antigos (o Tião com tinta nos braços e boné surrado, o 09 com o olhar firme, a barba cheia e o corpo forte). A causa foi pedir o sombreado e a pose "exatamente" iguais aos da base, mais uma expressão calma. Ficam os desenhos antigos. No Tião, o import dos NPCs (`outline: true` em `scripts/import-npcs.ts`) pinta de marrom-escuro a borda de fora de cada quadro (a medida da borda foi de 51 para 20, a dos clientes fica entre 17 e 22), sem mexer no desenho por dentro. O 09 já tinha o contorno escuro e fica como está. As 12 gerações das duas frentes ficaram sem uso (pastas `tiao2` e `cliente09_v2`).

## 287. Dois NPCs novos: a Camila e a Núbia (nov/2026)
Pedido: duas personagens novas, parecidas com pessoas reais das fotos da Beatriz. A Camila trabalha numa ONG e decide ajudar na causa; a Núbia é a moça fofa que vai a todos os eventos, adora todos e os gatos, e um dia vira moradora. Os roteiros ainda vão ser escritos.
Decisão: as fotos não vão ao PixelLab; os traços entram descritos na ficha. Frente a partir da cliente 04, girada, andando, acenando com uma mão e com retrato a partir do da Fernanda. Só poses normais, sem nada na mão (kit `walkWave` em `scripts/import-npcs.ts`). Camila: vestido midi florido creme, pele morena clara e contorno acertados por código, olhos abertos refeitos por inpaint só do rosto (com a cliente 04 e a Gabi como contexto, para o olho sair no estilo dos outros); a versão sorrindo de olhos fechados fica guardada como expressão. Núbia: camisa de linho sálvia, calça pantalona de alfaiataria creme, bolsa transversal preta, cabelo longo cacheado caramelo e aparelho nos dentes. Consertos por código: a perna de trás da calça da Núbia veio rosada e cinza no andar (`nubia/calca.cjs`); a bolsa só aparecia no 1º quadro de lado e foi colada nos outros, presa ao quadril (`nubia/bolsa.cjs`), só andando para a esquerda: para a direita, a bolsa fica do outro lado do corpo e não aparece; o 2º quadro do aceno da Camila tinha um borrão e virou cópia do 1º. Ainda não entram no jogo (sem `data/npcs.json`, falas nem eventos). 42 gerações.

## 288. Os gatos pedem para brincar em dias diferentes (nov/2026)
Pedido: com a casa cheia de brinquedos, todos os gatos pediam a varinha no mesmo dia (os que chegaram ou brincaram juntos tinham a mesma conta). Exigir brincadeira continua; o pedido só precisa se espalhar.
Decisão: com brinquedo suficiente, o intervalo de cada gato ganha um desvio de -2 a +2 dias (`care.play.spreadDays` em `data/health.json`), tirado do id dele e do dia da última brincadeira: fixo até a próxima vez (repetível, nada novo no save) e diferente a cada ciclo (`playOffset` em `src/core/care.ts`). O intervalo nunca fica abaixo de 2 dias. Sem brinquedo suficiente, o pedido continua diário para todos.

## 289. Cada gato fica sujo no seu ritmo (nov/2026)
Pedido: quando a areia acabou, todos os gatos ficaram sujos ao mesmo tempo (a mesma causa da decisão 288: todos seguiam a mesma conta de higiene).
Decisão: a queda diária da higiene varia ±1 por gato e por dia (`care.hygieneSpread`) e a perda de um dia sem areia limpa varia ±8 (`care.litterSpread`, em torno de `litterMissed` 16, nunca menos que 1), com o mesmo sorteio fixo por gato e por dia da 288 (`catSpread` e `litterLoss` em `src/core/care.ts`). Com o tempo, cada gato fica com a sua higiene; sem areia, uns sujam mais rápido que outros, e o balão aparece em dias diferentes. O cocô no chão continua igual.

## 290. Gatos esperando a consulta de entrada: ração comum, estresse e aviso (nov/2026)
Pedido: com 4 gatos resgatados no cercadinho há 2 dias sem a consulta com a Fernanda, nada acontecia, e sem a latinha Recovery não havia como alimentá-los.
Decisão: (1) quem só espera a consulta de entrada (sem cirurgia nem tratamento) come também a ração ativa na barra, a mesma da tigela; a Recovery continua obrigatória no pós-cirurgia e no tratamento. Sem nenhuma das duas, o aviso pede "a ração na barra ou a latinha Recovery". (2) A partir do 2º dia desde o resgate (`clinic.intake.stressAfterDays` = 1), cada fim de dia ainda esperando tira 8 de felicidade (`stressHappiness`); chegando a zero, vale o descuido de sempre (perde afeto). A saúde continua dependendo só da comida. (3) De manhã, a partir do 2º dia, o aviso "Um gato novo ainda espera a consulta com a Fernanda, preso no cercadinho" (ou "{n} gatos novos"), sem dizer onde fica nada. A mensagem de comer no cercadinho agora diz a comida dada, e a tecla do cercadinho diz "Alimentar".

## 291. Adoção on-line pela SocialVilla e o filhote que vai sem castrar (nov/2026)
Pedido: com muitos gatos e o quintal ainda fechado, uma adoção mais lenta que a feira: a partir de 3 gatos, ela anuncia na SocialVilla; de vez em quando alguém aparece interessado em 1 ou 2 gatos, ela faz as perguntas de sempre (tela, sem acesso à rua; filhote ainda não castrado: quando castrar), agradece, e o gato vai para a nova família. Regra nova: adulto só vai castrado; filhote pode ir sem castrar até a data que a Fernanda indica para castrar. A feira na praça ficou para depois.
Decisão: `src/core/adoptionOnline.ts` (puro) com `data/adoption.json: online`. Com `minCats` (3) gatos que podem ir, a ideia (fala dela, pela fila de momentos) e todos os que podem ficam anunciados sozinhos (post de anúncio; quem entra depois ganha post novo). Um interessado a cada `visitEveryDays` (3 a 6, sorteio repetível pelo dia), com 1 gato ou, com `twoCatsChance` (30%), 2; ele espera ela no café entre `visitHours` (9h e 18h): um rosto de cliente aparece perto dela, acena, conversa (sempre dá certo; a conversa é educativa) e sai pela porta com os gatos. Post de adotado; `newsAfterDays` (3 a 7) depois, a notícia da família (uma por família, com os nomes). Interessado num gato que adoeceu desiste na manhã seguinte e outro é marcado. Quem pode ir (on-line e feira, `GameSession.adoptionReady`): junto da turma, sem doença e castrado, ou filhote antes da idade de castrar (o que antes travava como "aguardando idade"); a condição `catsReady` da feira usa a mesma regra. Save v43 (`adoptionOnline`; saves antigos começam sem a ideia).

## 292. Sem o miado na visita da Dona Neusa; conversas sempre viradas uma para a outra (nov/2026)
Pedido: o fim da primeira visita da Dona Neusa falava de um miado lá fora, de quando o Botinhas chegava logo depois dela (hoje ele chega no prólogo); e, nas conversas, as duas precisam estar viradas uma para a outra, sempre.
Decisão: a linha do miado saiu de `dlg.neighbor_coins`. A Dona Neusa (`scr.neusa_visit`) e quem vem fazer o pedido de amigo (`scr.request_visit`) agora vão para o lado dela (`npcBeside`), como a Gabi e a Fernanda na CED. Regra geral, em toda fala (`WorldScene.faceTalkers`): a personagem se vira para quem está falando (e, na vez dela, para quem falou por último na conversa, até 6 tiles), e os NPCs perto se viram para ela, como já faziam.

## 293. O cardápio mais largo e sem vermelho; as metas do começo sem buraco (nov/2026)
Pedido: no quadro do cardápio, as pílulas vermelhas do ingrediente em falta poluíam mais do que ajudavam, e tudo ficava espremido; jogando do zero, depois de montar a cafeteira não havia meta até o dia seguinte, e a linha "Atenda 15 clientes" aparecia sem dizer que é preciso montar o cardápio.
Decisão: na meta "Mesa e cadeira", encomendar a mesa e a cadeira ficam no mesmo nível (`together`, sem um passo em destaque). O quadro do cardápio ficou mais largo (290 px, os outros painéis seguem com 190) e o ingrediente que falta mostra só o número em terracota, sem a pílula cheia (a bolinha da linha já diz que falta). A meta "Mesa e cadeira" entra no mesmo dia da cafeteira (antes, só no dia seguinte), e a fala da cafeteira diz o próximo passo ("ninguém toma café em pé... preciso de uma mesa e uma cadeira"). A linha "Atenda N clientes" só aparece com o café atendendo (depois do primeiro cliente); com o quadro vazio, ela vira "Monte o cardápio no quadro (sem ele, ninguém pede)".

## 294. Tarefa "Compre os ingredientes do cardápio" (nov/2026)
Pedido: se ela põe uma receita no quadro mas não compra os ingredientes, uma meta para isso.
Decisão: com receita no quadro e nenhuma saindo por falta de ingrediente na despensa (`ServiceFlow.menuNeedsIngredients`), o balão mostra a tarefa "Compre os ingredientes do cardápio" (sem dizer onde comprar). Com compras de ingrediente ainda na mochila, vale a tarefa da despensa ("Guarde na despensa: ...") no lugar dela.

## 295. A lista de novidades rola; o Horário e o Café em números chegam depois (nov/2026)
Pedido: na tela "Novidade!" com muitos itens não dava para rolar; o app Horário só depois do primeiro cliente e o Café em números só depois da inauguração. E a fala do primeiro cliente dizia que ele "foi embora sorrindo", mas ele ainda estava consumindo.
Decisão: o painel da novidade é uma coluna flex e os grupos encolhiam para caber (cortados, sem nada para rolar); agora eles não encolhem (`.u-panel > * { flex: none }`) e a lista rola com o "Oba!" fixo embaixo. No celular, o Horário aparece com a flag `cafe.open` (o primeiro cliente) e o Café em números com `cafe.inaugurated` (antes disso, as conquistas aparecem só na tela de novidade). A fala do primeiro cliente virou "Meu primeiro cliente! Que alegria ver alguém tomando café aqui." (sem gênero, e ele ainda está lá).

## 296. A SocialVilla chega com a Gabi (nov/2026)
Pedido: o app SocialVilla aparecia sozinho com o primeiro amigo (a Dona Neusa, logo cedo), sem explicação; o momento sugerido e escolhido: a primeira visita da Gabi.
Decisão: na despedida da primeira visita (`dlg.gabi_bye`), a Gabi pede para ela seguir na SocialVilla ("Lá eu posto tudo da vila... e muita foto do Joca") e uma linha avisa "Novo no celular: o app SocialVilla". O app aparece com a flag `seen.scr.gabi_visit` (saves que já passaram da visita já têm), ou antes, se um anúncio de adoção on-line dela (decisão 291) for para o feed. Os posts dos amigos de antes ficam guardados e aparecem quando o app chega.

## 297. A meta da inauguração com "Inaugure" em destaque e os reparos separados (nov/2026)
Pedido: na meta da inauguração, o passo em destaque era "Faça os reparos do café com o Tião", com "Encomende a lousa" e "Inaugure o café no dia 26" embaixo, como se fossem partes dele. O título deveria ser inaugurar; embaixo, os reparos internos, os da fachada e a lousa.
Decisão: "Inaugure o café no dia 26" virou o primeiro passo (o destaque); embaixo, "Faça os reparos internos com o Tião", "Faça os reparos da fachada com o Tião" e "Encomende a lousa do café". Os reparos viraram passos próprios com a condição nova `repaired` (inside ou outside, `construction.repaired`); a inauguração continua precisando dos dois (o passo só conclui com todos feitos).

## 298. Mochila: o foco vai para as ações do item, sem rolar (nov/2026)
Pedido: ao clicar num item da mochila, levar o foco para onde se escolhe o que fazer com ele; e a mochila estava rolando.
Decisão: escolhido um item novo, a linha de detalhes (nome, para que serve e as ações) entra na vista e o primeiro botão de ação recebe o foco; o anel verde do controle (`padNav.focus`) só com o controle em uso (no mouse, ele aparecia junto da borda do item: dois destaques). A linha de detalhes fica presa embaixo da janela (sticky), sempre à vista. A despensa mostra uma linha de espaços vazios (antes três), crescendo com o que tem: com ela aberta, a mochila cabe sem rolar.

## 299. Botões dos mini games de mouse com o botão certo do controle (nov/2026)
Pedido: no Remédio escondido, o botão dizia "Pronto (A)", mas apertar A não fazia nada.
Decisão: nos mini games de mouse, com o controle o A é o clique (espalhar a pasta) e o Pronto/Oferecer é o X (o tutorial do controle já dizia X). O rótulo do botão era calculado uma vez, quando ele era criado, antes de o cursor do controle ligar; ali o E ainda era o A. Agora os botões do mini game guardam o texto original e refazem a tecla quando o jeito de jogar muda (teclado, toque, controle, cursor ligado): com o cursor, "Pronto (X)". Vale para todos os jogos de mouse (`MiniGameScene.refreshHudLabels`, `setHudLabel`).

## 300. A letra da dica do E centrada na tecla (nov/2026)
Pedido: na plaquinha da dica, o "A" do controle ficava torto dentro do círculo verde.
Decisão: o texto era centrado pela caixa da fonte (com o espaço de acentos e descendentes), e a maiúscula da Nunito fica fora do meio dessa caixa (meio pixel para baixo, um quarto para o lado; com o zoom 2, aparece). Agora a letra é centrada pela tinta desenhada (`glyphNudge` em `src/game/InteractHint.ts`, medindo em 10x para não arredondar), no círculo do A e no quadradinho do E.

## 301. Convite da inauguração claro e pistas com lugar e horário (nov/2026)
Pedido: na conversa que convida para a inauguração não ficava claro que era um convite (era a conversa de sempre); as pistas eram vagas ("a Gabi almoça na praça", sem horário, e às 13h40 ela não estava) e quase todas falavam da Gabi.
Decisão: `openingPrep.invite` (sai `inviteHints`): na conversa que convida, no lugar da fala do dia, ela pergunta (`ask`: "Dia 26 é a inauguração do café! Você vem?"), o amigo responde (`yes`, por amigo) e conta onde e quando achar outro amigo que ela conhece e ainda não convidou (`whereabouts`, com o horário do passeio de cada um; sorteado pelo dia entre os que faltam; `session.inviteTalk`). Nos preparativos, o amigo ainda não convidado passeia todo dia (a pista não falha); os já convidados seguem com `friendWalkChance`.

## 302. Correções do teste de jogador novo (nov/2026)
Pedido: um teste jogando como quem nunca viu o jogo apontou incoerências e sobreposições nos dois primeiros dias; corrigir as principais.
Decisão:
- **Data da introdução:** o celular mostra "Terça-feira, 30 de novembro" (era "Quarta-feira, 24 de dezembro"): o dia seguinte é o Inverno 1 (quarta, "Dezembro" na fala) e o Natal fica no dia 25. O pedido das prateleiras não fala mais em "depois das festas" (ele sai antes do Natal).
- **Onde se compra:** na tela de novidades, o que não se encomenda pelo celular diz a loja ("Novo no Mercado da Vila": ração, areia; `statsApp.rewardKinds.itemShop`). A regra do que o Market lista virou `marketGroupOf` (`MarketApp.ts`), usada pelo app e pelo aviso.
- **Nada do que ainda não existe:** o aviso "Ficou sem areia limpa" só sai com caixa de areia no café ou à venda (a queda de higiene e o cocô do dia 2 continuam: são a história); a linha "compre uma varinha" (ou a escova) só entra na lista do dia quando a ferramenta está à venda. O balão em cima do gato continua.
- **Balde da goteira:** passo próprio na faxina ("Tire o balde da goteira", tag `bucket`), plaquinha "Tirar o balde" e `byHand` na sujeira (`DirtSpot`): sai com a mão livre ou com a vassoura, sem a varrida. Antes contava escondido em "Varra a poeira, os papéis e os cacos" (7/8 sem nada à vista).
- **Fala sem tampar quem fala:** com a personagem na parte de baixo da tela (pés abaixo de 250 px), a caixa de fala abre em cima, abaixo do painel da hora (`.dialogue.top`); decide ao abrir e fica até a conversa acabar.
- **Miudezas:** a barra de itens sobe um pouco quando a faixa de teclas está visível; a plaquinha do E desce para caber quando o alvo está no alto da tela; "Soltar a caixa aqui" fica acima da cabeça dela (`hintAbovePlayer`).

## 303. Começo mais leve: relógio parado no celular, 5 pedidos por dia, areia na primeira caixa (nov/2026)
Pedido: do teste de jogador novo, as sugestões de ritmo 4, 6, 7 e 8.
Decisão:
- **Relógio:** para também com o celular ou a mochila abertos (`GameUi.pausesClock`); antes só parava em falas, cenas e na pausa ("menus não param o tempo"). O mundo continua se mexendo; a prateleira do mercado e o quadro do cardápio não param o tempo.
- **Pedidos da vila:** `offersPerDay: 5` em `data/jobs.json` (começou em 3; na segunda rodada do teste a meta das 205 moedas levou dois dias e uma manhã, com as tardes vazias, e subiu para 5). Dos pedidos de todo dia que valem hoje, a vila oferece 5, sorteados pela semente do dia (a mesma lista o dia inteiro, outra no dia seguinte), com no máximo 2 da mesma pessoa antes de completar com os que sobraram (`dailyOffers` em `src/core/jobs.ts`). Os esporádicos entram além deles. Antes apareciam os 9 de uma vez. Nos testes o sorteio fica desligado, a não ser que peçam (`loadContent({ jobOffers: true })`).
- **Primeira caixa de areia:** a primeira do jogo já vem com a areia do dia (`session.place`); sai o passo "Compre areia e encha a caixa" da meta "Tudo que um gatinho precisa" e a Lia avisa que amanhã compra mais. As caixas seguintes vêm vazias, como antes.
- **Fim do dia 1:** antes de encher a tigela, a Lia avisa que depois vai para casa (`dlg.ready_to_feed`).

## 304. Ajustes da segunda rodada do teste de jogador novo (nov/2026)
Pedido: corrigir os pontos da segunda rodada (do dia 3 aos primeiros clientes).
Decisão:
- **Arrumar os caixotes:** os quatro pontos foram para as bancas de frutas e verduras (`pt.crate_*` em `data/jobs.json`); estavam na gôndola de mercearia.
- **Pedido com mini game:** o cartão diz "10 moedas + bônus" (`news.bonus`): as moedas do pedido são o mínimo e ir bem no jogo rende mais. Errar continua sem moedas (pagar ao errar deixaria repetir o pedido sem concluir para juntar moedas).
- **Plaquinha do E nos pontos de pedido:** "Pegar", "Entregar", "Varrer" e "Começar" no lugar de "Interagir" (pelo tipo do ponto: gives, takes, sweep, minigame).
- **Caixa com cafeteira e balcão:** ao posicionar da caixa, o que vai em cima de outro móvel (`placeOn`) sai por último; antes a cafeteira vinha primeiro, não tinha balcão e a fila parava.
- **Quadro do cardápio:** com ingrediente na mochila, uma linha avisa para guardar na despensa (`menuBoard.inBag`); a barra de itens some com o quadro aberto.
- **Novidades:** a tela espera o roteiro da cena acabar (`UiHandlers.sceneBusy`); abria entre o "Toc, toc" e a fala da Dona Neusa.
- **Esperar:** o botão fecha o balão de metas (ficava por cima da cena seguinte).
- **Plaquinha do E:** se cairia em cima da personagem, sobe para cima da cabeça (`InteractHint.show`, `avoid`).
- **Textos:** "Capacidade de clientes: 1", "Guardado na despensa. Pacotes: 1.", "+1 moeda", a notícia da neve sem "fim de semana" e a entrega com o horário (9h às 18h).
- **Ficou como estava:** os botões só com ícone da mochila (decisão anterior), a tela de novidades com muitos itens (já rola, com o "Oba!" fixo), soltar a xícara no chão longe do cliente (é a regra) e a pose de costas ao usar a cafeteira por cima.

## 305. Monogram em todo o jogo, em degraus nítidos (nov/2026)
Pedido: trocar a Pixelify Sans e a Nunito por uma fonte pixelada; depois de testar Pixel Operator, Monogram e VT323 no jogo, ela escolheu a Monogram em tudo, com os tamanhos ajustados.
Decisão: a Monogram (datagoblin, CC0, versão `extended`, com acentos) é a única fonte, embutida em `src/game/ui/fonts/`. Ela é uma fonte de grade exata (em 16 px, cada pixel dela é 1 px; maiúscula com 7 de altura, 6 de largura por letra) e só fica nítida quando o pixel dela cai num número inteiro de pixels da tela. Por isso a interface usa só quatro degraus, `--t1` a `--t4`, calculados para a tela de quem joga (`fontSteps` em `src/game/fonts.ts`: zoom inteiro vezes densidade do aparelho, arredondado ao pixel inteiro): `--t1` (etiquetas, onde antes havia 5 a 9 px) dá 8 px do jogo em 1280 x 720 e 10,67 px em 1920 x 1080; `--t2` (falas e leitura, antes 9,5 a 15) dá 16; `--t3` e `--t4` (títulos) dão 24 e 32. No celular, `--t1` fica em 13 px (na tela densa, o meio pixel quase não aparece). As alturas de linha passaram para 0.875, 1 ou 1.125 (linhas inteiras na grade), o espaço entre letras saiu e o negrito também (`font-synthesis: none`: o negrito de mentira borra). Os textos do Phaser usam 8, 16, 24 ou 32 px (`monoSize`: o pixel da fonte cai em 1 a 4 pixels do canvas de 1280). A fonte vale para a página toda e para os botões (antes, a barra de itens saía em Arial). A tecla do E da dica passou para 16 px, com o ajuste de centro (decisão 300) em meio pixel.
Consequência: em 1280 x 720 as etiquetas ficam menores que com a Nunito, em troca de nitidez; em 1920 x 1080 ficam do mesmo tamanho de antes. Os pacotes @fontsource da Nunito e da Pixelify continuam no package.json, sem uso.

## 306. Botões em níveis (primário, secundário, terciário, perigo, ícone) e menu principal mais enxuto (nov/2026)
Pedido: os botões estavam sem identidade (cada tela com borda, raio e cor próprios) e o menu principal tinha texto demais; botões com ícone para apagar, importar e exportar os saves.
Decisão: uma família só, `.menu-btn` em `src/game/ui/skin.css`, como teclas de madeira (borda de 1 px e a sombra embaixo da mesma cor; apertado, desce até a sombra). Níveis: secundário (o padrão, creme com madeira), primário (`.primary`/`.yes`, oliva: a ação principal da tela, uma só), terciário (`.tertiary`, só o texto pontilhado: fechar, limpar, tirar do carrinho), perigo (`.danger`, contorno terracota; `.danger.solid` preenchido, só no "Sim" de apagar) e ícone (`.icon`, quadrado de 18 px com o nome no title e no aria-label). Escolhido numa escolha (`.on` ou `aria-pressed="true"`): verde-claro com contorno oliva; nas abas do Market, do cardápio e dos apps, sem a tecla em volta. Os ícones (jogar, lixeira, exportar, importar, recuperar) são desenhados pixel a pixel em `src/game/ui/icons.ts` (12 x 12) e entram como máscara: a cor é a do texto do botão. Os botões do jogo (Market, loja e pagar, mochila, cardápio, celular, mural, consulta, confirmações, nome do gato, seleção de área, mini games) passaram para a família; das regras antigas do `ui.css` ficou só tamanho e disposição.
Menu principal: o Continuar mostra só "Dia N · X moedas"; "Carregar / recuperar saves" virou "Saves"; sem a linha de teclas embaixo; no cartão do save, a linha perde a hora e a data fica curta ("12/11, 00:44"); os botões ficam ao lado do texto (o slot vazio ocupa uma linha).
Consequência: botão novo usa `menu-btn` com o nível; o visual não se escreve mais por tela.

## 307. Ficha do "Meus gatos" mais enxuta e o "·" da Monogram no meio da linha (nov/2026)
Pedido: a ficha do gato no celular estava desalinhada (o gato centralizado numa coluna larga, barras começando em lugares diferentes no modo toque, linhas quebrando) e com texto demais.
Decisão: a ficha virou cabeçalho (o gato sentado ao lado do nome, do jeito com os dias no café e dos corações, sem o "10/10": o número fica no title) + as três barras numa grade (rótulo e barra em duas colunas, então começam juntas em qualquer tamanho de fonte) + as linhas de cuidado, todas com a bolinha na frente (comeu hoje / ainda não comeu também virou linha). Doente: a linha diz só a doença; a do remédio leva a contagem e a dose ("Remédio 2/5 · falta hoje"), igual para o remédio da castração. "Consulta de entrada feita" virou "Consulta feita". O texto fica na cor normal; a cor vai na bolinha (e no remédio que falta).
Fonte: o "·" da Monogram estendida era um pixel no alto da linha (parecia um acento grave). No arquivo do jogo (`src/game/ui/fonts/monogram-extended.ttf`, CC0, pode alterar) o pixel desceu para o meio da altura das minúsculas; vale para todos os "·" do jogo. O original segue em `assets/_originais_pacotes/fontes/`.

## 308. Robô de teste e correções do que ele e a jogadora de teste acharam (nov/2026)
Pedido: criar um robô que jogue vários dias sozinho e corrigir os defeitos achados até aqui.
Decisão:
- **Robô de teste:** `npx tsx scripts/qa/robo-jogadora.ts` abre o jogo num save (`scripts/qa/saves/`), joga dia a dia (pedidos da vila, compras, tarefas, atendimento, clínica) e grava registro, resumo e prints em `test-results/qa/robo/` (fora do Git). Sobe o próprio Vite, sem recarregar ao editar o código. Detalhes em `docs/QA_JOGAR_ERRADO.md`.
- **Pedidos de neve só no inverno:** `job.clear_snow` e `job.clear_snow_market` ganharam `{ "season": "winter" }`.
- **Jornal:** as manchetes sem dia marcado saem em rodízio (`newsForDay`), nunca a mesma em dias seguidos, e podem ter estação (`season`); a da neve e a do gato laranja (o texto fala em neve) são só de inverno.
- **Doença com estação:** `diseases[].season` em `data/health.json`; a Fungadinha da Neve só é sorteada no inverno (`pickDisease`). Precisa existir pelo menos uma doença sem estação.
- **Clínica:** falas próprias para gato que chega doente (`intake.helloSick`), para quem volta (`intake.helloAgain`) e para levar para casa com doença que passa (`intake.takeHomeSick`).
- **Plural:** `plural()` (`src/core/plural.ts`) resolve "(s)" e "(es)" pelo último número do texto ("1 moeda", "2 moedas"); aplicado nos mini games, na consulta, nas estatísticas e nos avisos.
- **Caça ao filhote:** o "Achou!" não sai mais da tela na borda.
- **Inauguração sem data depois do dia 26:** passou do dia 26 sem inaugurar, ela inaugura no primeiro dia em que tudo estiver pronto, e a data some: o passo vira "Inaugure o café" e não aparece como feito (`GoalStep.late`), a marcação sai do calendário (`hideWhen` com o dia 27) e o convite vira "Vou inaugurar o café! Você vem?" (`invite.late`). As três ligações de lembrete da Gabi não citam mais o dia (uma delas dizia que o dia 26 estava chegando já na primavera).

**Motivo:** o robô jogou do Inverno 9 à Primavera 29 e mostrou neve no jornal e doença de neve na primavera, e a ligação fora de hora.
**Consequência:** a primavera fica com duas manchetes em rodízio (falta conteúdo). O robô ainda joga mal alguns pontos (pula o mini game do remédio, não tira o gato do cercadinho, não gasta moedas): o que ele mostra de economia e de ritmo não vale como retrato do jogo. Os testes de fumaça do navegador (`npm run test:e2e`) estão com 9 de 20 falhando por coordenadas antigas (o mercado mudou de lugar depois deles): ficam para uma tarefa própria.

## 309. Bloco A do plano de mecânicas: lugar sem caminho, playground, setas do móvel e o robô (nov/2026)
Pedido: fazer o bloco A de `docs/PLANO_MECANICAS.md` (só código).
Decisão:
- **Lugar sem caminho (QA B2):** os clientes já desviavam dos móveis, mas com o caminho fechado andavam em L por cima deles. Agora `service.spots` só oferece lugares com caminho desde a porta de entrada (`service.json: entranceDoor`, `path.reachable`: uma busca só para todos os lugares; a cadeira, sólida, vale se encostar numa célula livre alcançável). Lugar fechado também some da capacidade.
- **Playground:** o quintal fica do outro lado de uma porta e os gatos só passeiam a pé: nenhum chegava aos módulos. `session.playgroundCats()`: com o quintal reformado e módulos lá, um gato por módulo (no máximo metade dos gatos do café), sorteado pelo dia, começa o dia perto de um módulo. Ele pode voltar andando ao salão.
- **Setas do móvel:** num quadro lento, o Phaser lia a fila de teclas duas vezes e uma seta andava duas casas com o móvel na mão (o teste "mover pelo teclado" falhava às vezes). As setas do fantasma vêm direto do navegador (`keydown` da janela, sem repetir ao segurar), e as apertadas antes de o móvel ir para a mão não contam.
- **Testes do navegador:** 19 de 20 já passavam; o que falhava era o defeito acima. O do jogo novo ganhou repetição no E de soltar a caixa (o primeiro às vezes chega com a fala ainda fechando). `E2E_PORT` roda a suíte em outra porta, sem pesar no 5173.
- **Robô de teste:** dá o remédio a todo gato que precisa (caixinha, cercadinho ou solto), pela regra do jogo (`medicineProblem`); o vigia de telas não pula mais o mini game do remédio enquanto a rotina joga. Com mais de 250 moedas sobrando e menos de 8 lugares sentados, encomenda mesa e cadeira no Market, pega as caixas, abre e posiciona. O gato sai do cercadinho sozinho no fim do isolamento (não era tarefa do robô).

**Motivo:** fechar o que o QA e o robô tinham deixado aberto antes das mecânicas novas.
**Consequência:** em 3 dias (Inverno 9 a 11), o robô cobriu 100% o comprimido e tirou "Perfeito!" todo dia, e pôs duas mesas com cadeira. Suíte do navegador: 19 de 20 na rodada inteira; os dois testes que falhavam às vezes passaram repetidos em paralelo (8 de 8 e 4 de 4).

## 310. Gatos no atendimento, frio no inverno e o vale-castração (nov/2026)
Pedido: bloco B de `docs/PLANO_MECANICAS.md`, com as escolhas dela: o bônus pelos corações e pela felicidade (todas as barras), com castigo de 10% para gato mal cuidado; frio só nos gatos que chegam (o café não esfria); o prêmio da Primeira CED é um vale-castração.
Decisão:
- **Gatos no atendimento (`src/core/catMood.ts`):** bem-estar do gato (0 a 100) = metade corações + metade a média de saúde, alegria e higiene. Contam os gatos soltos no mesmo cômodo do cliente e a até 3 células do lugar dele (o jogo informa onde os gatos estão: `session.setCatLocator`; o núcleo decide). Com bem-estar 70 ou mais, cada gato dá +15% de paciência (até +30%) e +25% de gorjeta (até +50%), e um coraçãozinho sobe de quem pagou (`customer.served: catTip`). Sem nenhum feliz e com algum abaixo de 40, a espera dura 10% menos. Números em `service.json: catBonus`.
- **Frio (`src/core/cold.ts`):** depois do prólogo, o gato aceito no inverno (ou com a condição `cold`, o ano todo) entra com frio (`cat.cold`, minutos já aquecido; no save, sem mudar a versão). Ele se esquenta sozinho em 4 horas de jogo se houver no café um móvel com a tag `cat:rest` (caminha ou almofada) num cômodo aberto; sem isso, não esquenta. Cada fim de dia com frio, a alegria cai 10. Meta no balão: "Monte um cantinho quente para {gato}", e com o cantinho, "{gato} está se esquentando"; na ficha do "Meus gatos", a linha "❄ Com frio". Configuração em `cat_profiles.json: cold`.
- **Vale-castração:** trilha nova `ced` (campanhas de castração terminadas, `cedCampaigns`) e a conquista **Primeira CED** (`milestone.ced_1`), com o tipo de prêmio novo `voucher` (`voucher.neuter`). O vale fica no save da clínica (`clinic.vouchers`); na consulta, a castração aparece como "Castrar com o vale-castração" e não custa nada (a conta anterior do fiado continua a ser paga). Usado, o vale acaba (`clinic.voucher_used`).

**Motivo:** fazer o carinho com os gatos aparecer no caixa, dar ao inverno o frio da história sem uma tarefa diária a mais e premiar a primeira campanha com algo do próprio tema.
**Consequência:** a disposição do salão passa a importar (caminhas e brinquedos perto das mesas). O jornal com os gatos de rua (B3) espera as frases dela; corações dos amigos (B5) e cozinha e sótão (B6) ficam para depois.

## 311. Gato à vista no Vila Hoje (nov/2026)
Pedido: B3 de `docs/PLANO_MECANICAS.md` (gatos de rua anunciados no jornal), com a preocupação dela: a notinha não pode se perder entre as notícias nem se confundir com os pedidos, e alguém deve avisar na primeira vez.
Decisão:
- Enquanto uma chegada espera ser achada (primeira etapa), o jornal do dia abre com a notinha dela, com o selo "🐾 Gato à vista" (`news.json: catNotes`). A notinha nunca diz onde o gato está. O jornal sai de manhã: a chegada que começa depois do início do dia só sai no jornal seguinte.
- Têm notinha as chegadas em que o gato está solto pela vila (pegadas, miado, o gato que guia, o preso no alto, o ruivo, a ninhada, o machucado e o gato da entregadora). As que um vizinho traz, a de dentro do café, a caixa e o cartaz do mural não têm.
- Nos dias com notinha ainda não lida, o app do jornal ganha a bolinha; abrir o jornal marca como lida (`catnote.read.<chegada>.<dia>`).
- Na primeira notinha do jogo, a Jacque (ou a Dona Neusa, se a Jacque ainda não apareceu) troca a fala do passeio pelo aviso do anúncio, uma vez só (`catnote.tipped`). Só avisa: se ela não encontrar ninguém, a notinha e a bolinha continuam lá.
- A notícia do gato laranja deixou de dizer "banco da praça" (revelava o lugar do gato ruivo).

**Motivo:** dar o clima dos gatos de rua pela vila e uma pista de que há um gato para achar, sem entregar onde.
**Consequência:** o jornal passa a valer a olhada diária. Notinha nova = uma entrada em `catNotes.notes` com o id da chegada (o `check` confere).

## 312. Recompensas por coração na amizade (nov/2026)
Pedido: B5 de `docs/PLANO_MECANICAS.md`. Os gostos de cada pessoa (o que ela gosta de ganhar) já existiam; faltava o caminho de volta: o que ela dá quando a amizade sobe. Escolhas dela: a receita dos 3 corações é a que a pessoa ama (revela o gosto); o Joca não dá a varinha (já se tem no começo); a Fernanda, que já dava o desconto de amiga da clínica, dá uma castração grátis por estação.
Decisão:
- Cada amigo tem três degraus (`friendship.json: rewards`, `src/core/friendRewards.ts`): **3 corações**, uma receita que a pessoa ensina antes da conquista (a receita aceita `{ "flag": "taught.<receita>" }` no unlock; se já sabe, ganha os ingredientes de 2 porções); **6**, um presente que já existe no jogo, de graça, na mochila; **10**, um favor que dura para sempre.
- Dona Neusa: pão de queijo, lírio-da-paz, um pote de mel na porta toda segunda. Gabi: café com leite, vaso de tulipas, toda sexta a partir das 14h o grupo do escritório (3 clientes que chegam sem esperar o intervalo). Joca: 3 petiscos, túnel de gato, 3 petiscos na porta todo sábado. Tião: croissant de calabresa, banco de jardim, 20% a menos na mão de obra de toda obra (os preços do Market já mostram o desconto). Fernanda: bolo de limão, cobertor de gato, um vale-castração na hora e outro a cada estação nova. Jacque: macarons de gatinho, cacto, uma família a mais em cada adoção da feira.
- Entrega: na próxima conversa (passeio, presente, festa, o Tião na obra), com a fala da pessoa e o aviso do que ganhou; o Joca entrega junto com a Gabi. Sem conversa até a virada do dia, a fala chega como mensagem na SocialVilla (`reward.<npc>.<corações>`) e o presente vai para a mochila. Nada se perde e nada trava.
- Na ficha do amigo na SocialVilla, a linha "Presentes" mostra os três degraus: o que já saiu pelo nome, o que falta como "?".
- Save: `friends.<npc>.rewards` (degraus entregues), `rushDay`/`rushLeft` (o grupo do dia) e `perkDay` (último favor semanal, ou a estação do vale), sem mudar a versão.

**Motivo:** dar um motivo para cuidar das amizades além dos corações na tela, usando só o que já tem arte.
**Consequência:** saves com amigos já com muitos corações recebem os degraus de uma vez, pela SocialVilla, na primeira virada do dia.


## 313. Camila e Núbia na vila (nov/2026)

**Motivo:** as duas já tinham arte (decisão 287), mas faltava o roteiro. O roteiro foi escrito em `docs/ROTEIRO_C3.md` e revisado por ela: a Camila é a empolgada e a Núbia é calma e fofa.

**Consequência:**
- **Camila** é da ONG Camomila. Entra no dia da campanha da CED (`scr.ced_meet`), apresentada pela Fernanda, e diz que a ONG não está dando conta e que o café ajuda a cidade, como a CED. Fica ao lado da Fernanda no beco (`ced.json: campaign.partner`). Depois, fica na praça aos sábados das 9h às 13h (NPC do mapa com `when`; conversa por `npcs.json: talks`).
  - Presentes: torta de maçã aos 3♥, garrafa de lavanda aos 6♥. Aos 10♥, uma doação da ONG todo sábado, alternando saco de ração e saco de areia (`weekly_item` com `alt`).
  - Os gatos dela são oito: Tom, Maya, Nina, Fênix, Tico, Teco, Bolinha e Mica.
- **Núbia** aparece no piquenique das flores (curiosa, elogia, e quem joga convida). Depois vai a todas as festas do quintal.
  - Na Noite do sorvete conta que procura casa (`story.nubia_house_hunt`). Uma semana depois, bate no café: mudou para a vila (`story.nubia_moves`, flag `nubia.resident`) e passa a passear pela rua de manhã.
  - Presentes: cupcake de baunilha aos 3♥, caminha lilás aos 6♥. Aos 10♥, os ingredientes de duas porções do cupcake na porta todo domingo.
- Novidades no motor:
  - condição `{ "weekday": [0..6] }` (0 = segunda);
  - `when` nos NPCs do mapa (some no encontro da estação);
  - NPC parado com conversa (`talkers` no WorldScene).
- Não entram, por ora: Halloween e amigo secreto (as listas de convidados têm dados próprios), nem a doação pelo CatPay (que é só da CED).

## 314. Quintal secreto 20 dias depois do porão (nov/2026)

Motivo: com 30 dias de espera, o quintal ficava pronto lá pelo dia 65 a 75, e o Dia do Gato (verão 8, dia 68), que precisa dele, passava sem acontecer no primeiro ano para quem joga no ritmo normal. Pedido dela: encurtar.

Consequência: `story.secret_garden` (start e when) espera `daysSince story.back_room_opened >= 20`. No ritmo normal o quintal aparece entre os dias 50 e 60 e fica pronto até uns 64; a primeira feira de adoção vem entre os dias 57 e 70. Linha do tempo atualizada em `docs/ROTEIRO_C3.md`.

## 315. Amizade mais lenta e medidor de gatos (nov/2026)

Motivo: com 100 pontos por coração, a conversa do dia valendo 10 e um presente amado por semana, quem joga rápido chegava aos 10 corações em uns 47 dias, e com todos os amigos ainda no primeiro ano; o jogo agora vai até o fim do segundo ano. E não havia nada na tela dizendo quantos gatos cabem nem quando é hora de uma feira de adoção.

Consequência:
- Corações em curva só para as pessoas: `relationships.json: heartCosts["npc."]` = 100, 100, 150, 150, 200, 200, 250, 250, 300, 300 (2.000 pontos até 10). Os gatos seguem `pointsPerHeart` (100). `heartsFor` e `pointsForHearts` em `src/core/relationships.ts`.
- A conversa do dia com amigos vale 5 (`friendship.json: points.chat`). No ritmo máximo: 3 corações em umas 3 semanas, 8 em uns 85 dias, 10 em uns 120.
- Saves antigos: os pontos ficam; podem valer menos corações agora. Presentes de coração já recebidos não somem.
- Medidor no topo do app Meus gatos: gatos no café, quantos cabem e, depois da primeira feira (quando os panfletos já estão no Market e organizar a próxima é escolha do jogador; a primeira começa sozinha com 9 gatos), a marca em 80% da capacidade (`festivals.json: fest.adoption_fair.crowded`). Ao chegar na marca, o aviso "Hora de organizar uma feira de adoção!" (evento `cats.crowded`, uma vez por subida).

## 316. Feira com 4 a 8 gatos (nov/2026)

Motivo: a montagem da feira levava só 3 gatos (com 1 cercadinho e 1 caixa) e a mesa do Match aceitava no máximo 4; o café chega a ter 15 ou mais gatos, e a feira precisa dar conta de 4 a 8 de cada vez. Pedido dela, "mesmo que precise de mais um cercadinho".

Consequência:
- `minigames.json: fair_setup.difficulties`: `cats` 8 nas três dificuldades (leva todos os gatos aptos, até 8); peças: 3 cercadinhos (2 gatos cada) e 2 caixas (3 no fácil), 2 mesas de petiscos (1 no difícil). Com menos gatos aptos, a regra "gatos acomodados" conta só os que existem.
- A lista de gatos da montagem encolhe as linhas quando não cabem (com 9 ou mais, só o nome, com ✓ quando acomodado).
- Mesa do Match na feira em rodadas de até 4 gatos (`pairs` da dificuldade), de tamanhos parecidos (8 = 4 + 4, 5 = 3 + 2): `splitRounds` em `src/core/adoption.ts`. Cada rodada tem as famílias a mais da montagem; quem já levou um gato não volta na mesma feira. A barra de cima mostra "Rodada 1 de 2"; o resultado final lista todos os pares, e a nota (perfeito, conseguiu) conta todas as rodadas.

## 317. Arco da Dona Neusa: o pão do seu Antônio (dez/2026)

Motivo: item C1 de `docs/PLANO_MECANICAS.md`. A Dona Neusa lembrava do seu Antônio e da padaria, mas a história dela não tinha começo, meio e fim. Esqueleto aprovado por ela (`docs/ROTEIRO_C1.md`); as falas são minhas, para ela revisar.

Consequência:
- Quatro momentos em `story.json`:
  1. `story.antonio_tin`: 3 dias depois do porão pronto, um "!" no canto do porão (`pt.antonio_tin`). O E dá a lata de receitas (`item.antonio_recipe_tin`).
  2. `story.neusa_tin`: a meta "Mostre a lata para a Dona Neusa". A conversa com ela no passeio conta do seu Antônio e dos gatos do beco (+30 de amizade). Para nada travar, depois de 4 dias sem o encontro ela bate no café (`story.neusa_tin_visit`).
  3. `story.neusa_lesson`: no primeiro domingo depois, de manhã (7h às 11h) e com ela no café, a aula. Ela ensina `recipe.antonio_bread` (farinha, ovos, manteiga e mel; 16 moedas) e deixa os ingredientes de uma fornada. Sem ela no café, fica para o domingo seguinte.
  4. `story.neusa_yard`: começa com o quintal pronto e 4 corações com ela. Depois de 10 pães do seu Antônio vendidos, ela entra pelo portão do quintal e se despede do passado. A flag `arc.neusa` dá a conquista "Pão de domingo" (trilha nova Histórias da vila), que traz a foto do seu Antônio (`item.antonio_photo`), e no dia seguinte sai a manchete `news.antonio_bread`.
- Peças novas do motor, para os próximos arcos:
  - marco com `point` (o "!" do marco ativo, flag `found.<ponto>`, fala `foundDialogue`);
  - marco com `talk` (a conversa da história no lugar da fala do dia, flag `talked.<marco>`);
  - condições `hearts` e `servedRecipe`;
  - efeito `friendPoints`;
  - `news.afterBeat` (manchete no dia seguinte ao marco);
  - estatística `storyArcs` (flags `arc.*`).
- Save: `stats.totals.recipes` conta as receitas servidas a partir de agora, sem mudar a versão. Saves antigos começam do zero.
- Arte ainda pendente (`PLACEHOLDER(arte)`): a lata usa o ícone da lata de chá, a foto usa o quadro de gatinho e o pão usa o ícone do pão.

## 318. Pendências de arte trocadas (dez/2026)

Motivo: a lista do `grep "PLACEHOLDER(arte)"` e das peças provisórias (plano em `assets/_pixellab/PLANO_PENDENTES_2026-12.md`). Cada passo foi aprovado por ela: 3 passos, 53 gerações do Pro Flash, 1 imagem por item, com o pote do lote 01 como estilo (o balão, com os alertas do Gato em fuga). Peças e escolhas em `assets/_pixellab/pendentes_dez/` (`escolhas.json`).

Consequência (entrou no main em 30/12/2026, com o contorno da cor da peça nos ícones e na foto):
- `npm run pixellab` leva tudo para `public/assets`:
  - Ícones da folha de 64 px: `lata_receitas` (`item.antonio_recipe_tin`), `pao_antonio` (`recipe.antonio_bread`) e `chocolate_quente_mix` (`item.hot_chocolate_mix`).
  - Ponto de ônibus, cartaz e fita da inauguração: geradas também aqui, mas no jogo ficaram as de 30/12 (folha `pixellab_inauguracao`; as daqui foram apagadas), que combinam com os postes da rua.
  - Folha nova `pixellab_pendentes` (parede): `decor_foto_antonio`, o tile da foto do seu Antônio (`item.antonio_photo`). Ela ficou com as florzinhas no canto do quadro.
  - Peças soltas:
    - o carrinho do Market (`ui/quick/market.png`), pronto para quando o Market for para o losango; o desenho por código fica de reserva;
    - o balão "Fuzzzz!" (`minigames/trust/hiss_bubble.png`), na meia escala; o balão só amplia se o texto não couber;
    - a chuva e a neve (`fx/weather_rain.png`, `weather_snow.png`): desenhos à mão em branco, porque o jogo tinge pela cor do clima, com 1 quadro só, porque as partículas não animam.
  - Ícone do app: a xícara com o gatinho sobre um disco rosa por código (a arte veio sem o fundo), em `ui/app/app_icon_512.png` (4x) e `app_icon_180.png` (apple-touch-icon, fundo rosa cheio). O `index.html` e o manifesto apontam para eles, e o SVG fica de reserva.
- A neve automática do inverno (`seasons.json: snowCaps.skip`) pula o ponto de ônibus. Na placa redonda, ela cobria o desenho do ônibus.
- Saíram os comentários `PLACEHOLDER(arte)` resolvidos ou desatualizados: pegadas, mãozinha da barra, ícones do clima e janela com galhos. Fica só a pose sentada no sofá.
- Fica para depois: a ilustração do "Mapa da vila" (etapa B da CED) e os retratos das famílias no match de adoção (opcional).

## 319. Protagonista v2 no jogo (dez/2026)
- A protagonista do jogo passa a ser a v2 do PixelLab (`assets/_pixellab/personagens/protagonista_v2/feminina`, o download do guarda-roupa com as edições dela no editor de pixels). `npm run mannequin` foi reescrito para montar as folhas a partir das camadas separadas:
  - **roupa** = corpo + a peça por cima;
  - **máscara da pele** = o corpo que a roupa não cobre, sem contorno nem olhos. As camadas dizem o que é corpo, então a máscara não depende mais de adivinhar pela cor.
- O quadro passa a ter 112 x 128, igual ao dos NPCs; a altura da figura fica a mesma de antes.
- Cada animação usa os próprios quadros (`mannequin.frames`):
  - andar 6, parada 9, bandeja e colo 8 (o colo usa a bandeja);
  - ação 8, agora com os lados de verdade;
  - sentada 1.

  A folha tem `sheet.columns` = 9, e as colunas que sobram ficam vazias.
- A sentada da v2 não tem a camada do cabelo. O script encaixa o cabelo da parada pelo topo da cabeça.
- O criador oferece só o que existe na v2: roupa Moletom (`hoodie`) e cabelo Tranças (`braids`), com pele e cor do cabelo por código. Os outros IDs continuam nos dados para os saves antigos, que caem na reserva (moletom + tranças). Os exemplos do criador mudam só pele e cor do cabelo.
- `data/hand_anchors.json` foi medido de novo.
- O manequim antigo e as folhas antigas foram guardados fora do projeto (backup dela em Documentos).
- Falta: a base masculina, mais roupas e cabelos, e a vassoura (o varrer usa a ação).

## 320. Lados espelhados: só os lados direitos são limpos (dez/2026)
- Os lados esquerdos das personagens são o espelho dos direitos:
  - oeste = leste espelhado;
  - noroeste = nordeste espelhado;
  - sudoeste = sudeste espelhado.
- Só o leste, o nordeste e o sudeste são desenhados e limpos no editor. Assim cada correção vale para os dois lados e ninguém limpa a mesma pose duas vezes.
- A marca é por animação: simétrica (espelha) ou não simétrica (usa o oeste de verdade), para peças com bolso, franja ou detalhe de um lado só.
  - Fica em `<conjunto>/espelho.json` (`padrao` + `excecoes` por animação). Sem o arquivo, nada é espelhado.
  - A protagonista começa com tudo simétrico.
  - É por animação inteira, e não por camada, porque corpo, roupa e cabelo precisam ter a mesma pose.
- `npm run mannequin` lê essa marca (`mirrorOf` em `scripts/import-mannequin.ts`). As pastas `west` do PixelLab ficam no disco para quando a animação for desmarcada.
- No editor de pixels, a caixa "simétrica" embaixo das direções liga e desliga a marca. Nas animações simétricas, os botões ←, ↖ e ↙ ficam tracejados e mostram o lado direito virado (só para ver; a edição fica bloqueada ali).

## 321. Protagonista nas diagonais: andar e parada (dez/2026)
- Andando na diagonal (duas setas juntas), a protagonista é desenhada na diagonal; ao parar, continua virada para ela.
- Só o desenho muda: `facing` continua nas 4 direções, para o E, as interações e as poses. O núcleo devolve as duas coisas (`movementFromInput`: `facing` e `view`).
- Só andar e parada de mãos vazias usam as diagonais. Com bandeja, gato no colo ou caixas, e nas ações, o desenho fica no lado, porque as mãos (`data/hand_anchors.json`) só estão medidas nas 4 direções.
- As folhas têm 8 linhas (`sheet.rows` em `data/character.json`): baixo, esquerda, direita, cima e as 4 diagonais. A animação sem diagonal desenhada (ação, sentada) repete o lado nelas. Noroeste e sudoeste são o espelho de nordeste e sudeste (decisão 320).
- A prévia do criador gira pelas 8 direções.

## 322. Varrer novo: sempre na diagonal, vassoura desenhada (dez/2026)
- O varrer da protagonista tem arte própria (`sweep` em `data/character.json`), no lugar da pose de ação: 9 quadros, desenhados só nas diagonais.
  - Sudeste e nordeste vieram do quadro de 12/12, animados e vestidos no PixelLab; sudoeste e noroeste são o espelho (decisão 320).
- Ela varre sempre numa diagonal:
  - de frente (olhando para baixo): sudeste ou sudoeste;
  - de costas (olhando para cima): nordeste ou noroeste;
  - de lado: a de cima quando a sujeira está mais de meio tile acima dos pés, senão a de baixo.
  - O lado da diagonal é o lado da sujeira. Depois, ela fica parada na mesma diagonal.
- A vassoura é uma camada própria (`mannequin.held`, arquivo `held_sweep.png`), desenhada por cima do cabelo e sem mudar de cor. Com ela, o jogo não põe mais a vassoura solta (`broom_hold`) presa às mãos; ela continua como reserva para uma pose sem a vassoura desenhada.
- Nas linhas baixo, esquerda, direita e cima da folha, a animação feita só nas diagonais usa a diagonal mais próxima (`DIAG` em `scripts/import-mannequin.ts`).

## 323. Cabelos novos: vestir só a parada e a ação, replicar o resto (dez/2026)
- No PixelLab, cada cabelo novo é criado nas 8 direções (7 gerações) e vestido só na parada (de graça, é cópia) e na ação (cerca de 12). Vestir também a caminhada e a bandeja custaria até 32 cada.
- As outras poses (caminhada, bandeja, varrer, sentada) saem de `npm run replicate-hair -- items/<pasta do cabelo>` (`scripts/replicate-hair.ts`):
  - cada quadro recebe o cabelo da parada da mesma direção, deslocado pelo quanto a cabeça careca (as 30 linhas de cima do corpo) andou;
  - as tranças não servem de guia, porque são longas e escondem o desencaixe.
- O script só cria as animações que o cabelo ainda não tem: nunca apaga um ajuste feito no editor.
- O ajuste fino fica no editor de pixels (Alt + setas move a camada; com Shift, a direção inteira). Onde a cabeça é desenhada diferente da parada (de lado na caminhada, de frente com o cabelo ao lado do rosto), o deslocamento sozinho não basta.

## 324. Roupas da parada acompanham o corpo (dez/2026)
- Nos looks novos da protagonista, o PixelLab vestiu a parada como cópia: um único quadro da roupa repetido nos 9, enquanto o corpo balança (no ↗ e no ↖ o tronco inclina até 3 px para o lado com os pés parados; de frente e de costas ele sobe 1 a 2 px ao respirar). A roupa ficava parada e o contorno do corpo vazava pela borda. O moletom, gerado junto com o corpo, não tinha o problema.
- `npm run follow-base -- [animação] [conjunto] [--gravar]` (`scripts/follow-base.ts`) corrige: para cada roupa (top, bottoms, shoes) e direção em que a roupa é o mesmo desenho em todos os quadros, escolhe como referência o quadro em que menos corpo vaza pela borda e, nos outros, move a roupa o tanto que o corpo andou. Para o lado, medido em cada altura (faixa de 9 linhas), para o tronco inclinar e o pé ficar; para cima e para baixo, medido na cabeça e nos pés e variando entre os dois. Sem `--gravar` só mostra o que faria; com ele, a versão anterior vai para `assets/_pixellab/_historico/`.
- Roupa que já anima sozinha (o desenho muda de forma entre os quadros) e roupa retocada no editor ficam de fora. No editor, o botão "acompanhar a base" faz o mesmo para a camada selecionada, tomando o quadro atual como o certo.
- Direção retocada que desencaixou: `--item=<roupa> --dir=<direção> --ref=<quadro>` refaz a direção a partir de um quadro bom (os outros viram ele, movido junto com o corpo; os retoques deles vão para o _historico).
- Aplicado na parada da protagonista feminina: 310 quadros em 7 looks; o blazer no ↗, retocado à mão, foi refeito com --ref=3 (o quadro mais encaixado).

## 325. Contorno da cor da peça, no lugar do marrom fixo (dez/2026)
- O contorno de cada peça é um tom mais escuro da cor dela, como na protagonista: madeira a 42% da cor de dentro, branco e creme em cinza, o resto a 50%. Substitui, por partes, o marrom fixo da decisão 280.
- A regra (`scripts/art/self-outline.ts`) pega a borda de fora, os vãos fechados e as linhas escuras finas ligadas à borda (entre as patas, entre as pernas da cadeira). Só clareia, nunca escurece; pupilas, vãos e pelo preto ficam como estão.
- Entra no fim do `npm run pixellab`, só nas folhas de `SELF_OUTLINE_SHEETS`. As folhas `provisorios` e `cheios` têm ajustes à mão que o import não refaz: usam `npm run outline`, que parte da original guardada em `assets/_pixellab/_contorno_original/`.
- Gatos (`npm run gatos`) e NPCs (`npm run npcs`): a regra roda quadro a quadro no fim do import. O rosto é protegido: perto dos olhos dos gatos e na cabeça das pessoas só muda a borda de fora. Orelha rosa e olhos não emprestam cor à borda. No gato de costas valem todas as linhas (o rabo no meio do corpo).
- Feito: móveis, objetos e decoração do café (195 peças, 16 folhas), os 13 gatos e as 21 folhas de NPCs e clientes. Os retratos ficam como estão.
- Também feitos: móveis e objetos do mercado, da clínica, do quintal, da praça, do beco e da rua (com as variações de estação), os veículos e os robôs. Paredes, muros, sebes, chão, neve e fundos ficam de fora (`SELF_OUTLINE_SKIP`). Nas prateleiras cheias valem todas as linhas de dentro (`SELF_OUTLINE_ALL`).
- Veículos e robôs só saem no `npm run pixellab` completo: guardar antes as duas folhas com ajuste à mão e devolvê-las depois. Faltam ícones e itens pequenos; fachadas por último. Protagonista fora.
- O `npm run pixellab` sem filtro apaga ajustes à mão em `icon_sheet_pixellab.png` e `tile_pixellab_provisorios.png`: rodar com o nome da folha.

## 326. Rosto e cabelo da protagonista no padrão das clientes (dez/2026)
- Olhos, sobrancelha, nariz e bochecha seguem o desenho da cliente 06; a boca, o da cliente 04. Queixo, orelha e formato da cabeça continuam os da v2. O rosto foi levado por código a todos os quadros de frente, diagonal e lado (sem gastar geração).
- Os 9 cabelos ganharam o brilho da cliente 06: faixa dourada em mechas no alto da cabeça, sombra embaixo dela e onde o cabelo encosta na testa, e um segundo brilho mais fraco.
- Tons de pele: a máscara da roupa separa bochecha (6) e boca (7) da pele (1). As duas saem do tom escolhido, puxado para o vermelho (`mannequin.blush` em `data/character.json`), com a luz da pele em volta. A bochecha é leve, com um valor por tom de pele para parecer ter a mesma força em todos. A sobrancelha (8) usa a cor do cabelo, um pouco mais escura (`mannequin.brow`). O branco do olho não muda mais de cor. O script reconhece essas partes por cores que só o rosto usa (`FACE` em `scripts/import-mannequin.ts`): quem retocar o rosto no editor deve usar as mesmas.
- O tom de pele mais claro (`light`) saiu do jogo: ficam três (`tan`, que virou o padrão, `brown` e `dark`). O ID continua em `skins`, sem cor, para não ser reaproveitado; save com um tom que saiu passa para o padrão ao carregar. No criador eles se chamam Cor 1, Cor 2 e Cor 3.
- Entraram no criador e no jogo os 9 cabelos e 9 roupas da protagonista feminina, com IDs novos (os do criador antigo não foram reaproveitados). A saia cáqui foi vestida nas cinco animações que faltavam no PixelLab (29/12); a meia preta da frente, que não tinha vindo, foi desenhada por código.
- A prévia do criador usa o tamanho do quadro dos dados (1 pixel da arte = 1 px do menu); antes o CSS tinha a proporção do manequim antigo e esticava o desenho.
- As faixas de luz em `mannequin.ramps` foram ajustadas: a pele fica como antes e o cabelo tem espaço para o brilho.
- Caminhada e bandeja: a cabeça e o cabelo agora acompanham a gola em todos os quadros (antes desencaixavam 1 px em alguns).
- Ação (`work`): repete só os quadros já inclinados, em vaivém (6 quadros). O primeiro e o último são em pé e faziam o corpo inteiro subir e descer.
- A arte anterior está em `assets/_pixellab/_historico/2026-12-27_antes-rosto-brilho/` e os scripts usados em `protagonista_v2/rosto_cliente06/feitos_por_codigo/` (fora do Git).

## 327. Perfil da protagonista: olho e nariz novos, ação mais ereta (30/12/2026)
- De lado, a protagonista usa o desenho do olho da Núbia (na cor dela) e o nariz da cliente 08, em todas as poses. De frente e na diagonal não muda.
- Ação (`work`) de lado: a cabeça, o pescoço e o cabelo são os da parada, encaixados nos ombros de cada quadro; antes o pescoço curvava demais. A gola do casaco caramelo foi acertada.
- A arte anterior está em `assets/_pixellab/_historico/2026-12-30_feminina_antes_rosto_nubia/` e os scripts em `protagonista_v2/rosto_nubia/` (fora do Git).

## 328. Paredes do salão: lambri em painéis, madeira em volta e versão velha (30/12/2026)
- O salão ganhou paredes de cômodo: moldura no teto, pilares nos cantos, laterais e divisória de madeira vistas de cima e lambri em painéis. A arte é a aprovada no piloto (`assets/_pixellab/lote_paredes`), montada em peças de 64 px por `scripts/art/cafe-walls.ts` (folha `pixellab_cafe_paredes`).
- A parede de baixo está de costas para a tela: só o topo dela aparece, sem lambri, com a soleira no vão da porta.
- Duas fases: antes da reforma, cada peça tem a versão velha (`_old`: desbotada, suja, com a tinta falhada); o reparo interno do Tião troca tudo pelas novas (`renewed` no mapa).
- O reparo interno entrega o lambri sálvia. No pintor entraram também o creme, o azul e o terracota; o envernizado continua à venda. Save já reformado guarda o lambri que tinha.
- Os acabamentos (`trims`) são só desenho e podem ficar fora da grade: nenhuma célula mudou, então móveis e saves continuam valendo. `margin` diz à câmera quanto mostrar para fora; com 8 px embaixo, o salão tem os 360 px da tela e não rola na vertical.
- As paredes lisas do pintor ficaram com menos manchas (de perto parecia mofo); a velha não mudou.

## 329. Pixels do mesmo tamanho com a tela em 125% ou 150% (dez/2026)
- Pedido: os gatos pareciam pixelados. Com a escala do Windows em 150%, cada pixel do canvas (1280 x 720) ocupava 1,5 pixel da tela, e o navegador ampliava uns pixels para 2 e outros para 1. Valia para o jogo todo; aparecia mais nos gatos, pequenos e listrados.
- Quando a escala não é inteira em pixels de verdade da tela, `ScreenView` (`src/game/screenView.ts`) põe um canvas por cima do canvas do Phaser: cada quadro é ampliado em escala inteira e reduzido, suavizando, para o tamanho exato da tela, alinhado aos pixels dela. A conta fica em `src/core/screenScale.ts`. O canvas do Phaser continua embaixo e recebe o mouse.
- Com escala inteira (tela em 100% ou 200%) a camada nem é criada. No celular também não: a tela tem muitos pixels e copiar cada quadro gasta bateria.
- Só o mundo e os mini games passam por aqui; os ícones da interface HTML continuam ampliados pelo navegador.

## 330. Fachadas da rua vistas um pouco de cima (30/12/2026)
- Pedido: as fachadas eram desenhadas totalmente de frente e destoavam dos objetos, vistos de cima. As 8 (3 casas, móveis, mercado, veterinária, loja abandonada e café) foram refeitas: telhado visto de cima, toldo com caimento, topo claro em peitoris, molduras e degraus. Mesmo tamanho e mesmas posições: mapa, portas e saves não mudam.
- A arte crua do PixelLab fica em `assets/_pixellab/fachadas/novo_angulo/cru/`; `scripts/art/facades.ts` põe o contorno da cor da peça (decisão 325, com `minFill` 80, porque o vinho destas linhas é mais claro) e a cumeeira. Letreiros e as cores rosa e céu do café continuam por código no import.
- A neve do inverno também mudou (`facadeSnow`): a antiga seguia a silhueta de um telhado recortado; agora é um manto que desce da cumeeira e deixa ver as telhas.
- Refazer: `npm run pixellab -- pixellab_fachadas` (as três folhas: fachadas, neve e inverno da veterinária). As folhas de antes estão em `assets/_pixellab/_historico/2026-12-30_fachadas_de_frente/` (fora do Git).
- A entrada do beco e o portão da praça vieram depois, no mesmo ângulo (`alleyFront` e `parkFront`, folha `pixellab_beco`). O beco virou dois prédios de tijolo com pilar e beiral, para emendar com a veterinária, e um vão com o prédio do fundo; a praça ganhou uma fileira de árvores atrás. Uma primeira versão, vista mais de cima, foi recusada: a parede fica sempre de frente. A luz da noite do poste do beco (`street.json`) acompanha o desenho novo.

## 331. Ícones nítidos nos balões, menu rápido e casas do cardápio (30/12/2026)
- Correções de 21/11 que tinham ficado numa branch (`claude/hints-blurry-images-f30a0c`), trazidas para o main.
- Ícone de 64 px desenhado na metade (balão de pedido, anel de consumo, cuidado dos gatos, entrega, recompor) pulava um pixel sim, um não, e o contorno quebrava. Agora usa uma cópia já reduzida (`iconFrameHalf`; a conta está em `src/core/pixelArt.ts`, com testes). O contorno é medido em relação à cor vizinha, porque ele agora é da cor da peça (decisão 325).
- Menu rápido: losangos maiores, com a mesma folga entre si, e o nome na parte larga. No quadro do cardápio, a casa vazia tem o tamanho da preenchida.

## 332. Olhos com base castanha e andar com sobe e desce (30/12/2026)

- Cada geração saía com o olho de uma cor (verde, cinza-azulado). Os dois protagonistas passam a usar a mesma íris castanha
  em todas as poses: `4a2412`, `6e3a1c`, `96582c` e `b87a44`. A sombra do branco do olho usa `d8cdc8`, `c2b2ac` e `a39490`.
- Esses tons só existem nos olhos. É a base para a escolha da cor do olho no criador de personagem (decisão 333): basta
  trocar os quatro tons da íris. Toda arte nova de protagonista precisa passar por essa troca.
- O importador (`scripts/import-mannequin.ts`) deixa esses tons fora da máscara da pele, para o olho não mudar com a cor da pele.
- Andar: o corpo acima da coxa desce 1 px nos quadros de passada (2, 3, 5 e 6), nas 8 direções, com cabelo e roupa juntos.
  Antes a cabeça ficava parada.

## 333. Cor do olho no criador; olhos e cabelos prontos em cada cor (30/12/2026)

- "Sua personagem" ganhou a linha **Olhos**: castanhos, pretos, azuis, verdes e mel (`mannequin.eyes`).
- Olhos, sobrancelha e cabelo não são mais pintados com o jogo aberto. `npm run mannequin` grava cada cor em arquivo
  (`hair/<penteado>/<cor>/`, `eyes/<cor>/`, `brows/<cor do cabelo>/`), para a Beatriz revisar o que o jogo mostra. São PNGs com
  paleta: 8 cores de cabelo no mesmo espaço total de antes. O jogo carrega só as cores escolhidas.
- A arte de origem do cabelo continua uma só (castanha): consertar um pixel nela e rodar o script conserta todas as cores.
- A **pele** continua pintada pelo jogo, junto com a bochecha e a boca.
- Sobras na beirada do cabelo (1 ou 2 px de roupa que não mudavam de cor) viraram cabelo em 278 quadros.
- Saves antigos já guardavam `eyes`: a cor guardada passa a valer.

## 334. Gatos refeitos no mesmo traço, diagonais e pelagem bicolor (30/12/2026)
- Pedido: os gatos não pareciam do mesmo estilo entre as poses. O ruivo sentado virou a referência e todas as poses do ruivo foram refeitas; depois as outras 12 pelagens, repintadas em cima dele. Folha com 17 linhas: entram o andar na diagonal (4) e a passagem de em pé para estranhar (2).
- Movimento: rosto e tronco são os mesmos em todos os quadros da caminhada; mudam só patas e rabo. O que não muda no ruivo também não muda na pelagem. O sentado das pelagens é um quadro parado.
- Andar: `catWalkAnim` (`src/core/cats.ts`) escolhe entre 8 direções; folha sem diagonal usa a direção mais próxima. Vale no café, nos gatos que seguem ou guiam na rua, na perseguição e na varinha.
- Estranhar: `playStartle` / `playStartleOut` (`Cat.ts`) tocam a passagem na ida e na volta, na confiança e na escovação. O tremor antigo, que cortava o corpo ao meio, saiu: agora mexem a ponta do rabo e os pelos das costas.
- Pelagem nova, de fotos da Beatriz: branca com capuz, duas manchas e rabo escuros, em `bicolor_cinza`, `bicolor_preto` e `bicolor_marrom`. Entram no sorteio de gatos. As fotos não foram enviadas ao PixelLab.
- Refazer: `npm run gatos`. Fontes em `assets/_pixellab/gatos/ruivo_novo/` e `pelagens/`, com os scripts dos retoques junto (fora do Git).

## 335. Sombra dos gatos e filhotes (30/12/2026)
- Sombra: a do gato ficava escondida atrás do corpo (16 px fixos) e faltava em vários lugares. Agora ela tem a largura das patas na pose, medida na folha (`footSpan` em `src/core/ambience.ts`), mais `catPad` (`data/daynight.json`). `src/game/groundShadow.ts` serve ao café, à rua (colônia, chegadas, guia, passeios dos vizinhos) e aos mini games em que o gato está no chão. Em cima de um móvel, sem sombra.
- Filhotes: folhas próprias em branco, preto e frajola (`kittens` em `data/cat_sprites.json`), com as mesmas poses do adulto. O filhote é desenhado com ela até os 6 meses e depois passa sozinho para a de adulto (`session.catLook`). O save guarda só a pelagem.
- Gato gerado como filhote nasce só nessas pelagens (`kittenVariants` em `data/cat_profiles.json`); em outra (save antigo, gatos fixos), usa a folha de adulto. A caça aos filhotes sorteia só filhotes. Escovação: nós e zonas próprios (`kitten` em `data/minigames.json`).
- Arte: 35 gerações. O branco foi feito no PixelLab sobre moldes tirados do adulto; o preto e o frajola são pintados por código com as marcas dos adultos. Fontes em `assets/_pixellab/gatos/pelagens/kitten_*`, scripts em `pelagens_scripts/filhote/` (fora do Git).

## 336. No computador, o jogo ocupa a tela toda (30/12/2026)
- Pedido: numa TV de 1920 x 1080, o jogo ficava em 2x, pequeno no meio da tela, porque a escala só crescia em degraus inteiros e a altura da janela não chegava a 3x.
- A escala agora é a maior que cabe, sem mudar a proporção (`fillZoom`, em `src/core/screenScale.ts`). Quando a escala exata deixa menos de 3% de sobra, ela é a usada, porque sai mais nítida. Nas outras, `ScreenView` (decisão 329) mantém os pixels do mesmo tamanho, com uma suavização leve.
- Muda a regra antiga de escala inteira no computador.
- Na barra de itens e na mochila, os números dos cantos ganharam um halo claro e o ícone desceu 1 px, porque a letra cresce com a tela. Na mochila, os espaços vazios têm a largura dos preenchidos (a última coluna saía cortada) e o painel tem 241 px.

## 337. Gato grande nos minigames: folha de perto (30/12/2026)
- O gato ampliado mostrava pixels de até 10x. Agora a pelagem pode ter uma folha de perto, com o dobro do detalhe (128 px por quadro; `closeups` em `data/cat_sprites.json`), usada na escovação, no remédio, no concurso de fantasia, nas cenas e na caixa de nome. Sem ela, vale a folha comum. Todas as 16 pelagens e os 3 filhotes têm.
- Regra dela: mesmo gato, só maior e mais detalhado (pose, listras e cores não mudam). Fontes em `assets/_pixellab/gatos/grandes/<pelagem>/` (fora do Git), 6 desenhos; os outros quadros são os comuns dobrados. Refazer: `npm run gatos`. Só carrega quando a cena precisa (`loadCatCloseup`).
- Remédio: o gato tem o tamanho da escovação (`closeZoom`); o resto da cena não cresce, menos o pote, 40% maior. O pote vem no tamanho exato da tela (`scripts/art/pill-bowl.ts`), porque a escala quebrada serrilhava a borda.
- Escovação: toalha em 288 x 96 (`towel_large.png`), desenhada em 2x. Fantasia: gato no dobro do tamanho; as 16 peças não aderem ao corpo e serão refeitas (ROADMAP).
- Arte: 310 gerações (20 por pelagem gerada, 14 com o filhote branco, mais o ruivo e a toalha). A bicolor preta e a marrom, e os filhotes preto e frajola, são pintados por código (`assets/_pixellab/gatos/pelagens_scripts/grandes/`, fora do Git). O olho da escaminha ficou âmbar em todas as poses, na folha comum e na de perto (`escaminha_olho.cjs`).
- Tekinha na abertura: fica só na pose sentada, a única das três dela redesenhada em alta (brincar e dormir são as pequenas dobradas). Nas cenas, o tamanho do gato é ajustado para cada pixel cair em pixels inteiros da tela.

## 338. Protagonista masculino: arte pronta, falta entrar no jogo (30/12/2026)
- Arte aprovada pela Beatriz em `assets/_pixellab/personagens/protagonista_v2/masculino/` (fora do Git), no mesmo esquema da feminina: corpo, roupa e cabelo em camadas, 8 direções, com o lado esquerdo sendo o espelho do direito (decisão 320).
- Poses: parado, andar, bandeja, trabalhar, sentado e varrer.
- Roupas (4): moletom azul, moletom laranja, jaqueta college e jaqueta marrom.
- Cabelos (7): topete espetado, penteado de lado, tranças rasteiras, crespo com degradê, black power, repicado com franja e cacheado com franja. Todos usam os 7 castanhos do topete, para a troca de cor ser uma só. Nas tranças, o couro cabeludo é transparente e mostra a pele do corpo.
- Só a roupa é gerada em cada pose. O cabelo é gerado parado e encaixado nas poses por código (`13_cabelos/encaixa.cjs`), na posição medida com o topete; no trabalhar, a frente estica 2 px, porque a cabeça inclina.
- Limpeza por script: `12_roupas/limpa_pecas.cjs`, `12_roupas/furos.cjs` e `13_cabelos/limpa.cjs`.
- Falta: montar as folhas no `npm run mannequin`, a roupa na respiração da parada e a escolha no criador.

## 339. Protagonista masculino no jogo (30/12/2026)
- O criador tem a linha **Corpo** (feminino ou masculino). Cada corpo oferece só as suas roupas e os seus cabelos; pele, olhos e cor do cabelo valem para os dois e ficam ao trocar. O pronome acompanha o corpo até a pessoa escolher à mão, e continua livre.
- Dados: `bodies` e `mannequin.bodies.<corpo>` em `data/character.json` (pasta, tamanho do quadro, roupas, cabelos e reserva). As do corpo feminino continuam em `mannequin`. Cada roupa é de um corpo só, porque as mãos são medidas por roupa.
- O quadro do masculino é 132 x 136 (o da feminina é 112 x 128): o black power e a vassoura não cabiam.
- Save v44: `player.appearance.body`. Save antigo com aparência fica com o feminino.
- Folhas: `masculino/14_jogo/monta.cjs` junta as camadas aprovadas em `masculino/pronto/`, e `npm run mannequin -- male` gera `player_mannequin_m` (sem o nome do corpo, gera os dois). Depois, `npm run hands`.
- Parada: a roupa respira com a mesma conta do corpo. Trabalhar: a sobrancelha tinha vindo na cor do contorno e passou para a cor própria, para seguir o cabelo.

## 340. Programa de computador com saves em arquivo, e o jogo todo no controle (30/12/2026)
- Pedidos: salvar em arquivo no computador; e jogar 100% com o controle (a criação de personagem e os campos de texto não funcionavam).
- Computador: o jogo abre como programa (Electron, `electron/`) e salva sozinho em `%APPDATA%\Biscuit Paws\saves`, um arquivo por slot, no mesmo formato de sempre. Escolha dela, em vez da pasta escolhida no navegador, que só funciona no Chrome e no Edge e não serve para a Steam.
- Cada gravação é por inteiro (arquivo provisório e troca de nome): faltar luz no meio não estraga o save anterior. Se não der para gravar, o jogo avisa, em qualquer aparelho.
- Exportar guarda uma cópia na subpasta `copias`; Importar lista as cópias, para dar para usar com o controle (a janela de arquivos do Windows não obedece a ele).
- Abre em tela cheia; F11 ou Opções troca. A Home ganha "Sair do jogo". Uma janela só por vez, para duas não gravarem uma por cima da outra.
- Navegador e celular: continuam salvando na memória do navegador, e o jogo pede para ela não ser apagada. No celular, Exportar abre o Compartilhar quando o aparelho aceita.
- Controle: teclado na tela (`PadKeyboard.ts`) em qualquer campo de texto, com a primeira letra de cada palavra maiúscula. O destaque anda também pelos menus. Estavam sem saída e foram corrigidos: a caixa de nome do gato, o volume e o "Pular" dos mini games. LB e RB giram a personagem no criador.
- Para os lados, o destaque prefere o que está na mesma linha.
- Correção que só aparecia na versão final: as estrelas da nota do café não carregavam (caminho errado).

## 341. Fantasias novas do concurso, vestidas no gato grande (30/12/2026)
- Pedido: refazer as peças no gato grande, sem as repetidas e com coisas nerds e de anime. São 24 (10 de cabeça, 7 de pescoço, 7 de costas), com um conjunto completo para cada tema; entram os temas Escola ninja e Garota mágica. Nada copia personagem ou símbolo de obra existente: o capacete de robô veio parecido demais com um famoso e foi redesenhado por código.
- Método: cada peça é gerada VESTIDA no gato cinza sentado (128 px) e `npm run fantasias` (`scripts/import-costumes.ts`) separa a peça em camadas (na frente e atrás do gato). Os adultos têm quase a mesma silhueta, então a mesma peça serve em todos. O equipamento do PixelLab não serve: em gatos, só arreio, sela, armadura e pernas.
- Alças: o braço (pata da frente) fica por fora, por cima da peça; a alça some na axila.
- Filhote: as peças mudam de lugar por código. As que não assentam (colar de conchas, gola de uniforme, capa, foguetinho, katana, cajado) são `adultOnly` e somem da lista dele.
- Cada lugar tem um botão de vazio, o primeiro da linha, já marcado quando não há peça.
- Saem 9 peças (ids em `data/costume.json`, não voltam a ser usados). O prêmio da reputação De confiança passa a ser o foguetinho; o sapinho e o casco vêm em Notada na vila.
- Arte: 60 gerações (6 x `edit_image`). Fontes em `assets/_pixellab/fantasia_grande/` (fora do Git).
- Halloween: as 10 roupas dos gatos foram refeitas no mesmo método (30 gerações, 3 x `edit_image`) e saem no mesmo comando, mas seguem fora de `data/costume.json`, guardadas para o concurso de Halloween. São só de adulto: lençol de fantasma, mochila de abóbora e capa de vampiro.

## 342. O que se carrega acompanha o corpo, e a xícara fica na palma (30/12/2026)

- O que está nas mãos (louça, bandeja, gato, caixa) e as sombras de quem anda são posicionados depois da física (`POST_UPDATE`), e não no `update`: ficavam um quadro atrás do corpo ao andar.
- A louça sem bandeja, de lado, apoia direto no ponto medido das mãos. Usava o ajuste da bandeja e ficava pendurada embaixo delas. Vale para os dois corpos.
- A caixa de encomenda desceu 7 px do jogo: a base fica nas mãos e o rosto aparece. Duas ou mais empilhadas ainda cobrem os olhos.

## 343. Editor de cena, com lugares por estação (30/12/2026)

- Pedido dela: posicionar as peças fixas das cenas (banco, plantas, decorações da rua por estação) sem mexer no JSON. Página em `tools/scene-editor/`, aberta pelo `npm run dev`, fora do build. Uso no README ("Arrumar as cenas").
- **Dados:** `seasons` (em quais estações a peça existe) e `seasonAt` (outro lugar numa estação) em cada objeto do mapa; `of` liga a luz ou a interação à peça. Nenhuma peça mudou de lugar: as luzes dos postes e fachadas, o ponto de ônibus, as prateleiras e o caixa do mercado só ganharam o `of`.
- **O mesmo desenho do jogo:** o editor usa `mapInSeason`, `layoutMap`, a neve automática (`snowCapArt.ts`) e as luzes do jogo; um teste compara as células dos dois em cada estação. Com isso, espelhar passou a valer também nas cenas dos mini games e do menu, com a neve do lado certo.
- **Salvar com cuidado:** confere o conteúdo inteiro em todas as estações antes de gravar; muda só as linhas editadas e mantém a formatação; se o arquivo mudou por fora, não grava por cima. ID novo nunca repete um antigo. Só atende no próprio computador e só escreve nos arquivos das cenas conhecidas.
- **O que o jogo precisa não sai:** peça com interação ou usada pela história muda de lugar, mas não pode ser tirada.
- O gerador `scripts/map-rua-extra.ts` apagaria as mudanças da praça e do beco: agora só grava por cima com `--sobrescrever`.
- **Fora desta versão:** portas, chão, paredes, moradores e pontos dos mini games; móveis que a pessoa compra; estações dentro do café.

## 344. Letreiros e ajuste fino no editor de cena (30/12/2026)

- Pedido dela: posicionar também os letreiros, e pôr as peças fora da grade ("arrastar meio quadrante").
- **Letreiros:** o texto estava pintado nas imagens das fachadas. Saiu delas; o jogo escreve por cima ao abrir, no lugar que está em `street.json: signs`, com as mesmas letras. No lugar de hoje, a imagem final é igual pixel a pixel. A placa continua na arte da fachada.
- **As imagens precisam ser refeitas junto com este código:** `npm run pixellab -- pixellab_fachadas pixellab_beco`. Com as antigas, o texto aparece duas vezes assim que um letreiro mudar de lugar.
- **Ajuste fino:** `nudge` (e `seasonNudge`) em pixels, por cima da célula. Caminhos, portas e lugar ocupado continuam por célula; colisão, sombra, neve, luz e profundidade acompanham o desenho. Se a célula mais perto já tem outra peça, o editor usa a do lado com um ajuste maior. Passagem que ficou estreita demais para a personagem vira aviso.

## 345. Pintar o chão e as paredes no editor de cena (30/12/2026)

- Pedido dela: além das peças, mudar os tiles do chão e das paredes. O formato dos mapas não mudou: o editor troca as letras das camadas (`layers`) e põe as novas na legenda.
- Só aparecem na lista os tiles que acompanham as estações naquele mapa. Para a grama e o caminho da praça valerem também na rua e no beco, `parque_` entrou nos prefixos deles em `seasons.json`.
- Na rua, a neve do chão (`overlay`) acompanha a pintura.
- O chão só tira uma parede se a pincelada começar em cima dela, para não furar a parede sem querer.
- **Café:** as letras das superfícies (papel de parede, lambri, pisos) continuam mudando com a reforma. Um tile pintado por cima delas é fixo: a reforma não muda.

## 346. Moldura em volta da clínica e do mercado (30/12/2026)
- Pedido: a clínica não tinha moldura, e a do mercado entrava nas janelas.
- As duas salas usam a madeira do salão (decisão 328): teto, laterais, parede de baixo só com o topo e soleira nas portas. A peça da direita é a da esquerda espelhada (`flipX` nos `trims`). Nenhuma arte nova.
- A primeira e a última coluna são só parede. No mercado, as janelas foram para os lados da prateleira pet. Na clínica, as janelas e as plantas das pontas vieram para dentro.
- O `margin` do mapa agora vale para a câmera de qualquer lugar, não só do café. A clínica cabe inteira na tela.

## 347. Calçada da rua com duas fileiras (30/12/2026)

- Pedido dela: alongar um pouco a calçada. Entrou uma fileira entre as lojas e o meio-fio: a rua tem 12 linhas em vez de 11.
- Portas, moradores, chegadas de gatos e pedidos ficaram nas mesmas posições: a linha 9, por onde todos andam, era o meio-fio e virou calçada. A van e o ônibus seguem a borda de baixo do mapa.
- A rua ficou 24 px mais alta que a tela: a câmera sobe e desce um pouco, e com a personagem embaixo as pontas dos telhados saem da vista.
- Os testes do editor não supõem mais onde as peças estão: a rua é arrumada por ela.

## 348. Praça com acabamento: chão calmo, sol, plantas e água em movimento (30/12/2026)

- Queixa dela: os cenários causam estranhamento, com as peças desconectadas; referência, Witchbrook. O ângulo do jogo não muda; o que se busca é a densidade, a luz e o chão calmo.
- **Chão:** pintado numa imagem só, com menos contraste que os objetos, manchas largas de luz e dois anéis de laje em volta do chafariz. A grama entra na beira da pedra, com tufos.
- **Sol:** a sombra de tudo o que fica em pé, e de quem anda, cai para o mesmo lado. Some à noite e enfraquece com chuva e neve.
- **Plantas no pé das peças:** cada uma encostada numa peça (`of`), para acompanhá-la no editor de cena. Não bloqueiam a passagem. Começaram como arbustos feitos por código e viraram as plantas da decisão 349.
- **Chafariz:** a água é animada por código em cima do desenho dele: fios que caem, jato com gotas, ondas e reflexos. Vale para qualquer mapa que use a peça.
- **Luz dos postes da praça:** desceu uma célula; estava acima da lâmpada.
- Nenhuma arte gerada. Dados em `data/scenery.json`. A rua e o jardim vieram depois (decisão 350).

## 349. Plantas naturais e árvores altas em canteiro redondo (30/12/2026)

- Pedido dela: plantas sem vaso e árvores bem altas de formatos diferentes para a rua. **Nada em diagonal:** tudo visto de frente e um pouco de cima, como o chafariz. Verdes diferentes entre si, para ficar orgânico.
- 32 peças, 84 gerações no PixelLab: 16 plantas pequenas (até 1x1), 8 médias (2x2), 6 árvores altas (3x4, o dobro de uma pessoa) e 2 canteiros baixos (montados com as plantas, sem gerar). As árvores usam como molde o canteiro de pedra da praça.
- A arte é a do verão. Primavera, outono e inverno saem dela por código: copas rosa na primavera, laranja, vermelho e dourado no outono; no inverno, verde apagado, sem flor e com neve. O pinheiro fica verde o ano todo.
- Nomes `prop_planta_*` e `prop_arvore_alta_*`: mudam com a estação na rua e na praça. Capins, flores e folhagens não fecham o caminho; arbustos, pedra, canteiros e árvores fecham.
- As plantas da praça entraram no lugar dos arbustos feitos por código. As árvores altas não foram postas em mapa nenhum: o lugar delas é escolha dela.

## 350. O acabamento da praça na rua e no jardim (30/12/2026)

- Pedido dela: o mesmo acabamento da praça na rua e no quintal, sem gerar arte. Usa as plantas da decisão 349.
- **Rua:** o chão ganha luz suave (da calçada para baixo) e a sombra de tudo cai para o mesmo lado. As fachadas não jogam sombra. Canteiros baixos de terra, com beirada de pedra, encostam nas casas e deixam as portas livres. O café velho tem só mato no pé da parede; o mercado fica sem canteiro.
- **Jardim:** só depois de reformado. Gramado com menos contraste, manchas de luz e tufos, e um canteiro ao longo das duas sebes. Ela mobilia esse lugar: os tufos são pintados no chão, e as plantas da sebe da direita somem quando há um móvel na célula.
- A luz quente do canto não entra no salão: o quintal fica dentro do mapa do café.
- No inverno as flores saem, a terra fica coberta de neve e os arbustos usam a versão com neve.

## 351. Árvores de rua da altura das casas (30/12/2026)

- Queixa dela: as árvores "grandes" (3x3) e as "altas" (3x4, decisão 349) ficam pequenas perto das casas, que têm 8 tiles. As altas tinham sido medidas pela pessoa, e não pelas fachadas.
- Medidas dela: tronco fino, com no máximo 1 tile de largura contando a base média; 2 a 3 tiles de tronco livre antes da copa; copa de 2 a 4 tiles; canteiro só do tamanho do pé. Assimétricas, "menos perfeitinhas".
- 6 peças de 7 tiles de altura (`prop_arvore_rua_*`: copada, aberta, estreita, inclinada, dupla e caída), 90 gerações no PixelLab. O tronco da copada foi alongado por código, e os verdes, o espelho e o canteiro de 1 tile também são por código.
- Estações por código: primavera com verdes claros, uma rosa e uma lilás; outono laranja, vermelho e dourado; inverno com neve.
- **`base` no catálogo:** as colunas da peça que tocam o chão. Só elas fecham o caminho e ocupam o lugar; a copa pode ficar na frente das casas e por cima de um banco.
- O topo da copa se repete entre elas, porque a primeira árvore inteira serviu de referência de estilo. Ela aceitou. Da próxima vez, usar só um recorte.
- Não estão em mapa nenhum: o lugar é escolha dela. As árvores antigas continuam no catálogo, como árvores pequenas.

## 352. Gramado natural no jardim e na praça (30/12/2026)

- Queixa dela: a grama do jardim parecia falsa. Era um desenho de 1 tile repetido, com as mesmas folhinhas no mesmo lugar.
- Um desenho novo de 4 x 4 tiles (10 gerações no PixelLab), nos verdes das árvores de rua. O chão usa pedaços diferentes dele em cada mancha, para o mesmo tufo não voltar em fila.
- A cor do gramado é dado, uma por estação (`lawn.color` em `data/scenery.json`), igual nos dois lugares. Na praça, no inverno, continua o piso de neve.
- Só no jardim já reformado. O piso antigo segue no mapa: é ele que aparece no editor de cena.

## 353. Contorno das árvores no padrão (30/12/2026)

- Pedido dela: o contorno das árvores estava fora do padrão da decisão 325 (tom mais escuro da própria peça).
- As árvores de rua e as altas não passavam pela regra. As de rua também ganharam tronco marrom mais claro e sombra da copa verde: eram quase pretos, e o contorno saía preto junto.
- As árvores do jardim e da praça ainda tinham contorno marrom em volta da copa verde: a regra só clareava. Nas copas (`SELF_OUTLINE_LEAFY`), o marrom agora vira o tom da folhagem; tronco e vaso seguem como antes.
- As plantas pequenas (`prop_planta_*`) ficam de fora: já têm contorno na cor delas, e a regra acinzentava os caules finos.

## 354. A peça fica onde ela pôs; quem usa o lugar é que desvia (30/12/2026)

- Pedido dela: o editor de cena não proíbe mais peças na calçada, e se ali houver cena com NPC, o jogo muda o lugar do NPC.
- **Quem desvia** (`src/core/openSpot.ts`): com uma peça solta e sólida em cima do lugar, vale o quadro livre mais perto, de preferência para baixo. Serve para as pessoas das cenas, os vizinhos parados e os que passeiam, o Tião na fachada, os gatos que aparecem, a entregadora e as caixas do correio, os montes de neve dos pedidos, os enfeites de festa e a chegada da personagem. Sem peça em cima, tudo fica nos lugares de sempre.
- Fora do café, uma peça pode ficar na frente ou por cima de outra; só não a mesma peça duas vezes no mesmo ponto. No café, onde os móveis são da jogadora, a regra antiga continua.
- **O que ainda avisa:** peça na frente de uma porta, ponto de interação sem lugar para chegar perto e peças que fecham a rua de um lado ao outro. Dá para salvar mesmo assim. O aviso diz o nome da peça, e o clique a seleciona e leva até ela.
- **O que ainda impede:** peça que deixa um pedido da vila sem caminho a pé.

## 355. No editor, uma cena com problema não segura as outras (30/12/2026)

- Queixa dela: ao salvar o mercado, o editor pulava para a rua e não salvava nada. Ele gravava juntas todas as cenas mexidas, e a rua tinha algo pendente.
- Agora grava as que estão certas e fica na cena aberta; o recado diz qual não salvou e por quê (problema, aviso para conferir ou arquivo mudado por fora). Só leva para outra cena quando não há mais nada a salvar.

## 356. Lista de correções dela: cenas, telas, pausa e bancos (31/12/2026)

Correções pedidas depois de jogar.

- **Respiração:** a protagonista parada usa a animação desenhada (folha `idle`, 9 quadros). Os vizinhos, e ela segurando algo ou sentada, respiram com um quadro montado pelo jogo: a cabeça e o tronco sobem 1 pixel da arte e as pernas ficam no chão (`src/game/breathing.ts`). Sai o corpo inteiro esticando.
- **Neve no canteiro das árvores:** cobre a terra toda e as raízes saem de dentro dela (`snowBed`). Antes sobrava um buraco com terra em volta do tronco.
- **Corretora:** depois da vassoura, vai direto para a porta.
- **Chave em alta:** no centro da tela a chave da padaria usa arte própria de 256 px (`revealImage` em `data/items.json`, PixelLab Pixen, mesmo desenho do ícone). Na barra e na mochila segue o ícone de 64 px. Item sem `revealImage` mostra o ícone, como antes.
- **Miado do Botinhas:** toca na fala do fim da faxina e quando a porta abre. Fala e texto de cena aceitam `sound` (chave de `data/audio.json`).
- **Primeira refeição:** a fala e o cartão esperam ele ir até o pote e comer (efeito `waitMeal` da história). Se ele não chegar em 20 segundos, ou se ela sair do café, a história segue.
- **Pedidos da vila:** ícone da moeda e o valor.
- **Carrinho:** só − e + em cada item, e um "remover tudo" no fim.
- **Brincar:** nenhum gato pede, nem fica triste por isso, enquanto a varinha não está à venda e ela não tem uma.
- **Caixa de areia:** volta a vir vazia (muda a decisão 303). A meta agora tem ordem: comprar a caixa, comprar areia e encher, comprar a caminha.
- **Subconsciente:** com algo que ela ainda não leu, o ícone fica pulando com o "!" até ela abrir. O que já foi lido não vai para o save: ao carregar o jogo, avisa uma vez. A parte do atendimento não conta.
- **Pausa:** com o menu de itens, a mochila ou o celular abertos, o mundo inteiro para, não só o relógio (completa a decisão 303). A prateleira do mercado e o quadro do cardápio seguem sem pausar.
- **Clínica:** antes da inauguração, a plaquinha de horário diz "Em breve".
- **Bancos:** dá para sentar nos da rua, da praça e da clínica, e no banco de jardim dela, com E. Recompõe energia como o sofá. Cada banco tem os seus lugares (`spots` em `data/daynight.json`), com a dobra do joelho na beirada da madeira. Ela senta no lugar livre mais perto; com todos ocupados por gente ou gato, avisa.
- **Vizinhos sentados:** desde a decisão 354 eles sentavam no chão, na frente do banco, porque desviavam dele. Quem senta agora fica em cima do banco, no meio do lugar.

## 357. Subconsciente com o mesmo ícone nos dois lugares (31/12/2026)

- Pedido dela: o ícone do canto da tela era outro (uma bolinha com "...", feita por código). Agora é a mesma arte do menu de atalhos, no mesmo tamanho, com o "!" no canto.

## 358. Os lugares do banco são repartidos para a turma toda (31/12/2026)

- Queixa dela: na rua, duas vizinhas sentadas uma por cima da outra, uma delas no ar. O banco foi deslocado meio quadrado no editor de cena, e cada pessoa escolhia sozinha o lugar mais perto: a primeira pegava o da outra, e a segunda ficava sem nenhum.
- Agora a turma é resolvida de uma vez (`src/core/benchSpots.ts`): cada um no banco mais perto, um lugar para cada, quem está à esquerda fica à esquerda. Vale com o banco em qualquer ponto.
- Sem lugar livre (a personagem está nele), a pessoa não aparece; se vinha andando, vai embora.

## 359. O jogo ensina o subconsciente na primeira meta (31/12/2026)

- Pedido dela: quem joga não sabe por que o ícone pula nem como chegar lá. Entre um atalho próprio e ensinar no começo, ela escolheu ensinar.
- Ao entrar na padaria pela primeira vez, a personagem comenta que o que falta fazer fica no subconsciente. Embaixo do ícone fica um cartão que diz o que ele é, o que o "!" quer dizer e como abrir (texto próprio para teclado, toque e controle).
- O cartão não trava nada e fica até ela abrir o subconsciente uma vez. Até lá, o menu de atalhos já vem com o Subconsciente escolhido e pulando.
- A lição é uma flag que a história liga (`lesson.goals`, efeito `setFlag`) e que some quando ela abre (`lessonOn`, `lessonDone`). Quem já passou desse ponto não vê.

## 360. Ninguém fica sem saída juntando moedas; a entregadora não nasce dentro do café (31/12/2026)

- **Sem dinheiro no dia 2:** ela gastou a mais com ração, fez os 5 pedidos do dia (`offersPerDay`) e ficou sem as 205 moedas da cafeteira e sem nada para fazer, sem saber por quê.
  - **Reserva:** com uma meta de juntar moedas aberta e os pedidos do dia todos feitos, a vila oferece os que ficaram de fora do sorteio, com um aviso. No inverno, os pedidos de um dia somam 225 moedas: quem zerou o bolso ainda chega às 205 no mesmo dia. Sem meta de moedas, ou com o dinheiro na mão, nada muda.
  - **Se nem assim der:** um aviso, também no subconsciente, diz que os trabalhos de hoje acabaram e que amanhã tem mais.
  - Com a cafeteira já comprada, o passo "Junte 205 moedas" fica feito, mesmo que ela gaste o troco.
- **Entregadora no canto da tela:** quem entrava no café com o furgão ainda chegando via a entregadora nascer dentro do café, na posição que era da rua. A cena agora para quando ela sai da rua; as caixas já estão na porta.

## 361. Palavras-chave no subconsciente (31/12/2026)
Pedido: as frases curtas das metas deixam dúvida ("Faça os reparos internos com o Tião": o que é reparo, como se faz?). Algumas palavras ficam destacadas e, clicadas, abrem uma janelinha com a explicação. A explicação é sempre genérica: como fazer reparos, não os internos; como encomendar, não a lousa. Lista e textos aprovados pela Beatriz.
Decisão:
- **`data/glossary.json`** (18 termos): título, explicação e os trechos que ligam cada palavra (`match`; os colchetes marcam a parte destacada, como em "[Monte] a vitrine"). `src/core/glossary.ts` acha as palavras no texto (puro, testado): palavra inteira, cada termo uma vez, até 2 por linha, e nunca dentro do nome de um gato.
- Vale para tudo no painel (história, tarefas do dia, trabalhos, chegadas, pedidos dos amigos, conquistas e avisos). Passo já feito não tem destaque. O que é para procurar (a chave, a clínica pela primeira vez, as pistas) fica sem explicação.
- A janelinha abre por cima das metas; "Entendi", Esc, B ou tocar fora fecham só ela. No controle de videogame, o destaque volta para a palavra.
- **"Encomende" é o celular, "Compre" é o mercado:** tigela de água, tigela de ração, caixa de areia e caminha, que só existem no app Market, passam de "Compre" para "Encomende".
- O `npm run check` valida o arquivo, e o teste confere se os números das explicações (prazo da entrega, horários) são os do jogo.

## 362. Um cartão por item com as cores embaixo; novidades rolam no controle (31/12/2026)

- **Cores:** o mesmo desenho em cores diferentes vira um cartão só, com "Disponível nas cores:" e um quadradinho da cor do próprio desenho. Vale nas novidades, no Market e na Assistência. No Market, tocar no quadradinho troca a cor, e o pedido separa a quantidade por cor.
- As famílias ficam em `data/items.json` (`variants.colors`): caminha, almofada, novelo, sofá, criado-mudo e pufe. Balcões ficam de fora a pedido dela; poltronas, caixas de areia e quadros, porque cada um tem o seu desenho. Cada cor segue sendo um item (os IDs e os saves não mudam).
- **Novidades:** a janela não estava na lista das que o controle percorre. Agora o direcional e o analógico direito rolam (no teclado, as setas), e o "Oba!" fica fora da lista, sem cobrir os cartões.

## 363. Caixa de transporte gira com a personagem (31/12/2026)

- Ganhou vistas de costas e de lado (PixelLab, giro da mesma arte, 1 geração); a esquerda é o espelho da direita. Fica sempre na mesma altura, em qualquer direção e em todo passo (pedido dela), abaixo do rosto.

## 364. Ninguém atravessa ninguém; gato com caminho de verdade (31/12/2026)

- **Pessoas andando:** antes só quem estava parado bloqueava. Agora quem anda e a encontra na frente para e espera; depois de 2,5 segundos passa por ela, para nada travar. Na fila dos clientes, empurrar um pouco abre passagem (a fila não fecha a porta). Em cenas ninguém bloqueia.
- **Potes:** a colisão valia só para a arte do pote vazio; o cheio é outra peça e tinha ficado de fora.
- **Gato andando contra a parede:** ele ia em linha reta até o destino e ficava andando no lugar. Agora contorna móveis e paredes (`findPath`), e desiste antes se ela está no caminho.

## 365. Dona Neusa se apresenta; cardápio e despensa mais claros (31/12/2026)

- **Dona Neusa:** na primeira visita diz o nome, conta que mora perto e pergunta o nome da personagem. Só depois da resposta ela usa o nome.
- **Gabi:** o tchauzinho no fim da visita dura a metade.
- **Resumo do dia:** "Pedidos feitos" contava os trabalhos do mural. Agora são duas linhas: "Pedidos do café" (só depois que o café atende) e "Trabalhos para a vila" (só se fez algum).
- **Quadro do cardápio:** vazio, ele diz para escolher uma receita e já abre a primeira, com o "pôr no quadro" no topo. "Anotar ingredientes em falta" (era "Anotar o que falta") só aparece com algum item no quadro. A capacidade foi para o fim.
- **Despensa:** a receita diz o que falta comprar e o que já está na mochila e só falta guardar. A meta do primeiro cliente ganhou o passo "Guarde os ingredientes dela na despensa" (condição `menuStocked`), a fala antes dela explica, e nos 5 primeiros pedidos o jogo lembra ao chegar com compras na mochila.

## 366. O menu de atalhos pausa tudo, som também; o caixa já vem no Pagar (31/12/2026)

- **Pausa:** com o menu de atalhos (Tab, Y) e com tudo o que ele abre (celular, mochila, cardápio e subconsciente), o mundo para por inteiro. Antes o cardápio e o subconsciente não paravam, e a neve e a chuva continuavam caindo.
- **Som:** ao pausar (aqui e no menu de pausa), param a música, o ambiente e os efeitos em andamento, e voltam de onde estavam (`AudioManager.setPaused`, no lugar de `setMusicPaused`). Um efeito novo ainda toca, como resposta ao que ela faz no menu.
- **Caixa do mercado:** no controle, o destaque já começa no Pagar. Se o dinheiro não dá, começa no primeiro item.

## 367. Cliente só fica em pé sem cadeira livre (31/12/2026)

- Antes era um sorteio: com cadeira livre, 30% ficavam em pé. Agora `service.json: seatChance` é 1: bancada, mesa alta e balcão só recebem alguém quando não sobra cadeira. Quem já está em pé termina ali.

## 368. Ícones do menu de atalhos em alta; "Convide" explicado (31/12/2026)

- **Ícones:** subconsciente (nuvem com patinha), mochila, cardápio (lousa) e celular refeitos em 64 px, de frente e no mesmo estilo. Os antigos tinham 32 px, ampliados, cada um com um contorno e uma paleta. PixelLab (Pro Flash, com a caixa de transporte como estilo), 20 gerações. O contorno no tom de cada peça (decisão 325) sai no `npm run outline`. O do subconsciente também é o do canto da tela.
- **Palavra-chave:** "Convide", na meta dos preparativos da inauguração, explica que cada amigo tem dias e horários de passeio e que o convite sai na conversa, um amigo por dia.

## 369. Um destaque só no controle; barras de progresso sem rosa (31/12/2026)

- **Mochila, despensa e caixa pet:** o item escolhido e o botão da ação tinham a mesma moldura verde. Agora só o destaque do controle tem moldura; o item de quem são as ações fica com o fundo verde-claro. O foco que o navegador deixa em outro botão não desenha mais uma segunda moldura, em nenhuma janela (`padNav.ts`, `touch.css`).
- **Andar e agir:** parar num item já mostra os detalhes dele. O A vai para as ações e o B volta para o item (de novo, fecha).
- **Qual botão recebe o foco (também no mouse):** ingrediente, com a despensa aberta, o de guardar nela; utilidade (vassoura e afins), o da barra. Com a caixa pet aberta, o que ela aceita foca o de guardar nela. Um ingrediente que já está na despensa foca o de levar para a mochila.
- **Depois de guardar**, o destaque segue para o próximo item que dá para guardar (A, A, A guarda as compras). Tirando da despensa, fica no botão, para tirar outro pacote.
- **Barras de progresso:** preparo, consertos e louça eram rosa; agora verde-oliva, com fundo de papel (`scripts/art/progress-bar.ts`, usado pelo `import-fluxo.ts`). A varinha acompanha, e na pescaria o "escapando" é terracota.

## 370. Veículos no asfalto; cartaz no tronco (31/12/2026)

- **Carros, furgão do correio e ônibus do ponto** andam na mesma faixa, com as rodas `traffic.wheelsUp` (14 px) acima da borda de baixo da rua (`data/world.json`). Antes as rodas ficavam atrás da faixa de teclas, e o ônibus parava na altura dos pés dela, em cima da calçada, que ficou mais larga (decisão 347).
- **Ônibus:** ela desce até ele para embarcar e, na volta, aparece na fileira de baixo da calçada.
- **Cartaz da inauguração:** no canteiro em frente ao beco, subiu da base para o tronco da árvore.

## 371. O Market abre aos poucos depois do primeiro cliente (31/12/2026)

- Ao atender o primeiro cliente (por volta do dia 3), 59 itens entravam à venda de uma vez. Agora são 8, e o resto vem em etapas pequenas (`data/items.json: marketStages`):

| Quando | O que entra |
|---|---|
| Primeiro cliente | Xícaras, copos, pratos, bandeja, mesa quadrada; vaso, cacto e vaso de flor (a meta pede 3 plantas) |
| 1 dia depois | Mesa quadrada grande, mesas altas, bancada de parede, balcão com caixa |
| 2 dias depois | Ração premium, sacos de ração e de areia, arranhador de papelão, caminhas e caixa de areia de outras cores |
| Clínica abre (dia 6) | Latinha Recovery, cercadinho, manta, caixa pet, ração e areia de 10 kg |
| 4 dias depois | Vitrine, balcões verde e de ripas, mesa oval |
| 5 dias depois | Vasos, suculentas e flores |
| 7 dias depois | Toca, almofadas, novelos coloridos |
| 9 dias depois | Plantas altas e penduradas |

- O que a pessoa já comprou continua com ela. Num jogo em andamento, o que ainda não chegou na etapa sai da loja e volta no dia certo.

## 372. A Jacque no horário certo, gatos andando e o convite que falta (31/12/2026)

- **Horário:** cada amigo atravessava a rua uma vez por dia, em uns 20 segundos, e sumia. Nos preparativos da inauguração, quem falta convidar agora vai e volta durante todo o horário da pista, até a conversa (`session.walksAgain`).
- **Gatos dela:** deslizavam sentados de frente porque o passeio não criava as animações deles. Agora andam de lado e sentam quando ela para (`WalkFollowers.ts`).
- **Convite:** continua um por dia, mas a pista mandava falar com outra pessoa no mesmo dia, e a conversa saía sem convite e sem explicação. A pista diz "Amanhã, chama também!", e, se o convite de hoje já foi, ela pensa que fica para amanhã (`invite.wait`). O convite também não depende mais de ser a primeira conversa do dia.

## 373. Chega sempre de ônibus e sino da porta do café (31/12/2026)

- **Chegada:** quem não dorme no café chega de ônibus toda manhã, no ponto, seja como for que o dia anterior acabou (porta do café, ônibus ou hora-limite). Só com a cama no porão ela acorda lá dentro (`session.endDay`, `busArrival`; sai a marca `bus.rode_home`). As cenas da manhã esperam o ônibus ir embora.
- **Sino:** toca uma vez por cliente, ao passar pela porta (evento novo `customer.entered`; antes repetia quando a pessoa saía da fila e sentava).
- **Distância:** `heard`, na regra do som em `data/audio.json`: inteiro no café; na rua, 65% na porta e caindo até sumir a 20 células, ainda audível na loja de móveis e no mercado; dentro do mercado, 25%; nos outros mapas, não se ouve (`src/core/hearing.ts`).

## 374. Som de meta cumprida (31/12/2026)

- **Som:** cada passo riscado de uma meta toca o som curto de conquista (`goal.step_done`, `sfx success`). O último passo fecha a meta e toca a musiquinha que já existia, agora só para marcos com meta visível (`goal.completed`). Um passo que se desfaz e refaz não toca de novo, e carregar o jogo também não.
- **Plantas:** a meta conta só as plantas colocadas no café (`placedTag`); comprar, receber ou pegar a caixa não risca. Teste novo trava essa regra.

## 375. Entregar ao cliente sentado sem "lugar ocupado" (31/12/2026)

- Apertar de novo logo depois de entregar tentava sentar na cadeira do cliente. Agora a cadeira com cliente não entra na escolha do botão de usar (`session.seatNear`); clicando nela, a explicação continua.
- Clicar no cliente, ou na mesa dele, com o pedido na mão entrega (antes só o botão entregava).

## 376. Controle: o destaque fica no item, e os lados mudam a quantidade (31/12/2026)

- **Onde:** prateleira do mercado, caixa e Market do celular. O destaque fica no item inteiro (`data-pad-qty`); direita põe um, esquerda tira um. O A põe mais um no mercado e no caixa; no Market, segue como o clique. O + e o − continuam no mouse e no toque.
- **Market em duas colunas:** como os lados mudam a quantidade, para cima e para baixo passam por todos os itens, na ordem de leitura (`data-pad-flow`). As cores do item são uma parada: ali os lados trocam a cor.
- No caixa, o destaque segue começando em Pagar.

## 377. As cenas do café esperam ela estar lá dentro (31/12/2026)

- **Problema:** ela saía no instante em que a cena do Tião começava; a cena rodava na rua e ele sumia sem a pergunta.
- **Agora:** Tião, entrega da Fernanda e adoções só começam com ela dentro do café, longe da porta. Saindo antes, a cena espera a volta. Começou, ela fica parada até a conversa acabar (`settledInCafe`, `sceneHold`).
- **Primeiro gato doente:** a cena vem às 7:30, e não assim que ela entra.

## 378. Gato na caixa de transporte mia; só ronrona no colo, dentro do café (31/12/2026)

- Na caixa (rua, clínica, ou no café esperando o cercadinho): um miado de susto a cada 5 segundos, mais agudo; filhote tem o dele (`carrierMeow`, em `data/audio.json`).
- **Fala da Fernanda** sobre doença que passa: vale "se você tiver outro gato", e avisa que o cercadinho vende no Market. Com um gato só, ele vai para o chão sem a pergunta de isolar.

## 379. Testes de tela rápidos (31/12/2026)

- Os 23 levam cerca de 2 minutos; o dos cômodos, menos de 1 (passava de 3). `tests/e2e/fast.ts`: cenas 5 vezes mais rápidas (o andar e as regras na velocidade normal), placa de vídeo e 4 testes ao mesmo tempo.
- O controle ligado no computador não entra mais nos testes (exceto o de mentira, do teste do controle).
- `E2E_SPEED=1` roda na velocidade do jogo; `E2E_WORKERS` muda quantos ao mesmo tempo; `E2E_TRACE=1` grava o passo a passo.

## 380. Remédio com cenário e gato maior na varinha (31/12/2026)

- **Remédio:** o piso repetido deu lugar a uma imagem só (`backdrop.scene` em `data/minigames.json`, 1280 x 720; sem o arquivo, voltam o assoalho e o tapete). Parede creme lisa, rodapé, piso e tapete na proporção do gato: o rodapé tem 68 px e o tapete sai pela borda da tela. Nada de lambri, cortina ou prateleira: ao lado do gato ampliado, tudo teria de ser enorme. O pote desceu para o piso.
- **Tapete e rodapé em alta:** gerados no PixelLab (458 x 256 e 320 x 136) a partir das peças do café. O PixelLab copiou as patinhas e o rosto em blocos, sem ganho de detalhe: eles, a trama e as bordas foram redesenhados por código na resolução cheia, nas cores do tapete do jogo, e do gerado ficaram as franjas. O contorno é marrom, não preto (decisão 325).
- **Comprimido:** novo no PixelLab, coral e verde como o do rótulo do frasco (`remedio`), na diagonal (redesenhado por código nas mesmas cores) e com sombra na comida, com o pixel do tamanho do da tigela; a grade da cobertura ganhou linhas para a dificuldade não mudar; o antigo tinha metade disso e era esticado.
- **Gato do remédio:** 20% menor que na escovação (uns 184 px).
- **Sombra nos closes (remédio e varinha):** só um filete colado no contorno das patas e do rabo (`addContactShadow`). Qualquer mancha que passe do contorno, ampliada, faz parecer que ele flutua.
- **Varinha:** o gato passou de 48 para uns 115 px de altura, e o pompom dobrou. Ele não fica do tamanho do remédio porque não sobraria espaço para correr. A área de jogo, a velocidade dele e a distância do bote acompanham o tamanho. O fundo é o mesmo piso, visto de cima, com o tapete inteiro.
- **Fantasia:** fica como está.

## 381. Mini games ao ar livre com o cenário do jogo (31/12/2026)

- **Pedido:** arrumar o cenário dos mini games em lugares externos (caça ao filhote, gato em fuga, entrega...). Eles usavam uma calçada vazia, com peças soltas, de antes das fachadas e do acabamento da rua (decisões 330 e 350).
- **Rua dos mini games** (`map.minigame_chase`, agora 32 x 15): as fachadas da rua (casas, móveis, beco, clínica e praça), quatro linhas de calçada, meio-fio e asfalto. Postes no meio-fio, banco, correio e árvore encostados nas casas, canteiros e neve como na rua. O café e o mercado ficam de fora: a fachada do café muda com a reforma.
- **Mesmo acabamento do mundo:** `MiniGameScene.drawOutdoorMap` usa o `SceneryLayer` (chão pintado, plantas, sombra do sol, também a de quem anda) na fuga, no filhote, na entrega e na confiança (praça). As imagens geradas têm nome próprio (`tag`), para não apagar as do mundo parado atrás, e saem com a cena. A luz é sempre a das 8h30.
- **Lugares novos:** esconderijos encostados nas casas ou ao lado dos postes; a primeira bicicleta anda no asfalto; o cliente espera no portão da praça. O esconderijo "carro" saiu dos sorteios: tinha um tile, do tamanho do gato. A lixeira de enfeite também: parecia esconderijo.
- **Pescaria:** a margem de lá tem os telhados da vila, a sebe e árvores, na estação. **Montar a feira:** o gramado do jardim (decisão 352), na cor da estação.
- **Esconderijos com a arte atual:** a caixa, a lixeira e o arbusto antigos (32 px ampliados, de 5 a 8 cores) deram lugar aos tiles do catálogo, na estação e com a neve deles (`hideoutTiles`). Na fuga, `peekTiles` e `peekFrames` dizem o desenho com o gato espiando.
- **Gerado (4 imagens, edição das nossas peças):** os olhos do gato na lixeira, com a tampa levantada, e no arbusto em cada estação (`chase/hide_peek.png`). Só os olhos, porque o gato que foge muda de cor. O resto é arte que já existia.

## 382. Faxina sem tarefa em destaque (01/01/2027)

- Na meta "Uma boa faxina", as teias, a varrida e o balde ficam no mesmo nível (`together`, como em "Mesa e cadeira"). A ordem não importa, e o destaque na primeira fazia parecer que varrer era parte de tirar as teias.
- O título da meta no subconsciente fica em negrito, como as palavras-chave, para separar do que é tarefa.

## 383. Market no controle: o direcional anda, o A põe e o X tira (01/01/2027)

- **Por quê:** o Market tem itens lado a lado, e os lados mudavam a quantidade (decisão 376): não dava para ir ao vizinho.
- **Market do celular:** o direcional anda entre os cartões nas quatro direções; o A põe um no pedido e o X tira. No controle, o A também pede mais um do item que ela já tem (pôr no café fica pela mochila); no mouse e no toque, nada muda.
- **Mercado e caixa:** uma coluna só, então os lados continuam mudando a quantidade, e o X também tira.
- A dica "A põe · X tira" aparece nas lojas só com o controle em uso, e está no Como jogar.

## 384. A cena interrompida volta, mesmo que outro marco tenha fechado junto (01/01/2027)

- **O que aconteceu:** a página recarregou durante a visita da Gabi, e a cena e a louça se perderam. Ao carregar, só a cena do último marco tocava de novo; com a mesa e a cadeira já montadas, o marco das cadeiras fecha durante a visita e vira o último.
- **Agora:** tocam de novo as cenas sem `seen.<id>` do último marco, dos marcos do dia e, de qualquer dia, as que dão um item (a chave da padaria, a louça da Gabi). Assim o save de quem já perdeu a visita também se recupera ao carregar. Cenas antigas que não dão nada ficam de fora: saves velhos não têm a marca de cenas que mudaram depois.

## 385. Na pausa, a música segue na metade do volume (01/01/2027)

- Com um menu que pausa aberto, a música que já tocava continua a 50% do volume dela (`data/audio.json: pausedMusic`) e volta ao normal ao fechar. Ambiente e efeitos seguem parando, como na decisão 366. Se nenhuma música tocava, nenhuma começa na pausa.

## 386. Gato da varinha 20% menor (01/01/2027)

- De uns 115 para uns 92 px de altura (`WandScene.ts: CAT_SCALE`, de 5x para 4x), com mais espaço para correr no tapete. A distância do bote e a velocidade não mudam; o pompom caiu para a metade, para não ficar do tamanho do gato. A sombra e as falas acompanham o tamanho.

## 387. Cadeira encostada na mesa (01/01/2027)

- Com uma mesa do lado para onde a cadeira olha, ela chega mais perto (`data/items.json: tuck`), e quem senta vai junto, seja cliente ou a personagem. De lado, 5 px; na mesa quadrada e na oval, 3 (`sideTuck`, na mesa). É o que cabe sem a perna de ninguém tocar na mesa, medido com todos os clientes. Vale para as cadeiras que já estão no café. Ela continua na própria célula nas contas de lugar e caminho.

## 388. Sino de loja na porta e louça na pia (01/01/2027)

- O sino era melódico e se confundia com os sons de conquista. Agora é um sininho de latão com batidas irregulares, que perdem a força (`door_bell`), feito por código (`npm run synth-sfx`, fora do Git como o resto do áudio).
- **Louça na pia:** a água abre (`dish_water_on`) e em pouco mais de 1 s vem a louça batendo, com a água baixa por baixo (`dish_washing`); no fim, um prato no escorredor (`dishes_clink`). Sons do PixelLab (7 gerações), montados pelo mesmo script. A primeira versão, feita por código, não parecia louça. A lava-louças continua só com a água (`sink_water`). `intro`, em `data/audio.json`, é um som que toca uma vez antes da repetição.

## 389. Cuidar do gato não dá moedas (01/01/2027)

- A varinha, a escova e o remédio pagavam de 4 a 16 moedas; agora, nada. Continuam valendo para o gato (felicidade, higiene, saúde e afeto). Num mini game sem moedas, o botão de pular, a pausa e o resultado não falam delas.

## 390. Petisco dá um coração (01/01/2027)

- O primeiro petisco do dia de cada gato vale um coração inteiro (`treatFirstPoints`: 100 pontos); os outros do mesmo dia continuam em 40. Todo petisco faz subir um coração em cima do gato, mais alto que o balão do que ele precisa.

## 391. Colisão sem brechas (01/01/2027)

- **Vãos:** a base dos móveis só fecha meia célula, e entre dois móveis encostados (ou entre o móvel e a parede) sobrava uma faixa por onde ela entrava: no meio da banca lateral do mercado, por exemplo. `solidBoxes` agora fecha esses vãos.
- **Peças baixas** (bancas de frutas, freezers, banca de plantas): fecham 80% da célula (`world.deepBaseTiles`).
- **Moitas e arbustos** do acabamento (`data/scenery.json`): os de tile sólido fecham o pé para a personagem (`plantBoxes`), menos na frente de portas e os que cedem o lugar a um móvel. Capim e flores continuam livres. Quem anda sozinho segue pela grade, que não mudou.
- **Tião no café:** se tem um móvel ou pote no lugar da obra, ele trabalha no livre mais perto, na mesma parede, com a fita e o cone; se ela põe algo ali na hora, ele sai.

## 392. Clientes andam em linha reta, também na diagonal (01/01/2027)

- Os clientes ainda andavam em L, de quina em quina; agora usam o mesmo caminho dos vizinhos (`smoothPath`). Os desenhos de caminhada na diagonal só existem para a protagonista: os outros usam o de lado, de frente ou de costas.

## 393. Papéis de parede redesenhados, na linha do salão novo (01/01/2027)

- Os 12 papéis antigos (listras, menta, bolinhas, raminhos, ripado, tijolinho, azulejo metrô e xadrez) e o lambri envernizado destoavam das paredes da decisão 328: miúdos, com muito contraste ou com emenda aparente.
- **Agora:** motivos maiores e calmos, nas cores dos móveis, sobre a mesma textura das pinturas lisas. O envernizado tem os mesmos painéis dos outros lambris, em madeira cor de mel.
- Eram desenhados no código, sem gerar arte; a decisão 394 trocou esses desenhos. IDs, nomes e preços não mudaram. As paredes gastas do começo também não.
- **Rodapé sempre:** onde ela tira o lambri e põe papel de parede, a parede ganha o mesmo rodapé de madeira (`trim_baseboard`, ligado à superfície por `baseboard` no mapa). O lambri já tem o dele.

## 394. Paredes e pisos do salão em tons pastel, e o café começa com um piso só (01/01/2027)

- Os papéis desenhados no código (393) tinham tons demais e não pareciam pixel art ao lado do resto. Agora 14 desenhos vêm do PixelLab (84 gerações), com os do código como molde, em `assets/_pixellab/papeis_parede`.
- `scripts/art/cafe-surfaces.ts` transforma cada um em tile de 64 px: poucas cores chapadas, a emenda acertada e as variações de cor por código. As bolinhas são desenhadas ali. Carvalho, nogueira, taco, terracota, azulejo menta e os xadrezes só clarearam.
- Lambris sálvia, azul, terracota e envernizado mais claros; o creme ficou igual. Tudo mais pastel. IDs e preços não mudaram; "Xadrez preto e creme" virou "Xadrez cinza e creme".
- **Piso do começo:** cimento queimado gasto no salão e no balcão (`floor_concrete_old`), e a reforma do Tião devolve o mesmo cimento, novo, nos dois. Quem já reformou continua com o piso que tem.
- Os tiles de chão são vistos retos de cima e os de parede retos de frente; o 3/4 vem do que tem altura e das sombras.

## 395. Sombra na parede (01/01/2027)

- Nos interiores (café, mercado e clínica), o que está pendurado ou encostado na parede joga uma sombra curta para a direita e para baixo (a luz da arte vem de cima, à esquerda). A moldura do teto sombreia a faixa logo embaixo.
- `src/core/wallShadow.ts` diz onde vai cada silhueta; `AmbienceLayer` pinta todas numa imagem só, sem escurecer em dobro onde se cruzam. Cor, força e distância em `data/daynight.json`: `ambience.wallShadow`.
- Só vale na parede vista de frente: a divisória, as laterais e a sebe do quintal ficam de fora. Peça vazada (os cartazes da clínica) não mostra a sombra por dentro.

## 396. Conquistas para colecionar (01/01/2027)

- A lista que libera coisas (`data/milestones.json`, ids `milestone.*`) passa a se chamar **Metas do café** na tela; segue no app Café em números.
- **Conquistas** é um álbum novo, app próprio no celular: 24 medalhas (`data/achievements.json`, ids `achievement.*`, os mesmos que irão para a Steam), só para colecionar, sem moedas nem prêmio (escolha da Beatriz). As que faltam ficam apagadas, com dica e progresso; duas são secretas ("???").
- Cada uma sai uma vez, com o dia. O aviso aparece no canto de baixo, à esquerda, sem pausar; várias entram em fila.
- Save antigo: as que o save comprova entram juntas num aviso só. As contagens que ninguém guardava (petiscos, louça, 5 estrelas, curas, adoções, noites até as 2h) começam do zero.
- "Noite em claro" é ficar de pé até as 2h (véspera de folga): o desmaio nunca chega a acontecer, porque a hora-limite vem antes.

## 397. Livro de receitas (01/01/2027)

- **Quem dá é a Camila**, numa visita ao café (`data/recipe_book.json: visit`): a partir do dia 14 de inverno, café aberto, entre 10h e 17h, com o chá preto já aprendido, num dia sem festa, sem gato chegando e sem a visita da Jacque. Não deu num dia, vem no próximo livre; interrompida, volta ao carregar.
- Ela entra com fome, conversa, dá um de dois cadernos comprados por engano, a receita mais nova é escrita na hora e ela **vira cliente de verdade**: senta, pede chá preto (sem ele, outra coisa do quadro de que não desgosta), paga e vai. Sem mesa livre, espera na fila sem perder a paciência e o jogo segue. Fechou o café sem atender: vai embora sem avaliar.
- Daí em diante os dois se conhecem (`met.camila`): presentes, praça aos sábados, convite e cena da inauguração. Na CED ela não se apresenta de novo. Se a CED vier antes, na visita ela só cumprimenta.
- O livro fica na **mochila** (botão de abrir) e num botão do **Cardápio**; a tecla L também abre. O menu de atalhos continua com quatro pontas (o quinto losango, no meio, foi testado e a Beatriz não gostou).
- Cinco capítulos, cada um com índice: as que faltam são uma linha em branco com "?". A página tem ingredientes, equipamento e tempo, preço, época, dia e vizinho que ensinou, vezes servida e quem ama (só gosto já descoberto). Carimbo de patinha com 50 servidas.
- Setas ou LB/RB viram a página, com a folha virando; B volta ao índice. A tela de receita nova ganha o botão "Ver no livro". A lista de receitas saiu do app Café em números.
- O chocolate quente da ceia de Natal (receita especial) fica fora do livro, como já ficava fora das aprendidas.
- **Arte:** página, medalhas, ícones e carimbo do PixelLab (`npm run conquistas`), com o contorno passado para a cor da peça (decisão 325). Moldura de prata e de bronze: a dourada com as cores trocadas.
- **Falta:** a Camila sentada (fica em pé no lugar, `PLACEHOLDER(arte)`) e o som de virar página (`PLACEHOLDER(som)`).
- Save v45: `achievements`, `recipeBook` e o convidado na fila do café (`npc`, `order`).

## 398. Subconsciente em duas partes, com a meta longa recolhida (01/01/2027)

- Um título geral grande ("Subconsciente") e só duas partes: **Hoje** (a rotina e o café, antes "diários" e "café") e **Metas**. Os três títulos tinham o mesmo tamanho e pareciam janelas diferentes.
- A meta que dura semanas (`goal.long` em `story.json`; `prep.long` na ceia de Natal) abre inteira na primeira vez e depois vira uma linha, com a data e quantos passos já foram: "A inauguração · dia 26 · 0 de 3". Clique ou A na linha abre e fecha. Se ganhar um passo novo, abre de novo uma vez.
- Tudo no mesmo fundo, sem cartão branco por dentro e sem transparência.

## 399. NPCs na proporção da protagonista: a cliente 04 é a primeira (01/01/2027)

- Os NPCs pareciam um desenho à parte: cabeça maior que a da protagonista para o tamanho do corpo. Cada um será refeito na proporção dela, mantendo rosto, roupa e jeito. As alturas podem variar. Um por vez, com a frente aprovada antes do resto.
- **Como:** a frente sai do desenho atual (o rosto original, sem redesenhar, numa cabeça menor); o PixelLab gira e anima; os passos de frente e as poses sentadas seguem o esqueleto da protagonista. NPC não tem caminhada na diagonal.
- **Folha nova** `npc_customer_04_v2.png` (8 colunas), pronta em `assets/_pixellab/personagens/npcs_proporcao/pronto` e copiada por `npm run npcs`. O ID não mudou.
- **Caminhada com mais quadros** (`data/npcs.json`): `walkFrames` diz quantos em cada direção (padrão 4) e `walkSeconds` a duração de um ciclo, igual em todas. A dela dura 0,6 s, medida pela passada, para o pé escorregar pouco na velocidade dos NPCs.

## 400. O Tião na proporção da protagonista, com uma cena de obra contínua (01/01/2027)

- Segundo NPC refeito (decisão 399). A frente tem retoques à mão da Beatriz. Folha nova `npc_builder_v2.png` (144x128, 8 colunas); o ID não mudou. O retrato das conversas continua o de antes.
- **Cena da obra** (`extras.martelando`): martela, abaixa, troca o martelo pelo rolo, pinta, abaixa e troca de volta. São 24 quadros e 18,5 s, em duas voltas com números diferentes de marteladas e passadas, para não ficar repetitivo.
- **Conserto de equipamento** (`extras.consertando`): só o martelo, sem rolo; pintar o fogão não faz sentido.
- **Recuo** (`extrasShift`): trabalhando, ele fica 8 px para trás do centro do quadrado, para as ferramentas no chão não passarem por cima da parede.
- Sem aceno por enquanto: `acenar` e `segurando` são ele parado de frente.

## 401. Dica de sentar só encostada no banco (01/01/2027)

- **Alcance:** a dica e o E do banco contavam tiles inteiros e apareciam a mais de um tile dele. Agora os pés precisam estar a até 10 px da base do banco (`daynight.json: seat.benchGap`), de qualquer lado. Clicar no banco continua valendo como antes.
- **Posição:** a plaquinha cola no encosto (`top` de cada banco). Com alguém sentado, fica no alto da peça, para não tampar o rosto.

## 402. Guia de passeio da Jacque (01/01/2027)

- No passeio da rua, uma guia desenhada por código vai da mão da Jacque até a coleira de cada gato, uma cor por gato (`npcs.json: walks[].leash`). Ela acompanha a mão em cada quadro da caminhada, cai em curva quando o gato chega perto e passa por trás dos outros gatos. O pescoço foi medido na folha dos gatos, por direção (`cat_sprites.json: collars`). Os outros vizinhos não têm guia.

## 403. Carros novos, na proporção das pessoas e pintados por código (01/01/2027)

- Os carros antigos eram pequenos ao lado dos personagens. Os novos, na tela, com uma pessoa de uns 120 px de altura: compacto 243 x 130, sedã 250 x 102, fusca 251 x 126 e furgão 328 x 190 (bem maior que o compacto). O furgão é o mesmo das entregas.
- **Uma arte por modelo, com a lataria em verde vivo:** `npm run carros` passa o contorno para a cor da peça, troca o verde por cada cor e espelha para o outro lado. Cor nova: uma linha em `PAINT` (`scripts/import-cars.ts`) e o nome em `world.json: traffic.vehicles[].colors`.
- A cor é sorteada por passagem, com semente própria, e nunca repete a do carro anterior. Os IDs dos veículos não mudaram.
- O furgão veio menor que o pedido e foi ampliado em 4/3 por código, com as bordas refeitas (`scripts/art/grow.ts`). Na entrega, ele para pela frente, para não cobrir a entregadora.

## 404. Cabelo da protagonista balança ao andar (01/01/2027)

- O cabelo era o mesmo desenho em todos os quadros, só subindo e descendo com a cabeça, e parecia duro. Agora a cabeça fica firme e as pontas atrasam, como na cliente 04 refeita: ao andar, com a bandeja e com o gato no colo.
- **Por código, sem gerar arte:** `scripts/art/hair-sway.ts`, aplicado pelo `npm run mannequin`. Os desenhos de origem não mudam.
- **De costas é mais suave** (ela achou a primeira versão exagerada): poucas mechas largas, quase juntas, e só a parte de baixo se move. Cabelo na altura do ombro balança 1 px; até o queixo e o black power não mudam.
- Os NPCs ganham o movimento quando são refeitos no PixelLab (decisão 399), não por aqui.

## 405. Contorno da pele e do cabelo na proporção da cor (01/01/2027)
- Pedido da Beatriz, a partir da Fernanda nova: o contorno da pele é o tom de pele cerca de **52% mais escuro**, em todos os tons. Antes, parte do contorno era uma cor fixa (vinho) e parte mudava com a pele, e ele ficava manchado. Padrão também para os próximos NPCs.
- Na máscara da roupa, o contorno virou a região 9 (`REGION.outline`), marcada por `npm run mannequin` (`skinOutline`): a borda do corpo, os riscos escuros dos dedos e das pernas e a borda da mão na frente da roupa. Buracos no contorno entram juntos. A proporção fica em `mannequin.outline` (`data/character.json`). O desenho das roupas não mudou.
- **Cabelo castanho**: os pedaços quase pretos da borda sobem até 52% da luz média do cabelo (`mannequin.hairOutline`, `scripts/art/hair-outline.ts`). Só a borda muda; as outras cores continuam iguais e podem entrar na lista depois.
- Cliente 04 e Tião, feitos antes desta regra, receberam o mesmo contorno (`994f42` e `964635`), só na borda da pele; rosto, cabelo, roupa e ferramentas não mudaram.

## 406. A Fernanda na proporção da protagonista (01/01/2027)
- Terceiro NPC refeito (decisão 399). Folha nova `npc_fernanda_v2.png` (112x128, 8 colunas, 8 quadros por direção, ciclo de 0,6 s), copiada por `npm run npcs`. O ID não mudou e o retrato das conversas continua o de antes.
- **Receita que deu certo para a frente:** a protagonista como âncora de estilo, o desenho atual da NPC como referência e a descrição completa dela. É a receita dos próximos.
- O contorno da pele já segue a decisão 405.

## 407. A Jacque na proporção da protagonista (01/01/2027)
- Quarto NPC refeito (decisão 399). Folha nova `npc_jacque_v2.png` (112x128, 8 colunas), copiada por `npm run npcs`. Óculos, piercing, olhos castanhos escuros, pulseira e estampa de gato continuam. O ID e o retrato das conversas não mudaram.
- **O andar usa o da protagonista como molde:** corpo, braços e pernas vêm das folhas de caminhada dela (6 quadros, 0,6 s), com a roupa da Jacque; cabeça, estampa e cinto são os da Jacque. As duas tentativas com movimento gerado foram recusadas. É o método dos próximos, uma direção por vez.
- `walkFrom` (opcional em `data/npcs.json`): coluna em que a caminhada começa. Com 1, a coluna 0 guarda só a parada.
- O aceno tem 8 quadros em 1 segundo, o tempo das cenas. A pose `segurando`, que nenhuma cena usava, saiu.
- **Corpo mais cheio (02/01/2027):** a Beatriz achou a Jacque magra. Cintura, quadril e pernas alargados por código em toda a folha, sem gerar; cabeça, estampa, cinto e grossura dos braços iguais.

## 408. A Dona Neusa na proporção da protagonista (01/01/2027)
- Quinto NPC refeito (decisão 399): mais baixa, mais gordinha e com cara de senhora. Folha nova `npc_neusa_v2.png` (112x128, 9 colunas), copiada por `npm run npcs`. O ID e o retrato das conversas não mudaram.
- **Andar mais lento que o da protagonista:** ciclo de 0,8 s em todas as direções, com 6 quadros de frente e de costas e 8 de lado.
- **NPC de saia:** as pernas de frente e de costas são as da protagonista de vestido branco, desenhadas andando, na cor e na grossura dela. Mover por código a perna da pose parada foi recusado duas vezes: parecia que ela só levantava e abaixava o pé.
- **Aceno e xícara gerados no PixelLab (10 gerações, 18 no total):** o corpo todo acompanha o movimento, e a xícara agora tem um golinho. Os braços aproveitados da folha antiga foram recusados. Cada um dura 1,4 segundo, e as cenas foram ajustadas a esse tempo. Se a conversa continua, ela segura a xícara uns 3 segundos entre um gole e outro. A pose da bolsa saiu: quando dá as moedas, ela fica parada.
