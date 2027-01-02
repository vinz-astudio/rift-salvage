  const priceOf = dish => D.getMenuPrice(dish, state.menu[dish.id], state.rep);

  const soldInMarket = dish => Object.keys(dish.materials || {}).every(id => D.ITEMS[id]?.tier <= D.AUTO_BUY.maxTier);
  const marketCost = dish => Object.entries(dish.materials || {}).reduce((sum, [id, n]) => sum + D.getMerchantSellPrice(id, 2) * n, 0);

  // Deleting a dish is for good. A Collection recipe is a find of its own that cannot come a second time, so it can only be taken off sale.
  // Orders already taken carry their own price and stages, so the kitchen finishes them.
  const canDrop = dish => !D.UR_RECIPES.some(r => r.id === dish.id);
  let dropAsk = '';                                            // the dish whose card asks "really?"; redrawing the page keeps it
  function dropDish(id) {
    const dish = state.dishes.find(d => String(d.id) === id);
    if (!dish || !canDrop(dish)) return;
    window.RIFT_SOCIAL?.dropped(dish, state.menu[id] ? priceOf(dish) : 0);
    state.dishes = state.dishes.filter(d => d !== dish);
    delete state.menu[id];
    if (lab.last?.dish.id === dish.id) lab.last = null;        // the lab's result page would show a dish without a price
    dropAsk = '';
    saveState(); updateHUD(); renderRestaurantMenu();
    toast(_t`已遗忘「${dish.name}」`);
  }


  // The player's own dishes can get another name at any time. Collection recipes and dishes learned from other diners keep theirs.
  const canRename = dish => !dish.isUR && !dish.learnedFrom && canDrop(dish);
  async function renameDish(id) {
    const find = () => state.dishes.find(d => String(d.id) === id && canRename(d));
    if (!find()) return;
    const typed = await ASK.text({ title: _t('给这道菜改名'), text: _t('最多 24 个字'), value: find().name, max: 24, yes: _t('改名') });
    const dish = find(), name = plainName(typed).trim().slice(0, 24);
    if (!dish || !name || name === dish.name) return;
    window.RIFT_SOCIAL?.renamed(dish, state.menu[id] ? priceOf(dish) : 0);
    dish.name = name; _t.own?.(name);
    for (const s of state.seats) if (s?.dishId === dish.id) s.dishName = name;   // orders already taken show the new name too
    noteGuide('rename_dish');
    saveState(); renderRestaurantMenu();
    toast(_t`已改名为「${name}」`);
  }

  // Dishes opened since the last search or filter. They stay in the list even when a change (pausing, a new name) means they no
  // longer match, so the list does not move and the same key can take the change back.
  const menuKept = new Set();
  const MENU_SORTS = [['', _t('默认顺序')], ['edible-down', _t('可食高→低')], ['edible-up', _t('可食低→高')], ['dark-down', _t('污染高→低')], ['dark-up', _t('污染低→高')]];
  function lineStars(dish) {
    const good = dish.edibleStars || 0, dark = dish.darkStars || 0, part = (icon, n) => `<i${n ? '' : ' class="none"'}><i>${icon}</i>×${n}</i>`;
    return { html: part('🍊', good) + part(SKULL_SVG, dark), words: good > 5 ? _t`可食星级 ${good}/6，暗黑星级 ${dark}/5` : _t`可食星级 ${good}/5，暗黑星级 ${dark}/5` };
  }
  // Opens the price page on one dish. A search or filter that hides it is cleared; the order of the list stays.
  function openMenuDish(id) {
    const board = $('menuBoard'), list = board.querySelector('.dish-list');
    board.dataset.pick = String(id);
    showPage('menu', 'price');
    $('restMenuPane').scrollTop = 0;
    const row = list.querySelector('[aria-pressed="true"]');
    if (row) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - (list.clientHeight - row.offsetHeight) / 2;
  }
  // The list lives outside the editor so price changes never reset its scroll or search.
  // Only a new search, filter or order goes back to the top.
  function menuSelection(board, equipOk) {
    const list = board.querySelector('.dish-list'), query = board.querySelector('input'), sort = board.querySelector('.sort-key');
    const filter = board.querySelector('.drop-key'), SHOWN = [['', _t('全部')], ['on', _t('在售')], ['off', _t('暂停')]];
    query.placeholder = _t('搜索菜名');
    query.setAttribute('aria-label', query.placeholder);
    PICK.fill(filter, SHOWN, filter.value, _t('贩卖状态'));
    PICK.fill(sort, MENU_SORTS, sort.value, _t('排序'));
    const dishes = state.dishes;
    board.hidden = !dishes.length;
    if (!dishes.length) { query.value = ''; PICK.fill(filter, SHOWN, ''); PICK.fill(sort, MENU_SORTS, ''); menuKept.clear(); list.replaceChildren(); board.lastRows = null; return []; }
    const refresh = () => {
      $('restMenuPane').scrollTop = 0;
      list.scrollTop = 0;
      board.at = 0;
      menuKept.clear();
      dropAsk = '';
      renderRestaurantMenu();
    };
    query.oninput = filter.onchange = sort.onchange = refresh;
    const term = query.value.trim().toLowerCase();
    const matches = dishes.filter(d => menuKept.has(String(d.id)) || (!term || d.name.toLowerCase().includes(term)) &&
      (!filter.value || !!state.menu[d.id]?.active === (filter.value === 'on')));
    if (sort.value) {
      const [by, way] = sort.value.split('-'), stars = d => d[by + 'Stars'] || 0;
      matches.sort((a, b) => way === 'up' ? stars(a) - stars(b) : stars(b) - stars(a));
    }
    // A deleted dish hands over to the one that moves into its place.
    const current = matches.find(d => String(d.id) === board.dataset.pick) || matches[Math.min(board.at || 0, matches.length - 1)];
    const id = current ? String(current.id) : '';
    if (board.dataset.pick !== id) {
      board.dataset.pick = id;
      $('restMenuPane').scrollTop = 0;
    }
    board.at = Math.max(0, matches.indexOf(current));
    if (id) menuKept.add(id);
    board.querySelector('output').textContent = matches.length + ' / ' + dishes.length;
    board.classList.toggle('short-menu', matches.length < 3);
    const rows = matches.map(d => {
      const active = state.menu[d.id]?.active;
      const issue = !equipOk(d) ? _t('缺设备') : !canCookDishFromVault(d) ? _t('缺料') : '';
      const status = active ? issue || _t('在售') : _t('暂停');
      return [d.id, d.name, status, !active ? 'paused' : issue ? 'short' : '', D.money(priceOf(d)), d === current, lineStars(d)];
    });
    // Restaurant ticks should not replace a list under the player's finger.
    const key = JSON.stringify(rows);
    if (key === board.lastRows) return current ? [current] : [];
    board.lastRows = key;
    const fragment = document.createDocumentFragment();
    for (const [id, title, label, tone, amount, selected, rating] of rows) {
      const row = document.createElement('button');
      row.className = 'dish-line';
      row.dataset.pick = String(id);
      row.setAttribute('aria-pressed', String(selected));
      const stars = document.createElement('span'), name = document.createElement('strong'), status = document.createElement('small'), price = document.createElement('b');
      stars.className = 'line-stars';
      stars.setAttribute('role', 'img');
      stars.setAttribute('aria-label', rating.words);
      stars.innerHTML = rating.html;
      name.textContent = title;
      status.textContent = label;
      status.className = tone;
      price.textContent = amount;
      row.append(stars, name, status, price);
      fragment.append(row);
    }
    if (!matches.length) fragment.append(_t('没有匹配的菜品'));
    const top = list.scrollTop;
    list.replaceChildren(fragment);
    list.scrollTop = top;
    list.onclick = e => {
      const row = e.target.closest('[data-pick]');
      if (!row || row === board) return;
      board.dataset.pick = row.dataset.pick;
      dropAsk = '';
      renderRestaurantMenu();
      $('restMenuPane').scrollTop = 0;
    };
    return current ? [current] : [];
  }

  // One key for every dish, also those off sale. With more fame the limits rise, and it can be pressed again.
  function paintTopAll() {
    const key = $('btnTopAll'), limitOf = d => D.getPriceLimit(d, state.rep), cheap = state.dishes.filter(d => priceOf(d) < limitOf(d));
    if (!key) return;
    key.disabled = !cheap.length;
    key.textContent = cheap.length ? _t`全部设为最高（${cheap.length} 道）` : _t('全部已是最高价');
    key.onclick = () => {
      for (const d of cheap) (state.menu[d.id] ||= { active: false, price: 20 }).price = limitOf(d);
      noteGuide('price'); cue('coin'); saveState(); renderRestaurantMenu();
      toast(_t`${cheap.length} 道菜都调到最高价`);
    };
  }
  function renderRestaurantMenu() {
    paintTopAll();
    const lb = getLayoutBonuses(), maxSeats = tableCount(), vesselCount = getTotalVesselsInVault();
    let html = '';
    const equipOk = d => !missingStations(dishMethods(d)).length;
    const menuPane = $('restMenuPane');
    const board = menuPane.parentElement?.querySelector('#menuBoard');
    const editing = board ? menuSelection(board, equipOk) : state.dishes;
    const expanded = new Set(Array.from(menuPane.querySelectorAll('.dish-stock[open]'), el => el.dataset.stockId));
    const sellable = getActiveMenuDishes().filter(equipOk);
    const totalPortions = sellable.reduce((sum, d) => sum + portionsOf(d), 0);
    if (!state.autoClose && sellable.length > 0 && totalPortions < Math.min(maxSeats, vesselCount)) {
      html += `<div class="rec-desc" style="color:#ffbd6b;">` + _t`⚠️ 可售食材仅够 ${totalPortions} 份。客人点不到菜会离开，还会扣名声。可以打开「缺料自动停业」` + `</div>`;
    }
    html += skipNote();
    const autoShut = state.shut === true;
    html += _t`<div class="rep-box" style="font-size:12px;"><span>${autoShut ? '🔒' : '🍽️'} <b>缺料自动停业</b><small>无菜时暂停接客，保住名声。补料后恢复。</small></span><button class="pill-btn ${state.autoClose ? 'ok' : ''}" id="btnAutoClose" aria-pressed="${state.autoClose}">${state.autoClose ? (autoShut ? _t('停业中') : _t('已开启')) : _t('已关闭')}</button></div>`;
    const wireAutoClose = () => { if ($('btnAutoClose')) $('btnAutoClose').onclick = () => { state.autoClose = !state.autoClose; noteGuide('autoclose'); saveState(); renderRestaurantMenu(); }; };
    if (!state.dishes.length) {
      $('restMenuPane').querySelectorAll('canvas[data-plate]').forEach(cv => { cv.width = 0; });   // phones free the old picture at once
      $('restMenuPane').innerHTML = html + _t`<div style="font-size:14px;color:var(--muted);">尚无已研发或发现的菜品，去「菜品实验」做菜，或去「探险」发现 收藏菜谱！</div>` + `<button class="craft-btn" id="btnFirstDish" style="width:100%;margin-top:12px;">${_t('去做一道菜')}</button>`;
      $('btnFirstDish').onclick = () => showPage('menu', 'lab');
      wireAutoClose();
      return;
    }
    html += _t`
      <details class="rule-fold menu-help"><summary>接单耐心与遗忘菜谱</summary><p>接单后排队、走动、烹调均消耗耐心，出锅即停。装潢和家具可减慢消耗。超时会扣名声，已下锅的食材也没了，还没下锅的退回仓库。可以遗忘自己研发或学来的菜谱，收藏菜谱只能暂停贩卖。</p></details>
      <div class="card-list">
        ${editing.map(d => {
          const m = state.menu[d.id] || { active: false, price: 20 };
          const hasMat = canCookDishFromVault(d);
          const methods = dishMethods(d), missing = missingStations(methods);
          const stages = kitchenPlan(methods, lb);
          const dishMax = D.getDishMaxPrice(d), limit = D.getPriceLimit(d, state.rep), price = priceOf(d);
          const mats = Object.entries(d.materials || {}).map(([k, n]) => `<span class="dish-mat">${D.rarity(D.ITEMS[k].tier)}<span>${_t`${itemIco(D.ITEMS[k])}${D.ITEMS[k].name}×${n}(余${state.vault[k]||0})`}</span></span>`).join(' ') || _t('⚠️ 配方没有食材记录，请重新研发');
          const asking = dropAsk === String(d.id);
          const dropKey = canDrop(d) ? `<button class="text-key" data-drop-dish="${d.id}" aria-expanded="${asking}">${_t('遗忘')}</button>` : '';
          const nameKey = canRename(d) ? ` <button class="text-key" data-rename-dish="${d.id}">${_t('改名')}</button>` : '';
          const dropBox = asking ? _t`<div class="drop-ask"><p>确定遗忘「${d.name}」？遗忘后无法恢复菜谱。已点的单会照常做完。${window.RIFT_SOCIAL?.lostForGood(d) ? _t('这道菜是在别家学来的，不能在那里再学一次。') : ''}</p><button class="pill-btn danger" data-drop-yes="${d.id}">确认遗忘</button><button class="pill-btn" data-drop-no>保留</button></div>` : '';
          return _t`
            <div class="card-row ${d.isUR ? 'ur' : (m.active ? 'done' : '')}">
              <div class="rec-info">
                <div class="dish-top">
                  ${plateHtml(d, 104, true)}
                  <div class="dish-facts">
                    <div class="rec-title">${(d.isUR ? D.rarity(d.tier) + ' ' : '')}${d.name + nameKey} <span style="font-size:13px;color:var(--muted);">(Lv.${d.reqLevel})${missing.length ? "" : _t(" · 烹调 ") + stages.at(-1).end + _t(" 秒 · 基础耐心 ") + D.patienceSeconds(methods.length, state.upgrades.chef) + _t(" 秒")}</span></div>
                    ${starCorner(d)}
                    ${missing.length ? '' : `<div class="rec-desc">${stages.map(x => stationDefs.get(x.id)?.name || _t('备料')).join(' → ')}</div>`}
                  </div>
                </div>
                ${missing.length ? _t`<div class="rec-cost" style="color:#ffd392">暂停接单 · 请摆放：${missing.join(_t('；'))}</div>` : ''}
                <details class="dish-stock" data-stock-id="${d.id}" ${expanded.has(String(d.id)) ? 'open' : ''}><summary>${hasMat ? _t('食材') : _t('缺料 · 食材')}</summary>
                <div class="rec-cost" style="color:${hasMat ? '#c7d6e6' : '#ff9da8" data-lack="1'}">${mats}</div></details>
                ${limit < dishMax ? _t`<div style="font-size:12px;color:var(--amber);margin-top:3px;"><i class="coin rep"></i>名声不足，现在最高卖 ${limit}。名声提升后最高可卖 ${dishMax}</div>` : ''}
                <div class="price-strip">
                  <button class="pill-btn ${m.active ? 'ok' : ''}" data-toggle-dish="${d.id}">${m.active ? (missing.length ? _t('补齐后开卖') : _t('✓ 贩卖中')) : _t('暂停贩卖')}</button>
                  <span style="font-size:13px;">卖价</span>
                  <input class="price-input" aria-label="卖价" type="number" min="1" max="${limit}" value="${price}" data-price-dish="${d.id}" />
                  <span style="font-size:13px;">${COIN}</span>
                  <button class="pill-btn" data-price-top="${d.id}" ${price >= limit ? 'disabled' : ''}>设为最高<b>${D.money(limit)}</b></button>
                </div>
                <div class="dish-foot"><button class="auto-buy" role="checkbox" aria-checked="${m.auto !== false}" data-auto-dish="${d.id}" ${m.active ? '' : 'disabled'}><i aria-hidden="true"></i><span>自动购买材料 <small>${!m.active ? _t('没有贩卖，不会买') : !hasHiredChef() ? _t('聘请厨师后生效') : soldInMarket(d) ? _t`市价每份约 ${marketCost(d)} 金币` : _t('有些食材市场不卖')}</small></span></button>${dropKey}</div>${dropBox}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    const keepHelp = menuPane.querySelector('.menu-help')?.open;
    menuPane.innerHTML = html;
    if (keepHelp) menuPane.querySelector('.menu-help').open = true;
    wirePlates(menuPane);
    menuPane.querySelectorAll('[data-zoom-dish]').forEach(b => { b.onclick = () => zoomDish(b.dataset.zoomDish); });
    wireAutoClose();
    $('restMenuPane').querySelectorAll('[data-toggle-dish]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.toggleDish;
        if (!state.menu[id]) state.menu[id] = { active: true, price: 20 };
        else state.menu[id].active = !state.menu[id].active;
        noteGuide('menu_toggle');
        saveState(); renderRestaurantMenu();
      };
    });
    $('restMenuPane').querySelectorAll('[data-auto-dish]').forEach(b => {
      b.onclick = () => {
        const m = state.menu[b.dataset.autoDish];
        if (!m) return;
        m.auto = m.auto === false;
        saveState(); renderRestaurantMenu();
      };
    });
    $('restMenuPane').querySelectorAll('[data-drop-dish]').forEach(b => {
      b.onclick = () => { dropAsk = dropAsk === b.dataset.dropDish ? '' : b.dataset.dropDish; renderRestaurantMenu(); $('restMenuPane').querySelector('.drop-ask')?.scrollIntoView({ block: 'nearest' }); };
    });
    $('restMenuPane').querySelectorAll('[data-rename-dish]').forEach(b => { b.onclick = () => renameDish(b.dataset.renameDish); });
    $('restMenuPane').querySelectorAll('[data-drop-no]').forEach(b => { b.onclick = () => { dropAsk = ''; renderRestaurantMenu(); }; });
    $('restMenuPane').querySelectorAll('[data-drop-yes]').forEach(b => { b.onclick = () => dropDish(b.dataset.dropYes); });
    $('restMenuPane').querySelectorAll('[data-price-dish]').forEach(inp => {
      inp.onchange = () => {
        const id = inp.dataset.priceDish;
        if (!state.menu[id]) state.menu[id] = { active: true, price: 20 };
        const dish = state.dishes.find(d => String(d.id) === id), max = D.getPriceLimit(dish, state.rep);
        const want = Math.max(1, Math.floor(Number(inp.value)) || 1);
        state.menu[id].price = Math.min(max, want); noteGuide('price');
        if (want > max) toast(_t('这道菜最高卖 ') + max + (max < D.getDishMaxPrice(dish) ? _t(' 金币（名声提升后可以更高）') : _t(' 金币（由食材和星级决定）')));
        saveState(); renderRestaurantMenu();
      };
    });
    $('restMenuPane').querySelectorAll('[data-price-top]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.priceTop;
        if (!state.menu[id]) state.menu[id] = { active: true, price: 20 };
        state.menu[id].price = D.getPriceLimit(state.dishes.find(d => String(d.id) === id), state.rep); noteGuide('price');
        saveState(); renderRestaurantMenu();
      };
    });
  }

  const luring = skill => _t`招客 +${Math.round(D.DOOR.lure(skill) * 100)}% · 安抚 ${Math.round(D.DOOR.calm(skill) * 100)}%`;      // of a waiter standing at the door
  // How the diner is doing, on top of its upgrades. The kitchen clock redraws only this part, so its height never changes.
  function renderDinerInfo() {
    const seats = tableCount(), vessels = getTotalVesselsInVault(), waiting = waitingInside(), short = D.shortMoney, H = window.RIFT_HONORS;
    state.dirtyTables = [...new Set(state.dirtyTables)].filter(idx => Number.isInteger(idx) && idx >= 0 && idx < seats && !state.seats[idx]);
    const { mins, hour, today, big } = readBooks(), fame = readFame(), duels = window.RIFT_DUEL.netToday(state), net = n => (n < 0 ? '−' : n > 0 ? '+' : '') + short(Math.abs(n)), sign = n => n < 0 ? 'loss' : 'gain';
    const bar = (all, parts) => `<div class="books-bar" aria-hidden="true">${parts.map(([kind, n]) => `<i class="${kind}" style="width:${100 * n / Math.max(all, 1)}%"></i>`).join('')}</div>`;
    const span = n => n < 60 ? _t`最近 ${n} 分钟` : _t('最近 1 小时'), sums = (up, down, last, icon, a) => `<div class="books-sums"><div><small>${up}</small><b>${short(a[0])}</b></div><div><small>${down}</small><b>${short(a[1])}</b></div><div class="${sign(a[0] - a[1])}"><small>${last}</small><b>${icon}${net(a[0] - a[1])}</b></div></div>`;
    const fact = (name, n) => `<div><small>${name}</small><b>${n}</b></div>`, key = (kind, name, n) => `<span class="${kind}">${name} <b>${short(n)}</b></span>`;
    // A lost reason: how many times and how many points; only the points when part of the hour was saved without counts.
    const loss = (kind, name) => { const n = fame.hour.times[kind], p = fame.hour[kind]; return `<span class="${kind}">${name} <b>${n == null ? '−' + short(p) : _t`${n} 次 · ${p ? '−' + short(p) : '0'}`}</b></span>`; };
    const warn = state.closed ? _t('已手动打烊，不接待新客人') : vessels < seats ? _t`器皿只有 ${vessels} 件，同时最多做 ${vessels} 份菜` : waiting ? _t`${waiting} 位客人在等座，大家的耐心消耗快到 ${D.CROWD.rush(waiting).toFixed(1)} 倍` : '', out = Math.round(atDoor.lure * 100);
    // The rating (D.FAME): its score in three parts, what it deserves, and which way the reputation goes. Always the same rows, so the height stays.
    const r = readRating(), goal = D.FAME.deserved(r.score), drift = D.FAME.pull(state.rep, r.score), weak = D.FAME.weakest(r);
    const part = (key, name, n, most) => `<button type="button" class="rating-row" data-rating-help="${key}" aria-label="${_t`查看「${name}」评分说明`}"><span>${name}</span><div class="books-bar" aria-hidden="true"><i class="left" style="width:${100 * n / most}%"></i></div><b>${Math.round(n)}/${most}</b><i class="rating-go" aria-hidden="true">›</i></button>`;
    const way = state.rateHold > 0 ? _t`再接待 ${state.rateHold} 位客人后开始评分` : drift > 0 && state.rep < goal ? _t('名声在上升，慢慢升到应得名声') : drift < 0 && state.rep > goal ? _t('名声在下降，最多每天 5%') : _t('名声稳定');
    const tip = !state.ratings ? _t('评分看菜、满意度和装潢') : weak === 'dish' ? _t('评分里最弱的是菜：做星级更高的菜') : weak === 'happy' ? _t('评分里最弱的是满意度：别让客人等太久') : _t('评分里最弱的是装潢：摆上不同种类的家具');
    const showRatingHelp = initialKind => {
      const live = readRating(), ds = decorSum(), liveGoal = D.FAME.deserved(live.score);
      const scaleStrip = [['🍊0', 0], ['🍊1', 10], ['🍊2', 20], ['🍊3', 28], ['🍊4', 36], ['🍊5', 43], ['🍊6', 50]]
        .map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
      const tierRow = (cls, tag, text) => `<div class="rh-tier"><span class="rh-tag ${cls}">${tag}</span><span>${text}</span></div>`;
      const specs = {
        dish: {
          ico: '<i class="rh-ico dish"></i>', title: _t('菜品评分（满分 50）'),
          scoreText: _t`当前 ${Math.round(live.dish)} / 50`,
          meta: _t`近 ${live.n}/${D.FAME.guests} 客`,
          pct: 100 * live.dish / 50,
          howLead: _t('取最近 300 位吃过菜的客人平均分（按 🍊 可食星级）'),
          howBody: `<div class="rh-scale">${scaleStrip}</div>`,
          tips: [
            [_t('菜品实验'), _t('配齐喜欢的味道和口感，做出更高 🍊（高稀有可达 🍊4～6）')],
            [_t('菜单定价'), _t('暂停贩卖低 🍊 菜，让客人尽量点高分菜')],
            [_t('备足食材'), _t('保持高 🍊 菜不断供，避免缺料断供')]
          ]
        },
        happy: {
          ico: '<i class="rh-ico happy"></i>', title: _t('满意度评分（满分 30）'),
          scoreText: _t`当前 ${Math.round(live.happy)} / 30`,
          meta: _t`近 ${live.n}/${D.FAME.guests} 客`,
          pct: 100 * live.happy / 30,
          howLead: _t('取最近 300 位客人平均满意度'),
          howBody: `<div class="rh-tiers">${tierRow('ok', '100%', _t('全程无失误'))}${tierRow('mid', '50%', _t('等位 / 上菜 / 结账慢一次，或菜与厨艺低于期待'))}${tierRow('bad', '0%', _t('失误 2 次以上、气走、没菜吃或中毒'))}</div>`,
          tips: [
            [_t('人手与座位'), _t('多摆餐桌、多请厨师和服务员，减少等待')],
            [_t('减慢掉耐心'), _t('升级「餐厅装潢」，摆放减慢耐心消耗的家具或门面')],
            [_t('缺料自动停业'), _t('在「菜单定价」开启，防止客人没菜吃离开')],
            [_t('厨艺与菜品'), _t('高厨艺厨师上岗、卖高 🍊 菜，别给普通客上毒菜')]
          ]
        },
        decor: {
          ico: '<i class="rh-ico decor"></i>', title: _t('装潢评分（满分 20）'),
          scoreText: _t`当前 ${Math.round(live.decor)} / 20`,
          meta: _t`装潢值 ${ds} / 40`,
          pct: 100 * live.decor / 20,
          howLead: _t('每种不同造型的装饰得 3 点装潢值，2 点 = 1 分，满 40 点得 20 分'),
          howBody: `<div class="rh-cmp"><div class="rh-cmp-col yes"><b>${_t('✓ 计分')}</b>${_t('上限：餐桌 4 种、炉灶 4 种、摆设 10 种（含街边）、地毯 3 种、墙饰 6 种、门面 1 种（换掉木门面）')}</div><div class="rh-cmp-col no"><b>${_t('✕ 不计分')}</b>${_t('同款重复摆放、窗户、墙面和地面、下方「餐厅装潢」升级')}</div></div>`,
          tips: [
            [_t('布置餐厅'), _t('各类都摆几种不同造型，室内、街边和墙上都算')],
            [_t('更换门面'), _t('在「布置 → 门面」换掉木门面')],
            [_t('扩建店面'), _t('腾出更多格子，摆下更多不同种类的家具')]
          ]
        }
      };
      let cur = specs[initialKind] ? initialKind : 'dish';
      const foot = _t`总分 50+30+20=100 → 应得名声 ${state.rateHold > 0 ? '—' : D.money(liveGoal)}（每客微调，日降最多 5%）`;
      const panelHtml = k => {
        const s = specs[k];
        const pct = Math.max(0, Math.min(100, s.pct));
        return `<div class="rh-now"><div class="rh-now-top"><b>${s.scoreText}</b><span>${s.meta}</span></div><div class="rh-bar" aria-hidden="true"><i style="width:${pct}%"></i></div></div>`
          + `<div class="rh-box"><b class="rh-h">${_t('怎么评分')}</b><p class="rh-lead">${s.howLead}</p>${s.howBody}</div>`
          + `<div class="rh-box"><b class="rh-h">${_t('怎么提升')}</b><ul class="rh-tips">${s.tips.map(([act, desc]) => `<li><span class="rh-act">${act}</span><span>${desc}</span></li>`).join('')}</ul></div>`
          + `<div class="rh-foot">${foot}</div>`;
      };
      const tabs = [['dish', _t('菜')], ['happy', _t('满意度')], ['decor', _t('装潢')]];
      const tabsHtml = `<div class="rh-tabs" role="tablist">${tabs.map(([k, label]) => `<button type="button" class="rh-tab${k === cur ? ' on' : ''}" role="tab" aria-selected="${k === cur}" data-rh-tab="${k}">${label}</button>`).join('')}</div>`;
      ASK.sure({ only: true, html: true, cls: 'rating-help-card', icon: specs[cur].ico, title: specs[cur].title, text: `<div class="rh-body">${tabsHtml}<div class="rh-panel">${panelHtml(cur)}</div></div>`, yes: _t('知道了') }).catch(() => {});
      const card = document.querySelector('.ask-card.rating-help-card');
      if (card) {
        const icoEl = card.querySelector('.ask-icon'), titleEl = card.querySelector('h3'), panelEl = card.querySelector('.rh-panel');
        card.querySelectorAll('[data-rh-tab]').forEach(tabBtn => {
          tabBtn.onclick = () => {
            const next = tabBtn.dataset.rhTab;
            if (!specs[next] || next === cur) return;
            cur = next;
            if (icoEl) icoEl.innerHTML = specs[cur].ico;
            if (titleEl) titleEl.textContent = specs[cur].title;
            if (panelEl) panelEl.innerHTML = panelHtml(cur);
            card.querySelectorAll('[data-rh-tab]').forEach(b => {
              const on = b.dataset.rhTab === cur;
              b.classList.toggle('on', on);
              b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
          };
        });
      }
    };
    $('dinerInfo').innerHTML = `
      <section class="diner-card">
        <div class="diner-face">${H.face(state.bossSprite, H.of(state).frame, 60)}
          <div><h3>${D.getRepTitle(state.rep)}</h3><p><i class="coin rep"></i><b>${D.money(state.rep)}</b></p><p>${_t('每单最多')} ${COIN}<b>${D.money(D.getMaxAcceptablePrice(state.rep))}</b></p></div>
          <button class="pill-btn ${state.closed ? 'danger' : 'ok'}" id="btnToggleOpen" aria-pressed="${!state.closed}">${state.closed ? _t('已打烊') : _t('营业中')}</button></div>
        <div class="diner-books">
          <h4>${_t('金币')} · ${span(mins)}</h4>
          ${sums(_t('收入'), _t('开销'), hour.net < 0 ? _t('净亏') : _t('净赚'), COIN, [hour.in, hour.out])}
          ${bar(Math.max(hour.in, hour.out), [['food', hour.food], ['pay', hour.pay], ['fine', hour.fine], ['left', Math.max(0, hour.net)]])}
          <div class="books-keys">${key('food', _t('食材'), hour.food) + key('pay', _t('薪水'), hour.pay) + key('fine', _t('赔偿'), hour.fine)}</div>
        </div>
        <div class="books-day"><span>${today.net < 0 ? _t('今天净亏') : _t('今天净赚')} <b class="${sign(today.net)}">${net(today.net)}</b></span><span>${_t('扩建与添置')} <b>${short(big)}</b></span></div>
        <div class="diner-books fame">
          <h4>${_t('名声')} · ${span(fame.mins)}</h4>
          ${sums(_t('增加'), _t('减少'), fame.hour.net < 0 ? _t('净减') : _t('净增'), '<i class="coin rep"></i>', [fame.hour.up, fame.hour.down])}
          ${bar(Math.max(fame.hour.up, fame.hour.down), [['wait', fame.hour.wait], ['none', fame.hour.none], ['poor', fame.hour.poor], ['ill', fame.hour.ill], ['left', Math.max(0, fame.hour.net)]])}
          <div class="books-keys">${loss('wait', _t('等太久')) + loss('none', _t('没菜吃')) + loss('poor', _t('菜或装潢不够好')) + loss('ill', _t('中毒'))}</div>
        </div>
        <div class="diner-rating">
          <div class="rating-head"><span>${_t('评分')} <b>${Math.round(r.score)}</b> / 100</span><span>${_t('应得名声')} <b>${state.rateHold > 0 ? '—' : D.money(goal)}</b></span></div>
          ${part('dish', _t('菜'), r.dish, 50) + part('happy', _t('满意度'), r.happy, 30) + part('decor', _t('装潢'), r.decor, 20)}
          <p class="rating-way">${way}</p>
        </div>
        <div class="books-day"><span>${fame.today.net < 0 ? _t('今天净减') : _t('今天净增')} <b class="${sign(fame.today.net)}">${net(fame.today.net)}</b></span><span>${_t('增加')} <b>${short(fame.today.up)}</b> &nbsp;${_t('减少')} <b>${short(fame.today.down)}</b></span>${duels ? `<span>${_t('踢馆')} <b class="${sign(duels)}">${net(duels)}</b></span>` : ''}</div>
        <div class="diner-facts">${fact(_t('餐桌'), seats) + fact(_t('器皿'), vessels) + fact(_t('同时做菜'), Math.min(seats, vessels)) + fact(_t('每小时客流'), state.closed ? 0 : D.money(Math.round(guestsPerHour()))) + fact(_t('门外可排'), D.FOOTFALL.queueMax(state.rep, seats))}</div>
        <p class="diner-tip${warn ? ' warn' : ''}">${warn || (out ? _t`服务员在门口招客，客流 +${out}%` : tip)}</p>
      </section>`;
    $('dinerInfo').querySelectorAll('[data-rating-help]').forEach(btn => {
      btn.onclick = () => showRatingHelp(btn.dataset.ratingHelp);
    });
    const toggleBtn = $('btnToggleOpen');
    if (toggleBtn) toggleBtn.onclick = () => {
      state.closed = !state.closed;
      state.shut = state.closed ? 'manual' : (state.shut === 'manual' ? false : state.shut);
      pushEvent(state.closed ? _t('🔒 餐厅已打烊，暂停接待新客人') : _t('🔓 餐厅恢复营业'));
      saveState(); updateHUD(); renderDinerInfo();
    };
  }
  // What a big expansion asks for besides gold: [text, done]. One of them is enough.
  function floorDeeds(floor) {
    const A = window.RIFT_ADVENTURE, d = floor?.deed || {}, kinds = state.discoveredItems.filter(id => D.ITEMS[id] && !id.endsWith('__up') && !D.ITEMS[id].curio).length;   // a copied curio food is no kind of its own
    const beaten = d.bosses ? A.BOSSES.filter(b => A.bossBeaten(state.bestTimes, b.key, d.grade)).length : 0, gradeName = d.bosses ? A.GRADES[d.grade].name : '';   // any bosses, at this difficulty or a higher one
    const task = state.paced && D.LEVEL_TASKS[D.FLOORS.indexOf(floor)], did = task ? Math.min(task.need, state.lessons.n[task.count] || 0) : 0;   // the small thing of the first levels
    return [task && [{ serve_customer: _t`招待 ${task.need} 位客人（已招待 ${did}）`, harvest: _t('在培育收获 1 次'), teleport: _t('探险时传送回家 1 次') }[task.count], did >= task.need],
      d.explore && [_t`探索执照升到 Lv.${d.explore}`, state.exploreLv >= d.explore],
      d.bosses && [d.bosses === 1 ? _t`打败任意一位首领（${gradeName}）` : _t`打败任意 ${d.bosses} 位首领（${gradeName}）（现有 ${beaten}）`, beaten >= d.bosses],
      d.farm && [_t`培育工厂升到 Lv.${d.farm}`, (state.farmLv || 1) >= d.farm],
      d.items && [_t`图鉴收集 ${d.items} 种素材（现有 ${kinds}）`, kinds >= d.items]].filter(Boolean);
  }
  // The first thing that is still open for the next expansion, besides gold: for the main quest.
  const floorLeft = () => { const next = D.FLOORS[state.floor + 1], open = floorDeeds(next); return !next || !open.length || open.some(x => x[1]) ? null : { text: open[0][0], count: state.paced ? D.LEVEL_TASKS[state.floor + 1]?.count : '' }; };
  const floorReady = floor => { const deeds = floorDeeds(floor); return !!floor && state.gold >= floor.cost && stockHas(floor.parts || {}) && (!deeds.length || deeds.some(x => x[1])); };
  function renderRestaurantUpgrades() {
    const pane = $('restUpgPane');
    const now = D.FLOORS[state.floor], next = D.FLOORS[state.floor + 1], deeds = floorDeeds(next), fee = next && floorReady({ ...next, cost: 0 }) ? `data-fee="${next.cost}"` : '';
    // One line under the expansion: what the next level opens.
    const opens = next && nextOpens();
    drawFolds(pane, ('<div id="dinerInfo"></div>' + _t`<div class="card-list">
        <div class="card-row ${next ? '' : 'done'}">
          <div class="rec-ico">🏗️</div>
          <div class="rec-info">
            <div class="rec-title">扩建店面 <span style="color:var(--amber);">${now.cols} × ${now.rows}</span></div>
            <div class="rec-desc">可摆放 ${now.cols * now.rows} 格${next ? _t` → ${next.cols} × ${next.rows}，共 ${next.cols * next.rows} 格` : ''}</div>
            ${deeds.length ? `<div class="rec-desc">${_t('还要完成：')}${deeds.map(([text, ok]) => `<span style="color:${ok ? '#9ef0aa' : '#ffbd6b'}">${ok ? '✓ ' : ''}${text}</span>`).join(_t(' 或 '))}</div>` : ''}
            ${next?.parts ? `<div class="rec-desc">${_t('建材：')}</div>${partChips({ cost: next.parts })}` : ''}
          </div>
          <button class="craft-btn ${next ? '' : 'built'}" id="btnExpand" ${fee} ${floorReady(next) ? '' : 'disabled'}>${next ? _t`<span>扩建</span><b>${COIN}${D.money(next.cost)}</b>` : _t('已满级')}</button>
        </div>` + Object.entries(D.UPGRADES).map(([key, u]) => {
      const lv = state.upgrades[key];
      const isMax = lv >= u.max;
      const exp = key === 'decor' ? lv : (lv - 1);
      const cost = Math.round(u.baseCost * Math.pow(u.mult, exp));
      const can = !isMax && state.gold >= cost;
      return `
        <div class="card-row ${isMax ? 'done' : ''}">
          <div class="rec-ico">${u.ico}</div>
          <div class="rec-info">
            <div class="rec-title">${u.name} <span style="color:var(--amber);">Lv.${lv}/${u.max}</span></div>
            <div class="level-track" aria-hidden="true" style="--progress:${100 * lv / u.max}%"></div>
            <div class="rec-desc">${u.desc(lv)}</div>
          </div>
          <button class="craft-btn ${isMax ? 'built' : ''}" data-upg="${key}" ${isMax ? '' : `data-fee="${cost}"`} ${can ? '' : 'disabled'}>
            ${isMax ? _t('已满级') : _t`<span>升级</span><b>${COIN}${D.money(cost)}</b>`}
          </button>
        </div>
      `;
    }).join('') + `</div>`).replace(/<\/div>(\s*<button class="craft-btn)/, (m, rest) => (opens ? `<div class="rec-desc next-opens">${opens}</div>` : '') + '</div>' + rest) + guestListHtml() + (next ? comingFold() : ''));
    renderDinerInfo();

    $('btnExpand').onclick = () => floorReady(next) && mayUse(next.parts, () => {
      if (!floorReady(next) || D.FLOORS[state.floor + 1] !== next) return;
      payParts({ gold: next.cost, cost: next.parts || {} }); book('big', next.cost);
      state.floor += 1;
      moveFrontOut(state, now, next);
      cue('upgrade');
      saveState(); updateHUD(); renderRestaurantUpgrades();
      toast(_t`店面扩建到 ${next.cols} × ${next.rows}` + (next.cols + next.rows > 14 ? _t('，可拖动画面查看') : ''));
      afterExpand();   // the gifts of the new level, then the card of what it opens
    });
    pane.querySelectorAll('[data-upg]').forEach(b => {
      b.onclick = () => {
        const key = b.dataset.upg, u = D.UPGRADES[key], lv = state.upgrades[key];
        if (lv >= u.max) return;
        const exp = key === 'decor' ? lv : (lv - 1);
        const cost = Math.round(u.baseCost * Math.pow(u.mult, exp));
        if (state.gold < cost) { toast(_t('金币不足')); return; }
        state.gold -= cost; book('big', cost);
        cue('upgrade'); state.upgrades[key] = lv + 1;
        saveState(); updateHUD(); renderRestaurantUpgrades();
        toast(_t`${u.name} 升至 Lv.${lv + 1}！`);
      };
    });
  }

  // Pages are drawn again while they are read (the market every second). Folds the player opened stay open: each has a name of its own in data-fold.
  function drawFolds(pane, html) {
    const open = new Set(Array.from(pane.querySelectorAll('details[data-fold][open]'), el => el.dataset.fold));
    pane.innerHTML = html;
    if (open.size) pane.querySelectorAll('details[data-fold]').forEach(el => { el.open = open.has(el.dataset.fold); });
  }
  // The market page has two halves: this hour's goods, and ordering a chosen material.
  const orderView = { on: false, cat: 'menu' };
  const marketTabs = () => `<div class="market-tabs"><div class="filter-row">${[[false, _t('本轮市场')], [true, _t('指定订货')]].map(([on, name]) =>
    `<button class="${orderView.on === on ? 'on' : ''}" aria-pressed="${orderView.on === on}" data-order-tab="${on ? 1 : ''}">${name}</button>`).join('')}</div>${orderView.on ? `<div class="filter-row cat-row" style="margin-top:4px;">${ORDER_CATS.map(([id, name]) =>
    `<button class="${orderView.cat === id ? 'on' : ''}" aria-pressed="${orderView.cat === id}" data-order-cat="${id}">${name}</button>`).join('')}</div>` : ''}</div>`;
  const ORDER_CATS = [['menu', _t('菜谱需要')], ...FILTER_CATS.slice(1)];
  function bindMarketTabs(pane) {
    const go = change => { Object.assign(orderView, change); renderMaterialMarket(); pageTop($('tabKitchen'), 'market' + orderView.on + orderView.cat); };
    pane.querySelectorAll('[data-order-tab]').forEach(b => { b.onclick = () => go({ on: !!b.dataset.orderTab }); });
    pane.querySelectorAll('[data-order-cat]').forEach(b => { b.onclick = () => go({ cat: b.dataset.orderCat }); });
  }
  // The switch for buying without being asked, on both pages of the market.
  function shopBar() {
    const m = state.market, on = buysFood(), chef = hasHiredChef(), e = state.errand;
    const now = e?.out ? _t`🧺 ${workerName(e.who)} 正在外面买菜` : !on ? _t('已关闭。缺料时要自己买。') : chef ? _t`下次进货 ${'<b id="batchCountdown">' + formatMMSS(batchLeft()) + '</b>'}` : _t('没有厨师：菜全部卖完时，店长先关店，再去买菜。');
    return `<div class="order-auto">
        <button class="auto-buy" id="btnChefOrder" role="checkbox" aria-checked="${on}"><i aria-hidden="true"></i><span>${_t('自动进货')}</span></button>
        <span>${_t('本小时已花')} ${COIN}${D.money(m.orderSpent || 0)}</span>
      </div>
      <div class="rec-desc shop-now">${now}${on && m.lastAutoLog ? '<br>' + m.lastAutoLog : ''}</div>
      <details class="rule-fold shop-help" data-fold="shop"><summary>${_t('自动进货怎么运作')}</summary>
        <p>${_t`有厨师时，每 ${D.SHOP.batchMin} 分钟到一批货，数量看最近卖了多少，每次最多用一半金币。`}</p>
        <p>${_t('中途快没料，厨师会喊出来，派一人出门买，其他厨师继续做菜。只有一位厨师时，店长先顶上。')}</p>
        <p>${_t('先买本轮市场里便宜的，其余按订货价买。只买菜单中打勾的菜，会亏本的不买。')}</p>
      </details>` + skipNote();
  }
  function bindShopBar() { if ($('btnChefOrder')) $('btnChefOrder').onclick = () => { state.market.chefOrder = !buysFood(); saveState(); renderMaterialMarket(); }; }
  function renderOrders(pane) {
    const m = state.market, O = D.ORDER, size = O.size(state.rep), lot = Math.round(O.lot * size), wanted = new Set(getActiveMenuDishes().flatMap(d => Object.keys(d.materials || {})));
    const ids = Object.keys(D.ITEMS).filter(id => canOrder(id) && (orderView.cat === 'menu' ? wanted.has(id) : D.ITEMS[id].cat === orderView.cat && (state.discoveredItems.includes(id) || wanted.has(id))))
      .sort((a, b) => D.ITEMS[b].tier - D.ITEMS[a].tier);
    const all = orderedAll(), key = (id, n) => { const cost = basketCost([[id, n]]);
      return `<button class="pill-btn amber order-key" data-order-id="${id}" data-qty="${n}" ${state.gold >= cost ? '' : 'disabled'}><span>${_t`订 ${n}`}</span><span>${COIN}${D.money(cost)}</span></button>`; };
    drawFolds(pane, marketTabs() + `
      <div class="market-clock"><strong>${_t('本小时已订')} · ${all}</strong><span>${_t('恢复原价')} <b id="marketCountdown">${formatMMSS(getMarketTimeLeft().leftSec)}</b></span></div>
      <details class="rule-fold order-help" data-fold="order"><summary>${_t('订货范围与涨价规则')}</summary>
        <p>${D.rarityText(_t`见过的 I 到 IV 级素材都能订，直接入仓库。同一种每订 ${lot} 份涨价一次，所有材料合计每订 ${Math.round(O.allLot * size)} 份再一起涨一次。名声越高，能便宜订的份数越多。`)}</p>
      </details>`
      + shopBar()
      + `<div class="card-list">${ids.map(id => { const def = D.ITEMS[id], ti = D.TIERS[def.tier], n = orderedOf(id);
        return `<div class="card-row"><div class="rec-ico">${itemIco(def)}</div><div class="rec-info"><div class="rec-title" >${D.rarity(ti.id)} ${def.name}</div>
          <div class="rec-desc">${_t`单价 ${COIN}${D.money(D.orderPrice(id, n, all, size))} · 仓库余 ${state.vault[id] || 0}`}${n ? _t` · 本小时已订 ${n}` : ''}</div></div>
          <div class="order-keys">${key(id, 1)}${key(id, lot)}</div></div>`; }).join('') || `<div class="rec-desc">${orderView.cat === 'menu' ? _t('菜单上还没有贩卖中的菜，或用的都是订不到的素材。') : _t('还没见过这一类素材。')}</div>`}</div>`);
    bindShopBar();
    pane.querySelectorAll('[data-order-id]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.orderId, qty = Number(b.dataset.qty), cost = orderIn(id, qty);
        if (!cost) { toast(_t('金币不足')); return; }
        noteGuide('recipe_buy'); noteGuide('order_food'); cue('coin'); saveState(); updateHUD(); renderMaterialMarket();
        toast(_t`订购 ${D.ITEMS[id].name} ×${qty}，花费 ${D.money(cost)} 金币`);
      };
    });
  }
  function renderMaterialMarket() {
    refreshMaterialMarket();
    const pane = $('restMarketPane');
    if (!pane) return;
    if (orderView.on) { renderOrders(pane); bindMarketTabs(pane); return; }
    const { leftSec } = getMarketTimeLeft();
    const offers = state.market.offers || [];
    const chefHired = hasHiredChef();
    const neededSet = new Set(getActiveMenuDishes().flatMap(d => Object.keys(d.materials || {})));
    const portions = D.AUTO_BUY.portions;

    let autoCardHtml = '';
    const count = getAutoBuyDishes().length;
    if (!chefHired) {
      autoCardHtml = `<details class="rule-fold market-help" data-fold="market"><summary>${_t('按菜谱采购 · 需厨师')}</summary><p>${_t('聘请厨师后可按菜谱采购。')}</p></details>`;
    } else {
      const once = planRecipeBuy(state.gold), all = planRecipeBuy(state.gold, true);
      const cost = p => p.lines.length ? `${COIN}${D.money(p.cost)}` : (p.short ? _t('金币不足') : _t('无需购买'));
      autoCardHtml = _t`
        <div class="account-card highlight">
          <b>🧑‍🍳 按菜谱采购 · ${count} 道菜</b>
          <div class="recipe-buy">
            <button class="pill-btn amber" id="btnBuyOnce" ${once.lines.length ? '' : 'disabled'}><span>按菜谱采购一次</span><span>${cost(once)}</span></button>
            <button class="pill-btn amber" id="btnBuyMenu" ${all.lines.length ? '' : 'disabled'}><span>按菜谱采购全部</span><span>${cost(all)}</span></button>
          </div>
          <div style="font-size:12px;color:var(--muted);line-height:1.5;">一次：每道菜补到 ${portions} 份。全部：买光本轮市场里这些菜要用的材料。只算贩卖中并在「菜单定价」打勾的菜。</div>
          ${once.short || all.short ? _t('<div style="font-size:12px;color:#ffbd6b;">金币不够买齐，会买到金币用完为止</div>') : ''}
        </div>
      `;
    }

    const offerRows = offers.map((m, idx) => {
      const def = D.ITEMS[m.id];
      if (!def) return '';
      const ti = D.TIERS[def.tier];
      const inVault = state.vault[m.id] || 0;
      const canBuy = m.stock > 0 && state.gold >= m.price;
      const needBadge = neededSet.has(m.id) ? _t`<span style="font-size:11px;color:#9ef0aa;margin-left:4px;">📋 菜谱需要</span>` : '';
      const qty = Math.min(m.stock, Math.floor(state.gold / m.price));
      return `
        <div class="market-lot">
          <div class="rec-ico">${itemIco(def)}</div>
          <div class="lot-name"><strong>${D.rarity(ti.id)} ${def.name}</strong>${needBadge}
            <small>${_t('余量')} ${m.stock}/${m.maxStock}　${_t('仓库')} ${inVault}</small>
          </div>
          <div class="lot-prices">
            <button class="craft-btn" data-mkt-buy="${idx}" data-qty="1" ${canBuy ? '' : 'disabled'}>${_t('买 1')} <b>${COIN}${D.money(m.price)}</b></button>
            ${qty > 1 ? `<button class="pill-btn amber" data-mkt-buy="${idx}" data-qty="all" data-batch="${qty}">${_t('买')} ${qty} <b>${COIN}${D.money(qty*m.price)}</b></button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    if (chefHired) {
      autoCardHtml = `<details class="rule-fold market-help" data-fold="market"><summary>${_t('按菜谱采购')} · ${_t`${count} 道菜`}</summary>${autoCardHtml}</details>`;
    }
    drawFolds(pane, marketTabs() + `
      <div class="market-clock"><strong>${_t('本轮市场')} · ${offers.length}</strong>
        <span>${_t('下次刷新')} <b id="marketCountdown">${formatMMSS(leftSec)}</b></span></div>
      ${shopBar()}
      ${autoCardHtml}
      <div class="market-lots">${offerRows}</div>
      <p class="rec-desc">${_t('每小时随机刷新 10–15 种材料，购入后直接入库，可在「素材库存」查看。')}</p>
    `);
    bindShopBar();

    bindMarketTabs(pane);
    for (const [id, everything] of [['btnBuyOnce', false], ['btnBuyMenu', true]]) {
      if ($(id)) $(id).onclick = () => {
        const plan = planRecipeBuy(state.gold, everything);
        if (!plan.lines.length) return;
        const bought = buyPlan(plan);
        noteGuide('recipe_buy'); cue('coin');
        saveState(); updateHUD(); renderMaterialMarket();
        toast(_t`购入 ${bought}，花费 ${D.money(plan.cost)} 金币`);
      };
    }
    pane.querySelectorAll('[data-mkt-buy]').forEach(b => {
      b.onclick = () => {
        const m = offers[Number(b.dataset.mktBuy)];
        if (!m || m.stock <= 0) return;
        const want = b.dataset.qty === 'all' ? Number(b.dataset.batch) : 1;
        if (want > m.stock) { renderMaterialMarket(); return; }
        if (want <= 0 || state.gold < m.price * want) { toast(_t('金币不足')); return; }
        state.gold -= m.price * want; book('food', m.price * want);
        m.stock -= want;
        state.vault[m.id] = (state.vault[m.id] || 0) + want;
        markDiscoveredItem(m.id);
        noteGuide('recipe_buy'); cue('coin');
        saveState(); updateHUD(); renderMaterialMarket();
        toast(_t`购入 ${D.ITEMS[m.id].name} ×${want}（已入仓库）`);
      };
    });
  }

  let permitLv = 0;                       // the level looked at on the permit; 0 = the player's own
  function renderExploreLicense() {
    const pane = $('restExplorePane');
    const cur = D.getExploreLevelDef(state.exploreLv);
    const next = state.exploreLv < 3 ? D.getExploreLevelDef(state.exploreLv + 1) : null;
    const canUp = next && state.exploreXp >= next.xpNeed && state.gold >= next.licenseCost;
    const lack = next ? next.xpNeed - state.exploreXp : 0;
    const shown = D.getExploreLevelDef(permitLv || cur.lv), chances = holeOdds[shown.lv - 1], taps = hits => D.ringHits(hits, Math.max(shown.lv, cur.lv));
    const terms = shown.fee ? _t`${COIN}${shown.fee} / 次` : shown.lv > cur.lv ? _t('升级后解锁') : _t('免费');
    drawFolds(pane, D.rarityText(`
      <section class="permit">
        <div class="permit-face"><small>${_t('荒原通行证')}</small><h3>${_t`常规探索 Lv.${cur.lv}`}</h3>
          <div class="permit-xp"><span>${_t('探索经验')}</span><b>${next ? `${state.exploreXp} / ${next.xpNeed}` : _t('已满级')}</b></div>
          <div class="permit-track"><i style="width:${next ? Math.min(100, 100 * state.exploreXp / next.xpNeed) : 100}%"></i></div></div>
        <div class="permit-stub">${next ? `<span><b>${_t`升至 Lv.${next.lv}`}</b><small>${lack > 0 ? _t`还差 ${lack} 经验` : state.gold < next.licenseCost ? _t('金币不够') : _t('可以升级')}</small></span>
          <button class="craft-btn" id="btnUpExplore" ${canUp ? '' : 'disabled'}><span>${_t('升级')}</span><b>${COIN}${D.money(next.licenseCost)}</b></button>` : `<span><b>${_t('四、五级探索已解锁')}</b><small>${_t('每次扫描另付金币')}</small></span>`}</div>
      </section>
      <h3 class="odds-heading">${_t('各级能遇到什么')}</h3>
      <div class="permit-levels">${D.EXPLORE_LEVELS.map(l => `<button data-permit="${l.lv}" aria-pressed="${l.lv === shown.lv}">Lv.${l.lv}${l.lv === cur.lv ? `<small>${_t('当前')}</small>` : ''}</button>`).join('')}</div>
      <section class="permit-odds">
        <div class="permit-row"><b>${_t('洞穴品质')}</b><span class="permit-yield">${_t`素材 ×${D.FOUND[shown.lv - 1]}`}</span><span class="risk">${_t`遇袭 ${Math.round(shown.attack * 100)}%`}</span></div>
        ${D.TIERS.map((t, i) => `<div class="permit-bar">${D.rarity(t.id)}<div class="permit-track"><i style="width:${chances[i]}%;background:${t.color}"></i></div><b>${chances[i] ? chances[i] + '%' : '—'}</b><small>${taps(t.hits) ? _t`按 ${taps(t.hits)} 次` : _t('直接连点')}</small></div>`).join('')}
        <div class="permit-row foot"><span>${_t`领悟收藏菜谱 <b>${(shown.urRate * 100).toFixed(1)}%</b>`}</span><span>${terms}</span></div>
      </section>
      <div class="permit-row owned"><span>${_t('已收藏菜谱')}</span><b>${collectedCount()} / ${D.COLLECTION.length}</b></div>
      <details class="rule-fold" data-fold="levels"><summary>${_t('全部等级对比')} (%)</summary>
        <div class="exp-table"><table class="prob-table">
          <thead><tr><th>${_t('等级')}</th>${D.TIERS.map(t => `<th>${D.rarity(t.id)}</th>`).join('')}<th>${_t('遇袭')}</th></tr></thead>
          <tbody>${D.EXPLORE_LEVELS.map(l => `<tr class="${l.lv === cur.lv ? 'cur' : ''}"><td>${l.lv}</td>${holeOdds[l.lv - 1].map(p => '<td>' + (p || '—') + '</td>').join('')}<td>${Math.round(l.attack * 100)}</td></tr>`).join('')}</tbody>
        </table></div></details>
      <details class="rule-fold" data-fold="loot"><summary>${_t('素材分布与加成')}</summary><p>${_t('等级越高，每样素材一次给得越多。器皿固定 1 件。')}</p><p>${_t('主要类别 55%，次要类别 25%，其余 20%。同级缺少该类时改选其他素材。')}</p><p>${_t('表中为洞等级基础概率。素材有 18% 降一档、6% 升一档，限本级范围。')}</p><p>${radarOn() ? _t`餐车雷达让最高档的机会固定多 ${RADAR_BONUS}%，从占比最高的一档扣除。` : _t('镜头纹理和明暗反差可让最高档概率翻倍，增量从占比最高的一档扣除。模拟侦测不加成。')}</p></details>
      <details class="rule-fold" data-fold="luck"><summary>${_t('共鸣、宝箱与故事')}</summary><p>${_t('共鸣只选一洞，保底 IV 级。')}</p><p>${_t('扫描时就看得出哪里有宝箱，平均每 100 次探索约 30 个。连续五次没有，下次扫描必有。重新扫描不会换出宝箱。')}</p></details>
      <details class="rule-fold" data-fold="taps"><summary>${_t('连点奖励与完美采集')}</summary><p>${_t('执照或洞穴每高一级，抓素材和遗迹里的环都少按 1 次。减到 0 就直接连点，算完美。')}</p><p>${_t('宝箱固定按 3 次。三次都按在亮心里、中途没有按空，才会进入连点；否则直接打开。')}</p><p>${_t('抓到后连点 4、8、12 下，每次都会多得一些。')}</p><p>${_t('每次都在两圈内按中亮色核心即为完美。每次改为多得一整份基础数量，每下累加 4% 进化机会，最多升一级。')}</p></details>
      <details class="rule-fold" data-fold="raid"><summary>${_t('遇袭奖励与损失')}</summary><p>${_t('普通选洞时判定遇袭。战斗难度随等级变化，装备和技能都有效。')}</p><p>${_t('击退后按高一级的洞概率掉落 2 至 5 样战利品，数量看评级。五级击退概率为 IV 级 42%、V 级 23%、VI 级 8%。')}</p><p>${_t('落败会损失金币，或收纳箱里的 I 到 III 级素材。')}</p></details>
    `));
    pane.querySelectorAll('[data-permit]').forEach(b => { b.onclick = () => { permitLv = Number(b.dataset.permit); renderExploreLicense(); }; });
    if ($('btnUpExplore')) {
      $('btnUpExplore').onclick = () => {
        if (!next || state.exploreXp < next.xpNeed || state.gold < next.licenseCost) return;
        state.gold -= next.licenseCost;
        state.exploreLv += 1; permitLv = 0;
        saveState(); updateHUD(); renderExploreLicense();
        toast(_t`探索执照升至 Lv.${state.exploreLv}！`);
      };
    }
  }

