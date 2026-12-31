const http = require('http');
const fs = require('fs');
const path = require('path');

const port = Number(process.env.PORT || 4300);
const apiTarget = new URL(process.env.API_TARGET || 'http://localhost:4000');
const root = path.join(__dirname, 'dist', 'invitaciones-frontend-angular');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

function send(res, filePath) {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(500);
      res.end('Error loading file');
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
}

function proxyApi(req, res) {
  const isApi = (req.url || '').startsWith('/api/');
  const headers = { ...req.headers, host: apiTarget.host };
  if (isApi) {
    headers['accept-encoding'] = 'identity';
    delete headers['if-none-match'];
    delete headers['if-modified-since'];
  }
  const options = {
    hostname: apiTarget.hostname,
    port: apiTarget.port || (apiTarget.protocol === 'https:' ? 443 : 80),
    path: req.url,
    method: req.method,
    headers
  };

  const proxyReq = http.request(options, (proxyRes) => {
    const contentType = String(proxyRes.headers['content-type'] || '');
    const outHeaders = { ...proxyRes.headers };
    if (typeof outHeaders.location === 'string') {
      outHeaders.location = outHeaders.location
        .replace(/https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):4000/gi, '')
        .replace(/https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):9000/gi, '/api/media');
    }

    if (isApi && contentType.includes('application/json')) {
      const chunks = [];
      proxyRes.on('data', (chunk) => chunks.push(chunk));
      proxyRes.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        const rewritten = raw
          .replace(/https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):4000/gi, '')
          .replace(/https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):9000/gi, '/api/media');
        const outBuf = Buffer.from(rewritten, 'utf8');
        delete outHeaders['content-encoding'];
        delete outHeaders['etag'];
        outHeaders['cache-control'] = 'no-store';
        outHeaders['content-length'] = String(outBuf.length);
        res.writeHead(proxyRes.statusCode || 500, outHeaders);
        res.end(outBuf);
      });
      return;
    }

    res.writeHead(proxyRes.statusCode || 500, outHeaders);
    proxyRes.pipe(res, { end: true });
  });

  proxyReq.on('error', () => {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Backend API no disponible' }));
  });

  req.pipe(proxyReq, { end: true });
}

http.createServer((req, res) => {
  const urlPath = req.url || '';
  if (urlPath.startsWith('/api/') || urlPath.startsWith('/uploads/') || urlPath.startsWith('/media/')) {
    proxyApi(req, res);
    return;
  }

  const requestPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, '');
  const candidate = path.join(root, safePath === '/' ? 'index.html' : safePath);

  if (candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    send(res, candidate);
    return;
  }

  send(res, path.join(root, 'index.html'));
}).listen(port, '0.0.0.0', () => {
  console.log('SPA preview listening on http://localhost:' + port);
  console.log('Proxying /api to ' + apiTarget.origin);
});

