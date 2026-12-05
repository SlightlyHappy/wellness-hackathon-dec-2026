import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.CAREWELL_TEST_PORT ?? 18465);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testMatch: ['pwa.spec.mjs', 'report.spec.mjs', 'voice.spec.mjs'],
  // The static test server is single-threaded; parallel workers starve asset requests.
  workers: 1,
  use: { baseURL, channel: 'msedge' },
  projects: [
    { name: 'iPhone viewport in Edge', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
    { name: 'Android viewport in Edge', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `python -m http.server ${port} --bind 127.0.0.1 --directory ../pwa`,
    url: `${baseURL}/manifest.webmanifest`,
    reuseExistingServer: true,
  },
});
