// The main quest of a new player, one set for each of the first four levels of the diner (D.FEATURE_LEVEL): the opening in the diner, then the factory, the expedition and the staff.
// A set begins when its feature opens and is not shown before. Each goes at its own pace, in its own scene, and ends with a pack of gold, energy and materials.
// Steps with `rest` belong to the diner, whatever their set. The order of the ids is kept in GUIDE_SETS (src/app/05-defaults-migration.js) too, for older saves.
// A bar above the dock says what to do now, a ring shows the key to press, a card explains why, and a list shows all sets.
// Rewards are what the next step of the same set needs, so nobody is stuck and nobody is sent to another scene for it.
// app.js counts what was done (noteGuide, state.guide.n); this file only reads it, so steps may be done early or in any way.
(function () {
  'use strict';
  const G = window.RIFT_GAME;
  if (!G) return;
  const { D, COIN } = G, $ = id => document.getElementById(id), S = () => G.state;
  const n = type => S().guide.n[type] || 0, has = sel => document.querySelector(sel), name = id => D.ITEMS[id].name;
  const POT = 'boil_pot', RANGE = 'f_gas_range', TABLE = 'f_scrap_table', MOSS = 'f_potted_moss', SPAM = 'canned_spam', FIRST = ['blue_corn', 'deer_mushroom'], SEASON = ['deer_mushroom', 'ash_salt'], SOUP = ['ash_bamboo', 'ash_salt'], CAP = ['glow_spore_cap', 'ash_salt'];

  // ---- Where the player has to press next. Each returns [selector or '', what to do].
  const toScene = (key, where) => ['#' + key, _t`点下方的「${where}」`];
  const DINER = _t('餐厅'), TRIP = _t('探险'), FARM = _t('培育');
  // The way to a page of a window: scene, window key, tab.
  function toPage(scene, key, win, page, winName, pageName) {
    if (G.editMode) return ['#btnBuildDone', _t('先点「完成」，收起布置')];
    if (scene === 'rest' && G.mainMode !== 'rest') return toScene('btnModeRest', DINER);
    if (scene === 'trip' && !['hub', 'map', 'ar'].includes(G.mainMode)) return toScene('btnModeMap', TRIP);
    if (G.window !== win) return ['#' + key, _t`点「${winName}」`];
    if (page && G.page !== page) return [`[data-page="${win}:${page}"]`, _t`点上面的「${pageName}」`];
    return null;
  }
  const leaveWindow = () => G.editMode ? ['#btnBuildDone', _t('先点「完成」，收起布置')] : G.covered ? ['#closeDrawer', _t('先关上这个窗口')] : null;
  // A recipe that was given or found is off the menu at first, and with nothing on the menu no guest ever comes.
  const onSale = () => S().dishes.some(d => S().menu[d.id]?.active), hired = role => S().staff.some(x => x.role === role);
  const short = cost => _t`还差 ${D.money(Math.max(0, cost - Math.floor(S().gold)))} 金币，客人结账就有`;

  // foods: what to put in; way: the technique to use.
  function toDish(foods = FIRST, way0 = 'flame') {
    const way = toPage('rest', 'btnMenu', 'menu', 'lab', _t('菜单设计'), _t('菜品实验'));
    if (way) return way;
    // Seasonings are picked once the lab has taught them (D.LAB_STEPS).
    if (G.labStep() < 2) foods = foods.filter(id => !D.isSpice(id));
    const pot = S().labDraft?.pot || [], steps = S().labDraft?.steps || [], food = pot.filter(it => !D.isSpice(it.id));
    if (has('#btnNewCook')) return ['#btnNewCook', _t('点「再做一道」')];
    if (has('#btnServeDish')) return ['#btnServeDish', _t('点「出菜」，菜就写进菜单')];
    if (has('#btnMethodBack')) return [`[data-way="${way0}"]`, _t`选「${D.LAB_METHODS[way0].name}」`];
    if (has('#btnPickDone')) {
      const next = foods.find(id => !pot.some(it => it.id === id) && S().vault[id] > 0);
      return next && (D.isSpice(next) || food.every(it => foods.includes(it.id))) ? [`[data-pick="${next}"]`, _t`放 1 份「${name(next)}」`] : food.length ? ['#btnPickDone', _t('点「放好了」')] : ['.pick-add', _t('选一样食材')];
    }
    if (has('#btnLabRun.running')) return ['#btnLabRun', _t('变成「香熟」就马上停火！')];
    if (!food.length) return ['#btnLabAdd', _t('先往锅里放食材')];
    // The diner cooks from the same stock and may have used the seasoning before the fire was lit.
    const salt = foods.find(id => D.isSpice(id) && !pot.some(it => it.id === id) && S().vault[id] > 0);
    if (!steps.length && salt) return ['#btnLabAdd', _t`还缺「${name(salt)}」，点这里放进去`];
    const done = Math.max(...food.map(it => it.h / D.labLimit(it)));
    // With one step to a dish, a pot begun with another technique starts over.
    if (!steps.includes(way0) && steps.length && G.labStep() < 4) return ['#btnLabReset', _t('这道菜换手法，要点两下「重来」')];
    if (!steps.includes(way0) && done < .86 && has('#btnLabMethod b') && has('#btnLabMethod b').textContent !== D.LAB_METHODS[way0].name) return ['#btnLabMethod', _t`点「换手法」，选「${D.LAB_METHODS[way0].name}」`];
    if (!steps.length) return ['#btnLabRun', way0 === 'flame' ? _t('点一下开火，约 1 秒后再点一下停火') : _t('点一下开火，约 4 秒后再点一下停火')];
    if (done >= .86) return ['#btnLabReset', _t('烧焦了，没关系。点两下「重来」')];
    if (done < .42 && food.every(it => it.off)) return [`[data-in="${pot.indexOf(food[0])}"]`, _t('点「放一旁」，让它参加这一步')];
    if (done < .42) return ['#btnLabRun', _t('还没熟，再开火一下')];
    return ['#btnLabServe', _t('熟了，点「出菜」')];
  }
  // ---- The factory. Its sheet shows one thing at a time: `mine` is a key that only the wanted one has.
  const plots = () => S().farm || [], QUICK = 'rust_potato', CORN = D.FARM.free;
  function toSheet(mine, key, text) {
    if (G.editMode) return leaveWindow();
    if (G.mainMode !== 'farm') return toScene('btnFarm', FARM);
    if ($('farmSheet').hidden) return [key, text];
    return has(mine) ? null : ['#closeFarm', _t('先关上这个窗口')];
  }
  // Something in a plot: `crop` when it can be planted, else whatever can.
  function toSow(crop, plot = '.plot.fallow', text = _t('点空着的地块')) {
    const way = toSheet('#farmTab-plant', plot, text);
    if (way) return way;
    if (has('.batch-choice.picked') && has('#farmGo:not(:disabled)')) return ['#farmGo', _t('点下面的按钮，开始培育')];
    if (has(`#grow-${crop}:not(:disabled)`)) return [`#grow-${crop}`, _t`选「${name(crop)}」`];
    return has('#farmTab-plant.on') ? ['.batch-choice:not(:disabled)', _t('选一样想种的食材')] : ['#farmTab-plant', _t('点「菌植」')];
  }
  function toReap() {
    if (G.mainMode === 'farm' && $('farmSheet').hidden && !has('.plot.ripe') && has('.plot.fallow')) return toSow(QUICK);
    if (G.mainMode === 'farm' && has('#farmTab-plant') && !$('farmSheet').hidden && !has('.plot.ripe')) return toSow(QUICK);
    return toSheet('#none', has('.plot.ripe') ? '.plot.ripe' : '', has('.plot.ripe') ? _t('点熟了的作物，收进仓库') : _t('等作物成熟，再点它收下'));
  }
  const toFix = () => (S().vault.scrap_wire || 0) < 1 && plots().length === 2 ? ['', _t('还差 1 条废电线，「交换订单」能换到')] : toSow(CORN, '#plot' + plots().length, _t('点标着 🔧 的地块'));
  const toFarmUp = () => toSheet('#farmUpgrade', '#farmUp', _t('点右上角的工厂等级')) || (has('#farmUpgrade:not(:disabled)') ? ['#farmUpgrade', _t('点「升级工厂」')] : ['', _t('零件不够，「交换订单」能换到')]);
  function toHelper() {
    const gold = D.FARM.helper.hire[0].gold;
    if (S().gold < gold) return ['', short(gold)];
    return toSheet('#hireHelper', '#farmHelpers', _t('点「帮手设置」')) || (has('#hireHelper:not(:disabled)') ? ['#hireHelper', _t('点「请一位帮手」')] : ['', _t('零件不够，「交换订单」能换到')]);
  }
  function toRobot() {
    const i = plots().findIndex(p => p.end > Date.now() && !p.auto && D.ITEMS[p.id].tier <= D.FARM.helper.upTo[(S().farmLv || 1) - 1] && !D.growPlan(p.id).quick);
    if (i < 0) return G.mainMode === 'farm' && !has('.plot.fallow') && has('.plot.ripe') ? toReap() : toSow(CORN);
    return toSheet('#robotKey', '#plot' + i, _t('点一块正在生长的地')) || ['#robotKey', _t('点「交给帮手」')];
  }
  function toSwap() {
    if (has('#farmTab-plant') && !$('farmSheet').hidden) return toSow(CORN);
    const ready = has('[id^="swap-"]:not(:disabled)');
    if (G.mainMode === 'farm' && has('.plot.ripe') && !($('farmSheet').hidden ? false : ready)) return toReap();
    const way = toSheet('#orderTab-swap', '#farmOrders', _t('点「订单需求」'));
    if (way) return way;
    if (!has('#orderTab-swap.on')) return ['#orderTab-swap', _t('点「交换订单」')];
    return ready ? ['[id^="swap-"]:not(:disabled)', _t('养料够了，点「交换」')] : ['', _t('养料不够，点「去种」或等厨房做菜')];
  }
  // role: whom this step asks for. Anyone else is no help then.
  function toHire(role = '') {
    const way = toPage('rest', 'btnRest', 'rest', 'hire', _t('运作经营'), _t('人才招聘'));
    const list = (S().staffMarket?.list || []).filter(x => !x.hired && (!role || x.role === role)), pay = list.filter(x => x.hireFee <= S().gold);
    if (list.length && !pay.length) return ['', short(Math.min(...list.map(x => x.hireFee)))];
    if (way) return way;
    const one = pay.find(x => x.role === 'chef') || pay[0];
    return one ? [`[data-hire="${one.id}"]`, _t`聘请「${one.name}」`] : ['', _t('等下一批人来应聘')];
  }
  function toPot() {
    const u = D.UTENSILS.find(x => x.id === POT), lacks = Object.entries(u.cost).filter(([id, k]) => (S().vault[id] || 0) < k);
    if (S().gold < u.goldCost) return ['', short(u.goldCost)];
    const way = toPage('rest', 'btnKitchen', 'kitchen', lacks.length ? 'market' : 'tools', _t('后厨管理'), lacks.length ? _t('食材市场') : _t('厨具管理'));
    if (way) return way;
    if (lacks.length) return ['[data-order-tab="1"]', _t`在「指定订货 › 杂物」订「${name(lacks[0][0])}」`];
    return [`[data-make="${POT}"]`, _t`打造「${u.name}」`];
  }
  function toPlace(tab, tabName, id) {
    if (!G.editMode) {
      if (G.mainMode !== 'rest') return toScene('btnModeRest', DINER);
      return leaveWindow() || ['#btnEditLayout', _t('点右下角的「布置」')];
    }
    // A piece that stays selected after a drop shows its own card: only the card of the wanted piece is aimed at.
    if (has(`#buildTray .ready[data-tray="${id}"]`)) return ['#buildTray .ready', _t('按住这张卡片，拖进餐厅')];
    if (has(`#buildTray [data-tray="${id}"]`) && has('#buildPlace:not(:disabled)')) return ['#buildPlace', _t('点「摆放」')];
    if (has(`#buildTray [data-tray="${id}"]`) && has('#buildGet:not(:disabled)')) return ['#buildGet', _t('点「制作」，做一件')];
    if (!has(`[data-build="${tab}"].active`)) return [`[data-build="${tab}"]`, _t`点「${tabName}」`];
    return [`#buildBody [data-card="${id}"]`, _t`点「${D.FURNITURE.find(f => f.id === id).name}」`];
  }
  // A result card lies over the scene: it is read first.
  const cardOpen = () => [...document.querySelectorAll('.loot-card')].some(x => x.offsetParent);
  function toCruise() {
    if (cardOpen()) return ['', _t('看完结果，点卡片上的按钮')];
    if (G.mainMode === 'ar' && S().ambush) return has('#fight') ? ['#fight', _t('遇到袭击了！点「迎战」，或「逃离」')] : ['', _t('遇到袭击了！')];
    if (G.editMode) return leaveWindow();
    if (!['hub', 'map', 'ar'].includes(G.mainMode)) return toScene('btnModeMap', TRIP);
    if (G.covered) return leaveWindow();
    if (G.mainMode !== 'ar') return ['#expedition', S().cruiseActive ? _t('点「继续巡航」') : _t('点「巡航探索」的「出发」')];
    if (!S().cruiseActive) return ['#btnDepartCruise', _t('点「出发巡航」，不花能源')];
    return null;
  }
  function toCatch() {
    const way = toCruise();
    if (way) return way;
    if (has('#stageBox .cand')) return ['#stageBox .cand', _t('选一个想抓的')];
    if (G.radar) return has('.echo') ? has('#btnExploreHole:not(:disabled)') ? ['#btnExploreHole', _t('点「开过去」')] : ['.echo', _t('挑一道回音')] : has('.driving') ? ['#btnExploreHole', _t('车正开过去')] : ['#mainScanPad', _t('点「扫描附近」，看看周围有什么')];
    const rift = '.rift-hole:not(.portal-merchant):not(.portal-ruin)';
    if (has('#btnExploreHole:not(:disabled)') && has('#stageBox .hole-readout')) {
      return has('#stageBox .hole-readout.odd') ? [rift, _t('点一个 🌀 裂隙，把它转到中间')] : ['#btnExploreHole', _t('准星锁定了，点「进入裂隙」')];
    }
    if (has(rift)) return [rift, _t('点一个 🌀 裂隙，把它转到中间')];
    return ['#mainScanPad', _t('点「扫描」，找附近的次元洞')];
  }
  function toHome() {
    const way = toCruise();
    if (way) return way;
    return S().boxes[0].length || S().boxGold ? ['#btnTeleBox', _t('点右上角的「传送」')] : toCatch();
  }
  // The first gold goes back into the next trip.
  function toBox() {
    if (G.window !== 'bag') return toCruise() || ['#btnBag', _t`点右上角的「${_t('收纳')}」`];
    return S().gold < 90 ? ['', short(90)] : ['#btnAddCol', _t('点「加 1 列」')];
  }
  // A dish that is not on sale yet, switched on.
  function toSell() {
    const one = S().dishes.find(d => !S().menu[d.id]?.active);
    return toPage('rest', 'btnMenu', 'menu', 'price', _t('菜单设计'), _t('菜单定价')) || (one ? [`[data-toggle-dish="${one.id}"]`, _t('点「暂停贩卖」，换成「贩卖中」')] : ['', '']);
  }
  // Guests come by themselves.
  function toGuests() {
    if (!onSale() && G.featureOpen('kitchen')) return toSell();
    if (G.mainMode === 'farm' && !$('farmSheet').hidden) return ['#closeFarm', _t('先关上这个窗口')];
    if (G.editMode) return leaveWindow();
    return G.mainMode !== 'rest' ? toScene('btnModeRest', DINER) : leaveWindow() || ['', _t('客人正在过来，看看店里')];
  }
  // One trip home costs energy, so only a full box is sent before all are caught.
  const toHaul = () => S().staging?.length ? toHome() : toCatch();
  function toBoss() {
    if (G.editMode) return leaveWindow();
    if (G.mainMode !== 'hub') return ['#btnModeMap', _t`点下方的「${TRIP}」`];
    if (has('#advCard:not([hidden])')) return ['', _t('看完战果，点「完成」或「继续」')];
    return leaveWindow() || ['.raid-keys', _t('先点「练习」试手感，再点「挑战」')];
  }
  function toSkill() {
    if (!canLearn()) { const go = toBoss(); return go[0] === '.raid-keys' ? [go[0], _t('还没有技能点。挑战首领升到战斗 Lv.2')] : go; }
    const way = toPage('trip', 'btnCamp', 'skills', 'tree', _t('技能配置'), _t('技能树'));
    if (way) return way;
    // A new skill rather than a better old one, so that there is something to put in a slot next.
    const fresh = G.learnable().filter(id => !S().adv.tree[id]), pick = has('.tree-node.pick')?.dataset.node, near = fresh.find(id => has(`[data-node="${id}"]`));
    if (near && !fresh.includes(pick)) return [`[data-node="${near}"]`, _t('选一个还没学的技能')];
    if (fresh.length && !near) return [`[data-branch="${window.RIFT_ADVENTURE.TREE[fresh[0]].col}"]`, _t('点有红点的分支')];
    return has('#btnLearn:not(:disabled)') ? ['#btnLearn', _t('点「学会」或「升级」')] : has('.tree-node.todo') ? ['.tree-node.todo', _t('点一个亮着的技能')] : ['[data-branch].todo', _t('点有红点的分支')];
  }
  const canLearn = () => G.learnable().length > 0;
  const upCost = ([key, u]) => { const lv = S().upgrades[key]; return lv < u.max ? Math.round(u.baseCost * Math.pow(u.mult, key === 'decor' ? lv : lv - 1)) : Infinity; };
  function toBuy() {
    const way = toPage('rest', 'btnKitchen', 'kitchen', 'market', _t('后厨管理'), _t('食材市场'));
    if (way) return way;
    // This hour's market may hold none of what the menu needs. Then it is ordered.
    // The key lies in a fold, which is closed at first: then the light is on its title.
    if (has('#btnBuyOnce:not(:disabled)')) return has('[data-fold="market"]:not([open]) #btnBuyOnce') ? ['[data-fold="market"] summary', _t('点开「按菜谱采购」')] : ['#btnBuyOnce', _t('点「按菜谱采购一次」')];
    if (!has('[data-order-tab="1"].on')) return ['[data-order-tab="1"]', _t('这一轮没有要的，点「指定订货」')];
    if (!has('[data-order-cat="menu"].on')) return ['[data-order-cat="menu"]', _t('点「菜谱需要」')];
    return has('[data-order-id]:not(:disabled)') ? ['[data-order-id]:not(:disabled)', _t('订一样菜单要用的食材')] : ['', _t('金币不够，等客人结账再来')];
  }
  function toStock() {
    const way = toPage('rest', 'btnKitchen', 'kitchen', 'stock', _t('后厨管理'), _t('素材库存'));
    return way || ['[data-stock]', _t('点一样素材，看它去哪里找')];
  }
  function toUpgrade(only = '') {
    const [key, u] = Object.entries(D.UPGRADES).filter(([id]) => !only || id === only).sort((a, b) => upCost(a) - upCost(b))[0], cost = upCost([key, u]);
    if (S().gold < cost) return ['', short(cost)];
    return toPage('rest', 'btnRest', 'rest', 'upg', _t('运作经营'), _t('餐厅升级')) || [`[data-upg="${key}"]`, _t`升级「${u.name}」`];
  }
  // A piece for a place that is still empty.
  const spareGear = () => { const a = S().adv, own = Object.keys(a.gearInv).filter(k => a.gearInv[k] > 0).map(id => [id, D.EQUIP_ITEMS[id].slot]).concat(a.equipBag.map(e => [e.uid, e.slot])); return own.find(([, slot]) => !a.equip[slot]) || null; };
  function toGear() {
    const one = spareGear(), way = toPage('trip', 'btnTrip', 'trip', one ? 'gear' : 'make', _t('装备属性'), one ? _t('装备配置') : _t('装备制作'));
    if (way) return way;
    if (!one) return has('[data-craft]:not(:disabled)') ? ['[data-craft]', _t('点「制作」')] : ['[data-new]', _t('选一件材料足够的装备来制作')];
    const key = `#gearPick [data-equip="${one[0]}"]`;
    return has(key) ? [key, _t('点「装备」，穿上它')] : [`[data-place="${one[1]}"]`, _t`点「${D.EQUIP_SLOTS.find(x => x.id === one[1]).name}」的格子`];
  }
  function toCraft() {
    const way = toPage('trip', 'btnTrip', 'trip', 'make', _t('装备属性'), _t('装备制作'));
    if (way) return way;
    return has('[data-craft]:not(:disabled)') ? ['[data-craft]', _t('点「制作」')] : ['[data-new="lid_shield"]', _t`选「${D.EQUIP_ITEMS.lid_shield.name}」`];
  }
  // Learned skills that are in none of the slots.
  const owned = () => Object.keys(S().adv.tree).filter(id => S().adv.tree[id] > 0), slotted = () => S().adv.skills.flatMap(k => k.ids);
  const idleSkill = () => owned().find(id => !slotted().includes(id));
  function toSlot() {
    const way = toPage('trip', 'btnCamp', 'skills', 'slots', _t('技能配置'), _t('技能设定'));
    if (way) return way;
    const key = `[data-put="0:${idleSkill()}"]`;
    return has(key) ? [key, _t('点新学的技能，放进格子')] : ['[data-slotpick="0"]', _t('点「增减技能」')];
  }
  function toDaily() {
    if (G.covered && G.window !== 'daily') return leaveWindow();   // its key lies under the open window
    const list = S().daily.quests.map((q, i) => ({ q, i })).filter(({ q }) => !q.claimed), ready = list.find(({ q }) => q.prog >= q.target);
    if (ready) return toPage('rest', 'btnDaily', 'daily', '', _t('每日')) || [`[data-dq="${ready.i}"]`, _t('点「领取」')];
    const near = list.sort((a, b) => b.q.prog / b.q.target - a.q.prog / a.q.target)[0];
    return ['', near ? near.q.desc + ` ${near.q.prog}/${near.q.target}` : _t('明天会有新的每日任务')];
  }
  const tables = () => S().layout.filter(f => D.FURNITURE.find(x => x.id === f.id)?.cat === 'table').length;
  function toFloor() {
    const next = D.FLOORS[S().floor + 1];
    if (S().gold < next.cost) return ['', short(next.cost)];
    const left = G.floorLeft();   // what has to be done first, besides the gold
    if (left) return left.count === 'harvest' ? toReap() : left.count === 'teleport' ? toHome() : ['', left.text];
    return toPage('rest', 'btnRest', 'rest', 'upg', _t('运作经营'), _t('餐厅升级')) || ['#btnExpand', _t('点「扩建」')];
  }

  // ---- The steps. done(): reached. why: the card. gold, items, energy, gear: the reward.
  // `ch` is the set: 0 the opening, then one set per scene. `pack` stands on the last step of a set and is given on top.
  // rest(): the step is done in the diner and shown there. The gold in all covers the first helper and about the first three floors, the energy about one day.
  const potted = () => S().layout.concat(S().front.items).some(f => f.id === MOSS);
  const spent = () => Object.values(S().adv.tree || {}).reduce((a, b) => a + b, 0) > 2;
  const CHAPTERS = [_t('开张第一天'), _t('餐厅经营'), _t('废土探险'), _t('培育工厂')];
  const STEPS = [
    { id: 'guest', ch: 0, title: _t('招待 2 位客人'), gold: 100, goal: 2, count: () => n('serve_customer'), next: toGuests, why: [
      _t('菜单上已经有三道菜，食材也备好了。客人会自己进门、点菜、付金币。'),
      _t('做菜、端菜、收桌子，老板都会自己动手。先看一会儿。')] },
    { id: 'table', ch: 0, title: _t('多摆一张餐桌'), gold: 100, done: () => tables() > 2 && !G.editMode, next: () => tables() > 2 ? leaveWindow() || ['', ''] : toPlace('table', _t('餐桌'), TABLE), why: [
      _t('桌子越多，同时用餐的客人越多。库存里已经有一张。'),
      _t('留出走道，让人走得到。')] },
    { id: 'moss', ch: 0, title: _t('摆一盆苔藓'), gold: 100, done: () => potted() && !G.editMode, next: () => potted() ? leaveWindow() || ['', ''] : toPlace('decor', _t('摆设'), MOSS), why: [
      _t('摆在店外，能招来更多客人；摆在店里，客人更有耐心。'),
      _t('材料已经有了，点「制作」做一盆，再选个位置摆上。')] },
    { id: 'upgrade', ch: 0, title: _t('升级一次餐厅设施'), gold: 150, done: () => Object.entries(D.UPGRADES).some(([key]) => S().upgrades[key] > (key === 'decor' ? 0 : 1)), next: () => toUpgrade(), why: [
      _t('出菜更快、客人更耐心、更省食材，选一项来升。'),
      _t('升级永久有效。先升「厨艺」，菜会更快做好。')] },
    { id: 'floor', ch: 0, title: _t('第一次扩建'), gold: 200, done: () => S().floor > 0, next: toFloor, why: [
      _t('店面变大，就能放更多桌子，也会开放新的玩法。'),
      _t('金币不够时先等客人结账。关掉游戏，餐厅也会照常营业。')], pack: { gold: 200, items: { blue_corn: 6, deer_mushroom: 6 } } },
    { id: 'hire', ch: 1, title: _t('请第一位厨师'), gold: 150, items: { pot_bottom: 1, rust_plate: 1 }, done: () => hired('chef'), next: () => toHire('chef'), why: [
      _t('客人多了，老板一个人忙不过来。'),
      _t('有了厨师，缺的食材会自动补买，也能开始做菜品实验。')] },
    { id: 'dish', ch: 1, title: _t('研究第一道自己的菜'), gold: 60, items: { blue_corn: 6, deer_mushroom: 6, ash_salt: 6 }, done: () => S().dishes.some(d => !d.isUR), next: () => toDish(), why: [
      _t('收藏的菜谱之外，你也能自己研究新菜。玉米和绒菇已经备好了。'),
      _t('放进锅里用火烤，变成「香熟」就停火。')] },
    { id: 'season', ch: 1, title: _t('做出 3 颗橘子的菜'), gold: 50, items: { deer_mushroom: 4, ash_salt: 3 }, done: () => G.labStep() >= 3, next: () => toDish(G.labStep() < 2 ? ['deer_mushroom'] : SEASON), why: [
      _t('味道合了，菜更好吃。绒菇爱咸。'),
      _t('绒菇加盐，用火烤到「香熟」。做出 3 颗橘子，就能学新手法。')] },
    { id: 'crew', ch: 1, title: _t('请一位服务员'), gold: 150, done: () => hired('waiter'), next: () => toHire('waiter'), why: [
      _t('服务员端菜、收桌子，客人就不用一直等。'),
      _t('没有合适的人，就等下一批来应聘。')] },
    { id: 'pot', ch: 1, title: _t('打造一口煮锅'), gold: 80, items: { ash_bamboo: 6, ash_salt: 3 }, done: () => S().unlockedUtensils.includes(POT), next: toPot, why: [
      _t('厨具越多，能做的菜越多。材料你已经有了。'),
      _t('打造煮锅，就能做水煮的菜。')] },
    { id: 'soup', ch: 1, tale: 'diner', title: _t('做一道水煮菜'), gold: 920, energy: 4, items: { ash_bamboo: 6, ash_salt: 6, glow_spore_cap: 6, monster_loin: 4, crystal_crab: 3, rad_chili: 3 }, done: () => S().dishes.some(d => d.methods?.includes('boil')), next: () => toDish(SOUP, 'boil'), why: [
      _t('菜单越丰富，客人越容易点到喜欢的。'),
      _t('竹笋加盐，手法换成「水煮炖煮」，慢慢加热。')] },
    // From here to level 5 it takes 45,000 gold: a few smaller things to reach on the way.
    { id: 'star', ch: 1, title: _t('做出 4 颗橘子的菜'), gold: 300, done: () => S().dishes.some(d => !d.isUR && d.edibleStars > 3), next: () => toDish(CAP), why: [
      _t('橘子越多，菜越好吃，也能卖得更贵。'),
      _t('食材旁写着它的「喜欢」。荧光孢子伞爱咸、爱焦：加盐，用火烤。')] },
    { id: 'cook', ch: 1, title: _t('把厨艺升到 3 级'), gold: 300, done: () => S().upgrades.chef > 2, next: () => toUpgrade('chef'), why: [
      _t('有了厨师，升级厨艺更划算，每道菜都做得更快。'),
      _t('客人等得短，评分就高。')] },
    { id: 'earn', ch: 1, title: _t('卖菜赚到 10000 金币'), gold: 400, goal: 10000, count: () => n('earn_gold'), next: () => ['', _t('餐厅会自己营业，去忙别的也行')], why: [
      _t('下一次扩建很贵，先存下第一笔。'),
      _t('多做几道高分的菜，把旧的换下来。关掉游戏，餐厅也会继续赚。')] },
    { id: 'floor4', ch: 1, title: _t('扩建到 5 级'), gold: 500, done: () => S().floor > 3, next: toFloor, why: [
      _t('到了 5 级，就能加好友，去看别人的餐厅。'),
      _t('一边存金币，一边去探险和培育，用更好的食材做菜。')], pack: { gold: 500, items: { titan_bone: 3, velvet_ear: 3, mutant_squid: 3 } } },
    { id: 'catch', ch: 2, title: _t('抓一份素材带回家'), gold: 100, done: () => n('teleport'), next: toHome, why: [
      _t('温室种不出来的食材，要出门去抓。'),
      _t('扫描附近，开过去，看准亮色区按「抓住！」，再「传送」回仓库。')] },
    { id: 'spend', ch: 2, title: _t('用赚到的金币加大收纳箱'), gold: 60, done: () => n('bigger_box'), next: toBox, why: [
      _t('餐厅赚的金币，投回探险和培育，食材就会更多更好。'),
      _t('先给收纳箱加 1 列，下次探险能带更多回家。')] },
    { id: 'gear', ch: 2, title: _t('穿上一件装备'), gold: 100, gear: ['scrap_helm'], done: () => Object.keys(S().adv.equip).length > 0, next: toGear, why: [
      _t('穿上铁铲，攻击力更高。'),
      _t('打首领会掉更好的装备。')] },
    { id: 'boss', ch: 2, title: _t('挑战一次首领'), gold: 150, energy: 4, done: () => n('boss'), next: toBoss, why: [
      _t('指针转到彩色区时按「左击」或「右击」，越亮伤害越高。'),
      _t('连续两圈不出手会被打。先练习，不花能源。')] },
    { id: 'daily', ch: 2, rest: () => S().daily.quests.some(q => !q.claimed && q.prog >= q.target), title: _t('领一次每日奖励'), gold: 150, done: () => n('daily'), next: toDaily, why: [
      _t('每天 4 个任务，平常玩就会完成。'),
      _t('奖励有金币、经验和传送能源。')] },
    { id: 'floor3', ch: 2, rest: () => true, title: _t('扩建到 4 级'), gold: 100, done: () => S().floor > 2, next: toFloor, why: [
      _t('到了 4 级，就能请厨师和服务员来帮忙。'),
      _t('扩建的金币，来自客人和探险带回来的素材。')] },
    { id: 'skill', ch: 2, title: _t('学一个技能'), gold: 120, done: spent, next: toSkill, why: [
      _t('战斗升级就有技能点，技能会自动放出来。'),
      _t('学错了可以免费重置。')] },
    { id: 'slot', ch: 2, title: _t('把技能放进格子'), gold: 120, energy: 2, items: { pot_bottom: 1, rust_plate: 1 }, done: () => !idleSkill() || slotted().some(id => !['torch', 'hands'].includes(id) && owned().includes(id)), next: toSlot, why: [
      _t('技能放进格子，战斗时才会用上。'),
      _t('战斗等级越高，格子越多。')] },
    { id: 'craft', ch: 2, title: _t('亲手做一件装备'), gold: 150, done: () => n('craft'), next: toCraft, why: [
      _t('杂物能做装备，锅盖盾的材料已经有了。'),
      _t('用不上的装备可以拆解，拿回材料。')] },
    { id: 'win', ch: 2, title: _t('打赢一场战斗'), gold: 150, done: () => n('win_fight'), next: toBoss, why: [
      _t('先挑「简单」，穿好装备再上。'),
      _t('首领各有克制的打法，多练几次就熟。')] },
    { id: 'haul', ch: 2, title: _t('一共抓到 5 份素材'), gold: 150, goal: 5, count: () => n('capture'), next: toHaul, why: [
      _t('多抓一些再「传送」，更省能源。大的素材占格子多。'),
      _t('越稀有的素材，卖出的菜越贵。')], pack: { gold: 400, energy: 6, gear: ['radio_ring'], items: { titan_bone: 3, velvet_ear: 3, mutant_squid: 3 } } },
    { id: 'first', ch: 3, title: _t('收下温室的玉米'), gold: 60, done: () => n('harvest'), next: toReap, why: [
      _t('在培育种出来的食材，就是餐厅的货源。'),
      _t('点熟了的玉米，收进仓库。')] },
    { id: 'sow', ch: 3, title: _t('种一次速生作物'), gold: 60, done: () => n('plant'), next: () => toSow(SPAM), why: [
      _t('速生作物 15 秒就熟，适合急用。午餐肉就是店里要用的食材。'),
      _t('别的作物慢，但收得多，不玩时也会长。')] },
    { id: 'range', ch: 3, rest: () => true, title: _t('把煤气灶摆进店里'), gold: 100, done: () => S().layout.some(f => f.id === RANGE) || (n('place_furniture') && !S().furnitureInv[RANGE]), next: () => toPlace('stove', _t('炉灶'), RANGE), why: [
      _t('有了煤气灶，才能卖香煎的菜。新菜谱正好用得上。'),
      _t('位置可以随时再改。')] },
    { id: 'sell', ch: 3, rest: () => true, title: _t('把新菜谱放上菜单'), gold: 100, done: () => S().dishes.filter(d => S().menu[d.id]?.active).length > 3 || !S().dishes.some(d => !S().menu[d.id]?.active), next: toSell, why: [
      _t('扩建时送的菜谱，点一下就开始卖。'),
      _t('菜单越丰富，客人越容易点到喜欢的。价钱也在这里改。')] },
    { id: 'pantry', ch: 3, rest: () => true, title: _t('看看还有多少食材'), gold: 80, done: () => n('stock_look'), next: toStock, why: [
      _t('「素材库存」写着每样还有几份、多久会用完。'),
      _t('先收集最快用完的那一类，就不会断货。')] },
    { id: 'stock', ch: 3, rest: () => true, title: _t('补满厨房的食材'), gold: 120, done: () => n('recipe_buy'), next: toBuy, why: [
      _t('缺料时客人点不到菜，会不高兴地离开，评分就会降。'),
      _t('先看「按菜谱采购」，市场没有的再去订。自己种的不用花钱。')] },
    { id: 'floor2', ch: 3, rest: () => true, title: _t('扩建到 3 级'), gold: 100, done: () => S().floor > 1, next: toFloor, why: [
      _t('到了 3 级，就能出门探险。'),
      _t('等金币的时候，去培育多种几样，食材就不用花钱买。')] },
    { id: 'reap', ch: 3, title: _t('一共收获 3 次'), gold: 100, items: { scrap_wire: 2 }, goal: 3, count: () => n('harvest'), next: toReap, why: [
      _t('熟了不会枯萎，什么时候收都行。'),
      _t('几块地都熟了，用下面的大按钮一次收完。')] },
    { id: 'fix', ch: 3, title: _t('修好一块新地'), gold: 100, items: { rust_plate: 6, scrap_wire: 4, broken_glass: 3 }, done: () => plots().length > 2, next: toFix, why: [
      _t('地越多，同时种的越多。'),
      _t('用废电线修好废墟，顺手种上玉米。')] },
    { id: 'level', ch: 3, title: _t('升级培育工厂'), gold: 1500, items: { scrap_wire: 4, rust_plate: 4 }, done: () => S().farmLv > 1, next: toFarmUp, why: [
      _t('等级越高，长得越快，能种的越稀有。'),
      _t('升级的零件已经有了。')] },
    { id: 'helper', ch: 3, title: _t('请一位帮手'), gold: 100, done: () => S().farmHelpers > 0, next: toHelper, why: [
      _t('帮手替你照看两块地。'),
      _t('金币和零件刚刚都给你了。')] },
    { id: 'robot', ch: 3, title: _t('把一块地交给帮手'), gold: 120, items: { blue_corn: 6, deer_mushroom: 6 }, done: () => plots().some(p => p.auto), next: toRobot, why: [
      _t('帮手会自动收获，再种上。'),
      _t('关掉游戏，他也会继续干活。')] },
    { id: 'swap', ch: 3, title: _t('完成一张交换订单'), gold: 300, done: () => n('swap'), next: toSwap, why: [
      _t('用养料换种不出来的零件。'),
      _t('不想做的订单，可以换一张。')], pack: { gold: 400, items: { old_battery: 3, copper_coil: 3, scrap_wire: 4 } } }
  ];
  const LAST = [
    _t('想扩建得更远，还要完成探险、培育或图鉴的目标。'),
    _t('看到红点就有事可做，不懂就点左上角的「？」。')];
  // Where each set goes on once the opening is over.
  const KEYS = ['', 'btnModeRest', 'btnModeMap', 'btnFarm'], NEXT = [
    [1, _t('请人帮忙、研究新菜')], [2, _t('抓食材、打首领、做装备')], [3, _t('自己种食材、添新菜')]];

  const ofChapter = ch => STEPS.filter(s => s.ch === ch), SETS = CHAPTERS.map((_, ch) => ofChapter(ch));
  const at = ch => S().guide.at[ch], over = ch => at(ch) >= SETS[ch].length;
  // A set begins with its feature.
  const OF = ['', 'staff', 'trip', 'farm'], begun = ch => !OF[ch] || G.featureOpen(OF[ch]), left = ch => begun(ch) && !over(ch);
  // The set that belongs here, or -1: the opening everywhere until it is over, then the one of this scene. In the diner: a set whose next step is done there, else the newest one that is not over.
  function here() {
    if (!over(0)) return 0;
    if (G.mainMode === 'rest') return [3, 2].find(ch => left(ch) && SETS[ch][at(ch)].rest?.()) ?? [1, 2, 3].find(left) ?? -1;
    const ch = { hub: 2, map: 2, ar: 2, farm: 3 }[G.mainMode];
    return ch && left(ch) ? ch : -1;
  }
  const step = () => SETS[here()]?.[at(here())];
  const active = () => { const g = S().guide; return !g.done && !g.off && !!step(); };
  const reached = s => s.count ? s.count() >= s.goal : !!s.done();
  // Nothing else is open that the player has to answer first.
  // A story of the diner (story.js) that is about to play, or is playing, goes first: no card, talk or bar of the quest comes in between.
  const calm = () => $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting && $('awayCard').hidden && $('advCard').hidden && !has('.merchant-modal.open:not(#guideModal)') && !window.RIFT_STORY?.busy();

  // ---- What is said the first time the way leads to a thing. aim: the selector of that step. Each line: [what it lights up, '' = the thing itself; the words].
  // '@.x' = the box .x the thing stands in; a * at the end of aim = whatever begins like that. in: only in these steps. Short lines, one idea each. Numbers come from the rules of the game.
  const TALKS = [
    { id: 'places', aim: '#btnFarm', in: ['first'], pages: [['', _t('「培育」开放了！自己种食材，比买的便宜。')], ['.mode-row', _t('以后开放的地方，也会出现在这一排。')]] },
    { id: 'plot', aim: '.plot.ripe', in: ['first'], pages: [['', _t('这是一块地。种下食材，过一会儿就熟。')], ['', _t('熟了不会枯萎，随时可以收，直接进仓库。')]] },
    { id: 'trip', aim: '#btnModeMap', in: ['catch'], pages: [['', _t('想要更多种类的食材，就要出门去抓。')]] },
    { id: 'cruise', aim: '#expedition', in: ['catch'], pages: [['', _t('巡航就是出门找食材，再带回家。')], ['', _t('路上还会遇到旅商和遗迹。')],
      ['#energyTop', _t`这是传送能源。把抓到的东西送回家，每次用 ${D.BOX_TELEPORT_COST} 点。`], ['#energyTop', _t`挑战首领也用它。每 6 小时补 ${D.ENERGY.add} 点，最多补到 ${D.ENERGY.most} 点。`], ['', _t('出发不花能源。点它，出门吧！')]] },
    { id: 'camera', aim: '#btnDepartCruise', when: () => !G.radar, pages: [['', _t('等会儿点出发，系统会问能不能用你的镜头。')], ['', _t('镜头会扫你身边的颜色和花纹，用来感应不同的次元洞和食材。')], ['', _t('画面只在手机里实时感应，不会拍照，也不会保存或上传。')], ['', _t('同意后就能开着实景巡航；就算不开启，也能正常游玩。')]] },
    { id: 'scan', aim: '#mainScanPad', when: () => !G.radar, pages: [['', _t('「扫描」会找出附近的次元洞。')], ['', _t('画面的颜色，会影响扫到哪一类食材。')]] },
    // The radar cruise, screen by screen. Not tied to a step: everybody hears it once (tour() below), also with the quest over or switched off.
    { id: 'radar', aim: '', in: [], when: () => S().cruiseActive && !has('#arView.driving, #arView.found') && (has('#arView.echoes') ? told('radarPick') : !has('.echo')) && !!find('#mainScanPad'), tour: true, pages: [['', _t('你坐在餐车里，靠这台雷达找东西。')], ['#mainScanPad', _t('点它扫描附近，找到的会变成回音。')], ['.radar-tune .drop-key', _t('想找哪一类，可以先在这里选。')], ['#mainScanPad', _t('办完一件事，车会自己再扫一次。')]] },
    { id: 'radarPick', aim: '', in: [], when: () => has('#arView.echoes'), tour: true, pages: [['.radar-list', _t('每道回音是一条线索，猜猜是什么。')], ['.radar-list', _t('颜色和波纹一样的，就是同一类。')], ['.radar-list .echo.asked', _t('带头像的回音，是委托要找的地方。')], ['#btnExploreHole', _t('点一道回音，再点这里开过去。')], ['.radar-plate .drop-key', _t('下次想找什么，在这里换。')]] },
    { id: 'rift', aim: '#btnExploreHole', when: () => !G.radar, pages: [['.hole-readout', _t('对准画面中间的次元洞，这里会写出它是哪一类。')], ['', _t('进去以后，指针转到亮色区，就按「抓住！」。')]] },
    { id: 'haul', aim: '#btnTeleBox', pages: [['#btnBag', _t('抓到的东西先放在收纳箱里，还没有到家。')], ['#btnReturnCruise', _t('没传送就「返航」，箱子里的东西会丢掉。')], ['', _t`点「传送」，全部送回仓库，用 ${D.BOX_TELEPORT_COST} 点能源。`]] },
    { id: 'menu', aim: '#btnMenu', in: ['dish'], pages: [['', _t('「菜单设计」：研究新菜，也在这里定价。')]] },
    { id: 'sell', aim: '#btnMenu', in: ['sell'], pages: [['', _t('「菜单设计」：决定卖哪几道菜、卖多少钱。')]] },
    { id: 'pot', aim: '#btnLabAdd', in: ['dish'], pages: [['', _t('这是你的锅。先放进去的是主材，菜名跟着它。')]] },
    { id: 'pick', aim: '[data-pick=*', in: ['dish'], pages: [['', _t('「余」是仓库里还有几份。')]] },
    { id: 'likes', aim: '[data-pick=*', in: ['season'], when: () => G.labStep() > 1, pages: [['', _t('「喜欢」是它合适的味道。合上了，菜更好吃。')]] },
    { id: 'fire', aim: '#btnLabRun', in: ['dish'], pages: [['.pot-row', _t('开火以后，圆点往右走，食材越来越熟。')], ['.pot-row', _t('写着「香熟」就停火，再过去会烧焦。')], ['', _t('点一下开火，再点一下停火。烧焦了可以重来。')]] },
    { id: 'serve', aim: '#btnServeDish', in: ['dish'], pages: [['', _t('出菜以后就写进菜单，客人来了就能点。')]] },
    { id: 'quick', aim: '#grow-*', in: ['sow'], pages: [['', _t('速生作物 15 秒就熟，急用时种它。')]] },
    { id: 'sow', aim: '#grow-*', in: ['fix'], pages: [['', _t('这里写着能收几份、要种多久、用什么养料。')], ['', _t('关掉游戏，它也会继续长。')]] },
    { id: 'guest', aim: '', in: ['guest'], when: () => G.mainMode === 'rest' && !G.covered, pages: [['#goldTop', _t('客人吃完会付金币，加在这里。')], ['#repTop', _t('客人满意，评分就高，名声跟着涨。名声越高，客人越多。')], ['', _t('关掉游戏，餐厅也会继续营业，只是比较慢。')]] },
    { id: 'box', aim: '#btnAddCol', pages: [['', _t`箱子越宽，一次带回家的越多，一样只用 ${D.BOX_TELEPORT_COST} 点能源。`]] },
    { id: 'hire', aim: '[data-hire=*', pages: [['@.candidate', _t('厨师做菜，服务员端菜和收桌子。')], ['@.candidate', _t('签约费只付一次，日薪每小时付一次。')], ['@.candidate', _t('付不出日薪，忠诚会下降，降到零就离职。')]] },
    { id: 'tools', aim: '[data-make=*', pages: [['@.card-row', _t('每件厨具都带来新的手法，能做出新的菜。')], ['@.card-row', _t('下面是要用的材料：绿色够了，红色还缺。')]] },
    { id: 'layout', aim: '#btnEditLayout', pages: [['', _t('「布置」可以摆放、移动和收回家具。')]] },
    { id: 'make', aim: '#buildGet', pages: [['', _t('没有库存的家具，用材料和金币做一件。')]] },
    { id: 'drag', aim: '#buildTray .ready', pages: [['', _t('按住这张卡片，拖到店里的空格，再放手。')], ['', _t('格子太小，就用双指放大画面。')], ['', _t('列表里有库存的卡片，也可以直接按住拖进去。')]] },
    { id: 'way', aim: '#btnLabMethod', in: ['soup'], pages: [['', _t('手法决定口感，也决定熟得多快。')], ['', _t('「外」是改变外层，「里」是改变里层。')], ['', _t('直火很快，容易焦。水煮比较慢，好控制。')]] },
    { id: 'pantry', aim: '[data-stock]', pages: [['.stock-sum', _t('这里先说哪一类最缺，点分类就只看那一类。')], ['', _t('右边是现有几份，下面写着多久会用完。')], ['', _t('点开就看得到它去哪里找。')]] },
    { id: 'buy', aim: '#btnBuyOnce:not(:disabled)', pages: [['', _t('照菜单的需要，一次买齐。请了厨师，也会定时自动进货。')]] },
    { id: 'order', aim: '[data-order-tab="1"]', pages: [['', _t('市场每小时换一批，不一定有你要的。')], ['', _t('「指定订货」想要什么都能订，但比较贵。')]] },
    { id: 'upgrade', aim: '[data-upg=*', pages: [['@.card-row', _t('设施升级永久有效，越往上越贵。')]] },
    { id: 'daily', aim: '#btnDaily', pages: [['', _t('每天有 4 个任务，平常玩就会完成。')], ['', _t('奖励当天要领，过了就换新的。')]] },
    { id: 'floor', aim: '#btnExpand', pages: [['@.card-row', _t('扩建以后店面变大，还会开放新的玩法。')], ['@.card-row', _t('越往后，除了金币还要建材和目标。')]] },
    { id: 'wear', aim: '[data-place=*', pages: [['', _t('每个格子穿一件，穿上就变强。')]] },
    { id: 'boss', aim: '.raid-keys', pages: [['#raidPick', _t('五位首领，各掉一类素材。点头像换首领。')], ['.raid-stage', _t('左右滑动卡片换难度。越难，掉得越多。')], ['#raidTry', _t('先「练习」：不花能源，也没有奖励。')], ['#raidGo', _t`「挑战」花 ${window.RIFT_ADVENTURE.BOSS_ENERGY} 点能源，要在 2 分钟内打完。`], ['', _t('评级越高掉得越多，S 级以上才掉装备。')]] },
    { id: 'learn', aim: '#btnLearn', pages: [['', _t('战斗每升 1 级，给 5 点技能点。')], ['', _t('学会以后，还要放进格子才会发动。')]] },
    { id: 'slot', aim: '[data-slotpick="0"]', pages: [['@.skill-slot', _t('每个格子有一个触发条件。')], ['@.skill-slot', _t('战斗中做到了，格子里的技能就自动放出来。')]] },
    { id: 'craft', aim: '[data-craft]', pages: [['', _t('杂物可以做成装备，材料够了就能做。')]] },
    { id: 'fix', aim: '#plot*', in: ['fix'], pages: [['', _t('荒废的地用废电线修好，就能多种一份。')]] },
    { id: 'level', aim: '#farmUpgrade', pages: [['', _t('工厂升级后，能种更高级的食材，每批也收得更多。')]] },
    { id: 'helper', aim: '#hireHelper', pages: [['', _t('帮手会替你收获，再种上，离线也会做。')]] },
    { id: 'robot', aim: '#robotKey', pages: [['', _t('交给帮手以后，这块地会自动收、自动种。')]] },
    { id: 'swap', aim: '[id^="swap-"]*', pages: [['', _t('用养料换零件，订单下面写着零件的用途。')], ['', _t('做菜会留下烂菜叶，多余的低级食材也算养料。')]] }
  ];

  // ---- Pictures: small scenes put together from the game's own art, so nothing here can look different from the game.
  // SHEETS: file, columns, rows. A scene is [backdrop, ...things], a thing [sheet, cell, size, centre in %, foot in %, turned]. The size is in hundredths of the scene's height.
  const SHEETS = { people: ['people.png', 8, 4], act: ['act.png', 6, 2], furn: ['furn.png', 5, 4], icon: ['icons.png', 4, 4], foe: ['foes.png', 4, 1], grow: ['growth.webp', 3, 3], prop: ['advprops.png', 4, 3], camp: ['advcamp.png', 4, 1], boss: ['bosses.webp', 5, 1], tofu: ['duel-tofu.webp', 4, 2], knife: ['duel-knife.webp', 2, 1], chest: ['chest.webp', 4, 1] };
  const me = () => { const n = S().bossSprite ?? 8; return n < 8 ? n : n + 8; };   // front views stand in rows 1 and 3
  const TABLE_AT = 0, STOVE = 4, GAS = 5, BOWL = 18, PACK = 19, COINS = 8, MEDAL = 9, ENERGY = 11;
  const SCENES = {
    season: ['room', ['item', 'deer_mushroom', 46, 13, 10], ['item', 'ash_salt', 36, 31, 10], ['people', 'me', 92, 54, 3], ['furn', BOWL, 84, 82, 0]],
    dish: ['room', ['furn', STOVE, 105, 24, 4], ['people', 'me', 92, 47, 3], ['item', 'blue_corn', 40, 62, 8], ['item', 'deer_mushroom', 26, 74, 8], ['furn', BOWL, 70, 91, 0]],
    guest: ['room', ['act', 1, 88, 24, 6], ['furn', TABLE_AT, 88, 42, 0], ['act', 2, 88, 60, 6, 1], ['people', 3, 88, 86, 4, 1]],
    first: ['green', ['grow', 0, 74, 18, 4], ['grow', 2, 90, 46, 2], ['people', 'me', 88, 78, 3, 1]],
    spend: ['rift', ['icon', COINS, 60, 12, 14], ['people', 'me', 92, 36, 3], ['furn', PACK, 118, 63, -4], ['item', 'deer_mushroom', 42, 90, 8]],
    hire: ['sand', ['people', 'me', 88, 20, 4], ['people', 0, 96, 50, 4, 1], ['people', 7, 88, 72, 4, 1], ['people', 19, 84, 91, 4, 1]],
    pot: ['room', ['item', 'pot_bottom', 40, 15, 10], ['icon', 4, 66, 37, 6], ['book', 'u_boil_pot', 78, 64, 8], ['item', 'rust_plate', 40, 88, 10]],
    range: ['room', ['furn', GAS, 122, 34, -2], ['people', 'me', 92, 66, 3, 1], ['icon', 13, 44, 88, 12]],
    soup: ['room', ['item', 'ash_bamboo', 46, 14, 10], ['furn', GAS, 108, 38, -2], ['book', 'u_boil_pot', 40, 38, 58], ['act', 0, 94, 66, 3, 1], ['furn', BOWL, 70, 88, 0]],
    star: ['room', ['item', 'glow_spore_cap', 46, 13, 10], ['item', 'ash_salt', 36, 31, 10], ['people', 'me', 92, 54, 3], ['furn', BOWL, 84, 82, 0]],
    cook: ['room', ['furn', STOVE, 105, 18, 4], ['people', 0, 92, 44, 3], ['icon', 13, 48, 65, 14], ['furn', BOWL, 78, 86, 0]],
    earn: ['room', ['people', 3, 88, 16, 4], ['furn', TABLE_AT, 88, 40, 0], ['people', 'me', 92, 66, 3, 1], ['icon', COINS, 62, 89, 8]],
    floor4: ['sand', ['people', 1, 88, 14, 4], ['people', 'me', 92, 38, 3], ['furn', 16, 92, 66, 4], ['icon', COINS, 46, 89, 8]],
    moss: ['room', ['item', 'j_coconut_shell', 46, 16, 10], ['item', 'wet_mud', 44, 38, 8], ['people', 'me', 92, 66, 3, 1]],
    crew: ['sand', ['people', 7, 88, 24, 4, 1], ['act', 3, 88, 52, 6], ['people', 'me', 88, 80, 3, 1]],
    sell: ['room', ['furn', BOWL, 84, 22, 0], ['icon', COINS, 52, 50, 10], ['people', 'me', 92, 78, 3, 1]],
    floor2: ['sand', ['furn', TABLE_AT, 84, 20, 0], ['people', 'me', 92, 48, 3], ['icon', COINS, 46, 76, 8]],
    floor3: ['sand', ['furn', 16, 92, 18, 4], ['people', 'me', 92, 48, 3], ['icon', COINS, 46, 76, 8]],
    stock: ['room', ['people', 5, 92, 16, 3], ['item', 'blue_corn', 44, 37, 8], ['item', 'ash_bamboo', 44, 55, 8], ['item', 'ash_salt', 36, 70, 8], ['act', 0, 94, 88, 3, 1]],
    pantry: ['room', ['furn', PACK, 112, 18, -4], ['item', 'crystal_crab', 44, 40, 8], ['item', 'ash_bamboo', 44, 56, 8], ['item', 'blue_corn', 44, 71, 8], ['people', 'me', 92, 88, 3, 1]],
    upgrade: ['room', ['icon', 13, 56, 16, 14], ['act', 0, 94, 40, 3], ['furn', 11, 100, 64, 0], ['icon', COINS, 52, 87, 8]],
    catch: ['rift', ['people', 'me', 92, 22, 4], ['icon', 15, 50, 45, 12], ['item', 'crystal_crab', 38, 64, 10], ['foe', 0, 66, 87, 6]],
    home: ['rift', ['item', 'mutant_squid', 42, 14, 10], ['furn', PACK, 112, 36, -4], ['icon', ENERGY, 60, 62, 10], ['furn', 7, 112, 86, 0]],
    gear: ['sand', ['kit', 'iron_shovel', 58, 16, 12], ['people', 'me', 100, 42, 3], ['kit', 'scrap_helm', 54, 67, 12], ['kit', 'lid_shield', 54, 88, 12]],
    boss: ['rift', ['people', 'me', 84, 20, 4], ['kit', 's_crit', 44, 42, 26], ['boss', 0, 118, 70, 0]],
    skill: ['rift', ['kit', 'torch', 48, 13, 30], ['people', 'me', 94, 34, 4], ['kit', 'boil_pot', 52, 57, 26], ['kit', 'freezer', 48, 74, 40], ['kit', 'overcharge', 48, 90, 20]],
    slot: ['rift', ['kit', 't_combo3', 58, 26, 20], ['icon', 12, 40, 48, 28], ['kit', 'boil_pot', 66, 70, 16]],
    daily: ['sand', ['icon', 7, 84, 24, 8], ['icon', COINS, 62, 50, 8], ['icon', ENERGY, 66, 72, 8], ['icon', 10, 54, 91, 8]],
    floor: ['sand', ['furn', 16, 92, 12, 4], ['furn', TABLE_AT, 84, 32, 0], ['people', 'me', 92, 52, 3], ['furn', TABLE_AT, 84, 71, 0], ['icon', COINS, 46, 90, 8]],
    table: ['room', ['act', 3, 88, 16, 6], ['furn', TABLE_AT, 92, 36, 0], ['act', 5, 88, 57, 6, 1], ['furn', TABLE_AT, 92, 80, 0]],
    craft: ['sand', ['item', 'pot_bottom', 42, 13, 10], ['people', 'me', 94, 36, 3], ['icon', 13, 44, 60, 16], ['kit', 'lid_shield', 66, 85, 10]],
    win: ['rift', ['boss', 1, 104, 24, 2], ['kit', 'iron_shovel', 50, 50, 20], ['people', 'me', 96, 76, 3, 1]],
    haul: ['rift', ['item', 'mutant_squid', 44, 12, 10], ['item', 'crystal_crab', 46, 31, 8], ['furn', PACK, 112, 55, -4], ['people', 'me', 92, 83, 3, 1]],
    sow: ['green', ['people', 'me', 90, 20, 3], ['item', 'rust_potato', 32, 48, 8], ['grow', 0, 88, 76, 2]],
    reap: ['green', ['grow', 2, 90, 18, 2], ['grow', 5, 84, 48, 2], ['people', 'me', 90, 78, 3, 1]],
    fix: ['green', ['item', 'scrap_wire', 44, 13, 10], ['icon', 13, 46, 34, 14], ['grow', 8, 92, 60, 2], ['people', 'me', 88, 87, 3, 1]],
    level: ['green', ['item', 'rust_plate', 42, 12, 10], ['item', 'broken_glass', 42, 31, 10], ['grow', 1, 84, 55, 2], ['grow', 2, 92, 82, 2]],
    helper: ['green', ['people', 'me', 90, 24, 3], ['icon', COINS, 48, 50, 10], ['people', 19, 92, 76, 3, 1]],
    robot: ['green', ['grow', 2, 90, 24, 2], ['people', 19, 92, 54, 3], ['grow', 1, 84, 82, 2]],
    swap: ['green', ['item', 'blue_corn', 48, 16, 10], ['people', 'me', 90, 40, 3], ['people', 5, 90, 63, 3, 1], ['item', 'old_battery', 46, 87, 10]],
    done0: ['room', ['act', 1, 84, 14, 6], ['furn', TABLE_AT, 84, 30, 0], ['people', 'me', 96, 50, 3], ['icon', MEDAL, 60, 72, 14], ['people', 2, 86, 90, 3, 1]],
    done1: ['room', ['furn', GAS, 106, 18, -2], ['act', 0, 92, 42, 3], ['icon', MEDAL, 60, 64, 14], ['furn', BOWL, 90, 86, -4]],
    done2: ['rift', ['boss', 2, 92, 16, 4], ['people', 'me', 100, 46, 3], ['icon', MEDAL, 60, 68, 14], ['foe', 1, 70, 89, 12]],
    done3: ['green', ['grow', 2, 90, 16, 2], ['people', 'me', 96, 42, 3], ['icon', MEDAL, 60, 64, 14], ['people', 19, 88, 88, 3, 1]],
    duel: ['room', ['people', 'me', 92, 16, 4], ['knife', 0, 62, 36, 22], ['tofu', 3, 66, 56, 16], ['people', 1, 92, 84, 4, 1]],
    chest: ['rift', ['people', 'me', 92, 24, 4], ['chest', 2, 96, 56, 2], ['icon', COINS, 56, 84, 10]],
    last: ['cover']
  };
  const cell = (n, of) => of > 1 ? n * 100 / (of - 1) + '%' : '0%';
  function thing([sheet, id, size, x, foot, turned]) {
    const at = `--s:${size};left:${x}%;bottom:${foot + (sheet === 'item' && foot ? 9 : 0)}%;${turned ? '--flip:-1;' : ''}`;
    if (['item', 'kit', 'book'].includes(sheet)) return `<i class="as-text" style="${at}">${sheet === 'item' ? G.itemIco(D.ITEMS[id]) : sheet === 'book' ? D.bookPic(id) : D.kitPic(id)}</i>`;
    const [file, cols, rows] = SHEETS[sheet], n = id === 'me' ? me() : id;
    return `<i style="${at}background:url('./art/${file}') ${cell(n % cols, cols)} ${cell(Math.floor(n / cols), rows)}/${cols * 100}% ${rows * 100}%"></i>`;
  }
  const coverOf = id => id === 'last' || id === 'cover' ? 'cover'
    : id === 'quest' ? 'quest'
    : SCENES[id]?.[0] === 'green' ? 'farm'
    : (SCENES[id]?.[0] === 'rift' || id === 'gear' || id === 'craft') ? 'trip'
    : 'diner';
  const paint = art => {
    const box = $('guideArt');
    if (art && typeof art === 'object' && art.giver) {
      box.hidden = false; box.className = 'quest-giver-card'; box.innerHTML = art.giver; return;
    }
    if (art === 'none') { box.hidden = true; box.className = 'quest-art'; box.innerHTML = ''; return; }
    box.hidden = false; box.className = 'quest-art theme-' + coverOf(art); box.innerHTML = '';
  };
  const mini = id => { const list = SCENES[id].slice(1), one = list[MINI[id] ?? 0]; return `<span class="quest-mini">${thing([one[0], one[1], 100, 50, 0])}</span>`; };
  // Which thing of a scene stands for the step in the list.
  const MINI = { moss: 0, crew: 0, season: 0, sell: 0, floor2: 2, floor3: 2, duel: 2, chest: 1, dish: 0, guest: 0, spend: 2, first: 1, hire: 1, pot: 2, range: 0, soup: 2, upgrade: 0, pantry: 0, stock: 3, catch: 1, home: 2, gear: 0, boss: 2, skill: 0, slot: 0, daily: 0, floor: 4, table: 1, craft: 3, win: 0, haul: 0, sow: 1, reap: 1, fix: 0, level: 3, helper: 2, robot: 1, swap: 3 };

  // ---- The card
  // A reward: gold and energy first, then every thing in a row of its own, picture, name, number.
  const things = r => [...(r.gear || []).map(id => [D.kitPic(id), D.EQUIP_ITEMS[id].name, 1]), ...Object.entries(r.items || {}).map(([id, k]) => [G.itemIco(D.ITEMS[id]), name(id), k])];
  const gift = (r, title, two = things(r).length > 2) => `<div class="guide-gift"><div class="gift-head"><span>${title}</span>${r.energy ? `<b><i class="coin energy"></i>+${r.energy}</b>` : ''}<b>${COIN}${D.money(r.gold)}</b></div>${things(r).length ? `<ul${two ? ' class="two"' : ''}>${things(r).map(([ico, what, k]) => `<li><i>${ico}</i><span>${what}</span><b>×${k}</b></li>`).join('')}</ul>` : ''}</div>`;
  const packOf = ch => SETS[ch].at(-1).pack;
  const lines = list => `<ul class="help-lines">${list.map(x => `<li>${x}</li>`).join('')}</ul>`;
  // How the three scenes feed each other, told when the last of them opens.
  const LOOP = { farm: ['100% 33.3333%', 'furniture', FARM, _t('种食材')], trip: ['100% 100%', '', TRIP, _t('抓食材')], rest: ['75% 100%', 'furniture', DINER, _t('做菜卖给客人')] };
  const spot = ([pos, sheet, where, what]) => `<div><span aria-hidden="true" class="game-sprite ${sheet}" style="--pos:${pos}"></span><p><b>${where}</b>${what}</p></div>`;
  const loop = () => `<div class="guide-loop"><section>${spot(LOOP.farm)}${spot(LOOP.trip)}</section><i aria-hidden="true">➜</i><section>${spot(LOOP.rest)}</section><p>${COIN}<span>${_t('赚到的金币再投回去，种得更多、走得更远')}</span></p></div>`;
  let skipAsked = 0;
  // One sheet for all of it: small line, title, body, main key, and a text key or none.
  function sheet(art, small, title, body, go, onGo, more = '', all = null, onMore = turnOff) {
    skipAsked = 0;
    paint(art);
    const heading = $('guideTitle'), tasks = title === _t('任务');
    $('guideStep').textContent = tasks ? '' : small;
    heading.textContent = title;
    if (tasks && small) {
      const count = document.createElement('small');
      count.className = 'task-progress'; count.textContent = small;
      heading.appendChild(count);
    }
    $('guideBody').innerHTML = body;
    $('guideGo').textContent = go; $('guideGo').onclick = onGo;
    $('guideAll').hidden = !all; $('guideAll').onclick = all;
    $('guideSkip').hidden = !more; $('guideSkip').textContent = more; $('guideSkip').onclick = onMore;
    $('toast').classList.remove('show');   // it would lie over the title
    $('guideModal').classList.add('open');
    G.pageTop($('guideBody'));
  }
  // Who you are and what for, once, before the first task.
  function openIntro() {
    const g = S().guide;
    sheet('last', _t('废土餐厅'), _t('世界完了，人还是会饿'), lines([
      _t('你在废墟里捡到一间旧餐厅，决定重新开火。'),
      _t('先学会开店：招待客人，赚金币，把店变大。'),
      _t('餐厅每升一级，就会开放新的玩法。')]), _t('开张！'), closeCard);
    g.seen[0] = -1; G.save();
  }
  function openCard() {
    const s = step(), g = S().guide;
    if (!s) return;
    sheet(s.id, `${CHAPTERS[s.ch]} · ${at(s.ch) + 1}/${SETS[s.ch].length}`, s.title, lines(s.why) + (s.id === 'catch' ? loop() : '') + gift(s, _t('完成奖励')), _t('好，带我去做'), closeCard, _t('不需要指引'), openList);
    if (g.seen[s.ch] !== at(s.ch)) { g.seen[s.ch] = at(s.ch); G.save(); }
  }
  // A key with data-quest leads to the scene of that set.
  function questKeys() {
    $('guideBody').querySelectorAll('[data-quest]').forEach(b => { b.onclick = () => { resume(); if (!at(b.dataset.quest)) delete S().guide.seen[b.dataset.quest]; $('guideModal').classList.remove('open'); if (G.window) $('closeDrawer').click(); $(KEYS[b.dataset.quest]).click(); tick(); }; });
  }
  // All sets: what is done, what comes, what each pays, and a way to each scene. The set of this scene stands first.
  const shownSets = () => CHAPTERS.map((_, ch) => ch).filter(begun), many = () => shownSets().reduce((n, ch) => n + SETS[ch].length, 0), total = () => shownSets().reduce((n, ch) => n + Math.min(at(ch), SETS[ch].length), 0);
  const more = () => shownSets().length < SETS.length ? `<p class="guide-next">${_t('餐厅升级后，还会有新的任务。')}</p>` : '';
  function openList() {
    const first = here(), order = shownSets().sort((a, b) => (b === first) - (a === first) || over(a) - over(b) || a - b);
    sheet('floor', _t`已完成 ${total()}/${many()}`, _t('主线任务'), order.map(ch => {
      const locked = ch && !over(0), go = ch && !locked && !over(ch) && ch !== first;
      return `<section class="quest-chapter ${over(ch) ? 'over' : ''}"><h3><span>${CHAPTERS[ch]}</span>${go ? `<button class="pill-btn" data-quest="${ch}">${_t('去做')}</button>` : `<small>${over(ch) ? '✓' : locked ? _t`完成「${CHAPTERS[0]}」后开始` : `${at(ch)}/${SETS[ch].length}`}</small>`}</h3><ol>${SETS[ch].map((s, i) => `<li class="${i < at(ch) ? 'done' : i === at(ch) && !locked ? 'now' : ''}">${mini(s.id)}<span>${s.title}</span><em>${i < at(ch) ? '✓' : (s.energy ? `<i class="coin energy"></i>${s.energy} ` : '') + COIN + s.gold}</em></li>`).join('')}</ol>${over(ch) ? '' : gift(packOf(ch), _t('全部完成再得'))}</section>`;
    }).join('') + more(), _t('继续'), () => { resume(); closeCard(); });
    questKeys();
  }
  // What was caught is only safe at home.
  const boxNote = ch => ch === 2 && S().cruiseActive && S().boxes[0].length ? `<p class="exp-note">${_t('收纳箱里还有战利品。先点「传送」送回仓库，直接返航会清空。')}</p>` : '';
  const LEFT = ch => NEXT.filter(([to]) => to !== ch && left(to));
  function openChapter(ch) {
    // The diner has no end: say what the next bigger floor takes.
    const ways = LEFT(ch), floor = ch === 1 && D.FLOORS[S().floor + 1];
    sheet('done' + ch, CHAPTERS[ch], ch ? _t('这一套完成了！') : _t('餐厅开张了！'), gift(packOf(ch), _t('奖励已经收下')) + boxNote(ch) +
      (ways.length ? `<div class="guide-ways"><p class="guide-next">${ch ? _t('别处还有任务，想做再去：') : _t('新的玩法开放了，去看看：')}</p>${ways.map(([to, what]) => `<p><b>${CHAPTERS[to]}</b><span>${what}</span><button class="pill-btn" data-quest="${to}">${_t('去做')}</button></p>`).join('')}</div>` : '') + more() + (floor ? `<p class="guide-next">${S().gold >= floor.cost ? _t('下个目标：金币够了，到「餐厅升级」再扩建一次。') : _t`下个目标：攒 ${D.money(floor.cost)} 金币，再扩建一次。`}</p>` : ''), _t('知道了'), closeCard);
    questKeys();
  }
  function openLast(ch = 3) {
    sheet('last', _t('主线任务完成'), _t('餐厅交给你了！'), gift(packOf(ch), _t('奖励已经收下')) + boxNote(ch) + lines(LAST), _t('开始经营'), closeCard);
  }
  const closeCard = () => { lifted = null; $('guideModal').classList.remove('open'); tick(); };
  function turnOff() {
    if (!skipAsked) { skipAsked = 1; $('guideSkip').textContent = _t('再点一次关闭指引。以后可以在「设置 › 教程」重新打开'); return; }
    S().guide.off = true; G.save(); closeCard();
  }
  $('guideModal').onclick = e => { if (e.target === $('guideModal')) closeCard(); };

  function give(r) {
    S().gold += r.gold;
    if (r.items) G.gift(r.items);
    if (r.energy) G.giveEnergy(r.energy);
    for (const id of r.gear || []) window.RIFT_ADVENTURE.gainGear(S().adv, id);
  }
  function claim() {
    const s = step(), g = S().guide;
    if (!active() || !reached(s)) return;
    give(s); if (s.pack) give(s.pack);
    g.at[s.ch]++;
    if (s.pack && !s.ch && here() > 0) g.seen[here()] = 0;   // the closing card has just said where to go: no second card on top of it
    if (CHAPTERS.every((_, ch) => over(ch))) g.done = true;
    G.cue('coin'); G.touch(); G.save(); G.hud();
    // The story of a finished set is told first, and the closing card follows it (story.js). Without a story to tell, the card comes at once.
    if (s.tale) window.RIFT_STORY?.soon(s.tale);
    const closing = g.done ? () => openLast(s.ch) : s.pack ? () => openChapter(s.ch) : null;
    if (closing) { if (!window.RIFT_STORY?.before(s.ch, closing)) closing(); } else if (calm() && !reached(step())) openCard();
    tick();
  }
  // Burnt everything before a dish was made: a little more to try with.
  function refill() {
    const foods = step().id === 'dish' ? FIRST : step().id === 'season' ? SEASON : step().id === 'soup' ? SOUP : step().id === 'star' ? CAP : null;
    if (!foods || S().labDraft?.pot?.length || Object.keys(S().vault).some(id => S().vault[id] > 0 && D.ITEMS[id] && !D.isSpice(id) && D.ITEMS[id].cat !== 'junk')) return;
    G.gift(Object.fromEntries(foods.map((id, i) => [id, i ? 1 : 2]))); G.save();
    G.toast(_t`又找到一些「${name(foods[0])}」，再试一次`);
  }

  // ---- The bar and the ring
  let shown = '', aim = '', moved = false;
  function tick() {
    if (document.hidden) return;
    const touring = tour();   // the bar below goes on with its words while the screen is shown round
    // show must be a real true or false: it is compared with bar.hidden. A null here kept a stopped bar on screen.
    const lesson = window.RIFT_LESSONS?.current(), on = active();
    // One bar: what the player picked (a tutorial task or a cruise quest), then the main quest, then the quest taken first.
    const quest = G.quests?.picked() || (!lesson && !on && G.quests?.auto()) || null;
    const show = !!(on || lesson || quest) && $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting && !window.RIFT_STORY?.busy(), bar = $('guideBar');
    $('app').classList.toggle('guide-calm', on && !lesson && !quest && here() === 0);
    if (bar.hidden === show) bar.hidden = !show;
    if (!show) { if (!touring) { hush(false); hide(); } return; }
    if (on) refill();
    if (quest) {
      if (!touring) { hush(false); hide(); }
      const line = `<span class="guide-no">${_t('委托')}</span><span class="guide-text"><b>${quest.title} ${quest.no}</b><small>${quest.text}</small></span><i>›</i><span class="guide-x" role="button" aria-label="${_t('取消追踪')}">✕</span>`;
      if (line !== shown) { shown = line; bar.innerHTML = line; bar.classList.remove('ok'); }
      return;
    }
    const s = lesson || step(), ok = lesson ? window.RIFT_LESSONS.reached(s) : reached(s), [sel, text] = ok ? ['', ''] : s.next();
    const count = s.count && s.goal > 1 && !ok ? ` ${Math.max(0, Math.min(s.goal, Math.floor(s.count())))}/${s.goal}` : '', no = lesson ? _t('教程') : `${at(s.ch) + 1}/${SETS[s.ch].length}`;
    const html = `<span class="guide-no">${no}</span><span class="guide-text"><b>${ok ? '✓ ' : ''}${s.title}${count}</b><small>${ok ? _t('做到了！点这里领取奖励') : text}</small></span><i>${ok ? COIN + s.gold : '?'}</i><span class="guide-x" role="button" aria-label="${_t('中断教程')}">✕</span>`;
    if (html !== shown) { shown = html; bar.innerHTML = html; bar.classList.toggle('ok', ok); }
    if (touring) return;
    if (!lesson && S().guide.seen[s.ch] !== at(s.ch) && !ok && calm() && !$('guideModal').classList.contains('open')) { if (!s.ch && !at(0) && S().guide.seen[0] === undefined) openIntro(); else openCard(); }
    if (talk) { if (!calm() || $('guideModal').classList.contains('open')) hush(false); else { const at = talk.pages[talk.i][0]; if (at) point(at); place(at); return; } }   // a panel may still be sliding: the light goes with it
    const free = !cardOpen(), there = point(free ? sel : ''), t = on && !lesson && !ok && free && calm() && !$('guideModal').classList.contains('open') && (!sel || there) && talkFor(sel, s);
    if (t) begin(t, sel);
  }
  // The part of the screen where el can be seen: inside every box that cuts it off, and clear of what lies over it (sticky keys, tabs).
  const OWN = '#guideVeil, #guideRing, #guideTalk, #guideCatch, #toast';
  const onKey = (el, x) => el.contains(x) || !!x.closest?.('.key-wrap, .tap-pad')?.contains(el);   // on an iPhone a touch layer lies over every key (feedback.js)
  function windowOf(el, app) {
    const v = { top: app.top, bottom: app.bottom, left: app.left, right: app.right };
    let sy = null, sx = null;
    for (let p = el.parentElement; p && p !== $('app'); p = p.parentElement) {
      const css = getComputedStyle(p), r = p.getBoundingClientRect(), y = css.overflowY !== 'visible', x = css.overflowX !== 'visible';
      if (y) { v.top = Math.max(v.top, r.top); v.bottom = Math.min(v.bottom, r.bottom); }
      if (x) { v.left = Math.max(v.left, r.left); v.right = Math.min(v.right, r.right); }
      if (!sy && /auto|scroll/.test(css.overflowY) && p.scrollHeight > p.clientHeight + 4) sy = p;
      if (!sx && /auto|scroll/.test(css.overflowX) && p.scrollWidth > p.clientWidth + 4) sx = p;
    }
    const b = el.getBoundingClientRect(), tall = v.bottom - v.top;
    // Nothing of it in there yet: whatever is found at those places does not lie over it.
    if (b.top + 3 < v.bottom && b.bottom - 3 > v.top) for (const y of [Math.max(b.top, v.top) + 3, Math.min(b.bottom, v.bottom) - 3]) for (const f of [.2, .5, .8]) {
      let over = document.elementsFromPoint(b.left + b.width * f, y).find(x => !x.closest(OWN));
      if (!over || over.contains(el) || onKey(el, over)) continue;
      while (over.parentElement && !over.parentElement.contains(el) && over.parentElement.getBoundingClientRect().height < tall * .6) over = over.parentElement;
      const o = over.getBoundingClientRect();
      if (o.height > tall * .6) continue;
      if (o.top + o.height / 2 > (v.top + v.bottom) / 2) v.bottom = Math.min(v.bottom, Math.max(o.top, v.top)); else v.top = Math.max(v.top, Math.min(o.bottom, v.bottom));
    }
    return { v, sy, sx };
  }
  // Puts all of el into that part, in its middle. Too big for it: its top. True when nothing had to move.
  function bring(el, app) {
    // A bar that lies over the list is only noticed while the thing is under it: what was found is kept, or it swings between two places.
    // A panel still sliding in takes its edges with it: wait for it.
    const { v, sy, sx } = windowOf(el, app), at = sy ? sy.getBoundingClientRect().top : 0; if (Math.abs(at - slid) > 1) { slid = at; tries = 0; edge = null; return false; } if (tries && edge) { v.top = Math.max(v.top, edge.top); v.bottom = Math.min(v.bottom, edge.bottom); } edge = v;
    const b = el.getBoundingClientRect(), tall = v.bottom - v.top;
    let still = true;
    if (sy && (b.top < v.top + 5 || b.bottom > v.bottom - 5)) { const was = sy.scrollTop; sy.scrollTop += b.height + 12 > tall ? b.top - v.top - 6 : (b.top + b.bottom - v.top - v.bottom) / 2; if (Math.abs(sy.scrollTop - was) > 1) still = false; }
    if (sx && (b.left < v.left - 1 || b.right > v.right + 1)) { const was = sx.scrollLeft; sx.scrollLeft += (b.left + b.right - v.left - v.right) / 2; if (Math.abs(sx.scrollLeft - was) > 1) still = false; }
    return still;
  }
  // The thing a selector means: the first one on screen; 'key@.box' = the box around that key.
  function find(sel) {
    const [key, box] = sel.split('@'), el = [...document.querySelectorAll(key)].find(x => x.offsetParent);
    return el && box ? el.closest(box) || el : el;
  }
  // Round the thing to press, and dark over the rest. No dark where the player has to watch the scene: a pan on the fire, a rift, a piece of furniture on its way.
  const WATCH = ['#buildTray .ready', '#buildPlace', '#btnExploreHole', '#stageBox .cand', '#fight'], watching = sel => WATCH.includes(sel) || sel.startsWith('.rift-hole') || !!has('#btnLabRun.running');
  // A press beside the light takes the dark away: in the opening until the next thing to press, later until the next step. The ring stays.
  let lifted = null, tries = 0, edge = null, slid = 0, light = null;
  const liftKey = () => !active() || here() ? 'step' : aim;
  const hide = () => { $('guideRing').hidden = $('guideVeil').hidden = true; light = null; };
  function point(sel) {
    const el = sel && find(sel);
    if (!el || has('.merchant-modal.open')) { hide(); if (!talk) aim = ''; return false; }
    if (aim !== sel) { aim = sel; moved = false; tries = 0; }
    const app = $('app').getBoundingClientRect();
    // Brought into view once, then the player is free to scroll.
    if (!moved && sel.startsWith('#buildBody ')) G.liftBuild();   // the low list shows only half a card
    if (!moved) { if (bring(el, app)) moved = true; else if (++tries > 4) moved = true; }
    const { v } = windowOf(el, app), box = el.getBoundingClientRect(), y = box.top + box.height / 2, x = box.left + box.width / 2;
    const top = Math.max(box.top - 4, v.top), bottom = Math.min(box.bottom + 4, v.bottom), left = Math.max(box.left - 4, app.left + 1), right = Math.min(box.right + 4, app.right - 1);   // only around what can be seen of it
    if (bottom - top < Math.min(24, box.height * .5) || x < v.left || x > v.right) { hide(); return false; }
    const hole = { left: left - app.left, top: top - app.top, width: right - left, height: bottom - top };
    Object.assign($('guideRing').style, Object.fromEntries(Object.entries(hole).map(([k, n]) => [k, n + 'px'])));
    $('guideRing').hidden = false; light = el;
    veil(app, talk || (!watching(sel) && lifted !== liftKey()) ? hole : null);
    return moved;
  }
  // One dark sheet with holes: round the thing, and (when it is not talking) round the bar that says what to do.
  const hollow = (l, t, w, h, r) => `M${l + r} ${t}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  function veil(app, hole) {
    const sheet = $('guideVeil');
    if (!hole) { sheet.hidden = true; return; }
    const bar = $('guideBar').getBoundingClientRect(), r = Math.min(12, hole.width / 2, hole.height / 2);
    sheet.style.clipPath = `path(evenodd, "M0 0H${app.width}V${app.height}H0Z${hollow(hole.left, hole.top, hole.width, hole.height, r)}${talk || !bar.height ? '' : hollow(bar.left - app.left, bar.top - app.top, bar.width, bar.height, 0)}")`;
    sheet.hidden = false;
  }

  // ---- A talk: a few short lines beside the thing they are about, one press each, the first time the way leads there.
  // While it runs nothing else can be pressed. A line may light up something else (the energy above) and come back.
  let talk = null;
  const told = id => (S().guide.talk || []).includes(id);
  const fits = (aim, sel) => aim.endsWith('*') ? sel.startsWith(aim.slice(0, -1)) : aim === sel;
  function talkFor(sel, s) { return TALKS.find(t => fits(t.aim, sel) && (!t.in || t.in.includes(s.id)) && !told(t.id) && (!t.when || t.when())); }
  function begin(t, sel) {
    const pages = t.pages.map(([at, text]) => [at[0] === '@' ? sel + at : at || sel, text]).filter(([at]) => !at || find(at));
    talk = { id: t.id, tour: t.tour, pages, i: 0, back: sel }; $('toast').classList.remove('show'); say();
  }
  function say() {
    const { pages, i } = talk, [at, text] = pages[i], last = i === pages.length - 1, box = $('guideTalk');
    $('guideRing').classList.add('talking'); $('guideCatch').hidden = false;
    box.innerHTML = `<p>${text}</p><div><button class="text-key" id="talkSkip">${last ? '' : _t('跳过讲解')}</button><span aria-hidden="true">${pages.length > 1 ? pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('') : ''}</span><button class="pill-btn amber" id="talkNext">${last ? _t('知道了') : _t('下一句')}</button></div>`;
    $('talkSkip').hidden = last; box.hidden = false;
    $('talkSkip').onclick = e => { e.stopPropagation(); hush(true); }; $('talkNext').onclick = e => { e.stopPropagation(); next(); };
    moved = false; tries = 0;
    for (let k = 0; at && k < 5 && !point(at); k++);
    if (!at) { hide(); $('guideVeil').style.clipPath = 'none'; $('guideVeil').hidden = false; }
    place(at);
  }
  // Above or below the light, wherever there is more room.
  function place(at) {
    const box = $('guideTalk'), app = $('app').getBoundingClientRect(), r = at && light ? light.getBoundingClientRect() : null, ring = $('guideRing').getBoundingClientRect();
    const h = box.offsetHeight, w = box.offsetWidth, x = r ? ring.left + ring.width / 2 - app.left : app.width / 2, left = Math.max(10, Math.min(app.width - w - 10, x - w / 2));
    let top = (app.height - h) / 2; box.dataset.side = '';
    if (r) {
      const above = ring.top - app.top, below = app.bottom - ring.bottom;
      if (below >= h + 20 && (below >= above || above < h + 20)) { top = ring.bottom - app.top + 14; box.dataset.side = 'below'; }
      else if (above >= h + 20) { top = above - h - 14; box.dataset.side = 'above'; }
      else top = below > above ? app.height - h - 10 : 10;
    }
    Object.assign(box.style, { left: left + 'px', top: top + 'px' }); box.style.setProperty('--tip', Math.max(16, Math.min(w - 16, x - left)) + 'px');
  }
  function next() { if (!talk) return; if (++talk.i < talk.pages.length) say(); else hush(true); }
  // done: it was heard, so it never comes again. Else (a fight broke in) it comes back later.
  function hush(done) {
    if (!talk) return;
    if (done) { (S().guide.talk ||= []).push(talk.id); G.save(); }
    talk = null; aim = ''; lifted = null; $('guideTalk').hidden = $('guideCatch').hidden = true; $('guideRing').classList.remove('talking'); hide();
    if (done) tick();
  }
  $('guideCatch').onclick = next;
  document.addEventListener('pointerdown', e => {
    if (talk || $('guideVeil').hidden || !light || onKey(light, e.target) || e.target.closest?.('#guideBar')) return;
    lifted = liftKey(); $('guideVeil').hidden = true;
  }, true);
  // The light stays on its thing while a page is scrolled.
  let frame = 0;
  document.addEventListener('scroll', () => { if (!light || frame) return; frame = requestAnimationFrame(() => { frame = 0; if (light && !talk && aim) point(aim); }); }, true);
  // ---- The radar cruise, shown once. Who has explored before is first told what changed; then the talks above go over the screen.
  const TOUR = ['radar', 'radarPick'];
  const explored = () => (S().lessons.n.explore_scan || 0) > 0 || S().exploreXp > 0 || S().exploreLv > 1;
  const onRadar = () => G.radar && G.mainMode === 'ar' && calm() && !G.covered && !S().ambush && !cardOpen() && !has('#guideModal.open, #helpModal.open, #accountModal.open, .ask-modal.open, .drop-veil, .talk-veil, #cruiseReturnDock:not([hidden])');
  function hear(ids) { for (const id of ids) if (!told(id)) (S().guide.talk ||= []).push(id); G.save(); }
  const newsLines = list => lines(list).replace('help-lines', 'help-lines news-lines');
  function openNews() {
    hear(['radarNew']);
    sheet('catch', _t('巡航探索'), _t('巡航换新玩法了'), newsLines([
      _t('开餐车去废土，不用再举着镜头找裂隙。'),
      _t('扫描附近，挑一道回音，点「开过去」。'),
      _t('抓捕、收纳和传送，还是老样子。'),
      ...(window.RIFT_DESKTOP ? [] : [_t('还想用镜头：出发前或「设置 › 特效」换回。')])]), _t('带我看一下'), closeCard, _t('不用了'), null, () => { hear(TOUR); closeCard(); });
  }
  // True while the cruise screen is being shown round: the bar and its ring wait.
  function tour() {
    if (talk && !talk.tour) return false;
    if (!onRadar()) { if (talk) hush(false); return false; }
    if (talk) { const at = talk.pages[talk.i][0]; if (at) point(at); place(at); return true; }
    if (explored() && !['radarNew', ...TOUR].some(told)) { openNews(); return true; }
    const t = TALKS.find(t => t.tour && !told(t.id) && t.when());
    if (t) begin(t, '');
    return !!t;
  }
  // From the help page of the cruise: once more.
  function replay() {
    const g = S().guide;
    g.talk = (g.talk || []).filter(id => !TOUR.includes(id)); hear(['radarNew']);
    if (G.mainMode !== 'ar') G.toast(_t('到巡航画面就会开始')); else setTimeout(tick, 0);
  }
  // In the opening a slip of the finger would leave a new player with nothing: there the ✕ asks first.
  async function askStop() {
    if (!active() || here() !== 0) { stopAll(); return; }
    if (await window.RIFT_ASK.sure({ title: _t('先不学了？'), text: _t`再走 ${SETS[0].length - at(0)} 步就学会基本玩法，还能拿到奖励。`, no: _t('继续学'), yes: _t('先停下') })) stopAll();
  }
  // The ✕ on the bar stops what it shows at once, main quest and tutorial task alike, so the bar goes away. Progress is kept.
  function stopAll() {
    delete S().lessons.on;
    if (active()) S().guide.off = true;
    G.save(); $('guideModal').classList.remove('open'); tick();
    G.toast(_t('教程已中断，进度会保留。想继续时，到「任务」页或「设置 › 教程」再打开'));
  }
  $('guideBar').onclick = e => {
    // A cruise quest on the bar: ✕ only stops following it. A tap opens its list out on a cruise, else its page.
    const quest = G.quests?.picked() || (!window.RIFT_LESSONS?.current() && !active() && G.quests?.auto());
    if (quest) {
      if (e.target.closest?.('.guide-x')) { G.quests.unpick(); tick(); }
      else if (G.mainMode === 'ar') G.quests.openList();
      else window.RIFT_LESSONS?.openHub('', 'quest');
      return;
    }
    if (e.target.closest?.('.guide-x')) { askStop(); return; }
    const L = window.RIFT_LESSONS, lesson = L?.current();
    if (lesson) { if (L.reached(lesson)) L.claim(lesson); else L.openTopic(lesson.topic.id); return; }
    if (reached(step())) claim(); else openCard();
  };
  setInterval(tick, 250);
  document.addEventListener('click', () => setTimeout(tick, 0));

  // For the tutorial tab in Settings: a key to go on with the first steps, while any are left.
  // A diner from before the main quest existed was marked as done and never saw it. It can still be played there: what was done already counts at once.
  const missed = () => !!S().guide.done && S().guide.at.every(x => !x);
  function resume() { const g = S().guide; if (missed()) delete g.done; if (g.done) return; delete g.off; G.save(); tick(); }
  // The way in from the daily page, while the quest runs.
  const row = () => S().guide.done && !missed() ? '' : `<button class="quest-row" id="questRow"><span><b>${_t('主线任务')}</b><small>${missed() ? _t('老店也能补做，做过的马上领奖') : step() ? `${CHAPTERS[here()]} · ${step().title}` : [1, 2, 3].some(left) ? _t('别处还有任务') : _t('餐厅升级后，还会有新的任务。')}</small></span><i>${total()}/${many()} ›</i></button>`;
  // What the lessons (lessons.js) share with the main quest.
  const tools = { has, toPage, toScene, leaveWindow, DINER, TRIP, FARM, toSow, toReap, toSwap, toHelper, toFarmUp, toHire, toBuy, toStock, toCruise, toCatch, toHome, toHaul, toBoss, toSkill, toGear, toDaily, sheet, mini, give, close: closeCard };
  // The rows on the pages that list the quest: the quest itself, and the story of the diner beneath it (story.js).
  window.RIFT_GUIDE = { tools, gifts: STEPS.flatMap(s => [...(s.gear || []), ...(s.pack?.gear || [])]), resume, openList, row: () => row() + (window.RIFT_STORY?.categories?.() || window.RIFT_STORY?.row() || ''), replay, over, past: id => { const s = STEPS.find(x => x.id === id); return at(s.ch) > SETS[s.ch].indexOf(s); }, get left() { return !S().guide.done; }, get missed() { return missed(); }, get off() { return !!S().guide.off; }, _test: { TALKS, find, get talk() { return talk; }, STEPS, SETS, SCENES, CHAPTERS, here, tick, claim, reached, active, openLast, openChapter, get aim() { return aim; } } };
})();
