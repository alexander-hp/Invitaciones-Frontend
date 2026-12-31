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
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg'
};

function send(res, filePath, req) {
  const contentType = types[path.extname(filePath)] || 'application/octet-stream';
  const range = req && req.headers && req.headers.range;
  if (range) {
    fs.stat(filePath, (statErr, stat) => {
      if (statErr) {
        res.writeHead(500);
        res.end('Error loading file');
        return;
      }
      const total = stat.size;
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!m || (!m[1] && !m[2])) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      // For bytes=-N the player wants the final N bytes, not bytes 0 through N.
      const start = m[1] ? Number(m[1]) : Math.max(total - Number(m[2]), 0);
      const end = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
      if (start > end || start >= total) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Type': contentType,
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(end - start + 1)
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    });
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(500);
      res.end('Error loading file');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(data.length)
    });
    res.end(data);
  });
}

// Only translate local origins at the start of a URL. Preserve signed queries.
function previewUrl(value) {
  return value.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):(4000|9000)(?=\/(?![\\/]))/i,
    (_, port) => port === '9000' ? '/api/media' : '');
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
    path: req.url.replace(/^\/media\//, '/api/media/'),
    method: req.method,
    headers
  };

  const transport = apiTarget.protocol === 'https:' ? require('https') : http;
  const proxyReq = transport.request(options, (proxyRes) => {
    const contentType = String(proxyRes.headers['content-type'] || '');
    const outHeaders = { ...proxyRes.headers };
    if (typeof outHeaders.location === 'string') {
      outHeaders.location = previewUrl(outHeaders.location);
    }

    if (isApi && req.method !== 'HEAD' && contentType.includes('application/json') &&
        !outHeaders['content-encoding'] && !outHeaders['content-disposition']) {
      const chunks = [];
      proxyRes.on('data', (chunk) => chunks.push(chunk));
      proxyRes.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        const rewritten = raw.replace(/"https?:\/\/[^"/\s]+\/(?![\\/])/gi,
          match => '"' + previewUrl(match.slice(1)));
        const outBuf = Buffer.from(rewritten, 'utf8');
        delete outHeaders['transfer-encoding'];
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
  // The temporary PWABuilder certificate is opt-in for local previews only.
  if (requestPath === '/.well-known/assetlinks.json' && process.argv.includes('--test-assetlinks')) {
    res.setHeader('Cache-Control', 'no-store');
    return send(res, path.join(__dirname, 'deploy', 'fixtures', 'assetlinks.test.json'));
  }
  const safePath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, '');
  const candidate = path.join(root, safePath === '/' ? 'index.html' : safePath);

  if (candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    send(res, candidate, req);
    return;
  }

  if (requestPath === '/.well-known' || requestPath.startsWith('/.well-known/')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  send(res, path.join(root, 'index.html'));
}).listen(port, process.env.HOST || '0.0.0.0', () => {
  console.log('SPA preview listening on http://localhost:' + port);
  console.log('Proxying /api to ' + apiTarget.origin);
});

