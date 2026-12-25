// The main quest of a new player: a short opening that shows how greenhouse, cruise and diner feed each other, then three sets that do not depend on each other:
// diner, expedition, factory. Each set is shown only in its own scene, goes at its own pace, and ends with a pack of gold, energy and materials.
// A bar above the dock says what to do now, a ring shows the key to press, a card explains why, and a list shows all sets.
// Rewards are what the next step of the same set needs, so nobody is stuck and nobody is sent to another scene for it.
// app.js counts what was done (noteGuide, state.guide.n); this file only reads it, so steps may be done early or in any way.
(function () {
  'use strict';
  const G = window.RIFT_GAME;
  if (!G) return;
  const { D, COIN } = G, $ = id => document.getElementById(id), S = () => G.state;
  const n = type => S().guide.n[type] || 0, has = sel => document.querySelector(sel), name = id => D.ITEMS[id].name;
  const POT = 'boil_pot', RANGE = 'f_gas_range', TABLE = 'f_scrap_table', FIRST = ['blue_corn', 'deer_mushroom', 'ash_salt'], SOUP = ['ash_bamboo', 'ash_salt'];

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
  const leaveWindow = () => G.editMode ? ['#btnBuildDone', _t('先点「完成」，收起布置')] : G.window ? ['#closeDrawer', _t('先关上这个窗口')] : null;
  const cooked = () => S().dishes.length > 0;
  const short = cost => _t`还差 ${D.money(Math.max(0, cost - Math.floor(S().gold)))} 金币，客人结账就有`;

  // foods: what to put in; way: the technique to use.
  function toDish(foods = FIRST, way0 = 'flame') {
    const way = toPage('rest', 'btnMenu', 'menu', 'lab', _t('菜单设计'), _t('菜品实验'));
    if (way) return way;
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
    if (!steps.includes(way0) && done < .86 && has('#btnLabMethod b')?.textContent !== D.LAB_METHODS[way0].name) return ['#btnLabMethod', _t`点「换手法」，选「${D.LAB_METHODS[way0].name}」`];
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
    return ready ? ['[id^="swap-"]:not(:disabled)', _t('材料齐了，点「交换」')] : ['', _t('点缺的食材去培育，凑齐就能换')];
  }
  function toHire() {
    const way = toPage('rest', 'btnRest', 'rest', 'hire', _t('运作经营'), _t('人才招聘'));
    const list = (S().staffMarket?.list || []).filter(x => !x.hired), pay = list.filter(x => x.hireFee <= S().gold);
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
    if (has('#draftBar:not([hidden])')) return ['#draftPut', _t('拖到合适的位置，点「完成」放下')];
    if (has(`#buildTray .ready[data-tray="${id}"]`)) return ['#buildTray .ready', _t('按住这张卡片，拖进餐厅')];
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
    if (G.window) return leaveWindow();
    if (G.mainMode !== 'ar') return ['#expedition', S().cruiseActive ? _t('往下滑，点「继续巡航」') : _t('往下找到「巡航探索」，点「出发」')];
    if (!S().cruiseActive) return ['#btnDepartCruise', _t('点「出发巡航」，不花能源')];
    return null;
  }
  function toCatch() {
    const way = toCruise();
    if (way) return way;
    if (has('#stageBox .cand')) return ['#stageBox .cand', _t('选一个想抓的')];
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
  // Guests come by themselves, also while the player is in the factory: the empty plot fills the wait.
  function toGuests() {
    if (n('serve_customer') < 1 && !n('plant') && plots().some(p => !p.end)) return toSow(CORN);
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
    if (has('#btnBuyOnce:not(:disabled)')) return ['#btnBuyOnce', _t('点「按菜谱采购一次」')];
    if (!has('[data-order-tab="1"].on')) return ['[data-order-tab="1"]', _t('这一轮没有要的，点「指定订货」')];
    if (!has('[data-order-cat="menu"].on')) return ['[data-order-cat="menu"]', _t('点「菜谱需要」')];
    return has('[data-order-id]:not(:disabled)') ? ['[data-order-id]:not(:disabled)', _t('订一样菜单要用的食材')] : ['', _t('金币不够，等客人结账再来')];
  }
  function toUpgrade() {
    const [key, u] = Object.entries(D.UPGRADES).sort((a, b) => upCost(a) - upCost(b))[0], cost = upCost([key, u]);
    if (S().gold < cost) return ['', short(cost)];
    return toPage('rest', 'btnRest', 'rest', 'upg', _t('运作经营'), _t('餐厅升级')) || [`[data-upg="${key}"]`, _t`升级「${u.name}」`];
  }
  // A piece for a place that is still empty.
  const spareGear = () => { const a = S().adv, own = Object.keys(a.gearInv).filter(k => a.gearInv[k] > 0).map(id => [id, D.EQUIP_ITEMS[id].slot]).concat(a.equipBag.map(e => [e.uid, e.slot])); return own.find(([, slot]) => !a.equip[slot]) || null; };
  function toGear() {
    const one = spareGear(), way = toPage('trip', 'btnTrip', 'trip', one ? 'gear' : 'store', _t('装备属性'), one ? _t('装备配置') : _t('装备仓库'));
    if (way) return way;
    if (!one) return has('[data-craft]:not(:disabled)') ? ['[data-craft]', _t('点「制作」')] : ['[data-new]', _t('选一件材料足够的装备来制作')];
    const key = `#gearPick [data-equip="${one[0]}"]`;
    return has(key) ? [key, _t('点「装备」，穿上它')] : [`[data-place="${one[1]}"]`, _t`点「${D.EQUIP_SLOTS.find(x => x.id === one[1]).name}」的格子`];
  }
  function toCraft() {
    const way = toPage('trip', 'btnTrip', 'trip', 'store', _t('装备属性'), _t('装备仓库'));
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
    if (G.window && G.window !== 'daily') return leaveWindow();   // its key lies under the open window
    const list = S().daily.quests.map((q, i) => ({ q, i })).filter(({ q }) => !q.claimed), ready = list.find(({ q }) => q.prog >= q.target);
    if (ready) return toPage('rest', 'btnDaily', 'daily', '', _t('每日')) || [`[data-dq="${ready.i}"]`, _t('点「领取」')];
    const near = list.sort((a, b) => b.q.prog / b.q.target - a.q.prog / a.q.target)[0];
    return ['', near ? near.q.desc + ` ${near.q.prog}/${near.q.target}` : _t('明天会有新的每日任务')];
  }
  const tables = () => S().layout.filter(f => D.FURNITURE.find(x => x.id === f.id)?.cat === 'table').length;
  function toFloor() {
    const next = D.FLOORS[1];
    if (S().gold < next.cost) return ['', short(next.cost)];
    return toPage('rest', 'btnRest', 'rest', 'upg', _t('运作经营'), _t('餐厅升级')) || ['#btnExpand', _t('点「扩建」')];
  }

  // ---- The steps. done(): reached. why: the card. gold, items, energy, gear: the reward.
  // `ch` is the set: 0 the opening, then one set per scene. `pack` stands on the last step of a set and is given on top.
  // The gold in all covers the first helper and about the first three floors, the energy about one day.
  const spent = () => Object.values(S().adv.tree || {}).reduce((a, b) => a + b, 0) > 2;
  const CHAPTERS = [_t('开张第一天'), _t('餐厅经营'), _t('废土探险'), _t('培育工厂')];
  const STEPS = [
    { id: 'first', ch: 0, title: _t('收下温室的玉米'), gold: 60, items: { ash_salt: 3 }, done: () => n('harvest'), next: toReap, why: [
      _t('在培育种出来的食材，就是餐厅的货源。'),
      _t('点熟了的玉米，收进仓库。')] },
    { id: 'catch', ch: 0, title: _t('抓一份素材带回家'), gold: 100, energy: 4, gear: ['iron_shovel'], done: () => n('teleport'), next: toHome, why: [
      _t('探险抓到的食材，也能下锅。'),
      _t('点「扫描」找裂隙，看准亮色区按「抓住！」，再「传送」回仓库。')] },
    { id: 'dish', ch: 0, title: _t('做第一道菜'), gold: 80, items: { blue_corn: 6, deer_mushroom: 6, ash_salt: 6 }, done: cooked, next: () => toDish(), why: [
      _t('种的玉米、抓的绒菇，一起下锅，客人才有得吃。'),
      _t('加盐用火烤，变成「香熟」就停火。')] },
    { id: 'guest', ch: 0, title: _t('招待 2 位客人'), gold: 100, items: { ash_salt: 4 }, goal: 2, count: () => n('serve_customer'), next: toGuests, why: [
      _t('客人会自己进门、点菜、付金币，关掉游戏也照常营业。'),
      _t('等客人的时候，先去培育把空地种上。')] },
    { id: 'spend', ch: 0, title: _t('用赚到的金币加大收纳箱'), gold: 60, done: () => n('bigger_box'), next: toBox, why: [
      _t('餐厅赚的金币，投回探险和培育，食材就会更多更好。'),
      _t('先给收纳箱加 1 列，下次探险能带更多回家。')], pack: { gold: 200, energy: 4, items: { blue_corn: 6, deer_mushroom: 6 } } },
    { id: 'hire', ch: 1, title: _t('请第一位员工'), gold: 150, items: { pot_bottom: 1, rust_plate: 1 }, done: () => S().staff.length > 0, next: toHire, why: [
      _t('人手越多，能招待的客人越多。'),
      _t('先请厨师，缺的食材会自动补买。')] },
    { id: 'pot', ch: 1, title: _t('打造一口煮锅'), gold: 80, done: () => S().unlockedUtensils.includes(POT), next: toPot, why: [
      _t('厨具越多，能做的菜越多。材料你已经有了。'),
      _t('打造煮锅，再送一座煤气灶。')] },
    { id: 'range', ch: 1, title: _t('把煤气灶摆进店里'), gold: 100, items: { ash_bamboo: 6, ash_salt: 3 }, done: () => S().layout.some(f => f.id === RANGE) || (n('place_furniture') && !S().furnitureInv[RANGE]), next: () => toPlace('stove', _t('炉灶'), RANGE), why: [
      _t('灶台摆进店里，才能卖水煮的菜。'),
      _t('位置可以随时再改。')] },
    { id: 'soup', ch: 1, title: _t('做一道水煮菜'), gold: 120, items: { ash_bamboo: 6, ash_salt: 3 }, done: () => S().dishes.some(d => d.methods?.includes('boil')), next: () => toDish(SOUP, 'boil'), why: [
      _t('菜单越丰富，客人越容易点到喜欢的。'),
      _t('竹笋加盐，手法换成「水煮炖煮」，慢慢加热。')] },
    { id: 'stock', ch: 1, title: _t('补满厨房的食材'), gold: 120, items: { ash_bamboo: 6, ash_salt: 6 }, done: () => n('recipe_buy'), next: toBuy, why: [
      _t('缺料时客人点不到菜，会不高兴地离开，还扣名声。'),
      _t('先看「按菜谱采购」，市场没有的再去订。自己种的不用花钱。')] },
    { id: 'upgrade', ch: 1, title: _t('升级一次餐厅设施'), gold: 150, done: () => Object.entries(D.UPGRADES).some(([key]) => S().upgrades[key] > (key === 'decor' ? 0 : 1)), next: toUpgrade, why: [
      _t('出菜更快、客人更耐心、更省食材，选一项来升。'),
      _t('升级永久有效。')] },
    { id: 'daily', ch: 1, title: _t('领一次每日奖励'), gold: 200, done: () => n('daily'), next: toDaily, why: [
      _t('每天 4 个任务，平常玩就会完成。'),
      _t('奖励有金币、经验和传送能源。')] },
    { id: 'floor', ch: 1, title: _t('第一次扩建'), gold: 500, done: () => S().floor > 0, next: toFloor, why: [
      _t('店面变大，就能放更多桌子。'),
      _t('金币不够时，多做几道菜，别让食材断货。')] },
    { id: 'table', ch: 1, title: _t('多摆一张餐桌'), gold: 200, done: () => tables() > 2 && !G.editMode, next: () => tables() > 2 && !has('#draftBar:not([hidden])') ? leaveWindow() || ['', ''] : toPlace('table', _t('餐桌'), TABLE), why: [
      _t('桌子越多，同时用餐的客人越多。库存里已经有一张。'),
      _t('留出走道，让人走得到。')], pack: { gold: 800, energy: 4, items: { monster_loin: 4, glow_spore_cap: 4, crystal_crab: 3, rad_chili: 3 } } },
    { id: 'gear', ch: 2, title: _t('穿上一件装备'), gold: 100, gear: ['scrap_helm'], done: () => Object.keys(S().adv.equip).length > 0, next: toGear, why: [
      _t('穿上铁铲，攻击力更高。'),
      _t('打首领会掉更好的装备。')] },
    { id: 'boss', ch: 2, title: _t('挑战一次首领'), gold: 150, energy: 4, done: () => n('boss'), next: toBoss, why: [
      _t('指针转到彩色区时按「左击」或「右击」，越亮伤害越高。'),
      _t('连续两圈不出手会被打。先练习，不花能源。')] },
    { id: 'skill', ch: 2, title: _t('学一个技能'), gold: 120, done: spent, next: toSkill, why: [
      _t('战斗升级就有技能点，技能会自动放出来。'),
      _t('学错了可以免费重置。')] },
    { id: 'slot', ch: 2, title: _t('把技能放进格子'), gold: 120, energy: 2, items: { pot_bottom: 1, rust_plate: 1 }, done: () => !idleSkill() || slotted().some(id => !['torch', 'hands'].includes(id) && owned().includes(id)), next: toSlot, why: [
      _t('技能放进格子，战斗时才会用上。'),
      _t('战斗等级越高，格子越多。')] },
    { id: 'craft', ch: 2, title: _t('亲手做一件装备'), gold: 150, done: () => n('craft'), next: toCraft, why: [
      _t('杂物能做装备，锅盖盾的材料已经有了。'),
      _t('用不上的装备可以拆解，拿回材料。')] },
    { id: 'win', ch: 2, title: _t('打赢一场战斗'), gold: 200, done: () => n('win_fight'), next: toBoss, why: [
      _t('先挑「简单」，穿好装备再上。'),
      _t('首领各有克制的打法，多练几次就熟。')] },
    { id: 'haul', ch: 2, title: _t('一共抓到 5 份素材'), gold: 200, goal: 5, count: () => n('capture'), next: toHaul, why: [
      _t('多抓一些再「传送」，更省能源。大的素材占格子多。'),
      _t('越稀有的素材，卖出的菜越贵。')], pack: { gold: 400, energy: 6, gear: ['radio_ring'], items: { titan_bone: 3, velvet_ear: 3, mutant_squid: 3 } } },
    { id: 'sow', ch: 3, title: _t('种一次速生作物'), gold: 60, done: () => n('plant'), next: () => toSow(QUICK), why: [
      _t('速生作物 15 秒就熟，适合急用。'),
      _t('别的作物慢，但收得多，不玩时也会长。')] },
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
      _t('用收成换种不出来的零件。'),
      _t('不想做的订单，可以换一张。')], pack: { gold: 400, energy: 4, items: { old_battery: 3, copper_coil: 3, scrap_wire: 4 } } }
  ];
  const LAST = [
    _t('想扩建得更远，还要完成探险、培育或图鉴的目标。'),
    _t('看到红点就有事可做，不懂就点左上角的「？」。')];
  // Where each set goes on once the opening is over.
  const KEYS = ['', 'btnModeRest', 'btnModeMap', 'btnFarm'], NEXT = [
    [1, _t('雇人、添厨具、把店变大')], [2, _t('打首领、学技能、做装备')], [3, _t('多种几块地、请帮手')]];

  const ofChapter = ch => STEPS.filter(s => s.ch === ch), SETS = CHAPTERS.map((_, ch) => ofChapter(ch));
  const at = ch => S().guide.at[ch], over = ch => at(ch) >= SETS[ch].length;
  // The set that belongs here: the opening everywhere until it is over, then the one of this scene, or -1.
  function here() {
    if (!over(0)) return 0;
    const ch = { rest: 1, hub: 2, map: 2, ar: 2, farm: 3 }[G.mainMode];
    return ch && !over(ch) ? ch : -1;
  }
  const step = () => SETS[here()]?.[at(here())];
  const active = () => { const g = S().guide; return !g.done && !g.off && !!step(); };
  const reached = s => s.count ? s.count() >= s.goal : !!s.done();
  // Nothing else is open that the player has to answer first.
  const calm = () => $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting && $('awayCard').hidden && $('advCard').hidden && !has('.merchant-modal.open:not(#guideModal)');

  // ---- Pictures: small scenes put together from the game's own art, so nothing here can look different from the game.
  // SHEETS: file, columns, rows. A scene is [backdrop, ...things], a thing [sheet, cell, size, centre in %, foot in %, turned]. The size is in hundredths of the scene's height.
  const SHEETS = { people: ['people.png', 8, 4], act: ['act.png', 6, 2], furn: ['furn.png', 5, 4], icon: ['icons.png', 4, 4], foe: ['foes.png', 4, 1], grow: ['growth.webp', 3, 3], prop: ['advprops.png', 4, 3], camp: ['advcamp.png', 4, 1], boss: ['bosses.webp', 5, 1] };
  const me = () => { const n = S().bossSprite ?? 8; return n < 8 ? n : n + 8; };   // front views stand in rows 1 and 3
  const TABLE_AT = 0, STOVE = 4, GAS = 5, BOWL = 18, PACK = 19, COINS = 8, MEDAL = 9, ENERGY = 11;
  const SCENES = {
    dish: ['room', ['furn', STOVE, 105, 24, 4], ['people', 'me', 92, 47, 3], ['item', 'blue_corn', 40, 62, 8], ['item', 'deer_mushroom', 26, 74, 8], ['furn', BOWL, 70, 91, 0]],
    guest: ['room', ['act', 1, 88, 24, 6], ['furn', TABLE_AT, 88, 42, 0], ['act', 2, 88, 60, 6, 1], ['people', 3, 88, 86, 4, 1]],
    first: ['green', ['grow', 0, 74, 18, 4], ['grow', 2, 90, 46, 2], ['people', 'me', 88, 78, 3, 1]],
    spend: ['rift', ['icon', COINS, 60, 12, 14], ['people', 'me', 92, 36, 3], ['furn', PACK, 118, 63, -4], ['item', 'deer_mushroom', 42, 90, 8]],
    hire: ['sand', ['people', 'me', 88, 20, 4], ['people', 0, 96, 50, 4, 1], ['people', 7, 88, 72, 4, 1], ['people', 19, 84, 91, 4, 1]],
    pot: ['room', ['item', 'pot_bottom', 40, 15, 10], ['icon', 4, 66, 37, 6], ['book', 'u_boil_pot', 78, 64, 8], ['item', 'rust_plate', 40, 88, 10]],
    range: ['room', ['furn', GAS, 122, 34, -2], ['people', 'me', 92, 66, 3, 1], ['icon', 13, 44, 88, 12]],
    soup: ['room', ['item', 'ash_bamboo', 46, 14, 10], ['furn', GAS, 108, 38, -2], ['book', 'u_boil_pot', 40, 38, 58], ['act', 0, 94, 66, 3, 1], ['furn', BOWL, 70, 88, 0]],
    stock: ['room', ['people', 5, 92, 16, 3], ['item', 'blue_corn', 44, 37, 8], ['item', 'ash_bamboo', 44, 55, 8], ['item', 'ash_salt', 36, 70, 8], ['act', 0, 94, 88, 3, 1]],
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
    last: ['cover']
  };
  const cell = (n, of) => of > 1 ? n * 100 / (of - 1) + '%' : '0%';
  function thing([sheet, id, size, x, foot, turned]) {
    const at = `--s:${size};left:${x}%;bottom:${foot + (sheet === 'item' && foot ? 9 : 0)}%;${turned ? '--flip:-1;' : ''}`;
    if (['item', 'kit', 'book'].includes(sheet)) return `<i class="as-text" style="${at}">${sheet === 'item' ? G.itemIco(D.ITEMS[id]) : sheet === 'book' ? D.bookPic(id) : D.kitPic(id)}</i>`;
    const [file, cols, rows] = SHEETS[sheet], n = id === 'me' ? me() : id;
    return `<i style="${at}background:url('./art/${file}') ${cell(n % cols, cols)} ${cell(Math.floor(n / cols), rows)}/${cols * 100}% ${rows * 100}%"></i>`;
  }
  const paint = id => { const [place, ...list] = SCENES[id]; $('guideArt').className = 'quest-art ' + place; $('guideArt').innerHTML = list.map(thing).join(''); };
  const mini = id => { const list = SCENES[id].slice(1), one = list[MINI[id] ?? 0]; return `<span class="quest-mini">${thing([one[0], one[1], 100, 50, 0])}</span>`; };
  // Which thing of a scene stands for the step in the list.
  const MINI = { dish: 0, guest: 0, spend: 2, first: 1, hire: 1, pot: 2, range: 0, soup: 2, upgrade: 0, stock: 3, catch: 1, home: 2, gear: 0, boss: 2, skill: 0, slot: 0, daily: 0, floor: 4, table: 1, craft: 3, win: 0, haul: 0, sow: 1, reap: 1, fix: 0, level: 3, helper: 2, robot: 1, swap: 3 };

  // ---- The card
  // A reward: gold and energy first, then every thing in a row of its own, picture, name, number.
  const things = r => [...(r.gear || []).map(id => [D.kitPic(id), D.EQUIP_ITEMS[id].name, 1]), ...Object.entries(r.items || {}).map(([id, k]) => [G.itemIco(D.ITEMS[id]), name(id), k])];
  const gift = (r, title, two = things(r).length > 2) => `<div class="guide-gift"><div class="gift-head"><span>${title}</span>${r.energy ? `<b><i class="coin energy"></i>+${r.energy}</b>` : ''}<b>${COIN}${D.money(r.gold)}</b></div>${things(r).length ? `<ul${two ? ' class="two"' : ''}>${things(r).map(([ico, what, k]) => `<li><i>${ico}</i><span>${what}</span><b>×${k}</b></li>`).join('')}</ul>` : ''}</div>`;
  const packOf = ch => SETS[ch].at(-1).pack;
  const lines = list => `<ul class="help-lines">${list.map(x => `<li>${x}</li>`).join('')}</ul>`;
  // How the three scenes feed each other: at the start as a promise, at the end as three keys to go on with.
  const LOOP = { farm: [3, '100% 33.3333%', 'furniture', FARM, _t('种食材')], trip: [2, '100% 100%', '', TRIP, _t('抓食材')], rest: [1, '75% 100%', 'furniture', DINER, _t('做菜卖给客人')] };
  const spot = ([ch, pos, sheet, where, what], keys) => `<${keys ? `button data-quest="${ch}"` : 'div'}><span aria-hidden="true" class="game-sprite ${sheet}" style="--pos:${pos}"></span><p><b>${where}${keys ? '&nbsp;›' : ''}</b>${what}</p></${keys ? 'button' : 'div'}>`;
  const loop = keys => `<div class="guide-loop"><section>${spot(LOOP.farm, keys)}${spot(LOOP.trip, keys)}</section><i aria-hidden="true">➜</i><section>${spot(LOOP.rest, keys)}</section><p>${COIN}<span>${_t('赚到的金币再投回去，种得更多、走得更远')}</span></p></div>`;
  let skipAsked = 0;
  // One sheet for all of it: small line, title, body, main key, and a text key or none.
  function sheet(art, small, title, body, go, onGo, more = '', all = null, onMore = turnOff) {
    skipAsked = 0;
    paint(art); $('guideStep').textContent = small; $('guideTitle').textContent = title; $('guideBody').innerHTML = body;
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
      _t('先花几分钟，把这三处各走一遍。')]) + loop(), _t('开张！'), closeCard);
    g.seen[0] = -1; G.save();
  }
  function openCard() {
    const s = step(), g = S().guide;
    if (!s) return;
    sheet(s.id, `${CHAPTERS[s.ch]} · ${at(s.ch) + 1}/${SETS[s.ch].length}`, s.title, lines(s.why) + gift(s, _t('完成奖励')), _t('好，带我去做'), closeCard, _t('不需要指引'), openList);
    if (g.seen[s.ch] !== at(s.ch)) { g.seen[s.ch] = at(s.ch); G.save(); }
  }
  // A key with data-quest leads to the scene of that set.
  function questKeys() {
    $('guideBody').querySelectorAll('[data-quest]').forEach(b => { b.onclick = () => { resume(); if (!at(b.dataset.quest)) delete S().guide.seen[b.dataset.quest]; $('guideModal').classList.remove('open'); if (G.window) $('closeDrawer').click(); $(KEYS[b.dataset.quest]).click(); tick(); }; });
  }
  // All sets: what is done, what comes, what each pays, and a way to each scene. The set of this scene stands first.
  const total = () => SETS.reduce((n, _, ch) => n + Math.min(at(ch), SETS[ch].length), 0);
  function openList() {
    const first = here(), order = CHAPTERS.map((_, ch) => ch).sort((a, b) => (b === first) - (a === first) || over(a) - over(b) || a - b);
    sheet('floor', _t`已完成 ${total()}/${STEPS.length}`, _t('主线任务'), order.map(ch => {
      const locked = ch && !over(0), go = ch && !locked && !over(ch) && ch !== first;
      return `<section class="quest-chapter ${over(ch) ? 'over' : ''}"><h3><span>${CHAPTERS[ch]}</span>${go ? `<button class="pill-btn" data-quest="${ch}">${_t('去做')}</button>` : `<small>${over(ch) ? '✓' : locked ? _t`完成「${CHAPTERS[0]}」后开始` : `${at(ch)}/${SETS[ch].length}`}</small>`}</h3><ol>${SETS[ch].map((s, i) => `<li class="${i < at(ch) ? 'done' : i === at(ch) && !locked ? 'now' : ''}">${mini(s.id)}<span>${s.title}</span><em>${i < at(ch) ? '✓' : (s.energy ? `<i class="coin energy"></i>${s.energy} ` : '') + COIN + s.gold}</em></li>`).join('')}</ol>${over(ch) ? '' : gift(packOf(ch), _t('全部完成再得'))}</section>`;
    }).join('') + bankNote(), _t('继续'), () => { resume(); closeCard(); });
    questKeys();
  }
  // Energy that did not fit is not lost.
  const bankNote = () => S().guide.bank ? `<p class="exp-note">${_t`还有 ${S().guide.bank} 点传送能源装不下，用掉一些后会自动补上。`}</p>` : '';
  // What was caught is only safe at home.
  const boxNote = ch => ch === 2 && S().cruiseActive && S().boxes[0].length ? `<p class="exp-note">${_t('收纳箱里还有战利品。先点「传送」送回仓库，直接返航会清空。')}</p>` : '';
  const LEFT = ch => NEXT.filter(([to]) => to !== ch && !over(to));
  function openChapter(ch) {
    // The diner has no end: say what the next bigger floor takes.
    const left = LEFT(ch), floor = ch === 1 && D.FLOORS[S().floor + 1];
    sheet('done' + ch, CHAPTERS[ch], ch ? _t('这一套完成了！') : _t('餐厅开张了！'), (ch ? '' : `<p class="guide-next">${_t('接下来想去哪边都行，点一处，到了会有人带你：')}</p>` + loop(true)) + gift(packOf(ch), _t('奖励已经收下'), !ch || undefined) + bankNote() + boxNote(ch) +
      (ch ? `<div class="guide-ways"><p class="guide-next">${_t('别处还有任务，想做再去：')}</p>${left.map(([to, what]) => `<p><b>${CHAPTERS[to]}</b><span>${what}</span><button class="pill-btn" data-quest="${to}">${_t('去做')}</button></p>`).join('')}</div>` : '') + (floor ? `<p class="guide-next">${S().gold >= floor.cost ? _t('下个目标：金币够了，到「餐厅升级」再扩建一次。') : _t`下个目标：攒 ${D.money(floor.cost)} 金币，再扩建一次。`}</p>` : ''), _t('知道了'), closeCard);
    questKeys();
  }
  function openLast(ch = 3) {
    sheet('last', _t('主线任务完成'), _t('餐厅交给你了！'), gift(packOf(ch), _t('奖励已经收下')) + bankNote() + boxNote(ch) + lines(LAST), _t('开始经营'), closeCard);
  }
  const closeCard = () => { $('guideModal').classList.remove('open'); tick(); };
  function turnOff() {
    if (!skipAsked) { skipAsked = 1; $('guideSkip').textContent = _t('再点一次关闭指引。以后可以在「设置 › 教程」重新打开'); return; }
    S().guide.off = true; G.save(); closeCard();
  }
  $('guideModal').onclick = e => { if (e.target === $('guideModal')) closeCard(); };

  function give(r) {
    S().gold += r.gold;
    if (r.items) G.gift(r.items);
    if (r.energy) G.giveEnergy(r.energy);
    for (const id of r.gear || []) S().adv.gearInv[id] = (S().adv.gearInv[id] || 0) + 1;
  }
  function claim() {
    const s = step(), g = S().guide;
    if (!active() || !reached(s)) return;
    give(s); if (s.pack) give(s.pack);
    g.at[s.ch]++;
    if (s.pack && !s.ch && here() > 0) g.seen[here()] = 0;   // the closing card has just said where to go: no second card on top of it
    if (CHAPTERS.every((_, ch) => over(ch))) g.done = true;
    G.cue('coin'); G.touch(); G.save(); G.hud();
    if (g.done) openLast(s.ch); else if (s.pack) openChapter(s.ch); else if (calm() && !reached(step())) openCard();
    tick();
  }
  // Burnt everything before a dish was made: a little more to try with.
  function refill() {
    const foods = step().id === 'dish' && !cooked() ? FIRST : step().id === 'soup' ? SOUP : null;
    if (!foods || S().labDraft?.pot?.length || Object.keys(S().vault).some(id => S().vault[id] > 0 && D.ITEMS[id] && !D.isSpice(id) && D.ITEMS[id].cat !== 'junk')) return;
    G.gift(Object.fromEntries(foods.map((id, i) => [id, i ? 1 : 2]))); G.save();
    G.toast(_t`又找到一些「${name(foods[0])}」，再试一次`);
  }

  // ---- The bar and the ring
  let shown = '', aim = '', moved = false;
  function tick() {
    if (document.hidden) return;
    // show must be a real true or false: it is compared with bar.hidden. A null here kept a stopped bar on screen.
    const lesson = window.RIFT_LESSONS?.current(), on = active(), show = !!(on || lesson) && $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting, bar = $('guideBar');
    $('app').classList.toggle('guide-calm', on && !lesson && here() === 0);
    if (bar.hidden === show) bar.hidden = !show;
    if (!show) { $('guideRing').hidden = true; return; }
    if (on) refill();
    const s = lesson || step(), ok = lesson ? window.RIFT_LESSONS.reached(s) : reached(s), [sel, text] = ok ? ['', ''] : s.next();
    const count = s.count && s.goal > 1 && !ok ? ` ${Math.max(0, Math.min(s.goal, Math.floor(s.count())))}/${s.goal}` : '', no = lesson ? _t('教程') : `${at(s.ch) + 1}/${SETS[s.ch].length}`;
    const html = `<span class="guide-no">${no}</span><span class="guide-text"><b>${ok ? '✓ ' : ''}${s.title}${count}</b><small>${ok ? _t('做到了！点这里领取奖励') : text}</small></span><i>${ok ? COIN + s.gold : '?'}</i><span class="guide-x" role="button" aria-label="${_t('中断教程')}">✕</span>`;
    if (html !== shown) { shown = html; bar.innerHTML = html; bar.classList.toggle('ok', ok); }
    if (!lesson && S().guide.seen[s.ch] !== at(s.ch) && !ok && calm() && !$('guideModal').classList.contains('open')) { if (!s.ch && !at(0) && S().guide.seen[0] === undefined) openIntro(); else openCard(); }
    point(cardOpen() ? '' : sel);
  }
  function point(sel) {
    const ring = $('guideRing'), el = sel && [...document.querySelectorAll(sel)].find(x => x.offsetParent);
    if (!el || has('.merchant-modal.open')) { ring.hidden = true; aim = ''; return; }
    if (aim !== sel) { aim = sel; moved = false; }
    const box = el.getBoundingClientRect(), app = $('app').getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
    // Out of sight in a long page: brought into view once, then the player is free to scroll.
    let clip = el.parentElement;
    while (clip && clip !== $('app') && !(clip.scrollHeight > clip.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(clip).overflowY))) clip = clip.parentElement;
    const view = (clip || $('app')).getBoundingClientRect(), dock = clip !== $('app') && clip?.querySelector('.lab-dock, .store-detail'), low = dock && !dock.contains(el) ? dock.getBoundingClientRect().top : view.bottom;
    if (y < view.top + 6 || y > low - 14) {
      ring.hidden = true;
      if (!moved && clip !== $('app')) { moved = true; clip.scrollTop += y - (view.top + low) / 2; }
      return;
    }
    ring.hidden = false;
    const top = Math.max(box.top - 4, view.top), bottom = Math.min(box.bottom + 4, low);   // only around what can be seen of it
    Object.assign(ring.style, { left: box.left - app.left - 4 + 'px', top: top - app.top + 'px', width: box.width + 8 + 'px', height: bottom - top + 'px' });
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
  const row = () => S().guide.done && !missed() ? '' : `<button class="quest-row" id="questRow"><span><b>${_t('主线任务')}</b><small>${missed() ? _t('老店也能补做，做过的马上领奖') : step() ? `${CHAPTERS[here()]} · ${step().title}` : _t('别处还有任务')}</small></span><i>${total()}/${STEPS.length} ›</i></button>`;
  // What the lessons (lessons.js) share with the main quest.
  const tools = { has, toPage, toScene, leaveWindow, DINER, TRIP, FARM, toSow, toReap, toSwap, toHelper, toFarmUp, toHire, toBuy, toCruise, toCatch, toHome, toHaul, toBoss, toSkill, toGear, toDaily, sheet, mini, bankNote, give, close: closeCard };
  window.RIFT_GUIDE = { tools, gifts: STEPS.flatMap(s => [...(s.gear || []), ...(s.pack?.gear || [])]), resume, openList, row, get left() { return !S().guide.done; }, get missed() { return missed(); }, get off() { return !!S().guide.off; }, _test: { STEPS, SETS, SCENES, CHAPTERS, here, tick, claim, reached, active, openLast, openChapter, get aim() { return aim; } } };
})();
