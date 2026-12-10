import { defineConfig, devices } from '@playwright/test'

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
const use = {
  launchOptions: { executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  trace: 'retain-on-failure' as const,
}
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 90_000,
  webServer: [
    { command: 'npm run dev -- --host 127.0.0.1 --port 4183 --strictPort --bypass-lock', url: 'http://127.0.0.1:4183', reuseExistingServer: !process.env.CI },
    { command: 'npm run serve:test', url: 'http://127.0.0.1:4184/from-zero/', reuseExistingServer: !process.env.CI },
  ],
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...use } },
    { name: 'touch', testMatch: '**/e2e/*.spec.ts', use: { ...devices['Pixel 7'], ...use } },
  ],
})
