  // ---- Grid Collision & Stacking ----
  function occupiedMap(items, ignoreUid = null) {
    const map = new Map();
    for (const it of items) if (it.uid !== ignoreUid) for (const [dx, dy] of it.shape) map.set(`${it.x + dx},${it.y + dy}`, it);
    return map;
  }
  const fitsAt = (occ, shape, x, y) => shape.every(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < state.bagCols && y + dy < BAG_ROWS && !occ.has(`${x + dx},${y + dy}`));
  function findNearestFit(items, shape, px, py, ignoreUid = null) {
    const occ = occupiedMap(items, ignoreUid);
    let best = null, far = Infinity;
    for (let x = 0; x < state.bagCols; x++) for (let y = 0; y < BAG_ROWS; y++) {
      const d = Math.abs(x - px) + Math.abs(y - py);
      if (d < far && fitsAt(occ, shape, x, y)) { far = d; best = { x, y, far: d }; }
    }
    return best;
  }
  // Leftmost place over all turns, so the case fills from the left.
  function findFirstFit(items, shape) {
    const occ = occupiedMap(items), turns = [D.normalizeShape(shape), D.rotateShape(shape)];
    for (let x = 0; x < state.bagCols; x++) for (const turn of turns) for (let y = 0; y < BAG_ROWS; y++) if (fitsAt(occ, turn, x, y)) return { x, y, shape: turn };
    return null;
  }
  function usedCells(boxItems) { return boxItems.reduce((sum, it) => sum + it.shape.length, 0); }

  // Tops up stacks, then takes free space. Only what fits nowhere waits in staging.
  function addLoot(id, qty) {
    const cap = D.getStackCap(id), baseShape = D.normalizeShape(boxDef(id).shape), bag = activeItems();
    let left = qty;
    if (cap > 1) for (const it of bag) {
      if (!left || it.id !== id || it.count >= cap) continue;
      const add = Math.min(left, cap - it.count);
      it.count += add; left -= add;
    }
    while (left > 0) {
      const fit = findFirstFit(bag, baseShape);
      if (!fit) break;
      const count = Math.min(left, cap);
      bag.push({ uid: state.nextUid++, id, count, x: fit.x, y: fit.y, shape: fit.shape });
      left -= count;
    }
    if (left) state.staging.push({ uid: state.nextUid++, id, count: left, shape: baseShape });
    return { overflowed: left, text: [left < qty && _t('已放入收纳箱'), left && left + _t(' 份放不下')].filter(Boolean).join(' · ') };
  }
  // Items that fit nowhere must be placed or dropped before the next trip.
  function settleStaging() {
    if (!state.staging.length) return false;
    openDrawer('bag');
    toast(_t('收纳箱满了，请先整理后放入，或放弃素材'));
    return true;
  }

  // ---- UR Recipe Roll (Scaled by Explore Level) & Traveling Merchant ----
  function rollURRecipe(level) {
    const lvDef = D.getExploreLevelDef(level);
    const recipe = D.drawRecipe(state.urUnlocked, lvDef.urRate, Math.random, recipeDrawable);   // open recipes only; boss recipes are never drawn
    return recipe ? learnUR(recipe) : null;
  }
  function learnUR(ur) {
    state.urUnlocked.push(ur.id);
    const dish = urDish(ur);
    fameForRecipe(ur, dish);
    state.dishes.unshift(dish);
    state.menu[dish.id] = { active: false, price: D.calcSuggestedPrice(ur.edibleStars, ur.steps, true, ur.materials) };
    return ur;
  }

  // What a trader carries besides furniture. The codex reads this too.
  const TRADER_TOP = 3, tradersOf = id => D.ITEMS[id].tier > TRADER_TOP ? [] : D.MERCHANT_TYPES.filter(m => m.specialty === 'all' || m.specialty === D.ITEMS[id].cat);
  function generateMerchantOffer(merchantType, merchantLv, home = false) {
    const mType = merchantType || D.MERCHANT_TYPES[Math.floor(Math.random() * D.MERCHANT_TYPES.length)];
    const mLv = Math.max(1, Math.min(5, merchantLv || 1));
    const lvDef = D.MERCHANT_LEVELS[mLv - 1];
    const count = lvDef.minItems + Math.floor(Math.random() * (lvDef.maxItems - lvDef.minItems + 1));

    const allKeys = Object.keys(D.ITEMS).filter(k => D.ITEMS[k].tier <= TRADER_TOP && foodOpen(k));
    const specKeys = allKeys.filter(k => tradersOf(k).includes(mType));
    const pool = specKeys.length >= count ? [...specKeys] : [...specKeys, ...allKeys.filter(k => !specKeys.includes(k))];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const reserved = home ? dinerLife.pack(mType, pool) : null;
    const offer = pool.slice(0, count).map(id => ({
      id,
      price: D.getMerchantSellPrice(id, mLv),
      stock: (1 + Math.floor(Math.random() * (3 + mLv * 2))) * D.found(id, mLv)
    }));

    const furnOffer = [];
    if (mType.sellsFurniture) {
      const fPool = D.FURNITURE.filter(f => !f.rare && furnOpen(f.id));
      for (let i = fPool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [fPool[i], fPool[j]] = [fPool[j], fPool[i]];
      }
      fPool.slice(0, 1 + Math.floor(mLv / 2)).forEach(f => {
        furnOffer.push({ id: f.id, price: Math.round(f.goldCost * 1.15), stock: 1 });
      });
    }
    return { type: mType, lv: mLv, offer, furnOffer, reserved };
  }

  function captureQuantity(id, level) {
    const def = D.ITEMS[id];
    return paceQty(capturePace(), def.cat==='junk' ? 1 : def.isSeasoning ? 2 : 3) * D.found(id, level);
  }
  // A caught material: each tap step adds one portion of the level, or the whole amount again when every press was precise.
  // Only a precise catch can turn into the next tier, 4 % per tap up to the last step.
  function catchItem(target, taps) {
    const { TAP_STEPS, tapBonus } = window.RIFT_ADVENTURE, quantity = baseOf(target) + tapBonus(taps) * tapWorth(target);
    const evolved = perfect && target.def.tier < 5 && taps > 0 && Math.random() < 1 - Math.pow(.96, Math.min(taps, TAP_STEPS.at(-1)));
    const itemId = target.itemId + (evolved ? '__up' : ''), def = D.ITEMS[itemId];
    onCaptureSuccess({ ...target, itemId, def, tier: def.tier, tInfo: D.TIERS[def.tier], quantity });
  }
  // The small extra that comes with every catch.
  const comesAlong = id => D.ITEMS[id].isSeasoning || D.ITEMS[id].cat === 'junk' && D.ITEMS[id].tier <= 1;
  function onCaptureSuccess(target) {
    const def = target.def, t = target.tInfo;
    cue('loot'); impact([30, 35, 65]);

    const pace = capturePace();
    const mainQty = target.quantity ?? captureQuantity(target.itemId, target.level);
    const seasKeys = Object.keys(D.ITEMS).filter(k => D.ITEMS[k].isSeasoning && comesAlong(k) && foodOpen(k));
    const lowJunkKeys = Object.keys(D.ITEMS).filter(k => D.ITEMS[k].cat === 'junk' && comesAlong(k));
    const pickJunk = lowJunkKeys.length && (!seasKeys.length || Math.random() < 0.45);
    const bonusPool = pickJunk ? lowJunkKeys : seasKeys;
    const bonusId = bonusPool[Math.floor(Math.random() * bonusPool.length)];
    const bonusQty = paceQty(pace, pickJunk ? 1 : 3) * D.found(bonusId, target.level);

    markDiscoveredItem(target.itemId);
    markDiscoveredItem(bonusId);
    const r1 = addLoot(target.itemId, mainQty);
    const r2 = addLoot(bonusId, bonusQty);
    // Scan Lv.5: now and then a copy of a curio food that was found already, into the box like the rest.
    const curio = curioDrop('cruise', target.level), r3 = curio ? addLoot(curio, D.CURIO_DROP.count) : { overflowed: 0 };
    if (curio) markDiscoveredItem(curio);
    const curioRow = curio ? `<div class="loot-row"><div class="ico">${itemIco(D.ITEMS[curio])}</div><div class="info"><b>${D.rarity(5)} ${D.ITEMS[curio].name} ×${D.CURIO_DROP.count}</b><div class="sub">${r3.text}</div></div></div>` : '';

    const xpGain = 8 + target.tier * 6;
    state.exploreXp = (state.exploreXp || 0) + xpGain;
    const foundUR = rollURRecipe(target.level), questRow = questDone('catch:' + def.cat, target.quest);
    advanceDailyQuest('capture', 1);

    saveState(); updateHUD();
    mode = 'loot';
    setScanPadVisible(false);
    setArSettling(true);

    const bonusDef = D.ITEMS[bonusId];
    $('stageBox').innerHTML = _t`
      <div class="loot-card" style="--rc:${t.color}">
        <div class="loot-head">
          <div class="loot-title">${D.rarity(t.id)} · 捕获成功！ (+${xpGain} 探索经验)<br><span style="font-size:13px;color:${PACE[pace][1]}">${PACE[pace][0]}</span></div>
          <button class="pill-btn" id="btnCloseLoot">✕ 关闭</button>
        </div>
        ${questRow + (foundUR ? _t`<div class="ur-banner">🌟 领悟收藏菜谱：${D.rarity(foundUR.tier)} ${foundUR.name}</div>` : '') + curioRow}
        <div class="loot-row">
          <div class="ico">${itemIco(def)}</div>
          <div class="info">
            <b>${def.name} ×${mainQty}</b>
            <div class="sub">${def.shape.length}格 · 上限${D.getStackCap(target.itemId)}/叠 · ${r1.text}</div>
          </div>
        </div>
        <div class="loot-row">
          <div class="ico">${itemIco(bonusDef)}</div>
          <div class="info">
            <b>${bonusDef.isSeasoning ? _t('附带调味') : _t('附带杂物')}：${D.rarity(bonusDef.tier) + ' ' + bonusDef.name} ×${bonusQty}</b>
            <div class="sub">${_t`${bonusDef.shape.length}格 · 上限${D.getStackCap(bonusId)}/叠`} · ${r2.text}</div>
          </div>
        </div>
        <div class="loot-actions">
          <button class="pill-btn on" id="btnConfirmLoot">✓ 确认收获</button>
        </div>
      </div>
    `;
    $('btnCloseLoot').onclick = () => restoreExploration();
    $('btnConfirmLoot').onclick = () => restoreExploration();
    if (r1.overflowed + r2.overflowed + r3.overflowed > 0) settleStaging();
    rollRare(def.cat === 'season' ? 'plant' : def.cat);
  }

  // ---- Traveling Merchant Modal (5 Levels, 6 Types, Buy/Sell All, Disappears on Leave) ----
  // ---- A trader visits the diner: same levels and trade window as in exploration. No answer, and the trader leaves. ----
  let dinerTrader = null, nextTraderAt = Date.now() + D.DINER_TRADER.firstMin * 60000;
  function stepDinerTrader(live) {
    if (dinerTrader) {
      if (activeMerchant?.source === 'diner') return;
      if (--dinerTrader.left <= 0) { sendTraderAway(_t('🧳 旅商等不到回应，离开了')); return; }
      paintTraderCall();
      return;
    }
    if (!featureOpen('trip') || !live || activeMerchant || windowUp() || Date.now() < nextTraderAt || Math.random() >= D.DINER_TRADER.chance) return;
    const type = D.MERCHANT_TYPES[Math.floor(Math.random() * D.MERCHANT_TYPES.length)];
    const lv = 1 + Math.floor(Math.random() * Math.max(1, Math.min(D.MERCHANT_LEVELS.length, state.exploreLv || 1)));
    dinerTrader = { uid: 'trader' + Date.now(), type, lv, left: D.DINER_TRADER.waitSec };
    dinerCue('coin');
    paintTraderCall();
  }
  function paintTraderCall() {
    const box = $('traderCall');
    if (!box) return;
    box.hidden = !dinerTrader || !dinerSeen() || editMode || !!visitScene;
    if (!dinerTrader) return;
    const { type, lv, left } = dinerTrader;
    box.innerHTML = `<div class="trader-head"><span class="trader-ico">${D.bookPic('t_' + type.id)}</span><div><b>${_t`${type.name} · Lv.${lv}`}</b><small>${_t('🧳 次元旅商来店里了，要交易吗？')}</small></div></div>
      <div class="trader-time"><i style="width:${left / D.DINER_TRADER.waitSec * 100}%"></i></div>
      <div class="trader-keys"><button class="pill-btn amber" id="traderYes">${COIN + _t('交易')}</button><button class="pill-btn" id="traderNo">${_t('不用了')}</button></div>`;
    $('traderYes').onclick = () => openMerchant({ merchantType: type, merchantLv: lv }, null, 'diner');
    $('traderNo').onclick = () => sendTraderAway('');
  }
  function sendTraderAway(msg) {
    dinerTrader = null;
    nextTraderAt = Date.now() + D.DINER_TRADER.gapMin * 60000;
    paintTraderCall();
    if (msg) pushEvent(msg);
  }
  function openMerchant(target, candIdx, source = 'rift') {
    const mType = (target && target.merchantType) || D.MERCHANT_TYPES[0];
    const mLv = (target && target.merchantLv) || 1;
    // A trader out on a cruise: going in is the step of a quest, or what brings one.
    const questRow = source === 'rift' ? questDone('trader', target?.quest) : '';
    if (target) delete target.quest;
    activeMerchant = { ...generateMerchantOffer(mType, mLv, source === 'diner'), candIdx, source, questRow };
    if (activeMerchant.reserved) dinerLife.invoice(activeMerchant);
    if (source === 'diner' && $('traderCall')) $('traderCall').hidden = true;
    if (!state.discoveredMerchants.includes(mType.id)) state.discoveredMerchants.push(mType.id);
    activeMerchantTab = 'buy';
    document.querySelectorAll('[data-mtab]').forEach(x => x.classList.toggle('active', x.dataset.mtab === 'buy'));
    if(mainMode==='ar') stopCamera();
    $('merchantModal').classList.add('open');
    pageTop($('merchantBody'));
    renderMerchant();
    rollRare('trader');
  }
  function renderMerchant() {
    if (!activeMerchant) return;
    const { type, lv, offer, furnOffer } = activeMerchant;
    if ($('merchantTitle')) $('merchantTitle').innerHTML = `${D.bookPic('t_' + type.id)} <span>${type.name} Lv.${lv}</span>`;
    if ($('merchantDesc')) {
      $('merchantDesc').textContent = _t`${type.desc} · 货品 ${offer.length} 种`;
      if (activeMerchant.reserved) {
        const product = D.ITEMS[activeMerchant.reserved.id].name;
        $('merchantDesc').textContent += ' · ' + (activeMerchant.reserved.times > 2 ? _t`你常买的「${product}」这回也带了。` : _t`我给你把「${product}」放在货单最前面了。`);
      }
      if (activeMerchant.questRow) $('merchantDesc').insertAdjacentHTML?.('beforeend', activeMerchant.questRow);
    }
    $('merchantGoldBar').textContent = _t`金币：${D.money(state.gold)}`;
    for (const [id, tab] of [['btnBuyAll', 'buy'], ['btnSellAll', 'sell']]) if ($(id)) { $(id).style.display = activeMerchantTab === tab ? 'inline-flex' : 'none'; $(id).classList.toggle('hidden', activeMerchantTab !== tab); }

    const body = $('merchantBody');
    pageTop(body, activeMerchantTab);
    if (activeMerchantTab === 'buy') {
      const furnHtml = (furnOffer || []).map((f, fIdx) => {
        const def = D.FURNITURE.find(x => x.id === f.id);
        if (!def) return '';
        const can = f.stock > 0 && state.gold >= f.price;
        return _t`
          <div class="card-row" style="border-color:rgba(240,168,75,0.45);">
            <div class="rec-ico">${furnitureIcon(def)}</div>
            <div class="rec-info">
              <div class="rec-title" style="color:var(--amber);">[家具] ${def.name}</div>
              <div class="rec-desc">${def.bonusText} · 售价 ${COIN}${D.money(f.price)} · 余 ${f.stock}</div>
            </div>
            <button class="craft-btn" data-fbuy="${fIdx}" ${can ? '' : 'disabled'}>购买</button>
          </div>
        `;
      }).join('');
      const itemHtml = offer.map((m, idx) => {
        const def = D.ITEMS[m.id], ti = D.TIERS[def.tier];
        const can1 = m.stock > 0 && state.gold >= m.price;
        return _t`
          <div class="card-row">
            <div class="rec-ico">${itemIco(def)}</div>
            <div class="rec-info">
              <div class="rec-title" >${D.rarity(ti.id)} ${def.name}</div>
              <div class="rec-desc">单价 ${COIN}${D.money(m.price)} · 余量 ${m.stock}</div>
            </div>
            <div style="display:flex;gap:4px;">
              <button class="craft-btn" data-mbuy="${idx}" data-qty="1" ${can1?'':'disabled'}>买1</button>
              <button class="pill-btn amber" data-mbuy="${idx}" data-qty="all" ${can1?'':'disabled'}>全买</button>
            </div>
          </div>
        `;
      }).join('');
      body.innerHTML = furnHtml + itemHtml;

      body.querySelectorAll('[data-fbuy]').forEach(b => {
        b.onclick = () => {
          const f = furnOffer[Number(b.dataset.fbuy)];
          if (!f || f.stock <= 0 || state.gold < f.price) return;
          state.gold -= f.price;
          f.stock -= 1;
          if (activeMerchant.source === 'diner') { book('big', f.price); state.furnitureInv[f.id] = (state.furnitureInv[f.id] || 0) + 1; toast(_t('购入餐厅家具！')); }
          else { const res = addLoot('furn:' + f.id, 1); toast(_t('家具放进收纳箱：') + res.text); }   // in the field it goes into the box
          advanceDailyQuest('trade_merchant', 1); noteGuide('trader_buy');
          saveState(); updateHUD(); renderMerchant();
        };
      });
      body.querySelectorAll('[data-mbuy]').forEach(b => {
        b.onclick = () => {
          const idx = Number(b.dataset.mbuy), item = offer[idx];
          const maxAfford = Math.floor(state.gold / item.price);
          const want = b.dataset.qty === 'all' ? Math.min(item.stock, maxAfford) : 1;
          if (want <= 0) { toast(_t('金币或库存不足')); return; }
          state.gold -= want * item.price;
          item.stock -= want;
          dinerLife.bought(activeMerchant, item.id, want);
          const home = activeMerchant.source === 'diner', res = home ? null : addLoot(item.id, want);
          if (home) { state.vault[item.id] = (state.vault[item.id] || 0) + want; book('food', want * item.price); }
          markDiscoveredItem(item.id);
          advanceDailyQuest('trade_merchant', 1); noteGuide('trader_buy');
          saveState(); updateHUD(); renderMerchant();
          cue('coin'); toast(home ? _t`购买 ${D.ITEMS[item.id].name} ×${want}（入仓库）` : _t`购买 ${D.ITEMS[item.id].name} ×${want}：${res.text}`);
        };
      });
    } else {
      const rows = activeItems().filter(it => !isGoods(it.id)).map(it => ({ it }));   // furniture, blueprints and supplies are not for sale
      if (!rows.length) {
        body.innerHTML = _t`<div style="font-size:14px;color:var(--muted);padding:12px 0;">收纳箱里暂无可出售的素材。</div>`;
        return;
      }
      body.innerHTML = rows.map((r, idx) => {
        const def = D.ITEMS[r.it.id];
        const sellPrice = D.getMerchantBuyPrice(r.it.id, type);
        const cnt = r.it.count || 1;
        const isSpec = type.specialty === 'all' || def.cat === type.specialty;
        return _t`
          <div class="card-row">
            <div class="rec-ico">${itemIco(def)}</div>
            <div class="rec-info">
              <div class="rec-title">${def.name} ×${cnt}</div>
              <div class="rec-desc">收购价 ${COIN}${sellPrice}/个 ${isSpec ? _t('<b style="color:var(--amber);">[高价专收]</b>') : ''}</div>
            </div>
            <div style="display:flex;gap:4px;">
              <button class="craft-btn" data-msell="${idx}" data-qty="1">卖1</button>
              ${cnt > 1 ? _t`<button class="pill-btn amber" data-msell="${idx}" data-qty="all">全卖</button>` : ''}
            </div>
          </div>
        `;
      }).join('');
      body.querySelectorAll('[data-msell]').forEach(b => {
        b.onclick = () => {
          const r = rows[Number(b.dataset.msell)];
          const sellPrice = D.getMerchantBuyPrice(r.it.id, type);
          const cnt = r.it.count || 1;
          const qty = b.dataset.qty === 'all' ? cnt : 1;
          state.gold += qty * sellPrice;
          if (qty >= cnt) setActiveItems(activeItems().filter(x => x.uid !== r.it.uid));
          else r.it.count -= qty;
          advanceDailyQuest('trade_merchant', 1); noteGuide('trader_sell');
          saveState(); updateHUD(); renderMerchant();
          if (openWindow === 'bag') renderBag();
          cue('coin'); toast(_t`卖出获得 +${D.money(qty * sellPrice)} 金币`);
        };
      });
    }
  }

  $('btnBuyAll').onclick = () => {
    if (!activeMerchant) return;
    let bought = 0, spent = 0;
    for (const m of activeMerchant.offer) {
      if (m.stock <= 0) continue;
      const canQty = Math.min(m.stock, Math.floor(state.gold / m.price));
      if (canQty <= 0) continue;
      state.gold -= canQty * m.price;
      m.stock -= canQty;
      dinerLife.bought(activeMerchant, m.id, canQty);
      if (activeMerchant.source === 'diner') { state.vault[m.id] = (state.vault[m.id] || 0) + canQty; book('food', canQty * m.price); }
      else addLoot(m.id, canQty);
      markDiscoveredItem(m.id);
      bought += canQty; spent += canQty * m.price;
    }
    if (bought > 0) { advanceDailyQuest('trade_merchant', 1); noteGuide('trader_buy'); }
    saveState(); updateHUD(); renderMerchant();
    toast(bought > 0 ? _t`一键全买 ${bought} 件，花费 ${D.money(spent)} 金币` : _t('金币不足或货物已空'));
  };
  $('btnSellAll').onclick = () => {
    if (!activeMerchant) return;
    let sold = 0, earned = 0;
    for (const it of activeItems()) {
      if (isGoods(it.id)) continue;
      const cnt = it.count || 1;
      sold += cnt; earned += cnt * D.getMerchantBuyPrice(it.id, activeMerchant.type);
    }
    setActiveItems(activeItems().filter(it => isGoods(it.id)));
    if (sold > 0) {
      state.gold += earned; if (earned) cue('coin');
      advanceDailyQuest('trade_merchant', 1); noteGuide('trader_sell');
      saveState(); updateHUD(); renderMerchant();
      if (openWindow === 'bag') renderBag();
    }
    toast(sold > 0 ? _t`一键清仓卖出 ${sold} 件，获得 +${D.money(earned)} 金币` : _t('收纳箱为空'));
  };
  $('closeMerchant').onclick = () => {
    $('merchantModal').classList.remove('open');
    if (activeMerchant?.source === 'diner') {
      sendTraderAway('');
      toast(_t('旅商收拾货物，离开了餐厅'));
    } else if (activeMerchant && typeof activeMerchant.candIdx === 'number') {
      candidates.splice(activeMerchant.candIdx, 1);
      renderSilhouetteCandidates();
      toast(_t('旅商已离开裂隙'));
    } else {
      riftHoles = [];
      lockedHoleId = null;
      if ($('arHoleLayer')) $('arHoleLayer').innerHTML = '';
      restoreExploration();
      toast(radarOn() ? _t('和旅商道别，换个地方再扫描') : _t('旅商已离开，本批其余次元洞随之坍缩'));
    }
    activeMerchant = null;
    if(cameraWanted()) startCamera();
  };
  document.querySelectorAll('[data-mtab]').forEach(b => {
    b.onclick = () => {
      activeMerchantTab = b.dataset.mtab;
      document.querySelectorAll('[data-mtab]').forEach(x => x.classList.toggle('active', x.dataset.mtab === activeMerchantTab));
      renderMerchant();
    };
  });

