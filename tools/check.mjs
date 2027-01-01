// Checks before a change goes live:
//   node tools/check.mjs                          (full 71-check suite)
//   node tools/check.mjs --quick                  (full non-browser suite)
//   node tools/check.mjs --focus --base=origin/main (scoped checks via tools/impact.mjs; falls back to full for shared/unknown changes)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { focused } from './impact.mjs';

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const useFocus = args.includes('--focus');
const baseArg = args.find(a => a.startsWith('--base='))?.slice(7) || 'origin/main';
const py = process.platform === 'win32' ? 'python' : 'python3';
const started = Date.now();

function diffFiles(base) {
  const split = s => s ? s.split('\0').filter(Boolean) : [];
  const committed = split(execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', `${base}...HEAD`], { encoding: 'utf8' }));
  const worktree = split(execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', 'HEAD', '--'], { encoding: 'utf8' }));
  const untracked = split(execFileSync('git', ['ls-files', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' }));
  return [...new Set([...committed, ...worktree, ...untracked])].sort();
}

let selected = null;
if (useFocus) {
  try {
    const diff = diffFiles(baseArg);
    selected = focused(diff);
    console.log(selected
      ? `focus (${diff.length} changed file(s) vs ${baseArg}): ${selected.length} checks`
      : `full fallback (${diff.length} changed file(s) vs ${baseArg} include shared/unknown paths)`);
  } catch (e) {
    console.log(`full fallback (could not diff vs ${baseArg}: ${e.message})`);
  }
}

const jobs = selected
  ? selected.map(f => [f.endsWith('.py') ? py : process.execPath, f])
  : [...fs.readdirSync('tests').filter(f => f.endsWith('.cjs')).map(f => [process.execPath, 'tests/' + f]), ...['art', 'angles', 'art-consistency'].map(f => [py, `tests/${f}.py`])];

const failed = [], run = ([cmd, file]) => new Promise(done => {
  let text = ''; const job = spawn(cmd, [file], { env: { ...process.env, PYTHONUTF8: '1' } }), stop = setTimeout(() => { text += '\nstopped after 10 minutes'; job.kill(); }, 600000);
  job.stdout.on('data', d => { text += d; }); job.stderr.on('data', d => { text += d; }); job.on('error', e => { text += e.message; });
  job.on('close', code => { clearTimeout(stop); if (code) { failed.push(file); console.log(`FAIL ${file}\n${text.trim().split('\n').slice(-25).join('\n')}\n`); } else console.log('ok   ' + file); done(); });
});

// A browser check among them starts first: it takes the longest, and the unit tests run beside it.
const queue = [...jobs].sort((a, b) => b[1].startsWith('tools/') - a[1].startsWith('tools/')); await Promise.all([1, 2, 3].map(async () => { while (queue.length) await run(queue.shift()); }));
const played = (quick || selected) ? [] : ['tools/smoke.mjs', 'tools/screens/guide-play.mjs', 'tools/screens/stay-open.mjs', 'tools/screens/guest-check.mjs'];
await Promise.all(played.map(file => run([process.execPath, file])));
const label = selected ? 'READY (focused)' : 'READY';
console.log(failed.length ? `\nNOT READY: ${failed.join(', ')}` : `\n${label}: ${jobs.length + played.length} checks in ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(failed.length ? 1 : 0);
