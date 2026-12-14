// Fica esperando um pedido pendente do editor e o imprime (usado pelo Claude em segundo plano).
// node tools/pixel-editor/espera-pedido.cjs
const fs = require('fs');
const path = require('path');
const PED = path.resolve(__dirname, '../../assets/_pixellab/_pedidos');

function pendente() {
  if (!fs.existsSync(PED)) return null;
  for (const f of fs.readdirSync(PED).filter((x) => x.endsWith('.json')).sort()) {
    const p = JSON.parse(fs.readFileSync(path.join(PED, f), 'utf8'));
    if (p.status === 'pendente') return p;
  }
  return null;
}
(function loop() {
  const p = pendente();
  if (p) { console.log(JSON.stringify(p, null, 2)); process.exit(0); }
  setTimeout(loop, 2000);
})();
