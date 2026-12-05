import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:18465';

export default defineConfig({
  testMatch: 'pwa.spec.mjs',
  use: { baseURL, channel: 'msedge' },
  projects: [
    { name: 'iPhone viewport in Edge', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
    { name: 'Android viewport in Edge', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'python -m http.server 18465 --bind 127.0.0.1 --directory ../pwa',
    url: `${baseURL}/manifest.webmanifest`,
    reuseExistingServer: true,
  },
});
