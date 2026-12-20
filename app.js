// Wasteland Rift Bistro v4 — Core Engine & UI
(function () {
  const D = window.RIFT_DATA;
  const SAVE_KEY = 'rift_bistro_v4';
  const GRID = 6;
  const MAX_ENERGY = 12;
  const REGEN_SEC = 45;

  const defaultState = () => ({
    nextUid: 1,
    items: [], // { uid, id, x, y, shape }
    vault: {
      rotten_beef: 1, rad_fish: 1, deer_mushroom: 1, rotten_boot: 1,
      cracked_bowl: 1, rust_plate: 1, char_wood: 1, ash_salt: 1, acid_rain: 1
    },
    unlockedUtensils: ['torch', 'hands'],
    dishes: [], // saved recipes in compendium
    energy: MAX_ENERGY,
    regenLeft: REGEN_SEC,
    logs: ['末日次元餐厅开业！初始已配「原始火把」与「破瓷碗/烂靴子」等基础素材。'],
    speech: '“镜头拍的不仅是颜色，还有凹凸、对比和体积。先 SCAN 看看剪影吧！”'
  });

  let state = loadState();
  let camActive = false, camStream = null;
  let simSceneId = D.SIM_SCENES[0].id;
  let mode = 'idle'; // idle | pick | capture | loot
  let candidates = [], activeTarget = null;
  let capAngle = 0, capDir = 1, capTargetDeg = 0, capHits = 0, capStab = 100, capCombo = 0, capRaf = null;

  // Grid state
  let selectedUid = null;
  let holdingItem = null; // { mode: 'new'|'move', uid?, id, shape, x, y }

  // Cooking Lab state
  let lab = resetLabState();

  function resetLabState() {
    return {
      phase: 'setup', // setup | step | plate | result
      totalSteps: 3,
      currentStep: 1,
      stepDraft: {
        main: null,          // { source: 'vault'|'prod', id, uid? }
        aux: [],             // [{ source, id, uid?, mode: 'with'|'after' }]
        seasonings: [],      // [{ source, id, uid?, mode: 'with'|'after' }]
        methodKey: 'torch:flame',
        cooked: false,
        charVal: 0,
        endAction: 'rest'
      },
      products: [], // intermediate & final step outputs: { uid, baseId, name, ico, char, charLimit, pollution, widen, isLiquid, isSeasoning, methodUsed, endActionName }
      allMaterialsUsed: [],
      utensilsUsed: new Set(),
      // Plating
      vesselId: 'cracked_bowl',
      layers: [], // { lid, prodUid, ico, name, x, y, scale }
      activeLayerId: null,
      dishName: '',
      lastResult: null
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch { return defaultState(); }
  }
  function saveState() { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }
  const $ = id => document.getElementById(id);
  function vibrate(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch {} } }
  function toast(txt) {
    const el = $('toast'); el.textContent = txt; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2100);
  }
  function addLog(t) {
    const tm = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    state.logs.unshift(`[${tm}] ${t}`);
    if (state.logs.length > 35) state.logs.pop();
  }

  // ---- Procedural Simulated AR Canvas ----
  function drawSimScene(scene) {
    const cv = $('simCanvas');
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const grd = ctx.createLinearGradient(0, 0, W, H);
    grd.addColorStop(0, scene.bg[0]);
    grd.addColorStop(0.55, scene.bg[1]);
    grd.addColorStop(1, scene.bg[2]);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    if (scene.mode === 'rough_green') {
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(130,210,115,0.22)' : 'rgba(15,40,20,0.35)';
        ctx.fillRect((i * 47) % W, (i * 83) % H, 18, 12);
      }
    } else if (scene.mode === 'high_contrast') {
      ctx.fillStyle = 'rgba(245,168,90,0.45)';
      ctx.fillRect(W * 0.28, H * 0.28, W * 0.44, H * 0.36);
      ctx.strokeStyle = 'rgba(255,230,190,0.6)';
      ctx.lineWidth = 4;
      ctx.strokeRect(W * 0.28, H * 0.28, W * 0.44, H * 0.36);
    } else if (scene.mode === 'dark_noise') {
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = 'rgba(176,140,255,0.14)';
        ctx.beginPath();
        ctx.arc((i * 61) % W, (i * 97) % H, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (scene.mode === 'smooth_cool') {
      ctx.fillStyle = 'rgba(87,216,220,0.2)';
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.45, 75, 0, Math.PI * 2);
      ctx.fill();
    } else if (scene.mode === 'bright_glare') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.4, 90, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function initSimStrip() {
    const strip = $('simStrip');
    D.SIM_SCENES.forEach(sc => {
      const btn = document.createElement('button');
      btn.className = 'sim-chip' + (sc.id === simSceneId ? ' active' : '');
      btn.innerHTML = `<i style="background:${sc.bg[1]}"></i>${sc.name}`;
      btn.onclick = () => {
        simSceneId = sc.id;
        drawSimScene(sc);
        strip.querySelectorAll('.sim-chip').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
      };
      strip.appendChild(btn);
    });
    drawSimScene(D.SIM_SCENES[0]);
  }

  function grabSampleRgba() {
    const c = $('sampleCanvas');
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (camActive) {
      const v = $('camVideo');
      if (v.readyState >= 2) {
        const s = Math.min(v.videoWidth, v.videoHeight) * 0.55;
        ctx.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 32, 32);
        return ctx.getImageData(0, 0, 32, 32).data;
      }
    }
    const sc = $('simCanvas');
    ctx.drawImage(sc, 0, 0, sc.width, sc.height, 0, 0, 32, 32);
    return ctx.getImageData(0, 0, 32, 32).data;
  }

  $('camToggle').onclick = async () => {
    if (camActive) {
      camActive = false;
      $('camVideo').classList.remove('active');
      $('simCanvas').classList.remove('hidden');
      if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
      $('camToggle').textContent = '📷 镜头';
      $('camToggle').classList.remove('on');
      $('simStrip').classList.remove('hidden');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('当前环境不支持摄像头，继续用模拟场景');
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      const v = $('camVideo'); v.srcObject = camStream; await v.play();
      camActive = true;
      v.classList.add('active');
      $('simCanvas').classList.add('hidden');
      $('camToggle').textContent = '📡 模拟';
      $('camToggle').classList.add('on');
      $('simStrip').classList.add('hidden');
      toast('已开启镜头：对准不同质感/明暗/形状的物体点 SCAN');
    } catch {
      toast('未获摄像头权限，继续用模拟场景');
    }
  };

  // ---- Mathematical Multi-Feature SCAN -> Silhouette 3-Pick-1 ----
  function pickWeightedCategory(weights, roll) {
    const entries = Object.entries(weights);
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = roll % total;
    for (const [cat, w] of entries) {
      r -= w;
      if (r < 0) return cat;
    }
    return entries[0][0];
  }

  function pickItemFromCat(cat, wantTier, seed) {
    const pool = Object.entries(D.ITEMS).filter(([, it]) => it.cat === cat);
    const exact = pool.filter(([, it]) => it.tier === wantTier);
    if (exact.length) return exact[seed % exact.length][0];
    pool.sort((a, b) => Math.abs(a[1].tier - wantTier) - Math.abs(b[1].tier - wantTier));
    return pool[seed % Math.min(2, pool.length)][0];
  }

  function runScan() {
    cancelAnimationFrame(capRaf);
    const pulse = $('scanPulse');
    pulse.classList.remove('go'); void pulse.offsetWidth; pulse.classList.add('go');
    vibrate([20, 20, 35]);

    const rgba = grabSampleRgba();
    const jitter = Math.floor(Math.random() * 15) - 7;
    const feat = D.analyzeFrameData(rgba, jitter);
    $('swatch').style.background = `rgb(${feat.r},${feat.g},${feat.b})`;
    $('zoneLabel').textContent = `算式结果 ${feat.score} · 凹凸T:${feat.T} 体积V:${feat.V}`;
    $('formulaText').textContent = `C:${feat.C} L:${feat.L} T:${feat.T} D:${feat.D} V:${feat.V} (抖${jitter>=0?'+':''}${jitter}) → ${feat.score}`;

    const catWeights = D.chooseCategoriesFromMath(feat);
    const picked = new Set();
    candidates = [0, 1, 2].map(idx => {
      const sub = (feat.score + idx * 29 + feat.T + feat.V) % 100;
      const cat = pickWeightedCategory(catWeights, sub + idx * 17 + feat.D);
      let wantTier = idx === 0 ? 0 : (sub >= 84 ? 3 : sub >= 55 ? 2 : 1);
      if (feat.V > 28 && idx === 2 && wantTier < 3) wantTier += 1;
      let itemId = pickItemFromCat(cat, wantTier, feat.score + idx * 11 + feat.C);
      if (picked.has(itemId)) {
        const alt = Object.keys(D.ITEMS).filter(k => !picked.has(k));
        itemId = alt[(feat.score + idx * 13) % alt.length];
      }
      picked.add(itemId);
      const def = D.ITEMS[itemId];
      return { itemId, tier: def.tier, def, tInfo: D.TIERS[def.tier] };
    });

    mode = 'pick';
    renderSilhouetteCandidates();
  }

  function silhouetteHtml(cells) {
    const { w, h } = D.shapeBounds(cells);
    const set = new Set(cells.map(([x, y]) => `${x},${y}`));
    let html = `<div class="sil-grid" style="grid-template-columns:repeat(${w},13px);">`;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        html += `<div class="sil-cell ${set.has(`${x},${y}`) ? '' : 'e'}"></div>`;
      }
    }
    return html + '</div>';
  }

  function renderSilhouetteCandidates() {
    const box = $('stageBox');
    box.innerHTML = `
      <div class="scan-hint">发现 3 个未知信号剪影（看轮廓与格数取舍，捕获后揭晓）</div>
      <div class="cand-row">
        ${candidates.map((c, i) => `
          <div class="cand" style="--rc:${c.tInfo.color}" data-idx="${i}">
            <div class="sil-box">${silhouetteHtml(c.def.shape)}</div>
            <div class="cand-tier">${c.tInfo.name}剪影</div>
            <div class="cand-cells">占用 ${c.def.shape.length} 格</div>
            <div class="cand-diff">难度 ${'★'.repeat(c.tier + 1)}</div>
          </div>
        `).join('')}
      </div>
    `;
    box.querySelectorAll('.cand').forEach(el => {
      el.onclick = () => startCapture(candidates[Number(el.dataset.idx)]);
    });
  }

  // ---- Separated-Thumb Resonance Capture ----
  function arcPath(cx, cy, r, startDeg, spanDeg) {
    const s = (startDeg - 90) * Math.PI / 180;
    const e = (startDeg + spanDeg - 90) * Math.PI / 180;
    const x1 = cx + r * Math.cos(s), y1 = cy + r * Math.sin(s);
    const x2 = cx + r * Math.cos(e), y2 = cy + r * Math.sin(e);
    return `M ${x1} ${y1} A ${r} ${r} 0 ${spanDeg > 180 ? 1 : 0} 1 ${x2} ${y2}`;
  }

  function startCapture(target) {
    mode = 'capture';
    activeTarget = target;
    capAngle = Math.random() * 360;
    capDir = 1;
    capTargetDeg = Math.random() * 360;
    capHits = 0; capStab = 100; capCombo = 0;
    const t = target.tInfo;

    $('stageBox').innerHTML = `
      <div class="capture-wrap" style="--rc:${t.color}">
        <div class="cap-stats">
          <span style="color:${t.color}">未知${t.name}信号 (${target.def.shape.length}格)</span>
          <span id="capHitsTxt">0/${t.hits}</span>
          <span id="capComboTxt">×0</span>
        </div>
        <div class="ring-stage">
          <svg viewBox="0 0 176 176">
            <circle cx="88" cy="88" r="72" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="10"/>
            <path id="capArc" fill="none" stroke="${t.color}" stroke-width="12" stroke-linecap="round"/>
            <g id="capNeedle">
              <line x1="88" y1="6" x2="88" y2="26" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
            </g>
          </svg>
          <div class="ring-center">${silhouetteHtml(target.def.shape)}</div>
        </div>
        <div class="stab-bar"><i id="stabFill" style="width:100%;"></i></div>
        <button class="trigger-pad" id="triggerPad" style="--rc:${t.color}">◎ 谐振锚定（拇指点此）</button>
      </div>
    `;
    $('triggerPad').onpointerdown = e => { e.preventDefault(); judgeCaptureTap(); };

    let last = performance.now();
    function loop(now) {
      if (mode !== 'capture') return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const speedMult = 1 + capHits * 0.14;
      capAngle = (capAngle + capDir * t.speed * speedMult * 115 * dt + 360) % 360;
      const span = Math.min(92, t.arcDeg + capCombo * 4);
      $('capArc').setAttribute('d', arcPath(88, 88, 72, capTargetDeg, span));
      $('capNeedle').setAttribute('transform', `rotate(${capAngle} 88 88)`);
      capRaf = requestAnimationFrame(loop);
    }
    capRaf = requestAnimationFrame(loop);
  }

  function judgeCaptureTap() {
    if (mode !== 'capture') return;
    const t = activeTarget.tInfo;
    const span = Math.min(92, t.arcDeg + capCombo * 4);
    const diff = (capAngle - capTargetDeg + 360) % 360;
    if (diff <= span) {
      capHits++; capCombo++; capDir *= -1;
      capTargetDeg = (capAngle + 95 + Math.random() * 140) % 360;
      vibrate(22);
      $('capHitsTxt').textContent = `${capHits}/${t.hits}`;
      $('capComboTxt').textContent = `×${capCombo}`;
      if (capHits >= t.hits) {
        cancelAnimationFrame(capRaf);
        onCaptureSuccess(activeTarget);
      }
    } else {
      capCombo = 0; capStab = Math.max(0, capStab - 34);
      vibrate([35, 25, 35]);
      $('app').classList.remove('shake'); void $('app').offsetWidth; $('app').classList.add('shake');
      $('stabFill').style.width = capStab + '%';
      $('stabFill').style.background = capStab < 40 ? 'var(--rose)' : 'var(--amber)';
      $('capComboTxt').textContent = '×0';
      if (capStab <= 0) {
        cancelAnimationFrame(capRaf);
        mode = 'idle';
        $('stageBox').innerHTML = `<div class="scan-hint">信号消散了……重新对准物体再 SCAN 一次</div>`;
        toast('捕获失稳，信号逃逸');
      }
    }
  }

  window.addEventListener('keydown', e => {
    if (e.code === 'Space' && mode === 'capture') { e.preventDefault(); judgeCaptureTap(); }
  });

  // ---- Grid Collision & Helpers ----
  function occupiedMap(ignoreUid = null) {
    const map = new Map();
    for (const it of state.items) {
      if (it.uid === ignoreUid) continue;
      for (const [dx, dy] of it.shape) map.set(`${it.x + dx},${it.y + dy}`, it);
    }
    return map;
  }
  function canPlace(shape, gx, gy, ignoreUid = null) {
    const occ = occupiedMap(ignoreUid);
    for (const [dx, dy] of shape) {
      const nx = gx + dx, ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) return false;
      if (occ.has(`${nx},${ny}`)) return false;
    }
    return true;
  }
  function findNearestValid(shape, prefX, prefY, ignoreUid = null) {
    if (canPlace(shape, prefX, prefY, ignoreUid)) return { x: prefX, y: prefY };
    let best = null, bestDist = Infinity;
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if (canPlace(shape, x, y, ignoreUid)) {
          const d = Math.abs(x - prefX) + Math.abs(y - prefY);
          if (d < bestDist) { bestDist = d; best = { x, y }; }
        }
      }
    }
    return best;
  }
  function findFirstFit(shape) {
    let s = D.normalizeShape(shape);
    for (let f = 0; f < 2; f++) {
      for (let r = 0; r < 4; r++) {
        for (let y = 0; y < GRID; y++) {
          for (let x = 0; x < GRID; x++) {
            if (canPlace(s, x, y)) return { x, y, shape: s };
          }
        }
        s = D.rotateShape(s);
      }
      s = D.flipShape(s);
    }
    return null;
  }
  function usedCells() { return state.items.reduce((sum, it) => sum + it.shape.length, 0); }

  function onCaptureSuccess(target) {
    const baseShape = D.normalizeShape(target.def.shape);
    const fit = findFirstFit(baseShape);
    const t = target.tInfo;
    vibrate([30, 35, 65]);

    if (fit) {
      const uid = state.nextUid++;
      state.items.push({ uid, id: target.itemId, x: fit.x, y: fit.y, shape: fit.shape });
      state.speech = `“揭晓啦！是【${target.def.name}】，已收进食材箱！”`;
      addLog(`捕获 ${t.name} ${target.def.ico} ${target.def.name}（${baseShape.length}格）。`);
      saveState(); updateHUD();
      mode = 'loot';
      $('stageBox').innerHTML = `
        <div class="loot-banner" style="--rc:${t.color}">
          <div class="ico">${target.def.ico}</div>
          <div class="info">
            <div class="nm">${t.name} · ${target.def.name}</div>
            <div class="ds">${baseShape.length}格 · 传送需 ${D.itemTeleCost(target.itemId)}⚡ · ${target.def.isSeasoning ? '可作调味' : '主/辅材'}</div>
          </div>
          <button class="pill-btn on" id="openBagNow">整理</button>
        </div>
        <div class="scan-hint">继续点「SCAN」寻找更多末日素材</div>
      `;
      $('openBagNow').onclick = () => openDrawer('bag');
    } else {
      holdingItem = { mode: 'new', id: target.itemId, shape: baseShape, x: 0, y: 0 };
      toast('食材箱已满！请旋转/丢弃/传送腾格');
      openDrawer('bag');
    }
  }

  // ---- Diablo 6x6 Grid ----
  function renderGrid() {
    const bg = $('gridBg');
    const layer = $('itemLayer');
    bg.innerHTML = ''; layer.innerHTML = '';
    const ignoreUid = holdingItem && holdingItem.mode === 'move' ? holdingItem.uid : null;
    const ghostSet = new Set();
    let ghostOk = false;
    if (holdingItem) {
      ghostOk = canPlace(holdingItem.shape, holdingItem.x, holdingItem.y, ignoreUid);
      for (const [dx, dy] of holdingItem.shape) ghostSet.add(`${holdingItem.x + dx},${holdingItem.y + dy}`);
    }
    $('btnConfirmPlace').style.display = holdingItem ? 'inline-flex' : 'none';
    $('btnConfirmPlace').disabled = !holdingItem || !ghostOk;

    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const cell = document.createElement('div');
        cell.className = 'g-cell';
        if (ghostSet.has(`${x},${y}`)) cell.classList.add(ghostOk ? 'ghost-ok' : 'ghost-bad');
        cell.onclick = () => {
          if (holdingItem) { holdingItem.x = x; holdingItem.y = y; renderGrid(); return; }
          const occ = occupiedMap();
          const it = occ.get(`${x},${y}`);
          selectedUid = it ? it.uid : null;
          renderGrid();
        };
        bg.appendChild(cell);
      }
    }

    const cellPct = 100 / GRID;
    for (const it of state.items) {
      if (it.uid === ignoreUid) continue;
      const def = D.ITEMS[it.id];
      const ti = D.TIERS[def.tier];
      const isSel = it.uid === selectedUid;
      let sumX = 0, sumY = 0;
      for (const [dx, dy] of it.shape) {
        const blk = document.createElement('div');
        blk.className = 'item-block' + (isSel ? ' sel' : '');
        blk.style.setProperty('--rc', ti.color);
        blk.style.left = `calc(${(it.x + dx) * cellPct}% + 1.5px)`;
        blk.style.top = `calc(${(it.y + dy) * cellPct}% + 1.5px)`;
        blk.style.width = `calc(${cellPct}% - 3px)`;
        blk.style.height = `calc(${cellPct}% - 3px)`;
        layer.appendChild(blk);
        sumX += it.x + dx + 0.5; sumY += it.y + dy + 0.5;
      }
      const ico = document.createElement('div');
      ico.className = 'item-icon-center';
      ico.textContent = def.ico;
      ico.style.left = `${(sumX / it.shape.length) * cellPct}%`;
      ico.style.top = `${(sumY / it.shape.length) * cellPct}%`;
      ico.style.transform = 'translate(-50%, -50%)';
      ico.style.fontSize = it.shape.length >= 4 ? '30px' : (it.shape.length >= 2 ? '25px' : '21px');
      layer.appendChild(ico);
    }
    renderTray();
  }

  function commitHolding() {
    if (!holdingItem) return;
    const ignoreUid = holdingItem.mode === 'move' ? holdingItem.uid : null;
    if (!canPlace(holdingItem.shape, holdingItem.x, holdingItem.y, ignoreUid)) {
      toast('当前位置重叠或越界'); return;
    }
    if (holdingItem.mode === 'new') {
      const uid = state.nextUid++;
      state.items.push({ uid, id: holdingItem.id, x: holdingItem.x, y: holdingItem.y, shape: holdingItem.shape });
      selectedUid = uid;
    } else {
      const target = state.items.find(i => i.uid === holdingItem.uid);
      if (target) { target.x = holdingItem.x; target.y = holdingItem.y; target.shape = holdingItem.shape; }
      selectedUid = holdingItem.uid;
    }
    holdingItem = null;
    saveState(); updateHUD(); renderGrid();
    toast('已确定摆放');
  }

  function miniTrayShape(cells, color) {
    const { w, h } = D.shapeBounds(cells);
    const set = new Set(cells.map(([x, y]) => `${x},${y}`));
    let html = `<div class="tray-shape" style="grid-template-columns:repeat(${w},9px);">`;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) html += set.has(`${x},${y}`) ? `<i style="background:${color}"></i>` : `<i class="e"></i>`;
    return html + '</div>';
  }

  function renderTray() {
    const box = $('trayBox');
    if (holdingItem) {
      const def = D.ITEMS[holdingItem.id], ti = D.TIERS[def.tier];
      const ok = canPlace(holdingItem.shape, holdingItem.x, holdingItem.y, holdingItem.mode === 'move' ? holdingItem.uid : null);
      box.innerHTML = `
        <div class="tray-left">
          ${miniTrayShape(holdingItem.shape, ti.color)}
          <div class="tray-info"><b>调整：${def.ico} ${def.name}</b><br/>点网格落位，绿色后点「确定」</div>
        </div>
        <div class="tray-btns">
          <button class="pill-btn ok" id="trayOk" ${ok ? '' : 'disabled'}>✓ 确定</button>
          <button class="pill-btn" id="trayCancel">取消</button>
        </div>
      `;
      $('trayOk').onclick = commitHolding;
      $('trayCancel').onclick = () => { holdingItem = null; renderGrid(); };
      return;
    }
    const sel = state.items.find(i => i.uid === selectedUid);
    if (sel) {
      const def = D.ITEMS[sel.id], ti = D.TIERS[def.tier];
      box.innerHTML = `
        <div class="tray-left">
          ${miniTrayShape(sel.shape, ti.color)}
          <div class="tray-info">
            <b>${def.ico} ${def.name}</b> · <span style="color:${ti.color}">${ti.name}</span> (${sel.shape.length}格 · 传送 ${D.itemTeleCost(sel.id)}⚡)<br/>
            ${def.desc}
          </div>
        </div>
        <div class="tray-btns"><button class="pill-btn on" id="btnMoveSel">移动</button></div>
      `;
      $('btnMoveSel').onclick = () => {
        holdingItem = { mode: 'move', uid: sel.uid, id: sel.id, shape: sel.shape.map(p => [...p]), x: sel.x, y: sel.y };
        renderGrid();
      };
      return;
    }
    box.innerHTML = `<div class="tray-info">已占 <b>${usedCells()}/36</b> 格 · 传送能源 <b>⚡${state.energy}/${MAX_ENERGY}</b><br/>点选物品可移动 / 旋转 / 翻转 / 传送 / 丢弃。</div>`;
  }

  function applyTransform(fn) {
    if (holdingItem) {
      holdingItem.shape = fn(holdingItem.shape);
      const near = findNearestValid(holdingItem.shape, holdingItem.x, holdingItem.y, holdingItem.mode === 'move' ? holdingItem.uid : null);
      if (near) { holdingItem.x = near.x; holdingItem.y = near.y; }
      renderGrid(); return;
    }
    const sel = state.items.find(i => i.uid === selectedUid);
    if (!sel) { toast('先点选一个箱内物品'); return; }
    const next = fn(sel.shape);
    if (canPlace(next, sel.x, sel.y, sel.uid)) { sel.shape = next; saveState(); renderGrid(); }
    else {
      const near = findNearestValid(next, sel.x, sel.y, sel.uid);
      holdingItem = { mode: 'move', uid: sel.uid, id: sel.id, shape: next, x: near ? near.x : sel.x, y: near ? near.y : sel.y };
      toast('已找附近空位，点「✓ 确定」完成摆放');
      renderGrid();
    }
  }

  $('btnRotate').onclick = () => applyTransform(D.rotateShape);
  $('btnFlip').onclick = () => applyTransform(D.flipShape);
  $('btnConfirmPlace').onclick = commitHolding;

  $('btnTeleSel').onclick = () => {
    const sel = state.items.find(i => i.uid === selectedUid);
    if (!sel) { toast('先点选要传送的物品'); return; }
    const cost = D.itemTeleCost(sel.id);
    if (state.energy < cost) { toast(`能源不足（需 ${cost}⚡）`); return; }
    state.energy -= cost;
    state.items = state.items.filter(i => i.uid !== sel.uid);
    state.vault[sel.id] = (state.vault[sel.id] || 0) + 1;
    addLog(`传送 ${D.ITEMS[sel.id].ico} ${D.ITEMS[sel.id].name} 至末日餐厅仓库（-${cost}⚡）。`);
    state.speech = `“【${D.ITEMS[sel.id].name}】已入库！可以去工坊做厨具或进实验室做菜了。”`;
    selectedUid = null; saveState(); updateHUD(); renderGrid();
    toast(`已传送（-${cost}⚡）`);
  };

  $('btnTeleAll').onclick = () => {
    if (!state.items.length) { toast('食材箱是空的'); return; }
    let sent = 0, spent = 0; const keep = [];
    for (const it of state.items) {
      const c = D.itemTeleCost(it.id);
      if (state.energy >= c) { state.energy -= c; spent += c; sent++; state.vault[it.id] = (state.vault[it.id] || 0) + 1; }
      else keep.push(it);
    }
    state.items = keep; selectedUid = null;
    if (sent > 0) {
      addLog(`一键传送 ${sent} 件物资入库（-${spent}⚡）。`);
      saveState(); updateHUD(); renderGrid(); toast(`已传送 ${sent} 件`);
    } else toast('当前能源不足');
  };

  $('btnDropSel').onclick = () => {
    const sel = state.items.find(i => i.uid === selectedUid);
    if (!sel) { toast('先点选要丢弃的物品'); return; }
    state.items = state.items.filter(i => i.uid !== sel.uid);
    selectedUid = null; saveState(); updateHUD(); renderGrid();
  };

  $('btnClearAll').onclick = () => {
    if (!state.items.length || !confirm('确认清空食材箱？')) return;
    state.items = []; selectedUid = null; holdingItem = null;
    saveState(); updateHUD(); renderGrid(); toast('已清空');
  };

  // ---- Workshop (Utensils + Warehouse) ----
  function renderWorkshop() {
    const w = $('warehouseList');
    const entries = Object.entries(state.vault).filter(([, c]) => c > 0);
    w.innerHTML = entries.length
      ? entries.map(([k, c]) => `<span class="pill-btn">${D.ITEMS[k].ico} ${D.ITEMS[k].name} ×${c}</span>`).join('')
      : `<span style="color:var(--muted);font-size:11px;">仓库空空，先传送物资过来。</span>`;

    const ul = $('utensilList'); ul.innerHTML = '';
    D.UTENSILS.forEach(u => {
      const owned = state.unlockedUtensils.includes(u.id);
      const can = !owned && Object.entries(u.cost).every(([k, n]) => (state.vault[k] || 0) >= n);
      const costTxt = Object.entries(u.cost).map(([k, n]) => {
        const have = state.vault[k] || 0;
        return `<span style="color:${have>=n?'#9ef0aa':'#ff9da8'}">${D.ITEMS[k].ico}${D.ITEMS[k].name} ${have}/${n}</span>`;
      }).join(' · ');
      const row = document.createElement('div');
      row.className = `card-row ${owned ? 'done' : ''}`;
      row.innerHTML = `
        <div class="rec-ico">${u.ico}</div>
        <div class="rec-info">
          <div class="rec-title">${u.name}</div>
          <div class="rec-desc">${u.desc}</div>
          <div class="rec-cost">${owned ? '已装备在烹饪实验室' : costTxt}</div>
        </div>
        <button class="craft-btn ${owned ? 'built' : ''}" ${(!can || owned) ? 'disabled' : ''}>${owned ? '已拥有' : '打造'}</button>
      `;
      if (!owned && can) {
        row.querySelector('button').onclick = () => {
          Object.entries(u.cost).forEach(([k, n]) => { state.vault[k] -= n; });
          state.unlockedUtensils.push(u.id);
          addLog(`打造厨具：${u.ico} ${u.name}。`);
          saveState(); renderWorkshop(); toast(`已打造 ${u.name}！`);
        };
      }
      ul.appendChild(row);
    });
  }

  // ---- Cooking Lab ----
  function getUnlockedMethods() {
    const out = [];
    for (const u of D.UTENSILS) {
      if (!state.unlockedUtensils.includes(u.id)) continue;
      for (const m of u.methods) out.push({ key: `${u.id}:${m.id}`, utensil: u, method: m });
    }
    return out;
  }

  function findMethodByKey(key) {
    return getUnlockedMethods().find(x => x.key === key) || getUnlockedMethods()[0];
  }

  function charStateLabel(charVal, limit) {
    if (charVal >= limit) return '完全烧焦';
    const r = charVal / limit;
    if (r < 0.15) return '生鲜';
    if (r < 0.42) return '微熟';
    if (r < 0.68) return '香熟';
    if (r < 0.86) return '微焦';
    return '焦黑';
  }

  let heatTimer = null;

  function renderLab() {
    const root = $('labRoot');
    if (lab.phase === 'setup') {
      const lv = D.stepsToLevel(lab.totalSteps);
      root.innerHTML = `
        <div class="lab-box">
          <div class="sub-head" style="margin-top:0;">第一步：设定烹饪总步骤 (Steps)</div>
          <div style="font-size:12px;color:var(--muted);">步骤越多，成菜所需的「再现厨艺等级」越高：1~3步=Lv.1，4~5步=Lv.2，6~7步=Lv.3，8步=Lv.4。</div>
          <div style="display:flex;align-items:center;gap:10px;margin:12px 0;">
            <input type="range" id="stepsRange" min="1" max="8" value="${lab.totalSteps}" style="flex:1;" />
            <b style="font-size:15px;color:var(--amber);">${lab.totalSteps} 步 (Lv.${lv})</b>
          </div>
          <button class="heat-btn" id="btnStartLab">进入烹饪实验室 · Step 1/${lab.totalSteps}</button>
        </div>
      `;
      $('stepsRange').oninput = e => {
        lab.totalSteps = Number(e.target.value);
        renderLab();
      };
      $('btnStartLab').onclick = () => {
        lab.phase = 'step';
        lab.currentStep = 1;
        lab.products = [];
        lab.allMaterialsUsed = [];
        lab.utensilsUsed = new Set();
        resetStepDraft();
        renderLab();
      };
      return;
    }

    if (lab.phase === 'step') {
      renderLabStep(root);
      return;
    }

    if (lab.phase === 'plate') {
      renderLabPlating(root);
      return;
    }

    if (lab.phase === 'result') {
      renderLabResult(root);
    }
  }

  function resetStepDraft() {
    const methods = getUnlockedMethods();
    lab.stepDraft = {
      main: null,
      aux: [],
      seasonings: [],
      methodKey: methods[0].key,
      cooked: false,
      charVal: 0,
      targetChar: 260,
      endAction: 'rest'
    };
  }

  function getAvailableWarehousePool() {
    return Object.entries(state.vault).filter(([, c]) => c > 0).map(([id, count]) => ({ id, count, def: D.ITEMS[id] }));
  }

  function resolveMaterialInfo(ref) {
    if (ref.source === 'vault') {
      const def = D.ITEMS[ref.id];
      return { baseId: ref.id, name: def.name, ico: def.ico, char: 0, charLimit: def.charLimit, pollution: def.pollution, widen: 0, isLiquid: !!def.isLiquid, isSeasoning: !!def.isSeasoning };
    }
    const p = lab.products.find(x => x.uid === ref.uid);
    return p ? { ...p } : null;
  }

  function renderLabStep(root) {
    const d = lab.stepDraft;
    const pool = getAvailableWarehousePool();
    const prevProds = lab.products;
    const methods = getUnlockedMethods();
    const activeM = findMethodByKey(d.methodKey);
    const mainInfo = d.main ? resolveMaterialInfo(d.main) : null;
    const effLimit = mainInfo ? Math.round(mainInfo.charLimit * (activeM.method.limitMult || 1)) : 500;

    const isSelectedMain = (src, id, uid) => d.main && d.main.source === src && d.main.id === id && (src === 'vault' || d.main.uid === uid);
    const hasAux = (src, id, uid) => d.aux.some(a => a.source === src && a.id === id && (src === 'vault' || a.uid === uid));
    const hasSeas = (src, id, uid) => d.seasonings.some(s => s.source === src && s.id === id && (src === 'vault' || s.uid === uid));

    root.innerHTML = `
      <div class="lab-box">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <b style="color:var(--amber);font-size:13px;">Step ${lab.currentStep} / ${lab.totalSteps}</b>
          <button class="pill-btn" id="btnAbortLab">重新设定</button>
        </div>

        <div class="sub-head">1. 主材料（必选 1 项 · 可导入前步产物）</div>
        <div class="chip-pool" id="poolMain">
          ${prevProds.map(p => `<button class="mat-chip prev ${isSelectedMain('prod',p.baseId,p.uid)?'sel':''}" data-src="prod" data-id="${p.baseId}" data-uid="${p.uid}">[产物] ${p.ico}${p.name}</button>`).join('')}
          ${pool.map(x => `<button class="mat-chip ${isSelectedMain('vault',x.id)?'sel':''}" data-src="vault" data-id="${x.id}">${x.def.ico}${x.def.name}×${x.count}</button>`).join('')}
        </div>

        <div class="sub-head">2. 辅助材料（最多 6 种 · 已选 ${d.aux.length}/6）</div>
        <div class="chip-pool" id="poolAux">
          ${prevProds.map(p => `<button class="mat-chip prev ${hasAux('prod',p.baseId,p.uid)?'aux-sel':''}" data-src="prod" data-id="${p.baseId}" data-uid="${p.uid}">[产物] ${p.ico}${p.name}</button>`).join('')}
          ${pool.map(x => `<button class="mat-chip ${hasAux('vault',x.id)?'aux-sel':''}" data-src="vault" data-id="${x.id}">${x.def.ico}${x.def.name}</button>`).join('')}
        </div>
        ${d.aux.length ? `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;">${d.aux.map((a, idx) => {
          const inf = resolveMaterialInfo(a);
          return `<button class="pill-btn" data-toggle-aux="${idx}">${inf.ico}${inf.name}：${a.mode==='with'?'同手法':'烹饪后加'}</button>`;
        }).join('')}</div>` : ''}

        <div class="sub-head">3. 调味材料（无限种 · 仅限液体/粉粒素材）</div>
        <div class="chip-pool" id="poolSeas">
          ${prevProds.filter(p => p.isSeasoning || p.isLiquid).map(p => `<button class="mat-chip prev ${hasSeas('prod',p.baseId,p.uid)?'seas-sel':''}" data-src="prod" data-id="${p.baseId}" data-uid="${p.uid}">[产物] ${p.ico}${p.name}</button>`).join('')}
          ${pool.filter(x => x.def.isSeasoning).map(x => `<button class="mat-chip ${hasSeas('vault',x.id)?'seas-sel':''}" data-src="vault" data-id="${x.id}">${x.def.ico}${x.def.name}</button>`).join('')}
        </div>
        ${d.seasonings.length ? `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;">${d.seasonings.map((s, idx) => {
          const inf = resolveMaterialInfo(s);
          return `<button class="pill-btn" data-toggle-seas="${idx}">${inf.ico}${inf.name}：${s.mode==='with'?'同手法':'烹饪后加'}</button>`;
        }).join('')}</div>` : ''}
      </div>

      <div class="lab-box">
        <div class="sub-head" style="margin-top:0;">4. 选择厨具烹饪手法</div>
        <div class="chip-pool" id="poolMethods">
          ${methods.map(m => `<button class="mat-chip ${d.methodKey===m.key?'sel':''}" data-mkey="${m.key}">${m.utensil.ico} ${m.method.name}</button>`).join('')}
        </div>

        <div id="cookOpZone" style="margin-top:8px;"></div>
      </div>

      <div class="lab-box">
        <div class="sub-head" style="margin-top:0;">5. 本步收尾行动</div>
        <div class="chip-pool" id="poolEnd">
          ${D.END_ACTIONS.map(a => `<button class="mat-chip ${d.endAction===a.id?'sel':''}" data-ea="${a.id}">${a.name}</button>`).join('')}
        </div>
        <button class="pill-btn ok" id="btnFinishStep" style="width:100%;justify-content:center;padding:10px;margin-top:10px;" ${(!d.main || !d.cooked)?'disabled':''}>
          ${lab.currentStep < lab.totalSteps ? `完成本步 → 进入 Step ${lab.currentStep + 1}` : '完成最后一步 → 进入自由摆盘'}
        </button>
      </div>
    `;

    $('btnAbortLab').onclick = () => { clearInterval(heatTimer); lab = resetLabState(); renderLab(); };

    // Bind main
    root.querySelectorAll('#poolMain .mat-chip').forEach(b => {
      b.onclick = () => {
        if (d.cooked) { toast('已开始烹饪本步主材，如需更换请重新设定'); return; }
        d.main = { source: b.dataset.src, id: b.dataset.id, uid: b.dataset.uid ? Number(b.dataset.uid) : undefined };
        d.charVal = resolveMaterialInfo(d.main).char;
        renderLab();
      };
    });
    // Bind aux
    root.querySelectorAll('#poolAux .mat-chip').forEach(b => {
      b.onclick = () => {
        const src = b.dataset.src, id = b.dataset.id, uid = b.dataset.uid ? Number(b.dataset.uid) : undefined;
        const idx = d.aux.findIndex(a => a.source === src && a.id === id && (src === 'vault' || a.uid === uid));
        if (idx >= 0) d.aux.splice(idx, 1);
        else if (d.aux.length < 6) d.aux.push({ source: src, id, uid, mode: 'with' });
        else toast('辅助材料最多 6 种');
        renderLab();
      };
    });
    root.querySelectorAll('[data-toggle-aux]').forEach(b => {
      b.onclick = () => { const it = d.aux[Number(b.dataset.toggleAux)]; it.mode = it.mode === 'with' ? 'after' : 'with'; renderLab(); };
    });
    // Bind seasonings
    root.querySelectorAll('#poolSeas .mat-chip').forEach(b => {
      b.onclick = () => {
        const src = b.dataset.src, id = b.dataset.id, uid = b.dataset.uid ? Number(b.dataset.uid) : undefined;
        const idx = d.seasonings.findIndex(s => s.source === src && s.id === id && (src === 'vault' || s.uid === uid));
        if (idx >= 0) d.seasonings.splice(idx, 1);
        else d.seasonings.push({ source: src, id, uid, mode: 'with' });
        renderLab();
      };
    });
    root.querySelectorAll('[data-toggle-seas]').forEach(b => {
      b.onclick = () => { const it = d.seasonings[Number(b.dataset.toggleSeas)]; it.mode = it.mode === 'with' ? 'after' : 'with'; renderLab(); };
    });
    // Bind methods
    root.querySelectorAll('#poolMethods .mat-chip').forEach(b => {
      b.onclick = () => {
        if (d.cooked) { toast('本步已完成加热/处理'); return; }
        d.methodKey = b.dataset.mkey; renderLab();
      };
    });
    // Bind end actions
    root.querySelectorAll('#poolEnd .mat-chip').forEach(b => {
      b.onclick = () => { d.endAction = b.dataset.ea; renderLab(); };
    });

    // Render cooking operation zone
    const oz = $('cookOpZone');
    if (!d.main) {
      oz.innerHTML = `<div style="font-size:11px;color:var(--muted);">先选择 1 个主材料再操作厨具。</div>`;
    } else if (activeM.method.kind === 'manual_heat') {
      const pct = Math.min(100, Math.round((d.charVal / effLimit) * 100));
      const lbl = charStateLabel(d.charVal, effLimit);
      oz.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:11px;">
          <span>${activeM.method.name} (${activeM.method.rate}焦/秒)</span>
          <b id="charReadout" style="color:var(--amber);">${Math.round(d.charVal)} / ${effLimit} (${lbl})</b>
        </div>
        <div class="heat-meter"><div class="heat-fill" id="heatFill" style="width:${pct}%"></div></div>
        <button class="heat-btn" id="btnHoldHeat">🔥 按住持续加热（松手即停）</button>
      `;
      const btn = $('btnHoldHeat');
      const startHeat = e => {
        e.preventDefault();
        if (heatTimer) return;
        d.cooked = true;
        const stepMs = 50;
        const delta = activeM.method.rate * (stepMs / 1000);
        heatTimer = setInterval(() => {
          d.charVal = Math.min(effLimit + 80, d.charVal + delta);
          const p = Math.min(100, Math.round((d.charVal / effLimit) * 100));
          const hf = $('heatFill'), cr = $('charReadout');
          if (hf) hf.style.width = p + '%';
          if (cr) cr.textContent = `${Math.round(d.charVal)} / ${effLimit} (${charStateLabel(d.charVal, effLimit)})`;
          const fBtn = $('btnFinishStep');
          if (fBtn) fBtn.disabled = false;
        }, stepMs);
      };
      const stopHeat = () => {
        if (heatTimer) { clearInterval(heatTimer); heatTimer = null; }
      };
      btn.addEventListener('pointerdown', startHeat);
      window.addEventListener('pointerup', stopHeat, { once: true });
      btn.addEventListener('pointercancel', stopHeat);
    } else if (activeM.method.kind === 'target_heat') {
      oz.innerHTML = `
        <div style="font-size:11px;color:var(--cyan);">温控烘烤机：精确设定目标焦度并自动停火</div>
        <div style="display:flex;align-items:center;gap:8px;margin:6px 0;">
          <input type="range" id="targetCharRange" min="0" max="${effLimit}" value="${Math.min(effLimit, d.targetChar)}" style="flex:1;" />
          <b id="targetCharTxt">${Math.min(effLimit, d.targetChar)} 焦</b>
        </div>
        <button class="heat-btn" id="btnAutoBake">${d.cooked ? '✓ 已精准烘烤完成' : '♨️ 启动精准烘烤'}</button>
      `;
      $('targetCharRange').oninput = e => {
        d.targetChar = Number(e.target.value);
        $('targetCharTxt').textContent = `${d.targetChar} 焦`;
      };
      $('btnAutoBake').onclick = () => {
        d.charVal = d.targetChar;
        d.cooked = true;
        renderLab();
      };
    } else {
      oz.innerHTML = `
        <button class="heat-btn" id="btnInstantOp">${activeM.utensil.ico} ${d.cooked ? '✓ 已完成处理' : `执行「${activeM.method.name}」`}</button>
      `;
      $('btnInstantOp').onclick = () => {
        d.charVal = Math.max(0, d.charVal + (activeM.method.charDelta || 0));
        d.cooked = true;
        renderLab();
      };
    }

    $('btnFinishStep').onclick = finalizeCurrentStep;
  }

  function consumeMaterialRef(ref) {
    if (ref.source === 'vault') {
      if ((state.vault[ref.id] || 0) > 0) {
        state.vault[ref.id]--;
        lab.allMaterialsUsed.push(ref.id);
      }
    } else {
      lab.products = lab.products.filter(p => p.uid !== ref.uid);
    }
  }

  function finalizeCurrentStep() {
    const d = lab.stepDraft;
    const activeM = findMethodByKey(d.methodKey);
    const ea = D.END_ACTIONS.find(a => a.id === d.endAction);
    const mainInfo = resolveMaterialInfo(d.main);
    if (!mainInfo) return;

    lab.utensilsUsed.add(activeM.utensil.name);

    // Consume main, aux, seasonings
    consumeMaterialRef(d.main);
    const auxInfos = d.aux.map(a => { const inf = resolveMaterialInfo(a); consumeMaterialRef(a); return { inf, mode: a.mode }; });
    const seasInfos = d.seasonings.map(s => { const inf = resolveMaterialInfo(s); consumeMaterialRef(s); return { inf, mode: s.mode }; });

    let finalChar = Math.max(0, d.charVal + (ea.charDelta || 0));
    let finalLimit = Math.round(mainInfo.charLimit * (activeM.method.limitMult || 1));
    let finalPoll = mainInfo.pollution * (activeM.method.pollMult || 1) + (activeM.method.pollAdd || 0);
    let finalWiden = (mainInfo.widen || 0) + (activeM.method.widen || 0) + (ea.widen || 0);

    for (const { inf, mode: m } of [...auxInfos, ...seasInfos]) {
      if (!inf) continue;
      finalPoll += inf.pollution * (m === 'with' ? 0.65 : 0.85);
      if (inf.baseId === 'black_garlic') finalPoll *= 0.88;
    }
    finalPoll *= (ea.pollMult || 1);

    let isLiquid = mainInfo.isLiquid || !!activeM.method.setsLiquid || auxInfos.some(x => x.inf && x.inf.isLiquid) || seasInfos.some(x => x.inf && x.inf.isLiquid);
    if (ea.clearLiquid || activeM.method.setsLiquid === false) {
      if (ea.clearLiquid) isLiquid = false;
    }

    const charLabel = charStateLabel(finalChar, finalLimit);
    const isSeasoning = mainInfo.isSeasoning || !!activeM.method.makesSeasoning;
    const prod = {
      uid: Date.now() + Math.floor(Math.random() * 10000),
      baseId: mainInfo.baseId,
      ico: mainInfo.ico,
      name: `${charLabel}的${mainInfo.name}(${ea.name})`,
      char: Math.round(finalChar),
      charLimit: finalLimit,
      pollution: Math.round(finalPoll),
      widen: finalWiden,
      isLiquid,
      isSeasoning
    };
    lab.products.push(prod);
    saveState();

    if (lab.currentStep < lab.totalSteps) {
      lab.currentStep++;
      resetStepDraft();
      renderLab();
    } else {
      lab.phase = 'plate';
      initPlatingDefaults();
      renderLab();
    }
  }

  function initPlatingDefaults() {
    const availVessels = Object.keys(state.vault).filter(k => state.vault[k] > 0);
    lab.vesselId = availVessels.find(k => D.ITEMS[k].holdsLiquid) || availVessels[0] || 'cracked_bowl';
    lab.layers = lab.products.map((p, i) => ({
      lid: i + 1,
      prodUid: p.uid,
      ico: p.ico,
      name: p.name,
      x: 135 + ((i % 3) - 1) * 26,
      y: 135 + (Math.floor(i / 3) - 0.5) * 24,
      scale: 1
    }));
    lab.activeLayerId = lab.layers.length ? lab.layers[lab.layers.length - 1].lid : null;
  }

  function renderLabPlating(root) {
    const vesselDef = D.ITEMS[lab.vesselId];
    const hasLiquidProd = lab.products.some(p => p.isLiquid);
    const vesselChoices = Object.keys(D.ITEMS).filter(k => (state.vault[k] || 0) > 0 || k === lab.vesselId);

    root.innerHTML = `
      <div class="lab-box">
        <div class="sub-head" style="margin-top:0;">自由摆盘（像 PS 一样拖拽、叠放图层）</div>
        <div style="font-size:11px;color:var(--muted);">选择任意仓库物件作器皿：</div>
        <div class="chip-pool" id="vesselPool">
          ${vesselChoices.slice(0, 10).map(k => `<button class="mat-chip ${lab.vesselId===k?'sel':''}" data-vid="${k}">${D.ITEMS[k].ico}${D.ITEMS[k].name}${D.ITEMS[k].holdsLiquid?'(盛液)':'(渗干)'}</button>`).join('')}
        </div>
        ${(hasLiquidProd && !vesselDef.holdsLiquid) ? `<div style="font-size:11px;color:var(--amber);margin-top:5px;">⚠️ 「${vesselDef.name}」无法保留液体，出菜将自动转为无液体菜肴。</div>` : ''}

        <div class="plate-canvas" id="plateCanvas">
          <div class="vessel-ring ${vesselDef.holdsLiquid ? '' : 'square'}">
            <div class="vessel-bg-ico">${vesselDef.ico}</div>
          </div>
          ${lab.layers.map((ly, idx) => `
            <div class="plate-layer ${ly.lid===lab.activeLayerId?'active':''}" data-lid="${ly.lid}" style="left:${ly.x}px;top:${ly.y}px;z-index:${idx+2};">
              <div class="p-ico" style="font-size:${Math.round(36 * ly.scale)}px;">${ly.ico}</div>
              <div class="p-tag">${ly.name}</div>
            </div>
          `).join('')}
        </div>

        <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center;margin-top:4px;">
          <button class="pill-btn" id="lyUp">↑ 上移一层</button>
          <button class="pill-btn" id="lyDown">↓ 下移一层</button>
          <button class="pill-btn" id="lyScale">🔍 缩放</button>
          <button class="pill-btn danger" id="lyDel">移除</button>
        </div>

        <div style="margin-top:8px;display:flex;gap:6px;">
          <input class="lab-input" id="dishNameInput" placeholder="为这道末日料理命名…" value="${lab.dishName}" />
          <button class="craft-btn" id="btnServeDish">🍽️ 出菜</button>
        </div>
      </div>
    `;

    root.querySelectorAll('#vesselPool .mat-chip').forEach(b => {
      b.onclick = () => { lab.vesselId = b.dataset.vid; renderLab(); };
    });

    // Pointer drag for layers inside plateCanvas
    const canvas = $('plateCanvas');
    let dragTarget = null;
    root.querySelectorAll('.plate-layer').forEach(el => {
      el.onpointerdown = e => {
        e.preventDefault();
        const lid = Number(el.dataset.lid);
        lab.activeLayerId = lid;
        dragTarget = { lid, el };
        root.querySelectorAll('.plate-layer').forEach(x => x.classList.toggle('active', Number(x.dataset.lid) === lid));
      };
    });
    canvas.onpointermove = e => {
      if (!dragTarget) return;
      const rect = canvas.getBoundingClientRect();
      const nx = Math.max(28, Math.min(242, e.clientX - rect.left));
      const ny = Math.max(28, Math.min(242, e.clientY - rect.top));
      const ly = lab.layers.find(l => l.lid === dragTarget.lid);
      if (ly) {
        ly.x = Math.round(nx); ly.y = Math.round(ny);
        dragTarget.el.style.left = ly.x + 'px';
        dragTarget.el.style.top = ly.y + 'px';
      }
    };
    window.addEventListener('pointerup', () => { dragTarget = null; }, { once: false });

    $('lyUp').onclick = () => {
      const i = lab.layers.findIndex(l => l.lid === lab.activeLayerId);
      if (i >= 0 && i < lab.layers.length - 1) { [lab.layers[i], lab.layers[i+1]] = [lab.layers[i+1], lab.layers[i]]; renderLab(); }
    };
    $('lyDown').onclick = () => {
      const i = lab.layers.findIndex(l => l.lid === lab.activeLayerId);
      if (i > 0) { [lab.layers[i], lab.layers[i-1]] = [lab.layers[i-1], lab.layers[i]]; renderLab(); }
    };
    $('lyScale').onclick = () => {
      const ly = lab.layers.find(l => l.lid === lab.activeLayerId);
      if (ly) { ly.scale = ly.scale >= 1.3 ? 0.8 : Number((ly.scale + 0.25).toFixed(2)); renderLab(); }
    };
    $('lyDel').onclick = () => {
      if (lab.layers.length <= 1) { toast('至少保留 1 个摆盘物'); return; }
      lab.layers = lab.layers.filter(l => l.lid !== lab.activeLayerId);
      lab.activeLayerId = lab.layers[lab.layers.length - 1].lid;
      renderLab();
    };
    $('dishNameInput').oninput = e => { lab.dishName = e.target.value; };

    $('btnServeDish').onclick = () => {
      const name = ($('dishNameInput').value || '').trim() || `末日第${state.dishes.length + 1}号特餐`;
      const vDef = D.ITEMS[lab.vesselId];
      const finalIsLiquid = vDef.holdsLiquid && lab.products.some(p => p.isLiquid);
      const evalRes = D.evaluateDish(lab.products);
      const reqLevel = D.stepsToLevel(lab.totalSteps);

      // Count materials
      const counts = {};
      for (const id of lab.allMaterialsUsed) counts[id] = (counts[id] || 0) + 1;

      const dish = {
        id: Date.now(),
        name,
        steps: lab.totalSteps,
        reqLevel,
        utensils: Array.from(lab.utensilsUsed),
        materials: counts,
        vessel: vDef.name,
        isLiquid: finalIsLiquid,
        edibleStars: evalRes.edibleStars,
        darkStars: evalRes.darkStars
      };
      state.dishes.unshift(dish);
      addLog(`出菜「${name}」：可食 ${'★'.repeat(dish.edibleStars)||'0'} · 暗黑 ${'★'.repeat(dish.darkStars)||'0'}`);
      state.speech = dish.edibleStars >= 3 ? `“哇！这道【${name}】居然真的能吃！”` : `“这股废土味道……【${name}】绝对是暗黑名菜了！”`;
      lab.lastResult = dish;
      lab.phase = 'result';
      saveState(); updateHUD(); renderLab();
    };
  }

  function renderLabResult(root) {
    const r = lab.lastResult;
    const matTxt = Object.entries(r.materials).map(([k, n]) => `${D.ITEMS[k].ico}${D.ITEMS[k].name}×${n}`).join('、');
    root.innerHTML = `
      <div class="lab-box">
        <div class="sub-head" style="margin-top:0;">🍽️ 出菜鉴定报告：${r.name}</div>
        <div style="font-size:12px;line-height:1.6;">
          <div><b>🍽️ 可食星级：</b><span style="color:var(--green);">${'★'.repeat(r.edibleStars)}${'☆'.repeat(5-r.edibleStars)} (${r.edibleStars}/5)</span></div>
          <div><b>☠️ 暗黑星级：</b><span style="color:var(--violet);">${'★'.repeat(r.darkStars)}${'☆'.repeat(5-r.darkStars)} (${r.darkStars}/5)</span></div>
          <div><b>📋 再现需求：</b>厨艺 Lv.${r.reqLevel} (${r.steps} Steps)</div>
          <div><b>🍳 所需器材：</b>${r.utensils.join('、') || '徒手'}</div>
          <div><b>🥣 器皿与形态：</b>${r.vessel}（${r.isLiquid ? '含液体汤菜' : '无液体干菜'}）</div>
          <div><b>📦 消耗素材：</b>${matTxt}</div>
        </div>
        <button class="heat-btn" id="btnNewCook" style="margin-top:10px;">再做一道新料理</button>
      </div>
    `;
    $('btnNewCook').onclick = () => { lab = resetLabState(); renderLab(); };
  }

  // ---- Compendium & Logs ----
  function renderCompendium() {
    const dl = $('dishBook');
    dl.innerHTML = state.dishes.length
      ? state.dishes.map(d => `
          <div class="card-row">
            <div class="rec-ico">🍽️</div>
            <div class="rec-info">
              <div class="rec-title">${d.name} <span style="color:var(--muted);font-weight:500;">(Lv.${d.reqLevel} · ${d.isLiquid?'含液':'无液'})</span></div>
              <div class="rec-desc">可食 ${'★'.repeat(d.edibleStars)}${'☆'.repeat(5-d.edibleStars)} · 暗黑 ${'★'.repeat(d.darkStars)}${'☆'.repeat(5-d.darkStars)} · ${d.vessel}</div>
              <div class="rec-cost">${Object.entries(d.materials).map(([k,n])=>`${D.ITEMS[k].name}×${n}`).join(' ')}</div>
            </div>
          </div>
        `).join('')
      : `<div style="font-size:11px;color:var(--muted);">尚未出菜，去「烹饪实验室」研发第一道菜吧。</div>`;
    $('logList').innerHTML = state.logs.map(l => `<div class="log-item">${l}</div>`).join('');
  }

  function updateHUD() {
    $('lvPill').textContent = `厨具 ${state.unlockedUtensils.length}/${D.UTENSILS.length}`;
    $('bagBadge').textContent = `${usedCells()}/36`;
    $('energyTop').textContent = `⚡ ${state.energy}/${MAX_ENERGY}`;
    $('speech').textContent = state.speech;
  }

  setInterval(() => {
    if (state.energy >= MAX_ENERGY) { $('energyTimer').textContent = '⚡ 能源已满'; return; }
    state.regenLeft = (state.regenLeft || REGEN_SEC) - 1;
    if (state.regenLeft <= 0) {
      const gain = state.unlockedUtensils.includes('oven') ? 2 : 1;
      state.energy = Math.min(MAX_ENERGY, state.energy + gain);
      state.regenLeft = REGEN_SEC;
      saveState(); updateHUD();
    }
    $('energyTimer').textContent = `⚡ +1 (${state.regenLeft}s)`;
  }, 1000);

  function openDrawer(tab = 'bag') { $('drawer').classList.add('open'); switchTab(tab); }
  function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $('tabBag').style.display = tab === 'bag' ? 'block' : 'none';
    $('tabShop').style.display = tab === 'shop' ? 'block' : 'none';
    $('tabLab').style.display = tab === 'lab' ? 'block' : 'none';
    $('tabBook').style.display = tab === 'book' ? 'block' : 'none';
    if (tab === 'bag') renderGrid();
    if (tab === 'shop') renderWorkshop();
    if (tab === 'lab') renderLab();
    if (tab === 'book') renderCompendium();
  }

  $('btnScan').onclick = runScan;
  $('btnBag').onclick = () => openDrawer('bag');
  $('btnShop').onclick = () => openDrawer('shop');
  $('btnLab').onclick = () => openDrawer('lab');
  $('btnBook').onclick = () => openDrawer('book');
  $('closeDrawer').onclick = () => $('drawer').classList.remove('open');
  $('drawer').onclick = e => { if (e.target === $('drawer')) $('drawer').classList.remove('open'); };
  document.querySelectorAll('.tab-btn').forEach(b => { b.onclick = () => switchTab(b.dataset.tab); });

  $('btnDemoSupply').onclick = () => {
    const gift = { rust_plate: 2, pot_bottom: 1, char_wood: 2, cracked_bowl: 2, old_battery: 2, scrap_wire: 2, broken_glass: 1, old_cloth: 1, waste_oil: 2, mutant_wagyu: 1, pure_wagyu: 1, deer_mushroom: 1, rad_fish: 1 };
    for (const [k, n] of Object.entries(gift)) state.vault[k] = (state.vault[k] || 0) + n;
    saveState(); renderWorkshop(); toast('已补充试玩素材到餐厅仓库！');
  };
  $('btnReset').onclick = () => {
    if (!confirm('确认重置全部存档？')) return;
    state = defaultState(); selectedUid = null; holdingItem = null; lab = resetLabState();
    saveState(); updateHUD(); renderGrid(); renderWorkshop(); renderCompendium(); toast('已重置存档');
  };

  initSimStrip();
  updateHUD();
})();
