import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Generator } from '@angular/service-worker/config';

const config = JSON.parse(await readFile(new URL('../ngsw-config.json', import.meta.url), 'utf8'));
const manifest = await new Generator({ list: async () => [] }, '/').process(config);
const includes = manifest.navigationUrls.filter(r => r.positive).map(r => new RegExp(r.regex));
const excludes = manifest.navigationUrls.filter(r => !r.positive).map(r => new RegExp(r.regex));
const isSpa = url => {
  const path = new URL(url, 'https://velisse.example').pathname;
  return includes.some(r => r.test(path)) && !excludes.some(r => r.test(path));
};

const pwa = JSON.parse(await readFile(new URL('../src/manifest.webmanifest', import.meta.url), 'utf8'));
assert.equal(pwa.scope, '/');
assert.equal(pwa.start_url, '/');
assert.equal(pwa.id, '/');
assert.equal(pwa.display, 'standalone');
const shortcuts = pwa.shortcuts.map(s => s.url);
assert.deepEqual(shortcuts.sort(), ['/new/dashboard', '/new/events']);
for (const path of [pwa.start_url, ...shortcuts, '/new/login', '/new/events/123', '/i/test?t=fixture', '/new/invitations/123/visual-editor']) {
  assert(isSpa(path), `${path} should navigate to Angular`);
}
for (const path of [
  '/privacidad', '/privacidad/', '/privacidad/index.html', '/privacidad?source=google',
  '/eliminacion-de-datos', '/eliminacion-de-datos/', '/eliminacion-de-datos/index.html',
  '/api', '/api/guests', '/api/email-preferences/unsubscribe/fixture', '/media',
  '/media/assets/fixture', '/robots.txt', '/webhook', '/ready', '/health',
  '/.well-known', '/.well-known/assetlinks.json', '/.well-known/probe',
  '/uploads', '/uploads/fixture', '/manifest.webmanifest', '/ngsw-worker.js',
]) {
  assert(!isSpa(path), `${path} must reach its network origin`);
}
console.log('PASS: PWA shortcuts and service worker exclusions for app links, legal, API and media routes');
