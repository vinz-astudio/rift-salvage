// Cruise quests: the rules and the one record of them, state.quests. Nothing here draws (src/app/A7-quests.js does) and nothing here pays.
// The quests themselves are written beside the story they belong to (talk-stories.js, `quest`), Chinese and English side by side,
// so these files are not in tools/i18n-keys.cjs. A quest is waiting (`wait`), asked for by somebody (`ask`), taken (`on`) or done (`done`).
// Taken with every step made, it waits for its thanks: that visit is read off `on`, never kept twice.
(function (g) {
  'use strict';
  const EN = g.RIFT_I18N?.lang === 'en' ? 1 : 0;
  const rows = text => String(text).trim().split('\n').map(line => line.split(' | '));
  const one = text => rows(text)[0];
  const LIST = Object.entries(g.RIFT_TALK_STORIES || {}).filter(([, s]) => s.quest).map(([id, s]) => {
    const q = s.quest;
    return {
      id, title: one(q.title), start: q.start, found: q.found ? one(q.found) : null,
      ask: { who: q.ask.who, lines: rows(q.ask.text) },
      steps: q.steps.map(st => ({ ...st, see: one(st.see), done: one(st.done) })),
      thanks: { who: q.thanks.who, lines: rows(q.thanks.text) },
      memory: Object.fromEntries(Object.entries(q.memory || {}).map(([k, t]) => [k, rows(t)])),
      opens: q.opens || []
    };
  });
  const byId = Object.fromEntries(LIST.map(q => [q.id, q]));
  const t = pair => pair ? pair[EN] ?? pair[0] : '';

  const MOST = 3, LATER = 86400000, SIX_HOURS = 21600000, ZONE = 28800000;   // the slots of the energy refill, UTC+8
  const slot = now => Math.floor((now + ZONE) / SIX_HOURS);
  const day = now => Math.floor((now + ZONE) / 86400000);

  const fresh = () => ({ v: 1, heard: [], on: {}, wait: [], ask: {}, later: {}, done: [], said: [], news: [], track: '', barOff: false, next: 0, trip: false });
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const ids = v => [...new Set((Array.isArray(v) ? v : []).filter(x => typeof x === 'string' && x.length < 40))];
  const num = v => Number.isFinite(v) && v > 0 ? v : 0;
  // told: the stories this device heard to the end, taken over once by a save from before the quests. Unknown ids of a newer version are kept.
  function normalize(raw, told = []) {
    if (!raw || typeof raw !== 'object') return { ...fresh(), heard: ids(told) };
    const q = { ...fresh(), heard: ids(raw.heard), done: ids(raw.done), said: ids(raw.said), news: ids(raw.news), track: typeof raw.track === 'string' ? raw.track : '', barOff: raw.barOff === true, next: num(raw.next), trip: raw.trip === true };
    for (const [id, v] of Object.entries(obj(raw.on))) if (!q.done.includes(id)) q.on[id] = { step: Math.min(Math.floor(num(v?.step)), byId[id]?.steps.length ?? 99), n: Math.floor(num(v?.n)), at: num(v?.at) };
    const free = id => !q.done.includes(id) && !q.on[id];
    for (const [id, v] of Object.entries(obj(raw.ask))) if (free(id)) q.ask[id] = { at: num(v?.at), card: v?.card ? 1 : 0 };
    q.wait = ids(raw.wait).filter(id => free(id) && !q.ask[id]);
    q.later = Object.fromEntries(Object.entries(obj(raw.later)).filter(([id, v]) => free(id) && num(v)));
    return q;
  }
  // Two saves put together (the account and this device): what was done or heard on either side stays, and nobody loses a step. b: this device.
  function merge(a, b) {
    const x = normalize(a), y = normalize(b), both = key => [...new Set([...x[key], ...y[key]])];
    const on = { ...x.on };
    for (const [id, v] of Object.entries(y.on)) {
      const w = on[id];
      on[id] = !w ? v : { step: Math.max(w.step, v.step), n: w.step === v.step ? Math.max(w.n, v.n) : w.step > v.step ? w.n : v.n, at: Math.min(w.at || v.at, v.at || w.at) };
    }
    return normalize({ v: 1, heard: both('heard'), done: both('done'), said: both('said'), news: both('news'), wait: both('wait'), on, ask: { ...x.ask, ...y.ask },
      later: Object.fromEntries([...Object.entries(x.later), ...Object.entries(y.later)].map(([id]) => [id, Math.max(x.later[id] || 0, y.later[id] || 0)])),
      track: y.track || x.track, barOff: y.barOff, next: Math.max(x.next, y.next), trip: x.trip || y.trip });
  }

  // ---- Who may come. s: the save. A new player is left alone until the first set of the main quest is over, or was stopped, and until cruises are open (state.paced, D.FEATURE_LEVEL).
  const gate = s => (!s.paced || s.open?.all === true || !!s.open?.feats?.includes('trip')) && !!(s.guide?.done || s.guide?.off || s.guide?.at?.[0] >= 5);
  const open = s => Object.keys(s.quests.on).length + Object.keys(s.quests.ask).length < MOST;
  const known = (q, id) => q.done.includes(id) || !!q.on[id] || !!q.ask[id] || q.wait.includes(id);
  const bossesWon = s => g.RIFT_ADVENTURE?.bossesBeaten(s.bestTimes || {}) || 0;
  function meets(s, quest) {
    const c = quest.start, q = s.quests;
    return (!c.heard || q.heard.includes(quest.id)) && (!c.item || (s.discoveredItems || []).includes(c.item) || (s.rares || []).includes(c.item))
      && (!c.level || (s.floor || 0) + 1 >= c.level) && (!c.rep || s.rep >= c.rep) && (!c.boss || bossesWon(s) > 0) && (!c.recipes || (s.urUnlocked || []).length >= c.recipes)
      && (!c.done || q.done.includes(c.done)) && (!c.regular || (s.regulars?.[c.regular[0]]?.days || 0) >= c.regular[1]);
  }
  const ask = (s, id, now, card) => { const q = s.quests; q.wait = q.wait.filter(x => x !== id); q.ask[id] = { at: now, card }; q.next = slot(now) + 1; };
  // What the diner itself brings: every quest whose time has come goes to the queue, and at most one of the queue comes in six hours.
  // True when something changed.
  function check(s, now) {
    const q = s.quests;
    let changed = false;
    for (const quest of LIST) if (!quest.start.cruise && !known(q, quest.id) && meets(s, quest)) { q.wait.push(quest.id); changed = true; }
    if (!gate(s) || !open(s) || slot(now) < q.next) return changed;
    const id = q.wait.find(x => byId[x] && !(q.later[x] > now));
    if (!id) return changed;
    ask(s, id, now, 0);
    return true;
  }
  // A story was heard to its last piece. live: in the own diner, where its card can follow at once.
  function heard(s, id, now, live) {
    const q = s.quests, quest = byId[id];
    if (!q.heard.includes(id)) q.heard.push(id);
    if (!quest?.start.heard || q.done.includes(id) || q.on[id] || q.ask[id] || !meets(s, quest)) return false;
    if (live && gate(s) && open(s) && slot(now) >= q.next && !(q.later[id] > now)) { ask(s, id, now, 1); return true; }
    if (!q.wait.includes(id)) q.wait.push(id);
    return false;
  }
  // Something was done out on a cruise ('fight', 'trader', 'ruin', 'chest', 'catch:sea'). At most one quest begins on a trip. Its id, or null.
  function cruise(s, kind, now) {
    const q = s.quests;
    if (!gate(s) || q.trip || !open(s)) return null;
    const quest = LIST.find(x => x.start.cruise && (x.start.cruise === kind || x.start.cruise === kind.split(':')[0]) && !known(q, x.id) && meets(s, x));
    if (!quest) return null;
    q.trip = true;
    q.ask[quest.id] = { at: now, card: 0 };
    return quest.id;
  }
  function accept(s, id, now) {
    const q = s.quests;
    if (!q.ask[id]) return false;
    delete q.ask[id]; delete q.later[id];
    q.on[id] = { step: 0, n: 0, at: now };
    q.news.push(id);
    return true;
  }
  // 「以后再说」: to the end of the queue, and not before a day.
  function postpone(s, id, now) {
    const q = s.quests;
    if (!q.ask[id]) return false;
    delete q.ask[id];
    q.wait = [...q.wait.filter(x => x !== id), id];
    q.later[id] = now + LATER;
    return true;
  }

  // ---- The steps.
  const stepOf = (s, id) => byId[id]?.steps[s.quests.on[id]?.step] || null;
  const taken = s => Object.keys(s.quests.on).filter(id => byId[id]).sort((a, b) => s.quests.on[a].at - s.quests.on[b].at);
  const cruising = s => taken(s).filter(id => stepOf(s, id));
  // The one a scan looks for: the one the player picked, else the one taken first.
  const target = s => cruising(s).includes(s.quests.track) ? s.quests.track : cruising(s)[0] || '';
  // One thing of the current step was done at its marked rift. Null when it was not that step, else the line of the result card.
  function advance(s, id, kind) {
    const step = stepOf(s, id), rec = s.quests.on[id];
    if (!step || step.do !== kind) return null;
    if (++rec.n < (step.n || 1)) return { part: rec.n, of: step.n };
    rec.n = 0; rec.step++;
    if (!s.quests.news.includes(id)) s.quests.news.push(id);
    return { line: t(step.done), step: rec.step, total: byId[id].steps.length };
  }
  // The thanks were read to the end.
  function thanked(s, id) {
    const q = s.quests;
    if (!q.on[id] || stepOf(s, id)) return false;
    delete q.on[id];
    q.done.push(id);
    if (!q.news.includes(id)) q.news.push(id);
    if (q.track === id) q.track = '';
    return true;
  }

  // ---- Visits. 'thanks' first: that one was promised. An ask with a card of its own needs no visit.
  const thanksDue = s => taken(s).filter(id => !stepOf(s, id));
  const person = (id, kind) => ({ id, kind, who: byId[id][kind].who });
  function visitor(s) {
    const due = thanksDue(s)[0];
    if (due) return person(due, 'thanks');
    const id = Object.keys(s.quests.ask).find(x => byId[x] && !s.quests.ask[x].card);
    return id ? person(id, 'ask') : null;
  }
  // 「今日来访」: whoever comes to say thanks, and whoever is waiting to ask and was not tapped yet.
  const visits = (s, now) => [...thanksDue(s).map(id => person(id, 'thanks')),
    ...Object.entries(s.quests.ask).filter(([id, a]) => byId[id] && !a.card).map(([id]) => person(id, 'ask'))];

  // ---- What people say afterwards. key: a picture, or staff_waiter / staff_chef. The lines of every quest done, and which were never said a first time.
  const memory = (s, key) => s.quests.done.filter(id => byId[id]?.memory[key]).map(id => ({ id: id + ':' + key, rows: byId[id].memory[key], first: !s.quests.said.includes(id + ':' + key) }));

  g.RIFT_QUESTS = { LIST, byId, t, MOST, fresh, normalize, merge, gate, check, heard, cruise, accept, postpone, stepOf, taken, cruising, target, advance, thanked, visitor, visits, thanksDue, memory };
})(typeof window !== 'undefined' ? window : globalThis);
