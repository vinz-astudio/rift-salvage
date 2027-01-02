  // ---- The end of a fight: the foe goes down (or wins), big painted letters pop out of the middle, and only then the result. go: what opens the result.
  // The frame loop counts it, so it waits behind an open window like the fight itself.
  // Cells of art/end-zh.webp (4 x 3, a character each) and art/end-en.webp (a word each).
  const END_WORDS = { win: [[0, 1, 2], 0], lose: [[3, 4], 1], time: [[5, 6, 7], 2], over: [[8, 9, 10, 11], 3] };
  const endLang = () => window.RIFT_I18N?.lang === 'en' ? 'en' : 'zh';
  let endPics = null;                                                          // fetched when a fight starts, so that the letters are there in time
  function endFight(target, won, go) {
    if (!target.arena || !D.RING.end) return go();
    const b = target.battle, endless = !!target.boss?.endless, good = won || endless, calm = stillness(), box = $('endShow'), length = D.RING.end;
    target.ending = { left: length, go }; target.rush = null;
    if (target.gauge?.n > 300) try { localStorage.setItem('rift_fight_fps', JSON.stringify([Math.round(target.gauge.n * 1000 / target.gauge.ms), Math.round(target.gauge.late * 100 / target.gauge.n)])); } catch {}   // shown in the settings
    $('captureRing').classList.remove('rushing', 'waiting', 'surge', 'slack', 'phase-rush', 'phase-3'); $('captureRing').classList.add('over'); $('arenaScene')?.classList?.remove?.('rushing-foe', 'fun-rush', 'fun-breath');
    $('ringBanner').classList.remove('is-phase');
    $('ringBanner').hidden = true; $('btnPause').hidden = true; $('capPaceTxt').textContent = '';
    if (box) endLetters(box, endless ? 'over' : won ? 'win' : b.timeUp ? 'time' : 'lose', calm);
    const foe = $('arenaFoe');
    if (good && !calm) {
      if (!endless) foe?.animate?.([{ transform: 'none' }, { transform: 'translateX(-9px) rotate(-3deg)', offset: .08 }, { transform: 'translateX(9px) rotate(3deg)', offset: .16 }, { transform: 'translateX(-7px) rotate(-3deg)', offset: .24 }, { transform: 'translateY(-10px) rotate(4deg)', offset: .36, easing: 'ease-in' }, { opacity: 1, offset: .62 }, { opacity: 0, transform: 'translateY(62%) rotate(16deg) scale(.92)' }], { duration: 700, fill: 'forwards' });
      throwChips($('captureRing'), 'red', 10, { left: '50%', top: '30%', far: 80 }); toss(false, 3); toss(true, 3); fanFire(null, 1);
    } else if (!good) {
      setHeat(0);
      if (!calm) foe?.animate?.([{ transform: 'none' }, { transform: 'translateY(-6px) scale(1.04)', offset: .3 }, { transform: 'translateY(8px) scale(1.16)', offset: .5, easing: 'ease-out' }, { transform: 'scale(1.08)' }], { duration: 700, fill: 'forwards' });
    }
    cue(good ? 'upgrade' : 'miss'); impact(good ? [60, 40, 110] : [90], true);
    cancelAnimationFrame(capRaf); capRaf = requestAnimationFrame(target.step);
  }
  // The painted letters over the burst or the cracked pan. box: an .end-show. word: a key of END_WORDS.
  function endLetters(box, word, calm = stillness()) {
    const en = endLang() === 'en', cells = en ? [END_WORDS[word][1]] : END_WORDS[word][0], good = word === 'win' || word === 'over';
    box.className = `end-show ${good ? 'good' : 'bad'} n${en ? 1 : cells.length}`; box.hidden = false;
    box.setAttribute('aria-label', { over: _t('挑战结束'), win: _t('胜利！'), time: _t('时间到'), lose: _t('战败了') }[word]);
    box.innerHTML = `<i class="end-veil"></i><div class="end-pop"><i class="end-back"></i><div class="end-letters">${cells.map(k => `<span><i class="${en ? 'end-en' : 'end-zh'}" style="background-position:${en ? `0 ${(9.02 + k * 27.32).toFixed(2)}%` : `${(k % 4 * 100 / 3).toFixed(2)}% ${(k >> 2) * 50}%`}"></i></span>`).join('')}</div>${(good ? ['ember_pepper', 'smog_onion', 'banana_leaf', 'rust_snail', 'p_flame_chili'] : [0, 2, 1, 3, 0]).map((x, i) => `<span class="end-bit b${i}">${good ? itemIco(D.ITEMS[x]) : `<i class="end-scrap" style="${shardAt(x, 0)}"></i>`}</span>`).join('')}</div>`;
    if (!calm && box.animate) popEnd(box, good);
  }
  // Won: the burst goes off and the letters fly out of the middle one by one, too big, too small, right. Lost: they are stamped into the pan.
  // Then they keep hopping in turn, and the whole thing jumps at the player as it goes.
  function popEnd(box, good) {
    const start = 220, step = good ? 90 : 130, q = s => box.querySelector(s), spring = 'cubic-bezier(.2,.8,.4,1)';
    q('.end-back').animate(good
      ? [{ opacity: 1, transform: 'scale(0) rotate(-50deg)', easing: spring }, { opacity: 1, transform: 'scale(1.22) rotate(9deg)', offset: .42 }, { transform: 'scale(.92) rotate(-4deg)', offset: .64 }, { transform: 'scale(1.05) rotate(2deg)', offset: .82 }, { opacity: 1, transform: 'none' }]
      : [{ opacity: 1, transform: 'scale(0) rotate(35deg)', easing: spring }, { opacity: 1, transform: 'scale(1.12) rotate(-8deg)', offset: .4 }, { transform: 'scale(.97) rotate(4deg)', offset: .65 }, { opacity: 1, transform: 'none' }], { duration: 480, delay: start - 100, fill: 'backwards' });
    q('.end-back').animate([{ transform: 'none' }, { transform: 'scale(1.04) rotate(2.5deg)' }, { transform: 'none' }, { transform: 'scale(1.04) rotate(-2.5deg)' }, { transform: 'none' }], { duration: 1000, delay: start + 380, iterations: 2, easing: 'ease-in-out' });
    const all = [...box.querySelectorAll('.end-letters span')], mid = (all.length - 1) / 2;
    all.forEach((el, i) => {
      const from = `translate(${(mid - i) * 88}%,12%)`, tilt = (i % 2 ? 1 : -1) * 14, at = start + i * step, pic = el.firstElementChild;
      el.animate(good
        ? [{ opacity: 0, transform: from + ` scale(.1) rotate(${tilt * 2}deg)`, easing: spring }, { opacity: 1, transform: `translateY(-14%) scale(${all.length > 1 ? 1.42 : 1.12}) rotate(${-tilt}deg)`, offset: .4 }, { transform: `translateY(4%) scale(${all.length > 1 ? 1.12 : 1.03},.8) rotate(${tilt * .3}deg)`, offset: .62 }, { transform: 'translateY(-4%) scale(.95,1.1)', offset: .8 }, { opacity: 1, transform: 'none' }]
        : [{ opacity: 0, transform: `scale(3) rotate(${tilt}deg)`, easing: 'ease-in' }, { opacity: 1, transform: `scale(1.1,.78) rotate(${-tilt * .3}deg)`, offset: .5 }, { transform: 'scale(.95,1.08)', offset: .72 }, { opacity: 1, transform: 'none' }], { duration: good ? 460 : 400, delay: at, fill: 'backwards' });
      pic.animate([{ transform: 'none' }, { transform: good ? 'translateY(-9%) rotate(-3deg)' : 'rotate(-3deg)', offset: .25 }, { transform: 'none', offset: .5 }, { transform: 'none' }], { duration: 560, delay: start + all.length * step + 380 + i * 80, iterations: 3, easing: 'ease-in-out' });
    });
    // What lies round the letters comes out from behind them, last of all.
    box.querySelectorAll('.end-bit').forEach((el, i) => {
      const at = start + all.length * step + 60 + i * 70, x = [150, 80, 0, -80, -150][i], y = [-120, -190, -210, -190, -120][i], turn = i % 2 ? 200 : -200;
      el.animate([{ opacity: 0, transform: `translate(${x}%,${y}%) scale(.2) rotate(${turn}deg)`, easing: spring }, { opacity: 1, transform: `translateY(14%) scale(1.35) rotate(${-turn * .08}deg)`, offset: .55 }, { transform: 'translateY(-6%) scale(.9)', offset: .78 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: at, fill: 'backwards' });
      el.firstElementChild?.animate([{ transform: 'none' }, { transform: 'translateY(-12%) rotate(8deg)' }, { transform: 'none' }], { duration: 640, delay: at + 420, iterations: 2, easing: 'ease-in-out' });
    });
  }
  const END_OUT = 230;                                                         // started by the countdown, not by a delay: a window opened meanwhile stops only the countdown
  function leaveEnd() { if (!stillness()) $('endShow')?.querySelector?.('.end-pop')?.animate?.([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.94)', offset: .4 }, { opacity: 0, transform: 'scale(1.35)' }], { duration: END_OUT, easing: 'ease-in', fill: 'forwards' }); }
  function heatUp(step, count) {
    const el = $('heatWord');
    if (el) { el.className = 'heat-word h' + step; el.innerHTML = `<b>${HEAT_NAMES[step - 1]}</b><small>${_t`${count} 连击`}</small>`; }
    const calm = stillness();
    el?.animate?.(calm ? [{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }] : [{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(.94)', offset: .16 }, { opacity: 1, transform: 'scale(1.04)', offset: .28 }, { opacity: 1, transform: 'none', offset: .72 }, { opacity: 0, transform: 'translateY(-10px)' }], 900);
    fanFire(null, 1); toss(false, 3); toss(true, 3);
    cue('upgrade');
  }
  // After a press in a battle. was: the combo before it, deg: where the pointer was.
  function pressFx({ kind, hit, crit, parried, sharp, right, was, deg, now }) {
    const step = heatOf(now), leap = hit && step > heatOf(was);
    if (hit) setHeat(Math.max(activeTarget.heat || 0, step));
    tipPop(deg, { parry: _t('弹反'), held: _t('挡住了'), miss: _t('失误'), crit: _t('暴击'), crack: _t('碎甲 ').trim(), sharp: _t('精准') }[kind] || '', kind);
    if (hit || parried) { flashSides(right, crit || leap || parried); if (hit) bumpCombo(leap, crit || sharp); }
    else if (was >= 5 && !now && !stillness()) $('arenaCombo')?.animate?.([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], 260);
    if (leap) heatUp(step, now);
  }
  function spawnHitImpact({ dmg = 0, crit = false, miss = false, parry = false, right = false, note = '' } = {}) {
    const vfx = $('arenaVfx');
    const foe = $('arenaFoe');
    if (miss) {
      if (foe?.classList) {
        foe.animate?.([{ transform: 'none' }, { transform: 'translateY(14px) scale(1.18)', offset: .35 }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
      return;                                        // the word itself stands above the pointer (pressFx)
    }
    if (!vfx?.appendChild) return;
    // Rapid taps come ten a second: the same three strikes and four numbers are used in turn, nothing is made or thrown away.
    if (!vfx.hits) {
      const arc = more => `<svg class="vfx-slash-arc ${more}" viewBox="0 0 160 160"><path d="M22 126 Q78 30 140 24 Q92 64 34 136 Z"/></svg>`, rays = '<svg class="vfx-rays" viewBox="0 0 160 160"><circle cx="80" cy="80" r="40"/><path d="M80 24V6M128 52l16-9M128 108l16 9M80 136v18M32 108l-16 9M32 52l-16-9"/></svg>';
      const make = (n, cls, html) => Array.from({ length: n }, () => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; el.setAttribute?.('aria-hidden', 'true'); vfx.appendChild(el); return el; });
      vfx.hits = make(3, 'vfx-impact', arc('') + arc('arc2') + rays); vfx.pops = make(4, 'dmg-pop', ''); vfx.turn = 0;
    }
    const turn = vfx.turn++, play = (el, frames, ms) => rerun(el, seen(frames), { duration: ms, easing: 'cubic-bezier(.16,1,.3,1)' });
    if (!plain()) {
      const imp = vfx.hits[turn % 3], [one, two, rays] = imp.children || [], ms = crit ? 360 : 300;
      imp.className = 'vfx-impact' + (right ? ' slash-r' : '') + (crit ? ' is-crit' : '') + (parry ? ' is-parry' : '');
      const swing = side => [{ opacity: 1, transform: `scaleX(${side}) scale(.35) rotate(-18deg)` }, { opacity: 1, transform: `scaleX(${side}) scale(1.06) rotate(4deg)`, offset: .45 }, { opacity: 0, transform: `scaleX(${side}) scale(1.2) rotate(12deg)` }];
      play(one, swing(right && !crit ? -1 : 1), ms); if (crit) play(two, swing(-1), ms);
      play(rays, [{ opacity: 1, transform: `rotate(${right ? 14 : -14}deg) scale(.4)` }, { opacity: 0, transform: `rotate(${right ? 14 : -14}deg) scale(${crit ? 1.5 : 1.15})` }], ms);
    }
    if (dmg > 0) {
      const pop = vfx.pops[turn % 4], x = `calc(-50% + ${(right ? 12 : -12) + Math.round((Math.random() - .5) * 26)}px)`;
      pop.className = 'dmg-pop' + (crit ? ' crit' : '') + (parry ? ' parry' : ''); pop.textContent = (crit ? '💥 −' : parry ? '⚔️ −' : note ? note + '−' : '−') + dmg;
      play(pop, [{ opacity: 0, transform: `translate(${x},10px) scale(.65)` }, { opacity: 1, transform: `translate(${x},-14px) scale(1.12)`, offset: .22 }, { opacity: 0, transform: `translate(${x},-46px) scale(.92)` }], 620);
    }
    if (foe?.classList && crit) {
      foe.animate?.([{ opacity: .45 }, { opacity: 1 }], 220);     // no class that restarts: that lays out the whole page in the middle of a press; the squash is in recoil
    }
  }
  const FOE_HIT = [{ opacity: 1, easing: 'ease' }, { opacity: .65, offset: .42 }, { opacity: .65 }];   // dims in 80 ms, stays, then is back at once
  function triggerArenaVfx(kind = 'atk') {
    const vfx = $('arenaVfx');
    if (vfx && vfx.appendChild) {
      while ((vfx.querySelectorAll?.('.vfx-layer')?.length || 0) >= 3) vfx.querySelector?.('.vfx-layer')?.remove?.();
      const layer = document.createElement('div');
      layer.className = 'vfx-layer vfx-' + kind;
      const sparks = Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 + 18) * Math.PI / 180;
        return `<i class="vfx-spark" style="--dx:${Math.round(Math.cos(a) * 108)}px;--dy:${Math.round(Math.sin(a) * 108)}px;--rot:${i * 45}deg"></i>`;
      }).join('');
      let sig = '<div class="vfx-beam"></div>';
      if (kind === 'bolt' || kind === 'charge') {
        sig = '<svg class="vfx-sig-svg vfx-bolt-svg" viewBox="0 0 120 180" aria-hidden="true"><path d="M68 4 L34 86 L62 86 L40 174 L92 74 L62 74 Z"/></svg>';
      } else if (kind === 'ice') {
        sig = '<svg class="vfx-sig-svg vfx-ice-svg" viewBox="0 0 140 140" aria-hidden="true"><path d="M70 8 L78 52 L122 36 L88 70 L122 104 L78 88 L70 132 L62 88 L18 104 L52 70 L18 36 L62 52 Z"/></svg>';
      } else if (kind === 'slash' || kind === 'crit') {
        sig = '<svg class="vfx-sig-svg vfx-cross-svg" viewBox="0 0 160 160" aria-hidden="true"><path d="M18 134 Q78 26 144 20 Q92 66 28 142 Z"/><path d="M142 134 Q82 26 16 20 Q68 66 132 142 Z"/></svg>';
      } else if (kind === 'fire' || kind === 'oil') {
        sig = '<div class="vfx-beam"></div><div class="vfx-flame-core"></div>';
      }
      layer.innerHTML = `<div class="vfx-flash"></div><div class="vfx-ring"></div>${sig}${sparks}`;
      vfx.appendChild(layer);
      setTimeout(() => layer.remove?.(), 600);
    }
    const foe = $('arenaFoe');
    if (foe && kind !== 'buff' && kind !== 'heal' && kind !== 'shield') {
      rerun(foe, FOE_HIT, 190);      // a script animation starts over by itself: a class would have to lay out the whole page first, in the middle of a press
    }
    window.BistroAudio.skillFx?.(kind);
  }
  // The boss of the weekly event cannot be beaten (endless): its rings and its pace go by the time (`grow` in events.js).
  const bossPhase = b => b.phase ? b.phase : b.hp * 3 > b.max * 2 ? 1 : b.hp * 3 > b.max ? 2 : 3;
  const bossPace = (boss, b) => boss.pace || 1 + (bossPhase(b) - 1) * boss.accel;
  // Its score takes the place of the life: the damage so far in the middle, and on the ring the way to the next mark.
  function paintScoreRing(b, boss) {
    const next = boss.goals.findIndex(g => b.total < g.need), low = next > 0 ? boss.goals[next - 1].need : 0;
    const total = b.total.toLocaleString('en-US'), el = $('enemyLife'), done = next < 0 ? boss.goals.length : next;
    if (b.scoreShown !== total) { b.scoreShown = total; el.classList?.add?.('score'); el.innerHTML = `<small>${_t('总伤害')}</small><b>${total}</b>`; }   // two rows: one long row leaves the plate
    $('enemyHpRing').style?.setProperty?.('--hp', next < 0 ? '100' : ((b.total - low) / (boss.goals[next].need - low) * 100).toFixed(2));
    if (done > (b.marks || 0)) { b.marks = done; showRingBanner(_t`达到${boss.goals[done - 1].name}！`, '#ffe066'); cue('upgrade'); }
  }
  const changeText = (el, text) => { if (el && el.textContent !== String(text)) el.textContent = text; };
  const changeHtml = (el, html) => { if (el.madeOf !== html || html.includes('fired')) { el.madeOf = html; el.innerHTML = html; } };      // rapid taps repaint ten times a second; what stays the same is left alone, but a skill that fires again lights up again
  // The fun week: the goldfish porthole in the middle, the duck tube at the left (water rises one third and one duck lights up for each hit, bottom first) and the pressure tube
  // at the right (funLook). The ring fills with the hits. The words of the hits are the label of the duck tube. No health, charge, hearts, skills or combo.
  // The tubes stand in the place of the two vitals (which stay hidden in this fight); art/fun-tubes.webp, cell 0 the duck tube, 1 the pressure tube, 2 the relaxed head, 3 the bursting head.
  const funTubes = boss => `<div class="fun-tube left" id="funDucks" role="img" aria-label="${_t`命中 ${0} / ${boss.need}`}" style="--n:0"><div class="ft-body"><div class="ft-glass"><i class="ft-water"></i>${'<i class="fun-duck"></i>'.repeat(boss.need)}</div><i class="ft-art"></i></div></div>`
    + '<div class="fun-tube right" id="funPress" aria-hidden="true"><div class="ft-body"><div class="ft-glass"><i class="ft-column"></i></div><i class="ft-art"></i><span class="ft-head"><i></i></span></div></div>';
  function paintFun(b, boss) {
    const hits = b.funHits || 0, tube = $('funDucks');
    if (b.scoreShown !== hits) {
      b.scoreShown = hits;
      if (tube) {
        tube.setAttribute('aria-label', _t`命中 ${hits} / ${boss.need}`); tube.style.setProperty('--n', hits);       // the water rises by a CSS transform, a duck from the bottom lights up
        tube.querySelectorAll('.fun-duck').forEach((duck, i) => duck.classList.toggle('lit', i < hits));
      }
    }
    $('enemyHpRing').style?.setProperty?.('--hp', (hits / boss.need * 100).toFixed(2));
    changeText($('enemyPhase'), _t('娱乐周'));
    for (const id of ['foeBuffs', 'foeDebuffs', 'arenaCombo']) changeHtml($(id), '');
  }
  function paintArena() {
    const { battle: b, boss, rush } = activeTarget;
    if (boss?.fun) return paintFun(b, boss);
    const { ELEMENTS } = window.RIFT_ADVENTURE;
    const phase = bossPhase(b);
    const life = b.hp + ' / ' + b.max;
    const hpEl = boss?.endless ? null : $('enemyLife');
    if (hpEl && hpEl.textContent !== life) hpEl.textContent = life;
    const fill = $('enemyFill');
    if (fill) fill.style.width = b.hp * 100 / b.max + '%';
    const hpRing = $('enemyHpRing');
    if (boss?.endless) paintScoreRing(b, boss);
    else if (hpRing) {
      const hpPct = Math.max(0, Math.min(100, b.hp * 100 / b.max));
      hpRing.style?.setProperty?.('--hp', hpPct.toFixed(2));
      drainFoe(hpPct);
    }
    changeText($('enemyPhase'), rush
      ? (rush.phase > 1 && boss && !boss.endless ? _t`跨阶破防 · ${boss.phases[rush.phase - 1]}` : _t('破防连打'))
      : boss?.endless ? _t`第 ${phase} 环` : boss ? boss.phases[phase - 1] : _t('遭遇战'));
    const buffsEl = $('foeBuffs');
    if (buffsEl) {
      const drill = activeTarget.practice ? `<span class="foe-icon-pill is-drill">${_t('练习')}</span>` : '', pill = (ico, name, n) => `<span class="foe-icon-pill is-boss">${ico} <em>${name}</em>${n > 1 ? ' ' + n : ''}</span>`;
      changeHtml(buffsEl, drill + (boss?.gradeName ? `<span class="foe-icon-pill is-grade" style="--gc:${boss.gradeColor}">${boss.gradeName}</span>` : '')
        + (boss?.tags || []).map(t => `<span class="foe-icon-pill is-grade" style="--gc:${t.color}">${t.name}</span>`).join('') + (boss?.endless && Number.isFinite(b.saves) ? pill('🛟', _t('可救'), b.saves || '0') : '')
        + (boss?.also ? `<span class="foe-icon-pill is-grade" style="--gc:${boss.also.color}">+ ${boss.also.name}</span>` : '')
        + (!hasGame(boss, 'armor') ? '' : b.plates ? pill('⛓️', _t('铁甲'), b.plates) : pill('💥', _t('甲碎'), b.bare))
        + (b.venom > 0 ? pill('☠️', _t('中毒'), Math.ceil(b.venom)) : '')
        + [['parry', '⚔️', _t('弹反').replace(/^(\p{Script=Han}).*/u, '$1')], ['wide', '🎯', _t('宽')], ['fever', '🔥', _t('狂')], ['sureCrit', '💥', _t('爆')], ['lock', '🔒', _t('锁')]]
          .filter(([k]) => b[k]).map(([k, ico, name]) => `<span class="foe-icon-pill is-buff">${ico} <em>${name}</em>${b[k] > 1 ? ' ' + b[k] : ''}</span>`).join('')
        + (b.plate && b.guard ? `<span class="foe-icon-pill is-buff">🛡️ <em>+${Math.round(b.plated() * 100)}%</em></span>` : '')
        + [['boost', '✨', _t('倍')], ['last', '💗', _t('保')]]
          .filter(([k]) => b[k]).map(([, ico, name]) => `<span class="foe-icon-pill is-buff">${ico} <em>${name}</em></span>`).join(''));
    }
    const debuffsEl = $('foeDebuffs');
    if (debuffsEl) {
      changeHtml(debuffsEl, (rush ? `<span class="foe-icon-pill is-debuff">💫 ${_t('破防')}</span>` : '')
        + (b.mark ? `<span class="foe-icon-pill taste-${b.mark}">${ELEMENTS[b.mark].ico} ${ELEMENTS[b.mark].name}</span>` : '')
        + [['burn', '🔥', _t('烫')], ['open', '🎯', _t('破绽')], ['slow', '❄️', _t('缓')], ['vuln', '💔', _t('破甲')], ['zap', '⚡', _t('过载')], ['steam', '💨', _t('蒸')], ['stew', '🍲', _t('慢煮')]]
          .filter(([k]) => b[k]).map(([k, ico, name]) => `<span class="foe-icon-pill is-debuff">${ico} <em>${name}</em> ${b[k]}</span>`).join(''));
    }
    const zone = activeTarget.arcZone || (rightBonus() ? 'right' : 'left');
    // One mark on each side, the wrong side faint: the number stays in the middle. Drawn, as an iPhone shows ◀ and ▶ as emoji.
    const way = side => `<i class="way ${side}${zone === 'purple' ? ' both' : zone === side ? '' : ' off'}"></i>`;
    const cb = $('arenaCombo');
    const normPct = Math.min(50, ringCombo() * 10), lPct = Math.min(50, (b.comboL || 0) * 10), rPct = Math.min(50, (b.comboR || 0) * 10);
    const totalPct = normPct + lPct + rPct;
    const rushLabel = rush?.phase > 1 ? _t('跨阶连打') : _t('破防连打');
    const comboHtml = rush
      ? `<span class="combo-main"><span class="combo-num" data-n="×${rush.taps}">×${rush.taps}</span></span><small class="combo-sub">${rushLabel}</small>`
      : `<span class="combo-main">${way('left')}<span class="combo-num" data-n="×${ringCombo()}">${ringCombo() > 0 ? '×' + ringCombo() : _t('连击 0')}</span>${way('right')}</span>`
      + `<span class="combo-lr${Math.max(b.comboL || 0, b.comboR || 0) > 99 ? ' long' : ''}"><i class="c-l">L×${b.comboL || 0}</i><i class="c-r">R×${b.comboR || 0}</i></span>`
      + (totalPct > 0 ? `<small class="combo-sub${totalPct >= 150 ? ' max' : ''}">${_t`增伤 +${totalPct}%`}</small>` : '');
    if (cb.comboHtml !== comboHtml) { cb.comboHtml = comboHtml; cb.innerHTML = comboHtml; }      // the same text is not drawn again: it would cut the jump short
    // Light on the ring belongs to the rapid taps. While the player aims, the track stays bare.
    const ringData = $('captureRing')?.dataset; if (ringData) ringData.lit = rush ? Math.max(2, Math.ceil(activeTarget.heat || 0)) : 0;
    const comboStep = rush ? Math.max(2, Math.ceil(activeTarget.heat || 0)) : heatOf(ringCombo());
    cb.className = ringCombo() || rush ? 'combo-t' + (comboStep + 1) : '';
    const outer = $('outerChargeRing');
    if (outer) {
      const ch = Math.max(0, Math.min(100, b.charge || 0));
      outer.style?.setProperty?.('--charge', ch.toFixed(1));
      outer.style?.setProperty?.('--cc', ch >= 80 ? '#d66bff' : ch >= 45 ? '#ffd166' : '#3ce8ff');
      outer.classList?.toggle?.('hot', ch >= 80);
    }
    if (!rush) showHandBonus();
    $('captureRing')?.classList?.toggle?.('armored', hasGame(boss, 'armor') && b.plates > 0);
    const scene = $('arenaScene');
    if (+scene.dataset.phase !== (boss ? phase : 1)) {
      scene.dataset.phase = boss ? phase : 1;
      if (boss && phase > 1 && !activeTarget.breakNow && !rush?.phase) {
        showRingBanner(boss.endless ? _t`第 ${phase} 环：${boss.joined.name}！` + '\n' + boss.joined.text : boss.shouts[phase - 1], '#ff7849');
      }
    }
  }
  // Battle numbers sit on the ring band beside the pointer, so they stay off the score in the middle and on the screen.
  // The middle of the ring has room for one name: "Iron plate, 2 more". Every skill that fired also lights up in the row above.
  const firedText = names => names.length > 1 ? _t`${names[0]}，另 ${names.length - 1} 招` : names[0] || '';
  // Progress of a catch or a job: one piece of the inner circle per hit still needed, and the count under the picture.
  function progressHtml(done, all, sharp = []) {
    const at = deg => { const a = (deg - 90) * Math.PI / 180; return (180 + 111 * Math.cos(a)).toFixed(1) + ' ' + (180 + 111 * Math.sin(a)).toFixed(1); };
    const step = 360 / all, gap = all > 1 ? 4 : .1;
    return '<svg viewBox="0 0 360 360" aria-hidden="true">' + Array.from({ length: all }, (_, i) => `<path class="${i < done ? sharp[i] ? 'got sharp' : 'got' : ''}" d="M ${at(i * step + gap)} A 111 111 0 ${step - 2 * gap > 180 ? 1 : 0} 1 ${at((i + 1) * step - gap)}"/>`).join('') + `</svg><b>${done}/${all}</b>`;
  }
  // Both bars at the sides of a battle ring: one piece for each shield and each heart, all of one height. Without a shield there is no silver part.
  function paintVitals(b) {
    const wrap = $('vitalBar')?.closest?.('.capture-wrap');
    if (!wrap) return;
    const was = b.shown || { lives: b.lives, guard: b.guard };
    const share = Math.max(0, b.lives - (b.drip || 0)) / b.maxLives, last = b.lives <= 1, low = b.lives > 0 && (last || share <= .34);
    const guardNum = b.guard ? '🛡️' + b.guard : '', lifeNum = '♥' + b.lives;
    wrap.querySelectorAll('.vital').forEach(el => {
      el.style.setProperty('--life', share * 100 + '%');
      el.style.setProperty('--guards', b.guard);
      el.style.setProperty('--cells', b.maxLives);
      el.classList.toggle('bare', !b.guard);
      changeText(el.querySelector('.v-guard-num'), guardNum);
      changeText(el.querySelector('.v-life-num'), lifeNum);
      if (b.lives < was.lives || b.guard < was.guard) el.animate?.([{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], 260);
      if (b.lives < was.lives) { const cell = el.querySelector('.v-life'); throwChips(el, 'red', 2, { left: '50%', top: cell.offsetTop + cell.offsetHeight * (1 - share) + 'px', far: 26 }); }
    });
    wrap.classList.toggle('poisoned', b.venom > 0);
    wrap.classList.toggle('life-low', low);
    wrap.classList.toggle('life-last', low && last);
    $('vitalBar').setAttribute('aria-label', _t`护盾 ${b.guard}，生命 ${b.lives}/${b.maxLives}`);
    b.shown = { lives: b.lives, guard: b.guard };
  }
  // The piece a hit takes off the foe stays yellow for a moment and then drains. Quick hits add up in one yellow piece.
  function drainFoe(pct) {
    const el = $('enemyGhost'), t = activeTarget, was = t.hpShown;
    t.hpShown = pct;
    if (!el?.animate || was === undefined || pct === was) return;
    if (pct > was) { t.drain?.cancel(); return; }
    chipFoe(pct, was - pct); tipFoe(pct, was - pct);
    // Where the yellow end stands now, worked out: asking the page would make it lay itself out in the middle of a press.
    const d = t.drain, gone = d?.playState === 'running' ? (d.currentTime || 0) / 1000 : 1, seen = gone < 1 ? gone < .35 ? t.drainFrom : t.drainFrom + (t.drainTo - t.drainFrom) * ((gone - .35) / .65) ** 1.7 : was;
    const from = Math.min(100, Math.max(seen, was, pct + 1.6));                 // a small hit on a big foe still shows
    t.drain?.cancel(); t.drainFrom = from; t.drainTo = pct;
    t.drain = el.animate([{ strokeDasharray: from + ' 200' }, { strokeDasharray: from + ' 200', offset: .35, easing: 'ease-in' }, { strokeDasharray: pct + ' 200' }], 1000);
  }
  function paintScore() {
    const t = activeTarget.tInfo, b = activeTarget.battle, lives = b ? b.lives : Math.ceil(capStab / 34);
    if (b) {
      if (activeTarget.arena) paintArena();
      else $('capHitsTxt').innerHTML = `<span class="foe-hp" style="--hp:${b.hp / b.max * 100}%">${b.hp} / ${b.max}</span>`;
      if (activeTarget.arena) return paintVitals(b);
      const { SKILLS, TRIGGERS, ELEMENTS } = window.RIFT_ADVENTURE;
      const skillIco = id => D.kitPic(id) || SKILLS[id]?.ico || '⚡';
      const icons = ids => ids.slice(0, 3).map(o => skillIco(o.id)).join('') + (ids.length > 3 ? '+' + (ids.length - 3) : '');
      changeHtml($('capSkills'), b.skills.map(k => `<span class="skill-chip ${k.ids.some(o => b.fired?.includes(o.id)) ? 'fired' : ''}"><b>${k.ids.length > 1 ? icons(k.ids) : skillIco(k.ids[0].id) + ' ' + SKILLS[k.ids[0].id].name}</b><small>${TRIGGERS[k.on].tag} ${TRIGGERS[k.on].charge ? Math.round(b.charge || 0) + '%' : Array.from({ length: TRIGGERS[k.on].need }, (_, i) => `<i class="${i < k.count ? 'on' : ''}"></i>`).join('')}</small></span>`).join('')
        + (b.mark ? `<span class="skill-state taste-${b.mark}">${ELEMENTS[b.mark].ico} ${ELEMENTS[b.mark].name}</span>` : '')
        + [['guard', _t('挡')], ['parry', _t('弹反')], ['burn', _t('烫')], ['open', _t('破绽')], ['wide', _t('加宽')], ['slow', _t('减速')], ['fever', _t('狂热')], ['vuln', _t('破甲')], ['sureCrit', _t('必爆')], ['lock', _t('锁连')], ['zap', _t('过载')], ['steam', _t('蒸汤')], ['stew', _t('慢煮')]].filter(([key]) => b[key]).map(([key, name]) => `<span class="skill-state">${name} ${b[key]}</span>`).join('')
        + [['boost', _t('反应加倍')], ['last', _t('保命')]].filter(([key]) => b[key]).map(([, name]) => `<span class="skill-state">${name}</span>`).join(''));
    } else $('capHitsTxt').innerHTML = progressHtml(capHits, t.hits, activeTarget.turns);
    if (activeTarget.isChest) paintChest();
    const guard = b?.guard || 0;
    changeHtml($('capLives'), [0, 1, 2].map(i => `<i class="${i < lives ? '' : 'lost'}">♥</i>`).join('') + (guard ? `<b class="cap-guard">🛡️${guard}</b>` : ''));
    $('capLives').setAttribute('aria-label', _t('还可失误 ') + lives + _t(' 次'));
  }
  // The lid lifts with the last turn of the lock and stays up through the rapid taps.
  function paintChest() {
    const box = $('ringChest'), t = activeTarget.tInfo, look = activeTarget.rush || capHits >= t.hits ? 'ajar' : 'shut';
    box?.style?.setProperty?.('--glow', (.35 + .65 * (t.hits ? capHits / t.hits : 1)).toFixed(2));
    if (!box || box.dataset.look === look) return;
    box.dataset.look = look;
    const pic = box.querySelector?.('.chest'); if (pic) pic.outerHTML = D.chestPic(look);
  }
  const allSharp = target => !target.slipped && target.turns.length >= target.tInfo.hits && target.turns.every(Boolean);
  function turnLock(sharp) {
    const t = activeTarget;
    t.turns.push(sharp); shakeChest(sharp);
    noteBest('chest_core', t.turns.filter(Boolean).length);
    if (allSharp(t)) { capHoldUntil += 140; noteGuide('chest_sharp'); }    // the last one is held a little longer: something is coming
  }
  // Three precise turns: the lock springs and the word is stamped across the ring, then the taps are called while the ring fills up as their clock.
  const SHARP_WORD = .6;                                                   // its share of the show; the call has the rest
  function showSharp(target) {
    const el = document.createElement('div');
    el.className = 'sharp-show'; el.id = 'sharpShow'; el.setAttribute('role', 'status');
    el.innerHTML = `<i class="sharp-flash"></i><b>${_t('全精准！')}</b>`;
    $('captureRing').classList.add('all-sharp'); $('captureRing').appendChild(el);
    if (!stillness()) $('ringChest')?.animate?.([{ transform: 'none' }, { transform: 'scale(.86,.8)', offset: .1 }, { transform: 'translateY(-12%) scale(1.22)', offset: .3, easing: 'ease-in' }, { transform: 'scale(1.08,.94)', offset: .5 }, { transform: 'scale(1.06)' }], { duration: 700, fill: 'forwards' });
    cue('loot'); impact([50, 30, 110], true);
  }
  function tickSharp(target) {
    const r = target.rush, gone = 1 - Math.max(0, r.intro) / D.RING.sharp, el = $('sharpShow');
    $('captureRing').style.setProperty?.('--remaining', Math.max(0, (gone - SHARP_WORD) / (1 - SHARP_WORD) * 100).toFixed(1) + '%');
    if (gone < SHARP_WORD || r.called) return;
    r.called = true; cue('tap'); impact(30);
    if (el) el.innerHTML = `<b class="call">${_t('连点！')}</b>`;
  }
  // The lid goes up in the ring, or it bites, and only then comes the card.
  function openChest(target, taps) {
    if (!D.RING.end) return winChest(target, taps);
    target.mimic = Math.random() < MIMIC_ODDS; target.rush = null;
    target.ending = { left: D.RING.lid, out: true, go: () => winChest(target, taps) };
    const box = $('ringChest'), ring = $('captureRing').classList;
    ring.remove('rushing', 'waiting', 'all-sharp'); ring.add('opened'); $('sharpShow')?.remove?.();
    box?.style?.setProperty?.('--glow', target.mimic ? '0' : '1');
    const pic = box?.querySelector?.('.chest'); if (pic) pic.outerHTML = D.chestPic(target.mimic ? 'mimic' : 'open');
    if (!stillness()) box?.animate?.([{ transform: 'scale(.9,.82)' }, { transform: 'translateY(-6%) scale(1.2)', offset: .35 }, { transform: 'scale(1.1)' }], { duration: 380, fill: 'forwards', easing: 'ease-out' });
    $('triggerPad').disabled = true; $('triggerPad').textContent = ''; $('capPaceTxt').textContent = '';
    cue(target.mimic ? 'miss' : 'upgrade'); impact(target.mimic ? [40, 40, 60] : [40, 20, 60], true);
    cancelAnimationFrame(capRaf); capRaf = requestAnimationFrame(target.step);
  }
  function shakeChest(strong) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const a = strong ? 7 : 4;
    $('ringChest')?.animate?.([{ transform: 'none' }, { transform: `rotate(-${a}deg) scale(1.06)`, offset: .25 }, { transform: `rotate(${a}deg)`, offset: .6 }, { transform: 'none' }], strong ? 240 : 150);
  }
  // Every ring starts with a countdown, every burst of rapid taps with a short opening. Presses count for nothing until then.
  function showIntro(big, small, pic) {
    const el = $('ringIntro');
    if (!el) return;
    // A full-width ！ has its ink on the left of a wide box and pushes the word off centre: the word stands alone.
    el.innerHTML = big ? `${pic || ''}<b>${String(big).replace(/！$/, '')}</b><small>${small}</small>` : '';
    el.hidden = !big;
  }
  function tickIntro(target, elapsed) {
    target.intro -= Math.min(250, elapsed);                    // back from a locked phone: no second is skipped
    const left = Math.ceil(target.intro / 1000);
    if (target.intro > 0) {
      // A find shows what it is from the first second: its picture over the number, its name under it.
      if (left !== target.count) { target.count = left; showIntro(left, target.boss?.tip || (target.def ? D.rarity(target.tInfo.id) + target.def.name : _t('准备')), target.def && itemArtHtml(target.def)); cue('tap'); }
      return;
    }
    showIntro(''); cue('upgrade');
    $('captureRing').classList.remove('waiting');
  }
  function openRush(target) {
    showIntro('');
    $('captureRing').classList.remove('waiting', 'all-sharp'); $('sharpShow')?.remove?.();
    for (const id of target.arena ? ['triggerPad', 'rightPad'] : ['triggerPad']) $(id).textContent = _t('连点！');
    $('capPaceTxt').textContent = _t('连点！');
    cue('upgrade');
  }
  // One frame loop owns the timer, including when a drawer pauses a rush.
  function beginRush(target, finish, phase = 0) {
    const duration = finish ? 1800 : 2200, isPhase = !finish && phase > 1 && target.boss && !target.boss.endless;
    target.rush = { duration, left: duration, taps: 0, finish, intro: D.RING.rush ? D.RING.rush + (isPhase ? 250 : 0) : 0, phase };
    $('captureRing').style.setProperty?.('--remaining', '100%');
    $('captureRing').classList.add('rushing');
    $('captureRing').classList.toggle('phase-rush', isPhase);
    $('captureRing').classList.toggle('phase-3', isPhase && phase >= 3);
    if (target.arena) {
      $('arenaScene')?.classList?.add?.('rushing-foe');
      $('triggerPad').classList.remove('favored');
      $('rightPad').classList.remove('favored');
    }
    if (!finish) { if (target.arena && target.battle.plates > 0) plateFx('bare'); window.RIFT_ADVENTURE.foeBreak(target.battle, target.boss); }
    if (target.arena) paintArena();
    if (isPhase) {
      showRingBanner(target.boss.shouts[phase - 1] + ' · ' + (phase === 2 ? _t('提速 · 目标变窄') : _t('高速 · 目标更窄')), phase >= 3 ? '#ff4d7a' : '#ff7849', 0);
      $('ringBanner')?.classList?.add?.('is-phase');
    }
    if (target.isChest) paintChest();
    $('capPaceTxt').style.color = '#ffe066';
    if (!target.rush.intro) return openRush(target);
    const show = target.isChest;
    if (show) { target.rush.intro = D.RING.sharp; $('captureRing').style.setProperty?.('--remaining', '0%'); }
    for (const id of target.arena ? ['triggerPad', 'rightPad'] : ['triggerPad']) $(id).textContent = _t('准备连点');
    $('capPaceTxt').textContent = show ? '' : _t('准备连点');
    $('captureRing').classList.add('waiting');
    if (show) { $('triggerPad').textContent = ''; return showSharp(target); }
    if (isPhase) {
      showIntro(_t('跨阶段！'), target.boss.phases[phase - 1] + '<br>' + (phase === 2 ? _t('提速 · 目标变窄') : _t('高速 · 目标更窄')));
    } else {
      showIntro(!finish ? _t('破防！') : target.battle ? _t('打倒了！') : target.tInfo.hits ? _t('成功！') : _t('到手！'), _t('准备连点'));
    }
    cue('loot');
  }
  function rushPress(target) {
    const r = target.rush;
    if (r.intro > 0 || r.left <= 0) return;
    r.taps++;
    if (target.isChest) shakeChest(r.taps % 4 === 0);
    let hitRes = { dealt: 0, crit: r.taps % 4 === 0 };
    if (target.arena && target.battle && !r.finish) {
      const b = target.battle;
      hitRes = b.rushHit(r.taps % 4 === 0);
      if (!b.hp) r.left = 0;
    }
    if (target.arena) {
      paintArena();
      recoil(hitRes.crit, r.taps % 2 === 1);
      flashSides(r.taps % 2 === 1, hitRes.crit); pulseRing(hitRes.crit); bumpCombo(false, hitRes.crit);
      spawnHitImpact({ dmg: r.finish ? 0 : hitRes.dealt, crit: hitRes.crit, right: r.taps % 2 === 1 });
    } else $('capHitsTxt').innerHTML = '<b>×' + r.taps + '</b>';
    cue('hit'); impact(hitRes.crit ? 55 : 34, hitRes.crit);
  }
  // Rolled once per catch: the goal line shows it before the tapping is over.
  const baseOf = target => target.base ??= captureQuantity(target.itemId, target.level);
  const tapWorth = target => target.def ? perfect ? baseOf(target) : D.found(target.itemId, target.level) : 1;
  // What the taps have earned so far and the next step. Taps from earlier rushes of the same fight count too.
  function rushGoal(target) {
    if (target.boss?.endless) return '×' + target.rush.taps;
    if (!target.rush.finish) return target.rush.taps >= 6 ? _t('回复就绪') : target.rush.taps + '/6';
    const { TAP_STEPS, tapBonus } = window.RIFT_ADVENTURE, taps = (target.taps || 0) + target.rush.taps;
    const won = tapBonus(taps), next = TAP_STEPS[won];
    return [won && _t`奖励 +${won * tapWorth(target)}`, next && taps + '/' + next].filter(Boolean).join(' · ');
  }
  // Every won ring ends here, after the same rapid taps.
  function finishRing(target) {
    const taps = target.taps || 0;
    if (target.battle) return endFight(target, true, () => target.finish ? target.finish(true, capturePace(), taps) : winAmbush(target, taps));
    if (target.finish) return target.finish(true, capturePace(), taps);
    if (target.isChest) return openChest(target, taps);
    catchItem(target, taps);
  }
  // The clock of a battle runs through hit stop and rapid taps, and rests while the fight is out of sight or an opening plays.
  // A boss has to fall within the limit.
  function tickLimit(target, elapsed) {
    const { BOSS_LIMIT } = window.RIFT_ADVENTURE, b = target.battle;
    if (b.hp <= 0) return false;
    b.spent = (b.spent || 0) + elapsed;
    if (!target.boss) return false;
    const limit = target.boss.limit || BOSS_LIMIT, left = Math.max(0, Math.ceil(limit - b.spent / 1000));
    if (left !== target.left) {
      target.left = left;
      const el = $('foeClock');
      if (el) { el.textContent = '⏱ ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); el.classList.toggle('late', left <= Math.min(20, limit / 3)); }
      if (left === 30 && limit > 30) showRingBanner(_t('⏱ 还剩 30 秒'), '#ff7849');
    }
    if (target.boss.grow?.(b.spent / 1000)) {                              // a new ring joins with the next target
      $('captureRing').classList.add('play-' + target.boss.joined.id);
      if (!target.rush) paintArena();
    }
    if (left) return false;
    b.timeUp = true;
    endFight(target, false, () => target.finish(false));
    return true;
  }
  // ---- Pause. target.menu, from whoever started the fight: restart() starts it anew at no cost,
  // quit() leaves without a result (without it, leaving is losing), note: what leaving costs.
  // During `prep` the other screens are open, and the fight waits behind them with the gear it began with.
  let duelSong = '';      // 'prep' while the moves of a knife duel are set, 'duel' in its show
  const songOf = () => duelSong ? duelSong : mainMode === 'rest' || mainMode === 'codex' ? 'diner' : mainMode === 'farm' ? 'farm' : mode === 'capture' && activeTarget?.battle ? activeTarget.boss ? 'boss' : 'fight' : 'explore';
  function lockDock() {
    window.BistroAudio.scene?.(songOf());
    const dock = $('bottomDock'), t = activeTarget, on = mode === 'capture' && !!t?.arena && !t.prep && (t.finish ? ['map', 'hub'].includes(mainMode) : mainMode === 'ar');
    if (!dock || dock.inert === on) return;
    dock.inert = $('btnMe').inert = on;      // the player's pages lead to other diners and event fights dock.classList?.toggle?.('battle-locked', on);
  }
  function pauseFight() {
    const t = activeTarget;
    if (mode !== 'capture' || !t?.arena || t.paused || t.ending) return;
    t.paused = true; cue('tap'); paintPause();
  }
  function paintPause() {
    const t = activeTarget, el = $('pauseCard'), menu = t.menu || {};
    if (!el) return;
    lockDock();
    el.hidden = !t.paused; $('btnPause').hidden = !!t.paused;
    if (!t.paused) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="pause-card" role="dialog" aria-label="${_t('暂停')}"><b>${_t('战斗暂停')}</b>`
      + `<div class="pause-keys"><button class="pill-btn amber" id="pauseGo">${_t('继续')}</button>`
      + (menu.restart ? `<button class="pill-btn" id="pauseAgain">${_t('重来')}</button>` : '')
      + `<button class="pill-btn" id="pausePrep">${_t('整备')}</button><button class="pill-btn danger" id="pauseQuit">${_t('退出')}</button></div>`
      + (window.RIFT_FUN?.book(state).lines.length ? `<button class="pill-btn pause-book" id="pauseBook">${_t('📒 借口录')}</button>` : '')       // the book of excuses, over the pause
      + `<small>${[menu.restart && !t.event ? _t('整备后换上的装备和技能，选「重来」才会生效。') : '', menu.note || ''].filter(Boolean).join('<br>')}</small></div>`;
    const still = go => () => { if (activeTarget === t && t.paused) go(); };
    $('pauseGo').onclick = still(resumeFight);
    if ($('pauseBook')) $('pauseBook').onclick = still(openExcuses);                   // closing it leads back to this pause: the fight stays paused
    $('pausePrep').onclick = still(() => { t.prep = true; lockDock(); openDrawer('trip', 'gear'); });
    if (menu.restart) $('pauseAgain').onclick = still(() => { t.leave(); menu.restart(); });
    let sure = false;                                                        // leaving takes a second tap
    $('pauseQuit').onclick = still(() => {
      if (!sure) { sure = true; $('pauseQuit').textContent = _t('再点一次'); return; }
      if (menu.quit) { t.leave(); return menu.quit(); }
      if (t.finish) return t.finish(false);
      cancelAnimationFrame(capRaf); loseAmbush(t.enemy); lockDock();
    });
  }
  // The countdown runs again, so nobody is thrown into the middle of a turn.
  function resumeFight() {
    const t = activeTarget;
    t.paused = t.prep = false; paintPause();
    if (!D.RING.ready) return;
    t.intro = D.RING.ready; t.count = 0; $('captureRing').classList.add('waiting');
  }
  // Poison drains the health bars bit by bit. True when it ended the fight.
  function tickVenom(target, seconds) {
    const b = target.battle;
    if (!(b?.venom > 0)) return false;
    const gone = window.RIFT_ADVENTURE.venomTick(b, seconds), step = Math.ceil(b.venom * 4);
    if (gone) { cue('miss'); impact([60, 30, 60], true); }
    if (gone || step !== target.venomStep) { target.venomStep = step; paintScore(); }
    if (b.hp > 0 && b.lives > 0) return false;
    if (b.hp <= 0) finishRing(target); else endFight(target, false, () => target.finish(false));
    return true;
  }
  function tickRush(target, elapsed) {
    const r = target.rush;
    if (r.intro > 0) { if ((r.intro -= Math.min(250, elapsed)) <= 0) openRush(target); else if (target.isChest) tickSharp(target); return; }
    r.left -= elapsed;
    const tenth = Math.max(0, Math.ceil(r.left / 100));
    if (tenth !== r.tenth) {
      r.tenth = tenth;
      $('capPaceTxt').textContent = (tenth / 10).toFixed(1) + ' s · ' + rushGoal(target);
      $('captureRing').style.setProperty?.('--remaining', (r.left / r.duration * 100) + '%');
    }
    if (r.left > 0) return;
    target.taps = (target.taps || 0) + r.taps;
    target.rush = null;
    if (r.phase > 1 && $('ringBanner')) { clearTimeout(ringBannerTimer); $('ringBanner').classList.remove('is-phase'); $('ringBanner').hidden = true; }
    if (r.finish || !target.battle.hp) return finishRing(target);
    if (r.taps >= 6 && !target.boss?.endless) { target.battle.heal(1); target.battle.guard = Math.max(target.battle.guard, 1); }
    $('captureRing').classList.remove('rushing', 'phase-rush', 'phase-3');
    $('arenaScene')?.classList?.remove?.('rushing-foe');
    $('triggerPad').innerHTML = attackLabel(false);
    $('rightPad').innerHTML = attackLabel(true);
    paintScore(); paintRing(); paintPace();
  }
  function pressCapture(right = false) {
    if (mode !== 'capture' || activeTarget.paused || activeTarget.ending) return;
    if (capHoldUntil || activeTarget.intro > 0 || activeTarget.rush?.intro > 0) return void window.BistroAudio.touch?.();
    if (activeTarget.lock > 0) return void window.BistroAudio.touch?.();      // the fun week: he is choking on the water, both keys are locked
    if (activeTarget.rush) return rushPress(activeTarget);
    judgeCaptureTap(capAngle, right);
  }

  // The two keys of a fight on a computer; the settings change them. Space, F and J work as before, unless one was given away.
  const KEYS_STORE = 'rift_keys_v1', KEYS_BASE = { left: 'ArrowLeft', right: 'ArrowRight' };
  let fightKeys = { ...KEYS_BASE }, keyWaiting = '';
  try { Object.assign(fightKeys, JSON.parse(localStorage.getItem(KEYS_STORE))); } catch {}
  const KEY_SIGNS = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\' };
  const keyName = code => code === 'Space' ? _t('空格') : KEY_SIGNS[code] || String(code).replace(/^(Key|Digit|Numpad)/, '').replace(/[<>&"]/g, '');
  const sideMark = right => window.RIFT_DESKTOP ? keyName(right ? fightKeys.right : fightKeys.left) : right ? 'R' : 'L';
  // false: the left key, true: the right one, null: not a key of the fight.
  const sideOfKey = code => code === fightKeys.left ? false : code === fightKeys.right ? true : code === 'KeyJ' ? true : code === 'KeyF' || code === 'Space' ? false : null;
  function keySettings(card) {
    const box = document.createElement('div');
    box.className = 'key-set';
    const draw = () => {
      box.innerHTML = [['left', _t('左击按键')], ['right', _t('右击按键')]].map(([side, label]) => `<div class="gm-row"><strong>${label}</strong><button type="button" class="pill-btn" data-key-side="${side}">${keyWaiting === side ? _t('请按一个键…') : keyName(fightKeys[side])}</button></div>`).join('')
        + `<div class="gm-row"><span class="gm-hint">${_t('空格和 F 也是左击，J 也是右击。改键时按 Esc 取消。')}</span><button type="button" class="pill-btn" data-key-side="">${_t('恢复默认')}</button></div>`;
      box.querySelectorAll('[data-key-side]').forEach(b => { b.onclick = () => { const side = b.dataset.keySide; if (!side) keepKeys({ ...KEYS_BASE }); keyWaiting = side; draw(); }; });
    };
    const keepKeys = next => {
      fightKeys = next; try { localStorage.setItem(KEYS_STORE, JSON.stringify(next)); } catch {}
      if (mode === 'capture' && activeTarget?.arena && $('rightPad')) showHandBonus();      // the fight under the settings names the new key
    };
    const take = e => {
      if (!box.isConnected || !$('accountModal').classList.contains('open')) { keyWaiting = ''; window.removeEventListener('keydown', take, true); return; }
      if (!keyWaiting || /^(Shift|Control|Alt|Meta|Tab|Enter|NumpadEnter|CapsLock|F\d)/.test(e.code) || !e.code) return;
      e.preventDefault(); e.stopPropagation();
      if (e.code !== 'Escape') {
        const other = keyWaiting === 'left' ? 'right' : 'left';
        keepKeys({ ...fightKeys, [keyWaiting]: e.code, ...(fightKeys[other] === e.code ? { [other]: fightKeys[keyWaiting] } : {}) });
      }
      keyWaiting = '';
      draw();
    };
    keyWaiting = '';
    draw();
    card.prepend(box);
    window.addEventListener('keydown', take, true);
  }
  function attackLabel(right) {
    return (right ? _t('右击') : _t('左击')) + '<small>' + sideMark(right) + '</small>';
  }
  // The midpoint of the highlighted arc decides the bonus, including arcs crossing zero.
  const rightBonus = () => (capTargetDeg + captureSpan() / 2) % 360 < 180;
  const rollArcZone = () => {
    if (!activeTarget?.arena || activeTarget.boss?.fun) return;
    // A boss of colours: the colour says which key, not the side of the ring.
    if (hasGame(activeTarget.boss, 'colour')) { activeTarget.arcZone = Math.random() < .1 ? 'purple' : Math.random() < .5 ? 'right' : 'left'; return; }
    activeTarget.arcZone = Math.random() < .22 ? 'purple' : (rightBonus() ? 'right' : 'left');
  };
  const zoneColor = zone => zone === 'purple' ? '#c85cff' : zone === 'right' ? '#ff7849' : '#3ce8ff';
  function showHandBonus() {
    if (activeTarget?.boss?.fun) return;                                    // both keys do the same
    const zone = activeTarget?.arena ? (activeTarget.arcZone || (rightBonus() ? 'right' : 'left')) : (rightBonus() ? 'right' : 'left');
    const isPurple = zone === 'purple', right = zone === 'right';
    for (const [id, side] of [['triggerPad', false], ['rightPad', true]]) {
      const el = $(id), on = !activeTarget?.boss?.blind && (isPurple || right === side);
      el.classList.toggle('favored', on);
      el.classList.toggle('purple-zone', isPurple && on);
      const tip = el.querySelector('small');
      changeText(tip, isPurple && on ? _t('万能 +5') : on ? hasGame(activeTarget?.boss, 'colour') ? _t('同色 +5') : _t('方位 +5') : sideMark(side));
    }
    if (activeTarget?.arena) {
      const col = zoneColor(zone);
      const arcEl = $('capArc'), ringEl = $('captureRing');
      if (arcEl && arcEl.getAttribute?.('stroke') !== col) arcEl.setAttribute('stroke', col);
      if (ringEl) ringEl.style?.setProperty?.('--rc', col);
    }
  }
  function startCapture(target) {
    perfect=true;
    mode = 'capture';
    setScanPadVisible(false);
    activeTarget = target;
    target.weapon = state.gear?.weapon || 0;                              // changes made during a pause wait for the next fight
    capAngle = Math.random() * 360; capDir = 1; capTargetDeg = Math.random() * 360;
    rollArcZone();
    capHits = 0; capStab = 100; capCombo = 0; capMaxCombo = 0; capHoldUntil = 0;
    if (target.isChest) target.turns = [];                                 // each turn of the lock: was it in the bright middle
    else if (!target.battle) { const full = target.tInfo.fullHits || target.tInfo.hits; target.tInfo = { ...target.tInfo, fullHits: full, hits: D.ringHits(full, Math.max(state.exploreLv, target.level || 1)) }; }
    capTravel = 0; capLaps = 0; capMissed = false;
    if (target.boss?.play) { if (!target.boss.endless) target.battle.plates = target.boss.plates; placeArc(); }
    else if (target.boss?.fun) placeFun();
    const t = target.tInfo;
    // A battle has its own stage; finds, chests and field work are one large ring with the picture and the progress in it.
    const what = target.battle ? target.enemy.name : target.job ? t.name : target.isChest ? _t('🔐 撬锁 · ') + t.name : _t`${D.rarity(t.id)}素材 · ${target.def.shape.length} 格`;
    const thing = target.battle ? '<span class="exp-icon">' + target.enemy.icon + '</span>' : target.job ? '<span class="exp-icon">' + target.job.icon + '</span>' : target.isChest ? '<span id="ringChest" class="ring-chest"><i class="chest-rays" aria-hidden="true"></i>' + D.chestPic('shut') + '</span>' : itemArtHtml(target.def);
    const lines = '<div class="cap-line"><span class="cap-lives" id="capLives" role="img"></span><span class="cap-pace" id="capPaceTxt"></span></div>';
    const face = `
          <svg viewBox="0 0 360 360" aria-hidden="true">
            <circle cx="180" cy="184" r="174" fill="#4a2c22" opacity=".45"/>
            <circle cx="180" cy="180" r="174" fill="#2f1f29" stroke="#4a2c22" stroke-width="6"/>
            <circle id="capTrack" cx="180" cy="180" r="146" fill="none" stroke="#4a313e" stroke-width="42"/>
            <circle cx="180" cy="180" r="146" fill="none" stroke="#694a50" stroke-width="6" stroke-linecap="round" stroke-dasharray="0 25.48"/>
            ${target.arena ? `</svg>${lightHtml}<svg class="ring-top" viewBox="0 0 360 360" aria-hidden="true">` : ''}<g id="capFake" fill="none"></g>
            <path id="capArcEdge" fill="none" stroke="#4a2c22" stroke-width="50" stroke-linecap="butt"/>
            <path id="capArc" fill="none" stroke="${t.color}" stroke-width="42" stroke-linecap="butt"/>
            <path id="capArcCandy" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="42" stroke-linecap="butt" stroke-dasharray="11 11"/>
            <path id="capCore" fill="none" stroke="#fffdd0" stroke-width="49"/>
            <circle cx="180" cy="180" r="117" fill="#241720" stroke="#c88d4e" stroke-width="5"/>
            <circle cx="180" cy="180" r="104" fill="none" stroke="#ffcf70" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
          </svg>`;
    const hands = `<i class="tap-el" aria-hidden="true"></i><i class="tap-el" aria-hidden="true"></i><i class="tap-fx" aria-hidden="true"></i><i class="tap-fx" aria-hidden="true"></i>
          <svg class="cap-hand" id="capNeedle" viewBox="0 0 360 360" aria-hidden="true"><path d="M180 -4 V72" stroke="#4a2c22" stroke-width="9"/><path d="M180 -2 V70" stroke="#fff" stroke-width="3.5"/></svg>
          <div class="cap-hand" id="capFace" aria-hidden="true"><i class="tap-face" id="capPoint"></i></div>`;

    // The foe's health: a thick raised band around the numbers. What a hit takes off turns yellow first, then drains.
    const foeRing = `
          <svg class="enemy-hp-ring" id="enemyHpRing" viewBox="0 0 360 360" aria-hidden="true">
            <defs>
              <linearGradient id="hpRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b0"/><stop offset=".5" stop-color="#c88d4e"/><stop offset="1" stop-color="#6b4026"/></linearGradient>
              <linearGradient id="hpRimIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4026"/><stop offset="1" stop-color="#ffdf9e"/></linearGradient>
              <linearGradient id="hpFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb3a0"/><stop offset=".5" stop-color="#ff7d6b"/><stop offset="1" stop-color="#f4574f"/></linearGradient>
            </defs>
            <circle cx="180" cy="180" r="105" fill="none" stroke="#120a12" stroke-width="28"/>
            <circle cx="180" cy="180" r="105" fill="none" stroke="#3a2430" stroke-width="20"/>
            <g transform="rotate(-90 180 180)" fill="none">
              <circle class="hp-ghost" id="enemyGhost" cx="180" cy="180" r="105" pathLength="100" stroke-width="20"/>
              <circle class="hp-now" cx="180" cy="180" r="105" pathLength="100" stroke-width="20"/>
              <circle class="hp-shade" cx="180" cy="180" r="97.5" pathLength="100" stroke-width="5"/>
              <circle class="hp-gloss" cx="180" cy="180" r="110.5" pathLength="100" stroke-width="4"/>
            </g>
            <circle cx="180" cy="180" r="117" fill="none" stroke="url(#hpRim)" stroke-width="4"/>
            <circle cx="180" cy="180" r="93" fill="none" stroke="url(#hpRimIn)" stroke-width="3"/>
          </svg><div class="hp-tip" id="hpTip" aria-hidden="true"><i></i></div>`;
    // One's own state, the same on both sides of the ring: silver shield on top, health below it.
    const vital = side => `<div class="vital ${side}" ${side === 'left' ? 'id="vitalBar" role="img"' : 'aria-hidden="true"'}><b class="v-num v-guard-num"></b><div class="v-tube"><div class="v-cell v-guard"></div><div class="v-cell v-life"><i class="v-ghost"></i><i class="v-fill"></i></div></div><b class="v-num v-life-num"></b>${chips('red', 4)}</div>`;

    captureStage().innerHTML = target.arena ? `
      <div class="capture-wrap arena${target.boss?.fun ? ' fun' : ''}" style="--rc:${t.color}">
        <div class="arena-scene ${target.boss ? 'giant' : ''}" data-boss="${target.boss ? target.boss.key : ''}" id="arenaScene">
          <div class="foe-corners">
            <div class="foe-corner left">
              <div class="foe-title"><b>${target.enemy.name}</b><small id="enemyPhase"></small></div>
              <div class="foe-icons" id="foeBuffs"></div>
            </div>
            <div class="foe-corner right">
              <div class="foe-tools">${target.boss ? `<div class="foe-clock" id="foeClock" role="timer">⏱ ${target.boss.limit ? Math.floor(target.boss.limit / 60) + ':' + String(target.boss.limit % 60).padStart(2, '0') : '2:00'}</div>` : ''}<button class="pause-key" id="btnPause" aria-label="${_t('暂停')}"><i></i></button></div>
              <div class="foe-icons" id="foeDebuffs"></div>
            </div>
          </div>
          <div class="arena-foe-stage">
            <div class="arena-foe-shadow" aria-hidden="true"></div>
            <div id="arenaFoe" class="exp-icon">${target.enemy.icon}</div>
            ${target.boss?.fun ? `<div class="foe-say" id="foeSay" aria-hidden="true">${window.RIFT_FUN.say(target.boss, 'start')}</div>` : ''}
          </div>
          <div class="arena-vfx" id="arenaVfx"></div>
          ${ironHtml}
          <div class="arena-banner-slot"><div class="ring-banner" id="ringBanner" role="status" hidden></div></div>
          <div class="heat-word" id="heatWord" aria-hidden="true"></div>
        </div>
        <div class="arena-ring-deck"><svg class="wing-console-svg" viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="wingGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1c1726"/><stop offset="100%" stop-color="#14101c"/></linearGradient></defs><path d="M 0 -16 Q 200 58 400 -16 L 400 178 Q 310 170 200 170 Q 90 170 0 178 Z" fill="url(#wingGrad)"/><path d="M 0 -16 Q 200 58 400 -16" fill="none" stroke="#b99364" stroke-width="2" stroke-opacity=".75"/><path d="M 0 178 Q 90 170 200 170 Q 310 170 400 178" fill="none" stroke="#b99364" stroke-width="1.8" stroke-opacity=".75"/></svg>${vital('left')}${vital('right')}${target.boss?.fun ? funTubes(target.boss) : ''}
          ${heatHtml()}
          <div class="ring-stage${target.boss?.fun ? ' play-fun' : target.boss?.endless ? ' endless play-' + target.boss.games.join(' play-') : target.boss?.play ? ' play-' + target.boss.play + (target.boss.also ? ' play-' + target.boss.also.play : '') : ''}" id="captureRing"><i class="glow out" aria-hidden="true"></i><div class="outer-charge-ring" id="outerChargeRing" aria-hidden="true"></div>${face}${foeRing}
            <div class="ring-center">${target.boss?.fun ? '<div class="fun-dial" id="funDial" aria-hidden="true"></div>' : ''}<div class="arena-meter"><span class="center-hp" id="enemyLife"></span><strong id="arenaCombo"></strong></div></div>${chips('red', 10)}${hands}${tipHtml}<div class="ring-intro" id="ringIntro" role="status" hidden></div>
          </div>
        </div>
        <div class="cap-line"><span class="cap-pace" id="capPaceTxt">${target.boss?.fun ? target.boss.tip : ''}</span></div>
        <div class="arena-keys"><button class="trigger-pad" id="triggerPad">${attackLabel(false)}</button><button class="trigger-pad" id="rightPad">${attackLabel(true)}</button></div>
        <div class="pause-veil" id="pauseCard" hidden></div>
        <div class="end-show" id="endShow" role="img" hidden></div>
      </div>
    ` : `
      <div class="capture-wrap calm" style="--rc:${t.color}">
        <div class="cap-stats" id="capName"><span>${what}</span>${target.isChest ? `<small>${_t('3 次精准可连点')}</small>` : ''}</div>
        <div class="ring-stage" id="captureRing">${face}
          <div class="ring-center">${thing}</div><div class="cap-progress" id="capHitsTxt"></div>${hands}<div class="ring-intro" id="ringIntro" role="status" hidden></div>
        </div>
        ${lines}
        ${target.battle ? '<div class="skill-row" id="capSkills"></div>' : ''}
        <button class="trigger-pad" id="triggerPad">${target.job ? target.job.action : target.battle ? _t('出手！') : target.isChest ? _t('撬锁！') : _t('抓住！')}</button>
      </div>
    `;
    ringKey = null;
    paintRing(); paintPace(); paintScore();
    setFaceExpr(defaultFaceExpr());
    if (target.arena) $('btnPause').onclick = () => { if (activeTarget === target) pauseFight(); };
    lockDock();
    function bindKey(id, right) {
      const button = $(id), fire = () => {
        if (activeTarget === target && !document.hidden && mainMode === origin &&
            !$('drawer').classList.contains('open') && !$('accountModal').classList.contains('open')) pressCapture(right);
      };
      window.BistroAudio.tapPad(button, fire, true, target.arena);
      button.onpointerdown = e => {
        if (e.button !== 0) return;
        e.preventDefault();
        if (e.isPrimary || target.arena) fire(); else window.BistroAudio.touch?.();   // a second thumb on a single key does not count, but it is felt
      };
    }
    const origin = mainMode;
    bindKey('triggerPad', false);
    if (target.arena) bindKey('rightPad', true);

    const straight = !target.battle && !t.hits;                          // nothing left to aim at: the rapid taps start at once
    target.intro = straight ? 0 : D.RING.ready; target.count = 0;
    if (straight) beginRush(target, true);
    if (target.intro) { $('captureRing').classList.add('waiting'); tickIntro(target, 0); }
    let last = performance.now(), lastLaps = 0; target.step = loop;
    if (target.arena && typeof Image !== 'undefined') endPics ||= ['end-back', 'end-' + endLang()].map(name => Object.assign(new Image(), { src: `./art/${name}.webp` }));
    function loop(now) {
      if (mode !== 'capture' || activeTarget !== target) return;
      if (target.arena) { const g = target.gauge ||= { at: 0, n: 0, ms: 0, late: 0 }, gap = now - g.at; g.at = now; if (gap > 0 && gap < 500) { g.n++; g.ms += gap; if (gap > 25) g.late++; } }
      if (document.hidden || mainMode !== origin || $('drawer').classList.contains('open') || $('accountModal').classList.contains('open') || target.paused) { last = now; capRaf = requestAnimationFrame(loop); return; }   // out of sight: the fight waits
      if (target.ending) {
        target.ending.left -= Math.max(0, Math.min(250, now - last)); last = now;
        if (target.ending.left <= 0) return target.ending.go();
        if (target.ending.left <= END_OUT && !target.ending.out) { target.ending.out = true; leaveEnd(); }
        capRaf = requestAnimationFrame(loop);
        return;
      }
      if (target.intro > 0) {
        tickIntro(target, Math.max(0, now - last)); last = now;
        capRaf = requestAnimationFrame(loop);
        return;
      }
      if (target.battle && !(target.rush?.intro > 0) && tickLimit(target, Math.max(0, Math.min(250, now - last)))) return;
      if (target.rush) {
        tickRush(target, Math.max(0, now - last)); last = now;
        if (activeTarget === target && !target.ending) capRaf = requestAnimationFrame(loop);
        return;
      }
      if (capHoldUntil) {
        last = now;
        if (now >= capHoldUntil) {
          capHoldUntil = 0; lastLaps = 0;
          const b = activeTarget.battle;
          const cleared = b ? b.hp <= 0 : capHits >= t.hits;
          if ((cleared && !target.boss && !(target.turns && !allSharp(target))) ||
              (!cleared && target.arena && b.lives > 0 && target.breakNow)) {
            target.breakNow = false;
            const breakPhase = !cleared ? (target.breakPhase || 0) : 0;
            target.breakPhase = 0;
            beginRush(target, cleared, breakPhase);
            capRaf = requestAnimationFrame(loop);
            return;
          }
          if (cleared) {
            return finishRing(target);
          }
          if (b ? b.lives <= 0 : capStab <= 0) {
            if (b) return endFight(target, false, () => target.finish ? target.finish(false) : loseAmbush(target.enemy));
            if (target.finish) return target.finish(false);
            if (activeTarget.isChest) { restoreExploration(); toast(_t('撬锁失败，宝箱锁死坍缩')); return; }
            mode = 'idle'; setScanPadVisible(true);
            $('stageBox').innerHTML = _t`<div class="scan-hint">信号消散了……点下方 SCAN 重新扫描</div>`;
            toast(_t('捕获失稳，信号逃逸')); updateLensHud();
            return;
          }
          paintRing();
        }
        capRaf = requestAnimationFrame(loop);
        return;
      }
      // Never fast-forward across a target after a stalled frame or a suspended tab.
      const dt = Math.max(0, Math.min(1 / 30, (now - last) / 1000)); last = now;
      const acceleration = 1 + Math.min(capHits, t.hits - 1) * (t.accel || 0);
      target.clock = (target.clock || 0) + dt;
      if (target.boss?.fun) {                                              // the fun week: the speed comes from his breath. The pointer and the clock go on, whatever the keys do
        const speed = target.boss.at(target.clock);
        capAngle = (capAngle + capDir * speed * dt + 360) % 360;
        if (target.lock > 0) { target.lock = Math.max(0, target.lock - dt); funKeys(target); }
        funLook(target, speed < target.boss.top * .4);
        paintRing();
        capRaf = requestAnimationFrame(loop);
        return;
      }
      const c = target.clock * (target.boss?.flow || 1), wild = hasGame(target.boss, 'wild');
      const tide = !target.boss ? 1 : 1 + target.boss.tide * (wild ? .62 * Math.sin(c * 2.1) + .38 * Math.sin(c * 5.3 + 1.7) : Math.sin(c * 2.6));
      target.tide = tide;
      if (wild) { const ring = $('captureRing').classList; ring.toggle('surge', tide > 1.2); ring.toggle('slack', tide < .8); }
      const turn = (target.boss ? bossTurn(target.boss, target.battle, tide) : t.speed * acceleration * tide * (target.battle?.speed() || 1) * 115) * dt;
      capAngle = (capAngle + capDir * turn + 360) % 360;
      capTravel += turn;
      if (target.boss && capTravel >= 720) { judgeBattle(false, false, false, true); capRaf = requestAnimationFrame(loop); return; }
      if (target.boss?.play) moveArcs(target, dt, turn);
      if (target.arena) coolFire(target, dt);
      if (target.boss && tickVenom(target, dt)) return;
      // Veiled: the arc is seen for a moment after each press, and again after a full lap without one.
      if (target.boss?.veil) $('captureRing').classList.toggle('veiled', capTravel > target.boss.veil && capTravel < 360);
      // Between taps the score only changes at a full missed revolution.
      paintRing();
      const laps = Math.floor(Math.max(0, capTravel - (target.boss ? 0 : ringKey.span)) / 360);
      if (laps !== lastLaps) { lastLaps = laps; paintPace(); }
      capRaf = requestAnimationFrame(loop);
    }
    capRaf = requestAnimationFrame(loop);
  }

  function judgeCaptureTap(angle = capAngle, right = false) {
    if (mode !== 'capture') return;
    if (capHoldUntil || activeTarget.rush) return;
    const t = activeTarget.tInfo;
    // Hold the exact painted arc and sample across the result flash.
    capAngle = angle;
    const diff = (angle - capTargetDeg + 360) % 360;
    const hit = diff <= captureSpan();
    if (activeTarget.boss?.fun) return judgeFun(hit);
    if (activeTarget.battle) return judgeBattle(hit, hit && Math.abs(diff - captureSpan() / 2) <= captureSpan() * activeTarget.battle.core() / 2, right);
    if (!hit || capTravel>720 || Math.abs(diff-captureSpan()/2)>captureSpan()*.2) perfect=false;
    capHoldUntil = performance.now() + 115;
    const sharp = hit && Math.abs(diff - captureSpan() / 2) <= captureSpan() * coreShare() / 2;
    if (hit) {
      const crit = !activeTarget.job && !activeTarget.isChest && Math.random() < 0.15;
      capLaps += Math.floor(Math.max(0, capTravel - captureSpan()) / 360); capTravel = 0;
      capHits = Math.min(t.hits, capHits + (crit ? 2 : 1));
      if (activeTarget.isChest) turnLock(sharp);
      capCombo++; capMaxCombo = Math.max(capMaxCombo, capCombo); capDir *= -1;
      if (t.near) { const far = t.near[0] + Math.random() * (t.near[1] - t.near[0]); capTargetDeg = (capAngle + (capDir > 0 ? far : 360 - far - captureSpan())) % 360; }
      else capTargetDeg = (capAngle + 95 + Math.random() * 140) % 360;
      if (crit) {
        tapReact(angle, 'crit');
        const badge = document.createElement('div');
        badge.className = 'crit-flash';
        badge.textContent = _t('⚡ 暴击！进度 +2');
        $('capName')?.appendChild(badge);
        setTimeout(() => badge.remove(), 750);
        cue('loot'); impact([55, 22, 85], true);
      } else {
        tapReact(angle, sharp ? 'sharp' : 'plain');
        cue('hit'); impact(42);
      }
    } else {
      tapReact(angle, 'miss');
      capMissed = true;
      if (activeTarget.isChest) activeTarget.slipped = true;
      capCombo = 0;
      capStab = Math.max(0, capStab - 34);
      cue('miss'); impact([60, 30, 60], true);
    }
    paintPace(); paintScore();
  }

  // A battle: every press deals or takes damage, and runs of presses set off skills.
  function recoil(heavy, right = false) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const foe = activeTarget.arena ? $('arenaFoe') : $('captureRing').querySelector('.exp-icon');
    activeTarget.kick?.cancel();
    const dx = (right ? -1 : 1) * (heavy ? 12 : 6), rot = (right ? -1 : 1) * (heavy ? 5 : 2.5);
    activeTarget.kick = foe?.animate?.([
      { transform: 'none' },
      { transform: `translate(${dx}px,-6px) rotate(${rot}deg) scale(${heavy ? '1.14,0.86' : '1.07,0.93'})`, offset: .22 },
      ...(heavy && activeTarget.arena ? [{ transform: `translate(${dx}px,-6px) rotate(${rot}deg) scale(1.14,0.86)`, offset: .55 }] : []),     // held for a moment: the hit has weight; the pointer never stops
      { transform: 'none' }
    ], heavy ? activeTarget.arena ? 270 : 190 : 120);
  }
  // The fun week: a hit counts and the next arc is put ahead; a miss locks both keys for a second while the pointer and the clock go on.
  // There is no pause of the pointer after a press (capHoldUntil), and nothing but the hits and the time of the last one is kept.
  function judgeFun(hit) {
    const t = activeTarget, b = t.battle, boss = t.boss, deg = capAngle;
    b.funPresses++;
    if (!hit) {
      t.lock = boss.lock; funKeys(t); funSay(t, 'miss');
      tapReact(deg, 'miss'); tipPop(deg, _t('呛到水'), 'miss'); cue('miss'); impact([60, 30, 60], true);
      return;
    }
    b.funHits++; b.funLast = Math.min(boss.limit * 1000, Math.round(b.spent || 0));
    placeFun();
    tapReact(deg, 'plain'); cue('hit'); impact(42);
    paintScore();
    if (b.funHits >= boss.need) endFight(t, true, () => t.finish(true));
    else funSay(t, b.funHits === 1 ? 'hit' : 'hit2');
  }
  function judgeBattle(hit, sharp, right = false, late = false) {
    const was = activeTarget.battle.combo, deg = capAngle;
    const b = activeTarget.battle, phase = bossPhase(b), foe = activeTarget.boss?.play ? activeTarget.boss : null, fake = activeTarget.fake;
    const zone = activeTarget.arena ? (activeTarget.arcZone || (rightBonus() ? 'right' : 'left')) : null;
    const decoy = !!fake && !hit && !late && (capAngle - fake.deg + 360) % 360 <= fake.span;
    const r = foe ? window.RIFT_ADVENTURE.foePress(b, foe, { hit, sharp, right, zone, decoy, late }) : b.press(hit, sharp, right, zone);
    if (foe) { hit = r.hit; sharp = sharp && hit; }                        // the boss may have turned the press down
    if (decoy) activeTarget.fake = null;
    const matched = activeTarget.arena && hit && (zone === 'purple' || (zone === 'right') === right);
    capLaps += hit ? Math.floor(Math.max(0, capTravel - captureSpan()) / 360) : 0;
    const names = r.fired.map(id => window.RIFT_ADVENTURE.SKILLS[id].name);
    if (activeTarget.arena) {
      b.alternating = hit ? (b.lastRight !== right ? (b.alternating || 0) + 1 : 1) : 0;
      b.lastRight = right;
      if (matched) b.hurt(window.RIFT_ADVENTURE.ATTACK.side);
      if (b.alternating === 3) {
        b.hurt(window.RIFT_ADVENTURE.ATTACK.weave); b.alternating = 0;
        names.push(_t('交替连斩'));
      }
      r.dealt = b.dealt;
    }
    if (activeTarget.boss && bossPhase(b) !== phase) {
      activeTarget.breakNow = true;
      if (!activeTarget.boss.endless) activeTarget.breakPhase = bossPhase(b);
    }
    b.fired = r.fired;
    // Only freeze the judged frame. Skill names and damage outlive hit stop.
    const isCrit = !!(r.crit || sharp);
    const heavy = isCrit || names.length > 0;
    capHoldUntil = performance.now() + (heavy ? 72 : 48);
    const kind = r.parried ? 'parry' : !hit ? r.saved ? 'held' : 'miss' : r.crit ? 'crit' : r.note === 'crack' ? 'crack' : sharp ? 'sharp' : 'plain';
    tapReact(deg, kind, r.reacts?.length ? r.reacts.at(-1).split('+') : r.tasted ? [r.tasted] : []);
    if (hit) {
      capTravel = 0; capHits++;
      // Each boss has its own rhythm of turns and distances.
      const { boss } = activeTarget;
      if (!boss || boss.turns(phase, capHits)) capDir *= -1;
      // Place the next arc ahead in the NEW direction, with a clear gap after the press.
      placeArc();
    } else { capMissed = true; if (activeTarget.boss) capTravel = 0; }
    let vfxFired = false;
    if (r.chargeFull) noteGuide('break');
    if (r.fired?.length) noteGuide('skill_fire');
    if (activeTarget.battle) noteBest('combo', activeTarget.battle.maxCombo || 0);
    if (r.reacts?.length) noteGuide('react');
    const react = r.reacts?.length ? window.RIFT_ADVENTURE.REACTIONS[r.reacts.at(-1)].name : '';
    const word = { bare: [_t('💥 铁甲全碎！伤害大增'), '#ffcf54'], mend: [_t('⛓️ 铁甲复原了'), '#c3cfdb'], fake: [_t('🌿 绿色是假的，被反击！'), '#9be88f'], counter: [_t('🐾 按空了，被反击！'), '#ff7a6b'], clash: [_t('☠️ 颜色不对，中毒了！'), '#c78bff'] }[r.note];
    if (word && !r.chargeFull && activeTarget.arena) {
      showRingBanner(...word);
      if (r.note === 'bare') window.BistroAudio.skillFx?.('slash'); else if (r.note !== 'mend') triggerArenaVfx('debuff');
      if (r.note !== 'mend') vfxFired = true;
    } else if (r.chargeFull && activeTarget.arena) {
      activeTarget.breakNow = true;
      showRingBanner(_t('⚡ 蓄力满槽\n破防连打！'), '#ffe066');
      triggerArenaVfx('charge'); vfxFired = true;
    } else if (r.chargeFired && activeTarget.arena) {
      showRingBanner(_t('🌊 蓄力爆发！') + (names.length ? '\n' + firedText(names) : ''), '#79f2ff');
      triggerArenaVfx('charge'); vfxFired = true;
    } else if (r.all && activeTarget.arena) {
      showRingBanner(_t`🎆 全部触发！` + '\n' + firedText(names), '#ffd35c');
      triggerArenaVfx('react'); vfxFired = true;
    } else if (react && activeTarget.arena) {
      showRingBanner(_t`💥 ${react}！` + (names.length ? '\n' + firedText(names) : ''), '#ff9ad5');
      triggerArenaVfx('react'); vfxFired = true;
    } else if (names.length && activeTarget.arena) {
      showRingBanner('⚡ ' + firedText(names), '#ffe066');
      triggerArenaVfx(r.fired.length ? vfxKindForSkill(r.fired[0]) : 'slash'); vfxFired = true;
    } else if (r.parried && activeTarget.arena) {
      showRingBanner(_t('⚔️ 弹反成功！'), '#79f2d0');
      triggerArenaVfx('shield'); vfxFired = true;
    } else if (r.crit && activeTarget.arena) {
      triggerArenaVfx('crit'); vfxFired = true;
    }
    if (activeTarget.arena && ['crack', 'bare', 'mend'].includes(r.note)) plateFx(r.note);
    if (hit) recoil(heavy, right);
    // The damage flies over the foe; what the press came to stands above the pointer for a moment (pressFx).
    if (hit) spawnHitImpact({ dmg: r.dealt, crit: isCrit, parry: r.parried, right, note: r.note === 'crack' ? _t('碎甲 ') : '' });
    else if (r.parried) { recoil(false, right); spawnHitImpact({ dmg: r.dealt, parry: true, right }); }
    else spawnHitImpact({ miss: true });
    if (hit) window.BistroAudio.strike(b.combo, heavy);
    cue(names.length ? 'upgrade' : hit ? isCrit ? 'loot' : 'hit' : 'miss');
    impact(vfxFired ? 0 : hit ? (isCrit ? [55, 24, 90] : 45) : [60, 30, 60], vfxFired ? 'heavy' : (!hit || isCrit));
    paintPace(); paintScore();
    if (activeTarget?.arena) pressFx({ kind, hit, crit: hit && !!r.crit, sharp, parried: r.parried, right, was, deg, now: b.combo });
  }

  window.addEventListener('keydown', e => {
    const right = sideOfKey(e.code);
    if (right === null || e.ctrlKey || e.metaKey || e.altKey || mode !== 'capture' || !(activeTarget?.finish ? ['map','hub'].includes(mainMode) : mainMode === 'ar')) return;
    // Not while something is typed or a window lies over the fight.
    if (/^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '') || $('drawer').classList.contains('open') || document.querySelector('.merchant-modal.open,.ask-modal.open')) return;
    e.preventDefault();
    if (!e.repeat) pressCapture(activeTarget.arena ? right : false);          // a key held down is one press
  });

