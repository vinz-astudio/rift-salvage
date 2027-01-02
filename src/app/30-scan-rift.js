  // ---- Mathematical SCAN -> Silhouette 3-Pick-1 (with Explore Level & Merchant Override) ----
  function pickTierFromExplore(lvDef, r100) {
    let end = 0;
    for (let i = 0; i < lvDef.probs.length; i++) {
      end += lvDef.probs[i];
      if (r100 < end) return i;
    }
    return 0;
  }
  const itemsByTier = D.TIERS.map(({ id }) =>
    Object.keys(D.ITEMS).filter(k => D.ITEMS[k].tier === id));
  function pickItemFromCat(cat, wantTier, seed, picked = new Set()) {
    const pool = foodPool(wantTier, [cat], picked);   // open foods only; the same kind a tier down when none is left
    return pool[seed % pool.length];
  }
  // Only the highest unlocked tier gains weight. Keep the table in data.js immutable.
  const holeOdds = D.EXPLORE_LEVELS.map(level=>level.probs);
  function materialTier(tier, level, charged, roll) {
    const floor = charged ? 3 : level === 5 ? 2 : level >= 3 ? 1 : 0;
    const ceiling = level === 1 ? 4 : 5;
    return Math.max(floor, Math.min(ceiling, tier + (roll < .18 ? -1 : roll > .94 ? 1 : 0)));
  }
  function encounter(level, roll) {
    return roll >= .45 && roll < .45 + D.getExploreLevelDef(level).attack ? 'ambush' : 'item';
  }

  // A chest is seen before it is chosen: a golden rift of its own. Whether one is there is settled once a trip, so scanning again does not bring one.
  function chestAhead() {
    state.chestAhead ??= (state.chestMisses || 0) >= D.PORTALS.sure || Math.random() < D.PORTALS.chest;
    return state.chestAhead;
  }
  function tripDone() {
    state.chestMisses = state.chestAhead ? 0 : Math.min(D.PORTALS.sure, (state.chestMisses || 0) + 1);
    state.chestAhead = null;
  }

  function scanOdds(level, feat) {
    const probs = holeOdds[level-1].slice();
    const top = probs.findLastIndex(p => p > 0);
    const bonus = feat?.bonus ?? (feat ? Math.min(100, Math.round((feat.T + feat.D) / 2)) : 0);
    const extra = probs[top] * bonus / 100;
    probs[probs.indexOf(Math.max(...probs))] -= extra;
    probs[top] += extra;
    return { probs, top, bonus };
  }

  let preview = null;
  function readSignal() {
    const live = camActive && $('camVideo').readyState >= 2;
    try {
      const feat = D.analyzeFrameData(grabSampleRgba(), 0);
      return { feat, live };
    } catch {
      return { feat: D.analyzeFrameData(new Uint8ClampedArray(4096), 0), live: false };
    }
  }

  const sceneIcons = { meat: '🍖', sea: '🐟', plant: '🍄', season: '🧂', junk: '⚙️' };
  // Keep the last published reading until a challenger has a clear, sustained lead.
  function stableSignal(previous, sample) {
    const { feat, live } = sample;
    const last = previous?.live === live ? previous : null;
    const scores = D.chooseCategoriesFromMath(feat);
    const rank = key => scores[key] + (last?.cats[0] === key ? 9 : last?.cats[1] === key ? 5 : 0);
    const cats = Object.keys(scores).sort((a,b) => rank(b) - rank(a)).slice(0,2);
    const raw = live ? (feat.T + feat.D) / 2 : 0;
    const bonus = last && Math.abs(raw - last.bonus) < 4 ? last.bonus : Math.round(raw / 5) * 5;
    const next = { feat, live, cats, bonus };
    if (!last) return next;
    const key = cats.join('/');
    const count = key === last.pending ? last.count + 1 : 1;
    const same = key === last.cats.join('/');
    // Average the last three samples separately so exposure noise cannot block a category change.
    const recent = [...(last.recent || []), raw].slice(-3);
    const mean = recent.reduce((n,v) => n+v, 0) / recent.length;
    const settled = recent.length === 3 && Math.abs(mean - last.bonus) >= 4 &&
      recent.every(v => Math.sign(v-last.bonus) === Math.sign(mean-last.bonus));
    return { ...next, cats: same || count >= 3 ? cats : last.cats,
      pending: key, count, recent, bonus: settled ? Math.round(mean / 5) * 5 : last.bonus };
  }

  function sceneCategory(signal, roll) {
    const [main, other] = signal.cats;
    if (roll < .55) return main;
    if (roll < .80) return other;
    const rest = Object.keys(sceneIcons).filter(k => k !== main && k !== other);
    return rest[Math.min(2, Math.floor((roll - .80) * 15))];
  }

  function previewMarkup(signal, level) {
    const {live,bonus}=signal;
    const odds = lv => {
      const { probs, top } = scanOdds(lv, signal);
      return `<div><small>Lv.${lv}</small><b style="color:${D.TIERS[top].color}">${D.rarity(top)} ${Number(probs[top].toFixed(4))}%</b></div>`;
    };
    const label = state.arResonance>=5 ? _t('共鸣 · IV 级以上 100%') : live ? _t('最高档 · 加成 +')+bonus+'%' : _t('最高档 · 模拟');
    return '<small>'+D.rarityText(label)+'</small><div class="signal-odds">'+(level===3?[3,4,5]:[level]).map(odds).join('')+'</div>';
  }

  // The first catch of a new player goes into the first dish (guide.js): every rift holds the same food, and nothing else comes out.
  const lessonScan = () => !state.guide.done && !state.guide.off && state.guide.at[2] < 1 && !state.guide.n.capture;
  // Why a scan of this view would give two resonance instead of one: 'hot', 'new' or ''.
  function senseBonus(main) {
    if (main === (state.arHotCat || 'meat')) return 'hot';
    return state.arLastCat && main !== state.arLastCat ? 'new' : '';
  }
  // Round the crosshair, never on it: what the view in front of the camera would mostly bring, by the shares of sceneCategory().
  const SENSE_ART = { meat: 'rotten_beef', sea: 'rad_fish', plant: 'deer_mushroom', season: 'ash_salt', junk: 'rust_nail' };
  let sensed = '';
  function paintSense() {
    const box = $('scanSense');
    box.hidden = !preview || lessonScan() || radarOn();
    if (box.hidden) return;
    const [main, other] = preview.cats, why = senseBonus(main), full = (state.arResonance || 0) >= 5;
    const name = cat => FILTER_CATS.find(x => x[0] === cat)[1], hot = state.arHotCat || 'meat';
    const note = full ? _t('⚡ 共鸣已满，这次必出 IV 级以上')
      : why === 'hot' ? _t('📡 命中热点！现在扫描，共鸣 +2')
      : why === 'new' ? _t('🔄 换了新环境，共鸣 +2')
      : _t`📡 对准${name(hot)}，共鸣 +2 · 剩 ${state.arHotLeft || 5} 次`;
    const part = (cat, share) => `<div data-cat="${cat}">${cat ? itemIco(D.ITEMS[SENSE_ART[cat]]) : ''}<em>${cat ? name(cat) : _t('其他')}</em><b>${share}%</b></div>`;
    // Two cards of one size, left and right of the ring: the main kind, and the rest behind one dividing line.
    const markup = `<i class="sense-ring" style="--a:var(--${main});--b:var(--${other})"></i><div class="sense-card main" style="--edge:var(--${main})"><small>${_t('多半是')}</small>${part(main, 55)}</div><div class="sense-card side" style="--edge:var(--${other})">${part(other, 25)}${part('', 20)}</div><p>${note}</p>`;
    box.classList.toggle('lit', !full && why === 'hot');
    box.classList.toggle('dim', mode === 'holes');   // open rifts come first
    if (box.madeOf === markup) return;
    box.innerHTML = box.madeOf = markup;
    box.classList.toggle('turned', !!sensed && sensed !== main);   // a new main kind jumps once
    sensed = main;
  }

  function refreshPreview() {
    if (mainMode !== 'ar' || document.hidden || $('drawer').classList.contains('open') ||
        (mode !== 'idle' && mode !== 'holes' && !(mode === 'pick' && !candidates.length))) return;
    if (radarOn()) preview ||= radarSignal();
    else if (!preview || camActive || preview.live) preview = stableSignal(preview, readSignal());
    paintSense();
    const hint=mode !== 'holes' && $('stageBox').querySelector?.('.scan-hint');
    if (hint) {
      hint.classList.add('signal-preview');
      const markup=previewMarkup(preview,state.exploreLv);
      if(hint.innerHTML!==markup) hint.innerHTML=markup;
    }
  }

  function setScanPadVisible(visible) {
    $('mainScanPad').classList.toggle('hidden', !visible);
    $('scanBar').hidden = !visible;
  }

  let riftHoles = [], lockedHoleId = null, holeRaf = 0;
  const ar3d = {
    ori: { active: false, alpha: 0, beta: 90, gamma: 0 },
    pan: { yaw: 0, pitch: 0 },
    pos: [0, 0, 0],
    vel: [0, 0, 0],
    lastMotionTs: 0
  };
  const deg2rad = d => d * Math.PI / 180;
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function rotVecAxis(v, axis, rad) {
    if (!rad) return v;
    const c = Math.cos(rad), s = Math.sin(rad), k = 1 - c;
    const [x, y, z] = v, [ax, ay, az] = axis;
    const d = dot3(v, axis);
    return [
      x * c + (ay * z - az * y) * s + ax * d * k,
      y * c + (az * x - ax * z) * s + ay * d * k,
      z * c + (ax * y - ay * x) * s + az * d * k
    ];
  }

  function getCameraBasis(ori = ar3d.ori, pan = ar3d.pan, screenDeg = turn ? 0 : (typeof screen !== 'undefined' && screen.orientation?.angle) || 0) {
    let right = [1, 0, 0], up = [0, 1, 0], forward = [0, 0, -1];
    if (ori.active) {
      const a = deg2rad(ori.alpha || 0), b = deg2rad(ori.beta || 0), g = deg2rad(ori.gamma || 0);
      const cZ = Math.cos(a), sZ = Math.sin(a);
      const cX = Math.cos(b), sX = Math.sin(b);
      const cY = Math.cos(g), sY = Math.sin(g);
      // W3C Z-X'-Y'' rotation matrix from device frame to world frame
      const m = [
        [cZ * cY - sZ * sX * sY, -cX * sZ, cZ * sY + sZ * sX * cY],
        [cY * sZ + cZ * sX * sY,  cZ * cX, sZ * sY - cZ * sX * cY],
        [-cX * sY,                sX,      cX * cY]
      ];
      const mul = v => [
        m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
        m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
        m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]
      ];
      // Screen-angle compensation around camera Z
      const sr = deg2rad(-screenDeg), cs = Math.cos(sr), ss = Math.sin(sr);
      right   = mul([cs, ss, 0]);
      up      = mul([-ss, cs, 0]);
      forward = mul([0, 0, -1]);
    }
    if (pan.yaw) {
      const yr = deg2rad(-pan.yaw);
      right   = rotVecAxis(right, up, yr);
      forward = rotVecAxis(forward, up, yr);
    }
    if (pan.pitch) {
      const pr = deg2rad(pan.pitch);
      up      = rotVecAxis(up, right, pr);
      forward = rotVecAxis(forward, right, pr);
    }
    return { right, up, forward };
  }

  function projectWorldPoint(worldPos, basis, camPos, rx, ry, focal) {
    const vx = worldPos[0] - camPos[0], vy = worldPos[1] - camPos[1], vz = worldPos[2] - camPos[2];
    const v = [vx, vy, vz];
    const cx = dot3(v, basis.right);
    const cy = dot3(v, basis.up);
    const cz = dot3(v, basis.forward);
    if (cz <= 0.2) return { visible: false, cz, dist: Math.hypot(vx, vy, vz) };
    return {
      visible: true,
      sx: rx + (cx / cz) * focal,
      sy: ry - (cy / cz) * focal,
      cx, cy, cz,
      dist: Math.hypot(vx, vy, vz)
    };
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('deviceorientation', e => {
      if (e.alpha == null || e.beta == null) return;
      // iOS can deliver the first pose only after the scan has already placed holes.
      const before = !ar3d.ori.active && riftHoles.length ? getCameraBasis() : null;
      ar3d.ori.active = true;
      ar3d.ori.alpha = e.alpha;
      ar3d.ori.beta = e.beta;
      ar3d.ori.gamma = e.gamma || 0;
      if (before) {
        const after = getCameraBasis();
        for(const hole of riftHoles){
          const v = hole.worldPos.map((x,k)=>x-ar3d.pos[k]);
          hole.worldPos = ar3d.pos.map((x,k)=>x + dot3(v,before.right)*after.right[k]
            + dot3(v,before.up)*after.up[k] + dot3(v,before.forward)*after.forward[k]);
        }
      }
    });
    window.addEventListener('devicemotion', e => {
      if (mode !== 'holes' || mainMode !== 'ar' || openWindow) return;
      const acc = e.acceleration;
      if (!acc || acc.x == null) return;
      const now = performance.now();
      const dt = ar3d.lastMotionTs ? Math.min(0.05, (now - ar3d.lastMotionTs) / 1000) : 0;
      ar3d.lastMotionTs = now;
      if (!dt) return;
      const basis = getCameraBasis();
      const dead = v => Math.abs(v) < 0.22 ? 0 : v;
      const ax = dead(acc.x), ay = dead(acc.y), az = dead(-acc.z);
      for (let k = 0; k < 3; k++) {
        const wa = ax * basis.right[k] + ay * basis.up[k] + az * basis.forward[k];
        ar3d.vel[k] = ar3d.vel[k] * 0.86 + wa * dt;
        ar3d.pos[k] = clamp(ar3d.pos[k] + ar3d.vel[k] * dt, -2.5, 2.5);
      }
    });
    window.__RIFT_AR3D__ = { getCameraBasis, projectWorldPoint, ar3d };
  }
  function updateLensHud() {
    const hud = $('arLensHud');
    if (hud) hud.classList.toggle('hidden', !(mainMode === 'ar' && !!state.cruiseActive && (mode === 'idle' || mode === 'holes')));
    paintRadar();
  }

  function runScan(level = state.exploreLv) {
    if (mode === 'capture' || state.ambush || radarDrive) return;
    if (level !== state.exploreLv && !(state.exploreLv === 3 && [4, 5].includes(level))) return;
    if (settleStaging()) return;
    const lvDef = D.getExploreLevelDef(level);
    const cost = D.getSpecialScanCost(level);
    if (state.gold < cost) return;
    const radar = radarOn();
    if (!radar && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().catch(() => {});
    }
    if (!radar && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().catch(() => {});
    }
    const signal = preview || (radar ? radarSignal() : stableSignal(null, readSignal()));
    preview = null;
    state.gold -= cost;
    updateHUD();
    advanceDailyQuest('explore_scan', 1);
    cancelAnimationFrame(capRaf);
    cancelAnimationFrame(holeRaf);

    const pulse = $('scanPulse');
    if (pulse) { pulse.classList.remove('go'); void pulse.offsetWidth; pulse.classList.add('go'); }
    const line = $('arScanLine');
    if (line) { line.classList.remove('go'); void line.offsetWidth; line.classList.add('go'); }
    cue('scan'); impact([20, 20, 35]);

    ar3d.pos = [0, 0, 0];
    ar3d.vel = [0, 0, 0];
    ar3d.pan = { yaw: 0, pitch: 0 };
    ar3d.lastMotionTs = 0;

    const basis = getCameraBasis();
    let odds = scanOdds(level, signal);
    if (state.boost > 0) { state.boost--; odds = scanOdds(level, { ...signal, bonus: Math.min(100, (odds.bonus || 0) + 40) }); }   // a signal booster from the box
    const isOverdrive = (state.arResonance || 0) >= 5;
    const domCat = signal.cats[0];
    const why = senseBonus(domCat);
    const effOdds = odds;
    if (isOverdrive) {
      state.arResonance = 0;
      toast(_t('⚡ 共鸣爆发！全部 IV 级以上 · 仅选一个'));
    } else {
      const gain = why ? 2 : 1;
      state.arResonance = Math.min(5, (state.arResonance || 0) + gain);
      if (why === 'hot') toast(_t`📡 命中热点频段！共鸣 +${gain}`);
      else if (why) toast(_t('🔄 切换探索环境 · 共鸣 +2'));
    }
    state.arLastCat = domCat;
    state.arHotLeft = (state.arHotLeft || 5) - 1;
    if (state.arHotLeft <= 0) {
      const cats = Object.keys(sceneIcons).filter(k => k !== state.arHotCat);
      state.arHotCat = cats[Math.floor(Math.random() * cats.length)] || 'meat';
      state.arHotLeft = 5;
    }

    const lesson = lessonScan();
    const picked = new Set();
    // Spawn holes strictly inside the current camera FOV, anchored in 3D world coordinates
    const offsets = [
      [0.02 + (Math.random() * 0.08 - 0.04), 0.02 + (Math.random() * 0.08 - 0.04), 1.7],
      [-0.38 + (Math.random() * 0.1 - 0.05), 0.18 + (Math.random() * 0.08 - 0.04), 1.85],
      [0.38 + (Math.random() * 0.1 - 0.05), -0.15 + (Math.random() * 0.08 - 0.04), 1.95],
      [-0.18 + (Math.random() * 0.1 - 0.05), -0.26 + (Math.random() * 0.08 - 0.04), 2.1],
      [0.24 + (Math.random() * 0.08 - 0.04), 0.24 + (Math.random() * 0.08 - 0.04), 2.05]
    ];
    const holeCount = isOverdrive ? (4 + (Math.random() < 0.5 ? 1 : 0)) : (3 + (Math.random() < 0.45 ? 1 : 0));
    const chestAt = !isOverdrive && !lesson && chestAhead() ? holeCount : -1;   // one more rift, in nobody's place
    let hasMerchant = false, hasRuin = false;
    if (chestAt >= 0) offsets[chestAt] = [Math.random() * .24 - .12, .42 + Math.random() * .05, 1.6];   // above the others, clear of them
    riftHoles = offsets.slice(0, chestAt < 0 ? holeCount : holeCount + 1).map(([ox, oy, d], idx) => {
      const id = 'hole_' + Date.now() + '_' + idx;
      const worldPos = [
        ar3d.pos[0] + basis.forward[0] * d + basis.right[0] * ox + basis.up[0] * oy,
        ar3d.pos[1] + basis.forward[1] * d + basis.right[1] * ox + basis.up[1] * oy,
        ar3d.pos[2] + basis.forward[2] * d + basis.right[2] * ox + basis.up[2] * oy
      ];
      let portalType = 'rift';
      if (idx === chestAt) portalType = 'chest';
      else if (idx > 0 && !lesson) {
        const rollP = Math.random(), { trader, ruin } = D.PORTALS;
        if (!isOverdrive && !hasMerchant && rollP < trader) { portalType = 'merchant'; hasMerchant = true; }
        else if (!hasRuin && (isOverdrive ? rollP < .4 : rollP >= trader && rollP < trader + ruin)) { portalType = 'ruin'; hasRuin = true; }
      }
      const dispCat = sceneCategory(signal, Math.random());
      const rawTier = pickTierFromExplore(effOdds, Math.random() * 100);
      const dispTier = isOverdrive ? Math.max(3, rawTier) : rawTier;
      const loot = materialTier(dispTier, level, isOverdrive, Math.random());
      const itemId = lesson ? 'deer_mushroom' : pickItemFromCat(dispCat, loot, Math.floor(Math.random() * 1000000), picked);
      picked.add(itemId);
      const def = D.ITEMS[itemId];
      const tInfo = D.TIERS[def.tier];
      const color = portalType === 'chest' ? '#ffd23f' : portalType === 'merchant' ? '#ff9a5c' : portalType === 'ruin' ? '#c96bff' : (isOverdrive ? '#ffc555' : '#76e5f5');
      return {
        id, worldPos, baseDist: portalType === 'chest' ? 1.5 : d, sure: lesson, kind: portalType === 'chest' ? 'chest' : portalType === 'merchant' ? 'merchant' : portalType === 'ruin' ? 'ruin' : 'item', portalType, level, charged: isOverdrive,
        cat: def.cat, tierInfo:D.TIERS[dispTier], color,
        itemTarget: { isMerchant: false, level, itemId, tier: def.tier, def, tInfo }
      };
    });

    markQuestHoles(riftHoles, { overdrive: isOverdrive, lesson, level, picked });
    if (radar) tuneEchoes();
    lockedHoleId = null;
    saveState();
    updateHUD();
    mode = 'holes';
    setScanPadVisible(true);
    updateLensHud();
    mountRiftHoles();
    if (chestAt >= 0) { toast(radar ? _t('回音里有宝箱！') : _t('发现宝箱！转到金色裂隙')); cue('upgrade'); }
    renderHoleReadout(null);
    renderRiftHolesLoop();
  }

  function mountRiftHoles() {
    const layer = $('arHoleLayer');
    if (radarOn()) return radarReadout(null);
    if (!layer) return;
    layer.innerHTML = riftHoles.map(h => {
      const cls = h.portalType === 'chest' ? ' portal-chest' : h.portalType === 'merchant' ? ' portal-merchant' : h.portalType === 'ruin' ? ' portal-ruin' : '';
      const tag = h.portalType === 'chest' ? D.chestIco + _t('宝箱') : h.portalType === 'merchant' ? _t('🧳 旅商') : h.portalType === 'ruin' ? _t('🏛️ 遗迹') : (h.charged ? '⚡' : '🌀');
      return `<div class="rift-hole${cls}" data-hid="${h.id}" style="--hc:${h.color};left:50%;top:46%;">
        <svg class="rift-svg" viewBox="0 0 80 80" aria-hidden="true">
          <defs>
            <radialGradient id="rg_${h.id}" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#05030b" stop-opacity="0.98"/>
              <stop offset="52%" stop-color="${h.color}" stop-opacity="0.45"/>
              <stop offset="100%" stop-color="${h.color}" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <ellipse cx="40" cy="40" rx="26" ry="34" transform="rotate(-14 40 40)" fill="url(#rg_${h.id})"/>
          <g class="rift-orbit">
            <ellipse cx="40" cy="40" rx="25" ry="31" transform="rotate(18 40 40)" fill="none" stroke="${h.color}" stroke-width="1.5" stroke-dasharray="9 6 3 6" opacity="0.82"/>
            <circle cx="40" cy="9" r="2.4" fill="#fff" opacity="0.9"/>
            <circle cx="64" cy="52" r="2.1" fill="${h.color}" opacity="0.9"/>
          </g>
          <g class="rift-tear">
            <path d="M40 8 L44 21 L52 27 L46 37 L53 49 L43 58 L39 72 L35 56 L27 48 L34 36 L28 24 L37 19 Z" fill="#06040e" stroke="${h.color}" stroke-width="2" stroke-linejoin="round"/>
            <path d="M40 13 L42 25 L48 31 L42 39 L47 49 L40 55 L39 66 M34 28 L39 36 L33 45" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.72" stroke-linecap="round"/>
          </g>
        </svg>${h.portalType === 'chest' ? '<i class="chest-rays" aria-hidden="true"></i>' + D.chestPic('shut') : ''}
        <span class="rift-portal-tag">${h.quest ? questFace(questGiver(h.quest), 20) : ''}${tag}</span>
      </div>`;
    }).join('');
    layer.querySelectorAll('.rift-hole').forEach(el => {
      el.onclick = () => {
        const h = riftHoles.find(x => x.id === el.dataset.hid);
        if (!h) return;
        const basis = getCameraBasis();
        const proj = projectWorldPoint(h.worldPos, basis, ar3d.pos, 0, 0, 1);
        if (!proj.visible) return;
        ar3d.pan.yaw += Math.atan2(proj.cx, proj.cz) * 180 / Math.PI;
        ar3d.pan.pitch = clamp(ar3d.pan.pitch + Math.atan2(proj.cy, proj.cz) * 180 / Math.PI, -65, 65);
      };
    });
  }

  function renderHoleReadout(hole, distMeters) {
    const box = $('stageBox');
    const expBtn = $('btnExploreHole');
    if (radarOn()) return radarReadout(hole);
    if (!riftHoles.length) {
      if (expBtn) {
        expBtn.disabled = true;
        expBtn.textContent = _t('🎯 瞄准裂隙');
        expBtn.onclick = null;
      }
      box.classList.add('ar-bottom-dock');
      box.innerHTML = _t`<div class="scan-hint">本批裂隙已清空，点击下方「🔭 扫描」继续探测</div>`;
      return;
    }
    if (!hole) {
      if (expBtn) {
        expBtn.disabled = true;
        expBtn.textContent = _t('🎯 瞄准裂隙');
        expBtn.onclick = null;
      }
      box.classList.remove('ar-bottom-dock');
      box.innerHTML = '';
      return;
    }
    const catName = FILTER_CATS.find(x => x[0] === hole.cat)?.[1] || _t('未知');
    const catIco = sceneIcons[hole.cat] || '❓';
    const distTxt = distMeters != null ? ` · ${distMeters.toFixed(1)}m` : '';
    box.classList.add('ar-bottom-dock');
    const titleHtml = hole.portalType === 'chest'
      ? D.chestIco + _t`裂隙宝箱 · <span style="color:${hole.color}">撬开锁，一次拿好几样</span>`
      : hole.portalType === 'merchant'
      ? _t`🧳 次元旅商 · <span style="color:${hole.color}">可直接交易补给或卖货</span>`
      : hole.portalType === 'ruin'
      ? _t`🏛️ 古代遗迹 · <span style="color:${hole.color}">多阶段巡行与首领挑战</span>`
      : `${catIco} ${catName}${_t('反应')} · <span style="color:${hole.color}">${hole.charged ? D.rarityText(_t("共鸣 · IV 级以上 · 仅选一洞")) : _t("未知等级")}</span>`;
    // A marked rift: its kind on the small line, and what the quest says about it in its place.
    const marked = hole.quest && QU.stepOf(state, hole.quest);
    box.innerHTML = marked ? `
      <div class="hole-readout odd quest-mark" style="--rc:${hole.color}">
        <div class="quest-kind">${marked.do === 'fight' ? _t('⚠ 有敌人的裂隙') : titleHtml}</div>
        <div class="quest-see">${QU.t(marked.see)}</div>
      </div>
    ` : _t`
      <div class="hole-readout${hole.portalType !== 'rift' ? ' odd' : ''}" style="--rc:${hole.color}">
        <div style="font-size:13px;color:var(--muted);">实时侦测 · 中心准星锁定${distTxt}</div>
        <div style="font-size:16px;font-weight:900;">${titleHtml}</div>
      </div>
    `;
    if (expBtn) {
      expBtn.disabled = false; expBtn.dataset.kind = hole.portalType || '';
      expBtn.textContent = hole.portalType === 'chest' ? _t('去撬宝箱') : hole.portalType === 'merchant' ? _t('🧳 进店交易') : hole.portalType === 'ruin' ? _t('🏛️ 进入遗迹') : _t('⚡ 进入裂隙');
      expBtn.onclick = () => enterRiftHole(hole.id);
    }
  }

  function showMerchantPrompt(hole) {
    mode = 'merchant_prompt';
    setScanPadVisible(false);
    updateLensHud();
    const mType = hole.merchantTarget.merchantType;
    const mLv = hole.merchantTarget.merchantLv;
    $('stageBox').innerHTML = _t`
      <div class="exp-event" style="--rc:#f0a84b;">
        <div class="exp-alert" style="color:#ffd49d;">🧳 ${radarOn() ? _t('路边停着一位旅商') : _t('裂隙旅商出现')} · Lv.${mLv}</div>
        <div class="exp-icon">${D.bookPic('t_' + mType.id)}</div>
        <strong>${mType.name}</strong>
        <div>${mType.desc}</div>
        <div class="exp-note">${radarOn() ? _t('交易完就离开这里；「暂不交易」会在附近再找找。') : _t('选择「进行交易」并在离开后，本批其余次元洞会随之坍缩；若「暂不交易」，将继续探索此裂隙。')}</div>
        <div class="exp-actions">
          <button class="pill-btn amber" id="btnAcceptTrade"><i class="coin"></i>进行交易</button>
          <button class="pill-btn" id="btnDeclineTrade">🚶 暂不交易，继续探索</button>
        </div>
      </div>`;
    $('btnAcceptTrade').onclick = () => openMerchant(hole.merchantTarget, null);
    $('btnDeclineTrade').onclick = () => {
      const r = Math.random();
      if (r < 0.14) {
        state.ambush = { level: hole.level, enemy: Math.floor(Math.random() * 3), elite:hole.tierInfo.id>=3 };
        saveState();
        showAmbush();
        updateLensHud();
        cue('miss'); impact([40, 40, 60], true);
      } else if (r < 0.34) {
        updateLensHud();
        startChest(hole.level, hole.tierInfo);
      } else {
        const wantTier = D.TIERS.indexOf(hole.tierInfo);
        const tierIdx = materialTier(Math.max(0,wantTier),hole.level,false,Math.random());
        const itemId = pickItemFromCat(hole.cat, tierIdx, Math.floor(Math.random() * 1000000));
        const def = D.ITEMS[itemId];
        const tInfo = D.TIERS[def.tier];
        updateLensHud();
        startCapture({ isMerchant: false, level: hole.level, itemId, tier: def.tier, def, tInfo });
      }
    };
  }

  function startChest(level, dispTInfo, quest) {
    const chestTInfo = { ...(dispTInfo || D.TIERS[1]), name: _t`Lv.${level} 宝箱`, ...D.chestRing(level), color: '#ffd23f' };
    startCapture({ isChest: true, level, quest, rewards: ambushProfile(level).rewards, tInfo: chestTInfo });
  }

  const MIMIC_ODDS = .25;                                                  // a chest that bites
  const inChests = f => f.id !== 'f_counter' && !f.rare && furnOpen(f.id);   // only what the diner's level has opened
  function winChest(target, taps = 0) {
    advanceDailyQuest('chest_open', 1);                                    // one that bites was opened too
    if (target.mimic ?? Math.random() < MIMIC_ODDS) {
      state.ambush = { level: target.level, enemy: 3, elite:target.tInfo.id>=3 };
      saveState();
      noteRing();
      showAmbush();
      guardKeys([$('fight'), $('flee')]);
      cue('miss'); impact([40, 40, 60], true);
      toast(_t('⚠ 竟然是裂隙宝箱怪！'));
      return;
    }
    const pace = capturePace(), extra = window.RIFT_ADVENTURE.tapBonus(taps);
    const matCount = 2 + Math.min(2, Math.floor(target.level / 2));
    const picked = new Set();
    const drops = [];
    let overflowed = false;
    for (let k = 0; k < matCount; k++) {
      const tier = pickTierFromExplore(target.rewards, Math.random() * 100);
      const pool = foodPool(tier, null, picked);
      const id = pool[Math.floor(Math.random() * pool.length)];
      picked.add(id);
      const qty = (1 + Math.floor(Math.random() * (2 + Math.floor(target.level / 2))) + (pace === 'fast' ? 1 : 0) + (k < extra ? 1 : 0)) * D.found(id, target.level);
      const res = addLoot(id, qty);
      if (res.overflowed) overflowed = true;
      markDiscoveredItem(id);
      drops.push({ id, tier, qty, res });
    }
    let furnDrop = null;
    if (Math.random() < 0.35) {
      const furnPool = D.FURNITURE.filter(inChests);
      const f = furnPool[Math.floor(Math.random() * furnPool.length)];
      if (f) {
        const plan = !state.plans.includes(f.id) && Math.random() < 0.6;
        furnDrop = { f, plan, res: addLoot((plan ? 'plan:' : 'furn:') + f.id, 1) };
        if (furnDrop.res.overflowed) overflowed = true;
      }
    }
    const foundUR = rollURRecipe(Math.min(5, target.level + 1)), questRow = questDone('chest', target.quest);
    const xpGain = 15 + target.level * 5;
    const goldGain = 15 + target.level * 12;
    state.boxGold = (state.boxGold || 0) + goldGain;
    state.exploreXp = (state.exploreXp || 0) + xpGain;
    advanceDailyQuest('capture', 1);
    cue('loot'); impact([35, 35, 70]);
    saveState(); updateHUD();
    mode = 'loot';
    setScanPadVisible(false);
    setArSettling(true);
    $('stageBox').innerHTML = _t`
      <div class="loot-card" style="--rc:${target.tInfo.color}">
        <div class="loot-head">
          <div class="loot-title">${target.tInfo.name}开启成功！ (+${xpGain} 探索经验 · 收纳箱金币 +${goldGain})</div>
          <button class="pill-btn" id="btnCloseLoot">✕ 关闭</button>
        </div>
        <div class="chest-won"><i class="chest-rays" aria-hidden="true"></i>${D.chestPic('open')}</div>
        ${questRow + (foundUR ? _t`<div class="ur-banner">🌟 宝箱发现收藏菜谱：${D.rarity(foundUR.tier)} ${foundUR.name}</div>` : '')}
        ${drops.map(d => {
          const def = D.ITEMS[d.id];
          return `<div class="loot-row"><div class="ico">${itemIco(def)}</div><div class="info"><b>${D.rarity(d.tier)} · ${def.name} ×${d.qty}</b><div class="sub">${d.res.text}</div></div></div>`;
        }).join('')}
        ${furnDrop ? `<div class="loot-row"><div class="ico">${furnDrop.plan ? '📜' : furnitureIcon(furnDrop.f)}</div><div class="info"><b>${furnDrop.plan ? _t`图纸：${furnDrop.f.name}` : _t`家具：${furnDrop.f.name}`} ×1</b><div class="sub">${furnDrop.res.text}${furnDrop.plan ? _t(' · 学会后只用材料就能做') : ''}</div></div></div>` : ''}
        <div class="loot-actions">
          <button class="pill-btn on" id="btnConfirmLoot">✓ 确认收获</button>
        </div>
      </div>`;
    $('btnCloseLoot').onclick = () => restoreExploration();
    $('btnConfirmLoot').onclick = () => restoreExploration();
    if (overflowed) settleStaging();
    rollRare('chest');
  }

  function enterRiftHole(holeId) {
    const idx = riftHoles.findIndex(h => h.id === holeId);
    if (mode!=='holes' || idx < 0) return;
    const hole = riftHoles[idx];
    riftHoles = [];
    if (!hole.charged && !hole.sure && !hole.quest && hole.portalType === 'rift') {
      hole.kind = encounter(hole.level, Math.random());
    }
    const step = hole.quest && QU.stepOf(state, hole.quest);
    if (!hole.charged && !hole.sure && hole.portalType !== 'merchant') tripDone();   // looking in at a trader is no trip
    saveState();
    lockedHoleId = null;
    cancelAnimationFrame(holeRaf);
    if ($('btnExploreHole')) {
      $('btnExploreHole').disabled = true;
      $('btnExploreHole').textContent = holeKeyText();
      $('btnExploreHole').onclick = null;
    }
    if ($('stageBox')) $('stageBox').classList.remove('ar-bottom-dock');
    if ($('arHoleLayer')) $('arHoleLayer').innerHTML = '';
    if (hole.portalType === 'ruin' || hole.kind === 'ruin') {
      mode = 'idle';
      noteGuide('ruin');
      setMainMode('hub');
      adventure.startRuinRoute?.(hole.level, hole.quest);
    } else if (hole.kind === 'ambush') {
      state.ambush = { level: hole.level, enemy: step ? step.foe ?? Math.floor(Math.random() * 3) : Math.floor(Math.random()*threats.length), elite: hole.tierInfo.id >= 3, ...(step ? { quest: hole.quest } : {}) };
      saveState();
      showAmbush();
      updateLensHud();
      cue('miss'); impact([40, 40, 60], true);
    } else if (hole.kind === 'merchant') {
      hole.merchantTarget = {isMerchant:true, quest: hole.quest, merchantType:D.MERCHANT_TYPES[Math.floor(Math.random()*D.MERCHANT_TYPES.length)], merchantLv:1+Math.floor(Math.random()*hole.level),tInfo:{color:'#f0a84b',name:_t('次元旅商')}};
      showMerchantPrompt(hole);
    } else if (hole.kind === 'chest') {
      updateLensHud();
      startChest(hole.level, hole.tierInfo, hole.quest);
    } else {
      updateLensHud();
      startCapture(hole.itemTarget);
    }
  }

  function renderRiftHolesLoop() {
    cancelAnimationFrame(holeRaf);
    if (mode !== 'holes' || mainMode !== 'ar' || openWindow || radarOn()) return;
    const layer = $('arHoleLayer');
    const reticle = $('arReticle');
    if (layer) {
      const w = layer.clientWidth || 360, h = layer.clientHeight || 640;
      const rx = w * 0.5, ry = h * 0.46;
      const focal = Math.max(260, Math.min(w, h) * 0.85);
      const basis = getCameraBasis();
      let best = null, bestDist = 58, bestMeters = null;
      for (const hole of riftHoles) {
        const el = layer.querySelector(`[data-hid="${hole.id}"]`);
        if (!el) continue;
        const proj = projectWorldPoint(hole.worldPos, basis, ar3d.pos, rx, ry, focal);
        if (!proj.visible || proj.sx < -90 || proj.sx > w + 90 || proj.sy < -90 || proj.sy > h + 90) {
          el.style.display = 'none';
          continue;
        }
        const scale = clamp(hole.baseDist / proj.cz, 0.42, 2.6);
        el.style.display = 'flex';
        el.style.left = proj.sx + 'px';
        el.style.top = proj.sy + 'px';
        el.style.setProperty('--hscale', scale.toFixed(3));
        const d = Math.hypot(proj.sx - rx, proj.sy - ry);
        if (d < bestDist) { bestDist = d; best = hole; bestMeters = proj.dist; }
      }
      const nextId = best ? best.id : null;
      if (reticle) reticle.classList.toggle('locked', !!best);
      layer.querySelectorAll('.rift-hole').forEach(el => el.classList.toggle('locked', el.dataset.hid === nextId));
      if (nextId !== lockedHoleId) {
        lockedHoleId = nextId;
        renderHoleReadout(best, bestMeters);
      }
    }
    holeRaf = requestAnimationFrame(renderRiftHolesLoop);
  }

  {
    const arEl = $('arView');
    let panDrag = null;
    if (arEl) {
      arEl.addEventListener('pointerdown', e => {
        if (mode !== 'holes' || e.target.closest('button,.rift-hole,.stage-box')) return;
        panDrag = { x: e.clientX, y: e.clientY, yaw: ar3d.pan.yaw, pitch: ar3d.pan.pitch };
      });
      arEl.addEventListener('pointermove', e => {
        if (!panDrag || mode !== 'holes') return;
        ar3d.pan.yaw = panDrag.yaw - (e.clientX - panDrag.x) / 5.5;
        ar3d.pan.pitch = clamp(panDrag.pitch + (e.clientY - panDrag.y) / 5.5, -65, 65);
      });
      arEl.addEventListener('pointerup', () => { panDrag = null; });
      arEl.addEventListener('pointercancel', () => { panDrag = null; });
      arEl.addEventListener('wheel', e => {
        if (mode !== 'holes') return;
        const basis = getCameraBasis();
        const step = e.deltaY < 0 ? 0.16 : -0.16;
        for (let k = 0; k < 3; k++) ar3d.pos[k] = clamp(ar3d.pos[k] + basis.forward[k] * step, -2.5, 2.5);
      }, { passive: true });
    }
  }

  function silhouetteHtml(cells) {
    const { w, h } = D.shapeBounds(cells);
    const set = new Set(cells.map(([x, y]) => `${x},${y}`));
    let html = `<div class="sil-grid" style="grid-template-columns:repeat(${w},max-content);">`;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) html += `<div class="sil-cell ${set.has(`${x},${y}`) ? '' : 'e'}"></div>`;
    return html + '</div>';
  }

  function renderSilhouetteCandidates() {
    const box = $('stageBox');
    if (!candidates.length) {
      box.innerHTML = _t`<div class="scan-hint">目标已离开，点击下方「🔭 探索」继续扫描</div>`;
      return;
    }
    box.innerHTML = _t`
      <div class="scan-hint">Lv.${candidates.find(x => !x.isMerchant)?.level || state.exploreLv} · 选择一个目标</div>
      <div class="cand-row">
        ${candidates.map((c, i) => c.isMerchant ? _t`
          <div class="cand" style="--rc:#f0a84b;border-style:dashed;" data-idx="${i}">
            <div class="sil-box" >${D.bookPic('t_' + c.merchantType.id)}</div>
            <div class="cand-tier">神秘旅商</div>
            <div class="cand-cells">Lv.${c.merchantLv}</div>
            <div class="cand-diff">可交易</div>
          </div>
        ` : _t`
          <div class="cand" style="--rc:${c.tInfo.color}" data-idx="${i}">
            <div class="sil-box">${silhouetteHtml(c.def.shape)}</div>
            <div class="cand-tier">${D.rarity(c.tInfo.id) || c.tInfo.name}</div>
            <div class="cand-cells">${c.def.shape.length} 格</div>
            <div class="cand-diff">${'★'.repeat(c.tier + 1)}</div>
          </div>
        `).join('')}
      </div>
    `;
    box.querySelectorAll('.cand').forEach(el => {
      el.onclick = () => {
        const idx = Number(el.dataset.idx);
        const target = candidates[idx];
        if (!target) return;
        if (target.isMerchant) openMerchant(target, idx);
        else startCapture(target);
      };
    });
  }

