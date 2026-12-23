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

for (const path of ['/', '/new/login', '/new/events/123', '/i/test?t=fixture', '/new/invitations/123/visual-editor']) {
  assert(isSpa(path), `${path} should navigate to Angular`);
}
for (const path of [
  '/privacidad', '/privacidad/', '/privacidad/index.html', '/privacidad?source=google',
  '/eliminacion-de-datos', '/eliminacion-de-datos/', '/eliminacion-de-datos/index.html',
  '/api', '/api/guests', '/api/email-preferences/unsubscribe/fixture', '/media',
  '/media/assets/fixture', '/robots.txt', '/webhook', '/ready', '/health',
]) {
  assert(!isSpa(path), `${path} must reach its network origin`);
}
console.log('PASS: generated service worker navigation preserves legal, API and media routes');
