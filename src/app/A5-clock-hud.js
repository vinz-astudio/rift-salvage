  // ---- Global Timers & HUD ----
  // The top row shortens large sums. A tap on the gold shows all of it, until the next tap or a few seconds later.
  const paintGold = () => { $('goldFull').innerHTML = `${COIN}${D.money(state.gold)}`; };
  let goldTimer = 0;
  function showGold(on) {
    clearTimeout(goldTimer);
    if (on) { paintGold(); goldTimer = setTimeout(() => showGold(false), 5000); }
    $('goldFull').hidden = !on;
    $('goldTop').setAttribute?.('aria-expanded', String(on));
  }
  $('goldTop').onclick = () => showGold($('goldFull').hidden);
  document.addEventListener('pointerdown', e => { if (!$('goldFull').hidden && !e.target?.closest?.('#goldTop')) showGold(false); });
  // The player's face in the top left corner, with the frame worn. It opens the player's own pages (social.js).
  let meShown = '';
  function paintMe() {
    const H = window.RIFT_HONORS, frame = H.of(state).frame, now = state.bossSprite + '|' + frame;
    if (now === meShown) return;
    meShown = now; $('btnMe').innerHTML = H.face(state.bossSprite, frame, 36);
  }
  // The book of excuses (借口录, fun.js). Its key hangs at the lower right of the face once the first excuse is owned. In a fight (the dock is locked) it is gone,
  // so the top bar is as it was; the pause menu of the fight has a key of its own (paintPause).
  function paintExcuseKey() {
    const key = $('btnExcuse');
    if (key) key.hidden = !window.RIFT_FUN?.book(state).lines.length || !!$('bottomDock')?.inert;
  }
  // One sheet, the game's own card (ASK): the lines of the bosses beaten, a tap puts one on the lips (honors.fun.say), "on the lips" is what a lost fight says (adventure.js).
  // Opened from the key above, from the pause of a fight and from the player's page. Closing leads back to where it came from, a paused fight stays paused. Gives the promise of the card.
  function openExcuses() {
    window.RIFT_HONORS.of(state);
    const F = window.RIFT_FUN, book = F.book(state);
    if (!book.lines.length) return Promise.resolve();
    const day = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const rows = book.lines.map(l => `<button type="button" class="excuse-row${l.on ? ' on' : ''}" data-excuse="${l.id}" aria-pressed="${l.on}"><span class="excuse-line">“${l.line}”</span><small>${l.name} · ${day(l.when)}</small><em${l.on ? '' : ' hidden'}>${_t('挂在嘴边')}</em></button>`).join('');
    return ASK.sure({ title: _t('📒 借口录'), html: true, only: true, yes: _t('关上'), cls: 'excuse-sheet',
      text: `<span class="excuse-list">${rows}</span>${book.left ? `<small class="excuse-left">${_t`还有 ${book.left} 句没听到`}</small>` : ''}` }).then(() => paintExcuseKey());
  }
  document.addEventListener('click', e => {
    const row = e.target?.closest?.('[data-excuse]');
    if (!row || !window.RIFT_FUN.choose(state, row.dataset.excuse)) return;
    cue('tap'); saveState();
    document.querySelectorAll('.excuse-row').forEach(b => { const on = b === row; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.querySelector('em').hidden = !on; });
  });
  if ($('btnExcuse')) $('btnExcuse').onclick = () => { cue('tap'); openExcuses(); };
  // The sign with the name of the diner, below the time of day. It is painted like the shop front the player chose (state.front), and says how busy it is. A press gives it another name.
  let signShown = null, signNews = '', signFront = '';
  function paintSign() {
    const news = state.shut ? _t('停业中') : _t`店内 ${state.seats.filter(Boolean).length + state.guests.length} · 排队 ${state.queue.length}`, front = state.front.styleId;
    if (news !== signNews) { $('dinerSignNews').textContent = signNews = news; $('dinerSign').classList.toggle('shut', !!state.shut); }
    if (front !== signFront) $('dinerSign').dataset.front = signFront = front;
    if (state.dinerName === signShown) return;
    signShown = state.dinerName; _t.own?.(signShown);
    $('dinerSignName').textContent = signShown || _t('给餐馆起个名字'); $('dinerSignName').translate = !signShown;
    $('dinerSign').classList.toggle('bare', !signShown); fitSign($('dinerSign').parentElement || {});
  }
  function updateHUD() {
    paintSign();
    $('dayLabel').textContent=[_t('🌅 清晨'),_t('☀️ 白天'),_t('🌇 黄昏'),_t('🌙 黑夜')][Math.floor(Date.now()/900000)%4];
    for (const id of ['btnTeleBox', 'btnTeleBag']) $(id).classList.toggle('no-energy', state.energy < D.BOX_TELEPORT_COST);
    $('teleBadge').textContent = $('teleBagNum').textContent = `${state.energy}/${D.ENERGY.most}`;
    $('bagBadge').textContent = `${usedCells(activeItems())}/${state.bagCols * BAG_ROWS}`;
    $('energyTop').textContent = `${state.energy}/${D.ENERGY.most}`;
    if ($('cruiseEnergyInfo')) $('cruiseEnergyInfo').innerHTML = _t`<i class="coin energy"></i>传送能源 ${state.energy}/${D.ENERGY.most}<br><small>出发免费，传送一次 ${D.BOX_TELEPORT_COST} 点</small>`;
    $('goldTop').textContent = D.shortMoney(state.gold);
    $('goldTop').setAttribute?.('aria-label', `${_t('金币')} ${D.money(state.gold)}`);
    if (!$('goldFull').hidden) paintGold();
    document.querySelectorAll('#tabRest [data-fee]').forEach(b => { b.disabled = state.gold < Number(b.dataset.fee); });   // a guest may pay while the page is open: the keys wake up
    if ($('repTop')) $('repTop').textContent = D.shortMoney(state.rep);
    paintMe(); paintExcuseKey();
    $('specialScans').hidden = state.exploreLv < 3;
    for (const lv of [4, 5]) {
      const label = [_t('四'),_t('五')][lv - 4] + _t('级探索 · ') + D.getSpecialScanCost(lv) + _t(' 金币');
      if ($('scan' + lv).textContent !== label) $('scan' + lv).textContent = label;
    }
    const res = Math.min(5, state.arResonance || 0);
    const scanLabel = res >= 5 ? _t('⚡ 过载扫描') : _t('🔭 扫描 Lv.') + state.exploreLv;
    if ($('mainScanPad').textContent !== scanLabel) $('mainScanPad').textContent = scanLabel;
    $('mainScanPad').classList.toggle('overdrive', res >= 5);
    if ($('arResPill')) {
      const pips = '●'.repeat(res) + '○'.repeat(5 - res);
      $('arResPill').textContent = res >= 5 ? _t('⚡ 过载就绪 5/5') : _t`⚡ 共鸣 ${pips}`;
      $('arResPill').classList.toggle('ready', res >= 5);
    }
    if ($('arChestPill')) {
      const left = D.PORTALS.sure - Math.min(D.PORTALS.sure, state.chestMisses || 0), near = !!state.chestAhead || !left;
      const pill = D.chestIco + (near ? _t('附近有宝箱') : _t`${left} 次内必有`);
      if ($('arChestPill').madeOf !== pill) $('arChestPill').innerHTML = $('arChestPill').madeOf = pill;
      $('arChestPill').classList.toggle('ready', near);
    }
    if ($('expTop')) $('expTop').textContent = `Lv.${state.exploreLv}`;
    if ($('arLvBadge')) {
      const lvDef = D.getExploreLevelDef(state.exploreLv);
      $('arLvBadge').textContent = _t`菜谱 ${(lvDef.urRate * 100).toFixed(1)}%`;
    }
  }

  // Energy won as a reward goes on top of a full store and shows as 27/18. The refill of every six hours only fills up to `most`.
  function giveEnergy(n) { state.energy = Math.min(ENERGY_HELD, state.energy + n); }
  function refillEnergy(now = Date.now()) {
    const slot = energySlot(now);
    if (slot <= state.energyAt) return;
    state.energy = Math.max(state.energy, Math.min(D.ENERGY.most, state.energy + D.ENERGY.add * 2 * (slot - (state.energyAt ?? slot - .5))));   // every six hours gone by count
    state.energyAt = slot;
    saveState(); updateHUD();
  }
  // The diner runs by the real clock: in the diner, while exploring, behind a locked screen and after the game was closed.
  const spell = sec => sec >= 3600 ? Math.floor(sec / 3600) + _t(' 小时 ') + Math.floor(sec % 3600 / 60) + _t(' 分') : Math.max(1, Math.floor(sec / 60)) + _t(' 分钟');
  function runClock() {
    const now = Date.now(), gone = Math.floor((now - state.seenAt) / 1000);
    if (!state.seenAt || gone < 0) { state.seenAt = now; return; }
    if (gone < 1) return;
    refillEnergy(now); lockDock();
    state.seenAt = gone > 3 ? now : state.seenAt + gone * 1000;
    if (gone <= 3) { stepStaffMinutes(now); if (stepRobots(now)) saveState(); for (let i = 0; i < gone; i++) stepRestaurantTick(gone > 1); return; }
    const { maxHours, grace } = D.AWAY, rate = awayRate(), long = gone > grace, counted = Math.min(gone, maxHours * 3600);
    const before = { gold: state.gold, rep: state.rep };
    let served = 0;
    away = true; awayLong = long;
    try {
      // Shifts and wages pass along with the guests, so the hours' income can pay the hours' wages.
      const ticks = Math.floor(long ? counted * rate : counted), from = now - counted * 1000;
      awayStaff = { left: [], owed: new Set() }; awayShopped = 0;
      if (state.lastStaffMin) state.lastStaffMin = Math.max(state.lastStaffMin, Math.floor(from / 60000));
      for (let n = ticks; n > 0; n--) {
        clockAt = now - (n - 1) / ticks * counted * 1000;
        stepStaffMinutes(clockAt);
        const eating = state.seats.map(x => x?.phase === 'eating');
        stepRestaurantTick();
        state.seats.forEach((x, i) => { if (eating[i] && !x) served++; });
      }
    } finally { away = awayLong = false; clockAt = 0; }
    state.seats.forEach(x => { if (x) x.arrived = x.phase !== 'entering'; });
    const staffNews = [...awayStaff.left];
    const owed = [...awayStaff.owed].filter(name => state.staff.some(e => e.name === name));
    if (owed.length) staffNews.push(_t`⚠️ 金币不够，拖欠过 ${owed.join(_t('、'))} 的日薪，忠诚下降`);
    staffNews.forEach(pushEvent);
    saveState(); updateHUD();
    if (!long) return;
    const shopped = awayShopped;
    const sign = n => (n < 0 ? '−' : '+') + D.money(Math.abs(n));
    $('awayText').innerHTML = _t`<b>你离开了 ${spell(gone)}</b><p>接待 ${served} 位客人</p><p>${COIN}${sign(state.gold - before.gold)} · 名声 ${sign(state.rep - before.rep)}</p>`
      + (shopped ? _t`<p>其中自动采购花了 ${D.money(shopped)} 金币</p>` : '')
      + (served ? '' : _t('<p>没有客人用餐。检查菜单、食材和器皿。</p>')) + (gone > counted ? _t`<small>最多计算 ${maxHours} 小时</small>` : '');
    if (staffNews.length) $('awayText').innerHTML += staffNews.map(x => `<p class="away-staff">${x}</p>`).join('');
    $('awayCard').hidden = false;
  }
  $('awayClose').onclick = () => { $('awayCard').hidden = true; };
  setInterval(refreshPreview, 200);
  setInterval(runClock, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCamera();
    else {
      runClock();
      if (mainMode === 'ar' && (!openWindow || openWindow === 'bag') && !camActive) startCamera();
    }
  });

