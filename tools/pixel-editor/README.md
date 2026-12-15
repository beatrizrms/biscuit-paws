# Editor de pixels

Editor local para retocar a arte baixada do PixelLab, com camadas separadas (base, roupas, cabelo) que não se anulam.

- Subir: `node tools/pixel-editor/server.cjs` (ou o preview `pixel-editor` do `.claude/launch.json`) e abrir http://localhost:5199.
- Lê e grava só dentro de `assets/_pixellab/` (fora do Git).
- Salvar grava no próprio arquivo; a versão anterior vai para `assets/_pixellab/_historico/<data>/<caminho>` (uma pasta só, fora dos personagens). Pastas começando com `_` não aparecem no editor.
- Seleção (M): Ctrl+C copia, Ctrl+X recorta e Ctrl+V cola na camada selecionada (serve entre quadros e camadas). O colado fica solto até Enter.
- Segurar C mostra o quadro como era antes das edições (a versão mais antiga em `_historico`).
- "Pedir ao Claude": cada pedido vira um JSON em `assets/_pixellab/_pedidos/`.
  - `espera-pedido.cjs` fica de vigia e sai quando chega um pedido pendente.
  - `responde.cjs <id> <fazendo|feito|erro> "<resposta>" [arquivos]` atualiza o pedido.
