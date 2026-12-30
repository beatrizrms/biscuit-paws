// Começa uma partida (nova ou carregada) num slot e liga os saves: autosave contínuo (com intervalo mínimo)
// e o slot manual no fim de cada dia e quando a jogadora escolhe "Salvar" na pausa. Guarda também a foto do começo
// do dia (para "Reiniciar o dia" na pausa).
import type Phaser from 'phaser';
import { GameSession } from '../core/session';
import { AUTO_SLOT, type ManualSlot, type SlotId } from '../core/saveSlots';
import { newGameState, type PlayerState } from '../core/state';
import { buildPlayerTextures } from './playerLook';
import { content } from './content';
import { keepStorage } from '../platform/createStorage';
import { t } from './i18n';
import { services } from './services';
import { menuToast } from './ui/menu/MenuKit';

/** Intervalo mínimo entre autosaves (ms). */
const AUTOSAVE_MS = 1500;

export type StartRequest =
  /** Jogo novo no slot (já confirmado se ele estava ocupado), com o nome e a aparência do criador. */
  | { mode: 'new'; slot: ManualSlot; player?: PlayerState }
  /** Carrega um slot (o autosave volta ao slot manual de origem). */
  | { mode: 'load'; from: SlotId };

export type StartResult = { ok: true } | { ok: false; error: string };

export async function startGame(scene: Phaser.Scene, req: StartRequest): Promise<StartResult> {
  const { saves } = services();
  let session: GameSession;
  let slot: ManualSlot;
  let isNew = false;
  if (req.mode === 'new') {
    slot = req.slot;
    const state = newGameState(content.economy.startingMoney, content.world.startMap);
    if (req.player) state.player = { ...req.player };
    session = new GameSession(content, state);
    isNew = true;
    await saves.write(slot, session.state);
  } else {
    const r = await saves.read(req.from);
    if (!r.ok) return { ok: false, error: r.error };
    r.warnings.forEach((w) => console.warn(`[save] ${w}`));
    session = new GameSession(content, r.state);
    slot = req.from === AUTO_SLOT ? await saves.autoOrigin() : req.from;
    // Save do comecinho (nenhum marco da história: a foto do dia 1 ao reiniciar o dia): começa como jogo novo.
    isNew = r.state.story.completed.length === 0;
  }
  // A personagem: junta as camadas da aparência (caminhada e poses) antes de abrir o mundo.
  await buildPlayerTextures(scene, session.appearance());
  await saves.setCurrentSlot(slot);
  keepStorage();
  attachSaving(session, slot);
  // A foto do começo do dia: a que já existe, se for de hoje; senão, a de agora (o save carregado no meio do dia).
  const dayStart = await saves.readDayStart(slot);
  if (!dayStart.ok || dayStart.state.day !== session.state.day) await saves.writeDayStart(slot, session.state);
  // Veio da Home (ela clicou em Continuar/Jogar): o F5 já passou pelo menu, então o jogo não abre pausado.
  scene.scene.start('World', { session, isNew, slot, fromHome: scene.scene.key === 'MainMenu' });
  return { ok: true };
}

/** Não deu para gravar (disco cheio, pasta protegida): avisa, no máximo uma vez por minuto. */
let warnedAt = -Infinity;
function saveFailed(e: unknown): void {
  console.error('[save]', e);
  if (performance.now() - warnedAt < 60_000) return;
  warnedAt = performance.now();
  menuToast(document.getElementById('ui')!, t('slots.saveFailed'));
}

/** Autosave a cada mudança (no máximo um a cada AUTOSAVE_MS) e o slot manual no fim do dia. */
function attachSaving(session: GameSession, slot: ManualSlot): void {
  const { saves } = services();
  let timer: number | null = null;
  let dirty = false;
  const flush = () => {
    timer = null;
    if (!dirty) return;
    dirty = false;
    saves.autosave(session.state, slot).catch(saveFailed);
  };
  session.bus.onAny((name) => {
    if (name === 'dialogue.requested') return;
    dirty = true;
    if (timer === null) {
      flush();
      dirty = false;
      timer = window.setTimeout(flush, AUTOSAVE_MS);
    }
  });
  session.bus.on('day.ended', () => {
    saves.write(slot, session.state).catch(saveFailed);
    saves.writeDayStart(slot, session.state).catch(saveFailed);
  });
  // Fechou ou recarregou a página: grava o que ainda estava esperando o intervalo (no pagehide, o armazenamento grava na hora).
  window.addEventListener('pagehide', () => {
    if (dirty) void saves.autosave(session.state, slot);
  });
}

/**
 * Reiniciar o dia (pausa): volta à foto do começo do dia do slot. O slot manual e o autosave passam a ser ela (o que
 * aconteceu hoje se perde) e a página recarrega direto nesse slot (?dia=slot): o mundo nasce do zero, sem nada da
 * partida de antes (a cena é reaproveitada pelo Phaser; recomeçar no lugar deixava peças velhas presas). false = não há foto.
 */
export async function restartDay(slot: ManualSlot): Promise<boolean> {
  const { saves } = services();
  const r = await saves.readDayStart(slot);
  if (!r.ok) return false;
  await saves.write(slot, r.state);
  await saves.autosave(r.state, slot);
  window.location.href = window.location.pathname + '?dia=' + slot;
  return true;
}

/** Salva agora no slot manual (pausa: "Salvar"; antes de voltar ao menu). */
export async function saveNow(session: GameSession, slot: ManualSlot): Promise<void> {
  const { saves } = services();
  try {
    await saves.write(slot, session.state);
    await saves.autosave(session.state, slot);
  } catch (e) {
    warnedAt = -Infinity; // ela pediu para salvar: avisa sempre
    saveFailed(e);
    throw e;
  }
}
