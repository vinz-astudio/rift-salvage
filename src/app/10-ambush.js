  // Attack losses come only from the active box. Gold-tier and rarer finds are never taken.
  function supplies(count, random = false) {
    const stacks = activeItems().filter(it => D.ITEMS[it.id]?.tier <= 2).map(it => ({ it, left: it.count || 1 }));
    stacks.sort((a,b) => D.ITEMS[a.it.id].tier - D.ITEMS[b.it.id].tier || b.left - a.left);
    const lines = [];
    while (count && stacks.length) {
      const k = random ? Math.floor(Math.random() * stacks.length) : 0;
      const { it } = stacks[k];
      const line = lines.find(x => x.uid === it.uid);
      if (line) line.qty++;
      else lines.push({ uid: it.uid, id: it.id, qty: 1 });
      if (!--stacks[k].left) stacks.splice(k, 1);
      count--;
    }
    const totals = {};
    for (const x of lines) totals[x.id] = (totals[x.id] || 0) + x.qty;
    return { lines, missing: count, text: Object.entries(totals).map(([id, qty]) => D.ITEMS[id].name + ' ×' + qty).join(_t('、')) };
  }
  function spend(plan) {
    if (!plan.lines.length) return;
    for (const { uid, qty } of plan.lines) {
      const it = activeItems().find(x => x.uid === uid);
      it.count = (it.count || 1) - qty;
    }
    setActiveItems(activeItems().filter(x => x.count !== 0));
    selectedUid = null;
  }
  // A lost fight costs either storage-box gold or storage-box materials. Restaurant gold is never touched.
  function loseAmbush(enemy) {
    const max = D.getDefeatLoss(state.ambush.level, state.rep);
    const plan = supplies(max.items, true);
    const gold = Math.min(state.boxGold || 0, max.gold);
    if (gold && (!plan.lines.length || Math.random() < .5)) {
      state.boxGold -= gold;
      return finishAmbush(_t('迎战失败 · ') + enemy.goldLoss + _t('收纳箱里的 ') + gold + _t(' 金币'));
    }
    if (!plan.lines.length) return finishAmbush(_t('迎战失败 · 收纳箱里没有可损失的钱或物件'));
    spend(plan);
    finishAmbush(_t('迎战失败 · ') + enemy.itemLoss + _t('收纳箱里的') + plan.text);
  }
  function fleeCost(enemy) {
    const times = D.FOUND[state.ambush.level - 1], plan = supplies((enemy.loss || 0) * times);
    const gold = Math.min(state.boxGold || 0, (enemy.gold || 0) + Math.floor(plan.missing / times) * 5);
    if (enemy.gold && !gold) Object.assign(plan, supplies(times));
    return { plan, gold, text: [plan.text, gold ? _t('收纳箱里的 ') + gold + _t(' 金币') : ''].filter(Boolean).join(_t('、')) || _t('没有可损失的物资') };
  }
  // The drop table is one level up. The fight itself follows the level, not the best possible drop.
  function ambushProfile(level) {
    const rewards = level===5 ? D.TOP_AMBUSH : D.getExploreLevelDef(level+1);
    return { rewards, difficulty: D.ENCOUNTERS[level - 1] };
  }
  const threatFoe = enemy => { const A = window.RIFT_ADVENTURE; return A.FOES[enemy] && enemy < 3 ? A.FOES[enemy] : A.MIMIC; };
  // An attack is the same fight as in a ruin: two keys, skills, gear and hearts.
  function fightAmbush() {
    const { enemy, level } = state.ambush, ring = window.RIFT_ADVENTURE.ringFor(threatFoe(enemy), level);
    const b = adventure.fighter(ring.hp);
    startCapture({ enemy: threats[enemy], rewards: ambushProfile(level).rewards, tInfo: ring, battle: b, arena: true });
  }
  function winAmbush(target, taps = 0) {
    const A = window.RIFT_ADVENTURE, b = target.battle, lv = state.ambush.level;
    const quest = state.ambush.quest, raider = state.ambush.enemy < 3;   // read before finishAmbush clears it
    const elapsedSec = Math.max(.1, (target.battle?.spent || 0) / 1000);
    const rating = A.rateBattle({ elapsedSec, maxCombo: b.maxCombo, hits: b.hits, level: lv, misses: b.misses, par: target.tInfo.par, flawless: !b.broken });
    const pays = A.fightXp(lv), xp = Math.max(2, Math.round(pays.explore * rating.mult));
    const dropCount = Math.max(1, Math.round(A.FIGHT_LOOT * rating.mult)) + A.tapBonus(taps);
    const picked = new Set();
    const drops = [];
    let overflowed = false;
    for (let k = 0; k < dropCount; k++) {
      const tier = pickTierFromExplore(target.rewards, Math.random() * 100);
      const pool = foodPool(tier, k === 0 ? [target.enemy.cat] : null, picked);   // the first drop is of the foe's kind; open foods only
      const id = pool[Math.floor(Math.random() * pool.length)];
      picked.add(id);
      const qty = D.found(id, lv);
      const result = addLoot(id, qty);
      if (result.overflowed) overflowed = true;
      markDiscoveredItem(id);
      drops.push({ id, tier, qty, result });
    }
    const goldGain = Math.round((10 + lv * 8) * rating.mult);
    const bxpGain = Math.max(1, Math.round(pays.battle * rating.mult));
    state.boxGold = (state.boxGold || 0) + goldGain;
    state.exploreXp += xp;
    if (state.adv) { state.adv.bxp = (state.adv.bxp || 0) + bxpGain; }
    const bt = state.bestTimes || (state.bestTimes = {});
    const foeKey = 'ambush_' + (target.enemy.name || 'foe') + '_' + lv;
    const isNewRecord = !bt[foeKey] || elapsedSec < bt[foeKey];
    if (isNewRecord) bt[foeKey] = elapsedSec;
    advanceDailyQuest('win_fight', 1);
    drops.sort((a, b) => b.tier - a.tier);
    cue('loot');
    finishAmbush(_t('🏆 击退 ') + target.enemy.name + _t` · 评级 ${rating.grade}` + ` · ⏱️ ${elapsedSec.toFixed(1)}s` + (isNewRecord ? ' ✨ NEW RECORD' : '') + _t(' · 经验 +') + xp + _t(' · 金币 +') + goldGain, true);
    const card = $('stageBox').firstElementChild;
    for (const d of drops) {
      const item = D.ITEMS[d.id];
      const drop = document.createElement('strong');
      drop.style.color = D.TIERS[d.tier].color;
      drop.innerHTML = itemIco(item) + ' ' + D.rarity(d.tier) + ' · ' + item.name + ' ×' + d.qty;
      const dest = document.createElement('span');
      dest.textContent = d.result.text;
      card.appendChild(drop);
      card.appendChild(dest);
    }
    // The mimic in a chest is no raider: it brings no quest.
    const questRow = quest || raider ? questDone('fight', quest) : '';
    if (questRow) (card.querySelector?.('.loot-head') || card).insertAdjacentHTML?.('afterend', questRow);   // under the title: the loot list can be long
    if (overflowed) settleStaging();
    rollRare('fight');
  }

  function showAmbush() {
    const event = state.ambush;
    const enemy = threats[event.enemy];
    markMet('foes' + event.enemy);
    mode = 'ambush';
    candidates = [];
    setScanPadVisible(false);
    const loss = fleeCost(enemy);
    const defeat = D.getDefeatLoss(event.level, state.rep);
    const { rewards, difficulty } = ambushProfile(event.level), ring = window.RIFT_ADVENTURE.ringFor(threatFoe(event.enemy), event.level);
    const odds = rewards.probs.map((p,i) => i >= 3 && p ? D.rarity(i) + ' ' + p + '%' : '').filter(Boolean).join(' · ');
    $('stageBox').innerHTML = D.rarityText(_t`
      <div class="exp-event">
        <div class="exp-alert">⚠ 遭遇袭击 · Lv.${event.level}</div>
        <div class="exp-icon ${event.elite ? 'apex' : ''}">${enemy.icon}</div>
        <strong>${enemy.kind}「${enemy.name}」正在袭击你！</strong>
        <div>战利品 2–9 样 · 品质高一级 · 连点再加<br>${odds}</div>
        <div style="color:${difficulty.color}">${adventure.hardness(ring)} · 生命 ${ring.hp} · 装备和技能都有效</div>
        <div class="exp-loss">逃离损失 · ${loss.text}<br>落败损失 · 仅限收纳箱内的金币（最多 ${defeat.gold}）或 ${defeat.items} 份 I 到 III 级素材</div>
        <div class="exp-actions"><button class="pill-btn amber" id="fight">迎战</button><button class="pill-btn" id="flee">逃离</button></div>
      </div>`);
    $('fight').onclick = () => {
      if (mode !== 'ambush' || event !== state.ambush) return;
      fightAmbush();
    };
    $('flee').onclick = () => {
      if (mode !== 'ambush' || event !== state.ambush) return;
      const now = fleeCost(enemy);
      if (loss.text !== now.text) { showAmbush(); toast(_t('物资已变化，请重新确认')); return; }
      spend(now.plan);
      state.boxGold = Math.max(0, (state.boxGold || 0) - now.gold);
      finishAmbush(_t('已逃离 · ') + now.text);
    };
  }
  // Where the attack keys were when a ring ended. A button that appears at the same height
  // waits two seconds, so leftover taps cannot press it. Buttons clear of them work at once.
  let ringZone = null;
  function noteRing() {
    const boxes = ['triggerPad', 'rightPad'].map(id => $(id)?.getBoundingClientRect?.()).filter(r => r?.height);
    if (boxes.length) ringZone = { top: Math.min(...boxes.map(r => r.top)), bottom: Math.max(...boxes.map(r => r.bottom)), until: Date.now() + 2000 };
  }
  function guardKeys(keys) {
    const left = ringZone ? ringZone.until - Date.now() : 0;
    if (left <= 0) return;
    for (const key of keys) {
      const r = key?.getBoundingClientRect?.();
      if (!r?.height || r.bottom <= ringZone.top || r.top >= ringZone.bottom) continue;
      key.disabled = true;
      key.classList.add('key-wait');
      key.style.setProperty('--wait', left + 'ms');
      setTimeout(() => { key.disabled = false; key.classList.remove('key-wait'); }, left);
    }
  }
  function setArSettling(on) {
    if (on) { noteRing(); requestAnimationFrame(() => guardKeys([$('btnConfirmLoot')])); }   // once the whole card is in place
    if ($('app')?.classList) $('app').classList.toggle('ar-settling', !!on);
  }
  function finishAmbush(message, isWin = false) {
    state.ambush = null;
    activeTarget = null;
    mode = 'loot'; lockDock();
    saveState(); updateHUD(); setScanPadVisible(false); setArSettling(true);
    $('stageBox').innerHTML = _t`
      <div class="loot-card settle-card" style="--rc:${isWin ? '#64d2a3' : '#e67665'}">
        <div class="loot-head">
          <div class="loot-title" id="ambushTitle"></div>
          <button class="pill-btn" id="btnCloseLoot">✕ 关闭</button>
        </div>
        <div class="loot-actions settle-foot">
          <button class="pill-btn on" id="btnConfirmLoot">${isWin ? _t('✓ 确认收获') : _t('✓ 确认')}</button>
        </div>
      </div>`;
    const titleEl = $('ambushTitle');
    if (titleEl) titleEl.textContent = message;
    if ($('btnCloseLoot')) $('btnCloseLoot').onclick = () => restoreExploration();
    if ($('btnConfirmLoot')) $('btnConfirmLoot').onclick = () => restoreExploration();
  }
  function restoreExploration() {
    setArSettling(false);
    cancelAnimationFrame(capRaf);
    cancelAnimationFrame(holeRaf);
    activeTarget = null;
    candidates = [];
    stopDrive();
    riftHoles = [];
    lockedHoleId = null;
    if ($('arHoleLayer')) $('arHoleLayer').innerHTML = '';
    if ($('btnExploreHole')) {
      $('btnExploreHole').disabled = true;
      $('btnExploreHole').textContent = holeKeyText();
      $('btnExploreHole').onclick = null;
    }
    mode = 'idle'; lockDock();
    if (state.ambush) return showAmbush();
    setScanPadVisible(true);
    updateLensHud();
    $('stageBox').innerHTML = radarOn() ? '' : _t('<div class="scan-hint">对准环境，点击下方「🔭 扫描」探测裂隙</div>');
  }
  function specialScan(level) {
    if (state.exploreLv < 3 || state.ambush || radarDrive || mode === 'capture' || settleStaging()) return;
    const cost = D.getSpecialScanCost(level);
    if (state.gold < cost) { toast(_t('金币不足，Lv.') + level + _t(' 探索需要 ') + cost + _t(' 金币')); return; }
    if (state.feeAgreed === todayKey()) { runScan(level); toast(_t('花费 ') + cost + _t(' 金币')); return; }
    cancelAnimationFrame(holeRaf);
    if(mode==='holes') mode='fee';
    updateLensHud();
    // A native confirm() suspends the page and freezes the live camera on iPhone.
    $('stageBox').innerHTML = _t`
      <div class="exp-event">
        <strong>Lv.${level} 特殊探索</strong>
        <div class="exp-loss">花费 ${cost} 金币<br>遇袭也不退还</div>
        <label class="exp-agree"><input type="checkbox" id="feeAgree" />今日别再问（四、五级都适用）</label>
        <div class="exp-actions"><button class="pill-btn amber" id="scanGo">出发</button><button class="pill-btn" id="scanCancel">取消</button></div>
      </div>`;
    $('scanGo').onclick = () => {
      // The restaurant keeps trading while this card is open.
      if (state.gold < cost) {
        toast(_t('金币不足，请重新确认'));
        return specialScan(level);
      }
      if ($('feeAgree').checked) state.feeAgreed = todayKey();
      runScan(level);
    };
    $('scanCancel').onclick = () => {
      if(mode==='fee'){ mode='holes'; renderHoleReadout(riftHoles.find(h=>h.id===lockedHoleId)); renderRiftHolesLoop(); }
      else if (mode === 'pick') renderSilhouetteCandidates();
      else restoreExploration();
    };
  }

