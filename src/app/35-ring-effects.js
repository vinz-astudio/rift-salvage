  // ---- Separated-Thumb Resonance Capture ----
  function arcPath(cx, cy, r, startDeg, spanDeg) {
    const s = (startDeg - 90) * Math.PI / 180;
    const e = (startDeg + spanDeg - 90) * Math.PI / 180;
    return `M ${cx + r * Math.cos(s)} ${cy + r * Math.sin(s)} A ${r} ${r} 0 ${spanDeg > 180 ? 1 : 0} 1 ${cx + r * Math.cos(e)} ${cy + r * Math.sin(e)}`;
  }

  let capHoldUntil = 0;
  const captureStage = () => $(activeTarget?.stage || 'stageBox');
  // The field weapon widens the arc in every fight: AR ambushes and map battles.
  const weaponArc = () => activeTarget.battle && !activeTarget.event ? 1 + (activeTarget.weapon || 0) * .05 : 1;
  // A battle counts its own combo (a lock keeps it through a miss, fever adds two a hit); the other rings count here.
  const ringCombo = () => activeTarget?.battle ? activeTarget.battle.combo : capCombo;
  function captureSpan() {
    const b = activeTarget.battle;
    if (activeTarget.boss?.fun) return activeTarget.boss.span;                // the fun week: nothing widens it, no combo, weapon or skill
    if (activeTarget.boss) return Math.min(98, (activeTarget.boss.arc - (bossPhase(b) - 1) * activeTarget.boss.step - (activeTarget.boss.shrink || 0) + Math.min(ringCombo(), 4) * 2) * b.arc() * weaponArc());
    if (b) return Math.min(92, (activeTarget.tInfo.arcDeg + Math.min(4, ringCombo()) * activeTarget.tInfo.widen) * b.arc() * weaponArc());
    return Math.min(92, activeTarget.tInfo.arcDeg + capCombo * (activeTarget.tInfo.widen || 0));
  }
  // The share of the arc, around its middle, that counts as precise.
  const coreShare = () => activeTarget.boss?.fun ? 1 : activeTarget.battle?.core() || (activeTarget.tInfo.coreDeg ? activeTarget.tInfo.coreDeg / captureSpan() : .4);
  // The pointer always meets the arc within its first lap. Every further lap without a hit counts as slow.
  function capturePace() {
    const laps = capLaps + Math.floor(Math.max(0, capTravel - captureSpan()) / 360);
    return laps >= (activeTarget.tInfo.fullHits || activeTarget.tInfo.hits) ? 'slow' : laps || capMissed ? 'normal' : 'fast';
  }
  const PACE = { fast: [_t('⚡ 极速 · 额外数量'), '#98ffae'], normal: [_t('普通数量'), '#ffe7b8'], slow: [_t('迟缓 · 最低数量'), '#ff9d8a'] };
  function paintPace() {
    const el = $('capPaceTxt');
    if (activeTarget.boss?.fun) return;                                     // the fun week: the line under the ring is the word of the lock (funKeys)
    if (activeTarget.battle) {                                              // fights are rated at the end, only finds go by laps
      const alert = activeTarget.boss && capTravel >= 360;
      el.textContent = alert ? _t('当心！下圈受击') : _t('破防蓄力 ') + Math.floor(activeTarget.battle.charge || 0) + '%';
      el.style.color = alert ? '#ff9986' : '#ffdf84';
      return;
    }
    const [text, color] = PACE[capturePace()];
    if (el.textContent !== text) { el.textContent = text; el.style.color = color; }
  }
  const paceQty = (pace, max) => pace === 'fast' ? max + 1 : pace === 'slow' ? 1 : 1 + Math.floor(Math.random() * max);
  // ---- The arcs of a boss that plays its own game (`play` in adventure.js).
  // Degrees a second at this tide, with the phase and the skills.
  const bossTurn = (boss, b, tide) => Math.min(boss.top || Infinity, boss.speed * bossPace(boss, b) * tide * (b?.speed() || 1) * 115);
  // How far the pointer still has to go to the near edge of an arc.
  const aheadOf = (deg, span) => capDir > 0 ? (deg - capAngle + 360) % 360 : (capAngle - deg - span + 720) % 360;
  const between = (near, far) => near + Math.random() * (far - near);
  const FAKE = '#57d957';                    // the one thing that tells a fake arc from a real one
  const hasGame = (boss, game) => window.RIFT_ADVENTURE.plays(boss, game);      // a boss in hell plays two games at once
  // ---- The fun week (fun.js): a boss who holds his breath. The arc is as wide as he says and is put 60 to 300 degrees ahead; the pointer keeps its way.
  function placeFun() {
    const span = captureSpan(), [near, far] = window.RIFT_FUN.AHEAD, gap = between(near, far);
    capTargetDeg = (capAngle + (capDir > 0 ? gap : -gap - span) + 720) % 360;
  }
  // His speech bubble (beside his head, the tail at his mouth) changes on events only, never on a timer: the start, a breath, a miss, a hit (fun.js say). It pops out of the tail.
  function funSay(t, kind) {
    const el = $('foeSay');
    changeText(el, window.RIFT_FUN.say(t.boss, kind));
    if (!stillness()) el?.animate?.([{ transform: 'scale(.55)' }, { transform: 'scale(1.1)', offset: .6 }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
  }
  // Both keys grey out while he chokes on the water, and the line under the ring says so; else it holds the rule, so its height never changes. The goldfish in the porthole is dizzy (cell 2 of art/fun-dial.webp: a class, no layout).
  function funKeys(t) {
    const shut = t.lock > 0;
    if (t.keysShut === shut) return;
    t.keysShut = shut;
    for (const id of ['triggerPad', 'rightPad']) { const key = $(id); key.classList.toggle('choked', shut); key.setAttribute('aria-disabled', String(shut)); }
    $('funDial')?.classList.toggle('choke', shut);
    $('funPress')?.classList.toggle('choke', shut);       // the head in the pressure tube wobbles while the keys are shut
    changeText($('capPaceTxt'), shut ? _t('呛到水') : t.boss.tip); $('capPaceTxt').classList.toggle('choke', shut);
  }
  // He swells while he rushes and sinks while he breathes: the CSS `scale` of the foe, which no press and no frame has to lay out. The track takes the shade of `slack`.
  // The goldfish in the porthole is relieved while he breathes (cell 1) and panics while he rushes (cell 0); his bubble speaks at every second breath. This is what is
  // happening now, never what comes next. Nothing else moves for a player who asked for stillness.
  function funLook(t, breath) {
    if (t.breath === breath) return;
    const first = t.breath === undefined;
    t.breath = breath;
    $('funDial')?.classList.toggle('breath', breath);
    // The pressure tube (art/fun-tubes.webp, right): `rush` is the whole story. The column and the head are two CSS transitions of transform that this class starts (up over 1.6 s,
    // down over .3 s). Nothing here knows when the next breath comes. The very first time the tube has to be styled once, or it would start at the top.
    const press = $('funPress');
    if (press) { if (first) getComputedStyle(press.querySelector('.ft-column')).transform; press.classList.toggle('rush', !breath); }
    if (breath && (t.breaths = (t.breaths || 0) + 1) % 2) funSay(t, 'breath');
    $('captureRing').classList.toggle('slack', breath);
    if (stillness()) return;
    const scene = $('arenaScene').classList; scene.toggle('fun-breath', breath); scene.toggle('fun-rush', !breath);
  }
  function placeArc() {
    const { boss } = activeTarget, own = captureSpan(), at = (gap, span) => (capAngle + (capDir > 0 ? gap : -gap - span) + 720) % 360;
    const [near, far] = boss ? boss.gap(capHits) : [74, 142];
    let gap = between(near, Math.min(far, 350 - own));
    if (boss?.see) gap = Math.min(350 - own, Math.max(gap, bossTurn(boss, activeTarget.battle, boss.top ? 1 + boss.tide : activeTarget.tide || 1) * boss.see - own / 2));   // time to see it
    activeTarget.fake = null; activeTarget.leap = null;
    const leap = Math.random() < (boss?.hop || 0);
    if (leap) gap = Math.min(between(215, 240), 350 - own - LEAP.far);                               // the same for both ways, so it gives nothing away
    const hop = !leap ? 0 : Math.random() < .5 ? between(LEAP.near, LEAP.far) : -leapBack(boss, gap, own);
    if (!leap && boss?.twin && Math.random() < boss.twin) {
      const space = between(34, 58), first = Math.random() < .5;       // first: the fake comes first
      gap = Math.min(gap, 350 - own * 2 - space);
      activeTarget.fake = { deg: at(first ? gap : gap + own + space, own), span: own };
      if (first) gap += own + space;
    }
    capTargetDeg = at(gap + hop, own);                                     // the colour goes by where it lands
    rollArcZone();
    if (leap) { capTargetDeg = at(gap, own); activeTarget.leap = { from: capTargetDeg, by: hop * capDir, wait: Math.max(0, gap - leapEdge(boss, gap)), t: 0 }; }
  }
  // The arc of the beast leaps within 10% of a turn of the approaching edge (a little sooner where the pointer is fast, so that the time stays the same), away from the pointer or towards it, near to far degrees.
  // It glides to its new place in `time` seconds.
  const LEAP = { edge: 360 * .10, even: 2.2, near: 42, far: 64, time: .24, react: .42 };
  // even: the pointer speed up to which 10% holds. early: at easy and normal it leaps sooner, when this share of the pointer's way is left.
  const leapEdge = (boss, gap) => boss.early ? gap * boss.early : LEAP.edge * Math.max(1, boss.speed / LEAP.even);
  // How far it may come towards the pointer. The player keeps `react` seconds until the pointer has left the arc, at the highest speed of this phase.
  // Where the pointer is too fast for that, it comes so little that a press aimed at the old middle still hits.
  function leapBack(boss, gap, own) {
    const b = activeTarget.battle, top = Math.min(boss.top || Infinity, boss.speed * bossPace(boss, b) * (1 + boss.tide) * Math.max(1, b.speed()) * 115);
    return Math.min(between(LEAP.near, LEAP.far), Math.max(own * .35, Math.min(gap, leapEdge(boss, gap)) + own - top * LEAP.react));
  }
  // turn: degrees the pointer went on in this frame.
  function moveArcs(target, dt, turn) {
    const l = target.leap;
    if (!l) return;
    if (l.wait > 0) {
      if ((l.wait -= turn) > 0) return;
      cue('tap');
      const foe = $('arenaFoe'); foe?.classList?.add?.('foe-dodge'); setTimeout(() => foe?.classList?.remove?.('foe-dodge'), 380);
    }
    l.t = Math.min(1, l.t + dt / LEAP.time);
    capTargetDeg = (l.from + l.by * (l.t * l.t * (3 - 2 * l.t)) + 720) % 360;      // slow, fast, slow
    if (l.t === 1) target.leap = null;
  }
  function paintFake(core) {
    const f = activeTarget.fake, el = $('capFake');
    if (!el) return;
    const key = f ? [f.deg, f.span, core].join() : '';
    if (activeTarget.fakeKey === key) return;
    activeTarget.fakeKey = key;
    const arc = f ? arcPath(180, 180, 146, f.deg, f.span) : '';
    // Painted exactly like the real arc: edge, colour, stripes, bright centre.
    el.innerHTML = !f ? '' : `<path d="${arc}" stroke="#4a2c22" stroke-width="50"/><path d="${arc}" stroke="${FAKE}" stroke-width="42"/><path d="${arc}" stroke="#fff" stroke-opacity=".38" stroke-width="42" stroke-dasharray="11 11"/>`
      + `<path d="${arcPath(180, 180, 146, f.deg + f.span * (1 - core) / 2, f.span * core)}" stroke="#fffdd0" stroke-width="49"/>`;
  }
  // The plate is painted only when the arc changes. The pointer and its face are separate layers that the
  // compositor moves, so a turning pointer costs no repaint, however long the player stays on the ring.
  let ringKey = null;
  function paintRing() {
    const core = coreShare(), span = captureSpan();
    if (!ringKey || ringKey.angle !== capTargetDeg || ringKey.span !== span || ringKey.core !== core) {
      ringKey = { angle: capTargetDeg, span, core };
      $('capCore').setAttribute('d', arcPath(180, 180, 146, capTargetDeg + span * (1 - core) / 2, span * core));
      const arc = arcPath(180, 180, 146, capTargetDeg, span);
      for (const id of ['capArcEdge', 'capArc', 'capArcCandy']) $(id).setAttribute('d', arc);
    }
    paintFake(core);
    const r = capAngle * Math.PI / 180;
    $('capNeedle').style.transform = `rotate(${capAngle.toFixed(2)}deg)`;
    // The face rides on the pointer tip (146 of 360 from the centre) and always looks upright.
    $('capFace').style.transform = `translate(${(146 * Math.sin(r) / 3.6).toFixed(3)}%,${(146 * (1 - Math.cos(r)) / 3.6).toFixed(3)}%)`;
  }
  // The pointer's painted faces and what a press throws up under them (art/tap.webp: 6 columns, 2 rows).
  const FACES = ['calm', 'glad', 'fierce', 'cut', 'hurt', 'weak'], STRIKES = ['crit', 'sharp', 'plain', 'miss', 'parry', 'crack'];
  const tapCell = (x, y) => `${x * 20}% ${y * 50}%`, TASTES = ['heat', 'cold', 'oil', 'shock'];
  let faceTimer = null, strikeTurn = 0;
  function setFaceExpr(expr) { const el = $('capPoint'); if (el) el.style.backgroundPosition = tapCell(Math.max(0, FACES.indexOf(expr)), 0); }
  // How the pointer answers a press, at once: [face, lasts ms, how far it is driven at the foe, frames of the face, size and frames of the strike].
  const PUNCH = {
    plain: ['glad', 210, .95, ['scale(1.3,1.12)', 'scale(.94,1.06)'], .2, ['scale(.55)', 'scale(1.12)', 'scale(1.2)']],
    crit: ['fierce', 360, .86, ['scale(1.75,1.5)', 'scale(1.35)', 'scale(.95)'], .3, ['scale(.5) rotate(-14deg)', 'scale(1.12)', 'scale(1)']],
    sharp: ['cut', 290, .97, ['scale(.82,1.25)', 'scale(1.1,.95)'], .26, ['scale(.25)', 'scale(1.1)', 'scale(1.16)']],
    crack: ['fierce', 290, .92, ['scale(1.45,1.25)', 'scale(.95,1.04)'], .26, ['scale(.5)', 'scale(1.1)', 'scale(1.2)']],
    parry: ['fierce', 320, .9, ['scale(1.5,1.3)', 'scale(.95)'], .28, ['scale(.5)', 'scale(1.12)', 'scale(1.2)']],
    held: ['weak', 300, 1, ['translateX(-9%) scale(1.12,.88)', 'translateX(7%)', 'translateX(-4%)'], 0], miss: ['hurt', 380, 1, ['translateX(-16%) scale(1.1,.86)', 'translateX(14%) rotate(9deg)', 'translateX(-9%) rotate(-6deg)', 'translateX(5%)'], .19, ['scale(.6)', 'scale(1)', 'scale(1.1)']]
  };
  // tastes: what this press put on the foe, one, or two when they react. Their wreath opens round the strike, so a crit or a cut stays as it is.
  function tapReact(deg, kind, tastes = []) {
    const face = $('capPoint'); if (!face) return;
    const [expr, ms, push, moves, size, throwUp] = PUNCH[kind];
    setFaceExpr(expr); clearTimeout(faceTimer);
    // The look outlasts the few frames the pointer stands still, or nobody sees it.
    faceTimer = setTimeout(() => { if (activeTarget && $('capPoint')) setFaceExpr(defaultFaceExpr()); }, ms);
    if (stillness()) return;
    rerun(face, [...moves.map((transform, i) => ({ transform, offset: i / moves.length, easing: 'ease-out' })), { transform: 'none' }], ms * .85);
    // `scale` of a layer as large as the ring moves the tip towards the middle; the turning itself stays in `transform`.
    if (push < 1) for (const id of ['capNeedle', 'capFace']) $(id)?.animate?.([{ scale: push, easing: 'ease-out' }, { scale: 1 }], 130);
    const all = $('captureRing')?.querySelectorAll?.('.tap-fx');
    const spot = { left: (50 + 40.56 * Math.sin(deg * Math.PI / 180)).toFixed(2) + '%', top: (50 - 40.56 * Math.cos(deg * Math.PI / 180)).toFixed(2) + '%' }, wreaths = $('captureRing')?.querySelectorAll?.('.tap-el');
    if (wreaths?.length) tastes.slice(0, 2).forEach((taste, i) => {
      const el = wreaths[i], turn = i ? 30 : 0, at = (s, r) => `translate(-50%,-50%) rotate(${turn + r}deg) scale(${s})`;
      Object.assign(el.style, spot, { width: `calc(var(--ring)*${tastes.length > 1 ? .4 : .34})`, backgroundPosition: tapCell(TASTES.indexOf(taste), 2) });
      rerun(el, seen([{ opacity: 1, transform: at(.45, -20), easing: 'cubic-bezier(.1,.8,.3,1)' }, { opacity: 1, transform: at(1, 0), offset: .35 }, { opacity: 1, transform: at(1.04, 4), offset: .65 }, { opacity: 0, transform: at(1.2, 10) }]), { duration: 460, delay: i * 90 });
    });
    if (!size || !all?.length) return;
    const el = all[strikeTurn++ % all.length], spin = kind === 'sharp' ? `rotate(${Math.round(deg + (strikeTurn % 2 ? 0 : 90))}deg) ` : '', at = t => `translate(-50%,-50%) ${spin}${t}`;
    Object.assign(el.style, spot, { width: `calc(var(--ring)*${size})`, backgroundPosition: tapCell(STRIKES.indexOf(kind), 1), zIndex: kind === 'sharp' ? 1 : 0 });
    rerun(el, seen([{ opacity: 1, transform: at(throwUp[0]), easing: 'cubic-bezier(.1,.8,.3,1)' }, { opacity: 1, transform: at(throwUp[1]), offset: .4 }, { opacity: 0, transform: at(throwUp[2]) }]), kind === 'crit' ? 300 : 220);
  }
  function defaultFaceExpr() {
    const b = activeTarget?.battle;
    const lives = b ? b.lives : Math.ceil(capStab / 34);
    if (lives <= 1) return 'weak';
    if (ringCombo() >= 5) return 'fierce';
    return 'calm';
  }
  let ringBannerTimer = null;
  function showRingBanner(text, color = '#ffe066', ms = 1400) {
    const el = $('ringBanner');
    if (!el) return;
    el.classList?.remove?.('is-phase');
    el.textContent = text;
    el.style.borderColor = color;
    el.hidden = false;
    clearTimeout(ringBannerTimer);
    if (ms > 0) ringBannerTimer = setTimeout(() => { if ($('ringBanner')) $('ringBanner').hidden = true; }, ms);
  }
  const SKILL_VFX = {
    quantum: 'slash', armor_break: 'slash', overcharge: 'slash', fry_drum: 'slash',
    torch: 'fire', boil_pot: 'fire', kiln: 'fire', solar: 'fire', feast: 'fire', oven: 'oil',
    cryo: 'ice', sousvide: 'ice', centrifuge: 'bolt', prep: 'buff', dark_dish: 'debuff',
    freezer: 'ice', smoker: 'ice', mortar: 'ice',
    microwave: 'bolt', fever_beat: 'bolt',
    jar: 'shield', last_bite: 'shield', steamer: 'heal',
    iron_plate: 'shield', counter_parry: 'shield', combo_lock: 'shield',
    hands: 'heal', vamp_feast: 'heal'
  };
  const vfxKindForSkill = id => SKILL_VFX[id] || 'atk';
  // How hot a fight is: the combo decides, in HEAT steps. The number shows the combo itself; the fire shows the heat,
  // which goes down slowly after a broken combo (coolFire). All of it is transform and opacity on elements that are there from the start.
  // 25 is a full combo in the rating (rateBattle). A steady player lands about one press a second: 40 takes some 40 s of a boss fight (70 to 110 s).
  const HEAT = [5, 12, 25, 40], heatOf = n => HEAT.filter(x => n >= x).length;
  const HEAT_NAMES = [_t('热身完毕'), _t('火力全开'), _t('锅都沸了'), _t('末日狂宴')];
  const stillness = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Settings > effects off: no fire, food, light, chips or strikes. What tells the player something stays: the pointer's answer, words, numbers.
  // Starts the animation of an element that is used again. It keeps hold of the last one: getAnimations() would lay out the page in the middle of a press.
  const rerun = (el, frames, how) => { el?.run?.cancel?.(); if (el) el.run = el.animate?.(frames, how); };
  const plain = () => stillness() || window.BistroAudio?.fx?.() === false;
  // Stove fire behind the ring. The flames are painted (art/heat.webp); the canvas only bends them: a wave runs from the root to the tip, two flames
  // deep, and small ones come loose. It grows with the heat and a press fans the pressed side. A crit or a new step tosses food up as well.
  // It dresses the fight: pointer, arc and foe stay the brightest things. 30 pictures a second, and none while no flame burns.
  const TOSS = [['p_flame_chili', 'p_milk_shroom', 'smog_onion'], ['ember_pepper', 'rust_snail', 'banana_leaf']];
  const heatHtml = () => '<div class="heat-fx" id="heatFx" aria-hidden="true"><canvas id="heatFire"></canvas>' + ['l', 'r'].map((side, k) => `<div class="hf ${side}"><i class="hf-puff"></i><i class="hf-puff b"></i>`
    + TOSS[k].map(id => `<span class="hf-food">${itemIco(D.ITEMS[id])}</span>`).join('') + '</div>').join('') + '</div>';
  const FIRE = { cell: 200, foot: 194, low: [0, .66, .82, .96, 1.1], tall: [0, 0, .82, .96, 1.1] };
  let firePic = null, fireDim = null, fire = null;
  function lightFire() {
    const el = $('heatFire'), g = el?.getContext?.('2d'); fire = null;
    if (!g || typeof Image === 'undefined') return;
    if (!firePic) { firePic = new Image(); firePic.onload = () => {
      fireDim = document.createElement('canvas'); fireDim.width = firePic.naturalWidth; fireDim.height = firePic.naturalHeight; const c = fireDim.getContext('2d');   // the flame behind: the same picture, darker
      c.drawImage(firePic, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#2a1420a0'; c.fillRect(0, 0, fireDim.width, fireDim.height); burn();
    }; firePic.src = './art/heat.webp'; }
    const W = el.clientWidth, H = el.clientHeight, R = $('captureRing').clientWidth, dpr = Math.min(1.5, window.devicePixelRatio || 1), top = -el.offsetTop, deck = $('heatFx').clientHeight;
    el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const one = (right, kind, size, y, ph) => ({ right, kind, size, x: W * .04 + size * .5, y: top + y, ph, h: 0, flare: 0, lean: 0, push: 0, next: 0 });
    fire = { el, g, px: dpr, W, H, pace: 14, gap: 30, seen: 0, last: 0, t: 0, on: false, bits: [], flames: [false, true].flatMap(right => [one(right, 'tall', R * .46, R * .46 - deck * .045, right ? 2.1 : .4), one(right, 'low', R * .42, deck * .975, right ? 4.4 : 3.2)]) };
  }
  // side: true right, false left, null both.
  function fanFire(side, force) {
    if (fire?.el !== $('heatFire')) lightFire();
    if (!fire) return;
    for (const f of fire.flames) if (side === null || f.right === side) { f.flare = Math.min(1, f.flare + force); f.push -= force * 9; f.next = 0; }
    burn();
  }
  function burn() { if (window.BistroAudio?.fx?.() === false) return; if (fire?.el !== $('heatFire')) lightFire(); if (fire && !fire.on) { const me = fire; me.on = true; me.last = me.seen = 0; requestAnimationFrame(now => fireStep(me, now)); } }
  // Each strip leans from where the one above ends to where the one below starts, so the outline stays one line.
  function flamePic(f, pic, col, h, t, wide, strips) {
    const { g, px } = fire, { cell, foot } = FIRE, S = f.size * h, k = S / cell * (1 + .06 * Math.sin(t * 5.3 + f.ph)), row = f.kind === 'tall' ? cell : 0, dy = foot / strips, way = f.right ? -1 : 1;
    const bend = v => S * Math.pow(v, 1.25) * (.085 * Math.sin(v * 5 - t * 7 + f.ph) + .035 * Math.sin(v * 9 - t * 11.5 + f.ph * 2)) + S * v * v * f.lean;
    const X = (f.right ? fire.W - f.x : f.x) * px, Y = f.y * px, high = dy * k;
    let x0 = bend(1);
    for (let i = 0; i < strips; i++) {
      const v1 = 1 - (i + 1) / strips, v = v1 + .5 / strips, x1 = bend(v1), w = S * wide * (1 + .1 * v * Math.sin(v * 6 - t * 8.4 + f.ph)), more = i < strips - 1 ? 1 : 0;
      g.setTransform(px * way, 0, (x1 - x0) / high * px * way, px, X + x0 * px * way, Y - (foot - i * dy) * k * px);
      g.drawImage(pic, col * cell, row + i * dy, cell, dy + more, -w / 2, 0, w, high * (dy + more) / dy);
      x0 = x1;
    }
    g.setTransform(px, 0, 0, px, 0, 0);
  }
  // Bound to its own fight: a picture still due from the last fight must not drive the fire of the next one as well.
  function fireStep(f0, now) {
    if (f0 !== fire || !f0.el.isConnected || window.BistroAudio?.fx?.() === false) { f0.on = false; return; }
    const calm = stillness(), dt = f0.last ? Math.min(.13, (now - f0.last) / 1000) : .033;
    // The pointer comes first: when the screen falls behind for a while, the fire gives way (15 pictures a second, then 8).
    if (f0.seen) { f0.pace += (Math.min(100, now - f0.seen) - f0.pace) * .03; if (f0.pace > 21 && f0.gap < 125) { f0.gap = f0.gap < 60 ? 62 : 125; f0.pace = 12; $('heatFx').classList.add('slow'); } }
    f0.seen = now;
    if (f0.last && now - f0.last < f0.gap) return requestAnimationFrame(next => fireStep(f0, next));
    f0.last = now; if (!calm) f0.t += dt;
    const { g, W, H, t } = f0, warm = activeTarget?.heat || 0, heat = Math.ceil(warm), part = warm > 0 ? warm - heat + 1 : 0, ease = part * part * (3 - 2 * part); let alive = false;
    const hot = heat > 3 || heat === 3 && part === 1 ? 2 : 0, blue = heat === 3 && !hot ? ease : 0;      // on the way down from step 3 the teal and plum fade
    g.clearRect(0, 0, W, H);
    if (fireDim) for (const f of f0.flames) {
      const sizes = FIRE[f.kind], want = heat ? sizes[heat - 1] + (sizes[heat] - sizes[heat - 1]) * ease : 0; f.h += (want - f.h) * Math.min(1, dt * (want > f.h ? 7 : 2.5));
      for (let left = dt; left > 0; left -= .03) { const d = Math.min(.03, left); f.push += (-f.lean * 190 - f.push * 13) * d; f.lean += f.push * d * .55; } f.flare *= Math.exp(-dt * 5.5);
      const h = calm ? want : f.h + f.flare * (.34 + (want ? 0 : .28));
      if (h < .06) continue;
      alive = true; flamePic(f, fireDim, hot + 1, h * 1.08, t * .8 + 1.7, 1.05, 9); flamePic(f, firePic, hot, h, t, 1, 13);
      if (blue > .04) { g.globalAlpha = blue; flamePic(f, firePic, 2, h, t, 1, 13); g.globalAlpha = 1; }
      if (!calm && heat && (f.next -= dt) <= 0 && f0.bits.length < 12) {
        f.next = (1.5 - heat * .25) * (.6 + Math.random() * .8);
        f0.bits.push({ right: f.right, x: f.x + (Math.random() - .6) * f.size * .3, y: f.y - f.size * h * (.55 + Math.random() * .3), s: 15 + Math.random() * 13, life: 0, max: .7 + Math.random() * .5, up: 60 + Math.random() * 50, ph: Math.random() * 6, pic: Math.random() < .6 ? [hot + (Math.random() < .5 ? 0 : 1), 1] : [heat >= 3 && Math.random() < .5 ? 1 : 0, 2] });
      }
    }
    f0.bits = calm ? [] : f0.bits.filter(b => (b.life += dt) < b.max);
    for (const b of f0.bits) {
      const p = b.life / b.max, s = b.s * (1 - p * .65); alive = true; g.save();
      g.translate(b.right ? W - b.x : b.x, b.y - b.up * p); if (b.right) g.scale(-1, 1);
      g.translate(Math.sin(b.life * 9 + b.ph) * 4, 0); g.rotate(Math.sin(b.life * 7 + b.ph) * .3); g.globalAlpha = Math.min(1, (1 - p) * 2.5) * .9;
      g.drawImage(firePic, b.pic[0] * 200, b.pic[1] * 200, 200, 200, -s / 2, -s / 2, s, s); g.restore();
    }
    g.globalAlpha = 1;
    if (alive && !calm) requestAnimationFrame(next => fireStep(f0, next)); else f0.on = false;
  }
  const tipHtml = '<div class="tip-pop" aria-hidden="true"></div><div class="tip-pop" aria-hidden="true"></div>';
  let tipTurn = 0;
  function setHeat(n) { activeTarget.heat = n; const fx = $('heatFx'); if (fx?.dataset) fx.dataset.heat = Math.ceil(n); burn(); }
  // A broken combo turns the fire down to what the combo is worth now, step by step, as a stove that is shut. COOL: seconds to leave each step.
  // Five new hits take about 5 s, twice that for a slow hand: the last step lasts 11 s, so a player who goes on hitting catches the fire before it is out.
  const COOL = [0, 11, 3, 2.5, 2.5];
  function coolFire(t, dt) {
    const floor = heatOf(t.battle.combo), heat = t.heat || 0;
    if (heat <= floor) return;
    const next = Math.max(floor, heat - dt / COOL[Math.ceil(heat)]);
    if (Math.ceil(next) !== Math.ceil(heat)) setHeat(next); else t.heat = next;
  }
  function flashSides(right, strong) {
    if (plain()) return;
    fanFire(right, strong ? .85 : .5); if (strong) { fanFire(!right, .35); toss(right, 2); }
  }
  // Food flies up from behind the ring on one side, turns over and drops back.
  function toss(right, n) {
    const box = $('heatFx')?.querySelector?.(right ? '.hf.r' : '.hf.l'), out = right ? 1 : -1;
    if (!box || plain()) return;
    const food = [...box.querySelectorAll('.hf-food')], from = activeTarget.tossed = (activeTarget.tossed || 0) + 1;
    for (let i = 0; i < n; i++) {
      const x = out * (4 + i * 17 + Math.random() * 8), y = -(74 + (i * 31) % 44 + Math.random() * 16), turn = out * (120 + Math.random() * 120);
      food[(from + i) % food.length].animate?.([
        { opacity: 1, transform: 'translate(0,20px) scale(.6)', easing: 'cubic-bezier(.2,.7,.4,1)' },
        { opacity: 1, transform: `translate(${x * .7}px,${y}px) rotate(${turn * .55}deg)`, offset: .42, easing: 'cubic-bezier(.6,0,.8,.4)' },
        { opacity: 1, transform: `translate(${x}px,${y * .2}px) rotate(${turn}deg)`, offset: .85 }, { opacity: 0, transform: `translate(${x}px,10px) rotate(${turn * 1.15}deg) scale(.8)` }], { duration: 620 + i * 70, delay: i * 35 });
    }
    box.querySelectorAll('.hf-puff').forEach((el, i) => el.animate?.([{ opacity: .9, transform: 'scale(.35)' }, { opacity: .8, transform: `translate(${out * (6 + i * 14)}px,${-16 - i * 12}px)`, offset: .4 }, { opacity: 0, transform: `translate(${out * (9 + i * 18)}px,${-24 - i * 14}px) scale(1.12)` }], { duration: 430, easing: 'ease-out' }));
  }
  // The number jumps at every hit; at a new step it leaps.
  function bumpCombo(leap, strong) {
    if (stillness()) return;
    $('arenaCombo')?.querySelector?.('.combo-num')?.animate?.(leap
      ? [{ transform: 'scale(.7)' }, { transform: 'scale(2.1) rotate(-6deg)', offset: .22 }, { transform: 'scale(.88) rotate(3deg)', offset: .5 }, { transform: 'scale(1.16)', offset: .72 }, { transform: 'none' }]
      : [{ transform: `translateY(${strong ? -6 : -3}px) scale(${strong ? 1.42 : 1.24})` }, { transform: 'scale(.95)', offset: .6 }, { transform: 'none' }], { duration: leap ? 620 : strong ? 210 : 160, easing: 'ease-out' });
  }
  // What was special about a press (crit, precise, armour cracked, parry, blocked, miss): it jumps up at the pointer and is gone upwards within half a second.
  // A plain hit says nothing here; the middle counts it.
  function tipPop(deg, word, kind) {
    const stage = $('captureRing'), all = stage?.querySelectorAll?.('.tip-pop');
    if (!all?.length) return;
    const i = tipTurn++ % all.length, a = deg * Math.PI / 180, left = (50 + 40.56 * Math.sin(a)).toFixed(2) + '%', top = (50 - 40.56 * Math.cos(a)).toFixed(2) + '%', el = all[i], calm = stillness();
    el.className = 'tip-pop ' + kind; el.textContent = word;
    Object.assign(el.style, { left, top });
    const big = kind === 'crit' ? 1.45 : 1.25, up = ['crit', 'parry', 'crack'].includes(kind) ? .045 : 0, at = (y, s) => calm ? 'translate(-50%,-100%)' : `translate(-50%,calc(-100% - var(--ring)*${y + up})) scale(${s})`;   // up: room for the face, which grows
    if (!word) el.run?.cancel?.();
    else rerun(el, [{ opacity: 1, transform: at(0, .4), easing: 'cubic-bezier(.2,.9,.4,1)' }, { opacity: 1, transform: at(.045, big), offset: .2 }, { opacity: 1, transform: at(.04, 1), offset: .36, easing: 'ease-in' }, { opacity: 0, transform: at(.2, .85) }], kind === 'crit' ? 620 : 500);
  }
  // Pieces that break off (art/shards.webp). Each place has its own few elements, made with the fight and used in turn, so nothing piles up in a long one.
  // Row 0 iron, row 1 red enamel, row 2 plate, its two halves and a star.
  const shardAt = (x, y) => `background-position:${(x * 100 / 3).toFixed(2)}% ${y * 50}%`;
  const chips = (kind, n) => Array.from({ length: n }, (_, i) => `<i class="chip ${kind}" style="${shardAt(i % 4, kind === 'iron' ? 0 : 1)}" aria-hidden="true"></i>`).join('');
  // The dots of the track are bulbs, every other one in one picture: they lie under the arc, over the track (see `face`).
  const bulbs = k => `<svg class="bulbs ${k ? 'b' : 'a'}" viewBox="0 0 360 360" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-dasharray="0 50.96" stroke-dashoffset="${k ? -25.48 : 0}"><circle cx="180" cy="180" r="146" stroke-width="21" stroke-opacity=".28"/><circle cx="180" cy="180" r="146" stroke-width="12"/><circle class="hot" cx="180" cy="180" r="146" stroke-width="6"/></g></svg>`;
  const lightHtml = '<i class="glow in" aria-hidden="true"></i>' + bulbs(0) + bulbs(1);
  const ironHtml = `<div class="plate-fx" id="plateFx" aria-hidden="true">${['star', 'whole', 'left', 'right'].map((k, i) => `<i class="plate ${k}" style="${shardAt([3, 0, 1, 2][i], 2)}"></i>`).join('')}${chips('iron', 8)}</div>`;
  // Hidden until they move, so that waiting pieces cost nothing. busy: the phone falls behind (fireStep), then a common hit throws nothing.
  const seen = frames => frames.map(k => ({ visibility: 'visible', ...k })), busy = () => fire?.gap > 30;
  // Throws n pieces from one spot: out along (dx, dy), then down.
  function throwChips(box, kind, n, { left, top, dx = 0, dy = -1, far = 40 }) {
    const all = box?.querySelectorAll?.(':scope > .chip.' + kind);
    if (!all?.length || plain()) return;
    for (let i = 0; i < n; i++) {
      const at = box.chipTurn = ((box.chipTurn || 0) + 1) % all.length, el = all[at], go = far * (.7 + Math.random() * .6), turn = (Math.random() < .5 ? -1 : 1) * (140 + Math.random() * 200);
      const x = dx * go + (n > 3 ? ((i + .5) / n * 2 - 1) * far * 1.5 : (Math.random() - .5) * far * .9), y = dy * go + (Math.random() - .5) * far * .4, size = .75 + Math.random() * .5;
      if (left) Object.assign(el.style, { left, top });
      el.animate?.(seen([{ opacity: 1, transform: `translate(-50%,-50%) scale(${size * .7})`, easing: 'cubic-bezier(.2,.7,.5,1)' },
        { opacity: 1, transform: `translate(calc(-50% + ${x * .75}px),calc(-50% + ${y}px)) rotate(${turn * .5}deg) scale(${size})`, offset: .38, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { opacity: 1, transform: `translate(calc(-50% + ${x * 1.15}px),calc(-50% + ${y + far * 1.1}px)) rotate(${turn * .9}deg) scale(${size})`, offset: .82 },
        { opacity: 0, transform: `translate(calc(-50% + ${x * 1.25}px),calc(-50% + ${y + far * 1.6}px)) rotate(${turn}deg) scale(${size * .8})` }]), { duration: 560 + Math.random() * 160 });
    }
  }
  // The health a hit takes breaks off the band where it now ends (105 of 360 from the centre).
  function chipFoe(pct, lost) {
    if (busy() || !lit()) return;
    const a = pct * 3.6 * Math.PI / 180, s = Math.sin(a), c = Math.cos(a);
    throwChips($('captureRing'), 'red', lost > 5 ? 5 : lost > 1.5 ? 3 : 2, { left: (50 + 29.2 * s).toFixed(2) + '%', top: (50 - 29.2 * c).toFixed(2) + '%', dx: s, dy: -c, far: 34 });
  }
  // The end of the band answers every hit: a bright notch kicks out where the health now ends, bigger for a big hit, and is gone at once.
  function tipFoe(pct, lost) {
    const hand = $('hpTip'), el = hand?.firstElementChild;
    if (!el?.animate || plain()) return;
    hand.style.transform = `rotate(${(pct * 3.6).toFixed(1)}deg)`;
    const big = lost > 5 ? 1.5 : lost > 1.5 ? 1.25 : 1;
    activeTarget.tip?.cancel();
    activeTarget.tip = el.animate([{ opacity: 1, transform: `scale(${1.5 * big},1.05)` }, { opacity: 1, transform: `scale(${big},${1.25 + .1 * big})`, offset: .3, easing: 'ease-in' }, { opacity: 0, transform: 'scale(.4,.8)' }], 300);
  }
  // Light and chips on the ring come with the rapid taps only: while the player aims, nothing moves on the track but the pointer.
  const lit = () => !!activeTarget?.rush;
  function pulseRing(strong) {
    const ring = $('captureRing');
    if (plain() || busy() || !ring?.querySelectorAll) return;
    ring.querySelectorAll('.bulbs').forEach(x => x.animate?.([{ opacity: .85 }, { opacity: .5 }], 240));
    ring.querySelectorAll('.glow').forEach(x => x.animate?.([{ opacity: strong ? .7 : .5 }, {}], strong ? 300 : 200));
  }
  // Iron on the foe. crack: one plate gives way; bare: the last one splits in two; mend: the halves close again.
  function plateFx(note) {
    const box = $('plateFx'), part = k => box?.querySelector?.('.plate.' + k), still = stillness(), mid = 'translate(-50%,-50%)';
    if (!part('whole')?.animate) return;
    box.querySelectorAll('.plate').forEach(el => el.run?.cancel?.());        // not getAnimations(), see rerun
    if (still) return void rerun(part('whole'), seen([{ opacity: .9 }, { opacity: 0 }]), 500);
    const show = (k, frames, duration, more) => rerun(part(k), seen(frames), { duration, ...more });
    if (note === 'mend') return void [['left', -1], ['right', 1]].forEach(([k, d]) => show(k, [{ opacity: 0, transform: `${mid} translateX(${d * 70}px) rotate(${d * 14}deg)` }, { opacity: 1, transform: mid, offset: .45, easing: 'ease-out' }, { opacity: 1, transform: mid + ' scale(1.06)', offset: .55 }, { opacity: 0, transform: mid }], 620));
    const hit = [{ opacity: 0, transform: mid + ' scale(1.25)' }, { opacity: 1, transform: mid + ' scale(.94)', offset: .25 }, { opacity: 1, transform: mid + ' translateX(-5px)', offset: .4 }, { opacity: 1, transform: mid + ' translateX(5px)', offset: .55 }];
    if (note === 'crack') { show('whole', [...hit, { opacity: 1, transform: mid, offset: .7 }, { opacity: 0, transform: mid + ' scale(.97)' }], 460); return throwChips(box, 'iron', 4, { far: 62 }); }
    show('whole', [...hit, { opacity: 1, transform: mid + ' scale(1.05)', offset: .99 }, { opacity: 0, transform: mid }], 190);
    show('star', [{ opacity: 1, transform: mid + ' scale(.4)' }, { opacity: 1, transform: mid + ' scale(1.5) rotate(12deg)', offset: .4 }, { opacity: 0, transform: mid + ' scale(1.7) rotate(16deg)' }], 340, { delay: 170 });
    for (const [k, d] of [['left', -1], ['right', 1]]) show(k, [{ opacity: 1, transform: mid, easing: 'cubic-bezier(.15,.7,.4,1)' },
      { opacity: 1, transform: `${mid} translate(${d * 58}px,-26px) rotate(${d * 24}deg)`, offset: .4, easing: 'cubic-bezier(.6,0,.9,.6)' },
      { opacity: 1, transform: `${mid} translate(${d * 92}px,46px) rotate(${d * 62}deg)`, offset: .8 }, { opacity: 0, transform: `${mid} translate(${d * 104}px,84px) rotate(${d * 80}deg)` }], 820, { delay: 180 });
    setTimeout(() => throwChips(box, 'iron', 8, { far: 96 }), 180);
  }
