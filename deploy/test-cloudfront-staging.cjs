const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildFunctions } = require('./cloudfront-staging-functions.cjs');

const ip = '192.0.2.10';
const router = fs.readFileSync(path.join(__dirname, 'cloudfront-spa-routes.js'), 'utf8');
const functions = buildFunctions(ip, router);
const evaluate = (source, event) => {
  const ctx = vm.createContext({});
  vm.runInContext(source, ctx);
  return ctx.handler(event);
};
for (const source of Object.values(functions)) {
  for (const viewer of [{ ip: '192.0.2.11' }, { ip: '::1' }, undefined]) {
    const result = evaluate(source, { viewer, request: { method: 'GET', uri: '/' } });
    assert.equal(result.statusCode, 403);
    assert.equal(result.headers['cache-control'].value, 'no-store');
  }
}
const querystring = { payment: { value: 'success' } };
const route = evaluate(functions.static, { viewer: { ip }, request: { method: 'GET', uri: '/new/plan', querystring } });
assert.equal(route.uri, '/index.html');
assert.equal(route.querystring, querystring);
const request = { method: 'POST', uri: '/api/auth/login', headers: { authorization: { value: 'test-token' } } };
assert.equal(evaluate(functions.api, { viewer: { ip }, request }), request);
const media = { method: 'GET', uri: '/media/assets/example.png', querystring };
assert.equal(evaluate(functions.media, { viewer: { ip }, request: media }).uri, '/assets/example.png');
assert.equal(media.querystring, querystring);
assert.equal(evaluate(functions.media, { viewer: { ip }, request: { uri: '/api/private' } }).statusCode, 403);
assert.throws(() => buildFunctions('0.0.0.0/0', router));
console.log('PASS: staging IP gates, query preservation and API forwarding');
