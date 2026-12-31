import { defineConfig, devices } from '@playwright/test';

// E2E_PORT: roda contra outro servidor (ex.: o de uma worktree), sem pesar no 5173 de quem está jogando.
const port = process.env.E2E_PORT ?? '5173';

export default defineConfig({
  testDir: 'tests/e2e',
  // Os testes do prólogo inteiro levam ~25-30 s; com 30 s de limite eles falhavam conforme a carga da máquina.
  timeout: 60_000,
  // Cada teste abre o próprio jogo (navegador limpo): vários ao mesmo tempo. E2E_WORKERS muda quantos.
  fullyParallel: true,
  workers: Number(process.env.E2E_WORKERS ?? 4),
  outputDir: 'test-results',
  use: {
    baseURL: `http://localhost:${port}`,
    screenshot: 'only-on-failure',
    // A gravação passo a passo pesa em todos os testes: só pedindo (E2E_TRACE=1).
    trace: process.env.E2E_TRACE ? 'retain-on-failure' : 'off',
    // Com a placa de vídeo: sem isto, o navegador dos testes desenha pelo processador (25 quadros por segundo).
    launchOptions: { args: process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : [] },
  },
  // 1280 x 720 = exatamente 2x a resolução interna.
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } }],
  webServer: {
    command: `npm run dev -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
