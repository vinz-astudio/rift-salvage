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

