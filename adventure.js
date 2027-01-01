var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Map adventure: an endless square map that is different for every player.
// Cells are never stored. Each one is computed from the seed, its position and, for beasts, the calendar day.
(function (global) {
  'use strict';
  const LANDS = [
    { id: 'desert', name: _t('荒漠'), ground: ['#e9b777', '#e4ae6c'], props: [0, 1, 2, 3], foes: [0, 3], cat: 'meat' },
    { id: 'marsh', name: _t('菌沼'), ground: ['#8fae72', '#86a66a'], props: [4, 5, 6, 7], foes: [1, 4], cat: 'plant' },
    { id: 'shore', name: _t('废水滩'), ground: ['#7fb6ad', '#76ada5'], props: [8, 9, 1, 7], foes: [5, 6], cat: 'sea' },
    { id: 'city', name: _t('废城'), ground: ['#a79c98', '#9e938f'], props: [10, 11, 8, 3], foes: [2, 7], cat: 'junk' }
  ];
  // icon: [sheet, cell]. speed and arc bend the ring, tough scales the life, so every beast plays differently.
  const FOES = [
    { name: _t('裂齿兽'), icon: ['foes', 0], cat: 'meat', speed: 1.05, arc: 1, tough: 1 },
    { name: _t('噬粮蜂群'), icon: ['foes', 1], cat: 'plant', speed: 1.12, arc: 1.15, tough: .85 },
    { name: _t('荒原劫匪'), icon: ['foes', 2], cat: 'junk', speed: 1.1, arc: .92, tough: 1, gold: 25 },
    { name: _t('沙涡虫'), icon: ['advfoes', 3], cat: 'meat', speed: .85, arc: .88, tough: 1 },
    { name: _t('泡泡沼蛙'), icon: ['advfoes', 0], cat: 'plant', speed: .9, arc: 1.1, tough: 1.15 },
    { name: _t('铁钳罐蟹'), icon: ['advfoes', 1], cat: 'sea', speed: .8, arc: .95, tough: 1.2 },
    { name: _t('电光鳗'), icon: ['advfoes', 2], cat: 'sea', speed: 1.15, arc: 1.05, tough: .8 },
    { name: _t('废铁傀儡'), icon: ['advfoes', 4], cat: 'junk', speed: .7, arc: .85, tough: 1.35 }
  ];
  const MIMIC = { name: _t('裂隙宝箱怪'), icon: ['book', 'mimic'], met: 'foes3', cat: 'junk', speed: 1, arc: .9, tough: 1.2 };   // only out of a chest
  const RULES = { sight: 2, beastSight: 4, ring: 25, beast: .045, junk: .025, ruin: .005, junkDays: 3, lose: .3,
    // Stamina belongs to the old walking map alone, which no key opens any more. Bosses, cruises and ruins never cost any.
    stamina: 100, cost: { walk: .4, fight: 8, junk: 6, ruin: 7 },
    slowMin: 480, homeMin: 60,                                             // minutes from empty to full: on the road, in the diner
    bag: 5, heal: 20, healStar: 8 };
  // minutes to full, minutes until it can be pitched again, boxes sent from the diner per day, price of this level
  const CAMPS = [
    { rest: 60, wait: 60, boxes: 2, cost: 0 }, { rest: 45, wait: 45, boxes: 3, cost: 4000 }, { rest: 30, wait: 30, boxes: 4, cost: 12000 },
    { rest: 20, wait: 20, boxes: 5, cost: 30000 }, { rest: 10, wait: 10, boxes: 6, cost: 80000 }
  ];

  function hash(...a) {
    let h = 2166136261;
    for (const v of a) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; }
    return (h >>> 0) / 4294967296;
  }
  const dayOf = (ms = Date.now()) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000) / 86400000);
  function world(seed) {
    // Lands are patches around scattered centres, about seven cells wide.
    function land(x, y) {
      if (Math.hypot(x, y) < 3) return LANDS[0];
      const gx = Math.floor(x / 7), gy = Math.floor(y / 7);
      let best = 0, near = Infinity;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const cx = (gx + i + hash(seed, gx + i, gy + j, 11)) * 7, cy = (gy + j + hash(seed, gx + i, gy + j, 12)) * 7, d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d < near) { near = d; best = Math.floor(hash(seed, gx + i, gy + j, 13) * LANDS.length); }
      }
      return LANDS[best];
    }
    const level = (x, y) => Math.min(5, 1 + Math.floor(Math.hypot(x, y) / RULES.ring));
    function thing(x, y, day) {
      if (!x && !y) return { kind: 'home' };
      if (Math.abs(x) + Math.abs(y) < 2) return null;
      const r = hash(seed, x, y, 1);
      if (r < RULES.ruin) return { kind: 'ruin' };
      if (r < RULES.ruin + RULES.junk) return { kind: 'junk' };
      if (hash(seed, x, y, 2, day) >= RULES.beast) return null;
      const foes = land(x, y).foes;
      return { kind: 'beast', foe: foes[Math.floor(hash(seed, x, y, 3, day) * foes.length)] };
    }
    return { land, level, thing };
  }

  // Lit cells as 16 x 16 bit blocks. 100,000 steps stay near 300 KB, so they have their own storage key.
  function fog(saved = {}) {
    const blocks = new Map(Object.entries(saved).map(([k, hex]) => [k, Uint16Array.from({ length: 16 }, (_, i) => parseInt(hex.slice(i * 4, i * 4 + 4), 16) || 0)]));
    const at = (x, y) => [(x >> 4) + ',' + (y >> 4), y & 15, 1 << (x & 15)];
    return {
      has(x, y) { const [k, row, bit] = at(x, y), b = blocks.get(k); return !!b && !!(b[row] & bit); },
      light(x, y) { const [k, row, bit] = at(x, y); let b = blocks.get(k); if (!b) blocks.set(k, b = new Uint16Array(16)); const fresh = !(b[row] & bit); b[row] |= bit; return fresh; },
      dump: () => Object.fromEntries([...blocks].map(([k, b]) => [k, Array.from(b, v => v.toString(16).padStart(4, '0')).join('')]))
    };
  }

  // ---- Skills. Each comes from a kitchen tool or tactical mastery. The player picks what sets it off; harder triggers hit harder.
  // tag: the short word on the battle chip.
  // every: presses from one firing to the next for an ordinary player, simulated over all bosses at normal. power makes up for it, so that
  // power / every comes out near .3 for the usual ones. miss1, low3 and start1 answer a moment and have no steady rate.
  const TRIGGERS = {
    combo3: { name: _t('连续按中 3 次'), tag: _t('连中'), need: 3, power: 1, every: 3 }, combo5: { name: _t('连续按中 5 次'), tag: _t('连中'), need: 5, power: 1.8, every: 6 },
    sharp2: { name: _t('连续精准 2 次'), tag: _t('精准'), need: 2, power: 1.2, every: 5, sharp: true }, sharp3: { name: _t('连续精准 3 次'), tag: _t('精准'), need: 3, power: 2, every: 10, sharp: true },
    alt3: { name: _t('交替左右 3 次'), tag: _t('交替'), need: 3, power: 2, every: 9, alt: true }, crit2: { name: _t('累计暴击 2 次'), tag: _t('暴击'), need: 2, power: 1.6, every: 7, crit: true },
    charge100: { name: _t('环内蓄力满槽'), tag: _t('蓄力'), need: 100, power: 6, every: 50, charge: true },
    side4: { name: _t('连续按对方位 4 次'), tag: _t('方位'), need: 4, power: 2, every: 8, side: true }, react1: { name: _t('引发一次属性反应'), tag: _t('连锁'), need: 1, power: 1.2, every: 5, react: true },
    miss1: { name: _t('每次失误时（不造成伤害）'), tag: _t('失误'), need: 1, power: 2, miss: true }, low3: { name: _t('只剩 1 颗心时按中 3 次'), tag: _t('绝境'), need: 3, power: 3, low: true },
    start1: { name: _t('开场第一次按中（每场一次）'), tag: _t('开场'), need: 1, power: 5, start: true }
  };
  // ---- Tastes. Many skills leave one on the foe. A different one on top uses both up in a reaction, so the pair and the order matter.
  const ELEMENTS = { heat: { name: _t('热'), ico: '🔥' }, cold: { name: _t('冷'), ico: '❄️' }, oil: { name: _t('油'), ico: '🛢️' }, shock: { name: _t('电'), ico: '⚡' } };
  // p: power of the skill that set it off. x: 2 after a flash freeze, else 1. Keys hold the two tastes in alphabetical order.
  const REACTIONS = {
    'heat+oil': { name: _t('爆燃'), text: m => _t`造成 ${dmg(80, 1, m)} 伤害，每连中 1 次再加 ${dmg(7, 1, m)}`, go: (b, p, x) => b.hurt((80 + 7 * Math.min(20, b.combo)) * p * x) },
    'cold+heat': { name: _t('热胀冷缩'), text: () => _t('接下来 4 次命中敌人受伤 +20%'), go: (b, p, x) => { b.vuln = Math.max(b.vuln, 4 * x); } },
    'heat+shock': { name: _t('过载'), text: () => _t('接下来 3 次命中必暴击'), go: (b, p, x) => { b.zap = Math.max(b.zap, 3 * x); } },
    'cold+oil': { name: _t('凝脂'), text: () => _t('接下来 5 次，指针慢三成半，目标大小不变'), go: (b, p, x) => { b.slow = Math.max(b.slow, 5 * x); b.wide = Math.max(b.wide, 5 * x); } },
    'oil+shock': { name: _t('电炸'), text: m => _t`造成 ${dmg(55, 1, m)} 伤害，蓄力 +12%`, go: (b, p, x) => { b.hurt(55 * p * x); b.fill(12 * x); } },
    'cold+shock': { name: _t('超导'), text: () => _t('每一格的触发进度 +1'), go: (b, p, x) => b.prep(x) }
  };
  const DARK = [                                                          // what a dark dish can turn out to be
    (b, p) => b.hurt(175 * p), (b, p) => { b.heal(times(p)); b.guard = Math.max(b.guard, times(p)); },
    (b, p) => { b.slow = Math.max(b.slow, turns(p)); b.wide = Math.max(b.wide, turns(p)); }, (b, p) => { b.hurt(120 * p); b.fill(15 * p); }
  ];
  // A slowed pointer is easier to stop, so the target is smaller meanwhile (arc). It adds no damage (Vinz): fewer presses fit into the time,
  // and that is its price. Holds for every source of `slow`.
  const SLOW = { speed: .65, arc: .7 };
  // Griddle Guard: its shields come on top of the ones the player has, up to `most`. Once it went off, every shield held makes all damage `each` stronger until
  // the fight ends. A miss costs a shield and so some damage: it pays the player who does not slip, where Counter Parry saves the one who does.
  // Simulated: shields alone change nothing, .05 is the best skill of all.
  const PLATE = { most: 6, each: .03, grow: .02 }, plateEach = lv => PLATE.each + PLATE.grow * (lv - 1);
  // Whole counts can stand still from one level to the next, so the skills that give nothing but a count have a second number that grows with the level alone
  // (lv: rankPower, 1 to 1.5). Surge Crit: more damage per hit in a row. Counter Parry: more charge for a miss it stops.
  const surgeOf = lv => Math.round(10 + 12 * (lv - 1)), parryFill = lv => SAVED + 4 * (lv - 1);
  const turns = p => Math.ceil(3 * p - 1e-9), times = p => Math.max(1, Math.round(p));
  // All damage is a percentage of the attack, never a fixed number, so a skill keeps its worth to the end of the game.
  // text(p, m): p is the power, m the attack over ATTACK.base. It shows the percentage and, when m is given, what that comes to now.
  const dealt = (n, p, m = 1) => Math.round(n / 100 * ATTACK.base * p * m);
  const dmg = (n, p, m) => _t`攻击力 ${Math.round(n * p)}%` + (m ? ` [${dealt(n, p, m)}]` : '');
  const SKILLS = {
    torch: { name: _t('火把猛击'), ico: '🔥', el: 'heat', text: (p, m) => _t`造成 ${dmg(70, p, m)} 伤害`, go: (b, p) => b.hurt(70 * p) },
    hands: { name: _t('掌心回气'), ico: '🧤', text: (p, m) => _t`恢复 ${times(p)} 颗心，满心时改为 ${dmg(45, p, m)} 伤害`, go: (b, p) => b.lives < b.maxLives ? b.heal(times(p)) : b.hurt(45 * p) },
    iron_plate: { name: _t('铁板挡击'), ico: '🛡️', text: (p, m, lv = 1) => _t`格挡 +${times(p)}（最多叠到 ${PLATE.most}）。发动后到本场结束，每层格挡让伤害 +${Math.round(plateEach(lv) * 1000) / 10}%`, go: (b, p, self, lv = 1) => { b.guard = Math.max(b.guard, Math.min(PLATE.most, b.guard + times(p))); b.plate = Math.max(b.plate, plateEach(lv)); } },
    boil_pot: { name: _t('热汤泼洒'), ico: '🍲', el: 'heat', text: (p, m) => _t`接下来 ${turns(p)} 次按中各加 ${dmg(40, 1, m)} 伤害`, go: (b, p) => { b.burn = Math.max(b.burn, turns(p)); } },
    mortar: { name: _t('研磨破绽'), ico: '🪨', text: p => _t`接下来 ${turns(p)} 次按中，精准范围变大`, go: (b, p) => { b.open = Math.max(b.open, turns(p)); } },
    smoker: { name: _t('烟雾扰敌'), ico: '💨', text: p => _t`接下来 ${turns(p)} 次，按中范围加宽四成`, go: (b, p) => { b.wide = Math.max(b.wide, turns(p)); } },
    freezer: { name: _t('冰霜减速'), ico: '❄️', el: 'cold', text: (p, m) => _t`造成 ${dmg(160, p, m)} 伤害，接下来 ${turns(p)} 次，指针慢三成半，目标窄三成`, go: (b, p) => { b.hurt(160 * p); b.slow = Math.max(b.slow, turns(p)); } },
    fry_drum: { name: _t('滚油爆发'), ico: '🛢️', el: 'oil', text: (p, m) => _t`造成 ${dmg(75, p, m)} 伤害，敌人过半血时加倍`, go: (b, p) => b.hurt(75 * p * (b.hp > b.max / 2 ? 2 : 1)) },
    microwave: { name: _t('脉冲连击'), ico: '📡', el: 'shock', text: (p, m) => _t`造成 ${dmg(40, p, m)} 伤害，每连中 1 次再加 ${dmg(7, p, m)}（最多算 20 次）`, go: (b, p) => b.hurt((40 + 7 * Math.min(20, b.combo)) * p) },
    quantum: { name: _t('裂隙斩'), ico: '⚛️', text: (p, m) => _t`造成 ${dmg(155, p, m)} 伤害`, go: (b, p) => b.hurt(155 * p) },
    overcharge: { name: _t('蓄能必爆'), ico: '⚡', el: 'shock', text: (p, m, lv = 1) => _t`接下来 ${times(p)} 次命中必暴击，每连中 1 次再加 ${dmg(surgeOf(lv), 1, m)} 伤害（最多算 10 次）`, go: (b, p, self, lv = 1) => { b.surge = b.sureCrit ? Math.max(b.surge, surgeOf(lv)) : surgeOf(lv); b.sureCrit = Math.max(b.sureCrit, times(p)); } },
    vamp_feast: { name: _t('嗜血盛宴'), ico: '🩸', text: (p, m) => _t`造成 ${dmg(115, p, m)} 伤害，4 连击以上时额外回 1 心`, go: (b, p) => { b.hurt(115 * p); if (b.combo >= 4 && b.lives < b.maxLives) b.heal(1); } },
    counter_parry: { name: _t('弹反架势'), ico: '⚔️', text: (p, m, lv = 1) => _t`之后 ${times(p)} 次失误不掉心，首领的反击和中毒也挡得住（触发当次不算）。每挡住 1 次，蓄力 +${parryFill(lv)}%`, go: (b, p, self, lv = 1) => { b.parryFill = b.parry ? Math.max(b.parryFill, parryFill(lv)) : parryFill(lv); b.parry = Math.max(b.parry, times(p)); } },
    fever_beat: { name: _t('狂热节拍'), ico: '🎵', text: p => _t`接下来 ${turns(p)} 次命中加快节奏、连击 +2 且伤害 +15%`, go: (b, p) => { b.fever = Math.max(b.fever, turns(p)); } },
    armor_break: { name: _t('破甲重击'), ico: '💥', text: (p, m) => _t`造成 ${dmg(60, p, m)} 伤害，接下来 ${turns(p)} 次命中敌人受伤 +20%`, go: (b, p) => { b.hurt(60 * p); b.vuln = Math.max(b.vuln, turns(p)); } },
    combo_lock: { name: _t('磁力锁连'), ico: '🧲', el: 'shock', text: (p, m) => _t`造成 ${dmg(85, p, m)} 伤害，之后 ${times(p)} 次失误不断连击并加宽下次判定（由失误触发时无效）`, go: (b, p) => { b.hurt(85 * p); if (!b.still) b.lock = Math.max(b.lock, times(p)); } },
    oven: { name: _t('淋油烘烤'), ico: '♨️', el: 'oil', text: (p, m) => _t`造成 ${dmg(60, p, m)} 伤害，蓄力 +${Math.round(5 * p)}%`, go: (b, p) => { b.hurt(60 * p); b.fill(5 * p); } },
    kiln: { name: _t('窑变重压'), ico: '🧱', el: 'heat', text: (p, m) => _t`造成 ${dmg(85, p, m)} 伤害，敌人身上有冷、油或电时加倍`, go: (b, p) => b.hurt(85 * p * (b.mark && b.mark !== 'heat' ? 2 : 1)) },
    solar: { name: _t('聚光终结'), ico: '☀️', el: 'heat', text: (p, m) => _t`造成 ${dmg(105, p, m)} 伤害，敌人血量低于三成半时变 2.5 倍`, go: (b, p) => b.hurt(105 * p * (b.hp < b.max * .35 ? 2.5 : 1)) },
    jar: { name: _t('盐壳护体'), ico: '🏺', text: (p, m) => _t`格挡 +1（最多补到 2），每层格挡造成 ${dmg(35, p, m)} 伤害`, go: (b, p) => { b.guard = Math.max(b.guard, Math.min(2, b.guard + 1)); b.hurt(35 * p * Math.min(5, b.guard)); } },
    steamer: { name: _t('层层蒸汤'), ico: '🥟', text: (p, m) => _t`接下来 3 次按中各加 ${dmg(35, p, m)} 伤害，中途不失误就恢复 ${times(p)} 颗心并得 1 次格挡`, go: (b, p) => { b.steam = 3; b.steamDmg = 35 * p; b.steamHeal = times(p); } },
    last_bite: { name: _t('最后一口'), ico: '🍙', text: (p, m) => _t`每场一次：致命失误时改为回到 2 颗心，并造成 ${dmg(265, p, m)} 伤害。用过后改为 ${dmg(100, p, m)} 伤害`, go: (b, p) => { if (b.saved) b.hurt(100 * p); else b.last = Math.max(b.last, 265 * p); } },
    cryo: { name: _t('速冻锁鲜'), ico: '🧊', el: 'cold', text: (p, m) => _t`造成 ${dmg(65, p, m)} 伤害，下一次属性反应效果加倍`, go: (b, p) => { b.hurt(65 * p); b.boost = 1; } },
    sousvide: { name: _t('慢煮入味'), ico: '🌡️', text: p => _t`接下来 ${turns(p)} 次按中，把四成伤害另外存进锅里，煮好或再次发动时一起放出`, go: (b, p) => { b.serve(); b.stew = turns(p); } },
    centrifuge: { name: _t('离心回响'), ico: '🧬', text: p => _t`把上一个发动的技能再放一次，威力 ${Math.round(100 * p)}%`, go: (b, p) => { const was = b.prior; if (!was) return b.hurt(80 * p); b.cast(was.id, was.p * p, was.p * p, was.lv); b.prior = was; } },
    dark_dish: { name: _t('黑暗料理'), ico: '☠️', el: b => Object.keys(ELEMENTS)[Math.floor(b.rng() * 4)], text: (p, m) => _t`随机一种：${dmg(175, p, m)} 伤害、回心加格挡、减速加宽、伤害加蓄力。属性也随机`, go: (b, p) => DARK[Math.floor(b.rng() * DARK.length)](b, p) },
    prep: { name: _t('提前备料'), ico: '🔪', text: p => _t`其他格的触发进度 +${times(p)}，蓄力 +${Math.round(8 * p)}%`, go: (b, p, self) => { b.prep(times(p), self); b.fill(8 * p); } },
    feast: { name: _t('满汉全席'), ico: '🍱', text: p => _t`从所有技能格里随机抽 3 个技能各发动一次，威力 ${Math.round(35 * p)}%（离心回响和提前备料除外）`, go: (b, p) => { const pool = b.skills.flatMap(s => s.ids).filter(k => !COPIES.includes(k.id)); for (let i = 0; i < 3 && pool.length && b.hp > 0; i++) { const [k] = pool.splice(Math.floor(b.rng() * pool.length), 1); { const own = .35 * p * rankPower(k.rank); b.cast(k.id, own, own, rankPower(k.rank)); } } } }
  };
  // Percent of the attack a skill deals at once at power 1, without its conditions. A skill not listed deals none by itself.
  const SKILL_HIT = { torch: 70, freezer: 160, fry_drum: 75, microwave: 40, quantum: 155, vamp_feast: 115, armor_break: 60, combo_lock: 85, oven: 60, kiln: 85, solar: 105, jar: 35, cryo: 65 };
  const COPIES = ['centrifuge', 'feast', 'prep'];                          // these work on other skills and are never copied themselves
  // ---- Skill tree. Four branches, each with two lanes below its first skill; a skill opens when the one above it is learned and its kitchen tool (if any) is owned.
  // Each rank costs as many points as its row; ranks 2 and 3 add a quarter of the power each. Points come from map battles won.
  const TREE = {
    torch: { col: 0, row: 1 }, boil_pot: { col: 0, row: 2, from: 'torch' }, fry_drum: { col: 0, row: 3, from: 'boil_pot' }, overcharge: { col: 0, row: 4, from: 'fry_drum' },
    hands: { col: 1, row: 1 }, iron_plate: { col: 1, row: 2, from: 'hands' }, microwave: { col: 1, row: 3, from: 'iron_plate' }, quantum: { col: 1, row: 4, from: 'microwave' },
    smoker: { col: 2, row: 1 }, mortar: { col: 2, row: 2, from: 'smoker' }, freezer: { col: 2, row: 3, from: 'mortar' }, vamp_feast: { col: 2, row: 4, from: 'freezer' },
    counter_parry: { col: 3, row: 1 }, fever_beat: { col: 3, row: 2, from: 'counter_parry' }, armor_break: { col: 3, row: 3, from: 'fever_beat' }, combo_lock: { col: 3, row: 4, from: 'armor_break' },
    oven: { col: 0, row: 2, lane: 1, from: 'torch' }, kiln: { col: 0, row: 3, lane: 1, from: 'oven' }, solar: { col: 0, row: 4, lane: 1, from: 'kiln' },
    jar: { col: 1, row: 2, lane: 1, from: 'hands' }, steamer: { col: 1, row: 3, lane: 1, from: 'jar' }, last_bite: { col: 1, row: 4, lane: 1, from: 'steamer' },
    cryo: { col: 2, row: 2, lane: 1, from: 'smoker' }, sousvide: { col: 2, row: 3, lane: 1, from: 'cryo' }, centrifuge: { col: 2, row: 4, lane: 1, from: 'sousvide' },
    dark_dish: { col: 3, row: 2, lane: 1, from: 'counter_parry' }, prep: { col: 3, row: 3, lane: 1, from: 'dark_dish' }, feast: { col: 3, row: 4, lane: 1, from: 'prep' }
  };
  const BRANCHES = [_t('攻击'), _t('续战'), _t('巧技'), _t('奇谋')];
  // Skill slots: one at combat level 1, one more every two levels, five at most. A slot has one trigger and any number of skills.
  // Going off, it plays one of them, each as likely as the others. Now and then all of them: the base chance plus the gear's `multi`.
  // All at once shares the power of three, so a slot stuffed with every skill is not stronger than a chosen one.
  const SLOT_RULES = { most: 4, levels: 2, all: .05, allMost: .5, share: 3 };
  const slotsAt = lv => Math.min(SLOT_RULES.most, 1 + Math.floor((lv - 1) / SLOT_RULES.levels));
  const allChance = stats => Math.min(SLOT_RULES.allMost, SLOT_RULES.all + (stats?.multi || 0));
  const TREE_RULES = { maxRank: 3, rankStep: .25, levelPoints: 5 };       // levelPoints: skill points per combat level
  const xpForCombatLevel = lv => 40 + (lv - 1) * 35 + Math.floor((lv - 1) * (lv - 1) * 12);
  function combatLevelInfo(bxp = 0) {
    let lv = 1, rem = Math.max(0, Math.floor(bxp || 0));
    while (rem >= xpForCombatLevel(lv)) { rem -= xpForCombatLevel(lv); lv++; }
    return { lv, cur: rem, need: xpForCombatLevel(lv), earned: (lv - 1) * TREE_RULES.levelPoints };
  }
  const rankPower = rank => 1 + TREE_RULES.rankStep * (Math.max(1, rank) - 1);
  const rankCost = (id, ranks) => TREE[id].row * ranks;                     // points for the first `ranks` ranks
  const spentOn = tree => Object.entries(tree || {}).reduce((n, [id, r]) => n + (TREE[id] ? rankCost(id, r) : 0), 0);
  // A save from before the tree keeps every skill it could use: rank 1, with the skills above it, for free.
  function grow(a, tools = []) {
    if (a.tree && typeof a.tree === 'object' && !Array.isArray(a.tree)) {
      for (const id of Object.keys(a.tree)) if (!TREE[id]) delete a.tree[id]; else a.tree[id] = Math.max(0, Math.min(TREE_RULES.maxRank, Math.trunc(a.tree[id]) || 0));
    } else {
      a.tree = { torch: 1, hands: 1 };
      for (const id of Object.keys(TREE)) if (!TREE[id].lane && tools.includes(id)) for (let k = id; k; k = TREE[k].from) a.tree[k] = Math.max(1, a.tree[k] || 0);
      a.free = spentOn(a.tree);
    }
    if (!Number.isFinite(a.free)) a.free = 2;
    if (!Number.isFinite(a.bxp)) a.bxp = 0;
    // Until v13.23 every 5 experience gave a point. Skills bought at that rate stay learned; the difference counts as free points.
    a.free += Math.max(0, -pointsLeft(a));
    return a;
  }
  const pointsLeft = a => combatLevelInfo(a.bxp || 0).earned + (a.free || 0) - spentOn(a.tree);
  const FAST = .72;                                                          // the share of the par time that earns full speed points
  const RATING_MULT = { SSS: 2.2, SS: 1.8, S: 1.4, A: 1.0, B: 0.75, C: 0.55 };   // what a rating pays, against an A (rateBattle and the quick win share it)
  const RATING_GEAR = { SSS: 3, SS: 2, S: 1, A: 0, B: 0, C: 0 };            // the pieces of gear a fight at that rating gives (a quick win: the same)
  // SSS: nothing broke a combo from the first press to the last (flawless: no slip, no wrong side), at full speed.
  // par: seconds for a good time. hits: presses that landed; the combo is measured against them, so a strong build that needs
  // few presses is not marked down for a short combo. A slip weighs less in a boss fight, which has many more presses.
  function rateBattle({ elapsedSec = 999, maxCombo = 0, hits = 10, boss = false, level = 1, misses = 0, par = 0, flawless = false } = {}) {
    const parSec = par || (10 + Math.max(1, hits) * 1.6);
    const speedScore = elapsedSec <= parSec * FAST ? 55 : elapsedSec <= parSec ? 42 : elapsedSec <= parSec * 1.35 ? 30 : 16;
    const targetCombo = boss ? 25 : Math.max(2, Math.min(25, Math.round(Math.max(1, hits) * 0.9)));
    const comboScore = Math.min(45, Math.round((Math.min(maxCombo, targetCombo) / targetCombo) * 45));
    const score = Math.max(0, Math.min(100, speedScore + comboScore - (misses || 0) * (boss ? 2 : 6)));
    if (flawless && !misses && elapsedSec <= parSec * FAST) return { grade: 'SSS', score: 100, mult: RATING_MULT.SSS, gearDrops: RATING_GEAR.SSS, note: _t('必掉三件高阶随机词条装备') };
    if (score >= 88) return { grade: 'SS', score, mult: RATING_MULT.SS, gearDrops: RATING_GEAR.SS, note: _t('必掉高阶随机词条装备') };
    if (score >= 72) return { grade: 'S', score, mult: RATING_MULT.S, gearDrops: RATING_GEAR.S, note: _t('掉落随机词条装备') };
    if (score >= 55) return { grade: 'A', score, mult: RATING_MULT.A, gearDrops: RATING_GEAR.A, note: _t('常规全额战利品') };
    if (score >= 38) return { grade: 'B', score, mult: RATING_MULT.B, gearDrops: RATING_GEAR.B, note: _t('基础战利品') };
    return { grade: 'C', score, mult: RATING_MULT.C, gearDrops: RATING_GEAR.C, note: _t('少量战利品') };
  }

  // Rapid taps after a won event: each step reached adds one item.
  const TAP_STEPS = [4, 8, 12];
  const tapBonus = taps => TAP_STEPS.filter(n => taps >= n).length;
  // The extra items copy this event's own finds, best first. Scrap wire only when there is nothing else.
  function tapLoot(ids, taps) {
    const tier = id => global.RIFT_DATA.ITEMS[id].tier, good = ids.filter(id => id !== 'scrap_wire').sort((a, b) => tier(b) - tier(a));
    const from = good.length ? good : ids;
    return Array.from({ length: tapBonus(taps) }, (_, i) => from[i % from.length]);
  }

  // ---- One attack value for everything that takes life off a foe: presses, skills, reactions, counters and rapid taps.
  // battle.hurt() takes a percentage of the attack, and nothing else takes life off a foe. press, sharp: an ordinary and a precise hit;
  // side: extra for the right key, weave: extra for three hits with alternating keys.
  // Combat level (ATTACK.level a level) and gear add to it, kept to a tenth of a point. Combos, crits and precise hits belong to the press alone.
  const ATTACK = { base: 28, level: .7, press: 100 / 3, sharp: 50, side: 17, weave: 40 };
  const attackOf = (stats, level = 1) => Math.round((ATTACK.base + ATTACK.level * (Math.max(1, level) - 1) + (stats.dmg || 0) + (stats.petDmg || 0)) * 10) / 10;

  // Not dying has a price that needs no extra rule: a miss does no damage, breaks the combo and fills nothing. What a blocked miss does give is this much charge,
  // so that a player who lives on shields still gets to the rapid taps. Simulated (tools/event-kits.cjs): hammering earns 13 to 24 thousand, an average player 22 to 33.
  const SAVED = 1.5;
  // One fight, without any screen. The ring reports each press and asks for speed and widths.
  // gear: the field equipment. The weapon adds damage to every hit, the armour starts the fight with saved misses.
  // picked: the skill slots, { on, ids: [{ id, rank }] }; { id, on, rank } is a slot with one skill.
  function battle(life, picked, gear = {}, equip, equipBag = [], level = 1, pan = null) {
    const Dt = global.RIFT_DATA, stats = Dt?.calcEquipStats ? Dt.calcEquipStats(equip || {}, gear || {}, equipBag, pan) : { dmg: 2.1 * ((gear || {}).weapon || 0), arc: 0, crit: 0, guard: 0, lives: 0, comboDmg: 0, petDmg: 0, multi: 0 };
    const weak = () => (b.vuln > 0 ? 1.2 : 1) * (1 + b.plated());
    const comboUp = () => Math.min(.5, b.combo * .1) + Math.min(.5, b.comboL * .1) + Math.min(.5, b.comboR * .1);
    const b = {
      max: life, hp: life, hits: 0, maxLives: 3 + stats.lives, lives: 3 + stats.lives, combo: 0, comboL: 0, comboR: 0, maxCombo: 0, misses: 0, charge: 0, guard: stats.guard, burn: 0, open: 0, wide: 0, slow: 0, bonus: attackOf(stats, level) - ATTACK.base, amp: 1,
      dealt: 0, vuln: 0, sureCrit: 0, parry: 0, still: false, fever: 0, lock: 0, altLastRight: null,
      mark: null, reacts: [], zap: 0, boost: 0, prior: null, steam: 0, steamDmg: 0, steamHeal: 0, stew: 0, pot: 0, last: 0, saved: false,
      lastCrit: false, broken: false, taken: 1, venom: 0, drip: 0, stats, rng: Math.random,
      skills: picked.map(k => ({ on: k.on, ids: k.ids || [{ id: k.id, rank: k.rank || 1 }], count: 0 })),
      plate: 0, surge: 0, parryFill: 0, plated: () => b.plate * Math.min(PLATE.most, b.guard),           // what the shields add to all damage, see PLATE
      might: () => (ATTACK.base + b.bonus) / ATTACK.base,
      hurt(n) { if (b.still) return; n = Math.round(n / 100 * ATTACK.base * b.might() * b.amp * b.taken); b.hp = Math.max(0, b.hp - n); b.dealt += n; }, heal(n) { if (b.lives + n > b.maxLives) b.drip = 0; b.lives = Math.min(b.maxLives, b.lives + n); },
      fill(n) { if (b.still) return; b.charge = Math.max(b.charge, Math.min(99, b.charge + n)); },                     // a skill never tops the bar up by itself
      // Moves the other slots on, but the last step always takes a press.
      prep(n, self) { for (const k of b.skills) { const on = TRIGGERS[k.on]; if (!k.ids.some(o => o.id === self) && !on.charge && !on.start) k.count = Math.max(k.count, Math.min(on.need - 1, k.count + n)); } },
      serve() { if (b.still) return; const n = b.pot; b.pot = 0; b.stew = 0; if (n) b.hurt(n); },
      // own: the power without the trigger's share, which is what an echo repeats. lv: the power of the level alone.
      cast(id, p, own = p, lv = 1) {
        const k = SKILLS[id];
        k.go(b, p, id, lv);
        if (!COPIES.includes(id)) b.prior = { id, p: own, lv };
        const el = typeof k.el === 'function' ? k.el(b) : k.el;
        if (el) b.taste(el, p);
      },
      taste(el, p) {
        b.tasted = el;
        if (!b.mark || b.mark === el) { b.mark = el; return; }
        const key = [b.mark, el].sort().join('+'), x = b.boost ? 2 : 1;
        b.mark = null; b.boost = 0; b.reacts.push(key);
        REACTIONS[key].go(b, p, x);
      },
      speed: () => (b.slow ? SLOW.speed : 1) * (b.fever ? 1.2 : 1), arc: () => (b.slow ? SLOW.arc : 1) * (b.wide ? 1.4 : 1) * (1 + stats.arc), core: () => b.open ? .7 : .4,
      press(hit, sharp, right = false, zone = null) {
        b.dealt = 0; b.reacts = []; b.tasted = null; const fired = [];
        // A press that misses never does damage (Vinz): what goes off on it only protects, heals and prepares. Hammering keeps a player alive, aiming scores.
        b.still = !hit; const had = b.lives;
        b.amp = weak();                                                      // everything this press does strikes a weakened foe harder, skills too
        let all = false, saved = false, parried = false, chargeFired = false, chargeFull = false, comboMult = 1;
        const wasAlt = hit && b.altLastRight !== null && b.altLastRight !== right;
        if (hit) b.altLastRight = right;
        for (const k of ['slow', 'wide']) if (b[k]) b[k]--;
        if (!hit) {
          b.lastCrit = false;
          b.misses++; b.broken = true; b.steam = 0;
          if (b.lock) { b.lock--; b.wide = Math.max(b.wide, 1); }
          else { b.combo = 0; b.comboL = 0; b.comboR = 0; }
          if (b.parry) { b.parry--; saved = true; parried = true; }
          else if (b.guard) { b.guard--; saved = true; }
          else if (b.lives === 1 && b.last) { b.still = false; b.hurt(b.last); b.still = true; b.last = 0; b.lives = Math.min(2, b.maxLives); b.saved = saved = true; }      // once in a fight
          else b.lives--;
        } else {
          const step = b.fever ? 2 : 1;
          b.hits++;
          b.combo += step;
          b.maxCombo = Math.max(b.maxCombo, b.combo);
          if (zone === 'purple') { if (right) b.comboR += step; else b.comboL += step; }
          else if (zone === 'left') { if (!right) b.comboL += step; else { if (b.comboL) b.broken = true; b.comboL = 0; } }
          else if (zone === 'right') { if (right) b.comboR += step; else { if (b.comboR) b.broken = true; b.comboR = 0; } }
          if (b.open) b.open--;
          comboMult = 1 + comboUp() + Math.min(5, b.combo) * (stats.comboDmg || 0);
          const critChance = Math.min(.65, .05 + (stats.crit || 0) + Math.min(10, b.combo) * .04);
          let dmg = (sharp ? ATTACK.sharp : ATTACK.press) * comboMult;
          b.lastCrit = b.sureCrit > 0 || b.zap > 0 || b.rng() < critChance;
          const extra = b.sureCrit > 0 ? (b.surge || surgeOf(1)) * Math.min(10, b.combo) : 0;           // on top, never multiplied
          if (b.sureCrit > 0) b.sureCrit--;
          if (b.zap) b.zap--;
          if (b.lastCrit) dmg *= 1.6;
          if (b.fever > 0) { b.fever--; dmg *= 1.15; }
          if (b.vuln > 0) b.vuln--;
          b.hurt(dmg + extra); if (b.burn) { b.burn--; b.hurt(40); }
          if (b.steam) { b.hurt(b.steamDmg); if (!--b.steam) { b.heal(b.steamHeal); b.guard = Math.max(b.guard, 1); } }
          if (b.stew) { b.pot += Math.round(dmg * .4); if (!--b.stew) b.serve(); }
          const matched = zone === 'purple' || (zone === 'left' && !right) || (zone === 'right' && right);
          b.charge = Math.min(100, b.charge + (sharp ? 2.375 : 1.875) + (matched ? 0.125 : 0));
          chargeFull = b.charge >= 100 && b.hp > 0;
        }
        const DUR_KEYS = ['burn', 'open', 'wide', 'slow', 'vuln', 'sureCrit', 'parry', 'fever', 'lock', 'zap', 'steam', 'stew', 'boost', 'last'];
        const fire = (k, on) => {
          const many = k.ids.length > 1 && b.rng() < allChance(stats), share = many ? Math.min(1, SLOT_RULES.share / k.ids.length) : 1;
          if (many) all = true;
          const before = DUR_KEYS.map(key => b[key] || 0);
          for (const o of many ? k.ids : [k.ids[k.ids.length > 1 ? Math.floor(b.rng() * k.ids.length) : 0]]) { if (b.hp <= 0) break; b.cast(o.id, on.power * share * rankPower(o.rank), share * rankPower(o.rank), rankPower(o.rank)); fired.push(o.id); }
          let bestKey = null, bestVal = 0;
          DUR_KEYS.forEach((key, j) => {
            const v = b[key] || 0;
            if (v > before[j] && v > bestVal) { bestKey = key; bestVal = v; }
          });
          if (bestKey) k.active = { key: bestKey, peak: bestVal };
        };
        const side = zone === null || zone === 'purple' || (zone === 'right') === right;
        for (const k of b.skills) {
          const on = TRIGGERS[k.on];
          if (on.react) continue;                                            // they wait until the others are done
          if (on.start) { if (hit && !k.count && b.hp > 0) { k.count = 1; fire(k, on); } continue; }
          if (on.charge) {
            if (hit && b.charge >= on.need && b.hp > 0) {
              fire(k, on); chargeFired = true;
            }
            continue;
          }
          const ok = on.miss ? !hit && b.lives > 0 : on.low ? hit && b.lives === 1 : on.side ? hit && side : on.crit ? (hit && b.lastCrit) : on.alt ? (hit && (wasAlt || k.count === 0)) : (hit && (sharp || !on.sharp));
          k.count = ok ? k.count + 1 : (on.crit && hit ? k.count : 0);
          if (k.count >= on.need && b.hp > 0) { k.count = 0; fire(k, on); }
        }
        // Each once per press at most, so reactions cannot feed each other without end.
        if (b.reacts.length) for (const k of b.skills) if (TRIGGERS[k.on].react && b.hp > 0) fire(k, TRIGGERS[k.on]);
        if (chargeFull || chargeFired) b.charge = 0;
        b.still = false; if (!hit && b.lives >= had) b.fill(parried ? b.parryFill || SAVED : SAVED);
        return { fired, all, reacts: b.reacts, tasted: b.tasted, dealt: b.dealt, saved, parried, crit: b.lastCrit, combo: b.combo, comboL: b.comboL, comboR: b.comboR, charge: b.charge, chargeFired, chargeFull, comboMult };
      },
      rushHit(forceCrit = false) {
        const comboMult = 1 + comboUp() + Math.min(5, b.combo) * (stats.comboDmg || 0);
        const critChance = Math.min(.65, .05 + (stats.crit || 0) + Math.min(10, b.combo) * .04);
        const crit = forceCrit || b.sureCrit > 0 || b.zap > 0 || b.rng() < critChance;
        let dmg = ATTACK.press * comboMult; b.amp = weak();
        if (crit) dmg *= 1.6;
        if (b.fever > 0) dmg *= 1.15;
        b.dealt = 0;
        b.hurt(dmg);
        return { dealt: b.dealt, crit };
      }
    };
    return b;
  }

  // One ring and one life for a foe of a level, wherever it is met.
  function ringFor(foe, level) {
    const base = global.RIFT_DATA.ENCOUNTERS[level - 1];
    return { ...base, hp: Math.round(base.hp * foe.tough / 10) * 10, par: base.par * foe.tough, speed: base.speed * foe.speed, arcDeg: base.arcDeg * foe.arc };
  }
  // What an ordinary win pays, for a beast on the map, a ruin and an attack on a cruise alike.
  const FIGHT_LOOT = 4, fightXp = lv => ({ explore: 10 + lv * 2, battle: 8 + lv * 5 });
  const EVENTS = ['search', 'fish', 'gather', 'pickLock', 'duel'];
  // Bosses: one for each kind of material, four grades each. Every boss plays its own game on the ring (`play`, see foePress);
  // a grade makes that game harder and pays more. Winning a grade opens the next one of the same boss.
  // hp is fixed, whatever the licence. par: seconds for a good time; BOSS_LIMIT ends the fight.
  // Both from simulated players: tests/adventure.cjs holds the numbers together.
  // Ring: speed, arc (less step in each phase, more accel). The speed climbs from grade to grade (Vinz: the higher, the faster), but never past what a keen player can still react to:
  // see: at hard and hell a target shows this many seconds before the pointer reaches its middle, whatever the tide, the phase or a skill does. top: the pointer never goes faster (degrees a second).
  // Hell starts so fast that it speeds up less in its phases: at the worst moment the pointer still needs about a tenth of a second to cross the arc. tide: how far the pointer swells and slackens.
  // turns: does the pointer turn round after this hit. gap: degrees to the next arc, [least, most].
  // Loot: count items, own of them from cat, in quality by loot: percent for tier I, II and so on up to the best one. gear: the two tiers of its gear, [usual, best].
  // Neither goes by licence, rating or build: every grade has a best tier of its own that no easier grade can drop. The rating only decides how
  // much there is, and how likely gear is of the better tier (GEAR_BEST). EXTRA: the kinds any fight drops besides its own.
  // A new player meets the easy bosses slower, wider and with less life. Each win takes a fifth of that help away, a loss gives a fifth back,
  // and once it is used up it stays away. guide.ease: fifths left. It starts in the main quest, before the first boss is beaten, and outlasts the quest.
  const EASE = 5;
  function easeOf(s) {
    const g = s.guide;
    if (!g) return 0;
    if (Number.isInteger(g.ease)) return Math.max(0, Math.min(EASE, g.ease));
    return g.done || Object.keys(s.bestTimes || {}).some(k => /^boss/.test(k)) ? 0 : EASE;
  }
  function eased(b, left) {
    const e = b.grade ? 0 : left / EASE;
    return e ? { ...b, hp: Math.round(b.hp * (1 - .5 * e)), speed: b.speed * (1 - .25 * e), arc: Math.max(b.arc, Math.min(86, b.arc * (1 + .25 * e))), guard: b.guard + Math.round(4 * e) } : b;
  }
  const ratingOrder = ['C', 'B', 'A', 'S', 'SS', 'SSS'];
  const GRADES = [
    { id: 'easy', name: _t('简单'), color: '#8fe08a', guard: 3, gold: 300, count: 28, own: 18, yield: 2, loot: [0, 40, 60], gear: [1, 2], xp: 1, step: 6, accel: .14 },
    { id: 'normal', name: _t('普通'), color: '#ffcf54', guard: 2, gold: 420, count: 32, own: 21, yield: 3, loot: [0, 10, 52, 36, 2], gear: [2, 3], xp: 1.4, step: 6, accel: .14 },
    { id: 'hard', name: _t('困难'), color: '#ff7a5c', guard: 1, gold: 600, count: 36, own: 24, yield: 8, loot: [0, 0, 36, 42, 22], gear: [3, 4], xp: 1.8, step: 5, accel: .13, see: .45, top: 400 },
    { id: 'hell', name: _t('地狱'), color: '#ff4f8b', guard: 0, gold: 800, count: 44, own: 29, yield: 10, loot: [0, 0, 15, 41, 35, 9], gear: [4, 5], xp: 2.3, step: 5, accel: .1, see: .45, top: 400, mixed: true }
  ], EXTRA = ['meat', 'sea', 'plant', 'season'], GEAR_BEST = { S: .25, SS: .5, SSS: 1 };
  // Hell: about twice the life of hard, about a minute for full gear at the top level. A boss keeps its own game, and each fight lays the game of another boss, drawn by lot, on top (mixBoss).
  // At hard and hell the game of a boss comes up 30 % more often than it was first made (bare, flow, twin, hop, bite); two targets show every time, which is the most there is.
  const BOSSES = [
    // Armour: the most life and the slowest pointer. Only a precise hit cracks a plate; without plates it is wide open.
    // plates, dull: share of damage through them, soft: share without them, bare: hits until they are back.
    { key: 'boss', name: _t('熔炉巨像'), icon: ['bosses', 4], cat: 'junk', kind: _t('杂物'), color: '#ffaf52', play: 'armor', trait: _t('血量最厚'),
      how: _t('身披铁甲。按中亮心才能敲碎铁甲，敲光后短时间内伤害大增。'), tip: _t('瞄准亮心碎甲'),
      turns: (phase, hits) => phase === 1 || (phase === 2 ? hits % 2 === 0 : Math.random() < .6), gap: () => [92, 162],
      grades: [{ hp: 6500, par: 70, speed: 1.8, arc: 68, plates: 2, dull: .7, soft: 1.5, bare: 8 },
        { hp: 38000, par: 85, speed: 2, arc: 64, plates: 3, dull: .6, soft: 1.6, bare: 8 },
        { hp: 75000, par: 105, speed: 2.15, arc: 60, plates: 4, dull: .5, soft: 1.7, bare: 6 },
        { hp: 139000, par: 110, speed: 2.3, arc: 58, plates: 4, dull: .5, soft: 1.7, bare: 6 }],
      phases: [_t('一阶 · 蓄势'), _t('二阶 · 过热'), _t('三阶 · 狂暴')], shouts: ['', _t('🔥 二阶 · 过热！'), _t('⚡ 三阶 · 狂暴！')] },
    // Current: the pointer rushes and stalls without a rhythm. tide: how much, flow: how often (1 if not given).
    { key: 'boss2', name: _t('沸锅章皇'), icon: ['bosses', 0], cat: 'sea', kind: _t('水产'), color: '#5fd0c6', play: 'wild', trait: _t('水流难测'),
      how: _t('指针被水流带着走，忽快忽慢，差别很大。看准流速再出手。'), tip: _t('指针忽快忽慢'),
      turns: (phase, hits) => phase === 1 ? hits % 2 === 0 : Math.random() < .5, gap: () => [92, 162],
      grades: [{ hp: 4200, par: 70, speed: 1.6, arc: 74, tide: .45 }, { hp: 24000, par: 85, speed: 1.8, arc: 71, tide: .55 }, { hp: 37000, par: 105, speed: 1.95, arc: 68, tide: .65, flow: 1.3 },
        { hp: 75000, par: 110, speed: 2.1, arc: 63, tide: .68, flow: 1.3 }],
      phases: [_t('一阶 · 涨潮'), _t('二阶 · 沸腾'), _t('三阶 · 巨浪')], shouts: ['', _t('♨️ 二阶 · 沸腾！'), _t('🌊 三阶 · 巨浪！')] },
    // Decoy: two arcs of the same shape, the green one is a fake that strikes back. twin: how often there are two.
    // pierce: a shield does not stop the answer.
    { key: 'boss3', name: _t('裂隙魔花'), icon: ['bosses', 1], cat: 'plant', kind: _t('菌植'), color: '#d58bff', play: 'decoy', trait: _t('真假难辨'),
      how: _t('会亮出两个一模一样的目标，只有颜色不同。绿色是假花苞，按到会立刻被反击。'), tip: _t('绿色的是假的'),
      turns: (phase, hits) => hits % 3 === 0, gap: () => [74, 104],
      grades: [{ hp: 3600, par: 70, speed: 1.8, arc: 68, twin: .4, guard: 5 }, { hp: 23500, par: 85, speed: 2, arc: 62, twin: .75, pierce: true }, { hp: 36000, par: 105, speed: 2.1, arc: 60, twin: 1, pierce: true },
        { hp: 62000, par: 110, speed: 2.25, arc: 58, twin: 1, pierce: true }],
      phases: [_t('一阶 · 含苞'), _t('二阶 · 怒放'), _t('三阶 · 噬光')], shouts: ['', _t('🌺 二阶 · 怒放！'), _t('🌌 三阶 · 噬光！')] },
    // Counter: quick and lightly built. A press outside the arc is answered at once: it bites back some life. hop: how often the arc leaps
    // away or towards the pointer when that comes near (LEAP in app.js), early: at which share of its way, for the easier grades. pierce: a shield does not stop the answer.
    { key: 'boss4', name: _t('獠牙兽王'), icon: ['bosses', 2], cat: 'meat', kind: _t('肉类'), color: '#ff7a6b', play: 'counter', trait: _t('敏捷凶猛'),
      how: _t('动作最快，指针快到时，目标有时会突然滑开，或迎面滑来。按到目标外面会立刻被反击，它还会咬回血量。'), tip: _t('按空立刻被反击'),
      turns: (phase, hits) => phase === 1 ? hits % 2 === 0 : Math.random() < .5, gap: () => [100, 160],
      grades: [{ hp: 3400, par: 65, speed: 1.95, arc: 72, feed: .02, hop: .15, early: .4 }, { hp: 20000, par: 80, speed: 2.15, arc: 68, feed: .025, hop: .25, early: .4 }, { hp: 32000, par: 100, speed: 2.25, arc: 67, feed: .03, hop: .39, pierce: true },
        { hp: 69000, par: 105, speed: 2.4, arc: 66, feed: .025, hop: .39, pierce: true }],
      phases: [_t('一阶 · 试探'), _t('二阶 · 扑杀'), _t('三阶 · 血怒')], shouts: ['', _t('🐾 二阶 · 扑杀！'), _t('🩸 三阶 · 血怒！')] },
    // Colour: the arc has the colour of one key and turns up anywhere on the ring. The wrong key poisons: life drains slowly, past the shield.
    // venom: seconds of poison for one wrong key (VENOM), bite: how fast it takes hearts (1 if not given). blind: the keys no longer light up.
    { key: 'boss5', name: _t('百味魔坛'), icon: ['bosses', 3], cat: 'season', kind: _t('调味'), color: '#ffcf54', play: 'colour', trait: _t('神出鬼没'),
      how: _t('目标在圆环上随机出现。蓝色按左击，橙色按右击，紫色都行。按错颜色会中毒，慢慢扣血。'), tip: _t('看颜色选按键'),
      turns: () => Math.random() < .5, gap: () => [55, 360],
      grades: [{ hp: 4000, par: 70, speed: 1.8, arc: 68, venom: 4 }, { hp: 23500, par: 85, speed: 2, arc: 63, venom: 6 }, { hp: 38000, par: 105, speed: 2.1, arc: 60, venom: 8, bite: 1.3, blind: true },
        { hp: 80000, par: 110, speed: 2.3, arc: 58, venom: 8, bite: 1.3, blind: true }],
      phases: [_t('一阶 · 微辣'), _t('二阶 · 爆香'), _t('三阶 · 五味乱')], shouts: ['', _t('🌶️ 二阶 · 爆香！'), _t('🌈 三阶 · 五味乱！')] }
  ];
  for (const b of BOSSES) b.grades = b.grades.map((g, i) => ({ tide: 0, ...b, ...GRADES[i], ...g, name: b.name, color: b.color, key: b.key, grade: i, gradeName: GRADES[i].name, gradeColor: GRADES[i].color, grades: null }));
  // What a boss brings along when its game is laid on top of another one: milder than its own fight at hard, as two games run at once.
  const GUEST = {
    armor: { plates: 3, dull: .35, soft: 1, bare: 6 }, wild: { tide: .4, flow: 1.3 }, decoy: { twin: .65 },
    counter: { feed: .015, hop: .26 }, colour: { venom: 5, bite: 1.3, gap: () => [55, 360] }
  };
  const plays = (foe, game) => foe?.games ? foe.games.includes(game) : foe?.play === game || foe?.also?.play === game;   // games: the weekly event (events.js)
  const mixBoss = (foe, guest) => ({ ...foe, ...GUEST[guest.play], also: { key: guest.key, play: guest.play, name: guest.name, color: guest.color }, tip: foe.tip + '<br>' + guest.tip });
  const drawGuest = foe => { const rest = BOSSES.filter(b => b.key !== foe.key); return rest[Math.floor(Math.random() * rest.length)]; };
  // Records are kept under key + '_d' + grade, 1 to 4. Before v13.41 there was one grade: the first boss was as strong as an easy one now, the third as a hard one.
  const FORMER = { boss: 0, boss2: 1, boss3: 2 }, bossKey = (key, grade) => key + '_d' + (grade + 1);
  function bossBeaten(times, key, grade = 0) {
    const own = Object.keys(times || {}).filter(k => k.startsWith(key + '_'));
    return own.some(k => /_d[1-4]$/.test(k) ? +k.at(-1) > grade : FORMER[key] >= grade);
  }
  // What opens features (app.js, FEATURES): how many of the bosses were beaten at any difficulty, and whether one was beaten at 普通 or above.
  const bossesBeaten = times => BOSSES.filter(b => bossBeaten(times, b.key, 0)).length, normalBeaten = times => BOSSES.some(b => bossBeaten(times, b.key, 1));
  // One press against a boss, with its own game on top of the ordinary rules. decoy: the press fell on the fake arc. late: nobody pressed for two laps.
  // Returns what battle.press returns, with hit as it counted in the end and note: crack, bare, mend, clash, fake or counter.
  const bossFloor = b => b.hp * 3 > b.max * 2 ? b.max : b.hp * 3 > b.max ? Math.floor(b.max * 2 / 3) : Math.floor(b.max / 3);
  function foePress(b, foe, { hit, sharp = false, right = false, zone = null, decoy = false, late = false }) {
    let note = '', guard = 0;
    if (plays(foe, 'colour') && hit && zone !== 'purple' && (zone === 'right') !== right) { hit = false; note = 'clash'; }
    if (plays(foe, 'armor') && hit) {
      if (b.plates === undefined) b.plates = foe.plates;
      if (b.plates && sharp) { b.plates--; note = b.plates ? 'crack' : 'bare'; if (!b.plates) b.bare = foe.bare + 1; b.taken = b.plates ? 1 : foe.soft; }
      else b.taken = b.plates ? foe.dull : foe.soft;
    }
    if (plays(foe, 'decoy') && decoy) hit = false;
    const clash = note === 'clash', fake = plays(foe, 'decoy') && decoy, counter = fake || (plays(foe, 'counter') && !hit && !late && !clash);
    if (counter && foe.pierce && !b.parry) { guard = b.guard; b.guard = 0; }
    if (clash && !b.parry) { b.guard++; b.free = true; }                                         // the wrong key takes nothing at once, the poison does
    const r = b.press(hit, hit && sharp, right, zone);
    b.guard += guard;
    if (clash && !r.parried) { r.saved = false; b.venom = Math.min(VENOM.most, b.venom + foe.venom); b.bite = foe.bite || 1; }
    if (counter && !r.parried) {                                            // a parry beats the answer
      note = fake ? 'fake' : 'counter';
      if (b.hp > 0 && foe.feed) b.hp = Math.max(b.hp, Math.min(bossFloor(b), b.hp + Math.round(b.max * foe.feed)));   // never back into the phase before
    }
    if (plays(foe, 'armor') && hit) {
      if (!b.plates && --b.bare <= 0) { b.plates = foe.plates; note = 'mend'; }
      b.taken = b.plates ? foe.dull : foe.soft;
    }
    return Object.assign(r, { hit, note });
  }
  // Rapid taps against a broken guard knock all plates off.
  function foeBreak(b, foe) { if (plays(foe, 'armor')) { b.plates = 0; b.bare = foe.bare; b.taken = foe.soft; } }
  // Poison: seconds left, at most `most` in all, and it takes one heart in `heart` seconds. drip: the share of the present heart already gone.
  const VENOM = { heart: 8, most: 16 };
  // Time passes in a fight. True when a heart is gone.
  function venomTick(b, seconds) {
    const t = Math.min(b.venom, seconds);
    if (!(t > 0) || b.lives <= 0) return false;
    b.venom -= t; b.drip += t * (b.bite || 1) / VENOM.heart;
    if (b.drip < .999) return false;                                        // many small steps never add up to exactly 1
    b.drip = 0;
    if (b.lives === 1 && b.last) { b.dealt = 0; b.hurt(b.last); b.last = 0; b.lives = Math.min(2, b.maxLives); b.saved = true; }
    else b.lives--;
    return true;
  }
  const BOSS_LIMIT = 120, BOSS_ENERGY = 1;   // seconds, teleport energy for one challenge
  // A boss takes minutes, so its experience is that of as many ordinary fights. A lost one still pays for the damage done: half of that share,
  // in gold, experience and materials. Half is always less than the poorest win.
  const bossGold = (level, boss) => boss.gold * (level + 1), bossXp = (level, boss) => ({ explore: (60 + level * 20) * boss.xp, battle: (80 + level * 30) * boss.xp });
  // What one won fight against a boss pays at a rating multiplier: materials (count, of them own kind), gold, battle and exploration experience.
  // The fight and the quick win both take their numbers from here.
  const bossPay = (level, boss, mult) => {
    const count = Math.max(1, Math.round(boss.count * mult)), xp = bossXp(level, boss);
    return { count, own: Math.min(count, boss.own), gold: Math.round(bossGold(level, boss) * mult), battle: Math.max(1, Math.round(xp.battle * mult)), explore: Math.max(2, Math.round(xp.explore * mult)) };
  };
  const BOSS_SOLACE = .5, bossSolace = (boss, share) => Math.floor(boss.count * share * BOSS_SOLACE);   // materials
  // 速战 (quick win): a boss already beaten well is collected without a fight. It costs 2 energy, a fight 1. Per energy it pays the materials of a fight
  // by hand at the best rating (so two fights' worth, same drop table), and so are gold and the gear piece count; experience is that of one fight (half per energy).
  // The rating is always the best one ever won by hand there (bestGrades): the weekly win by hand only keeps it open and changes the rating only when it beats it.
  // It opens with one win by hand at that boss and difficulty, at any rating. A win from before ratings were kept (a time and no rating) counts with the lowest, C.
  // It never touches records, honors, help or finds that come from fights by hand.
  // most: the most quick wins in one go, so a save with hundreds of energy does not freeze the phone.
  const SWEEP = { energy: 2, most: 50, gearChance: .25, gearDownChance: .5 };
  // st: the save (bestGrades, bestTimes). boss: one entry of BOSSES[i].grades. An unknown or broken rating counts as none.
  const rateOf = (st, boss) => { const have = st?.bestGrades?.[bossKey(boss.key, boss.grade)]; return ratingOrder.includes(have) ? have : ''; };
  function sweepOpen(st, boss) {
    return !!rateOf(st, boss) || bossBeaten(st?.bestTimes, boss.key, boss.grade);
  }
  // The weekly rule: a quick win also wants a win by hand at that boss and difficulty in the current week (a practice fight or a quick win does not count).
  // handWeeks: state.handWeek, the week number (the weekly event's weekOf, Saturday 12:00 UTC+8) of the last win by hand for each boss+grade. Old saves have none: closed until the first win.
  // week: the current one; nothing known (no events.js, a broken clock) means closed.
  const weekNow = ms => { const n = global.RIFT_EVENTS?.weekOf?.(ms); return Number.isInteger(n) ? n : null; };
  const sweepHanded = (handWeeks, boss, week) => week !== null && week !== undefined && handWeeks?.[bossKey(boss.key, boss.grade)] === week;
  // What a quick win pays for the best rating there: materials and gold of SWEEP.energy / BOSS_ENERGY fights, experience of one (see bossPay).
  // gear: the roll slots of that many fights at that rating (RATING_GEAR); each slot independently rolls SWEEP.gearChance and may downgrade one tier (sweepGear).
  function sweepPay(level, boss, rating, runs = 1) {
    const pay = bossPay(level, boss, RATING_MULT[rating] ?? 0), fights = SWEEP.energy / BOSS_ENERGY;
    return { count: pay.count * fights * runs, own: pay.own * fights * runs, gold: pay.gold * fights * runs, battle: pay.battle * runs, explore: pay.explore * runs, gear: (RATING_GEAR[rating] || 0) * fights * runs };
  }
  function rollRoute() {
    const total = 3 + Math.floor(Math.random() * 3), events = [];
    while (events.length < total) {
      const bag = EVENTS.filter(id => id !== events[events.length - 1]);
      events.push(bag[Math.floor(Math.random() * bag.length)]);
    }
    return { events, index: 0, foe: Math.floor(Math.random() * FOES.length) };
  }

  function create(api) {
    const { D, $, toast, cue } = api, MAP_KEY = 'rift_map_v1';
    const adv = () => api.state().adv;
    let direct = false, statusClock = null, cruiseRuin = false;    // cruiseRuin: the ruin on screen was found in a cruise; it ends back in the scan
    let w = null, lit = null, seedNow = null, dirty = 0, left = false;
    let path = [], step = null, pan = { x: 0, y: 0 }, drag = null, card = null, fighting = false, raf = 0, shown = false, facing = { back: false, flip: false }, t = 0, last = 0, infoAt = 0;

    // ---- storage
    function sync() {
      const a = adv();
      if (seedNow === a.seed && w) return false;
      seedNow = a.seed; w = world(a.seed);
      let saved = {};
      try { const m = JSON.parse(localStorage.getItem(MAP_KEY) || '{}'); if (m.seed === a.seed) saved = m.lit || {}; } catch {}
      if (fighting) { fighting = false; $('advStage').innerHTML = ''; }
      lit = fog(saved); path = []; step = null; card = null; pan = { x: 0, y: 0 };
      look();
      return true;
    }
    function saveMap(now = false) {
      if (left || (!now && Date.now() - dirty < 2000)) return;
      dirty = Date.now();
      try { localStorage.setItem(MAP_KEY, JSON.stringify({ seed: seedNow, lit: lit.dump() })); } catch {}
    }
    const key = (x, y) => x + ',' + y;
    // What still stands on a cell today. Beasts return the next day, junk after three, ruins never.
    function thingAt(x, y) {
      const day = dayOf(), it = w.thing(x, y, day), done = adv().done[key(x, y)];
      if (campAt(x, y)) return { kind: 'camp' };
      if (it?.kind !== 'ruin' && it?.kind !== 'home' && x === adv().x && y === adv().y) return null;   // nothing grows under your feet
      if (!it || done === undefined || it.kind === 'home') return it;
      if (it.kind === 'ruin') return { kind: 'ruin', spent: true };
      return done > day - (it.kind === 'junk' ? RULES.junkDays : 1) ? null : it;
    }
    const seen = (x, y) => lit.has(x, y);
    function visible(x, y) {
      const it = seen(x, y) && thingAt(x, y);
      return it && (it.kind !== 'beast' || Math.max(Math.abs(x - adv().x), Math.abs(y - adv().y)) <= RULES.beastSight) ? it : null;
    }
    const blocks = it => it && !it.spent && it.kind !== 'home' && it.kind !== 'camp';
    function look() {
      const { x, y } = adv();
      let found = false;
      for (let i = -RULES.sight; i <= RULES.sight; i++) for (let j = -RULES.sight; j <= RULES.sight; j++)
        if (i * i + j * j < 7 && lit.light(x + i, y + j) && blocks(thingAt(x + i, y + j))) found = true;
      return found;
    }

    // ---- stamina, camp and lunch boxes
    const camp = () => adv().camp, tech = () => CAMPS[camp().lv - 1];
    const campAt = (x, y) => camp().up && camp().x === x && camp().y === y;
    const atHome = () => direct ? !camp().up : !adv().x && !adv().y, atCamp = () => direct ? camp().up : campAt(adv().x, adv().y);
    const waitLeft = () => camp().up ? 0 : Math.max(0, camp().packedAt + tech().wait * 60000 - Date.now());
    const minutes = ms => { const m = Math.ceil(ms / 60000); return m < 60 ? m + _t(' 分钟') : Math.floor(m / 60) + _t(' 小时') + (m % 60 ? ' ' + m % 60 + _t(' 分') : ''); };
    const fullMin = () => Math.min(atCamp() ? tech().rest : Infinity, atHome() ? RULES.homeMin : Infinity, RULES.slowMin);
    // Always settle before the place or the camp changes, so each stretch counts at its own pace.
    function stamina() {
      const a = adv(), now = Date.now(), gone = Math.max(0, now - a.staAt);
      a.sta = Math.min(RULES.stamina, a.sta + gone / 60000 * RULES.stamina / fullMin()); a.staAt = now;
      return a.sta;
    }
    const spend = n => { stamina(); adv().sta = Math.max(0, adv().sta - n); };
    const lootCount = () => Object.values(adv().loot).reduce((n, v) => n + v, 0);
    // Everything carried goes to the diner. Returns what was sent, as text.
    function deliver() {
      const s = api.state(), a = adv(), lines = Object.entries(a.loot).map(([id, n]) => { s.vault[id] = (s.vault[id] || 0) + n; return D.ITEMS[id].name + ' ×' + n; });
      if (a.gold) lines.push(_t('金币 +') + a.gold);
      s.gold += a.gold; a.loot = {}; a.gold = 0;
      return lines.join(_t('、'));
    }
    // Battle rewards go straight to the warehouse: no manual send-home step.
    function storeAll() {
      const a = adv();
      if (!lootCount() && !a.gold) return '';
      if (api.storeLoot) { const items = { ...a.loot }, gold = a.gold; a.loot = {}; a.gold = 0; api.storeLoot(items, gold); return ''; }
      return deliver();
    }
    // Boss fights and quick wins are not part of a cruise: what they pay goes to the warehouse, also while a cruise is open.
    // win() earns it. The haul of a ruin that is still under way is set aside meanwhile, so it stays with its ruin.
    function paidHome(win) {
      const a = adv(), loot = a.loot, gold = a.gold;
      a.loot = {}; a.gold = 0;
      const out = win();
      deliver(); Object.assign(a, { loot, gold }); api.hud?.();
      return out;
    }
    // Where everything else goes: on a cruise it lands in the storage box.
    const stored = () => api.state().cruiseActive ? _t('战利品放进了收纳箱，记得「传送」回家') : _t('战利品已存入仓库');
    function arrive() {                                                   // walking onto the camp or into the diner also sends the haul
      if (!atHome() && !atCamp()) return;
      const sent = deliver(); if (sent) { cue('loot'); toast(_t('已送回店里：') + sent); }
    }
    function pitch() {
      const a = adv();
      if (fighting || camp().up || (!direct && atHome())) return;
      if (waitLeft()) { toast(_t('营地还要 ') + minutes(waitLeft()) + _t('才能再展开')); return; }
      stamina(); path = []; Object.assign(camp(), { up: true, x: a.x, y: a.y });
      const sent = deliver(); api.save(); cue('make');
      show({ icon: api.icon(['advcamp', campArt()]), title: _t('营地展开了'), text: _t`在这里休息，约 ${tech().rest} 分钟恢复全部体力，关掉游戏也算。` + (sent ? _t('<br>已送回店里：') + sent : ''), keys: [[_t('好'), close]] });
    }
    function rest() {
      const left = (RULES.stamina - stamina()) / RULES.stamina * fullMin() * 60000;
      show({ icon: api.icon(['advcamp', campArt()]), title: _t`营地 · 科技 ${camp().lv} 级`, text: left > 30000 ? _t`约 ${minutes(left)}后体力全满。` : _t('体力已满。'), keys: [[_t('打开行囊'), () => { close(); api.openTrip('gear'); }], [_t('收起营地'), fold], [_t('离开'), close]] });
    }
    function fold() {
      if (fighting || !camp().up) return;
      if (!atCamp()) { toast(_t('走回营地才能收起')); return; }
      stamina(); path = []; Object.assign(camp(), { up: false, packedAt: Date.now() }); api.save(); cue('hit'); close();
      toast(_t('营地收好了，') + minutes(waitLeft()) + _t('后可以再展开'));
    }
    function travel(x, y) {
      const a = adv();
      stamina(); a.x = x; a.y = y; a.prev = null; path = []; step = null; pan = { x: 0, y: 0 }; card = null;
      look(); const sent = deliver(); api.save(); saveMap(true); paint();
      toast((atHome() ? _t('回到店里') : _t('回到营地')) + (sent ? _t('，已送回：') + sent : ''));
    }
    const campArt = () => camp().lv < 3 ? 0 : camp().lv < 5 ? 1 : 2;
    const healOf = d => RULES.heal + RULES.healStar * (d.edibleStars || 0);
    const portionsLeft = d => { const need = Object.entries(d.materials || {}); return need.length ? Math.min(...need.map(([id, n]) => Math.floor((api.state().vault[id] || 0) / n))) : 0; };
    const sentToday = () => adv().sent.day === dayOf() ? adv().sent.n : 0;
    const boxesLeft = () => atHome() ? Infinity : atCamp() ? Math.max(0, tech().boxes - sentToday()) : 0;
    function packBox(d) {
      const a = adv();
      if (a.bento.length >= RULES.bag || !portionsLeft(d) || !boxesLeft()) return;
      if (!atHome()) a.sent = { day: dayOf(), n: sentToday() + 1 };
      for (const [id, n] of Object.entries(d.materials)) api.state().vault[id] -= n;
      a.bento.push({ name: d.name, heal: healOf(d) }); api.save(); cue('make');
    }
    function eat(i = 0) {
      const a = adv(), box = a.bento[i];
      if (!box) return;
      if (stamina() >= RULES.stamina - 1) { toast(_t('体力是满的，先留着')); return; }
      a.bento.splice(i, 1); a.sta = Math.min(RULES.stamina, a.sta + box.heal); api.save(); cue('loot'); toast(_t`吃了「${box.name}」，体力 +${box.heal}`);
    }
    function upgradeCamp() {
      const s = api.state(), next = CAMPS[camp().lv];
      if (!next || s.gold < next.cost) return;
      stamina(); s.gold -= next.cost; camp().lv++; api.save(); cue('upgrade'); toast(_t('营地科技升到 ') + camp().lv + _t(' 级'));
    }

    // ---- cards
    function show(c) { card = c; paint(); }
    function close() { card = null; paint(); api.news?.(); }
    // The result of a weekly event run, from events.js, on the same card as any other fight. null takes it away.
    const settle = c => c ? show({ settle: true, ...c }) : close();
    function tired(need) {
      if (stamina() >= need) return false;
      path = [];
      const a = adv(), keys = [];
      if (a.bento.length) { let best = 0; a.bento.forEach((b, i) => { if (b.heal > a.bento[best].heal) best = i; }); keys.push([_t`吃便当 +${a.bento[best].heal}`, () => { close(); eat(best); paint(); }]); }
      if (!camp().up && !waitLeft() && (direct || !atHome())) keys.push([_t('扎营'), pitch]);
      if (!direct && !atHome()) keys.push([_t('回店里'), () => travel(0, 0)]);
      keys.push([_t('先等等'), close]);
      show({ title: _t('体力不够了'), text: _t`需要 ${Math.ceil(need)}，现在 ${Math.floor(a.sta)}。` + (atHome() || atCamp() ? _t('在这里休息恢复得快。') : camp().up ? _t('营地还留在别处。') : waitLeft() ? _t('营地还要 ') + minutes(waitLeft()) + _t('才能展开。') : _t('可以原地扎营休息。')), keys });
      return true;
    }
    function meet(x, y) {
      const it = thingAt(x, y), level = w.level(x, y), land = w.land(x, y);
      if (!blocks(it)) { close(); return; }
      if (it.kind === 'beast') {
        const foe = FOES[it.foe], t = ringFor(foe, level), risk = Math.ceil(lightLoot().length * RULES.lose);
        show({ icon: api.icon(foe.icon), title: foe.name + ' · Lv.' + level, text: _t`${land.name} · 生命 ${t.hp} · 体力 −${RULES.cost.fight}<br>打赢得到${CATS[foe.cat]}等素材<br>` + (risk ? _t`打输会丢掉约 ${risk} 份收获，退后一格` : _t('打输会退后一格')), keys: [[_t('战斗'), () => fight(x, y, foe, level, t)], [_t('绕开'), close]] });
      } else if (it.kind === 'junk') show({ icon: api.icon(['advfoes', 6]), title: _t('垃圾堆 · Lv.') + level, text: _t('翻一翻，可能有器物和调味料。几天后会再堆起来。体力 −') + RULES.cost.junk, keys: [[_t('搜索'), () => searchJunk(x, y, level)], [_t('离开'), close]] });
      else show({ icon: api.icon(['advfoes', 5]), title: _t('次元遗迹 · Lv.') + level, text: _t('只能搜索一次。可能有传说菜谱、家具、金币或稀有素材。体力 −') + RULES.cost.ruin, keys: [[_t('搜索'), () => searchRuin(x, y, level)], [_t('离开'), close]] });
    }
    const CATS = { meat: _t('肉类'), plant: _t('菌植'), sea: _t('水产'), junk: _t('杂物'), season: _t('调味料') };

    // ---- rewards
    const pick = list => list[Math.floor(Math.random() * list.length)];
    // from: an exploration level, or the percent for each tier.
    function roll(from, cats, pure) {      // pure: nothing of another kind (what a boss drops as its own)
      const probs = Array.isArray(from) ? from : D.getExploreLevelDef(from).probs;
      let r = Math.random() * 100, tier = 0;
      while (tier < probs.length - 1 && r >= probs[tier]) r -= probs[tier++];
      if (api.foodPool) return pick(api.foodPool(tier, cats, pure));      // the game gives open foods only, the same kind a tier down when none is left
      const all = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === tier), own = pure ? all.filter(id => cats.includes(D.ITEMS[id].cat)) : [];
      return pick(own.length ? D.drawList(own, null, true) : D.drawList(all, cats));
    }
    // times: pieces that come with every find, see YIELD in data.js.
    // Take materials from one or more roll batches (each with its own yield multiplier) and store them in trip.loot.
    function takeBatch(batches) {
      const trip = adv(), got = {};
      let totalRolls = 0;
      for (const { ids, times } of batches) {
        for (const id of ids) {
          totalRolls++;
          got[id] = (got[id] || 0) + D.yieldOf(id, times);
          trip.loot[id] = (trip.loot[id] || 0) + D.yieldOf(id, times);
          api.discover(id);
        }
      }
      const mark = (id, text) => `<span class="loot-line" style="--q:${D.TIERS[D.ITEMS[id].tier].color}">${D.rarity(D.ITEMS[id].tier)}<span>${text}</span></span>`;
      const byTier = {}, named = (id, count) => D.ITEMS[id].name + (count > 1 ? ' ×' + count : '');
      const sortedIds = Object.keys(got).sort((a, b) => (D.ITEMS[b]?.tier || 0) - (D.ITEMS[a]?.tier || 0));
      for (const id of sortedIds) { const t = byTier[D.ITEMS[id].tier] ||= {}; t[id] = got[id]; }
      const tiers = Object.keys(byTier).sort((a, b) => b - a);
      if (totalRolls <= 10) return tiers.flatMap(t => Object.entries(byTier[t]).map(([id, count]) => mark(id, named(id, count)))).join('<br>');
      return tiers.map(t => mark(Object.keys(byTier[t])[0], Object.entries(byTier[t]).map(([id, count]) => named(id, count)).join(_t('、')))).join('<br>');
    }
    const take = (ids, times) => takeBatch([{ ids, times }]);
    // Gear that fell goes into the store, marked new. What a full store cannot take waits (gearWait) until the player makes room: nothing is ever
    // taken apart unless the player asked for it (splitAuto). Nothing here saves. Returns how many wait.
    function putGear(drops) {
      const line = waiting();
      line.push(...drops); settleGear();
      return Math.min(drops.length, line.length);
    }
    // Auto-salvage: the player's setting (sweepAuto = the highest tier to take apart, 0: off) for gear that a boss drops, by hand or quick.
    // A save that chose it when it meant quick wins only (autoAll false) keeps that meaning until the player says otherwise.
    // Gear that is already held, crafted pieces and chosen rewards (gainGear, giveGear) are never touched.
    const AUTO_TIERS = [0, 2, 3, 4, 5];
    function splitAuto(drops, cut) {
      const kept = [], gone = [], parts = {};
      for (const eq of drops) {
        if (!cut || eq.tier > cut) { kept.push(eq); continue; }
        gone.push(eq);
        for (const [m, c] of Object.entries(salvagePartsOf(eq))) parts[m] = (parts[m] || 0) + c;
      }
      return { kept, gone, parts };
    }
    function storeParts(parts) {
      const v = api.state().vault;
      for (const [m, n] of Object.entries(parts)) { v[m] = (v[m] || 0) + n; api.discover?.(m); }
    }
    const autoNote = ({ gone, parts }) => !gone.length ? '' : `<div class="sweep-auto-note">${_t`已自动拆解 ${gone.length} 件 → `}${Object.entries(parts).map(([id, n]) => `<span class="sweep-part">${(api.itemIco?.(D.ITEMS[id]) || D.ITEMS[id].ico)}${D.ITEMS[id].name}×${n}</span>`).join(_t('、'))}</div>`;
    // The setting itself: the same control in the gear store and in the quick-win picker.
    function autoHtml() {
      const cur = adv().sweepAuto || 0, old = cur && !adv().autoAll;
      const opts = [[0, _t('关')], [2, `≤${D.rarity(2)}`], [3, `≤${D.rarity(3)}`], [4, `≤${D.rarity(4)}`], [5, _t('全部')]];
      return `<div class="sweep-auto" role="group" aria-label="${_t('自动拆解')}"><span class="sweep-auto-lbl">${_t('自动拆解')}</span><div class="sweep-auto-row">`
        + opts.map(([v, label]) => `<button type="button" class="sweep-auto-btn${cur === v ? ' pick' : ''}" data-sweep-auto="${v}" aria-pressed="${cur === v}">${label}</button>`).join('')
        + `</div><small class="sweep-auto-hint">${old ? _t('现在只拆速战掉落的装备。') : _t('打首领掉的装备（亲手打和速战）按这一档直接拆，仓库里已有的不动。')}</small>`
        + (old ? `<button type="button" class="sweep-auto-btn" data-auto-all>${_t('亲手打掉的也拆')}</button>` : '') + '</div>';
    }
    function wireAuto(root, redraw) {
      root.querySelectorAll('[data-sweep-auto]').forEach(btn => {
        btn.onclick = () => {
          const v = Number(btn.dataset.sweepAuto);
          if (!AUTO_TIERS.includes(v)) return;
          adv().sweepAuto = v;
          if (!v) adv().autoAll = true;      // switched off: the next choice is made with today's words in sight
          api.save(); redraw();
        };
      });
      root.querySelectorAll('[data-auto-all]').forEach(btn => { btn.onclick = () => { adv().autoAll = true; api.save(); redraw(); }; });
    }
    const waitNote = n => n ? _t`装备仓库满了，有 ${n} 件先放在「待整理」，不会丢失。` : '';
    const gearName = eq => D.EQUIP_SLOTS.find(s => s.id === eq.slot)?.name || eq.slot;
    // Up to 3 pieces: a box each, with the stats. More (a run of quick wins): one box of pictures, so the materials stay in sight. The gear store marks each piece as new and shows its stats.
    function gearBoxes(drops, packed) {
      const pic = eq => `<span class="gear-drop-pic">${D.kitPic(eq.baseId || eq.id) || eq.ico}</span>`, col = eq => D.TIERS[eq.tier]?.color || '#ffd166';
      const note = packed ? `<div class="gear-drop-box gear-late" style="--gc:#ffc95e"><b>${packed}</b></div>` : '';
      if (drops.length > 3) {
        return `<div class="gear-drop-box gear-list" style="--gc:${col(drops[0])}"><b>${D.rarity(drops[0].tier)} ${_t`装备 ×${drops.length}`}</b>`
          + `<div class="gear-pics">${drops.map(eq => `<span role="img" aria-label="${eq.name} · ${gearName(eq)}">${pic(eq)}</span>`).join('')}</div><small>${_t('到装备仓库看属性')}</small>` + '</div>' + note;
      }
      return drops.map(eq => `<div class="gear-drop-box" style="--gc:${col(eq)}"><b>${pic(eq)} ${eq.name}</b> <small>${D.rarity(eq.tier)} · ${gearName(eq)}</small><div>${statLine(eq)}</div></div>`).join('') + note;
    }
    // A piece of gear from elsewhere, such as the weekly event. Returns a line when it has to wait.
    const giveGear = eq => waitNote(putGear([eq]));
    // Like the box in a cruise: what found no place is seen to before the next boss.
    const toTidy = () => [_t('去整理'), () => { close(); api.openTrip('store'); }];
    function tidyFirst() {
      settleGear();
      if (!waiting().length) return false;
      close(); api.openTrip('store'); toast(_t('装备仓库满了，请先整理，再打首领'));
      return true;
    }
    // Gold, battle experience and exploration experience of a win, by hand or quick. Returns the lines: gold, experience, a new level, a new slot.
    function payOut(trip, gold, bxp, xp) {
      const before = pointsLeft(trip), hadSlots = slotsAt(combatLevelInfo(trip.bxp || 0).lv);
      trip.bxp = (trip.bxp || 0) + bxp;
      const gained = pointsLeft(trip) - before, combatLv = combatLevelInfo(trip.bxp || 0).lv;
      trip.gold += gold; api.xp(xp);
      return (gold ? _t`<br>金币 +${gold}` : '') + _t`<br>战斗经验 +${bxp}` + (gained > 0 ? _t`<br>🎉 战斗等级升至 Lv.${combatLv} · 技能点 +${gained}` : '') + (slotsAt(combatLv) > hadSlots ? _t`<br>🔓 技能卡槽增加到 ${slotsAt(combatLv)} 格` : '');
    }
    function finishCell(x, y) {
      const done = adv().done, day = dayOf();
      done[key(x, y)] = day;
      for (const [k, d] of Object.entries(done)) if (d < day - RULES.junkDays && w.thing(...k.split(',').map(Number), day)?.kind !== 'ruin') delete done[k];
    }
    function searchJunk(x, y, level) {
      if (tired(RULES.cost.junk)) return;
      spend(RULES.cost.junk);
      const text = take([roll(level, ['junk', 'season']), roll(level, ['junk', 'season'])], D.FOUND[level - 1]);
      finishCell(x, y); api.save(); cue('loot'); show({ title: _t('翻到了'), text, keys: [[_t('继续'), close]] });
    }
    function searchRuin(x, y, level) {
      if (tired(RULES.cost.ruin)) return;
      spend(RULES.cost.ruin);
      const s = api.state(), r = Math.random(), lines = [];
      const recipe = api.recipe();
      if (recipe) lines.push(D.rarity(recipe.tier) + ' ' + recipe.name);
      else if (r < .5) {
        const wall = Math.random() < .5, open = id => !api.opened || api.opened(id, wall), list = (wall ? D.WALL_ITEMS.filter(f => !f.prize && open(f.id)) : D.FURNITURE.filter(f => !f.rare && f.goldCost <= 200 + level * 130 && open(f.id))), f = pick(list);
        if (wall) s.walls.inv[f.id] = (s.walls.inv[f.id] || 0) + 1; else s.furnitureInv[f.id] = (s.furnitureInv[f.id] || 0) + 1;
        lines.push((wall ? _t('挂饰：') : _t('家具：')) + f.name + _t('，已送回餐厅'));
      } else { const gold = Math.round((60 + Math.random() * 80) * level * level); adv().gold += gold; lines.push(_t('金币 +') + gold); }
      lines.push(take([roll(Math.min(5, level + 1), ['meat', 'sea', 'plant'])], D.FOUND[level - 1]));
      finishCell(x, y); api.save(); cue('upgrade'); show({ title: _t('遗迹里有……'), text: lines.join('<br>'), keys: [[_t('继续'), close]] });
    }

    // ---- battle, on the same ring as everywhere else
    // How hard, 1 to 10, on one scale for everything played on a ring.
    const hardness = ring => _t`难度 ${D.grade(D.windowMs(ring))}/10`;
    // The player's side of a fight: skills, gear and hearts are the same in the hub, on the map and on a cruise.
    const hasPan = () => adv().equip?.handR === 'star_pan' || !!adv().gearInv?.star_pan;
    const activePan = () => hasPan() ? D.panTraitsList(adv().panTraits) : Array(D.PAN_SLOTS).fill(null);
    const panStats = () => {
      const base = { ...D.EQUIP_ITEMS.star_pan };
      for (const t of activePan()) if (t) base[t.key] = (base[t.key] || 0) + t.value;
      base.dmg = D.tenth(base.dmg); base.petDmg = D.tenth(base.petDmg);
      return base;
    };
    const fighter = life => battle(life, loadout(), api.gear?.(), adv().equip, adv().equipBag, combatLevelInfo(adv().bxp || 0).lv, activePan());
    const attack = () => attackOf(D.calcEquipStats(adv().equip, api.gear?.() || {}, adv().equipBag, activePan()), combatLevelInfo(adv().bxp || 0).lv), might = () => attack() / ATTACK.base;
    // ---- numbers for the pages
    // Where the attack comes from: base + level + weapon + gear + pet = total. crafted: the field-crafted weapon stands in for a weaker worn one.
    function attackInfo() {
      const a = adv(), stats = D.calcEquipStats(a.equip, api.gear?.() || {}, a.equipBag, activePan()), held = a.equip?.handR === 'star_pan' ? panStats().dmg : (findEquipDef(a.equip?.handR)?.dmg || 0), made = D.tenth(D.WEAPON_ATTACK * (api.gear?.()?.weapon || 0)), weapon = Math.max(held, made);
      return { total: attack(), might: might(), base: ATTACK.base, level: D.tenth(ATTACK.level * (combatLevelInfo(a.bxp || 0).lv - 1)), weapon, gear: D.tenth(stats.dmg - weapon), pet: stats.petDmg, crafted: made > held };
    }
    // One skill on one trigger (none: the bare skill). base = percent of the attack it deals directly (0: none), ratio = base x rank x trigger as a share of the attack, hit = what that is in points now, text = what it does with the real numbers.
    function skillInfo(id, on = null, rank = Math.max(1, rankOf(id))) {
      const base = SKILL_HIT[id] || 0, parts = { rank: rankPower(rank), trigger: on ? TRIGGERS[on].power : 1 }, power = parts.rank * parts.trigger;
      return { base, ...parts, attack: attack(), power, ratio: base * power / 100, every: on ? TRIGGERS[on].every || 0 : 0, hit: dealt(base, power, might()), text: SKILLS[id].text(power, undefined, parts.rank) };
    }
    // What putting a piece on would change, stat by stat; the crafted weapon and armour are taken into account.
    function gearDiff(id) {
      const it = findEquipDef(id), a = adv(), of = eq => D.calcEquipStats(eq, api.gear?.() || {}, rolledBag().concat(waiting()), activePan()); if (!it) return {};
      const now = of(a.equip), then = of({ ...a.equip, [it.slot]: id });
      return Object.fromEntries(Object.keys(now).map(k => [k, Math.round((then[k] - now[k]) * 100) / 100]).filter(([, n]) => n));
    }
    const slots = () => slotsAt(combatLevelInfo(adv().bxp || 0).lv);
    const hasTool = id => !!SKILLS[id] && (!D.UTENSILS.some(u => u.id === id) || api.state().unlockedUtensils.includes(id));
    const rankOf = id => adv().tree?.[id] || 0;
    const owns = id => hasTool(id) && rankOf(id) > 0;                     // a skill is carried once it is learned on the tree
    const loadout = () => adv().skills.slice(0, slots()).map(k => ({ on: k.on, ids: k.ids.filter(owns).map(id => ({ id, rank: rankOf(id) })) })).filter(k => k.ids.length);
    const carried = () => loadout().flatMap(k => k.ids.map(o => o.id));
    // Why a tree skill cannot take its next rank now, or '' when it can.
    function blocked(id) {
      const node = TREE[id], r = rankOf(id);
      if (r >= TREE_RULES.maxRank) return _t('已满级');
      if (node.from && !rankOf(node.from)) return _t`先学「${SKILLS[node.from].name}」`;
      if (!hasTool(id)) return _t`需要厨具：${D.UTENSILS.find(u => u.id === id)?.name}`;
      if (pointsLeft(adv()) < node.row) return _t`技能点不够（要 ${node.row} 点）`;
      if (busyNow()) return _t('战斗中不能学');
      return '';
    }
    function learn(id) {
      if (!TREE[id] || blocked(id)) return false;
      adv().tree[id] = rankOf(id) + 1; api.save(); cue('upgrade');
      return true;
    }
    // Forget every skill and get all points back. The slots remember their picks, so a skill learned again is back in its place.
    function resetTree() {
      if (busyNow() || !spentOn(adv().tree)) return false;
      adv().tree = {}; api.save(); cue('upgrade');
      return true;
    }
    // Skills and gear rest during a fight, except while it is paused to prepare. The fight itself keeps what it began with.
    const busyNow = () => fighting && !api.prepping?.();
    const lightLoot = () => Object.entries(adv().loot).flatMap(([id, n]) => D.ITEMS[id].tier <= 2 ? Array(n).fill(id) : []);
    // n pieces of boss gear at a rating, the best tier first.
    const bossGear = (boss, rating, n) => D.rollRandomEquip ? Array.from({ length: n }, () => { const tier = boss.gear[Math.random() < GEAR_BEST[rating] ? 1 : 0]; return D.rollRandomEquip(1, tier, tier); }).sort((p, q) => q.tier - p.tier) : [];
    // Quick-win gear: each roll slot drops at SWEEP.gearChance, and each drop has SWEEP.gearDownChance to drop one tier (floor 1).
    const sweepGear = (boss, rating, n) => {
      if (!D.rollRandomEquip) return [];
      const out = [];
      for (let i = 0; i < n; i++) {
        if (Math.random() >= SWEEP.gearChance) continue;
        let tier = boss.gear[Math.random() < GEAR_BEST[rating] ? 1 : 0];
        if (Math.random() < SWEEP.gearDownChance) tier = Math.max(1, tier - 1);
        out.push(D.rollRandomEquip(1, tier, tier));
      }
      return out.sort((p, q) => q.tier - p.tier);
    };
    // paid: started over from the pause menu, which costs nothing again.
    // practice: the same boss for nothing. It is rated, but nothing is paid, won, lost or written down.
    function fight(x, y, foe, level, tInfo, practice = false, paid = false) {
      if (fighting) return;
      const boss = foe.grade !== undefined && foe, cost = boss || paid || direct ? 0 : RULES.cost.fight, energy = boss && !practice && !paid ? BOSS_ENERGY : 0;
      if (energy && api.energy() < energy) { toast(api.shortEnergy(energy)); return; }
      if (cost && tired(cost)) return;
      const mine = adv(), b = fighter(boss ? boss.hp : tInfo.hp);
      if (boss) b.guard += boss.guard;
      const foeKey = boss ? bossKey(boss.key, boss.grade) : 'foe_' + foe.name + '_' + level;   // a boss is the same at every level
      if (!practice) api.met?.(boss ? boss.key : foe.met || foe.icon.join(''));
      const again = () => { fighting = false; fight(x, y, foe, level, tInfo, practice, true); };
      const menu = { restart: again, quit: boss && (() => { fighting = false; api.save(); paint(); }), note: practice ? '' : boss ? _t('退出不返还传送能源，也没有奖励。') : _t('退出算打输。') };
      const target = { enemy: { name: foe.name, icon: api.icon(foe.icon) }, tInfo, battle: b, boss, arena: direct, practice, menu };
      const started = api.fight(target, (won, pace, fired = [], taps = 0) => {
        fighting = false;
        const trip = adv();
        if (trip !== mine) return;                                // the save was replaced during the fight
        if (practice) {
          const sec = secondsOf(b), rating = rateBattle({ elapsedSec: sec, maxCombo: b.maxCombo || 0, hits: b.hits, boss: true, level, misses: b.misses || 0, par: boss.par, flawless: !b.broken });
          cue(won ? 'upgrade' : 'miss');
          show({ outcome: won ? 'win' : 'lose', title: won ? _t('练习完成') : b.timeUp ? _t('时间到') : _t('打输了'), text: gradeTag(boss)
            + (won ? `<div class="battle-time">⏱️ ${_t('用时')} <b>${sec.toFixed(1)}s</b>${leftOf(b, boss) && ' · ' + leftOf(b, boss)}</div><div class="rating-badge grade-${rating.grade}">${_t`评级 ${rating.grade} · 最高连击 ×${b.maxCombo || 0}`}</div>` : lostTime(b, boss) + _t`打掉了首领 ${Math.round(Math.max(0, 1 - b.hp / b.max) * 100)}% 的生命` + '<br>')
            + _t('练习不记录成绩，也没有奖励。'), keys: [[_t('再练一次'), () => { close(); again(); }], [_t('完成'), close]] });
          return;
        }
        const help = boss && !boss.grade ? easeOf(api.state()) : 0;
        if (help) api.state().guide.ease = won ? help - 1 : Math.min(EASE, help + 1);
        if (won) {
          const elapsedSec = secondsOf(b);
          let giftHtml = '';
          const bt = api.state().bestTimes || (api.state().bestTimes = {});
          const opened = boss && GRADES[boss.grade + 1] && !bossOpen(boss, boss.grade + 1) ? GRADES[boss.grade + 1] : null;
          let isNewRecord = !bt[foeKey] || elapsedSec < bt[foeKey];
          if (isNewRecord) bt[foeKey] = elapsedSec;
          if (boss?.grade === 2) global.RIFT_HONORS?.bossWon(api.state(), boss.key, elapsedSec);   // boards and medals: hard only
          const rating = rateBattle({ elapsedSec, maxCombo: b.maxCombo || 0, hits: b.hits, boss: !!boss, level, misses: b.misses || 0, par: boss ? boss.par : tInfo.par, flawless: !b.broken });
          if (boss) {
            const week = weekNow(Date.now()); if (week !== null) (api.state().handWeek ||= {})[foeKey] = week;   // the week of the last win by hand: it keeps 速战 open (practice and quick wins never write it)
            const grades = api.state().bestGrades ||= {};
            // The record shown is the best rating and the fastest time at that rating; bestTimes stays the fastest win at any rating (unlocks).
            // An old save has a rating without its time: the next win at that rating brings one.
            const times = api.state().gradeTimes ||= {}, step = ratingOrder.indexOf(rating.grade) - ratingOrder.indexOf(grades[foeKey]), had = times[foeKey];
            isNewRecord = step > 0 || (step === 0 && (had ? elapsedSec < had : isNewRecord));
            if (step > 0 || (step === 0 && !(had <= elapsedSec))) { grades[foeKey] = rating.grade; times[foeKey] = elapsedSec; }
            giftHtml = api.bossWon?.(boss.key, boss.grade) || '';     // a win by hand may open a feature (events, workshop, quick win): the card comes when the result page is closed. The first win of a grade gives its gifts, shown on the result page.
          }
          const bp = boss ? bossPay(level, boss, rating.mult) : null, own = boss ? boss.own : 1;
          const extra = boss ? 0 : tapBonus(taps);
          const count = bp ? bp.count : Math.max(1, Math.round(FIGHT_LOOT * rating.mult)) + extra;
          const pays = boss ? paidHome : win => win();
          // 地狱 won by hand at SSS: sometimes a copy of a curio food that was found already (api.curio decides). Practice returned above; quick wins never come here.
          const curio = boss && boss.grade === GRADES.length - 1 && rating.grade === 'SSS' && api.curio?.('boss');
          const text = pays(() => take(Array.from({ length: count }, (_, i) => roll(boss ? boss.loot : level, i < own ? [foe.cat] : EXTRA, !!boss && i < own)), boss ? boss.yield : D.FOUND[level - 1]) + (curio ? '<br>' + take([curio], D.CURIO_DROP.count) : ''));
          const gold = foe.gold ? (bp ? bp.gold : Math.round(foe.gold * level * rating.mult)) : 0;
          const bxpGain = bp ? bp.battle : Math.max(1, Math.round(fightXp(level).battle * rating.mult));
          let gearDropHtml = '', late = 0;
          if (boss && D.rollRandomEquip) {
            if (rating.gearDrops > 0) {
              const auto = splitAuto(bossGear(boss, rating.grade, rating.gearDrops), trip.autoAll ? trip.sweepAuto : 0);
              late = putGear(auto.kept); storeParts(auto.parts); gearDropHtml = gearBoxes(auto.kept, waitNote(late)) + autoNote(auto);
            } else {
              gearDropHtml = `<div class="gear-drop-box" style="--gc:#9e8882"><small>${_t('达成 S 评级掉 1 件装备，SS 掉 2 件，SSS 掉 3 件最高品质的')}</small></div>`;
            }
          }
          const payLines = pays(() => payOut(trip, gold, bxpGain, bp ? bp.explore : Math.max(2, Math.round(fightXp(level).explore * rating.mult))));
          if (!direct) finishCell(x, y);
          cue('loot');
          const timeHtml = `<div class="battle-time">⏱️ ${_t('用时')} <b>${elapsedSec.toFixed(1)}s</b>${leftOf(b, boss) && ' · ' + leftOf(b, boss)}${isNewRecord ? ' <span class="new-record">✨ NEW RECORD</span>' : ''}</div>`;
          const multPct = Math.round(rating.mult * 100);
          const rateHtml = `<div class="rating-badge grade-${rating.grade}">${_t`评级 ${rating.grade} · 最高连击 ×${b.maxCombo || 0} · 奖励 ${multPct}%`}</div>` + (rating.grade === 'SS' ? `<div class="rating-tip">${_t('SSS：总连击和左右连击全程不断，并以极速打赢')}</div>` : '');
          const result = {
            outcome: 'win',
            title: _t('打赢了！'),
            text: (boss ? gradeTag(boss) : '') + timeHtml + rateHtml + gearDropHtml + (fired.length ? '⚡ ' + fired.slice(0, 3).map(id => SKILLS[id].name).join(' + ') + (fired.length > 3 ? ' …' : '') + '<br>' : '') + text + payLines,
            keys: [...(late ? [toTidy()] : []), [_t('继续'), close]]
          };
          if (opened) result.text += '<br>' + _t`🔓「${boss.name}」的${opened.name}难度可以挑战了`;
          result.text = giftHtml + result.text;   // first, above the finds
          if (boss) result.text += '<br>' + _t('战利品已存入仓库');
          else if (!direct) { storeAll(); result.text += '<br>' + stored(); }
          if (help) result.text += '<br>' + (help > 1 ? _t('首领下次会强一点') : _t('首领下次会拿出全力'));
          if (extra) result.text += '<br>' + _t`连点多找到 ${extra} 样`;
          if (direct && !boss) completeEvent(result);
          else { api.save(); show(result); }
          api.rare?.(boss ? 'boss' : 'fight');
          return;
        }
        // Lose part of this trip's common finds and step back. Gold-tier and rarer finds stay.
        const light = lightLoot(), lost = {};
        for (let n = Math.ceil(light.length * RULES.lose); n > 0; n--) { const id = light.splice(Math.floor(Math.random() * light.length), 1)[0]; lost[id] = (lost[id] || 0) + 1; if (!--trip.loot[id]) delete trip.loot[id]; }
        const a = adv(), back = !direct && a.prev && !blocks(thingAt(a.prev.x, a.prev.y)) && Math.abs(a.prev.x - a.x) + Math.abs(a.prev.y - a.y) === 1 ? a.prev : null;
        if (back) { stamina(); a.x = back.x; a.y = back.y; }
        const names = Object.entries(lost).map(([id, n]) => D.ITEMS[id].name + ' ×' + n).join(_t('、'));
        let solace = '';
        if (boss) {
          const share = Math.max(0, 1 - b.hp / b.max), part = share * BOSS_SOLACE, pays = bossXp(level, boss);
          const gold = Math.round(bossGold(level, boss) * part), count = bossSolace(boss, share), own = Math.round(count * boss.own / boss.count), bxp = Math.round(pays.battle * part), xp = Math.round(pays.explore * part);
          trip.bxp = (trip.bxp || 0) + bxp; if (xp) api.xp(xp);
          const found = paidHome(() => { trip.gold += gold; return count ? take(Array.from({ length: count }, (_, i) => roll(boss.loot, i < own ? [foe.cat] : EXTRA)), boss.yield) : ''; });
          solace = (names ? '<br>' : '') + _t`打掉了首领 ${Math.round(share * 100)}% 的生命，得到金币 +${gold}、战斗经验 +${bxp}` + (count ? '<br>' + found + '<br>' + _t('战利品已存入仓库') : '');
        }
        // A lost fight ends the route. What is left goes home now, there is no other key for it.
        const rest = direct && !boss && lootCount() > 0;
        if (direct && !boss) { delete trip.route; storeAll(); }
        api.save(); cue('miss');
        show({ outcome: 'lose', title: b.timeUp ? _t('时间到') : _t('打输了'), text: lostTime(b, boss) + (b.timeUp ? _t`${BOSS_LIMIT / 60} 分钟内没有打倒它` + '<br>' : '') + (names ? _t('丢掉了：') + names : boss ? '' : _t('没有东西可丢')) + solace + (back ? _t('<br>你退后了一格') : '') + (rest ? '<br>' + (api.state().cruiseActive ? _t('其余战利品已存入收纳箱') : _t('其余战利品已存入仓库')) : ''), keys: [[_t('继续'), direct && !boss && cruiseRuin ? () => { close(); api.openCruise?.(); } : close]] });
      });
      if (!started) return;
      if (cost) spend(cost);
      if (energy) api.spendEnergy(energy);
      api.save();
      fighting = true; card = null; paint();
    }

    // A boss fight is timed by its own clock (app.js), which stands still while the game is out of sight.
    const secondsOf = b => Math.max(.1, (b.spent || 0) / 1000);   // counted by the ring, without countdowns
    // The time left of a fight with a limit, for its result card. Every fight with a boss has a limit; other fights have none and show nothing.
    const leftOf = (b, boss) => { return boss ? _t('剩余') + ` <b>${Math.max(0, b.timeUp ? 0 : (boss.limit || BOSS_LIMIT) - secondsOf(b)).toFixed(1)}s</b>` : ''; };
    const lostTime = (b, boss) => leftOf(b, boss) && `<div><div class="battle-time">⏱️ ${leftOf(b, boss)}</div></div>`;

    // The weekly event: every run ends when the time is up or the hearts are gone. Nothing is paid here; events.js keeps the result.
    function frenzy({ boss, battle: b, title, again, note }, done) {
      if (fighting || card || !direct) return false;
      const tInfo = { name: title, speed: boss.speed, arcDeg: boss.arc, color: boss.color, hits: 4 };
      // The fun week (fun.js): quitting in the pause leaves without a result, and what the run did is handed on as `fun`.
      const quit = boss.fun ? () => { fighting = false; paint(); done({ quit: true }); } : undefined;
      if (!api.fight({ enemy: { name: title, icon: api.icon(boss.icon) }, tInfo, battle: b, boss, arena: true, event: true, menu: { restart: () => { fighting = false; again(); }, quit, note } }, won => {
        fighting = false; paint(); cue('loot');
        done({ damage: b.total, seconds: secondsOf(b), rings: b.phase, ...(boss.fun ? { fun: { won: !!won, hits: b.funHits || 0, last: b.funLast || 0, presses: b.funPresses || 0 } } : {}) });
      })) return false;
      fighting = true; card = null; paint();
      return true;
    }

    // ---- walking
    function routeTo(tx, ty) {
      const { x, y } = adv(), from = key(x, y), goal = key(tx, ty), prev = new Map([[from, null]]), queue = [[x, y]];
      while (queue.length && !prev.has(goal) && prev.size < 1600) {
        const [cx, cy] = queue.shift();
        for (const [i, j] of Math.abs(tx - cx) > Math.abs(ty - cy) ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const nx = cx + i, ny = cy + j, k = key(nx, ny);
          if (prev.has(k) || (k !== goal && blocks(visible(nx, ny)))) continue;
          prev.set(k, [cx, cy]); queue.push([nx, ny]);
        }
      }
      if (!prev.has(goal)) return [];
      const out = [];
      for (let c = [tx, ty]; c && key(...c) !== from; c = prev.get(key(...c))) out.unshift(c);
      return out;
    }
    // Tall things reach into the cell above. A tap there means the thing, unless that cell has its own.
    function pickCell(fx, fy) {
      const x = Math.floor(fx), y = Math.floor(fy);
      if (visible(x, y)) return [x, y];
      for (const i of [0, -1, 1]) { const it = visible(x + i, y + 1), s = it && SOLID[it.kind]; if (s && Math.abs(fx - (x + i + .5)) < s * .4 && fy > y + 2 - s * .85) return [x + i, y + 1]; }
      return [x, y];
    }
    function tap(x, y) {
      if (fighting || card) return;
      const a = adv();
      if (x === a.x && y === a.y && atCamp() && !step && !path.length) { rest(); return; }
      if (step || path.length) { path = []; return; }                      // a tap while walking stops
      const it = visible(x, y), away = Math.abs(x - a.x) + Math.abs(y - a.y);
      if (blocks(it) && away === 1) { meet(x, y); return; }
      if (!away) return;
      if (tired(RULES.cost.walk)) return;
      path = routeTo(x, y);
      if (!path.length) toast(_t('走不到那里'));
    }
    function walk(now) {
      const a = adv();
      if (step) {
        if (now - step.at < step.ms) return;
        step = null;
        const found = look();
        arrive();
        if (found) path = [];                                              // something new came into view: let the player decide
        saveMap(); if (!path.length) api.save();
        paint();
      }
      if (!path.length) return;
      const [x, y] = path[0];
      if (blocks(thingAt(x, y))) { path = []; meet(x, y); return; }
      if (tired(RULES.cost.walk)) return;
      path.shift();
      facing = { back: x < a.x || y < a.y, flip: x < a.x || y > a.y };
      step = { fx: a.x, fy: a.y, at: now, ms: 170 };
      a.prev = { x: a.x, y: a.y }; spend(RULES.cost.walk); a.x = x; a.y = y; pan = { x: 0, y: 0 };
    }

    // ---- picture
    const images = {}, sheet = (id, file) => { const img = images[id] = new Image(); img.src = './art/' + file; };
    const COLS = 9;
    let size = 40, W = 360, H = 600;
    function draw(now) {
      if (!shown) return;
      raf = requestAnimationFrame(draw);
      if (document.hidden || now - last < 30) return;
      const canvas = $('advCanvas'), c = canvas.getContext('2d'), dpr = Math.min(2, global.devicePixelRatio || 1);
      t += Math.min(.1, (now - last) / 1000); last = now;
      W = canvas.clientWidth || 360; H = canvas.clientHeight || 600; size = W / COLS;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      if (sync()) paint();
      walk(now);
      if (now - infoAt > 1000) { infoAt = now; paintInfo(); }
      // The re-centre key shows only while the map is dragged away from the player.
      const off = Math.abs(pan.x) + Math.abs(pan.y) > 4;
      if ($('btnCentre').hidden === off) $('btnCentre').hidden = !off;
      const a = adv(), f = step ? Math.min(1, (now - step.at) / step.ms) : 1, px = step ? step.fx + (a.x - step.fx) * f : a.x, py = step ? step.fy + (a.y - step.fy) * f : a.y;
      const ox = W / 2 - (px + .5) * size + pan.x, oy = H / 2 - (py + .5) * size + pan.y;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high';
      c.fillStyle = '#17141d'; c.fillRect(0, 0, W, H);
      const x0 = Math.floor(-ox / size), x1 = Math.ceil((W - ox) / size), y0 = Math.floor(-oy / size), y1 = Math.ceil((H - oy) / size), up = [], edge = [], dark = [], flat = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const sx = x * size + ox, sy = y * size + oy;
        if (!seen(x, y)) {
          if (seen(x - 1, y) || seen(x + 1, y) || seen(x, y - 1) || seen(x, y + 1)) edge.push([sx + size / 2, sy + size / 2, hash(x, y, 24)]);
          dark.push([x, y, sx, sy]);
          continue;
        }
        const land = w.land(x, y), it = visible(x, y);
        c.fillStyle = land.ground[(x + y) & 1]; c.fillRect(sx, sy, size + 1, size + 1);
        const lv = w.level(x, y);
        if (lv > 1) { c.fillStyle = `rgba(70,30,80,${(lv - 1) * .055})`; c.fillRect(sx, sy, size + 1, size + 1); }
        if (it) { if (SOLID[it.kind]) flat.push([it.kind, sx, sy]); up.push([y + (it.kind === 'camp' ? -.05 : 0), () => stand(c, it, x, y, sx, sy)]); }
        else if (hash(seedNow, x, y, 31) < .22 && !(x === a.x && y === a.y) && !beside(x, y, 0, 0) && !(a.camp.up && beside(x, y, a.camp.x, a.camp.y))) {
          const p = land.props[Math.floor(hash(seedNow, x, y, 32) * land.props.length)], s = size * .72;
          up.push([y - .2, () => c.drawImage(images.props, p % 4 * 120, Math.floor(p / 4) * 120, 120, 120, sx + (size - s) / 2, sy + size * .92 - s, s, s)]);
        }
      }
      // Trodden ground under buildings: it follows the footprint, so they stand on the map.
      for (const [kind, sx, sy] of flat) { const s = size * SOLID[kind]; c.fillStyle = 'rgba(74,44,34,.2)'; c.beginPath(); c.ellipse(sx + size / 2, sy + size * .98 - s * .2, s * .54, s * .25, 0, 0, Math.PI * 2); c.fill(); }
      // The dark rolls over the edge like clouds.
      for (const [r, color] of [[.8, 'rgba(58,48,84,.45)'], [.7, '#2b2440'], [.6, '#17141d']]) { c.fillStyle = color; for (const [x, y, n] of edge) { c.beginPath(); c.arc(x, y, size * (r + n * .06 + Math.sin(t + n * 9) * .02), 0, Math.PI * 2); c.fill(); } }
      for (const [x, y, sx, sy] of dark) {
        c.fillStyle = '#17141d'; c.fillRect(sx - .5, sy - .5, size + 1, size + 1);
        if (hash(seedNow, x, y, 21) < .12) { c.globalAlpha = .25 + .2 * Math.sin(t * 1.5 + x * 3 + y); c.fillStyle = '#8c7ad6'; c.fillRect(sx + hash(x, y, 22) * size, sy + hash(x, y, 23) * size, 2, 2); c.globalAlpha = 1; }
      }
      for (const [x, y] of path) { c.fillStyle = 'rgba(255,246,228,.85)'; c.beginPath(); c.arc(x * size + ox + size / 2, y * size + oy + size / 2, size * .1, 0, Math.PI * 2); c.fill(); }
      const near = (x, y) => Math.max(0, 1 - Math.hypot(px - x, py - y));
      const door = near(0, 0) * .5, tent = a.camp.up ? near(a.camp.x, a.camp.y) : 0;      // beside the door of the diner, or left of the tent so its entrance stays free
      const crowd = tent && blocks(visible(a.camp.x - 1, a.camp.y));                      // no room on the left: stand in front
      up.push([py + .1 + (door + tent) * .3, () => hero(c, (px + .5 + door - tent * (crowd ? .12 : .5)) * size + ox, (py + .86 + door + tent * (crowd ? .42 : .24)) * size + oy, tent > .9)]);
      up.sort((m, n) => m[0] - n[0]).forEach(([, go]) => go());
    }
    const SOLID = { home: 1.6, camp: 1.7, ruin: 1.25, junk: 1.02 };            // drawn size in cells of things that stand still
    const beside = (x, y, i, j) => Math.max(Math.abs(x - i), Math.abs(y - j)) <= 1;
    function shade(c, x, y, r) { c.fillStyle = 'rgba(50,28,34,.28)'; c.beginPath(); c.ellipse(x, y, r, r * .4, 0, 0, Math.PI * 2); c.fill(); }
    function stand(c, it, x, y, sx, sy) {
      const near = blocks(it) && Math.abs(x - adv().x) + Math.abs(y - adv().y) === 1;
      if (near) { c.strokeStyle = `rgba(255,214,96,${.65 + .35 * Math.sin(t * 6)})`; c.lineWidth = 3; c.strokeRect(sx + 3, sy + 3, size - 6, size - 6); }
      const icon = it.kind === 'camp' ? ['advcamp', campArt()] : it.kind === 'beast' ? FOES[it.foe].icon : ['advfoes', { ruin: 5, junk: 6, home: 7 }[it.kind]];
      const s = size * (it.kind === 'home' ? 1.6 : it.kind === 'camp' ? 2.1 : it.kind === 'ruin' ? 1.25 : 1.02), bob = it.kind === 'beast' ? Math.abs(Math.sin(t * 3 + x)) * size * .07 : 0;
      const shadeY = it.kind === 'camp' ? sy + size * .79 : sy + size * .88;
      const drawY = (it.kind === 'camp' ? sy + size * 1.02 : sy + size * .98) - s - bob;
      shade(c, sx + size / 2, shadeY, s * (it.kind === 'camp' ? .36 : .34));
      if (it.spent) c.globalAlpha = .45;
      c.drawImage(images[icon[0]], icon[1] % 4 * 300, Math.floor(icon[1] / 4) * 300, 300, 300, sx + (size - s) / 2, drawY, s, s);
      c.globalAlpha = 1;
    }
    function hero(c, x, y) {
      if (!step && atCamp() && camp().up) return resting(c, x, y);
      const s = size * 1.5, hop = step ? Math.abs(Math.sin(t * 16)) * size * .08 : 0;
      const sp = (api.state && api.state().bossSprite != null) ? api.state().bossSprite : 8;
      const col = sp % 8, row = Math.floor(sp / 8) * 2 + (facing.back ? 1 : 0);
      shade(c, x, y, size * .26);
      c.save(); c.translate(x, y - hop); c.scale(facing.flip ? -1 : 1, 1);
      c.drawImage(images.people, col * 200, row * 200, 200, 200, -s / 2, -s * .98, s, s); c.restore();
    }

    // Resting at the camp: a campfire, slow breathing, Zzz and rising sparks while stamina refills.
    function resting(c, x, y) {
      const s = size * 1.5, sp = (api.state && api.state().bossSprite != null) ? api.state().bossSprite : 8;
      const col = sp % 8, row = Math.floor(sp / 8) * 2, breath = 1 + Math.sin(t * 2.2) * .025;
      const fx = x - size * .55, fy = y - size * .05, flick = .8 + .2 * Math.sin(t * 17) * Math.sin(t * 7);
      for (const [r, al] of [[.9, .12], [.6, .16], [.34, .2]]) { c.fillStyle = `rgba(255,170,70,${al * flick})`; c.beginPath(); c.arc(fx, fy - size * .12, size * r, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#5a3a28'; c.fillRect(fx - size * .16, fy - size * .04, size * .32, size * .06);
      for (const [k, col2] of [[1, '#ff7a2c'], [.62, '#ffd060']]) {
        const h = size * .26 * k * flick;
        c.fillStyle = col2; c.beginPath(); c.moveTo(fx - size * .1 * k, fy - size * .03); c.quadraticCurveTo(fx, fy - h * 1.6, fx + size * .1 * k, fy - size * .03); c.fill();
      }
      shade(c, x, y, size * .3);
      c.save(); c.translate(x, y); c.scale(facing.flip ? -1 : 1, breath);
      c.drawImage(images.people, col * 200, row * 200, 200, 200, -s / 2, -s * .9, s, s * .92); c.restore();
      c.font = `bold ${Math.round(size * .26)}px sans-serif`; c.textAlign = 'center';
      for (let k = 0; k < 3; k++) {
        const p = (t * .35 + k / 3) % 1;
        c.globalAlpha = 1 - p; c.fillStyle = '#e8e0ff';
        c.fillText('z', x + size * (.25 + p * .35), y - s * .85 - p * size * .9);
      }
      if (stamina() < RULES.stamina) for (let k = 0; k < 4; k++) {
        const p = (t * .5 + k / 4) % 1;
        c.globalAlpha = (1 - p) * .9; c.fillStyle = '#9ef0aa';
        c.fillText('+', x + Math.sin(k * 2.4) * size * .35, y - size * .2 - p * size * .8);
      }
      c.globalAlpha = 1;
    }

    // ---- panels
    const jobs = {
      search: { name: _t('废墟搜索'), action: _t('翻找'), icon: api.icon(['book', 'r_search']), color: '#f5c667', cats: ['junk', 'season'], wire: true, quick: 'broken_glass' },
      pickLock: { name: _t('撬锁'), action: _t('拨动锁芯'), icon: api.icon(['book', 'r_pickLock']), color: '#f6a747', cats: ['junk', 'season', 'plant', 'meat'], quick: 'broken_glass' },
      gather: { name: _t('采集'), action: _t('采集'), icon: api.icon(['book', 'r_gather']), color: '#69cf88', cats: ['plant'], wire: true, quick: 'blue_corn' },
      fish: { name: _t('垂钓'), action: _t('收线'), icon: api.icon(['book', 'r_fish']), color: '#54cadd', cats: ['sea'], quick: 'neon_eel' }
    };
    const jobAt = (id, lv) => ({ ...jobs[id], ...D.jobRing(id, lv) });
    // The level of the rift that led here, else the explore level.
    const routeLevel = () => adv().route?.level || api.state().exploreLv;
    function startJob(id) {
      const level = routeLevel(), job = jobAt(id, level), mine = adv();
      if (!direct || fighting || card) return;
      const started = api.fight({ job, level, tInfo: job }, (won, pace, fired, taps) => {
        fighting = false;
        if (adv() !== mine) return;
        if (!won) {
          show({ settle: true, title: _t('差一点！'), text: _t('再试一次吧。'), keys: [[_t('重试'), () => { close(); startJob(id); }], [_t('收队'), retire]] });
          return;
        }
        // A lock is a small chest: its first find is rolled one level up.
        const ids = Array.from({ length: job.items }, (_, i) => job.wire && !i ? 'scrap_wire' : roll(Math.min(5, level + (id === 'pickLock' && !i ? 1 : 0)), job.cats));
        if (pace === 'fast') ids.push(job.quick);
        api.xp(job.xp + level);
        const extra = tapLoot(ids, taps); ids.push(...extra);
        cue('loot');
        completeEvent({ settle: true, title: job.name, text: take(ids, D.FOUND[level - 1]) + (extra.length ? '<br>' + _t`连点多找到 ${extra.length} 样` : '') });
      });
      if (started) { fighting = true; paint(); }
    }
    function sendHome() {
      if (fighting) return;
      const sent = deliver();
      api.save(); close();
      if (sent) { cue('loot'); toast(_t('已送回店里：') + sent); }
      else toast(_t('行囊已空'));
    }
    function retire() {
      delete adv().route;
      storeAll(); api.save(); close();
      if (api.state().cruiseActive) api.openCruise?.();
    }
    function completeEvent(result) {
      const route = adv().route;
      if (!route) return;
      route.index++;
      const done = route.index === route.events.length;
      result.title += ' · ' + route.index + '/' + route.events.length;
      if (done) {
        delete adv().route;
        storeAll();
        const inCruise = !!api.state().cruiseActive;
        result.text += '<br>' + (inCruise ? _t('本趟遗迹完成，战利品已存入收纳箱') : _t('本趟探索完成，战利品已存入仓库'));
        result.text = (api.ruinDone?.(route.quest) || '') + result.text;   // a quest: its line, or the one that begins here. Under the title: the loot list can be long
        result.keys = [[_t('收队'), () => { close(); if (inCruise) api.openCruise?.(); }]];
      } else {
        result.keys = [[_t('下一事件'), reveal], [_t('收队'), retire]];
      }
      api.save(); show(result);
    }
    function reveal() {
      const r = adv().route;
      if (!r || fighting) return;
      const id = r.events[r.index], enemy = FOES[(r.foe + r.index) % FOES.length], level = routeLevel(), job = jobs[id] && jobAt(id, level), ring = job || ringFor(enemy, level), presses = job && D.ringHits(job.hits, Math.max(api.state().exploreLv, level)), risk = job ? 0 : Math.ceil(lightLoot().length * RULES.lose);
      api.met?.('site-' + id); if (!job) api.met?.(enemy.met || enemy.icon.join('')); const fresh = r.rolled !== r.index; r.rolled = r.index; api.save();
      if (fresh) api.rare?.('ruin');   // once for every event, not each time its card is opened again
      const play = () => {
        if (adv().route !== r || fighting) return;
        close();
        if (job) startJob(id);
        else fight(null, null, enemy, level, ring);
      };
      show({ icon: job ? job.icon : api.icon(enemy.icon),
        title: (r.index + 1) + ' / ' + r.events.length + ' · ' + (job ? job.name : enemy.name),
        text: (job ? presses ? _t`按中 ${presses} 次 · 完成后连点抢收` : _t('直接连点抢收') : _t('遭遇战 · 左右都能打，同侧有加成') + (risk ? '<br>' + _t`打输会丢掉约 ${risk} 份普通收获` : '')) +
          '<br>' + 'Lv.' + level + ' · ' + hardness(ring),
        keys: [[job ? job.action : _t('迎战'), play], [_t('收队'), retire]] });
    }
    const bossOpen = (boss, grade = 0) => !grade || bossBeaten(api.state().bestTimes, boss.key, grade - 1);
    const gradeTag = boss => `<div class="grade-tag" style="--gc:${boss.gradeColor}">${boss.name} · ${boss.gradeName}${boss.also ? ' + ' + boss.also.name : ''}</div>`;
    // The boss and the grade last picked. Without a pick: the hardest grade that is open, or easy while a new player still gets help.
    const pickedBoss = () => BOSSES[adv().raid] || BOSSES[0];
    function picked() {
      const base = pickedBoss(), n = adv().raidGrade;
      return base.grades[Number.isInteger(n) && GRADES[n] ? n : easeOf(api.state()) ? 0 : [3, 2, 1, 0].find(g => bossOpen(base, g))];
    }
    const tierSpan = (low, high) => `<span class="tier-span">${D.rarity(low)}–${D.rarity(high)}</span>`;
    // The weekly event has a card of its own on top (social.js opens it).
    function paintEvent() {
      const E = global.RIFT_EVENTS, box = $('raidEvent'); box.hidden = !E; if (!E) return;
      const ev = E.viewOf(E.weekOf(Date.now())), met = E.met(api.state());      // the fun week (fun.js) has its boss and no marks: the foot counts its runs
      const shut = api.feature && !api.feature('event');      // closed: the card stays, quiet, and says what opens it (social.js tells it in a toast)
      const html = `${api.icon(ev.icon)}<small>${_t('🌀 本周活动')} · ${E.leftText(ev)}</small><b>${ev.title}</b><span>${shut ? '🔒 ' + api.featureNeed('event') : ev.fun ? _t('娱乐周 · 不限次数') : _t('打不死，比总伤害')}</span>`
        + `<span class="event-foot"><em>${_t('进入')}</em>${ev.fun ? `<span class="raid-medals fun-count">🎁 ${E.funPlays(api.state())} / ${ev.fun.plays}</span>` : `<span class="raid-medals">${ev.goals.map(g => `<i class="${met.includes(g.id) ? 'met' : ''}">${global.RIFT_HONORS.medal(g.id, 26)}</i>`).join('')}</span>`}</span>`;
      box.classList.toggle('shut', !!shut); box.setAttribute('aria-disabled', String(!!shut));
      if (html === eventShown) return;
      eventShown = html; box.dataset.boss = ev.boss.key; box.innerHTML = html;
    }
    // The boss: one card for each grade side by side, swiped sideways. The card in the middle is the grade that is picked; the keys below it stay put.
    let raidShown = '', eventShown = '', slidesWide = 0, raidSaver = 0;
    const slides = $('raidSlides'), stepWide = () => (slides.scrollWidth - slides.clientWidth) / (GRADES.length - 1);
    function slideOf(boss) {
      const need = GRADES[boss.grade - 1], open = bossOpen(pickedBoss(), boss.grade);
      return `<article class="route-card raid ${open ? '' : 'locked'}" data-boss="${boss.key}" data-level="${boss.grade}" style="--gc:${boss.gradeColor}">${api.icon(boss.icon)}
        <small class="slide-grade">${GRADES.map((_, i) => `<i class="${i <= boss.grade ? 'on' : ''}"></i>`).join('')}${open ? '' : '🔒 '}${boss.gradeName}</small><b>${boss.name}</b>
        <span class="slide-note"><em>${boss.trait}</em>${boss.mixed ? _t('还会另一首领的招式') : boss.tip}</span>
        <span class="slide-loot"><i>${_t`${boss.kind}素材`}</i>${tierSpan(boss.loot.findIndex(p => p), boss.loot.length - 1)}<i>${_t('各类装备')}</i>${tierSpan(...boss.gear)}</span>
        <span class="slide-stats"><i>♥ ${eased(boss, easeOf(api.state())).hp}</i><i>⏱ ${BOSS_LIMIT / 60}:00</i></span></article>`;
    }
    // What the quick win row says for a grade: open or not, the best rating there (only a known one), and the two lines. The toast of a closed key is the second line.
    function sweepNote(base, boss) {
      const state = api.state(), won = sweepOpen(state, boss), rating = won ? rateOf(state, boss) || 'C' : '';   // a win from before ratings were kept pays as C
      if (!won) return { open: false, rating, head: _t('速战还没开放'), small: _t('亲手打赢一次，速战就开放') };
      if (!sweepHanded(state.handWeek, boss, weekNow(Date.now()))) return { open: false, rating, head: _t('本周还没亲手打赢'), small: _t('亲手打赢一次，速战就开放') };   // beaten, but not by hand this week
      return { open: true, rating, head: _t`最高评级 ${rating}`, small: _t`每次 ${SWEEP.energy} 点能源，经验只给一场` };
    }
    const sweepGrades = base => base.grades.map(b => ({ boss: b, note: sweepNote(base, b) })).filter(x => bossOpen(base, x.boss.grade) && x.note.open);
    const otherSweepOpen = excludeKey => BOSSES.filter(b => b.key !== excludeKey && sweepGrades(b).length > 0).length;
    // Everything around the cards that goes by the grade. Leaves the cards alone, so it may run in the middle of a swipe.
    function paintGrade() {
      const boss = picked(), base = pickedBoss(), open = bossOpen(base, boss.grade);
      const quick = sweepNote(base, boss), key = $('raidSweep'), sameOpen = !quick.open && sweepGrades(base).length > 0, otherOpen = quick.open ? 0 : otherSweepOpen(base.key), canOpen = quick.open || sameOpen || otherOpen > 0;
      $('raidFirst').innerHTML = api.firstGift?.(boss.key, boss.grade) || '';     // what the first win at this difficulty gives, under the cards
      $('raidSweepNote').innerHTML = quick.open || !otherOpen ? `<b>${quick.head}</b><small>${quick.small}</small>` : `<b>${quick.head}</b><small>${_t`另有 ${otherOpen} 位首领可速战`}</small>`;
      key.classList.toggle('shut', !canOpen); key.setAttribute('aria-disabled', String(!canOpen));
      key.innerHTML = canOpen ? _t('速战') : '🔒 ' + _t('速战');           // open: it only opens the picker, so no cost pill
      $('raid').style.setProperty('--gc', boss.gradeColor); $('raid').dataset.level = boss.grade;
      slides.querySelectorAll('[data-level]').forEach(card => card.setAttribute('aria-hidden', Number(card.dataset.level) !== boss.grade));
      $('raidEasier').hidden = !boss.grade; $('raidHarder').hidden = boss.grade === GRADES.length - 1;
      $('raidTry').hidden = !open;
      $('raidGo').classList.toggle('shut', !open);
      $('raidGo').innerHTML = open ? _t('挑战') + `<em><i class="coin energy"></i>${BOSS_ENERGY}</em>` : _t`先打赢${GRADES[boss.grade - 1].name}难度`;
    }
    // Brings the picked card to the middle at once: after a new boss, a page that was hidden or a turned screen.
    function alignSlides() {
      if (!slides.clientWidth) return;
      slidesWide = slides.clientWidth;
      const left = picked().grade * stepWide(); if (Math.abs(slides.scrollLeft - left) > 2) slides.scrollLeft = left;
    }
    function toGrade(n) {
      if (fighting || card || !GRADES[n]) return;
      adv().raidGrade = n; api.save(); paintGrade();
      slides.scrollTo?.({ left: n * stepWide(), behavior: 'smooth' });
    }
    slides.onscroll = () => {
      if (!slides.clientWidth) return;
      if (slides.clientWidth !== slidesWide) return alignSlides();       // the screen changed, not the finger
      const n = Math.max(0, Math.min(GRADES.length - 1, Math.round(slides.scrollLeft / stepWide())));
      if (fighting || card || n === picked().grade) return;
      adv().raidGrade = n; paintGrade();
      clearTimeout(raidSaver); raidSaver = setTimeout(() => api.save(), 400);
    };
    // A mouse drags the cards as a finger swipes them.
    slides.onpointerdown = e => {
      if (e.pointerType !== 'mouse' || e.button) return;
      const x = e.clientX, from = slides.scrollLeft, at = picked().grade; let dx = 0;
      slides.setPointerCapture(e.pointerId); slides.classList.add('dragged');
      slides.onpointermove = m => { dx = m.clientX - x; slides.scrollLeft = from - dx; };
      slides.onpointerup = slides.onpointercancel = () => {
        slides.onpointermove = slides.onpointerup = slides.onpointercancel = null; 
        toGrade(Math.max(0, Math.min(GRADES.length - 1, Math.abs(dx) > 40 ? at - Math.sign(dx) : at)));
        setTimeout(() => slides.classList.remove('dragged'), 450);          // snapping would cut the glide short
      };
    };
    $('raidEasier').onclick = () => toGrade(picked().grade - 1);
    $('raidHarder').onclick = () => toGrade(picked().grade + 1);
    function paintRaid() {
      paintEvent();
      const boss = picked(), base = pickedBoss(), look = [boss.key, easeOf(api.state()), ...GRADES.map((_, g) => bossOpen(base, g))].join();
      if (look !== raidShown) {
        raidShown = look;
        $('raid').dataset.boss = boss.key;
        slides.innerHTML = base.grades.map(slideOf).join('');
        $('raidPick').innerHTML = BOSSES.map((b, i) => `<button data-raid="${i}" aria-label="${b.kind} · ${b.name}" aria-pressed="${b === base}"><i aria-hidden="true">${api.icon(b.icon)}</i>${b.kind}</button>`).join('');
        $('raidPick').querySelectorAll('[data-raid]').forEach(key => { key.onclick = () => { if (fighting || card) return; adv().raid = Number(key.dataset.raid); delete adv().raidGrade; api.save(); paintRaid(); }; });
      }
      paintGrade(); alignSlides();
    }
    function missionInfo(clockOnly = false) {
      const a = adv();
      // Only what a ruin under way has brought in so far; empty, the label is gone.
      const info = $('advInfo'), summary = lootCount() || a.gold ? _t('收获 ') + lootCount() + (a.gold ? _t(' · 金币 +') + a.gold : '') : '';
      if (info.textContent !== summary) info.textContent = summary;
      $('btnGoHome').hidden = true;
      if (clockOnly) return;
      $('routeAction').textContent = a.route ? _t('继续遗迹') + ' ' + (a.route.index + 1) + '/' + a.route.events.length : api.state().cruiseActive ? _t('继续巡航') : _t('出发');
      // A ruin of a cruise is not the Explore page: that page stays away until the ruin is left.
      const inRuin = cruiseRuin && !!(card || fighting);
      $('advView').classList.toggle('cruise-ruin', inRuin);
      $('missions').hidden = fighting || inRuin;
      $('missions').inert = !!card;
      paintRaid();          // after the page shows, as the cards need their width
    }
    // level: that of the rift the ruin was found through. A route under way keeps its own.
    function startRuinRoute(level = api.state().exploreLv, quest) {
      if (fighting || card) return;
      cruiseRuin = !!api.state().cruiseActive;
      if (!adv().route) { adv().route = { ...rollRoute(), level }; api.save(); }
      if (quest) { adv().route.quest = quest; api.save(); }
      reveal();
    }
    function challenge(practice) {
      if (!direct || fighting || card) return;
      const boss = { ...eased(picked(), easeOf(api.state())) };
      if (!bossOpen(boss, boss.grade)) return toast(_t`先打赢${GRADES[boss.grade - 1].name}难度`);
      if (!practice && tidyFirst()) return;
      // The draw stands for this fight: starting over from the pause menu meets the same two games.
      fight(null, null, boss.mixed ? mixBoss(boss, drawGuest(boss)) : boss, api.state().exploreLv, { name: boss.name, speed: boss.speed, arcDeg: boss.arc, color: boss.color, hits: 4 }, practice);
    }
    // 速战: what the best rating there pays, at once and without a fight. See SWEEP for the rules.
    let sweptAt = 0;
    // The energy pill of a key: the total for n quick wins.
    const sweepPill = n => `<em><i class="coin energy"></i>${n * SWEEP.energy}</em>`;
    // The same guards for the row key and for paying. Returns the boss, the row note and how many the energy pays (at most SWEEP.most), or null after a toast.
    function sweepReady() {
      const boss = picked(), base = pickedBoss();
      if (!bossOpen(base, boss.grade)) return void toast(_t`先打赢${GRADES[boss.grade - 1].name}难度`);
      const note = sweepNote(base, boss);
      if (!note.open) return void toast(note.small);
      if (tidyFirst()) return;
      const most = Math.min(SWEEP.most, Math.floor(api.energy() / SWEEP.energy));
      if (most < 1) return void toast(api.shortEnergy(SWEEP.energy));
      return { boss, note, most };
    }
    function sweepPickerReady() {
      const state = api.state();
      const entries = BOSSES.map(base => ({
        base,
        open: sweepGrades(base),
        lockText: base.grades.some(b => sweepOpen(state, b)) ? _t('本周未手打') : _t('未开放')
      }));
      if (!entries.some(e => e.open.length)) {
        const boss = picked(), base = pickedBoss();
        if (!bossOpen(base, boss.grade)) return void toast(_t`先打赢${GRADES[boss.grade - 1].name}难度`);
        return void toast(sweepNote(base, boss).small);
      }
      if (tidyFirst()) return;
      const most = Math.min(SWEEP.most, Math.floor(api.energy() / SWEEP.energy));
      if (most < 1) return void toast(api.shortEnergy(SWEEP.energy));
      return { entries, most };
    }
    // What a quick win gives up against a fight by hand, per energy. Every number comes from SWEEP and BOSS_ENERGY; the words are what the code does:
    // materials and gold are those of SWEEP.energy / BOSS_ENERGY fights; experience is that of one fight (sweepPay); gear rolls each slot at SWEEP.gearChance with SWEEP.gearDownChance to drop one tier (sweepGear);
    // the rating is the best one ever won by hand (sweepNote), a fight by hand pays its own;
    // api.rare, bestTimes / bestGrades / gradeTimes, RIFT_HONORS.bossWon and the daily task win_fight only happen in the fight by hand. Static: it does not change with the number.
    function sweepVs() {
      const pct = x => Math.round(x * 100) + '%', fights = SWEEP.energy / BOSS_ENERGY, coin = n => `<i class="coin energy"></i>${n}`;
      const full = pct(fights * BOSS_ENERGY / SWEEP.energy), xp = pct(BOSS_ENERGY / SWEEP.energy);
      const gearPct = pct(fights * BOSS_ENERGY / SWEEP.energy * SWEEP.gearChance), downPct = pct(SWEEP.gearDownChance);
      const rows = [
        [_t('一次花的能源'), coin(BOSS_ENERGY), coin(SWEEP.energy), 1],
        [_t('评级'), _t('这一场的'), _t('历来最高'), 0],
        [null, _t('每点能源得到')],
        [_t('素材、金币'), '100%', full, full === '100%' ? 0 : 1],
        [_t('装备数量'), '100%', gearPct, 1],
        [_t('装备品质'), _t('按最高评级'), _t`${downPct} 降一档`, 1],
        [_t('经验'), '100%', xp, 1],
        [_t('奇珍'), _t('有机会'), _t('没有'), 1],
        [_t('成绩、排行、勋章、每日任务'), _t('计入'), _t('不计'), 1]
      ];
      return `<table class="sweep-vs"><thead><tr><th scope="col"></th><th scope="col">${_t('亲手打')}</th><th scope="col">${_t('速战')}</th></tr></thead><tbody>`
        + rows.map(([name, hand, quick, worse]) => name === null ? `<tr class="vs-sub"><th colspan="3" scope="colgroup">${hand}</th></tr>`
          : `<tr><th scope="row">${name}</th><td>${hand}</td><td${worse ? ' class="less"' : ''}>${quick}</td></tr>`).join('') + '</tbody></table>';
    }
    // Multi-boss quick-win picker: pick which bosses, which unlocked grade per boss, and how many runs for each in one screen.
    function sweepPick() {
      if (!direct || fighting || card) return;
      const ready = sweepPickerReady();
      if (!ready) return;
      const { entries, most } = ready, lv = api.state().exploreLv;
      const curBase = pickedBoss(), curBoss = picked();
      let seeded = false;
      const rows = entries.map(e => {
        if (!e.open.length) return { base: e.base, open: [], lockText: e.lockText, pickIdx: 0, runs: 0 };
        let pickIdx = e.open.length - 1, runs = 0;
        if (e.base.key === curBase.key) {
          const idx = e.open.findIndex(x => x.boss.grade === curBoss.grade);
          if (idx >= 0) { pickIdx = idx; runs = 1; seeded = true; }
        }
        return { base: e.base, open: e.open, lockText: e.lockText, pickIdx, runs };
      });
      if (!seeded) {
        const first = rows.find(r => r.open.length > 0);
        if (first) first.runs = 1;
      }
      const vs = sweepVs();
      const totalRuns = () => rows.reduce((n, r) => n + r.runs, 0);
      const activeRows = () => rows.filter(r => r.open.length && r.runs > 0);
      const selectedPlan = () => activeRows().map(r => {
        const pick = r.open[r.pickIdx];
        return { boss: pick.boss, rating: pick.note.rating, runs: r.runs };
      });
      const summaryText = () => {
        const runs = totalRuns(), active = activeRows();
        if (!runs) return _t('请先选择要速战的首领和次数');
        const fights = runs * SWEEP.energy / BOSS_ENERGY;
        const gear = active.reduce((n, r) => {
          const pick = r.open[r.pickIdx];
          return n + sweepPay(lv, pick.boss, pick.note.rating, r.runs).gear;
        }, 0);
        const gearPct = Math.round(SWEEP.gearChance * 100);
        return _t`共 ${runs} 次（${active.length} 位首领）· ${fights} 场素材和金币、${runs} 场经验`
          + (gear > 0 ? _t`、装备最多 ${gear} 件（${gearPct}%/件）` : '');
      };
      show({
        settle: true, sweep: true, title: _t('批量速战'),
        get text() {
          const runs = totalRuns(), leftEnergy = api.energy() - runs * SWEEP.energy;
          const rowsHtml = rows.map((r, i) => {
            if (!r.open.length) {
              return `<div class="sweep-boss locked" data-idx="${i}">`
                + `<span class="sweep-ico">${api.icon(r.base.icon)}</span>`
                + `<div class="sweep-info"><div class="sweep-head"><b>${r.base.name}</b><span class="sweep-kind">${r.base.kind}</span></div>`
                + `<span class="sweep-lock-txt">🔒 ${r.lockText}</span></div></div>`;
            }
            const pick = r.open[r.pickIdx], b = pick.boss, swap = r.open.length > 1;
            return `<div class="sweep-boss${r.runs ? ' active' : ''}" id="sweepRow${i}" data-idx="${i}">`
              + `<span class="sweep-ico">${api.icon(r.base.icon)}</span>`
              + `<div class="sweep-info"><div class="sweep-head"><b>${r.base.name}</b><span class="sweep-kind">${r.base.kind}</span></div>`
              + `<button type="button" class="sweep-grade-btn${swap ? '' : ' fixed'}" id="sweepGrade${i}" style="--gc:${b.gradeColor}"${swap ? ` aria-label="${_t`切换 ${r.base.name} 难度`}"` : ' disabled'}>`
              + `<i class="dot"></i><span class="sg-txt" id="sweepGradeTxt${i}">${b.gradeName} · ${pick.note.rating}</span>${swap ? '<span class="sg-swap" aria-hidden="true">⇄</span>' : ''}</button></div>`
              + `<div class="sweep-ctrl"><button type="button" class="sweep-step" id="sweepLess${i}" aria-label="${_t`${r.base.name} 少一次`}"${r.runs <= 0 ? ' disabled' : ''}>−</button>`
              + `<span class="sweep-cnt" id="sweepCnt${i}" aria-live="polite">${r.runs}</span>`
              + `<button type="button" class="sweep-step" id="sweepMore${i}" aria-label="${_t`${r.base.name} 多一次`}"${runs >= most ? ' disabled' : ''}>+</button></div></div>`;
          }).join('');
          return `<div class="sweep-pick">`
            + `<div class="sweep-bar"><div class="sweep-budget"><span id="sweepLeft"><i class="coin energy"></i>${_t`剩余能源 ${leftEnergy}`}</span><small id="sweepTotal">${_t`已选 ${runs} / ${most} 次`}</small></div>`
            + `<div class="sweep-quick"><button type="button" class="sweep-mini" id="sweepAllPlus"${runs >= most ? ' disabled' : ''}>${_t('全部 +1')}</button>`
            + `<button type="button" class="sweep-mini" id="sweepClear"${runs <= 0 ? ' disabled' : ''}>${_t('清空')}</button></div></div>`
            + `<div class="sweep-list">${rowsHtml}</div>`
            + `<div id="sweepAuto">${autoHtml()}</div>`
            + `<div class="sweep-sum" id="sweepSum">${summaryText()}</div>`
            + `<details class="sweep-vs-fold"><summary>${_t('速战与亲手打的区别')}</summary>${vs}</details>`
            + `</div>`;
        },
        get keys() {
          const runs = totalRuns();
          return [[_t('开始速战') + sweepPill(runs), () => {
            if (Date.now() - sweptAt < 400 || totalRuns() < 1) return;
            const plan = selectedPlan();
            close();
            sweepBatch(plan);
          }], [_t('取消'), close]];
        },
        wire() {
          const syncUI = () => {
            const runs = totalRuns(), leftEnergy = api.energy() - runs * SWEEP.energy;
            $('sweepLeft').innerHTML = `<i class="coin energy"></i>${_t`剩余能源 ${leftEnergy}`}`;
            $('sweepTotal').textContent = _t`已选 ${runs} / ${most} 次`;
            $('sweepSum').textContent = summaryText();
            $('sweepAllPlus').disabled = runs >= most;
            $('sweepClear').disabled = runs <= 0;
            rows.forEach((r, i) => {
              if (!r.open.length) return;
              const pick = r.open[r.pickIdx], b = pick.boss;
              $('sweepCnt' + i).textContent = String(r.runs);
              $('sweepLess' + i).disabled = r.runs <= 0;
              $('sweepMore' + i).disabled = runs >= most;
              const rowEl = $('sweepRow' + i);
              if (rowEl) rowEl.classList?.toggle('active', r.runs > 0);
              const gBtn = $('sweepGrade' + i), gTxt = $('sweepGradeTxt' + i);
              if (gBtn) gBtn.style?.setProperty?.('--gc', b.gradeColor);
              if (gTxt) gTxt.textContent = `${b.gradeName} · ${pick.note.rating}`;
            });
            const goBtn = $('advKey0');
            if (goBtn) {
              goBtn.disabled = runs <= 0;
              const pill = goBtn.querySelector('em');
              if (pill) pill.outerHTML = sweepPill(runs);
            }
          };
          rows.forEach((r, i) => {
            if (!r.open.length) return;
            $('sweepLess' + i).onclick = () => { if (r.runs > 0) { r.runs--; syncUI(); } };
            $('sweepMore' + i).onclick = () => { if (totalRuns() < most) { r.runs++; syncUI(); } };
            if (r.open.length > 1) {
              $('sweepGrade' + i).onclick = () => { r.pickIdx = (r.pickIdx + 1) % r.open.length; syncUI(); };
            }
          });
          const wirePick = () => wireAuto($('advCard'), () => { $('sweepAuto').innerHTML = autoHtml(); wirePick(); });
          wirePick();
          $('sweepAllPlus').onclick = () => {
            let left = most - totalRuns();
            for (const r of rows) {
              if (left <= 0) break;
              if (r.open.length) { r.runs++; left--; }
            }
            syncUI();
          };
          $('sweepClear').onclick = () => { rows.forEach(r => { r.runs = 0; }); syncUI(); };
          syncUI();
        }
      });
    }
    // Pays one or more bosses' quick wins at once in a single atomic save.
    function sweepBatch(plan) {
      if (!direct || fighting || card || Date.now() - sweptAt < 400) return;
      const state = api.state(), lv = state.exploreLv;
      const valid = [];
      for (const item of plan || []) {
        const base = BOSSES.find(b => b.key === item?.boss?.key), boss = base?.grades[item?.boss?.grade];
        const runs = Math.floor(item?.runs || 0);
        if (!base || !boss || runs < 1) continue;
        if (!bossOpen(base, boss.grade)) return void toast(_t`先打赢${GRADES[boss.grade - 1].name}难度`);
        const note = sweepNote(base, boss);
        if (!note.open) return void toast(note.small);
        valid.push({ boss, rating: note.rating, runs });
      }
      if (!valid.length) return;
      if (tidyFirst()) return;
      const totalRuns = valid.reduce((n, x) => n + x.runs, 0);
      if (totalRuns > SWEEP.most) return;      // the picker never asks for more; a cut here would pay for runs that cost nothing
      if (api.energy() < totalRuns * SWEEP.energy) return void toast(api.shortEnergy(totalRuns * SWEEP.energy));
      sweptAt = Date.now();
      api.spendEnergy(totalRuns * SWEEP.energy);
      const trip = adv(), allDrops = [], batches = [];
      let totalGold = 0, totalBattle = 0, totalExplore = 0;
      for (const item of valid) {
        const pay = sweepPay(lv, item.boss, item.rating, item.runs);
        allDrops.push(...sweepGear(item.boss, item.rating, pay.gear));
        totalGold += pay.gold;
        totalBattle += pay.battle;
        totalExplore += pay.explore;
        batches.push({
          ids: Array.from({ length: pay.count }, (_, i) => roll(item.boss.loot, i < pay.own ? [item.boss.cat] : EXTRA, i < pay.own)),
          times: item.boss.yield
        });
      }
      const auto = splitAuto(allDrops, trip.sweepAuto);
      const late = putGear(auto.kept);
      const [found, lines] = paidHome(() => [takeBatch(batches), payOut(trip, totalGold, totalBattle, totalExplore)]);
      storeParts(auto.parts);
      api.save();
      const gearHtml = gearBoxes(auto.kept, waitNote(late)) + autoNote(auto);
      cue('loot');
      const header = valid.length === 1
        ? gradeTag(valid[0].boss) + `<div class="rating-badge grade-${valid[0].rating}">${_t`最高评级 ${valid[0].rating} · 速战 ${valid[0].runs} 次`}</div>`
        : `<div class="sweep-done-list">${valid.map(x => `<span class="sweep-done-chip" style="--gc:${x.boss.gradeColor}">${x.boss.name} · ${x.boss.gradeName} · ${x.rating} ×${x.runs}</span>`).join('')}</div>`;
      const again = late ? [toTidy()] : api.energy() >= totalRuns * SWEEP.energy ? [[_t('再速战') + sweepPill(totalRuns), () => { if (Date.now() - sweptAt < 400) return; close(); sweepBatch(valid); }]] : [];
      show({ settle: true, title: _t('速战完成'), keys: [...again, [_t('完成'), close]],
        text: header + gearHtml + found + lines + '<br>' + _t('战利品已存入仓库') });
    }
    // Pays runs quick wins at once. Everything is changed in memory first and saved in one go at the end, so a phone killed at any moment holds
    // either none of it or all of it.
    function sweep(runs = 1) {
      if (!direct || fighting || card || Date.now() - sweptAt < 400) return;   // a double tap pays once, the second one does nothing at all
      const ready = sweepReady();
      if (!ready) return;
      const n = Math.max(1, Math.min(Math.floor(runs) || 1, ready.most));
      sweepBatch([{ boss: ready.boss, rating: ready.note.rating, runs: n }]);
    }
    $('raidGo').onclick = () => challenge(false);
    $('raidTry').onclick = () => challenge(true);
    $('raidSweep').onclick = sweepPick;
    $('expedition').onclick = () => {
      if (!direct || fighting || card) return;
      if (adv().route) return startRuinRoute();
      if (api.openCruise) return api.openCruise();
      startRuinRoute();
    };
    function paintInfo() {
      if (direct) return missionInfo();
      const a = adv(), sta = Math.floor(stamina());
      $('advInfo').innerHTML = _t`<span class="sta ${sta < RULES.cost.fight ? 'low' : ''}" style="--sta:${sta}%">体力 ${sta}</span><span>${atHome() ? _t('在店门口') : atCamp() ? _t('在营地休息') : w.land(a.x, a.y).name + ' · Lv.' + w.level(a.x, a.y) + _t(' · 离店 ') + Math.round(Math.hypot(a.x, a.y)) + _t(' 格')}</span>` + (lootCount() || a.gold ? _t`<span>收获 ${lootCount()}</span>` : '') + (a.bento.length ? _t`<span>便当 ${a.bento.length}</span>` : '');
      $('btnGoHome').hidden = true;
    }
    function paint() {
      paintInfo();
      $('advCard').hidden = !card;
      $('advCard').classList.toggle('win-card', card?.outcome === 'win');
      $('advCard').classList.toggle('lose-card', card?.outcome === 'lose');
      const settled = !!(card?.settle || card?.outcome);
      $('advCard').classList.toggle('settle', settled);
      $('advCard').classList.toggle('sweep-card', !!card?.sweep);
      $('advCard').classList.toggle('event-card-end', !!card?.event);
      if (card) {
        const banner = card.outcome === 'win' ? `<div class="outcome-banner win">${_t('🏆 战斗胜利')}</div>` : card.outcome === 'lose' ? `<div class="outcome-banner lose">${_t('💀 战斗失利')}</div>` : card.banner || '';
        // The excuse on the lips (fun.js, honors.fun.say) is said on the card of a lost fight, in a speech bubble next to the player's face. Never on a win, nor on a run of the ordinary weekly event.
        const st = (card.outcome === 'lose' || card.excuse) && api.state?.(), line = st && global.RIFT_FUN?.saying(st);
        const say = line ? `<div class="excuse-say"><span class="excuse-face">${global.RIFT_HONORS.face(st.bossSprite, global.RIFT_HONORS.of(st).frame, 40)}</span><span class="excuse-bubble">“${line}”</span></div>` : '';
        const text = `<div class="adv-text">${card.text}</div>`;   // a div, because loot lines hold blocks of their own
        const keys = `<div class="exp-actions">${card.keys.map(([name], i) => `<button class="pill-btn ${i ? '' : 'amber'}" id="advKey${i}">${name}</button>`).join('')}</div>`;
        $('advCard').innerHTML = `${banner}${say}${card.icon ? `<div class="adv-pic">${card.icon}</div>` : ''}<b>${card.title}</b>${text}${keys}`;
        card.keys.forEach(([, go], i) => { $('advKey' + i).onclick = go; });
        api.paintPages?.();
        card.wire?.();                                 // after the keys are wired: a card may hold keys of its own
        if (settled && !card.calm) api.guardKeys?.(card.keys.map((_, i) => $('advKey' + i)));
      }
      api.hud();
    }
    const canSwitch = () => !busyNow();
    function setTrigger(i, on) {
      if (!canSwitch() || !(i >= 0 && i < slots()) || !TRIGGERS[on]) return false;
      adv().skills[i].on = on; api.note?.('trigger'); api.save(); return true;
    }
    // Puts a learned skill into a slot, out of the one it was in; a second time takes it out.
    function putSkill(i, id) {
      if (!canSwitch() || !(i >= 0 && i < slots()) || !owns(id)) return false;
      const here = adv().skills[i].ids.includes(id);
      for (const k of adv().skills) k.ids = k.ids.filter(x => x !== id);
      if (!here) adv().skills[i].ids.push(id);
      api.save(); return true;
    }
    // ---- skill presets: every slot with its trigger and skills. Skills that cannot be used now (not learned, slot still closed)
    // stay in the preset and in the slots, and work again as soon as they can.
    let setPick = 0;   // the skill preset tapped last
    const skillPresets = () => adv().skillPresets;
    const freeNo = list => { let n = 1; while (list.some(p => p.no === n)) n++; return n; };
    const usable = list => list.map((k, i) => ({ on: k.on, ids: i < slots() ? k.ids.filter(owns) : [] }));
    const skillCount = list => list.reduce((n, k) => n + k.ids.length, 0);
    const slotKey = list => list.map(k => k.ids.length ? k.on + ':' + [...k.ids].sort() : '').join('|');   // the trigger of an empty slot does not matter
    const sameSkills = p => slotKey(p.skills) === slotKey(adv().skills) || (skillCount(usable(p.skills)) > 0 && slotKey(usable(p.skills)) === slotKey(usable(adv().skills)));
    const skillPresetNow = () => skillPresets().find(p => p.no === setPick && sameSkills(p)) || skillPresets().find(sameSkills);
    function saveSkillPreset(name) {
      const skills = usable(adv().skills);
      if (!canSwitch() || skillPresets().length >= PRESETS || !skillCount(skills) || skillPresetNow()) return false;
      setPick = freeNo(skillPresets()); skillPresets().push({ ...named(name), no: setPick, skills }); api.save(); cue('make');
      return true;
    }
    function loadSkillPreset(no) {
      const p = skillPresets().find(x => x.no === no);
      if (!p || !canSwitch()) return null;
      adv().skills = p.skills.map(k => ({ on: k.on, ids: [...k.ids] })); setPick = no; slotPick = -1; api.save();
      return { idle: skillCount(p.skills) - skillCount(usable(p.skills)) };
    }
    function dropSkillPreset(no) {
      const i = skillPresets().findIndex(p => p.no === no);
      if (i < 0) return false;
      skillPresets().splice(i, 1); api.save(); return true;
    }
    // ---- the pages of skills and gear. Pictures come from art/kit.webp (D.kitPic); a thing without one keeps its sign.
    const pic = (id, sign = '') => D.kitPic(id) || `<span class="kit-sign" aria-hidden="true">${sign}</span>`;
    const skillPic = id => pic(id, skillIco(id)), gearPic = it => pic(it.baseId || it.id, it.ico);
    const times2 = n => '×' + Number(n.toFixed(2));
    const statText = (k, n) => ['arc', 'crit', 'comboDmg', 'multi'].includes(k) ? Math.round(n * 100) + '%' : String(D.tenth(n));
    const STAT_PIC = { dmg: 's_dmg', arc: 's_arc', crit: 's_crit', guard: 's_guard', lives: 's_lives', comboDmg: 's_combo', petDmg: 's_pet', multi: 's_multi' };
    const STAT_SIGN = { dmg: '⚔️', arc: '🎯', crit: '💥', guard: '🛡️', lives: '❤️', comboDmg: '🔥', petDmg: '🐾', multi: '🎴' };
    const statTiles = (stats, { compact = false } = {}) => `<div class="stat-tiles${compact ? ' compact' : ''}">${Object.entries(STAT_NAMES).map(([k, name]) => {
      const cap = D.STAT_CAPS?.[k], atCap = cap !== undefined && stats[k] >= cap - 1e-9;
      return `<div class="stat-tile ${stats[k] ? '' : 'none'} ${atCap ? 'at-cap' : ''}">${pic(STAT_PIC[k], STAT_SIGN[k])}<b>${stats[k] ? '+' + statText(k, stats[k]) : '0'}</b>${cap !== undefined ? `<em class="stat-cap">${atCap ? _t('已满') : _t`上限 ${statText(k, cap)}`}</em>` : ''}<small>${name}</small></div>`;
    }).join('')}</div>`;
    const bonusStrip = stats => `<div class="bonus-strip-grid">${Object.entries(STAT_NAMES).map(([k, name]) => {
      const cap = D.STAT_CAPS?.[k], atCap = cap !== undefined && stats[k] >= cap - 1e-9, val = stats[k] ? '+' + statText(k, stats[k]) : '0';
      return `<span class="bonus-pill ${stats[k] ? '' : 'none'} ${atCap ? 'at-cap' : ''}" aria-label="${name} ${val}${atCap ? ' ' + _t('已满') : ''}">${pic(STAT_PIC[k], STAT_SIGN[k])}<b>${val}</b></span>`;
    }).join('')}</div>`;
    const statChips = it => { const s = it.id === 'star_pan' ? panStats() : it; return `<div class="stat-chips">${Object.keys(STAT_NAMES).filter(k => s[k]).map(k => `<span>${pic(STAT_PIC[k], STAT_SIGN[k])}${STAT_NAMES[k]} +${statText(k, s[k])}</span>`).join('')}</div>`; };
    // What changes when a piece goes on, better and worse apart.
    const diffChips = id => {
      const it = findEquipDef(id), a = adv(), of = eq => D.calcEquipStats(eq, api.gear?.() || {}, rolledBag().concat(waiting()), activePan());
      if (!it) return `<div class="stat-chips diff"><span>${_t('和身上的一样')}</span></div>`;
      const now = of(a.equip), then = of({ ...a.equip, [it.slot]: id });
      const list = Object.keys(now).map(k => [k, Math.round((then[k] - now[k]) * 100) / 100]).filter(([, n]) => n);
      return `<div class="stat-chips diff">${list.map(([k, n]) => {
        const hitCap = n > 0 && D.STAT_CAPS?.[k] !== undefined && then[k] >= D.STAT_CAPS[k] - 1e-9;
        return `<span class="${n > 0 ? 'up' : 'down'}${hitCap ? ' cap-hit' : ''}">${n > 0 ? '▲' : '▼'} ${STAT_NAMES[k]} ${n > 0 ? '+' : '−'}${statText(k, Math.abs(n))}${hitCap ? _t('（已满）') : ''}</span>`;
      }).join('') || `<span>${_t('和身上的一样')}</span>`}</div>`;
    };
    // Saved sets, for skills and for gear: a number each, one more tile to save what is on now.
    const askName = p => ask().text({ title: _t('预设名称'), text: _t('最多 12 个字，留空用编号。'), value: p?.name || '', max: 12, yes: _t('记录') });
    const labelName = p => presetName(p.name).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    function bindRename(p, again, id) {
      const button = $(id);
      if (p && button) button.onclick = async () => { const name = await askName(p); again(() => {
        if (name === null) return;
        if (presetName(name)) p.name = presetName(name);
        else delete p.name;
        api.save();
      })(); };
    }
    const setsHtml = ({ title, sets, attr, saveId, saveOff, full, drop }) => `<div class="sets"><div class="sets-head"><h3 class="trip-head">${title}</h3>${drop}</div>
      <div class="sets-row">${sets.map(p => `<button class="set-tile ${p.now ? 'on' : ''}" ${attr}="${p.no}" aria-label="${_t`预设 ${p.no}`} ${labelName(p)}" aria-pressed="${p.now}" ${p.off || ''}><b>${p.no}</b>${p.name ? `<span class="set-name">${labelName(p)}</span>` : ''}<small>${p.count}</small></button>`).join('')}<button class="set-tile save" id="${saveId}" ${saveOff ? 'disabled' : ''}>${full ? _t`预设已满 ${PRESETS} 个` : _t('＋ 记录')}</button></div></div>`;
    const levelHead = lv => `<div class="war-head"><div class="war-lv"><small>${_t('战斗')}</small><b>Lv.${lv.lv}</b></div>
      <div class="war-xp"><div><span>${_t('战斗经验')}</span><span>${lv.cur}/${lv.need}</span></div><div class="xp-bar-track"><div class="xp-bar-fill" style="width:${Math.min(100, Math.round(lv.cur * 100 / lv.need))}%"></div></div><small>${_t`每升 1 级得 ${TREE_RULES.levelPoints} 技能点`}</small></div>
      <div class="war-pts">${pic('point', '⭐')}<b>${pointsLeft(adv())}</b><small>${_t('技能点')}</small></div></div>`;
    function skillPresetHtml() {
      const list = skillPresets(), now = skillPresetNow(), full = list.length >= PRESETS, off = canSwitch() ? '' : 'disabled';
      const count = p => { const all = skillCount(p.skills), can = skillCount(usable(p.skills)); return can < all ? _t`${can}/${all} 招` : _t`${all} 招`; };
      return setsHtml({ title: _t('技能预设'), attr: 'data-skillset', saveId: 'btnSaveSkills', full: full && !now, saveOff: off || now || full || !carried().length,
        sets: list.map(p => ({ name: p.name, no: p.no, now: p === now, count: count(p), off })), drop: now ? `<button class="text-key" id="btnRenameSkills">${_t('预设改名')}</button><button class="text-key danger" id="btnDropSkills">${_t`删除预设 ${now.no}`}</button>` : '' });
    }
    const skillIco = u => D.UTENSILS.find(n => n.id === u)?.ico || SKILLS[u]?.ico || '⚡';
    let slotPick = -1, trigPick = -1;                                        // the slot whose skill list, or trigger list, is open
    const slotShow = {};                                                     // per slot, the skill whose numbers are shown
    const pct = n => (n >= 10 || n === Math.round(n) ? Math.round(n) : n.toFixed(1)) + '%';
    const trigSign = { combo3: '👊', combo5: '👊', sharp2: '🎯', sharp3: '🎯', alt3: '↔️', crit2: '💥', charge100: '🔋', side4: '🧭', react1: '⚗️', miss1: '💔', low3: '🩹', start1: '🔔' };
    const rate = v => v.every ? _t`平均按 ${v.every} 次发动 1 次` : '';
    // A text with its damage: the share of the attack, then what that is with the attack of now.
    const withDamage = text => text.replace(/ ?\[(\d+)\]/g, '<em class="dealt">≈$1</em>');
    const skillText = (id, on, rank) => withDamage(SKILLS[id].text(skillInfo(id, on, rank).power, might(), rankPower(rank)));
    // What the next level makes of a skill on this trigger (none: the bare skill): its text with every number that grows marked (on a trigger: from → to, as the page shows no line of now for it), and whether any does.
    // Counts are whole, so a level can leave a number as it is: then the page says so instead of showing the same line twice.
    function nextText(id, on, rank) {
      const cut = /(\d+(?:\.\d+)?)/, was = skillText(id, on, rank).split(cut); let grows = false;
      const html = skillText(id, on, rank + 1).split(cut).map((part, i) => i % 2 && part !== was[i] ? (grows = true, `<b class="grown">${on ? was[i] + '→' : ''}${part}</b>`) : part).join('');
      return { html, grows };
    }
    // The reactions whose damage goes by the level of the skill that sets them off (REACTIONS: the ones that use p).
    const LEVELLED = { heat: ['heat+oil'], oil: ['heat+oil', 'oil+shock'], shock: ['oil+shock'] };
    // The share of the attack a skill has before level and trigger, also for one that strikes later or by chance (skillInfo counts only what is sure).
    // 0 when its damage does not grow with them.
    const baseShare = id => { const at = p => Number(SKILLS[id].text(p, 1).match(/(\d+)%[^\d[]*\[/)?.[1] || 0), n = at(1); return n && Math.abs(at(2) - 2 * n) < 2 ? n : 0; };
    // The numbers behind a skill in its slot: attack, skill, level and trigger are multiplied.
    function skillFacts(i, id, share, off) {
      const x = skillInfo(id, adv().skills[i].on), base = baseShare(id);
      return `<div class="slot-facts"><div class="slot-facts-head"><b>${SKILLS[id].name} Lv.${rankOf(id)}</b><button class="text-key" data-put="${i}:${id}" ${off}>${_t('取下')}</button></div>
        <p>${tasteOf(id) ? tasteOf(id) + ' · ' : ''}${skillText(id, adv().skills[i].on)}</p>
        <div class="slot-mults">${base ? `<span>${_t('技能倍率')}<b>${base}%</b></span>` : ''}<span>${_t('技能等级')}<b>${times2(x.rank)}</b></span><span class="key">${_t('触发倍率')}<b>${times2(x.trigger)}</b></span><span>${_t('攻击力')}<b>${x.attack}</b></span></div>
        <small>${_t`触发时有 ${share} 机会抽到它`}</small></div>`;
    }
    function skillRows() {
      const off = canSwitch() ? '' : 'disabled', open = slots(), known = Object.keys(TREE).filter(owns), at = id => adv().skills.findIndex((k, j) => j < open && k.ids.includes(id));
      return adv().skills.map((k, i) => {
        if (i >= open) return `<div class="skill-slot locked" id="slot-${i}">${pic('lock', '🔒')}<div><b class="slot-no">${_t`第 ${i + 1} 格`}</b><span>${_t`战斗 Lv.${1 + i * SLOT_RULES.levels} 开放`}</span></div></div>`;
        const ids = k.ids.filter(owns), on = TRIGGERS[k.on], share = pct(100 / ids.length), show = ids.includes(slotShow[i]) ? slotShow[i] : ids[0];
        const triggers = trigPick !== i ? '' : `<div class="trig-list" role="listbox" aria-label="${_t('触发')}">${Object.entries(TRIGGERS).sort((p, q) => p[1].power - q[1].power).map(([t, v]) => `<button class="trig ${t === k.on ? 'on' : ''}" role="option" aria-selected="${t === k.on}" data-on="${i}:${t}" ${off}>${pic('t_' + t, trigSign[t])}<span><b>${v.name}</b><small>${rate(v)}</small></span><em class="mult">${times2(v.power)}</em></button>`).join('')}</div>`;
        const tiles = ids.map(id => `<button class="slot-tile ${id === show && slotPick !== i ? 'pick' : ''}" data-show="${i}:${id}" aria-pressed="${id === show}">${skillPic(id)}<b>${SKILLS[id].name}</b></button>`).join('');
        const list = slotPick !== i ? '' : `<div class="slot-list">${known.map(id => { const w = at(id); return `<button class="slot-tile ${w === i ? 'on' : ''}" data-put="${i}:${id}" aria-pressed="${w === i}" ${off}>${skillPic(id)}<b>${SKILLS[id].name}</b>${w >= 0 ? `<small>${w === i ? '✓' : _t`第 ${w + 1} 格`}</small>` : ''}</button>`; }).join('')}</div>`;
        return `<div class="skill-slot" id="slot-${i}">
          <button class="slot-trigger" data-trigger="${i}" aria-expanded="${trigPick === i}" ${off}>${pic('t_' + k.on, trigSign[k.on])}<span><small class="slot-no">${_t`第 ${i + 1} 格`}</small><b>${on.name}</b><small>${rate(on)}</small></span><em class="mult"><small>${_t('倍率')}</small>${times2(on.power)}</em><i class="fold">▾</i></button>${triggers}
          <div class="slot-body">${slotPick === i ? list : tiles ? `<div class="slot-tiles">${tiles}</div>${skillFacts(i, show, share, off)}` : `<p class="exp-note">${_t('这一格还没有技能。')}</p>`}
          <button class="pill-btn slot-add ${slotPick === i || !ids.length ? 'amber' : ''}" data-slotpick="${i}">${slotPick === i ? _t('选好了') : ids.length ? _t('增减技能') : _t('选技能')}</button></div></div>`;
      }).join('');
    }
    const tasteOf = id => { const el = SKILLS[id].el; return typeof el === 'function' ? _t('🎲 随机属性') : el ? _t`${D.kitPic(el) || ELEMENTS[el].ico} 留下「${ELEMENTS[el].name}」` : ''; };
    const tasteTag = el => `<i class="taste taste-${typeof el === 'function' ? 'any' : el}">${typeof el === 'function' ? '🎲' : pic(el, ELEMENTS[el].ico)}</i>`;
    // Every reaction, with the ones the carried skills can set off marked.
    function reactHtml() {
      const els = carried().map(id => SKILLS[id].el), any = els.filter(el => typeof el === 'function').length, has = new Set(els.filter(el => typeof el === 'string'));
      const ready = key => key.split('+').filter(el => !has.has(el)).length <= any;
      return `<h3 class="trip-head">${_t('属性反应')}</h3><p class="exp-note">${_t('带属性的技能会在敌人身上留下属性。再打上另一种属性，两种一起用掉，引发反应。亮起的是现在这套技能能引发的。')}</p>
        <div class="react-list">${Object.entries(REACTIONS).map(([key, r]) => `<div class="react-row ${ready(key) ? 'on' : ''}"><div class="react-mix">${key.split('+').map(el => `<span>${tasteTag(el)}<small>${ELEMENTS[el].name}</small></span>`).join('<em>+</em>')}</div><b>${r.name}</b><p>${withDamage(r.text(might()))}</p></div>`).join('')}</div>`;
    }
    // The next level: the bare skill, the slots it sits in with their triggers, and the reactions it sets off.
    function treeNext(id) {
      const react = typeof SKILLS[id].el === 'string' && LEVELLED[SKILLS[id].el];
      const r = rankOf(id), next = (tag, on) => { const x = nextText(id, on, r); return `<div class="tree-line next"><em>${tag}</em><span>${x.grows ? x.html : react ? _t('技能本身和现在一样') : _t('和现在一样，这一级没有提升')}</span></div>`; };
      const used = adv().skills.slice(0, slots()).map((k, i) => k.ids.includes(id) && TRIGGERS[k.on].power !== 1 ? next(_t`第 ${i + 1} 格 ${times2(TRIGGERS[k.on].power)}`, k.on) : '').join('');
      return next(`Lv.${r + 1}`, null) + used + (react ? `<div class="tree-line next"><em>${_t('反应伤害')}</em><span>${react.map(k => REACTIONS[k].name).join(' / ')} ${times2(rankPower(r))} → <b class="grown">${times2(rankPower(r + 1))}</b></span></div>` : '');
    }
    let treePick = null, treeCol = 0;   // the tapped skill (none: no panel) and, apart from it, the branch on show
    const forgetTree = () => { treePick = null; };   // the window opens again: no skill tapped
    function treeHtml() {
      const a = adv(), id = treePick, n = { col: treeCol };
      const pips = r => `<span class="tree-pips" aria-label="Lv.${r}">${Array.from({ length: TREE_RULES.maxRank }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('')}</span>`;
      const node = id => {
        const { row, lane = 0, from } = TREE[id], r = rankOf(id), look = r ? 'learned' : blocked(id) ? 'locked' : 'open', el = SKILLS[id].el;
        const line = row > 2 ? ` has-from ${rankOf(from) ? 'linked' : ''}` : '';   // the line up to the skill above it; the first fork belongs to the whole tree
        return `<button class="tree-node ${look}${line} ${id === treePick ? 'pick' : ''}" data-node="${id}" aria-pressed="${id === treePick}" style="grid-row:${row};grid-column:${row === 1 ? '1 / 3' : lane + 1}"><span class="tree-face">${skillPic(id)}${el ? tasteTag(el) : ''}</span><span class="tree-name"><b>${SKILLS[id].name}</b>${pips(r)}</span></button>`;
      };
      const tabs = BRANCHES.map((name, c) => { const list = Object.keys(TREE).filter(k => TREE[k].col === c); return `<button class="subtab-btn ${c === n.col ? 'active' : ''}" data-branch="${c}">${skillPic(list[0])}<span>${name}<small>${list.filter(rankOf).length}/${list.length}</small></span></button>`; }).join('');
      const nodes = Object.keys(TREE).filter(k => TREE[k].col === n.col).map(node).join('');
      const detail = () => {
        const n = TREE[id], r = rankOf(id), why = blocked(id), taste = tasteOf(id), more = r < TREE_RULES.maxRank, line = (tag, rank, on) => `<div class="tree-line ${on ? 'next' : ''}"><em>${tag}</em><span>${skillText(id, null, rank)}</span></div>`;
        return `<div class="war-foot tree-detail"><div class="war-foot-head">${skillPic(id)}<div><b>${SKILLS[id].name}</b>${pips(r)}${taste ? `<small>${taste}</small>` : ''}</div>${more ? `<button class="gold-key" id="btnLearn" ${why ? 'disabled' : ''}><b>${r ? _t('升级') : _t('学会')}</b><small>${_t`${n.row} 点`}</small></button>` : `<span class="tree-full">${_t('已满级')}</span>`}</div>
          ${r ? line(_t`现在 Lv.${r}`, r) : ''}${more ? r ? treeNext(id) : line(_t('学会后'), 1, true) : ''}${why && more ? `<div class="tree-why">${why}</div>` : ''}</div>`;
      };
      return `${levelHead(combatLevelInfo(a.bxp || 0))}
        <div class="subtabs tree-tabs">${tabs}</div>
        <div class="skill-tree branch-${n.col} ${rankOf(Object.keys(TREE).find(k => TREE[k].col === n.col && TREE[k].row === 1)) ? 'begun' : ''}" aria-label="${_t('技能树')}">${nodes}</div>
        ${id ? detail() : ''}
        <div class="tree-reset"><span>${_t`重置后退回已用的 ${spentOn(a.tree)} 点，不花钱，技能要重新学。`}</span><button class="pill-btn danger" id="btnResetTree" ${spentOn(a.tree) && !fighting ? '' : 'disabled'}>${_t('重置')}</button></div>`;
    }
    // ---- equipment
    const gearBag = () => adv().gearInv;
    const STAT_NAMES = { dmg: _t('攻击力'), arc: _t('判定范围'), crit: _t('暴击'), guard: _t('护盾'), lives: _t('生命'), comboDmg: _t('连击加成'), petDmg: _t('伴物攻击力'), multi: _t('全部触发') };
    const statLine = it => Object.keys(STAT_NAMES).filter(k => it[k]).map(k => STAT_NAMES[k] + ' +' + statText(k, it[k])).join(' · ') || '—';
    // Take `need` units of materials from the warehouse: { itemId: n } exactly, or { cat: n } from the lowest tiers up.
    function vaultTake(need, dry) {
      const v = api.state().vault, plan = {};
      for (const [k, n] of Object.entries(need)) {
        if (D.ITEMS[k]) { if ((v[k] || 0) < n) return null; plan[k] = (plan[k] || 0) + n; continue; }
        let left = n;
        for (const id of Object.keys(v).filter(i => D.ITEMS[i]?.cat === k && v[i] > 0).sort((p, q) => D.ITEMS[p].tier - D.ITEMS[q].tier)) {
          const t = Math.min(left, v[id] - (plan[id] || 0)); if (t > 0) { plan[id] = (plan[id] || 0) + t; left -= t; }
          if (!left) break;
        }
        if (left) return null;
      }
      if (!dry) for (const [id, n] of Object.entries(plan)) { v[id] -= n; if (!v[id]) delete v[id]; }
      return plan;
    }
    const rolledBag = () => (Array.isArray(adv().equipBag) ? adv().equipBag : (adv().equipBag = []));
    const findEquipDef = id => !id ? null : (D.EQUIP_ITEMS[id] || rolledBag().find(x => x && x.uid === id) || waiting().find(x => x.uid === id) || null);
    // The store holds GEAR_ROOM pieces, made and random ones alike; what is worn takes no place. Taking a piece off, and the few made pieces that are
    // gifts, may go over it. Random pieces beyond it wait in gearWait: they cannot be worn, and move in by themselves, the oldest first, as soon as there is room.
    const waiting = () => (Array.isArray(adv().gearWait) ? adv().gearWait : (adv().gearWait = []));
    const gearCount = () => { const worn = Object.values(adv().equip || {}); return rolledBag().filter(x => !worn.includes(x.uid)).length + Object.keys(gearBag()).reduce((n, id) => n + (D.EQUIP_ITEMS[id] && !D.EQUIP_ITEMS[id].rare ? gearBag()[id] : 0), 0); };   // an ultra-rare piece takes no place
    function settleGear() {
      const come = waiting().splice(0, Math.max(0, GEAR_ROOM - gearCount()));
      for (const eq of come) { rolledBag().push(eq); markNew(adv(), eq.uid); }
      return come.length;
    }
    function craftEquip(id) {
      const it = D.EQUIP_ITEMS[id], s = api.state();
      if (!it || it.rare || gearCount() >= GEAR_ROOM || s.gold < it.craftCost.gold || !vaultTake(it.craftCost.items, true)) return false;
      vaultTake(it.craftCost.items); s.gold -= it.craftCost.gold; gainGear(adv(), id); api.note?.('craft'); api.save(); cue('make');
      return true;
    }
    const isNew = id => !!adv().newGear?.includes(id);
    // The first tap on a piece takes its 新 tag away for good. True when it had one.
    function seeGear(id) { if (!isNew(id)) return false; adv().newGear = adv().newGear.filter(x => x !== id); api.save(); return true; }
    const newTag = () => `<i class="new-tag">${_t('新')}</i>`;
    function equipItem(id) {
      const isStatic = !!D.EQUIP_ITEMS[id], it = findEquipDef(id), eq = adv().equip;
      if (!it || busyNow() || waiting().includes(it)) return false;
      if (isStatic) {
        if (!gearBag()[id]) return false;
        if (!--gearBag()[id]) delete gearBag()[id];
      } else if (eq[it.slot] === id) {
        return false;
      }
      const old = eq[it.slot];
      if (old && D.EQUIP_ITEMS[old]) gearBag()[old] = (gearBag()[old] || 0) + 1;
      eq[it.slot] = id; settleGear(); if (!seeGear(id)) api.save(); cue('upgrade'); return true;
    }
    function unequipSlot(slot) {
      const eq = adv().equip, id = eq[slot];
      if (!id || busyNow()) return false;
      delete eq[slot];
      if (D.EQUIP_ITEMS[id]) gearBag()[id] = (gearBag()[id] || 0) + 1;
      api.save(); return true;
    }
    // ---- salvage: spare equipment goes back to the warehouse as the materials of its recipe.
    // Half the recipe, rounded up; a random-affix piece adds one more part per tier above the first.
    // Parts are dealt one of each material in turn, so a crafted piece never returns more than it cost.
    function salvagePartsOf(it) {
      const base = it && D.EQUIP_ITEMS[it.baseId || it.id], out = {};
      if (!base) return out;
      const cost = Object.entries(base.craftCost.items), total = cost.reduce((s, [, n]) => s + n, 0);
      let left = Math.ceil(total / 2) + (it.rolled ? Math.max(0, (it.tier || 1) - 1) : 0);
      while (left > 0) {
        const open = cost.filter(([m, n]) => (out[m] || 0) < n);
        for (const [m] of open.length ? open : cost) if (left > 0) { out[m] = (out[m] || 0) + 1; left--; }
      }
      return out;
    }
    const salvageParts = id => salvagePartsOf(findEquipDef(id));
    const partsText = (parts, ico = d => d.ico) => Object.entries(parts).map(([id, n]) => ico(D.ITEMS[id]) + D.ITEMS[id].name + '×' + n).join(_t('、'));
    // Locked pieces ([uid of a random-affix piece, or the id of a made one]) are never taken apart, by hand or in bulk.
    const locks = () => (Array.isArray(adv().locked) ? adv().locked : (adv().locked = []));
    // An ultra-rare piece is the only one there is: it counts as locked for good, so no way of taking apart reaches it.
    const forever = id => !!D.EQUIP_ITEMS[id]?.rare;
    const isLocked = id => forever(id) || locks().includes(id);
    function toggleLock(id) { if (forever(id)) return true; const l = locks(), i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.push(id); api.save(); return i < 0; }
    // The lock after a piece's name: lit when locked, dim when not.
    const lockKey = id => `<button class="gear-lock ${isLocked(id) ? 'on' : ''}" data-lock="${id}" aria-pressed="${isLocked(id)}" aria-label="${forever(id) ? _t('奇珍一直上着锁，拆不掉') : isLocked(id) ? _t('已锁定，点一下解锁') : _t('未锁定，点一下锁定')}">🔒</button>`;
    // The game's own question card (app.js); in the tests there is none, and the answer is yes.
    const ask = () => window.RIFT_ASK || { sure: async () => true, text: async o => o.value || '' };
    let movedIn = 0;   // how many waiting pieces the last salvage made room for
    // Takes apart spare pieces only ([[id, count]]); worn and locked ones are left alone. Returns the parts, or null.
    function salvageGear(list) {
      if (busyNow()) return null;
      const worn = Object.values(adv().equip), got = {};
      for (const [id, count] of list) {
        if (isLocked(id)) continue;
        const fixed = !!D.EQUIP_ITEMS[id], n = fixed ? Math.min(count, gearBag()[id] || 0) : findEquipDef(id) && !worn.includes(id) ? 1 : 0;
        if (n < 1) continue;
        for (const [m, c] of Object.entries(salvageParts(id))) got[m] = (got[m] || 0) + c * n;
        if (!fixed) { const from = [rolledBag(), waiting()].find(l => l.some(x => x.uid === id)); from.splice(from.findIndex(x => x.uid === id), 1); }
        else if (!(gearBag()[id] -= n)) delete gearBag()[id];
        if (!findEquipDef(id) || (fixed && !gearBag()[id])) seeGear(id);
      }
      if (!Object.keys(got).length) return null;
      movedIn = settleGear();
      const v = api.state().vault;
      for (const [m, n] of Object.entries(got)) { v[m] = (v[m] || 0) + n; api.discover?.(m); }
      api.save(); cue('make'); return got;
    }
    // Pieces of a preset are never in the list.
    // Useless = the piece worn in the same slot is at least as good in every stat.
    function uselessGear() {
      const useless = it => { const on = findEquipDef(adv().equip[it.slot]); return !!on && on !== it && Object.keys(STAT_NAMES).every(k => (on[k] || 0) >= (it[k] || 0)); };
      return [...rolledBag().filter(it => useless(it) && !inPreset(it.uid) && !isLocked(it.uid)).map(it => [it.uid, 1]),
        ...Object.keys(gearBag()).filter(id => gearBag()[id] > 0 && D.EQUIP_ITEMS[id] && !isLocked(id) && (adv().equip[D.EQUIP_ITEMS[id].slot] === id || useless(D.EQUIP_ITEMS[id]))).map(id => [id, gearBag()[id] - (inPreset(id) && adv().equip[D.EQUIP_ITEMS[id].slot] !== id ? 1 : 0)]).filter(([, n]) => n > 0)];
    }
    // What「一键拆解」takes: everything spare that is not locked and not in a gear preset. Of a made piece in a preset one stays, unless it is worn.
    function spareGear() {
      const worn = Object.values(adv().equip || {});
      return [...rolledBag().filter(x => !worn.includes(x.uid) && !isLocked(x.uid) && !inPreset(x.uid)).map(x => [x.uid, 1]),
        ...Object.keys(gearBag()).filter(id => gearBag()[id] > 0 && D.EQUIP_ITEMS[id] && !isLocked(id)).map(id => [id, gearBag()[id] - (inPreset(id) && !worn.includes(id) ? 1 : 0)]).filter(([, n]) => n > 0)];
    }
    // Reuse the salvage eligibility rules, never its material refund.
    const tierColor = it => D.TIERS[it.tier]?.color || '#ffd166', placeOf = id => D.EQUIP_SLOTS.find(sl => sl.id === id), tierName = it => D.rarity(it.tier);
    const traitText = t => t ? STAT_NAMES[t.key] + ' +' + statText(t.key, t.value) : _t('空槽');
    let panSlotPick = 0, panFilter = '', panItemPick = '';
    function reforge(id, key, slotIndex = 0) {
      if (busyNow() || !hasPan() || !Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= D.PAN_SLOTS || !spareGear().some(([k, n]) => k === id && n > 0)) return false;
      const it = findEquipDef(id), next = D.panTrait(key, it?.[key]), list = D.panTraitsList(adv().panTraits), old = list[slotIndex];
      if (!next || it.rare || list.some((t, i) => i !== slotIndex && t?.key === key) || (old?.key === key && old.value >= next.value)) return false;
      if (D.EQUIP_ITEMS[id]) {
        if (!--gearBag()[id]) delete gearBag()[id];
      } else {
        const index = rolledBag().indexOf(it);
        if (index < 0) return false;
        rolledBag().splice(index, 1);
      }
      list[slotIndex] = next;
      adv().panTraits = list;
      if (!gearBag()[id]) adv().newGear = adv().newGear.filter(k => k !== id);
      settleGear(); api.save(); cue('upgrade');
      return true;
    }
    function panPanel(pane, again) {
      const box = pane.querySelector('[data-pan]');
      if (!box) return;
      panSlotPick = Math.max(0, Math.min(D.PAN_SLOTS - 1, panSlotPick));
      box.ontoggle = () => { if (box.open) seeGear('star_pan'); if (box.open) box.scrollIntoView({ block: 'nearest' }); };
      const donors = spareGear().map(([id]) => [id, findEquipDef(id)]).filter(([, it]) => it && !it.rare);
      if (panItemPick && !donors.some(([id]) => id === panItemPick)) panItemPick = '';
      const list = activePan(), filled = list.filter(Boolean).length;
      const statKeys = Object.keys(STAT_NAMES).filter(k => donors.some(([, it]) => D.panTrait(k, it[k])));
      if (panFilter && !statKeys.includes(panFilter)) panFilter = '';
      const canImprove = (it, slotIdx) => {
        const old = list[slotIdx];
        return Object.keys(STAT_NAMES).some(key => {
          const next = D.panTrait(key, it[key]);
          if (!next) return false;
          const usedElsewhere = list.some((t, i) => i !== slotIdx && t?.key === key);
          const notBetter = old?.key === key && old.value >= next.value;
          return !usedElsewhere && !notBetter;
        });
      };
      const slotButtons = list.map((t, i) => `<button type="button" class="pan-slot-btn ${i === panSlotPick ? 'pick' : ''}" data-pan-slot="${i}" aria-pressed="${i === panSlotPick}"><small>${_t`第 ${i + 1} 槽`}</small><b>${traitText(t)}</b></button>`).join('');
      const filterBar = donors.length ? `<div class="pan-filter-bar" role="group" aria-label="${_t('按词条筛选')}">`
        + [`<button type="button" class="pan-filter-btn${panFilter === '' ? ' pick' : ''}" data-pan-filter="" aria-pressed="${panFilter === ''}">${_t('全部')}</button>`,
          ...statKeys.map(k => `<button type="button" class="pan-filter-btn${panFilter === k ? ' pick' : ''}" data-pan-filter="${k}" aria-pressed="${panFilter === k}">${pic(STAT_PIC[k], STAT_SIGN[k])}<span>${STAT_NAMES[k]}</span></button>`)].join('')
        + `</div>` : '';
      box.innerHTML = `<summary>${gearPic(D.EQUIP_ITEMS.star_pan)}<span><b>${D.EQUIP_ITEMS.star_pan.name} · ${_t('回锅词条')} (${filled}/${D.PAN_SLOTS})</b><small>${list.some(Boolean) ? list.filter(Boolean).map(traitText).join(' · ') : _t('尚未回锅')}</small></span><strong>${_t('回锅')}</strong></summary>
        <p class="exp-note">${_t('作为右手武器穿戴时生效。共 2 个回锅槽，消耗多余装备吸收 1 条指定词条，同类词条不重复。')}</p>
        <div class="pan-slots">${slotButtons}</div>
        ${donors.length ? `${filterBar}<div class="pan-donor-list"></div>` : `<p class="exp-note">${_t('没有多余装备。已锁定、穿戴中或预设需要的装备会保留。')}</p>`}
        <div class="pan-options"></div>`;
      const donorList = box.querySelector('.pan-donor-list'), options = box.querySelector('.pan-options');
      const sortedDonors = () => {
        const filtered = panFilter ? donors.filter(([, it]) => D.panTrait(panFilter, it[panFilter])) : donors.slice();
        const statCount = it => Object.keys(STAT_NAMES).filter(k => it[k] > 0).length;
        return filtered.sort(([, a], [, b]) => {
          if (panFilter) return (b[panFilter] || 0) - (a[panFilter] || 0) || (b.tier || 0) - (a.tier || 0);
          return Number(canImprove(b, panSlotPick)) - Number(canImprove(a, panSlotPick)) || (b.tier || 0) - (a.tier || 0) || statCount(b) - statCount(a);
        });
      };
      const drawOptions = (scroll = false) => {
        if (!options) return;
        options.replaceChildren();
        const found = panItemPick ? donors.find(([id]) => id === panItemPick) : null;
        if (!found) return;
        const [id, it] = found, old = list[panSlotPick], current = traitText(old);
        for (const key of Object.keys(STAT_NAMES)) {
          const next = D.panTrait(key, it[key]);
          if (!next) continue;
          const usedElsewhere = list.some((t, i) => i !== panSlotPick && t?.key === key);
          const notBetter = old?.key === key && old.value >= next.value;
          const b = document.createElement('button');
          b.className = 'pill-btn amber';
          b.textContent = traitText(next) + (usedElsewhere ? _t('（已在其他槽）') : notBetter ? _t('（不高于当前）') : '');
          b.disabled = usedElsewhere || notBetter;
          options.appendChild(b);
          sure(b, { title: _t('确认回锅？'), danger: true, yes: _t('消耗并回锅'),
            text: it.name + ' ×1 · ' + _t`第 ${panSlotPick + 1} 槽` + ' · ' + current + ' → ' + traitText(next) + ' · ' + _t('消耗后无法找回，不返还材料，只保留新词条。') },
            again(() => {
              if (list[panSlotPick] !== old || it !== findEquipDef(id) || !reforge(id, key, panSlotPick)) toast(_t('装备已变化，请重新选择。'));
              else { panItemPick = ''; toast(_t('回锅') + ' · ' + traitText(next)); }
            }));
        }
        if (scroll) options.scrollIntoView?.({ block: 'nearest' });
      };
      const drawDonors = () => {
        if (!donorList) return;
        const shown = sortedDonors();
        if (panItemPick && !shown.some(([id]) => id === panItemPick)) panItemPick = '';
        donorList.innerHTML = shown.map(([id, it]) => {
          const up = canImprove(it, panSlotPick), picked = id === panItemPick;
          return `<button type="button" class="pan-donor-item${picked ? ' pick' : ''}${up ? '' : ' dim'}" data-pan-donor="${id}" style="--gc:${tierColor(it)}" aria-pressed="${picked}">`
            + `<div class="pan-donor-head"><span class="pan-donor-pic">${gearPic(it)}</span><div class="pan-donor-meta"><div class="pan-donor-name"><b>${it.name}</b>${up ? `<em class="pan-up-tag">${_t('可吸收')}</em>` : ''}</div><small>${tierName(it)} · ${placeOf(it.slot)?.name || ''}</small></div></div>`
            + `${statChips(it)}</button>`;
        }).join('') || `<p class="exp-note">${_t('没有符合筛选的装备。')}</p>`;
        donorList.querySelectorAll('[data-pan-donor]').forEach(btn => {
          btn.onclick = () => {
            panItemPick = btn.dataset.panDonor;
            donorList.querySelectorAll('[data-pan-donor]').forEach(el => {
              const on = el.dataset.panDonor === panItemPick;
              el.classList?.toggle('pick', on);
              el.setAttribute?.('aria-pressed', String(on));
            });
            drawOptions(true);
          };
        });
      };
      box.querySelectorAll('[data-pan-slot]').forEach(b => {
        b.onclick = () => {
          panSlotPick = Number(b.dataset.panSlot);
          box.querySelectorAll('[data-pan-slot]').forEach(el => {
            const on = Number(el.dataset.panSlot) === panSlotPick;
            el.classList.toggle('pick', on);
            el.setAttribute('aria-pressed', String(on));
          });
          drawDonors();
          drawOptions();
        };
      });
      box.querySelectorAll('[data-pan-filter]').forEach(b => {
        b.onclick = () => {
          panFilter = b.dataset.panFilter || '';
          box.querySelectorAll('[data-pan-filter]').forEach(el => {
            const on = (el.dataset.panFilter || '') === panFilter;
            el.classList?.toggle('pick', on);
            el.setAttribute?.('aria-pressed', String(on));
          });
          drawDonors();
          drawOptions();
        };
      });
      drawDonors();
      drawOptions();
    }
    const partsOf = list => list.reduce((all, [id, n]) => { for (const [m, c] of Object.entries(salvageParts(id))) all[m] = (all[m] || 0) + c * n; return all; }, {});
    // ---- gear presets: what is worn, by place. Loading one changes every place it can; pieces that are gone leave theirs as it is.
    let gearPick = 'head';   // the place picked on the gear page
    let bonusOpen = false;   // whether the top gear-bonus strip is expanded
    let gearSet = 0;         // the gear preset tapped last
    const PRESETS = 8, presets = () => adv().presets;
    const sameGear = p => D.EQUIP_SLOTS.every(sl => (p.equip[sl.id] || '') === (adv().equip[sl.id] || ''));
    const gearPresetNow = () => presets().find(sameGear) || presets().find(p => p.no === gearSet);   // the one to delete; with pieces gone it never matches what is worn
    const inPreset = id => presets().some(p => Object.values(p.equip).includes(id));
    function savePreset(name) {
      if (presets().length >= PRESETS || !Object.keys(adv().equip).length || presets().some(sameGear)) return false;
      presets().push({ ...named(name), no: freeNo(presets()), equip: { ...adv().equip } }); api.save(); cue('make');
      return true;
    }
    function loadPreset(no) {
      const p = presets().find(x => x.no === no), eq = adv().equip;
      if (!p || busyNow()) return null;
      let gone = 0; gearSet = no;
      for (const { id: place } of D.EQUIP_SLOTS) {
        const want = p.equip[place];
        if (want === eq[place]) continue;
        if (!want) unequipSlot(place);
        else if (!equipItem(want)) gone++;
      }
      api.save(); return { gone };
    }
    function dropPreset(no) {
      const i = presets().findIndex(p => p.no === no);
      if (i < 0) return false;
      presets().splice(i, 1); api.save(); return true;
    }
    // What waits for the player here, for the red dots: skills that can be learned, slots a learned skill could fill, better gear not looked at yet.
    function todo() {
      // A slot holds one skill ({ id }) or, from PR 34 on, any number ({ ids }). An open slot with none waits; a skill left out of a filled one is a choice.
      const a = adv(), open = a.skills.slice(0, slots()).map(k => (k?.ids || [k?.id]).filter(id => id && owns(id)));
      const idle = Object.keys(SKILLS).some(id => owns(id) && !open.flat().includes(id));
      // At least as good in every stat, and better in one.
      const keeps = (it, on) => Object.keys(STAT_NAMES).every(k => (it[k] || 0) >= (on[k] || 0));
      const better = it => { const on = findEquipDef(a.equip[it.slot]); return !on || (keeps(it, on) && !keeps(on, it)); };
      const spare = [...rolledBag().filter(it => a.equip[it.slot] !== it.uid), ...Object.keys(gearBag()).filter(id => D.EQUIP_ITEMS[id] && gearBag()[id] > 0).map(id => D.EQUIP_ITEMS[id])];
      return {
        learn: Object.keys(TREE).filter(id => !blocked(id)),
        wait: waiting().length,
        slots: idle ? open.flatMap((ids, i) => ids.length ? [] : [i]) : [],
        wear: spare.filter(it => isNew(it.uid || it.id) && better(it)).map(   // keeping what is worn is a choice: one tap on the piece puts its dot out
          it => ({ id: it.uid || it.id, place: it.slot }))
      };
    }
    // The player's figure on a disc of light. bossSprite counts through art/people.png, front views in rows 1 and 3.
    const figure = () => { const n = api.state().bossSprite ?? 8; return `<span class="war-figure" aria-hidden="true" style="background-position:${n % 8 * 100 / 7}% ${n < 8 ? 0 : 200 / 3}%"></span>`; };
    // Where the attack comes from, as one bar in the colours of its parts.
    function attackHtml() {
      const x = attackInfo(), parts = [['base', _t('基础'), x.base], ['level', _t('战斗等级'), x.level], ['weapon', x.crafted ? _t('野外制作的武器') : _t('武器'), x.weapon], ['gear', _t('其他装备'), x.gear], ['pet', _t('伴物'), x.pet]];
      return `<div class="war-attack"><div class="war-attack-head">${pic('s_dmg', '⚔️')}<b>${x.total}</b><span>${_t('总攻击力')}</span></div>
        <div class="attack-bar">${parts.filter(p => p[2] > 0).map(([k, , n]) => `<i class="part-${k}" style="flex:${n}"></i>`).join('')}</div>
        <div class="attack-parts">${parts.map(([k, name, n]) => `<span><i class="part-${k}"></i>${name}<b>${k === 'base' ? n : '+' + n}</b></span>`).join('')}</div>
        <small>${_t('普通攻击、技能和属性反应的伤害都跟着攻击力涨。')}</small></div>`;
    }
    let storePick = '';      // the piece opened in the store: 'own:<id>' or 'new:<id>', or '' for none
    const storeView = { slot: '', tier: '', show: '', sort: 'tier' }, makeView = { ...storeView };      // what the store and the crafting page list, and in which order
    let many = null;         // the pieces ticked to be salvaged together; null: a tap shows a piece
    const STORE_SORTS = { tier: [_t('按品质'), it => it.tier || 0], dmg: [_t('按攻击力'), it => it.dmg || 0], slot: [_t('按部位'), it => -D.EQUIP_SLOTS.findIndex(sl => sl.id === it.slot)], fresh: [_t('最近获得'), () => 0] };
    // The four pages of the window: stats, gear (what is worn), store (what is held), make (crafting).
    function renderEquip(pane, page, redraw) {
      sync(); path = [];
      if (!redraw) { storePick = ''; many = null; bonusOpen = false; for (const v of [storeView, makeView]) Object.assign(v, { slot: '', tier: '', show: '', sort: 'tier' }); }      // a page just opened hides nothing
      const s = api.state(), a = adv(), stats = D.calcEquipStats(a.equip, api.gear?.() || {}, a.equipBag, activePan()), again = f => () => { f(); renderEquip(pane, page, true); paint(); };
      if (page === 'stats') return renderStats(pane, stats);
      const wornIds = new Set(Object.values(a.equip || {}));
      const rolledOwned = rolledBag().filter(it => !wornIds.has(it.uid)).sort((p, q) => (q.tier || 0) - (p.tier || 0));
      const owned = [...rolledOwned.map(it => [it.uid, it, 1]), ...Object.keys(gearBag()).filter(id => D.EQUIP_ITEMS[id] && gearBag()[id] > 0).map(id => [id, D.EQUIP_ITEMS[id], gearBag()[id]])];
      const face = (it, fresh) => `<span class="gear-face" style="--gc:${tierColor(it)}">${gearPic(it)}${D.rarity(it.tier)}${fresh ? newTag() : ''}</span>`;
      const mats = cost => Object.entries(cost.items).map(([id, n]) => { const have = s.vault[id] || 0; return `<span class="${have < n ? 'short' : ''}">${api.itemIco?.(D.ITEMS[id]) || D.ITEMS[id]?.ico || ''} ${D.ITEMS[id]?.name || id} ${D.money(have)}/${n}</span>`; }).join('') + `<span class="${s.gold < cost.gold ? 'short' : ''}"><i class="coin"></i>${D.money(cost.gold)}</span>`;
      if (page === 'gear') {
        const order = ['head', 'body', 'legs', 'handR', 'handL', 'gloves', 'boots', 'acc1', 'acc2', 'pet'];
        const tile = id => { const sl = placeOf(id), it = findEquipDef(a.equip[id]), ghost = Object.values(D.EQUIP_ITEMS).find(x => x.slot === id);
          return `<button class="gear-tile ${id === gearPick ? 'pick' : ''} ${it ? '' : 'bare'}" style="grid-area:${id};--gc:${it ? tierColor(it) : '#6d5a50'}" data-place="${id}" aria-pressed="${id === gearPick}" aria-label="${sl.name} ${it ? it.name : _t('空')}">${gearPic(it || ghost)}${it ? D.rarity(it.tier) : ''}${owned.some(([k, x]) => x.slot === id && isNew(k)) ? newTag() : ''}<small>${sl.name}</small></button>`; };
        const it = findEquipDef(a.equip[gearPick]), others = owned.filter(([, x]) => x.slot === gearPick);
        const row = (x, id, chips, key, fresh) => `<div class="gear-row" style="--gc:${tierColor(x)}" ${fresh ? `data-fresh="${id}"` : ''}>${face(x, fresh)}<div><div class="gear-name"><b>${x.name}</b>${lockKey(id)}</div>${chips}</div>${key}</div>`;
        const list = presets(), now = list.find(sameGear), old = gearPresetNow(), full = list.length >= PRESETS;
        pane.innerHTML = `<details class="gear-bonus-sticky" data-bonus${bonusOpen ? ' open' : ''}><summary class="bonus-strip" aria-label="${_t('装备总加成')}">${bonusStrip(stats)}<i class="fold" aria-hidden="true">▾</i></summary><div class="bonus-body"><div class="bonus-head"><b>${_t('装备总加成')}</b><span class="bonus-atk">${pic('s_dmg', '⚔️')}${attackInfo().total}</span></div>${statTiles(stats, { compact: true })}<small class="bonus-note">${_t('暴击总上限 65%（含基础 5% 与 10 连击 +40%）；全部触发上限 50%。')}</small></div></details>
          <div class="gear-doll" aria-label="${_t('装备栏')}">${order.map(tile).join('')}<div class="doll-mid">${figure()}<div class="doll-attack">${pic('s_dmg', '⚔️')}<b>${attackInfo().total}</b><small>${_t('总攻击力')}</small></div></div></div>
          <div class="card-list" id="gearPick"><h3 class="trip-head">${placeOf(gearPick).name}</h3>${it ? row(it, a.equip[gearPick], statChips(it), it.id === 'star_pan' ? `<div class="row-keys"><button class="pill-btn amber" data-open-pan>${_t('回锅')}</button><button class="pill-btn" data-unequip="${gearPick}">${_t('卸下')}</button></div>` : `<button class="pill-btn" data-unequip="${gearPick}">${_t('卸下')}</button>`) : `<p class="exp-note">${_t('这个部位还空着。')}</p>`}
            ${others.map(([id, x]) => row(x, id, diffChips(id), `<div class="row-keys"><button class="pill-btn amber" data-equip="${id}">${it ? _t('换上') : _t('装备')}</button>${id === 'star_pan' ? `<button class="pill-btn" data-open-pan>${_t('回锅')}</button>` : `<button class="pill-btn danger" data-salvage="${id}" ${isLocked(id) ? 'disabled' : ''}>${_t('拆解')}</button>`}</div>`, isNew(id))).join('') || `<button class="pill-btn" id="btnToStore">${_t('没有可换的，去「装备制作」')} ›</button>`}</div>
          ${hasPan() ? '<details class="pan-slot" data-pan></details>' : ''}
          ${setsHtml({ title: _t('装备预设'), attr: 'data-preset', saveId: 'btnSavePreset', full: full && !now, saveOff: now || full || !Object.keys(a.equip).length, sets: list.map(p => ({ name: p.name, no: p.no, now: p === now, count: _t`${Object.keys(p.equip).length} 件` })), drop: old ? `<button class="text-key" id="btnRenamePreset">${_t('预设改名')}</button><button class="text-key danger" id="btnDropPreset">${_t`删除预设 ${old.no}`}</button>` : '' })}`;
      } else {
        const making = page === 'make', V = making ? makeView : storeView, held = gearCount(), room = Math.max(0, GEAR_ROOM - held), late = waiting();
        const canMake = it => s.gold >= it.craftCost.gold && !!vaultTake(it.craftCost.items, true);
        const [kind, id] = [storePick.slice(0, storePick.indexOf(':')), storePick.slice(storePick.indexOf(':') + 1)];
        if (storePick && !(making ? kind === 'new' && D.EQUIP_ITEMS[id] : kind === 'own' ? owned.some(x => x[0] === id) : kind === 'wait' && late.some(x => x.uid === id))) storePick = '';
        const it = storePick ? findEquipDef(id) : null;
        const SHOWS = { '': _t('全部状态'), better: _t('有属性比身上强'), ...(making ? { make: _t('材料足够') } : { locked: _t('已锁定') }) };
        const fits = (id, x) => (!V.slot || x.slot === V.slot) && (V.tier === '' || x.tier === +V.tier)
          && (!V.show || (V.show === 'better' ? Object.values(gearDiff(id)).some(n => n > 0) : making ? canMake(x) : isLocked(id)));
        const rank = STORE_SORTS[V.sort][1], sorted = (list, def) => list.map((x, i) => [x, i]).sort((p, q) => rank(def(q[0])) - rank(def(p[0])) || (V.sort === 'tier' ? 0 : V.sort === 'fresh' ? q[1] - p[1] : (def(q[0]).tier || 0) - (def(p[0]).tier || 0)) || p[1] - q[1]).map(x => x[0]);
        const select = (key, name, list) => api.pickKey({ list, value: V[key], name, attr: `data-store-view="${key}"` });
        const views = `<div class="store-view">${select('slot', _t('部位'), [['', _t('全部部位')], ...D.EQUIP_SLOTS.map(sl => [sl.id, sl.name])])}${select('tier', _t('品质'), [['', _t('全部品质')], ...D.TIERS.map(t => [t.id, t.name, t.color])])}${select('show', _t('状态'), Object.entries(SHOWS))}${select('sort', _t('排序'), Object.entries(STORE_SORTS).filter(([k]) => !making || k !== 'fresh').map(([k, [name]]) => [k, name]))}</div>`;
        const hint = text => it || many ? '' : `<p class="exp-note store-hint">${text}</p>`, nothing = `<p class="exp-note">${_t('没有符合筛选的装备。')}</p>`;
        const tile = (key, attr, x, { mark = '', dim, locked, fresh, on = storePick === key } = {}) => `<button class="store-tile ${on ? 'pick' : ''} ${dim ? 'dim' : ''}" ${attr} style="--gc:${tierColor(x)}" aria-pressed="${on}" aria-label="${x.name}${locked ? ' ' + _t('已锁定') : ''}${fresh ? ' ' + _t('新') : ''}">${gearPic(x)}${D.rarity(x.tier)}${fresh ? newTag() : ''}${mark ? `<em>${mark}</em>` : ''}${locked ? '<i class="tile-lock" aria-hidden="true">🔒</i>' : ''}</button>`;
        const card = foot => !it ? '' : `<div class="war-foot store-detail" style="--gc:${tierColor(it)}"><div class="war-foot-head">${face(it)}<div><div class="gear-name"><b>${it.name}</b>${kind === 'own' ? lockKey(id) : ''}</div><small>${placeOf(it.slot)?.name || ''} · <span class="tier">${tierName(it)}</span></small>${statChips(it)}</div><button class="store-shut" aria-label="${_t('收起')}">✕</button></div>${foot}</div>`;
        const sum = list => list.reduce((n, [, c]) => n + c, 0), roomTag = `<span class="gear-room ${room ? room <= 9 ? 'low' : '' : 'full'}">${held}/${GEAR_ROOM}</span>`;
        if (making) {
          const makeList = sorted(Object.values(D.EQUIP_ITEMS).filter(x => !x.rare && fits(x.id, x)), x => x), have = it ? (gearBag()[id] || 0) + (wornIds.has(id) ? 1 : 0) : 0;
          pane.innerHTML = `${views}${room ? hint(_t('点一件装备，看它的属性和材料。做好的放进「装备仓库」。')) : `<div class="sweep-row"><span>${_t`装备仓库满了（${held}/${GEAR_ROOM}），先拆掉一些才能制作。`}</span><button class="pill-btn amber" id="btnToTidy">${_t('去整理')}</button></div>`}
            ${makeList.length ? `<div class="store-grid">${makeList.map(x => tile('new:' + x.id, `data-new="${x.id}"`, x, { dim: !canMake(x) })).join('')}</div>` : nothing}
            ${card(it && `<div class="foot-lines"><small class="flavour">${it.desc}</small>${have ? `<small>${_t`已有 ${have} 件`}</small>` : ''}<div class="foot-mats">${mats(it.craftCost)}</div></div><div class="foot-keys"><button class="gold-key" data-craft="${id}" ${canMake(it) && room ? '' : 'disabled'}><b>${_t('制作')}</b></button></div>`)}`;
          if ($('btnToTidy')) $('btnToTidy').onclick = () => api.openTrip('store');
        } else {
          const bagAt = new Map([...rolledBag().map(x => x.uid)].map((u, i) => [u, i + 1])), mineAll = [...owned].sort((p, q) => (bagAt.get(p[0]) || 0) - (bagAt.get(q[0]) || 0));
          const ownList = sorted(mineAll.filter(([id, x]) => fits(id, x)), x => x[1]), useless = uselessGear();
          // Both bulk keys keep to what the filters show.
          const spare = spareGear().filter(([id]) => fits(id, findEquipDef(id))), spareAt = new Map(spare), narrowed = V.slot || V.tier !== '' || V.show;
          if (many) many = new Set([...many].filter(id => spareAt.has(id)));
          const ticked = many ? spare.filter(([id]) => many.has(id)) : [];
          const lateHtml = !late.length ? '' : `<div class="staging-box gear-wait" id="gearWait"><b>${_t`待整理：${late.length} 件放不下`}</b><p class="exp-note">${_t('拆掉用不到的，空出位置后，这里的会自动放进仓库。处理完才能继续打首领。')}</p>
            <div class="store-grid">${late.map(x => tile('wait:' + x.uid, `data-wait="${x.uid}"`, x)).join('')}</div><button class="pill-btn danger" id="btnSalvageWait">${_t`拆解待整理的 ${late.length} 件`}</button></div>`;
          pane.innerHTML = `${views}${lateHtml}${autoHtml()}<div class="sets-head"><h3 class="trip-head">${_t('持有的装备')} ${roomTag}</h3><span class="bulk-keys"><button class="pill-btn" id="btnMany" aria-pressed="${!!many}" ${spare.length ? '' : 'disabled'}>${many ? _t('退出多选') : _t('多选')}</button><button class="pill-btn danger" id="btnSalvageSpare" ${spare.length ? '' : 'disabled'}>${narrowed ? _t`拆解筛出的 ${sum(spare)} 件` : _t`一键拆解 ${sum(spare)} 件`}</button></span></div>
            ${many ? `<p class="exp-note">${_t('点要拆的装备。变暗的已锁定，或在装备预设里，不能选。')}</p>` : `<p class="exp-note">${_t('一键拆解会留下已锁定 🔒、身上穿着和装备预设里的装备。')}</p>`}
            ${useless.length && !many ? `<div class="sweep-row"><span>${_t`有 ${sum(useless)} 件每项属性都不比身上穿的强`}</span><button class="pill-btn danger" id="btnSalvageAll">${_t`拆解这 ${sum(useless)} 件`}</button></div>` : ''}
            ${ownList.length ? hint(_t('点一件装备，看它的属性。')) + `<div class="store-grid">${ownList.map(([id, x, n]) => tile('own:' + id, `data-own="${id}"`, x, { mark: n > 1 ? '×' + n : '', locked: isLocked(id), fresh: isNew(id), ...(many ? { on: many.has(id), dim: !spareAt.has(id) } : {}) })).join('')}</div>` : owned.length ? nothing : `<p class="exp-note">${_t('还没有可穿戴的装备。打败首领会掉落，也可以在「装备制作」做。')}</p>`}
            ${many ? `<div class="war-foot many-foot"><b>${_t`已选 ${sum(ticked)} 件`}</b><small>${ticked.length ? _t`拆解得 ${partsText(partsOf(ticked), api.itemIco || undefined)}` : ''}</small><div class="foot-keys"><button class="pill-btn" id="btnManyAll">${ticked.length === spare.length ? _t('全不选') : _t('全选')}</button><button class="pill-btn danger" id="btnManyGo" ${ticked.length ? '' : 'disabled'}>${_t`拆解 ${sum(ticked)} 件`}</button></div></div>`
              : card(it && (id === 'star_pan' ? `<div class="foot-lines">${diffChips(id)}<small class="flavour">${it.desc}</small><small>${activePan().some(Boolean) ? activePan().filter(Boolean).map(traitText).join(' · ') : _t('尚未回锅')}</small></div><div class="foot-keys"><button class="pill-btn" id="goPan">${_t('回锅')}</button><button class="gold-key" data-equip="${id}"><b>${_t('装备')}</b></button></div>` : kind === 'wait' ? `<div class="foot-lines">${diffChips(id)}<small>${_t`拆解得 ${partsText(salvageParts(id), api.itemIco || undefined)}`}</small></div><div class="foot-keys"><button class="pill-btn danger" data-salvage="${id}">${_t('拆解')}</button></div>`
                : `<div class="foot-lines">${diffChips(id)}<small>${_t`拆解得 ${partsText(salvageParts(id), api.itemIco || undefined)}`}</small></div><div class="foot-keys"><button class="pill-btn danger" data-salvage="${id}" ${isLocked(id) ? 'disabled' : ''}>${_t('拆解')}</button><button class="gold-key" data-equip="${id}"><b>${_t('装备')}</b></button></div>`))}`;
          wireAuto(pane, again(() => {}));
          if (useless.length && !many) salvageKey($('btnSalvageAll'), useless, _t`拆解这 ${sum(useless)} 件？`);
          if (spare.length) {
            salvageKey($('btnSalvageSpare'), spare, narrowed ? _t`拆解筛出的 ${sum(spare)} 件装备？` : _t`一键拆解 ${sum(spare)} 件装备？`);
            $('btnMany').onclick = again(() => { many = many ? null : new Set(); storePick = ''; });
          }
          if (late.length) salvageKey($('btnSalvageWait'), late.map(x => [x.uid, 1]), _t`拆解待整理的 ${late.length} 件？`);
          if (many) {
            $('btnManyAll').onclick = again(() => { many = new Set(ticked.length === spare.length ? [] : spare.map(x => x[0])); });
            if (ticked.length) salvageKey($('btnManyGo'), ticked, _t`拆解选中的 ${sum(ticked)} 件？`, '', () => { many = null; });
          }
        }
        pane.querySelectorAll('[data-store-view]').forEach(b => { b.onchange = again(() => { V[b.dataset.storeView] = b.value; storePick = ''; }); });
        const goPan = pane.querySelector('#goPan');
        if (goPan) goPan.onclick = () => { api.openTrip('gear'); const box = pane.querySelector('[data-pan]'); if (box) { box.open = true; box.scrollIntoView({block:'nearest'}); } };
        const shutKey = pane.querySelector('.store-shut');   // the store and the crafting page each have one
        if (shutKey) shutKey.onclick = again(() => { storePick = ''; });
      }
      if (page === 'gear') {
        const bonusBox = pane.querySelector('[data-bonus]');
        if (bonusBox) {
          bonusBox.ontoggle = () => { bonusOpen = bonusBox.open; };
          const topBar = pane.parentElement?.querySelector?.('.page-top');
          if (topBar?.offsetHeight) bonusBox.style.setProperty('--page-top-h', topBar.offsetHeight + 'px');
        }
      }
      if (page === 'gear' && hasPan()) {
        panPanel(pane, again);
        pane.querySelectorAll('[data-open-pan]').forEach(b => {
          b.onclick = () => { const box = pane.querySelector('[data-pan]'); if (box) { box.open = true; box.scrollIntoView({ block: 'nearest' }); } };
        });
      }
      // Salvage asks first, on the game's own card, and says what comes back.
      function salvageKey(b, list, title, warn = '', done = () => {}) {
        sure(b, () => ({ icon: D.kitPic('pipe_wrench'), title: title || _t`拆解「${findEquipDef(list[0][0])?.name || ''}」？`, html: true, danger: true, yes: _t('拆解'),
          text: _t`得到 ${partsText(partsOf(list), api.itemIco || undefined)}。` + (warn ? '<br>' + warn : '') + '<br>' + _t('拆了就找不回来。') }),
        again(() => { const got = salvageGear(list); if (got) api.note?.('salvage'); if (got) { done(); toast(_t`拆解完成，仓库获得 ${partsText(got, api.itemIco || undefined)}` + (movedIn ? _t`。待整理的 ${movedIn} 件放进了装备仓库` : ''), !!api.itemIco); } }));
      }
      const each = (sel, go) => pane.querySelectorAll(sel).forEach(b => { b.onclick = again(() => go(b)); });
      each('[data-place]', b => { gearPick = b.dataset.place; });
      each('[data-wait]', b => { const k = 'wait:' + b.dataset.wait; storePick = storePick === k ? '' : k; many = null; });
      each('[data-own]', b => { if (many) { const id = b.dataset.own; if (b.classList.contains('dim')) toast(isLocked(id) ? _t('已锁定，先解锁才能拆') : _t('在装备预设里，不能拆')); else if (!many.delete(id)) many.add(id); return; } seeGear(b.dataset.own); const k = 'own:' + b.dataset.own; storePick = storePick === k ? '' : k; });
      each('[data-new]', b => { const k = 'new:' + b.dataset.new; storePick = storePick === k ? '' : k; });
      each('[data-unequip]', b => unequipSlot(b.dataset.unequip));
      each('[data-lock]', b => { const id = b.dataset.lock, on = toggleLock(id); toast(forever(id) ? _t('奇珍一直上着锁，拆不掉') : on ? _t('已锁定，拆解时不会动到它') : _t('已解锁')); });
      each('[data-preset]', b => { const no = Number(b.dataset.preset), r = loadPreset(no); if (r) toast(r.gone ? _t`已换上预设 ${no}，有 ${r.gone} 件已经不在了` : _t`已换上预设 ${no}`); });
      if (page === 'gear') {
        // Capture: a key in the row draws the page again, and by then the tag has to be gone.
        pane.querySelectorAll('[data-fresh]').forEach(r => r.addEventListener('click', () => {
          if (!seeGear(r.dataset.fresh)) return;
          r.querySelector('.new-tag')?.remove();
          if (!pane.querySelector('.gear-row .new-tag')) pane.querySelector('.gear-tile.pick .new-tag')?.remove();
        }, true));
        if ($('btnToStore')) $('btnToStore').onclick = () => api.openTrip('make');
        if ($('btnSavePreset')) $('btnSavePreset').onclick = async () => { const name = await askName(); again(() => { if (name !== null && savePreset(name)) toast(_t('已记录为新预设')); })(); };
        const now = gearPresetNow();
        bindRename(now, again, 'btnRenamePreset');
        if (now && $('btnDropPreset')) sure($('btnDropPreset'), { icon: '🗑️', title: _t`删除预设 ${now.no}？`, text: _t('预设里的装备还在。'), yes: _t('删除'), danger: true }, again(() => { if (dropPreset(now.no)) toast(_t`预设 ${now.no} 已删除，装备还在`); }));
      }
      each('[data-equip]', b => equipItem(b.dataset.equip));
      pane.querySelectorAll('[data-salvage]').forEach(b => salvageKey(b, [[b.dataset.salvage, 1]]));
      pane.querySelectorAll('[data-craft]').forEach(b => { const make = again(() => { const id = b.dataset.craft; if (craftEquip(id)) toast(_t`做好了「${D.EQUIP_ITEMS[id].name}」，放进了装备仓库`); }); b.onclick = () => api.mayUse ? api.mayUse(D.EQUIP_ITEMS[b.dataset.craft].craftCost.items, make) : make(); });
    }
    // For what cannot be undone: the game's question card first (o: its words, or a function that gives them), then go.
    function sure(b, o, go) {
      if (b) b.onclick = async () => { if (await ask().sure(typeof o === 'function' ? o() : o)) go(); };
    }
    function renderStats(pane, stats) {
      const best = api.state().bestTimes || {}, lv = combatLevelInfo(adv().bxp || 0);
      const record = boss => GRADES.map((g, i) => { const key = bossKey(boss.key, i), had = api.state().bestGrades?.[key], grade = ratingOrder.includes(had) ? had : '', sec = grade ? api.state().gradeTimes?.[key] : best[key]; return `<span class="grade-pill ${best[key] ? 'won' : ''}" style="--gc:${g.color}">${g.name}<b>${grade || '—'}</b><b>${sec ? _t`${sec.toFixed(1)} 秒` : '—'}</b></span>`; }).join('');
      const old = boss => !GRADES.some((g, i) => best[bossKey(boss.key, i)]) && bossBeaten(best, boss.key);
      pane.innerHTML = `${levelHead(lv)}
        <div class="war-hero">${figure()}<div>${attackHtml()}</div></div>
        <h3 class="trip-head">${_t('属性加成')}</h3><p class="exp-note">${_t('来自身上穿的装备。暴击率总上限 65%（含基础 5% 与 10 连击 +40%）；全部触发上限 50%（含基础 5%）；判定范围按战斗场景有最大角度。')}</p>${statTiles(stats)}
        <h3 class="trip-head">${_t('首领记录')}</h3><div class="boss-records">${BOSSES.map(b => `<div class="boss-record">${api.icon(b.icon)}<div><b>${b.name}</b>${old(b) ? `<small>${_t('旧版打赢过')}</small>` : ''}<div class="grade-pills">${record(b)}</div></div></div>`).join('')}</div>`;
    }
    function renderSkillTree(pane, page) {
      sync(); path = [];
      const draw = () => renderSkillTree(pane, page), again = f => () => { f(); draw(); paint(); };
      if (page === 'slots') {
        const stats = D.calcEquipStats(adv().equip, api.gear?.() || {}, adv().equipBag, activePan());
        const each = (sel, go) => pane.querySelectorAll(sel).forEach(b => { b.onclick = again(() => go(b)); }), pair = v => { const [i, id] = v.split(':'); return [Number(i), id]; };
        pane.innerHTML = `${skillPresetHtml()}<h3 class="trip-head">${_t`出战技能 · ${slots()}/${SLOT_RULES.most} 格`}</h3><p class="exp-note">${_t`技能伤害 = 攻击力 × 技能倍率 × 技能等级 × 触发倍率。越难触发，倍率越高。≈ 后面是按你现在的攻击力算出的伤害。`}</p>
          <div class="slot-cards">${skillRows()}</div><p class="exp-note">${_t`触发时平均抽 1 个技能。另有 ${pct(allChance(stats) * 100)} 机会全部触发，超过 ${SLOT_RULES.share} 个时会分摊威力。每个技能只能放在一格里。`}</p>${reactHtml()}`;
        each('[data-trigger]', b => { const i = Number(b.dataset.trigger); trigPick = trigPick === i ? -1 : i; });
        each('[data-on]', b => { const [i, on] = pair(b.dataset.on); setTrigger(i, on); trigPick = -1; });
        each('[data-show]', b => { const [i, id] = pair(b.dataset.show); slotShow[i] = id; });
        each('[data-skillset]', b => { const no = Number(b.dataset.skillset), r = loadSkillPreset(no); if (r) toast(r.idle ? _t`已换上预设 ${no}，有 ${r.idle} 招还没学会或格子没开放` : _t`已换上预设 ${no}`); });
        if ($('btnSaveSkills')) $('btnSaveSkills').onclick = async () => { const name = await askName(); again(() => { if (name !== null && saveSkillPreset(name)) toast(_t('已记录为新预设')); })(); };
        const now = skillPresetNow();
        bindRename(now, again, 'btnRenameSkills');
        if (now && $('btnDropSkills')) sure($('btnDropSkills'), { icon: '🗑️', title: _t`删除技能预设 ${now.no}？`, text: _t('学会的技能还在。'), yes: _t('删除'), danger: true }, again(() => { if (dropSkillPreset(now.no)) toast(_t`预设 ${now.no} 已删除，技能还在`); }));
        each('[data-put]', b => { const [i, id] = pair(b.dataset.put); putSkill(i, id); });
        each('[data-slotpick]', b => { const i = Number(b.dataset.slotpick); slotPick = slotPick === i ? -1 : i; });
        return;
      }
      pane.innerHTML = treeHtml();
      pane.querySelectorAll('[data-node]').forEach(b => { b.onclick = () => { treePick = b.dataset.node; treeCol = TREE[treePick].col; draw(); }; });
      pane.querySelectorAll('[data-branch]').forEach(b => { b.onclick = () => { treeCol = Number(b.dataset.branch); treePick = null; draw(); }; });
      if ($('btnLearn')) $('btnLearn').onclick = again(() => { if (treePick && learn(treePick)) toast(_t`${SKILLS[treePick].name} Lv.${rankOf(treePick)}`); });
      sure($('btnResetTree'), { icon: '↺', title: _t('重置技能树？'), text: _t('点数全部退回，可以重新分配。'), yes: _t('重置'), danger: true }, again(() => { if (resetTree()) toast(_t('技能树已重置，点数全部退回')); }));
    }
    // What a ruin can hold, for the codex.
    const sites = () => [
      ...[['search', _t('翻找废墟，得到废电线和一件杂物或调味料。')], ['pickLock', _t('拨动四段锁芯，得到三份素材，第一份高一级。')], ['gather', _t('采集野外的菌植，也会捡到废电线。')], ['fish', _t('在水潭收线三次，钓起水产。')]].map(([id, text]) => ({ id, name: jobs[id].name, icon: jobs[id].icon, text })),
      { id: 'duel', name: _t('遭遇战'), icon: api.icon(['book', 'r_duel']), text: _t('遗迹里的生物挡住去路，击退它继续前进。') }];

    // The stops of a ruin that can hold one material, by name, for the codex. The kinds are those startJob and fight roll from.
    const sitesOf = id => { const { cat } = D.ITEMS[id];
      return [...Object.values(jobs).filter(j => j.cats.includes(cat) || j.quick === id || j.wire && id === 'scrap_wire').map(j => j.name), ...(EXTRA.includes(cat) || FOES.some(f => f.cat === cat) ? [_t('遭遇战')] : [])]; };

    // ---- hands
    const canvas = $('advCanvas');
    canvas.addEventListener('pointerdown', e => { if (e.isPrimary !== false) { drag = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false }; canvas.setPointerCapture?.(e.pointerId); } });
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.isPrimary === false) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 9) return;
      drag.moved = true; pan = { x: drag.px + dx, y: drag.py + dy };
    });
    canvas.addEventListener('pointerup', e => {
      const d = drag; drag = null;
      if (!d || d.moved) return;
      const r = canvas.getBoundingClientRect(), a = adv();
      tap(...pickCell((e.clientX - r.left - pan.x - r.width / 2) / (r.width / COLS) + a.x + .5, (e.clientY - r.top - pan.y - r.height / 2) / (r.width / COLS) + a.y + .5));
    });
    canvas.addEventListener('pointercancel', () => { drag = null; });
    const settled = () => { if (fighting) { toast(_t('先打完这一场')); return false; } if (step) { step = null; look(); arrive(); } path = []; api.closeWindow(); return true; };
    $('btnGoHome').onclick = () => { if (!direct && settled()) { if (atHome()) toast(_t('你就在店门口')); else travel(0, 0); } };
    $('btnCentre').onclick = () => { pan = { x: 0, y: 0 }; };
    document.addEventListener('visibilitychange', () => { if (document.hidden && lit) saveMap(true); });

    return {
      todo,
      open(hub = false) {
        if (statusClock != null) { clearInterval(statusClock); statusClock = null; }
        direct = hub;
        cruiseRuin = cruiseRuin && !!(card || fighting);      // another page was opened and closed: a ruin that still runs keeps its place
        $('advCanvas').hidden = hub;
        $('missions').hidden = !hub;
        $('advView').classList.toggle('mission-view', hub);
        if (hub) {
          cancelAnimationFrame(raf);
          sync();
          // Up to v13.30 a smoke bomb or a lost fight in a ruin left the haul behind with no way to send it home.
          if (!fighting && !adv().route && (lootCount() || adv().gold)) {
            storeAll(); api.save();
            toast(api.state().cruiseActive ? _t('其余战利品已存入收纳箱') : _t('其余战利品已存入仓库'));
          }
          paint();
          statusClock = setInterval(() => { if (!fighting && !document.hidden) missionInfo(true); }, 10000);
          return;
        }
        if (!images.people) { sheet('foes', 'foes.png'); sheet('advfoes', 'advfoes.png'); sheet('advcamp', 'advcamp.png'); sheet('props', 'advprops.png'); sheet('people', 'people.png'); }
        shown = true; sync(); paint(); last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(draw);
      },
      close() { if (statusClock != null) { clearInterval(statusClock); statusClock = null; } shown = false; path = []; if (step) { step = null; look(); } cancelAnimationFrame(raf); if (lit) saveMap(true); },
      renderEquip, renderSkillTree, forgetTree, treeNext, tasteOf, statLine, rankOf, sites, sitesOf, icon: api.icon, startRuinRoute, frenzy, settle, giveGear, fighter, attackInfo, skillInfo, gearDiff, hardness, busy: () => fighting,
      dump() { sync(); return { seed: seedNow, lit: lit.dump() }; },
      leave(map) { left = true; if (map) { try { localStorage.setItem(MAP_KEY, JSON.stringify(map)); } catch {} } },
      restore(map) {
        fighting = false; card = null; $('advStage').innerHTML = '';
        if (map && map.seed === adv().seed) { try { localStorage.setItem(MAP_KEY, JSON.stringify(map)); } catch {} }
        seedNow = null; lit = null; step = null;
      },
      test: { tap, get w() { return w; }, get lit() { return lit; }, get card() { return card; }, get path() { return path; }, thingAt, visible, pitch, fold, travel, stamina, pickCell, setTrigger, putSkill, loadout, slots, toggleLock, isLocked, spareGear, set gearPick(v) { gearPick = v; }, set storePick(v) { storePick = v; }, storeView, makeView, waiting, gearCount, settleGear, reforge, panPanel, sweepGear, savePreset, loadPreset, dropPreset, saveSkillPreset, loadSkillPreset, dropSkillPreset, skillPresetNow, packBox, eat, upgradeCamp, waitLeft, ringFor, learn, resetTree, blocked, rankOf, craftEquip, equipItem, unequipSlot, salvageParts, salvageGear, uselessGear, isNew, seeGear }
    };
  }
  const presetName = value => Array.from(typeof value === 'string' ? value.trim() : '').slice(0, 12).join('');
  const named = value => presetName(value) ? { name: presetName(value) } : {};
  const fresh = () => ({ seed: Math.floor(Math.random() * 2 ** 31), x: 0, y: 0, locked: [], done: {}, loot: {}, gold: 0, sta: RULES.stamina, staAt: Date.now(), bento: [], camp: { lv: 1, up: false, x: 0, y: 0, packedAt: 0 }, sent: { day: 0, n: 0 }, skills: [{ on: 'combo3', ids: ['torch', 'hands'] }, ...[1, 2, 3].map(() => ({ on: 'combo3', ids: [] }))], presets: [], skillPresets: [], tree: { torch: 1, hands: 1 }, free: 2, bxp: 0, equip: {}, gearInv: {}, panTraits: Array(global.RIFT_DATA?.PAN_SLOTS || 2).fill(null), sweepAuto: 0, autoAll: true, equipBag: [], gearWait: [], newGear: [] });
  // Until v13.33 there were five slots of one skill each, { id, on }. They keep their order and trigger as far as slots are open;
  // the skills that are left join those slots in turn, so none of them stops working.
  function slotList(list, open) {
    const out = Array.from({ length: SLOT_RULES.most }, () => ({ on: 'combo3', ids: [] })), seen = new Set(), fresh = id => SKILLS[id] && !seen.has(id) && !!seen.add(id);
    if (list.some(k => k?.id)) list.filter(k => k && TRIGGERS[k.on] && fresh(k.id)).forEach((k, i) => { const s = out[i % open]; if (i < open) s.on = k.on; s.ids.push(k.id); });
    else list.forEach((k, i) => {
      if (!k) return;
      const targetIdx = i < out.length ? i : Math.max(0, Math.min(open, out.length) - 1);
      const s = out[targetIdx];
      if (i < out.length && TRIGGERS[k.on]) s.on = k.on;
      if (Array.isArray(k.ids)) s.ids.push(...k.ids.filter(fresh));
    });
    return out;
  }
  // Pieces of gear the player has not tapped yet ([uid of a random-affix piece, or the id of a made one]) carry a 新 tag. A save from before has no list: nothing in it is new.
  const GEAR_ROOM = 99;
  const markNew = (a, id) => { if (!Array.isArray(a.newGear)) a.newGear = []; if (!a.newGear.includes(id)) a.newGear.push(id); };
  // Every way to get a made piece goes through here: crafting, gifts of the main quest, rare finds.
  function gainGear(a, id) { a.gearInv[id] = id === 'star_pan' ? 1 : (a.gearInv[id] || 0) + 1; markNew(a, id); }
  function normalize(a) {
    if (!a || !Number.isInteger(a.seed)) return fresh();
    const base = fresh(), n = { ...base, ...a }, obj = v => v && typeof v === 'object' && !Array.isArray(v);
    if (!Number.isInteger(n.x) || !Number.isInteger(n.y)) n.x = n.y = 0;
    if (n.trip?.loot) { n.loot = n.trip.loot; n.gold = n.trip.gold; }       // v13.0 to v13.2: a trip counted in steps
    delete n.trip;
    for (const k of ['done', 'loot']) if (!obj(n[k])) n[k] = {};
    for (const k of ['gold', 'sta', 'staAt']) if (!Number.isFinite(n[k])) n[k] = base[k];
    if (!Array.isArray(n.bento)) n.bento = [];
    const RD = global.RIFT_DATA, counts = (v, ok) => Object.fromEntries(Object.entries(obj(v) ? v : {}).filter(([k, c]) => ok(k) && Number.isFinite(c) && c > 0).map(([k, c]) => [k, Math.trunc(c)]));
    n.equipBag = Array.isArray(a.equipBag) ? a.equipBag.filter(x => x && typeof x.uid === 'string' && (!RD?.EQUIP_ITEMS || RD.EQUIP_ITEMS[x.baseId])).map(x => RD?.cutGear ? RD.cutGear(x) : x) : [];
    n.gearWait = Array.isArray(a.gearWait) ? a.gearWait.filter(x => x && typeof x.uid === 'string' && !n.equipBag.some(y => y.uid === x.uid) && (!RD?.EQUIP_ITEMS || RD.EQUIP_ITEMS[x.baseId])).map(x => RD?.cutGear ? RD.cutGear(x) : x) : [];
    n.equip = Object.fromEntries(Object.entries(obj(n.equip) ? n.equip : {}).filter(([slot, id]) => !RD?.EQUIP_ITEMS || RD.EQUIP_ITEMS[id]?.slot === slot || n.equipBag.some(x => x.uid === id && x.slot === slot)));
    n.gearInv = counts(n.gearInv, k => !RD?.EQUIP_ITEMS || RD.EQUIP_ITEMS[k]);
    n.locked = [...new Set(Array.isArray(a.locked) ? a.locked : [])].filter(id => typeof id === 'string' && (n.equipBag.some(x => x.uid === id) || n.gearInv[id] || Object.values(n.equip).includes(id)));
    n.newGear = [...new Set(Array.isArray(a.newGear) ? a.newGear : [])].filter(id => typeof id === 'string' && (n.gearInv[id] || n.equipBag.some(x => x.uid === id)));
    delete n.combatInv; delete n.primed;                                     // quick items, until v13.50: paid back in normalizeExplore
    n.camp = { ...base.camp, ...(obj(n.camp) ? n.camp : {}) }; n.camp.lv = Math.min(CAMPS.length, Math.max(1, Math.trunc(n.camp.lv) || 1));
    if (!Number.isInteger(n.camp.x) || !Number.isInteger(n.camp.y)) n.camp.up = false;
    n.skills = slotList(Array.isArray(a.skills) ? a.skills : base.skills, slotsAt(combatLevelInfo(a.bxp || 0).lv));
    n.skillPresets = (Array.isArray(a.skillPresets) ? a.skillPresets : []).filter((p, i, all) => p && Number.isInteger(p.no) && Array.isArray(p.skills) && all.findIndex(q => q?.no === p.no) === i)
      .map(p => ({ ...named(p.name), no: p.no, skills: slotList(p.skills, SLOT_RULES.most) })).filter(p => p.skills.some(k => k.ids.length)).slice(0, 8);
    n.presets = (Array.isArray(a.presets) ? a.presets : []).filter((p, i, all) => p && Number.isInteger(p.no) && obj(p.equip) && all.findIndex(q => q?.no === p.no) === i).slice(0, 8)
      .map(p => ({ ...named(p.name), no: p.no, equip: Object.fromEntries(Object.entries(p.equip).filter(([place, id]) => typeof id === 'string' && (!RD?.EQUIP_SLOTS || RD.EQUIP_SLOTS.some(sl => sl.id === place)))) }));
    const ownsPan = n.equip.handR === 'star_pan' || !!n.gearInv.star_pan;
    if (ownsPan) {
      if (!n.locked.includes('star_pan')) n.locked.push('star_pan');
      if (n.equip.handR === 'star_pan') delete n.gearInv.star_pan;
      else n.gearInv.star_pan = 1;
    }
    const panSlots = RD?.PAN_SLOTS || 2;
    n.panTraits = ownsPan ? (RD?.panTraitsList?.(a.panTraits ?? a.panTrait) || Array(panSlots).fill(null)) : Array(panSlots).fill(null);
    n.sweepAuto = [0, 2, 3, 4, 5].includes(a.sweepAuto) ? a.sweepAuto : 0;
    n.autoAll = typeof a.autoAll === 'boolean' ? a.autoAll : !n.sweepAuto;
    delete n.panTrait; delete n.panVersion;
    const r = n.route;
    if (!r || !Array.isArray(r.events) || r.events.length < 3 || r.events.length > 5 ||
        !r.events.every(e => EVENTS.includes(e)) || !Number.isInteger(r.index) || r.index < 0 || r.index >= r.events.length ||
        !Number.isInteger(r.foe) || !FOES[r.foe]) delete n.route;
    else if (!(Number.isInteger(r.level) && r.level >= 1 && r.level <= 5)) delete r.level;
    n.sent = { ...base.sent, ...(obj(n.sent) ? n.sent : {}) };
    if (!('tree' in a)) delete n.tree, delete n.free, delete n.bxp;        // grow() builds it from the tools the save owns
    return n;
  }
  global.RIFT_ADVENTURE = { create, world, fog, hash, dayOf, fresh, normalize, gainGear, grow, pointsLeft, combatLevelInfo, xpForCombatLevel, rateBattle, TAP_STEPS, tapBonus, tapLoot, ringFor, FIGHT_LOOT, fightXp, bossGold, bossXp, BOSS_SOLACE, bossSolace, GEAR_BEST, BOSS_EXTRA: EXTRA, BOSS_LIMIT, BOSS_ENERGY, SWEEP, RATING_MULT, RATING_GEAR, sweepOpen, bossesBeaten, normalBeaten,sweepHanded, weekNow, sweepPay, bossPay, GRADES, bossKey, bossBeaten, plays, mixBoss, foePress, foeBreak, venomTick, VENOM, FOES, MIMIC, LANDS, RULES, CAMPS, SKILLS, PLATE, TRIGGERS, ELEMENTS, REACTIONS, SLOT_RULES, SKILL_HIT, ATTACK, attackOf, slotsAt, allChance, TREE, TREE_RULES, BRANCHES, SLOW, battle, rollRoute, BOSSES };
})(typeof window !== 'undefined' ? window : globalThis);
