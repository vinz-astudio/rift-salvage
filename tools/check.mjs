// Checks before a change goes live. GitHub runs the list of a change, once. The table: INDEX.md.
//   node tools/check.mjs --focus                   here: prints the list and why, runs nothing
//   node tools/check.mjs tests/radar.cjs           here: one check you are writing (changed in your branch), or one GitHub will not run
//   node tools/check.mjs tests/radar.cjs --failed  here: run again the one check that failed on GitHub
//   --here with --focus or --full                  only when GitHub cannot run
//   node tools/check.mjs --full                    everything: cloud sync, the shared test tools, or the owner asks
// A commit message of the branch may carry "Checks-many: why" (run a list over the limit) or "Checks-full: why" (the owner asked for everything).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { select, wordless, DATA, SAVES, LIMIT } from './impact.mjs';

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

const textAt = (rev, f) => { try { return git('show', `${rev}:${f}`).replaceAll('\r', ''); } catch { return ''; } };
const now = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replaceAll('\r', '') : '';
const choose = (diff, from) => select(diff, { added: new Set(git('log', '--format=%B', `${from}..HEAD`).match(/^Save-needed:[ \t]*\S/mi) ? [] : diff.filter(f => f.startsWith('tests/saves/') && !textAt(from, f))), textOnly: new Set([...DATA, SAVES].filter(f => diff.includes(f) && textAt(from, f) && wordless(textAt(from, f)) === wordless(now(f)))), texts: f => [textAt(from, f), now(f)] });
const end = (text, code) => { console.log(text); process.exit(code); };

let from = '', diff = [], chosen = null;
try { from = git('merge-base', baseArg, 'HEAD').trim(); diff = diffFiles(baseArg); chosen = choose(diff, from); }
catch (e) { if (useFocus) end('Stopped: no diff against ' + baseArg + ' (' + e.message.split('\n')[0] + ')', 1); }
const asked = key => from && git('log', '--format=%B', `${from}..HEAD`).match(new RegExp(`^${key}:[ \\t]*\\S.*$`, 'mi'))?.[0];
const everything = args.includes('--full') || quick || (useFocus && !named.length && (chosen.full.length || asked('Checks-full')));

let selected = named.length ? named : null;
if (useFocus && !named.length) {
  const because = chosen.full.length ? chosen.full.join(', ') : asked('Checks-full');
  const list = chosen.tests.map(t => `${t}  <- ${[...chosen.why.get(t)].join(', ')}`).join('\n');
  console.log(`${diff.length} changed file(s) vs ${baseArg}\n` + (everything ? 'EVERYTHING, because of: ' + because : `${chosen.tests.length} checks:\n${list}`));
  if (!everything) {
    if (chosen.stop.length) end('\nStopped, nothing was run. Look at these first (not a reason to run everything):\n- ' + chosen.stop.join('\n- '), 1);
    if (chosen.tests.length > LIMIT && !asked('Checks-many')) end(`\nStopped, nothing was run: ${chosen.tests.length} checks is more than ${LIMIT}. The list above says what brought each in. Narrow the list in tools/impact.mjs, or write "Checks-many: why" in a commit message.`, 1);
    selected = chosen.tests;
  }
}

if (!github && !args.includes('--here')) {
  if (useFocus && !named.length) end('\nNothing was run: GitHub runs this on the pull request.', 0);
  if (args.includes('--full') || quick) end('Not run here: GitHub runs the checks. Only when it cannot: add --here.', 2);
  const theirs = chosen && (chosen.full.length ? named : named.filter(f => chosen.tests.includes(f) && !diff.includes(f))) || [];
  if (args.includes('--failed') ? named.length !== 1 : theirs.length) end(`Not run: GitHub runs ${theirs.join(', ') || 'the list'}. To run again one check that failed there: node tools/check.mjs <it> --failed`, 2);
}

// On GitHub: a check that passed on an earlier push of this pull request is not run again unless a file it belongs to changed since.
const memoFile = github ? process.env.CHECKS_MEMO : '', head = process.env.HEAD_SHA;
let earlier = {}; if (memoFile) try { earlier = JSON.parse(fs.readFileSync(memoFile, 'utf8')); } catch {}
const since = {};
function unchanged(file) {
  const at = earlier[file];
  if (!memoFile || !at || everything) return false;
  try {
    since[at] ??= (d => ({ d, s: choose(d, at) }))(git('diff', '--no-renames', '--name-only', '-z', at, 'HEAD').split('\0').filter(f => diff.includes(f)));
    const { d, s } = since[at];
    return !d.length || (!d.includes(file) && !s.full.length && !s.stop.length && !s.tests.includes(file)) || (!d.includes(file) && ['tests/code.cjs', 'tests/impact.cjs'].includes(file) && d.every(f => f.startsWith('docs/')));
  } catch { return false; }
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
  if (unchanged(file)) { earlier[file] = head; console.log('same ' + file + ' (passed on an earlier push, nothing of it changed)'); return done(); }
  let text = ''; const job = spawn(cmd, [file], { env: { ...process.env, PYTHONUTF8: '1' } }), stop = setTimeout(() => { text += '\nstopped after 10 minutes'; job.kill(); }, 600000);
  job.stdout.on('data', d => { text += d; }); job.stderr.on('data', d => { text += d; }); job.on('error', e => { text += e.message; });
  job.on('close', code => { clearTimeout(stop); if (code) { failed.push(file); console.log(`FAIL ${file}\n${text.trim().split('\n').slice(-25).join('\n')}\n`); } else { passed.ok.push(file); if (head) earlier[file] = head; console.log('ok   ' + file); } done(); });
});

// A browser check among them starts first: it takes the longest, and the unit tests run beside it.
const queue = [...jobs].sort((a, b) => b[1].startsWith('tools/') - a[1].startsWith('tools/')); await Promise.all([1, 2, 3].map(async () => { while (queue.length) await run(queue.shift()); }));
const played = (quick || selected) ? [] : ['tools/smoke.mjs', 'tools/screens/guide-play.mjs', 'tools/screens/stay-open.mjs', 'tools/screens/guest-check.mjs'];
await Promise.all(played.map(file => run([process.execPath, file])));
for (const f of failed) delete earlier[f];
if (memoFile && head) fs.writeFileSync(memoFile, JSON.stringify(earlier));
if (memo && state() === passed.state) fs.writeFileSync(memo, JSON.stringify(passed));
const label = named.length ? 'READY (named)' : selected ? 'READY (focused)' : 'READY';
console.log(failed.length ? `\nNOT READY: ${failed.join(', ')}` : `\n${label}: ${jobs.length + played.length} checks in ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(failed.length ? 1 : 0);
