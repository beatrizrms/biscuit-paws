# Editor de pixels

Editor local para retocar a arte baixada do PixelLab, com camadas separadas (base, roupas, cabelo) que não se anulam.

- Subir: `node tools/pixel-editor/server.cjs` (ou o preview `pixel-editor` do `.claude/launch.json`) e abrir http://localhost:5199.
- Lê e grava só dentro de `assets/_pixellab/` (fora do Git).
- Ao salvar, a versão anterior vai para `<conjunto>/_historico/<data>/`.
- "Pedir ao Claude": cada pedido vira um JSON em `assets/_pixellab/_pedidos/`.
  - `espera-pedido.cjs` fica de vigia e sai quando chega um pedido pendente.
  - `responde.cjs <id> <fazendo|feito|erro> "<resposta>" [arquivos]` atualiza o pedido.
