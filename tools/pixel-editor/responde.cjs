// Marca um pedido como em andamento/feito e grava a resposta que aparece no editor.
// node tools/pixel-editor/responde.cjs <id> <status: fazendo|feito|erro> "<resposta>" [arquivos alterados separados por virgula]
const fs = require('fs');
const path = require('path');
const [id, status, resposta, arquivos] = process.argv.slice(2);
const f = path.resolve(__dirname, '../../assets/_pixellab/_pedidos', id + '.json');
const p = JSON.parse(fs.readFileSync(f, 'utf8'));
p.status = status;
if (resposta) p.resposta = resposta;
if (arquivos) p.alterados = arquivos.split(',').map((s) => s.trim()).filter(Boolean);
p.atualizado = new Date().toISOString();
fs.writeFileSync(f, JSON.stringify(p, null, 2));
console.log('ok', id, status);
