'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const base = '/games/last-water-truck';
const types = new Map([
  ['.html','text/html; charset=utf-8'],
  ['.js','text/javascript; charset=utf-8'],
  ['.css','text/css; charset=utf-8'],
  ['.LICENSE','text/plain; charset=utf-8'],
  ['.webp','image/webp'],
  ['.png','image/png'],
  ['.webmanifest','application/manifest+json'],
  ['.mp3','audio/mpeg']
]);

// Build the complete URL table from the packaged game once. No user paths reach fs.
const assets = new Map();
function collect(dir, prefix) {
  for (const item of fs.readdirSync(dir, {withFileTypes:true})) {
    const location = path.join(dir, item.name);
    const url = prefix + '/' + item.name;
    if (item.isDirectory()) { collect(location, url); continue; }
    const type = types.get(path.extname(item.name));
    if (!item.isFile() || !type) continue;
    const body = fs.readFileSync(location);
    const gzip = type.startsWith('text/') && body.length > 1200 ? gzipSync(body) : null;
    const hash = createHash('sha256').update(body).digest('hex');
    assets.set(url, {body, gzip, hash, type});
  }
}
collect(path.join(__dirname, 'public'), base);
assets.set(base+'/',assets.get(base+'/index.html'));

module.exports = function serveWater(req,res,url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, {Allow:'GET, HEAD'});return res.end();
  }
  if (url.pathname === base) {
    res.writeHead(308,{Location:base+'/'+url.search});return res.end();
  }
  const asset = assets.get(url.pathname);
  if (!asset) {res.writeHead(404);return res.end();}
  const compress = asset.gzip && /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding'] || '');
  const body = compress ? asset.gzip : asset.body;
  const tag = '"' + asset.hash + (compress?'-gz':'') + '"';
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('ETag',tag);
  res.setHeader('Cache-Control',asset.type.startsWith('text/')?'no-cache':'public, max-age=3600');
  if (asset.gzip) res.setHeader('Vary','Accept-Encoding');
  if (req.headers['if-none-match'] === tag) {res.writeHead(304);return res.end();}
  if (compress) res.setHeader('Content-Encoding','gzip');
  res.writeHead(200,{'Content-Type':asset.type,'Content-Length':body.length});
  res.end(req.method==='HEAD'?undefined:body);
};
