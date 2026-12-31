// Mistakes that a test run can miss, found by reading the code itself:
//   a name that exists nowhere (a typo: the game stops when that line runs)
//   an inner name that hides a CONSTANT of the code around it (v13.85: LIFT meant 34 instead of 240, and waiters were not drawn)
//   two functions of the same name in one scope (the second silently replaces the first)
//   app.js not made from its parts, or a part cut in the middle of a statement
// The parser is the one inside Node, so nothing has to be installed.
const { spawnSync } = require('node:child_process'), fs = require('node:fs');
if (!process.execArgv.includes('--expose-internals')) {
  const run = spawnSync(process.execPath, ['--expose-internals', __filename], { stdio: 'inherit' });
  process.exit(run.status ?? 1);
}
const acorn = require('internal/deps/acorn/acorn/dist/acorn'), parse = src => acorn.parse(src, { ecmaVersion: 'latest', locations: true, sourceType: /^(import|export) /m.test(src) ? 'module' : 'script' });
const KNOWN = new Set(`globalThis window document navigator location history screen localStorage sessionStorage indexedDB caches self console performance crypto fetch URL URLSearchParams Request Response Blob File FileReader Image Audio AudioContext
  webkitAudioContext Path2D OffscreenCanvas ImageData DOMMatrix DOMPoint MutationObserver ResizeObserver IntersectionObserver HTMLElement HTMLCanvasElement HTMLVideoElement CanvasRenderingContext2D Element Node Event CustomEvent PointerEvent KeyboardEvent
  DeviceOrientationEvent DeviceMotionEvent CSS getComputedStyle matchMedia requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback setTimeout clearTimeout setInterval clearInterval queueMicrotask structuredClone
  addEventListener removeEventListener innerWidth innerHeight devicePixelRatio alert confirm prompt open atob btoa TextEncoder TextDecoder AbortController AbortSignal BroadcastChannel Notification clients skipWaiting registration
  Object Array String Number Boolean Symbol BigInt Math JSON Date RegExp Error TypeError RangeError SyntaxError Promise Map Set WeakMap WeakSet WeakRef Proxy Reflect Intl ArrayBuffer DataView Uint8Array Uint8ClampedArray Uint16Array Uint32Array
  _t Plating MouseEvent DOMRect Int8Array Int16Array Int32Array Float32Array Float64Array isNaN isFinite parseInt parseFloat encodeURIComponent decodeURIComponent encodeURI decodeURI undefined NaN Infinity arguments module require process`.split(/\s+/));

function check(name, src, link = () => {}) {
  const faults = [], globals = new Set(), at = n => `${name}:${n.loc.start.line}`;
  const scope = (up, fn) => ({ up, fn, names: new Map() });
  const say = (scp, id, kind) => {
    const had = scp.names.get(id.name);
    if (had && had.kind === 'function' && kind === 'function') faults.push(`${at(id)} function ${id.name} is declared twice (line ${had.id.loc.start.line} too): the second replaces the first`);
    scp.names.set(id.name, { id, kind });
    if (/^[A-Z][A-Z0-9_]{2,}$/.test(id.name)) for (let o = scp.up; o; o = o.up) if (o.names.has(id.name)) { faults.push(`${at(id)} ${id.name} hides the constant of line ${o.names.get(id.name).id.loc.start.line}: give it another name`); break; }
  };
  const bind = (p, scp, kind, walk) => {
    if (!p) return;
    if (p.type === 'Identifier') say(scp, p, kind);
    else if (p.type === 'ObjectPattern') p.properties.forEach(q => { if (q.computed) walk(q.key, scp); bind(q.value || q.argument, scp, kind, walk); });
    else if (p.type === 'ArrayPattern') p.elements.forEach(q => bind(q, scp, kind, walk));
    else if (p.type === 'AssignmentPattern') { bind(p.left, scp, kind, walk); walk(p.right, scp); }
    else if (p.type === 'RestElement') bind(p.argument, scp, kind, walk);
  };
  // Names count for their whole scope, so declarations are read before the code that uses them.
  const hoist = (list, scp) => list.forEach(n => {
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') say(scp, n.id, n.type === 'FunctionDeclaration' ? 'function' : 'class');
    if (n.type === 'VariableDeclaration' && n.kind !== 'var') n.declarations.forEach(d => bind(d.id, scp, n.kind, () => {}));
  });
  const vars = (n, scp) => {                                             // var belongs to the function around it
    if (!n || typeof n !== 'object' || /Function/.test(n.type || '')) return;
    if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach(d => bind(d.id, scp, 'var', () => {}));
    for (const k in n) if (k !== 'loc') { const v = n[k]; if (Array.isArray(v)) v.forEach(q => vars(q, scp)); else if (v && typeof v.type === 'string') vars(v, scp); }
  };
  const defaults = (p, scp) => { if (!p) return; if (p.type === 'AssignmentPattern') { walk(p.right, scp); defaults(p.left, scp); } else if (p.type === 'ObjectPattern') p.properties.forEach(q => { if (q.computed) walk(q.key, scp); defaults(q.value || q.argument, scp); }); else if (p.type === 'ArrayPattern') p.elements.forEach(q => defaults(q, scp)); };
  function walk(n, scp) {
    if (!n || typeof n.type !== 'string') return;
    switch (n.type) {
      case 'ImportDeclaration': n.specifiers.forEach(q => say(scp, q.local, 'import')); return;
      case 'ExportNamedDeclaration': walk(n.declaration, scp); return;
      case 'Identifier': for (let s = scp; s; s = s.up) if (s.names.has(n.name)) { link(n, s.names.get(n.name).id); return; } if (!KNOWN.has(n.name)) globals.add(n.name + '\n' + at(n)); return;
      case 'Program': { const s = scope(null); hoist(n.body, s); vars(n, s); n.body.forEach(q => walk(q, s)); return; }
      case 'BlockStatement': case 'StaticBlock': { const s = scope(scp); hoist(n.body, s); n.body.forEach(q => walk(q, s)); return; }
      case 'SwitchStatement': { walk(n.discriminant, scp); const s = scope(scp); n.cases.forEach(q => hoist(q.consequent, s)); n.cases.forEach(q => { walk(q.test, s); q.consequent.forEach(r => walk(r, s)); }); return; }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': { const s = scope(scp), first = n.init || n.left; if (first?.type === 'VariableDeclaration') hoist([first], s); for (const k of ['init', 'left', 'right', 'test', 'update', 'body']) walk(n[k], s); return; }
      case 'CatchClause': { const s = scope(scp); bind(n.param, s, 'param', walk); walk(n.body, s); return; }
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
        const s = scope(scp, true); if (n.type === 'FunctionExpression' && n.id) say(s, n.id, 'self');
        n.params.forEach(p => bind(p, s, 'param', () => {})); n.params.forEach(p => defaults(p, s));
        if (n.body.type === 'BlockStatement') { hoist(n.body.body, s); vars(n.body, s); n.body.body.forEach(q => walk(q, s)); } else walk(n.body, s);
        return; }
      case 'ClassDeclaration': case 'ClassExpression': walk(n.superClass, scp); n.body.body.forEach(q => { if (q.computed) walk(q.key, scp); if (q.type === 'StaticBlock') walk(q, scp); else walk(q.value, scp); }); return;
      case 'VariableDeclaration': n.declarations.forEach(d => { defaults(d.id, scp); walk(d.init, scp); }); return;
      case 'MemberExpression': walk(n.object, scp); if (n.computed) walk(n.property, scp); return;
      case 'Property': if (n.computed) walk(n.key, scp); walk(n.value, scp); return;
      case 'LabeledStatement': walk(n.body, scp); return;
      case 'BreakStatement': case 'ContinueStatement': return;
      default: for (const k in n) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(q => walk(q, scp)); else if (v && typeof v.type === 'string') walk(v, scp); }
    }
  }
  const guarded = new Set([...src.matchAll(/typeof ([A-Za-z_$][\w$]*)/g)].map(m => m[1]));
  walk(parse(src), null);
  const told = new Set();                                                  // one line for each name
  for (const one of globals) { const [id, line] = one.split('\n'); if (!guarded.has(id) && !told.has(id) && told.add(id)) faults.push(`${line} ${id} is not declared anywhere`); }
  return faults;
}

// The checker finds what it is there for.
const assert = require('node:assert/strict'), of = src => check('x', src).map(f => f.replace(/^x:\d+ /, '').split(' ')[0]);
assert.deepEqual(of('const LIFT = 240; function a() { const LIFT = 34; return LIFT; }'), ['LIFT']);
assert.deepEqual(of('function a() { return missing(1); }'), ['missing']);
assert.deepEqual(of('function a() {} function a() {}'), ['function']);
assert.deepEqual(of('const { a, b: [c = 1], ...d } = {}; for (const [k, v] of d) { k + v + a + c; } const f = ({ x, y = x }, ...z) => x + y + z.length; class Q { m() { return f; } } try { new Q(); } catch { } x: for (;;) break x;'), []);

if (process.argv.includes('--dependencies')) {
  let src = '';
  const ends = fs.readdirSync('src/app').filter(f => f.endsWith('.js')).sort().map(f => {
    const path = 'src/app/' + f;
    src += fs.readFileSync(path, 'utf8').replaceAll('\r', '');
    return { path, end: src.length };
  });
  const part = n => ends.find(p => n.start < p.end).path;
  const edges = new Set();
  const failures = check('app.js', src, (use, def) => {
    const from = part(use), to = part(def);
    if (from !== to) edges.add([from, to, use.name].join(' '));
  });
  assert.deepEqual(failures, []);
  process.stdout.write(JSON.stringify([...edges]));
  return;
}
const files = fs.readdirSync('.').filter(f => f.endsWith('.js')), faults = files.flatMap(f => check(f, fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n')));
const parts = fs.readdirSync('src/app').sort();
parts.forEach((f, i) => {                                                // the first opens the function of the game, the last closes it
  const src = (i ? '(function () {\n' : '') + fs.readFileSync('src/app/' + f, 'utf8') + (i < parts.length - 1 ? '\n})();' : '');
  try { parse(src); } catch (e) { faults.push(`src/app/${f} does not stand on its own: ${e.message}`); }
});
if (spawnSync(process.execPath, ['tools/parts.mjs', '--check'], { stdio: 'inherit' }).status) faults.push('app.js is out of step with src/app');
if (faults.length) { console.error(faults.join('\n')); process.exit(1); }
console.log(`code ok: ${files.length} files, ${parts.length} parts`);
