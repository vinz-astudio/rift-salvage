  const $ = id => document.getElementById(id);
  // GM tools: only for the player IDs in D.GMS, and only while their switch in Settings is on. The ID comes from the signed-in account.
  // This check runs on the device, and a changed page can pass it. So a GM tool may touch the own save or this device, never the server's data of others.
  const gmAccount = () => D.GMS.includes(window.RIFT_SOCIAL?.code()), gmOn = () => gmAccount() && localAccount.gmEnabled === true;
  function paintGM() { const on = document.documentElement?.classList; on?.toggle('gm-account', gmAccount()); on?.toggle('gm', gmOn()); }
  const { cue: sound, impact } = window.BistroAudio;
  const cue = name => { if (!away) sound(name); };
  // What the diner does by itself is heard only where it is seen: not while exploring, farming, in the codex or on a visit.
  const dinerCue = name => { if (mainMode === 'rest' && !visitScene) cue(name); };
  // Another page, tab or filter starts at the top of its list. Drawing the same page again (buying, upgrading,
  // ticking) leaves the list where it is. Without a page name the list always goes to the top.
  const pageShown = new WeakMap();
  function pageTop(list, page) {
    if (!list) return;
    if (page !== undefined) { if (pageShown.get(list) === page) return; pageShown.set(list, page); }
    list.scrollTop = 0;
  }
  // html: the words hold pictures of the game's own things (itemIco, kitPic). Never for words a player typed.
  function toast(txt, html = false) {
    const el = $('toast'); if (html) el.innerHTML = txt; else el.textContent = txt;
    if (!html && /\b[IV]+\s*级|\bTier [IV]+\b|\bIV\b/.test(txt)) {
      el.innerHTML = D.rarityText(String(txt).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
    }
    el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2200);
  }
  // The game's own question card, in place of the browser's confirm() and prompt(): it keeps the game's look and does not
  // freeze the camera on iPhone. sure({ title, text, yes, danger, icon }) gives true or false;
  // text({ title, text, value, max, lines }) gives the words typed, or null. window.RIFT_ASK lets the other files use it.
  const ASK = (() => {
    let box = null, done = null, last = null;
    const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && done) done(null); });
    function open(o, field = '') {
      if (done && o.only) return last.then(() => open(o, field));     // news, such as a rare find by a guest, waits: it must not shut a question or a name being typed
      if (done) done(null);
      if (!box) { box = document.createElement('div'); box.className = 'ask-modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); $('app').appendChild(box); }
      box.innerHTML = `<div class="ask-card${o.danger ? ' danger' : ''}${o.rare ? ' rare' : ''}">${o.icon ? `<div class="ask-icon" aria-hidden="true">${o.icon}</div>` : ''}<h3>${esc(o.title)}</h3>`
        + `${o.text ? `<p>${o.html ? o.text : esc(o.text)}</p>` : ''}${field}<div class="ask-keys">${o.only ? '' : `<button class="ask-no" data-ask="no">${esc(o.no || _t('取消'))}</button>`}`
        + `<button class="ask-yes" data-ask="yes">${esc(o.yes || _t('确定'))}</button></div></div>`;
      box.classList.add('open');
      return last = new Promise(res => {
        const input = box.querySelector('.ask-field');
        done = v => { done = null; box.classList.remove('open'); box.innerHTML = ''; res(v); };
        if (!o.only) box.querySelector('[data-ask="no"]').onclick = () => done(null);
        box.querySelector('[data-ask="yes"]').onclick = () => done(input ? input.value : true);
        box.onclick = e => { if (e.target === box) done(null); };
        if (input) { input.focus(); input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && input.tagName === 'INPUT') done(input.value); }; }
      });
    }
    return {
      sure: o => open(o).then(v => v === true),
      text: o => open(o, o.lines ? `<textarea class="ask-field" rows="4">${esc(o.value)}</textarea>` : `<input class="ask-field" type="text" maxlength="${o.max || 40}" value="${esc(o.value)}">`)
    };
  })();
  window.RIFT_ASK = ASK;
  // The game's own drop-down, in place of <select>: the browser draws the open list of a <select> itself, in the look of the phone.
  // key({ list, value, name, attr }) gives the HTML of the key, fill(key, list, value) sets a key that is already on the page.
  // list: [[value, words, colour?], ...]; the first row is the usual choice. The key keeps the choice in .value and fires "change", like a <select>.
  const PICK = (() => {
    const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
    const rowOf = (list, value) => list.find(([v]) => String(v) === String(value)) || list[0];
    let menu = null, from = null;
    function key({ list, value, name, attr = '' }) {
      const now = rowOf(list, value);
      return `<button type="button" class="drop-key${now === list[0] ? '' : ' set'}" ${attr} value="${esc(now[0])}" data-name="${esc(name)}" data-list="${esc(JSON.stringify(list))}" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(name)} · ${esc(now[1])}"><span>${esc(now[1])}</span></button>`;
    }
    function fill(el, list, value, name = el.dataset.name || '') {
      const now = rowOf(list, value), rows = JSON.stringify(list);
      if (el.dataset.list === rows && el.dataset.now === String(now[0]) && el.dataset.name === name) return;      // the menu asks again on every tick
      el.value = el.dataset.now = String(now[0]); el.dataset.name = name; el.dataset.list = rows;
      el.classList.toggle('set', now !== list[0]);
      el.setAttribute('aria-label', name + ' · ' + now[1]);
      el.innerHTML = `<span>${esc(now[1])}</span>`;
    }
    function close(focus) {
      if (!menu) return;
      menu.remove(); menu = null;
      from.setAttribute('aria-expanded', 'false');
      if (focus) from.focus?.({ preventScroll: true });
    }
    function open(el) {
      close();
      from = el;
      const list = JSON.parse(el.dataset.list || '[]'), app = $('app'), room = app.getBoundingClientRect(), box = el.getBoundingClientRect();
      menu = document.createElement('div');
      menu.className = 'drop-veil';
      menu.innerHTML = `<div class="drop-list" role="listbox" aria-label="${esc(el.dataset.name)}">${list.map(([v, words, colour]) => `<button type="button" role="option" aria-selected="${String(v) === el.value}" value="${esc(v)}"${colour ? ` style="--pc:${esc(colour)}"` : ''}><span>${esc(words)}</span></button>`).join('')}</div>`;
      app.appendChild(menu);
      el.setAttribute('aria-expanded', 'true');
      // Under its key, or above it where there is more room; never past the edge of the page.
      const card = menu.firstElementChild, under = room.bottom - box.bottom - 14, over = box.top - room.top - 14, up = under < Math.min(card.scrollHeight, 220) && over > under;
      card.style.minWidth = Math.round(box.width) + 'px';
      card.style.maxHeight = Math.round(Math.min(up ? over : under, 420)) + 'px';
      card.style.left = Math.round(Math.max(8, Math.min(box.left - room.left, room.width - card.offsetWidth - 8))) + 'px';
      if (up) card.style.bottom = Math.round(room.bottom - box.top + 5) + 'px'; else card.style.top = Math.round(box.bottom - room.top + 5) + 'px';
      const rows = [...card.querySelectorAll('[role="option"]')], now = rows.find(r => r.getAttribute('aria-selected') === 'true') || rows[0];
      now?.focus({ preventScroll: true }); now?.scrollIntoView({ block: 'nearest' });
      menu.onclick = e => {
        const row = e.target.closest('[role="option"]');
        if (!row) { if (e.target === menu) close(true); return; }
        const chosen = row.value;
        close(true);
        if (chosen === el.value) return;
        fill(el, list, chosen);
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      menu.onkeydown = e => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], at = rows.indexOf(document.activeElement);
        if (step) { e.preventDefault(); rows[(at + step + rows.length) % rows.length].focus(); }
        else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(true); }
      };
    }
    document.addEventListener('click', e => { const el = e.target?.closest?.('.drop-key'); if (el && !el.disabled) open(el); });
    window.addEventListener('resize', () => close());
    return { key, fill };
  })();
  // For steps that cannot be undone: the first tap explains, a second one within 3 seconds goes ahead.
  let armedTap = { key: '', at: 0 };
  function tapTwice(key, text) {
    if (armedTap.key === key && Date.now() - armedTap.at <= 3000) { armedTap = { key: '', at: 0 }; return true; }
    armedTap = { key, at: Date.now() };
    toast(text);
    return false;
  }
  // How many recipes of the collection (D.COLLECTION, 108) are learned. A retired one that was learned long ago is not counted: never above the whole.
  const collectedCount = () => D.COLLECTION.filter(r => state.urUnlocked.includes(r.id)).length;
  // Something ultra-rare may turn up each time `on` happens, one at a time, and never the same one twice. A card tells of it once the result is on the screen.
  const rareText = r => { const x = !r.own ? r : r.tab === 'recipe' ? D.UR_RECIPES.find(y => y.id === r.id) : r.tab === 'furn' ? D.FURNITURE.find(y => y.id === r.id) : D.EQUIP_ITEMS[r.id];
    return { name: x.name.replace(_t('【UR】'), ''), desc: x.desc || x.bonusText }; };
  function rollRare(on) {
    const r = D.RARES.find(x => x.on === on && !state.rares.includes(x.id) && Math.random() < x.p);
    if (!r) return null;
    foundRare(r);
    return r;
  }
  // The story of the diner (story.js) gives one: just as if it had been found, and nothing at all when the player has it already.
  function giveRare(id) {
    const r = D.RARES.find(x => x.id === id);
    if (!r || state.rares.includes(id) || (r.tab === 'recipe' && state.urUnlocked.includes(id))) return false;
    foundRare(r);
    return true;
  }
  function foundRare(r) {
    state.rares.push(r.id);
    if (r.tab === 'recipe' && !state.urUnlocked.includes(r.id)) learnUR(D.UR_RECIPES.find(x => x.id === r.id));
    if (r.own && r.tab === 'furn') state.furnitureInv[r.id] = (state.furnitureInv[r.id] || 0) + 1;
    if (r.own && r.tab === 'gear') { window.RIFT_ADVENTURE.gainGear(state.adv, r.id); if (!state.adv.locked.includes(r.id)) state.adv.locked.push(r.id); }
    saveState();
    const { name, desc } = rareText(r), page = Object.values(CODEX).flat().find(([tab]) => tab === r.tab)[1];
    const where = { recipe: _t('已加入你的菜谱。'), furn: _t('已放进布置库存。'), gear: _t('已放进装备仓库，并且上了锁。') }[r.own ? r.tab : ''] || _t('已收进图鉴。');
    pushEvent(_t`✨ 找到奇珍「${name}」`);
    setTimeout(() => { cue('upgrade'); impact([60, 50, 60, 50, 140], true); ASK.sure({ only: true, rare: true, html: true, icon: D.rarePic(r.id), title: name, text: `<b>${_t`奇珍 · ${page}`}</b><br>${desc}<br><small>${where}</small>`, yes: _t('收下') }); }, 700);
  }
  function pushEvent(txt) {
    if (away) return;
    state.events.unshift(txt);
    if (state.events.length > 4) state.events.length = 4;
    if ($('liveTicker') && !window.RIFT_GAME?.visiting) $('liveTicker').textContent = txt;      // on a visit the line belongs to the other diner
  }
  function markDiscoveredItem(id) {
    if (id && D.ITEMS[id] && !state.discoveredItems.includes(id)) state.discoveredItems.push(id);
  }
  function markMet(id) {
    if (!state.met.includes(id)) state.met.push(id);
  }
  function todayKey(ms) {
    const d = ms ? new Date(ms) : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const offeredDaily = () => D.DAILY_QUEST_TEMPLATES.filter(t => !t.needs || state[t.needs]?.auto || state[t.needs]?.set);
  function ensureDailyQuests() {
    const today = todayKey();
    if (state.daily.date === today && Array.isArray(state.daily.quests) && state.daily.quests.length === 4) {
      // A task that is no longer given out (upgrades, which end at the top level) makes way for another, unless it is already done.
      const stale = q => !D.DAILY_QUEST_TEMPLATES.some(t => t.type === q.type) && !q.claimed && q.prog < q.target;
      if (!state.daily.quests.some(stale)) return;
      state.daily.quests.forEach((q, i, all) => {
        if (!stale(q)) return;
        const free = offeredDaily().filter(t => !all.some(x => x.type === t.type));
        all[i] = { ...free[Math.floor(Math.random() * free.length)], prog: 0, claimed: false };
      });
      saveState();
      return;
    }
    const pool = offeredDaily();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    // The main quest asks for one daily reward, so a new player always gets the task that fills by itself.
    if (!state.guide.done) pool.sort((a, b) => (b.type === 'serve_customer') - (a.type === 'serve_customer'));
    state.daily = {
      date: today,
      quests: pool.slice(0, 4).map(q => ({ ...q, prog: 0, claimed: false }))
    };
    saveState();
  }
  // The opening of the main quest: guests are neither picky nor fall ill, as a new player could not tell why.
  const firstDay = () => !state.guide.done && !state.guide.off && state.guide.at[0] < 5;
  // What the main quest of a new player counts (guide.js).
  // The lessons of each feature (lessons.js) count for everybody, always.
  function noteGuide(type, amount = 1) {
    state.lessons.n[type] = (state.lessons.n[type] || 0) + amount;
    const g = state.guide;
    if (g && !g.done) (g.n ||= {})[type] = (g.n[type] || 0) + amount;
  }
  // The best so far instead of a sum.
  function noteBest(type, value) { state.lessons.n[type] = Math.max(state.lessons.n[type] || 0, value); }
  function advanceDailyQuest(type, amount = 1) {
    noteGuide(type, amount);
    ensureDailyQuests();
    let updated = false;
    for (const q of state.daily.quests) {
      if (q.type === type && !q.claimed && q.prog < q.target) {
        q.prog = Math.min(q.target, q.prog + amount);
        updated = true;
      }
    }
    if (updated && !away && openWindow === 'daily') renderDaily();
  }
  ensureDailyQuests();
  function activeItems() { return state.boxes[0]; }
  function setActiveItems(arr) { state.boxes = [arr]; }

  // ---- Colored Star Badges (Orange Tangerines & Green Skulls) ----
  const SKULL_SVG = `<svg class="skull-svg" viewBox="0 0 24 24" fill="#3ee864" aria-hidden="true"><path d="M12 2C7.03 2 3 5.8 3 10.5c0 2.77 1.4 5.23 3.57 6.76V20c0 1.1.9 2 2 2h6.86c1.1 0 2-.9 2-2v-2.74C19.6 15.73 21 13.27 21 10.5 21 5.8 16.97 2 12 2zm-3.2 10.5a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6zm6.4 0a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6zm-4.2 5.5v-2h2v2h-2z"/></svg>`;
  // The two ratings of a dish for the top right corner of its card: five oranges over five skulls, lit up to the rating.
  // The five ultra-rare dishes have six oranges, in a row of six.
  function starCorner(dish) {
    const row = (kind, icon, n, top = 5) => `<i class="${kind}">${Array.from({ length: top }, (_, k) => `<i${k < n ? '' : ' class="off"'}>${icon}</i>`).join('')}</i>`;
    const good = dish.edibleStars || 0, dark = dish.darkStars || 0, six = good > 5;
    const words = six ? _t`可食星级 ${good}/6，暗黑星级 ${dark}/5` : _t`可食星级 ${good}/5，暗黑星级 ${dark}/5`;
    return `<i class="star-corner" role="img" aria-label="${words}">${row('edible', '🍊', good, six ? 6 : 5)}${row('dark', SKULL_SVG, dark)}</i>`;
  }

