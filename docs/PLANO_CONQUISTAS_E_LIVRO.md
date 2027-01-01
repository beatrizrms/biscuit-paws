# Plano: conquistas colecionáveis e livro de receitas (01/01/2027)

Situação: **feito** (decisões 396 e 397, que valem onde diferem deste plano: a Camila dá o livro, e ele fica na mochila e no Cardápio). Falta a arte da Camila sentada.

## O que já existe

- **"Conquistas" de hoje** (`data/milestones.json`, 44, aba do app Café em números): são metas que liberam receita,
  cômodo ou item ("atenda 30 clientes: suco de laranja"). É uma escada de desbloqueio, em texto, sem nada para
  colecionar. A tela também lista as receitas aprendidas.
- **Receitas:** 48 em `data/recipes.json`. O save já guarda o dia em que cada uma foi aprendida (`recipesOn`) e quantas
  vezes foi servida (`stats.totals.recipes`, desde a decisão 317).

## Parte 1: conquistas com medalha

- **O que muda de nome:** a lista de hoje passa a se chamar **Metas do café** (continua igual, liberando coisas).
  "Conquistas" passa a ser só o álbum novo. A lista de receitas sai dali e vai para o livro.
- **O que é:** cada conquista é uma medalha desenhada, ganha uma vez, com o dia. Só coleção: não dá moedas nem libera
  nada, então ninguém fica preso por falta de uma.
- **Ao ganhar:** um aviso no canto da tela, com a medalha, o nome e um som próprio. Não pausa o jogo; várias juntas
  entram em fila.
- **Álbum:** app novo no celular, **Conquistas**. Grade de medalhas; as que faltam em cinza, com a dica e o progresso
  (12/50). As secretas mostram "???". No alto, quantas de quantas. Funciona no controle.
- **Save antigo:** as que dá para saber pelo save entram de uma vez, num aviso só ("Você já tinha 7"). As que
  dependem de contagem nova começam do zero.
- **Steam:** cada uma tem um ID fixo (`achievement.*`). Quando houver a conta da Steam, o mesmo ID liga as conquistas
  de lá, pela camada `src/platform/`.

### Primeira lista (24; nomes e números para você mudar)

| Grupo | Conquista | Como ganha |
|---|---|---|
| Gatos | Primeiro amigo | Abrigue o primeiro gato |
| Gatos | Casa de bigodes | 10 gatos já passaram pelo café |
| Gatos | Coração de gato | Chegue a 10 corações com um gato |
| Gatos | Novo lar | Primeira adoção |
| Gatos | Álbum de despedidas | 10 adoções |
| Gatos | Mão firme | Cure 5 gatos doentes |
| Gatos | Ronrom garantido | 20 petiscos dados |
| Café | Portas abertas | Atenda o primeiro cliente |
| Café | Fita cortada | Inaugure o café |
| Café | Cem xícaras | Atenda 100 clientes |
| Café | Mil xícaras | Atenda 1.000 clientes |
| Café | Cinco estrelas | Receba 20 avaliações de 5 estrelas |
| Café | Pia brilhando | Lave 100 louças |
| Receitas | Primeira página | Comece o livro de receitas |
| Receitas | Meio livro | Aprenda metade das receitas |
| Receitas | Livro completo | Aprenda todas as receitas |
| Vila | Boa vizinhança | 5 corações com 3 vizinhos |
| Vila | Alma gêmea | 10 corações com um vizinho |
| Vila | Gatinhos da vila | Primeira campanha de castração |
| Vila | Dia de feira | Primeira feira de adoção |
| Festas | Ano redondo | Participe de uma festa em cada estação |
| Festas | Feliz Ano Novo | Veja os fogos com a vila |
| Secreta | Cliente de quatro patas | Dê comida ao Joca |
| Secreta | Noite em claro | Fique de pé até desmaiar de sono |

## Parte 2: livro de receitas

- **Como aparece:** na primeira receita ganha (o chá preto), logo depois da tela de novidade. A personagem tem a ideia:
  "Se eu não anotar, vou esquecer. Este café precisa de um livro de receitas." O livro aparece na tela, com o café preto
  já na primeira página e o chá preto sendo escrito na segunda. Junta as suas duas ideias numa cena curta. Se o jogo
  for interrompido, a cena volta.
- **Em save antigo:** a cena acontece na próxima vez que ela entrar no salão, já com tudo o que ela sabe anotado.
- **Como abre:** **um atalho no menu de atalhos**, no meio do losango (e a tecla L). Na tela de
  receita nova, um botão "Ver no livro".
- **Cada página:** desenho da receita, nome, ingredientes, equipamento, tempo, preço, época do ano, quando e com quem
  ela aprendeu, quantas vezes foi servida e de qual vizinho é a favorita (só os gostos já descobertos).
- **Índice:** Bebidas quentes, Bebidas geladas, Salgados, Doces, Festas. As que faltam aparecem como página em branco
  com "?", sem contar qual é nem como conseguir.
- **Carimbo de patinha:** na página da receita servida 50 vezes.
- **Virar página:** setas, direcional ou LB/RB, com som de papel.

## Arte no PixelLab (proposta; nada gerado)

Uma opção por item. Antes de gerar, cada tamanho é medido na tela do jogo, com um teste do tamanho em cima do print.

| Peça | Tamanho | Gerações |
|---|---|---|
| Molduras de medalha (bronze, prata, ouro) | 3 de 64x64 | 3 |
| Desenhos do meio das medalhas | 24 de 64x64 | 24 |
| Ícone do app Conquistas | 64x64 | 1 |
| Página do livro (a outra é a mesma, espelhada) | 500x524 | 3 |
| Capa do livro, para a cena | 192x256 | 2 |
| Ícone do livro, carimbo de patinha, marcador de página | 3 de 64x64 | 3 |
| **Total** | | **36** |

- O desenho das receitas é o que o jogo já tem (64x64). Ilustrações maiores seriam mais 48 gerações, só se fizerem falta.
- Começo por **uma medalha e a página do livro** (1 moldura, 1 desenho e a página: 5 gerações), para aprovar o estilo
  antes do resto.

## Ordem

1. Dados e regras das conquistas no núcleo, save novo com migração, testes.
2. Regras do livro (páginas, índice, cena) e testes.
3. Amostra de arte (5 gerações) e sua aprovação.
4. Telas: álbum, aviso no canto, livro e a cena; teclado, toque e controle.
5. Resto da arte (31 gerações), sons e conferência com prints, inclusive com um save antigo.

## Decidido pela Beatriz (01/01/2027)

1. A lista de antes vira "Metas do café".
2. Conquista só para colecionar, sem prêmio.
3. O livro abre por um atalho no menu.

## Situação

Tudo pronto, com a arte (decisões 396 e 397). Falta a Camila sentada e o som de virar a página.
gerações espera o ok) e o som da página virando. Medidas na tela de 1280x720: a medalha ocupa 64x64 px, um pixel de
arte por pixel da tela; cada página do livro ocupa 500x552 hoje e passa a 500x524, porque o gerador vai até 262.144 px
de área.
