  // ---- Staff Clock, Shifts, Payroll & Role Division ----
  function getShiftInfo(nowMs = Date.now()) {
    const totalMin = Math.floor(nowMs / 60000);
    const dayIdx = Math.floor(totalMin / 60);
    const minInHour = totalMin % 60;
    const shift = minInHour < 30 ? 'morning' : 'evening';
    const leftMin = shift === 'morning' ? 30 - minInHour : 60 - minInHour;
    return { totalMin, dayIdx, minInHour, shift, leftMin };
  }
  // Someone who is out shopping is not at work in the diner.
  const isOut = uid => !!state.errand?.out && state.errand.who === uid;
  const getOnDutyStaff = role => (state.staff || []).filter(e => e.role === role && e.onDuty && !isOut(e.uid));
  // Special staff (D.SPECIAL_STAFF): each carries one field, perk, and the game reads it at the one place its number is made. One of a kind at most, so nothing adds up.
  const specialOf = id => D.SPECIAL_STAFF.find(k => k.id === id);
  const perkOn = id => (state.staff || []).some(e => e.perk === id && e.onDuty && !isOut(e.uid));
  const buyMul = () => perkOn('buy') ? specialOf('buy').cut : 1;
  const thriftNow = () => D.thriftChance(state.upgrades.thrift, perkOn('thrift') ? specialOf('thrift').add : 0);
  const awayRate = () => (state.staff || []).some(e => e.perk === 'away' && (e.shiftMorning || e.shiftEvening)) ? D.AWAY.keen : D.AWAY.rate;
  // ---- The diner's books: what it takes in and spends, and its reputation, for the last hour and for today ----
  // The last hour is kept by the minute as [minute, in, food, pay, fines]. `big` is what is bought once (floors, upgrades, furniture, hiring):
  // it counts for today only and never against the profit. Exploring, traders on the road and the factory are not the diner's.
  // books.fame is kept the same way: [minute, gained, then lost by reason: waiting, nothing to eat, dish not good enough, food poisoning].
  // While the hours away are run, everything goes to the hour it happened in.
  // A fame minute is [minute, gained, 4 lost points, 4 times a loss happened (one event = 1), 4 lost points that have no count].
  // Minutes saved before the counts existed (shorter than FAME_WIDTH) keep their points as "no count" so the card never invents a number.
  function tidyBook(b, width) {
    const sum = v => Math.max(0, Math.round(Number(v)) || 0), min = Array.isArray(b?.min) ? b.min.filter(x => Array.isArray(x) && x[0] > 0).slice(-60) : [];
    return { since: sum(b?.since), day: String(b?.day || ''), today: BOOK_KEYS.map((_, i) => sum(b?.today?.[i])), min: min.map(x => {
      const row = Array.from({ length: width }, (_, i) => sum(x[i]));
      if (width !== FAME_WIDTH) return row;
      if (x.length >= FAME_WIDTH) return row;
      return [...row.slice(0, 6), 0, 0, 0, 0, ...row.slice(2, 6)];
    }) };
  }
  function tidyBooks(b) { return { ...tidyBook(b, 5), fame: tidyBook(b?.fame, FAME_WIDTH) }; }   // a function, not a const: loading a save needs it early
  function openBook(b) {
    const now = Math.floor(dinerNow() / 60000), day = todayKey(dinerNow());
    if (!b.since || b.since > now) { b.since = now; b.min = []; }      // a clock set back starts a new hour
    if (b.day !== day) { b.day = day; b.today = b.today.map(() => 0); }
    b.min = b.min.filter(x => x[0] > now - 60 && x[0] <= now);
    return { b, now, mins: Math.min(60, now - b.since + 1), hour: i => b.min.reduce((n, x) => n + x[i + 1], 0) };
  }
  function enter(b, k, n, width) {
    const { now } = openBook(b);
    b.today[k] += n;
    if (k + 1 >= width) return;
    if (b.min.at(-1)?.[0] !== now) b.min.push([now, ...Array(width - 1).fill(0)]);
    b.min.at(-1)[k + 1] += n;
  }
  function book(kind, gold) { if (gold > 0) enter(state.books, BOOK_KEYS.indexOf(kind), gold, 5); }
  // Every change of the reputation goes through here: up, or down for a reason of FAME_KEYS. Never below zero, never raised above D.FAME.top
  // (a save that is above keeps what it has). Returns the points really moved. A loss is one counted event unless `silent` (rateGuest() counts itself).
  function moveFame(kind, n, silent) {
    n = kind === 'up' ? Math.min(n, D.FAME.top - state.rep) : Math.min(n, state.rep);
    if (!(n > 0)) return 0;
    state.rep += kind === 'up' ? n : -n;
    enter(state.books.fame, FAME_KEYS.indexOf(kind), n, FAME_WIDTH);
    if (kind !== 'up' && !silent) countFame(kind);
    return n;
  }
  // Fame won or lost in a knife duel (duel.js), never below the floor nor raised above the top. The rows by reason are about guests; today's sum of the duels stands beside them (RIFT_DUEL.netToday). Returns the points really moved.
  // It is outside today's allowance: afterwards the rating (rateGuest) brings lost points back and takes won ones off again.
  function stakeFame(n) {
    const moved = Math.min(Math.max(n, Math.min(0, D.FAME.floor - state.rep)), Math.max(0, D.FAME.top - state.rep));
    if (moved) { state.rep += moved; pushEvent(moved > 0 ? _t`🔪 踢馆赢了，名声 +${moved}` : _t`🔪 踢馆输了，名声 −${-moved}`); }
    return moved;
  }
  // One event for a reason of a loss, also when it took no point (then the minute is opened with nothing in it).
  function countFame(kind) { const k = FAME_KEYS.indexOf(kind); if (k > 0) { enter(state.books.fame, k, 0, FAME_WIDTH); state.books.fame.min.at(-1)[5 + k]++; } }
  // { mins: minutes covered, up to 60; hour and today: { in, food, pay, fine, out, net }; big: spent once today }
  function readBooks() {
    const { b, mins, hour } = openBook(state.books), sums = a => { const out = a[1] + a[2] + a[3]; return { in: a[0], food: a[1], pay: a[2], fine: a[3], out, net: a[0] - out }; };
    return { mins, hour: sums([0, 1, 2, 3].map(hour)), today: sums(b.today), big: b.today[4] };
  }
  // { mins; hour and today: { up, wait, none, poor, ill, down, net } }
  function readFame() {
    const { b, mins, hour } = openBook(state.books.fame), sums = a => { const [up, wait, none, poor, ill] = a, down = wait + none + poor + ill; return { up, wait, none, poor, ill, down, net: up - down }; };
    // times: how often each reason took points in the hour; null where some of the hour's points come from before the counts were kept
    const times = {}; FAME_KEYS.forEach((k, i) => { if (i) times[k] = hour(8 + i) ? null : hour(4 + i); });
    return { mins, hour: { ...sums(FAME_KEYS.map((_, i) => hour(i))), times }, today: sums(b.today) };
  }

  function getActiveChefSkill() {
    const chefs = getOnDutyStaff('chef');
    return chefs.length ? Math.max(...chefs.map(c => c.skill)) : state.upgrades.chef;
  }
  const hasFullStaff = () => getOnDutyStaff('chef').length > 0 && getOnDutyStaff('waiter').length > 0;

  // During long hours away the diner earns at a slower pace, and the pay follows.
  function settleEmployeeWage(emp) {
    const wage = awayLong ? Math.ceil(emp.wage * awayRate()) : emp.wage;
    if (state.gold >= wage) {
      state.gold -= wage; book('pay', wage);
      emp.unpaidDebt = false;
      emp.loyalty = Math.min(100, emp.loyalty + 1);
      pushEvent(_t`🧾 已为「${emp.name}」结算日薪 ${wage} 金币`);
    } else {
      const kept = Date.now() < (state.payGrace || 0);
      if (!kept) emp.loyalty = Math.max(0, emp.loyalty - 30);
      emp.unpaidDebt = true;
      if (away) awayStaff.owed.add(emp.name);
      pushEvent(kept ? _t`⚠️ 拖欠「${emp.name}」日薪 ${wage} 金币！涨薪首日不扣忠诚` : _t`⚠️ 拖欠「${emp.name}」日薪 ${wage} 金币！忠诚 -30（余 ${emp.loyalty}）`);
    }
  }

  // Who left or went unpaid while the player was gone. Shown on the settlement card.
  let awayStaff = { left: [], owed: new Set() }, awayShopped = 0;
  // While the hours away are run, the market and the free gathering go by the hour being run, not by the hour of the return.
  let clockAt = 0;
  let awayLong = false;   // past the grace: slower pace, slower wear
  const dinerNow = () => clockAt || Date.now();
  function staffQuits(idx, text) {
    state.staff.splice(idx, 1);
    if (away) awayStaff.left.push(text);
    pushEvent(text);
  }
  function stepStaffMinutes(nowMs = Date.now()) {
    const curMin = Math.floor(nowMs / 60000);
    if (!state.lastStaffMin || state.lastStaffMin > curMin) { state.lastStaffMin = curMin; return; }
    const maxStep = D.AWAY.maxHours * 60;
    const fromMin = Math.max(state.lastStaffMin, curMin - maxStep);
    for (let m = fromMin + 1; m <= curMin; m++) {
      farmMinute(m);
      const dayIdx = Math.floor(m / 60), minInHour = m % 60, shift = minInHour < 30 ? 'morning' : 'evening';
      for (let idx = state.staff.length - 1; idx >= 0; idx--) {
        const emp = state.staff[idx];
        const wantsDuty = (shift === 'morning' && emp.shiftMorning) || (shift === 'evening' && emp.shiftEvening);
        if (emp.shiftMorning && emp.shiftEvening && emp.onDuty && Math.floor(emp.lastPaidDay ?? -1) !== dayIdx) {
          if (emp.lastPaidDay !== undefined && emp.lastPaidDay !== dayIdx - .5) settleEmployeeWage(emp);   // .5: that hour was paid when its morning shift ended
          emp.lastPaidDay = dayIdx;
          if (emp.loyalty <= 0) { staffQuits(idx, _t`🚪 ${emp.name} 因欠薪忠诚归零，已离职！`); continue; }
        }
        if (emp.onDuty && !wantsDuty) {
          emp.onDuty = false;
          emp.overworkCheer = 0;
          emp.restStartMin = m;
          emp.restNeedMin = 15 + Math.floor(Math.random() * 16);
          if (Math.floor(emp.lastPaidDay ?? -1) !== dayIdx) {
            emp.lastPaidDay = dayIdx + (minInHour ? .5 : 0);
            settleEmployeeWage(emp);
            if (emp.loyalty <= 0) { staffQuits(idx, _t`🚪 ${emp.name} 因欠薪忠诚归零，已离职！`); continue; }
          }
          emp.leavingCounterUntil = Date.now() + 3500;
        } else if (!emp.onDuty && wantsDuty) {
          if (emp.restStartMin !== null && (m - emp.restStartMin) >= (emp.restNeedMin || 20)) {
            emp.stamina = 100; emp.mood = 100;
          }
          if (emp.unpaidDebt) emp.mood = Math.floor(emp.mood / 2);
          emp.onDuty = true;
          emp.overworkCheer = 0;
          emp.restStartMin = null;
        } else if (!emp.onDuty) {
          emp.overworkCheer = 0;
          if (emp.restStartMin !== null && (m - emp.restStartMin) >= (emp.restNeedMin || 20) && (emp.stamina < 100 || emp.mood < 100)) {
            emp.stamina = 100; emp.mood = 100;
          }
        }
        if (emp.onDuty && !(emp.perk === 'night' && shift === 'evening') && (!awayLong || m % D.AWAY.wear === 0)) {   // 夜班鬼手 never tires on the evening shift
          if (emp.stamina > 0) emp.stamina = Math.max(0, emp.stamina - 1);
          else if (emp.mood > 0) {
            // Guest cheers can only slow mood loss when stamina is empty, never stop or reverse it.
            const relief = Math.min(D.DARK.overworkCheerCap, emp.overworkCheer || 0);
            emp.mood = Math.max(0, emp.mood - (5 - relief));
          } else emp.loyalty = Math.max(0, emp.loyalty - 1);
          emp.overworkCheer = 0;
          if (emp.loyalty <= 0) staffQuits(idx, _t`🚪 ${emp.name} 过劳且心情耗尽，忠诚归零已离职！`);
        }
      }
    }
    state.lastStaffMin = curMin;
  }

  const SLIPS = { seat: _t('等位太久'), food: _t('上菜太慢'), bill: _t('结账太慢'), taste: _t('菜不好吃'), wish: _t('没有想吃的菜') };
  const SLIP_WHY = { seat: 'wait', food: 'wait', bill: 'wait', taste: 'poor', wish: 'none' };   // the reason it gets in the books of the reputation
  const pickGuestSprite = (isDark, uid) => isDark ? 4 : [1, 2, 3, 14][Math.abs(uid || 0) % 4];
