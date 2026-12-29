var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Another player's diner at work, played on this device from their public card (menu, staff, layout, reputation).
// It follows the rules of our own diner (app.js) in short. Nothing here touches a save, ours or theirs.
(function () {
  'use strict';
  const D = window.RIFT_DATA, BOSS = 'boss', WARM_SEC = 150;
  const furniture = new Map(D.FURNITURE.map(f => [f.id, f]));
  const pickOne = list => list[Math.floor(Math.random() * list.length)];

  // `tell` gets one line of text for everything worth reading.
  // Recipes from before steps were noted, and collection recipes, only name their cookware.
  function methodsOf(recipe) {
    if (recipe.methods?.length) return recipe.methods;
    const tools = (recipe.utensils || []).map(name => D.UTENSILS.find(u => u.name === name)?.methods[0].id).filter(Boolean), n = Math.max(1, recipe.steps || 1);
    return Array.from({ length: n }, (_, i) => tools[Math.floor(i * tools.length / n)] || 'prep');
  }
  function open(shop, tell = () => {}) {
    const { cols, rows } = D.FLOORS[shop.floor], rep = shop.rep || 0, level = Math.max(1, Math.min(10, D.getExpectedChefSkill(rep)));
    const nodes = cat => shop.layout.filter(n => furniture.get(n.id)?.cat === cat);
    const tables = nodes('table'), stoves = nodes('stove');
    const pace = D.chefSpeed(level) - shop.layout.reduce((n, x) => { const f = furniture.get(x.id); return n + (f && f.cat !== 'stove' ? f.speedBonus || 0 : 0); }, 0);
    const onDuty = role => shop.staff.filter(e => e.role === role && e.onDuty).map(e => e.uid);
    const chefs = onDuty('chef'), waiters = onDuty('waiter');
    const cooks = chefs.length ? chefs : [BOSS], hands = waiters.length ? waiters : [BOSS], solo = !chefs.length && !waiters.length;
    const s = { seats: tables.map(() => null), guests: [], queue: [], dirty: [], checkout: [], receipts: [], popups: [] };
    // Waiters without work, by the seconds they have had none (D.DOOR). The card tells no levels: about the chef's.
    let idle = {}, atDoor = { lure: 0, calm: 0 };
    const skill = level, doorCrew = () => Object.keys(idle).filter(w => idle[w] >= D.DOOR.rest);
    let cleaners = {}, wiped = {}, nextUid = 1, lastTicket = 0, warm = true;
    // What the live view last reported.
    let frameAt = -Infinity, bossStove = null, bossReady = false, bossCleans = -1, at = { cook: new Set(), clean: new Set(), door: new Set() }, pos = {}, guestPos = {};

    const say = text => { if (!warm) tell(text); };
    const pop = (seatIdx, text, color) => { if (!warm) s.popups.push({ seatIdx, text, color, born: Date.now() }); };
    const far = (p, spot) => p && spot ? Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) : 0;

    // ---- Kitchen ----
    const needsStove = method => D.FURNITURE.some(f => f.cat === 'stove' && f.methods.includes(method));
    const bestStove = method => stoves.filter(n => !method || furniture.get(n.id).methods.includes(method)).sort((a, b) => furniture.get(b.id).speedBonus - furniture.get(a.id).speedBonus)[0];
    // Dishes this kitchen can make. As at home, a diner without any stays closed.
    const menu = shop.menu.filter(d => methodsOf(d.recipe).every(m => !needsStove(m) || bestStove(m)));
    const isOpen = !!(menu.length && tables.length);
    function plan(recipe) {
      const methods = methodsOf(recipe), stages = [];
      let sec = 0;
      // As at home: the stove that is done first, counting the orders each kind already has.
      const load = {}, kinds = {};
      for (const n of stoves) kinds[n.id] = (kinds[n.id] || 0) + 1;
      for (const x of s.seats) if (x?.phase === 'cooking') for (const id of new Set((x.stages || []).filter(g => g.end > x.elapsed).map(g => g.id))) load[id] = (load[id] || 0) + 1;
      const wait = n => Math.max(.2, pace - furniture.get(n.id).speedBonus) * (1 + (load[n.id] || 0) / kinds[n.id]);
      for (const m of methods) {
        const id = (stoves.filter(n => furniture.get(n.id).methods.includes(m)).sort((a, b) => wait(a) - wait(b) || furniture.get(b.id).speedBonus - furniture.get(a.id).speedBonus)[0] || bestStove())?.id;
        sec += D.getCookSeconds(methods.length) * Math.max(.2, pace - (furniture.get(id)?.speedBonus || 0)) / methods.length;
        const last = stages.at(-1);
        if (last && last.id === id) last.end = Math.max(last.end, Math.round(sec));
        else stages.push({ id, end: Math.max((last?.end || 0) + 1, Math.round(sec)) });
      }
      return { stages, cookSec: stages.at(-1).end, patienceSec: D.patienceSeconds(methods.length, level, rep) };
    }
    const stageOf = x => x.phase === 'cooking' ? x.stages.find(g => g.end > x.elapsed) || x.stages.at(-1) : x.stages?.at(-1);
    function stoveOf(x) {
      const id = x?.stages && stageOf(x).id, same = stoves.filter(n => n.id === id);
      return same.find(n => n.uid === x?.stove) || same[0] || bestStove() || null;
    }

    // ---- Who does what ----
    function soloJob() {
      return s.seats.filter(x => x && (x.phase === 'cooking' || x.phase === 'delivering'))
        .sort((a, b) => (b.phase === 'delivering') - (a.phase === 'delivering') || a.ticket - b.ticket)[0] || null;
    }
    const bossJob = () => solo ? soloJob() : s.seats.find(x => x?.carrier === BOSS) || s.seats.find(x => x?.cook === BOSS) || null;
    function assign() {
      const job = solo ? soloJob() : null;
      for (const x of s.seats) if (x) {
        if (x.phase !== 'cooking' || (solo && x !== job)) x.cook = null;
        if (x.phase !== 'delivering' || (solo && x !== job)) x.carrier = null;
        if (x.phase !== 'thinking' || x.greeted) x.greeter = null;
      }
      const busy = new Set([...s.seats.flatMap(x => x ? [x.carrier, x.greeter] : []), ...Object.values(cleaners), ...s.guests.map(g => g.escort)]);
      if (solo && job) busy.add(BOSS);
      // The nearest free worker takes the task.
      const give = (spot, take) => { const w = hands.filter(u => !busy.has(u)).sort((a, b) => far(pos[a], spot) - far(pos[b], spot))[0]; if (w) { busy.add(w); take(w); } };
      if (solo && job) job[job.phase === 'cooking' ? 'cook' : 'carrier'] = BOSS;
      const tickets = phase => s.seats.filter(x => x?.phase === phase).sort((a, b) => a.ticket - b.ticket);
      if (!solo) for (const x of tickets('delivering')) if (!x.carrier) give(stoveOf(x), w => { x.carrier = w; });
      for (const i of s.dirty) if (!cleaners[i]) give(tables[i], w => { cleaners[i] = w; });
      if (waiters.length) {
        s.seats.forEach((x, i) => { if (x?.phase === 'thinking' && !x.greeted && !x.greeter) give(tables[i], w => { x.greeter = w; }); });
        if (!vacant().length) for (const g of s.guests) if (g.phase === 'waiting' && !g.me) give(guestPos[g.uid], w => { g.phase = 'escort'; g.escort = w; g.elapsed = 0; });
      }
      idle = Object.fromEntries((isOpen ? waiters : []).filter(w => !busy.has(w)).sort((a, b) => (idle[b] || 0) - (idle[a] || 0)).slice(0, D.DOOR.max).map(w => [w, idle[w] || 0]));
      // One cook per stove. A dish that moves on to another kind of stove looks for a free one.
      const taken = new Set(), working = new Set();
      const reserve = (x, w) => {
        const free = stoves.filter(n => n.id === stageOf(x).id && !taken.has(n.uid));
        const node = free.find(n => n.uid === x.stove) || free.sort((a, b) => far(pos[w], a) - far(pos[w], b))[0];
        if (!node) return false;
        x.stove = node.uid; taken.add(node.uid); return true;
      };
      const cooking = tickets('cooking');
      for (const x of cooking) if (x.cook) { working.add(x.cook); reserve(x, x.cook); }
      if (!solo) for (const x of cooking) if (!x.cook) {
        const w = cooks.filter(u => !working.has(u)).sort((a, b) => far(pos[a], stoveOf(x)) - far(pos[b], stoveOf(x)))[0];
        if (w && (reserve(x, w) || !stoves.length)) { x.cook = w; x.cookWait = 0; working.add(w); }
      }
    }
    function tasks() {
      const t = {}, set = (w, task) => { if (w && w !== BOSS) t[w] = task; };
      s.seats.forEach((x, i) => {
        if (!x) return;
        set(x.cook, { kind: 'cook', seat: i, station: stoveOf(x) });
        set(x.carrier, { kind: 'deliver', seat: i, station: stoveOf(x) });
        set(x.greeter, { kind: 'greet', seat: i });
      });
      for (const [i, w] of Object.entries(cleaners)) set(w, { kind: 'clean', table: Number(i) });
      for (const g of s.guests) if (g.phase === 'escort') set(g.escort, { kind: 'escort', guest: g.uid });
      doorCrew().forEach((w, place) => { t[w] ||= { kind: 'door', place, skill }; });
      return t;
    }

    // ---- Guests ----
    const isVacant = i => i < tables.length && !s.seats[i] && !s.dirty.includes(i);
    const vacant = () => tables.map((_, i) => i).filter(isVacant);
    function newGuest() {
      const dark = Math.random() < .12, type = pickOne(dark ? D.DARK_CUSTOMER_TYPES : D.CUSTOMER_TYPES), uid = 'g' + nextUid++;
      return { uid, spriteId: dark ? 4 : pickOne([1, 2, 3, 14]), isDark: dark, custName: type.name, patienceMax: 100, patienceLeft: 100, patienceSec: D.getQueuePatienceSec(rep) };
    }
    function head(g) {
      const kept = new Set(s.guests.filter(x => x !== g && x.held).map(x => x.target)), rivals = i => s.guests.filter(x => x !== g && x.target === i).length;
      const goal = vacant().filter(i => !kept.has(i)).sort((a, b) => (g.held ? 0 : rivals(a) - rivals(b)) || far(guestPos[g.uid], tables[a]) - far(guestPos[g.uid], tables[b]))[0];
      g.elapsed = 0;
      if (goal === undefined) { g.target = null; g.phase = 'waiting'; g.waited = true; return; }
      g.walkSec = g.phase ? 2 : Math.round(3.5 + .35 * (cols + rows - 7));
      g.target = goal; g.phase = 'walking';
      if (g.held) for (const x of s.guests) if (x !== g && x.target === goal) head(x);
    }
    function admit(g) { const x = { ...g, phase: '', target: null, waited: false }; s.guests.push(x); head(x); }
    function touchTable(uid) {
      const g = s.guests.find(x => x.uid === uid);
      if (g?.phase !== 'walking') return;
      const i = g.target;
      if (!isVacant(i)) { head(g); return; }
      s.guests.splice(s.guests.indexOf(g), 1);
      s.seats[i] = { uid, me: g.me, orders: g.orders, spriteId: g.spriteId, isDark: g.isDark, custName: g.custName, phase: 'thinking', arrived: true, elapsed: 0,
        patienceMax: 100, patienceLeft: 100, thinkSec: g.me || Math.random() < D.GUESTS.quick ? 0 : 2 + Math.floor(Math.random() * 5) };
      for (const x of s.guests) if (x.target === i) head(x);
    }
    function escortDone(uid) {
      const g = s.guests.find(x => x.uid === uid);
      if (g?.phase !== 'escort') return;
      s.guests.splice(s.guests.indexOf(g), 1);
      const { spriteId, isDark, custName, patienceSec, patienceMax, patienceLeft } = g;
      s.queue.unshift({ uid, spriteId, isDark, custName, patienceSec, patienceMax, patienceLeft, held: true });
    }
    // One second of waiting. True when a guest has had enough and goes. The player's own patience runs down too, but they always stay until they have eaten.
    function tire(x, sec) { x.patienceLeft = Math.max(0, x.patienceLeft - 100 / Math.max(1, sec)); return !x.me && x.patienceLeft <= 0; }
    function order(x) {
      const dish = x.me ? x.orders.shift() : pickOne(menu), job = plan(dish.recipe);
      Object.assign(x, job, { phase: 'cooking', elapsed: 0, dish, methods: methodsOf(dish.recipe), dishName: dish.name, ticket: ++lastTicket, patienceLeft: 100, stove: null, cookWait: 0, cook: null, carrier: null, tasteResult: null,
        linger: !x.me && Math.random() < D.LINGER.chance(rep) });
      if (x.greeted) x.patienceSec += 3 + level * 2;
      x.eatSec = x.me ? 14 : x.linger ? D.LINGER.eat + Math.floor(Math.random() * D.LINGER.spread) : 4 + Math.floor(Math.random() * 7);
    }
    function serve(x) {
      if (x?.phase !== 'delivering' || !x.carrier) return;
      Object.assign(x, { phase: 'eating', elapsed: 0, carrier: null, tasteResult: 'love' });
      if (x.me) pop(s.seats.indexOf(x), '😋 ' + x.dishName);
    }

    // ---- One second ----
    function step() {
      const live = !warm && Date.now() - frameAt < 1500;
      assign();
      for (const w of Object.keys(idle)) idle[w]++;
      atDoor = D.DOOR.work(doorCrew().filter(w => live ? at.door?.has(w) : idle[w] >= D.DOOR.rest + D.DOOR.walk).map(() => skill));
      s.seats.forEach((x, i) => {
        if (!x) return;
        if (x.phase === 'cooking' || x.phase === 'delivering') {
          if (tire(x, x.patienceSec)) { pop(i, _t('💢 气走了'), '#eb6f7f'); say(_t`😠 ${x.custName} 等不及「${x.dishName}」，走了`); s.seats[i] = null; return; }
          if (x.phase === 'cooking') {
            // The view tells when the cook stands at the stove. After 10 s of waiting the work goes on anyway.
            const there = x.cook === BOSS ? bossReady && bossStove === stoveOf(x) : at.cook.has(i);
            if (x.cook && (!live || there || ++x.cookWait > 10)) x.elapsed++;
            if (x.elapsed >= x.cookSec) { x.phase = 'delivering'; x.elapsed = 0; x.cook = null; }
          } else if (x.carrier && ++x.elapsed >= (live ? 14 : 2)) serve(x);
          return;
        }
        x.elapsed++;
        if (x.phase === 'thinking') {
          if (x.greeter && (!live || x.welcomed)) { x.greeted = true; x.greeter = null; pop(i, _t('👋 热情招待'), '#7ef0e6'); }
          if (x.elapsed > x.thinkSec) order(x);
        } else if (x.phase === 'eating' && x.elapsed >= x.eatSec) {
          if (x.me && x.orders.length) { order(x); return; }
          s.seats[i] = null; s.dirty.push(i);
          if (!x.me) s.checkout.push({ uid: x.uid, spriteId: x.spriteId, isDark: x.isDark, custName: x.custName, dishName: x.dishName, elapsed: 0,
            pay: Math.round(x.dish.price * (x.linger ? D.LINGER.pay : 1)), patienceMax: 100, patienceLeft: 100, patienceSec: Math.max(24, x.patienceSec * 2) });
        }
      });
      assign();
      for (const i of [...s.dirty]) {
        const who = cleaners[i];
        if (!who) continue;
        const w = wiped[i] ||= { done: 0, wait: 0 };
        if (!live || (who === BOSS ? bossCleans === i : at.clean.has(i)) || ++w.wait >= 14) w.done++;
        if (w.done >= 3) { s.dirty.splice(s.dirty.indexOf(i), 1); delete wiped[i]; delete cleaners[i]; }
      }
      s.checkout = s.checkout.filter(c => !tire(c, c.patienceSec));
      const payer = s.checkout[0];
      if (payer && (live ? payer.arrived : ++payer.elapsed > 1)) {
        s.checkout.shift();
        if (!warm) s.receipts = [...s.receipts.filter(r => r.until > Date.now()), { ...payer, payText: _t`+${payer.pay} 金币`, payColor: '#72cf82', until: Date.now() + 1450 }];
        say(_t`${payer.custName} 结账「${payer.dishName}」+${payer.pay} 金币`);
      }
      s.queue = s.queue.filter(q => !D.DOOR.wait(q, atDoor.calm));
      for (const g of [...s.guests]) {
        if (!s.guests.includes(g)) continue;
        if (g.waited && g.phase !== 'escort' && tire(g, g.patienceSec)) { s.guests.splice(s.guests.indexOf(g), 1); continue; }
        g.elapsed++;
        if (g.phase === 'escort') { if (g.elapsed >= (live ? 25 : 4)) escortDone(g.uid); }
        else if (g.phase === 'walking') { if (!isVacant(g.target)) head(g); else if (g.elapsed >= g.walkSec + (live ? 12 : 0)) touchTable(g.uid); }
        else if (vacant().length) head(g);
      }
      if (isOpen) arrivals();
    }
    function arrivals() {
      const F = D.FOOTFALL;
      while (s.queue[0]?.held && vacant().length > s.guests.filter(g => g.held).length) admit(s.queue.shift());
      const free = () => vacant().length - s.guests.filter(g => g.phase !== 'escort').length;
      while (s.queue.length && free() > 0) admit({ ...s.queue.shift(), held: true });   // no passer-by can take the head's table
      if (Math.random() >= F.perHour(rep) * (1 + atDoor.lure) / 3600) return;
      if (!s.queue.length && (free() > 0 || vacant().length > s.guests.filter(g => g.held).length && Math.random() < F.rival)) admit(newGuest()); else if (s.queue.length < F.queueMax(rep, tables.length)) s.queue.push(newGuest());
    }

    // The diner has been open for a while when we walk in.
    for (let i = 0; i < WARM_SEC; i++) step();
    if (isOpen && !s.seats.some(Boolean) && !s.guests.length && !s.checkout.length) admit(newGuest());   // a quiet diner still has one guest to look at
    warm = false;

    return {
      step,
      // Our own order: we come in with our own look (look: the picture in people.png), get the next free table, and stay for everything we ordered.
      order(dish, look = 8) {
        const here = s.seats.find(x => x?.me) || s.guests.find(x => x.me);
        if (here) { here.orders.push(dish); here.spriteId = look; }
        else if (tables.length) admit({ ...newGuest(), uid: 'me' + nextUid++, me: true, held: true, spriteId: look, isDark: false, orders: [dish] });
      },
      info: () => ({ open: isOpen, inside: s.seats.filter(Boolean).length + s.guests.length + s.checkout.length, queue: s.queue.length, chefs: chefs.length, waiters: waiters.length }),
      // The part of the live view's scene that changes (see createRestaurantRenderer), and what the view reports back.
      scene: {
        get seats() { return s.seats; }, dishOf: x => x.dish?.recipe, get guests() { return s.guests; }, get queue() { return s.queue; }, get dirtyTables() { return s.dirty; }, get checkoutQueue() { return s.checkout; },
        get receipts() { return s.receipts.filter(r => r.until > Date.now()); }, popups: s.popups,
        get job() { return bossJob(); }, get station() { return stoveOf(bossJob()); }, get tasks() { return tasks(); },
        get bossDirty() { return Object.keys(cleaners).find(i => cleaners[i] === BOSS); },
        on: {
          kitchenFrame(ready, stove, _counter, cleans = -1) { frameAt = Date.now(); bossReady = ready; bossStove = stove; bossCleans = cleans; },
          staffFrame(f) { at = f; pos = f.pos; guestPos = f.guests; },
          serveDish: serve, touchTable, escortDone,
          atCounter(uid) { const c = s.checkout.find(x => x.uid === uid); if (c) c.arrived = true; }
        }
      }
    };
  }
  window.RIFT_VISIT = { open, methodsOf };
})();
