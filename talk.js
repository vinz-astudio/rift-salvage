// What the people in the live view say when they are tapped. The lines are in talk-people.js, talk-diner.js and
// talk-stories.js, Chinese and English side by side, so these files are not in tools/i18n-keys.cjs.
// A line that was said does not come back before everything else that fits was said. What was said, and which
// stories were heard to the end, stays on this device. A story always begins with its first piece: only whoever is telling it goes on
// with the next one, while the bubble is open. A story that was cut short is told again from the start.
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

  const memory = { said: [], told: {} };
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (Array.isArray(old.said)) memory.said = old.said.filter(x => typeof x === 'string').slice(-KEEP);
    for (const s of STORIES) if (Number.isInteger(old.told?.[s.id])) memory.told[s.id] = Math.max(0, Math.min(s.parts.length, old.told[s.id]));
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
    return { words, general: keys.flatMap(k => SAYS[k]), time: SAYS[phase] || [], things: [...things].flatMap(id => SAYS[id]) };
  }

  const STAFF = { waiter: 'staff_waiter', chef: 'staff_chef', boss: 'staff_boss', me: 'me', trader: 'trader' };
  const SHARE = {                                     // how often each kind of line comes up
    guest: { now: 40, general: 14, time: 12, things: 11, own: 12, any: 5, made: 6 },
    pass: { now: 16, general: 14, time: 18, things: 12, own: 20, any: 10, made: 10 },
    staff: { now: 85, any: 15 }, alone: { now: 1 }
  };
  const length = text => [...text].length;
  const seconds = text => EN ? 2.4 + text.length * .045 : 2.2 + length(text) * .12;
  const answer = (text, more = false) => ({ text, more, seconds: seconds(text) });

  function tell(story, voice) {
    const n = voice.story === story.id ? voice.part : 0, text = story.parts[n], more = n + 1 < story.parts.length;
    memory.told[story.id] = Math.max(memory.told[story.id] || 0, n + 1);   // the furthest piece heard; all of them: done
    save();
    voice.story = more ? story.id : null; voice.part = n + 1;
    return answer(text, more);
  }
  const done = s => (memory.told[s.id] || 0) >= s.parts.length;
  const ready = s => !done(s) && (!s.when || s.when.includes(phase)) && s.after.every(id => done(STORIES.find(x => x.id === id)));

  // who: { id: picture, role, dish, price }, voice: an object kept on that one person. voice.story: in the middle of that story.
  function say(who, voice, st) {
    phase = phaseOf(st);
    const block = STAFF[who.role], key = ['waiter', 'chef'].includes(who.role) ? block : who.id;
    const going = STORIES.find(s => s.id === voice.story);
    if (going) return tell(going, voice);
    // Bosses, traders and the player as a guest tell no stories. Staff stories speak to the player as their boss.
    if (!block || (key === block && st.talk)) {
      const open = STORIES.filter(s => s.who.includes(key) && ready(s)), fresh = open.filter(s => !memory.told[s.id]);
      if (open.length && Math.random() < .14) return tell(pick(fresh.length ? fresh : open), voice);   // one that was cut short comes back after the others
    }
    const about = aboutDiner(who, st);
    const kinds = {
      now: SAYS[who.id === 4 && !block && who.role !== 'pass' && Math.random() < .6 ? 'dark' : block || who.role] || [],
      general: about.general, time: about.time, things: about.things, own: PEOPLE[who.id] || [], any, made
    };
    const share = block ? SHARE[key === block ? 'staff' : 'alone'] : SHARE[who.role === 'pass' ? 'pass' : 'guest'];
    const said = new Set(memory.said), stock = [];
    for (const [k, weight] of Object.entries(share)) {
      // Another diner's guests do not take the player for its owner.
      const lines = kinds[k].filter(l => fits(l) && (st.talk || !/老板|你家|你们/.test(l.zh))), fresh = lines.filter(l => !said.has(l.id));
      if (fresh.length) stock.push({ weight, lines: fresh, made: k === 'made' });
    }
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
    const old = Object.keys(share).flatMap(k => kinds[k]).filter(l => fits(l) && (st.talk || !/老板|你家|你们/.test(l.zh)) && fill(l.text, about.words)).sort((a, b) => memory.said.indexOf(a.id) - memory.said.indexOf(b.id))[0];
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
  g.RIFT_TALK = { say, chat, _test: { memory, STORIES, PEOPLE, SAYS, any, made, pairs, lists, fill } };
})(typeof window !== 'undefined' ? window : globalThis);
