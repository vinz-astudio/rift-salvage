var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Effects are synthesized here. Music is recorded in music/*.mp3 (how it is made: tools/music); sw.js keeps every tune that was played for offline use.
window.BistroAudio = (() => {
  const key = 'rift_feedback_v1';
  const prefs = { music: true, effects: true, shake: true, fx: true, vibration: true, tune: 'swing', musicVolume: 50, effectsVolume: 50 };   // volumes 0 to 100; 50 is the level the game was mixed at
  // The tunes the player can choose for the diner.
  const TUNES = { swing: [_t('摇摆爵士'), _t('小酒馆的热闹夜晚')], heal: [_t('末日治愈'), _t('雨后的钢琴与提琴')], fresh: [_t('轻快清新'), _t('口哨与尤克里里')], lofi: [_t('慵懒低保真'), _t('旧收音机里的萨克斯')], latin: [_t('沙漠拉丁'), _t('木吉他与小号')] };
  // Length of each loop in seconds. A file also holds half a second of the loop on either side, so the delay a decoder adds is never heard.
  const LOOP = { swing: 157.44, heal: 129.92, fresh: 128, lofi: 135.68, latin: 114.56, explore: 114.56, fight: 93.44, boss: 139.52, farm: 129.28, prep: 49.92, duel: 68.48 }, PAD = .5;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    for (const k of Object.keys(prefs)) if (typeof saved[k] === 'boolean') prefs[k] = saved[k];
    if (Object.hasOwn(TUNES, saved.tune)) prefs.tune = saved.tune;
    for (const k of ['musicVolume', 'effectsVolume']) if (Number.isFinite(saved[k])) prefs[k] = Math.min(100, Math.max(0, saved[k]));
  } catch {}
  let ctx, fx, music, entered = false;
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const cues = {
    tap: [74], scan: [52, 59, 64, 71], hit: [76, 83], miss: [45, 38],
    loot: [67, 71, 74, 79], coin: [83, 88], make: [60, 67, 72, 76],
    upgrade: [62, 66, 69, 74, 81], cook: [72, 76, 79, 83, 84]
  };

  // One tune at a time. Leaving a scene remembers the place, so the diner goes on where it stopped; a fight always starts at the top.
  let place = 'diner', trying = '', playing = '', voice = null, turn = 0, retryAt = 0;
  const left = {};
  const wanted = () => trying || (place === 'diner' ? prefs.tune : place);
  function stopTune(seconds) {
    turn++; playing = '';
    if (!voice) return;
    const { id, source, gain, from, since } = voice, now = ctx.currentTime;
    if (id !== 'fight' && id !== 'boss' && id !== 'duel') left[id] = (from + now - since) % LOOP[id];
    gain.gain.setTargetAtTime(0, now, seconds / 4);
    source.stop(now + seconds);
    voice = null;
  }
  async function playTune() {
    const id = wanted();
    if (id === playing || Date.now() < retryAt) return;
    stopTune(['boss', 'fight', 'duel'].includes(place) ? .5 : 1.4);
    playing = id;
    const mine = turn;
    try {
      const file = await fetch('./music/' + id + '.mp3');
      if (!file.ok) throw new Error('no music');
      const data = await file.arrayBuffer();
      if (mine !== turn) return;
      const buffer = await ctx.decodeAudioData(data);
      if (mine !== turn) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain(), from = left[id] || 0;
      source.buffer = buffer;
      source.loop = true; source.loopStart = PAD; source.loopEnd = PAD + LOOP[id];
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, ctx.currentTime, from ? .4 : .03);
      source.connect(gain); gain.connect(music);
      source.start(0, PAD + from);
      voice = { id, source, gain, from, since: ctx.currentTime };
    } catch {
      if (mine === turn) { playing = ''; retryAt = Date.now() + 15000; }   // offline and never heard before: silence, and another try later
    }
  }
  function scene(name) {
    if (name === place) return;
    place = name; retryAt = 0;
    sync();
    if (name === 'prep' && prefs.music) fetch('./music/duel.mp3').catch(() => {});      // the show comes next: its tune should be there at once
  }
  // In the settings a tune plays as soon as it is chosen, wherever the player is, until the settings close.
  function tryTune(id) {
    if (id === trying) return;
    trying = id; retryAt = 0;
    if (id) unlock(); else sync();
  }

  function sync() {
    if (!ctx) return;
    fx.gain.value = prefs.effects ? .18 * prefs.effectsVolume / 50 : 0;
    const play = (entered || !!trying) && prefs.music && !document.hidden;
    if (play) playTune();
    else if (!document.hidden) stopTune(.2);
    music.gain.setTargetAtTime(play ? .3 * prefs.musicVolume / 50 : 0, ctx.currentTime, .025);
    if (document.hidden || (!prefs.effects && !play)) ctx.suspend().catch(() => {});
  }
  function unlock() {
    if (document.hidden || !(prefs.effects || ((entered || trying) && prefs.music))) return;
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
  // The sounds of a knife duel: air, steel, skins and tofu. Three kinds of sound put together; times in seconds, pitches in Hz.
  let hiss = null;
  const FOLEY = {
    // air(at, length, from, to, loudness, narrowness), steel(at, length, base, loudness), body(at, length, from, to, loudness, shape)
    gate(k) { k.air(0, .34, 300, 2600, .5); k.air(.09, .34, 300, 2600, .5); k.skin(.36, 1); k.skin(.47, .8); },
    count(k) { k.skin(0, .8); k.body(0, .05, 1900, 1500, .35, 'square'); },
    round(k) { k.gong(0, 1.9, .5); k.skin(0, 1); k.skin(.17, .6); k.skin(.3, .9); },
    sight(k) { k.air(0, .3, 300, 900, .45); k.body(.28, .07, 1500, 1500, .4, 'triangle'); k.body(.37, .1, 2000, 2000, .4, 'triangle'); },
    draw(k) { k.air(0, .3, 1800, 7000, .5, 2.5); k.steel(.2, .75, 2350, .34); },
    throw(k) { k.air(0, .5, 350, 2400, .9, 1.2); k.body(0, .2, 260, 620, .5); },
    cut(k) { k.air(0, .12, 8000, 1400, .9, .8); k.steel(0, .3, 3100, .2); k.body(.02, .1, 420, 90, .75); k.air(.07, .16, 900, 260, .7, 2); },
    // The slow moment: a long fall into the deep with two heartbeats, the knife stretched out, and a quick rush back up.
    slow(k) { k.air(0, .75, 4600, 130, 1.1, 1.1); k.body(0, .8, 210, 40, 1); k.body(.3, .16, 78, 44, 1); k.body(.52, .2, 78, 40, 1); k.steel(.04, 1, 1180, .1); },
    quick(k) { k.air(0, .2, 260, 5600, .7, 1.1); k.body(0, .16, 90, 420, .4); },
    carve(k) { k.air(0, .42, 900, 2600, .5, 2.2); k.steel(0, .5, 1550, .14); k.body(0, .4, 210, 95, .5); },
    whiff(k) { k.air(0, .2, 5200, 700, .7, 1.2); k.steel(0, .22, 3100, .1); },
    perfect(k) { [1319, 1568, 2093, 2637].forEach((f, i) => k.body(.12 + i * .065, .34, f, f, .5)); },
    splat(k) { k.body(0, .22, 190, 45, 1); k.air(0, .2, 1700, 320, .95, .7); k.air(.1, .3, 700, 180, .7, 3); k.body(.34, .09, 260, 520, .28); k.body(.55, .08, 300, 640, .22); k.body(.8, .08, 280, 560, .16); },
    dodge(k) { k.body(0, .16, 700, 1500, .3); k.air(.05, .16, 1500, 350, .7, .8); k.body(.05, .14, 240, 70, .7); k.body(.26, .1, 330, 700, .2); },
    wipe(k) { k.air(0, .5, 250, 1800, .55, .9); k.steel(.36, .8, 640, .3); k.air(.5, .42, 1800, 250, .45, .9); },
    slash(k) { k.air(0, .2, 1500, 7000, .5, 1.3); k.steel(.05, .34, 2700, .16); },
    refuse(k) { k.body(0, .1, 330, 230, .7, 'triangle'); k.body(.12, .14, 260, 160, .7, 'triangle'); },
    lift(k) { k.body(0, .09, 320, 640, .6); }, drop(k) { k.body(0, .1, 420, 150, .5); k.air(0, .07, 900, 300, .3); },
    lock(k) { k.body(0, .05, 980, 760, .5, 'triangle'); k.skin(.03, .5); },
    card(k) { k.air(0, .2, 500, 1600, .3); [0, 1, 2].forEach(i => k.body(.3 + i * .11, .09, 900 + i * 240, 900 + i * 240, .5, 'triangle')); },
    win(k) { k.skin(0, 1); k.gong(0, 1.6, .3); [[0, 523], [.13, 523], [.26, 523], [.39, 698], [.62, 659], [.75, 698], [.88, 880]].forEach(([t, f], i, l) => { const d = i > 5 ? .8 : i === 3 ? .24 : .13; k.horn(t, d, f, .34); k.horn(t, d, f * .75, .2); }); k.skin(.88, 1); k.gong(.88, 1.5, .3); },
    lose(k) { k.skin(0, .9); [[0, 392], [.3, 370], [.6, 349]].forEach(([t, f]) => k.horn(t, .27, f, .32)); k.horn(.9, .95, 330, .34, 294); k.skin(.9, .7); }
  };
  const kit = {
    amp(at, end, loud, rise = .004) {
      const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + rise); g.gain.exponentialRampToValueAtTime(.0001, end); g.connect(fx); return g;
    },
    body(at, len, from, to, loud, shape = 'sine') {
      const t = ctx.currentTime + at, osc = ctx.createOscillator(); osc.type = shape;
      osc.frequency.setValueAtTime(from, t); osc.frequency.exponentialRampToValueAtTime(to, t + len); osc.connect(kit.amp(t, t + len, loud)); osc.start(t); osc.stop(t + len);
    },
    air(at, len, from, to, loud, narrow = 1) {
      if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const t = ctx.currentTime + at, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(); src.buffer = hiss; src.loop = true;
      band.type = 'bandpass'; band.Q.value = narrow; band.frequency.setValueAtTime(from, t); band.frequency.exponentialRampToValueAtTime(to, t + len);
      src.connect(band); band.connect(kit.amp(t, t + len, loud * 2.6, to > from ? len * .55 : .006)); src.start(t, Math.random() * .5); src.stop(t + len);
    },
    steel(at, len, base, loud) { [1, 1.51, 2.17, 2.83].forEach((m, i) => kit.body(at, len / (1 + i * .35), base * m, base * m * .995, loud / (1 + i * .6))); },
    skin(at, loud) { kit.body(at, .32, 230, 55, loud * .8); kit.body(at, .07, 520, 210, loud * .4, 'triangle'); kit.air(at, .06, 1800, 500, loud * .5); },
    gong(at, len, loud) { [98, 147, 211, 292, 431, 587].forEach((f, i) => kit.body(at, len / (1 + i * .25), f, f * .985, loud / (1 + i * .45))); },
    horn(at, len, f, loud, to = f) {
      const t = ctx.currentTime + at, low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.setValueAtTime(700, t); low.frequency.linearRampToValueAtTime(2600, t + .05); low.frequency.linearRampToValueAtTime(1200, t + len);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .02); g.gain.setValueAtTime(loud * .8, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len); low.connect(g); g.connect(fx);
      for (const c of [.996, 1.004]) { const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f * c, t); if (to !== f) osc.frequency.linearRampToValueAtTime(to * c, t + len); osc.connect(low); osc.start(t); osc.stop(t + len); }
    }
  };
  function foley(name) {
    if (!ctx || !prefs.effects || document.hidden || ctx.state === 'closed') return;
    FOLEY[name](kit);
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
  // The switch taps when the finger LIFTS, so a hit is felt as late as the finger stays down. iOS lets a script ask for a tap only on behalf of a
  // lifted finger, for one second, and timers started in it inherit that right. So a chain of short timers runs for that second, and the next
  // press-down in it is felt at once. From iOS 26.5 the stand-in is refused (see tick) and the tap stays on the lift.
  // In quick turns iOS may take the last lift for no clean tap (see below), and then the stand-in is silent without a word. So a quick press keeps the
  // switch too, and every chain still alive may answer: the tap of one that is silent is not the only one asked for.
  const QUICK = 250;
  let chain = 0, chainAt = -1e9, asks = 0, wide = false, refuse = null, lastDown = -1e9;
  function keepChain() {
    if (!prefs.vibration || !standInWorks || !document.querySelector('.tap-pad')) return;
    const now = performance.now(), id = ++chain, end = now + 900, twin = now - chainAt < 30 ? id - 1 : 0; let seen = asks;   // a lift and its click are one tap
    chainAt = now; if (twin) twins.add(twin);
    (function step() {
      if (!standInWorks || performance.now() > end || twins.delete(id)) return;
      if (seen !== asks) { seen = asks; if (wide || id === chain) { tick(); if (!standInWorks) { const back = refuse; refuse = null; return back?.(); } } }
      setTimeout(step, 8);
    })();
  }
  const twins = new Set();
  // True: the tap comes now and the lift stays silent. `refused` runs when iOS turns it down after all, so the press can still be felt on the lift.
  function tapNow(refused) {
    const now = performance.now(), quick = now - lastDown < QUICK; lastDown = now;
    if (!standInWorks || now > chainAt + 850) return false;
    refuse = refused; wide = quick; asks++;
    return !quick;
  }
  if (iosTap) for (const type of ['touchend', 'click']) document.addEventListener(type, e => { if (e.isTrusted) keepChain(); }, true);
  // Why quick turns are often not felt: iOS plays the tap only for a lift it takes for a clean tap (WebKit, WKTouchEventsGestureRecognizer:
  // _updateTapStateWithTouches): one finger down, within 45 px and .75 s of the first touch of the sequence. The two keys are 190 px apart. The
  // human feels nothing even when the second thumb lands after the first has left (2026-12-27), so the sequence probably does not start anew
  // between quick presses. Not proven. A page can neither read nor change it.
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
        felt = true;
        // Felt on the way down: the lift stays silent.
        if (felt && tapNow(() => { felt = true; input.toggleAttribute('switch', true); })) felt = false;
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
  const targets = 'button:not(#triggerPad):not(#rightPad):not(#mainScanPad):not(.bag-add):not(.build-card):not(.vault-card):not(.help-card):not(.build-lift), .cand';
  // The same goes for every key inside a list that scrolls: the switch would swallow the swipe and press the key.
  const scrollers = '.drawer-scroll, .merchant-scroll, .build-body, .front-tools, .field-scroll, .farm-list, .drop-list, .slot-strip, .farm-world';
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
  function tuneList() {
    const box = document.createElement('div');
    box.className = 'tune-list';
    box.setAttribute('role', 'radiogroup');
    box.setAttribute('aria-label', _t('餐厅音乐'));
    box.hidden = !prefs.music;
    box.innerHTML = '<b>' + _t('餐厅音乐') + '</b>' + Object.entries(TUNES).map(([id, [name, about]]) => '<button class="tune-key" role="radio" data-tune="' + id + '"><strong>' + name + '</strong><small>' + about + '</small></button>').join('');
    const keys = box.querySelectorAll('[data-tune]'), mark = () => keys.forEach(k => { const on = k.dataset.tune === prefs.tune; k.classList.toggle('on', on); k.setAttribute('aria-checked', String(on)); });
    keys.forEach(k => { k.onclick = () => {
      prefs.tune = k.dataset.tune; mark();
      try { localStorage.setItem(key, JSON.stringify(prefs)); } catch {}
      tryTune(prefs.tune);
    }; });
    mark();
    return box;
  }
  function volumeRow(id, label) {
    const row = document.createElement('div'), pref = id + 'Volume';
    row.className = 'volume-row';
    row.dataset.volume = id;
    row.hidden = !prefs[id];
    row.innerHTML = '<span>' + _t('音量') + '</span><input type="range" min="0" max="100" step="5" value="' + prefs[pref] + '" aria-label="' + label + ' ' + _t('音量') + '"><b></b>';
    const input = row.querySelector('input'), number = row.querySelector('b');
    const show = () => { number.textContent = prefs[pref]; input.style.setProperty('--fill', prefs[pref] + '%'); };
    let heard = 0;
    show();
    // Heard while it is dragged: the tune follows, the effects ring now and then.
    input.oninput = () => {
      prefs[pref] = +input.value; show();
      if (id === 'music' && !entered) tryTune(prefs.tune); else unlock();
      sync();
      if (id === 'effects' && Date.now() - heard > 220) { heard = Date.now(); cue('coin'); }
    };
    input.onchange = () => { try { localStorage.setItem(key, JSON.stringify(prefs)); } catch {} };
    return row;
  }
  function showFx() { document.documentElement?.classList?.toggle('fx-off', !prefs.fx); }
  showFx();
  // part: 'feedback' for the page of sounds, 'screen' for picture, effects and touch; both without it.
  function settings(body, part) {
    body.innerHTML = '<div class="account-card"></div>';
    const card = body.firstElementChild;
    for (const [id, label] of Object.entries({music:_t('背景音乐'), effects:_t('操作音效'), shake:_t('画面抖动'), fx:_t('战斗特效'), vibration:_t('按键触感')})) {
      if (part && (part === 'screen') === ['music', 'effects'].includes(id)) continue;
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
          card.querySelectorAll(id === 'music' ? '.tune-list, [data-volume=music]' : '[data-volume=effects]').forEach(el => { el.hidden = !input.checked; });
          if (input.checked) unlock();
          else sync();
          if (id === 'effects' && input.checked) cue('coin');
        }
        if (id === 'vibration' && iosTap) {
          updatePads();
          card.querySelectorAll('[role=switch]').forEach(nativeToggle);
        }
        if (id === 'vibration' && navigator.vibrate) {
          try { navigator.vibrate(input.checked ? 30 : 0); } catch {}
        }
        if (id === 'fx') showFx();
        if (id === 'shake' && !input.checked) { shaking?.cancel(); document.getElementById('app').classList.remove('shake', 'bump'); }
      };
      card.appendChild(row);
      if (id === 'music' || id === 'effects') card.appendChild(volumeRow(id, label));
      if (id === 'fx') { let last = null; try { last = JSON.parse(localStorage.getItem('rift_fight_fps')); } catch {} const note = document.createElement('div'); note.className = 'gm-hint fx-note'; note.textContent = _t('关闭后不显示火焰、食材、光点和碎片，指针的反应和伤害数字照常。') + (Array.isArray(last) ? _t`上一场战斗每秒 ${last[0]} 帧，${last[1]}% 的画面慢了。` : ''); card.appendChild(note); }
      if (id === 'music') card.appendChild(tuneList());
    }
    const hint = document.createElement('div');
    hint.className = 'gm-hint';
    hint.textContent = part !== 'screen' ? _t('进入餐厅后播放音乐，探索、战斗和培育各有自己的曲子。') : _t('画面抖动遵循系统的减少动态效果设置。') + (iosTap ? _t('轻触力度由系统决定。') : navigator.vibrate ? _t('没有震动时：先取消手机的静音模式，再打开系统设置里的「触摸反馈」和「媒体震动」。Firefox 不支持震动。') : _t('当前浏览器不支持设备震动。'));
    card.appendChild(hint);
  }
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('click', e => {
    unlock();
    const key = e.target.closest('button:enabled, .cand, .bag-grid');
    if (!key) return;
    cue('tap');
    if (prefs.vibration && navigator.vibrate && key.matches(targets)) {
      try { buzz(20, true); } catch {}
    }
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sync();
    else if (ctx) unlock();
  });
  return { cue, foley, fx: () => prefs.fx, strike, skillFx, impact, touch, settings, tapPad, nativeToggle, scene, endTry: () => tryTune(''), enter() { entered = true; unlock(); } };
})();
