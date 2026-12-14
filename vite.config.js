import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

/** Injects built asset paths and a unique cache version into dist/sw.js. */
function pwaPrecachePlugin() {
  return {
    name: 'pwa-precache',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const assetsDir = path.join(distDir, 'assets');
      const assetFiles = fs.existsSync(assetsDir)
        ? fs.readdirSync(assetsDir).map((name) => `'/assets/${name}'`)
        : [];

      const buildId = Date.now().toString(36);
      const swSource = fs.readFileSync(swPath, 'utf8')
        .replace('__BUILD_ID__', buildId)
        .replace('/*__PRECACHE_ASSETS__*/', assetFiles.join(',\n  '));

      fs.writeFileSync(swPath, swSource, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [pwaPrecachePlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**'],
    },
  },
});
