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
    // Closing costs guests, so the boss only goes when nothing is left to sell, and not while the first steps are being learned.
    if (!chefs.length && (firstDay() || dishes.some(portionsOf))) return false;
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

