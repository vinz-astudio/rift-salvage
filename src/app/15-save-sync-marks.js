  // ---- What this device knows about the account copy (cloud-sync.js explains the stamps).
  // uid, at, line, play: the copy that our progress was last equal to. played: the player did something since.
  // trying: writes whose answer never came; one of them may have reached the account.
  const SYNC_KEY = 'rift_cloud_v2', BACKUP_KEY = 'rift_backup_v1', TAB_KEY = 'rift_tab_v1';
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const TAB = newId();
  let otherTab = false, saveBroken = null, plays = 0;
  try { localStorage.setItem(TAB_KEY, TAB); } catch {}
  const sync = (() => {
    const none = { uid: null, at: 0, line: null, play: null, played: false, trying: [] };
    try {
      const kept = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null');
      if (kept) return { ...none, ...kept, trying: Array.isArray(kept.trying) ? kept.trying : [] };
      if (!localStorage.getItem(SAVE_KEY)) return none;
      // A save from before v13.31: nobody noted whether it holds unsynced play, so it counts as played.
      none.played = true;
      const marks = Object.keys(localStorage).filter(k => k.startsWith('rift_sync_'));
      if (marks.length === 1) Object.assign(none, { uid: marks[0].slice(10), at: JSON.parse(localStorage.getItem(marks[0]))?.at || 0 });
    } catch {}
    return none;
  })();
  function keepSync() {
    if (otherTab) return;
    try { localStorage.setItem(SYNC_KEY, JSON.stringify(sync)); } catch {}
  }
  function markPlayed() {
    plays++;
    if (!sync.played) { sync.played = true; keepSync(); }
  }
  // Progress about to be replaced is kept here first. A player's own choice keeps three, automatic updates keep one.
  function backups() {
    try { const list = JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]'); return Array.isArray(list) ? list : []; } catch { return []; }
  }
  function keepBackup(kind, why, copy) {
    const count = {}, one = { id: newId(), at: Date.now(), kind, why, ...copy };
    const list = [one, ...backups()].filter(b => (count[b.kind] = (count[b.kind] || 0) + 1) <= (b.kind === 'choice' ? 3 : 1));
    for (;;) {
      try { localStorage.setItem(BACKUP_KEY, JSON.stringify(list)); return true; } catch {
        if (list.length < 2) return false;
        const auto = list.map(b => b.kind).lastIndexOf('auto');
        list.splice(auto > 0 ? auto : list.length - 1, 1);
      }
    }
  }
  const copyOf = (st, extra = {}) => ({ gold: st.gold || 0, rep: st.rep || 0, lv: st.exploreLv || 1, data: JSON.stringify(st), ...extra });

  let state = loadState();
  D.useFinds(() => state.finds);   // what the player found counts as known wherever D.knownTaste is asked
  if (saveBroken) {
    // The save could not be read. Keep the text, and never let the fresh start replace the account copy by itself.
    keepBackup('broken', 'broken', { data: saveBroken });
    Object.assign(sync, { uid: null, at: 0, line: null, play: null, played: true });
  }
  keepSync();
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  let activeAccountTab = 'account';

  let camActive = false, camStream = null;
  let mainMode = 'rest'; // rest | hub | ar | farm | codex
  let editMode = false;
  let mode = 'idle'; // idle | pick | capture | loot
  let candidates = [], activeTarget = null;
  let capAngle = 0, capDir = 1, capTargetDeg = 0, capHits = 0, capStab = 100, capCombo = 0, capMaxCombo = 0, capRaf = null;
  let capTravel = 0, capLaps = 0, capMissed = false;

  let selectedUid = null;
  let openWindow = null;                                                                    // the open window, see WINDOWS
  let wide = false;                                              // a computer with a wide window: two columns, see seatColumns()
  const dinerSeen = () => wide || mainMode === 'rest';           // the diner is on the screen (the left column, when wide)
  const windowUp = () => !!openWindow && !(wide && openWindow === 'rest');   // a window the player has opened; the running of the diner is what the right column shows by itself
  const pageOf = { rest: 'upg', menu: 'price', kitchen: 'tools', trip: 'stats', skills: 'tree' };   // the tab each window shows
  const onPage = (win, page) => openWindow === win && pageOf[win] === page;
  let heatTimer = null;

  // Merchant state
  let activeMerchant = null; // { type, lv, offer, furnOffer, candIdx }
  let activeMerchantTab = 'buy';

  let lab = null;
  lab = resetLabState();

  // What the lab page shows. The dish itself is in the save (state.labDraft).
  function resetLabState() {
    stopHeating();
    return { view: 'pot', method: 'flame', target: 120, last: null, look: null };
  }

  // Also reads an imported file: then the text comes in, and a bad one throws.
  function loadState(text = null) {
    let raw = text;
    try {
      raw ??= localStorage.getItem(SAVE_KEY);
      if (!raw) return Object.assign(defaultState(), { boxV: BOX_VERSION, energyAt: energySlot(), priceV: 3, staffNamesV: 1, wageV: 1, waiterV: 1 });
      const saved = JSON.parse(raw), parsed = Object.assign(defaultState(), saved);   // boxV, energyAt, priceV, staffNamesV, wageV and waiterV are not in the defaults: an old save still says what it had
      // Whoever already runs a diner needs no first steps.
      if (!saved.guide && (saved.dishes?.length || saved.staff?.length || saved.floor)) parsed.guide = { v: 5, at: [0, 0, 0, 0], seen: [], n: {}, done: true };
      if (!saved.story) parsed.story = { seen: [], v: 2, old: true };   // a save from before the story: story.js sorts out what it has reached
      if (!saved.open || typeof saved.open !== 'object') parsed.open = { all: true, foods: [], gifts: [], feats: [] };   // a save from before the levels opened things locks nothing at all
      if (!Number.isInteger(saved.keptAt)) delete parsed.keptAt;   // written before v14.14: normalizeExplore sorts it at its level, once
      if (!saved.labStep) delete parsed.labStep;   // begun before the steps of the lab: normalizeExplore gives it all of them if it had the lab
      if (!saved.paced) delete parsed.paced;   // begun before v14.32: nothing is paced, and nothing closes
      if (!('news' in saved)) delete parsed.news;   // a player from before this release: tellNews writes to the game mail
      if (!saved.quests) delete parsed.quests;   // a save from before the quests: normalizeExplore takes over the stories heard on this device
      if (!('ratings' in saved)) delete parsed.ratings;   // written before the rating: normalizeExplore lets it collect its first guests
      if (!Array.isArray(parsed.boxes) || !parsed.boxes.length) parsed.boxes = [[]];
      if (!Array.isArray(parsed.seats) || parsed.seats.length < 8) parsed.seats = [null, null, null, null, null, null, null, null];
      if (!Array.isArray(parsed.staging)) parsed.staging = [];
      if (!Array.isArray(parsed.urUnlocked)) parsed.urUnlocked = [];
      if (!Array.isArray(parsed.discoveredItems)) parsed.discoveredItems = [];
      if (!Array.isArray(parsed.discoveredMerchants)) parsed.discoveredMerchants = [];
      if (!Array.isArray(parsed.met)) parsed.met = [];
      if (!Array.isArray(parsed.rares)) parsed.rares = [];
      if (!parsed.furnitureInv || typeof parsed.furnitureInv !== 'object') parsed.furnitureInv = {};
      if (!Array.isArray(parsed.layout)) parsed.layout = defaultState().layout;
      parsed.layout.forEach((n, i) => { if (n.uid === undefined) n.uid = 'old' + i; });
      if (!parsed.daily || typeof parsed.daily !== 'object') parsed.daily = { date: '', quests: [] };
      if (!Array.isArray(parsed.events)) parsed.events = [];
      parsed.events = parsed.events.filter(e => typeof e === 'string').slice(0, 12);
      parsed.eventLog = Array.isArray(parsed.eventLog) ? parsed.eventLog.filter(e => Array.isArray(e) && Number.isFinite(e[0]) && typeof e[1] === 'string').slice(0, 12) : [];   // a save from before the log has no times: its lines show without one
      if (!parsed.market || typeof parsed.market !== 'object') parsed.market = defaultState().market;
      if (!Array.isArray(parsed.market.offers)) parsed.market.offers = [];
      return normalizeExplore(parsed);
    } catch (err) {
      if (text !== null) throw err;
      saveBroken = raw;
      return defaultState();
    }
  }
  let away = false;         // running the time the player was gone, without sound, messages or redraws
  let leaving = false;
  let goneAgain = null;      // the lists noteOwned looks through, set with the codex
  function saveState() {
    if (away) return;
    noteOwned();
    try {
      if (leaving || otherTab) return;                       // a cloud save was just written and the page is about to reload
      const tab = localStorage.getItem(TAB_KEY);
      if (tab && tab !== TAB) { giveWay(); return; }
      state.accountUid = localAccount.uid;
      window.RIFT_FUN?.keep(state);
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      queueSync();
    } catch {}
  }
