  const { questFace, questTitle, questGiver, questBar, pickQuest, markQuestHoles, questDone, questTrip, paintQuests, openQuestList, questPage, questRecord, questHeader, questStatus, questGo, questGoLabel, seeQuestNews, summonVisitor, questVisitsHtml, bindQuestVisits, questVisitor, visitorLeft, questTold, questHeard, questSaid, questTick } = (() => {
  // ---- Cruise quests on screen. Rules and the record: quests.js. Every place that shows them reads state.quests through here:
  // the task page (lessons.js), the cruise key and its list, the departure card, the task bar (guide.js), 今日来访 and the live view.
  const QUEST_NAMES = [_t('老矿工'), _t('粉发姑娘'), _t('白机器人'), _t('紫斗篷'), _t('草帽爷爷'), _t('雨衣孩子'), _t('修车姐姐'), _t('飞行员'), _t('织披风的人'), _t('包头巾商人'), _t('送货机器人'), _t('辫子女孩'), _t('朋克青年'), _t('披肩奶奶'), _t('宇航员'), _t('黄围巾养花人'), _t('地图机器人')];   // by picture, from 1
  const questName = who => QUEST_NAMES[who - 1] || '';
  // The head of a picture: 1 to 15 stand in people.png, 16 and 17 in travelers.webp.
  const questFace = (who, size = 34) => who > 15
    ? `<span class="face far" aria-hidden="true" style="--s:${size}px;--c:${(who - 16) * 2};--r:0"><i></i></span>`
    : `<span class="face" aria-hidden="true" style="--s:${size}px;--c:${who % 8};--r:${who < 8 ? 0 : 2}"><i></i></span>`;
  const questTitle = id => QU.t(QU.byId[id].title), questGiver = id => QU.byId[id].ask.who;
  const QUEST_CATS = { meat: _t('肉类'), sea: _t('水产'), plant: _t('菌植'), season: _t('调味'), junk: _t('杂物') };
  function questPlace(id) {
    const s = QU.stepOf(state, id);
    if (!s) return _t('店内');
    if (s.do === 'ruin') return _t('巡航 › 遗迹');
    if (s.do === 'trader') return _t('巡航 › 旅商');
    if (s.do === 'chest') return _t('巡航 › 宝箱');
    return _t('巡航');
  }
  function questNext(id) {
    const s = QU.stepOf(state, id);
    if (!s) return _t`回店内 · 等${questName(QU.byId[id].thanks.who)}上门`;
    if (s.do === 'catch') return s.cat ? _t`去巡航 · 捕获带标记的${QUEST_CATS[s.cat]}` : _t('去巡航 · 捕获带标记的素材');
    return { trader: _t('去巡航 · 找带标记的旅商'), fight: _t('去巡航 · 打赢带标记的遇袭'), chest: _t('去巡航 · 撬开带标记的宝箱'), ruin: _t('去巡航 › 遗迹 · 走完带标记的遗迹') }[s.do];
  }
  function questGuide(id) {
    const s = QU.stepOf(state, id);
    if (!s) return _t`回到餐厅店内，等${questName(QU.byId[id].thanks.who)}上门道谢，也可以直接叫来。`;
    if (radarOn()) {
      if (s.do === 'catch') return s.cat ? _t`开车去巡航，扫描附近，挑带头像的那道${QUEST_CATS[s.cat]}回音，抓到它。` : _t('开车去巡航，扫描附近，挑带头像的那道回音，抓到它。');
      return { trader: _t('开车去巡航，扫描附近，挑带头像的那道回音，找到旅商并进店交易。'), fight: _t('开车去巡航，扫描附近，挑带头像的那道回音，打赢那里的敌人。'), chest: _t('开车去巡航扫描，宝箱的回音会带着头像，开过去撬开它。'), ruin: _t('开车去巡航，扫描附近，挑带头像的那道回音，走完那处遗迹。') }[s.do];
    }
    if (s.do === 'catch') return s.cat ? _t`前往巡航扫描裂隙，找到带头像标记的${QUEST_CATS[s.cat]}裂隙并捕获。` : _t('前往巡航扫描裂隙，找到带头像标记的裂隙并捕获。');
    return { trader: _t('前往巡航扫描裂隙，找到带头像标记的旅商并进店交易。'), fight: _t('前往巡航扫描裂隙，进入带头像标记的遇袭裂隙并打赢。'), chest: _t('前往巡航扫描裂隙，找到带头像标记的金色宝箱并撬开。'), ruin: _t('前往巡航扫描裂隙，进入带头像标记的遗迹并走完。') }[s.do];
  }
  function questNo(id) { const n = QU.byId[id].steps.length; return `${Math.min(state.quests.on[id].step + 1, n)}/${n}`; }
  const questCruising = () => QU ? QU.cruising(state) : [];

  // ---- The task bar: the one the player picked, else the one taken first (guide.js decides which of the three kinds shows).
  const questBar = id => ({ id, title: questTitle(id), no: questNo(id), text: _t`下一步：${questNext(id)}` });
  function pickQuest(id) {
    if (!state.quests.on[id]) return;
    state.quests.track = id; state.quests.barOff = false;
    delete state.lessons.on;                                               // one place on the bar: the later pick takes it
    saveState(); paintQuests(true); paintRadar();
    if (QU.stepOf(state, id)) toast(mainMode === 'ar' ? _t`下一次扫描会出现${questMarkName(id)}` : _t`已追踪：去巡航扫描会出现${questMarkName(id)}`);
  }
  function questMarkName(id) {
    const s = QU.stepOf(state, id);
    return { trader: _t('带标记的旅商'), fight: _t('带标记的遇袭'), catch: _t('带标记的素材'), chest: _t('带标记的宝箱'), ruin: _t('带标记的遗迹') }[s.do];
  }

  // ---- Out on a cruise. A marked rift takes the place of an ordinary one and pays the same.
  function markQuestHoles(holes, { overdrive, lesson, level, picked }) {
    closeQuestList();
    if (!QU || overdrive || lesson) return;
    const id = QU.target(state), step = id && QU.stepOf(state, id);
    if (!step) return;
    // Never the first rift, and never the golden one of a chest.
    const spare = holes.slice(1).find(h => h.portalType === 'rift') || (holes[0].portalType === 'rift' ? holes[0] : null);
    let hole = step.do === 'trader' ? holes.find(h => h.portalType === 'merchant') : step.do === 'ruin' ? holes.find(h => h.portalType === 'ruin')
      : step.do === 'chest' ? holes.find(h => h.portalType === 'chest') : null;
    if (!hole) {
      if (step.do === 'chest' || !spare) return;                            // no chest is added for a quest: the next one that comes
      hole = spare;
      if (step.do === 'trader') Object.assign(hole, { portalType: 'merchant', kind: 'merchant', color: '#ff9a5c' });
      if (step.do === 'ruin') Object.assign(hole, { portalType: 'ruin', kind: 'ruin', color: '#c96bff' });
      if (step.do === 'fight') hole.kind = 'ambush';
      if (step.do === 'catch' && step.cat) {
        const itemId = pickItemFromCat(step.cat, hole.itemTarget.tier, Math.floor(Math.random() * 1000000), picked), def = D.ITEMS[itemId];
        hole.cat = def.cat;
        hole.itemTarget = { isMerchant: false, level, itemId, tier: def.tier, def, tInfo: D.TIERS[def.tier] };
      }
    }
    hole.quest = id;
    if (hole.itemTarget && step.do === 'catch') hole.itemTarget.quest = id;
  }
  // One thing was done. kind: 'fight' | 'trader' | 'ruin' | 'chest' | 'catch' | 'catch:sea'. id: the quest of the marked rift, or none.
  // Returns the line for the result card, or ''.
  function questDone(kind, id) {
    if (!QU) return '';
    if (id) {
      const r = QU.advance(state, id, kind.split(':')[0]);
      if (!r) return '';
      saveState(); paintQuests(true);
      return r.line ? `<div class="quest-banner"><p>${r.line}</p><small>${_t`第 ${r.step} 步完成，共 ${r.total} 步`}</small></div>`
        : `<div class="quest-banner"><small>${_t`这一步 ${r.part}/${r.of}`}</small></div>`;
    }
    if (!state.cruiseActive) return '';
    const begun = QU.cruise(state, kind, Date.now());
    if (!begun) return '';
    saveState();
    const found = QU.byId[begun].found;
    return found ? `<div class="quest-banner"><p>${QU.t(found)}</p></div>` : '';
  }
  const questTrip = () => { if (QU) state.quests.trip = false; closeQuestList(); };

  // ---- The key above the lens and its list, and the block on the departure card.
  const questLine = id => `${questFace(questGiver(id), 30)}<span><b>${questTitle(id)} <em>${questNo(id)}</em></b><small>${questNext(id)}</small></span>`;
  let questPainted = '';
  function paintQuests(force) {
    if (!QU || !$('arQuestPill')) return;
    const list = questCruising(), now = list.map(id => id + state.quests.on[id].step).join() + '|' + QU.target(state);
    if (now === questPainted && !force) return;
    questPainted = now;
    $('arQuestPill').hidden = !list.length;
    $('arQuestPill').textContent = _t`委托 ${list.length}`;
    if (!list.length) closeQuestList();
    else if (!$('arQuestList').hidden) drawQuestList();
    const box = $('cruiseQuests');
    box.hidden = !list.length;
    box.innerHTML = list.length ? `<b>${_t`这趟可以办 ${list.length} 件事`}</b>` + list.slice(0, 4).map(id => `<div class="quest-line">${questLine(id)}</div>`).join('') : '';
  }
  function drawQuestList() {
    $('arQuestList').innerHTML = questCruising().slice(0, 4).map(id => `<button class="quest-line ${QU.target(state) === id ? 'on' : ''}" data-qpick="${id}">${questLine(id)}</button>`).join('');
    $('arQuestList').querySelectorAll('[data-qpick]').forEach(b => { b.onclick = () => { closeQuestList(); cue('tap'); pickQuest(b.dataset.qpick); }; });
  }
  function closeQuestList() { if ($('arQuestList')) { $('arQuestList').hidden = true; $('arQuestPill').setAttribute?.('aria-expanded', 'false'); } }
  function openQuestList() {
    if (!questCruising().length) return;
    drawQuestList(); $('arQuestList').hidden = false; $('arQuestPill').setAttribute?.('aria-expanded', 'true');
  }
  if (QU && $('arQuestPill')) {
    $('arQuestPill').onclick = () => { cue('tap'); if ($('arQuestList').hidden) openQuestList(); else closeQuestList(); };
    document.addEventListener('pointerdown', e => { if (!$('arQuestList').hidden && !e.target?.closest?.('#arQuestList,#arQuestPill,#guideBar')) closeQuestList(); });
  }

  // ---- The 委托 tab of the task page (lessons.js draws the page round it).
  function questPage() {
    const q = state.quests, now = Date.now(), going = QU.taken(state), full = going.length + Object.keys(q.ask).length >= QU.MOST;
    const asking = Object.entries(q.ask).filter(([id, a]) => QU.byId[id] && !a.card).map(([id]) => id);
    const waiting = q.wait.filter(id => QU.byId[id] && (full || q.later[id] > now)), done = q.done.filter(id => QU.byId[id]);
    const block = (title, rows) => rows.length ? `<section class="quest-zone"><h3>${title}</h3>${rows.join('')}</section>` : '';
    return (block(_t('正在找你'), asking.map(id => `<button class="quest-line visit-row" data-qvisit="${id}">${questFace(questGiver(id), 30)}<span><b>${questName(questGiver(id))} · ${_t('有事相托')}</b><small>${_t('店内 · 点此叫来对话')}</small></span></button>`))
      + block(_t`进行中（最多 ${QU.MOST} 条）`, going.map(id => `<div class="quest-line"><button class="quest-open" data-qread="${id}">${questLine(id)}</button>${QU.stepOf(state, id) ? `<button class="pill-btn ${q.track === id && !q.barOff ? 'ok' : 'amber'}" data-qtrack="${id}">${q.track === id && !q.barOff ? _t('追踪中') : _t('追踪')}</button>` : `<button class="pill-btn amber" data-qvisit="${id}">${_t('叫来')}</button>`}</div>`))
      + block(_t('等候'), waiting.map(id => `<div class="quest-line">${questFace(questGiver(id), 30)}<span><b>${questTitle(id)}</b><small>${full ? _t`身上满 ${QU.MOST} 条，空出来就来` : _t('过一阵子会再来')}</small></span></div>`))
      + (done.length && (asking.length || going.length || waiting.length) ? '<hr class="quest-divider">' : '')
      + block(_t('已完成的委托'), done.map(id => `<button class="quest-line" data-qread="${id}">${questFace(questGiver(id), 30)}<span><b>${questTitle(id)}</b><small>${_t('点开重读')}</small></span></button>`)))
      || `<p class="exp-note">${_t('现在没有人托你办事。在店里听客人讲故事，或出去巡航，会遇到。')}</p>`;
  }
  const questGoLabel = id => !state.quests.on[id] ? '' : QU.stepOf(state, id) ? _t('去巡航') : _t('回店内叫来');
  function questGo(id) {
    if (!state.quests.on[id]) return;
    if (!QU.stepOf(state, id)) { summonVisitor(id); return; }
    pickQuest(id); closeDrawer(); setMainMode('ar');
  }
  const questStatus = id => state.quests.on[id] ? _t`进行中 ${questNo(id)}` : _t('已帮过');
  function questHeader(id) {
    const who = questGiver(id), ongoing = !!state.quests.on[id];
    return { giver: `${questFace(who, 52)}<span class="quest-giver-info"><small>${_t('委托人')}</small><b>${questName(who)}</b></span><em class="quest-giver-tag ${ongoing ? 'on' : 'done'}">${questStatus(id)}</em>` };
  }
  // Everything that was said so far (ongoing: ask + completed clues + current goal; done: full record).
  function questRecord(id) {
    const q = QU.byId[id], part = (who, lines) => `<section class="quest-zone"><h3>${questFace(who, 26)} ${questName(who)}</h3>${lines.map(l => `<p>${QU.t(l)}</p>`).join('')}</section>`;
    const on = state.quests.on[id];
    if (on) {
      const did = q.steps.slice(0, on.step || 0), next = QU.stepOf(state, id);
      return `<section class="quest-zone"><h3>${_t('当前目标')}</h3><div class="quest-where"><span class="quest-place-tag">${questPlace(id)}</span><span>${questGuide(id)}</span></div>${next?.see ? `<p class="quest-clue">${QU.t(next.see)}</p>` : ''}</section>`
        + part(q.ask.who, q.ask.lines)
        + (did.length ? `<section class="quest-zone"><h3>${_t('已查到的线索')}</h3>${did.map(s => `<p class="quest-did">${QU.t(s.done)}</p>`).join('')}</section>` : '');
    }
    return part(q.ask.who, q.ask.lines) + `<section class="quest-zone">${q.steps.map(s => `<p class="quest-did">${QU.t(s.done)}</p>`).join('')}</section>` + part(q.thanks.who, q.thanks.lines);
  }
  function seeQuestNews() { if (QU && state.quests.news.length) { state.quests.news = []; saveState(); } }

  // ---- 今日来访, on the daily page (and summoned directly from the 委托 tab).
  function summonVisitor(id) {
    if (state.shut) { toast(_t('餐厅打烊中，开店后访客就会来')); return; }
    const v = QU.visits(state, Date.now()).find(x => x.id === id);
    visitorAway = 0; visitorFirst = id;
    closeDrawer();
    if (mainMode !== 'rest') setMainMode('rest');
    if (v) {
      const seated = state.seats.some(x => x && !x.me && x.spriteId === v.who);
      toast(seated ? _t`${questName(v.who)} 正在店里坐着，点带微闪的客人对话` : _t`${questName(v.who)} 正往你这边走来，点带微闪的人物对话`);
    }
  }
  function questVisitsHtml() {
    if (!QU) return '';
    const list = QU.visits(state, Date.now());
    if (!list.length) return '';
    const here = visitorOn?.id;
    return `<div class="rep-box"><span>${_t('今日来访')}</span></div><div class="visit-list">${list.map(v => `<button class="quest-line visit-row" data-visit="${v.id}">${questFace(v.who, 34)}<span><b>${questName(v.who)} · ${v.kind === 'thanks' ? _t('来道谢') : _t('有事相托')}</b><small>${here === v.id ? _t('正在门口') : _t('你在店里时会来')}</small></span></button>`).join('')}</div>`;
  }
  function bindQuestVisits(body) {
    body.querySelectorAll('[data-visit]').forEach(b => { b.onclick = () => summonVisitor(b.dataset.visit); });
  }

  // ---- The visitor of the live view, and the card with 「接下 / 以后再说」.
  let visitorOn = null, visitorAway = 0, visitorFirst = '', offerSnooze = 0;
  const VISIT_REST = 60000;   // gone home untapped: back after this long
  function questVisitor() {
    let v = null, asked = false;
    if (QU && !state.shut && !visitScene && Date.now() >= visitorAway) {
      v = QU.visitor(state);
      const picked = visitorFirst && QU.visits(state, Date.now()).find(x => x.id === visitorFirst);
      if (picked) { v = picked; asked = true; }
    }
    // Somebody of the same picture at a table or in the queue: an unrequested visit waits until they have left.
    if (v && !asked && [...state.seats, ...state.queue, ...state.guests].some(x => x && x.spriteId === v.who)) v = null;
    visitorOn = v;
    // Who only has something to ask goes by, looks in and walks on: the player is left to notice. Who comes to say thanks comes in,
    // and so does whoever a find on a cruise brought, or whoever the player explicitly summoned from 今日来访.
    return v && { uid: v.id + ':' + v.kind, who: v.who, quest: { id: v.id, kind: v.kind }, passing: !asked && v.kind === 'ask' && !QU.byId[v.id].start.cruise, direct: asked };
  }
  function visitorLeft() { visitorAway = Date.now() + VISIT_REST; visitorFirst = ''; }
  // Heard to the last piece.
  function questTold(id, kind) {
    visitorFirst = '';
    if (kind === 'ask') { if (state.quests.ask[id]) state.quests.ask[id].card = 1; }
    else if (QU.thanked(state, id)) { cue('upgrade'); visitorAway = Date.now() + 8000; }
    saveState(); paintQuests(true);
  }
  function questHeard(id, live) {
    if (!QU) return;
    QU.heard(state, id, Date.now(), live && !visitScene);
    saveState();
  }
  function questSaid(key) { if (QU && !state.quests.said.includes(key)) { state.quests.said.push(key); saveState(); } }
  // Nothing else is on the screen that the player has to answer.
  const questCalm = () => $('coverScreen').classList.contains('hidden') && mainMode === 'rest' && !windowUp() && !editMode && !visitScene && mode !== 'capture' && !adventure.busy()
    && $('awayCard').hidden !== false && !document.querySelector('.merchant-modal.open,.ask-modal.open') && !window.RIFT_STORY?.busy() && !restRenderer?.telling;
  function offerQuest() {
    const id = Object.keys(state.quests.ask).find(x => QU.byId[x] && state.quests.ask[x].card);
    if (!id || Date.now() < offerSnooze || !questCalm()) return;
    const q = QU.byId[id];
    cue('tap');
    ASK.sure({ title: QU.t(q.title), html: true, choose: true, cls: 'quest-offer', icon: questFace(q.ask.who, 64), yes: _t('接下'), no: _t('以后再说'),
      text: q.ask.lines.map(l => `<span class="quest-say">${QU.t(l)}</span>`).join('') }).then(answer => {
      if (answer === true) { if (QU.accept(state, id, Date.now())) toast(_t`接下了「${QU.t(q.title)}」`); }
      else if (answer === false) QU.postpone(state, id, Date.now());
      else offerSnooze = Date.now() + 30000;                                // shut without an answer: asked again in a little while
      saveState(); paintQuests(true);
    });
  }
  function questTick() {
    if (!QU || document.hidden || !$('coverScreen').classList.contains('hidden')) return;
    if (QU.check(state, Date.now())) saveState();
    // Whoever asks for something also writes, so that it is not missed: once for each quest (social.js keeps the ids).
    for (const id of Object.keys(state.quests.ask)) if (QU.byId[id] && window.RIFT_SOCIAL?.questLetter?.(id, _t`📜 ${questName(questGiver(id))}：${questTitle(id)}`, QU.byId[id].ask.lines.map(QU.t).join('\n') + '\n\n' + _t('在店里答应下来，就能出门去办。'))) saveState();
    paintQuests();
    offerQuest();
  }
  if (QU) setInterval(questTick, 500);

    return { questFace, questTitle, questGiver, questBar, pickQuest, markQuestHoles, questDone, questTrip, paintQuests, openQuestList, questPage, questRecord, questHeader, questStatus, questGo, questGoLabel, seeQuestNews, summonVisitor, questVisitsHtml, bindQuestVisits, questVisitor, visitorLeft, questTold, questHeard, questSaid, questTick };
  })();
