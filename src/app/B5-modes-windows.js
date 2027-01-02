  // The feature a scene, a window or one of its pages belongs to (FEATURES). A closed one cannot be entered from anywhere.
  const MODE_FEAT = { farm: 'farm', hub: 'trip', map: 'trip', ar: 'trip', codex: 'trip' };
  const PAGE_FEAT = { menu: 'kitchen', kitchen: 'kitchen', trip: 'trip', skills: 'trip', explore: 'trip', bag: 'trip', daily: 'trip', 'rest:hire': 'staff', 'rest:crew': 'staff', 'menu:lab': 'lab', 'kitchen:tools': 'lab' };
  const pageFeat = (win, page) => PAGE_FEAT[win + ':' + page] && !featureOpen(PAGE_FEAT[win + ':' + page]) ? PAGE_FEAT[win + ':' + page] : PAGE_FEAT[win];
  const pageShut = (win, page = '') => { const f = pageFeat(win, page); return !!f && !featureOpen(f); };
  function setMainMode(m) {
    if (MODE_FEAT[m] && featureShut(MODE_FEAT[m])) return;
    logClose();
    if (m !== 'rest' && visitScene) window.RIFT_SOCIAL?.leave();
    mainMode = m; lockDock();
    if (activeTarget?.paused) paintPause();
    if (farmClock != null) { clearInterval(farmClock); farmClock = null; }
    $('farmView').style.display = m === 'farm' ? 'flex' : 'none';
    if (m === 'farm') { farmOpen = -1; refreshSwaps(); drawFarm(); farmClock = setInterval(tickFarm, 1000); }
    $('restaurantView').style.display = m === 'rest' || wide ? 'flex' : 'none';
    restRenderer?.active?.(m === 'rest' || wide);
    $('arView').style.display = m === 'ar' ? 'flex' : 'none';
    $('btnModeRest').classList.toggle('active', m === 'rest');
    const field = m === 'hub' || m === 'map';
    $('btnFarm').classList.toggle('active', m === 'farm');
    $('btnModeMap').classList.toggle('active', field || m === 'ar');
    $('advView').style.display = field ? 'flex' : 'none';
    if (field) adventure.open(m === 'hub'); else adventure.close();
    if (m === 'hub') pageTop($('missions'));
    $('btnCodex').classList.toggle('active', m === 'codex');
    $('codexView').style.display = m === 'codex' ? 'flex' : 'none';
    if (m === 'codex') openCodex(Object.keys(CODEX)[0]);
    for (const [id, scenes] of Object.entries(SCENE_BARS)) $(id).hidden = !scenes.includes(m);
    if (m === 'ar') {
      const dock = $('cruiseDock');
      if (dock) {
        dock.hidden = !!state.cruiseActive;
        updateHUD();
      }
      if ($('btnReturnCruise')) $('btnReturnCruise').hidden = !state.cruiseActive;
      setScanPadVisible(!!state.cruiseActive && mode !== 'capture');
      if (state.cruiseActive) {
        if (mode === 'ambush') showAmbush();
        startCamera();
        refreshPreview();
        updateLensHud();
        if (mode === 'holes') { lockedHoleId=null; mountRiftHoles(); renderRiftHolesLoop(); }
      } else {
        stopCamera();
        updateLensHud();
      }
    }
    else { stopCamera(); updateLensHud(); }
    fillRight();
  }

  // ---- Two columns: a computer with a wide window (styles.css, html.wide) ----
  // The diner stays open on the left. Everything else is on the right, and with the diner in front that side shows its running.
  function fillRight() {
    if (wide) queueMicrotask(() => { if (wide && mainMode === 'rest' && !openWindow) openDrawer('rest'); });
  }
  const WIDE = window.matchMedia?.('(min-width: 1100px) and (min-height: 560px)');
  // The keys at the foot lie over the right column and the furniture list under the left one: the page is told their heights.
  if (window.ResizeObserver) {
    const dock = $('bottomDock'), bar = $('guideBar'), build = $('buildPanel'), root = document.documentElement;
    const sizes = new ResizeObserver(() => {
      root.style.setProperty('--foot', dock.offsetHeight + 'px');
      root.style.setProperty('--dock', dock.offsetHeight + bar.offsetHeight + 'px');
      root.style.setProperty('--build', build.offsetHeight + 'px');
      root.style.setProperty('--col', Math.min(430, $('app').offsetWidth / 2) + 'px');
    });
    for (const el of [dock, bar, build, $('app')]) sizes.observe(el, { box: 'border-box' });
  }
  function seatColumns() {
    const on = !!(window.RIFT_DESKTOP && WIDE?.matches);
    if (on === wide) return;
    wide = on;
    document.documentElement.classList.toggle('wide', wide);
    if (!wide && openWindow === 'rest') closeDrawer(false);
    $('restaurantView').style.display = dinerSeen() ? 'flex' : 'none';
    restRenderer?.active?.(dinerSeen());
    markWindow(openWindow);
    fillRight();
  }

  // One key per window: it opens, switches and, pressed again, closes. pages: [tab, pane, draw]
  const WINDOWS = {
    rest: { key: 'btnRest', title: _t('运作经营'), box: 'tabRest', pages: [['upg', 'restUpgPane', () => renderRestaurantUpgrades()], ['hire', 'restHirePane', () => renderHirePane()], ['crew', 'restCrewPane', () => renderCrewPane()]] },
    menu: { key: 'btnMenu', title: _t('菜单设计'), box: 'tabMenu', pages: [['price', 'restMenuPane', () => { menuKept.clear(); renderRestaurantMenu(); }], ['lab', 'labRoot', () => renderLab()]] },
    kitchen: { key: 'btnKitchen', title: _t('后厨管理'), box: 'tabKitchen', pages: [['tools', 'utensilList', () => renderTools()], ['market', 'restMarketPane', () => renderMaterialMarket()], ['stock', 'restStockPane', () => renderStock()]] },
    trip: { key: 'btnTrip', title: _t('装备属性'), box: 'tabTrip', pages: [['stats', 'tripStatsPane', p => adventure.renderEquip(p, 'stats')], ['gear', 'tripGearPane', p => adventure.renderEquip(p, 'gear')], ['store', 'tripStorePane', p => adventure.renderEquip(p, 'store')], ['make', 'tripMakePane', p => adventure.renderEquip(p, 'make')]] },
    skills: { key: 'btnCamp', title: _t('技能配置'), box: 'tabSkills', pages: [['tree', 'skillTreePane', p => adventure.renderSkillTree(p, 'tree')], ['slots', 'skillSlotsPane', p => adventure.renderSkillTree(p, 'slots')]] },
    explore: { key: 'btnProbTable', title: _t('📜 探索执照'), box: 'tabExplore', draw: () => renderExploreLicense() },
    bag: { key: 'btnBag', title: _t('收纳'), box: 'tabBag', draw: () => renderBag() },
    daily: { key: 'btnDaily', title: _t('每日'), box: 'tabDaily', draw: () => renderDaily() }
  };
  function markWindow(win) {
    openWindow = win; if (win) logClose();
    $('app').classList.toggle('has-window', windowUp());
    for (const [id, { key }] of Object.entries(WINDOWS)) { $(key).classList.toggle('open', id === win); $(key).setAttribute('aria-expanded', String(id === win)); }
  }
  // Draws the open window at its current tab.
  function drawWindow() {
    const w = WINDOWS[openWindow];
    if (!w) return;
    if (!onPage('menu', 'lab')) stopHeating();
    if (!onPage('menu', 'price')) closeDishPic();
    if (!w.pages) return w.draw();
    const now = pageOf[openWindow];
    document.querySelectorAll('[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === openWindow + ':' + now));
    for (const [page, pane, draw] of w.pages) { $(pane).style.display = page === now ? '' : 'none'; $(pane).classList.toggle('off', page !== now); if (page === now) draw($(pane)); }
    if (now !== 'lab') pageTop($(w.box), now);       // the lab has steps of its own
  }
  // Going to a page starts it afresh: no result card, picking list, search or question left from last time. The dish in the
  // making stays in state.labDraft, because food already cooked is not given back.
  function goPage(win, page) {
    pageOf[win] = page;
    if (page === 'lab') { Object.assign(lab, { view: 'pot', last: null, look: null }); for (const key in labFilter) labFilter[key] = ''; }
    if (page === 'stock') freshStock();
    if (page === 'price') { dropAsk = ''; $('menuBoard').querySelector('input').value = $('menuBoard').querySelector('.drop-key').value = ''; }
  }
  function showPage(win, page) { if (pageShut(win, page)) { toast(featureNeed(pageFeat(win, page))); return; } goPage(win, page); if (openWindow === win) drawWindow(); }
  // A window always opens at its first tab and at the top, unless the caller names the tab.
  function openDrawer(win = 'bag', page = '') {
    if (adventure?.busy?.() && !activeTarget?.prep && (win === 'skills' || win === 'trip')) { toast(_t('先打完这一场')); return; }
    const { box, pages } = WINDOWS[win];
    if (pageShut(win, page)) { toast(featureNeed(pageFeat(win, page))); return; }
    if (pages) goPage(win, page || pages.find(([id]) => !pageShut(win, id))[0]);
    if (win === 'skills') adventure?.forgetTree?.();
    if (win === 'kitchen') Object.assign(orderView, { on: false, cat: 'menu' });
    $('drawer').classList.add('open');
    markWindow(win);
    if (mainMode === 'ar') {
      stopCamera(); cancelAnimationFrame(holeRaf);
      updateLensHud();
    }
    $('drawerTitle').textContent = WINDOWS[win].title;
    for (const [id, { box }] of Object.entries(WINDOWS)) { $(box).style.display = id === win ? 'block' : 'none'; $(box).classList.toggle('on', id === win); }
    drawWindow();
    pageTop($(box));
    for (const list of $(box).querySelectorAll('*')) if (list.scrollTop) list.scrollTop = 0;   // the lists inside, such as the dishes
  }
  function closeDrawer(resume = true) {
    stopHeating();
    closeDishPic();
    $('drawer').classList.remove('open');
    markWindow(null);
    if (activeTarget?.paused) paintPause();
    if (resume && mainMode === 'ar') {
      if (!camActive) startCamera();
      updateLensHud();
      if (mode === 'holes') renderRiftHolesLoop();
    }
    fillRight();
  }
  $('scan4').onclick = () => specialScan(4);
  $('scan5').onclick = () => specialScan(5);
  $('mainScanPad').onclick = () => runScan();
  window.BistroAudio.tapPad($('mainScanPad'), () => runScan());
  $('btnModeRest').onclick = () => { closeDrawer(false); setMainMode('rest'); };
  // A paused attack of a cruise waits in the cruise, every other fight on the map.
  $('btnModeMap').onclick = () => { closeDrawer(false); setMainMode(mode === 'capture' && activeTarget?.prep && !activeTarget.finish ? 'ar' : 'hub'); };
  if ($('btnDepartCruise')) $('btnDepartCruise').onclick = () => {
    state.cruiseActive = true; radarScans = 0;
    questTrip();
    saveState(); updateHUD();
    setMainMode('ar');
    cue('upgrade');
    toast(radarOn() ? _t('餐车出发了！扫描附近，挑一道回音开过去') : _t('已出发巡航！扫描裂隙，找到金色的宝箱'));
  };
  const isSupply = it => boxDef(it.id)?.kind === 'sup';
  function finishReturnCruise() {
    // Supplies are for the field and cannot be teleported, so they wait in the box for the next cruise.
    const waiting = state.staging.filter(isSupply);
    for (const b of state.boxes) b.splice(0, b.length, ...b.filter(isSupply));
    state.staging = [];
    for (const st of waiting) addLoot(st.id, st.count || 1);
    if ($('cruiseReturnDock')) $('cruiseReturnDock').hidden = true;
    // Whatever was going on out there ends with the cruise: an attack, a capture, a card.
    state.cruiseActive = false;
    state.ambush = null;
    questTrip();
    restoreExploration();
    saveState(); updateHUD();
    setMainMode('rest');
    toast(_t('已返航回餐厅，未传送的收纳箱物资已清空。'));
  }
  if ($('btnReturnCruise')) $('btnReturnCruise').onclick = () => {
    if (adventure.busy()) { toast(_t('先打完这一场')); return; }
    const count = [...activeItems(), ...state.staging].filter(it => !isSupply(it)).reduce((sum, it) => sum + (it.count || 1), 0);
    if (!count) return finishReturnCruise();
    if ($('cruiseReturnMsg')) $('cruiseReturnMsg').textContent = _t`收纳箱还有 ${count} 件没传送，直接返航会全部清空！`;
    if ($('cruiseReturnDock')) $('cruiseReturnDock').hidden = false;
  };
  if ($('confirmReturnCruise')) $('confirmReturnCruise').onclick = finishReturnCruise;
  if ($('cancelReturnCruise')) $('cancelReturnCruise').onclick = () => { if ($('cruiseReturnDock')) $('cruiseReturnDock').hidden = true; };
  $('btnFarm').onclick = () => { closeDrawer(false); setMainMode('farm'); };
  $('btnCodex').onclick = () => { closeDrawer(false); setMainMode('codex'); };
  $('btnEditLayout').onclick = () => setBuildMode(true);
  $('btnRetryCam').onclick = startCamera;
  for (const [win, { key }] of Object.entries(WINDOWS)) $(key).onclick = () => openWindow === win ? closeDrawer() : openDrawer(win);
  $('closeDrawer').onclick = closeDrawer;
  document.querySelectorAll('[data-page]').forEach(b => { b.onclick = () => showPage(...b.dataset.page.split(':')); });

  $('btnDemoSupply').onclick = () => {
    const gift = { rust_plate: 2, pot_bottom: 1, char_wood: 2, cracked_bowl: 2, old_battery: 2, scrap_wire: 2, broken_glass: 1, old_cloth: 1, waste_oil: 2, mutant_wagyu: 2, pure_wagyu: 1, deer_mushroom: 2, rad_fish: 2 };
    for (const [k, n] of Object.entries(gift)) { state.vault[k] = (state.vault[k] || 0) + n; markDiscoveredItem(k); }
    saveState(); renderCodex(); toast(_t('已补充试玩素材到仓库！'));
  };
  $('btnReset').onclick = async () => {
    if (!await ASK.sure({ icon: '⚠️', title: _t('重置游戏进度？'), text: _t('全部进度从头开始。本机账户 UID 保留。'), yes: _t('重置'), danger: true })) return;
    if (!await backupHere('reset')) return;
    markPlayed();
    state = defaultState(); restoreExploration(); adventure.restore(); setMainMode('rest'); selectedUid = null; lab = resetLabState();
    saveState(); updateHUD(); renderBag(); toast(_t('已重置游戏进度'));
  };

  // Language: the cover, the settings header and the prompt after a Google sign-in.
  const I18N = window.RIFT_I18N;
  function showLangChoices() {
    if (!I18N) return;
    for (const id of ['coverLang', 'settingsLang']) if ($(id)) $(id).innerHTML = I18N.picker();
    I18N.bind();
  }
  function openLangPrompt() {
    if (!I18N || !$('langModal')) return;
    $('langBody').innerHTML = `${I18N.picker()}<div class="lang-note">${_t('游戏文字使用的语言。以后可在「设置」里更改。')}</div>`;
    I18N.bind($('langBody'));
    $('langModal').classList.add('open');
  }
  if ($('langModal')) {
    $('closeLang').onclick = () => $('langModal').classList.remove('open');
    $('langModal').onclick = e => { if (e.target === $('langModal')) $('langModal').classList.remove('open'); };
  }
  // Switching reloads the page: keep the progress first.
  window.addEventListener('rift-lang-reload', () => saveState());
  // The version that runs is the one in this script's own address, so a release has no second number to keep in step.
  // An app that stays open in the background keeps its old version: it asks for the newest page and offers to load it.
  const VERSION = document.currentScript?.src?.match(/[?&]v=([\d.]+)/)?.[1] || '';
  const online = { version: '', state: 'asking', at: 0 };      // state: asking, newest, old or failed
