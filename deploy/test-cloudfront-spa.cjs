const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, 'cloudfront-spa-routes.js'), 'utf8'), ctx);
const { handler } = ctx;
let cases = 0;

function check(uri, expected, method = 'GET') {
  const querystring = { guest: { value: 'synthetic-session' } };
  const request = { uri, method, querystring };
  const result = handler({ request });
  assert.equal(result.uri, expected, `${method} ${uri}`);
  assert.equal(result.querystring, querystring, 'Query string must be preserved');
  cases++;
}

const spa = [
  '/', '/login', '/new/register', '/new/dashboard', '/new/events', '/new/events/123',
  '/new/events/123/seating', '/new/invitations/123/editor', '/new/invitations/123/visual-editor',
  '/new/invitations/123/pass-editor', '/new/invitations/123/sections', '/i/boda-demo',
  '/new/i/boda-demo/my-activity', '/new/i/boda-demo/', '/v/boda-demo', '/new/mesa',
  '/new/password-reset/confirm', '/new/member-invite/token', '/new/check-in/token',
  '/new/e/evento', '/new/embed/evento/rsvp', '/new/admin/storage', '/events/123',
  '/new/demo/visual-editor', '/new/dj/token', '/documentacion'
];
for (const route of spa) check(route, '/index.html');
for (const route of ['/.well-known/assetlinks.json', '/manifest.webmanifest', '/ngsw-worker.js']) {
  check(route, route);
  check(route, route, 'HEAD');
}
for (const route of ['/privacidad', '/privacidad/']) check(route, '/privacidad/index.html');
for (const route of ['/eliminacion-de-datos', '/eliminacion-de-datos/']) check(route, '/eliminacion-de-datos/index.html');
for (const route of ['/api', '/api/invitations/123', '/api/nonexistent', '/webhook', '/ready', '/health', '/robots.txt', '/ngsw.json', '/main.abc.js', '/assets/runtime-config.js', '/assets/unknown', '/missing.png', '/unknown', '/new/unknown']) check(route, route);
check('/new/events/123', '/new/events/123', 'POST');
check('/new/events/123', '/index.html', 'HEAD');
console.log(`PASS: ${cases} CloudFront routing cases`);
