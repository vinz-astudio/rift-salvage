// Mock RiftCloud: signed in, one other diner on the street, one notice and some inbox mail.
const bob = { uid: 'uid-bob', code: 'BOBX2345', name: '老鲍', rep: 320, at: Date.now(), cardJson: JSON.stringify({
  diner: '老鲍的废土面馆', excuse: 'puffer', floor: 4, bossSprite: 9, badge: { frame: 'bosses', medals: ['bosses', 'boss', 'boss2', 'fame2'] }, posts: {}, staff: [{ uid: 1, role: 'chef', onDuty: true, spriteId: 6 }],
  layout: [{ id: 'f_counter', x: 1, y: 1, rot: 0 }, { id: 'f_scrap_table', x: 3, y: 3 }, { id: 'f_scrap_table', x: 1, y: 3 }, { id: 'f_barrel_stove', x: 0, y: 0 }, { id: 'f_jukebox', x: 5, y: 0 }],
  walls: { base: 'brick', paper: 'stripe', color: 'teal', items: [{ id: 'w_window', side: 'R', slot: 1 }, { id: 'w_neon', side: 'L', slot: 0 }] },
  front: { door: .5, style: 3, styleId: 'neon', color: '#6658ac', items: [{ id: 'o_menu', x: 6, y: 1 }] },
  menu: [{ id: '1', name: '辐射鱼汤', price: 120, recipe: { name: '辐射鱼汤', steps: 3, materials: { rad_fish: 2 }, edibleStars: 3 } },
         { id: '2', name: '酸雨烤蘑菇', price: 80, recipe: { name: '酸雨烤蘑菇', steps: 2, materials: { deer_mushroom: 2 }, edibleStars: 1, darkStars: 4 } }] }) };
let inbox = [
  { id: 'i1', type: 'order', from: 'uid-cat', fromName: '小猫店长', fromCode: 'CATS2345', dish: '末日第1号特餐', amount: 60, at: Date.now() - 600000 },
  { id: 'i2', type: 'review', from: 'uid-cat', fromName: '小猫店长', fromCode: 'CATS2345', dish: '末日第1号特餐', text: '汤头很香，就是碗有点破。', at: Date.now() - 590000 },
  { id: 'i3', type: 'friend_req', from: 'uid-dog', fromName: '阿狗', fromCode: 'DOGG2345', at: Date.now() - 300000 }
];
window.RiftCloud = { ready: true, user: { uid: 'uid-me-123', displayName: localStorage.getItem('rift_lang_v1') === 'en' ? 'Test Chef' : '测试店长', email: 't@example.com' }, status: 'synced', lastSyncAt: Date.now(),
  known: true, signIn() {}, signOut() {}, exchange: async () => ({ verdict: 'keep', copy: null }),
  social: {
    randomShops: async () => [bob], shopByCode: async c => c === bob.code ? bob : null, shop: async id => id === bob.uid ? bob : null,
    send: async (to, m) => { console.log('SEND', to, JSON.stringify(m)); },
    inbox: async () => inbox, dropInbox: async ids => { inbox = inbox.filter(m => !ids.includes(m.id)); },
    notices: async () => [{ id: 'w1', title: '🎉 v13.4 上线：逛街与好友', title_en: '🎉 v13.4: Stroll and Friends', text: '现在可以拜访其他玩家的餐厅了。', text_en: 'You can now visit other players\' diners.', at: Date.now() - 3600000 }]
  },
  feedback: (() => {
    const sampleImg = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const items = [
      { id: 'fb1', kind: 'bug', text: '在窄屏手机上打开回锅列表时，最下面一颗按钮要多滑一下才看到。', image: sampleImg, from: 'uid-cat', fromCode: 'CATS2345', fromName: '小猫店长', diner: '猫咪废土面馆', version: '14.34', lang: 'zh', floor: 5, rep: 1200, status: 'new', at: Date.now() - 180000 },
      { id: 'fb2', kind: 'idea', text: '希望速战完成页面能直接显示这次多了多少金币。', from: 'uid-dog', fromCode: 'DOGG2345', fromName: '阿狗', diner: '', version: '14.34', lang: 'zh', floor: 3, rep: 420, status: 'read', at: Date.now() - 3600000 },
      { id: 'fb3', kind: 'wish', text: '好想给餐厅养一只会在柜台睡觉的废土橘猫！', from: 'uid-bob', fromCode: 'BOBX2345', fromName: '老鲍', diner: '老鲍的废土面馆', version: '14.33', lang: 'zh', floor: 8, rep: 9800, status: 'done', at: Date.now() - 86400000 }
    ];
    return {
      send: async entry => { const id = 'fb' + (items.length + 1); items.unshift({ ...entry, id, status: 'new', at: Date.now() }); return { id }; },
      list: async () => [...items],
      mark: async (id, status) => { const f = items.find(x => x.id === id); if (f) f.status = status; }
    };
  })() };
// The boards: 60 diners with falling scores, one of them the friend above, and whatever this player sends.
const ranks = Array.from({ length: 60 }, (_, i) => ({ uid: i === 2 ? bob.uid : 'uid-r' + i, code: 'RANK2345', name: i === 2 ? bob.name + '\n老鲍的废土面馆' : i === 6 ? '第6号\nMoonlight Noodles' : i === 1 ? '外婆秘制废土深海大满汉全席餐厅老板娘二号' : '第' + i + '号食堂', look: [8, 15, 9, 10, 1, 13][i % 6],
  frame: ['codex100', 'fame2', 'bosses', 'boss2', 'fans2', ''][i % 6], medals: ['story'], codex: 472 - i * 3, codexAt: i, fame: 9876543 - i * 160000, fameAt: i, fans: i < 9 ? 40 - i * 4 : 0, fansAt: i, ...Object.fromEntries(['boss', 'boss2', 'boss3', 'boss4', 'boss5'].flatMap((b, n) => [[b + 'h', 61.4 + n * 9 + i], [b + 'hAt', i]])) }));
const scores = ranks.slice(0, 20).map((r, i) => ({ uid: r.uid, code: r.code, name: r.name, look: r.look, frame: i % 3 ? r.frame : 'rave3', medals: [], score: 58200 - i * 2310, scoreAt: i }));
window.RiftCloud.ranks = {
  put: async row => { const i = ranks.findIndex(r => r.uid === 'uid-me-123'); if (i >= 0) ranks.splice(i, 1); if (row) ranks.push({ ...row, codexAt: 99, fameAt: 99, fansAt: 99, bosshAt: 99, boss2hAt: 99, boss3hAt: 99, boss4hAt: 99, boss5hAt: 99 }); },
  top: async (key, low, n) => ranks.filter(r => r[key]).sort((a, b) => low ? a[key] - b[key] : b[key] - a[key]).slice(0, n), of: async uids => ranks.filter(r => uids.includes(r.uid)),
  above: async (key, low, v) => ranks.filter(r => r[key] && (low ? r[key] < v : r[key] > v)).length, blocked: async () => ['uid-r5'],
  eventPut: async (week, row) => { const i = scores.findIndex(r => r.uid === 'uid-me-123'); if (i >= 0) scores.splice(i, 1); if (row) scores.push({ ...row, scoreAt: 99 }); },
  eventTop: async (week, n) => [...scores].sort((a, b) => b.score - a.score).slice(0, n), eventOf: async (week, uids) => scores.filter(r => uids.includes(r.uid))
};
// Knife duels: two keepers with the same set, and this player's own door.
const door = {}, passes = [], DAYNOW = () => Math.floor((Date.now() + 28800000) / 86400000), signs = [bob, ranks[0]].map(r => ({ id: r.uid, uid: r.uid, code: r.code, name: r === bob ? '老鲍\n老鲍的废土面馆' : r.name, look: 9, frame: '', v: 1 }));
const keeperSet = { c: [[2000, 200], [1500, 3300], [900, 2700], [100, 1500], [2300, 500], [1800, 3200], [700, 2000], [3000, 1000], [400, 2100]], t: [[400, 300, 200], [-500, 0, 0], [0, 0, 450], [300, -400, 100], [0, 600, 0], [-300, -300, 300], [500, 100, 800], [0, -500, 450], [-200, 400, 600]] };
let duelMatch = null;
window.RiftCloud.duel = {
  sign: async uid => signs.find(x => x.uid === uid) || door.sign || null, signs: async uids => signs.filter(x => uids.includes(x.uid)), some: async () => signs,
  put: async (sign, set) => { door.sign = sign; if (set) door.set = set; }, part: async (uid, id) => keeperSet[id[0]][+id[1]], match: async () => duelMatch, pass: async () => passes.at(-1) || null, gate: async () => null, incoming: async () => [],
  challenge: async (to, match, day) => { duelMatch = match; passes.push({ day, list: [...(passes.at(-1)?.list || []), to], to, v: match.v, at: Date.now() }); },
  tell: async () => { const p = passes.at(-1); if (p) p.told = true; }
};
// A guest, for guest-check.mjs: localStorage mock_guest is 'new', 'old' (the account holds other progress) or 'no' (gives up at Google). Signing in lasts over a reload.
const guestKind = localStorage.getItem('mock_guest');
if (guestKind) {
  const cloud = window.RiftCloud, who = cloud.user, tell = () => window.dispatchEvent(new CustomEvent('rift-cloud-change'));
  if (!localStorage.getItem('mock_in')) cloud.user = null;
  cloud.signIn = async () => {
    await new Promise(r => setTimeout(r, 200));
    if (guestKind === 'no') throw Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' });
    localStorage.setItem('mock_in', '1'); cloud.user = who; tell(); return who;
  };
  let copy = guestKind === 'old' ? JSON.parse(localStorage.getItem('mock_copy')) : null;
  cloud.exchange = async (payload, judge) => {
    await new Promise(r => setTimeout(r, 300));
    const old = copy, verdict = judge(old); if (verdict !== 'push') return { verdict, copy: old };
    copy = { stateJson: JSON.stringify(payload.state), account: payload.account, updatedAt: Date.now(), rev: payload.rev, line: payload.rev, play: payload.rev, summary: { gold: payload.state.gold, rep: payload.state.rep, exploreLv: 1 } }; copy.revAt = copy.updatedAt;
    return { verdict, copy, old, created: !old };
  };
}
window.dispatchEvent(new CustomEvent('rift-cloud-change'));
