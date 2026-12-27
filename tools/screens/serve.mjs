import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2], mock = process.argv[3], port = Number(process.argv[4]) || 8765;
// __WIN(): wins the running fight at the next press, for guide-play.mjs. Only this test server adds it.
const WIN = '  window.__WIN = () => { if (!activeTarget || activeTarget.intro > 0) return; if (activeTarget.battle) activeTarget.battle.hp = 1; capAngle = capTargetDeg; pressCapture(false); };\n';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/json' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  if (p === '/sw.js') { res.writeHead(404); return res.end(); }
  const file = p === '/cloud-sync.js' ? mock : path.join(root, p);
  fs.readFile(file, (e, b) => { if (e) { res.writeHead(404); return res.end(); } if (p === '/app.js') b = b.toString().replace('  window.__RIFT_TEST__ = ', () => WIN + '  window.__RIFT_TEST__ = '); res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(b); });
}).listen(port, '127.0.0.1', () => console.log('serving'));
