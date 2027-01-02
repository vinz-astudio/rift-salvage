// What the people in the live view say when they are tapped. The lines are in talk-people.js, talk-diner.js and
// talk-stories.js, Chinese and English side by side, so these files are not in tools/i18n-keys.cjs.
// A line that was said does not come back before everything else that fits was said. What was said, and which
// stories were heard to the end, stays on this device. A story always begins with its first piece: only whoever is telling it goes on
// with the next one, while the bubble is open. A story that was cut short is told again from the start.
// Cruise quests (quests.js): the last piece of a story is told to the game, a visitor with a quest says only that, and whoever was helped
// remembers it: the first tap after it is always such a line, in the own diner only.
(function (g) {
  'use strict';
  const KEY = 'rift_talk_v1', KEEP = 1400;
  const D = g.RIFT_DATA, { DINER, ANY, MADE, LISTS, PAIRS } = g.RIFT_TALK_DINER;
  const EN = g.RIFT_I18N?.lang === 'en' ? 1 : 0;
  const code = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = h * 33 + s.charCodeAt(i) >>> 0; return h.toString(36); };
  const rows = text => text.trim().split('\n').map(line => line.split(' | '));
  // "@dawn,night 中文 | English": the line fits only at those times of day. A line without a tag fits at any time.
  const PHASES = ['dawn', 'day', 'dusk', 'night'], TAG = /^@([a-z,]+) /;
  let phase = 'day';
  const phaseOf = st => PHASES[Math.floor((((st.dayPhase ?? 1) + .5) % 4 + 4) % 4)];
  const fits = l => !l.when || l.when.includes(phase);
  const block = text => rows(text).map(([zh, en]) => { const when = zh.match(TAG)?.[1].split(','); zh = zh.replace(TAG, ''); return { id: code(zh), zh, text: EN ? en : zh, when }; });
  const PEOPLE = Object.fromEntries(Object.entries(g.RIFT_TALK_PEOPLE).map(([k, v]) => [k, block(v)]));
  const SAYS = Object.fromEntries(Object.entries(DINER).map(([k, v]) => [k, block(v)]));
  const any = block(ANY), made = block(MADE);
  const lists = Object.fromEntries(Object.entries(LISTS).map(([k, v]) => [k, rows(v).map(r => r[EN])]));
  lists.food = Object.values(D.ITEMS).filter(i => i.cat !== 'junk').map(i => EN ? i.name.toLowerCase() : i.name);
  const pairs = PAIRS.trim().split('\n').map(line => { const two = line.split(' ;; ').map(h => h.split(' | ')); return { id: code(line), text: two.map(h => h[EN]) }; });
  const STORIES = Object.entries(g.RIFT_TALK_STORIES).map(([id, s]) => ({ id, who: s.who, after: s.after || [], when: s.when, parts: rows(s.text).map(r => r[EN]) }));

  const memory = { said: [], told: {}, met: {} };   // met: the people of the street, on how many days the player talked to them
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (Array.isArray(old.said)) memory.said = old.said.filter(x => typeof x === 'string').slice(-KEEP);
    for (const s of STORIES) if (Number.isInteger(old.told?.[s.id])) memory.told[s.id] = Math.max(0, Math.min(s.parts.length, old.told[s.id]));
    for (const [id, m] of Object.entries(old.met || {})) if (PEOPLE[id] && m?.days > 0) memory.met[id] = { days: Math.floor(m.days), day: m.day };
  } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch {} };
  function remember(id) {
    const at = memory.said.indexOf(id);
    if (at >= 0) memory.said.splice(at, 1);
    memory.said.push(id);
    if (memory.said.length > KEEP) memory.said.shift();
  }

  const pick = list => list[Math.floor(Math.random() * list.length)];
  // Fills the {words}. Null when one of them is not known here.
  function fill(text, words) {
    let ok = true;
    const used = new Set();
    const out = text.replace(/\{([a-z]+)(2?)\}/g, (all, k, n) => {
      if (words[all.slice(1, -1)] != null) return words[all.slice(1, -1)];
      const list = lists[k + n] || lists[k];
      if (!list) { ok = false; return ''; }
      let v = pick(list);
      while (used.has(v)) v = pick(list);
      used.add(v);
      return v;
    });
    return ok ? out[0].toUpperCase() + out.slice(1) : null;
  }

  // The blocks about the diner that fit now. `st` is the scene of the live view, ours or one we visit.
  function aboutDiner(who, st) {
    const home = st.talk?.() || {}, f = st.floor || { cols: 8, rows: 6 }, onDuty = (st.staff || []).filter(e => e.onDuty);
    const words = { title: home.title };
    if (who.dish) Object.assign(words, { dish: who.dish, price: who.price });
    else if (home.dishes?.length) { const d = pick(home.dishes); words.dish = d.name; words.price = d.price; }
    const keys = [], put = (yes, k) => { if (yes) keys.push(k); };
    put(home.dishes?.length, 'open');
    put(f.cols * f.rows <= 48, 'small'); put(f.cols * f.rows >= 100, 'large');
    put(home.rep >= 220, 'famous'); put(home.rep < 40, 'young');
    const inside = (st.seats || []).filter(Boolean).length + (st.guests || []).length, queue = (st.queue || []).length;
    put(queue >= 4 && who.role !== 'queue', 'crowd'); put(!queue && inside < 2 && !home.shut, 'quiet');
    put((st.dirtyTables || []).length >= 2, 'dirty');
    for (const role of ['waiter', 'chef']) {
      const named = onDuty.filter(e => e.role === role && e.name);
      if (named.length) { words[role] = pick(named).name; keys.push(role); }
    }
    put(st.talk && !onDuty.length, 'alone');
    put(home.shut, 'shut');
    const things = new Set([...(st.layout || []), ...(st.walls?.items || []), ...(st.front?.items || [])].map(n => n.id).filter(id => SAYS[id]));
    if (typeof words.price === 'number') words.price = D.money(words.price);
    const known = home.guest?.(who.id);
    if (known) { words.days = known.days; if (known.dish) words.last = known.dish; }
    if (st.talk && !DINERS.includes(who.id) && !STAFF[who.role]) words.days = greet(who.id);
    return { words, known, home: st.talk ? home : null, general: keys.flatMap(k => SAYS[k]), time: SAYS[phase] || [], things: [...things].flatMap(id => SAYS[id]) };
  }

  // How one of our own staff is doing (the numbers of the staff page). Never empty for somebody in trouble.
  function staffState(emp) {
    if (!emp) return { keys: [], bad: false };
    const keys = [emp.unpaidDebt && 'owed', emp.loyalty < 40 && (emp.unpaidDebt || emp.stamina <= 0 || emp.mood < 40) && 'leaving', emp.stamina <= 0 && 'spent', emp.mood < 40 && 'low', emp.stamina > 0 && emp.stamina < 30 && 'tired'].filter(Boolean);
    const double = emp.shiftMorning && emp.shiftEvening ? ['double'] : [];   // the cure for tired legs is on the staff page
    if (keys.length) return { keys: emp.stamina < 30 ? [...keys, ...double] : keys, bad: true };   // loyalty rises by only 1 a paid wage, so low loyalty alone is no complaint
    return { keys: double.length ? double : emp.stamina >= 80 && emp.mood >= 90 && emp.loyalty >= 90 ? ['fresh'] : [], bad: false };
  }
  // What a guest remembers of this diner. `known`: days they ate here, how the last visit went (app.js, meetAgain).
  // Most people of the street have no picture of sitting and never eat here. They remember the days on which the player talked to them.
  const DINERS = [1, 2, 3, 4, 14], hour = () => Math.floor(Date.now() / 3600000);   // a day of the diner is an hour
  function greet(id) {
    const m = memory.met[id] ||= { days: 0, day: -1 };
    if (m.day !== hour()) { m.days++; m.day = hour(); }
    return m.days;
  }
  const BEFORE = ['queue', 'inside', 'think', 'cook'], CROSS = ['bad', 'late', 'angry'];
  function memories(who, about) {
    const { known, home } = about, days = known?.days || 0, keys = [];
    if (!home || CROSS.includes(who.role)) return [];
    if ((DINERS.includes(who.id) ? days : about.words.days) >= 3) keys.push('known_' + who.id);
    if (who.role !== 'pass') {
      if (days >= 2) keys.push(days >= 30 ? 'old' : days >= 7 ? 'often' : 'back');
      if (!known && home.rep < 40 && ['think', 'cook', 'eat'].includes(who.role)) keys.push('first');
      if (known && BEFORE.includes(who.role)) keys.push('last_' + known.last);
    }
    return keys.flatMap(k => SAYS[k + '_' + who.id] || SAYS[k] || []);
  }

  const STAFF = { waiter: 'staff_waiter', chef: 'staff_chef', boss: 'staff_boss', me: 'me', trader: 'trader' };
  const SHARE = {                                     // how often each kind of line comes up
    guest: { helped: 30, now: 36, known: 16, general: 12, time: 10, things: 9, own: 10, any: 4, made: 5 },
    pass: { helped: 24, known: 10, now: 16, general: 14, time: 18, things: 12, own: 20, any: 10, made: 10 },
    staff: { helped: 30, state: 45, now: 85, any: 15 }, alone: { now: 1 }
  };
  const length = text => [...text].length;
  const seconds = text => EN ? 2.4 + text.length * .045 : 2.2 + length(text) * .12;
  const answer = (text, more = false) => ({ text, more, seconds: seconds(text) });

  const asGame = () => g.RIFT_GAME, record = () => asGame()?.state?.quests;
  function tell(story, voice, home) {
    const n = voice.story === story.id ? voice.part : 0, text = story.parts[n], more = n + 1 < story.parts.length;
    memory.told[story.id] = Math.max(memory.told[story.id] || 0, n + 1);   // the furthest piece heard; all of them: done
    save();
    if (!more) asGame()?.questHeard?.(story.id, !!home);
    voice.story = more ? story.id : null; voice.part = n + 1;
    return { ...answer(text, more), end: !more };   // end: the last piece of a story; the bubble says so and waits to be closed
  }
  const done = s => (memory.told[s.id] || 0) >= s.parts.length;
  // A story that a quest opens waits until that quest is done. Whoever heard it before the quests existed keeps it: `done` covers that.
  const held = s => g.RIFT_QUESTS?.LIST.some(q => q.opens.includes(s.id) && !record()?.done.includes(q.id));
  const ready = s => !done(s) && !held(s) && (!s.when || s.when.includes(phase)) && s.after.every(id => done(STORIES.find(x => x.id === id)));
  // What the visitor of a quest says (who.quest: { id, kind: 'ask' | 'thanks' }), a piece at a time. Read to the end, or it did not happen.
  function visit(quest, voice) {
    const Q = g.RIFT_QUESTS, sid = 'quest:' + quest.id + ':' + quest.kind, lines = Q.byId[quest.id][quest.kind].lines;
    const n = voice.story === sid ? voice.part : 0, more = n + 1 < lines.length;
    voice.story = more ? sid : null; voice.part = n + 1;
    if (!more) asGame()?.questTold?.(quest.id, quest.kind);
    return { ...answer(Q.t(lines[n]), more), end: !more };
  }
  const remembered = key => {
    const Q = g.RIFT_QUESTS, q = record();
    return !Q || !q ? [] : Q.memory({ quests: q }, key).map(m => ({ ...m, lines: m.rows.map(([zh, en]) => ({ id: code(zh), zh, text: EN ? en : zh })) }));
  };

  // who: { id: picture, role, dish, price, emp: one of our staff }, voice: an object kept on that one person. voice.story: in the middle of that story.
  function say(who, voice, st) {
    phase = phaseOf(st);
    if (who.quest) return visit(who.quest, voice);
    const block = STAFF[who.role], key = ['waiter', 'chef'].includes(who.role) ? block : who.id;
    const going = STORIES.find(s => s.id === voice.story);
    if (going) return tell(going, voice, st.talk);
    const helped = st.talk && !CROSS.includes(who.role) && !['boss', 'me', 'trader'].includes(who.role) ? remembered(key) : [];
    const owed = helped.find(m => m.first);
    if (owed) {
      const line = pick(owed.lines);
      asGame()?.questSaid?.(owed.id);
      remember(line.id); save();
      return answer(line.text);
    }
    if (st.talk && !block && (['queue','inside','think','cook','eat'].includes(who.role) || (who.role==='pass' && [5,8,17].includes(who.id)))) {
      const line = asGame()?.dinerWord?.(who.id);
      if (line) return answer(line);
    }
    // The owner's character, tapped in the own diner (st.excuse) or in the diner of another player (st.hostExcuse, from social.js): about one time in three the excuse on the lips (fun.js, 借口录) is what comes out.
    const lips = who.role === 'boss' && ((st.talk && st.excuse) || st.hostExcuse);
    if (lips && Math.random() < 1 / 3) { const line = lips(); if (line) return answer(line); }
    // Bosses, traders and the player as a guest tell no stories. Staff stories speak to the player as their boss.
    if (!block || (key === block && st.talk)) {
      const open = STORIES.filter(s => s.who.includes(key) && ready(s)), fresh = open.filter(s => !memory.told[s.id]);
      if (open.length && Math.random() < .5) return tell(pick(fresh.length ? fresh : open), voice, st.talk);   // one that was cut short comes back after the others
    }
    const about = aboutDiner(who, st);
    const how = block && st.talk ? staffState(who.emp) : { keys: [], bad: false };
    const kinds = {
      state: how.keys.flatMap(k => SAYS[k + '_' + who.role] || []), known: block ? [] : memories(who, about),
      now: SAYS[who.id === 4 && !block && who.role !== 'pass' && Math.random() < .6 ? 'dark' : block || who.role] || [],
      general: about.general, time: about.time, things: about.things, own: PEOPLE[who.id] || [], any, made, helped: helped.flatMap(m => m.lines)
    };
    const share = block ? SHARE[key === block ? 'staff' : 'alone'] : SHARE[who.role === 'pass' ? 'pass' : 'guest'];
    const said = new Set(memory.said), stock = [], here = l => fits(l) && (st.talk || !/老板|你家|你们/.test(l.zh)) && !(about.known?.days > 1 && /我第一次见你/.test(l.zh));
    for (const [k, weight] of Object.entries(share)) {
      // Another diner's guests do not take the player for its owner.
      const lines = kinds[k].filter(here), fresh = lines.filter(l => !said.has(l.id));
      if (fresh.length) stock.push({ weight: k === 'state' && !how.bad ? 12 : weight, lines: fresh, made: k === 'made' });
    }
    // Somebody in trouble keeps saying so, the line heard longest ago first.
    if (how.bad && stock.length && kinds.state.every(l => said.has(l.id))) stock.push({ weight: SHARE.staff.state, lines: [kinds.state.reduce((a, b) => memory.said.indexOf(b.id) < memory.said.indexOf(a.id) ? b : a)] });
    const never = !block && !stock.some(s => !s.made);
    if (never) stock.push({ weight: 9, lines: made });
    while (stock.length) {
      let roll = Math.random() * stock.reduce((n, s) => n + s.weight, 0);
      const from = stock.find(s => (roll -= s.weight) < 0) || stock[0], line = pick(from.lines), text = fill(line.text, about.words);
      if (text) { remember(line.id); save(); return answer(text); }
      from.lines = from.lines.filter(l => l !== line);
      if (!from.lines.length) stock.splice(stock.indexOf(from), 1);
    }
    // Everything was said: the one that was said longest ago.
    const old = Object.keys(share).flatMap(k => kinds[k]).filter(l => here(l) && fill(l.text, about.words)).sort((a, b) => memory.said.indexOf(a.id) - memory.said.indexOf(b.id))[0];
    if (!old) return answer('……');
    remember(old.id); save();
    return answer(fill(old.text, about.words));
  }
  // Two strangers side by side. Null most of the time.
  function chat() {
    const fresh = pairs.filter(p => !memory.said.includes(p.id));
    if (!fresh.length || Math.random() > .16) return null;
    const p = pick(fresh);
    remember(p.id); save();
    return p.text.map(t => answer(t));
  }
  const titles = {
    parcel: ['包裹', 'The Long Delivery'],
    letters: ['家书', 'Letters North'],
    penman: ['代笔', 'The Ghostwriter'],
    knock: ['敲门声', 'A Knock in the Dark'],
    sea: ['找海', 'Looking for the Sea'],
    bottle: ['瓶里的海', 'An Ocean in a Bottle'],
    general: ['将军', 'General'],
    seedling: ['花盆里的种子', 'The Seed in the Pot'],
    button: ['第一颗纽扣', 'The First Button'],
    buttonagain: ['纽扣发芽了', 'The Button Sprouts'],
    jars: ['声音罐子', 'Jars of Sound'],
    radio: ['晚上八点', 'Eight on the Radio'],
    tower: ['请求降落', 'Requesting Clearance'],
    band: ['末日噪音', 'Doomsday Noise'],
    space: ['快上太空了', 'Almost in Space'],
    lastpatch: ['最后一格', 'The Last Square'],
    blank: ['最后一块空白', 'The Blank on the Map'],
    club: ['地窖里的聚会', 'The Cellar Club'],
    lunchbox: ['铁饭盒', 'The Tin Lunch Box'],
    lullaby: ['星期天的吉他', 'Sunday Guitar'],
    lantern: ['机场有灯了', 'Runway Lights'],
    emptybowl: ['空碗', 'The Empty Bowl'],
    clock: ['坏钟', 'The Broken Clock'],
    soup: ['锅底汤', 'A Pot of Broth'],
    tips: ['奇怪的小费', 'Unusual Tips'],
    eggs: ['不响的闹钟', 'The Silent Alarm'],
    jokes: ['一杯冰水的价钱', 'The Price of Ice Water'],
    dinnercall: ['回家吃饭', 'Time for Dinner'],
    raccoon: ['半夜的客人', 'Midnight Visitor'],
    opening: ['最早来的人', 'The First to Arrive']
  };
  function hasStory(who, st) {
    if (!who || who.quest) return false;
    const block = STAFF[who.role], key = ['waiter', 'chef'].includes(who.role) ? block : who.id;
    if (block && !(key === block && st?.talk)) return false;
    const prev = phase;
    phase = phaseOf(st || {});
    const ok = STORIES.some(s => s.who.includes(key) && ready(s));
    phase = prev;
    return ok;
  }
  const heardStories = () => STORIES.filter(done).map(s => [titles[s.id]?.[EN] || s.id, ...s.parts]);
  const storyBook = () => STORIES.map(s => ({ id: s.id, who: s.who?.[0], name: titles[s.id]?.[EN] || s.id, done: done(s), lines: done(s) ? s.parts : [] }));
  g.RIFT_TALK = { say, chat, hasStory, heardStories, storyBook, _test: { memory, STORIES, PEOPLE, SAYS, any, made, pairs, lists, fill } };
})(typeof window !== 'undefined' ? window : globalThis);
