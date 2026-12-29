// Run from the game root: node tests/front.cjs
// Street pieces stay outside the shop when it grows, and pieces an older version left inside move back out.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const elements = {};
const get = id => elements[id] ??= {
  classList: { contains: () => false, toggle: noop, add: noop, remove: noop },
  style: {}, dataset: {}, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop
};
const c = vm.createContext({
  window: { addEventListener: noop }, navigator: { userAgent: '' },
  document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null },
  localStorage: { getItem: noop, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  requestAnimationFrame: noop, cancelAnimationFrame: noop, performance, console
});
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    globalThis.game = { get state() { return state; }, D, moveFrontOut, rescueFrontItems, outdoorTiles };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const g = c.game, st = g.state, D = g.D;
const onStrip = n => g.outdoorTiles().some(t => t.x === n.x && t.y === n.y);
const inside = n => n.x < D.FLOORS[st.floor].cols && n.y < D.FLOORS[st.floor].rows;
const furnOut = D.FURNITURE.find(f => f.outdoor), item = D.OUTDOOR_ITEMS[0];
assert(furnOut && item, 'the data has street pieces');

// 4 × 3 → 5 × 3 → 5 × 4: pieces on the right strip, the front strip and the corner.
st.floor = 0; st.front.doorSide = 'R'; st.front.door = 0.5; st.furnitureInv = {};
st.front.items = [{ uid: 1, id: item.id, x: 4, y: 0 }, { uid: 2, id: furnOut.id, x: 1, y: 3 }, { uid: 3, id: item.id, x: 4, y: 3 }];
assert(st.front.items.every(onStrip), 'the test pieces start on the street');
for (const step of [1, 2]) {
  const from = D.FLOORS[st.floor]; st.floor = step; g.moveFrontOut(st, from, D.FLOORS[step]);
  assert.equal(st.front.items.length, 3, 'no piece is lost');
  assert(st.front.items.every(n => onStrip(n) && !inside(n)), 'every piece is still on the street after growing to ' + JSON.stringify(D.FLOORS[step]));
}
assert.equal(JSON.stringify(st.front.items.map(n => [n.x, n.y])), JSON.stringify([[5, 0], [1, 4], [5, 4]]), 'pieces keep their place along the edge');

// A save where an earlier expansion left pieces inside the shop.
st.floor = 4; // 6 × 5
st.front.items = [{ uid: 4, id: item.id, x: 5, y: 1 }, { uid: 5, id: furnOut.id, x: 2, y: 4 }, { uid: 6, id: item.id, x: 6, y: 4 }];
g.rescueFrontItems(st);
assert(st.front.items.every(n => onStrip(n) && !inside(n)), 'stuck pieces move back to the street');
assert.equal(JSON.stringify(st.front.items.map(n => [n.x, n.y])), JSON.stringify([[6, 1], [2, 5], [6, 4]]));
console.log('front: street pieces stay outside when the shop grows');
