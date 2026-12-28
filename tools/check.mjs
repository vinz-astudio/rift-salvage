// Everything that must hold before a change goes live. One command:  node tools/check.mjs   (--quick: without the browser)
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const quick = process.argv.includes('--quick'), py = process.platform === 'win32' ? 'python' : 'python3', started = Date.now();
const jobs = [...fs.readdirSync('tests').filter(f => f.endsWith('.cjs')).map(f => [process.execPath, 'tests/' + f]), ...['art', 'angles', 'art-consistency'].map(f => [py, `tests/${f}.py`])];
const failed = [], run = ([cmd, file]) => new Promise(done => {
  let text = ''; const job = spawn(cmd, [file], { env: { ...process.env, PYTHONUTF8: '1' } }), stop = setTimeout(() => { text += '\nstopped after 10 minutes'; job.kill(); }, 600000);
  job.stdout.on('data', d => { text += d; }); job.stderr.on('data', d => { text += d; }); job.on('error', e => { text += e.message; });
  job.on('close', code => { clearTimeout(stop); if (code) { failed.push(file); console.log(`FAIL ${file}\n${text.trim().split('\n').slice(-25).join('\n')}\n`); } else console.log('ok   ' + file); done(); });
});
const queue = [...jobs]; await Promise.all([1, 2, 3].map(async () => { while (queue.length) await run(queue.shift()); }));
const played = quick ? [] : ['tools/smoke.mjs', 'tools/screens/guide-play.mjs', 'tools/screens/stay-open.mjs', 'tools/screens/guest-check.mjs'];
await Promise.all(played.map(file => run([process.execPath, file])));
console.log(failed.length ? `\nNOT READY: ${failed.join(', ')}` : `\nREADY: ${jobs.length + played.length} checks in ${Math.round((Date.now() - started) / 1000)} s`); process.exit(failed.length ? 1 : 0);
