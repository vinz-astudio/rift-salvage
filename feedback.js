var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Local synthesis keeps the score and effects available offline.
window.BistroAudio = (() => {
  const key = 'rift_feedback_v1';
  const prefs = { music: true, effects: true, shake: true, vibration: true };
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    for (const k of Object.keys(prefs)) if (typeof saved[k] === 'boolean') prefs[k] = saved[k];
  } catch {}
  let ctx, fx, music, loop, entered = false;
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const cues = {
    tap: [74], scan: [52, 59, 64, 71], hit: [76, 83], miss: [45, 38],
    loot: [67, 71, 74, 79], coin: [83, 88], make: [60, 67, 72, 76],
    upgrade: [62, 66, 69, 74, 81], cook: [72, 76, 79, 83, 84]
  };

  // Three movements, 48 bars at 96 BPM. Each pluck fades to zero before the loop seam.
  function score() {
    const rate = 22050, beat = 60 / 96;
    const buffer = ctx.createBuffer(1, rate * 120, rate);
    const samples = buffer.getChannelData(0);
    function pluck(start, note, duration, level) {
      const offset = Math.round(start * beat * rate);
      const length = Math.floor(duration * beat * rate);
      const step = 2 * Math.PI * hz(note) / rate;
      for (let i = 0; i < length; i++) {
        const phase = i * step;
        const env = Math.min(1, i / 140) * (1 - i / length) ** 2;
        samples[offset + i] += level * env * (Math.sin(phase) + 0.15 * Math.sin(phase * 2));
      }
    }
    const chords = [[41,57,60,64],[40,55,59,62],[38,53,57,60],[36,52,55,59],
      [41,57,60,64],[45,55,60,64],[38,53,57,60],[43,53,59,62]];
    const melody = [[72,76,79,76],[74,71,67,69],[72,69,65,69],[67,64,0,67],
      [69,72,76,79],[81,76,72,0],[74,72,69,65],[67,71,74,0],
      [76,79,81,79],[76,74,71,0],[69,72,74,76],[72,67,64,0],
      [65,69,72,76],[79,76,72,69],[65,69,74,72],[71,67,0,0]];
    melody.forEach((line, bar) => {
      const [bass, ...chord] = chords[bar % 8], t = bar * 4;
      pluck(t, bass, 1.8, .24);
      pluck(t + 2, bass + 7, 1.35, .16);
      chord.forEach((note, i) => {
        pluck(t + .5 + i * .04, note, 1.4, .085);
        pluck(t + 2.5 + i * .04, note, 1.2, .065);
      });
      line.forEach((note, i) => {
        if (note) pluck(t + [0, 1, 1.5, 3][i], note, [.95,.48,1.4,.9][i], .14);
      });
    });
    // Lantern waltz and midnight shuttle, with independent bass and lead lines.
    for(let bar=0; bar<32; bar++){
      const night=bar>=16, t=64+bar*4;
      const root=(night?[45,40,41,36,38,45,41,40]:[38,43,36,41,35,40,45,45])[bar%8];
      const third=[38,40,45,35].includes(root)?3:4;
      const notes=[12,12+third,19,24,24+third,31];
      pluck(t,root,night?2.9:1,.21);
      pluck(t+2,root+7,1.3,.13);
      const line=(night?[[4,3,1,2],[3,2,1,0],[2,4,5,3],[4,2,3,1]]:[[1,3,2,4,3,2],[2,3,5,4,3,1],[3,4,2,3,1,0],[2,1,3,2,4,3]])[bar%4];
      line.forEach((n,i)=>{
        const at=t+(night?[0,.75,2,3.25]:[0,.66,1,2,2.66,3])[i];
        pluck(at,root+notes[n]+(night?12:0),Math.min(t+4-at,night?1.6:.62),night?.10:.145);
        if(i%2) pluck(at,root+12+third,.6,.07);
      });
    }
    return buffer;
  }

  function sync() {
    if (!ctx) return;
    fx.gain.value = prefs.effects ? .18 : 0;
    const play = entered && prefs.music && !document.hidden;
    if (play && !loop) {
      const source = ctx.createBufferSource();
      source.buffer = score();
      source.loop = true;
      source.connect(music);
      source.start();
      loop = source;
    }
    music.gain.setTargetAtTime(play ? .32 : 0, ctx.currentTime, .025);
    if (document.hidden || (!prefs.effects && !play)) ctx.suspend().catch(() => {});
  }
  function unlock() {
    if (document.hidden || !(prefs.effects || (entered && prefs.music))) return;
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        fx = ctx.createGain();
        music = ctx.createGain();
        music.gain.value = 0;
        fx.connect(ctx.destination);
        music.connect(ctx.destination);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      sync();
    } catch {}
  }
  // One short low transient under the combo note. No audio buffer or timer per strike.
  function strike(combo, heavy) {
    if (!ctx || !prefs.effects || document.hidden || ctx.state === 'closed') return;
    const now = ctx.currentTime, end = now + (heavy ? .15 : .095);
    const osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = (heavy ? 250 : 185) + Math.min(combo, 8) * 12;
    osc.frequency.exponentialRampToValueAtTime?.(heavy ? 48 : 65, end);
    amp.gain.setValueAtTime(0, now);
    amp.gain.linearRampToValueAtTime(heavy ? .88 : .60, now + .003);
    amp.gain.exponentialRampToValueAtTime(.0001, end);
    osc.connect(amp); amp.connect(fx);
    osc.start(now); osc.stop(end);
  }
  // A new pulse takes the place of the one that runs, so a small one never cuts a longer one short.
  let buzzEnd = 0;
  function buzz(pattern, small = false) {
    if (!pattern || !prefs.vibration || !navigator.vibrate) return;
    const now = performance.now();
    if (small && now < buzzEnd) return;
    buzzEnd = now + [].concat(pattern).reduce((sum, ms) => sum + ms, 0);
    try { navigator.vibrate(pattern); } catch {}
  }
  // A press that does not count (the short stop after a hit, the opening of a burst) is still felt.
  const touch = () => buzz(20, true);
  // Rich synthesized skill SFX + haptic pattern for skill activations, crits, buffs, debuffs & safe escape.
  function skillFx(kind = 'atk') {
    if (prefs.vibration && navigator.vibrate) {
      const pat = (kind === 'charge' || kind === 'crit' || kind === 'slash' || kind === 'bolt' || kind === 'react') ? [70, 28, 120, 28, 90]
        : (kind === 'ice' || kind === 'debuff' || kind === 'escape') ? [60, 25, 60, 25, 80]
        : (kind === 'shield' || kind === 'buff' || kind === 'heal') ? [45, 22, 75]
        : [55, 25, 95];
      buzz(pat);
    }
    if (!ctx || !prefs.effects || document.hidden || ctx.state === 'closed') return;
    const sub = ctx.createOscillator(), subAmp = ctx.createGain();
    const t0 = ctx.currentTime;
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, t0);
    sub.frequency.exponentialRampToValueAtTime?.(38, t0 + .18);
    subAmp.gain.setValueAtTime(0, t0);
    subAmp.gain.linearRampToValueAtTime(.85, t0 + .005);
    subAmp.gain.exponentialRampToValueAtTime(.0001, t0 + .19);
    sub.connect(subAmp); subAmp.connect(fx);
    sub.start(t0); sub.stop(t0 + .19);
    const notes = (kind === 'buff' || kind === 'shield' || kind === 'heal') ? [67, 71, 74, 79]
      : (kind === 'debuff' || kind === 'ice') ? [72, 66, 58, 49]
      : kind === 'escape' ? [64, 59, 52]
      : (kind === 'crit' || kind === 'charge' || kind === 'slash' || kind === 'react') ? [79, 86, 91, 96]
      : kind === 'bolt' ? [76, 83, 88, 95]
      : [64, 71, 76, 83];
    notes.forEach((n, i) => {
      const osc = ctx.createOscillator(), amp = ctx.createGain();
      const t = ctx.currentTime + i * .045, end = t + .16;
      osc.type = kind === 'debuff' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(hz(n), t);
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(.32, t + .01);
      amp.gain.exponentialRampToValueAtTime(.0001, end);
      osc.connect(amp); amp.connect(fx);
      osc.start(t); osc.stop(end);
    });
  }
  function cue(name) {
    if (!ctx || !prefs.effects || document.hidden || ctx.state === 'closed') return;
    const tap = name === 'tap';
    cues[name].forEach((note, i) => {
      const osc = ctx.createOscillator(), amp = ctx.createGain();
      const t = ctx.currentTime + i * .075, end = t + (tap ? .055 : .19);
      osc.type = name === 'miss' ? 'triangle' : 'sine';
      osc.frequency.value = hz(note);
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(tap ? .22 : .55, t + .006);
      amp.gain.exponentialRampToValueAtTime(.0001, end);
      osc.connect(amp);
      amp.connect(fx);
      osc.start(t);
      osc.stop(end);
    });
  }
  const HEAVY_SHAKE = [{ transform: 'none' }, { transform: 'translate(-7px,3px)' }, { transform: 'translate(7px,-3px)' }, { transform: 'translate(-5px,-2px)' }, { transform: 'translate(5px,2px)' }, { transform: 'none' }];
  const SHAKE = [{ transform: 'none' }, { transform: 'translate(-5px,2px)' }, { transform: 'translate(5px,-2px)' }, { transform: 'translate(-4px,-1px)' }, { transform: 'none' }];
  const BUMP = [{ transform: 'none' }, { transform: 'translateY(3px)', offset: .25 }, { transform: 'translateY(-1px)', offset: .65 }, { transform: 'none' }];
  let shaking = null;
  function impact(pattern, strong = false) {
    if (document.hidden) return;
    buzz(pattern);
    if (!prefs.shake || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const app = document.getElementById('app');
    // A script animation restarts without a forced layout of the whole page.
    if (app.animate) {
      shaking?.cancel();
      shaking = app.animate(
        strong === 'heavy' ? HEAVY_SHAKE : strong ? SHAKE : BUMP,
        strong === 'heavy' ? { duration: 240, easing: 'linear' } : strong ? { duration: 180, easing: 'linear' } : { duration: 140, easing: 'ease-out' }
      );
      return;
    }
    app.classList.remove('shake', 'bump');
    void app.offsetWidth;
    app.classList.add(strong ? 'shake' : 'bump');
  }
  // WebKit gives a single system tap only on direct switch interaction.
  const iosTap = !navigator.vibrate && (navigator.maxTouchPoints > 0 || /iPhone|iPod/.test(navigator.userAgent))
    && 'switch' in document.createElement('input');
  // iPhone gives that tap only for a clean single click. While two thumbs overlap, or a finger slides a little, there is no click and the
  // press stays silent. Up to iOS 26.4 a label may stand in for it; from 26.5 its click arrives untrusted, and then nothing is tried again.
  let standIn = null, standInWorks = true;
  function tick() {
    if (!prefs.vibration || !standInWorks) return;
    if (!standIn) {
      standIn = document.createElement('label'); standIn.style.display = 'none'; standIn.setAttribute('aria-hidden', 'true');
      const input = document.createElement('input'); input.type = 'checkbox'; input.setAttribute('switch', '');
      input.onclick = e => { standInWorks = e.isTrusted; };
      standIn.append(input); document.body.append(standIn);
    }
    standIn.click();
  }
  // Taps that follow each other within about a tenth of a second are all clicked, yet the iPhone plays none of them (measured by the human,
  // 2026-12-25: 33 taps, 33 clicks, nothing felt). So under fast tapping only some presses ask for a tap: a checkbox without `switch` is silent.
  const TAP_GAP = 240;
  let lastTap = -1e9;
  function tapPad(button, action, onPress = false, dual = false) {
    if (!iosTap) return;
    const wrap = document.createElement('span');
    wrap.className = 'tap-pad';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.setAttribute('aria-label', button.textContent.trim());
    const activate = () => {
      if (!input.hidden && !button.disabled && button.isConnected) action();
    };
    if (onPress) {
      // The switch still receives its native tap. Only pointer-down scores.
      let owed = 0, down = 0, felt = true;
      input.onpointerdown = e => {
        const now = performance.now();
        felt = now - lastTap >= TAP_GAP; if (felt) lastTap = now;
        input.toggleAttribute('switch', felt);
        if ((dual || e.isPrimary) && e.button === 0) activate();
        // The last hit of a ring can take the key away while the finger is still down: no lift and no click will come.
        down++; setTimeout(() => { if (down && !input.isConnected) { down = 0; if (felt) tick(); } }, 120);
      };
      // Every finger that lifts is owed one tap: by the switch's own click, or by the stand-in shortly after.
      input.onclick = () => { owed = Math.max(0, owed - 1); };
      input.onpointerup = input.onpointercancel = () => { down = Math.max(0, down - 1); if (!felt) return; owed++; setTimeout(() => { if (owed) { owed--; tick(); } }, 100); };
    } else input.onchange = activate;
    button.replaceWith(wrap);
    wrap.append(button, input);
    updatePads();
  }
  // A sibling switch receives the direct touch and forwards one activation.
  // Things that slide or can be held and dragged have no touch overlay: an iOS switch there would catch the gesture.
  // Cards in long scrolling lists (vault, tutorial) are tapped, not switched, so a swipe on a card still scrolls.
  const targets = 'button:not(#triggerPad):not(#rightPad):not(#mainScanPad):not(.bag-add):not(.build-card):not(.vault-card):not(.help-card), .cand';
  // The same goes for every key inside a list that scrolls: the switch would swallow the swipe and press the key.
  const scrollers = '.drawer-scroll, .merchant-scroll, .build-body, .front-tools, .field-scroll, .farm-list, .slot-strip, .farm-world';
  function attachTap(node) {
    if (!prefs.vibration || !node.isConnected || node.closest?.(scrollers) || node.parentElement?.classList.contains('key-wrap')) return;
    const wrap = document.createElement('span');
    wrap.className = 'key-wrap';
    for (const prop of ['flex', 'alignSelf', 'width', 'marginTop']) {
      if (node.style[prop]) wrap.style[prop] = node.style[prop];
    }
    // In a flex or grid row the wrap takes the key's place, so it takes the key's sizing rules too.
    const parent = node.parentElement, look = typeof getComputedStyle === 'function' ? getComputedStyle : null;
    if (look && parent && /flex|grid/.test(look(parent).display)) {
      const cs = look(node), plain = { flexGrow: '0', flexShrink: '1', flexBasis: 'auto', alignSelf: 'auto', justifySelf: 'auto', gridColumnStart: 'auto', gridColumnEnd: 'auto', gridRowStart: 'auto', gridRowEnd: 'auto', order: '0' };
      for (const [prop, base] of Object.entries(plain)) if (!wrap.style[prop] && cs[prop] && cs[prop] !== base) wrap.style[prop] = cs[prop];
    }
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.className = 'key-touch';
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    input.onchange = () => {
      if (prefs.vibration && !node.disabled && node.isConnected) node.click();
    };
    node.replaceWith(wrap);
    wrap.append(node, input);
  }
  if (iosTap) {
    const observer = new MutationObserver(records => {
      if (!prefs.vibration) return;
      for (const record of records) {
        if (record.target.matches?.(targets)) attachTap(record.target);
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1 || node.classList.contains('key-touch')) continue;
          if (node.matches(targets)) attachTap(node);
          node.querySelectorAll(targets).forEach(attachTap);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    updatePads();
  }
  function updatePads() {
    if (prefs.vibration) document.querySelectorAll(targets).forEach(attachTap);
    else document.querySelectorAll('.key-wrap').forEach(wrap => wrap.replaceWith(wrap.firstElementChild));
    document.querySelectorAll('.tap-pad').forEach(wrap => {
      wrap.lastElementChild.hidden = !prefs.vibration;
      wrap.firstElementChild.inert = prefs.vibration;
    });
  }
  function nativeToggle(input) {
    if (iosTap) input.toggleAttribute('switch', prefs.vibration);
  }
  function settings(body) {
    body.innerHTML = '<div class="account-card"></div>';
    const card = body.firstElementChild;
    for (const [id, label] of Object.entries({music:_t('背景音乐'), effects:_t('操作音效'), shake:_t('画面抖动'), vibration:_t('按键触感')})) {
      const row = document.createElement('label');
      row.className = 'gm-row';
      row.innerHTML = '<strong>' + label + '</strong><span class="gm-switch"><span></span><input type="checkbox" role="switch" aria-label="' + label + '"></span>';
      const input = row.querySelector('input'), status = input.previousElementSibling;
      input.checked = prefs[id];
      nativeToggle(input);
      function describe() { status.textContent = input.checked ? _t('已开启') : _t('已关闭'); }
      describe();
      input.onchange = () => {
        prefs[id] = input.checked;
        describe();
        try { localStorage.setItem(key, JSON.stringify(prefs)); } catch {}
        if (id === 'music' || id === 'effects') {
          if (input.checked) unlock();
          else sync();
          if (id === 'effects' && input.checked) cue('coin');
        }
        if (id === 'vibration' && iosTap) {
          updatePads();
          card.querySelectorAll('input').forEach(nativeToggle);
        }
        if (id === 'vibration' && navigator.vibrate) {
          try { navigator.vibrate(input.checked ? 30 : 0); } catch {}
        }
        if (id === 'shake' && !input.checked) { shaking?.cancel(); document.getElementById('app').classList.remove('shake', 'bump'); }
      };
      card.appendChild(row);
    }
    const hint = document.createElement('div');
    hint.className = 'gm-hint';
    hint.textContent = _t('进入餐厅后播放音乐。画面抖动遵循系统的减少动态效果设置。') + (iosTap ? _t('按键触感独立于音乐、音效和画面抖动。轻触力度由系统决定。') : navigator.vibrate ? '' : _t('当前浏览器不支持设备震动。'));
    card.appendChild(hint);
  }
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('click', e => {
    unlock();
    const key = e.target.closest('button:enabled, .cand, .bag-grid');
    if (!key) return;
    cue('tap');
    if (prefs.vibration && navigator.vibrate && key.matches(targets)) {
      try { buzz(12, true); } catch {}
    }
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sync();
    else if (ctx) unlock();
  });
  return { cue, strike, skillFx, impact, touch, settings, tapPad, nativeToggle, enter() { entered = true; unlock(); } };
})();
