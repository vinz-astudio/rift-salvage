  // ---- Auto-sort ----
  function autoSortBag() {
    const items = activeItems();
    if (!items.length) return;
    noteGuide('sort');
    const totals = {};
    for (const it of items) totals[it.id] = (totals[it.id] || 0) + (it.count || 1);
    const batches = [];
    for (const [id, total] of Object.entries(totals)) {
      const cap = D.getStackCap(id);
      let rem = total;
      while (rem > 0) {
        const c = Math.min(rem, cap);
        const def = boxDef(id);
        batches.push({ id, count: c, shape: D.normalizeShape(def.shape), area: def.shape.length, tier: def.tier });
        rem -= c;
      }
    }
    batches.sort((a, b) => b.area - a.area || b.tier - a.tier);
    const sorted = [];
    for (const b of batches) {
      const fit = findFirstFit(sorted, b.shape);
      if (!fit) { toast(_t('已经是最紧凑的排列')); return; }
      sorted.push({ uid: state.nextUid++, id: b.id, count: b.count, x: fit.x, y: fit.y, shape: fit.shape });
    }
    setActiveItems(sorted);
    selectedUid = null;
    saveState(); updateHUD(); renderBag();
    toast(_t('已合并叠放并整理'));
  }

  // ---- Item filter shared by the bag and the lab ----
  const FILTER_CATS = [['', _t('全部')], ['meat', _t('肉类')], ['sea', _t('水产')], ['plant', _t('菌植')], ['season', _t('调味')], ['junk', _t('杂物')]];
  const BAG_CATS = [...FILTER_CATS, ['goods', _t('物品')]];
  const bagFilter = { cat: '', tier: '' }, labFilter = { cat: '', tier: '', trait: '', taste: '', least: '', sort: '' };
  const passes = (f, def, anyCat = false) => (anyCat || !f.cat || def.cat === f.cat) && (f.tier === '' || def.tier === f.tier);
  const filtering = f => f.cat !== '' || f.tier !== '';
  function renderFilter(root, f, redraw, note = '', cats = FILTER_CATS, tiered = true) {
    const tiers = [['', _t('全部')], ...D.TIERS.map(t => [t.id, D.rarity(t.id)])];
    const row = (key, list) => `<div class="filter-row ${key}-row">${list.map(([v, name]) =>
      `<button class="${f[key] === v ? 'on' : ''}" aria-pressed="${f[key] === v}" data-fkey="${key}" data-fval="${v}"${key === 'tier' && v !== '' ? ` style="--fc:${D.TIERS[v].color}"` : ''}>${name}</button>`).join('')}</div>`;
    root.innerHTML = (cats.length ? row('cat', cats) : '') + (tiered ? row('tier', tiers) : '') + (note && `<div class="filter-note">${note}</div>`);
    root.querySelectorAll('[data-fkey]').forEach(b => {
      b.onclick = () => {
        const { fkey, fval } = b.dataset;
        f[fkey] = fkey === 'tier' && fval !== '' ? Number(fval) : fval;
        redraw();
      };
    });
  }

  // The packed picture of an item. --u is the size of one of its cells, so the picture always fills the cells it takes.
  function picHtml(name, unit, turned = false) {
    const { sheet, places } = D.PACK, [x, y, w, h] = places[name] || places.cardboard, u = n => `calc(var(--u) * ${n})`;
    return `<span class="item-pic" style="--u:${unit};width:${u(w)};height:${u(h)};background-size:${u(sheet[0])} ${u(sheet[1])};background-position:${u(-x)} ${u(-y)}${turned ? ';transform:rotate(90deg)' : ''}" aria-hidden="true"></span>`;
  }
  // Where a piece of furniture sits in its picture, in hundredths: left, top, right, bottom.
  const FURN_BOX = { f_scrap_table: [3, 12, 97, 86], f_crate_table: [3, 8, 97, 91], f_iron_booth: [3, 8, 96, 92], f_velvet_booth: [3, 12, 97, 88], f_barrel_stove: [27, 3, 73, 97], f_shroom_lamp: [25, 3, 74, 97],
    f_potted_moss: [14, 3, 86, 97], f_water_fountain: [14, 3, 85, 97], f_holo_menu: [15, 25, 86, 96], f_carpet_rug: [3, 25, 97, 74], f_gas_range: [17, 6, 83, 96], f_reactor_oven: [14, 5, 86, 96], f_neon_sign: [27, 15, 72, 99],
    f_rust_cat: [29, 43, 71, 99], f_jukebox: [20, 8, 79, 96], f_fridge_display: [27, 24, 73, 99], f_aquarium: [18, 19, 80, 98], f_trophy_shelf: [17, 7, 83, 96], f_coffee: [25, 25, 75, 99], f_cactus: [28, 31, 72, 99],
    f_spool: [23, 52, 77, 98], f_hood: [21, 47, 79, 99], f_vending: [28, 24, 72, 99], f_arcade: [28, 24, 72, 99], f_bookshelf: [27, 28, 73, 99], f_fan: [31, 29, 69, 99], f_heater: [31, 43, 69, 99], f_robot: [31, 29, 69, 99],
    f_tireflower: [23, 52, 77, 99], f_kiln: [22, 35, 78, 99], f_lampjar: [35, 24, 65, 99], f_bench: [21, 36, 79, 99], f_piano: [18, 24, 82, 99],
    f_manhole: [23, 52, 77, 98], f_tyre: [22, 53, 78, 98], f_mosaic: [21, 52, 79, 99], f_roadsign: [21, 51, 79, 99], f_wok: [23, 33, 77, 99], f_steamer: [26, 27, 74, 99],
    f_starglobe: [25, 25, 75, 99], f_sakura: [12, 0, 87, 99], f_fryer: [23, 31, 77, 99], f_grill: [24, 19, 76, 99], f_solar: [26, 8, 74, 99], f_pulse: [32, 13, 68, 99],
    f_dark_candles: [24, 29, 75, 96], f_specimen_jar: [23, 23, 76, 96], f_incense_skull: [27, 29, 72, 96], f_abyss_altar: [15, 12, 84, 96],
    // The rugs of rugs.webp (rows 2 and 3): a flat lozenge across the cell. Measure again once the picture is in.
    ...Object.fromEntries(D.FURNITURE.filter(f => f.rug != null).map(f => [f.id, [3, 22, 97, 80]])) };
  function furnPicHtml(id, w, h, unit) {
    const f = D.FURNITURE.find(x => x.id === id), [l, t, r, b] = FURN_BOX[id].map(n => n / 100), paired = f.pair != null, rug = f.rug != null;
    const n = rug ? 10 + f.rug : paired ? f.pair : D.FURNITURE.indexOf(f), cols = paired ? 4 : 5, rows = paired ? D.PAIR_ROWS : 4, sheet = rug ? 'rugs.webp' : paired ? 'details.webp' : 'furn-icons.png';
    const k = Math.min(w * .94 / (r - l), h * .94 / (b - t)), u = n => `calc(var(--u) * ${n.toFixed(3)})`;
    return `<span class="item-pic furn" style="--u:${unit};width:${u(k * (r - l))};height:${u(k * (b - t))};background-image:url('./art/${sheet}');background-size:${u(cols * k)} ${u(rows * k)};background-position:${u(-(n % cols + l) * k)} ${u(-(Math.floor(n / cols) + t) * k)}" aria-hidden="true"></span>`;
  }
  // The same picture in a square of 1em.
  function itemArtHtml(def) {
    const [, , w, h] = D.PACK.places[def?.pic] || [0, 0, 2, 2];
    return `<span class="item-art">${picHtml(def?.pic, `${1 / Math.max(w, h)}em`)}</span>`;
  }
  // Everything in the storage box looks the same wherever it is named: this picture, never the emoji.
  const itemIco = def => def?.kind === 'furn' ? furnitureIcon(D.FURNITURE.find(f => f.id === def.ref)) : def?.pic ? itemArtHtml(def) : def?.kind === 'plan' ? itemArtHtml({ pic: D.PACK.goods.plan }) : def?.kind === 'sup' ? itemArtHtml({ pic: D.PACK.goods.supply }) : def?.ico || '';

  const cell = n => `calc(var(--cell) * ${n})`;
  // The picture of a thing on the cells it takes, turned with it.
  function boxArtHtml(def, shape) {
    const pic = def.pic || D.PACK.goods[def.kind === 'plan' ? 'plan' : 'supply'], home = D.shapeBounds(def.shape), turned = home.w !== D.shapeBounds(shape).w;
    return def.kind === 'furn' ? `<span${turned ? ' class="turned"' : ''}>${furnPicHtml(def.ref, home.w, home.h, 'var(--cell)')}</span>` : picHtml(pic, cell(home.w / D.PACK.places[pic][2]), turned);
  }
  // Blocks of one item grow together: only outer edges get a border and round corners. The colour of the cells is the rarity; no numeral covers the picture.
  function pieceHtml(it, x, y) {
    const own = new Set(it.shape.map(p => p.join())), has = (a, b) => own.has(a + ',' + b), def = boxDef(it.id);
    const blocks = it.shape.map(([dx, dy]) => {
      const n = has(dx, dy - 1), e = has(dx + 1, dy), z = has(dx, dy + 1), w = has(dx - 1, dy), round = (a, b) => a || b ? 0 : 9;
      return `<i style="left:${cell(x + dx)};top:${cell(y + dy)};border-width:${n ? 0 : 2}px ${e ? 0 : 2}px ${z ? 0 : 2}px ${w ? 0 : 2}px;border-radius:${round(n, w)}px ${round(n, e)}px ${round(z, e)}px ${round(z, w)}px"></i>`;
    }).join('');
    const { w, h } = D.shapeBounds(it.shape);
    return `${blocks}<b class="bag-ico" style="left:${cell(x + w / 2)};top:${cell(y + h / 2)}">${boxArtHtml(def, it.shape)}</b>`
      + ((it.count || 1) > 1 ? `<em style="left:${cell(x + w)};top:${cell(y + h)}">${it.count}</em>` : '');
  }

  function renderBag() {
    const bag = activeItems(), hits = bag.filter(it => passes(bagFilter, boxDef(it.id))).reduce((n, it) => n + (it.count || 1), 0);
    renderFilter($('bagFilter'), bagFilter, renderBag, '', BAG_CATS);
    const total = state.bagCols * BAG_ROWS, full = Array(state.bagCols).fill(0);
    for (const it of bag) for (const [dx] of it.shape) full[it.x + dx]++;
    $('bagFill').innerHTML = full.map(n => `<i style="--full:${Math.round(n / BAG_ROWS * 100)}%"></i>`).join('');
    $('bagNote').textContent = _t`还空 ${total - usedCells(bag)} 格，共 ${total} 格` + (state.boxGold ? _t` · 箱内金币 ${D.money(state.boxGold)}` : '') + (filtering(bagFilter) ? _t` · 符合 ${hits} 份` : '');

    const sa = $('stagingArea');
    if (state.staging.length) {
      sa.innerHTML = _t`
        <div class="staging-box">
          <div style="font-size:14px;font-weight:800;color:var(--amber);">收纳箱满了，放不下这些素材</div>
          <div class="exp-note">先整理、传送、扩充或丢弃，再点「放入」。不要的素材点「放弃」。处理完才能继续探索。</div>
          ${state.staging.slice().reverse().map((st, n) => {
            const idx=state.staging.length-1-n;
            const def = boxDef(st.id), size = D.shapeBounds(st.shape), cells = `<span class="stage-art" style="--rc:${D.TIERS[def.tier].color};width:${cell(size.w)};height:${cell(size.h)}">${boxArtHtml(def, st.shape)}</span>`;
            return _t`
              <div class="staging-row">
                ${cells}<span class="stage-name"><b>${def.name}</b> ×${st.count} (${st.shape.length}格)</span>
                <span style="display:flex;gap:5px;">
                  <button class="pill-btn ok" data-put="${idx}">放入</button>
                  <button class="pill-btn danger" data-dropst="${idx}">放弃</button>
                </span>
              </div>
            `;
          }).join('')}
        </div>
      `;
      sa.querySelectorAll('[data-put]').forEach(b => {
        b.onclick = () => {
          const idx = Number(b.dataset.put), st = state.staging[idx];
          state.staging.splice(idx, 1);
          const res = addLoot(st.id, st.count);
          toast(res.overflowed ? _t('还是放不下：') + res.text : res.text);
          saveState(); updateHUD(); renderBag();
        };
      });
      sa.querySelectorAll('[data-dropst]').forEach(b => {
        b.onclick = () => { state.staging.splice(Number(b.dataset.dropst), 1); saveState(); updateHUD(); renderBag(); };
      });
    } else sa.innerHTML = '';

    const grid = $('bagGrid'), layer = $('itemLayer');
    grid.style.width = cell(state.bagCols);
    const picked = bag.find(it => it.uid === selectedUid);
    if (!picked) selectedUid = null;
    layer.innerHTML = bag.map(it => {
      const def = boxDef(it.id), look = held && held.it === it ? ' gone' : it.uid === selectedUid ? ' sel' : passes(bagFilter, def) ? '' : ' filtered-out';
      return `<div class="bag-item${look}${def.kind ? ' goods ' + def.kind : ''}" style="--rc:${D.TIERS[def.tier].color}">${pieceHtml(it, it.x, it.y)}</div>`;
    }).join('');
    const more = state.bagCols < BAG_MAX, cost = columnCost(state.bagCols);
    $('btnAddCol').hidden = !more;
    if (more) $('btnAddCol').innerHTML = _t`<span>＋</span>加 1 列<br>${COIN}${D.money(cost)}`;
    renderItemMenu(picked);
    paintBagMap();
    renderField();
  }
  function paintBagMap() {
    const view = $('bagScroll'), grid = $('bagGrid'), wide = grid.offsetWidth || 1;
    const from = Math.min(1, view.scrollLeft / wide), part = Math.min(1 - from, view.clientWidth / wide);
    $('bagThumb').style.left = from * 100 + '%';
    $('bagThumb').style.width = Math.max(4, part * 100) + '%';
  }
  $('bagScroll').onscroll = () => { paintBagMap(); placeItemMenu(); };
  {
    const map = $('bagMap');
    let held = false;
    const go = e => {
      const box = map.getBoundingClientRect(), view = $('bagScroll');
      view.scrollLeft = (e.clientX - box.left) / box.width * $('bagGrid').offsetWidth - view.clientWidth / 2;
      paintBagMap();
    };
    map.onpointerdown = e => { held = true; map.setPointerCapture?.(e.pointerId); go(e); };
    map.onpointermove = e => { if (held) go(e); };
    map.onpointerup = map.onpointercancel = () => { held = false; };
  }

  // ---- Goods in the box: blueprints are learned, supplies are used. One unit at a time.
  function takeOne(it) {
    if ((it.count || 1) > 1) it.count--;
    else { setActiveItems(activeItems().filter(x => x.uid !== it.uid)); selectedUid = null; }
  }
  function learnPlan(ref, quiet = false) {
    if (state.plans.includes(ref)) return false;
    state.plans.push(ref);
    if (!quiet) toast(_t`学会了「${D.FURNITURE.find(f => f.id === ref)?.name}」：布置和收纳箱里都能只用材料做`);
    return true;
  }
  function useGoods(it, def) {
    if (def.kind === 'plan') { if (!learnPlan(def.ref)) return; takeOne(it); cue('upgrade'); }
    else if (def.ref === 'booster') { state.boost += 3; takeOne(it); cue('scan'); toast(_t`接下来 ${state.boost} 次扫描加大最高品质的机会`); }
    saveState(); updateHUD(); renderBag();
  }

  // ---- Field crafting: equipment, a wider case, supplies and furniture from learned blueprints, from the box first, then the warehouse.
  // A need is { cat, min, n } (n units of a category from tier min up) or { id, n } (one material). Lower tiers are used first.
  const asNeeds = list => list.map(([cat, min, n]) => ({ cat, min, n }));
  // The warehouse part of the pool has `vault: true`; its vessels go last, because the restaurant serves on them.
  const craftMaterials = () => [...activeItems().filter(it => D.ITEMS[it.id]).map(it => ({ it, def: D.ITEMS[it.id], left: it.count || 1 })),
    ...Object.keys(state.vault).filter(id => D.ITEMS[id] && state.vault[id] > 0).map(id => ({ it: { id, vault: true }, def: D.ITEMS[id], left: state.vault[id] }))];
  const takeRank = p => p.it.vault ? (D.isVessel(p.it.id) ? 2 : 1) : 0;
  const meets = (need, def, id) => need.id ? id === need.id : def.cat === need.cat && def.tier >= need.min;
  function planTake(needs) {
    const pool = craftMaterials(), takes = new Map();
    let ok = true;
    // Narrow needs first (one material, then higher tiers), so a broad need does not use up what a narrow one needs.
    for (const need of needs.slice().sort((a, b) => (b.id ? 9 : b.min) - (a.id ? 9 : a.min))) {
      let want = need.n;
      for (const p of pool.filter(p => p.left && meets(need, p.def, p.it.id)).sort((a, b) => takeRank(a) - takeRank(b) || a.def.tier - b.def.tier || a.left - b.left)) {
        const k = Math.min(want, p.left); p.left -= k; want -= k;
        takes.set(p.it, (takes.get(p.it) || 0) + k);
        if (!want) break;
      }
      if (want) ok = false;
    }
    return { ok, takes };
  }
  const haveFor = need => craftMaterials().reduce((n, p) => meets(need, p.def, p.it.id) ? n + p.left : n, 0);
  function needText(need) {
    const have = haveFor(need), name = need.id ? itemIco(D.ITEMS[need.id]) + D.ITEMS[need.id].name
      : (FILTER_CATS.find(c => c[0] === need.cat)?.[1] || need.cat) + (need.min ? _t`·${D.rarity(need.min)}以上` : '');
    return `<span class="${have >= need.n ? 'ok' : 'short'}">${name} ${Math.min(have, need.n)}/${need.n}</span>`;
  }
  function fieldRecipes() {
    const out = [];
    for (const k of ['weapon', 'armor']) {
      const g = D.GEAR[k], lv = state.gear[k], pic = D.kitPic({ weapon: 'iron_shovel', armor: 'lid_shield' }[k]);
      out.push({ key: k, ico: pic, name: g.name + ' Lv.' + lv, text: lv ? g.text(lv) : _t('还没有'), next: lv < g.max ? _t`做到 Lv.${lv + 1}：` + g.text(lv + 1) : '', needs: lv < g.max ? asNeeds(D.FIELD[k](lv + 1)) : null,
        act: lv ? _t('升级') : _t('制作'), make: () => { state.gear[k]++; toast(pic + _t`${g.name} Lv.${state.gear[k]}`, true); } });
    }
    const more = state.bagCols < BAG_CRAFT;                       // past this only gold buys columns, at the box itself
    out.push({ key: 'column', ico: itemArtHtml({ pic: D.PACK.goods.chest }), name: _t('收纳箱加一列'), text: _t`现在 ${state.bagCols} 列 × ${BAG_ROWS} 格`, next: '', needs: more ? asNeeds(D.FIELD.column(state.bagCols)) : null, act: _t('制作'),
      make: () => { state.bagCols++; noteGuide('bigger_box'); toast(_t`收纳箱现在 ${state.bagCols} 列`); } });
    for (const k of ['booster']) {
      const s = D.SUPPLIES[k];
      out.push({ key: k, ico: itemIco(D.goodsDef('sup:' + k)), name: s.name, text: s.desc, next: '', needs: asNeeds(D.FIELD[k]()), act: _t('制作'), make: () => toast(itemIco(D.goodsDef('sup:' + k)) + s.name + ' · ' + addLoot('sup:' + k, 1).text, true) });
    }
    for (const id of state.plans) {
      const f = D.FURNITURE.find(x => x.id === id);
      if (f) out.push({ key: 'furn:' + id, ico: furnitureIcon(f), name: f.name, text: f.bonusText, next: '', needs: Object.entries(f.craftCost).map(([mat, n]) => ({ id: mat, n })), act: _t('制作'),
        make: () => toast(furnitureIcon(f) + f.name + ' · ' + addLoot('furn:' + id, 1).text, true) });
    }
    return out;
  }
  let fieldOpen = false;
  function renderField() {
    const panel = $('fieldPanel');
    $('btnField').classList.toggle('on', fieldOpen);
    if (!fieldOpen) { panel.innerHTML = ''; return; }
    const list = fieldRecipes();
    panel.innerHTML = `<div class="sub-head">${_t('野外制作 · 先用收纳箱，不够再用仓库')}</div><div class="card-list">${list.map((r, i) => {
      const can = r.needs && planTake(r.needs).ok;
      return `<div class="card-row field-row"><div class="rec-ico">${r.ico}</div><div class="rec-info"><div class="rec-title">${r.name}</div><div class="rec-desc">${r.text}${r.next ? '<br>' + r.next : ''}</div>${r.needs ? `<div class="field-needs">${r.needs.map(needText).join('')}</div>` : `<div class="rec-desc">${_t('已满级')}</div>`}</div>${r.needs ? `<button class="craft-btn" data-field="${i}" ${can ? '' : 'disabled'}>${r.act}</button>` : ''}</div>`;
    }).join('')}</div>${state.plans.length ? '' : `<p class="exp-note">${_t('在裂隙里找到家具图纸并学会，这里就能做那件家具。')}</p>`}`;
    panel.querySelectorAll('[data-field]').forEach(b => {
      b.onclick = () => {
        const r = list[Number(b.dataset.field)], plan = r && r.needs && planTake(r.needs);
        if (!plan?.ok) { toast(_t('收纳箱和仓库的材料不够')); return; }
        for (const [it, k] of plan.takes) {
          if (!it.vault) it.count = (it.count || 1) - k;
          else if (!(state.vault[it.id] -= k)) delete state.vault[it.id];
        }
        setActiveItems(activeItems().filter(it => (it.count ?? 1) > 0));
        r.make(); cue('make'); saveState(); updateHUD(); renderBag();
      };
    });
  }

  // Everything that acts on one item floats beside that item, never below the case.
  let dropArmed = 0;
  function renderItemMenu(it) {
    const menu = $('itemMenu');
    menu.hidden = !it || !!held;
    if (menu.hidden) return;
    const def = boxDef(it.id), tier = D.TIERS[def.tier];
    const { w, h } = D.shapeBounds(def.shape), square = w === h, known = def.kind === 'plan' && state.plans.includes(def.ref), use = def.kind === 'plan' ? _t('学习') : def.kind === 'sup' ? _t('使用') : '';
    menu.innerHTML = `<div><b>${def.name} ×${it.count || 1}</b> ${D.rarity(tier.id)}<br><small>${def.desc}</small>${known ? '<br><small>' + _t('已经学会了，可以丢弃。') + '</small>' : ''}<br><small>${_t('长按可以提起来移动')}</small></div>
      <div class="item-acts">${use ? `<button class="pill-btn" id="itemUse" ${known ? 'disabled' : ''}>${use}</button>` : `${square ? '' : `<button class="pill-btn" id="itemTurn">${_t('旋转')}</button>`}`}<button class="pill-btn danger" id="itemDrop">${_t('丢弃')}</button></div>`;
    if (use) $('itemUse').onclick = () => useGoods(it, def);
    const reshape = fn => () => {
      const next = fn(it.shape), spot = findNearestFit(activeItems(), next, it.x, it.y, it.uid);
      if (!spot) { toast(_t('没有空间可以转')); return; }
      if (spot.far) toast(_t('原位转不开，已移到最近的空位'));
      Object.assign(it, { shape: next, x: spot.x, y: spot.y });
      saveState(); renderBag();
    };
    if (!use && !square) $('itemTurn').onclick = reshape(D.rotateShape);
    $('itemDrop').onclick = () => {
      if (dropArmed !== it.uid) { dropArmed = it.uid; $('itemDrop').textContent = _t('再点丢弃'); return; }
      dropArmed = 0;
      setActiveItems(activeItems().filter(x => x.uid !== it.uid));
      selectedUid = null; saveState(); updateHUD(); renderBag(); toast(_t('已丢弃 ') + def.name);
    };
    placeItemMenu();
  }
  function placeItemMenu() {
    const it = activeItems().find(x => x.uid === selectedUid), menu = $('itemMenu');
    if (!it || held) return;
    const box = $('bagCase').getBoundingClientRect(), grid = $('bagGrid').getBoundingClientRect(), size = grid.height / BAG_ROWS;
    const xs = it.shape.map(p => p[0]), ys = it.shape.map(p => p[1]), left = grid.left - box.left + it.x * size, top = grid.top - box.top + it.y * size;
    const mid = left + (Math.max(...xs) + 1) * size / 2, end = top + (Math.max(...ys) + 1) * size, wide = menu.offsetWidth, high = menu.offsetHeight;
    const above = top - high - 8;
    menu.style.left = Math.min(box.width - wide - 4, Math.max(4, mid - wide / 2)) + 'px';
    menu.style.top = (above >= -70 ? above : end + 8) + 'px';
  }

  // Press and hold lifts an item. It follows the finger, the cells it would land on light up, and letting go drops it there.
  const HOLD_MS = 220;
  let press = null, held = null, afterLift = 0;
  function landing() {
    const grid = $('bagGrid').getBoundingClientRect(), size = grid.height / BAG_ROWS, { it, x, y, dx, dy } = held;
    const gx = Math.round((x - dx - grid.left) / size), gy = Math.round((y - dy - grid.top) / size);
    const near = findNearestFit(activeItems(), it.shape, gx, gy, it.uid);
    return near && near.far <= 1 ? { x: near.x, y: near.y, ok: true } : { x: gx, y: gy, ok: false };
  }
  function paintLift() {
    const box = $('bagCase').getBoundingClientRect(), { it, x, y, dx, dy } = held, at = landing();
    $('bagLift').style.transform = `translate(${x - dx - box.left}px, ${y - dy - box.top}px) scale(1.06)`;
    $('bagLand').innerHTML = it.shape.map(([a, b]) => [at.x + a, at.y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < state.bagCols && b < BAG_ROWS)
      .map(([a, b]) => `<s class="${at.ok ? 'ok' : 'bad'}" style="left:${cell(a)};top:${cell(b)}"></s>`).join('');
  }
  function lift() {
    const grid = $('bagGrid').getBoundingClientRect(), size = grid.height / BAG_ROWS, { it, x, y } = press;
    selectedUid = null;
    // Raised a little, so the finger does not cover it.
    held = { it, x, y, dx: x - grid.left - it.x * size, dy: y - grid.top - it.y * size + size * .7 };
    $('bagGrid').setPointerCapture?.(press.id);
    $('bagLift').hidden = false;
    $('bagLift').style.setProperty('--rc', D.TIERS[boxDef(it.id).tier].color);
    $('bagLift').innerHTML = pieceHtml(it, 0, 0);
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
    cue('tap'); renderBag(); paintLift(); edgeScroll();
  }
  // Holding an item near either end slides the case along.
  function edgeScroll() {
    if (!held) return;
    const view = $('bagScroll'), box = view.getBoundingClientRect(), pull = held.x > box.right - 44 ? 7 : held.x < box.left + 44 ? -7 : 0;
    if (pull) { view.scrollLeft += pull; paintBagMap(); paintLift(); }
    requestAnimationFrame(edgeScroll);
  }
  function endLift(drop) {
    clearTimeout(press?.timer); press = null;
    if (!held) return;
    const { it } = held, at = landing();
    held = null; afterLift = Date.now();
    $('bagLift').hidden = true; $('bagLand').innerHTML = '';
    if (drop && at.ok) { it.x = at.x; it.y = at.y; cue('tap'); saveState(); }
    else if (drop) toast(_t('放不下，已放回原位'));
    renderBag();
  }
  const bagHit = e => {
    const box = $('bagGrid').getBoundingClientRect(), size = box.height / BAG_ROWS;
    return occupiedMap(activeItems()).get(`${Math.floor((e.clientX - box.left) / size)},${Math.floor((e.clientY - box.top) / size)}`);
  };
  $('bagGrid').onpointerdown = e => {
    if (e.isPrimary === false || held) return;
    clearTimeout(press?.timer);
    const it = bagHit(e);
    press = it ? { it, id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(() => { if (press) lift(); }, HOLD_MS) } : null;
  };
  $('bagGrid').onpointermove = e => {
    if (held) { held.x = e.clientX; held.y = e.clientY; paintLift(); return; }
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { clearTimeout(press.timer); press = null; }   // a swipe, not a hold
  };
  $('bagGrid').onpointerup = () => endLift(true);
  $('bagGrid').onpointercancel = () => endLift(false);
  $('bagGrid').oncontextmenu = () => false;
  // Without this the case would slide away under a lifted item.
  $('bagScroll').addEventListener('touchmove', e => { if (held) e.preventDefault(); }, { passive: false });
  $('bagGrid').onclick = e => {
    if (Date.now() - afterLift < 350) return;
    const hit = bagHit(e);
    dropArmed = 0;
    selectedUid = hit && selectedUid === null ? hit.uid : null;
    renderBag();
  };
  // While the card of an item is open, a tap anywhere outside only closes it.
  document.addEventListener('click', e => {
    if (openWindow !== 'bag' || selectedUid === null || $('itemMenu').hidden || !e.target?.closest || e.target.closest('#itemMenu')) return;
    e.stopPropagation(); e.preventDefault();
    dropArmed = 0; selectedUid = null; renderBag();
  }, true);
  $('btnAddCol').onclick = () => {
    const cost = columnCost(state.bagCols);
    if (state.bagCols >= BAG_MAX) return;
    if (state.gold < cost) { toast(_t`金币不足（需 ${D.money(cost)} 金币）`); return; }
    state.gold -= cost; state.bagCols++; noteGuide('bigger_box');
    saveState(); updateHUD(); renderBag();
    $('bagScroll').scrollLeft = $('bagScroll').scrollWidth;
  };
  $('btnAutoSort').onclick = autoSortBag;
  $('btnField').innerHTML = D.kitPic('pipe_wrench') + _t('制作');
  $('btnField').onclick = () => { fieldOpen = !fieldOpen; renderField(); $('fieldPanel').style.scrollMarginTop = $('bagTop').offsetHeight + 'px'; if (fieldOpen) $('fieldPanel').scrollIntoView?.({ block: 'start', behavior: 'smooth' }); };
  $('btnTeleBox').onclick = $('btnTeleBag').onclick = () => {
    const all = activeItems();
    const boxGold = state.boxGold || 0;
    if (!all.length && !boxGold) { toast(_t('收纳箱是空的')); return; }
    if (!boxGold && all.every(it => boxDef(it.id).kind === 'sup')) { toast(_t('补给留在收纳箱里，不会传送')); return; }
    if (state.energy < D.BOX_TELEPORT_COST) { toast(shortEnergy(D.BOX_TELEPORT_COST)); return; }
    state.energy -= D.BOX_TELEPORT_COST;
    noteGuide('teleport'); noteBest('haul', all.filter(it => boxDef(it.id).kind !== 'sup').reduce((k, it) => k + (it.count || 1), 0));
    let total = 0;
    const kept = [];
    for (const it of all) {
      const c = it.count || 1, def = boxDef(it.id);
      if (def.kind === 'sup') { kept.push(it); continue; }            // supplies are for the field: they stay in the box
      if (def.kind === 'furn') state.furnitureInv[def.ref] = (state.furnitureInv[def.ref] || 0) + c;
      else if (def.kind === 'plan') learnPlan(def.ref, true);
      else state.vault[it.id] = (state.vault[it.id] || 0) + c;
      total += c;
    }
    if (boxGold > 0) { state.gold += boxGold; state.boxGold = 0; }
    setActiveItems(kept); selectedUid = null;
    // Waiting items take the space that just became free.
    const waiting = state.staging; state.staging = [];
    waiting.forEach(st => addLoot(st.id, st.count));
    saveState(); updateHUD(); if (openWindow === 'bag') renderBag();
    toast(_t`已传送 ${total} 份素材${boxGold ? _t`与 ${D.money(boxGold)} 金币` : ''}到仓库（-${D.BOX_TELEPORT_COST} 传送能源）`);
  };
  // Second tap confirms. A native confirm() would freeze the live camera behind this panel.
  let clearArmed = 0;
  $('btnClearAll').onclick = () => {
    if (!activeItems().length) return;
    if (Date.now() - clearArmed > 3000) { clearArmed = Date.now(); toast(_t('3 秒内再点一次「清空」，丢弃全部素材')); return; }
    clearArmed = 0;
    setActiveItems([]); selectedUid = null;
    saveState(); updateHUD(); renderBag(); toast(_t('已清空收纳箱'));
  };

