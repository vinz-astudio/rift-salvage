// The top-level statements of a file of numbers, for tools/impact.mjs: which named things each one makes or changes.
//   node --expose-internals tools/statements.cjs < file.js   ->   [{ text, names, marks, calls, keys }]
// marks: [table, field] for a loop that writes one field onto the entries of a table, so only readers of that field matter.
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const src = require('node:fs').readFileSync(0, 'utf8');
const top = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' }).body;
const body = top.flatMap(s => { const f = s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression' && s.expression.callee; return f && f.body?.type === 'BlockStatement' ? f.body.body : [s]; });
// The table a target belongs to: X.a = ..., X[id] = ..., D.X = ..., global.RIFT_DATA.X = ...
function target(e) {
  const chain = []; while (e?.type === 'MemberExpression') { chain.unshift(e.computed ? null : e.property.name); e = e.object; }
  if (e?.type !== 'Identifier') return null;
  if (['D', 'global', 'globalThis', 'window'].includes(e.name)) return chain.find(k => k && k !== 'RIFT_DATA') || (chain.includes('RIFT_DATA') ? 'RIFT_DATA' : null);
  return e.name;
}
function walk(n, found, marks, loop = {}) {
  if (!n || typeof n.type !== 'string') return;
  if ((n.type === 'ForOfStatement' || n.type === 'ForInStatement') && n.right.type === 'Identifier') { const v = n.left.declarations?.[0]?.id?.name; if (v) loop = { ...loop, [v]: n.right.name }; }
  if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') {
    const left = n.left || n.argument, t = target(left);
    if (loop[t] && left.object?.type === 'Identifier' && !left.computed) marks.push([loop[t], left.property.name]); else if (t) found.add(loop[t] || t);
  }
  for (const v of Object.values(n)) for (const c of Array.isArray(v) ? v : [v]) if (c && typeof c.type === 'string') walk(c, found, marks, loop);
}
console.log(JSON.stringify(body.map(s => {
  const names = new Set(), marks = [], calls = [], keys = [];
  // The list handed to the game: global.RIFT_DATA = { ... }
  const given = s.type === 'ExpressionStatement' && s.expression.type === 'AssignmentExpression' && s.expression.right.type === 'ObjectExpression' && target(s.expression.left) === 'RIFT_DATA' && s.expression.right;
  if (s.type === 'VariableDeclaration') for (const d of s.declarations) for (const p of d.id.type === 'Identifier' ? [d.id] : d.id.properties?.map(x => x.value) || d.id.elements) names.add(p.name);
  else if (s.type === 'FunctionDeclaration') names.add(s.id.name);
  else if (given) for (const p of given.properties) keys.push(p.key?.name ?? src.slice(p.start, p.end));
  else { walk(s, names, marks); if (s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression' && s.expression.callee.type === 'Identifier') calls.push(s.expression.callee.name); }
  return { text: src.slice(s.start, s.end), names: [...names], marks, calls, keys };
})));
