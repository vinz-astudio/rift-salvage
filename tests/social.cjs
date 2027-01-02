// Run from the game root: node tests/social.cjs
// Two players on one fake server: stroll, order, learn, review, friends and the mailbox.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const same = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg);   // values cross the vm boundary

const html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8'), css = fs.readFileSync('styles.css', 'utf8');
const topBar = html.slice(html.indexOf('id="topBar"'), html.indexOf('</header>'));
assert(topBar.includes('id="btnMail"') && topBar.includes('id="btnAccount"') && topBar.indexOf('id="btnMail"') < topBar.indexOf('id="btnAccount"'), 'btnMail sits in topBar next to btnAccount');
const wrap = html.slice(html.indexOf('rest-canvas-wrap'), html.indexOf('live-ticker'));
for (const id of ['socialDock', 'btnStroll', 'btnFriends', 'visitBar', 'btnFeedback']) assert(wrap.includes(`id="${id}"`), id + ' sits on the live view');
assert(!wrap.includes('id="btnMail"'), 'btnMail is not inside rest-canvas-wrap');
assert(html.indexOf('app.js?v=') < html.indexOf('social.js?v='), 'social.js runs after app.js');
assert(/'\.\/social\.js\?v=[\d.]+'/.test(sw) && sw.includes("'./art/social-icons.png'"), 'social.js and social-icons.png are cached offline');
assert(css.includes('./art/social-icons.png') && /\.social-dock\{[^}]*left:[^}]*bottom:/.test(css), 'social icons sprite and bottom-left dock');
const rules = fs.readFileSync('firestore.rules', 'utf8');
for (const path of ['match /saves/{uid}', 'match /shops/{uid}', 'match /inbox/{uid}/msgs/{id}', 'match /notices/{id}', 'match /feedback/{id}']) assert(rules.includes(path), 'rules cover ' + path);
assert(rules.includes("zU01NKs48odfReB31ONZ9d8Xytn2") && rules.includes("image.size() <= 260000"), 'feedback rule restricts read to GM UID and caps image size');

const server = { shops: {}, inbox: {}, notices: [], feedback: [] };
let msgNo = 0, clock = 1.8e12;
function player(uid, name) {
  const els = {}, on = {};
  const el = id => els[id] ??= {
    id, hidden: false, innerHTML: '', textContent: '', value: '', dataset: {},
    classList: { s: new Set(), add(k) { this.s.add(k); }, remove(k) { this.s.delete(k); }, toggle(k, on) { on ?? !this.s.has(k) ? this.s.add(k) : this.s.delete(k); }, contains(k) { return this.s.has(k); } }
  };
  const ctx = vm.createContext({
    console, Date: class extends Date { static now() { return clock; } },
    window: { addEventListener: (k, f) => { on[k] = f; } }, navigator: {}, CSS: { escape: s => s }, confirm: () => true,
    document: { getElementById: el, querySelector: () => null, querySelectorAll: () => [], hidden: false },
    setTimeout: () => 0, clearTimeout: noop, setInterval: noop
  });
  ctx.globalThis = ctx;
  for (const f of ['data', 'items-extra', 'recipes-ur', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), ctx, { filename: f + '.js' });
  const D = ctx.window.RIFT_DATA;
  const state = {
    gold: 1000, rep: 50, floor: 2, posts: { boss: null, chef: null, waiter: null }, staff: [{ uid: 9, role: 'chef', onDuty: true, spriteId: 6, name: 'x', wage: 99 }],
    layout: [{ uid: 1, id: 'f_counter', x: 3, y: 0, rot: 0 }, { uid: 2, id: 'f_scrap_table', x: 0, y: 2 }, { uid: 3, id: 'f_not_real', x: 1, y: 1 }, { uid: 4, id: 'f_scrap_table', x: 30, y: 1 }],
    walls: { base: 'brick', paper: 'evil', color: 'teal', owned: ['brick'], inv: {}, items: [{ id: 'w_window', side: 'R', slot: 2 }, { id: 'w_bad', side: 'L', slot: 0 }] },
    front: { door: .5, style: 1, styleId: 'arch', color: '#6658ac', ownedStyles: ['wood', 'arch'], inv: { o_menu: 2 }, items: [{ uid: 5, id: 'o_menu', x: 5, y: 1 }] },
    dishes: [{ id: 11, name: '辐射鱼汤', steps: 3, reqLevel: 1, utensils: ['原始火把', '假工具'], methods: ['flame', 'nope'], materials: { rad_fish: 6, acid_rain: 1 }, edibleStars: 3, darkStars: 0 },
      { id: 12, name: '下架菜', steps: 1, materials: { rad_fish: 1 }, edibleStars: 1 }],
    menu: { 11: { active: true, price: 120 }, 12: { active: false, price: 10 } }
  };
  const log = { saves: 0, scene: undefined, toasts: [] };
  ctx.window.RIFT_GAME = {
    D, COIN: '¤', toast: t => log.toasts.push(t), cue: noop, state, mainMode: 'rest', editMode: false,
    account: () => ({ nickname: name }), activeDishes: () => state.dishes.filter(d => state.menu[d.id]?.active),
    save: () => log.saves++, hud: noop, toRest: noop, pageTop: noop, starCorner: r => `[${r.edibleStars}|${r.darkStars}]`, codexBook: () => ({ got: 300, total: 460 }), visit: s => { log.scene = s; }
  };
  ctx.window.RiftCloud = { user: { uid }, social: {
    randomShops: async () => Object.values(server.shops),
    shopByCode: async (code, fits) => Object.entries(server.shops).map(([id, s]) => ({ id, ...s })).find(s => s.code === code && fits(s)) || null,
    shop: async id => server.shops[id] || null,
    send: async (to, msg) => { (server.inbox[to] ??= []).push({ id: 'msg' + (++msgNo), ...msg, from: uid, at: clock }); },
    inbox: async () => [...(server.inbox[uid] || [])],
    dropInbox: async ids => { server.inbox[uid] = (server.inbox[uid] || []).filter(m => !ids.includes(m.id)); },
    notices: async () => server.notices
  }, feedback: {
    send: async entry => { const id = 'fb' + (++msgNo); server.feedback.unshift({ id, ...entry, from: uid, status: 'new', at: clock }); return { id }; },
    list: async () => [...server.feedback],
    mark: async (id, status) => { const f = server.feedback.find(x => x.id === id); if (f) f.status = status; }
  } };
  Object.assign(ctx.window.RIFT_GAME, { touch: () => { log.touched = true; }, synced: false });
  vm.runInContext(fs.readFileSync('visit.js', 'utf8'), ctx, { filename: 'visit.js' });
  vm.runInContext(fs.readFileSync('social.js', 'utf8'), ctx, { filename: 'social.js' });
  const api = ctx.window.RIFT_SOCIAL;
  return { uid, state, log, el, api, on, F: ctx.window.RIFT_FUN, game: ctx.window.RIFT_GAME, T: api._test, D, publish() { server.shops[uid] = { ...api.card(), uid, at: clock }; } };
}
const flush = () => new Promise(r => setTimeout(r, 0));

(async () => {
  const a = player('uid-alice-0001', '阿丽'), b = player('uid-bob-0002', '老鲍');

  // IDs: 8 characters, the same every time, different per player.
  const code = a.T.codeOf(a.uid);
  assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/); assert.equal(code, a.T.codeOf(a.uid)); assert.notEqual(code, b.T.codeOf(b.uid));

  // The public card carries the diner and the menu; unknown or out-of-room pieces are dropped.
  b.publish(); a.publish();
  const card = server.shops[b.uid];
  assert.equal(card.code, b.T.codeOf(b.uid)); assert.equal(card.name, '老鲍'); assert.equal(typeof card.cardJson, 'string');
  assert(!card.cardJson.includes('wage') && !card.cardJson.includes('ownedStyles'), 'no private details in the card');
  const shop = a.T.readShop(card);
  same(shop.layout.map(n => n.id), ['f_counter', 'f_scrap_table']);
  assert.equal(shop.walls.base, 'brick'); assert.equal(shop.walls.paper, 'none'); assert.equal(shop.walls.items.length, 1);
  assert.equal(shop.front.styleId, 'arch'); assert.equal(shop.front.items.length, 1);
  assert.equal(shop.menu.length, 1); assert.equal(shop.menu[0].price, 120); same(shop.menu[0].recipe.methods, ['flame']); same(shop.menu[0].recipe.utensils, ['原始火把']);
  { const look = JSON.parse(card.cardJson), style = b.D.FLOOR_STYLES.at(-1).id, seen = a.T.readShop({ ...card, uid: b.uid, cardJson: JSON.stringify({ ...look, floorStyle: style, bossSprite: 3 }) }); assert.equal(seen.floorStyle, style, 'visitors see the chosen floor'); assert.equal(seen.bossSprite, 3, 'and the chosen owner'); }
  assert.equal(a.T.readShop({ ...card, uid: b.uid, code: 'ABCD2345' }).code, a.T.codeOf(b.uid), 'an ID follows from the account, not from what the card says');
  assert.equal(a.T.readShop({ ...card, cardJson: JSON.stringify({ layout: [] }) }), null, 'a diner needs its counter');
  assert.equal(a.T.readShop({ ...card, cardJson: '{oops' }), null);
  assert.equal(a.T.readRecipe({ materials: { not_an_item: 1 } }), null);
  // How each food was cooked travels with the recipe. Entries of food that is not in it are dropped, numbers are kept in range.
  { const id = 'rust_potato', r = a.T.readRecipe({ id: 1, name: 'x', materials: { [id]: 1 }, methods: ['flame'], cooked: [{ id, s: [0, 99], c: 500 }, { id: 'nope', s: [0], c: 1 }, null] }); same(r.cooked, [{ id, s: [0, 31], c: 100 }]); }
  // The sixth star belongs to the five ultra-rare dishes of the collection: a card cannot give it to any other dish.
  { const mats = { rust_potato: 1 }, stars = r => a.T.readRecipe({ materials: mats, ...r }).edibleStars;
    assert.equal(stars({ id: 'ur_cake', isUR: true, edibleStars: 6 }), 6); assert.equal(stars({ id: 'ur_cake', isUR: true, edibleStars: 9 }), 6);
    assert.equal(stars({ id: 'ur_01', isUR: true, edibleStars: 6 }), 5); assert.equal(stars({ id: 'mine', edibleStars: 6 }), 5); assert.equal(stars({ id: 'ur_cake', edibleStars: 6 }), 5); }

  // Strolling finds other players only, and the live view shows their diner.
  await a.T.stroll();
  assert.equal(a.T.visiting.uid, b.uid); assert.equal(a.log.scene.layout.length, 2); assert.equal(a.log.scene.floor.cols, a.D.FLOORS[2].cols);
  assert.equal(a.el('socialDock').hidden, true, 'stroll keys give way to the visit bar'); assert.equal(a.el('visitBar').hidden, false);
  assert(a.el('visitBar').innerHTML.includes('老鲍') && a.el('visitBar').innerHTML.includes('加好友'));

  // A walk along the street: everybody else once in some order before anybody twice, however many there are.
  { const kept = server.shops; server.shops = { ...kept }; for (let i = 0; i < 9; i++) server.shops['uid-more-' + i] = { ...card, uid: 'uid-more-' + i };
    const met = []; for (let i = 0; i < 9; i++) { await a.T.stroll(); met.push(a.T.visiting.uid); } assert.equal(new Set(met).size, 9); assert(!met.includes(a.uid) && !met.includes(b.uid));
    await a.T.stroll(); const last = met.at(-1); assert.notEqual(a.T.visiting.uid, last); server.shops = kept; for (let i = 0; i < 12 && a.T.visiting.uid !== b.uid; i++) await a.T.stroll(); assert.equal(a.T.visiting.uid, b.uid); }

  // Ordering pays the owner through the inbox; the money arrives when the owner checks mail.
  const dish = a.T.visiting.menu[0];
  a.el('visitOrder').onclick(); assert(a.el('socialBody').innerHTML.includes('辐射鱼汤'), 'the menu window lists their dishes');
  assert(a.el('socialBody').innerHTML.includes('class="plate-zoom" data-zoom-plate="0"'), 'their dish pictures open large');
  await Promise.all([a.T.order(dish), a.T.order(dish)]); assert.equal(server.inbox[b.uid].length, 1, 'a double tap orders once');
  for (let n = 1; n <= 2; n++) await a.T.order(dish);
  for (let n = 1; n <= 4; n++) assert.equal(a.T.learnChance(n), 0);
  assert.equal(a.state.gold, 1000 - 3 * 120); assert.equal(a.T.S().tastes[b.uid + ':11'], 3); assert.equal(a.state.dishes.length, 2, 'nothing learned before the fifth order');
  same([...a.log.scene.seats, ...a.log.scene.guests].find(x => x?.me).orders?.map(d => d.name), Array(3).fill('辐射鱼汤'), 'we come in as a guest with our three orders');
  assert.equal(server.inbox[b.uid].length, 3);
  b.T.receive(server.inbox[b.uid]);
  assert.equal(b.state.gold, 1000 + 3 * 120); assert.equal(b.T.unread('player'), 3);
  b.T.receive(server.inbox[b.uid]); assert.equal(b.state.gold, 1000 + 3 * 120, 'each payment counts once');
  server.inbox[b.uid] = [];

  // Mail waits until it is settled which progress goes on, and leaves the server only once the account copy holds it.
  {
    const c = player('uid-carol-0003', '小卡');
    server.inbox[c.uid] = [{ id: 'keep1', type: 'order', from: a.uid, fromName: 'x', dish: '辐射鱼汤', amount: 100, at: clock }];
    c.on['rift-cloud-change'](); await flush(); assert.equal(c.state.gold, 1000, 'not read while the save is open to question');
    c.game.synced = true; c.on['rift-save-synced']({ detail: { mail: [] } }); await flush();
    assert.equal(c.state.gold, 1100); assert(c.log.touched); assert.equal(server.inbox[c.uid].length, 1, 'still on the server');
    c.on['rift-save-synced']({ detail: { mail: ['keep1'] } }); await flush(); assert.equal(server.inbox[c.uid].length, 0); assert.equal(c.state.gold, 1100);
  }

  // Forged payments: no more than our own price, only for dishes we have, and a limited number per player and day.
  const forge = (from, dishName, amount, at = clock) => ({ id: 'msg' + (++msgNo), type: 'order', from, fromName: 'x', dish: dishName, amount, at });
  const top = 120, day = 86400000;
  const gain = list => { const had = b.state.gold; b.T.receive(list); return b.state.gold - had; };
  assert.equal(gain([forge('uid-evil', '辐射鱼汤', 99999)]), top, 'capped at the price on our menu');
  assert.equal(gain([forge('uid-evil', '没有这道菜', 99999), forge('uid-evil', '辐射鱼汤', -5)]), 0);
  assert.equal(gain(Array.from({ length: 60 }, () => forge('uid-evil', '辐射鱼汤', 10))), 2 * 10, 'three paid orders a day, one was already used');
  assert.equal(gain([forge('uid-evil', '辐射鱼汤', 10, clock + 9 * day)]), 0, 'a date in the future counts as today');
  assert.equal(gain([forge('uid-evil', '辐射鱼汤', 10, clock - 3 * day)]), 10, 'orders from days we were away still pay');
  assert.equal(gain(Array.from({ length: 60 }, (_, i) => forge('uid-evil', '辐射鱼汤', 10, clock - (90 + i) * day))), 3 * 10, 'very old dates share one day');
  b.T.S().polled = clock - 600000;
  assert.equal(gain(Array.from({ length: 9 }, (_, i) => forge('uid-mallory', '辐射鱼汤', 10, clock - i * day))), 3 * 10, 'old dates open no extra days once our mail was read');
  delete b.T.S().polled;
  { const rep = b.state.rep; b.state.rep = 10; assert.equal(gain([forge('uid-dora', '辐射鱼汤', 120)]), b.D.getMaxAcceptablePrice(10), 'low reputation lowers what is paid'); b.state.rep = rep; }
  assert.equal(gain([forge('uid-carol', '辐射鱼汤', 10)]), 10, 'other players are not affected');
  // The payer is stopped at the same number, before paying.
  const book = a.T.S().ordered, todayKey = b.uid + ':' + Math.floor((clock + 8 * 3600000) / day);
  assert.equal(book[todayKey], 3);
  { const gold = a.state.gold; await a.T.order(dish); assert.equal(a.state.gold, gold); assert.equal(server.inbox[b.uid].length, 0); assert(a.log.toasts.at(-1).includes('3')); }
  book[todayKey] = 0;
  // The price is checked again before paying: a dearer dish needs another look, a cheaper one costs less.
  { const seen = { ...dish, price: 100 }, gold = a.state.gold; await a.T.order(seen); assert.equal(a.state.gold, gold); assert.equal(server.inbox[b.uid].length, 0); assert(a.log.toasts.at(-1).includes('120')); }
  { const card = server.shops[b.uid]; b.state.menu[11].price = 90; b.publish(); const gold = a.state.gold; await a.T.order(dish); assert.equal(gold - a.state.gold, 90); assert.equal(server.inbox[b.uid][0].amount, 90);
    b.state.menu[11].price = 120; server.shops[b.uid] = card; server.inbox[b.uid] = []; }
  // A card that asks more than its reputation allows is read at the allowed price.
  assert.equal(a.T.readShop({ ...server.shops[b.uid], rep: 10 }).menu[0].price, b.D.getMaxAcceptablePrice(10));
  b.T.S().mail = b.T.S().mail.slice(-3);

  {
    const t = player('uid-taste-0099', '试吃'), shop = { uid: 'shop', name: 'test' };
    const recipe = t.D.UR_RECIPES[0], special = { id: recipe.id, recipe: { isUR: true } };
    t.T.S().tastes['shop:' + recipe.id] = 99;
    assert.equal(t.T.tryLearn(shop, special, .001), null);
    assert.equal(t.T.tryLearn(shop, special, 0).id, recipe.id);
    assert.equal(t.state.menu[recipe.id].active, false);
    t.T.S().tastes['other:' + recipe.id] = 99;
    assert.equal(t.T.tryLearn({ uid: 'other' }, special, 0), null);
    // Never taught in another diner: the five ultra-rare dishes and the two retired ones, however often they were ordered.
    for (const id of ['ur_cake', 'ur_03', 'ur_04', 'ur_30', 'ur_22', 'ur_25']) { t.T.S().tastes['shop:' + id] = 99; assert.equal(t.T.tryLearn(shop, { id, recipe: { isUR: true } }, 0), null, id); }
  }
  // From the fifth order of the same dish the recipe can be learned, once.
  assert.equal(a.T.learnChance(5), 0.05); assert(a.T.learnChance(6) > 0.05); assert.equal(a.T.learnChance(99), 0.15);
  // A dish with more stars takes longer: the average number of orders until it is learned.
  const orders = stars => { let left = 1, mean = 0; for (let n = 1; n < 3000; n++) { mean += left; left *= 1 - a.T.learnChance(n, stars); } return Math.round(mean); };
  same([0, 1, 2, 3, 4, 5, 6].map(orders), [14, 14, 28, 51, 79, 116, 116]);
  { const now = clock; clock = a.D.SOCIAL.learnSlowFrom - 1; same([1, 5].map(orders), [14, 14], 'the old rule until the week turns'); clock += 1; same([1, 5].map(orders), [14, 116]); clock = now; }
  a.T.S().tastes[b.uid + ':11'] = 5;
  const atFive = a.T.learnChance(5, dish.recipe.edibleStars);
  assert.equal(a.T.tryLearn(a.T.visiting, dish, atFive), null);
  const learned = a.T.tryLearn(a.T.visiting, dish, atFive / 2);
  assert.equal(learned.name, '辐射鱼汤'); assert.equal(learned.learnedFrom, '老鲍'); assert.notEqual(learned.id, 11);
  assert.equal(a.state.dishes[0], learned); assert.equal(a.state.menu[learned.id].active, true);
  assert.equal(a.T.tryLearn(a.T.visiting, dish, 0), null, 'learned only once'); assert.equal(a.T.unread('game'), 1);

  // A review after the order goes to the owner.
  a.state.gold = 200; await a.T.order(dish);
  assert.equal(a.state.gold, 80); assert(a.el('socialBody').innerHTML.includes('reviewText'));
  server.inbox[b.uid] = [];
  await a.T.sendReview('鱼汤很鲜，下次还来');
  assert.equal(server.inbox[b.uid][0].type, 'review');
  b.T.receive(server.inbox[b.uid]); server.inbox[b.uid] = [];
  const review = b.T.S().mail.find(x => x.kind === 'review');
  assert.equal(review.text, '鱼汤很鲜，下次还来'); assert.equal(review.tab, 'player');
  // Emoji arrive as they were sent, also alone, and the length limit never leaves half of one.
  assert(!a.el('socialBody').innerHTML.includes('data-emoji'), 'emoji only while writing a review');
  const ordered = { ...a.state.social.ordered }; a.state.social.ordered = {};          // a new day's orders for this part
  a.state.gold = 200; await a.T.order(dish);
  assert.equal(a.el('socialBody').innerHTML.split('data-emoji=').length - 1, 10);
  await a.T.sendReview('😋❤️'); b.T.receive(server.inbox[b.uid]); server.inbox[b.uid] = [];
  assert(b.T.S().mail.some(x => x.kind === 'review' && x.text === '😋❤️'));
  a.state.gold = 200; await a.T.order(dish); await a.T.sendReview('好'.repeat(79) + '😋');
  assert.equal(server.inbox[b.uid].find(m => m.type === 'review').text, '好'.repeat(79)); server.inbox[b.uid] = [];
  a.state.gold = 80; a.state.social.ordered = ordered;
  // Without the money nothing is ordered or sent.
  await a.T.order(dish); assert.equal(a.state.gold, 80); assert.equal(server.inbox[b.uid].length, 0);

  // Friends by ID: request, answer, and both sides keep the friendship.
  await a.T.requestFriend({ uid: b.uid, code: b.T.codeOf(b.uid), name: '老鲍' });
  same([...a.T.S().sent], [b.uid]);
  b.T.receive(server.inbox[b.uid]); server.inbox[b.uid] = [];
  assert.equal(b.T.S().requests.length, 1); assert.equal(b.el('friendBadge').hidden, false);
  b.T.answer(a.uid, true); await flush();
  assert.equal(b.T.S().friends[0].uid, a.uid); assert.equal(b.T.S().requests.length, 0);
  a.T.receive(server.inbox[a.uid]); server.inbox[a.uid] = [];
  assert.equal(a.T.S().friends[0].uid, b.uid); assert.equal(a.T.S().sent.length, 0);
  // Asking each other at the same time makes friends without waiting.
  const c = player('uid-cleo-0003', '小可');
  await c.T.requestFriend({ uid: a.uid, code, name: '阿丽' });
  await a.T.requestFriend({ uid: c.uid, code: c.T.codeOf(c.uid), name: '小可' });
  a.T.receive(server.inbox[a.uid]); server.inbox[a.uid] = []; await flush();
  assert(a.T.S().friends.some(f => f.uid === c.uid));
  c.T.receive(server.inbox[c.uid]); server.inbox[c.uid] = [];
  assert(c.T.S().friends.some(f => f.uid === a.uid));

  // Mailbox: three tabs, open one, open all, delete one, clear a tab; deleted notices stay deleted.
  const m = player('uid-mail-0004', '信');
  server.notices = [{ id: 'n1', title: '维护', text: '今晚维护', at: clock }, { id: 'n2', title: '活动', text: '周末双倍', at: clock }];
  m.el('btnMail').onclick(); await flush(); await flush();
  m.T.addMail('game', 'notice', '离店结算', '赚了 10');
  m.T.addMail('player', 'review', '评价', '好吃');
  assert.equal(m.T.unread('official'), 2); assert.equal(m.T.unread('game'), 1); assert.equal(m.T.unread(), 4);
  assert.equal(m.el('mailBadge').textContent, 4);
  m.T.openAll('official'); assert.equal(m.T.unread('official'), 0); assert.equal(m.T.unread(), 2);
  const n1 = m.T.S().mail.find(x => x.id === 'n_n1'); m.T.removeMail(n1.id);
  m.T.clearTab('game'); assert.equal(m.T.S().mail.filter(x => x.tab === 'game').length, 0); assert.equal(m.T.S().mail.filter(x => x.tab === 'player').length, 1);
  m.el('btnMail').onclick(); await flush(); await flush();
  same(m.T.S().mail.filter(x => x.tab === 'official').map(x => x.id), ['n_n2'], 'a deleted notice does not come back');
  m.T.openAll('player');      // the window opens on a tab with something new, else on 官方
  m.T.clearTab('official'); m.el('btnMail').onclick(); await flush(); await flush();
  assert.equal(m.T.S().mail.filter(x => x.tab === 'official').length, 0);
  assert(m.el('socialBody').innerHTML.includes('没有信件'));
  // The friends window renders, with our own ID.
  m.el('btnFriends').onclick(); assert(m.el('socialBody').innerHTML.includes(m.T.codeOf(m.uid)));

  // A deleted dish can be learned again; what guests paid before our card changed still comes in, for two days.
  {
    const mine = a.state.dishes.find(d => d.learnedFrom), key = a.T.S().learnedAs[mine.id]; mine.name = '学来的汤';   // our own dish has the same name
    assert.equal(a.api.lostForGood(mine), false); assert.equal(a.api.lostForGood({ id: 1, learnedFrom: 'x' }), true); assert.equal(a.api.lostForGood({ id: 1 }), false);
    assert(a.T.S().learned.includes(key)); a.api.dropped(mine, 50); assert(!a.T.S().learned.includes(key) && !(mine.id in a.T.S().learnedAs));
    a.state.dishes = a.state.dishes.filter(d => d !== mine);
    const pay = from => { const had = a.state.gold; a.T.receive([forge(from, mine.name, 999)]); return a.state.gold - had; };
    assert.equal(pay('uid-late'), 50);
    a.T.S().dropped[0].at -= 3 * day; assert.equal(pay('uid-later'), 0);
  }

  // A renamed dish: an order under the old name is still paid.
  {
    const d = a.state.dishes.find(x => !x.isUR && a.state.menu[x.id]), was = d.name, had = a.state.gold;
    a.api.renamed(d, 40); d.name = '换了名字'; a.T.receive([forge('uid-renamed', was, 999)]); assert(a.state.gold - had >= 40); d.name = was;
  }

  // The letters about the knife duels and the chests: after the opening, for a signed-in player once the save is known, once, and never again when it was thrown away.
  {
    const letters = () => a.T.S().mail.filter(x => x.id === 'duel-open'), zoom = () => a.T.S().mail.filter(x => ['zoom-open', 'stock-open', 'chest-sharp'].includes(x.id)).length, g = a.state.guide; a.T.S().mail = a.T.S().mail.filter(x => x.id !== 'duel-open');
    a.state.guide = { at: [0, 0, 0, 0] }; a.game.synced = true; a.T.sendLetters(); assert.equal(letters().length, 0, 'not in the opening');
    a.state.guide = { at: [5, 0, 0, 0] }; a.game.synced = false; a.T.sendLetters(); assert.equal(letters().length, 0, 'not before the save is known');
    a.game.synced = true; a.T.sendLetters(); a.T.sendLetters(); assert.equal(letters().length, 1); assert(letters()[0].tab === 'official' && letters()[0].go === 'duel' && letters()[0].text.includes('练习'));
    a.T.removeMail('duel-open'); a.T.sendLetters(); assert.equal(letters().length, 0);
    assert.equal(zoom(), 3, 'one letter for each feature'); a.T.S().mail = []; a.state.lessons = { n: { zoom: 1, stock_look: 1, chest_sharp: 1 } }; a.T.sendLetters(); assert.equal(zoom(), 0, 'who already does it needs no letter'); a.state.guide = g;
  }

  // The letter about the new address is sent on the old address only, whole, and its key opens the steps.
  {
    assert(!a.T.S().mail.some(x => x.id === 'new-home'));
    const src = fs.readFileSync('social.js', 'utf8'), words = src.match(/id: 'new-home'.*?text: _t\('(.*?)'\)/)[1].replaceAll('\\n', '\n'), box = { window: {} };
    vm.runInNewContext(fs.readFileSync('lang-en.js', 'utf8'), box);
    for (const text of [words, box.window.RIFT_EN[words]]) assert(text && text.length <= 400 && text.includes(new URL(html.match(/'(https:[^']+)' : ''/)[1]).hostname), 'longer letters are cut (addMail)');
    const all = a.T.S().mail, n = a.T.unread('official'); a.T.S().mail = [{ id: 'new-home', tab: 'official', go: 'move', title: 'x', text: 'x', at: 1, read: false }, ...all];
    assert.equal(a.T.unread('official'), n, 'brought along in the save, it is not counted at the new address'); a.T.S().mail = all;
    assert(/重新安装/.test(words) && /快捷方式/.test(words) && /if \(window\.RIFT_NEW_HOME\) LEAD\.move/.test(src));
  }

  // The name of a diner: on the card, in the visit, among the friends. A forged one is not shown.
  {
    b.state.dinerName = '星尘小馆'; b.publish(); assert.equal(server.shops[b.uid].name, a.T.readShop(server.shops[b.uid]).name, 'the owner keeps the own field');
    const shop = a.T.readShop(server.shops[b.uid]); assert.equal(shop.diner, '星尘小馆');
    a.T.enter(shop, false); assert(a.el('visitSign').innerHTML.includes('星尘小馆') && a.el('visitSign').innerHTML.includes(`data-front="${shop.front.styleId}"`) && a.el('visitBar').innerHTML.includes(shop.name)); assert(a.el('liveTicker').textContent.includes('星尘小馆'));
    const forged = diner => { const c = JSON.parse(server.shops[b.uid].cardJson); return a.T.readShop({ ...server.shops[b.uid], cardJson: JSON.stringify({ ...c, diner }) }).diner; };
    for (const bad of ['<img src=x onerror=alert(1)>', '很'.repeat(40), '官方客服', { a: 1 }, null, 7]) assert.equal(forged(bad), '', String(bad));
    b.state.dinerName = ''; b.publish(); a.T.enter(a.T.readShop(server.shops[b.uid]), false); assert(a.el('visitSign').innerHTML.includes('的餐厅'), 'without a name it is the diner of its owner');
    const all = a.T.S().mail; a.T.S().mail = []; a.state.guide = { at: [5, 0, 0, 0] }; a.state.lessons = { n: {} }; a.game.synced = true; a.T.sendLetters(); assert(a.T.S().mail.some(m => m.id === 'name-open' && m.go === 'name')); a.T.S().mail = all;
  }

  // The excuse on the lips: only its id goes out on the card; what comes back is checked against our own bosses and their weeks.
  {
    const F = b.F, line = F.BOSSES[0].line, mine = () => JSON.parse(server.shops[b.uid].cardJson);
    const read = body => a.T.readShop({ ...server.shops[b.uid], cardJson: JSON.stringify(body) });
    b.state.honors = undefined; b.publish(); assert.equal(mine().excuse, '', 'nothing owned: an empty field');
    b.state.honors = { fun: { won: { puffer: 5 }, say: 'puffer' } }; b.publish();
    assert.equal(mine().excuse, 'puffer', 'the id goes out'); assert(!server.shops[b.uid].cardJson.includes(line) && !server.shops[b.uid].cardJson.includes(F.BOSSES[0].name), 'the words stay at home');
    b.state.honors = { fun: { won: { puffer: 5 }, say: '' } }; b.publish(); assert.equal(mine().excuse, 'puffer', 'none chosen: the first one won, as the own page shows');
    b.state.honors = { fun: { won: { puffer: 5 }, say: 'puffer' } }; b.publish();
    const shop = a.T.readShop(server.shops[b.uid]); assert.equal(shop.excuse, 'puffer', 'the id comes back');
    for (const bad of ['nobody', 'Puffer', '<img src=x onerror=alert(1)>', line, F.BOSSES[0].name, '', null, 7, true, { id: 'puffer' }, ['puffer'], '__proto__', 'constructor', 'toString']) assert.equal(read({ ...mine(), excuse: bad }).excuse, '', 'made up: ' + JSON.stringify(bad));
    { const old = mine(); delete old.excuse; const seen = read(old); assert(seen && seen.menu.length === 1, 'a card of an older version still works'); assert.equal(seen.excuse, ''); }
    const was = clock; clock = Date.UTC(2026, 5, 1); assert.equal(read(mine()).excuse, '', 'a boss whose week cannot have come'); clock = was; assert.equal(read(mine()).excuse, 'puffer');
    assert.equal(F.lineOf('puffer').line, line); assert.equal(F.lineOf('nobody'), null); assert.equal(F.lineOf('constructor'), null); assert.equal(F.lineOf(null), null);

    // The visit bar: the tag hangs there only when the owner has one, and a tap on face, name or tag opens the pass.
    a.T.enter(shop, false);
    let bar = a.el('visitBar'); assert(bar.innerHTML.includes('bar-tag') && bar.innerHTML.includes('data-tag="puffer"') && bar.innerHTML.includes('data-pass') && bar.innerHTML.includes('visit-open'), 'tag in the bar'); assert(bar.classList.contains('tagged'));
    assert(bar.innerHTML.indexOf('bar-tag') < bar.innerHTML.indexOf('visit-who') && bar.innerHTML.includes('visitOrder') && bar.innerHTML.includes('visitHome'), 'the keys are all still there');
    a.T.enter(a.T.readShop({ ...server.shops[b.uid], cardJson: JSON.stringify({ ...mine(), excuse: '' }) }), false);
    assert(!bar.innerHTML.includes('bar-tag') && !bar.classList.contains('tagged') && bar.innerHTML.includes('visit-open'), 'no tag, the bar looks as before');
    // The pass of another player: same drawing as the own page, read only.
    a.T.enter(shop, false); a.T.openPass(a.T.passOfShop(a.T.visiting)); {
      const body = a.el('socialBody').innerHTML;
      assert.equal(a.el('socialTitle').textContent, '👤 店长名片'); assert.equal(a.el('socialTabs').innerHTML, '', 'no tabs of the own page');
      assert(body.includes('class="me-pass"') && body.includes('me-face') && body.includes('老鲍') && body.includes('ID ' + b.T.codeOf(b.uid)) && body.includes('me-stats'), 'the look of the own pass');
      assert(body.includes('pass-tag') && body.includes('data-tag="puffer"') && body.includes('q-open') && body.includes('我需要换气…！</span>') && body.includes('打赢憋气河豚，才说得出口'), 'the tag with its sentence, once, and how it is earned');
      for (const key of ['meLook', 'meDiner', 'meAccount', 'data-frame', 'data-book', 'me-actions', 'frame-grid']) assert(!body.includes(key), 'a visitor has no ' + key);
    }
    a.T.openPass(a.T.passOfShop({ ...shop, excuse: '' })); assert(!a.el('socialBody').innerHTML.includes('pass-tag') && a.el('socialBody').innerHTML.includes('me-pass'), 'no excuse, no tag');
    // The own page uses the same drawing, with the tag hung over the top.
    a.state.honors = { fun: { won: { puffer: 5 }, say: 'puffer' } }; a.T.renderMe();
    { const body = a.el('socialBody').innerHTML; assert(body.includes('me-pass-wrap marked') && body.includes('me-mark') && body.includes('meLook') && body.includes('来访的玩家和好友也看得到'), 'own page: tag and note'); assert(!body.includes('pass-tag')); }
    a.state.honors = undefined; a.T.renderMe(); assert(!a.el('socialBody').innerHTML.includes('me-mark') && !a.el('socialBody').innerHTML.includes('me-pass-wrap marked') && !a.el('socialBody').innerHTML.includes('来访的玩家和好友也看得到'), 'no tag, no margin, no note');
    // Friends: seenFriend keeps the id, the list shows the tag small, a tap on the face opens the pass.
    { const kept = a.T.S().friends, id = 'uid-friend-9'; server.shops[id] = { ...server.shops[b.uid], uid: id, code: 'FRIEND99' };
      const f = { uid: id, name: 'x', code: 'FRIEND99' }; a.T.S().friends = [f]; await a.T.meetFriends();
      assert.equal(f.excuse, 'puffer', 'seenFriend keeps the excuse'); assert.equal(f.floor, shop.floor);
      a.T.openView('friends'); let html = a.el('socialBody').innerHTML; assert(html.includes('friend-tag') && html.includes(`data-fpass="${id}"`) && html.includes('friend-face'));
      f.excuse = '<b>x</b>'; a.T.openView('friends'); assert(!a.el('socialBody').innerHTML.includes('friend-tag'), 'a forged id in the save shows nothing');
      f.excuse = 'puffer'; a.T.openPass(a.T.passOfFriend(f)); html = a.el('socialBody').innerHTML; assert(html.includes('pass-tag') && html.includes('me-pass') && !html.includes('meLook'));
      a.T.S().friends = kept; delete server.shops[id]; }
    // In their diner, a tap on the owner's character may say the excuse (talk.js reads hostExcuse); without one, nothing.
    a.T.enter(shop, false); assert.equal(a.log.scene.hostExcuse(), line); a.T.enter(a.T.readShop({ ...server.shops[b.uid], cardJson: JSON.stringify({ ...mine(), excuse: '' }) }), false); assert.equal(a.log.scene.hostExcuse(), '');
    a.T.enter(shop, false); a.el('socialModal').classList.remove('open');
  }

  // Leaving puts our own diner back.
  a.api.leave(); assert.equal(a.log.scene, null); assert.equal(a.el('visitBar').hidden, true); assert.equal(a.el('visitSign').hidden, true); assert.equal(a.el('socialDock').hidden, false);

  // Player feedback: 3 categories, optional image, empty blocked, 30s cooldown, GM mailbox 4th tab.
  {
    const sampleImg = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    a.T.openView('feedback');
    assert.equal(a.el('socialTitle').textContent, '💬 反馈给店长');
    assert(a.el('socialBody').innerHTML.includes('发现 Bug') && a.el('socialBody').innerHTML.includes('提供建议') && a.el('socialBody').innerHTML.includes('愿望清单'));
    assert(a.el('socialBody').innerHTML.includes('fbPickImg') && a.el('socialFoot').innerHTML.includes('fbSend'));
    a.T.fbDraft.text = '   ';
    await a.T.submitFeedback();
    assert.equal(server.feedback.length, 0, 'empty feedback rejected');
    a.T.fbDraft.kind = 'bug'; a.T.fbDraft.text = '测试 Bug 反馈'; a.T.fbImage = sampleImg;
    a.T.fbSentAt = 0;
    await a.T.submitFeedback();
    assert.equal(server.feedback.length, 1);
    assert.equal(server.feedback[0].kind, 'bug');
    assert.equal(server.feedback[0].image, sampleImg);
    assert.equal(server.feedback[0].status, 'new');
    // 30s cooldown blocks rapid duplicate.
    a.T.fbDraft.text = '第二条';
    await a.T.submitFeedback();
    assert.equal(server.feedback.length, 1, 'cooldown blocks second send');
    // Non-GM sees only 3 mailbox tabs.
    a.T.mailTab = 'official'; a.T.openView('mail');
    assert(!a.el('socialTabs').innerHTML.includes('data-mtab2="feedback"'), 'ordinary player sees no feedback tab');
    // GM sees 4th tab, unread badge includes new feedback.
    const gm = player('uid-gm-test', 'GM');
    gm.D.GMS.push(gm.T.codeOf(gm.uid));
    assert.equal(gm.T.isGM(), true);
    await gm.T.pollFeedback();
    assert.equal(gm.T.unread('feedback'), 1);
    assert(gm.T.unread() >= 1);
    gm.T.openView('mail');
    assert(gm.el('socialTabs').innerHTML.includes('data-mtab2="feedback"'), 'GM sees 4th feedback tab');
    assert.equal(gm.T.unread('feedback'), 1);
  }
  console.log('Social passed: card, stroll, order, learn, review, friends, mailbox, feedback');
})().catch(e => { console.error(e); process.exit(1); });
