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
