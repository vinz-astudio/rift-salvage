
  // ---- Exploring by radar: the wagon drives, no camera (the other way to play the cruise) ----
  // One radar scan is one scan of the cruise: the same batch of rifts (runScan), shown as echoes on a hand-held set. The player
  // picks an echo by its clue, the set is put away, the wagon drives there and enterRiftHole() goes on as ever.
  // It is the usual way everywhere; on a phone the card before departing can change to the camera. Kept on the device, not in the save.
  const RADAR_STORE = 'rift_radar', RADAR_BONUS = 40;                       // the bonus an ordinary view gives a phone's camera
  const RADAR_DRIVE = 1700, RADAR_AWAY = 260;
  const radarSet = (() => { try { return JSON.parse(localStorage.getItem(RADAR_STORE) || 'null') || {}; } catch { return {}; } })();
  const radarOn = () => !!window.RIFT_DESKTOP || radarSet.way !== 'ar';
  function keepRadar(change) {
    Object.assign(radarSet, change);
    try { localStorage.setItem(RADAR_STORE, JSON.stringify(radarSet)); } catch {}
  }
  // A clue never lies: its colour and its wave belong to one kind, only the words change. Ten characters at most, or the line does not fit.
  const ECHOES = {
    meat: { color: '#ff8f7a', wave: 'M0 8h5l3-7 4 14 3-7h6l3-7 4 14 3-7h5', says: [_t('沉重的脚步，走走停停'), _t('有什么在大口喘气'), _t('地面一下一下地震'), _t('蹄子在刨土'), _t('低低的吼声'), _t('骨头被咬碎的声音'), _t('一大团热气在移动'), _t('毛皮蹭过铁栏杆')] },
    sea: { color: '#58c8f0', wave: 'M0 8q4.5-10 9 0t9 0 9 0 9 0', says: [_t('水下有东西在游'), _t('潮气很重，有水花声'), _t('一串气泡冒上来'), _t('湿滑的东西拍着地'), _t('积水里有影子掠过'), _t('硬壳敲着石头'), _t('尾巴甩了一下水'), _t('闻得到海的味道')] },
    plant: { color: '#8fd66b', wave: 'M0 12q5-9 9-4t9-2 9-2 9 2', says: [_t('孢子在飘，泥土是湿的'), _t('叶子沙沙响，没有风'), _t('根在土里慢慢伸长'), _t('一片绿油油的微光'), _t('有东西刚刚发芽'), _t('闻到雨后的草味'), _t('藤蔓缠住了信号'), _t('安安静静，在长大')] },
    season: { color: '#f2d06b', wave: 'M0 8l3-5 3 10 3-9 3 8 3-9 3 10 3-9 3 8 3-9 3 10 3-5', says: [_t('风里有股呛鼻的咸味'), _t('细细的颗粒在滚动'), _t('鼻子一痒，想打喷嚏'), _t('又香又辣，越来越浓'), _t('瓶子里有东西在晃'), _t('结晶在阳光下发亮'), _t('一股发酵的酸香'), _t('粉末被风卷了起来')] },
    junk: { color: '#c0b4ae', wave: 'M0 12h6V4h7v8h6V4h7v8h6V4h4', says: [_t('一堆不会动的金属'), _t('铁皮被风吹得哐哐响'), _t('齿轮卡住的声音'), _t('一闪一闪，快没电了'), _t('碎玻璃反着光'), _t('锈味很重，没有活物'), _t('螺丝滚了一地'), _t('旧电线滋滋作响')] },
    ruin: { color: '#c99bff', wave: 'M0 13h8V3h6v10h8V3h6v10h8', says: [_t('一扇还通着电的旧门'), _t('空荡荡的走廊有回声'), _t('墙后面还有很大空间'), _t('广播还在自己播放')] },
    merchant: { color: '#ff9a5c', wave: 'M0 8h4q3-9 6 0h6q3-9 6 0h6q3-9 6 0h2', says: [_t('有人在哼歌，还有铃铛声'), _t('算盘打得噼啪响'), _t('有人在吆喝：便宜卖'), _t('小推车吱呀吱呀')] },
    chest: { color: '#ffd23f', wave: 'M0 8h14l4-7 4 14 4-7h10', says: [_t('很小，很密实，锁着'), _t('四四方方，闪着金光'), _t('锁扣轻轻响了一下'), _t('木箱里塞得满满的')] },
    fight: { color: '#ff5d5d', wave: 'M0 8l4-7 4 14 4-14 4 14 4-14 4 14 4-14 4 14 4-7', says: [_t('要找的敌人在这')] }
  };
  let radarArt = null, radarReady = false, radarAgain = 0, radarUp = false, radarBatch = '', radarDrive = null, radarScans = 0, radarSpot = 0, radarAt = 0, radarLast = {};
  // The land outside: four pictures, each also mirrored. The next one is fetched while the wagon still stands, so it is there on arrival.
  const LANDS = ['scene', 'marsh', 'city', 'scrap'], landAt = spot => `./art/radar-${LANDS[spot % LANDS.length]}.webp`;
  let landShown = -1;
  function showLand() {
    if (landShown === radarSpot) return;
    landShown = radarSpot;
    const el = $('radarLand');
    if (el?.style) el.style.backgroundImage = `url("${landAt(radarSpot)}")`;
    if (typeof Image !== 'undefined') { const img = new Image(); img.onload = () => {}; img.src = landAt(radarSpot + 1); }
  }
  const radarKinds = () => [['', _t('不限')], ...FILTER_CATS.slice(1)];
  const radarWays = () => [['radar', _t('雷达探索（开餐车）')], ['ar', _t('AR 实景（用镜头）')]];
  const radarKey = (id, up) => PICK.key({ list: radarKinds(), value: radarSet.want || '', name: _t('想找'), attr: `id="${id}" data-radar-want${up ? ' data-drop="up"' : ''}` });
  const echoKind = h => h.quest && QU.stepOf(state, h.quest)?.do === 'fight' ? 'fight' : h.portalType === 'rift' ? h.cat : h.portalType;

  // What 想找 says takes the place of pointing a camera at a colour. Without a wish half of the scans stay with the last main kind.
  function radarSignal() {
    const kinds = Object.keys(sceneIcons), any = list => list[Math.floor(Math.random() * list.length)];
    const main = kinds.includes(radarSet.want) ? radarSet.want : kinds.includes(state.arLastCat) && Math.random() < .5 ? state.arLastCat : any(kinds);
    return { feat: null, live: true, cats: [main, any(kinds.filter(k => k !== main))], bonus: RADAR_BONUS };
  }
  const radarScanText = () => radarScans ? _t('换个扫描范围') : _t('📡 扫描附近');
  const holeKeyText = () => radarOn() ? _t('开过去') : _t('🎯 瞄准裂隙');

  // A fresh batch gets its clues and its places on the dial. No sentence comes twice in one batch, nor twice running for a kind.
  function tuneEchoes() {
    const used = new Set(), turn0 = Math.random() * 360;
    riftHoles.sort(() => Math.random() - .5).sort((a, b) => !!b.quest - !!a.quest);      // what a quest asks for stands first
    riftHoles.forEach((h, i) => {
      const kind = echoKind(h), { says } = ECHOES[kind], fresh = says.filter(s => !used.has(s) && s !== radarLast[kind]), list = fresh.length ? fresh : says;
      const clue = list[Math.floor(Math.random() * list.length)], a = (turn0 + i * 360 / riftHoles.length + Math.random() * 30) * Math.PI / 180, r = 18 + Math.random() * 20;
      used.add(clue); radarLast[kind] = clue;
      h.echo = { kind, clue, x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r };
    });
    radarScans++;
  }
  // The batch without a pick, or with the one that is picked: the big key says where it goes.
  function radarReadout(hole) {
    if (radarDrive?.found) return showFound(riftHoles.find(h => h.id === radarDrive.id));      // back from another page: the find still waits
    const key = $('btnExploreHole'), box = $('stageBox');
    box.classList.remove('ar-bottom-dock'); box.innerHTML = '';
    lockedHoleId = hole?.id || null;
    key.disabled = !hole; key.dataset.kind = hole?.portalType || '';
    key.textContent = holeKeyText();
    key.onclick = hole ? () => driveTo(hole.id) : null;
    paintRadar();
  }
  function pickEcho(id) {
    const hole = riftHoles.find(h => h.id === id);
    if (!hole || radarDrive || mode !== 'holes') return;
    if (id === lockedHoleId) return driveTo(id);                            // a second tap on the same echo goes there
    cue('tap');
    radarReadout(hole);
  }
  function driveTo(id) {
    const hole = riftHoles.find(h => h.id === id);
    if (!hole || radarDrive || mode !== 'holes') return;
    cue('scan'); impact([20, 20, 35]);
    const arrive = () => {
      if (radarDrive?.id !== id || radarDrive.found) return;
      stopDrive();
      radarSpot++;
      if (mode === 'holes' && mainMode === 'ar' && !windowUp()) FINDS[hole.portalType] ? showFound(hole) : enterRiftHole(id);
      else if (mode === 'holes') radarReadout(hole);                        // the player went elsewhere meanwhile: the set waits with the pick
      paintRadar();
    };
    radarDrive = { id, timer: setTimeout(arrive, RADAR_AWAY + RADAR_DRIVE) };
    const key = $('btnExploreHole'), step = hole.quest && QU.stepOf(state, hole.quest);
    key.textContent = _t('跳过'); key.onclick = arrive;
    $('stageBox').classList.add('ar-bottom-dock');
    $('stageBox').innerHTML = `<div class="hole-readout" style="--rc:${ECHOES[hole.echo.kind].color}"><div class="echo-way">${step ? `${questFace(questGiver(hole.quest), 24)}${_t('委托')} · ${questTitle(hole.quest)}` : _t('正在开过去')}</div><div class="echo-say">${step ? QU.t(step.see) : hole.echo.clue}</div></div>`;
    paintRadar();
  }
  // A chest or a ruin is seen before its ring or its first stop begins, as a trader and a foe are. One key, nothing to decide.
  const FINDS = {
    chest: { pic: () => D.chestPic('shut'), name: _t('找到了宝箱！'), say: _t('上了锁，撬开就是你的'), key: _t('撬锁') },
    // A ruin has no picture of its own: the card shows what its stops look like inside (EVENTS in adventure.js).
    ruin: { pic: () => ['search', 'fish', 'pickLock', 'gather', 'duel'].map(id => D.bookPic('r_' + id)).join(''), name: _t('找到了遗迹！'), say: _t('里面会随机碰到这些，中途可以收队'), key: _t('进去看看') }
  };
  function showFound(hole) {
    const find = FINDS[hole.portalType], step = hole.quest && QU.stepOf(state, hole.quest), box = $('stageBox');
    radarDrive = { id: hole.id, found: true };
    lockedHoleId = hole.id;
    box.classList.remove('ar-bottom-dock');
    box.innerHTML = `<div class="exp-event found-card ${hole.portalType}" style="--rc:${ECHOES[hole.portalType].color}"><div class="exp-icon">${find.pic()}</div><strong>${find.name}</strong><small>Lv.${hole.level}</small>${step ? `<div class="radar-quest">${questFace(questGiver(hole.quest), 34)}<span><b>${_t('委托')} · ${questTitle(hole.quest)}</b>${QU.t(step.see)}</span></div>` : ''}<div>${find.say}</div><button class="pill-btn amber" id="btnFound">${find.key}</button></div>`;
    $('btnFound').onclick = $('btnExploreHole').onclick = () => {
      if (radarDrive?.id !== hole.id || !radarDrive.found || mode !== 'holes') return;
      stopDrive();
      box.innerHTML = '';
      enterRiftHole(hole.id);
      paintRadar();
    };
    cue('upgrade'); impact([20, 30, 40]);
    paintRadar();
  }
  // The way is changed on the card before departing and in the settings, also in the middle of a trip: the batch at hand stays.
  function changeWay(way) {
    keepRadar({ way }); preview = null;
    const cruising = mainMode === 'ar' && ['idle', 'holes'].includes(mode);
    if (cruising) stopDrive();
    if (mode === 'holes' && radarOn() && riftHoles.some(h => !h.echo)) tuneEchoes();
    updateHUD();
    if (cruising) { $('stageBox').innerHTML = ''; $('arHoleLayer').innerHTML = ''; setMainMode('ar'); }
    else paintRadar();
  }
  function waySettings(card) {
    const row = document.createElement('div');
    row.className = 'gm-row way-row';
    row.innerHTML = `<strong>${_t('探索方式')}</strong>${PICK.key({ list: radarWays(), value: radarOn() ? 'radar' : 'ar', name: _t('探索方式'), attr: 'id="wayKey"' })}`;
    row.onchange = e => changeWay(e.target.value);
    card.prepend(row);
  }
  function stopDrive() { clearTimeout(radarDrive?.timer); radarDrive = null; }

  // The picture of the set is fetched and decoded before the first scan, and the set itself always stands ready below the dash:
  // otherwise its clues come up first and the picture a beat later.
  function readyRadar() {
    if (radarArt || typeof Image === 'undefined') return;
    radarSpot = Math.floor(Math.random() * 8);                              // not at the start of the game: its luck is counted in tests/ledger.cjs
    const done = () => { if (radarReady) return; radarReady = true; paintRadar(); };
    radarArt = ['device', 'plate', 'cockpit'].map(name => { const img = new Image(); img.onload = () => {}; img.src = `./art/radar-${name}.webp`; return img; });
    Promise.all(radarArt.slice(0, 2).map(img => img.decode?.())).then(done, done);
    setTimeout(done, 2500);                                                 // a bad connection does not hold the scan for ever
    $('radarKit').innerHTML = '<div class="radar-hold"><div class="radar-set" id="radarBody"></div></div>';
  }
  // An event is over: the next scan starts by itself. Only the first one of a trip waits for the key.
  const canScanAgain = () => radarOn() && mainMode === 'ar' && !!state.cruiseActive && mode === 'idle' && radarScans > 0 && !state.ambush && !document.hidden
    && !windowUp() && !activeMerchant && $('cruiseReturnDock').hidden && !document.querySelector('.ask-modal.open,.merchant-modal.open') && !$('accountModal').classList.contains('open');
  function scanAgain() {
    if (radarAgain || !canScanAgain()) return;
    radarAgain = setTimeout(() => { radarAgain = 0; if (canScanAgain()) { runScan(); radarAt = Date.now(); } }, 60);
  }

  // Everything that shows which way is played. Called with every change of the cruise screen (updateLensHud).
  function paintRadar() {
    const view = $('arView'), on = radarOn(), out = on && mainMode === 'ar' && !!state.cruiseActive, echoes = out && mode === 'holes' && riftHoles.length > 0;
    view.classList.toggle('radar', on);
    if ($('cruiseWay')) {
      $('cruiseWay').hidden = !!window.RIFT_DESKTOP;
      $('cruiseText').hidden = $('cruiseCamNote').hidden = on;
      $('cruiseRadarText').hidden = !on;
      PICK.fill($('cruiseWayKey'), radarWays(), on ? 'radar' : 'ar', _t('探索方式'));
    }
    $('btnExploreHole').hidden = on && (!echoes || !!radarDrive?.found);
    $('mainScanPad').hidden = echoes && !!radarDrive;
    if (on) { $('btnRetryCam').classList.add('hidden'); $('btnRetryCam').style.display = 'none'; }
    if (!on) return;
    readyRadar();
    scanAgain();
    view.classList.toggle('echoes', echoes && !radarDrive && radarReady);
    view.classList.toggle('driving', echoes && !!radarDrive && !radarDrive.found);
    view.classList.toggle('found', echoes && !!radarDrive?.found);
    view.classList.toggle('turned', Math.floor(radarSpot / LANDS.length) % 2 === 1);
    showLand();
    const tune = $('radarTune'), hot = state.arHotCat || 'meat', full = (state.arResonance || 0) >= 5;
    tune.hidden = !(out && mode === 'idle') || lessonScan();
    const words = full ? _t('⚡ 共鸣已满，这次必出 IV 级以上') : _t`📡 ${FILTER_CATS.find(x => x[0] === hot)[1]}回音最强，共鸣 +2 · 剩 ${state.arHotLeft || 5} 次`;
    const odds = (state.exploreLv === 3 ? [3, 4, 5] : [state.exploreLv]).map(lv => { const { probs, top } = scanOdds(lv, { bonus: RADAR_BONUS }); return `<b>Lv.${lv}<i>${D.rarity(top)} ${Number(probs[top].toFixed(2))}%</i></b>`; }).join('');
    const quest = QU && !full && !lessonScan() && QU.target(state), asks = quest && QU.stepOf(state, quest);
    const line = (asks ? `<div class="radar-quest">${questFace(questGiver(quest), 34)}<span><b>${_t('委托')} · ${questTitle(quest)}</b>${asks.do === 'chest' ? _t('扫到宝箱时，会带着这个头像') : _t('这次扫描，有一道回音带着这个头像')}</span></div>` : '') + `<label>${_t('想找')}${radarKey('radarWant', true)}</label><div>${odds}</div><span>${words}</span>`;
    if (!tune.hidden && tune.madeOf !== line) tune.innerHTML = tune.madeOf = line;
    const batch = echoes ? riftHoles.map(h => h.id).join() : '';
    if (batch !== radarBatch) {
      radarBatch = batch;
      if (batch) $('radarBody').innerHTML = `<div class="radar-dial"><i class="radar-sweep"></i>${riftHoles.map(h => `<i class="echo-dot${h.quest ? ' asked' : ''}" data-echo="${h.id}" style="--ec:${ECHOES[h.echo.kind].color};left:${h.echo.x.toFixed(1)}%;top:${h.echo.y.toFixed(1)}%">${h.quest ? '!' : ''}</i>`).join('')}</div>
        <div class="radar-plate">${lessonScan() ? '' : `<small>${_t('下次想找')}</small>${radarKey('radarPlateWant')}`}</div>
        <div class="radar-list" role="listbox" aria-label="${_t('回音')}">${riftHoles.map(h => `<button type="button" role="option" class="echo echo-${h.portalType}${h.quest ? ' asked' : ''}" data-echo="${h.id}" style="--ec:${ECHOES[h.echo.kind].color}"><svg viewBox="0 0 36 16" aria-hidden="true"><path d="${ECHOES[h.echo.kind].wave}"/></svg>${h.quest ? questFace(questGiver(h.quest), 30) : ''}<span>${h.quest ? `<em><i>${_t('委托')} · </i>${questTitle(h.quest)}</em>` : ''}${h.echo.clue}</span></button>`).join('')}</div>`;
      radarUp = !!batch;
    }
    if (radarUp && view.classList.contains('echoes')) {                      // each new batch comes up with the set, as one piece
      radarUp = false;
      $('radarBody').animate?.([{ transform: 'translateY(75%)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1.05)' });
    }
    $('radarKit').querySelectorAll('[data-echo]').forEach(el => {
      const mine = el.dataset.echo === lockedHoleId;
      el.classList.toggle('on', mine);
      if (el.matches('button')) el.setAttribute('aria-selected', String(mine));
    });
  }
  $('radarKit')?.addEventListener?.('click', e => { const el = e.target.closest?.('[data-echo]'); if (el) pickEcho(el.dataset.echo); });
  $('arView')?.addEventListener?.('change', e => {
    if (e.target.id === 'cruiseWayKey') return changeWay(e.target.value);
    if (!e.target.closest?.('[data-radar-want]')) return;
    keepRadar({ want: e.target.value }); preview = null;
    const plate = $('radarPlateWant');
    if (plate) PICK.fill(plate, radarKinds(), radarSet.want);
    paintRadar();
  });
  // Up and down pick an echo, Enter goes (and ends the drive), Space scans.
  window.addEventListener('keydown', e => {
    if (!radarOn() || mainMode !== 'ar' || !state.cruiseActive || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !['idle', 'holes'].includes(mode) || windowUp()) return;
    if (/^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '') || !$('cruiseReturnDock').hidden || document.querySelector('.merchant-modal.open,.ask-modal.open,.drop-veil,.talk-veil')) return;
    if ($('guideModal')?.classList.contains('open') || $('accountModal').classList.contains('open')) return;
    const other = e.target?.closest?.('button'), ours = !other || other.closest('#radarKit,.ar-action-row') && !other.matches('.drop-key');
    if (!ours && other.matches(':focus-visible') && ['Enter', 'Space'].includes(e.code)) return;   // another key reached with Tab keeps its press
    if (Date.now() - radarAt < 500 && ['Enter', 'Space'].includes(e.code)) return e.preventDefault();   // the last press of the fight or of its card
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.code];
    if (step && mode === 'holes' && !radarDrive) {
      const at = riftHoles.findIndex(h => h.id === lockedHoleId), n = riftHoles.length;
      cue('tap'); radarReadout(riftHoles[at < 0 ? (step > 0 ? 0 : n - 1) : (at + step + n) % n]);
    } else if (/^(Numpad)?Enter$/.test(e.code) && mode === 'holes') $('btnExploreHole').onclick?.();
    else if (e.code === 'Space' && radarDrive?.found) $('btnExploreHole').onclick?.();
    else if (e.code === 'Space' && !radarDrive) runScan();
    else return;
    e.preventDefault();
  });
