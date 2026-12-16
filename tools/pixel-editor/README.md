# Editor de pixels

Editor local para retocar a arte baixada do PixelLab, com camadas separadas (base, roupas, cabelo) que não se anulam.

- Subir: `node tools/pixel-editor/server.cjs` (ou o preview `pixel-editor` do `.claude/launch.json`) e abrir http://localhost:5199.
- Lê e grava só dentro de `assets/_pixellab/` (fora do Git).
- Salvar grava no próprio arquivo; a versão anterior vai para `assets/_pixellab/_historico/<data>/<caminho>` (uma pasta só, fora dos personagens). Pastas começando com `_` não aparecem no editor.
- Seleção (M): Ctrl+C copia, Ctrl+X recorta e Ctrl+V cola na camada selecionada (serve entre quadros e camadas). A cópia pega só a camada selecionada; copiar e colar mostram um aviso embaixo. Em outro quadro ou camada, cola no mesmo lugar de onde copiou; no mesmo quadro, cola centrado no mouse. O colado (véu rosa) fica solto até Enter. Esconder a camada que está editando passa a edição para a camada visível de cima.
- Camadas: a caixinha "todas", no topo da lista, marca todas as camadas (se falta alguma) ou desmarca todas (se já estão todas marcadas); fica meio marcada quando só algumas estão visíveis.
- Borracha (E): apaga só da camada selecionada; com Ctrl apertado, apaga de todas as camadas visíveis de uma vez (Ctrl+Z desfaz tudo junto).
- Fora do padrão (J) com a máscara (N): pinte a área com a 🖌️ máscara (pincel de 1 a 9 px; botão direito apaga; Shift+clique pega a peça inteira da camada selecionada). Com "mostrar fora do padrão" ligado, os pixels da área cuja cor não combina com as cores principais dela ganham borda rosa (ex.: um amarelo perdido numa roupa azul). Sombra e luz da mesma cor passam; a tolerância regula o quanto. Clique numa cor fora do padrão para dizer que ela é de propósito. A máscara vale para todos os quadros até "limpar máscara". Só mostra: não muda nada no desenho.
- Mover a camada: Alt + setas move a camada selecionada 1 pixel neste quadro; Alt + Shift + setas move em todos os quadros desta direção (para ajustar um cabelo replicado de outra pose). Fica como mudança não salva: Ctrl+Z desfaz, Ctrl+S grava.
- Sobras de pele (K): mostra a pele da base que escapa da roupa. Rosa = vai corrigir (faixas finas nas bordas, pixels soltos); amarelo = fica (rosto e orelhas acima do pescoço, mãos, tornozelos entre a barra e o sapato). Clique numa mancha troca. Alcance: este quadro, esta direção ou a animação toda (pula os lados espelhados). "Cobrir com a roupa" estica a borda da camada selecionada (contorno e sombra vão para a nova beirada); "apagar da base" tira os pixels do corpo. Fica como mudança não salva: Ctrl+Z desfaz quadro a quadro, Ctrl+S grava.
- Segurar C mostra o quadro como era antes das edições (a versão mais antiga em `_historico`).
- Lados espelhados (decisão 320): a caixa "simétrica" (embaixo das direções) marca a animação; marcada, o jogo usa o →, o ↗ e o ↘ espelhados no lugar do ←, do ↖ e do ↙ e só os lados direitos precisam de limpeza (os botões ←, ↖ e ↙ ficam tracejados e mostram o lado direito virado, como o jogo usa; ali não dá para pintar). Desmarque quando a peça não for simétrica: o jogo volta a usar o ←, o ↖ e o ↙ de verdade. A marca fica em `<conjunto>/espelho.json`.
- "Pedir ao Claude": cada pedido vira um JSON em `assets/_pixellab/_pedidos/`.
  - `espera-pedido.cjs` fica de vigia e sai quando chega um pedido pendente.
  - `responde.cjs <id> <fazendo|feito|erro> "<resposta>" [arquivos]` atualiza o pedido.
