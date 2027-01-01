  // ---- The stock page of the kitchen: what is there, how much of it the menu uses in an hour, how long it lasts, and which kind to collect next.
  // Portions a second of a dish, when nothing is known yet: from the tables and the passers-by.
  const guessPace = (dishes, share) => Math.min(paceNow()?.guests || D.FOOTFALL.perHour(state.rep), tableCount() * 3600 / D.FOOTFALL.visitSec) / 3600 * (share ?? 1 / Math.max(1, dishes));
  // What the menu uses: { id: { hour: pieces an hour, guess: some of it is an estimate, dishes: [names], bought: the chef buys it by himself } }.
  // A dish that sold nothing lately may simply have run out, so it is estimated and not taken for unwanted.
  function menuUse() {
    const dishes = getActiveMenuDishes().filter(d => !missingStations(dishMethods(d)).length && Object.keys(d.materials || {}).length), out = {}, chef = chefOrders(), keep = 1 - thriftNow();
    const totalW = dishes.reduce((s, d) => s + D.dishOrderWeight(d), 0) || 1;
    for (const d of dishes) {
      const sold = state.market.pace?.[d.id], known = sold > 0, hour = (known ? sold : guessPace(dishes.length, D.dishOrderWeight(d) / totalW)) * 3600 * keep, buys = chef && wantsAutoBuy(d) && !tooDear(d);
      for (const [id, k] of Object.entries(d.materials)) {
        if (!D.ITEMS[id]) continue;
        const u = out[id] ||= { hour: 0, guess: false, dishes: [], bought: false };
        u.hour += hour * k; u.guess ||= !known; u.bought ||= buys && canOrder(id); u.dishes.push(d.name.replace(_t('【UR】'), ''));
      }
    }
    return out;
  }
  const STOCK_LOW = 6, STOCK_OUT = 1;      // hours: soon gone, nearly gone
  const lasts = h => h * 60 < 1 ? _t('用完了') : h < 1 ? _t`约 ${Math.floor(h * 60)} 分钟` : h < 24 ? _t`约 ${h < 10 ? Number(h.toFixed(1)) : Math.round(h)} 小时` : h < 240 ? _t`约 ${Math.floor(h / 24)} 天` : _t('10 天以上');
  const perHour = n => D.money(n < 10 ? Number(n.toFixed(1)) : Math.round(n));
  const STOCK_SORTS = [['soon', _t('最快用完')], ['use', _t('每小时用量')], ['few', _t('数量少→多')], ['many', _t('数量多→少')], ['tier', _t('品质高→低')]];
  const STOCK_SHOWN = [['', _t('全部素材')], ['menu', _t('菜单要用')], ['low', _t('快用完')], ['spare', _t('菜单用不到')]];
  const stockView = {};
  const freshStock = () => Object.assign(stockView, { cat: '', tier: '', show: '', sort: 'soon', open: '', order: null, drawn: {} });
  freshStock();
  // One line of the list: { id, it, have, use, left: hours, low }. Things never owned that no dish asks for stay in the codex.
  function stockRows() {
    const use = menuUse();
    return [...Object.keys(D.ITEMS), ...D.CURIOS].filter(id => state.vault[id] > 0 || use[id]).map(id => {      // copies of curio foods are not among the keys
      const have = state.vault[id] || 0, u = use[id], left = u ? have / u.hour : Infinity;
      return { id, it: D.ITEMS[id], have, use: u, left, low: !!u && !u.bought && left < STOCK_LOW };
    });
  }
  // What the player has to see to first, then what the chef buys anyway, then what no dish uses.
  const stockRank = r => r.use ? r.use.bought ? 1 : 0 : 2;
  const STOCK_BY = { soon: (a, b) => stockRank(a) - stockRank(b) || (a.use ? a.left - b.left : b.have - a.have), use: (a, b) => (b.use?.hour || 0) - (a.use?.hour || 0) || b.have - a.have, few: (a, b) => a.have - b.have, many: (a, b) => b.have - a.have, tier: (a, b) => b.it.tier - a.it.tier || b.have - a.have };
  const stockFits = r => passes(stockView, r.it) && ({ menu: !!r.use, low: r.low, spare: !r.use }[stockView.show] ?? true);
  function stockLine(r) {
    const u = r.use, [tone, word] = !u ? ['off', _t('菜单用不到')] : u.bought ? ['chef', _t('厨师会补')] : [r.left < STOCK_OUT ? 'out' : r.left < STOCK_LOW ? 'low' : 'fine', lasts(r.left)];
    return `<span class="rec-ico">${itemIco(r.it)}</span><span class="lot-name"><strong>${D.rarity(r.it.tier)} ${r.it.name}</strong><small>${u ? _t`每小时用 ${perHour(u.hour)}` + (u.guess ? ' · ' + _t('估计') : '') : catName(r.it.cat)}</small></span><span class="stock-n"><b>${D.money(r.have)}</b><em class="${tone}">${word}</em></span>`;
  }
  const stockMore = r => `<div class="vault-detail">${r.use ? `<p>${_t('🍲 菜单上用它的菜：')}${[...new Set(r.use.dishes)].join(_t('、'))}</p>` : ''}<div class="ways"><b>${_t('获得方式')}</b>${itemWays(r.id).map(([ico, name, text]) => `<p><span>${ico} ${name}</span><span>${text}</span></p>`).join('')}</div></div>`;
  // The card on top: the kind that runs out first, or, when the chef buys everything, the kind that costs the most gold.
  function stockSummary(rows) {
    const cats = FILTER_CATS.filter(([cat]) => cat && cat !== 'junk').map(([cat, name]) => {
      const all = rows.filter(r => r.use && r.it.cat === cat), own = all.filter(r => !r.use.bought).sort((a, b) => a.left - b.left), paid = r => r.use.hour * D.orderPrice(r.id);
      const chef = all.filter(r => r.use.bought).sort((a, b) => paid(b) - paid(a));
      return { cat, name, all, first: own[0] || chef[0] || rows.filter(r => r.it.cat === cat).sort((a, b) => b.have - a.have)[0], left: own.length ? own[0].left : Infinity, own: own.length > 0, guess: chef.some(r => r.use.guess), gold: chef.reduce((sum, r) => sum + paid(r), 0) };
    });
    const used = cats.filter(c => c.all.length), worst = used.filter(c => c.own).sort((a, b) => a.left - b.left)[0], dear = used.filter(c => c.gold).sort((a, b) => b.gold - a.gold)[0], gold = n => COIN + D.money(Math.round(n));
    const [head, text] = !used.length ? [_t('菜单上还没有在卖的菜'), _t('有菜在卖，才算得出每小时要用多少。')]
      : worst?.left < 24 ? [worst.left * 60 < 1 ? _t`最缺：${worst.name}，已经用完` : _t`最缺：${worst.name}，${lasts(worst.left)}用完`, _t`最先用完的是「${worst.first.it.name}」。`]
      : dear ? [_t('厨师会自动进货，不怕断货'), dear.guess ? _t`自己收集${dear.name}最省金币。` : _t`自己收集${dear.name}最省，每小时约省 ${gold(dear.gold)}`] : [_t('食材都够用一天以上'), _t('可以放心收集别的。')];
    const tile = c => { const [tone, word] = !c.all.length ? ['off', _t('菜单用不到')] : c.own ? [c.left < STOCK_OUT ? 'out' : c.left < STOCK_LOW ? 'low' : 'fine', lasts(c.left)] : ['chef', _t('厨师会补')];
      return `<button data-stock-cat="${c.cat}" aria-pressed="${stockView.cat === c.cat}"><span class="rec-ico">${c.first ? itemIco(c.first.it) : ''}</span><span><b>${c.name}</b><em class="${tone}">${word}</em><small>${c.all.length ? c.own ? _t`每小时用 ${perHour(c.all.reduce((sum, r) => sum + r.use.hour, 0))}` : c.guess ? _t('用量还在估计') : _t`每小时 ${gold(c.gold)}` : '—'}</small></span></button>`; };
    return `<h3>${head}</h3><p>${text}</p><div class="stock-cats">${cats.map(tile).join('')}</div>`;
  }
  // The list keeps its order while it is read: numbers change every second, and a line must not slip away from under the finger.
  // Only what changed is written, into the keys that are there already.
  function renderStock() {
    const pane = $('restStockPane'), v = stockView, rows = stockRows(), byId = new Map(rows.map(r => [r.id, r])), shown = rows.filter(stockFits);
    const fresh = !v.order || !pane.querySelector('.stock-list');
    if (fresh) v.order = shown.sort(STOCK_BY[v.sort]).map(r => r.id);
    const added = shown.map(r => r.id).filter(id => !v.order.includes(id));
    v.order.push(...added);
    const list = v.order.filter(id => byId.has(id)), parts = { sum: stockSummary(rows) };
    for (const id of list) { const r = byId.get(id); parts['l:' + id] = stockLine(r); parts['m:' + id] = v.open === id ? stockMore(r) : ''; }
    const line = id => `<div class="stock-row"><button class="market-lot" data-stock="${id}" aria-expanded="${v.open === id}">${parts['l:' + id]}</button><div data-more="${id}">${parts['m:' + id]}</div></div>`;
    const none = `<div class="vault-empty">${_t('没有符合条件的素材。')}</div>`, was = v.drawn; v.drawn = parts; v.lines = list.join();
    if (fresh) {
      pane.innerHTML = `<section class="stock-sum">${parts.sum}</section>
        <div class="filter-plate stock-find"><div class="stock-keys">${PICK.key({ list: STOCK_SHOWN, value: v.show, name: _t('显示范围'), attr: 'data-stock-key="show"' })}${PICK.key({ list: STOCK_SORTS, value: v.sort, name: _t('排序'), attr: 'data-stock-key="sort"' })}</div><div class="filter-bar" id="stockFilter"></div></div>
        <div class="market-lots stock-list">${list.map(line).join('') || none}</div>
        <details class="rule-fold" data-fold="stock"><summary>${_t('用量怎么算')}</summary><p>${_t`看最近 ${D.SHOP.batchMin} 分钟卖了几份菜，再算每样食材一小时用多少。刚开卖或卖完的菜，按客流估计。`}</p><p>${_t('只算菜单用掉的，没算培育和采集会补回多少。')}</p><p>${_t('「厨师会补」的食材会自动花金币买。自己收集就能省下这些钱。')}</p></details>`;
      renderFilter($('stockFilter'), v, () => stockFind({}));
      pane.onclick = e => {
        const row = e.target.closest?.('[data-stock]'), cat = e.target.closest?.('[data-stock-cat]');
        if (cat) return stockFind({ cat: v.cat === cat.dataset.stockCat ? '' : cat.dataset.stockCat });
        if (!row) return;
        v.open = v.open === row.dataset.stock ? '' : row.dataset.stock;
        if (v.open && v.sort === 'soon' && v.open === v.order[0] && menuUse()[v.open]) noteGuide('stock_first');
        // An open card above the pressed line closes and takes its height with it: the pressed line is held where it was.
        const at = row.getBoundingClientRect?.().top;
        noteGuide('stock_look'); renderStock();
        if (at !== undefined) $('tabKitchen').scrollTop += row.getBoundingClientRect().top - at;
        row.parentElement.scrollIntoView?.({ block: 'nearest' });
      };
      pane.onchange = e => { const key = e.target.dataset?.stockKey; if (key) stockFind({ [key]: e.target.value }); };
      return;
    }
    if (was.sum !== parts.sum) pane.querySelector('.stock-sum').innerHTML = parts.sum;
    const box = pane.querySelector('.stock-list');
    if (added.length) { if (!box.querySelector('.stock-row')) box.innerHTML = ''; box.insertAdjacentHTML('beforeend', added.map(line).join('')); }
    for (const id of list) {
      const key = box.querySelector(`[data-stock="${id}"]`), more = box.querySelector(`[data-more="${id}"]`);
      if (!key || added.includes(id)) continue;
      if (was['l:' + id] !== parts['l:' + id]) key.innerHTML = parts['l:' + id];
      if (was['m:' + id] !== parts['m:' + id]) more.innerHTML = parts['m:' + id];
      key.setAttribute('aria-expanded', String(v.open === id));
    }
  }
  // Another filter or order: the list is put together again and starts at its first line.
  function stockFind(change) {
    Object.assign(stockView, change, { open: '', order: null });
    noteGuide('stock_sort'); renderStock();
    const box = $('tabKitchen'), list = box.querySelector?.('.stock-list'), plate = box.querySelector?.('.stock-find');
    if (list && plate && list.getBoundingClientRect().top < plate.getBoundingClientRect().bottom) list.scrollIntoView({ block: 'start' });
  }
  // From outside, such as a letter: to the stock page from wherever the player is.
  function openStock() {
    if (editMode) setBuildMode(false);
    if (mainMode !== 'rest') setMainMode('rest');
    openDrawer('kitchen', 'stock');
  }

