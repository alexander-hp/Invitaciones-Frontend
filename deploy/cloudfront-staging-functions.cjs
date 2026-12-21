const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');

function buildFunctions(ip, routerSource) {
  if (net.isIP(ip) !== 4) throw new Error('A single explicit IPv4 address is required');
  const gate = `if (!event.viewer || event.viewer.ip !== ${JSON.stringify(ip)}) return {statusCode:403,statusDescription:'Forbidden',headers:{'cache-control':{value:'no-store'}}};`;
  const router = routerSource.replace('function handler(event) {', 'function routeSpa(event) {');
  if (router === routerSource) throw new Error('SPA handler not found');
  return {
    static: `${router}\nfunction handler(event) { ${gate} return routeSpa(event); }\n`,
    api: `function handler(event) { ${gate} return event.request; }\n`,
    media: `function handler(event) { ${gate} if (event.request.uri.indexOf('/media/') !== 0) return {statusCode:403,statusDescription:'Forbidden'}; event.request.uri = event.request.uri.slice(6); return event.request; }\n`,
  };
}

if (require.main === module) {
  const [, , ip, target] = process.argv;
  if (!target) throw new Error('Usage: node deploy/cloudfront-staging-functions.cjs IPV4 OUTPUT_DIR');
  const source = fs.readFileSync(path.join(__dirname, 'cloudfront-spa-routes.js'), 'utf8');
  const functions = buildFunctions(ip, source);
  fs.mkdirSync(target, { recursive: true });
  for (const [name, code] of Object.entries(functions)) fs.writeFileSync(path.join(target, `edge-${name}.js`), code);
}

module.exports = { buildFunctions };
