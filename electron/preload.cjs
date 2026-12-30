// A ponte entre o jogo e o programa: só estas funções chegam à página (src/platform/desktop.ts tem os tipos).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('biscuitDesktop', {
  load: (key) => ipcRenderer.invoke('saves:load', key),
  save: (key, text) => ipcRenderer.invoke('saves:save', key, text),
  saveNow: (key, text) => ipcRenderer.sendSync('saves:save-now', key, text),
  remove: (key) => ipcRenderer.invoke('saves:remove', key),
  list: () => ipcRenderer.invoke('saves:list'),
  listCopies: () => ipcRenderer.invoke('copies:list'),
  readCopy: (name) => ipcRenderer.invoke('copies:read', name),
  writeCopy: (name, text) => ipcRenderer.invoke('copies:write', name, text),
  openCopiesFolder: () => ipcRenderer.invoke('copies:folder'),
  pickFile: () => ipcRenderer.invoke('copies:pick'),
  fullscreen: (on) => ipcRenderer.invoke('window:fullscreen', on),
  quit: () => ipcRenderer.invoke('app:quit'),
});
