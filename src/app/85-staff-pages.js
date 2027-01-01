  const spriteThumbPos = sp => {
    const col = sp % 8, row = Math.floor(sp / 8) * 2;
    return `${(col / 7 * 100).toFixed(2)}% ${(row / 3 * 100).toFixed(2)}%`;
  };

  function staffName(look, used, idx) {
    const all = D.STAFF_NAMES[look], free = all.filter(n => !used.has(n)), list = free.length ? free : all;
    const name = list[Math.floor(Math.random() * list.length)] + (free.length ? '' : `#${idx + 1}`);
    used.add(name);
    return name;
  }
  // Waiters had 5 levels up to v13.76. Whoever is hired or on the market keeps what they can do and earn: level n is now level 2n.
  function splitWaiterLevels(save) {
    if (save.waiterV) return;
    save.waiterV = 1;
    for (const e of [...save.staff, ...save.staffMarket.list]) if (e?.role === 'waiter' && e.skill > 0) e.skill = Math.min(D.CREW_TOP, e.skill * 2);
  }
  // Before v13.60 pay hardly rose with skill. Whoever is hired or on the market gets the new pay once; what their trait asked for stays.
  function raiseWages(save) {
    if (save.wageV) return;
    save.wageV = 1;
    for (const e of [...save.staff, ...save.staffMarket.list]) {
      if (!D.WAGE[e?.role] || !(e.wage > 0 && e.skill > 0)) continue;
      const st = e.staminaMax || 70, old = e.role === 'chef' ? 18 + e.skill * 14 + st * .25 : 15 + e.skill * 5.5 + (e.greetBonus || 0) * 20 + st * .2;
      e.wage = D.staffWage(e.role, e.skill, String(e.id).startsWith('mkt_') ? Math.max(.7, Math.min(1.5, e.wage / old || 1)) : 1);
      if ('hireFee' in e) e.hireFee = Math.round(e.wage * D.WAGE.fee);
    }
    if (save.staff.some(e => e?.wage > 0)) save.payGrace = Date.now() + 24 * 3600e3;   // for a day unpaid wages cost no loyalty; told once the diner is on screen (tellPay)
  }
  // Names and pictures were drawn apart before v13.60. The picture stays; a name that belongs to another one is changed, once.
  function matchStaffNames(save) {
    if (save.staffNamesV) return;
    save.staffNamesV = 1;
    const all = [...save.staff, ...save.staffMarket.list].filter(e => String(e?.id).startsWith('mkt_') && D.STAFF_NAMES[e.spriteId]);
    const fits = e => D.STAFF_NAMES[e.spriteId].includes(String(e.name).split('#')[0]);
    const used = new Set(all.filter(fits).map(e => e.name)), given = {};
    all.forEach((e, i) => { if (!fits(e)) e.name = given[e.id] ??= staffName(e.spriteId, used, i); });   // someone hired is in both lists
  }

  // The special staff that may be offered now: opened (every kind in a save with everything open) and not employed yet.
  const specialsOpen = () => D.SPECIAL_STAFF.filter(k => (allOpen() || dinerLevel() >= k.level) && !state.staff.some(e => e.perk === k.id));
  // The best ability the market rolls: limited by the diner's level, except in a save with everything open.
  const talentTop = () => allOpen() ? D.CREW_TOP : D.talentCap(dinerLevel());
  // One line for a special worker's skill, on the market card, the staff page and the card of a hired one.
  const perkLine = e => { const k = e.perk && specialOf(e.perk); return k ? `<div class="perk-line">${_t('特')} · ${k.skill}</div>` : ''; };

  function generateStaffCandidate(role, rep, idx, usedNames, kind) {
    const pool = D.STAFF_POOL || {};
    const looks = role === 'chef' ? (D.CHEF_LOOKS || [0, 1, 5, 14]) : (D.WAITER_LOOKS || [2, 3, 6, 10, 12]);
    const traits = (role === 'chef' ? pool.chefTraits : pool.waiterTraits) || [{ tag: _t('多面手'), skillDelta: 0, greetDelta: 0, staminaDelta: 0, wageMul: 1, desc: _t('踏实肯干') }];
    // The picture first, then a name that suits it. Looks whose names are all taken wait. A special worker has a picture and name of his own.
    const free = looks.filter(l => D.STAFF_NAMES[l].some(n => !usedNames.has(n))), from = free.length ? free : looks;
    const spriteId = kind ? kind.look[role] : from[Math.floor(Math.random() * from.length)], name = kind ? kind.name : staffName(spriteId, usedNames, idx);
    const trait = kind ? { tag: _t('特'), skillDelta: 0, greetDelta: 0, staminaDelta: 0, wageMul: kind.wage, desc: _t('身怀绝活') } : traits[Math.floor(Math.random() * traits.length)];
    const perk = kind ? { perk: kind.id } : {}, top = talentTop();
    // Reputation lifts the whole pool: both jobs reach Lv.10 in a famous diner, as far as the diner's level lets them.
    const repBonus = Math.min(6, Math.floor((rep || 0) / 200));
    const staminaMax = Math.max(45, Math.min(95, 55 + Math.floor(Math.random() * 25) + (trait.staminaDelta || 0)));
    if (role === 'chef') {
      const skill = Math.max(1, Math.min(D.UPGRADES.chef.max, top, 1 + repBonus + Math.floor(Math.random() * 3) + (trait.skillDelta || 0)));
      const wage = D.staffWage(role, skill, trait.wageMul);
      const hireFee = Math.round(wage * D.WAGE.fee);
      return { id: `${kind ? 'spc' : 'mkt'}_chef_${Date.now()}_${idx}`, role, name, ico: '👨‍🍳', spriteId, trait: trait.tag, desc: _t`${trait.desc} · 体力上限 ${staminaMax}`, skill, staminaMax, wage, hireFee, hired: false, ...perk };
    }
    const skill = Math.min(D.CREW_TOP, top, 1 + repBonus + Math.floor(Math.random() * 6));
    const greetBonus = Math.max(0.2, Math.min(0.9, Number((0.3 + skill * 0.05 + (trait.greetDelta || 0)).toFixed(2))));
    const wage = D.staffWage(role, skill, trait.wageMul);
    const hireFee = Math.round(wage * D.WAGE.fee);
    return { id: `${kind ? 'spc' : 'mkt'}_waiter_${Date.now()}_${idx}`, role, name, ico: '🏃', spriteId, trait: trait.tag, desc: _t`${trait.desc} · 招待 +${Math.round(greetBonus * 100)}% · 体力 ${staminaMax}`, skill, greetBonus, staminaMax, wage, hireFee, hired: false, ...perk };
  }

  function ensureStaffMarket(force = false) {
    const hourIdx = Math.floor(Date.now() / 3600000);
    if (!state.staffMarket || typeof state.staffMarket !== 'object') state.staffMarket = { hourIdx: -1, list: [] };
    if (!force && state.staffMarket.hourIdx === hourIdx && Array.isArray(state.staffMarket.list) && state.staffMarket.list.length >= 4) return;
    const used = new Set(state.staff.map(s => s.name));
    const list = [];
    for (let i = 0; i < 3; i++) list.push(generateStaffCandidate('chef', state.rep, i, used));
    for (let i = 0; i < 3; i++) list.push(generateStaffCandidate('waiter', state.rep, i + 3, used));
    // At most one special worker an hour (marked 特): of the kinds that are open and not employed.
    const kinds = specialsOpen(), kind = kinds[Math.floor(Math.random() * kinds.length)];
    if (kind) list.push(generateStaffCandidate(kind.roles[Math.floor(Math.random() * kind.roles.length)], state.rep, 6, used, kind));
    state.staffMarket = { hourIdx, list };
    saveState();
  }

  // The boss looks at the crew as a manager: who is shown (job, shift) and in what order. The choice is kept in the save.
  // Value: the market pay for that skill against what this worker is paid; above 1 is cheaper than the market.
  const CREW_ROLES = [['', _t('全部职业')], ['chef', _t('厨师')], ['waiter', _t('服务员')]];
  const CREW_SHIFTS = [['', _t('全部班次')], ['morning', _t('☀️ 早班')], ['evening', _t('🌙 晚班')], ['both', _t('两班')], ['none', _t('未排班')]];
  const crewInShift = (e, k) => !k || (k === 'morning' ? !!e.shiftMorning : k === 'evening' ? !!e.shiftEvening : k === 'both' ? !!(e.shiftMorning && e.shiftEvening) : !e.shiftMorning && !e.shiftEvening);
  const CREW_SORTS = {
    hire: { name: _t('聘用顺序'), up: _t('先聘 → 后聘'), down: _t('后聘 → 先聘'), dir: 1, of: (e, i) => i },
    skill: { name: _t('能力'), of: e => e.skill || 0 },
    wage: { name: _t('薪水'), of: e => e.wage || 0 },
    value: { name: _t('性价比'), of: e => e.wage > 0 && D.WAGE[e.role] ? D.staffWage(e.role, e.skill || 1) / e.wage : 0 },
    loyalty: { name: _t('忠诚'), of: e => e.loyalty || 0 },
    stamina: { name: _t('体力'), of: e => e.stamina || 0 }
  };
  function crewView() {
    const v = state.crewView && typeof state.crewView === 'object' ? state.crewView : (state.crewView = {});
    if (!CREW_ROLES.some(([k]) => k === v.role)) v.role = '';
    if (!CREW_SHIFTS.some(([k]) => k === v.shift)) v.shift = '';
    if (!CREW_SORTS[v.sort]) v.sort = 'hire';
    if (v.dir !== 1 && v.dir !== -1) v.dir = CREW_SORTS[v.sort].dir || -1;
    // A filter that now matches nobody (someone left or was fired) goes back to all.
    if (!state.staff.some(e => !v.role || e.role === v.role)) v.role = '';
    if (!state.staff.some(e => (!v.role || e.role === v.role) && crewInShift(e, v.shift))) v.shift = '';
    return v;
  }
  // Who stands on each shift. A shift without a chef or a waiter makes the boss cook or serve.
  function crewCover() {
    return [['morning', _t('☀️ 早班')], ['evening', _t('🌙 晚班')]].map(([k, name]) => {
      const on = state.staff.filter(e => crewInShift(e, k)), chefs = on.filter(e => e.role === 'chef').length, waiters = on.length - chefs;
      const short = !chefs || !waiters;
      return `<span class="crew-cover${short ? ' short' : ''}">${name}${_t`：厨师 ${chefs} · 服务员 ${waiters}`}${short ? _t('（缺人，老板顶上）') : ''}</span>`;
    }).join('');
  }
  // Every number on a key says how many are listed after pressing it, so each row counts within the choice of the other row.
  function crewBar(v, shown) {
    const chip = (key, val, label, count) => `<button class="${v[key] === val ? 'on' : ''}" aria-pressed="${v[key] === val}" data-crew-${key}="${val}" ${count || v[key] === val ? '' : 'disabled'}>${label} ${count}</button>`;
    const roleRow = CREW_ROLES.map(([k, n]) => chip('role', k, n, state.staff.filter(e => (!k || e.role === k) && crewInShift(e, v.shift)).length)).join('');
    const shiftRow = CREW_SHIFTS.map(([k, n]) => chip('shift', k, n, state.staff.filter(e => (!v.role || e.role === v.role) && crewInShift(e, k)).length)).join('');
    const s = CREW_SORTS[v.sort], order = v.dir === 1 ? (s.up || _t('低 → 高')) : (s.down || _t('高 → 低'));
    const sortRow = Object.entries(CREW_SORTS).map(([k, o]) => `<button class="${v.sort === k ? 'on' : ''}" aria-pressed="${v.sort === k}" data-crew-sort="${k}">${o.name}${v.sort === k ? (v.dir === 1 ? ' ↑' : ' ↓') : ''}</button>`).join('');
    // Pay is due once an hour for whoever has a shift, the same for one shift or both. Who is off the rota costs nothing.
    const pay = list => list.reduce((sum, e) => sum + (e.shiftMorning || e.shiftEvening ? e.wage || 0 : 0), 0), all = state.staff.length;
    const wages = shown.length < all ? _t`显示 ${shown.length} 人，全店共 ${all} 人 · 每小时薪水：这 ${shown.length} 人 ${COIN}${pay(shown)}，全店 ${COIN}${pay(state.staff)}` : _t`全店共 ${all} 人 · 每小时薪水 ${COIN}${pay(state.staff)}`;
    return `<div class="filter-bar crew-bar">
      <div class="filter-row">${roleRow}</div>
      <div class="filter-row">${shiftRow}</div>
      <div class="filter-row crew-sort"><span>${_t('排序')}</span>${sortRow}</div>
      <div class="filter-note">${_t`${s.name}：${order}（再点一次反转）`} · ${wages}</div>
    </div>`;
  }
  function renderCrewPane() {
    const pane = $('restCrewPane');
    const info = getShiftInfo();
    const shiftLabel = info.shift === 'morning' ? _t`☀️ 早班 (00–29分 · 余 ${info.leftMin} 分)` : _t`🌙 晚班 (30–59分 · 余 ${info.leftMin} 分)`;
    const bossRole = hasFullStaff() ? _t('🧾 专职柜台收银（厨师+服务员均已当值）') : _t('🍳 兼任后厨/服务（结账需回柜台，客人结账有2倍耐心）');
    const v = crewView(), sorter = CREW_SORTS[v.sort];
    // idx stays the place in state.staff: the shift and fire keys act on that place, whatever the order on screen.
    const rows = state.staff.map((emp, idx) => ({ emp, idx, key: sorter.of(emp, idx) }))
      .filter(r => (!v.role || r.emp.role === v.role) && crewInShift(r.emp, v.shift))
      .sort((a, b) => (a.key - b.key) * v.dir || a.idx - b.idx);
    const hiredHtml = state.staff.length ? rows.map(({ emp, idx }) => {
      const restLeft = !emp.onDuty && emp.restStartMin !== null ? Math.max(0, (emp.restNeedMin || 20) - (info.totalMin - emp.restStartMin)) : 0;
      const statusTxt = emp.onDuty ? _t('🟢 当值中') : (restLeft > 0 ? _t`💤 休息恢复中 (余 ${restLeft} 分)` : _t('✨ 已休息满血'));
      const sp = emp.spriteId != null ? emp.spriteId : (emp.role === 'chef' ? 0 : 2);
      return _t`
        <div class="staff-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="staff-sprite-thumb" style="background-position:${spriteThumbPos(sp)};"></div>
              <div>
                <b>${emp.name} <small style="color:var(--amber);">(${emp.role === 'chef' ? _t('厨师 厨艺') + emp.skill : _t('服务员 Lv.') + emp.skill + ' · ' + luring(emp.skill)})</small></b>
                <div style="font-size:11px;color:var(--muted);">${emp.trait ? `[${emp.trait}] · ` : ''}日薪 ${COIN}${emp.wage}/小时</div>${perkLine(emp)}
              </div>
            </div>
            <span style="flex:none;font-size:12px;color:${emp.onDuty ? '#9ef0aa' : 'var(--muted)'};">${statusTxt}</span>
          </div>
          <div style="font-size:12px;color:var(--muted);">${emp.unpaidDebt ? _t('<b style="color:var(--rose);">曾拖欠薪水（下次上班心情减半）</b>') : _t('薪资正常')}</div>
          <div class="stat-bars">
            <div class="stat-bar-item">体力 ${emp.stamina}/100<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${emp.stamina}%;background:#57d8dc;"></div></div></div>
            <div class="stat-bar-item">心情 ${emp.mood}/100<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${emp.mood}%;background:#ffb648;"></div></div></div>
            <div class="stat-bar-item">忠诚 ${emp.loyalty}/100<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${emp.loyalty}%;background:#72cf82;"></div></div></div>
          </div>
          <div class="shift-toggles">
            <button class="pill-btn ${emp.shiftMorning ? 'on' : ''}" aria-pressed="${!!emp.shiftMorning}" data-s-morn="${idx}" ${emp.perk === 'night' ? 'disabled' : ''}>☀️ 早班</button>
            <button class="pill-btn ${emp.shiftEvening ? 'on' : ''}" aria-pressed="${!!emp.shiftEvening}" data-s-eve="${idx}">🌙 晚班</button>
            <button class="pill-btn danger" style="margin-left:auto;" data-s-fire="${idx}">解雇</button>
          </div>
        </div>
      `;
    }).join('') : _t`<div style="font-size:13px;color:var(--muted);padding:8px 0;">暂无已聘请员工，目前由老板亲自掌勺与收银。去「人才招聘」请人。</div>`;
    pane.innerHTML = _t`
      <div class="shift-banner">
        <div><b>⏱ ${shiftLabel}</b><div style="font-size:12px;color:var(--muted);margin-top:2px;">${bossRole}</div></div>
      </div>
      <div class="sub-head" style="margin-top:0;">已聘请员工 (${state.staff.length})</div>
      ${(state.staff.length ? `<div class="crew-covers">${crewCover()}</div>` : '') + (state.staff.length > 1 ? crewBar(v, rows.map(r => r.emp)) : '') + hiredHtml}
    `;
    pane.querySelectorAll('[data-crew-role],[data-crew-shift]').forEach(b => {
      b.onclick = () => {
        if ('crewRole' in b.dataset) v.role = b.dataset.crewRole; else v.shift = b.dataset.crewShift;
        saveState(); renderCrewPane();
      };
    });
    pane.querySelectorAll('[data-crew-sort]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.crewSort;
        if (v.sort === k) v.dir = -v.dir; else { v.sort = k; v.dir = CREW_SORTS[k].dir || -1; }
        saveState(); renderCrewPane();
      };
    });
    if (!state.staff.length) {
      const link = document.createElement('button');
      link.className = 'craft-btn crew-recruit';
      link.textContent = _t('去人才招聘');
      link.onclick = () => showPage('rest', 'hire');
      pane.appendChild(link);
    }
    pane.querySelectorAll('[data-s-morn]').forEach(b => {
      b.onclick = () => {
        const emp = state.staff[Number(b.dataset.sMorn)];
        if (!emp || emp.perk === 'night') return;
        emp.shiftMorning = !emp.shiftMorning; noteGuide('shift');
        stepStaffMinutes(); saveState(); renderCrewPane();
      };
    });
    pane.querySelectorAll('[data-s-eve]').forEach(b => {
      b.onclick = () => {
        const emp = state.staff[Number(b.dataset.sEve)];
        if (!emp) return;
        emp.shiftEvening = !emp.shiftEvening; noteGuide('shift');
        stepStaffMinutes(); saveState(); renderCrewPane();
      };
    });
    pane.querySelectorAll('[data-s-fire]').forEach(b => {
      b.onclick = () => {
        const idx = Number(b.dataset.sFire), emp = state.staff[idx];
        if (!emp || !tapTwice('fire' + emp.uid, _t`解雇后签约费不退。3 秒内再点一次「解雇」，让 ${emp.name} 离开`)) return;
        state.staff.splice(idx, 1);
        saveState(); renderCrewPane();
        toast(_t`已解雇 ${emp.name}`);
      };
    });
  }
  function renderHirePane() {
    ensureStaffMarket(false);
    const pane = $('restHirePane');

    const marketList = state.staffMarket?.list || [];
    const marketHtml = marketList.map(tpl => {
      const hired = !!tpl.hired || state.staff.some(e => e.id === tpl.id);
      const can = !hired && state.gold >= tpl.hireFee;
      const chef = tpl.role === 'chef';
      return `
        <div class="candidate ${tpl.role}">
          <div class="staff-sprite-thumb" style="background-position:${spriteThumbPos(tpl.spriteId)};"></div>
          <div class="candidate-bio">
            <strong>${tpl.name}</strong> <small>${tpl.trait || _t('普通')}</small>
            <b>${chef ? _t('厨师 · 厨艺 ') : _t('服务员 · Lv.')}${tpl.skill}${chef ? '' : ' · ' + luring(tpl.skill)}</b>
            <div>${tpl.desc}</div>${perkLine(tpl)}
          </div>
          <div class="contract">
            <span>${_t('签约费')}<b>${COIN}${tpl.hireFee}</b></span>
            <span>${_t('日薪（每小时）')}<b>${COIN}${tpl.wage}</b></span>
            <button class="craft-btn ${hired ? 'built' : ''}" data-hire="${tpl.id}" ${hired ? '' : `data-fee="${tpl.hireFee}"`} ${can ? '' : 'disabled'}>${hired ? _t('已聘请') : _t('聘请')}</button>
          </div>
        </div>
      `;
    }).join('');

    const secLeft = 3600 - (Math.floor(Date.now() / 1000) % 3600);
    const minLeft = Math.floor(secLeft / 60);
    pane.innerHTML = _t`
      <div class="rep-box"><span><i class="coin rep"></i>名声：<b>${state.rep}</b></span><span>客人期望厨艺 ≥ <b>${D.getExpectedChefSkill(state.rep)}</b></span></div>
      <div class="sub-head" style="display:flex;justify-content:space-between;align-items:center;">
        <span>随机人才市场（${minLeft}分后自动刷新）</span>
        <button class="pill-btn amber" id="btnRefreshStaff" ${state.gold >= 50 ? '' : 'disabled'}>🔄 刷新 ${COIN}50</button>
      </div>
      <div class="card-list">${marketHtml}</div>
    `;
    filterCards(pane, '.candidate', [['chef', _t('厨师')], ['waiter', _t('服务员')]]);
    const refreshBtn = $('btnRefreshStaff');
    if (refreshBtn) {
      refreshBtn.onclick = () => {
        if (state.gold < 50) { toast(_t('金币不足 50')); return; }
        state.gold -= 50; book('big', 50);
        ensureStaffMarket(true);
        cue('make'); updateHUD(); renderHirePane();
      };
    }
    pane.querySelectorAll('[data-hire]').forEach(b => {
      b.onclick = () => {
        const tpl = (state.staffMarket?.list || []).find(t => t.id === b.dataset.hire);
        if (!tpl || tpl.hired || state.staff.some(e => e.id === tpl.id) || state.gold < tpl.hireFee) return;
        state.gold -= tpl.hireFee; book('big', tpl.hireFee);
        tpl.hired = true;
        const cur = getShiftInfo();
        state.staff.push({
          uid: state.nextUid++, id: tpl.id, role: tpl.role, name: tpl.name, ico: tpl.ico,
          trait: tpl.trait || '', skill: tpl.skill, greetBonus: tpl.greetBonus || 0,
          staminaMax: tpl.staminaMax || 100, wage: tpl.wage, spriteId: tpl.spriteId,
          stamina: 100, mood: 100, loyalty: 100,
          shiftMorning: cur.shift === 'morning' && tpl.perk !== 'night', shiftEvening: cur.shift === 'evening' || tpl.perk === 'night',
          onDuty: tpl.perk !== 'night' || cur.shift === 'evening', ...(tpl.perk ? { perk: tpl.perk } : {}), restStartMin: null, restNeedMin: 20, unpaidDebt: false, lastPaidDay: cur.dayIdx
        });
        cue('coin'); saveState(); updateHUD(); renderHirePane();
        toast(_t`成功聘请 ${tpl.name}！`);
        lockIn(true); tellFeatures();   // the first chef opens the lab
        if (tpl.role === 'chef') window.RIFT_STORY?.soon('trial');
      };
    });
  }

