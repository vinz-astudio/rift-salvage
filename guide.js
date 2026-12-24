// The first steps of a new player: one small goal at a time, from the first dish to the first bigger floor.
// A bar above the dock says what to do now, a ring shows the key to press, and a card explains why.
// app.js counts what was done (noteGuide, state.guide.n); this file only reads it, so steps may be done early or in any way.
(function () {
  'use strict';
  const G = window.RIFT_GAME;
  if (!G) return;
  const { D, COIN } = G, $ = id => document.getElementById(id), S = () => G.state;
  const n = type => S().guide.n[type] || 0, has = sel => document.querySelector(sel), name = id => D.ITEMS[id].name;
  const POT = 'boil_pot', RANGE = 'f_gas_range', FIRST = ['deer_mushroom', 'ash_salt'];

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

  function toDish() {
    const way = toPage('rest', 'btnMenu', 'menu', 'lab', _t('菜单设计'), _t('菜品实验'));
    if (way) return way;
    const pot = S().labDraft?.pot || [], steps = S().labDraft?.steps || [], food = pot.filter(it => !D.isSpice(it.id));
    if (has('#btnServeDish')) return ['#btnServeDish', _t('点「出菜」，菜就写进菜单')];
    if (has('#btnMethodBack')) return ['[data-way="flame"]', _t('选「直火炙烤」')];
    if (has('#btnPickDone')) {
      const next = FIRST.find(id => !pot.some(it => it.id === id) && S().vault[id] > 0);
      return next && !(food.length && !D.isSpice(next)) ? [`[data-pick="${next}"]`, _t`放 1 份「${name(next)}」`] : food.length ? ['#btnPickDone', _t('点「放好了」')] : ['.pick-add', _t('选一样食材')];
    }
    if (has('#btnLabRun.running')) return ['#btnLabRun', _t('变成「香熟」就马上停火！')];
    if (!food.length) return ['#btnLabAdd', _t('先往锅里放食材')];
    const done = Math.max(...food.map(it => it.h / D.labLimit(it)));
    if (!steps.length) return ['#btnLabRun', _t('点一下开火，约 1 秒后再点一下停火')];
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
  function toRange() {
    if (!G.editMode) {
      if (G.mainMode !== 'rest') return toScene('btnModeRest', DINER);
      return leaveWindow() || ['#btnEditLayout', _t('点右下角的「布置」')];
    }
    if (has('#draftBar:not([hidden])')) return ['#draftPut', _t('拖到合适的位置，点「完成」放下')];
    if (!has('[data-build="stove"].active')) return ['[data-build="stove"]', _t('点「炉灶」')];
    return [`#buildBody [data-card="${RANGE}"]`, _t`点「${D.FURNITURE.find(f => f.id === RANGE).name}」`];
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
    return has('#btnLearn:not(:disabled)') ? ['#btnLearn', _t('点「学习」或「升级」')] : has('.tree-node.todo') ? ['.tree-node.todo', _t('点一个亮着的技能')] : ['[data-branch].todo', _t('点有红点的分支')];
  }
  const canLearn = () => G.canLearn();
  function toFloor() {
    const next = D.FLOORS[1];
    if (S().gold < next.cost) return ['', short(next.cost)];
    return toPage('rest', 'btnRest', 'rest', 'upg', _t('运作经营'), _t('餐厅升级')) || ['#btnExpand', _t('点「扩建」')];
  }

  // ---- The steps. done(): reached. gold, items: the reward. why: the card.
  const spent = () => Object.values(S().adv.tree || {}).reduce((a, b) => a + b, 0) > 2;
  const STEPS = [
    { id: 'dish', title: _t('做第一道菜'), gold: 60, done: cooked, next: toDish, why: [
      _t('你在废土开了一家小餐厅。做出菜，客人就会来吃，付的金币用来把店变大。'),
      _t('食材从三个地方来：「探险」抓得快，「培育」慢但稳定，「食材市场」用金币买。'),
      _t('菜要自己发明。先用蘑菇加盐，放进锅里用火烤，烤到「香熟」就停火。')] },
    { id: 'guest', title: _t('招待 2 位客人'), gold: 80, goal: 2, count: () => n('serve_customer'), next: () => G.editMode ? leaveWindow() : G.mainMode !== 'rest' ? toScene('btnModeRest', DINER) : leaveWindow() || ['', _t('客人正在过来，看看店里')], why: [
      _t('菜已经在卖了。客人会自己进门、点菜、吃完付钱，老板会做菜和端菜，你不用动手。'),
      _t('每卖一份，就用掉一份食材。没有食材时，店里会自己慢慢捡一些回来。'),
      _t('关掉游戏，餐厅也会继续营业。')] },
    { id: 'farm', title: _t('收一次，种一次'), gold: 80, done: () => n('harvest') && n('plant'), next: toFarm, why: [
      _t('「培育」是你的温室。种什么就收什么，不玩的时候也会继续长，不会枯萎。'),
      _t('先收下已经熟的，再在空地种一批。刚开始可以种只要 15 秒的。')] },
    { id: 'hire', title: _t('请第一位员工'), gold: 60, items: { pot_bottom: 1, rust_plate: 1 }, done: () => S().staff.length > 0, next: toHire, why: [
      _t('老板一个人忙不过来，请人就能接待更多客人。'),
      _t('厨师会自动买菜单缺的食材，服务员会端菜和收拾桌子。先请厨师比较省心。'),
      _t('员工每小时要领一次日薪，也会累，记得在「人员管理」排班。')] },
    { id: 'pot', title: _t('打造一口煮锅'), gold: 60, done: () => S().unlockedUtensils.includes(POT) || S().unlockedUtensils.length > 3, next: toPot, why: [
      _t('厨具越多，做菜的手法越多，菜也越值钱。材料刚才已经送给你了。'),
      _t('有些手法要用专门的炉灶。打造煮锅，会送你一座煤气灶。')] },
    { id: 'range', title: _t('把煤气灶摆进店里'), gold: 80, done: () => S().layout.some(f => f.id === RANGE) || (n('place_furniture') && !S().furnitureInv[RANGE]), next: toRange, why: [
      _t('家具要摆进店里才有用。摆好煤气灶，就能卖水煮的菜。'),
      _t('以后也在这里加桌子：桌子越多，同时用餐的客人越多。')] },
    { id: 'catch', title: _t('去巡航抓一份素材'), gold: 100, done: () => n('capture'), next: toCatch, why: [
      _t('巡航是最快的找素材方法，稀有素材也在这里。会用到相机，不开也能玩。'),
      _t('先扫描，再对准 🌀 裂隙进去。指针转到亮色区时按「抓住！」，按中几次就抓到了。'),
      _t('按错会少一颗心，心没了，这份素材就跑掉。')] },
    { id: 'home', title: _t('把素材送回仓库'), gold: 100, done: () => n('teleport'), next: toHome, why: [
      _t('抓到的东西先放在收纳箱。点「传送」送回仓库，厨房才能用。'),
      _t`一次花 ${D.BOX_TELEPORT_COST} 点传送能源，所以多抓一些再送。没传送就返航，箱里的东西会丢掉。`] },
    { id: 'boss', title: _t('挑战一次首领'), gold: 120, done: () => n('boss'), next: toBoss, why: [
      _t('指针转到彩色区时按「左击」或「右击」，按中最亮的地方伤害最高。'),
      _t('连续两圈不出手，会被首领打中。每位首领还有自己的花样，开打前会提示。'),
      _t('「练习」免费，不限次数。「挑战」花 1 点传送能源，打输也能拿到一部分奖励。')] },
    { id: 'skill', title: _t('学一个技能'), gold: 100, done: spent, next: toSkill, why: [
      _t('战斗会涨经验，每升 1 级给 5 点技能点。技能会在战斗中自动放出来。'),
      _t('学会后到「技能设定」放进格子里，才会用上。')] },
    { id: 'floor', title: _t('第一次扩建'), gold: 300, done: () => S().floor > 0, next: toFloor, why: [
      _t`攒够 ${D.money(D.FLOORS[1].cost)} 金币，就能把店面变大，放更多桌子。`],
      tip: _t('想快一点：在「菜单定价」点「设为最高」，或多做几道菜。「每日」任务也送金币。') }
  ];
  const LAST = [
    _t('你已经会经营这家店了。接下来按自己的喜欢玩：'),
    _t('一路扩建店面，这是主线。后面几次扩建，要先完成探险、培育或图鉴的目标。'),
    _t('在「图鉴」看还有哪些素材、菜谱和生物没发现。'),
    _t('红点表示有事可以做。每个画面左上角的「？」，都有那里的说明。')];

  const step = () => STEPS[S().guide.at];
  const active = () => { const g = S().guide; return !g.done && !g.off && !!step(); };
  const reached = s => s.count ? s.count() >= s.goal : !!s.done();
  // Nothing else is open that the player has to answer first.
  const calm = () => $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting && $('awayCard').hidden && $('advCard').hidden && !has('.merchant-modal.open:not(#guideModal)');

  // ---- The card
  const gift = s => `<p class="guide-gift">${_t('完成奖励')} <b>${COIN}${s.gold}</b>${Object.entries(s.items || {}).map(([id, k]) => ` <b>${G.itemIco(D.ITEMS[id])}${name(id)} ×${k}</b>`).join('')}</p>`;
  const lines = list => `<ul class="help-lines">${list.map(x => `<li>${x}</li>`).join('')}</ul>`;
  let skipAsked = 0;
  function openCard() {
    const s = step(), g = S().guide;
    if (!s) return;
    skipAsked = 0;
    $('guideStep').textContent = _t`新手指引 ${g.at + 1}/${STEPS.length}`;
    $('guideTitle').textContent = s.title;
    $('guideBody').innerHTML = lines(s.why) + (s.tip ? `<p class="lab-tip">💡 ${s.tip}</p>` : '') + gift(s);
    $('guideGo').textContent = _t('好，带我去做');
    $('guideGo').onclick = closeCard;
    $('toast').classList.remove('show');   // it would lie over the title
    $('guideSkip').hidden = false; $('guideSkip').textContent = _t('不需要指引');
    $('guideModal').classList.add('open');
    G.pageTop($('guideBody'));
    if (g.seen !== g.at) { g.seen = g.at; G.save(); }
  }
  function openLast() {
    $('guideStep').textContent = _t('新手指引完成');
    $('guideTitle').textContent = _t('餐厅交给你了！');
    $('guideBody').innerHTML = lines(LAST);
    $('guideGo').textContent = _t('开始经营');
    $('guideGo').onclick = closeCard;
    $('guideSkip').hidden = true;
    $('guideModal').classList.add('open');
    G.pageTop($('guideBody'));
  }
  const closeCard = () => { $('guideModal').classList.remove('open'); tick(); };
  $('guideSkip').onclick = () => {
    if (!skipAsked) { skipAsked = 1; $('guideSkip').textContent = _t('再点一次关闭指引。以后可以在「设置 › 教程」重新打开'); return; }
    S().guide.off = true; G.save(); closeCard();
  };
  $('guideModal').onclick = e => { if (e.target === $('guideModal')) closeCard(); };

  function claim() {
    const s = step(), g = S().guide;
    if (!active() || !reached(s)) return;
    S().gold += s.gold;
    if (s.items) G.gift(s.items);
    g.at++;
    if (!step()) g.done = true;
    G.cue('coin'); G.touch(); G.save(); G.hud();
    if (g.done) openLast(); else if (calm()) openCard();
    tick();
  }
  // Burnt everything before the first dish was made: a little more to try with.
  function refill() {
    if (S().guide.at || cooked() || S().labDraft?.pot?.length || Object.keys(S().vault).some(id => S().vault[id] > 0 && D.ITEMS[id] && !D.isSpice(id) && D.ITEMS[id].cat !== 'junk')) return;
    G.gift({ [FIRST[0]]: 2, [FIRST[1]]: 1 }); G.save();
    G.toast(_t`又找到一些「${name(FIRST[0])}」，再试一次`);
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
    if (S().guide.seen !== S().guide.at && !ok && calm()) openCard();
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
  const resume = () => { const g = S().guide; if (g.done) return; delete g.off; delete g.seen; G.save(); tick(); };
  window.RIFT_GUIDE = { resume, get left() { return !S().guide.done; }, get off() { return !!S().guide.off; }, _test: { STEPS, tick, claim, reached, active, openLast, get aim() { return aim; } } };
})();
