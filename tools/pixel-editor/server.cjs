// Editor de pixels local (Biscuit Paws). Serve a pagina e le/grava PNGs dentro de assets/_pixellab.
// Uso: node tools/pixel-editor/server.cjs  ->  http://localhost:5199
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = +(process.env.PORT || 5199);
const ROOT = path.resolve(__dirname, '../../assets/_pixellab');
const HERE = __dirname;
const PED = path.join(ROOT, '_pedidos');

// caminho relativo seguro dentro de ROOT
function safe(rel) {
  const p = path.resolve(ROOT, rel || '');
  if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error('caminho fora de assets/_pixellab');
  return p;
}
const relOf = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };

// Um "conjunto" e uma pasta com camadas: subpastas (ou items/*) que tem animations/<anim>/<dir>/frame_NNN.png
function layerDirs(setAbs) {
  const out = [];
  for (const c of fs.readdirSync(setAbs)) {
    const p = path.join(setAbs, c);
    if (!isDir(p) || c === 'dressed' || c.startsWith('_')) continue; // dressed = imagem achatada, nao e camada
    if (c === 'items') {
      for (const it of fs.readdirSync(p)) if (isDir(path.join(p, it, 'animations'))) out.push(path.join(p, it));
    } else if (isDir(path.join(p, 'animations'))) out.push(p);
  }
  return out;
}

function findSets(dir, depth, acc) {
  if (depth > 9) return acc;
  let kids;
  try { kids = fs.readdirSync(dir); } catch { return acc; }
  if (layerDirs(dir).length) acc.push(relOf(dir));
  for (const k of kids) {
    if (k.startsWith('_')) continue; // _historico, _pedidos, _arquivo: fora da lista
    const p = path.join(dir, k);
    // nao desce em pastas que ja sao camadas (tem animations/) nem em items/
    if (isDir(p) && k !== 'animations' && k !== 'rotations' && k !== 'items' && !isDir(path.join(p, 'animations'))) findSets(p, depth + 1, acc);
  }
  return acc;
}

function setInfo(setRel) {
  const setAbs = safe(setRel);
  const layers = layerDirs(setAbs).map((abs) => {
    const anims = {};
    const aRoot = path.join(abs, 'animations');
    for (const a of fs.readdirSync(aRoot)) {
      if (!isDir(path.join(aRoot, a))) continue;
      anims[a] = {};
      for (const d of fs.readdirSync(path.join(aRoot, a))) {
        const dd = path.join(aRoot, a, d);
        if (!isDir(dd)) continue;
        anims[a][d] = fs.readdirSync(dd).filter((f) => /^frame_\d+\.png$/.test(f)).sort();
      }
    }
    return { path: relOf(abs), name: path.basename(abs), anims };
  });
  return { set: setRel, layers, espelho: readEspelho(setAbs) };
}

// Lados espelhados (decisão 320): <conjunto>/espelho.json = { padrao, excecoes: { <animação>: bool } }.
// true = o jogo usa o leste/nordeste/sudeste espelhado no oeste/noroeste/sudoeste. Sem o arquivo, nada é espelhado.
function readEspelho(setAbs) {
  const f = path.join(setAbs, 'espelho.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { padrao: false, excecoes: {} };
}

function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      return send(res, 200, fs.readFileSync(path.join(HERE, 'index.html')), 'text/html; charset=utf-8');
    }
    if (url.pathname === '/api/sets') return send(res, 200, findSets(ROOT, 0, []));
    if (url.pathname === '/api/set') return send(res, 200, setInfo(url.searchParams.get('p')));
    // a versao mais antiga guardada de um arquivo (antes de qualquer edicao pelo editor)
    if (url.pathname === '/original') {
      const rel = path.relative(ROOT, safe(url.searchParams.get('p')));
      const hist = path.join(ROOT, '_historico');
      const stamps = fs.existsSync(hist) ? fs.readdirSync(hist).sort() : [];
      for (const st of stamps) { const f = path.join(hist, st, rel); if (fs.existsSync(f)) return send(res, 200, fs.readFileSync(f), 'image/png'); }
      return send(res, 404, { erro: 'sem versao anterior' });
    }
    if (url.pathname === '/file') {
      const p = safe(url.searchParams.get('p'));
      if (!fs.existsSync(p)) return send(res, 404, { erro: 'nao existe' });
      return send(res, 200, fs.readFileSync(p), 'image/png');
    }
    if (url.pathname === '/api/espelho' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const { set, anim, simetrico } = JSON.parse(body);
          const setAbs = safe(set);
          const e = readEspelho(setAbs);
          e.excecoes = e.excecoes || {};
          if (simetrico === e.padrao) delete e.excecoes[anim]; else e.excecoes[anim] = simetrico;
          fs.writeFileSync(path.join(setAbs, 'espelho.json'), JSON.stringify(e, null, 2) + '\n');
          send(res, 200, e);
        } catch (err) { send(res, 400, { error: String(err.message || err) }); }
      });
      return;
    }
    if (url.pathname === '/api/save' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const { files, set } = JSON.parse(body); // files: [{p, png(base64)}]
          const stamp = new Date().toISOString().replace(/[:.]/g, '-');
          // o arquivo e gravado no lugar; a versao anterior vai para uma pasta unica, fora dos personagens
          const histBase = path.join(ROOT, '_historico', stamp);
          for (const f of files) {
            const abs = safe(f.p);
            if (!abs.endsWith('.png')) throw new Error('so PNG');
            if (fs.existsSync(abs)) {
              const bak = path.join(histBase, path.relative(ROOT, abs));
              fs.mkdirSync(path.dirname(bak), { recursive: true });
              fs.copyFileSync(abs, bak);
            }
            fs.mkdirSync(path.dirname(abs), { recursive: true });
            fs.writeFileSync(abs, Buffer.from(f.png, 'base64'));
          }
          console.log(new Date().toLocaleTimeString(), 'salvo:', files.map((f) => f.p).join(', '));
          send(res, 200, { ok: true, historico: relOf(histBase) });
        } catch (e) { send(res, 400, { erro: String(e.message || e) }); }
      });
      return;
    }
    // ---- pedidos para o Claude: fila de arquivos em assets/_pixellab/_pedidos ----
    if (url.pathname === '/api/pedidos') {
      fs.mkdirSync(PED, { recursive: true });
      const list = fs.readdirSync(PED).filter((f) => f.endsWith('.json')).sort().reverse().slice(0, 30)
        .map((f) => JSON.parse(fs.readFileSync(path.join(PED, f), 'utf8')));
      return send(res, 200, list);
    }
    if (url.pathname === '/api/pedido' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const p = JSON.parse(body);
          if (!p.texto || !String(p.texto).trim()) throw new Error('pedido vazio');
          fs.mkdirSync(PED, { recursive: true });
          const id = new Date().toISOString().replace(/[:.]/g, '-');
          const ped = { id, criado: new Date().toISOString(), status: 'pendente', texto: String(p.texto).slice(0, 4000),
            conjunto: p.conjunto, animacao: p.animacao, direcao: p.direcao, quadro: p.quadro, camada: p.camada,
            arquivo: p.arquivo, area: p.area || null, todosQuadros: !!p.todosQuadros, resposta: null };
          fs.writeFileSync(path.join(PED, id + '.json'), JSON.stringify(ped, null, 2));
          console.log(new Date().toLocaleTimeString(), 'pedido novo:', id, '-', ped.texto.slice(0, 80));
          send(res, 200, ped);
        } catch (e) { send(res, 400, { erro: String(e.message || e) }); }
      });
      return;
    }
    send(res, 404, { erro: 'rota' });
  } catch (e) {
    send(res, 400, { erro: String(e.message || e) });
  }
});

server.listen(PORT, () => console.log(`Editor de pixels: http://localhost:${PORT}  (pasta: ${ROOT})`));
