var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// The show of a knife duel (rules and pages: duel.js). It fills the screen: the two diners and a countdown, three rounds, the painted letters of a fight.
// A round is two throws seen through the same sight. First the keeper throws at the player, who cuts. Then the player throws back, and the keeper cuts.
// A throw that is missed flies on: into the camera, or into the face of the keeper.
// The keeper's moves are on this screen and nowhere else. It is emptied when the show ends, on purpose.
// Only transform and opacity move, so the phone's compositor does the work. All pictures are painted (art/duel-*.webp).
(function (global) {
  'use strict';
  const ART = ['duel-stage', 'duel-tofu', 'duel-ring', 'duel-top', 'duel-side', 'duel-low', 'duel-wipe', 'duel-words'], FACE = { fierce: 0, scared: 1, plain: 2, smug: 3, splat: 4, drips: 5, crumbs: 6, blade: 7 };
  const SIDE = .8;                                          // how much of its cell the tofu fills
  const T = { face: 620, count: 430, go: 430, round: 760, sight: 380, fly: 620, freeze: 110, drift: 1250, back: 480, driftBack: 1000, wipe: 620, end: 2100 };
  const FLY = 'cubic-bezier(.55,.05,.9,.55)', POP = 'cubic-bezier(.2,.9,.3,1.25)', SOFT = 'cubic-bezier(.12,.75,.3,1)';
  let pics = null, show = null;
  // Fetched when the player looks at a rival, so that nothing is missing when the show starts.
  const load = () => pics ||= Promise.all([...ART, 'heat', 'tap', 'end-back', 'end-zh', 'end-en', 'shards'].map(n => { const i = new Image(); i.src = `./art/${n}.webp`; return i.decode().catch(() => { pics = null; }); }));
  const later = ms => new Promise(done => setTimeout(done, ms));

  // film: mine, theirs, end, foe (duel.js). me: { name, look }. ending(box, won): the letters of a fight. Resolves with true when the show ran to its end or was skipped, false when it was closed.
  async function play({ film, me, G, H, raw, ending, calm }) {
    close();
    const box = document.getElementById('duelStage'), U = global.RIFT_DUEL, plain = calm || global.BistroAudio?.fx?.() === false;
    const run = show = { box, G, stop: null, skip: false, gone: false }, STOP = {};
    const halt = new Promise((_, no) => { run.stop = () => no(STOP); }); halt.catch(() => {});
    const wait = ms => Promise.race([later(ms), halt]);
    box.className = 'duel-stage' + (calm ? ' calm' : '') + (plain ? ' plain' : ''); box.hidden = false;
    // ---- What stands on the stage. Sizes come from the box: r is 1000 units of the board.
    const w = box.clientWidth, h = box.clientHeight, r = Math.min(w * .33, h * .2), cx = w / 2, cy = h * .585, far = { x: cx, y: h * .32 }, cell = 2 * (1000 / (2 * Math.SQRT2)) / SIDE * r / 1000;
    const man = (look, cls) => { const n = Number.isInteger(look) && look >= 0 && look < 16 ? look : 8; return `<i class="ds-man ${cls}" style="--c:${n % 8};--row:${n < 8 ? 0 : 2}"></i>`; };
    const word = (n, cls = '') => `<i class="ds-word ${cls}" style="${n === 'round' ? '' : `background-position:${'123!'.indexOf(n) * 100 / 3}% 100%`}"></i>`;
    box.style.setProperty('--r', r + 'px'); box.style.setProperty('--cy', cy + 'px'); box.style.setProperty('--far', far.y + 'px'); box.style.setProperty('--cell', cell + 'px');
    box.innerHTML = `<div class="ds-world"><i class="ds-back"></i><i class="ds-rays"></i>${man(film.foe.look, 'foe')}<div class="ds-play"></div></div>
      <div class="ds-fire" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(i => `<i class="f${i}"></i>`).join('')}</div><i class="ds-side"></i><i class="ds-top"></i><i class="ds-low"></i><div class="ds-embers" aria-hidden="true">${'<i></i>'.repeat(8)}</div>
      <div class="ds-over"></div>
      <div class="ds-score" hidden><span class="me"><small>${_t('你')}</small><b>0</b></span><em></em><span class="foe"><small>${raw(film.foe.name)}</small><b>0</b></span></div>
      <button class="pill-btn ds-skip" id="duelSkip">${_t('跳过动画')} »</button><div class="end-show" role="img" hidden></div>`;
    const q = s => box.querySelector(s), world = q('.ds-world'), field = q('.ds-play'), over = q('.ds-over'), score = q('.ds-score'), foe = q('.ds-man.foe');
    q('#duelSkip').onclick = e => { e?.stopPropagation(); if (run.skip) return; run.skip = true; run.stop(); };
    // With reduced motion every move jumps to its last frame.
    const move = (el, frames, ms, more = {}) => el.animate(frames, calm ? { duration: 1, fill: 'both' } : { duration: ms, fill: 'both', ...more });
    const add = (to, html) => { to.insertAdjacentHTML('beforeend', html); return to.lastElementChild; };
    const shake = (n, ms = 320) => { if (!calm) world.animate([[0, 0], [-1, .6], [.9, -.7], [-.6, -.4], [.4, .5], [0, 0]].map(([x, y]) => ({ transform: `translate(${x * n}px,${y * n}px) scale(1.03)` })).concat({ transform: 'none' }), { duration: ms }); };
    const flash = (cls = '') => { const f = add(over, `<i class="ds-flash ${cls}"></i>`); move(f, [{ opacity: calm ? 0 : .8 }, { opacity: 0 }], 200).finished.then(() => f.remove(), () => {}); };
    const px = v => v.toFixed(1) + 'px', at = ([x, y]) => `translate(${px(x * r / 1000)},${px(y * r / 1000)})`;

    // ---- One throw. mine: the player cuts, the tofu comes from the keeper. Otherwise it goes to the keeper, who cuts.
    async function throwOne(cut, tofu, points, mine) {
      field.innerHTML = '';
      const [ends, turn] = [cut?.map(U.rim), tofu ? tofu[2] / 10 : 0], spot = tofu || [0, 0, 0], hue = mine ? 'me' : 'foe';
      const sight = add(field, `<div class="ds-sight ${hue}"><i class="ds-ring"></i><svg viewBox="-1230 -1230 2460 2460">${ends ? `<line x1="${ends[0][0]}" y1="${ends[0][1]}" x2="${ends[1][0]}" y2="${ends[1][1]}"/>${ends.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="62"/>`).join('')}` : ''}</svg></div>`);
      const tag = add(over, `<b class="ds-tag ${hue}">${mine ? _t('你来切') : _t`${raw(film.foe.name)} 来切`}</b>`);
      move(sight, [{ opacity: 0, transform: 'scale(1.7) rotate(-50deg)' }, { opacity: 1, transform: 'none' }], T.sight, { easing: SOFT }); move(tag, [{ opacity: 0, transform: `translateX(${mine ? -60 : 60}px)` }, { opacity: 1, transform: 'none' }], 240, { easing: SOFT });
      if (!mine) move(foe, [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 420);
      else move(foe, [{ transform: 'none' }, { transform: 'translateY(6%) scale(1.06,.9)', offset: .55 }, { transform: 'translateY(-10%) scale(.96,1.08)', offset: .8 }, { transform: 'none' }], T.sight + 160);
      await wait(T.sight + (mine ? 60 : 0));
      // The way there: small in the distance, or large at the bottom edge.
      const away = `translate(${px(far.x - cx)},${px(far.y - cy)})`, home = at(spot), from = mine ? `${away} scale(.06) rotate(${turn - 620}deg)` : `translate(0px,${px(h - cy + cell)}) scale(2.6) rotate(${turn + 260}deg)`, there = `${home} rotate(${turn}deg)`, time = mine ? T.fly : T.back;
      const block = add(field, `<div class="ds-tofu"><i style="--n:${mine ? FACE.fierce : FACE.smug}"></i></div>`), middle = mine ? `translate(${px((far.x - cx) * .55 + spot[0] * r / 1000 * .35)},${px((far.y - cy) * .72)}) scale(.3) rotate(${turn - 240}deg)` : null;
      const path = [{ transform: from }, ...(middle ? [{ transform: middle, offset: .55 }] : []), { transform: there }];
      if (!plain) for (const late of [50, 100]) move(add(field, `<div class="ds-tofu ghost"><i style="--n:${FACE.plain}"></i></div>`), path, time, { delay: late, easing: mine ? FLY : SOFT }).finished.then(a => a.effect.target.remove(), () => {});
      field.append(block); move(block, path, time, { easing: mine ? FLY : SOFT });
      await wait(time);
      const hit = points > 0 || (cut && !tofu);
      block.firstElementChild.style.setProperty('--n', hit ? FACE.scared : mine ? FACE.fierce : FACE.smug);
      if (cut) blade(ends, hue);
      G.cue('hit'); if (hit) { flash(); G.feel(34, true); await wait(T.freeze); part(block, ends, spot, turn, hue); shake(7); } else await miss(block, there, mine);
      sight.classList.add('done');
      // The score of this cut jumps out beside the ring.
      const say = points >= 95 ? _t('完美对半！') : points >= 70 ? _t('漂亮！') : points >= 35 ? _t('切到了') : hit ? _t('只削到边') : mine ? _t('没切到！') : _t('躲开了！');
      const mark = add(over, `<div class="ds-mark ${spot[1] > 60 ? 'high' : ''} ${mine ? points >= 70 ? 'good' : hit ? '' : 'bad' : hit ? 'bad' : 'good'}"><b>+${points}</b><small>${say}</small></div>`);
      move(mark, [{ opacity: 0, transform: 'scale(.3) rotate(-10deg)' }, { opacity: 1, transform: 'scale(1.25) rotate(3deg)', offset: .55 }, { opacity: 1, transform: 'none' }], 340, { easing: 'ease-out' });
      sums[mine ? 0 : 1] += points; const num = q(`.ds-score .${mine ? 'me' : 'foe'} b`); num.textContent = sums[mine ? 0 : 1]; move(num, [{ transform: 'none' }, { transform: 'scale(1.5)' }, { transform: 'none' }], 320);
      await wait(calm ? 1500 : mine ? T.drift : T.driftBack);
      for (const el of [tag, mark]) move(el, [{ opacity: 1 }, { opacity: 0 }], 140).finished.then(() => el.remove(), () => {});
    }
    // The mark of the knife: a painted streak from end to end, a little over the rim.
    function blade([p, e], hue) {
      const long = Math.hypot(e[0] - p[0], e[1] - p[1]) * r / 1000 * 1.22, mid = [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2], turn = Math.atan2(e[1] - p[1], e[0] - p[0]) * 180 / Math.PI;
      const el = add(field, `<div class="ds-blade ${hue}" style="transform:${at(mid)} rotate(${turn}deg)"><i style="width:${px(long)};margin-left:${px(-long / 2)};background-position:100% ${px(cell * .17 - long * 1.5)}"></i></div>`).firstElementChild;
      move(el, [{ opacity: 1, transform: 'translateX(-50%) scale(0,2.4)' }, { opacity: 1, transform: 'scale(1,1.5)', offset: .09 }, { opacity: 1, transform: 'scale(1,.8)', offset: .3 }, { opacity: calm ? .8 : 0, transform: 'scale(1.03,.35)' }], 1100, { easing: 'ease-out' });
    }
    // Both parts drift apart, slowly. Each is the whole picture behind a clip; the bar on the cut is its inside.
    function part(block, ends, spot, turn, hue) {
      const [p, e] = ends, len = Math.hypot(e[0] - p[0], e[1] - p[1]), dir = [-(e[1] - p[1]) / len, (e[0] - p[0]) / len], size = cell * 1000 / r, a = -turn * Math.PI / 180;
      const own = v => { const x = v[0] - spot[0], y = v[1] - spot[1]; return [(x * Math.cos(a) - y * Math.sin(a)) / size + .5, (x * Math.sin(a) + y * Math.cos(a)) / size + .5]; };      // board to the cell of the picture, 0 to 1
      const P = own(p), E = own(e), n = [-(E[1] - P[1]), E[0] - P[0]], gap = v => (v[0] - P[0]) * n[0] + (v[1] - P[1]) * n[1], edge = (lo, hi) => [[lo, lo], [hi, lo], [hi, hi], [lo, hi]];
      const side = s => edge(0, 1).flatMap((v, i, l) => { const u = l[(i + 1) % 4], b = gap(v) * s, c = gap(u) * s, out = b >= 0 ? [v] : []; if (b * c < 0) { const k = b / (b - c); out.push([v[0] + (u[0] - v[0]) * k, v[1] + (u[1] - v[1]) * k]); } return out; });
      const rims = edge(.5 - SIDE / 2, .5 + SIDE / 2).flatMap((v, i, l) => { const u = l[(i + 1) % 4], b = gap(v), c = gap(u); if (b * c >= 0) return []; const k = b / (b - c); return [[v[0] + (u[0] - v[0]) * k, v[1] + (u[1] - v[1]) * k]]; });
      block.remove(); if (rims.length < 2) return;
      const chord = Math.hypot(rims[1][0] - rims[0][0], rims[1][1] - rims[0][1]), lean = Math.atan2(rims[1][1] - rims[0][1], rims[1][0] - rims[0][0]) * 180 / Math.PI, pc = v => (v * 100).toFixed(2) + '%';
      if (!plain) for (let i = 0; i < 3; i++) { const k = (i - 1) * .3, to = [spot[0] + (e[0] - p[0]) / len * k * 900, spot[1] + (e[1] - p[1]) / len * k * 900], bit = add(field, `<div class="ds-tofu bit"><i style="--n:${FACE.crumbs}"></i></div>`); move(bit, [{ opacity: 1, transform: `${at(spot)} scale(.15)`, easing: SOFT }, { opacity: 1, transform: `${at([to[0], to[1] - 260])} rotate(${40 - i * 50}deg) scale(${.32 + i * .08})`, offset: .4, easing: 'ease-in' }, { opacity: 0, transform: `${at([to[0] * 1.3, to[1] + 620])} rotate(${90 - i * 100}deg) scale(.35)` }], 1000); }
      for (const s of [1, -1]) {
        const shape = side(s); if (shape.length < 3) continue;
        const el = add(field, `<div class="ds-tofu half"><i style="--n:${FACE.scared};clip-path:polygon(${shape.map(v => v.map(pc).join(' ')).join()})"></i><em style="left:${pc((rims[0][0] + rims[1][0]) / 2)};top:${pc((rims[0][1] + rims[1][1]) / 2)};width:${pc(chord)};transform:translate(-50%,-50%) rotate(${lean.toFixed(1)}deg)"></em></div>`);
        const x = dir[0] * s, y = dir[1] * s, go = (d, fall, spin, big) => `translate(${px(spot[0] * r / 1000 + x * d * r)},${px(spot[1] * r / 1000 + y * d * r + fall * r)}) rotate(${(turn + spin * s).toFixed(1)}deg) scale(${big})`;
        move(el, [{ transform: go(0, 0, 0, 1), easing: SOFT }, { transform: go(.24, -.03, 7, 1.05), offset: .16, easing: 'linear' }, { transform: go(.36, .02, 13, 1.09), offset: .8, easing: 'ease-in' }, { transform: go(.5, .5, 24, 1.1), opacity: 1 }], 1350);
      }
    }
    // Nobody stopped it.
    async function miss(block, there, mine) {
      if (mine) {
        move(block, [{ transform: there }, { transform: `translate(0px,${px(h * .44 - cy)}) scale(${(w / cell * 1.25).toFixed(2)}) rotate(20deg)` }], 170, { easing: 'ease-in' }); await wait(170);
        block.remove(); flash('milk'); shake(16, 480); G.cue('miss'); G.feel([70, 30, 40], true);
        const splat = add(over, `<div class="ds-splat"><i style="--n:${FACE.splat}"></i><i class="drip" style="--n:${FACE.drips}"></i></div>`);
        move(splat.firstElementChild, [{ transform: 'scale(1.35)' }, { transform: 'scale(.96)', offset: .12 }, { transform: 'scale(1)', offset: .2 }, { transform: 'translateY(3%) scale(1,1.05)' }], 1200);
        move(splat.lastElementChild, [{ opacity: 0, transform: 'translateY(-12%) scaleY(.4)' }, { opacity: 1, offset: .2 }, { opacity: 1, transform: 'translateY(22%) scaleY(1.15)' }], 1250);
        move(splat, [{ opacity: 1 }, { opacity: 1, offset: .86 }, { opacity: 0 }], 1330).finished.then(() => splat.remove(), () => {});
      } else {
        const goal = `translate(${px(far.x - cx)},${px(far.y - cy + r * .02)})`;
        move(block, [{ transform: there }, { transform: `${goal} scale(.2) rotate(-200deg)` }], 230, { easing: 'ease-in' }); await wait(230);
        block.remove(); G.cue('miss'); G.feel(30);
        const splat = add(field, `<div class="ds-tofu"><i style="--n:${FACE.splat}"></i></div>`); move(splat, [{ transform: goal + ' scale(.15)' }, { transform: goal + ' scale(.62)', offset: .15 }, { transform: goal + ' scale(.52)', offset: .3 }, { opacity: 1, transform: goal + ' scale(.54)', offset: .8 }, { opacity: 0, transform: `${goal} translateY(14px) scale(.52)` }], 1000);
        move(foe, [{ transform: 'none' }, { transform: 'translateX(-10%) rotate(-14deg)', offset: .12 }, { transform: 'translateX(8%) rotate(9deg)', offset: .3 }, { transform: 'translateX(-5%) rotate(-5deg)', offset: .5 }, { transform: 'none' }], 900);
      }
    }
    // Three big dishes roll over the screen; the stage is changed behind them.
    async function wipe(i) {
      const el = add(over, `<div class="ds-wipe"><i class="band"></i><i class="dish" style="background-position:${i % 3 * 50}% 0"></i></div>`), back = i % 2 ? -1 : 1; el.style.setProperty('--way', back);
      if (calm) { el.remove(); field.innerHTML = ''; return; }
      move(el.firstElementChild, [{ transform: `translateX(${-150 * back}%) skewX(-12deg)` }, { transform: 'translateX(0) skewX(-12deg)', offset: .42 }, { transform: 'translateX(0) skewX(-12deg)', offset: .58 }, { transform: `translateX(${150 * back}%) skewX(-12deg)` }], T.wipe * 1.5, { easing: 'ease-in-out' });
      move(el.lastElementChild, [{ transform: `translateX(${-160 * back}%) rotate(${-300 * back}deg)` }, { transform: 'none', offset: .45 }, { transform: `rotate(${14 * back}deg)`, offset: .55 }, { transform: `translateX(${160 * back}%) rotate(${320 * back}deg)` }], T.wipe * 1.5, { easing: 'ease-in-out' }).finished.then(() => el.remove(), () => {});
      await wait(T.wipe * .75); field.innerHTML = '';
    }

    const sums = [0, 0];
    try {
      G.stage(true);
      await Promise.race([load(), later(2500), halt]);
      // ---- Both walk on, then three, two, one.
      const gate = add(over, `<div class="ds-gate"><span class="me">${man(me.look, '')}<b>${raw(me.name)}</b></span><span class="foe">${man(film.foe.look, '')}<b>${raw(film.foe.name)}</b></span></div>`), [left, right] = gate.children;
      move(q('.ds-back'), [{ transform: 'scale(1.35)' }, { transform: 'none' }], 2400, { easing: SOFT });
      move(left, [{ transform: 'translateX(-110%)' }, { transform: 'none' }], 380, { easing: POP }); move(right, [{ transform: 'translateX(110%)' }, { transform: 'none' }], 380, { easing: POP, delay: 90 }); G.cue('scan');
      await wait(T.face + 200);
      const stamp = (html, ms) => { const el = add(over, `<div class="ds-stamp">${html}</div>`); move(el, [{ opacity: 0, transform: 'scale(2.6)' }, { opacity: 1, transform: 'scale(.9)', offset: .22 }, { opacity: 1, transform: 'none', offset: .34 }, { opacity: 1, transform: 'none', offset: .78 }, { opacity: 0, transform: 'scale(.6)' }], ms); return el; };
      for (const n of ['3', '2', '1']) { const el = stamp(word(n), T.count); G.cue('tap'); shake(4, 180); await wait(T.count); el.remove(); }
      move(left, [{ transform: 'none' }, { transform: 'translateX(-115%)' }], 260, { easing: 'ease-in' }); move(right, [{ transform: 'none' }, { transform: 'translateX(115%)' }], 260, { easing: 'ease-in' });
      await wait(200); gate.remove(); score.hidden = false; move(score, [{ transform: 'translateY(-120%)' }, { transform: 'none' }], 300, { easing: POP });
      for (let i = 0; i < U.STEPS; i++) {
        box.dataset.round = i + 1; q('.ds-score em').innerHTML = Array.from({ length: U.STEPS }, (_, k) => `<i class="${k < i ? 'was' : k === i ? 'now' : ''}"></i>`).join('');
        const el = stamp(word('round') + word(String(i + 1)), T.round); G.cue('upgrade'); flash('soft'); await wait(T.round); el.remove();
        await throwOne(film.mine.c[i], film.theirs.t[i], film.end.steps[i][0], true);
        await throwOne(film.theirs.c[i], film.mine.t[i], film.end.steps[i][1], false);
        if (i < U.STEPS - 1) await wipe(i);
      }
    } catch (e) { if (e !== STOP) console.error(e); }
    if (run.gone) return false;
    // ---- Won or lost, as in a fight. A tap goes on to the card.
    for (const el of [field, over]) { el.getAnimations({ subtree: true }).forEach(a => a.cancel()); el.innerHTML = ''; }
    q('#duelSkip').hidden = true; score.hidden = false; for (const [k, v] of [['me', film.end.a], ['foe', film.end.b]]) q(`.ds-score .${k} b`).textContent = v; q('.ds-score em').innerHTML = '<i class="was"></i>'.repeat(U.STEPS);
    const won = film.end.won === 'challenger'; ending(q('.end-show'), won); G.feel(won ? [60, 40, 110] : [90], true);
    if (!calm) move(foe, won ? [{ transform: 'none' }, { transform: 'translateY(-10px) rotate(4deg)', offset: .3 }, { opacity: 0, transform: 'translateY(60%) rotate(16deg)' }] : [{ transform: 'none' }, { transform: 'translateY(-14%)', offset: .25 }, { transform: 'none', offset: .5 }, { transform: 'translateY(-14%)', offset: .75 }, { transform: 'none' }], 800);
    await Promise.race([later(T.end), new Promise(done => { box.onclick = done; })]);
    if (run.gone) return false;
    close(run); return true;
  }
  // Takes everything away. Called when the show is over and when its window is closed.
  function close(run = show) {
    if (!run || run !== show) return;
    show = null; run.gone = true; run.stop?.(); run.box.onclick = null; run.box.hidden = true; run.box.innerHTML = ''; delete run.box.dataset.round; run.G.stage(false);
  }
  global.RIFT_DUEL_STAGE = { load, play, close, skip: () => { if (!show || show.skip) return false; show.skip = true; show.stop(); return true; }, get on() { return !!show; } };
})(typeof window !== 'undefined' ? window : globalThis);
