/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';
import type { Plugin } from 'vite';

/** Injecte dans dist/sw.js la liste exacte des fichiers à mettre en cache (hors ligne garanti après la 1re visite). */
function precacheManifest(): Plugin {
  return {
    name: 'mirage-precache',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve(import.meta.dirname, 'dist');
      const swPath = path.join(dist, 'sw.js');
      if (!fs.existsSync(swPath)) return;
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, f.name);
          if (f.isDirectory()) walk(full);
          else {
            const rel = path.relative(dist, full).split(path.sep).join('/');
            if (rel !== 'sw.js' && !rel.endsWith('.map')) files.push('./' + rel);
          }
        }
      };
      walk(dist);
      const pkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8'));
      const stamp = `${pkg.version}-${Date.now().toString(36)}`;
      const src = fs.readFileSync(swPath, 'utf8').replace("'__VERSION__'", JSON.stringify(stamp)).replace('__PRECACHE__', JSON.stringify(['./', ...files]));
      fs.writeFileSync(swPath, src);
    },
  };
}

// base relative : fonctionne à la racine, sur GitHub Pages (/depot/) et dans la WebView Capacitor.
export default defineConfig({
  base: './',
  plugins: [react(), precacheManifest()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900 },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    css: false,
  },
});
