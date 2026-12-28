// Run from the game root: node tests/diner-name.cjs
// The name of the diner: what may be typed, what is shown of others, and how it travels inside the name of the owner.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const c = vm.createContext({ console }); c.window = c;
for (const f of ['data', 'items-extra', 'recipes-ur', 'adventure', 'honors', 'boards']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
const N = c.RIFT_DATA.DINER_NAME, why = t => N.check(t).why || 'ok';
for (const good of ['星尘小馆', '老王记深夜烧烤店', "Dick's Diner No. 7", '老妈的厨房', '你妈妈的味道', 'Scunthorpe Grill', '六四烧烤', 'ラーメン屋', '포차', 'Кафе 24', '🍜 面馆', '❤️ 小店', '一二三四五六七八九', 'abcdefghijklmnopqr', 'Café Zoë', 'Essex Grill']) {
  assert.equal(why(good), 'ok', good); assert.equal(N.read(good), good);
}
assert.equal(N.check('').name, '', 'an empty name takes the sign down'); assert.equal(N.check('   ').name, ''); assert.equal(N.check('  星尘   小馆 ').name, '星尘 小馆');
for (const long of ['一二三四五六七八九十', 'abcdefghijklmnopqrs', '🍜'.repeat(10)]) { assert.equal(why(long), 'long', long); assert.equal(N.read(long), ''); }
for (const odd of ['<b>x</b>', 'a\u202eb', '小\u200b馆', '\u3164', 'a"b', 'Z\u0335\u0321\u031bx', 'a`${1}']) { assert.equal(why(odd), 'odd', odd); const { name } = N.check(odd); assert(!/[<>"`$\u200b\u202e\u3164\p{M}]/u.test(name)); }
for (const rude of ['傻逼餐厅', '傻 逼', 'F u c k', 'fuck1ng good', 'sh1t', 'n1gger', 'ＦＵＣＫ', '官方客服', 'GM', '加微信 abc', 'www.abc.com']) { assert.equal(why(rude), 'rude', rude); assert.equal(N.read(rude), ''); }
for (const x of [null, undefined, 5, {}, []]) assert.equal(N.read(x), '');
// In one line with the owner. The rules on the server take 40 characters, and no field they do not know.
const rules = fs.readFileSync('firestore.rules', 'utf8'); assert(/match \/ranks[^]*?data\.name\.size\(\) <= 40/.test(rules) && /match \/duels[^]*?data\.name\.size\(\) <= 40/.test(rules));
const row = N.seal({ uid: 'u', name: '店'.repeat(20), diner: 'abcdefghijklmnopqr', fame: 3 }); assert(row.name.length <= 40 && !('diner' in row) && row.fame === 3);
const back = N.open(row.name); assert.equal(back.name, '店'.repeat(20)); assert.equal(back.diner, 'abcdefghijklmnopqr');
assert.equal(N.seal({ name: '小猫\n假店', diner: '' }).name, '小猫 假店', 'an owner cannot forge a diner by a line break');
assert.equal(N.open('老玩家').name, '老玩家'); assert.equal(N.open('老玩家').diner, ''); assert.equal(N.open('x\n傻逼').diner, ''); assert.equal(N.open(undefined).name, '');
const read = c.RIFT_BOARDS.read({ uid: 'u', name: '小猫\n星尘小馆', fame: 5 }, 400); assert.equal(read.name, '小猫'); assert.equal(read.diner, '星尘小馆');
// Everything that is written to the boards, the week and the door goes through seal.
for (const [f, text] of [['boards.js', 'put(D.DINER_NAME.seal('], ['events.js', '...D.DINER_NAME.seal(boards.me())'], ['duel.js', 'D.DINER_NAME.seal(w).name']]) assert(fs.readFileSync(f, 'utf8').includes(text), f);
console.log('Diner name passed');
