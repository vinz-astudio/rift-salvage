  function openBossLookModal() {
    const modal = $('bossLookModal'), body = $('bossLookBody');
    if (!modal || !body) return;
    pendingBossSprite = state.bossSprite != null ? state.bossSprite : 8;
    const looks = D.BOSS_LOOKS || [];
    const render = () => {
      body.innerHTML = `<div class="boss-look-grid">${looks.map(lk => `
        <button class="boss-look-card ${pendingBossSprite === lk.sprite ? 'on' : ''}" data-blook="${lk.sprite}">
          <div class="boss-sprite-thumb" style="background-position:${spriteThumbPos(lk.sprite)};"></div>
          <div style="font-size:13px;font-weight:900;color:#fff2d6;">${lk.name}</div>
          <div style="font-size:11px;color:var(--muted);line-height:1.35;">${lk.desc}</div>
        </button>`).join('')}</div>`;
      body.querySelectorAll('[data-blook]').forEach(btn => {
        btn.onclick = () => { pendingBossSprite = Number(btn.dataset.blook); render(); };
      });
    };
    render();
    modal.classList.add('open');
    pageTop(body);
  }
  if ($('closeBossLook')) $('closeBossLook').onclick = () => { state.bossPicked = true; saveState(); $('bossLookModal').classList.remove('open'); };
  if ($('confirmBossLook')) $('confirmBossLook').onclick = () => {
    state.bossSprite = pendingBossSprite; noteGuide('look');
    state.bossPicked = true;
    saveState();
    $('bossLookModal').classList.remove('open');
    updateHUD();
    cue('make');
    toast(_t('已更换老板造型！'));
  };
  if ($('bossLookModal')) $('bossLookModal').onclick = e => { if (e.target === $('bossLookModal')) $('closeBossLook').click(); };

  // The name of the diner: asked again until it can be used, or the player gives up. An empty one takes the name down.
  async function nameDiner(typed = state.dinerName, trouble = '') {
    const N = D.DINER_NAME;
    const said = await ASK.text({ title: state.dinerName ? _t('改餐馆名') : _t('给餐馆起个名字'), text: trouble || _t`最多 ${N.room / 2} 个汉字或 ${N.room} 个字母。别的玩家也看得到，随时能改。`, value: typed, max: 60, yes: _t('挂上招牌') });
    if (said === null) return;
    const { name, why } = N.check(said);
    if (why) return nameDiner(why === 'odd' ? name : said, why === 'long' ? _t`太长了，最多 ${N.room / 2} 个汉字或 ${N.room} 个字母。` : why === 'rude' ? _t('这个名字不能用，换一个吧。') : _t('有些字符不能用，已经去掉了。这样可以吗？'));
    if (name === state.dinerName) return;
    state.dinerName = name; if (name) noteGuide('name_diner');
    markPlayed(); saveState(); updateHUD(); window.dispatchEvent(new Event('rift-diner-name'));
    cue('make'); toast(name ? _t`🏪 「${name}」挂上招牌了` : _t('招牌取下来了'));
  }
  $('dinerSign').onclick = () => nameDiner();
  // A long name is written smaller, then on two lines, so that all of it can be read. Again when the board appears or the screen changes.
  function fitSign(box) {
    const key = box.querySelector?.('.diner-sign'), b = key?.querySelector('b'); if (!b?.clientWidth) return;
    const fits = () => b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight + 1, big = key.classList.contains('big'), sizes = (px, least) => { for (; ; px--) { b.style.fontSize = px + 'px'; if (fits() || px <= least) return; } };
    key.classList.remove('two'); b.style.fontSize = ''; if (fits()) return;
    sizes(Math.floor(parseFloat(getComputedStyle(b).fontSize)), big ? 18 : 14); if (fits()) return;
    key.classList.add('two'); b.style.fontSize = ''; if (big && !fits()) sizes(Math.floor(parseFloat(getComputedStyle(b).fontSize)), 12);
  }
  if (window.ResizeObserver) { const all = [document.querySelector('.sign-spot'), $('visitSign')], eye = new ResizeObserver(() => requestAnimationFrame(() => all.forEach(fitSign))); all.forEach(x => x && eye.observe(x)); document.fonts?.ready.then(() => all.forEach(fitSign)); }

  // While strolling, the live view shows another player's diner. Ours keeps running by the clock.
  let visitScene = null, lineAtHome = '';
  // What the view reports goes to the diner it shows.
  const byDiner = (k, fn) => (...a) => visitScene ? visitScene.on?.[k]?.(...a) : fn(...a);
  function reportPlacement() {
    const n = state.placementNotice;
    if (!n) return;
    delete state.placementNotice;
    toast(_t`家具占地更新，已就近移动 ${n.moved} 件，退回库存 ${n.stored} 件`);
  }
  function startRestaurantView() {
    if (!restRenderer && P && P.createRestaurantRenderer) {
      const furnMap = Object.fromEntries(D.FURNITURE.map(f => [f.id, f]));
      restRenderer = P.createRestaurantRenderer($('restCanvas'), () => visitScene || ({
        editMode,
        layout: draft?.kind === 'floor' ? [...state.layout.filter(n => n !== draft.from), { ...draft, uid: 'draft' }] : draft?.kind === 'outdoor' ? state.layout.filter(n => n !== draft.from) : state.layout,
        aim: draft ? (draft.kind === 'post' ? 'floor' : draft.kind === 'door' ? 'outdoor' : draft.kind) : buildTab === 'wall' ? 'wall' : buildTab === 'front' ? 'outdoor' : buildTab === 'look' ? '' : 'floor',
        draft: draft && { both: isOutdoorFurn(draft.id), kind: draft.kind, role: draft.role, x: draft.x, y: draft.y, id: draft.id, rot: draft.rot, side: draft.side, slot: draft.slot, ok: draftFits() },
        posts: draft?.kind === 'post' ? { ...visiblePosts(), [draft.role]: { x: draft.x, y: draft.y, rot: draft.rot || 0 } } : visiblePosts(),
        floor: D.FLOORS[state.floor],
        floorStyle: state.floorStyle || 'checker',
        bossSprite: state.bossSprite != null ? state.bossSprite : 8,
        furnitureMap: furnMap,
        seats: state.seats,
        dishOf: x => state.dishes.find(d => x.dishId ? d.id === x.dishId : d.name === x.dishName),
        dirtyTables: state.dirtyTables,
        queue: state.queue,
        guests: state.guests,
        checkoutQueue: state.checkoutQueue,
        receipts: receipts.filter(x=>x.until>Date.now()),
        dayPhase: (Date.now()%3600000)/900000-.5,
        front: draft?.kind === 'outdoor' ? { ...state.front, items: [...(state.front?.items || []).filter(n => n !== draft.from), { ...draft, uid: 'draft' }] } : draft?.kind === 'floor' ? { ...state.front, items: state.front.items.filter(n => n !== draft.from) } : state.front,
        frontLure: getFrontLureBonus(),
        staff: state.errand?.out ? state.staff.map(e => isOut(e.uid) ? { ...e, onDuty: false, out: true } : e) : state.staff,
        bossOut: isOut(BOSS),
        shout: shout && shout.until > Date.now() ? shout : null,
        hasFullStaff: hasFullStaff(),
        job: bossJob(), get station() { return workStation(this.job); },
        tasks: staffTasks(),
        talk: () => ({ title: D.getRepTitle(state.rep), rep: state.rep, shut: !!state.shut, dishes: getActiveMenuDishes().map(d => ({ name: d.name.replace(_t('【UR】'), ''), price: priceOf(d) })),
          guest: id => { const r = state.regulars[id], d = r?.dish && state.dishes.find(x => x.id === r.dish); return r && { days: r.days, last: r.last, dish: d ? d.name.replace(_t('【UR】'), '') : null }; } }),   // what people on the street may mention
        excuse: () => window.RIFT_FUN?.saying(state) || '',      // the excuse on the lips (fun.js): the player's own character may say it when tapped (talk.js)
        trader: dinerTrader && { uid: dinerTrader.uid, ico: dinerTrader.type.ico },
        bossDirty: Object.entries(state.cleaners || {}).find(([, u]) => u === BOSS)?.[0],
        walls: draft?.kind === 'wall' ? { ...state.walls, items: [...state.walls.items.filter(n => n !== draft.from), { id: draft.id, side: draft.side, slot: draft.slot }] } : state.walls,
        popups: seatPopups
      }), Object.fromEntries(Object.entries({
        kitchenFrame, serveDish, staffFrame, floor: tapPiece, outdoor: tapOutdoor, wall: tapPiece, lift: liftPiece, drag: dragDraft, drop: () => dropDraft(), putBack, zoomed: () => { noteGuide('zoom'); saveState(); }, follow: followDraft,
        doorTap: () => draft?.kind === 'door' ? select(null) : selectDoor(),
        doorMove: pos => { if (!doorFree({...state.front,doorSide:pos.side,door:pos.door})) return; state.front.doorSide = pos.side; state.front.door = pos.door; relocateOutdoorBlocked(); cue('make'); saveState(); selectDoor(); },
        seated: i => { if (state.seats[i]) state.seats[i].arrived = true; },
        touchTable, escortDone, special: guestCard,
        atCounter: uid => { const c = state.checkoutQueue.find(x => x.uid === uid); if (c) c.arrived = true; }
      }).map(([k, fn]) => [k, byDiner(k, fn)])));
    }
  }
  function tellPay() {
    if (!(state.payGrace > Date.now()) || state.payTold) return;
    state.payTold = 1;
    const news = _t`🧾 日薪改为随厨艺和等级增加，现在全店每小时 ${state.staff.reduce((sum, e) => sum + e.wage, 0)} 金币。可在「人员管理」查看`;
    pushEvent(news); toast(news);
  }
  // Every sheet the diner and its pages are drawn from. The cover stays until they are here, so that nobody sees them come in piece by piece.
  // A slow line is not held up for more than FIRST_WAIT: then the game opens and the rest follows.
  const FIRST_ART = ['plate.jpg', 'walls.jpg', 'wallart.png', 'puffer-wall.webp', 'doors.webp', 'people.png', 'sit.png', 'act.png', 'sit-looks.webp', 'lift.webp', 'furn.png', 'furn-back.webp', 'details.webp', 'outdoor.png', 'asym-left.webp', 'trophies-left.webp', 'travelers.webp',
    'icons.png', 'social-icons.png', 'furn-icons.png', 'pack.webp', 'kit.webp', 'book.webp', 'chest.webp', 'recipe-page.webp', 'pencil.webp', 'bosses.webp', 'bosses-event.webp', 'fun-bosses.webp', 'fun-dial.webp', 'fun-tubes.webp', 'excuse-cards.webp', 'excuse-ribbon.webp', 'advcamp.png', 'advfoes.png', 'hall.webp', 'greenhouse.webp', 'growth.webp', 'tanks.webp', 'plating-food.webp', 'plating-vessels.webp'];
  const FIRST_WAIT = 25000, arriving = { done: 0, all: FIRST_ART.length, waiting: false, enter: null, pics: [] };
  function paintArriving() {
    const box = $('coverLoad'), ready = arriving.done >= arriving.all; if (!box) return;
    box.hidden = ready && !arriving.waiting;
    box.style?.setProperty?.('--part', (arriving.done / arriving.all).toFixed(3));
    const line = box.querySelector?.('span'); if (line) line.textContent = (arriving.waiting ? _t('马上开门') : _t('正在准备画面')) + ' ' + Math.round(arriving.done * 100 / arriving.all) + '%';
  }
  if (typeof Image !== 'undefined' && window.RIFT_SCENE?.ready) {
    const arrived = () => { arriving.done++; paintArriving(); if (arriving.done === arriving.all) arriving.enter?.(); };
    arriving.pics = FIRST_ART.map(name => { const img = new Image(); img.onload = arrived; img.onerror = arrived; img.src = './art/' + name; return img; });
    paintArriving();
  } else arriving.done = arriving.all;
  $('btnEnterGame').onclick = () => {
    if (pendingCloudConflict) { openAccountModal('account'); return; }        // choose first, or play on the wrong one
    if (arriving.done < arriving.all) {
      if (arriving.waiting) return;
      window.BistroAudio.enter();                                             // sound needs the tap itself
      arriving.waiting = true; $('btnEnterGame').disabled = true; paintArriving();
      const go = () => { clearTimeout(late); arriving.enter = null; arriving.waiting = false; arriving.done = arriving.all; $('btnEnterGame').disabled = false; paintArriving(); $('btnEnterGame').onclick(); }, late = setTimeout(go, FIRST_WAIT);
      arriving.enter = go;
      return;
    }
    if (Date.now() - lastTry > 5000) syncNow().catch(() => null);
    window.BistroAudio.enter();
    $('coverScreen').classList.add('hidden');
    if (typeof stopCoverAnim === 'function') stopCoverAnim();
    startRestaurantView();
    setMainMode('rest');
    reportPlacement();
    if (!state.bossPicked) openBossLookModal();
    tellPay();
  };
  $('btnCoverAccount').onclick = () => openAccountModal('feedback');
  if ($('btnCoverGoogle')) {
    $('btnCoverGoogle').onclick = () => { if (window.RiftCloud?.user) openAccountModal('account'); else googleSignIn(); };
  }

