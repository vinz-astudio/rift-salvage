// Run from the game root: node tests/furniture-values.cjs
// Nobody has to furnish with one piece: every high value has at least two looks,
// and no piece is worth less than it was before v14.10. That mixed stoves share the orders is checked in tests/scene.cjs.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const c = vm.createContext({ window: {}, console, document: {} });
for (const f of ['data', 'items-extra', 'recipes-ur']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c);
const { FURNITURE: all, OUTDOOR_ITEMS, FRONT_STYLES, WALL_ITEMS, WALL_BASES, WALL_PAPERS, WALL_COLORS, FLOOR_STYLES } = c.window.RIFT_DATA, of = cat => all.filter(f => f.cat === cat), stoves = of('stove');
const looks = (list, key, name) => { const top = Math.max(...list.map(f => f[key] || 0)), n = list.filter(f => !f.rare && f[key] === top).length; assert(n >= 2, `${name}: only ${n} look with the highest ${key} (${top})`); };
for (const key of ['patienceBonus']) looks(of('table'), key, 'tables');
for (const key of ['patienceBonus', 'speedBonus', 'repBonus']) looks(of('decor'), key, 'decor');
looks([...OUTDOOR_ITEMS, ...all.filter(f => f.outdoor)], 'lure', 'outside');
for (const m of new Set(stoves.flatMap(f => f.methods))) looks(stoves.filter(f => f.methods.includes(m)), 'speedBonus', 'stoves for ' + m);
// Tables of one level of patience: same worth, different leanings.
const worth = f => Math.round(f.patienceBonus * 100 + f.speedBonus * 200 + f.repBonus * 2), levels = {};
for (const f of of('table')) if (f.patienceBonus) (levels[f.patienceBonus] ||= []).push(f);
for (const [p, list] of Object.entries(levels)) {
  assert(list.length >= 3, 'tables of patience ' + p);
  assert(Math.max(...list.map(worth)) - Math.min(...list.map(worth)) <= 2, 'worth of tables at ' + p);
  assert.equal(new Set(list.map(f => f.speedBonus + '|' + f.repBonus)).size, list.length, 'every table at ' + p + ' has its own trait');
}
// Fronts: two for every level, and none lures less than before. Walls, floors and wall decor stay free of values.
for (const s of FRONT_STYLES.filter(s => s.lure)) assert.equal(FRONT_STYLES.filter(x => x.lure === s.lure).length, 2, 'fronts at ' + s.lure);
for (const [id, lure] of Object.entries({ arch: .06, wide: .10, neon: .16, rift: .24 })) assert(FRONT_STYLES.find(s => s.id === id).lure >= lure, id + ' lost value');
for (const x of [...WALL_BASES, ...WALL_PAPERS, ...WALL_COLORS, ...FLOOR_STYLES]) for (const key of ['patienceBonus', 'speedBonus', 'repBonus', 'lure', 'darkLure', 'darkDrain']) assert(!x[key], x.id + ' is for looks only');
for (const x of WALL_ITEMS) for (const key of ['patienceBonus', 'speedBonus', 'repBonus', 'lure']) assert(!x[key], x.id + ' has no regular diner stat');
// The values of v14.08: patience, speed, reputation, outside.
const was = { f_crate_table: [4, 0, 0], f_iron_booth: [8, 0, 1], f_velvet_booth: [14, 0, 2], f_barrel_stove: [0, 8, 0], f_gas_range: [0, 16, 0], f_reactor_oven: [0, 25, 1], f_neon_sign: [5, 0, 1, 9], f_shroom_lamp: [7, 0, 1, 6],
  f_potted_moss: [6, 0, 0, 5], f_rust_cat: [4, 0, 2, 8], f_jukebox: [12, 0, 2], f_water_fountain: [10, 0, 1], f_fridge_display: [6, 6, 1], f_aquarium: [14, 0, 2], f_trophy_shelf: [5, 0, 3], f_holo_menu: [8, 5, 2, 12], f_carpet_rug: [8, 0, 1],
  f_coffee: [6, 0, 1], f_cactus: [6, 0, 0, 5], f_spool: [6, 0, 0], f_hood: [11, 0, 1], f_vending: [11, 0, 1], f_arcade: [13, 0, 2], f_bookshelf: [9, 0, 0], f_fan: [7, 0, 0], f_heater: [7, 0, 0, 6], f_robot: [6, 0, 2, 10], f_tireflower: [6, 0, 0, 5],
  f_kiln: [0, 20, 0], f_lampjar: [7, 0, 1, 7], f_bench: [11, 0, 0], f_piano: [15, 0, 2], f_tyre: [5, 0, 0], f_roadsign: [7, 0, 0], f_manhole: [10, 0, 0], f_mosaic: [13, 0, 1], f_grill: [0, 12, 0], f_steamer: [0, 18, 0], f_wok: [0, 20, 0],
  f_fryer: [0, 22, 0], f_solar: [0, 23, 0], f_pulse: [0, 25, 1], f_starglobe: [15, 0, 3], f_sakura: [12, 0, 3, 10] };
for (const [id, old] of Object.entries(was)) {
  const f = all.find(x => x.id === id), now = [f.patienceBonus * 100, f.speedBonus * 100, f.repBonus, (f.lure || 0) * 100];
  old.forEach((n, i) => assert(now[i] >= n - 1e-6, id + ' lost value'));
}
// Text and numbers agree.
for (const f of all.filter(f => f.id !== 'f_counter')) for (const [n, unit] of [[f.patienceBonus, '耐心消耗 -'], [f.speedBonus, '+'], [f.lure, '招客 +'], [f.darkLure, '暗黑客 +'], [f.darkDrain, '耐心消耗 +']]) if (n) assert(f.bonusText.includes(unit + Math.round(n * 100) + '%'), f.id + ': ' + f.bonusText);
for (const o of OUTDOOR_ITEMS) for (const [n, unit] of [[o.darkLure, '暗黑客 +'], [o.darkDrain, '耐心消耗 +']]) if (n) assert(o.desc.includes(unit + Math.round(n * 100) + '%'), o.id + ': ' + o.desc);
console.log('Furniture values: a choice at every top value, nothing worth less than before');
