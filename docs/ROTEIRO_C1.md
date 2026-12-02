# Roteiro C1: Dona Neusa e o pão do seu Antônio

No jogo (decisão 317), item C1 de `docs/PLANO_MECANICAS.md`. Esqueleto aprovado; as falas foram escritas por mim e
esperam a revisão dela (`data/dialogue.json`: `dlg.antonio_tin_found`, `dlg.neusa_tin_hello`, `dlg.neusa_antonio`,
`dlg.neusa_lesson`, `dlg.neusa_yard`; manchete `news.antonio_bread`). A protagonista aparece como {player} e as falas dela são neutras.

**O que já existe e o arco aproveita:**
- a Dona Neusa conta do porão do seu Antônio (`cs.neusa_basement_call`);
- ela lembra do quintal ("ele deixava as fornadas esfriando lá fora", `dlg.garden_neusa`);
- o jornal anuncia a "Padaria do seu Antônio" com gente nova.

**Fio da história:** o seu Antônio dava resto de pão aos gatos do beco, e a Dona Neusa brigava com ele por isso. Era
por isso que ela desconfiava dos gatos no começo. O arco fecha essa volta: ela entende o que ele via nos gatos e
devolve o pão dele à rua, pelo café.

---

## Momento 1: a lata no porão

- **Quando:** o porão já está limpo (a meta "Limpe o porão" foi feita), passaram uns 3 dias e o café está vazio.
- **Onde:** no porão, um "!" num canto, como o da porta escondida.
- **O que acontece:**
  - O E acha uma lata velha de biscoitos com receitas escritas à mão.
  - {player} pensa alto: a letra é antiga, e a Dona Neusa deve saber de quem é.
  - Meta nova: "Mostre a lata para a Dona Neusa". A meta não diz onde ela está.
- **No jogo:** a lata vai para a mochila como item de história (não se vende nem se dá de presente).

## Momento 2: a Dona Neusa conta do seu Antônio

- **Quando:** na próxima conversa com ela, com a lata na mochila: no passeio da manhã ou quando ela passar pelo café.
- **O que acontece:**
  - Ela reconhece a letra.
  - Conta quem ele era:
    - a padaria;
    - o pão que ele dava a ela quando era mocinha;
    - os gatos do beco, que ele alimentava, e ela brigando ("vai encher a rua de gato!");
    - como a padaria fechou quando ele ficou velho.
  - Folheando, nota que falta a receita mais importante: o **pão de domingo** dele. Essa ela sabe de cor, ou quase.
  - Diz que vai ensinar no domingo, antes de abrir.
- **No jogo:** amizade com ela sobe (a cena vale como uma conversa especial, uns 30 pontos). A lata fica no café como
  lembrança (some da mochila).

## Momento 3: a aula do pão de domingo

- **Quando:** no primeiro domingo depois do momento 2, de manhã, antes de abrir.
  - Se {player} não estiver no café, a cena passa para o domingo seguinte.
  - Nada trava: a meta "Esteja no café no domingo de manhã" fica no balão a semana toda.
- **O que acontece:**
  - Ela chega com um avental e ensina no balcão.
  - Lembra do seu Antônio enquanto sova a massa.
  - Na hora de ir embora, olha para os gatos do café e diz algo como "ele ia gostar de ver isso aqui".
- **No jogo:**
  - Receita nova `recipe.antonio_bread`, o "Pão do seu Antônio", com a arte do pão que já existe. Ingredientes:
    farinha, ovos, manteiga e mel (o mel é a cara dela).
  - Ela deixa os ingredientes de uma fornada.

## Momento 4: fornada esfriando no quintal (fechamento)

- **Quando:** todas as condições valem ao mesmo tempo:
  - o quintal está aberto;
  - foram vendidos 10 pães do seu Antônio;
  - a amizade com ela está em 4 corações ou mais.
- **O que acontece:**
  - Ela visita o café, vai até o quintal e vê os pães esfriando lá fora, como ele fazia.
  - Despede-se do passado: conta o que nunca disse a ele e agradece a {player}.
  - Um gato do café se esfrega nela, e ela, que desconfiava, faz carinho.
- **No jogo:**
  - A conquista "Pão de domingo" (trilha Histórias da vila) traz a **foto do seu Antônio** (`item.antonio_photo`), com
    a arte do quadro de gatinho por enquanto. Pode virar arte própria depois.
  - Manchete no Vila Hoje: "Pão do seu Antônio volta à rua".

---

## Decidido

- O fio dos gatos do beco, o pão de domingo com mel e o quadro que já existe por ora: aprovados como sugeridos.
- As falas: escritas por mim, ela revisa.

## Sem arte nova

- A lata e o quadro usam arte que já existe (ou ficam como placeholder marcado `PLACEHOLDER(arte)`).
- O pão usa o ícone `pao`.
