// Exploring by radar (src/app/32-radar.js): clues fit their line and never belong to two kinds, and 想找 decides the main kind.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const src = fs.readFileSync('src/app/32-radar.js', 'utf8').replace(/\r\n/g, '\n');
const cut = (from, to) => src.slice(src.indexOf(from), src.indexOf(to));
const box = { _t: s => s, state: {}, radarSet: {}, RADAR_BONUS: 40, sceneIcons: { meat: 1, sea: 1, plant: 1, season: 1, junk: 1 }, Math };
vm.runInNewContext(cut('  const ECHOES = {', '  let radarArt') + cut('  function radarSignal()', '  const radarScanText') + 'this.ECHOES = ECHOES; this.radarSignal = radarSignal;', box);
const seen = new Map();
for (const [kind, e] of Object.entries(box.ECHOES)) for (const say of e.says) {
  assert([...say].length <= 12, say + ' is too long for the set');
  assert(!seen.has(say), say + ' belongs to ' + seen.get(say) + ' and ' + kind);
  seen.set(say, kind);
}
for (const kind of [...Object.keys(box.sceneIcons), 'ruin', 'merchant', 'chest', 'fight']) assert(box.ECHOES[kind]?.wave && box.ECHOES[kind].color, kind + ' has an echo');
assert.equal(new Set(Object.values(box.ECHOES).map(e => e.color)).size, Object.keys(box.ECHOES).length, 'one colour for each kind');
for (const want of ['', ...Object.keys(box.sceneIcons)]) for (let i = 0; i < 40; i++) {
  box.radarSet.want = want;
  const { cats } = box.radarSignal();
  assert(cats[0] !== cats[1] && cats.every(c => c in box.sceneIcons));
  if (want) assert.equal(cats[0], want);
}
for (const kind of ['chest', 'ruin']) assert(cut('  const FINDS = {', '  function showFound').includes(kind + ': {'), kind + ' is shown before it begins');
console.log('Radar passed:', seen.size, 'clues');
