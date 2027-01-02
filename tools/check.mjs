// Checks before a change goes live. Every check runs on ONE side, once (the owner's rule, 2027-01-02):
//   node tools/check.mjs tests/radar.cjs ...       while you work: only the checks you name. What passed on the very same files is not run again.
//   node tools/check.mjs --focus                   here: prints the list for this change and runs nothing. GitHub runs that list on the pull request.
//   node tools/check.mjs --focus --here            runs that list here, only when GitHub cannot
//   node tools/check.mjs --full                    everything (cloud sync, the shared test tools, big releases)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { focused, wordless, DATA_SAVE } from './impact.mjs';

const args = process.argv.slice(2);
const quick = args.includes('--quick'), github = !!process.env.GITHUB_ACTIONS, named = args.filter(a => !a.startsWith('--'));
if (!named.length && !['--full', '--quick', '--focus'].some(a => args.includes(a))) {
  console.log('Name the checks to run, or use --focus (the list for this change). Everything: --full.');
  process.exit(2);
}
for (const f of named) if (!/^(tests|tools)\/[\w./-]+\.(cjs|mjs|py)$/.test(f) || !fs.existsSync(f)) { console.log('No such check: ' + f); process.exit(2); }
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

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
// Only the words changed in a file of numbers or saves: what it computes is the same as before.
function wordsOnly(base) {
  const from = git('merge-base', base, 'HEAD').trim();
  return new Set(DATA_SAVE.filter(f => { try { return wordless(git('show', `${from}:${f}`).replaceAll('\r', '')) === wordless(fs.readFileSync(f, 'utf8').replaceAll('\r', '')); } catch { return false; } }));
}

let selected = named.length ? named : null;
if (useFocus && !named.length) {
  try {
    const diff = diffFiles(baseArg);
    selected = focused(diff, wordsOnly(baseArg));
    console.log(selected
      ? `focus (${diff.length} changed file(s) vs ${baseArg}): ${selected.length} checks`
      : `full fallback (${diff.length} changed file(s) vs ${baseArg} include shared/unknown paths)`);
  } catch (e) {
    console.log(`full fallback (could not diff vs ${baseArg}: ${e.message})`);
  }
}

if (useFocus && !named.length && !github && !args.includes('--here')) {
  console.log((selected || ['everything']).join('\n') + '\n\nNothing was run: GitHub runs this list on the pull request. Here, run only what you are working on.');
  process.exit(0);
}

// What passed on exactly these files is remembered in .git, so a second run of the same thing does nothing.
const memo = github ? null : git('rev-parse', '--git-path', 'checks-passed.json').trim();
const state = () => {
  const h = createHash('sha1');
  for (const f of [...new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0'))].sort()) if (f && !/^docs\/(?!impact)/.test(f) && fs.existsSync(f) && fs.statSync(f).isFile()) h.update(f + '\0').update(fs.readFileSync(f));
  return h.digest('hex');
};
let passed = { state: '', ok: [] };
if (memo) { const now = state(); try { passed = JSON.parse(fs.readFileSync(memo, 'utf8')); } catch {} if (passed.state !== now) passed = { state: now, ok: [] }; }

const jobs = selected
  ? selected.map(f => [f.endsWith('.py') ? py : process.execPath, f])
  : [...fs.readdirSync('tests').filter(f => f.endsWith('.cjs')).map(f => [process.execPath, 'tests/' + f]), ...['art', 'angles', 'art-consistency'].map(f => [py, `tests/${f}.py`])];

const failed = [], run = ([cmd, file]) => new Promise(done => {
  if (passed.ok.includes(file)) { console.log('same ' + file + ' (passed on these files before)'); return done(); }
  let text = ''; const job = spawn(cmd, [file], { env: { ...process.env, PYTHONUTF8: '1' } }), stop = setTimeout(() => { text += '\nstopped after 10 minutes'; job.kill(); }, 600000);
  job.stdout.on('data', d => { text += d; }); job.stderr.on('data', d => { text += d; }); job.on('error', e => { text += e.message; });
  job.on('close', code => { clearTimeout(stop); if (code) { failed.push(file); console.log(`FAIL ${file}\n${text.trim().split('\n').slice(-25).join('\n')}\n`); } else { passed.ok.push(file); console.log('ok   ' + file); } done(); });
});

// A browser check among them starts first: it takes the longest, and the unit tests run beside it.
const queue = [...jobs].sort((a, b) => b[1].startsWith('tools/') - a[1].startsWith('tools/')); await Promise.all([1, 2, 3].map(async () => { while (queue.length) await run(queue.shift()); }));
const played = (quick || selected) ? [] : ['tools/smoke.mjs', 'tools/screens/guide-play.mjs', 'tools/screens/stay-open.mjs', 'tools/screens/guest-check.mjs'];
await Promise.all(played.map(file => run([process.execPath, file])));
if (memo && state() === passed.state) fs.writeFileSync(memo, JSON.stringify(passed));
const label = named.length ? 'READY (named)' : selected ? 'READY (focused)' : 'READY';
console.log(failed.length ? `\nNOT READY: ${failed.join(', ')}` : `\n${label}: ${jobs.length + played.length} checks in ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(failed.length ? 1 : 0);
