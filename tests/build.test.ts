import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Vérifie le résultat de `vite build` (dossier dist/) : fonctionnement hors ligne et absence de dépendance externe.
 * Ces tests sont ignorés tant que dist/ n'existe pas ; les workflows les exécutent après la compilation.
 */
const dist = path.resolve(import.meta.dirname, '..', 'dist');
const built = fs.existsSync(path.join(dist, 'index.html'));

const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(dir, f.name)) : [path.join(dir, f.name)]));

describe.skipIf(!built)('compilation Web (dist/)', () => {
  it('produit index.html, manifeste, icônes et service worker', () => {
    for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png']) {
      expect(fs.existsSync(path.join(dist, f)), f).toBe(true);
    }
  });

  it('le service worker pré-cache tous les fichiers de l’application (hors ligne)', () => {
    const sw = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
    expect(sw).not.toContain('__PRECACHE__');
    expect(sw).not.toContain('__VERSION__');
    const list: string[] = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(sw)![1]);
    expect(list).toContain('./index.html');
    const files = walk(dist).map((f) => './' + path.relative(dist, f).split(path.sep).join('/')).filter((f) => f !== './sw.js');
    for (const f of files) expect(list, f).toContain(f);
  });

  it('n’utilise aucun CDN : index.html ne référence que des fichiers locaux', () => {
    const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
    const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u, u).not.toMatch(/^(https?:)?\/\//);
  });

  it('le manifeste et les icônes sont cohérents', () => {
    const m = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.webmanifest'), 'utf8'));
    expect(m.short_name).toBe('MIRAGE');
    for (const i of m.icons) expect(fs.existsSync(path.join(dist, i.src)), i.src).toBe(true);
  });
});

describe('configuration du projet', () => {
  const root = path.resolve(import.meta.dirname, '..');
  it('les workflows GitHub existent', () => {
    for (const f of ['deploy-web.yml', 'build-android.yml']) expect(fs.existsSync(path.join(root, '.github', 'workflows', f)), f).toBe(true);
  });
  it('capacitor.config.ts pointe vers dist et le bon identifiant', () => {
    const c = fs.readFileSync(path.join(root, 'capacitor.config.ts'), 'utf8');
    expect(c).toContain("webDir: 'dist'");
    expect(c).toContain('app.mirage.personalos');
  });
  it('le manifeste Android déclare les permissions de rappel et micro', () => {
    const p = path.join(root, 'android/app/src/main/AndroidManifest.xml');
    if (!fs.existsSync(p)) return;
    const x = fs.readFileSync(p, 'utf8');
    for (const perm of ['POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM', 'RECORD_AUDIO']) expect(x).toContain(perm);
  });
});
