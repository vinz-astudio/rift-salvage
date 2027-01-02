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

