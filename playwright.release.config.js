/**
 * ╔ PINGUIN NEXT — RELEASE BROWSER CONFIG
 * ╠ ПРИЗНАЧЕННЯ: Перевіряє саме зібраний production bundle.
 * ║ ЗАЛЕЖНОСТІ: Playwright, Vite preview.
 * ║ ПУБЛІЧНИЙ API: npm run test:release.
 * ║ ПРИНЦИП: Лише тестові сесії; не викликає production.
 * ╚
 */
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir:'./tests/release', reporter:'list', workers:1,
  use:{...devices['Desktop Chrome'],baseURL:'http://127.0.0.1:4174',
    launchOptions:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {
      executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
    }:{}},
  webServer:{command:'npm run preview -- --host 127.0.0.1 --port 4174 --strictPort',url:'http://127.0.0.1:4174',reuseExistingServer:false},
});
