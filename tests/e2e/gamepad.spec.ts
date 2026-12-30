// Só com o controle de videogame, do começo ao fim: nada de teclado nem mouse. O controle é de mentira (um
// navigator.getGamepads trocado), mas passa pelo mesmo caminho do de verdade (src/game/gamepad.ts).
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SELECT: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
type Button = keyof typeof BTN;

async function plugPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    Object.assign(window, { __pad: pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    localStorage.setItem('biscuit-paws:settings', JSON.stringify({ music: { on: false, volume: 0 }, ambient: { on: false, volume: 0 } }));
  });
}

/** Aperta e solta, esperando o jogo ler cada um (dois quadros). */
async function press(page: Page, ...list: Button[]): Promise<void> {
  for (const b of list) {
    await page.evaluate(async (i) => {
      const frames = async (n: number) => {
        for (let k = 0; k < n; k++) await new Promise((r) => requestAnimationFrame(r));
      };
      const pad = (window as unknown as { __pad: { buttons: { pressed: boolean; value: number }[] } }).__pad;
      Object.assign(pad.buttons[i]!, { pressed: true, value: 1 });
      await frames(2);
      Object.assign(pad.buttons[i]!, { pressed: false, value: 0 });
      await frames(2);
    }, BTN[b]);
    await page.waitForTimeout(30);
  }
}

/** Leva o destaque até o elemento, só com o direcional (primeiro a linha, depois a coluna). */
async function goTo(page: Page, selector: string): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const dir = await page.evaluate((sel) => {
      const at = document.querySelector('.pad-focus');
      const to = document.querySelector(sel);
      if (!at || !to) return 'none';
      if (at === to) return null;
      const [a, b] = [at.getBoundingClientRect(), to.getBoundingClientRect()];
      const dx = b.left + b.width / 2 - a.left - a.width / 2;
      const dy = b.top + b.height / 2 - a.top - a.height / 2;
      if (Math.abs(dy) > 6) return dy > 0 ? 'DOWN' : 'UP';
      return dx > 0 ? 'RIGHT' : 'LEFT';
    }, selector);
    if (dir === null) return;
    if (dir === 'none') await page.waitForTimeout(100);
    else await press(page, dir as Button);
  }
  throw new Error(`o controle não chegou em ${selector}`);
}

async function pick(page: Page, selector: string): Promise<void> {
  await goTo(page, selector);
  await press(page, 'A');
}

async function type(page: Page, text: string): Promise<void> {
  for (const c of text) await pick(page, `[data-char="${c}"]`);
}

async function home(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await plugPad(page);
  await page.goto('/');
  await expect(page.locator('.menu-tap')).toBeVisible();
  await press(page, 'A');
  await expect(page.locator('[data-act="new"]')).toBeVisible();
  return errors;
}

type Win = { __biscuitPaws: { world: { ui: { isBusy(): boolean }; isScriptRunning(): boolean; session: { bus: { emit(name: string, data: unknown): void }; state: { player: { name: string }; cats: Record<string, { name?: string; sheltered?: boolean }> } } } } };

test('controle: opções mudam o volume, Como jogar troca de aba, e B volta', async ({ page }) => {
  const errors = await home(page);
  await pick(page, '[data-act="options"]');
  const range = page.locator('[data-ch="music"] input');
  await pick(page, '[data-ch="music"] .toggle');
  await goTo(page, '[data-ch="music"] input');
  const before = Number(await range.inputValue());
  await press(page, 'RIGHT', 'RIGHT');
  expect(Number(await range.inputValue())).toBe(before + 10);
  await pick(page, '[data-ch="music"] .toggle');
  await press(page, 'B');
  await expect(page.locator('.menu-panel.options')).toHaveCount(0);
  await pick(page, '[data-act="howTo"]');
  await expect(page.locator('.ht-tab.on')).toHaveAttribute('data-mode', 'pad');
  await press(page, 'LB');
  await expect(page.locator('.ht-tab.on')).toHaveAttribute('data-mode', 'keys');
  await press(page, 'B');
  await expect(page.locator('.menu-panel.howto')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('controle: cria a personagem com nome e começa o jogo', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await home(page);
  await pick(page, '[data-act="new"]');
  // O nome, no teclado da tela: a primeira letra de cada palavra sai maiúscula sozinha.
  await pick(page, '.creator-name input');
  await expect(page.locator('.pad-keyboard')).toBeVisible();
  await type(page, 'joão');
  await press(page, 'Y');
  await type(page, 'nox');
  await press(page, 'X');
  await expect(page.locator('.pk-text')).toHaveText('João No');
  await press(page, 'START');
  await expect(page.locator('.pad-keyboard')).toHaveCount(0);
  await expect(page.locator('.creator-name input')).toHaveValue('João No');
  // B no teclado desiste, sem fechar o criador.
  await press(page, 'A', 'X', 'B');
  await expect(page.locator('.creator-name input')).toHaveValue('João No');
  // Os lados trocam a opção; LB e RB giram a personagem.
  await goTo(page, '[data-cycle="skin"]');
  const skin = await page.locator('[data-cycle="skin"]').textContent();
  await press(page, 'RIGHT');
  await expect(page.locator('[data-cycle="skin"]')).not.toHaveText(skin!);
  await press(page, 'LEFT');
  await expect(page.locator('[data-cycle="skin"]')).toHaveText(skin!);
  await press(page, 'RB', 'LB');
  await pick(page, '[data-pronoun="he"]');
  await expect(page.locator('[data-pronoun="he"]')).toHaveAttribute('aria-checked', 'true');
  // Da coluna das opções para a da prévia: para a esquerda, a partir do pronome.
  await press(page, 'LEFT', 'LEFT');
  await pick(page, '[data-act="random"]');
  await pick(page, '.menu-creator [data-act="done"]');
  await page.waitForFunction(() => (window as unknown as { __biscuitPaws?: { world?: { map?: unknown } } }).__biscuitPaws?.world?.map);
  expect(await page.evaluate(() => (window as unknown as Win).__biscuitPaws.world.session.state.player.name)).toBe('João No');
  expect(errors).toEqual([]);
});

test('controle: dá nome ao gato, pausa e salva', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await plugPad(page);
  await page.addInitScript((save) => localStorage.setItem('biscuit-paws:slot1', save), readFileSync('scripts/qa/saves/inverno-dia9.json', 'utf8'));
  await page.goto('/?jogar');
  await page.waitForFunction(() => (window as unknown as { __biscuitPaws?: { world?: { map?: unknown } } }).__biscuitPaws?.world?.map);
  // As falas da manhã, com o A.
  for (let i = 0, quiet = 0; i < 100 && quiet < 4; i++) {
    const busy = await page.evaluate(() => {
      const w = (window as unknown as Win).__biscuitPaws.world;
      return w.ui.isBusy() || w.isScriptRunning();
    });
    if (busy) {
      quiet = 0;
      await press(page, 'A');
    } else quiet++;
    await page.waitForTimeout(60);
  }
  // Um gato do save volta a não ter nome: a caixa abre.
  const cat = await page.evaluate(() => {
    const { session } = (window as unknown as Win).__biscuitPaws.world;
    const id = Object.keys(session.state.cats).find((k) => session.state.cats[k]!.sheltered)!;
    delete session.state.cats[id]!.name;
    session.bus.emit('cat.sheltered', { catId: id });
    return id;
  });
  await expect(page.locator('.naming-layer.open')).toBeVisible();
  await page.waitForTimeout(100);
  await press(page, 'A');
  for (let i = 0; i < 14; i++) await press(page, 'X');
  await type(page, 'tom');
  await press(page, 'START');
  await expect(page.locator('.naming input')).toHaveValue('Tom');
  await pick(page, '.naming .confirm');
  await expect(page.locator('.naming-layer.open')).toHaveCount(0);
  expect(await page.evaluate((id) => (window as unknown as Win).__biscuitPaws.world.session.state.cats[id]!.name, cat)).toBe('Tom');
  await press(page, 'START');
  await expect(page.locator('.menu-panel.pause')).toBeVisible();
  await pick(page, '.menu-pause [data-act="save"]');
  await expect(page.locator('.menu-pause .saved')).toContainText('Slot 1');
  await press(page, 'B');
  await expect(page.locator('.menu-panel.pause')).toHaveCount(0);
  expect(errors).toEqual([]);
});
