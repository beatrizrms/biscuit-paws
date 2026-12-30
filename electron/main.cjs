// O jogo como programa de computador (Electron): abre a janela, entrega os arquivos de dist/ e guarda os saves em
// arquivos (saveFiles.cjs). O jogo só enxerga o que o preload.cjs oferece. Nenhuma regra do jogo mora aqui.
//
// Onde ficam os saves: %APPDATA%\Biscuit Paws\saves (Windows). BISCUIT_PAWS_DATA troca a pasta (testes).
const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createSaveFiles } = require('./saveFiles.cjs');

const HOST = 'biscuit-paws';
const HOME = `app://${HOST}/`;
const DIST = path.join(__dirname, '..', 'dist');

app.setName('Biscuit Paws');
app.setPath('userData', process.env.BISCUIT_PAWS_DATA || path.join(app.getPath('appData'), 'Biscuit Paws'));
// Quem joga só com o controle nunca clica na página: sem isto, o som não começaria.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/** A janela, entre uma vez e outra (tela cheia ou não). Fica fora da pasta dos saves: é deste computador. */
const windowFile = () => path.join(app.getPath('userData'), 'janela.json');
function readWindow() {
  try {
    return { fullscreen: JSON.parse(fs.readFileSync(windowFile(), 'utf8')).fullscreen !== false };
  } catch {
    return { fullscreen: true };
  }
}
function rememberWindow(fullscreen) {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(windowFile(), JSON.stringify({ fullscreen }));
  } catch {
    // só uma preferência: sem ela, abre em tela cheia
  }
}

let win = null;

/** Os arquivos do jogo (dist/), e nada fora dela. */
function serve(request) {
  const url = new URL(request.url);
  const rel = decodeURIComponent(url.pathname);
  const file = path.normalize(path.join(DIST, rel === '/' ? 'index.html' : rel));
  if (url.host !== HOST || !file.startsWith(DIST + path.sep) || !fs.existsSync(file)) return new Response('', { status: 404 });
  return net.fetch(pathToFileURL(file).toString());
}

/** O que o jogo pode pedir. Só a página do próprio jogo é atendida. */
function wire(files) {
  const mine = (e) => {
    if (!e.senderFrame || !e.senderFrame.url.startsWith(HOME)) throw new Error('página desconhecida');
  };
  const handle = (name, fn) => ipcMain.handle(name, (e, ...args) => (mine(e), fn(...args)));
  handle('saves:load', files.load);
  handle('saves:save', files.save);
  handle('saves:remove', files.remove);
  handle('saves:list', files.list);
  handle('copies:list', files.listCopies);
  handle('copies:read', files.readCopy);
  handle('copies:write', files.writeCopy);
  handle('copies:folder', async () => {
    fs.mkdirSync(files.copies, { recursive: true });
    await shell.openPath(files.copies);
  });
  handle('copies:pick', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Save', extensions: ['json'] }] });
    return r.canceled || !r.filePaths[0] ? null : files.readOutside(r.filePaths[0]);
  });
  handle('window:fullscreen', (on) => {
    if (typeof on === 'boolean') win.setFullScreen(on);
    return typeof on === 'boolean' ? on : win.isFullScreen();
  });
  handle('app:quit', () => app.quit());
  // Na hora de fechar não dá para esperar a resposta: o jogo grava parado (preload: saveNow).
  ipcMain.on('saves:save-now', (e, key, text) => {
    try {
      mine(e);
      files.save(key, text);
      e.returnValue = true;
    } catch (err) {
      console.error(err);
      e.returnValue = false;
    }
  });
}

function open() {
  win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    useContentSize: true,
    fullscreen: process.env.BISCUIT_PAWS_WINDOWED ? false : readWindow().fullscreen,
    backgroundColor: '#2b1d1a',
    icon: path.join(DIST, 'assets', 'ui', 'app', 'app_icon_512.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.on('enter-full-screen', () => rememberWindow(true));
  win.on('leave-full-screen', () => rememberWindow(false));
  const page = win.webContents;
  page.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || input.key !== 'F11') return;
    e.preventDefault();
    win.setFullScreen(!win.isFullScreen());
  });
  // O programa só mostra o jogo: nenhum outro endereço abre aqui dentro.
  page.setWindowOpenHandler(() => ({ action: 'deny' }));
  page.on('will-navigate', (e, url) => !url.startsWith(HOME) && e.preventDefault());
  page.session.setPermissionRequestHandler((_wc, permission, done) => done(permission === 'fullscreen'));
  win.on('closed', () => (win = null));
  void win.loadURL(HOME);
}

// Uma janela só: duas abertas gravariam uma por cima da outra.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', serve);
    wire(createSaveFiles(path.join(app.getPath('userData'), 'saves')));
    open();
  });
}
