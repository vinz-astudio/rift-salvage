var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// The weekly event: a boss that cannot be beaten. The score is the damage of one run of two minutes, or until the hearts are gone; the best run
// of the week counts. Three ring games join one after the other: two are set by the week, the third is the player's choice. Two rules of the week
// make one taste useless and halve one kind of damage. Everybody has the same attack and hearts, and picks skills freely.
// The week is worked out from the date, so nobody has to start one.
// The record of the week lives in the save (state.honors.event, see honors.js); medals count how often a mark was reached.
(function (global) {
  'use strict';
  const A = global.RIFT_ADVENTURE, H = global.RIFT_HONORS, D = global.RIFT_DATA, F = global.RIFT_FUN;
  const WEEK = 604800000, DAY = 86400000, EAST = 8 * 3600000, TRIES = 3;
  const weekOf = ms => Math.floor((ms + EAST - 4 * DAY) / WEEK), dayOf = ms => Math.floor((ms + EAST) / DAY);   // Monday 00:00 UTC+8; firestore.rules counts the same
  const endOf = week => (week + 1) * WEEK + 4 * DAY - EAST, FIRST = weekOf(Date.UTC(2026, 11, 22));              // the first week is number 1
  // The ring games, each brought by the boss that plays it. foe: what the game needs (adventure.js).
  // bonus: damage on top for choosing it as the third ring, so that no choice is the only good one.
  const RINGS = [
    { id: 'armor', name: _t('铁甲'), text: _t('按中亮心才能碎甲'), foe: { plates: 3, dull: .35, soft: 1, bare: 6 }, bonus: 0 },
    { id: 'wild', name: _t('乱流'), text: _t('指针忽快忽慢'), foe: { tide: .4, flow: 1.3 }, bonus: 0 },
    { id: 'decoy', name: _t('真假'), text: _t('绿色的是假的'), foe: { twin: .65 }, bonus: .06 },
    { id: 'counter', name: _t('反击'), text: _t('目标会滑开，按空被反击'), foe: { hop: .26 }, bonus: 0 },
    { id: 'colour', name: _t('辨色'), text: _t('看颜色选按键，按错中毒'), foe: { venom: 5, bite: 1.3, gap: () => [55, 360] }, bonus: .1 }
  ].map(r => { const b = A.BOSSES.find(x => x.play === r.id); return { ...r, color: b.color, boss: b }; });
  const ringOf = id => RINGS.find(r => r.id === id);
  // The rules of the week. press, cast: what is left of the damage of keys and of skills going off.
  const IMMUNE = Object.entries(A.ELEMENTS).map(([el, e]) => ({ id: el, el, ico: e.ico, name: _t`免疫${e.name}`, text: _t`带「${e.name}」属性的技能完全无效` }));
  const DAMP = [
    { id: 'hide', ico: '🧱', name: _t('厚皮'), text: _t('按键打出的伤害减半，技能发动的不变'), press: .5, cast: 1 },
    { id: 'hush', ico: '🔇', name: _t('封技'), text: _t('技能发动的伤害减半，按键打出的不变'), press: 1, cast: .5 }
  ];
  // One run. joins: the second at which each ring joins. pace: the pointer gets faster by this share until the end; shrink: the arc loses so many
  // degrees. see: a target of random place leaves the pointer so many seconds. saves: how often a shield, a parry or a heart back helps, in all (first week only, savesOf).
  // speed: as fast as a boss at hard: hell on top of three rings and two rules was too much (Vinz). A simulated skilled player scores the same as
  // at hell's 2.55 (39,000 a week), an ordinary one a sixth more, so the marks stay. The first week was played with a slower start, and its scores stay comparable: the new speed holds from week 2 (EARLY).
  const RUN = { joins: [0, 20, 40], speed: 2.25, arc: 64, pace: .49, shrink: 24, see: .5, attack: 90, crit: .15, hearts: 3, saves: 2, rank: 2 };
  const EARLY = { speed: 1.9, pace: 1, reach: 48 }, paceOf = ev => ev.week <= FIRST ? EARLY : RUN;
  // Since week 2 there is no cap on saves (Vinz): parry, shield, `last` and heart back do what their texts say; one skill for each trigger is limit enough.
  // The first week keeps RUN.saves, so its scores stay comparable. Infinity: nothing ever counts it down to zero.
  const savesOf = ev => ev.week <= FIRST ? RUN.saves : Infinity, capped = ev => Number.isFinite(savesOf(ev));
  // late: need from week 2, so that a skilled player's best run of the week reaches the last mark (Vinz: everybody good enough should have it, places are for the contest).
  // The marks. need: damage in a week in which a skilled player with the advised kit reaches 45,000. gift: how many materials, and their tiers.
  const MARKS = [
    { id: 'rave1', need: 10000, name: _t('铜勋章'), short: _t('铜档'), gift: 10, tiers: [1, 2] }, { id: 'rave2', need: 20000, name: _t('银勋章'), short: _t('银档'), gift: 10, tiers: [2, 3] },
    { id: 'rave3', need: 40000, name: _t('金勋章和头像框'), short: _t('金档'), gift: 10, tiers: [3, 4] }, { id: 'rave4', need: 55000, late: 50000, name: _t('极限勋章和头像框'), short: _t('极限档'), gift: 0, tiers: [] }
  ];
  // Since week 2 the materials are paid when the week is over, for the best mark alone, and once more for a place among the first ten.
  // hours: gold, in hours of the diner's own best hour of the week. pieces: food of the tiers, of KINDS kinds. pick: pieces of one material of the player's choice.
  // either: pieces of a chosen VI, or one piece of VI gear for a chosen part of the body. gear: such a piece on top. crown: the frame of the champion.
  const KINDS = 20, PAY = 1000, PLACES = 10, PICKED = 4, TOP_TIER = 5;
  const BY_MARK = [{ hours: 1, pieces: 1500, tiers: [1, 2] }, { hours: 2, pieces: 3000, tiers: [2, 3] }, { hours: 4, pieces: 5000, tiers: [3, 4], pick: 200 }, { hours: 6, pieces: 8000, tiers: [3, 4], pick: 200, either: 100 }];
  const BY_PLACE = [{ to: 1, best: 300, gear: 1, crown: true }, { to: 3, either: 200 }, { to: PLACES, pick: 300 }];
  // The board of a fun week: everybody on it gets this one set, whatever the place, won or not ({ week, board: true } in honors.prizes).
  const BOARD = { pick: 300 };
  const prizeOf = p => p.board ? BOARD : p.place ? BY_PLACE.find(x => p.place <= x.to) : BY_MARK[p.mark];
  const FOOD = ['meat', 'sea', 'plant', 'season'], plain = id => !id.endsWith('__up') && !D.isVessel(id);
  // What the week can pay out: food by lot, and anything of V and VI by choice. The codex reads this too.
  const paid = id => plain(id) && (D.ITEMS[id].tier >= PICKED || FOOD.includes(D.ITEMS[id].cat) && BY_MARK.some(x => x.tiers.includes(D.ITEMS[id].tier)));
  // The choices of a prize: [name, tier, pieces] with 0 pieces for gear. An `either` is one choice with two ways.
  const choicesOf = x => [x.pick && { key: 'pick', tier: PICKED, n: x.pick }, x.best && { key: 'best', tier: TOP_TIER, n: x.best }, x.either && { key: 'either', tier: TOP_TIER, n: x.either, or: true }, x.gear && { key: 'gear', tier: TOP_TIER, n: 0 }].filter(Boolean);
  // Only what the player has seen can be picked. When there is nothing yet, one is drawn.
  const offers = (st, tier) => Object.keys(D.ITEMS).filter(id => plain(id) && D.ITEMS[id].tier === tier && st.discoveredItems.includes(id)).sort((a, b) => ORDER.indexOf(D.ITEMS[a].cat) - ORDER.indexOf(D.ITEMS[b].cat));
  const ORDER = [...FOOD, 'junk'];
  // Is this choice made? picks: { key: { item } or { side: 'gear', slot } }.
  function chosen(st, c, pick) {
    if (!c.n || pick?.side === 'gear') return (!c.n || !!c.or) && D.EQUIP_SLOTS.some(s => s.id === pick?.slot);
    const list = offers(st, c.tier);
    return list.length ? list.includes(pick?.item) : !c.or || !!pick;
  }
  // Takes the prize out of the list and says what it holds: { gold, things, gear }. Null while a choice is open.
  function fetchPrize(st, prize, picks = {}, rnd = Math.random) {
    const h = H.of(st), at = h.prizes?.indexOf(prize) ?? -1, x = at >= 0 && prizeOf(prize);
    if (!x || !choicesOf(x).every(c => chosen(st, c, picks[c.key]))) return null;
    const things = {}, gear = [], add = (id, n) => { things[id] = (things[id] || 0) + n; }, any = l => l[Math.floor(rnd() * l.length)];
    if (x.pieces) {
      const pool = Object.keys(D.ITEMS).filter(id => plain(id) && FOOD.includes(D.ITEMS[id].cat) && x.tiers.includes(D.ITEMS[id].tier));
      for (let n = 0; n < KINDS; n++) add(any(pool), x.pieces / KINDS);
    }
    for (const c of choicesOf(x)) {
      const { item, slot, side } = picks[c.key] || {};
      if (!c.n || side === 'gear') gear.push(D.rollRandomEquip(5, TOP_TIER, TOP_TIER, slot));
      else add(item || any(Object.keys(D.ITEMS).filter(id => plain(id) && D.ITEMS[id].tier === c.tier)), c.n);
    }
    h.prizes.splice(at, 1);
    return { gold: x.hours ? Math.round(x.hours * Math.max(PAY, prize.pay || 0)) : 0, things, gear };
  }
  // What that player reaches in each of the 40 weeks, in thousands, from the simulator. Rings and rules come round again after 40 weeks.
  // Changing RUN, RINGS, DAMP, SLOW or any damage number: work these out again.
  const REACH = [45, 38, 41, 36, 37, 42, 39, 34, 42, 36, 46, 36, 39, 39, 35, 39, 45, 37, 42, 34, 43, 38, 37, 38, 39, 43, 43, 33, 42, 36, 42, 38, 41, 39, 36, 37, 44, 38, 39, 36];
  const goalsOf = n => MARKS.map(g => ({ ...g, need: Math.round((n && g.late || g.need) * (n ? REACH[n % 40] : EARLY.reach) / 45 / 500) * 500 }));

  // icon: the undying form of the boss, art/bosses-event.webp, in the order of BOSSES.
  // The first ring belongs to the boss of the week. 20 weeks bring every pair in both orders, and the rules turn at another beat.
  function eventOf(week) {
    const n = Math.max(0, week - FIRST), first = n % 5, second = (first + 1 + Math.floor(n / 5) % 4) % 5, rings = [RINGS[first], RINGS[second]], { boss } = rings[0];
    const ev = { week, no: week - FIRST + 1, end: endOf(week), boss, icon: ['undying', first], rings, picks: RINGS.filter(r => !rings.includes(r)), immune: IMMUNE[n % 4], damp: DAMP[(n + Math.floor(n / 4)) % 2], title: _t`不死的${boss.name}` };
    ev.goals = goalsOf(n).map(g => n ? { ...g, gift: 0 } : g);
    return ev;
  }
  // The fun week (fun.js) has no rings, rules or marks, only its boss. eventOf stays as it was for every week, so the weeks around a fun week keep the turn they would
  // have had (n counts every week, fun or not). viewOf is the event as the pages see it: the fun one in a fun week.
  // boss: what the pages read of an ordinary boss; fun: the boss itself. The picture is a cell of art/fun-bosses.webp.
  function funOf(week) {
    const fun = F.bossOf(week);
    return { week, no: week - FIRST + 1, end: endOf(week), fun, boss: { key: 'fun', name: fun.name, cat: 'junk' }, icon: fun.icon, rings: [], picks: [], goals: [], title: fun.name };
  }
  const viewOf = week => F.isFun(week) ? funOf(week) : eventOf(week);
  // The time left in words.
  const leftText = ev => { const hours = Math.max(1, Math.ceil((ev.end - Date.now()) / 3600000)); return hours > 48 ? _t`还剩 ${Math.floor(hours / 24)} 天` : _t`还剩 ${hours} 小时`; };

  // ---- What the player brings: four slots, each skill and each trigger once. Kept in the save (honors.kit, honors.ring).
  // Every skill may be brought with every trigger: a miss never does damage (adventure.js, press), so hammering cannot beat aimed play.
  const useless = (ev, id) => A.SKILLS[id].el === ev.immune.el;
  const ADVICE = ['dark_dish', 'freezer', 'fry_drum', 'microwave', 'quantum', 'kiln'], WHEN = ['crit2', 'combo5', 'side4', 'sharp3'];
  const advise = ev => ADVICE.filter(id => !useless(ev, id)).slice(0, 4).map((id, i) => ({ on: WHEN[i], id }));
  const kitOf = (st, ev) => H.of(st).kit?.length === 4 ? H.of(st).kit : advise(ev);
  const thirdOf = (st, ev) => ev.picks.find(r => r.id === H.of(st).ring) || ev.picks[0];
  // Taking what another slot has swaps the two.
  const swapped = (from, slot, key, value) => {
    const kit = from.map(k => ({ ...k })), other = kit.findIndex((k, i) => i !== slot && k[key] === value);
    if (other >= 0) kit[other][key] = kit[slot][key];
    kit[slot][key] = value; return kit;
  };
  function put(st, ev, slot, key, value) { H.of(st).kit = swapped(kitOf(st, ev), slot, key, value); }

  // The foe and the fighter of one run, for the ring in app.js.
  function setUp(ev, third, kit) {
    const all = [...ev.rings, third], tag = r => ({ name: r.name, color: r.color });
    const rules = [{ name: ev.immune.ico + ' ' + ev.immune.name, color: '#8fdcff' }, { name: ev.damp.ico + ' ' + ev.damp.name, color: '#c3cfdb' }];
    const boss = { ...ev.boss, icon: ev.icon, grades: null, tide: 0, hp: undefined, color: ev.boss.color, speed: paceOf(ev).speed, arc: RUN.arc, step: 0, accel: 0, pace: 1, shrink: 0, see: RUN.see, endless: true, games: [], tags: [],
      gap: () => [92, 162], turns: (phase, hits) => hits % 3 === 0 || Math.random() < .4, tip: all.map(r => r.name).join('<br>'), goals: ev.goals };
    const b = A.battle(1e9, kit.map(k => ({ on: k.on, ids: [{ id: k.id, rank: RUN.rank }] })), {}, {});
    b.bonus = RUN.attack - A.ATTACK.base; b.stats.crit = RUN.crit; b.maxLives = b.lives = RUN.hearts; b.guard = 0;
    b.total = b.skill = 0; b.split = [0, 0, 0]; b.saves = savesOf(ev); b.phase = 1;
    let casting = 0; const { hurt, cast, taste, heal, press } = b;
    b.hurt = n => { const was = b.dealt; hurt(n * (casting ? ev.damp.cast : ev.damp.press) * (1 + third.bonus)); const n2 = b.dealt - was; b.total += n2; b.split[b.phase - 1] += n2; if (casting) b.skill += n2; };
    b.cast = (id, ...p) => { if (useless(ev, id)) return; casting++; cast(id, ...p); casting--; };
    b.taste = (el, p) => { if (el !== ev.immune.el) taste(el, p); };       // a dark dish may come out with any taste
    b.heal = n => { while (n-- > 0 && b.saves > 0 && b.lives < b.maxLives) { b.saves--; heal(1); } };
    b.press = (...p) => {
      const free = b.free;                                                     // the wrong colour poisons and takes no save
      if (!b.saves && !free) b.guard = b.parry = b.last = 0;
      const r = press(...p);
      b.free = false;
      if (r.saved && !free) b.saves = Math.max(0, b.saves - 1);
      if (!b.saves) b.guard = b.parry = b.last = 0;
      return r;
    };
    // Called with every frame. True when a ring has joined.
    boss.grow = seconds => {
      const share = Math.min(1, seconds / A.BOSS_LIMIT), n = RUN.joins.filter(at => seconds >= at).length;
      boss.pace = 1 + share * paceOf(ev).pace; boss.shrink = share * RUN.shrink;
      b.hp = Math.ceil(b.max * Math.max(.01, 1 - share));                      // skills that ask for the foe's life go by the time left
      if (n === boss.games.length) return false;
      for (const r of all.slice(boss.games.length, n)) { Object.assign(boss, r.foe); boss.games.push(r.id); if (r.id === 'armor') b.plates = r.foe.plates; }
      b.phase = n; boss.tags = [...all.slice(0, n).map(tag), ...rules]; boss.joined = all[n - 1];
      return true;
    };
    boss.grow(0);
    return { boss, battle: b, rings: all };
  }

  // ---- The record of this week. A new week settles the old one: marks reached but not claimed are given, nothing is lost.
  // Until v13.45 best was a time in seconds (scale missing): those marks are given the same way, and the week starts again with damage.
  const SCALE = 2, OLD = { rave1: 120, rave2: 88, rave3: 75 };
  // The record of the fun week lives apart from the damage of the ordinary event (honors.fun). It follows the weeks like the ordinary one, so that a clock set back changes nothing.
  // A new week settles the old: no marks and no places, only the board is asked once (engrave) for the champion. paid and won stay for good.
  const funRec = h => h.fun || (h.fun = F.normalize(null));
  function endFunWeek(h, week) {
    const f = funRec(h);
    if (f.week >= week) return f;
    if (f.week && f.best && F.isFun(f.week)) h.past = { week: f.week, asked: !f.sent, low: true };
    Object.assign(f, { week, plays: 0, best: 0, sent: 0 });
    return f;
  }
  // The record that holds the score of this week: the fun one in a fun week, else the ordinary one. Both have week, best and sent.
  function mineOf(st, now = Date.now()) {
    const e = record(st, now);
    return F.isFun(weekOf(now)) ? funRec(H.of(st)) : e;
  }
  function record(st, now = Date.now()) {
    const h = H.of(st), week = weekOf(now), e = h.event, seconds = e.scale !== SCALE;
    endFunWeek(h, week);
    if (e.week > week && !seconds) return e;                 // a clock set back changes nothing
    if (e.week !== week || seconds) {
      const old = { ...e };
      const given = !old.week || F.isFun(old.week) ? [] : seconds ? Object.keys(OLD).filter(id => old.best > 0 && old.best <= OLD[id] && !old.got.includes(id))
        : eventOf(old.week).goals.filter(g => reached(old, g) && !old.got.includes(g.id)).map(g => g.id);
      for (const id of given) grant(h, id, !seconds && old.week <= FIRST);
      if (old.week && old.best && !seconds && !F.isFun(old.week)) {      // damage that an older version wrote in a fun week is dropped
        const mark = eventOf(old.week).goals.filter(g => reached(old, g)).length - 1;
        h.past = { week: old.week, asked: !old.sent, low: mark < 0 };
        if (old.week > FIRST && mark >= 0) (h.prizes ||= []).push({ week: old.week, mark, pay: old.pay || 0 });
      }
      Object.assign(e, { week: Math.max(week, old.week), scale: SCALE, best: 0, sent: 0, pay: 0, got: [] }, old.week === week ? {} : { day: 0, used: 0 });
      if (given.length) h.given = [...new Set([...(h.given || []), ...given])];
    }
    return e;
  }
  const reached = (e, g) => e.best > 0 && e.best >= g.need;
  // The marks reached this week, for the event card on the exploring page. Only looks: a new week is settled by record().
  const met = st => { const e = H.of(st).event; return e.week === weekOf(Date.now()) && e.scale === SCALE ? viewOf(e.week).goals.filter(g => reached(e, g)).map(g => g.id) : []; };
  // owed: marks whose materials are still to be handed over (hand, below).
  function grant(h, id, gift = true) {
    h.times[id] = (h.times[id] || 0) + 1;
    if (gift && MARKS.find(g => g.id === id).gift) h.owed = [...(h.owed || []), id];
    if (!h.got[id]) { h.got[id] = Date.now(); if (h.show.length < H.SHOWN) h.show.push(id); if (H.frames.some(m => m.id === id) && !h.frame) h.frame = id; }
  }
  // The materials for the marks just given: of the kind of this week's boss. Never gear.
  function giftsOf(h, cat, rnd = Math.random) {
    const out = {};
    for (const id of h.owed || []) {
      const g = MARKS.find(x => x.id === id), of = Object.keys(D.ITEMS).filter(i => g.tiers.includes(D.ITEMS[i].tier)), fit = of.filter(i => D.ITEMS[i].cat === cat), pool = fit.length ? fit : of;
      for (let n = 0; n < g.gift; n++) { const i = pool[Math.floor(rnd() * pool.length)]; out[i] = (out[i] || 0) + 1; }
    }
    h.owed = [];
    return out;
  }
  const left = (st, now = Date.now()) => { const e = record(st, now); return e.day === dayOf(now) ? Math.max(0, TRIES - e.used) : TRIES; };
  // A try counts from its start, so leaving in the middle of a bad one does not bring it back.
  function begin(st, now = Date.now()) {
    if (!left(st, now)) return false;
    const e = record(st, now), day = dayOf(now); if (e.day !== day) { e.day = day; e.used = 0; }
    e.used++; return true;
  }
  function finish(st, week, damage) {
    const e = record(st), n = Math.floor(damage);
    if (F.isFun(week) || e.week !== week || !(n > e.best)) return false;      // a fun week has no damage
    e.best = n; return true;
  }
  // Letters for a run. The four marks of the week are A, S, SS and SSS; half of the first is B.
  const GRADES = ['A', 'S', 'SS', 'SSS'];
  const gradeOf = (ev, damage) => { const n = ev.goals.filter(g => damage >= g.need).length; return n ? GRADES[n - 1] : damage * 2 >= ev.goals[0].need ? 'B' : 'C'; };
  const PRAISE = { SSS: _t('打不死的首领，被你打怕了！'), SS: _t('三环同转也稳得住，高手！'), S: _t('打得漂亮，再稳一点就能冲金。'), A: _t('有模有样，已经上手了。'), B: _t('找到节奏了，再撑久一点。'), C: _t('热身完成，先把第一环打稳。') };
  // The one piece of advice that helps most after this run. end: 'full', 'down' or 'left'.
  function tipOf(ev, kit, third, b, end) {
    const share = b.total ? b.skill / b.total : 0, all = [...ev.rings, third], best = ev.picks.reduce((x, y) => y.bonus > x.bonus ? y : x);
    if (kit.some(k => useless(ev, k.id))) return _t`带了本周无效的技能（${ev.immune.name}），换掉它伤害会高很多。`;
    if (end === 'left') return _t('提前退出了。心没掉光就多撑一会儿，后面的伤害更高。');
    if (end === 'down') return _t`倒在第 ${b.phase} 环「${all[b.phase - 1].name}」：${all[b.phase - 1].text}。先用练习熟悉它。`;
    if (ev.damp.press < 1 && share < .5) return _t('这周按键伤害减半，多带伤害技能会更高。');
    if (ev.damp.cast < 1 && share > .5) return _t('这周技能伤害减半，多靠连击和暴击会更高。');
    if (b.misses > 4) return _t`失误了 ${b.misses} 次，每次都会断连击。宁可慢一拍，也别按空。`;
    if (best.bonus > third.bonus) return _t`打得很稳！第三环改选「${best.name}」，伤害还能 +${Math.round(best.bonus * 100)}%。`;
    return _t('打得很稳！想再高，试试威力更大的触发条件。');
  }
  const waiting = st => { const e = record(st); return viewOf(e.week).goals.filter(g => reached(e, g) && !e.got.includes(g.id)).map(g => g.id); };
  function claim(st, id) {
    if (!waiting(st).includes(id)) return false;
    const h = H.of(st); h.event.got.push(id); grant(h, id, h.event.week <= FIRST); return true;
  }

  // ---- A finished run of the fun week. r: { end: 'won' | 'full', hits, last (ms of the last hit), presses }. A run that was quit never gets here.
  // It counts when it was won or ran the full time, with at least F.PRESSES presses. boss.plays counted runs give the top prize once: `paid` is the week it was given,
  // so it is never given twice, not after claiming, a reload or a clock set back. pay: the gold of the diner's best hour (G.hourGold), as the ordinary event keeps it.
  // Returns what happened: { counted, paid, best, first, plays }.
  function funDone(st, r, now = Date.now(), pay = 0) {
    const h = H.of(st), week = weekOf(now), out = { counted: false, paid: false, best: false, first: false, plays: 0 };
    record(st, now);
    const f = funRec(h), boss = F.bossOf(week);
    out.plays = f.plays;
    if (!boss || f.week !== week || (r.end !== 'won' && r.end !== 'full')) return out;       // another week, a clock set back, a run that was quit
    const hits = Math.max(0, Math.min(boss.need, Math.floor(r.hits) || 0)), score = hits ? F.score(hits, Math.min(boss.limit * 1000, Math.max(0, r.last || 0))) : 0;
    if (score > f.best) { f.best = score; out.best = true; }
    if (r.end === 'won' && hits >= boss.need && !f.won[boss.id]) {
      f.won[boss.id] = now; out.first = true; if (!f.say) f.say = boss.id;      // the first excuse is put on by itself
      // The decoration of the boss, once: it is tied to this first win, so a second win, a reload or a copy from the cloud gives no second one.
      if (boss.gift) { out.gift = boss.gift; if (st.walls) { st.walls.inv = st.walls.inv || {}; st.walls.inv[boss.gift] = (st.walls.inv[boss.gift] || 0) + 1; } }
    }
    if ((r.presses || 0) >= F.PRESSES) {
      f.plays = Math.min(9999, f.plays + 1); out.counted = true;
      if (f.plays >= boss.plays && f.paid < week) { (h.prizes ||= []).push({ week, mark: 3, pay: Math.max(0, Math.round(pay) || 0) }); f.paid = week; out.paid = true; }
    }
    out.plays = f.plays;
    return out;
  }
  // The counted runs of this week, for the card on the exploring page. It only looks: a new week is settled by record().
  const funPlays = st => { const f = H.of(st).fun; return f && f.week === weekOf(Date.now()) ? f.plays : 0; };
  // The fight of the fun week: the boss with its own pointer, and a battle that nothing is read from but its clock and the counts of its hits.
  function setUpFun(fun, rnd = Math.random) {
    const boss = F.foe(fun, rnd), b = A.battle(1e9, [], {}, {});
    b.total = 0; b.phase = 1; b.guard = 0; b.funHits = b.funLast = b.funPresses = 0;
    return { boss, battle: b };
  }

  // ---- The page. ctx comes from social.js; list draws the lines (boards.js).
  function create({ G, user, friends, api, boards, mail, open, close, signIn }) {
    const FRESH = 300000, el = id => document.getElementById(id), num = n => Math.floor(n).toLocaleString('en-US');
    let all = false, lists = {}, failed = false, turn = 0, last = null, playing = false, sending = null, prize = null, picks = {}, choice = 0, slot = -1, part = 'id', popped = false, back = 0, handed = [];
    const now = () => viewOf(record(G.state).week);
    async function send() {
      const st = G.state, e = mineOf(st);
      if (boards.hidden()) { e.sent = 0; return; }
      if (sending || !user() || !api() || !G.synced || !e.best || e.sent === e.best) return sending;
      const { week, best } = e;
      sending = api().eventPut(week, { ...D.DINER_NAME.seal(boards.me()), score: best }).then(() => { if (e.week === week) { e.sent = best; lists = {}; G.save(); } }).catch(() => null).finally(() => { sending = null; });
      return sending;
    }
    // Last week's first ten get a prize, the first three also a line engraved. Asked once, after the week is over.
    async function engrave() {
      const h = H.of(G.state), p = h.past;
      if (!p || p.asked || !user() || !api() || !G.synced || boards.hidden()) return;
      p.asked = true;
      if (F.isFun(p.week)) return champion(p);
      try {
        const out = await boards.banned(), uid = user().uid, top = B().order((await api().eventTop(p.week, B().TOP)).map(d => B().read(d, 0)).filter(r => r && !out.has(r.uid)), 'score').slice(0, PLACES), place = top.findIndex(r => r.uid === uid) + 1;
        // A place counts from the bronze mark on, so a week with few players gives nothing away.
        const pays = place && p.week > FIRST && !p.low, cut = place > 0 && place <= 3;
        if (cut) h.engraved = [...(h.engraved || []), { week: p.week, place }].slice(-30);
        if (pays) { (h.prizes ||= []).push({ week: p.week, place }); if (prizeOf({ place }).crown) H.crown(G.state); }
        if (cut || pays) mail(_t`第 ${p.week - FIRST + 1} 周首领狂想第 ${place} 名`, (cut ? _t('名次已经刻在你的勋章上，在「成就」里可以看到。') : '') + (pays ? _t('奖励在「本周活动」里领取。') : ''));
        G.save();
      } catch { p.asked = false; }
    }
    const B = () => global.RIFT_BOARDS;
    // The board of a fun week (a hit at least, the first B().TOP lines). The fun week gives no marks. Everybody on the board gets the one prize BOARD, once for the week;
    // places 1 to 3 are engraved like ordinary ones (F.isFun tells them apart); only the first place with a win (all hits) gets the frame of the champion. One mail for all of it.
    async function champion(p) {
      try {
        const h = H.of(G.state), out = await boards.banned(), boss = F.bossOf(p.week), uid = user().uid;
        const top = B().order((await api().eventTop(p.week, B().TOP)).map(d => B().read(d, 0)).filter(r => r && !out.has(r.uid) && F.readScore(r.score, boss)), 'score').slice(0, B().TOP), place = top.findIndex(r => r.uid === uid) + 1;
        if (place) {
          const crown = place === 1 && F.readScore(top[0].score, boss).hits >= boss.need, cut = place <= 3;
          if (cut) h.engraved = [...(h.engraved || []), { week: p.week, place }].slice(-30);
          if (!(h.prizes || []).some(x => x.board && x.week === p.week)) (h.prizes ||= []).push({ week: p.week, board: true });
          if (crown) H.crown(G.state);
          mail(_t`第 ${p.week - FIRST + 1} 周娱乐周第 ${place} 名`, (crown ? _t('你是本周最慢打中最后一下的人，冠军头像框已经戴上，可以戴一周。') : '') + (cut ? _t('名次已经刻在你的勋章上，在「成就」里可以看到。') : '') + _t('奖励在「本周活动」里领取。'));
        }
        G.save();
      } catch { p.asked = false; }
    }
    function tell() {
      const h = H.of(G.state), e = h.event, pay = Math.round(G.hourGold?.() || 0); if (e.week && pay > (e.pay || 0)) e.pay = pay;
      if (!h.given?.length) return;
      const got = hand();
      mail(_t('活动勋章已经发给你'), h.given.map(id => H.MARKS.find(m => m.id === id).name).join(_t('、')) + (got ? _t`。素材已放进仓库：${got}` : '')); h.given = []; G.save();
    }
    // Hands over the materials that are owed and says what they were.
    function hand() {
      const things = giftsOf(H.of(G.state), now().boss.cat), list = Object.entries(things); handed = list;
      if (list.length) G.gift(things);
      return list.map(([id, n]) => D.ITEMS[id].name + ' ×' + n).join(_t('、'));
    }
    async function fetchList(name, ev) {
      if (lists[name] && lists[name].week === ev.week && Date.now() - lists[name].when <= FRESH) return;
      const out = await boards.banned(), docs = name === 'all' ? await api().eventTop(ev.week, B().TOP) : await api().eventOf(ev.week, [user().uid, ...friends().map(f => f.uid)].slice(0, 90));
      lists[name] = { week: ev.week, when: Date.now(), rows: docs.map(d => B().read(d, 0)).filter(r => r && !out.has(r.uid) && (!ev.fun || F.readScore(r.score, ev.fun))) };      // in a fun week, lines of damage from an older version are dropped
    }
    async function load() {
      const my = ++turn, ev = now(), name = all ? 'all' : 'friends';
      try {
        await send(); await fetchList(name, ev);
        failed = false;
      } catch { failed = true; }
      if (my === turn) draw();
    }
    function rows(name = all ? 'all' : 'friends') {
      const st = G.state, e = mineOf(st), uid = user().uid, list = lists[name].rows, old = list.find(r => r.uid === uid), rest = list.filter(r => r.uid !== uid);
      if (boards.hidden() || !e.best) return B().order(rest, 'score');
      return B().order([...rest, { ...boards.me(), score: e.best, at: { score: old?.score === e.best ? old.at.score : 0 } }], 'score');
    }
    // The two rules of the week, on the page of the event and above the kit.
    const limits = ev => `<div class="event-rules">${[ev.immune, ev.damp].map(r => `<div><b>${r.ico} ${r.name}</b><small>${r.text}</small></div>`).join('')}</div>`;
    // The kit: the rules of the week, four slots as tabs on top, under them the open slot as "trigger, then skill". A tap on either half shows the list it is picked from.
    // What another slot has is swapped with it.
    function drawPick(ev) {
      const st = G.state, kit = kitOf(st, ev), mine = kit[slot], SK = A.SKILLS, TR = A.TRIGGERS, power = 1 + A.TREE_RULES.rankStep * (RUN.rank - 1), might = RUN.attack / A.ATTACK.base;
      const pic = (id, sign) => `<span class="event-pic">${D.kitPic(id) || sign}</span>`, times = t => '×' + t.power;
      const swap = (key, id) => { const i = kit.findIndex(k => k[key] === id); return i < 0 || i === slot ? '' : `<em>${_t`和第 ${i + 1} 格互换`}</em>`; };
      const tab = (k, i) => `<button class="kit-tab ${useless(ev, k.id) ? 'dead' : ''}" data-eslot="${i}" aria-pressed="${i === slot}" aria-label="${_t`第 ${i + 1} 格`} · ${TR[k.on].name} · ${SK[k.id].name}"><i>${i + 1}</i>${pic(k.id, SK[k.id].ico)}<small>${TR[k.on].tag}</small></button>`;
      const half = (key, art, top, name, note) => `<button class="kit-half" data-epart="${key}" aria-pressed="${part === key}">${art}<span><small>${top}</small><b>${name}</b>${note}</span></button>`;
      el('socialTitle').textContent = _t('⚔️ 出战技能');
      el('socialFoot').innerHTML = '';
      el('socialTabs').innerHTML = `<div class="kit-top"><div class="kit-limits"><small>${_t('本周限制')}</small>${limits(ev)}</div><div class="kit-tabs">${kit.map(tab).join('')}</div>
        <div class="kit-now ${popped ? 'pop' : ''}" style="--at:${slot}">${half('on', pic('t_' + mine.on, '⏱️'), _t('触发条件'), TR[mine.on].name, '')}<i class="kit-arrow" aria-hidden="true"></i>${half('id', pic(mine.id, SK[mine.id].ico), _t('发动技能'), SK[mine.id].name, useless(ev, mine.id) ? `<small class="bad">${_t('本周无效')}</small>` : '')}</div></div>`;
      popped = false;
      const when = () => `<div class="event-when">${Object.entries(TR).map(([id, t]) => { return `<button data-eon="${id}" aria-pressed="${id === mine.on}">${pic('t_' + id, '⏱️')}<span><b>${t.name}</b><small>${_t`技能威力 ${times(t)}`}</small>${swap('on', id)}</span></button>`; }).join('')}</div>`;
      const skills = () => `<div class="event-skills">${Object.entries(SK).sort(([a], [b]) => useless(ev, a) - useless(ev, b)).map(([id, k]) => {
        const dead = useless(ev, id), taste = typeof k.el === 'string' ? A.ELEMENTS[k.el] : null;
        return `<button class="event-skill ${dead ? 'dead' : ''}" data-eskill="${id}" aria-pressed="${id === mine.id}">${pic(id, k.ico)}<span><b>${k.name}${taste ? ` <i>${taste.ico}</i>` : ''}</b><small>${dead ? _t`本周${ev.immune.name}，带了没有用` : k.text(power * TR[mine.on].power, might, power)}</small>${swap('id', id)}</span></button>`;
      }).join('')}</div>`;
      el('socialBody').innerHTML = part === 'on' ? when() : skills();
      const all = (sel, f) => document.querySelectorAll(sel).forEach(b => { b.onclick = () => { G.cue('tap'); f(b.dataset); }; }), top = () => { draw(); el('socialBody').scrollTop = 0; };
      all('#socialTabs [data-eslot]', d => { slot = +d.eslot; top(); }); all('[data-epart]', d => { part = d.epart; top(); });
      const pick = (key, id) => { popped = mine[key] !== id; put(st, ev, slot, key, id); G.touch(); G.save(); const at = el('socialBody').scrollTop; draw(); el('socialBody').scrollTop = at; };
      all('[data-eon]', d => pick('on', d.eon)); all('[data-eskill]', d => pick('id', d.eskill));
    }
    // ---- The prizes of finished weeks
    const prizeName = p => _t`第 ${p.week - FIRST + 1} 周` + ' · ' + (p.board ? _t('娱乐周上榜') : p.place ? _t`第 ${p.place} 名` : F.isFun(p.week) ? _t('娱乐周') : eventOf(p.week).goals[p.mark].short);
    const tierWord = t => D.rarity(t), chip = (pic, text) => `<span class="prize-chip"><i>${pic}</i><span>${text}</span></span>`;
    // What a prize holds, as chips. hours: in words where the sum is not known yet.
    function chipsOf(x, gold = '') {
      const vi = tierWord(TOP_TIER);
      return [x.hours && chip('<span class="coin"></span>', gold || _t`${x.hours} 小时收入`), x.pieces && chip('🥬', _t`食材 ×${num(x.pieces)}`), x.pick && chip('🎯', _t`自选 ${tierWord(PICKED)} ×${x.pick}`),
        x.best && chip('🎯', _t`自选 ${vi} ×${x.best}`), x.either && chip('🎯', _t`自选 ${vi} ×${x.either}，或 ${vi} 装备 ×1`), x.gear && chip('🛡️', _t`${vi} 装备 ×1`), x.crown && chip(H.frameIcon('champ', 22), _t('冠军头像框一周'))].filter(Boolean).join('');
    }
    const goldOf = p => p.mark >= 0 ? D.money(Math.round(prizeOf(p).hours * Math.max(PAY, p.pay || 0))) : '';
    const prizeBox = () => (H.of(G.state).prizes || []).map((p, i) => `<div class="event-prize"><div><b>🎁 ${prizeName(p)}</b><div class="prize-chips">${chipsOf(prizeOf(p), goldOf(p))}</div></div><button class="pill-btn ok" data-eprize="${i}">${choicesOf(prizeOf(p)).length ? _t('去挑选') : _t('领取')}</button></div>`).join('');
    const prizeTable = ev => `<div class="social-sub event-sub"><span>${_t('每周结算奖励')}</span></div><div class="prize-table">${ev.goals.map((g, i) => `<div><b>${H.medal(g.id, 24)}${g.short}</b><div class="prize-chips">${chipsOf(BY_MARK[i])}</div></div>`).join('')}${
      BY_PLACE.map((x, i) => { const from = i ? BY_PLACE[i - 1].to + 1 : 1; return `<div><b>${from === x.to ? _t`第 ${from} 名` : _t`第 ${from}–${x.to} 名`}</b><div class="prize-chips">${chipsOf(x)}</div></div>`; }).join('')}<small>${_t('周一发放。档位只发最高的一档，名次另外发，要达到铜档。')}</small></div>`;
    function openPrize(p) {
      const list = choicesOf(prizeOf(p));
      if (!list.length) return takePrize(p);
      prize = p; picks = {}; choice = 0; back = el('socialBody').scrollTop; draw(); el('socialBody').scrollTop = 0;
    }
    function takePrize(p) {
      const got = fetchPrize(G.state, p, picks); if (!got) return;
      G.state.gold += got.gold; G.gift(got.things);
      const packed = got.gear.map(eq => G.giveGear(eq)).filter(Boolean), names = Object.entries(got.things).sort((a, b) => D.ITEMS[b[0]].tier - D.ITEMS[a[0]].tier).map(([id, n]) => D.ITEMS[id].name + ' ×' + n);
      last = `<b>${prizeName(p)}</b><br>` + [got.gold && _t`金币 +${D.money(got.gold)}`, ...got.gear.map(eq => `${tierWord(eq.tier)} ${eq.name}`), names.join(_t('、')), ...packed].filter(Boolean).join('<br>');
      prize = null; picks = {}; G.cue('loot'); G.toast(_t('奖励已经领取')); G.touch(); G.save(); G.hud?.(); draw(); el('socialBody').scrollTop = 0;
    }
    // One key for each choice on top, with what is picked; below it, everything that can be picked there.
    function drawPrize() {
      const st = G.state, x = prizeOf(prize), list = choicesOf(x), c = list[choice], mine = picks[c.key] || {}, gearSide = !c.n || c.or && mine.side === 'gear', open = list.some(k => !chosen(st, k, picks[k.key]));
      const slotOf = id => D.EQUIP_SLOTS.find(s => s.id === id), what = k => k.n ? _t`${tierWord(k.tier)} ×${k.n}` : _t`${tierWord(k.tier)} 装备`;
      const key = (k, i) => { const p = picks[k.key] || {}; return `<button data-echoice="${i}" aria-pressed="${i === choice}"><span class="prize-pic">${p.item ? G.itemIco(D.ITEMS[p.item]) : p.slot ? slotOf(p.slot).ico : '➕'}</span><span><small>${k.or && p.slot ? _t`${tierWord(k.tier)} 装备` : what(k)}</small><b>${p.item ? D.ITEMS[p.item].name : p.slot ? slotOf(p.slot).name : _t('请选择')}</b></span></button>`; };
      el('socialTitle').textContent = _t('🎁 挑选奖励');
      el('socialFoot').innerHTML = '';                                    // the fight keys belong to the event page, not to the picker
      el('socialTabs').innerHTML = `<div class="prize-top"><b>${prizeName(prize)}</b><div class="prize-chips">${chipsOf({ hours: x.hours, pieces: x.pieces, crown: x.crown }, goldOf(prize))}</div><div class="prize-keys">${list.map(key).join('')}</div><button class="craft-btn" id="prizeTake" ${open ? 'disabled' : ''}>${open ? _t('先选好再领取') : _t('领取')}</button></div>`;
      const tile = (attr, id, pic, name, on) => `<button class="prize-tile" ${attr}="${id}" aria-pressed="${on}"><span class="prize-pic">${pic}</span><small>${name}</small></button>`;
      const items = offers(st, c.tier), side = c.or ? `<div class="subtabs">${[['', _t`${tierWord(c.tier)} 素材 ×${c.n}`], ['gear', _t`${tierWord(c.tier)} 装备 ×1`]].map(([v, name]) => `<button class="subtab-btn ${gearSide === !!v ? 'active' : ''}" data-eside="${v}" aria-pressed="${gearSide === !!v}">${name}</button>`).join('')}</div>` : '';
      el('socialBody').innerHTML = side + (gearSide ? `<div class="social-note">${_t('选一个部位，属性随机。')}</div><div class="prize-grid">${D.EQUIP_SLOTS.map(s => tile('data-eslotpick', s.id, s.ico, s.name, mine.slot === s.id)).join('')}</div>`
        : items.length ? `<div class="prize-grid">${items.map(id => tile('data-eitem', id, G.itemIco(D.ITEMS[id]), D.ITEMS[id].name, mine.item === id)).join('')}</div>` : `<div class="social-empty">${_t('这一级的素材你还没见过，会随机给一种。')}</div>`);
      const all = (sel, f) => document.querySelectorAll(sel).forEach(b => { b.onclick = () => { G.cue('tap'); const at = el('socialBody').scrollTop; f(b.dataset); draw(); el('socialBody').scrollTop = at; }; });
      const set = (v, keep) => { picks[c.key] = v; const next = list.findIndex(k => !chosen(st, k, picks[k.key])); if (!keep && next >= 0 && next !== choice) choice = next; };
      all('[data-echoice]', d => { choice = +d.echoice; }); all('[data-eitem]', d => set({ item: d.eitem })); all('[data-eslotpick]', d => set({ slot: d.eslotpick, side: 'gear' })); all('[data-eside]', d => set({ side: d.eside || 'item' }, true));
      el('prizeTake').onclick = () => takePrize(prize);
    }
    function draw() {
      if (el('socialTabs').dataset?.page !== 'event') return;
      if (prize && !H.of(G.state).prizes?.includes(prize)) prize = null;
      if (prize) return drawPrize();
      const st = G.state, ev = now(), SK = A.SKILLS, { TRIGGERS } = A;
      if (ev.fun) { slot = -1; return drawFun(ev); }
      if (slot >= 0) return drawPick(ev);
      el('socialTitle').textContent = _t('🌀 本周活动'); el('socialTabs').innerHTML = '';
      const e = record(st), n = left(st), wait = waiting(st), third = thirdOf(st, ev), kit = kitOf(st, ev);
      // The keys stay at the foot of the window, wherever the page above them is scrolled to.
      const dead = kit.filter(k => useless(ev, k.id)).length;
      el('socialFoot').innerHTML = `<div class="event-keys"><div><button id="eventGo" ${n ? '' : 'disabled'}><b>${_t('挑战')}</b><small>${n ? _t`今天还有 ${n} 次` : _t('今天用完了')}</small></button></div><div><button id="eventTry"><b>${_t('练习')}</b><small>${_t('不限次数')}</small></button></div><div><button id="eventKit"><b>${_t('出战技能')}</b><small class="${dead ? 'bad' : ''}">${dead ? _t`${dead} 个无效` : _t('看限制')}</small></button></div></div>`;
      // The poster: the boss and what it is about.
      const poster = `<div class="event-card" data-boss="${ev.boss.key}"><i class="event-art" aria-hidden="true">${G.icon(ev.icon)}</i>
        <div class="event-top"><span>${_t`首领狂想 · 第 ${ev.no} 周`}</span></div>
        <div class="event-name"><b>${ev.boss.name}</b><span>${_t('打不死，比总伤害')}</span><span class="event-time">⏳ ${leftText(ev)}</span></div><p>${_t('2 分钟内尽量多打。撑得越久，战环叠得越多。')}</p></div>`;
      const rules = `<div class="social-sub event-sub"><span>${_t('本周限制')}</span></div>${limits(ev)}`;
      // The three rings in the order they join. The third is chosen from the three that are left.
      const ring = (r, i) => `<div class="event-ring" style="--rc:${r.color}"><small>${i ? _t`第 ${RUN.joins[i]} 秒` : _t('开场')}</small><b>${r.name}</b><small>${r.text}</small></div>`;
      const pick = r => `<button class="event-ring" style="--rc:${r.color}" data-ering="${r.id}" aria-pressed="${r === third}"><b>${r.name}</b><small>${r.text}</small>${r.bonus ? `<em>${_t`伤害 +${Math.round(r.bonus * 100)}%`}</em>` : ''}</button>`;
      const rings = `<div class="social-sub event-sub"><span>${_t('本周战环')}</span></div><div class="event-rings two">${ev.rings.map(ring).join('')}</div>
        <div class="social-sub event-sub"><span>${_t`自选第三环 · 第 ${RUN.joins[2]} 秒加入`}</span></div><div class="event-rings" id="eventRings">${ev.picks.map(pick).join('')}</div>`;
      // The four slots.
      const slots = kit.map((k, i) => `<li><button data-eslot="${i}" class="${useless(ev, k.id) ? 'dead' : ''}"><span class="event-pic">${D.kitPic(k.id) || SK[k.id].ico}</span><span><b>${SK[k.id].name}</b><small>${useless(ev, k.id) ? _t`本周${ev.immune.name}，带了没有用` : TRIGGERS[k.on].name}</small></span><em>${_t('更换')}</em></button></li>`).join('');
      const kitBox = `<div class="social-sub event-sub"><span>${_t('出战技能')}</span><button class="event-advice" id="eventAdvice">${_t('推荐搭配')}</button></div><div class="event-kit"><ul>${slots}</ul><small>${capped(ev)
        ? _t`全部技能任选，没学过的也能用。攻击力 ${RUN.attack}、${RUN.hearts} 颗心，人人相同。护盾、弹反和回心每场合计只能救 ${savesOf(ev)} 次。`
        : _t`全部技能任选，没学过的也能用。攻击力 ${RUN.attack}、${RUN.hearts} 颗心，人人相同。护盾、弹反和回心不限次数。失误时不会造成伤害。`}</small></div>`;
      // The marks side by side, from bronze up, with a line that fills up to the best one reached.
      const goal = g => { const got = e.got.includes(g.id), ready = wait.includes(g.id), times = H.of(st).times[g.id];
        return `<div class="event-goal ${got ? 'got' : ready ? 'ready' : ''}">${H.medal(g.id, 40)}<b>${num(g.need)}</b><small>${g.name}${g.gift ? _t`，素材 ×${g.gift}` : ''}${times ? ` · ${_t`得过 ${times} 次`}` : ''}</small>
          <div class="event-state">${got ? `<span class="done">${_t('✓ 已领取')}</span>` : ready ? `<button class="pill-btn ok" data-eclaim="${g.id}">${_t('领取')}</button>` : e.best ? `<span>${_t`差 ${num(g.need - e.best)}`}</span>` : ''}</div></div>`; };
      const goals = `<div class="social-sub event-sub"><span>${_t('达标奖励')}</span>${e.best ? `<span>${_t`本周最高 ${num(e.best)}`}</span>` : ''}</div><div class="event-goals" style="--met:${ev.goals.filter(g => reached(e, g)).length}">${ev.goals.map(goal).join('')}</div>`;
      let list = '';
      if (!user()) list = `<div class="social-note">${_t('登录 Google 游戏账户后，可以看本周成绩。')}</div><button class="pill-btn ok" id="eventSign">${_t('使用 Google 登录')}</button>`;
      else {
        const have = lists[all ? 'all' : 'friends'], chip = (v, name) => `<button class="subtab-btn ${all === !!v ? 'active' : ''}" data-eall="${v}" aria-pressed="${all === !!v}">${name}</button>`;
        const lines = have?.week === ev.week ? rows() : null;
        list = `<div class="subtabs">${chip('', _t('好友'))}${chip('1', _t('全部'))}</div>` + (lines ? lines.map((x, i) => boards.line(x, i, lines, 'score', i + 1)).join('') || `<div class="social-empty">${_t('本周还没有成绩。')}</div>` : `<div class="social-empty">${failed ? _t('排行榜暂时打不开，请稍后再试。') : _t('正在读取排行榜…')}</div>`);
      }
      const page = el('socialBody'), cut = () => page.style.setProperty('--cut', Math.min(40, Math.max(0, page.scrollTop)) + 'px'); page.onscroll = cut;   // styles.css, .event-card:first-child
      el('socialBody').innerHTML = prizeBox() + poster + (last ? `<div class="event-last">${last}</div>` : '') + rules + rings + kitBox + goals + (ev.week > FIRST ? prizeTable(ev) : '') + `<div class="social-sub">${_t('本周成绩')}</div>${list}${user() ? boards.toggle() : ''}`;
      cut();
      boards.bindToggle(draw);
      if (el('eventSign')) el('eventSign').onclick = signIn;
      el('eventGo').onclick = () => play(true); el('eventTry').onclick = () => play(false);
      const openKit = i => { back = el('socialBody').scrollTop; slot = i; part = 'id'; G.cue('tap'); draw(); el('socialBody').scrollTop = 0; };
      el('eventKit').onclick = () => openKit(Math.max(0, kit.findIndex(k => useless(ev, k.id))));      // first the slot that needs another skill
      const keep = () => { G.touch(); G.save(); const at = el('socialBody').scrollTop; draw(); el('socialBody').scrollTop = at; };
      el('eventAdvice').onclick = () => { H.of(st).kit = advise(ev); G.cue('tap'); keep(); };
      document.querySelectorAll('[data-ering]').forEach(b => { b.onclick = () => { H.of(st).ring = b.dataset.ering; G.cue('tap'); keep(); }; });
      document.querySelectorAll('[data-eslot]').forEach(b => { b.onclick = () => openKit(+b.dataset.eslot); });
      document.querySelectorAll('[data-eclaim]').forEach(b => { b.onclick = () => { if (claim(st, b.dataset.eclaim)) { const got = hand(); G.cue('loot'); G.toast(H.prize(b.dataset.eclaim, 26) + ' ' + _t`获得勋章「${H.MARKS.find(m => m.id === b.dataset.eclaim).name}」` + (got ? _t('，素材已放进仓库') : ''), true); if (got) last = _t`获得素材：${got}`; boards.paint(); keep(); } }; });
      document.querySelectorAll('[data-eprize]').forEach(b => { b.onclick = () => openPrize(H.of(st).prizes[+b.dataset.eprize]); });
      document.querySelectorAll('[data-eall]').forEach(b => { b.onclick = () => { all = !!b.dataset.eall; failed = false; G.cue('tap'); draw(); load(); }; });
      boards.bind();
    }
    // ---- The fun week. The page: the boss and his rule, the excuse he is owed, how many runs count towards the top prize, and the board with its absurd rule.
    function drawFun(ev) {
      const st = G.state, boss = ev.fun, e = mineOf(st), own = F.linesOf(st).find(x => x.id === boss.id), plays = Math.min(e.plays || 0, boss.plays);
      el('socialTitle').textContent = _t('🌀 本周活动'); el('socialTabs').innerHTML = '';
      el('socialFoot').innerHTML = `<div class="event-keys fun"><div><button id="eventGo"><b>${_t('挑战 · 不限次数')}</b></button></div></div>`;
      const poster = `<div class="event-card" data-boss="${ev.boss.key}"><i class="event-art" aria-hidden="true">${G.icon(ev.icon)}</i>
        <div class="event-top"><span>${_t('娱乐周')}</span></div>
        <div class="event-name"><b>${boss.name}</b><span>${_t('不限次数，随便玩')}</span><span class="event-time">⏳ ${leftText(ev)}</span></div><p>${boss.rule}</p></div>`;
      // Under the top prize: what the first win gives. The decoration, and the back of a bookmark that turns into his own once it is won.
      const first = boss.gift ? `<div class="fun-first${own ? ' got' : ''}"><span>${own ? _t('已拿到') : _t('第一次打赢：')}</span><span class="fun-first-pics"><span class="fun-deco" aria-hidden="true">${G.wallPic?.(boss.gift) || ''}</span>${own ? F.excuseCard(own, { small: true, attr: F.tagKey(own) }) : F.excuseCard(null, { back: true })}</span></div>` : '';
      const excuse = own ? `<div class="fun-line"><small>${_t('借口录')}</small><b>“${own.line}”</b></div>` : '';
      const progress = `<div class="social-sub event-sub"><span>${_t`玩满 ${boss.plays} 场，直接拿最高奖励`}</span><span>${plays} / ${boss.plays}</span></div><div class="fun-bar" style="--w:${plays / boss.plays}"><i></i></div>
        <div class="prize-chips fun-prize">${chipsOf(BY_MARK[3])}</div>${e.paid >= ev.week ? `<small class="fun-note">${_t('✓ 本周的奖励已经发放')}</small>` : ''}${first}
        <div class="social-sub event-sub"><span>${_t('上榜就有，名次不影响')}</span></div><div class="prize-chips fun-prize">${chipsOf(BOARD)}</div>`;
      let list = '';
      if (!user()) list = `<div class="social-note">${_t('登录 Google 游戏账户后，可以看本周成绩。')}</div><button class="pill-btn ok" id="eventSign">${_t('使用 Google 登录')}</button>`;
      else {
        const have = lists[all ? 'all' : 'friends'], chip = (v, name) => `<button class="subtab-btn ${all === !!v ? 'active' : ''}" data-eall="${v}" aria-pressed="${all === !!v}">${name}</button>`;
        const lines = have?.week === ev.week ? rows() : null;
        list = `<div class="subtabs">${chip('', _t('好友'))}${chip('1', _t('全部'))}</div>` + (lines ? lines.map((x, i) => boards.line(x, i, lines, 'score', i + 1)).join('') || `<div class="social-empty">${_t('本周还没有成绩。')}</div>` : `<div class="social-empty">${failed ? _t('排行榜暂时打不开，请稍后再试。') : _t('正在读取排行榜…')}</div>`);
      }
      const page = el('socialBody'), cut = () => page.style.setProperty('--cut', Math.min(40, Math.max(0, page.scrollTop)) + 'px'); page.onscroll = cut;
      page.innerHTML = prizeBox() + poster + (last?.startsWith('<b>') ? `<div class="event-last">${last}</div>` : '') + excuse + progress + `<div class="social-sub fun-board">${boss.board}</div>${list}${user() ? boards.toggle() : ''}`;
      cut();
      boards.bindToggle(draw);
      if (el('eventSign')) el('eventSign').onclick = signIn;
      el('eventGo').onclick = playFun;
      document.querySelectorAll('[data-eprize]').forEach(b => { b.onclick = () => openPrize(H.of(st).prizes[+b.dataset.eprize]); });
      document.querySelectorAll('[data-eall]').forEach(b => { b.onclick = () => { all = !!b.dataset.eall; failed = false; G.cue('tap'); draw(); load(); }; });
      boards.bind();
    }
    // The card at the end of a run of the fun week: hits, the last hit, the count towards the prize, and a silly line by the number of hits.
    function funCard({ st, ev, out, run }) {
      const boss = ev.fun, hits = run.hits, sec = ms => (ms / 1000).toFixed(2), e = mineOf(st);
      const leave = () => { G.settle(null); open(); }, again = () => { G.settle(null); if (G.state === st) playFun(); };
      // Everything stands in the middle, in this order: the three ducks, the time of the last hit as the one big number (with no hit the joke alone, in large letters),
      // the joke or the boss's line in his speech bubble with his face, on the first win the two gifts side by side, and the count towards the prize with a thin bar.
      const joke = F.joke(hits, boss), name = D.WALL_ITEMS.find(x => x.id === out.gift)?.name || '', mine = F.linesOf(st).find(x => x.id === boss.id);
      const ducks = `<div class="fun-end-ducks" role="img" aria-label="${_t`命中 ${hits} / ${boss.need}`}">${Array.from({ length: boss.need }, (_, i) => `<i class="fun-duck${i < hits ? ' lit' : ''}"></i>`).join('')}</div>`;
      const big = hits ? `<div class="fun-end-time${out.best ? ' best' : ''}"><small>${_t('最后一下')}</small><strong>${_t`${sec(run.last)} 秒`}</strong></div>` : `<div class="fun-end-joke">${joke}</div>`;
      const rest = `<div class="fun-end-left">${_t`还剩 ${sec(run.won ? Math.max(0, boss.limit * 1000 - run.last) : 0)} 秒`}</div>`;
      const said = hits ? `<div class="excuse-say end-say"><span class="excuse-face">${G.icon?.(ev.icon) || ''}</span><span class="excuse-bubble">“${joke}”</span></div>` : '';
      const gifts = out.first && mine ? `<div class="fun-gifts"><div class="fun-gift"><small>${_t('新借口')}</small>${F.excuseCard(mine, { small: true, attr: F.tagKey(mine) })}</div>${out.gift ? `<div class="fun-gift"><small>${_t('新挂饰')}</small><span class="fun-deco">${G.wallPic?.(out.gift) || ''}</span><b>${name}</b></div>` : ''}</div>` : '';
      const count = out.counted ? `<div class="fun-end-count"><span>${_t`第 ${e.plays} / ${boss.plays} 场`}</span><div class="end-bar" style="--w:${Math.min(1, e.plays / boss.plays)}"><i></i></div></div>` : `<div class="fun-end-count"><span>${_t`这一场不算数：至少要按 ${F.PRESSES} 下`}</span></div>`;
      const text = `<div class="fun-end">${ducks}${big}${rest}${said}${gifts}${count}${out.paid ? `<div class="end-note best">${_t('🎁 玩满了！最高奖励已经发到「本周活动」里')}</div>` : ''}</div>`;
      G.settle({ event: true, excuse: !run.won, banner: `<div class="outcome-banner ${run.won ? 'win' : 'try'}">${_t`🌀 娱乐周 · ${boss.name}`}</div>`, title: run.won ? _t('赢了！') : _t('时间到'), text, keys: [[_t('再来一场'), again], [_t('回到活动'), leave]] });
    }
    // Unlimited tries. Quitting in the pause goes back to the page with no result and counts for nothing; restarting begins a new run.
    function playFun() {
      if (playing) return;
      const st = G.state, ev = now();
      if (!ev.fun) return draw();
      const run = setUpFun(ev.fun);
      if (!G.frenzy({ ...run, title: ev.fun.name, again: () => { playing = false; playFun(); } }, r => {
        playing = false;
        if (G.state !== st) return;                          // another save was loaded meanwhile
        if (r.quit) return open();
        const f = r.fun || { hits: 0, last: 0, presses: 0, won: false }, out = funDone(st, { end: f.won ? 'won' : 'full', hits: f.hits, last: f.last, presses: f.presses }, Date.now(), Math.round(G.hourGold?.() || 0));
        G.note?.('event'); G.touch(); G.save();
        funCard({ st, ev, out, run: f });
      })) return;
      playing = true; close();
    }
    // The result of a run, on the card every fight ends with. Practice gets it too, but nothing of it is kept.
    function settle(r, calm = false) {
      const { st, ev, run: { battle: b, rings }, real, damage } = r, e = record(st), counts = real && e.week === ev.week, fits = counts ? waiting(st) : [];
      const end = b.timeUp || r.seconds >= A.BOSS_LIMIT ? 'full' : b.lives <= 0 ? 'down' : 'left', grade = gradeOf(ev, damage), high = real ? Math.max(e.week === ev.week ? e.best : 0, damage) : damage;
      const next = ev.goals.findIndex(g => high < g.need), low = next > 0 ? ev.goals[next - 1].need : 0, top = Math.max(1, ...b.split);
      const note = !real ? _t('练习不记录成绩，也没有奖励。') : !counts ? _t('打完时已经换周，这一场不计入成绩。') : r.best ? r.had ? _t`✨ 本周最高！比之前多 ${num(damage - r.had)}` : _t('✨ 本周第一个成绩！')
        : !damage ? _t('本场没有造成伤害。')
        : damage === e.best ? _t('追平了本周最高成绩！')
        : _t`离你的本周最高 ${num(e.best)} 还差 ${num(e.best - damage)}`;
      const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, clock = mmss(r.seconds), rest = ` · ${_t('剩余')} ${mmss(end === 'full' ? 0 : A.BOSS_LIMIT - r.seconds)}`, chip = (name, v) => `<span><small>${name}</small><strong>${v}</strong></span>`;
      const ring = (x, i) => { const on = i < b.phase; return `<div class="end-ring ${on ? '' : 'off'}" style="--rc:${x.color};--w:${on ? b.split[i] / top : 0}"><span>${x.name}</span><i></i><em>${on ? num(b.split[i]) : '—'}</em></div>`; };
      const goals = `<div class="end-goals">${ev.goals.map((g, i) => `<span class="${high >= g.need ? 'met' : ''} ${counts && r.best && r.had < g.need && damage >= g.need ? 'new' : ''}">${H.medal(g.id, 30)}</span>`).join('')}</div><div class="end-bar" style="--w:${next < 0 ? 1 : (high - low) / (ev.goals[next].need - low)}"><i></i></div>
        <div class="end-next">${next < 0 ? _t('四枚勋章全部达标！') : real ? _t`离${ev.goals[next].name}还差 ${num(ev.goals[next].need - high)}` : _t`正式挑战的话，离${ev.goals[next].name}还差 ${num(ev.goals[next].need - high)}`}</div>`;
      const text = `<div class="end-score ${calm ? 'calm' : ''}"><div><small>${_t('总伤害')}</small><strong id="endTotal">${num(damage)}</strong></div><b class="rating-badge grade-${grade}" aria-label="${_t`评级 ${grade}`}">${grade}</b></div>
        <div class="end-note ${counts && r.best ? 'best' : ''}">${note}</div>${r.got ? `<div class="end-got" aria-label="${_t('奖励')}"><b>${_t('🎁 已放进仓库')}</b><div>${r.got}</div></div>` : ''}
        ${goals}${counts && e.best > 0 && user() && !boards.hidden() ? `<div class="end-rank" id="endRank">${r.place || _t('正在查名次…')}</div>` : ''}
        <div class="end-word"><strong>${PRAISE[grade]}</strong><span>${tipOf(ev, r.kit, r.third, b, end)}</span></div>
        <div class="end-rings">${rings.map(ring).join('')}</div>
        <div class="end-chips">${chip(_t('撑了'), clock)}${chip(_t('最高连击'), '×' + (b.maxCombo || 0))}${chip(_t('失误'), b.misses || 0)}${chip(_t('技能占比'), Math.round((damage ? b.skill / damage : 0) * 100) + '%')}</div>`;
      const leave = () => { G.settle(null); open(); }, again = () => { G.settle(null); if (G.state === st) play(real); };
      const take = () => { for (const id of waiting(st)) claim(st, id); hand(); r.got = handed.map(([id, n]) => `<span title="${D.ITEMS[id].name}">${G.itemIco(D.ITEMS[id])}<em>×${n}</em></span>`).join(''); G.touch(); G.save(); G.cue('loot'); G.hud?.(); settle(r, true); };
      const first = fits.length ? [_t`领取奖励 ×${fits.length}`, take] : !real ? [_t('再练一次'), again] : left(st) ? [_t`再来一场（剩 ${left(st)} 次）`, again] : null;
      G.settle({ event: true, calm, banner: `<div class="outcome-banner ${real ? 'win' : 'try'}">${real ? _t`🌀 首领狂想 · 第 ${ev.no} 周` : _t('🎯 练习')}</div>`, title: (end === 'full' ? _t('撑满全场！') : end === 'down' ? _t('心掉光了') : _t('提前收手')) + rest, text, keys: [...(first ? [first] : []), [_t('回到活动'), leave]] });
      if (!calm) roll(damage);
      if (counts && e.best > 0 && !r.asked) { r.asked = true; standing(r); }
    }
    // The number runs up once, unless the player wants less movement.
    function roll(to) {
      const line = el('endTotal'), t0 = performance.now(); if (!line || !to || global.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const step = t => { if (!line.isConnected) return; const p = Math.min(1, (t - t0) / 900); line.textContent = num(to * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    // Our place with the week's best, among everybody and among friends.
    async function standing(r) {
      if (!user() || !api() || boards.hidden()) return;
      try {
        const uid = user().uid, spot = name => rows(name).findIndex(x => x.uid === uid) + 1, near = friends().length > 0;
        await send(); await fetchList('all', r.ev); if (near) await fetchList('friends', r.ev);
        const n = spot('all'), friendRank = near && spot('friends');
        r.place = _t`本周排名：全部玩家 ${n && n <= B().TOP ? _t`第 ${n} 名` : _t`${B().TOP} 名以外`}` + (friendRank ? _t` · 好友第 ${friendRank} 名` : '');
      } catch { r.place = _t('名次暂时查不到，成绩已经保存。'); }
      if (el('endRank')) el('endRank').innerHTML = r.place;
    }
    // redo: started over from the pause menu. The try of the run it replaces pays for it.
    function play(real, redo = false) {
      if (playing) return;
      const st = G.state, ev = now();
      if (real && !redo && !left(st)) return draw();
      const third = thirdOf(st, ev), kit = kitOf(st, ev), run = setUp(ev, third, kit), had = record(st).best;
      // Starting over throws this run away: nothing of it is kept, and the new run takes its try.
      const again = () => { playing = false; if (G.state === st) play(real, real); };
      const note = real ? _t('退出：伤害照算，次数不退还。重来：这一场不算成绩，不再扣次数。') : '';
      if (!G.frenzy({ ...run, title: ev.boss.name, again, note }, ({ damage, seconds, rings }) => {
        playing = false;
        if (G.state !== st) return;                          // another save was loaded meanwhile
        G.note?.(real ? 'event' : 'event_try');
        const best = real && finish(st, ev.week, damage), time = Math.floor(seconds);
        last = (real ? '' : _t('练习：')) + _t`总伤害 ${num(damage)}` + ' · ' + (time >= A.BOSS_LIMIT ? _t('撑满全场') : _t`撑了 ${time} 秒，到第 ${rings} 环`) + (best ? _t(' · 本周最高！') : '');
        G.touch(); G.save(); settle({ st, ev, run, third, kit, real, best, had, damage, seconds: time });
      })) return;
      playing = true;
      if (real && !redo) { begin(st); G.touch(); G.save(); }
      close();
    }
    return {
      leave() { slot = -1; prize = null; },
      // The close key in the kit goes back to the page of the event, not out of it.
      back() { if (slot < 0 && !prize) return false; slot = -1; prize = null; G.cue('tap'); draw(); el('socialBody').scrollTop = back; return true; }, open() { tell(); draw(); if (user()) load(); }, forget() { lists = {}; },
      rest() { record(G.state); tell(); send(); engrave(); }, _test: { send, engrave, load, play, playFun, draw, set all(v) { all = v; }, get slot() { return slot; }, set slot(v) { slot = v; }, open: openPrize, set picks(v) { picks = v; } }
    };
  }

  global.RIFT_EVENTS = { RINGS, IMMUNE, DAMP, RUN, MARKS, REACH, TRIES, FIRST, SCALE, savesOf, capped, weekOf, dayOf, endOf, eventOf, leftText, ringOf, advise, kitOf, thirdOf, put, useless, setUp, gradeOf, tipOf, record, left, begin, finish, met, waiting, claim, giftsOf, BY_MARK, BY_PLACE, BOARD, PICKED, paid, prizeOf, choicesOf, offers, fetchPrize, viewOf, funDone, funPlays, setUpFun, mineOf, create };
})(typeof window !== 'undefined' ? window : globalThis);
