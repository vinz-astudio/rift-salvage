// Mock RiftCloud: signed in, one other diner on the street, one notice and some inbox mail.
const bob = { uid: 'uid-bob', code: 'BOBX2345', name: '老鲍的废土面馆', rep: 320, at: Date.now(), cardJson: JSON.stringify({
  floor: 4, bossSprite: 9, badge: { frame: 'bosses', medals: ['bosses', 'boss', 'boss2', 'fame2'] }, posts: {}, staff: [{ uid: 1, role: 'chef', onDuty: true, spriteId: 6 }],
  layout: [{ id: 'f_counter', x: 1, y: 1, rot: 0 }, { id: 'f_scrap_table', x: 3, y: 3 }, { id: 'f_scrap_table', x: 1, y: 3 }, { id: 'f_barrel_stove', x: 0, y: 0 }, { id: 'f_jukebox', x: 5, y: 0 }],
  walls: { base: 'brick', paper: 'stripe', color: 'teal', items: [{ id: 'w_window', side: 'R', slot: 1 }, { id: 'w_neon', side: 'L', slot: 0 }] },
  front: { door: .5, style: 3, styleId: 'neon', color: '#6658ac', items: [{ id: 'o_menu', x: 6, y: 1 }] },
  menu: [{ id: '1', name: '辐射鱼汤', price: 120, recipe: { name: '辐射鱼汤', steps: 3, materials: { rad_fish: 2 }, edibleStars: 3 } },
         { id: '2', name: '酸雨烤蘑菇', price: 80, recipe: { name: '酸雨烤蘑菇', steps: 2, materials: { deer_mushroom: 2 }, edibleStars: 2 } }] }) };
let inbox = [
  { id: 'i1', type: 'order', from: 'uid-cat', fromName: '小猫店长', fromCode: 'CATS2345', dish: '末日第1号特餐', amount: 60, at: Date.now() - 600000 },
  { id: 'i2', type: 'review', from: 'uid-cat', fromName: '小猫店长', fromCode: 'CATS2345', dish: '末日第1号特餐', text: '汤头很香，就是碗有点破。', at: Date.now() - 590000 },
  { id: 'i3', type: 'friend_req', from: 'uid-dog', fromName: '阿狗', fromCode: 'DOGG2345', at: Date.now() - 300000 }
];
window.RiftCloud = { ready: true, user: { uid: 'uid-me-123', displayName: localStorage.getItem('rift_lang_v1') === 'en' ? 'Test Chef' : '测试店长', email: 't@example.com' }, status: 'synced', lastSyncAt: Date.now(),
  signIn() {}, signOut() {}, exchange: async () => ({ verdict: 'keep', copy: null }),
  social: {
    recentShops: async () => [bob], shopByCode: async c => c === bob.code ? bob : null, shop: async id => id === bob.uid ? bob : null,
    send: async (to, m) => { console.log('SEND', to, JSON.stringify(m)); },
    inbox: async () => inbox, dropInbox: async ids => { inbox = inbox.filter(m => !ids.includes(m.id)); },
    notices: async () => [{ id: 'w1', title: '🎉 v13.4 上线：逛街与好友', title_en: '🎉 v13.4: Stroll and Friends', text: '现在可以拜访其他玩家的餐厅了。', text_en: 'You can now visit other players\' diners.', at: Date.now() - 3600000 }]
  } };
window.dispatchEvent(new CustomEvent('rift-cloud-change'));
