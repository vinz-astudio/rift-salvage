  // ---- Kitchen tools ----
  function filterCards(pane, selector, groups) {
    const cards = [...pane.querySelectorAll(selector)];
    if (!cards.length) return;
    const bar = document.createElement('div');
    bar.className = 'work-filters';
    const choices = [['', _t('全部')], ...groups];
    const accepts = (card, key) => !key || card.classList.contains(key);
    const apply = key => {
      pane.dataset.workFilter = key;
      for (const card of cards) card.hidden = !accepts(card, key);
      bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.group === key)));
    };
    for (const [key, label] of choices) {
      const button = document.createElement('button');
      button.dataset.group = key;
      const count = cards.filter(c => accepts(c, key)).length;
      button.textContent = label + ' ' + count;
      button.disabled = !count;
      button.onclick = () => apply(key);
      bar.appendChild(button);
    }
    cards[0].before(bar);
    apply(cards.some(c => accepts(c, pane.dataset.workFilter)) ? pane.dataset.workFilter || '' : '');
  }

  function renderTools() {
    const ul = $('utensilList'); ul.innerHTML = '';
    D.UTENSILS.forEach(u => {
      const owned = state.unlockedUtensils.includes(u.id);
      const gift = D.FURNITURE.find(f => f.id === u.gift);
      const hasMat = Object.entries(u.cost).every(([k, n]) => (state.vault[k] || 0) >= n);
      const hasGold = state.gold >= (u.goldCost || 0);
      const can = !owned && hasMat && hasGold;
      const costTxt = Object.entries(u.cost).map(([k, n]) => {
        const have = state.vault[k] || 0;
        return `<span style="color:${have>=n?'#9ef0aa':'#ff9da8'}">${itemIco(D.ITEMS[k])}${D.ITEMS[k].name} ${have}/${n}</span>`;
      }).join(' · ');
      const goldTxt = u.goldCost ? ` <span style="color:${hasGold?'#ffe2ad':'#ff9da8'}">${COIN}${D.money(u.goldCost)}</span>` : '';
      const row = document.createElement('div');
      row.className = `card-row ${owned ? 'done' : can ? 'ready' : 'waiting'}`;
      row.innerHTML = `
        <div class="rec-ico">${D.bookPic('u_' + u.id)}</div>
        <div class="rec-info">
          <div class="rec-title">${u.name}</div>
          <div class="rec-desc">${u.desc}</div>
          ${gift ? _t`<div class="rec-cost">${owned ? _t("已赠") : _t("打造赠送")} · ${gift.name} ×1（布置 → 炉灶）</div>` : ""}
          <div class="rec-cost">${owned ? _t('已装备在实验室') : costTxt + goldTxt}</div>
        </div>
        <button class="craft-btn ${owned ? 'built' : ''}" data-make="${u.id}" ${(!can || owned) ? 'disabled' : ''}>${owned ? _t('已拥有') : _t('打造')}</button>
      `;
      if (!owned && can) {
        row.querySelector('button').onclick = () => mayUse(u.cost, () => {
          if (state.unlockedUtensils.includes(u.id) || !stockHas(u.cost) || state.gold < (u.goldCost || 0)) return;
          Object.entries(u.cost).forEach(([k, n]) => { state.vault[k] -= n; });
          state.gold -= (u.goldCost || 0); book('big', u.goldCost);
          state.unlockedUtensils.push(u.id);
          grantStove(state, u);
          saveState(); updateHUD(); renderTools(); cue('make'); toast(D.bookPic('u_' + u.id) + _t`已打造 ${u.name}${gift ? _t(" · 获赠") + gift.name : ""}！`, true);
        });
      }
      ul.appendChild(row);
    });
    filterCards(ul, '.card-row', [['ready', _t('可打造')], ['done', _t('已拥有')]]);
  }

  // ---- Wall shop: looks are owned once, decorations are hung in layout mode ----
  const wallIcon = f => {
    const i = D.WALL_ITEMS.indexOf(f);
    return `<span aria-hidden="true" class="game-sprite wallart${f.id === 'w_puffer' ? ' soft' : ''}" style="--pos:${i % 4 * 100 / 3}% ${Math.floor(i / 4) * 100 / 3}%"></span>`;   // art/wallart.png: 4 columns, 4 rows, cells of 200
  };
  function renderWallLooks(root, redraw, head = '') {
    const w = state.walls, has = x => !x.cost || w.owned.includes(x.id);
    const floors = D.FLOOR_STYLES || [];
    const hasFloor = f => !f.price || (state.ownedFloors || ['checker']).includes(f.id);
    // Looks the diner's level has not opened come after the open ones, greyed and not for sale: those of the next two levels, and one line for all the rest on the page.
    let later = 0;
    const seen = (kind, list) => { const wait = x => lookWait(kind, x.id), shutAll = list.filter(wait), near = shutAll.filter(x => wait(x) <= dinerLevel() + 2); later += shutAll.length - near.length; return [...list.filter(x => !wait(x)), ...near]; };
    const shutKey = (kind, x, inner) => `<button class="shut" disabled aria-disabled="true">${inner}${x.name}<small>${_t`扩建到 ${lookWait(kind, x.id)} 级开放`}</small></button>`;
    const floorSwatch = f => `<i class="floor-swatch"><span style="background:${f.a}"></span><span style="background:${f.b}"></span><span style="background:${f.b}"></span><span style="background:${f.a}"></span></i>`;
    const floorGroup = floors.length ? _t`<div class="sub-head">地面材质</div><div class="wall-choices">${seen('floor', floors).map(f => lookWait('floor', f.id) ? shutKey('floor', f, floorSwatch(f)) : `
      <button class="${state.floorStyle === f.id ? 'on' : ''}" aria-pressed="${state.floorStyle === f.id}" data-flrid="${f.id}" ${hasFloor(f) || state.gold >= f.price ? '' : 'disabled'} title="${f.desc}">
        ${floorSwatch(f)}${f.name}<small>${state.floorStyle === f.id ? _t('使用中') : hasFloor(f) ? _t('已拥有') : COIN + D.money(f.price)}</small></button>`).join('')}</div>` : '';
    const group = (key, title, list) => `<div class="sub-head">${title}</div><div class="wall-choices">${seen(key, list).map(x => lookWait(key, x.id) ? shutKey(key, x, key === 'color' && x.color ? `<i class="wall-swatch" style="background:${x.color}"></i>` : '') : `
      <button class="${w[key] === x.id ? 'on' : ''}" aria-pressed="${w[key] === x.id}" data-wkey="${key}" data-wid="${x.id}" ${has(x) || state.gold >= x.cost ? '' : 'disabled'}>
        ${key === 'color' && x.color ? `<i class="wall-swatch" style="background:${x.color}"></i>` : ''}${x.name}<small>${w[key] === x.id ? _t('使用中') : has(x) ? _t('已拥有') : COIN + D.money(x.cost)}</small></button>`).join('')}</div>`;
    root.innerHTML = head + floorGroup + group('base', _t('墙面材质'), D.WALL_BASES) + group('paper', _t('壁纸（贴在材质上半部）'), D.WALL_PAPERS) + group('color', _t('颜色（有壁纸时染壁纸）'), D.WALL_COLORS)
      + (later ? `<p class="build-more">${_t`还有 ${later} 件，扩建后开放`}</p>` : '');
    root.querySelectorAll('[data-flrid]').forEach(b => {
      b.onclick = () => {
        const f = floors.find(v => v.id === b.dataset.flrid);
        if (!f) return;
        if (!hasFloor(f)) {
          if (state.gold < f.price) { toast(_t('金币不足')); return; }
          state.gold -= f.price; book('big', f.price);
          state.ownedFloors = [...new Set([...(state.ownedFloors || ['checker']), f.id])];
          cue('make');
        }
        state.floorStyle = f.id; noteGuide('restyle');
        saveState(); updateHUD(); redraw();
      };
    });
    root.querySelectorAll('[data-wkey]').forEach(b => {
      b.onclick = () => {
        const { wkey, wid } = b.dataset, x = { base: D.WALL_BASES, paper: D.WALL_PAPERS, color: D.WALL_COLORS }[wkey].find(v => v.id === wid);
        if (!has(x)) {
          if (state.gold < x.cost) { toast(_t('金币不足')); return; }
          state.gold -= x.cost; book('big', x.cost); w.owned.push(x.id); cue('make');
        }
        w[wkey] = x.id; noteGuide('restyle');
        saveState(); updateHUD(); redraw();
      };
    });
  }

