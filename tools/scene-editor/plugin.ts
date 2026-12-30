// Plugin do Vite para o editor de cena (tools/scene-editor): só existe no npm run dev e só atende este computador.
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import type { SavedScene, SaveResult } from './apply.ts';

const API = '/__scene-editor/';
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const MAX_BODY = 5_000_000;
const slash = (p: string) => resolve(p).replace(/\\/g, '/').toLowerCase();

/**
 * O servidor de desenvolvimento aceita a rede local (vite.config: host), o editor não: ele grava arquivos. O nome no
 * endereço também precisa ser local, e o pedido de gravar precisa vir da própria página.
 */
export function isLocal(req: Pick<IncomingMessage, 'headers'> & { socket: { remoteAddress?: string } }): boolean {
  const ip = req.socket.remoteAddress ?? '';
  if (!/^(127\.|::1$|::ffff:127\.)/.test(ip) || !LOCAL.test(req.headers.host ?? '')) return false;
  const { origin } = req.headers;
  return !origin || origin === `http://${req.headers.host}`;
}

async function body(req: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const p of req as AsyncIterable<Buffer>) {
    if ((size += p.length) > MAX_BODY) throw new Error('Pedido grande demais');
    parts.push(p);
  }
  return Buffer.concat(parts).toString('utf8');
}

export function sceneEditor(): Plugin {
  /** O que o editor acabou de gravar: não recarrega o jogo aberto nem o próprio editor (o jogo pega ao recarregar). */
  const written = new Map<string, string>();
  return {
    name: 'biscuit-paws:scene-editor',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root;
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0]!;
        const page = url === '/tools/scene-editor' || url.startsWith('/tools/scene-editor/');
        if (!page && !url.startsWith(API)) return next();
        const send = (status: number, data: unknown) => {
          (res as ServerResponse).writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(data));
        };
        if (!isLocal(req)) return send(403, { ok: false, errors: ['O editor de cena só abre no próprio computador, por localhost.'] });
        if (url === '/tools/scene-editor') return void res.writeHead(302, { location: '/tools/scene-editor/' }).end();
        if (page) return next();
        void (async () => {
          const apply = (await server.ssrLoadModule('/tools/scene-editor/apply.ts')) as typeof import('./apply.ts');
          if (url === `${API}data` && req.method === 'GET') return send(200, apply.load());
          if (url === `${API}save` && req.method === 'POST') {
            if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { ok: false, errors: ['Pedido inválido'] });
            const { scenes } = JSON.parse(await body(req)) as { scenes: SavedScene[] };
            const result: SaveResult = apply.save(scenes, {
              read: (f) => readFileSync(resolve(root, f), 'utf8'),
              write: (f, text) => {
                written.set(slash(resolve(root, f)), text);
                apply.writeText(resolve(root, f), text);
              },
            });
            return send(result.ok ? 200 : result.conflict ? 409 : 422, result);
          }
          send(404, { ok: false, errors: ['Não existe'] });
        })().catch((e: unknown) => send(500, { ok: false, errors: [e instanceof Error ? e.message : String(e)] }));
      });
    },
    handleHotUpdate({ file }) {
      const text = written.get(slash(file));
      if (text === undefined) return undefined;
      return readFileSync(file, 'utf8') === text ? [] : undefined;
    },
  };
}
