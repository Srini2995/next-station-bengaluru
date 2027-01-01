import { defineConfig, devices } from '@playwright/test';

const PORT = 3200;
const executablePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    // Machines without a graphics card draw the city in software.
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
      ...(executablePath ? { executablePath } : {}),
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /city\.spec/ },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testIgnore: /city\.spec/ },
    // Drawing in software needs the whole machine, so these run one at a time.
    {
      name: 'city',
      use: { ...devices['Desktop Chrome'], viewport: { width: 640, height: 400 } },
      testMatch: /city\.spec/,
      fullyParallel: false,
    },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});
