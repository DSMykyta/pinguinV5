/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PLAYWRIGHT CONFIG                                                                   ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Налаштовує браузерні E2E тести.                                                       ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, Vite.                                                                      ║
 * ║ ПУБЛІЧНИЙ API: defineConfig.                                                                       ║
 * ║ ПРИНЦИП: Тести відокремлені від Production.                                                        ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
    } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: process.env.PG_TEST_LOCAL_WORK === '1'
      ? 'npm run dev -- --port 4173 --strictPort'
      : 'npm run dev -- --mode ui-test --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
