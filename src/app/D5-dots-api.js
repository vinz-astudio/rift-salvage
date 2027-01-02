  // ---- Red dots: things that wait for the player's next step, and every key on the way to them.
  // One list feeds both, so a key never shows a dot without a thing behind it. Only steps that can be taken right now count.
  // Each entry: [the thing (a CSS selector), ...the keys that lead to it].
  function todoList() {
    const out = [], REST = '#btnModeRest', TRIP = '#btnModeMap', FARM = '#btnFarm';
    // Nothing leads into a system that is still closed: a way through one of its keys is no way.
    const DOT_FEAT = { '#btnModeMap': 'trip', '#btnFarm': 'farm', '#btnMenu': 'kitchen', '#btnKitchen': 'kitchen', '#btnDaily': 'trip', '[data-page="menu:lab"]': 'lab', '[data-page="kitchen:tools"]': 'lab', '[data-page="rest:hire"]': 'staff', '[data-page="rest:crew"]': 'staff' };
    const add = (thing, ...keys) => keys.every(k => !DOT_FEAT[k] || featureOpen(DOT_FEAT[k])) && out.push([thing, ...keys]);
    const inWindow = (thing, win, page, scene = REST) => add(thing, ...(page ? [`[data-page="${win}:${page}"]`] : []), '#' + WINDOWS[win].key, scene);
    if (online.state === 'old') add('#accountModal [data-version]', '#btnAccount');
    // Diner
    if (dinerTrader) add('#traderYes', REST);
    // Nothing leads into a feature that is still closed (featureOpen).
    if (window.RiftCloud?.user && state.social?.requests?.length && featureOpen('friends')) add('[data-fyes]', '#meTabFriends', '#btnMe', REST);      // the friends key has its own red number
    if (featureOpen('rank') && window.RIFT_HONORS.isOpen(state)) for (const m of window.RIFT_HONORS.look(state, codexBook())) if (m.ready) add(`[data-claim="${m.id}"]`, '#meTabMarks', '#btnMe');
    if (featureOpen('event')) {
      if (window.RIFT_HONORS.of(state).prizes?.length) add('[data-eprize]', '#raidEvent', TRIP);
      for (const id of window.RIFT_EVENTS.waiting(state)) add(`[data-eclaim="${id}"]`, '#raidEvent', TRIP);
    }
    state.daily.quests.forEach((q, i) => { if (!q.claimed && q.prog >= q.target) inWindow(`[data-dq="${i}"]`, 'daily'); });
    const floor = D.FLOORS[state.floor + 1];
    if (window.RIFT_LESSONS?.ready) add('[data-qtab="lessons"]', '#btnLessons', REST);
    if (QU) {
      if (state.quests.news.length || Object.entries(state.quests.ask).some(([id, a]) => QU.byId[id] && !a.card)) add('[data-qtab="quest"]', '#btnLessons', REST);
      if (QU.visits(state, Date.now()).length) inWindow('.visit-row', 'daily');
    }
    // A story of the diner that is not read yet: its row on the pages that list the quest, and its place in the list of stories.
    if (window.RIFT_STORY?.unread().length) {
      add('#storyRow', '#btnLessons', REST); add('[data-qtab="main"]', '#btnLessons', REST); add('#storyRow', '[data-atab="guide"]', '#btnAccount');
      for (const id of window.RIFT_STORY.unread()) add(`[data-story="${id}"]`);
    }
    if (floorReady(floor)) inWindow('#btnExpand', 'rest', 'upg');
    for (const [key, u] of Object.entries(D.UPGRADES)) {
      const lv = state.upgrades[key];
      if (lv < u.max && state.gold >= Math.round(u.baseCost * Math.pow(u.mult, key === 'decor' ? lv : lv - 1))) inWindow(`[data-upg="${key}"]`, 'rest', 'upg');
    }
    // Staff without a shift never work. Staff who are worn out and still on duty lose loyalty until they quit.
    state.staff.forEach((e, i) => { if ((!e.shiftMorning && !e.shiftEvening) || (e.onDuty && e.stamina <= 0)) inWindow(`.staff-card:has([data-s-morn="${i}"])`, 'rest', 'crew'); });
    const selling = getActiveMenuDishes(), ready = [];
    for (const d of selling) {
      const lacks = dishMethods(d).filter(m => methodStations.has(m) && !bestStation(m));
      if (!lacks.length) { ready.push(d); continue; }
      inWindow(`.card-row:has([data-toggle-dish="${d.id}"])`, 'menu', 'price');
      for (const f of stationDefs.values()) if (stockOf(f.id) && f.methods.some(m => lacks.includes(m))) add(`#buildBody [data-card="${f.id}"]`, '[data-build="stove"]', '#btnEditLayout', REST);
    }
    if (state.labDraft?.steps?.length && !onPage('menu', 'lab')) add('[data-page="menu:lab"]', '#btnMenu', REST);      // a dish left half done
    for (const u of D.UTENSILS) if (!state.unlockedUtensils.includes(u.id) && state.gold >= (u.goldCost || 0) && stockHas(u.cost)) inWindow(`[data-make="${u.id}"]`, 'kitchen', 'tools');
    // Nothing on the menu can be cooked any more, and the market sells what is missing.
    if (ready.length && !ready.some(canCookDishFromVault)) {
      if (hasHiredChef()) { if (planRecipeBuy(state.gold).lines.length) inWindow('#btnBuyOnce', 'kitchen', 'market'); }
      else (state.market.offers || []).forEach((o, i) => { if (o.stock > 0 && state.gold >= o.price && ready.some(d => (d.materials?.[o.id] || 0) > (state.vault[o.id] || 0))) inWindow(`[data-mkt-buy="${i}"][data-qty="1"]`, 'kitchen', 'market'); });
    }
    // Exploring
    // A ruin half done waits. A cruise left open does not: it has no end of its own, so its dot would never go out.
    if (mainMode !== 'ar' && state.adv.route) add('#expedition', TRIP);
    // Loot that did not fit: only while it fits now, or the box can be sent home to make room. The bag key is inside the cruise.
    const box = activeItems(), room = st => box.some(it => it.id === st.id && it.count < D.getStackCap(st.id)) || findFirstFit(box, boxDef(st.id).shape);
    state.staging.forEach((st, i) => { if (room(st)) add(`[data-put="${i}"]`, '#btnBag', '#expedition', TRIP); });
    if (state.staging.length && state.energy >= D.BOX_TELEPORT_COST && (state.boxGold || box.some(it => !isSupply(it)))) add('#btnTeleBag', '#btnBag', '#expedition', TRIP);
    const next = state.exploreLv < 3 && D.getExploreLevelDef(state.exploreLv + 1);
    if (next && state.exploreXp >= next.xpNeed && state.gold >= next.licenseCost) inWindow('#btnUpExplore', 'explore', '', TRIP);
    const mine = adventure.todo();
    for (const id of mine.learn) add(`[data-node="${id}"]`, `[data-branch="${window.RIFT_ADVENTURE.TREE[id].col}"]`, '[data-page="skills:tree"]', '#btnCamp', TRIP);   // data-branch: the tree may show one branch at a time
    for (const i of mine.slots) add(`.skill-slot:has([data-skill="${i}"]), [data-slotpick="${i}"]`, '[data-page="skills:slots"]', '#btnCamp', TRIP);
    for (const { id, place } of mine.wear) add(`[data-own="${id}"], #gearPick [data-equip="${id}"]`, `[data-place="${place}"]`, '[data-page="trip:store"]', '#btnTrip', TRIP);
    if (mine.wait) add('#gearWait', '[data-page="trip:store"]', '#btnTrip', TRIP);      // gear that found no place, until the store is tidied
    // Factory
    const now = Date.now(), plots = farmPlots(), makers = farmMakers(), ripe = p => p.end && p.end <= now;
    const freePlot = plots.some(p => !p.end && !p.auto), freeMaker = makers.some(m => !m.end);
    const robots = id => robotGrows(id) && autoPlots() && hourPieces(id) && (!D.growPlan(id).seed || state.vault[id]);
    plots.forEach((p, i) => { if (!p.auto && (ripe(p) || (!p.end && !growNeeds(F.free).block))) add('#plot' + i, FARM); });
    if (plots.length < F.plots && (state.vault.scrap_wire || 0) >= farmCost(plots.length)) add('#plot' + plots.length, FARM);
    const canMake = freeMaker && MAKE_IDS.some(id => !makeBlock(id));
    makers.forEach((m, i) => { if (ripe(m) || (!m.end && canMake)) add('#make' + i, FARM); });
    const level = F.levels[state.farmLv || 1], hall = F.halls[state.farmHalls || 0], helper = F.helper.hire[state.farmHelpers || 0];
    if (level && canPay(level)) add('#farmUpgrade', '#farmUp', FARM);
    if (hall && !hallBlock(hall) && canPay(hall)) add('#buildHall', '#farmHalls', FARM);
    if (helper && (state.farmLv || 1) >= F.helper.lv && canPay(helper)) add('#hireHelper', '#farmHelpers', FARM);
    // An order counts while nothing is on the way and a free plot or machine could start it. Robots see to the easy ones.
    for (const id of Object.keys(state.farmOrder?.need || {})) {
      if (orderLeft(id) <= onTheWay(id) || !D.growPlan(id) || robots(id)) continue;
      if ((freePlot && !growNeeds(id).block) || (freeMaker && D.makePlan(id) && !makeBlock(id))) add(`[id^="order-"][id$="-${id}"]`, '#orderTab-rest', '#farmOrders', FARM);
    }
    // Swapping is a choice, not a duty: one look at the orders puts their dot out for the day.
    if (state.swaps?.seen !== swapDay()) { const feed = feedStock(); (state.swaps?.list || []).forEach((o, i) => { if (!o.done && feed >= o.feed) add('#swap-' + i, '#orderTab-swap', '#farmOrders', FARM); }); }
    return out;
  }
  function paintDots() {
    if (document.hidden) return;
    const list = todoList(), lit = new Set(), orders = list.filter(x => x.includes('#farmOrders')).length;
    $('orderBadge').hidden = !orders; $('orderBadge').textContent = orders;      // this key shows how many, in place of a dot
    for (const sel of new Set(list.flat())) if (sel !== '#farmOrders') document.querySelectorAll(sel).forEach(el => lit.add(el));
    document.querySelectorAll('.todo').forEach(el => { if (!lit.has(el)) el.classList.remove('todo'); });
    lit.forEach(el => el.classList.add('todo'));
  }
  setInterval(paintDots, 1500);
  document.addEventListener('click', paintDots);
  // A page that is drawn again gets its dots back before it is shown. Dots only change a class, so this never calls itself.
  if (window.MutationObserver) {
    const watch = new MutationObserver(paintDots);
    for (const id of ['drawer', 'farmView', 'traderCall', 'buildPanel', 'socialModal']) watch.observe($(id), { childList: true, subtree: true });
  }

  window.__RIFT_TEST__ = { fight: () => activeTarget, todoList, getState: () => state, stepRestaurantTick, kitchenFrame, traderNow: () => { nextTraderAt = 0; }, adventure: () => adventure, addLoot };
  // What social.js may use: our save, money and the live view.
  window.RIFT_GAME = {
    D, COIN, toast, cue, book, pageTop, floorLeft, version: VERSION,
    rareStories: () => D.RARES.filter(r => r.tab !== 'recipe' && state.rares.includes(r.id)).map(rareText),
    // Cruise quests: talk.js says what was heard and remembered, lessons.js and guide.js draw the task page and the bar.
    dinerWord: dinerLife.word, questHeard, questSaid, questTold,
    quests: QU && { page: questPage, record: questRecord, header: questHeader, status: questStatus, go: questGo, goLabel: questGoLabel, summon: summonVisitor, seen: seeQuestNews, title: questTitle, pick: pickQuest, unpick() { if (state.quests.track) state.quests.track = ''; state.quests.barOff = true; saveState(); paintQuests(true); },
      get news() { return state.quests.news.length; },
      picked: () => !state.quests.barOff && state.quests.on[state.quests.track] ? questBar(state.quests.track) : null,
      auto: () => { const id = !state.quests.barOff && QU.taken(state)[0]; return id ? questBar(id) : null; },
      drop() { if (state.quests.track) { state.quests.track = ''; saveState(); } },          // a tutorial task was picked instead
      openList: openQuestList }, showDishPic, closeDishPic, starCorner, codexBook, fameForNew, fameForRecipe, recipeWait, featureOpen, featureNeed, featureShut, labStep,
    get state() { return state; },
    get mainMode() { return mainMode; },
    get radar() { return radarOn(); },                      // the cruise is played with the radar, not with the camera
    get editMode() { return editMode; }, liftBuild: () => liftSheet(true),
    get window() { return openWindow; },
    get covered() { return windowUp(); },                    // a window the player has to close before the diner is in front
    get page() { return pageOf[openWindow] || ''; },
    get visiting() { return !!visitScene; },
    learnable: () => adventure.todo().learn,
    get fighting() { return mode === 'capture' || !!adventure?.busy?.(); },
    stake: stakeFame,
    account: () => localAccount, get gm() { return gmOn(); }, paintGM,
    openStock, openGear() { if (editMode) setBuildMode(false); $('btnModeMap').click(); openDrawer('trip', 'store'); }, openAccount: openAccountModal, closeAccount: closeAccountModal, signIn: googleSignIn, syncAll, saveText, openLook: openBossLookModal, nameDiner: () => nameDiner(), fitSign,
    activeDishes: getActiveMenuDishes,
    getDarkDecor,
    save: saveState, note: noteGuide, noteBest, advanceDailyQuest,
    icon: v => adventure.icon(v), itemIco, wallPic: id => wallIcon(D.WALL_ITEMS.find(x => x.id === id)), openExcuses, openTag,
    // For the show of a knife duel (duel-stage.js): the letters of a fight, a buzz, its sounds and music, and stage: a diner that stands still while it is on.
    ending: (box, won) => { endLetters(box, won ? 'win' : 'lose'); window.BistroAudio.foley?.(won ? 'win' : 'lose'); }, feel: impact, foley: name => window.BistroAudio.foley?.(name),
    song(name = '') { duelSong = name; window.BistroAudio.scene?.(songOf()); }, stage(on) { restRenderer?.active?.(wide || (!on && mainMode === 'rest')); }, get still() { return stillness(); },
    // A weekly event fight. It is held where all boss fights are, and its page opens there again afterwards.
    frenzy(spec, done) {
      if (mode === 'capture' || adventure.busy()) { toast(_t('先打完这一场')); return false; }
      if (editMode) setBuildMode(false); if (openWindow) closeDrawer();
      const from = mainMode;
      setMainMode('hub');
      if (adventure.frenzy(spec, (...r) => { setMainMode('hub'); done(...r); })) return true;
      setMainMode(from); toast(_t('先处理完探险里的事')); return false;
    },
    // The result card of that fight.
    settle: card => adventure.settle(card),
    touch: markPlayed,
    // Materials from outside the diner go straight to the store.
    gift(items) { for (const [id, n] of Object.entries(items)) { state.vault[id] = (state.vault[id] || 0) + n; markDiscoveredItem(id); } },
    giveGear: eq => adventure.giveGear(eq),
    // What the diner earned in the last hour, its costs taken off.
    hourGold: () => Math.max(0, readBooks().hour.net),
    // False while it is open which progress this device goes on with.
    get synced() { return !!settledUid && settledUid === window.RiftCloud?.user?.uid && !pendingCloudConflict && !leaving && !otherTab; },
    get choosing() { return !!pendingCloudConflict; },      // the player is asked which progress to go on with
    get entered() { return entered(); },
    giveEnergy, giveRare, tidyStory,
    hud: updateHUD,
    toRest: () => { if (mainMode !== 'rest') setMainMode('rest'); if (editMode) setBuildMode(false); if (openWindow) closeDrawer(); },
    visit(scene) {
      logVisit(scene);
      if (scene && !visitScene) lineAtHome = $('liveTicker').textContent;
      if (visitScene && !scene) $('liveTicker').textContent = state.events[0] || lineAtHome;
      visitScene = scene || null;
      $('app').classList.toggle('visiting', !!visitScene);
      if (visitScene) startRestaurantView();
    }
  };
  if (state.ambush) showAmbush();
  refreshMaterialMarket();
  updateHUD();
  updateCoverAccountUI();
  showLangChoices();
  seatColumns();
  WIDE?.addEventListener?.('change', seatColumns);
  runClock();
})();
