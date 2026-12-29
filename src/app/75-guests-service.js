  // ---- Guests on their feet ----
  // Nobody books a table. Guests walk to one that is empty now, and whoever touches it first sits down.
  // The others turn to another empty table, or wait where they stand while their patience runs.
  let guestPos = {};      // floor tiles, as the live view last saw them
  // Small things that went wrong for one guest, each counted once. They are settled when the guest pays or walks out.
  function slip(g, what) { if (!(g.slips ||= []).includes(what)) g.slips.push(what); }
  // Every slip costs one reputation, and leaving angry one more. Only so much is lost per minute, and never below what a new diner starts with.
  // The people remember this diner: on how many of its days they ate here, and how the last visit went (talk.js).
  // last: a key of SLIPS, 'ill', 'good' (everything right) or 'fine'.
  function meetAgain(g, last, ate) {
    if (!Number.isInteger(g?.spriteId)) return;
    const all = state.regulars, r = all[g.spriteId] ||= { days: 0, day: -1 }, day = Math.floor(dinerNow() / 3600000);
    if (ate && r.day !== day) { r.days++; r.day = day; }
    r.last = last; r.dish = g.dishId || null;
  }
  // A fraction becomes the whole number below or above it, by chance.
  const byChance = x => Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);
  // What one guest makes of the diner: served (FAME.served) against what its reputation promised. Returns the change, already applied:
  // losses within what this minute may still lose and never below the floor, gains a little more with good decor.
  // Books `cost` lost points. why: a key of FAME_KEYS, or { key: weight, ... }: the points are shared out by weight, the heaviest first.
  function blame(why, cost) {
    if (typeof why === 'string') { moveFame(why, cost); return; }
    const all = Object.values(why).reduce((a, b) => a + b, 0) || 1, due = Object.entries(why).map(([k, w]) => [k, w / all * cost]);
    const took = new Set();
    for (let i = 0; i < cost; i++) { const top = due.reduce((a, b) => b[1] > a[1] + 1e-9 ? b : a); top[1]--; if (moveFame(top[0], 1, true)) took.add(top[0]); }
    took.forEach(countFame);   // one guest, one event per reason that took points
  }
  // `why` is the reason of a loss, see blame().
  function judge(served, why = 'poor') {
    const change = D.FAME.change(state.rep, served);
    if (change > 0) { const gain = byChance(change * (1 + Math.min(.2, getLayoutBonuses().repBonus * .01))); moveFame('up', gain); return gain; }
    const cost = Math.min(byChance(-change), state.fameLoss.left, Math.max(0, state.rep - D.FAME.floor));
    state.fameLoss.left -= cost;
    blame(why, cost);
    return -cost;
  }
  // A guest who leaves without a meal got nothing (served 0). One who gives up at the door never came in: one star short of the promise.
  // A guest who ate and is not pleased: every slip weighs what it took off the stars, the dish what it lacks on its own.
  function blameFor(slips, stars) {
    const why = { wait: 0, none: 0, poor: Math.max(0, D.FAME.expect(state.rep) - stars) };
    for (const k of slips || []) why[SLIP_WHY[k]] += D.FAME.slip;
    return why;
  }
  function displease(text, g, why, served = 0) {
    if (g?.phase === 'thinking' || g?.slips?.length) meetAgain(g, g.phase === 'thinking' ? 'wish' : g.slips.at(-1), false);
    const change = judge(served, why);
    pushEvent(text + (change < 0 ? _t`（名声 ${change}）` : ''));
  }
  const tableCount = () => getLayoutBonuses().tables;
  const tableVacant = i => Number.isInteger(i) && i < tableCount() && !state.seats[i] && !state.dirtyTables.includes(i);
  const vacantTables = () => Array.from({ length: tableCount() }, (_, i) => i).filter(i => !state.seats[i] && !state.dirtyTables.includes(i));
  // Only guests who wait inside the diner count. The queue at the door does not, nor does anyone still out on the pavement or being led out.
  function waitingInside() {
    const { cols, rows } = D.FLOORS[state.floor], watched = performance.now() - lastKitchenFrame < 1500;
    const outside = p => watched && p && (p.x <= -.5 || p.y <= -.5 || p.x >= cols - .5 || p.y >= rows - .5);
    return state.guests.filter(g => g.waited && g.phase !== 'escort' && !outside(guestPos[g.uid])).length;
  }
  function newGuest() {
    const isDark = Math.random() < 0.12, list = isDark ? D.DARK_CUSTOMER_TYPES : D.CUSTOMER_TYPES;
    const cust = list[Math.floor(Math.random() * list.length)], uid = state.nextUid++;
    return { uid, spriteId: pickGuestSprite(!!cust.isDarkLover, uid), custName: cust.name, custIco: cust.ico, isDark: !!cust.isDarkLover,
      patienceMax: 100, patienceLeft: 100, patienceSec: D.getQueuePatienceSec(state.rep), unhappy: false };
  }
  // ---- Special guests (D.SPECIAL_GUESTS, D.SPECIAL_GUEST_RULE): about 1 in 20 guests, one at a time, from the level each opens at (every kind in a save with everything open).
  // They are ordinary guests with a few more fields (special, sign, mate, want, spOk, swap) that every copy of a guest keeps (keepSpecial). Never while the player is away,
  // on a visit or in the first set of the guide. The first of a kind comes within D.SPECIAL_GUEST_RULE.first seconds of an open diner after it opened.
  const SG = D.SPECIAL_GUEST_RULE, guestKind = id => D.SPECIAL_GUESTS.find(k => k.id === id);
  const keepSpecial = x => x.special ? { special: x.special, sign: x.sign, ...(x.mate ? { mate: true } : {}), ...(x.want ? { want: x.want } : {}), ...(x.spOk ? { spOk: true } : {}), ...(x.swap ? { swap: x.swap } : {}) } : {};
  function guestBook() {
    const b = state.specials && typeof state.specials === 'object' && !Array.isArray(state.specials) ? state.specials : (state.specials = {}), day = todayKey(dinerNow());
    if (b.day !== day) { b.day = day; b.energy = 0; b.swap = 0; }
    b.energy = Number(b.energy) || 0; b.swap = Number(b.swap) || 0; b.lure = Number(b.lure) || 0;
    if (!b.due || typeof b.due !== 'object' || Array.isArray(b.due)) b.due = {};
    if (!Array.isArray(b.met)) b.met = [];
    if (!Array.isArray(b.ate)) b.ate = [];
    return b;
  }
  const guestOpen = k => allOpen() || dinerLevel() >= k.level;
  const specialHere = () => [state.guests, state.queue, state.seats, state.checkoutQueue].some(l => l.some(x => x?.special));
  const menuReady = () => getActiveMenuDishes().filter(d => Object.keys(d.materials || {}).length && !missingStations(dishMethods(d)).length);
  const foodsOf = d => Object.keys(d.materials || {});
  const dishTier = d => Math.max(0, ...foodsOf(d).map(id => D.ITEMS[id]?.tier || 0));
  const cleanDish = d => !foodsOf(d).some(id => /[pm]/.test(D.knownTaste(id).traits || ''));
  // The open foods one tier above the best food of a dish made only of foods I to III.
  const swapFood = d => dishTier(d) > SG.swapTop ? [] : Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === dishTier(d) + 1 && D.ITEMS[id].cat !== 'junk' && !D.isVessel(id) && !id.endsWith('__up') && foodOpen(id));
  const freshElder = (d, b) => !b.ate.includes(d.id) && (d.edibleStars || 0) >= D.FAME.expect(state.rep) + 1;
  const fastestCook = (d, lb = getLayoutBonuses()) => kitchenPlan(dishMethods(d), lb).at(-1).end;
  const kindFits = (k, dishes, b) => k.id === 'rush' ? dishes.some(d => fastestCook(d) <= SG.rushFast) : k.id === 'taste' ? dishes.some(cleanDish)
    : k.id === 'swap' ? b.swap < SG.perDay && dishes.some(d => swapFood(d).length) : k.id === 'elder' ? dishes.some(d => freshElder(d, b)) : true;
  // Once a second of an open diner: each kind that is open and not met yet counts down to its first visit.
  function specialClock() {
    if (away) return;
    const b = guestBook();
    for (const k of D.SPECIAL_GUESTS) if (guestOpen(k) && !b.met.includes(k.id)) b.due[k.id] = Math.max(0, (b.due[k.id] ?? 1 + Math.floor(Math.random() * SG.first)) - 1);
  }
  // The kind that comes with the next new guest, or null.
  function specialKind() {
    if (away || visitScene || firstDay() || specialHere()) return null;
    const b = guestBook(), open = D.SPECIAL_GUESTS.filter(k => guestOpen(k)), dishes = menuReady(), fits = open.filter(k => kindFits(k, dishes, b));
    const due = fits.find(k => !b.met.includes(k.id) && b.due[k.id] === 0);
    return due || (fits.length && Math.random() < SG.chance ? fits[Math.floor(Math.random() * fits.length)] : null);
  }
  function makeSpecial(k, g, over = {}) {
    const b = guestBook();
    if (!b.met.includes(k.id)) b.met.push(k.id);
    return Object.assign(g, { special: k.id, sign: k.sign, isDark: false, ...over });
  }
  // The convoy: four guests who order one dish together, or nobody if there are not four free seats and four portions. Nobody is blamed.
  function convoyComes(k, seats) {
    const b = guestBook(), dishes = menuReady().filter(d => portionsOf(d) >= SG.convoySize);
    if (!b.met.includes(k.id)) b.met.push(k.id);
    if (seats < SG.convoySize || getTotalVesselsInVault() < SG.convoySize || !dishes.length) { pushEvent(_t`🚌 ${k.name} 的车队没找到合适的座位，开走了`); return; }
    const dish = pickWeighted(dishes);
    pushEvent(_t`🚌 ${k.name} 带着车队来了`);
    for (let i = 0; i < SG.convoySize; i++) {
      let g = newGuest();
      while (g.isDark) g = newGuest();
      admitGuest(makeSpecial(k, g, i ? { mate: true, want: dish.id } : { spriteId: k.look, custName: k.name, want: dish.id }));
    }
  }
  // What a special guest orders: { dish, ok } (ok: the wish is met), or null for a kind that takes what an ordinary guest takes.
  function specialOrder(s, pool, lb) {
    const b = guestBook();
    if (s.special === 'rush') return { dish: pool.slice().sort((x, y) => fastestCook(x, lb) - fastestCook(y, lb))[0], ok: true };
    const list = s.special === 'taste' ? pool.filter(cleanDish) : s.special === 'swap' ? pool.filter(d => swapFood(d).length) : s.special === 'elder' ? pool.filter(d => freshElder(d, b))
      : s.special === 'convoy' ? pool.filter(d => d.id === s.want) : null;
    if (!list) return null;
    return list.length ? { dish: pickWeighted(list), ok: true } : { dish: null, ok: false };
  }
  // A loss of a little fame within what this minute may still lose, never below the floor. Returns the points lost.
  function smallFame(cost, why = 'wait') {
    const n = Math.min(cost, state.fameLoss ? state.fameLoss.left : cost, Math.max(0, state.rep - D.FAME.floor));
    if (n <= 0) return 0;
    if (state.fameLoss) state.fameLoss.left -= n;
    blame(why, n);
    return n;
  }
  // 急脚 waited too long: he goes, as if his patience had run out, and the loss is small.
  function rushLeaves(i, s) {
    pushSeatPopup(i, _t('💢 气走了'), '#eb6f7f');
    const raw = s.phase === 'cooking' && !s.elapsed;
    if (raw) for (const [id, n] of Object.entries(s.took || {})) state.vault[id] = (state.vault[id] || 0) + n;
    const lost = smallFame(1);
    pushEvent(_t`🏃 ${s.custName} 等不及「${s.dishName}」走了` + (lost ? _t`（名声 ${-lost}）` : ''));
    if (!raw) noteMeal(true);
    state.seats[i] = null;
  }
  const guestPayMul = f => f.special === 'rush' ? SG.rushPay : f.special === 'taste' ? SG.tastePay : f.special === 'convoy' ? SG.convoyPay : 1;
  // 换货客 pays in food: 3 pieces, no gold.
  function paySwap(f) {
    const b = guestBook(), id = f.swap, name = D.ITEMS[id].name, n = SG.swapPieces;
    b.swap++;
    state.vault[id] = (state.vault[id] || 0) + n; markDiscoveredItem(id);
    receipt(f, _t`+${n} ${name}`, '#72cf82');
    pushEvent(_t`🔁 ${f.custName} 用 ${n} 份「${name}」抵了「${f.dishName}」`);
  }
  // What a special guest leaves when the bill is paid: the gift, or the fine.
  function specialPaid(f, poisoned) {
    const b = guestBook();
    if (f.mate || !guestKind(f.special)) return;
    if (f.special === 'rush' && b.energy < SG.perDay) { b.energy++; giveEnergy(1); pushEvent(_t`⚡ ${f.custName} 送了 1 点能源`); }
    else if (f.special === 'taste' && f.spOk && !poisoned) {
      const dish = state.dishes.find(d => d.id === f.dishId);
      const left = foodsOf(dish || {}).flatMap(id => { const hid = D.hiddenLikes(id), got = D.knownTaste(id).found; return [...hid.f, ...hid.t].filter(l => !got.includes(l)).map(l => [id, l]); });
      if (left.length) {
        const pair = left[Math.floor(Math.random() * left.length)], name = D.ITEMS[pair[0]].name;
        noteFinds([pair]);
        pushEvent(_t`🍃 ${f.custName} 告诉你「${name}」的一个隐藏喜好`);
      }
    } else if (f.special === 'check') {
      const dirty = state.dirtyTables.length;
      if (dirty <= 1) {
        const gain = Math.max(5, Math.round(state.rep * .02));
        moveFame('up', gain); b.lure = dinerNow() + SG.lureMs;
        pushEvent(_t`🧹 ${f.custName} 满意店里的干净，名声 +${gain}，一小时内客人更多`);
      } else if (dirty >= 3) {
        const fine = Math.min(Math.floor(state.gold * SG.fineShare), Math.max(5, f.price));
        if (fine > 0) { state.gold -= fine; book('fine', fine); }
        pushEvent(_t`🧹 ${f.custName} 嫌脏桌太多，罚了 ${fine} 金币`);
      }
    } else if (f.special === 'elder') {
      if (!b.ate.includes(f.dishId)) b.ate.push(f.dishId);
      if (b.ate.length > 300) b.ate.shift();
      const gain = f.spOk && f.tasteResult !== 'broken' && !poisoned ? 2 * (D.FAME.newDish[Math.max(0, Math.min(6, f.edibleStars || 0))] || 0) : 0;
      if (gain) { moveFame('up', gain); pushEvent(_t`⭐ ${f.custName} 吃到了没吃过的好菜，名声 +${gain}`); }
    }
  }
  // The card of a special guest in the live view: who, what they want, what they give, the catch.
  const guestPic = k => `<span class="staff-sprite-thumb" style="background-position:${spriteThumbPos(k.look)};"></span>`;
  const guestRow = (title, html) => `<span class="opens-group"><b>${title}</b><span class="opens-pics"><i class="gift">${html}</i></span></span>`;
  function guestCard(uid) {
    const rec = [state.guests, state.queue, state.seats, state.checkoutQueue].flatMap(l => l).find(x => x?.uid === uid && x.special), k = rec && guestKind(rec.special);
    if (!k) return;
    const text = `<span class="opens">${guestRow(_t('客人'), `${guestPic(k)}<b>${k.name}</b>`) + guestRow(_t('想要'), `<b>${k.wants}</b>`) + guestRow(_t('会给'), `<b>${k.gives}</b>`) + guestRow(_t('要小心'), `<b>${k.catch}</b>`)}</span>`;
    Promise.resolve(ASK.sure({ only: true, html: true, icon: k.sign, cls: 'opens-card', title: k.name, text, yes: _t('好') })).catch(() => {});
  }
  // The small list on the diner page: the special guests that are open, and the level the others wait for.
  function guestListHtml() {
    const b = guestBook(), row = (k, line) => `<li><span aria-hidden="true">${k.sign}</span> <b>${k.name}</b> <small>${line}</small></li>`;
    return `<details class="rule-fold coming-fold" data-fold="guests"><summary>${_t('特殊客人')}</summary><ul>${D.SPECIAL_GUESTS.map(k => row(k, guestOpen(k) || b.met.includes(k.id) ? k.wants : _t`扩建到 ${k.level} 级开放`)).join('')}</ul></details>`;
  }
  function headForTable(g) {
    // A table is only kept for a guest whom a waiter took to the head of the queue.
    const kept = new Set(state.guests.filter(x => x !== g && x.held).map(x => x.target));
    const rivals = i => state.guests.filter(x => x !== g && x.target === i).length;
    const spots = getTableAndStoveCoords().tables, at = guestPos[g.uid];
    const dist = i => at && spots[i] ? Math.abs(at.x - spots[i].x) + Math.abs(at.y - spots[i].y) : 0;
    const best = vacantTables().filter(i => !kept.has(i)).sort((a, b) => (g.held ? 0 : rivals(a) - rivals(b)) || dist(a) - dist(b))[0];
    g.elapsed = 0;
    if (best === undefined) { g.target = null; g.phase = 'waiting'; g.waited = true; return; }
    g.walkSec = g.phase ? 2 : walkInSeconds() + Math.floor(Math.random() * 3) - 1;
    g.target = best; g.phase = 'walking';
    if (g.held) for (const x of state.guests) if (x !== g && x.target === best) headForTable(x);
  }
  function admitGuest(g) {
    const guest = { ...g, phase: '', target: null, waited: false };
    state.guests.push(guest);
    headForTable(guest);
  }
  // The guest has reached the table.
  function touchTable(uid) {
    const g = state.guests.find(x => x.uid === uid);
    if (g?.phase !== 'walking') return;
    const i = g.target;
    if (!tableVacant(i)) { headForTable(g); return; }
    state.guests.splice(state.guests.indexOf(g), 1);
    state.seats[i] = {
      uid, spriteId: g.spriteId, arrivedSeq: uid, custName: g.custName, custIco: g.custIco, isDark: g.isDark, unhappy: !!g.unhappy, slips: g.slips || [], ...keepSpecial(g),
      wish: !g.special && Math.random() < D.GUESTS.wish ? D.GUESTS.wishes[Math.floor(Math.random() * D.GUESTS.wishes.length)] : null,
      phase: 'thinking', arrived: true, elapsed: 0, patienceLeft: 100, patienceMax: 100,
      thinkDuration: Math.random() < D.GUESTS.quick ? 0 : 2 + Math.floor(Math.random() * 5)
    };
    for (const x of state.guests) if (x.target === i) headForTable(x);
  }
  function escortDone(uid) {
    const g = state.guests.find(x => x.uid === uid);
    if (g?.phase !== 'escort') return;
    state.guests.splice(state.guests.indexOf(g), 1);
    // The wait goes on where it was: nobody gets new patience for standing outside.
    const { spriteId, custName, custIco, isDark, patienceMax, patienceLeft, patienceSec, unhappy, slips = [] } = g;
    state.queue.unshift({ uid, spriteId, custName, custIco, isDark, patienceMax, patienceLeft, patienceSec, unhappy, slips, held: true, ...keepSpecial(g) });
    pushEvent(_t`🙋 服务员带 ${custName} 回到门口，排在队伍最前面`);
  }
  // One second of waiting inside (at the door: D.DOOR.wait). Returns true when patience has run out.
  function waitOneSecond(g) {
    g.patienceLeft = Math.max(0, g.patienceLeft - 100 / Math.max(1, g.patienceSec));
    if (g.patienceLeft <= g.patienceMax / 3) { g.unhappy = true; slip(g, 'seat'); }
    return g.patienceLeft <= 0;
  }
  function stepGuests(live) {
    for (const g of [...state.guests]) {
      if (!state.guests.includes(g)) continue;
      if (g.waited && g.phase !== 'escort' && waitOneSecond(g)) {
        state.guests.splice(state.guests.indexOf(g), 1);
        displease(_t`😠 ${g.custName} 在店里等不到座位，生气离开了`, g, 'wait');
        continue;
      }
      g.elapsed++;
      // The live view reports the touch itself; the clock decides when nobody is looking, or when someone is stuck.
      if (g.phase === 'escort') { if (g.elapsed >= (live ? 25 : 4)) escortDone(g.uid); }
      else if (g.phase === 'walking') {
        if (!tableVacant(g.target)) headForTable(g);
        else if (g.elapsed >= g.walkSec + (live ? 12 : 0)) touchTable(g.uid);
      } else if (vacantTables().length) headForTable(g);
    }
  }
  const guestsPerHour = () => D.FOOTFALL.perHour(state.rep) * (1 + getFrontLureBonus() + atDoor.lure + (guestBook().lure > dinerNow() ? SG.lure : 0));   // the inspector's lure: 10% more for an hour
  // `room`: how many more guests may be let in; only limited with the switch for closing on.
  function stepArrivals(room = Infinity) {
    specialClock();
    const reserved = () => state.guests.filter(g => g.held).length;
    while (state.queue[0]?.held && vacantTables().length > reserved()) admitGuest(state.queue.shift());
    const free = () => vacantTables().length - state.guests.filter(g => g.phase !== 'escort').length;
    // The head of the queue comes in with a table kept for them: nobody from the street can take it on the way.
    while (state.queue.length && free() > 0) admitGuest({ ...state.queue.shift(), held: true });
    if (room <= 0 || Math.random() >= guestsPerHour() / 3600) return;
    const g = newGuest(), kind = !g.isDark && specialKind();
    if (kind?.id === 'convoy') { convoyComes(kind, free()); return; }
    // Passers-by see a full queue and walk on.
    // With people queuing, a passer-by never goes for a table: they join the end of the line or walk on.
    const sits = !state.queue.length && (free() > 0 || vacantTables().length > reserved() && Math.random() < D.FOOTFALL.rival);
    if (!sits && state.queue.length >= D.FOOTFALL.queueMax(state.rep, tableCount())) return;
    if (kind) { makeSpecial(kind, g, { spriteId: kind.look, custName: kind.name }); pushEvent(_t`🌟 ${kind.name} 来了`); }
    if (sits) admitGuest(g); else state.queue.push(g);
  }

  function stepRestaurantTick(catchUp = false) {
    let changed = false;
    if (!state.fameLoss || ++state.fameLoss.sec >= 60) {
      state.fameLoss = { sec: 0, left: D.FAME.perMinute(state.rep) };
      state.wasted = (state.wasted ?? 0) * .95;     // a diner that cooks nothing gets another try
    }
    const activeDishes = getActiveMenuDishes();
    const equipped = d => !missingStations(dishMethods(d)).length;
    const affordableDishes = activeDishes.filter(equipped);
    const lb = getLayoutBonuses();
    const coords = getTableAndStoveCoords();
    const maxSeats = tableCount();
    state.dirtyTables = [...new Set(state.dirtyTables)].filter(idx => Number.isInteger(idx) && idx >= 0 && idx < maxSeats && !state.seats[idx]);
    const vesselCount = getTotalVesselsInVault();
    // A dish needs a bowl from the first second at the stove until the guest has eaten.
    let freeBowls = vesselCount - state.seats.filter(s => s && (s.phase === 'eating' || s.phase === 'delivering' || (s.phase === 'cooking' && s.elapsed > 0))).length;
    const onDutyWaiters = getOnDutyStaff('waiter');
    const hasWaiter = onDutyWaiters.length > 0;
    const fullStaff = hasFullStaff();

    planStaff();
    const job = bossJob();
    const live = !away && !catchUp && mainMode === 'rest' && !editMode && !visitScene && !document.hidden &&
      performance.now() - lastKitchenFrame < 1500;
    const ready = live ? chefReady && chefStation === workStation(job) : !state.returnTrip;
    if (!live && state.returnTrip) state.returnTrip--;

    stepDoor(live);

    // 1. Advance existing seats (entering -> thinking -> cooking -> delivering -> eating)
    // Guests waiting inside for a table make everyone who is being served less patient.
    const calm = Math.max(0.25, 1 - state.upgrades.decor * 0.10 - lb.patienceBonus) * D.CROWD.rush(waitingInside());
    let firstThinkIdx = -1, bestThinkSeq = Infinity;
    for (let j = 0; j < state.seats.length; j++) {
      const sj = state.seats[j];
      if (sj && sj.phase === 'thinking' && !sj.greeted) {
        const seq = sj.arrivedSeq || sj.uid || (j + 1);
        if (seq < bestThinkSeq) { bestThinkSeq = seq; firstThinkIdx = j; }
      }
    }
    for (let i = 0; i < state.seats.length; i++) {
      const s = state.seats[i];
      if (!s) continue;
      changed = true;
      if (s.phase === 'cooking' || s.phase === 'delivering') {
        // Patience ONLY stops draining when the customer actually receives food (eating).
        s.patienceSeconds ??= s.methods?.length
          ? D.patienceSeconds(s.methods.length, state.upgrades.chef, state.rep) : Math.max(1, s.cookDuration || 1);
        const max = s.patienceMax || 100;
        const remaining = (s.patienceLeft ?? max) - max * calm / s.patienceSeconds;
        s.patienceLeft = remaining < 1e-8 ? 0 : remaining;
        if (s.patienceLeft <= max / 3) { s.unhappy = true; slip(s, 'food'); }
        if (!s.patienceLeft) {
          pushSeatPopup(i, _t('💢 气走了'), '#eb6f7f');
          // What has not reached the stove yet goes back to the warehouse.
          const raw = s.phase === 'cooking' && !s.elapsed;
          if (raw) for (const [id, n] of Object.entries(s.took || {})) state.vault[id] = (state.vault[id] || 0) + n;
          displease(raw ? _t`😠 ${s.custName} 等不及「${s.dishName}」气走了，还没下锅的食材退回仓库` : _t`😠 ${s.custName} 等不及「${s.dishName}」气走了，食材浪费了`, s, 'wait');
          if (!raw) noteMeal(true);
          state.seats[i] = null;
          continue;
        }
        if (s.special === 'rush' && --s.rushLeft <= 0) { rushLeaves(i, s); continue; }   // 急脚: his dish must be on the table in time
        if (s.phase === 'cooking') {
          // A hired chef cooks once standing at the stove; after 10 s of waiting the work goes on anyway.
          const started = s.elapsed > 0;
          if ((started || freeBowls > 0) && (s.cook === BOSS ? s === job && ready : s.cook && (!live || staffAt.cook.has(i) || ++s.cookWait > 10))) { s.elapsed++; if (!started) freeBowls--; }
          if (s.elapsed >= s.cookDuration) {
            s.phase = 'delivering';
            s.elapsed = 0;
          }
          continue;
        }
        if (!s.carrier || (s.carrier === BOSS && s !== job)) continue;
        s.elapsed += 1;
        if ((!live || !coords.tables[i]) && s.elapsed >= (s.deliverDuration || 2)) serveDish(s);
        else if (live && (hasWaiter || s.carrier !== BOSS) && s.elapsed >= (s.deliverDuration || 2) + 8) serveDish(s);
        continue;
      }
      s.elapsed += 1;
      if (s.phase === 'entering') {
        if (s.arrived || s.elapsed >= (s.enterDuration || 2) + 3) {
          s.phase = 'thinking';
          s.elapsed = 0;
        }
      } else if (s.phase === 'thinking') {
        if (s.greeter && !s.greeted && (!live || s.welcomed) && s.elapsed >= 1 && s.elapsed <= (s.thinkDuration || 0)) {
          s.greeted = true;
          s.greetBonusSec = 3 + skillOf(s.greeter) * (s.greeter === BOSS ? 2 : 1);
          s.greeter = null;
          pushSeatPopup(i, _t('👋 热情招待'), '#7ef0e6');
        }
        if (s.elapsed > (s.thinkDuration || 0)) {
          if (!s.dishName && !takeOrder(i, affordableDishes, lb, coords)) { state.seats[i] = null; continue; }
          if (s.greetBonusSec) s.patienceSeconds += s.greetBonusSec;
          state.lastTicket = (state.lastTicket || 0) + 1;
          s.ticket = state.lastTicket;
          s.phase = 'cooking';
          s.elapsed = 0;
        }
      } else if (s.phase === 'eating' && s.elapsed >= s.eatDuration) {
        if (!state.dirtyTables.includes(i)) state.dirtyTables.push(i);
        const coPatience = Math.max(12, s.patienceSeconds || 12) * (fullStaff ? 1 : 2);
        const cUid = s.uid || state.nextUid++;
        state.checkoutQueue.push({
          uid: cUid,
          spriteId: s.spriteId ?? pickGuestSprite(s.isDark, cUid),
          custName: s.custName, custIco: s.custIco, isDark: !!s.isDark,
          dishId: s.dishId, dishName: s.dishName, price: s.price, edibleStars: s.edibleStars || 0, darkStars: s.darkStars || 0,
          safeDark: !!s.safeDark, unhappy: !!s.unhappy, tasteResult: s.tasteResult, linger: !!s.linger, slips: s.slips || [], ...keepSpecial(s),
          // Everything right: greeted unless ordering at once, food in good time, a dish at least as good as this diner promises.
          perfect: (s.greeted || !s.thinkDuration) && (s.patienceLeft ?? 100) >= (s.patienceMax || 100) / 2 && (s.edibleStars || 0) >= D.FAME.expect(state.rep),
          patienceMax: 100, patienceLeft: 100, patienceSec: coPatience, elapsed: 0, seatIdx: i
        });
        state.seats[i] = null;
      }
    }

    // 1b. Clean dirty tables (Waiters prioritize; else Chef/Boss when not delivering; wait for physical arrival in live mode)
    // Each dirty table is cleared by the worker it was given to, several at once when several waiters are on duty.
    planStaff();
    if (!state.cleanWork || typeof state.cleanWork !== 'object') state.cleanWork = {};
    for (const idx of [...state.dirtyTables]) {
      const who = state.cleaners[idx];
      if (who === undefined) continue;
      const work = state.cleanWork[idx] ||= { done: 0, wait: 0 };
      const need = who === BOSS ? 3 : Math.max(2, 3 - Math.floor(skillOf(who) / 6));
      work.wait++;
      if (!live || (who === BOSS ? cleanerAtTable === idx : staffAt.clean.has(idx)) || work.wait >= 14) work.done++;
      if (work.done >= need) {
        state.dirtyTables.splice(state.dirtyTables.indexOf(idx), 1);
        delete state.cleanWork[idx];
        delete state.cleaners[idx];
      }
      changed = true;
    }
    for (const k of Object.keys(state.cleanWork)) if (!state.dirtyTables.includes(Number(k))) delete state.cleanWork[k];

    // 1c. Counter Checkout Queue (in live mode, wait until customer reaches Counter and Boss is at Counter)
    for (let k = state.checkoutQueue.length - 1; k >= 0; k--) {
      const c = state.checkoutQueue[k];
      c.patienceLeft = Math.max(0, c.patienceLeft - (100 * calm / Math.max(1, c.patienceSec)));
      if (c.patienceLeft <= c.patienceMax / 3) { c.unhappy = true; slip(c, 'bill'); }
      if (c.patienceLeft <= 0) {
        displease(_t`😠 ${c.custName} 结账等太久，生气逃单了！`, c, 'wait', D.FAME.served(c.edibleStars, (c.slips || []).length + 1, false));
        noteMeal(true);
        state.checkoutQueue.splice(k, 1);
        changed = true;
      }
    }
    if (!catchUp && !away) stepDinerTrader(live);
    if (state.checkoutQueue.length > 0) {
      const front = state.checkoutQueue[0];
      front.elapsed = (front.elapsed || 0) + 1;
      if (live ? front.arrived : front.elapsed >= 1) {
        state.checkoutQueue.shift();
        advanceDailyQuest('serve_customer', 1); if (state.dinerName) noteGuide('serve_named');
        noteMeal(false);
        const base = Math.round(front.price * (front.linger ? D.LINGER.pay : 1) * guestPayMul(front));
        let poisoned = false;
        if (front.special === 'swap' && front.swap) paySwap(front);
        else if (front.isDark && front.darkStars >= 1) {
          const pay = base * front.darkStars;
          state.gold += pay; book('in', pay); dinerCue('coin');
          advanceDailyQuest('earn_gold', pay);
          receipt(front, _t`+${pay} 金币 暗黑狂喜`, '#b08cff');
          pushEvent(_t`☠️ ${front.custName} 狂喜「${front.dishName}」(${front.darkStars}💀)，豪付 ${front.darkStars}倍 → +${pay} 金币！`);
        } else if (!front.isDark && front.darkStars >= 2 && !front.safeDark && !firstDay() && Math.random() < front.darkStars * 0.10) {
          poisoned = true;
          const penalty = front.price * 2;
          book('fine', Math.min(state.gold, penalty)); state.gold = Math.max(0, state.gold - penalty);
          moveFame('ill', D.POISON_REP);
          receipt(front, _t`☠️ -${penalty} 金币`, '#eb6f7f');
          pushEvent(_t`🤢 ${front.custName} 吃「${front.dishName}」中毒了！赔双倍医药费 -${penalty} 金币，名声 -${D.POISON_REP}`);
        } else {
          let mult = 1;
          const tipProb = front.edibleStars >= 3 ? Math.min(0.15, (front.edibleStars - 2) * 0.05) : 0;
          if (tipProb > 0 && Math.random() < tipProb) mult = Number((1.1 + Math.random() * .4).toFixed(2));
          const pay = Math.round(base * mult);
          state.gold += pay; book('in', pay); dinerCue('coin');
          advanceDailyQuest('earn_gold', pay);
          receipt(front, mult > 1 ? _t`🔥+${pay} 金币` : _t`+${pay} 金币`, mult > 1 ? '#ffb648' : '#72cf82');
          if (mult > 1) pushEvent(_t`🍊 ${front.custName} 盛赞美味，多付 ${mult}倍小费 → +${pay} 金币`);
          else pushEvent(_t`${front.custName} 结账「${front.dishName}」+${pay} 金币`);
        }
        meetAgain(front, poisoned ? 'ill' : front.slips?.at(-1) || (front.perfect ? 'good' : 'fine'), true);
        if (!poisoned && front.linger) pushEvent(_t`🍵 ${front.custName} 慢慢享用了一餐，多付 ${Math.round((D.LINGER.pay - 1) * 100)}%`);
        if (front.special) specialPaid(front, poisoned);
        if (!poisoned) {
          // A paid bill cheers the staff a little, a content guest more.
          for (const emp of state.staff) if (emp.onDuty) emp.mood = Math.min(100, emp.mood + (front.unhappy ? 1 : 3));
          // Measured against what the reputation promised: better raises it, worse lowers it, about the same changes nothing.
          const slips = (front.slips || []).length || (front.unhappy ? 1 : 0), stars = mealStars(front);
          let served = D.FAME.served(stars, slips, front.perfect && !slips);
          // 老舌头 who did not get what he wanted is let down twice as hard.
          const letDown = front.special === 'elder' && !(front.spOk && front.tasteResult !== 'broken');
          if (letDown) served = Math.min(served, D.FAME.expect(state.rep) - 1);
          if (served < D.FAME.expect(state.rep) - D.FAME.even) {
            const why = (front.slips || []).map(k => SLIPS[k]).join(_t('、'));
            displease(why ? _t`😞 ${front.custName} 不满意：${why}` : _t`😞 ${front.custName} 觉得不如这家店的名声`, front, blameFor(front.slips, stars), served);
            if (letDown) judge(served, 'poor');
          } else if (front.tasteResult === 'broken') pushEvent(_t`🤮 ${front.custName} 觉得厨艺不够好，名声没有增加`);
          else {
            const gain = judge(served);
            if (front.perfect && !slips) noteGuide('perfect');
            if (gain > 0) {
              if (!away && receipts.length) receipts.at(-1).payText += ` ⭐+${gain}`;
              pushEvent(front.perfect && !slips ? _t`💖 ${front.custName} 样样满意，到处夸奖这家店（名声 +${gain}）` : _t`🙂 ${front.custName} 吃得比预想的好（名声 +${gain}）`);
            }
          }
        }
        changed = true;
      }
    }

    // 1d. Outdoor Queue patience drain
    for (let q = state.queue.length - 1; q >= 0; q--) {
      const w = state.queue[q];
      const gone = D.DOOR.wait(w, atDoor.calm);
      if (w.unhappy) slip(w, 'seat'); else if (w.slips) w.slips = w.slips.filter(x => x !== 'seat');
      if (gone) {
        displease(_t`🚶 ${w.custName} 在门外排队等太久离开了`, w, 'wait', Math.max(0, D.FAME.expect(state.rep) - 1));
        state.queue.splice(q, 1);
        changed = true;
      }
    }

    // Deliveries come before the diner decides whether it has to close.
    if (refreshMaterialMarket()) changed = true;
    if (stepShopping(affordableDishes)) changed = true;

    // 2. Guests walk to empty tables, wait inside, or join the queue outside.
    // With nothing on the menu the diner is closed. Missing stock keeps nobody away: guests find out at the table.
    const onMenu = affordableDishes.some(d => Object.keys(d.materials || {}).length);
    const portions = vesselCount ? affordableDishes.reduce((sum, d) => sum + portionsOf(d), 0) : 0;
    // 'shop': the boss, with no chef at work, closes the diner to go and buy food.
    const shut = onMenu && state.errand?.who === BOSS ? 'shop' : onMenu && state.autoClose && !portions;
    if (shut !== (state.shut || false)) {
      const shopped = shut === 'shop' || state.shut === 'shop' && !shut;
      state.shut = shut;
      if (onMenu && state.autoClose && !shopped) pushEvent(shut ? _t('🔒 食材或器皿用完，自动停业') : _t('🔓 又有菜可做，恢复营业'));
      changed = true;
    }
    // Closed for lack of food: guests who would have come still count as lost orders, about as many as the tables could serve.
    if (shut && Math.random() < Math.min(guestsPerHour() / 3600, maxSeats / D.FOOTFALL.visitSec)) loseOrder(affordableDishes);
    doorOpen = onMenu && !shut;
    if (doorOpen) {
      stepGuests(live);
      // With the switch on, let in only as many guests as there are portions left.
      const undecided = state.queue.length + state.guests.length + state.seats.filter(s => s && !s.dishName).length;
      stepArrivals(state.autoClose ? portions - undecided : Infinity);
      if (state.guests.length || state.queue.length) changed = true;
    } else {
      const choosing = state.seats.some(s => s && !s.dishName);
      if (state.queue.length || state.guests.length || (shut && choosing)) {
        state.queue = [];
        state.guests = [];
        if (shut) state.seats.forEach((s, i) => { if (s && !s.dishName) state.seats[i] = null; });   // no order yet: they go home, no harm done
        changed = true;
        if (!shut) pushEvent(_t('🚪 菜单上没有可做的菜，等位的客人散去了'));
      }
    }

    // 3. Upgraded Slow Auto-Gather
    const sourceDishes = (activeDishes.length ? activeDishes : state.dishes).filter(equipped);
    const gInterval = getGatherIntervalSec();

    // Free gathering starts while there is still something to cook.
    // What the chef orders ahead must not hide a need: gathering is free and goes on above his stock.
    const below = Math.max(GATHER_BELOW, chefOrders() ? 2 * Math.max(...sourceDishes.map(d => stockGoal(d, sourceDishes.length))) : 0);
    if (sourceDishes.some(d => portionsOf(d) < below)) {
      state.autoGatherSec = (state.autoGatherSec || 0) + 1;
      if (state.autoGatherSec >= gInterval) {
        state.autoGatherSec = 0;
        const outOfFood = !affordableDishes.some(canCookDishFromVault), missingIds = [], rare = [];   // gold-tier and rarer items must be found or bought
        for (const d of sourceDishes) {
          for (const [id, need] of Object.entries(d.materials || {})) {
            if ((state.vault[id] || 0) < need * below) (D.ITEMS[id].tier <= GATHER_TOP ? missingIds : rare).push(id);
          }
        }
        const m = state.market, limit = D.gatherLimit(state.upgrades.gatherQty), left = limit - (m.gathered || 0);
        if (missingIds.length && left <= 0) {
          const text = _t`📦 这小时的 ${limit} 份免费采集用完了，可以在「食材市场」订货`;
          if (outOfFood && state.events[0] !== text) pushEvent(text);
        } else if (missingIds.length) {
          const qty = Math.min(left, state.upgrades.gatherQty || 1), found = {};
          m.gathered = (m.gathered || 0) + qty;
          for (let q = 0; q < qty; q++) {
            const pick = missingIds[Math.floor(Math.random() * missingIds.length)];
            state.vault[pick] = (state.vault[pick] || 0) + 1;
            found[pick] = (found[pick] || 0) + 1;
          }
          pushEvent(_t('📦 自动采集带回 ') + Object.entries(found).map(([id, n]) => D.ITEMS[id].name + ' ×' + n).join(_t('、')));
        } else if (rare.length && outOfFood) {
          const text = _t('⚠️ 缺少') + [...new Set(rare)].slice(0, 3).map(id => D.ITEMS[id].name).join(_t('、')) + _t('，请探索、培育或向旅商购买');
          if (state.events[0] !== text) pushEvent(text);
        }
      }
      changed = true;
    } else if (state.autoGatherSec !== 0) {
      state.autoGatherSec = 0;
      changed = true;
    }

    if (changed && !away) {
      saveState();
      updateHUD();
      if (onPage('menu', 'price')) {
        // Replacing a focused price field closes the phone keyboard and drops the typed value.
        if (!document.activeElement?.matches('[data-price-dish]')) renderRestaurantMenu();
      }
      else if (onPage('rest', 'upg')) renderDinerInfo();
      else if (onPage('kitchen', 'market')) renderMaterialMarket();
      else if (onPage('kitchen', 'stock')) renderStock();
      else if (onPage('menu', 'lab')) refreshLabStock();
      else if (mainMode === 'codex') refreshCodex();
    } else if (!away && onPage('kitchen', 'market') && $('marketCountdown')) {
      $('marketCountdown').textContent = formatMMSS(getMarketTimeLeft().leftSec);
      if ($('batchCountdown')) $('batchCountdown').textContent = formatMMSS(batchLeft());
    }
  }

  const hasHiredChef = () => (state.staff || []).some(e => e.role === 'chef');
  function getMarketTimeLeft(nowMs = dinerNow()) {
    return {
      hourIdx: Math.floor(nowMs / 3600000),
      leftSec: 3600 - Math.floor((nowMs % 3600000) / 1000)
    };
  }
  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  const wantsAutoBuy = dish => state.menu[dish.id]?.auto !== false;
  // On sale, ticked in the menu, and with every station it needs.
  const getAutoBuyDishes = () => getActiveMenuDishes().filter(d => wantsAutoBuy(d) && !missingStations(dishMethods(d)).length);
  // What this hour's market can add for the ticked dishes: up to a few portions of each, or everything they use.
  function planRecipeBuy(budget, everything = false) {
    const need = {}, { portions, itemMax } = D.AUTO_BUY;
    for (const d of getAutoBuyDishes()) for (const [id, qty] of Object.entries(d.materials || {})) {
      need[id] = Math.min(itemMax, (need[id] || 0) + (qty || 1) * portions);
    }
    const plan = { lines: [], cost: 0, short: false };
    for (const offer of state.market.offers || []) {
      if (offer.stock <= 0 || !need[offer.id]) continue;
      const want = everything ? offer.stock : Math.min(offer.stock, need[offer.id] - (state.vault[offer.id] || 0));
      if (want <= 0) continue;
      const qty = Math.min(want, Math.floor((budget - plan.cost) / offer.price));
      if (qty < want) plan.short = true;
      if (qty <= 0) continue;
      plan.lines.push({ offer, qty });
      plan.cost += qty * offer.price;
    }
    return plan;
  }
  // Pays for a plan and returns the list of what was bought.
  function buyPlan({ lines, cost }) {
    state.gold -= cost; book('food', cost);
    return lines.map(({ offer, qty }) => {
      offer.stock -= qty;
      state.vault[offer.id] = (state.vault[offer.id] || 0) + qty;
      markDiscoveredItem(offer.id);
      return `${D.ITEMS[offer.id].name}×${qty}`;
    }).join(_t('、'));
  }
