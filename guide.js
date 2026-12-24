// The main quest of a new player: four chapters of small goals, from the first dish to a bigger diner. It ends once every basic thing was done once.
// A bar above the dock says what to do now, a ring shows the key to press, a card explains why, and a list shows the whole quest.
// Rewards are what the next step needs, so nobody is stuck, and each chapter ends with a pack of gold, energy and materials.
// app.js counts what was done (noteGuide, state.guide.n); this file only reads it, so steps may be done early or in any way.
(function () {
  'use strict';
  const G = window.RIFT_GAME;
  if (!G) return;
  const { D, COIN } = G, $ = id => document.getElementById(id), S = () => G.state;
  const n = type => S().guide.n[type] || 0, has = sel => document.querySelector(sel), name = id => D.ITEMS[id].name;
  const POT = 'boil_pot', RANGE = 'f_gas_range', TABLE = 'f_scrap_table', FIRST = ['deer_mushroom', 'ash_salt'], SOUP = ['ash_bamboo', 'ash_salt'];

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
      return next && !(food.length && !D.isSpice(next)) ? [`[data-pick="${next}"]`, _t`放 1 份「${name(next)}」`] : food.length ? ['#btnPickDone', _t('点「放好了」')] : ['.pick-add', _t('选一样食材')];
    }
    if (has('#btnLabRun.running')) return ['#btnLabRun', _t('变成「香熟」就马上停火！')];
    if (!food.length) return ['#btnLabAdd', _t('先往锅里放食材')];
    const done = Math.max(...food.map(it => it.h / D.labLimit(it)));
    if (!steps.includes(way0) && done < .86 && has('#btnLabMethod b')?.textContent !== D.LAB_METHODS[way0].name) return ['#btnLabMethod', _t`点「换手法」，选「${D.LAB_METHODS[way0].name}」`];
    if (!steps.length) return ['#btnLabRun', way0 === 'flame' ? _t('点一下开火，约 1 秒后再点一下停火') : _t('点一下开火，约 4 秒后再点一下停火')];
    if (done >= .86) return ['#btnLabReset', _t('烧焦了，没关系。点两下「重来」')];
    if (done < .42) return ['#btnLabRun', _t('还没熟，再开火一下')];
    return ['#btnLabServe', _t('熟了，点「出菜」')];
  }
  function toFarm() {
    if (G.editMode) return leaveWindow();
    if (G.mainMode !== 'farm') return toScene('btnFarm', FARM);
    if (!$('farmSheet').hidden) {
      if (!n('harvest') && has('.plot.ripe')) return ['#closeFarm', _t('先关上，收下熟了的作物')];
      return has('.batch-choice.picked') ? ['#farmGo', _t('点下面的按钮，开始培育')] : ['.batch-choice:not(:disabled)', _t('选一样想种的食材')];
    }
    if (!n('harvest')) return has('.plot.ripe') ? ['.plot.ripe', _t('点熟了的作物，收进仓库')] : ['', _t('等作物成熟，再点它收下')];
    return has('.plot.fallow') ? ['.plot.fallow', _t('点空着的地块，再种一批')] : ['', _t('等一块地空出来，再种一批')];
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
    if (!has(`[data-build="${tab}"].active`)) return [`[data-build="${tab}"]`, _t`点「${tabName}」`];
    return [`#buildBody [data-card="${id}"]`, _t`点「${D.FURNITURE.find(f => f.id === id).name}」`];
  }
  function toCruise() {
    if (G.editMode) return leaveWindow();
    if (!['hub', 'map', 'ar'].includes(G.mainMode)) return toScene('btnModeMap', TRIP);
    if (G.window) return leaveWindow();
    if (G.mainMode !== 'ar') return ['#expedition', _t('往下找到「巡航探索」，点「出发」')];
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
    return has('#btnLearn:not(:disabled)') ? ['#btnLearn', _t('点「学习」或「升级」')] : has('.tree-node.todo') ? ['.tree-node.todo', _t('点一个亮着的技能')] : ['[data-branch].todo', _t('点有红点的分支')];
  }
  const canLearn = () => G.learnable().length > 0;
  const upCost = ([key, u]) => { const lv = S().upgrades[key]; return lv < u.max ? Math.round(u.baseCost * Math.pow(u.mult, key === 'decor' ? lv : lv - 1)) : Infinity; };
  function toUpgrade() {
    const [key, u] = Object.entries(D.UPGRADES).sort((a, b) => upCost(a) - upCost(b))[0], cost = upCost([key, u]);
    if (S().gold < cost) return ['', short(cost)];
    return toPage('rest', 'btnRest', 'rest', 'upg', _t('运作经营'), _t('餐厅升级')) || [`[data-upg="${key}"]`, _t`升级「${u.name}」`];
  }
  const spareGear = () => { const a = S().adv, id = Object.keys(a.gearInv).find(k => a.gearInv[k] > 0); return id ? [id, D.EQUIP_ITEMS[id].slot] : a.equipBag[0] ? [a.equipBag[0].uid, a.equipBag[0].slot] : null; };
  function toGear() {
    const one = spareGear(), way = toPage('trip', 'btnTrip', 'trip', one ? 'gear' : 'store', _t('装备属性'), one ? _t('装备配置') : _t('装备仓库'));
    if (way) return way;
    if (!one) return has('[data-craft]:not(:disabled)') ? ['[data-craft]', _t('点「制作」')] : ['[data-new]', _t('选一件材料足够的装备来制作')];
    const key = `#gearPick [data-equip="${one[0]}"]`;
    return has(key) ? [key, _t('点「装备」，穿上它')] : [`[data-place="${one[1]}"]`, _t`点「${D.EQUIP_SLOTS.find(x => x.id === one[1]).name}」的格子`];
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
  // `pack` stands on the last step of a chapter and is given on top. The gold in all covers about the first three floors, the energy about one day.
  const spent = () => Object.values(S().adv.tree || {}).reduce((a, b) => a + b, 0) > 2;
  const CHAPTERS = [_t('开张营业'), _t('后厨升级'), _t('走进废土'), _t('越开越大')];
  const STEPS = [
    { id: 'dish', ch: 0, title: _t('做第一道菜'), gold: 60, items: { deer_mushroom: 4, ash_salt: 4 }, done: cooked, next: () => toDish(), why: [
      _t('客人吃你做的菜，付金币。金币用来把店变大。'),
      _t('蘑菇加盐，下锅用火烤，变成「香熟」就停火。')] },
    { id: 'guest', ch: 0, title: _t('招待 2 位客人'), gold: 80, goal: 2, count: () => n('serve_customer'), next: () => G.editMode ? leaveWindow() : G.mainMode !== 'rest' ? toScene('btnModeRest', DINER) : leaveWindow() || ['', _t('客人正在过来，看看店里')], why: [
      _t('客人会自己进门、点菜、付钱，坐着看就好。'),
      _t('关掉游戏，餐厅也会继续营业。')] },
    { id: 'farm', ch: 0, title: _t('收一次，种一次'), gold: 100, done: () => n('harvest') && n('plant'), next: toFarm, why: [
      _t('温室里种什么就收什么，不玩时也会长，不会枯萎。'),
      _t('先收熟的，再在空地种一批。')] },
    { id: 'hire', ch: 0, title: _t('请第一位员工'), gold: 100, items: { pot_bottom: 1, rust_plate: 1 }, done: () => S().staff.length > 0, next: toHire, why: [
      _t('人手越多，能招待的客人越多。'),
      _t('先请厨师，缺的食材会自动补买。')], pack: { gold: 200, items: { deer_mushroom: 6, blue_corn: 6, ash_salt: 4 } } },
    { id: 'pot', ch: 1, title: _t('打造一口煮锅'), gold: 80, done: () => S().unlockedUtensils.includes(POT), next: toPot, why: [
      _t('厨具越多，能做的菜越多。材料你已经有了。'),
      _t('打造煮锅，再送一座煤气灶。')] },
    { id: 'range', ch: 1, title: _t('把煤气灶摆进店里'), gold: 100, items: { ash_bamboo: 6, ash_salt: 3 }, done: () => S().layout.some(f => f.id === RANGE) || (n('place_furniture') && !S().furnitureInv[RANGE]), next: () => toPlace('stove', _t('炉灶'), RANGE), why: [
      _t('灶台摆进店里，才能卖水煮的菜。'),
      _t('位置可以随时再改。')] },
    { id: 'soup', ch: 1, title: _t('做一道水煮菜'), gold: 120, items: { ash_bamboo: 6, ash_salt: 3 }, done: () => S().dishes.some(d => d.methods?.includes('boil')), next: () => toDish(SOUP, 'boil'), why: [
      _t('菜单越丰富，客人越容易点到喜欢的。'),
      _t('竹笋加盐，手法换成「水煮炖煮」，慢慢加热。')] },
    { id: 'upgrade', ch: 1, title: _t('升级一次餐厅设施'), gold: 120, done: () => Object.entries(D.UPGRADES).some(([key]) => S().upgrades[key] > (key === 'decor' ? 0 : 1)), next: toUpgrade, why: [
      _t('出菜更快、客人更耐心、更省食材，选一项来升。'),
      _t('升级永久有效。')], pack: { gold: 300, items: { rust_plate: 6, scrap_wire: 4, broken_glass: 3 } } },
    { id: 'catch', ch: 2, title: _t('去巡航抓一份素材'), gold: 120, done: () => n('capture'), next: toCatch, why: [
      _t('先扫描，再对准 🌀 裂隙进去。不开相机也能玩。'),
      _t('指针转到亮色区时按「抓住！」，按错会少一颗心。')] },
    { id: 'home', ch: 2, title: _t('把素材送回仓库'), gold: 120, energy: 4, gear: ['iron_shovel'], done: () => n('teleport'), next: toHome, why: [
      _t('点「传送」送回仓库，厨房才能用。'),
      _t('没传送就返航，箱里的东西会丢掉。')] },
    { id: 'gear', ch: 2, title: _t('穿上一件装备'), gold: 120, gear: ['scrap_helm'], done: () => Object.keys(S().adv.equip).length > 0, next: toGear, why: [
      _t('穿上刚拿到的铁铲，攻击力更高。'),
      _t('打首领会掉更好的装备。')] },
    { id: 'boss', ch: 2, title: _t('挑战一次首领'), gold: 150, energy: 4, done: () => n('boss'), next: toBoss, why: [
      _t('指针转到彩色区时按「左击」或「右击」，越亮伤害越高。'),
      _t('先练习，免费。挑战打输也有奖励。')] },
    { id: 'skill', ch: 2, title: _t('学一个技能'), gold: 120, done: spent, next: toSkill, why: [
      _t('战斗升级就有技能点，技能会自动放出来。'),
      _t('学错了可以免费重置。')] },
    { id: 'slot', ch: 2, title: _t('把技能放进格子'), gold: 120, energy: 2, done: () => !idleSkill() || slotted().some(id => !['torch', 'hands'].includes(id) && owned().includes(id)), next: toSlot, why: [
      _t('技能放进格子，战斗时才会用上。'),
      _t('战斗等级越高，格子越多。')], pack: { gold: 400, energy: 6, items: { monster_loin: 4, glow_spore_cap: 4, crystal_crab: 3, rad_chili: 3 } } },
    { id: 'daily', ch: 3, title: _t('领一次每日奖励'), gold: 200, done: () => n('daily'), next: toDaily, why: [
      _t('每天 4 个任务，平常玩就会完成。'),
      _t('奖励有金币、经验和传送能源。')] },
    { id: 'floor', ch: 3, title: _t('第一次扩建'), gold: 500, done: () => S().floor > 0, next: toFloor, why: [
      _t('店面变大，就能放更多桌子。'),
      _t('金币不够时，多做几道菜，别让食材断货。')] },
    { id: 'table', ch: 3, title: _t('多摆一张餐桌'), gold: 200, done: () => tables() > 2, next: () => toPlace('table', _t('餐桌'), TABLE), why: [
      _t('桌子越多，同时用餐的客人越多。库存里已经有一张。'),
      _t('留出走道，让人走得到。')], pack: { gold: 1500, energy: 12, gear: ['radio_ring'], items: { titan_bone: 3, velvet_ear: 3, mutant_squid: 3, old_battery: 3, copper_coil: 3, scrap_wire: 4 } } }
  ];
  const LAST = [
    _t('想扩建得更远，还要完成探险、培育或图鉴的目标。'),
    _t('「图鉴」里有还没发现的素材、菜谱和生物。'),
    _t('看到红点就有事可做，不懂就点左上角的「？」。')];

  const step = () => STEPS[S().guide.at];
  const active = () => { const g = S().guide; return !g.done && !g.off && !!step(); };
  const reached = s => s.count ? s.count() >= s.goal : !!s.done();
  // Nothing else is open that the player has to answer first.
  const calm = () => $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting && $('awayCard').hidden && $('advCard').hidden && !has('.merchant-modal.open:not(#guideModal)');

  // ---- The card
  // A reward: gold and energy first, then every thing in a row of its own, picture, name, number.
  const things = r => [...(r.gear || []).map(id => [D.kitPic(id), D.EQUIP_ITEMS[id].name, 1]), ...Object.entries(r.items || {}).map(([id, k]) => [G.itemIco(D.ITEMS[id]), name(id), k])];
  const gift = (r, title) => `<div class="guide-gift"><div class="gift-head"><span>${title}</span>${r.energy ? `<b>⚡ +${r.energy}</b>` : ''}<b>${COIN}${D.money(r.gold)}</b></div>${things(r).length ? `<ul${things(r).length > 4 ? ' class="two"' : ''}>${things(r).map(([ico, what, k]) => `<li><i>${ico}</i><span>${what}</span><b>×${k}</b></li>`).join('')}</ul>` : ''}</div>`;
  const ofChapter = ch => STEPS.filter(s => s.ch === ch), packOf = ch => ofChapter(ch).at(-1).pack;
  const chapterName = ch => _t`第 ${ch + 1} 章 · ${CHAPTERS[ch]}`;
  const lines = list => `<ul class="help-lines">${list.map(x => `<li>${x}</li>`).join('')}</ul>`;
  let skipAsked = 0;
  // One sheet for all of it: small line, title, body, main key, and a text key or none.
  function sheet(small, title, body, go, onGo, more = '', all = false) {
    skipAsked = 0;
    $('guideStep').textContent = small; $('guideTitle').textContent = title; $('guideBody').innerHTML = body;
    $('guideGo').textContent = go; $('guideGo').onclick = onGo;
    $('guideAll').hidden = !all;
    $('guideSkip').hidden = !more; $('guideSkip').textContent = more;
    $('toast').classList.remove('show');   // it would lie over the title
    $('guideModal').classList.add('open');
    G.pageTop($('guideBody'));
  }
  function openCard() {
    const s = step(), g = S().guide;
    if (!s) return;
    sheet(chapterName(s.ch) + ` · ${g.at + 1}/${STEPS.length}`, s.title, lines(s.why) + gift(s, _t('完成奖励')), _t('好，带我去做'), closeCard, _t('不需要指引'), true);
    if (g.seen !== g.at) { g.seen = g.at; G.save(); }
  }
  // The whole quest: what is done, what comes, and what each chapter pays.
  function openList() {
    const at = S().guide.at;
    sheet(_t`已完成 ${at}/${STEPS.length}`, _t('主线任务'), CHAPTERS.map((_, ch) => {
      const list = ofChapter(ch), first = STEPS.indexOf(list[0]), over = at >= first + list.length;
      return `<section class="quest-chapter ${over ? 'over' : ''}"><h3>${chapterName(ch)}${over ? ' ✓' : ''}</h3><ol start="${first + 1}">${list.map((s, i) => `<li class="${first + i < at ? 'done' : first + i === at ? 'now' : ''}"><span>${s.title}</span><em>${first + i < at ? '✓' : (s.energy ? `⚡${s.energy} ` : '') + COIN + s.gold}</em></li>`).join('')}</ol>${over ? '' : gift(packOf(ch), _t('整章奖励'))}</section>`;
    }).join('') + bankNote(), _t('继续主线'), () => { resume(); closeCard(); });
    G.pageTop($('guideBody')); $('guideBody').querySelector('.now')?.scrollIntoView({ block: 'center' });
  }
  // Energy that did not fit is not lost.
  const bankNote = () => S().guide.bank ? `<p class="exp-note">${_t`还有 ${S().guide.bank} 点传送能源装不下，用掉一些后会自动补上。`}</p>` : '';
  function openChapter(ch) {
    sheet(chapterName(ch), _t('这一章完成了！'), gift(packOf(ch), _t('整章奖励，已经收下')) + bankNote() + `<p class="guide-next">${_t`接下来：${chapterName(ch + 1)}`}</p>`, _t('进入下一章'), closeCard);
  }
  function openLast() {
    sheet(_t('主线任务完成'), _t('餐厅交给你了！'), gift(packOf(CHAPTERS.length - 1), _t('毕业奖励，已经收下')) + bankNote() + lines(LAST), _t('开始经营'), closeCard);
  }
  const closeCard = () => { $('guideModal').classList.remove('open'); tick(); };
  $('guideSkip').onclick = () => {
    if (!skipAsked) { skipAsked = 1; $('guideSkip').textContent = _t('再点一次关闭指引。以后可以在「设置 › 教程」重新打开'); return; }
    S().guide.off = true; G.save(); closeCard();
  };
  $('guideAll').onclick = openList;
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
    g.at++;
    if (!step()) g.done = true;
    G.cue('coin'); G.touch(); G.save(); G.hud();
    if (g.done) openLast(); else if (s.pack) openChapter(s.ch); else if (calm()) openCard();
    tick();
  }
  // Burnt everything before a dish was made: a little more to try with.
  function refill() {
    const foods = !S().guide.at && !cooked() ? FIRST : step().id === 'soup' ? SOUP : null;
    if (!foods || S().labDraft?.pot?.length || Object.keys(S().vault).some(id => S().vault[id] > 0 && D.ITEMS[id] && !D.isSpice(id) && D.ITEMS[id].cat !== 'junk')) return;
    G.gift({ [foods[0]]: 2, [foods[1]]: 1 }); G.save();
    G.toast(_t`又找到一些「${name(foods[0])}」，再试一次`);
  }

  // ---- The bar and the ring
  let shown = '', aim = '', moved = false;
  function tick() {
    if (document.hidden) return;
    const on = active(), show = on && $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting, bar = $('guideBar');
    $('app').classList.toggle('guide-calm', on && S().guide.at < 2);
    if (bar.hidden === show) bar.hidden = !show;
    if (!show) { $('guideRing').hidden = true; return; }
    refill();
    const s = step(), ok = reached(s), [sel, text] = ok ? ['', ''] : s.next();
    const count = s.count && !ok ? ` ${Math.min(s.goal, s.count())}/${s.goal}` : '';
    const html = `<span class="guide-no">${S().guide.at + 1}/${STEPS.length}</span><span class="guide-text"><b>${ok ? '✓ ' : ''}${s.title}${count}</b><small>${ok ? _t('做到了！点这里领取奖励') : text}</small></span><i>${ok ? COIN + s.gold : '?'}</i>`;
    if (html !== shown) { shown = html; bar.innerHTML = html; bar.classList.toggle('ok', ok); }
    if (S().guide.seen !== S().guide.at && !ok && calm() && !$('guideModal').classList.contains('open')) openCard();
    point(sel);
  }
  function point(sel) {
    const ring = $('guideRing'), el = sel && [...document.querySelectorAll(sel)].find(x => x.offsetParent);
    if (!el || has('.merchant-modal.open')) { ring.hidden = true; aim = ''; return; }
    if (aim !== sel) { aim = sel; moved = false; }
    const box = el.getBoundingClientRect(), app = $('app').getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
    // Out of sight in a long page: brought into view once, then the player is free to scroll.
    let clip = el.parentElement;
    while (clip && clip !== $('app') && !(clip.scrollHeight > clip.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(clip).overflowY))) clip = clip.parentElement;
    const view = (clip || $('app')).getBoundingClientRect(), dock = clip !== $('app') && clip?.querySelector('.lab-dock'), low = dock && !dock.contains(el) ? dock.getBoundingClientRect().top : view.bottom;
    if (y < view.top + 6 || y > low - 14) {
      ring.hidden = true;
      if (!moved && clip !== $('app')) { moved = true; clip.scrollTop += y - (view.top + low) / 2; }
      return;
    }
    ring.hidden = false;
    const top = Math.max(box.top - 4, view.top), bottom = Math.min(box.bottom + 4, low);   // only around what can be seen of it
    Object.assign(ring.style, { left: box.left - app.left - 4 + 'px', top: top - app.top + 'px', width: box.width + 8 + 'px', height: bottom - top + 'px' });
  }
  $('guideBar').onclick = () => { if (reached(step())) claim(); else openCard(); };
  setInterval(tick, 250);
  document.addEventListener('click', () => setTimeout(tick, 0));

  // For the tutorial tab in Settings: a key to go on with the first steps, while any are left.
  function resume() { const g = S().guide; if (g.done) return; delete g.off; G.save(); tick(); }
  // The way in from the daily page, while the quest runs.
  const row = () => S().guide.done ? '' : `<button class="quest-row" id="questRow"><span><b>${_t('主线任务')}</b><small>${chapterName(step().ch)} · ${step().title}</small></span><i>${S().guide.at}/${STEPS.length} ›</i></button>`;
  window.RIFT_GUIDE = { resume, openList, row, get left() { return !S().guide.done; }, get off() { return !!S().guide.off; }, _test: { STEPS, CHAPTERS, tick, claim, reached, active, openLast, openChapter, get aim() { return aim; } } };
})();
