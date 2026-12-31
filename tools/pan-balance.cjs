const fs = require('node:fs'), vm = require('node:vm');
const ctx = vm.createContext({ window: {} });
vm.runInContext('let seed=1420; Math.random=()=> (seed=seed*16807%2147483647)/2147483647', ctx);
vm.runInContext(fs.readFileSync('data.js', 'utf8'), ctx);
const D = ctx.window.RIFT_DATA;
const statKeys = ['dmg', 'petDmg', 'crit', 'comboDmg', 'arc', 'multi', 'guard', 'lives'];
const rows = Array.from({ length: 50000 }, (_, i) => D.rollRandomEquip(5, 1 + i % 5, 1 + i % 5));
const p95 = {};
for (const key of statKeys) {
  const values = rows.map(x => x[key]).filter(Boolean).sort((a, b) => a - b);
  p95[key] = values[Math.floor(values.length * .95)];
  console.log(key, values.length, 'median', values[Math.floor(values.length / 2)], 'p95', p95[key]);
}
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const prev = vm.createContext({ window: {} });
for (const f of ['data.js', 'adventure.js']) vm.runInContext(execFileSync('git', ['show', '37492c5:' + f], { encoding: 'utf8', maxBuffer: 8000000 }), prev);
vm.runInContext(fs.readFileSync('adventure.js', 'utf8'), ctx);
const A = ctx.window.RIFT_ADVENTURE, B = prev.window.RIFT_ADVENTURE;
const save = JSON.parse(fs.readFileSync('tests/saves/v14.20.json', 'utf8')).adv, next = A.normalize(save);
function play(game, loadout, weapon, level, roll, traits) {
  const b = game.battle(1e7, [], { weapon }, loadout.equip, loadout.equipBag, level, traits);
  b.rng = () => roll;
  for (let i = 0; i < 10; i++) b.press(true, false);
  return 1e7 - b.hp;
}
let comparisons = 0;
for (const level of [1, 10, 30, 50]) for (let weapon = 0; weapon <= 5; weapon++) for (let j = 0; j < 100; j++) {
  const roll = (j + .5) / 100;
  assert.equal(play(B, save, weapon, level, roll), play(A, next, weapon, level, roll));
  comparisons++;
}
console.log('old vs migrated identical:', comparisons);
function average(game, loadout, traits) {
  let total = 0;
  for (let j = 0; j < 100; j++) total += play(game, loadout, 0, 1, (j + .5) / 100, traits);
  return total / 100;
}
console.log('10 regular hits: old', average(B, save), 'migrated', average(A, next), '3-slot p95(dmg+crit+comboDmg)', average(A, next, [{ key: 'dmg', value: p95.dmg }, { key: 'crit', value: p95.crit }, { key: 'comboDmg', value: p95.comboDmg }]));
