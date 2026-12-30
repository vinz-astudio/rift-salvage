// Lists every Chinese text in the game scripts, or wraps it in _t().
// Run: node --expose-internals tools/i18n-keys.cjs [--wrap] [--json out.json]
// Key rule (must match i18n.js): a plain string is its own key; a template joins its
// cooked parts with {0}, {1}, ... in place of each ${...}.
'use strict';
const fs = require('fs');
const path = require('path');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const walk = require('internal/deps/acorn/acorn-walk/dist/walk');

const ROOT = path.join(__dirname, '..');
// install.js is not here: it runs without the game's texts and has its own two languages.
const FILES = ['data.js', 'items-extra.js', 'recipes-ur.js', 'dish-notes.js', 'iso-scene.js', 'feedback.js', 'adventure.js', 'honors.js', 'boards.js', 'fun.js', 'events.js', 'duel.js', 'duel-stage.js', 'cloud-sync.js', 'app.js', 'lessons.js', 'visit.js', 'social.js', 'help.js', 'guide.js', 'story.js'];
const HAN = /[\u3400-\u9fff\uff01-\uff5e\u3001-\u3011]/;
const HEAD = "var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });";

const templateKey = node => node.quasis.map(q => q.value.cooked).reduce((a, q, i) => a + '{' + (i - 1) + '}' + q);

function scan(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: file === 'cloud-sync.js' ? 'module' : 'script', allowHashBang: true });
  const skip = new Set();
  const done = new Set();
  const found = [];
  walk.fullAncestor(ast, (node, _st, anc) => {
    const parent = anc[anc.length - 2];
    if (node.type === 'Property' || node.type === 'MethodDefinition' || node.type === 'PropertyDefinition') {
      if (!node.computed) skip.add(node.key);
    }
    if (node.type === 'TaggedTemplateExpression') (node.tag.name === '_t' ? done : skip).add(node.quasi);
    if (node.type === 'CallExpression' && node.callee.name === '_t' && node.arguments[0]) done.add(node.arguments[0]);
    if (node.type === 'Literal' && typeof node.value === 'string' && HAN.test(node.value) && !skip.has(node)) {
      if (parent && parent.type === 'MemberExpression' && parent.property === node) found.push({ node, kind: 'member' });
      else found.push({ node, kind: 'str', key: node.value });
    }
    if (node.type === 'TemplateLiteral' && node.quasis.some(q => HAN.test(q.value.cooked)) && !skip.has(node)) {
      found.push({ node, kind: 'tpl', key: templateKey(node) });
    }
  });
  // Keys and tags are known only after their parent is visited; drop them now.
  return { src, found: found.filter(f => !skip.has(f.node)).map(f => ({ ...f, done: done.has(f.node) })) };
}

const args = process.argv.slice(2);
const wrap = args.includes('--wrap');
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const keys = new Map();
const problems = [];

for (const file of FILES) {
  const { src, found } = scan(file);
  const lineOf = pos => src.slice(0, pos).split('\n').length;
  const ins = [];
  for (const f of found) {
    const { start, end } = f.node;
    const line = lineOf(start);
    if (f.kind === 'member') { problems.push(`${file}:${line} member key ${src.slice(start, end)}`); continue; }
    if (!keys.has(f.key)) keys.set(f.key, { at: `${file}:${line}`, ctx: src.split('\n')[line - 1].trim().slice(0, 160) });
    if (!wrap || f.done) continue;
    const pre = /[\w$]/.test(src[start - 1] || '') ? ' ' : '';
    if (f.kind === 'str') { ins.push([end, ')'], [start, pre + '_t(']); }
    else ins.push([start, pre + '_t']);
  }
  if (wrap && ins.length) {
    ins.sort((a, b) => b[0] - a[0]);
    let out = src;
    for (const [pos, text] of ins) out = out.slice(0, pos) + text + out.slice(pos);
    if (!out.includes('var _t = globalThis._t')) {
      const nl = src.includes('\r\n') ? '\r\n' : '\n';
      out = HEAD + nl + out;
    }
    fs.writeFileSync(path.join(ROOT, file), out);
  }
}

// Unwrapped Chinese left in source after --wrap would be a miss: report it.
if (!wrap) {
  for (const file of FILES) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: file === 'cloud-sync.js' ? 'module' : 'script' });
    walk.fullAncestor(ast, (node, _st, anc) => {
      const parent = anc[anc.length - 2];
      const wrapped = parent && ((parent.type === 'CallExpression' && parent.callee.name === '_t') || (parent.type === 'TaggedTemplateExpression' && parent.tag.name === '_t'));
      const isKey = parent && (parent.type === 'Property' || parent.type === 'MethodDefinition') && parent.key === node && !parent.computed;
      if (node.type === 'Literal' && typeof node.value === 'string' && HAN.test(node.value) && !wrapped && !isKey) problems.push(`${file}:${src.slice(0, node.start).split('\n').length} not wrapped ${JSON.stringify(node.value).slice(0, 60)}`);
      if (node.type === 'TemplateLiteral' && node.quasis.some(q => HAN.test(q.value.cooked)) && !wrapped) problems.push(`${file}:${src.slice(0, node.start).split('\n').length} template not wrapped`);
    });
  }
}

// Static page text: i18n.js looks each one up trimmed.
{
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<title>[^<]*<\/title>/g, '');
  const add = t => { t = t.trim(); if (HAN.test(t) && !keys.has(t)) keys.set(t, { at: 'index.html', ctx: 'static page text' }); };
  for (const m of html.matchAll(/>([^<>]+)</g)) add(m[1]);
  for (const m of html.matchAll(/(?:placeholder|title|aria-label)="([^"]+)"/g)) add(m[1]);
}

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(Object.fromEntries(keys), null, 1));
process.stdout.write(JSON.stringify({ keys: keys.size, problems }, null, 1) + '\n');
