  // ---- Restaurant Simulation (Furniture Layout, Slower Rep, Patience, Tips, Poison, Dark Gourmands) ----
  function getLayoutBonuses() {
    const furnMap = Object.fromEntries(D.FURNITURE.map(f => [f.id, f]));
    let tables = 0, speedBonus = 0, patienceBonus = 0;
    const rugs = new Set();      // a rug costs no floor, so each design counts once: two of one rug bring what one brings
    for (const node of state.layout) {
      const f = furnMap[node.id];
      if (!f) continue;
      if (D.isRug(f)) { if (rugs.has(f.id)) continue; rugs.add(f.id); }
      if (f.cat === 'table') tables++;
      if (f.cat !== 'stove') speedBonus += f.speedBonus || 0;
      patienceBonus += f.patienceBonus || 0;
    }
    const door = D.FRONT_STYLES.find(s => s.id === state.front?.styleId);
    patienceBonus += door?.patienceBonus || 0;
    return { tables, speedBonus, patienceBonus };
  }
  // The decor of the rating (D.FAME): each kind of furniture standing in the diner once, however many there are, and the front.
  // D.DECOR: the different pieces by category (inside, on the street, on the walls; windows are walls, not decoration) and the front.
  function decorSum() {
    const ids = new Set([...state.layout, ...(state.front?.items || []), ...(state.walls?.items || [])].map(n => n.id)), kinds = {};
    for (const f of [...D.FURNITURE, ...D.OUTDOOR_ITEMS, ...D.WALL_ITEMS]) {
      const cat = f.id.startsWith('w_') ? (f.window ? '' : 'wall') : f.id.startsWith('o_') ? 'decor' : f.cat;
      if (D.DECOR.max[cat] && ids.has(f.id)) kinds[cat] = (kinds[cat] || 0) + 1;
    }
    const plain = D.FRONT_STYLES[0].id;
    if ((state.front?.styleId || plain) !== plain) kinds.front = 1;
    return D.DECOR.each * Object.entries(kinds).reduce((sum, [cat, n]) => sum + Math.min(n, D.DECOR.max[cat]), 0);
  }
  // Dark cuisine placeables: unique across indoor, outdoor and wall; capped by D.DARK.
  function getDarkDecor() {
    const ids = new Set([
      ...(state.layout || []).map(n => n.id),
      ...(state.front?.items || []).map(n => n.id),
      ...(state.walls?.items || []).map(n => n.id)
    ]);
    let rawLure = 0, rawDrain = 0;
    for (const def of [...D.FURNITURE, ...D.OUTDOOR_ITEMS, ...D.WALL_ITEMS]) {
      if (!ids.has(def.id)) continue;
      rawLure += def.darkLure || 0;
      rawDrain += def.darkDrain || 0;
    }
    const lure = Math.min(D.DARK.maxBonus, rawLure);
    const drain = Math.min(D.DARK.maxDrain, rawDrain);
    return { lure, drain, rawLure, rawDrain, chance: D.DARK.baseChance + lure };
  }
  const stationDefs = new Map(D.FURNITURE.filter(f => f.cat === 'stove').map(f => [f.id, f]));
  // The fastest stove for a method. With `load` (stoveLoad) the one that is done first, counting the orders each kind already has:
  // a kitchen of different stoves uses them all, instead of sending every order to the fastest one.
  function bestStation(method, load = {}, lb = null) {
    const pace = D.chefSpeed(state.upgrades.chef) - (lb?.speedBonus || 0), count = {};
    for (const node of state.layout) if (stationDefs.has(node.id)) count[node.id] = (count[node.id] || 0) + 1;
    let best = null, least = Infinity, fast = 0;
    for (const node of state.layout) {
      const def = stationDefs.get(node.id);
      if (!def || (method && !def.methods.includes(method))) continue;
      const wait = lb ? Math.max(.2, pace - def.speedBonus) * (1 + (load[node.id] || 0) / count[node.id]) : 1;
      if (!best || wait < least - 1e-9 || wait < least + 1e-9 && def.speedBonus > fast) { best = node; least = wait; fast = def.speedBonus; }
    }
    return best;
  }
  // Orders that each kind of stove still has to cook, by furniture id; `but` is left out.
  function stoveLoad(but) {
    const load = {};
    for (const s of state.seats) if (s && s !== but && s.phase === 'cooking') for (const id of new Set((s.stages || []).filter(x => x.end > s.elapsed).map(x => x.id))) load[id] = (load[id] || 0) + 1;
    return load;
  }
  // ---- One-off reputation for a new dish (FAME.newDish by stars) or a learned recipe (FAME.recipe by rarity) ----
  // A dish counts when no earlier one had the same foods with the same methods, its foods (seasoning left out) were not rewarded
  // FAME.sameFoods times already, and fewer than FAME.newDishPerDay dishes were rewarded today. A collection recipe always counts once.
  // Function declarations, not constants: loading a save calls them before this line is reached.
  function foodsKey(d) { return Object.keys(d.materials || {}).filter(k => !D.isSpice(k)).sort().join('+'); }
  function dishKey(d) { return foodsKey(d) + '|' + [...new Set(dishMethods(d))].sort().join('+'); }
  function seedFameNew(dishes) {
    const f = { seen: [], foods: {}, day: '', n: 0 };
    for (const d of dishes || []) { const k = dishKey(d); if (f.seen.includes(k)) continue; f.seen.push(k); f.foods[foodsKey(d)] = (f.foods[foodsKey(d)] || 0) + 1; }
    return f;
  }
  // Returns the reputation given (0 when the dish is not new enough or today's were given).
  function fameForNew(d, why = _t('新菜')) {
    const f = state.fameNew ||= seedFameNew(state.dishes), key = dishKey(d), foods = foodsKey(d), day = todayKey();
    if (f.day !== day) { f.day = day; f.n = 0; }
    if (f.seen.includes(key)) return 0;
    f.seen.push(key);
    if (f.seen.length > 400) f.seen.shift();
    const gain = D.FAME.newDish[Math.max(0, Math.min(6, d.edibleStars || 0))] || 0;
    if (!gain || (f.foods[foods] || 0) >= D.FAME.sameFoods || f.n >= D.FAME.newDishPerDay) { f.foods[foods] = (f.foods[foods] || 0) + 1; return 0; }
    f.foods[foods] = (f.foods[foods] || 0) + 1; f.n++;
    const moved = moveFame('up', gain);   // nothing above D.FAME.top
    if (moved) pushEvent(_t`🌟 ${why}「${d.name}」让这家店更有名了（名声 +${moved}）`);
    return moved;
  }
  function fameForRecipe(ur, dish) {
    const f = state.fameNew ||= seedFameNew(state.dishes);
    f.seen.push(dishKey(dish)); f.foods[foodsKey(dish)] = (f.foods[foodsKey(dish)] || 0) + 1;
    const moved = moveFame('up', D.FAME.recipe[Math.max(0, Math.min(5, ur.tier || 0))]);
    if (moved) pushEvent(_t`🌟 学会收藏菜谱「${dish.name}」（名声 +${moved}）`);
    return moved;
  }
  function dishMethods(dish) {
    if (dish.methods?.length) return dish.methods;
    // Earlier experiments and Collection recipes preserve utensil names but not repeated operations.
    // Saves keep cookware names as text, in the language of the day they were cooked.
    const src = s => (_t.src ? _t.src(s) : s);
    const tools = (Array.isArray(dish.utensils) ? dish.utensils : []).map(name => D.UTENSILS.find(u => src(u.name) === src(name))?.methods[0].id).filter(Boolean);
    const n = Math.max(1, Math.min(32, dish.steps || 1));
    return Array.from({length:n}, (_,i) => tools[Math.floor(i * tools.length / n)] || 'prep');
  }
  const methodStations = new Map();
  for (const def of stationDefs.values()) for (const method of def.methods) {
    if (!methodStations.has(method)) methodStations.set(method, []);
    methodStations.get(method).push(def.name);
  }
  function missingStations(methods) {
    const missing = new Set();
    for (const method of methods) {
      if (methodStations.has(method) && !bestStation(method)) missing.add(methodStations.get(method).join(_t(' 或 ')));
    }
    return [...missing];
  }
  function kitchenPlan(methods, lb, load) {
    const stages = [];
    let seconds = 0;
    for (const method of methods) {
      const node = bestStation(method, load, load && lb);
      const def = stationDefs.get(node?.id);
      const speed = Math.max(.2, D.chefSpeed(state.upgrades.chef) - lb.speedBonus - (def?.speedBonus || 0));
      seconds += D.getCookSeconds(methods.length) * speed / methods.length;
      const last = stages.at(-1);
      if (last && last.id === node?.id) last.end = Math.max(last.end, Math.round(seconds));
      else stages.push({ id: node?.id, end: Math.max((last?.end || 0) + 1, Math.round(seconds)) });
    }
    return stages;
  }
  // Refit unfinished tickets after a layout change without charging for ingredients twice.
  function refitOrders() {
    const lb = getLayoutBonuses();
    for (const seat of state.seats) {
      if (seat?.phase !== 'cooking' || !seat.methods) continue;
      seat.needsStove = !!missingStations(seat.methods).length;
      if (seat.needsStove) continue;
      const stages = kitchenPlan(seat.methods, lb, stoveLoad(seat));
      if (JSON.stringify(stages) === JSON.stringify(seat.stages)) continue;
      const duration = stages.at(-1).end;
      seat.elapsed = Math.floor(seat.elapsed / seat.cookDuration * duration);
      seat.stages = stages;
      seat.cookDuration = duration;
    }
  }
  function workStation(job) {
    if (job?.phase !== 'cooking' || !job.stages?.length) return bestStation();
    const stage = job.stages.find(x => x.end > job.elapsed) || job.stages.at(-1);
    const nodes = state.layout.filter(n => n.id === stage.id);
    return nodes.find(n => n.uid === job.stove) || nodes[0] || null;
  }
  // Estimated time to walk in and sit down, longer in a larger diner.
  const walkInSeconds = () => Math.round(3.5 + .35 * (D.FLOORS[state.floor].cols + D.FLOORS[state.floor].rows - 7));
  function getTotalVesselsInVault() {
    let n = 0;
    for (const [id, cnt] of Object.entries(state.vault)) if (cnt > 0 && D.isVessel(id)) n += cnt;
    return n;
  }
  // Vessels are building material too. Before a use that leaves fewer of them than there are tables, the player is asked.
  function mayUse(cost, go) {
    const used = Object.entries(cost || {}).reduce((n, [id, k]) => n + (D.isVessel(id) ? k : 0), 0), left = getTotalVesselsInVault() - used, tables = getLayoutBonuses().tables;
    if (!used || left >= tables) go();
    else ASK.sure({ icon: '🍽️', title: _t('器皿会不够用'), text: _t`这次会用掉 ${used} 件器皿，剩下 ${Math.max(0, left)} 件，店里有 ${tables} 张桌子。同时最多只能做 ${Math.max(0, left)} 份菜。`, yes: _t('照样使用') }).then(yes => { if (yes) go(); });
  }
  function canCookDishFromVault(dish) {
    const recipe = Object.entries(dish.materials || {});
    return recipe.length > 0 && recipe.every(([id, need]) => (state.vault[id] || 0) >= need);
  }
  // Returns true when the thrift skill saved the ingredients.
  const GATHER_TOP = 2, GATHER_BELOW = 5;   // the best tier auto-gather brings, and the portions of a dish below which it sets out
  function deductDishMaterials(dish) {
    const saved = Math.random() < thriftNow();
    if (!saved) for (const [id, need] of Object.entries(dish.materials || {})) {
      state.vault[id] = Math.max(0, (state.vault[id] || 0) - need);
    }
    // Trimmings from the kitchen go to the warehouse as leaves, which feed the factory.
    state.farmScraps = (state.farmScraps || 0) + 1;
    if (state.farmScraps >= D.FARM.scrapEvery) {
      state.farmScraps = 0;
      state.vault[D.FARM.scrap] = (state.vault[D.FARM.scrap] || 0) + 1;
      markDiscoveredItem(D.FARM.scrap);
    }
    return saved;
  }
  function getActiveMenuDishes() {
    return state.dishes.filter(d => state.menu[d.id] && state.menu[d.id].active);
  }
  function getGatherIntervalSec() {
    return Math.max(4, Math.round(12 - (state.upgrades.gatherSpeed - 1) * 1.6));
  }

  function getTableAndStoveCoords() {
    const furnMap = Object.fromEntries(D.FURNITURE.map(f => [f.id, f]));
    const tables = [];
    for (const node of state.layout) {
      const f = furnMap[node.id];
      if (!f) continue;
      if (f.cat === 'table') tables.push({ x: node.x, y: node.y });
    }
    return { tables };
  }
  const seatPopups = [], receipts = [];
  function receipt(front,text,color) {
    while (receipts.length && receipts[0].until<=Date.now()) receipts.shift();
    if (!away) receipts.push({...front, payText:text,payColor:color,until:Date.now()+1450});
  }
  function pushSeatPopup(seatIdx, text, color) {
    if (away) return;
    seatPopups.push({ seatIdx, text, color, born: Date.now() });
    if (seatPopups.length > 12) seatPopups.shift();
  }

  const portionsOf = dish => {
    const recipe = Object.entries(dish.materials || {});
    return recipe.length ? Math.min(...recipe.map(([id, n]) => Math.floor((state.vault[id] || 0) / n))) : 0;
  };
  const hasFood = (dish, cat) => Object.keys(dish.materials || {}).some(id => D.ITEMS[id]?.cat === cat);
  // The guest decides. A wish that is on the menu is ordered, one that is missing may end the visit. Food is taken only now.
  // Guests cannot see the pantry: they find out here that something is sold out, and leaving hungry costs reputation.
  function pickWeighted(list) {
    let total = 0;
    for (const d of list) total += D.dishOrderWeight(d);
    let r = Math.random() * total;
    for (const d of list) { r -= D.dishOrderWeight(d); if (r <= 0) return d; }
    return list[list.length - 1];
  }
  function takeOrder(i, dishes, lb, coords) {
    const s = state.seats[i], ready = getTotalVesselsInVault() ? dishes.filter(canCookDishFromVault) : [];
    if (!ready.length) loseOrder(dishes);
    if (!ready.length && (state.autoClose || state.closed)) return false;   // closing: nobody is blamed
    if (!ready.length) {
      pushSeatPopup(i, _t('卖完了…'), '#d9c39a'); displease(_t`😞 ${s.custName} 想点餐，但食材或器皿用完了，不满意地离开了`, s, 'none');
      return false;
    }
    const wished = s.wish ? ready.filter(d => hasFood(d, s.wish)) : ready;
    if (!wished.length && Math.random() < D.GUESTS.leave) {
      dinerLife.missed(s);
      loseOrder(dishes.filter(d => hasFood(d, s.wish)));
      const name = D.GUESTS.names[s.wish];
      pushSeatPopup(i, _t`想吃${name}…`, '#d9c39a'); displease(_t`😞 ${s.custName} 想吃${name}，但现在点不到，不满意地离开了`, s, 'none');
      return false;
    }
    if (!wished.length) slip(s, 'wish');
    const pick = wished.length ? wished : ready, sp = s.special && specialOrder(s, pick, lb), dish = sp?.dish || dinerLife.preference(s,pick) || pickWeighted(pick);
    if (sp) s.spOk = sp.ok;
    if (s.special === 'swap' && s.spOk) { const foods = swapFood(dish); s.swap = foods[Math.floor(Math.random() * foods.length)]; }   // paid in food, not in gold
    if (s.special === 'rush') s.rushLeft = D.SPECIAL_GUEST_RULE.rushSec;
    (state.market.used ||= {})[dish.id] = (state.market.used[dish.id] || 0) + 1;
    if (deductDishMaterials(dish)) pushSeatPopup(i, _t('♻️ 省下食材'), '#72cf82');
    else s.took = { ...dish.materials };
    const methods = dishMethods(dish), stages = kitchenPlan(methods, lb, stoveLoad(s));
    const stove = state.layout.find(n => n.id === stages.at(-1).id) || { x: 3, y: 1 }, table = coords.tables[i] || { x: 2 + (i % 4), y: 3 };
    Object.assign(s, {
      dishId: dish.id, dishName: dish.name, price: priceOf(dish),
      edibleStars: dish.edibleStars || 0, darkStars: dish.darkStars || 0,
      methods, stages, cookDuration: stages.at(-1).end, patienceSeconds: D.patienceSeconds(methods.length, state.upgrades.chef, state.rep) * waitLonger(),
      deliverDuration: Math.max(2, Math.round((Math.abs(table.x - stove.x) + Math.abs(table.y - stove.y)) * 0.75)),
      eatDuration: 18 + Math.floor(Math.random() * 11)
    });
    if (Math.random() < D.LINGER.chance(state.rep)) { s.linger = true; s.eatDuration = D.LINGER.eat + Math.floor(Math.random() * D.LINGER.spread); }
    return true;
  }

  // Old saves may have multiple dishes in transit. Finish those before queued orders.
  function chefJob() {
    let first = null;
    for (const seat of state.seats) {
      if (!seat || seat.needsStove || !['cooking', 'delivering'].includes(seat.phase)) continue;
      if (!first || (seat.phase === first.phase ? (seat.ticket || 0) < (first.ticket || 0)
          : seat.phase === 'delivering')) first = seat;
    }
    return first;
  }
  // ---- Staff split the work: each task belongs to one worker until it is done ----
  // Cooks are the on-duty chefs, else the boss. Carriers, cleaners and greeters are the on-duty waiters, else the boss.
  // With nobody hired the boss does one thing at a time, as before (chefJob). One cook per stove.
  const BOSS = 'boss';
  function crew() {
    const chefs = getOnDutyStaff('chef'), waiters = getOnDutyStaff('waiter');
    const boss = isOut(BOSS) ? [] : [BOSS];
    return { cooks: chefs.length ? chefs.map(e => e.uid) : boss, hands: waiters.length ? waiters.map(e => e.uid) : boss, solo: !!boss.length && !chefs.length && !waiters.length };
  }
  const nodeKey = n => n ? (n.uid ?? `${n.x},${n.y}`) : '';
  // Where each worker stands, in floor tiles, as the live view last saw it. Unseen workers count as equally near,
  // so the old order (tickets first, staff list order) still decides.
  let staffPos = {};
  // Waiters without any work, by the seconds they have had none; after a short rest they go out to the door (D.DOOR).
  let idleSec = {}, doorOpen = false, atDoor = { lure: 0, calm: 0 };
  const doorCrew = () => Object.keys(idleSec).filter(u => idleSec[u] >= D.DOOR.rest);
  // Any work calls them back at once: whoever has a task is not in the list. Those already out stay out, then the best go first.
  function planDoor(free) {
    const out = !doorOpen ? [] : free.filter(u => u !== BOSS).sort((a, b) => (idleSec[b] || 0) - (idleSec[a] || 0) || skillOf(b) - skillOf(a)).slice(0, D.DOOR.max);
    idleSec = Object.fromEntries(out.map(u => [u, idleSec[u] || 0]));
  }
  // Once a second: who stands at the door by now, and what that is worth.
  function stepDoor(live) {
    for (const u of Object.keys(idleSec)) idleSec[u]++;
    const out = doorCrew().filter(u => live ? staffAt.door?.has(u) : idleSec[u] >= D.DOOR.rest + D.DOOR.walk);
    atDoor = D.DOOR.work(out.map(skillOf), out.some(u => state.staff.find(e => String(e.uid) === u)?.perk === 'door') ? specialOf('door').times : 1);   // 迎宾小飞
  }
  const far = (uid, spot) => { const p = staffPos[uid]; return p && spot ? Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) : 0; };
  // Nearest first: of all free (task, worker) pairs, the closest pair is taken first. Equal distances keep list order.
  function matchNearest(tasks, workers, spotOf, take) {
    const pairs = [];
    tasks.forEach((task, ti) => { const spot = spotOf(task); workers.forEach((u, wi) => pairs.push([far(u, spot), ti, wi, task, u])); });
    pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const doneT = new Set(), doneW = new Set();
    for (const [, ti, wi, task, u] of pairs) {
      if (doneT.has(ti) || doneW.has(wi)) continue;
      if (take(task, u) === false) continue;
      doneT.add(ti); doneW.add(wi);
    }
    return doneW;
  }
  // The station of a cooking step: the stove already chosen for this step, else the free one nearest to the cook.
  function pickStove(s, cook, taken) {
    const stage = s.stages?.find(x => x.end > s.elapsed) || s.stages?.at(-1);
    const nodes = stage ? state.layout.filter(n => n.id === stage.id) : [];
    if (!nodes.length) return { ok: true, node: null };
    const kept = nodes.find(n => n.uid === s.stove && !taken.has(nodeKey(n)));
    if (kept) return { ok: true, node: kept };
    const free = nodes.filter(n => !taken.has(nodeKey(n))).sort((a, b) => far(cook, a) - far(cook, b));
    return { ok: !!free.length, node: free[0] || null };
  }
  const skillOf = uid => uid === BOSS ? state.upgrades.chef : (state.staff.find(e => e.uid === uid)?.skill ?? state.upgrades.chef);
  function planStaff() {
    const { cooks, hands, solo } = crew();
    if (solo) planDoor([]);
    const seats = state.seats;
    if (!state.cleaners || typeof state.cleaners !== 'object' || Array.isArray(state.cleaners)) state.cleaners = {};
    const cleaners = state.cleaners;
    for (const g of state.guests) if (g.phase === 'escort' && (solo || !hands.includes(g.escort))) { g.phase = 'waiting'; g.escort = null; }
    for (const s of seats) if (s) {
      if (s.cook && (s.phase !== 'cooking' || !cooks.includes(s.cook) || (solo && s !== chefJob()))) s.cook = null;
      if (s.carrier && (s.phase !== 'delivering' || !hands.includes(s.carrier) || (solo && s !== chefJob()))) s.carrier = null;
      if (s.greeter && (s.phase !== 'thinking' || s.greeted || !hands.includes(s.greeter))) s.greeter = null;
    }
    for (const k of Object.keys(cleaners)) if (!state.dirtyTables.includes(Number(k)) || !hands.includes(cleaners[k])) delete cleaners[k];
    const tableSpots = getTableAndStoveCoords().tables;
    if (solo) {
      const job = chefJob();
      if (job) {
        if (job.phase === 'cooking') { job.cook = BOSS; job.cookSkill = skillOf(BOSS); const { node } = pickStove(job, BOSS, new Set()); if (node) job.stove = node.uid; }
        else job.carrier = BOSS;
      }
      // The boss alone clears the dirty table nearest to where the boss stands.
      const dirty = state.dirtyTables.slice().sort((a, b) => far(BOSS, tableSpots[a]) - far(BOSS, tableSpots[b]))[0];
      if (dirty !== undefined && job?.phase !== 'delivering' && !Object.keys(cleaners).length) cleaners[dirty] = BOSS;
      return;
    }
    const byTicket = (a, b) => (a.ticket || 0) - (b.ticket || 0);
    const busy = new Set();
    seats.forEach(s => { if (s?.carrier) busy.add(s.carrier); if (s?.greeter) busy.add(s.greeter); });
    Object.values(cleaners).forEach(u => busy.add(u));
    state.guests.forEach(g => { if (g.phase === 'escort') busy.add(g.escort); });
    const free = () => hands.filter(u => !busy.has(u));
    const seatOf = s => tableSpots[seats.indexOf(s)];
    // Food that is ready goes out first, then tables are cleared, then new guests are greeted.
    // Within each kind of work the nearest free waiter takes the nearest task.
    matchNearest(seats.filter(s => s?.phase === 'delivering' && !s.carrier).sort(byTicket), free(), dishStation, (s, h) => { s.carrier = h; busy.add(h); });
    matchNearest(state.dirtyTables.filter(idx => cleaners[idx] === undefined), free(), idx => tableSpots[idx], (idx, h) => { cleaners[idx] = h; busy.add(h); });
    if (hands[0] !== BOSS) matchNearest(seats.filter(s => s?.phase === 'thinking' && !s.greeted && !s.greeter).sort((a, b) => (a.arrivedSeq || a.uid || 0) - (b.arrivedSeq || b.uid || 0)), free(), seatOf, (s, h) => { s.greeter = h; busy.add(h); });
    // Only a waiter with nothing else to do takes a guest without a table back to the head of the queue.
    if (hands[0] !== BOSS && !vacantTables().length) matchNearest(state.guests.filter(g => g.phase === 'waiting').sort((a, b) => a.uid - b.uid), free(), g => guestPos[g.uid], (g, h) => { g.phase = 'escort'; g.escort = h; g.elapsed = 0; busy.add(h); });
    planDoor(free());
    const cooking = new Set(), stoves = new Set();
    // A cook on a later step of a dish moves to the free stove of that kind nearest to the cook.
    const working = seats.filter(s => s?.cook);
    working.forEach(s => { cooking.add(s.cook); const at = workStation(s); if (at && at.uid === s.stove) stoves.add(nodeKey(at)); });
    working.forEach(s => { if (stoves.has(nodeKey(workStation(s))) && workStation(s)?.uid === s.stove) return; const { node } = pickStove(s, s.cook, stoves); if (node) { s.stove = node.uid; stoves.add(nodeKey(node)); } });
    // Each waiting order, oldest first, gets the free cook and free stove of the right kind that are nearest each other.
    for (const s of seats.filter(s => s?.phase === 'cooking' && !s.cook && !s.needsStove).sort(byTicket)) {
      let best = null;
      for (const c of cooks) {
        if (cooking.has(c)) continue;
        const { ok, node } = pickStove(s, c, stoves);
        if (!ok) break;                                  // every stove of this kind is in use: the order waits
        const d = node ? far(c, node) : 0;
        if (!best || d < best.d) best = { c, node, d };
      }
      if (!best) continue;
      s.stove = best.node?.uid;
      s.cook = best.c; s.cookSkill = skillOf(best.c); s.safeDark = state.staff.find(e => e.uid === best.c)?.perk === 'safe'; s.cookWait = 0; cooking.add(best.c); if (best.node) stoves.add(nodeKey(best.node));
    }
  }
  // What the boss is doing now: the one job of a boss alone, else the task given to the boss.
  function bossJob() {
    if (crew().solo) return chefJob();
    return state.seats.find(s => s?.carrier === BOSS) || state.seats.find(s => s?.cook === BOSS) || null;
  }
  // A finished dish waits on the stove that cooked it.
  const dishStation = s => { const id = s?.stages?.at(-1)?.id; return state.layout.find(n => n.id === id && n.uid === s.stove) || state.layout.find(n => n.id === id) || bestStation(); };
  // Tasks for the hired staff, read by the live view every frame.
  function staffTasks() {
    const t = {};
    state.seats.forEach((s, i) => {
      if (!s) return;
      if (s.cook && s.cook !== BOSS) t[s.cook] = { kind: 'cook', seat: i, station: workStation(s) };
      if (s.carrier && s.carrier !== BOSS) t[s.carrier] = { kind: 'deliver', seat: i, station: dishStation(s) };
      if (s.greeter && s.greeter !== BOSS) t[s.greeter] = { kind: 'greet', seat: i };
    });
    for (const [idx, u] of Object.entries(state.cleaners || {})) if (u !== BOSS) t[u] = { kind: 'clean', table: Number(idx) };
    for (const g of state.guests) if (g.phase === 'escort') t[g.escort] = { kind: 'escort', guest: g.uid };
    doorCrew().forEach((u, place) => { t[u] ||= { kind: 'door', place, skill: skillOf(u) }; });
    return t;
  }
  let staffAt = { cook: new Set(), clean: new Set(), door: new Set() };
  const staffFrame = at => { staffAt = at; if (at.pos) staffPos = at.pos; if (at.guests) guestPos = at.guests; };
  let chefStation = null, chefReady = false, bossAtCounterReady = false, cleanerAtTable = -1, lastKitchenFrame = -Infinity;
  const mealStars = x => x.isDark ? Math.max(x.edibleStars || 0, x.darkStars || 0) : x.edibleStars || 0;
  function serveDish(seat) {
    if (seat?.phase !== 'delivering' || !seat.carrier) return;
    const byBoss = seat.carrier === BOSS;
    seat.phase = 'eating';
    seat.elapsed = 0;
    seat.carrier = null;
    const baseExp = D.getExpectedChefSkill(state.rep);
    // Now and then a guest is pickier.
    const expected = Math.max(1, baseExp + (!firstDay() && Math.random() < 0.35 ? 1 : 0));
    const weak = (seat.cookSkill ?? getActiveChefSkill()) < expected, plain = mealStars(seat) < D.FAME.expect(state.rep) - .25;
    if (weak) { seat.unhappy = true; slip(seat, 'taste'); }
    // Cooking or stars below what the guest expects make a sick face; only weak cooking is a slip (the stars count in the rating by themselves).
    // Good food after a slip of the service gets a plain face.
    seat.tasteResult = weak || plain ? 'broken' : seat.unhappy || seat.slips?.length ? 'meh' : 'love';
    if (byBoss) { chefReady = false; state.returnTrip = 1; }
  }
  function kitchenFrame(atStove, stove, bossAtCounter = false, cleanIdx = -1) {
    chefStation = stove;
    lastKitchenFrame = performance.now();
    chefReady = atStove;
    bossAtCounterReady = !!bossAtCounter;
    cleanerAtTable = cleanIdx;
    if (atStove) state.returnTrip = 0;
  }

