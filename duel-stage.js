var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// The show of a knife duel (rules and pages: duel.js). It fills the screen: the two diners and a countdown, three rounds, the painted letters of a fight.
// A round is two throws seen through the same sight. First the keeper throws at the player, who cuts. Then the player throws back, and the keeper cuts.
// A throw that is missed flies on: into the camera, or into the face of the keeper.
// The keeper's moves are on this screen and nowhere else. It is emptied when the show ends, on purpose.
// When the knife touches the tofu, time slows down (slowly) until it is through, or past it, and the halves show how even the cut is.
// Only transform, scale and opacity move, so the phone's compositor does the work. All pictures are painted (art/duel-*.webp).
(function (global) {
  'use strict';
  const ART = ['duel-stage', 'duel-tofu', 'duel-ring', 'duel-top', 'duel-side', 'duel-low', 'duel-wipe', 'duel-words', 'duel-knife', 'lift'], FACE = { fierce: 0, scared: 1, plain: 2, smug: 3, splat: 4, drips: 5, crumbs: 6, blade: 7 };
  const SIDE = .8;                                          // how much of its cell the tofu fills
  const T = { face: 620, count: 430, go: 430, round: 760, sight: 380, fly: 620, drift: 1100, back: 480, driftBack: 900, wipe: 620, end: 2100 };
  // In ms: the knife on its way at full speed, slowly through the tofu (or beside it), out again, and the halves opening. near: how far the tofu has come when they touch.
  const SLOW = { lead: 130, cut: 480, out: 110, open: 260, rate: .3, near: .985 };
  const POP = 'cubic-bezier(.2,.9,.3,1.25)', SOFT = 'cubic-bezier(.12,.75,.3,1)';
  let pics = null, show = null;
  // Fetched when the player looks at a rival, so that nothing is missing when the show starts.
  const load = () => pics ||= Promise.all([...ART, 'heat', 'tap', 'end-back', 'end-zh', 'end-en', 'shards'].map(n => { const i = new Image(); i.src = `./art/${n}.webp`; return i.decode().catch(() => { pics = null; }); }));
  const later = ms => new Promise(done => setTimeout(done, ms));

  // film: mine, theirs, end, foe (duel.js). me: { name, look }. ending(box, won): the letters of a fight. card: the result card, its key is #duelLeave. Resolves with true when the show ran to its end or was skipped, false when it was closed.
  async function play({ film, me, G, H, raw, ending, card, calm }) {
    close();
    const box = document.getElementById('duelStage'), U = global.RIFT_DUEL, plain = calm || global.BistroAudio?.fx?.() === false;
    const run = show = { box, G, stop: null, next: null, skip: false, gone: false }, STOP = {};
    const halt = new Promise((_, no) => { run.stop = () => no(STOP); }); halt.catch(() => {});
    const wait = ms => Promise.race([later(ms), halt]);
    box.className = 'duel-stage' + (calm ? ' calm' : '') + (plain ? ' plain' : ''); box.hidden = false;
    // ---- What stands on the stage. Sizes come from the box: r is 1000 units of the board.
    const w = box.clientWidth, h = box.clientHeight, r = Math.min(w * .33, h * .2), cx = w / 2, cy = h * .45, tall = r * 1.55, feet = cy + r * .84, cell = 2 * (1000 / (2 * Math.SQRT2)) / SIDE * r / 1000;
    const man = (look, cls) => { const n = Number.isInteger(look) && look >= 0 && look < 16 ? look : 8; return `<i class="ds-man ${cls}" style="--c:${n % 8};--row:${n < 8 ? 0 : 2}"></i>`; };
    // The keeper stands in the middle of the sight, in the player's own look: at ease (people.png), or with both hands up (lift.webp), where the tofu or the knife is held.
    const look = Number.isInteger(film.foe.look) && film.foe.look >= 0 && film.foe.look < 16 ? film.foe.look : 8, palm = (global.RIFT_SCENE?.HANDS?.[look < 8 ? look : look + 8] || [0, -170]).map(v => v * tall / 200);
    const hands = { x: palm[0], y: feet + palm[1] - cy }, face = { x: 0, y: feet - tall * (look === 6 || look === 11 ? .5 : .62) - cy };      // from the middle of the sight
    const word = (n, cls = '') => `<i class="ds-word ${cls}" style="${n === 'round' ? '' : `background-position:${'123!'.indexOf(n) * 100 / 3}% 100%`}"></i>`;
    box.style.setProperty('--r', r + 'px'); box.style.setProperty('--cy', cy + 'px'); box.style.setProperty('--tall', tall + 'px'); box.style.setProperty('--feet', feet + 'px'); box.style.setProperty('--hx', palm[0] + 'px'); box.style.setProperty('--hy', palm[1] + 'px'); box.style.setProperty('--cell', cell + 'px');
    box.innerHTML = `<div class="ds-world"><i class="ds-back"></i><i class="ds-rays"></i><div class="ds-foe"><i class="ds-knife"></i>${man(look, '')}<i class="ds-lift" style="--c:${look % 8};--row:${look < 8 ? 0 : 2}"></i><i class="ds-glint"></i></div><div class="ds-play"></div></div>
      <div class="ds-fire" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(i => `<i class="f${i}"></i>`).join('')}</div><i class="ds-side"></i><i class="ds-top"></i><i class="ds-low"></i><div class="ds-embers" aria-hidden="true">${'<i></i>'.repeat(8)}</div>
      <div class="ds-over"></div>
      <div class="ds-score" hidden><span class="me"><small>${_t('你')}</small><b>0</b></span><em></em><span class="foe"><small>${raw(film.foe.name)}</small><b>0</b></span></div>
      <button class="pill-btn ds-skip" id="duelSkip">${_t('跳过动画')} »</button><div class="end-show" role="img" hidden></div>`;
    const q = s => box.querySelector(s), world = q('.ds-world'), field = q('.ds-play'), over = q('.ds-over'), score = q('.ds-score'), foe = q('.ds-foe'), knife = q('.ds-knife');
    q('#duelSkip').onclick = e => { e?.stopPropagation(); if (run.skip) return; run.skip = true; run.stop(); };
    // With reduced motion every move jumps to its last frame.
    const move = (el, frames, ms, more = {}) => el.animate(frames, calm ? { duration: 1, fill: 'both' } : { duration: ms, fill: 'both', ...more });
    const add = (to, html) => { to.insertAdjacentHTML('beforeend', html); return to.lastElementChild; };
    const shake = (n, ms = 320) => { if (!calm) world.animate([[0, 0], [-1, .6], [.9, -.7], [-.6, -.4], [.4, .5], [0, 0]].map(([x, y]) => ({ transform: `translate(${x * n}px,${y * n}px) scale(1.03)` })).concat({ transform: 'none' }), { duration: ms }); };
    const flash = (cls = '') => { const f = add(over, `<i class="ds-flash ${cls}"></i>`); move(f, [{ opacity: calm ? 0 : .8 }, { opacity: 0 }], 200).finished.then(() => f.remove(), () => {}); };
    const px = v => v.toFixed(1) + 'px', at = ([x, y]) => `translate(${px(x * r / 1000)},${px(y * r / 1000)})`;

    const pose = name => { foe.dataset.pose = name; };
    // The keeper pulls the knife from behind the back, lifts it over the head, and it glints.
    function draw() {
      pose('up');
      move(foe, [{ transform: 'none' }, { transform: 'translateY(3%) scale(1.05,.93)', offset: .3 }, { transform: 'translateY(-4%) scale(.97,1.06)', offset: .62 }, { transform: 'none' }], T.sight + 120);
      move(knife, [{ opacity: 1, transform: `translate(${px(tall * .3)},${px(tall * .55)}) rotate(150deg) scale(.4)`, easing: SOFT }, { opacity: 1, transform: 'rotate(-16deg) scale(1.12)', offset: .62 }, { opacity: 1, transform: 'rotate(8deg)' }], T.sight);
      move(q('.ds-glint'), [{ opacity: 0, transform: 'scale(0) rotate(-60deg)' }, { opacity: 1, transform: 'scale(1.25) rotate(10deg)', offset: .4 }, { opacity: 0, transform: 'scale(.2) rotate(70deg)' }], 420, { delay: T.sight - 120 });
    }
    // One swing towards the cut, then the knife goes away.
    const swing = (ends, slow) => {
      const to = ends && ends[0][0] + ends[1][0] > 0 ? 1 : -1;
      // In the slow moment the knife itself is on the line, so it leaves the hand.
      if (slow) move(knife, [{ opacity: 1, transform: 'rotate(8deg)' }, { opacity: 0, transform: `rotate(${70 * to}deg) scale(1.15)` }], SLOW.lead, { easing: 'ease-in' }).finished.then(() => foe.dataset.pose === 'up' && pose(''), () => {});
      else move(knife, [{ opacity: 1, transform: 'rotate(8deg)' }, { opacity: 1, transform: `rotate(${150 * to}deg) scale(1.25)`, offset: .2, easing: 'ease-out' }, { opacity: 1, transform: `rotate(${165 * to}deg) scale(1.2)`, offset: .7 }, { opacity: 0, transform: `rotate(${175 * to}deg) scale(.6)` }], 700).finished.then(() => foe.dataset.pose === 'up' && pose(''), () => {});
      return move(foe, [{ transform: 'none' }, { transform: `translateY(3%) rotate(${5 * to}deg) scale(1.08,.94)`, offset: .3 }, { transform: 'none' }], 460);
    };

    // Bullet time on and off: the kitchen darkens and slows down, and the view leans in to the tofu. The tune plays on as it is (the player's wish); only the sounds of the knife are slow.
    let dim = null;
    function slowly(on, spot = [0, 0]) {
      if (on === !!dim) return;
      for (const a of box.getAnimations({ subtree: true })) if (a.animationName) a.playbackRate = on ? .15 : 1;
      if (on) {
        dim = add(world, '<i class="ds-dim"></i>'); field.before(dim); move(dim, [{ opacity: 0 }, { opacity: 1 }], 90);
        world.style.transformOrigin = `${px(cx + spot[0] * r / 1000)} ${px(cy + spot[1] * r / 1000)}`;
        if (!plain) move(world, [{ scale: 1 }, { scale: 1.16 }], SLOW.cut, { easing: SOFT });
      } else {
        const old = dim; dim = null; move(old, [{ opacity: 1 }, { opacity: 0 }], 160).finished.then(() => old.remove(), () => old.remove());
        if (!plain) move(world, [{ scale: 1.16 }, { scale: 1 }], 180, { easing: 'ease-out' });
      }
    }
    // The part of the line, 0 to 1 from end to end, on which the knife is in the tofu. Beside a tofu that it misses: the part nearest to it.
    function within([p, e], [x, y, t]) {
      const c = Math.cos(t * Math.PI / 1800), s = Math.sin(t * Math.PI / 1800), half = 1000 / (2 * Math.SQRT2), turned = v => [v[0] * c + v[1] * s, v[1] * c - v[0] * s];
      const a = turned([p[0] - x, p[1] - y]), d = turned([e[0] - p[0], e[1] - p[1]]); let from = 0, to = 1;
      for (const k of [0, 1]) if (Math.abs(d[k]) > 1e-6) { const [u, v] = [(-half - a[k]) / d[k], (half - a[k]) / d[k]].sort((m, n) => m - n); from = Math.max(from, u); to = Math.min(to, v); } else if (Math.abs(a[k]) > half) to = -1;
      if (to > from) return [from, to];
      const near = Math.min(.8, Math.max(.2, -(a[0] * d[0] + a[1] * d[1]) / (d[0] * d[0] + d[1] * d[1]))); return [near - .15, near + .15];
    }
    // The knife goes along its line, edge first, and draws the streak behind it. It reaches the tofu when the tofu gets there.
    function carve(ends, spot, hue, mine, under, delay) {
      const [p, e] = ends, over = .11, dx = e[0] - p[0], dy = e[1] - p[1], long = Math.hypot(dx, dy) * r / 1000 * (1 + 2 * over), turn = Math.atan2(dy, dx) * 180 / Math.PI, [a, b] = within(ends, spot), on = k => [p[0] + dx * k, p[1] + dy * k];
      const total = SLOW.lead + SLOW.cut + SLOW.out, steps = [[-over, 0], [a, SLOW.lead / total], [b, 1 - SLOW.out / total], [1 + over, 1]], when = { delay, fill: 'forwards' };
      const streak = add(field, `<div class="ds-blade slow ${hue}" style="transform:${at(on(-over))} rotate(${turn}deg)"><i style="width:${px(long)};background-position:100% ${px(cell * .17 - long * 1.5)}"></i></div>`).firstElementChild;
      move(streak, steps.map(([k, offset]) => ({ transform: `scale(${((k + over) / (1 + 2 * over)).toFixed(4)},.9)`, offset })), total, when);
      // The handle is on the side of the one who cuts: below for the player, above for the keeper.
      const flip = (Math.cos((turn + 180) * Math.PI / 180) > 0) === mine ? 1 : -1, el = add(field, '<i class="ds-cleaver"></i>'); if (under) under.before(el);      // it passes behind a tofu that it misses, so the gap stays in sight
      move(el, steps.map(([k, offset], i) => ({ transform: `${at(on(k))} rotate(${(turn + 180).toFixed(1)}deg) scale(1,${flip})`, opacity: i === 3 ? 0 : 1, offset })), total, when).finished.then(() => el.remove(), () => {});
      return () => move(streak, [{ opacity: 1, transform: 'scale(1,.9)' }, { opacity: 0, transform: 'scale(1,.3)' }], 520, { easing: 'ease-out' });
    }

    // ---- One throw. mine: the player cuts, the tofu comes from the keeper. Otherwise it goes to the keeper, who cuts.
    async function throwOne(cut, tofu, points, mine) {
      field.innerHTML = '';
      const [ends, turn] = [cut?.map(U.rim), tofu ? tofu[2] / 10 : 0], spot = tofu || [0, 0, 0], hue = mine ? 'me' : 'foe';
      const sight = add(field, `<div class="ds-sight ${hue}"><i class="ds-ring"></i><svg viewBox="-1230 -1230 2460 2460">${ends ? `<line x1="${ends[0][0]}" y1="${ends[0][1]}" x2="${ends[1][0]}" y2="${ends[1][1]}"/>${ends.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="62"/>`).join('')}` : ''}</svg></div>`);
      const tag = add(over, `<b class="ds-tag ${hue}">${mine ? _t('你来切') : _t`${raw(film.foe.name)} 来切`}</b>`);
      move(sight, [{ opacity: 0, transform: 'scale(1.7) rotate(-50deg)' }, { opacity: 1, transform: 'none' }], T.sight, { easing: SOFT }); G.foley?.(mine ? 'sight' : 'draw'); move(tag, [{ opacity: 0, transform: `translateX(${mine ? -60 : 60}px)` }, { opacity: 1, transform: 'none' }], 240, { easing: SOFT });
      const away = `translate(${px(hands.x)},${px(hands.y - cell * SIDE * .2)})`, held = .42 * tall / (cell * SIDE);
      const block = add(field, `<div class="ds-tofu"><i style="--n:${mine ? FACE.fierce : FACE.smug}"></i></div>`);
      if (mine) {      // the keeper holds the tofu up, bends the knees and throws
        pose('up'); move(knife, [{ opacity: 0 }, { opacity: 0 }], 1);
        move(block, [{ transform: `${away} scale(0)` }, { transform: `${away} scale(${(held * 1.2).toFixed(3)})`, offset: .3 }, { transform: `${away} scale(${held.toFixed(3)})`, offset: .45 }, { transform: `${away} translateY(${px(tall * .06)}) scale(${held.toFixed(3)})`, offset: .85 }, { transform: `${away} scale(${held.toFixed(3)})` }], T.sight + 160);
        move(foe, [{ transform: 'none' }, { transform: 'none', offset: .45 }, { transform: 'translateY(2%) scale(1.06,.9)', offset: .85 }, { transform: 'translateY(-3%) scale(.97,1.06)' }], T.sight + 160);
      } else { block.style.opacity = 0; draw(); }
      await wait(T.sight + 160); if (mine) { move(foe, [{ transform: 'translateY(-3%) scale(.97,1.06)' }, { transform: 'none' }], 200); later(140).then(() => pose('')); } else block.style.opacity = 1;
      // The way there: small in the distance, or large at the bottom edge.
      const home = at(spot), spin = mine ? 360 : 0, there = `${home} scale(1) rotate(${turn}deg)`, time = mine ? T.fly : T.back;
      // Tofu and knife come at full speed and meet at the place that was set. Time slows down when they touch: the tofu does its last 1.5% while the knife goes through.
      // One animation holds all of it, so nothing waits. Every step names the same functions in the same order; otherwise the browser takes the shortest way round, and the tofu turns back halfway.
      const hit = points > 0 || (cut && !tofu), slow = !!cut && !calm, all = time + (slow ? SLOW.cut : 0), goal = spot.slice(0, 2).map(v => v * r / 1000);
      const start = mine ? [hands.x, hands.y - cell * SIDE * .2, held, 0] : [0, h - cy + cell, 2.6, turn + 260], end = [...goal, 1, turn + spin], bend = mine ? [hands.x * .5 + goal[0] * .3, hands.y * .7 + goal[1] * .1 - r * .7, held * 2 - .5] : [goal[0] * .5, (start[1] + goal[1]) / 2, 1.8];
      const on = k => { const [x, y, big, ang] = start.map((v, n) => n > 2 ? v + (end[n] - v) * k : v * (1 - k) ** 2 + 2 * bend[n] * k * (1 - k) + end[n] * k * k); return `translate(${px(x)},${px(y)}) scale(${big.toFixed(4)}) rotate(${ang.toFixed(2)}deg)`; };
      const path = Array.from({ length: 21 }, (_, n) => { const t = n / 20; return { transform: on((mine ? t ** 1.9 : t * (1.5 - .5 * t)) * (slow ? SLOW.near : 1)), offset: t * time / all }; });
      if (slow) path.push({ transform: `${home} scale(1) rotate(${turn + spin}deg)`, offset: 1 }); else path[20].transform = `${home} scale(1) rotate(${turn + spin}deg)`;
      if (!plain) for (const late of [50, 100]) move(add(field, `<div class="ds-tofu ghost"><i style="--n:${FACE.plain}"></i></div>`), path, all, { delay: late }).finished.then(a => a.effect.target.remove(), () => {});
      G.foley?.('throw'); field.append(block); move(block, path, all); let fade = null;
      if (slow) {
        fade = carve(ends, spot, hue, mine, !hit && block, time - SLOW.lead);
        await wait(time - SLOW.lead); G.foley?.('slash'); const body = mine ? null : swing(ends, true);
        await wait(SLOW.lead); slowly(true, spot); if (body) body.playbackRate = .12; field.querySelectorAll('.ghost').forEach(g => g.remove());
        G.foley?.('slow'); if (hit) { block.firstElementChild.style.setProperty('--n', FACE.scared); G.foley?.('carve'); G.feel(12); }
        await wait(SLOW.cut); if (body) body.playbackRate = 1;
      } else await wait(time);
      block.firstElementChild.style.setProperty('--n', hit ? FACE.scared : mine ? FACE.fierce : FACE.smug);
      if (cut && !slow) blade(ends, hue); if (!mine && !slow) swing(ends);
      G.foley?.(hit ? 'cut' : 'whiff'); if (points >= 95) G.foley?.('perfect'); if (hit) {
        // The halves open slowly, with the share of each, before time runs on.
        const halves = part(block, ends, spot, turn, points); if (!slow) flash();
        if (slow) { for (const a of halves) a.playbackRate = SLOW.rate; await wait(SLOW.open); for (const a of halves) a.playbackRate = 1; slowly(false); G.foley?.('quick'); fade(); flash('soft'); }
        G.feel(34, true); shake(7);
      } else { if (slow) { slowly(false); G.foley?.('quick'); fade(); } await miss(block, there, turn, mine); }
      sight.classList.add('done');
      // The score of this cut jumps out beside the ring.
      const say = points >= 95 ? _t('完美对半！') : points >= 70 ? _t('漂亮！') : points >= 35 ? _t('切到了') : hit ? _t('只削到边') : mine ? _t('没切到！') : _t('对方切空了！');
      const mark = add(over, `<div class="ds-mark ${mine ? points >= 70 ? 'good' : hit ? '' : 'bad' : hit ? 'bad' : 'good'}"><b>+${points}</b><small>${say}</small></div>`);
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
    // Returns what moves, for the slow moment.
    function part(block, ends, spot, turn, points) {
      const moves = [];
      const [p, e] = ends, len = Math.hypot(e[0] - p[0], e[1] - p[1]), dir = [-(e[1] - p[1]) / len, (e[0] - p[0]) / len], size = cell * 1000 / r, a = -turn * Math.PI / 180;
      const own = v => { const x = v[0] - spot[0], y = v[1] - spot[1]; return [(x * Math.cos(a) - y * Math.sin(a)) / size + .5, (x * Math.sin(a) + y * Math.cos(a)) / size + .5]; };      // board to the cell of the picture, 0 to 1
      const P = own(p), E = own(e), n = [-(E[1] - P[1]), E[0] - P[0]], gap = v => (v[0] - P[0]) * n[0] + (v[1] - P[1]) * n[1], edge = (lo, hi) => [[lo, lo], [hi, lo], [hi, hi], [lo, hi]];
      const side = (s, square = edge(0, 1)) => square.flatMap((v, i, l) => { const u = l[(i + 1) % 4], b = gap(v) * s, c = gap(u) * s, out = b >= 0 ? [v] : []; if (b * c < 0) { const k = b / (b - c); out.push([v[0] + (u[0] - v[0]) * k, v[1] + (u[1] - v[1]) * k]); } return out; });
      const rims = edge(.5 - SIDE / 2, .5 + SIDE / 2).flatMap((v, i, l) => { const u = l[(i + 1) % 4], b = gap(v), c = gap(u); if (b * c >= 0) return []; const k = b / (b - c); return [[v[0] + (u[0] - v[0]) * k, v[1] + (u[1] - v[1]) * k]]; });
      block.remove(); if (rims.length < 2) return moves;
      const chord = Math.hypot(rims[1][0] - rims[0][0], rims[1][1] - rims[0][1]), lean = Math.atan2(rims[1][1] - rims[0][1], rims[1][0] - rims[0][0]) * 180 / Math.PI, pc = v => (v * 100).toFixed(2) + '%';
      if (!plain) for (let i = 0; i < 3; i++) { const k = (i - 1) * .3, to = [spot[0] + (e[0] - p[0]) / len * k * 900, spot[1] + (e[1] - p[1]) / len * k * 900], bit = add(field, `<div class="ds-tofu bit"><i style="--n:${FACE.crumbs}"></i></div>`); moves.push(move(bit, [{ opacity: 1, transform: `${at(spot)} scale(.15)`, easing: SOFT }, { opacity: 1, transform: `${at([to[0], to[1] - 260])} rotate(${40 - i * 50}deg) scale(${.32 + i * .08})`, offset: .4, easing: 'ease-in' }, { opacity: 0, transform: `${at([to[0] * 1.3, to[1] + 620])} rotate(${90 - i * 100}deg) scale(.35)` }], 1000)); }
      for (const s of [1, -1]) {
        const shape = side(s); if (shape.length < 3) continue;
        const el = add(field, `<div class="ds-tofu half"><i style="--n:${FACE.scared};clip-path:polygon(${shape.map(v => v.map(pc).join(' ')).join()})"></i><em style="left:${pc((rims[0][0] + rims[1][0]) / 2)};top:${pc((rims[0][1] + rims[1][1]) / 2)};width:${pc(chord)};transform:translate(-50%,-50%) rotate(${lean.toFixed(1)}deg)"></em></div>`);
        const x = dir[0] * s, y = dir[1] * s, go = (d, fall, spin, big) => `translate(${px(spot[0] * r / 1000 + x * d * r)},${px(spot[1] * r / 1000 + y * d * r + fall * r)}) rotate(${(turn + spin * s).toFixed(1)}deg) scale(${big})`;
        moves.push(move(el, [{ transform: go(0, 0, 0, 1), easing: SOFT }, { transform: go(.24, -.03, 7, 1.05), offset: .16, easing: 'linear' }, { transform: go(.36, .02, 13, 1.09), offset: .8, easing: 'ease-in' }, { transform: go(.5, .5, 24, 1.1), opacity: 1 }], 1350));
      }
      // The share of each half, beside it. Two equal halves say 50% twice.
      const area = l => Math.abs(l.reduce((sum, v, i) => { const u = l[(i + 1) % l.length]; return sum + v[0] * u[1] - u[0] * v[1]; }, 0)), [big, small] = [1, -1].map(s => area(side(s, edge(.5 - SIDE / 2, .5 + SIDE / 2)))), least = Math.round(points / 2);
      for (const s of [1, -1]) {
        const far = cell * .78, x = spot[0] * r / 1000 + dir[0] * s * far, y = spot[1] * r / 1000 + dir[1] * s * far, el = add(field, `<b class="ds-share">${(s > 0) === (big >= small) ? 100 - least : least}%</b>`);
        moves.push(move(el, [{ opacity: 0, transform: `translate(${px(x)},${px(y)}) scale(.4)` }, { opacity: 1, transform: `translate(${px(x)},${px(y)}) scale(1.1)`, offset: .07 }, { opacity: 1, transform: `translate(${px(x)},${px(y)})`, offset: .85 }, { opacity: calm ? 1 : 0, transform: `translate(${px(x)},${px(y)})` }], 1100));
      }
      return moves;
    }
    // Nobody stopped it.
    async function miss(block, there, turn, mine) {
      if (mine) {
        move(block, [{ transform: there }, { transform: `translate(0px,${px(h * .44 - cy)}) scale(${(w / cell * 1.25).toFixed(2)}) rotate(${turn + 40}deg)` }], 170, { easing: 'ease-in' }); await wait(170);
        block.remove(); flash('milk'); shake(16, 480); G.foley?.('splat'); G.feel([70, 30, 40], true);
        const splat = add(over, `<div class="ds-splat"><i style="--n:${FACE.splat}"></i><i class="drip" style="--n:${FACE.drips}"></i></div>`);
        move(splat.firstElementChild, [{ transform: 'scale(1.35)' }, { transform: 'scale(.96)', offset: .12 }, { transform: 'scale(1)', offset: .2 }, { transform: 'translateY(3%) scale(1,1.05)' }], 1200);
        move(splat.lastElementChild, [{ opacity: 0, transform: 'translateY(-12%) scaleY(.4)' }, { opacity: 1, offset: .2 }, { opacity: 1, transform: 'translateY(22%) scaleY(1.15)' }], 1250);
        move(splat, [{ opacity: 1 }, { opacity: 1, offset: .86 }, { opacity: 0 }], 1330).finished.then(() => splat.remove(), () => {});
      } else {
        const goal = `translate(${px(face.x)},${px(face.y)})`, wide = tall / cell;
        move(block, [{ transform: there }, { transform: `${goal} scale(${(wide * .4).toFixed(2)}) rotate(-200deg)` }], 230, { easing: 'ease-in' }); await wait(230);
        block.remove(); G.foley?.('dodge'); G.feel(30);
        const splat = add(field, `<div class="ds-tofu"><i style="--n:${FACE.splat}"></i></div>`); move(splat, [{ transform: `${goal} scale(${(wide * .3).toFixed(2)})` }, { transform: `${goal} scale(${(wide * .82).toFixed(2)})`, offset: .15 }, { transform: `${goal} scale(${(wide * .68).toFixed(2)})`, offset: .3 }, { opacity: 1, transform: `${goal} scale(${(wide * .7).toFixed(2)})`, offset: .8 }, { opacity: 0, transform: `${goal} translateY(${px(tall * .12)}) scale(${(wide * .66).toFixed(2)})` }], 1000);
        move(foe, [{ transform: 'none' }, { transform: 'translateX(-10%) rotate(-14deg)', offset: .12 }, { transform: 'translateX(8%) rotate(9deg)', offset: .3 }, { transform: 'translateX(-5%) rotate(-5deg)', offset: .5 }, { transform: 'none' }], 900);
      }
    }
    // Three big dishes roll over the screen; the stage is changed behind them.
    async function wipe(i) {
      const el = add(over, `<div class="ds-wipe"><i class="band"></i><i class="dish" style="background-position:${i % 3 * 50}% 0"></i></div>`), back = i % 2 ? -1 : 1; el.style.setProperty('--way', back);
      if (calm) { el.remove(); field.innerHTML = ''; return; }
      G.foley?.('wipe'); move(el.firstElementChild, [{ transform: `translateX(${-150 * back}%) skewX(-12deg)` }, { transform: 'translateX(0) skewX(-12deg)', offset: .42 }, { transform: 'translateX(0) skewX(-12deg)', offset: .58 }, { transform: `translateX(${150 * back}%) skewX(-12deg)` }], T.wipe * 1.5, { easing: 'ease-in-out' });
      move(el.lastElementChild, [{ transform: `translateX(${-160 * back}%) rotate(${-300 * back}deg)` }, { transform: 'none', offset: .45 }, { transform: `rotate(${14 * back}deg)`, offset: .55 }, { transform: `translateX(${160 * back}%) rotate(${320 * back}deg)` }], T.wipe * 1.5, { easing: 'ease-in-out' }).finished.then(() => el.remove(), () => {});
      await wait(T.wipe * .75); field.innerHTML = ''; pose('');
    }

    const sums = [0, 0];
    try {
      G.stage(true); G.song?.('duel'); foe.style.visibility = 'hidden';
      await Promise.race([load(), later(2500), halt]);
      // ---- Both walk on, then three, two, one.
      const gate = add(over, `<div class="ds-gate"><span class="me">${man(me.look, '')}<b>${raw(me.name)}</b></span><span class="foe">${man(film.foe.look, '')}<b>${raw(film.foe.name)}</b></span></div>`), [left, right] = gate.children;
      move(q('.ds-back'), [{ transform: 'scale(1.35)' }, { transform: 'none' }], 2400, { easing: SOFT });
      move(left, [{ transform: 'translateX(-110%)' }, { transform: 'none' }], 380, { easing: POP }); move(right, [{ transform: 'translateX(110%)' }, { transform: 'none' }], 380, { easing: POP, delay: 90 }); G.foley?.('gate');
      await wait(T.face + 200);
      const stamp = (html, ms, cls = '') => { const el = add(over, `<div class="ds-stamp ${cls}">${html}</div>`); move(el, [{ opacity: 0, transform: 'scale(2.6)' }, { opacity: 1, transform: 'scale(.9)', offset: .22 }, { opacity: 1, transform: 'none', offset: .34 }, { opacity: 1, transform: 'none', offset: .78 }, { opacity: 0, transform: 'scale(.6)' }], ms); return el; };
      for (const n of ['3', '2', '1']) { const el = stamp(word(n), T.count); G.foley?.('count'); shake(4, 180); await wait(T.count); el.remove(); }
      move(left, [{ transform: 'none' }, { transform: 'translateX(-115%)' }], 260, { easing: 'ease-in' }); move(right, [{ transform: 'none' }, { transform: 'translateX(115%)' }], 260, { easing: 'ease-in' });
      foe.style.visibility = ''; move(foe, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { easing: POP });
      await wait(200); gate.remove(); score.hidden = false; move(score, [{ transform: 'translateY(-120%)' }, { transform: 'none' }], 300, { easing: POP });
      for (let i = 0; i < U.STEPS; i++) {
        box.dataset.round = i + 1; q('.ds-score em').innerHTML = Array.from({ length: U.STEPS }, (_, k) => `<i class="${k < i ? 'was' : k === i ? 'now' : ''}"></i>`).join('');
        const el = stamp(word('round') + word(String(i + 1)), T.round, 'low'); G.foley?.('round'); flash('soft'); await wait(T.round); el.remove();
        await throwOne(film.mine.c[i], film.theirs.t[i], film.end.steps[i][0], true);
        await throwOne(film.theirs.c[i], film.mine.t[i], film.end.steps[i][1], false);
        if (i < U.STEPS - 1) await wipe(i);
      }
    } catch (e) { if (e !== STOP) console.error(e); }
    if (run.gone) return false;
    slowly(false);
    // ---- Won or lost, as in a fight. A tap goes on to the card.
    for (const el of [field, over]) { el.getAnimations({ subtree: true }).forEach(a => a.cancel()); el.innerHTML = ''; }
    q('#duelSkip').hidden = true; score.hidden = false; for (const [k, v] of [['me', film.end.a], ['foe', film.end.b]]) q(`.ds-score .${k} b`).textContent = v; q('.ds-score em').innerHTML = '<i class="was"></i>'.repeat(U.STEPS);
    const won = film.end.won === 'challenger'; ending(q('.end-show'), won); G.feel(won ? [60, 40, 110] : [90], true);
    if (!calm) move(foe, won ? [{ transform: 'none' }, { transform: 'translateY(-10px) rotate(4deg)', offset: .3 }, { opacity: 0, transform: 'translateY(60%) rotate(16deg)' }] : [{ transform: 'none' }, { transform: 'translateY(-14%)', offset: .25 }, { transform: 'none', offset: .5 }, { transform: 'translateY(-14%)', offset: .75 }, { transform: 'none' }], 800);
    const press = () => new Promise(done => { run.next = box.onclick = done; });
    await Promise.race([later(T.end), press()]);
    if (run.gone) return false;
    // ---- The card, where the letters were. The kitchen stays behind it.
    if (card) {
      score.hidden = true; box.onclick = null; if (!calm) q('.end-pop')?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.35)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
      await later(calm ? 0 : 180); if (run.gone) return false;
      q('.end-pop')?.remove(); const el = add(box, `<div class="ds-room">${card}</div>`).firstElementChild; G.pageTop?.(el); G.foley?.('card');
      move(el, [{ opacity: 0, transform: 'translateY(30px) scale(.9)' }, { opacity: 1, transform: 'translateY(-4px) scale(1.02)', offset: .6 }, { opacity: 1, transform: 'none' }], 300, { easing: 'ease-out' });
      await new Promise(done => { run.next = done; later(350).then(() => { if (q('#duelLeave')) q('#duelLeave').onclick = done; }); });
      if (run.gone) return false;
    }
    close(run); return true;
  }
  // Takes everything away. Called when the show is over and when its window is closed.
  function close(run = show) {
    if (!run || run !== show) return;
    show = null; run.gone = true; run.stop?.(); run.next?.(); run.box.onclick = null; run.box.hidden = true; run.box.innerHTML = ''; delete run.box.dataset.round; run.G.stage(false); run.G.song?.();
  }
  global.RIFT_DUEL_STAGE = { load, play, close, skip: () => { if (!show) return false; if (show.next) show.next(); else { show.skip = true; show.stop(); } return true; }, get on() { return !!show; } };
})(typeof window !== 'undefined' ? window : globalThis);
