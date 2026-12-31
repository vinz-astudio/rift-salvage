  const { logWrite, logVisit, logClose, logRows, logClock, logHash } = (() => {
  // ---- The log under the live view ----
  // The line under the diner stays one line. A tap opens the last LOG_MAX entries above it; a tap on the line or outside shuts it.
  // state.events stays the list of lines. What comes with them lives in state.eventLog: one [minute, hash of the line, note] per line, newest first.
  // The hash tells whether an entry still belongs to its line (a line put there by hand, or written before the log, has none: no time is shown).
  // Declared as functions and `var` on purpose: pushEvent may run before this part has run.
  var logUi = null, logOpen = false, visitLog = [];

  function logHash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return (h % 1679616).toString(36); }
  function logWrite(txt, note) {
    if (!Array.isArray(state.eventLog)) state.eventLog = [];
    state.eventLog.unshift([Math.floor(dinerNow() / 60000), logHash(txt), String(note || '').slice(0, 28)]);
    if (state.eventLog.length > LOG_MAX) state.eventLog.length = LOG_MAX;
    logRefresh();
  }
  // Lines with their time and note, newest first. A line whose entry is missing or does not match shows without a time.
  function logRows(events, log) {
    const rows = []; let at = 0;
    for (const text of Array.isArray(events) ? events : []) {
      const e = Array.isArray(log) ? log[at] : null;
      if (typeof text === 'string' && Array.isArray(e) && e[1] === logHash(text) && Number.isFinite(e[0])) { rows.push({ text, at: e[0] * 60000, note: typeof e[2] === 'string' ? e[2] : '' }); at++; }
      else rows.push({ text: String(text), at: 0, note: '' });
    }
    return rows.slice(0, LOG_MAX);
  }
  // 14:05, and with the date (3/9 14:05) when it is not from today.
  function logClock(ms, now = Date.now()) {
    if (!ms) return '';
    const d = new Date(ms), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return todayKey(ms) === todayKey(now) ? hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }
  const logEsc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  // On a visit: what the line showed during this visit. Memory only.
  function logVisit(scene) {
    if (scene !== visitScene) visitLog = [];
    if (logOpen) setTimeout(logRefresh, 0);
  }
  function logSaw(text) {
    if (!visitScene || !text || visitLog[0]?.text === text) return;
    visitLog.unshift({ text, at: Date.now(), note: '' });
    if (visitLog.length > LOG_MAX) visitLog.length = LOG_MAX;
    logRefresh();
  }
  function logRefresh() {
    if (!logUi || !logOpen) return;
    const rows = visitScene ? visitLog : logRows(state.events, state.eventLog), now = Date.now(), list = logUi.list;
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 24, top = list.scrollTop;
    list.innerHTML = rows.length ? rows.slice().reverse().map(r =>
      '<div class="ll-row"><span class="ll-at">' + logEsc(logClock(r.at, now)) + '</span><div class="ll-body"><div class="ll-text">' + logEsc(r.text) + '</div>' +
      (r.note ? '<div class="ll-note">' + logEsc(r.note) + '</div>' : '') + '</div></div>').join('') : '<div class="ll-empty">' + logEsc(_t('还没有记录')) + '</div>';
    logPlace();
    list.scrollTop = near ? list.scrollHeight : top;
  }
  // The panel stands on the line and reaches up to just under the top bar, never above the stage.
  function logPlace() {
    const stage = logUi.box.parentElement.getBoundingClientRect(), line = logUi.line.getBoundingClientRect();
    logUi.box.style.bottom = Math.max(0, Math.round(stage.bottom - line.top)) + 'px';
    logUi.box.style.maxHeight = Math.max(80, Math.round(line.top - stage.top - 6)) + 'px';
  }
  function logSet(on) {
    if (!logUi || on === logOpen) return;
    if (on && (mainMode !== 'rest' || editMode || openWindow || logUi.line.offsetParent === null)) return;
    logOpen = on;
    logUi.box.hidden = !on;
    logUi.line.setAttribute('aria-expanded', String(on));
    logUi.line.classList.toggle('open', on);
    if (on) { logRefresh(); logUi.list.scrollTop = logUi.list.scrollHeight; }
  }
  function logClose() { if (logOpen) logSet(false); }
  function logInit() {
    const line = $('liveTicker'), box = $('liveLog'), list = $('liveLogList');
    if (!line || !box || !list) return;
    logUi = { line, box, list };
    line.setAttribute('aria-expanded', 'false'); line.setAttribute('aria-controls', 'liveLog');
    line.addEventListener('click', () => { logSet(!logOpen); });
    document.addEventListener('pointerdown', e => {
      const t = e.target;
      if (!logOpen || !t || box.contains(t) || line.contains(t) || t.closest?.('.key-wrap')?.contains(line)) return;
      logSet(false);
    }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') logClose(); });
    window.addEventListener('resize', () => { if (logOpen) logPlace(); });
    if (typeof MutationObserver === 'function') new MutationObserver(() => logSaw(line.textContent)).observe(line, { childList: true, characterData: true, subtree: true });
  }
  logInit();

    return { logWrite, logVisit, logClose, logRows, logClock, logHash };
  })();
