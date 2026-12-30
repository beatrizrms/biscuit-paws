// Monta o jogo como programa do Windows numa pasta que abre com dois cliques: release/Biscuit Paws/Biscuit Paws.exe.
// É o Electron de node_modules com o jogo (dist/) dentro. Uso: npm run app:pack (faz o build antes).
// Não assina nem cria instalador: isso fica para a publicação na Steam.
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const NAME = 'Biscuit Paws';
const engine = 'node_modules/electron/dist';
const out = join('release', NAME);
const app = join(out, 'resources', 'app');

if (process.platform !== 'win32') throw new Error('Por enquanto, só monta no Windows.');
for (const need of [join(engine, 'electron.exe'), 'dist/index.html'])
  if (!existsSync(need)) throw new Error(`Falta ${need}. ${need.startsWith('dist') ? 'Rode npm run build.' : 'Rode npx install-electron.'}`);

// A pasta é toda gerada aqui: sai a de antes para não sobrar arquivo velho. (Os saves ficam em %APPDATA%.)
rmSync(out, { recursive: true, force: true });
cpSync(engine, out, { recursive: true });
rmSync(join(out, 'resources', 'default_app.asar'), { force: true });
renameSync(join(out, 'electron.exe'), join(out, `${NAME}.exe`));
mkdirSync(app, { recursive: true });
cpSync('electron', join(app, 'electron'), { recursive: true });
cpSync('dist', join(app, 'dist'), { recursive: true });
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'biscuit-paws', productName: NAME, version, main: 'electron/main.cjs' }, null, 2));
console.log(`Pronto: ${join(out, `${NAME}.exe`)}`);
