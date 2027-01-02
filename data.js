var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Single Source of Truth for Badlands Bistro (v5)
(function (global) {
  // ---- One measure for everything that is played on the ring, on a cruise and in the hub.
  // How hard a press is = how long the pointer stays on the arc: windowMs(). grade() turns it into 1 (easy) to 10.
  // Order at the same level: gather < search < fish < fights < locks < chests < bosses. Rare materials climb the same scale.
  // Ordinary fights stay below every boss, finds below the last phase of a boss at normal. tests/adventure.cjs checks all of it.
  // accel: how much each hit speeds the pointer up. widen: degrees the arc grows with each hit in a row.
  // Rarity: grey, green, blue, purple, gold, red. Players see it as I to VI in that colour, never by another name.
  const TIERS = [
    { id: 0, name: _t('I 级'), color: '#9daab8', tag: 'I', hits: 2, arcDeg: 84, speed: 1.30 },
    { id: 1, name: _t('II 级'), color: '#6fd07f', tag: 'II', hits: 3, arcDeg: 76, speed: 1.41 },
    { id: 2, name: _t('III 级'), color: '#659aff', tag: 'III', hits: 4, arcDeg: 66, speed: 1.50 },
    { id: 3, name: _t('IV 级'), color: '#c080ff', tag: 'IV', hits: 5, arcDeg: 60, speed: 1.63 },
    { id: 4, name: _t('V 级'), color: '#ffb648', tag: 'V', hits: 5, arcDeg: 55, speed: 1.74 },
    { id: 5, name: _t('VI 级'), color: '#ff5757', tag: 'VI', hits: 6, arcDeg: 51, speed: 1.81 },
  ].map(t => ({ ...t, accel: .05, widen: 1 }));

  // Ordinary fights by level: attacks on a cruise, beasts and ruins. hp: life of a common foe. par: seconds for a good time.
  // hits: after this many the pointer is at its top speed.
  const ENCOUNTERS = [
    [_t('入门'), 88, 1.20, 260, 9], [_t('普通'), 84, 1.25, 420, 11.5], [_t('进阶'), 80, 1.31, 700, 14], [_t('困难'), 76, 1.375, 1150, 17], [_t('凶险'), 72, 1.44, 1700, 20]
  ].map(([name, arcDeg, speed, hp, par], i) => ({ ...TIERS[i + 1], name, arcDeg, speed, hp, par, hits: 5, accel: .02, widen: 4 }));

  // Finding things: ring at level 1, stamina, items found, explore experience. Each level makes the ring harder and the finds better.
  const JOBS = {
    gather:   { hits: 2, arcDeg: 128, speed: 1.35, items: 2, xp: 5 },
    search:   { hits: 3, arcDeg: 118, speed: 1.42, items: 2, xp: 6 },
    fish:     { hits: 3, arcDeg: 110, speed: 1.52, items: 2, xp: 6 },
    pickLock: { hits: 4, arcDeg: 88,  speed: 1.40, items: 3, xp: 8 }
  };
  const atLevel = (ring, lv) => ({ ...ring, accel: .05, widen: 0, arcDeg: ring.arcDeg * (1 - .04 * (lv - 1)), speed: ring.speed * (1 + .05 * (lv - 1)) });
  const jobRing = (id, lv = 1) => atLevel(JOBS[id], lv);
  // A chest is a slow pointer on a small target, so it feels like a lock and not like a catch. Always three turns, whatever the level or the permit.
  // Speed .75: 86 degrees a second at level 1 (115 up to v13.100, 161 up to v13.96). The target went from 40 to 30 degrees with it, so just opening it is as hard as before (348 ms).
  // coreDeg: the bright middle, a thin line of 14 degrees at level 1 and 10 at level 5 (24 and 16 up to v13.100): 162 and 97 ms.
  // All three in it, without a miss, and the rapid taps follow; otherwise the chest just opens.
  // near: how far the next target is from the pointer. Closer than elsewhere, so that a slow pointer does not make for long waits.
  const chestRing = (lv = 1) => ({ ...atLevel({ arcDeg: 30, speed: .75 }, lv), hits: 3, coreDeg: 15 - lv, near: [75, 155] });
  // What a scan shows besides ordinary rifts. trader, ruin: chance of each rift but the first, one of a kind at most: a trader in 21 % of scans (42 % up to v13.96), a ruin in 47 %.
  // chest: chance that a golden rift with a chest stands there as well; after `sure` trips without one it is certain. That makes 30 chests in 100 trips.
  const PORTALS = { trader: .092, ruin: .233, chest: .25, sure: 5 };
  // Presses a find, a chest or field work still asks for: one less for each level above 1. At none left, the rapid taps start at once.
  // lv: the player's permit or the level of the rift, whichever is higher. Fights are not touched.
  const ringHits = (hits, lv = 1) => Math.max(0, hits - (Math.max(1, Math.min(5, lv)) - 1));
  const windowMs = (ring, k = 0) => ring.arcDeg / (ring.speed * (1 + k * (ring.accel || 0)) * 115) * 1000;
  const grade = ms => Math.max(1, Math.min(10, Math.round((820 - ms) / 62)));

  // Teleport energy: `add` more at midnight and at noon (UTC+8), filling up to `most` (rewards may go above it). A boss costs 1, a quick win (速战, a boss already beaten well, collected without a fight) costs 2, a box sent home costs BOX_TELEPORT_COST.
  // How the three ways to materials compare, by base price of what comes in less what goes in (tests/balance.cjs):
  //   bosses: a short burst. Most per minute, held back by energy.
  //   cruises: middling. More per energy than a boss of the same stage, but several times the minutes.
  //   factory: no energy and hardly a minute of play, but real hours of waiting. A day of it is worth less than a day of energy.
  const ENERGY = { start: 12, add: 8, most: 18 };   // a new player's store; every six hours; the most it holds
  const BOX_TELEPORT_COST = 2;

  const DARK_CUSTOMER_TYPES = [
    { id: 'dark_gourmet', name: _t('暗黑老饕'),   ico: '☠️', isDarkLover: true },
    { id: 'toxin_critic', name: _t('剧毒鉴赏家'), ico: '🧪', isDarkLover: true },
    { id: 'abyss_guest',  name: _t('渊底食客'),   ico: '🦇', isDarkLover: true },
  ];
  // Dark cuisine archetype (2026-12-30): assassin-style high-burst / low-patience / fame-tradeoff build.
  const DARK = {
    baseChance: 0.12,
    maxBonus: 0.18,
    maxDrain: 0.25,
    guestPatience: 0.55,
    payMult: [1, 1.20, 1.55, 1.95, 2.45, 3.00],
    poisonRate: 0.07,
    poisonFine: 2.2,
    aduKeep: 0.35,
    overworkCheerCap: 2
  };

  // Chance that an ordered dish uses up none of its ingredients.
  const thriftChance = (lv, extra = 0) => (lv || 0) * .02 + extra;
  // Auto-gather is free, so it covers a small diner and only part of a big one. Pieces per hour by level of its yield.
  const gatherLimit = lv => 240 + 60 * ((lv || 1) - 1);
  const UPGRADES = {
    chef: {
      name: _t('厨师厨艺'), ico: '👨‍🍳', max: 10,
      baseCost: 120, mult: 2.9,
      desc: lv => _t`每级缩短 8% 烹饪耗时（当前耗时 ${Math.round((1 - (lv - 1) * 0.08) * 100)}%）`
    },
    thrift: {
      name: _t('节省食材'), ico: '♻️', max: 6,
      baseCost: 220, mult: 6,
      desc: lv => _t`客人点的每道菜有 ${Math.round(thriftChance(lv) * 100)}% 几率不消耗食材`
    },
    decor: {
      name: _t('餐厅装潢'), ico: '🛋️', max: 6,
      baseCost: 160, mult: 4.5,
      desc: lv => _t`降低 ${Math.min(60, lv * 10)}% 客人耐心消耗速度，提高消费意愿`
    },
    gatherSpeed: {
      name: _t('自采频率'), ico: '⚡', max: 6,
      baseCost: 500, mult: 4,
      desc: lv => _t`缺料时自动采集间隔：${Math.max(4, 12 - (lv - 1) * 1.6).toFixed(1)} 秒/次`
    },
    gatherQty: {
      name: _t('自采数量'), ico: '📦', max: 5,
      baseCost: 800, mult: 5,
      desc: lv => _t`每次自动采集带回 ${lv} 份 I 到 III 级食材，每小时最多 ${gatherLimit(lv)} 份`
    }
  };

  // Diner floor, step by step. It grows toward the street, so placed furniture never moves.
  // The floor is the main line: the first steps take minutes, later ones half a day, the last ones two to six days of income,
  // about a month in all, with skills and factory halls, at two hours of play and two absences of four hours a day. tests/economy.cjs holds the measure.
  // `deed`: what else a big step asks for. Either half will do, so both explorers and farmers can go on.
  // The text and border share the tier colour on a fixed dark background.
  function rarity(id) {
    const t = TIERS[id];
    return t ? `<span class="rarity" style="--rarity:${t.color}">${t.tag}</span>` : '';
  }
  // Only for game-authored tier explanations, never names entered by players.
  function rarityText(text) {
    return text.replace(/<span class="rarity"[^>]*>[IV]+<\/span>|<[^>]+>|\b(VI|IV|V|III|II|I)\b/g,
      (part, tag) => tag ? rarity(TIERS.find(t => t.tag === tag).id) : part);
  }
  // Building materials for the big steps, from 10 x 7 on; many, because finds bring many (YIELD). Up to IV everything can be ordered; V, for the last four, is found, or swapped for in a factory of level 5.
  const FLOOR_PARTS = [{ j_alloy_plate: 30 }, { j_alloy_plate: 40, j_servo: 20 }, { j_fiber: 40, j_stone_slab: 2 }, { j_lens: 20, j_alloy_plate: 50 }, { j_memory_core: 20, j_steel_tray: 3 },
    { j_power_cell: 30, j_servo: 40 }, { j_lens: 30, j_crystal_dish: 2 }, { j_memory_core: 40, j_alloy_plate: 80 }, { j_power_cell: 50, j_gold_platter: 2 }, { j_lens: 50, j_fiber: 100 },
    { j_memory_core: 60, j_silver_bowl: 4 }, { j_power_cell: 70, j_servo: 100 }, { j_star_steel: 5, j_lens: 60 }, { j_star_steel: 10, j_memory_core: 70 }, { j_rift_crystal: 10, j_power_cell: 80 }, { j_star_steel: 15, j_rift_crystal: 15 }];
  // Gold: a diner that cooks what its owner finds earns two to five times more than one that buys all food, and the prices count on that.
  const FLOORS = [[4,3,0],[5,3,800],[5,4,1400],[6,4,2400],[6,5,45000],[7,5,60000],[8,5,90000,{ explore: 2, farm: 2 }],[8,6,160000],[9,6,300000,{ bosses: 1, grade: 0, farm: 3 }],
    [9,7,540000],[10,7,880000,{ bosses: 1, grade: 1, farm: 4 }],[10,8,1300000],[11,8,1800000,{ bosses: 3, grade: 1, farm: 5 }],[12,8,2500000],[12,9,3400000,{ items: 200 }],
    [13,9,4400000],[13,10,5600000],[14,10,7200000],[14,11,9200000],[15,11,11800000],[15,12,15000000],
    [16,12,19000000],[16,13,24000000],[17,13,30500000],[17,14,38500000],[18,14,48500000]]
    .map(([cols, rows, cost, deed], i) => ({ cols, rows, cost, deed, parts: FLOOR_PARTS[i - 10] }));

  // Wall looks are bought once. Decorations are bought one by one. None of them has a value, so nobody has to choose one look, or hang anything at all.
  const WALL_BASES = [
    { id: 'salvage', name: _t('铁皮拼装'), cost: 0 }, { id: 'plaster', name: _t('灰泥'), cost: 1500, color: '#e6d6b8' },
    { id: 'wood', name: _t('木板'), cost: 3000, color: '#b98558' }, { id: 'brick', name: _t('红砖'), cost: 6000, color: '#b8674c' },
    { id: 'tile', name: _t('瓷砖'), cost: 10000, color: '#dfe8df' }
  ];
  const WALL_PAPERS = [
    { id: 'none', name: _t('不贴壁纸'), cost: 0 }, { id: 'stripe', name: _t('竖条纹'), cost: 2500 }, { id: 'dot', name: _t('圆点'), cost: 2500 },
    { id: 'diamond', name: _t('菱格'), cost: 4000 }, { id: 'star', name: _t('星空'), cost: 6000 }
  ];
  const WALL_COLORS = [
    { id: 'plain', name: _t('原色'), cost: 0 }, ...[['cream', _t('奶油'), '#f0dfbd'], ['coral', _t('珊瑚'), '#e58d73'], ['teal', _t('蓝绿'), '#6fb9ad'],
      ['mustard', _t('芥黄'), '#dcab4f'], ['sage', _t('灰绿'), '#9db58a'], ['navy', _t('夜蓝'), '#4d6385']].map(([id, name, color]) => ({ id, name, color, cost: 500 }))
  ];
  // Order matches art/wallart.png. Wide items need two wall sections. Dark wall items share the global DARK cap.
  const WALL_ITEMS = [
    ['w_window', _t('木框亮窗'), 600, 2], ['w_porthole', _t('黄铜舷窗'), 500, 1], ['w_buswindow', _t('巴士车窗'), 800, 2], ['w_lamp', _t('铜管壁灯'), 400, 1],
    ['w_lantern', _t('琥珀挂灯'), 450, 1], ['w_sunset', _t('断桥落日画'), 900, 1], ['w_portrait', _t('机器人肖像'), 900, 1], ['w_neon', _t('面碗霓虹'), 1500, 2],
    ['w_sign', _t('餐具铁招牌'), 700, 1], ['w_chef', _t('厨师海报'), 300, 1], ['w_rift', _t('裂隙海报'), 300, 1, 0.01, 0], ['w_clock', _t('齿轮挂钟'), 650, 1],
    ['w_puffer', _t('不需要换气的河豚'), 0, 1, 0, 0, true],
    ['w_warning_tape', _t('生化警戒条'), 480, 1, 0.02, 0.03],
    ['w_skull_trophy', _t('歪斜变异颅骨挂饰'), 880, 1, 0.04, 0.06],
    ['w_blackmarket_neon', _t('裂隙黑市霓虹灯'), 1500, 1, 0.06, 0.09]
  ].map(([id, name, cost, wide, darkLure, darkDrain, prize]) => ({ id, name, cost, wide, ...(darkLure ? { darkLure } : {}), ...(darkDrain ? { darkDrain } : {}), ...(prize ? { prize: true } : {}) }));
  // prize: given once by the first win over the puffer of the fun week (fun.js, gift), never bought, found, sold or opened by a level. It has no bonus.

  // Every piece that is bought also takes a few of the plainest materials (grey ones, found from the first area on).
  const DECOR_MATS = {
    w_window: { broken_glass: 2, rust_plate: 1 }, w_porthole: { broken_glass: 1, rust_plate: 1 }, w_buswindow: { broken_glass: 2, rust_plate: 2 }, w_lamp: { broken_glass: 1, rust_nail: 1 },
    w_lantern: { old_cloth: 1, char_wood: 1 }, w_sunset: { char_wood: 1, old_cloth: 1 }, w_portrait: { char_wood: 2, cardboard_box: 1 }, w_neon: { broken_glass: 2, rust_plate: 1 },
    w_sign: { char_wood: 2, rust_nail: 1 }, w_chef: { cardboard_box: 1, rust_nail: 1 }, w_rift: { cardboard_box: 1, waste_oil: 1 }, w_clock: { rust_plate: 1, rust_nail: 1 },
    w_warning_tape: { old_cloth: 1, waste_oil: 1 }, w_skull_trophy: { beast_pelvis: 1, rust_nail: 2 }, w_blackmarket_neon: { broken_glass: 2, scrap_wire: 2, waste_oil: 1 },
    o_postbox: { rust_plate: 2, rust_nail: 1 }, o_clock: { rust_plate: 1, broken_glass: 1 }, o_menu: { char_wood: 2, cardboard_box: 1 }, o_sign: { char_wood: 2, rust_nail: 2 },
    o_lantern: { old_cloth: 1, char_wood: 1 }, o_planter: { rubber_tire: 1, wet_mud: 2 }, o_arrow: { rust_plate: 2, rust_nail: 1 }, o_holo: { broken_glass: 2, rust_plate: 2 },
    o_sludge_barrel: { j_rust_bucket: 1, waste_oil: 2 }, o_toxic_sign: { rust_plate: 2, rust_nail: 2, rust_powder: 1 }, o_purple_mist_sign: { broken_glass: 2, scrap_wire: 2, waste_oil: 2 }
  };
  for (const x of WALL_ITEMS) x.craftCost = DECOR_MATS[x.id] || {};   // a prize piece costs nothing
  // Windows are part of the walls: they stand under the walls tab and are no decoration for the rating. The sheet order above stays.
  for (const x of WALL_ITEMS) if (['w_window', 'w_porthole', 'w_buswindow'].includes(x.id)) x.window = true;
  // Decoration of the rating (FAME): each different piece standing, hung or on the street is `each` points, at most `max` pieces of one category.
  // 40 points are the full 20 of the rating. Dark or not is the same. `front`: any front other than the first, plain one. The `repBonus` of a piece is no longer counted or shown.
  const DECOR = { each: 3, max: { table: 4, stove: 4, decor: 10, rug: 3, wall: 6, front: 1 } };

  // Two fronts for each level of `lure`; one of them also slows patience loss. Any front but the first counts as decoration (DECOR).
  const FRONT_STYLES = [
    { id: 'wood', name: _t('拼木门面'), cost: 0,    lure: 0,    style: 0, desc: _t('基础木框入口') },
    { id: 'arch', name: _t('复古拱门'), cost: 800,  lure: 0.10, style: 1, desc: _t('招客 +10%') },
    { id: 'wide', name: _t('双开宽门'), cost: 1000, lure: 0.10, patienceBonus: 0.02, style: 2, desc: _t('招客 +10% · 耐心消耗 -2%') },
    { id: 'neon', name: _t('霓虹门楼'), cost: 5000, lure: 0.24, style: 3, desc: _t('招客 +24%') },
    { id: 'rift', name: _t('星穹牌坊'), cost: 5500, lure: 0.24, patienceBonus: 0.06, style: 4, desc: _t('招客 +24% · 耐心消耗 -6%') }
  ];
  const FRONT_COLORS = [
    ['#c9604a', _t('砖红')], ['#378e89', _t('松绿')], ['#6658ac', _t('紫晶')],
    ['#d49929', _t('蜂蜜')], ['#7c5442', _t('胡桃')], ['#4a5e78', _t('铁蓝')]
  ].map(([id, name]) => ({ id, name, color: id, cost: 0 }));
  const OUTDOOR_ITEMS = [
    { id: 'o_postbox', name: _t('荒原邮筒'), pair: 20, ico: '📮', cost: 420, lure: 0.06, desc: _t('招客 +6% · 街边邮筒') },
    { id: 'o_clock', name: _t('黄铜街钟'), pair: 22, ico: '🕰️', cost: 500, lure: 0.06, desc: _t('招客 +6% · 街边时钟') },
    { id: 'o_menu', pair: 0,    name: _t('立式菜单牌'),   ico: '📋', cost: 350,  lure: 0.08, desc: _t('招客 +8% · 地面摆设') },
    { id: 'o_sign', pair: 2,    name: _t('招客霓虹立牌'), ico: '🪧', cost: 650,  lure: 0.10, glow: '#42ffea', desc: _t('招客 +10% · 夜间发光') },
    { id: 'o_lantern', name: _t('铁灯笼立柱'),   ico: '🏮', cost: 500,  lure: 0.06, glow: '#ffb84a', desc: _t('招客 +6% · 暖光照明') },
    { id: 'o_planter', name: _t('废桶苔藓盆栽'), ico: '🪴', cost: 420,  lure: 0.06, darkLure: 0.01, desc: _t('招客 +6% · 暗黑客 +1% · 街边绿植') },
    { id: 'o_arrow', pair: 30,   name: _t('发光指引路标'), ico: '🚦', cost: 700,  lure: 0.10, glow: '#ff8a5c', desc: _t('招客 +10% · 引导行人') },
    { id: 'o_holo',    name: _t('全息招客柱'),   ico: '✨', cost: 2200, lure: 0.14, glow: '#a97bff', desc: _t('招客 +14% · 高阶招徕') },
    { id: 'o_sludge_barrel',    name: _t('渗漏酸液桶'),     pair: 84, ico: '🛢️', cost: 420,  lure: 0, darkLure: 0.03, darkDrain: 0.04, glow: '#6de88b', desc: _t('暗黑客 +3% · 耐心消耗 +4% · 街边摆设') },
    { id: 'o_toxic_sign',       name: _t('生锈毒气警示牌'), pair: 86,    ico: '☣️', cost: 680,  lure: 0, darkLure: 0.05, darkDrain: 0.07, glow: '#88e05a', desc: _t('暗黑客 +5% · 耐心消耗 +7% · 街边摆设') },
    { id: 'o_purple_mist_sign', name: _t('紫雾暗巷灯牌'),   pair: 88,    ico: '🦇', cost: 1600, lure: 0, darkLure: 0.07, darkDrain: 0.10, glow: '#b08cff', desc: _t('暗黑客 +7% · 耐心消耗 +10% · 街边摆设') }
  ];
  for (const x of OUTDOOR_ITEMS) x.craftCost = DECOR_MATS[x.id];

  const EXPLORE_LEVELS = [
    { lv: 1, xpNeed: 0, licenseCost: 0, probs: [66,23,8,2.74,.26,0], urRate: .004, attack: .05 },
    { lv: 2, xpNeed: 30, licenseCost: 5000, probs: [28,49,17,4.7,1.24,.06], urRate: .006, attack: .07 },
    { lv: 3, xpNeed: 90, licenseCost: 30000, probs: [8,46,31,11.1,3.5,.4], urRate: .008, attack: .09 },
    { lv: 4, fee: 400, probs: [0,21,50,21.2,6.5,1.3], urRate: .010, attack: .12 },
    { lv: 5, fee: 1000, probs: [0,0,42,33.5,19.5,5], urRate: .012, attack: .15 }
  ];
  // Victory bonus only. There is no sixth exploration level.
  const TOP_AMBUSH = { probs: [0,0,24,36,30,10] };
  // How many pieces one find or one harvest brings, by exploration or factory level. What is found stays the same, there is only more of it:
  // diners eat about twenty times more at the end than at the start. Bosses have the same steps by grade (`yield`, adventure.js).
  // Pots, plates and other vessels come one at a time: they are not eaten.
  const YIELD = [2, 2, 3, 8, 10];
  // YIELD is the factory's. A cruise (finds, ruins, chests, road traders, ambushes) has its own table, so that its levels keep pace with the bosses (2, 3, 8, 10).
  const FOUND = [2, 2, 8, 10, 10];
  const yieldOf = (id, times) => isVessel(id) ? 1 : times, level5 = lv => Math.max(1, Math.min(5, lv || 1)) - 1;
  const pieces = (id, lv) => yieldOf(id, YIELD[level5(lv)]), found = (id, lv) => yieldOf(id, FOUND[level5(lv)]);
  function getExploreLevelDef(lv) {
    return EXPLORE_LEVELS[Math.max(0, Math.min(EXPLORE_LEVELS.length - 1, (lv || 1) - 1))];
  }

  // buySpecialty, buyOther: what they pay of the worth. Cooking saves the full price of a piece, so selling is only for what is left over.
  const MERCHANT_TYPES = [
    { id: 'butcher',     name: _t('废土肉贩老屠'),   ico: '🥩', specialty: 'meat',   sellsFurniture: false, buySpecialty: 0.4, buyOther: 0.25, desc: _t('专营各类变异兽肉，高价收购肉类库存。') },
    { id: 'fisher',      name: _t('辐射老渔夫'),     ico: '🐟', specialty: 'sea',    sellsFurniture: false, buySpecialty: 0.4, buyOther: 0.25, desc: _t('专营水产与深海异变渔获，高价收购水产。') },
    { id: 'herbalist',   name: _t('菌草采药人'),     ico: '🍄', specialty: 'plant',  sellsFurniture: false, buySpecialty: 0.4, buyOther: 0.25, desc: _t('专营奇异菌菇与末日植物，高价收购植物。') },
    { id: 'spice',       name: _t('裂隙香料行商'),   ico: '🧂', specialty: 'season', sellsFurniture: false, buySpecialty: 0.4, buyOther: 0.25, desc: _t('专营液体与粉粒调味料，高价收购调味品。') },
    { id: 'carpenter',   name: _t('废品家具匠'),     ico: '🪑', specialty: 'junk',   sellsFurniture: true,  buySpecialty: 0.4, buyOther: 0.25, desc: _t('专营金属杂物并偶售成品餐厅家具！') },
    { id: 'blackmarket', name: _t('黑市神秘客'),     ico: '🕵️', specialty: 'all',    sellsFurniture: true,  buySpecialty: 0.35, buyOther: 0.35, desc: _t('全品类黑市收购，高概率带稀有素材与家具。') }
  ];

  const MERCHANT_LEVELS = [
    // Travelling traders are the fair price a dish is measured against. Ordering costs more, for the convenience.
    { lv: 1, minItems: 3,  maxItems: 6,  sellMult: 1.04 },
    { lv: 2, minItems: 7,  maxItems: 12, sellMult: 1.02 },
    { lv: 3, minItems: 13, maxItems: 18, sellMult: 1.00 },
    { lv: 4, minItems: 19, maxItems: 24, sellMult: .98 },
    { lv: 5, minItems: 25, maxItems: 30, sellMult: .96 }
  ];

  // details.webp: 4 columns of cells. pair is the cell of the front; the back is the next one. Tables look alike from all sides and have one cell.
  const PAIR_ROWS = 23;
  // Every level of a value has at least two looks, so nobody has to furnish with one piece for the highest number (tests/furniture-values.cjs):
  // pieces of one level share their main value and are worth about the same in all (patience 1% = 1, speed 1% = 2, reputation 1 = 2), and differ in the rest.
  // A stove with fewer ways to cook brings more reputation.
  const FURNITURE = [
    { id: 'f_scrap_table',   name: _t('废铁拼装餐桌'), ico: '🪑', cat: 'table', goldCost: 60,   craftCost: { rust_plate: 2, char_wood: 1 }, patienceBonus: 0,    speedBonus: 0,    repBonus: 0, color: '#6b7785' },
    { id: 'f_crate_table',   name: _t('木箱折叠餐桌'), ico: '📦', cat: 'table', goldCost: 110,  craftCost: { j_wood_plank: 1, cardboard_box: 1, rust_nail: 1 }, patienceBonus: 0.06, speedBonus: 0,    repBonus: 0, color: '#8f6b47' },
    { id: 'f_iron_booth',    name: _t('铆钉卡座'),     ico: '🛋️', cat: 'table', goldCost: 240,  craftCost: { rust_plate: 3, old_cloth: 2 },   patienceBonus: 0.1, speedBonus: 0,    repBonus: 2, color: '#58697a' },
    { id: 'f_velvet_booth',  name: _t('旧世丝绒卡座'), ico: '👑', cat: 'table', goldCost: 520,  craftCost: { tough_leather: 2, copper_coil: 1 }, patienceBonus: 0.14, speedBonus: 0,  repBonus: 3, color: '#7a3f5c' },
    { id: 'f_barrel_stove',  name: _t('汽油桶铁灶'),   ico: '🔥', cat: 'stove', methods: ["flame","smoke","boil","solar_roast"], goldCost: 80,   craftCost: { pot_bottom: 1, char_wood: 2 },   patienceBonus: 0,    speedBonus: 0.08, repBonus: 0, color: '#a84d2c', does: _t('直火、烟熏、炖煮、日烤') },
    { id: 'f_gas_range', pair: 24,     name: _t('双头煤气灶台'), ico: '🍳', cat: 'stove', methods: ["boil","pan_sear","deep_fry","steam","flame"], goldCost: 260,  craftCost: { rust_plate: 2, copper_coil: 1, waste_oil: 1 }, patienceBonus: 0, speedBonus: 0.2, repBonus: 0, color: '#4f6b7a', does: _t('炖煮、煎、炸、蒸、直火') },
    { id: 'f_reactor_oven', pair: 8,  name: _t('微型聚变炉灶'), ico: '⚛️', cat: 'stove', methods: ["precision_bake","pulse_heat","water_bath","kiln_bake","quantum_cook","steam"], goldCost: 680,  craftCost: { old_battery: 2, scrap_wire: 2, broken_glass: 1 }, patienceBonus: 0, speedBonus: 0.25, repBonus: 1, color: '#39808a', does: _t('烘烤、微波、水浴、窑烤、量子、蒸') },
    { id: 'f_neon_sign', pair: 10,     name: _t('裂隙霓虹招牌'), ico: '🪧', cat: 'decor', outdoor: true, lure: 0.1, goldCost: 140,  craftCost: { broken_glass: 2, scrap_wire: 1 }, patienceBonus: 0.05, speedBonus: 0,   repBonus: 3, color: '#3ec7cf' },
    { id: 'f_shroom_lamp',   name: _t('荧光菌菇落地灯'), ico: '🍄', cat: 'decor', outdoor: true, lure: 0.06, darkLure: 0.01, goldCost: 160, craftCost: { deer_mushroom: 2, broken_glass: 1 }, patienceBonus: 0.07, speedBonus: 0, repBonus: 1, color: '#7857c7' },
    { id: 'f_potted_moss',   name: _t('耐辐射苔藓盆栽'), ico: '🪴', cat: 'decor', outdoor: true, lure: 0.06, darkLure: 0.01, goldCost: 120, craftCost: { wet_mud: 2, j_coconut_shell: 1 },   patienceBonus: 0.06, speedBonus: 0,    repBonus: 0, color: '#4c8f58' },
    { id: 'f_rust_cat', pair: 12,      name: _t('机械招财猫'),   ico: '🤖', cat: 'decor', outdoor: true, lure: 0.08, goldCost: 420,  craftCost: { copper_coil: 2, old_battery: 1 }, patienceBonus: 0.06, speedBonus: 0.02,    repBonus: 5, color: '#d49a3a' },
    { id: 'f_jukebox', pair: 26,       name: _t('废土留声点唱机'), ico: '📻', cat: 'decor', goldCost: 420, craftCost: { guitar_case: 1, scrap_wire: 1, j_brass_tray: 1, old_battery: 1 }, patienceBonus: 0.12, speedBonus: 0, repBonus: 2, color: '#9c5243' },
    { id: 'f_water_fountain',name: _t('净水循环喷泉'), ico: '⛲', cat: 'decor', goldCost: 320,  craftCost: { cracked_pot: 1, copper_coil: 1, j_lotus_leaf: 1 }, patienceBonus: 0.1, speedBonus: 0, repBonus: 1, color: '#438ea8' },
    { id: 'f_fridge_display', pair: 28,name: _t('蓝光食材展示柜'), ico: '🧊', cat: 'decor', goldCost: 420, craftCost: { broken_glass: 2, old_battery: 1, rust_plate: 1 }, patienceBonus: 0.1, speedBonus: 0.06, repBonus: 1, color: '#589cc7' },
    { id: 'f_aquarium', pair: 4,      name: _t('荧光水母生态缸'), ico: '🪼', cat: 'decor', goldCost: 580, craftCost: { broken_glass: 3, acid_jelly: 1, old_battery: 1 }, patienceBonus: 0.15, speedBonus: 0.01, repBonus: 3, darkLure: 0.01, color: '#4b5ec7' },
    { id: 'f_trophy_shelf', pair: 6,  name: _t('料理奖杯陈列架'), ico: '🏆', cat: 'decor', goldCost: 440, craftCost: { j_wood_plank: 2, porcelain_plate: 1, beast_pelvis: 1 }, patienceBonus: 0.1, speedBonus: 0, repBonus: 5, color: '#c7973e' },
    { id: 'f_holo_menu', pair: 14,     name: _t('全息投影菜单牌'), ico: '📽️', cat: 'decor', outdoor: true, lure: 0.14, goldCost: 450, craftCost: { scrap_wire: 2, old_battery: 2 }, patienceBonus: 0.08, speedBonus: 0.06, repBonus: 2, color: '#4bc7b5' },
    { id: 'f_carpet_rug',    name: _t('拼布防尘地毯'), ico: '🧶', cat: 'rug', size: [2, 2], goldCost: 240,  craftCost: { old_cloth: 3, tough_leather: 1 }, patienceBonus: 0.1, speedBonus: 0,    repBonus: 1, color: '#8f4754' },
    { id: 'f_counter',       name: _t('收银柜台'),     ico: '🧾', cat: 'counter', required: true, goldCost: 0, craftCost: {}, patienceBonus: 0, speedBonus: 0, repBonus: 0, color: '#9c6b45', bonusText: _t('自带必放家具 · 结账与发薪柜台（不可收回）') },
    { id: 'f_coffee', name: _t('薄荷咖啡机'), pair: 16, ico: '☕', cat: 'decor', goldCost: 400, craftCost: { copper_coil: 1, scrap_wire: 1, j_iron_kettle: 1 }, patienceBonus: 0.06, speedBonus: 0.06, repBonus: 3, color: '#68a892' },
    { id: 'f_cactus', name: _t('日轮仙人掌'), pair: 18, ico: '🌵', cat: 'decor', outdoor: true, lure: 0.06, goldCost: 150, craftCost: { wet_mud: 2, cracked_bowl: 1 }, patienceBonus: 0.06, speedBonus: 0, repBonus: 0, color: '#89a552' },
    { id: 'f_spool', name: _t('电缆盘圆桌'), pair: 32, ico: '🛞', cat: 'table', top: 36, goldCost: 180, craftCost: { j_wood_plank: 3, scrap_wire: 1 }, patienceBonus: 0.06, speedBonus: 0.01, repBonus: 0, color: '#a8743f' },
    { id: 'f_hood', name: _t('车盖餐桌'), pair: 33, ico: '🚗', cat: 'table', top: 37, goldCost: 460, craftCost: { rust_plate: 2, j_hubcap: 1, copper_coil: 1 }, patienceBonus: 0.14, speedBonus: 0.02, repBonus: 1, color: '#d9a13b' },
    { id: 'f_vending', name: _t('铁皮贩卖机'), pair: 34, ico: '🥤', cat: 'decor', goldCost: 420, craftCost: { broken_glass: 2, tin_lunchbox: 1, j_soda_can: 2, old_battery: 1 }, patienceBonus: 0.12, speedBonus: 0.01, repBonus: 1, color: '#c8584a' },
    { id: 'f_arcade', name: _t('裂隙街机'), pair: 36, ico: '🕹️', cat: 'decor', goldCost: 560, craftCost: { j_circuit_board: 1, broken_glass: 1, old_battery: 1 }, patienceBonus: 0.15, speedBonus: 0.02, repBonus: 2, color: '#3f8f92' },
    { id: 'f_bookshelf', name: _t('补丁书架'), pair: 38, ico: '📚', cat: 'decor', goldCost: 280, craftCost: { j_wood_plank: 2, j_wood_spoon: 1, j_newspaper: 2 }, patienceBonus: 0.1, speedBonus: 0.01, repBonus: 0, color: '#8f6b47' },
    { id: 'f_fan', name: _t('工业落地扇'), pair: 40, ico: '🌀', cat: 'decor', goldCost: 220, craftCost: { j_gear: 1, scrap_wire: 1, rust_plate: 1 }, patienceBonus: 0.07, speedBonus: 0.03, repBonus: 0, color: '#c07a45' },
    { id: 'f_heater', name: _t('油桶暖炉'), pair: 42, ico: '🔥', cat: 'decor', outdoor: true, lure: 0.06, goldCost: 210, craftCost: { j_rust_bucket: 1, j_charcoal: 2 }, patienceBonus: 0.07, speedBonus: 0.01, repBonus: 0, color: '#a84d2c' },
    { id: 'f_robot', name: _t('机器人侍者像'), pair: 44, ico: '🤖', cat: 'decor', outdoor: true, lure: 0.1, goldCost: 400, craftCost: { j_gear: 2, j_steel_tray: 1 }, patienceBonus: 0.06, speedBonus: 0.03, repBonus: 2, color: '#d8cba6' },
    { id: 'f_tireflower', name: _t('轮胎花坛'), pair: 46, ico: '🌼', cat: 'decor', outdoor: true, lure: 0.06, goldCost: 130, craftCost: { j_tire_chunk: 1, wet_mud: 1, rotten_boot: 1 }, patienceBonus: 0.06, speedBonus: 0, repBonus: 0, color: '#d9705a' },
    { id: 'f_kiln', name: _t('砖砌窑炉'), pair: 48, ico: '🧱', cat: 'stove', methods: ["kiln_bake","precision_bake","solar_roast","smoke","flame"], goldCost: 420, craftCost: { j_brick: 3, j_stone_slab: 1, j_charcoal: 1, rust_plate: 1 }, patienceBonus: 0, speedBonus: 0.25, repBonus: 0, color: '#b8694a', does: _t('窑烤、烘烤、日烤、烟熏、直火') },
    { id: 'f_lampjar', name: _t('萤火虫落地灯'), pair: 50, ico: '🏮', cat: 'decor', outdoor: true, lure: 0.08, goldCost: 200, craftCost: { j_glass_jar: 1, copper_coil: 1 }, patienceBonus: 0.07, speedBonus: 0, repBonus: 1, color: '#e0b04a' },
    { id: 'f_bench', name: _t('汽车座长椅'), pair: 52, ico: '🛋️', cat: 'decor', goldCost: 400, craftCost: { tough_leather: 1, j_canvas_tarp: 1, j_rust_pipe: 2, j_spring: 1 }, patienceBonus: 0.12, speedBonus: 0.02, repBonus: 0, color: '#d9705a' },
    { id: 'f_piano', name: _t('拼装钢琴'), pair: 54, ico: '🎹', cat: 'decor', goldCost: 600, craftCost: { j_wood_plank: 3, j_spring: 3, copper_coil: 1 }, patienceBonus: 0.15, speedBonus: 0, repBonus: 4, color: '#6b4636' },
    { id: 'f_tyre', name: _t('轮胎圆桌'), pair: 57, ico: '🛞', cat: 'table', top: 41, goldCost: 140, craftCost: { j_tire_chunk: 1, rubber_tire: 1, j_wood_plank: 1 }, patienceBonus: 0.06, speedBonus: 0, repBonus: 1, color: '#5d4a45' },
    { id: 'f_roadsign', name: _t('路牌餐桌'), pair: 59, ico: '🚸', cat: 'table', top: 36, goldCost: 240, craftCost: { rust_plate: 2, j_rust_pipe: 2 }, patienceBonus: 0.1, speedBonus: 0.01, repBonus: 1, color: '#e0a53a' },
    { id: 'f_manhole', name: _t('井盖圆桌'), pair: 56, ico: '🛡️', cat: 'table', top: 40, goldCost: 280, craftCost: { rust_plate: 2, j_rope_coil: 1, copper_coil: 1 }, patienceBonus: 0.1, speedBonus: 0.02, repBonus: 0, color: '#5f7d78' },
    { id: 'f_mosaic', name: _t('彩瓷拼花桌'), pair: 58, ico: '💠', cat: 'table', top: 36, goldCost: 480, craftCost: { porcelain_plate: 1, j_ceramic_shard: 2, j_wood_plank: 2, copper_coil: 1 }, patienceBonus: 0.14, speedBonus: 0.01, repBonus: 2, color: '#d9705a' },
    { id: 'f_grill', name: _t('油桶烧烤架'), pair: 66, ico: '🍖', cat: 'stove', methods: ["flame","smoke"], goldCost: 240, craftCost: { oil_drum_lid: 1, j_charcoal: 2, j_coal_shovel: 1 }, patienceBonus: 0, speedBonus: 0.25, repBonus: 3, color: '#d9705a', does: _t('直火、烟熏') },
    { id: 'f_steamer', name: _t('竹笼蒸灶'), pair: 62, ico: '🥟', cat: 'stove', methods: ["steam","boil","water_bath"], goldCost: 240, craftCost: { cracked_pot: 1, copper_coil: 1, j_bamboo_hat: 1 }, patienceBonus: 0, speedBonus: 0.25, repBonus: 2, color: '#d9a860', does: _t('蒸、炖煮、水浴') },
    { id: 'f_wok', name: _t('鼓风炒灶'), pair: 60, ico: '🍳', cat: 'stove', methods: ["flame","pan_sear","deep_fry","boil"], goldCost: 340, craftCost: { pot_bottom: 1, j_brick: 2, j_gear: 1 }, patienceBonus: 0, speedBonus: 0.25, repBonus: 1, color: '#c8604a', does: _t('直火、煎、炸、炖煮') },
    { id: 'f_fryer', name: _t('双槽油炸炉'), pair: 64, ico: '🍟', cat: 'stove', methods: ["deep_fry","pan_sear"], goldCost: 340, craftCost: { rust_plate: 2, waste_oil: 1, j_tin_funnel: 1, copper_coil: 1 }, patienceBonus: 0, speedBonus: 0.25, repBonus: 3, color: '#e0cfa8', does: _t('炸、煎') },
    { id: 'f_solar', name: _t('聚光日烤灶'), pair: 68, ico: '🌞', cat: 'stove', methods: ["solar_roast","precision_bake","water_bath"], goldCost: 400, craftCost: { j_wood_plank: 2, broken_glass: 2, j_steel_tray: 1 }, patienceBonus: 0, speedBonus: 0.25, repBonus: 2, color: '#d9a13b', does: _t('日烤、烘烤、水浴') },
    { id: 'f_pulse', name: _t('脉冲微波柜'), pair: 70, ico: '📡', cat: 'stove', methods: ["pulse_heat","precision_bake","quantum_cook"], goldCost: 540, craftCost: { j_circuit_board: 1, old_battery: 1, broken_glass: 1 }, patienceBonus: 0, speedBonus: 0.25, repBonus: 2, color: '#6a9c90', does: _t('微波、烘烤、量子') },
    // Dark cuisine decor (gives decor score; shared DARK cap)
    { id: 'f_dark_candles',  name: _t('黑焰蜡烛台'),     pair: 76,   ico: '🕯️', cat: 'decor', goldCost: 240,  craftCost: { char_wood: 2, waste_oil: 1 },                      patienceBonus: 0, speedBonus: 0, repBonus: 1, darkLure: 0.03, darkDrain: 0.04, color: '#6b4c8a' },
    { id: 'f_specimen_jar',  name: _t('幽绿实验标本罐'), pair: 78,  ico: '🧪', cat: 'decor', goldCost: 420,  craftCost: { broken_glass: 2, acid_jelly: 1, rust_plate: 1 }, patienceBonus: 0, speedBonus: 0, repBonus: 2, darkLure: 0.05, darkDrain: 0.07, color: '#4c8f68' },
    { id: 'f_incense_skull', name: _t('骷髅怪味香炉'),   pair: 80,    ico: '💀', cat: 'decor', goldCost: 520,  craftCost: { beast_pelvis: 1, char_wood: 2, rust_powder: 2 },  patienceBonus: 0, speedBonus: 0, repBonus: 3, darkLure: 0.06, darkDrain: 0.09, color: '#7a4b7d' },
    // Ultra-rare (RARES): never made or sold. One drawing for all four sides.
    { id: 'f_starglobe', name: _t('星空玻璃球'), rare: true, pair: 72, ico: '🔮', cat: 'decor', goldCost: 3000, craftCost: {}, patienceBonus: 0.15, speedBonus: 0.01, repBonus: 3, color: '#4c4a8c' },
    { id: 'f_sakura', name: _t('末日最后一棵樱花'), rare: true, pair: 74, ico: '🌸', cat: 'decor', outdoor: true, lure: 0.14, goldCost: 3000, craftCost: {}, patienceBonus: 0.12, speedBonus: 0, repBonus: 5, color: '#e88f86' },
    { id: 'f_abyss_altar', name: _t('渊底黑晶祭坛'), rare: true, pair: 82, ico: '🔮', cat: 'decor', goldCost: 3000, craftCost: {}, patienceBonus: 0, speedBonus: 0, repBonus: 4, darkLure: 0.08, darkDrain: 0.12, color: '#4b2d6b' },
    // Rugs lie under other furniture (isRug, roomFits), so they cost no floor and bring little: each design counts once (getLayoutBonuses).
    // size: [cells along x, cells along y] at rot 0; an odd rot swaps them. rug: the cell in art/rugs.webp (k: flat texture, 10 + k: the picture for cards).
    { id: 'f_rug_sack', name: _t('麻袋门垫'), ico: '🟫', cat: 'rug', size: [1, 1], rug: 0, goldCost: 60, craftCost: { old_cloth: 1, j_rope_coil: 1 }, patienceBonus: 0.02, speedBonus: 0, repBonus: 0, color: '#a8875a' },
    { id: 'f_rug_tyre', name: _t('轮胎编圆垫'), ico: '⚫', cat: 'rug', size: [1, 1], rug: 1, goldCost: 90, craftCost: { j_tire_chunk: 1, j_rope_coil: 1 }, patienceBonus: 0.03, speedBonus: 0, repBonus: 0, color: '#4a4440' },
    { id: 'f_rug_flour', name: _t('面粉袋长条毯'), ico: '🌾', cat: 'rug', size: [1, 2], rug: 2, goldCost: 130, craftCost: { old_cloth: 2, j_newspaper: 1 }, patienceBonus: 0.04, speedBonus: 0, repBonus: 0, color: '#d8c9a3' },
    { id: 'f_rug_road', name: _t('旧路标走道毯'), ico: '🚧', cat: 'rug', size: [1, 3], rug: 3, goldCost: 220, craftCost: { rust_plate: 1, j_canvas_tarp: 1, rust_nail: 1 }, patienceBonus: 0.03, speedBonus: 0.01, repBonus: 0, color: '#e0a53a' },
    { id: 'f_rug_flower', name: _t('花布圆毯'), ico: '🌺', cat: 'rug', size: [2, 2], rug: 4, goldCost: 280, craftCost: { old_cloth: 3, j_rope_coil: 1 }, patienceBonus: 0.04, speedBonus: 0, repBonus: 1, color: '#d9705a' },
    { id: 'f_rug_army', name: _t('军绿行军毯'), ico: '🪖', cat: 'rug', size: [2, 3], rug: 5, goldCost: 340, craftCost: { j_canvas_tarp: 2, old_cloth: 1, rust_nail: 1 }, patienceBonus: 0.05, speedBonus: 0.01, repBonus: 0, color: '#6b7a45' },
    { id: 'f_rug_red', name: _t('旧世红毯'), ico: '🟥', cat: 'rug', size: [1, 4], rug: 6, goldCost: 420, craftCost: { old_cloth: 3, tough_leather: 1, j_rope_coil: 1 }, patienceBonus: 0.04, speedBonus: 0, repBonus: 2, color: '#a8333a' },
    { id: 'f_rug_hide', name: _t('变异兽毛毯'), ico: '🐾', cat: 'rug', size: [2, 2], rug: 7, goldCost: 480, craftCost: { tough_leather: 2, j_rope_coil: 1 }, patienceBonus: 0.07, speedBonus: 0, repBonus: 1, color: '#9c7a5a' },
    { id: 'f_rug_grand', name: _t('旧世大花毯'), ico: '🏵️', cat: 'rug', size: [3, 3], rug: 8, goldCost: 800, craftCost: { old_cloth: 4, tough_leather: 2, copper_coil: 1 }, patienceBonus: 0.08, speedBonus: 0, repBonus: 2, color: '#8f3f4c' },
  ];
  const RUGS = new Map(FURNITURE.filter(f => f.cat === 'rug').map(f => [f.id, f]));
  // A rug is the bottom layer of the floor: other pieces stand on it, it never blocks a path, a seat, the door, a post or the cashier.
  const isRug = x => RUGS.has(typeof x === 'string' ? x : x?.id);

  // What a piece does, in words, always from its numbers.
  for (const f of FURNITURE) f.bonusText ??= [
    f.cat === 'table' && _t('+1 座位'), f.does,
    f.speedBonus && (f.cat === 'stove' ? _t`本炉速度 +${Math.round(f.speedBonus * 100)}%` : _t`出餐 +${Math.round(f.speedBonus * 100)}%`),
    f.patienceBonus && _t`耐心消耗 -${Math.round(f.patienceBonus * 100)}%`,
    f.lure && _t`可放店外（招客 +${Math.round(f.lure * 100)}%）`,
    f.darkLure && _t`暗黑客 +${Math.round(f.darkLure * 100)}%`,
    f.darkDrain && _t`耐心消耗 +${Math.round(f.darkDrain * 100)}%`,
    f.cat === 'rug' && _t('上面还能摆家具 · 同款只算一次')
  ].filter(Boolean).join(' · ');

  const STAFF_TEMPLATES = [
    { id: 'chef_ash',    role: 'chef',   name: _t('阿灰'),     ico: '👨‍🍳', skill: 1, wage: 40,  hireFee: 80,  spriteId: 5,  desc: _t('新手废土厨工，能稳定处理基础菜品。') },
    { id: 'chef_iron',   role: 'chef',   name: _t('铁锅老周'), ico: '🍳', skill: 3, wage: 85,  hireFee: 170, spriteId: 6,  desc: _t('火候老练，能满足小有名气小馆的食客期待。') },
    { id: 'chef_ember',  role: 'chef',   name: _t('余烬艾琳'), ico: '🔥', skill: 5, wage: 150, hireFee: 300, spriteId: 7,  desc: _t('裂隙人气厨师，擅长多步繁复料理。') },
    { id: 'chef_neon',   role: 'chef',   name: _t('霓虹大师'), ico: '⚛️', skill: 7, wage: 240, hireFee: 480, spriteId: 8,  desc: _t('旧世名厨传人，能镇住挑剔的次元食客。') },
    { id: 'chef_rift',   role: 'chef',   name: _t('星尘主厨'), ico: '🌟', skill: 9, wage: 360, hireFee: 720, spriteId: 9,  desc: _t('末日米其林级传奇主厨，厨艺深不可测。') },
    { id: 'waiter_pip',  role: 'waiter', name: _t('跑腿小皮'), ico: '🏃', skill: 1, greetBonus: 4,  wage: 30,  hireFee: 60,  spriteId: 10, desc: _t('勤快送餐收桌，招呼客人延长 4 秒耐心。') },
    { id: 'waiter_mina', role: 'waiter', name: _t('笑脸米娜'), ico: '💁', skill: 2, greetBonus: 6,  wage: 65,  hireFee: 130, spriteId: 11, desc: _t('亲和力十足，招呼客人延长 6 秒耐心。') },
    { id: 'waiter_gear', role: 'waiter', name: _t('齿轮阿凯'), ico: '🤖', skill: 3, greetBonus: 8,  wage: 115, hireFee: 230, spriteId: 12, desc: _t('高速穿梭传菜与清理，招呼延长 8 秒耐心。') },
    { id: 'waiter_luna', role: 'waiter', name: _t('夜莺露娜'), ico: '🌙', skill: 4, greetBonus: 10, wage: 185, hireFee: 370, spriteId: 13, desc: _t('资深侍应领班，招呼延长 10 秒耐心。') },
    { id: 'waiter_zero', role: 'waiter', name: _t('零号管家'), ico: '🎩', skill: 5, greetBonus: 12, wage: 280, hireFee: 560, spriteId: 15, desc: _t('旧世皇家管家，招呼延长 12 秒耐心。') }
  ];

  // Pay for an hour: every level of skill costs a good deal more than the one before, as the dishes it can cook do.
  // Both jobs have 10 levels. A waiter's are half steps of the 5 they had up to v13.76: level 2n does and costs what level n did.
  const CREW_TOP = 10, WAGE = { chef: [45, 1.7], waiter: [40 / Math.sqrt(2.1), Math.sqrt(2.1)], fee: 3.2 };
  const staffWage = (role, skill, mul = 1) => Math.round(WAGE[role][0] * WAGE[role][1] ** (skill - 1) * mul);
  function getExpectedChefSkill(rep) {
    if (rep < 40) return 1;
    if (rep < 80) return 2;
    if (rep < 140) return 3;
    if (rep < 220) return 4;
    if (rep < 320) return 5;
    // Above 320 reputation guests expect at most Lv.8 (Lv.9 with the random +1), so a Lv.9–10 chef always satisfies.
    return Math.min(8, 6 + Math.floor((rep - 320) / 250));
  }
  function getQueuePatienceSec(rep) {
    return Math.round((14 + Math.min(60, (rep || 0) * 0.25)) * FAME.patience(rep));
  }

  // Only tasks that can be done again every day, for ever: nothing that ends at a top level, such as upgrades.
  const DAILY_QUEST_TEMPLATES = [
    { id: 'dq_scan',    type: 'explore_scan',    title: _t('废土巡逻扫描'),   desc: _t('巡航时扫描 3 次'), target: 3, rewardGold: 90,  rewardXp: 35, rewardEnergy: 2 },
    { id: 'dq_capture', type: 'capture',         title: _t('裂隙物资回收'),   desc: _t('成功捕获 4 件物资'),     target: 4, rewardGold: 130, rewardXp: 50, rewardEnergy: 2 },
    { id: 'dq_cook',    type: 'cook_dish',       title: _t('末日料理研发'),   desc: _t('在实验室出菜 1 道'),     target: 1, rewardGold: 150, rewardXp: 45, rewardEnergy: 1 },
    { id: 'dq_serve',   type: 'serve_customer',  title: _t('废土餐厅接待'),   desc: _t('成功接待 5 位顾客用餐'), target: 5, rewardGold: 160, rewardXp: 40, rewardEnergy: 2 },
    { id: 'dq_trade',   type: 'trade_merchant',  title: _t('荒原商队交易'),   desc: _t('与旅游商人完成 1 次交易'), target: 1, rewardGold: 120, rewardXp: 35, rewardEnergy: 1 },
    { id: 'dq_gold',    type: 'earn_gold',       title: _t('日进斗金'),       desc: _t('餐厅营业累计赚取 200 金币'), target: 200, rewardGold: 140, rewardXp: 40, rewardEnergy: 1 },
    { id: 'dq_furn',    type: 'place_furniture', title: _t('餐厅空间布置'),   desc: _t('制作或摆放 1 件餐厅家具'), target: 1, rewardGold: 140, rewardXp: 35, rewardEnergy: 2 },
    { id: 'dq_fight',   type: 'win_fight',       title: _t('废土清剿行动'),   desc: _t('打赢 2 场战斗，遇袭、遗迹和首领都算'), target: 2, rewardGold: 180, rewardXp: 50, rewardEnergy: 2 },
    { id: 'dq_chest',   type: 'chest_open',      title: _t('撬开裂隙宝箱'),   desc: _t('巡航时打开 1 个宝箱，宝箱怪也算'), target: 1, rewardGold: 130, rewardXp: 45, rewardEnergy: 2 },
    // needs: only for players who have it. A door of their own comes with the first visit to the duel page.
    { id: 'dq_duel',    type: 'duel_play',       title: _t('刀工切磋'),       desc: _t('踢馆或练习 1 场'), target: 1, rewardGold: 120, rewardXp: 35, rewardEnergy: 1, needs: 'duel' }
  ];

  // 42 Wasteland Materials: Meat, Seafood, Fungi/Plants, Seasonings (Liquid/Powder), Junk/Vessels/Utensil Raw Parts
  // Note: pollution (0..100) and edibleRange [minChar, maxChar] are HIDDEN from the player during gameplay!
  const ITEMS = {
    // ---- 1. 肉类多阶谱系 (6) ----
    rotten_beef:   { name: _t('腐烂牛碎肉'), ico: '🥩', cat: 'meat', tier: 0, shape: [[0,0],[1,0]], charLimit: 450, edibleRange: [260, 410], ediblePeak: 330, pollution: 62, desc: _t('散发酸臭的碎肉，必须充分高温杀菌才能勉强入口。') },
    mutant_rat:    { name: _t('变异鼠腿'),   ico: '🍗', cat: 'meat', tier: 0, shape: [[0,0],[0,1],[1,1]], charLimit: 500, edibleRange: [220, 440], ediblePeak: 340, pollution: 42, desc: _t('带骨鼠腿，焦脆后意外还行。') },
    jerky_beef:    { name: _t('风干废土牛肉'), ico: '🥓', cat: 'meat', tier: 1, shape: [[0,0],[1,0],[2,0]], charLimit: 580, edibleRange: [120, 500], ediblePeak: 300, pollution: 18, desc: _t('盐腌风干的坚韧肉条，容错较高。') },
    monster_loin:  { name: _t('未知怪物里脊'), ico: '🍖', cat: 'meat', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 680, edibleRange: [280, 560], ediblePeak: 420, pollution: 38, desc: _t('带着紫色筋膜的厚切异兽肉，火候刚好时鲜美惊人。') },
    mutant_wagyu:  { name: _t('霜降突变和牛'), ico: '🥩', cat: 'meat', tier: 2, shape: [[0,0],[1,0]], charLimit: 640, edibleRange: [180, 480], ediblePeak: 320, pollution: 14, desc: _t('辐射催生出大理石纹脂肪的珍稀牛肉。') },
    pure_wagyu:    { name: _t('纯净旧时代和牛'), ico: '🥩', cat: 'meat', tier: 3, shape: [[0,0],[1,0]], charLimit: 720, edibleRange: [80, 620], ediblePeak: 300, pollution: 2, desc: _t('封存于冷库胶囊的旧世界顶级和牛，几乎零污染。') },
    // +12 肉类
    roach_skewer:  { name: _t('烤巨蟑肉串'),   ico: '🪳', cat: 'meat', tier: 0, shape: [[0,0],[1,0],[2,0]], charLimit: 390, edibleRange: [210, 360], ediblePeak: 280, pollution: 54, desc: _t('串烤甲虫肉，嘎嘣脆但别想来源。') },
    canned_spam:   { name: _t('过期午餐肉块'), ico: '🥫', cat: 'meat', tier: 0, shape: [[0,0],[1,0]], charLimit: 520, edibleRange: [90, 460], ediblePeak: 260, pollution: 28, desc: _t('保质期写着 2019 年的方罐头肉。') },
    dog_rib:       { name: _t('废土野犬排'),   ico: '🦴', cat: 'meat', tier: 1, shape: [[0,0],[1,0],[1,1]], charLimit: 560, edibleRange: [180, 480], ediblePeak: 330, pollution: 25, desc: _t('带骨肋排，啃起来很有韧劲。') },
    boar_belly:    { name: _t('辐射野猪腩'),   ico: '🥓', cat: 'meat', tier: 1, shape: [[0,0],[1,0],[2,0]], charLimit: 610, edibleRange: [170, 520], ediblePeak: 340, pollution: 21, desc: _t('三层肥瘦相间的长条五花腩。') },
    deer_tongue:   { name: _t('奇异鹿舌'),     ico: '👅', cat: 'meat', tier: 1, shape: [[0,0],[1,0]], charLimit: 490, edibleRange: [150, 410], ediblePeak: 270, pollution: 16, desc: _t('软嫩滑弹，切片煎烤极佳。') },
    crow_wing:     { name: _t('双头鸦翅尖'),   ico: '🍗', cat: 'meat', tier: 0, shape: [[0,0],[0,1]], charLimit: 440, edibleRange: [190, 380], ediblePeak: 290, pollution: 37, desc: _t('小巧翅尖，容易烤焦。') },
    sludge_liver:  { name: _t('浊泥兽肝'),     ico: '🫀', cat: 'meat', tier: 1, shape: [[0,0],[1,0]], charLimit: 470, edibleRange: [160, 360], ediblePeak: 250, pollution: 46, desc: _t('粉嫩但毒素较高，建议配黑蒜汁或腌制。') },
    chitin_wing:   { name: _t('甲壳虫翅肉'),   ico: '🦗', cat: 'meat', tier: 1, shape: [[0,0],[1,0],[2,0],[1,1]], charLimit: 530, edibleRange: [220, 450], ediblePeak: 330, pollution: 29, desc: _t('带翼肌腱，油炸后像薯片。') },
    titan_bone:    { name: _t('巨兽骨髓段'),   ico: '🦴', cat: 'meat', tier: 2, shape: [[0,0],[0,1],[0,2]], charLimit: 740, edibleRange: [260, 620], ediblePeak: 430, pollution: 19, desc: _t('粗壮骨段，烤化骨髓满屋飘香。') },
    cyber_bacon:   { name: _t('合成培根片'),   ico: '🥓', cat: 'meat', tier: 2, shape: [[0,0],[1,0]], charLimit: 550, edibleRange: [110, 460], ediblePeak: 280, pollution: 9, desc: _t('旧时代细胞培养培根，低污染。') },
    frost_venison: { name: _t('极地奇鹿排'),   ico: '🥩', cat: 'meat', tier: 2, shape: [[0,0],[1,0]], charLimit: 650, edibleRange: [140, 500], ediblePeak: 310, pollution: 11, desc: _t('零下冰层冻存的鹿肉排。') },
    phoenix_egg:   { name: _t('双黄变异巨蛋'), ico: '🥚', cat: 'meat', tier: 3, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 580, edibleRange: [60, 480], ediblePeak: 220, pollution: 4, desc: _t('传说级巨蛋，几乎零污染且极香。') },

    // ---- 2. 水产多阶谱系 (6) ----
    rad_fish:      { name: _t('辐射烂鱼'),   ico: '🐟', cat: 'sea', tier: 0, shape: [[0,0],[1,0],[2,0]], charLimit: 420, edibleRange: [240, 390], ediblePeak: 310, pollution: 68, desc: _t('眼珠发绿的腐败鱼，直接吃极危险。') },
    rust_loach:    { name: _t('铁锈泥鳅'),   ico: '🪱', cat: 'sea', tier: 0, shape: [[0,0],[1,0]], charLimit: 460, edibleRange: [180, 410], ediblePeak: 290, pollution: 35, desc: _t('钻在废水沟里的泥鳅，带一点铁腥味。') },
    glow_shrimp:   { name: _t('荧光河虾'),   ico: '🦐', cat: 'sea', tier: 1, shape: [[0,0],[1,0]], charLimit: 500, edibleRange: [150, 420], ediblePeak: 270, pollution: 22, desc: _t('外壳微发光的细长河虾，快煎或水煮皆可。') },
    mutant_squid:  { name: _t('变异深海鱿'), ico: '🦑', cat: 'sea', tier: 2, shape: [[0,0],[0,1],[0,2]], charLimit: 560, edibleRange: [190, 460], ediblePeak: 310, pollution: 26, desc: _t('弹牙的长鱿鱼。') },
    crystal_crab:  { name: _t('结晶帝王蟹'), ico: '🦀', cat: 'sea', tier: 2, shape: [[0,0],[2,0],[0,1],[1,1],[2,1]], charLimit: 660, edibleRange: [240, 540], ediblePeak: 380, pollution: 20, desc: _t('大蟹，甲壳含矿物质但蟹肉甘甜。') },
    pure_salmon:   { name: _t('净水白银鲑'), ico: '🐟', cat: 'sea', tier: 3, shape: [[0,0],[1,0],[2,0],[3,0],[1,1],[2,1]], charLimit: 620, edibleRange: [40, 520], ediblePeak: 240, pollution: 3, desc: _t('极地地下水脉幸存的纯净鲑鱼。') },
    // +12 水产
    acid_jelly:    { name: _t('酸液水母'),     ico: '🪼', cat: 'sea', tier: 0, shape: [[0,0],[1,0],[1,1]], isLiquid: true, charLimit: 360, edibleRange: [170, 310], ediblePeak: 240, pollution: 58, desc: _t('半透明水母，化开自带汁水。') },
    oil_clam:      { name: _t('油污河蚬'),     ico: '🐚', cat: 'sea', tier: 0, shape: [[0,0]], charLimit: 430, edibleRange: [200, 370], ediblePeak: 280, pollution: 49, desc: _t('河蚬，开口才算熟。') },
    rust_snail:    { name: _t('铁壳田螺'),     ico: '🐌', cat: 'sea', tier: 0, shape: [[0,0]], charLimit: 480, edibleRange: [220, 420], ediblePeak: 320, pollution: 41, desc: _t('硬壳螺，耐烤。') },
    neon_eel:      { name: _t('荧光鳗鱼'),     ico: '🐍', cat: 'sea', tier: 1, shape: [[0,0],[1,0],[2,0],[3,0]], charLimit: 540, edibleRange: [180, 450], ediblePeak: 310, pollution: 24, desc: _t('超长鳗鱼，肉嫩油润。') },
    wire_octopus:  { name: _t('电线章鱼须'),   ico: '🐙', cat: 'sea', tier: 1, shape: [[0,0],[1,0],[2,0],[1,1]], charLimit: 520, edibleRange: [160, 430], ediblePeak: 290, pollution: 27, desc: _t('弹牙触须，烤焦前都很脆。') },
    mud_frog:      { name: _t('废水牛蛙腿'),   ico: '🐸', cat: 'sea', tier: 1, shape: [[0,0],[0,1],[1,1]], charLimit: 500, edibleRange: [170, 430], ediblePeak: 300, pollution: 29, desc: _t('肉质紧实的蛙腿。') },
    salt_kelp:     { name: _t('盐沼海带结'),   ico: '🌿', cat: 'sea', tier: 0, shape: [[0,0],[0,1]], charLimit: 410, edibleRange: [80, 340], ediblePeak: 200, pollution: 17, desc: _t('咸海带，炖汤鲜度极佳。') },
    glass_prawn:   { name: _t('琉璃盲虾'),     ico: '🦐', cat: 'sea', tier: 2, shape: [[0,0],[1,0]], charLimit: 490, edibleRange: [120, 390], ediblePeak: 240, pollution: 12, desc: _t('地下暗河的晶莹虾。') },
    steel_turtle:  { name: _t('铁甲泥龟肉'),   ico: '🐢', cat: 'sea', tier: 2, shape: [[0,0],[1,0]], charLimit: 690, edibleRange: [260, 580], ediblePeak: 420, pollution: 23, desc: _t('厚实龟肉，适合炖煮。') },
    abyss_scallop: { name: _t('深渊巨扇贝'),   ico: '🦪', cat: 'sea', tier: 2, shape: [[0,0],[1,0],[0,1]], charLimit: 530, edibleRange: [130, 410], ediblePeak: 260, pollution: 14, desc: _t('贝柱，鲜甜弹嫩。') },
    amber_caviar:  { name: _t('琥珀鱼子酱'),   ico: '🟠', cat: 'sea', tier: 3, shape: [[0,0]], charLimit: 420, edibleRange: [0, 260], ediblePeak: 90, pollution: 2, desc: _t('传说珍馐，轻涂或低温极鲜。') },
    glacier_uni:   { name: _t('冰川海胆黄'),   ico: '🦔', cat: 'sea', tier: 3, shape: [[0,0]], charLimit: 400, edibleRange: [0, 240], ediblePeak: 80, pollution: 3, desc: _t('入口即化的顶级海胆。') },

    // ---- 3. 菌植多阶谱系 (6) ----
    mold_moss:     { name: _t('发霉苔藓'),   ico: '🦠', cat: 'plant', tier: 0, shape: [[0,0]], charLimit: 320, edibleRange: [180, 290], ediblePeak: 230, pollution: 52, desc: _t('潮湿墙角刮下的绿苔，不烤透会拉肚子。') },
    acid_herb:     { name: _t('酸雨苦菜'),   ico: '🥬', cat: 'plant', tier: 0, shape: [[0,0],[1,0]], charLimit: 380, edibleRange: [100, 320], ediblePeak: 200, pollution: 30, desc: _t('被酸雨洗礼过的苦菜。') },
    deer_mushroom: { name: _t('奇异鹿香绒菇'), ico: '🍄', cat: 'plant', tier: 1, shape: [[0,0],[1,0]], charLimit: 520, edibleRange: [140, 440], ediblePeak: 280, pollution: 19, desc: _t('长在奇异鹿背上的宽伞香菇，自带奇异奶香。') },
    glow_spore_cap:{ name: _t('荧光孢子伞'), ico: '🍄', cat: 'plant', tier: 2, shape: [[0,0],[0,1]], charLimit: 480, edibleRange: [160, 380], ediblePeak: 260, pollution: 44, desc: _t('致幻又鲜美的高毒菌类，需要精准火候。') },
    sweet_tuber:   { name: _t('突变甜根薯'), ico: '🍠', cat: 'plant', tier: 1, shape: [[0,0],[1,0]], charLimit: 600, edibleRange: [180, 540], ediblePeak: 350, pollution: 8, desc: _t('地下生长的低污染块茎，烤熟极甜。') },
    ruin_truffle:  { name: _t('废墟白松露'), ico: '🧄', cat: 'plant', tier: 3, shape: [[0,0]], charLimit: 540, edibleRange: [20, 400], ediblePeak: 180, pollution: 1, desc: _t('传说级的芳香菌。') },
    // +12 菌植
    rad_turnip:    { name: _t('辐射大萝卜'),   ico: '🥕', cat: 'plant', tier: 0, shape: [[0,0],[0,1],[0,2]], charLimit: 510, edibleRange: [130, 440], ediblePeak: 280, pollution: 22, desc: _t('粗萝卜，煮汤抗饿。') },
    thorn_cactus:  { name: _t('刺梨仙人掌'),   ico: '🌵', cat: 'plant', tier: 0, shape: [[0,0],[0,1],[1,1]], charLimit: 460, edibleRange: [150, 390], ediblePeak: 260, pollution: 19, desc: _t('多汁仙人掌，火烤去刺后微酸。') },
    ash_bamboo:    { name: _t('灰烬竹笋'),     ico: '🎋', cat: 'plant', tier: 1, shape: [[0,0],[0,1]], charLimit: 540, edibleRange: [160, 470], ediblePeak: 310, pollution: 13, desc: _t('脆笋，切片炒肉一绝。') },
    smog_onion:    { name: _t('毒雾洋葱'),     ico: '🧅', cat: 'plant', tier: 0, shape: [[0,0]], charLimit: 430, edibleRange: [110, 360], ediblePeak: 230, pollution: 28, desc: _t('呛鼻洋葱，能压住腐肉味。') },
    rust_potato:   { name: _t('铁皮土豆'),     ico: '🥔', cat: 'plant', tier: 0, shape: [[0,0]], charLimit: 580, edibleRange: [190, 510], ediblePeak: 350, pollution: 14, desc: _t('耐烤块茎，烤熟绵密。') },
    blue_corn:     { name: _t('荧光玉米棒'),   ico: '🌽', cat: 'plant', tier: 1, shape: [[0,0],[1,0],[2,0]], charLimit: 520, edibleRange: [140, 440], ediblePeak: 290, pollution: 16, desc: _t('玉米棒，烤至金黄甜香。') },
    spore_lotus:   { name: _t('废池莲藕'),     ico: '🪷', cat: 'plant', tier: 1, shape: [[0,0],[1,0]], charLimit: 560, edibleRange: [170, 470], ediblePeak: 310, pollution: 20, desc: _t('多孔莲藕，炖炸皆宜。') },
    ember_pepper:  { name: _t('余烬灯笼椒'),   ico: '🫑', cat: 'plant', tier: 1, shape: [[0,0]], charLimit: 450, edibleRange: [90, 370], ediblePeak: 220, pollution: 12, desc: _t('甜脆彩椒。') },
    velvet_ear:    { name: _t('黑木绒耳'),     ico: '🍄', cat: 'plant', tier: 2, shape: [[0,0]], charLimit: 490, edibleRange: [120, 400], ediblePeak: 250, pollution: 15, desc: _t('小片胶质菌耳，滑嫩爽口。') },
    crystal_melon: { name: _t('水晶冰瓜'),     ico: '🍈', cat: 'plant', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], isLiquid: true, charLimit: 410, edibleRange: [0, 310], ediblePeak: 120, pollution: 7, desc: _t('清甜多汁瓜，切开自带果露。') },
    star_berry:    { name: _t('星尘莓果串'),   ico: '🍇', cat: 'plant', tier: 2, shape: [[0,0],[0,1]], isLiquid: true, charLimit: 380, edibleRange: [0, 290], ediblePeak: 110, pollution: 5, desc: _t('紫晶莓果，微甜低毒。') },
    golden_matsutake:{ name: _t('旧世金松茸'), ico: '🍄', cat: 'plant', tier: 3, shape: [[0,0],[0,1]], charLimit: 550, edibleRange: [40, 420], ediblePeak: 200, pollution: 1, desc: _t('传说级芳香松茸，几近零污染。') },

    // ---- 4. 液体 & 粉粒调味素材 (10, isSeasoning: true) ----
    acid_rain:     { name: _t('浑浊酸雨水'), ico: '💧', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 300, edibleRange: [120, 260], ediblePeak: 200, pollution: 48, desc: _t('带酸度的末日雨水，能去腥但有污染。') },
    waste_oil:     { name: _t('废机油滴'),   ico: '🛢️', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 700, edibleRange: [280, 320], ediblePeak: 300, pollution: 85, desc: _t('工业机油！油炸桶原料，极高污染。') },
    rust_powder:   { name: _t('生锈铁粉'),   ico: '🟤', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 999, edibleRange: [400, 440], ediblePeak: 420, pollution: 58, desc: _t('铁锈磨成的粉，暗黑料理常客。') },
    ash_salt:      { name: _t('骨灰粗盐'),   ico: '🧂', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 900, edibleRange: [0, 800], ediblePeak: 200, pollution: 15, desc: _t('提鲜必备粗盐，安全区间很宽。') },
    rad_chili:     { name: _t('辐射辣粉'),   ico: '🌶️', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 620, edibleRange: [80, 520], ediblePeak: 280, pollution: 22, desc: _t('火辣提味粉，遮盖腐味神器。') },
    black_garlic:  { name: _t('发酵黑蒜汁'), ico: '🧄', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 550, edibleRange: [40, 450], ediblePeak: 220, pollution: 10, desc: _t('浓郁蒜香汁液，还能降一点食材浊气。') },
    old_soy:       { name: _t('旧时代酱油'), ico: '🍾', cat: 'season', tier: 2, shape: [[0,0],[0,1]], isSeasoning: true, isLiquid: true, charLimit: 600, edibleRange: [20, 500], ediblePeak: 240, pollution: 4, desc: _t('珍藏的瓶装酱油，零腥增鲜。') },
    wild_honey:    { name: _t('野花蜜露'),   ico: '🍯', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 480, edibleRange: [0, 380], ediblePeak: 160, pollution: 3, desc: _t('末日蜂巢产出的甘甜蜜露。') },
    monster_broth: { name: _t('浓缩怪物高汤'), ico: '🥣', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 680, edibleRange: [120, 580], ediblePeak: 340, pollution: 24, desc: _t('浓稠鲜汤，入锅即成汤菜。') },
    stardust_sugar:{ name: _t('星尘糖霜'),   ico: '✨', cat: 'season', tier: 3, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 500, edibleRange: [0, 420], ediblePeak: 150, pollution: 0, desc: _t('纯净甜味结晶粉，几乎无污染。') },
    // +12 调味 (液体 & 粉粒)
    vinegar_dregs: { name: _t('工业醋精液'),   ico: '🧪', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 420, edibleRange: [60, 340], ediblePeak: 190, pollution: 44, desc: _t('刺鼻酸醋液，能勉强压制腐臭。') },
    coal_ash:      { name: _t('草木黑灰粉'),   ico: '⬛', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 999, edibleRange: [150, 700], ediblePeak: 350, pollution: 34, desc: _t('烤炉刮下的灰粉，吸附少许异味。') },
    rust_brine:    { name: _t('锈水卤汁'),     ico: '🪣', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 500, edibleRange: [120, 420], ediblePeak: 260, pollution: 52, desc: _t('偏咸带铁锈的废卤水。') },
    spore_oil:     { name: _t('荧光菇油'),     ico: '🫒', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 620, edibleRange: [80, 520], ediblePeak: 280, pollution: 20, desc: _t('菌伞榨出的香油，煎烤增香。') },
    smoked_paprika:{ name: _t('烟熏红椒粉'),   ico: '🌶️', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 580, edibleRange: [40, 480], ediblePeak: 240, pollution: 11, desc: _t('烟熏干椒研磨的红粉。') },
    cheese_dust:   { name: _t('陈年奶酪粉'),   ico: '🧀', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 520, edibleRange: [20, 420], ediblePeak: 200, pollution: 8, desc: _t('咸香浓郁的芝士粉末。') },
    rice_wine:     { name: _t('地窖浑米酒'),   ico: '🍶', cat: 'season', tier: 1, shape: [[0,0],[0,1]], isSeasoning: true, isLiquid: true, charLimit: 460, edibleRange: [40, 380], ediblePeak: 190, pollution: 9, desc: _t('瓶装米酒，去腥提鲜。') },
    wasabi_paste:  { name: _t('变异山葵泥'),   ico: '🟢', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 440, edibleRange: [0, 320], ediblePeak: 130, pollution: 14, desc: _t('冲鼻辛辣泥，配海鲜极佳。') },
    truffle_oil:   { name: _t('黑松露油'),     ico: '🍾', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 560, edibleRange: [0, 440], ediblePeak: 180, pollution: 3, desc: _t('高级香油，点滴提魂。') },
    bone_marrow_oil:{ name: _t('精炼骨髓膏'),  ico: '🧈', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 600, edibleRange: [60, 500], ediblePeak: 260, pollution: 7, desc: _t('浓香动物油脂膏。') },
    nectar_glaze:  { name: _t('黄金焦糖露'),   ico: '🍯', cat: 'season', tier: 3, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 510, edibleRange: [40, 410], ediblePeak: 210, pollution: 1, desc: _t('传说级亮面糖浆。') },
    pure_sea_salt: { name: _t('纯净海晶盐'),   ico: '🧂', cat: 'season', tier: 3, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 950, edibleRange: [0, 880], ediblePeak: 220, pollution: 0, desc: _t('零污染晶盐，百搭提鲜。') },

    // ---- 5. 末日杂物 / 器皿 / 厨具原素材 (14) ----
    rotten_boot:   { name: _t('烂靴子'),     ico: '🥾', cat: 'junk', tier: 0, shape: [[0,0],[0,1],[1,1]], holdsLiquid: true, charLimit: 620, edibleRange: [410, 435], ediblePeak: 422, pollution: 74, desc: _t('破皮靴！可盛液体，也勉强能啃出一点焦香。') },
    cracked_bowl:  { name: _t('破瓷碗'),     ico: '🥣', cat: 'junk', tier: 0, shape: [[0,0],[1,0]], holdsLiquid: true, charLimit: 950, edibleRange: [880, 900], ediblePeak: 890, pollution: 65, desc: _t('带缺口的瓷碗，能盛汤，也是研钵/陶罐材料。') },
    guitar_case:   { name: _t('残旧吉他箱'), ico: '🎸', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1],[0,2],[1,2],[0,3],[1,3]], holdsLiquid: false, charLimit: 540, edibleRange: [390, 410], ediblePeak: 400, pollution: 68, desc: _t('大琴箱，适合干菜大拼盘器皿。') },
    rust_plate:    { name: _t('生锈铁板'),   ico: '🔩', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: false, charLimit: 999, edibleRange: [950, 960], ediblePeak: 955, pollution: 82, desc: _t('厚铁板，打造煎板、煮锅与烘烤机的关键材料。') },
    tough_leather: { name: _t('干硬牛皮革'), ico: '🟫', cat: 'junk', tier: 0, shape: [[0,0],[1,0]], holdsLiquid: false, charLimit: 580, edibleRange: [380, 415], ediblePeak: 398, pollution: 48, desc: _t('硬皮料，烧到特定焦度像超硬肉干。') },
    wet_mud:       { name: _t('湿泥土块'),   ico: '🪨', cat: 'junk', tier: 0, shape: [[0,0]], holdsLiquid: false, charLimit: 800, edibleRange: [510, 530], ediblePeak: 520, pollution: 70, desc: _t('泥块，可做叫花鸡式裹泥（或直接当暗黑食材）。') },
    old_cloth:     { name: _t('旧棉布'),     ico: '🧶', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[0,1]], holdsLiquid: false, charLimit: 360, edibleRange: [290, 305], ediblePeak: 298, pollution: 55, desc: _t('不锁水的布垫，摆液体菜会自动渗干。') },
    banana_leaf:   { name: _t('大芭蕉叶'),   ico: '🍃', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[2,0]], holdsLiquid: false, charLimit: 340, edibleRange: [150, 220], ediblePeak: 185, pollution: 16, desc: _t('天然叶盘！不锁液，但清香且微可食。') },
    scrap_wire:    { name: _t('废电线'),     ico: '🔌', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[1,1]], holdsLiquid: false, charLimit: 920, edibleRange: [890, 900], ediblePeak: 895, pollution: 92, desc: _t('电路废线，制作烘烤机与冰柜的必备配件。') },
    broken_glass:  { name: _t('碎玻璃片'),   ico: '🪟', cat: 'junk', tier: 0, shape: [[0,0],[0,1]], holdsLiquid: false, charLimit: 980, edibleRange: [960, 965], ediblePeak: 962, pollution: 96, desc: _t('极危险尖锐物，冰柜隔热窗素材。') },
    char_wood:     { name: _t('烧焦木块'),   ico: '🪵', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[2,0]], holdsLiquid: false, charLimit: 400, edibleRange: [240, 260], ediblePeak: 250, pollution: 44, desc: _t('燃料木块，制作铁板和研钵的手柄材料。') },
    old_battery:   { name: _t('旧电池'),     ico: '🔋', cat: 'junk', tier: 2, shape: [[0,0],[0,1]], holdsLiquid: false, charLimit: 880, edibleRange: [850, 860], ediblePeak: 855, pollution: 98, desc: _t('高污染电池，用于组装温控烘烤机与冰柜。') },
    pot_bottom:    { name: _t('破铁锅底'),   ico: '🍳', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1],[2,1]], holdsLiquid: true, charLimit: 999, edibleRange: [940, 955], ediblePeak: 948, pollution: 78, desc: _t('带柄锅底，可作器皿，也是煮锅/油炸桶核心。') },
    empty_can:     { name: _t('空罐头盒'),   ico: '🥫', cat: 'junk', tier: 0, shape: [[0,0],[0,1]], holdsLiquid: true, charLimit: 960, edibleRange: [920, 930], ediblePeak: 925, pollution: 72, desc: _t('小巧金属罐，可以直接拿来装热汤。') },
    // +12 末日杂物 / 器皿 / 原料
    rust_helmet:   { name: _t('生锈钢盔'),     ico: '🪖', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: true, charLimit: 999, edibleRange: [950, 960], ediblePeak: 955, pollution: 80, desc: _t('军用钢盔！倒扣过来能装一大锅汤。') },
    broken_kettle: { name: _t('缺口铝水壶'),   ico: '🫖', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[1,1]], holdsLiquid: true, charLimit: 940, edibleRange: [900, 910], ediblePeak: 905, pollution: 75, desc: _t('旧水壶，能盛液体。') },
    tin_lunchbox:  { name: _t('瘪掉铁饭盒'),   ico: '🍱', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[2,0]], holdsLiquid: true, charLimit: 950, edibleRange: [910, 920], ediblePeak: 915, pollution: 68, desc: _t('长饭盒，两边扣子还能用。') },
    beast_pelvis:  { name: _t('巨兽骨盆皿'),   ico: '🦴', cat: 'junk', tier: 2, shape: [[0,0],[2,0],[0,1],[1,1],[2,1]], holdsLiquid: true, charLimit: 880, edibleRange: [820, 840], ediblePeak: 830, pollution: 42, desc: _t('大骨盆，废土豪华汤盆！') },
    cracked_pot:   { name: _t('裂纹砂锅'),     ico: '🍲', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: true, charLimit: 920, edibleRange: [860, 875], ediblePeak: 868, pollution: 45, desc: _t('砂锅，保温且可盛汤。') },
    plastic_bottle:{ name: _t('切半塑料瓶'),   ico: '🧴', cat: 'junk', tier: 0, shape: [[0,0],[0,1]], holdsLiquid: true, charLimit: 320, edibleRange: [260, 270], ediblePeak: 265, pollution: 88, desc: _t('廉价盛液器皿，别拿去火烤！') },
    oil_drum_lid:  { name: _t('油桶铁圆盖'),   ico: '🛞', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: false, charLimit: 999, edibleRange: [950, 958], ediblePeak: 954, pollution: 86, desc: _t('扁平铁盖，适合干菜大拼盘。') },
    porcelain_plate:{ name: _t('缺角白瓷盘'),  ico: '🍽️', cat: 'junk', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: false, charLimit: 960, edibleRange: [910, 920], ediblePeak: 915, pollution: 18, desc: _t('旧时代白瓷平盘，干干净净的摆菜器皿。') },
    rust_nail:     { name: _t('弯铁钉堆'),     ico: '📌', cat: 'junk', tier: 0, shape: [[0,0]], holdsLiquid: false, charLimit: 999, edibleRange: [980, 985], ediblePeak: 982, pollution: 94, desc: _t('尖锐废钉，暗黑料理界传闻能补铁。') },
    rubber_tire:   { name: _t('焦黑轮胎皮'),   ico: '⚫', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[2,0]], holdsLiquid: false, charLimit: 660, edibleRange: [480, 500], ediblePeak: 490, pollution: 90, desc: _t('橡胶条，咬起来像无限耐嚼的口香糖。') },
    cardboard_box: { name: _t('湿塌纸板片'),   ico: '📦', cat: 'junk', tier: 0, shape: [[0,0],[1,0]], holdsLiquid: false, charLimit: 310, edibleRange: [220, 235], ediblePeak: 228, pollution: 52, desc: _t('纸板，烧透了全成灰。') },
    copper_coil:   { name: _t('废旧铜丝团'),   ico: '➰', cat: 'junk', tier: 1, shape: [[0,0],[0,1]], holdsLiquid: false, charLimit: 970, edibleRange: [930, 940], ediblePeak: 935, pollution: 84, desc: _t('导电铜丝。') },
  };

  // Utensils crafted strictly from raw materials in warehouse
  // Special finds retain the cooking and inventory rules of their food family.
  for (const [id, base, tier, name, ico, desc] of [
    ['ember_heart','rotten_beef',4,_t('赤焰兽心'),'🫀',_t('炙烤后会渗出辛香的赤色油脂。')],
    ['sunfin','rad_fish',4,_t('绯日鳍鱼'),'🐟',_t('鳞片在暗处泛着落日般的红光。')],
    ['lava_cap','deer_mushroom',4,_t('熔岩伞菇'),'🍄',_t('伞盖下藏着细小的炽热晶粒。')],
    ['rift_steak','rotten_beef',5,_t('虚空星纹肉'),'🥩',_t('紫色纹路会随炉火缓慢移动。')],
    ['nebula_eel','rad_fish',5,_t('星云鳗'),'🪼',_t('肉质半透明，带有深海的咸香。')],
    ['moon_bloom','deer_mushroom',5,_t('紫月夜蕈'),'🪻',_t('只在裂隙深处开出紫色的花。')]
  ]) {
    ITEMS[id] = { ...ITEMS[base], tier, name, ico, desc, pollution: tier === 5 ? 0 : 5 };
  }

  const UTENSILS = [
    {
      id: 'torch', name: _t('原始火把'), ico: '🔥', starter: true, goldCost: 0,
      desc: _t('初始厨具：点一次开始直火炙烤（300焦/秒），再点一次停止。'),
      cost: {},
      methods: [{ id: 'flame', name: _t('直火炙烤'), kind: 'manual_heat', rate: 300, limitMult: 1.0, setsLiquid: false }]
    },
    {
      id: 'hands', name: _t('徒手处理'), ico: '🧤', starter: true, goldCost: 0,
      desc: _t('初始手法：涂抹酱料不加焦度；简易腌制只加一点焦度。'),
      cost: {},
      methods: [
        { id: 'coat', name: _t('徒手涂抹'), kind: 'instant', charDelta: 0, pollMult: 1.0, widen: 10 },
        { id: 'quick_cure', name: _t('简易腌制'), kind: 'instant', charDelta: 25, pollMult: 0.9, widen: 20 }
      ]
    },
    {
      id: 'iron_plate', name: _t('破铁煎板'), ico: '🍳', starter: false, goldCost: 45,
      desc: _t('生锈铁板+烧焦木块：中速铁板煎制（140焦/秒），更好控火。'),
      cost: { rust_plate: 1, char_wood: 1 },
      methods: [{ id: 'pan_sear', name: _t('铁板煎制'), kind: 'manual_heat', rate: 140, limitMult: 1.1, setsLiquid: false }]
    },
    {
      id: 'boil_pot', gift: 'f_gas_range', name: _t('拼装煮锅'), ico: '🍲', starter: false, goldCost: 70,
      desc: _t('破铁锅底+生锈铁板：水煮炖煮（90焦/秒），耐焦上限 ×1.3 且产出带汤汁，相反的特性会在汤里抵消。'),
      cost: { pot_bottom: 1, rust_plate: 1 },
      methods: [{ id: 'boil', name: _t('水煮炖煮'), kind: 'manual_heat', rate: 90, limitMult: 1.3, cancels: true, setsLiquid: true }]
    },
    {
      id: 'fry_drum', name: _t('废土油炸桶'), ico: '🛢️', starter: false, goldCost: 110,
      desc: _t('破铁锅底+废机油滴：高温油炸（220焦/秒），大幅拓宽酥脆可食区间。'),
      cost: { pot_bottom: 1, waste_oil: 1 },
      methods: [{ id: 'deep_fry', name: _t('高温油炸'), kind: 'manual_heat', rate: 220, limitMult: 1.15, pollAdd: 6, widen: 45, setsLiquid: false }]
    },
    {
      id: 'oven', gift: 'f_reactor_oven', name: _t('温控烘烤机'), ico: '♨️', starter: false, goldCost: 180,
      desc: _t('铁板+旧电池+废电线：可设定精确目标焦度，自动停火！'),
      cost: { rust_plate: 1, old_battery: 1, scrap_wire: 1 },
      methods: [{ id: 'precision_bake', name: _t('精准烘烤'), kind: 'target_heat', limitMult: 1.2 }]
    },
    {
      id: 'freezer', name: _t('旧时代冰柜'), ico: '❄️', starter: false, goldCost: 220,
      desc: _t('旧电池+废电线+碎玻璃：急速冷冻，使食材耐焦上限 ×1.5 并降温。'),
      cost: { old_battery: 1, scrap_wire: 1, broken_glass: 1 },
      methods: [{ id: 'freeze', name: _t('急速冷冻'), kind: 'instant', charDelta: -80, limitMult: 1.5, pollMult: 0.92, widen: 15 }]
    },
    {
      id: 'mortar', name: _t('研钵搅拌器'), ico: '🥣', starter: false, goldCost: 90,
      desc: _t('破瓷碗+烧焦木块：把锅里的素材磨成细粉，口感变糯；也能糅合搅拌，让相反的特性抵消。'),
      cost: { cracked_bowl: 1, char_wood: 1 },
      methods: [{ id: 'grind', name: _t('研磨粉碎'), kind: 'instant', charDelta: 15, makesSeasoning: true, setsLiquid: false, widen: 25 },
        { id: 'meld', name: _t('糅合搅拌'), kind: 'instant', charDelta: 0, cancels: true, setsLiquid: false }]
    },
    {
      id: 'jar', name: _t('腌渍陶罐'), ico: '🏺', starter: false, goldCost: 95,
      desc: _t('破瓷碗+旧棉布：深度腌制去毒，降低 25% 污染值并软化怪异素材，相反的特性会抵消。'),
      cost: { cracked_bowl: 1, old_cloth: 1 },
      methods: [{ id: 'deep_pickle', name: _t('深度腌制'), kind: 'instant', charDelta: 40, pollMult: 0.75, widen: 40, cancels: true }]
    },
    {
      id: 'smoker', gift: 'f_barrel_stove', name: _t('铁皮烟熏箱'), ico: '💨', starter: false, goldCost: 140,
      desc: _t('空罐头盒+烧焦木块：慢速烟熏（75焦/秒），增香并延长耐焦。'),
      cost: { empty_can: 2, char_wood: 2 },
      methods: [{ id: 'smoke', name: _t('慢火烟熏'), kind: 'manual_heat', rate: 75, limitMult: 1.25, widen: 35, setsLiquid: false }]
    },
    {
      id: 'steamer', name: _t('多层铝蒸笼'), ico: '🥟', starter: false, goldCost: 160,
      desc: _t('缺口铝水壶+大芭蕉叶：温和蒸汽（65焦/秒），降低 12% 污染并保持嫩度。'),
      cost: { broken_kettle: 1, banana_leaf: 2 },
      methods: [{ id: 'steam', name: _t('蒸汽慢蒸'), kind: 'manual_heat', rate: 65, limitMult: 1.35, pollMult: 0.88, widen: 30, setsLiquid: true }]
    },
    {
      id: 'sousvide', name: _t('恒温水浴机'), ico: '🌡️', starter: false, goldCost: 340,
      desc: _t('缺口铝水壶+旧电池+废电线：低温精准水浴，可设定焦度并产出嫩滑汤汁，相反的特性会抵消。'),
      cost: { broken_kettle: 1, old_battery: 1, scrap_wire: 2 },
      methods: [{ id: 'water_bath', name: _t('低温慢煮'), kind: 'target_heat', limitMult: 1.4, pollMult: 0.9, widen: 35, cancels: true, setsLiquid: true }]
    },
    {
      id: 'microwave', name: _t('改装微波箱'), ico: '📡', starter: false, goldCost: 290,
      desc: _t('旧电池+废旧铜丝团+生锈铁板：超快脉冲加热（340焦/秒），适合极限抢火候。'),
      cost: { old_battery: 2, copper_coil: 1, rust_plate: 1 },
      methods: [{ id: 'pulse_heat', name: _t('脉冲微波'), kind: 'manual_heat', rate: 340, limitMult: 1.05, widen: 20, setsLiquid: false }]
    },
    {
      id: 'cryo', name: _t('液氮速冻筒'), ico: '🧊', starter: false, goldCost: 420,
      desc: _t('空罐头盒+旧电池+碎玻璃：极寒结晶，耐焦上限 ×1.8 并大幅降温。'),
      cost: { empty_can: 2, old_battery: 2, broken_glass: 2 },
      methods: [{ id: 'cryo_blast', name: _t('极寒急冻'), kind: 'instant', charDelta: -140, limitMult: 1.8, pollMult: 0.85, widen: 25 }]
    },
    {
      id: 'solar', name: _t('聚光太阳能灶'), ico: '☀️', starter: false, goldCost: 260,
      desc: _t('碎玻璃片+油桶铁圆盖：聚焦日光炙烤（120焦/秒），几乎零额外污染。'),
      cost: { broken_glass: 2, oil_drum_lid: 1 },
      methods: [{ id: 'solar_roast', name: _t('日光聚焦'), kind: 'manual_heat', rate: 120, limitMult: 1.2, pollMult: 0.85, widen: 30 }]
    },
    {
      id: 'centrifuge', name: _t('废土离心萃取仪'), ico: '🧬', starter: false, goldCost: 560,
      desc: _t('废旧铜丝团+旧电池+切半塑料瓶：高速脱毒萃取，降低 35% 污染值！'),
      cost: { copper_coil: 2, old_battery: 2, plastic_bottle: 1 },
      methods: [{ id: 'purify_spin', name: _t('离心脱毒'), kind: 'instant', charDelta: 10, pollMult: 0.65, widen: 45 }]
    },
    {
      id: 'kiln', name: _t('耐火砖窑炉'), ico: '🧱', starter: false, goldCost: 480,
      desc: _t('裂纹砂锅+生锈铁板+烧焦木块：高温窑烤（180焦/秒），大幅拓宽硬质素材可食区。'),
      cost: { cracked_pot: 1, rust_plate: 2, char_wood: 2 },
      methods: [{ id: 'kiln_bake', name: _t('高温窑烤'), kind: 'manual_heat', rate: 180, limitMult: 1.45, widen: 60 }]
    },
    {
      id: 'quantum', name: _t('裂隙量子料理台'), ico: '⚛️', starter: false, goldCost: 1200,
      desc: _t('旧电池×3+废旧铜丝团×2+碎玻璃×2：设定任意目标焦度，污染降 30%，还会补上一种已知喜欢的口感！'),
      cost: { old_battery: 3, copper_coil: 2, broken_glass: 2 },
      methods: [{ id: 'quantum_cook', name: _t('量子精控'), kind: 'target_heat', limitMult: 1.7, pollMult: 0.7, widen: 65 }]
    }
  ];

  const SIM_SCENES = [
    { id: 'neon_puddle', name: _t('积水冷光'), bg: ['#133c55', '#1d6b7d', '#091826'], mode: 'smooth_cool' },
    { id: 'moss_wall',   name: _t('苔藓砖墙'), bg: ['#214e35', '#466d3e', '#122117'], mode: 'rough_green' },
    { id: 'rust_scrap',  name: _t('锈铁废墟'), bg: ['#5e3322', '#7a4928', '#221512'], mode: 'high_contrast' },
    { id: 'dark_alley',  name: _t('暗巷黑角'), bg: ['#1a162b', '#12131f', '#07080d'], mode: 'dark_noise' },
    { id: 'chalk_table', name: _t('灰白石桌'), bg: ['#8b929a', '#63686f', '#383c42'], mode: 'matte_mid' },
    { id: 'bright_sun',  name: _t('强光白墙'), bg: ['#dce2e8', '#b8c0c8', '#89929c'], mode: 'bright_glare' }
  ];

  const CUSTOMER_TYPES = [
    { id: 'scavenger', name: _t('拾荒老兵'), ico: '🪖' },
    { id: 'courier',   name: _t('废土信使'), ico: '🧥' },
    { id: 'mutant',    name: _t('荧光旅人'), ico: '🧪' },
    { id: 'mechanic',  name: _t('机甲技师'), ico: '🔧' },
    { id: 'hermit',    name: _t('荒原隐士'), ico: '🕯️' },
  ];

  function getItemBasePrice(id) {
    const def = ITEMS[id];
    if (!def) return 10;
    const tierBase = def.curio ? 2900 : [14, 34, 80, 190, 500, 1200][def.tier] || 14;      // a copy of a curio food is worth more than any VI food
    const catMult = def.cat === 'junk' ? 0.85 : (def.cat === 'season' ? 0.9 : 1.1);
    return Math.round(tierBase * catMult);
  }

  function getMerchantSellPrice(itemId, merchantLv) {
    const base = getItemBasePrice(itemId);
    const lvDef = MERCHANT_LEVELS[Math.max(0, Math.min(MERCHANT_LEVELS.length - 1, (merchantLv || 1) - 1))];
    return Math.max(8, Math.round(base * lvDef.sellMult));
  }

  function getMerchantBuyPrice(itemId, merchantType) {
    const def = ITEMS[itemId];
    const base = getItemBasePrice(itemId);
    const m = MERCHANT_TYPES.find(t => t.id === (merchantType && merchantType.id ? merchantType.id : merchantType)) || MERCHANT_TYPES[0];
    const isSpec = m.specialty === 'all' || (def && def.cat === m.specialty);
    const mult = isSpec ? m.buySpecialty : m.buyOther;
    return Math.max(1, Math.round(base * mult));
  }

  // What a dish sells for, as a share of what its food costs at a fair price: 110% with one star, 5% more for each further one (135% with
  // the sixth: the five ultra-rare dishes of the collection, and the rare lab dish that earns it).
  // Fine food must be cooked well: every star below what its tier asks for takes 10% off, so spoiled gold food sells at a loss.
  const dishWorth = materials => Object.entries(materials || {}).reduce((sum, [id, qty]) => sum + getItemBasePrice(id) * (qty || 1), 0);
  const STARS_ASKED = [0, 0, 1, 2, 3, 3];
  const STARS_TOP = 6, SIX_PRICE = 4590;
  function dishRate(edibleStars, materials) {
    const stars = Math.max(0, Math.min(STARS_TOP, edibleStars || 0)), worth = dishWorth(materials);
    const tier = worth ? Math.round(Object.entries(materials).reduce((sum, [id, qty]) => sum + getItemBasePrice(id) * (qty || 1) * (ITEMS[id]?.tier || 0), 0) / worth) : 0;
    return (stars ? 1.05 + stars * .05 : .8) - Math.max(0, STARS_ASKED[tier] - stars) * .1;
  }
  function calcSuggestedPrice(edibleStars, steps, isUR, materials) {
    const worth = dishWorth(materials);
    const price = stars => Math.max(1, Math.round(worth ? worth * dishRate(stars, materials) : 12 + (stars || 0) * 20));
    // The sixth star of a lab dish never lifts it above the dearest ultra-rare dish, nor puts it below its own price at 5 stars.
    return edibleStars > 5 && !isUR ? Math.max(price(5), Math.min(price(6), SIX_PRICE)) : price(edibleStars);
  }

  function getMaxAcceptablePrice(rep) {
    return 28 + Math.round(rep * 1.9);
  }

  // Reputation brings guests: this many an hour for the whole diner. Tables only decide how many of them find a seat.
  const FOOTFALL = {
    visitSec: 60,          // about how long one guest keeps a table, from the door to the wiped table
    perHour: rep => Math.max(240, 45 * Math.pow(rep || 0, .38)),
    rival: .3,             // share of passers-by who try for an empty table that someone else is already walking to
    // Nobody joins a line that a diner of this size cannot seat in good time.
    queueMax: (rep, tables = 99) => Math.min(12, 3 + Math.floor((rep || 0) / 60), tables + 1)
  };
  // Each guest waiting inside for a table makes the patience of those being served run 20% faster, twice as fast at most.
  const CROWD = { rush: waiting => 1 + Math.min(1, waiting * .2) };
  // Waiters with nothing at all to do go out to the door, `max` at a time, after `rest` seconds without work; the way there takes about `walk`.
  // While one stands there more guests come (`lure`, by level, on top of the furniture) and the queue gets patience back instead of losing it:
  // `calm` times as fast as it would run down, also by level: a waiter of level 2 half as fast, one of level 10 a little faster. The second waiter adds half as much. Back over half, a guest forgets the long wait.
  const DOOR = {
    max: 2, rest: 2, walk: 3, lure: skill => (4 + Math.max(1, Math.min(CREW_TOP, skill || 1))) / 100, calm: skill => (35 + 7.5 * Math.max(1, Math.min(CREW_TOP, skill || 1))) / 100,
    // What the waiters at the door do together, from their levels, best first.
    // times: 2 while 迎宾小飞 stands there (the best a single employee can do).
    work: (skills, times = 1) => skills.slice().sort((a, b) => b - a).slice(0, DOOR.max).reduce((sum, skill, i) => ({ lure: sum.lure + DOOR.lure(skill) / (i + 1) * times, calm: sum.calm + DOOR.calm(skill) / (i + 1) * times }), { lure: 0, calm: 0 }),
    // One second at the door for a guest in the queue. Returns true when patience has run out.
    wait(g, calm) {
      const step = 100 / Math.max(1, g.patienceSec);
      g.patienceLeft = Math.max(0, Math.min(g.patienceMax, g.patienceLeft + (calm > 0 ? step * calm : -step)));
      if (g.patienceLeft <= g.patienceMax / 3) g.unhappy = true;
      else if (calm > 0 && g.patienceLeft >= g.patienceMax / 2) g.unhappy = false;
      return g.patienceLeft <= 0;
    }
  };
  // In a famous diner some guests take their time and pay more: 5% of them at 1000 reputation, half at 10000 and above.
  const LINGER = { chance: rep => Math.min(.5, (rep || 0) / 20000), eat: 28, spread: 13, pay: 1.1 };
  const POISON_REP = 10;
  // Reputation works like a restaurant rating. The last `guests` guests give a score of 0 to 100: dishes (up to 50, by the stars each guest ate:
  // `points`), satisfaction (up to 30: no slip counts 1, one slip half, more slips, leaving angry or falling ill nothing) and decor (up to 20: half
  // the sum of the decor of the different pieces that stand in the diner). The score says what reputation the diner deserves (`deserved`: 60 is
  // 4000, 80 is 20000, 100 is `top`), and after every guest the reputation moves a little towards it, up or down (`pull`). Falling, it loses at most
  // `dayShare` of what it had when the day began. It never falls below `floor`; nothing raises it above `top`.
  const FAME = {
    floor: 20, top: 100000, guests: 300, dayShare: .05,
    points: [0, 10, 20, 28, 36, 43, 50],
    // One guest in state.ratings is one of these marks: 3 x (stars eaten + 1) + 0, 1 or 2 for satisfaction 1, .5 or 0. Stars -1: nothing eaten.
    marks: 'abcdefghijklmnopqrstuvwx',
    content: (slips, gone) => gone || slips >= 2 ? 0 : slips ? .5 : 1,
    mark: (stars, happy) => FAME.marks[3 * (stars == null || stars < 0 ? 0 : Math.min(6, Math.round(stars)) + 1) + (happy >= 1 ? 0 : happy > 0 ? 1 : 2)],
    // { dish, happy, decor, score, n } of a string of marks and the decor sum. Nobody yet: dishes and satisfaction 0.
    rate(ratings, decorSum) {
      let n = 0, ate = 0, points = 0, happy = 0;
      for (const ch of String(ratings || '')) {
        const k = FAME.marks.indexOf(ch);
        if (k < 0) continue;
        n++; happy += [1, .5, 0][k % 3];
        if (k >= 3) { ate++; points += FAME.points[Math.floor(k / 3) - 1]; }
      }
      const dish = ate ? points / ate : 0, glad = n ? 30 * happy / n : 0, decor = Math.min(20, Math.max(0, decorSum || 0) / 2);
      return { dish, happy: glad, decor, score: dish + glad + decor, n };
    },
    // The part of the score that is furthest from its best: 'dish', 'happy' or 'decor'.
    weakest: r => [['dish', 50 - r.dish], ['happy', 30 - r.happy], ['decor', 20 - r.decor]].reduce((a, b) => b[1] > a[1] + 1e-9 ? b : a)[0],
    deserved: score => Math.max(FAME.floor, Math.min(FAME.top, Math.round(160 * 5 ** (score / 20 - 1)))),
    score: rep => rep > 0 ? Math.max(0, Math.min(100, 20 * (1 + Math.log(rep / 160) / Math.log(5)))) : 0,
    // The change after one guest; fractions are rounded by chance where it is used.
    pull: (rep, score) => 2 * (score - FAME.score(rep)) / 20,
    // The dish stars a guest expects: those whose points fill what the reputation promises beyond full satisfaction and decor (score - 50), at most 5.
    expect(rep) {
      const p = FAME.score(rep || 0) - 50, t = FAME.points;
      if (p <= 0) return 0;
      for (let s = 1; s <= 5; s++) if (p <= t[s]) return s - 1 + (p - t[s - 1]) / (t[s] - t[s - 1]);
      return 5;
    },
    // Guests of a famous diner wait longer for everything: a table, their food and the bill. Twice as long at a score of 100.
    patience: rep => 1 + FAME.score(rep || 0) / 100,
    // Once: a new dish of 0 to 6 stars, at most `newDishPerDay` a
    // day; the same foods with the same methods never count twice, the same
    // foods (seasoning left out) at most `sameFoods` times. A recipe that is learned: collection recipes by rarity I to VI.
    newDish: [0, 2, 4, 8, 15, 25, 25], newDishPerDay: 3, sameFoods: 2,
    recipe: [3, 6, 10, 16, 25, 40]
  };
  // The cashier always stands on the tile right behind the counter: rot 0 faces +x, so its back is -x.
  // Room geometry is independent of the packed shape in the exploration box.
  // x,y is always the minimum corner. The long rail runs along +y at rotation 0.
  const LONG = new Set(['f_counter', 'f_aquarium', 'f_trophy_shelf', 'f_bench', 'f_piano']);
  function footprint({id, rot = 0}) {
    const rug = RUGS.get(id);
    if (rug) return rot % 2 ? [rug.size[1], rug.size[0]] : [rug.size[0], rug.size[1]];
    if (LONG.has(id)) return rot % 2 ? [2, 1] : [1, 2];
    return [1, 1];
  }
  function covers(n, x, y) {
    const [w,h] = footprint(n);
    return x >= n.x && x < n.x+w && y >= n.y && y < n.y+h;
  }
  function floorCells(n) {
    const [w,h] = footprint(n);
    return Array.from({length:w*h}, (_,i) => [n.x + i%w, n.y + Math.floor(i/w)]);
  }
  function roomDoor(fl, front) {
    const left = front?.doorSide === 'L', len = left ? fl.cols : fl.rows;
    const margin = Math.min([2,4].includes(front?.style) ? 1 : .7, len/2-.1);
    const pos = Math.floor(margin + Math.max(0,Math.min(1,front?.door ?? .5)) * (len-2*margin));
    return left ? [pos,fl.rows-1] : [fl.cols-1,pos];
  }
  // Two layers: rugs on the floor, everything else on top. A piece only meets pieces of its own layer; a rug may also lie
  // on the door cell, a post or the cashier's cell.
  function roomFits(n, fl, layout, posts, front, except) {
    const ct = layout.find(a => a.id === 'f_counter' && a !== except);
    const cash = ct && cashierTile(ct);
    const [doorX,doorY] = roomDoor(fl, front);
    const solid = !isRug(n);
    return floorCells(n).every(([x,y]) =>
      Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < fl.cols && y < fl.rows &&
      !(solid && cash && cash.x === x && cash.y === y) &&
      !(solid && x === doorX && y === doorY) &&
      !(solid && Object.values(posts || {}).some(p => p && p.x === x && p.y === y)) &&
      !layout.some(a => a !== except && isRug(a) !== solid && covers(a,x,y)));
  }
  // How many pieces (and the cashier's cell) nobody can walk up to from the door.
  function cutOff(layout, fl, front) {
    const solid = layout.filter(n => !isRug(n)), taken = new Set(solid.flatMap(n => floorCells(n).map(c => c.join())));
    const around = ([x,y]) => [[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
    const door = roomDoor(fl,front), seen = new Set([door.join()]), todo = [door];
    while (todo.length) for (const c of around(todo.pop())) {
      const k = c.join();
      if (c[0] >= 0 && c[1] >= 0 && c[0] < fl.cols && c[1] < fl.rows && !taken.has(k) && !seen.has(k)) { seen.add(k); todo.push(c); }
    }
    const till = cashierTile(layout.find(n => n.id === 'f_counter'));
    return solid.filter(n => !floorCells(n).some(c => around(c).some(a => seen.has(a.join())))).length + (seen.has(till.x+','+till.y) ? 0 : 1);
  }
  // The cash desk is always out and needs the cell behind it too. It took one cell before. The first time an old diner
  // loads with the wider desk, it moves to the nearest place that keeps every piece in the room and reachable; a piece
  // under it moves aside, and goes back to stock only when there is no room. After that only an overlap moves it.
  function seatCounter(ct, fl, layout, posts, front, inventory, stored) {
    const fresh = !ct.wide, others = layout.filter(n => n !== ct);
    ct.wide = 1;
    const cells = Array.from({length: fl.cols*fl.rows}, (_,i) => ({x:i%fl.cols,y:Math.floor(i/fl.cols)}));
    const nearest = n => { const dist = p => Math.abs(p.x-n.x)+Math.abs(p.y-n.y); return [...cells].sort((a,b) => dist(a)-dist(b)); };
    let best;
    for (const p of nearest(ct)) {
      for (let turn = 0; turn < 4; turn++) {
        const c = {...ct,...p,rot: ((ct.rot || 0)+turn)%4}, t = cashierTile(c);
        if (!roomFits(c,fl,[],posts,front) || t.x < 0 || t.y < 0 || t.x >= fl.cols || t.y >= fl.rows) continue;
        const under = others.filter(a => !isRug(a) && (covers(a,t.x,t.y) || floorCells(c).some(([x,y]) => covers(a,x,y))));   // the desk and its cashier stand on rugs
        const room = [c, ...others.filter(a => !under.includes(a))], aside = [], lost = [];
        for (const n of under) {
          const before = fresh ? cutOff(room,fl,front) : 0;
          let spot, any;
          for (const q of nearest(n)) {
            for (const r of [0,1]) {
              const m = {...n,...q,rot: ((n.rot || 0)+r)%4};
              if (!roomFits(m,fl,room,posts,front)) continue;
              any ||= m;
              if (!fresh || cutOff([...room,m],fl,front) <= before) spot = m;
              if (spot) break;
            }
            if (spot) break;
          }
          spot ||= any;
          if (spot) { room.push(spot); aside.push([n,spot]); } else lost.push(n);
        }
        const score = [lost.length + (fresh ? cutOff(room,fl,front) : 0), lost.length, under.length];
        if (!best || (score[0]-best.score[0] || score[1]-best.score[1] || score[2]-best.score[2]) < 0) best = { c, t, aside, lost, score };
      }
      if (best && !best.score.some(Boolean)) break;
    }
    if (!best) return 0;
    for (const out of best.lost) {
      stored.add(out);
      if (inventory) inventory[out.id] = (inventory[out.id] || 0)+1;
    }
    for (const [n,m] of best.aside) Object.assign(n,m);
    for (const r of Object.keys(posts || {})) if (posts[r]?.x === best.t.x && posts[r]?.y === best.t.y) posts[r] = null;
    const moved = best.c.x !== ct.x || best.c.y !== ct.y || best.c.rot !== (ct.rot || 0);
    if (moved) Object.assign(ct,best.c);
    return best.aside.length + (moved ? 1 : 0);
  }
  // Reserve valid placements before finding a home for displaced pieces.
  // Preserve ordering: table indices are referenced by open tickets.
  function fitLargePieces(layout, fl, posts, front, inventory) {
    const pending = [], stored = new Set();
    const ct = layout.find(n => n.id === 'f_counter');
    const shifted = ct ? seatCounter(ct, fl, layout, posts, front, inventory, stored) : 0;
    const fixed = layout.filter(n => !stored.has(n) && (n === ct || footprint(n).every(v => v === 1)));
    for (const n of layout) {
      if (fixed.includes(n) || stored.has(n)) continue;
      if (roomFits(n,fl,fixed,posts,front)) fixed.push(n);
      else pending.push(n);
    }
    for (const n of pending) {
      const spots = Array.from({length: fl.cols*fl.rows}, (_,i) => ({x:i%fl.cols,y:Math.floor(i/fl.cols)}));
      const dist = p => Math.abs(p.x-n.x)+Math.abs(p.y-n.y);
      spots.sort((a,b) => dist(a)-dist(b));
      let placed = false;
      for (const p of spots) {
        for (const turn of [0,1]) {
          const candidate = {...n,...p,rot: ((n.rot || 0)+turn)%4};
          if (!roomFits(candidate,fl,fixed,posts,front)) continue;
          Object.assign(n,candidate);
          fixed.push(n);
          placed = true;
          break;
        }
        if (placed) break;
      }
      if (!placed) {
        stored.add(n);
        if (inventory) inventory[n.id] = (inventory[n.id] || 0)+1;
      }
    }
    return { layout:layout.filter(n => !stored.has(n)), moved:fixed.filter(n => pending.includes(n)).length+shifted, stored:stored.size };
  }
  const COUNTER_BACK = [[-1, 0], [0, -1], [1, 0], [0, 1]];
  const cashierTile = node => { const [dx, dy] = COUNTER_BACK[((node.rot || 0) % 4 + 4) % 4]; return { x: node.x + dx, y: node.y + dy }; };
  // Where the cook works: in front of the stove, the side its face shows.
  const stoveTile = node => cashierTile({ ...node, rot: (node.rot || 0) + 2 });
  const GUESTS = { quick: .4, wish: .35, leave: .6, wishes: ['meat', 'sea', 'plant'], names: { meat: _t('肉类'), sea: _t('水产'), plant: _t('菌植') } };
  // Gentle price-elasticity order weights by a dish's highest-tier ingredient: I-IV daily dishes 1.0, V (gold) 0.5, VI (red) 0.3, with a copied curio food 0.1.
  const ORDER_WEIGHT = [1, 1, 1, 1, .5, .3], CURIO_WEIGHT = .1;
  function dishOrderWeight(dish) {
    let top = 0;
    for (const id of Object.keys(dish?.materials || {})) {
      if (ITEMS[id]?.curio) return CURIO_WEIGHT;
      const t = ITEMS[id]?.tier || 0;
      if (t > top) top = t;
    }
    return ORDER_WEIGHT[top] ?? 1;
  }
  // While the game is closed or in the background: after a short grace the diner runs at a quarter of its pace, for one night at most.
  // wear: staff on duty tire every so many minutes, so nobody who starts rested quits over a single night away.
  const AWAY = { maxHours: 8, rate: .25, keen: .4, grace: 60, wear: 3 };   // keen: the pace with a waiter who minds the diner (看店老憨)
  // Seconds at the stove: one step takes 5, every further step 3 more. Chef level and equipment shorten it, down to 1.
  const cookBase = steps => 2 + 3 * steps;
  function getCookSeconds(steps, speedMult = 1) {
    return Math.max(1, Math.round(cookBase(steps) * speedMult));
  }
  // The current chef tier sets the promise at order time. Equipment changes work time only.
  function chefSpeed(level) {
    return Math.max(.2, 1 - (level - 1) * .08);
  }
  function patienceSeconds(steps, level, rep = 0) {
    return Math.round((Math.ceil(getCookSeconds(steps, chefSpeed(level)) * 1.5) + 5) * FAME.patience(rep));    // room to carry the dish over: a meal made without delay is never late
  }
  // What a dish is worth, and the most it sells for: its food and its stars decide (dishRate).
  // What v13.58 suggested. A saved price equal to it was never touched by the player and moves on to the new one.
  // The rule it follows only knew 0 to 5 stars, so a sixth star counts as the fifth here (the price a v13.58 save could have saved).
  function oldSuggestedPrice(d) {
    const s = Math.max(0, Math.min(5, d.edibleStars || 0));
    return Math.max(12, Math.round(dishWorth(d.materials) * [.45, .65, .95, 1.25, 1.55, 1.9][s]) + s * 16 + s * s * 5 + (d.steps || 1) * 3 + (d.isUR ? 55 : 0));
  }
  function getDishMaxPrice(dish) {
    return calcSuggestedPrice(dish.edibleStars || 0, dish.steps, !!dish.isUR, dish.materials);
  }
  // The highest price the owner may ask now: what the dish is worth, and never above what this reputation can sell.
  function getPriceLimit(dish, rep) {
    return Math.min(getDishMaxPrice(dish), getMaxAcceptablePrice(rep || 0));
  }
  // What a dish costs now. The price the owner set is kept, so it comes back when lost reputation is regained.
  function getMenuPrice(dish, entry, rep) {
    return Math.max(1, Math.min(getPriceLimit(dish, rep), Math.floor(Number(entry?.price)) || 20));
  }
  // Entry fees are flat, set against what the level yields (YIELD). Defeat losses still depend on reputation.
  function getSpecialScanCost(lv) {
    return getExploreLevelDef(lv).fee || 0;
  }
  function getDefeatLoss(lv, rep) {
    return { gold: Math.ceil(getMaxAcceptablePrice(rep) * lv / 2), items: (2 + lv) * FOUND[lv - 1] };
  }

  function getRepTitle(rep) {
    if (rep >= 220) return _t('末日米其林');
    if (rep >= 140) return _t('次元名厨馆');
    if (rep >= 80)  return _t('裂隙人气店');
    if (rep >= 40)  return _t('废土小馆');
    return _t('荒原路边摊');
  }
  // Small things stack high, big things hardly: pieces in one stack by the cells they take.
  const STACK = { 1: 500, 2: 400, 3: 300, 4: 200, 6: 100, 8: 50 };
  function getStackCap(itemId) {
    const def = ITEMS[itemId] || goodsDef(itemId);
    return def ? STACK[def.shape.length] : 1;
  }

  function isVessel(itemId) {
    if (itemId?.endsWith('__up')) itemId=itemId.slice(0,-4);
    const def = ITEMS[itemId];
    if (!def) return false;
    return !!def.holdsLiquid || !!def.isDryVessel || itemId === 'guitar_case' || itemId === 'banana_leaf' || itemId === 'old_cloth' || itemId === 'oil_drum_lid' || itemId === 'porcelain_plate';
  }

  function normalizeShape(cells) {
    let minX = Infinity, minY = Infinity;
    for (const [x, y] of cells) { if (x < minX) minX = x; if (y < minY) minY = y; }
    const out = cells.map(([x, y]) => [x - minX, y - minY]);
    out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    return out;
  }
  function rotateShape(cells) { return normalizeShape(cells.map(([x, y]) => [-y, x])); }
  function flipShape(cells)   { return normalizeShape(cells.map(([x, y]) => [-x, y])); }
  function shapeBounds(cells) {
    let w = 0, h = 0;
    for (const [x, y] of cells) { if (x + 1 > w) w = x + 1; if (y + 1 > h) h = y + 1; }
    return { w, h };
  }


  // ---- Things in the storage box that are not cooking materials (v13.15).
  // furn:<id> a finished piece of furniture, plan:<id> its blueprint, sup:<id> a field supply.
  // Furniture goes to the diner's stock when the box is sent home; a learned blueprint lets the player make that piece
  // from materials alone, without gold, at the diner or in the field.
  // Cells by outline: tables and the rug lie, tall pieces stand, lamps and signs are narrow, small pieces are square. Nothing takes more than 8 cells.
  const FURN_CELLS = { f_carpet_rug: [3, 2], f_neon_sign: [1, 2], f_shroom_lamp: [1, 2], f_cactus: [1, 2], f_fan: [1, 2], f_lampjar: [1, 2], f_starglobe: [1, 2], f_sakura: [2, 2],
    f_potted_moss: [2, 2], f_rust_cat: [2, 2], f_coffee: [2, 2], f_spool: [2, 2], f_tireflower: [2, 2],
    // Rugs travel rolled up: the longer the rug, the longer the roll.
    f_rug_sack: [2, 1], f_rug_tyre: [2, 2], f_rug_flour: [3, 1], f_rug_road: [3, 1], f_rug_flower: [3, 2], f_rug_army: [3, 2], f_rug_red: [4, 1], f_rug_hide: [3, 2], f_rug_grand: [4, 2] };
  const furnSize = f => FURN_CELLS[f.id] || (f.cat === 'table' ? [3, 2] : [2, 3]);
  const rect = ([w, h]) => Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]);
  const costTier = gold => gold < 100 ? 0 : gold < 250 ? 1 : gold < 500 ? 2 : 3;
  const SUPPLIES = {
    booster: { name: _t('信号增幅器'), ico: '📡', tier: 2, desc: _t('使用：接下来 3 次扫描，最高品质的机会加大。') }
  };
  function goodsDef(id) {
    const [kind, ref] = String(id).split(':');
    if (kind === 'sup' && SUPPLIES[ref]) return { ...SUPPLIES[ref], kind, ref, cat: 'goods', shape: [[0, 0]] };
    const f = (kind === 'furn' || kind === 'plan') && FURNITURE.find(x => x.id === ref && x.id !== 'f_counter');
    if (!f) return null;
    const tier = costTier(f.goldCost);
    if (kind === 'plan') return { kind, ref, cat: 'goods', tier, shape: rect([1, 2]), ico: '📜', name: _t`图纸：${f.name}`,
      desc: _t('学会后，只用材料就能做这件家具，不用付金币。在收纳箱里也能做。') };
    return { kind, ref, cat: 'goods', tier, shape: rect(furnSize(f)), ico: f.ico, name: f.name,
      desc: _t`${f.bonusText}。把收纳箱传送到仓库后，放进布置库存。` };
  }
  // ---- Field equipment. Its level counts in every ring fight: AR ambushes and map battles.
  const GEAR = {
    weapon: { name: _t('拼装铁铲'), ico: '🔨', max: 5, text: lv => _t`战斗时按中范围 +${lv * 5}%，攻击力 +${tenth(lv * WEAPON_ATTACK)}（右手武器更强时用武器的）` },
    armor: { name: _t('锅盖护甲'), ico: '🛡️', max: 5, text: lv => _t`每场战斗前 ${armorGuard(lv)} 次失误不扣心（上身装备更强时用装备的）` }
  };
  function armorGuard(lv) { return lv >= 5 ? 3 : lv >= 3 ? 2 : lv >= 1 ? 1 : 0; }
  // ---- 10-slot equipment. Old GEAR levels stay as a fallback for the weapon (handR) and armour (body) slots.
  const EQUIP_SLOTS = [
    { id: 'head', name: _t('头部'), ico: '🪖' }, { id: 'body', name: _t('上身'), ico: '🦺' }, { id: 'legs', name: _t('下装'), ico: '👖' },
    { id: 'boots', name: _t('战靴'), ico: '🥾' }, { id: 'gloves', name: _t('手套'), ico: '🧤' }, { id: 'handL', name: _t('左手持物'), ico: '🛡️' },
    { id: 'handR', name: _t('右手持物'), ico: '🔧' }, { id: 'acc1', name: _t('饰品 I'), ico: '💍' }, { id: 'acc2', name: _t('饰品 II'), ico: '🧿' },
    { id: 'pet', name: _t('伴物'), ico: '🤖' }
  ];
  const EQUIP_ITEMS = {};
  // Attack of gear is kept to a tenth of a point. Every source of it was cut by three tenths after v13.44; rolled pieces from before (without v) are cut when a save is loaded.
  const tenth = n => Math.round(n * 10) / 10, WEAPON_ATTACK = 2.1, GEAR_CUT = .7;
  const cutGear = it => !it || !it.rolled || it.v >= 2 ? it : { ...it, dmg: tenth((it.dmg || 0) * GEAR_CUT), petDmg: tenth((it.petDmg || 0) * GEAR_CUT), v: 2 };
  // [id, slot, name, ico, tier, stats, gold, materials, desc]
  [
    ['scrap_helm', 'head', _t('废铁头盔'), '🪖', 1, { guard: 1 }, 80, { rust_helmet: 1, rust_plate: 1 }, _t('敲扁的铁桶，起码挡得住第一下。')],
    ['rad_goggles', 'head', _t('防辐射护目镜'), '🥽', 2, { crit: .04, arc: .03 }, 180, { broken_glass: 2, j_mask_shell: 1 }, _t('看得清弱点，判定环略宽。')],
    ['pot_vest', 'body', _t('锅盖背心'), '🦺', 1, { guard: 1 }, 100, { j_skillet_lid: 2, old_cloth: 1 }, _t('前胸后背各绑一个锅盖。')],
    ['plate_coat', 'body', _t('铆钉重甲'), '🛡️', 3, { guard: 2, lives: 1 }, 420, { rust_plate: 4, tough_leather: 2 }, _t('沉，但是真的扛揍。')],
    ['patch_pants', 'legs', _t('补丁工装裤'), '👖', 1, { arc: .02, guard: 0 }, 70, { old_cloth: 1, j_plastic_bag: 1 }, _t('口袋很多，动作很顺。')],
    ['rivet_greaves', 'legs', _t('铆钉护腿'), '🦵', 2, { guard: 1, dmg: .7 }, 190, { rust_plate: 2, tough_leather: 1 }, _t('护腿上的铆钉也能当武器。')],
    ['rubber_boots', 'boots', _t('胶底雨靴'), '🥾', 1, { arc: .03 }, 70, { j_old_shoe_r: 1, old_cloth: 1 }, _t('踩稳了，判定环更宽。')],
    ['spring_boots', 'boots', _t('弹簧战靴'), '👢', 2, { crit: .03, comboDmg: .01 }, 210, { copper_coil: 2, tough_leather: 1 }, _t('连击越久，脚步越轻快。')],
    ['work_gloves', 'gloves', _t('帆布手套'), '🧤', 1, { dmg: .7 }, 60, { j_cloth_glove: 1, old_cloth: 1 }, _t('握得紧，出手也稳。')],
    ['wire_fists', 'gloves', _t('铜丝拳套'), '🥊', 2, { dmg: 2.1, crit: .02 }, 200, { copper_coil: 1, scrap_wire: 2 }, _t('每一拳都带点电。')],
    ['lid_shield', 'handL', _t('锅盖盾'), '🛡️', 1, { guard: 1 }, 90, { pot_bottom: 1, rust_plate: 1 }, _t('老厨师的朋友。')],
    ['mirror_buckler', 'handL', _t('碎镜圆盾'), '🪞', 2, { guard: 1, crit: .03 }, 230, { broken_glass: 3, rust_plate: 1 }, _t('反光晃眼，敌人破绽更多。')],
    ['iron_shovel', 'handR', _t('拼装铁铲'), '🔨', 1, { dmg: 2.1 }, 90, { rust_plate: 1, char_wood: 2 }, _t('拾荒者的第一把武器。')],
    ['pipe_wrench', 'handR', _t('重型管钳'), '🔧', 2, { dmg: 3.5, crit: .03 }, 240, { rust_plate: 2, rust_nail: 2 }, _t('一钳下去，铁皮都会变形。')],
    ['arc_cutter', 'handR', _t('电弧切割枪'), '⚡', 3, { dmg: 5.6, crit: .04, comboDmg: .01 }, 560, { old_battery: 2, copper_coil: 2, scrap_wire: 2 }, _t('旧世遗物改装，连击时火花四溅。')],
    ['lucky_nail', 'acc1', _t('幸运铁钉'), '📍', 1, { crit: .05 }, 80, { rust_nail: 3 }, _t('据说钉过的东西都不会坏。')],
    ['battery_charm', 'acc1', _t('电池吊坠'), '🔋', 2, { comboDmg: .02 }, 220, { old_battery: 1, j_battery_dead: 1 }, _t('连击加成更高。')],
    ['radio_ring', 'acc2', _t('无线电戒指'), '📻', 1, { arc: .05 }, 90, { scrap_wire: 2 }, _t('听得见敌人的节拍。')],
    ['glass_eye', 'acc2', _t('玻璃义眼'), '👁️', 2, { crit: .03, dmg: .7 }, 200, { broken_glass: 2, copper_coil: 1 }, _t('总能看见最薄弱的地方。')],
    ['bot_mouse', 'pet', _t('机械小鼠'), '🐭', 1, { petDmg: 2.1 }, 120, { scrap_wire: 2, old_battery: 1 }, _t('每次命中顺带咬一口。')],
    // Fine pieces, from the fine building materials. They are only made; boss gear is never built on them.
    ['servo_gloves', 'gloves', _t('伺服拳套'), '🧤', 3, { dmg: 3.5, crit: .03 }, 1800, { j_servo: 2, j_fiber: 1, j_cloth_glove: 1 }, _t('手一握紧，电机就跟着用力。')],
    ['star_cleaver', 'handR', _t('星铁剁刀'), '🔪', 4, { dmg: 7.7, crit: .05, comboDmg: .01 }, 9000, { j_star_steel: 2, j_alloy_plate: 3, j_rope_coil: 1 }, _t('切肉不用第二刀，切别的也是。')],
    ['alloy_coat', 'body', _t('合金护甲'), '🦺', 4, { guard: 3, lives: 1 }, 9000, { j_alloy_plate: 4, j_star_steel: 1, j_bone_plate: 1 }, _t('比铆钉重甲轻一半，结实一倍。')],
    ['rift_compass', 'acc1', _t('裂隙罗盘'), '🧭', 4, { crit: .06, comboDmg: .02 }, 9000, { j_rift_crystal: 2, j_lens: 1, j_brass_tray: 1 }, _t('指针不指北，指敌人的破绽。')],
    ['scav_drone', 'pet', _t('回收无人机'), '🛸', 3, { petDmg: 4.2, lives: 1 }, 520, { old_battery: 2, copper_coil: 2, broken_glass: 1 }, _t('帮你输出，也帮你挡一下。')]
  ].forEach(([id, slot, name, ico, tier, st, gold, items, desc]) => {
    EQUIP_ITEMS[id] = { id, slot, name, ico, tier, fine: gold >= 1800, dmg: 0, arc: 0, crit: 0, guard: 0, lives: 0, comboDmg: 0, petDmg: 0, ...st, craftCost: { gold, items }, desc };
  });
  // Ultra-rare (RARES): never made and not a base of random gear. The recipe only says what taking it apart gives.
  EQUIP_ITEMS.star_pan = { id: 'star_pan', slot: 'handR', name: _t('陨铁星空锅'), ico: '🍳', tier: 5, rare: true, dmg: 5, arc: 0, crit: 0, guard: 0, lives: 0, comboDmg: 0, petDmg: 0,
    craftCost: { gold: 0, items: { copper_coil: 2, scrap_wire: 2 } }, desc: _t('天上掉下来的一口锅。基础只有攻击力，自带 2 个回锅槽，可消耗多余装备吸收指定词条。') };
  // The ultra-rare entries of the codex: 1 to 5 in 100 of every page, at least one. p: the chance each time `on` happens, until it is found.
  // 'story' with 0: never by chance, only the gift of the last scene of the story (owner, 2026-12-28).
  // own: the thing is also a real recipe, piece of furniture or gear with this id; the others are kept in the codex only.
  // Pictures: art/rare.webp, 5 in a row and 4 rows (1000 x 800), in this order (tools/pack-rare.py).
  const RARES = [
    ['x_carrot', 'food', 'plant', .002, _t('会唱歌的胡萝卜'), _t('拔起来的时候，它刚好唱到副歌。没有人舍得把它切掉。')],
    ['x_moonfish', 'food', 'sea', .002, _t('吞月鱼'), _t('据说末日那晚的月亮，就是被它吃掉的。它的肚子到现在还在发光。')],
    ['x_dino_egg', 'food', 'meat', .002, _t('围围巾的恐龙蛋'), _t('有人怕它冷，给它织了围巾。蛋里偶尔会传来打呼声。')],
    ['x_gold_screw', 'build', 'junk', .002, _t('全新的螺丝'), _t('没有生锈，没有滑牙。这是整个废土唯一一颗新的。')],
    ['ur_cake', 'recipe', 'boss', .01, '', '', 1],
    ['ur_rice', 'recipe', 'story', 0, '', '', 1],
    ['x_spatula', 'tools', 'fight', .003, _t('会自己翻面的锅铲'), _t('它比任何厨师都早一秒知道该翻面了。它不听指挥，只供收藏。')],
    ['f_starglobe', 'furn', 'chest', .004, '', '', 1],
    ['f_sakura', 'furn', 'harvest', .001, '', '', 1],
    ['x_hen', 'machine', 'maker', .005, _t('发条母鸡'), _t('上紧发条就会下蛋，下的是螺帽。它很骄傲，每颗都要你看过。')],
    ['star_pan', 'gear', 'boss', .01, '', '', 1],
    ['x_scroll', 'skill', 'fight', .003, _t('失传的第一式'), _t('卷轴上只画了一碗汤。看懂的人说，这一式叫做「先吃饱」。')],
    ['x_cat', 'trader', 'trader', .01, _t('猫掌柜'), _t('它从不讨价还价，只看你一眼。它卖过什么，没有人记得。')],
    ['x_cloud', 'beast', 'fight', .003, _t('云朵兽'), _t('它在战场边上睡着了，从头到尾没有醒。你走的时候，它翻了个身。')],
    ['x_carousel', 'ruin', 'ruin', .004, _t('还在转的旋转木马'), _t('没有电，也没有人，它却一直在转。你坐了一圈，才继续赶路。')],
    // Three recipes of the collection joined later (6 stars, like ur_cake and ur_rice): appended, so the places above keep their index.
    ['ur_04', 'recipe', 'ruin', .004, '', '', 1],
    ['ur_03', 'recipe', 'plant', .002, '', '', 1],
    ['ur_30', 'recipe', 'fight', .003, '', '', 1],
    ['f_abyss_altar', 'furn', 'ruin', .003, '', '', 1]
  ].map(([id, tab, on, p, name, desc, own], i) => ({ id, tab, on, p, name, desc, own: !!own, i }));
  // Copies of the three curio foods (D.CURIOS, items-extra.js): the first one of each is only ever found, never made. Once it is found, copies drop: per catch on a cruise
  // of scan level `cruiseLevel`, and per win by hand at 地狱 rated SSS (`boss`). `count` pieces of one of the found ones, drawn evenly.
  const CURIO_DROP = { cruise: .01, cruiseLevel: 5, boss: .1, count: 10 };
  const rarePic = id => { const i = RARES.findIndex(r => r.id === id); return i < 0 ? '' : `<span class="kit rare" aria-hidden="true" style="--x:${i % 5};--y:${Math.floor(i / 5)}"></span>`; };
  // Pictures of skills, gear, the quick items of old versions, triggers and stats: art/kit.webp, 8 in a row, in this order.
  const KIT = ('torch hands iron_plate boil_pot mortar smoker freezer fry_drum microwave quantum overcharge vamp_feast counter_parry fever_beat armor_break combo_lock '
    + 'oven kiln solar jar steamer last_bite cryo sousvide centrifuge dark_dish prep feast heat cold oil shock '
    + 'scrap_helm rad_goggles pot_vest plate_coat patch_pants rivet_greaves rubber_boots spring_boots work_gloves wire_fists lid_shield mirror_buckler iron_shovel pipe_wrench arc_cutter lucky_nail '
    + 'battery_charm radio_ring glass_eye bot_mouse scav_drone medkit stim emp_trap smoke_warp s_dmg s_arc s_crit s_guard s_lives s_combo s_pet '
    + 't_combo3 t_combo5 t_sharp2 t_sharp3 t_alt3 t_crit2 t_charge100 t_side4 t_react1 t_miss1 t_low3 t_start1 s_multi point hanger lock '
    + 'servo_gloves star_cleaver alloy_coat rift_compass').split(' ');
  // As wide and high as the font size of its place; '' for a thing without a picture.
  const kitPic = id => { const i = KIT.indexOf(id); return i < 0 ? rarePic(id) : `<span class="kit" aria-hidden="true" style="--x:${i % 8};--y:${i >> 3}"></span>`; };
  // Pictures of cookware (u_), factory machines (m_), ruin events (r_), travelling traders (t_), the player's own dishes (d_)
  // and the chest that bites: art/book.webp, 8 in a row, in this order.
  const BOOK = ('u_torch u_hands u_iron_plate u_boil_pot u_fry_drum u_oven u_freezer u_mortar u_jar u_smoker u_steamer u_sousvide u_microwave u_cryo u_solar u_centrifuge '
    + 'u_kiln u_quantum m_bed-plant m_bed-fungi m_bed-sea m_bed-meat m_bed-season m_maker m_hall-make m_hall-grow r_search r_pickLock r_gather r_fish r_duel d_baked '
    + 't_butcher t_fisher t_herbalist t_spice t_carpenter t_blackmarket mimic d_stew d_plate d_cold d_dark').split(' ');
  const inBook = name => { const i = BOOK.indexOf(name); return `--x:${i % 8};--y:${i >> 3}`; };
  const bookPic = name => `<span class="kit book" aria-hidden="true" style="${inBook(name)}"></span>`;            // as big as the font of its place
  const bookSprite = name => `<span class="game-sprite book" aria-hidden="true" style="${inBook(name)}"></span>`;   // as big as --icon of its place
  // The chest of a cruise, the one on the poster: art/chest.webp. As big as --icon of its place.
  const CHEST = ['shut', 'ajar', 'open', 'mimic'];
  const chestPic = look => `<span class="game-sprite chest" aria-hidden="true" style="--x:${CHEST.indexOf(look)}"></span>`;
  const chestIco = '<span class="kit chest" aria-hidden="true" style="--x:0"></span>';                             // as big as the font of its place
  const EQUIP_PREFIXES = {
    1: [_t('改装'), _t('加固')],
    2: [_t('精工'), _t('高频')],
    3: [_t('裂隙'), _t('过载')],
    4: [_t('聚变'), _t('远古')],
    5: [_t('次元'), _t('终焉')]
  };
  function rollRandomEquip(level = 1, minTier = 1, maxTier = 5, slot = '') {      // slot: only for this part of the body
    const bases = Object.values(EQUIP_ITEMS).filter(e => !e.rare && !e.fine && (!slot || e.slot === slot));
    const base = bases[Math.floor(Math.random() * bases.length)];
    const lv = Math.min(5, Math.max(1, Math.round(level || 1)));
    const minT = Math.min(5, Math.max(1, Math.round(minTier || 1)));
    const w = [0, 36 - lv * 5, 28, 16 + lv * 3, 6 + lv * 3, 2 + lv * 2];
    for (let i = 1; i <= 5; i++) if (i < minT || i > Math.max(minT, maxTier)) w[i] = 0;
    let r = Math.random() * w.reduce((s, v) => s + v, 0), tier = 1;
    while (tier < 5 && r >= w[tier]) { r -= w[tier]; tier++; }
    const out = { dmg: 0, arc: 0, crit: 0, guard: 0, lives: 0, comboDmg: 0, petDmg: 0, multi: 0 };   // multi: chance that a whole skill slot goes off
    for (const k of Object.keys(out)) {
      if (!base[k]) continue;
      if (k === 'dmg' || k === 'petDmg') out[k] = tenth(base[k] * (0.85 + tier * 0.25));
      else if (k === 'guard' || k === 'lives') out[k] = base[k];
      else out[k] = Number((base[k] * (0.85 + tier * 0.25)).toFixed(2));
    }
    const pool = ['dmg', 'arc', 'crit', 'guard', 'lives', 'comboDmg', 'petDmg', 'multi'];
    const affixCount = 1 + Math.min(2, Math.floor((tier + 1) / 2));
    for (let i = 0; i < affixCount; i++) {
      const k = pool[Math.floor(Math.random() * pool.length)];
      if (k === 'dmg') out.dmg = tenth(out.dmg + (1 + Math.random() * 2) * tier * GEAR_CUT);
      else if (k === 'arc') out.arc = Number((out.arc + (0.01 + Math.random() * 0.015) * tier).toFixed(2));
      else if (k === 'crit') out.crit = Number((out.crit + (0.01 + Math.random() * 0.018) * tier).toFixed(2));
      else if (k === 'guard') out.guard += (tier >= 3 && Math.random() < 0.5 ? 2 : 1);
      else if (k === 'lives') { if (tier >= 4) out.lives += 1; else out.dmg = tenth(out.dmg + tier * GEAR_CUT); }
      else if (k === 'comboDmg') out.comboDmg = Number((out.comboDmg + (0.01 + Math.random() * 0.01) * Math.min(3, tier)).toFixed(2));
      else if (k === 'multi') out.multi = Number((out.multi + (0.01 + Math.random() * 0.008) * tier).toFixed(2));
      else if (k === 'petDmg') out.petDmg = tenth(out.petDmg + (1 + Math.random() * 1.5) * tier * GEAR_CUT);
    }
    const prefs = EQUIP_PREFIXES[tier] || EQUIP_PREFIXES[1];
    const pref = prefs[Math.floor(Math.random() * prefs.length)];
    return {
      uid: 'eq_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
      baseId: base.id, slot: base.slot, name: pref + ' · ' + base.name, ico: base.ico, tier, ...out, rolled: true, v: 2
    };
  }
  // Meteor Star Pan: normal handR weapon with 2 reforge slots, each absorbing one distinct stat from a consumed item.
  const PAN_SLOTS = 2;
  const STAT_KEYS = ['dmg', 'arc', 'crit', 'guard', 'lives', 'comboDmg', 'petDmg', 'multi'];
  const STAT_CAPS = Object.freeze({ crit: .6, multi: .45 });
  function panTrait(key, value) {
    if (typeof key !== 'string' || !STAT_KEYS.includes(key) || !Number.isFinite(value) || value <= 0) return null;
    const scale = ['guard', 'lives'].includes(key) ? 1 : ['dmg', 'petDmg'].includes(key) ? 10 : 100;
    const n = Math.floor(value * scale + 1e-8) / scale;
    return n > 0 ? { key, value: n } : null;
  }
  function panTraitsList(raw) {
    const out = Array(PAN_SLOTS).fill(null);
    const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : [];
    const seen = new Set();
    if (list.length <= PAN_SLOTS) {
      for (let i = 0; i < list.length; i++) {
        const t = panTrait(list[i]?.key, list[i]?.value);
        if (t && !seen.has(t.key)) { out[i] = t; seen.add(t.key); }
      }
      return out;
    }
    // Old saves may carry 3 slots: keep the first 2 non-null unique traits in order.
    const valid = [];
    for (let i = 0; i < list.length; i++) {
      const t = panTrait(list[i]?.key, list[i]?.value);
      if (t && !seen.has(t.key)) { valid.push(t); seen.add(t.key); }
    }
    for (let i = 0; i < Math.min(PAN_SLOTS, valid.length); i++) out[i] = valid[i];
    return out;
  }
  function calcEquipStats(equipMap = {}, gearFallback = {}, equipBag = [], panTraits = null) {
    const out = { dmg: 0, arc: 0, crit: 0, guard: 0, lives: 0, comboDmg: 0, petDmg: 0, multi: 0 };
    equipMap = equipMap || {}; gearFallback = gearFallback || {};
    const bag = Array.isArray(equipBag) ? equipBag : [];
    const resolve = id => !id ? null : (EQUIP_ITEMS[id] || bag.find(x => x && x.uid === id) || null);
    for (const slot of EQUIP_SLOTS) {
      const it = resolve(equipMap[slot.id]);
      if (!it || it.slot !== slot.id) continue;
      for (const k of Object.keys(out)) out[k] += it[k] || 0;
    }
    const activePan = equipMap.handR === 'star_pan' ? panTraitsList(panTraits) : [];
    for (const t of activePan) if (t) out[t.key] += t.value;
    // The field-crafted weapon and armour count whenever they beat the worn piece, so putting something on never makes a player weaker.
    const worn = (id, k) => { const it = resolve(equipMap[id]); return it?.slot === id ? it[k] || 0 : 0; };
    const wornHandRDmg = worn('handR', 'dmg') + (activePan.find(t => t?.key === 'dmg')?.value || 0);
    out.dmg += Math.max(0, WEAPON_ATTACK * (gearFallback.weapon || 0) - wornHandRDmg);
    out.dmg = tenth(out.dmg); out.petDmg = tenth(out.petDmg);
    out.guard += Math.max(0, armorGuard(gearFallback.armor || 0) - worn('body', 'guard'));
    return out;
  }
  // What a field recipe takes from the box: [category, lowest tier, units]. Lower tiers are used first.
  const FIELD = {
    weapon: lv => [['junk', Math.min(4, lv - 1), 2 + lv]],
    armor: lv => [['junk', Math.min(4, lv - 1), 1 + lv], ['plant', Math.min(4, lv - 1), lv]],
    column: cols => [['junk', 0, 3 + Math.floor((cols - 8) / 2)], ['junk', 1, 1 + Math.floor((cols - 8) / 4)]],
    booster: () => [['sea', 0, 2], ['junk', 1, 1]]
  };

  function stepsToLevel(steps) {
    if (steps <= 3) return 1;
    if (steps <= 5) return 2;
    if (steps <= 7) return 3;
    return 4;
  }

  function analyzeFrameData(rgba32, jitter = 0) {
    const W = 32, H = 32;
    const lum = new Float32Array(W * H);
    let sumR = 0, sumG = 0, sumB = 0, sumL = 0;
    for (let i = 0; i < W * H; i++) {
      const idx = i * 4;
      const r = rgba32[idx], g = rgba32[idx + 1], b = rgba32[idx + 2];
      sumR += r; sumG += g; sumB += b;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      lum[i] = l;
      sumL += l;
    }
    const N = W * H;
    const meanR = sumR / N, meanG = sumG / N, meanB = sumB / N, meanL = sumL / N;

    let gradSum = 0, gradCnt = 0;
    for (let y = 0; y < H - 1; y++) {
      for (let x = 0; x < W - 1; x++) {
        const i = y * W + x;
        gradSum += Math.abs(lum[i] - lum[i + 1]) + Math.abs(lum[i] - lum[i + W]);
        gradCnt += 2;
      }
    }
    const T = Math.min(100, Math.round((gradSum / gradCnt) * 1.4));

    let varSum = 0, centerL = 0, centerN = 0, borderL = 0, borderN = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const l = lum[y * W + x];
        varSum += (l - meanL) * (l - meanL);
        if (x >= 8 && x < 24 && y >= 8 && y < 24) { centerL += l; centerN++; }
        else { borderL += l; borderN++; }
      }
    }
    const D = Math.min(100, Math.round(Math.sqrt(varSum / N) * 1.3));
    const V = Math.min(100, Math.round(Math.abs((centerL / centerN) - (borderL / borderN)) * 1.8));
    const C = Math.round(meanR * 0.31 + meanG * 0.43 + meanB * 0.26);
    const L = Math.round(meanL);
    const score = ((C * 3 + L * 2 + T * 5 + D * 7 + V * 11 + jitter) % 100 + 100) % 100;

    return {
      r: Math.round(meanR), g: Math.round(meanG), b: Math.round(meanB),
      C, L, T, D, V, jitter, score
    };
  }

  function chooseCategoriesFromMath({ r, g, b, L, T, D, V }) {
    // Continuous colour and texture scores avoid hard switches near a single pixel threshold.
    return {
      meat: Math.max(0, r - (g+b)/2) * .85,
      sea: Math.max(0, b - (r+g)/2) * .85,
      plant: Math.max(0, g - (r+b)/2) + T * .25,
      season: 12 + Math.abs(L-128) * .31,
      junk: 10 + D * .55 + V * .28 + T * .22
    };
  }

  // ---- Dish lab: one pot. Vinz's rule since v4: every item, building materials too, hides an edible range of char, a best
  // char and its pollution. None of the three is shown while cooking; only the stars come out when the dish is served.
  // Seasonings and techniques move the edible range of the food: right ones widen it, wrong ones narrow it.
  // The edible stars are the mean of all food in the pot (seasonings left out), the pollution is the plain sum of everything.
  const LAB = {
    maxFood: 7, maxSteps: 8, over: 80,
    poor: 20, food: 26, fine: 36, junk: 12,   // edible points at the best char: grey food (3 stars at most), cyan (4), blue and above (5), building materials
    plain: .55, match: .15, clash: .05, // share of the points without any match; each liked flavour or texture adds, each wrong one takes: three matches give all
    star: 7.2, dark: 28,                // mean points and summed pollution per star
    spice: 20, spiceTier: 5,            // a liked flavour widens each side by this, plus this per tier of the seasoning
    tex: 20, wrong: .5,                 // a liked texture, unless the technique has its own `widen`; a wrong one narrows by half
    smell: 15, least: 5,                // a strong smell narrows all other food; the range keeps this much around the best char
    burnt: .86,                         // share of the char limit from which food looks burnt
    noPoison: .15, noSmell: .35,        // pollution left of an item once its poison or smell was cancelled
    six: { kinds: 3, tier: 3, near: .95, dirt: 8, ways: 3 }   // see labSix
  };
  // The lab opens in five steps (owner, 2027-01-01): 1 heat, 2 seasoning, 3 heating techniques and textures, 4 several steps and the
  // techniques without fire, 5 traits and pollution. A step is left by the dish just served (`by`), or else by the count of dishes made
  // since the lab opened (`made`). A rule that has not opened never costs anything: see `rules` in labRange and evaluateDish.
  const LAB_STEPS = [
    { by: d => d.edibleStars >= 2, made: 3 },
    { by: d => d.edibleStars >= 3, made: 6 },
    { by: d => d.edibleStars >= 3 && d.methods.includes('boil'), made: 10 },
    { by: d => d.edibleStars >= 4, made: 15 }
  ];
  const LAB_ALL = LAB_STEPS.length + 1;
  const labRules = step => ({ tex: step >= 3, traits: step >= 5 });
  const EVERY_RULE = labRules(LAB_ALL);
  const FLAVORS = { S: _t('酸'), W: _t('甜'), B: _t('苦'), H: _t('辣'), T: _t('咸'), O: _t('油'), N: _t('麻') };
  const TEXTURES = { c: _t('焦'), h: _t('硬'), r: _t('脆'), d: _t('干'), e: _t('弹'), g: _t('糯'), s: _t('软'), w: _t('湿') };
  const TRAITS = { p: _t('带毒'), n: _t('带麻'), m: _t('味重'), P: _t('祛毒'), M: _t('祛腥'), N: _t('消麻'),
    s: _t('祛酸'), w: _t('祛甜'), b: _t('祛苦'), h: _t('祛辣'), t: _t('祛咸'), o: _t('祛油') };
  // What each remover takes away: traits (small letters) and flavours of seasonings (capitals). Only a technique with
  // `cancels` lets them meet (Vinz, 2026-12-26); lying in the same pot does nothing.
  const REMOVES = { P: 'p', M: 'm', N: 'nN', s: 'S', w: 'W', b: 'B', h: 'H', t: 'T', o: 'O' };
  const TEX_OPPOSITE = { h: 's', s: 'h', d: 'w', w: 'd', r: 'g', g: 'r' };
  // Textures a technique gives. '?' brings out one texture the player knows the food likes and it does not have yet.
  const METHOD_TEX = {
    flame: 'c', coat: 'w', quick_cure: 'e', pan_sear: 'r', boil: 'sw', deep_fry: 'cr', precision_bake: 'd', freeze: 'h', grind: 'g', meld: '', deep_pickle: 's',
    smoke: 'dh', steam: 'gw', water_bath: 'se', pulse_heat: 'es', cryo_blast: 'hr', solar_roast: 'dc', purify_spin: 'd', kiln_bake: 'ch', quantum_cook: '?'
  };
  // Where a technique works (Vinz, 2026-12-30): open fire, hot fat, smoke, a coat and a shock of cold reach the outside; the others the inside.
  const OUTSIDE = ['flame', 'coat', 'pan_sear', 'deep_fry', 'smoke', 'solar_roast', 'kiln_bake', 'cryo_blast'];
  const LAB_METHODS = Object.fromEntries(UTENSILS.flatMap(u => u.methods.map(m => [m.id, Object.assign(m, { tex: METHOD_TEX[m.id], out: OUTSIDE.includes(m.id) })])));
  const isSpice = id => !!ITEMS[id]?.isSeasoning;
  // Filled in items-extra.js. Better food has more suitable ways, and the codex always keeps 1 to 3 of them back.
  const TASTE = {}, NO_TASTE = { flav: '', tex: '', own: '', traits: '' }, HIDDEN_WAYS = [1, 1, 2, 2, 3, 3];
  const tasteOf = id => TASTE[id.replace(/__up$/, '')] || NO_TASTE;
  // The likes the codex keeps back: the last letters of the table row. Only these can be found by the player.
  function hiddenLikes(id) {
    const t = tasteOf(id), hidden = t.tex ? HIDDEN_WAYS[ITEMS[id]?.tier] || 0 : 0;
    return { f: t.flav.slice(t.flav.length - Math.floor(hidden / 2)), t: t.tex.slice(t.tex.length - Math.ceil(hidden / 2)) };
  }
  // What the player found by cooking, kept in the save by the app: { food: { f: flavours, t: textures, n: those not looked at yet } }.
  // Anything that is not a hidden like of that food is ignored, so a broken record does no harm.
  let findsNow = () => null;
  const useFinds = fn => { findsNow = fn; };
  function foundOf(id) {
    let r = null; try { r = findsNow()?.[id]; } catch { r = null; }
    const hid = hiddenLikes(id), mine = k => r && typeof r === 'object' && typeof r[k] === 'string' ? r[k] : '';
    const f = [...hid.f].filter(x => mine('f').includes(x)).join(''), t = [...hid.t].filter(x => mine('t').includes(x)).join('');
    return { f, t, n: [...f + t].filter(x => mine('n').includes(x)).join('') };
  }
  function knownTaste(id) {
    const t = tasteOf(id), hidden = t.tex ? HIDDEN_WAYS[ITEMS[id].tier] : 0, got = foundOf(id);
    return { ...t, hidden: hidden - got.f.length - got.t.length, tex: t.tex.slice(0, t.tex.length - Math.ceil(hidden / 2)) + got.t, flav: t.flav.slice(0, t.flav.length - Math.floor(hidden / 2)) + got.f, found: got.f + got.t, fresh: got.n };
  }
  // One entry of the pot: char h, char limit factor k, pollution factor p, pollution added a, textures gained x (letter: strength;
  // a capital letter is outside, a small one inside), and which of its own textures are gone.
  // Cancelling changes its traits and a seasoning's flavours: then t and f say what they are now.
  const labItem = (id, n = 1) => ({ id, n, h: 0, k: 1, p: 1, a: 0, x: {}, gone: '' });
  const labLimit = it => Math.round(ITEMS[it.id].charLimit * it.k);
  // Some food likes one texture outside and its opposite inside: the first two letters of its row. Each counts only on its own side.
  const texPair = id => { const [a, b] = tasteOf(id).tex; return a && TEX_OPPOSITE[a] === b ? a + b : ''; };
  const texAt = (t, out) => out ? t.toUpperCase() : t.toLowerCase(), isOut = key => key !== key.toLowerCase();
  const texFits = (id, key) => { const pair = texPair(id), t = key.toLowerCase(); return !pair.includes(t) || (pair[0] === t) === isOut(key); };
  // The side a texture goes to when no technique says so.
  const texHome = (id, t) => texAt(t, texPair(id).includes(t) ? texPair(id)[0] === t : 'crdhw'.includes(t));
  // What the food has now: its own textures lie inside.
  const labOwn = it => [...tasteOf(it.id).own].filter(t => !(it.gone || '').includes(t));
  const labTextures = it => { const keys = Object.keys(it.x); return { out: keys.filter(isOut).map(k => k.toLowerCase()), inn: [...new Set([...labOwn(it), ...keys.filter(k => !isOut(k))])] }; };
  // The textures gained that count for or against it, each once: { letter: strength }.
  function labGained(it) {
    const all = {};
    for (const [key, size] of Object.entries(it.x)) if (texFits(it.id, key)) { const t = key.toLowerCase(); all[t] = Math.max(all[t] || 0, size); }
    return all;
  }
  // The opposite that a texture would meet on its side, as a key of x or a letter of its own; '' if none.
  function texFacing(it, key) {
    const t = TEX_OPPOSITE[key.toLowerCase()], there = t && texAt(t, isOut(key));
    return !t ? '' : it.x[there] || !isOut(key) && labOwn(it).includes(t) ? there : '';
  }
  // What a technique would give one item now, as keys of x. `?` adds a known like on the side where nothing stands against it.
  function labGives(it, m) {
    if (isSpice(it.id)) return [];
    if (m.tex !== '?') return [...m.tex].map(t => texAt(t, m.out));
    const has = labGained(it), t = [...knownTaste(it.id).tex].find(x => !has[x]);
    if (!t) return [];
    const home = texHome(it.id, t), other = texAt(t, !isOut(home));
    return [texFacing(it, home) && !texPair(it.id).includes(t) && !texFacing(it, other) ? other : home];
  }
  // The opposites a technique would cancel in this step, once each: [taken away, by]. And whether it would still change any texture.
  const labClash = (pot, methodId) => [...new Set(pot.flatMap(it => labGives(it, LAB_METHODS[methodId]).map(key => texFacing(it, key).toLowerCase() + key.toLowerCase())))].filter(x => x.length > 1).map(x => [...x]);
  const labChanges = (pot, methodId) => pot.some(it => labGives(it, LAB_METHODS[methodId]).some(key => !it.x[key]));
  const labTraits = it => it.t ?? tasteOf(it.id).traits;
  const labFlavors = it => it.f ?? (isSpice(it.id) ? tasteOf(it.id).flav : '');
  // A seasoning or a remover works until it looks burnt: the same line as the word next to it, and like that word it moves with the char limit.
  const labFresh = it => it.h < labLimit(it) * LAB.burnt;
  // What an item brings that can be taken away, and what it takes away. Kept apart: 'N' is a remover and a flavour.
  const labCarried = it => [...labTraits(it)].filter(t => !REMOVES[t]).concat([...labFlavors(it)]);
  const labRemovers = it => labFresh(it) ? [...labTraits(it)].filter(t => REMOVES[t]) : [];
  const labOpposed = (a, b) => [[a, b], [b, a]].some(([x, y]) => labRemovers(x).some(t => labCarried(y).some(c => REMOVES[t].includes(c))));
  // Opposites in the step take each other away for good. A remover with nothing to cancel, or a burnt one, stays as it is.
  // Returns the pairs [taken away, remover].
  function labCancel(pot) {
    const there = new Set(pot.flatMap(labCarried)), removers = [...new Set(pot.flatMap(labRemovers))];
    const pairs = removers.flatMap(t => [...REMOVES[t]].filter(x => there.has(x)).map(x => [x, t]));
    if (!pairs.length) return pairs;
    const gone = new Set(pairs.map(([x]) => x)), used = new Set(pairs.map(([, t]) => t));
    for (const it of pot) {
      const had = [...labTraits(it)], flav = [...labFlavors(it)];
      if (had.includes('p') && gone.has('p')) it.p *= LAB.noPoison;
      if (had.includes('m') && gone.has('m')) it.p *= LAB.noSmell;
      it.f = flav.filter(x => !gone.has(x)).join('');
      it.t = had.filter(x => !(REMOVES[x] ? used : gone).has(x)).join('');
    }
    return pairs;
  }
  function labHeat(it, char) {
    const top = Math.max(it.h, labLimit(it) + LAB.over);
    it.h = Math.max(0, Math.min(top, it.h + char));
  }
  // Puts the pot through a technique. Char from a flame or a set temperature is added with labHeat.
  // Char, char limit and cleaning add up step by step. The same texture twice counts once. Opposites on the same side
  // take each other away, the food's own texture too: hard food is not hard after one boil, and soft after the next.
  function labApply(pot, methodId) {
    const m = LAB_METHODS[methodId], pairs = m.cancels ? labCancel(pot) : [];
    pot.forEach((it, i) => {
      it.k *= m.limitMult || 1; it.p *= m.pollMult ?? 1; it.a *= m.pollMult ?? 1;
      if (!i) it.a += m.pollAdd || 0;
      if (m.kind === 'instant') labHeat(it, m.charDelta || 0);
      const gives = labGives(it, m);
      for (const key of gives) {
        const facing = texFacing(it, key);
        if (it.x[facing]) delete it.x[facing];
        else if (facing) it.gone = (it.gone || '') + facing;
        else it.x[key] = Math.max(it.x[key] || 0, (m.widen || LAB.tex) / gives.length);
      }
    });
    return pairs;
  }
  // What the whole pot shares: flavours, strong smells and what numbs. A burnt seasoning has no flavour left, good or bad.
  function labAir(pot, rules = EVERY_RULE) {
    const flav = {}, having = t => rules.traits ? [...new Set(pot.filter(it => labTraits(it).includes(t)).map(it => it.id))] : [];
    for (const it of pot.filter(x => isSpice(x.id) && labFresh(x))) for (const f of labFlavors(it)) {
      const size = LAB.spice + LAB.spiceTier * ITEMS[it.id].tier, was = flav[f] || { good: 0, bad: 0 };
      flav[f] = { good: Math.max(was.good, size), bad: Math.max(was.bad, size * LAB.wrong) };
    }
    return { flav, smelly: having('m'), numbing: having('n') };
  }
  // The flavours one item meets: those of the pot, and numbness from anything but itself.
  function labMeets(id, air) {
    const flav = { ...air.flav }, n = flav.N || { good: 0, bad: 0 };
    if (air.numbing.some(x => x !== id)) flav.N = { good: Math.max(n.good, LAB.spice), bad: Math.max(n.bad, LAB.spice * LAB.wrong) };
    return flav;
  }
  // The edible range of one item in this pot, with how many of its likes were met (`secret`: ones the codex keeps back) and how many clashed.
  // In char at the normal limit: a raised char limit moves range and best char up by the same factor (Vinz, 2026-12-26),
  // so the same place on the bar, and the same word for it, is always worth the same.
  function labRange(it, air, rules = EVERY_RULE) {
    const def = ITEMS[it.id], taste = tasteOf(it.id), known = knownTaste(it.id), out = { good: 0, secret: 0, bad: 0, finds: [] };
    let wide = 0;
    const count = (likes, open, key, good, bad) => {
      if (!likes.includes(key)) { if (bad) { wide -= bad; out.bad++; } } else if (good) { wide += good; out.good++; if (!open.includes(key)) { out.secret++; out.finds.push(key); } }
    };
    // An item without a row in the table keeps its plain range: nothing is known to suit or spoil it.
    if (!isSpice(it.id) && taste !== NO_TASTE) {
      for (const [f, { good, bad }] of Object.entries(labMeets(it.id, air))) count(taste.flav, known.flav, f, good, bad);
      for (const [t, size] of Object.entries(labGained(it))) if (!taste.own.includes(t)) count(taste.tex, known.tex, t, size, rules.tex ? size * LAB.wrong : 0);
      if (air.smelly.some(id => id !== it.id)) { wide -= LAB.smell; out.bad++; }
    }
    const [lo, hi] = def.edibleRange, best = def.ediblePeak;
    out.lo = Math.round(Math.max(0, Math.min(lo - wide, Math.max(lo, best - LAB.least))));
    out.hi = Math.round(Math.max(Math.min(hi + wide, Math.max(hi, def.charLimit)), Math.min(hi, best + LAB.least)));
    return out;
  }
  // How close an item is to its best char: 1 at the best, .25 at least inside its range, 0 outside.
  function labNear(it, { lo, hi }) {
    const h = Math.round(it.h / it.k), half = Math.max(10, (hi - lo) / 2);
    return h < lo || h > hi ? 0 : Math.max(.25, 1 - Math.abs(h - ITEMS[it.id].ediblePeak) / (half * 1.4));
  }
  // Edible points of one item: none outside its range, more the closer to its best char and the more of its likes are met.
  function ediblePoints(it, air = labAir([it]), rules = EVERY_RULE) {
    const def = ITEMS[it.id], range = labRange(it, air, rules), { good, bad } = range, ratio = labNear(it, range);
    if (!ratio) return 0;
    const fit = tasteOf(it.id) === NO_TASTE ? 1 : Math.max(.3, Math.min(1, LAB.plain + LAB.match * good - LAB.clash * bad));
    return Math.round((def.cat === 'junk' ? LAB.junk : def.tier >= 2 ? LAB.fine : def.tier ? LAB.food : LAB.poor) * ratio * fit);
  }
  const labPollution = it => ITEMS[it.id].pollution * it.p * it.n + it.a;
  // The sixth star (Vinz, 2026-12-29): no luck in it, and the game never says what it takes. How many of its terms a 5-star pot misses.
  function labSix(pot, steps, air, pollution) {
    const six = LAB.six, food = pot.filter(it => !isSpice(it.id));
    if (!food.length || food.some(it => ITEMS[it.id].cat === 'junk')) return 9;
    const at = food.map(it => ({ it, taste: tasteOf(it.id), range: labRange(it, air) }));
    return [
      new Set(food.filter(it => ITEMS[it.id].tier >= six.tier).map(it => it.id)).size >= six.kinds,
      at.every(({ taste, range }) => taste !== NO_TASTE && !range.bad && range.good === taste.flav.length + taste.tex.length),
      at.every(({ it, range }) => labNear(it, range) >= six.near),
      pollution <= six.dirt,
      new Set(steps).size >= six.ways
    ].filter(ok => !ok).length;
  }
  // `steps`: the techniques the dish went through; without them it stops at 5 stars. `almost`: one term short of the sixth.
  // Every piece of food counts, however many steps there were. A pot of nothing but seasonings is judged by the seasonings.
  // `rules`: what has opened for this cook (labRules). Before the traits, a dish gets one skull at most, so nobody is poisoned by
  // something they have not learnt about, and the sixth star waits.
  function evaluateDish(pot, steps = [], rules = EVERY_RULE) {
    const air = labAir(pot, rules), food = pot.some(it => !isSpice(it.id)) ? pot.filter(it => !isSpice(it.id)) : pot;
    const pieces = food.reduce((n, it) => n + it.n, 0), edible = food.reduce((sum, it) => sum + ediblePoints(it, air, rules) * it.n, 0) / (pieces || 1);
    const pollution = Math.round(pot.reduce((sum, it) => sum + labPollution(it), 0)), fit = { good: 0, secret: 0, bad: 0 };
    // `secret` counts the new finds: likes the codex keeps back and the player has not found yet. `finds` names them once each: [food, letter].
    const finds = new Map();
    for (const it of food) { const r = labRange(it, air, rules); for (const k in fit) fit[k] += r[k]; for (const l of r.finds.filter(l => rules.tex || FLAVORS[l])) finds.set(it.id + l, [it.id, l]); }
    fit.finds = [...finds.values()]; fit.secret = fit.finds.length;
    const stars = v => Math.max(0, Math.min(5, Math.round(v)));
    const edibleStars = stars(edible / LAB.star), short = edibleStars === 5 && rules.traits ? labSix(pot, steps, air, pollution) : 9;
    return { edible, pollution, fit, edibleStars: short ? edibleStars : 6, almost: short === 1, darkStars: Math.min(rules.traits ? 5 : 1, stars(pollution / LAB.dark)) };
  }

  // ---- Factory: the slow and certain way to the materials of the map. Three ways to get one:
  // plots grow food, the workshop turns it into gold, red and purple food, and swap orders bring what cannot be grown.
  // Numbers by tier: grey, cyan, blue, gold, red, purple.
  // seed: pieces of the material itself that go in. feed: spare grey or cyan food. count: pieces harvested.
  // Up to `startTier`, `parents` pieces of the same kind one tier below stand in for a missing sample, and start food never seen.
  // Better food needs a first piece from the workshop or from exploring.
  const FARM = {
    byTier: [
      { minutes: 20, count: 6, seed: 0, feed: 1, lv: 1 },
      { minutes: 40, count: 5, seed: 0, feed: 1, lv: 1 },
      { minutes: 60, count: 5, seed: 1, feed: 2, lv: 2 },
      { minutes: 90, count: 3, seed: 1, feed: 3, lv: 3 },
      { minutes: 180, count: 3, seed: 1, feed: 6, lv: 4 },
      { minutes: 480, count: 3, seed: 1, feed: 10, lv: 5 }
    ],
    // A first taste for new players: a few grey foods ripen in 15 seconds at every factory level. One piece, no feed, in `plots` plots at a time, never by robots.
    quick: { ids: ['rust_potato', 'p_ash_sprout', 's_silver_bait', 'canned_spam'], minutes: .25, count: 1, plots: 2 },
    parents: 3, startTier: 2,
    // Always known, and corn needs no feed, so a new or empty warehouse can start from it.
    staples: ['blue_corn', 'deer_mushroom', 'neon_eel'], free: 'blue_corn',
    // Set by how long it takes with swap orders paid in feed: with a kitchen that leaves enough of it, levels 3, 4 and 5 come after about 8, 14 and 20 days.
    levels: [
      { speed: 1, cost: {} },
      { speed: .8, cost: { rust_plate: 6, scrap_wire: 4, broken_glass: 3 } },
      { speed: .65, cost: { rust_plate: 60, copper_coil: 36, old_battery: 24 } },
      { speed: .55, cost: { j_circuit_board: 60, j_memory_core: 20, old_battery: 50, j_silver_bowl: 30 } },
      { speed: .5, cost: { j_glass_tube: 80, j_lens: 40, j_power_cell: 40, j_crystal_dish: 40 } }
    ],
    scrap: 'p_rotten_leaf', scrapEvery: 3,
    // One planting may hold several batches: more samples, feed and time, one harvest. A workshop machine may too, with the ingredients of them all.
    // upTo: the best tier that may be planted or made this way, by factory level (-1: none yet).
    bulk: { sizes: [1, 5, 10], upTo: [-1, 1, 2, 3, 5] },
    // New halls, built in this order. A hall holds four plots or two workshop machines.
    plots: 6, hallPlots: 4, hallMakers: 2,
    halls: [
      { kind: 'make', lv: 2, gold: 2000, cost: { rust_plate: 6, copper_coil: 4 } },
      { kind: 'grow', lv: 2, gold: 6000, cost: { j_rust_pipe: 6, broken_glass: 6 } },
      { kind: 'make', lv: 3, gold: 200000, cost: { j_gear: 8, old_battery: 4 } },
      { kind: 'grow', lv: 4, gold: 1000000, cost: { j_circuit_board: 4, j_fiber: 6, j_steel_tray: 3 } },
      { kind: 'grow', lv: 5, gold: 3000000, cost: { j_glass_tube: 6, j_lens: 4, j_crystal_dish: 2 } }
    ],
    // Robots harvest and plant on their own. They rest once `enough` pieces are in stock, times what the level yields.
    // upTo: the best tier they look after, by factory level: one below the best the factory grows, so never red (VI).
    helper: { upTo: [0, 1, 2, 3, 4], plots: 2, enough: 200, lv: 2, hire: [
      { gold: 1500, cost: { scrap_wire: 4, rust_plate: 4 } }, { gold: 6000, cost: { j_gear: 4, copper_coil: 4 } },
      { gold: 200000, cost: { j_servo: 4, j_circuit_board: 2, old_battery: 3 } }, { gold: 1500000, cost: { j_servo: 6, j_spark_plug: 4, j_power_cell: 4 } } ] },
    // Workshop, by tier of the product: pieces of the main and the second ingredient, pieces made. A product is made one factory level before it can be grown.
    make: { 3: { minutes: 40, main: 3, extra: 2, count: 2 }, 4: { minutes: 120, main: 3, extra: 1, count: 2 }, 5: { minutes: 360, main: 3, extra: 2, count: 2 } },
    // Copies of the curio foods (D.CURIOS): only of an original that was found (state.rares), from factory Lv.5. count is the same at every level (no YIELD).
    curio: { minutes: 480, main: 6, extra: 4, count: 16, lv: 5, of: { c_carrot: ['p_rift_berry', 'p_frost_lotus'], c_moonfish: ['nebula_eel', 'sunfin'], c_dino_egg: ['m_comet_egg', 'm_thunder_drum'] } },
    // Swap orders: `base` + factory level on the board, refilled each day. They cost feed worth `ask` times the value they give, counted after YIELD.
    // The feed itself comes mostly from the kitchen (scrapEvery) and from spare harvests; planting uses little of it, so these orders are where it goes.
    swap: { base: 4, ask: 1.5, qty: [5, 4, 2, 1, 1] }
  };
  // Workshop recipes: product: [main ingredient, second ingredient]. Only materials the game already has.
  const FARM_RECIPES = {
    pure_wagyu: ['mutant_wagyu', 'z_herb_salt'], phoenix_egg: ['m_crystal_egg', 'wild_honey'], m_wagyu_tongue: ['m_pork_jowl', 'old_soy'],
    m_dragon_tail: ['m_chimera_chop', 'rad_chili'], m_pure_tender: ['m_lamb_saddle', 'z_butter_cream'], m_sky_pigeon: ['m_quail_pair', 'z_red_wine'],
    m_titan_marrow: ['titan_bone', 'bone_marrow_oil'], m_frost_ribeye: ['frost_venison', 'z_miso_paste'], m_phoenix_wing: ['m_duck_confit', 'z_chili_oil'],
    m_pure_ham: ['m_amber_ham', 'ash_salt'],
    pure_salmon: ['s_cod_cheek', 'z_lemon_juice'], amber_caviar: ['s_salmon_roe', 'z_sand_salt'], glacier_uni: ['s_pearl_clam', 'z_sake_lees'],
    s_whale_fat: ['s_tuna_belly', 'z_tea_oil'], s_leviathan_fin: ['s_ray_wing', 'monster_broth'], s_pure_lobster: ['s_lobster', 'z_butter_cream'],
    s_crystal_squid: ['mutant_squid', 'z_vinegar_rice'], s_gold_pomfret: ['s_sea_bream', 'z_ginger_juice'], s_king_oyster: ['s_geoduck', 'z_garlic_powder'],
    s_moon_jelly: ['glass_prawn', 'wasabi_paste'], s_abyss_pearl: ['abyss_scallop', 'z_coco_milk'],
    ruin_truffle: ['p_cloud_ear', 'truffle_oil'], golden_matsutake: ['p_morel', 'old_soy'], p_saffron_bud: ['p_night_orchid', 'wild_honey'],
    p_gold_bamboo: ['p_emerald_pea', 'rice_wine'], p_black_truffle: ['velvet_ear', 'truffle_oil'], p_peach_pure: ['p_frost_apple', 'z_malt_syrup'],
    p_ginseng: ['p_amber_ginger', 'wild_honey'], p_wasabi_root: ['p_white_radish', 'wasabi_paste'], p_cherry_pure: ['star_berry', 'z_plum_sauce'],
    p_ice_mushroom: ['glow_spore_cap', 'z_coco_milk'],
    stardust_sugar: ['z_coco_milk', 'star_berry'], nectar_glaze: ['wild_honey', 'p_snow_pear'], pure_sea_salt: ['z_herb_salt', 'salt_kelp'],
    z_maple_drop: ['z_plum_sauce', 'p_chestnut'], z_vanilla_bean: ['z_butter_cream', 'p_night_orchid'], z_caviar_salt: ['z_oyster_sauce', 's_salmon_roe'],
    z_saffron_oil: ['z_tea_oil', 'p_red_dates'], z_pure_broth: ['monster_broth', 'titan_bone'], z_truffle_salt: ['truffle_oil', 'z_sand_salt'],
    z_rose_syrup: ['z_red_wine', 'crystal_melon'],
    ember_heart: ['m_phoenix_wing', 'nectar_glaze'], sunfin: ['s_gold_pomfret', 'z_saffron_oil'], lava_cap: ['golden_matsutake', 'z_truffle_salt'],
    m_thunder_drum: ['m_sky_pigeon', 'z_mustard_seed'], s_mirror_crab: ['s_pure_lobster', 'z_caviar_salt'], s_dusk_clam: ['s_king_oyster', 'z_plum_sauce'],
    p_sun_squash: ['p_gold_bamboo', 'z_maple_drop'], p_frost_lotus: ['p_saffron_bud', 'z_vanilla_bean'], z_ember_salt: ['z_truffle_salt', 'z_curry_block'], z_deep_soy: ['z_pure_broth', 'old_soy'],
    m_comet_egg: ['m_thunder_drum', 'stardust_sugar'], p_rift_berry: ['p_frost_lotus', 'z_rose_syrup'], z_void_nectar: ['z_ember_salt', 'nectar_glaze'],
    rift_steak: ['ember_heart', 'stardust_sugar'], nebula_eel: ['sunfin', 'z_caviar_salt'], moon_bloom: ['lava_cap', 'z_rose_syrup']
  };
  // The six finds that every collection recipe of the best kind asks for. New things share their tiers, so these weigh more in a draw:
  // with the odds of V and VI a third higher, each of them still turns up as often as before.
  const STAPLE_FINDS = ['ember_heart', 'sunfin', 'lava_cap', 'rift_steak', 'nebula_eel', 'moon_bloom'];
  // What a draw may give out of `ids`, all of one tier, for the wanted kinds: every entry is equally likely.
  function drawList(ids, cats, pure) {
    const own = cats ? ids.filter(id => cats.includes(ITEMS[id].cat)) : ids, list = own.length ? own : ids, staple = id => STAPLE_FINDS.includes(id);
    const out = list.flatMap(id => staple(id) ? Array(8).fill(id) : [id]);
    return !pure && out.length && ITEMS[list[0]].tier >= 4 && !list.some(id => ['meat', 'sea', 'plant'].includes(ITEMS[id].cat)) ? out.concat(ids.filter(staple).flatMap(id => [id, id])) : out;
  }
  // What a material needs in the factory, or null when it cannot be grown: parts.
  // lv: the factory level, which decides how many pieces a batch brings (YIELD); without it the plain count of the table.
  // Evolved finds (id__up) come from scanning only. Copies of curio foods are never grown, only copied in the workshop.
  function growPlan(id, lv) {
    const it = ITEMS[id], base = it && FARM.byTier[it.tier];
    if (!base || id.endsWith('__up') || it.cat === 'junk' || it.curio) return null;
    const bed = it.cat === 'plant' && it.ico === '🍄' ? 'fungi' : it.cat;
    if (FARM.quick.ids.includes(id)) return { ...base, minutes: FARM.quick.minutes, count: FARM.quick.count, feed: 0, bed, quick: true };
    return { ...base, count: base.count * (lv ? pieces(id, lv) : 1), feed: id === FARM.free ? 0 : base.feed, bed };
  }
  function makePlan(id, lv) {
    const c = FARM.curio, of = Object.hasOwn(c.of, id) && c.of[id];
    if (of) return { minutes: c.minutes, count: c.count, lv: c.lv, needs: { [of[0]]: c.main, [of[1]]: c.extra }, curio: true };
    const r = FARM_RECIPES[id], tier = ITEMS[id]?.tier, m = r && FARM.make[tier];
    return m ? { minutes: m.minutes, count: m.count * (lv ? pieces(id, lv) : 1), lv: FARM.byTier[tier].lv - 1, needs: { [r[0]]: m.main, [r[1]]: m.extra } } : null;
  }

  const FLOOR_STYLES = [
    { id: 'checker', name: _t('经典棋盘格'), price: 0, a: '#eedcb8', b: '#e3cea6', line: 'rgba(130,96,58,.24)', border: '#a0784e', desc: _t('暖黄复古格纹地砖') },
    { id: 'wood', name: _t('废土原木板'), price: 180, a: '#c99768', b: '#bd8a5c', line: 'rgba(92,58,32,.28)', border: '#875b35', desc: _t('拼装回收木地板，温馨耐脏') },
    { id: 'steel', name: _t('防滑钢纹板'), price: 260, a: '#8c9ba5', b: '#7d8c96', line: 'rgba(42,54,64,.28)', border: '#546470', desc: _t('避难所工业钢板，结实硬核') },
    { id: 'retro_red', name: _t('复古红白砖'), price: 320, a: '#f0e2c8', b: '#d47462', line: 'rgba(120,56,44,.25)', border: '#9c4c3e', desc: _t('美式末日餐馆经典红白方砖') },
    { id: 'sandstone', name: _t('荒原砂岩石'), price: 380, a: '#d8be90', b: '#ccb080', line: 'rgba(118,88,48,.24)', border: '#947040', desc: _t('风蚀砂岩石砖，荒原质感') },
    { id: 'neon_dark', name: _t('赛博暗格砖'), price: 480, a: '#3d4559', b: '#333a4c', line: 'rgba(96,216,255,.26)', border: '#252b3a', desc: _t('暗色网格配微弱霓虹缝线') },
  ];

  const BOSS_LOOKS = [
    { id: 'pilot', sprite: 8, name: _t('废土飞行员'), desc: _t('护目镜夹克，穿梭次元裂隙的店长') },
    { id: 'mechanic', sprite: 7, name: _t('机修工坊主'), desc: _t('工具腰带在身，什么都能修也能烤') },
    { id: 'ranger', sprite: 9, name: _t('荒原游侠'), desc: _t('披风长靴，熟悉每一处废土拾荒点') },
    { id: 'cyber', sprite: 13, name: _t('霓虹骇客'), desc: _t('赛博街头范，用算法算账的潮人老板') },
    { id: 'scavenger', sprite: 15, name: _t('星际拾荒者'), desc: _t('全套探索服，从裂隙里淘出珍稀食材') },
    { id: 'clockwork', sprite: 11, name: _t('发条掌柜'), desc: _t('复古蒸汽机械装束，永远优雅迎客') },
  ];

  const CHEF_LOOKS = [0, 1, 5, 14];
  const WAITER_LOOKS = [2, 3, 6, 10, 12];
  // A name goes with the picture: every look above has its own list (tests/staff.cjs).
  const STAFF_NAMES = {
    0: [_t('阿火'), _t('炭烤小黑'), _t('炙烤阿强'), _t('废土食神'), _t('齿轮主厨')], // young cook
    1: [_t('老铁'), _t('烟熏老周'), _t('高压锅叔'), _t('熔炉老王'), _t('矿灯老李')], // bearded miner
    5: [_t('炖肉阿伯'), _t('菌菇大师'), _t('酸辣老赵'), _t('荒野老陈'), _t('砂锅阿公')], // old traveller
    14: [_t('铁锅阿妈'), _t('汤勺阿珍'), _t('辣椒婆婆'), _t('椒盐奶奶'), _t('泡菜外婆')], // grandmother
    2: [_t('微笑小桃'), _t('甜筒小美'), _t('茶水阿兰'), _t('铃铛')], // young woman, pink hair
    3: [_t('小灵通'), _t('风火轮'), _t('托盘七号'), _t('铁皮小福')], // robot
    6: [_t('小跑'), _t('招财小豆'), _t('迎宾小橘'), _t('雨衣小黄')], // child in a raincoat and gas mask
    10: [_t('礼貌阿文'), _t('闪送阿明'), _t('快脚阿飞'), _t('急先锋')], // bearded man, turban
    12: [_t('记账小晴'), _t('托盘小乐'), _t('辫子小甜'), _t('蹦跳小雀')], // girl with pigtails
  };
  // The best ability the talent market can roll: 2 + diner level, at most 10 (not for saves with everything open).
  const talentCap = lv => Math.min(CREW_TOP, 2 + lv);
  // Special staff: one may stand in each hour's talent list, marked 特, once its level is reached and while not employed. `perk` is the field on the employee;
  // the game reads it where the number is made. `look` is the picture per job (a name fits its picture: tests/staff-special.cjs); `wage` multiplies the daily wage.
  const SPECIAL_STAFF = [
    { id: 'buy', level: 4, roles: ['chef'], look: { chef: 5 }, name: _t('采买老赵'), skill: _t('当值时，买食材便宜 10%'), wage: 1.3, cut: .9 },
    { id: 'door', level: 4, roles: ['waiter'], look: { waiter: 6 }, name: _t('迎宾小飞'), skill: _t('招客和安抚，效果翻倍'), wage: 1.3, times: 2 },
    { id: 'thrift', level: 5, roles: ['chef'], look: { chef: 14 }, name: _t('省料大妈'), skill: _t('当值时，多 6% 的菜不用食材'), wage: 1.4, add: .06 },
    { id: 'night', level: 6, roles: ['chef', 'waiter'], look: { chef: 1, waiter: 3 }, name: _t('夜班鬼手'), skill: _t('只上晚班，晚班不耗体力'), wage: 1.4 },
    { id: 'away', level: 7, roles: ['waiter'], look: { waiter: 10 }, name: _t('看店老憨'), skill: _t('你不在时，店里能开到四成'), wage: 1.5 },
    { id: 'safe', level: 9, roles: ['chef'], look: { chef: 0 }, name: _t('暗厨阿毒'), skill: _t('他做的黑暗料理中毒几率降低 65%'), wage: 1.4 }
  ];
  // Special guests: about 1 in 20 guests, one at a time; each opens at a diner level. `look` is the picture (a guest sprite), `sign` the small sign over the head.
  const SPECIAL_GUESTS = [
    { id: 'rush', level: 3, look: 10, sign: '⏱️', name: _t('急脚'), wants: _t('点单后 15 秒内上菜'), gives: _t('付 2.5 倍，送 1 点能源（每天最多 2 点）'), catch: _t('等久了就走，名声小减') },
    { id: 'taste', level: 4, look: 6, sign: '🍃', name: _t('尝味娃'), wants: _t('不带毒、味不重的菜'), gives: _t('告诉你一种食材的隐藏喜好'), catch: _t('只付 4 成') },
    { id: 'swap', level: 5, look: 12, sign: '🔁', name: _t('换货客'), wants: _t('只用 I 到 III 级食材的菜'), gives: _t('用 3 份更高一级的食材抵账'), catch: _t('不给金币，每天最多 2 次') },
    { id: 'check', level: 6, look: 3, sign: '🧹', name: _t('巡检'), wants: _t('走时脏桌不超过 1 张'), gives: _t('名声，1 小时客流 +10%'), catch: _t('脏桌 3 张以上，罚金币') },
    { id: 'elder', level: 7, look: 14, sign: '⭐', name: _t('老舌头'), wants: _t('没吃过的菜，星级比客人期待高 1 星'), gives: _t('两倍的新菜名声'), catch: _t('不满意，评价算两次') },
    { id: 'convoy', level: 9, look: 2, sign: '👥', name: _t('车队领队'), wants: _t('4 张空桌和 4 份同一道菜'), gives: _t('4 餐多付 3 成'), catch: _t('没有 4 张空桌就走，不扣名声') }
  ];
  const SPECIAL_GUEST_RULE = { chance: .05, first: 1200, rushSec: 15, rushFast: 10, rushPay: 2.5, tastePay: .4, convoyPay: 1.3, swapPieces: 3, swapTop: 2, perDay: 2, lure: .1, lureMs: 3600000, fineShare: .05, convoySize: 4 };
  const STAFF_POOL = {
    chefTraits: [
      { tag: _t('火候老道'), skillDelta: 1, staminaDelta: 0, wageMul: 1.15, desc: _t('厨艺更稳，出餐更快') },
      { tag: _t('铁人耐力'), skillDelta: 0, staminaDelta: 18, wageMul: 1.05, desc: _t('体力上限高，能扛连班') },
      { tag: _t('省薪学徒'), skillDelta: -1, staminaDelta: 5, wageMul: 0.72, desc: _t('日薪实惠，适合前期扩张') },
      { tag: _t('星级名厨'), skillDelta: 2, staminaDelta: 10, wageMul: 1.45, desc: _t('高阶厨艺，镇店之宝') },
      { tag: _t('爆炒狂人'), skillDelta: 1, staminaDelta: -8, wageMul: 0.95, desc: _t('高爆发厨艺，体力消耗略快') },
      { tag: _t('慢工细活'), skillDelta: 0, staminaDelta: 12, wageMul: 0.9, desc: _t('稳定发挥，不易疲劳') },
      { tag: _t('夜班战神'), skillDelta: 1, staminaDelta: 15, wageMul: 1.2, desc: _t('精力充沛，越晚越精神') },
    ],
    waiterTraits: [
      { tag: _t('笑容满面'), greetDelta: 0.18, staminaDelta: 0, wageMul: 1.12, desc: _t('招待加成高，客人更耐心') },
      { tag: _t('飞毛腿'), greetDelta: 0.1, staminaDelta: 10, wageMul: 1.1, desc: _t('跑堂积极，体力充沛') },
      { tag: _t('铁脚板'), greetDelta: 0, staminaDelta: 20, wageMul: 1.05, desc: _t('体力上限超高，适合满座店') },
      { tag: _t('嘴甜迎客'), greetDelta: 0.25, staminaDelta: -5, wageMul: 1.22, desc: _t('超强招待安抚能力') },
      { tag: _t('勤工俭学'), greetDelta: -0.05, staminaDelta: 8, wageMul: 0.75, desc: _t('日薪极低，性价比之选') },
      { tag: _t('金牌领班'), greetDelta: 0.22, staminaDelta: 14, wageMul: 1.38, desc: _t('全方位顶级服务体验') },
      { tag: _t('细心周到'), greetDelta: 0.12, staminaDelta: 6, wageMul: 1.0, desc: _t('稳定可靠，很少出错') },
    ],
  };

  // Strolling other players' diners. learnChance applies from the learnAfter-th order of the same dish on,
  // rising by learnStep per further order up to learnMax. That is a one-star dish: learnSlow stretches it for one to
  // five stars (s times the orders for every rise, a chance of 1/s). On average about 14, 28, 51, 79 and 116 orders.
  // Collection recipes are not stretched: their own roll (D.tasteRecipeChance) is rare enough.
  // Before learnSlowFrom every dish counts as one star. Saturday 2027-01-02 12:00 UTC+8, where the weekly event turns over.
  // A trader sometimes walks into the diner: at most one visit per gapMin minutes, chance per second after that, waits waitSec for an answer.
  // Buying by recipe: portions kept of each dish, most of one item, the share of the gold the chef may spend
  // on his own each hour, and the highest tier the market sells.
  const AUTO_BUY = { portions: 5, itemMax: 30, maxTier: 3 };
  // Buying food without being asked (app.js, stepShopping). batchMin: minutes between deliveries, at fixed times of the clock. spare: a little more
  // than guests ate lately. share: of the gold, the most one delivery may cost. low: a dish is running out with this part of a delivery left.
  // tripSec: how long somebody is out to buy. waitSec: so close to a delivery nobody goes. restSec: until somebody looks again.
  const SHOP = { batchMin: 10, spare: 1.1, share: .5, low: .1, tripSec: 45, sayTicks: 3, callSec: 6, holdSec: 20, waitSec: 60, restSec: 60 };
  // Ordering a chosen material. The price starts at `start` times the fair one and rises by `rise` for every `lot` pieces of the
  // same kind bought within the hour, and once more for every `allLot` pieces of anything, so a wide menu does not dodge it.
  // Both lots grow with the guests a diner has (`size`), so a big one can buy for all its tables. Ordering is easy but eats
  // the profit. Traders, the factory and exploring are cheaper. tests/ledger.cjs runs whole diners with these numbers: no diner that
  // is staffed for its size loses money on dishes of two stars or more, and more tables or more stars always earn more.
  // The chef keeps enough portions ready for `aheadMin` minutes of guests.
  const ORDER = { start: 1.08, rise: .01, lot: 10, allLot: 150, maxTier: 3, aheadMin: 3,
    size: rep => Math.max(1, FOOTFALL.perHour(rep) / 200),
    ahead: (rep, dishes) => Math.max(2, Math.ceil(FOOTFALL.perHour(rep) / 60 * ORDER.aheadMin / Math.max(1, dishes))) };
  // bought: pieces of this kind ordered this hour; all: pieces of every kind.
  function orderPrice(id, bought = 0, all = bought, size = 1) { return Math.ceil(getItemBasePrice(id) * (ORDER.start + ORDER.rise * (Math.floor(bought / (ORDER.lot * size)) + Math.floor(all / (ORDER.allLot * size))))); }
  function orderCost(id, bought = 0, qty = 1, all = bought, size = 1) { let sum = 0; for (let i = 0; i < qty; i++) sum += orderPrice(id, bought + i, all + i, size); return sum; }
  const DINER_TRADER = { gapMin: 6, firstMin: 2, chance: 1 / 240, waitSec: 15 };
  const SOCIAL = { learnAfter: 5, learnChance: 0.05, learnStep: 0.01, learnMax: 0.15, learnSlow: [1, 2.5, 5, 8, 12], learnSlowFrom: Date.UTC(2027, 0, 2, 4), reviewMax: 80, strollPool: 20,
    mailKeep: 80, pollSec: 300, noticeSec: 1800,
    // Paid orders one player can place at one diner per day, and how far back late ones are counted.
    // Payer and diner must agree on the day, so it is the same everywhere: it starts at midnight UTC+8.
    ordersPerDay: 3, payBackDays: 30, dayShift: 8 * 3600000 };

  // Knife duels between diners (duel.js). stakes: fame the challenger can put up; most and the daily limits are checked by the server too (firestore.rules).
  // perDay: challenges a player makes, perDiner: at the same diner, atKeeper: how often one diner can be challenged. shown: diners offered at once.
  // part: a diner loses at most 1/part of the fame it had at the first challenge of the day; once the won stakes reach that, nobody can challenge it until tomorrow.
  // showMs: how long both sets can be seen; stepMs: one step of the cutting.
  const GMS = ['LZ39ZCVY'];      // player IDs that see the GM page in Settings (gmAccount in app.js)
  const DUEL = { stakes: [10, 50, 100, 200, 500], most: 500, perDay: 3, perDiner: 2, atKeeper: 6, part: 10, shown: 8 };

  // The name a player gives the diner (state.dinerName). Other players see it, so what may stand in it is decided here, when it is typed and again when it is read.
  // room: a Chinese character or an emoji takes 2, anything else 1. The boards and the duels carry it inside the name of the owner, after a line break (seal, open):
  // the server's rules allow 40 characters there, and an older game simply shows both.
  const DINER_NAME = (() => {
    const room = 18, wide = c => /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]|\p{Extended_Pictographic}/u.test(c);
    const size = t => Array.from(t).reduce((n, c) => n + (c === '\ufe0f' ? 0 : wide(c) ? 2 : 1), 0);
    // Letters of the scripts the game can draw, digits, emoji and common marks. No control characters, nothing invisible, nothing that turns the line around.
    const GOOD = /\p{Extended_Pictographic}\ufe0f?|[\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Greek}\p{Nd}ー ·・•。，、！？：～…—,.!?:~&+\-_#'’()（）「」『』]/gu;
    const clean = t => (String(t ?? '').slice(0, 200).normalize('NFC').replace(/[\u115f\u1160\u3164\uffa0]/g, '').replace(/\s+/g, ' ').match(GOOD) || []).join('').replace(/ +/g, ' ').trim();
    // Insults, hate, sex, politics, adverts, and names that pose as the staff of the game. Short words count only when they stand alone, so 'Scunthorpe' passes.
    const HAN_BAD = /傻[逼比屄叉]|煞笔|操你|肏|屄|草你妈|草泥马|日你妈|你妈[逼的]?死|妈[逼屄]|尼玛|鸡巴|雞巴|婊子|贱人|狗娘养|王八蛋|去死|强奸|強姦|轮奸|卖淫|賣淫|嫖娼|约炮|約炮|裸聊|色情|黄片|毒品|冰毒|海洛因|习近平|習近平|毛泽东|毛澤東|共产党|共產黨|法轮功|法輪功|纳粹|納粹|希特勒|支那|黑鬼|官方|客服|管理员|管理員|加微信|加v信|代充|赌博|賭博|博彩/;
    const ANY_BAD = /fuck|nigg(er|a)|faggot|motherf|asshole|bitch|porn|hitler|bullshit|https?|www\.|\.(com|net|cn|org)/, WORD_BAD = /^(shit|cunt|fag|nazi|rape|rapist|whore|slut|pussy|penis|sex|admin|gm|official)s?$/;
    const plain = t => t.normalize('NFKC').toLowerCase().replace(/[0134$5@]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', $: 's', 5: 's', '@': 'a' }[c]));
    const rude = t => { const p = plain(t), tight = p.replace(/[^\p{L}\p{N}]/gu, ''); return HAN_BAD.test(tight) || ANY_BAD.test(p) || ANY_BAD.test(tight) || p.split(/[^\p{L}\p{N}]+/u).some(w => WORD_BAD.test(w)); };
    // What a player typed: the name, or why it cannot be used. An empty one takes the name away.
    function check(typed) {
      const name = clean(typed), said = String(typed ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
      return size(name) > room ? { why: 'long' } : name !== said ? { why: 'odd', name } : rude(name) ? { why: 'rude' } : { name };
    }
    // A name from a save or from the server: '' when it is not one that could have been typed here.
    const read = t => { const name = typeof t === 'string' ? clean(t) : ''; return name && size(name) <= room && !rude(name) ? name : ''; };
    // A line for the server without a field of its own for the diner, and back.
    const seal = ({ diner, ...row }) => { const owner = String(row.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 20), shop = read(diner); return { ...row, name: shop ? owner + '\n' + shop : owner }; };
    const open = text => { const [name, diner] = String(text ?? '').split('\n'); return { name: name.trim().slice(0, 20), diner: read(diner) }; };
    return { room, check, read, seal, open };
  })();

  // Gold in full, with commas; and short for narrow places (12.3k, 1.23m, 4.5b), rounded down so it never shows more than there is.
  const money = n => (Number(n) || 0).toLocaleString('en-US');
  function shortMoney(n) {
    n = Math.floor(Number(n) || 0);
    if (Math.abs(n) < 1e5) return money(n);
    const [unit, mark] = Math.abs(n) >= 1e9 ? [1e9, 'b'] : Math.abs(n) >= 1e6 ? [1e6, 'm'] : [1e3, 'k'];
    const step = Math.abs(n) >= 100 * unit ? 1 : Math.abs(n) >= 10 * unit ? 10 : 100;
    return money(Math.trunc(n / (unit / step)) / step) + mark;
  }

  // Milliseconds before a ring starts, and before a burst of rapid taps.
  const RING = { ready: 3000, rush: 500, end: 2100, sharp: 1600, lid: 750 };   // end: the letters after a fight. A chest: sharp: the show after three precise turns; lid: the open chest before its card

  global.RIFT_DATA = {
    money, shortMoney, RING,
    TIERS, rarity, rarityText, ENCOUNTERS, JOBS, jobRing, chestRing, PORTALS, windowMs, grade, ITEMS, UTENSILS, FURNITURE, PAIR_ROWS, STAFF_TEMPLATES, SIM_SCENES, CUSTOMER_TYPES, DARK_CUSTOMER_TYPES, DARK, UPGRADES,
    DINER_TRADER, FLOORS, FLOOR_STYLES, BOSS_LOOKS, CHEF_LOOKS, WAITER_LOOKS, STAFF_NAMES, SPECIAL_STAFF, SPECIAL_GUESTS, SPECIAL_GUEST_RULE, talentCap, STAFF_POOL,
    WALL_BASES, WALL_PAPERS, WALL_COLORS, WALL_ITEMS, DECOR, FRONT_STYLES, FRONT_COLORS, OUTDOOR_ITEMS, EXPLORE_LEVELS, YIELD, FOUND, yieldOf, pieces, found, ringHits, TOP_AMBUSH, MERCHANT_TYPES, MERCHANT_LEVELS, DAILY_QUEST_TEMPLATES,
    UR_RECIPES: [], COLLECTION: [], ENERGY, BOX_TELEPORT_COST, SOCIAL, DUEL, DINER_NAME, GMS, AUTO_BUY, SHOP, ORDER, orderPrice, orderCost, gatherLimit,
    getStackCap, isVessel, getItemBasePrice, getMerchantSellPrice, getMerchantBuyPrice,
    getExploreLevelDef, calcSuggestedPrice, getMaxAcceptablePrice, getDishMaxPrice, getPriceLimit, getMenuPrice, GUESTS, ORDER_WEIGHT, dishOrderWeight, AWAY, getCookSeconds, chefSpeed, patienceSeconds, getSpecialScanCost, getDefeatLoss, getRepTitle,
    getExpectedChefSkill, CREW_TOP, WAGE, staffWage, getQueuePatienceSec, FOOTFALL, CROWD, DOOR, LINGER, POISON_REP, FAME, dishWorth, oldSuggestedPrice, dishRate, thriftChance, COUNTER_BACK, cashierTile, stoveTile, isRug, footprint, covers, floorCells, roomFits, roomDoor, cutOff, fitLargePieces,
    normalizeShape, rotateShape, flipShape, shapeBounds, goodsDef, SUPPLIES, GEAR, FIELD, armorGuard,
    EQUIP_SLOTS, EQUIP_ITEMS, RARES, CURIO_DROP, rarePic, KIT, kitPic, BOOK, bookPic, bookSprite, chestPic, chestIco, rollRandomEquip, PAN_SLOTS, STAT_CAPS, panTrait, panTraitsList, calcEquipStats, WEAPON_ATTACK, tenth, cutGear,
    FARM, FARM_RECIPES, growPlan, makePlan, drawList,
    stepsToLevel, analyzeFrameData, chooseCategoriesFromMath,
    LAB, LAB_METHODS, LAB_STEPS, LAB_ALL, labRules, FLAVORS, TEXTURES, TRAITS, REMOVES, TASTE, tasteOf, knownTaste, hiddenLikes, useFinds, isSpice, labItem, labLimit, texPair, texFits, texHome, labOwn, labTextures, labGained, labGives, labClash, labChanges, TEX_OPPOSITE, labTraits, labFlavors, labFresh, labHeat, labOpposed, labCancel, labApply, labAir, labMeets, labRange, ediblePoints, evaluateDish
  };
})(typeof window !== 'undefined' ? window : globalThis);
