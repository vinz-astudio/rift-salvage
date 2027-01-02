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
      box.innerHTML = `<div class="ask-card${o.danger ? ' danger' : ''}${o.rare ? ' rare' : ''}${o.cls ? ' ' + o.cls : ''}">${o.icon ? `<div class="ask-icon" aria-hidden="true">${o.icon}</div>` : ''}<h3>${esc(o.title)}</h3>`
        + `${o.text ? `<p>${o.html ? o.text : esc(o.text)}</p>` : ''}${field}<div class="ask-keys">${o.only ? '' : `<button class="ask-no" data-ask="no">${esc(o.no || _t('取消'))}</button>`}`
        + `<button class="ask-yes" data-ask="yes">${esc(o.yes || _t('确定'))}</button></div></div>`;
      box.classList.add('open');
      return last = new Promise(res => {
        const input = box.querySelector('.ask-field');
        done = v => { done = null; box.classList.remove('open'); box.innerHTML = ''; res(v); };
        if (!o.only) box.querySelector('[data-ask="no"]').onclick = () => done(o.choose ? false : null);
        box.querySelector('[data-ask="yes"]').onclick = () => done(input ? input.value : true);
        box.onclick = e => { if (e.target === box) done(null); };
        if (input) { input.focus(); input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && input.tagName === 'INPUT') done(input.value); }; }
      });
    }
    return {
      sure: o => open(o).then(v => o.choose ? v : v === true),                 // choose: true, false (the no key) or null (shut)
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
      const card = menu.firstElementChild, floor = el.closest('.ar-view')?.getBoundingClientRect().bottom ?? room.bottom, under = floor - box.bottom - 14, over = box.top - room.top - 14, up = el.dataset.drop === 'up' || under < Math.min(card.scrollHeight, 220) && over > under;   // data-drop="up": a key low on the screen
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

  // ---- What each diner level opens. The tables (D.OPEN_FOODS, D.OPEN_RECIPES, D.OPEN_FURNITURE, D.OPEN_LOOKS, D.LEVEL_GIFTS) are at the end of recipes-ur.js; level = state.floor + 1.
  // One helper decides each thing, and every source of food, every build page and every list asks it. With `open.all` nothing is closed (a save from before this).
  // What the player found, owns, has learned or has in use is always open. Junk is always open, and so is anything that is in no table.
  const dinerLevel = () => (state.floor || 0) + 1;
  const allOpen = () => state.open?.all === true;
  const waitsFor = (table, id) => { const lv = table[id]; return lv && lv > dinerLevel() && !allOpen() ? lv : 0; };   // the level an id waits for, 0 when the level has it open
  const baseFood = id => String(id).replace(/__up$/, '');                                                           // an evolved find is open when its food is
  const inStores = id => state.vault?.[id] > 0 || (state.boxes || []).some(b => b.some(it => it.id === id)) || (state.staging || []).some(it => it.id === id);
  function foodOpen(id) {
    const base = baseFood(id), def = D.ITEMS[base];
    if (!def || def.cat === 'junk' || !waitsFor(D.OPEN_FOODS, base)) return true;
    return !!(state.open?.foods?.includes(base) || state.discoveredItems?.includes(base) || inStores(base));
  }
  // state.open.keep: 'kind:id' of pieces a save from before v14.14 had open by its level, that moved higher then (OPEN_BEFORE, 05-defaults-migration.js). They stay open.
  const keptOpen = (kind, id) => !!state.open?.keep?.includes(kind + ':' + id);
  function furnOpen(id) {
    if (!waitsFor(D.OPEN_FURNITURE, id) || keptOpen('furn', id)) return true;
    return (state.furnitureInv?.[id] || 0) > 0 || !!state.plans?.includes(id) || [...(state.layout || []), ...(state.front?.items || [])].some(n => n.id === id) || inStores('furn:' + id) || inStores('plan:' + id);
  }
  // kind: base, paper, color, item (wall pieces), front, outdoor or floor. Owned or in use counts.
  function lookOpen(kind, id) {
    if (!waitsFor(D.OPEN_LOOKS[kind] || {}, id) || keptOpen(kind, id)) return true;
    const w = state.walls || {}, f = state.front || {};
    if (kind === 'floor') return state.floorStyle === id || !!state.ownedFloors?.includes(id);
    if (kind === 'front') return f.styleId === id || !!f.ownedStyles?.includes(id);
    if (kind === 'item') return (w.inv?.[id] || 0) > 0 || !!w.items?.some(n => n.id === id);
    if (kind === 'outdoor') return (f.inv?.[id] || 0) > 0 || !!f.items?.some(n => n.id === id);
    return w[kind] === id || !!w.owned?.includes(id);
  }
  // A recipe the level has not opened. A learned one is open; one that is in no table (boss recipes, ultra-rare ones) is not opened by level.
  const recipeOpen = id => !waitsFor(D.OPEN_RECIPES, id) || state.urUnlocked.includes(id);
  // What may be drawn or handed over by level: in the table, open, and (for a draw) not known.
  const recipeDrawable = id => !!D.OPEN_RECIPES[id] && recipeOpen(id);
  // The level a thing waits for, 0 when it is open now. For the pages that say so.
  const foodWait = id => foodOpen(id) ? 0 : D.OPEN_FOODS[baseFood(id)];
  const furnWait = id => furnOpen(id) ? 0 : D.OPEN_FURNITURE[id];
  const lookWait = (kind, id) => lookOpen(kind, id) ? 0 : D.OPEN_LOOKS[kind][id];
  const recipeWait = id => recipeOpen(id) ? 0 : D.OPEN_RECIPES[id];
  // The foods of one tier a draw may hand out, as the weighted list of D.drawList: open ones only. cats asks for kinds; taken: ids this draw has given already.
  // When no open food of the kind is left in the tier, the draw goes down a tier in the SAME kind. Only junk, or no kind asked, may take another kind of the same tier.
  function foodPool(tier, cats = null, taken = new Set(), pure = false) {
    const loose = !cats || cats.includes('junk'), of = ids => cats ? ids.filter(id => cats.includes(D.ITEMS[id].cat)) : ids, fresh = ids => ids.filter(id => !taken.has(id));
    for (let t = tier; t >= 0; t--) {
      const open = itemsByTier[t].filter(foodOpen), own = of(open), left = fresh(own), rest = fresh(open).length ? fresh(open) : open;
      if (own.length) return pure ? D.drawList(left.length ? left : own, null, true) : D.drawList(rest, cats);   // the tier was promised: with all of the kind taken, a new one of another kind, not one twice
      if (loose && open.length) return D.drawList(rest, cats);
    }
    return D.drawList(itemsByTier[0].filter(foodOpen), null);
  }
  // Two saves into one: `all` if either is (a save without `open` is from before this), the lists are unions. part keeps the larger count of each level.
  // keep is a union too. Whether the save was sorted for the move of v14.14 is not here but in save.keptAt (05-defaults-migration.js), which an older version leaves alone.
  function mergeOpen(a, b) {
    const join = (x, y) => [...new Set([...(Array.isArray(x) ? x : []), ...(Array.isArray(y) ? y : [])])], gifts = join(a?.gifts, b?.gifts).sort((p, q) => p - q), part = {};
    for (const lv of join(Object.keys(a?.part || {}), Object.keys(b?.part || {}))) if (!gifts.includes(+lv)) part[lv] = Math.max(a?.part?.[lv] || 0, b?.part?.[lv] || 0);
    const taken = join(a?.taken, b?.taken), keep = join(a?.keep, b?.keep);
    return { all: !a || a.all === true || b?.all === true, foods: join(a?.foods, b?.foods), gifts, feats: join(a?.feats, b?.feats), ...(taken.length ? { taken } : {}), ...(Object.keys(part).length ? { part } : {}), ...(keep.length ? { keep } : {}) };
  }
  // The recipe a gift hands over: a tier gives a random open recipe of it that is not learned yet; an id gives that recipe, or if it is known another open one of its tier. Null: none open.
  function giftRecipe(gift) {
    const free = r => recipeDrawable(r.id) && !state.urUnlocked.includes(r.id), named = typeof gift === 'string' ? D.UR_RECIPES.find(r => r.id === gift) : null;
    if (named && free(named)) return named;
    const list = D.COLLECTION.filter(r => r.tier === (named ? named.tier : gift) && free(r));
    return list[Math.floor(Math.random() * list.length)] || null;
  }
  // Hands over the gifts of every level reached, each one once. `part` keeps how many of a level were given; a level is in `gifts` only when all of it was.
  // What no open recipe can be given waits for the next try (the next expansion, or the next load). Gives back the recipes handed over now.
  const giftsOf = lv => (state.paced ? D.LEVEL_GIFTS : D.LEVEL_GIFTS_BEFORE)[lv - 1] || [];
  function handOutGifts() {
    const o = state.open, given = [];
    for (let lv = 2; lv <= dinerLevel(); lv++) {
      const list = giftsOf(lv);
      if (!list.length || o.gifts.includes(lv)) continue;
      o.part ||= {};
      for (let i = o.part[lv] || 0; i < list.length; i++) {
        const r = giftRecipe(list[i]);
        if (!r) break;
        learnUR(r); given.push(r); o.part[lv] = i + 1;
      }
      if ((o.part[lv] || 0) >= list.length) { o.gifts.push(lv); o.gifts.sort((p, q) => p - q); delete o.part[lv]; }
    }
    if (o.part && !Object.keys(o.part).length) delete o.part;
    return given;
  }
  // The real thing of each level reached (D.LEVEL_THINGS), once: state.levelThings keeps the levels. It stands beside the furniture, not in `open`: it goes with the save whose
  // stock got the thing (two saves are never merged into one stock), and a version before v14.14 keeps it as it is. A front style the player owns already is not given again.
  // Gives back the 'kind:id' handed over now. Saves with everything open get them too, like the recipes.
  function handOutThings() {
    const done = state.levelThings ||= [], given = [];
    for (let lv = 2; lv <= dinerLevel(); lv++) {
      const key = D.LEVEL_THINGS[lv];
      if (!key || done.includes(lv)) continue;
      done.push(lv);
      const [kind, id] = key.split(':');
      if (kind === 'furn') state.furnitureInv[id] = (state.furnitureInv[id] || 0) + 1;
      else if (kind === 'item') state.walls.inv[id] = (state.walls.inv[id] || 0) + 1;
      else if (kind === 'outdoor') state.front.inv[id] = (state.front.inv[id] || 0) + 1;
      else if (kind === 'front') { if (state.front.ownedStyles.includes(id)) continue; state.front.ownedStyles.push(id); }
      given.push(key);
    }
    done.sort((p, q) => p - q);
    return given;
  }
  // The definition of a thing of LEVEL_THINGS, and its picture.
  const thingDef = key => { const [kind, id] = key.split(':'); return kind === 'furn' ? D.FURNITURE.find(f => f.id === id) : looksName(kind, id); };
  function thingPic(key) {
    const kind = key.split(':')[0], x = thingDef(key);
    return kind === 'item' ? wallIcon(x) : kind === 'front' ? `<span aria-hidden="true">🏮</span>` : furnitureIcon(x);
  }
  // What comes along with a system (D.LEVEL_PACKS), once: state.levelPacks keeps the keys, outside `open`, so that an older version leaves them alone. Only for a diner that opens
  // its systems one at a time. key: a level, or 'lab'. Gives back the pack handed over now, or null.
  function handOutPack(key, older = false) {
    const pack = D.LEVEL_PACKS[key], done = state.levelPacks ||= [];
    if (!pack || !(state.paced || older) || done.includes(String(key))) return null;
    done.push(String(key));
    state.gold += pack.gold || 0;
    if (pack.energy) giveEnergy(pack.energy);
    for (const [id, n] of Object.entries(pack.items || {})) { state.vault[id] = (state.vault[id] || 0) + n; markDiscoveredItem(id); }
    for (const id of pack.furn || []) state.furnitureInv[id] = (state.furnitureInv[id] || 0) + 1;
    for (const id of pack.gear || []) window.RIFT_ADVENTURE.gainGear(state.adv, id);
    return pack;
  }
  // How far the lab has opened: the step the cook has reached, all of it from diner level 5 on. A save not yet tidied has all of it.
  const labStep = () => allOpen() || dinerLevel() >= D.FEATURE_LEVEL.friends ? D.LAB_ALL : state.labStep || D.LAB_ALL;
  // Called with each dish served: counts it, and opens the next step when the dish or the count is enough. Gives back the new step, or 0.
  function labLearn(dish) {
    const now = labStep(), next = D.LAB_STEPS[now - 1];
    state.labMade = (state.labMade || 0) + 1;
    if (!next || !(next.by(dish) || state.labMade >= next.made)) return 0;
    state.labStep = now + 1;
    return now + 1;
  }
  const handOutPacks = () => Array.from({ length: dinerLevel() }, (_, i) => handOutPack(i + 1)).filter(Boolean);
  function packGroup(packs) {
    const one = (pic, name, n) => `<i class="gift">${pic}<b>${plainName(name)}<small>×${n}</small></b></i>`;
    const rows = packs.flatMap(p => [...(p.gold ? [one(COIN, _t('金币'), D.money(p.gold))] : []), ...(p.energy ? [one('<i class="coin energy"></i>', _t('传送能源'), p.energy)] : []),
      ...(p.furn || []).map(id => one(thingPic('furn:' + id), thingDef('furn:' + id).name, 1)), ...(p.gear || []).map(id => one(D.kitPic(id), D.EQUIP_ITEMS[id].name, 1)),
      ...Object.entries(p.items || {}).map(([id, n]) => one(itemIco(D.ITEMS[id]), D.ITEMS[id].name, n))]);
    return rows.length ? [{ title: _t('送你开始用'), count: rows.length, html: rows.join('') }] : [];
  }
  // A new diner opens with three dishes on sale and food for them. The menu page is still closed at level 1, so they are put on sale here. Whoever had just begun when v14.32 came gets them too:
  // the opening of the main quest builds on them.
  function firstPack() {
    if (!(state.paced || firstDay()) || state.levelPacks?.includes('1') || state.floor > 0) return false;
    handOutPack(1, true);
    for (const id of D.LEVEL_GIFTS[0]) {
      const r = D.UR_RECIPES.find(x => x.id === id);
      if (!state.urUnlocked.includes(id)) learnUR(r);
      if (state.menu[id]) state.menu[id].active = true;
    }
    saveState();
    return true;
  }
  const thingGroup = keys => keys.length ? [{ title: _t('送你的东西'), count: keys.length, html: keys.map(k => `<i class="gift">${thingPic(k)}<b>${plainName(thingDef(k).name)}<small>${k.startsWith('front:') ? _t('门面样式，在「布置」里换上') : _t('已放进布置库存。')}</small></b></i>`).join('') }] : [];
  // What reaching a level opens, by the tables: { foods, furn, looks: [[kind, id]], recipes }. Foods best first.
  function opensAt(lv) {
    const at = table => Object.keys(table).filter(id => table[id] === lv);
    return { foods: at(D.OPEN_FOODS).filter(id => D.ITEMS[id]).sort((a, b) => D.ITEMS[b].tier - D.ITEMS[a].tier), furn: at(D.OPEN_FURNITURE), recipes: at(D.OPEN_RECIPES),
      looks: Object.entries(D.OPEN_LOOKS).flatMap(([kind, table]) => at(table).map(id => [kind, id])), gifts: giftsOf(lv).length, thing: D.LEVEL_THINGS[lv] || '' };
  }
  const looksName = (kind, id) => (kind === 'item' ? D.WALL_ITEMS : kind === 'outdoor' ? D.OUTDOOR_ITEMS : kind === 'front' ? D.FRONT_STYLES : kind === 'floor' ? D.FLOOR_STYLES : kind === 'base' ? D.WALL_BASES : kind === 'paper' ? D.WALL_PAPERS : D.WALL_COLORS).find(x => x.id === id);
  const giftGroup = (lv, gifts) => gifts.length && { title: _t('送你的菜谱'), count: gifts.length, html: gifts.map(r => `<i class="gift">${recipePage(r, 58)}<b>${plainName(r.name.replace(_t('【UR】'), ''))}</b></i>`).join('') };
  // ---- Features that open one at a time: some at a diner level (D.FEATURE_LEVEL), some with boss wins. featureOpen asks, and every key, page, dot, quest, lesson and letter
  // that leads into one asks first. What is in use is open; what once opened is kept in state.open.feats, so unlocking never closes again. `open.all` has them all.
  const winsAt = () => window.RIFT_ADVENTURE.bossesBeaten(state.bestTimes);
  const PACED_TEXT = {
    farm: ['🌱', _t('培育工厂'), _t('自己种食材，收进仓库就能做菜。')], kitchen: ['🍲', _t('菜单和后厨'), _t('给菜定价，看库存，去市场补食材。')],
    trip: ['🧭', _t('探险'), _t('巡航抓食材、挑战首领。图鉴和每日任务也一起开放。')], staff: ['🧑‍🍳', _t('人才'), _t('请厨师和服务员，老板不用一个人忙。')], lab: ['🔥', _t('菜品实验'), _t('自己研究新菜，打造厨具。')]
  };
  const chefHired = () => state.staff.some(e => e.role === 'chef');
  const FEATURES = [
    ...D.PACED_FEATURES.map(id => ({ id, ico: PACED_TEXT[id][0], name: PACED_TEXT[id][1], about: PACED_TEXT[id][2], ...(id === 'lab' ? { chef: true } : { get level() { return D.featureLevel(state, id); } }), used: () => false })),
    { id: 'friends', ico: '🤝', name: _t('逛街和好友'), about: _t('去别人的店吃饭，加好友，互相拜访。'), get level() { return D.featureLevel(state, 'friends'); }, used: () => !!state.social?.friends?.length },
    { id: 'rank', ico: '🏆', name: _t('排行和成就'), about: _t('和好友、全部玩家比成绩，领头像框和勋章。'), get level() { return D.featureLevel(state, 'rank'); }, used: () => false },
    { id: 'duel', ico: '🔪', name: _t('踢馆'), about: _t('和别的店长比刀工，赢走对方押上的名声。'), get level() { return D.featureLevel(state, 'duel'); }, used: () => !!(state.duel?.auto || state.duel?.set) },
    { id: 'event', ico: '🌀', name: _t('每周活动'), about: _t('每周一位打不死的首领，比总伤害，领奖励。'), bosses: 3,
      used: () => { const h = window.RIFT_HONORS.of(state); return !!(h.event.best || h.event.used || h.event.sent || h.prizes.length); } },
    { id: 'shop', ico: '⚗️', name: _t('加工坊'), about: _t('在工厂把 III 级食材做成更高级的。'), win: 'normal',
      used: () => !!(state.makers?.some(m => m?.id) || D.FARM.halls.slice(0, state.farmHalls || 0).some(h => h.kind === 'make')) },
    { id: 'sweep', ico: '⚡', name: _t('速战'), about: _t('打赢过的首领，不用再打，直接领奖励。'), win: 'any', used: () => false }
  ];
  const featureMet = f => f.chef ? dinerLevel() >= D.FEATURE_LEVEL.lab && chefHired() : f.level ? dinerLevel() >= f.level : f.bosses ? winsAt() >= f.bosses : f.win === 'normal' ? window.RIFT_ADVENTURE.normalBeaten(state.bestTimes) : winsAt() > 0;
  const levelFeatures = lv => FEATURES.filter(f => f.level === lv && (state.paced || !D.PACED_FEATURES.includes(f.id)));   // what a level opens; an older diner has the first systems already
  const featureOf = id => FEATURES.find(f => f.id === id);
  const featureOpen = id => { const f = featureOf(id); return !f || allOpen() || !!state.open?.feats?.includes(id) || featureMet(f) || f.used(); };
  // What opens it, in the words of a closed key's toast.
  function featureNeed(id) {
    const f = featureOf(id);
    return f.chef ? dinerLevel() < D.FEATURE_LEVEL.lab ? _t`扩建到 ${D.FEATURE_LEVEL.lab} 级开放` : _t('请到第一位厨师后开放') : f.level ? _t`扩建到 ${f.level} 级开放` : f.bosses ? _t`再打败 ${Math.max(1, f.bosses - winsAt())} 位首领开放` : f.win === 'normal' ? _t('打赢一位「普通」首领开放') : _t('打赢一位首领开放');
  }
  // A closed key says what opens it, once. True when it was closed.
  const featureShut = id => { if (featureOpen(id)) return false; toast(featureNeed(id)); return true; };
  // What is closed has no key at all: #app lists the closed features, and styles.css hides everything marked data-feat with one of them.
  let featPainted = null;
  function paintFeatures() {
    const now = FEATURES.filter(f => !featureOpen(f.id)).map(f => f.id).join(' ');
    if (now !== featPainted) $('app').dataset.shut = featPainted = now;
  }
  // Keeps what is open for good. A boss win or a first chef (byWin) also puts what it opened on the list for its card.
  let newFeatures = [];
  function lockIn(byWin = false) {
    const o = state.open;
    if (!o || allOpen()) return [];
    o.feats ||= [];
    const fresh = FEATURES.filter(f => !o.feats.includes(f.id) && (featureMet(f) || f.used()));
    for (const f of fresh) o.feats.push(f.id);
    if (byWin) newFeatures.push(...fresh.filter(f => !f.level));
    return fresh;
  }
  const featureRows = list => list.map(f => `<i class="gift"><span aria-hidden="true">${f.ico}</span><b>${f.name}<small>${f.about}</small></b></i>`).join('');
  // The card of a feature a boss win opened, shown once the result page is closed.
  function tellFeatures() {
    if (!newFeatures.length || away) return;
    const list = newFeatures, pack = list.some(f => f.id === 'lab') && handOutPack('lab'); newFeatures = [];
    if (pack) saveState();
    paintFeatures();
    cue('upgrade');
    Promise.resolve(ASK.sure({ only: true, html: true, icon: '🏗️', cls: 'opens-card', title: _t('新玩法'), text: `<span class="opens"><span class="opens-group"><b>${_t('新玩法')}<em>${list.length}</em></b><span class="opens-pics">${featureRows(list)}</span></span>${pack ? packGroup([pack]).map(groupHtml).join('') : ''}</span>`, yes: _t('好') })).catch(() => {});
  }
  // ---- What the first win by hand of a boss gives (D.BOSS_GIFTS). state.open.taken keeps what was given: bossKey(boss, difficulty), for 简单, 普通, 困难 and 地狱.
  // A win at a higher difficulty gives the lower ones not yet given. 简单 and 普通: 3 foods (open for good, 2 pieces of each). 困难: a title, a frame and a medal (honors.js: they wait to be
  // claimed in the portrait window). 地狱: the same, and the recipe of the boss, once. All five beaten at 困难: the pan. Practice and quick wins never come here.
  const takenGift = (key, grade) => !!state.open?.taken?.includes(window.RIFT_ADVENTURE.bossKey(key, grade));
  const noGifts = () => ({ foods: [], recipes: [], marks: [], pan: false });
  function givePan() {
    const A = window.RIFT_ADVENTURE;
    if (state.rares.includes('star_pan') || !A.BOSSES.every(b => A.bossBeaten(state.bestTimes, b.key, 2))) return false;
    state.rares.push('star_pan'); A.gainGear(state.adv, 'star_pan');
    if (!state.adv.locked.includes('star_pan')) state.adv.locked.push('star_pan');
    return true;
  }
  function giveBossGifts(key, top) {
    const o = state.open, got = noGifts(), table = D.BOSS_GIFTS[key];
    if (!o || !table) return got;
    for (let g = 0; g <= top; g++) {
      if (takenGift(key, g)) continue;
      (o.taken ||= []).push(window.RIFT_ADVENTURE.bossKey(key, g));
      for (const id of table.foods[g] || []) {
        if (!D.ITEMS[id]) continue;
        if (!o.foods.includes(id)) o.foods.push(id);
        state.vault[id] = (state.vault[id] || 0) + 2; markDiscoveredItem(id); got.foods.push(id);
      }
      const r = g === 3 && D.UR_RECIPES.find(x => x.id === table.recipe);
      if (r && !state.urUnlocked.includes(r.id)) { learnUR(r); got.recipes.push(r); }
      if (g >= 2 && window.RIFT_HONORS.isOpen(state)) got.marks.push(key + (g === 2 ? '_h' : '_x'));
    }
    return got;
  }
  // The groups of a card for what was given: [{ title, count, html }].
  function giftGroups(got) {
    const H = window.RIFT_HONORS;
    return [got.foods.length && { title: _t('新食材（各 2 份）'), count: got.foods.length, html: got.foods.map(id => `<i title="${plainName(D.ITEMS[id].name)}">${itemIco(D.ITEMS[id])}</i>`).join('') },
      got.recipes.length && { ...giftGroup(0, got.recipes), title: _t('首领招牌菜') },
      got.marks.length && { title: _t('称号、头像框和勋章'), count: got.marks.length, html: got.marks.map(id => `<i class="gift">${H.prize(id, 30)}<b>${H.MARKS.find(m => m.id === id).name}<small>${_t('在「头像」里领取')}</small></b></i>`).join('') },
      got.pan && { title: _t('奇珍'), count: 1, html: `<i class="gift">${D.rarePic('star_pan')}<b>${D.EQUIP_ITEMS.star_pan.name}<small>${_t('已放进装备仓库，并且上了锁。')}</small></b></i>` }].filter(Boolean);
  }
  const groupHtml = g => `<span class="opens-group"><b>${g.title}<em>${g.count}</em></b>${g.html ? `<span class="opens-pics">${g.html}</span>` : ''}</span>`;
  // After a win by hand: the gifts of its difficulty, as the block of the result page.
  function bossWin(key, grade) {
    lockIn(true);
    const got = giveBossGifts(key, grade);
    if (grade >= 2 && givePan()) got.pan = true;
    const groups = giftGroups(got);
    return groups.length ? `<div class="first-gifts"><b>${_t('首次打赢奖励')}</b><span class="opens">${groups.map(groupHtml).join('')}</span></div>` : '';
  }
  // What a save with wins from before is owed: the gifts of the best win at each boss, and the pan. Gives them (once, open.taken) and says what.
  function owedBossGifts() {
    const A = window.RIFT_ADVENTURE, all = noGifts();
    for (const b of A.BOSSES) {
      const top = [3, 2, 1, 0].find(g => A.bossBeaten(state.bestTimes, b.key, g));
      if (top === undefined) continue;
      const got = giveBossGifts(b.key, top);
      all.foods.push(...got.foods); all.recipes.push(...got.recipes); all.marks.push(...got.marks);
    }
    all.pan = givePan();
    return all;
  }
  // The line on the page of each difficulty: what its first win gives, and whether it was taken.
  function firstGiftLine(key, grade) {
    const table = D.BOSS_GIFTS[key];
    if (!table) return '';
    const taken = takenGift(key, grade), recipe = D.UR_RECIPES.find(x => x.id === table.recipe);
    const what = grade < 2 ? `<span class="opens-pics">${table.foods[grade].map(id => `<i title="${plainName(D.ITEMS[id].name)}">${itemIco(D.ITEMS[id])}</i>`).join('')}</span>`
      : grade === 2 ? _t('称号、头像框和勋章') : _t`称号、头像框、勋章和菜谱「${plainName(recipe.name)}」`;
    return `<span class="first-line${taken ? ' taken' : ''}"><b>${_t('首次打赢')}</b> ${what}${taken ? ' · ' + _t('已拿过') : ''}</span>`;
  }
  // The fold on the expansion page: what is still to come, and what opens it. A save with everything open has no such page.
  function comingFold() {
    // A paced diner hears of the next level only, and of what bosses open once it can meet them.
    const near = k => !state.paced || !(k.level > dinerLevel() + 1), list = allOpen() ? [] : FEATURES.filter(f => !featureOpen(f.id) && near(f) && (f.level || (f.chef ? featureOpen('staff') : featureOpen('trip'))));
    const staff = allOpen() ? [] : D.SPECIAL_STAFF.filter(k => dinerLevel() < k.level && near(k) && !state.staff.some(e => e.perk === k.id)), guests = allOpen() ? [] : D.SPECIAL_GUESTS.filter(k => dinerLevel() < k.level && near(k));
    return list.length || staff.length || guests.length ? `<details class="rule-fold coming-fold" data-fold="coming"><summary>${_t('以后还会开放')}</summary><ul>${list.map(f => `<li><span aria-hidden="true">${f.ico}</span> <b>${f.name}</b> <small>${featureNeed(f.id)}</small></li>`).join('')}${guests.map(k => `<li><span aria-hidden="true">${k.sign}</span> <b>${k.name}</b> <small>${_t`扩建到 ${k.level} 级开放`}</small></li>`).join('')}${staff.map(k => `<li><span aria-hidden="true">${k.roles[0] === 'chef' ? '👨‍🍳' : '🏃'}</span> <b>${k.name}</b> <small>${_t`扩建到 ${k.level} 级开放`}</small></li>`).join('')}</ul></details>` : '';
  }
  // The groups of the card of an expansion, in this order: each is (level, what was given) => { title, count, html } or null. Later features add theirs before the gifts.
  const openGroups = [
    lv => { const list = levelFeatures(lv); return list.length && { title: _t('新玩法'), count: list.length, html: featureRows(list) }; },
    lv => { const list = D.SPECIAL_GUESTS.filter(k => k.level === lv); return list.length && { title: _t('新客人'), count: list.length,
      html: list.map(k => `<i class="gift"><span class="staff-sprite-thumb" style="background-position:${spriteThumbPos(k.look)};"></span><b>${k.name}<small>${k.wants}</small></b></i>`).join('') }; },
    lv => { const list = D.SPECIAL_STAFF.filter(k => k.level === lv); return list.length && { title: _t('新人才'), count: list.length,
      html: list.map(k => `<i class="gift"><span class="staff-sprite-thumb" style="background-position:${spriteThumbPos(k.look[k.roles[0]])};"></span><b>${k.name}<small>${k.skill}</small></b></i>`).join('') }; },
    lv => { const ids = opensAt(lv).foods; return ids.length && { title: _t('新食材'), count: ids.length, html: ids.map(id => `<i title="${plainName(D.ITEMS[id].name)}">${itemIco(D.ITEMS[id])}</i>`).join('') }; },
    lv => { const list = opensAt(lv).furn.map(id => D.FURNITURE.find(f => f.id === id)).filter(Boolean); return list.length && { title: _t('新家具'), count: list.length, html: list.map(f => `<i title="${plainName(f.name)}">${furnitureIcon(f)}</i>`).join('') }; },
    lv => { const list = opensAt(lv).looks.map(([kind, id]) => [kind, looksName(kind, id)]).filter(x => x[1]); return list.length && { title: _t('新外观'), count: list.length,
      html: list.map(([kind, x]) => kind === 'item' ? `<i title="${plainName(x.name)}">${wallIcon(x)}</i>` : kind === 'outdoor' ? `<i title="${plainName(x.name)}">${furnitureIcon(x)}</i>` : `<i class="word">${plainName(x.name)}</i>`).join('') }; },
    lv => { const n = opensAt(lv).recipes.length; return n && { title: _t('新菜谱可以找到'), count: n, html: '' }; },
    giftGroup
  ];
  // The card after an expansion. lv: the new level, or 0 for gifts that were owed to a save from before (one message for all of them). A save with everything open only hears of its gifts.
  function showOpens(lv, gifts, more = []) {
    const groups = [...(lv && !allOpen() ? openGroups : [giftGroup]).map(g => g(lv, gifts)).filter(Boolean), ...more];
    if (!groups.length || away) return Promise.resolve(false);
    const text = `<span class="opens">${groups.map(groupHtml).join('')}</span>`;
    cue('upgrade'); paintPages();
    return ASK.sure({ only: true, html: true, icon: '🏗️', cls: 'opens-card', title: lv ? _t`扩建到 ${lv} 级` : more.length ? _t('补送的奖励') : _t('补送的菜谱'), text, yes: _t('好') });
  }
  // After an expansion to the level now reached: the gifts, then the scene of the story of that level (when it has one), then the card.
  function afterExpand() {
    lockIn();
    const gifts = handOutGifts(), things = [...packGroup(handOutPacks()), ...thingGroup(handOutThings())], lv = dinerLevel(), card = () => showOpens(lv, gifts, things);
    if (state.paced && lv === D.FEATURE_LEVEL.trip) { state.daily.date = ''; ensureDailyQuests(); }   // the daily tasks begin now, with ones this diner can do
    paintFeatures();
    saveState();
    if (!window.RIFT_STORY?.grown(lv, card)) card();
  }
  // On load: gifts owed to a save from before, once, as one message.
  // The things of the levels reached and the first-win gifts of bosses already beaten come in the same message.
  function catchUpGifts() {
    firstPack();
    const gifts = handOutGifts(), owed = [...packGroup(handOutPacks()), ...thingGroup(handOutThings()), ...giftGroups(owedBossGifts())];
    if (!gifts.length && !owed.length) return;
    saveState();
    showOpens(0, gifts, owed);
  }
  setTimeout(catchUpGifts, 1200);
  // One line under the expansion row: what the next level opens. A save with everything open hears only of the gifts.
  function nextOpens() {
    const lv = dinerLevel() + 1, o = lv <= D.FLOORS.length && opensAt(lv);
    if (!o) return '';
    const parts = allOpen() ? [] : [...levelFeatures(lv).map(f => f.name), ...D.SPECIAL_GUESTS.filter(k => k.level === lv).map(k => _t`客人 ${k.name}`), ...D.SPECIAL_STAFF.filter(k => k.level === lv).map(k => _t`人才 ${k.name}`), o.foods.length && _t`${o.foods.length} 种食材`, o.furn.length && _t`${o.furn.length} 件家具`, o.looks.length && _t`${o.looks.length} 种外观`, o.recipes.length && _t`${o.recipes.length} 道菜谱`];
    parts.push(o.gifts && _t`送 ${o.gifts} 道菜谱`, o.thing && _t`送「${plainName(thingDef(o.thing).name)}」`);
    const list = parts.filter(Boolean);
    return list.length ? _t('下一级开放：') + list.join(' · ') : '';
  }
  // Something ultra-rare may turn up each time `on` happens, one at a time, and never the same one twice. A card tells of it once the result is on the screen.
  const rareText = r => { const x = !r.own ? r : r.tab === 'recipe' ? D.UR_RECIPES.find(y => y.id === r.id) : r.tab === 'furn' ? D.FURNITURE.find(y => y.id === r.id) : D.EQUIP_ITEMS[r.id];
    return { name: x.name.replace(_t('【UR】'), ''), desc: x.desc || x.bonusText }; };
  // Some wait for a diner level (D.RARE_LEVEL): before it they are not there at all, from it on with the chance of RARES.
  const rareWait = id => waitsFor(D.RARE_LEVEL, id);
  function rollRare(on) {
    const r = D.RARES.find(x => x.on === on && !state.rares.includes(x.id) && !rareWait(x.id) && Math.random() < x.p);
    if (!r) return null;
    foundRare(r);
    return r;
  }
  // A copy of a curio food (D.CURIOS) that drops now, or null: only of originals already found, one of them evenly. on: 'cruise' with the scan level of the catch,
  // or 'boss' (adventure.js asks only after a win by hand at 地狱 rated SSS). Nothing is drawn while nothing could drop.
  const curiosFound = () => D.CURIOS.filter(id => state.rares.includes(D.ITEMS[id].curio));
  function curioDrop(on, level) {
    const C = D.CURIO_DROP, found = curiosFound();
    if (!found.length || (on === 'cruise' ? !(level >= C.cruiseLevel) : on !== 'boss')) return null;
    return Math.random() < (on === 'cruise' ? C.cruise : C.boss) ? found[Math.floor(Math.random() * found.length)] : null;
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
    window.RIFT_STORY?.holdDish(r.id);   // the story of a rare dish follows the news of it
    setTimeout(() => { cue('upgrade'); impact([60, 50, 60, 50, 140], true); ASK.sure({ only: true, rare: true, html: true, icon: r.tab === 'recipe' ? recipePage(D.UR_RECIPES.find(x => x.id === r.id), 104) : D.rarePic(r.id), title: name, text: `<b>${_t`奇珍 · ${page}`}</b><br>${desc}<br><small>${where}</small>`, yes: _t('收下') }).then(() => window.RIFT_STORY?.foundDish(r.id)); paintPages(); }, 700);
  }
  const LOG_MAX = 12;       // the notes under the live view (events, eventLog)
  function pushEvent(txt, note) {
    if (away) return;
    state.events.unshift(txt);
    if (state.events.length > LOG_MAX) state.events.length = LOG_MAX;
    logWrite(txt, note);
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
  const offeredDaily = () => D.DAILY_QUEST_TEMPLATES.filter(t => (t.type !== 'cook_dish' || featureOpen('lab')) && (!t.needs || (state[t.needs]?.auto || state[t.needs]?.set) && featureOpen(t.needs)));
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
  // The first levels of a paced diner: fewer guests, who wait longer (D.PACE), or null.
  const paceNow = () => state.paced ? D.PACE[state.floor || 0] || null : null;
  const waitLonger = () => paceNow()?.patience || 1;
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

