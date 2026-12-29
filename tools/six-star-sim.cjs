'use strict';
// six-star-sim: how many lab dishes could reach a SIXTH edible star under strict, luck-free rules, and how likely players are to
// cook one. Reads the game only (data.js, items-extra.js, recipes-ur.js). Run: node tools/six-star-sim.cjs [sets [2|3|4 [part/of]]|players]
// six(): evaluateDish says 5 stars; no building material; >= kinds different foods of tier >= tier; no food meets anything it does not
// like and each meets ALL it likes; every food within `ratio` of its best char; pollution and number of different methods.
// Sets: built, not drawn. Shared quantum steps give the textures, one private step per food makes up its own char, an optional
// `meld` with a remover first takes smell and numbness away. Every recipe is replayed with the game's own functions, so a counted
// set really works; a set that fails may still have a recipe this construction does not know (counts are lower bounds).
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), { performance } = require('node:perf_hooks');
const cx = vm.createContext({ console }); cx.window = cx;
for (const f of ['data', 'items-extra', 'recipes-ur']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8'), cx);
const D = cx.RIFT_DATA, { ITEMS, LAB, LAB_METHODS } = D;
D.useFinds(() => null);   // nothing found by the player: the codex shows only its known likes

// ---------- small helpers ----------
const now = () => performance.now();
const prng = seed => { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const ri = (r, n) => Math.floor(r() * n), pick = (r, a) => a[ri(r, a.length)];
const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; };
const quant = (a, q) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const choose = (n, k) => { let v = 1; for (let i = 1; i <= k; i++) v = v * (n - k + i) / i; return Math.round(v); };
const pad = (v, n) => String(v).padStart(n);
function* combos(a, k, from = 0, cur = []) {
  if (cur.length === k) { yield cur.slice(); return; }
  for (let i = from; i <= a.length - (k - cur.length); i++) { cur.push(a[i]); yield* combos(a, k, i + 1, cur); cur.pop(); }
}

// ---------- what the lab offers ----------
const isSpice = D.isSpice, taste = D.tasteOf, price = D.getItemBasePrice;
const OPP = { h: 's', s: 'h', d: 'w', w: 'd', r: 'g', g: 'r' };
const foodIds = Object.keys(ITEMS).filter(id => !isSpice(id) && ITEMS[id].cat !== 'junk');   // "foods": no seasoning, no building material
const spiceIds = Object.keys(ITEMS).filter(id => isSpice(id));
const goldIds = foodIds.filter(id => ITEMS[id].tier >= 3);
const METHODS = Object.keys(LAB_METHODS), QM = 'quantum_cook';
const MT = Object.fromEntries(METHODS.map(m => [m, m === QM ? [] : [...LAB_METHODS[m].tex]]));   // letters a method gives (quantum: any liked one)
const PLAIN = METHODS.filter(m => m !== QM && m !== 'meld'), BONUS = METHODS.filter(m => m !== QM), FREE = METHODS.filter(m => LAB_METHODS[m].kind !== 'instant');
const info = {};   // L: liked textures; A: letters a method may give without harm (liked, or own with no liked opposite)
for (const id of foodIds) {
  const t = taste(id), L = [...t.tex], O = [...t.own];
  info[id] = { L, A: new Set([...L, ...O.filter(o => !L.includes(OPP[o]))]), core: [...t.flav].filter(f => f !== 'N').sort().join(''), likesN: t.flav.includes('N'), traits: t.traits };
}
const spInfo = spiceIds.map(id => ({ id, flav: taste(id).flav, tr: taste(id).traits, pol: ITEMS[id].pollution, tier: ITEMS[id].tier })).filter(s => s.flav);

// ---------- six() ----------
const DEF = { ratio: .95, pollution: 3, kinds: 3, tier: 3, ways: 1 }, LOOSE = { ratio: .90, pollution: 10 };
function ratioOf(it, air) {   // the ratio inside ediblePoints, without its .25 floor; 0 outside the edible range
  const { lo, hi } = D.labRange(it, air), h = Math.round(it.h / it.k);
  if (h < lo || h > hi) return 0;
  return 1 - Math.abs(h - ITEMS[it.id].ediblePeak) / (Math.max(10, (hi - lo) / 2) * 1.4);
}
// pot.steps lists the methods used (set by run() and by the player models).
function measure(pot, opt = DEF, ev = D.evaluateDish(pot)) {
  const out = { base: false, ratio: 0, pollution: ev.pollution, ways: new Set(pot.steps || []).size, stars: ev.edibleStars };
  if (ev.edibleStars !== 5 || pot.some(it => ITEMS[it.id].cat === 'junk')) return out;
  const foods = pot.filter(it => !isSpice(it.id));
  if (new Set(foods.filter(it => ITEMS[it.id].tier >= opt.tier).map(it => it.id)).size < opt.kinds) return out;
  const air = D.labAir(pot); let ratio = 1;
  for (const it of foods) {
    const t = taste(it.id), meets = D.labMeets(it.id, air);
    if (D.labRange(it, air).bad || ![...t.flav].every(f => meets[f]) || ![...t.tex].every(x => it.x[x] || t.own.includes(x))) return out;
    ratio = Math.min(ratio, ratioOf(it, air));
  }
  out.base = true; out.ratio = ratio; return out;
}
const six = (pot, opt = {}) => { const o = { ...DEF, ...opt }, m = measure(pot, o); return m.base && m.ratio >= o.ratio && m.pollution <= o.pollution && m.ways >= o.ways; };
const RATIOS = [.90, .95, .97], POLLS = [3, 6, 10], WAYS = [1, 3], CFG = [];
for (const w of WAYS) for (const p of POLLS) for (const r of RATIOS) CFG.push({ r, p, w });
const cfgAt = (r, p, w) => CFG.findIndex(c => c.r === r && c.p === p && c.w === w);
// ---------- constructive search ----------
const covers = {};   // flavour set -> cheapest seasoning sets (by pollution) that bring exactly it, with no trait that hurts
{ const ok = spInfo.filter(s => !/[mnp]/.test(s.tr) && s.pol <= 10);
  for (let k = 1; k <= 4; k++) for (const c of combos(ok, k)) { const f = [...new Set(c.map(s => s.flav).join(''))].sort().join(''); if (new Set(c.map(s => s.flav).join('')).size > 5) continue; (covers[f] ||= []).push({ ids: c.map(s => s.id), pol: c.reduce((n, s) => n + s.pol, 0) }); }
  for (const f in covers) covers[f] = covers[f].sort((a, b) => a.pol - b.pol || a.ids.length - b.ids.length).slice(0, 3); }
const CLEAN = ['z_void_nectar', 'z_pure_broth', 'z_saffron_oil', 'nectar_glaze', 'pure_sea_salt', 'z_lemon_juice'];
const allowed = (id, m) => MT[m].every(x => info[id].A.has(x));
// foods: ids. Returns, per config, the first recipe found.
function solve(foods, want, ms = 900) {
  const end = now() + ms, got = {}, flavs = new Set(foods.flatMap(id => [...taste(id).flav])), core = [...flavs].sort().join('');
  const dirty = foods.some(id => /[mn]/.test(taste(id).traits));
  const covs = [...(covers[core] || []), ...(core.includes('N') ? covers[core.replace('N', '')] || [] : [])];
  const privs = foods.map(id => [null, QM, ...FREE.filter(m => m !== QM && allowed(id, m))]);
  for (const cov of covs) for (const cl of dirty ? [null, ...CLEAN.map(c => [c]), ['z_void_nectar', 'z_pure_broth']] : [null]) for (const Q of [3, 4, 2, 5])
    for (const prep of [null, ...['purify_spin', 'quick_cure', 'freeze', 'deep_pickle'].filter(m => foods.every(id => allowed(id, m)))]) {
      const walk = (i, ps) => {
        if (i < foods.length) { for (const p of privs[i]) { if (walk(i + 1, [...ps, p])) return true; } return false; }
        if (now() > end) return true;
        const n = ps.filter(Boolean).length + Q + (cl ? 1 : 0) + (prep ? 1 : 0); if (n > LAB.maxSteps) return false;
        const its = foods.map(id => D.labItem(id)), steps = [];
        const extra = (cl || []).map(id => D.labItem(id));
        if (cl) { D.labApply([...its, ...extra], 'meld'); steps.push('meld'); }
        if (prep) { D.labApply(its, prep); steps.push(prep); }
        for (let q = 0; q < Q; q++) { D.labApply(its, QM); steps.push(QM); }
        its.forEach((it, j) => { if (ps[j]) { D.labApply([it], ps[j]); steps.push(ps[j]); } });
        // what each still needs
        const need = its.map((it, j) => ITEMS[it.id].ediblePeak * it.k - it.h), bare = need.filter((_, j) => !ps[j]);
        let S = Math.min(500 * Q, ...(bare.length ? [bare.reduce((a, b) => a + b, 0) / bare.length] : [Math.min(...need)]), ...need.filter((_, j) => ps[j]));
        S = Math.max(10 * Q, Math.round(S / 5) * 5);
        const heats = [S];
        for (let j = 0; j < its.length; j++) { let h = need[j] - S, m = LAB_METHODS[ps[j]]; D.labHeat(its[j], S);
          if (!ps[j]) { heats.push(0); continue; }
          if (m.kind === 'target_heat') { h = Math.max(10, Math.min(500, Math.round(h / 5) * 5)); } else h = Math.max(0, Math.round(h / (m.rate * .05))) * m.rate * .05;
          D.labHeat(its[j], h); heats.push(h); }
        const pot = [...its, ...extra, ...cov.ids.filter(id => !(cl || []).includes(id)).map(id => D.labItem(id))]; pot.steps = steps;
        const r = measure(pot, { ...DEF, kinds: Math.min(3, foods.length) });
        if (!r.base) return false;
        for (const c of want) if (!got[c.key] && r.ratio >= c.r && r.pollution <= c.p && r.ways >= c.w) got[c.key] = { foods, cov: cov.ids, cl, prep, Q, ps, heats, steps, ...r, worth: pot.reduce((s, it) => s + price(it.id), 0) };
        return want.every(c => got[c.key]);
      };
      if (walk(0, [])) return got;
    }
  return got;
}
const WANT = []; for (const w of [1, 3]) for (const p of [3, 5, 8]) for (const r of [.95]) WANT.push({ r, p, w, key: `w${w} p${p} r${r}` });
const byCore = k => { const g = {}; for (const id of goldIds) (g[info[id].core] ||= []).push(id); return Object.values(g).flatMap(a => [...combos(a, k)]); };
function sets() {
  for (const k of process.argv[3] ? [Number(process.argv[3])] : [3, 2, 4]) {
    const all = byCore(k), n = {}, res = [], t = now(); let done = 0;
    const [part, of] = (process.argv[4] || '0/1').split('/').map(Number), list = all.filter((_, i) => (k !== 4 || i % 6 === 0)).filter((_, i) => i % of === part);
    for (const f of list) { if (now() - t > 45000) break; done++; const g = solve(f, WANT); for (const x in g) n[x] = (n[x] || 0) + 1; res.push([f, g]); }
    console.log(`\n${k} gold+ foods: ${choose(goldIds.length, k)} sets, same flavours ${all.length}, tried ${done}${k === 4 ? ' (every 6th)' : ''}`);
    for (const w of WANT) if (w.r === .95) console.log('  ' + [.95].map(r => { const x = `w${w.w} p${w.p} r${r}`; return `${x}: ${pad(n[x] || 0, 4)}`; }).join('   '));
    if (k === 3) {
      const key = 'w3 p5 r0.95', good = res.map(([, g]) => g[key]).filter(Boolean), worth = good.map(g => g.worth);
      console.log('  used foods', new Set(good.flatMap(g => g.foods)).size, 'of', goldIds.length, '| worth min/median/max', quant(worth, 0), quant(worth, .5), quant(worth, 1));
      const per = {}; for (const g of good) { const c = [...taste(g.foods[0]).flav].sort().join(''); per[c] = (per[c] || 0) + 1; } console.log('  by flavours', per);
      for (const g of [good[0], good[Math.floor(good.length / 2)], good.at(-1)]) if (g) console.log('  e.g.', JSON.stringify(g));
      const never = res.filter(([, g]) => !g['w1 p8 r0.9']).map(([f]) => f.join('+')); console.log('  mean time', Math.round((now() - t) / done), 'ms a set'); console.log('  no recipe at all', never.length, never.slice(0, 6).join(' | '));
    }
  }
}
// ---------- players ----------
function players() {
  const r = prng(7);
  for (const [name, pool] of [['any food', foodIds], ['gold+ only', goldIds]]) {
    const N = 1500000, t = now(); let five = 0, six3 = 0, n = 0, cooked = 0;
    for (; n < N && now() - t < 11000; n++) {
      const foods = [...new Set(Array.from({ length: 1 + ri(r, 7) }, () => pick(r, pool)))], sp = Array.from({ length: ri(r, 4) }, () => pick(r, spiceIds));
      // all of six() needs three gold+ foods with the same liked flavours: anything else is a sure no
      if (n % 25 && (foods.filter(id => ITEMS[id].tier >= 3).length < 3 || new Set(foods.map(id => info[id].core)).size > 1)) continue;
      const counted = n % 25 === 0; const pot = [...foods, ...sp].map(id => D.labItem(id)); pot.steps = [];
      for (let k = 1 + ri(r, 5); k--;) { const m = pick(r, METHODS), M = LAB_METHODS[m], h = M.kind === 'target_heat' ? 10 + 5 * ri(r, 99) : M.kind === 'manual_heat' ? r() * 500 : 0; D.labApply(pot, m); pot.steps.push(m); if (h) for (const it of pot) D.labHeat(it, h); }
      const ev = D.evaluateDish(pot); if (counted) { cooked++; if (ev.edibleStars === 5) five++; } if (six(pot, { ratio: .95, pollution: 5, ways: 3 })) six3++;
    }
    console.log(`random, ${name}: ${n} dishes | 5 stars ${(five / cooked * 100).toFixed(2)}% (of ${cooked}) | 6 stars ${six3}`);
  }
  // With all matches: which share of the word 香熟 (and of 微熟..微焦) is close enough, per food; and how many single test dishes the best char takes.
  const near = {}, trials = {}, cost = {};
  for (const id of goldIds) {
    const it = D.labItem(id); for (const x of taste(id).tex) it.x[x] = 65;
    const air = { flav: Object.fromEntries([...taste(id).flav].map(f => [f, { good: 32, bad: 16 }])), smelly: [], numbing: [] }, L = ITEMS[id].charLimit, at = h => { it.h = h; return ratioOf(it, air); }, st = h => { it.h = h; return D.ediblePoints(it, air) >= 32.4 ? 5 : D.ediblePoints(it, air) / 7.2; };
    let hit = 0, five = 0; for (let k = 0; k < 400; k++) { const h = Math.round(L * (.42 + .26 * (k + .5) / 400)); if (at(h) >= .95) hit++; if (st(h) === 5) five++; }
    near[id] = [hit / 400, five / 400];
    // researcher: tries places on the bar, middle first, until 5 stars show; then halves both edges until the middle is sure enough (within 2% of the bar)
    let n = 0, lo = 0, hi = L, seen = null; const grid = [.5, .38, .62, .28, .74, .2, .44, .56, .33, .68, .24, .8, .15, .1];
    const misses = []; for (const g of grid) { n++; if (st(Math.round(g * L)) === 5) { seen = g * L; break; } misses.push(g * L); }
    if (seen === null) { trials[id] = 99; continue; }
    lo = Math.max(0, ...misses.filter(x => x < seen)); hi = Math.min(L, ...misses.filter(x => x > seen)); let a = seen, b = seen;
    while (Math.max(a - lo, hi - b) > .03 * L) { if (a - lo > hi - b) { const m = Math.round((lo + a) / 2); n++; if (st(m) === 5) a = m; else lo = m; } else { const m = Math.round((hi + b) / 2); n++; if (st(m) === 5) b = m; else hi = m; } }
    trials[id] = n; cost[id] = at(Math.round((a + lo + b + hi) / 4)) >= .95;
  }
  const tv = Object.values(trials); console.log(`researcher: single test dishes per food: median ${quant(tv, .5)}, p90 ${quant(tv, .9)}, max ${quant(tv, 1)} | aims good enough ${Object.values(cost).filter(Boolean).length}/${goldIds.length}`);
  console.log(`share of 香熟 good enough: six ${(Object.values(near).reduce((s, x) => s + x[0], 0) / goldIds.length * 100).toFixed(1)}%, five ${(Object.values(near).reduce((s, x) => s + x[1], 0) / goldIds.length * 100).toFixed(1)}%`);
  // Codex: three gold+ foods whose shown flavours are the same, all shown flavours in, quantum steps for the textures, each heated somewhere in 香熟.
  let n = 0, p6 = 0, same = 0, pg = 0, p6k = 0;
  const kf = Object.fromEntries(goldIds.map(id => [id, [...D.knownTaste(id).flav].sort().join('')])), full = id => [...taste(id).flav].sort().join('');
  for (const c of combos(goldIds, 3)) { if (kf[c[0]] !== kf[c[1]] || kf[c[0]] !== kf[c[2]]) continue; n++; const like = c.every(id => full(id) === full(c[0])); const heat = c.reduce((a, id) => a * near[id][0], 1);
    if (like) { same++; const unknown = 7 - kf[c[0]].length, miss = full(c[0]).length - kf[c[0]].length; pg += miss ? 1 / choose(unknown, miss) : 1; p6 += (miss ? 1 / choose(unknown, miss) : 1) * heat; p6k += heat; } }
  console.log(`codex: ${n} sets look alike in the codex, ${same} really are | chance of 6 stars per dish with a guessed flavour ${(p6 / n * 100).toFixed(3)}% = 1 in ${Math.round(n / p6)}; if the hidden flavours are known but not the char ${(p6k / same * 100).toFixed(2)}%`);
}
const what = process.argv[2]; if (what !== 'players') sets(); if (what !== 'sets') players();
