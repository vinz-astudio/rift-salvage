// Map adventure: an endless square map that is different for every player.
// Cells are never stored. Each one is computed from the seed, its position and, for beasts, the calendar day.
(function (global) {
  'use strict';
  const LANDS = [
    { id: 'desert', name: '荒漠', ground: ['#e9b777', '#e4ae6c'], props: [0, 1, 2, 3], foes: [0, 3], cat: 'meat' },
    { id: 'marsh', name: '菌沼', ground: ['#8fae72', '#86a66a'], props: [4, 5, 6, 7], foes: [1, 4], cat: 'plant' },
    { id: 'shore', name: '废水滩', ground: ['#7fb6ad', '#76ada5'], props: [8, 9, 1, 7], foes: [5, 6], cat: 'sea' },
    { id: 'city', name: '废城', ground: ['#a79c98', '#9e938f'], props: [10, 11, 8, 3], foes: [2, 7], cat: 'junk' }
  ];
  // icon: [sheet, cell]. speed, arc and hits bend the ring, so every beast plays differently.
  const FOES = [
    { name: '裂齿兽', icon: ['foes', 0], cat: 'meat', speed: 1.05, arc: 1, hits: 0 },
    { name: '噬粮蜂群', icon: ['foes', 1], cat: 'plant', speed: 1.3, arc: 1.15, hits: 0 },
    { name: '荒原劫匪', icon: ['foes', 2], cat: 'junk', speed: 1.1, arc: .92, hits: 0, gold: 25 },
    { name: '沙涡虫', icon: ['advfoes', 3], cat: 'meat', speed: .85, arc: .8, hits: 0 },
    { name: '泡泡沼蛙', icon: ['advfoes', 0], cat: 'plant', speed: .9, arc: 1.1, hits: 1 },
    { name: '铁钳罐蟹', icon: ['advfoes', 1], cat: 'sea', speed: .8, arc: .95, hits: 1 },
    { name: '电光鳗', icon: ['advfoes', 2], cat: 'sea', speed: 1.35, arc: 1.05, hits: -1 },
    { name: '废铁傀儡', icon: ['advfoes', 4], cat: 'junk', speed: .7, arc: .85, hits: 2 }
  ];
  const RULES = { sight: 2, beastSight: 4, ring: 14, beast: .045, junk: .025, ruin: .005, junkDays: 3, biscuit: 8, perDish: 8, perStar: 2, maxDishes: 5, lose: .3 };

  function hash(...a) {
    let h = 2166136261;
    for (const v of a) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; }
    return (h >>> 0) / 4294967296;
  }
  const dayOf = (ms = Date.now()) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000) / 86400000);
  function world(seed) {
    // Lands are patches around scattered centres, about seven cells wide.
    function land(x, y) {
      if (Math.hypot(x, y) < 3) return LANDS[0];
      const gx = Math.floor(x / 7), gy = Math.floor(y / 7);
      let best = 0, near = Infinity;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const cx = (gx + i + hash(seed, gx + i, gy + j, 11)) * 7, cy = (gy + j + hash(seed, gx + i, gy + j, 12)) * 7, d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d < near) { near = d; best = Math.floor(hash(seed, gx + i, gy + j, 13) * LANDS.length); }
      }
      return LANDS[best];
    }
    const level = (x, y) => Math.min(5, 1 + Math.floor(Math.hypot(x, y) / RULES.ring));
    function thing(x, y, day) {
      if (!x && !y) return { kind: 'home' };
      if (Math.abs(x) + Math.abs(y) < 2) return null;
      const r = hash(seed, x, y, 1);
      if (r < RULES.ruin) return { kind: 'ruin' };
      if (r < RULES.ruin + RULES.junk) return { kind: 'junk' };
      if (hash(seed, x, y, 2, day) >= RULES.beast) return null;
      const foes = land(x, y).foes;
      return { kind: 'beast', foe: foes[Math.floor(hash(seed, x, y, 3, day) * foes.length)] };
    }
    return { land, level, thing };
  }

  // Lit cells as 16 x 16 bit blocks. 100,000 steps stay near 300 KB, so they have their own storage key.
  function fog(saved = {}) {
    const blocks = new Map(Object.entries(saved).map(([k, hex]) => [k, Uint16Array.from({ length: 16 }, (_, i) => parseInt(hex.slice(i * 4, i * 4 + 4), 16) || 0)]));
    const at = (x, y) => [(x >> 4) + ',' + (y >> 4), y & 15, 1 << (x & 15)];
    return {
      has(x, y) { const [k, row, bit] = at(x, y), b = blocks.get(k); return !!b && !!(b[row] & bit); },
      light(x, y) { const [k, row, bit] = at(x, y); let b = blocks.get(k); if (!b) blocks.set(k, b = new Uint16Array(16)); const fresh = !(b[row] & bit); b[row] |= bit; return fresh; },
      dump: () => Object.fromEntries([...blocks].map(([k, b]) => [k, Array.from(b, v => v.toString(16).padStart(4, '0')).join('')]))
    };
  }

  function create(api) {
    const { D, $, toast, cue } = api, MAP_KEY = 'rift_map_v1';
    const adv = () => api.state().adv;
    let w = null, lit = null, seedNow = null, dirty = 0, left = false;
    let path = [], step = null, pan = { x: 0, y: 0 }, drag = null, card = null, fighting = false, raf = 0, shown = false, facing = { back: false, flip: false }, t = 0, last = 0;

    // ---- storage
    function sync() {
      const a = adv();
      if (seedNow === a.seed && w) return false;
      seedNow = a.seed; w = world(a.seed);
      let saved = {};
      try { const m = JSON.parse(localStorage.getItem(MAP_KEY) || '{}'); if (m.seed === a.seed) saved = m.lit || {}; } catch {}
      if (fighting) { fighting = false; $('advStage').innerHTML = ''; }
      lit = fog(saved); path = []; step = null; card = null; pan = { x: 0, y: 0 };
      look();
      return true;
    }
    function saveMap(now = false) {
      if (left || (!now && Date.now() - dirty < 2000)) return;
      dirty = Date.now();
      try { localStorage.setItem(MAP_KEY, JSON.stringify({ seed: seedNow, lit: lit.dump() })); } catch {}
    }
    const key = (x, y) => x + ',' + y;
    // What still stands on a cell today. Beasts return the next day, junk after three, ruins never.
    function thingAt(x, y) {
      const day = dayOf(), it = w.thing(x, y, day), done = adv().done[key(x, y)];
      if (!it || done === undefined || it.kind === 'home') return it;
      if (it.kind === 'ruin') return { kind: 'ruin', spent: true };
      return done > day - (it.kind === 'junk' ? RULES.junkDays : 1) ? null : it;
    }
    const seen = (x, y) => lit.has(x, y);
    function visible(x, y) {
      const it = seen(x, y) && thingAt(x, y);
      return it && (it.kind !== 'beast' || Math.max(Math.abs(x - adv().x), Math.abs(y - adv().y)) <= RULES.beastSight) ? it : null;
    }
    const blocks = it => it && !it.spent && it.kind !== 'home';
    function look() {
      const { x, y } = adv();
      let found = false;
      for (let i = -RULES.sight; i <= RULES.sight; i++) for (let j = -RULES.sight; j <= RULES.sight; j++)
        if (i * i + j * j < 7 && lit.light(x + i, y + j) && blocks(thingAt(x + i, y + j))) found = true;
      return found;
    }

    // ---- trip
    const dishSteps = d => RULES.perDish + RULES.perStar * (d.edibleStars || 0);
    const packed = {};
    function portionsLeft(d) {
      // Dishes share the warehouse: count what is left after everything already packed.
      const stock = { ...api.state().vault };
      for (const other of api.state().dishes) for (const [id, n] of Object.entries(other.materials || {})) stock[id] = (stock[id] || 0) - n * (packed[other.id] || 0);
      const need = Object.entries(d.materials || {});
      return need.length ? Math.max(0, Math.min(...need.map(([id, n]) => Math.floor((stock[id] || 0) / n)))) : 0;
    }
    function depart() {
      const s = api.state(), a = adv();
      if (a.trip) return;
      let steps = RULES.biscuit;
      for (const d of s.dishes) for (let n = packed[d.id] || 0; n > 0; n--) {
        if (!Object.entries(d.materials).every(([id, k]) => (s.vault[id] || 0) >= k)) { toast('食材不够做「' + d.name + '」了'); continue; }
        for (const [id, k] of Object.entries(d.materials)) s.vault[id] -= k;
        steps += dishSteps(d);
      }
      for (const id of Object.keys(packed)) delete packed[id];
      a.x = a.y = 0;
      a.trip = { steps, total: steps, loot: {}, gold: 0 };
      pan = { x: 0, y: 0 }; card = null; look(); api.save(); api.closeWindow(); paint();
      cue('make'); toast('出发！可以走 ' + steps + ' 步');
    }
    const lootCount = () => Object.values(adv().trip?.loot || {}).reduce((n, v) => n + v, 0);
    function goHome(reason = '') {
      const s = api.state(), a = adv(), trip = a.trip;
      if (!trip || fighting) return;
      const lines = Object.entries(trip.loot).map(([id, n]) => { s.vault[id] = (s.vault[id] || 0) + n; return D.ITEMS[id].name + ' ×' + n; });
      s.gold += trip.gold;
      a.trip = null; a.x = a.y = 0; path = []; step = null; pan = { x: 0, y: 0 };
      api.save(); saveMap(true); paint();
      show({ title: reason || '平安回到餐厅', text: (lines.length ? '已放进仓库：' + lines.join('、') : '这趟没有带回素材') + (trip.gold ? `<br>金币 +${trip.gold}` : ''), keys: [['好', close]] });
    }

    // ---- cards
    function show(c) { card = c; paint(); }
    function close() { card = null; paint(); if (adv().trip && adv().trip.steps <= 0) outOfFood(); }
    function outOfFood() {
      const { x, y } = adv(), near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => [x + i, y + j]).find(([i, j]) => blocks(thingAt(i, j)));
      if (!near) { goHome('干粮吃完了，回到餐厅'); return; }
      show({ title: '干粮吃完了', text: '旁边还有东西。处理完或现在就回家，收获都会保留。', keys: [['先看旁边', () => meet(...near)], ['回家', () => goHome('干粮吃完了，回到餐厅')]] });
    }
    function meet(x, y) {
      const it = thingAt(x, y), level = w.level(x, y), land = w.land(x, y);
      if (!blocks(it)) { close(); return; }
      if (it.kind === 'beast') {
        const foe = FOES[it.foe], t = ringFor(foe, level), risk = Math.ceil(lightLoot().length * RULES.lose);
        show({ icon: api.icon(foe.icon), title: foe.name + ' · Lv.' + level, text: `${land.name} · 需要命中 ${t.hits} 次，失误 3 次落败<br>打赢得到${CATS[foe.cat]}等素材 1 至 3 份<br>` + (risk ? `打输会丢掉约 ${risk} 份收获，退后一格` : '打输会退后一格'), keys: [['战斗', () => fight(x, y, foe, level, t)], ['绕开', close]] });
      } else if (it.kind === 'junk') show({ icon: api.icon(['advfoes', 6]), title: '垃圾堆 · Lv.' + level, text: '翻一翻，可能有器物和调味料。几天后会再堆起来。', keys: [['搜索', () => searchJunk(x, y, level)], ['离开', close]] });
      else show({ icon: api.icon(['advfoes', 5]), title: '次元遗迹 · Lv.' + level, text: '只能搜索一次。可能有传说菜谱、家具、金币或稀有素材。', keys: [['搜索', () => searchRuin(x, y, level)], ['离开', close]] });
    }
    const CATS = { meat: '肉类', plant: '菌植', sea: '水产', junk: '杂物', season: '调味料' };

    // ---- rewards
    const pick = list => list[Math.floor(Math.random() * list.length)];
    function roll(level, cats) {
      const probs = D.getExploreLevelDef(level).probs;
      let r = Math.random() * 100, tier = 0;
      while (tier < probs.length - 1 && r >= probs[tier]) r -= probs[tier++];
      const all = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === tier), fit = all.filter(id => cats.includes(D.ITEMS[id].cat));
      return pick(fit.length ? fit : all);
    }
    function take(ids) {
      const trip = adv().trip;
      for (const id of ids) { trip.loot[id] = (trip.loot[id] || 0) + 1; api.discover(id); }
      return ids.map(id => `<span style="color:${D.TIERS[D.ITEMS[id].tier].color}">●</span> ${D.ITEMS[id].name}`).join('<br>');
    }
    function finishCell(x, y) {
      const done = adv().done, day = dayOf();
      done[key(x, y)] = day;
      for (const [k, d] of Object.entries(done)) if (d < day - RULES.junkDays && w.thing(...k.split(',').map(Number), day)?.kind !== 'ruin') delete done[k];
    }
    function searchJunk(x, y, level) {
      const text = take([roll(level, ['junk', 'season']), roll(level, ['junk', 'season'])]);
      finishCell(x, y); api.save(); cue('loot'); show({ title: '翻到了', text, keys: [['继续', close]] });
    }
    function searchRuin(x, y, level) {
      const s = api.state(), r = Math.random(), lines = [];
      const recipe = r < .08 && api.recipe();
      if (recipe) lines.push('🌟 传说菜谱：' + recipe.name);
      else if (r < .5) {
        const wall = Math.random() < .5, list = wall ? D.WALL_ITEMS : D.FURNITURE.filter(f => f.goldCost <= 200 + level * 130), f = pick(list);
        if (wall) s.walls.inv[f.id] = (s.walls.inv[f.id] || 0) + 1; else s.furnitureInv[f.id] = (s.furnitureInv[f.id] || 0) + 1;
        lines.push((wall ? '挂饰：' : '家具：') + f.name + '，已送回餐厅');
      } else { const gold = Math.round((60 + Math.random() * 80) * level * level); adv().trip.gold += gold; lines.push('金币 +' + gold); }
      lines.push(take([roll(Math.min(5, level + 1), ['meat', 'sea', 'plant'])]));
      finishCell(x, y); api.save(); cue('upgrade'); show({ title: '遗迹里有……', text: lines.join('<br>'), keys: [['继续', close]] });
    }

    // ---- battle, on the same ring as everywhere else
    function ringFor(foe, level) {
      const base = D.TIERS[level];
      return { ...base, hits: Math.max(2, base.hits + foe.hits), speed: base.speed * foe.speed, arcDeg: base.arcDeg * foe.arc };
    }
    const lightLoot = () => Object.entries(adv().trip?.loot || {}).flatMap(([id, n]) => D.ITEMS[id].tier <= 2 ? Array(n).fill(id) : []);
    function fight(x, y, foe, level, tInfo) {
      const mine = adv(), started = api.fight({ enemy: { name: foe.name, icon: api.icon(foe.icon) }, tInfo }, (won, pace) => {
        fighting = false;
        const trip = adv().trip;
        if (adv() !== mine || !trip) return;                                // the save was replaced during the fight
        if (won) {
          const text = take(Array.from({ length: pace === 'fast' ? 3 : pace === 'slow' ? 1 : 2 }, (_, i) => roll(level, i ? ['meat', 'sea', 'plant', 'season'] : [foe.cat])));
          const gold = foe.gold ? foe.gold * level : 0;
          trip.gold += gold; api.xp(6 + level * 2); finishCell(x, y); api.save(); cue('loot');
          show({ title: '打赢了！' + (pace === 'fast' ? ' · 极速' : ''), text: text + (gold ? `<br>金币 +${gold}` : ''), keys: [['继续', close]] });
          return;
        }
        // Lose part of this trip's common finds and step back. Gold-tier and rarer finds stay.
        const light = lightLoot(), lost = {};
        for (let n = Math.ceil(light.length * RULES.lose); n > 0; n--) { const id = light.splice(Math.floor(Math.random() * light.length), 1)[0]; lost[id] = (lost[id] || 0) + 1; if (!--trip.loot[id]) delete trip.loot[id]; }
        const a = adv(), back = a.prev && !blocks(thingAt(a.prev.x, a.prev.y)) && Math.abs(a.prev.x - a.x) + Math.abs(a.prev.y - a.y) === 1 ? a.prev : null;
        if (back) { a.x = back.x; a.y = back.y; }
        api.save(); cue('miss');
        const names = Object.entries(lost).map(([id, n]) => D.ITEMS[id].name + ' ×' + n).join('、');
        show({ title: '打输了', text: (names ? '丢掉了：' + names : '没有东西可丢') + (back ? '<br>你退后了一格' : ''), keys: [['继续', close]] });
      });
      if (!started) return;
      fighting = true; card = null; paint();
    }

    // ---- walking
    function routeTo(tx, ty) {
      const { x, y } = adv(), from = key(x, y), goal = key(tx, ty), prev = new Map([[from, null]]), queue = [[x, y]];
      while (queue.length && !prev.has(goal) && prev.size < 1600) {
        const [cx, cy] = queue.shift();
        for (const [i, j] of Math.abs(tx - cx) > Math.abs(ty - cy) ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const nx = cx + i, ny = cy + j, k = key(nx, ny);
          if (prev.has(k) || (k !== goal && blocks(visible(nx, ny)))) continue;
          prev.set(k, [cx, cy]); queue.push([nx, ny]);
        }
      }
      if (!prev.has(goal)) return [];
      const out = [];
      for (let c = [tx, ty]; c && key(...c) !== from; c = prev.get(key(...c))) out.unshift(c);
      return out;
    }
    function tap(x, y) {
      if (fighting || card) return;
      const a = adv();
      if (!a.trip) { toast('先打开「行囊」，准备好再出发'); return; }
      if (step || path.length) { path = []; return; }                      // a tap while walking stops
      const it = visible(x, y), away = Math.abs(x - a.x) + Math.abs(y - a.y);
      if (blocks(it) && away === 1) { meet(x, y); return; }
      if (!away) return;
      if (a.trip.steps <= 0) { outOfFood(); return; }
      path = routeTo(x, y);
      if (!path.length) toast('走不到那里');
    }
    function walk(now) {
      const a = adv();
      if (step) {
        if (now - step.at < step.ms) return;
        step = null;
        const found = look();
        if (found) path = [];                                              // something new came into view: let the player decide
        saveMap(); if (!path.length) api.save();
        paint();
        if (!path.length && a.trip.steps <= 0) { outOfFood(); return; }
      }
      if (!path.length || !a.trip) return;
      const [x, y] = path[0];
      if (blocks(thingAt(x, y))) { path = []; meet(x, y); return; }
      if (a.trip.steps <= 0) { path = []; outOfFood(); return; }
      path.shift();
      facing = { back: x < a.x || y < a.y, flip: x < a.x || y > a.y };
      step = { fx: a.x, fy: a.y, at: now, ms: 170 };
      a.prev = { x: a.x, y: a.y }; a.x = x; a.y = y; a.trip.steps--; pan = { x: 0, y: 0 };
    }

    // ---- picture
    const images = {}, sheet = (id, file) => { const img = images[id] = new Image(); img.src = './art/' + file; };
    const COLS = 9;
    let size = 40, W = 360, H = 600;
    function draw(now) {
      if (!shown) return;
      raf = requestAnimationFrame(draw);
      if (document.hidden || now - last < 30) return;
      const canvas = $('advCanvas'), c = canvas.getContext('2d'), dpr = Math.min(2, global.devicePixelRatio || 1);
      t += Math.min(.1, (now - last) / 1000); last = now;
      W = canvas.clientWidth || 360; H = canvas.clientHeight || 600; size = W / COLS;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      if (sync()) paint();
      walk(now);
      const a = adv(), f = step ? Math.min(1, (now - step.at) / step.ms) : 1, px = step ? step.fx + (a.x - step.fx) * f : a.x, py = step ? step.fy + (a.y - step.fy) * f : a.y;
      const ox = W / 2 - (px + .5) * size + pan.x, oy = H / 2 - (py + .5) * size + pan.y;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high';
      c.fillStyle = '#17141d'; c.fillRect(0, 0, W, H);
      const x0 = Math.floor(-ox / size), x1 = Math.ceil((W - ox) / size), y0 = Math.floor(-oy / size), y1 = Math.ceil((H - oy) / size), up = [], edge = [], dark = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const sx = x * size + ox, sy = y * size + oy;
        if (!seen(x, y)) {
          if (seen(x - 1, y) || seen(x + 1, y) || seen(x, y - 1) || seen(x, y + 1)) edge.push([sx + size / 2, sy + size / 2, hash(x, y, 24)]);
          dark.push([x, y, sx, sy]);
          continue;
        }
        const land = w.land(x, y), it = visible(x, y);
        c.fillStyle = land.ground[(x + y) & 1]; c.fillRect(sx, sy, size + 1, size + 1);
        const lv = w.level(x, y);
        if (lv > 1) { c.fillStyle = `rgba(70,30,80,${(lv - 1) * .055})`; c.fillRect(sx, sy, size + 1, size + 1); }
        if (it) up.push([y, () => stand(c, it, x, y, sx, sy)]);
        else if (hash(seedNow, x, y, 31) < .22 && !(x === a.x && y === a.y)) {
          const p = land.props[Math.floor(hash(seedNow, x, y, 32) * land.props.length)], s = size * .72;
          up.push([y - .2, () => c.drawImage(images.props, p % 4 * 120, Math.floor(p / 4) * 120, 120, 120, sx + (size - s) / 2, sy + size * .92 - s, s, s)]);
        }
      }
      // The dark rolls over the edge like clouds.
      for (const [r, color] of [[.8, 'rgba(58,48,84,.45)'], [.7, '#2b2440'], [.6, '#17141d']]) { c.fillStyle = color; for (const [x, y, n] of edge) { c.beginPath(); c.arc(x, y, size * (r + n * .06 + Math.sin(t + n * 9) * .02), 0, Math.PI * 2); c.fill(); } }
      for (const [x, y, sx, sy] of dark) {
        c.fillStyle = '#17141d'; c.fillRect(sx - .5, sy - .5, size + 1, size + 1);
        if (hash(seedNow, x, y, 21) < .12) { c.globalAlpha = .25 + .2 * Math.sin(t * 1.5 + x * 3 + y); c.fillStyle = '#8c7ad6'; c.fillRect(sx + hash(x, y, 22) * size, sy + hash(x, y, 23) * size, 2, 2); c.globalAlpha = 1; }
      }
      for (const [x, y] of path) { c.fillStyle = 'rgba(255,246,228,.85)'; c.beginPath(); c.arc(x * size + ox + size / 2, y * size + oy + size / 2, size * .1, 0, Math.PI * 2); c.fill(); }
      const door = Math.max(0, 1 - Math.hypot(px, py)) * .55;                // in front of the diner, not on it
      up.push([py + .1, () => hero(c, (px + .5 + door * .5) * size + ox, (py + .86 + door) * size + oy)]);
      up.sort((m, n) => m[0] - n[0]).forEach(([, go]) => go());
    }
    function shade(c, x, y, r) { c.fillStyle = 'rgba(50,28,34,.28)'; c.beginPath(); c.ellipse(x, y, r, r * .4, 0, 0, Math.PI * 2); c.fill(); }
    function stand(c, it, x, y, sx, sy) {
      const near = adv().trip && blocks(it) && Math.abs(x - adv().x) + Math.abs(y - adv().y) === 1;
      if (near) { c.strokeStyle = `rgba(255,214,96,${.65 + .35 * Math.sin(t * 6)})`; c.lineWidth = 3; c.strokeRect(sx + 3, sy + 3, size - 6, size - 6); }
      const icon = it.kind === 'beast' ? FOES[it.foe].icon : ['advfoes', { ruin: 5, junk: 6, home: 7 }[it.kind]];
      const s = size * (it.kind === 'home' ? 1.6 : it.kind === 'ruin' ? 1.25 : 1.02), bob = it.kind === 'beast' ? Math.abs(Math.sin(t * 3 + x)) * size * .07 : 0;
      shade(c, sx + size / 2, sy + size * .88, s * .34);
      if (it.spent) c.globalAlpha = .45;
      c.drawImage(images[icon[0]], icon[1] % 4 * 300, Math.floor(icon[1] / 4) * 300, 300, 300, sx + (size - s) / 2, sy + size * .98 - s - bob, s, s);
      c.globalAlpha = 1;
    }
    function hero(c, x, y) {
      const s = size * 1.5, hop = step ? Math.abs(Math.sin(t * 16)) * size * .08 : 0;
      shade(c, x, y, size * .26);
      c.save(); c.translate(x, y - hop); c.scale(facing.flip ? -1 : 1, 1);
      c.drawImage(images.people, 0, facing.back ? 200 : 0, 200, 200, -s / 2, -s * .98, s, s); c.restore();
    }

    // ---- panels
    function paint() {
      const a = adv(), trip = a.trip;
      $('advInfo').innerHTML = trip ? `<span>${w.land(a.x, a.y).name} · Lv.${w.level(a.x, a.y)}</span><span>离家 ${Math.round(Math.hypot(a.x, a.y))} 格</span><span class="${trip.steps < 8 ? 'low' : ''}">干粮 ${trip.steps} 步</span><span>收获 ${lootCount()}</span>` : '<span>在餐厅门口</span><span>准备行囊后出发</span>';
      $('btnTrip').textContent = trip ? '行囊' : '准备出发';
      $('btnGoHome').classList.toggle('no-energy', !trip);
      $('advCard').hidden = !card;
      if (card) {
        $('advCard').innerHTML = `${card.icon ? `<div class="adv-pic">${card.icon}</div>` : ''}<b>${card.title}</b><p>${card.text}</p><div class="exp-actions">${card.keys.map(([name], i) => `<button class="pill-btn ${i ? '' : 'amber'}" id="advKey${i}">${name}</button>`).join('')}</div>`;
        card.keys.forEach(([, go], i) => { $('advKey' + i).onclick = go; });
      }
      api.hud();
    }
    function renderTrip(pane) {
      sync(); path = [];
      const s = api.state(), trip = adv().trip;
      for (const id of Object.keys(packed)) if (!s.dishes.some(d => String(d.id) === id)) delete packed[id];
      if (trip) {
        const rows = Object.entries(trip.loot).sort((m, n) => D.ITEMS[n[0]].tier - D.ITEMS[m[0]].tier);
        pane.innerHTML = `<div class="account-card"><b>还能走 ${trip.steps} 步</b>（出发时 ${trip.total} 步）<br>收获 ${lootCount()} 份${trip.gold ? ' · 金币 ' + trip.gold : ''}<br><small>回家后全部放进仓库。打输会丢掉约三成灰、青、蓝素材。</small></div>
          <div class="card-list">${rows.map(([id, n]) => `<div class="card-row"><div class="rec-ico">${D.ITEMS[id].ico}</div><div class="rec-info"><div class="rec-title">${D.ITEMS[id].name} ×${n}</div><div class="rec-desc" style="color:${D.TIERS[D.ITEMS[id].tier].color}">${D.TIERS[D.ITEMS[id].tier].name}</div></div></div>`).join('') || '<p class="exp-note">还没有收获。</p>'}</div>`;
        return;
      }
      const used = Object.values(packed).reduce((n, v) => n + v, 0), steps = RULES.biscuit + s.dishes.reduce((n, d) => n + dishSteps(d) * (packed[d.id] || 0), 0);
      pane.innerHTML = `<div class="account-card highlight"><b>这趟可以走 ${steps} 步</b><br><small>每走一格用掉 1 步。每趟都有一块免费压缩饼干（${RULES.biscuit} 步）。带上餐厅的菜能走更远，会用掉仓库食材。最多 ${RULES.maxDishes} 份，已带 ${used} 份。</small></div>
        <button class="heat-btn" id="btnDepart">出发</button>
        <div class="card-list">${s.dishes.map((d, i) => `<div class="card-row"><div class="rec-info"><div class="rec-title">${d.name}</div><div class="rec-desc">每份 ${dishSteps(d)} 步 · 食材还够 ${portionsLeft(d)} 份</div></div>
          <div class="trip-count"><button class="pill-btn" data-less="${i}" aria-label="少带一份" ${packed[d.id] ? '' : 'disabled'}>−</button><b>${packed[d.id] || 0}</b><button class="pill-btn" data-more="${i}" aria-label="多带一份" ${used < RULES.maxDishes && portionsLeft(d) ? '' : 'disabled'}>＋</button></div></div>`).join('') || '<p class="exp-note">还没有研发菜肴，这趟先靠饼干。</p>'}</div>`;
      $('btnDepart').onclick = depart;
      const change = (attr, by) => pane.querySelectorAll('[data-' + attr + ']').forEach(b => { b.onclick = () => { const id = s.dishes[Number(b.dataset[attr])].id; packed[id] = Math.max(0, (packed[id] || 0) + by); renderTrip(pane); }; });
      change('less', -1); change('more', 1);
    }

    // ---- hands
    const canvas = $('advCanvas');
    canvas.addEventListener('pointerdown', e => { if (e.isPrimary !== false) { drag = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false }; canvas.setPointerCapture?.(e.pointerId); } });
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.isPrimary === false) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 9) return;
      drag.moved = true; pan = { x: drag.px + dx, y: drag.py + dy };
    });
    canvas.addEventListener('pointerup', e => {
      const d = drag; drag = null;
      if (!d || d.moved) return;
      const r = canvas.getBoundingClientRect(), a = adv();
      tap(Math.floor((e.clientX - r.left - pan.x - r.width / 2) / (r.width / COLS) + a.x + .5), Math.floor((e.clientY - r.top - pan.y - r.height / 2) / (r.width / COLS) + a.y + .5));
    });
    canvas.addEventListener('pointercancel', () => { drag = null; });
    $('btnGoHome').onclick = () => {
      if (!adv().trip) { toast('你就在餐厅门口'); return; }
      if (fighting) { toast('先打完这一场'); return; }
      path = []; show({ title: '现在回家？', text: `还剩 ${adv().trip.steps} 步干粮，用不完不会退回。收获 ${lootCount()} 份会全部保留。`, keys: [['回家', () => goHome()], ['再走走', close]] });
    };
    $('btnCentre').onclick = () => { pan = { x: 0, y: 0 }; };
    document.addEventListener('visibilitychange', () => { if (document.hidden && lit) saveMap(true); });

    return {
      open() {
        if (!images.people) { sheet('foes', 'foes.png'); sheet('advfoes', 'advfoes.png'); sheet('props', 'advprops.png'); sheet('people', 'people.png'); }
        shown = true; sync(); paint(); last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(draw);
        if (!card && adv().trip && adv().trip.steps <= 0) outOfFood();
      },
      close() { shown = false; path = []; if (step) { step = null; look(); } cancelAnimationFrame(raf); if (lit) saveMap(true); },
      renderTrip, busy: () => fighting,
      dump() { sync(); return { seed: seedNow, lit: lit.dump() }; },
      leave(map) { left = true; if (map) { try { localStorage.setItem(MAP_KEY, JSON.stringify(map)); } catch {} } },
      restore(map) { if (map && map.seed === adv().seed) { try { localStorage.setItem(MAP_KEY, JSON.stringify(map)); } catch {} } seedNow = null; },
      test: { tap, get w() { return w; }, get lit() { return lit; }, get card() { return card; }, get path() { return path; }, thingAt, visible, goHome, packed, depart, draw, ringFor }
    };
  }
  const fresh = () => ({ seed: Math.floor(Math.random() * 2 ** 31), x: 0, y: 0, done: {}, trip: null });
  function normalize(a) {
    if (!a || !Number.isInteger(a.seed)) return fresh();
    const n = { ...fresh(), ...a };
    if (!Number.isInteger(n.x) || !Number.isInteger(n.y)) n.x = n.y = 0;
    if (!n.done || typeof n.done !== 'object') n.done = {};
    if (n.trip && (!Number.isFinite(n.trip.steps) || !n.trip.loot)) n.trip = null;
    if (!n.trip) n.x = n.y = 0;
    return n;
  }
  global.RIFT_ADVENTURE = { create, world, fog, hash, dayOf, fresh, normalize, FOES, LANDS, RULES };
})(typeof window !== 'undefined' ? window : globalThis);
