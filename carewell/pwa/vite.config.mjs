import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const staticFiles = ['icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest', 'sw.js'];

export default defineConfig({
  // Served by the copy plugin below, so the source tree stays servable by a plain static server too.
  publicDir: false,
  server: {
    proxy: {
      '/api': {
        target: 'https://carewell-api.bearsystems.co.uk',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: `${root}index.html`,
        report: `${root}report.html`,
        council: `${root}council.html`,
      },
    },
  },
  plugins: [
    {
      name: 'copy-carewell-static',
      apply: 'build',
      async closeBundle() {
        const out = `${root}dist`;
        await mkdir(out, { recursive: true });
        await Promise.all(staticFiles.map((file) => copyFile(`${root}${file}`, `${out}/${file}`)));
      },
    },
  ],
});
