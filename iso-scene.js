// Isometric diner view. Sprite sources, cell order and export sizes: docs/art/style-card.md.
(function (global) {
  'use strict';
  const COLS = 8, ROWS = 6, W = 768, H = 1152;
  const TX = 334, TY = 505, A = 50, B = 25;          // top corner and half tile size
  const DOOR_Y = 3.5, WALK = 8.95;                    // door on the front-right edge, pavement lane
  const SCALE = 1.5;                                  // canvas pixels per scene unit, for sharp phone screens
  const CELL = 200, SIZE = .68, ITEM = 160, ITEM_PX = 240;
  const FURN = Object.fromEntries(global.RIFT_DATA.FURNITURE.map((f, i) => [f.id, i])), BOWL = 18;
  const TOP = [44, 46, 50, 46];                       // table-top height above the tile centre
  const GLOW = { f_barrel_stove: '#ff9a3c', f_gas_range: '#ff9a3c', f_jukebox: '#ffc060', f_shroom_lamp: '#ff8a5c',
    f_potted_moss: '#5fe6d8', f_fridge_display: '#7ac8ff', f_reactor_oven: '#63e6f0', f_neon_sign: '#63e6f0',
    f_aquarium: '#7ac8ff', f_holo_menu: '#63e6d0' };
  const CHEF = 0, GUESTS = [1, 2, 3], DARK = 4, WALKERS = [5, 7, 6, 5, 7, 6, 2, 1, 3, 5];
  const LEG = 25;

  const px = (gx, gy) => ({ x: TX + (gx - gy) * A, y: TY + (gx + gy) * B });
  function tileAt(x, y) {
    const u = (x - TX) / A, v = (y - TY) / B;
    const gx = Math.floor((v + u) / 2), gy = Math.floor((v - u) / 2);
    return gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS ? [gx, gy] : null;
  }

  // Shortest tile route. Both ends stay reachable even when the player has blocked them.
  function route(from, to, blocked) {
    const key = (x, y) => y * COLS + x, start = key(...from), goal = key(...to);
    const prev = new Map([[start, null]]), queue = [from];
    while (queue.length && !prev.has(goal)) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || prev.has(k) || (blocked.has(k) && k !== goal)) continue;
        prev.set(k, key(x, y));
        queue.push([nx, ny]);
      }
    }
    if (!prev.has(goal)) return [{ x: to[0] + .5, y: from[1] + .5 }, { x: to[0] + .5, y: to[1] + .5 }];
    const path = [];
    for (let k = goal; k !== null; k = prev.get(k)) path.unshift({ x: k % COLS + .5, y: Math.floor(k / COLS) + .5 });
    return path;
  }
  // The left approach runs beside the floor at x < COLS, so both axes decide who is still outside.
  const outside = p => p.x < 0 || p.y < 0 || p.x >= COLS || p.y >= ROWS;
  const inside = a => [Math.min(COLS - 1, Math.max(0, Math.floor(a.x))), Math.min(ROWS - 1, Math.max(0, Math.floor(a.y)))];

  // One axis at a time, so every step matches one of the four drawn directions.
  function advance(a, step) {
    while (a.path.length && step > 0) {
      const p = a.path[0], axis = Math.abs(p.x - a.x) > .001 ? 'x' : 'y', d = p[axis] - a[axis];
      if (Math.abs(d) <= .001) { a.path.shift(); continue; }
      a.back = d < 0; a.flip = axis === 'x' ? d < 0 : d > 0;
      const m = Math.min(Math.abs(d), step);
      a[axis] += Math.sign(d) * m; step -= m;
    }
    return !a.path.length;
  }

  const images = {};
  const load = (id, file) => new Promise((resolve, reject) => {
    const img = images[id] = new Image();
    img.onload = resolve; img.onerror = () => reject(Error('Missing artwork: ' + file)); img.src = './art/' + file;
  });
  const ready = Promise.all([load('town', 'town.jpg'), load('people', 'people.png'), load('furn', 'furn.png')]);
  function drawCoverArt(canvas) {
    let active = true;
    load('cover', 'cover.jpg').then(() => {
      if (!active) return;
      canvas.width = images.cover.naturalWidth; canvas.height = images.cover.naturalHeight;
      canvas.getContext('2d').drawImage(images.cover, 0, 0);
    });
    return () => { active = false; };
  }

  function createRestaurantRenderer(canvas, getState, onTileClick) {
    const c = canvas.getContext('2d');
    canvas.width = W * SCALE; canvas.height = H * SCALE;
    c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    c.imageSmoothingQuality = 'high';
    const reduced = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let stopped = false, raf = 0, previous = -1, t = 0, serial = 0, pressed = null, layoutKey = '';
    const actors = new Map(), leaving = [], crowd = [];
    const chef = { id: CHEF, x: 4.5, y: 1.5, path: [], back: false, flip: false, goal: '' };

    function locate(e) {
      const r = canvas.getBoundingClientRect();
      return tileAt((e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height);
    }
    function down(e) { pressed = getState().editMode ? locate(e) : null; }
    function up(e) {
      const tile = pressed && locate(e);
      if (tile && tile.join() === pressed.join()) onTileClick?.(...tile);
      pressed = null;
    }
    const cancel = () => { pressed = null; };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', cancel);

    function shadow(x, y, w) {
      c.fillStyle = 'rgba(62,34,38,.26)';
      c.beginPath(); c.ellipse(x, y, w, w * .45, 0, 0, Math.PI * 2); c.fill();
    }
    function halo(x, y, r, color, alpha) {
      c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = 'screen';
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color); g.addColorStop(1, 'transparent');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
    }
    function item(index, x, y, alpha = 1) {
      c.globalAlpha = alpha;
      c.drawImage(images.furn, index % 5 * ITEM_PX, Math.floor(index / 5) * ITEM_PX, ITEM_PX, ITEM_PX, x - ITEM / 2, y - ITEM + 2, ITEM, ITEM);
      c.globalAlpha = 1;
    }
    function person(a, moving, seated = false, carry = false) {
      const p = px(a.x, a.y), sx = a.id % 8 * CELL, sy = (Math.floor(a.id / 8) * 2 + (a.back ? 1 : 0)) * CELL;
      const phase = a.walk || 0, swing = moving ? Math.sin(phase) : 0;
      const bob = moving ? Math.abs(Math.cos(phase)) * 5 : Math.sin(t * 2.4 + a.id) * 1.2;
      if (!seated) shadow(p.x, p.y, 27);
      c.save();
      c.translate(p.x, p.y + (seated ? -10 : 4));
      c.scale(a.flip ? -SIZE : SIZE, SIZE);
      if (moving) c.rotate(Math.sin(phase) * .035);
      const cut = CELL - 4 - LEG;
      if (!seated) for (const side of [0, 1]) {
        const s = side ? swing : -swing;
        c.drawImage(images.people, sx + side * 100, sy + cut, 100, CELL - cut,
          -100 + side * 100 + s * 7, -LEG - 4 - Math.max(0, s) * 11, 100, CELL - cut);
      }
      const bowl = () => item(BOWL, 34, -46 - bob);
      if (carry && a.back) bowl();
      c.drawImage(images.people, sx, sy, CELL, cut + 3, -100, -CELL + 0 - bob, CELL, cut + 3);
      if (carry && !a.back) bowl();
      c.restore();
    }

    // Door frame on the front-right edge. Two boards and a lintel, sorted with the people passing through.
    function board(points, color) {
      c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
      c.fillStyle = color; c.fill(); c.lineWidth = 2.5; c.lineJoin = 'round'; c.strokeStyle = '#4a2c22'; c.stroke();
    }
    function post(gy, front) {
      const p = px(COLS, gy), h = 142;
      board([[p.x - 7, p.y - 3], [p.x - 7, p.y - h - 3], [p.x, p.y - h], [p.x, p.y]], '#a8694a');
      board([[p.x, p.y], [p.x, p.y - h], [p.x + 9, p.y - h - 4.5], [p.x + 9, p.y - 4.5]], '#8a5440');
      if (!front) return;
      const q = px(COLS, 2.85);
      board([[p.x - 7, p.y - h - 3], [p.x, p.y - h], [q.x + 9, q.y - h - 4], [q.x + 2, q.y - h - 7.5]], '#c98a62');
      board([[p.x, p.y - h], [q.x + 9, q.y - h - 4], [q.x + 9, q.y - h + 9], [p.x, p.y - h + 13]], '#a8694a');
    }
    // Spoken order above a guest's head. Long names are shortened to fit the bubble.
    function speak(x, y, name) {
      c.font = 'bold 25px sans-serif'; c.textAlign = 'center';
      let dish = Array.from(String(name || '招牌菜').replace('【UR】', ''));
      const say = () => '来份「' + dish.join('') + '」！';
      if (c.measureText(say()).width > 300) {
        while (dish.length > 1 && c.measureText(say()).width > 300) dish = dish.slice(0, dish.at(-1) === '…' ? -2 : -1).concat('…');
      }
      const text = say(), half = c.measureText(text).width / 2 + 14, cx = Math.min(W - half - 6, Math.max(half + 6, x));
      c.fillStyle = '#fff6e4'; c.strokeStyle = '#4a2c22'; c.lineWidth = 3; c.lineJoin = 'round';
      c.beginPath(); c.roundRect(cx - half, y - 44, half * 2, 42, 14); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x - 8, y - 3.5); c.lineTo(x, y + 9); c.lineTo(x + 8, y - 3.5); c.fill(); c.stroke();
      c.fillStyle = '#4a2c22'; c.fillText(text, cx, y - 14);
    }
    function sidewalk(fromLeft) {
      return fromLeft ? [{ x: -1.4, y: 6.95 }, { x: WALK, y: 6.95 }, { x: WALK, y: DOOR_Y }]
        : [{ x: WALK, y: -1.6 }, { x: WALK, y: DOOR_Y }];
    }
    function street(k, forward) {
      const way = [{ x: k - 2.6, y: ROWS + k }, { x: COLS + k, y: ROWS + k }, { x: COLS + k, y: k - 2.6 }];
      return forward ? way : way.reverse();
    }
    // One speed per lane and even spacing, so walkers in a lane never overlap.
    const LANES = [[2.3, true, 1.15], [3.75, false, 1.0], [3.0, false, 1.3], [4.55, true, .9]];
    function fillCrowd(count) {
      if (crowd.length === count) return;
      crowd.length = 0;
      for (let n = 0; n < count; n++) {
        const lane = n % LANES.length, [k, forward, speed] = LANES[lane], way = street(k, forward);
        const inLane = Math.ceil((count - lane) / LANES.length), length = 2 * (COLS + 2.6) - (COLS - ROWS);
        const a = { ...way[0], id: WALKERS[n % WALKERS.length], path: way.slice(1), speed, walk: n, lane };
        advance(a, (Math.floor(n / LANES.length) / inLane * length + lane * 3.1) % length);
        crowd.push(a);
      }
    }

    function frame(time) {
      if (stopped) return;
      raf = requestAnimationFrame(frame);
      if (document.hidden || !canvas.clientWidth) { previous = -1; return; }
      if (previous >= 0 && time - previous < 30) return;
      const dt = previous < 0 ? 0 : Math.min(.08, (time - previous) / 1000);
      previous = time; t += reduced ? 0 : dt;
      const st = getState(), objects = [], labels = [], orders = [];
      c.drawImage(images.town, 0, 0, W, H);
      halo(548, 112, 105, '#7ef0e6', .16 + .1 * Math.sin(t * 1.6));
      halo(273, 446, 70, '#6fe9e4', .16 + .07 * Math.sin(t * 5) * Math.sin(t * 1.3));
      halo(632, 556, 62, '#ffdf90', .2);

      const layout = st.layout || [], tables = [], blocked = new Set();
      let stove = null;
      for (const node of layout) {
        const index = FURN[node.id], def = st.furnitureMap[node.id];
        if (index === undefined || !def) continue;
        const p = px(node.x + .5, node.y + .5), rug = node.id === 'f_carpet_rug';
        if (def.cat === 'table') tables.push({ gx: node.x, gy: node.y, top: TOP[index] });
        if (def.cat === 'stove' && !stove) stove = node;
        if (!rug) blocked.add(node.y * COLS + node.x);
        objects.push({ z: rug ? -1 : node.x + node.y + 1, draw() {
          if (!rug) shadow(p.x, p.y + 4, 36);
          item(index, p.x, rug ? p.y + 32 : p.y + 21, st.editMode ? .82 : 1);
          if (GLOW[node.id]) halo(p.x, p.y - 42, 58, GLOW[node.id], .2 + .07 * Math.sin(5 * t + p.x));
        } });
      }
      const nowKey = JSON.stringify(layout.map(n => [n.id, n.x, n.y]));
      const moved = nowKey !== layoutKey; layoutKey = nowKey;

      // Free tile beside a target, so nobody walks through furniture.
      function beside(gx, gy, serving) {
        const open = [[gx, gy - 1], [gx + 1, gy], [gx - 1, gy], [gx, gy + 1]]
          .filter(([x, y]) => x >= 0 && y >= 0 && x < COLS && y < ROWS);
        if (serving) open.sort((a, b) => (a[1] < gy) - (b[1] < gy));   // the guest sits on that side
        return open.find(([x, y]) => !blocked.has(y * COLS + x)) || open[0];
      }

      objects.push({ z: COLS + 2.85, draw: () => post(2.85, false) }, { z: COLS + 4.15, draw: () => post(4.15, true) });
      fillCrowd(WALKERS.length);
      for (const a of crowd) {
        a.walk += dt * a.speed * 8.5;
        if (advance(a, reduced ? 0 : dt * a.speed)) {
          const way = street(...LANES[a.lane]);
          Object.assign(a, way[0], { path: way.slice(1) });
        }
        objects.push({ z: a.x + a.y, draw: () => person(a, !reduced) });
      }

      if (!st.editMode) {
        const del = st.deliveringSeatIdx, table = tables[del];
        const goal = table ? beside(table.gx, table.gy, true) : stove ? beside(stove.x, stove.y) : [4, 1];
        const goalKey = goal + (table ? 'd' : 's');
        if (moved || goalKey !== chef.goal) { chef.goal = goalKey; chef.path = route(inside(chef), goal, blocked); }
        const still = advance(chef, dt * 4.6);
        chef.walk = (chef.walk || 0) + dt * 15;
        if (still) { chef.back = false; chef.flip = table ? goal[0] > table.gx : false; }
        objects.push({ z: chef.x + chef.y, draw: () => person(chef, !still, false, !!table) });

        const seats = st.seats || [];
        for (const [i, a] of actors) if (a.seat !== seats[i] || !tables[i]) {
          actors.delete(i);
          a.path = [...(outside(a) ? [] : route(inside(a), [COLS - 1, 3], blocked)), ...sidewalk(!a.fromLeft).reverse()];
          leaving.push(a);
        }
        for (let i = 0; i < seats.length; i++) {
          const seat = seats[i], tb = tables[i];
          if (!seat || !tb) continue;
          let a = actors.get(i);
          const spot = { x: tb.gx + .5, y: tb.gy - .02 };
          if (!a) {
            const fromLeft = serial % 2 === 0, way = sidewalk(fromLeft);
            a = { ...way[0], seat, fromLeft, id: seat.isDark ? DARK : GUESTS[serial % GUESTS.length], walk: 0, path: way.slice(1), fresh: true };
            serial++; actors.set(i, a);
          }
          if (a.fresh || moved) {
            const near = beside(tb.gx, tb.gy);
            a.path = outside(a) ? [...a.path.filter(outside), ...route([COLS - 1, 3], near, blocked), spot] : [...route(inside(a), near, blocked), spot];
            a.fresh = false;
          }
          const seated = advance(a, dt * (outside(a) ? 4 : 3.2));
          a.walk += dt * 13;
          if (seated) { a.back = false; a.flip = true; a.sat = (a.sat || 0) + dt; }
          objects.push({ z: seated ? tb.gx + tb.gy + .6 : a.x + a.y, draw: () => person(a, !seated, seated) });
          if (seated) {
            const p = px(tb.gx + .5, tb.gy + .5), head = px(a.x, a.y);
            if (a.sat < 2.8 && seat.phase !== 'eating') orders.push(() => speak(head.x, head.y - 156, seat.dishName));
            if (seat.phase === 'eating') objects.push({ z: tb.gx + tb.gy + 1.01, draw: () => item(BOWL, p.x, p.y - tb.top + 30) });
            else labels.push(() => {
              const pct = Math.max(0, Math.min(1, seat.patienceLeft / Math.max(1, seat.patienceMax))), x = head.x - 30, y = head.y - 148;
              c.fillStyle = '#4a2c22'; c.beginPath(); c.roundRect(x, y, 60, 12, 6); c.fill();
              c.fillStyle = pct < .3 ? '#ff7a6b' : seat.phase === 'delivering' ? '#ffc55d' : '#63d9c8';
              c.beginPath(); c.roundRect(x + 2.5, y + 2.5, Math.max(7, 55 * pct), 7, 3.5); c.fill();
            });
          }
        }
        for (let i = leaving.length - 1; i >= 0; i--) {
          const a = leaving[i];
          a.walk += dt * 13;
          if (advance(a, dt * 3)) leaving.splice(i, 1);
          else objects.push({ z: a.x + a.y, draw: () => person(a, true) });
        }
      }

      if (st.editMode) {
        c.lineWidth = 2;
        for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++) {
          const p = px(gx, gy), hot = pressed && pressed[0] === gx && pressed[1] === gy;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + A, p.y + B); c.lineTo(p.x, p.y + 2 * B); c.lineTo(p.x - A, p.y + B); c.closePath();
          c.fillStyle = hot ? 'rgba(255,196,84,.75)' : layout.some(n => n.x === gx && n.y === gy) ? 'rgba(255,122,107,.38)' : 'rgba(99,217,200,.2)';
          c.fill(); c.strokeStyle = 'rgba(74,44,34,.55)'; c.stroke();
        }
      }
      objects.sort((a, b) => a.z - b.z).forEach(o => o.draw());
      labels.forEach(draw => draw());
      orders.forEach(draw => draw());

      const pops = st.popups || [];
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i], age = (Date.now() - p.born) / 1000, tb = tables[p.seatIdx];
        if (age > 2.2 || !tb) { pops.splice(i, 1); continue; }
        const at = px(tb.gx + .5, tb.gy + .5);
        c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
        const half = c.measureText(p.text).width / 2 + 6, x = Math.min(W - half, Math.max(half, at.x)), y = at.y - 150 - age * 30;
        c.lineWidth = 6; c.strokeStyle = '#4a2c22'; c.strokeText(p.text, x, y);
        c.fillStyle = p.color || '#ffe08a'; c.fillText(p.text, x, y);
      }
    }
    ready.then(() => { if (!stopped) raf = requestAnimationFrame(frame); });
    return { destroy() {
      stopped = true; cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel);
    } };
  }
  global.RIFT_SCENE = { drawCoverArt, createRestaurantRenderer, COLS, ROWS, W, H, ready, tileAt, px, route };
})(window);
