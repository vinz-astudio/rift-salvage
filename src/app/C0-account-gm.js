  function newerThan(a, b) {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  }
  function paintVersion() {
    const old = online.state === 'old';
    const text = { asking: _t('正在检查更新…'), newest: '', old: _t`有新版 v${online.version}`, failed: _t('没连上网，查不到新版') }[online.state];
    document.querySelectorAll('.version-line').forEach(line => {
      line.classList.toggle('old', old);
      line.innerHTML = `<span>v${VERSION}${text ? ' · ' + text : ''}</span>${old ? `<button class="pill-btn amber" data-version="load">${_t('更新')}</button>` : online.state === 'failed' ? `<button class="pill-btn" data-version="ask">${_t('重试')}</button>` : ''}`;
      const key = line.querySelector('button');
      if (key) key.onclick = () => { if (!old) return askVersion(); if (!leaving) saveState(); location.reload(); };
    });
  }
  async function askVersion() {
    online.at = Date.now();
    if (online.state === 'failed') { online.state = 'asking'; paintVersion(); }
    try {
      const page = await fetch('./?newest', { cache: 'no-store' });
      online.version = (await page.text()).match(/\/app\.js\?v=([\d.]+)/)[1];
      online.state = newerThan(online.version, VERSION) ? 'old' : 'newest';
    } catch { if (online.state !== 'old') online.state = 'failed'; }
    paintVersion();
  }
  paintVersion(); askVersion();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - online.at > 60000) askVersion(); });
  setInterval(() => { if (!document.hidden) askVersion(); }, 1800000);
  function openAccountModal(tab = 'account') {
    if (Date.now() - online.at > 10000) askVersion();
    if (mainMode === 'ar') stopCamera();
    activeAccountTab = tab;
    document.querySelectorAll('[data-atab]').forEach(b => b.classList.toggle('active', b.dataset.atab === activeAccountTab));
    $('accountModal').classList.add('open');
    renderAccountModal();
    pageTop($('accountBody'));
  }
  function closeAccountModal() {
    $('accountModal').classList.remove('open');
    window.BistroAudio.endTry?.();
    if (cameraWanted()) startCamera();
  }
  function copyTextWithFallback(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(okMsg)).catch(() => toast(_t('请长按手动复制：') + text));
    } else {
      toast(_t('请长按手动复制：') + text);
    }
  }
  function renderGM(body) {
    body.innerHTML = _t`
      <div class="account-card">
        <label class="gm-row">
          <strong>GM 功能</strong>
          <span class="gm-switch"><span id="gmStatus"></span><input type="checkbox" role="switch" aria-label="GM 功能" id="gmToggle"></span>
        </label>
        <div class="gm-hint">只有 GM 账号看得到这一页。关闭后，游戏和普通玩家的一样。</div>
      </div>
      <div id="gmActions"></div>`;
    const toggle = $('gmToggle');
    window.BistroAudio.nativeToggle(toggle);
    toggle.checked = localAccount.gmEnabled === true;
    toggle.onchange = () => {
      localAccount.gmEnabled = toggle.checked;
      saveLocalAccount(); paintGM();
      refreshActions();
    };
    function refreshActions() {
      const enabled = gmOn();
      $('gmStatus').textContent = enabled ? _t('已开启') : _t('已关闭');
      $('gmActions').innerHTML = enabled ? _t`
        <div class="account-card highlight">
          <div class="gm-row"><strong>🔪 踢馆测试店</strong><button class="pill-btn amber" id="gmDuel">去踢馆</button></div>
          <div class="gm-hint">自己摆好一家假的守馆店，再去踢它。不限次数，名声不变。</div>
        </div>
        <div class="account-card highlight">
          <div class="gm-row"><strong>${COIN}金币</strong><button class="pill-btn amber" id="gmGold">+10,000 金币</button></div>
          <div class="gm-row"><strong><i class="coin energy"></i>传送能源</strong><button class="pill-btn amber" id="gmEnergy">补满能源</button></div>
          <div class="gm-row"><strong>📦 全部素材</strong><button class="pill-btn amber" id="gmItems">每种 +10</button></div>
          <div class="gm-hint">素材直接存入仓库，不占收纳箱空间。领过之后，这个存档不再显示在排行榜上。</div>
        </div>` : '';
      if (!enabled) return;
      $('gmDuel').onclick = () => { closeAccountModal(); window.RIFT_SOCIAL.open('duel'); };
      function bind(id, grant) {
        $(id).onclick = () => {
          if (!gmOn()) return;
          cue('loot'); const message = grant(); markPlayed();
          window.RIFT_HONORS.of(state).gm = true;            // such a save stays off the boards
          saveState();
          updateHUD();
          toast(message);
        };
      }
      bind('gmGold', () => {
        state.gold += 10000;
        return _t('金币 +10,000，现有 ') + D.money(state.gold);
      });
      bind('gmEnergy', () => {
        state.energy = Math.max(state.energy, D.ENERGY.most);
        return _t('传送能源已补满');
      });
      bind('gmItems', () => {
        const ids = Object.keys(D.ITEMS);
        for (const id of ids) state.vault[id] = (state.vault[id] || 0) + 10;
        return ids.length + _t(' 种素材各 10 份已入库');
      });
    }
    refreshActions();
  }

  function renderAccountModal() {
    const body = $('accountBody');
    if (!body) return;
    if (activeAccountTab === 'gm' && !gmAccount()) return openAccountModal();      // signed out on that page
    pageTop(body, activeAccountTab);
    if (activeAccountTab === 'feedback' || activeAccountTab === 'screen') {
      window.BistroAudio.settings(body, activeAccountTab);
      if (activeAccountTab === 'screen') (window.RIFT_DESKTOP ? keySettings : waySettings)(body.firstElementChild);
      return;
    }
    if (activeAccountTab === 'gm') return renderGM(body);
    if (activeAccountTab === 'guide') return window.RIFT_HELP ? window.RIFT_HELP.list(body) : undefined;
    const createdLabel = (localAccount.createdAt || '').slice(0, 10) || _t('本地设备');
    const cloud = window.RiftCloud;
    const nickRow = `
        <div class="acc-nick-row">
          <input type="text" id="accNicknameInput" value="${String(localAccount.nickname || '').replace(/"/g, '&quot;')}" maxlength="20" aria-label="${_t('店长昵称')}" class="type-in" />
          <button class="pill-btn ok" id="btnSaveNickname">${_t('保存昵称')}</button>
        </div>`;
    body.innerHTML = `
      <div class="acc-pass" id="cloudSyncCard">
        <div class="acc-pass-top" id="cloudSyncInner"></div>
        <div class="acc-pass-body">
          ${nickRow}
          <div class="acc-actions">
            <button class="pill-btn amber" id="btnPickBossLook">${_t('🎭 更换老板造型')}</button>
            ${cloud?.user ? `<button class="pill-btn danger" id="btnGoogleSignOut">${_t('🚪 退出登录')}</button>` : ''}
          </div>
        </div>
      </div>
      <div class="account-card gm-only">
        <div class="platform-badge ok">${_t('🟢 本地存档与显示设置')}</div>
        <div class="uid-row">
          <span>UID: ${localAccount.uid}</span>
          <button class="pill-btn" id="btnCopyUid">${_t('复制')}</button>
        </div>
        <div style="font-size:12px;color:var(--muted);">${_t`创建日期：${createdLabel} · 重置游戏进度不会改变本机 UID`}<br>${screenFit.text}</div>
        <button class="pill-btn" id="btnFit">${_t`底部补满：${screenFit.on ? _t('开') : _t('关')}`}</button>
      </div>
    `;
    if (window.RIFT_NEW_HOME) {
      body.insertAdjacentHTML('afterbegin', `<button class="pill-btn amber" id="btnNewHome">${_t('🏠 游戏搬到新地址了，点这里搬家')}</button>`);
      $('btnNewHome').onclick = () => { closeAccountModal(); window.RIFT_SOCIAL?.open('move'); };
    }
    const cloudBox = $('cloudSyncInner');
    if (pendingCloudConflict && cloud?.user) {
      const cSum = pendingCloudConflict.summary || {};
      const cTime = pendingCloudConflict.updatedAt ? new Date(pendingCloudConflict.updatedAt).toLocaleString() : _t('未知时间');
      const cloudDevice = DEVICES.includes(pendingCloudConflict.device) ? pendingCloudConflict.device + ' · ' : '';
      cloudBox.innerHTML = `
        <div class="acc-conflict-note">${_t('账户里和这台设备上的进度不一样。请选择要继续玩哪一份：')}</div>
        <div class="acc-conflict-box">
          <div>${_t`☁️ <b>账户里的进度</b>（${cloudDevice}${cTime}）：<i class="coin"></i>${D.money(cSum.gold)} · <i class="coin rep"></i>${cSum.rep ?? 0} · Lv.${cSum.exploreLv ?? 1}`}</div>
          <div>${_t`📱 <b>这台设备的进度</b>：<i class="coin"></i>${D.money(state.gold)} · <i class="coin rep"></i>${state.rep || 0} · Lv.${state.exploreLv || 1}`}</div>
        </div>
        <div class="acc-conflict-keys">
          <button class="pill-btn ok" id="btnUseCloudSave">${_t('☁️ 用账户里的进度')}</button>
          <button class="pill-btn amber" id="btnKeepLocalSave">${_t('📱 用这台设备的进度')}</button>
        </div>
        <div class="acc-sync">${_t('没选的那份会被换掉。选好之前，进度只存在这台设备。')}</div>
      `;
      const sure = () => ASK.sure({ icon: '⚠️', title: _t('确定吗？'), text: _t('没选的那份进度会被换掉，不能换回来。'), yes: _t('确定换掉'), danger: true });
      $('btnUseCloudSave').onclick = async () => { if (await sure() && await backupHere('device')) applyCloudState(pendingCloudConflict, true); };
      $('btnKeepLocalSave').onclick = async () => {
        if (!await sure()) return;
        const other = pendingCloudConflict, sum = other.summary || {};
        if (!keepBackup('choice', 'cloud', copyOf(other.state, { gold: sum.gold, rep: sum.rep, lv: sum.exploreLv })) && !await noRoom()) return;
        try {
          const done = await syncNow(other);
          toast(done === 'push' ? _t('已将这台设备的进度存入你的游戏账户') : _t('账户里的进度刚刚又更新了，请再选一次'));
        } catch (err) {
          toast(_t('同步失败：') + (err?.message || _t('请稍后重试')));
        }
        renderAccountModal();
      };
    } else if (cloud?.user) {
      const syncTime = cloud.lastSyncAt ? new Date(cloud.lastSyncAt).toLocaleTimeString() : _t('刚刚');
      const statusTxt = cloud.status === 'syncing' ? _t('同步中…') : cloud.status === 'error' ? _t('暂时连不上，稍后会自动重试') : (_t('已自动同步 · ') + syncTime);
      cloudBox.innerHTML = `
        <div class="acc-title">${_t('🎮 Google 游戏账户')}</div>
        <div class="acc-email" translate="no">✅ ${String(cloud.user.displayName || 'Google').replace(/</g, '&lt;')} (${String(cloud.user.email || '').replace(/</g, '&lt;')})</div>
        <div class="acc-sync">☁️ ${statusTxt}</div>
      `;
      $('btnGoogleSignOut').onclick = async () => {
        if (sync.played) await syncNow().catch(() => null);
        if (leaving) return;
        await cloud.signOut();
        localAccount.googleLinked = false;
        localAccount.googleEmail = null;
        saveLocalAccount();
        pendingCloudConflict = null;
        seenUid = settledUid = null;
        updateCoverAccountUI();
        toast(_t('已退出登录，继续以游客身份游玩'));
        renderAccountModal();
      };
    } else {
      cloudBox.innerHTML = `
        <div class="acc-title">${_t('👤 游客')}</div>
        <div class="acc-guest-note">${_t('进度只保存在这台设备。用 Google 登录后会自动同步，换设备也能继续玩。')}</div>
        <button class="google-sync-btn" id="btnGoogleSync">G ${cloud?.ready ? _t('使用 Google 登录') : _t('账户服务加载中…')}</button>
        <button class="pill-btn acc-move-btn" id="btnMoveSave">${_t('以前在浏览器里玩过？带入旧进度')}</button>
      `;
      $('btnMoveSave').onclick = pasteSave;
      $('btnGoogleSync').onclick = () => googleSignIn();
    }
    $('btnFit').onclick = () => {
      screenFit.on = !screenFit.on;
      try { localStorage.setItem('rift_fit', screenFit.on ? 'on' : 'off'); } catch {}
      fitScreen(); renderAccountModal();
    };
    $('btnCopyUid').onclick = () => copyTextWithFallback(localAccount.uid, _t('已复制本机账户 UID'));
    if ($('btnPickBossLook')) $('btnPickBossLook').onclick = () => { closeAccountModal(); openBossLookModal(); };
    $('btnSaveNickname').onclick = () => {
      const val = ($('accNicknameInput').value || '').trim();
      if (!val) { toast(_t('昵称不能为空')); return; }
      localAccount.nickname = val;
      saveLocalAccount(); markPlayed(); saveState();
      toast(_t('已更新店长昵称：') + val);
    };
  }

  // The one way in: from the cover, the settings and the pages that need an account (social.js, which bring the player back and ask no language).
  // A phone opens the window of Google only straight from a tap, so nothing is awaited before signIn().
  // Resolves to 'in', to 'away' when the page itself goes to Google and comes back (rift-cloud-redirect-login), or to '' when nobody signed in.
  async function googleSignIn(askLang = true) {
    if (!window.RiftCloud?.ready) { toast(_t('账户模块正在初始化，请稍候再试')); return ''; }
    try {
      const user = await window.RiftCloud.signIn();
      if (user) { await handlePostGoogleSignIn(); if (askLang) openLangPrompt(); }
      return user ? 'in' : 'away';
    } catch (err) {
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err?.code)) toast(_t('Google 登录失败：') + (err?.message || err?.code || _t('请检查弹窗权限')));
      return '';
    }
  }

  // The copies kept on this device (keepBackup) have no page of their own: progress belongs to the account.
  const noRoom = () => ASK.sure({ icon: '⚠️', title: _t('这台设备的空间不够'), text: _t('继续的话，被换掉的进度会找不回来。仍要继续吗？'), yes: _t('仍要继续'), danger: true });
  const fullState = () => ({ ...state, map: adventure.dump() });
  // Before the player replaces what is here. False (in a promise) when they decide to stop.
  const backupHere = async why => keepBackup('choice', why, copyOf(fullState())) || noRoom();
  // Puts another save in place and starts the game again with it. note goes into the sync record.
  function switchSave(full, note) {
    const { map, ...next } = full;
    if (next.story && state.story) next.story = window.RIFT_STORY?.merge(next.story, state.story) || next.story;   // what was read on either side stays read
    if (state.open) next.open = mergeOpen(next.open, state.open);   // what was opened on either side stays open
    if (QU) next.quests = QU.merge(next.quests || QU.fresh(), state.quests);   // quests done or a step made on either side stay
    localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    Object.assign(sync, note); keepSync();
    leaving = true;
    adventure.leave(map);
    setTimeout(() => location.reload(), 450);
  }
  let pendingCloudConflict = null;
  const DEVICES = ['iPhone / iPad', 'Android', 'Windows', 'Mac'];
  const thisDevice = isIOS ? DEVICES[0] : isAndroid ? DEVICES[1] : /Windows/.test(ua) ? DEVICES[2] : /Mac/.test(ua) ? DEVICES[3] : '';
  // The lit map has its own storage key, so it travels inside the cloud save and is taken out again.
  const cloudPayload = () => ({ account: localAccount, state: fullState(), shop: window.RIFT_SOCIAL?.card() || null, device: thisDevice });
  // chosen: the player picked the account copy, and the caller kept a backup first. Otherwise it follows by itself, and only when a backup could be kept.
  function applyCloudState(cloudData, chosen = false) {
    if (!cloudData?.state) return false;
    const uid = window.RiftCloud?.user?.uid;
    if (!chosen && (sync.uid || sync.played) && !keepBackup('auto', 'newer', copyOf(fullState()))) return false;
    try {
      switchSave(cloudData.state, uid ? { uid, at: cloudData.updatedAt || 0, line: cloudData.line || null, play: cloudData.play || null, played: false, trying: [] } : {});
      pendingCloudConflict = null;
      if (cloudData.account?.nickname) {
        localAccount.nickname = cloudData.account.nickname;
        saveLocalAccount();
      }
      toast(chosen || !sync.uid ? _t('已从云端恢复存档，正在刷新界面…') : _t('已载入你在其他设备上的最新进度'));
      return true;
    } catch {
      toast(_t('恢复云端存档失败'));
      return false;
    }
  }
  const notStarted = () => !state.bossPicked && !sync.played;   // the first thing a new player does is pick a look
  function updateCoverAccountUI() {
    const btn = $('btnCoverGoogle');
    const sub = $('coverAccountSub');
    if (!btn || !sub) return;
    if ($('btnCoverMove')) $('btnCoverMove').hidden = !notStarted() || !!window.RiftCloud?.user;
    const u = window.RiftCloud?.user;
    if ($('btnEnterGame')) $('btnEnterGame').textContent = u ? _t('▶ 进入餐厅') : _t('▶ 游客进入');
    if (u) {
      btn.classList.add('linked');
      btn.textContent = _t`✅ ${u.displayName || u.email || _t('Google 游戏账户')} · 已登录`;
      sub.textContent = pendingCloudConflict ? _t('有两份不同的进度 · 点击选择要玩哪一份') : _t('进度自动同步 · 点击管理账户');
    } else {
      btn.classList.remove('linked');
      btn.textContent = _t('G 使用 Google 登录');
      sub.textContent = _t('游客进度只保存在这台设备 · 登录后自动同步');
    }
  }
