// Run from the game root: node tests/quests.cjs
// Cruise quests: who may come and when, three at most and one in six hours, steps that survive everything, two saves put together,
// the same count at every way in, and a visit that walks in, is tapped and read to the end. The real game and renderer (tests/scene.cjs).
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const boot = require('./scene.cjs');
const json = x => JSON.parse(JSON.stringify(x)), HOUR = 3600000, noon = Date.parse('2027-01-05T04:00:00Z');   // 12:00 in UTC+8, the start of a six-hour slot

const FILES = ['data', 'items-extra', 'recipes-ur', 'talk-people', 'talk-diner', 'talk-stories', 'talk', 'quests', 'iso-scene', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app'];
const EXPOSE = 'setView: (edit, offline) => { editMode = edit; away = offline; }, tableVacant, vacantTables, say: id => window.RIFT_TALK.say({ id, role: "pass" }, {}, { talk: () => ({ dishes: [] }) }).text, markQuestHoles, questDone, questTick, questPage, questRecord, questHeader, questGo, questGoLabel, questVisitsHtml, bindQuestVisits, questVisitor, paintQuests, pickQuest, winAmbush, loseAmbush, ambushProfile, threats, enterRiftHole, finishReturnCruise, openQuestList, mergeSaves: (a, b) => QU.merge(a, b), holes: h => { riftHoles = h; mode = "holes"; }, ask: f => { ASK.sure = f; }, getMode: () => mainMode, get QU() { return QU; }, get G() { return window.RIFT_GAME; }, ';
let now = noon;
function game(save, { db, extra } = {}) {
  const g = boot(save, null, { files: FILES, expose: EXPOSE, db, before: { data: c => { c.wall = () => now; }, quests: c => extra && Object.assign(c.window.RIFT_TALK_STORIES, extra) } });
  g.get('coverScreen').classList.contains = () => true;   // the cover is gone
  g.get('stageBox').firstElementChild = { appendChild() {}, insertAdjacentHTML(_, html) { g.card += html; } };
  g.card = '';
  return g;
}
const ready = g => { g.state.guide = { ...g.state.guide, done: true }; };
// ---- 1. The data: written beside its story, both languages, and the two sample quests word for word as approved.
const first = game(), { QU } = first;
assert.deepEqual(json(QU.LIST.map(q => q.id).sort()), ['blank', 'penman', 'sea']);
for (const q of QU.LIST) {
  assert(q.title.length === 2 && q.steps.length >= 2 && q.ask.lines.length && q.thanks.lines.length, q.id);
  assert(Object.values(q.memory).flat().length >= 3, q.id + ': three lines of memory or more');
  for (const s of q.steps) assert(['catch', 'fight', 'chest', 'trader', 'ruin'].includes(s.do) && s.see.length === 2 && s.done.length === 2, q.id);
}
assert.equal(QU.byId.sea.ask.lines[0][0], '老板，你常出去巡航。路上要是有人见过戴草帽的爷爷，能不能帮我问问他往哪里走了？');
assert.equal(QU.byId.blank.found[0], '强盗身上掉出一张手抄的地图。北边山谷那一块，有一行字被刀刮过。');
assert.equal(QU.byId.blank.thanks.lines.length, 4); assert.equal(QU.byId.sea.thanks.lines.length, 5);

// ---- 2. An old save is not flooded: what this device heard is taken over once, and one quest comes in six hours.
{
  const made = game(), old = json(made.state); delete old.quests; old.guide.done = true;
  const db = { rift_talk_v1: JSON.stringify({ told: { sea: 99, penman: 99, letters: 2 } }) };
  now = noon; const g = game(old, { db });
  assert.deepEqual(json(g.state.quests.heard).sort(), ['penman', 'sea']); assert.deepEqual(json(g.state.quests.on), {});
  g.questTick();
  assert.equal(Object.keys(g.state.quests.ask).length, 1, 'one at a time'); assert.equal(g.state.quests.wait.length, 1);
  assert.equal(Object.values(g.state.quests.ask)[0].card, 0, 'no card out of nowhere: somebody comes');
  for (let h = 0; h < 5; h++) { now += HOUR; g.questTick(); }
  assert.equal(Object.keys(g.state.quests.ask).length, 1);
  now = noon + 6 * HOUR; g.questTick();
  assert.equal(Object.keys(g.state.quests.ask).length, 2, 'the next one, six hours on');
  // Nothing before the first set of the main quest is over; after 「不需要指引」 it is.
  const young = game(); young.state.quests.heard = ['sea']; young.questTick(); assert.deepEqual(json(young.state.quests.ask), {});
  young.state.guide.off = true; young.questTick(); assert(young.state.quests.ask.sea);
}

// ---- 3. Heard to the end in the own diner: the card follows. 「以后再说」 puts it off for a day, to the back of the queue.
(async () => {
  now = noon;
  const g = game(); ready(g);
  let answer = false; const asked = []; g.ask(o => { asked.push(o); return Promise.resolve(answer); });
  g.G.questHeard('sea', true); assert.equal(g.state.quests.ask.sea.card, 1);
  g.questTick(); await null; await null;
  assert.equal(asked.length, 1); assert.equal(asked[0].title, '草帽爷爷在哪里'); assert.equal(asked[0].yes, '接下'); assert.equal(asked[0].no, '以后再说'); assert(asked[0].text.includes('戴草帽的爷爷'));
  assert(!g.state.quests.ask.sea && g.state.quests.wait.includes('sea'));
  now += 12 * HOUR; g.questTick(); assert(!g.state.quests.ask.sea, 'not before a day');
  now += 13 * HOUR; g.questTick(); assert(g.state.quests.ask.sea, 'and then again');
  g.state.quests.ask.sea.card = 1; answer = true; g.questTick(); await null; await null;
  assert.deepEqual(json(g.state.quests.on.sea).step, 0);
  // Visited diner: heard counts, but no card there.
  g.G.questHeard('penman', false); assert(!g.state.quests.ask.penman && g.state.quests.wait.includes('penman'));

  // ---- 4. Three at most, the others wait. A fourth quest takes nothing but its story entry.
  {
    const quest = { title: '试一件 | A test', start: { level: 1 }, ask: { who: 7, text: '问。 | Ask.' }, steps: [{ do: 'chest', see: '看。 | See.', done: '好。 | Done.' }], thanks: { who: 8, text: '谢。 | Thanks.' }, memory: {} };
    const extra = Object.fromEntries(['x1', 'x2', 'x3', 'x4'].map(id => [id, { who: [7], text: '一。 | One.', quest }]));
    now = noon; const many = game(undefined, { extra }); ready(many);
    for (let i = 0; i < 8; i++) { many.questTick(); for (const id of Object.keys(many.state.quests.ask)) many.QU.accept(many.state, id, now); now += 6 * HOUR; }
    assert.equal(Object.keys(many.state.quests.on).length, 3); assert.equal(many.state.quests.wait.length, 1);
    const page = many.questPage(); assert(page.includes('进行中') && page.includes('身上满 3 条，空出来就来'));
    assert(!page.includes('quest-divider'));
    const finished = Object.keys(many.state.quests.on)[0];
    const saved = many.state.quests.on[finished];
    delete many.state.quests.on[finished]; many.state.quests.done.push(finished);
    const mixed = many.questPage();
    assert(mixed.indexOf('进行中') < mixed.indexOf('quest-divider') && mixed.indexOf('quest-divider') < mixed.indexOf('已完成的委托'));
    assert(mixed.includes('data-qread="' + finished + '"'));
    many.state.quests.done.pop(); many.state.quests.on[finished] = saved;
    assert.equal(many.G.quests && many.QU.cruise(many.state, 'fight', now), null, 'no room, nothing begins on a cruise either');
  }

  // ---- 5. From a cruise: winning a raid brings the map, once a trip; and somebody comes about it.
  {
    now = noon; const c = game(); ready(c);
    c.state.cruiseActive = true;
    assert(c.questDone('fight').includes('手抄的地图'));
    assert(c.state.quests.ask.blank && c.state.quests.trip);
    assert.equal(c.questVisitor().who, 17, 'the map robot comes');
    assert.equal(c.questDone('fight'), '', 'once');
  }

  // ---- 6. The steps: a marked rift takes an ordinary one's place; losing, going home and an emptied box lose nothing.
  const hole = (id, portalType = 'rift') => ({ id, portalType, kind: portalType === 'rift' ? 'item' : portalType, level: 1, cat: 'meat', tierInfo: g.D.TIERS[0], color: '#fff', worldPos: [0, 0, -1], baseDist: 1,
    itemTarget: { isMerchant: false, level: 1, itemId: 'rotten_beef', tier: 0, def: g.D.ITEMS.rotten_beef, tInfo: g.D.TIERS[0] } });
  const marked = (opts = {}) => { const holes = [hole('a'), hole('b'), hole('c')]; g.markQuestHoles(holes, { level: 1, picked: new Set(), ...opts }); return holes; };
  g.state.cruiseActive = true; g.state.quests.trip = true;
  assert(marked({ overdrive: true }).every(h => !h.quest) && marked({ lesson: true }).every(h => !h.quest), 'never in a burst or the lesson scan');
  let holes = marked();
  assert.equal(holes.filter(h => h.quest).length, 1); assert(!holes[0].quest, 'not the first rift');
  assert.equal(holes[1].portalType, 'merchant', 'step 1: a trader');
  assert.equal(g.questDone('fight', 'sea'), '', 'the wrong deed counts for nothing');
  assert(g.questDone('trader', 'sea').includes('第 1 步完成，共 3 步'));
  holes = marked(); assert.equal(holes[1].itemTarget.def.cat, 'sea', 'step 2: something from the water'); assert.equal(holes[1].itemTarget.quest, 'sea');
  assert(g.questDone('catch:sea', 'sea').includes('老花眼镜'));
  holes = marked(); assert.equal(holes[1].kind, 'ambush');
  g.holes(holes); g.enterRiftHole('b');
  assert.equal(g.state.ambush.quest, 'sea'); assert.equal(g.state.ambush.enemy, 0, 'the monster of the step');
  g.loseAmbush(g.threats[0]); assert.equal(g.state.quests.on.sea.step, 2, 'lost: the step waits');
  g.finishReturnCruise(); assert.equal(g.state.quests.on.sea.step, 2, 'and so it does after going home with a cleared box');
  g.state.cruiseActive = true;
  holes = marked(); g.holes(holes); g.enterRiftHole('b');
  g.winAmbush({ battle: { spent: 1000, maxCombo: 1, hits: 3, misses: 0 }, tInfo: { par: 9 }, rewards: g.ambushProfile(1).rewards, enemy: g.threats[0] });
  assert.equal(g.state.quests.on.sea.step, 3); assert(g.card.includes('第 3 步完成，共 3 步') && g.card.includes('布条'), g.card);
  assert.deepEqual(json(g.QU.cruising(g.state)), []);

  // ---- 7. Every way in says the same number.
  {
    g.QU.accept(g.state, (g.state.quests.ask.blank = { at: now, card: 0 }, 'blank'), now + 9e8);
    g.state.quests.wait = []; g.state.quests.ask.penman = { at: now, card: 0 }; g.QU.accept(g.state, 'penman', now + 9e8 + 1);
    g.paintQuests(true); g.openQuestList();
    const count = html => (html.match(/class="quest-line/g) || []).length;
    assert.equal(g.get('arQuestPill').textContent, '委托 2');
    assert(g.get('cruiseQuests').innerHTML.includes('这趟可以办 2 件事')); assert.equal(count(g.get('cruiseQuests').innerHTML), 2);
    assert.equal(count(g.get('arQuestList').innerHTML), 2);
    const page = g.questPage(); assert.equal(count(page), 3, 'two to do, one that waits for its thanks'); assert(page.includes('回店内 · 等草帽爷爷上门') && page.includes('data-qvisit="sea"') && page.includes('叫来') && page.includes('去巡航 · 打赢带标记的遇袭'));
    assert.equal(g.G.quests.auto().id, 'sea', 'the bar: the one taken first'); g.pickQuest('penman'); assert.equal(g.G.quests.picked().id, 'penman'); assert.equal(g.QU.target(g.state), 'penman');
    g.state.lessons.on = 'x'; g.pickQuest('penman'); assert(!g.state.lessons.on, 'one place on the bar');
    g.G.quests.unpick(); assert.equal(g.G.quests.picked(), null); assert.equal(g.G.quests.auto(), null, '✕ takes the bar away'); assert(g.state.quests.on.penman, 'and keeps the quest');
    const visits = g.questVisitsHtml(); assert(visits.includes('草帽爷爷 · 来道谢') && visits.includes('你在店里时会来'));
    // Ongoing quest rows open their clue/story record without leaking thanks early.
    assert(page.includes('data-qread="penman"') && page.includes('data-qread="sea"'));
    const rec = g.questRecord('sea');
    assert(rec.includes(QU.byId.sea.ask.lines[0][0]) && rec.includes('当前目标') && rec.includes('quest-place-tag') && rec.includes('店内') && rec.includes('回到餐厅店内') && !rec.includes(QU.byId.sea.thanks.lines[0][0]), 'ongoing thanks record shows diner place badge and guide without thanks');
    g.state.quests.on.penman = { step: 1, n: 0, at: 1 };
    const penRec = g.questRecord('penman');
    assert(penRec.includes('已查到的线索') && penRec.includes('巡航') && penRec.includes('前往巡航扫描裂隙') && penRec.includes(QU.t(QU.byId.penman.steps[0].done)) && penRec.includes(QU.t(QU.byId.penman.steps[1].see)), 'ongoing record shows completed step clue and next clue');
    delete g.state.quests.on.penman;
    g.state.quests.on.blank = { step: 2, n: 0, at: 2 };
    const ruinRec = g.questRecord('blank');
    assert(ruinRec.includes('巡航 › 遗迹') && ruinRec.includes('遗迹并走完'), 'ruin step shows ruin location badge');
    assert.equal(g.questGoLabel('blank'), '去巡航');
    assert.equal(g.questGoLabel('sea'), '回店内叫来');
    g.questGo('blank');
    assert.equal(g.getMode(), 'ar', 'questGo for cruise step switches to cruise mode');
    assert.equal(g.state.quests.track, 'blank', 'questGo tracks the quest');
    g.questGo('sea');
    assert.equal(g.getMode(), 'rest', 'questGo for thanks step returns to diner');
    delete g.state.quests.on.blank;
    g.state.quests.ask.blank = { at: now, card: 0 };
    const withAsk = g.questPage();
    assert(withAsk.includes('正在找你') && withAsk.includes('店内 · 点此叫来对话') && withAsk.includes('data-qvisit="blank"'), 'waiting ask appears in quest tab with diner hint');
    delete g.state.quests.ask.blank;
  }

  // ---- 8. Two saves put together: nothing done or heard is lost, the further step wins.
  {
    const a = { ...QU.fresh(), heard: ['sea'], on: { penman: { step: 1, n: 0, at: 5 } }, done: ['blank'], said: ['blank:17'] };
    const b = { ...QU.fresh(), heard: ['penman'], on: { penman: { step: 0, n: 0, at: 3 }, blank: { step: 2, n: 0, at: 1 } }, wait: ['sea', 'blank'] };
    for (const m of [QU.merge(a, b), QU.merge(b, a)]) {
      assert.deepEqual(json(m.heard).sort(), ['penman', 'sea']); assert.equal(m.on.penman.step, 1); assert.equal(m.on.penman.at, 3);
      assert(!m.on.blank && !m.wait.includes('blank'), 'done stays done'); assert.deepEqual(json(m.done), ['blank']); assert.deepEqual(json(m.wait), ['sea']);
    }
    assert.deepEqual(json(QU.normalize({ done: ['from_a_newer_version'], on: 'x' }).done), ['from_a_newer_version']);
    assert(fs.readFileSync('src/app/C0-account-gm.js', 'utf8').includes('QU.merge('), 'the account merges the quests');
  }

  // ---- 9. The visit: it walks in, can be tapped, and counts only when read to the end. At a free table they sit; with none free they stand at the counter.
  // turn: which way the tables stand; 2 puts the stool where the sitter is seen from behind.
  async function call(who, id, { full = false, turn = 0 } = {}) {
    now = noon;
    const v = game(); ready(v); v.state.floor = 3;
    const Q = v.QU, lines = Q.byId[id].thanks.lines.map(l => l[0]);
    v.state.quests.on[id] = { step: Q.byId[id].steps.length, n: 0, at: 1 };
    for (const n of v.state.layout) if (n.id === 'f_scrap_table') n.rot = turn;
    if (full) v.state.dirtyTables = [0, 1, 2, 3, 4, 5, 6, 7];
    await v.open();
    // The sitting picture of each and its column: sit.png for the diner's guests, sit-walkers.webp for the people of the street.
    const sheet = who > 15 ? 'travelers.webp' : 'people.png', seat = !full, [sitSheet, sitCol] = { 14: ['sit.png', 4], 5: ['sit-walkers.webp', 0], 17: ['sit-walkers.webp', 1] }[who];
    let far = 0, sat = 0;
    let seen = null;
    for (let i = 0; i < 900; i++) {
      v.frames(1);
      if (v.calls.some(c => c[0] === sitSheet && c[1] === sitCol * 200)) { sat++; if (v.calls.some(c => c[0] === 'sit-feet.webp')) far++; }
      const hit = v.calls.filter(c => c.at?.[0] && (seat ? (c[0] === sitSheet && c[1] === sitCol * 200) : (c[0] === sheet && (who > 15 ? c[1] === (who - 16) * 400 || c[1] === (who - 16) * 400 + 200 : c[1] === who % 8 * 200) && (who > 15 || Math.floor(c[2] / 400) === Math.floor(who / 8))))).at(-1);
      if (hit) seen = hit;
    }
    assert(seen, who + ': ' + (seat ? 'sits down' : 'is in the diner'));
    assert(full ? !sat : sat, who + (full ? ': no free table, stands' : ': sits'));
    assert.equal(far > 0, seat && turn === 2, who + ': the far foot from behind only');
    if (seat) {
      assert(!v.tableVacant(0), 'a seated visitor cannot share a stool with a paying guest');
      assert(!v.vacantTables().includes(0), 'new arrivals must bypass the visitor');
      v.setView(true, false);
      assert(v.tableVacant(0), 'a hidden visitor must not tie up a table during editing');
      v.setView(false, true);
      assert(v.tableVacant(0), 'offline calculations must not reserve a table for a frozen visitor');
      v.setView(false, false);
    }
    const canvas = v.get('restCanvas'), tap = () => {
      const [x, y] = seen.at, m = seen.m, e = { pointerId: 1, isPrimary: true, button: 0, clientX: (m[0] * x + m[4]) * 390 / canvas.width, clientY: (m[3] * (y - 60) + m[5]) * 585 / canvas.height, target: canvas, preventDefault() {} };
      canvas.on.pointerdown(e); canvas.on.pointerup(e); v.said.length = 0; v.frames(2);
    };
    // The bubble lies over the person once it is up: a tap on the person's feet goes on as well.
    const heard = () => lines.findIndex(l => v.said.join('').replace(/\s/g, '').includes(l.slice(0, 8)));
    tap(); assert.equal(heard(), 0, 'its own words, not a line of the street: ' + v.said.join(''));
    assert(!v.state.quests.done.includes(id), 'not done before the end');
    for (let n = 1; n < lines.length; n++) { tap(); assert.equal(heard(), n, 'piece ' + n + ': ' + v.said.join('')); }
    assert(v.state.quests.done.includes(id), who + ': read to the end'); assert(!v.state.quests.on[id]);
    return v;
  }
  const counter = await call(5, 'sea', { full: true });
  await call(17, 'blank', { full: true });
  await call(14, 'penman');
  await call(5, 'sea'); await call(17, 'blank');
  await call(5, 'sea', { turn: 2 }); await call(17, 'blank', { turn: 2 });
  // Afterwards they remember: the first tap is such a line, for the picture and for whoever is linked to it.
  {
    for (const who of [5, 2]) {
      const mine = QU.byId.sea.memory[who].map(l => l[0]);
      const line = counter.say(who); assert(mine.includes(line), who + ' remembers first: ' + line);
      assert(counter.state.quests.said.includes('sea:' + who));
    }
    let again = 0; for (let i = 0; i < 300; i++) { const line = counter.say(5); if (QU.byId.sea.memory[5].some(l => l[0] === line)) again++; }
    assert.equal(again, 1, 'the other line then takes its turn among the rest, without repeats: ' + again);
  }
  // Somebody who only asks goes by and never steps in; the map robot, brought by a find, comes in on purpose.
  {
    now = noon; const v = game(); ready(v); v.state.floor = 3; v.state.quests.ask.sea = { at: 1, card: 0 };
    assert.equal(v.questVisitor().passing, true); await v.open();
    const inside = []; let tile;
    for (let i = 0; i < 700 && v.questVisitor(); i++) { v.frames(1); for (const c of v.calls) if (c[0] === 'people.png' && c[1] === 2 * 200 && c[2] < 400 && c.at?.[0]) { tile = v.S.tileAt(c.at[0], c.at[1] - 4); if (tile) inside.push(tile.join()); } }
    assert.equal(v.questVisitor(), null, 'walked on'); assert.deepEqual(inside, [], 'never inside'); assert(v.state.quests.ask.sea, 'the asking waits');
    now += 2 * 60000; assert(v.questVisitor(), 'and comes by again');
    delete v.state.quests.ask.sea; v.state.quests.ask.blank = { at: 1, card: 0 }; assert.equal(v.questVisitor().passing, false);
  }
  // Explicitly summoning from 今日来访:
  // 1. Seated case: stays seated, no duplicate walker, tapping the seated guest speaks the quest line.
  {
    now = noon; const v = game(); ready(v); v.state.floor = 3; v.state.quests.ask.sea = { at: now, card: 0 };
    v.state.seats = [{ spriteId: 2, phase: 'eating', uid: 'seat-2' }];
    assert.equal(v.questVisitor(), null, 'unrequested visit waits when same sprite is seated');
    const btn = { dataset: { visit: 'sea' }, onclick: null };
    v.bindQuestVisits({ querySelectorAll: () => [btn] });
    btn.onclick();
    const called = v.questVisitor();
    assert(called && called.who === 2 && called.passing === false && called.direct === true, 'summoned visit enables direct mode');
    await v.open(); v.said.length = 0; v.frames(4);
    assert(v.said.includes('!'), 'summoned seated guest shows clear overhead marker');
    const seatedHits = v.calls.filter(c => c[0] === 'sit.png' && c[1] === 1 * 200 && c.at?.[0]);
    const standHits = v.calls.filter(c => c[0] === 'people.png' && c[1] === 2 * 200 && c[2] < 400 && c.at?.[0]);
    assert(seatedHits.length > 0 && standHits.length === 0, 'seated host stays seated with no duplicate walker');
    const hit = seatedHits.at(-1), [x, y] = hit.at, m = hit.m, canvas = v.get('restCanvas');
    const e = { pointerId: 1, isPrimary: true, button: 0, clientX: (m[0] * x + m[4]) * 390 / canvas.width, clientY: (m[3] * (y - 60) + m[5]) * 585 / canvas.height, target: canvas, preventDefault() {} };
    v.said.length = 0; canvas.on.pointerdown(e); canvas.on.pointerup(e); v.frames(2);
    assert(v.said.join('').includes(v.QU.byId.sea.ask.lines[0][0].slice(0, 8)), 'seated guest speaks quest line: ' + v.said.join(''));
  }
  // 2. Off-screen walk-in case: starts off-screen along the walkable sidewalk and walks inside to the boss (no teleport to the door).
  {
    now = noon; const v = game(); ready(v); v.state.floor = 3; v.state.quests.ask.sea = { at: now, card: 0 };
    const btn = { dataset: { visit: 'sea' }, onclick: null };
    v.bindQuestVisits({ querySelectorAll: () => [btn] });
    btn.onclick();
    const spriteInside = () => v.calls.some(c => c[0] === 'people.png' && c[1] === 2 * 200 && c[2] < 400 && c.at?.[0] && v.S.tileAt(c.at[0], c.at[1] - 4));
    await v.open(); v.frames(1);
    assert(!spriteInside(), 'summoned visitor starts outside the door and walks in (no teleport)');
    v.frames(450);
    assert(spriteInside(), 'summoned visitor walks inside to the boss');
    v.said.length = 0; v.frames(2);
    assert(v.said.includes('!'), 'summoned walking visitor shows clear overhead marker');
  }
  // 3. Ambient (unrequested) quest visitor shows NO overhead marker.
  {
    now = noon; const v = game(); ready(v); v.state.floor = 3; v.state.quests.ask.sea = { at: now, card: 0 };
    await v.open(); v.said.length = 0; v.frames(4);
    assert(!v.said.includes('!'), 'ambient quest visitor stays subtle without overhead marker');
  }
  // Left alone it goes home, and comes back later.
  {
    now = noon; const v = game(); ready(v); v.state.quests.on.sea = { step: 3, n: 0, at: 1 };
    assert(v.questVisitor()); await v.open(); v.frames(3000);
    assert.equal(v.questVisitor(), null, 'gone home'); now += 2 * 60000; assert(v.questVisitor(), 'back again'); assert(v.state.quests.on.sea);
    v.state.shut = true; assert.equal(v.questVisitor(), null, 'not while the diner is closed');
  }
  // 4. Compact quest-giver header for ongoing and done quests.
  {
    now = noon; const h = game(); ready(h);
    h.state.quests.on.sea = { step: 1, n: 0, at: 1 };
    const onHead = h.questHeader('sea');
    assert(onHead && onHead.giver.includes('粉发姑娘') && onHead.giver.includes('进行中 2/3') && onHead.giver.includes('quest-giver-tag on'), 'ongoing quest header');
    h.state.quests.done = ['penman'];
    const doneHead = h.questHeader('penman');
    assert(doneHead && doneHead.giver.includes('白机器人') && doneHead.giver.includes('已帮过') && doneHead.giver.includes('quest-giver-tag done'), 'done quest header');
  }
  console.log('Quests passed: ' + QU.LIST.length + ' quests, gate, queue, steps, merge, four ways in, visits and memory');
})().catch(e => { console.error(e); process.exit(1); });
