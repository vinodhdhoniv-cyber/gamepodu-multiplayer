'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const base = '/games/new-year-cake-rush';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

// Only serve packaged assets. Requests never supply filesystem paths.
const assets = new Map();
for (const dir of ['', 'img/']) {
  const folder = path.join(__dirname, 'public', dir);
  for (const file of fs.readdirSync(folder, { withFileTypes: true })) {
    const ext = path.extname(file.name);
    if (!file.isFile() || !Object.hasOwn(types, ext)) continue;
    const body = fs.readFileSync(path.join(folder, file.name));
    const etag = '"' + createHash('sha256').update(body).digest('hex') + '"';
    assets.set(base + '/' + dir + file.name, {
      body, etag, type: types[ext],
      cache: ext === '.webp' || ext === '.woff2' ? 'public, max-age=3600' : 'no-cache'
    });
  }
}
assets.set(base + '/', assets.get(base + '/index.html'));

module.exports = function serveTruck(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end();
  }
  if (url.pathname === base) {
    res.writeHead(308, { Location: base + '/' + url.search });
    return res.end();
  }
  const asset = assets.get(url.pathname);
  if (!asset) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader('Cache-Control', asset.cache);
  res.setHeader('ETag', asset.etag);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.headers['if-none-match'] === asset.etag) {
    res.writeHead(304);
    return res.end();
  }
  res.writeHead(200, { 'Content-Type': asset.type, 'Content-Length': asset.body.length });
  return res.end(req.method === 'HEAD' ? undefined : asset.body);
};
