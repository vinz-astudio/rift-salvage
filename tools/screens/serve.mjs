import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2], mock = process.argv[3];
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/json' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  if (p === '/sw.js') { res.writeHead(404); return res.end(); }
  const file = p === '/cloud-sync.js' ? mock : path.join(root, p);
  fs.readFile(file, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(b); });
}).listen(8765, '127.0.0.1', () => console.log('serving'));
