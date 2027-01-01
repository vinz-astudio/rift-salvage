  // ---- Syncing with the account. Progress that holds something the player did is never replaced without asking.
  let seenUid = null, settledUid = null, syncing = null, syncTimer = null, lastTry = 0, lastPush = 0;
  const entered = () => !!$('coverScreen')?.classList.contains('hidden');
  // What to do with the account copy: 'push' ours over it, 'load' it, 'ask' the player, or 'keep' both as they are.
  // Each write costs two of the 20,000 that are free per day for all players together. While the game stays open, what the
  // player did goes up about every 3 minutes, what the diner earned by itself every 5; leaving and coming back send at once.
  // Looking costs one read and comes every 90 seconds, so that a newer copy of another device is noticed well before the next write.
  const LOOK = 90000, PLAY_PUSH = 170000, IDLE_PUSH = 300000;      // 170: the second look is due a little before 180 seconds
  function judgeCopy(copy, uid, idle) {
    if (!copy) return 'push';
    const own = sync.uid === uid, stamped = !!copy.rev && copy.revAt === copy.updatedAt;
    if (own && copy.updatedAt === sync.at) {                                     // nobody wrote since
      const since = Math.abs(Date.now() - lastPush);
      if (sync.played) return !idle || since >= PLAY_PUSH ? 'push' : 'keep';     // only the timer waits
      return idle && since >= IDLE_PUSH ? 'push' : 'keep';
    }
    if (stamped && sync.trying.includes(copy.rev)) return 'push';               // our own write, only its answer got lost
    // kin: every write since then was made on top of the copy we had. Older game versions write blindly and break this.
    const kin = own && stamped && !!copy.line && copy.line === sync.line;
    if (!sync.played) return !own || kin ? 'load' : 'ask';
    return kin && !!sync.play && copy.play === sync.play ? 'push' : 'ask';      // the other device only idled
  }
  function readCopy(copy) {
    let full = null;
    try { full = JSON.parse(copy.stateJson); } catch {}
    if (!full || typeof full !== 'object') throw new Error(_t('账户里的进度读不出来，已停止同步以免盖掉它'));
    return { ...copy, state: full, summary: copy.summary || { gold: full.gold, rep: full.rep, exploreLv: full.exploreLv } };
  }
  // over: the account copy the player decided to replace.
  // idle: the look of the timer. It also sends what the diner earned by itself, and lets what was played wait for its turn.
  // A mere look, on opening or coming back, leaves an unplayed account copy alone and sends what was played at once.
  let lazy = false;      // the exchange on its way is the timer's
  function syncNow(over = null, idle = false) {
    // The timer's exchange may leave what was played for later: whoever cannot wait asks again after it.
    if (syncing && lazy && !idle) return syncing.catch(() => null).then(() => syncNow(over));
    if (!syncing) lazy = idle;
    return syncing ??= exchangeSave(over, idle).finally(() => { syncing = null; });
  }
  async function exchangeSave(over, idle) {
    const cloud = window.RiftCloud, uid = cloud?.user?.uid;
    if (!uid || leaving || otherTab || (pendingCloudConflict && !over)) return null;
    lastTry = Date.now();
    const rev = newId(), before = plays, mail = [...(state.social?.seen || [])];
    sync.trying = [...sync.trying, rev].slice(-5); keepSync();
    const out = await cloud.exchange({ ...cloudPayload(), rev, played: sync.played || !!over },
      copy => leaving || otherTab ? 'stop' : over && copy?.updatedAt === over.updatedAt ? 'push' : judgeCopy(copy, uid, idle));
    if (!out || out.verdict === 'stop' || leaving || otherTab || cloud.user?.uid !== uid) return null;
    const { verdict, copy, old } = out;
    if (verdict === 'keep') {
      sync.trying = []; keepSync();
      settle(uid, sync.played ? [] : mail);      // what still waits may hold new mail: it stays on the server
      if (sync.played) queueSync();
      return 'keep';
    }
    if (verdict === 'push') {
      lastPush = Date.now();
      // What another device earned while standing open gives way to what the player did here.
      if (old && !over && old.updatedAt !== sync.at && !sync.trying.includes(old.rev)) keepBackup('auto', 'idle', { gold: old.summary?.gold, rep: old.summary?.rep, lv: old.summary?.exploreLv, data: old.stateJson });
      Object.assign(sync, { uid, at: copy.updatedAt, line: copy.line, play: copy.play, played: plays !== before, trying: [] }); keepSync();
      settle(uid, mail);
      if (out.created) toast(_t('🎉 已创建 Google 游戏账户，进度会自动同步！'));
      return 'push';
    }
    const cloudData = readCopy(copy);
    if (verdict === 'load' && applyCloudState(cloudData)) return 'load';
    pendingCloudConflict = cloudData;
    updateCoverAccountUI();
    askWhichSave();
    return 'ask';
  }
  // mail: the messages that the account copy holds by now.
  function settle(uid, mail) {
    pendingCloudConflict = null; settledUid = uid;
    updateCoverAccountUI();
    window.dispatchEvent(new CustomEvent('rift-save-synced', { detail: { mail } }));
  }
  // The question waits for the end of a fight.
  function askWhichSave() {
    if (!pendingCloudConflict || leaving) return;
    if (mode === 'capture' || adventure.busy()) { setTimeout(askWhichSave, 3000); return; }
    openAccountModal('account');
  }
  function queueSync() {
    if (syncTimer || pendingCloudConflict || !window.RiftCloud?.user || !entered()) return;
    syncTimer = setTimeout(() => { syncTimer = null; syncNow(null, true).catch(() => null); }, Math.max(2500, LOOK - (Date.now() - lastTry)));
  }
  async function handlePostGoogleSignIn() {
    const cloud = window.RiftCloud;
    if (!cloud?.user) return;
    seenUid = cloud.user.uid;
    localAccount.googleLinked = true;
    localAccount.googleEmail = cloud.user.email || null;
    saveLocalAccount();
    updateCoverAccountUI();
    try {
      if (settledUid !== seenUid) await syncNow();
    } catch (err) {
      toast(_t('读取游戏账户进度失败：') + (err?.message || _t('请稍后重试')));
    }
    if ($('accountModal').classList.contains('open')) renderAccountModal();
  }
  window.addEventListener('rift-cloud-change', () => {
    const cloud = window.RiftCloud;
    updateCoverAccountUI(); paintGM();
    if (cloud?.user && seenUid !== cloud.user.uid) handlePostGoogleSignIn();
    if ($('accountModal').classList.contains('open') && document.activeElement?.id !== 'accNicknameInput') renderAccountModal();
  });
  window.addEventListener('rift-cloud-redirect-login', () => handlePostGoogleSignIn().then(() => { if (!window.RIFT_SOCIAL?.returning) openLangPrompt(); }));
  window.addEventListener('online', () => { syncNow().catch(() => null); });
  // Leaving sends the last progress, coming back first looks for a newer copy.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (sync.played) { saveState(); syncNow().catch(() => null); } return; }
    if (otherTab) { location.reload(); return; }
    if (pendingCloudConflict) askWhichSave(); else syncNow().catch(() => null);
  });
  // A window that stayed in sight, as on a computer, looks again when the player turns to it.
  window.addEventListener('focus', () => { if (!document.hidden && !pendingCloudConflict && Date.now() - lastTry > 10000) syncNow(null, true).catch(() => null); });
  // Only the diner itself counts as playing, not the cover and the settings.
  for (const kind of ['pointerdown', 'keydown']) document.addEventListener(kind, e => {
    if (leaving || otherTab || !entered() || e.target?.closest?.('#accountModal,#langModal,#helpModal')) return;
    markPlayed();
  }, true);

  // The same game open twice in one browser shares one save. The window opened last keeps it, the other stops saving.
  function giveWay() {
    if (otherTab || leaving) return;
    otherTab = true;
    adventure.leave();
    toast(_t('游戏已在另一个窗口打开，这里先停下。回到这个窗口会重新载入。'));
  }
  window.addEventListener('storage', e => { if (e.key === TAB_KEY && e.newValue && e.newValue !== TAB) giveWay(); });
  window.addEventListener('focus', () => { if (otherTab) location.reload(); });

  $('btnAccount').onclick = () => openAccountModal();
  $('closeAccount').onclick = closeAccountModal;
  $('accountModal').onclick = e => { if (e.target === $('accountModal')) closeAccountModal(); };
  document.querySelectorAll('[data-atab]').forEach(b => {
    b.onclick = () => {
      activeAccountTab = b.dataset.atab;
      document.querySelectorAll('[data-atab]').forEach(x => x.classList.toggle('active', x.dataset.atab === activeAccountTab));
      renderAccountModal();
    };
  });
  // A save as text: what the install page in the browser copied (install.js). It asks before it replaces a game that has begun.
  async function importSave(text) {
    try {
      const parsed = JSON.parse(text || '{}');
      const nextState = parsed.state || parsed;
      if (!nextState || !Array.isArray(nextState.boxes)) throw new Error('bad');
      const { map = parsed.map, ...rest } = nextState, ready = loadState(JSON.stringify(rest));   // a file it cannot read changes nothing
      const fresh = notStarted();
      if (!fresh && (!await ASK.sure({ icon: '⚠️', title: _t('用带来的进度换掉现在的？'), text: _t('现在的进度找不回来。'), yes: _t('换掉'), danger: true }) || !await backupHere('import'))) return;
      if (fresh && typeof parsed.account?.nickname === 'string' && parsed.account.nickname) { localAccount.nickname = parsed.account.nickname.slice(0, 20); saveLocalAccount(); }
      markPlayed();
      state = ready; rescueFrontItems(state); restoreExploration(); setTimeout(reportPlacement, 1500);
      adventure.restore(map); setMainMode('rest');
      state.seenAt = Date.now();                          // an old file earns nothing for its age
      saveState(); updateHUD(); renderBag(); drawWindow();
      updateCoverAccountUI();
      toast(_t('已带入旧进度！'));
      renderAccountModal();
    } catch {
      toast(_t('这份进度读不出来'));
    }
  }
  // The installed app on an iPhone cannot read what Safari keeps, so progress from there comes over the clipboard.
  async function pasteSave() {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch { text = await ASK.text({ title: _t('读不到剪贴板'), text: _t('请把复制的进度粘贴在这里：'), lines: true, yes: _t('带入') }) || ''; }   // the phone said no
    if (/^\s*\{[^]*"boxes"/.test(text)) { return importSave(text); }
    toast(_t('没有读到进度。请先回浏览器打开游戏网址，点「复制进度」，再回来点这里。'));
  }
  if ($('btnCoverMove')) $('btnCoverMove').onclick = pasteSave;
  if ($('btnCoverNew')) { $('btnCoverNew').hidden = !window.RIFT_NEW_HOME; $('btnCoverNew').onclick = () => window.RIFT_SOCIAL?.open('move'); }
  // For the move to the new address (social.js). True once the account holds everything up to this moment, also what the diner earned by itself.
  async function syncAll() {
    saveState(); markPlayed();
    for (let i = 0; i < 3 && sync.played; i++) if (!['push', 'keep'].includes(await syncNow())) break;      // the first may have begun before the last tap
    return !sync.played && !pendingCloudConflict;
  }
  const saveText = () => JSON.stringify({ version: 6.1, account: { nickname: localAccount.nickname || '' }, state: fullState() });      // what importSave reads

  let stopCoverAnim = P && P.drawCoverArt ? P.drawCoverArt($('coverCanvas')) : null;
  let restRenderer = null;
  let pendingBossSprite = 8;
