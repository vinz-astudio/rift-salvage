var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Badlands Bistro v7
(function () {
  const D = window.RIFT_DATA;
  // Non-enumerable variants survive reload without entering ordinary loot pools.
  for(const [id,it] of Object.entries(D.ITEMS)) if(it.tier<5)
    Object.defineProperty(D.ITEMS,id+'__up',{value:{...it,tier:it.tier+1,name:it.name+_t('·进化')}});
  let perfect=false;
  const P = window.RIFT_SCENE || null;
  const COIN = _t('<i class="coin" role="img" aria-label="金币"></i>');
  // The fixed probe and the actual game can report different heights in standalone mode.
  const screenFit = { text: '', on: true };
  try { screenFit.on = localStorage.getItem('rift_fit') !== 'off'; } catch {}
  function fitScreen() {
    const root = document.documentElement;
    if (!root?.style?.removeProperty) return;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;bottom:0;visibility:hidden;box-sizing:border-box;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)';
    document.body.appendChild(probe);
    const css = getComputedStyle(probe), top = parseFloat(css.paddingTop) || 0, bottom = parseFloat(css.paddingBottom) || 0, page = Math.round(probe.getBoundingClientRect().height);
    probe.remove();
    const app = /iPhone/.test(navigator.userAgent || '') && (navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches) && innerWidth < innerHeight && screen.height >= 812;
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') && document.activeElement.type !== 'checkbox';
    if (app && typing) return;                                   // the keyboard also shortens the page
    const fill = app && screenFit.on;
    const want = { '--app-h': fill ? screen.height + 'px' : '', '--safe-top': app ? Math.max(top, 59) + 12 + 'px' : '', '--safe-bot': app ? (screen.height - page >= 20 && !fill ? 0 : Math.max(bottom, 24)) + 'px' : '' };
    for (const [name, value] of Object.entries(want)) if (value) root.style.setProperty(name, value); else root.style.removeProperty(name);
    root.classList.toggle('fill', fill);
    const edge = document.getElementById?.('app')?.getBoundingClientRect().bottom;
    screenFit.text = _t`${document.title.split('· ')[1] || ''} · 屏幕 ${screen.height} · 画面 ${innerHeight} · 版面 ${page} · 上 ${top} · 下 ${bottom}${app ? fill ? _t(' · 补满开启') : _t(' · 未补满') : ''}` + (edge == null ? '' : _t(' · 游戏底边 ') + Math.round(edge));
  }
  fitScreen();
  // iOS settles the real sizes some time after launch and after coming back.
  for (const name of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(name, fitScreen);
  for (const ms of [100, 400, 1200, 3000]) setTimeout(fitScreen, ms);
  // Result cards and short messages start below the bar on top (--bar in styles.css). Its height changes with the notch and the size of the screen.
  if (window.ResizeObserver) {
    const bar = document.getElementById('topBar');
    new ResizeObserver(() => { if (bar.offsetHeight) document.documentElement.style.setProperty('--bar', bar.offsetHeight + 'px'); }).observe(bar, { box: 'border-box' });
  }
  // The game stays upright on a phone however it is turned. A web page cannot hold the screen of an iPhone, so when the
  // phone lies on its side the whole page is turned back by the same angle. Computers and tablets are left alone.
  // turn: 0 upright, 90 or -90 on its side (the way window.orientation counts).
  let turn = 0;
  function phoneTurn() {
    if (typeof screen === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches || Math.min(screen.width, screen.height) >= 600) return 0;
    const angle = ((window.orientation ?? screen.orientation?.angle ?? 0) % 360 + 540) % 360 - 180;
    return Math.abs(angle) === 90 && innerWidth > innerHeight ? angle : 0;     // an open keyboard also makes a page wider than tall
  }
  // The browser reports fingers and boxes in screen directions. The game code only knows its own, so both are converted here,
  // once for every file. Installed the first time a phone is turned.
  let turnReady = false;
  function convertPoints() {
    if (turnReady) return;
    turnReady = true;
    const boxOf = Element.prototype.getBoundingClientRect, mouse = MouseEvent.prototype;
    const rawX = Object.getOwnPropertyDescriptor(mouse, 'clientX').get, rawY = Object.getOwnPropertyDescriptor(mouse, 'clientY').get;
    const page = () => boxOf.call(document.body);
    Object.defineProperty(mouse, 'clientX', { configurable: true, enumerable: true, get() {
      return !turn ? rawX.call(this) : turn > 0 ? page().bottom - rawY.call(this) : rawY.call(this) - page().top;
    } });
    Object.defineProperty(mouse, 'clientY', { configurable: true, enumerable: true, get() {
      return !turn ? rawY.call(this) : turn > 0 ? rawX.call(this) - page().left : page().right - rawX.call(this);
    } });
    Element.prototype.getBoundingClientRect = function () {
      const r = boxOf.call(this);
      if (!turn) return r;
      const p = page();
      return turn > 0 ? new DOMRect(p.bottom - r.bottom, r.left - p.left, r.height, r.width) : new DOMRect(r.top - p.top, p.right - r.right, r.height, r.width);
    };
  }
  // Size rules such as (max-height: 730px) look at the screen, so on a turned phone width and height change places.
  const sizeRules = new Map();
  function turnSizeRules() {
    for (const sheet of document.styleSheets) for (const rule of sheet.cssRules) {
      const text = sizeRules.get(rule) ?? rule.media?.mediaText;
      if (!text || !/(width|height)\s*:/.test(text)) continue;
      sizeRules.set(rule, text);
      rule.media.mediaText = turn ? text.replace(/(width|height)(?=\s*:)/g, side => side === 'width' ? 'height' : 'width') : text;
    }
  }
  function checkTurn() {
    const now = phoneTurn();
    if (now === turn) return;
    if (now) convertPoints();
    const flip = !now !== !turn, root = document.documentElement;
    turn = now;
    root.classList.toggle('turned', !!turn);
    root.classList.toggle('turned-left', turn > 0);
    root.classList.toggle('installed', navigator.standalone === true);
    if (flip) turnSizeRules();
  }
  checkTurn();
  // The angle and the new page size arrive at different moments.
  for (const name of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(name, () => { checkTurn(); setTimeout(checkTurn, 400); });
  const SAVE_KEY = 'rift_bistro_v7';
  const ACCOUNT_KEY = 'rift_bistro_account_v1';
  window.RIFT_SYNC_CONFIG = window.RIFT_SYNC_CONFIG || { serverUrl: null, googleClientId: null };
  // One long case, 9 cells tall, widened column by column. 8 x 9 = 72 cells at the start, 24 x 9 = 216 at most,
  // the same capacity as the old 12 x 6 to 36 x 6 case.
  const BAG_ROWS = 9, BAG_START = 8, BAG_CRAFT = 24, BOX_VERSION = 4;
  // Columns past BAG_CRAFT are bought with gold only, at these prices (the 25th column first): a use for late gold.
  const BAG_DEAR = [2e5, 4e5, 8e5, 15e5, 3e6, 6e6, 12e6, 24e6], BAG_MAX = BAG_CRAFT + BAG_DEAR.length;
  // One teleport energy pays for sending the box home and for each boss challenge. More comes every six hours, at 0, 6, 12 and 18 o'clock UTC+8 (D.ENERGY).
  // Slots are counted in half days, a refill at every half of one: up to v13.56 there was one refill per half day, so those saves need no conversion.
  const ENERGY_HELD = 999;   // rewards may go above ENERGY.most, but a broken save not above this
  const HALF_DAY = 43200000, ZONE = 28800000;
  const energySlot = (now = Date.now()) => Math.floor((now + ZONE) / HALF_DAY * 2) / 2;
  const refillTime = () => { const d = new Date((energySlot() + .5) * HALF_DAY - ZONE); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const shortEnergy = need => _t`传送能源不足（需 ${need}），${refillTime()} 补充 ${D.ENERGY.add} 点`;
  const columnCost = cols => BAG_DEAR[cols - BAG_CRAFT] || Math.round(90 * 1.32 ** (cols - BAG_START) / 10) * 10;   // about the old total: 9 cells a column

  if ('serviceWorker' in navigator) {
    // A new worker takes over only after it has the new pictures (sw.js); the diner on screen may still hold the old ones.
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => window.RIFT_SCENE?.refreshArt?.());
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // The levels of the pieces v14.14 moved higher, as they were before (recipes-ur.js has the new ones): 'kind:id' as in state.open.keep.
  const OPEN_BEFORE = { 'furn:f_bookshelf': 6, 'furn:f_coffee': 7, 'furn:f_fridge_display': 8, 'furn:f_water_fountain': 9, 'furn:f_trophy_shelf': 11, 'furn:f_velvet_booth': 12, 'furn:f_piano': 13,
    'item:w_clock': 6, 'item:w_sunset': 8, 'item:w_neon': 10, 'front:rift': 12, 'outdoor:o_holo': 13 };
  const BOOK_KEYS =['in', 'food', 'pay', 'fine', 'big'], FAME_KEYS = ['up', 'wait', 'none', 'poor', 'ill'], FAME_WIDTH = 14;   // order of `today` in the books; stands here because loading a save needs it
  const QU = window.RIFT_QUESTS || null;   // cruise quests (quests.js): their rules, and state.quests
  // Stories this device heard to the end (talk.js), taken into the save once, by a save from before the quests.
  function storiesTold() {
    try {
      const told = JSON.parse(localStorage.getItem('rift_talk_v1') || '{}').told || {}, all = window.RIFT_TALK_STORIES || {};
      return Object.keys(told).filter(id => all[id] && told[id] >= all[id].text.trim().split('\n').length);
    } catch { return []; }
  }
  const defaultState = () => ({
    ...(QU ? { quests: QU.fresh() } : {}),
    nextUid: 1,
    boxes: [[]],            // boxes[0] is the whole case; older saves had several 6 x 6 boxes
    bagCols: BAG_START,
    staging: [],
    plans: [],              // learned furniture blueprints: made from materials alone
    gear: { weapon: 0, armor: 0 },
    farmLv: 1, farmScraps: 0,   // factory level, dishes sold since the last kitchen leaves
    farmHalls: 0, farmHelpers: 0, makers: [],   // halls built, robots hired, workshop machines
    farmLost: {}, farmBought: {}, farmMissed: 0, farmOrder: null, swaps: { day: 0, list: [] },   // food the diner ran out of and food the chef paid for this hour, its order, swap orders
    boost: 0,               // scans left with a signal booster
    vault: {
      rotten_beef: 2, rad_fish: 2, deer_mushroom: 2, rotten_boot: 1,
      cracked_bowl: 2, rust_plate: 1, char_wood: 1, ash_salt: 3, acid_rain: 2
    },
    unlockedUtensils: ['torch', 'hands'],
    dishes: [],
    urUnlocked: [],
    menu: {},
    gold: 100,
    boxGold: 0,
    rep: 20,
    exploreLv: 1,
    exploreXp: 0,
    arResonance: 0,
    arHotCat: 'meat',
    arHotLeft: 5,
    arLastCat: null,
    discoveredItems: ['rotten_beef', 'rad_fish', 'deer_mushroom', 'rotten_boot', 'cracked_bowl', 'rust_plate', 'char_wood', 'ash_salt', 'acid_rain'],
    discoveredMerchants: [],
    had: {},   // codex entries that can leave again (furniture, gear, skills, machines), once owned: 'tab:id'
    honors: window.RIFT_HONORS.normalize(),
    duel: window.RIFT_DUEL.normalize(),   // knife duels with other diners: the set behind the own door, and which duels were settled (duel.js)
    rares: [],   // ids of D.RARES that were found
    met: [],   // creatures, bosses and ruin sites the player ran into, for the codex
    finds: {},   // likes the player found by cooking, only for foods that have some: { food: { f: flavours, t: textures, n: ones the codex entry has not shown yet } }
    furnitureInv: { f_scrap_table: 1 },
    layout: [
      { uid: 100, id: 'f_counter', x: 2, y: 0, rot: 3 },
      { uid: 101, id: 'f_scrap_table', x: 0, y: 2 },
      { uid: 102, id: 'f_scrap_table', x: 2, y: 2 },
      { uid: 103, id: 'f_barrel_stove', x: 1, y: 0, rot: 1 }
    ],
    floor: 0,
    floorStyle: 'checker',
    ownedFloors: ['checker'],
    bossSprite: 8,
    bossPicked: false,
    dinerName: '',   // given by the player; '' while the diner has none (D.DINER_NAME)
    staffMarket: { hourIdx: -1, list: [] },
    walls: { base: 'salvage', paper: 'none', color: 'plain', owned: [], inv: {}, items: [{ id: 'w_neon', side: 'L', slot: 0 }, { id: 'w_window', side: 'R', slot: 2 }] },
    daily: { date: '', quests: [] },
    upgrades: { chef: 1, thrift: 1, decor: 0, gatherSpeed: 1, gatherQty: 1 },
    seats: [null, null, null, null, null, null, null, null],
    staff: [],
    dirtyTables: [],
    queue: [],
    guests: [],             // on their feet inside: walking to a table, or waiting for one
    books: { since: 0, day: '', today: [0, 0, 0, 0, 0], min: [], fame: { since: 0, day: '', today: [0, 0, 0, 0, 0], min: [] } },   // the diner's gold and reputation, see book()
    specials: { day: '', energy: 0, swap: 0, due: {}, met: [], ate: [], lure: 0 },   // special guests (D.SPECIAL_GUESTS): today's gifts given, the seconds each kind still waits for its first visit, the kinds met, dishes the elder ate, the end of the inspector's lure
    regulars: {},           // by picture: on how many of the diner's days they ate here, and how the last visit went
    ratings: '',            // the last D.FAME.guests guests, one mark each (D.FAME.mark): the rating the reputation moves towards
    rateHold: 0,            // guests still to collect before the rating moves the reputation (a save from before the rating: loadState)
    fameDay: { day: '', base: 0, lost: 0 },   // today, the reputation it began with, and what the rating has taken off today (at most D.FAME.dayShare of it)
    autoClose: false,       // the player's switch: close while nothing can be cooked
    closed: false,          // the player's manual switch: close the diner to new guests
    checkoutQueue: [],
    posts: { boss: null, chef: null, waiter: null },
    lastStaffMin: 0,
    events: [],
    eventLog: [],           // [minute, hash of the line, note] for each of the events (D3-live-log.js)
    front: { door: 0.5, doorSide: 'R', style: 0, styleId: 'wood', color: '#c9604a', ownedStyles: ['wood'], inv: {}, items: [] },
    autoGatherSec: 0,
    market: {
      hourIdx: -1,
      offers: [],
      lastAutoLog: '',
      used: {},             // portions ordered by guests since the last delivery, by dish; usedSec: the seconds counted
      pace: {},             // and how many a second it was before
      ordered: {},          // pieces ordered this hour, by material
      gathered: 0,          // pieces auto-gather brought this hour
      chefOrder: true,      // the player's switch: food is bought without being asked
      orderSpent: 0
    },
    adv: window.RIFT_ADVENTURE.fresh(),   // map adventure: seed, place, trip
    equip: {},
    ownedEquip: [],
    seenAt: 0,              // last second the diner was run, by the real clock
    energy: D.ENERGY.start,   // teleport energy
    cruiseActive: false,
    lessons: { got: [], n: {} },   // small tasks of each feature (lessons.js): rewards taken, what was done so far, on: the one being shown
    guide: { v: 9, at: [0, 0, 0, 0], seen: [], n: {} },   // the main quest of a new player (guide.js): the step in each set (opening, diner, expedition, factory), what was done so far, ease: help left against easy bosses (adventure.js)
    story: { seen: [], v: 2 },   // the story of the diner (story.js): the ids of the scenes that were read, held: reached by an older save, read only from the list; old, fill, plan: see tidyStory
    open: { all: false, foods: [], gifts: [], feats: [] },   // what each diner level opens (D.OPEN_*): all: nothing is closed (a save from before this), foods: opened early, gifts: levels whose gift was given completely, part: gifts of a level given so far, feats: features that are open for good (D.FEATURE_IDS), keep: pieces open by the levels of before v14.14 (OPEN_BEFORE)
    news: '14.17',          // the last release this save was told about (tellNews); loadState drops it for a save that has none
    keptAt: 0,              // the diner level at which the save was sorted for the move of v14.14 (OPEN_BEFORE); loadState drops it for a save that has none
    levelThings: [],        // levels whose real thing (D.LEVEL_THINGS) was given
    paced: Date.now(),      // when the diner began, v14.32 or later: the first levels open one system each (D.FEATURE_LEVEL, D.PACE). loadState drops it for a save that has none: such a diner keeps all it had
    labStep: 1,             // how far the dish lab has opened (D.LAB_STEPS); loadState drops it for a save that has none, so that normalizeExplore can tell
    labMade: 0,             // dishes made since the lab opened, for the next step
    levelPacks: [],         // the packs of D.LEVEL_PACKS that were given ('1' to '4', 'lab')
    bestGrades: {}, gradeTimes: {}, bestTimes: {}, handWeek: {}   // boss records: best rating, fastest time at that rating; fastest win at any rating; the week of the last win by hand (quick wins need this week's)
  });

  function loadOrCreateLocalAccount() {
    try {
      const raw = localStorage.getItem(ACCOUNT_KEY);
      if (raw) {
        const acc = JSON.parse(raw);
        if (acc && typeof acc.uid === 'string' && acc.uid.length > 0) return acc;
      }
    } catch {}
    const fresh = {
      uid: 'LOCAL-' + Math.random().toString(36).slice(2, 10).toUpperCase(),
      nickname: _t('废土店长 #') + Math.floor(1000 + Math.random() * 9000),
      createdAt: new Date().toISOString(),
      authMode: 'local',
      googleLinked: false,
      googleEmail: null,
      lastSyncedAt: null
    };
    try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify(fresh)); } catch {}
    return fresh;
  }
  function saveLocalAccount() {
    try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify(localAccount)); } catch {}
  }

  let localAccount = loadOrCreateLocalAccount();
  function artIcon(index, furniture = false) {
    const cols = furniture ? 5 : 4;
    const x = index % cols * 100 / (cols - 1);
    const y = Math.floor(index / cols) * 100 / 3;
    return `<span aria-hidden="true" class="game-sprite${furniture?' furniture':''}" style="--pos:${x}% ${y}%"></span>`;
  }
  const areaLabel = f => f.id.startsWith('o_') ? _t('仅室外') : f.outdoor ? _t('室内外皆可') : _t('仅室内');
  const outdoorIcons = { f_counter: 0, o_lantern: 6, o_planter: 8, o_holo: 12 };
  // A rug of art/rugs.webp shows its ready-made picture: rows 2 and 3, cell 10 + rug.
  const rugIcon = k => `<span aria-hidden="true" class="game-sprite" style="background-image:url('./art/rugs.webp');background-size:500% 400%;--pos:${(10 + k) % 5 * 25}% ${Math.floor((10 + k) / 5) * 100 / 3}%"></span>`;
  const furnitureIcon = f => {
    return f?.rug != null ? rugIcon(f.rug) : f?.pair != null
      ? `<span aria-hidden="true" class="game-sprite" style="background-image:url('./art/details.webp');background-size:400% ${D.PAIR_ROWS * 100}%;--pos:${f.pair % 4 * 100 / 3}% ${Math.floor(f.pair / 4) * 100 / (D.PAIR_ROWS - 1)}%"></span>`
      : f && f.id in outdoorIcons
        ? `<span aria-hidden="true" class="game-sprite" style="background-image:url('./art/outdoor.png');background-size:400% 400%;--pos:${outdoorIcons[f.id] % 4 * 100 / 3}% ${Math.floor(outdoorIcons[f.id] / 4) * 100 / 3}%"></span>`
        : artIcon(D.FURNITURE.indexOf(f), true);
  };
  const threats = [
    // Ring, life and rewards: the same beasts as in the hub (FOES, MIMIC in adventure.js). Here: what they take from the box.
    { name: _t('裂齿兽'), icon: artIcon(0), kind: _t('怪物'), loss: 2, cat: 'meat', loot: _t('肉类'), goldLoss: _t('被咬伤，医药费'), itemLoss: _t('叼走了') },
    { name: _t('噬粮蜂群'), icon: artIcon(1), kind: _t('生物'), loss: 3, cat: 'plant', loot: _t('菌植'), goldLoss: _t('被蜇伤，医药费'), itemLoss: _t('吃掉了') },
    { name: _t('荒原劫匪'), icon: artIcon(2), kind: _t('敌人'), gold: 25, cat: 'sea', loot: _t('掠来的水产'), goldLoss: _t('被抢走'), itemLoss: _t('抢走了') },
    { name: _t('裂隙宝箱怪'), icon: D.bookSprite('mimic'), kind: _t('拟态怪'), loss: 3, cat: 'junk', loot: _t('珍稀战利品'), goldLoss: _t('被咬伤，医药费'), itemLoss: _t('吞掉了') }
  ];

  function grantStove(save, utensil) {
    if (!utensil.gift || !save.unlockedUtensils?.includes(utensil.id)) return;
    const claimed = save.stoveGifts ||= {};
    if (claimed[utensil.id]) return;
    const inv = save.furnitureInv ||= {};
    inv[utensil.gift] = (inv[utensil.gift] || 0) + 1;
    claimed[utensil.id] = true;
  }

  // A box entry is a cooking material (D.ITEMS) or one of the goods: furniture, a blueprint or a field supply.
  function boxDef(id) { return D.ITEMS[id] || D.goodsDef(id); }
  const isGoods = id => !D.ITEMS[id] && !!D.goodsDef(id);
  // Largest first, each in its first free place over all turns; what fits nowhere waits in staging.
  function packBox(items, cols, save) {
    const placed = [], occ = new Set(), turnsOf = shape => [D.normalizeShape(shape), D.rotateShape(shape)];
    const fits = (shape, x, y) => shape.every(([dx, dy]) => x + dx < cols && y + dy < BAG_ROWS && !occ.has((x + dx) + ',' + (y + dy)));
    for (const it of items.slice().sort((a, b) => boxDef(b.id).shape.length - boxDef(a.id).shape.length)) {
      let spot = null;
      for (let x = 0; x < cols && !spot; x++) for (const shape of turnsOf(boxDef(it.id).shape)) { for (let y = 0; y < BAG_ROWS && !spot; y++) if (fits(shape, x, y)) spot = { x, y, shape }; if (spot) break; }
      if (!spot) { (save.staging ||= []).push({ uid: it.uid, id: it.id, count: it.count || 1, shape: D.normalizeShape(boxDef(it.id).shape) }); continue; }
      spot.shape.forEach(([dx, dy]) => occ.add((spot.x + dx) + ',' + (spot.y + dy)));
      placed.push({ ...it, ...spot });
    }
    return placed;
  }

  // Old saves may have a counter whose back faces a wall or furniture. Turn it, or move it, so the cashier tile is free.
  function fixCashier(save) {
    const ct = save.layout.find(n => n.id === 'f_counter');
    if (!ct) return;
    const { cols, rows } = D.FLOORS[save.floor] || D.FLOORS[0];
    const inside = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
    const free = (x, y) => inside(x, y) && !save.layout.some(n => n !== ct && !D.isRug(n) && D.covers(n, x, y));
    const ok = (x, y, rot) => { const t = D.cashierTile({ x, y, rot }); return free(t.x, t.y); };
    const turn = (x, y) => [0, 1, 2, 3].map(k => ((ct.rot || 0) + k) % 4).find(r => ok(x, y, r));
    let rot = turn(ct.x, ct.y);
    if (rot === undefined) {
      for (let i = 0; i < cols * rows && rot === undefined; i++) {
        const x = cols - 1 - i % cols, y = Math.floor(i / cols);
        if (free(x, y) && (rot = turn(x, y)) !== undefined) Object.assign(ct, { x, y });
      }
    }
    if (rot !== undefined) ct.rot = rot;
    const t = D.cashierTile(ct);
    for (const r of Object.keys(save.posts || {})) if (save.posts[r]?.x === t.x && save.posts[r]?.y === t.y) save.posts[r] = null;
  }
  const urDish = ur => ({
    id: ur.id,
    name: ur.name,
    isUR: true, tier: ur.tier,
    steps: ur.steps,
    reqLevel: ur.reqLevel,
    utensils: ur.utensils,
    materials: ur.materials,
    vesselId: ur.vesselId,
    vesselName: ur.vesselName,
    isLiquid: ur.isLiquid,
    edibleStars: ur.edibleStars,
    darkStars: ur.darkStars
  });
  // Up to v13.30 a chest could light up a Collection recipe in the codex without giving the dish.
  // It comes back off sale, so that nobody orders it before the owner has its ingredients.
  function rescueUR(save) {
    if (!Array.isArray(save.urUnlocked) || !Array.isArray(save.dishes)) return;
    for (const dish of save.dishes) {
      const recipe = D.UR_RECIPES.find(r => r.id === dish.id);
      if (!recipe) continue;
      // A dish that gets a star it did not have (the sixth): a price still at the old top is one the player never raised, and goes to the new top.
      const rose = (dish.edibleStars || 0) < recipe.edibleStars, was = rose && D.getDishMaxPrice(dish), at = save.menu?.[dish.id];
      Object.assign(dish, urDish(recipe));
      if (rose && at && at.price === was) at.price = D.getDishMaxPrice(dish);
      if (at && at.price > D.getDishMaxPrice(dish)) at.price = D.getDishMaxPrice(dish);   // a recipe that got cheaper (new ingredients): never above its new top
    }
    // Three collection recipes became ultra-rare. Whoever learned one has found it: it counts in the codex, and no card tells of it.
    if (!Array.isArray(save.rares)) save.rares = [];
    for (const id of ['ur_04', 'ur_03', 'ur_30']) if (save.urUnlocked.includes(id) && !save.rares.includes(id)) save.rares.push(id);
    const lost = D.UR_RECIPES.filter(r => save.urUnlocked.includes(r.id) && !save.dishes.some(d => d.id === r.id));
    if (!lost.length) return;
    save.menu ||= {};
    for (const ur of lost) {
      save.dishes.unshift(urDish(ur));
      save.menu[ur.id] = { active: false, price: D.calcSuggestedPrice(ur.edibleStars, ur.steps, true, ur.materials) };
    }
    save.events = [_t`🌟 已补回 收藏菜谱：${lost.map(r => r.name).join(_t('、'))}。在「菜单定价」里可以上架`, ...(save.events || [])].slice(0, 4);
  }
  // Dish names are shown inside HTML everywhere, so characters that mean something there stay out of them.
  function plainName(text) { return String(text ?? '').replace(/[<>"]/g, ''); }
  // Quick items left the game in v13.51. Those a player still holds, readied ones too, are bought back at their old price.
  function repayBelt(save) {
    const { combatInv, primed } = save.adv || {}, price = { medkit: 60, stim: 90, emp_trap: 95, smoke_warp: 80 };
    const held = id => Math.max(0, Math.trunc(Number(combatInv?.[id])) || 0) + (primed?.[id] ? 1 : 0);
    const gold = Object.keys(price).reduce((sum, id) => sum + held(id) * price[id], 0);
    if (save.adv) { delete save.adv.combatInv; delete save.adv.primed; }
    if (!gold) return;
    save.gold = (Number(save.gold) || 0) + gold;
    const social = save.social = save.social && typeof save.social === 'object' ? save.social : {};
    (social.mail = Array.isArray(social.mail) ? social.mail : []).unshift({ id: 'belt-repaid', tab: 'official', kind: 'notice', title: _t('🧰 快捷道具已取消'), text: _t`你持有的快捷道具已按原价换成 ${gold} 金币。`, at: Date.now(), read: false });
  }
  // Up to v14.18 the pan of the five bosses could be unlocked and taken apart. Whoever lost it that way gets one back, once, with a letter. It works without an account.
  function returnPan(save) {
    const a = save.adv, id = 'star_pan';
    if (save.panBack || !save.rares?.includes(id) || a.gearInv[id] || Object.values(a.equip || {}).includes(id)) return;
    save.panBack = true;
    window.RIFT_ADVENTURE.gainGear(a, id);
    const social = save.social = save.social && typeof save.social === 'object' ? save.social : {};
    (social.mail = Array.isArray(social.mail) ? social.mail : []).unshift({ id: 'pan-back', tab: 'official', kind: 'notice', title: _t('🍳 陨铁星空锅回来了'), text: _t('陨铁星空锅是奇珍，不应该能被拆掉。我们补回了一口，放在装备仓库里。它不占格子，以后也拆不掉。'), at: Date.now(), read: false });
  }
  // What is new, once, in the official mail of a player who was here before. A new game starts with it read.
  function tellNews(save) {
    const had = save.news;
    if (had === '14.17') return;
    save.news = '14.17';
    const social = save.social = save.social && typeof save.social === 'object' ? save.social : {};
    social.mail = Array.isArray(social.mail) ? social.mail : [];
    // Oldest first: each goes on top of the one before. A save that was told about a release gets only the later ones.
    [['14.15', _t('🎉 v14.15 更新啦'), _t('🟥 地毯来了：铺在地上，桌子和摆设都能压在上面。\n🏆 名声改成餐厅评分：看最近客人吃的菜、满意度和店里装潢。老店先保留现在的名声，接待 300 位客人后开始变化。\n⭐ 自研菜现在有机会做到 6 星。')],
      ['14.16', _t('🎉 v14.16 更新啦'), _t('🐡 疯狂娱乐周来了！每个月会有一周，活动首领换成一只怪家伙。1 月 2 日中午 12 点先登场的是「憋气河豚」，挑战不限次数，打赢能拿到纪念挂饰，还有它的一句借口。\n🍜 口感分里外了：每种手法只影响外层或里层，可以做出「外脆里糯」。同一层里相反的口感会互相抵消。\n✨ 奇珍可以下厨了：巡航找到过的奇珍，5 级工厂能复制，拿来做菜。\n🏭 高阶加工配方提早一级开放。')],
      ['14.17', _t('🎉 v14.17 更新啦'), _t('📅 每周活动改成每周六中午 12:00（UTC+8）换新，首领、排行和奖励结算一起换。\n⏰ 这一周提早到 1 月 2 日中午结算，已有的成绩和奖励照算。')]
    ].forEach(([v, title, text]) => {
      if ((had && v <= had) || social.mail.some(m => m.id === 'news-' + v) || (social.gone || []).includes('news-' + v)) return;
      social.mail.unshift({ id: 'news-' + v, tab: 'official', kind: 'notice', title, text, at: Date.now(), read: false });
    });
  }
  // state.story (story.js). Since v14.14 every level has its scene, and the list says v: 2. In a list from before, two scenes stand under the levels they moved to
  // (f9 is f8 now, f23 is f17). Such a save gets fill: story.js puts the scenes of the levels it has reached in the list, once, so they do not all play.
  // plan: it read the opening of then, which had no plan in it, and is shown the short card of the plan once. old: a save from before the story (loadState).
  // A v2 list that an older version tidied has lost its v: an id that only v2 has tells it. story.js merges two lists with this too (RIFT_GAME.tidyStory).
  const STORY_MOVED = { f9: 'f8', f23: 'f17' }, STORY_NEW = ['plan', 'f2', 'f4', 'f6', 'f8', 'f10', 'f12', 'f14', 'f16', 'f17', 'f18', 'f20', 'f21', 'f22', 'f24', 'f25'];
  function tidyStory(raw) {
    const tale = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, ids = list => (Array.isArray(list) ? list : []).filter(x => typeof x === 'string' && x.length < 20);
    const two = tale.v === 2 || [...ids(tale.seen), ...ids(tale.held)].some(id => STORY_NEW.includes(id)), before = tale.old === true, late = !two && !before;
    const scenes = list => [...new Set(ids(list).map(id => two ? id : STORY_MOVED[id] || id))].slice(0, 99), read = scenes(tale.seen), wait = scenes(tale.held).filter(id => !read.includes(id));
    return { v: 2, seen: read, ...(wait.length ? { held: wait } : {}), ...(before ? { old: true } : {}), ...(late || tale.fill === true ? { fill: true } : {}),
      ...((late && read.includes('open')) || tale.plan === true ? { plan: true } : {}) };
  }
  // The steps of the main quest (guide.js), set by set. v14.32 sorted them anew: one set for each of the first four levels. A set goes on behind the steps that were done before, in any
  // of the old sets, and a set that was finished stays finished.
  const GUIDE_BEFORE = ['first catch dish guest spend', 'hire pot range soup pantry stock upgrade daily floor table', 'gear boss skill slot craft win haul', 'sow reap fix level helper robot swap'].map(x => x.split(' '));
  const GUIDE_SETS = ['guest table moss upgrade floor', 'hire dish season crew pot soup star cook earn floor4', 'catch spend gear boss daily floor3 skill slot craft win haul', 'first sow range sell pantry stock floor2 reap fix level helper robot swap'].map(x => x.split(' '));
  // v14.32 had these; then the first own dish came right after the chef, and four goals on the way to level 5 were added. A paced diner that had finished the staff goes on with them.
  const GUIDE_V7 = GUIDE_SETS.map((list, ch) => ch === 1 ? ['hire', 'crew', 'dish', 'pot', 'soup'] : list);
  // v8 had no step for seasoning, the third of the diner's set. Whoever has built the pot or gone further does not go back for it.
  const GUIDE_V8 = GUIDE_SETS.map(list => list.filter(id => id !== 'season'));
  function regroup(at, before = GUIDE_BEFORE, more = false) {
    const done = new Set(before.flatMap((list, ch) => list.slice(0, at[ch])));
    if (done.has('pot') || done.has('soup')) done.add('season');
    return GUIDE_SETS.map((list, ch) => { const next = list.findIndex(id => !done.has(id)); return next < 0 || (at[ch] >= before[ch].length && !more) ? list.length : next; });
  }
  function normalizeExplore(save) {
    rescueUR(save);
    for (const d of Array.isArray(save.dishes) ? save.dishes : []) if (d) { d.name = plainName(d.name) || _t('无名料理'); if (!d.isUR) _t.own?.(d.name); }
    // The report on the time away is only a card now. Older saves kept a copy of each one as mail.
    if (Array.isArray(save.social?.mail)) save.social.mail = save.social.mail.filter(m => !(m?.tab === 'game' && String(m.title).startsWith('🌙')));
    // Up to v14.42 the news of a release lay under 游戏 and the letters of regulars had a tab of their own. News is 官方 now, whatever comes from inside the game is 游戏.
    for (const m of save.social?.mail || []) {
      if (m?.tab === 'letters') m.tab = 'game';
      else if (m?.tab === 'game' && (/^(news-|belt-repaid$|pan-back$)/.test(m.id) || String(m.title).startsWith('🏆'))) m.tab = 'official';
    }
    // The seat cap is gone. Levels bought for it become levels of the skill that took its place. Imported files come through here too.
    const { seats: seatLv, ...ups } = save.upgrades || {};
    save.upgrades = Object.assign({ chef: 1, thrift: Math.max(1, Math.min(D.UPGRADES.thrift.max, seatLv || 1)), decor: 0, gatherSpeed: 1, gatherQty: 1 }, ups);
    save.books = tidyBooks(save.books);
    save.farmLv = Math.max(1, Math.min(D.FARM.levels.length, Math.trunc(Number(save.farmLv)) || 1));
    save.farmScraps = Math.max(0, Math.trunc(Number(save.farmScraps)) || 0);
    const F = D.FARM, whole = (v, max) => Math.max(0, Math.min(max, Math.trunc(Number(v)) || 0)), obj = v => v && typeof v === 'object' && !Array.isArray(v);
    save.farmHalls = whole(save.farmHalls, F.halls.length);
    save.farmHelpers = whole(save.farmHelpers, F.helper.hire.length);
    const grow = F.halls.slice(0, save.farmHalls).filter(h => h.kind === 'grow').length * F.hallPlots;
    // The most one batch can hold: the best factory level, and for plots the longest row of batches.
    const top = F.levels.length, mostGrown = id => D.growPlan(id, top).count * Math.max(...F.bulk.sizes), mostMade = id => D.makePlan(id, top).count * Math.max(...F.bulk.sizes);
    // Up to v13.95 every load cut a plot to 99 pieces and a machine to 9. No batch holds exactly that many by itself, and how long it takes says
    // which factory level planted it and how many batches it was, so what was cut off comes back. Tier VI took 1440 minutes up to v14.02;
    // a machine made half as much of V and VI up to v14.04. The minutes are those of that time, not of today: data.js made V and VI quicker in v14.12.
    const cutTimes = { grow: { 4: [400], 5: [960, 1440] }, make: { 4: [240], 5: [720] } };
    const uncut = (id, n, ms, cut, plan, sizes) => {
      if (n !== cut) return n;
      const times = cutTimes[plan === D.growPlan ? 'grow' : 'make'][D.ITEMS[id].tier] || [plan(id).minutes], part = plan === D.makePlan && D.ITEMS[id].tier > 3 ? .5 : 1;
      const fits = F.levels.flatMap((l, i) => sizes.flatMap(k => times.some(t => Math.abs(t * l.speed * k * 60000 - ms) < 1000) ? [plan(id, i + 1).count * k * part] : [])).filter(x => x > cut);
      return fits.length ? Math.min(...fits) : n;
    };
    if (Array.isArray(save.farm)) save.farm = save.farm.slice(0, F.plots + grow).map(p => {
      if (!D.growPlan(p?.id) || !Number.isFinite(p.end) || p.end < 0) return { id: 'blue_corn', end: 0 };
      const out = { id: p.id, end: p.end };
      if (p.n > 0 && p.ms > 0) Object.assign(out, { n: uncut(p.id, Math.min(mostGrown(p.id), Math.trunc(p.n)), p.ms, 99, D.growPlan, F.bulk.sizes), ms: Math.trunc(p.ms) });
      if (F.bulk.sizes.includes(p.x) && p.x > 1) out.x = p.x;
      if (p.auto && D.ITEMS[p.id].tier <= F.helper.upTo[save.farmLv - 1]) Object.assign(out, { auto: true, own: [p.own, p.id].find(id => D.growPlan(id) && !D.growPlan(id).quick) || F.free });
      if (out.auto && F.bulk.sizes.includes(p.ownN) && p.ownN > 1) out.ownN = p.ownN;
      if (out.auto && ['order', 'less', 'corn'].includes(p.why)) out.why = p.why;
      return out;
    });
    // Every plot of a hall is there from the day it opens.
    if (grow && Array.isArray(save.farm)) while (save.farm.length < F.plots + grow) save.farm.push({ id: F.free, end: 0 });
    save.makers = (Array.isArray(save.makers) ? save.makers : []).map(m => D.makePlan(m?.id) && m.end > 0 && m.ms > 0 && m.n > 0 ? { id: m.id, end: m.end, n: uncut(m.id, Math.min(mostMade(m.id), Math.trunc(m.n)), m.ms, 9, D.makePlan, [1]), ms: m.ms } : { end: 0 });
    const goods = o => Object.fromEntries(Object.entries(obj(o) ? o : {}).filter(([id, n]) => D.ITEMS[id] && n > 0));
    save.farmLost = goods(save.farmLost);
    save.farmBought = goods(save.farmBought);
    save.farmMissed = whole(save.farmMissed, 1e6);
    save.farmOrder = obj(save.farmOrder) && Object.keys(goods(save.farmOrder.need)).length ? { need: goods(save.farmOrder.need), got: goods(save.farmOrder.got) } : null;
    const swaps = obj(save.swaps) && Array.isArray(save.swaps.list) ? save.swaps : { day: 0, list: [] };
    // Until v14.01 an order asked for certain foods. Those are dropped, and the board is filled again on the next visit.
    const paidInFeed = swaps.list.filter(o => o?.feed > 0).map(o => ({ feed: Math.ceil(Number(o.feed)), get: goods(o.get), ...(o.done ? { done: true } : {}) })).filter(o => Object.keys(o.get).length);
    save.swaps = { day: paidInFeed.length < swaps.list.length ? 0 : Number(swaps.day) || 0, seen: Number(swaps.seen) || 0, list: paidInFeed };
    if (save.labDraft) save.labDraft = cleanDraft(save.labDraft);
    save.cruiseActive = !!save.cruiseActive;
    const g = obj(save.guide) ? save.guide : {};
    // v13.52 had 11 steps in one line: the first three are the opening now, the next four begin the diner's set. What else was done counts at once.
    const was = whole(g.at, 10), now = [3, 4, 5, 6, 7, 8, 9].includes(g.v), sets = now && Array.isArray(g.at) ? [0, 1, 2, 3].map(i => whole(g.at[i], 99)) : was < 3 ? [0, 0, 0, 0] : [5, Math.min(4, was - 3), 0, 0];
    const seen = now && Array.isArray(g.seen) ? g.seen.slice(0, 4).map(x => Number.isInteger(x) ? x : -1) : [];
    if (g.v === 3 && sets[1] > 3) { sets[1]++; delete seen[1]; }   // v13.54 had no step for buying food, the fifth of the diner
    const owedEnergy = whole(g.bank, 99);   // up to v13.63 a reward above the store waited here
    if (now && g.v < 5 && sets[0] === 4) sets[0] = 5;   // up to v13.63 the opening had four steps
    if (now && g.v < 6) { if (sets[1] > 4) sets[1]++; if (sets[1] >= 4) delete seen[1]; }   // up to v13.100 the diner's set had no step for the stock page, now its fifth
    if (g.v === 7) { const goals = !!save.paced && !(save.floor > 3); sets.splice(0, 4, ...regroup(sets, GUIDE_V7, goals)); delete seen[1]; if (goals) delete g.done; }
    else if (g.v === 8) sets.splice(0, 4, ...regroup(sets, GUIDE_V8));
    else if (g.v !== 9) { sets.splice(0, 4, ...regroup(sets)); seen.length = 0; }
    save.guide = { v: 9, at: sets, seen, n: Object.fromEntries(Object.entries(obj(g.n) ? g.n : {}).filter(([, n]) => n > 0)), ...(g.done ? { done: true } : {}), ...(g.off ? { off: true } : {}), ...(Number.isInteger(g.ease) ? { ease: whole(g.ease, 5) } : {}),
      ...(Array.isArray(g.talk) && g.talk.length ? { talk: [...new Set(g.talk.filter(x => typeof x === 'string' && x.length < 20))].slice(0, 99) } : {}) };   // talk: the talks already heard
    save.story = tidyStory(save.story);
    if (QU) save.quests = QU.normalize(save.quests, save.quests ? [] : storiesTold());
    const le = obj(save.lessons) ? save.lessons : {};
    save.lessons = { got: [...new Set((Array.isArray(le.got) ? le.got : []).filter(x => typeof x === 'string' && x.length < 30))], n: Object.fromEntries(Object.entries(obj(le.n) ? le.n : {}).filter(([, n]) => n > 0)), ...(typeof le.on === 'string' ? { on: le.on } : {}) };
    // What the main quest counted before there were lessons is not asked for again.
    for (const [k, n] of Object.entries(save.guide.n)) if (!(save.lessons.n[k] >= n)) save.lessons.n[k] = n;
    const cooked = (save.dishes || []).filter(d => !d?.isUR).length;
    if (cooked > (save.lessons.n.cook_dish || 0)) save.lessons.n.cook_dish = cooked;
    save.had = obj(save.had) ? save.had : {};
    // Found likes: only hidden likes of real foods stay, in the order of the table. A broken record is dropped, never an error.
    save.finds = Object.fromEntries(Object.entries(obj(save.finds) ? save.finds : {}).flatMap(([id, r]) => {
      if (!D.ITEMS[id] || !obj(r)) return [];
      const hid = D.hiddenLikes(id), pick = (all, k) => [...all].filter(x => typeof r[k] === 'string' && r[k].includes(x)).join('');
      const f = pick(hid.f, 'f'), t = pick(hid.t, 't'), n = pick(f + t, 'n');
      return f || t ? [[id, { ...(f ? { f } : {}), ...(t ? { t } : {}), ...(n ? { n } : {}) }]] : [];
    }));
    // What each level opens. Only a save that says `all` stays open: a new game is never made `all` here (loadState does that for a save without `open`).
    const op = obj(save.open) ? save.open : {}, lastLevel = D.FLOORS.length;
    save.open = { all: op.all === true, foods: [...new Set((Array.isArray(op.foods) ? op.foods : []).filter(id => typeof id === 'string' && D.OPEN_FOODS[id]))],
      gifts: [...new Set((Array.isArray(op.gifts) ? op.gifts : []).filter(n => Number.isInteger(n) && n > 1 && n <= lastLevel))].sort((a, b) => a - b),
      feats: [...new Set((Array.isArray(op.feats) ? op.feats : []).filter(id => D.FEATURE_IDS.includes(id)))],
      ...(Array.isArray(op.taken) && op.taken.some(k => /^boss\d?_d[1-4]$/.test(k)) ? { taken: [...new Set(op.taken.filter(k => /^boss\d?_d[1-4]$/.test(k)))] } : {}),   // first-win gifts of the bosses already given (bossKey of the boss and difficulty)
      ...(obj(op.part) && Object.keys(op.part).length ? { part: Object.fromEntries(Object.entries(op.part).map(([lv, n]) => [whole(lv, lastLevel), whole(n, 9)]).filter(([lv, n]) => lv > 1 && n > 0)) } : {}) };
    // v14.14 moved pieces to higher levels. Sorted once: a save without keptAt (written before v14.14; loadState drops the default) is sorted at its level now, a new game has 0.
    // keptAt is outside `open`, so a version before v14.14 that tidies `open` leaves it alone, and keep is worked out from it again every time. A cloud copy of an older version has no
    // keptAt and is sorted at its own level when it comes in; switchSave first joins the keep of this device (mergeOpen).
    save.keptAt = Number.isInteger(save.keptAt) ? whole(save.keptAt, lastLevel) : Math.min(lastLevel, whole(save.floor, lastLevel - 1) + 1);
    const keep = [...new Set([...(Array.isArray(op.keep) ? op.keep : []).filter(k => Object.hasOwn(OPEN_BEFORE, k)), ...Object.keys(OPEN_BEFORE).filter(k => OPEN_BEFORE[k] <= save.keptAt)])];
    if (keep.length) save.open.keep = keep;
    // How far the lab has opened (D.LAB_STEPS), and the dishes made on the way. A diner that had the lab before the steps came keeps all of it.
    const hadLab = !(save.paced > 0) || save.open.all || save.open.feats.includes('lab') || (save.dishes || []).some(d => d && !d.isUR) || !!save.labDraft?.pot?.length;
    save.labStep = save.labStep > 0 ? Math.min(D.LAB_ALL, Math.trunc(save.labStep)) : hadLab ? D.LAB_ALL : 1;
    save.labMade = Math.max(0, Math.trunc(Number(save.labMade)) || 0);
    // A diner from before the paced levels closes nothing. It stands outside `open` like keptAt, so an older version leaves it alone.
    if (save.paced > 0) save.paced = Number(save.paced); else { delete save.paced; save.open.feats = [...new Set([...save.open.feats, ...D.PACED_FEATURES])]; }
    save.levelPacks = [...new Set((Array.isArray(save.levelPacks) ? save.levelPacks : []).map(String).filter(k => D.LEVEL_PACKS[k]))];
    save.levelThings = [...new Set((Array.isArray(save.levelThings) ? save.levelThings : []).filter(n => Number.isInteger(n) && D.LEVEL_THINGS[n]))].sort((a, b) => a - b);
    window.RIFT_FUN?.back(save);                       // before the record of the fun week is read: an older version may have dropped it
    save.honors = window.RIFT_HONORS.normalize(save.honors);
    save.duel = window.RIFT_DUEL.normalize(save.duel);
    // Up to v13.40 there were two energies and a can that filled one of them. They are one now, and such a save starts like a new one.
    // Cans still in the box are used up at once. A clock that was set back does not lock the refill.
    if (!Number.isFinite(save.energyAt)) save.energy = D.ENERGY.start;
    save.energy = whole(save.energy, ENERGY_HELD) + owedEnergy;
    save.energyAt = Number.isFinite(save.energyAt) ? Math.min(save.energyAt, energySlot()) : energySlot();
    delete save.teleEnergy; delete save.regenLeft;
    const cans = list => Array.isArray(list) ? list.filter(it => { if (it?.id !== 'sup:energy') return true; save.energy = Math.max(save.energy, Math.min(D.ENERGY.most, save.energy + 5 * (it.count || 1))); return false; }) : list;
    if (Array.isArray(save.boxes)) save.boxes = save.boxes.map(cans);
    save.staging = cans(save.staging);
    if (!save.bestGrades || typeof save.bestGrades !== 'object' || Array.isArray(save.bestGrades)) save.bestGrades = {};
    save.gradeTimes = Object.fromEntries(Object.entries(save.gradeTimes && typeof save.gradeTimes === 'object' ? save.gradeTimes : {}).filter(([, sec]) => Number.isFinite(sec) && sec > 0));
    if (!save.bestTimes || typeof save.bestTimes !== 'object') save.bestTimes = {};
    save.handWeek = Object.fromEntries(Object.entries(save.handWeek && typeof save.handWeek === 'object' && !Array.isArray(save.handWeek) ? save.handWeek : {}).filter(([, week]) => Number.isInteger(week)));   // old saves have none: no record is made up
    for (const u of D.UTENSILS) grantStove(save, u);
    const old = Math.trunc(Number(save.exploreLv)) || 1;
    if (old > 3) save.legacyExploreLv = old;
    save.exploreLv = Math.max(1, Math.min(3, old));
    // Older boxes line up side by side in the long case, so every item keeps its place.
    save.boxes = Array.isArray(save.boxes) ? save.boxes : [[]];
    if (save.boxV !== BOX_VERSION) {
      // The 6-row case of version 1 becomes 9 rows with at least the same number of cells.
      if (!(save.boxV >= 2)) {
        const oldCols = Math.max(12, Math.trunc(Number(save.bagCols)) || 0, save.boxes.length * 6);
        save.bagCols = Math.min(BAG_MAX, Math.max(BAG_START, Math.ceil(oldCols * 6 / BAG_ROWS)));
      }
      // Every item is stacked and packed again with its present size. Materials that no longer fit go home to the store, so nothing is lost and no trip is stopped.
      const totals = new Map(), items = [], over = {}; let uid = Math.max(Math.trunc(Number(save.nextUid)) || 1, 1);
      for (const it of save.boxes.flat()) if (it && boxDef(it.id)) totals.set(it.id, (totals.get(it.id) || 0) + (it.count || 1));
      for (const [id, all] of totals) for (let left = all, cap = D.getStackCap(id); left > 0; left -= cap) items.push({ uid: uid++, id, count: Math.min(left, cap) });
      save.nextUid = uid;
      save.boxes = [packBox(items, Math.min(BAG_MAX, Math.max(BAG_START, Math.trunc(Number(save.bagCols)) || 0)), over)];
      for (const st of over.staging || []) if (isGoods(st.id)) (save.staging = Array.isArray(save.staging) ? save.staging : []).push(st); else (save.vault ||= {})[st.id] = (save.vault[st.id] || 0) + st.count;
      save.staging = (Array.isArray(save.staging) ? save.staging : []).filter(st => boxDef(st.id)).map(st => ({ ...st, shape: D.normalizeShape(boxDef(st.id).shape) }));
      save.boxV = BOX_VERSION;
    }
    save.bagCols = Math.min(BAG_MAX, Math.max(BAG_START, Math.trunc(Number(save.bagCols)) || 0));
    save.boxes = [save.boxes.flat().filter(Boolean)];
    if (!Array.isArray(save.plans)) save.plans = [];
    save.gear = { weapon: 0, armor: 0, ...(save.gear && typeof save.gear === 'object' ? save.gear : {}) };
    for (const k of ['weapon', 'armor']) save.gear[k] = Math.max(0, Math.min(D.GEAR[k].max, Math.trunc(Number(save.gear[k])) || 0));
    save.boost = Math.max(0, Math.trunc(Number(save.boost)) || 0);
    delete save.activeBox;
    repayBelt(save);
    tellNews(save);
    save.adv = window.RIFT_ADVENTURE.grow(window.RIFT_ADVENTURE.normalize(save.adv), save.unlockedUtensils || []);
    returnPan(save);
    // A save from before floor levels gets the smallest floor that holds all its furniture.
    const fits = n => (save.layout || []).every(f => f.x < D.FLOORS[n].cols && f.y < D.FLOORS[n].rows);
    save.floor = Math.min(D.FLOORS.length - 1, Math.max(0, Math.trunc(Number(save.floor)) || 0));
    while (save.floor < D.FLOORS.length - 1 && !fits(save.floor)) save.floor++;
    if (!Array.isArray(save.ownedFloors)) save.ownedFloors = ['checker'];
    if (!save.ownedFloors.includes('checker')) save.ownedFloors.push('checker');
    if (!D.FLOOR_STYLES?.some(f => f.id === save.floorStyle)) save.floorStyle = 'checker';
    if (!save.ownedFloors.includes(save.floorStyle)) save.ownedFloors.push(save.floorStyle);
    if (!Number.isInteger(save.bossSprite) || save.bossSprite < 0 || save.bossSprite > 15) save.bossSprite = 8;
    if (typeof save.bossPicked !== 'boolean') save.bossPicked = false;
    save.dinerName = D.DINER_NAME.read(save.dinerName);
    if (!save.staffMarket || typeof save.staffMarket !== 'object' || !Array.isArray(save.staffMarket.list)) {
      save.staffMarket = { hourIdx: -1, list: [] };
    }
    const w = save.walls = Object.assign(defaultState().walls, save.walls && typeof save.walls === 'object' ? save.walls : {});
    for (const [key, list] of [['base', D.WALL_BASES], ['paper', D.WALL_PAPERS], ['color', D.WALL_COLORS]]) if (!list.some(x => x.id === w[key])) w[key] = list[0].id;
    if (!Array.isArray(w.owned)) w.owned = [];
    if (!Array.isArray(w.items)) w.items = [];
    if (!w.inv || typeof w.inv !== 'object') w.inv = {};
    w.items = w.items.filter(n => D.WALL_ITEMS.some(x => x.id === n.id) && 'LR'.includes(n.side) && Number.isInteger(n.slot));
    // Before v13.3 a front had only a style number. The default id must not win over it.
    const oldFront = save.front && typeof save.front === 'object' ? save.front : {};
    const fr = save.front = Object.assign(defaultState().front, oldFront);
    if (!oldFront.styleId && Number.isInteger(oldFront.style)) delete fr.styleId;
    fr.doorSide = fr.doorSide === 'L' ? 'L' : 'R';
    if (!Array.isArray(fr.ownedStyles)) fr.ownedStyles = ['wood'];
    if (!fr.inv || typeof fr.inv !== 'object') fr.inv = {};
    if (!Array.isArray(fr.items)) fr.items = [];
    const stMatch = D.FRONT_STYLES.find(s => s.id === fr.styleId) || D.FRONT_STYLES.find(s => s.style === fr.style) || D.FRONT_STYLES[0];
    fr.styleId = stMatch.id; fr.style = stMatch.style;
    if (!fr.ownedStyles.includes(fr.styleId)) fr.ownedStyles.push(fr.styleId);
    fr.items = fr.items.filter(n => (D.OUTDOOR_ITEMS.some(x => x.id === n.id) || D.FURNITURE.some(x => x.id === n.id && x.outdoor)) && Number.isInteger(n.x) && Number.isInteger(n.y));
    if (fr.sign) {
      fr.inv.o_sign = (fr.inv.o_sign || 0) + 1;
      delete fr.sign;
    }
    if (fr.menu) {
      fr.inv.o_menu = (fr.inv.o_menu || 0) + 1;
      delete fr.menu;
    }
    if (!Array.isArray(save.staff)) save.staff = [];
    matchStaffNames(save);
    splitWaiterLevels(save);
    raiseWages(save);
    // The market's own auto-buy switch became a tick on every dish of the menu, on by default.
    if (save.market?.autoBuy) {
      const { enabled, recipeIds } = save.market.autoBuy, picked = (Array.isArray(recipeIds) ? recipeIds : []).map(String);
      delete save.market.autoBuy;
      if (enabled && picked.length) for (const d of save.dishes || []) {
        if (save.menu?.[d.id] && !picked.includes(String(d.id))) save.menu[d.id].auto = false;
      }
      if (!enabled) {
        save.market.chefOrder = false;
        if ((save.staff || []).some(e => e.role === 'chef')) save.events = [_t('🧑‍🍳 自动进货是关着的。想打开，去「食材市场」'), ...(save.events || [])].slice(0, 4);
      }
    }
    // Older saves may hold prices above the dish cap.
    for (const d of save.dishes || []) {
      const m = save.menu?.[d.id];
      if (m) m.price = save.priceV !== 3 && m.price === D.oldSuggestedPrice(d) ? D.getDishMaxPrice(d) : Math.min(m.price, D.getDishMaxPrice(d));
    }
    save.priceV = 3;   // v13.59 wrote 2 without moving the prices
    if (!Array.isArray(save.dirtyTables)) save.dirtyTables = [];
    if (!Array.isArray(save.queue)) save.queue = [];
    if (!Array.isArray(save.guests)) save.guests = [];
    if (!Array.isArray(save.checkoutQueue)) save.checkoutQueue = [];
    if (!save.posts || typeof save.posts !== 'object') save.posts = { boss: null, chef: null, waiter: null };
    else save.posts = Object.assign({ boss: null, chef: null, waiter: null }, save.posts);
    if (!Number.isFinite(save.lastStaffMin)) save.lastStaffMin = 0;
    save.layout ||= defaultState().layout;
    if (!save.layout.some(n => n.id === 'f_counter')) {
      const { cols, rows } = D.FLOORS[save.floor];
      let spot = null;
      for (let y = 0; y < rows && !spot; y++) for (let x = cols - 1; x >= 0 && !spot; x--) {
        if (!save.layout.some(n => !D.isRug(n) && D.covers(n, x, y))) spot = { x, y };
      }
      spot ||= { x: cols - 1, y: 0 };
      save.layout.unshift({ uid: save.nextUid++, id: 'f_counter', x: spot.x, y: spot.y, rot: 0 });
    }
    fixCashier(save);
    const fit = D.fitLargePieces(save.layout, D.FLOORS[save.floor], save.posts, save.front, save.furnitureInv ||= {});
    save.layout = fit.layout;
    if (fit.moved || fit.stored) save.placementNotice = { moved:fit.moved, stored:fit.stored };
    const a = save.ambush;
    if (!a || !save.cruiseActive || !Number.isInteger(a.enemy) || !threats[a.enemy] ||
        !Number.isInteger(a.level) || a.level < 1 || a.level > 5) save.ambush = null;
    save.boxGold = Math.max(0, Math.floor(save.boxGold || 0));
    save.closed = !!save.closed;
    if (!save.equip || typeof save.equip !== 'object') save.equip = {};
    if (!Array.isArray(save.ownedEquip)) save.ownedEquip = [];
    // New-dish reputation remembers what it rewarded. An old save counts the dishes it already has, without paying for them.
    const fn = save.fameNew;
    if (!fn || !Array.isArray(fn.seen) || !fn.foods || typeof fn.foods !== 'object') save.fameNew = seedFameNew(save.dishes);
    // The rating (D.FAME). A save from before it has no ratings: it collects its first guests before its reputation moves, so nothing falls on the first day.
    // Marks that are not marks are dropped. The reputation itself is never cut, not even above D.FAME.top.
    if (typeof save.ratings !== 'string') { save.ratings = ''; save.rateHold = D.FAME.guests; }
    save.ratings = [...save.ratings].filter(ch => D.FAME.marks.includes(ch)).join('').slice(-D.FAME.guests);
    save.rateHold = whole(save.rateHold, D.FAME.guests);
    const fd = obj(save.fameDay) ? save.fameDay : {};
    save.fameDay = { day: typeof fd.day === 'string' ? fd.day : '', base: Math.max(0, Number(fd.base) || 0), lost: Math.max(0, Number(fd.lost) || 0) };
    delete save.fameLoss;
    return save;
  }

  // Attack losses come only from the active box. Gold-tier and rarer finds are never taken.
  function supplies(count, random = false) {
    const stacks = activeItems().filter(it => D.ITEMS[it.id]?.tier <= 2).map(it => ({ it, left: it.count || 1 }));
    stacks.sort((a,b) => D.ITEMS[a.it.id].tier - D.ITEMS[b.it.id].tier || b.left - a.left);
    const lines = [];
    while (count && stacks.length) {
      const k = random ? Math.floor(Math.random() * stacks.length) : 0;
      const { it } = stacks[k];
      const line = lines.find(x => x.uid === it.uid);
      if (line) line.qty++;
      else lines.push({ uid: it.uid, id: it.id, qty: 1 });
      if (!--stacks[k].left) stacks.splice(k, 1);
      count--;
    }
    const totals = {};
    for (const x of lines) totals[x.id] = (totals[x.id] || 0) + x.qty;
    return { lines, missing: count, text: Object.entries(totals).map(([id, qty]) => D.ITEMS[id].name + ' ×' + qty).join(_t('、')) };
  }
  function spend(plan) {
    if (!plan.lines.length) return;
    for (const { uid, qty } of plan.lines) {
      const it = activeItems().find(x => x.uid === uid);
      it.count = (it.count || 1) - qty;
    }
    setActiveItems(activeItems().filter(x => x.count !== 0));
    selectedUid = null;
  }
  // A lost fight costs either storage-box gold or storage-box materials. Restaurant gold is never touched.
  function loseAmbush(enemy) {
    const max = D.getDefeatLoss(state.ambush.level, state.rep);
    const plan = supplies(max.items, true);
    const gold = Math.min(state.boxGold || 0, max.gold);
    if (gold && (!plan.lines.length || Math.random() < .5)) {
      state.boxGold -= gold;
      return finishAmbush(_t('迎战失败 · ') + enemy.goldLoss + _t('收纳箱里的 ') + gold + _t(' 金币'));
    }
    if (!plan.lines.length) return finishAmbush(_t('迎战失败 · 收纳箱里没有可损失的钱或物件'));
    spend(plan);
    finishAmbush(_t('迎战失败 · ') + enemy.itemLoss + _t('收纳箱里的') + plan.text);
  }
  function fleeCost(enemy) {
    const times = D.FOUND[state.ambush.level - 1], plan = supplies((enemy.loss || 0) * times);
    const gold = Math.min(state.boxGold || 0, (enemy.gold || 0) + Math.floor(plan.missing / times) * 5);
    if (enemy.gold && !gold) Object.assign(plan, supplies(times));
    return { plan, gold, text: [plan.text, gold ? _t('收纳箱里的 ') + gold + _t(' 金币') : ''].filter(Boolean).join(_t('、')) || _t('没有可损失的物资') };
  }
  // The drop table is one level up. The fight itself follows the level, not the best possible drop.
  function ambushProfile(level) {
    const rewards = level===5 ? D.TOP_AMBUSH : D.getExploreLevelDef(level+1);
    return { rewards, difficulty: D.ENCOUNTERS[level - 1] };
  }
  const threatFoe = enemy => { const A = window.RIFT_ADVENTURE; return A.FOES[enemy] && enemy < 3 ? A.FOES[enemy] : A.MIMIC; };
  // An attack is the same fight as in a ruin: two keys, skills, gear and hearts.
  function fightAmbush() {
    const { enemy, level } = state.ambush, ring = window.RIFT_ADVENTURE.ringFor(threatFoe(enemy), level);
    const b = adventure.fighter(ring.hp);
    startCapture({ enemy: threats[enemy], rewards: ambushProfile(level).rewards, tInfo: ring, battle: b, arena: true });
  }
  function winAmbush(target, taps = 0) {
    const A = window.RIFT_ADVENTURE, b = target.battle, lv = state.ambush.level;
    const quest = state.ambush.quest, raider = state.ambush.enemy < 3;   // read before finishAmbush clears it
    const elapsedSec = Math.max(.1, (target.battle?.spent || 0) / 1000);
    const rating = A.rateBattle({ elapsedSec, maxCombo: b.maxCombo, hits: b.hits, level: lv, misses: b.misses, par: target.tInfo.par, flawless: !b.broken });
    const pays = A.fightXp(lv), xp = Math.max(2, Math.round(pays.explore * rating.mult));
    const dropCount = Math.max(1, Math.round(A.FIGHT_LOOT * rating.mult)) + A.tapBonus(taps);
    const picked = new Set();
    const drops = [];
    let overflowed = false;
    for (let k = 0; k < dropCount; k++) {
      const tier = pickTierFromExplore(target.rewards, Math.random() * 100);
      const pool = foodPool(tier, k === 0 ? [target.enemy.cat] : null, picked);   // the first drop is of the foe's kind; open foods only
      const id = pool[Math.floor(Math.random() * pool.length)];
      picked.add(id);
      const qty = D.found(id, lv);
      const result = addLoot(id, qty);
      if (result.overflowed) overflowed = true;
      markDiscoveredItem(id);
      drops.push({ id, tier, qty, result });
    }
    const goldGain = Math.round((10 + lv * 8) * rating.mult);
    const bxpGain = Math.max(1, Math.round(pays.battle * rating.mult));
    state.boxGold = (state.boxGold || 0) + goldGain;
    state.exploreXp += xp;
    if (state.adv) { state.adv.bxp = (state.adv.bxp || 0) + bxpGain; }
    const bt = state.bestTimes || (state.bestTimes = {});
    const foeKey = 'ambush_' + (target.enemy.name || 'foe') + '_' + lv;
    const isNewRecord = !bt[foeKey] || elapsedSec < bt[foeKey];
    if (isNewRecord) bt[foeKey] = elapsedSec;
    advanceDailyQuest('win_fight', 1);
    drops.sort((a, b) => b.tier - a.tier);
    cue('loot');
    finishAmbush(_t('🏆 击退 ') + target.enemy.name + _t` · 评级 ${rating.grade}` + ` · ⏱️ ${elapsedSec.toFixed(1)}s` + (isNewRecord ? ' ✨ NEW RECORD' : '') + _t(' · 经验 +') + xp + _t(' · 金币 +') + goldGain, true);
    const card = $('stageBox').firstElementChild;
    for (const d of drops) {
      const item = D.ITEMS[d.id];
      const drop = document.createElement('strong');
      drop.style.color = D.TIERS[d.tier].color;
      drop.innerHTML = itemIco(item) + ' ' + D.rarity(d.tier) + ' · ' + item.name + ' ×' + d.qty;
      const dest = document.createElement('span');
      dest.textContent = d.result.text;
      card.appendChild(drop);
      card.appendChild(dest);
    }
    // The mimic in a chest is no raider: it brings no quest.
    const questRow = quest || raider ? questDone('fight', quest) : '';
    if (questRow) (card.querySelector?.('.loot-head') || card).insertAdjacentHTML?.('afterend', questRow);   // under the title: the loot list can be long
    if (overflowed) settleStaging();
    rollRare('fight');
  }

  function showAmbush() {
    const event = state.ambush;
    const enemy = threats[event.enemy];
    markMet('foes' + event.enemy);
    mode = 'ambush';
    candidates = [];
    setScanPadVisible(false);
    const loss = fleeCost(enemy);
    const defeat = D.getDefeatLoss(event.level, state.rep);
    const { rewards, difficulty } = ambushProfile(event.level), ring = window.RIFT_ADVENTURE.ringFor(threatFoe(event.enemy), event.level);
    const odds = rewards.probs.map((p,i) => i >= 3 && p ? D.rarity(i) + ' ' + p + '%' : '').filter(Boolean).join(' · ');
    $('stageBox').innerHTML = D.rarityText(_t`
      <div class="exp-event">
        <div class="exp-alert">⚠ 遭遇袭击 · Lv.${event.level}</div>
        <div class="exp-icon ${event.elite ? 'apex' : ''}">${enemy.icon}</div>
        <strong>${enemy.kind}「${enemy.name}」正在袭击你！</strong>
        <div>战利品 2–9 样 · 品质高一级 · 连点再加<br>${odds}</div>
        <div style="color:${difficulty.color}">${adventure.hardness(ring)} · 生命 ${ring.hp} · 装备和技能都有效</div>
        <div class="exp-loss">逃离损失 · ${loss.text}<br>落败损失 · 仅限收纳箱内的金币（最多 ${defeat.gold}）或 ${defeat.items} 份 I 到 III 级素材</div>
        <div class="exp-actions"><button class="pill-btn amber" id="fight">迎战</button><button class="pill-btn" id="flee">逃离</button></div>
      </div>`);
    $('fight').onclick = () => {
      if (mode !== 'ambush' || event !== state.ambush) return;
      fightAmbush();
    };
    $('flee').onclick = () => {
      if (mode !== 'ambush' || event !== state.ambush) return;
      const now = fleeCost(enemy);
      if (loss.text !== now.text) { showAmbush(); toast(_t('物资已变化，请重新确认')); return; }
      spend(now.plan);
      state.boxGold = Math.max(0, (state.boxGold || 0) - now.gold);
      finishAmbush(_t('已逃离 · ') + now.text);
    };
  }
  // Where the attack keys were when a ring ended. A button that appears at the same height
  // waits two seconds, so leftover taps cannot press it. Buttons clear of them work at once.
  let ringZone = null;
  function noteRing() {
    const boxes = ['triggerPad', 'rightPad'].map(id => $(id)?.getBoundingClientRect?.()).filter(r => r?.height);
    if (boxes.length) ringZone = { top: Math.min(...boxes.map(r => r.top)), bottom: Math.max(...boxes.map(r => r.bottom)), until: Date.now() + 2000 };
  }
  function guardKeys(keys) {
    const left = ringZone ? ringZone.until - Date.now() : 0;
    if (left <= 0) return;
    for (const key of keys) {
      const r = key?.getBoundingClientRect?.();
      if (!r?.height || r.bottom <= ringZone.top || r.top >= ringZone.bottom) continue;
      key.disabled = true;
      key.classList.add('key-wait');
      key.style.setProperty('--wait', left + 'ms');
      setTimeout(() => { key.disabled = false; key.classList.remove('key-wait'); }, left);
    }
  }
  function setArSettling(on) {
    if (on) { noteRing(); requestAnimationFrame(() => guardKeys([$('btnConfirmLoot')])); }   // once the whole card is in place
    if ($('app')?.classList) $('app').classList.toggle('ar-settling', !!on);
  }
  function finishAmbush(message, isWin = false) {
    state.ambush = null;
    activeTarget = null;
    mode = 'loot'; lockDock();
    saveState(); updateHUD(); setScanPadVisible(false); setArSettling(true);
    $('stageBox').innerHTML = _t`
      <div class="loot-card settle-card" style="--rc:${isWin ? '#64d2a3' : '#e67665'}">
        <div class="loot-head">
          <div class="loot-title" id="ambushTitle"></div>
          <button class="pill-btn" id="btnCloseLoot">✕ 关闭</button>
        </div>
        <div class="loot-actions settle-foot">
          <button class="pill-btn on" id="btnConfirmLoot">${isWin ? _t('✓ 确认收获') : _t('✓ 确认')}</button>
        </div>
      </div>`;
    const titleEl = $('ambushTitle');
    if (titleEl) titleEl.textContent = message;
    if ($('btnCloseLoot')) $('btnCloseLoot').onclick = () => restoreExploration();
    if ($('btnConfirmLoot')) $('btnConfirmLoot').onclick = () => restoreExploration();
  }
  function restoreExploration() {
    setArSettling(false);
    cancelAnimationFrame(capRaf);
    cancelAnimationFrame(holeRaf);
    activeTarget = null;
    candidates = [];
    stopDrive();
    riftHoles = [];
    lockedHoleId = null;
    if ($('arHoleLayer')) $('arHoleLayer').innerHTML = '';
    if ($('btnExploreHole')) {
      $('btnExploreHole').disabled = true;
      $('btnExploreHole').textContent = holeKeyText();
      $('btnExploreHole').onclick = null;
    }
    mode = 'idle'; lockDock();
    if (state.ambush) return showAmbush();
    setScanPadVisible(true);
    updateLensHud();
    $('stageBox').innerHTML = radarOn() ? '' : _t('<div class="scan-hint">对准环境，点击下方「🔭 扫描」探测裂隙</div>');
  }
  function specialScan(level) {
    if (state.exploreLv < 3 || state.ambush || radarDrive || mode === 'capture' || settleStaging()) return;
    const cost = D.getSpecialScanCost(level);
    if (state.gold < cost) { toast(_t('金币不足，Lv.') + level + _t(' 探索需要 ') + cost + _t(' 金币')); return; }
    if (state.feeAgreed === todayKey()) { runScan(level); toast(_t('花费 ') + cost + _t(' 金币')); return; }
    cancelAnimationFrame(holeRaf);
    if(mode==='holes') mode='fee';
    updateLensHud();
    // A native confirm() suspends the page and freezes the live camera on iPhone.
    $('stageBox').innerHTML = _t`
      <div class="exp-event">
        <strong>Lv.${level} 特殊探索</strong>
        <div class="exp-loss">花费 ${cost} 金币<br>遇袭也不退还</div>
        <label class="exp-agree"><input type="checkbox" id="feeAgree" />今日别再问（四、五级都适用）</label>
        <div class="exp-actions"><button class="pill-btn amber" id="scanGo">出发</button><button class="pill-btn" id="scanCancel">取消</button></div>
      </div>`;
    $('scanGo').onclick = () => {
      // The restaurant keeps trading while this card is open.
      if (state.gold < cost) {
        toast(_t('金币不足，请重新确认'));
        return specialScan(level);
      }
      if ($('feeAgree').checked) state.feeAgreed = todayKey();
      runScan(level);
    };
    $('scanCancel').onclick = () => {
      if(mode==='fee'){ mode='holes'; renderHoleReadout(riftHoles.find(h=>h.id===lockedHoleId)); renderRiftHolesLoop(); }
      else if (mode === 'pick') renderSilhouetteCandidates();
      else restoreExploration();
    };
  }

  // ---- What this device knows about the account copy (cloud-sync.js explains the stamps).
  // uid, at, line, play: the copy that our progress was last equal to. played: the player did something since.
  // trying: writes whose answer never came; one of them may have reached the account.
  const SYNC_KEY = 'rift_cloud_v2', BACKUP_KEY = 'rift_backup_v1', TAB_KEY = 'rift_tab_v1';
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const TAB = newId();
  let otherTab = false, saveBroken = null, plays = 0;
  try { localStorage.setItem(TAB_KEY, TAB); } catch {}
  const sync = (() => {
    const none = { uid: null, at: 0, line: null, play: null, played: false, trying: [] };
    try {
      const kept = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null');
      if (kept) return { ...none, ...kept, trying: Array.isArray(kept.trying) ? kept.trying : [] };
      if (!localStorage.getItem(SAVE_KEY)) return none;
      // A save from before v13.31: nobody noted whether it holds unsynced play, so it counts as played.
      none.played = true;
      const marks = Object.keys(localStorage).filter(k => k.startsWith('rift_sync_'));
      if (marks.length === 1) Object.assign(none, { uid: marks[0].slice(10), at: JSON.parse(localStorage.getItem(marks[0]))?.at || 0 });
    } catch {}
    return none;
  })();
  function keepSync() {
    if (otherTab) return;
    try { localStorage.setItem(SYNC_KEY, JSON.stringify(sync)); } catch {}
  }
  function markPlayed() {
    plays++;
    if (!sync.played) { sync.played = true; keepSync(); }
  }
  // Progress about to be replaced is kept here first. A player's own choice keeps three, automatic updates keep one.
  function backups() {
    try { const list = JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]'); return Array.isArray(list) ? list : []; } catch { return []; }
  }
  function keepBackup(kind, why, copy) {
    const count = {}, one = { id: newId(), at: Date.now(), kind, why, ...copy };
    const list = [one, ...backups()].filter(b => (count[b.kind] = (count[b.kind] || 0) + 1) <= (b.kind === 'choice' ? 3 : 1));
    for (;;) {
      try { localStorage.setItem(BACKUP_KEY, JSON.stringify(list)); return true; } catch {
        if (list.length < 2) return false;
        const auto = list.map(b => b.kind).lastIndexOf('auto');
        list.splice(auto > 0 ? auto : list.length - 1, 1);
      }
    }
  }
  const copyOf = (st, extra = {}) => ({ gold: st.gold || 0, rep: st.rep || 0, lv: st.exploreLv || 1, data: JSON.stringify(st), ...extra });

  let state = loadState();
  D.useFinds(() => state.finds);   // what the player found counts as known wherever D.knownTaste is asked
  if (saveBroken) {
    // The save could not be read. Keep the text, and never let the fresh start replace the account copy by itself.
    keepBackup('broken', 'broken', { data: saveBroken });
    Object.assign(sync, { uid: null, at: 0, line: null, play: null, played: true });
  }
  keepSync();
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  let activeAccountTab = 'account';

  let camActive = false, camStream = null;
  let mainMode = 'rest'; // rest | hub | ar | farm | codex
  let editMode = false;
  let mode = 'idle'; // idle | pick | capture | loot
  let candidates = [], activeTarget = null;
  let capAngle = 0, capDir = 1, capTargetDeg = 0, capHits = 0, capStab = 100, capCombo = 0, capMaxCombo = 0, capRaf = null;
  let capTravel = 0, capLaps = 0, capMissed = false;

  let selectedUid = null;
  let openWindow = null;                                                                    // the open window, see WINDOWS
  let wide = false;                                              // a computer with a wide window: two columns, see seatColumns()
  const dinerSeen = () => wide || mainMode === 'rest';           // the diner is on the screen (the left column, when wide)
  const windowUp = () => !!openWindow && !(wide && openWindow === 'rest');   // a window the player has opened; the running of the diner is what the right column shows by itself
  const pageOf = { rest: 'upg', menu: 'price', kitchen: 'tools', trip: 'stats', skills: 'tree' };   // the tab each window shows
  const onPage = (win, page) => openWindow === win && pageOf[win] === page;
  let heatTimer = null;

  // Merchant state
  let activeMerchant = null; // { type, lv, offer, furnOffer, candIdx }
  let activeMerchantTab = 'buy';

  let lab = null;
  lab = resetLabState();

  // What the lab page shows. The dish itself is in the save (state.labDraft).
  function resetLabState() {
    stopHeating();
    return { view: 'pot', method: 'flame', target: 120, last: null, look: null };
  }

  // Also reads an imported file: then the text comes in, and a bad one throws.
  function loadState(text = null) {
    let raw = text;
    try {
      raw ??= localStorage.getItem(SAVE_KEY);
      if (!raw) return Object.assign(defaultState(), { boxV: BOX_VERSION, energyAt: energySlot(), priceV: 3, staffNamesV: 1, wageV: 1, waiterV: 1 });
      const saved = JSON.parse(raw), parsed = Object.assign(defaultState(), saved);   // boxV, energyAt, priceV, staffNamesV, wageV and waiterV are not in the defaults: an old save still says what it had
      // Whoever already runs a diner needs no first steps.
      if (!saved.guide && (saved.dishes?.length || saved.staff?.length || saved.floor)) parsed.guide = { v: 5, at: [0, 0, 0, 0], seen: [], n: {}, done: true };
      if (!saved.story) parsed.story = { seen: [], v: 2, old: true };   // a save from before the story: story.js sorts out what it has reached
      if (!saved.open || typeof saved.open !== 'object') parsed.open = { all: true, foods: [], gifts: [], feats: [] };   // a save from before the levels opened things locks nothing at all
      if (!Number.isInteger(saved.keptAt)) delete parsed.keptAt;   // written before v14.14: normalizeExplore sorts it at its level, once
      if (!saved.labStep) delete parsed.labStep;   // begun before the steps of the lab: normalizeExplore gives it all of them if it had the lab
      if (!saved.paced) delete parsed.paced;   // begun before v14.32: nothing is paced, and nothing closes
      if (!('news' in saved)) delete parsed.news;   // a player from before this release: tellNews writes to the game mail
      if (!saved.quests) delete parsed.quests;   // a save from before the quests: normalizeExplore takes over the stories heard on this device
      if (!('ratings' in saved)) delete parsed.ratings;   // written before the rating: normalizeExplore lets it collect its first guests
      if (!Array.isArray(parsed.boxes) || !parsed.boxes.length) parsed.boxes = [[]];
      if (!Array.isArray(parsed.seats) || parsed.seats.length < 8) parsed.seats = [null, null, null, null, null, null, null, null];
      if (!Array.isArray(parsed.staging)) parsed.staging = [];
      if (!Array.isArray(parsed.urUnlocked)) parsed.urUnlocked = [];
      if (!Array.isArray(parsed.discoveredItems)) parsed.discoveredItems = [];
      if (!Array.isArray(parsed.discoveredMerchants)) parsed.discoveredMerchants = [];
      if (!Array.isArray(parsed.met)) parsed.met = [];
      if (!Array.isArray(parsed.rares)) parsed.rares = [];
      if (!parsed.furnitureInv || typeof parsed.furnitureInv !== 'object') parsed.furnitureInv = {};
      if (!Array.isArray(parsed.layout)) parsed.layout = defaultState().layout;
      parsed.layout.forEach((n, i) => { if (n.uid === undefined) n.uid = 'old' + i; });
      if (!parsed.daily || typeof parsed.daily !== 'object') parsed.daily = { date: '', quests: [] };
      if (!Array.isArray(parsed.events)) parsed.events = [];
      parsed.events = parsed.events.filter(e => typeof e === 'string').slice(0, 12);
      parsed.eventLog = Array.isArray(parsed.eventLog) ? parsed.eventLog.filter(e => Array.isArray(e) && Number.isFinite(e[0]) && typeof e[1] === 'string').slice(0, 12) : [];   // a save from before the log has no times: its lines show without one
      if (!parsed.market || typeof parsed.market !== 'object') parsed.market = defaultState().market;
      if (!Array.isArray(parsed.market.offers)) parsed.market.offers = [];
      return normalizeExplore(parsed);
    } catch (err) {
      if (text !== null) throw err;
      saveBroken = raw;
      return defaultState();
    }
  }
  let away = false;         // running the time the player was gone, without sound, messages or redraws
  let leaving = false;
  let goneAgain = null;      // the lists noteOwned looks through, set with the codex
  function saveState() {
    if (away) return;
    noteOwned();
    try {
      if (leaving || otherTab) return;                       // a cloud save was just written and the page is about to reload
      const tab = localStorage.getItem(TAB_KEY);
      if (tab && tab !== TAB) { giveWay(); return; }
      state.accountUid = localAccount.uid;
      window.RIFT_FUN?.keep(state);
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      queueSync();
    } catch {}
  }
  const $ = id => document.getElementById(id);
  // GM tools: only for the player IDs in D.GMS, and only while their switch in Settings is on. The ID comes from the signed-in account.
  // This check runs on the device, and a changed page can pass it. So a GM tool may touch the own save or this device, never the server's data of others.
  const gmAccount = () => D.GMS.includes(window.RIFT_SOCIAL?.code()), gmOn = () => gmAccount() && localAccount.gmEnabled === true;
  function paintGM() { const on = document.documentElement?.classList; on?.toggle('gm-account', gmAccount()); on?.toggle('gm', gmOn()); }
  const { cue: sound, impact } = window.BistroAudio;
  const cue = name => { if (!away) sound(name); };
  // What the diner does by itself is heard only where it is seen: not while exploring, farming, in the codex or on a visit.
  const dinerCue = name => { if (mainMode === 'rest' && !visitScene) cue(name); };
  // Another page, tab or filter starts at the top of its list. Drawing the same page again (buying, upgrading,
  // ticking) leaves the list where it is. Without a page name the list always goes to the top.
  const pageShown = new WeakMap();
  function pageTop(list, page) {
    if (!list) return;
    if (page !== undefined) { if (pageShown.get(list) === page) return; pageShown.set(list, page); }
    list.scrollTop = 0;
  }
  // html: the words hold pictures of the game's own things (itemIco, kitPic). Never for words a player typed.
  function toast(txt, html = false) {
    const el = $('toast'); if (html) el.innerHTML = txt; else el.textContent = txt;
    if (!html && /\b[IV]+\s*级|\bTier [IV]+\b|\bIV\b/.test(txt)) {
      el.innerHTML = D.rarityText(String(txt).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
    }
    el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2200);
  }
  // The game's own question card, in place of the browser's confirm() and prompt(): it keeps the game's look and does not
  // freeze the camera on iPhone. sure({ title, text, yes, danger, icon }) gives true or false;
  // text({ title, text, value, max, lines }) gives the words typed, or null. window.RIFT_ASK lets the other files use it.
  const ASK = (() => {
    let box = null, done = null, last = null;
    const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && done) done(null); });
    function open(o, field = '') {
      if (done && o.only) return last.then(() => open(o, field));     // news, such as a rare find by a guest, waits: it must not shut a question or a name being typed
      if (done) done(null);
      if (!box) { box = document.createElement('div'); box.className = 'ask-modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); $('app').appendChild(box); }
      box.innerHTML = `<div class="ask-card${o.danger ? ' danger' : ''}${o.rare ? ' rare' : ''}${o.cls ? ' ' + o.cls : ''}">${o.icon ? `<div class="ask-icon" aria-hidden="true">${o.icon}</div>` : ''}<h3>${esc(o.title)}</h3>`
        + `${o.text ? `<p>${o.html ? o.text : esc(o.text)}</p>` : ''}${field}<div class="ask-keys">${o.only ? '' : `<button class="ask-no" data-ask="no">${esc(o.no || _t('取消'))}</button>`}`
        + `<button class="ask-yes" data-ask="yes">${esc(o.yes || _t('确定'))}</button></div></div>`;
      box.classList.add('open');
      return last = new Promise(res => {
        const input = box.querySelector('.ask-field');
        done = v => { done = null; box.classList.remove('open'); box.innerHTML = ''; res(v); };
        if (!o.only) box.querySelector('[data-ask="no"]').onclick = () => done(o.choose ? false : null);
        box.querySelector('[data-ask="yes"]').onclick = () => done(input ? input.value : true);
        box.onclick = e => { if (e.target === box) done(null); };
        if (input) { input.focus(); input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && input.tagName === 'INPUT') done(input.value); }; }
      });
    }
    return {
      sure: o => open(o).then(v => o.choose ? v : v === true),                 // choose: true, false (the no key) or null (shut)
      text: o => open(o, o.lines ? `<textarea class="ask-field" rows="4">${esc(o.value)}</textarea>` : `<input class="ask-field" type="text" maxlength="${o.max || 40}" value="${esc(o.value)}">`)
    };
  })();
  window.RIFT_ASK = ASK;
  // The game's own drop-down, in place of <select>: the browser draws the open list of a <select> itself, in the look of the phone.
  // key({ list, value, name, attr }) gives the HTML of the key, fill(key, list, value) sets a key that is already on the page.
  // list: [[value, words, colour?], ...]; the first row is the usual choice. The key keeps the choice in .value and fires "change", like a <select>.
  const PICK = (() => {
    const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    const rowOf = (list, value) => list.find(([v]) => String(v) === String(value)) || list[0];
    let menu = null, from = null;
    function key({ list, value, name, attr = '' }) {
      const now = rowOf(list, value);
      return `<button type="button" class="drop-key${now === list[0] ? '' : ' set'}" ${attr} value="${esc(now[0])}" data-name="${esc(name)}" data-list="${esc(JSON.stringify(list))}" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(name)} · ${esc(now[1])}"><span>${esc(now[1])}</span></button>`;
    }
    function fill(el, list, value, name = el.dataset.name || '') {
      const now = rowOf(list, value), rows = JSON.stringify(list);
      if (el.dataset.list === rows && el.dataset.now === String(now[0]) && el.dataset.name === name) return;      // the menu asks again on every tick
      el.value = el.dataset.now = String(now[0]); el.dataset.name = name; el.dataset.list = rows;
      el.classList.toggle('set', now !== list[0]);
      el.setAttribute('aria-label', name + ' · ' + now[1]);
      el.innerHTML = `<span>${esc(now[1])}</span>`;
    }
    function close(focus) {
      if (!menu) return;
      menu.remove(); menu = null;
      from.setAttribute('aria-expanded', 'false');
      if (focus) from.focus?.({ preventScroll: true });
    }
    function open(el) {
      close();
      from = el;
      const list = JSON.parse(el.dataset.list || '[]'), app = $('app'), room = app.getBoundingClientRect(), box = el.getBoundingClientRect();
      menu = document.createElement('div');
      menu.className = 'drop-veil';
      menu.innerHTML = `<div class="drop-list" role="listbox" aria-label="${esc(el.dataset.name)}">${list.map(([v, words, colour]) => `<button type="button" role="option" aria-selected="${String(v) === el.value}" value="${esc(v)}"${colour ? ` style="--pc:${esc(colour)}"` : ''}><span>${esc(words)}</span></button>`).join('')}</div>`;
      app.appendChild(menu);
      el.setAttribute('aria-expanded', 'true');
      // Under its key, or above it where there is more room; never past the edge of the page.
      const card = menu.firstElementChild, floor = el.closest('.ar-view')?.getBoundingClientRect().bottom ?? room.bottom, under = floor - box.bottom - 14, over = box.top - room.top - 14, up = el.dataset.drop === 'up' || under < Math.min(card.scrollHeight, 220) && over > under;   // data-drop="up": a key low on the screen
      card.style.minWidth = Math.round(box.width) + 'px';
      card.style.maxHeight = Math.round(Math.min(up ? over : under, 420)) + 'px';
      card.style.left = Math.round(Math.max(8, Math.min(box.left - room.left, room.width - card.offsetWidth - 8))) + 'px';
      if (up) card.style.bottom = Math.round(room.bottom - box.top + 5) + 'px'; else card.style.top = Math.round(box.bottom - room.top + 5) + 'px';
      const rows = [...card.querySelectorAll('[role="option"]')], now = rows.find(r => r.getAttribute('aria-selected') === 'true') || rows[0];
      now?.focus({ preventScroll: true }); now?.scrollIntoView({ block: 'nearest' });
      menu.onclick = e => {
        const row = e.target.closest('[role="option"]');
        if (!row) { if (e.target === menu) close(true); return; }
        const chosen = row.value;
        close(true);
        if (chosen === el.value) return;
        fill(el, list, chosen);
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      menu.onkeydown = e => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], at = rows.indexOf(document.activeElement);
        if (step) { e.preventDefault(); rows[(at + step + rows.length) % rows.length].focus(); }
        else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(true); }
      };
    }
    document.addEventListener('click', e => { const el = e.target?.closest?.('.drop-key'); if (el && !el.disabled) open(el); });
    window.addEventListener('resize', () => close());
    return { key, fill };
  })();
  // For steps that cannot be undone: the first tap explains, a second one within 3 seconds goes ahead.
  let armedTap = { key: '', at: 0 };
  function tapTwice(key, text) {
    if (armedTap.key === key && Date.now() - armedTap.at <= 3000) { armedTap = { key: '', at: 0 }; return true; }
    armedTap = { key, at: Date.now() };
    toast(text);
    return false;
  }
  // How many recipes of the collection (D.COLLECTION, 108) are learned. A retired one that was learned long ago is not counted: never above the whole.
  const collectedCount = () => D.COLLECTION.filter(r => state.urUnlocked.includes(r.id)).length;

  // ---- What each diner level opens. The tables (D.OPEN_FOODS, D.OPEN_RECIPES, D.OPEN_FURNITURE, D.OPEN_LOOKS, D.LEVEL_GIFTS) are at the end of recipes-ur.js; level = state.floor + 1.
  // One helper decides each thing, and every source of food, every build page and every list asks it. With `open.all` nothing is closed (a save from before this).
  // What the player found, owns, has learned or has in use is always open. Junk is always open, and so is anything that is in no table.
  const dinerLevel = () => (state.floor || 0) + 1;
  const allOpen = () => state.open?.all === true;
  const waitsFor = (table, id) => { const lv = table[id]; return lv && lv > dinerLevel() && !allOpen() ? lv : 0; };   // the level an id waits for, 0 when the level has it open
  const baseFood = id => String(id).replace(/__up$/, '');                                                           // an evolved find is open when its food is
  const inStores = id => state.vault?.[id] > 0 || (state.boxes || []).some(b => b.some(it => it.id === id)) || (state.staging || []).some(it => it.id === id);
  function foodOpen(id) {
    const base = baseFood(id), def = D.ITEMS[base];
    if (!def || def.cat === 'junk' || !waitsFor(D.OPEN_FOODS, base)) return true;
    return !!(state.open?.foods?.includes(base) || state.discoveredItems?.includes(base) || inStores(base));
  }
  // state.open.keep: 'kind:id' of pieces a save from before v14.14 had open by its level, that moved higher then (OPEN_BEFORE, 05-defaults-migration.js). They stay open.
  const keptOpen = (kind, id) => !!state.open?.keep?.includes(kind + ':' + id);
  function furnOpen(id) {
    if (!waitsFor(D.OPEN_FURNITURE, id) || keptOpen('furn', id)) return true;
    return (state.furnitureInv?.[id] || 0) > 0 || !!state.plans?.includes(id) || [...(state.layout || []), ...(state.front?.items || [])].some(n => n.id === id) || inStores('furn:' + id) || inStores('plan:' + id);
  }
  // kind: base, paper, color, item (wall pieces), front, outdoor or floor. Owned or in use counts.
  function lookOpen(kind, id) {
    if (!waitsFor(D.OPEN_LOOKS[kind] || {}, id) || keptOpen(kind, id)) return true;
    const w = state.walls || {}, f = state.front || {};
    if (kind === 'floor') return state.floorStyle === id || !!state.ownedFloors?.includes(id);
    if (kind === 'front') return f.styleId === id || !!f.ownedStyles?.includes(id);
    if (kind === 'item') return (w.inv?.[id] || 0) > 0 || !!w.items?.some(n => n.id === id);
    if (kind === 'outdoor') return (f.inv?.[id] || 0) > 0 || !!f.items?.some(n => n.id === id);
    return w[kind] === id || !!w.owned?.includes(id);
  }
  // A recipe the level has not opened. A learned one is open; one that is in no table (boss recipes, ultra-rare ones) is not opened by level.
  const recipeOpen = id => !waitsFor(D.OPEN_RECIPES, id) || state.urUnlocked.includes(id);
  // What may be drawn or handed over by level: in the table, open, and (for a draw) not known.
  const recipeDrawable = id => !!D.OPEN_RECIPES[id] && recipeOpen(id);
  // The level a thing waits for, 0 when it is open now. For the pages that say so.
  const foodWait = id => foodOpen(id) ? 0 : D.OPEN_FOODS[baseFood(id)];
  const furnWait = id => furnOpen(id) ? 0 : D.OPEN_FURNITURE[id];
  const lookWait = (kind, id) => lookOpen(kind, id) ? 0 : D.OPEN_LOOKS[kind][id];
  const recipeWait = id => recipeOpen(id) ? 0 : D.OPEN_RECIPES[id];
  // The foods of one tier a draw may hand out, as the weighted list of D.drawList: open ones only. cats asks for kinds; taken: ids this draw has given already.
  // When no open food of the kind is left in the tier, the draw goes down a tier in the SAME kind. Only junk, or no kind asked, may take another kind of the same tier.
  function foodPool(tier, cats = null, taken = new Set(), pure = false) {
    const loose = !cats || cats.includes('junk'), of = ids => cats ? ids.filter(id => cats.includes(D.ITEMS[id].cat)) : ids, fresh = ids => ids.filter(id => !taken.has(id));
    for (let t = tier; t >= 0; t--) {
      const open = itemsByTier[t].filter(foodOpen), own = of(open), left = fresh(own), rest = fresh(open).length ? fresh(open) : open;
      if (own.length) return pure ? D.drawList(left.length ? left : own, null, true) : D.drawList(rest, cats);   // the tier was promised: with all of the kind taken, a new one of another kind, not one twice
      if (loose && open.length) return D.drawList(rest, cats);
    }
    return D.drawList(itemsByTier[0].filter(foodOpen), null);
  }
  // Two saves into one: `all` if either is (a save without `open` is from before this), the lists are unions. part keeps the larger count of each level.
  // keep is a union too. Whether the save was sorted for the move of v14.14 is not here but in save.keptAt (05-defaults-migration.js), which an older version leaves alone.
  function mergeOpen(a, b) {
    const join = (x, y) => [...new Set([...(Array.isArray(x) ? x : []), ...(Array.isArray(y) ? y : [])])], gifts = join(a?.gifts, b?.gifts).sort((p, q) => p - q), part = {};
    for (const lv of join(Object.keys(a?.part || {}), Object.keys(b?.part || {}))) if (!gifts.includes(+lv)) part[lv] = Math.max(a?.part?.[lv] || 0, b?.part?.[lv] || 0);
    const taken = join(a?.taken, b?.taken), keep = join(a?.keep, b?.keep);
    return { all: !a || a.all === true || b?.all === true, foods: join(a?.foods, b?.foods), gifts, feats: join(a?.feats, b?.feats), ...(taken.length ? { taken } : {}), ...(Object.keys(part).length ? { part } : {}), ...(keep.length ? { keep } : {}) };
  }
  // The recipe a gift hands over: a tier gives a random open recipe of it that is not learned yet; an id gives that recipe, or if it is known another open one of its tier. Null: none open.
  function giftRecipe(gift) {
    const free = r => recipeDrawable(r.id) && !state.urUnlocked.includes(r.id), named = typeof gift === 'string' ? D.UR_RECIPES.find(r => r.id === gift) : null;
    if (named && free(named)) return named;
    const list = D.COLLECTION.filter(r => r.tier === (named ? named.tier : gift) && free(r));
    return list[Math.floor(Math.random() * list.length)] || null;
  }
  // Hands over the gifts of every level reached, each one once. `part` keeps how many of a level were given; a level is in `gifts` only when all of it was.
  // What no open recipe can be given waits for the next try (the next expansion, or the next load). Gives back the recipes handed over now.
  const giftsOf = lv => (state.paced ? D.LEVEL_GIFTS : D.LEVEL_GIFTS_BEFORE)[lv - 1] || [];
  function handOutGifts() {
    const o = state.open, given = [];
    for (let lv = 2; lv <= dinerLevel(); lv++) {
      const list = giftsOf(lv);
      if (!list.length || o.gifts.includes(lv)) continue;
      o.part ||= {};
      for (let i = o.part[lv] || 0; i < list.length; i++) {
        const r = giftRecipe(list[i]);
        if (!r) break;
        learnUR(r); given.push(r); o.part[lv] = i + 1;
      }
      if ((o.part[lv] || 0) >= list.length) { o.gifts.push(lv); o.gifts.sort((p, q) => p - q); delete o.part[lv]; }
    }
    if (o.part && !Object.keys(o.part).length) delete o.part;
    return given;
  }
  // The real thing of each level reached (D.LEVEL_THINGS), once: state.levelThings keeps the levels. It stands beside the furniture, not in `open`: it goes with the save whose
  // stock got the thing (two saves are never merged into one stock), and a version before v14.14 keeps it as it is. A front style the player owns already is not given again.
  // Gives back the 'kind:id' handed over now. Saves with everything open get them too, like the recipes.
  function handOutThings() {
    const done = state.levelThings ||= [], given = [];
    for (let lv = 2; lv <= dinerLevel(); lv++) {
      const key = D.LEVEL_THINGS[lv];
      if (!key || done.includes(lv)) continue;
      done.push(lv);
      const [kind, id] = key.split(':');
      if (kind === 'furn') state.furnitureInv[id] = (state.furnitureInv[id] || 0) + 1;
      else if (kind === 'item') state.walls.inv[id] = (state.walls.inv[id] || 0) + 1;
      else if (kind === 'outdoor') state.front.inv[id] = (state.front.inv[id] || 0) + 1;
      else if (kind === 'front') { if (state.front.ownedStyles.includes(id)) continue; state.front.ownedStyles.push(id); }
      given.push(key);
    }
    done.sort((p, q) => p - q);
    return given;
  }
  // The definition of a thing of LEVEL_THINGS, and its picture.
  const thingDef = key => { const [kind, id] = key.split(':'); return kind === 'furn' ? D.FURNITURE.find(f => f.id === id) : looksName(kind, id); };
  function thingPic(key) {
    const kind = key.split(':')[0], x = thingDef(key);
    return kind === 'item' ? wallIcon(x) : kind === 'front' ? `<span aria-hidden="true">🏮</span>` : furnitureIcon(x);
  }
  // What comes along with a system (D.LEVEL_PACKS), once: state.levelPacks keeps the keys, outside `open`, so that an older version leaves them alone. Only for a diner that opens
  // its systems one at a time. key: a level, or 'lab'. Gives back the pack handed over now, or null.
  function handOutPack(key, older = false) {
    const pack = D.LEVEL_PACKS[key], done = state.levelPacks ||= [];
    if (!pack || !(state.paced || older) || done.includes(String(key))) return null;
    done.push(String(key));
    state.gold += pack.gold || 0;
    if (pack.energy) giveEnergy(pack.energy);
    for (const [id, n] of Object.entries(pack.items || {})) { state.vault[id] = (state.vault[id] || 0) + n; markDiscoveredItem(id); }
    for (const id of pack.furn || []) state.furnitureInv[id] = (state.furnitureInv[id] || 0) + 1;
    for (const id of pack.gear || []) window.RIFT_ADVENTURE.gainGear(state.adv, id);
    return pack;
  }
  // How far the lab has opened: the step the cook has reached, all of it from diner level 5 on. A save not yet tidied has all of it.
  const labStep = () => allOpen() || dinerLevel() >= D.FEATURE_LEVEL.friends ? D.LAB_ALL : state.labStep || D.LAB_ALL;
  // Called with each dish served: counts it, and opens the next step when the dish or the count is enough. Gives back the new step, or 0.
  function labLearn(dish) {
    const now = labStep(), next = D.LAB_STEPS[now - 1];
    state.labMade = (state.labMade || 0) + 1;
    if (!next || !(next.by(dish) || state.labMade >= next.made)) return 0;
    state.labStep = now + 1;
    return now + 1;
  }
  const handOutPacks = () => Array.from({ length: dinerLevel() }, (_, i) => handOutPack(i + 1)).filter(Boolean);
  function packGroup(packs) {
    const one = (pic, name, n) => `<i class="gift">${pic}<b>${plainName(name)}<small>×${n}</small></b></i>`;
    const rows = packs.flatMap(p => [...(p.gold ? [one(COIN, _t('金币'), D.money(p.gold))] : []), ...(p.energy ? [one('<i class="coin energy"></i>', _t('传送能源'), p.energy)] : []),
      ...(p.furn || []).map(id => one(thingPic('furn:' + id), thingDef('furn:' + id).name, 1)), ...(p.gear || []).map(id => one(D.kitPic(id), D.EQUIP_ITEMS[id].name, 1)),
      ...Object.entries(p.items || {}).map(([id, n]) => one(itemIco(D.ITEMS[id]), D.ITEMS[id].name, n))]);
    return rows.length ? [{ title: _t('送你开始用'), count: rows.length, html: rows.join('') }] : [];
  }
  // A new diner opens with three dishes on sale and food for them. The menu page is still closed at level 1, so they are put on sale here. Whoever had just begun when v14.32 came gets them too:
  // the opening of the main quest builds on them.
  function firstPack() {
    if (!(state.paced || firstDay()) || state.levelPacks?.includes('1') || state.floor > 0) return false;
    handOutPack(1, true);
    for (const id of D.LEVEL_GIFTS[0]) {
      const r = D.UR_RECIPES.find(x => x.id === id);
      if (!state.urUnlocked.includes(id)) learnUR(r);
      if (state.menu[id]) state.menu[id].active = true;
    }
    saveState();
    return true;
  }
  const thingGroup = keys => keys.length ? [{ title: _t('送你的东西'), count: keys.length, html: keys.map(k => `<i class="gift">${thingPic(k)}<b>${plainName(thingDef(k).name)}<small>${k.startsWith('front:') ? _t('门面样式，在「布置」里换上') : _t('已放进布置库存。')}</small></b></i>`).join('') }] : [];
  // What reaching a level opens, by the tables: { foods, furn, looks: [[kind, id]], recipes }. Foods best first.
  function opensAt(lv) {
    const at = table => Object.keys(table).filter(id => table[id] === lv);
    return { foods: at(D.OPEN_FOODS).filter(id => D.ITEMS[id]).sort((a, b) => D.ITEMS[b].tier - D.ITEMS[a].tier), furn: at(D.OPEN_FURNITURE), recipes: at(D.OPEN_RECIPES),
      looks: Object.entries(D.OPEN_LOOKS).flatMap(([kind, table]) => at(table).map(id => [kind, id])), gifts: giftsOf(lv).length, thing: D.LEVEL_THINGS[lv] || '' };
  }
  const looksName = (kind, id) => (kind === 'item' ? D.WALL_ITEMS : kind === 'outdoor' ? D.OUTDOOR_ITEMS : kind === 'front' ? D.FRONT_STYLES : kind === 'floor' ? D.FLOOR_STYLES : kind === 'base' ? D.WALL_BASES : kind === 'paper' ? D.WALL_PAPERS : D.WALL_COLORS).find(x => x.id === id);
  const giftGroup = (lv, gifts) => gifts.length && { title: _t('送你的菜谱'), count: gifts.length, html: gifts.map(r => `<i class="gift">${recipePage(r, 58)}<b>${plainName(r.name.replace(_t('【UR】'), ''))}</b></i>`).join('') };
  // ---- Features that open one at a time: some at a diner level (D.FEATURE_LEVEL), some with boss wins. featureOpen asks, and every key, page, dot, quest, lesson and letter
  // that leads into one asks first. What is in use is open; what once opened is kept in state.open.feats, so unlocking never closes again. `open.all` has them all.
  const winsAt = () => window.RIFT_ADVENTURE.bossesBeaten(state.bestTimes);
  const PACED_TEXT = {
    farm: ['🌱', _t('培育工厂'), _t('自己种食材，收进仓库就能做菜。')], kitchen: ['🍲', _t('菜单和后厨'), _t('给菜定价，看库存，去市场补食材。')],
    trip: ['🧭', _t('探险'), _t('巡航抓食材、挑战首领。图鉴和每日任务也一起开放。')], staff: ['🧑‍🍳', _t('人才'), _t('请厨师和服务员，老板不用一个人忙。')], lab: ['🔥', _t('菜品实验'), _t('自己研究新菜，打造厨具。')]
  };
  const chefHired = () => state.staff.some(e => e.role === 'chef');
  const FEATURES = [
    ...D.PACED_FEATURES.map(id => ({ id, ico: PACED_TEXT[id][0], name: PACED_TEXT[id][1], about: PACED_TEXT[id][2], ...(id === 'lab' ? { chef: true } : { get level() { return D.featureLevel(state, id); } }), used: () => false })),
    { id: 'friends', ico: '🤝', name: _t('逛街和好友'), about: _t('去别人的店吃饭，加好友，互相拜访。'), get level() { return D.featureLevel(state, 'friends'); }, used: () => !!state.social?.friends?.length },
    { id: 'rank', ico: '🏆', name: _t('排行和成就'), about: _t('和好友、全部玩家比成绩，领头像框和勋章。'), get level() { return D.featureLevel(state, 'rank'); }, used: () => false },
    { id: 'duel', ico: '🔪', name: _t('踢馆'), about: _t('和别的店长比刀工，赢走对方押上的名声。'), get level() { return D.featureLevel(state, 'duel'); }, used: () => !!(state.duel?.auto || state.duel?.set) },
    { id: 'event', ico: '🌀', name: _t('每周活动'), about: _t('每周一位打不死的首领，比总伤害，领奖励。'), bosses: 3,
      used: () => { const h = window.RIFT_HONORS.of(state); return !!(h.event.best || h.event.used || h.event.sent || h.prizes.length); } },
    { id: 'shop', ico: '⚗️', name: _t('加工坊'), about: _t('在工厂把 III 级食材做成更高级的。'), win: 'normal',
      used: () => !!(state.makers?.some(m => m?.id) || D.FARM.halls.slice(0, state.farmHalls || 0).some(h => h.kind === 'make')) },
    { id: 'sweep', ico: '⚡', name: _t('速战'), about: _t('打赢过的首领，不用再打，直接领奖励。'), win: 'any', used: () => false }
  ];
  const featureMet = f => f.chef ? dinerLevel() >= D.FEATURE_LEVEL.lab && chefHired() : f.level ? dinerLevel() >= f.level : f.bosses ? winsAt() >= f.bosses : f.win === 'normal' ? window.RIFT_ADVENTURE.normalBeaten(state.bestTimes) : winsAt() > 0;
  const levelFeatures = lv => FEATURES.filter(f => f.level === lv && (state.paced || !D.PACED_FEATURES.includes(f.id)));   // what a level opens; an older diner has the first systems already
  const featureOf = id => FEATURES.find(f => f.id === id);
  const featureOpen = id => { const f = featureOf(id); return !f || allOpen() || !!state.open?.feats?.includes(id) || featureMet(f) || f.used(); };
  // What opens it, in the words of a closed key's toast.
  function featureNeed(id) {
    const f = featureOf(id);
    return f.chef ? dinerLevel() < D.FEATURE_LEVEL.lab ? _t`扩建到 ${D.FEATURE_LEVEL.lab} 级开放` : _t('请到第一位厨师后开放') : f.level ? _t`扩建到 ${f.level} 级开放` : f.bosses ? _t`再打败 ${Math.max(1, f.bosses - winsAt())} 位首领开放` : f.win === 'normal' ? _t('打赢一位「普通」首领开放') : _t('打赢一位首领开放');
  }
  // A closed key says what opens it, once. True when it was closed.
  const featureShut = id => { if (featureOpen(id)) return false; toast(featureNeed(id)); return true; };
  // What is closed has no key at all: #app lists the closed features, and styles.css hides everything marked data-feat with one of them.
  let featPainted = null;
  function paintFeatures() {
    const now = FEATURES.filter(f => !featureOpen(f.id)).map(f => f.id).join(' ');
    if (now !== featPainted) $('app').dataset.shut = featPainted = now;
  }
  // Keeps what is open for good. A boss win or a first chef (byWin) also puts what it opened on the list for its card.
  let newFeatures = [];
  function lockIn(byWin = false) {
    const o = state.open;
    if (!o || allOpen()) return [];
    o.feats ||= [];
    const fresh = FEATURES.filter(f => !o.feats.includes(f.id) && (featureMet(f) || f.used()));
    for (const f of fresh) o.feats.push(f.id);
    if (byWin) newFeatures.push(...fresh.filter(f => !f.level));
    return fresh;
  }
  const featureRows = list => list.map(f => `<i class="gift"><span aria-hidden="true">${f.ico}</span><b>${f.name}<small>${f.about}</small></b></i>`).join('');
  // The card of a feature a boss win opened, shown once the result page is closed.
  function tellFeatures() {
    if (!newFeatures.length || away) return;
    const list = newFeatures, pack = list.some(f => f.id === 'lab') && handOutPack('lab'); newFeatures = [];
    if (pack) saveState();
    paintFeatures();
    cue('upgrade');
    Promise.resolve(ASK.sure({ only: true, html: true, icon: '🏗️', cls: 'opens-card', title: _t('新玩法'), text: `<span class="opens"><span class="opens-group"><b>${_t('新玩法')}<em>${list.length}</em></b><span class="opens-pics">${featureRows(list)}</span></span>${pack ? packGroup([pack]).map(groupHtml).join('') : ''}</span>`, yes: _t('好') })).catch(() => {});
  }
  // ---- What the first win by hand of a boss gives (D.BOSS_GIFTS). state.open.taken keeps what was given: bossKey(boss, difficulty), for 简单, 普通, 困难 and 地狱.
  // A win at a higher difficulty gives the lower ones not yet given. 简单 and 普通: 3 foods (open for good, 2 pieces of each). 困难: a title, a frame and a medal (honors.js: they wait to be
  // claimed in the portrait window). 地狱: the same, and the recipe of the boss, once. All five beaten at 困难: the pan. Practice and quick wins never come here.
  const takenGift = (key, grade) => !!state.open?.taken?.includes(window.RIFT_ADVENTURE.bossKey(key, grade));
  const noGifts = () => ({ foods: [], recipes: [], marks: [], pan: false });
  function givePan() {
    const A = window.RIFT_ADVENTURE;
    if (state.rares.includes('star_pan') || !A.BOSSES.every(b => A.bossBeaten(state.bestTimes, b.key, 2))) return false;
    state.rares.push('star_pan'); A.gainGear(state.adv, 'star_pan');
    if (!state.adv.locked.includes('star_pan')) state.adv.locked.push('star_pan');
    return true;
  }
  function giveBossGifts(key, top) {
    const o = state.open, got = noGifts(), table = D.BOSS_GIFTS[key];
    if (!o || !table) return got;
    for (let g = 0; g <= top; g++) {
      if (takenGift(key, g)) continue;
      (o.taken ||= []).push(window.RIFT_ADVENTURE.bossKey(key, g));
      for (const id of table.foods[g] || []) {
        if (!D.ITEMS[id]) continue;
        if (!o.foods.includes(id)) o.foods.push(id);
        state.vault[id] = (state.vault[id] || 0) + 2; markDiscoveredItem(id); got.foods.push(id);
      }
      const r = g === 3 && D.UR_RECIPES.find(x => x.id === table.recipe);
      if (r && !state.urUnlocked.includes(r.id)) { learnUR(r); got.recipes.push(r); }
      if (g >= 2 && window.RIFT_HONORS.isOpen(state)) got.marks.push(key + (g === 2 ? '_h' : '_x'));
    }
    return got;
  }
  // The groups of a card for what was given: [{ title, count, html }].
  function giftGroups(got) {
    const H = window.RIFT_HONORS;
    return [got.foods.length && { title: _t('新食材（各 2 份）'), count: got.foods.length, html: got.foods.map(id => `<i title="${plainName(D.ITEMS[id].name)}">${itemIco(D.ITEMS[id])}</i>`).join('') },
      got.recipes.length && { ...giftGroup(0, got.recipes), title: _t('首领招牌菜') },
      got.marks.length && { title: _t('称号、头像框和勋章'), count: got.marks.length, html: got.marks.map(id => `<i class="gift">${H.prize(id, 30)}<b>${H.MARKS.find(m => m.id === id).name}<small>${_t('在「头像」里领取')}</small></b></i>`).join('') },
      got.pan && { title: _t('奇珍'), count: 1, html: `<i class="gift">${D.rarePic('star_pan')}<b>${D.EQUIP_ITEMS.star_pan.name}<small>${_t('已放进装备仓库，并且上了锁。')}</small></b></i>` }].filter(Boolean);
  }
  const groupHtml = g => `<span class="opens-group"><b>${g.title}<em>${g.count}</em></b>${g.html ? `<span class="opens-pics">${g.html}</span>` : ''}</span>`;
  // After a win by hand: the gifts of its difficulty, as the block of the result page.
  function bossWin(key, grade) {
    lockIn(true);
    const got = giveBossGifts(key, grade);
    if (grade >= 2 && givePan()) got.pan = true;
    const groups = giftGroups(got);
    return groups.length ? `<div class="first-gifts"><b>${_t('首次打赢奖励')}</b><span class="opens">${groups.map(groupHtml).join('')}</span></div>` : '';
  }
  // What a save with wins from before is owed: the gifts of the best win at each boss, and the pan. Gives them (once, open.taken) and says what.
  function owedBossGifts() {
    const A = window.RIFT_ADVENTURE, all = noGifts();
    for (const b of A.BOSSES) {
      const top = [3, 2, 1, 0].find(g => A.bossBeaten(state.bestTimes, b.key, g));
      if (top === undefined) continue;
      const got = giveBossGifts(b.key, top);
      all.foods.push(...got.foods); all.recipes.push(...got.recipes); all.marks.push(...got.marks);
    }
    all.pan = givePan();
    return all;
  }
  // The line on the page of each difficulty: what its first win gives, and whether it was taken.
  function firstGiftLine(key, grade) {
    const table = D.BOSS_GIFTS[key];
    if (!table) return '';
    const taken = takenGift(key, grade), recipe = D.UR_RECIPES.find(x => x.id === table.recipe);
    const what = grade < 2 ? `<span class="opens-pics">${table.foods[grade].map(id => `<i title="${plainName(D.ITEMS[id].name)}">${itemIco(D.ITEMS[id])}</i>`).join('')}</span>`
      : grade === 2 ? _t('称号、头像框和勋章') : _t`称号、头像框、勋章和菜谱「${plainName(recipe.name)}」`;
    return `<span class="first-line${taken ? ' taken' : ''}"><b>${_t('首次打赢')}</b> ${what}${taken ? ' · ' + _t('已拿过') : ''}</span>`;
  }
  // The fold on the expansion page: what is still to come, and what opens it. A save with everything open has no such page.
  function comingFold() {
    // A paced diner hears of the next level only, and of what bosses open once it can meet them.
    const near = k => !state.paced || !(k.level > dinerLevel() + 1), list = allOpen() ? [] : FEATURES.filter(f => !featureOpen(f.id) && near(f) && (f.level || (f.chef ? featureOpen('staff') : featureOpen('trip'))));
    const staff = allOpen() ? [] : D.SPECIAL_STAFF.filter(k => dinerLevel() < k.level && near(k) && !state.staff.some(e => e.perk === k.id)), guests = allOpen() ? [] : D.SPECIAL_GUESTS.filter(k => dinerLevel() < k.level && near(k));
    return list.length || staff.length || guests.length ? `<details class="rule-fold coming-fold" data-fold="coming"><summary>${_t('以后还会开放')}</summary><ul>${list.map(f => `<li><span aria-hidden="true">${f.ico}</span> <b>${f.name}</b> <small>${featureNeed(f.id)}</small></li>`).join('')}${guests.map(k => `<li><span aria-hidden="true">${k.sign}</span> <b>${k.name}</b> <small>${_t`扩建到 ${k.level} 级开放`}</small></li>`).join('')}${staff.map(k => `<li><span aria-hidden="true">${k.roles[0] === 'chef' ? '👨‍🍳' : '🏃'}</span> <b>${k.name}</b> <small>${_t`扩建到 ${k.level} 级开放`}</small></li>`).join('')}</ul></details>` : '';
  }
  // The groups of the card of an expansion, in this order: each is (level, what was given) => { title, count, html } or null. Later features add theirs before the gifts.
  const openGroups = [
    lv => { const list = levelFeatures(lv); return list.length && { title: _t('新玩法'), count: list.length, html: featureRows(list) }; },
    lv => { const list = D.SPECIAL_GUESTS.filter(k => k.level === lv); return list.length && { title: _t('新客人'), count: list.length,
      html: list.map(k => `<i class="gift"><span class="staff-sprite-thumb" style="background-position:${spriteThumbPos(k.look)};"></span><b>${k.name}<small>${k.wants}</small></b></i>`).join('') }; },
    lv => { const list = D.SPECIAL_STAFF.filter(k => k.level === lv); return list.length && { title: _t('新人才'), count: list.length,
      html: list.map(k => `<i class="gift"><span class="staff-sprite-thumb" style="background-position:${spriteThumbPos(k.look[k.roles[0]])};"></span><b>${k.name}<small>${k.skill}</small></b></i>`).join('') }; },
    lv => { const ids = opensAt(lv).foods; return ids.length && { title: _t('新食材'), count: ids.length, html: ids.map(id => `<i title="${plainName(D.ITEMS[id].name)}">${itemIco(D.ITEMS[id])}</i>`).join('') }; },
    lv => { const list = opensAt(lv).furn.map(id => D.FURNITURE.find(f => f.id === id)).filter(Boolean); return list.length && { title: _t('新家具'), count: list.length, html: list.map(f => `<i title="${plainName(f.name)}">${furnitureIcon(f)}</i>`).join('') }; },
    lv => { const list = opensAt(lv).looks.map(([kind, id]) => [kind, looksName(kind, id)]).filter(x => x[1]); return list.length && { title: _t('新外观'), count: list.length,
      html: list.map(([kind, x]) => kind === 'item' ? `<i title="${plainName(x.name)}">${wallIcon(x)}</i>` : kind === 'outdoor' ? `<i title="${plainName(x.name)}">${furnitureIcon(x)}</i>` : `<i class="word">${plainName(x.name)}</i>`).join('') }; },
    lv => { const n = opensAt(lv).recipes.length; return n && { title: _t('新菜谱可以找到'), count: n, html: '' }; },
    giftGroup
  ];
  // The card after an expansion. lv: the new level, or 0 for gifts that were owed to a save from before (one message for all of them). A save with everything open only hears of its gifts.
  function showOpens(lv, gifts, more = []) {
    const groups = [...(lv && !allOpen() ? openGroups : [giftGroup]).map(g => g(lv, gifts)).filter(Boolean), ...more];
    if (!groups.length || away) return Promise.resolve(false);
    const text = `<span class="opens">${groups.map(groupHtml).join('')}</span>`;
    cue('upgrade'); paintPages();
    return ASK.sure({ only: true, html: true, icon: '🏗️', cls: 'opens-card', title: lv ? _t`扩建到 ${lv} 级` : more.length ? _t('补送的奖励') : _t('补送的菜谱'), text, yes: _t('好') });
  }
  // After an expansion to the level now reached: the gifts, then the scene of the story of that level (when it has one), then the card.
  function afterExpand() {
    lockIn();
    const gifts = handOutGifts(), things = [...packGroup(handOutPacks()), ...thingGroup(handOutThings())], lv = dinerLevel(), card = () => showOpens(lv, gifts, things);
    if (state.paced && lv === D.FEATURE_LEVEL.trip) { state.daily.date = ''; ensureDailyQuests(); }   // the daily tasks begin now, with ones this diner can do
    paintFeatures();
    saveState();
    if (!window.RIFT_STORY?.grown(lv, card)) card();
  }
  // On load: gifts owed to a save from before, once, as one message.
  // The things of the levels reached and the first-win gifts of bosses already beaten come in the same message.
  function catchUpGifts() {
    firstPack();
    const gifts = handOutGifts(), owed = [...packGroup(handOutPacks()), ...thingGroup(handOutThings()), ...giftGroups(owedBossGifts())];
    if (!gifts.length && !owed.length) return;
    saveState();
    showOpens(0, gifts, owed);
  }
  setTimeout(catchUpGifts, 1200);
  // One line under the expansion row: what the next level opens. A save with everything open hears only of the gifts.
  function nextOpens() {
    const lv = dinerLevel() + 1, o = lv <= D.FLOORS.length && opensAt(lv);
    if (!o) return '';
    const parts = allOpen() ? [] : [...levelFeatures(lv).map(f => f.name), ...D.SPECIAL_GUESTS.filter(k => k.level === lv).map(k => _t`客人 ${k.name}`), ...D.SPECIAL_STAFF.filter(k => k.level === lv).map(k => _t`人才 ${k.name}`), o.foods.length && _t`${o.foods.length} 种食材`, o.furn.length && _t`${o.furn.length} 件家具`, o.looks.length && _t`${o.looks.length} 种外观`, o.recipes.length && _t`${o.recipes.length} 道菜谱`];
    parts.push(o.gifts && _t`送 ${o.gifts} 道菜谱`, o.thing && _t`送「${plainName(thingDef(o.thing).name)}」`);
    const list = parts.filter(Boolean);
    return list.length ? _t('下一级开放：') + list.join(' · ') : '';
  }
  // Something ultra-rare may turn up each time `on` happens, one at a time, and never the same one twice. A card tells of it once the result is on the screen.
  const rareText = r => { const x = !r.own ? r : r.tab === 'recipe' ? D.UR_RECIPES.find(y => y.id === r.id) : r.tab === 'furn' ? D.FURNITURE.find(y => y.id === r.id) : D.EQUIP_ITEMS[r.id];
    return { name: x.name.replace(_t('【UR】'), ''), desc: x.desc || x.bonusText }; };
  // Some wait for a diner level (D.RARE_LEVEL): before it they are not there at all, from it on with the chance of RARES.
  const rareWait = id => waitsFor(D.RARE_LEVEL, id);
  function rollRare(on) {
    const r = D.RARES.find(x => x.on === on && !state.rares.includes(x.id) && !rareWait(x.id) && Math.random() < x.p);
    if (!r) return null;
    foundRare(r);
    return r;
  }
  // A copy of a curio food (D.CURIOS) that drops now, or null: only of originals already found, one of them evenly. on: 'cruise' with the scan level of the catch,
  // or 'boss' (adventure.js asks only after a win by hand at 地狱 rated SSS). Nothing is drawn while nothing could drop.
  const curiosFound = () => D.CURIOS.filter(id => state.rares.includes(D.ITEMS[id].curio));
  function curioDrop(on, level) {
    const C = D.CURIO_DROP, found = curiosFound();
    if (!found.length || (on === 'cruise' ? !(level >= C.cruiseLevel) : on !== 'boss')) return null;
    return Math.random() < (on === 'cruise' ? C.cruise : C.boss) ? found[Math.floor(Math.random() * found.length)] : null;
  }
  // The story of the diner (story.js) gives one: just as if it had been found, and nothing at all when the player has it already.
  function giveRare(id) {
    const r = D.RARES.find(x => x.id === id);
    if (!r || state.rares.includes(id) || (r.tab === 'recipe' && state.urUnlocked.includes(id))) return false;
    foundRare(r);
    return true;
  }
  function foundRare(r) {
    state.rares.push(r.id);
    if (r.tab === 'recipe' && !state.urUnlocked.includes(r.id)) learnUR(D.UR_RECIPES.find(x => x.id === r.id));
    if (r.own && r.tab === 'furn') state.furnitureInv[r.id] = (state.furnitureInv[r.id] || 0) + 1;
    if (r.own && r.tab === 'gear') { window.RIFT_ADVENTURE.gainGear(state.adv, r.id); if (!state.adv.locked.includes(r.id)) state.adv.locked.push(r.id); }
    saveState();
    const { name, desc } = rareText(r), page = Object.values(CODEX).flat().find(([tab]) => tab === r.tab)[1];
    const where = { recipe: _t('已加入你的菜谱。'), furn: _t('已放进布置库存。'), gear: _t('已放进装备仓库，并且上了锁。') }[r.own ? r.tab : ''] || _t('已收进图鉴。');
    pushEvent(_t`✨ 找到奇珍「${name}」`);
    window.RIFT_STORY?.holdDish(r.id);   // the story of a rare dish follows the news of it
    setTimeout(() => { cue('upgrade'); impact([60, 50, 60, 50, 140], true); ASK.sure({ only: true, rare: true, html: true, icon: r.tab === 'recipe' ? recipePage(D.UR_RECIPES.find(x => x.id === r.id), 104) : D.rarePic(r.id), title: name, text: `<b>${_t`奇珍 · ${page}`}</b><br>${desc}<br><small>${where}</small>`, yes: _t('收下') }).then(() => window.RIFT_STORY?.foundDish(r.id)); paintPages(); }, 700);
  }
  const LOG_MAX = 12;       // the notes under the live view (events, eventLog)
  function pushEvent(txt, note) {
    if (away) return;
    state.events.unshift(txt);
    if (state.events.length > LOG_MAX) state.events.length = LOG_MAX;
    logWrite(txt, note);
    if ($('liveTicker') && !window.RIFT_GAME?.visiting) $('liveTicker').textContent = txt;      // on a visit the line belongs to the other diner
  }
  function markDiscoveredItem(id) {
    if (id && D.ITEMS[id] && !state.discoveredItems.includes(id)) state.discoveredItems.push(id);
  }
  function markMet(id) {
    if (!state.met.includes(id)) state.met.push(id);
  }
  function todayKey(ms) {
    const d = ms ? new Date(ms) : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const offeredDaily = () => D.DAILY_QUEST_TEMPLATES.filter(t => (t.type !== 'cook_dish' || featureOpen('lab')) && (!t.needs || (state[t.needs]?.auto || state[t.needs]?.set) && featureOpen(t.needs)));
  function ensureDailyQuests() {
    const today = todayKey();
    if (state.daily.date === today && Array.isArray(state.daily.quests) && state.daily.quests.length === 4) {
      // A task that is no longer given out (upgrades, which end at the top level) makes way for another, unless it is already done.
      const stale = q => !D.DAILY_QUEST_TEMPLATES.some(t => t.type === q.type) && !q.claimed && q.prog < q.target;
      if (!state.daily.quests.some(stale)) return;
      state.daily.quests.forEach((q, i, all) => {
        if (!stale(q)) return;
        const free = offeredDaily().filter(t => !all.some(x => x.type === t.type));
        all[i] = { ...free[Math.floor(Math.random() * free.length)], prog: 0, claimed: false };
      });
      saveState();
      return;
    }
    const pool = offeredDaily();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    // The main quest asks for one daily reward, so a new player always gets the task that fills by itself.
    if (!state.guide.done) pool.sort((a, b) => (b.type === 'serve_customer') - (a.type === 'serve_customer'));
    state.daily = {
      date: today,
      quests: pool.slice(0, 4).map(q => ({ ...q, prog: 0, claimed: false }))
    };
    saveState();
  }
  // The opening of the main quest: guests are neither picky nor fall ill, as a new player could not tell why.
  const firstDay = () => !state.guide.done && !state.guide.off && state.guide.at[0] < 5;
  // What the main quest of a new player counts (guide.js).
  // The lessons of each feature (lessons.js) count for everybody, always.
  // The first levels of a paced diner: fewer guests, who wait longer (D.PACE), or null.
  const paceNow = () => state.paced ? D.PACE[state.floor || 0] || null : null;
  const waitLonger = () => paceNow()?.patience || 1;
  function noteGuide(type, amount = 1) {
    state.lessons.n[type] = (state.lessons.n[type] || 0) + amount;
    const g = state.guide;
    if (g && !g.done) (g.n ||= {})[type] = (g.n[type] || 0) + amount;
  }
  // The best so far instead of a sum.
  function noteBest(type, value) { state.lessons.n[type] = Math.max(state.lessons.n[type] || 0, value); }
  function advanceDailyQuest(type, amount = 1) {
    noteGuide(type, amount);
    ensureDailyQuests();
    let updated = false;
    for (const q of state.daily.quests) {
      if (q.type === type && !q.claimed && q.prog < q.target) {
        q.prog = Math.min(q.target, q.prog + amount);
        updated = true;
      }
    }
    if (updated && !away && openWindow === 'daily') renderDaily();
  }
  ensureDailyQuests();
  function activeItems() { return state.boxes[0]; }
  function setActiveItems(arr) { state.boxes = [arr]; }

  // ---- Colored Star Badges (Orange Tangerines & Green Skulls) ----
  const SKULL_SVG = `<svg class="skull-svg" viewBox="0 0 24 24" fill="#3ee864" aria-hidden="true"><path d="M12 2C7.03 2 3 5.8 3 10.5c0 2.77 1.4 5.23 3.57 6.76V20c0 1.1.9 2 2 2h6.86c1.1 0 2-.9 2-2v-2.74C19.6 15.73 21 13.27 21 10.5 21 5.8 16.97 2 12 2zm-3.2 10.5a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6zm6.4 0a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6zm-4.2 5.5v-2h2v2h-2z"/></svg>`;
  // The two ratings of a dish for the top right corner of its card: five oranges over five skulls, lit up to the rating.
  // The five ultra-rare dishes have six oranges, in a row of six.
  function starCorner(dish) {
    const row = (kind, icon, n, top = 5) => `<i class="${kind}">${Array.from({ length: top }, (_, k) => `<i${k < n ? '' : ' class="off"'}>${icon}</i>`).join('')}</i>`;
    const good = dish.edibleStars || 0, dark = dish.darkStars || 0, six = good > 5;
    const words = six ? _t`可食星级 ${good}/6，暗黑星级 ${dark}/5` : _t`可食星级 ${good}/5，暗黑星级 ${dark}/5`;
    return `<i class="star-corner" role="img" aria-label="${words}">${row('edible', '🍊', good, six ? 6 : 5)}${row('dark', SKULL_SVG, dark)}</i>`;
  }

  // ---- Pure AR Camera & Mathematical Explore ----
  // Retain a healthy stream across app switches. A backgrounded player may keep its
  // dimensions even after playback freezes, so verify frame progress before showing it.
  let camPending = false, camEpoch = 0, opening = null, suspended = false;
  const cameraWanted = () => mainMode === 'ar' && !radarOn() && !!state.cruiseActive && !document.hidden && !suspended && !activeMerchant && !openWindow && !$('accountModal').classList.contains('open');
  const usableStream = stream => stream?.getVideoTracks().some(t => t.readyState === 'live');
  let cameraFrame=0;
  function presentCamera(video,token) {
    const surface=$('cameraSurface');
    const ctx=surface.getContext('2d',{alpha:false});
    if(!ctx) return; // Native video remains available if canvas is unavailable.
    let last=-Infinity;
    function draw(now) {
      if(token!==camEpoch || !camActive) return;
      cameraFrame=requestAnimationFrame(draw);
      if(now-last<30 || video.readyState<2) return;
      const ratio=Math.min(window.devicePixelRatio||1,1.5);   // a camera picture gains nothing visible above 1.5x, and each frame is drawn
      const w=Math.round(surface.clientWidth*ratio), h=Math.round(surface.clientHeight*ratio);
      const vw=video.videoWidth, vh=video.videoHeight;
      if(!w||!h||!vw||!vh)return;
      if(surface.width!==w)surface.width=w;
      if(surface.height!==h)surface.height=h;
      // Draw the decoded pixels independently of the native video layer's size after resume.
      // On a turned phone the picture already follows the screen, so it is turned back against the page.
      const dw=turn?h:w, dh=turn?w:h, scale=Math.max(dw/vw,dh/vh);
      const sw=Math.min(vw,dw/scale), sh=Math.min(vh,dh/scale);
      try {
        if(turn){ ctx.setTransform(1,0,0,1,w/2,h/2); ctx.rotate(turn*Math.PI/180); }
        ctx.drawImage(video,(vw-sw)/2,(vh-sh)/2,sw,sh,turn?-dw/2:0,turn?-dh/2:0,dw,dh);
        if(turn)ctx.setTransform(1,0,0,1,0,0);
        surface.classList.add('ready');
        last=now;
      } catch {
        surface.classList.remove('ready');
      }
    }
    draw(performance.now());
  }
  function releaseStream() {
    cancelAnimationFrame(cameraFrame);
    cameraFrame=0;
    $('cameraSurface').classList.remove('ready');
    const stream = camStream;
    camStream = null;
    $('camVideo').srcObject = null;
    stream?.getTracks().forEach(t => { t.enabled=false; t.stop(); });
  }
  function stopCamera() {
    camEpoch++;
    camPending = camActive = false;
    preview = null;
    const v = $('camVideo');
    v.classList.remove('active');
    if (!camStream) return;
    v.pause();
    releaseStream();
  }

  function settledPicture(v, track, token) {
    return new Promise(resolve => {
      const from = performance.now(), initial = v.currentTime;
      let size = '', since = from, frames = 0, callback;
      function frame() {
        if (++frames < 2) callback = v.requestVideoFrameCallback(frame);
      }
      callback = v.requestVideoFrameCallback?.(frame);
      function finish(ok) {
        if (callback != null) v.cancelVideoFrameCallback?.(callback);
        resolve(ok);
      }
      (function look() {
        if (token !== camEpoch || !cameraWanted() || track.readyState === 'ended') return finish(false);
        const now = performance.now(), next = v.videoWidth + 'x' + v.videoHeight;
        if (next !== size) { size = next; since = now; }
        const fresh = v.requestVideoFrameCallback ? frames >= 2 : v.currentTime > initial;
        if (fresh && !track.muted && v.readyState >= 2 && v.videoWidth && v.videoHeight && now - since >= 200) return finish(true);
        if (now - from >= 1800) return finish(false);
        setTimeout(look, 40);
      })();
    });
  }

  async function startCamera() {
    if (!cameraWanted() || camActive || camPending) return;
    const v = $('camVideo'), retry = show => { $('btnRetryCam').style.display = show ? 'inline-flex' : 'none'; $('btnRetryCam').classList.toggle('hidden', !show); };
    if (!navigator.mediaDevices?.getUserMedia) return retry(true);
    const token = ++camEpoch;
    camPending = true;
    retry(false);
    try {
      for (;;) {
        const reused = usableStream(camStream);
        if (!reused) {
          if (camStream) releaseStream();
          // Share a permission request even if the page was suspended while it was open.
          opening ||= navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false
          }).then(stream => {
            camStream = stream;
            if (!cameraWanted()) releaseStream();
          }).finally(() => { opening = null; });
          await opening;
        }
        if (token !== camEpoch || !cameraWanted()) return;
        const track = camStream.getVideoTracks()[0];
        track.enabled = true;
        v.srcObject = null;
        v.srcObject = camStream;
        // A suspended play() can stay pending. Frame verification owns the timeout.
        v.play().catch(() => {});
        const ready = await settledPicture(v, track, token);
        if (token !== camEpoch || !cameraWanted()) return;
        if (ready) {
          camActive = true;
          presentCamera(v,token);
          v.classList.add('active');
          refreshPreview();
          return;
        }
        releaseStream();
        if (!reused) { retry(true); return; }
      }
    } catch {
      if (token === camEpoch) { releaseStream(); retry(true); }
    } finally {
      if (token === camEpoch) camPending = false;
    }
  }
  function suspendCamera() {
    if (suspended) return;
    suspended = true;
    if (mainMode === 'ar') stopCamera();
  }
  function resumeCamera() {
    if (document.hidden) return;
    suspended = false;
    if (cameraWanted()) startCamera();
  }
  document.addEventListener('visibilitychange', () => document.hidden ? suspendCamera() : resumeCamera());
  window.addEventListener('pagehide', suspendCamera);
  window.addEventListener('pageshow', resumeCamera);
  function grabSampleRgba() {
    if (camActive) {
      const c = $('sampleCanvas'), ctx = c.getContext('2d', { willReadFrequently: true });
      const v = $('camVideo');
      if (v && v.readyState >= 2) {
        const s = Math.min(v.videoWidth, v.videoHeight) * 0.55;
        ctx.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 32, 32);
        return ctx.getImageData(0, 0, 32, 32).data;
      }
    }
    // High-entropy fallback when camera permission is unavailable/headless
    const out = new Uint8ClampedArray(32 * 32 * 4);
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e6)) >>> 0;
    for (let i = 0; i < 32 * 32; i++) {
      const x = (seed + i * 73) & 255;
      out[i * 4] = x;
      out[i * 4 + 1] = (x * 3 + 47) & 255;
      out[i * 4 + 2] = (x * 7 + 91) & 255;
      out[i * 4 + 3] = 255;
    }
    return out;
  }

  // ---- Mathematical SCAN -> Silhouette 3-Pick-1 (with Explore Level & Merchant Override) ----
  function pickTierFromExplore(lvDef, r100) {
    let end = 0;
    for (let i = 0; i < lvDef.probs.length; i++) {
      end += lvDef.probs[i];
      if (r100 < end) return i;
    }
    return 0;
  }
  const itemsByTier = D.TIERS.map(({ id }) =>
    Object.keys(D.ITEMS).filter(k => D.ITEMS[k].tier === id));
  function pickItemFromCat(cat, wantTier, seed, picked = new Set()) {
    const pool = foodPool(wantTier, [cat], picked);   // open foods only; the same kind a tier down when none is left
    return pool[seed % pool.length];
  }
  // Only the highest unlocked tier gains weight. Keep the table in data.js immutable.
  const holeOdds = D.EXPLORE_LEVELS.map(level=>level.probs);
  function materialTier(tier, level, charged, roll) {
    const floor = charged ? 3 : level === 5 ? 2 : level >= 3 ? 1 : 0;
    const ceiling = level === 1 ? 4 : 5;
    return Math.max(floor, Math.min(ceiling, tier + (roll < .18 ? -1 : roll > .94 ? 1 : 0)));
  }
  function encounter(level, roll) {
    return roll >= .45 && roll < .45 + D.getExploreLevelDef(level).attack ? 'ambush' : 'item';
  }

  // A chest is seen before it is chosen: a golden rift of its own. Whether one is there is settled once a trip, so scanning again does not bring one.
  function chestAhead() {
    state.chestAhead ??= (state.chestMisses || 0) >= D.PORTALS.sure || Math.random() < D.PORTALS.chest;
    return state.chestAhead;
  }
  function tripDone() {
    state.chestMisses = state.chestAhead ? 0 : Math.min(D.PORTALS.sure, (state.chestMisses || 0) + 1);
    state.chestAhead = null;
  }

  function scanOdds(level, feat) {
    const probs = holeOdds[level-1].slice();
    const top = probs.findLastIndex(p => p > 0);
    const bonus = feat?.bonus ?? (feat ? Math.min(100, Math.round((feat.T + feat.D) / 2)) : 0);
    const extra = probs[top] * bonus / 100;
    probs[probs.indexOf(Math.max(...probs))] -= extra;
    probs[top] += extra;
    return { probs, top, bonus };
  }

  let preview = null;
  function readSignal() {
    const live = camActive && $('camVideo').readyState >= 2;
    try {
      const feat = D.analyzeFrameData(grabSampleRgba(), 0);
      return { feat, live };
    } catch {
      return { feat: D.analyzeFrameData(new Uint8ClampedArray(4096), 0), live: false };
    }
  }

  const sceneIcons = { meat: '🍖', sea: '🐟', plant: '🍄', season: '🧂', junk: '⚙️' };
  // Keep the last published reading until a challenger has a clear, sustained lead.
  function stableSignal(previous, sample) {
    const { feat, live } = sample;
    const last = previous?.live === live ? previous : null;
    const scores = D.chooseCategoriesFromMath(feat);
    const rank = key => scores[key] + (last?.cats[0] === key ? 9 : last?.cats[1] === key ? 5 : 0);
    const cats = Object.keys(scores).sort((a,b) => rank(b) - rank(a)).slice(0,2);
    const raw = live ? (feat.T + feat.D) / 2 : 0;
    const bonus = last && Math.abs(raw - last.bonus) < 4 ? last.bonus : Math.round(raw / 5) * 5;
    const next = { feat, live, cats, bonus };
    if (!last) return next;
    const key = cats.join('/');
    const count = key === last.pending ? last.count + 1 : 1;
    const same = key === last.cats.join('/');
    // Average the last three samples separately so exposure noise cannot block a category change.
    const recent = [...(last.recent || []), raw].slice(-3);
    const mean = recent.reduce((n,v) => n+v, 0) / recent.length;
    const settled = recent.length === 3 && Math.abs(mean - last.bonus) >= 4 &&
      recent.every(v => Math.sign(v-last.bonus) === Math.sign(mean-last.bonus));
    return { ...next, cats: same || count >= 3 ? cats : last.cats,
      pending: key, count, recent, bonus: settled ? Math.round(mean / 5) * 5 : last.bonus };
  }

  function sceneCategory(signal, roll) {
    const [main, other] = signal.cats;
    if (roll < .55) return main;
    if (roll < .80) return other;
    const rest = Object.keys(sceneIcons).filter(k => k !== main && k !== other);
    return rest[Math.min(2, Math.floor((roll - .80) * 15))];
  }

  function previewMarkup(signal, level) {
    const {live,bonus}=signal;
    const odds = lv => {
      const { probs, top } = scanOdds(lv, signal);
      return `<div><small>Lv.${lv}</small><b style="color:${D.TIERS[top].color}">${D.rarity(top)} ${Number(probs[top].toFixed(4))}%</b></div>`;
    };
    const label = state.arResonance>=5 ? _t('共鸣 · IV 级以上 100%') : live ? _t('最高档 · 加成 +')+bonus+'%' : _t('最高档 · 模拟');
    return '<small>'+D.rarityText(label)+'</small><div class="signal-odds">'+(level===3?[3,4,5]:[level]).map(odds).join('')+'</div>';
  }

  // The first catch of a new player goes into the first dish (guide.js): every rift holds the same food, and nothing else comes out.
  const lessonScan = () => !state.guide.done && !state.guide.off && state.guide.at[2] < 1 && !state.guide.n.capture;
  // Why a scan of this view would give two resonance instead of one: 'hot', 'new' or ''.
  function senseBonus(main) {
    if (main === (state.arHotCat || 'meat')) return 'hot';
    return state.arLastCat && main !== state.arLastCat ? 'new' : '';
  }
  // Round the crosshair, never on it: what the view in front of the camera would mostly bring, by the shares of sceneCategory().
  const SENSE_ART = { meat: 'rotten_beef', sea: 'rad_fish', plant: 'deer_mushroom', season: 'ash_salt', junk: 'rust_nail' };
  let sensed = '';
  function paintSense() {
    const box = $('scanSense');
    box.hidden = !preview || lessonScan() || radarOn();
    if (box.hidden) return;
    const [main, other] = preview.cats, why = senseBonus(main), full = (state.arResonance || 0) >= 5;
    const name = cat => FILTER_CATS.find(x => x[0] === cat)[1], hot = state.arHotCat || 'meat';
    const note = full ? _t('⚡ 共鸣已满，这次必出 IV 级以上')
      : why === 'hot' ? _t('📡 命中热点！现在扫描，共鸣 +2')
      : why === 'new' ? _t('🔄 换了新环境，共鸣 +2')
      : _t`📡 对准${name(hot)}，共鸣 +2 · 剩 ${state.arHotLeft || 5} 次`;
    const part = (cat, share) => `<div data-cat="${cat}">${cat ? itemIco(D.ITEMS[SENSE_ART[cat]]) : ''}<em>${cat ? name(cat) : _t('其他')}</em><b>${share}%</b></div>`;
    // Two cards of one size, left and right of the ring: the main kind, and the rest behind one dividing line.
    const markup = `<i class="sense-ring" style="--a:var(--${main});--b:var(--${other})"></i><div class="sense-card main" style="--edge:var(--${main})"><small>${_t('多半是')}</small>${part(main, 55)}</div><div class="sense-card side" style="--edge:var(--${other})">${part(other, 25)}${part('', 20)}</div><p>${note}</p>`;
    box.classList.toggle('lit', !full && why === 'hot');
    box.classList.toggle('dim', mode === 'holes');   // open rifts come first
    if (box.madeOf === markup) return;
    box.innerHTML = box.madeOf = markup;
    box.classList.toggle('turned', !!sensed && sensed !== main);   // a new main kind jumps once
    sensed = main;
  }

  function refreshPreview() {
    if (mainMode !== 'ar' || document.hidden || $('drawer').classList.contains('open') ||
        (mode !== 'idle' && mode !== 'holes' && !(mode === 'pick' && !candidates.length))) return;
    if (radarOn()) preview ||= radarSignal();
    else if (!preview || camActive || preview.live) preview = stableSignal(preview, readSignal());
    paintSense();
    const hint=mode !== 'holes' && $('stageBox').querySelector?.('.scan-hint');
    if (hint) {
      hint.classList.add('signal-preview');
      const markup=previewMarkup(preview,state.exploreLv);
      if(hint.innerHTML!==markup) hint.innerHTML=markup;
    }
  }

  function setScanPadVisible(visible) {
    $('mainScanPad').classList.toggle('hidden', !visible);
    $('scanBar').hidden = !visible;
  }

  let riftHoles = [], lockedHoleId = null, holeRaf = 0;
  const ar3d = {
    ori: { active: false, alpha: 0, beta: 90, gamma: 0 },
    pan: { yaw: 0, pitch: 0 },
    pos: [0, 0, 0],
    vel: [0, 0, 0],
    lastMotionTs: 0
  };
  const deg2rad = d => d * Math.PI / 180;
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function rotVecAxis(v, axis, rad) {
    if (!rad) return v;
    const c = Math.cos(rad), s = Math.sin(rad), k = 1 - c;
    const [x, y, z] = v, [ax, ay, az] = axis;
    const d = dot3(v, axis);
    return [
      x * c + (ay * z - az * y) * s + ax * d * k,
      y * c + (az * x - ax * z) * s + ay * d * k,
      z * c + (ax * y - ay * x) * s + az * d * k
    ];
  }

  function getCameraBasis(ori = ar3d.ori, pan = ar3d.pan, screenDeg = turn ? 0 : (typeof screen !== 'undefined' && screen.orientation?.angle) || 0) {
    let right = [1, 0, 0], up = [0, 1, 0], forward = [0, 0, -1];
    if (ori.active) {
      const a = deg2rad(ori.alpha || 0), b = deg2rad(ori.beta || 0), g = deg2rad(ori.gamma || 0);
      const cZ = Math.cos(a), sZ = Math.sin(a);
      const cX = Math.cos(b), sX = Math.sin(b);
      const cY = Math.cos(g), sY = Math.sin(g);
      // W3C Z-X'-Y'' rotation matrix from device frame to world frame
      const m = [
        [cZ * cY - sZ * sX * sY, -cX * sZ, cZ * sY + sZ * sX * cY],
        [cY * sZ + cZ * sX * sY,  cZ * cX, sZ * sY - cZ * sX * cY],
        [-cX * sY,                sX,      cX * cY]
      ];
      const mul = v => [
        m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
        m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
        m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]
      ];
      // Screen-angle compensation around camera Z
      const sr = deg2rad(-screenDeg), cs = Math.cos(sr), ss = Math.sin(sr);
      right   = mul([cs, ss, 0]);
      up      = mul([-ss, cs, 0]);
      forward = mul([0, 0, -1]);
    }
    if (pan.yaw) {
      const yr = deg2rad(-pan.yaw);
      right   = rotVecAxis(right, up, yr);
      forward = rotVecAxis(forward, up, yr);
    }
    if (pan.pitch) {
      const pr = deg2rad(pan.pitch);
      up      = rotVecAxis(up, right, pr);
      forward = rotVecAxis(forward, right, pr);
    }
    return { right, up, forward };
  }

  function projectWorldPoint(worldPos, basis, camPos, rx, ry, focal) {
    const vx = worldPos[0] - camPos[0], vy = worldPos[1] - camPos[1], vz = worldPos[2] - camPos[2];
    const v = [vx, vy, vz];
    const cx = dot3(v, basis.right);
    const cy = dot3(v, basis.up);
    const cz = dot3(v, basis.forward);
    if (cz <= 0.2) return { visible: false, cz, dist: Math.hypot(vx, vy, vz) };
    return {
      visible: true,
      sx: rx + (cx / cz) * focal,
      sy: ry - (cy / cz) * focal,
      cx, cy, cz,
      dist: Math.hypot(vx, vy, vz)
    };
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('deviceorientation', e => {
      if (e.alpha == null || e.beta == null) return;
      // iOS can deliver the first pose only after the scan has already placed holes.
      const before = !ar3d.ori.active && riftHoles.length ? getCameraBasis() : null;
      ar3d.ori.active = true;
      ar3d.ori.alpha = e.alpha;
      ar3d.ori.beta = e.beta;
      ar3d.ori.gamma = e.gamma || 0;
      if (before) {
        const after = getCameraBasis();
        for(const hole of riftHoles){
          const v = hole.worldPos.map((x,k)=>x-ar3d.pos[k]);
          hole.worldPos = ar3d.pos.map((x,k)=>x + dot3(v,before.right)*after.right[k]
            + dot3(v,before.up)*after.up[k] + dot3(v,before.forward)*after.forward[k]);
        }
      }
    });
    window.addEventListener('devicemotion', e => {
      if (mode !== 'holes' || mainMode !== 'ar' || openWindow) return;
      const acc = e.acceleration;
      if (!acc || acc.x == null) return;
      const now = performance.now();
      const dt = ar3d.lastMotionTs ? Math.min(0.05, (now - ar3d.lastMotionTs) / 1000) : 0;
      ar3d.lastMotionTs = now;
      if (!dt) return;
      const basis = getCameraBasis();
      const dead = v => Math.abs(v) < 0.22 ? 0 : v;
      const ax = dead(acc.x), ay = dead(acc.y), az = dead(-acc.z);
      for (let k = 0; k < 3; k++) {
        const wa = ax * basis.right[k] + ay * basis.up[k] + az * basis.forward[k];
        ar3d.vel[k] = ar3d.vel[k] * 0.86 + wa * dt;
        ar3d.pos[k] = clamp(ar3d.pos[k] + ar3d.vel[k] * dt, -2.5, 2.5);
      }
    });
    window.__RIFT_AR3D__ = { getCameraBasis, projectWorldPoint, ar3d };
  }
  function updateLensHud() {
    const hud = $('arLensHud');
    if (hud) hud.classList.toggle('hidden', !(mainMode === 'ar' && !!state.cruiseActive && (mode === 'idle' || mode === 'holes')));
    paintRadar();
  }

  function runScan(level = state.exploreLv) {
    if (mode === 'capture' || state.ambush || radarDrive) return;
    if (level !== state.exploreLv && !(state.exploreLv === 3 && [4, 5].includes(level))) return;
    if (settleStaging()) return;
    const lvDef = D.getExploreLevelDef(level);
    const cost = D.getSpecialScanCost(level);
    if (state.gold < cost) return;
    const radar = radarOn();
    if (!radar && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().catch(() => {});
    }
    if (!radar && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().catch(() => {});
    }
    const signal = preview || (radar ? radarSignal() : stableSignal(null, readSignal()));
    preview = null;
    state.gold -= cost;
    updateHUD();
    advanceDailyQuest('explore_scan', 1);
    cancelAnimationFrame(capRaf);
    cancelAnimationFrame(holeRaf);

    const pulse = $('scanPulse');
    if (pulse) { pulse.classList.remove('go'); void pulse.offsetWidth; pulse.classList.add('go'); }
    const line = $('arScanLine');
    if (line) { line.classList.remove('go'); void line.offsetWidth; line.classList.add('go'); }
    cue('scan'); impact([20, 20, 35]);

    ar3d.pos = [0, 0, 0];
    ar3d.vel = [0, 0, 0];
    ar3d.pan = { yaw: 0, pitch: 0 };
    ar3d.lastMotionTs = 0;

    const basis = getCameraBasis();
    let odds = scanOdds(level, signal);
    if (state.boost > 0) { state.boost--; odds = scanOdds(level, { ...signal, bonus: Math.min(100, (odds.bonus || 0) + 40) }); }   // a signal booster from the box
    const isOverdrive = (state.arResonance || 0) >= 5;
    const domCat = signal.cats[0];
    const why = senseBonus(domCat);
    const effOdds = odds;
    if (isOverdrive) {
      state.arResonance = 0;
      toast(_t('⚡ 共鸣爆发！全部 IV 级以上 · 仅选一个'));
    } else {
      const gain = why ? 2 : 1;
      state.arResonance = Math.min(5, (state.arResonance || 0) + gain);
      if (why === 'hot') toast(_t`📡 命中热点频段！共鸣 +${gain}`);
      else if (why) toast(_t('🔄 切换探索环境 · 共鸣 +2'));
    }
    state.arLastCat = domCat;
    state.arHotLeft = (state.arHotLeft || 5) - 1;
    if (state.arHotLeft <= 0) {
      const cats = Object.keys(sceneIcons).filter(k => k !== state.arHotCat);
      state.arHotCat = cats[Math.floor(Math.random() * cats.length)] || 'meat';
      state.arHotLeft = 5;
    }

    const lesson = lessonScan();
    const picked = new Set();
    // Spawn holes strictly inside the current camera FOV, anchored in 3D world coordinates
    const offsets = [
      [0.02 + (Math.random() * 0.08 - 0.04), 0.02 + (Math.random() * 0.08 - 0.04), 1.7],
      [-0.38 + (Math.random() * 0.1 - 0.05), 0.18 + (Math.random() * 0.08 - 0.04), 1.85],
      [0.38 + (Math.random() * 0.1 - 0.05), -0.15 + (Math.random() * 0.08 - 0.04), 1.95],
      [-0.18 + (Math.random() * 0.1 - 0.05), -0.26 + (Math.random() * 0.08 - 0.04), 2.1],
      [0.24 + (Math.random() * 0.08 - 0.04), 0.24 + (Math.random() * 0.08 - 0.04), 2.05]
    ];
    const holeCount = isOverdrive ? (4 + (Math.random() < 0.5 ? 1 : 0)) : (3 + (Math.random() < 0.45 ? 1 : 0));
    const chestAt = !isOverdrive && !lesson && chestAhead() ? holeCount : -1;   // one more rift, in nobody's place
    let hasMerchant = false, hasRuin = false;
    if (chestAt >= 0) offsets[chestAt] = [Math.random() * .24 - .12, .42 + Math.random() * .05, 1.6];   // above the others, clear of them
    riftHoles = offsets.slice(0, chestAt < 0 ? holeCount : holeCount + 1).map(([ox, oy, d], idx) => {
      const id = 'hole_' + Date.now() + '_' + idx;
      const worldPos = [
        ar3d.pos[0] + basis.forward[0] * d + basis.right[0] * ox + basis.up[0] * oy,
        ar3d.pos[1] + basis.forward[1] * d + basis.right[1] * ox + basis.up[1] * oy,
        ar3d.pos[2] + basis.forward[2] * d + basis.right[2] * ox + basis.up[2] * oy
      ];
      let portalType = 'rift';
      if (idx === chestAt) portalType = 'chest';
      else if (idx > 0 && !lesson) {
        const rollP = Math.random(), { trader, ruin } = D.PORTALS;
        if (!isOverdrive && !hasMerchant && rollP < trader) { portalType = 'merchant'; hasMerchant = true; }
        else if (!hasRuin && (isOverdrive ? rollP < .4 : rollP >= trader && rollP < trader + ruin)) { portalType = 'ruin'; hasRuin = true; }
      }
      const dispCat = sceneCategory(signal, Math.random());
      const rawTier = pickTierFromExplore(effOdds, Math.random() * 100);
      const dispTier = isOverdrive ? Math.max(3, rawTier) : rawTier;
      const loot = materialTier(dispTier, level, isOverdrive, Math.random());
      const itemId = lesson ? 'deer_mushroom' : pickItemFromCat(dispCat, loot, Math.floor(Math.random() * 1000000), picked);
      picked.add(itemId);
      const def = D.ITEMS[itemId];
      const tInfo = D.TIERS[def.tier];
      const color = portalType === 'chest' ? '#ffd23f' : portalType === 'merchant' ? '#ff9a5c' : portalType === 'ruin' ? '#c96bff' : (isOverdrive ? '#ffc555' : '#76e5f5');
      return {
        id, worldPos, baseDist: portalType === 'chest' ? 1.5 : d, sure: lesson, kind: portalType === 'chest' ? 'chest' : portalType === 'merchant' ? 'merchant' : portalType === 'ruin' ? 'ruin' : 'item', portalType, level, charged: isOverdrive,
        cat: def.cat, tierInfo:D.TIERS[dispTier], color,
        itemTarget: { isMerchant: false, level, itemId, tier: def.tier, def, tInfo }
      };
    });

    markQuestHoles(riftHoles, { overdrive: isOverdrive, lesson, level, picked });
    if (radar) tuneEchoes();
    lockedHoleId = null;
    saveState();
    updateHUD();
    mode = 'holes';
    setScanPadVisible(true);
    updateLensHud();
    mountRiftHoles();
    if (chestAt >= 0) { toast(radar ? _t('回音里有宝箱！') : _t('发现宝箱！转到金色裂隙')); cue('upgrade'); }
    renderHoleReadout(null);
    renderRiftHolesLoop();
  }

  function mountRiftHoles() {
    const layer = $('arHoleLayer');
    if (radarOn()) return radarReadout(null);
    if (!layer) return;
    layer.innerHTML = riftHoles.map(h => {
      const cls = h.portalType === 'chest' ? ' portal-chest' : h.portalType === 'merchant' ? ' portal-merchant' : h.portalType === 'ruin' ? ' portal-ruin' : '';
      const tag = h.portalType === 'chest' ? D.chestIco + _t('宝箱') : h.portalType === 'merchant' ? _t('🧳 旅商') : h.portalType === 'ruin' ? _t('🏛️ 遗迹') : (h.charged ? '⚡' : '🌀');
      return `<div class="rift-hole${cls}" data-hid="${h.id}" style="--hc:${h.color};left:50%;top:46%;">
        <svg class="rift-svg" viewBox="0 0 80 80" aria-hidden="true">
          <defs>
            <radialGradient id="rg_${h.id}" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#05030b" stop-opacity="0.98"/>
              <stop offset="52%" stop-color="${h.color}" stop-opacity="0.45"/>
              <stop offset="100%" stop-color="${h.color}" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <ellipse cx="40" cy="40" rx="26" ry="34" transform="rotate(-14 40 40)" fill="url(#rg_${h.id})"/>
          <g class="rift-orbit">
            <ellipse cx="40" cy="40" rx="25" ry="31" transform="rotate(18 40 40)" fill="none" stroke="${h.color}" stroke-width="1.5" stroke-dasharray="9 6 3 6" opacity="0.82"/>
            <circle cx="40" cy="9" r="2.4" fill="#fff" opacity="0.9"/>
            <circle cx="64" cy="52" r="2.1" fill="${h.color}" opacity="0.9"/>
          </g>
          <g class="rift-tear">
            <path d="M40 8 L44 21 L52 27 L46 37 L53 49 L43 58 L39 72 L35 56 L27 48 L34 36 L28 24 L37 19 Z" fill="#06040e" stroke="${h.color}" stroke-width="2" stroke-linejoin="round"/>
            <path d="M40 13 L42 25 L48 31 L42 39 L47 49 L40 55 L39 66 M34 28 L39 36 L33 45" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.72" stroke-linecap="round"/>
          </g>
        </svg>${h.portalType === 'chest' ? '<i class="chest-rays" aria-hidden="true"></i>' + D.chestPic('shut') : ''}
        <span class="rift-portal-tag">${h.quest ? questFace(questGiver(h.quest), 20) : ''}${tag}</span>
      </div>`;
    }).join('');
    layer.querySelectorAll('.rift-hole').forEach(el => {
      el.onclick = () => {
        const h = riftHoles.find(x => x.id === el.dataset.hid);
        if (!h) return;
        const basis = getCameraBasis();
        const proj = projectWorldPoint(h.worldPos, basis, ar3d.pos, 0, 0, 1);
        if (!proj.visible) return;
        ar3d.pan.yaw += Math.atan2(proj.cx, proj.cz) * 180 / Math.PI;
        ar3d.pan.pitch = clamp(ar3d.pan.pitch + Math.atan2(proj.cy, proj.cz) * 180 / Math.PI, -65, 65);
      };
    });
  }

  function renderHoleReadout(hole, distMeters) {
    const box = $('stageBox');
    const expBtn = $('btnExploreHole');
    if (radarOn()) return radarReadout(hole);
    if (!riftHoles.length) {
      if (expBtn) {
        expBtn.disabled = true;
        expBtn.textContent = _t('🎯 瞄准裂隙');
        expBtn.onclick = null;
      }
      box.classList.add('ar-bottom-dock');
      box.innerHTML = _t`<div class="scan-hint">本批裂隙已清空，点击下方「🔭 扫描」继续探测</div>`;
      return;
    }
    if (!hole) {
      if (expBtn) {
        expBtn.disabled = true;
        expBtn.textContent = _t('🎯 瞄准裂隙');
        expBtn.onclick = null;
      }
      box.classList.remove('ar-bottom-dock');
      box.innerHTML = '';
      return;
    }
    const catName = FILTER_CATS.find(x => x[0] === hole.cat)?.[1] || _t('未知');
    const catIco = sceneIcons[hole.cat] || '❓';
    const distTxt = distMeters != null ? ` · ${distMeters.toFixed(1)}m` : '';
    box.classList.add('ar-bottom-dock');
    const titleHtml = hole.portalType === 'chest'
      ? D.chestIco + _t`裂隙宝箱 · <span style="color:${hole.color}">撬开锁，一次拿好几样</span>`
      : hole.portalType === 'merchant'
      ? _t`🧳 次元旅商 · <span style="color:${hole.color}">可直接交易补给或卖货</span>`
      : hole.portalType === 'ruin'
      ? _t`🏛️ 古代遗迹 · <span style="color:${hole.color}">多阶段巡行与首领挑战</span>`
      : `${catIco} ${catName}${_t('反应')} · <span style="color:${hole.color}">${hole.charged ? D.rarityText(_t("共鸣 · IV 级以上 · 仅选一洞")) : _t("未知等级")}</span>`;
    // A marked rift: its kind on the small line, and what the quest says about it in its place.
    const marked = hole.quest && QU.stepOf(state, hole.quest);
    box.innerHTML = marked ? `
      <div class="hole-readout odd quest-mark" style="--rc:${hole.color}">
        <div class="quest-kind">${marked.do === 'fight' ? _t('⚠ 有敌人的裂隙') : titleHtml}</div>
        <div class="quest-see">${QU.t(marked.see)}</div>
      </div>
    ` : _t`
      <div class="hole-readout${hole.portalType !== 'rift' ? ' odd' : ''}" style="--rc:${hole.color}">
        <div style="font-size:13px;color:var(--muted);">实时侦测 · 中心准星锁定${distTxt}</div>
        <div style="font-size:16px;font-weight:900;">${titleHtml}</div>
      </div>
    `;
    if (expBtn) {
      expBtn.disabled = false; expBtn.dataset.kind = hole.portalType || '';
      expBtn.textContent = hole.portalType === 'chest' ? _t('去撬宝箱') : hole.portalType === 'merchant' ? _t('🧳 进店交易') : hole.portalType === 'ruin' ? _t('🏛️ 进入遗迹') : _t('⚡ 进入裂隙');
      expBtn.onclick = () => enterRiftHole(hole.id);
    }
  }

  function showMerchantPrompt(hole) {
    mode = 'merchant_prompt';
    setScanPadVisible(false);
    updateLensHud();
    const mType = hole.merchantTarget.merchantType;
    const mLv = hole.merchantTarget.merchantLv;
    $('stageBox').innerHTML = _t`
      <div class="exp-event" style="--rc:#f0a84b;">
        <div class="exp-alert" style="color:#ffd49d;">🧳 ${radarOn() ? _t('路边停着一位旅商') : _t('裂隙旅商出现')} · Lv.${mLv}</div>
        <div class="exp-icon">${D.bookPic('t_' + mType.id)}</div>
        <strong>${mType.name}</strong>
        <div>${mType.desc}</div>
        <div class="exp-note">${radarOn() ? _t('交易完就离开这里；「暂不交易」会在附近再找找。') : _t('选择「进行交易」并在离开后，本批其余次元洞会随之坍缩；若「暂不交易」，将继续探索此裂隙。')}</div>
        <div class="exp-actions">
          <button class="pill-btn amber" id="btnAcceptTrade"><i class="coin"></i>进行交易</button>
          <button class="pill-btn" id="btnDeclineTrade">🚶 暂不交易，继续探索</button>
        </div>
      </div>`;
    $('btnAcceptTrade').onclick = () => openMerchant(hole.merchantTarget, null);
    $('btnDeclineTrade').onclick = () => {
      const r = Math.random();
      if (r < 0.14) {
        state.ambush = { level: hole.level, enemy: Math.floor(Math.random() * 3), elite:hole.tierInfo.id>=3 };
        saveState();
        showAmbush();
        updateLensHud();
        cue('miss'); impact([40, 40, 60], true);
      } else if (r < 0.34) {
        updateLensHud();
        startChest(hole.level, hole.tierInfo);
      } else {
        const wantTier = D.TIERS.indexOf(hole.tierInfo);
        const tierIdx = materialTier(Math.max(0,wantTier),hole.level,false,Math.random());
        const itemId = pickItemFromCat(hole.cat, tierIdx, Math.floor(Math.random() * 1000000));
        const def = D.ITEMS[itemId];
        const tInfo = D.TIERS[def.tier];
        updateLensHud();
        startCapture({ isMerchant: false, level: hole.level, itemId, tier: def.tier, def, tInfo });
      }
    };
  }

  function startChest(level, dispTInfo, quest) {
    const chestTInfo = { ...(dispTInfo || D.TIERS[1]), name: _t`Lv.${level} 宝箱`, ...D.chestRing(level), color: '#ffd23f' };
    startCapture({ isChest: true, level, quest, rewards: ambushProfile(level).rewards, tInfo: chestTInfo });
  }

  const MIMIC_ODDS = .25;                                                  // a chest that bites
  const inChests = f => f.id !== 'f_counter' && !f.rare && furnOpen(f.id);   // only what the diner's level has opened
  function winChest(target, taps = 0) {
    advanceDailyQuest('chest_open', 1);                                    // one that bites was opened too
    if (target.mimic ?? Math.random() < MIMIC_ODDS) {
      state.ambush = { level: target.level, enemy: 3, elite:target.tInfo.id>=3 };
      saveState();
      noteRing();
      showAmbush();
      guardKeys([$('fight'), $('flee')]);
      cue('miss'); impact([40, 40, 60], true);
      toast(_t('⚠ 竟然是裂隙宝箱怪！'));
      return;
    }
    const pace = capturePace(), extra = window.RIFT_ADVENTURE.tapBonus(taps);
    const matCount = 2 + Math.min(2, Math.floor(target.level / 2));
    const picked = new Set();
    const drops = [];
    let overflowed = false;
    for (let k = 0; k < matCount; k++) {
      const tier = pickTierFromExplore(target.rewards, Math.random() * 100);
      const pool = foodPool(tier, null, picked);
      const id = pool[Math.floor(Math.random() * pool.length)];
      picked.add(id);
      const qty = (1 + Math.floor(Math.random() * (2 + Math.floor(target.level / 2))) + (pace === 'fast' ? 1 : 0) + (k < extra ? 1 : 0)) * D.found(id, target.level);
      const res = addLoot(id, qty);
      if (res.overflowed) overflowed = true;
      markDiscoveredItem(id);
      drops.push({ id, tier, qty, res });
    }
    let furnDrop = null;
    if (Math.random() < 0.35) {
      const furnPool = D.FURNITURE.filter(inChests);
      const f = furnPool[Math.floor(Math.random() * furnPool.length)];
      if (f) {
        const plan = !state.plans.includes(f.id) && Math.random() < 0.6;
        furnDrop = { f, plan, res: addLoot((plan ? 'plan:' : 'furn:') + f.id, 1) };
        if (furnDrop.res.overflowed) overflowed = true;
      }
    }
    const foundUR = rollURRecipe(Math.min(5, target.level + 1)), questRow = questDone('chest', target.quest);
    const xpGain = 15 + target.level * 5;
    const goldGain = 15 + target.level * 12;
    state.boxGold = (state.boxGold || 0) + goldGain;
    state.exploreXp = (state.exploreXp || 0) + xpGain;
    advanceDailyQuest('capture', 1);
    cue('loot'); impact([35, 35, 70]);
    saveState(); updateHUD();
    mode = 'loot';
    setScanPadVisible(false);
    setArSettling(true);
    $('stageBox').innerHTML = _t`
      <div class="loot-card" style="--rc:${target.tInfo.color}">
        <div class="loot-head">
          <div class="loot-title">${target.tInfo.name}开启成功！ (+${xpGain} 探索经验 · 收纳箱金币 +${goldGain})</div>
          <button class="pill-btn" id="btnCloseLoot">✕ 关闭</button>
        </div>
        <div class="chest-won"><i class="chest-rays" aria-hidden="true"></i>${D.chestPic('open')}</div>
        ${questRow + (foundUR ? _t`<div class="ur-banner">🌟 宝箱发现收藏菜谱：${D.rarity(foundUR.tier)} ${foundUR.name}</div>` : '')}
        ${drops.map(d => {
          const def = D.ITEMS[d.id];
          return `<div class="loot-row"><div class="ico">${itemIco(def)}</div><div class="info"><b>${D.rarity(d.tier)} · ${def.name} ×${d.qty}</b><div class="sub">${d.res.text}</div></div></div>`;
        }).join('')}
        ${furnDrop ? `<div class="loot-row"><div class="ico">${furnDrop.plan ? '📜' : furnitureIcon(furnDrop.f)}</div><div class="info"><b>${furnDrop.plan ? _t`图纸：${furnDrop.f.name}` : _t`家具：${furnDrop.f.name}`} ×1</b><div class="sub">${furnDrop.res.text}${furnDrop.plan ? _t(' · 学会后只用材料就能做') : ''}</div></div></div>` : ''}
        <div class="loot-actions">
          <button class="pill-btn on" id="btnConfirmLoot">✓ 确认收获</button>
        </div>
      </div>`;
    $('btnCloseLoot').onclick = () => restoreExploration();
    $('btnConfirmLoot').onclick = () => restoreExploration();
    if (overflowed) settleStaging();
    rollRare('chest');
  }

  function enterRiftHole(holeId) {
    const idx = riftHoles.findIndex(h => h.id === holeId);
    if (mode!=='holes' || idx < 0) return;
    const hole = riftHoles[idx];
    riftHoles = [];
    if (!hole.charged && !hole.sure && !hole.quest && hole.portalType === 'rift') {
      hole.kind = encounter(hole.level, Math.random());
    }
    const step = hole.quest && QU.stepOf(state, hole.quest);
    if (!hole.charged && !hole.sure && hole.portalType !== 'merchant') tripDone();   // looking in at a trader is no trip
    saveState();
    lockedHoleId = null;
    cancelAnimationFrame(holeRaf);
    if ($('btnExploreHole')) {
      $('btnExploreHole').disabled = true;
      $('btnExploreHole').textContent = holeKeyText();
      $('btnExploreHole').onclick = null;
    }
    if ($('stageBox')) $('stageBox').classList.remove('ar-bottom-dock');
    if ($('arHoleLayer')) $('arHoleLayer').innerHTML = '';
    if (hole.portalType === 'ruin' || hole.kind === 'ruin') {
      mode = 'idle';
      noteGuide('ruin');
      setMainMode('hub');
      adventure.startRuinRoute?.(hole.level, hole.quest);
    } else if (hole.kind === 'ambush') {
      state.ambush = { level: hole.level, enemy: step ? step.foe ?? Math.floor(Math.random() * 3) : Math.floor(Math.random()*threats.length), elite: hole.tierInfo.id >= 3, ...(step ? { quest: hole.quest } : {}) };
      saveState();
      showAmbush();
      updateLensHud();
      cue('miss'); impact([40, 40, 60], true);
    } else if (hole.kind === 'merchant') {
      hole.merchantTarget = {isMerchant:true, quest: hole.quest, merchantType:D.MERCHANT_TYPES[Math.floor(Math.random()*D.MERCHANT_TYPES.length)], merchantLv:1+Math.floor(Math.random()*hole.level),tInfo:{color:'#f0a84b',name:_t('次元旅商')}};
      showMerchantPrompt(hole);
    } else if (hole.kind === 'chest') {
      updateLensHud();
      startChest(hole.level, hole.tierInfo, hole.quest);
    } else {
      updateLensHud();
      startCapture(hole.itemTarget);
    }
  }

  function renderRiftHolesLoop() {
    cancelAnimationFrame(holeRaf);
    if (mode !== 'holes' || mainMode !== 'ar' || openWindow || radarOn()) return;
    const layer = $('arHoleLayer');
    const reticle = $('arReticle');
    if (layer) {
      const w = layer.clientWidth || 360, h = layer.clientHeight || 640;
      const rx = w * 0.5, ry = h * 0.46;
      const focal = Math.max(260, Math.min(w, h) * 0.85);
      const basis = getCameraBasis();
      let best = null, bestDist = 58, bestMeters = null;
      for (const hole of riftHoles) {
        const el = layer.querySelector(`[data-hid="${hole.id}"]`);
        if (!el) continue;
        const proj = projectWorldPoint(hole.worldPos, basis, ar3d.pos, rx, ry, focal);
        if (!proj.visible || proj.sx < -90 || proj.sx > w + 90 || proj.sy < -90 || proj.sy > h + 90) {
          el.style.display = 'none';
          continue;
        }
        const scale = clamp(hole.baseDist / proj.cz, 0.42, 2.6);
        el.style.display = 'flex';
        el.style.left = proj.sx + 'px';
        el.style.top = proj.sy + 'px';
        el.style.setProperty('--hscale', scale.toFixed(3));
        const d = Math.hypot(proj.sx - rx, proj.sy - ry);
        if (d < bestDist) { bestDist = d; best = hole; bestMeters = proj.dist; }
      }
      const nextId = best ? best.id : null;
      if (reticle) reticle.classList.toggle('locked', !!best);
      layer.querySelectorAll('.rift-hole').forEach(el => el.classList.toggle('locked', el.dataset.hid === nextId));
      if (nextId !== lockedHoleId) {
        lockedHoleId = nextId;
        renderHoleReadout(best, bestMeters);
      }
    }
    holeRaf = requestAnimationFrame(renderRiftHolesLoop);
  }

  {
    const arEl = $('arView');
    let panDrag = null;
    if (arEl) {
      arEl.addEventListener('pointerdown', e => {
        if (mode !== 'holes' || e.target.closest('button,.rift-hole,.stage-box')) return;
        panDrag = { x: e.clientX, y: e.clientY, yaw: ar3d.pan.yaw, pitch: ar3d.pan.pitch };
      });
      arEl.addEventListener('pointermove', e => {
        if (!panDrag || mode !== 'holes') return;
        ar3d.pan.yaw = panDrag.yaw - (e.clientX - panDrag.x) / 5.5;
        ar3d.pan.pitch = clamp(panDrag.pitch + (e.clientY - panDrag.y) / 5.5, -65, 65);
      });
      arEl.addEventListener('pointerup', () => { panDrag = null; });
      arEl.addEventListener('pointercancel', () => { panDrag = null; });
      arEl.addEventListener('wheel', e => {
        if (mode !== 'holes') return;
        const basis = getCameraBasis();
        const step = e.deltaY < 0 ? 0.16 : -0.16;
        for (let k = 0; k < 3; k++) ar3d.pos[k] = clamp(ar3d.pos[k] + basis.forward[k] * step, -2.5, 2.5);
      }, { passive: true });
    }
  }

  function silhouetteHtml(cells) {
    const { w, h } = D.shapeBounds(cells);
    const set = new Set(cells.map(([x, y]) => `${x},${y}`));
    let html = `<div class="sil-grid" style="grid-template-columns:repeat(${w},max-content);">`;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) html += `<div class="sil-cell ${set.has(`${x},${y}`) ? '' : 'e'}"></div>`;
    return html + '</div>';
  }

  function renderSilhouetteCandidates() {
    const box = $('stageBox');
    if (!candidates.length) {
      box.innerHTML = _t`<div class="scan-hint">目标已离开，点击下方「🔭 探索」继续扫描</div>`;
      return;
    }
    box.innerHTML = _t`
      <div class="scan-hint">Lv.${candidates.find(x => !x.isMerchant)?.level || state.exploreLv} · 选择一个目标</div>
      <div class="cand-row">
        ${candidates.map((c, i) => c.isMerchant ? _t`
          <div class="cand" style="--rc:#f0a84b;border-style:dashed;" data-idx="${i}">
            <div class="sil-box" >${D.bookPic('t_' + c.merchantType.id)}</div>
            <div class="cand-tier">神秘旅商</div>
            <div class="cand-cells">Lv.${c.merchantLv}</div>
            <div class="cand-diff">可交易</div>
          </div>
        ` : _t`
          <div class="cand" style="--rc:${c.tInfo.color}" data-idx="${i}">
            <div class="sil-box">${silhouetteHtml(c.def.shape)}</div>
            <div class="cand-tier">${D.rarity(c.tInfo.id) || c.tInfo.name}</div>
            <div class="cand-cells">${c.def.shape.length} 格</div>
            <div class="cand-diff">${'★'.repeat(c.tier + 1)}</div>
          </div>
        `).join('')}
      </div>
    `;
    box.querySelectorAll('.cand').forEach(el => {
      el.onclick = () => {
        const idx = Number(el.dataset.idx);
        const target = candidates[idx];
        if (!target) return;
        if (target.isMerchant) openMerchant(target, idx);
        else startCapture(target);
      };
    });
  }


  // ---- Exploring by radar: the wagon drives, no camera (the other way to play the cruise) ----
  // One radar scan is one scan of the cruise: the same batch of rifts (runScan), shown as echoes on a hand-held set. The player
  // picks an echo by its clue, the set is put away, the wagon drives there and enterRiftHole() goes on as ever.
  // It is the usual way everywhere; on a phone the card before departing can change to the camera. Kept on the device, not in the save.
  const RADAR_STORE = 'rift_radar', RADAR_BONUS = 40;                       // the bonus an ordinary view gives a phone's camera
  const RADAR_DRIVE = 1700, RADAR_AWAY = 260;
  const radarSet = (() => { try { return JSON.parse(localStorage.getItem(RADAR_STORE) || 'null') || {}; } catch { return {}; } })();
  const radarOn = () => !!window.RIFT_DESKTOP || radarSet.way !== 'ar';
  function keepRadar(change) {
    Object.assign(radarSet, change);
    try { localStorage.setItem(RADAR_STORE, JSON.stringify(radarSet)); } catch {}
  }
  // A clue never lies: its colour and its wave belong to one kind, only the words change. Ten characters at most, or the line does not fit.
  const ECHOES = {
    meat: { color: '#ff8f7a', wave: 'M0 8h5l3-7 4 14 3-7h6l3-7 4 14 3-7h5', says: [_t('沉重的脚步，走走停停'), _t('有什么在大口喘气'), _t('地面一下一下地震'), _t('蹄子在刨土'), _t('低低的吼声'), _t('骨头被咬碎的声音'), _t('一大团热气在移动'), _t('毛皮蹭过铁栏杆')] },
    sea: { color: '#58c8f0', wave: 'M0 8q4.5-10 9 0t9 0 9 0 9 0', says: [_t('水下有东西在游'), _t('潮气很重，有水花声'), _t('一串气泡冒上来'), _t('湿滑的东西拍着地'), _t('积水里有影子掠过'), _t('硬壳敲着石头'), _t('尾巴甩了一下水'), _t('闻得到海的味道')] },
    plant: { color: '#8fd66b', wave: 'M0 12q5-9 9-4t9-2 9-2 9 2', says: [_t('孢子在飘，泥土是湿的'), _t('叶子沙沙响，没有风'), _t('根在土里慢慢伸长'), _t('一片绿油油的微光'), _t('有东西刚刚发芽'), _t('闻到雨后的草味'), _t('藤蔓缠住了信号'), _t('安安静静，在长大')] },
    season: { color: '#f2d06b', wave: 'M0 8l3-5 3 10 3-9 3 8 3-9 3 10 3-9 3 8 3-9 3 10 3-5', says: [_t('风里有股呛鼻的咸味'), _t('细细的颗粒在滚动'), _t('鼻子一痒，想打喷嚏'), _t('又香又辣，越来越浓'), _t('瓶子里有东西在晃'), _t('结晶在阳光下发亮'), _t('一股发酵的酸香'), _t('粉末被风卷了起来')] },
    junk: { color: '#c0b4ae', wave: 'M0 12h6V4h7v8h6V4h7v8h6V4h4', says: [_t('一堆不会动的金属'), _t('铁皮被风吹得哐哐响'), _t('齿轮卡住的声音'), _t('一闪一闪，快没电了'), _t('碎玻璃反着光'), _t('锈味很重，没有活物'), _t('螺丝滚了一地'), _t('旧电线滋滋作响')] },
    ruin: { color: '#c99bff', wave: 'M0 13h8V3h6v10h8V3h6v10h8', says: [_t('一扇还通着电的旧门'), _t('空荡荡的走廊有回声'), _t('墙后面还有很大空间'), _t('广播还在自己播放')] },
    merchant: { color: '#ff9a5c', wave: 'M0 8h4q3-9 6 0h6q3-9 6 0h6q3-9 6 0h2', says: [_t('有人在哼歌，还有铃铛声'), _t('算盘打得噼啪响'), _t('有人在吆喝：便宜卖'), _t('小推车吱呀吱呀')] },
    chest: { color: '#ffd23f', wave: 'M0 8h14l4-7 4 14 4-7h10', says: [_t('很小，很密实，锁着'), _t('四四方方，闪着金光'), _t('锁扣轻轻响了一下'), _t('木箱里塞得满满的')] },
    fight: { color: '#ff5d5d', wave: 'M0 8l4-7 4 14 4-14 4 14 4-14 4 14 4-14 4 14 4-7', says: [_t('要找的敌人在这')] }
  };
  let radarArt = null, radarReady = false, radarAgain = 0, radarUp = false, radarBatch = '', radarDrive = null, radarScans = 0, radarSpot = 0, radarAt = 0, radarLast = {};
  // The land outside: four pictures, each also mirrored. The next one is fetched while the wagon still stands, so it is there on arrival.
  const LANDS = ['scene', 'marsh', 'city', 'scrap'], landAt = spot => `./art/radar-${LANDS[spot % LANDS.length]}.webp`;
  let landShown = -1;
  function showLand() {
    if (landShown === radarSpot) return;
    landShown = radarSpot;
    const el = $('radarLand');
    if (el?.style) el.style.backgroundImage = `url("${landAt(radarSpot)}")`;
    if (typeof Image !== 'undefined') { const img = new Image(); img.onload = () => {}; img.src = landAt(radarSpot + 1); }
  }
  const radarKinds = () => [['', _t('不限')], ...FILTER_CATS.slice(1)];
  const radarWays = () => [['radar', _t('雷达探索（开餐车）')], ['ar', _t('AR 实景（用镜头）')]];
  const radarKey = (id, up) => PICK.key({ list: radarKinds(), value: radarSet.want || '', name: _t('想找'), attr: `id="${id}" data-radar-want${up ? ' data-drop="up"' : ''}` });
  const echoKind = h => h.quest && QU.stepOf(state, h.quest)?.do === 'fight' ? 'fight' : h.portalType === 'rift' ? h.cat : h.portalType;

  // What 想找 says takes the place of pointing a camera at a colour. Without a wish half of the scans stay with the last main kind.
  function radarSignal() {
    const kinds = Object.keys(sceneIcons), any = list => list[Math.floor(Math.random() * list.length)];
    const main = kinds.includes(radarSet.want) ? radarSet.want : kinds.includes(state.arLastCat) && Math.random() < .5 ? state.arLastCat : any(kinds);
    return { feat: null, live: true, cats: [main, any(kinds.filter(k => k !== main))], bonus: RADAR_BONUS };
  }
  const radarScanText = () => radarScans ? _t('换个扫描范围') : _t('📡 扫描附近');
  const holeKeyText = () => radarOn() ? _t('开过去') : _t('🎯 瞄准裂隙');

  // A fresh batch gets its clues and its places on the dial. No sentence comes twice in one batch, nor twice running for a kind.
  function tuneEchoes() {
    const used = new Set(), turn0 = Math.random() * 360;
    riftHoles.sort(() => Math.random() - .5).sort((a, b) => !!b.quest - !!a.quest);      // what a quest asks for stands first
    riftHoles.forEach((h, i) => {
      const kind = echoKind(h), { says } = ECHOES[kind], fresh = says.filter(s => !used.has(s) && s !== radarLast[kind]), list = fresh.length ? fresh : says;
      const clue = list[Math.floor(Math.random() * list.length)], a = (turn0 + i * 360 / riftHoles.length + Math.random() * 30) * Math.PI / 180, r = 18 + Math.random() * 20;
      used.add(clue); radarLast[kind] = clue;
      h.echo = { kind, clue, x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r };
    });
    radarScans++;
  }
  // The batch without a pick, or with the one that is picked: the big key says where it goes.
  function radarReadout(hole) {
    if (radarDrive?.found) return showFound(riftHoles.find(h => h.id === radarDrive.id));      // back from another page: the find still waits
    const key = $('btnExploreHole'), box = $('stageBox');
    box.classList.remove('ar-bottom-dock'); box.innerHTML = '';
    lockedHoleId = hole?.id || null;
    key.disabled = !hole; key.dataset.kind = hole?.portalType || '';
    key.textContent = holeKeyText();
    key.onclick = hole ? () => driveTo(hole.id) : null;
    paintRadar();
  }
  function pickEcho(id) {
    const hole = riftHoles.find(h => h.id === id);
    if (!hole || radarDrive || mode !== 'holes') return;
    if (id === lockedHoleId) return driveTo(id);                            // a second tap on the same echo goes there
    cue('tap');
    radarReadout(hole);
  }
  function driveTo(id) {
    const hole = riftHoles.find(h => h.id === id);
    if (!hole || radarDrive || mode !== 'holes') return;
    cue('scan'); impact([20, 20, 35]);
    const arrive = () => {
      if (radarDrive?.id !== id || radarDrive.found) return;
      stopDrive();
      radarSpot++;
      if (mode === 'holes' && mainMode === 'ar' && !windowUp()) FINDS[hole.portalType] ? showFound(hole) : enterRiftHole(id);
      else if (mode === 'holes') radarReadout(hole);                        // the player went elsewhere meanwhile: the set waits with the pick
      paintRadar();
    };
    radarDrive = { id, timer: setTimeout(arrive, RADAR_AWAY + RADAR_DRIVE) };
    const key = $('btnExploreHole'), step = hole.quest && QU.stepOf(state, hole.quest);
    key.textContent = _t('跳过'); key.onclick = arrive;
    $('stageBox').classList.add('ar-bottom-dock');
    $('stageBox').innerHTML = `<div class="hole-readout" style="--rc:${ECHOES[hole.echo.kind].color}"><div class="echo-way">${step ? `${questFace(questGiver(hole.quest), 24)}${_t('委托')} · ${questTitle(hole.quest)}` : _t('正在开过去')}</div><div class="echo-say">${step ? QU.t(step.see) : hole.echo.clue}</div></div>`;
    paintRadar();
  }
  // A chest or a ruin is seen before its ring or its first stop begins, as a trader and a foe are. One key, nothing to decide.
  const FINDS = {
    chest: { pic: () => D.chestPic('shut'), name: _t('找到了宝箱！'), say: _t('上了锁，撬开就是你的'), key: _t('撬锁') },
    // The gate with the light still on, from the days of the map.
    ruin: { pic: () => adventure.icon(['advfoes', 5]), name: _t('找到了遗迹！'), say: _t('一站一站往里走，中途可以收队'), key: _t('进去看看') }
  };
  function showFound(hole) {
    const find = FINDS[hole.portalType], step = hole.quest && QU.stepOf(state, hole.quest), box = $('stageBox');
    radarDrive = { id: hole.id, found: true };
    lockedHoleId = hole.id;
    box.classList.remove('ar-bottom-dock');
    box.innerHTML = `<div class="exp-event found-card" style="--rc:${ECHOES[hole.portalType].color}"><div class="exp-icon">${find.pic()}</div><strong>${find.name}</strong><small>Lv.${hole.level}</small>${step ? `<div class="radar-quest">${questFace(questGiver(hole.quest), 34)}<span><b>${_t('委托')} · ${questTitle(hole.quest)}</b>${QU.t(step.see)}</span></div>` : ''}<div>${find.say}</div><button class="pill-btn amber" id="btnFound">${find.key}</button></div>`;
    $('btnFound').onclick = $('btnExploreHole').onclick = () => {
      if (radarDrive?.id !== hole.id || !radarDrive.found || mode !== 'holes') return;
      stopDrive();
      box.innerHTML = '';
      enterRiftHole(hole.id);
      paintRadar();
    };
    cue('upgrade'); impact([20, 30, 40]);
    paintRadar();
  }
  // The way is changed on the card before departing and in the settings, also in the middle of a trip: the batch at hand stays.
  function changeWay(way) {
    keepRadar({ way }); preview = null;
    const cruising = mainMode === 'ar' && ['idle', 'holes'].includes(mode);
    if (cruising) stopDrive();
    if (mode === 'holes' && radarOn() && riftHoles.some(h => !h.echo)) tuneEchoes();
    updateHUD();
    if (cruising) { $('stageBox').innerHTML = ''; $('arHoleLayer').innerHTML = ''; setMainMode('ar'); }
    else paintRadar();
  }
  function waySettings(card) {
    const row = document.createElement('div');
    row.className = 'gm-row way-row';
    row.innerHTML = `<strong>${_t('探索方式')}</strong>${PICK.key({ list: radarWays(), value: radarOn() ? 'radar' : 'ar', name: _t('探索方式'), attr: 'id="wayKey"' })}`;
    row.onchange = e => changeWay(e.target.value);
    card.prepend(row);
  }
  function stopDrive() { clearTimeout(radarDrive?.timer); radarDrive = null; }

  // The picture of the set is fetched and decoded before the first scan, and the set itself always stands ready below the dash:
  // otherwise its clues come up first and the picture a beat later.
  function readyRadar() {
    if (radarArt || typeof Image === 'undefined') return;
    radarSpot = Math.floor(Math.random() * 8);                              // not at the start of the game: its luck is counted in tests/ledger.cjs
    const done = () => { if (radarReady) return; radarReady = true; paintRadar(); };
    radarArt = ['device', 'plate', 'cockpit'].map(name => { const img = new Image(); img.onload = () => {}; img.src = `./art/radar-${name}.webp`; return img; });
    Promise.all(radarArt.slice(0, 2).map(img => img.decode?.())).then(done, done);
    setTimeout(done, 2500);                                                 // a bad connection does not hold the scan for ever
    $('radarKit').innerHTML = '<div class="radar-hold"><div class="radar-set" id="radarBody"></div></div>';
  }
  // An event is over: the next scan starts by itself. Only the first one of a trip waits for the key.
  const canScanAgain = () => radarOn() && mainMode === 'ar' && !!state.cruiseActive && mode === 'idle' && radarScans > 0 && !state.ambush && !document.hidden
    && !windowUp() && !activeMerchant && $('cruiseReturnDock').hidden && !document.querySelector('.ask-modal.open,.merchant-modal.open') && !$('accountModal').classList.contains('open');
  function scanAgain() {
    if (radarAgain || !canScanAgain()) return;
    radarAgain = setTimeout(() => { radarAgain = 0; if (canScanAgain()) { runScan(); radarAt = Date.now(); } }, 60);
  }

  // Everything that shows which way is played. Called with every change of the cruise screen (updateLensHud).
  function paintRadar() {
    const view = $('arView'), on = radarOn(), out = on && mainMode === 'ar' && !!state.cruiseActive, echoes = out && mode === 'holes' && riftHoles.length > 0;
    view.classList.toggle('radar', on);
    if ($('cruiseWay')) {
      $('cruiseWay').hidden = !!window.RIFT_DESKTOP;
      $('cruiseText').hidden = $('cruiseCamNote').hidden = on;
      $('cruiseRadarText').hidden = !on;
      PICK.fill($('cruiseWayKey'), radarWays(), on ? 'radar' : 'ar', _t('探索方式'));
    }
    $('btnExploreHole').hidden = on && (!echoes || !!radarDrive?.found);
    $('mainScanPad').hidden = echoes && !!radarDrive;
    if (on) { $('btnRetryCam').classList.add('hidden'); $('btnRetryCam').style.display = 'none'; }
    if (!on) return;
    readyRadar();
    scanAgain();
    view.classList.toggle('echoes', echoes && !radarDrive && radarReady);
    view.classList.toggle('driving', echoes && !!radarDrive && !radarDrive.found);
    view.classList.toggle('found', echoes && !!radarDrive?.found);
    view.classList.toggle('turned', Math.floor(radarSpot / LANDS.length) % 2 === 1);
    showLand();
    const tune = $('radarTune'), hot = state.arHotCat || 'meat', full = (state.arResonance || 0) >= 5;
    tune.hidden = !(out && mode === 'idle') || lessonScan();
    const words = full ? _t('⚡ 共鸣已满，这次必出 IV 级以上') : _t`📡 ${FILTER_CATS.find(x => x[0] === hot)[1]}回音最强，共鸣 +2 · 剩 ${state.arHotLeft || 5} 次`;
    const odds = (state.exploreLv === 3 ? [3, 4, 5] : [state.exploreLv]).map(lv => { const { probs, top } = scanOdds(lv, { bonus: RADAR_BONUS }); return `<b>Lv.${lv}<i>${D.rarity(top)} ${Number(probs[top].toFixed(2))}%</i></b>`; }).join('');
    const quest = QU && !full && !lessonScan() && QU.target(state), asks = quest && QU.stepOf(state, quest);
    const line = (asks ? `<div class="radar-quest">${questFace(questGiver(quest), 34)}<span><b>${_t('委托')} · ${questTitle(quest)}</b>${asks.do === 'chest' ? _t('扫到宝箱时，会带着这个头像') : _t('这次扫描，有一道回音带着这个头像')}</span></div>` : '') + `<label>${_t('想找')}${radarKey('radarWant', true)}</label><div>${odds}</div><span>${words}</span>`;
    if (!tune.hidden && tune.madeOf !== line) tune.innerHTML = tune.madeOf = line;
    const batch = echoes ? riftHoles.map(h => h.id).join() : '';
    if (batch !== radarBatch) {
      radarBatch = batch;
      if (batch) $('radarBody').innerHTML = `<div class="radar-dial"><i class="radar-sweep"></i>${riftHoles.map(h => `<i class="echo-dot${h.quest ? ' asked' : ''}" data-echo="${h.id}" style="--ec:${ECHOES[h.echo.kind].color};left:${h.echo.x.toFixed(1)}%;top:${h.echo.y.toFixed(1)}%">${h.quest ? '!' : ''}</i>`).join('')}</div>
        <div class="radar-plate">${lessonScan() ? '' : `<small>${_t('下次想找')}</small>${radarKey('radarPlateWant')}`}</div>
        <div class="radar-list" role="listbox" aria-label="${_t('回音')}">${riftHoles.map(h => `<button type="button" role="option" class="echo echo-${h.portalType}${h.quest ? ' asked' : ''}" data-echo="${h.id}" style="--ec:${ECHOES[h.echo.kind].color}"><svg viewBox="0 0 36 16" aria-hidden="true"><path d="${ECHOES[h.echo.kind].wave}"/></svg>${h.quest ? questFace(questGiver(h.quest), 30) : ''}<span>${h.quest ? `<em><i>${_t('委托')} · </i>${questTitle(h.quest)}</em>` : ''}${h.echo.clue}</span></button>`).join('')}</div>`;
      radarUp = !!batch;
    }
    if (radarUp && view.classList.contains('echoes')) {                      // each new batch comes up with the set, as one piece
      radarUp = false;
      $('radarBody').animate?.([{ transform: 'translateY(75%)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1.05)' });
    }
    $('radarKit').querySelectorAll('[data-echo]').forEach(el => {
      const mine = el.dataset.echo === lockedHoleId;
      el.classList.toggle('on', mine);
      if (el.matches('button')) el.setAttribute('aria-selected', String(mine));
    });
  }
  $('radarKit')?.addEventListener?.('click', e => { const el = e.target.closest?.('[data-echo]'); if (el) pickEcho(el.dataset.echo); });
  $('arView')?.addEventListener?.('change', e => {
    if (e.target.id === 'cruiseWayKey') return changeWay(e.target.value);
    if (!e.target.closest?.('[data-radar-want]')) return;
    keepRadar({ want: e.target.value }); preview = null;
    const plate = $('radarPlateWant');
    if (plate) PICK.fill(plate, radarKinds(), radarSet.want);
    paintRadar();
  });
  // Up and down pick an echo, Enter goes (and ends the drive), Space scans.
  window.addEventListener('keydown', e => {
    if (!radarOn() || mainMode !== 'ar' || !state.cruiseActive || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !['idle', 'holes'].includes(mode) || windowUp()) return;
    if (/^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '') || !$('cruiseReturnDock').hidden || document.querySelector('.merchant-modal.open,.ask-modal.open,.drop-veil,.talk-veil,.guide-catch:not([hidden])')) return;
    if ($('guideModal')?.classList.contains('open') || $('accountModal').classList.contains('open')) return;
    const other = e.target?.closest?.('button'), ours = !other || other.closest('#radarKit,.ar-action-row') && !other.matches('.drop-key');
    if (!ours && other.matches(':focus-visible') && ['Enter', 'Space'].includes(e.code)) return;   // another key reached with Tab keeps its press
    if (Date.now() - radarAt < 500 && ['Enter', 'Space'].includes(e.code)) return e.preventDefault();   // the last press of the fight or of its card
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.code];
    if (step && mode === 'holes' && !radarDrive) {
      const at = riftHoles.findIndex(h => h.id === lockedHoleId), n = riftHoles.length;
      cue('tap'); radarReadout(riftHoles[at < 0 ? (step > 0 ? 0 : n - 1) : (at + step + n) % n]);
    } else if (/^(Numpad)?Enter$/.test(e.code) && mode === 'holes') $('btnExploreHole').onclick?.();
    else if (e.code === 'Space' && radarDrive?.found) $('btnExploreHole').onclick?.();
    else if (e.code === 'Space' && !radarDrive) runScan();
    else return;
    e.preventDefault();
  });
  // ---- Separated-Thumb Resonance Capture ----
  function arcPath(cx, cy, r, startDeg, spanDeg) {
    const s = (startDeg - 90) * Math.PI / 180;
    const e = (startDeg + spanDeg - 90) * Math.PI / 180;
    return `M ${cx + r * Math.cos(s)} ${cy + r * Math.sin(s)} A ${r} ${r} 0 ${spanDeg > 180 ? 1 : 0} 1 ${cx + r * Math.cos(e)} ${cy + r * Math.sin(e)}`;
  }

  let capHoldUntil = 0;
  const captureStage = () => $(activeTarget?.stage || 'stageBox');
  // The field weapon widens the arc in every fight: AR ambushes and map battles.
  const weaponArc = () => activeTarget.battle && !activeTarget.event ? 1 + (activeTarget.weapon || 0) * .05 : 1;
  // A battle counts its own combo (a lock keeps it through a miss, fever adds two a hit); the other rings count here.
  const ringCombo = () => activeTarget?.battle ? activeTarget.battle.combo : capCombo;
  function captureSpan() {
    const b = activeTarget.battle;
    if (activeTarget.boss?.fun) return activeTarget.boss.span;                // the fun week: nothing widens it, no combo, weapon or skill
    if (activeTarget.boss) return Math.min(98, (activeTarget.boss.arc - (bossPhase(b) - 1) * activeTarget.boss.step - (activeTarget.boss.shrink || 0) + Math.min(ringCombo(), 4) * 2) * b.arc() * weaponArc());
    if (b) return Math.min(92, (activeTarget.tInfo.arcDeg + Math.min(4, ringCombo()) * activeTarget.tInfo.widen) * b.arc() * weaponArc());
    return Math.min(92, activeTarget.tInfo.arcDeg + capCombo * (activeTarget.tInfo.widen || 0));
  }
  // The share of the arc, around its middle, that counts as precise.
  const coreShare = () => activeTarget.boss?.fun ? 1 : activeTarget.battle?.core() || (activeTarget.tInfo.coreDeg ? activeTarget.tInfo.coreDeg / captureSpan() : .4);
  // The pointer always meets the arc within its first lap. Every further lap without a hit counts as slow.
  function capturePace() {
    const laps = capLaps + Math.floor(Math.max(0, capTravel - captureSpan()) / 360);
    return laps >= (activeTarget.tInfo.fullHits || activeTarget.tInfo.hits) ? 'slow' : laps || capMissed ? 'normal' : 'fast';
  }
  const PACE = { fast: [_t('⚡ 极速 · 额外数量'), '#98ffae'], normal: [_t('普通数量'), '#ffe7b8'], slow: [_t('迟缓 · 最低数量'), '#ff9d8a'] };
  function paintPace() {
    const el = $('capPaceTxt');
    if (activeTarget.boss?.fun) return;                                     // the fun week: the line under the ring is the word of the lock (funKeys)
    if (activeTarget.battle) {                                              // fights are rated at the end, only finds go by laps
      const alert = activeTarget.boss && capTravel >= 360;
      el.textContent = alert ? _t('当心！下圈受击') : _t('破防蓄力 ') + Math.floor(activeTarget.battle.charge || 0) + '%';
      el.style.color = alert ? '#ff9986' : '#ffdf84';
      return;
    }
    const [text, color] = PACE[capturePace()];
    if (el.textContent !== text) { el.textContent = text; el.style.color = color; }
  }
  const paceQty = (pace, max) => pace === 'fast' ? max + 1 : pace === 'slow' ? 1 : 1 + Math.floor(Math.random() * max);
  // ---- The arcs of a boss that plays its own game (`play` in adventure.js).
  // Degrees a second at this tide, with the phase and the skills.
  const bossTurn = (boss, b, tide) => Math.min(boss.top || Infinity, boss.speed * bossPace(boss, b) * tide * (b?.speed() || 1) * 115);
  // How far the pointer still has to go to the near edge of an arc.
  const aheadOf = (deg, span) => capDir > 0 ? (deg - capAngle + 360) % 360 : (capAngle - deg - span + 720) % 360;
  const between = (near, far) => near + Math.random() * (far - near);
  const FAKE = '#57d957';                    // the one thing that tells a fake arc from a real one
  const hasGame = (boss, game) => window.RIFT_ADVENTURE.plays(boss, game);      // a boss in hell plays two games at once
  // ---- The fun week (fun.js): a boss who holds his breath. The arc is as wide as he says and is put 60 to 300 degrees ahead; the pointer keeps its way.
  function placeFun() {
    const span = captureSpan(), [near, far] = window.RIFT_FUN.AHEAD, gap = between(near, far);
    capTargetDeg = (capAngle + (capDir > 0 ? gap : -gap - span) + 720) % 360;
  }
  // His speech bubble (beside his head, the tail at his mouth) changes on events only, never on a timer: the start, a breath, a miss, a hit (fun.js say). It pops out of the tail.
  function funSay(t, kind) {
    const el = $('foeSay');
    changeText(el, window.RIFT_FUN.say(t.boss, kind));
    if (!stillness()) el?.animate?.([{ transform: 'scale(.55)' }, { transform: 'scale(1.1)', offset: .6 }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
  }
  // Both keys grey out while he chokes on the water, and the line under the ring says so; else it holds the rule, so its height never changes. The goldfish in the porthole is dizzy (cell 2 of art/fun-dial.webp: a class, no layout).
  function funKeys(t) {
    const shut = t.lock > 0;
    if (t.keysShut === shut) return;
    t.keysShut = shut;
    for (const id of ['triggerPad', 'rightPad']) { const key = $(id); key.classList.toggle('choked', shut); key.setAttribute('aria-disabled', String(shut)); }
    $('funDial')?.classList.toggle('choke', shut);
    $('funPress')?.classList.toggle('choke', shut);       // the head in the pressure tube wobbles while the keys are shut
    changeText($('capPaceTxt'), shut ? _t('呛到水') : t.boss.tip); $('capPaceTxt').classList.toggle('choke', shut);
  }
  // He swells while he rushes and sinks while he breathes: the CSS `scale` of the foe, which no press and no frame has to lay out. The track takes the shade of `slack`.
  // The goldfish in the porthole is relieved while he breathes (cell 1) and panics while he rushes (cell 0); his bubble speaks at every second breath. This is what is
  // happening now, never what comes next. Nothing else moves for a player who asked for stillness.
  function funLook(t, breath) {
    if (t.breath === breath) return;
    const first = t.breath === undefined;
    t.breath = breath;
    $('funDial')?.classList.toggle('breath', breath);
    // The pressure tube (art/fun-tubes.webp, right): `rush` is the whole story. The column and the head are two CSS transitions of transform that this class starts (up over 1.6 s,
    // down over .3 s). Nothing here knows when the next breath comes. The very first time the tube has to be styled once, or it would start at the top.
    const press = $('funPress');
    if (press) { if (first) getComputedStyle(press.querySelector('.ft-column')).transform; press.classList.toggle('rush', !breath); }
    if (breath && (t.breaths = (t.breaths || 0) + 1) % 2) funSay(t, 'breath');
    $('captureRing').classList.toggle('slack', breath);
    if (stillness()) return;
    const scene = $('arenaScene').classList; scene.toggle('fun-breath', breath); scene.toggle('fun-rush', !breath);
  }
  function placeArc() {
    const { boss } = activeTarget, own = captureSpan(), at = (gap, span) => (capAngle + (capDir > 0 ? gap : -gap - span) + 720) % 360;
    const [near, far] = boss ? boss.gap(capHits) : [74, 142];
    let gap = between(near, Math.min(far, 350 - own));
    if (boss?.see) gap = Math.min(350 - own, Math.max(gap, bossTurn(boss, activeTarget.battle, boss.top ? 1 + boss.tide : activeTarget.tide || 1) * boss.see - own / 2));   // time to see it
    activeTarget.fake = null; activeTarget.leap = null;
    const leap = Math.random() < (boss?.hop || 0);
    if (leap) gap = Math.min(between(215, 240), 350 - own - LEAP.far);                               // the same for both ways, so it gives nothing away
    const hop = !leap ? 0 : Math.random() < .5 ? between(LEAP.near, LEAP.far) : -leapBack(boss, gap, own);
    if (!leap && boss?.twin && Math.random() < boss.twin) {
      const space = between(34, 58), first = Math.random() < .5;       // first: the fake comes first
      gap = Math.min(gap, 350 - own * 2 - space);
      activeTarget.fake = { deg: at(first ? gap : gap + own + space, own), span: own };
      if (first) gap += own + space;
    }
    capTargetDeg = at(gap + hop, own);                                     // the colour goes by where it lands
    rollArcZone();
    if (leap) { capTargetDeg = at(gap, own); activeTarget.leap = { from: capTargetDeg, by: hop * capDir, wait: Math.max(0, gap - leapEdge(boss, gap)), t: 0 }; }
  }
  // The arc of the beast leaps within 10% of a turn of the approaching edge (a little sooner where the pointer is fast, so that the time stays the same), away from the pointer or towards it, near to far degrees.
  // It glides to its new place in `time` seconds.
  const LEAP = { edge: 360 * .10, even: 2.2, near: 42, far: 64, time: .24, react: .42 };
  // even: the pointer speed up to which 10% holds. early: at easy and normal it leaps sooner, when this share of the pointer's way is left.
  const leapEdge = (boss, gap) => boss.early ? gap * boss.early : LEAP.edge * Math.max(1, boss.speed / LEAP.even);
  // How far it may come towards the pointer. The player keeps `react` seconds until the pointer has left the arc, at the highest speed of this phase.
  // Where the pointer is too fast for that, it comes so little that a press aimed at the old middle still hits.
  function leapBack(boss, gap, own) {
    const b = activeTarget.battle, top = Math.min(boss.top || Infinity, boss.speed * bossPace(boss, b) * (1 + boss.tide) * Math.max(1, b.speed()) * 115);
    return Math.min(between(LEAP.near, LEAP.far), Math.max(own * .35, Math.min(gap, leapEdge(boss, gap)) + own - top * LEAP.react));
  }
  // turn: degrees the pointer went on in this frame.
  function moveArcs(target, dt, turn) {
    const l = target.leap;
    if (!l) return;
    if (l.wait > 0) {
      if ((l.wait -= turn) > 0) return;
      cue('tap');
      const foe = $('arenaFoe'); foe?.classList?.add?.('foe-dodge'); setTimeout(() => foe?.classList?.remove?.('foe-dodge'), 380);
    }
    l.t = Math.min(1, l.t + dt / LEAP.time);
    capTargetDeg = (l.from + l.by * (l.t * l.t * (3 - 2 * l.t)) + 720) % 360;      // slow, fast, slow
    if (l.t === 1) target.leap = null;
  }
  function paintFake(core) {
    const f = activeTarget.fake, el = $('capFake');
    if (!el) return;
    const key = f ? [f.deg, f.span, core].join() : '';
    if (activeTarget.fakeKey === key) return;
    activeTarget.fakeKey = key;
    const arc = f ? arcPath(180, 180, 146, f.deg, f.span) : '';
    // Painted exactly like the real arc: edge, colour, stripes, bright centre.
    el.innerHTML = !f ? '' : `<path d="${arc}" stroke="#4a2c22" stroke-width="50"/><path d="${arc}" stroke="${FAKE}" stroke-width="42"/><path d="${arc}" stroke="#fff" stroke-opacity=".38" stroke-width="42" stroke-dasharray="11 11"/>`
      + `<path d="${arcPath(180, 180, 146, f.deg + f.span * (1 - core) / 2, f.span * core)}" stroke="#fffdd0" stroke-width="49"/>`;
  }
  // The plate is painted only when the arc changes. The pointer and its face are separate layers that the
  // compositor moves, so a turning pointer costs no repaint, however long the player stays on the ring.
  let ringKey = null;
  function paintRing() {
    const core = coreShare(), span = captureSpan();
    if (!ringKey || ringKey.angle !== capTargetDeg || ringKey.span !== span || ringKey.core !== core) {
      ringKey = { angle: capTargetDeg, span, core };
      $('capCore').setAttribute('d', arcPath(180, 180, 146, capTargetDeg + span * (1 - core) / 2, span * core));
      const arc = arcPath(180, 180, 146, capTargetDeg, span);
      for (const id of ['capArcEdge', 'capArc', 'capArcCandy']) $(id).setAttribute('d', arc);
    }
    paintFake(core);
    const r = capAngle * Math.PI / 180;
    $('capNeedle').style.transform = `rotate(${capAngle.toFixed(2)}deg)`;
    // The face rides on the pointer tip (146 of 360 from the centre) and always looks upright.
    $('capFace').style.transform = `translate(${(146 * Math.sin(r) / 3.6).toFixed(3)}%,${(146 * (1 - Math.cos(r)) / 3.6).toFixed(3)}%)`;
  }
  // The pointer's painted faces and what a press throws up under them (art/tap.webp: 6 columns, 2 rows).
  const FACES = ['calm', 'glad', 'fierce', 'cut', 'hurt', 'weak'], STRIKES = ['crit', 'sharp', 'plain', 'miss', 'parry', 'crack'];
  const tapCell = (x, y) => `${x * 20}% ${y * 50}%`, TASTES = ['heat', 'cold', 'oil', 'shock'];
  let faceTimer = null, strikeTurn = 0;
  function setFaceExpr(expr) { const el = $('capPoint'); if (el) el.style.backgroundPosition = tapCell(Math.max(0, FACES.indexOf(expr)), 0); }
  // How the pointer answers a press, at once: [face, lasts ms, how far it is driven at the foe, frames of the face, size and frames of the strike].
  const PUNCH = {
    plain: ['glad', 210, .95, ['scale(1.3,1.12)', 'scale(.94,1.06)'], .2, ['scale(.55)', 'scale(1.12)', 'scale(1.2)']],
    crit: ['fierce', 360, .86, ['scale(1.75,1.5)', 'scale(1.35)', 'scale(.95)'], .3, ['scale(.5) rotate(-14deg)', 'scale(1.12)', 'scale(1)']],
    sharp: ['cut', 290, .97, ['scale(.82,1.25)', 'scale(1.1,.95)'], .26, ['scale(.25)', 'scale(1.1)', 'scale(1.16)']],
    crack: ['fierce', 290, .92, ['scale(1.45,1.25)', 'scale(.95,1.04)'], .26, ['scale(.5)', 'scale(1.1)', 'scale(1.2)']],
    parry: ['fierce', 320, .9, ['scale(1.5,1.3)', 'scale(.95)'], .28, ['scale(.5)', 'scale(1.12)', 'scale(1.2)']],
    held: ['weak', 300, 1, ['translateX(-9%) scale(1.12,.88)', 'translateX(7%)', 'translateX(-4%)'], 0], miss: ['hurt', 380, 1, ['translateX(-16%) scale(1.1,.86)', 'translateX(14%) rotate(9deg)', 'translateX(-9%) rotate(-6deg)', 'translateX(5%)'], .19, ['scale(.6)', 'scale(1)', 'scale(1.1)']]
  };
  // tastes: what this press put on the foe, one, or two when they react. Their wreath opens round the strike, so a crit or a cut stays as it is.
  function tapReact(deg, kind, tastes = []) {
    const face = $('capPoint'); if (!face) return;
    const [expr, ms, push, moves, size, throwUp] = PUNCH[kind];
    setFaceExpr(expr); clearTimeout(faceTimer);
    // The look outlasts the few frames the pointer stands still, or nobody sees it.
    faceTimer = setTimeout(() => { if (activeTarget && $('capPoint')) setFaceExpr(defaultFaceExpr()); }, ms);
    if (stillness()) return;
    rerun(face, [...moves.map((transform, i) => ({ transform, offset: i / moves.length, easing: 'ease-out' })), { transform: 'none' }], ms * .85);
    // `scale` of a layer as large as the ring moves the tip towards the middle; the turning itself stays in `transform`.
    if (push < 1) for (const id of ['capNeedle', 'capFace']) $(id)?.animate?.([{ scale: push, easing: 'ease-out' }, { scale: 1 }], 130);
    const all = $('captureRing')?.querySelectorAll?.('.tap-fx');
    const spot = { left: (50 + 40.56 * Math.sin(deg * Math.PI / 180)).toFixed(2) + '%', top: (50 - 40.56 * Math.cos(deg * Math.PI / 180)).toFixed(2) + '%' }, wreaths = $('captureRing')?.querySelectorAll?.('.tap-el');
    if (wreaths?.length) tastes.slice(0, 2).forEach((taste, i) => {
      const el = wreaths[i], turn = i ? 30 : 0, at = (s, r) => `translate(-50%,-50%) rotate(${turn + r}deg) scale(${s})`;
      Object.assign(el.style, spot, { width: `calc(var(--ring)*${tastes.length > 1 ? .4 : .34})`, backgroundPosition: tapCell(TASTES.indexOf(taste), 2) });
      rerun(el, seen([{ opacity: 1, transform: at(.45, -20), easing: 'cubic-bezier(.1,.8,.3,1)' }, { opacity: 1, transform: at(1, 0), offset: .35 }, { opacity: 1, transform: at(1.04, 4), offset: .65 }, { opacity: 0, transform: at(1.2, 10) }]), { duration: 460, delay: i * 90 });
    });
    if (!size || !all?.length) return;
    const el = all[strikeTurn++ % all.length], spin = kind === 'sharp' ? `rotate(${Math.round(deg + (strikeTurn % 2 ? 0 : 90))}deg) ` : '', at = t => `translate(-50%,-50%) ${spin}${t}`;
    Object.assign(el.style, spot, { width: `calc(var(--ring)*${size})`, backgroundPosition: tapCell(STRIKES.indexOf(kind), 1), zIndex: kind === 'sharp' ? 1 : 0 });
    rerun(el, seen([{ opacity: 1, transform: at(throwUp[0]), easing: 'cubic-bezier(.1,.8,.3,1)' }, { opacity: 1, transform: at(throwUp[1]), offset: .4 }, { opacity: 0, transform: at(throwUp[2]) }]), kind === 'crit' ? 300 : 220);
  }
  function defaultFaceExpr() {
    const b = activeTarget?.battle;
    const lives = b ? b.lives : Math.ceil(capStab / 34);
    if (lives <= 1) return 'weak';
    if (ringCombo() >= 5) return 'fierce';
    return 'calm';
  }
  let ringBannerTimer = null;
  function showRingBanner(text, color = '#ffe066', ms = 1400) {
    const el = $('ringBanner');
    if (!el) return;
    el.classList?.remove?.('is-phase');
    el.textContent = text;
    el.style.borderColor = color;
    el.hidden = false;
    clearTimeout(ringBannerTimer);
    if (ms > 0) ringBannerTimer = setTimeout(() => { if ($('ringBanner')) $('ringBanner').hidden = true; }, ms);
  }
  const SKILL_VFX = {
    quantum: 'slash', armor_break: 'slash', overcharge: 'slash', fry_drum: 'slash',
    torch: 'fire', boil_pot: 'fire', kiln: 'fire', solar: 'fire', feast: 'fire', oven: 'oil',
    cryo: 'ice', sousvide: 'ice', centrifuge: 'bolt', prep: 'buff', dark_dish: 'debuff',
    freezer: 'ice', smoker: 'ice', mortar: 'ice',
    microwave: 'bolt', fever_beat: 'bolt',
    jar: 'shield', last_bite: 'shield', steamer: 'heal',
    iron_plate: 'shield', counter_parry: 'shield', combo_lock: 'shield',
    hands: 'heal', vamp_feast: 'heal'
  };
  const vfxKindForSkill = id => SKILL_VFX[id] || 'atk';
  // How hot a fight is: the combo decides, in HEAT steps. The number shows the combo itself; the fire shows the heat,
  // which goes down slowly after a broken combo (coolFire). All of it is transform and opacity on elements that are there from the start.
  // 25 is a full combo in the rating (rateBattle). A steady player lands about one press a second: 40 takes some 40 s of a boss fight (70 to 110 s).
  const HEAT = [5, 12, 25, 40], heatOf = n => HEAT.filter(x => n >= x).length;
  const HEAT_NAMES = [_t('热身完毕'), _t('火力全开'), _t('锅都沸了'), _t('末日狂宴')];
  const stillness = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Settings > effects off: no fire, food, light, chips or strikes. What tells the player something stays: the pointer's answer, words, numbers.
  // Starts the animation of an element that is used again. It keeps hold of the last one: getAnimations() would lay out the page in the middle of a press.
  const rerun = (el, frames, how) => { el?.run?.cancel?.(); if (el) el.run = el.animate?.(frames, how); };
  const plain = () => stillness() || window.BistroAudio?.fx?.() === false;
  // Stove fire behind the ring. The flames are painted (art/heat.webp); the canvas only bends them: a wave runs from the root to the tip, two flames
  // deep, and small ones come loose. It grows with the heat and a press fans the pressed side. A crit or a new step tosses food up as well.
  // It dresses the fight: pointer, arc and foe stay the brightest things. 30 pictures a second, and none while no flame burns.
  const TOSS = [['p_flame_chili', 'p_milk_shroom', 'smog_onion'], ['ember_pepper', 'rust_snail', 'banana_leaf']];
  const heatHtml = () => '<div class="heat-fx" id="heatFx" aria-hidden="true"><canvas id="heatFire"></canvas>' + ['l', 'r'].map((side, k) => `<div class="hf ${side}"><i class="hf-puff"></i><i class="hf-puff b"></i>`
    + TOSS[k].map(id => `<span class="hf-food">${itemIco(D.ITEMS[id])}</span>`).join('') + '</div>').join('') + '</div>';
  const FIRE = { cell: 200, foot: 194, low: [0, .66, .82, .96, 1.1], tall: [0, 0, .82, .96, 1.1] };
  let firePic = null, fireDim = null, fire = null;
  function lightFire() {
    const el = $('heatFire'), g = el?.getContext?.('2d'); fire = null;
    if (!g || typeof Image === 'undefined') return;
    if (!firePic) { firePic = new Image(); firePic.onload = () => {
      fireDim = document.createElement('canvas'); fireDim.width = firePic.naturalWidth; fireDim.height = firePic.naturalHeight; const c = fireDim.getContext('2d');   // the flame behind: the same picture, darker
      c.drawImage(firePic, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#2a1420a0'; c.fillRect(0, 0, fireDim.width, fireDim.height); burn();
    }; firePic.src = './art/heat.webp'; }
    const W = el.clientWidth, H = el.clientHeight, R = $('captureRing').clientWidth, dpr = Math.min(1.5, window.devicePixelRatio || 1), top = -el.offsetTop, deck = $('heatFx').clientHeight;
    el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const one = (right, kind, size, y, ph) => ({ right, kind, size, x: W * .04 + size * .5, y: top + y, ph, h: 0, flare: 0, lean: 0, push: 0, next: 0 });
    fire = { el, g, px: dpr, W, H, pace: 14, gap: 30, seen: 0, last: 0, t: 0, on: false, bits: [], flames: [false, true].flatMap(right => [one(right, 'tall', R * .46, R * .46 - deck * .045, right ? 2.1 : .4), one(right, 'low', R * .42, deck * .975, right ? 4.4 : 3.2)]) };
  }
  // side: true right, false left, null both.
  function fanFire(side, force) {
    if (fire?.el !== $('heatFire')) lightFire();
    if (!fire) return;
    for (const f of fire.flames) if (side === null || f.right === side) { f.flare = Math.min(1, f.flare + force); f.push -= force * 9; f.next = 0; }
    burn();
  }
  function burn() { if (window.BistroAudio?.fx?.() === false) return; if (fire?.el !== $('heatFire')) lightFire(); if (fire && !fire.on) { const me = fire; me.on = true; me.last = me.seen = 0; requestAnimationFrame(now => fireStep(me, now)); } }
  // Each strip leans from where the one above ends to where the one below starts, so the outline stays one line.
  function flamePic(f, pic, col, h, t, wide, strips) {
    const { g, px } = fire, { cell, foot } = FIRE, S = f.size * h, k = S / cell * (1 + .06 * Math.sin(t * 5.3 + f.ph)), row = f.kind === 'tall' ? cell : 0, dy = foot / strips, way = f.right ? -1 : 1;
    const bend = v => S * Math.pow(v, 1.25) * (.085 * Math.sin(v * 5 - t * 7 + f.ph) + .035 * Math.sin(v * 9 - t * 11.5 + f.ph * 2)) + S * v * v * f.lean;
    const X = (f.right ? fire.W - f.x : f.x) * px, Y = f.y * px, high = dy * k;
    let x0 = bend(1);
    for (let i = 0; i < strips; i++) {
      const v1 = 1 - (i + 1) / strips, v = v1 + .5 / strips, x1 = bend(v1), w = S * wide * (1 + .1 * v * Math.sin(v * 6 - t * 8.4 + f.ph)), more = i < strips - 1 ? 1 : 0;
      g.setTransform(px * way, 0, (x1 - x0) / high * px * way, px, X + x0 * px * way, Y - (foot - i * dy) * k * px);
      g.drawImage(pic, col * cell, row + i * dy, cell, dy + more, -w / 2, 0, w, high * (dy + more) / dy);
      x0 = x1;
    }
    g.setTransform(px, 0, 0, px, 0, 0);
  }
  // Bound to its own fight: a picture still due from the last fight must not drive the fire of the next one as well.
  function fireStep(f0, now) {
    if (f0 !== fire || !f0.el.isConnected || window.BistroAudio?.fx?.() === false) { f0.on = false; return; }
    const calm = stillness(), dt = f0.last ? Math.min(.13, (now - f0.last) / 1000) : .033;
    // The pointer comes first: when the screen falls behind for a while, the fire gives way (15 pictures a second, then 8).
    if (f0.seen) { f0.pace += (Math.min(100, now - f0.seen) - f0.pace) * .03; if (f0.pace > 21 && f0.gap < 125) { f0.gap = f0.gap < 60 ? 62 : 125; f0.pace = 12; $('heatFx').classList.add('slow'); } }
    f0.seen = now;
    if (f0.last && now - f0.last < f0.gap) return requestAnimationFrame(next => fireStep(f0, next));
    f0.last = now; if (!calm) f0.t += dt;
    const { g, W, H, t } = f0, warm = activeTarget?.heat || 0, heat = Math.ceil(warm), part = warm > 0 ? warm - heat + 1 : 0, ease = part * part * (3 - 2 * part); let alive = false;
    const hot = heat > 3 || heat === 3 && part === 1 ? 2 : 0, blue = heat === 3 && !hot ? ease : 0;      // on the way down from step 3 the teal and plum fade
    g.clearRect(0, 0, W, H);
    if (fireDim) for (const f of f0.flames) {
      const sizes = FIRE[f.kind], want = heat ? sizes[heat - 1] + (sizes[heat] - sizes[heat - 1]) * ease : 0; f.h += (want - f.h) * Math.min(1, dt * (want > f.h ? 7 : 2.5));
      for (let left = dt; left > 0; left -= .03) { const d = Math.min(.03, left); f.push += (-f.lean * 190 - f.push * 13) * d; f.lean += f.push * d * .55; } f.flare *= Math.exp(-dt * 5.5);
      const h = calm ? want : f.h + f.flare * (.34 + (want ? 0 : .28));
      if (h < .06) continue;
      alive = true; flamePic(f, fireDim, hot + 1, h * 1.08, t * .8 + 1.7, 1.05, 9); flamePic(f, firePic, hot, h, t, 1, 13);
      if (blue > .04) { g.globalAlpha = blue; flamePic(f, firePic, 2, h, t, 1, 13); g.globalAlpha = 1; }
      if (!calm && heat && (f.next -= dt) <= 0 && f0.bits.length < 12) {
        f.next = (1.5 - heat * .25) * (.6 + Math.random() * .8);
        f0.bits.push({ right: f.right, x: f.x + (Math.random() - .6) * f.size * .3, y: f.y - f.size * h * (.55 + Math.random() * .3), s: 15 + Math.random() * 13, life: 0, max: .7 + Math.random() * .5, up: 60 + Math.random() * 50, ph: Math.random() * 6, pic: Math.random() < .6 ? [hot + (Math.random() < .5 ? 0 : 1), 1] : [heat >= 3 && Math.random() < .5 ? 1 : 0, 2] });
      }
    }
    f0.bits = calm ? [] : f0.bits.filter(b => (b.life += dt) < b.max);
    for (const b of f0.bits) {
      const p = b.life / b.max, s = b.s * (1 - p * .65); alive = true; g.save();
      g.translate(b.right ? W - b.x : b.x, b.y - b.up * p); if (b.right) g.scale(-1, 1);
      g.translate(Math.sin(b.life * 9 + b.ph) * 4, 0); g.rotate(Math.sin(b.life * 7 + b.ph) * .3); g.globalAlpha = Math.min(1, (1 - p) * 2.5) * .9;
      g.drawImage(firePic, b.pic[0] * 200, b.pic[1] * 200, 200, 200, -s / 2, -s / 2, s, s); g.restore();
    }
    g.globalAlpha = 1;
    if (alive && !calm) requestAnimationFrame(next => fireStep(f0, next)); else f0.on = false;
  }
  const tipHtml = '<div class="tip-pop" aria-hidden="true"></div><div class="tip-pop" aria-hidden="true"></div>';
  let tipTurn = 0;
  function setHeat(n) { activeTarget.heat = n; const fx = $('heatFx'); if (fx?.dataset) fx.dataset.heat = Math.ceil(n); burn(); }
  // A broken combo turns the fire down to what the combo is worth now, step by step, as a stove that is shut. COOL: seconds to leave each step.
  // Five new hits take about 5 s, twice that for a slow hand: the last step lasts 11 s, so a player who goes on hitting catches the fire before it is out.
  const COOL = [0, 11, 3, 2.5, 2.5];
  function coolFire(t, dt) {
    const floor = heatOf(t.battle.combo), heat = t.heat || 0;
    if (heat <= floor) return;
    const next = Math.max(floor, heat - dt / COOL[Math.ceil(heat)]);
    if (Math.ceil(next) !== Math.ceil(heat)) setHeat(next); else t.heat = next;
  }
  function flashSides(right, strong) {
    if (plain()) return;
    fanFire(right, strong ? .85 : .5); if (strong) { fanFire(!right, .35); toss(right, 2); }
  }
  // Food flies up from behind the ring on one side, turns over and drops back.
  function toss(right, n) {
    const box = $('heatFx')?.querySelector?.(right ? '.hf.r' : '.hf.l'), out = right ? 1 : -1;
    if (!box || plain()) return;
    const food = [...box.querySelectorAll('.hf-food')], from = activeTarget.tossed = (activeTarget.tossed || 0) + 1;
    for (let i = 0; i < n; i++) {
      const x = out * (4 + i * 17 + Math.random() * 8), y = -(74 + (i * 31) % 44 + Math.random() * 16), turn = out * (120 + Math.random() * 120);
      food[(from + i) % food.length].animate?.([
        { opacity: 1, transform: 'translate(0,20px) scale(.6)', easing: 'cubic-bezier(.2,.7,.4,1)' },
        { opacity: 1, transform: `translate(${x * .7}px,${y}px) rotate(${turn * .55}deg)`, offset: .42, easing: 'cubic-bezier(.6,0,.8,.4)' },
        { opacity: 1, transform: `translate(${x}px,${y * .2}px) rotate(${turn}deg)`, offset: .85 }, { opacity: 0, transform: `translate(${x}px,10px) rotate(${turn * 1.15}deg) scale(.8)` }], { duration: 620 + i * 70, delay: i * 35 });
    }
    box.querySelectorAll('.hf-puff').forEach((el, i) => el.animate?.([{ opacity: .9, transform: 'scale(.35)' }, { opacity: .8, transform: `translate(${out * (6 + i * 14)}px,${-16 - i * 12}px)`, offset: .4 }, { opacity: 0, transform: `translate(${out * (9 + i * 18)}px,${-24 - i * 14}px) scale(1.12)` }], { duration: 430, easing: 'ease-out' }));
  }
  // The number jumps at every hit; at a new step it leaps.
  function bumpCombo(leap, strong) {
    if (stillness()) return;
    $('arenaCombo')?.querySelector?.('.combo-num')?.animate?.(leap
      ? [{ transform: 'scale(.7)' }, { transform: 'scale(2.1) rotate(-6deg)', offset: .22 }, { transform: 'scale(.88) rotate(3deg)', offset: .5 }, { transform: 'scale(1.16)', offset: .72 }, { transform: 'none' }]
      : [{ transform: `translateY(${strong ? -6 : -3}px) scale(${strong ? 1.42 : 1.24})` }, { transform: 'scale(.95)', offset: .6 }, { transform: 'none' }], { duration: leap ? 620 : strong ? 210 : 160, easing: 'ease-out' });
  }
  // What was special about a press (crit, precise, armour cracked, parry, blocked, miss): it jumps up at the pointer and is gone upwards within half a second.
  // A plain hit says nothing here; the middle counts it.
  function tipPop(deg, word, kind) {
    const stage = $('captureRing'), all = stage?.querySelectorAll?.('.tip-pop');
    if (!all?.length) return;
    const i = tipTurn++ % all.length, a = deg * Math.PI / 180, left = (50 + 40.56 * Math.sin(a)).toFixed(2) + '%', top = (50 - 40.56 * Math.cos(a)).toFixed(2) + '%', el = all[i], calm = stillness();
    el.className = 'tip-pop ' + kind; el.textContent = word;
    Object.assign(el.style, { left, top });
    const big = kind === 'crit' ? 1.45 : 1.25, up = ['crit', 'parry', 'crack'].includes(kind) ? .045 : 0, at = (y, s) => calm ? 'translate(-50%,-100%)' : `translate(-50%,calc(-100% - var(--ring)*${y + up})) scale(${s})`;   // up: room for the face, which grows
    if (!word) el.run?.cancel?.();
    else rerun(el, [{ opacity: 1, transform: at(0, .4), easing: 'cubic-bezier(.2,.9,.4,1)' }, { opacity: 1, transform: at(.045, big), offset: .2 }, { opacity: 1, transform: at(.04, 1), offset: .36, easing: 'ease-in' }, { opacity: 0, transform: at(.2, .85) }], kind === 'crit' ? 620 : 500);
  }
  // Pieces that break off (art/shards.webp). Each place has its own few elements, made with the fight and used in turn, so nothing piles up in a long one.
  // Row 0 iron, row 1 red enamel, row 2 plate, its two halves and a star.
  const shardAt = (x, y) => `background-position:${(x * 100 / 3).toFixed(2)}% ${y * 50}%`;
  const chips = (kind, n) => Array.from({ length: n }, (_, i) => `<i class="chip ${kind}" style="${shardAt(i % 4, kind === 'iron' ? 0 : 1)}" aria-hidden="true"></i>`).join('');
  // The dots of the track are bulbs, every other one in one picture: they lie under the arc, over the track (see `face`).
  const bulbs = k => `<svg class="bulbs ${k ? 'b' : 'a'}" viewBox="0 0 360 360" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-dasharray="0 50.96" stroke-dashoffset="${k ? -25.48 : 0}"><circle cx="180" cy="180" r="146" stroke-width="21" stroke-opacity=".28"/><circle cx="180" cy="180" r="146" stroke-width="12"/><circle class="hot" cx="180" cy="180" r="146" stroke-width="6"/></g></svg>`;
  const lightHtml = '<i class="glow in" aria-hidden="true"></i>' + bulbs(0) + bulbs(1);
  const ironHtml = `<div class="plate-fx" id="plateFx" aria-hidden="true">${['star', 'whole', 'left', 'right'].map((k, i) => `<i class="plate ${k}" style="${shardAt([3, 0, 1, 2][i], 2)}"></i>`).join('')}${chips('iron', 8)}</div>`;
  // Hidden until they move, so that waiting pieces cost nothing. busy: the phone falls behind (fireStep), then a common hit throws nothing.
  const seen = frames => frames.map(k => ({ visibility: 'visible', ...k })), busy = () => fire?.gap > 30;
  // Throws n pieces from one spot: out along (dx, dy), then down.
  function throwChips(box, kind, n, { left, top, dx = 0, dy = -1, far = 40 }) {
    const all = box?.querySelectorAll?.(':scope > .chip.' + kind);
    if (!all?.length || plain()) return;
    for (let i = 0; i < n; i++) {
      const at = box.chipTurn = ((box.chipTurn || 0) + 1) % all.length, el = all[at], go = far * (.7 + Math.random() * .6), turn = (Math.random() < .5 ? -1 : 1) * (140 + Math.random() * 200);
      const x = dx * go + (n > 3 ? ((i + .5) / n * 2 - 1) * far * 1.5 : (Math.random() - .5) * far * .9), y = dy * go + (Math.random() - .5) * far * .4, size = .75 + Math.random() * .5;
      if (left) Object.assign(el.style, { left, top });
      el.animate?.(seen([{ opacity: 1, transform: `translate(-50%,-50%) scale(${size * .7})`, easing: 'cubic-bezier(.2,.7,.5,1)' },
        { opacity: 1, transform: `translate(calc(-50% + ${x * .75}px),calc(-50% + ${y}px)) rotate(${turn * .5}deg) scale(${size})`, offset: .38, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { opacity: 1, transform: `translate(calc(-50% + ${x * 1.15}px),calc(-50% + ${y + far * 1.1}px)) rotate(${turn * .9}deg) scale(${size})`, offset: .82 },
        { opacity: 0, transform: `translate(calc(-50% + ${x * 1.25}px),calc(-50% + ${y + far * 1.6}px)) rotate(${turn}deg) scale(${size * .8})` }]), { duration: 560 + Math.random() * 160 });
    }
  }
  // The health a hit takes breaks off the band where it now ends (105 of 360 from the centre).
  function chipFoe(pct, lost) {
    if (busy() || !lit()) return;
    const a = pct * 3.6 * Math.PI / 180, s = Math.sin(a), c = Math.cos(a);
    throwChips($('captureRing'), 'red', lost > 5 ? 5 : lost > 1.5 ? 3 : 2, { left: (50 + 29.2 * s).toFixed(2) + '%', top: (50 - 29.2 * c).toFixed(2) + '%', dx: s, dy: -c, far: 34 });
  }
  // The end of the band answers every hit: a bright notch kicks out where the health now ends, bigger for a big hit, and is gone at once.
  function tipFoe(pct, lost) {
    const hand = $('hpTip'), el = hand?.firstElementChild;
    if (!el?.animate || plain()) return;
    hand.style.transform = `rotate(${(pct * 3.6).toFixed(1)}deg)`;
    const big = lost > 5 ? 1.5 : lost > 1.5 ? 1.25 : 1;
    activeTarget.tip?.cancel();
    activeTarget.tip = el.animate([{ opacity: 1, transform: `scale(${1.5 * big},1.05)` }, { opacity: 1, transform: `scale(${big},${1.25 + .1 * big})`, offset: .3, easing: 'ease-in' }, { opacity: 0, transform: 'scale(.4,.8)' }], 300);
  }
  // Light and chips on the ring come with the rapid taps only: while the player aims, nothing moves on the track but the pointer.
  const lit = () => !!activeTarget?.rush;
  function pulseRing(strong) {
    const ring = $('captureRing');
    if (plain() || busy() || !ring?.querySelectorAll) return;
    ring.querySelectorAll('.bulbs').forEach(x => x.animate?.([{ opacity: .85 }, { opacity: .5 }], 240));
    ring.querySelectorAll('.glow').forEach(x => x.animate?.([{ opacity: strong ? .7 : .5 }, {}], strong ? 300 : 200));
  }
  // Iron on the foe. crack: one plate gives way; bare: the last one splits in two; mend: the halves close again.
  function plateFx(note) {
    const box = $('plateFx'), part = k => box?.querySelector?.('.plate.' + k), still = stillness(), mid = 'translate(-50%,-50%)';
    if (!part('whole')?.animate) return;
    box.querySelectorAll('.plate').forEach(el => el.run?.cancel?.());        // not getAnimations(), see rerun
    if (still) return void rerun(part('whole'), seen([{ opacity: .9 }, { opacity: 0 }]), 500);
    const show = (k, frames, duration, more) => rerun(part(k), seen(frames), { duration, ...more });
    if (note === 'mend') return void [['left', -1], ['right', 1]].forEach(([k, d]) => show(k, [{ opacity: 0, transform: `${mid} translateX(${d * 70}px) rotate(${d * 14}deg)` }, { opacity: 1, transform: mid, offset: .45, easing: 'ease-out' }, { opacity: 1, transform: mid + ' scale(1.06)', offset: .55 }, { opacity: 0, transform: mid }], 620));
    const hit = [{ opacity: 0, transform: mid + ' scale(1.25)' }, { opacity: 1, transform: mid + ' scale(.94)', offset: .25 }, { opacity: 1, transform: mid + ' translateX(-5px)', offset: .4 }, { opacity: 1, transform: mid + ' translateX(5px)', offset: .55 }];
    if (note === 'crack') { show('whole', [...hit, { opacity: 1, transform: mid, offset: .7 }, { opacity: 0, transform: mid + ' scale(.97)' }], 460); return throwChips(box, 'iron', 4, { far: 62 }); }
    show('whole', [...hit, { opacity: 1, transform: mid + ' scale(1.05)', offset: .99 }, { opacity: 0, transform: mid }], 190);
    show('star', [{ opacity: 1, transform: mid + ' scale(.4)' }, { opacity: 1, transform: mid + ' scale(1.5) rotate(12deg)', offset: .4 }, { opacity: 0, transform: mid + ' scale(1.7) rotate(16deg)' }], 340, { delay: 170 });
    for (const [k, d] of [['left', -1], ['right', 1]]) show(k, [{ opacity: 1, transform: mid, easing: 'cubic-bezier(.15,.7,.4,1)' },
      { opacity: 1, transform: `${mid} translate(${d * 58}px,-26px) rotate(${d * 24}deg)`, offset: .4, easing: 'cubic-bezier(.6,0,.9,.6)' },
      { opacity: 1, transform: `${mid} translate(${d * 92}px,46px) rotate(${d * 62}deg)`, offset: .8 }, { opacity: 0, transform: `${mid} translate(${d * 104}px,84px) rotate(${d * 80}deg)` }], 820, { delay: 180 });
    setTimeout(() => throwChips(box, 'iron', 8, { far: 96 }), 180);
  }
  // ---- The end of a fight: the foe goes down (or wins), big painted letters pop out of the middle, and only then the result. go: what opens the result.
  // The frame loop counts it, so it waits behind an open window like the fight itself.
  // Cells of art/end-zh.webp (4 x 3, a character each) and art/end-en.webp (a word each).
  const END_WORDS = { win: [[0, 1, 2], 0], lose: [[3, 4], 1], time: [[5, 6, 7], 2], over: [[8, 9, 10, 11], 3] };
  const endLang = () => window.RIFT_I18N?.lang === 'en' ? 'en' : 'zh';
  let endPics = null;                                                          // fetched when a fight starts, so that the letters are there in time
  function endFight(target, won, go) {
    if (!target.arena || !D.RING.end) return go();
    const b = target.battle, endless = !!target.boss?.endless, good = won || endless, calm = stillness(), box = $('endShow'), length = D.RING.end;
    target.ending = { left: length, go }; target.rush = null;
    if (target.gauge?.n > 300) try { localStorage.setItem('rift_fight_fps', JSON.stringify([Math.round(target.gauge.n * 1000 / target.gauge.ms), Math.round(target.gauge.late * 100 / target.gauge.n)])); } catch {}   // shown in the settings
    $('captureRing').classList.remove('rushing', 'waiting', 'surge', 'slack', 'phase-rush', 'phase-3'); $('captureRing').classList.add('over'); $('arenaScene')?.classList?.remove?.('rushing-foe', 'fun-rush', 'fun-breath');
    $('ringBanner').classList.remove('is-phase');
    $('ringBanner').hidden = true; $('btnPause').hidden = true; $('capPaceTxt').textContent = '';
    if (box) endLetters(box, endless ? 'over' : won ? 'win' : b.timeUp ? 'time' : 'lose', calm);
    const foe = $('arenaFoe');
    if (good && !calm) {
      if (!endless) foe?.animate?.([{ transform: 'none' }, { transform: 'translateX(-9px) rotate(-3deg)', offset: .08 }, { transform: 'translateX(9px) rotate(3deg)', offset: .16 }, { transform: 'translateX(-7px) rotate(-3deg)', offset: .24 }, { transform: 'translateY(-10px) rotate(4deg)', offset: .36, easing: 'ease-in' }, { opacity: 1, offset: .62 }, { opacity: 0, transform: 'translateY(62%) rotate(16deg) scale(.92)' }], { duration: 700, fill: 'forwards' });
      throwChips($('captureRing'), 'red', 10, { left: '50%', top: '30%', far: 80 }); toss(false, 3); toss(true, 3); fanFire(null, 1);
    } else if (!good) {
      setHeat(0);
      if (!calm) foe?.animate?.([{ transform: 'none' }, { transform: 'translateY(-6px) scale(1.04)', offset: .3 }, { transform: 'translateY(8px) scale(1.16)', offset: .5, easing: 'ease-out' }, { transform: 'scale(1.08)' }], { duration: 700, fill: 'forwards' });
    }
    cue(good ? 'upgrade' : 'miss'); impact(good ? [60, 40, 110] : [90], true);
    cancelAnimationFrame(capRaf); capRaf = requestAnimationFrame(target.step);
  }
  // The painted letters over the burst or the cracked pan. box: an .end-show. word: a key of END_WORDS.
  function endLetters(box, word, calm = stillness()) {
    const en = endLang() === 'en', cells = en ? [END_WORDS[word][1]] : END_WORDS[word][0], good = word === 'win' || word === 'over';
    box.className = `end-show ${good ? 'good' : 'bad'} n${en ? 1 : cells.length}`; box.hidden = false;
    box.setAttribute('aria-label', { over: _t('挑战结束'), win: _t('胜利！'), time: _t('时间到'), lose: _t('战败了') }[word]);
    box.innerHTML = `<i class="end-veil"></i><div class="end-pop"><i class="end-back"></i><div class="end-letters">${cells.map(k => `<span><i class="${en ? 'end-en' : 'end-zh'}" style="background-position:${en ? `0 ${(9.02 + k * 27.32).toFixed(2)}%` : `${(k % 4 * 100 / 3).toFixed(2)}% ${(k >> 2) * 50}%`}"></i></span>`).join('')}</div>${(good ? ['ember_pepper', 'smog_onion', 'banana_leaf', 'rust_snail', 'p_flame_chili'] : [0, 2, 1, 3, 0]).map((x, i) => `<span class="end-bit b${i}">${good ? itemIco(D.ITEMS[x]) : `<i class="end-scrap" style="${shardAt(x, 0)}"></i>`}</span>`).join('')}</div>`;
    if (!calm && box.animate) popEnd(box, good);
  }
  // Won: the burst goes off and the letters fly out of the middle one by one, too big, too small, right. Lost: they are stamped into the pan.
  // Then they keep hopping in turn, and the whole thing jumps at the player as it goes.
  function popEnd(box, good) {
    const start = 220, step = good ? 90 : 130, q = s => box.querySelector(s), spring = 'cubic-bezier(.2,.8,.4,1)';
    q('.end-back').animate(good
      ? [{ opacity: 1, transform: 'scale(0) rotate(-50deg)', easing: spring }, { opacity: 1, transform: 'scale(1.22) rotate(9deg)', offset: .42 }, { transform: 'scale(.92) rotate(-4deg)', offset: .64 }, { transform: 'scale(1.05) rotate(2deg)', offset: .82 }, { opacity: 1, transform: 'none' }]
      : [{ opacity: 1, transform: 'scale(0) rotate(35deg)', easing: spring }, { opacity: 1, transform: 'scale(1.12) rotate(-8deg)', offset: .4 }, { transform: 'scale(.97) rotate(4deg)', offset: .65 }, { opacity: 1, transform: 'none' }], { duration: 480, delay: start - 100, fill: 'backwards' });
    q('.end-back').animate([{ transform: 'none' }, { transform: 'scale(1.04) rotate(2.5deg)' }, { transform: 'none' }, { transform: 'scale(1.04) rotate(-2.5deg)' }, { transform: 'none' }], { duration: 1000, delay: start + 380, iterations: 2, easing: 'ease-in-out' });
    const all = [...box.querySelectorAll('.end-letters span')], mid = (all.length - 1) / 2;
    all.forEach((el, i) => {
      const from = `translate(${(mid - i) * 88}%,12%)`, tilt = (i % 2 ? 1 : -1) * 14, at = start + i * step, pic = el.firstElementChild;
      el.animate(good
        ? [{ opacity: 0, transform: from + ` scale(.1) rotate(${tilt * 2}deg)`, easing: spring }, { opacity: 1, transform: `translateY(-14%) scale(${all.length > 1 ? 1.42 : 1.12}) rotate(${-tilt}deg)`, offset: .4 }, { transform: `translateY(4%) scale(${all.length > 1 ? 1.12 : 1.03},.8) rotate(${tilt * .3}deg)`, offset: .62 }, { transform: 'translateY(-4%) scale(.95,1.1)', offset: .8 }, { opacity: 1, transform: 'none' }]
        : [{ opacity: 0, transform: `scale(3) rotate(${tilt}deg)`, easing: 'ease-in' }, { opacity: 1, transform: `scale(1.1,.78) rotate(${-tilt * .3}deg)`, offset: .5 }, { transform: 'scale(.95,1.08)', offset: .72 }, { opacity: 1, transform: 'none' }], { duration: good ? 460 : 400, delay: at, fill: 'backwards' });
      pic.animate([{ transform: 'none' }, { transform: good ? 'translateY(-9%) rotate(-3deg)' : 'rotate(-3deg)', offset: .25 }, { transform: 'none', offset: .5 }, { transform: 'none' }], { duration: 560, delay: start + all.length * step + 380 + i * 80, iterations: 3, easing: 'ease-in-out' });
    });
    // What lies round the letters comes out from behind them, last of all.
    box.querySelectorAll('.end-bit').forEach((el, i) => {
      const at = start + all.length * step + 60 + i * 70, x = [150, 80, 0, -80, -150][i], y = [-120, -190, -210, -190, -120][i], turn = i % 2 ? 200 : -200;
      el.animate([{ opacity: 0, transform: `translate(${x}%,${y}%) scale(.2) rotate(${turn}deg)`, easing: spring }, { opacity: 1, transform: `translateY(14%) scale(1.35) rotate(${-turn * .08}deg)`, offset: .55 }, { transform: 'translateY(-6%) scale(.9)', offset: .78 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: at, fill: 'backwards' });
      el.firstElementChild?.animate([{ transform: 'none' }, { transform: 'translateY(-12%) rotate(8deg)' }, { transform: 'none' }], { duration: 640, delay: at + 420, iterations: 2, easing: 'ease-in-out' });
    });
  }
  const END_OUT = 230;                                                         // started by the countdown, not by a delay: a window opened meanwhile stops only the countdown
  function leaveEnd() { if (!stillness()) $('endShow')?.querySelector?.('.end-pop')?.animate?.([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.94)', offset: .4 }, { opacity: 0, transform: 'scale(1.35)' }], { duration: END_OUT, easing: 'ease-in', fill: 'forwards' }); }
  function heatUp(step, count) {
    const el = $('heatWord');
    if (el) { el.className = 'heat-word h' + step; el.innerHTML = `<b>${HEAT_NAMES[step - 1]}</b><small>${_t`${count} 连击`}</small>`; }
    const calm = stillness();
    el?.animate?.(calm ? [{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }] : [{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(.94)', offset: .16 }, { opacity: 1, transform: 'scale(1.04)', offset: .28 }, { opacity: 1, transform: 'none', offset: .72 }, { opacity: 0, transform: 'translateY(-10px)' }], 900);
    fanFire(null, 1); toss(false, 3); toss(true, 3);
    cue('upgrade');
  }
  // After a press in a battle. was: the combo before it, deg: where the pointer was.
  function pressFx({ kind, hit, crit, parried, sharp, right, was, deg, now }) {
    const step = heatOf(now), leap = hit && step > heatOf(was);
    if (hit) setHeat(Math.max(activeTarget.heat || 0, step));
    tipPop(deg, { parry: _t('弹反'), held: _t('挡住了'), miss: _t('失误'), crit: _t('暴击'), crack: _t('碎甲 ').trim(), sharp: _t('精准') }[kind] || '', kind);
    if (hit || parried) { flashSides(right, crit || leap || parried); if (hit) bumpCombo(leap, crit || sharp); }
    else if (was >= 5 && !now && !stillness()) $('arenaCombo')?.animate?.([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], 260);
    if (leap) heatUp(step, now);
  }
  function spawnHitImpact({ dmg = 0, crit = false, miss = false, parry = false, right = false, note = '' } = {}) {
    const vfx = $('arenaVfx');
    const foe = $('arenaFoe');
    if (miss) {
      if (foe?.classList) {
        foe.animate?.([{ transform: 'none' }, { transform: 'translateY(14px) scale(1.18)', offset: .35 }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
      return;                                        // the word itself stands above the pointer (pressFx)
    }
    if (!vfx?.appendChild) return;
    // Rapid taps come ten a second: the same three strikes and four numbers are used in turn, nothing is made or thrown away.
    if (!vfx.hits) {
      const arc = more => `<svg class="vfx-slash-arc ${more}" viewBox="0 0 160 160"><path d="M22 126 Q78 30 140 24 Q92 64 34 136 Z"/></svg>`, rays = '<svg class="vfx-rays" viewBox="0 0 160 160"><circle cx="80" cy="80" r="40"/><path d="M80 24V6M128 52l16-9M128 108l16 9M80 136v18M32 108l-16 9M32 52l-16-9"/></svg>';
      const make = (n, cls, html) => Array.from({ length: n }, () => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; el.setAttribute?.('aria-hidden', 'true'); vfx.appendChild(el); return el; });
      vfx.hits = make(3, 'vfx-impact', arc('') + arc('arc2') + rays); vfx.pops = make(4, 'dmg-pop', ''); vfx.turn = 0;
    }
    const turn = vfx.turn++, play = (el, frames, ms) => rerun(el, seen(frames), { duration: ms, easing: 'cubic-bezier(.16,1,.3,1)' });
    if (!plain()) {
      const imp = vfx.hits[turn % 3], [one, two, rays] = imp.children || [], ms = crit ? 360 : 300;
      imp.className = 'vfx-impact' + (right ? ' slash-r' : '') + (crit ? ' is-crit' : '') + (parry ? ' is-parry' : '');
      const swing = side => [{ opacity: 1, transform: `scaleX(${side}) scale(.35) rotate(-18deg)` }, { opacity: 1, transform: `scaleX(${side}) scale(1.06) rotate(4deg)`, offset: .45 }, { opacity: 0, transform: `scaleX(${side}) scale(1.2) rotate(12deg)` }];
      play(one, swing(right && !crit ? -1 : 1), ms); if (crit) play(two, swing(-1), ms);
      play(rays, [{ opacity: 1, transform: `rotate(${right ? 14 : -14}deg) scale(.4)` }, { opacity: 0, transform: `rotate(${right ? 14 : -14}deg) scale(${crit ? 1.5 : 1.15})` }], ms);
    }
    if (dmg > 0) {
      const pop = vfx.pops[turn % 4], x = `calc(-50% + ${(right ? 12 : -12) + Math.round((Math.random() - .5) * 26)}px)`;
      pop.className = 'dmg-pop' + (crit ? ' crit' : '') + (parry ? ' parry' : ''); pop.textContent = (crit ? '💥 −' : parry ? '⚔️ −' : note ? note + '−' : '−') + dmg;
      play(pop, [{ opacity: 0, transform: `translate(${x},10px) scale(.65)` }, { opacity: 1, transform: `translate(${x},-14px) scale(1.12)`, offset: .22 }, { opacity: 0, transform: `translate(${x},-46px) scale(.92)` }], 620);
    }
    if (foe?.classList && crit) {
      foe.animate?.([{ opacity: .45 }, { opacity: 1 }], 220);     // no class that restarts: that lays out the whole page in the middle of a press; the squash is in recoil
    }
  }
  const FOE_HIT = [{ opacity: 1, easing: 'ease' }, { opacity: .65, offset: .42 }, { opacity: .65 }];   // dims in 80 ms, stays, then is back at once
  function triggerArenaVfx(kind = 'atk') {
    const vfx = $('arenaVfx');
    if (vfx && vfx.appendChild) {
      while ((vfx.querySelectorAll?.('.vfx-layer')?.length || 0) >= 3) vfx.querySelector?.('.vfx-layer')?.remove?.();
      const layer = document.createElement('div');
      layer.className = 'vfx-layer vfx-' + kind;
      const sparks = Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 + 18) * Math.PI / 180;
        return `<i class="vfx-spark" style="--dx:${Math.round(Math.cos(a) * 108)}px;--dy:${Math.round(Math.sin(a) * 108)}px;--rot:${i * 45}deg"></i>`;
      }).join('');
      let sig = '<div class="vfx-beam"></div>';
      if (kind === 'bolt' || kind === 'charge') {
        sig = '<svg class="vfx-sig-svg vfx-bolt-svg" viewBox="0 0 120 180" aria-hidden="true"><path d="M68 4 L34 86 L62 86 L40 174 L92 74 L62 74 Z"/></svg>';
      } else if (kind === 'ice') {
        sig = '<svg class="vfx-sig-svg vfx-ice-svg" viewBox="0 0 140 140" aria-hidden="true"><path d="M70 8 L78 52 L122 36 L88 70 L122 104 L78 88 L70 132 L62 88 L18 104 L52 70 L18 36 L62 52 Z"/></svg>';
      } else if (kind === 'slash' || kind === 'crit') {
        sig = '<svg class="vfx-sig-svg vfx-cross-svg" viewBox="0 0 160 160" aria-hidden="true"><path d="M18 134 Q78 26 144 20 Q92 66 28 142 Z"/><path d="M142 134 Q82 26 16 20 Q68 66 132 142 Z"/></svg>';
      } else if (kind === 'fire' || kind === 'oil') {
        sig = '<div class="vfx-beam"></div><div class="vfx-flame-core"></div>';
      }
      layer.innerHTML = `<div class="vfx-flash"></div><div class="vfx-ring"></div>${sig}${sparks}`;
      vfx.appendChild(layer);
      setTimeout(() => layer.remove?.(), 600);
    }
    const foe = $('arenaFoe');
    if (foe && kind !== 'buff' && kind !== 'heal' && kind !== 'shield') {
      rerun(foe, FOE_HIT, 190);      // a script animation starts over by itself: a class would have to lay out the whole page first, in the middle of a press
    }
    window.BistroAudio.skillFx?.(kind);
  }
  // The boss of the weekly event cannot be beaten (endless): its rings and its pace go by the time (`grow` in events.js).
  const bossPhase = b => b.phase ? b.phase : b.hp * 3 > b.max * 2 ? 1 : b.hp * 3 > b.max ? 2 : 3;
  const bossPace = (boss, b) => boss.pace || 1 + (bossPhase(b) - 1) * boss.accel;
  // Its score takes the place of the life: the damage so far in the middle, and on the ring the way to the next mark.
  function paintScoreRing(b, boss) {
    const next = boss.goals.findIndex(g => b.total < g.need), low = next > 0 ? boss.goals[next - 1].need : 0;
    const total = b.total.toLocaleString('en-US'), el = $('enemyLife'), done = next < 0 ? boss.goals.length : next;
    if (b.scoreShown !== total) { b.scoreShown = total; el.classList?.add?.('score'); el.innerHTML = `<small>${_t('总伤害')}</small><b>${total}</b>`; }   // two rows: one long row leaves the plate
    $('enemyHpRing').style?.setProperty?.('--hp', next < 0 ? '100' : ((b.total - low) / (boss.goals[next].need - low) * 100).toFixed(2));
    if (done > (b.marks || 0)) { b.marks = done; showRingBanner(_t`达到${boss.goals[done - 1].name}！`, '#ffe066'); cue('upgrade'); }
  }
  const changeText = (el, text) => { if (el && el.textContent !== String(text)) el.textContent = text; };
  const changeHtml = (el, html) => { if (el.madeOf !== html || html.includes('fired')) { el.madeOf = html; el.innerHTML = html; } };      // rapid taps repaint ten times a second; what stays the same is left alone, but a skill that fires again lights up again
  // The fun week: the goldfish porthole in the middle, the duck tube at the left (water rises one third and one duck lights up for each hit, bottom first) and the pressure tube
  // at the right (funLook). The ring fills with the hits. The words of the hits are the label of the duck tube. No health, charge, hearts, skills or combo.
  // The tubes stand in the place of the two vitals (which stay hidden in this fight); art/fun-tubes.webp, cell 0 the duck tube, 1 the pressure tube, 2 the relaxed head, 3 the bursting head.
  const funTubes = boss => `<div class="fun-tube left" id="funDucks" role="img" aria-label="${_t`命中 ${0} / ${boss.need}`}" style="--n:0"><div class="ft-body"><div class="ft-glass"><i class="ft-water"></i>${'<i class="fun-duck"></i>'.repeat(boss.need)}</div><i class="ft-art"></i></div></div>`
    + '<div class="fun-tube right" id="funPress" aria-hidden="true"><div class="ft-body"><div class="ft-glass"><i class="ft-column"></i></div><i class="ft-art"></i><span class="ft-head"><i></i></span></div></div>';
  function paintFun(b, boss) {
    const hits = b.funHits || 0, tube = $('funDucks');
    if (b.scoreShown !== hits) {
      b.scoreShown = hits;
      if (tube) {
        tube.setAttribute('aria-label', _t`命中 ${hits} / ${boss.need}`); tube.style.setProperty('--n', hits);       // the water rises by a CSS transform, a duck from the bottom lights up
        tube.querySelectorAll('.fun-duck').forEach((duck, i) => duck.classList.toggle('lit', i < hits));
      }
    }
    $('enemyHpRing').style?.setProperty?.('--hp', (hits / boss.need * 100).toFixed(2));
    changeText($('enemyPhase'), _t('娱乐周'));
    for (const id of ['foeBuffs', 'foeDebuffs', 'arenaCombo']) changeHtml($(id), '');
  }
  function paintArena() {
    const { battle: b, boss, rush } = activeTarget;
    if (boss?.fun) return paintFun(b, boss);
    const { ELEMENTS } = window.RIFT_ADVENTURE;
    const phase = bossPhase(b);
    const life = b.hp + ' / ' + b.max;
    const hpEl = boss?.endless ? null : $('enemyLife');
    if (hpEl && hpEl.textContent !== life) hpEl.textContent = life;
    const fill = $('enemyFill');
    if (fill) fill.style.width = b.hp * 100 / b.max + '%';
    const hpRing = $('enemyHpRing');
    if (boss?.endless) paintScoreRing(b, boss);
    else if (hpRing) {
      const hpPct = Math.max(0, Math.min(100, b.hp * 100 / b.max));
      hpRing.style?.setProperty?.('--hp', hpPct.toFixed(2));
      drainFoe(hpPct);
    }
    changeText($('enemyPhase'), rush
      ? (rush.phase > 1 && boss && !boss.endless ? _t`跨阶破防 · ${boss.phases[rush.phase - 1]}` : _t('破防连打'))
      : boss?.endless ? _t`第 ${phase} 环` : boss ? boss.phases[phase - 1] : _t('遭遇战'));
    const buffsEl = $('foeBuffs');
    if (buffsEl) {
      const drill = activeTarget.practice ? `<span class="foe-icon-pill is-drill">${_t('练习')}</span>` : '', pill = (ico, name, n) => `<span class="foe-icon-pill is-boss">${ico} <em>${name}</em>${n > 1 ? ' ' + n : ''}</span>`;
      changeHtml(buffsEl, drill + (boss?.gradeName ? `<span class="foe-icon-pill is-grade" style="--gc:${boss.gradeColor}">${boss.gradeName}</span>` : '')
        + (boss?.tags || []).map(t => `<span class="foe-icon-pill is-grade" style="--gc:${t.color}">${t.name}</span>`).join('') + (boss?.endless && Number.isFinite(b.saves) ? pill('🛟', _t('可救'), b.saves || '0') : '')
        + (boss?.also ? `<span class="foe-icon-pill is-grade" style="--gc:${boss.also.color}">+ ${boss.also.name}</span>` : '')
        + (!hasGame(boss, 'armor') ? '' : b.plates ? pill('⛓️', _t('铁甲'), b.plates) : pill('💥', _t('甲碎'), b.bare))
        + (b.venom > 0 ? pill('☠️', _t('中毒'), Math.ceil(b.venom)) : '')
        + [['parry', '⚔️', _t('弹反').replace(/^(\p{Script=Han}).*/u, '$1')], ['wide', '🎯', _t('宽')], ['fever', '🔥', _t('狂')], ['sureCrit', '💥', _t('爆')], ['lock', '🔒', _t('锁')]]
          .filter(([k]) => b[k]).map(([k, ico, name]) => `<span class="foe-icon-pill is-buff">${ico} <em>${name}</em>${b[k] > 1 ? ' ' + b[k] : ''}</span>`).join('')
        + (b.plate && b.guard ? `<span class="foe-icon-pill is-buff">🛡️ <em>+${Math.round(b.plated() * 100)}%</em></span>` : '')
        + [['boost', '✨', _t('倍')], ['last', '💗', _t('保')]]
          .filter(([k]) => b[k]).map(([, ico, name]) => `<span class="foe-icon-pill is-buff">${ico} <em>${name}</em></span>`).join(''));
    }
    const debuffsEl = $('foeDebuffs');
    if (debuffsEl) {
      changeHtml(debuffsEl, (rush ? `<span class="foe-icon-pill is-debuff">💫 ${_t('破防')}</span>` : '')
        + (b.mark ? `<span class="foe-icon-pill taste-${b.mark}">${ELEMENTS[b.mark].ico} ${ELEMENTS[b.mark].name}</span>` : '')
        + [['burn', '🔥', _t('烫')], ['open', '🎯', _t('破绽')], ['slow', '❄️', _t('缓')], ['vuln', '💔', _t('破甲')], ['zap', '⚡', _t('过载')], ['steam', '💨', _t('蒸')], ['stew', '🍲', _t('慢煮')]]
          .filter(([k]) => b[k]).map(([k, ico, name]) => `<span class="foe-icon-pill is-debuff">${ico} <em>${name}</em> ${b[k]}</span>`).join(''));
    }
    const zone = activeTarget.arcZone || (rightBonus() ? 'right' : 'left');
    // One mark on each side, the wrong side faint: the number stays in the middle. Drawn, as an iPhone shows ◀ and ▶ as emoji.
    const way = side => `<i class="way ${side}${zone === 'purple' ? ' both' : zone === side ? '' : ' off'}"></i>`;
    const cb = $('arenaCombo');
    const normPct = Math.min(50, ringCombo() * 10), lPct = Math.min(50, (b.comboL || 0) * 10), rPct = Math.min(50, (b.comboR || 0) * 10);
    const totalPct = normPct + lPct + rPct;
    const rushLabel = rush?.phase > 1 ? _t('跨阶连打') : _t('破防连打');
    const comboHtml = rush
      ? `<span class="combo-main"><span class="combo-num" data-n="×${rush.taps}">×${rush.taps}</span></span><small class="combo-sub">${rushLabel}</small>`
      : `<span class="combo-main">${way('left')}<span class="combo-num" data-n="×${ringCombo()}">${ringCombo() > 0 ? '×' + ringCombo() : _t('连击 0')}</span>${way('right')}</span>`
      + `<span class="combo-lr${Math.max(b.comboL || 0, b.comboR || 0) > 99 ? ' long' : ''}"><i class="c-l">L×${b.comboL || 0}</i><i class="c-r">R×${b.comboR || 0}</i></span>`
      + (totalPct > 0 ? `<small class="combo-sub${totalPct >= 150 ? ' max' : ''}">${_t`增伤 +${totalPct}%`}</small>` : '');
    if (cb.comboHtml !== comboHtml) { cb.comboHtml = comboHtml; cb.innerHTML = comboHtml; }      // the same text is not drawn again: it would cut the jump short
    // Light on the ring belongs to the rapid taps. While the player aims, the track stays bare.
    const ringData = $('captureRing')?.dataset; if (ringData) ringData.lit = rush ? Math.max(2, Math.ceil(activeTarget.heat || 0)) : 0;
    const comboStep = rush ? Math.max(2, Math.ceil(activeTarget.heat || 0)) : heatOf(ringCombo());
    cb.className = ringCombo() || rush ? 'combo-t' + (comboStep + 1) : '';
    const outer = $('outerChargeRing');
    if (outer) {
      const ch = Math.max(0, Math.min(100, b.charge || 0));
      outer.style?.setProperty?.('--charge', ch.toFixed(1));
      outer.style?.setProperty?.('--cc', ch >= 80 ? '#d66bff' : ch >= 45 ? '#ffd166' : '#3ce8ff');
      outer.classList?.toggle?.('hot', ch >= 80);
    }
    if (!rush) showHandBonus();
    $('captureRing')?.classList?.toggle?.('armored', hasGame(boss, 'armor') && b.plates > 0);
    const scene = $('arenaScene');
    if (+scene.dataset.phase !== (boss ? phase : 1)) {
      scene.dataset.phase = boss ? phase : 1;
      if (boss && phase > 1 && !activeTarget.breakNow && !rush?.phase) {
        showRingBanner(boss.endless ? _t`第 ${phase} 环：${boss.joined.name}！` + '\n' + boss.joined.text : boss.shouts[phase - 1], '#ff7849');
      }
    }
  }
  // Battle numbers sit on the ring band beside the pointer, so they stay off the score in the middle and on the screen.
  // The middle of the ring has room for one name: "Iron plate, 2 more". Every skill that fired also lights up in the row above.
  const firedText = names => names.length > 1 ? _t`${names[0]}，另 ${names.length - 1} 招` : names[0] || '';
  // Progress of a catch or a job: one piece of the inner circle per hit still needed, and the count under the picture.
  function progressHtml(done, all, sharp = []) {
    const at = deg => { const a = (deg - 90) * Math.PI / 180; return (180 + 111 * Math.cos(a)).toFixed(1) + ' ' + (180 + 111 * Math.sin(a)).toFixed(1); };
    const step = 360 / all, gap = all > 1 ? 4 : .1;
    return '<svg viewBox="0 0 360 360" aria-hidden="true">' + Array.from({ length: all }, (_, i) => `<path class="${i < done ? sharp[i] ? 'got sharp' : 'got' : ''}" d="M ${at(i * step + gap)} A 111 111 0 ${step - 2 * gap > 180 ? 1 : 0} 1 ${at((i + 1) * step - gap)}"/>`).join('') + `</svg><b>${done}/${all}</b>`;
  }
  // Both bars at the sides of a battle ring: one piece for each shield and each heart, all of one height. Without a shield there is no silver part.
  function paintVitals(b) {
    const wrap = $('vitalBar')?.closest?.('.capture-wrap');
    if (!wrap) return;
    const was = b.shown || { lives: b.lives, guard: b.guard };
    const share = Math.max(0, b.lives - (b.drip || 0)) / b.maxLives, last = b.lives <= 1, low = b.lives > 0 && (last || share <= .34);
    const guardNum = b.guard ? '🛡️' + b.guard : '', lifeNum = '♥' + b.lives;
    wrap.querySelectorAll('.vital').forEach(el => {
      el.style.setProperty('--life', share * 100 + '%');
      el.style.setProperty('--guards', b.guard);
      el.style.setProperty('--cells', b.maxLives);
      el.classList.toggle('bare', !b.guard);
      changeText(el.querySelector('.v-guard-num'), guardNum);
      changeText(el.querySelector('.v-life-num'), lifeNum);
      if (b.lives < was.lives || b.guard < was.guard) el.animate?.([{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], 260);
      if (b.lives < was.lives) { const cell = el.querySelector('.v-life'); throwChips(el, 'red', 2, { left: '50%', top: cell.offsetTop + cell.offsetHeight * (1 - share) + 'px', far: 26 }); }
    });
    wrap.classList.toggle('poisoned', b.venom > 0);
    wrap.classList.toggle('life-low', low);
    wrap.classList.toggle('life-last', low && last);
    $('vitalBar').setAttribute('aria-label', _t`护盾 ${b.guard}，生命 ${b.lives}/${b.maxLives}`);
    b.shown = { lives: b.lives, guard: b.guard };
  }
  // The piece a hit takes off the foe stays yellow for a moment and then drains. Quick hits add up in one yellow piece.
  function drainFoe(pct) {
    const el = $('enemyGhost'), t = activeTarget, was = t.hpShown;
    t.hpShown = pct;
    if (!el?.animate || was === undefined || pct === was) return;
    if (pct > was) { t.drain?.cancel(); return; }
    chipFoe(pct, was - pct); tipFoe(pct, was - pct);
    // Where the yellow end stands now, worked out: asking the page would make it lay itself out in the middle of a press.
    const d = t.drain, gone = d?.playState === 'running' ? (d.currentTime || 0) / 1000 : 1, seen = gone < 1 ? gone < .35 ? t.drainFrom : t.drainFrom + (t.drainTo - t.drainFrom) * ((gone - .35) / .65) ** 1.7 : was;
    const from = Math.min(100, Math.max(seen, was, pct + 1.6));                 // a small hit on a big foe still shows
    t.drain?.cancel(); t.drainFrom = from; t.drainTo = pct;
    t.drain = el.animate([{ strokeDasharray: from + ' 200' }, { strokeDasharray: from + ' 200', offset: .35, easing: 'ease-in' }, { strokeDasharray: pct + ' 200' }], 1000);
  }
  function paintScore() {
    const t = activeTarget.tInfo, b = activeTarget.battle, lives = b ? b.lives : Math.ceil(capStab / 34);
    if (b) {
      if (activeTarget.arena) paintArena();
      else $('capHitsTxt').innerHTML = `<span class="foe-hp" style="--hp:${b.hp / b.max * 100}%">${b.hp} / ${b.max}</span>`;
      if (activeTarget.arena) return paintVitals(b);
      const { SKILLS, TRIGGERS, ELEMENTS } = window.RIFT_ADVENTURE;
      const skillIco = id => D.kitPic(id) || SKILLS[id]?.ico || '⚡';
      const icons = ids => ids.slice(0, 3).map(o => skillIco(o.id)).join('') + (ids.length > 3 ? '+' + (ids.length - 3) : '');
      changeHtml($('capSkills'), b.skills.map(k => `<span class="skill-chip ${k.ids.some(o => b.fired?.includes(o.id)) ? 'fired' : ''}"><b>${k.ids.length > 1 ? icons(k.ids) : skillIco(k.ids[0].id) + ' ' + SKILLS[k.ids[0].id].name}</b><small>${TRIGGERS[k.on].tag} ${TRIGGERS[k.on].charge ? Math.round(b.charge || 0) + '%' : Array.from({ length: TRIGGERS[k.on].need }, (_, i) => `<i class="${i < k.count ? 'on' : ''}"></i>`).join('')}</small></span>`).join('')
        + (b.mark ? `<span class="skill-state taste-${b.mark}">${ELEMENTS[b.mark].ico} ${ELEMENTS[b.mark].name}</span>` : '')
        + [['guard', _t('挡')], ['parry', _t('弹反')], ['burn', _t('烫')], ['open', _t('破绽')], ['wide', _t('加宽')], ['slow', _t('减速')], ['fever', _t('狂热')], ['vuln', _t('破甲')], ['sureCrit', _t('必爆')], ['lock', _t('锁连')], ['zap', _t('过载')], ['steam', _t('蒸汤')], ['stew', _t('慢煮')]].filter(([key]) => b[key]).map(([key, name]) => `<span class="skill-state">${name} ${b[key]}</span>`).join('')
        + [['boost', _t('反应加倍')], ['last', _t('保命')]].filter(([key]) => b[key]).map(([, name]) => `<span class="skill-state">${name}</span>`).join(''));
    } else $('capHitsTxt').innerHTML = progressHtml(capHits, t.hits, activeTarget.turns);
    if (activeTarget.isChest) paintChest();
    const guard = b?.guard || 0;
    changeHtml($('capLives'), [0, 1, 2].map(i => `<i class="${i < lives ? '' : 'lost'}">♥</i>`).join('') + (guard ? `<b class="cap-guard">🛡️${guard}</b>` : ''));
    $('capLives').setAttribute('aria-label', _t('还可失误 ') + lives + _t(' 次'));
  }
  // The lid lifts with the last turn of the lock and stays up through the rapid taps.
  function paintChest() {
    const box = $('ringChest'), t = activeTarget.tInfo, look = activeTarget.rush || capHits >= t.hits ? 'ajar' : 'shut';
    box?.style?.setProperty?.('--glow', (.35 + .65 * (t.hits ? capHits / t.hits : 1)).toFixed(2));
    if (!box || box.dataset.look === look) return;
    box.dataset.look = look;
    const pic = box.querySelector?.('.chest'); if (pic) pic.outerHTML = D.chestPic(look);
  }
  const allSharp = target => !target.slipped && target.turns.length >= target.tInfo.hits && target.turns.every(Boolean);
  function turnLock(sharp) {
    const t = activeTarget;
    t.turns.push(sharp); shakeChest(sharp);
    noteBest('chest_core', t.turns.filter(Boolean).length);
    if (allSharp(t)) { capHoldUntil += 140; noteGuide('chest_sharp'); }    // the last one is held a little longer: something is coming
  }
  // Three precise turns: the lock springs and the word is stamped across the ring, then the taps are called while the ring fills up as their clock.
  const SHARP_WORD = .6;                                                   // its share of the show; the call has the rest
  function showSharp(target) {
    const el = document.createElement('div');
    el.className = 'sharp-show'; el.id = 'sharpShow'; el.setAttribute('role', 'status');
    el.innerHTML = `<i class="sharp-flash"></i><b>${_t('全精准！')}</b>`;
    $('captureRing').classList.add('all-sharp'); $('captureRing').appendChild(el);
    if (!stillness()) $('ringChest')?.animate?.([{ transform: 'none' }, { transform: 'scale(.86,.8)', offset: .1 }, { transform: 'translateY(-12%) scale(1.22)', offset: .3, easing: 'ease-in' }, { transform: 'scale(1.08,.94)', offset: .5 }, { transform: 'scale(1.06)' }], { duration: 700, fill: 'forwards' });
    cue('loot'); impact([50, 30, 110], true);
  }
  function tickSharp(target) {
    const r = target.rush, gone = 1 - Math.max(0, r.intro) / D.RING.sharp, el = $('sharpShow');
    $('captureRing').style.setProperty?.('--remaining', Math.max(0, (gone - SHARP_WORD) / (1 - SHARP_WORD) * 100).toFixed(1) + '%');
    if (gone < SHARP_WORD || r.called) return;
    r.called = true; cue('tap'); impact(30);
    if (el) el.innerHTML = `<b class="call">${_t('连点！')}</b>`;
  }
  // The lid goes up in the ring, or it bites, and only then comes the card.
  function openChest(target, taps) {
    if (!D.RING.end) return winChest(target, taps);
    target.mimic = Math.random() < MIMIC_ODDS; target.rush = null;
    target.ending = { left: D.RING.lid, out: true, go: () => winChest(target, taps) };
    const box = $('ringChest'), ring = $('captureRing').classList;
    ring.remove('rushing', 'waiting', 'all-sharp'); ring.add('opened'); $('sharpShow')?.remove?.();
    box?.style?.setProperty?.('--glow', target.mimic ? '0' : '1');
    const pic = box?.querySelector?.('.chest'); if (pic) pic.outerHTML = D.chestPic(target.mimic ? 'mimic' : 'open');
    if (!stillness()) box?.animate?.([{ transform: 'scale(.9,.82)' }, { transform: 'translateY(-6%) scale(1.2)', offset: .35 }, { transform: 'scale(1.1)' }], { duration: 380, fill: 'forwards', easing: 'ease-out' });
    $('triggerPad').disabled = true; $('triggerPad').textContent = ''; $('capPaceTxt').textContent = '';
    cue(target.mimic ? 'miss' : 'upgrade'); impact(target.mimic ? [40, 40, 60] : [40, 20, 60], true);
    cancelAnimationFrame(capRaf); capRaf = requestAnimationFrame(target.step);
  }
  function shakeChest(strong) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const a = strong ? 7 : 4;
    $('ringChest')?.animate?.([{ transform: 'none' }, { transform: `rotate(-${a}deg) scale(1.06)`, offset: .25 }, { transform: `rotate(${a}deg)`, offset: .6 }, { transform: 'none' }], strong ? 240 : 150);
  }
  // Every ring starts with a countdown, every burst of rapid taps with a short opening. Presses count for nothing until then.
  function showIntro(big, small, pic) {
    const el = $('ringIntro');
    if (!el) return;
    // A full-width ！ has its ink on the left of a wide box and pushes the word off centre: the word stands alone.
    el.innerHTML = big ? `${pic || ''}<b>${String(big).replace(/！$/, '')}</b><small>${small}</small>` : '';
    el.hidden = !big;
  }
  function tickIntro(target, elapsed) {
    target.intro -= Math.min(250, elapsed);                    // back from a locked phone: no second is skipped
    const left = Math.ceil(target.intro / 1000);
    if (target.intro > 0) {
      // A find shows what it is from the first second: its picture over the number, its name under it.
      if (left !== target.count) { target.count = left; showIntro(left, target.boss?.tip || (target.def ? D.rarity(target.tInfo.id) + target.def.name : _t('准备')), target.def && itemArtHtml(target.def)); cue('tap'); }
      return;
    }
    showIntro(''); cue('upgrade');
    $('captureRing').classList.remove('waiting');
  }
  function openRush(target) {
    showIntro('');
    $('captureRing').classList.remove('waiting', 'all-sharp'); $('sharpShow')?.remove?.();
    for (const id of target.arena ? ['triggerPad', 'rightPad'] : ['triggerPad']) $(id).textContent = _t('连点！');
    $('capPaceTxt').textContent = _t('连点！');
    cue('upgrade');
  }
  // One frame loop owns the timer, including when a drawer pauses a rush.
  function beginRush(target, finish, phase = 0) {
    const duration = finish ? 1800 : 2200, isPhase = !finish && phase > 1 && target.boss && !target.boss.endless;
    target.rush = { duration, left: duration, taps: 0, finish, intro: D.RING.rush ? D.RING.rush + (isPhase ? 250 : 0) : 0, phase };
    $('captureRing').style.setProperty?.('--remaining', '100%');
    $('captureRing').classList.add('rushing');
    $('captureRing').classList.toggle('phase-rush', isPhase);
    $('captureRing').classList.toggle('phase-3', isPhase && phase >= 3);
    if (target.arena) {
      $('arenaScene')?.classList?.add?.('rushing-foe');
      $('triggerPad').classList.remove('favored');
      $('rightPad').classList.remove('favored');
    }
    if (!finish) { if (target.arena && target.battle.plates > 0) plateFx('bare'); window.RIFT_ADVENTURE.foeBreak(target.battle, target.boss); }
    if (target.arena) paintArena();
    if (isPhase) {
      showRingBanner(target.boss.shouts[phase - 1] + ' · ' + (phase === 2 ? _t('提速 · 目标变窄') : _t('高速 · 目标更窄')), phase >= 3 ? '#ff4d7a' : '#ff7849', 0);
      $('ringBanner')?.classList?.add?.('is-phase');
    }
    if (target.isChest) paintChest();
    $('capPaceTxt').style.color = '#ffe066';
    if (!target.rush.intro) return openRush(target);
    const show = target.isChest;
    if (show) { target.rush.intro = D.RING.sharp; $('captureRing').style.setProperty?.('--remaining', '0%'); }
    for (const id of target.arena ? ['triggerPad', 'rightPad'] : ['triggerPad']) $(id).textContent = _t('准备连点');
    $('capPaceTxt').textContent = show ? '' : _t('准备连点');
    $('captureRing').classList.add('waiting');
    if (show) { $('triggerPad').textContent = ''; return showSharp(target); }
    if (isPhase) {
      showIntro(_t('跨阶段！'), target.boss.phases[phase - 1] + '<br>' + (phase === 2 ? _t('提速 · 目标变窄') : _t('高速 · 目标更窄')));
    } else {
      showIntro(!finish ? _t('破防！') : target.battle ? _t('打倒了！') : target.tInfo.hits ? _t('成功！') : _t('到手！'), _t('准备连点'));
    }
    cue('loot');
  }
  function rushPress(target) {
    const r = target.rush;
    if (r.intro > 0 || r.left <= 0) return;
    r.taps++;
    if (target.isChest) shakeChest(r.taps % 4 === 0);
    let hitRes = { dealt: 0, crit: r.taps % 4 === 0 };
    if (target.arena && target.battle && !r.finish) {
      const b = target.battle;
      hitRes = b.rushHit(r.taps % 4 === 0);
      if (!b.hp) r.left = 0;
    }
    if (target.arena) {
      paintArena();
      recoil(hitRes.crit, r.taps % 2 === 1);
      flashSides(r.taps % 2 === 1, hitRes.crit); pulseRing(hitRes.crit); bumpCombo(false, hitRes.crit);
      spawnHitImpact({ dmg: r.finish ? 0 : hitRes.dealt, crit: hitRes.crit, right: r.taps % 2 === 1 });
    } else $('capHitsTxt').innerHTML = '<b>×' + r.taps + '</b>';
    cue('hit'); impact(hitRes.crit ? 55 : 34, hitRes.crit);
  }
  // Rolled once per catch: the goal line shows it before the tapping is over.
  const baseOf = target => target.base ??= captureQuantity(target.itemId, target.level);
  const tapWorth = target => target.def ? perfect ? baseOf(target) : D.found(target.itemId, target.level) : 1;
  // What the taps have earned so far and the next step. Taps from earlier rushes of the same fight count too.
  function rushGoal(target) {
    if (target.boss?.endless) return '×' + target.rush.taps;
    if (!target.rush.finish) return target.rush.taps >= 6 ? _t('回复就绪') : target.rush.taps + '/6';
    const { TAP_STEPS, tapBonus } = window.RIFT_ADVENTURE, taps = (target.taps || 0) + target.rush.taps;
    const won = tapBonus(taps), next = TAP_STEPS[won];
    return [won && _t`奖励 +${won * tapWorth(target)}`, next && taps + '/' + next].filter(Boolean).join(' · ');
  }
  // Every won ring ends here, after the same rapid taps.
  function finishRing(target) {
    const taps = target.taps || 0;
    if (target.battle) return endFight(target, true, () => target.finish ? target.finish(true, capturePace(), taps) : winAmbush(target, taps));
    if (target.finish) return target.finish(true, capturePace(), taps);
    if (target.isChest) return openChest(target, taps);
    catchItem(target, taps);
  }
  // The clock of a battle runs through hit stop and rapid taps, and rests while the fight is out of sight or an opening plays.
  // A boss has to fall within the limit.
  function tickLimit(target, elapsed) {
    const { BOSS_LIMIT } = window.RIFT_ADVENTURE, b = target.battle;
    if (b.hp <= 0) return false;
    b.spent = (b.spent || 0) + elapsed;
    if (!target.boss) return false;
    const limit = target.boss.limit || BOSS_LIMIT, left = Math.max(0, Math.ceil(limit - b.spent / 1000));
    if (left !== target.left) {
      target.left = left;
      const el = $('foeClock');
      if (el) { el.textContent = '⏱ ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); el.classList.toggle('late', left <= Math.min(20, limit / 3)); }
      if (left === 30 && limit > 30) showRingBanner(_t('⏱ 还剩 30 秒'), '#ff7849');
    }
    if (target.boss.grow?.(b.spent / 1000)) {                              // a new ring joins with the next target
      $('captureRing').classList.add('play-' + target.boss.joined.id);
      if (!target.rush) paintArena();
    }
    if (left) return false;
    b.timeUp = true;
    endFight(target, false, () => target.finish(false));
    return true;
  }
  // ---- Pause. target.menu, from whoever started the fight: restart() starts it anew at no cost,
  // quit() leaves without a result (without it, leaving is losing), note: what leaving costs.
  // During `prep` the other screens are open, and the fight waits behind them with the gear it began with.
  let duelSong = '';      // 'prep' while the moves of a knife duel are set, 'duel' in its show
  const songOf = () => duelSong ? duelSong : mainMode === 'rest' || mainMode === 'codex' ? 'diner' : mainMode === 'farm' ? 'farm' : mode === 'capture' && activeTarget?.battle ? activeTarget.boss ? 'boss' : 'fight' : 'explore';
  function lockDock() {
    window.BistroAudio.scene?.(songOf());
    const dock = $('bottomDock'), t = activeTarget, on = mode === 'capture' && !!t?.arena && !t.prep && (t.finish ? ['map', 'hub'].includes(mainMode) : mainMode === 'ar');
    if (!dock || dock.inert === on) return;
    dock.inert = $('btnMe').inert = on;      // the player's pages lead to other diners and event fights dock.classList?.toggle?.('battle-locked', on);
  }
  function pauseFight() {
    const t = activeTarget;
    if (mode !== 'capture' || !t?.arena || t.paused || t.ending) return;
    t.paused = true; cue('tap'); paintPause();
  }
  function paintPause() {
    const t = activeTarget, el = $('pauseCard'), menu = t.menu || {};
    if (!el) return;
    lockDock();
    el.hidden = !t.paused; $('btnPause').hidden = !!t.paused;
    if (!t.paused) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="pause-card" role="dialog" aria-label="${_t('暂停')}"><b>${_t('战斗暂停')}</b>`
      + `<div class="pause-keys"><button class="pill-btn amber" id="pauseGo">${_t('继续')}</button>`
      + (menu.restart ? `<button class="pill-btn" id="pauseAgain">${_t('重来')}</button>` : '')
      + `<button class="pill-btn" id="pausePrep">${_t('整备')}</button><button class="pill-btn danger" id="pauseQuit">${_t('退出')}</button></div>`
      + (window.RIFT_FUN?.book(state).lines.length ? `<button class="pill-btn pause-book" id="pauseBook">${_t('📒 借口录')}</button>` : '')       // the book of excuses, over the pause
      + `<small>${[menu.restart && !t.event ? _t('整备后换上的装备和技能，选「重来」才会生效。') : '', menu.note || ''].filter(Boolean).join('<br>')}</small></div>`;
    const still = go => () => { if (activeTarget === t && t.paused) go(); };
    $('pauseGo').onclick = still(resumeFight);
    if ($('pauseBook')) $('pauseBook').onclick = still(openExcuses);                   // closing it leads back to this pause: the fight stays paused
    $('pausePrep').onclick = still(() => { t.prep = true; lockDock(); openDrawer('trip', 'gear'); });
    if (menu.restart) $('pauseAgain').onclick = still(() => { t.leave(); menu.restart(); });
    let sure = false;                                                        // leaving takes a second tap
    $('pauseQuit').onclick = still(() => {
      if (!sure) { sure = true; $('pauseQuit').textContent = _t('再点一次'); return; }
      if (menu.quit) { t.leave(); return menu.quit(); }
      if (t.finish) return t.finish(false);
      cancelAnimationFrame(capRaf); loseAmbush(t.enemy); lockDock();
    });
  }
  // The countdown runs again, so nobody is thrown into the middle of a turn.
  function resumeFight() {
    const t = activeTarget;
    t.paused = t.prep = false; paintPause();
    if (!D.RING.ready) return;
    t.intro = D.RING.ready; t.count = 0; $('captureRing').classList.add('waiting');
  }
  // Poison drains the health bars bit by bit. True when it ended the fight.
  function tickVenom(target, seconds) {
    const b = target.battle;
    if (!(b?.venom > 0)) return false;
    const gone = window.RIFT_ADVENTURE.venomTick(b, seconds), step = Math.ceil(b.venom * 4);
    if (gone) { cue('miss'); impact([60, 30, 60], true); }
    if (gone || step !== target.venomStep) { target.venomStep = step; paintScore(); }
    if (b.hp > 0 && b.lives > 0) return false;
    if (b.hp <= 0) finishRing(target); else endFight(target, false, () => target.finish(false));
    return true;
  }
  function tickRush(target, elapsed) {
    const r = target.rush;
    if (r.intro > 0) { if ((r.intro -= Math.min(250, elapsed)) <= 0) openRush(target); else if (target.isChest) tickSharp(target); return; }
    r.left -= elapsed;
    const tenth = Math.max(0, Math.ceil(r.left / 100));
    if (tenth !== r.tenth) {
      r.tenth = tenth;
      $('capPaceTxt').textContent = (tenth / 10).toFixed(1) + ' s · ' + rushGoal(target);
      $('captureRing').style.setProperty?.('--remaining', (r.left / r.duration * 100) + '%');
    }
    if (r.left > 0) return;
    target.taps = (target.taps || 0) + r.taps;
    target.rush = null;
    if (r.phase > 1 && $('ringBanner')) { clearTimeout(ringBannerTimer); $('ringBanner').classList.remove('is-phase'); $('ringBanner').hidden = true; }
    if (r.finish || !target.battle.hp) return finishRing(target);
    if (r.taps >= 6 && !target.boss?.endless) { target.battle.heal(1); target.battle.guard = Math.max(target.battle.guard, 1); }
    $('captureRing').classList.remove('rushing', 'phase-rush', 'phase-3');
    $('arenaScene')?.classList?.remove?.('rushing-foe');
    $('triggerPad').innerHTML = attackLabel(false);
    $('rightPad').innerHTML = attackLabel(true);
    paintScore(); paintRing(); paintPace();
  }
  function pressCapture(right = false) {
    if (mode !== 'capture' || activeTarget.paused || activeTarget.ending) return;
    if (capHoldUntil || activeTarget.intro > 0 || activeTarget.rush?.intro > 0) return void window.BistroAudio.touch?.();
    if (activeTarget.lock > 0) return void window.BistroAudio.touch?.();      // the fun week: he is choking on the water, both keys are locked
    if (activeTarget.rush) return rushPress(activeTarget);
    judgeCaptureTap(capAngle, right);
  }

  // The two keys of a fight on a computer; the settings change them. Space, F and J work as before, unless one was given away.
  const KEYS_STORE = 'rift_keys_v1', KEYS_BASE = { left: 'ArrowLeft', right: 'ArrowRight' };
  let fightKeys = { ...KEYS_BASE }, keyWaiting = '';
  try { Object.assign(fightKeys, JSON.parse(localStorage.getItem(KEYS_STORE))); } catch {}
  const KEY_SIGNS = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\' };
  const keyName = code => code === 'Space' ? _t('空格') : KEY_SIGNS[code] || String(code).replace(/^(Key|Digit|Numpad)/, '').replace(/[<>&"]/g, '');
  const sideMark = right => window.RIFT_DESKTOP ? keyName(right ? fightKeys.right : fightKeys.left) : right ? 'R' : 'L';
  // false: the left key, true: the right one, null: not a key of the fight.
  const sideOfKey = code => code === fightKeys.left ? false : code === fightKeys.right ? true : code === 'KeyJ' ? true : code === 'KeyF' || code === 'Space' ? false : null;
  function keySettings(card) {
    const box = document.createElement('div');
    box.className = 'key-set';
    const draw = () => {
      box.innerHTML = [['left', _t('左击按键')], ['right', _t('右击按键')]].map(([side, label]) => `<div class="gm-row"><strong>${label}</strong><button type="button" class="pill-btn" data-key-side="${side}">${keyWaiting === side ? _t('请按一个键…') : keyName(fightKeys[side])}</button></div>`).join('')
        + `<div class="gm-row"><span class="gm-hint">${_t('空格和 F 也是左击，J 也是右击。改键时按 Esc 取消。')}</span><button type="button" class="pill-btn" data-key-side="">${_t('恢复默认')}</button></div>`;
      box.querySelectorAll('[data-key-side]').forEach(b => { b.onclick = () => { const side = b.dataset.keySide; if (!side) keepKeys({ ...KEYS_BASE }); keyWaiting = side; draw(); }; });
    };
    const keepKeys = next => {
      fightKeys = next; try { localStorage.setItem(KEYS_STORE, JSON.stringify(next)); } catch {}
      if (mode === 'capture' && activeTarget?.arena && $('rightPad')) showHandBonus();      // the fight under the settings names the new key
    };
    const take = e => {
      if (!box.isConnected || !$('accountModal').classList.contains('open')) { keyWaiting = ''; window.removeEventListener('keydown', take, true); return; }
      if (!keyWaiting || /^(Shift|Control|Alt|Meta|Tab|Enter|NumpadEnter|CapsLock|F\d)/.test(e.code) || !e.code) return;
      e.preventDefault(); e.stopPropagation();
      if (e.code !== 'Escape') {
        const other = keyWaiting === 'left' ? 'right' : 'left';
        keepKeys({ ...fightKeys, [keyWaiting]: e.code, ...(fightKeys[other] === e.code ? { [other]: fightKeys[keyWaiting] } : {}) });
      }
      keyWaiting = '';
      draw();
    };
    keyWaiting = '';
    draw();
    card.prepend(box);
    window.addEventListener('keydown', take, true);
  }
  function attackLabel(right) {
    return (right ? _t('右击') : _t('左击')) + '<small>' + sideMark(right) + '</small>';
  }
  // The midpoint of the highlighted arc decides the bonus, including arcs crossing zero.
  const rightBonus = () => (capTargetDeg + captureSpan() / 2) % 360 < 180;
  const rollArcZone = () => {
    if (!activeTarget?.arena || activeTarget.boss?.fun) return;
    // A boss of colours: the colour says which key, not the side of the ring.
    if (hasGame(activeTarget.boss, 'colour')) { activeTarget.arcZone = Math.random() < .1 ? 'purple' : Math.random() < .5 ? 'right' : 'left'; return; }
    activeTarget.arcZone = Math.random() < .22 ? 'purple' : (rightBonus() ? 'right' : 'left');
  };
  const zoneColor = zone => zone === 'purple' ? '#c85cff' : zone === 'right' ? '#ff7849' : '#3ce8ff';
  function showHandBonus() {
    if (activeTarget?.boss?.fun) return;                                    // both keys do the same
    const zone = activeTarget?.arena ? (activeTarget.arcZone || (rightBonus() ? 'right' : 'left')) : (rightBonus() ? 'right' : 'left');
    const isPurple = zone === 'purple', right = zone === 'right';
    for (const [id, side] of [['triggerPad', false], ['rightPad', true]]) {
      const el = $(id), on = !activeTarget?.boss?.blind && (isPurple || right === side);
      el.classList.toggle('favored', on);
      el.classList.toggle('purple-zone', isPurple && on);
      const tip = el.querySelector('small');
      changeText(tip, isPurple && on ? _t('万能 +5') : on ? hasGame(activeTarget?.boss, 'colour') ? _t('同色 +5') : _t('方位 +5') : sideMark(side));
    }
    if (activeTarget?.arena) {
      const col = zoneColor(zone);
      const arcEl = $('capArc'), ringEl = $('captureRing');
      if (arcEl && arcEl.getAttribute?.('stroke') !== col) arcEl.setAttribute('stroke', col);
      if (ringEl) ringEl.style?.setProperty?.('--rc', col);
    }
  }
  function startCapture(target) {
    perfect=true;
    mode = 'capture';
    setScanPadVisible(false);
    activeTarget = target;
    target.weapon = state.gear?.weapon || 0;                              // changes made during a pause wait for the next fight
    capAngle = Math.random() * 360; capDir = 1; capTargetDeg = Math.random() * 360;
    rollArcZone();
    capHits = 0; capStab = 100; capCombo = 0; capMaxCombo = 0; capHoldUntil = 0;
    if (target.isChest) target.turns = [];                                 // each turn of the lock: was it in the bright middle
    else if (!target.battle) { const full = target.tInfo.fullHits || target.tInfo.hits; target.tInfo = { ...target.tInfo, fullHits: full, hits: D.ringHits(full, Math.max(state.exploreLv, target.level || 1)) }; }
    capTravel = 0; capLaps = 0; capMissed = false;
    if (target.boss?.play) { if (!target.boss.endless) target.battle.plates = target.boss.plates; placeArc(); }
    else if (target.boss?.fun) placeFun();
    const t = target.tInfo;
    // A battle has its own stage; finds, chests and field work are one large ring with the picture and the progress in it.
    const what = target.battle ? target.enemy.name : target.job ? t.name : target.isChest ? _t('🔐 撬锁 · ') + t.name : _t`${D.rarity(t.id)}素材 · ${target.def.shape.length} 格`;
    const thing = target.battle ? '<span class="exp-icon">' + target.enemy.icon + '</span>' : target.job ? '<span class="exp-icon">' + target.job.icon + '</span>' : target.isChest ? '<span id="ringChest" class="ring-chest"><i class="chest-rays" aria-hidden="true"></i>' + D.chestPic('shut') + '</span>' : itemArtHtml(target.def);
    const lines = '<div class="cap-line"><span class="cap-lives" id="capLives" role="img"></span><span class="cap-pace" id="capPaceTxt"></span></div>';
    const face = `
          <svg viewBox="0 0 360 360" aria-hidden="true">
            <circle cx="180" cy="184" r="174" fill="#4a2c22" opacity=".45"/>
            <circle cx="180" cy="180" r="174" fill="#2f1f29" stroke="#4a2c22" stroke-width="6"/>
            <circle id="capTrack" cx="180" cy="180" r="146" fill="none" stroke="#4a313e" stroke-width="42"/>
            <circle cx="180" cy="180" r="146" fill="none" stroke="#694a50" stroke-width="6" stroke-linecap="round" stroke-dasharray="0 25.48"/>
            ${target.arena ? `</svg>${lightHtml}<svg class="ring-top" viewBox="0 0 360 360" aria-hidden="true">` : ''}<g id="capFake" fill="none"></g>
            <path id="capArcEdge" fill="none" stroke="#4a2c22" stroke-width="50" stroke-linecap="butt"/>
            <path id="capArc" fill="none" stroke="${t.color}" stroke-width="42" stroke-linecap="butt"/>
            <path id="capArcCandy" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="42" stroke-linecap="butt" stroke-dasharray="11 11"/>
            <path id="capCore" fill="none" stroke="#fffdd0" stroke-width="49"/>
            <circle cx="180" cy="180" r="117" fill="#241720" stroke="#c88d4e" stroke-width="5"/>
            <circle cx="180" cy="180" r="104" fill="none" stroke="#ffcf70" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
          </svg>`;
    const hands = `<i class="tap-el" aria-hidden="true"></i><i class="tap-el" aria-hidden="true"></i><i class="tap-fx" aria-hidden="true"></i><i class="tap-fx" aria-hidden="true"></i>
          <svg class="cap-hand" id="capNeedle" viewBox="0 0 360 360" aria-hidden="true"><path d="M180 -4 V72" stroke="#4a2c22" stroke-width="9"/><path d="M180 -2 V70" stroke="#fff" stroke-width="3.5"/></svg>
          <div class="cap-hand" id="capFace" aria-hidden="true"><i class="tap-face" id="capPoint"></i></div>`;

    // The foe's health: a thick raised band around the numbers. What a hit takes off turns yellow first, then drains.
    const foeRing = `
          <svg class="enemy-hp-ring" id="enemyHpRing" viewBox="0 0 360 360" aria-hidden="true">
            <defs>
              <linearGradient id="hpRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b0"/><stop offset=".5" stop-color="#c88d4e"/><stop offset="1" stop-color="#6b4026"/></linearGradient>
              <linearGradient id="hpRimIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4026"/><stop offset="1" stop-color="#ffdf9e"/></linearGradient>
              <linearGradient id="hpFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb3a0"/><stop offset=".5" stop-color="#ff7d6b"/><stop offset="1" stop-color="#f4574f"/></linearGradient>
            </defs>
            <circle cx="180" cy="180" r="105" fill="none" stroke="#120a12" stroke-width="28"/>
            <circle cx="180" cy="180" r="105" fill="none" stroke="#3a2430" stroke-width="20"/>
            <g transform="rotate(-90 180 180)" fill="none">
              <circle class="hp-ghost" id="enemyGhost" cx="180" cy="180" r="105" pathLength="100" stroke-width="20"/>
              <circle class="hp-now" cx="180" cy="180" r="105" pathLength="100" stroke-width="20"/>
              <circle class="hp-shade" cx="180" cy="180" r="97.5" pathLength="100" stroke-width="5"/>
              <circle class="hp-gloss" cx="180" cy="180" r="110.5" pathLength="100" stroke-width="4"/>
            </g>
            <circle cx="180" cy="180" r="117" fill="none" stroke="url(#hpRim)" stroke-width="4"/>
            <circle cx="180" cy="180" r="93" fill="none" stroke="url(#hpRimIn)" stroke-width="3"/>
          </svg><div class="hp-tip" id="hpTip" aria-hidden="true"><i></i></div>`;
    // One's own state, the same on both sides of the ring: silver shield on top, health below it.
    const vital = side => `<div class="vital ${side}" ${side === 'left' ? 'id="vitalBar" role="img"' : 'aria-hidden="true"'}><b class="v-num v-guard-num"></b><div class="v-tube"><div class="v-cell v-guard"></div><div class="v-cell v-life"><i class="v-ghost"></i><i class="v-fill"></i></div></div><b class="v-num v-life-num"></b>${chips('red', 4)}</div>`;

    captureStage().innerHTML = target.arena ? `
      <div class="capture-wrap arena${target.boss?.fun ? ' fun' : ''}" style="--rc:${t.color}">
        <div class="arena-scene ${target.boss ? 'giant' : ''}" data-boss="${target.boss ? target.boss.key : ''}" id="arenaScene">
          <div class="foe-corners">
            <div class="foe-corner left">
              <div class="foe-title"><b>${target.enemy.name}</b><small id="enemyPhase"></small></div>
              <div class="foe-icons" id="foeBuffs"></div>
            </div>
            <div class="foe-corner right">
              <div class="foe-tools">${target.boss ? `<div class="foe-clock" id="foeClock" role="timer">⏱ ${target.boss.limit ? Math.floor(target.boss.limit / 60) + ':' + String(target.boss.limit % 60).padStart(2, '0') : '2:00'}</div>` : ''}<button class="pause-key" id="btnPause" aria-label="${_t('暂停')}"><i></i></button></div>
              <div class="foe-icons" id="foeDebuffs"></div>
            </div>
          </div>
          <div class="arena-foe-stage">
            <div class="arena-foe-shadow" aria-hidden="true"></div>
            <div id="arenaFoe" class="exp-icon">${target.enemy.icon}</div>
            ${target.boss?.fun ? `<div class="foe-say" id="foeSay" aria-hidden="true">${window.RIFT_FUN.say(target.boss, 'start')}</div>` : ''}
          </div>
          <div class="arena-vfx" id="arenaVfx"></div>
          ${ironHtml}
          <div class="arena-banner-slot"><div class="ring-banner" id="ringBanner" role="status" hidden></div></div>
          <div class="heat-word" id="heatWord" aria-hidden="true"></div>
        </div>
        <div class="arena-ring-deck"><svg class="wing-console-svg" viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="wingGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1c1726"/><stop offset="100%" stop-color="#14101c"/></linearGradient></defs><path d="M 0 -16 Q 200 58 400 -16 L 400 178 Q 310 170 200 170 Q 90 170 0 178 Z" fill="url(#wingGrad)"/><path d="M 0 -16 Q 200 58 400 -16" fill="none" stroke="#b99364" stroke-width="2" stroke-opacity=".75"/><path d="M 0 178 Q 90 170 200 170 Q 310 170 400 178" fill="none" stroke="#b99364" stroke-width="1.8" stroke-opacity=".75"/></svg>${vital('left')}${vital('right')}${target.boss?.fun ? funTubes(target.boss) : ''}
          ${heatHtml()}
          <div class="ring-stage${target.boss?.fun ? ' play-fun' : target.boss?.endless ? ' endless play-' + target.boss.games.join(' play-') : target.boss?.play ? ' play-' + target.boss.play + (target.boss.also ? ' play-' + target.boss.also.play : '') : ''}" id="captureRing"><i class="glow out" aria-hidden="true"></i><div class="outer-charge-ring" id="outerChargeRing" aria-hidden="true"></div>${face}${foeRing}
            <div class="ring-center">${target.boss?.fun ? '<div class="fun-dial" id="funDial" aria-hidden="true"></div>' : ''}<div class="arena-meter"><span class="center-hp" id="enemyLife"></span><strong id="arenaCombo"></strong></div></div>${chips('red', 10)}${hands}${tipHtml}<div class="ring-intro" id="ringIntro" role="status" hidden></div>
          </div>
        </div>
        <div class="cap-line"><span class="cap-pace" id="capPaceTxt">${target.boss?.fun ? target.boss.tip : ''}</span></div>
        <div class="arena-keys"><button class="trigger-pad" id="triggerPad">${attackLabel(false)}</button><button class="trigger-pad" id="rightPad">${attackLabel(true)}</button></div>
        <div class="pause-veil" id="pauseCard" hidden></div>
        <div class="end-show" id="endShow" role="img" hidden></div>
      </div>
    ` : `
      <div class="capture-wrap calm" style="--rc:${t.color}">
        <div class="cap-stats" id="capName"><span>${what}</span>${target.isChest ? `<small>${_t('3 次精准可连点')}</small>` : ''}</div>
        <div class="ring-stage" id="captureRing">${face}
          <div class="ring-center">${thing}</div><div class="cap-progress" id="capHitsTxt"></div>${hands}<div class="ring-intro" id="ringIntro" role="status" hidden></div>
        </div>
        ${lines}
        ${target.battle ? '<div class="skill-row" id="capSkills"></div>' : ''}
        <button class="trigger-pad" id="triggerPad">${target.job ? target.job.action : target.battle ? _t('出手！') : target.isChest ? _t('撬锁！') : _t('抓住！')}</button>
      </div>
    `;
    ringKey = null;
    paintRing(); paintPace(); paintScore();
    setFaceExpr(defaultFaceExpr());
    if (target.arena) $('btnPause').onclick = () => { if (activeTarget === target) pauseFight(); };
    lockDock();
    function bindKey(id, right) {
      const button = $(id), fire = () => {
        if (activeTarget === target && !document.hidden && mainMode === origin &&
            !$('drawer').classList.contains('open') && !$('accountModal').classList.contains('open')) pressCapture(right);
      };
      window.BistroAudio.tapPad(button, fire, true, target.arena);
      button.onpointerdown = e => {
        if (e.button !== 0) return;
        e.preventDefault();
        if (e.isPrimary || target.arena) fire(); else window.BistroAudio.touch?.();   // a second thumb on a single key does not count, but it is felt
      };
    }
    const origin = mainMode;
    bindKey('triggerPad', false);
    if (target.arena) bindKey('rightPad', true);

    const straight = !target.battle && !t.hits;                          // nothing left to aim at: the rapid taps start at once
    target.intro = straight ? 0 : D.RING.ready; target.count = 0;
    if (straight) beginRush(target, true);
    if (target.intro) { $('captureRing').classList.add('waiting'); tickIntro(target, 0); }
    let last = performance.now(), lastLaps = 0; target.step = loop;
    if (target.arena && typeof Image !== 'undefined') endPics ||= ['end-back', 'end-' + endLang()].map(name => Object.assign(new Image(), { src: `./art/${name}.webp` }));
    function loop(now) {
      if (mode !== 'capture' || activeTarget !== target) return;
      if (target.arena) { const g = target.gauge ||= { at: 0, n: 0, ms: 0, late: 0 }, gap = now - g.at; g.at = now; if (gap > 0 && gap < 500) { g.n++; g.ms += gap; if (gap > 25) g.late++; } }
      if (document.hidden || mainMode !== origin || $('drawer').classList.contains('open') || $('accountModal').classList.contains('open') || target.paused) { last = now; capRaf = requestAnimationFrame(loop); return; }   // out of sight: the fight waits
      if (target.ending) {
        target.ending.left -= Math.max(0, Math.min(250, now - last)); last = now;
        if (target.ending.left <= 0) return target.ending.go();
        if (target.ending.left <= END_OUT && !target.ending.out) { target.ending.out = true; leaveEnd(); }
        capRaf = requestAnimationFrame(loop);
        return;
      }
      if (target.intro > 0) {
        tickIntro(target, Math.max(0, now - last)); last = now;
        capRaf = requestAnimationFrame(loop);
        return;
      }
      if (target.battle && !(target.rush?.intro > 0) && tickLimit(target, Math.max(0, Math.min(250, now - last)))) return;
      if (target.rush) {
        tickRush(target, Math.max(0, now - last)); last = now;
        if (activeTarget === target && !target.ending) capRaf = requestAnimationFrame(loop);
        return;
      }
      if (capHoldUntil) {
        last = now;
        if (now >= capHoldUntil) {
          capHoldUntil = 0; lastLaps = 0;
          const b = activeTarget.battle;
          const cleared = b ? b.hp <= 0 : capHits >= t.hits;
          if ((cleared && !target.boss && !(target.turns && !allSharp(target))) ||
              (!cleared && target.arena && b.lives > 0 && target.breakNow)) {
            target.breakNow = false;
            const breakPhase = !cleared ? (target.breakPhase || 0) : 0;
            target.breakPhase = 0;
            beginRush(target, cleared, breakPhase);
            capRaf = requestAnimationFrame(loop);
            return;
          }
          if (cleared) {
            return finishRing(target);
          }
          if (b ? b.lives <= 0 : capStab <= 0) {
            if (b) return endFight(target, false, () => target.finish ? target.finish(false) : loseAmbush(target.enemy));
            if (target.finish) return target.finish(false);
            if (activeTarget.isChest) { restoreExploration(); toast(_t('撬锁失败，宝箱锁死坍缩')); return; }
            mode = 'idle'; setScanPadVisible(true);
            $('stageBox').innerHTML = _t`<div class="scan-hint">信号消散了……点下方 SCAN 重新扫描</div>`;
            toast(_t('捕获失稳，信号逃逸')); updateLensHud();
            return;
          }
          paintRing();
        }
        capRaf = requestAnimationFrame(loop);
        return;
      }
      // Never fast-forward across a target after a stalled frame or a suspended tab.
      const dt = Math.max(0, Math.min(1 / 30, (now - last) / 1000)); last = now;
      const acceleration = 1 + Math.min(capHits, t.hits - 1) * (t.accel || 0);
      target.clock = (target.clock || 0) + dt;
      if (target.boss?.fun) {                                              // the fun week: the speed comes from his breath. The pointer and the clock go on, whatever the keys do
        const speed = target.boss.at(target.clock);
        capAngle = (capAngle + capDir * speed * dt + 360) % 360;
        if (target.lock > 0) { target.lock = Math.max(0, target.lock - dt); funKeys(target); }
        funLook(target, speed < target.boss.top * .4);
        paintRing();
        capRaf = requestAnimationFrame(loop);
        return;
      }
      const c = target.clock * (target.boss?.flow || 1), wild = hasGame(target.boss, 'wild');
      const tide = !target.boss ? 1 : 1 + target.boss.tide * (wild ? .62 * Math.sin(c * 2.1) + .38 * Math.sin(c * 5.3 + 1.7) : Math.sin(c * 2.6));
      target.tide = tide;
      if (wild) { const ring = $('captureRing').classList; ring.toggle('surge', tide > 1.2); ring.toggle('slack', tide < .8); }
      const turn = (target.boss ? bossTurn(target.boss, target.battle, tide) : t.speed * acceleration * tide * (target.battle?.speed() || 1) * 115) * dt;
      capAngle = (capAngle + capDir * turn + 360) % 360;
      capTravel += turn;
      if (target.boss && capTravel >= 720) { judgeBattle(false, false, false, true); capRaf = requestAnimationFrame(loop); return; }
      if (target.boss?.play) moveArcs(target, dt, turn);
      if (target.arena) coolFire(target, dt);
      if (target.boss && tickVenom(target, dt)) return;
      // Veiled: the arc is seen for a moment after each press, and again after a full lap without one.
      if (target.boss?.veil) $('captureRing').classList.toggle('veiled', capTravel > target.boss.veil && capTravel < 360);
      // Between taps the score only changes at a full missed revolution.
      paintRing();
      const laps = Math.floor(Math.max(0, capTravel - (target.boss ? 0 : ringKey.span)) / 360);
      if (laps !== lastLaps) { lastLaps = laps; paintPace(); }
      capRaf = requestAnimationFrame(loop);
    }
    capRaf = requestAnimationFrame(loop);
  }

  function judgeCaptureTap(angle = capAngle, right = false) {
    if (mode !== 'capture') return;
    if (capHoldUntil || activeTarget.rush) return;
    const t = activeTarget.tInfo;
    // Hold the exact painted arc and sample across the result flash.
    capAngle = angle;
    const diff = (angle - capTargetDeg + 360) % 360;
    const hit = diff <= captureSpan();
    if (activeTarget.boss?.fun) return judgeFun(hit);
    if (activeTarget.battle) return judgeBattle(hit, hit && Math.abs(diff - captureSpan() / 2) <= captureSpan() * activeTarget.battle.core() / 2, right);
    if (!hit || capTravel>720 || Math.abs(diff-captureSpan()/2)>captureSpan()*.2) perfect=false;
    capHoldUntil = performance.now() + 115;
    const sharp = hit && Math.abs(diff - captureSpan() / 2) <= captureSpan() * coreShare() / 2;
    if (hit) {
      const crit = !activeTarget.job && !activeTarget.isChest && Math.random() < 0.15;
      capLaps += Math.floor(Math.max(0, capTravel - captureSpan()) / 360); capTravel = 0;
      capHits = Math.min(t.hits, capHits + (crit ? 2 : 1));
      if (activeTarget.isChest) turnLock(sharp);
      capCombo++; capMaxCombo = Math.max(capMaxCombo, capCombo); capDir *= -1;
      if (t.near) { const far = t.near[0] + Math.random() * (t.near[1] - t.near[0]); capTargetDeg = (capAngle + (capDir > 0 ? far : 360 - far - captureSpan())) % 360; }
      else capTargetDeg = (capAngle + 95 + Math.random() * 140) % 360;
      if (crit) {
        tapReact(angle, 'crit');
        const badge = document.createElement('div');
        badge.className = 'crit-flash';
        badge.textContent = _t('⚡ 暴击！进度 +2');
        $('capName')?.appendChild(badge);
        setTimeout(() => badge.remove(), 750);
        cue('loot'); impact([55, 22, 85], true);
      } else {
        tapReact(angle, sharp ? 'sharp' : 'plain');
        cue('hit'); impact(42);
      }
    } else {
      tapReact(angle, 'miss');
      capMissed = true;
      if (activeTarget.isChest) activeTarget.slipped = true;
      capCombo = 0;
      capStab = Math.max(0, capStab - 34);
      cue('miss'); impact([60, 30, 60], true);
    }
    paintPace(); paintScore();
  }

  // A battle: every press deals or takes damage, and runs of presses set off skills.
  function recoil(heavy, right = false) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const foe = activeTarget.arena ? $('arenaFoe') : $('captureRing').querySelector('.exp-icon');
    activeTarget.kick?.cancel();
    const dx = (right ? -1 : 1) * (heavy ? 12 : 6), rot = (right ? -1 : 1) * (heavy ? 5 : 2.5);
    activeTarget.kick = foe?.animate?.([
      { transform: 'none' },
      { transform: `translate(${dx}px,-6px) rotate(${rot}deg) scale(${heavy ? '1.14,0.86' : '1.07,0.93'})`, offset: .22 },
      ...(heavy && activeTarget.arena ? [{ transform: `translate(${dx}px,-6px) rotate(${rot}deg) scale(1.14,0.86)`, offset: .55 }] : []),     // held for a moment: the hit has weight; the pointer never stops
      { transform: 'none' }
    ], heavy ? activeTarget.arena ? 270 : 190 : 120);
  }
  // The fun week: a hit counts and the next arc is put ahead; a miss locks both keys for a second while the pointer and the clock go on.
  // There is no pause of the pointer after a press (capHoldUntil), and nothing but the hits and the time of the last one is kept.
  function judgeFun(hit) {
    const t = activeTarget, b = t.battle, boss = t.boss, deg = capAngle;
    b.funPresses++;
    if (!hit) {
      t.lock = boss.lock; funKeys(t); funSay(t, 'miss');
      tapReact(deg, 'miss'); tipPop(deg, _t('呛到水'), 'miss'); cue('miss'); impact([60, 30, 60], true);
      return;
    }
    b.funHits++; b.funLast = Math.min(boss.limit * 1000, Math.round(b.spent || 0));
    placeFun();
    tapReact(deg, 'plain'); cue('hit'); impact(42);
    paintScore();
    if (b.funHits >= boss.need) endFight(t, true, () => t.finish(true));
    else funSay(t, b.funHits === 1 ? 'hit' : 'hit2');
  }
  function judgeBattle(hit, sharp, right = false, late = false) {
    const was = activeTarget.battle.combo, deg = capAngle;
    const b = activeTarget.battle, phase = bossPhase(b), foe = activeTarget.boss?.play ? activeTarget.boss : null, fake = activeTarget.fake;
    const zone = activeTarget.arena ? (activeTarget.arcZone || (rightBonus() ? 'right' : 'left')) : null;
    const decoy = !!fake && !hit && !late && (capAngle - fake.deg + 360) % 360 <= fake.span;
    const r = foe ? window.RIFT_ADVENTURE.foePress(b, foe, { hit, sharp, right, zone, decoy, late }) : b.press(hit, sharp, right, zone);
    if (foe) { hit = r.hit; sharp = sharp && hit; }                        // the boss may have turned the press down
    if (decoy) activeTarget.fake = null;
    const matched = activeTarget.arena && hit && (zone === 'purple' || (zone === 'right') === right);
    capLaps += hit ? Math.floor(Math.max(0, capTravel - captureSpan()) / 360) : 0;
    const names = r.fired.map(id => window.RIFT_ADVENTURE.SKILLS[id].name);
    if (activeTarget.arena) {
      b.alternating = hit ? (b.lastRight !== right ? (b.alternating || 0) + 1 : 1) : 0;
      b.lastRight = right;
      if (matched) b.hurt(window.RIFT_ADVENTURE.ATTACK.side);
      if (b.alternating === 3) {
        b.hurt(window.RIFT_ADVENTURE.ATTACK.weave); b.alternating = 0;
        names.push(_t('交替连斩'));
      }
      r.dealt = b.dealt;
    }
    if (activeTarget.boss && bossPhase(b) !== phase) {
      activeTarget.breakNow = true;
      if (!activeTarget.boss.endless) activeTarget.breakPhase = bossPhase(b);
    }
    b.fired = r.fired;
    // Only freeze the judged frame. Skill names and damage outlive hit stop.
    const isCrit = !!(r.crit || sharp);
    const heavy = isCrit || names.length > 0;
    capHoldUntil = performance.now() + (heavy ? 72 : 48);
    const kind = r.parried ? 'parry' : !hit ? r.saved ? 'held' : 'miss' : r.crit ? 'crit' : r.note === 'crack' ? 'crack' : sharp ? 'sharp' : 'plain';
    tapReact(deg, kind, r.reacts?.length ? r.reacts.at(-1).split('+') : r.tasted ? [r.tasted] : []);
    if (hit) {
      capTravel = 0; capHits++;
      // Each boss has its own rhythm of turns and distances.
      const { boss } = activeTarget;
      if (!boss || boss.turns(phase, capHits)) capDir *= -1;
      // Place the next arc ahead in the NEW direction, with a clear gap after the press.
      placeArc();
    } else { capMissed = true; if (activeTarget.boss) capTravel = 0; }
    let vfxFired = false;
    if (r.chargeFull) noteGuide('break');
    if (r.fired?.length) noteGuide('skill_fire');
    if (activeTarget.battle) noteBest('combo', activeTarget.battle.maxCombo || 0);
    if (r.reacts?.length) noteGuide('react');
    const react = r.reacts?.length ? window.RIFT_ADVENTURE.REACTIONS[r.reacts.at(-1)].name : '';
    const word = { bare: [_t('💥 铁甲全碎！伤害大增'), '#ffcf54'], mend: [_t('⛓️ 铁甲复原了'), '#c3cfdb'], fake: [_t('🌿 绿色是假的，被反击！'), '#9be88f'], counter: [_t('🐾 按空了，被反击！'), '#ff7a6b'], clash: [_t('☠️ 颜色不对，中毒了！'), '#c78bff'] }[r.note];
    if (word && !r.chargeFull && activeTarget.arena) {
      showRingBanner(...word);
      if (r.note === 'bare') window.BistroAudio.skillFx?.('slash'); else if (r.note !== 'mend') triggerArenaVfx('debuff');
      if (r.note !== 'mend') vfxFired = true;
    } else if (r.chargeFull && activeTarget.arena) {
      activeTarget.breakNow = true;
      showRingBanner(_t('⚡ 蓄力满槽\n破防连打！'), '#ffe066');
      triggerArenaVfx('charge'); vfxFired = true;
    } else if (r.chargeFired && activeTarget.arena) {
      showRingBanner(_t('🌊 蓄力爆发！') + (names.length ? '\n' + firedText(names) : ''), '#79f2ff');
      triggerArenaVfx('charge'); vfxFired = true;
    } else if (r.all && activeTarget.arena) {
      showRingBanner(_t`🎆 全部触发！` + '\n' + firedText(names), '#ffd35c');
      triggerArenaVfx('react'); vfxFired = true;
    } else if (react && activeTarget.arena) {
      showRingBanner(_t`💥 ${react}！` + (names.length ? '\n' + firedText(names) : ''), '#ff9ad5');
      triggerArenaVfx('react'); vfxFired = true;
    } else if (names.length && activeTarget.arena) {
      showRingBanner('⚡ ' + firedText(names), '#ffe066');
      triggerArenaVfx(r.fired.length ? vfxKindForSkill(r.fired[0]) : 'slash'); vfxFired = true;
    } else if (r.parried && activeTarget.arena) {
      showRingBanner(_t('⚔️ 弹反成功！'), '#79f2d0');
      triggerArenaVfx('shield'); vfxFired = true;
    } else if (r.crit && activeTarget.arena) {
      triggerArenaVfx('crit'); vfxFired = true;
    }
    if (activeTarget.arena && ['crack', 'bare', 'mend'].includes(r.note)) plateFx(r.note);
    if (hit) recoil(heavy, right);
    // The damage flies over the foe; what the press came to stands above the pointer for a moment (pressFx).
    if (hit) spawnHitImpact({ dmg: r.dealt, crit: isCrit, parry: r.parried, right, note: r.note === 'crack' ? _t('碎甲 ') : '' });
    else if (r.parried) { recoil(false, right); spawnHitImpact({ dmg: r.dealt, parry: true, right }); }
    else spawnHitImpact({ miss: true });
    if (hit) window.BistroAudio.strike(b.combo, heavy);
    cue(names.length ? 'upgrade' : hit ? isCrit ? 'loot' : 'hit' : 'miss');
    impact(vfxFired ? 0 : hit ? (isCrit ? [55, 24, 90] : 45) : [60, 30, 60], vfxFired ? 'heavy' : (!hit || isCrit));
    paintPace(); paintScore();
    if (activeTarget?.arena) pressFx({ kind, hit, crit: hit && !!r.crit, sharp, parried: r.parried, right, was, deg, now: b.combo });
  }

  window.addEventListener('keydown', e => {
    const right = sideOfKey(e.code);
    if (right === null || e.ctrlKey || e.metaKey || e.altKey || mode !== 'capture' || !(activeTarget?.finish ? ['map','hub'].includes(mainMode) : mainMode === 'ar')) return;
    // Not while something is typed or a window lies over the fight.
    if (/^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '') || $('drawer').classList.contains('open') || document.querySelector('.merchant-modal.open,.ask-modal.open')) return;
    e.preventDefault();
    if (!e.repeat) pressCapture(activeTarget.arena ? right : false);          // a key held down is one press
  });

  // ---- Grid Collision & Stacking ----
  function occupiedMap(items, ignoreUid = null) {
    const map = new Map();
    for (const it of items) if (it.uid !== ignoreUid) for (const [dx, dy] of it.shape) map.set(`${it.x + dx},${it.y + dy}`, it);
    return map;
  }
  const fitsAt = (occ, shape, x, y) => shape.every(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < state.bagCols && y + dy < BAG_ROWS && !occ.has(`${x + dx},${y + dy}`));
  function findNearestFit(items, shape, px, py, ignoreUid = null) {
    const occ = occupiedMap(items, ignoreUid);
    let best = null, far = Infinity;
    for (let x = 0; x < state.bagCols; x++) for (let y = 0; y < BAG_ROWS; y++) {
      const d = Math.abs(x - px) + Math.abs(y - py);
      if (d < far && fitsAt(occ, shape, x, y)) { far = d; best = { x, y, far: d }; }
    }
    return best;
  }
  // Leftmost place over all turns, so the case fills from the left.
  function findFirstFit(items, shape) {
    const occ = occupiedMap(items), turns = [D.normalizeShape(shape), D.rotateShape(shape)];
    for (let x = 0; x < state.bagCols; x++) for (const turn of turns) for (let y = 0; y < BAG_ROWS; y++) if (fitsAt(occ, turn, x, y)) return { x, y, shape: turn };
    return null;
  }
  function usedCells(boxItems) { return boxItems.reduce((sum, it) => sum + it.shape.length, 0); }

  // Tops up stacks, then takes free space. Only what fits nowhere waits in staging.
  function addLoot(id, qty) {
    const cap = D.getStackCap(id), baseShape = D.normalizeShape(boxDef(id).shape), bag = activeItems();
    let left = qty;
    if (cap > 1) for (const it of bag) {
      if (!left || it.id !== id || it.count >= cap) continue;
      const add = Math.min(left, cap - it.count);
      it.count += add; left -= add;
    }
    while (left > 0) {
      const fit = findFirstFit(bag, baseShape);
      if (!fit) break;
      const count = Math.min(left, cap);
      bag.push({ uid: state.nextUid++, id, count, x: fit.x, y: fit.y, shape: fit.shape });
      left -= count;
    }
    if (left) state.staging.push({ uid: state.nextUid++, id, count: left, shape: baseShape });
    return { overflowed: left, text: [left < qty && _t('已放入收纳箱'), left && left + _t(' 份放不下')].filter(Boolean).join(' · ') };
  }
  // Items that fit nowhere must be placed or dropped before the next trip.
  function settleStaging() {
    if (!state.staging.length) return false;
    openDrawer('bag');
    toast(_t('收纳箱满了，请先整理后放入，或放弃素材'));
    return true;
  }

  // ---- UR Recipe Roll (Scaled by Explore Level) & Traveling Merchant ----
  function rollURRecipe(level) {
    const lvDef = D.getExploreLevelDef(level);
    const recipe = D.drawRecipe(state.urUnlocked, lvDef.urRate, Math.random, recipeDrawable);   // open recipes only; boss recipes are never drawn
    return recipe ? learnUR(recipe) : null;
  }
  function learnUR(ur) {
    state.urUnlocked.push(ur.id);
    const dish = urDish(ur);
    fameForRecipe(ur, dish);
    state.dishes.unshift(dish);
    state.menu[dish.id] = { active: false, price: D.calcSuggestedPrice(ur.edibleStars, ur.steps, true, ur.materials) };
    return ur;
  }

  // What a trader carries besides furniture. The codex reads this too.
  const TRADER_TOP = 3, tradersOf = id => D.ITEMS[id].tier > TRADER_TOP ? [] : D.MERCHANT_TYPES.filter(m => m.specialty === 'all' || m.specialty === D.ITEMS[id].cat);
  function generateMerchantOffer(merchantType, merchantLv, home = false) {
    const mType = merchantType || D.MERCHANT_TYPES[Math.floor(Math.random() * D.MERCHANT_TYPES.length)];
    const mLv = Math.max(1, Math.min(5, merchantLv || 1));
    const lvDef = D.MERCHANT_LEVELS[mLv - 1];
    const count = lvDef.minItems + Math.floor(Math.random() * (lvDef.maxItems - lvDef.minItems + 1));

    const allKeys = Object.keys(D.ITEMS).filter(k => D.ITEMS[k].tier <= TRADER_TOP && foodOpen(k));
    const specKeys = allKeys.filter(k => tradersOf(k).includes(mType));
    const pool = specKeys.length >= count ? [...specKeys] : [...specKeys, ...allKeys.filter(k => !specKeys.includes(k))];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const reserved = home ? dinerLife.pack(mType, pool) : null;
    const offer = pool.slice(0, count).map(id => ({
      id,
      price: D.getMerchantSellPrice(id, mLv),
      stock: (1 + Math.floor(Math.random() * (3 + mLv * 2))) * D.found(id, mLv)
    }));

    const furnOffer = [];
    if (mType.sellsFurniture) {
      const fPool = D.FURNITURE.filter(f => !f.rare && furnOpen(f.id));
      for (let i = fPool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [fPool[i], fPool[j]] = [fPool[j], fPool[i]];
      }
      fPool.slice(0, 1 + Math.floor(mLv / 2)).forEach(f => {
        furnOffer.push({ id: f.id, price: Math.round(f.goldCost * 1.15), stock: 1 });
      });
    }
    return { type: mType, lv: mLv, offer, furnOffer, reserved };
  }

  function captureQuantity(id, level) {
    const def = D.ITEMS[id];
    return paceQty(capturePace(), def.cat==='junk' ? 1 : def.isSeasoning ? 2 : 3) * D.found(id, level);
  }
  // A caught material: each tap step adds one portion of the level, or the whole amount again when every press was precise.
  // Only a precise catch can turn into the next tier, 4 % per tap up to the last step.
  function catchItem(target, taps) {
    const { TAP_STEPS, tapBonus } = window.RIFT_ADVENTURE, quantity = baseOf(target) + tapBonus(taps) * tapWorth(target);
    const evolved = perfect && target.def.tier < 5 && taps > 0 && Math.random() < 1 - Math.pow(.96, Math.min(taps, TAP_STEPS.at(-1)));
    const itemId = target.itemId + (evolved ? '__up' : ''), def = D.ITEMS[itemId];
    onCaptureSuccess({ ...target, itemId, def, tier: def.tier, tInfo: D.TIERS[def.tier], quantity });
  }
  // The small extra that comes with every catch.
  const comesAlong = id => D.ITEMS[id].isSeasoning || D.ITEMS[id].cat === 'junk' && D.ITEMS[id].tier <= 1;
  function onCaptureSuccess(target) {
    const def = target.def, t = target.tInfo;
    cue('loot'); impact([30, 35, 65]);

    const pace = capturePace();
    const mainQty = target.quantity ?? captureQuantity(target.itemId, target.level);
    const seasKeys = Object.keys(D.ITEMS).filter(k => D.ITEMS[k].isSeasoning && comesAlong(k) && foodOpen(k));
    const lowJunkKeys = Object.keys(D.ITEMS).filter(k => D.ITEMS[k].cat === 'junk' && comesAlong(k));
    const pickJunk = lowJunkKeys.length && (!seasKeys.length || Math.random() < 0.45);
    const bonusPool = pickJunk ? lowJunkKeys : seasKeys;
    const bonusId = bonusPool[Math.floor(Math.random() * bonusPool.length)];
    const bonusQty = paceQty(pace, pickJunk ? 1 : 3) * D.found(bonusId, target.level);

    markDiscoveredItem(target.itemId);
    markDiscoveredItem(bonusId);
    const r1 = addLoot(target.itemId, mainQty);
    const r2 = addLoot(bonusId, bonusQty);
    // Scan Lv.5: now and then a copy of a curio food that was found already, into the box like the rest.
    const curio = curioDrop('cruise', target.level), r3 = curio ? addLoot(curio, D.CURIO_DROP.count) : { overflowed: 0 };
    if (curio) markDiscoveredItem(curio);
    const curioRow = curio ? `<div class="loot-row"><div class="ico">${itemIco(D.ITEMS[curio])}</div><div class="info"><b>${D.rarity(5)} ${D.ITEMS[curio].name} ×${D.CURIO_DROP.count}</b><div class="sub">${r3.text}</div></div></div>` : '';

    const xpGain = 8 + target.tier * 6;
    state.exploreXp = (state.exploreXp || 0) + xpGain;
    const foundUR = rollURRecipe(target.level), questRow = questDone('catch:' + def.cat, target.quest);
    advanceDailyQuest('capture', 1);

    saveState(); updateHUD();
    mode = 'loot';
    setScanPadVisible(false);
    setArSettling(true);

    const bonusDef = D.ITEMS[bonusId];
    $('stageBox').innerHTML = _t`
      <div class="loot-card" style="--rc:${t.color}">
        <div class="loot-head">
          <div class="loot-title">${D.rarity(t.id)} · 捕获成功！ (+${xpGain} 探索经验)<br><span style="font-size:13px;color:${PACE[pace][1]}">${PACE[pace][0]}</span></div>
          <button class="pill-btn" id="btnCloseLoot">✕ 关闭</button>
        </div>
        ${questRow + (foundUR ? _t`<div class="ur-banner">🌟 领悟收藏菜谱：${D.rarity(foundUR.tier)} ${foundUR.name}</div>` : '') + curioRow}
        <div class="loot-row">
          <div class="ico">${itemIco(def)}</div>
          <div class="info">
            <b>${def.name} ×${mainQty}</b>
            <div class="sub">${def.shape.length}格 · 上限${D.getStackCap(target.itemId)}/叠 · ${r1.text}</div>
          </div>
        </div>
        <div class="loot-row">
          <div class="ico">${itemIco(bonusDef)}</div>
          <div class="info">
            <b>${bonusDef.isSeasoning ? _t('附带调味') : _t('附带杂物')}：${D.rarity(bonusDef.tier) + ' ' + bonusDef.name} ×${bonusQty}</b>
            <div class="sub">${_t`${bonusDef.shape.length}格 · 上限${D.getStackCap(bonusId)}/叠`} · ${r2.text}</div>
          </div>
        </div>
        <div class="loot-actions">
          <button class="pill-btn on" id="btnConfirmLoot">✓ 确认收获</button>
        </div>
      </div>
    `;
    $('btnCloseLoot').onclick = () => restoreExploration();
    $('btnConfirmLoot').onclick = () => restoreExploration();
    if (r1.overflowed + r2.overflowed + r3.overflowed > 0) settleStaging();
    rollRare(def.cat === 'season' ? 'plant' : def.cat);
  }

  // ---- Traveling Merchant Modal (5 Levels, 6 Types, Buy/Sell All, Disappears on Leave) ----
  // ---- A trader visits the diner: same levels and trade window as in exploration. No answer, and the trader leaves. ----
  let dinerTrader = null, nextTraderAt = Date.now() + D.DINER_TRADER.firstMin * 60000;
  function stepDinerTrader(live) {
    if (dinerTrader) {
      if (activeMerchant?.source === 'diner') return;
      if (--dinerTrader.left <= 0) { sendTraderAway(_t('🧳 旅商等不到回应，离开了')); return; }
      paintTraderCall();
      return;
    }
    if (!featureOpen('trip') || !live || activeMerchant || windowUp() || Date.now() < nextTraderAt || Math.random() >= D.DINER_TRADER.chance) return;
    const type = D.MERCHANT_TYPES[Math.floor(Math.random() * D.MERCHANT_TYPES.length)];
    const lv = 1 + Math.floor(Math.random() * Math.max(1, Math.min(D.MERCHANT_LEVELS.length, state.exploreLv || 1)));
    dinerTrader = { uid: 'trader' + Date.now(), type, lv, left: D.DINER_TRADER.waitSec };
    dinerCue('coin');
    paintTraderCall();
  }
  function paintTraderCall() {
    const box = $('traderCall');
    if (!box) return;
    box.hidden = !dinerTrader || !dinerSeen() || editMode || !!visitScene;
    if (!dinerTrader) return;
    const { type, lv, left } = dinerTrader;
    box.innerHTML = `<div class="trader-head"><span class="trader-ico">${D.bookPic('t_' + type.id)}</span><div><b>${_t`${type.name} · Lv.${lv}`}</b><small>${_t('🧳 次元旅商来店里了，要交易吗？')}</small></div></div>
      <div class="trader-time"><i style="width:${left / D.DINER_TRADER.waitSec * 100}%"></i></div>
      <div class="trader-keys"><button class="pill-btn amber" id="traderYes">${COIN + _t('交易')}</button><button class="pill-btn" id="traderNo">${_t('不用了')}</button></div>`;
    $('traderYes').onclick = () => openMerchant({ merchantType: type, merchantLv: lv }, null, 'diner');
    $('traderNo').onclick = () => sendTraderAway('');
  }
  function sendTraderAway(msg) {
    dinerTrader = null;
    nextTraderAt = Date.now() + D.DINER_TRADER.gapMin * 60000;
    paintTraderCall();
    if (msg) pushEvent(msg);
  }
  function openMerchant(target, candIdx, source = 'rift') {
    const mType = (target && target.merchantType) || D.MERCHANT_TYPES[0];
    const mLv = (target && target.merchantLv) || 1;
    // A trader out on a cruise: going in is the step of a quest, or what brings one.
    const questRow = source === 'rift' ? questDone('trader', target?.quest) : '';
    if (target) delete target.quest;
    activeMerchant = { ...generateMerchantOffer(mType, mLv, source === 'diner'), candIdx, source, questRow };
    if (activeMerchant.reserved) dinerLife.invoice(activeMerchant);
    if (source === 'diner' && $('traderCall')) $('traderCall').hidden = true;
    if (!state.discoveredMerchants.includes(mType.id)) state.discoveredMerchants.push(mType.id);
    activeMerchantTab = 'buy';
    document.querySelectorAll('[data-mtab]').forEach(x => x.classList.toggle('active', x.dataset.mtab === 'buy'));
    if(mainMode==='ar') stopCamera();
    $('merchantModal').classList.add('open');
    pageTop($('merchantBody'));
    renderMerchant();
    rollRare('trader');
  }
  function renderMerchant() {
    if (!activeMerchant) return;
    const { type, lv, offer, furnOffer } = activeMerchant;
    if ($('merchantTitle')) $('merchantTitle').innerHTML = `${D.bookPic('t_' + type.id)} <span>${type.name} Lv.${lv}</span>`;
    if ($('merchantDesc')) {
      $('merchantDesc').textContent = _t`${type.desc} · 货品 ${offer.length} 种`;
      if (activeMerchant.reserved) {
        const product = D.ITEMS[activeMerchant.reserved.id].name;
        $('merchantDesc').textContent += ' · ' + (activeMerchant.reserved.times > 2 ? _t`你常买的「${product}」这回也带了。` : _t`我给你把「${product}」放在货单最前面了。`);
      }
      if (activeMerchant.questRow) $('merchantDesc').insertAdjacentHTML?.('beforeend', activeMerchant.questRow);
    }
    $('merchantGoldBar').textContent = _t`金币：${D.money(state.gold)}`;
    for (const [id, tab] of [['btnBuyAll', 'buy'], ['btnSellAll', 'sell']]) if ($(id)) { $(id).style.display = activeMerchantTab === tab ? 'inline-flex' : 'none'; $(id).classList.toggle('hidden', activeMerchantTab !== tab); }

    const body = $('merchantBody');
    pageTop(body, activeMerchantTab);
    if (activeMerchantTab === 'buy') {
      const furnHtml = (furnOffer || []).map((f, fIdx) => {
        const def = D.FURNITURE.find(x => x.id === f.id);
        if (!def) return '';
        const can = f.stock > 0 && state.gold >= f.price;
        return _t`
          <div class="card-row" style="border-color:rgba(240,168,75,0.45);">
            <div class="rec-ico">${furnitureIcon(def)}</div>
            <div class="rec-info">
              <div class="rec-title" style="color:var(--amber);">[家具] ${def.name}</div>
              <div class="rec-desc">${def.bonusText} · 售价 ${COIN}${D.money(f.price)} · 余 ${f.stock}</div>
            </div>
            <button class="craft-btn" data-fbuy="${fIdx}" ${can ? '' : 'disabled'}>购买</button>
          </div>
        `;
      }).join('');
      const itemHtml = offer.map((m, idx) => {
        const def = D.ITEMS[m.id], ti = D.TIERS[def.tier];
        const can1 = m.stock > 0 && state.gold >= m.price;
        return _t`
          <div class="card-row">
            <div class="rec-ico">${itemIco(def)}</div>
            <div class="rec-info">
              <div class="rec-title" >${D.rarity(ti.id)} ${def.name}</div>
              <div class="rec-desc">单价 ${COIN}${D.money(m.price)} · 余量 ${m.stock}</div>
            </div>
            <div style="display:flex;gap:4px;">
              <button class="craft-btn" data-mbuy="${idx}" data-qty="1" ${can1?'':'disabled'}>买1</button>
              <button class="pill-btn amber" data-mbuy="${idx}" data-qty="all" ${can1?'':'disabled'}>全买</button>
            </div>
          </div>
        `;
      }).join('');
      body.innerHTML = furnHtml + itemHtml;

      body.querySelectorAll('[data-fbuy]').forEach(b => {
        b.onclick = () => {
          const f = furnOffer[Number(b.dataset.fbuy)];
          if (!f || f.stock <= 0 || state.gold < f.price) return;
          state.gold -= f.price;
          f.stock -= 1;
          if (activeMerchant.source === 'diner') { book('big', f.price); state.furnitureInv[f.id] = (state.furnitureInv[f.id] || 0) + 1; toast(_t('购入餐厅家具！')); }
          else { const res = addLoot('furn:' + f.id, 1); toast(_t('家具放进收纳箱：') + res.text); }   // in the field it goes into the box
          advanceDailyQuest('trade_merchant', 1); noteGuide('trader_buy');
          saveState(); updateHUD(); renderMerchant();
        };
      });
      body.querySelectorAll('[data-mbuy]').forEach(b => {
        b.onclick = () => {
          const idx = Number(b.dataset.mbuy), item = offer[idx];
          const maxAfford = Math.floor(state.gold / item.price);
          const want = b.dataset.qty === 'all' ? Math.min(item.stock, maxAfford) : 1;
          if (want <= 0) { toast(_t('金币或库存不足')); return; }
          state.gold -= want * item.price;
          item.stock -= want;
          dinerLife.bought(activeMerchant, item.id, want);
          const home = activeMerchant.source === 'diner', res = home ? null : addLoot(item.id, want);
          if (home) { state.vault[item.id] = (state.vault[item.id] || 0) + want; book('food', want * item.price); }
          markDiscoveredItem(item.id);
          advanceDailyQuest('trade_merchant', 1); noteGuide('trader_buy');
          saveState(); updateHUD(); renderMerchant();
          cue('coin'); toast(home ? _t`购买 ${D.ITEMS[item.id].name} ×${want}（入仓库）` : _t`购买 ${D.ITEMS[item.id].name} ×${want}：${res.text}`);
        };
      });
    } else {
      const rows = activeItems().filter(it => !isGoods(it.id)).map(it => ({ it }));   // furniture, blueprints and supplies are not for sale
      if (!rows.length) {
        body.innerHTML = _t`<div style="font-size:14px;color:var(--muted);padding:12px 0;">收纳箱里暂无可出售的素材。</div>`;
        return;
      }
      body.innerHTML = rows.map((r, idx) => {
        const def = D.ITEMS[r.it.id];
        const sellPrice = D.getMerchantBuyPrice(r.it.id, type);
        const cnt = r.it.count || 1;
        const isSpec = type.specialty === 'all' || def.cat === type.specialty;
        return _t`
          <div class="card-row">
            <div class="rec-ico">${itemIco(def)}</div>
            <div class="rec-info">
              <div class="rec-title">${def.name} ×${cnt}</div>
              <div class="rec-desc">收购价 ${COIN}${sellPrice}/个 ${isSpec ? _t('<b style="color:var(--amber);">[高价专收]</b>') : ''}</div>
            </div>
            <div style="display:flex;gap:4px;">
              <button class="craft-btn" data-msell="${idx}" data-qty="1">卖1</button>
              ${cnt > 1 ? _t`<button class="pill-btn amber" data-msell="${idx}" data-qty="all">全卖</button>` : ''}
            </div>
          </div>
        `;
      }).join('');
      body.querySelectorAll('[data-msell]').forEach(b => {
        b.onclick = () => {
          const r = rows[Number(b.dataset.msell)];
          const sellPrice = D.getMerchantBuyPrice(r.it.id, type);
          const cnt = r.it.count || 1;
          const qty = b.dataset.qty === 'all' ? cnt : 1;
          state.gold += qty * sellPrice;
          if (qty >= cnt) setActiveItems(activeItems().filter(x => x.uid !== r.it.uid));
          else r.it.count -= qty;
          advanceDailyQuest('trade_merchant', 1); noteGuide('trader_sell');
          saveState(); updateHUD(); renderMerchant();
          if (openWindow === 'bag') renderBag();
          cue('coin'); toast(_t`卖出获得 +${D.money(qty * sellPrice)} 金币`);
        };
      });
    }
  }

  $('btnBuyAll').onclick = () => {
    if (!activeMerchant) return;
    let bought = 0, spent = 0;
    for (const m of activeMerchant.offer) {
      if (m.stock <= 0) continue;
      const canQty = Math.min(m.stock, Math.floor(state.gold / m.price));
      if (canQty <= 0) continue;
      state.gold -= canQty * m.price;
      m.stock -= canQty;
      dinerLife.bought(activeMerchant, m.id, canQty);
      if (activeMerchant.source === 'diner') { state.vault[m.id] = (state.vault[m.id] || 0) + canQty; book('food', canQty * m.price); }
      else addLoot(m.id, canQty);
      markDiscoveredItem(m.id);
      bought += canQty; spent += canQty * m.price;
    }
    if (bought > 0) { advanceDailyQuest('trade_merchant', 1); noteGuide('trader_buy'); }
    saveState(); updateHUD(); renderMerchant();
    toast(bought > 0 ? _t`一键全买 ${bought} 件，花费 ${D.money(spent)} 金币` : _t('金币不足或货物已空'));
  };
  $('btnSellAll').onclick = () => {
    if (!activeMerchant) return;
    let sold = 0, earned = 0;
    for (const it of activeItems()) {
      if (isGoods(it.id)) continue;
      const cnt = it.count || 1;
      sold += cnt; earned += cnt * D.getMerchantBuyPrice(it.id, activeMerchant.type);
    }
    setActiveItems(activeItems().filter(it => isGoods(it.id)));
    if (sold > 0) {
      state.gold += earned; if (earned) cue('coin');
      advanceDailyQuest('trade_merchant', 1); noteGuide('trader_sell');
      saveState(); updateHUD(); renderMerchant();
      if (openWindow === 'bag') renderBag();
    }
    toast(sold > 0 ? _t`一键清仓卖出 ${sold} 件，获得 +${D.money(earned)} 金币` : _t('收纳箱为空'));
  };
  $('closeMerchant').onclick = () => {
    $('merchantModal').classList.remove('open');
    if (activeMerchant?.source === 'diner') {
      sendTraderAway('');
      toast(_t('旅商收拾货物，离开了餐厅'));
    } else if (activeMerchant && typeof activeMerchant.candIdx === 'number') {
      candidates.splice(activeMerchant.candIdx, 1);
      renderSilhouetteCandidates();
      toast(_t('旅商已离开裂隙'));
    } else {
      riftHoles = [];
      lockedHoleId = null;
      if ($('arHoleLayer')) $('arHoleLayer').innerHTML = '';
      restoreExploration();
      toast(radarOn() ? _t('和旅商道别，换个地方再扫描') : _t('旅商已离开，本批其余次元洞随之坍缩'));
    }
    activeMerchant = null;
    if(cameraWanted()) startCamera();
  };
  document.querySelectorAll('[data-mtab]').forEach(b => {
    b.onclick = () => {
      activeMerchantTab = b.dataset.mtab;
      document.querySelectorAll('[data-mtab]').forEach(x => x.classList.toggle('active', x.dataset.mtab === activeMerchantTab));
      renderMerchant();
    };
  });

  // ---- Auto-sort ----
  function autoSortBag() {
    const items = activeItems();
    if (!items.length) return;
    noteGuide('sort');
    const totals = {};
    for (const it of items) totals[it.id] = (totals[it.id] || 0) + (it.count || 1);
    const batches = [];
    for (const [id, total] of Object.entries(totals)) {
      const cap = D.getStackCap(id);
      let rem = total;
      while (rem > 0) {
        const c = Math.min(rem, cap);
        const def = boxDef(id);
        batches.push({ id, count: c, shape: D.normalizeShape(def.shape), area: def.shape.length, tier: def.tier });
        rem -= c;
      }
    }
    batches.sort((a, b) => b.area - a.area || b.tier - a.tier);
    const sorted = [];
    for (const b of batches) {
      const fit = findFirstFit(sorted, b.shape);
      if (!fit) { toast(_t('已经是最紧凑的排列')); return; }
      sorted.push({ uid: state.nextUid++, id: b.id, count: b.count, x: fit.x, y: fit.y, shape: fit.shape });
    }
    setActiveItems(sorted);
    selectedUid = null;
    saveState(); updateHUD(); renderBag();
    toast(_t('已合并叠放并整理'));
  }

  // ---- Item filter shared by the bag and the lab ----
  const FILTER_CATS = [['', _t('全部')], ['meat', _t('肉类')], ['sea', _t('水产')], ['plant', _t('菌植')], ['season', _t('调味')], ['junk', _t('杂物')]];
  const BAG_CATS = [...FILTER_CATS, ['goods', _t('物品')]];
  const bagFilter = { cat: '', tier: '' }, labFilter = { cat: '', tier: '', trait: '', taste: '', least: '', sort: '' };
  const passes = (f, def, anyCat = false) => (anyCat || !f.cat || def.cat === f.cat) && (f.tier === '' || def.tier === f.tier);
  const filtering = f => f.cat !== '' || f.tier !== '';
  function renderFilter(root, f, redraw, note = '', cats = FILTER_CATS, tiered = true) {
    const tiers = [['', _t('全部')], ...D.TIERS.map(t => [t.id, D.rarity(t.id)])];
    const row = (key, list) => `<div class="filter-row ${key}-row">${list.map(([v, name]) =>
      `<button class="${f[key] === v ? 'on' : ''}" aria-pressed="${f[key] === v}" data-fkey="${key}" data-fval="${v}"${key === 'tier' && v !== '' ? ` style="--fc:${D.TIERS[v].color}"` : ''}>${name}</button>`).join('')}</div>`;
    root.innerHTML = (cats.length ? row('cat', cats) : '') + (tiered ? row('tier', tiers) : '') + (note && `<div class="filter-note">${note}</div>`);
    root.querySelectorAll('[data-fkey]').forEach(b => {
      b.onclick = () => {
        const { fkey, fval } = b.dataset;
        f[fkey] = fkey === 'tier' && fval !== '' ? Number(fval) : fval;
        redraw();
      };
    });
  }

  // The packed picture of an item. --u is the size of one of its cells, so the picture always fills the cells it takes.
  function picHtml(name, unit, turned = false) {
    const { sheet, places } = D.PACK, [x, y, w, h] = places[name] || places.cardboard, u = n => `calc(var(--u) * ${n})`;
    return `<span class="item-pic" style="--u:${unit};width:${u(w)};height:${u(h)};background-size:${u(sheet[0])} ${u(sheet[1])};background-position:${u(-x)} ${u(-y)}${turned ? ';transform:rotate(90deg)' : ''}" aria-hidden="true"></span>`;
  }
  // Where a piece of furniture sits in its picture, in hundredths: left, top, right, bottom.
  const FURN_BOX = { f_scrap_table: [3, 12, 97, 86], f_crate_table: [3, 8, 97, 91], f_iron_booth: [3, 8, 96, 92], f_velvet_booth: [3, 12, 97, 88], f_barrel_stove: [27, 3, 73, 97], f_shroom_lamp: [25, 3, 74, 97],
    f_potted_moss: [14, 3, 86, 97], f_water_fountain: [14, 3, 85, 97], f_holo_menu: [15, 25, 86, 96], f_carpet_rug: [3, 25, 97, 74], f_gas_range: [17, 6, 83, 96], f_reactor_oven: [14, 5, 86, 96], f_neon_sign: [27, 15, 72, 99],
    f_rust_cat: [29, 43, 71, 99], f_jukebox: [20, 8, 79, 96], f_fridge_display: [27, 24, 73, 99], f_aquarium: [18, 19, 80, 98], f_trophy_shelf: [17, 7, 83, 96], f_coffee: [25, 25, 75, 99], f_cactus: [28, 31, 72, 99],
    f_spool: [23, 52, 77, 98], f_hood: [21, 47, 79, 99], f_vending: [28, 24, 72, 99], f_arcade: [28, 24, 72, 99], f_bookshelf: [27, 28, 73, 99], f_fan: [31, 29, 69, 99], f_heater: [31, 43, 69, 99], f_robot: [31, 29, 69, 99],
    f_tireflower: [23, 52, 77, 99], f_kiln: [22, 35, 78, 99], f_lampjar: [35, 24, 65, 99], f_bench: [21, 36, 79, 99], f_piano: [18, 24, 82, 99],
    f_manhole: [23, 52, 77, 98], f_tyre: [22, 53, 78, 98], f_mosaic: [21, 52, 79, 99], f_roadsign: [21, 51, 79, 99], f_wok: [23, 33, 77, 99], f_steamer: [26, 27, 74, 99],
    f_starglobe: [25, 25, 75, 99], f_sakura: [12, 0, 87, 99], f_fryer: [23, 31, 77, 99], f_grill: [24, 19, 76, 99], f_solar: [26, 8, 74, 99], f_pulse: [32, 13, 68, 99],
    f_dark_candles: [24, 29, 75, 96], f_specimen_jar: [23, 23, 76, 96], f_incense_skull: [27, 29, 72, 96], f_abyss_altar: [15, 12, 84, 96],
    // The rugs of rugs.webp (rows 2 and 3): a flat lozenge across the cell. Measure again once the picture is in.
    ...Object.fromEntries(D.FURNITURE.filter(f => f.rug != null).map(f => [f.id, [3, 22, 97, 80]])) };
  function furnPicHtml(id, w, h, unit) {
    const f = D.FURNITURE.find(x => x.id === id), [l, t, r, b] = FURN_BOX[id].map(n => n / 100), paired = f.pair != null, rug = f.rug != null;
    const n = rug ? 10 + f.rug : paired ? f.pair : D.FURNITURE.indexOf(f), cols = paired ? 4 : 5, rows = paired ? D.PAIR_ROWS : 4, sheet = rug ? 'rugs.webp' : paired ? 'details.webp' : 'furn-icons.png';
    const k = Math.min(w * .94 / (r - l), h * .94 / (b - t)), u = n => `calc(var(--u) * ${n.toFixed(3)})`;
    return `<span class="item-pic furn" style="--u:${unit};width:${u(k * (r - l))};height:${u(k * (b - t))};background-image:url('./art/${sheet}');background-size:${u(cols * k)} ${u(rows * k)};background-position:${u(-(n % cols + l) * k)} ${u(-(Math.floor(n / cols) + t) * k)}" aria-hidden="true"></span>`;
  }
  // The same picture in a square of 1em.
  function itemArtHtml(def) {
    const [, , w, h] = D.PACK.places[def?.pic] || [0, 0, 2, 2];
    return `<span class="item-art">${picHtml(def?.pic, `${1 / Math.max(w, h)}em`)}</span>`;
  }
  // Everything in the storage box looks the same wherever it is named: this picture, never the emoji.
  const itemIco = def => def?.kind === 'furn' ? furnitureIcon(D.FURNITURE.find(f => f.id === def.ref)) : def?.pic ? itemArtHtml(def) : def?.kind === 'plan' ? itemArtHtml({ pic: D.PACK.goods.plan }) : def?.kind === 'sup' ? itemArtHtml({ pic: D.PACK.goods.supply }) : def?.ico || '';

  const cell = n => `calc(var(--cell) * ${n})`;
  // The picture of a thing on the cells it takes, turned with it.
  function boxArtHtml(def, shape) {
    const pic = def.pic || D.PACK.goods[def.kind === 'plan' ? 'plan' : 'supply'], home = D.shapeBounds(def.shape), turned = home.w !== D.shapeBounds(shape).w;
    return def.kind === 'furn' ? `<span${turned ? ' class="turned"' : ''}>${furnPicHtml(def.ref, home.w, home.h, 'var(--cell)')}</span>` : picHtml(pic, cell(home.w / D.PACK.places[pic][2]), turned);
  }
  // Blocks of one item grow together: only outer edges get a border and round corners. The colour of the cells is the rarity; no numeral covers the picture.
  function pieceHtml(it, x, y) {
    const own = new Set(it.shape.map(p => p.join())), has = (a, b) => own.has(a + ',' + b), def = boxDef(it.id);
    const blocks = it.shape.map(([dx, dy]) => {
      const n = has(dx, dy - 1), e = has(dx + 1, dy), z = has(dx, dy + 1), w = has(dx - 1, dy), round = (a, b) => a || b ? 0 : 9;
      return `<i style="left:${cell(x + dx)};top:${cell(y + dy)};border-width:${n ? 0 : 2}px ${e ? 0 : 2}px ${z ? 0 : 2}px ${w ? 0 : 2}px;border-radius:${round(n, w)}px ${round(n, e)}px ${round(z, e)}px ${round(z, w)}px"></i>`;
    }).join('');
    const { w, h } = D.shapeBounds(it.shape);
    return `${blocks}<b class="bag-ico" style="left:${cell(x + w / 2)};top:${cell(y + h / 2)}">${boxArtHtml(def, it.shape)}</b>`
      + ((it.count || 1) > 1 ? `<em style="left:${cell(x + w)};top:${cell(y + h)}">${it.count}</em>` : '');
  }

  function renderBag() {
    const bag = activeItems(), hits = bag.filter(it => passes(bagFilter, boxDef(it.id))).reduce((n, it) => n + (it.count || 1), 0);
    renderFilter($('bagFilter'), bagFilter, renderBag, '', BAG_CATS);
    const total = state.bagCols * BAG_ROWS, full = Array(state.bagCols).fill(0);
    for (const it of bag) for (const [dx] of it.shape) full[it.x + dx]++;
    $('bagFill').innerHTML = full.map(n => `<i style="--full:${Math.round(n / BAG_ROWS * 100)}%"></i>`).join('');
    $('bagNote').textContent = _t`还空 ${total - usedCells(bag)} 格，共 ${total} 格` + (state.boxGold ? _t` · 箱内金币 ${D.money(state.boxGold)}` : '') + (filtering(bagFilter) ? _t` · 符合 ${hits} 份` : '');

    const sa = $('stagingArea');
    if (state.staging.length) {
      sa.innerHTML = _t`
        <div class="staging-box">
          <div style="font-size:14px;font-weight:800;color:var(--amber);">收纳箱满了，放不下这些素材</div>
          <div class="exp-note">先整理、传送、扩充或丢弃，再点「放入」。不要的素材点「放弃」。处理完才能继续探索。</div>
          ${state.staging.slice().reverse().map((st, n) => {
            const idx=state.staging.length-1-n;
            const def = boxDef(st.id), size = D.shapeBounds(st.shape), cells = `<span class="stage-art" style="--rc:${D.TIERS[def.tier].color};width:${cell(size.w)};height:${cell(size.h)}">${boxArtHtml(def, st.shape)}</span>`;
            return _t`
              <div class="staging-row">
                ${cells}<span class="stage-name"><b>${def.name}</b> ×${st.count} (${st.shape.length}格)</span>
                <span style="display:flex;gap:5px;">
                  <button class="pill-btn ok" data-put="${idx}">放入</button>
                  <button class="pill-btn danger" data-dropst="${idx}">放弃</button>
                </span>
              </div>
            `;
          }).join('')}
        </div>
      `;
      sa.querySelectorAll('[data-put]').forEach(b => {
        b.onclick = () => {
          const idx = Number(b.dataset.put), st = state.staging[idx];
          state.staging.splice(idx, 1);
          const res = addLoot(st.id, st.count);
          toast(res.overflowed ? _t('还是放不下：') + res.text : res.text);
          saveState(); updateHUD(); renderBag();
        };
      });
      sa.querySelectorAll('[data-dropst]').forEach(b => {
        b.onclick = () => { state.staging.splice(Number(b.dataset.dropst), 1); saveState(); updateHUD(); renderBag(); };
      });
    } else sa.innerHTML = '';

    const grid = $('bagGrid'), layer = $('itemLayer');
    grid.style.width = cell(state.bagCols);
    const picked = bag.find(it => it.uid === selectedUid);
    if (!picked) selectedUid = null;
    layer.innerHTML = bag.map(it => {
      const def = boxDef(it.id), look = held && held.it === it ? ' gone' : it.uid === selectedUid ? ' sel' : passes(bagFilter, def) ? '' : ' filtered-out';
      return `<div class="bag-item${look}${def.kind ? ' goods ' + def.kind : ''}" style="--rc:${D.TIERS[def.tier].color}">${pieceHtml(it, it.x, it.y)}</div>`;
    }).join('');
    const more = state.bagCols < BAG_MAX, cost = columnCost(state.bagCols);
    $('btnAddCol').hidden = !more;
    if (more) $('btnAddCol').innerHTML = _t`<span>＋</span>加 1 列<br>${COIN}${D.money(cost)}`;
    renderItemMenu(picked);
    paintBagMap();
    renderField();
  }
  function paintBagMap() {
    const view = $('bagScroll'), grid = $('bagGrid'), wide = grid.offsetWidth || 1;
    const from = Math.min(1, view.scrollLeft / wide), part = Math.min(1 - from, view.clientWidth / wide);
    $('bagThumb').style.left = from * 100 + '%';
    $('bagThumb').style.width = Math.max(4, part * 100) + '%';
  }
  $('bagScroll').onscroll = () => { paintBagMap(); placeItemMenu(); };
  {
    const map = $('bagMap');
    let held = false;
    const go = e => {
      const box = map.getBoundingClientRect(), view = $('bagScroll');
      view.scrollLeft = (e.clientX - box.left) / box.width * $('bagGrid').offsetWidth - view.clientWidth / 2;
      paintBagMap();
    };
    map.onpointerdown = e => { held = true; map.setPointerCapture?.(e.pointerId); go(e); };
    map.onpointermove = e => { if (held) go(e); };
    map.onpointerup = map.onpointercancel = () => { held = false; };
  }

  // ---- Goods in the box: blueprints are learned, supplies are used. One unit at a time.
  function takeOne(it) {
    if ((it.count || 1) > 1) it.count--;
    else { setActiveItems(activeItems().filter(x => x.uid !== it.uid)); selectedUid = null; }
  }
  function learnPlan(ref, quiet = false) {
    if (state.plans.includes(ref)) return false;
    state.plans.push(ref);
    if (!quiet) toast(_t`学会了「${D.FURNITURE.find(f => f.id === ref)?.name}」：布置和收纳箱里都能只用材料做`);
    return true;
  }
  function useGoods(it, def) {
    if (def.kind === 'plan') { if (!learnPlan(def.ref)) return; takeOne(it); cue('upgrade'); }
    else if (def.ref === 'booster') { state.boost += 3; takeOne(it); cue('scan'); toast(_t`接下来 ${state.boost} 次扫描加大最高品质的机会`); }
    saveState(); updateHUD(); renderBag();
  }

  // ---- Field crafting: equipment, a wider case, supplies and furniture from learned blueprints, from the box first, then the warehouse.
  // A need is { cat, min, n } (n units of a category from tier min up) or { id, n } (one material). Lower tiers are used first.
  const asNeeds = list => list.map(([cat, min, n]) => ({ cat, min, n }));
  // The warehouse part of the pool has `vault: true`; its vessels go last, because the restaurant serves on them.
  const craftMaterials = () => [...activeItems().filter(it => D.ITEMS[it.id]).map(it => ({ it, def: D.ITEMS[it.id], left: it.count || 1 })),
    ...Object.keys(state.vault).filter(id => D.ITEMS[id] && state.vault[id] > 0).map(id => ({ it: { id, vault: true }, def: D.ITEMS[id], left: state.vault[id] }))];
  const takeRank = p => p.it.vault ? (D.isVessel(p.it.id) ? 2 : 1) : 0;
  const meets = (need, def, id) => need.id ? id === need.id : def.cat === need.cat && def.tier >= need.min;
  function planTake(needs) {
    const pool = craftMaterials(), takes = new Map();
    let ok = true;
    // Narrow needs first (one material, then higher tiers), so a broad need does not use up what a narrow one needs.
    for (const need of needs.slice().sort((a, b) => (b.id ? 9 : b.min) - (a.id ? 9 : a.min))) {
      let want = need.n;
      for (const p of pool.filter(p => p.left && meets(need, p.def, p.it.id)).sort((a, b) => takeRank(a) - takeRank(b) || a.def.tier - b.def.tier || a.left - b.left)) {
        const k = Math.min(want, p.left); p.left -= k; want -= k;
        takes.set(p.it, (takes.get(p.it) || 0) + k);
        if (!want) break;
      }
      if (want) ok = false;
    }
    return { ok, takes };
  }
  const haveFor = need => craftMaterials().reduce((n, p) => meets(need, p.def, p.it.id) ? n + p.left : n, 0);
  function needText(need) {
    const have = haveFor(need), name = need.id ? itemIco(D.ITEMS[need.id]) + D.ITEMS[need.id].name
      : (FILTER_CATS.find(c => c[0] === need.cat)?.[1] || need.cat) + (need.min ? _t`·${D.rarity(need.min)}以上` : '');
    return `<span class="${have >= need.n ? 'ok' : 'short'}">${name} ${Math.min(have, need.n)}/${need.n}</span>`;
  }
  function fieldRecipes() {
    const out = [];
    for (const k of ['weapon', 'armor']) {
      const g = D.GEAR[k], lv = state.gear[k], pic = D.kitPic({ weapon: 'iron_shovel', armor: 'lid_shield' }[k]);
      out.push({ key: k, ico: pic, name: g.name + ' Lv.' + lv, text: lv ? g.text(lv) : _t('还没有'), next: lv < g.max ? _t`做到 Lv.${lv + 1}：` + g.text(lv + 1) : '', needs: lv < g.max ? asNeeds(D.FIELD[k](lv + 1)) : null,
        act: lv ? _t('升级') : _t('制作'), make: () => { state.gear[k]++; toast(pic + _t`${g.name} Lv.${state.gear[k]}`, true); } });
    }
    const more = state.bagCols < BAG_CRAFT;                       // past this only gold buys columns, at the box itself
    out.push({ key: 'column', ico: itemArtHtml({ pic: D.PACK.goods.chest }), name: _t('收纳箱加一列'), text: _t`现在 ${state.bagCols} 列 × ${BAG_ROWS} 格`, next: '', needs: more ? asNeeds(D.FIELD.column(state.bagCols)) : null, act: _t('制作'),
      make: () => { state.bagCols++; noteGuide('bigger_box'); toast(_t`收纳箱现在 ${state.bagCols} 列`); } });
    for (const k of ['booster']) {
      const s = D.SUPPLIES[k];
      out.push({ key: k, ico: itemIco(D.goodsDef('sup:' + k)), name: s.name, text: s.desc, next: '', needs: asNeeds(D.FIELD[k]()), act: _t('制作'), make: () => toast(itemIco(D.goodsDef('sup:' + k)) + s.name + ' · ' + addLoot('sup:' + k, 1).text, true) });
    }
    for (const id of state.plans) {
      const f = D.FURNITURE.find(x => x.id === id);
      if (f) out.push({ key: 'furn:' + id, ico: furnitureIcon(f), name: f.name, text: f.bonusText, next: '', needs: Object.entries(f.craftCost).map(([mat, n]) => ({ id: mat, n })), act: _t('制作'),
        make: () => toast(furnitureIcon(f) + f.name + ' · ' + addLoot('furn:' + id, 1).text, true) });
    }
    return out;
  }
  let fieldOpen = false;
  function renderField() {
    const panel = $('fieldPanel');
    $('btnField').classList.toggle('on', fieldOpen);
    if (!fieldOpen) { panel.innerHTML = ''; return; }
    const list = fieldRecipes();
    panel.innerHTML = `<div class="sub-head">${_t('野外制作 · 先用收纳箱，不够再用仓库')}</div><div class="card-list">${list.map((r, i) => {
      const can = r.needs && planTake(r.needs).ok;
      return `<div class="card-row field-row"><div class="rec-ico">${r.ico}</div><div class="rec-info"><div class="rec-title">${r.name}</div><div class="rec-desc">${r.text}${r.next ? '<br>' + r.next : ''}</div>${r.needs ? `<div class="field-needs">${r.needs.map(needText).join('')}</div>` : `<div class="rec-desc">${_t('已满级')}</div>`}</div>${r.needs ? `<button class="craft-btn" data-field="${i}" ${can ? '' : 'disabled'}>${r.act}</button>` : ''}</div>`;
    }).join('')}</div>${state.plans.length ? '' : `<p class="exp-note">${_t('在裂隙里找到家具图纸并学会，这里就能做那件家具。')}</p>`}`;
    panel.querySelectorAll('[data-field]').forEach(b => {
      b.onclick = () => {
        const r = list[Number(b.dataset.field)], plan = r && r.needs && planTake(r.needs);
        if (!plan?.ok) { toast(_t('收纳箱和仓库的材料不够')); return; }
        for (const [it, k] of plan.takes) {
          if (!it.vault) it.count = (it.count || 1) - k;
          else if (!(state.vault[it.id] -= k)) delete state.vault[it.id];
        }
        setActiveItems(activeItems().filter(it => (it.count ?? 1) > 0));
        r.make(); cue('make'); saveState(); updateHUD(); renderBag();
      };
    });
  }

  // Everything that acts on one item floats beside that item, never below the case.
  let dropArmed = 0;
  function renderItemMenu(it) {
    const menu = $('itemMenu');
    menu.hidden = !it || !!held;
    if (menu.hidden) return;
    const def = boxDef(it.id), tier = D.TIERS[def.tier];
    const { w, h } = D.shapeBounds(def.shape), square = w === h, known = def.kind === 'plan' && state.plans.includes(def.ref), use = def.kind === 'plan' ? _t('学习') : def.kind === 'sup' ? _t('使用') : '';
    menu.innerHTML = `<div><b>${def.name} ×${it.count || 1}</b> ${D.rarity(tier.id)}<br><small>${def.desc}</small>${known ? '<br><small>' + _t('已经学会了，可以丢弃。') + '</small>' : ''}<br><small>${_t('长按可以提起来移动')}</small></div>
      <div class="item-acts">${use ? `<button class="pill-btn" id="itemUse" ${known ? 'disabled' : ''}>${use}</button>` : `${square ? '' : `<button class="pill-btn" id="itemTurn">${_t('旋转')}</button>`}`}<button class="pill-btn danger" id="itemDrop">${_t('丢弃')}</button></div>`;
    if (use) $('itemUse').onclick = () => useGoods(it, def);
    const reshape = fn => () => {
      const next = fn(it.shape), spot = findNearestFit(activeItems(), next, it.x, it.y, it.uid);
      if (!spot) { toast(_t('没有空间可以转')); return; }
      if (spot.far) toast(_t('原位转不开，已移到最近的空位'));
      Object.assign(it, { shape: next, x: spot.x, y: spot.y });
      saveState(); renderBag();
    };
    if (!use && !square) $('itemTurn').onclick = reshape(D.rotateShape);
    $('itemDrop').onclick = () => {
      if (dropArmed !== it.uid) { dropArmed = it.uid; $('itemDrop').textContent = _t('再点丢弃'); return; }
      dropArmed = 0;
      setActiveItems(activeItems().filter(x => x.uid !== it.uid));
      selectedUid = null; saveState(); updateHUD(); renderBag(); toast(_t('已丢弃 ') + def.name);
    };
    placeItemMenu();
  }
  function placeItemMenu() {
    const it = activeItems().find(x => x.uid === selectedUid), menu = $('itemMenu');
    if (!it || held) return;
    const box = $('bagCase').getBoundingClientRect(), grid = $('bagGrid').getBoundingClientRect(), size = grid.height / BAG_ROWS;
    const xs = it.shape.map(p => p[0]), ys = it.shape.map(p => p[1]), left = grid.left - box.left + it.x * size, top = grid.top - box.top + it.y * size;
    const mid = left + (Math.max(...xs) + 1) * size / 2, end = top + (Math.max(...ys) + 1) * size, wide = menu.offsetWidth, high = menu.offsetHeight;
    const above = top - high - 8;
    menu.style.left = Math.min(box.width - wide - 4, Math.max(4, mid - wide / 2)) + 'px';
    menu.style.top = (above >= -70 ? above : end + 8) + 'px';
  }

  // Press and hold lifts an item. It follows the finger, the cells it would land on light up, and letting go drops it there.
  const HOLD_MS = 220;
  let press = null, held = null, afterLift = 0;
  function landing() {
    const grid = $('bagGrid').getBoundingClientRect(), size = grid.height / BAG_ROWS, { it, x, y, dx, dy } = held;
    const gx = Math.round((x - dx - grid.left) / size), gy = Math.round((y - dy - grid.top) / size);
    const near = findNearestFit(activeItems(), it.shape, gx, gy, it.uid);
    return near && near.far <= 1 ? { x: near.x, y: near.y, ok: true } : { x: gx, y: gy, ok: false };
  }
  function paintLift() {
    const box = $('bagCase').getBoundingClientRect(), { it, x, y, dx, dy } = held, at = landing();
    $('bagLift').style.transform = `translate(${x - dx - box.left}px, ${y - dy - box.top}px) scale(1.06)`;
    $('bagLand').innerHTML = it.shape.map(([a, b]) => [at.x + a, at.y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < state.bagCols && b < BAG_ROWS)
      .map(([a, b]) => `<s class="${at.ok ? 'ok' : 'bad'}" style="left:${cell(a)};top:${cell(b)}"></s>`).join('');
  }
  function lift() {
    const grid = $('bagGrid').getBoundingClientRect(), size = grid.height / BAG_ROWS, { it, x, y } = press;
    selectedUid = null;
    // Raised a little, so the finger does not cover it.
    held = { it, x, y, dx: x - grid.left - it.x * size, dy: y - grid.top - it.y * size + size * .7 };
    $('bagGrid').setPointerCapture?.(press.id);
    $('bagLift').hidden = false;
    $('bagLift').style.setProperty('--rc', D.TIERS[boxDef(it.id).tier].color);
    $('bagLift').innerHTML = pieceHtml(it, 0, 0);
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
    cue('tap'); renderBag(); paintLift(); edgeScroll();
  }
  // Holding an item near either end slides the case along.
  function edgeScroll() {
    if (!held) return;
    const view = $('bagScroll'), box = view.getBoundingClientRect(), pull = held.x > box.right - 44 ? 7 : held.x < box.left + 44 ? -7 : 0;
    if (pull) { view.scrollLeft += pull; paintBagMap(); paintLift(); }
    requestAnimationFrame(edgeScroll);
  }
  function endLift(drop) {
    clearTimeout(press?.timer); press = null;
    if (!held) return;
    const { it } = held, at = landing();
    held = null; afterLift = Date.now();
    $('bagLift').hidden = true; $('bagLand').innerHTML = '';
    if (drop && at.ok) { it.x = at.x; it.y = at.y; cue('tap'); saveState(); }
    else if (drop) toast(_t('放不下，已放回原位'));
    renderBag();
  }
  const bagHit = e => {
    const box = $('bagGrid').getBoundingClientRect(), size = box.height / BAG_ROWS;
    return occupiedMap(activeItems()).get(`${Math.floor((e.clientX - box.left) / size)},${Math.floor((e.clientY - box.top) / size)}`);
  };
  $('bagGrid').onpointerdown = e => {
    if (e.isPrimary === false || held) return;
    clearTimeout(press?.timer);
    const it = bagHit(e);
    press = it ? { it, id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(() => { if (press) lift(); }, HOLD_MS) } : null;
  };
  $('bagGrid').onpointermove = e => {
    if (held) { held.x = e.clientX; held.y = e.clientY; paintLift(); return; }
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { clearTimeout(press.timer); press = null; }   // a swipe, not a hold
  };
  $('bagGrid').onpointerup = () => endLift(true);
  $('bagGrid').onpointercancel = () => endLift(false);
  $('bagGrid').oncontextmenu = () => false;
  // Without this the case would slide away under a lifted item.
  $('bagScroll').addEventListener('touchmove', e => { if (held) e.preventDefault(); }, { passive: false });
  $('bagGrid').onclick = e => {
    if (Date.now() - afterLift < 350) return;
    const hit = bagHit(e);
    dropArmed = 0;
    selectedUid = hit && selectedUid === null ? hit.uid : null;
    renderBag();
  };
  // While the card of an item is open, a tap anywhere outside only closes it.
  document.addEventListener('click', e => {
    if (openWindow !== 'bag' || selectedUid === null || $('itemMenu').hidden || !e.target?.closest || e.target.closest('#itemMenu')) return;
    e.stopPropagation(); e.preventDefault();
    dropArmed = 0; selectedUid = null; renderBag();
  }, true);
  $('btnAddCol').onclick = () => {
    const cost = columnCost(state.bagCols);
    if (state.bagCols >= BAG_MAX) return;
    if (state.gold < cost) { toast(_t`金币不足（需 ${D.money(cost)} 金币）`); return; }
    state.gold -= cost; state.bagCols++; noteGuide('bigger_box');
    saveState(); updateHUD(); renderBag();
    $('bagScroll').scrollLeft = $('bagScroll').scrollWidth;
  };
  $('btnAutoSort').onclick = autoSortBag;
  $('btnField').innerHTML = D.kitPic('pipe_wrench') + _t('制作');
  $('btnField').onclick = () => { fieldOpen = !fieldOpen; renderField(); $('fieldPanel').style.scrollMarginTop = $('bagTop').offsetHeight + 'px'; if (fieldOpen) $('fieldPanel').scrollIntoView?.({ block: 'start', behavior: 'smooth' }); };
  $('btnTeleBox').onclick = $('btnTeleBag').onclick = () => {
    const all = activeItems();
    const boxGold = state.boxGold || 0;
    if (!all.length && !boxGold) { toast(_t('收纳箱是空的')); return; }
    if (!boxGold && all.every(it => boxDef(it.id).kind === 'sup')) { toast(_t('补给留在收纳箱里，不会传送')); return; }
    if (state.energy < D.BOX_TELEPORT_COST) { toast(shortEnergy(D.BOX_TELEPORT_COST)); return; }
    state.energy -= D.BOX_TELEPORT_COST;
    noteGuide('teleport'); noteBest('haul', all.filter(it => boxDef(it.id).kind !== 'sup').reduce((k, it) => k + (it.count || 1), 0));
    let total = 0;
    const kept = [];
    for (const it of all) {
      const c = it.count || 1, def = boxDef(it.id);
      if (def.kind === 'sup') { kept.push(it); continue; }            // supplies are for the field: they stay in the box
      if (def.kind === 'furn') state.furnitureInv[def.ref] = (state.furnitureInv[def.ref] || 0) + c;
      else if (def.kind === 'plan') learnPlan(def.ref, true);
      else state.vault[it.id] = (state.vault[it.id] || 0) + c;
      total += c;
    }
    if (boxGold > 0) { state.gold += boxGold; state.boxGold = 0; }
    setActiveItems(kept); selectedUid = null;
    // Waiting items take the space that just became free.
    const waiting = state.staging; state.staging = [];
    waiting.forEach(st => addLoot(st.id, st.count));
    saveState(); updateHUD(); if (openWindow === 'bag') renderBag();
    toast(_t`已传送 ${total} 份素材${boxGold ? _t`与 ${D.money(boxGold)} 金币` : ''}到仓库（-${D.BOX_TELEPORT_COST} 传送能源）`);
  };
  // Second tap confirms. A native confirm() would freeze the live camera behind this panel.
  let clearArmed = 0;
  $('btnClearAll').onclick = () => {
    if (!activeItems().length) return;
    if (Date.now() - clearArmed > 3000) { clearArmed = Date.now(); toast(_t('3 秒内再点一次「清空」，丢弃全部素材')); return; }
    clearArmed = 0;
    setActiveItems([]); selectedUid = null;
    saveState(); updateHUD(); renderBag(); toast(_t('已清空收纳箱'));
  };

  // ---- Kitchen tools ----
  function filterCards(pane, selector, groups) {
    const cards = [...pane.querySelectorAll(selector)];
    if (!cards.length) return;
    const bar = document.createElement('div');
    bar.className = 'work-filters';
    const choices = [['', _t('全部')], ...groups];
    const accepts = (card, key) => !key || card.classList.contains(key);
    const apply = key => {
      pane.dataset.workFilter = key;
      for (const card of cards) card.hidden = !accepts(card, key);
      bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.group === key)));
    };
    for (const [key, label] of choices) {
      const button = document.createElement('button');
      button.dataset.group = key;
      const count = cards.filter(c => accepts(c, key)).length;
      button.textContent = label + ' ' + count;
      button.disabled = !count;
      button.onclick = () => apply(key);
      bar.appendChild(button);
    }
    cards[0].before(bar);
    apply(cards.some(c => accepts(c, pane.dataset.workFilter)) ? pane.dataset.workFilter || '' : '');
  }

  function renderTools() {
    const ul = $('utensilList'); ul.innerHTML = '';
    D.UTENSILS.forEach(u => {
      const owned = state.unlockedUtensils.includes(u.id);
      const gift = D.FURNITURE.find(f => f.id === u.gift);
      const hasMat = Object.entries(u.cost).every(([k, n]) => (state.vault[k] || 0) >= n);
      const hasGold = state.gold >= (u.goldCost || 0);
      const can = !owned && hasMat && hasGold;
      const costTxt = Object.entries(u.cost).map(([k, n]) => {
        const have = state.vault[k] || 0;
        return `<span style="color:${have>=n?'#9ef0aa':'#ff9da8'}">${itemIco(D.ITEMS[k])}${D.ITEMS[k].name} ${have}/${n}</span>`;
      }).join(' · ');
      const goldTxt = u.goldCost ? ` <span style="color:${hasGold?'#ffe2ad':'#ff9da8'}">${COIN}${D.money(u.goldCost)}</span>` : '';
      const row = document.createElement('div');
      row.className = `card-row ${owned ? 'done' : can ? 'ready' : 'waiting'}`;
      row.innerHTML = `
        <div class="rec-ico">${D.bookPic('u_' + u.id)}</div>
        <div class="rec-info">
          <div class="rec-title">${u.name}</div>
          <div class="rec-desc">${u.desc}</div>
          ${gift ? _t`<div class="rec-cost">${owned ? _t("已赠") : _t("打造赠送")} · ${gift.name} ×1（布置 → 炉灶）</div>` : ""}
          <div class="rec-cost">${owned ? _t('已装备在实验室') : costTxt + goldTxt}</div>
        </div>
        <button class="craft-btn ${owned ? 'built' : ''}" data-make="${u.id}" ${(!can || owned) ? 'disabled' : ''}>${owned ? _t('已拥有') : _t('打造')}</button>
      `;
      if (!owned && can) {
        row.querySelector('button').onclick = () => mayUse(u.cost, () => {
          if (state.unlockedUtensils.includes(u.id) || !stockHas(u.cost) || state.gold < (u.goldCost || 0)) return;
          Object.entries(u.cost).forEach(([k, n]) => { state.vault[k] -= n; });
          state.gold -= (u.goldCost || 0); book('big', u.goldCost);
          state.unlockedUtensils.push(u.id);
          grantStove(state, u);
          saveState(); updateHUD(); renderTools(); cue('make'); toast(D.bookPic('u_' + u.id) + _t`已打造 ${u.name}${gift ? _t(" · 获赠") + gift.name : ""}！`, true);
        });
      }
      ul.appendChild(row);
    });
    filterCards(ul, '.card-row', [['ready', _t('可打造')], ['done', _t('已拥有')]]);
  }

  // ---- Wall shop: looks are owned once, decorations are hung in layout mode ----
  const wallIcon = f => {
    const i = D.WALL_ITEMS.indexOf(f);
    return `<span aria-hidden="true" class="game-sprite wallart${f.id === 'w_puffer' ? ' soft' : ''}" style="--pos:${i % 4 * 100 / 3}% ${Math.floor(i / 4) * 100 / 3}%"></span>`;   // art/wallart.png: 4 columns, 4 rows, cells of 200
  };
  function renderWallLooks(root, redraw, head = '') {
    const w = state.walls, has = x => !x.cost || w.owned.includes(x.id);
    const floors = D.FLOOR_STYLES || [];
    const hasFloor = f => !f.price || (state.ownedFloors || ['checker']).includes(f.id);
    // Looks the diner's level has not opened come after the open ones, greyed and not for sale: those of the next two levels, and one line for all the rest on the page.
    let later = 0;
    const seen = (kind, list) => { const wait = x => lookWait(kind, x.id), shutAll = list.filter(wait), near = shutAll.filter(x => wait(x) <= dinerLevel() + 2); later += shutAll.length - near.length; return [...list.filter(x => !wait(x)), ...near]; };
    const shutKey = (kind, x, inner) => `<button class="shut" disabled aria-disabled="true">${inner}${x.name}<small>${_t`扩建到 ${lookWait(kind, x.id)} 级开放`}</small></button>`;
    const floorSwatch = f => `<i class="floor-swatch"><span style="background:${f.a}"></span><span style="background:${f.b}"></span><span style="background:${f.b}"></span><span style="background:${f.a}"></span></i>`;
    const floorGroup = floors.length ? _t`<div class="sub-head">地面材质</div><div class="wall-choices">${seen('floor', floors).map(f => lookWait('floor', f.id) ? shutKey('floor', f, floorSwatch(f)) : `
      <button class="${state.floorStyle === f.id ? 'on' : ''}" aria-pressed="${state.floorStyle === f.id}" data-flrid="${f.id}" ${hasFloor(f) || state.gold >= f.price ? '' : 'disabled'} title="${f.desc}">
        ${floorSwatch(f)}${f.name}<small>${state.floorStyle === f.id ? _t('使用中') : hasFloor(f) ? _t('已拥有') : COIN + D.money(f.price)}</small></button>`).join('')}</div>` : '';
    const group = (key, title, list) => `<div class="sub-head">${title}</div><div class="wall-choices">${seen(key, list).map(x => lookWait(key, x.id) ? shutKey(key, x, key === 'color' && x.color ? `<i class="wall-swatch" style="background:${x.color}"></i>` : '') : `
      <button class="${w[key] === x.id ? 'on' : ''}" aria-pressed="${w[key] === x.id}" data-wkey="${key}" data-wid="${x.id}" ${has(x) || state.gold >= x.cost ? '' : 'disabled'}>
        ${key === 'color' && x.color ? `<i class="wall-swatch" style="background:${x.color}"></i>` : ''}${x.name}<small>${w[key] === x.id ? _t('使用中') : has(x) ? _t('已拥有') : COIN + D.money(x.cost)}</small></button>`).join('')}</div>`;
    root.innerHTML = head + floorGroup + group('base', _t('墙面材质'), D.WALL_BASES) + group('paper', _t('壁纸（贴在材质上半部）'), D.WALL_PAPERS) + group('color', _t('颜色（有壁纸时染壁纸）'), D.WALL_COLORS)
      + (later ? `<p class="build-more">${_t`还有 ${later} 件，扩建后开放`}</p>` : '');
    root.querySelectorAll('[data-flrid]').forEach(b => {
      b.onclick = () => {
        const f = floors.find(v => v.id === b.dataset.flrid);
        if (!f) return;
        if (!hasFloor(f)) {
          if (state.gold < f.price) { toast(_t('金币不足')); return; }
          state.gold -= f.price; book('big', f.price);
          state.ownedFloors = [...new Set([...(state.ownedFloors || ['checker']), f.id])];
          cue('make');
        }
        state.floorStyle = f.id; noteGuide('restyle');
        saveState(); updateHUD(); redraw();
      };
    });
    root.querySelectorAll('[data-wkey]').forEach(b => {
      b.onclick = () => {
        const { wkey, wid } = b.dataset, x = { base: D.WALL_BASES, paper: D.WALL_PAPERS, color: D.WALL_COLORS }[wkey].find(v => v.id === wid);
        if (!has(x)) {
          if (state.gold < x.cost) { toast(_t('金币不足')); return; }
          state.gold -= x.cost; book('big', x.cost); w.owned.push(x.id); cue('make');
        }
        w[wkey] = x.id; noteGuide('restyle');
        saveState(); updateHUD(); redraw();
      };
    });
  }

  // ---- Dish Lab: one pot on one page. Put food in, pick a technique, heat it, repeat, serve. ----
  // The pot lives in the save (state.labDraft), so a half-done dish survives leaving the page or closing the game.
  // Entries marked raw are only picked: they still belong to the warehouse and can be taken back.
  // Entries marked off are set aside: the next step passes them by. `s` holds the places in `steps` of those an entry went through.
  const LAB_UTENSIL = Object.fromEntries(D.UTENSILS.flatMap(u => u.methods.map(m => [m.id, u])));
  const newDraft = () => ({ pot: [], steps: [], main: '', name: '', vessel: '' });
  // What has opened (D.LAB_STEPS): seasonings from step 2, heating techniques and textures from 3, several steps and the rest from 4, traits from 5.
  const opened = step => labStep() >= step;
  const rulesNow = () => D.labRules(labStep());
  const airOf = pot => D.labAir(pot, rulesNow());
  const maxSteps = () => opened(4) ? D.LAB.maxSteps : 1;
  // Textures of a pot saved before there was an outside and an inside go to the side where they count.
  function cleanTex(it) {
    const old = typeof it.gone !== 'string', own = D.tasteOf(it.id).own;
    const x = Object.fromEntries(Object.entries(it.x || {}).filter(([k]) => D.TEXTURES[k.toLowerCase()]).map(([k, v]) => [old ? D.texHome(it.id, k.toLowerCase()) : k, Math.max(0, Math.min(99, Number(v) || 0))]));
    return { x, gone: [...own].filter(t => old ? x[D.TEX_OPPOSITE[t]] : it.gone.includes(t)).join('') };
  }
  function cleanDraft(d) {
    const num = (v, max) => Math.max(0, Math.min(max, Number(v) || 0)), known = list => (Array.isArray(list) ? list : []).filter(m => D.LAB_METHODS[m]);
    const steps = known(d?.steps).slice(0, D.LAB.maxSteps);
    const pot = (Array.isArray(d?.pot) ? d.pot : []).filter(it => D.ITEMS[it?.id]).slice(0, 200)
      .map(it => ({ ...D.labItem(it.id, Math.max(1, Math.trunc(num(it.n, D.LAB.maxFood)))), h: num(it.h, 9999), k: num(it.k, 99) || 1, p: Number.isFinite(it.p) ? num(it.p, 9) : 1, a: num(it.a, 999),
        s: (Array.isArray(it.s) ? [...new Set(it.s)].filter(i => Number.isInteger(i) && i >= 0 && i < steps.length).sort((a, b) => a - b) : it.raw ? [] : steps.map((_, i) => i)),   // a pot saved before v13.57: all of it took every step
        ...cleanTex(it), ...(typeof it.t === 'string' ? { t: [...it.t].filter(t => D.TRAITS[t]).join('') } : {}), ...(typeof it.f === 'string' ? { f: [...it.f].filter(f => D.FLAVORS[f]).join('') } : {}), ...(it.raw ? { raw: true } : it.off ? { off: true } : {}) }));
    return { pot, steps, main: D.ITEMS[d?.main] ? d.main : '', name: plainName(d?.name || ''), vessel: D.isVessel(d?.vessel) ? d.vessel : '' };
  }
  const wip = () => state.labDraft ||= newDraft();
  const ownMethods = () => D.UTENSILS.filter(u => state.unlockedUtensils.includes(u.id)).flatMap(u => u.methods)
    .filter(m => opened(4) || (opened(3) ? m.kind !== 'instant' : m.id === 'flame'));
  // With one step to a dish, the technique that began it is the one it keeps.
  const labMethod = () => { const first = !opened(4) && wip().steps[0]; return (first && D.LAB_METHODS[first]) || ownMethods().find(m => m.id === lab.method) || ownMethods()[0]; };
  const pickedFood = () => wip().pot.reduce((n, it) => n + (it.raw && !D.isSpice(it.id) ? it.n : 0), 0);
  // One main ingredient gives the dish its name and leads its recipe: the first food that went in, until the player picks another.
  // Everything else is a side ingredient or a seasoning. Main and side count the same for the stars.
  const mainOf = d => { const food = d.pot.filter(it => !D.isSpice(it.id)); return (food.find(it => it.id === d.main) || food[0])?.id || ''; };
  const byRole = d => { const main = mainOf(d), role = it => D.isSpice(it.id) ? 2 : it.id === main ? 0 : 1; return [...d.pot].sort((a, b) => role(a) - role(b)); };
  const potMaterials = () => { const out = {}; for (const it of byRole(wip())) out[it.id] = (out[it.id] || 0) + it.n; return out; };
  // For the picture of the dish: which steps each food took (places in `methods`), and how charred it is (0-100).
  const potCooked = () => byRole(wip()).filter(it => !D.isSpice(it.id)).slice(0, 40).map(it => ({ id: it.id, s: it.s || [], c: Math.round(Math.min(1, it.h / D.labLimit(it)) * 100) }));
  // What the next step works on: everything that is not set aside.
  const inStep = (pot = wip().pot) => pot.filter(it => !it.off);
  const rawOf = id => wip().pot.find(it => it.raw && it.id === id);
  const labStock = id => Math.max(0, (state.vault[id] || 0) - (rawOf(id)?.n || 0));
  // Lighting the same fire again under the same food goes on with the last step instead of starting another one.
  // Other food under the same fire is a new step, and so is a fire that still has a texture to give: its first one only cancelled the opposite. After the last step it only heats.
  const goesOn = id => { const { pot, steps } = wip(), last = steps.length - 1; return D.LAB_METHODS[id].kind === 'manual_heat' && steps[last] === id && (steps.length >= D.LAB.maxSteps || !D.labChanges(inStep(), id)) && pot.every(it => !it.raw && !it.off === !!it.s?.includes(last)); };
  function stopHeating() {
    if (!heatTimer) return;
    clearInterval(heatTimer); heatTimer = null;
    saveState();
  }

  // Takes the picked food out of the warehouse. The restaurant cooks from the same stock, so some may be gone by now.
  function takeRaw() {
    const raw = wip().pot.filter(it => it.raw), gone = raw.filter(it => (state.vault[it.id] || 0) < it.n);
    if (gone.length) {
      toast(gone.map(it => D.ITEMS[it.id].name).join(_t('、')) + _t('已被餐厅用掉，请重新选料'));
      wip().pot = wip().pot.filter(it => !gone.includes(it));
      saveState(); renderLab();
      return false;
    }
    for (const it of raw) { state.vault[it.id] -= it.n; delete it.raw; it.s = []; }
    return true;
  }
  // Starts a step with the chosen technique; heat from a flame or a set temperature follows.
  function beginStep(m) {
    // With one step to a dish, food added later joins that step on the same fire.
    const d = wip(), join = !opened(4) && d.steps[0] === m.id, more = join || goesOn(m.id);
    if (!d.pot.length) { toast(_t('先放入食材')); return false; }
    if (!inStep().length) { toast(_t('全部放在一旁了，先选要加工的')); return false; }
    if (!more && d.steps.length >= maxSteps()) { toast(_t`最多 ${maxSteps()} 步，可以出菜了`); return false; }
    if (!takeRaw()) return false;
    if (join) for (const it of d.pot) { delete it.off; if (!it.s?.length) it.s = [0]; }
    if (!more) { for (const it of inStep()) (it.s ||= []).push(d.steps.length); d.steps.push(m.id); const tex = opened(3) && texClash(m), gone = cancelWords(D.labApply(inStep(), m.id)), words = [opened(5) && gone, tex].filter(Boolean).join(_t('、')); if (words) toast(_t`已抵消：${words}`); }
    return true;
  }
  function runMethod() {
    const m = labMethod();
    if (heatTimer) { stopHeating(); renderLab(); return; }
    if (!beginStep(m)) return;
    if (m.kind !== 'manual_heat') {
      if (m.kind === 'target_heat') for (const it of inStep()) D.labHeat(it, lab.target);
      saveState(); renderLab();
      return;
    }
    const ms = 50;
    heatTimer = setInterval(() => {
      const pot = inStep();
      for (const it of pot) D.labHeat(it, m.rate * ms / 1000);
      if (pot.every(it => it.h >= D.labLimit(it) + D.LAB.over)) { stopHeating(); renderLab(); return; }
      paintLab();
    }, ms);
    saveState(); renderLab();
  }
  // Words for flavours, textures and traits. Only what the codex shows is ever named; the rest is found by cooking.
  const tasteWords = (letters, words) => [...letters].map(x => words[x]).join(_t('、'));
  const TRAIT_KEYS = { p: 'bad', n: 'bad', m: 'bad' };
  const tag = (word, cls = '') => `<i class="tag ${cls}">${word}</i>`;
  const traitTags = it => { if (!opened(5)) return ''; const now = D.labTraits(it), fresh = it.h === undefined || D.labFresh(it); return [...new Set(D.tasteOf(it.id).traits + now)].map(t => tag(D.TRAITS[t], !now.includes(t) || D.REMOVES[t] && !fresh ? 'gone' : TRAIT_KEYS[t] || 'fix')).join(''); };
  // What cancelled each other, or would, in words.
  const cancelWords = pairs => pairs.map(([x, by]) => `${D.FLAVORS[x] || D.TRAITS[x]} × ${D.TRAITS[by]}`).join(_t('、'));
  // What the food in the pot is known to like, to light up the seasonings and techniques that suit it.
  // Textures by side: one word for both, such as 外脆里糯.
  const texJoin = list => list.join(window.RIFT_I18N?.lang === 'en' ? ' & ' : '');
  const sideWords = (out, inn) => out && inn ? _t`外${out}里${inn}` : out ? _t`外${out}` : inn ? _t`里${inn}` : '';
  const texNow = it => { if (!opened(3)) return ''; const now = D.labTextures(it), word = list => texJoin(list.map(t => D.TEXTURES[t])); return sideWords(word(now.out), word(now.inn)); };
  // The known likes of a food in textures; `has`: what it has gained, to light them up. A pair is one word, and each half lights up by itself.
  function texLikes(id, has = {}) {
    if (!opened(3)) return '';
    const pair = D.texPair(id), half = t => has[t] ? `<b class="got">${D.TEXTURES[t]}</b>` : D.TEXTURES[t];
    return (pair && tag(sideWords(half(pair[0]), half(pair[1])), has[pair[0]] && has[pair[1]] ? 'yes' : ''))
      + [...D.knownTaste(id).tex].filter(t => !pair.includes(t)).map(t => tag(D.TEXTURES[t], has[t] ? 'yes' : '')).join('');
  }
  const texClash = m => D.labClash(inStep(), m.id).map(x => x.map(t => D.TEXTURES[t]).join(' × ')).join(_t('、'));
  const potLikes = (key, pot = wip().pot) => new Set(pot.filter(it => !D.isSpice(it.id)).flatMap(it => [...D.knownTaste(it.id)[key]]));
  // Where the char will be after this step, for techniques with a known heat. It says nothing about the hidden range.
  function afterStep() {
    const m = labMethod(), d = wip();
    if (m.kind === 'manual_heat' || !d.pot.length || heatTimer || d.steps.length >= D.LAB.maxSteps) return null;
    const pot = d.pot.map(it => ({ ...it, x: { ...it.x } }));
    D.labApply(inStep(pot), m.id);
    if (m.kind === 'target_heat') for (const it of inStep(pot)) D.labHeat(it, lab.target);
    return pot;
  }

  // Only what a cook can see: how charred it looks. The edible range stays hidden.
  function doneness(it) {
    const r = it.h / D.labLimit(it);
    return r >= 1 ? ['burnt', _t('完全烧焦')] : r < .15 ? ['', _t('生鲜')] : r < .42 ? ['', _t('微熟')] : r < .68 ? ['near', _t('香熟')] : r < D.LAB.burnt ? ['near', _t('微焦')] : ['burnt', _t('焦黑')];
  }
  // One short line about what to do next.
  const willCancel = () => D.labCancel(inStep().map(it => ({ ...it })));
  // On the technique key: its heat, and what it would cancel. Relighting the same fire cancels nothing.
  function wayTip(m) {
    const fresh = inStep().length && !goesOn(m.id), words = fresh ? [opened(5) && m.cancels && cancelWords(willCancel()), opened(3) && texClash(m)].filter(Boolean).join(_t('、')) : '';
    return words ? `<span class="way-cancel">${_t`会抵消：${words}`}</span>` : m.id === 'meld' && inStep().length ? _t('这些素材没有可以抵消的特性') : heatWord(m);
  }
  const labTip = (d, hot) => hot ? _t('看准火候，香熟就停火') : d.pot.some(it => it.off) ? inStep().length ? _t`这一步只加工 ${inStep().length} 样，放一旁的不受影响` : _t('全部放在一旁了，先选要加工的') : opened(5) && !labMethod().cancels && willCancel().length ? _t('锅里有相反的特性，用带「抵消」的手法就能去掉') : d.pot.some(it => it.raw) ? opened(3) ? _t('喜欢的味道和口感越多，越容易做好') : opened(2) ? _t('加对味道，菜更好吃') : _t('点开火，变成「香熟」就停火') : opened(4) ? _t('可以加料、换手法，或直接出菜') : _t('熟了就出菜');
  // What the next step of the lab takes, on the lab page.
  const labGoal = () => ['', _t('做出 2 颗橘子的菜，就能学调味'), _t('做出 3 颗橘子的菜，就能学新手法'), _t('用水煮做出 3 颗橘子的菜，就能学分步加工'), _t('做出 4 颗橘子的菜，就能学处理毒和腥')][labStep()] || '';
  // The eight steps a dish can have, with the tools used so far.
  const stepsHtml = d => `<div class="lab-steps" role="img" aria-label="${_t`${d.steps.length}/${D.LAB.maxSteps} 步`}">${Array.from({ length: D.LAB.maxSteps }, (_, i) => `<i${i === d.steps.length ? ' class="next"' : ''}>${d.steps[i] ? wayPic(d.steps[i]) : i + 1}</i>`).join('')}</div>
    <small>${_t`${d.steps.length}/${D.LAB.maxSteps} 步`} · ${_t`需厨艺 Lv.${D.stepsToLevel(Math.max(1, d.steps.length))}`}</small>`;
  const potSpot = (it, h) => Math.max(0, Math.min(100, h / D.labLimit(it) * 100)).toFixed(1);
  const charText = it => `${Math.round(it.h)}/${D.labLimit(it)}`;
  // The known likes of one item: green once the pot has them. Those the codex keeps back are only counted.
  const likeTags = (it, air) => `<span class="pot-likes">${likeWords(it, air)}</span>`;
  function likeWords(it, air) {
    if (!opened(2)) return '';
    const k = D.knownTaste(it.id), now = texNow(it), meets = D.labMeets(it.id, air);
    return (k.flav + (opened(3) ? k.tex : '') ? `<span>${_t('喜欢')}</span>` : '')
      + [...k.flav].map(f => tag(D.FLAVORS[f], meets[f] ? 'yes' : '')).join('') + texLikes(it.id, D.labGained(it))
      + (k.hidden && opened(3) ? tag('?×' + k.hidden, 'secret') : '') + (now ? `<span>${_t`现在${now}`}</span>` : '');
  }
  const wayPic = id => D.bookPic('u_' + LAB_UTENSIL[id].id);
  // The picture of an item on a plate in the colour of its rarity, with how many there are.
  const labPic = (id, n = 1) => `<span class="lab-pic" style="--fc:${D.TIERS[D.ITEMS[id].tier].color}">${itemIco(D.ITEMS[id])}${n > 1 ? `<em>×${n}</em>` : ''}</span>`;
  // Raw food can be taken out again. Food that is in the pot joins the next step or is set aside for it.
  const potKey = (it, i) => it.raw ? `<button class="pot-out" data-out="${it.id}" aria-label="${_t('拿出来')}">✕</button>`
    : opened(4) && (wip().pot.length > 1 || it.off) ? `<button class="pot-in" data-in="${i}" aria-pressed="${!it.off}" aria-label="${D.ITEMS[it.id].name} ${_t('这一步加工')}" ${heatTimer ? 'disabled' : ''}>${it.off ? _t('放一旁') : '✓ ' + _t('参加')}</button>` : '';
  // The steps one entry went through, as small pictures.
  const waysOf = (s, steps) => s?.length ? `<span class="own-ways" role="img" aria-label="${s.map(i => D.LAB_METHODS[steps[i]]?.name).filter(Boolean).join(' › ')}">${s.map(i => steps[i] ? wayPic(steps[i]) : '').join('')}</span>` : '';
  const potState = it => { const [cls, word] = doneness(it); return it.raw ? '<b class="pot-state">' + _t('待下锅') + '</b>' : `<b class="pot-state ${cls}">${word}</b>`; };
  // Food gets darker the closer it is to burning, as the bar says too.
  const charred = it => Math.min(1, it.h / D.labLimit(it)).toFixed(2);
  // Seasonings only lend flavour, so they stand apart in a short list of their own.
  const flavTags = it => { const now = D.labFlavors(it); return [...D.tasteOf(it.id).flav].map(f => tag(D.FLAVORS[f], now.includes(f) && D.labFresh(it) ? 'flav' : 'gone')).join(''); };
  function spiceChip(it, i) {
    return `<div class="spice-chip${it.raw ? ' raw' : it.off ? ' off' : ''}" data-pot="${i}" style="--char:${charred(it)}">${labPic(it.id, it.n)}<div><b class="pot-name">${D.ITEMS[it.id].name}</b><span class="tags">${flavTags(it)}${traitTags(it)}</span></div>${potState(it)}${potKey(it, i)}</div>`;
  }
  function potRow(it, i, next, air, side, hot) {
    return `<div class="pot-row${it.raw ? ' raw' : it.off ? ' off' : ''}" data-pot="${i}" style="--char:${charred(it)}">${labPic(it.id, it.n)}
      <div class="pot-line"><b class="pot-name">${D.ITEMS[it.id].name}</b><span class="tags">${traitTags(it)}</span>${waysOf(it.s, wip().steps)}${potState(it)}</div>${potKey(it, i)}
      <div class="pot-heat"><div class="pot-bar">${next && !it.off ? `<i class="ghost" style="left:${potSpot(next, next.h)}%"></i>` : ''}<i class="now" style="left:${potSpot(it, it.h)}%"></i></div><span class="pot-char">${charText(it)}</span></div>
      <div class="tags">${likeTags(it, air)}${side && opened(2) ? `<button class="pot-lead" data-main="${it.id}" ${hot ? 'disabled' : ''}>${_t('设为主材')}</button>` : ''}</div>
    </div>`;
  }
  // While the fire burns only numbers and markers move. A rebuilt page would swallow the tap that stops it.
  let labFreshNow = '';
  const freshKey = () => wip().pot.map(it => +D.labFresh(it)).join('');
  function paintLab() {
    // Something has just burnt: its flavour or remover is gone, and what liked it is no longer lit.
    const turned = labFreshNow !== (labFreshNow = freshKey()), air = turned && airOf(wip().pot);
    wip().pot.forEach((it, i) => {
      const row = $('labRoot').querySelector(`[data-pot="${i}"]`);
      if (!row) return;
      const [cls, word] = doneness(it), st = row.querySelector('.pot-state');
      const now = row.querySelector('.now'), char = row.querySelector('.pot-char');
      if (now) now.style.left = potSpot(it, it.h) + '%';
      st.className = 'pot-state ' + cls; st.textContent = word; row.style.setProperty('--char', charred(it));
      if (char) char.textContent = charText(it);
      if (!turned) return;
      row.querySelector('.tags').innerHTML = (D.isSpice(it.id) ? flavTags(it) : '') + traitTags(it);
      const likes = row.querySelector('.pot-likes'); if (likes) likes.innerHTML = likeWords(it, air);
    });
  }
  const heatWord = m => m.kind === 'manual_heat' ? _t`每秒 ${m.rate} 焦` : m.kind === 'target_heat' ? _t('可设焦度，自动停') : m.charDelta ? _t`${(m.charDelta > 0 ? '+' : '') + m.charDelta} 焦` : _t('不加焦度');
  const methodPerks = m => [opened(5) && m.cancels && _t('相反特性抵消'), opened(5) && m.pollMult < 1 && _t`污染 -${Math.round((1 - m.pollMult) * 100)}%`, opened(5) && m.pollAdd && _t`污染 +${m.pollAdd}`, m.limitMult > 1 && _t`耐焦 ×${m.limitMult}`, m.setsLiquid && _t('出汤')].filter(Boolean).join(' · ');

  // A technique gives its textures only to what joins the step.
  function texTags(m) {
    if (!opened(3)) return '';
    const pot = inStep().filter(it => !D.isSpice(it.id)), key = t => m.out ? t.toUpperCase() : t;
    if (m.tex === '?') return !pot.length || pot.some(it => D.labGives(it, m).length) ? tag(_t('补一种已知喜欢的口感'), 'yes') : tag(_t('没有已知的口感可补'));
    return [...m.tex].map(t => tag('+' + (m.out ? sideWords(D.TEXTURES[t], '') : sideWords('', D.TEXTURES[t])), pot.some(it => D.knownTaste(it.id).tex.includes(t) && D.texFits(it.id, key(t))) ? 'yes' : '')).join('');
  }

  function setLabView(view) {
    stopHeating(); lab.view = view;
    lab.look = null;
    renderLab();
  }
  function renderLab() {
    const root = $('labRoot');
    if (onPage('menu', 'lab')) pageTop($('tabMenu'), 'lab ' + lab.view);
    if (lab.view === 'result' && !lab.last) lab.view = 'pot';
    ({ pot: renderLabPot, pick: renderLabPick, method: renderLabMethods, serve: renderLabServe, result: renderLabResult })[lab.view](root);
  }
  function renderLabPot(root) {
    const d = wip(), m = labMethod(), hot = !!heatTimer, next = afterStep(), air = airOf(d.pot);
    labFreshNow = freshKey();
    const full = !goesOn(m.id) && d.steps.length >= maxSteps() && !(!opened(4) && d.steps[0] === m.id);
    const act = hot ? _t('停火') : full ? _t('步数用完了') : m.kind === 'manual_heat' ? _t('开火') : m.name;
    const main = mainOf(d), rows = { main: '', side: '', spice: '' };
    d.pot.forEach((it, i) => { if (D.isSpice(it.id)) rows.spice += spiceChip(it, i); else rows[it.id === main ? 'main' : 'side'] += potRow(it, i, next?.[i], air, it.id !== main, hot); });
    const group = (name, html) => html && `<div class="pot-group"><h4>${name}</h4>${html}</div>`;
    root.innerHTML = `
      <div class="lab-stove${hot ? ' hot' : ''}">
        <div class="stove-head"><div>${opened(4) ? stepsHtml(d) : ''}${labGoal() ? `<small class="lab-goal">${labGoal()}</small>` : ''}</div>
          <button class="pill-btn" id="btnLabReset" ${hot || !d.steps.length && !d.pot.length ? 'disabled' : ''}>${_t('重来')}</button></div>
        ${d.pot.length ? `${opened(2) ? group(_t('主材'), rows.main) + group(_t('副材'), rows.side) : group(_t('食材'), rows.main + rows.side)}${group(_t('调味'), rows.spice)}
        <button class="lab-add" id="btnLabAdd" ${hot ? 'disabled' : ''}>${opened(2) ? _t('＋ 再加副材或调味') : _t('＋ 再加食材')}</button>
        <div class="lab-tip">${labTip(d, hot)}</div>`
          : `<button class="pot-empty" id="btnLabAdd">${D.bookPic('u_boil_pot')}<b>${_t('＋ 点这里放食材')}</b><small>${opened(2) ? _t('先放主材，再加副材和调味') : _t('放好食材，就能开火')}</small></button>`}
      </div>
      <div class="lab-dock">
        ${opened(3) ? `<button class="lab-method" id="btnLabMethod" ${hot || !opened(4) && d.steps.length ? 'disabled' : ''}>${wayPic(m.id)}<span><b>${m.name}</b><small>${wayTip(m)} <span class="tags">${texTags(m)}</span></small></span><em>${_t('换手法')} ›</em></button>` : ''}
        ${m.kind === 'target_heat' ? `<div class="lab-target"><input type="range" id="labTarget" min="10" max="500" step="5" value="${lab.target}" aria-label="${_t('加多少焦度')}" /><b id="labTargetTxt">+${lab.target}</b></div>` : ''}
        <div class="lab-keys"><button class="heat-btn fire ${hot ? 'running' : ''}" id="btnLabRun" ${inStep().length && !full ? '' : 'disabled'}>${act}</button>
          <button class="heat-btn serve" id="btnLabServe" ${canServe() && !hot ? '' : 'disabled'}>${_t('出菜')}</button></div>
      </div>`;
    $('btnLabReset').onclick = () => {
      const used = d.pot.reduce((n, it) => n + (it.raw ? 0 : it.n), 0);
      if (used && !tapTwice('lab', _t`已下锅的 ${used} 份食材不会退回。3 秒内再点一次「重来」`)) return;
      state.labDraft = newDraft(); saveState(); renderLab();
    };
    root.querySelectorAll('[data-out]').forEach(b => { b.onclick = () => { d.pot = d.pot.filter(it => !(it.raw && it.id === b.dataset.out)); saveState(); renderLab(); }; });
    root.querySelectorAll('[data-main]').forEach(b => { b.onclick = () => { d.main = b.dataset.main; saveState(); renderLab(); }; });
    root.querySelectorAll('[data-in]').forEach(b => { b.onclick = () => { const it = d.pot[b.dataset.in]; if (it.off) delete it.off; else it.off = true; saveState(); renderLab(); }; });
    $('btnLabAdd').onclick = () => setLabView('pick');
    if ($('btnLabMethod')) $('btnLabMethod').onclick = () => setLabView('method');
    $('btnLabRun').onclick = runMethod;
    $('btnLabServe').onclick = () => setLabView('serve');
    // The slider stays in place while it is dragged; only the forecast follows.
    if ($('labTarget')) $('labTarget').oninput = e => {
      lab.target = Number(e.target.value); $('labTargetTxt').textContent = '+' + lab.target;
      const n = afterStep();
      if (!n) return;
      n.forEach((it, i) => { const g = root.querySelector(`[data-pot="${i}"] .ghost`); if (g) g.style.left = potSpot(it, it.h) + '%'; });
    };
  }

  // ---- Lab: picking food ----
  const CAT_ORDER = ['meat', 'sea', 'plant', 'season', 'junk'];
  // Filters and orders use the traits, flavours and likes on the cards, never what the codex keeps back.
  const isFix = t => !!D.REMOVES[t], letters = words => Object.entries(words);
  const LAB_TRAITS = [['', _t('全部特性')], ['meet', _t('能和锅里抵消')], ['fix', _t('有祛味')], ['bad', _t('带毒、带麻或味重')], ...letters(D.TRAITS)];
  const LAB_TASTES = [['', _t('全部味道')], ['like', _t('合锅里口味')], ...letters(D.FLAVORS).map(([f, w]) => ['f' + f, _t`味道：${w}`]), ...letters(D.TEXTURES).map(([t, w]) => ['t' + t, _t`口感：${w}`])];
  const LAB_COUNTS = [['', _t('全部数量')], ...[2, 5, 10, 50].map(n => [String(n), _t`${n} 份以上`])];
  const LAB_SORTS = [['', _t('默认顺序')], ['count-down', _t('数量多→少')], ['count-up', _t('数量少→多')], ['tier-down', _t('品质高→低')], ['tier-up', _t('品质低→高')],
    ['meet-down', _t('能抵消的在前')], ['like-down', _t('合口味的在前')], ['fix-down', _t('祛味多的在前')], ['bad-down', _t('毒麻味重在前')]];
  // The drop-downs of the pick list, with the choices that have opened.
  const pickFilters = () => [opened(5) && ['trait', LAB_TRAITS, _t('特性')],
    opened(2) && ['taste', opened(3) ? LAB_TASTES : LAB_TASTES.filter(([v]) => v[0] !== 't'), opened(3) ? _t('味道和口感') : _t('味道')], ['least', LAB_COUNTS, _t('数量')],
    ['sort', LAB_SORTS.filter(([v]) => /^(meet|fix|bad)/.test(v) ? opened(5) : !v.startsWith('like') || opened(2)), _t('排序')]].filter(Boolean);
  // The pot and the stock as they were when the list was opened or filtered: the list must not change while the player picks from it.
  const lookNow = () => ({ pot: wip().pot.map(it => ({ ...it })), likes: potLikes('flav'), air: airOf(wip().pot), had: { ...state.vault }, top: new Set(wip().pot.map(it => it.id)) });
  const LAB_SCORE = {
    count: id => lab.look.had[id] ?? state.vault[id] ?? 0,
    tier: id => D.ITEMS[id].tier,
    meet: id => +lab.look.pot.some(it => it.id !== id && D.labOpposed(D.labItem(id), it)),
    like: id => [...D.knownTaste(id).flav].filter(f => D.isSpice(id) ? lab.look.likes.has(f) : D.labMeets(id, lab.look.air)[f]).length,
    fix: id => [...D.tasteOf(id).traits].filter(isFix).length,
    bad: id => [...D.tasteOf(id).traits].filter(t => !isFix(t)).length
  };
  function fitsPick(id) {
    const { trait, taste, least } = labFilter, k = D.knownTaste(id);
    return passes(labFilter, D.ITEMS[id]) && LAB_SCORE.count(id) >= Number(least)
      && (!trait || (LAB_SCORE[trait] ? LAB_SCORE[trait](id) > 0 : k.traits.includes(trait)))
      && (!taste || (taste === 'like' ? LAB_SCORE.like(id) > 0 : (taste[0] === 'f' ? k.flav : k.tex).includes(taste[1])));
  }
  // Seasonings that food in the pot is known to like come first, unless the player chose another order.
  function labPool() {
    const [by, way] = labFilter.sort.split('-'), score = LAB_SCORE[by] || (id => +(D.isSpice(id) && LAB_SCORE.like(id) > 0)), turn = way === 'up' ? -1 : 1;
    return Object.keys(state.vault).filter(id => D.ITEMS[id] && (state.vault[id] > 0 || rawOf(id)) && (opened(2) || !D.isSpice(id)) && fitsPick(id))
      .sort((a, b) => turn * (score(b) - score(a)) || CAT_ORDER.indexOf(D.ITEMS[a].cat) - CAT_ORDER.indexOf(D.ITEMS[b].cat) || D.ITEMS[b].tier - D.ITEMS[a].tier);
  }
  // Seasonings show the flavour they bring, food its known likes. Green: it suits what is in the pot.
  function pickTags(id, likes, air) {
    const k = D.knownTaste(id), spice = D.isSpice(id), meets = D.labMeets(id, air);
    if (!opened(2)) return '';
    return `<span class="tags">${spice ? `<span>${_t('调味')}</span>` : k.flav + (opened(3) ? k.tex : '') ? `<span>${_t('喜欢')}</span>` : ''}${[...k.flav].map(f => tag(D.FLAVORS[f], (spice ? likes.has(f) : meets[f]) ? 'yes' : spice ? 'flav' : '')).join('')}${spice ? '' : texLikes(id)}${traitTags({ id })}</span>`;
  }
  let labShown = '';
  function renderLabPick(root) {
    lab.look ||= lookNow();
    const pool = labPool(), main = mainOf(wip()), raw = byRole(wip()).filter(it => it.raw), tray = $('labTray')?.scrollLeft || 0;
    labShown = pool.join(' ');
    const likes = potLikes('flav'), air = airOf(wip().pot);
    const card = id => {
      const n = rawOf(id)?.n || 0, cooked = wip().pot.reduce((sum, it) => sum + (it.id === id && !it.raw ? it.n : 0), 0);
      return `<button class="pick-card pick-add${n ? ' on' : ''}" data-pick="${id}">${labPic(id)}<span><b>${D.ITEMS[id].name}</b><em data-left="${id}">${_t`余 ${labStock(id)}`}</em>${cooked ? `<em> · ${_t`锅里 ${cooked}`}</em>` : ''}</span>${n ? `<i class="pick-n">${n}</i>` : ''}${pickTags(id, likes, air)}</button>`;
    };
    // What is chosen stands on top, whatever the filter says. A card picked just now also keeps its place below until the list
    // is opened or filtered again, so that a second tap on the same spot takes the same thing.
    const top = [...new Set(byRole(wip()).map(it => it.id))], rest = pool.filter(id => !(top.includes(id) && lab.look.top.has(id)));
    root.innerHTML = `<div class="filter-bar" id="labFilter"></div>
      ${top.length ? `<div class="pool-head">${_t('已选')} <small>${top.length}</small></div><div class="lab-pool" id="labTop">${top.map(card).join('')}</div><div class="pool-head">${_t('全部素材')} <small>${rest.length}</small></div>` : ''}
      <div class="lab-pool" id="labList">${rest.map(card).join('') || `<div class="filter-note">${_t('没有符合筛选的素材')}</div>`}</div>
      <div class="lab-dock"><div class="lab-tray" id="labTray">${raw.map(it => `<button data-less="${it.id}" aria-label="${_t('少放一份')} ${D.ITEMS[it.id].name}">${labPic(it.id, it.n)}${it.id === main ? `<b>${_t('主材')}</b>` : ''}</button>`).join('') || `<span>${!opened(2) ? _t('点一下，放食材') : main ? _t('点一下，加副材或调味') : _t('先选主材，再加副材和调味')}</span>`}</div>
        <button class="heat-btn serve" id="btnPickDone">${_t('放好了')}<small>${opened(2) ? _t`食材 ${pickedFood()}/${D.LAB.maxFood} · 调味不限` : _t`食材 ${pickedFood()}/${D.LAB.maxFood}`}</small></button></div>`;
    $('labTray').scrollLeft = tray;
    const again = () => { lab.look = null; renderLab(); pageTop($('tabMenu')); };
    renderFilter($('labFilter'), labFilter, again, `<div class="pick-keys">${pickFilters()
      .map(([key, list, name]) => PICK.key({ list, value: labFilter[key], name, attr: `data-lab-key="${key}"` })).join('')}</div>`);
    root.querySelectorAll('[data-lab-key]').forEach(b => { b.onchange = () => { labFilter[b.dataset.labKey] = b.value; again(); }; });
    root.querySelectorAll('[data-pick]').forEach(b => { b.onclick = () => pickFood(b.dataset.pick, 1); });
    root.querySelectorAll('[data-less]').forEach(b => { b.onclick = () => pickFood(b.dataset.less, -1); });
    $('btnPickDone').onclick = () => setLabView('pot');
  }
  function pickFood(id, by) {
    const d = wip(), it = rawOf(id), spice = D.isSpice(id);
    if (by > 0) {
      if (labStock(id) <= 0) { toast(_t('该素材仓库余量不足')); return; }
      if (!spice && pickedFood() >= D.LAB.maxFood) { toast(_t`一步最多放 ${D.LAB.maxFood} 份食材`); return; }
      if (it) it.n++; else d.pot.push({ ...D.labItem(id), raw: true });
    } else if (it && --it.n <= 0) d.pot = d.pot.filter(x => x !== it);
    // The chosen ones on top may take another row, or one less: the list under the finger stays where it is.
    const at = () => $('labList')?.getBoundingClientRect().top || 0, was = at();
    saveState(); renderLab();
    $('tabMenu').scrollTop += at() - was;
  }
  // The kitchen uses the same warehouse while the player picks. Only the numbers follow it, unless something new came in.
  function refreshLabStock() {
    if (lab.view !== 'pick') return;
    const known = new Set(labShown.split(' '));
    if (labPool().some(id => !known.has(id))) { renderLab(); return; }
    $('labRoot').querySelectorAll('[data-left]').forEach(e => { const text = _t`余 ${labStock(e.dataset.left)}`; if (e.textContent !== text) e.textContent = text; });
  }

  // ---- Lab: picking a technique ----
  function renderLabMethods(root) {
    const now = labMethod();
    root.innerHTML = `<div class="lab-line"><b>${_t('选手法')}</b><button class="pill-btn" id="btnMethodBack">${_t('返回')}</button></div>
      <div class="lab-ways">${ownMethods().map(m => {
        const lacks = missingStations([m.id]);
        return `<button class="way-card${m.id === now.id ? ' on' : ''}" data-way="${m.id}">${wayPic(m.id)}<span><b>${m.name}</b><small>${heatWord(m)}</small></span><span class="tags">${texTags(m)}</span>${methodPerks(m) && `<small>${methodPerks(m)}</small>`}${lacks.length ? `<small class="lack">${_t`开卖前要摆放：${lacks.join(_t('；'))}`}</small>` : ''}</button>`;
      }).join('')}</div>
      <div class="lab-tip">${_t('在「后厨管理」打造更多厨具，就有更多手法。')}${opened(4) ? '' : `<br>${_t('不生火的手法，学会分步加工后出现。')}`}</div>`;
    $('btnMethodBack').onclick = () => setLabView('pot');
    root.querySelectorAll('[data-way]').forEach(b => { b.onclick = () => { lab.method = b.dataset.way; setLabView('pot'); }; });
  }

  // ---- Lab: serving ----
  const canServe = () => wip().steps.length > 0 && wip().pot.length > 0;
  const isWet = d => d.steps.some(id => D.LAB_METHODS[id].setsLiquid) || d.pot.some(it => D.ITEMS[it.id].isLiquid);
  function autoName(d) {
    const top = byRole(d)[0];
    const food = D.ITEMS[top.id].name, last = d.steps[top.s?.at(-1)], full = last ? D.LAB_METHODS[last].name + '·' + food : food;   // named after what was done to that food
    return plainName(full.length <= 24 ? full : food).slice(0, 24);
  }
  function renderLabServe(root) {
    const d = wip(), wet = isWet(d);
    if (!canServe()) { lab.view = 'pot'; renderLab(); return; }
    const own = Object.keys(state.vault).filter(k => state.vault[k] > 0 && D.isVessel(k)).sort((a, b) => !!D.ITEMS[b].holdsLiquid - !!D.ITEMS[a].holdsLiquid || state.vault[b] - state.vault[a]);
    if (!own.length) own.push('cracked_bowl');
    if (!own.includes(d.vessel)) d.vessel = own[0];
    const holds = !!D.ITEMS[d.vessel].holdsLiquid;
    root.innerHTML = `
      <div class="lab-card">
        <div class="lab-foods">${byRole(d).map(it => labPic(it.id, it.n)).join('')}</div>
        <label class="card-head" for="dishNameInput">${_t('菜名')}</label>
        <input class="lab-input" id="dishNameInput" maxlength="24" placeholder="${autoName(d)}" value="${d.name}" />
        <div class="card-head">${_t('器皿（不消耗）')}</div>
        <div class="vessel-now${wet && !holds ? ' bad' : ''}"><b>${D.ITEMS[d.vessel].name}</b><small>${wet ? holds ? _t('装得住汤，做成汤菜') : _t('装不住汤，会变成干菜') : _t('做成干菜')}</small></div>
        <div class="vessel-pool" id="vesselPool">${own.map(k => `<button class="${d.vessel === k ? 'on' : ''}${wet && !D.ITEMS[k].holdsLiquid ? ' dry' : ''}" aria-pressed="${d.vessel === k}" aria-label="${D.ITEMS[k].name}" data-vid="${k}">${itemIco(D.ITEMS[k])}</button>`).join('')}</div>
      </div>
      <div class="lab-dock"><div class="lab-keys"><button class="heat-btn back" id="btnServeBack">${_t('再加工')}</button><button class="heat-btn serve" id="btnServeDish">${_t('出菜，收进菜单')}</button></div></div>`;
    root.querySelectorAll('[data-vid]').forEach(b => { b.onclick = () => { d.vessel = b.dataset.vid; renderLab(); }; });
    $('dishNameInput').oninput = e => { d.name = plainName(e.target.value); };
    $('btnServeBack').onclick = () => setLabView('pot');
    $('btnServeDish').onclick = plateDish;
  }
  // Keeps what a dish found: [food, letter] pairs that were not known before. Each is written once, and marked new until the codex entry was looked at.
  function noteFinds(list) {
    if (!state.finds || typeof state.finds !== 'object' || Array.isArray(state.finds)) state.finds = {};
    for (const [id, l] of list) {
      const hid = D.hiddenLikes(id), k = hid.f.includes(l) ? 'f' : hid.t.includes(l) ? 't' : '';
      if (!k) continue;
      const r = state.finds[id] ||= {};
      if (typeof r[k] === 'string' && r[k].includes(l)) continue;
      r[k] = (typeof r[k] === 'string' ? r[k] : '') + l; r.n = (typeof r.n === 'string' ? r.n : '') + l;
    }
  }
  function plateDish() {
    const d = wip();
    if (!canServe() || !takeRaw()) return;
    const r = D.evaluateDish(d.pot, d.steps, rulesNow()), vessel = D.ITEMS[d.vessel] ? d.vessel : 'cracked_bowl';
    _t.own?.(plainName(d.name));
    const dish = {
      id: Date.now(), name: plainName(d.name).trim() || autoName(d), isUR: false,
      steps: d.steps.length, reqLevel: D.stepsToLevel(d.steps.length),
      utensils: [...new Set(d.steps.map(id => LAB_UTENSIL[id].name))], methods: d.steps.slice(),
      materials: potMaterials(), cooked: potCooked(),
      vesselId: vessel, vesselName: D.ITEMS[vessel].name,
      isLiquid: !!D.ITEMS[vessel].holdsLiquid && isWet(d),
      edibleStars: r.edibleStars, darkStars: r.darkStars
    };
    lab.fame = fameForNew(dish);
    noteFinds(r.fit.finds);
    state.dishes.unshift(dish);
    state.menu[dish.id] = { active: true, price: D.calcSuggestedPrice(dish.edibleStars, dish.steps, false, dish.materials) };
    state.labDraft = newDraft();
    advanceDailyQuest('cook_dish', 1);
    const at = labStep(), learnt = labLearn(dish), pack = learnt && handOutPack('lab' + learnt);
    cue('cook'); lab.last = { dish, fit: r.fit, almost: r.almost, at }; lab.view = 'result';
    saveState(); updateHUD(); renderLab();
    if (learnt) tellLabStep(learnt, pack);
  }
  // The card of a step of the lab just opened: one line on what is new, and what comes with it.
  function tellLabStep(step, pack) {
    const [name, about] = { 2: [_t('加调味'), _t('加对味道，菜更好吃。')], 3: [_t('手法和口感'), _t('换个手法，口感就变了。')], 4: [_t('分步加工'), _t('一道菜可以分几步做。')], 5: [_t('特性和污染'), _t('有的食材带毒、味重，要想办法去掉。')] }[step];
    cue('upgrade');
    ASK.sure({ only: true, html: true, icon: '🔥', cls: 'opens-card', title: _t`学会了：${name}`, text: `<span class="opens"><span class="opens-group"><b>${about}</b></span>${pack ? packGroup([pack]).map(groupHtml).join('') : ''}</span>`, yes: _t('好的') });
  }
  // What the stars mean, in words.
  const dishWord = d => [_t('正常客人吃不下，换个火候再试'), _t('勉强能吃，还能更好'), _t('味道还行，再调一调'), _t('不错，客人会喜欢'), _t('很拿手的一道菜'), _t('完美！招牌菜就是它'), _t('传说中的 6 星！原来真的有人做得出来')][Math.max(0, Math.min(6, d.edibleStars || 0))] + (d.darkStars > 2 ? _t('。暗黑食客会喜欢') : '');
  // The finished dish as it is served, with a key for another way to lay it out (plating.js). The chosen way is kept with the dish.
  // zoom: the picture is a key that shows it large (price page).
  const plateHtml = (dish, size, zoom = false) => {
    const cv = `<canvas data-plate="${dish.id}" data-size="${size}" style="width:${size}px;height:${size}px" role="img" aria-label="${dish.name}"></canvas>`;
    return `<div class="plate-pic">${zoom ? `<button class="plate-zoom" data-zoom-dish="${dish.id}" aria-label="${_t('放大看')}">${cv}</button>` : cv}<button class="pill-btn" data-replate="${dish.id}">${_t('换一版摆法')}</button></div>`;
  };
  // A recipe is a page of paper with the dish drawn on it in coloured pencil: made from the picture of the served dish, so the page and the plate always agree.
  // size: height of the page. The caller paints it with wirePlates, or paintPages for a card that is about to open.
  const recipePage = (dish, size) => `<span class="recipe-page" style="--s:${size}px"><canvas class="vault-dish" data-sketch data-plate="${dish.id}" data-size="${Math.round(size * .4)}" aria-hidden="true"></canvas></span>`;
  const paintPages = () => setTimeout(() => document.querySelectorAll('.opens-card, .ask-modal, .first-gifts').forEach(box => wirePlates(box)), 0);
  // The large view of one dish picture: painted from the plating source at its own size, not a small picture made bigger.
  let dishView = null;
  function closeDishPic() { dishView?.remove(); dishView = null; }
  function zoomDish(id) {
    const dish = state.dishes.find(d => String(d.id) === id);
    if (dish) showDishPic(dish, dishMethods(dish));
  }
  // Also for a dish of another diner (social.js): its name was written by another player, so it is never put in as HTML.
  function showDishPic(dish, methods) {
    closeDishPic();
    const view = dishView = document.createElement('div');
    view.className = 'dish-pic-view';
    view.setAttribute('role', 'dialog');
    view.setAttribute('aria-modal', 'true');
    view.setAttribute('aria-label', dish.name);
    view.innerHTML = `<div class="dish-pic-card"><canvas data-plate="${Number(dish.id) || 0}" role="img"></canvas></div><button class="dish-pic-x" aria-label="${_t('关闭')}">✕</button>`;
    view.onclick = closeDishPic;
    $('app').appendChild(view);
    const cv = view.querySelector?.('canvas'), room = Math.min(view.clientWidth || 340, view.clientHeight || 340), size = Math.max(200, Math.min(640, room - 64));
    if (cv) { cv.ariaLabel = dish.name; cv.dataset.size = String(size); cv.style.width = cv.style.height = size + 'px'; }
    window.Plating?.fill(view, () => ({ ...dish, methods }));
    view.querySelector?.('.dish-pic-x')?.focus();
  }
  function wirePlates(root) {
    const find = id => state.dishes.find(d => String(d.id) === id) || D.UR_RECIPES.find(r => r.id === id);
    const draw = el => window.Plating?.fill(el, id => { const d = find(id); return d && { ...d, methods: dishMethods(d) }; });
    draw(root);
    root.querySelectorAll('[data-replate]').forEach(b => { b.onclick = () => { Plating.next(find(b.dataset.replate)); saveState(); draw(b.parentElement); }; });
  }
  // The new finds of a dish, one short line per food: the food, then each flavour or texture it was found to like.
  function findsHtml(finds) {
    const by = new Map();
    for (const [id, l] of finds || []) if (D.ITEMS[id]) by.set(id, [...(by.get(id) || []), D.FLAVORS[l] ? _t`味道：${D.FLAVORS[l]}` : _t`口感：${D.TEXTURES[l]}`]);
    return by.size ? `<ul class="done-finds">${[...by].map(([id, words]) => `<li><b>${D.ITEMS[id].name}</b>${words.map(w => `<span>${w}</span>`).join('')}</li>`).join('')}</ul>` : '';
  }
  function renderLabResult(root) {
    const { dish, fit, almost, at = D.LAB_ALL } = lab.last, lacks = missingStations(dish.methods);
    const lead = Object.keys(dish.materials).find(k => !D.isSpice(k)), roleTag = k => at > 1 && `<em>${D.isSpice(k) ? _t('调味') : k === lead ? _t('主材') : _t('副材')}</em>` || '';
    const fact = (v, k, cls = '') => `<div class="${cls}"><b>${v}</b><small>${k}</small></div>`;
    root.innerHTML = `
      <div class="lab-card lab-done">
        <div class="done-name">${starCorner(dish)}<small>${_t('已收进菜单')}</small><b>${dish.name}</b></div>
        <div class="done-plate">${plateHtml(dish, 220)}<span>${almost ? _t('这道菜，好像还差一口气。') : dishWord(dish)}</span></div>
        <div class="done-facts">${fact(`${priceOf(dish)} ${COIN}`, _t('卖价'))}${at > 1 ? fact(fit.good, _t('合口味'), 'good') + fact(fit.bad, _t('不合口味'), 'bad') + fact(fit.secret, _t('新发现'), 'secret') : ''}</div>
        ${findsHtml(fit.finds)}
        <div class="card-head">${_t('做法')}<small>${_t`需厨艺 Lv.${dish.reqLevel}`}</small></div>
        <div class="done-ways">${dish.methods.map(id => `<span>${wayPic(id)}${D.LAB_METHODS[id].name}</span>`).join('')}</div>
        <div class="card-head">${_t('每份用料')}</div>
        <div class="lab-foods named">${Object.entries(dish.materials).map(([k, n]) => `<div>${labPic(k, n)}<small>${D.ITEMS[k].name}</small>${roleTag(k)}${dish.cooked?.filter(c => c.id === k).map(c => waysOf(c.s, dish.methods)).join('') || ''}</div>`).join('')}</div>
        <div class="card-head">${_t('器皿')}<small>${dish.vesselName + (dish.isLiquid ? _t('（汤菜）') : _t('（干菜）'))}</small></div>
        ${lacks.length ? `<div class="done-lack">${_t`开卖前要摆放：${lacks.join(_t('；'))}`}</div>` : ''}
      </div>
      <div class="lab-dock"><div class="lab-keys"><button class="heat-btn drop" id="btnLabDrop">${_t('遗忘')}</button><button class="heat-btn back" id="btnNewCook">${_t('再做一道')}</button><button class="heat-btn serve" id="btnLabPrice">${_t('去定价')}</button></div></div>`;
    wirePlates(root);
    $('btnLabPrice').onclick = () => { lab.last = null; lab.view = 'pot'; openMenuDish(dish.id); };
    $('btnNewCook').onclick = () => { lab.last = null; setLabView('pot'); };
    $('btnLabDrop').onclick = async () => {
      if (!await ASK.sure({ title: _t`遗忘「${dish.name}」？`, text: _t('遗忘后无法恢复菜谱，用掉的食材也不会退回。'), yes: _t('遗忘'), no: _t('保留'), danger: true })) return;
      if (lab.last?.dish.id !== dish.id) return;
      dropDish(String(dish.id)); setLabView('pot');
    };
  }

  // ---- Restaurant Simulation (Furniture Layout, Slower Rep, Patience, Tips, Poison, Dark Gourmands) ----
  function getLayoutBonuses() {
    const furnMap = Object.fromEntries(D.FURNITURE.map(f => [f.id, f]));
    let tables = 0, speedBonus = 0, patienceBonus = 0;
    const rugs = new Set();      // a rug costs no floor, so each design counts once: two of one rug bring what one brings
    for (const node of state.layout) {
      const f = furnMap[node.id];
      if (!f) continue;
      if (D.isRug(f)) { if (rugs.has(f.id)) continue; rugs.add(f.id); }
      if (f.cat === 'table') tables++;
      if (f.cat !== 'stove') speedBonus += f.speedBonus || 0;
      patienceBonus += f.patienceBonus || 0;
    }
    const door = D.FRONT_STYLES.find(s => s.id === state.front?.styleId);
    patienceBonus += door?.patienceBonus || 0;
    return { tables, speedBonus, patienceBonus };
  }
  // The decor of the rating (D.FAME): each kind of furniture standing in the diner once, however many there are, and the front.
  // D.DECOR: the different pieces by category (inside, on the street, on the walls; windows are walls, not decoration) and the front.
  function decorSum() {
    const ids = new Set([...state.layout, ...(state.front?.items || []), ...(state.walls?.items || [])].map(n => n.id)), kinds = {};
    for (const f of [...D.FURNITURE, ...D.OUTDOOR_ITEMS, ...D.WALL_ITEMS]) {
      const cat = f.id.startsWith('w_') ? (f.window ? '' : 'wall') : f.id.startsWith('o_') ? 'decor' : f.cat;
      if (D.DECOR.max[cat] && ids.has(f.id)) kinds[cat] = (kinds[cat] || 0) + 1;
    }
    const plain = D.FRONT_STYLES[0].id;
    if ((state.front?.styleId || plain) !== plain) kinds.front = 1;
    return D.DECOR.each * Object.entries(kinds).reduce((sum, [cat, n]) => sum + Math.min(n, D.DECOR.max[cat]), 0);
  }
  // Dark cuisine placeables: unique across indoor, outdoor and wall; capped by D.DARK.
  function getDarkDecor() {
    const ids = new Set([
      ...(state.layout || []).map(n => n.id),
      ...(state.front?.items || []).map(n => n.id),
      ...(state.walls?.items || []).map(n => n.id)
    ]);
    let rawLure = 0, rawDrain = 0;
    for (const def of [...D.FURNITURE, ...D.OUTDOOR_ITEMS, ...D.WALL_ITEMS]) {
      if (!ids.has(def.id)) continue;
      rawLure += def.darkLure || 0;
      rawDrain += def.darkDrain || 0;
    }
    const lure = Math.min(D.DARK.maxBonus, rawLure);
    const drain = Math.min(D.DARK.maxDrain, rawDrain);
    return { lure, drain, rawLure, rawDrain, chance: D.DARK.baseChance + lure };
  }
  const stationDefs = new Map(D.FURNITURE.filter(f => f.cat === 'stove').map(f => [f.id, f]));
  // The fastest stove for a method. With `load` (stoveLoad) the one that is done first, counting the orders each kind already has:
  // a kitchen of different stoves uses them all, instead of sending every order to the fastest one.
  function bestStation(method, load = {}, lb = null) {
    const pace = D.chefSpeed(state.upgrades.chef) - (lb?.speedBonus || 0), count = {};
    for (const node of state.layout) if (stationDefs.has(node.id)) count[node.id] = (count[node.id] || 0) + 1;
    let best = null, least = Infinity, fast = 0;
    for (const node of state.layout) {
      const def = stationDefs.get(node.id);
      if (!def || (method && !def.methods.includes(method))) continue;
      const wait = lb ? Math.max(.2, pace - def.speedBonus) * (1 + (load[node.id] || 0) / count[node.id]) : 1;
      if (!best || wait < least - 1e-9 || wait < least + 1e-9 && def.speedBonus > fast) { best = node; least = wait; fast = def.speedBonus; }
    }
    return best;
  }
  // Orders that each kind of stove still has to cook, by furniture id; `but` is left out.
  function stoveLoad(but) {
    const load = {};
    for (const s of state.seats) if (s && s !== but && s.phase === 'cooking') for (const id of new Set((s.stages || []).filter(x => x.end > s.elapsed).map(x => x.id))) load[id] = (load[id] || 0) + 1;
    return load;
  }
  // ---- One-off reputation for a new dish (FAME.newDish by stars) or a learned recipe (FAME.recipe by rarity) ----
  // A dish counts when no earlier one had the same foods with the same methods, its foods (seasoning left out) were not rewarded
  // FAME.sameFoods times already, and fewer than FAME.newDishPerDay dishes were rewarded today. A collection recipe always counts once.
  // Function declarations, not constants: loading a save calls them before this line is reached.
  function foodsKey(d) { return Object.keys(d.materials || {}).filter(k => !D.isSpice(k)).sort().join('+'); }
  function dishKey(d) { return foodsKey(d) + '|' + [...new Set(dishMethods(d))].sort().join('+'); }
  function seedFameNew(dishes) {
    const f = { seen: [], foods: {}, day: '', n: 0 };
    for (const d of dishes || []) { const k = dishKey(d); if (f.seen.includes(k)) continue; f.seen.push(k); f.foods[foodsKey(d)] = (f.foods[foodsKey(d)] || 0) + 1; }
    return f;
  }
  // Returns the reputation given (0 when the dish is not new enough or today's were given).
  function fameForNew(d, why = _t('新菜')) {
    const f = state.fameNew ||= seedFameNew(state.dishes), key = dishKey(d), foods = foodsKey(d), day = todayKey();
    if (f.day !== day) { f.day = day; f.n = 0; }
    if (f.seen.includes(key)) return 0;
    f.seen.push(key);
    if (f.seen.length > 400) f.seen.shift();
    const gain = D.FAME.newDish[Math.max(0, Math.min(6, d.edibleStars || 0))] || 0;
    if (!gain || (f.foods[foods] || 0) >= D.FAME.sameFoods || f.n >= D.FAME.newDishPerDay) { f.foods[foods] = (f.foods[foods] || 0) + 1; return 0; }
    f.foods[foods] = (f.foods[foods] || 0) + 1; f.n++;
    const moved = moveFame('up', gain);   // nothing above D.FAME.top
    if (moved) pushEvent(_t`🌟 ${why}「${d.name}」让这家店更有名了（名声 +${moved}）`);
    return moved;
  }
  function fameForRecipe(ur, dish) {
    const f = state.fameNew ||= seedFameNew(state.dishes);
    f.seen.push(dishKey(dish)); f.foods[foodsKey(dish)] = (f.foods[foodsKey(dish)] || 0) + 1;
    const moved = moveFame('up', D.FAME.recipe[Math.max(0, Math.min(5, ur.tier || 0))]);
    if (moved) pushEvent(_t`🌟 学会收藏菜谱「${dish.name}」（名声 +${moved}）`);
    return moved;
  }
  function dishMethods(dish) {
    if (dish.methods?.length) return dish.methods;
    // Earlier experiments and Collection recipes preserve utensil names but not repeated operations.
    // Saves keep cookware names as text, in the language of the day they were cooked.
    const src = s => (_t.src ? _t.src(s) : s);
    const tools = (Array.isArray(dish.utensils) ? dish.utensils : []).map(name => D.UTENSILS.find(u => src(u.name) === src(name))?.methods[0].id).filter(Boolean);
    const n = Math.max(1, Math.min(32, dish.steps || 1));
    return Array.from({length:n}, (_,i) => tools[Math.floor(i * tools.length / n)] || 'prep');
  }
  const methodStations = new Map();
  for (const def of stationDefs.values()) for (const method of def.methods) {
    if (!methodStations.has(method)) methodStations.set(method, []);
    methodStations.get(method).push(def.name);
  }
  function missingStations(methods) {
    const missing = new Set();
    for (const method of methods) {
      if (methodStations.has(method) && !bestStation(method)) missing.add(methodStations.get(method).join(_t(' 或 ')));
    }
    return [...missing];
  }
  function kitchenPlan(methods, lb, load) {
    const stages = [];
    let seconds = 0;
    for (const method of methods) {
      const node = bestStation(method, load, load && lb);
      const def = stationDefs.get(node?.id);
      const speed = Math.max(.2, D.chefSpeed(state.upgrades.chef) - lb.speedBonus - (def?.speedBonus || 0));
      seconds += D.getCookSeconds(methods.length) * speed / methods.length;
      const last = stages.at(-1);
      if (last && last.id === node?.id) last.end = Math.max(last.end, Math.round(seconds));
      else stages.push({ id: node?.id, end: Math.max((last?.end || 0) + 1, Math.round(seconds)) });
    }
    return stages;
  }
  // Refit unfinished tickets after a layout change without charging for ingredients twice.
  function refitOrders() {
    const lb = getLayoutBonuses();
    for (const seat of state.seats) {
      if (seat?.phase !== 'cooking' || !seat.methods) continue;
      seat.needsStove = !!missingStations(seat.methods).length;
      if (seat.needsStove) continue;
      const stages = kitchenPlan(seat.methods, lb, stoveLoad(seat));
      if (JSON.stringify(stages) === JSON.stringify(seat.stages)) continue;
      const duration = stages.at(-1).end;
      seat.elapsed = Math.floor(seat.elapsed / seat.cookDuration * duration);
      seat.stages = stages;
      seat.cookDuration = duration;
    }
  }
  function workStation(job) {
    if (job?.phase !== 'cooking' || !job.stages?.length) return bestStation();
    const stage = job.stages.find(x => x.end > job.elapsed) || job.stages.at(-1);
    const nodes = state.layout.filter(n => n.id === stage.id);
    return nodes.find(n => n.uid === job.stove) || nodes[0] || null;
  }
  // Estimated time to walk in and sit down, longer in a larger diner.
  const walkInSeconds = () => Math.round(3.5 + .35 * (D.FLOORS[state.floor].cols + D.FLOORS[state.floor].rows - 7));
  function getTotalVesselsInVault() {
    let n = 0;
    for (const [id, cnt] of Object.entries(state.vault)) if (cnt > 0 && D.isVessel(id)) n += cnt;
    return n;
  }
  // Vessels are building material too. Before a use that leaves fewer of them than there are tables, the player is asked.
  function mayUse(cost, go) {
    const used = Object.entries(cost || {}).reduce((n, [id, k]) => n + (D.isVessel(id) ? k : 0), 0), left = getTotalVesselsInVault() - used, tables = getLayoutBonuses().tables;
    if (!used || left >= tables) go();
    else ASK.sure({ icon: '🍽️', title: _t('器皿会不够用'), text: _t`这次会用掉 ${used} 件器皿，剩下 ${Math.max(0, left)} 件，店里有 ${tables} 张桌子。同时最多只能做 ${Math.max(0, left)} 份菜。`, yes: _t('照样使用') }).then(yes => { if (yes) go(); });
  }
  function canCookDishFromVault(dish) {
    const recipe = Object.entries(dish.materials || {});
    return recipe.length > 0 && recipe.every(([id, need]) => (state.vault[id] || 0) >= need);
  }
  // Returns true when the thrift skill saved the ingredients.
  const GATHER_TOP = 2, GATHER_BELOW = 5;   // the best tier auto-gather brings, and the portions of a dish below which it sets out
  function deductDishMaterials(dish) {
    const saved = Math.random() < thriftNow();
    if (!saved) for (const [id, need] of Object.entries(dish.materials || {})) {
      state.vault[id] = Math.max(0, (state.vault[id] || 0) - need);
    }
    // Trimmings from the kitchen go to the warehouse as leaves, which feed the factory.
    state.farmScraps = (state.farmScraps || 0) + 1;
    if (state.farmScraps >= D.FARM.scrapEvery) {
      state.farmScraps = 0;
      state.vault[D.FARM.scrap] = (state.vault[D.FARM.scrap] || 0) + 1;
      markDiscoveredItem(D.FARM.scrap);
    }
    return saved;
  }
  function getActiveMenuDishes() {
    return state.dishes.filter(d => state.menu[d.id] && state.menu[d.id].active);
  }
  function getGatherIntervalSec() {
    return Math.max(4, Math.round(12 - (state.upgrades.gatherSpeed - 1) * 1.6));
  }

  function getTableAndStoveCoords() {
    const furnMap = Object.fromEntries(D.FURNITURE.map(f => [f.id, f]));
    const tables = [];
    for (const node of state.layout) {
      const f = furnMap[node.id];
      if (!f) continue;
      if (f.cat === 'table') tables.push({ x: node.x, y: node.y });
    }
    return { tables };
  }
  const seatPopups = [], receipts = [];
  function receipt(front,text,color) {
    while (receipts.length && receipts[0].until<=Date.now()) receipts.shift();
    if (!away) receipts.push({...front, payText:text,payColor:color,until:Date.now()+1450});
  }
  function pushSeatPopup(seatIdx, text, color) {
    if (away) return;
    seatPopups.push({ seatIdx, text, color, born: Date.now() });
    if (seatPopups.length > 12) seatPopups.shift();
  }

  const portionsOf = dish => {
    const recipe = Object.entries(dish.materials || {});
    return recipe.length ? Math.min(...recipe.map(([id, n]) => Math.floor((state.vault[id] || 0) / n))) : 0;
  };
  const hasFood = (dish, cat) => Object.keys(dish.materials || {}).some(id => D.ITEMS[id]?.cat === cat);
  // The guest decides. A wish that is on the menu is ordered, one that is missing may end the visit. Food is taken only now.
  // Guests cannot see the pantry: they find out here that something is sold out, and leaving hungry costs reputation.
  function pickWeighted(list) {
    let total = 0;
    for (const d of list) total += D.dishOrderWeight(d);
    let r = Math.random() * total;
    for (const d of list) { r -= D.dishOrderWeight(d); if (r <= 0) return d; }
    return list[list.length - 1];
  }
  function takeOrder(i, dishes, lb, coords) {
    const s = state.seats[i], ready = getTotalVesselsInVault() ? dishes.filter(canCookDishFromVault) : [];
    if (!ready.length) loseOrder(dishes);
    if (!ready.length && (state.autoClose || state.closed)) return false;   // closing: nobody is blamed
    if (!ready.length) {
      pushSeatPopup(i, _t('卖完了…'), '#d9c39a'); displease(_t`😞 ${s.custName} 想点餐，但食材或器皿用完了，不满意地离开了`, s, 'none');
      return false;
    }
    const wished = s.wish ? ready.filter(d => hasFood(d, s.wish)) : ready;
    if (!wished.length && Math.random() < D.GUESTS.leave) {
      dinerLife.missed(s);
      loseOrder(dishes.filter(d => hasFood(d, s.wish)));
      const name = D.GUESTS.names[s.wish];
      pushSeatPopup(i, _t`想吃${name}…`, '#d9c39a'); displease(_t`😞 ${s.custName} 想吃${name}，但现在点不到，不满意地离开了`, s, 'none');
      return false;
    }
    if (!wished.length) slip(s, 'wish');
    const pick = wished.length ? wished : ready, sp = s.special && specialOrder(s, pick, lb), dish = sp?.dish || dinerLife.preference(s,pick) || pickWeighted(pick);
    if (sp) s.spOk = sp.ok;
    if (s.special === 'swap' && s.spOk) { const foods = swapFood(dish); s.swap = foods[Math.floor(Math.random() * foods.length)]; }   // paid in food, not in gold
    if (s.special === 'rush') s.rushLeft = D.SPECIAL_GUEST_RULE.rushSec;
    (state.market.used ||= {})[dish.id] = (state.market.used[dish.id] || 0) + 1;
    if (deductDishMaterials(dish)) pushSeatPopup(i, _t('♻️ 省下食材'), '#72cf82');
    else s.took = { ...dish.materials };
    const methods = dishMethods(dish), stages = kitchenPlan(methods, lb, stoveLoad(s));
    const stove = state.layout.find(n => n.id === stages.at(-1).id) || { x: 3, y: 1 }, table = coords.tables[i] || { x: 2 + (i % 4), y: 3 };
    Object.assign(s, {
      dishId: dish.id, dishName: dish.name, price: priceOf(dish),
      edibleStars: dish.edibleStars || 0, darkStars: dish.darkStars || 0,
      methods, stages, cookDuration: stages.at(-1).end, patienceSeconds: D.patienceSeconds(methods.length, state.upgrades.chef, state.rep) * waitLonger(),
      deliverDuration: Math.max(2, Math.round((Math.abs(table.x - stove.x) + Math.abs(table.y - stove.y)) * 0.75)),
      eatDuration: 18 + Math.floor(Math.random() * 11)
    });
    if (Math.random() < D.LINGER.chance(state.rep)) { s.linger = true; s.eatDuration = D.LINGER.eat + Math.floor(Math.random() * D.LINGER.spread); }
    return true;
  }

  // Old saves may have multiple dishes in transit. Finish those before queued orders.
  function chefJob() {
    let first = null;
    for (const seat of state.seats) {
      if (!seat || seat.needsStove || !['cooking', 'delivering'].includes(seat.phase)) continue;
      if (!first || (seat.phase === first.phase ? (seat.ticket || 0) < (first.ticket || 0)
          : seat.phase === 'delivering')) first = seat;
    }
    return first;
  }
  // ---- Staff split the work: each task belongs to one worker until it is done ----
  // Cooks are the on-duty chefs, else the boss. Carriers, cleaners and greeters are the on-duty waiters, else the boss.
  // With nobody hired the boss does one thing at a time, as before (chefJob). One cook per stove.
  const BOSS = 'boss';
  function crew() {
    const chefs = getOnDutyStaff('chef'), waiters = getOnDutyStaff('waiter');
    const boss = isOut(BOSS) ? [] : [BOSS];
    return { cooks: chefs.length ? chefs.map(e => e.uid) : boss, hands: waiters.length ? waiters.map(e => e.uid) : boss, solo: !!boss.length && !chefs.length && !waiters.length };
  }
  const nodeKey = n => n ? (n.uid ?? `${n.x},${n.y}`) : '';
  // Where each worker stands, in floor tiles, as the live view last saw it. Unseen workers count as equally near,
  // so the old order (tickets first, staff list order) still decides.
  let staffPos = {};
  // Waiters without any work, by the seconds they have had none; after a short rest they go out to the door (D.DOOR).
  let idleSec = {}, doorOpen = false, atDoor = { lure: 0, calm: 0 };
  const doorCrew = () => Object.keys(idleSec).filter(u => idleSec[u] >= D.DOOR.rest);
  // Any work calls them back at once: whoever has a task is not in the list. Those already out stay out, then the best go first.
  function planDoor(free) {
    const out = !doorOpen ? [] : free.filter(u => u !== BOSS).sort((a, b) => (idleSec[b] || 0) - (idleSec[a] || 0) || skillOf(b) - skillOf(a)).slice(0, D.DOOR.max);
    idleSec = Object.fromEntries(out.map(u => [u, idleSec[u] || 0]));
  }
  // Once a second: who stands at the door by now, and what that is worth.
  function stepDoor(live) {
    for (const u of Object.keys(idleSec)) idleSec[u]++;
    const out = doorCrew().filter(u => live ? staffAt.door?.has(u) : idleSec[u] >= D.DOOR.rest + D.DOOR.walk);
    atDoor = D.DOOR.work(out.map(skillOf), out.some(u => state.staff.find(e => String(e.uid) === u)?.perk === 'door') ? specialOf('door').times : 1);   // 迎宾小飞
  }
  const far = (uid, spot) => { const p = staffPos[uid]; return p && spot ? Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) : 0; };
  // Nearest first: of all free (task, worker) pairs, the closest pair is taken first. Equal distances keep list order.
  function matchNearest(tasks, workers, spotOf, take) {
    const pairs = [];
    tasks.forEach((task, ti) => { const spot = spotOf(task); workers.forEach((u, wi) => pairs.push([far(u, spot), ti, wi, task, u])); });
    pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const doneT = new Set(), doneW = new Set();
    for (const [, ti, wi, task, u] of pairs) {
      if (doneT.has(ti) || doneW.has(wi)) continue;
      if (take(task, u) === false) continue;
      doneT.add(ti); doneW.add(wi);
    }
    return doneW;
  }
  // The station of a cooking step: the stove already chosen for this step, else the free one nearest to the cook.
  function pickStove(s, cook, taken) {
    const stage = s.stages?.find(x => x.end > s.elapsed) || s.stages?.at(-1);
    const nodes = stage ? state.layout.filter(n => n.id === stage.id) : [];
    if (!nodes.length) return { ok: true, node: null };
    const kept = nodes.find(n => n.uid === s.stove && !taken.has(nodeKey(n)));
    if (kept) return { ok: true, node: kept };
    const free = nodes.filter(n => !taken.has(nodeKey(n))).sort((a, b) => far(cook, a) - far(cook, b));
    return { ok: !!free.length, node: free[0] || null };
  }
  const skillOf = uid => uid === BOSS ? state.upgrades.chef : (state.staff.find(e => e.uid === uid)?.skill ?? state.upgrades.chef);
  function planStaff() {
    const { cooks, hands, solo } = crew();
    if (solo) planDoor([]);
    const seats = state.seats;
    if (!state.cleaners || typeof state.cleaners !== 'object' || Array.isArray(state.cleaners)) state.cleaners = {};
    const cleaners = state.cleaners;
    for (const g of state.guests) if (g.phase === 'escort' && (solo || !hands.includes(g.escort))) { g.phase = 'waiting'; g.escort = null; }
    for (const s of seats) if (s) {
      if (s.cook && (s.phase !== 'cooking' || !cooks.includes(s.cook) || (solo && s !== chefJob()))) s.cook = null;
      if (s.carrier && (s.phase !== 'delivering' || !hands.includes(s.carrier) || (solo && s !== chefJob()))) s.carrier = null;
      if (s.greeter && (s.phase !== 'thinking' || s.greeted || !hands.includes(s.greeter))) s.greeter = null;
    }
    for (const k of Object.keys(cleaners)) if (!state.dirtyTables.includes(Number(k)) || !hands.includes(cleaners[k])) delete cleaners[k];
    const tableSpots = getTableAndStoveCoords().tables;
    if (solo) {
      const job = chefJob();
      if (job) {
        if (job.phase === 'cooking') { job.cook = BOSS; job.cookSkill = skillOf(BOSS); const { node } = pickStove(job, BOSS, new Set()); if (node) job.stove = node.uid; }
        else job.carrier = BOSS;
      }
      // The boss alone clears the dirty table nearest to where the boss stands.
      const dirty = state.dirtyTables.slice().sort((a, b) => far(BOSS, tableSpots[a]) - far(BOSS, tableSpots[b]))[0];
      if (dirty !== undefined && job?.phase !== 'delivering' && !Object.keys(cleaners).length) cleaners[dirty] = BOSS;
      return;
    }
    const byTicket = (a, b) => (a.ticket || 0) - (b.ticket || 0);
    const busy = new Set();
    seats.forEach(s => { if (s?.carrier) busy.add(s.carrier); if (s?.greeter) busy.add(s.greeter); });
    Object.values(cleaners).forEach(u => busy.add(u));
    state.guests.forEach(g => { if (g.phase === 'escort') busy.add(g.escort); });
    const free = () => hands.filter(u => !busy.has(u));
    const seatOf = s => tableSpots[seats.indexOf(s)];
    // Food that is ready goes out first, then tables are cleared, then new guests are greeted.
    // Within each kind of work the nearest free waiter takes the nearest task.
    matchNearest(seats.filter(s => s?.phase === 'delivering' && !s.carrier).sort(byTicket), free(), dishStation, (s, h) => { s.carrier = h; busy.add(h); });
    matchNearest(state.dirtyTables.filter(idx => cleaners[idx] === undefined), free(), idx => tableSpots[idx], (idx, h) => { cleaners[idx] = h; busy.add(h); });
    if (hands[0] !== BOSS) matchNearest(seats.filter(s => s?.phase === 'thinking' && !s.greeted && !s.greeter).sort((a, b) => (a.arrivedSeq || a.uid || 0) - (b.arrivedSeq || b.uid || 0)), free(), seatOf, (s, h) => { s.greeter = h; busy.add(h); });
    // Only a waiter with nothing else to do takes a guest without a table back to the head of the queue.
    if (hands[0] !== BOSS && !vacantTables().length) matchNearest(state.guests.filter(g => g.phase === 'waiting').sort((a, b) => a.uid - b.uid), free(), g => guestPos[g.uid], (g, h) => { g.phase = 'escort'; g.escort = h; g.elapsed = 0; busy.add(h); });
    planDoor(free());
    const cooking = new Set(), stoves = new Set();
    // A cook on a later step of a dish moves to the free stove of that kind nearest to the cook.
    const working = seats.filter(s => s?.cook);
    working.forEach(s => { cooking.add(s.cook); const at = workStation(s); if (at && at.uid === s.stove) stoves.add(nodeKey(at)); });
    working.forEach(s => { if (stoves.has(nodeKey(workStation(s))) && workStation(s)?.uid === s.stove) return; const { node } = pickStove(s, s.cook, stoves); if (node) { s.stove = node.uid; stoves.add(nodeKey(node)); } });
    // Each waiting order, oldest first, gets the free cook and free stove of the right kind that are nearest each other.
    for (const s of seats.filter(s => s?.phase === 'cooking' && !s.cook && !s.needsStove).sort(byTicket)) {
      let best = null;
      for (const c of cooks) {
        if (cooking.has(c)) continue;
        const { ok, node } = pickStove(s, c, stoves);
        if (!ok) break;                                  // every stove of this kind is in use: the order waits
        const d = node ? far(c, node) : 0;
        if (!best || d < best.d) best = { c, node, d };
      }
      if (!best) continue;
      s.stove = best.node?.uid;
      s.cook = best.c; s.cookSkill = skillOf(best.c); s.safeDark = state.staff.find(e => e.uid === best.c)?.perk === 'safe'; s.cookWait = 0; cooking.add(best.c); if (best.node) stoves.add(nodeKey(best.node));
    }
  }
  // What the boss is doing now: the one job of a boss alone, else the task given to the boss.
  function bossJob() {
    if (crew().solo) return chefJob();
    return state.seats.find(s => s?.carrier === BOSS) || state.seats.find(s => s?.cook === BOSS) || null;
  }
  // A finished dish waits on the stove that cooked it.
  const dishStation = s => { const id = s?.stages?.at(-1)?.id; return state.layout.find(n => n.id === id && n.uid === s.stove) || state.layout.find(n => n.id === id) || bestStation(); };
  // Tasks for the hired staff, read by the live view every frame.
  function staffTasks() {
    const t = {};
    state.seats.forEach((s, i) => {
      if (!s) return;
      if (s.cook && s.cook !== BOSS) t[s.cook] = { kind: 'cook', seat: i, station: workStation(s) };
      if (s.carrier && s.carrier !== BOSS) t[s.carrier] = { kind: 'deliver', seat: i, station: dishStation(s) };
      if (s.greeter && s.greeter !== BOSS) t[s.greeter] = { kind: 'greet', seat: i };
    });
    for (const [idx, u] of Object.entries(state.cleaners || {})) if (u !== BOSS) t[u] = { kind: 'clean', table: Number(idx) };
    for (const g of state.guests) if (g.phase === 'escort') t[g.escort] = { kind: 'escort', guest: g.uid };
    doorCrew().forEach((u, place) => { t[u] ||= { kind: 'door', place, skill: skillOf(u) }; });
    return t;
  }
  let staffAt = { cook: new Set(), clean: new Set(), door: new Set() };
  const staffFrame = at => { staffAt = at; if (at.pos) staffPos = at.pos; if (at.guests) guestPos = at.guests; };
  let chefStation = null, chefReady = false, bossAtCounterReady = false, cleanerAtTable = -1, lastKitchenFrame = -Infinity;
  const mealStars = x => x.isDark ? Math.max(x.edibleStars || 0, x.darkStars || 0) : x.edibleStars || 0;
  function serveDish(seat) {
    if (seat?.phase !== 'delivering' || !seat.carrier) return;
    const byBoss = seat.carrier === BOSS;
    seat.phase = 'eating';
    seat.elapsed = 0;
    seat.carrier = null;
    const baseExp = D.getExpectedChefSkill(state.rep);
    // Now and then a guest is pickier.
    const expected = Math.max(1, baseExp + (!firstDay() && Math.random() < 0.35 ? 1 : 0));
    const weak = (seat.cookSkill ?? getActiveChefSkill()) < expected, plain = mealStars(seat) < D.FAME.expect(state.rep) - .25;
    if (weak) { seat.unhappy = true; slip(seat, 'taste'); }
    // Cooking or stars below what the guest expects make a sick face; only weak cooking is a slip (the stars count in the rating by themselves).
    // Good food after a slip of the service gets a plain face.
    seat.tasteResult = weak || plain ? 'broken' : seat.unhappy || seat.slips?.length ? 'meh' : 'love';
    if (byBoss) { chefReady = false; state.returnTrip = 1; }
  }
  function kitchenFrame(atStove, stove, bossAtCounter = false, cleanIdx = -1) {
    chefStation = stove;
    lastKitchenFrame = performance.now();
    chefReady = atStove;
    bossAtCounterReady = !!bossAtCounter;
    cleanerAtTable = cleanIdx;
    if (atStove) state.returnTrip = 0;
  }

  // ---- Staff Clock, Shifts, Payroll & Role Division ----
  function getShiftInfo(nowMs = Date.now()) {
    const totalMin = Math.floor(nowMs / 60000);
    const dayIdx = Math.floor(totalMin / 60);
    const minInHour = totalMin % 60;
    const shift = minInHour < 30 ? 'morning' : 'evening';
    const leftMin = shift === 'morning' ? 30 - minInHour : 60 - minInHour;
    return { totalMin, dayIdx, minInHour, shift, leftMin };
  }
  // Someone who is out shopping is not at work in the diner.
  const isOut = uid => !!state.errand?.out && state.errand.who === uid;
  const getOnDutyStaff = role => (state.staff || []).filter(e => e.role === role && e.onDuty && !isOut(e.uid));
  // Special staff (D.SPECIAL_STAFF): each carries one field, perk, and the game reads it at the one place its number is made. One of a kind at most, so nothing adds up.
  const specialOf = id => D.SPECIAL_STAFF.find(k => k.id === id);
  const perkOn = id => (state.staff || []).some(e => e.perk === id && e.onDuty && !isOut(e.uid));
  const buyMul = () => perkOn('buy') ? specialOf('buy').cut : 1;
  const thriftNow = () => D.thriftChance(state.upgrades.thrift, perkOn('thrift') ? specialOf('thrift').add : 0);
  const awayRate = () => (state.staff || []).some(e => e.perk === 'away' && (e.shiftMorning || e.shiftEvening)) ? D.AWAY.keen : D.AWAY.rate;
  // ---- The diner's books: what it takes in and spends, and its reputation, for the last hour and for today ----
  // The last hour is kept by the minute as [minute, in, food, pay, fines]. `big` is what is bought once (floors, upgrades, furniture, hiring):
  // it counts for today only and never against the profit. Exploring, traders on the road and the factory are not the diner's.
  // books.fame is kept the same way: [minute, gained, then lost by reason: waiting, nothing to eat, dish not good enough, food poisoning].
  // While the hours away are run, everything goes to the hour it happened in.
  // A fame minute is [minute, gained, 4 lost points, 4 times a loss happened (one event = 1), 4 lost points that have no count].
  // Minutes saved before the counts existed (shorter than FAME_WIDTH) keep their points as "no count" so the card never invents a number.
  function tidyBook(b, width) {
    const sum = v => Math.max(0, Math.round(Number(v)) || 0), min = Array.isArray(b?.min) ? b.min.filter(x => Array.isArray(x) && x[0] > 0).slice(-60) : [];
    return { since: sum(b?.since), day: String(b?.day || ''), today: BOOK_KEYS.map((_, i) => sum(b?.today?.[i])), min: min.map(x => {
      const row = Array.from({ length: width }, (_, i) => sum(x[i]));
      if (width !== FAME_WIDTH) return row;
      if (x.length >= FAME_WIDTH) return row;
      return [...row.slice(0, 6), 0, 0, 0, 0, ...row.slice(2, 6)];
    }) };
  }
  function tidyBooks(b) { return { ...tidyBook(b, 5), fame: tidyBook(b?.fame, FAME_WIDTH) }; }   // a function, not a const: loading a save needs it early
  function openBook(b) {
    const now = Math.floor(dinerNow() / 60000), day = todayKey(dinerNow());
    if (!b.since || b.since > now) { b.since = now; b.min = []; }      // a clock set back starts a new hour
    if (b.day !== day) { b.day = day; b.today = b.today.map(() => 0); }
    b.min = b.min.filter(x => x[0] > now - 60 && x[0] <= now);
    return { b, now, mins: Math.min(60, now - b.since + 1), hour: i => b.min.reduce((n, x) => n + x[i + 1], 0) };
  }
  function enter(b, k, n, width) {
    const { now } = openBook(b);
    b.today[k] += n;
    if (k + 1 >= width) return;
    if (b.min.at(-1)?.[0] !== now) b.min.push([now, ...Array(width - 1).fill(0)]);
    b.min.at(-1)[k + 1] += n;
  }
  function book(kind, gold) { if (gold > 0) enter(state.books, BOOK_KEYS.indexOf(kind), gold, 5); }
  // Every change of the reputation goes through here: up, or down for a reason of FAME_KEYS. Never below zero, never raised above D.FAME.top
  // (a save that is above keeps what it has). Returns the points really moved. A loss is one counted event unless `silent` (rateGuest() counts itself).
  function moveFame(kind, n, silent) {
    n = kind === 'up' ? Math.min(n, D.FAME.top - state.rep) : Math.min(n, state.rep);
    if (!(n > 0)) return 0;
    state.rep += kind === 'up' ? n : -n;
    enter(state.books.fame, FAME_KEYS.indexOf(kind), n, FAME_WIDTH);
    if (kind !== 'up' && !silent) countFame(kind);
    return n;
  }
  // Fame won or lost in a knife duel (duel.js), never below the floor nor raised above the top. The rows by reason are about guests; today's sum of the duels stands beside them (RIFT_DUEL.netToday). Returns the points really moved.
  // It is outside today's allowance: afterwards the rating (rateGuest) brings lost points back and takes won ones off again.
  function stakeFame(n) {
    const moved = Math.min(Math.max(n, Math.min(0, D.FAME.floor - state.rep)), Math.max(0, D.FAME.top - state.rep));
    if (moved) { state.rep += moved; pushEvent(moved > 0 ? _t`🔪 踢馆赢了，名声 +${moved}` : _t`🔪 踢馆输了，名声 −${-moved}`); }
    return moved;
  }
  // One event for a reason of a loss, also when it took no point (then the minute is opened with nothing in it).
  function countFame(kind) { const k = FAME_KEYS.indexOf(kind); if (k > 0) { enter(state.books.fame, k, 0, FAME_WIDTH); state.books.fame.min.at(-1)[5 + k]++; } }
  // { mins: minutes covered, up to 60; hour and today: { in, food, pay, fine, out, net }; big: spent once today }
  function readBooks() {
    const { b, mins, hour } = openBook(state.books), sums = a => { const out = a[1] + a[2] + a[3]; return { in: a[0], food: a[1], pay: a[2], fine: a[3], out, net: a[0] - out }; };
    return { mins, hour: sums([0, 1, 2, 3].map(hour)), today: sums(b.today), big: b.today[4] };
  }
  // { mins; hour and today: { up, wait, none, poor, ill, down, net } }
  function readFame() {
    const { b, mins, hour } = openBook(state.books.fame), sums = a => { const [up, wait, none, poor, ill] = a, down = wait + none + poor + ill; return { up, wait, none, poor, ill, down, net: up - down }; };
    // times: how often each reason took points in the hour; null where some of the hour's points come from before the counts were kept
    const times = {}; FAME_KEYS.forEach((k, i) => { if (i) times[k] = hour(8 + i) ? null : hour(4 + i); });
    return { mins, hour: { ...sums(FAME_KEYS.map((_, i) => hour(i))), times }, today: sums(b.today) };
  }

  function getActiveChefSkill() {
    const chefs = getOnDutyStaff('chef');
    return chefs.length ? Math.max(...chefs.map(c => c.skill)) : state.upgrades.chef;
  }
  const hasFullStaff = () => getOnDutyStaff('chef').length > 0 && getOnDutyStaff('waiter').length > 0;

  // During long hours away the diner earns at a slower pace, and the pay follows.
  function settleEmployeeWage(emp) {
    const wage = awayLong ? Math.ceil(emp.wage * awayRate()) : emp.wage;
    if (state.gold >= wage) {
      state.gold -= wage; book('pay', wage);
      emp.unpaidDebt = false;
      emp.loyalty = Math.min(100, emp.loyalty + 1);
      pushEvent(_t`🧾 已为「${emp.name}」结算日薪 ${wage} 金币`);
    } else {
      const kept = Date.now() < (state.payGrace || 0);
      if (!kept) emp.loyalty = Math.max(0, emp.loyalty - 30);
      emp.unpaidDebt = true;
      if (away) awayStaff.owed.add(emp.name);
      pushEvent(kept ? _t`⚠️ 拖欠「${emp.name}」日薪 ${wage} 金币！涨薪首日不扣忠诚` : _t`⚠️ 拖欠「${emp.name}」日薪 ${wage} 金币！忠诚 -30（余 ${emp.loyalty}）`);
    }
  }

  // Who left or went unpaid while the player was gone. Shown on the settlement card.
  let awayStaff = { left: [], owed: new Set() }, awayShopped = 0;
  // While the hours away are run, the market and the free gathering go by the hour being run, not by the hour of the return.
  let clockAt = 0;
  let awayLong = false;   // past the grace: slower pace, slower wear
  const dinerNow = () => clockAt || Date.now();
  function staffQuits(idx, text) {
    state.staff.splice(idx, 1);
    if (away) awayStaff.left.push(text);
    pushEvent(text);
  }
  function stepStaffMinutes(nowMs = Date.now()) {
    const curMin = Math.floor(nowMs / 60000);
    if (!state.lastStaffMin || state.lastStaffMin > curMin) { state.lastStaffMin = curMin; return; }
    const maxStep = D.AWAY.maxHours * 60;
    const fromMin = Math.max(state.lastStaffMin, curMin - maxStep);
    for (let m = fromMin + 1; m <= curMin; m++) {
      farmMinute(m);
      const dayIdx = Math.floor(m / 60), minInHour = m % 60, shift = minInHour < 30 ? 'morning' : 'evening';
      for (let idx = state.staff.length - 1; idx >= 0; idx--) {
        const emp = state.staff[idx];
        const wantsDuty = (shift === 'morning' && emp.shiftMorning) || (shift === 'evening' && emp.shiftEvening);
        if (emp.shiftMorning && emp.shiftEvening && emp.onDuty && Math.floor(emp.lastPaidDay ?? -1) !== dayIdx) {
          if (emp.lastPaidDay !== undefined && emp.lastPaidDay !== dayIdx - .5) settleEmployeeWage(emp);   // .5: that hour was paid when its morning shift ended
          emp.lastPaidDay = dayIdx;
          if (emp.loyalty <= 0) { staffQuits(idx, _t`🚪 ${emp.name} 因欠薪忠诚归零，已离职！`); continue; }
        }
        if (emp.onDuty && !wantsDuty) {
          emp.onDuty = false;
          emp.overworkCheer = 0;
          emp.restStartMin = m;
          emp.restNeedMin = 15 + Math.floor(Math.random() * 16);
          if (Math.floor(emp.lastPaidDay ?? -1) !== dayIdx) {
            emp.lastPaidDay = dayIdx + (minInHour ? .5 : 0);
            settleEmployeeWage(emp);
            if (emp.loyalty <= 0) { staffQuits(idx, _t`🚪 ${emp.name} 因欠薪忠诚归零，已离职！`); continue; }
          }
          emp.leavingCounterUntil = Date.now() + 3500;
        } else if (!emp.onDuty && wantsDuty) {
          if (emp.restStartMin !== null && (m - emp.restStartMin) >= (emp.restNeedMin || 20)) {
            emp.stamina = 100; emp.mood = 100;
          }
          if (emp.unpaidDebt) emp.mood = Math.floor(emp.mood / 2);
          emp.onDuty = true;
          emp.overworkCheer = 0;
          emp.restStartMin = null;
        } else if (!emp.onDuty) {
          emp.overworkCheer = 0;
          if (emp.restStartMin !== null && (m - emp.restStartMin) >= (emp.restNeedMin || 20) && (emp.stamina < 100 || emp.mood < 100)) {
            emp.stamina = 100; emp.mood = 100;
          }
        }
        if (emp.onDuty && !(emp.perk === 'night' && shift === 'evening') && (!awayLong || m % D.AWAY.wear === 0)) {   // 夜班鬼手 never tires on the evening shift
          if (emp.stamina > 0) emp.stamina = Math.max(0, emp.stamina - 1);
          else if (emp.mood > 0) {
            // Guest cheers can only slow mood loss when stamina is empty, never stop or reverse it.
            const relief = Math.min(D.DARK.overworkCheerCap, emp.overworkCheer || 0);
            emp.mood = Math.max(0, emp.mood - (5 - relief));
          } else emp.loyalty = Math.max(0, emp.loyalty - 1);
          emp.overworkCheer = 0;
          if (emp.loyalty <= 0) staffQuits(idx, _t`🚪 ${emp.name} 过劳且心情耗尽，忠诚归零已离职！`);
        }
      }
    }
    state.lastStaffMin = curMin;
  }

  const SLIPS = { seat: _t('等位太久'), food: _t('上菜太慢'), bill: _t('结账太慢'), taste: _t('菜不好吃'), wish: _t('没有想吃的菜') };
  const SLIP_WHY = { seat: 'wait', food: 'wait', bill: 'wait', taste: 'poor', wish: 'none' };   // the reason it gets in the books of the reputation
  const pickGuestSprite = (isDark, uid) => isDark ? 4 : [1, 2, 3, 14][Math.abs(uid || 0) % 4];
  // Diner life. Only read the ledger at a decision, never on a timer.
  const dinerLife = (() => {
    const people = [1, 2, 3, 14];
    const signatures = {
      1: [_t('老矿工'), 'meat', _t('老板，我下工了。'), _t('工帽里夹了张纸条。')],
      2: [_t('粉发姑娘'), 'sea', _t('我给你留了张明信片。'), _t('今天从海边绕了点路。')],
      3: [_t('白机器人'), 'plant', _t('用餐日志，手写副本。'), _t('这封信没用自动填字。')],
      14: [_t('披肩奶奶'), 'plant', _t('孩子，听我唠叨两句。'), _t('写完家书，还有半页纸。')]
    };
    const hour = () => Math.floor(dinerNow() / 3600000);
    const ledger = () => state.streetLife ||= { guests: {}, trade: {}, recent: [], sent: {} };
    const visitor = id => ledger().guests[id] ||= { meals: [], misses: {}, pulls: 0 };
    const current = (x, age) => x && hour() >= x.day && hour() - x.day < age;
    // Variants advance only when a player can see them. Independent cursors survive reload.
    const bank = window.RIFT_LIFE_LINES || {};
    function line(id,slot,kind='word',args=[]) {
      const rows=bank[id+'.'+slot] || bank['*.'+slot];
      if (!rows) return '';
      const seq=ledger().sequence ||= {}, key=id+'/'+kind+'/'+slot;
      const i=seq[key] || 0;
      seq[key]=(i+1)%rows.length;
      return rows[i].replace(/\{(\d+)\}/g,(_,n)=>args[n]??'');
    }
    // Keep tap dialogue independent. Each story supplies its own context and ending.
    function storyParts(id,slot,args) {
      const ending=bank[id+'.'+slot+'End'] ? slot+'End' : slot.replace(/^again_/,'')+'End';
      return [line(id,slot+'Fact','fact',args),line(id,ending,'letter',args)];
    }
    const mailHour=3600000;
    const routineMail=new Set(['try','smooth','rise','saving','streak','breadth','switch','stock','favorite','slow','rest','recover']);
    function write(from,author,topic,subject,lines,names=[]) {
      const l=ledger(), day=hour(), key=from+'/'+topic;
      const now=Date.now();
      if (away || day!==Math.floor(now/mailHour) || !window.RIFT_SOCIAL?.postLocal) return false;
      // A rolling gap across all diner senders. Older saves kept only the game day.
      if(l.lastMailAt==null){
        const old=state.social?.mail?.find(m=>m.kind==='diner' && m.at<=now);
        const prior=l.recent.at(-1);
        l.lastMailAt=prior && current(prior,2) && (!old || Math.floor(old.at/mailHour)<prior.day)
          ? Math.min(now,(prior.day+1)*mailHour-1) : old?.at || 0;
      }
      if(l.lastMailAt>0 && l.lastMailAt<=now && now-l.lastMailAt<mailHour)return false;
      l.recent=l.recent.filter(x=>current(x,12));
      if(l.recent.some(x=>x.key===key || (x.topic===topic && current(x,topic==='smooth'?5:2)) ||
        (routineMail.has(topic) && routineMail.has(x.topic) && now-(x.at??x.day*mailHour)<4*mailHour)))return false;
      const count=l.sent[from]||0;
      const title=bank[from+'.'+topic+'Title'] ? line(from,topic+'Title','subject') : bank['*.'+topic] ? line('*',topic,'subject') : subject;
      const details=typeof lines==='function'?lines():lines;
      const body=details.filter(Boolean).join('\n');
      if (!body || !window.RIFT_SOCIAL.postLocal(author+' · '+title,body,names)) return false;
      l.lastMailAt=now;
      l.recent.push({day,at:now,from,key,topic}); l.sent[from]=count+1;
      return true;
    }
    function thought(id,topic,text) {
      const p=visitor(id);
      if (away || p.spoke===hour() || current(p.thought,1)) return;
      if (p.heard?.[topic]!=null && hour()-p.heard[topic]<3) return;
      p.thought={topic,text,day:hour()};
    }
    function note(id,topic,title,text,spoken,names) {
      thought(id,topic,spoken);
      return write(id,signatures[id][0],topic,title,text,names);
    }
    // One-off links from completed quests. People know only what was passed along.
    function relay(id,d,day) {
      const done=state.quests?.done;
      if (!done || away || !window.RIFT_LIFE_LINES) return;
      const l=ledger(), links=l.links ||= {};
      if (id===2 && !links.sea && done.includes('sea') && hasFood(d,'sea')) {
        if (write(5,_t('草帽爷爷'),'sea','',()=>[line(5,'sea','letter',[d.name]),line(5,'seaThanks','letter')],[d.name])) {
          links.sea=true; thought(5,'word','');
        }
      }
      if (!done.includes('blank') || links.flight || links.lastCheck===day) return;
      links.lastCheck=day;
      if (links.mapDay!=null) {
        if (day>links.mapDay && write(8,_t('飞行员'),'route','',()=>[line(8,'route','letter'),line(8,'routeEnd','letter')])) {
          links.flight=true; thought(8,'word','');
        }
      } else {
        const mentions=people.filter(k=>current(l.guests[k]?.mention,6));
        if (mentions.length>=2 && write(17,_t('地图机器人'),'route','',()=>[line(17,'route','letter',mentions.slice(0,2).map(k=>signatures[k][0])),line(17,'routeSend','letter')])) {
          links.mapDay=day; thought(17,'word','');
        }
      }
    }
    // A wish counts only when a real diner leaves for this reason, never when service closes.
    function missed(s) {
      if (s.special || !people.includes(s.spriteId) || !D.GUESTS.wishes.includes(s.wish)) return;
      const p = visitor(s.spriteId), cat = s.wish, name = D.GUESTS.names[cat];
      if(cat===signatures[s.spriteId][1] && state.quests?.done?.includes("blank")) vote(p,hour(),false);
      const old = p.misses[cat];
      const days=(old?.days||[]).filter(d=>d>hour()-8 && d<hour());
      const m = p.misses[cat] = { n: current(old, 6) ? old.n + 1 : 1, day: hour(), days:[...days,hour()] };
      if (m.n < 2) return;
      p.pulls = Math.max(-2, (current(p,8) ? p.pulls : 0) - 1);
      p.day = hour();
      if (!old?.told || !current(old, 6)) {
        m.told = note(s.spriteId, 'miss', _t('没点到的那道菜'),
          ()=>[m.days.length>1 ? line(s.spriteId,'days','fact',[m.days.length,name]) : m.n>2 ? line(s.spriteId,'longMiss','fact',[name]) : _t`我有 ${m.n} 回想吃点${name}，最后都空着肚子走了。`,
           _t('再有这类菜时，我想回来试试。')],
          _t('今天还有我上回没点到的菜吗？'));
      } else m.told = true;
    }
    // One vote per business day. A fulfilled preference supersedes an earlier miss.
    function vote(p,day,ok) {
      p.days=(p.days||[]).filter(x=>current(x,5));
      if(p.days[0]?.day!==day)p.days.unshift({day,ok});
      else if(ok)p.days[0].ok=true;
    }
    // A promise survives menu changes, but only a real, satisfactory meal fulfils it.
    function purpose(id,p,d,day,name) {
      const done=state.quests?.done;
      if(away || !bank['*.knocks'] || !done)return;
      const plan=p.plan;
      if(current(plan,7)) {
        if(day===plan.day || plan.id!==d.id || p.meals[0].slow)return;
        const topic=plan.end, slot=(plan.again?'again_':'')+topic;
        plan.tried=day;
        if(!write(id,signatures[id][0],topic,'',()=>storyParts(id,slot,[plan.first,name,p.meals[0].price,5*p.meals[0].price]),[plan.first,name]))return;
        delete p.plan;
        thought(id,slot,'');
        if(topic==='oil')visitor(3).finished='draft';
        else if(topic!=='ink' && topic!=='table')p.finished=plan.start;
        if(topic==='shiftBell')p.crew={day,id:d.id};
        if(topic==='coast'){
          const grandpa=visitor(5);
          grandpa.thought={day,topic:'shore',text:''};
        }
        if(topic==='ink')visitor(14).plan={day,id:d.id,first:name,again:plan.again,end:'table'};
        if(topic==='table')visitor(3).plan={day,id:d.id,first:name,again:plan.again,end:'oil'};
        return;
      }
      if(current(p.promise,14) || !state.menu[d.id]?.active || p.meals[0].slow)return;
      let topic,end,target=d;
      if(id===1 && hasFood(d,'meat') && p.days?.filter(x=>current(x,5)&&x.ok).length>=3){
        topic='knocks';end='shiftBell';
      }else if(id===2 && done.includes('sea') && hasFood(d,'sea')){
        const alternatives=state.dishes.filter(x=>x.id!==d.id && state.menu[x.id]?.active && hasFood(x,'sea'));
        target=alternatives.find(x=>!p.meals.some(m=>m.id===x.id))||alternatives[0];
        if(!target)return;
        topic='sketch';end='coast';
      }else if(id===3 && done.includes('penman') && hasFood(d,'plant') && !current(visitor(14).plan,7)){
        topic='draft';end='ink';
      }else if(id===14 && done.includes('penman') && !hasFood(d,'plant') && !current(visitor(3).plan,7)){
        target=state.dishes.filter(x=>x.id!==d.id && state.menu[x.id]?.active && priceOf(x)<=p.meals[0].price)
          .sort((a,b)=>priceOf(a)-priceOf(b))[0];
        if(!target)return;
        topic='supper';end='portions';
      }else return;
      const again=p.finished===topic, slot=(again?'again_':'')+topic;
      if(write(id,signatures[id][0],topic,'',()=>storyParts(id,slot,[name,target.name,priceOf(target)]),[name,target.name])){
        p.promise={day};p.plan={day,id:target.id,first:name,start:topic,end,again};
        thought(id,slot,'');
      }
    }
    function circle(id,p,d,day,name) {
      if(away || !bank['*.invite'] || !state.quests?.done?.includes('blank'))return;
      const other=({1:2,2:1,3:14,14:3})[id];
      const friend=visitor(other);
      const slip=p.invite;
      if(current(slip,7) && day>slip.day && !slip.detour && !state.menu[slip.id]?.active && slip.id!==d.id) {
        const off=state.dishes.find(x=>x.id===slip.id);
        if(off && write(id,signatures[id][0],'detour','',()=>[line(id,'detourFact','fact',[off.name,name,signatures[other][0]])],[off.name,name])) {
          slip.detour=d.id;
          thought(id,'detour','');
          return;
        }
      }
      if(current(slip,7) && day>slip.day && slip.id===d.id) {
        delete p.invite;
        friend.echo={day,id:d.id,by:id};
        const alt=slip.detour && state.dishes.find(x=>x.id===slip.detour);
        const topic=alt?'retry':'sample';
        thought(id,topic,'');
        write(id,signatures[id][0],topic,'',()=>[line(id,topic+'Fact','fact',[signatures[other][0],name,alt?.name])],alt?[name,alt.name]:[name]);
        return;
      }
      if(current(p.echo,6) && day>p.echo.day && p.echo.id===d.id) {
        if(write(id,signatures[id][0],'echo','',()=>[line(id,'echoFact','fact',[signatures[other][0],name])],[name])) {
          delete p.echo; thought(id,'echo','');
        }
        return;
      }
      const cat=signatures[id][1];
      if(!hasFood(d,cat))return;
      vote(p,day,true);
      if(current(p.plan,7) || current(friend.plan,7))return;
      if(p.days.filter(x=>x.ok).length<3)return;
      if(!current(friend.invite,7) && !current(friend.tip,6) && !current(p.echo,6) &&
          !current(p.invite,7) && !current(friend.echo,6) && !current(p.sentInvite,12) &&
          write(id,signatures[id][0],'invite','',()=>[line(id,'inviteFact','fact',[name,signatures[other][0]])],[name])) {
        friend.invite={day,by:id,id:d.id}; p.sentInvite={day}; thought(id,'invite','');
      }
    }
    function paid(g, result) {
      const id = g.spriteId;
      if (g.special || !people.includes(id)) return;
      const d = state.dishes.find(x => x.id === g.dishId);
      if (!d) return;
      const p = visitor(id), day = hour(), bad = result === 'ill' || g.tasteResult === 'broken';
      const name = g.dishName || d.name, amount = g.price;
      const prev = p.meals.find(x => x.id === d.id && current(x, 10));
      const happy = !bad && (result === 'good' || g.tasteResult === 'love');
      const same = p.meals.filter(x => x.id === d.id && x.happy && current(x, 10));
      const addressed = Object.keys(p.misses).find(k => current(p.misses[k], 8) && hasFood(d,k));
      const last = p.meals[0];
      const slow = g.slips?.includes('food') || result==='food';
      p.meals = [{id:d.id,day,happy,bad,slow,price:amount},...p.meals].slice(0,6);
      const delta=bad || slow ? -1 : happy ? 1 : 0;
      p.pulls = Math.max(-2,Math.min(2,(current(p,8)?p.pulls:0)+delta));
      p.day=day;
      const sign=()=>line(id,'receipt','fact',[name,amount]) || _t`今天点了「${name}」，花了 ${amount} 金。`;
      const report=(topic,extra)=>note(id,topic,'',()=>[extra ? sign() : line(id,topic+'Fact','fact',[name]),extra?.(),extra && line(id,topic+'End','letter')],'',[name]);
      if (bad) {
        if (last?.bad && current(last,4)) report('rest');
        else thought(id,'rest',_t('上次那份不太合胃口，今天换一道吧。'));
        return;
      }
      if (happy) { relay(id,d,day); purpose(id,p,d,day,name); circle(id,p,d,day,name); }
      if (addressed) {
        const m = p.misses[addressed];
        delete p.misses[addressed];
        if (m.n >= 2) {
          const food = D.GUESTS.names[addressed];
          note(id,'back',_t('这次吃上了'), ()=>[
            m.told && _t('我写信提过的那件事，有下文了。'),
            m.days?.length>1 ? line(id,'afterDays','fact',[m.days.length,food]) : m.n>2 ? line(id,'longBack','fact',[food]) : _t`还记得我没点到的${food}吗？前头扑空了 ${m.n} 回，今天总算没白跑。`,sign(),
            happy && _t('能把它留在菜单上吗？')],
            _t('上回空着肚子走的，这次吃上了。'),[name]);
          return;
        }
      }
      if (p.tip && current(p.tip, 6) && p.tip.id === d.id) {
        const fromRobot = p.tip.by === 3;
        delete p.tip;
        note(id,'tip',_t('有人推荐了这道菜'),()=>[
          line(id,fromRobot?'fromRobot':'fromGranny','letter'),sign(),
          happy && _t('现在轮到我写信夸它了。')],
          _t('原来这就是信里说的那道菜。'),[name]);
        return;
      }
      if (slow) {
        if (last?.slow && current(last,4)) report('slow');
        else thought(id,'slow','');
        return;
      }
      if (!happy) return;
      const recent = p.meals.filter(x=>current(x,6));
      const labels = new Map(state.dishes.map(x=>[x.id,x.name]));
      const variety = [...new Set(recent.filter(x=>x.happy && labels.has(x.id)).map(x=>x.id))];
      const streak = recent.findIndex(x=>!x.happy || x.id!==d.id);
      const run = streak<0 ? recent.length : streak;
      const old = p.star && labels.get(p.star);
      if (last?.slow && current(last,4) && !g.slips?.length) report('smooth');
      else if (prev?.bad) report('recover');
      else if (prev && prev.price!==amount) {
        report(prev.price>amount?'saving':'rise',()=>line(id,'previous','fact',[prev.price]));
      } else if (old && p.star!==d.id && same.length>=2 && recent.filter(x=>x.id===p.star).length<2) {
        if(note(id,'switch','',()=>[line(id,'instead','fact',[old,name]),line(id,'switchEnd','letter',[name])],'',[old,name]))p.star=d.id;
      } else if (run>=4 && p.star===d.id) {
        note(id,'streak','',()=>[line(id,'run','fact',[run,name]),line(id,'streakEnd','letter')],'',[name]);
      } else if (variety.length>=3 && !prev && recent.some(x=>x.day<day)) {
        const trio=variety.slice(0,3).map(k=>labels.get(k));
        note(id,'breadth','',()=>[line(id,'several','fact',trio),line(id,'breadthEnd','letter')],'',trio);
      } else if (same.length>=2 && same.some(x=>x.day!==day)) {
        const other=id===3?14:id===14?3:0;
        const share=other && state.quests?.done?.includes('penman') && !current(visitor(other).tip,6);
        const posted=note(id,'favorite',_t('老样子'),()=>[
          same.length>=4 ? line(id,'usual','fact',[name]) : line(id,'like','fact',[name,same.length+1]),
          !share && line(id,'favoriteEnd','letter'),share && line(id,id===3?'shareRobot':'shareGranny','letter')],
          _t('今天还点老样子。'),[name]);
        if(posted) { p.star=d.id; p.mention={day}; }
        if(posted && share) visitor(other).tip={id:d.id,by:id,day};
      } else if (last && last.id!==d.id && current(last,4) && !prev) {
        const prior=state.dishes.find(x=>x.id===last.id);
        if (prior) note(id,'try','',()=>[line(id,'tryFact','letter',[prior.name,name])],'',[name,prior.name]);
      }
    }
    function arrival(original, roll) {
      const list = state.streetLife?.guests;
      if (!list || !people.includes(original)) return original;
      const weights = people.map(id => {
        const p=list[id], tip=p?.tip;
        const interested=current(tip,6) && state.menu[tip.id]?.active;
        const ready=p && Object.keys(p.misses).some(k => p.misses[k].n>=2 && current(p.misses[k],8) &&
          state.dishes.some(d=>state.menu[d.id]?.active && hasFood(d,k)));
        const known = p?.meals.find(m => m.happy && current(m,8) && state.menu[m.id]?.active);
        const dish = known && state.dishes.find(d => d.id===known.id);
        const priceChange = dish ? Math.sign(known.price-priceOf(dish)) * (id===1 ? .32 : .12) : 0;
        const loyalty=(p?.days||[]).filter(x=>current(x,5)).reduce((n,x)=>n+(x.ok ? .18:-.09),0);
        const call=current(p?.invite,7) && hour()>p.invite.day && state.menu[p.invite.id]?.active;
        const returnTrip=current(p?.plan,7) && p.plan.tried!==hour() && hour()>p.plan.day && state.menu[p.plan.id]?.active;
        const crew=current(p?.crew,3) && hour()>p.crew.day && state.menu[p.crew.id]?.active;
        return Math.max(.15,1+(crew ? .8:0)+(returnTrip ? .65:0)+loyalty+(call ? .9:0)+priceChange+(current(p,8)?p.pulls*.22:0)+(interested ? .8 : 0)+(ready ? .65 : 0));
      });
      if (weights.every(w=>w===weights[0])) return original;
      let at=(roll??Math.random())*weights.reduce((a,b)=>a+b,0);
      return people.find((_,i)=>(at-=weights[i])<0) || original;
    }
    function wish(id, randomCat) {
      const p=state.streetLife?.guests[id];
      const pending=p && Object.keys(p.misses).find(k=>p.misses[k].n>=2 && current(p.misses[k],8));
      return pending || (signatures[id] && Math.random()<.45 ? signatures[id][1] : randomCat);
    }
    function preference(s,dishes) {
      if (s.special || s.isDark) return null;
      const p=state.streetLife?.guests[s.spriteId];
      if (!p) return null;
      if(current(p.plan,7) && p.plan.tried!==hour() && hour()>p.plan.day && !p.meals.some(m=>m.id===p.plan.id && m.bad && current(m,3))){
        const target=dishes.find(d=>d.id===p.plan.id);
        if(target)return target;
      }
      const a=p.meals.find(m=>current(m,8) && m.happy && dishes.some(d=>d.id===m.id));
      const cue=current(p.invite,7) && hour()>p.invite.day && dishes.some(d=>d.id===p.invite.id) ? p.invite : current(p.tip,6) ? p.tip : a;
      if (!cue || p.meals.some(m=>m.id===cue.id && m.bad && current(m,3))) return null;
      return Math.random() < (cue!==a ? .8 : .48) ? dishes.find(d=>d.id===cue.id) : null;
    }
    function word(id) {
      const p=state.streetLife?.guests[id];
      if (!current(p?.thought,2)) return '';
      const text=(p.thought.topic && line(id,p.thought.topic)) || p.thought.text;
      p.spoke=hour();
      (p.heard ||= {})[p.thought.topic]=p.spoke;
      delete p.thought;
      return text;
    }
    // Sales from the last four encounters, per merchant. Reserve at most one eligible slot.
    function pack(type,pool) {
      const l=ledger(), h=l.trade[type.id] ||= [];
      const scores = new Map();
      for (const trip of h) for (const [id,n] of Object.entries(trip)) {
        if(!pool.includes(id))continue;
        const x=scores.get(id)||{id,n:0,times:0}; x.n+=n; x.times++; scores.set(id,x);
      }
      let best=[...scores.values()].filter(x=>x.times>=2).sort((a,b)=>b.times-a.times||b.n-a.n)[0];
      // Only compete for legal stock. A confirmed local regular keeps priority.
      if(!best) {
        const bids=[];
        for(const [seller,trips] of Object.entries(l.trade)) {
          if(seller===type.id)continue;
          const totals=new Map();
          for(const trip of trips)for(const [id,n] of Object.entries(trip)) {
            if(!pool.includes(id))continue;
            const bid=totals.get(id)||{id,n:0,times:0,seller};
            bid.times++; bid.n+=n; totals.set(id,bid);
          }
          bids.push(...[...totals.values()].filter(x=>x.times>=2));
        }
        best=bids.sort((a,b)=>b.times-a.times||b.n-a.n)[0];
      }
      const contests=l.contests ||= {}, prior=contests[type.id];
      delete contests[type.id];
      if(prior && pool.includes(prior.id)) {
        if(h[0]?.[prior.id]) best={...prior,won:true};
        else if(best?.seller && best.id===prior.id) {
          best=null;
          if(pool.length>1 && pool[0]===prior.id)[pool[0],pool[1]]=[pool[1],pool[0]];
          if(pool[0]!==prior.id) write(type.id,type.name,"pass","",()=>[line(type.id,"passFact","fact",[D.ITEMS[prior.id].name])]);
        }
      }
      if(best?.seller && !best.won) contests[type.id]=best;
      h.unshift({}); h.length=Math.min(4,h.length);
      if (!best) return null;
      const index=pool.indexOf(best.id);
      [pool[0],pool[index]]=[pool[index],pool[0]];
      return best;
    }
    function bought(merchant,id,n) {
      if(merchant.source!=='diner' || n<=0)return;
      const trip=state.streetLife?.trade[merchant.type.id]?.[0];
      if (trip) trip[id]=(trip[id]||0)+n;
    }
    function invoice(merchant) {
      const x=merchant.reserved;
      if(!x)return;
      const product=D.ITEMS[x.id].name;
      if(x.seller) {
        const rival=D.MERCHANT_TYPES.find(t=>t.id===x.seller);
        if(rival)write(merchant.type.id,merchant.type.name,x.won?"won":"bid","",()=>[x.won?line(merchant.type.id,"wonFact","fact",[product]):line(merchant.type.id,"bidFact","fact",[rival.name,product])]);
        return;
      }
      const marked=ledger().lastLoad ||= {}, previous=D.ITEMS[marked[merchant.type.id]]?.name;
      const change=previous && previous!==product;
      marked[merchant.type.id]=x.id;
      write(merchant.type.id,merchant.type.name,change?'shift':'stock',_t('专门给你留了货'),()=>[
        change && line(merchant.type.id,'restock','fact',[previous,product]),
        line(merchant.type.id,'order','fact',[x.times,x.n,product]) || _t`最近有 ${x.times} 趟，你从我这里买走了 ${x.n} 份${product}。`,
        !change && line(merchant.type.id,'stockEnd','letter')]);
    }
    return { missed, paid, arrival, wish, preference, word, pack, bought, invoice };
  })();
  // ---- Guests on their feet ----
  // Nobody books a table. Guests walk to one that is empty now, and whoever touches it first sits down.
  // The others turn to another empty table, or wait where they stand while their patience runs.
  let guestPos = {};      // floor tiles, as the live view last saw them
  // Small things that went wrong for one guest, each counted once. They are settled when the guest pays or walks out: no slip is a satisfied
  // guest, one slip half satisfied, two or more not at all (D.FAME.content), and that goes into the rating.
  function slip(g, what) { if (!(g.slips ||= []).includes(what)) g.slips.push(what); }
  // The people remember this diner: on how many of its days they ate here, and how the last visit went (talk.js).
  // last: a key of SLIPS, 'ill', 'good' (everything right) or 'fine'.
  function meetAgain(g, last, ate) {
    if (!Number.isInteger(g?.spriteId)) return;
    const all = state.regulars, r = all[g.spriteId] ||= { days: 0, day: -1 }, day = Math.floor(dinerNow() / 3600000);
    if (ate && r.day !== day) { r.days++; r.day = day; }
    if (ate) dinerLife.paid(g, last);
    r.last = last; r.dish = g.dishId || null;
  }
  // A fraction becomes the whole number below or above it, by chance.
  const byChance = x => Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);
  // ---- The rating (D.FAME) ----
  // What may still be lost today: state.fameDay is { day, base: the reputation the day began with, lost: what the rating and smallFame took today }.
  function fameDay() {
    const day = todayKey(dinerNow()), f = state.fameDay;
    if (!f || typeof f !== 'object' || f.day !== day) state.fameDay = { day, base: state.rep, lost: 0 };
    return state.fameDay;
  }
  const fameLeft = () => { const f = fameDay(); return Math.max(0, Math.floor(f.base * D.FAME.dayShare) - f.lost); };
  const readRating = () => D.FAME.rate(state.ratings, decorSum());
  // One guest goes into the rating: the stars eaten (null: nothing eaten) and how satisfied (1, .5 or 0, D.FAME.content). `why`: the reasons of an
  // unhappy guest (FAME_KEYS), each counted once in the books even when no point moves. Then the reputation moves towards what the rating deserves,
  // never past it, falling only within today's allowance; an old save first collects `rateHold` guests. Returns the points moved: up +, down −.
  // Lost points go under the reason the rating lacks most: dishes or decor 'poor', satisfaction 'wait'.
  function rateGuest(stars, happy, why = []) {
    state.ratings = (typeof state.ratings === 'string' ? state.ratings : '') + D.FAME.mark(stars, happy);
    if (state.ratings.length > D.FAME.guests) state.ratings = state.ratings.slice(-D.FAME.guests);
    for (const k of new Set(why)) countFame(k);
    if (state.rateHold > 0) { state.rateHold--; return 0; }
    const r = readRating(), goal = D.FAME.deserved(r.score), change = D.FAME.pull(state.rep, r.score);
    if (change > 0) return moveFame('up', Math.min(byChance(change), Math.max(0, goal - state.rep)));
    const cost = Math.min(byChance(-change), Math.max(0, state.rep - goal), fameLeft());
    if (cost <= 0) return 0;
    const lost = moveFame(D.FAME.weakest(r) === 'happy' ? 'wait' : 'poor', cost, true);
    fameDay().lost += lost;
    return -lost;
  }
  // A guest who leaves unhappy: not satisfied, with what was eaten (null: nothing). Returns the points moved.
  function displease(text, g, why, stars = null) {
    if (g?.phase === 'thinking' || g?.slips?.length) meetAgain(g, g.phase === 'thinking' ? 'wish' : g.slips.at(-1), false);
    const change = rateGuest(stars, 0, [why]);
    pushEvent(text + (change < 0 ? _t`（名声 ${change}）` : ''), (why === 'wait' ? _t('等得太久') : _t('没有想吃的东西')) + (g?.dishName ? _t`，点的是「${g.dishName}」` : ''));
    return change;
  }
  const tableCount = () => getLayoutBonuses().tables;
  // Only a visible visitor can occupy a stool. The renderer does not advance during offline simulation or editing.
  const tableClear = i => !state.seats[i] && !state.dirtyTables.includes(i) &&
    (away || editMode || visitScene || document.hidden || !dinerSeen() || i !== restRenderer?.visitorSeat);
  const tableVacant = i => Number.isInteger(i) && i >= 0 && i < tableCount() && tableClear(i);
  const vacantTables = () => Array.from({ length: tableCount() }, (_, i) => i).filter(tableClear);
  // Only guests who wait inside the diner count. The queue at the door does not, nor does anyone still out on the pavement or being led out.
  function waitingInside() {
    const { cols, rows } = D.FLOORS[state.floor], watched = performance.now() - lastKitchenFrame < 1500;
    const outside = p => watched && p && (p.x <= -.5 || p.y <= -.5 || p.x >= cols - .5 || p.y >= rows - .5);
    return state.guests.filter(g => g.waited && g.phase !== 'escort' && !outside(guestPos[g.uid])).length;
  }
  function newGuest() {
    const isDark = Math.random() < getDarkDecor().chance, list = isDark ? D.DARK_CUSTOMER_TYPES : D.CUSTOMER_TYPES;
    const cust = list[Math.floor(Math.random() * list.length)], uid = state.nextUid++;
    return { uid, spriteId: pickGuestSprite(!!cust.isDarkLover, uid), custName: cust.name, custIco: cust.ico, isDark: !!cust.isDarkLover,
      patienceMax: 100, patienceLeft: 100, patienceSec: Math.max(4, Math.round(D.getQueuePatienceSec(state.rep) * waitLonger() * (cust.isDarkLover ? D.DARK.guestPatience : 1))), unhappy: false };
  }
  // ---- Special guests (D.SPECIAL_GUESTS, D.SPECIAL_GUEST_RULE): about 1 in 20 guests, one at a time, from the level each opens at (every kind in a save with everything open).
  // They are ordinary guests with a few more fields (special, sign, mate, want, spOk, swap) that every copy of a guest keeps (keepSpecial). Never while the player is away,
  // on a visit or in the first set of the guide. The first of a kind comes within D.SPECIAL_GUEST_RULE.first seconds of an open diner after it opened.
  const SG = D.SPECIAL_GUEST_RULE, guestKind = id => D.SPECIAL_GUESTS.find(k => k.id === id);
  const keepSpecial = x => x.special ? { special: x.special, sign: x.sign, ...(x.mate ? { mate: true } : {}), ...(x.want ? { want: x.want } : {}), ...(x.spOk ? { spOk: true } : {}), ...(x.swap ? { swap: x.swap } : {}) } : {};
  function guestBook() {
    const b = state.specials && typeof state.specials === 'object' && !Array.isArray(state.specials) ? state.specials : (state.specials = {}), day = todayKey(dinerNow());
    if (b.day !== day) { b.day = day; b.energy = 0; b.swap = 0; }
    b.energy = Number(b.energy) || 0; b.swap = Number(b.swap) || 0; b.lure = Number(b.lure) || 0;
    if (!b.due || typeof b.due !== 'object' || Array.isArray(b.due)) b.due = {};
    if (!Array.isArray(b.met)) b.met = [];
    if (!Array.isArray(b.ate)) b.ate = [];
    return b;
  }
  const guestOpen = k => allOpen() || dinerLevel() >= k.level;
  const specialHere = () => [state.guests, state.queue, state.seats, state.checkoutQueue].some(l => l.some(x => x?.special));
  const menuReady = () => getActiveMenuDishes().filter(d => Object.keys(d.materials || {}).length && !missingStations(dishMethods(d)).length);
  const foodsOf = d => Object.keys(d.materials || {});
  const dishTier = d => Math.max(0, ...foodsOf(d).map(id => D.ITEMS[id]?.tier || 0));
  const cleanDish = d => !foodsOf(d).some(id => /[pm]/.test(D.knownTaste(id).traits || ''));
  // The open foods one tier above the best food of a dish made only of foods I to III.
  const swapFood = d => dishTier(d) > SG.swapTop ? [] : Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === dishTier(d) + 1 && D.ITEMS[id].cat !== 'junk' && !D.isVessel(id) && !id.endsWith('__up') && foodOpen(id));
  const freshElder = (d, b) => !b.ate.includes(d.id) && (d.edibleStars || 0) >= D.FAME.expect(state.rep) + 1;
  const fastestCook = (d, lb = getLayoutBonuses()) => kitchenPlan(dishMethods(d), lb).at(-1).end;
  const kindFits = (k, dishes, b) => k.id === 'rush' ? dishes.some(d => fastestCook(d) <= SG.rushFast) : k.id === 'taste' ? dishes.some(cleanDish)
    : k.id === 'swap' ? b.swap < SG.perDay && dishes.some(d => swapFood(d).length) : k.id === 'elder' ? dishes.some(d => freshElder(d, b)) : true;
  // Once a second of an open diner: each kind that is open and not met yet counts down to its first visit.
  function specialClock() {
    if (away) return;
    const b = guestBook();
    for (const k of D.SPECIAL_GUESTS) if (guestOpen(k) && !b.met.includes(k.id)) b.due[k.id] = Math.max(0, (b.due[k.id] ?? 1 + Math.floor(Math.random() * SG.first)) - 1);
  }
  // The kind that comes with the next new guest, or null.
  function specialKind() {
    if (away || visitScene || firstDay() || specialHere()) return null;
    const b = guestBook(), open = D.SPECIAL_GUESTS.filter(k => guestOpen(k)), dishes = menuReady(), fits = open.filter(k => kindFits(k, dishes, b));
    const due = fits.find(k => !b.met.includes(k.id) && b.due[k.id] === 0);
    return due || (fits.length && Math.random() < SG.chance ? fits[Math.floor(Math.random() * fits.length)] : null);
  }
  function makeSpecial(k, g, over = {}) {
    const b = guestBook();
    if (!b.met.includes(k.id)) b.met.push(k.id);
    return Object.assign(g, { special: k.id, sign: k.sign, isDark: false, ...over });
  }
  // The convoy: four guests who order one dish together, or nobody if there are not four free seats and four portions. Nobody is blamed.
  function convoyComes(k, seats) {
    const b = guestBook(), dishes = menuReady().filter(d => portionsOf(d) >= SG.convoySize);
    if (!b.met.includes(k.id)) b.met.push(k.id);
    if (seats < SG.convoySize || getTotalVesselsInVault() < SG.convoySize || !dishes.length) { pushEvent(_t`🚌 ${k.name} 的车队没找到合适的座位，开走了`); return; }
    const dish = pickWeighted(dishes);
    pushEvent(_t`🚌 ${k.name} 带着车队来了`);
    for (let i = 0; i < SG.convoySize; i++) {
      let g = newGuest();
      while (g.isDark) g = newGuest();
      admitGuest(makeSpecial(k, g, i ? { mate: true, want: dish.id } : { spriteId: k.look, custName: k.name, want: dish.id }));
    }
  }
  // What a special guest orders: { dish, ok } (ok: the wish is met), or null for a kind that takes what an ordinary guest takes.
  function specialOrder(s, pool, lb) {
    const b = guestBook();
    if (s.special === 'rush') return { dish: pool.slice().sort((x, y) => fastestCook(x, lb) - fastestCook(y, lb))[0], ok: true };
    const list = s.special === 'taste' ? pool.filter(cleanDish) : s.special === 'swap' ? pool.filter(d => swapFood(d).length) : s.special === 'elder' ? pool.filter(d => freshElder(d, b))
      : s.special === 'convoy' ? pool.filter(d => d.id === s.want) : null;
    if (!list) return null;
    return list.length ? { dish: pickWeighted(list), ok: true } : { dish: null, ok: false };
  }
  // A loss of a little fame within what today may still lose (fameLeft), never below the floor. Returns the points lost; the guest's event is counted by rateGuest.
  function smallFame(cost, why = 'wait') {
    const n = Math.min(cost, fameLeft(), Math.max(0, state.rep - D.FAME.floor));
    if (n <= 0) return 0;
    const lost = moveFame(why, n, true);
    fameDay().lost += lost;
    return lost;
  }
  // 急脚 waited too long: he goes, as if his patience had run out, and loses the diner a little fame on top.
  function rushLeaves(i, s) {
    pushSeatPopup(i, _t('💢 气走了'), '#eb6f7f');
    const raw = s.phase === 'cooking' && !s.elapsed;
    if (raw) for (const [id, n] of Object.entries(s.took || {})) state.vault[id] = (state.vault[id] || 0) + n;
    const lost = smallFame(1) - rateGuest(null, 0, ['wait']);
    pushEvent(_t`🏃 ${s.custName} 等不及「${s.dishName}」走了` + (lost > 0 ? _t`（名声 ${-lost}）` : ''), _t('急性子，等不了太久'));
    if (!raw) noteMeal(true);
    state.seats[i] = null;
  }
  const guestPayMul = f => f.special === 'rush' ? SG.rushPay : f.special === 'taste' ? SG.tastePay : f.special === 'convoy' ? SG.convoyPay : 1;
  // 换货客 pays in food: 3 pieces, no gold.
  function paySwap(f) {
    const b = guestBook(), id = f.swap, name = D.ITEMS[id].name, n = SG.swapPieces;
    b.swap++;
    state.vault[id] = (state.vault[id] || 0) + n; markDiscoveredItem(id);
    receipt(f, _t`+${n} ${name}`, '#72cf82');
    pushEvent(_t`🔁 ${f.custName} 用 ${n} 份「${name}」抵了「${f.dishName}」`);
  }
  // What a special guest leaves when the bill is paid: the gift, or the fine.
  function specialPaid(f, poisoned) {
    const b = guestBook();
    if (f.mate || !guestKind(f.special)) return;
    if (f.special === 'rush' && b.energy < SG.perDay) { b.energy++; giveEnergy(1); pushEvent(_t`⚡ ${f.custName} 送了 1 点能源`); }
    else if (f.special === 'taste' && f.spOk && !poisoned) {
      const dish = state.dishes.find(d => d.id === f.dishId);
      const left = foodsOf(dish || {}).flatMap(id => { const hid = D.hiddenLikes(id), got = D.knownTaste(id).found; return [...hid.f, ...hid.t].filter(l => !got.includes(l)).map(l => [id, l]); });
      if (left.length) {
        const pair = left[Math.floor(Math.random() * left.length)], name = D.ITEMS[pair[0]].name;
        noteFinds([pair]);
        pushEvent(_t`🍃 ${f.custName} 告诉你「${name}」的一个隐藏喜好`);
      }
    } else if (f.special === 'check') {
      const dirty = state.dirtyTables.length;
      if (dirty <= 1) {
        const gain = moveFame('up', Math.max(5, Math.round(state.rep * .02))); b.lure = dinerNow() + SG.lureMs;
        pushEvent(_t`🧹 ${f.custName} 满意店里的干净，名声 +${gain}，一小时内客人更多`);
      } else if (dirty >= 3) {
        const fine = Math.min(Math.floor(state.gold * SG.fineShare), Math.max(5, f.price));
        if (fine > 0) { state.gold -= fine; book('fine', fine); }
        pushEvent(_t`🧹 ${f.custName} 嫌脏桌太多，罚了 ${fine} 金币`);
      }
    } else if (f.special === 'elder') {
      if (!b.ate.includes(f.dishId)) b.ate.push(f.dishId);
      if (b.ate.length > 300) b.ate.shift();
      const gain = f.spOk && f.tasteResult !== 'broken' && !poisoned ? 2 * (D.FAME.newDish[Math.max(0, Math.min(6, f.edibleStars || 0))] || 0) : 0;
      const moved = gain && moveFame('up', gain);
      if (moved) pushEvent(_t`⭐ ${f.custName} 吃到了没吃过的好菜，名声 +${moved}`);
    }
  }
  // The card of a special guest in the live view: who, what they want, what they give, the catch.
  const guestPic = k => `<span class="staff-sprite-thumb" style="background-position:${spriteThumbPos(k.look)};"></span>`;
  const guestRow = (title, html) => `<span class="opens-group"><b>${title}</b><span class="opens-pics"><i class="gift">${html}</i></span></span>`;
  function guestCard(uid) {
    const rec = [state.guests, state.queue, state.seats, state.checkoutQueue].flatMap(l => l).find(x => x?.uid === uid && x.special), k = rec && guestKind(rec.special);
    if (!k) return;
    const text = `<span class="opens">${guestRow(_t('客人'), `${guestPic(k)}<b>${k.name}</b>`) + guestRow(_t('想要'), `<b>${k.wants}</b>`) + guestRow(_t('会给'), `<b>${k.gives}</b>`) + guestRow(_t('要小心'), `<b>${k.catch}</b>`)}</span>`;
    Promise.resolve(ASK.sure({ only: true, html: true, icon: k.sign, cls: 'opens-card', title: k.name, text, yes: _t('好') })).catch(() => {});
  }
  // The small list on the diner page: the special guests that are open, and the level the others wait for.
  function guestListHtml() {
    const b = guestBook(), row = (k, line) => `<li><span aria-hidden="true">${k.sign}</span> <b>${k.name}</b> <small>${line}</small></li>`;
    return `<details class="rule-fold coming-fold" data-fold="guests"><summary>${_t('特殊客人')}</summary><ul>${D.SPECIAL_GUESTS.map(k => row(k, guestOpen(k) || b.met.includes(k.id) ? k.wants : _t`扩建到 ${k.level} 级开放`)).join('')}</ul></details>`;
  }
  function headForTable(g) {
    // A table is only kept for a guest whom a waiter took to the head of the queue.
    const kept = new Set(state.guests.filter(x => x !== g && x.held).map(x => x.target));
    const rivals = i => state.guests.filter(x => x !== g && x.target === i).length;
    const spots = getTableAndStoveCoords().tables, at = guestPos[g.uid];
    const dist = i => at && spots[i] ? Math.abs(at.x - spots[i].x) + Math.abs(at.y - spots[i].y) : 0;
    const best = vacantTables().filter(i => !kept.has(i)).sort((a, b) => (g.held ? 0 : rivals(a) - rivals(b)) || dist(a) - dist(b))[0];
    g.elapsed = 0;
    if (best === undefined) { g.target = null; g.phase = 'waiting'; g.waited = true; return; }
    g.walkSec = g.phase ? 2 : walkInSeconds() + Math.floor(Math.random() * 3) - 1;
    g.target = best; g.phase = 'walking';
    if (g.held) for (const x of state.guests) if (x !== g && x.target === best) headForTable(x);
  }
  function admitGuest(g) {
    const guest = { ...g, phase: '', target: null, waited: false };
    state.guests.push(guest);
    headForTable(guest);
  }
  // The guest has reached the table.
  function touchTable(uid) {
    const g = state.guests.find(x => x.uid === uid);
    if (g?.phase !== 'walking') return;
    const i = g.target;
    if (!tableVacant(i)) { headForTable(g); return; }
    state.guests.splice(state.guests.indexOf(g), 1);
    state.seats[i] = {
      uid, spriteId: g.spriteId, arrivedSeq: uid, custName: g.custName, custIco: g.custIco, isDark: g.isDark, unhappy: !!g.unhappy, slips: g.slips || [], ...keepSpecial(g),
      wish: !g.special && Math.random() < D.GUESTS.wish ? dinerLife.wish(g.spriteId, D.GUESTS.wishes[Math.floor(Math.random() * D.GUESTS.wishes.length)]) : null,
      phase: 'thinking', arrived: true, elapsed: 0, patienceLeft: 100, patienceMax: 100,
      thinkDuration: Math.random() < D.GUESTS.quick ? 0 : 2 + Math.floor(Math.random() * 5)
    };
    for (const x of state.guests) if (x.target === i) headForTable(x);
  }
  function escortDone(uid) {
    const g = state.guests.find(x => x.uid === uid);
    if (g?.phase !== 'escort') return;
    state.guests.splice(state.guests.indexOf(g), 1);
    // The wait goes on where it was: nobody gets new patience for standing outside.
    const { spriteId, custName, custIco, isDark, patienceMax, patienceLeft, patienceSec, unhappy, slips = [] } = g;
    state.queue.unshift({ uid, spriteId, custName, custIco, isDark, patienceMax, patienceLeft, patienceSec, unhappy, slips, held: true, ...keepSpecial(g) });
    pushEvent(_t`🙋 服务员带 ${custName} 回到门口，排在队伍最前面`);
  }
  // One second of waiting inside (at the door: D.DOOR.wait). Returns true when patience has run out.
  function waitOneSecond(g) {
    g.patienceLeft = Math.max(0, g.patienceLeft - 100 / Math.max(1, g.patienceSec));
    if (g.patienceLeft <= g.patienceMax / 3) { g.unhappy = true; slip(g, 'seat'); }
    return g.patienceLeft <= 0;
  }
  function stepGuests(live) {
    for (const g of [...state.guests]) {
      if (!state.guests.includes(g)) continue;
      if (g.waited && g.phase !== 'escort' && waitOneSecond(g)) {
        state.guests.splice(state.guests.indexOf(g), 1);
        displease(_t`😠 ${g.custName} 在店里等不到座位，生气离开了`, g, 'wait');
        continue;
      }
      g.elapsed++;
      // The live view reports the touch itself; the clock decides when nobody is looking, or when someone is stuck.
      if (g.phase === 'escort') { if (g.elapsed >= (live ? 25 : 4)) escortDone(g.uid); }
      else if (g.phase === 'walking') {
        if (!tableVacant(g.target)) headForTable(g);
        else if (g.elapsed >= g.walkSec + (live ? 12 : 0)) touchTable(g.uid);
      } else if (vacantTables().length) headForTable(g);
    }
  }
  const guestsPerHour = () => (paceNow()?.guests || D.FOOTFALL.perHour(state.rep)) * (1 + getFrontLureBonus() + atDoor.lure + (guestBook().lure > dinerNow() ? SG.lure : 0));   // the inspector's lure: 10% more for an hour
  // `room`: how many more guests may be let in; only limited with the switch for closing on.
  function stepArrivals(room = Infinity) {
    specialClock();
    const reserved = () => state.guests.filter(g => g.held).length;
    while (state.queue[0]?.held && vacantTables().length > reserved()) admitGuest(state.queue.shift());
    const free = () => vacantTables().length - state.guests.filter(g => g.phase !== 'escort').length;
    // The head of the queue comes in with a table kept for them: nobody from the street can take it on the way.
    while (state.queue.length && free() > 0) admitGuest({ ...state.queue.shift(), held: true });
    if (room <= 0 || Math.random() >= guestsPerHour() / 3600) return;
    const g = newGuest(), kind = !g.isDark && specialKind();
    if (kind?.id === 'convoy') { convoyComes(kind, free()); return; }
    // Passers-by see a full queue and walk on.
    // With people queuing, a passer-by never goes for a table: they join the end of the line or walk on.
    const sits = !state.queue.length && (free() > 0 || vacantTables().length > reserved() && Math.random() < D.FOOTFALL.rival);
    if (!sits && state.queue.length >= D.FOOTFALL.queueMax(state.rep, tableCount())) return;
    if (kind) { makeSpecial(kind, g, { spriteId: kind.look, custName: kind.name }); pushEvent(_t`🌟 ${kind.name} 来了`); }
    if (!kind && !g.isDark) g.spriteId = dinerLife.arrival(g.spriteId);
    if (sits) admitGuest(g); else state.queue.push(g);
  }

  let wasteSec = 0;
  function stepRestaurantTick(catchUp = false) {
    let changed = false;
    fameDay();   // a new day sets what the rating may take off today
    if (++wasteSec >= 60) {
      wasteSec = 0;
      state.wasted = (state.wasted ?? 0) * .95;     // once a minute: a diner that cooks nothing gets another try
    }
    const activeDishes = getActiveMenuDishes();
    const equipped = d => !missingStations(dishMethods(d)).length;
    const affordableDishes = activeDishes.filter(equipped);
    const lb = getLayoutBonuses();
    const coords = getTableAndStoveCoords();
    const maxSeats = tableCount();
    state.dirtyTables = [...new Set(state.dirtyTables)].filter(idx => Number.isInteger(idx) && idx >= 0 && idx < maxSeats && !state.seats[idx]);
    const vesselCount = getTotalVesselsInVault();
    // A dish needs a bowl from the first second at the stove until the guest has eaten.
    let freeBowls = vesselCount - state.seats.filter(s => s && (s.phase === 'eating' || s.phase === 'delivering' || (s.phase === 'cooking' && s.elapsed > 0))).length;
    const onDutyWaiters = getOnDutyStaff('waiter');
    const hasWaiter = onDutyWaiters.length > 0;
    const fullStaff = hasFullStaff();

    planStaff();
    const job = bossJob();
    const live = !away && !catchUp && dinerSeen() && !editMode && !visitScene && !document.hidden &&
      performance.now() - lastKitchenFrame < 1500;
    const ready = live ? chefReady && chefStation === workStation(job) : !state.returnTrip;
    if (!live && state.returnTrip) state.returnTrip--;

    stepDoor(live);

    // 1. Advance existing seats (entering -> thinking -> cooking -> delivering -> eating)
    // Guests waiting inside for a table make everyone who is being served less patient.
    // Dark decor drain stacks above the 0.25 decor-comfort floor.
    const dk = getDarkDecor();
    const calm = (Math.max(0.25, 1 - state.upgrades.decor * 0.10 - lb.patienceBonus) + dk.drain) * D.CROWD.rush(waitingInside());
    let firstThinkIdx = -1, bestThinkSeq = Infinity;
    for (let j = 0; j < state.seats.length; j++) {
      const sj = state.seats[j];
      if (sj && sj.phase === 'thinking' && !sj.greeted) {
        const seq = sj.arrivedSeq || sj.uid || (j + 1);
        if (seq < bestThinkSeq) { bestThinkSeq = seq; firstThinkIdx = j; }
      }
    }
    for (let i = 0; i < state.seats.length; i++) {
      const s = state.seats[i];
      if (!s) continue;
      changed = true;
      if (s.phase === 'cooking' || s.phase === 'delivering') {
        // Patience ONLY stops draining when the customer actually receives food (eating).
        s.patienceSeconds ??= s.methods?.length
          ? D.patienceSeconds(s.methods.length, state.upgrades.chef, state.rep) * waitLonger() : Math.max(1, s.cookDuration || 1);
        const max = s.patienceMax || 100;
        const remaining = (s.patienceLeft ?? max) - max * calm * (s.isDark ? 1 / D.DARK.guestPatience : 1) / s.patienceSeconds;
        s.patienceLeft = remaining < 1e-8 ? 0 : remaining;
        if (s.patienceLeft <= max / 3) { s.unhappy = true; slip(s, 'food'); }
        if (!s.patienceLeft) {
          pushSeatPopup(i, _t('💢 气走了'), '#eb6f7f');
          // What has not reached the stove yet goes back to the warehouse.
          const raw = s.phase === 'cooking' && !s.elapsed;
          if (raw) for (const [id, n] of Object.entries(s.took || {})) state.vault[id] = (state.vault[id] || 0) + n;
          displease(raw ? _t`😠 ${s.custName} 等不及「${s.dishName}」气走了，还没下锅的食材退回仓库` : _t`😠 ${s.custName} 等不及「${s.dishName}」气走了，食材浪费了`, s, 'wait');
          if (!raw) noteMeal(true);
          state.seats[i] = null;
          continue;
        }
        if (s.special === 'rush' && --s.rushLeft <= 0) { rushLeaves(i, s); continue; }   // 急脚: his dish must be on the table in time
        if (s.phase === 'cooking') {
          // A hired chef cooks once standing at the stove; after 10 s of waiting the work goes on anyway.
          const started = s.elapsed > 0;
          if ((started || freeBowls > 0) && (s.cook === BOSS ? s === job && ready : s.cook && (!live || staffAt.cook.has(i) || ++s.cookWait > 10))) { s.elapsed++; if (!started) freeBowls--; }
          if (s.elapsed >= s.cookDuration) {
            s.phase = 'delivering';
            s.elapsed = 0;
          }
          continue;
        }
        if (!s.carrier || (s.carrier === BOSS && s !== job)) continue;
        s.elapsed += 1;
        if ((!live || !coords.tables[i]) && s.elapsed >= (s.deliverDuration || 2)) serveDish(s);
        else if (live && (hasWaiter || s.carrier !== BOSS) && s.elapsed >= (s.deliverDuration || 2) + 8) serveDish(s);
        continue;
      }
      s.elapsed += 1;
      if (s.phase === 'entering') {
        if (s.arrived || s.elapsed >= (s.enterDuration || 2) + 3) {
          s.phase = 'thinking';
          s.elapsed = 0;
        }
      } else if (s.phase === 'thinking') {
        if (s.greeter && !s.greeted && (!live || s.welcomed) && s.elapsed >= 1 && s.elapsed <= (s.thinkDuration || 0)) {
          s.greeted = true;
          s.greetBonusSec = 3 + skillOf(s.greeter) * (s.greeter === BOSS ? 2 : 1);
          s.greeter = null;
          pushSeatPopup(i, _t('👋 热情招待'), '#7ef0e6');
        }
        if (s.elapsed > (s.thinkDuration || 0)) {
          if (!s.dishName && !takeOrder(i, affordableDishes, lb, coords)) { state.seats[i] = null; continue; }
          if (s.greetBonusSec) s.patienceSeconds += s.greetBonusSec;
          state.lastTicket = (state.lastTicket || 0) + 1;
          s.ticket = state.lastTicket;
          s.phase = 'cooking';
          s.elapsed = 0;
        }
      } else if (s.phase === 'eating' && s.elapsed >= s.eatDuration) {
        if (!state.dirtyTables.includes(i)) state.dirtyTables.push(i);
        const coPatience = Math.max(12, s.patienceSeconds || 12) * (fullStaff ? 1 : 2);
        const cUid = s.uid || state.nextUid++;
        state.checkoutQueue.push({
          uid: cUid,
          spriteId: s.spriteId ?? pickGuestSprite(s.isDark, cUid),
          custName: s.custName, custIco: s.custIco, isDark: !!s.isDark,
          dishId: s.dishId, dishName: s.dishName, price: s.price, edibleStars: s.edibleStars || 0, darkStars: s.darkStars || 0,
          safeDark: !!s.safeDark, unhappy: !!s.unhappy, tasteResult: s.tasteResult, linger: !!s.linger, slips: s.slips || [], ...keepSpecial(s),
          // Everything right: greeted unless ordering at once, food in good time, a dish at least as good as this diner promises.
          perfect: (s.greeted || !s.thinkDuration) && (s.patienceLeft ?? 100) >= (s.patienceMax || 100) / 2 && (s.edibleStars || 0) >= D.FAME.expect(state.rep),
          patienceMax: 100, patienceLeft: 100, patienceSec: coPatience, elapsed: 0, seatIdx: i
        });
        state.seats[i] = null;
      }
    }

    // 1b. Clean dirty tables (Waiters prioritize; else Chef/Boss when not delivering; wait for physical arrival in live mode)
    // Each dirty table is cleared by the worker it was given to, several at once when several waiters are on duty.
    planStaff();
    if (!state.cleanWork || typeof state.cleanWork !== 'object') state.cleanWork = {};
    for (const idx of [...state.dirtyTables]) {
      const who = state.cleaners[idx];
      if (who === undefined) continue;
      const work = state.cleanWork[idx] ||= { done: 0, wait: 0 };
      const need = who === BOSS ? 3 : Math.max(2, 3 - Math.floor(skillOf(who) / 6));
      work.wait++;
      if (!live || (who === BOSS ? cleanerAtTable === idx : staffAt.clean.has(idx)) || work.wait >= 14) work.done++;
      if (work.done >= need) {
        state.dirtyTables.splice(state.dirtyTables.indexOf(idx), 1);
        delete state.cleanWork[idx];
        delete state.cleaners[idx];
      }
      changed = true;
    }
    for (const k of Object.keys(state.cleanWork)) if (!state.dirtyTables.includes(Number(k))) delete state.cleanWork[k];

    // 1c. Counter Checkout Queue (in live mode, wait until customer reaches Counter and Boss is at Counter)
    for (let k = state.checkoutQueue.length - 1; k >= 0; k--) {
      const c = state.checkoutQueue[k];
      c.patienceLeft = Math.max(0, c.patienceLeft - (100 * calm * (c.isDark ? 1 / D.DARK.guestPatience : 1) / Math.max(1, c.patienceSec)));
      if (c.patienceLeft <= c.patienceMax / 3) { c.unhappy = true; slip(c, 'bill'); }
      if (c.patienceLeft <= 0) {
        displease(_t`😠 ${c.custName} 结账等太久，生气逃单了！`, c, 'wait', mealStars(c));
        noteMeal(true);
        state.checkoutQueue.splice(k, 1);
        changed = true;
      }
    }
    if (!catchUp && !away) stepDinerTrader(live);
    if (state.checkoutQueue.length > 0) {
      const front = state.checkoutQueue[0];
      front.elapsed = (front.elapsed || 0) + 1;
      if (live ? front.arrived : front.elapsed >= 1) {
        state.checkoutQueue.shift();
        advanceDailyQuest('serve_customer', 1); if (state.dinerName) noteGuide('serve_named');
        noteMeal(false);
        const base = Math.round(front.price * (front.linger ? D.LINGER.pay : 1) * guestPayMul(front));
        let poisoned = false;
        if (front.special === 'swap' && front.swap) paySwap(front);
        else if (front.isDark && front.darkStars >= 1) {
          const mult = D.DARK.payMult[Math.min(5, front.darkStars)] || 1;
          const pay = Math.round(base * mult);
          state.gold += pay; book('in', pay); dinerCue('coin');
          advanceDailyQuest('earn_gold', pay);
          noteGuide('dark_joy');
          receipt(front, _t`+${pay} 金币 暗黑狂喜`, '#b08cff');
          pushEvent(_t`☠️ ${front.custName} 狂喜「${front.dishName}」(${front.darkStars}💀)，豪付 ${mult}倍 → +${pay} 金币！`, _t`基础 ${base} × ${mult} 倍 = ${pay}`);
        } else if (!front.isDark && front.darkStars >= 2 && !firstDay() && Math.random() < front.darkStars * D.DARK.poisonRate * (front.safeDark ? D.DARK.aduKeep : 1)) {
          poisoned = true;
          const penalty = Math.round(front.price * D.DARK.poisonFine);
          book('fine', Math.min(state.gold, penalty)); state.gold = Math.max(0, state.gold - penalty);
          moveFame('ill', D.POISON_REP);
          receipt(front, _t`☠️ -${penalty} 金币`, '#eb6f7f');
          pushEvent(_t`🤢 ${front.custName} 吃「${front.dishName}」中毒了！赔医药费 -${penalty} 金币，名声 -${D.POISON_REP}`, _t`菜价 ${front.price}，赔了 ${D.DARK.poisonFine} 倍`);
        } else {
          let mult = 1;
          const tipProb = front.edibleStars >= 3 ? Math.min(0.15, (front.edibleStars - 2) * 0.05) : 0;
          if (tipProb > 0 && Math.random() < tipProb) mult = Number((1.1 + Math.random() * .4).toFixed(2));
          const pay = Math.round(base * mult);
          state.gold += pay; book('in', pay); dinerCue('coin');
          advanceDailyQuest('earn_gold', pay);
          receipt(front, mult > 1 ? _t`🔥+${pay} 金币` : _t`+${pay} 金币`, mult > 1 ? '#ffb648' : '#72cf82');
          if (mult > 1) pushEvent(_t`🍊 ${front.custName} 盛赞美味，多付 ${mult}倍小费 → +${pay} 金币`, _t`「${front.dishName}」${base} × 小费 ${mult}倍 = ${pay}`);
          else pushEvent(_t`${front.custName} 结账「${front.dishName}」+${pay} 金币`, _t`吃到 ${mealStars(front)} 星的菜，菜价 ${front.price}`);
        }
        meetAgain(front, poisoned ? 'ill' : front.slips?.at(-1) || (front.perfect ? 'good' : 'fine'), true);
        if (!poisoned && front.linger) pushEvent(_t`🍵 ${front.custName} 慢慢享用了一餐，多付 ${Math.round((D.LINGER.pay - 1) * 100)}%`, _t`菜价 ${front.price}，坐久了多收一点`);
        if (front.special) specialPaid(front, poisoned);
        // Into the rating: the stars eaten, and how satisfied. A poisoned guest ate and is not satisfied (the 10 points were taken above).
        if (poisoned) rateGuest(mealStars(front), 0);
        else {
          // A paid bill cheers the staff a little, a content guest more. Exhausted staff only get capped overwork relief.
          for (const emp of state.staff) if (emp.onDuty) {
            const gain = front.unhappy ? 1 : 3;
            if (emp.stamina > 0) emp.mood = Math.min(100, emp.mood + gain);
            else if (emp.mood > 0) emp.overworkCheer = Math.min(D.DARK.overworkCheerCap, (emp.overworkCheer || 0) + gain);
          }
          const slips = (front.slips || []).length || (front.unhappy ? 1 : 0), stars = mealStars(front), sick = front.tasteResult === 'broken';
          // 老舌头 who did not get what he wanted counts twice, not satisfied.
          const letDown = front.special === 'elder' && !(front.spOk && !sick);
          if (slips || letDown) {
            const why = (front.slips || []).map(k => SLIPS[k]).join(_t('、')), reasons = [...(front.slips || []).map(k => SLIP_WHY[k]), ...(letDown || sick ? ['poor'] : [])];
            let moved = rateGuest(stars, letDown ? 0 : D.FAME.content(slips), reasons.length ? reasons : ['wait']);
            if (letDown) moved += rateGuest(stars, 0);
            pushEvent((why ? _t`😞 ${front.custName} 不满意：${why}` : _t`😞 ${front.custName} 觉得不如这家店的名声`) + (moved < 0 ? _t`（名声 ${moved}）` : ''), _t`吃了「${front.dishName}」，${stars} 星`);
          } else {
            const moved = rateGuest(stars, 1, sick ? ['poor'] : []);
            if (front.perfect) noteGuide('perfect');
            if (moved > 0 && !away && receipts.length) receipts.at(-1).payText += ` ⭐+${moved}`;
            const ate = _t`吃了「${front.dishName}」，${stars} 星`;
            if (sick) pushEvent(_t`🤮 ${front.custName} 觉得菜配不上这家店的名声` + (moved < 0 ? _t`（名声 ${moved}）` : ''), ate);
            else if (moved > 0) pushEvent(front.perfect ? _t`💖 ${front.custName} 样样满意，到处夸奖这家店（名声 +${moved}）` : _t`🙂 ${front.custName} 吃得满意（名声 +${moved}）`, ate);
          }
        }
        changed = true;
      }
    }

    // 1d. Outdoor Queue patience drain
    for (let q = state.queue.length - 1; q >= 0; q--) {
      const w = state.queue[q];
      const gone = D.DOOR.wait(w, atDoor.calm);
      if (w.unhappy) slip(w, 'seat'); else if (w.slips) w.slips = w.slips.filter(x => x !== 'seat');
      if (gone) {
        displease(_t`🚶 ${w.custName} 在门外排队等太久离开了`, w, 'wait');
        state.queue.splice(q, 1);
        changed = true;
      }
    }

    // Deliveries come before the diner decides whether it has to close.
    if (refreshMaterialMarket()) changed = true;
    if (stepShopping(affordableDishes)) changed = true;

    // 2. Guests walk to empty tables, wait inside, or join the queue outside.
    // With nothing on the menu the diner is closed. Missing stock keeps nobody away: guests find out at the table.
    const onMenu = affordableDishes.some(d => Object.keys(d.materials || {}).length);
    const portions = vesselCount ? affordableDishes.reduce((sum, d) => sum + portionsOf(d), 0) : 0;
    // 'manual': closed by the player; 'shop': the boss, with no chef at work, closes the diner to go and buy food.
    const shut = state.closed ? 'manual' : onMenu && state.errand?.who === BOSS ? 'shop' : onMenu && state.autoClose && !portions;
    if (shut !== (state.shut || false)) {
      const shopped = shut === 'shop' || state.shut === 'shop' && !shut;
      const manual = shut === 'manual' || state.shut === 'manual' && !shut;
      state.shut = shut;
      if (onMenu && state.autoClose && !shopped && !manual) pushEvent(shut ? _t('🔒 食材或器皿用完，自动停业') : _t('🔓 又有菜可做，恢复营业'));
      changed = true;
    }
    // Closed for lack of food: guests who would have come still count as lost orders, about as many as the tables could serve.
    if (shut && shut !== 'manual' && Math.random() < Math.min(guestsPerHour() / 3600, maxSeats / D.FOOTFALL.visitSec)) loseOrder(affordableDishes);
    doorOpen = onMenu && !shut;
    if (doorOpen) {
      stepGuests(live);
      // With the switch on, let in only as many guests as there are portions left.
      const undecided = state.queue.length + state.guests.length + state.seats.filter(s => s && !s.dishName).length;
      stepArrivals(state.autoClose ? portions - undecided : Infinity);
      if (state.guests.length || state.queue.length) changed = true;
    } else {
      const choosing = state.seats.some(s => s && !s.dishName);
      if (state.queue.length || state.guests.length || (shut && choosing)) {
        state.queue = [];
        state.guests = [];
        if (shut) state.seats.forEach((s, i) => { if (s && !s.dishName) state.seats[i] = null; });   // no order yet: they go home, no harm done
        changed = true;
        if (!shut) pushEvent(_t('🚪 菜单上没有可做的菜，等位的客人散去了'));
      }
    }

    // 3. Upgraded Slow Auto-Gather
    const sourceDishes = (activeDishes.length ? activeDishes : state.dishes).filter(equipped);
    const gInterval = getGatherIntervalSec();

    // Free gathering starts while there is still something to cook.
    // What the chef orders ahead must not hide a need: gathering is free and goes on above his stock.
    const below = Math.max(GATHER_BELOW, chefOrders() ? 2 * Math.max(...sourceDishes.map(d => stockGoal(d, sourceDishes.length))) : 0);
    if (sourceDishes.some(d => portionsOf(d) < below)) {
      state.autoGatherSec = (state.autoGatherSec || 0) + 1;
      if (state.autoGatherSec >= gInterval) {
        state.autoGatherSec = 0;
        const outOfFood = !affordableDishes.some(canCookDishFromVault), missingIds = [], rare = [];   // gold-tier and rarer items must be found or bought
        for (const d of sourceDishes) {
          for (const [id, need] of Object.entries(d.materials || {})) {
            if ((state.vault[id] || 0) < need * below) (D.ITEMS[id].tier <= GATHER_TOP ? missingIds : rare).push(id);
          }
        }
        const m = state.market, limit = D.gatherLimit(state.upgrades.gatherQty), left = limit - (m.gathered || 0);
        if (missingIds.length && left <= 0) {
          const text = _t`📦 这小时的 ${limit} 份免费采集用完了，可以在「食材市场」订货`;
          if (outOfFood && state.events[0] !== text) pushEvent(text);
        } else if (missingIds.length) {
          const qty = Math.min(left, state.upgrades.gatherQty || 1), found = {};
          m.gathered = (m.gathered || 0) + qty;
          for (let q = 0; q < qty; q++) {
            const pick = missingIds[Math.floor(Math.random() * missingIds.length)];
            state.vault[pick] = (state.vault[pick] || 0) + 1;
            found[pick] = (found[pick] || 0) + 1;
          }
          pushEvent(_t('📦 自动采集带回 ') + Object.entries(found).map(([id, n]) => D.ITEMS[id].name + ' ×' + n).join(_t('、')));
        } else if (rare.length && outOfFood) {
          const text = _t('⚠️ 缺少') + [...new Set(rare)].slice(0, 3).map(id => D.ITEMS[id].name).join(_t('、')) + _t('，请探索、培育或向旅商购买');
          if (state.events[0] !== text) pushEvent(text);
        }
      }
      changed = true;
    } else if (state.autoGatherSec !== 0) {
      state.autoGatherSec = 0;
      changed = true;
    }

    if (changed && !away) {
      saveState();
      updateHUD();
      if (onPage('menu', 'price')) {
        // Replacing a focused price field closes the phone keyboard and drops the typed value.
        if (!document.activeElement?.matches('[data-price-dish]')) renderRestaurantMenu();
      }
      else if (onPage('rest', 'upg')) renderDinerInfo();
      else if (onPage('kitchen', 'market')) renderMaterialMarket();
      else if (onPage('kitchen', 'stock')) renderStock();
      else if (onPage('menu', 'lab')) refreshLabStock();
      else if (mainMode === 'codex') refreshCodex();
    } else if (!away && onPage('kitchen', 'market') && $('marketCountdown')) {
      $('marketCountdown').textContent = formatMMSS(getMarketTimeLeft().leftSec);
      if ($('batchCountdown')) $('batchCountdown').textContent = formatMMSS(batchLeft());
    }
  }

  const hasHiredChef = () => (state.staff || []).some(e => e.role === 'chef');
  function getMarketTimeLeft(nowMs = dinerNow()) {
    return {
      hourIdx: Math.floor(nowMs / 3600000),
      leftSec: 3600 - Math.floor((nowMs % 3600000) / 1000)
    };
  }
  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  const wantsAutoBuy = dish => state.menu[dish.id]?.auto !== false;
  // On sale, ticked in the menu, and with every station it needs.
  const getAutoBuyDishes = () => getActiveMenuDishes().filter(d => wantsAutoBuy(d) && !missingStations(dishMethods(d)).length);
  // What this hour's market can add for the ticked dishes: up to a few portions of each, or everything they use.
  function planRecipeBuy(budget, everything = false) {
    const need = {}, { portions, itemMax } = D.AUTO_BUY;
    for (const d of getAutoBuyDishes()) for (const [id, qty] of Object.entries(d.materials || {})) {
      need[id] = Math.min(itemMax, (need[id] || 0) + (qty || 1) * portions);
    }
    const plan = { lines: [], cost: 0, short: false };
    for (const offer of state.market.offers || []) {
      if (offer.stock <= 0 || !need[offer.id]) continue;
      const want = everything ? offer.stock : Math.min(offer.stock, need[offer.id] - (state.vault[offer.id] || 0));
      if (want <= 0) continue;
      const qty = Math.min(want, Math.floor((budget - plan.cost) / offer.price));
      if (qty < want) plan.short = true;
      if (qty <= 0) continue;
      plan.lines.push({ offer, qty });
      plan.cost += qty * offer.price;
    }
    return plan;
  }
  // Pays for a plan and returns the list of what was bought.
  function buyPlan({ lines, cost }) {
    state.gold -= cost; book('food', cost);
    return lines.map(({ offer, qty }) => {
      offer.stock -= qty;
      state.vault[offer.id] = (state.vault[offer.id] || 0) + qty;
      markDiscoveredItem(offer.id);
      return `${D.ITEMS[offer.id].name}×${qty}`;
    }).join(_t('、'));
  }
  // ---- Ordering: any material seen before, up to gold, at a price that rises with what was ordered this hour ----
  const orderedOf = id => state.market.ordered?.[id] || 0;
  const orderedAll = () => Object.values(state.market.ordered || {}).reduce((sum, n) => sum + n, 0);
  // What several materials cost together, as [id, pieces]: each one makes the next a little dearer.
  function basketCost(list) {
    let all = orderedAll(), sum = 0;
    for (const [id, n] of list) { sum += D.orderCost(id, orderedOf(id), n, all, D.ORDER.size(state.rep)); all += n; }
    return buyMul() < 1 ? Math.ceil(sum * buyMul()) : sum;   // 采买老赵
  }
  const lotCost = (lot, n) => Math.ceil(n * lot.price * buyMul());
  const canOrder = id => D.ITEMS[id]?.tier <= D.ORDER.maxTier && !id.endsWith('__up');
  function orderIn(id, qty) {
    const cost = basketCost([[id, qty]]);
    if (!canOrder(id) || state.gold < cost) return 0;
    state.gold -= cost; book('food', cost);
    (state.market.ordered ||= {})[id] = orderedOf(id) + qty;
    state.vault[id] = (state.vault[id] || 0) + qty;
    markDiscoveredItem(id);
    return cost;
  }
  // Share of the latest meals that were cooked for nothing: the guest left before eating or paying.
  function noteMeal(lost) { state.wasted = (state.wasted ?? 0) * .95 + (lost ? .05 : 0); }
  // ---- Buying food without being asked (the player's switch: market.chefOrder) ----
  // A diner with a chef gets a delivery at fixed times of the clock, big enough for the guests until the next one.
  // When a dish is about to run out in between, somebody calls it out and goes to buy: one of the chefs, while the others cook on
  // (the boss covers for an only chef). With no chef at work the boss goes, once everything has sold out: the diner closes first.
  // Both buy the hour's goods of the market where they are cheaper, and order the rest. Never at a loss: a dish is left out while
  // its food costs more than it brings in, counting the meals that go to waste.
  const buysFood = () => state.market.chefOrder !== false, chefOrders = () => hasHiredChef() && buysFood();
  const learning = () => !state.guide.done && !state.guide.off;
  // What a list of [id, pieces] costs: { cost, lots, orders }, or null when some of it cannot be bought anywhere here.
  function quote(list) {
    const lots = [], orders = []; let cost = 0;
    for (const [id, n] of list) {
      const own = canOrder(id), lot = (state.market.offers || []).find(o => o.id === id && o.stock > 0);
      const k = lot && (!own || lot.price <= D.orderPrice(id, orderedOf(id), orderedAll(), D.ORDER.size(state.rep))) ? Math.min(n, lot.stock) : 0;
      if (n > k && !own) return null;
      if (k) { lots.push([lot, k]); cost += lotCost(lot, k); }
      if (n > k) orders.push([id, n - k]);
    }
    return { cost: cost + basketCost(orders), lots, orders };
  }
  // What the food of one portion may cost at most.
  const worth = d => priceOf(d) * (learning() ? 1 : 1 - (state.wasted ?? 0)) / (1 - thriftNow());   // the first dishes must not run out
  function tooDear(d) {
    const q = quote(Object.entries(d.materials || {}));
    return !!q && q.cost > worth(d);
  }
  // The dishes left out for that reason, once they have run out. The player reads it where food is bought and dishes are priced.
  const chefSkips = () => chefOrders() ? getAutoBuyDishes().filter(d => Object.keys(d.materials || {}).length && !canCookDishFromVault(d) && tooDear(d)) : [];
  const skipNote = () => {
    const names = chefSkips().map(d => _t`「${d.name}」`);
    return names.length ? `<div class="rec-desc chef-skip">${_t`${names.slice(0, 2).join('') + (names.length > 2 ? '…' : '')}的食材现在订货会亏本，厨师先不订。可以向旅商买，或去种、去抓。`}</div>` : '';
  };
  // Portions of a dish that guests will order until the next delivery: as many as lately, or a guess from the tables and passers-by.
  const batchTicks = () => D.SHOP.batchMin * 60 * (awayLong ? awayRate() : 1);
  function portionsDue(d, dishes) {
    const m = state.market, rate = m.pace?.[d.id];
    return Math.max((rate ?? guessPace(dishes)) * batchTicks(), m.used?.[d.id] || 0);
  }
  const stockGoal = (d, dishes) => Math.ceil(portionsDue(d, dishes) * D.SHOP.spare) + D.ORDER.ahead(state.rep, dishes);
  // Buys for [dish, portions] pairs, a little of each in turn, so that short money still gives some of everything.
  function stockUp(goals, budget) {
    const need = {}, got = {}; let spent = 0;
    for (const [d, n] of goals) for (const [id, k] of Object.entries(d.materials)) need[id] = (need[id] || 0) + k * n;
    let open = goals.map(([d, n]) => ({ d, lot: Math.max(1, Math.ceil(n / 8)) }));
    while (open.length) open = open.filter(g => {
      const lack = Object.entries(g.d.materials).map(([id, k]) => [id, Math.min(k * g.lot, need[id] - (state.vault[id] || 0))]).filter(([, n]) => n > 0);
      const q = lack.length && !tooDear(g.d) ? quote(lack) : null;
      if (!q) return false;
      // Prices rise while buying: a lot that is no longer worth it is tried once more as single portions.
      if (q.cost > budget - spent || q.cost > worth(g.d) * Math.max(...lack.map(([id, n]) => n / g.d.materials[id]))) { const less = g.lot > 1; g.lot = 1; return less; }
      for (const [lot, n] of q.lots) { lot.stock -= n; state.gold -= lotCost(lot, n); book('food', lotCost(lot, n)); state.vault[lot.id] = (state.vault[lot.id] || 0) + n; markDiscoveredItem(lot.id); }
      for (const [id, n] of q.orders) { orderIn(id, n); (state.farmBought ||= {})[id] = (state.farmBought[id] || 0) + n; }   // the factory is asked for it next hour
      for (const [id, n] of lack) got[id] = (got[id] || 0) + n;
      spent += q.cost; return true;
    });
    state.market.orderSpent = (state.market.orderSpent || 0) + spent;
    if (away) awayShopped += spent;
    const names = Object.entries(got).sort((a, b) => b[1] - a[1]).map(([id, n]) => D.ITEMS[id].name + '×' + n);
    return { spent, text: names.slice(0, 4).join(_t('、')) + (names.length > 4 ? '…' : '') };
  }
  // Said in the live view, over the head of whoever says it.
  let shout = null, toldSkip = '';
  const call = (who, text) => { if (!away) shout = { who, text, until: Date.now() + D.SHOP.callSec * 1000 }; };
  const batchNow = () => Math.floor(dinerNow() / (D.SHOP.batchMin * 60000));
  const batchLeft = () => Math.ceil(((batchNow() + 1) * D.SHOP.batchMin * 60000 - dinerNow()) / 1000);
  const workerName = uid => uid === BOSS ? _t('店长') : state.staff.find(e => e.uid === uid)?.name || _t('厨师');
  function delivery(dishes) {
    const m = state.market;
    m.batch = batchNow();
    // Too short a time says nothing about how a dish sells.
    if ((m.usedSec || 0) >= 90) m.pace = Object.fromEntries(dishes.map(d => [d.id, (m.used?.[d.id] || 0) / m.usedSec]));
    m.used = {}; m.usedSec = 0;
    if (!chefOrders()) return;
    const wages = state.staff.reduce((sum, e) => sum + (e.wage || 0), 0);
    const got = stockUp(dishes.filter(d => wantsAutoBuy(d) && Object.keys(d.materials || {}).length).map(d => [d, stockGoal(d, dishes.length)]), Math.max(0, Math.min(state.gold * D.SHOP.share, state.gold - wages)));
    if (!got.spent) return;
    noteGuide('shop_batch');
    m.lastAutoLog = _t`最近一次进货（${new Date(dinerNow()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}）：${got.text}（共 ${D.money(got.spent)} 金币）`;
    pushEvent(_t`🚚 定时进货到了：${got.text}（-${D.money(got.spent)} 金币）`);
    const chef = getOnDutyStaff('chef')[0];
    if (chef) call(chef.uid, _t('进货到了！'));
  }
  function stepErrand(dishes) {
    const e = state.errand, boss = e.who === BOSS;
    if (state.market.chefOrder === false || !boss && !state.staff.some(x => x.uid === e.who)) { state.errand = null; return; }      // switched off, or left the diner for good
    if (e.say > 0) { e.say--; return; }
    if (!e.out) {
      // The boss first serves whoever has ordered. A chef finishes the pan, but not for long.
      if (boss ? state.seats.some(s => s?.dishName) || state.checkoutQueue.length : state.seats.some(s => s?.cook === e.who) && ++e.hold <= D.SHOP.holdSec) return;
      e.out = true; noteGuide('shop_trip');
      pushEvent(boss ? _t('🧺 店长关了店，出门买菜') : _t`🧺 ${workerName(e.who)} 出门买菜`);
      return;
    }
    if (--e.left > 0) return;
    state.errand = null; state.market.shopRest = D.SHOP.restSec;
    const until = boss ? 1 : Math.min(1, batchLeft() / (D.SHOP.batchMin * 60));
    const short = dishes.filter(d => wantsAutoBuy(d) && Object.keys(d.materials || {}).length && (boss || e.dishes.includes(d.id) || portionsOf(d) <= lowMark(d, dishes.length)));
    const got = stockUp(short.map(d => [d, Math.ceil(portionsDue(d, dishes.length) * until) + D.ORDER.ahead(state.rep, dishes.length)]), state.gold);
    pushEvent(got.spent ? _t`🧺 ${workerName(e.who)} 买回：${got.text}（-${D.money(got.spent)} 金币）` : _t`🧺 ${workerName(e.who)} 没买到东西`);
    call(e.who, got.spent ? _t('买回来了！') : _t('没买到…'));
  }
  const lowMark = (d, dishes) => Math.max(1, Math.ceil(portionsDue(d, dishes) * D.SHOP.low));
  function stepShopping(dishes) {
    const m = state.market;
    m.usedSec = (m.usedSec || 0) + 1;
    if (m.batch !== batchNow()) { delivery(dishes); return true; }
    if (state.errand) { stepErrand(dishes); return true; }
    if (m.shopRest > 0) { m.shopRest--; return false; }
    if (!buysFood() || !getTotalVesselsInVault()) return false;
    const chefs = getOnDutyStaff('chef'), wanted = dishes.filter(d => wantsAutoBuy(d) && Object.keys(d.materials || {}).length);
    // Closing costs guests, so the boss only goes when nothing is left to sell.
    if (!chefs.length && dishes.some(portionsOf)) return false;
    const short = wanted.filter(d => portionsOf(d) <= (chefs.length ? lowMark(d, dishes.length) : 0)).sort((a, b) => portionsOf(a) - portionsOf(b));
    if (!short.length) return false;
    const cooking = new Set(state.seats.map(s => s?.cook).filter(Boolean));
    const who = chefs.length ? [...chefs].sort((a, b) => cooking.has(a.uid) - cooking.has(b.uid) || a.skill - b.skill)[0].uid : BOSS;
    const deals = short.map(d => ({ d, q: quote(Object.entries(d.materials)) })), fair = deals.filter(x => x.q && !tooDear(x.d)), go = fair.filter(x => x.q.cost <= state.gold);
    m.shopRest = D.SHOP.restSec;
    const name = (go[0] || fair[0] || deals[0]).d.name.replace(_t('【UR】'), '');
    if (go.length) {
      if (chefs.length && batchLeft() <= D.SHOP.waitSec) { m.shopRest = 15; call(who, _t`「${name}」\n快没料了，等进货！`); return false; }
      state.errand = { who, say: D.SHOP.sayTicks, hold: 0, out: false, left: D.SHOP.tripSec, dishes: go.map(x => x.d.id) };
      call(who, who === BOSS ? _t('菜卖完了，\n先关店去买菜！') : _t`「${name}」\n快没料了，我去买！`);
      pushEvent(who === BOSS ? _t('🗣️ 店长：菜卖完了，先关店去买菜！') : _t`🗣️ ${workerName(who)}：「${name}」快没料了，我去买！`);
      return true;
    }
    const why = fair.length ? _t`「${name}」\n快没料了，钱不够买！` : deals.some(x => x.q) ? _t`「${name}」\n快没料了，现在买会亏！` : _t`「${name}」\n快没料了，市场没卖！`;
    call(who, why);
    const now = m.hourIdx + ':' + short.map(d => d.id);     // written down once an hour
    if (!away && toldSkip !== now) { toldSkip = now; pushEvent('🗣️ ' + workerName(who) + _t('：') + why.replace('\n', '')); }
    return false;
  }
  function refreshMaterialMarket(nowMs = dinerNow()) {
    const { hourIdx } = getMarketTimeLeft(nowMs);
    if (!state.market) state.market = defaultState().market;
    if (state.market.hourIdx === hourIdx && state.market.offers.length >= 10) return false;
    // Only open foods are offered, and always what a dish on the menu uses.
    const wanted = new Set(getActiveMenuDishes().flatMap(d => Object.keys(d.materials || {}))), pool = Object.keys(D.ITEMS).filter(k => D.ITEMS[k].tier <= D.AUTO_BUY.maxTier && (foodOpen(k) || wanted.has(k)));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const count = 10 + Math.floor(Math.random() * 6);
    state.market.hourIdx = hourIdx;
    state.market.offers = pool.slice(0, count).map(id => {
      const stock = 3 + Math.floor(Math.random() * 8);
      return { id, price: D.getMerchantSellPrice(id, 2), stock, maxStock: stock };
    });
    Object.assign(state.market, { ordered: {}, gathered: 0, orderSpent: 0 });
    return true;
  }

  const spriteThumbPos = sp => {
    const col = sp % 8, row = Math.floor(sp / 8) * 2;
    return `${(col / 7 * 100).toFixed(2)}% ${(row / 3 * 100).toFixed(2)}%`;
  };

  function staffName(look, used, idx) {
    const all = D.STAFF_NAMES[look], free = all.filter(n => !used.has(n)), list = free.length ? free : all;
    const name = list[Math.floor(Math.random() * list.length)] + (free.length ? '' : `#${idx + 1}`);
    used.add(name);
    return name;
  }
  // Waiters had 5 levels up to v13.76. Whoever is hired or on the market keeps what they can do and earn: level n is now level 2n.
  function splitWaiterLevels(save) {
    if (save.waiterV) return;
    save.waiterV = 1;
    for (const e of [...save.staff, ...save.staffMarket.list]) if (e?.role === 'waiter' && e.skill > 0) e.skill = Math.min(D.CREW_TOP, e.skill * 2);
  }
  // Before v13.60 pay hardly rose with skill. Whoever is hired or on the market gets the new pay once; what their trait asked for stays.
  function raiseWages(save) {
    if (save.wageV) return;
    save.wageV = 1;
    for (const e of [...save.staff, ...save.staffMarket.list]) {
      if (!D.WAGE[e?.role] || !(e.wage > 0 && e.skill > 0)) continue;
      const st = e.staminaMax || 70, old = e.role === 'chef' ? 18 + e.skill * 14 + st * .25 : 15 + e.skill * 5.5 + (e.greetBonus || 0) * 20 + st * .2;
      e.wage = D.staffWage(e.role, e.skill, String(e.id).startsWith('mkt_') ? Math.max(.7, Math.min(1.5, e.wage / old || 1)) : 1);
      if ('hireFee' in e) e.hireFee = Math.round(e.wage * D.WAGE.fee);
    }
    if (save.staff.some(e => e?.wage > 0)) save.payGrace = Date.now() + 24 * 3600e3;   // for a day unpaid wages cost no loyalty; told once the diner is on screen (tellPay)
  }
  // Names and pictures were drawn apart before v13.60. The picture stays; a name that belongs to another one is changed, once.
  function matchStaffNames(save) {
    if (save.staffNamesV) return;
    save.staffNamesV = 1;
    const all = [...save.staff, ...save.staffMarket.list].filter(e => String(e?.id).startsWith('mkt_') && D.STAFF_NAMES[e.spriteId]);
    const fits = e => D.STAFF_NAMES[e.spriteId].includes(String(e.name).split('#')[0]);
    const used = new Set(all.filter(fits).map(e => e.name)), given = {};
    all.forEach((e, i) => { if (!fits(e)) e.name = given[e.id] ??= staffName(e.spriteId, used, i); });   // someone hired is in both lists
  }

  // The special staff that may be offered now: opened (every kind in a save with everything open) and not employed yet.
  const specialsOpen = () => D.SPECIAL_STAFF.filter(k => (allOpen() || dinerLevel() >= k.level) && !state.staff.some(e => e.perk === k.id));
  // The best ability the market rolls: limited by the diner's level, except in a save with everything open.
  const talentTop = () => allOpen() ? D.CREW_TOP : D.talentCap(dinerLevel());
  // One line for a special worker's skill, on the market card, the staff page and the card of a hired one.
  const perkLine = e => { const k = e.perk && specialOf(e.perk); return k ? `<div class="perk-line">${_t('特')} · ${k.skill}</div>` : ''; };

  function generateStaffCandidate(role, rep, idx, usedNames, kind) {
    const pool = D.STAFF_POOL || {};
    const looks = role === 'chef' ? (D.CHEF_LOOKS || [0, 1, 5, 14]) : (D.WAITER_LOOKS || [2, 3, 6, 10, 12]);
    const traits = (role === 'chef' ? pool.chefTraits : pool.waiterTraits) || [{ tag: _t('多面手'), skillDelta: 0, greetDelta: 0, staminaDelta: 0, wageMul: 1, desc: _t('踏实肯干') }];
    // The picture first, then a name that suits it. Looks whose names are all taken wait. A special worker has a picture and name of his own.
    const free = looks.filter(l => D.STAFF_NAMES[l].some(n => !usedNames.has(n))), from = free.length ? free : looks;
    const spriteId = kind ? kind.look[role] : from[Math.floor(Math.random() * from.length)], name = kind ? kind.name : staffName(spriteId, usedNames, idx);
    const trait = kind ? { tag: _t('特'), skillDelta: 0, greetDelta: 0, staminaDelta: 0, wageMul: kind.wage, desc: _t('身怀绝活') } : traits[Math.floor(Math.random() * traits.length)];
    const perk = kind ? { perk: kind.id } : {}, top = talentTop();
    // Reputation lifts the whole pool: both jobs reach Lv.10 in a famous diner, as far as the diner's level lets them.
    const repBonus = Math.min(6, Math.floor((rep || 0) / 200));
    const staminaMax = Math.max(45, Math.min(95, 55 + Math.floor(Math.random() * 25) + (trait.staminaDelta || 0)));
    if (role === 'chef') {
      const skill = Math.max(1, Math.min(D.UPGRADES.chef.max, top, 1 + repBonus + Math.floor(Math.random() * 3) + (trait.skillDelta || 0)));
      const wage = D.staffWage(role, skill, trait.wageMul);
      const hireFee = Math.round(wage * D.WAGE.fee);
      return { id: `${kind ? 'spc' : 'mkt'}_chef_${Date.now()}_${idx}`, role, name, ico: '👨‍🍳', spriteId, trait: trait.tag, desc: _t`${trait.desc} · 体力上限 ${staminaMax}`, skill, staminaMax, wage, hireFee, hired: false, ...perk };
    }
    const skill = Math.min(D.CREW_TOP, top, 1 + repBonus + Math.floor(Math.random() * 6));
    const greetBonus = Math.max(0.2, Math.min(0.9, Number((0.3 + skill * 0.05 + (trait.greetDelta || 0)).toFixed(2))));
    const wage = D.staffWage(role, skill, trait.wageMul);
    const hireFee = Math.round(wage * D.WAGE.fee);
    return { id: `${kind ? 'spc' : 'mkt'}_waiter_${Date.now()}_${idx}`, role, name, ico: '🏃', spriteId, trait: trait.tag, desc: _t`${trait.desc} · 招待 +${Math.round(greetBonus * 100)}% · 体力 ${staminaMax}`, skill, greetBonus, staminaMax, wage, hireFee, hired: false, ...perk };
  }

  function ensureStaffMarket(force = false) {
    const hourIdx = Math.floor(Date.now() / 3600000);
    if (!state.staffMarket || typeof state.staffMarket !== 'object') state.staffMarket = { hourIdx: -1, list: [] };
    if (!force && state.staffMarket.hourIdx === hourIdx && Array.isArray(state.staffMarket.list) && state.staffMarket.list.length >= 4) return;
    const used = new Set(state.staff.map(s => s.name));
    const list = [];
    for (let i = 0; i < 3; i++) list.push(generateStaffCandidate('chef', state.rep, i, used));
    for (let i = 0; i < 3; i++) list.push(generateStaffCandidate('waiter', state.rep, i + 3, used));
    // At most one special worker an hour (marked 特): of the kinds that are open and not employed.
    const kinds = specialsOpen(), kind = kinds[Math.floor(Math.random() * kinds.length)];
    if (kind) list.push(generateStaffCandidate(kind.roles[Math.floor(Math.random() * kind.roles.length)], state.rep, 6, used, kind));
    state.staffMarket = { hourIdx, list };
    saveState();
  }

  // The boss looks at the crew as a manager: who is shown (job, shift) and in what order. The choice is kept in the save.
  // Value: the market pay for that skill against what this worker is paid; above 1 is cheaper than the market.
  const CREW_ROLES = [['', _t('全部职业')], ['chef', _t('厨师')], ['waiter', _t('服务员')]];
  const CREW_SHIFTS = [['', _t('全部班次')], ['morning', _t('☀️ 早班')], ['evening', _t('🌙 晚班')], ['both', _t('两班')], ['none', _t('未排班')]];
  const crewInShift = (e, k) => !k || (k === 'morning' ? !!e.shiftMorning : k === 'evening' ? !!e.shiftEvening : k === 'both' ? !!(e.shiftMorning && e.shiftEvening) : !e.shiftMorning && !e.shiftEvening);
  const CREW_SORTS = {
    hire: { name: _t('聘用顺序'), up: _t('先聘 → 后聘'), down: _t('后聘 → 先聘'), dir: 1, of: (e, i) => i },
    skill: { name: _t('能力'), of: e => e.skill || 0 },
    wage: { name: _t('薪水'), of: e => e.wage || 0 },
    value: { name: _t('性价比'), of: e => e.wage > 0 && D.WAGE[e.role] ? D.staffWage(e.role, e.skill || 1) / e.wage : 0 },
    loyalty: { name: _t('忠诚'), of: e => e.loyalty || 0 },
    stamina: { name: _t('体力'), of: e => e.stamina || 0 }
  };
  function crewView() {
    const v = state.crewView && typeof state.crewView === 'object' ? state.crewView : (state.crewView = {});
    if (!CREW_ROLES.some(([k]) => k === v.role)) v.role = '';
    if (!CREW_SHIFTS.some(([k]) => k === v.shift)) v.shift = '';
    if (!CREW_SORTS[v.sort]) v.sort = 'hire';
    if (v.dir !== 1 && v.dir !== -1) v.dir = CREW_SORTS[v.sort].dir || -1;
    // A filter that now matches nobody (someone left or was fired) goes back to all.
    if (!state.staff.some(e => !v.role || e.role === v.role)) v.role = '';
    if (!state.staff.some(e => (!v.role || e.role === v.role) && crewInShift(e, v.shift))) v.shift = '';
    return v;
  }
  // Who stands on each shift. A shift without a chef or a waiter makes the boss cook or serve.
  function crewCover() {
    return [['morning', _t('☀️ 早班')], ['evening', _t('🌙 晚班')]].map(([k, name]) => {
      const on = state.staff.filter(e => crewInShift(e, k)), chefs = on.filter(e => e.role === 'chef').length, waiters = on.length - chefs;
      const short = !chefs || !waiters;
      return `<span class="crew-cover${short ? ' short' : ''}">${name}${_t`：厨师 ${chefs} · 服务员 ${waiters}`}${short ? _t('（缺人，老板顶上）') : ''}</span>`;
    }).join('');
  }
  // Every number on a key says how many are listed after pressing it, so each row counts within the choice of the other row.
  function crewBar(v, shown) {
    const chip = (key, val, label, count) => `<button class="${v[key] === val ? 'on' : ''}" aria-pressed="${v[key] === val}" data-crew-${key}="${val}" ${count || v[key] === val ? '' : 'disabled'}>${label} ${count}</button>`;
    const roleRow = CREW_ROLES.map(([k, n]) => chip('role', k, n, state.staff.filter(e => (!k || e.role === k) && crewInShift(e, v.shift)).length)).join('');
    const shiftRow = CREW_SHIFTS.map(([k, n]) => chip('shift', k, n, state.staff.filter(e => (!v.role || e.role === v.role) && crewInShift(e, k)).length)).join('');
    const s = CREW_SORTS[v.sort], order = v.dir === 1 ? (s.up || _t('低 → 高')) : (s.down || _t('高 → 低'));
    const sortRow = Object.entries(CREW_SORTS).map(([k, o]) => `<button class="${v.sort === k ? 'on' : ''}" aria-pressed="${v.sort === k}" data-crew-sort="${k}">${o.name}${v.sort === k ? (v.dir === 1 ? ' ↑' : ' ↓') : ''}</button>`).join('');
    // Pay is due once an hour for whoever has a shift, the same for one shift or both. Who is off the rota costs nothing.
    const pay = list => list.reduce((sum, e) => sum + (e.shiftMorning || e.shiftEvening ? e.wage || 0 : 0), 0), all = state.staff.length;
    const wages = shown.length < all ? _t`显示 ${shown.length} 人，全店共 ${all} 人 · 每小时薪水：这 ${shown.length} 人 ${COIN}${pay(shown)}，全店 ${COIN}${pay(state.staff)}` : _t`全店共 ${all} 人 · 每小时薪水 ${COIN}${pay(state.staff)}`;
    return `<div class="filter-bar crew-bar">
      <div class="filter-row">${roleRow}</div>
      <div class="filter-row">${shiftRow}</div>
      <div class="filter-row crew-sort"><span>${_t('排序')}</span>${sortRow}</div>
      <div class="filter-note">${_t`${s.name}：${order}（再点一次反转）`} · ${wages}</div>
    </div>`;
  }
  function renderCrewPane() {
    const pane = $('restCrewPane');
    const info = getShiftInfo();
    const shiftLabel = info.shift === 'morning' ? _t`☀️ 早班 (00–29分 · 余 ${info.leftMin} 分)` : _t`🌙 晚班 (30–59分 · 余 ${info.leftMin} 分)`;
    const bossRole = hasFullStaff() ? _t('🧾 专职柜台收银（厨师+服务员均已当值）') : _t('🍳 兼任后厨/服务（结账需回柜台，客人结账有2倍耐心）');
    const v = crewView(), sorter = CREW_SORTS[v.sort];
    // idx stays the place in state.staff: the shift and fire keys act on that place, whatever the order on screen.
    const rows = state.staff.map((emp, idx) => ({ emp, idx, key: sorter.of(emp, idx) }))
      .filter(r => (!v.role || r.emp.role === v.role) && crewInShift(r.emp, v.shift))
      .sort((a, b) => (a.key - b.key) * v.dir || a.idx - b.idx);
    const hiredHtml = state.staff.length ? rows.map(({ emp, idx }) => {
      const restLeft = !emp.onDuty && emp.restStartMin !== null ? Math.max(0, (emp.restNeedMin || 20) - (info.totalMin - emp.restStartMin)) : 0;
      const statusTxt = emp.onDuty ? _t('🟢 当值中') : (restLeft > 0 ? _t`💤 休息恢复中 (余 ${restLeft} 分)` : _t('✨ 已休息满血'));
      const sp = emp.spriteId != null ? emp.spriteId : (emp.role === 'chef' ? 0 : 2);
      return _t`
        <div class="staff-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="staff-sprite-thumb" style="background-position:${spriteThumbPos(sp)};"></div>
              <div>
                <b>${emp.name} <small style="color:var(--amber);">(${emp.role === 'chef' ? _t('厨师 厨艺') + emp.skill : _t('服务员 Lv.') + emp.skill + ' · ' + luring(emp.skill)})</small></b>
                <div style="font-size:11px;color:var(--muted);">${emp.trait ? `[${emp.trait}] · ` : ''}日薪 ${COIN}${emp.wage}/小时</div>${perkLine(emp)}
              </div>
            </div>
            <span style="flex:none;font-size:12px;color:${emp.onDuty ? '#9ef0aa' : 'var(--muted)'};">${statusTxt}</span>
          </div>
          <div style="font-size:12px;color:var(--muted);">${emp.unpaidDebt ? _t('<b style="color:var(--rose);">曾拖欠薪水（下次上班心情减半）</b>') : _t('薪资正常')}</div>
          <div class="stat-bars">
            <div class="stat-bar-item">体力 ${emp.stamina}/100<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${emp.stamina}%;background:#57d8dc;"></div></div></div>
            <div class="stat-bar-item">心情 ${emp.mood}/100<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${emp.mood}%;background:#ffb648;"></div></div></div>
            <div class="stat-bar-item">忠诚 ${emp.loyalty}/100<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${emp.loyalty}%;background:#72cf82;"></div></div></div>
          </div>
          <div class="shift-toggles">
            <button class="pill-btn ${emp.shiftMorning ? 'on' : ''}" aria-pressed="${!!emp.shiftMorning}" data-s-morn="${idx}" ${emp.perk === 'night' ? 'disabled' : ''}>☀️ 早班</button>
            <button class="pill-btn ${emp.shiftEvening ? 'on' : ''}" aria-pressed="${!!emp.shiftEvening}" data-s-eve="${idx}">🌙 晚班</button>
            <button class="pill-btn danger" style="margin-left:auto;" data-s-fire="${idx}">解雇</button>
          </div>
        </div>
      `;
    }).join('') : _t`<div style="font-size:13px;color:var(--muted);padding:8px 0;">暂无已聘请员工，目前由老板亲自掌勺与收银。去「人才招聘」请人。</div>`;
    pane.innerHTML = _t`
      <div class="shift-banner">
        <div><b>⏱ ${shiftLabel}</b><div style="font-size:12px;color:var(--muted);margin-top:2px;">${bossRole}</div></div>
      </div>
      <div class="sub-head" style="margin-top:0;">已聘请员工 (${state.staff.length})</div>
      ${(state.staff.length ? `<div class="crew-covers">${crewCover()}</div>` : '') + (state.staff.length > 1 ? crewBar(v, rows.map(r => r.emp)) : '') + hiredHtml}
    `;
    pane.querySelectorAll('[data-crew-role],[data-crew-shift]').forEach(b => {
      b.onclick = () => {
        if ('crewRole' in b.dataset) v.role = b.dataset.crewRole; else v.shift = b.dataset.crewShift;
        saveState(); renderCrewPane();
      };
    });
    pane.querySelectorAll('[data-crew-sort]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.crewSort;
        if (v.sort === k) v.dir = -v.dir; else { v.sort = k; v.dir = CREW_SORTS[k].dir || -1; }
        saveState(); renderCrewPane();
      };
    });
    if (!state.staff.length) {
      const link = document.createElement('button');
      link.className = 'craft-btn crew-recruit';
      link.textContent = _t('去人才招聘');
      link.onclick = () => showPage('rest', 'hire');
      pane.appendChild(link);
    }
    pane.querySelectorAll('[data-s-morn]').forEach(b => {
      b.onclick = () => {
        const emp = state.staff[Number(b.dataset.sMorn)];
        if (!emp || emp.perk === 'night') return;
        emp.shiftMorning = !emp.shiftMorning; noteGuide('shift');
        stepStaffMinutes(); saveState(); renderCrewPane();
      };
    });
    pane.querySelectorAll('[data-s-eve]').forEach(b => {
      b.onclick = () => {
        const emp = state.staff[Number(b.dataset.sEve)];
        if (!emp) return;
        emp.shiftEvening = !emp.shiftEvening; noteGuide('shift');
        stepStaffMinutes(); saveState(); renderCrewPane();
      };
    });
    pane.querySelectorAll('[data-s-fire]').forEach(b => {
      b.onclick = () => {
        const idx = Number(b.dataset.sFire), emp = state.staff[idx];
        if (!emp || !tapTwice('fire' + emp.uid, _t`解雇后签约费不退。3 秒内再点一次「解雇」，让 ${emp.name} 离开`)) return;
        state.staff.splice(idx, 1);
        saveState(); renderCrewPane();
        toast(_t`已解雇 ${emp.name}`);
      };
    });
  }
  function renderHirePane() {
    ensureStaffMarket(false);
    const pane = $('restHirePane');

    const marketList = state.staffMarket?.list || [];
    const marketHtml = marketList.map(tpl => {
      const hired = !!tpl.hired || state.staff.some(e => e.id === tpl.id);
      const can = !hired && state.gold >= tpl.hireFee;
      const chef = tpl.role === 'chef';
      return `
        <div class="candidate ${tpl.role}">
          <div class="staff-sprite-thumb" style="background-position:${spriteThumbPos(tpl.spriteId)};"></div>
          <div class="candidate-bio">
            <strong>${tpl.name}</strong> <small>${tpl.trait || _t('普通')}</small>
            <b>${chef ? _t('厨师 · 厨艺 ') : _t('服务员 · Lv.')}${tpl.skill}${chef ? '' : ' · ' + luring(tpl.skill)}</b>
            <div>${tpl.desc}</div>${perkLine(tpl)}
          </div>
          <div class="contract">
            <span>${_t('签约费')}<b>${COIN}${tpl.hireFee}</b></span>
            <span>${_t('日薪（每小时）')}<b>${COIN}${tpl.wage}</b></span>
            <button class="craft-btn ${hired ? 'built' : ''}" data-hire="${tpl.id}" ${hired ? '' : `data-fee="${tpl.hireFee}"`} ${can ? '' : 'disabled'}>${hired ? _t('已聘请') : _t('聘请')}</button>
          </div>
        </div>
      `;
    }).join('');

    const secLeft = 3600 - (Math.floor(Date.now() / 1000) % 3600);
    const minLeft = Math.floor(secLeft / 60);
    pane.innerHTML = _t`
      <div class="rep-box"><span><i class="coin rep"></i>名声：<b>${state.rep}</b></span><span>客人期望厨艺 ≥ <b>${D.getExpectedChefSkill(state.rep)}</b></span></div>
      <div class="sub-head" style="display:flex;justify-content:space-between;align-items:center;">
        <span>随机人才市场（${minLeft}分后自动刷新）</span>
        <button class="pill-btn amber" id="btnRefreshStaff" ${state.gold >= 50 ? '' : 'disabled'}>🔄 刷新 ${COIN}50</button>
      </div>
      <div class="card-list">${marketHtml}</div>
    `;
    filterCards(pane, '.candidate', [['chef', _t('厨师')], ['waiter', _t('服务员')]]);
    const refreshBtn = $('btnRefreshStaff');
    if (refreshBtn) {
      refreshBtn.onclick = () => {
        if (state.gold < 50) { toast(_t('金币不足 50')); return; }
        state.gold -= 50; book('big', 50);
        ensureStaffMarket(true);
        cue('make'); updateHUD(); renderHirePane();
      };
    }
    pane.querySelectorAll('[data-hire]').forEach(b => {
      b.onclick = () => {
        const tpl = (state.staffMarket?.list || []).find(t => t.id === b.dataset.hire);
        if (!tpl || tpl.hired || state.staff.some(e => e.id === tpl.id) || state.gold < tpl.hireFee) return;
        state.gold -= tpl.hireFee; book('big', tpl.hireFee);
        tpl.hired = true;
        const cur = getShiftInfo();
        state.staff.push({
          uid: state.nextUid++, id: tpl.id, role: tpl.role, name: tpl.name, ico: tpl.ico,
          trait: tpl.trait || '', skill: tpl.skill, greetBonus: tpl.greetBonus || 0,
          staminaMax: tpl.staminaMax || 100, wage: tpl.wage, spriteId: tpl.spriteId,
          stamina: 100, mood: 100, loyalty: 100,
          shiftMorning: cur.shift === 'morning' && tpl.perk !== 'night', shiftEvening: cur.shift === 'evening' || tpl.perk === 'night',
          onDuty: tpl.perk !== 'night' || cur.shift === 'evening', ...(tpl.perk ? { perk: tpl.perk } : {}), restStartMin: null, restNeedMin: 20, unpaidDebt: false, lastPaidDay: cur.dayIdx
        });
        cue('coin'); saveState(); updateHUD(); renderHirePane();
        toast(_t`成功聘请 ${tpl.name}！`);
        lockIn(true); tellFeatures();   // the first chef opens the lab
        if (tpl.role === 'chef') window.RIFT_STORY?.soon('trial');
      };
    });
  }

  const priceOf = dish => D.getMenuPrice(dish, state.menu[dish.id], state.rep);

  const soldInMarket = dish => Object.keys(dish.materials || {}).every(id => D.ITEMS[id]?.tier <= D.AUTO_BUY.maxTier);
  const marketCost = dish => Object.entries(dish.materials || {}).reduce((sum, [id, n]) => sum + D.getMerchantSellPrice(id, 2) * n, 0);

  // Deleting a dish is for good. A Collection recipe is a find of its own that cannot come a second time, so it can only be taken off sale.
  // Orders already taken carry their own price and stages, so the kitchen finishes them.
  const canDrop = dish => !D.UR_RECIPES.some(r => r.id === dish.id);
  let dropAsk = '';                                            // the dish whose card asks "really?"; redrawing the page keeps it
  function dropDish(id) {
    const dish = state.dishes.find(d => String(d.id) === id);
    if (!dish || !canDrop(dish)) return;
    window.RIFT_SOCIAL?.dropped(dish, state.menu[id] ? priceOf(dish) : 0);
    state.dishes = state.dishes.filter(d => d !== dish);
    delete state.menu[id];
    if (lab.last?.dish.id === dish.id) lab.last = null;        // the lab's result page would show a dish without a price
    dropAsk = '';
    saveState(); updateHUD(); renderRestaurantMenu();
    toast(_t`已遗忘「${dish.name}」`);
  }


  // The player's own dishes can get another name at any time. Collection recipes and dishes learned from other diners keep theirs.
  const canRename = dish => !dish.isUR && !dish.learnedFrom && canDrop(dish);
  async function renameDish(id) {
    const find = () => state.dishes.find(d => String(d.id) === id && canRename(d));
    if (!find()) return;
    const typed = await ASK.text({ title: _t('给这道菜改名'), text: _t('最多 24 个字'), value: find().name, max: 24, yes: _t('改名') });
    const dish = find(), name = plainName(typed).trim().slice(0, 24);
    if (!dish || !name || name === dish.name) return;
    window.RIFT_SOCIAL?.renamed(dish, state.menu[id] ? priceOf(dish) : 0);
    dish.name = name; _t.own?.(name);
    for (const s of state.seats) if (s?.dishId === dish.id) s.dishName = name;   // orders already taken show the new name too
    noteGuide('rename_dish');
    saveState(); renderRestaurantMenu();
    toast(_t`已改名为「${name}」`);
  }

  // Dishes opened since the last search or filter. They stay in the list even when a change (pausing, a new name) means they no
  // longer match, so the list does not move and the same key can take the change back.
  const menuKept = new Set();
  const MENU_SORTS = [['', _t('默认顺序')], ['edible-down', _t('可食高→低')], ['edible-up', _t('可食低→高')], ['dark-down', _t('污染高→低')], ['dark-up', _t('污染低→高')]];
  function lineStars(dish) {
    const good = dish.edibleStars || 0, dark = dish.darkStars || 0, part = (icon, n) => `<i${n ? '' : ' class="none"'}><i>${icon}</i>×${n}</i>`;
    return { html: part('🍊', good) + part(SKULL_SVG, dark), words: good > 5 ? _t`可食星级 ${good}/6，暗黑星级 ${dark}/5` : _t`可食星级 ${good}/5，暗黑星级 ${dark}/5` };
  }
  // Opens the price page on one dish. A search or filter that hides it is cleared; the order of the list stays.
  function openMenuDish(id) {
    const board = $('menuBoard'), list = board.querySelector('.dish-list');
    board.dataset.pick = String(id);
    showPage('menu', 'price');
    $('restMenuPane').scrollTop = 0;
    const row = list.querySelector('[aria-pressed="true"]');
    if (row) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - (list.clientHeight - row.offsetHeight) / 2;
  }
  // The list lives outside the editor so price changes never reset its scroll or search.
  // Only a new search, filter or order goes back to the top.
  function menuSelection(board, equipOk) {
    const list = board.querySelector('.dish-list'), query = board.querySelector('input'), sort = board.querySelector('.sort-key');
    const filter = board.querySelector('.drop-key'), SHOWN = [['', _t('全部')], ['on', _t('在售')], ['off', _t('暂停')]];
    query.placeholder = _t('搜索菜名');
    query.setAttribute('aria-label', query.placeholder);
    PICK.fill(filter, SHOWN, filter.value, _t('贩卖状态'));
    PICK.fill(sort, MENU_SORTS, sort.value, _t('排序'));
    const dishes = state.dishes;
    board.hidden = !dishes.length;
    if (!dishes.length) { query.value = ''; PICK.fill(filter, SHOWN, ''); PICK.fill(sort, MENU_SORTS, ''); menuKept.clear(); list.replaceChildren(); board.lastRows = null; return []; }
    const refresh = () => {
      $('restMenuPane').scrollTop = 0;
      list.scrollTop = 0;
      board.at = 0;
      menuKept.clear();
      dropAsk = '';
      renderRestaurantMenu();
    };
    query.oninput = filter.onchange = sort.onchange = refresh;
    const term = query.value.trim().toLowerCase();
    const matches = dishes.filter(d => menuKept.has(String(d.id)) || (!term || d.name.toLowerCase().includes(term)) &&
      (!filter.value || !!state.menu[d.id]?.active === (filter.value === 'on')));
    if (sort.value) {
      const [by, way] = sort.value.split('-'), stars = d => d[by + 'Stars'] || 0;
      matches.sort((a, b) => way === 'up' ? stars(a) - stars(b) : stars(b) - stars(a));
    }
    // A deleted dish hands over to the one that moves into its place.
    const current = matches.find(d => String(d.id) === board.dataset.pick) || matches[Math.min(board.at || 0, matches.length - 1)];
    const id = current ? String(current.id) : '';
    if (board.dataset.pick !== id) {
      board.dataset.pick = id;
      $('restMenuPane').scrollTop = 0;
    }
    board.at = Math.max(0, matches.indexOf(current));
    if (id) menuKept.add(id);
    board.querySelector('output').textContent = matches.length + ' / ' + dishes.length;
    board.classList.toggle('short-menu', matches.length < 3);
    const rows = matches.map(d => {
      const active = state.menu[d.id]?.active;
      const issue = !equipOk(d) ? _t('缺设备') : !canCookDishFromVault(d) ? _t('缺料') : '';
      const status = active ? issue || _t('在售') : _t('暂停');
      return [d.id, d.name, status, !active ? 'paused' : issue ? 'short' : '', D.money(priceOf(d)), d === current, lineStars(d)];
    });
    // Restaurant ticks should not replace a list under the player's finger.
    const key = JSON.stringify(rows);
    if (key === board.lastRows) return current ? [current] : [];
    board.lastRows = key;
    const fragment = document.createDocumentFragment();
    for (const [id, title, label, tone, amount, selected, rating] of rows) {
      const row = document.createElement('button');
      row.className = 'dish-line';
      row.dataset.pick = String(id);
      row.setAttribute('aria-pressed', String(selected));
      const stars = document.createElement('span'), name = document.createElement('strong'), status = document.createElement('small'), price = document.createElement('b');
      stars.className = 'line-stars';
      stars.setAttribute('role', 'img');
      stars.setAttribute('aria-label', rating.words);
      stars.innerHTML = rating.html;
      name.textContent = title;
      status.textContent = label;
      status.className = tone;
      price.textContent = amount;
      row.append(stars, name, status, price);
      fragment.append(row);
    }
    if (!matches.length) fragment.append(_t('没有匹配的菜品'));
    const top = list.scrollTop;
    list.replaceChildren(fragment);
    list.scrollTop = top;
    list.onclick = e => {
      const row = e.target.closest('[data-pick]');
      if (!row || row === board) return;
      board.dataset.pick = row.dataset.pick;
      dropAsk = '';
      renderRestaurantMenu();
      $('restMenuPane').scrollTop = 0;
    };
    return current ? [current] : [];
  }

  // One key for every dish, also those off sale. With more fame the limits rise, and it can be pressed again.
  function paintTopAll() {
    const key = $('btnTopAll'), limitOf = d => D.getPriceLimit(d, state.rep), cheap = state.dishes.filter(d => priceOf(d) < limitOf(d));
    if (!key) return;
    key.disabled = !cheap.length;
    key.textContent = cheap.length ? _t`全部设为最高（${cheap.length} 道）` : _t('全部已是最高价');
    key.onclick = () => {
      for (const d of cheap) (state.menu[d.id] ||= { active: false, price: 20 }).price = limitOf(d);
      noteGuide('price'); cue('coin'); saveState(); renderRestaurantMenu();
      toast(_t`${cheap.length} 道菜都调到最高价`);
    };
  }
  function renderRestaurantMenu() {
    paintTopAll();
    const lb = getLayoutBonuses(), maxSeats = tableCount(), vesselCount = getTotalVesselsInVault();
    let html = '';
    const equipOk = d => !missingStations(dishMethods(d)).length;
    const menuPane = $('restMenuPane');
    const board = menuPane.parentElement?.querySelector('#menuBoard');
    const editing = board ? menuSelection(board, equipOk) : state.dishes;
    const expanded = new Set(Array.from(menuPane.querySelectorAll('.dish-stock[open]'), el => el.dataset.stockId));
    const sellable = getActiveMenuDishes().filter(equipOk);
    const totalPortions = sellable.reduce((sum, d) => sum + portionsOf(d), 0);
    if (!state.autoClose && sellable.length > 0 && totalPortions < Math.min(maxSeats, vesselCount)) {
      html += `<div class="rec-desc" style="color:#ffbd6b;">` + _t`⚠️ 可售食材仅够 ${totalPortions} 份。客人点不到菜会离开，还会扣名声。可以打开「缺料自动停业」` + `</div>`;
    }
    html += skipNote();
    const autoShut = state.shut === true;
    html += _t`<div class="rep-box" style="font-size:12px;"><span>${autoShut ? '🔒' : '🍽️'} <b>缺料自动停业</b><small>无菜时暂停接客，保住名声。补料后恢复。</small></span><button class="pill-btn ${state.autoClose ? 'ok' : ''}" id="btnAutoClose" aria-pressed="${state.autoClose}">${state.autoClose ? (autoShut ? _t('停业中') : _t('已开启')) : _t('已关闭')}</button></div>`;
    const wireAutoClose = () => { if ($('btnAutoClose')) $('btnAutoClose').onclick = () => { state.autoClose = !state.autoClose; noteGuide('autoclose'); saveState(); renderRestaurantMenu(); }; };
    if (!state.dishes.length) {
      $('restMenuPane').querySelectorAll('canvas[data-plate]').forEach(cv => { cv.width = 0; });   // phones free the old picture at once
      $('restMenuPane').innerHTML = html + _t`<div style="font-size:14px;color:var(--muted);">尚无已研发或发现的菜品，去「菜品实验」做菜，或去「探险」发现 收藏菜谱！</div>` + `<button class="craft-btn" id="btnFirstDish" style="width:100%;margin-top:12px;">${_t('去做一道菜')}</button>`;
      $('btnFirstDish').onclick = () => showPage('menu', 'lab');
      wireAutoClose();
      return;
    }
    html += _t`
      <details class="rule-fold menu-help"><summary>接单耐心与遗忘菜谱</summary><p>接单后排队、走动、烹调均消耗耐心，出锅即停。装潢和家具可减慢消耗。超时会扣名声，已下锅的食材也没了，还没下锅的退回仓库。可以遗忘自己研发或学来的菜谱，收藏菜谱只能暂停贩卖。</p></details>
      <div class="card-list">
        ${editing.map(d => {
          const m = state.menu[d.id] || { active: false, price: 20 };
          const hasMat = canCookDishFromVault(d);
          const methods = dishMethods(d), missing = missingStations(methods);
          const stages = kitchenPlan(methods, lb);
          const dishMax = D.getDishMaxPrice(d), limit = D.getPriceLimit(d, state.rep), price = priceOf(d);
          const mats = Object.entries(d.materials || {}).map(([k, n]) => `<span class="dish-mat">${D.rarity(D.ITEMS[k].tier)}<span>${_t`${itemIco(D.ITEMS[k])}${D.ITEMS[k].name}×${n}(余${state.vault[k]||0})`}</span></span>`).join(' ') || _t('⚠️ 配方没有食材记录，请重新研发');
          const asking = dropAsk === String(d.id);
          const dropKey = canDrop(d) ? `<button class="text-key" data-drop-dish="${d.id}" aria-expanded="${asking}">${_t('遗忘')}</button>` : '';
          const nameKey = canRename(d) ? ` <button class="text-key" data-rename-dish="${d.id}">${_t('改名')}</button>` : '';
          const dropBox = asking ? _t`<div class="drop-ask"><p>确定遗忘「${d.name}」？遗忘后无法恢复菜谱。已点的单会照常做完。${window.RIFT_SOCIAL?.lostForGood(d) ? _t('这道菜是在别家学来的，不能在那里再学一次。') : ''}</p><button class="pill-btn danger" data-drop-yes="${d.id}">确认遗忘</button><button class="pill-btn" data-drop-no>保留</button></div>` : '';
          return _t`
            <div class="card-row ${d.isUR ? 'ur' : (m.active ? 'done' : '')}">
              <div class="rec-info">
                <div class="dish-top">
                  ${plateHtml(d, 104, true)}
                  <div class="dish-facts">
                    <div class="rec-title">${(d.isUR ? D.rarity(d.tier) + ' ' : '')}${d.name + nameKey} <span style="font-size:13px;color:var(--muted);">(Lv.${d.reqLevel})${missing.length ? "" : _t(" · 烹调 ") + stages.at(-1).end + _t(" 秒 · 基础耐心 ") + D.patienceSeconds(methods.length, state.upgrades.chef) + _t(" 秒")}</span></div>
                    ${starCorner(d)}
                    ${missing.length ? '' : `<div class="rec-desc">${stages.map(x => stationDefs.get(x.id)?.name || _t('备料')).join(' → ')}</div>`}
                  </div>
                </div>
                ${missing.length ? _t`<div class="rec-cost" style="color:#ffd392">暂停接单 · 请摆放：${missing.join(_t('；'))}</div>` : ''}
                <details class="dish-stock" data-stock-id="${d.id}" ${expanded.has(String(d.id)) ? 'open' : ''}><summary>${hasMat ? _t('食材') : _t('缺料 · 食材')}</summary>
                <div class="rec-cost" style="color:${hasMat ? '#c7d6e6' : '#ff9da8" data-lack="1'}">${mats}</div></details>
                ${limit < dishMax ? _t`<div style="font-size:12px;color:var(--amber);margin-top:3px;"><i class="coin rep"></i>名声不足，现在最高卖 ${limit}。名声提升后最高可卖 ${dishMax}</div>` : ''}
                <div class="price-strip">
                  <button class="pill-btn ${m.active ? 'ok' : ''}" data-toggle-dish="${d.id}">${m.active ? (missing.length ? _t('补齐后开卖') : _t('✓ 贩卖中')) : _t('暂停贩卖')}</button>
                  <span style="font-size:13px;">卖价</span>
                  <input class="price-input" aria-label="卖价" type="number" min="1" max="${limit}" value="${price}" data-price-dish="${d.id}" />
                  <span style="font-size:13px;">${COIN}</span>
                  <button class="pill-btn" data-price-top="${d.id}" ${price >= limit ? 'disabled' : ''}>设为最高<b>${D.money(limit)}</b></button>
                </div>
                <div class="dish-foot"><button class="auto-buy" role="checkbox" aria-checked="${m.auto !== false}" data-auto-dish="${d.id}" ${m.active ? '' : 'disabled'}><i aria-hidden="true"></i><span>自动购买材料 <small>${!m.active ? _t('没有贩卖，不会买') : !hasHiredChef() ? _t('聘请厨师后生效') : soldInMarket(d) ? _t`市价每份约 ${marketCost(d)} 金币` : _t('有些食材市场不卖')}</small></span></button>${dropKey}</div>${dropBox}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    const keepHelp = menuPane.querySelector('.menu-help')?.open;
    menuPane.innerHTML = html;
    if (keepHelp) menuPane.querySelector('.menu-help').open = true;
    wirePlates(menuPane);
    menuPane.querySelectorAll('[data-zoom-dish]').forEach(b => { b.onclick = () => zoomDish(b.dataset.zoomDish); });
    wireAutoClose();
    $('restMenuPane').querySelectorAll('[data-toggle-dish]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.toggleDish;
        if (!state.menu[id]) state.menu[id] = { active: true, price: 20 };
        else state.menu[id].active = !state.menu[id].active;
        noteGuide('menu_toggle');
        saveState(); renderRestaurantMenu();
      };
    });
    $('restMenuPane').querySelectorAll('[data-auto-dish]').forEach(b => {
      b.onclick = () => {
        const m = state.menu[b.dataset.autoDish];
        if (!m) return;
        m.auto = m.auto === false;
        saveState(); renderRestaurantMenu();
      };
    });
    $('restMenuPane').querySelectorAll('[data-drop-dish]').forEach(b => {
      b.onclick = () => { dropAsk = dropAsk === b.dataset.dropDish ? '' : b.dataset.dropDish; renderRestaurantMenu(); $('restMenuPane').querySelector('.drop-ask')?.scrollIntoView({ block: 'nearest' }); };
    });
    $('restMenuPane').querySelectorAll('[data-rename-dish]').forEach(b => { b.onclick = () => renameDish(b.dataset.renameDish); });
    $('restMenuPane').querySelectorAll('[data-drop-no]').forEach(b => { b.onclick = () => { dropAsk = ''; renderRestaurantMenu(); }; });
    $('restMenuPane').querySelectorAll('[data-drop-yes]').forEach(b => { b.onclick = () => dropDish(b.dataset.dropYes); });
    $('restMenuPane').querySelectorAll('[data-price-dish]').forEach(inp => {
      inp.onchange = () => {
        const id = inp.dataset.priceDish;
        if (!state.menu[id]) state.menu[id] = { active: true, price: 20 };
        const dish = state.dishes.find(d => String(d.id) === id), max = D.getPriceLimit(dish, state.rep);
        const want = Math.max(1, Math.floor(Number(inp.value)) || 1);
        state.menu[id].price = Math.min(max, want); noteGuide('price');
        if (want > max) toast(_t('这道菜最高卖 ') + max + (max < D.getDishMaxPrice(dish) ? _t(' 金币（名声提升后可以更高）') : _t(' 金币（由食材和星级决定）')));
        saveState(); renderRestaurantMenu();
      };
    });
    $('restMenuPane').querySelectorAll('[data-price-top]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.priceTop;
        if (!state.menu[id]) state.menu[id] = { active: true, price: 20 };
        state.menu[id].price = D.getPriceLimit(state.dishes.find(d => String(d.id) === id), state.rep); noteGuide('price');
        saveState(); renderRestaurantMenu();
      };
    });
  }

  const luring = skill => _t`招客 +${Math.round(D.DOOR.lure(skill) * 100)}% · 安抚 ${Math.round(D.DOOR.calm(skill) * 100)}%`;      // of a waiter standing at the door
  // How the diner is doing, on top of its upgrades. The kitchen clock redraws only this part, so its height never changes.
  function renderDinerInfo() {
    const seats = tableCount(), vessels = getTotalVesselsInVault(), waiting = waitingInside(), short = D.shortMoney, H = window.RIFT_HONORS;
    state.dirtyTables = [...new Set(state.dirtyTables)].filter(idx => Number.isInteger(idx) && idx >= 0 && idx < seats && !state.seats[idx]);
    const { mins, hour, today, big } = readBooks(), fame = readFame(), duels = window.RIFT_DUEL.netToday(state), net = n => (n < 0 ? '−' : n > 0 ? '+' : '') + short(Math.abs(n)), sign = n => n < 0 ? 'loss' : 'gain';
    const bar = (all, parts) => `<div class="books-bar" aria-hidden="true">${parts.map(([kind, n]) => `<i class="${kind}" style="width:${100 * n / Math.max(all, 1)}%"></i>`).join('')}</div>`;
    const span = n => n < 60 ? _t`最近 ${n} 分钟` : _t('最近 1 小时'), sums = (up, down, last, icon, a) => `<div class="books-sums"><div><small>${up}</small><b>${short(a[0])}</b></div><div><small>${down}</small><b>${short(a[1])}</b></div><div class="${sign(a[0] - a[1])}"><small>${last}</small><b>${icon}${net(a[0] - a[1])}</b></div></div>`;
    const fact = (name, n) => `<div><small>${name}</small><b>${n}</b></div>`, key = (kind, name, n) => `<span class="${kind}">${name} <b>${short(n)}</b></span>`;
    // A lost reason: how many times and how many points; only the points when part of the hour was saved without counts.
    const loss = (kind, name) => { const n = fame.hour.times[kind], p = fame.hour[kind]; return `<span class="${kind}">${name} <b>${n == null ? '−' + short(p) : _t`${n} 次 · ${p ? '−' + short(p) : '0'}`}</b></span>`; };
    const warn = state.closed ? _t('已手动打烊，不接待新客人') : vessels < seats ? _t`器皿只有 ${vessels} 件，同时最多做 ${vessels} 份菜` : waiting ? _t`${waiting} 位客人在等座，大家的耐心消耗快到 ${D.CROWD.rush(waiting).toFixed(1)} 倍` : '', out = Math.round(atDoor.lure * 100);
    // The rating (D.FAME): its score in three parts, what it deserves, and which way the reputation goes. Always the same rows, so the height stays.
    const r = readRating(), goal = D.FAME.deserved(r.score), drift = D.FAME.pull(state.rep, r.score), weak = D.FAME.weakest(r);
    const part = (key, name, n, most) => `<button type="button" class="rating-row" data-rating-help="${key}" aria-label="${_t`查看「${name}」评分说明`}"><span>${name}</span><div class="books-bar" aria-hidden="true"><i class="left" style="width:${100 * n / most}%"></i></div><b>${Math.round(n)}/${most}</b><i class="rating-go" aria-hidden="true">›</i></button>`;
    const way = state.rateHold > 0 ? _t`再接待 ${state.rateHold} 位客人后开始评分` : drift > 0 && state.rep < goal ? _t('名声在上升，慢慢升到应得名声') : drift < 0 && state.rep > goal ? _t('名声在下降，最多每天 5%') : _t('名声稳定');
    const tip = !state.ratings ? _t('评分看菜、满意度和装潢') : weak === 'dish' ? _t('评分里最弱的是菜：做星级更高的菜') : weak === 'happy' ? _t('评分里最弱的是满意度：别让客人等太久') : _t('评分里最弱的是装潢：摆上不同种类的家具');
    const showRatingHelp = initialKind => {
      const live = readRating(), ds = decorSum(), liveGoal = D.FAME.deserved(live.score);
      const scaleStrip = [['🍊0', 0], ['🍊1', 10], ['🍊2', 20], ['🍊3', 28], ['🍊4', 36], ['🍊5', 43], ['🍊6', 50]]
        .map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
      const tierRow = (cls, tag, text) => `<div class="rh-tier"><span class="rh-tag ${cls}">${tag}</span><span>${text}</span></div>`;
      const specs = {
        dish: {
          ico: '<i class="rh-ico dish"></i>', title: _t('菜品评分（满分 50）'),
          scoreText: _t`当前 ${Math.round(live.dish)} / 50`,
          meta: _t`近 ${live.n}/${D.FAME.guests} 客`,
          pct: 100 * live.dish / 50,
          howLead: _t('取最近 300 位吃过菜的客人平均分（按 🍊 可食星级）'),
          howBody: `<div class="rh-scale">${scaleStrip}</div>`,
          tips: [
            [_t('菜品实验'), _t('配齐喜欢的味道和口感，做出更高 🍊（高稀有可达 🍊4～6）')],
            [_t('菜单定价'), _t('暂停贩卖低 🍊 菜，让客人尽量点高分菜')],
            [_t('备足食材'), _t('保持高 🍊 菜不断供，避免缺料断供')]
          ]
        },
        happy: {
          ico: '<i class="rh-ico happy"></i>', title: _t('满意度评分（满分 30）'),
          scoreText: _t`当前 ${Math.round(live.happy)} / 30`,
          meta: _t`近 ${live.n}/${D.FAME.guests} 客`,
          pct: 100 * live.happy / 30,
          howLead: _t('取最近 300 位客人平均满意度'),
          howBody: `<div class="rh-tiers">${tierRow('ok', '100%', _t('全程无失误'))}${tierRow('mid', '50%', _t('等位 / 上菜 / 结账慢一次，或菜与厨艺低于期待'))}${tierRow('bad', '0%', _t('失误 2 次以上、气走、没菜吃或中毒'))}</div>`,
          tips: [
            [_t('人手与座位'), _t('多摆餐桌、多请厨师和服务员，减少等待')],
            [_t('减慢掉耐心'), _t('升级「餐厅装潢」，摆放减慢耐心消耗的家具或门面')],
            [_t('缺料自动停业'), _t('在「菜单定价」开启，防止客人没菜吃离开')],
            [_t('厨艺与菜品'), _t('高厨艺厨师上岗、卖高 🍊 菜，别给普通客上毒菜')]
          ]
        },
        decor: {
          ico: '<i class="rh-ico decor"></i>', title: _t('装潢评分（满分 20）'),
          scoreText: _t`当前 ${Math.round(live.decor)} / 20`,
          meta: _t`装潢值 ${ds} / 40`,
          pct: 100 * live.decor / 20,
          howLead: _t('每种不同造型的装饰得 3 点装潢值，2 点 = 1 分，满 40 点得 20 分'),
          howBody: `<div class="rh-cmp"><div class="rh-cmp-col yes"><b>${_t('✓ 计分')}</b>${_t('上限：餐桌 4 种、炉灶 4 种、摆设 10 种（含街边）、地毯 3 种、墙饰 6 种、门面 1 种（换掉木门面）')}</div><div class="rh-cmp-col no"><b>${_t('✕ 不计分')}</b>${_t('同款重复摆放、窗户、墙面和地面、下方「餐厅装潢」升级')}</div></div>`,
          tips: [
            [_t('布置餐厅'), _t('各类都摆几种不同造型，室内、街边和墙上都算')],
            [_t('更换门面'), _t('在「布置 → 门面」换掉木门面')],
            [_t('扩建店面'), _t('腾出更多格子，摆下更多不同种类的家具')]
          ]
        }
      };
      let cur = specs[initialKind] ? initialKind : 'dish';
      const foot = _t`总分 50+30+20=100 → 应得名声 ${state.rateHold > 0 ? '—' : D.money(liveGoal)}（每客微调，日降最多 5%）`;
      const panelHtml = k => {
        const s = specs[k];
        const pct = Math.max(0, Math.min(100, s.pct));
        return `<div class="rh-now"><div class="rh-now-top"><b>${s.scoreText}</b><span>${s.meta}</span></div><div class="rh-bar" aria-hidden="true"><i style="width:${pct}%"></i></div></div>`
          + `<div class="rh-box"><b class="rh-h">${_t('怎么评分')}</b><p class="rh-lead">${s.howLead}</p>${s.howBody}</div>`
          + `<div class="rh-box"><b class="rh-h">${_t('怎么提升')}</b><ul class="rh-tips">${s.tips.map(([act, desc]) => `<li><span class="rh-act">${act}</span><span>${desc}</span></li>`).join('')}</ul></div>`
          + `<div class="rh-foot">${foot}</div>`;
      };
      const tabs = [['dish', _t('菜')], ['happy', _t('满意度')], ['decor', _t('装潢')]];
      const tabsHtml = `<div class="rh-tabs" role="tablist">${tabs.map(([k, label]) => `<button type="button" class="rh-tab${k === cur ? ' on' : ''}" role="tab" aria-selected="${k === cur}" data-rh-tab="${k}">${label}</button>`).join('')}</div>`;
      ASK.sure({ only: true, html: true, cls: 'rating-help-card', icon: specs[cur].ico, title: specs[cur].title, text: `<div class="rh-body">${tabsHtml}<div class="rh-panel">${panelHtml(cur)}</div></div>`, yes: _t('知道了') }).catch(() => {});
      const card = document.querySelector('.ask-card.rating-help-card');
      if (card) {
        const icoEl = card.querySelector('.ask-icon'), titleEl = card.querySelector('h3'), panelEl = card.querySelector('.rh-panel');
        card.querySelectorAll('[data-rh-tab]').forEach(tabBtn => {
          tabBtn.onclick = () => {
            const next = tabBtn.dataset.rhTab;
            if (!specs[next] || next === cur) return;
            cur = next;
            if (icoEl) icoEl.innerHTML = specs[cur].ico;
            if (titleEl) titleEl.textContent = specs[cur].title;
            if (panelEl) panelEl.innerHTML = panelHtml(cur);
            card.querySelectorAll('[data-rh-tab]').forEach(b => {
              const on = b.dataset.rhTab === cur;
              b.classList.toggle('on', on);
              b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
          };
        });
      }
    };
    $('dinerInfo').innerHTML = `
      <section class="diner-card">
        <div class="diner-face">${H.face(state.bossSprite, H.of(state).frame, 60)}
          <div><h3>${D.getRepTitle(state.rep)}</h3><p><i class="coin rep"></i><b>${D.money(state.rep)}</b></p><p>${_t('每单最多')} ${COIN}<b>${D.money(D.getMaxAcceptablePrice(state.rep))}</b></p></div>
          <button class="pill-btn ${state.closed ? 'danger' : 'ok'}" id="btnToggleOpen" aria-pressed="${!state.closed}">${state.closed ? _t('已打烊') : _t('营业中')}</button></div>
        <div class="diner-books">
          <h4>${_t('金币')} · ${span(mins)}</h4>
          ${sums(_t('收入'), _t('开销'), hour.net < 0 ? _t('净亏') : _t('净赚'), COIN, [hour.in, hour.out])}
          ${bar(Math.max(hour.in, hour.out), [['food', hour.food], ['pay', hour.pay], ['fine', hour.fine], ['left', Math.max(0, hour.net)]])}
          <div class="books-keys">${key('food', _t('食材'), hour.food) + key('pay', _t('薪水'), hour.pay) + key('fine', _t('赔偿'), hour.fine)}</div>
        </div>
        <div class="books-day"><span>${today.net < 0 ? _t('今天净亏') : _t('今天净赚')} <b class="${sign(today.net)}">${net(today.net)}</b></span><span>${_t('扩建与添置')} <b>${short(big)}</b></span></div>
        <div class="diner-books fame">
          <h4>${_t('名声')} · ${span(fame.mins)}</h4>
          ${sums(_t('增加'), _t('减少'), fame.hour.net < 0 ? _t('净减') : _t('净增'), '<i class="coin rep"></i>', [fame.hour.up, fame.hour.down])}
          ${bar(Math.max(fame.hour.up, fame.hour.down), [['wait', fame.hour.wait], ['none', fame.hour.none], ['poor', fame.hour.poor], ['ill', fame.hour.ill], ['left', Math.max(0, fame.hour.net)]])}
          <div class="books-keys">${loss('wait', _t('等太久')) + loss('none', _t('没菜吃')) + loss('poor', _t('菜或装潢不够好')) + loss('ill', _t('中毒'))}</div>
        </div>
        <div class="diner-rating">
          <div class="rating-head"><span>${_t('评分')} <b>${Math.round(r.score)}</b> / 100</span><span>${_t('应得名声')} <b>${state.rateHold > 0 ? '—' : D.money(goal)}</b></span></div>
          ${part('dish', _t('菜'), r.dish, 50) + part('happy', _t('满意度'), r.happy, 30) + part('decor', _t('装潢'), r.decor, 20)}
          <p class="rating-way">${way}</p>
        </div>
        <div class="books-day"><span>${fame.today.net < 0 ? _t('今天净减') : _t('今天净增')} <b class="${sign(fame.today.net)}">${net(fame.today.net)}</b></span><span>${_t('增加')} <b>${short(fame.today.up)}</b> &nbsp;${_t('减少')} <b>${short(fame.today.down)}</b></span>${duels ? `<span>${_t('踢馆')} <b class="${sign(duels)}">${net(duels)}</b></span>` : ''}</div>
        <div class="diner-facts">${fact(_t('餐桌'), seats) + fact(_t('器皿'), vessels) + fact(_t('同时做菜'), Math.min(seats, vessels)) + fact(_t('每小时客流'), state.closed ? 0 : D.money(Math.round(guestsPerHour()))) + fact(_t('门外可排'), D.FOOTFALL.queueMax(state.rep, seats))}</div>
        <p class="diner-tip${warn ? ' warn' : ''}">${warn || (out ? _t`服务员在门口招客，客流 +${out}%` : tip)}</p>
      </section>`;
    $('dinerInfo').querySelectorAll('[data-rating-help]').forEach(btn => {
      btn.onclick = () => showRatingHelp(btn.dataset.ratingHelp);
    });
    const toggleBtn = $('btnToggleOpen');
    if (toggleBtn) toggleBtn.onclick = () => {
      state.closed = !state.closed;
      state.shut = state.closed ? 'manual' : (state.shut === 'manual' ? false : state.shut);
      pushEvent(state.closed ? _t('🔒 餐厅已打烊，暂停接待新客人') : _t('🔓 餐厅恢复营业'));
      saveState(); updateHUD(); renderDinerInfo();
    };
  }
  // What a big expansion asks for besides gold: [text, done]. One of them is enough.
  function floorDeeds(floor) {
    const A = window.RIFT_ADVENTURE, d = floor?.deed || {}, kinds = state.discoveredItems.filter(id => D.ITEMS[id] && !id.endsWith('__up') && !D.ITEMS[id].curio).length;   // a copied curio food is no kind of its own
    const beaten = d.bosses ? A.BOSSES.filter(b => A.bossBeaten(state.bestTimes, b.key, d.grade)).length : 0, gradeName = d.bosses ? A.GRADES[d.grade].name : '';   // any bosses, at this difficulty or a higher one
    const task = state.paced && D.LEVEL_TASKS[D.FLOORS.indexOf(floor)], did = task ? Math.min(task.need, state.lessons.n[task.count] || 0) : 0;   // the small thing of the first levels
    return [task && [{ serve_customer: _t`招待 ${task.need} 位客人（已招待 ${did}）`, harvest: _t('在培育收获 1 次'), teleport: _t('探险时传送回家 1 次') }[task.count], did >= task.need],
      d.explore && [_t`探索执照升到 Lv.${d.explore}`, state.exploreLv >= d.explore],
      d.bosses && [d.bosses === 1 ? _t`打败任意一位首领（${gradeName}）` : _t`打败任意 ${d.bosses} 位首领（${gradeName}）（现有 ${beaten}）`, beaten >= d.bosses],
      d.farm && [_t`培育工厂升到 Lv.${d.farm}`, (state.farmLv || 1) >= d.farm],
      d.items && [_t`图鉴收集 ${d.items} 种素材（现有 ${kinds}）`, kinds >= d.items]].filter(Boolean);
  }
  // The first thing that is still open for the next expansion, besides gold: for the main quest.
  const floorLeft = () => { const next = D.FLOORS[state.floor + 1], open = floorDeeds(next); return !next || !open.length || open.some(x => x[1]) ? null : { text: open[0][0], count: state.paced ? D.LEVEL_TASKS[state.floor + 1]?.count : '' }; };
  const floorReady = floor => { const deeds = floorDeeds(floor); return !!floor && state.gold >= floor.cost && stockHas(floor.parts || {}) && (!deeds.length || deeds.some(x => x[1])); };
  function renderRestaurantUpgrades() {
    const pane = $('restUpgPane');
    const now = D.FLOORS[state.floor], next = D.FLOORS[state.floor + 1], deeds = floorDeeds(next), fee = next && floorReady({ ...next, cost: 0 }) ? `data-fee="${next.cost}"` : '';
    // One line under the expansion: what the next level opens.
    const opens = next && nextOpens();
    drawFolds(pane, ('<div id="dinerInfo"></div>' + _t`<div class="card-list">
        <div class="card-row ${next ? '' : 'done'}">
          <div class="rec-ico">🏗️</div>
          <div class="rec-info">
            <div class="rec-title">扩建店面 <span style="color:var(--amber);">${now.cols} × ${now.rows}</span></div>
            <div class="rec-desc">可摆放 ${now.cols * now.rows} 格${next ? _t` → ${next.cols} × ${next.rows}，共 ${next.cols * next.rows} 格` : ''}</div>
            ${deeds.length ? `<div class="rec-desc">${_t('还要完成：')}${deeds.map(([text, ok]) => `<span style="color:${ok ? '#9ef0aa' : '#ffbd6b'}">${ok ? '✓ ' : ''}${text}</span>`).join(_t(' 或 '))}</div>` : ''}
            ${next?.parts ? `<div class="rec-desc">${_t('建材：')}</div>${partChips({ cost: next.parts })}` : ''}
          </div>
          <button class="craft-btn ${next ? '' : 'built'}" id="btnExpand" ${fee} ${floorReady(next) ? '' : 'disabled'}>${next ? _t`<span>扩建</span><b>${COIN}${D.money(next.cost)}</b>` : _t('已满级')}</button>
        </div>` + Object.entries(D.UPGRADES).map(([key, u]) => {
      const lv = state.upgrades[key];
      const isMax = lv >= u.max;
      const exp = key === 'decor' ? lv : (lv - 1);
      const cost = Math.round(u.baseCost * Math.pow(u.mult, exp));
      const can = !isMax && state.gold >= cost;
      return `
        <div class="card-row ${isMax ? 'done' : ''}">
          <div class="rec-ico">${u.ico}</div>
          <div class="rec-info">
            <div class="rec-title">${u.name} <span style="color:var(--amber);">Lv.${lv}/${u.max}</span></div>
            <div class="level-track" aria-hidden="true" style="--progress:${100 * lv / u.max}%"></div>
            <div class="rec-desc">${u.desc(lv)}</div>
          </div>
          <button class="craft-btn ${isMax ? 'built' : ''}" data-upg="${key}" ${isMax ? '' : `data-fee="${cost}"`} ${can ? '' : 'disabled'}>
            ${isMax ? _t('已满级') : _t`<span>升级</span><b>${COIN}${D.money(cost)}</b>`}
          </button>
        </div>
      `;
    }).join('') + `</div>`).replace(/<\/div>(\s*<button class="craft-btn)/, (m, rest) => (opens ? `<div class="rec-desc next-opens">${opens}</div>` : '') + '</div>' + rest) + guestListHtml() + (next ? comingFold() : ''));
    renderDinerInfo();

    $('btnExpand').onclick = () => floorReady(next) && mayUse(next.parts, () => {
      if (!floorReady(next) || D.FLOORS[state.floor + 1] !== next) return;
      payParts({ gold: next.cost, cost: next.parts || {} }); book('big', next.cost);
      state.floor += 1;
      moveFrontOut(state, now, next);
      cue('upgrade');
      saveState(); updateHUD(); renderRestaurantUpgrades();
      toast(_t`店面扩建到 ${next.cols} × ${next.rows}` + (next.cols + next.rows > 14 ? _t('，可拖动画面查看') : ''));
      afterExpand();   // the gifts of the new level, then the card of what it opens
    });
    pane.querySelectorAll('[data-upg]').forEach(b => {
      b.onclick = () => {
        const key = b.dataset.upg, u = D.UPGRADES[key], lv = state.upgrades[key];
        if (lv >= u.max) return;
        const exp = key === 'decor' ? lv : (lv - 1);
        const cost = Math.round(u.baseCost * Math.pow(u.mult, exp));
        if (state.gold < cost) { toast(_t('金币不足')); return; }
        state.gold -= cost; book('big', cost);
        cue('upgrade'); state.upgrades[key] = lv + 1;
        saveState(); updateHUD(); renderRestaurantUpgrades();
        toast(_t`${u.name} 升至 Lv.${lv + 1}！`);
      };
    });
  }

  // Pages are drawn again while they are read (the market every second). Folds the player opened stay open: each has a name of its own in data-fold.
  function drawFolds(pane, html) {
    const open = new Set(Array.from(pane.querySelectorAll('details[data-fold][open]'), el => el.dataset.fold));
    pane.innerHTML = html;
    if (open.size) pane.querySelectorAll('details[data-fold]').forEach(el => { el.open = open.has(el.dataset.fold); });
  }
  // The market page has two halves: this hour's goods, and ordering a chosen material.
  const orderView = { on: false, cat: 'menu' };
  const marketTabs = () => `<div class="market-tabs"><div class="filter-row">${[[false, _t('本轮市场')], [true, _t('指定订货')]].map(([on, name]) =>
    `<button class="${orderView.on === on ? 'on' : ''}" aria-pressed="${orderView.on === on}" data-order-tab="${on ? 1 : ''}">${name}</button>`).join('')}</div>${orderView.on ? `<div class="filter-row cat-row" style="margin-top:4px;">${ORDER_CATS.map(([id, name]) =>
    `<button class="${orderView.cat === id ? 'on' : ''}" aria-pressed="${orderView.cat === id}" data-order-cat="${id}">${name}</button>`).join('')}</div>` : ''}</div>`;
  const ORDER_CATS = [['menu', _t('菜谱需要')], ...FILTER_CATS.slice(1)];
  function bindMarketTabs(pane) {
    const go = change => { Object.assign(orderView, change); renderMaterialMarket(); pageTop($('tabKitchen'), 'market' + orderView.on + orderView.cat); };
    pane.querySelectorAll('[data-order-tab]').forEach(b => { b.onclick = () => go({ on: !!b.dataset.orderTab }); });
    pane.querySelectorAll('[data-order-cat]').forEach(b => { b.onclick = () => go({ cat: b.dataset.orderCat }); });
  }
  // The switch for buying without being asked, on both pages of the market.
  function shopBar() {
    const m = state.market, on = buysFood(), chef = hasHiredChef(), e = state.errand;
    const now = e?.out ? _t`🧺 ${workerName(e.who)} 正在外面买菜` : !on ? _t('已关闭。缺料时要自己买。') : chef ? _t`下次进货 ${'<b id="batchCountdown">' + formatMMSS(batchLeft()) + '</b>'}` : _t('没有厨师：菜全部卖完时，店长先关店，再去买菜。');
    return `<div class="order-auto">
        <button class="auto-buy" id="btnChefOrder" role="checkbox" aria-checked="${on}"><i aria-hidden="true"></i><span>${_t('自动进货')}</span></button>
        <span>${_t('本小时已花')} ${COIN}${D.money(m.orderSpent || 0)}</span>
      </div>
      <div class="rec-desc shop-now">${now}${on && m.lastAutoLog ? '<br>' + m.lastAutoLog : ''}</div>
      <details class="rule-fold shop-help" data-fold="shop"><summary>${_t('自动进货怎么运作')}</summary>
        <p>${_t`有厨师时，每 ${D.SHOP.batchMin} 分钟到一批货，数量看最近卖了多少，每次最多用一半金币。`}</p>
        <p>${_t('中途快没料，厨师会喊出来，派一人出门买，其他厨师继续做菜。只有一位厨师时，店长先顶上。')}</p>
        <p>${_t('先买本轮市场里便宜的，其余按订货价买。只买菜单中打勾的菜，会亏本的不买。')}</p>
      </details>` + skipNote();
  }
  function bindShopBar() { if ($('btnChefOrder')) $('btnChefOrder').onclick = () => { state.market.chefOrder = !buysFood(); saveState(); renderMaterialMarket(); }; }
  function renderOrders(pane) {
    const m = state.market, O = D.ORDER, size = O.size(state.rep), lot = Math.round(O.lot * size), wanted = new Set(getActiveMenuDishes().flatMap(d => Object.keys(d.materials || {})));
    const ids = Object.keys(D.ITEMS).filter(id => canOrder(id) && (orderView.cat === 'menu' ? wanted.has(id) : D.ITEMS[id].cat === orderView.cat && (state.discoveredItems.includes(id) || wanted.has(id))))
      .sort((a, b) => D.ITEMS[b].tier - D.ITEMS[a].tier);
    const all = orderedAll(), key = (id, n) => { const cost = basketCost([[id, n]]);
      return `<button class="pill-btn amber order-key" data-order-id="${id}" data-qty="${n}" ${state.gold >= cost ? '' : 'disabled'}><span>${_t`订 ${n}`}</span><span>${COIN}${D.money(cost)}</span></button>`; };
    drawFolds(pane, marketTabs() + `
      <div class="market-clock"><strong>${_t('本小时已订')} · ${all}</strong><span>${_t('恢复原价')} <b id="marketCountdown">${formatMMSS(getMarketTimeLeft().leftSec)}</b></span></div>
      <details class="rule-fold order-help" data-fold="order"><summary>${_t('订货范围与涨价规则')}</summary>
        <p>${D.rarityText(_t`见过的 I 到 IV 级素材都能订，直接入仓库。同一种每订 ${lot} 份涨价一次，所有材料合计每订 ${Math.round(O.allLot * size)} 份再一起涨一次。名声越高，能便宜订的份数越多。`)}</p>
      </details>`
      + shopBar()
      + `<div class="card-list">${ids.map(id => { const def = D.ITEMS[id], ti = D.TIERS[def.tier], n = orderedOf(id);
        return `<div class="card-row"><div class="rec-ico">${itemIco(def)}</div><div class="rec-info"><div class="rec-title" >${D.rarity(ti.id)} ${def.name}</div>
          <div class="rec-desc">${_t`单价 ${COIN}${D.money(D.orderPrice(id, n, all, size))} · 仓库余 ${state.vault[id] || 0}`}${n ? _t` · 本小时已订 ${n}` : ''}</div></div>
          <div class="order-keys">${key(id, 1)}${key(id, lot)}</div></div>`; }).join('') || `<div class="rec-desc">${orderView.cat === 'menu' ? _t('菜单上还没有贩卖中的菜，或用的都是订不到的素材。') : _t('还没见过这一类素材。')}</div>`}</div>`);
    bindShopBar();
    pane.querySelectorAll('[data-order-id]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.orderId, qty = Number(b.dataset.qty), cost = orderIn(id, qty);
        if (!cost) { toast(_t('金币不足')); return; }
        noteGuide('recipe_buy'); noteGuide('order_food'); cue('coin'); saveState(); updateHUD(); renderMaterialMarket();
        toast(_t`订购 ${D.ITEMS[id].name} ×${qty}，花费 ${D.money(cost)} 金币`);
      };
    });
  }
  function renderMaterialMarket() {
    refreshMaterialMarket();
    const pane = $('restMarketPane');
    if (!pane) return;
    if (orderView.on) { renderOrders(pane); bindMarketTabs(pane); return; }
    const { leftSec } = getMarketTimeLeft();
    const offers = state.market.offers || [];
    const chefHired = hasHiredChef();
    const neededSet = new Set(getActiveMenuDishes().flatMap(d => Object.keys(d.materials || {})));
    const portions = D.AUTO_BUY.portions;

    let autoCardHtml = '';
    const count = getAutoBuyDishes().length;
    if (!chefHired) {
      autoCardHtml = `<details class="rule-fold market-help" data-fold="market"><summary>${_t('按菜谱采购 · 需厨师')}</summary><p>${_t('聘请厨师后可按菜谱采购。')}</p></details>`;
    } else {
      const once = planRecipeBuy(state.gold), all = planRecipeBuy(state.gold, true);
      const cost = p => p.lines.length ? `${COIN}${D.money(p.cost)}` : (p.short ? _t('金币不足') : _t('无需购买'));
      autoCardHtml = _t`
        <div class="account-card highlight">
          <b>🧑‍🍳 按菜谱采购 · ${count} 道菜</b>
          <div class="recipe-buy">
            <button class="pill-btn amber" id="btnBuyOnce" ${once.lines.length ? '' : 'disabled'}><span>按菜谱采购一次</span><span>${cost(once)}</span></button>
            <button class="pill-btn amber" id="btnBuyMenu" ${all.lines.length ? '' : 'disabled'}><span>按菜谱采购全部</span><span>${cost(all)}</span></button>
          </div>
          <div style="font-size:12px;color:var(--muted);line-height:1.5;">一次：每道菜补到 ${portions} 份。全部：买光本轮市场里这些菜要用的材料。只算贩卖中并在「菜单定价」打勾的菜。</div>
          ${once.short || all.short ? _t('<div style="font-size:12px;color:#ffbd6b;">金币不够买齐，会买到金币用完为止</div>') : ''}
        </div>
      `;
    }

    const offerRows = offers.map((m, idx) => {
      const def = D.ITEMS[m.id];
      if (!def) return '';
      const ti = D.TIERS[def.tier];
      const inVault = state.vault[m.id] || 0;
      const canBuy = m.stock > 0 && state.gold >= m.price;
      const needBadge = neededSet.has(m.id) ? _t`<span style="font-size:11px;color:#9ef0aa;margin-left:4px;">📋 菜谱需要</span>` : '';
      const qty = Math.min(m.stock, Math.floor(state.gold / m.price));
      return `
        <div class="market-lot">
          <div class="rec-ico">${itemIco(def)}</div>
          <div class="lot-name"><strong>${D.rarity(ti.id)} ${def.name}</strong>${needBadge}
            <small>${_t('余量')} ${m.stock}/${m.maxStock}　${_t('仓库')} ${inVault}</small>
          </div>
          <div class="lot-prices">
            <button class="craft-btn" data-mkt-buy="${idx}" data-qty="1" ${canBuy ? '' : 'disabled'}>${_t('买 1')} <b>${COIN}${D.money(m.price)}</b></button>
            ${qty > 1 ? `<button class="pill-btn amber" data-mkt-buy="${idx}" data-qty="all" data-batch="${qty}">${_t('买')} ${qty} <b>${COIN}${D.money(qty*m.price)}</b></button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    if (chefHired) {
      autoCardHtml = `<details class="rule-fold market-help" data-fold="market"><summary>${_t('按菜谱采购')} · ${_t`${count} 道菜`}</summary>${autoCardHtml}</details>`;
    }
    drawFolds(pane, marketTabs() + `
      <div class="market-clock"><strong>${_t('本轮市场')} · ${offers.length}</strong>
        <span>${_t('下次刷新')} <b id="marketCountdown">${formatMMSS(leftSec)}</b></span></div>
      ${shopBar()}
      ${autoCardHtml}
      <div class="market-lots">${offerRows}</div>
      <p class="rec-desc">${_t('每小时随机刷新 10–15 种材料，购入后直接入库，可在「素材库存」查看。')}</p>
    `);
    bindShopBar();

    bindMarketTabs(pane);
    for (const [id, everything] of [['btnBuyOnce', false], ['btnBuyMenu', true]]) {
      if ($(id)) $(id).onclick = () => {
        const plan = planRecipeBuy(state.gold, everything);
        if (!plan.lines.length) return;
        const bought = buyPlan(plan);
        noteGuide('recipe_buy'); cue('coin');
        saveState(); updateHUD(); renderMaterialMarket();
        toast(_t`购入 ${bought}，花费 ${D.money(plan.cost)} 金币`);
      };
    }
    pane.querySelectorAll('[data-mkt-buy]').forEach(b => {
      b.onclick = () => {
        const m = offers[Number(b.dataset.mktBuy)];
        if (!m || m.stock <= 0) return;
        const want = b.dataset.qty === 'all' ? Number(b.dataset.batch) : 1;
        if (want > m.stock) { renderMaterialMarket(); return; }
        if (want <= 0 || state.gold < m.price * want) { toast(_t('金币不足')); return; }
        state.gold -= m.price * want; book('food', m.price * want);
        m.stock -= want;
        state.vault[m.id] = (state.vault[m.id] || 0) + want;
        markDiscoveredItem(m.id);
        noteGuide('recipe_buy'); cue('coin');
        saveState(); updateHUD(); renderMaterialMarket();
        toast(_t`购入 ${D.ITEMS[m.id].name} ×${want}（已入仓库）`);
      };
    });
  }

  let permitLv = 0;                       // the level looked at on the permit; 0 = the player's own
  function renderExploreLicense() {
    const pane = $('restExplorePane');
    const cur = D.getExploreLevelDef(state.exploreLv);
    const next = state.exploreLv < 3 ? D.getExploreLevelDef(state.exploreLv + 1) : null;
    const canUp = next && state.exploreXp >= next.xpNeed && state.gold >= next.licenseCost;
    const lack = next ? next.xpNeed - state.exploreXp : 0;
    const shown = D.getExploreLevelDef(permitLv || cur.lv), chances = holeOdds[shown.lv - 1], taps = hits => D.ringHits(hits, Math.max(shown.lv, cur.lv));
    const terms = shown.fee ? _t`${COIN}${shown.fee} / 次` : shown.lv > cur.lv ? _t('升级后解锁') : _t('免费');
    drawFolds(pane, D.rarityText(`
      <section class="permit">
        <div class="permit-face"><small>${_t('荒原通行证')}</small><h3>${_t`常规探索 Lv.${cur.lv}`}</h3>
          <div class="permit-xp"><span>${_t('探索经验')}</span><b>${next ? `${state.exploreXp} / ${next.xpNeed}` : _t('已满级')}</b></div>
          <div class="permit-track"><i style="width:${next ? Math.min(100, 100 * state.exploreXp / next.xpNeed) : 100}%"></i></div></div>
        <div class="permit-stub">${next ? `<span><b>${_t`升至 Lv.${next.lv}`}</b><small>${lack > 0 ? _t`还差 ${lack} 经验` : state.gold < next.licenseCost ? _t('金币不够') : _t('可以升级')}</small></span>
          <button class="craft-btn" id="btnUpExplore" ${canUp ? '' : 'disabled'}><span>${_t('升级')}</span><b>${COIN}${D.money(next.licenseCost)}</b></button>` : `<span><b>${_t('四、五级探索已解锁')}</b><small>${_t('每次扫描另付金币')}</small></span>`}</div>
      </section>
      <h3 class="odds-heading">${_t('各级能遇到什么')}</h3>
      <div class="permit-levels">${D.EXPLORE_LEVELS.map(l => `<button data-permit="${l.lv}" aria-pressed="${l.lv === shown.lv}">Lv.${l.lv}${l.lv === cur.lv ? `<small>${_t('当前')}</small>` : ''}</button>`).join('')}</div>
      <section class="permit-odds">
        <div class="permit-row"><b>${_t('洞穴品质')}</b><span class="permit-yield">${_t`素材 ×${D.FOUND[shown.lv - 1]}`}</span><span class="risk">${_t`遇袭 ${Math.round(shown.attack * 100)}%`}</span></div>
        ${D.TIERS.map((t, i) => `<div class="permit-bar">${D.rarity(t.id)}<div class="permit-track"><i style="width:${chances[i]}%;background:${t.color}"></i></div><b>${chances[i] ? chances[i] + '%' : '—'}</b><small>${taps(t.hits) ? _t`按 ${taps(t.hits)} 次` : _t('直接连点')}</small></div>`).join('')}
        <div class="permit-row foot"><span>${_t`领悟收藏菜谱 <b>${(shown.urRate * 100).toFixed(1)}%</b>`}</span><span>${terms}</span></div>
      </section>
      <div class="permit-row owned"><span>${_t('已收藏菜谱')}</span><b>${collectedCount()} / ${D.COLLECTION.length}</b></div>
      <details class="rule-fold" data-fold="levels"><summary>${_t('全部等级对比')} (%)</summary>
        <div class="exp-table"><table class="prob-table">
          <thead><tr><th>${_t('等级')}</th>${D.TIERS.map(t => `<th>${D.rarity(t.id)}</th>`).join('')}<th>${_t('遇袭')}</th></tr></thead>
          <tbody>${D.EXPLORE_LEVELS.map(l => `<tr class="${l.lv === cur.lv ? 'cur' : ''}"><td>${l.lv}</td>${holeOdds[l.lv - 1].map(p => '<td>' + (p || '—') + '</td>').join('')}<td>${Math.round(l.attack * 100)}</td></tr>`).join('')}</tbody>
        </table></div></details>
      <details class="rule-fold" data-fold="loot"><summary>${_t('素材分布与加成')}</summary><p>${_t('等级越高，每样素材一次给得越多。器皿固定 1 件。')}</p><p>${_t('主要类别 55%，次要类别 25%，其余 20%。同级缺少该类时改选其他素材。')}</p><p>${_t('表中为洞等级基础概率。素材有 18% 降一档、6% 升一档，限本级范围。')}</p><p>${radarOn() ? _t`餐车雷达让最高档的机会固定多 ${RADAR_BONUS}%，从占比最高的一档扣除。` : _t('镜头纹理和明暗反差可让最高档概率翻倍，增量从占比最高的一档扣除。模拟侦测不加成。')}</p></details>
      <details class="rule-fold" data-fold="luck"><summary>${_t('共鸣、宝箱与故事')}</summary><p>${_t('共鸣只选一洞，保底 IV 级。')}</p><p>${_t('扫描时就看得出哪里有宝箱，平均每 100 次探索约 30 个。连续五次没有，下次扫描必有。重新扫描不会换出宝箱。')}</p></details>
      <details class="rule-fold" data-fold="taps"><summary>${_t('连点奖励与完美采集')}</summary><p>${_t('执照或洞穴每高一级，抓素材和遗迹里的环都少按 1 次。减到 0 就直接连点，算完美。')}</p><p>${_t('宝箱固定按 3 次。三次都按在亮心里、中途没有按空，才会进入连点；否则直接打开。')}</p><p>${_t('抓到后连点 4、8、12 下，每次都会多得一些。')}</p><p>${_t('每次都在两圈内按中亮色核心即为完美。每次改为多得一整份基础数量，每下累加 4% 进化机会，最多升一级。')}</p></details>
      <details class="rule-fold" data-fold="raid"><summary>${_t('遇袭奖励与损失')}</summary><p>${_t('普通选洞时判定遇袭。战斗难度随等级变化，装备和技能都有效。')}</p><p>${_t('击退后按高一级的洞概率掉落 2 至 5 样战利品，数量看评级。五级击退概率为 IV 级 42%、V 级 23%、VI 级 8%。')}</p><p>${_t('落败会损失金币，或收纳箱里的 I 到 III 级素材。')}</p></details>
    `));
    pane.querySelectorAll('[data-permit]').forEach(b => { b.onclick = () => { permitLv = Number(b.dataset.permit); renderExploreLicense(); }; });
    if ($('btnUpExplore')) {
      $('btnUpExplore').onclick = () => {
        if (!next || state.exploreXp < next.xpNeed || state.gold < next.licenseCost) return;
        state.gold -= next.licenseCost;
        state.exploreLv += 1; permitLv = 0;
        saveState(); updateHUD(); renderExploreLicense();
        toast(_t`探索执照升至 Lv.${state.exploreLv}！`);
      };
    }
  }

  // ---- The stock page of the kitchen: what is there, how much of it the menu uses in an hour, how long it lasts, and which kind to collect next.
  // Portions a second of a dish, when nothing is known yet: from the tables and the passers-by.
  const guessPace = (dishes, share) => Math.min(paceNow()?.guests || D.FOOTFALL.perHour(state.rep), tableCount() * 3600 / D.FOOTFALL.visitSec) / 3600 * (share ?? 1 / Math.max(1, dishes));
  // What the menu uses: { id: { hour: pieces an hour, guess: some of it is an estimate, dishes: [names], bought: the chef buys it by himself } }.
  // A dish that sold nothing lately may simply have run out, so it is estimated and not taken for unwanted.
  function menuUse() {
    const dishes = getActiveMenuDishes().filter(d => !missingStations(dishMethods(d)).length && Object.keys(d.materials || {}).length), out = {}, chef = chefOrders(), keep = 1 - thriftNow();
    const totalW = dishes.reduce((s, d) => s + D.dishOrderWeight(d), 0) || 1;
    for (const d of dishes) {
      const sold = state.market.pace?.[d.id], known = sold > 0, hour = (known ? sold : guessPace(dishes.length, D.dishOrderWeight(d) / totalW)) * 3600 * keep, buys = chef && wantsAutoBuy(d) && !tooDear(d);
      for (const [id, k] of Object.entries(d.materials)) {
        if (!D.ITEMS[id]) continue;
        const u = out[id] ||= { hour: 0, guess: false, dishes: [], bought: false };
        u.hour += hour * k; u.guess ||= !known; u.bought ||= buys && canOrder(id); u.dishes.push(d.name.replace(_t('【UR】'), ''));
      }
    }
    return out;
  }
  const STOCK_LOW = 6, STOCK_OUT = 1;      // hours: soon gone, nearly gone
  const lasts = h => h * 60 < 1 ? _t('用完了') : h < 1 ? _t`约 ${Math.floor(h * 60)} 分钟` : h < 24 ? _t`约 ${h < 10 ? Number(h.toFixed(1)) : Math.round(h)} 小时` : h < 240 ? _t`约 ${Math.floor(h / 24)} 天` : _t('10 天以上');
  const perHour = n => D.money(n < 10 ? Number(n.toFixed(1)) : Math.round(n));
  const STOCK_SORTS = [['soon', _t('最快用完')], ['use', _t('每小时用量')], ['few', _t('数量少→多')], ['many', _t('数量多→少')], ['tier', _t('品质高→低')]];
  const STOCK_SHOWN = [['', _t('全部素材')], ['menu', _t('菜单要用')], ['low', _t('快用完')], ['spare', _t('菜单用不到')]];
  const stockView = {};
  const freshStock = () => Object.assign(stockView, { cat: '', tier: '', show: '', sort: 'soon', open: '', order: null, drawn: {} });
  freshStock();
  // One line of the list: { id, it, have, use, left: hours, low }. Things never owned that no dish asks for stay in the codex.
  function stockRows() {
    const use = menuUse();
    return [...Object.keys(D.ITEMS), ...D.CURIOS].filter(id => state.vault[id] > 0 || use[id]).map(id => {      // copies of curio foods are not among the keys
      const have = state.vault[id] || 0, u = use[id], left = u ? have / u.hour : Infinity;
      return { id, it: D.ITEMS[id], have, use: u, left, low: !!u && !u.bought && left < STOCK_LOW };
    });
  }
  // What the player has to see to first, then what the chef buys anyway, then what no dish uses.
  const stockRank = r => r.use ? r.use.bought ? 1 : 0 : 2;
  const STOCK_BY = { soon: (a, b) => stockRank(a) - stockRank(b) || (a.use ? a.left - b.left : b.have - a.have), use: (a, b) => (b.use?.hour || 0) - (a.use?.hour || 0) || b.have - a.have, few: (a, b) => a.have - b.have, many: (a, b) => b.have - a.have, tier: (a, b) => b.it.tier - a.it.tier || b.have - a.have };
  const stockFits = r => passes(stockView, r.it) && ({ menu: !!r.use, low: r.low, spare: !r.use }[stockView.show] ?? true);
  function stockLine(r) {
    const u = r.use, [tone, word] = !u ? ['off', _t('菜单用不到')] : u.bought ? ['chef', _t('厨师会补')] : [r.left < STOCK_OUT ? 'out' : r.left < STOCK_LOW ? 'low' : 'fine', lasts(r.left)];
    return `<span class="rec-ico">${itemIco(r.it)}</span><span class="lot-name"><strong>${D.rarity(r.it.tier)} ${r.it.name}</strong><small>${u ? _t`每小时用 ${perHour(u.hour)}` + (u.guess ? ' · ' + _t('估计') : '') : catName(r.it.cat)}</small></span><span class="stock-n"><b>${D.money(r.have)}</b><em class="${tone}">${word}</em></span>`;
  }
  const stockMore = r => `<div class="vault-detail">${r.use ? `<p>${_t('🍲 菜单上用它的菜：')}${[...new Set(r.use.dishes)].join(_t('、'))}</p>` : ''}<div class="ways"><b>${_t('获得方式')}</b>${itemWays(r.id).map(([ico, name, text]) => `<p><span>${ico} ${name}</span><span>${text}</span></p>`).join('')}</div></div>`;
  // The card on top: the kind that runs out first, or, when the chef buys everything, the kind that costs the most gold.
  function stockSummary(rows) {
    const cats = FILTER_CATS.filter(([cat]) => cat && cat !== 'junk').map(([cat, name]) => {
      const all = rows.filter(r => r.use && r.it.cat === cat), own = all.filter(r => !r.use.bought).sort((a, b) => a.left - b.left), paid = r => r.use.hour * D.orderPrice(r.id);
      const chef = all.filter(r => r.use.bought).sort((a, b) => paid(b) - paid(a));
      return { cat, name, all, first: own[0] || chef[0] || rows.filter(r => r.it.cat === cat).sort((a, b) => b.have - a.have)[0], left: own.length ? own[0].left : Infinity, own: own.length > 0, guess: chef.some(r => r.use.guess), gold: chef.reduce((sum, r) => sum + paid(r), 0) };
    });
    const used = cats.filter(c => c.all.length), worst = used.filter(c => c.own).sort((a, b) => a.left - b.left)[0], dear = used.filter(c => c.gold).sort((a, b) => b.gold - a.gold)[0], gold = n => COIN + D.money(Math.round(n));
    const [head, text] = !used.length ? [_t('菜单上还没有在卖的菜'), _t('有菜在卖，才算得出每小时要用多少。')]
      : worst?.left < 24 ? [worst.left * 60 < 1 ? _t`最缺：${worst.name}，已经用完` : _t`最缺：${worst.name}，${lasts(worst.left)}用完`, _t`最先用完的是「${worst.first.it.name}」。`]
      : dear ? [_t('厨师会自动进货，不怕断货'), dear.guess ? _t`自己收集${dear.name}最省金币。` : _t`自己收集${dear.name}最省，每小时约省 ${gold(dear.gold)}`] : [_t('食材都够用一天以上'), _t('可以放心收集别的。')];
    const tile = c => { const [tone, word] = !c.all.length ? ['off', _t('菜单用不到')] : c.own ? [c.left < STOCK_OUT ? 'out' : c.left < STOCK_LOW ? 'low' : 'fine', lasts(c.left)] : ['chef', _t('厨师会补')];
      return `<button data-stock-cat="${c.cat}" aria-pressed="${stockView.cat === c.cat}"><span class="rec-ico">${c.first ? itemIco(c.first.it) : ''}</span><span><b>${c.name}</b><em class="${tone}">${word}</em><small>${c.all.length ? c.own ? _t`每小时用 ${perHour(c.all.reduce((sum, r) => sum + r.use.hour, 0))}` : c.guess ? _t('用量还在估计') : _t`每小时 ${gold(c.gold)}` : '—'}</small></span></button>`; };
    return `<h3>${head}</h3><p>${text}</p><div class="stock-cats">${cats.map(tile).join('')}</div>`;
  }
  // The list keeps its order while it is read: numbers change every second, and a line must not slip away from under the finger.
  // Only what changed is written, into the keys that are there already.
  function renderStock() {
    const pane = $('restStockPane'), v = stockView, rows = stockRows(), byId = new Map(rows.map(r => [r.id, r])), shown = rows.filter(stockFits);
    const fresh = !v.order || !pane.querySelector('.stock-list');
    if (fresh) v.order = shown.sort(STOCK_BY[v.sort]).map(r => r.id);
    const added = shown.map(r => r.id).filter(id => !v.order.includes(id));
    v.order.push(...added);
    const list = v.order.filter(id => byId.has(id)), parts = { sum: stockSummary(rows) };
    for (const id of list) { const r = byId.get(id); parts['l:' + id] = stockLine(r); parts['m:' + id] = v.open === id ? stockMore(r) : ''; }
    const line = id => `<div class="stock-row"><button class="market-lot" data-stock="${id}" aria-expanded="${v.open === id}">${parts['l:' + id]}</button><div data-more="${id}">${parts['m:' + id]}</div></div>`;
    const none = `<div class="vault-empty">${_t('没有符合条件的素材。')}</div>`, was = v.drawn; v.drawn = parts; v.lines = list.join();
    if (fresh) {
      pane.innerHTML = `<section class="stock-sum">${parts.sum}</section>
        <div class="filter-plate stock-find"><div class="stock-keys">${PICK.key({ list: STOCK_SHOWN, value: v.show, name: _t('显示范围'), attr: 'data-stock-key="show"' })}${PICK.key({ list: STOCK_SORTS, value: v.sort, name: _t('排序'), attr: 'data-stock-key="sort"' })}</div><div class="filter-bar" id="stockFilter"></div></div>
        <div class="market-lots stock-list">${list.map(line).join('') || none}</div>
        <details class="rule-fold" data-fold="stock"><summary>${_t('用量怎么算')}</summary><p>${_t`看最近 ${D.SHOP.batchMin} 分钟卖了几份菜，再算每样食材一小时用多少。刚开卖或卖完的菜，按客流估计。`}</p><p>${_t('只算菜单用掉的，没算培育和采集会补回多少。')}</p><p>${_t('「厨师会补」的食材会自动花金币买。自己收集就能省下这些钱。')}</p></details>`;
      renderFilter($('stockFilter'), v, () => stockFind({}));
      pane.onclick = e => {
        const row = e.target.closest?.('[data-stock]'), cat = e.target.closest?.('[data-stock-cat]');
        if (cat) return stockFind({ cat: v.cat === cat.dataset.stockCat ? '' : cat.dataset.stockCat });
        if (!row) return;
        v.open = v.open === row.dataset.stock ? '' : row.dataset.stock;
        if (v.open && v.sort === 'soon' && v.open === v.order[0] && menuUse()[v.open]) noteGuide('stock_first');
        // An open card above the pressed line closes and takes its height with it: the pressed line is held where it was.
        const at = row.getBoundingClientRect?.().top;
        noteGuide('stock_look'); renderStock();
        if (at !== undefined) $('tabKitchen').scrollTop += row.getBoundingClientRect().top - at;
        row.parentElement.scrollIntoView?.({ block: 'nearest' });
      };
      pane.onchange = e => { const key = e.target.dataset?.stockKey; if (key) stockFind({ [key]: e.target.value }); };
      return;
    }
    if (was.sum !== parts.sum) pane.querySelector('.stock-sum').innerHTML = parts.sum;
    const box = pane.querySelector('.stock-list');
    if (added.length) { if (!box.querySelector('.stock-row')) box.innerHTML = ''; box.insertAdjacentHTML('beforeend', added.map(line).join('')); }
    for (const id of list) {
      const key = box.querySelector(`[data-stock="${id}"]`), more = box.querySelector(`[data-more="${id}"]`);
      if (!key || added.includes(id)) continue;
      if (was['l:' + id] !== parts['l:' + id]) key.innerHTML = parts['l:' + id];
      if (was['m:' + id] !== parts['m:' + id]) more.innerHTML = parts['m:' + id];
      key.setAttribute('aria-expanded', String(v.open === id));
    }
  }
  // Another filter or order: the list is put together again and starts at its first line.
  function stockFind(change) {
    Object.assign(stockView, change, { open: '', order: null });
    noteGuide('stock_sort'); renderStock();
    const box = $('tabKitchen'), list = box.querySelector?.('.stock-list'), plate = box.querySelector?.('.stock-find');
    if (list && plate && list.getBoundingClientRect().top < plate.getBoundingClientRect().bottom) list.scrollIntoView({ block: 'start' });
  }
  // From outside, such as a letter: to the stock page from wherever the player is.
  function openStock() {
    if (editMode) setBuildMode(false);
    if (mainMode !== 'rest') setMainMode('rest');
    openDrawer('kitchen', 'stock');
  }

  // ---- Total Codex & Daily Quests ----
  const hasFurniture = f => (state.furnitureInv[f.id] || 0) > 0 || [...state.layout, ...(state.front?.items || [])].some(n => n.id === f.id);
  // One list for everything, laid out like a warehouse: tabs, search, filters, cards with the stock, a detail card.
  // Entry: { id, ico, name, sec: section, tier, known: false hides the name, have: in stock or owned, note: corner text, about: () => lines, ways: see below }
  // ways: () => [[icon, where, text]], how to get it. Worked out from the same tables and rules the game rolls with, never written
  // by hand for one entry, so a changed rule or a new item stays right. Shown for unknown entries too. tests/codex.cjs plays the sources and compares.
  const nameList = list => list.join(_t('、'));
  // Which boss grades it drops at, as words. Better grades leave the plain things out.
  function gradeWords(has) {
    const G = window.RIFT_ADVENTURE.GRADES, on = G.filter(has);
    if (on.length === G.length) return '';
    if (has(G.at(-1))) return on.length > 1 ? _t`，${on[0].name}以上难度` : _t`，只在${on[0].name}难度`;
    return _t`，只在${nameList(on.map(g => g.name))}难度`;
  }
  const waitRow = lv => ['🏗️', _t('扩建'), _t`扩建到 ${lv} 级后才会出现`];
  // A boss recipe has one way only: the first win at 地狱 against its own boss.
  function bossRecipeWay(id) {
    const A = window.RIFT_ADVENTURE, key = Object.keys(D.BOSS_GIFTS).find(k => D.BOSS_GIFTS[k].recipe === id);
    return key && ['👑', _t('首领'), _t`第一次打赢${A.GRADES[3].name}难度的${A.BOSSES.find(b => b.key === key).name}`];
  }
  // A copy of a curio food (D.CURIOS): copied in the workshop, or dropped, once its original was found. The codex entry of the original says the same once it is found.
  function curioWays(id) {
    const C = D.CURIO_DROP, make = D.makePlan(id), pct = p => +(p * 100).toFixed(2) + '%';
    return [['⚗️', _t('加工坊'), _t`找到原版以后，工厂 Lv.${make.lv} 起可以复制：` + partList(make.needs) + _t`，每批 ${make.count} 份。`],
      ['🧭', _t('巡航探索'), _t`扫描 Lv.${C.cruiseLevel} 每次捕获，有 ${pct(C.cruise)} 的机会掉 ${C.count} 份复制品，从找到过的奇珍里随机一种。`],
      ['👑', _t('首领'), _t`${window.RIFT_ADVENTURE.GRADES.at(-1).name}难度亲手打出 SSS 评级，有 ${pct(C.boss)} 的机会掉 ${C.count} 份复制品，从找到过的奇珍里随机一种。练习和速战不算。`]];
  }
  function itemWays(id) {
    const A = window.RIFT_ADVENTURE, it = D.ITEMS[id], { tier, cat } = it, F = D.FARM, out = [], known = state.discoveredItems.includes(id) || state.vault[id] > 0;
    if (it.curio) return curioWays(id);
    if (foodWait(id)) return [waitRow(foodWait(id))];      // not opened by the diner's level yet: nothing else is true until then
    const odds = D.EXPLORE_LEVELS.map(l => l.probs[tier]), last = D.EXPLORE_LEVELS.filter(l => l.probs[tier] > 0).at(-1).lv;
    const trips = featureOpen('trip');      // a diner that cannot go out yet hears only of ways it has
    if (trips) out.push(['🧭', _t('巡航探索'), _t`裂隙、宝箱，还有遗迹的「${adventure.sitesOf(id).join(_t('」「'))}」。`
      + (comesAlong(id) ? _t('抓别的素材时也常附带。') : odds.at(-1) > odds[0] ? _t('扫描等级越高越容易遇到。') : last < odds.length ? _t`主要在扫描 Lv.1 到 Lv.${last}。` : '')]);
    const from = A.GRADES.filter(g => g.loot[tier] > 0);
    if (trips && from.length) {
      const own = A.BOSSES.filter(b => b.cat === cat).map(b => b.name), grades = gradeWords(g => from.includes(g));
      out.push(['👑', _t('首领'), (A.BOSS_EXTRA.includes(cat) ? _t`${nameList(own)}掉得最多，其他首领也会掉` : _t`${nameList(own)}会掉`) + grades + _t('。')]);
    }
    if (tier <= D.AUTO_BUY.maxTier) out.push(['🏪', _t('食材市场'), _t('每小时随机上架。') + (canOrder(id) ? _t('见过以后还能指定订货。') : '')]);
    const sellers = tradersOf(id);
    if (trips && sellers.length) out.push(['🧳', _t('旅商'), _t`${nameList(sellers.map(m => m.name))}有时会卖。`]);
    const grow = D.growPlan(id), make = D.makePlan(id), swap = swapLevel(id);
    if (grow) out.push(['🌱', _t('培育'), _t`工厂 Lv.${grow.lv} 起可以种养` + (tier > F.startTier ? _t('，要先有 1 份样本') : '') + _t('。')]);
    if (make) out.push(['⚗️', _t('加工坊'), _t`工厂 Lv.${make.lv} 起可以做` + (known ? _t('：') + partList(make.needs) : '') + _t('。')]);
    if (swap) out.push(['📋', _t('交换订单'), _t`工厂 Lv.${swap} 起，用养料来换。`]);
    if (id === F.scrap) out.push(['🍽️', _t('餐厅'), _t`每做 ${F.scrapEvery} 道菜留下 1 份。`]);
    if (tier <= GATHER_TOP) out.push(['🧺', _t('自动采集'), _t('菜单上的菜用到它又缺货时，会自己带回来。')]);
    if (trips && window.RIFT_EVENTS.paid(id)) out.push(['🏆', _t('首领狂想'), tier >= window.RIFT_EVENTS.PICKED ? _t('每周结算的奖励里可以自选，要先见过它。') : _t('每周结算的奖励里会有。')]);
    return out;
  }
  const catName = cat => FILTER_CATS.find(x => x[0] === cat)?.[1] || '';
  const codexItems = want => Object.entries(D.ITEMS).filter(([, it]) => (it.cat === 'junk') === want).map(([id, it]) => ({
    id, ico: itemIco(it), name: it.name, sec: catName(it.cat), tier: it.tier, known: state.discoveredItems.includes(id) || state.vault[id] > 0, have: state.vault[id] || 0,
    tag: D.isVessel(id) ? '🍽️' : '', fresh: !!D.knownTaste(id).fresh, about: () => itemAbout(id), ways: () => itemWays(id)
  }));
  // Suggested seasoning and cooking. Better food has more suitable ways, and some are always kept back.
  function tasteAbout(id) {
    const k = D.knownTaste(id), traits = k.traits && _t('⚗️ 特性：') + tasteWords(k.traits, D.TRAITS);
    if (D.isSpice(id)) return [k.flav && _t('🧂 调味料，味道：') + tasteWords(k.flav, D.FLAVORS), traits];
    if (!k.own) return [];
    // A like the player found by cooking carries a small mark; a new one also the new-tag, until the entry has been looked at.
    const mark = x => k.found.includes(x) ? ` <span class="found-mark" title="${_t('自己发现的')}">🔎</span>` + (k.fresh.includes(x) ? ` <i class="new-tag">${_t('新')}</i>` : '') : '';
    // One of a pair is only right on its own side, so only the techniques of that side are named.
    const pair = D.texPair(id), sided = t => t === pair[0] ? _t`外${D.TEXTURES[t]}` : t === pair[1] ? _t`里${D.TEXTURES[t]}` : D.TEXTURES[t];
    const ways = t => _t`${sided(t)}（${Object.values(D.LAB_METHODS).filter(m => m.tex.includes(t) && D.texFits(id, m.out ? t.toUpperCase() : t)).map(m => m.name).join(_t('、'))}）` + mark(t);
    return [_t('✋ 本来口感：') + tasteWords(k.own, D.TEXTURES), traits, _t('🧂 建议调味：') + [...k.flav].map(f => D.FLAVORS[f] + mark(f)).join(_t('、')),
      _t('🍳 建议做法：') + [...k.tex].map(ways).join(_t('、')), k.hidden > 0 && _t`🔒 还有 ${k.hidden} 种合适的味道或口感，要自己试出来`];
  }
  function itemAbout(id) {
    const tools = D.UTENSILS.filter(u => u.cost[id] && !state.unlockedUtensils.includes(u.id)).map(u => u.name);
    const dishes = (state.dishes || []).filter(d => d.materials && d.materials[id]).map(d => d.name);
    const gear = Object.values(D.EQUIP_ITEMS).filter(e => !e.rare && e.craftCost.items[id]).map(e => e.name);
    const furniture = D.FURNITURE.filter(f => f.craftCost?.[id]).map(f => f.name);
    const floors = D.FLOORS.filter((f, i) => i > state.floor && f.parts?.[id]).map(f => f.cols + ' × ' + f.rows);
    const plant = [...F.levels, ...F.halls, ...F.helper.hire].some(x => x.cost[id]);
    return [D.ITEMS[id].desc, ...tasteAbout(id), D.isVessel(id) && _t('🍽️ 器皿：客人点餐时用来盛菜。'),
      tools.length && _t('🔨 打造厨具要用：') + tools.join(_t('、')), gear.length && _t('🛡️ 制作装备要用：') + gear.join(_t('、')),
      furniture.length && _t('🪑 制作家具要用：') + furniture.join(_t('、')),
      floors.length && _t('🏗️ 扩建店面要用：') + floors.slice(0, 4).join(_t('、')) + (floors.length > 4 ? ' …' : ''), plant && _t('🌱 培育工厂升级和扩建要用。'),
      dishes.length && _t('🍲 菜谱要用：') + dishes.slice(0, 6).join(_t('、')) + (dishes.length > 6 ? ' …' : '')];
  }
  const partList = cost => Object.entries(cost || {}).map(([id, n]) => `${itemIco(D.ITEMS[id])}${D.ITEMS[id].name}×${n}`).join(_t('、'));
  const dishStars = d => `🍊${d.edibleStars} 💀${d.darkStars}`;
  function codexRecipes() {
    const own = state.dishes.filter(d => !d.isUR).map(d => ({ id: 'dish' + d.id, ico: recipePage(d, 78), name: d.name, sec: _t('自己研发'), have: 1, note: dishStars(d),
      ways: () => [['🧪', _t('菜品实验'), _t('自己做出来，或在别的餐厅吃会的。')]], about: () => [_t`需要厨艺 Lv.${d.reqLevel}`, partList(Object.fromEntries(Object.entries(d.materials || {}).filter(([k]) => D.ITEMS[k])))] }));
    return [...own, ...D.COLLECTION.map(r => { const ok = state.urUnlocked.includes(r.id);
      return { id: r.id, ico: recipePage(r, 78), tier: r.tier, name: r.name.replace(_t('【UR】'), ''), sec: _t('收藏菜谱'), known: ok, have: ok ? 1 : 0, note: dishStars(r), ways: () => bossRecipeWay(r.id) ? [bossRecipeWay(r.id)] : recipeWait(r.id) ? [waitRow(recipeWait(r.id))] : [['🧭', _t('巡航探索'), _t('抓到素材或打开宝箱时，有机会领悟。扫描等级越高机会越大。')], ['🚶', _t('逛街'), _t('别的餐厅有卖时，同一道多点几次，有机会学会。')]],
        about: () => [r.desc, _t`${r.steps} 步 · 需要厨艺 Lv.${r.reqLevel}`, _t('厨具：') + r.utensils.join(_t('、')), _t('材料：') + partList(r.materials), _t('器皿：') + r.vesselName] }; })];
  }
  const codexTools = () => D.UTENSILS.map(u => { const ok = state.unlockedUtensils.includes(u.id);
    return { id: u.id, ico: D.bookPic('u_' + u.id), name: u.name, have: ok ? 1 : 0, note: ok ? '✓' : '', about: () => [u.desc], ways: () => [Object.keys(u.cost || {}).length ? ['🔨', _t('打造'), _t('在「后厨管理」的「厨具管理」：') + partList(u.cost) + (u.goldCost ? ` ${COIN}${D.money(u.goldCost)}` : '')] : ['🎒', _t('自带'), _t('一开始就有。')]] }; });
  function furnitureWays(f) {
    if (f.required) return [['🎒', _t('自带'), _t('一开始就有，也不能收走。')]];
    const lv = Object.keys(D.LEVEL_THINGS).find(n => D.LEVEL_THINGS[n] === 'furn:' + f.id), byLevel = lv && ['🎁', _t('扩建赠送'), _t`扩建到 ${lv} 级时送 1 件。`];
    if (furnWait(f.id)) return [waitRow(furnWait(f.id)), byLevel].filter(Boolean);
    const gift = D.UTENSILS.filter(u => u.gift === f.id).map(u => u.name);
    return [['🔨', _t('制作'), _t('在餐厅右上角的「布置」：') + partList(f.craftCost) + (f.goldCost ? ` ${COIN}${D.money(f.goldCost)}` : '')],
      gift.length && ['🎁', _t('附送'), _t`第一次打造${nameList(gift)}时送 1 个。`], byLevel,
      inChests(f) && [D.chestIco, _t('宝箱'), _t('巡航探索的宝箱里，有时会有成品或图纸。学会图纸后制作不用金币。')],
      ['🧳', _t('旅商'), _t`${nameList(D.MERCHANT_TYPES.filter(m => m.sellsFurniture).map(m => m.name))}有时会卖。`]].filter(Boolean);
  }
  const codexFurniture = () => D.FURNITURE.map(f => {
    const n = (state.furnitureInv[f.id] || 0) + [...state.layout, ...(state.front?.items || [])].filter(x => x.id === f.id).length;
    return { id: f.id, ico: furnitureIcon(f), name: f.name, sec: BUILD_TABS.find(([key]) => key === f.cat)?.[1] || _t('摆设'), have: n, about: () => [f.bonusText], ways: () => furnitureWays(f) }; });
  // The machines of the factory. A bed counts the plots that use it now.
  function codexMachines() {
    const inUse = key => farmPlots().filter(p => D.growPlan(p.id)?.bed === key).length, build = kind => [['🏗️', _t('建造'), _t`在培育工厂的「设备扩建」，工厂 Lv.${D.FARM.halls.find(h => h.kind === kind).lv} 起。`]];
    const beds = [['plant', _t('种蔬菜和谷物，在空地播种就会搭好。')], ['fungi', _t('种各种菌菇，在空地接种就会搭好。')], ['sea', _t('养水产，在空地投喂就会搭好。')], ['meat', _t('培养肉类，在空地开工就会搭好。')], ['season', _t('发酵调味料，在空地开工就会搭好。')]];
    return [...beds.map(([key, text]) => ({ id: 'bed-' + key, ico: D.bookPic('m_bed-' + key), name: BEDS[key].label, sec: _t('培育设备'), have: inUse(key), ways: () => [['🌱', _t('自动搭好'), text]], about: () => [_t('数量是现在正在使用的地块。')] })),
      { id: 'maker', ico: D.bookPic('m_maker'), name: _t('加工机'), sec: _t('厂房与帮手'), have: farmMakers().length, about: () => [D.rarityText(_t('把 III 级食材做成 IV 级，再一步步做到 VI 级。')), _t`每座加工坊有 ${D.FARM.hallMakers} 台。`], ways: () => build('make') },
      { id: 'hall-make', ico: D.bookPic('m_hall-make'), name: _t('加工坊'), sec: _t('厂房与帮手'), have: builtHalls('make'), about: () => [_t('放加工机的厂房。所有机器都在同一间。')], ways: () => build('make') },
      { id: 'hall-grow', ico: D.bookPic('m_hall-grow'), name: _t('温室'), sec: _t('厂房与帮手'), have: builtHalls('grow'), about: () => [_t`每座多 ${D.FARM.hallPlots} 块地。`], ways: () => build('grow') },
      { id: 'robot', ico: adventure.icon(['advfoes', 4]), name: _t('帮手机器人'), sec: _t('厂房与帮手'), have: state.farmHelpers || 0, about: () => [D.rarityText(_t`自动收获、自动再种，最高到 ${D.TIERS[botTier()].tag} 级，随工厂等级提升。`)], ways: () => [['🤝', _t('聘请'), _t`在培育工厂的「帮手设置」，工厂 Lv.${D.FARM.helper.lv} 起。`]] }];
  }
  function codexGear() {
    const a = state.adv, worn = Object.values(a.equip || {}), statText = adventure.statLine;
    return [...Object.values(D.EQUIP_ITEMS).map(e => ({ id: e.id, ico: D.kitPic(e.id) || e.ico, name: e.name, tier: e.tier, sec: D.EQUIP_SLOTS.find(x => x.id === e.slot)?.name || '',
        have: (a.gearInv?.[e.id] || 0) + worn.filter(id => id === e.id).length + (a.equipBag || []).concat(a.gearWait || []).filter(x => x.baseId === e.id).length,
        about: () => e.id === 'star_pan' ? [(() => { const s = { ...e }; for (const t of D.panTraitsList(a.panTraits)) if (t) s[t.key] = (s[t.key] || 0) + t.value; return statText(s); })(), e.desc] : [statText(e), e.desc], ways: () => e.id === 'star_pan' ? [['👑', _t('首领'), _t('全部首领达到困难或更高难度后获得。')]] : [['🔨', _t('制作'), _t('在「装备属性」的「装备制作」：') + partList(e.craftCost.items) + ` ${COIN}${D.money(e.craftCost.gold)}`],
          ['👑', _t('首领'), _t('每位首领都可能掉，评级 S 以上才有。难度越高，品质越好。')], window.RIFT_GUIDE?.gifts.includes(e.id) && ['📜', _t('主线任务'), _t('途中会送 1 件。')]].filter(Boolean) }))];
  }
  const codexSkills = () => Object.entries(window.RIFT_ADVENTURE.SKILLS).map(([id, k]) => { const lv = adventure.rankOf(id), A = window.RIFT_ADVENTURE;
    return { id, ico: D.kitPic(id) || k.ico, name: k.name, sec: A.BRANCHES[A.TREE[id].col], have: lv, note: lv ? 'Lv.' + lv : '', about: () => [adventure.tasteOf(id), k.text(1 + A.TREE_RULES.rankStep * Math.max(0, lv - 1), undefined, 1 + A.TREE_RULES.rankStep * Math.max(0, lv - 1))], ways: () => {
      const tool = D.UTENSILS.find(u => u.id === id && Object.keys(u.cost || {}).length), from = A.TREE[id].from;
      return [['📖', _t('技能树'), _t('在「技能配置」用技能点学习和升级。') + (from ? _t`要先学「${A.SKILLS[from].name}」。` : '') + (tool ? _t`需要厨具：${tool.name}。` : '')]];
    } }; });
  const codexTraders = () => D.MERCHANT_TYPES.map(m => { const ok = state.discoveredMerchants.includes(m.id); return { note: '', id: m.id, ico: D.bookPic('t_' + m.id), name: m.name, known: ok, have: ok ? 1 : 0, ways: () => [['🧭', _t('巡航探索'), _t('有的裂隙后面是旅商。')], ['🍽️', _t('餐厅'), _t('营业时偶尔会走进来，要在离开前回应。')]], about: () => [m.desc] }; });
  // Older saves did not note whom the player met, but their records name the ones already beaten.
  const metBefore = (id, records = []) => state.met.includes(id) || Object.keys(state.bestTimes || {}).some(k => records.some(r => k.startsWith(r + '_')));
  function codexBeasts() {
    const A = window.RIFT_ADVENTURE, entry = (id, x, sec, records, about, ways) => { const ok = metBefore(id, records); return { note: '', id, ico: x.ico, name: x.name, sec, known: ok, have: ok ? 1 : 0, about, ways: () => ways }; };
    // The first find of a fight is of the creature's own kind, the rest is mixed. On a cruise it can carry another kind than in a ruin.
    const loot = cats => _t`掉落里通常有${[...new Set(cats)].map(catName).join(_t('或'))}，其余随机。`;
    const ambush = ['🧭', _t('巡航探索'), _t('进入裂隙时可能遇袭。')], duel = ['🏚️', _t('遗迹'), _t('巡航时走进遗迹，会在「遭遇战」碰到。')], mimic = threats[3];
    const foe = f => { const raid = threats.slice(0, 3).find(t => t.name === f.name);
      return entry(f.icon.join(''), { ico: adventure.icon(f.icon), name: f.name }, _t('野外生物'), ['foe_' + f.name, 'ambush_' + f.name], () => [loot(raid ? [raid.cat, f.cat] : [f.cat])], raid ? [ambush, duel] : [duel]); };
    return [...A.FOES.map(foe), entry('foes3', { ico: mimic.icon, name: mimic.name }, _t('野外生物'), ['ambush_' + mimic.name], () => [loot([mimic.cat])], [[D.chestIco, _t('宝箱'), _t('打开巡航探索的宝箱时，有时是它假扮的。')]]),
      ...A.BOSSES.map(b => entry(b.key, { ico: adventure.icon(b.icon), name: b.name }, _t('首领'), [b.key], () => [b.trait, b.how, _t('掉落以这一类为主：') + b.kind], [['👑', _t('首领挑战'), _t('在「探险」页面选它挑战，练习不算。')]]))];
  }
  const codexRuins = () => adventure.sites().map(x => { const ok = metBefore('site-' + x.id); return { note: '', id: 'site-' + x.id, ico: x.icon, name: x.name, known: ok, have: ok ? 1 : 0, ways: () => [['🏚️', _t('遗迹'), _t('巡航时走进遗迹，途中会随机碰到。')]], about: () => [x.text] }; });

  // The ultra-rare entries stand in a section of their own on every page. What they are stays hidden until they are found; where, and how rarely, does not.
  const RARE_WAYS = {
    plant: ['🧭', _t('巡航探索'), _t('捕获菌植或调味素材时')], sea: ['🧭', _t('巡航探索'), _t('捕获水产素材时')], meat: ['🧭', _t('巡航探索'), _t('捕获肉类素材时')], junk: ['🧭', _t('巡航探索'), _t('捕获杂物素材时')],
    chest: [D.chestIco, _t('宝箱'), _t('打开巡航探索的宝箱时')], fight: ['⚔️', _t('战斗'), _t('击退巡航或遗迹里的敌人时')], boss: ['👑', _t('首领'), _t('打败首领时，练习不算')],
    trader: ['🧳', _t('旅商'), _t('和旅商打开交易时')], ruin: ['🏚️', _t('遗迹'), _t('在遗迹里翻开一个事件时')], harvest: ['🌱', _t('培育'), _t('在工厂亲手收成一块地时，机器人收的不算')], maker: ['⚗️', _t('加工坊'), _t('在工厂收取一台加工机时')],
    story: ['📖', _t('餐厅故事'), _t('餐厅扩建到 26 级，看故事的结局时得到。')] };
  const rareRow = (r, row) => { const known = state.rares.includes(r.id), [ico, name, at] = RARE_WAYS[r.on], when = D.RARE_LEVEL[r.id] ? _t`店面 ${D.RARE_LEVEL[r.id]} 级起，` + at : at;
    const copy = D.CURIOS.find(c => D.ITEMS[c].curio === r.id), copies = () => [_t`可以复制成能下锅的「${D.ITEMS[copy].name}」。`, ...curioWays(copy).map(([i, where, text]) => `${i} ${where}${_t('：')}${text}`)];
    return { id: r.id, note: '', have: known ? 1 : 0, about: () => [r.desc, ...(known && copy ? copies() : [])], ...row, ico: r.tab === 'recipe' && row ? row.ico : D.rarePic(r.id), name: rareText(r).name, sec: _t('✨ 奇珍'), known, tier: ['food', 'build', 'recipe', 'gear'].includes(r.tab) ? 5 : undefined,
      ways: () => [[ico, name, r.p ? when + _t`，每次有 ${+(r.p * 100).toFixed(2)}% 的机会。` : when]] }; };
  const withRares = (tab, list) => () => { const rows = list(), of = D.RARES.filter(r => r.tab === tab), ids = new Set(of.map(r => r.id));
    return [...rows.filter(e => !ids.has(e.id)), ...of.map(r => rareRow(r, rows.find(e => e.id === r.id)))]; };
  // In English, the same Chinese word is a verb on a key or a kind of foe elsewhere.
  const tabName = (zh, en) => window.RIFT_I18N?.lang === 'en' ? en : zh;
  const CODEX = {
    btnCodexMat: [['food', _t('食材'), () => codexItems(false)], ['build', _t('建材'), () => codexItems(true)]],
    btnCodexTool: [['recipe', _t('菜谱'), codexRecipes], ['tools', _t('厨具'), codexTools], ['furn', _t('家具'), codexFurniture], ['machine', _t('设备'), codexMachines]],
    btnCodexWar: [['gear', tabName(_t('装备'), 'Gear'), codexGear], ['skill', _t('技能'), codexSkills]],
    btnCodexMore: [['trader', _t('旅商'), codexTraders], ['beast', tabName(_t('生物'), 'Creatures'), codexBeasts], ['ruin', _t('遗迹'), codexRuins]]
  };
  // What was owned once stays collected, also after it is sold, taken apart or reset.
  for (const pages of Object.values(CODEX)) for (const page of pages) page[2] = withRares(page[0], page[2]);
  goneAgain = [['furn', codexFurniture], ['gear', codexGear], ['skill', codexSkills], ['machine', codexMachines]];
  function noteOwned() {
    if (!goneAgain) return;                                    // the game is still loading
    try {
      const had = state.had ||= {};
      for (const [tab, list] of goneAgain) for (const e of list()) if (e.have) had[tab + ':' + e.id] = 1;
      window.RIFT_HONORS.note(state);
      lockIn();
    } catch (err) { console.warn(err); }                       // never in the way of saving
  }
  const hadOnce = (tab, e) => !!(e.have || state.rares.includes(e.id) || state.had?.[tab + ':' + e.id]);
  const collected = (tab, e) => ['food', 'build'].includes(tab) ? e.known : hadOnce(tab, e);
  const inBook = (tab, e) => tab !== 'recipe' || D.COLLECTION.some(r => r.id === e.id);
  // What the nameless adventurer wrote beside a learned dish of the collection: a page of the notebook (dish-notes.js). The five ultra-rare dishes
  // have a scene of the story instead (story.js), behind a key. A dish that is not learned shows nothing of it.
  const pageText = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function dishPage(e) {
    if (codexView.tab !== 'recipe' || !e.known || !D.COLLECTION.some(r => r.id === e.id)) return '';
    const note = D.DISH_NOTES?.[e.id];
    if (note) return `<section class="dish-note"><h4>${_t('无名冒险者的笔记')}</h4><p>${pageText(note)}</p></section>`;
    return window.RIFT_STORY?.sceneOf?.(e.id) ? `<div class="dish-tale"><button type="button" class="craft-btn" data-tale="${e.id}">${_t('看故事')}</button></div>` : '';
  }
  // The whole codex without the player's own dishes, which have no end. Counted again after 5 seconds at the earliest.
  let bookSeen = null;
  function codexBook(fresh = false) {
    if (!fresh && bookSeen && bookSeen.of === state && Math.abs(Date.now() - bookSeen.at) < 5000) return bookSeen;
    let got = 0, total = 0;
    for (const [tab, , list] of Object.values(CODEX).flat()) for (const e of list()) {
      if (!inBook(tab, e)) continue;
      total++; got += collected(tab, e);
    }
    return bookSeen = { got, total, of: state, at: Date.now() };
  }
  const CODEX_SORTS = [['tier', _t('品质高→低')], ['count', _t('数量多→少')], ['name', _t('名称')]], CODEX_STATES = [['', _t('全部')], ['have', _t('持有')], ['new', _t('未获得')]];
  const codexView = { key: 'btnCodexMat', tab: 'food', cat: '', tier: '', q: '', show: '', sort: 'tier', open: null };
  const codexTab = () => CODEX[codexView.key].find(([id]) => id === codexView.tab);
  const codexList = () => codexTab()[2]().map(e => ({ known: true, note: e.have ? '×' + e.have : '', ...e, cat: e.sec }));
  // Pages where "in stock" makes no sense say how much of them has been seen or learned.
  const counted = () => ['food', 'build', 'furn', 'gear'].includes(codexView.tab);
  function openCodex(key, tab = CODEX[key][0][0]) {
    Object.assign(codexView, { key, tab, cat: '', tier: '', q: '', open: null });
    renderCodex();
    pageTop($('codexScroll'));
  }
  for (const key of Object.keys(CODEX)) $(key).onclick = () => openCodex(key);
  function renderCodex() {
    for (const key of Object.keys(CODEX)) { $(key).classList.toggle('open', key === codexView.key); $(key).setAttribute('aria-pressed', String(key === codexView.key)); }
    $('codexTabs').innerHTML = CODEX[codexView.key].map(([id, name]) => `<button class="subtab-btn ${id === codexView.tab ? 'active' : ''}" data-ctab="${id}">${name}</button>`).join('');
    $('codexTabs').querySelectorAll('[data-ctab]').forEach(b => { b.onclick = () => openCodex(codexView.key, b.dataset.ctab); });
    PICK.fill($('codexSort'), CODEX_SORTS, codexView.sort, _t('排序')); PICK.fill($('codexState'), CODEX_STATES, codexView.show, _t('显示范围'));
    $('codexSearch').value = codexView.q; $('codexSearch').placeholder = _t('搜索名称');
    $('codexSort').hidden = codexList().every(e => e.tier === undefined);
    drawCodexFilter();
    drawCodex();
  }
  function drawCodexFilter() {
    const list = codexList(), secs = [...new Set(list.map(e => e.sec).filter(Boolean))];
    renderFilter($('codexFilter'), codexView, () => { drawCodexFilter(); drawCodex(); }, '', secs.length > 1 ? [['', _t('全部')], ...secs.map(x => [x, x])] : [], list.some(e => e.tier !== undefined));
  }
  $('codexSort').onchange = e => { codexView.sort = e.target.value; drawCodex(); };
  $('codexState').onchange = e => { codexView.show = e.target.value; drawCodex(); };
  $('codexSearch').oninput = e => { codexView.q = e.target.value; if (codexView.q) noteGuide('codex_search'); drawCodex(); };
  // While the kitchen runs, only the cards change. Replacing the search field would close the phone keyboard and drop the typed text.
  let codexDrawn = '';
  const codexStock = () => JSON.stringify([state.vault, state.discoveredItems.length]);
  function refreshCodex() { if (codexView.key === 'btnCodexMat' && codexStock() !== codexDrawn) drawCodex(true); }
  // how: true when the page draws itself again (the kitchen's clock), the id of a card when that card was pressed.
  function drawCodex(how) {
    const body = $('codexBody'), v = codexView, q = v.q.trim().toLowerCase();
    // New finds of a food stay marked while its entry is open, and are taken as looked at once the player moves on.
    if (v.looked && v.looked !== v.open) { const r = state.finds?.[v.looked]; if (r?.n) { delete r.n; saveState(); } v.looked = null; }
    const all = codexList();
    codexDrawn = codexStock();
    pageTop($('codexScroll'), [v.tab, v.cat, v.tier, v.sort, v.show, v.q].join());
    // Drawing again must not move what the player looks at: the pressed card, or else the open entry. An open card above goes
    // away, and the cards go in before the detail card does (a short page, such as a search, is pulled to the top right then).
    // So the place is put back at the end.
    const scroll = $('codexScroll'), keep = scroll.scrollTop, view = how && scroll.getBoundingClientRect?.(), held = how === true ? v.open : how;
    const topOf = sel => body.querySelector?.(sel)?.getBoundingClientRect?.();
    const anchor = held && view && [`[data-entry="${held}"]`, `.vault-detail[data-of="${held}"]`].find(sel => { const r = topOf(sel); return r && r.bottom > view.top && r.top < view.bottom; });
    const was = anchor && topOf(anchor).top;
    const hold = () => { scroll.scrollTop = keep; const now = anchor && topOf(anchor); if (now) scroll.scrollTop += now.top - was; };
    // How much of this page is collected. The player's own dishes have no end, so they are left out, as in codexBook.
    const goal = all.filter(e => inBook(v.tab, e)), got = goal.filter(e => collected(v.tab, e)).length, stock = all.reduce((n, e) => n + e.have, 0);
    const pct = got ? Math.max(1, Math.floor(got * 100 / goal.length)) : 0, fill = $('codexFill');   // 100 only when nothing is missing
    $('codexCount').textContent = `${codexTab()[1]} ${got}/${goal.length}`; $('codexPct').textContent = pct + '%';
    $('codexStock').textContent = counted() ? _t`共 ${stock} 件` : '';
    fill.style.setProperty?.('--p', pct); fill.parentElement?.classList.toggle('full', pct === 100);
    // What is there comes first, then what is known, then the unknown.
    const rank = e => e.have ? 0 : e.known ? 1 : 2;
    const by = { tier: (a, b) => (b.tier ?? 0) - (a.tier ?? 0), count: (a, b) => b.have - a.have, name: () => 0 }[v.sort];
    const list = all.filter(e => passes(v, e) && (!q || e.known && e.name.toLowerCase().includes(q)) && (!v.show || (v.show === 'have') === !!e.have || how === true && e.id === v.open));   // what is being read stays, also when it just ran out
    list.sort((a, b) => rank(a) - rank(b) || by(a, b) || (v.sort === 'name' || a.tier !== undefined ? a.name.localeCompare(b.name) : 0));
    if (!list.length) { body.innerHTML = `<div class="vault-empty">${_t('没有符合条件的条目。')}</div>`; return; }
    const card = e => `<button class="vault-card ${v.open === e.id ? 'on' : ''} ${e.known ? e.have ? '' : 'none' : 'locked'}" style="--tc:${e.tier !== undefined ? D.TIERS[e.tier].color : '#8a7263'}" data-entry="${e.id}">
        ${D.rarity(e.tier)}<span class="vault-ico">${e.known ? e.ico : '❓'}</span><span class="vault-name">${e.known ? e.name : _t('未发现')}</span>${e.known && e.note ? `<span class="vault-n">${e.note}</span>` : ''}${e.known && e.tag ? `<span class="vault-tag">${e.tag}</span>` : ''}${e.known && e.fresh ? `<i class="new-tag">${_t('新')}</i>` : ''}</button>`;
    const secs = [...new Set(all.map(e => e.sec))].map(sec => [sec, list.filter(e => e.sec === sec)]).filter(([, l]) => l.length);
    body.innerHTML = secs.map(([sec, l]) => `<div class="vault-sec">${sec ? `<div class="sub-head">${sec} <small>${l.length}</small></div>` : ''}<div class="vault-grid">${l.map(card).join('')}</div></div>`).join('');
    body.querySelectorAll('[data-entry]').forEach(b => { b.onclick = () => { v.open = v.open === b.dataset.entry ? null : b.dataset.entry; noteGuide('codex_open'); drawCodex(b.dataset.entry); body.querySelector('.vault-detail-head')?.scrollIntoView?.({ block: 'nearest' }); }; });
    wirePlates(body);   // own dishes show the picture put together from their recipe
    hold();
    const e = list.find(x => x.id === v.open);
    if (!e) return;
    if (e.fresh && e.known) v.looked = e.id;
    const box = document.createElement('div'), tier = e.tier !== undefined ? D.TIERS[e.tier] : null;
    box.className = 'vault-detail';
    box.dataset.of = e.id;
    const lines = (e.known ? e.about() : []).filter(Boolean).map(x => `<p>${x}</p>`), head = ['trader', 'beast', 'ruin'].includes(v.tab) ? _t('在哪里遇到') : _t('获得方式');
    const cut = v.key === 'btnCodexMat' ? 1 : lines.length;   // a material has a long list of uses: how to get it comes first
    const facts = [tier && D.rarity(tier.id), e.sec, e.known && (e.have ? (counted() ? '×' + e.have : e.note) : hadOnce(v.tab, e) ? _t('曾经拥有') : _t('未获得'))].filter(Boolean).join(' · ');
    box.innerHTML = `<div class="vault-detail-head">${e.known ? `<span class="vault-ico big">${e.ico.replace('data-size="31"', 'data-size="103"')}</span>` : '<span class="vault-ico">❓</span>'}<div><b>${e.known ? e.name : _t('未发现')}</b><br><small>${facts}</small></div></div>
      ${lines.slice(0, cut).join('')}${dishPage(e)}<div class="ways"><b>${head}</b>${e.ways().map(([ico, name, text]) => `<p><span>${ico} ${name}</span><span>${text}</span></p>`).join('')}</div>${lines.slice(cut).join('')}`;
    // Right under the row of the card that was tapped, so it is in view.
    const at = body.querySelector(`[data-entry="${e.id}"]`), grid = at?.closest('.vault-grid');
    if (!grid) return;
    const row = [...grid.children].filter(x => x.offsetTop === at.offsetTop).pop();
    row.after(box);
    wirePlates(box);
    hold();
    // The scene is a card over the codex; when it is closed the codex stands as it was left (the same entry open).
    box.querySelector('[data-tale]')?.addEventListener('click', ev => window.RIFT_STORY?.tell?.(ev.currentTarget.dataset.tale, () => drawCodex()));
  }

  function renderDaily() {
    ensureDailyQuests();
    const body = $('dailyBody');
    body.innerHTML = questVisitsHtml() + _t`
      <div class="rep-box">
        <span>📋 每日任务 (${state.daily.date})</span>
        <span style="color:var(--muted);font-size:12px;">每日自动刷新</span>
      </div>
      <div class="card-list">
        ${state.daily.quests.map((q, idx) => {
          const done = q.prog >= q.target;
          const copy = D.DAILY_QUEST_TEMPLATES.find(t => t.id === q.id) || q;
          return _t`
            <div class="card-row ${q.claimed ? 'done' : ''}">
              <div class="rec-info">
                <div class="rec-title">${copy.title} <span style="color:var(--amber);">(${q.prog}/${q.target})</span></div>
                <div class="rec-desc">${copy.desc}</div>
                <div class="rec-cost">奖励：${COIN}${q.rewardGold} · <span class="nowrap"><i class="coin exp"></i>+${q.rewardXp}经验</span> · <span class="nowrap"><i class="coin energy"></i>+${q.rewardEnergy}</span></div>
              </div>
              <button class="craft-btn ${q.claimed ? 'built' : ''}" data-dq="${idx}" ${done && !q.claimed ? '' : 'disabled'}>
                ${q.claimed ? _t('已领取') : (done ? _t('领取') : _t('进行中'))}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    ` + `<div class="rep-box energy-box"><span><i class="coin energy"></i>${_t('传送能源')} ${state.energy}/${D.ENERGY.most}</span><span>${_t`${refillTime()} 补 ${D.ENERGY.add} 点 · 最多存 ${D.ENERGY.most} 点`}</span></div>`;
    bindQuestVisits(body);
    body.querySelectorAll('[data-dq]').forEach(b => {
      const task = state.daily.quests[Number(b.dataset.dq)];
      const row = b.closest('.card-row');
      row.dataset.quest = task.type;
      row.style.setProperty('--progress', Math.min(100, 100 * task.prog / task.target) + '%');
      b.onclick = () => {
        const q = state.daily.quests[Number(b.dataset.dq)];
        if (!q || q.claimed || q.prog < q.target) return;
        q.claimed = true;
        cue('coin'); state.gold += q.rewardGold;
        state.exploreXp += q.rewardXp;
        giveEnergy(q.rewardEnergy);
        noteGuide('daily');
        saveState(); updateHUD(); renderDaily();
        toast(_t`领取奖励 +${q.rewardGold} 金币 +${q.rewardXp}经验！` + _t` 传送能源 +${q.rewardEnergy}`);
      };
    });
  }

  // ---- Layout Edit Mode ----
  // A catalogue below, one piece in hand on the floor or wall, and its keys right beside it.
  const BUILD_TABS = [['table', _t('餐桌')], ['stove', _t('炉灶')], ['decor', _t('摆设')], ['rug', _t('地毯')], ['post', _t('站位')], ['wall', _t('墙饰')], ['look', _t('墙与地')], ['front',_t('门面')]];
  const POST_ROLES = [
    { id: 'boss', name: _t('老板站位'), ico: '👑', color: '#f0a84b', spriteId: 0 },
    { id: 'chef', name: _t('厨师站位'), ico: '👨‍🍳', color: '#ff8a5c', spriteId: 5 },
    { id: 'waiter', name: _t('服务员站位'), ico: '🏃', color: '#57d8dc', spriteId: 10 }
  ];
  // One post per hired chef or waiter (at least one each, at most 4): chef, chef2, chef3 …
  const MAX_POSTS = 4;
  function postRoles() {
    const roles = [POST_ROLES[0]];
    for (const r of POST_ROLES.slice(1)) {
      const n = Math.max(1, Math.min(MAX_POSTS, (state.staff || []).filter(e => e.role === r.id).length));
      for (let k = 0; k < n; k++) roles.push(k ? { ...r, id: r.id + (k + 1), name: `${r.name} ${k + 1}` } : r);
    }
    return roles;
  }
  const visiblePosts = () => Object.fromEntries(postRoles().map(r => [r.id, state.posts?.[r.id] || null]));
  const POST_DIRS = [_t('前右 ↘'), _t('前左 ↙'), _t('后左 ↖'), _t('后右 ↗')];
  let pull = null;                                     // the card of the tray under the finger
  let buildTab = 'table', buildPick = null, draft = null;   // draft: { kind, id, x, y, rot | side, slot, from }
  // Undo: every change of the places keeps what it touched, as it was before. Buying and crafting never go in, and clear the list.
  // The list belongs to one build session and one save: it is dropped when the state is replaced, and when the diner grows.
  let undoList = [], undoOf = null, undoOnly = false;       // undoOnly: right after "store" the undo key stays alone, until the next tap on the diner
  const UNDO_MAX = 60, snapOf = v => JSON.parse(JSON.stringify(v ?? null));
  const clearUndo = () => { undoList = []; undoOnly = false; };
  function undoReady() {
    if (undoOf !== state || undoList.at(-1)?.floor !== state.floor) { undoList = []; undoOf = state; }
    return undoList.length > 0;
  }
  // groups: F floor pieces, street pieces and their stock; W wall pieces and their stock; P posts; D the door.
  // pick: the piece to select again afterwards: { uid } | { wall: [id, side, slot] } | { role } | { door: true }
  function takeUndo(groups, pick, door) {
    const has = g => groups.includes(g), f = state.front;
    return { floor: state.floor, pick, data: {
      ...(has('F') && { layout: snapOf(state.layout), frontItems: snapOf(f.items), frontInv: snapOf(f.inv), stock: snapOf(state.furnitureInv) }),
      ...(has('W') && { wallItems: snapOf(state.walls.items), wallInv: snapOf(state.walls.inv) }),
      ...(has('P') && { posts: snapOf(state.posts) }),
      ...(has('D') && { doorSide: door ? door.side : f.doorSide, door: door ? door.door : f.door })
    } };
  }
  function pushUndo(entry) {
    undoReady(); undoList.push(entry);
    if (undoList.length > UNDO_MAX) undoList.shift();
    paintBuildKeys();
  }
  const pickOf = node => !node ? null : node.side ? { wall: [node.id, node.side, node.slot] } : { uid: node.uid };
  function undoPlace() {
    if (!editMode || !undoReady()) return;
    const { data: d, pick } = undoList.pop(), f = state.front;
    if (d.layout) {
      // A piece that still stands keeps its own object: seats, selections and tests may hold it.
      const by = new Map([...state.layout, ...f.items].map(n => [n.uid, n])), keep = s => { const n = by.get(s.uid); if (!n) return s; for (const k of Object.keys(n)) delete n[k]; return Object.assign(n, s); };
      state.layout = d.layout.map(keep); f.items = d.frontItems.map(keep); f.inv = d.frontInv; state.furnitureInv = d.stock; refitOrders();
    }
    if (d.wallItems) { state.walls.items = d.wallItems; state.walls.inv = d.wallInv; }
    if (d.posts) state.posts = d.posts;
    if ('door' in d) { f.doorSide = d.doorSide; f.door = d.door; }
    cue('make'); saveState();
    const node = pick?.uid != null ? [...state.layout, ...f.items].find(n => n.uid === pick.uid) : pick?.wall ? state.walls.items.find(n => n.id === pick.wall[0] && n.side === pick.wall[1] && n.slot === pick.wall[2]) : null;
    if (pick?.door) selectDoor();
    else if (pick?.role && state.posts[pick.role]) selectPost(pick.role);
    else if (node) select(node);
    else select(null);
  }
  const wideOf = id => D.WALL_ITEMS.find(x => x.id === id).wide;
  const isWindow = id => !!D.WALL_ITEMS.find(x => x.id === id)?.window;      // hung like wall pieces, listed with the walls
  const wallLength = side => side === 'R' ? D.FLOORS[state.floor].cols : D.FLOORS[state.floor].rows;
  // The tile behind the counter belongs to the cashier: nothing else may stand there.
  const onCashier = (x, y, except) => { const ct = state.layout.find(n => n.id === 'f_counter'); if (!ct || ct === except) return false; const t = D.cashierTile(ct); return t.x === x && t.y === y; };
  const roomFree = (n, except) => D.roomFits(n, D.FLOORS[state.floor], state.layout, state.posts, state.front, except);
  const floorFree = (x,y,except) => roomFree({x,y},except);
  // The piece standing on a cell, never a rug under it.
  const solidAt = (x, y) => state.layout.find(n => !D.isRug(n) && D.covers(n, x, y));
  const doorFree = front => {
    const [x,y] = D.roomDoor(D.FLOORS[state.floor],front);
    return !solidAt(x, y);
  };
  const cashierOk = (x, y, rot, self) => { const t = D.cashierTile({ x, y, rot }); return t.x >= 0 && t.y >= 0 && t.x < D.FLOORS[state.floor].cols && t.y < D.FLOORS[state.floor].rows && !Object.values(state.posts || {}).some(p => p && p.x === t.x && p.y === t.y) && !state.layout.some(n => n !== self && !D.isRug(n) && D.covers(n, t.x, t.y)); };
  const postFree = (x, y, role) => x >= 0 && y >= 0 && x < D.FLOORS[state.floor].cols && y < D.FLOORS[state.floor].rows && !onCashier(x, y)
    && !solidAt(x, y)
    && !Object.entries(visiblePosts()).some(([r, p]) => r !== role && p && p.x === x && p.y === y);
  const postAt = at => typeof at[0] === 'number' ? Object.entries(visiblePosts()).find(([, p]) => p && p.x === at[0] && p.y === at[1]) : null;
  const wallFree = (side, slot, id, except) => slot >= 0 && slot + wideOf(id) <= wallLength(side)
    && !state.walls.items.some(n => n !== except && n.side === side && slot < n.slot + wideOf(n.id) && n.slot < slot + wideOf(id));
  const getOutdoorDef = id => D.OUTDOOR_ITEMS.find(x => x.id === id) || D.FURNITURE.find(x => x.id === id && x.outdoor);
  const isOutdoorFurn = id => !!D.FURNITURE.find(x => x.id === id && x.outdoor);
  function getFrontLureBonus() {
    const fr = state.front || {};
    const stDef = D.FRONT_STYLES.find(s => s.id === fr.styleId) || D.FRONT_STYLES[0];
    const itemsLure = (fr.items || []).reduce((sum, n) => sum + (getOutdoorDef(n.id)?.lure || 0), 0);
    return Math.min(0.65, (stDef?.lure || 0) + itemsLure);
  }
  function outdoorTiles(st = state) {
    const { cols, rows } = D.FLOORS[st.floor];
    const side = st.front?.doorSide === 'L' ? 'L' : 'R';
    const doorHalf = (st.front?.style === 2 || st.front?.style === 4) ? 0.95 : 0.65;
    const edgeLen = side === 'R' ? rows : cols;
    const margin = Math.min(doorHalf + 0.05, edgeLen / 2 - 0.1);
    const door = margin + Math.max(0, Math.min(1, st.front?.door ?? 0.5)) * Math.max(0.2, edgeLen - 2 * margin);
    const list = [];
    for (let y = 0; y < rows; y++) {
      if (!(side === 'R' && Math.abs(y + 0.5 - door) < doorHalf + 0.15)) list.push({ x: cols, y });
    }
    for (let x = 0; x <= cols; x++) {
      if (!(side === 'L' && Math.abs(x + 0.5 - door) < doorHalf + 0.15)) list.push({ x, y: rows });
    }
    return list;
  }
  const outdoorFree = (x, y, except) => outdoorTiles().some(t => t.x === x && t.y === y)
    && !(state.front?.items || []).some(n => n !== except && n.x === x && n.y === y);
  // Street pieces sit on the strip just past the shop edge. When the shop grows, that strip moves out,
  // so pieces on the old edge move out with it and never end up inside the shop.
  function moveFrontOut(st, from, to) {
    for (const n of st.front?.items || []) {
      if (to.cols > from.cols && n.x === from.cols) n.x = to.cols;
      if (to.rows > from.rows && n.y === from.rows) n.y = to.rows;
    }
    relocateOutdoorBlocked(st);
  }
  // Saves from v13.9–v13.12 may already hold pieces that an expansion left inside the shop.
  function rescueFrontItems(st) {
    const { cols, rows } = D.FLOORS[st.floor];
    for (const n of st.front?.items || []) {
      if (n.x >= cols || n.y >= rows) continue;
      for (let k = st.floor - 1; k >= 0; k--) {
        const f = D.FLOORS[k];
        if (n.x === f.cols && n.y <= f.rows) { if (n.y === f.rows) n.y = rows; n.x = cols; break; }
        if (n.y === f.rows && n.x <= f.cols) { n.y = rows; break; }
      }
    }
    relocateOutdoorBlocked(st);
  }
  rescueFrontItems(state);
  const outdoorAt = (x, y) => (state.front?.items || []).find(n => n.x === x && n.y === y) || null;
  function relocateOutdoorBlocked(st = state) {
    const fr = st.front;
    if (!fr?.items?.length) return;
    const tiles = outdoorTiles(st), kept = [];
    for (const n of fr.items) {
      if (tiles.some(t => t.x === n.x && t.y === n.y) && !kept.some(k => k.x === n.x && k.y === n.y)) {
        kept.push(n);
      } else {
        const alt = tiles.find(t => !kept.some(k => k.x === t.x && k.y === t.y));
        if (alt) { n.x = alt.x; n.y = alt.y; kept.push(n); }
        else if (isOutdoorFurn(n.id)) (st.furnitureInv ||= {})[n.id] = (st.furnitureInv[n.id] || 0) + 1;
        else fr.inv[n.id] = (fr.inv[n.id] || 0) + 1;
      }
    }
    fr.items = kept;
  }
  const draftFits = () => draft.kind === 'post' ? postFree(draft.x, draft.y, draft.role)
    : draft.kind === 'door' ? true
    : draft.kind === 'outdoor' ? outdoorFree(draft.x, draft.y, draft.from)
    : draft.kind === 'floor' ? roomFree(draft, draft.from) && (draft.id !== 'f_counter' || cashierOk(draft.x, draft.y, draft.rot || 0, draft.from))
    : wallFree(draft.side, draft.slot, draft.id, draft.from);
  function selectDoor() {
    undoOnly = false;
    draft = { kind: 'door', id: 'front_door', side: state.front?.doorSide === 'L' ? 'L' : 'R', door: state.front?.door ?? 0.5 };
    draft.start = { side: state.front?.doorSide, door: state.front?.door };    // where it stood when it was picked: what undo goes back to
    buildTab = 'front';
    buildPick = null;
    renderBuild();
  }
  const stockOf = id => (id.startsWith('o_') ? (state.front?.inv || {}) : id.startsWith('w_') ? state.walls.inv : state.furnitureInv)[id] || 0;

  function selectPost(role) {
    undoOnly = false;
    const p = state.posts[role];
    draft = p ? { kind: 'post', role, id: 'post_' + role, x: p.x, y: p.y, rot: p.rot || 0, from: p } : null;
    buildTab = 'post';
    buildPick = 'post_' + role;
    renderBuild(); showPicked();
  }
  function startPostDraft(role) {
    if (state.posts[role]) { selectPost(role); return true; }
    const { cols, rows } = D.FLOORS[state.floor], far = p => Math.abs(p.x + .5 - cols / 2) + Math.abs(p.y + .5 - rows / 2);
    const spot = Array.from({ length: cols * rows }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) })).filter(p => postFree(p.x, p.y, role)).sort((a, b) => far(a) - far(b))[0];
    if (!spot) { toast(_t('地面没有空位可以设站位')); return false; }
    pushUndo(takeUndo('P', { role }));
    state.posts[role] = { x: spot.x, y: spot.y, rot: 0 };
    cue('make'); saveState(); selectPost(role);
    return true;
  }

  // The piece stands in the diner at once and stays selected. Later changes are kept as soon as they fit.
  function startDraft(id, asOutdoor = id.startsWith('o_') || (buildTab === 'front' && isOutdoorFurn(id))) {
    const out = asOutdoor, wall = id.startsWith('w_');
    let spot;
    if (out) spot = outdoorTiles().find(p => outdoorFree(p.x, p.y));
    else if (wall) spot = ['R', 'L'].flatMap(side => Array.from({ length: wallLength(side) }, (_, slot) => ({ side, slot }))).find(p => wallFree(p.side, p.slot, id));
    else {
      const { cols, rows } = D.FLOORS[state.floor], far = p => Math.abs(p.x + .5 - cols / 2) + Math.abs(p.y + .5 - rows / 2);
      const positions = Array.from({ length: cols * rows }, (_, i) => ({ x:i%cols, y:Math.floor(i/cols) }));
      for (const rot of (D.footprint({id})[0] === D.footprint({id})[1] ? [0] : [0,1])) {
        const [w,h] = D.footprint({id,rot});
        const distance = p => far({x:p.x+(w-1)/2, y:p.y+(h-1)/2});
        const p = positions.sort((a,b) => distance(a)-distance(b)).find(p => roomFree({...p,id,rot}));
        if (p) { spot = {...p,rot}; break; }
      }
    }
    if (!spot && !out && isOutdoorFurn(id)) return startDraft(id, true);
    if (!spot) { toast(out ? _t('店外地面没有空位，先收回一件') : wall ? _t('墙上没有空位，先收回一件') : _t('地面没有空位，先收回家具或扩建')); return false; }
    let node;
    pushUndo(takeUndo(wall ? 'W' : 'F', null));      // a piece out of stock: undo puts it back
    if (out) {
      const fl = D.FLOORS[state.floor];
      const initRot = (spot.y === fl.rows && spot.x < fl.cols) ? 1 : 0;
      if (isOutdoorFurn(id)) state.furnitureInv[id]--;
      else state.front.inv[id]--;
      state.front.items.push(node = { uid: state.nextUid++, id, ...spot, rot: initRot });
    }
    else if (wall) { state.walls.inv[id]--; state.walls.items.push(node = { id, ...spot }); }
    else { state.furnitureInv[id]--; state.layout.push(node = { uid: state.nextUid++, id, ...spot }); }
    if (stationDefs.has(id)) refitOrders();
    cue('make'); saveState(); select(node);
    return true;
  }
  function select(node) {
    undoOnly = false;
    const isOutNode = !!node && (node.id?.startsWith('o_') || (state.front?.items || []).includes(node));
    draft = node && (isOutNode ? { kind: 'outdoor', id: node.id, x: node.x, y: node.y, rot: node.rot || 0, from: node }
      : node.side ? { kind: 'wall', id: node.id, side: node.side, slot: node.slot, from: node }
      : { kind: 'floor', id: node.id, x: node.x, y: node.y, rot: node.rot || 0, from: node });
    if (node) {
      const cat = isOutNode ? 'decor' : node.side ? (isWindow(node.id) ? 'look' : 'wall') : D.FURNITURE.find(f => f.id === node.id)?.cat;
      buildTab = cat === 'counter' ? 'decor' : (cat || 'table');
      buildPick = node.id;
    }
    renderBuild(); showPicked();
  }
  // Nothing in hand and no card: the keys and the card go away. The piece itself stays where it is.
  const deselect = () => { buildPick = null; select(null); };
  // A tap on nothing (empty floor, wall or street, or outside the diner) never moves anything.
  function blankTap() {
    undoOnly = false;
    if (draft) deselect(); else paintBuildKeys();
  }
  // The card of the picked piece in the list comes into view, once the list has stopped moving.
  function showPicked() {
    if (pull?.live) return;
    setTimeout(() => { const one = $('buildBody').querySelector?.('.build-card.on'); if (one) $('buildBody').scrollTop = one.offsetTop - $('buildBody').offsetTop; }, 300);
  }
  // Let go: keep the new place, or go back where it came from. A piece just pulled from the catalogue goes back there.
  function dropDraft(fresh = false) {
    if (!draft) return;
    if (!fresh) noteGuide('move');
    if (draft.kind === 'door') {
      const was = draft.start;
      const side = s => s === 'L' ? 'L' : 'R';
      if (was && (side(was.side) !== side(state.front.doorSide) || (was.door ?? .5) !== (state.front.door ?? .5))) pushUndo(takeUndo('FD', { door: true }, was));
      relocateOutdoorBlocked();
      cue('make'); saveState(); selectDoor();
      return;
    }
    if (draft.kind === 'post') {
      if (draftFits()) {
        if (!fresh && (draft.x !== draft.from.x || draft.y !== draft.from.y)) pushUndo(takeUndo('P', { role: draft.role }));
        Object.assign(draft.from, { x: draft.x, y: draft.y }); cue('make'); saveState(); selectPost(draft.role);
      }
      else if (fresh) { cancelFresh(); toast(_t('该格无法设为站位，已放回原位')); }
      else { selectPost(draft.role); toast(_t('该格无法设为站位，已放回原位')); }
      return;
    }
    if (draft.id === 'f_counter' && floorFree(draft.x, draft.y, draft.from) && !cashierOk(draft.x, draft.y, draft.rot || 0, draft.from)) {
      const r = [1, 2, 3].map(k => ((draft.rot || 0) + k) % 4).find(r => cashierOk(draft.x, draft.y, r, draft.from));
      if (r !== undefined) draft.rot = r;   // turn the counter so its cashier tile is free
    }
    const { kind, x, y, side, slot, from } = draft;
    if (draftFits()) {
      const crosses = isOutdoorFurn(draft.id) && (kind === 'outdoor') !== state.front.items.includes(from);
      const changed = crosses || ((kind === 'floor' || kind === 'outdoor') ? x !== from.x || y !== from.y || (draft.rot || 0) !== (from.rot || 0) : side !== from.side || slot !== from.slot);
      if (!fresh && changed) pushUndo(takeUndo(kind === 'wall' ? 'W' : 'F', pickOf(from)));
      if (isOutdoorFurn(draft.id)) {
        const target = kind === 'outdoor' ? state.front.items : state.layout;
        const source = kind === 'outdoor' ? state.layout : state.front.items;
        if (source.includes(from)) {
          source.splice(source.indexOf(from), 1);
          target.push(from);
        }
      }
      Object.assign(from, (kind === 'floor' || kind === 'outdoor') ? { x, y, rot: draft.rot || 0 } : { side, slot });
      if (restRenderer?.closeUp) noteGuide('zoom_move');
      if (fresh) {
        if (kind === 'floor') advanceDailyQuest('place_furniture', 1); else noteGuide(kind === 'outdoor' ? 'outdoor' : 'hang');
        const placedDef = [...D.FURNITURE, ...D.OUTDOOR_ITEMS, ...D.WALL_ITEMS].find(d => d.id === draft.id);
        if (placedDef?.darkLure > 0) noteGuide('place_dark');
      }
      cue('make'); saveState(); select(from); }
    else if (fresh) { cancelFresh(); toast(_t('没有放下，已收回')); }
    else { select(from); toast(_t('放不下，已放回原位')); }
  }
  // A piece taken out of stock that was not put down: back in stock, and the step that took it is not kept.
  function cancelFresh() {
    if (!draft) return;
    if (draft.kind === 'post') { state.posts[draft.role] = null; saveState(); select(null); undoList.pop(); paintBuildKeys(); return; }
    undoList.pop();
    storeDraft(true);
  }
  // The piece was picked up by a finger that turned out to be one of two: back to its place, as if nothing had happened.
  function putBack(start) {
    if (draft?.kind === 'door') { dragDraft(start); selectDoor(); }
    else if (draft?.kind === 'post') selectPost(draft.role);
    else if (draft) select(draft.from);
  }
  // quiet: a piece that was never put down goes back without a step of its own to undo.
  function storeDraft(quiet = false) {
    if (!draft) return;
    if (draft.kind === 'post') {
      if (!quiet) pushUndo(takeUndo('P', { role: draft.role }));
      state.posts[draft.role] = null;
      saveState(); select(null);
      toast(_t('已恢复为自动站位'));
      undoOnly = !quiet; paintBuildKeys();
      return;
    }
    const { id, from } = draft;
    const kind = isOutdoorFurn(id) ? (state.front.items.includes(from) ? 'outdoor' : 'floor') : draft.kind;
    if (id === 'f_counter') { toast(_t('收银柜台是必放家具，不可收回')); return; }
    if (!quiet) pushUndo(takeUndo(kind === 'wall' ? 'W' : 'F', pickOf(from)));
    if (kind === 'outdoor') {
      state.front.items = state.front.items.filter(n => n !== from);
      if (isOutdoorFurn(id)) state.furnitureInv[id] = stockOf(id) + 1;
      else state.front.inv[id] = stockOf(id) + 1;
    }
    else if (kind === 'floor') { state.layout = state.layout.filter(n => n !== from); state.furnitureInv[id] = stockOf(id) + 1; }
    else { state.walls.items = state.walls.items.filter(n => n !== from); state.walls.inv[id] = stockOf(id) + 1; }
    if (stationDefs.has(id)) refitOrders();
    saveState(); select(null);
    undoOnly = !quiet; paintBuildKeys();
  }
  // A cell with a piece on a rug gives the piece; the rug is taken from a cell where nothing stands on it.
  const pieceAt = at => typeof at[0] === 'string' ? state.walls.items.find(n => n.side === at[0] && at[1] >= n.slot && at[1] < n.slot + wideOf(n.id))
    : solidAt(at[0], at[1]) || state.layout.find(n => D.isRug(n) && D.covers(n,at[0],at[1]));
  // A post on a rug is picked before the rug, except while the rugs are being laid.
  const postFirst = at => buildTab === 'post' || !pieceAt(at) || (D.isRug(pieceAt(at)) && buildTab !== 'rug');
  // A tap selects, or lets go of what is selected. It never moves anything: pieces move by holding and dragging.
  function tapOutdoor(x, y) {
    if (!editMode) return;
    const here = outdoorAt(x, y);
    if (!here) blankTap();
    else if (here === draft?.from) deselect();
    else select(here);
  }
  function tapPiece(...at) {
    if (!editMode) return;
    const pHit = postAt(at);
    if (pHit && postFirst(at)) {
      const [role] = pHit;
      if (draft?.kind === 'post' && draft.role === role) deselect();
      else selectPost(role);
      return;
    }
    const here = pieceAt(at);
    if (!here) blankTap();
    else if (here === draft?.from) deselect();
    else select(here);
  }
  function liftPiece(at) {
    if (!editMode || !at) return false;
    if (at[0] === 'D') {
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
      cue('tap'); selectDoor();
      return true;
    }
    if (at[0] === 'O') {
      const here = outdoorAt(at[1], at[2]);
      if (!here) return false;
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
      cue('tap'); select(here);
      return true;
    }
    const pHit = postAt(at);
    if (pHit && postFirst(at)) {
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
      cue('tap'); selectPost(pHit[0]);
      return true;
    }
    const here = pieceAt(at);
    if (!here) return false;
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
    cue('tap'); select(here);
    return true;
  }
  function dragDraft(at, zone) {
    if (zone && draft && isOutdoorFurn(draft.id)) draft.kind = zone;
    if (!draft) return;
    if (draft.kind === 'door') {
      if (at && doorFree({...state.front,doorSide:at.side,door:at.door})) {
        state.front.doorSide = draft.side = at.side;
        state.front.door = draft.door = at.door;
      }
      return;
    }
    if (!at) { if (draft.kind === 'floor' || draft.kind === 'post' || draft.kind === 'outdoor') draft.x = -1; else draft.slot = -1; }
    else if (draft.kind === 'floor' || draft.kind === 'post' || draft.kind === 'outdoor') { draft.x = at[0]; draft.y = at[1]; }
    else { draft.side = at[0]; draft.slot = Math.min(at[1], wallLength(at[0]) - wideOf(draft.id)); }
  }
  // The keys of the piece in hand stand in the top right corner. Turn and store only where they apply; undo is there while anything can be undone.
  function paintBuildKeys() {
    const keys = $('buildKeys'), can = undoReady();
    keys.hidden = !editMode || !(draft || (undoOnly && can));
    keys.style.visibility = $('trayClose').style.visibility = ''; $('buildTray').style.opacity = '';
    $('draftTurn').hidden = !draft || draft.kind === 'wall' || draft.kind === 'door';
    $('draftStore').hidden = draft?.kind !== 'post';                        // a piece of furniture is stored with the key on its card
    $('draftUndo').disabled = !can;
  }
  // The renderer reports whether the piece is in the air under a finger: the keys and the card step aside, so the piece can be seen.
  function followDraft(u, v, air) {
    $('buildKeys').style.visibility = $('trayClose').style.visibility = air ? 'hidden' : 'visible';
    $('buildTray').style.opacity = air ? '0' : '';
  }

  // Wall pieces and street pieces take their gold and a few plain materials.
  const hasMats = cost => Object.entries(cost).every(([k, n]) => (state.vault[k] || 0) >= n);
  const takeMats = f => Object.entries(f.craftCost).forEach(([k, n]) => { state.vault[k] -= n; });
  const canBuy = f => state.gold >= f.cost && hasMats(f.craftCost);
  function buyOutdoorItem(f) {
    if (!canBuy(f)) { toast(_t('金币或材料不足')); return false; }
    takeMats(f); state.gold -= f.cost; book('big', f.cost); state.front.inv[f.id] = stockOf(f.id) + 1; clearUndo();
    cue('make'); saveState(); updateHUD();
    return true;
  }
  function buyWallItem(f) {
    if (!canBuy(f)) { toast(_t('金币或材料不足')); return false; }
    takeMats(f); state.gold -= f.cost; book('big', f.cost); state.walls.inv[f.id] = stockOf(f.id) + 1; clearUndo();
    cue('make'); saveState(); updateHUD();
    return true;
  }
  const planned = f => state.plans?.includes(f.id);
  const craftGold = f => planned(f) ? 0 : f.goldCost;                  // a learned blueprint: materials only
  const canCraft = f => !f.rare && state.gold >= craftGold(f) && hasMats(f.craftCost);
  function craftFurniture(f) {
    if (!canCraft(f)) { toast(_t('金币或材料不足')); return false; }
    takeMats(f);
    state.gold -= craftGold(f); book('big', craftGold(f)); state.furnitureInv[f.id] = stockOf(f.id) + 1;
    advanceDailyQuest('place_furniture', 1); clearUndo();
    cue('make'); saveState(); updateHUD();
    return true;
  }
  const planPic = () => itemArtHtml({ pic: D.PACK.goods.plan });
  const craftText = f => Object.entries(f.craftCost).map(([k, n]) => {
    const have = state.vault[k] || 0;
    return `<span title="${D.ITEMS[k].name}" style="white-space:nowrap;color:${have >= n ? '#9ef0aa' : '#ff9da8'}">${itemIco(D.ITEMS[k])}${D.ITEMS[k].name} ${have}/${n}</span>`;
  }).join(' · ') + (planned(f) ? ' · ' + planPic() + _t('已有图纸，不用金币') : '');   // the gold is on the key

  // The catalogue rises while the player looks through it, and goes down again as soon as the diner is needed.
  const FURNITURE_TABS = ['table', 'stove', 'decor', 'rug', 'wall'];
  const LOOK_TABS = ['look', 'front'];
  const SHEET_TABS = [...FURNITURE_TABS, ...LOOK_TABS];
  const buildPic = f => FURN_BOX[f.id] ? `<span class="build-pic">${furnPicHtml(f.id, 76, 62, '1px')}</span>` : f.id.startsWith('w_') ? wallIcon(f) : furnitureIcon(f);
  function liftSheet(on) {
    const was = $('buildPanel').classList.contains('up');
    $('buildPanel').classList.toggle('up', on);
    $('buildLift').setAttribute?.('aria-expanded', String(on));
    if (editMode && !!was !== on && !pull?.live) paintCard();
  }
  const pickedPiece = () => (FURNITURE_TABS.includes(buildTab) || (buildTab === 'look' && isWindow(buildPick))) && [...D.FURNITURE, ...D.OUTDOOR_ITEMS, ...D.WALL_ITEMS].find(x => x.id === buildPick && x.id !== 'f_counter');
  // What all furniture brings together, and what is full: from there on, looks alone decide.
  function furnitureTotals() {
    const lb = getLayoutBonuses(), dk = getDarkDecor(), decor = state.upgrades.decor * .1, calm = Math.min(.75, decor + lb.patienceBonus), pct = n => Math.round(n * 100), top = on => on ? ` <b style="color:#9ef0aa;font-size:inherit">${_t("已到顶")}</b>` : '';
    return _t`全店合计：耐心消耗 -${pct(calm)}%` + top(decor + lb.patienceBonus >= .75 - 1e-9) + _t` · 出餐 +${pct(lb.speedBonus)}%` + top(D.chefSpeed(state.upgrades.chef) - lb.speedBonus <= .2 + 1e-9)
      + _t` · 装潢 ${Math.min(40, decorSum())}/40` + top(decorSum() >= 40) + _t` · 招客 +${pct(getFrontLureBonus())}%` + top(getFrontLureBonus() >= .65 - 1e-9)
      + (dk.rawLure > 0 ? _t` · 暗黑客 ${pct(dk.chance)}%` + top(dk.rawLure >= D.DARK.maxBonus - 1e-9) : '')
      + (dk.drain > 0 ? _t` · 暗黑耐心消耗 +${pct(dk.drain)}%` + top(dk.rawDrain >= D.DARK.maxDrain - 1e-9) : '');
  }
  // The picked piece on a card of its own, on top of the raised list: what it does, and the keys to make it and to place it.
  // "Place" lowers the list and the card together, and from there the card is dragged into the diner.
  function paintTray(f) {
    const tray = $('buildTray'), info = $('buildInfo');
    tray.hidden = $('trayClose').hidden = !f; info.hidden = !!f;
    if (!f) { tray.innerHTML = ''; return; }
    const wall = f.id.startsWith('w_'), out = f.id.startsWith('o_'), buy = wall || out, n = stockOf(f.id), ok = buy ? canBuy(f) : canCraft(f);
    const placed = wall ? state.walls.items.filter(x => x.id === f.id).length : [...state.layout, ...state.front.items].filter(x => x.id === f.id).length;
    // The gold is on the key; the card keeps the materials, with what is there and what is needed.
    // A piece that stands in the diner and is picked there is stored with this key; only one picked from the list is placed.
    const held = draft?.id === f.id, ready = !held && n && !$('buildPanel').classList.contains('up'), fee = buy ? f.cost : craftGold(f), mats = !f.rare && !f.prize;   // a prize piece (D.WALL_ITEMS) has no price and no buy key
    const getKey = f.rare || f.prize ? '' : `<button class="pill-btn amber" id="buildGet" ${ok ? '' : 'disabled'}><span>${_t('制作')}</span>${fee ? `<span class="key-cost">${COIN}${D.money(fee)}</span>` : ''}</button>`;
    // Two rows: the picture and the words, then the materials: picture, name and count. The keys stand on the right.
    const chips = mats ? `<span class="tray-cost">${Object.entries(f.craftCost).map(([k, need]) => `<span title="${D.ITEMS[k].name}" class="${(state.vault[k] || 0) >= need ? '' : 'short'}">${itemIco(D.ITEMS[k])}<span>${D.ITEMS[k].name}</span><b>${state.vault[k] || 0}/${need}</b></span>`).join('')}${planned(f) ? `<span title="${_t('已有图纸，不用金币')}">${planPic()}</span>` : ''}</span>` : '';
    const count = `<small class="tray-count">${_t`已放 ${placed}`}</small>`;
    const pic = !ready && FURN_BOX[f.id] ? furnPicHtml(f.id, chips ? 52 : 76, chips ? 50 : 82, '1px') : buildPic(f);
    const wallDesc = _t`占 ${f.wide} 段墙` + (f.darkLure ? _t` · 暗黑客 +${Math.round(f.darkLure * 100)}%` : '') + (f.darkDrain ? _t` · 耐心消耗 +${Math.round(f.darkDrain * 100)}%` : '');
    tray.innerHTML = `<div class="tray-card ${ready ? 'ready' : chips ? 'mats' : ''}" data-tray="${f.id}">${ready ? pic : `<span class="tray-pic ${FURN_BOX[f.id] ? '' : 'small'}">${pic}</span>`}<div class="tray-text"><div class="tray-head"><b>${f.name}</b>${n ? `<i class="tray-have" title="${_t`可放 ${n}`}">×${n}</i>` : ''}${count}</div><span class="tray-desc">${wall ? wallDesc : out ? f.desc : f.bonusText}</span>${
      ready ? `<em>${_t('按住这张卡片，拖进餐厅')}</em>` : ''}</div>${ready ? '' : `${chips}<div class="tray-keys">${getKey}${held ? `<button class="pill-btn ok" id="buildStore">${_t('收回')}</button>` : `<button class="pill-btn ok" id="buildPlace" ${n ? '' : 'disabled'}>${_t('摆放')}</button>`}</div>`}</div>`;
    if (held) $('buildStore').onclick = () => storeDraft();
    else if (!ready) $('buildPlace').onclick = () => { if (stockOf(f.id)) liftSheet(false); };
    if (!ready && !f.rare && !f.prize) $('buildGet').onclick = () => { const get = () => { if (out ? buyOutdoorItem(f) : wall ? buyWallItem(f) : craftFurniture(f)) renderBuild(); }; if (!ok) get(); else mayUse(f.craftCost, get); };
    // A long description takes smaller print, so no word of it is cut.
    const desc = tray.querySelector?.('.tray-desc');
    if (desc && desc.scrollHeight > desc.clientHeight + 1) desc.classList.add('long');
  }
  // A post, the door or the counter: a small card of the same size, with its name and one line of what to do.
  function paintNote(note) {
    const tray = $('buildTray'), info = $('buildInfo');
    tray.hidden = $('trayClose').hidden = !note; info.hidden = !!note;
    if (!note) { tray.innerHTML = ''; return; }
    tray.innerHTML = `<div class="tray-card note"><div class="tray-text"><b>${note[0]}</b><span>${note[1]}</span></div></div>`;
  }
  function paintCard() {
    const f = pickedPiece();
    if (f) return paintTray(f);
    paintNote(draft && (draft.kind === 'post' ? [postRoles().find(r => r.id === draft.role)?.name || '', _t('按住拖动换位置，点「转向」改朝向')]
      : draft.kind === 'door' ? [_t('门面入口'), _t('按住门框，沿外侧透明墙拖动')]
      : draft.id === 'f_counter' ? [D.FURNITURE.find(x => x.id === 'f_counter').name, _t('按住拖动换位置，点「转向」改朝向')] : null));
  }
  function renderBuild() {
    paintBuildKeys();
    if (!editMode || pull?.live) return;      // redrawing the card under the finger would end the touch on iPhone
    $('buildTabs').innerHTML = BUILD_TABS.map(([id, name]) => `<button class="subtab-btn ${buildTab === id ? 'active' : ''}" data-build="${id}">${name}</button>`).join('');
    $('buildTabs').querySelectorAll('[data-build]').forEach(b => { b.onclick = () => { buildTab = b.dataset.build; buildPick = null; liftSheet(SHEET_TABS.includes(buildTab)); renderBuild(); }; });
    const body = $('buildBody'), info = $('buildInfo');
    paintCard();
    pageTop(body, buildTab);
    // What the diner's level has not opened comes after the open pieces, greyed and not for sale: those of the next two levels, and one line for all the rest.
    const waits = f => f.id.startsWith('w_') ? lookWait('item', f.id) : f.id.startsWith('o_') ? lookWait('outdoor', f.id) : furnWait(f.id);
    // The cards of some pieces. Fixed order: a card never jumps away while the player buys or places it.
    const catalogue = every => {
      const shutAll = every.filter(waits), near = shutAll.filter(f => waits(f) <= dinerLevel() + 2), more = shutAll.length - near.length;
      const list = [...every.filter(f => !waits(f)), ...near].sort((a, b) => (b.prize && stockOf(b.id) ? 1 : 0) - (a.prize && stockOf(a.id) ? 1 : 0));
      return `<div class="build-grid">${list.map(f => {
        const n = stockOf(f.id), lv = waits(f), wall = f.id.startsWith('w_');
        if (lv) return `<button class="build-card shut" disabled aria-disabled="true">${buildPic(f)}<b>${f.name}</b><small>${areaLabel(f)}${wall ? '' : ' · ' + D.footprint(f).join('×')}</small><small>${_t`扩建到 ${lv} 级开放`}</small></button>`;
        return `<button class="build-card ${buildPick === f.id ? 'on' : ''} ${n ? '' : 'none'}" data-card="${f.id}">${buildPic(f)}<b>${f.name}</b><small>${areaLabel(f)}${wall ? '' : ' · ' + D.footprint(f).join('×')}</small><small>${n ? _t('可放 ') + n : f.prize ? _t('已全部挂好') : !wall && planned(f) ? planPic() + _t('材料制作') : COIN + D.money(f.cost ?? f.goldCost)}</small></button>`;
      }).join('')}</div>${more ? `<p class="build-more">${_t`还有 ${more} 件，扩建后开放`}</p>` : ''}`;
    };
    const bindCards = () => body.querySelectorAll('[data-card]').forEach(b => {
      b.onclick = () => { draft = null; buildPick = b.dataset.card; liftSheet(true); renderBuild(); showPicked(); };
    });
    if (buildTab === 'front') {
      const f = state.front;
      // Fronts the diner's level has not opened: after the open ones, greyed, the next two levels only, and one line for the rest.
      const styleWait = s => lookWait('front', s.id), styleShut = D.FRONT_STYLES.filter(styleWait), styleNear = styleShut.filter(s => styleWait(s) <= dinerLevel() + 2), styleMore = styleShut.length - styleNear.length;
      const styleChoices = _t`<div class="sub-head">门面款式（特别设计可提升招客）</div><div class="wall-choices door-choices">${[...D.FRONT_STYLES.filter(s => !styleWait(s)), ...styleNear].map(s => {
        if (styleWait(s)) return `<button class="shut" disabled aria-disabled="true"><i class="door-pic" style="--n:${s.style}"></i><span>${s.name}<small>${_t`扩建到 ${styleWait(s)} 级开放`}</small></span></button>`;
        const owned = !s.cost || f.ownedStyles.includes(s.id), active = f.styleId === s.id;
        return `<button class="${active ? 'on' : ''}" data-fstyle="${s.id}" ${owned || state.gold >= s.cost ? '' : 'disabled'}><i class="door-pic" style="--n:${s.style}"></i><span>${s.name}<small>${active ? _t('使用中') : owned ? (s.desc || _t('已拥有')) : `${COIN}${D.money(s.cost)} · ${s.desc}`}</small></span></button>`;
      }).join('')}</div>`;
      const colorChoices = _t`<div class="sub-head">门面涂装</div><div class="wall-choices">${D.FRONT_COLORS.map(c =>
        `<button class="${f.color === c.color ? 'on' : ''}" data-fcolor="${c.color}"><i class="wall-swatch" style="background:${c.color}"></i>${c.name}<small>${f.color === c.color ? _t('使用中') : _t('免费')}</small></button>`
      ).join('')}</div>`;
      const doorChoices = _t`<div class="sub-head">门面入口位置（沿外侧两道透明墙自由拖动）</div><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 4px;"><span style="font-size:12px;color:var(--muted);">当前在：<b>${f.doorSide === 'L' ? _t('左前透明墙') : _t('右前透明墙')}</b> · 按住门框拖动</span><button class="pill-btn ${draft?.kind === 'door' ? 'ok' : 'amber'}" id="btnMoveDoor">${draft?.kind === 'door' ? _t('✓ 拖动入口中') : _t('🚪 拖动门面入口')}</button></div>`;

      body.innerHTML = styleChoices + (styleMore ? `<p class="build-more">${_t`还有 ${styleMore} 件，扩建后开放`}</p>` : '') + colorChoices + doorChoices;
      if ($('btnMoveDoor')) {
        $('btnMoveDoor').onclick = () => {
          if (draft?.kind === 'door') deselect();
          else { liftSheet(false); selectDoor(); }
        };
      }
      body.querySelectorAll('[data-fstyle]').forEach(b => {
        b.onclick = () => {
          const s = D.FRONT_STYLES.find(x => x.id === b.dataset.fstyle);
          if (!s) return;
          if (!doorFree({...f,style:s.style})) { toast(_t('放不下，已放回原位')); return; }
          if (s.cost > 0 && !f.ownedStyles.includes(s.id)) {
            if (state.gold < s.cost) { toast(_t('金币不足')); return; }
            state.gold -= s.cost; book('big', s.cost);
            f.ownedStyles.push(s.id);
            cue('make');
          }
          f.styleId = s.id; f.style = s.style; noteGuide('restyle'); clearUndo();
          relocateOutdoorBlocked();
          saveState(); updateHUD(); liftSheet(false); renderBuild();
        };
      });
      body.querySelectorAll('[data-fcolor]').forEach(b => {
        b.onclick = () => { f.color = b.dataset.fcolor; noteGuide('restyle'); saveState(); liftSheet(false); renderBuild(); };
      });

      info.innerHTML = furnitureTotals() + '<br>' + _t('店外装饰摆放在地面，可拖动/转向/收回');
      return;
    }
    if (buildTab === 'look') {
      info.innerHTML = _t('墙面、地面和窗户只看喜好，不计装潢分。');
      renderWallLooks(body, () => { buildPick = null; liftSheet(false); renderBuild(); }, `<div class="sub-head">${_t('窗户')}</div>${catalogue(D.WALL_ITEMS.filter(f => f.window))}`);
      bindCards();
      return;
    }
    if (buildTab === 'post') {
      body.innerHTML = `<div class="build-grid">${postRoles().map(r => {
        const p = state.posts?.[r.id];
        return `<button class="build-card ${buildPick === 'post_' + r.id ? 'on' : ''} ${p ? '' : 'none'}" data-post="${r.id}"><span style="font-size:32px;line-height:1.3;">${r.ico}</span><b>${r.name}</b><small>${p ? POST_DIRS[p.rot || 0] : _t('自动站位')}</small></button>`;
      }).join('')}</div>`;
      body.querySelectorAll('[data-post]').forEach(b => {
        b.onclick = () => startPostDraft(b.dataset.post);
      });
      info.innerHTML = _t('点卡片放置或选中站位，按住站位或卡片拖到想要的格子，点「转向」调整待命朝向。');
      return;
    }
    body.innerHTML = catalogue(buildTab === 'wall' ? D.WALL_ITEMS.filter(f => !f.window && (!f.prize || stockOf(f.id) || state.walls.items.some(n => n.id === f.id)))
      : D.FURNITURE.filter(f => f.cat === buildTab && (!f.rare || hasFurniture(f))).concat(buildTab === 'decor' ? D.OUTDOOR_ITEMS : []));
    bindCards();
    info.innerHTML = furnitureTotals() + '<br>' + (buildTab === 'decor' ? _t('选一件摆设，点「摆放」，再把卡片拖到室内或街边；也可以直接按住卡片拖进去。')
      : buildTab === 'rug' ? _t('地毯铺在地上，桌子、炉灶和摆设都能压在上面。地毯之间不能叠。同一款摆几张，加成只算一次。') : _t('按住卡片拖进餐厅，或点「摆放」再拖。餐厅里的家具：按住拖动，点一下选中，再点转向或收回。双指放大缩小画面。'));
  }
  function setBuildMode(on) {
    logClose();
    if (on && visitScene) window.RIFT_SOCIAL?.leave();
    draft = null; clearUndo();
    if (on && windowUp()) closeDrawer();
    editMode = on; buildPick = null; buildTab = BUILD_TABS[0][0];
    $('app').classList.toggle('building', on);
    $('buildPanel').hidden = !on; liftSheet(false);
    renderBuild();
    pageTop($('buildBody'));
  }
  $('draftTurn').onclick = () => {
    if (!draft) return;
    const mark = () => pushUndo(takeUndo(draft.kind === 'post' ? 'P' : 'F', draft.kind === 'post' ? { role: draft.role } : pickOf(draft.from)));
    if (draft.id === 'f_counter' && draft.x >= 0) {
      const r = [1, 2, 3].map(k => ((draft.rot || 0) + k) % 4).find(r => cashierOk(draft.x, draft.y, r, draft.from));
      if (r === undefined) { toast(_t('柜台后方要留一格收银位，其他方向都被挡住了')); return; }
      mark(); draft.rot = draft.from.rot = r; noteGuide('turn');
      saveState();
      return;
    }
    const rot = ((draft.rot || 0) + 1) % 4;
    if (draft.kind === 'floor' && !roomFree({...draft,rot},draft.from)) {
      toast(_t('转向后空间不足，请先移动家具'));
      return;
    }
    mark(); draft.rot = draft.from.rot = rot; noteGuide('turn');
    saveState();
    if (draft.kind === 'post') renderBuild();
  };
  $('trayClose').onclick = deselect;
  $('draftStore').onclick = () => storeDraft();
  $('draftUndo').onclick = undoPlace;
  $('btnBuildDone').onclick = () => setBuildMode(false);
  for (const name of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) $('buildKeys').addEventListener?.(name, e => restRenderer?.beside(e));
  // While building, and on the picture of a diner at work or visited, two fingers zoom the diner, never the page (Safari asks here).
  document.addEventListener('gesturestart', e => { if (editMode || e.target?.id === 'restCanvas') e.preventDefault(); });
  // The card of the tray is dragged into the diner. A piece that is let go where it does not fit is on the card again.
  const tray = $('buildTray');
  tray.onpointerdown = e => {
    const id = e.isPrimary !== false && e.target.closest?.('.tray-card.ready')?.dataset.tray;
    if (!id) return;
    pull = { id, x: e.clientX, y: e.clientY, live: false };
    tray.setPointerCapture?.(e.pointerId);
  };
  tray.onpointermove = e => {
    if (!pull || pull.list) return;
    if (!pull.live) {
      if (Math.hypot(e.clientX - pull.x, e.clientY - pull.y) < 8) return;
      pull.live = true;                       // first, so that the card under the finger is not drawn anew
      if (!startDraft(pull.id)) { pull = null; return; }
      $('buildPanel').classList.toggle('pulling', true);
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
    }
    restRenderer.carry(e.clientX, e.clientY);
  };
  const endPull = e => {
    if (pull?.list) return;
    const was = pull; pull = null;
    if (!was) return;
    if (!was.live) { if (e?.type !== 'pointercancel') toast(_t('按住这张卡片，拖进餐厅')); return; }
    $('buildPanel').classList.toggle('pulling', false);
    restRenderer.carry(null);
    const id = was.id;
    dropDraft(true);
    if (!draft) { buildPick = id; renderBuild(); }
  };
  tray.onpointerup = tray.onpointercancel = endPull;
  tray.oncontextmenu = () => false;
  // Scrolling the catalogue raises it, a touch on the diner lowers it.
  let browsing = 0;
  $('buildBody').onpointerdown = () => { browsing = Date.now(); };
  $('buildBody').onwheel = () => { browsing = Date.now(); };
  $('buildBody').onscroll = () => { if (!pull?.live && Date.now() - browsing < 1500 && SHEET_TABS.includes(buildTab)) { browsing = 0; liftSheet(true); } };
  // Holding a card of the list (about 350 ms, finger still) takes one piece out of stock and puts it under the finger, selected.
  // Letting go over the diner drops it, as when it is dragged from the info card; over the panel it goes back. A finger that moves, scrolls or is
  // taken over by the browser is a scroll, not a hold. Once the hold is on, the list neither scrolls nor is drawn anew (iPhone would end the touch).
  const LONG_MS = 350, listBody = $('buildBody');
  let cardPress = null, ignoreClick = false;
  const endPress = () => { clearTimeout(cardPress?.timer); cardPress = null; };
  function holdCard() {
    const p = cardPress; cardPress = null;
    if (!p || !editMode || pull) return;
    ignoreClick = true;                                 // the click that follows this press is not a pick
    if (!p.post && !stockOf(p.id)) {                    // nothing in stock: nothing is spent, the card opens
      draft = null; buildPick = p.id; liftSheet(true); renderBuild(); showPicked();
      toast(_t('库存里没有，先制作或购买'));
      return;
    }
    const made = p.post && !state.posts[p.id];
    pull = { id: p.id, live: true, list: true, post: p.post, fresh: !p.post || made, pid: p.pid, x: p.x, y: p.y };   // first, so that the list is not drawn anew
    if (!(p.post ? startPostDraft(p.id) : startDraft(p.id))) { pull = null; return; }
    liftSheet(false);
    $('buildPanel').classList.toggle('pulling', true);
    listBody.setPointerCapture?.(p.pid);
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
    restRenderer.carry(p.cx, p.cy);
  }
  function endHold(e) {
    const was = pull; pull = null;
    $('buildPanel').classList.toggle('pulling', false);
    restRenderer.carry(null);
    const back = e.type === 'pointercancel' || e.clientY > $('buildPanel').getBoundingClientRect().top;
    if (back) { if (was.fresh) cancelFresh(); else putBack(); }
    else dropDraft(was.fresh);
    if (!draft && !was.post) buildPick = was.id;
    renderBuild();
  }
  listBody.addEventListener?.('pointerdown', e => {
    ignoreClick = false;
    if (!editMode || pull || e.isPrimary === false || e.button > 0) return;
    const card = e.target?.closest?.('[data-card],[data-post]');
    if (!card) return;
    endPress();
    cardPress = { id: card.dataset.card || card.dataset.post, post: !!card.dataset.post, pid: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, timer: setTimeout(holdCard, LONG_MS) };
  });
  listBody.addEventListener?.('pointermove', e => {
    if (cardPress && e.pointerId === cardPress.pid) { if (Math.hypot(e.clientX - cardPress.x, e.clientY - cardPress.y) > 8) endPress(); else Object.assign(cardPress, { cx: e.clientX, cy: e.clientY }); return; }
    if (pull?.list && e.pointerId === pull.pid) restRenderer.carry(e.clientX, e.clientY);
  });
  for (const name of ['pointerup', 'pointercancel']) listBody.addEventListener?.(name, e => {
    if (pull?.list && e.pointerId === pull.pid) endHold(e); else endPress();
  });
  listBody.addEventListener?.('scroll', endPress);
  listBody.addEventListener?.('touchmove', e => { if (pull?.list) e.preventDefault(); }, { passive: false });
  listBody.addEventListener?.('contextmenu', e => { if (cardPress || pull?.list) e.preventDefault(); });
  listBody.addEventListener?.('click', e => {
    if (ignoreClick) { ignoreClick = false; e.stopPropagation(); e.preventDefault(); return; }
    if (!editMode || !LOOK_TABS.includes(buildTab) || $('buildPanel').classList.contains('up')) return;
    if (e.target?.closest?.('#btnMoveDoor')) return;
    e.stopPropagation();
    e.preventDefault();
    liftSheet(true);
  }, true);
  // The top handle can be dragged up or down to raise or lower the sheet, and tapped to toggle.
  const liftBtn = $('buildLift');
  let sheetDrag = null, liftedAt = 0;
  function sheetRange() {
    const panel = $('buildPanel'), baseH = panel.getBoundingClientRect?.().height || 260;
    const trayOpen = !$('buildTray').hidden;
    const factor = trayOpen ? ((window.innerHeight || 800) <= 600 ? 1.12 : 1.72) : 2.08;
    return { baseH, maxH: baseH * factor };
  }
  liftBtn.onpointerdown = e => {
    if (e.isPrimary === false) return;
    const panel = $('buildPanel'), startUp = panel.classList.contains('up');
    const { baseH, maxH } = sheetRange();
    sheetDrag = { y: e.clientY, lastY: e.clientY, lastT: Date.now(), vel: 0, startUp, moved: false, baseH, maxH, startH: startUp ? maxH : baseH };
    liftBtn.setPointerCapture?.(e.pointerId);
  };
  liftBtn.onpointermove = e => {
    if (!sheetDrag) return;
    const dy = e.clientY - sheetDrag.y;
    const panel = $('buildPanel');
    if (!sheetDrag.moved && Math.abs(dy) >= 6) {
      sheetDrag.moved = true;
      panel.classList.toggle('dragging', true);
    }
    if (sheetDrag.moved) {
      const h = Math.max(sheetDrag.baseH, Math.min(sheetDrag.maxH, sheetDrag.startH - dy));
      const sheet = panel.querySelector?.('.build-sheet');
      if (sheet?.style) sheet.style.height = h + 'px';
      if ($('buildFloat').style) $('buildFloat').style.bottom = (h + 8) + 'px';
    }
    const now = Date.now(), dt = now - sheetDrag.lastT;
    if (dt > 0) sheetDrag.vel = (e.clientY - sheetDrag.lastY) / dt;
    sheetDrag.lastY = e.clientY; sheetDrag.lastT = now;
  };
  const endLiftDrag = e => {
    const d = sheetDrag; sheetDrag = null;
    if (!d) return;
    const panel = $('buildPanel'), sheet = panel.querySelector?.('.build-sheet');
    panel.classList.toggle('dragging', false);
    if (sheet?.style) sheet.style.height = '';
    if ($('buildFloat').style) $('buildFloat').style.bottom = '';
    if (e?.type === 'pointercancel') { liftSheet(d.startUp); return; }
    liftedAt = Date.now();      // an iPhone sends the click of the same tap a little later: it must not turn the sheet round again
    if (!d.moved) { liftSheet(!d.startUp); return; }
    const dy = (e.clientY ?? d.lastY) - d.y;
    const curH = Math.max(d.baseH, Math.min(d.maxH, d.startH - dy));
    const wantUp = d.vel < -0.35 ? true : d.vel > 0.35 ? false : (d.startUp ? dy < 30 && curH > (d.baseH + d.maxH) / 2 : dy <= -30 || curH > (d.baseH + d.maxH) / 2);
    liftSheet(wantUp);
  };
  liftBtn.onpointerup = liftBtn.onpointercancel = endLiftDrag;
  liftBtn.onclick = () => { if (Date.now() - liftedAt < 500) return; liftSheet(!$('buildPanel').classList.contains('up')); };
  document.addEventListener('pointerdown', e => { if (editMode && !e.target?.closest?.('#buildPanel, #guideTalk, #guideCatch')) liftSheet(false); });

  // ---- Global Timers & HUD ----
  // The top row shortens large sums. A tap on the gold shows all of it, until the next tap or a few seconds later.
  const paintGold = () => { $('goldFull').innerHTML = `${COIN}${D.money(state.gold)}`; };
  let goldTimer = 0;
  function showGold(on) {
    clearTimeout(goldTimer);
    if (on) { paintGold(); goldTimer = setTimeout(() => showGold(false), 5000); }
    $('goldFull').hidden = !on;
    $('goldTop').setAttribute?.('aria-expanded', String(on));
  }
  $('goldTop').onclick = () => showGold($('goldFull').hidden);
  document.addEventListener('pointerdown', e => { if (!$('goldFull').hidden && !e.target?.closest?.('#goldTop')) showGold(false); });
  // The player's face in the top left corner, with the frame worn. It opens the player's own pages (social.js). Once an excuse is owned (fun.js) the tail of a red ribbon
  // peeks out under the lower right of the portrait, like a bookmark in a book: it is behind the face, takes no touch, and the book itself is on the player's page.
  let meShown = '';
  function paintMe() {
    const H = window.RIFT_HONORS, frame = H.of(state).frame, marked = window.RIFT_FUN?.book(state).lines.length ? 1 : 0, now = state.bossSprite + '|' + frame + '|' + marked;
    if (now === meShown) return;
    meShown = now; $('btnMe').innerHTML = (marked ? '<i class="me-ribbon" aria-hidden="true"></i>' : '') + H.face(state.bossSprite, frame, 36);
  }
  // One sheet, the game's own card (ASK): the bookmarks of the bosses beaten in a centred row (fun.js excuseCard), always one back card at the end; a tap on a front puts it on
  // the lips (honors.fun.say), "on the lips" is what a lost fight says (adventure.js). Opened from the pause of a fight and from the player's page. Closing leads back to where
  // it came from, a paused fight stays paused. Gives the promise of the card.
  function openExcuses() {
    window.RIFT_HONORS.of(state);
    const F = window.RIFT_FUN, book = F.book(state);
    if (!book.lines.length) return Promise.resolve();
    const cards = book.lines.map(l => F.excuseCard(l, { on: l.on })).join('') + F.excuseCard(null, { back: true, text: _t('下一句，等下一只怪家伙') });
    return ASK.sure({ title: _t('📒 借口录'), html: true, only: true, yes: _t('关上'), cls: 'excuse-sheet', text: `<span class="excuse-shelf${book.lines.length === 1 ? ' one' : ''}">${cards}</span>` });
  }
  // One bookmark, large enough to read. Every small one opens it: data-tag holds the id of its boss, anybody's. own: from the player's own page, with a key to the whole book.
  function openTag(id, own = false) {
    const F = window.RIFT_FUN, line = F.lineOf(id);
    if (!line) return Promise.resolve();
    let more = false;
    const shown = ASK.sure({ title: line.name, html: true, only: true, yes: _t('关上'), cls: 'excuse-sheet one-tag', text: F.excuseCard(line, { small: true, attr: '', cls: 'big-tag' }) + (own ? `<button type="button" class="pill-btn tag-book" id="tagBook">${_t('📒 借口录')}</button>` : '') });
    if (own && $('tagBook')) $('tagBook').onclick = () => { more = true; document.querySelector('.ask-modal.open [data-ask="yes"]')?.click(); };
    return shown.then(() => more ? openExcuses() : undefined);
  }
  document.addEventListener('click', e => {
    const tag = e.target?.closest?.('[data-tag]');
    if (tag) { cue('tap'); openTag(tag.dataset.tag); return; }
    const row = e.target?.closest?.('[data-excuse]');
    if (!row || !window.RIFT_FUN.choose(state, row.dataset.excuse)) return;
    cue('tap'); saveState();
    document.querySelectorAll('.excuse-card[data-excuse]').forEach(b => { const on = b === row; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  });
  // The sign with the name of the diner, below the time of day. It is painted like the shop front the player chose (state.front), and says how busy it is. A press gives it another name.
  let signShown = null, signNews = '', signFront = '';
  function paintSign() {
    const news = state.shut ? _t('停业中') : _t`店内 ${state.seats.filter(Boolean).length + state.guests.length} · 排队 ${state.queue.length}`, front = state.front.styleId;
    if (news !== signNews) { $('dinerSignNews').textContent = signNews = news; $('dinerSign').classList.toggle('shut', !!state.shut); }
    if (front !== signFront) $('dinerSign').dataset.front = signFront = front;
    if (state.dinerName === signShown) return;
    signShown = state.dinerName; _t.own?.(signShown);
    $('dinerSignName').textContent = signShown || _t('给餐馆起个名字'); $('dinerSignName').translate = !signShown;
    $('dinerSign').classList.toggle('bare', !signShown); fitSign($('dinerSign').parentElement || {});
  }
  function updateHUD() {
    paintSign();
    paintFeatures();
    paintQuests();
    $('dayLabel').textContent=[_t('🌅 清晨'),_t('☀️ 白天'),_t('🌇 黄昏'),_t('🌙 黑夜')][Math.floor(Date.now()/900000)%4];
    for (const id of ['btnTeleBox', 'btnTeleBag']) $(id).classList.toggle('no-energy', state.energy < D.BOX_TELEPORT_COST);
    $('teleBadge').textContent = $('teleBagNum').textContent = `${state.energy}/${D.ENERGY.most}`;
    $('bagBadge').textContent = `${usedCells(activeItems())}/${state.bagCols * BAG_ROWS}`;
    $('energyTop').textContent = `${state.energy}/${D.ENERGY.most}`;
    if ($('cruiseEnergyInfo')) $('cruiseEnergyInfo').innerHTML = _t`<i class="coin energy"></i>传送能源 ${state.energy}/${D.ENERGY.most}<br><small>出发免费，传送一次 ${D.BOX_TELEPORT_COST} 点</small>`;
    $('goldTop').textContent = D.shortMoney(state.gold);
    $('goldTop').setAttribute?.('aria-label', `${_t('金币')} ${D.money(state.gold)}`);
    if (!$('goldFull').hidden) paintGold();
    document.querySelectorAll('#tabRest [data-fee]').forEach(b => { b.disabled = state.gold < Number(b.dataset.fee); });   // a guest may pay while the page is open: the keys wake up
    if ($('repTop')) $('repTop').textContent = D.shortMoney(state.rep);
    paintMe();
    $('specialScans').hidden = state.exploreLv < 3;
    for (const lv of [4, 5]) {
      const label = [_t('四'),_t('五')][lv - 4] + _t('级探索 · ') + D.getSpecialScanCost(lv) + _t(' 金币');
      if ($('scan' + lv).textContent !== label) $('scan' + lv).textContent = label;
    }
    const res = Math.min(5, state.arResonance || 0);
    const scanLabel = res >= 5 ? _t('⚡ 过载扫描') : radarOn() ? radarScanText() : _t('🔭 扫描 Lv.') + state.exploreLv;
    if ($('mainScanPad').textContent !== scanLabel) $('mainScanPad').textContent = scanLabel;
    $('mainScanPad').classList.toggle('overdrive', res >= 5);
    if ($('arResPill')) {
      const pips = '●'.repeat(res) + '○'.repeat(5 - res);
      $('arResPill').textContent = res >= 5 ? _t('⚡ 过载就绪 5/5') : _t`⚡ 共鸣 ${pips}`;
      $('arResPill').classList.toggle('ready', res >= 5);
    }
    if ($('arChestPill')) {
      const left = D.PORTALS.sure - Math.min(D.PORTALS.sure, state.chestMisses || 0), near = !!state.chestAhead || !left;
      const pill = D.chestIco + (near ? _t('附近有宝箱') : _t`${left} 次内必有`);
      if ($('arChestPill').madeOf !== pill) $('arChestPill').innerHTML = $('arChestPill').madeOf = pill;
      $('arChestPill').classList.toggle('ready', near);
    }
    if ($('expTop')) $('expTop').textContent = `Lv.${state.exploreLv}`;
    if ($('arLvBadge')) {
      const lvDef = D.getExploreLevelDef(state.exploreLv);
      $('arLvBadge').textContent = _t`菜谱 ${(lvDef.urRate * 100).toFixed(1)}%`;
    }
  }

  // Energy won as a reward goes on top of a full store and shows as 27/18. The refill of every six hours only fills up to `most`.
  function giveEnergy(n) { state.energy = Math.min(ENERGY_HELD, state.energy + n); }
  function refillEnergy(now = Date.now()) {
    const slot = energySlot(now);
    if (slot <= state.energyAt) return;
    state.energy = Math.max(state.energy, Math.min(D.ENERGY.most, state.energy + D.ENERGY.add * 2 * (slot - (state.energyAt ?? slot - .5))));   // every six hours gone by count
    state.energyAt = slot;
    saveState(); updateHUD();
  }
  // The diner runs by the real clock: in the diner, while exploring, behind a locked screen and after the game was closed.
  const spell = sec => sec >= 3600 ? Math.floor(sec / 3600) + _t(' 小时 ') + Math.floor(sec % 3600 / 60) + _t(' 分') : Math.max(1, Math.floor(sec / 60)) + _t(' 分钟');
  function runClock() {
    const now = Date.now(), gone = Math.floor((now - state.seenAt) / 1000);
    if (!state.seenAt || gone < 0) { state.seenAt = now; return; }
    if (gone < 1) return;
    refillEnergy(now); lockDock();
    state.seenAt = gone > 3 ? now : state.seenAt + gone * 1000;
    if (gone <= 3) { stepStaffMinutes(now); if (stepRobots(now)) saveState(); for (let i = 0; i < gone; i++) stepRestaurantTick(gone > 1); return; }
    const { maxHours, grace } = D.AWAY, rate = awayRate(), long = gone > grace, counted = Math.min(gone, maxHours * 3600);
    const before = { gold: state.gold, rep: state.rep };
    let served = 0;
    away = true; awayLong = long;
    try {
      // Shifts and wages pass along with the guests, so the hours' income can pay the hours' wages.
      const ticks = Math.floor(long ? counted * rate : counted), from = now - counted * 1000;
      awayStaff = { left: [], owed: new Set() }; awayShopped = 0;
      if (state.lastStaffMin) state.lastStaffMin = Math.max(state.lastStaffMin, Math.floor(from / 60000));
      for (let n = ticks; n > 0; n--) {
        clockAt = now - (n - 1) / ticks * counted * 1000;
        stepStaffMinutes(clockAt);
        const eating = state.seats.map(x => x?.phase === 'eating');
        stepRestaurantTick();
        state.seats.forEach((x, i) => { if (eating[i] && !x) served++; });
      }
    } finally { away = awayLong = false; clockAt = 0; }
    state.seats.forEach(x => { if (x) x.arrived = x.phase !== 'entering'; });
    const staffNews = [...awayStaff.left];
    const owed = [...awayStaff.owed].filter(name => state.staff.some(e => e.name === name));
    if (owed.length) staffNews.push(_t`⚠️ 金币不够，拖欠过 ${owed.join(_t('、'))} 的日薪，忠诚下降`);
    staffNews.forEach(pushEvent);
    saveState(); updateHUD();
    if (!long) return;
    const shopped = awayShopped;
    const sign = n => (n < 0 ? '−' : '+') + D.money(Math.abs(n));
    $('awayText').innerHTML = _t`<b>你离开了 ${spell(gone)}</b><p>接待 ${served} 位客人</p><p>${COIN}${sign(state.gold - before.gold)} · 名声 ${sign(state.rep - before.rep)}</p>`
      + (shopped ? _t`<p>其中自动采购花了 ${D.money(shopped)} 金币</p>` : '')
      + (served ? '' : _t('<p>没有客人用餐。检查菜单、食材和器皿。</p>')) + (gone > counted ? _t`<small>最多计算 ${maxHours} 小时</small>` : '');
    if (staffNews.length) $('awayText').innerHTML += staffNews.map(x => `<p class="away-staff">${x}</p>`).join('');
    $('awayCard').hidden = false;
  }
  $('awayClose').onclick = () => { $('awayCard').hidden = true; };
  setInterval(refreshPreview, 200);
  setInterval(runClock, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCamera();
    else {
      runClock();
      if (mainMode === 'ar' && (!openWindow || openWindow === 'bag') && !camActive) startCamera();
    }
  });

  const { questFace, questTitle, questGiver, questBar, pickQuest, markQuestHoles, questDone, questTrip, paintQuests, openQuestList, questPage, questRecord, questHeader, questStatus, questGo, questGoLabel, seeQuestNews, summonVisitor, questVisitsHtml, bindQuestVisits, questVisitor, visitorLeft, questTold, questHeard, questSaid, questTick } = (() => {
  // ---- Cruise quests on screen. Rules and the record: quests.js. Every place that shows them reads state.quests through here:
  // the task page (lessons.js), the cruise key and its list, the departure card, the task bar (guide.js), 今日来访 and the live view.
  const QUEST_NAMES = [_t('老矿工'), _t('粉发姑娘'), _t('白机器人'), _t('紫斗篷'), _t('草帽爷爷'), _t('雨衣孩子'), _t('修车姐姐'), _t('飞行员'), _t('织披风的人'), _t('包头巾商人'), _t('送货机器人'), _t('辫子女孩'), _t('朋克青年'), _t('披肩奶奶'), _t('宇航员'), _t('黄围巾养花人'), _t('地图机器人')];   // by picture, from 1
  const questName = who => QUEST_NAMES[who - 1] || '';
  // The head of a picture: 1 to 15 stand in people.png, 16 and 17 in travelers.webp.
  const questFace = (who, size = 34) => who > 15
    ? `<span class="face far" aria-hidden="true" style="--s:${size}px;--c:${(who - 16) * 2};--r:0"><i></i></span>`
    : `<span class="face" aria-hidden="true" style="--s:${size}px;--c:${who % 8};--r:${who < 8 ? 0 : 2}"><i></i></span>`;
  const questTitle = id => QU.t(QU.byId[id].title), questGiver = id => QU.byId[id].ask.who;
  const QUEST_CATS = { meat: _t('肉类'), sea: _t('水产'), plant: _t('菌植'), season: _t('调味'), junk: _t('杂物') };
  function questPlace(id) {
    const s = QU.stepOf(state, id);
    if (!s) return _t('店内');
    if (s.do === 'ruin') return _t('巡航 › 遗迹');
    if (s.do === 'trader') return _t('巡航 › 旅商');
    if (s.do === 'chest') return _t('巡航 › 宝箱');
    return _t('巡航');
  }
  function questNext(id) {
    const s = QU.stepOf(state, id);
    if (!s) return _t`回店内 · 等${questName(QU.byId[id].thanks.who)}上门`;
    if (s.do === 'catch') return s.cat ? _t`去巡航 · 捕获带标记的${QUEST_CATS[s.cat]}` : _t('去巡航 · 捕获带标记的素材');
    return { trader: _t('去巡航 · 找带标记的旅商'), fight: _t('去巡航 · 打赢带标记的遇袭'), chest: _t('去巡航 · 撬开带标记的宝箱'), ruin: _t('去巡航 › 遗迹 · 走完带标记的遗迹') }[s.do];
  }
  function questGuide(id) {
    const s = QU.stepOf(state, id);
    if (!s) return _t`回到餐厅店内，等${questName(QU.byId[id].thanks.who)}上门道谢，也可以直接叫来。`;
    if (radarOn()) {
      if (s.do === 'catch') return s.cat ? _t`开车去巡航，扫描附近，挑带头像的那道${QUEST_CATS[s.cat]}回音，抓到它。` : _t('开车去巡航，扫描附近，挑带头像的那道回音，抓到它。');
      return { trader: _t('开车去巡航，扫描附近，挑带头像的那道回音，找到旅商并进店交易。'), fight: _t('开车去巡航，扫描附近，挑带头像的那道回音，打赢那里的敌人。'), chest: _t('开车去巡航扫描，宝箱的回音会带着头像，开过去撬开它。'), ruin: _t('开车去巡航，扫描附近，挑带头像的那道回音，走完那处遗迹。') }[s.do];
    }
    if (s.do === 'catch') return s.cat ? _t`前往巡航扫描裂隙，找到带头像标记的${QUEST_CATS[s.cat]}裂隙并捕获。` : _t('前往巡航扫描裂隙，找到带头像标记的裂隙并捕获。');
    return { trader: _t('前往巡航扫描裂隙，找到带头像标记的旅商并进店交易。'), fight: _t('前往巡航扫描裂隙，进入带头像标记的遇袭裂隙并打赢。'), chest: _t('前往巡航扫描裂隙，找到带头像标记的金色宝箱并撬开。'), ruin: _t('前往巡航扫描裂隙，进入带头像标记的遗迹并走完。') }[s.do];
  }
  function questNo(id) { const n = QU.byId[id].steps.length; return `${Math.min(state.quests.on[id].step + 1, n)}/${n}`; }
  const questCruising = () => QU ? QU.cruising(state) : [];

  // ---- The task bar: the one the player picked, else the one taken first (guide.js decides which of the three kinds shows).
  const questBar = id => ({ id, title: questTitle(id), no: questNo(id), text: _t`下一步：${questNext(id)}` });
  function pickQuest(id) {
    if (!state.quests.on[id]) return;
    state.quests.track = id; state.quests.barOff = false;
    delete state.lessons.on;                                               // one place on the bar: the later pick takes it
    saveState(); paintQuests(true); paintRadar();
    if (QU.stepOf(state, id)) toast(mainMode === 'ar' ? _t`下一次扫描会出现${questMarkName(id)}` : _t`已追踪：去巡航扫描会出现${questMarkName(id)}`);
  }
  function questMarkName(id) {
    const s = QU.stepOf(state, id);
    return { trader: _t('带标记的旅商'), fight: _t('带标记的遇袭'), catch: _t('带标记的素材'), chest: _t('带标记的宝箱'), ruin: _t('带标记的遗迹') }[s.do];
  }

  // ---- Out on a cruise. A marked rift takes the place of an ordinary one and pays the same.
  function markQuestHoles(holes, { overdrive, lesson, level, picked }) {
    closeQuestList();
    if (!QU || overdrive || lesson) return;
    const id = QU.target(state), step = id && QU.stepOf(state, id);
    if (!step) return;
    // Never the first rift, and never the golden one of a chest.
    const spare = holes.slice(1).find(h => h.portalType === 'rift') || (holes[0].portalType === 'rift' ? holes[0] : null);
    let hole = step.do === 'trader' ? holes.find(h => h.portalType === 'merchant') : step.do === 'ruin' ? holes.find(h => h.portalType === 'ruin')
      : step.do === 'chest' ? holes.find(h => h.portalType === 'chest') : null;
    if (!hole) {
      if (step.do === 'chest' || !spare) return;                            // no chest is added for a quest: the next one that comes
      hole = spare;
      if (step.do === 'trader') Object.assign(hole, { portalType: 'merchant', kind: 'merchant', color: '#ff9a5c' });
      if (step.do === 'ruin') Object.assign(hole, { portalType: 'ruin', kind: 'ruin', color: '#c96bff' });
      if (step.do === 'fight') hole.kind = 'ambush';
      if (step.do === 'catch' && step.cat) {
        const itemId = pickItemFromCat(step.cat, hole.itemTarget.tier, Math.floor(Math.random() * 1000000), picked), def = D.ITEMS[itemId];
        hole.cat = def.cat;
        hole.itemTarget = { isMerchant: false, level, itemId, tier: def.tier, def, tInfo: D.TIERS[def.tier] };
      }
    }
    hole.quest = id;
    if (hole.itemTarget && step.do === 'catch') hole.itemTarget.quest = id;
  }
  // One thing was done. kind: 'fight' | 'trader' | 'ruin' | 'chest' | 'catch' | 'catch:sea'. id: the quest of the marked rift, or none.
  // Returns the line for the result card, or ''.
  function questDone(kind, id) {
    if (!QU) return '';
    if (id) {
      const r = QU.advance(state, id, kind.split(':')[0]);
      if (!r) return '';
      saveState(); paintQuests(true);
      return r.line ? `<div class="quest-banner"><p>${r.line}</p><small>${_t`第 ${r.step} 步完成，共 ${r.total} 步`}</small></div>`
        : `<div class="quest-banner"><small>${_t`这一步 ${r.part}/${r.of}`}</small></div>`;
    }
    if (!state.cruiseActive) return '';
    const begun = QU.cruise(state, kind, Date.now());
    if (!begun) return '';
    saveState();
    const found = QU.byId[begun].found;
    return found ? `<div class="quest-banner"><p>${QU.t(found)}</p></div>` : '';
  }
  const questTrip = () => { if (QU) state.quests.trip = false; closeQuestList(); };

  // ---- The key above the lens and its list, and the block on the departure card.
  const questLine = id => `${questFace(questGiver(id), 30)}<span><b>${questTitle(id)} <em>${questNo(id)}</em></b><small>${questNext(id)}</small></span>`;
  let questPainted = '';
  function paintQuests(force) {
    if (!QU || !$('arQuestPill')) return;
    const list = questCruising(), now = list.map(id => id + state.quests.on[id].step).join() + '|' + QU.target(state);
    if (now === questPainted && !force) return;
    questPainted = now;
    $('arQuestPill').hidden = !list.length;
    $('arQuestPill').textContent = _t`委托 ${list.length}`;
    if (!list.length) closeQuestList();
    else if (!$('arQuestList').hidden) drawQuestList();
    const box = $('cruiseQuests');
    box.hidden = !list.length;
    box.innerHTML = list.length ? `<b>${_t`这趟可以办 ${list.length} 件事`}</b>` + list.slice(0, 4).map(id => `<div class="quest-line">${questLine(id)}</div>`).join('') : '';
  }
  function drawQuestList() {
    $('arQuestList').innerHTML = questCruising().slice(0, 4).map(id => `<button class="quest-line ${QU.target(state) === id ? 'on' : ''}" data-qpick="${id}">${questLine(id)}</button>`).join('');
    $('arQuestList').querySelectorAll('[data-qpick]').forEach(b => { b.onclick = () => { closeQuestList(); cue('tap'); pickQuest(b.dataset.qpick); }; });
  }
  function closeQuestList() { if ($('arQuestList')) { $('arQuestList').hidden = true; $('arQuestPill').setAttribute?.('aria-expanded', 'false'); } }
  function openQuestList() {
    if (!questCruising().length) return;
    drawQuestList(); $('arQuestList').hidden = false; $('arQuestPill').setAttribute?.('aria-expanded', 'true');
  }
  if (QU && $('arQuestPill')) {
    $('arQuestPill').onclick = () => { cue('tap'); if ($('arQuestList').hidden) openQuestList(); else closeQuestList(); };
    document.addEventListener('pointerdown', e => { if (!$('arQuestList').hidden && !e.target?.closest?.('#arQuestList,#arQuestPill,#guideBar')) closeQuestList(); });
  }

  // ---- The 委托 tab of the task page (lessons.js draws the page round it).
  function questPage() {
    const q = state.quests, now = Date.now(), going = QU.taken(state), full = going.length + Object.keys(q.ask).length >= QU.MOST;
    const asking = Object.entries(q.ask).filter(([id, a]) => QU.byId[id] && !a.card).map(([id]) => id);
    const waiting = q.wait.filter(id => QU.byId[id] && (full || q.later[id] > now)), done = q.done.filter(id => QU.byId[id]);
    const block = (title, rows) => rows.length ? `<section class="quest-zone"><h3>${title}</h3>${rows.join('')}</section>` : '';
    return (block(_t('正在找你'), asking.map(id => `<button class="quest-line visit-row" data-qvisit="${id}">${questFace(questGiver(id), 30)}<span><b>${questName(questGiver(id))} · ${_t('有事相托')}</b><small>${_t('店内 · 点此叫来对话')}</small></span></button>`))
      + block(_t`进行中（最多 ${QU.MOST} 条）`, going.map(id => `<div class="quest-line"><button class="quest-open" data-qread="${id}">${questLine(id)}</button>${QU.stepOf(state, id) ? `<button class="pill-btn ${q.track === id && !q.barOff ? 'ok' : 'amber'}" data-qtrack="${id}">${q.track === id && !q.barOff ? _t('追踪中') : _t('追踪')}</button>` : `<button class="pill-btn amber" data-qvisit="${id}">${_t('叫来')}</button>`}</div>`))
      + block(_t('等候'), waiting.map(id => `<div class="quest-line">${questFace(questGiver(id), 30)}<span><b>${questTitle(id)}</b><small>${full ? _t`身上满 ${QU.MOST} 条，空出来就来` : _t('过一阵子会再来')}</small></span></div>`))
      + (done.length && (asking.length || going.length || waiting.length) ? '<hr class="quest-divider">' : '')
      + block(_t('已完成的委托'), done.map(id => `<button class="quest-line" data-qread="${id}">${questFace(questGiver(id), 30)}<span><b>${questTitle(id)}</b><small>${_t('点开重读')}</small></span></button>`)))
      || `<p class="exp-note">${_t('现在没有人托你办事。在店里听客人讲故事，或出去巡航，会遇到。')}</p>`;
  }
  const questGoLabel = id => !state.quests.on[id] ? '' : QU.stepOf(state, id) ? _t('去巡航') : _t('回店内叫来');
  function questGo(id) {
    if (!state.quests.on[id]) return;
    if (!QU.stepOf(state, id)) { summonVisitor(id); return; }
    pickQuest(id); closeDrawer(); setMainMode('ar');
  }
  const questStatus = id => state.quests.on[id] ? _t`进行中 ${questNo(id)}` : _t('已帮过');
  function questHeader(id) {
    const who = questGiver(id), ongoing = !!state.quests.on[id];
    return { giver: `${questFace(who, 52)}<span class="quest-giver-info"><small>${_t('委托人')}</small><b>${questName(who)}</b></span><em class="quest-giver-tag ${ongoing ? 'on' : 'done'}">${questStatus(id)}</em>` };
  }
  // Everything that was said so far (ongoing: ask + completed clues + current goal; done: full record).
  function questRecord(id) {
    const q = QU.byId[id], part = (who, lines) => `<section class="quest-zone"><h3>${questFace(who, 26)} ${questName(who)}</h3>${lines.map(l => `<p>${QU.t(l)}</p>`).join('')}</section>`;
    const on = state.quests.on[id];
    if (on) {
      const did = q.steps.slice(0, on.step || 0), next = QU.stepOf(state, id);
      return `<section class="quest-zone"><h3>${_t('当前目标')}</h3><div class="quest-where"><span class="quest-place-tag">${questPlace(id)}</span><span>${questGuide(id)}</span></div>${next?.see ? `<p class="quest-clue">${QU.t(next.see)}</p>` : ''}</section>`
        + part(q.ask.who, q.ask.lines)
        + (did.length ? `<section class="quest-zone"><h3>${_t('已查到的线索')}</h3>${did.map(s => `<p class="quest-did">${QU.t(s.done)}</p>`).join('')}</section>` : '');
    }
    return part(q.ask.who, q.ask.lines) + `<section class="quest-zone">${q.steps.map(s => `<p class="quest-did">${QU.t(s.done)}</p>`).join('')}</section>` + part(q.thanks.who, q.thanks.lines);
  }
  function seeQuestNews() { if (QU && state.quests.news.length) { state.quests.news = []; saveState(); } }

  // ---- 今日来访, on the daily page (and summoned directly from the 委托 tab).
  function summonVisitor(id) {
    if (state.shut) { toast(_t('餐厅打烊中，开店后访客就会来')); return; }
    const v = QU.visits(state, Date.now()).find(x => x.id === id);
    visitorAway = 0; visitorFirst = id;
    closeDrawer();
    if (mainMode !== 'rest') setMainMode('rest');
    if (v) {
      const seated = state.seats.some(x => x && !x.me && x.spriteId === v.who);
      toast(seated ? _t`${questName(v.who)} 正在店里坐着，点带微闪的客人对话` : _t`${questName(v.who)} 正往你这边走来，点带微闪的人物对话`);
    }
  }
  function questVisitsHtml() {
    if (!QU) return '';
    const list = QU.visits(state, Date.now());
    if (!list.length) return '';
    const here = visitorOn?.id;
    return `<div class="rep-box"><span>${_t('今日来访')}</span></div><div class="visit-list">${list.map(v => `<button class="quest-line visit-row" data-visit="${v.id}">${questFace(v.who, 34)}<span><b>${questName(v.who)} · ${v.kind === 'thanks' ? _t('来道谢') : _t('有事相托')}</b><small>${here === v.id ? _t('正在门口') : _t('你在店里时会来')}</small></span></button>`).join('')}</div>`;
  }
  function bindQuestVisits(body) {
    body.querySelectorAll('[data-visit]').forEach(b => { b.onclick = () => summonVisitor(b.dataset.visit); });
  }

  // ---- The visitor of the live view, and the card with 「接下 / 以后再说」.
  let visitorOn = null, visitorAway = 0, visitorFirst = '', offerSnooze = 0;
  const VISIT_REST = 60000;   // gone home untapped: back after this long
  function questVisitor() {
    let v = null, asked = false;
    if (QU && !state.shut && !visitScene && Date.now() >= visitorAway) {
      v = QU.visitor(state);
      const picked = visitorFirst && QU.visits(state, Date.now()).find(x => x.id === visitorFirst);
      if (picked) { v = picked; asked = true; }
    }
    // Somebody of the same picture at a table or in the queue: an unrequested visit waits until they have left.
    if (v && !asked && [...state.seats, ...state.queue, ...state.guests].some(x => x && x.spriteId === v.who)) v = null;
    visitorOn = v;
    // Who only has something to ask goes by, looks in and walks on: the player is left to notice. Who comes to say thanks comes in,
    // and so does whoever a find on a cruise brought, or whoever the player explicitly summoned from 今日来访.
    return v && { uid: v.id + ':' + v.kind, who: v.who, quest: { id: v.id, kind: v.kind }, passing: !asked && v.kind === 'ask' && !QU.byId[v.id].start.cruise, direct: asked };
  }
  function visitorLeft() { visitorAway = Date.now() + VISIT_REST; visitorFirst = ''; }
  // Heard to the last piece.
  function questTold(id, kind) {
    visitorFirst = '';
    if (kind === 'ask') { if (state.quests.ask[id]) state.quests.ask[id].card = 1; }
    else if (QU.thanked(state, id)) { cue('upgrade'); visitorAway = Date.now() + 8000; }
    saveState(); paintQuests(true);
  }
  function questHeard(id, live) {
    if (!QU) return;
    QU.heard(state, id, Date.now(), live && !visitScene);
    saveState();
  }
  function questSaid(key) { if (QU && !state.quests.said.includes(key)) { state.quests.said.push(key); saveState(); } }
  // Nothing else is on the screen that the player has to answer.
  const questCalm = () => $('coverScreen').classList.contains('hidden') && mainMode === 'rest' && !windowUp() && !editMode && !visitScene && mode !== 'capture' && !adventure.busy()
    && $('awayCard').hidden !== false && !document.querySelector('.merchant-modal.open,.ask-modal.open') && !window.RIFT_STORY?.busy() && !restRenderer?.telling;
  function offerQuest() {
    const id = Object.keys(state.quests.ask).find(x => QU.byId[x] && state.quests.ask[x].card);
    if (!id || Date.now() < offerSnooze || !questCalm()) return;
    const q = QU.byId[id];
    cue('tap');
    ASK.sure({ title: QU.t(q.title), html: true, choose: true, cls: 'quest-offer', icon: questFace(q.ask.who, 64), yes: _t('接下'), no: _t('以后再说'),
      text: q.ask.lines.map(l => `<span class="quest-say">${QU.t(l)}</span>`).join('') }).then(answer => {
      if (answer === true) { if (QU.accept(state, id, Date.now())) toast(_t`接下了「${QU.t(q.title)}」`); }
      else if (answer === false) QU.postpone(state, id, Date.now());
      else offerSnooze = Date.now() + 30000;                                // shut without an answer: asked again in a little while
      saveState(); paintQuests(true);
    });
  }
  function questTick() {
    if (!QU || document.hidden || !$('coverScreen').classList.contains('hidden')) return;
    if (QU.check(state, Date.now())) saveState();
    // Whoever asks for something also writes, so that it is not missed: once for each quest (social.js keeps the ids).
    for (const id of Object.keys(state.quests.ask)) if (QU.byId[id] && window.RIFT_SOCIAL?.questLetter?.(id, _t`📜 ${questName(questGiver(id))}：${questTitle(id)}`, QU.byId[id].ask.lines.map(QU.t).join('\n') + '\n\n' + _t('在店里答应下来，就能出门去办。'))) saveState();
    paintQuests();
    offerQuest();
  }
  if (QU) setInterval(questTick, 500);

    return { questFace, questTitle, questGiver, questBar, pickQuest, markQuestHoles, questDone, questTrip, paintQuests, openQuestList, questPage, questRecord, questHeader, questStatus, questGo, questGoLabel, seeQuestNews, summonVisitor, questVisitsHtml, bindQuestVisits, questVisitor, visitorLeft, questTold, questHeard, questSaid, questTick };
  })();
  // The bosses of the fun week (art/fun-bosses.webp): cells of 400 in one row, in the order of RIFT_FUN.BOSSES. --cells: how many there are.
  const funIcon = i => { const n = window.RIFT_FUN.BOSSES.length; return `<span aria-hidden="true" class="game-sprite fun" style="--pos:${n > 1 ? i * 100 / (n - 1) : 0}% 0;--cells:${n}"></span>`; };
  // ---- Direct encounters (adventure.js). The AR state is set aside during a fight and put back afterwards.
  const adventure = window.RIFT_ADVENTURE.create({
    itemIco, mayUse, pickKey: PICK.key,
    D, $, toast, cue, hud: updateHUD, save: saveState, discover: markDiscoveredItem,
    foodPool: (tier, cats, pure) => foodPool(tier, cats, new Set(), pure), opened: (id, wall) => wall ? lookOpen('item', id) : furnOpen(id),   // what the diner's level has opened
    feature: featureOpen, featureNeed, bossWon: bossWin, paintPages, firstGift: firstGiftLine, news: tellFeatures,   // a win by hand: features that wait for boss wins (the card comes after the result page) and the gifts of the first win
    state: () => state, gear: () => state.gear || { weapon: 0, armor: 0 }, xp: n => { state.exploreXp += n; }, recipe: () => rollURRecipe(1),
    energy: () => state.energy, shortEnergy, spendEnergy: n => { state.energy = Math.max(0, state.energy - n); }, prepping: () => !!activeTarget?.prep,
    guardKeys, closeWindow: () => closeDrawer(false), openTrip: page => openDrawer('trip', page), met: markMet,
    openCruise: () => { closeDrawer(); setMainMode('ar'); },
    rare: rollRare, curio: on => curioDrop(on), storeLoot: (lootMap, gold = 0) => {
      if (lootMap && typeof lootMap.items === 'object' && 'gold' in lootMap) { gold = lootMap.gold || 0; lootMap = lootMap.items; }
      if (gold) state.gold += gold;
      for (const [id, n] of Object.entries(lootMap || {})) if (n > 0) {
        if (state.cruiseActive) addLoot(id, n);
        else state.vault[id] = (state.vault[id] || 0) + n;
      }
      saveState(); updateHUD();
    },
    note: noteGuide, ruinDone: quest => questDone('ruin', quest),
    icon: ([sheet, i]) => sheet === 'foes' ? artIcon(i) : sheet === 'bosses' ? `<span aria-hidden="true" class="game-sprite bosses" style="--pos:${i * 25}% 0"></span>` : sheet === 'book' ? D.bookSprite(i) : sheet === 'fun' ? funIcon(i) : sheet === 'undying' ? `<span aria-hidden="true" class="game-sprite undying" style="--pos:${i * 25}% 0"></span>` : sheet === 'advcamp' ? `<span aria-hidden="true" class="game-sprite advcamp" style="--pos:${i * 100 / 3}% 0"></span>` : `<span aria-hidden="true" class="game-sprite advfoe" style="--pos:${i % 4 * 100 / 3}% ${Math.floor(i / 4) * 100}%"></span>`,
    fight(target, done) {
      if (mode === 'capture') { toast(_t('先完成 AR 探索里正在进行的捕获')); return false; }
      const before = { mode, target: activeTarget, pad: !$('scanBar').hidden };
      const leave = () => {
        cancelAnimationFrame(capRaf);
        noteRing();
        $('advStage').innerHTML = '';
        mode = before.mode; activeTarget = before.target; setScanPadVisible(before.pad); lockDock();
      };
      startCapture({ ...target, stage: 'advStage', leave, finish(won, pace, taps = 0) {
        leave();
        if (target.boss) noteGuide(target.practice ? 'practice' : 'boss');
        if (target.battle) noteBest('combo', target.battle.maxCombo || 0);
        if (won && target.battle && !target.practice) advanceDailyQuest('win_fight', 1);          // catching something on the map is no fight
        done(won, pace, target.battle?.fired || [], taps);
      } });
      return true;
    }
  });
  // Factory batches live in the same save as the kitchen. Only visible clocks tick.
  // It has no goods of its own: everything goes in and out of the warehouse. Rules and numbers: D.FARM.
  // art: first of three growth cells in art/growth.webp, or the tank in art/tanks.webp.
  const BEDS = {
    plant: { art: 0, label: _t('水培槽'), action: _t('播种') },
    fungi: { art: 3, label: _t('菌菇舱'), action: _t('接种') },
    sea: { tank: 0, label: _t('鱼池'), action: _t('投喂') },
    meat: { tank: 1, label: _t('肉培舱'), action: _t('培养') },
    season: { tank: 2, label: _t('发酵罐'), action: _t('发酵') }
  };
  const F = D.FARM, GROW_IDS = Object.keys(D.ITEMS).filter(id => D.growPlan(id)), MAKE_IDS = Object.keys(D.FARM_RECIPES);
  // What only exploring and swap orders bring: parts, and seasonings nobody should eat.
  const SWAP_IDS = Object.keys(D.ITEMS).filter(id => !D.growPlan(id));
  // What the factory may grow or make, and what an order may bring: open foods only (a product is hidden while it is closed). A curio food is copied once its original was found.
  const growIds = () => GROW_IDS.filter(foodOpen), makeIds = () => [...MAKE_IDS.filter(foodOpen), ...curiosFound()];
  const FARM_TABS = [['need', _t('厨房要用')], ['plant', _t('菌植')], ['sea', _t('水产')], ['meat', _t('肉类')], ['season', _t('调味')]];
  // farmOpen: the open sheet. A plot number, 'm' + machine number, 'lv', 'halls', 'helpers', 'orders', or -1.
  let farmOpen = -1, farmClock = null, farmTab = '', farmPick = '', farmTimes = 1, farmSlots = 1, farmBotOnly = false, farmDish = '', farmSort = '', farmShow = '', orderTab = 'rest', orderSort = 'need', farmHeld = false;
  function farmPlots() {
    if (!Array.isArray(state.farm)) state.farm = [{ id: 'blue_corn', end: 1 }, { id: 'neon_eel', end: 0 }];
    return state.farm;
  }
  const farmCost = i => i < 2 ? 0 : i - 1;
  const farmLevel = () => F.levels[(state.farmLv || 1) - 1];
  const known = id => F.staples.includes(id) || F.quick.ids.includes(id) || state.discoveredItems.includes(id);
  const builtHalls = kind => F.halls.slice(0, state.farmHalls || 0).filter(h => h.kind === kind).length;
  const plotTotal = () => F.plots + builtHalls('grow') * F.hallPlots;
  function farmMakers() {
    if (!Array.isArray(state.makers)) state.makers = [];
    while (state.makers.length < builtHalls('make') * F.hallMakers) state.makers.push({ end: 0 });
    return state.makers;
  }
  // What a batch planted now brings.
  const growPlan = id => D.growPlan(id, state.farmLv || 1), makePlan = id => D.makePlan(id, state.farmLv || 1);
  // Batches from older saves carry no count or length.
  const batchCount = p => p.n || D.growPlan(p.id).count;
  const batchMs = p => p.ms || D.growPlan(p.id).minutes * 60000;
  const growMs = plan => Math.round(plan.minutes * (plan.quick ? 1 : farmLevel().speed) * 60000);
  const mins = ms => ms < 60000 ? _t`${Math.round(ms / 1000)} 秒` : ms < 3600000 ? _t`${Number((ms / 60000).toFixed(1))} 分钟` : _t`${Number((ms / 3600000).toFixed(1))} 小时`;
  const itemList = o => Object.entries(o).map(([id, n]) => itemIco(D.ITEMS[id]) + D.ITEMS[id].name + '×' + n).join(_t('、'));
  const stockHas = o => Object.entries(o).every(([id, n]) => (state.vault[id] || 0) >= n);
  const canPay = x => state.gold >= (x.gold || 0) && stockHas(x.cost);
  function payParts(x) {
    state.gold -= x.gold || 0;
    for (const [id, n] of Object.entries(x.cost)) state.vault[id] -= n;
  }
  const partChips = x => '<div class="farm-parts">' + (x.gold ? `<span class="${state.gold >= x.gold ? '' : 'short'}">${COIN} ${D.money(x.gold)}</span>` : '') +
    Object.entries(x.cost).map(([id, n]) => `<span class="${(state.vault[id] || 0) >= n ? '' : 'short'}">${itemIco(D.ITEMS[id])} ${D.ITEMS[id].name} ${state.vault[id] || 0}/${n}</span>`).join('') + '</div>';

  // ---- Starting and finishing batches
  // Anything a dish on the menu needs is left for the kitchen.
  const menuFood = () => new Set(getActiveMenuDishes().flatMap(d => Object.keys(d.materials || {})));
  // Feed is spare grey and cyan food. Kitchen leaves go first, then the largest pile. It feeds the plots and pays for swap orders.
  function spareFood(except) {
    const kept = menuFood();
    return Object.entries(state.vault).filter(([id, n]) => {
      const it = D.ITEMS[id];
      return n > 0 && it && it.tier <= 1 && ['meat', 'sea', 'plant'].includes(it.cat) && id !== except && !kept.has(id);
    }).sort(([a, x], [b, y]) => (b === F.scrap) - (a === F.scrap) || D.ITEMS[a].tier - D.ITEMS[b].tier || y - x);
  }
  const feedStock = () => spareFood().reduce((n, [, c]) => n + c, 0);
  // Takes n pieces from the piles in order, leaving what `used` already holds. Null when there are not enough.
  function takePieces(piles, n, used = {}) {
    const out = {};
    for (const [id, have] of piles) {
      const free = Math.min(n, have - (used[id] || 0));
      if (n <= 0) break;
      if (free > 0) { out[id] = free; n -= free; }
    }
    return n > 0 ? null : out;
  }
  // Parents are the same kind, one tier below. Grey has nothing below it, so any grey or cyan piece will do.
  const isParent = (it, of) => it && it.cat === of.cat && (of.tier ? it.tier === of.tier - 1 : it.tier <= 1);
  function parentPiles(id) {
    const kept = menuFood();
    return Object.entries(state.vault).filter(([k, n]) => n > 0 && k !== id && !kept.has(k) && D.growPlan(k) && isParent(D.ITEMS[k], D.ITEMS[id]))
      .sort(([a, x], [b, y]) => D.ITEMS[a].tier - D.ITEMS[b].tier || y - x);
  }
  const bulkSizes = id => !D.growPlan(id)?.quick && D.ITEMS[id]?.tier <= F.bulk.upTo[(state.farmLv || 1) - 1] ? F.bulk.sizes : [1];
  // What a planting would take now: { block, seed, parents, feed }. block says why it cannot start, or is ''.
  function growNeeds(id, times = 1, robot = false) {
    if (!foodOpen(id)) return { block: _t`扩建到 ${foodWait(id)} 级开放`, lack: 'level', seed: 0, parents: {}, feed: {} };
    const plan = D.growPlan(id), tier = D.ITEMS[id].tier, seeds = plan.seed * times, sample = seeds && state.vault[id] >= seeds;
    // A crop that needs a sample needs one for every batch, so planting many at once saves taps, not samples.
    const parents = F.parents * (seeds || 1);
    const needs = { block: '', seed: sample ? seeds : 0, parents: {}, feed: {} };
    if (plan.lv > (state.farmLv || 1)) return { ...needs, lack: 'level', block: _t`工厂 Lv.${plan.lv} 解锁` };
    // Robots only grow on from what is there. Turning other food into a first sample is the player's choice.
    if (robot && seeds && !sample) return { ...needs, block: _t('缺样本') };
    if (!sample && tier > F.startTier) return { ...needs, block: times > 1 ? _t`样本不够，需要 ${seeds} 份` : featureOpen('shop') ? _t('缺 1 份样本，先在加工坊做，或去探索') : _t('缺 1 份样本，去探索找') };
    if (!sample && (plan.seed || !known(id))) {
      needs.parents = takePieces(parentPiles(id), parents);
      if (!needs.parents) {
        const from = D.TIERS[Math.max(0, tier - 1)].name, kind = FARM_TABS.find(([t]) => t === D.ITEMS[id].cat)[1];
        return { ...needs, lack: 'parents', block: plan.seed ? _t`缺种源：${seeds} 份样本，或 ${parents} 份${from}${kind}` : _t`缺种源：${parents} 份${from}${kind}` };
      }
    }
    needs.feed = takePieces(spareFood(id), plan.feed * times, needs.parents);
    return needs.feed ? needs : { ...needs, lack: 'feed', block: _t`养料不够，需要 ${plan.feed * times} 份` };
  }
  function payNeeds(id, { seed, parents, feed }) {
    for (const used of [parents, feed]) for (const [k, n] of Object.entries(used)) state.vault[k] -= n;
    if (seed) state.vault[id] -= seed;
  }
  // What the same planting takes in several plots: { fits, seed, parents, feed }. fits: how many of `slots` can start, block and lack: what stops the next one.
  // Tried on a copy of the warehouse, one plot after another, so it says exactly what planting will do.
  function growSlots(id, times, slots) {
    const real = state.vault, sum = { fits: 0, block: '', seed: 0, parents: {}, feed: {} };
    state.vault = { ...real };
    try {
      while (sum.fits < slots) {
        const needs = growNeeds(id, times);
        if (D.growPlan(id).quick && farmPlots().filter(p => p.end && D.growPlan(p.id)?.quick).length + sum.fits >= F.quick.plots) { sum.block = _t`速生作物同时最多种 ${F.quick.plots} 槽`; sum.lack = 'quick'; break; }
        if (needs.block) { sum.block = needs.block; sum.lack = needs.lack; break; }
        payNeeds(id, needs);
        sum.fits++; sum.seed += needs.seed;
        for (const part of ['parents', 'feed']) for (const [k, n] of Object.entries(needs[part])) sum[part][k] = (sum[part][k] || 0) + n;
      }
    } finally { state.vault = real; }
    return sum;
  }
  // The tapped plot first, then every other empty one. Plots of the robots stay theirs.
  const freeSlots = i => [i, ...farmPlots().flatMap((p, j) => j !== i && !p.end && !p.auto ? [j] : [])];
  const slotsShort = (id, { fits, block, lack }) => !block || !fits || lack === 'quick' ? block : lack === 'feed' ? _t`养料只够 ${fits} 槽` : D.ITEMS[id].tier > F.startTier ? _t`样本只够 ${fits} 槽` : _t`种源只够 ${fits} 槽`;
  // Goods that leave the factory go to the warehouse and count for the diner's order on the way.
  function deliver(id, n) {
    state.vault[id] = (state.vault[id] || 0) + n;
    markDiscoveredItem(id);
    const o = state.farmOrder;
    if (o?.need[id]) {
      const open = orderLeft(id);
      o.got[id] = Math.min(o.need[id], (o.got[id] || 0) + n);
      if (open && !orderLeft(id) && Object.keys(o.need).every(k => !orderLeft(k))) pushEvent(_t('🚚 餐厅这一小时要的材料，工厂全部送到了'));
    }
  }
  // The best tier robots look after goes up with the factory level, always one below the best the factory grows.
  const botTier = () => F.helper.upTo[(state.farmLv || 1) - 1];
  const robotGrows = id => D.ITEMS[id].tier <= botTier() && !D.growPlan(id)?.quick;
  // The factory level from which robots grow it, 0 for never.
  function botLevel(id) {
    const from = F.helper.upTo.findIndex(t => t >= D.ITEMS[id].tier) + 1;
    return D.growPlan(id)?.quick || !from ? 0 : Math.max(F.helper.lv, from);
  }
  // What a plot of a helper remembers: the player's last food there, and how many batches of it.
  const helped = (own, n) => ({ auto: true, own, ...(n > 1 ? { ownN: n } : {}) });
  function plantBatch(i, id, times, at, robot = false) {
    const p = state.farm[i], plan = growPlan(id), needs = growNeeds(id, times, robot);
    if (needs.block) return needs.block;
    payNeeds(id, needs);
    if (!robot) { noteGuide('plant'); noteBest('plant_tier', D.ITEMS[id].tier); }
    const ms = growMs(plan) * times;
    state.farm[i] = { id, end: at + ms, n: plan.count * times, ms, ...(times > 1 ? { x: times } : {}) };
    if (p?.auto && robotGrows(id)) Object.assign(state.farm[i], robot ? helped(p.own, p.ownN) : helped(id, times), robot && robot !== 'own' ? { why: robot } : {});
    return '';
  }
  function harvestPlot(i, robot = false) {
    const p = state.farm[i], n = batchCount(p);
    deliver(p.id, n);
    if (!robot) { noteGuide('harvest'); rollRare('harvest'); }
    state.farm[i] = { id: p.id, end: 0, ...(p.auto ? helped(p.own, p.ownN) : {}) };
    return n;
  }
  function harvestMaker(i) {
    const m = state.makers[i];
    deliver(m.id, m.n); rollRare('maker');
    state.makers[i] = { end: 0 };
    return m.n;
  }
  const isRipe = p => p.end > 0 && p.end <= Date.now();
  const ripeCount = () => [...farmPlots(), ...farmMakers()].filter(isRipe).length;
  // Everything that is ready, plots and machines, in one tap.
  function collectAll() {
    if (mainMode !== 'farm') return;
    const got = {}, done = [], take = (p, key, harvest) => { if (isRipe(p)) { got[p.id] = (got[p.id] || 0) + harvest(); done.push(key); } };
    farmPlots().forEach((p, i) => take(p, 'plot' + i, () => harvestPlot(i)));
    farmMakers().forEach((m, i) => take(m, 'make' + i, () => harvestMaker(i)));
    if (!done.length) return;
    const ids = Object.keys(got);
    toast(ids.slice(0, 3).map(id => D.ITEMS[id].name + ' ×' + got[id]).join(_t('、')) + (ids.length > 3 ? _t` 等 ${ids.length} 种` : '') + ' · ' + _t('已入库'));
    cue('loot');
    farmChanged(); done.forEach(popPlot);
  }
  function farmChanged() { saveState(); updateHUD(); drawFarm(); }
  const popPlot = id => { if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) $(id).animate?.([{transform:'scale(.9)'},{transform:'scale(1.05)'},{transform:'none'}], 300); };
  function workPlot(i, id, times = 1, slots = 1) {
    const plots = farmPlots(), p = plots[i], stock = state.vault, now = Date.now(), popped = [i];
    if (mainMode !== 'farm' || !(i >= 0 && i < plotTotal())) return;
    if (p?.end) {
      if (p.end > now || id !== 'collect') return;
      const qty = harvestPlot(i);
      toast(D.ITEMS[p.id].name + ' ×' + qty + ' · ' + _t('已入库'));
      cue('loot');
    } else {
      const cost = p ? 0 : farmCost(i);
      if (!D.growPlan(id) || !bulkSizes(id).includes(times) || i > plots.length || (!p && (stock.scrap_wire || 0) < cost)) return;
      const spots = freeSlots(i).slice(0, slots), all = growSlots(id, times, spots.length);
      // The kitchen may have used some of it since the list was drawn: show what is possible now.
      if (all.block) { toast(slotsShort(id, all)); if (all.fits) drawFarm(); return; }
      const helper = p?.auto;
      for (const j of spots) plantBatch(j, id, times, now);
      // A helper cannot look after this food, so it leaves the plot: say so.
      if (helper && !state.farm[i].auto) toast(_t`帮手管不了「${D.ITEMS[id].name}」，已经离开这块地`, true);
      popped.push(...spots.slice(1));
      if (cost) stock.scrap_wire -= cost;
      cue(cost ? 'upgrade' : 'make');
    }
    farmOpen = -1;
    farmChanged(); popped.forEach(j => popPlot('plot' + j));
  }
  // Stopping a batch early, in a plot or a machine, brings the share that is done, rounded down. What went in is not given back,
  // so starting and stopping again never pays. It is no harvest: no rare find, no quest step.
  function doneShare(p) {
    const share = Math.max(0, Math.min(1, 1 - (p.end - Date.now()) / batchMs(p)));
    return { pct: Math.floor(share * 100), n: Math.floor(batchCount(p) * share) };
  }
  async function stopBatch(i, making = false) {
    const list = () => making ? farmMakers() : farmPlots(), p = list()[i], busy = () => mainMode === 'farm' && p?.end > Date.now() && list()[i] === p;
    if (!busy()) return;
    const { pct, n } = doneShare(p), all = batchCount(p), name = D.ITEMS[p.id].name;
    const text = making ? (n ? _t`已做好 ${pct}%，现在取消能收 ${n}/${all} 份。` : _t`才做了 ${pct}%，不满 1 份，现在取消什么都收不到。`) + _t('放进去的材料不退。') :
      (n ? _t`已长成 ${pct}%，现在取消能收 ${n}/${all} 份。` : _t`才长成 ${pct}%，不满 1 份，现在取消什么都收不到。`) + _t('种下的样本和养料不退。') + (p.auto ? _t('帮手也会离开这块地。') : '');
    if (!await ASK.sure({ icon: itemIco(D.ITEMS[p.id]), title: making ? _t`取消加工「${name}」？` : _t`取消培育「${name}」？`, text, yes: making ? _t('取消加工') : _t('取消培育'), no: making ? _t('继续加工') : _t('继续培育'), danger: true })) return;
    // It may be ready, or a robot may have planted anew, while the question was open.
    if (!busy()) { drawFarm(); return; }
    const got = doneShare(p).n;
    if (got) deliver(p.id, got);
    list()[i] = making ? { end: 0 } : { id: p.id, end: 0 };
    toast(got ? name + ' ×' + got + ' · ' + _t('已入库') : making ? _t('已取消加工') : _t('已取消培育')); cue(got ? 'loot' : 'tap');
    farmOpen = -1;
    farmChanged(); popPlot((making ? 'make' : 'plot') + i);
  }
  // How many machines the warehouse can feed with this, up to `most`, each making `times` batches in a row.
  const makeFits = (id, most, times = 1) => makeBlock(id, times) ? 0 : Math.min(most, ...Object.entries(D.makePlan(id).needs).map(([k, n]) => Math.floor((state.vault[k] || 0) / (n * times))));
  const freeMakers = i => [i, ...farmMakers().flatMap((m, j) => j !== i && !m.end ? [j] : [])];
  function workMaker(i, id, machines = 1, times = 1) {
    const m = farmMakers()[i], now = Date.now();
    let started = [i];
    if (mainMode !== 'farm' || !m) return;
    if (m.end) {
      if (m.end > now || id !== 'collect') return;
      toast(D.ITEMS[m.id].name + ' ×' + harvestMaker(i) + ' · ' + _t('已入库')); cue('loot');
    } else {
      if (!bulkSizes(id).includes(times)) return;
      const block = makeBlock(id, times);
      if (block) { toast(block); return; }
      const plan = makePlan(id), ms = growMs(plan) * times;
      started = freeMakers(i).slice(0, makeFits(id, machines, times));
      for (const j of started) {
        for (const [k, n] of Object.entries(plan.needs)) state.vault[k] -= n * times;
        state.makers[j] = { id, end: now + ms, n: plan.count * times, ms }; noteGuide('make');
      }
      cue('make');
    }
    farmOpen = -1;
    farmChanged(); started.forEach(j => popPlot('make' + j));
  }
  function makeBlock(id, times = 1) {
    const plan = D.makePlan(id);
    if (plan.curio && !curiosFound().includes(id)) return _t('还没找到这件奇珍，不能复制');
    if (!featureOpen('shop')) return featureNeed('shop');
    if (plan.lv > (state.farmLv || 1)) return _t`工厂 Lv.${plan.lv} 解锁`;
    return Object.entries(plan.needs).every(([k, n]) => (state.vault[k] || 0) >= n * times) ? '' : _t('材料不够');
  }

  // ---- Orders. Each game day (one real hour) the diner sends what it ran out of and what its chef had to buy.
  // Delivering it pays nothing, but the kitchen uses it first, so the chef buys less at a rising price.
  const orderLeft = id => Math.max(0, (state.farmOrder?.need[id] || 0) - (state.farmOrder?.got[id] || 0));
  const onTheWay = id => [...farmPlots(), ...farmMakers()].reduce((n, p) => n + (p.end && p.id === id ? batchCount(p) : 0), 0);
  // An order the diner lost because food ran out: remember everything that dish was short of.
  function loseOrder(dishes) {
    const short = dishes.filter(d => Object.keys(d.materials || {}).length && !canCookDishFromVault(d));
    if (!short.length) return;
    state.farmMissed = (state.farmMissed || 0) + 1;
    const lost = state.farmLost ||= {}, dish = pickWeighted(short);
    for (const [id, n] of Object.entries(dish.materials)) if ((state.vault[id] || 0) < n && !D.ITEMS[id]?.curio) lost[id] = (lost[id] || 0) + n;   // a copied curio food is never ordered
  }
  // Pieces one plot can bring within the hour, 0 for what cannot be grown yet or takes longer.
  function hourPieces(id) {
    const plan = growPlan(id), ms = plan && growMs(plan);
    return !plan || plan.quick || plan.lv > (state.farmLv || 1) || ms > 3600000 ? 0 : plan.count * 3600000 / ms;
  }
  // A busy diner eats far more than the factory grows. Ask for what all plots could bring in one hour: the kinds needed most,
  // no more kinds than plots, cut by the same share. What the plots cannot bring in time stays as the diner lost it.
  function fitOrder(need) {
    const ids = Object.keys(need).filter(hourPieces).sort((a, b) => need[b] - need[a]);
    for (const id of ids.splice(plotTotal())) delete need[id];
    const share = plotTotal() / ids.reduce((sum, id) => sum + need[id] / hourPieces(id), 0);
    if (share < 1) for (const id of ids) need[id] = Math.max(1, Math.floor(need[id] * share));
  }
  function closeFarmHour() {
    const late = Object.keys(state.farmOrder?.need || {}).filter(orderLeft), need = {};
    // One hour of lost orders is what the next hour will ask for, less what has come in since.
    // Guests who find nothing leave at once, so many more come by than the tables could serve. Ask for no more than one hour of full tables.
    const share = Math.min(1, tableCount() * 3600 / D.FOOTFALL.visitSec / (state.farmMissed || 1));
    for (const [id, n] of Object.entries(state.farmLost || {})) {
      const want = Math.ceil(n * share) - (state.vault[id] || 0);
      if (want > 0) need[id] = want;
    }
    for (const [id, n] of Object.entries(state.farmBought || {})) if (hourPieces(id)) need[id] = (need[id] || 0) + n;
    fitOrder(need);
    state.farmLost = {}; state.farmBought = {}; state.farmMissed = 0;
    state.farmOrder = Object.keys(need).length ? { need, got: {} } : null;
    if (late.length) pushEvent(_t`📋 有 ${late.length} 种材料没在一小时内送到，餐厅撤了旧单`);
    if (state.farmOrder) pushEvent(_t`📋 餐厅向培育工厂下单：${Object.keys(need).slice(0, 3).map(id => D.ITEMS[id].name + '×' + need[id]).join(_t('、'))}${Object.keys(need).length > 3 ? '…' : ''}`);
  }
  // Swap orders give what cannot be grown. They never expire; each new day replaces the finished ones.
  const swapDay = () => window.RIFT_ADVENTURE.dayOf();
  // What parts are for: [what, its cost], the nearest step first. `near`: how many of them are steps the player can take next.
  function partUses() {
    const lv = state.farmLv || 1, all = list => list.reduce((sum, cost) => { for (const [id, n] of Object.entries(cost || {})) sum[id] = (sum[id] || 0) + n; return sum; }, {});
    const hall = F.halls[state.farmHalls || 0], helper = F.helper.hire[state.farmHelpers || 0], floors = D.FLOORS.slice(state.floor + 1), next = [];
    if (F.levels[lv]) next.push([_t('升级工厂'), F.levels[lv].cost]);
    if (hall?.lv <= lv) next.push([_t('扩建工厂'), hall.cost]);
    if (helper && F.helper.lv <= lv) next.push([_t('请帮手'), helper.cost]);
    if (farmPlots().length < F.plots) next.push([_t('修新地'), { scrap_wire: farmCost(farmPlots().length) + 2 }]);
    if (floors[0]?.parts) next.push([_t('扩建店面'), floors[0].parts]);
    const own = id => state.adv?.gearInv?.[id] || state.adv?.equipBag?.some?.(e => e?.baseId === id);
    return { near: next.length, list: [...next,
      ...D.UTENSILS.filter(u => !state.unlockedUtensils.includes(u.id)).map(u => [_t('打造厨具'), u.cost]),
      [_t('以后升级工厂'), all([...F.levels.slice(lv + 1), ...F.halls.slice(state.farmHalls || 0), ...F.helper.hire.slice(state.farmHelpers || 0)].map(x => x.cost))],
      [_t('以后扩建店面'), all(floors.map(f => f.parts))],
      ...Object.entries(D.EQUIP_ITEMS).filter(([id, e]) => !e.rare && !own(id)).map(([, e]) => [_t('做装备'), e.craftCost.items]),
      ...D.FURNITURE.filter(f => f.craftCost).map(f => [_t('做家具'), f.craftCost])] };
  }
  const partShort = ([, cost], id) => (state.vault[id] || 0) < (cost?.[id] || 0);
  // The factory level from which swap orders bring it, 0 for never.
  const swapLevel = id => D.growPlan(id) || D.ITEMS[id].tier > 4 ? 0 : D.ITEMS[id].tier === 4 ? 5 : Math.max(1, D.ITEMS[id].tier);
  const grown = (o, lv) => Object.fromEntries(Object.entries(o).map(([id, n]) => [id, n * D.pieces(id, lv)]));
  // The price in feed, set by what really arrives: vessels come one by one at every level, all else grows with it. Round numbers when it is large.
  function swapPrice(get) {
    const n = Object.entries(get).reduce((sum, [id, q]) => sum + D.getItemBasePrice(id) * q, 0) * F.swap.ask / D.getItemBasePrice(F.scrap), step = n < 50 ? 1 : n < 200 ? 5 : 10;
    return Math.max(1, Math.round(n / step) * step);
  }
  // Two goods: first what the next steps still lack, then what is needed later or was never seen, and only then anything else.
  function newSwap(others = []) {
    const lv = state.farmLv || 1, any = list => list[Math.floor(Math.random() * list.length)], get = {};
    const offered = new Set(others.flatMap(o => o.done ? [] : Object.keys(o.get))), gives = SWAP_IDS.filter(id => swapLevel(id) <= lv && foodOpen(id)), { near, list } = partUses();
    const lacks = uses => gives.filter(id => uses.some(u => partShort(u, id)));
    const next = lacks(list.slice(0, near)), later = lacks(list.slice(near)), unseen = gives.filter(id => !state.discoveredItems.includes(id));
    // A thing already on the board comes again only when a next step lacks it.
    const give = groups => {
      const open = groups.map(g => g.filter(id => !get[id])), id = any(open.map(g => g.filter(k => !offered.has(k))).find(g => g.length) || open.find(g => g.length) || gives.filter(k => !get[k]));
      get[id] = F.swap.qty[D.ITEMS[id].tier];
    };
    give(Math.random() < .7 ? [next, later, unseen] : [unseen, later, next]);
    give(Math.random() < .4 ? [unseen, next, later] : Math.random() < .5 ? [next, later, unseen] : [later, next, unseen]);
    const gets = grown(get, lv);
    return { feed: swapPrice(gets), get: gets };
  }
  // Under each thing an order gives: what it is for, and how far the stock is.
  function partNote(id) {
    const { list } = partUses(), use = list.find(u => partShort(u, id)) || list.find(([, cost]) => cost?.[id]), have = state.vault[id] || 0;
    return !use ? _t('暂时用不到') : `${use[0]} ${D.money(have)}/${D.money(use[1][id])}`;
  }
  function refreshSwaps() {
    const day = swapDay(), s = state.swaps ||= { day: 0, list: [] };
    if (day <= s.day) return;
    s.day = day;
    s.list = s.list.filter(o => !o.done);
    // The first order of a new player costs no more than one harvest.
    if (!state.guide.done && !state.guide.n.swap && !s.list.length) s.list.push({ feed: 5, get: { scrap_wire: 5, rust_plate: 5 } });
    while (s.list.length < F.swap.base + (state.farmLv || 1)) s.list.push(newSwap(s.list));
  }
  // Pays one order and stores what it gives. False when it is done already or the feed is short.
  function paySwapOrder(o) {
    const paid = o && !o.done && takePieces(spareFood(), o.feed);
    if (!paid) return false;
    for (const [id, n] of Object.entries(paid)) state.vault[id] -= n;
    for (const [id, n] of Object.entries(o.get)) deliver(id, n);
    o.done = true; noteGuide('swap');
    return true;
  }
  // One message for all that came in: four kinds at most, so it stays short.
  function swapNews(orders) {
    const got = {};
    for (const o of orders) for (const [id, n] of Object.entries(o.get)) got[id] = (got[id] || 0) + n;
    const all = Object.entries(got);
    toast(all.slice(0, 4).map(([id, n]) => itemIco(D.ITEMS[id]) + D.ITEMS[id].name + '×' + n).join(_t('、')) + (all.length > 4 ? '…' : '') + ' · ' + _t('已入库'), true); cue('loot');
    farmChanged();
  }
  function doSwap(i) {
    const o = state.swaps.list[i];
    if (paySwapOrder(o)) swapNews([o]);
  }
  // The orders the feed pays for all together: the cheapest first, so that as many as can be are done.
  function swapsPayable() {
    let left = feedStock();
    return (state.swaps?.list || []).filter(o => !o.done).sort((a, b) => a.feed - b.feed).filter(o => o.feed <= left && (left -= o.feed, true));
  }
  function swapAll() {
    const done = swapsPayable().filter(paySwapOrder);
    if (done.length) swapNews(done);
  }
  function changeSwap(i) {
    const list = state.swaps.list;
    if (!list[i] || list[i].done) return;
    list[i] = newSwap(list); cue('tap');
    farmChanged();
  }

  // ---- Robots work by the real clock, also while the game is closed (the same hours as the diner, see D.AWAY).
  const autoPlots = () => farmPlots().filter(p => p.auto).length;
  // What a helper plants next, as [food, batches, why]: what the diner's order lacks, then what the player last chose there, with as many
  // batches (fewer when short of samples or feed). When not even one batch can start, the plot stands empty and says what is missing.
  function robotChoice(p) {
    const easy = id => D.growPlan(id) && robotGrows(id) && known(id), can = (id, n) => !growNeeds(id, n, true).block;
    const want = Object.keys(state.farmOrder?.need || {}).filter(id => easy(id) && hourPieces(id) && orderLeft(id) > onTheWay(id)).sort((a, b) => orderLeft(b) - orderLeft(a)).find(id => can(id, 1));
    if (want) return [want, 1, 'order'];
    const times = p.own && bulkSizes(p.own).filter(n => n <= (p.ownN || 1)).reverse().find(n => can(p.own, n));
    if (times) return [p.own, times, times < (p.ownN || 1) ? 'less' : 'own'];
  }
  // What a plot of a helper says about itself. 'corn': a batch from before v14.50, when a helper grew corn instead.
  const BOT_WHY = { order: _t('补订单'), own: _t('照设定'), less: _t('减批'), corn: _t('改种玉米') };
  function idleWhy(id) {
    if (!D.growPlan(id)) return _t('还没设作物');
    const { block, lack } = growNeeds(id, 1, true);
    return !block ? '' : lack === 'level' ? _t('未开放') : lack === 'feed' ? _t('缺养料') : lack === 'parents' ? _t('缺种源') : _t('缺样本');
  }
  const botWhy = p => !p?.auto ? '' : p.end ? BOT_WHY[p.why || 'own'] : idleWhy(p.own);
  function stepRobots(at) {
    let worked = false;
    farmPlots().forEach((p, i) => {
      for (let n = 0; p.auto && n < 50; n++) {
        if (p.end > at) break;
        const from = p.end ? Math.max(p.end, at - 60000) : at;
        if (p.end) { harvestPlot(i, true); worked = true; }
        const next = robotChoice(p);
        if (!next || plantBatch(i, next[0], next[1], from, next[2])) break;
        worked = true;
        p = state.farm[i];
      }
    });
    return worked;
  }
  // Once a minute, by the clock that also pays the staff.
  function farmMinute(minute) {
    stepRobots(minute * 60000);
    if (minute % 60 === 0) closeFarmHour();
  }
  function setRobot(i, on) {
    const p = farmPlots()[i];
    if (!p || !robotGrows(p.id)) return;
    if (on && autoPlots() >= (state.farmHelpers || 0) * F.helper.plots) { toast(_t('帮手都有活了，先收回一块地或再请一位')); return; }
    delete p.ownN; delete p.why;
    if (on) Object.assign(p, helped(p.id, p.x)); else { delete p.auto; delete p.own; }
    farmChanged();
  }

  // ---- Growing the factory itself
  function upgradeFarm() {
    const next = F.levels[state.farmLv || 1];
    const can = () => mainMode === 'farm' && next && canPay(next) && F.levels[state.farmLv || 1] === next;
    if (can()) mayUse(next.cost, () => { if (can()) raiseFarm(next); });
  }
  function raiseFarm(next) {
    payParts(next);
    state.farmLv = (state.farmLv || 1) + 1;
    farmOpen = -1;
    cue('upgrade'); toast(_t`培育工厂升到 Lv.${state.farmLv}`);
    farmChanged();
  }
  function hallBlock(h) {
    if (h.kind === 'make' && !featureOpen('shop')) return featureNeed('shop');      // the workshop waits for the first win at 普通
    if ((state.farmLv || 1) < h.lv) return _t`工厂 Lv.${h.lv} 解锁`;
    return h.kind === 'grow' && farmPlots().length < F.plots ? _t('先修好前 6 块地') : '';
  }
  function buildHall() {
    const h = F.halls[state.farmHalls || 0];
    const can = () => mainMode === 'farm' && h && !hallBlock(h) && canPay(h) && F.halls[state.farmHalls || 0] === h;
    if (can()) mayUse(h.cost, () => { if (can()) raiseHall(h); });
  }
  function raiseHall(h) {
    payParts(h);
    state.farmHalls = (state.farmHalls || 0) + 1;
    if (h.kind === 'grow') for (let n = 0; n < F.hallPlots; n++) state.farm.push({ id: F.free, end: 0 });
    farmOpen = -1;
    cue('upgrade'); toast(h.kind === 'grow' ? _t('新温室落成，多了 4 块地') : _t('加工坊多了 2 台机器'));
    farmChanged();
    // Walk down to the new hall while its floor rolls out.
    const news = ['built', ...(h.kind === 'grow' || builtHalls('make') === 1 ? ['wider'] : [])];
    $('farmLand').classList.add(...news);
    setTimeout(() => $('farmLand').classList.remove(...news), 1600);
    $('farmWorld').scrollTo?.({ top: $('farmWorld').clientHeight * (hallTop(h.kind).at(-1) - 25) / 100, behavior: 'smooth' });
  }
  function hireHelper() {
    const h = F.helper.hire[state.farmHelpers || 0];
    if (mainMode !== 'farm' || !h || (state.farmLv || 1) < F.helper.lv || !canPay(h)) return;
    payParts(h);
    state.farmHelpers = (state.farmHelpers || 0) + 1;
    cue('upgrade'); toast(_t('新帮手到岗，去地里把活交给他'));
    farmChanged();
  }

  function farmTime(p) {
    if (!p.end) return '+ ' + _t('待生产');
    const left = Math.ceil((p.end - Date.now()) / 1000), two = n => String(n).padStart(2, '0');
    if (left <= 0) return '✓ ' + _t('可收取');
    return (left >= 3600 ? Math.floor(left / 3600) + ':' + two(Math.floor(left / 60) % 60) : Math.floor(left / 60)) + ':' + two(left % 60);
  }
  // Growth is derived from the end time. Never advance a crop by counting timer ticks.
  // Cells 0-8 are art/growth.webp, 9-11 are the tanks.
  function growthCell(p) {
    if (!p) return 8;
    const bed = BEDS[D.growPlan(p.id).bed], left = p.end - Date.now(), ripe = p.end && left <= 0;
    if (p.id === 'neon_eel') return ripe ? 7 : 6;
    if (bed.tank !== undefined) return 9 + bed.tank;
    if (!p.end) return bed.art;
    // Only corn has its own full-grown picture. Other plants keep their leaves and show what they bear.
    if (ripe) return bed.art + (bed.art === 0 && p.id !== 'blue_corn' ? 1 : 2);
    return bed.art + (left <= batchMs(p) / 2 ? 1 : 0);
  }
  function tickFarm() {
    if (document.hidden || mainMode !== 'farm' || farmHeld) return;
    const plots = farmPlots(), day = state.swaps?.day;
    refreshSwaps();
    // The kitchen and the robots keep working. Replacing a list under a finger would stop the swipe, so an open list stays as it is.
    const list = farmOpen !== -1 && !(plots[farmOpen]?.end);
    const redraw = () => { if (!list) drawFarm(); };
    // The kitchen takes food every few seconds: that changes the numbers at the top, not the scene.
    paintStock();
    if (day !== state.swaps.day) redraw();
    if (list && farmOpen === 'orders' && $('orderClock')) $('orderClock').textContent = formatMMSS(getMarketTimeLeft().leftSec);
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i], el = $('batch' + i);
      if (!el) continue;
      if (growthCell(p) !== Number(el.dataset.cell) || botWhy(p) !== (el.dataset.why || '') || (p.end > 0 && p.end <= Date.now()) !== (el.dataset.ripe === '1') || el.dataset.item !== p.id) return redraw();
      if (p.end) el.innerHTML = (p.auto ? BOT : '') + itemIco(D.ITEMS[p.id]) + ' ' + farmTime(p);
    }
    farmMakers().forEach((m, i) => {
      const el = $('mbatch' + i);
      if (!el || !m.end) return;
      if ((m.end <= Date.now()) !== (el.dataset.ripe === '1')) return redraw();
      el.innerHTML = itemIco(D.ITEMS[m.id]) + ' ' + farmTime(m);
    });
  }
  const BOT = '<i class="bot-ico" aria-hidden="true"></i>';
  let stockShown = '';
  function paintStock() {
    const few = n => n > 9999 ? '9999+' : n, html = `${_t`养料 ${few(feedStock())}`}<span>${itemIco(D.ITEMS.scrap_wire)}${few(state.vault.scrap_wire || 0)}</span>`;
    if (html !== stockShown) $('farmStock').innerHTML = stockShown = html;
  }

  // How much the kitchen wants a food: 4 ordered from the factory, 3 short for a dish on the menu, 2 on the menu, 1 in a known dish.
  function kitchenUse(id) {
    const stock = state.vault[id] || 0, uses = (state.dishes || []).filter(d => d.materials?.[id] > 0);
    const onMenu = uses.filter(d => state.menu?.[d.id]?.active), short = onMenu.find(d => stock < d.materials[id]);
    if (orderLeft(id)) return { rank: 4 };
    return short ? { rank: 3, dish: short } : onMenu[0] ? { rank: 2, dish: onMenu[0] } : uses[0] ? { rank: 1, dish: uses[0] } : { rank: 0 };
  }
  function cropKitchenNote(id) {
    const stock = state.vault[id] || 0, use = kitchenUse(id);
    if (use.rank === 4) return _t`餐厅订单还差 ${orderLeft(id)}（仓库 ${stock}）`;
    if (use.rank === 3) return _t`厨房缺料 · 「${use.dish.name}」急需（仓库 ${stock}）`;
    if (use.rank) return _t`厨房「${use.dish.name}」原料（仓库 ${stock}）`;
    return _t`仓库 ${stock}`;
  }
  const FARM_SORTS = [['', _t('推荐顺序')], ['tier-down', _t('高级在前')], ['tier-up', _t('低级在前')], ['time', _t('时间最短')], ['stock', _t('仓库最少')]];
  const FARM_GROUPS = { feed: _t('缺养料'), parents: _t('缺样本或种源'), parts: _t('缺材料，先去地里种'), level: _t('工厂等级不够'), 4: _t('餐厅订单要的'), 3: _t('厨房缺料'), 2: _t('在售菜品要用'), 1: _t('其他菜谱要用'), 0: _t('菜谱没用到'), short: _t('这道菜还缺'), enough: _t('这道菜够用') };
  // What a blocked one lacks, the nearest to solve first, and where to get it.
  const LACKS = ['', 'feed', 'parts', 'parents', 'level'], LACK_TIPS = { feed: _t('多种些 I、II 级食材'), parents: _t('II 级可以先种，样本靠探索'), level: _t('用零件升级工厂') };
  const dishShort = (d, id) => (state.vault[id] || 0) < d.materials[id];
  const pickedDish = () => (state.dishes || []).find(d => d.materials && String(d.id) === farmDish);
  // Dishes on sale first; each says how many of its materials are missing for one serving.
  function farmDishes() {
    const on = d => !!state.menu?.[d.id]?.active;
    return [['', _t('全部菜谱')], ...(state.dishes || []).filter(d => Object.keys(d.materials || {}).length).sort((a, b) => on(b) - on(a)).map(d => {
      const n = Object.keys(d.materials).filter(id => dishShort(d, id)).length;
      return [String(d.id), d.name.replace(_t('【UR】'), '') + (n ? ' · ' + _t`缺 ${n} 样` : '')];
    })];
  }
  function farmChoices(tab, making, show = farmShow) {
    const dish = pickedDish(), tier = id => D.ITEMS[id].tier, stock = id => state.vault[id] || 0, time = id => growMs(making ? D.makePlan(id) : D.growPlan(id));
    const ids = (making ? makeIds() : growIds()).filter(id => tab === 'need' ? kitchenUse(id).rank : D.ITEMS[id].cat === tab).filter(id => making || !farmBotOnly || robotGrows(id)).filter(id => !dish || dish.materials[id] > 0);
    const row = id => {
      const rank = kitchenUse(id).rank, x = { id, ...(making ? { block: makeBlock(id), lack: D.makePlan(id).lv > (state.farmLv || 1) ? 'level' : 'parts' } : growNeeds(id)), rank, fresh: !known(id), short: dish ? dishShort(dish, id) : rank > 2 };
      return { ...x, group: farmSort ? '' : x.block ? x.lack || 'parents' : !dish ? rank : x.short ? 'short' : 'enough' };
    };
    // Below the ones that can start now: the nearest goals first.
    const far = x => x.block ? LACKS.indexOf(x.group) : 0, usual = (a, b) => !!a.block - !!b.block || far(a) - far(b) || (dish ? b.short - a.short || tier(a.id) - tier(b.id) : b.rank - a.rank) ||
      (a.block ? 1 : -1) * (tier(a.id) - tier(b.id)) || a.fresh - b.fresh;
    const first = { 'tier-down': (a, b) => tier(b.id) - tier(a.id), 'tier-up': (a, b) => tier(a.id) - tier(b.id), time: (a, b) => time(a.id) - time(b.id), stock: (a, b) => stock(a.id) - stock(b.id) }[farmSort];
    return ids.map(row).filter(x => !show || (show === 'ready' ? !x.block : show === 'short' ? x.short : x.fresh)).sort((a, b) => first?.(a, b) || usual(a, b));
  }

  function openPicker(at, making, id = '') {
    farmOpen = at; farmPick = id; farmTimes = farmSlots = 1;
    if (id) { farmBotOnly = false; farmDish = farmShow = ''; }
    farmTab = id ? D.ITEMS[id].cat : pickedDish() || farmChoices('need', making, '').length ? 'need' : 'plant';
    drawFarm();
    if ($('farmList')) $('farmList').scrollTop = 0;
  }
  function openPlot(i) {
    if (mainMode !== 'farm') return;
    const plots = farmPlots(), p = plots[i];
    if (p?.end && p.end <= Date.now()) return workPlot(i, 'collect');
    if (i > plots.length) { toast(_t('先修复标有扳手的地块')); return; }
    openPicker(i, false);
  }
  function openMaker(i) {
    const m = farmMakers()[i];
    if (mainMode !== 'farm' || !m) return;
    if (m.end && m.end <= Date.now()) return workMaker(i, 'collect');
    openPicker('m' + i, true);
  }
  // From an order straight to a free plot or machine that can make it. `need`: pieces still missing.
  // Food that is feed as soon as it is harvested and can be planted right now.
  const feedCrop = () => { const kept = menuFood(); return [F.free, ...growIds()].find(id => D.ITEMS[id].tier <= 1 && D.ITEMS[id].cat !== 'season' && !D.growPlan(id).quick && !kept.has(id) && !growNeeds(id).block); };
  function startOrder(id, need) {
    const makes = D.makePlan(id) && !state.vault[id];      // the first sample comes from the workshop
    const free = (makes ? farmMakers() : farmPlots()).findIndex(p => !p.end && !p.auto);
    if (makes && !featureOpen('shop')) { toast(featureNeed('shop')); return; }
    if (makes && !farmMakers().length) { toast(_t('先扩建加工坊')); return; }
    if (free < 0) { toast(makes ? _t('机器都在忙') : _t('没有空地，先收获或等一等')); return; }
    openPicker(makes ? 'm' + free : free, !!makes, id);
    // As many batches as are needed, as far as samples and feed, or ingredients, go.
    const sizes = bulkSizes(id).filter(n => n === 1 || !(makes ? makeBlock(id, n) : growNeeds(id, n).block)), one = (makes ? makePlan(id) : growPlan(id)).count;
    farmTimes = sizes.find(n => n * one >= need) || sizes.at(-1);
    drawFarm();
    // What cannot start yet stands far down the list: bring it into view, the key below says what is missing.
    const list = $('farmList'), row = $('grow-' + id);
    if (list && row) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - 8;
  }
  const FARM_KEYS = { farmOrders: 'orders', farmHalls: 'halls', farmHelpers: 'helpers' };
  function markFarmKeys() { for (const [id, sheet] of Object.entries(FARM_KEYS)) { $(id).classList.toggle('open', farmOpen === sheet); $(id).setAttribute('aria-expanded', String(farmOpen === sheet)); } }
  function dismissFarm() { farmOpen = -1; markFarmKeys(); $('farmSheet').hidden = true; $('farmLand').inert = false; }
  $('farmSheet').onclick = e => { if (e.target === $('farmSheet')) dismissFarm(); };
  const farmKey = (key, sheet) => { $(key).onclick = () => { if (mainMode === 'farm') { if (farmOpen === sheet) return dismissFarm(); farmOpen = sheet; if (sheet === 'orders') { orderTab = 'rest'; refreshSwaps(); } drawFarm(); if ($('farmList')) $('farmList').scrollTop = 0; } }; };
  farmKey('farmUp', 'lv'); for (const [id, sheet] of Object.entries(FARM_KEYS)) farmKey(id, sheet);
  $('farmCollect').onclick = collectAll;
  // New plots under a finger would stop the swipe, so the scene waits until it lifts.
  $('farmWorld').addEventListener('touchstart', () => { farmHeld = true; }, { passive: true });
  for (const e of ['touchend', 'touchcancel']) $('farmWorld').addEventListener(e, () => { farmHeld = false; });

  const closeKey = () => '<button class="pill-btn" id="closeFarm" aria-label="' + _t('关闭') + '">✕</button>';
  const goKey = (id, label, ok, look = '') => `<button class="farm-go ${look}" id="${id}" ${ok ? '' : 'disabled'}>${label}</button>`;
  const farmHead = (title, tip = '', key = '') => `<div class="farm-head"><b>${title}</b>${key}${closeKey()}</div>` + (tip && `<p>${tip}</p>`);
  // An item on a plate in the colour of its rarity.
  const farmPic = id => `<span class="farm-pic" style="--tc:${D.TIERS[D.ITEMS[id].tier].color}">${itemIco(D.ITEMS[id])}</span>`;
  const farmTabs = (list, on, pre, look = '') => `<div class="farm-tabs ${look}">` + list.map(([t, name]) => `<button id="${pre}${t}" class="${t === on ? 'on' : ''}" aria-pressed="${t === on}">${name}</button>`).join('') + '</div>';
  // Says on a food whether robots look after it: now, from a later factory level, or never (nothing).
  function botTag(id) {
    const lv = botLevel(id), now = (state.farmLv || 1) >= lv;
    return !lv ? '' : now ? `<span class="bot-tag">${BOT}${_t('帮手')}</span>` : `<span class="bot-tag later" aria-label="${_t`工厂 Lv.${lv} 起帮手能种`}">${BOT}Lv.${lv}</span>`;
  }
  // What the next step brings: one line for each thing that changes.
  const gains = list => '<div class="farm-gains">' + list.map(([name, now, next]) => `<div><span>${name}</span><b>${now}</b>${next === undefined || next === now ? '' : `<i>→</i><b class="up">${next}</b>`}</div>`).join('') + '</div>';
  function farmLevelSheet() {
    const lv = state.farmLv || 1, next = F.levels[lv], to = next ? lv + 1 : undefined, at = (l, f) => l && f(l);
    const grows = l => D.rarity(l), cut = l => '-' + Math.round((1 - F.levels[l - 1].speed) * 100) + '%', none = _t('还不行');
    const bulk = l => F.bulk.upTo[l - 1] < 0 ? none : D.rarity(F.bulk.upTo[l - 1]), bots = l => l < F.helper.lv ? none : D.rarity(F.helper.upTo[l - 1]);
    const row = (name, f) => [name, f(lv), at(to, f)];
    return farmHead(_t`培育工厂 Lv.${lv}` + (next ? ` <i>→</i> Lv.${to}` : '')) + gains([row(_t('最高能种'), grows), row(_t('加工机能做，最高'), l => l < 2 ? none : D.rarity(Math.min(l + 1, 5))), row(_t('每批收成'), l => '×' + D.YIELD[l - 1]), row(_t('培育时间'), cut), row(_t('一次连种多批，最高'), bulk), row(_t('帮手能种，最高'), bots)]) +
      (next ? partChips(next) + goKey('farmUpgrade', _t('升级工厂'), canPay(next)) + '<p>' + _t('零件用「交换订单」换，探索、战斗和食材市场也有。') + '</p>' : '<p>' + _t('已经是最高等级。') + '</p>');
  }
  function hallSheet() {
    const built = state.farmHalls || 0;
    return farmHead(_t('设备扩建'), _t('加工机都在同一间加工坊，温室往下加。')) + '<div class="farm-list" id="farmList">' + F.halls.map((h, i) => {
      const grow = h.kind === 'grow', name = grow ? _t('温室') : _t('加工坊'), adds = grow ? _t`+${F.hallPlots} 块地` : _t`+${F.hallMakers} 台机器`, block = hallBlock(h);
      return `<div class="farm-card hall-card ${i < built ? 'done' : i > built ? 'later' : ''}"><i class="hall-pic ${h.kind}"></i><b>${name}<small>${adds}</small></b>` +
        (i < built ? '<small>' + _t('已建成') + '</small>' : i > built ? `<small>${_t`工厂 Lv.${h.lv}`}</small>` : partChips(h) + goKey('buildHall', block || _t('开工扩建'), !block && canPay(h))) + '</div>';
    }).join('') + '</div>';
  }
  function helperSheet() {
    const have = state.farmHelpers || 0, next = F.helper.hire[have], lv = state.farmLv || 1, locked = lv < F.helper.lv;
    return farmHead(_t`帮手 ${have}/${F.helper.hire.length}`, _t('点一块正在生长的地，交给帮手照看。')) +
      '<div class="bot-steps" role="list" aria-label="' + _t('帮手能种的最高稀有度') + '">' + F.helper.upTo.map((t, i) => i + 1 < F.helper.lv ? '' : `<div role="listitem" class="${i + 1 === lv ? 'now' : i + 1 < lv ? 'past' : ''}"><small>${_t`工厂 Lv.${i + 1}`}</small>${D.rarity(t)}</div>`).join('') + '</div>' +
      gains([[_t('正在照看'), _t`${autoPlots()}/${have * F.helper.plots} 块地`], [_t('先种什么'), _t('餐厅订单，再种你交代的')], [_t('种几批'), _t('订单 1 批，其余照你上次')], [_t('种不了时'), _t('先减批数，一批也不够就停')], [_t('III 级以上'), _t('要留 1 份样本')], [_t('离线时'), _t`再干 ${D.AWAY.maxHours} 小时`]].map(([a, b]) => [D.rarityText(a), b])) +
      (next ? partChips(next) + goKey('hireHelper', locked ? _t`工厂 Lv.${F.helper.lv} 解锁` : _t('请一位帮手'), !locked && canPay(next)) : '');
  }
  const NEW = ' <i class="new-tag">' + _t('新') + '</i>';
  const ORDER_SORTS = [['need', _t('缺得最多')], ['dish', _t('按菜品')], ['tier', _t('按稀有度')]];
  const byNeed = (a, b) => !orderLeft(a) - !orderLeft(b) || orderLeft(b) - orderLeft(a);
  // The diner's order as groups of materials: one group, or one per dish. A material several dishes share stands under each of them.
  function orderGroups() {
    const ids = Object.keys(state.farmOrder.need).sort(byNeed);
    if (orderSort === 'tier') return [{ ids: ids.sort((a, b) => !orderLeft(a) - !orderLeft(b) || D.ITEMS[b].tier - D.ITEMS[a].tier || byNeed(a, b)) }];
    if (orderSort !== 'dish') return [{ ids }];
    const missing = g => g.ids.reduce((n, id) => n + orderLeft(id), 0);
    const groups = getActiveMenuDishes().map(d => ({ name: d.name, ids: ids.filter(id => d.materials?.[id] > 0) })).filter(g => g.ids.length).sort((a, b) => missing(b) - missing(a));
    // A dish may have left the menu since the order came.
    const rest = ids.filter(id => !groups.some(g => g.ids.includes(id)));
    return rest.length ? [...groups, { name: _t('已不在菜单上'), ids: rest }] : groups;
  }
  function orderSheet() {
    const tabs = [['rest', _t('餐厅订单')], ['swap', _t('交换订单')]], o = state.farmOrder;
    let body, bar = '';
    if (orderTab === 'rest') {
      body = `<div class="order-clock"><span>${_t('厨房缺的材料，收好会自动送去')}</span><span>${_t('换新单')} <b id="orderClock">${formatMMSS(getMarketTimeLeft().leftSec)}</b></span></div>` +
        (o ? orderGroups().map((g, k, all) => (g.name ? `<b class="order-dish">${g.name}</b>` : '') + g.ids.map(id => {
          const left = orderLeft(id), way = onTheWay(id), it = D.ITEMS[id], shared = all.filter(x => x.ids.includes(id)).length;
          return `<div class="farm-card order-row ${left ? '' : 'done'}">${farmPic(id)}<b>${D.rarity(it.tier)} ${it.name}</b><span>${o.got[id] || 0}/${o.need[id]}</span><small>${
            !left ? _t('已送达') : way ? _t`正在做 ${way} 份` : D.growPlan(id) ? _t`仓库 ${state.vault[id] || 0}` : _t('不能培育，靠探索、市场或交换')}${shared > 1 ? ' · ' + _t`${shared} 道菜共用` : ''}</small>` +
            (left && D.growPlan(id) ? `<button class="pill-btn" id="order-${k}-${id}">${_t('去培育')}</button>` : '') + '</div>';
        }).join('')).join('') : '<p class="farm-found">' + _t('现在没有订单，厨房材料够用。') + '</p>');
    } else {
      const have = feedStock(), crop = feedCrop(), list = state.swaps?.list || [], all = swapsPayable(), leaf = itemIco(D.ITEMS[F.scrap]);
      bar = `<div class="swap-all"><span>${leaf}${_t`养料 ${D.money(have)}`}</span>` + goKey('swapAll', all.length ? _t`一键全换 ${all.length} 张` + `<small>${_t`养料 ${D.money(all.reduce((n, x) => n + x.feed, 0))}`}</small>` : _t('一键全换'), all.length) + '</div>';
      body = list.map((x, i) => {
        const short = !x.done && have < x.feed, ask = short && crop;
        const goods = Object.entries(x.get).map(([id, n]) => `<div class="swap-good">${itemIco(D.ITEMS[id])}<b>${D.ITEMS[id].name}${!x.done && !state.discoveredItems.includes(id) ? NEW : ''}</b><em>×${n}</em><small class="swap-use">${x.done ? '' : partNote(id)}</small></div>`).join('');
        const price = `<small>${leaf}${x.done || !short ? x.feed : have + '/' + x.feed}</small>`;
        return `<div class="farm-card swap-card ${x.done ? 'done' : ''}"><div class="swap-goods">${goods}</div><div class="swap-keys">` +
          (x.done ? `<small class="swap-done">${_t('已交换，明天补新单')}</small>` :
            goKey((ask ? 'ask-' : 'swap-') + i, (ask ? _t('去种') + ' ›' : _t('交换')) + price, !short || ask, ask ? 'short' : '') + goKey('reroll-' + i, _t('换一张'), true, 'plain')) + '</div></div>';
      }).join('');
    }
    return farmHead(_t('订单需求')) + farmTabs(tabs, orderTab, 'orderTab-') + (orderTab === 'rest' && o ? farmTabs(ORDER_SORTS, orderSort, 'orderSort-', 'farm-sizes') : '') + bar +
      `<div class="farm-list" id="farmList">${body}</div>`;
  }

  // Where things stand, in % of the visible view: [left, top]. A hall adds one strip of floor (art/hall.webp) at the cut line (styles.css: --cut, --strip).
  const FRONT = 79, STRIP = 36.46, ROW = STRIP / 2, LEFT = 24, RIGHT = 76;
  // Two straight rows of stations with a free path between them, one row every half strip. A hall goes on in the same rhythm.
  const pairs = tops => tops.flatMap(t => [[LEFT, t], [RIGHT, t]]), SPOTS = pairs([FRONT - 2 * ROW, FRONT - ROW, FRONT]), HALL_SPOTS = pairs([ROW, 2 * ROW]);
  // All machines stand in one workshop, the first strip after the front plots. More machines go into the same room, greenhouses below it.
  const MACHINES = [4, 6, 5, 6], MAKER_SPOTS = n => pairs(n > 2 ? [ROW, 2 * ROW] : [1.5 * ROW]).map(([l, t]) => [l < 50 ? l + 5 : l - 5, t]);
  const strips = () => builtHalls('grow') + Math.min(1, builtHalls('make'));
  const hallTop = kind => kind === 'make' ? builtHalls('make') ? [FRONT] : [] : Array.from({ length: builtHalls('grow') }, (_, b) => FRONT + (b + Math.min(1, builtHalls('make'))) * STRIP);
  const farmSpots = () => [...SPOTS, ...hallTop('grow').flatMap(y => HALL_SPOTS.map(([l, t]) => [l, y + t]))];
  const at = ([l, t]) => `left:${l}%;top:${t.toFixed(2)}cqh`;
  const furnCell = c => `background-position:${c % 5 * 25}% ${Math.floor(c / 5) / 3 * 100}%`;
  let botsShown = '';
  function drawFarm() {
    const plots = farmPlots(), makers = farmMakers(), i = farmOpen, now = Date.now(), halls = strips();
    paintStock();
    $('farmUp').textContent = 'Lv.' + (state.farmLv || 1) + (F.levels[state.farmLv || 1] ? ' ⬆' : '');
    $('farmLand').style.setProperty?.('--halls', halls);
    const ripe = ripeCount();
    $('farmCollect').disabled = !ripe; $('collectBadge').hidden = !ripe; $('collectBadge').textContent = ripe;
    $('farmHint').textContent = [...plots, ...makers].some(q => q.end && q.end <= now) ? _t('点成熟的作物或鱼池收获') :
      plots.some(q => !q.end) ? _t('点空闲地块播种或投喂') : plots.length < F.plots ? _t('采集废电线，修复下一块地') : _t('都在生长，离线也会继续');
    const beds = farmSpots().map((spot, j) => {
      const q = plots[j], ready = q?.end && q.end <= now, cell = growthCell(q), def = q && D.ITEMS[q.id];
      const label = q ? BEDS[D.growPlan(q.id).bed].label + (q.end ? ' ' + def.name : '') : _t('废墟'), why = botWhy(q);
      const status = q ? (q.auto ? BOT : '') + (q.end ? itemIco(def) + ' ' : '') + farmTime(q) : j === plots.length ? _t('修复') + ' ' + itemIco(D.ITEMS.scrap_wire) + farmCost(j) : '';
      const icon = cell > 8 ? `<span class="plot-art tank" style="background-position:${(cell - 9) * 50}% 0"></span>` :
        `<span class="plot-art" style="background-position:${cell % 3 * 50}% ${Math.floor(cell / 3) * 50}%"></span>`;
      const drawn = q && (q.id === 'blue_corn' || q.id === 'neon_eel' || cell > 2 && cell < 6), bears = q?.end && !drawn && (ready || cell > 8);
      return `<div class="farm-spot ${j > plots.length ? 'buried' : ''}" style="${at(spot)}"><button id="plot${j}" aria-label="${label} ${status.replace(/<[^>]*>/g, '')}${why && ' · ' + why}" class="plot ${q ? '' : 'rubble'} ${ready ? 'ripe' : q && !q.end ? 'fallow' : ''}">
        ${icon}${bears ? `<span class="bears" aria-hidden="true">${`<i>${itemIco(def)}</i>`.repeat(ready ? 3 : 1)}</span>` : ''}${q?.end && (cell > 8 || q.id === 'neon_eel') ? '<i class="bubbles"></i>' : ''}
        <small id="batch${j}" data-cell="${cell}" data-item="${q?.id || ''}" data-ripe="${ready ? 1 : 0}" data-why="${why}">${status}</small>${why && `<span class="bot-why" aria-hidden="true">${why}</span>`}</button></div>`;
    }), shop = hallTop('make').flatMap(y => MAKER_SPOTS(makers.length).map(([l, t], j) => {
      const m = makers[j], ready = m.end && m.end <= now, status = m.end ? itemIco(D.ITEMS[m.id]) + ' ' + farmTime(m) : '+ ' + _t('待加工');
      return `<div class="farm-spot maker" style="${at([l, y + t])}"><button id="make${j}" aria-label="${_t('加工机')} ${status.replace(/<[^>]*>/g, '')}" class="plot ${ready ? 'ripe' : m.end ? 'busy' : 'fallow'}">
        <span class="maker-art" style="${furnCell(MACHINES[j % MACHINES.length])}"></span>${m.end ? `<span class="puff" aria-hidden="true">${ready ? itemIco(D.ITEMS[m.id]) : '💨'}</span>` : ''}
        <small id="mbatch${j}" data-ripe="${ready ? 1 : 0}">${status}</small></button></div>`;
    }));
    // What was built last comes last: the four last ones pop up.
    $('farmPlots').innerHTML = (F.halls[(state.farmHalls || 0) - 1]?.kind === 'make' ? [...beds, ...shop] : [...shop, ...beds]).join('');
    // Robots walk by a CSS animation. Drawing them anew would throw them back to where it starts, so they stay until there are more of them or more floor.
    const bots = Math.max(1, state.farmHelpers || 0) + ' ' + halls;
    if (bots !== botsShown) {
      botsShown = bots;
      $('farmBots').innerHTML = Array.from({ length: Math.max(1, state.farmHelpers || 0) }, (_, b) =>
        `<div class="farm-bot" style="top:${(42 + b % (halls + 1) * STRIP + Math.floor(b / (halls + 1)) * 18).toFixed(1)}cqh;animation-delay:${-b * 5}s"><span class="game-sprite advfoe" style="--pos:0 100%"></span></div>`).join('');
    }
    for (let j = 0; j < plotTotal(); j++) $('plot' + j).onclick = () => { openPlot(j); };
    makers.forEach((_, j) => { $('make' + j).onclick = () => { openMaker(j); }; });
    if (i === -1) return dismissFarm();
    markFarmKeys();
    $('farmSheet').hidden = false;
    $('farmLand').inert = true;
    drawFarmSheet();
  }
  function drawFarmSheet() {
    const i = farmOpen, panel = $('farmActions'), scroll = $('farmList')?.scrollTop || 0, along = $('slotStrip')?.scrollLeft || 0, on = (id, f) => { if ($(id)) $(id).onclick = f; };
    const show = (html, look = '') => { panel.className = look; panel.innerHTML = html; if ($('farmList')) $('farmList').scrollTop = scroll; if ($('slotStrip')) $('slotStrip').scrollLeft = along; $('closeFarm').onclick = dismissFarm; };
    if (i === 'lv') { show(farmLevelSheet()); on('farmUpgrade', upgradeFarm); return; }
    if (i === 'halls') { show(hallSheet()); on('buildHall', buildHall); return; }
    if (i === 'helpers') { show(helperSheet()); on('hireHelper', hireHelper); return; }
    if (i === 'orders') {
      show(orderSheet());
      if (orderTab === 'swap' && state.swaps.seen !== swapDay()) { state.swaps.seen = swapDay(); saveState(); }      // seen today: no red dot until tomorrow
      for (const t of ['rest', 'swap']) $('orderTab-' + t).onclick = () => { orderTab = t; drawFarm(); $('farmList').scrollTop = 0; };
      if (orderTab === 'rest') {
        if (state.farmOrder) orderGroups().forEach((g, k) => { for (const id of g.ids) on(`order-${k}-${id}`, () => startOrder(id, orderLeft(id))); });
        for (const [t] of ORDER_SORTS) on('orderSort-' + t, () => { orderSort = t; drawFarm(); $('farmList').scrollTop = 0; });
      } else { on('swapAll', swapAll); state.swaps.list.forEach((x, k) => {
        on('swap-' + k, () => doSwap(k)); on('reroll-' + k, () => changeSwap(k));
        on('ask-' + k, () => { const crop = feedCrop(); if (crop) startOrder(crop, x.feed - feedStock()); });
      }); }
      return;
    }
    const making = typeof i === 'string', slot = making ? Number(i.slice(1)) : i, p = (making ? farmMakers() : farmPlots())[slot], stock = state.vault;
    if (p?.end) {
      if (p.end <= Date.now()) return dismissFarm();
      const lv = making ? 0 : botLevel(p.id), hired = state.farmHelpers || 0, can = !making && robotGrows(p.id) && hired;
      show(farmHead(farmPic(p.id) + `<span>${D.ITEMS[p.id].name} ×${batchCount(p)}<small>${farmTime(p)}</small></span>`, cropKitchenNote(p.id)) +
        (can ? goKey('robotKey', BOT + (p.auto ? _t('收回这块地，自己种') : _t`交给帮手（${autoPlots()}/${hired * F.helper.plots}）`), true, 'set') :
          making ? '' : `<div class="bot-line">${BOT}${!lv ? _t('这一种帮手不会种') : (state.farmLv || 1) >= lv ? _t('请了帮手，就能交给他') : _t`工厂 Lv.${lv} 起可以交给帮手`}</div>`) +
        goKey('stopBatch', making ? _t('取消加工') : _t('取消培育'), true, 'plain'));
      on('robotKey', () => setRobot(slot, !p.auto)); on('stopBatch', () => stopBatch(slot, making));
      return;
    }
    const dish = pickedDish();
    if (!dish) farmDish = '';
    const dishNote = id => `<small class="farm-kitchen ${dishShort(dish, id) ? 'wanted' : ''}">${_t`这道菜要 ${dish.materials[id]} · 仓库 ${stock[id] || 0}`}</small>`;
    const cost = p ? 0 : farmCost(slot), list = farmChoices(farmTab, making), poor = (stock.scrap_wire || 0) < cost;
    // Tapping a row only picks it. The key under the list starts the batch, or says why it cannot (an order may pick a blocked one).
    if (!list.some(x => x.id === farmPick)) farmPick = '';
    const picked = farmPick && (making ? makePlan(farmPick) : growPlan(farmPick)), sizes = farmPick ? bulkSizes(farmPick) : [1];
    if (!sizes.includes(farmTimes)) farmTimes = 1;
    const bulkFrom = farmPick && !picked.quick && sizes.length < 2 && F.bulk.upTo.findIndex(t => t >= D.ITEMS[farmPick].tier) + 1;
    // Several empty plots at once: farmSlots is the wish, slots what samples and feed allow. The time stays that of one plot.
    // The same for machines: several empty ones may start on one recipe.
    const empty = making ? freeMakers(slot).length : freeSlots(slot).length, room = !making && farmPick ? growSlots(farmPick, farmTimes, empty) : null;
    const most = room ? room.fits : making && farmPick ? makeFits(farmPick, empty, farmTimes) : empty, slots = Math.max(1, Math.min(farmSlots, most)), total = room && growSlots(farmPick, farmTimes, slots);
    const short = farmPick && (making ? makeBlock(farmPick, farmTimes) : total.block);
    const choice = row => {
      // The picked row says what all its batches take together, in every plot or machine.
      const { id, fresh, rank, lack } = row, { block, seed, parents, feed } = id === farmPick && total?.fits ? total : row, times = making && id === farmPick ? slots * farmTimes : 1;
      const it = D.ITEMS[id], plan = making ? makePlan(id) : growPlan(id);
      const uses = making ? Object.entries(plan.needs).map(([k, n]) => `<span class="${(stock[k] || 0) < n * times ? 'lack' : ''}">${itemIco(D.ITEMS[k])}${D.ITEMS[k].name} ${stock[k] || 0}/${n * times}</span>`).join(' · ') + (plan.lv > (state.farmLv || 1) ? ' · ' + block : '') :
        block && block + (LACK_TIPS[lack] ? ' · ' + LACK_TIPS[lack] : '') || [seed ? _t`样本 ×${seed}` : '', Object.keys(parents).length ? _t('引种：') + itemList(parents) : '', plan.feed ? _t('养料：') + itemList(feed) : _t('不用养料')].filter(Boolean).join(' · ');
      return `<button class="batch-choice ${id === farmPick ? 'picked' : ''}" id="grow-${id}" aria-pressed="${id === farmPick}" ${poor || block ? 'disabled' : ''}>${farmPic(id)}
        <span class="crop-name">${D.rarity(it.tier)} ${it.name} ×${plan.count}${fresh ? NEW : ''}</span><span class="crop-side"><b>${mins(growMs(plan))}</b>${making ? '' : botTag(id)}</span>
        ${dish ? dishNote(id) : `<small class="farm-kitchen ${rank > 2 ? 'wanted' : ''}">${cropKitchenNote(id)}</small>`}<small class="farm-uses ${block ? 'lack' : ''}">${D.rarityText(uses)}</small></button>`;
    };
    const all = making ? makeIds() : growIds(), kinds = all.filter(id => !D.ITEMS[id].curio), limit = most && most < empty ? making ? _t`材料只够 ${most} 台` : slotsShort(farmPick, room) : '';
    const heading = t => `<b class="order-dish">${t}</b>`;
    const rows = list.map((x, k) => (farmSort || x.group === list[k - 1]?.group ? '' : heading((x.block ? making ? _t('还不能做') : _t('还不能种') : making ? _t('现在能做') : _t('现在能种')) + ' · ' + FARM_GROUPS[x.group])) + choice(x)).join('');
    // What the picked dish needs besides: say where it comes from.
    const others = dish && farmTab === 'need' && !farmShow && (making || !farmBotOnly) ? Object.keys(dish.materials).filter(id => !all.includes(id)) : [];
    const rest = others.length ? heading(_t('这里没有的食材')) + others.map(id => `<div class="farm-card farm-other">${farmPic(id)}<b>${D.rarity(D.ITEMS[id].tier)} ${D.ITEMS[id].name}</b>${dishNote(id)}<small>${D.growPlan(id) ? _t('去地里种') : D.ITEMS[id].curio ? _t('找到原版后，在加工坊复制') : _t('靠探索、市场或交换')}</small></div>`).join('') : '';
    const finds = `<div class="filter-bar farm-find">${PICK.key({ list: farmDishes(), value: farmDish, name: _t('按菜谱找食材'), attr: 'id="farmDishKey"' })}${PICK.key({ list: FARM_SORTS, value: farmSort, name: _t('排序'), attr: 'id="farmSortKey"' })}${
      PICK.key({ list: [['', _t('全部')], ['ready', making ? _t('现在能做') : _t('现在能种')], ['short', _t('正缺的')], ['new', _t('新食材')]], value: farmShow, name: _t('显示范围'), attr: 'id="farmShowKey"' })}</div>`;
    const botKey = making ? '' : `<button class="bot-only ${farmBotOnly ? 'on' : ''}" id="farmBotOnly" aria-pressed="${farmBotOnly}">${BOT}${_t('帮手能种')}</button>`;
    show(farmHead(making ? _t('选择加工项目') : cost ? _t('修复并开工') + ` <span class="${poor ? 'short' : ''}">${itemIco(D.ITEMS.scrap_wire)}×${cost}</span>` : _t('选择生产项目'),
      poor ? _t('用「交换订单」换废电线，或去探索采集。') : making ? D.rarityText(_t('做出 1 份 IV 级以上的食材，就能拿去地里种。')) : _t('收获后直接进仓库，供厨师做菜。'), botKey) + farmTabs(FARM_TABS, farmTab, 'farmTab-') + finds +
      '<div class="farm-list" id="farmList">' + (rows + rest || '<p class="farm-found">' + (dish || farmShow ? _t('没有符合条件的食材。换个分类，或把筛选改回「全部」。') : farmBotOnly && !making ? _t('这一类没有帮手能种的食材。') : _t('菜谱里没有能培育的食材。去实验台研发新菜，或看其他分类。')) + '</p>') +
      (making && (state.farmLv || 1) >= F.curio.lv ? '<p class="farm-found">' + _t('找到过的奇珍食材，可以在这里复制，复制品能下锅。') + '</p>' : '') +
      '<p class="farm-found">' + _t`图鉴已收录 ${kinds.filter(id => state.discoveredItems.includes(id)).length}/${kinds.length} 种` + '</p></div><div class="farm-dock">' +
      (empty > 1 ? `<p class="slot-note">${making ? _t`一起开几台机器（共 ${empty} 台）` : _t`一起种几个空槽（共 ${empty} 个）`}${limit && ` <b>${limit}</b>`}</p><div class="slot-row"><div class="farm-tabs slot-strip" id="slotStrip">` +
        Array.from({ length: empty }, (_, k) => k + 1).map(n => `<button id="slots-${n}" class="${n === slots ? 'on' : ''}" aria-pressed="${n === slots}" aria-label="${making ? _t`${n} 台` : _t`${n} 槽`}" ${n > Math.max(1, most) ? 'disabled' : ''}>${n}</button>`).join('') + '</div>' +
        (empty > 5 ? `<div class="farm-tabs"><button id="slotsMost" class="${slots === most ? 'on' : ''}" ${most > 1 ? '' : 'disabled'}>${_t`最多 ${Math.max(1, most)}`}</button></div>` : '') + '</div>' : '') +
      (sizes.length > 1 ? farmTabs(sizes.map(n => [n, making ? slots > 1 ? _t`每台 ${n} 批` : _t`连做 ${n} 批` : slots > 1 ? _t`每槽 ${n} 批` : _t`连种 ${n} 批`]), farmTimes, 'size-', 'farm-sizes') : bulkFrom ? '<p class="farm-found">' + (making ? _t`工厂 Lv.${bulkFrom} 起，${D.rarity(D.ITEMS[farmPick].tier)}可以一次连做多批` : _t`工厂 Lv.${bulkFrom} 起，${D.rarity(D.ITEMS[farmPick].tier)}可以一次连种多批`) + '</p>' : '') +
      goKey('farmGo', !picked ? _t('先选一个项目') : short || (making ? _t('加工') + (slots > 1 ? ' ' + _t`${slots} 台` : '') : BEDS[picked.bed].action + (slots > 1 ? ' ' + _t`${slots} 槽` : '')) + ' · ' + D.ITEMS[farmPick].name + ' ×' + picked.count * farmTimes * slots + ' · ' + mins(growMs(picked) * farmTimes), picked && !short) + '</div>', 'pick');
    for (const [t] of FARM_TABS) $('farmTab-' + t).onclick = () => { farmTab = t; farmPick = ''; drawFarm(); $('farmList').scrollTop = 0; };
    const refind = f => e => { f(e.target.value); drawFarm(); $('farmList').scrollTop = 0; };
    $('farmDishKey').onchange = refind(v => { farmDish = v; if (v) farmTab = 'need'; });
    $('farmSortKey').onchange = refind(v => { farmSort = v; });
    $('farmShowKey').onchange = refind(v => { farmShow = v; });
    on('farmBotOnly', () => { farmBotOnly = !farmBotOnly; drawFarm(); $('farmList').scrollTop = 0; });
    for (const { id } of list) $('grow-' + id).onclick = () => { if (farmOpen === i) { farmPick = id; drawFarm(); } };
    if (empty > 1) for (let n = 1; n <= empty; n++) $('slots-' + n).onclick = () => { farmSlots = n; drawFarm(); };
    if (empty > 5) $('slotsMost').onclick = () => { farmSlots = most; drawFarm(); $('slotStrip').scrollLeft = $('slots-' + most).offsetLeft; };
    if (sizes.length > 1) for (const n of sizes) $('size-' + n).onclick = () => { farmTimes = n; drawFarm(); };
    $('farmGo').onclick = () => { if (farmOpen === i && farmPick) making ? workMaker(slot, farmPick, slots, farmTimes) : workPlot(slot, farmPick, farmTimes, slots); };
  }

  // The lowest row picks the scene. The row above it belongs to the scene.
  const SCENE_BARS = { restBar: ['rest'], exploreBar: ['hub', 'map', 'ar'], farmBar: ['farm'], codexBar: ['codex'] };
  // The feature a scene, a window or one of its pages belongs to (FEATURES). A closed one cannot be entered from anywhere.
  const MODE_FEAT = { farm: 'farm', hub: 'trip', map: 'trip', ar: 'trip', codex: 'trip' };
  const PAGE_FEAT = { menu: 'kitchen', kitchen: 'kitchen', trip: 'trip', skills: 'trip', explore: 'trip', bag: 'trip', daily: 'trip', 'rest:hire': 'staff', 'rest:crew': 'staff', 'menu:lab': 'lab', 'kitchen:tools': 'lab' };
  const pageFeat = (win, page) => PAGE_FEAT[win + ':' + page] && !featureOpen(PAGE_FEAT[win + ':' + page]) ? PAGE_FEAT[win + ':' + page] : PAGE_FEAT[win];
  const pageShut = (win, page = '') => { const f = pageFeat(win, page); return !!f && !featureOpen(f); };
  function setMainMode(m) {
    if (MODE_FEAT[m] && featureShut(MODE_FEAT[m])) return;
    logClose();
    if (m !== 'rest' && visitScene) window.RIFT_SOCIAL?.leave();
    mainMode = m; lockDock();
    if (activeTarget?.paused) paintPause();
    if (farmClock != null) { clearInterval(farmClock); farmClock = null; }
    $('farmView').style.display = m === 'farm' ? 'flex' : 'none';
    if (m === 'farm') { farmOpen = -1; refreshSwaps(); drawFarm(); farmClock = setInterval(tickFarm, 1000); }
    $('restaurantView').style.display = m === 'rest' || wide ? 'flex' : 'none';
    restRenderer?.active?.(m === 'rest' || wide);
    $('arView').style.display = m === 'ar' ? 'flex' : 'none';
    $('btnModeRest').classList.toggle('active', m === 'rest');
    const field = m === 'hub' || m === 'map';
    $('btnFarm').classList.toggle('active', m === 'farm');
    $('btnModeMap').classList.toggle('active', field || m === 'ar');
    $('advView').style.display = field ? 'flex' : 'none';
    if (field) adventure.open(m === 'hub'); else adventure.close();
    if (m === 'hub') pageTop($('missions'));
    $('btnCodex').classList.toggle('active', m === 'codex');
    $('codexView').style.display = m === 'codex' ? 'flex' : 'none';
    if (m === 'codex') openCodex(Object.keys(CODEX)[0]);
    for (const [id, scenes] of Object.entries(SCENE_BARS)) $(id).hidden = !scenes.includes(m);
    if (m === 'ar') {
      const dock = $('cruiseDock');
      if (dock) {
        dock.hidden = !!state.cruiseActive;
        updateHUD();
      }
      if ($('btnReturnCruise')) $('btnReturnCruise').hidden = !state.cruiseActive;
      setScanPadVisible(!!state.cruiseActive && mode !== 'capture');
      if (state.cruiseActive) {
        if (mode === 'ambush') showAmbush();
        startCamera();
        refreshPreview();
        updateLensHud();
        if (mode === 'holes') { lockedHoleId=null; mountRiftHoles(); renderRiftHolesLoop(); }
      } else {
        stopCamera();
        updateLensHud();
      }
    }
    else { stopCamera(); updateLensHud(); }
    fillRight();
  }

  // ---- Two columns: a computer with a wide window (styles.css, html.wide) ----
  // The diner stays open on the left. Everything else is on the right, and with the diner in front that side shows its running.
  function fillRight() {
    if (wide) queueMicrotask(() => { if (wide && mainMode === 'rest' && !openWindow) openDrawer('rest'); });
  }
  const WIDE = window.matchMedia?.('(min-width: 1100px) and (min-height: 560px)');
  // The keys at the foot lie over the right column and the furniture list under the left one: the page is told their heights.
  if (window.ResizeObserver) {
    const dock = $('bottomDock'), bar = $('guideBar'), build = $('buildPanel'), root = document.documentElement;
    const sizes = new ResizeObserver(() => {
      root.style.setProperty('--foot', dock.offsetHeight + 'px');
      root.style.setProperty('--dock', dock.offsetHeight + bar.offsetHeight + 'px');
      root.style.setProperty('--build', build.offsetHeight + 'px');
      root.style.setProperty('--col', Math.min(430, $('app').offsetWidth / 2) + 'px');
    });
    for (const el of [dock, bar, build, $('app')]) sizes.observe(el, { box: 'border-box' });
  }
  function seatColumns() {
    const on = !!(window.RIFT_DESKTOP && WIDE?.matches);
    if (on === wide) return;
    wide = on;
    document.documentElement.classList.toggle('wide', wide);
    if (!wide && openWindow === 'rest') closeDrawer(false);
    $('restaurantView').style.display = dinerSeen() ? 'flex' : 'none';
    restRenderer?.active?.(dinerSeen());
    markWindow(openWindow);
    fillRight();
  }

  // One key per window: it opens, switches and, pressed again, closes. pages: [tab, pane, draw]
  const WINDOWS = {
    rest: { key: 'btnRest', title: _t('运作经营'), box: 'tabRest', pages: [['upg', 'restUpgPane', () => renderRestaurantUpgrades()], ['hire', 'restHirePane', () => renderHirePane()], ['crew', 'restCrewPane', () => renderCrewPane()]] },
    menu: { key: 'btnMenu', title: _t('菜单设计'), box: 'tabMenu', pages: [['price', 'restMenuPane', () => { menuKept.clear(); renderRestaurantMenu(); }], ['lab', 'labRoot', () => renderLab()]] },
    kitchen: { key: 'btnKitchen', title: _t('后厨管理'), box: 'tabKitchen', pages: [['tools', 'utensilList', () => renderTools()], ['market', 'restMarketPane', () => renderMaterialMarket()], ['stock', 'restStockPane', () => renderStock()]] },
    trip: { key: 'btnTrip', title: _t('装备属性'), box: 'tabTrip', pages: [['stats', 'tripStatsPane', p => adventure.renderEquip(p, 'stats')], ['gear', 'tripGearPane', p => adventure.renderEquip(p, 'gear')], ['store', 'tripStorePane', p => adventure.renderEquip(p, 'store')], ['make', 'tripMakePane', p => adventure.renderEquip(p, 'make')]] },
    skills: { key: 'btnCamp', title: _t('技能配置'), box: 'tabSkills', pages: [['tree', 'skillTreePane', p => adventure.renderSkillTree(p, 'tree')], ['slots', 'skillSlotsPane', p => adventure.renderSkillTree(p, 'slots')]] },
    explore: { key: 'btnProbTable', title: _t('📜 探索执照'), box: 'tabExplore', draw: () => renderExploreLicense() },
    bag: { key: 'btnBag', title: _t('收纳'), box: 'tabBag', draw: () => renderBag() },
    daily: { key: 'btnDaily', title: _t('每日'), box: 'tabDaily', draw: () => renderDaily() }
  };
  function markWindow(win) {
    openWindow = win; if (win) logClose();
    $('app').classList.toggle('has-window', windowUp());
    for (const [id, { key }] of Object.entries(WINDOWS)) { $(key).classList.toggle('open', id === win); $(key).setAttribute('aria-expanded', String(id === win)); }
  }
  // Draws the open window at its current tab.
  function drawWindow() {
    const w = WINDOWS[openWindow];
    if (!w) return;
    if (!onPage('menu', 'lab')) stopHeating();
    if (!onPage('menu', 'price')) closeDishPic();
    if (!w.pages) return w.draw();
    const now = pageOf[openWindow];
    document.querySelectorAll('[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === openWindow + ':' + now));
    for (const [page, pane, draw] of w.pages) { $(pane).style.display = page === now ? '' : 'none'; $(pane).classList.toggle('off', page !== now); if (page === now) draw($(pane)); }
    if (now !== 'lab') pageTop($(w.box), now);       // the lab has steps of its own
  }
  // Going to a page starts it afresh: no result card, picking list, search or question left from last time. The dish in the
  // making stays in state.labDraft, because food already cooked is not given back.
  function goPage(win, page) {
    pageOf[win] = page;
    if (page === 'lab') { Object.assign(lab, { view: 'pot', last: null, look: null }); for (const key in labFilter) labFilter[key] = ''; }
    if (page === 'stock') freshStock();
    if (page === 'price') { dropAsk = ''; $('menuBoard').querySelector('input').value = $('menuBoard').querySelector('.drop-key').value = ''; }
  }
  function showPage(win, page) { if (pageShut(win, page)) { toast(featureNeed(pageFeat(win, page))); return; } goPage(win, page); if (openWindow === win) drawWindow(); }
  // A window always opens at its first tab and at the top, unless the caller names the tab.
  function openDrawer(win = 'bag', page = '') {
    if (adventure?.busy?.() && !activeTarget?.prep && (win === 'skills' || win === 'trip')) { toast(_t('先打完这一场')); return; }
    const { box, pages } = WINDOWS[win];
    if (pageShut(win, page)) { toast(featureNeed(pageFeat(win, page))); return; }
    if (pages) goPage(win, page || pages.find(([id]) => !pageShut(win, id))[0]);
    if (win === 'skills') adventure?.forgetTree?.();
    if (win === 'kitchen') Object.assign(orderView, { on: false, cat: 'menu' });
    $('drawer').classList.add('open');
    markWindow(win);
    if (mainMode === 'ar') {
      stopCamera(); cancelAnimationFrame(holeRaf);
      updateLensHud();
    }
    $('drawerTitle').textContent = WINDOWS[win].title;
    for (const [id, { box }] of Object.entries(WINDOWS)) { $(box).style.display = id === win ? 'block' : 'none'; $(box).classList.toggle('on', id === win); }
    drawWindow();
    pageTop($(box));
    for (const list of $(box).querySelectorAll('*')) if (list.scrollTop) list.scrollTop = 0;   // the lists inside, such as the dishes
  }
  function closeDrawer(resume = true) {
    stopHeating();
    closeDishPic();
    $('drawer').classList.remove('open');
    markWindow(null);
    if (activeTarget?.paused) paintPause();
    if (resume && mainMode === 'ar') {
      if (!camActive) startCamera();
      updateLensHud();
      if (mode === 'holes') renderRiftHolesLoop();
    }
    fillRight();
  }
  $('scan4').onclick = () => specialScan(4);
  $('scan5').onclick = () => specialScan(5);
  $('mainScanPad').onclick = () => runScan();
  window.BistroAudio.tapPad($('mainScanPad'), () => runScan());
  $('btnModeRest').onclick = () => { closeDrawer(false); setMainMode('rest'); };
  // A paused attack of a cruise waits in the cruise, every other fight on the map.
  $('btnModeMap').onclick = () => { closeDrawer(false); setMainMode(mode === 'capture' && activeTarget?.prep && !activeTarget.finish ? 'ar' : 'hub'); };
  if ($('btnDepartCruise')) $('btnDepartCruise').onclick = () => {
    state.cruiseActive = true; radarScans = 0;
    questTrip();
    saveState(); updateHUD();
    setMainMode('ar');
    cue('upgrade');
    toast(radarOn() ? _t('餐车出发了！扫描附近，挑一道回音开过去') : _t('已出发巡航！扫描裂隙，找到金色的宝箱'));
  };
  const isSupply = it => boxDef(it.id)?.kind === 'sup';
  function finishReturnCruise() {
    // Supplies are for the field and cannot be teleported, so they wait in the box for the next cruise.
    const waiting = state.staging.filter(isSupply);
    for (const b of state.boxes) b.splice(0, b.length, ...b.filter(isSupply));
    state.staging = [];
    for (const st of waiting) addLoot(st.id, st.count || 1);
    if ($('cruiseReturnDock')) $('cruiseReturnDock').hidden = true;
    // Whatever was going on out there ends with the cruise: an attack, a capture, a card.
    state.cruiseActive = false;
    state.ambush = null;
    questTrip();
    restoreExploration();
    saveState(); updateHUD();
    setMainMode('rest');
    toast(_t('已返航回餐厅，未传送的收纳箱物资已清空。'));
  }
  if ($('btnReturnCruise')) $('btnReturnCruise').onclick = () => {
    if (adventure.busy()) { toast(_t('先打完这一场')); return; }
    const count = [...activeItems(), ...state.staging].filter(it => !isSupply(it)).reduce((sum, it) => sum + (it.count || 1), 0);
    if (!count) return finishReturnCruise();
    if ($('cruiseReturnMsg')) $('cruiseReturnMsg').textContent = _t`收纳箱还有 ${count} 件没传送，直接返航会全部清空！`;
    if ($('cruiseReturnDock')) $('cruiseReturnDock').hidden = false;
  };
  if ($('confirmReturnCruise')) $('confirmReturnCruise').onclick = finishReturnCruise;
  if ($('cancelReturnCruise')) $('cancelReturnCruise').onclick = () => { if ($('cruiseReturnDock')) $('cruiseReturnDock').hidden = true; };
  $('btnFarm').onclick = () => { closeDrawer(false); setMainMode('farm'); };
  $('btnCodex').onclick = () => { closeDrawer(false); setMainMode('codex'); };
  $('btnEditLayout').onclick = () => setBuildMode(true);
  $('btnRetryCam').onclick = startCamera;
  for (const [win, { key }] of Object.entries(WINDOWS)) $(key).onclick = () => openWindow === win ? closeDrawer() : openDrawer(win);
  $('closeDrawer').onclick = closeDrawer;
  document.querySelectorAll('[data-page]').forEach(b => { b.onclick = () => showPage(...b.dataset.page.split(':')); });

  $('btnDemoSupply').onclick = () => {
    const gift = { rust_plate: 2, pot_bottom: 1, char_wood: 2, cracked_bowl: 2, old_battery: 2, scrap_wire: 2, broken_glass: 1, old_cloth: 1, waste_oil: 2, mutant_wagyu: 2, pure_wagyu: 1, deer_mushroom: 2, rad_fish: 2 };
    for (const [k, n] of Object.entries(gift)) { state.vault[k] = (state.vault[k] || 0) + n; markDiscoveredItem(k); }
    saveState(); renderCodex(); toast(_t('已补充试玩素材到仓库！'));
  };
  $('btnReset').onclick = async () => {
    if (!await ASK.sure({ icon: '⚠️', title: _t('重置游戏进度？'), text: _t('全部进度从头开始。本机账户 UID 保留。'), yes: _t('重置'), danger: true })) return;
    if (!await backupHere('reset')) return;
    markPlayed();
    state = defaultState(); restoreExploration(); adventure.restore(); setMainMode('rest'); selectedUid = null; lab = resetLabState();
    saveState(); updateHUD(); renderBag(); toast(_t('已重置游戏进度'));
  };

  // Language: the cover, the settings header and the prompt after a Google sign-in.
  const I18N = window.RIFT_I18N;
  function showLangChoices() {
    if (!I18N) return;
    for (const id of ['coverLang', 'settingsLang']) if ($(id)) $(id).innerHTML = I18N.picker();
    I18N.bind();
  }
  function openLangPrompt() {
    if (!I18N || !$('langModal')) return;
    $('langBody').innerHTML = `${I18N.picker()}<div class="lang-note">${_t('游戏文字使用的语言。以后可在「设置」里更改。')}</div>`;
    I18N.bind($('langBody'));
    $('langModal').classList.add('open');
  }
  if ($('langModal')) {
    $('closeLang').onclick = () => $('langModal').classList.remove('open');
    $('langModal').onclick = e => { if (e.target === $('langModal')) $('langModal').classList.remove('open'); };
  }
  // Switching reloads the page: keep the progress first.
  window.addEventListener('rift-lang-reload', () => saveState());
  // The version that runs is the one in this script's own address, so a release has no second number to keep in step.
  // An app that stays open in the background keeps its old version: it asks for the newest page and offers to load it.
  const VERSION = document.currentScript?.src?.match(/[?&]v=([\d.]+)/)?.[1] || '';
  const online = { version: '', state: 'asking', at: 0 };      // state: asking, newest, old or failed
  function newerThan(a, b) {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  }
  function paintVersion() {
    const old = online.state === 'old';
    const text = { asking: _t('正在检查更新…'), newest: '', old: _t`有新版 v${online.version}`, failed: _t('没连上网，查不到新版') }[online.state];
    document.querySelectorAll('.version-line').forEach(line => {
      line.classList.toggle('old', old);
      line.innerHTML = `<span>v${VERSION}${text ? ' · ' + text : ''}</span>${old ? `<button class="pill-btn amber" data-version="load">${_t('更新')}</button>` : online.state === 'failed' ? `<button class="pill-btn" data-version="ask">${_t('重试')}</button>` : ''}`;
      const key = line.querySelector('button');
      if (key) key.onclick = () => { if (!old) return askVersion(); if (!leaving) saveState(); location.reload(); };
    });
  }
  async function askVersion() {
    online.at = Date.now();
    if (online.state === 'failed') { online.state = 'asking'; paintVersion(); }
    try {
      const page = await fetch('./?newest', { cache: 'no-store' });
      online.version = (await page.text()).match(/\/app\.js\?v=([\d.]+)/)[1];
      online.state = newerThan(online.version, VERSION) ? 'old' : 'newest';
    } catch { if (online.state !== 'old') online.state = 'failed'; }
    paintVersion();
  }
  paintVersion(); askVersion();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - online.at > 60000) askVersion(); });
  setInterval(() => { if (!document.hidden) askVersion(); }, 1800000);
  function openAccountModal(tab = 'account') {
    if (Date.now() - online.at > 10000) askVersion();
    if (mainMode === 'ar') stopCamera();
    activeAccountTab = tab;
    document.querySelectorAll('[data-atab]').forEach(b => b.classList.toggle('active', b.dataset.atab === activeAccountTab));
    $('accountModal').classList.add('open');
    renderAccountModal();
    pageTop($('accountBody'));
  }
  function closeAccountModal() {
    $('accountModal').classList.remove('open');
    window.BistroAudio.endTry?.();
    if (cameraWanted()) startCamera();
  }
  function copyTextWithFallback(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(okMsg)).catch(() => toast(_t('请长按手动复制：') + text));
    } else {
      toast(_t('请长按手动复制：') + text);
    }
  }
  function renderGM(body) {
    body.innerHTML = _t`
      <div class="account-card">
        <label class="gm-row">
          <strong>GM 功能</strong>
          <span class="gm-switch"><span id="gmStatus"></span><input type="checkbox" role="switch" aria-label="GM 功能" id="gmToggle"></span>
        </label>
        <div class="gm-hint">只有 GM 账号看得到这一页。关闭后，游戏和普通玩家的一样。</div>
      </div>
      <div id="gmActions"></div>`;
    const toggle = $('gmToggle');
    window.BistroAudio.nativeToggle(toggle);
    toggle.checked = localAccount.gmEnabled === true;
    toggle.onchange = () => {
      localAccount.gmEnabled = toggle.checked;
      saveLocalAccount(); paintGM();
      refreshActions();
    };
    function refreshActions() {
      const enabled = gmOn();
      $('gmStatus').textContent = enabled ? _t('已开启') : _t('已关闭');
      $('gmActions').innerHTML = enabled ? _t`
        <div class="account-card highlight">
          <div class="gm-row"><strong>🔪 踢馆测试店</strong><button class="pill-btn amber" id="gmDuel">去踢馆</button></div>
          <div class="gm-hint">自己摆好一家假的守馆店，再去踢它。不限次数，名声不变。</div>
        </div>
        <div class="account-card highlight">
          <div class="gm-row"><strong>${COIN}金币</strong><button class="pill-btn amber" id="gmGold">+10,000 金币</button></div>
          <div class="gm-row"><strong><i class="coin energy"></i>传送能源</strong><button class="pill-btn amber" id="gmEnergy">补满能源</button></div>
          <div class="gm-row"><strong>📦 全部素材</strong><button class="pill-btn amber" id="gmItems">每种 +10</button></div>
          <div class="gm-hint">素材直接存入仓库，不占收纳箱空间。领过之后，这个存档不再显示在排行榜上。</div>
        </div>` : '';
      if (!enabled) return;
      $('gmDuel').onclick = () => { closeAccountModal(); window.RIFT_SOCIAL.open('duel'); };
      function bind(id, grant) {
        $(id).onclick = () => {
          if (!gmOn()) return;
          cue('loot'); const message = grant(); markPlayed();
          window.RIFT_HONORS.of(state).gm = true;            // such a save stays off the boards
          saveState();
          updateHUD();
          toast(message);
        };
      }
      bind('gmGold', () => {
        state.gold += 10000;
        return _t('金币 +10,000，现有 ') + D.money(state.gold);
      });
      bind('gmEnergy', () => {
        state.energy = Math.max(state.energy, D.ENERGY.most);
        return _t('传送能源已补满');
      });
      bind('gmItems', () => {
        const ids = Object.keys(D.ITEMS);
        for (const id of ids) state.vault[id] = (state.vault[id] || 0) + 10;
        return ids.length + _t(' 种素材各 10 份已入库');
      });
    }
    refreshActions();
  }

  function renderAccountModal() {
    const body = $('accountBody');
    if (!body) return;
    if (activeAccountTab === 'gm' && !gmAccount()) return openAccountModal();      // signed out on that page
    pageTop(body, activeAccountTab);
    if (activeAccountTab === 'feedback' || activeAccountTab === 'screen') {
      window.BistroAudio.settings(body, activeAccountTab);
      if (activeAccountTab === 'screen') (window.RIFT_DESKTOP ? keySettings : waySettings)(body.firstElementChild);
      return;
    }
    if (activeAccountTab === 'gm') return renderGM(body);
    if (activeAccountTab === 'guide') return window.RIFT_HELP ? window.RIFT_HELP.list(body) : undefined;
    const createdLabel = (localAccount.createdAt || '').slice(0, 10) || _t('本地设备');
    const cloud = window.RiftCloud;
    const nickRow = `
        <div class="acc-nick-row">
          <input type="text" id="accNicknameInput" value="${String(localAccount.nickname || '').replace(/"/g, '&quot;')}" maxlength="20" aria-label="${_t('店长昵称')}" class="type-in" />
          <button class="pill-btn ok" id="btnSaveNickname">${_t('保存昵称')}</button>
        </div>`;
    body.innerHTML = `
      <div class="acc-pass" id="cloudSyncCard">
        <div class="acc-pass-top" id="cloudSyncInner"></div>
        <div class="acc-pass-body">
          ${nickRow}
          <div class="acc-actions">
            <button class="pill-btn amber" id="btnPickBossLook">${_t('🎭 更换老板造型')}</button>
            ${cloud?.user ? `<button class="pill-btn danger" id="btnGoogleSignOut">${_t('🚪 退出登录')}</button>` : ''}
          </div>
        </div>
      </div>
      <div class="account-card gm-only">
        <div class="platform-badge ok">${_t('🟢 本地存档与显示设置')}</div>
        <div class="uid-row">
          <span>UID: ${localAccount.uid}</span>
          <button class="pill-btn" id="btnCopyUid">${_t('复制')}</button>
        </div>
        <div style="font-size:12px;color:var(--muted);">${_t`创建日期：${createdLabel} · 重置游戏进度不会改变本机 UID`}<br>${screenFit.text}</div>
        <button class="pill-btn" id="btnFit">${_t`底部补满：${screenFit.on ? _t('开') : _t('关')}`}</button>
      </div>
    `;
    if (window.RIFT_NEW_HOME) {
      body.insertAdjacentHTML('afterbegin', `<button class="pill-btn amber" id="btnNewHome">${_t('🏠 游戏搬到新地址了，点这里搬家')}</button>`);
      $('btnNewHome').onclick = () => { closeAccountModal(); window.RIFT_SOCIAL?.open('move'); };
    }
    const cloudBox = $('cloudSyncInner');
    if (pendingCloudConflict && cloud?.user) {
      const cSum = pendingCloudConflict.summary || {};
      const cTime = pendingCloudConflict.updatedAt ? new Date(pendingCloudConflict.updatedAt).toLocaleString() : _t('未知时间');
      const cloudDevice = DEVICES.includes(pendingCloudConflict.device) ? pendingCloudConflict.device + ' · ' : '';
      cloudBox.innerHTML = `
        <div class="acc-conflict-note">${_t('账户里和这台设备上的进度不一样。请选择要继续玩哪一份：')}</div>
        <div class="acc-conflict-box">
          <div>${_t`☁️ <b>账户里的进度</b>（${cloudDevice}${cTime}）：<i class="coin"></i>${D.money(cSum.gold)} · <i class="coin rep"></i>${cSum.rep ?? 0} · Lv.${cSum.exploreLv ?? 1}`}</div>
          <div>${_t`📱 <b>这台设备的进度</b>：<i class="coin"></i>${D.money(state.gold)} · <i class="coin rep"></i>${state.rep || 0} · Lv.${state.exploreLv || 1}`}</div>
        </div>
        <div class="acc-conflict-keys">
          <button class="pill-btn ok" id="btnUseCloudSave">${_t('☁️ 用账户里的进度')}</button>
          <button class="pill-btn amber" id="btnKeepLocalSave">${_t('📱 用这台设备的进度')}</button>
        </div>
        <div class="acc-sync">${_t('没选的那份会被换掉。选好之前，进度只存在这台设备。')}</div>
      `;
      const sure = () => ASK.sure({ icon: '⚠️', title: _t('确定吗？'), text: _t('没选的那份进度会被换掉，不能换回来。'), yes: _t('确定换掉'), danger: true });
      $('btnUseCloudSave').onclick = async () => { if (await sure() && await backupHere('device')) applyCloudState(pendingCloudConflict, true); };
      $('btnKeepLocalSave').onclick = async () => {
        if (!await sure()) return;
        const other = pendingCloudConflict, sum = other.summary || {};
        if (!keepBackup('choice', 'cloud', copyOf(other.state, { gold: sum.gold, rep: sum.rep, lv: sum.exploreLv })) && !await noRoom()) return;
        try {
          const done = await syncNow(other);
          toast(done === 'push' ? _t('已将这台设备的进度存入你的游戏账户') : _t('账户里的进度刚刚又更新了，请再选一次'));
        } catch (err) {
          toast(_t('同步失败：') + (err?.message || _t('请稍后重试')));
        }
        renderAccountModal();
      };
    } else if (cloud?.user) {
      const syncTime = cloud.lastSyncAt ? new Date(cloud.lastSyncAt).toLocaleTimeString() : _t('刚刚');
      const statusTxt = cloud.status === 'syncing' ? _t('同步中…') : cloud.status === 'error' ? _t('暂时连不上，稍后会自动重试') : (_t('已自动同步 · ') + syncTime);
      cloudBox.innerHTML = `
        <div class="acc-title">${_t('🎮 Google 游戏账户')}</div>
        <div class="acc-email" translate="no">✅ ${String(cloud.user.displayName || 'Google').replace(/</g, '&lt;')} (${String(cloud.user.email || '').replace(/</g, '&lt;')})</div>
        <div class="acc-sync">☁️ ${statusTxt}</div>
      `;
      $('btnGoogleSignOut').onclick = async () => {
        if (sync.played) await syncNow().catch(() => null);
        if (leaving) return;
        await cloud.signOut();
        localAccount.googleLinked = false;
        localAccount.googleEmail = null;
        saveLocalAccount();
        pendingCloudConflict = null;
        seenUid = settledUid = null;
        updateCoverAccountUI();
        toast(_t('已退出登录，继续以游客身份游玩'));
        renderAccountModal();
      };
    } else {
      cloudBox.innerHTML = `
        <div class="acc-title">${_t('👤 游客')}</div>
        <div class="acc-guest-note">${_t('进度只保存在这台设备。用 Google 登录后会自动同步，换设备也能继续玩。')}</div>
        <button class="google-sync-btn" id="btnGoogleSync">G ${cloud?.ready ? _t('使用 Google 登录') : _t('账户服务加载中…')}</button>
        <button class="pill-btn acc-move-btn" id="btnMoveSave">${_t('以前在浏览器里玩过？带入旧进度')}</button>
      `;
      $('btnMoveSave').onclick = pasteSave;
      $('btnGoogleSync').onclick = () => googleSignIn();
    }
    $('btnFit').onclick = () => {
      screenFit.on = !screenFit.on;
      try { localStorage.setItem('rift_fit', screenFit.on ? 'on' : 'off'); } catch {}
      fitScreen(); renderAccountModal();
    };
    $('btnCopyUid').onclick = () => copyTextWithFallback(localAccount.uid, _t('已复制本机账户 UID'));
    if ($('btnPickBossLook')) $('btnPickBossLook').onclick = () => { closeAccountModal(); openBossLookModal(); };
    $('btnSaveNickname').onclick = () => {
      const val = ($('accNicknameInput').value || '').trim();
      if (!val) { toast(_t('昵称不能为空')); return; }
      localAccount.nickname = val;
      saveLocalAccount(); markPlayed(); saveState();
      toast(_t('已更新店长昵称：') + val);
    };
  }

  // The one way in: from the cover, the settings and the pages that need an account (social.js, which bring the player back and ask no language).
  // A phone opens the window of Google only straight from a tap, so nothing is awaited before signIn().
  // Resolves to 'in', to 'away' when the page itself goes to Google and comes back (rift-cloud-redirect-login), or to '' when nobody signed in.
  async function googleSignIn(askLang = true) {
    if (!window.RiftCloud?.ready) { toast(_t('账户模块正在初始化，请稍候再试')); return ''; }
    try {
      const user = await window.RiftCloud.signIn();
      if (user) { await handlePostGoogleSignIn(); if (askLang) openLangPrompt(); }
      return user ? 'in' : 'away';
    } catch (err) {
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err?.code)) toast(_t('Google 登录失败：') + (err?.message || err?.code || _t('请检查弹窗权限')));
      return '';
    }
  }

  // The copies kept on this device (keepBackup) have no page of their own: progress belongs to the account.
  const noRoom = () => ASK.sure({ icon: '⚠️', title: _t('这台设备的空间不够'), text: _t('继续的话，被换掉的进度会找不回来。仍要继续吗？'), yes: _t('仍要继续'), danger: true });
  const fullState = () => ({ ...state, map: adventure.dump() });
  // Before the player replaces what is here. False (in a promise) when they decide to stop.
  const backupHere = async why => keepBackup('choice', why, copyOf(fullState())) || noRoom();
  // Puts another save in place and starts the game again with it. note goes into the sync record.
  function switchSave(full, note) {
    const { map, ...next } = full;
    if (next.story && state.story) next.story = window.RIFT_STORY?.merge(next.story, state.story) || next.story;   // what was read on either side stays read
    if (state.open) next.open = mergeOpen(next.open, state.open);   // what was opened on either side stays open
    if (QU) next.quests = QU.merge(next.quests || QU.fresh(), state.quests);   // quests done or a step made on either side stay
    localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    Object.assign(sync, note); keepSync();
    leaving = true;
    adventure.leave(map);
    setTimeout(() => location.reload(), 450);
  }
  let pendingCloudConflict = null;
  const DEVICES = ['iPhone / iPad', 'Android', 'Windows', 'Mac'];
  const thisDevice = isIOS ? DEVICES[0] : isAndroid ? DEVICES[1] : /Windows/.test(ua) ? DEVICES[2] : /Mac/.test(ua) ? DEVICES[3] : '';
  // The lit map has its own storage key, so it travels inside the cloud save and is taken out again.
  const cloudPayload = () => ({ account: localAccount, state: fullState(), shop: window.RIFT_SOCIAL?.card() || null, device: thisDevice });
  // chosen: the player picked the account copy, and the caller kept a backup first. Otherwise it follows by itself, and only when a backup could be kept.
  function applyCloudState(cloudData, chosen = false) {
    if (!cloudData?.state) return false;
    const uid = window.RiftCloud?.user?.uid;
    if (!chosen && (sync.uid || sync.played) && !keepBackup('auto', 'newer', copyOf(fullState()))) return false;
    try {
      switchSave(cloudData.state, uid ? { uid, at: cloudData.updatedAt || 0, line: cloudData.line || null, play: cloudData.play || null, played: false, trying: [] } : {});
      pendingCloudConflict = null;
      if (cloudData.account?.nickname) {
        localAccount.nickname = cloudData.account.nickname;
        saveLocalAccount();
      }
      toast(chosen || !sync.uid ? _t('已从云端恢复存档，正在刷新界面…') : _t('已载入你在其他设备上的最新进度'));
      return true;
    } catch {
      toast(_t('恢复云端存档失败'));
      return false;
    }
  }
  const notStarted = () => !state.bossPicked && !sync.played;   // the first thing a new player does is pick a look
  function updateCoverAccountUI() {
    const btn = $('btnCoverGoogle');
    const sub = $('coverAccountSub');
    if (!btn || !sub) return;
    if ($('btnCoverMove')) $('btnCoverMove').hidden = !notStarted() || !!window.RiftCloud?.user;
    const u = window.RiftCloud?.user;
    if ($('btnEnterGame')) $('btnEnterGame').textContent = u ? _t('▶ 进入餐厅') : _t('▶ 游客进入');
    if (u) {
      btn.classList.add('linked');
      btn.textContent = _t`✅ ${u.displayName || u.email || _t('Google 游戏账户')} · 已登录`;
      sub.textContent = pendingCloudConflict ? _t('有两份不同的进度 · 点击选择要玩哪一份') : _t('进度自动同步 · 点击管理账户');
    } else {
      btn.classList.remove('linked');
      btn.textContent = _t('G 使用 Google 登录');
      sub.textContent = _t('游客进度只保存在这台设备 · 登录后自动同步');
    }
  }
  // ---- Syncing with the account. Progress that holds something the player did is never replaced without asking.
  let seenUid = null, settledUid = null, syncing = null, syncTimer = null, lastTry = 0, lastPush = 0;
  const entered = () => !!$('coverScreen')?.classList.contains('hidden');
  // What to do with the account copy: 'push' ours over it, 'load' it, 'ask' the player, or 'keep' both as they are.
  // Each write costs two of the 20,000 that are free per day for all players together. While the game stays open, what the
  // player did goes up about every 3 minutes, what the diner earned by itself every 5; leaving and coming back send at once.
  // Looking costs one read and comes every 90 seconds, so that a newer copy of another device is noticed well before the next write.
  const LOOK = 90000, PLAY_PUSH = 170000, IDLE_PUSH = 300000;      // 170: the second look is due a little before 180 seconds
  function judgeCopy(copy, uid, idle) {
    if (!copy) return 'push';
    const own = sync.uid === uid, stamped = !!copy.rev && copy.revAt === copy.updatedAt;
    if (own && copy.updatedAt === sync.at) {                                     // nobody wrote since
      const since = Math.abs(Date.now() - lastPush);
      if (sync.played) return !idle || since >= PLAY_PUSH ? 'push' : 'keep';     // only the timer waits
      return idle && since >= IDLE_PUSH ? 'push' : 'keep';
    }
    if (stamped && sync.trying.includes(copy.rev)) return 'push';               // our own write, only its answer got lost
    // kin: every write since then was made on top of the copy we had. Older game versions write blindly and break this.
    const kin = own && stamped && !!copy.line && copy.line === sync.line;
    if (!sync.played) return !own || kin ? 'load' : 'ask';
    return kin && !!sync.play && copy.play === sync.play ? 'push' : 'ask';      // the other device only idled
  }
  function readCopy(copy) {
    let full = null;
    try { full = JSON.parse(copy.stateJson); } catch {}
    if (!full || typeof full !== 'object') throw new Error(_t('账户里的进度读不出来，已停止同步以免盖掉它'));
    return { ...copy, state: full, summary: copy.summary || { gold: full.gold, rep: full.rep, exploreLv: full.exploreLv } };
  }
  // over: the account copy the player decided to replace.
  // idle: the look of the timer. It also sends what the diner earned by itself, and lets what was played wait for its turn.
  // A mere look, on opening or coming back, leaves an unplayed account copy alone and sends what was played at once.
  let lazy = false;      // the exchange on its way is the timer's
  function syncNow(over = null, idle = false) {
    // The timer's exchange may leave what was played for later: whoever cannot wait asks again after it.
    if (syncing && lazy && !idle) return syncing.catch(() => null).then(() => syncNow(over));
    if (!syncing) lazy = idle;
    return syncing ??= exchangeSave(over, idle).finally(() => { syncing = null; });
  }
  async function exchangeSave(over, idle) {
    const cloud = window.RiftCloud, uid = cloud?.user?.uid;
    if (!uid || leaving || otherTab || (pendingCloudConflict && !over)) return null;
    lastTry = Date.now();
    const rev = newId(), before = plays, mail = [...(state.social?.seen || [])];
    sync.trying = [...sync.trying, rev].slice(-5); keepSync();
    const out = await cloud.exchange({ ...cloudPayload(), rev, played: sync.played || !!over },
      copy => leaving || otherTab ? 'stop' : over && copy?.updatedAt === over.updatedAt ? 'push' : judgeCopy(copy, uid, idle));
    if (!out || out.verdict === 'stop' || leaving || otherTab || cloud.user?.uid !== uid) return null;
    const { verdict, copy, old } = out;
    if (verdict === 'keep') {
      sync.trying = []; keepSync();
      settle(uid, sync.played ? [] : mail);      // what still waits may hold new mail: it stays on the server
      if (sync.played) queueSync();
      return 'keep';
    }
    if (verdict === 'push') {
      lastPush = Date.now();
      // What another device earned while standing open gives way to what the player did here.
      if (old && !over && old.updatedAt !== sync.at && !sync.trying.includes(old.rev)) keepBackup('auto', 'idle', { gold: old.summary?.gold, rep: old.summary?.rep, lv: old.summary?.exploreLv, data: old.stateJson });
      Object.assign(sync, { uid, at: copy.updatedAt, line: copy.line, play: copy.play, played: plays !== before, trying: [] }); keepSync();
      settle(uid, mail);
      if (out.created) toast(_t('🎉 已创建 Google 游戏账户，进度会自动同步！'));
      return 'push';
    }
    const cloudData = readCopy(copy);
    if (verdict === 'load' && applyCloudState(cloudData)) return 'load';
    pendingCloudConflict = cloudData;
    updateCoverAccountUI();
    askWhichSave();
    return 'ask';
  }
  // mail: the messages that the account copy holds by now.
  function settle(uid, mail) {
    pendingCloudConflict = null; settledUid = uid;
    updateCoverAccountUI();
    window.dispatchEvent(new CustomEvent('rift-save-synced', { detail: { mail } }));
  }
  // The question waits for the end of a fight.
  function askWhichSave() {
    if (!pendingCloudConflict || leaving) return;
    if (mode === 'capture' || adventure.busy()) { setTimeout(askWhichSave, 3000); return; }
    openAccountModal('account');
  }
  function queueSync() {
    if (syncTimer || pendingCloudConflict || !window.RiftCloud?.user || !entered()) return;
    syncTimer = setTimeout(() => { syncTimer = null; syncNow(null, true).catch(() => null); }, Math.max(2500, LOOK - (Date.now() - lastTry)));
  }
  async function handlePostGoogleSignIn() {
    const cloud = window.RiftCloud;
    if (!cloud?.user) return;
    seenUid = cloud.user.uid;
    localAccount.googleLinked = true;
    localAccount.googleEmail = cloud.user.email || null;
    saveLocalAccount();
    updateCoverAccountUI();
    try {
      if (settledUid !== seenUid) await syncNow();
    } catch (err) {
      toast(_t('读取游戏账户进度失败：') + (err?.message || _t('请稍后重试')));
    }
    if ($('accountModal').classList.contains('open')) renderAccountModal();
  }
  window.addEventListener('rift-cloud-change', () => {
    const cloud = window.RiftCloud;
    updateCoverAccountUI(); paintGM();
    if (cloud?.user && seenUid !== cloud.user.uid) handlePostGoogleSignIn();
    if ($('accountModal').classList.contains('open') && document.activeElement?.id !== 'accNicknameInput') renderAccountModal();
  });
  window.addEventListener('rift-cloud-redirect-login', () => handlePostGoogleSignIn().then(() => { if (!window.RIFT_SOCIAL?.returning) openLangPrompt(); }));
  window.addEventListener('online', () => { syncNow().catch(() => null); });
  // Leaving sends the last progress, coming back first looks for a newer copy.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (sync.played) { saveState(); syncNow().catch(() => null); } return; }
    if (otherTab) { location.reload(); return; }
    if (pendingCloudConflict) askWhichSave(); else syncNow().catch(() => null);
  });
  // A window that stayed in sight, as on a computer, looks again when the player turns to it.
  window.addEventListener('focus', () => { if (!document.hidden && !pendingCloudConflict && Date.now() - lastTry > 10000) syncNow(null, true).catch(() => null); });
  // Only the diner itself counts as playing, not the cover and the settings.
  for (const kind of ['pointerdown', 'keydown']) document.addEventListener(kind, e => {
    if (leaving || otherTab || !entered() || e.target?.closest?.('#accountModal,#langModal,#helpModal')) return;
    markPlayed();
  }, true);

  // The same game open twice in one browser shares one save. The window opened last keeps it, the other stops saving.
  function giveWay() {
    if (otherTab || leaving) return;
    otherTab = true;
    adventure.leave();
    toast(_t('游戏已在另一个窗口打开，这里先停下。回到这个窗口会重新载入。'));
  }
  window.addEventListener('storage', e => { if (e.key === TAB_KEY && e.newValue && e.newValue !== TAB) giveWay(); });
  window.addEventListener('focus', () => { if (otherTab) location.reload(); });

  $('btnAccount').onclick = () => openAccountModal();
  $('closeAccount').onclick = closeAccountModal;
  $('accountModal').onclick = e => { if (e.target === $('accountModal')) closeAccountModal(); };
  document.querySelectorAll('[data-atab]').forEach(b => {
    b.onclick = () => {
      activeAccountTab = b.dataset.atab;
      document.querySelectorAll('[data-atab]').forEach(x => x.classList.toggle('active', x.dataset.atab === activeAccountTab));
      renderAccountModal();
    };
  });
  // A save as text: what the install page in the browser copied (install.js). It asks before it replaces a game that has begun.
  async function importSave(text) {
    try {
      const parsed = JSON.parse(text || '{}');
      const nextState = parsed.state || parsed;
      if (!nextState || !Array.isArray(nextState.boxes)) throw new Error('bad');
      const { map = parsed.map, ...rest } = nextState, ready = loadState(JSON.stringify(rest));   // a file it cannot read changes nothing
      const fresh = notStarted();
      if (!fresh && (!await ASK.sure({ icon: '⚠️', title: _t('用带来的进度换掉现在的？'), text: _t('现在的进度找不回来。'), yes: _t('换掉'), danger: true }) || !await backupHere('import'))) return;
      if (fresh && typeof parsed.account?.nickname === 'string' && parsed.account.nickname) { localAccount.nickname = parsed.account.nickname.slice(0, 20); saveLocalAccount(); }
      markPlayed();
      state = ready; rescueFrontItems(state); restoreExploration(); setTimeout(reportPlacement, 1500);
      adventure.restore(map); setMainMode('rest');
      state.seenAt = Date.now();                          // an old file earns nothing for its age
      saveState(); updateHUD(); renderBag(); drawWindow();
      updateCoverAccountUI();
      toast(_t('已带入旧进度！'));
      renderAccountModal();
    } catch {
      toast(_t('这份进度读不出来'));
    }
  }
  // The installed app on an iPhone cannot read what Safari keeps, so progress from there comes over the clipboard.
  async function pasteSave() {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch { text = await ASK.text({ title: _t('读不到剪贴板'), text: _t('请把复制的进度粘贴在这里：'), lines: true, yes: _t('带入') }) || ''; }   // the phone said no
    if (/^\s*\{[^]*"boxes"/.test(text)) { return importSave(text); }
    toast(_t('没有读到进度。请先回浏览器打开游戏网址，点「复制进度」，再回来点这里。'));
  }
  if ($('btnCoverMove')) $('btnCoverMove').onclick = pasteSave;
  if ($('btnCoverNew')) { $('btnCoverNew').hidden = !window.RIFT_NEW_HOME; $('btnCoverNew').onclick = () => window.RIFT_SOCIAL?.open('move'); }
  // For the move to the new address (social.js). True once the account holds everything up to this moment, also what the diner earned by itself.
  async function syncAll() {
    saveState(); markPlayed();
    for (let i = 0; i < 3 && sync.played; i++) if (!['push', 'keep'].includes(await syncNow())) break;      // the first may have begun before the last tap
    return !sync.played && !pendingCloudConflict;
  }
  const saveText = () => JSON.stringify({ version: 6.1, account: { nickname: localAccount.nickname || '' }, state: fullState() });      // what importSave reads

  let stopCoverAnim = P && P.drawCoverArt ? P.drawCoverArt($('coverCanvas')) : null;
  let restRenderer = null;
  let pendingBossSprite = 8;
  function openBossLookModal() {
    const modal = $('bossLookModal'), body = $('bossLookBody');
    if (!modal || !body) return;
    pendingBossSprite = state.bossSprite != null ? state.bossSprite : 8;
    const looks = D.BOSS_LOOKS || [];
    const render = () => {
      body.innerHTML = `<div class="boss-look-grid">${looks.map(lk => `
        <button class="boss-look-card ${pendingBossSprite === lk.sprite ? 'on' : ''}" data-blook="${lk.sprite}">
          <div class="boss-sprite-thumb" style="background-position:${spriteThumbPos(lk.sprite)};"></div>
          <div style="font-size:13px;font-weight:900;color:#fff2d6;">${lk.name}</div>
          <div style="font-size:11px;color:var(--muted);line-height:1.35;">${lk.desc}</div>
        </button>`).join('')}</div>`;
      body.querySelectorAll('[data-blook]').forEach(btn => {
        btn.onclick = () => { pendingBossSprite = Number(btn.dataset.blook); render(); };
      });
    };
    render();
    modal.classList.add('open');
    pageTop(body);
  }
  if ($('closeBossLook')) $('closeBossLook').onclick = () => { state.bossPicked = true; saveState(); $('bossLookModal').classList.remove('open'); };
  if ($('confirmBossLook')) $('confirmBossLook').onclick = () => {
    state.bossSprite = pendingBossSprite; noteGuide('look');
    state.bossPicked = true;
    saveState();
    $('bossLookModal').classList.remove('open');
    updateHUD();
    cue('make');
    toast(_t('已更换老板造型！'));
  };
  if ($('bossLookModal')) $('bossLookModal').onclick = e => { if (e.target === $('bossLookModal')) $('closeBossLook').click(); };

  // The name of the diner: asked again until it can be used, or the player gives up. An empty one takes the name down.
  async function nameDiner(typed = state.dinerName, trouble = '') {
    const N = D.DINER_NAME;
    const said = await ASK.text({ title: state.dinerName ? _t('改餐馆名') : _t('给餐馆起个名字'), text: trouble || _t`最多 ${N.room / 2} 个汉字或 ${N.room} 个字母。别的玩家也看得到，随时能改。`, value: typed, max: 60, yes: _t('挂上招牌') });
    if (said === null) return;
    const { name, why } = N.check(said);
    if (why) return nameDiner(why === 'odd' ? name : said, why === 'long' ? _t`太长了，最多 ${N.room / 2} 个汉字或 ${N.room} 个字母。` : why === 'rude' ? _t('这个名字不能用，换一个吧。') : _t('有些字符不能用，已经去掉了。这样可以吗？'));
    if (name === state.dinerName) return;
    state.dinerName = name; if (name) noteGuide('name_diner');
    markPlayed(); saveState(); updateHUD(); window.dispatchEvent(new Event('rift-diner-name'));
    cue('make'); toast(name ? _t`🏪 「${name}」挂上招牌了` : _t('招牌取下来了'));
  }
  $('dinerSign').onclick = () => nameDiner();
  // A long name is written smaller, then on two lines, so that all of it can be read. Again when the board appears or the screen changes.
  function fitSign(box) {
    const key = box.querySelector?.('.diner-sign'), b = key?.querySelector('b'); if (!b?.clientWidth) return;
    const fits = () => b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight + 1, big = key.classList.contains('big'), sizes = (px, least) => { for (; ; px--) { b.style.fontSize = px + 'px'; if (fits() || px <= least) return; } };
    key.classList.remove('two'); b.style.fontSize = ''; if (fits()) return;
    sizes(Math.floor(parseFloat(getComputedStyle(b).fontSize)), big ? 18 : 14); if (fits()) return;
    key.classList.add('two'); b.style.fontSize = ''; if (big && !fits()) sizes(Math.floor(parseFloat(getComputedStyle(b).fontSize)), 12);
  }
  if (window.ResizeObserver) { const all = [document.querySelector('.sign-spot'), $('visitSign')], eye = new ResizeObserver(() => requestAnimationFrame(() => all.forEach(fitSign))); all.forEach(x => x && eye.observe(x)); document.fonts?.ready.then(() => all.forEach(fitSign)); }

  // While strolling, the live view shows another player's diner. Ours keeps running by the clock.
  let visitScene = null, lineAtHome = '';
  // What the view reports goes to the diner it shows.
  const byDiner = (k, fn) => (...a) => visitScene ? visitScene.on?.[k]?.(...a) : fn(...a);
  function reportPlacement() {
    const n = state.placementNotice;
    if (!n) return;
    delete state.placementNotice;
    toast(_t`家具占地更新，已就近移动 ${n.moved} 件，退回库存 ${n.stored} 件`);
  }
  function startRestaurantView() {
    if (!restRenderer && P && P.createRestaurantRenderer) {
      const furnMap = Object.fromEntries(D.FURNITURE.map(f => [f.id, f]));
      restRenderer = P.createRestaurantRenderer($('restCanvas'), () => visitScene || ({
        editMode,
        layout: draft?.kind === 'floor' ? [...state.layout.filter(n => n !== draft.from), { ...draft, uid: 'draft' }] : draft?.kind === 'outdoor' ? state.layout.filter(n => n !== draft.from) : state.layout,
        aim: draft ? (draft.kind === 'post' ? 'floor' : draft.kind === 'door' ? 'outdoor' : draft.kind) : buildTab === 'wall' ? 'wall' : buildTab === 'front' ? 'outdoor' : buildTab === 'look' ? (D.WALL_ITEMS.some(x => x.window && x.id === buildPick) ? 'wall' : '') : 'floor',
        draft: draft && { both: isOutdoorFurn(draft.id), kind: draft.kind, role: draft.role, x: draft.x, y: draft.y, id: draft.id, rot: draft.rot, side: draft.side, slot: draft.slot, ok: draftFits() },
        posts: draft?.kind === 'post' ? { ...visiblePosts(), [draft.role]: { x: draft.x, y: draft.y, rot: draft.rot || 0 } } : visiblePosts(),
        floor: D.FLOORS[state.floor],
        floorStyle: state.floorStyle || 'checker',
        bossSprite: state.bossSprite != null ? state.bossSprite : 8,
        furnitureMap: furnMap,
        seats: state.seats,
        dishOf: x => state.dishes.find(d => x.dishId ? d.id === x.dishId : d.name === x.dishName),
        dirtyTables: state.dirtyTables,
        queue: state.queue,
        guests: state.guests,
        checkoutQueue: state.checkoutQueue,
        receipts: receipts.filter(x=>x.until>Date.now()),
        dayPhase: (Date.now()%3600000)/900000-.5,
        front: draft?.kind === 'outdoor' ? { ...state.front, items: [...(state.front?.items || []).filter(n => n !== draft.from), { ...draft, uid: 'draft' }] } : draft?.kind === 'floor' ? { ...state.front, items: state.front.items.filter(n => n !== draft.from) } : state.front,
        frontLure: getFrontLureBonus(),
        staff: state.errand?.out ? state.staff.map(e => isOut(e.uid) ? { ...e, onDuty: false, out: true } : e) : state.staff,
        bossOut: isOut(BOSS),
        shout: shout && shout.until > Date.now() ? shout : null,
        hasFullStaff: hasFullStaff(),
        job: bossJob(), get station() { return workStation(this.job); },
        tasks: staffTasks(),
        talk: () => ({ title: D.getRepTitle(state.rep), rep: state.rep, shut: !!state.shut, dishes: getActiveMenuDishes().map(d => ({ name: d.name.replace(_t('【UR】'), ''), price: priceOf(d) })),
          guest: id => { const r = state.regulars[id], d = r?.dish && state.dishes.find(x => x.id === r.dish); return r && { days: r.days, last: r.last, dish: d ? d.name.replace(_t('【UR】'), '') : null }; } }),   // what people on the street may mention
        excuse: () => window.RIFT_FUN?.saying(state) || '',      // the excuse on the lips (fun.js): the player's own character may say it when tapped (talk.js)
        trader: dinerTrader && { uid: dinerTrader.uid, ico: dinerTrader.type.ico },
        visitor: questVisitor(),
        bossDirty: Object.entries(state.cleaners || {}).find(([, u]) => u === BOSS)?.[0],
        walls: draft?.kind === 'wall' ? { ...state.walls, items: [...state.walls.items.filter(n => n !== draft.from), { id: draft.id, side: draft.side, slot: draft.slot }] } : state.walls,
        popups: seatPopups
      }), Object.fromEntries(Object.entries({
        kitchenFrame, serveDish, staffFrame, floor: tapPiece, outdoor: tapOutdoor, wall: tapPiece, lift: liftPiece, drag: dragDraft, drop: () => dropDraft(), putBack, zoomed: () => { noteGuide('zoom'); saveState(); }, follow: followDraft,
        doorTap: () => draft?.kind === 'door' ? deselect() : selectDoor(), blank: blankTap,
        seated: i => { if (state.seats[i]) state.seats[i].arrived = true; },
        touchTable, escortDone, special: guestCard, visitorLeft,
        atCounter: uid => { const c = state.checkoutQueue.find(x => x.uid === uid); if (c) c.arrived = true; }
      }).map(([k, fn]) => [k, byDiner(k, fn)])));
    }
  }
  function tellPay() {
    if (!(state.payGrace > Date.now()) || state.payTold) return;
    state.payTold = 1;
    const news = _t`🧾 日薪改为随厨艺和等级增加，现在全店每小时 ${state.staff.reduce((sum, e) => sum + e.wage, 0)} 金币。可在「人员管理」查看`;
    pushEvent(news); toast(news);
  }
  // Every sheet the diner and its pages are drawn from. The cover stays until they are here, so that nobody sees them come in piece by piece.
  // A slow line is not held up for more than FIRST_WAIT: then the game opens and the rest follows.
  const FIRST_ART = ['plate.jpg', 'walls.jpg', 'wallart.png', 'puffer-wall.webp', 'doors.webp', 'people.png', 'sit.png', 'act.png', 'sit-looks.webp', 'lift.webp', 'furn.png', 'furn-back.webp', 'details.webp', 'rugs.webp', 'outdoor.png', 'asym-left.webp', 'trophies-left.webp', 'travelers.webp',
    'icons.png', 'social-icons.png', 'furn-icons.png', 'pack.webp', 'kit.webp', 'frames.webp', 'medals.webp', 'book.webp', 'chest.webp', 'recipe-page.webp', 'pencil.webp', 'bosses.webp', 'bosses-event.webp', 'fun-bosses.webp', 'fun-dial.webp', 'fun-tubes.webp', 'excuse-cards.webp', 'excuse-ribbon.webp', 'advcamp.png', 'advfoes.png', 'hall.webp', 'greenhouse.webp', 'growth.webp', 'tanks.webp', 'plating-food.webp', 'plating-vessels.webp'];
  const FIRST_WAIT = 25000, arriving = { done: 0, all: FIRST_ART.length, waiting: false, enter: null, pics: [] };
  function paintArriving() {
    const box = $('coverLoad'), ready = arriving.done >= arriving.all; if (!box) return;
    box.hidden = ready && !arriving.waiting;
    box.style?.setProperty?.('--part', (arriving.done / arriving.all).toFixed(3));
    const line = box.querySelector?.('span'); if (line) line.textContent = (arriving.waiting ? _t('马上开门') : _t('正在准备画面')) + ' ' + Math.round(arriving.done * 100 / arriving.all) + '%';
  }
  if (typeof Image !== 'undefined' && window.RIFT_SCENE?.ready) {
    const arrived = () => { arriving.done++; paintArriving(); if (arriving.done === arriving.all) arriving.enter?.(); };
    arriving.pics = FIRST_ART.map(name => { const img = new Image(); img.onload = arrived; img.onerror = arrived; img.src = './art/' + name; return img; });
    paintArriving();
  } else arriving.done = arriving.all;
  $('btnEnterGame').onclick = () => {
    if (pendingCloudConflict) { openAccountModal('account'); return; }        // choose first, or play on the wrong one
    if (arriving.done < arriving.all) {
      if (arriving.waiting) return;
      window.BistroAudio.enter();                                             // sound needs the tap itself
      arriving.waiting = true; $('btnEnterGame').disabled = true; paintArriving();
      const go = () => { clearTimeout(late); arriving.enter = null; arriving.waiting = false; arriving.done = arriving.all; $('btnEnterGame').disabled = false; paintArriving(); $('btnEnterGame').onclick(); }, late = setTimeout(go, FIRST_WAIT);
      arriving.enter = go;
      return;
    }
    if (Date.now() - lastTry > 5000) syncNow().catch(() => null);
    window.BistroAudio.enter();
    $('coverScreen').classList.add('hidden');
    if (typeof stopCoverAnim === 'function') stopCoverAnim();
    startRestaurantView();
    setMainMode('rest');
    reportPlacement();
    if (!state.bossPicked) openBossLookModal();
    tellPay();
  };
  $('btnCoverAccount').onclick = () => openAccountModal('feedback');
  if ($('btnCoverGoogle')) {
    $('btnCoverGoogle').onclick = () => { if (window.RiftCloud?.user) openAccountModal('account'); else googleSignIn(); };
  }

  const { logWrite, logVisit, logClose, logRows, logClock, logHash } = (() => {
  // ---- The log under the live view ----
  // The line under the diner stays one line. A tap opens the last LOG_MAX entries above it; a tap on the line or outside shuts it.
  // state.events stays the list of lines. What comes with them lives in state.eventLog: one [minute, hash of the line, note] per line, newest first.
  // The hash tells whether an entry still belongs to its line (a line put there by hand, or written before the log, has none: no time is shown).
  // Declared as functions and `var` on purpose: pushEvent may run before this part has run.
  var logUi = null, logOpen = false, visitLog = [];

  function logHash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return (h % 1679616).toString(36); }
  function logWrite(txt, note) {
    if (!Array.isArray(state.eventLog)) state.eventLog = [];
    state.eventLog.unshift([Math.floor(dinerNow() / 60000), logHash(txt), String(note || '').slice(0, 28)]);
    if (state.eventLog.length > LOG_MAX) state.eventLog.length = LOG_MAX;
    logRefresh();
  }
  // Lines with their time and note, newest first. A line whose entry is missing or does not match shows without a time.
  function logRows(events, log) {
    const rows = []; let at = 0;
    for (const text of Array.isArray(events) ? events : []) {
      const e = Array.isArray(log) ? log[at] : null;
      if (typeof text === 'string' && Array.isArray(e) && e[1] === logHash(text) && Number.isFinite(e[0])) { rows.push({ text, at: e[0] * 60000, note: typeof e[2] === 'string' ? e[2] : '' }); at++; }
      else rows.push({ text: String(text), at: 0, note: '' });
    }
    return rows.slice(0, LOG_MAX);
  }
  // 14:05, and with the date (3/9 14:05) when it is not from today.
  function logClock(ms, now = Date.now()) {
    if (!ms) return '';
    const d = new Date(ms), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return todayKey(ms) === todayKey(now) ? hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }
  const logEsc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  // On a visit: what the line showed during this visit. Memory only.
  function logVisit(scene) {
    if (scene !== visitScene) visitLog = [];
    if (logOpen) setTimeout(logRefresh, 0);
  }
  function logSaw(text) {
    if (!visitScene || !text || visitLog[0]?.text === text) return;
    visitLog.unshift({ text, at: Date.now(), note: '' });
    if (visitLog.length > LOG_MAX) visitLog.length = LOG_MAX;
    logRefresh();
  }
  function logRefresh() {
    if (!logUi || !logOpen) return;
    const rows = visitScene ? visitLog : logRows(state.events, state.eventLog), now = Date.now(), list = logUi.list;
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 24, top = list.scrollTop;
    list.innerHTML = rows.length ? rows.slice().reverse().map(r =>
      '<div class="ll-row"><span class="ll-at">' + logEsc(logClock(r.at, now)) + '</span><div class="ll-body"><div class="ll-text">' + logEsc(r.text) + '</div>' +
      (r.note ? '<div class="ll-note">' + logEsc(r.note) + '</div>' : '') + '</div></div>').join('') : '<div class="ll-empty">' + logEsc(_t('还没有记录')) + '</div>';
    logPlace();
    list.scrollTop = near ? list.scrollHeight : top;
  }
  // The panel stands on the line and reaches up to just under the top bar, never above the stage.
  function logPlace() {
    const stage = logUi.box.parentElement.getBoundingClientRect(), line = logUi.line.getBoundingClientRect();
    logUi.box.style.bottom = Math.max(0, Math.round(stage.bottom - line.top)) + 'px';
    logUi.box.style.maxHeight = Math.max(80, Math.round(line.top - stage.top - 6)) + 'px';
  }
  function logSet(on) {
    if (!logUi || on === logOpen) return;
    if (on && (!dinerSeen() || editMode || windowUp() || logUi.line.offsetParent === null)) return;
    logOpen = on;
    logUi.box.hidden = !on;
    logUi.line.setAttribute('aria-expanded', String(on));
    logUi.line.classList.toggle('open', on);
    if (on) { logRefresh(); logUi.list.scrollTop = logUi.list.scrollHeight; }
  }
  function logClose() { if (logOpen) logSet(false); }
  function logInit() {
    const line = $('liveTicker'), box = $('liveLog'), list = $('liveLogList');
    if (!line || !box || !list) return;
    logUi = { line, box, list };
    line.setAttribute('aria-expanded', 'false'); line.setAttribute('aria-controls', 'liveLog');
    line.addEventListener('click', () => { logSet(!logOpen); });
    document.addEventListener('pointerdown', e => {
      const t = e.target;
      if (!logOpen || !t || box.contains(t) || line.contains(t) || t.closest?.('.key-wrap')?.contains(line)) return;
      logSet(false);
    }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') logClose(); });
    window.addEventListener('resize', () => { if (logOpen) logPlace(); });
    if (typeof MutationObserver === 'function') new MutationObserver(() => logSaw(line.textContent)).observe(line, { childList: true, characterData: true, subtree: true });
  }
  logInit();

    return { logWrite, logVisit, logClose, logRows, logClock, logHash };
  })();
  // ---- Red dots: things that wait for the player's next step, and every key on the way to them.
  // One list feeds both, so a key never shows a dot without a thing behind it. Only steps that can be taken right now count.
  // Each entry: [the thing (a CSS selector), ...the keys that lead to it].
  function todoList() {
    const out = [], REST = '#btnModeRest', TRIP = '#btnModeMap', FARM = '#btnFarm';
    // Nothing leads into a system that is still closed: a way through one of its keys is no way.
    const DOT_FEAT = { '#btnModeMap': 'trip', '#btnFarm': 'farm', '#btnMenu': 'kitchen', '#btnKitchen': 'kitchen', '#btnDaily': 'trip', '[data-page="menu:lab"]': 'lab', '[data-page="kitchen:tools"]': 'lab', '[data-page="rest:hire"]': 'staff', '[data-page="rest:crew"]': 'staff' };
    const add = (thing, ...keys) => keys.every(k => !DOT_FEAT[k] || featureOpen(DOT_FEAT[k])) && out.push([thing, ...keys]);
    const inWindow = (thing, win, page, scene = REST) => add(thing, ...(page ? [`[data-page="${win}:${page}"]`] : []), '#' + WINDOWS[win].key, scene);
    if (online.state === 'old') add('#accountModal [data-version]', '#btnAccount');
    // Diner
    if (dinerTrader) add('#traderYes', REST);
    // Nothing leads into a feature that is still closed (featureOpen).
    if (window.RiftCloud?.user && state.social?.requests?.length && featureOpen('friends')) add('[data-fyes]', '#meTabFriends', '#btnMe', REST);      // the friends key has its own red number
    if (featureOpen('rank') && window.RIFT_HONORS.isOpen(state)) for (const m of window.RIFT_HONORS.look(state, codexBook())) if (m.ready) add(`[data-claim="${m.id}"]`, '#meTabMarks', '#btnMe');
    if (featureOpen('event')) {
      if (window.RIFT_HONORS.of(state).prizes?.length) add('[data-eprize]', '#raidEvent', TRIP);
      for (const id of window.RIFT_EVENTS.waiting(state)) add(`[data-eclaim="${id}"]`, '#raidEvent', TRIP);
    }
    state.daily.quests.forEach((q, i) => { if (!q.claimed && q.prog >= q.target) inWindow(`[data-dq="${i}"]`, 'daily'); });
    const floor = D.FLOORS[state.floor + 1];
    if (window.RIFT_LESSONS?.ready) add('[data-qtab="lessons"]', '#btnLessons', REST);
    if (QU) {
      if (state.quests.news.length || Object.entries(state.quests.ask).some(([id, a]) => QU.byId[id] && !a.card)) add('[data-qtab="quest"]', '#btnLessons', REST);
      if (QU.visits(state, Date.now()).length) inWindow('.visit-row', 'daily');
    }
    // A story of the diner that is not read yet: its row on the pages that list the quest, and its place in the list of stories.
    if (window.RIFT_STORY?.unread().length) {
      add('#storyRow', '#btnLessons', REST); add('[data-qtab="main"]', '#btnLessons', REST); add('#storyRow', '[data-atab="guide"]', '#btnAccount');
      for (const id of window.RIFT_STORY.unread()) add(`[data-story="${id}"]`);
    }
    if (floorReady(floor)) inWindow('#btnExpand', 'rest', 'upg');
    for (const [key, u] of Object.entries(D.UPGRADES)) {
      const lv = state.upgrades[key];
      if (lv < u.max && state.gold >= Math.round(u.baseCost * Math.pow(u.mult, key === 'decor' ? lv : lv - 1))) inWindow(`[data-upg="${key}"]`, 'rest', 'upg');
    }
    // Staff without a shift never work. Staff who are worn out and still on duty lose loyalty until they quit.
    state.staff.forEach((e, i) => { if ((!e.shiftMorning && !e.shiftEvening) || (e.onDuty && e.stamina <= 0)) inWindow(`.staff-card:has([data-s-morn="${i}"])`, 'rest', 'crew'); });
    const selling = getActiveMenuDishes(), ready = [];
    for (const d of selling) {
      const lacks = dishMethods(d).filter(m => methodStations.has(m) && !bestStation(m));
      if (!lacks.length) { ready.push(d); continue; }
      inWindow(`.card-row:has([data-toggle-dish="${d.id}"])`, 'menu', 'price');
      for (const f of stationDefs.values()) if (stockOf(f.id) && f.methods.some(m => lacks.includes(m))) add(`#buildBody [data-card="${f.id}"]`, '[data-build="stove"]', '#btnEditLayout', REST);
    }
    if (state.labDraft?.steps?.length && !onPage('menu', 'lab')) add('[data-page="menu:lab"]', '#btnMenu', REST);      // a dish left half done
    for (const u of D.UTENSILS) if (!state.unlockedUtensils.includes(u.id) && state.gold >= (u.goldCost || 0) && stockHas(u.cost)) inWindow(`[data-make="${u.id}"]`, 'kitchen', 'tools');
    // Nothing on the menu can be cooked any more, and the market sells what is missing.
    if (ready.length && !ready.some(canCookDishFromVault)) {
      if (hasHiredChef()) { if (planRecipeBuy(state.gold).lines.length) inWindow('#btnBuyOnce', 'kitchen', 'market'); }
      else (state.market.offers || []).forEach((o, i) => { if (o.stock > 0 && state.gold >= o.price && ready.some(d => (d.materials?.[o.id] || 0) > (state.vault[o.id] || 0))) inWindow(`[data-mkt-buy="${i}"][data-qty="1"]`, 'kitchen', 'market'); });
    }
    // Exploring
    // A ruin half done waits. A cruise left open does not: it has no end of its own, so its dot would never go out.
    if (mainMode !== 'ar' && state.adv.route) add('#expedition', TRIP);
    // Loot that did not fit: only while it fits now, or the box can be sent home to make room. The bag key is inside the cruise.
    const box = activeItems(), room = st => box.some(it => it.id === st.id && it.count < D.getStackCap(st.id)) || findFirstFit(box, boxDef(st.id).shape);
    state.staging.forEach((st, i) => { if (room(st)) add(`[data-put="${i}"]`, '#btnBag', '#expedition', TRIP); });
    if (state.staging.length && state.energy >= D.BOX_TELEPORT_COST && (state.boxGold || box.some(it => !isSupply(it)))) add('#btnTeleBag', '#btnBag', '#expedition', TRIP);
    const next = state.exploreLv < 3 && D.getExploreLevelDef(state.exploreLv + 1);
    if (next && state.exploreXp >= next.xpNeed && state.gold >= next.licenseCost) inWindow('#btnUpExplore', 'explore', '', TRIP);
    const mine = adventure.todo();
    for (const id of mine.learn) add(`[data-node="${id}"]`, `[data-branch="${window.RIFT_ADVENTURE.TREE[id].col}"]`, '[data-page="skills:tree"]', '#btnCamp', TRIP);   // data-branch: the tree may show one branch at a time
    for (const i of mine.slots) add(`.skill-slot:has([data-skill="${i}"]), [data-slotpick="${i}"]`, '[data-page="skills:slots"]', '#btnCamp', TRIP);
    for (const { id, place } of mine.wear) add(`[data-own="${id}"], #gearPick [data-equip="${id}"]`, `[data-place="${place}"]`, '[data-page="trip:store"]', '#btnTrip', TRIP);
    if (mine.wait) add('#gearWait', '[data-page="trip:store"]', '#btnTrip', TRIP);      // gear that found no place, until the store is tidied
    // Factory
    const now = Date.now(), plots = farmPlots(), makers = farmMakers(), ripe = p => p.end && p.end <= now;
    const freePlot = plots.some(p => !p.end && !p.auto), freeMaker = makers.some(m => !m.end);
    const robots = id => robotGrows(id) && autoPlots() && hourPieces(id) && (!D.growPlan(id).seed || state.vault[id]);
    plots.forEach((p, i) => { if (!p.auto && (ripe(p) || (!p.end && !growNeeds(F.free).block))) add('#plot' + i, FARM); });
    if (plots.length < F.plots && (state.vault.scrap_wire || 0) >= farmCost(plots.length)) add('#plot' + plots.length, FARM);
    const canMake = freeMaker && MAKE_IDS.some(id => !makeBlock(id));
    makers.forEach((m, i) => { if (ripe(m) || (!m.end && canMake)) add('#make' + i, FARM); });
    const level = F.levels[state.farmLv || 1], hall = F.halls[state.farmHalls || 0], helper = F.helper.hire[state.farmHelpers || 0];
    if (level && canPay(level)) add('#farmUpgrade', '#farmUp', FARM);
    if (hall && !hallBlock(hall) && canPay(hall)) add('#buildHall', '#farmHalls', FARM);
    if (helper && (state.farmLv || 1) >= F.helper.lv && canPay(helper)) add('#hireHelper', '#farmHelpers', FARM);
    // An order counts while nothing is on the way and a free plot or machine could start it. Robots see to the easy ones.
    for (const id of Object.keys(state.farmOrder?.need || {})) {
      if (orderLeft(id) <= onTheWay(id) || !D.growPlan(id) || robots(id)) continue;
      if ((freePlot && !growNeeds(id).block) || (freeMaker && D.makePlan(id) && !makeBlock(id))) add(`[id^="order-"][id$="-${id}"]`, '#orderTab-rest', '#farmOrders', FARM);
    }
    // Swapping is a choice, not a duty: one look at the orders puts their dot out for the day.
    if (state.swaps?.seen !== swapDay()) { const feed = feedStock(); (state.swaps?.list || []).forEach((o, i) => { if (!o.done && feed >= o.feed) add('#swap-' + i, '#orderTab-swap', '#farmOrders', FARM); }); }
    return out;
  }
  function paintDots() {
    if (document.hidden) return;
    const list = todoList(), lit = new Set(), orders = list.filter(x => x.includes('#farmOrders')).length;
    $('orderBadge').hidden = !orders; $('orderBadge').textContent = orders;      // this key shows how many, in place of a dot
    for (const sel of new Set(list.flat())) if (sel !== '#farmOrders') document.querySelectorAll(sel).forEach(el => lit.add(el));
    document.querySelectorAll('.todo').forEach(el => { if (!lit.has(el)) el.classList.remove('todo'); });
    lit.forEach(el => el.classList.add('todo'));
  }
  setInterval(paintDots, 1500);
  document.addEventListener('click', paintDots);
  // A page that is drawn again gets its dots back before it is shown. Dots only change a class, so this never calls itself.
  if (window.MutationObserver) {
    const watch = new MutationObserver(paintDots);
    for (const id of ['drawer', 'farmView', 'traderCall', 'buildPanel', 'socialModal']) watch.observe($(id), { childList: true, subtree: true });
  }

  window.__RIFT_TEST__ = { fight: () => activeTarget, todoList, getState: () => state, stepRestaurantTick, kitchenFrame, traderNow: () => { nextTraderAt = 0; }, adventure: () => adventure, addLoot };
  // What social.js may use: our save, money and the live view.
  window.RIFT_GAME = {
    D, COIN, toast, cue, book, pageTop, floorLeft, version: VERSION,
    rareStories: () => D.RARES.filter(r => r.tab !== 'recipe' && state.rares.includes(r.id)).map(rareText),
    // Cruise quests: talk.js says what was heard and remembered, lessons.js and guide.js draw the task page and the bar.
    dinerWord: dinerLife.word, questHeard, questSaid, questTold,
    quests: QU && { page: questPage, record: questRecord, header: questHeader, status: questStatus, go: questGo, goLabel: questGoLabel, summon: summonVisitor, seen: seeQuestNews, title: questTitle, pick: pickQuest, unpick() { if (state.quests.track) state.quests.track = ''; state.quests.barOff = true; saveState(); paintQuests(true); },
      get news() { return state.quests.news.length; },
      picked: () => !state.quests.barOff && state.quests.on[state.quests.track] ? questBar(state.quests.track) : null,
      auto: () => { const id = !state.quests.barOff && QU.taken(state)[0]; return id ? questBar(id) : null; },
      drop() { if (state.quests.track) { state.quests.track = ''; saveState(); } },          // a tutorial task was picked instead
      openList: openQuestList }, showDishPic, closeDishPic, starCorner, codexBook, fameForNew, fameForRecipe, recipeWait, featureOpen, featureNeed, featureShut, labStep,
    get state() { return state; },
    get mainMode() { return mainMode; },
    get radar() { return radarOn(); },                      // the cruise is played with the radar, not with the camera
    get editMode() { return editMode; }, liftBuild: () => liftSheet(true),
    get window() { return openWindow; },
    get covered() { return windowUp(); },                    // a window the player has to close before the diner is in front
    get page() { return pageOf[openWindow] || ''; },
    get visiting() { return !!visitScene; },
    learnable: () => adventure.todo().learn,
    get fighting() { return mode === 'capture' || !!adventure?.busy?.(); },
    stake: stakeFame,
    account: () => localAccount, get gm() { return gmOn(); }, paintGM,
    openStock, openGear() { if (editMode) setBuildMode(false); $('btnModeMap').click(); openDrawer('trip', 'store'); }, openAccount: openAccountModal, closeAccount: closeAccountModal, signIn: googleSignIn, syncAll, saveText, openLook: openBossLookModal, nameDiner: () => nameDiner(), fitSign,
    activeDishes: getActiveMenuDishes,
    getDarkDecor,
    save: saveState, note: noteGuide, noteBest, advanceDailyQuest,
    icon: v => adventure.icon(v), itemIco, wallPic: id => wallIcon(D.WALL_ITEMS.find(x => x.id === id)), openExcuses, openTag,
    // For the show of a knife duel (duel-stage.js): the letters of a fight, a buzz, its sounds and music, and stage: a diner that stands still while it is on.
    ending: (box, won) => { endLetters(box, won ? 'win' : 'lose'); window.BistroAudio.foley?.(won ? 'win' : 'lose'); }, feel: impact, foley: name => window.BistroAudio.foley?.(name),
    song(name = '') { duelSong = name; window.BistroAudio.scene?.(songOf()); }, stage(on) { restRenderer?.active?.(wide || (!on && mainMode === 'rest')); }, get still() { return stillness(); },
    // A weekly event fight. It is held where all boss fights are, and its page opens there again afterwards.
    frenzy(spec, done) {
      if (mode === 'capture' || adventure.busy()) { toast(_t('先打完这一场')); return false; }
      if (editMode) setBuildMode(false); if (openWindow) closeDrawer();
      const from = mainMode;
      setMainMode('hub');
      if (adventure.frenzy(spec, (...r) => { setMainMode('hub'); done(...r); })) return true;
      setMainMode(from); toast(_t('先处理完探险里的事')); return false;
    },
    // The result card of that fight.
    settle: card => adventure.settle(card),
    touch: markPlayed,
    // Materials from outside the diner go straight to the store.
    gift(items) { for (const [id, n] of Object.entries(items)) { state.vault[id] = (state.vault[id] || 0) + n; markDiscoveredItem(id); } },
    giveGear: eq => adventure.giveGear(eq),
    // What the diner earned in the last hour, its costs taken off.
    hourGold: () => Math.max(0, readBooks().hour.net),
    // False while it is open which progress this device goes on with.
    get synced() { return !!settledUid && settledUid === window.RiftCloud?.user?.uid && !pendingCloudConflict && !leaving && !otherTab; },
    get choosing() { return !!pendingCloudConflict; },      // the player is asked which progress to go on with
    get entered() { return entered(); },
    giveEnergy, giveRare, tidyStory,
    hud: updateHUD,
    toRest: () => { if (mainMode !== 'rest') setMainMode('rest'); if (editMode) setBuildMode(false); if (openWindow) closeDrawer(); },
    visit(scene) {
      logVisit(scene);
      if (scene && !visitScene) lineAtHome = $('liveTicker').textContent;
      if (visitScene && !scene) $('liveTicker').textContent = state.events[0] || lineAtHome;
      visitScene = scene || null;
      $('app').classList.toggle('visiting', !!visitScene);
      if (visitScene) startRestaurantView();
    }
  };
  if (state.ambush) showAmbush();
  refreshMaterialMarket();
  updateHUD();
  updateCoverAccountUI();
  showLangChoices();
  seatColumns();
  WIDE?.addEventListener?.('change', seatColumns);
  runClock();
})();
