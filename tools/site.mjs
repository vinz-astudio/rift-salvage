// Puts the files players need, and nothing else, into dist/ for Cloudflare Pages (docs/cloudflare.md):
//   node tools/site.mjs
// Cloudflare runs it on every push to main, so both addresses show the same version.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const out = 'dist', read = f => fs.readFileSync(f, 'utf8');
const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const served = f => /^[\w-]+\.(js|css|html|webmanifest|png)$/.test(f) || f === 'art-sums.json' || (/^(art|music|fonts)\//.test(f) && !f.endsWith('.md'));
const files = tracked.filter(served);

// Every address that the page and the service worker name must be among them.
const named = [...(read('index.html') + read('sw.js')).matchAll(/["']\.\/([^"'?\s]+)/g)].map(m => m[1]);
const missing = [...new Set(named)].filter(f => !files.includes(f));
if (missing.length) throw new Error('not in the site: ' + missing.join(', '));

fs.rmSync(out, { recursive: true, force: true });
for (const f of files) {
  fs.mkdirSync(`${out}/${f}`.replace(/\/[^/]*$/, ''), { recursive: true });
  fs.copyFileSync(f, `${out}/${f}`);
}
// Without a 404 page Cloudflare answers every wrong address with index.html, and a lost picture would be stored as a page.
fs.writeFileSync(`${out}/404.html`, '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>404</title><p><a href="/">废土餐厅 · Badlands Diner</a></p>\n');
fs.writeFileSync(`${out}/_headers`, '/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n');

const big = files.filter(f => fs.statSync(f).size > 25 * 1024 * 1024);
if (big.length) throw new Error('over the 25 MiB that Cloudflare takes: ' + big.join(', '));
console.log(`${files.length} files, ${(files.reduce((n, f) => n + fs.statSync(f).size, 0) / 1e6).toFixed(1)} MB, v${read('index.html').match(/\?v=([\d.]+)/)[1]}`);
