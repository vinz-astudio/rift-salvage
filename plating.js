// The picture of a finished dish: food and vessel drawn for one camera, put together here.
// Pictures and traced openings come from tools/build-plating.py (art/plating-*.webp, plating-data.js).
(() => {
  const G = window.PLATING_DATA, TAU = Math.PI * 2, FAR = 3000, INK = '#3a1e14', LINE = '#4a2c22';
  // The two sheets load when the first dish is shown, not with the game.
  let sheets, ready = null;
  const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const load = () => ready ??= Promise.all([picture('./art/plating-food.webp'), picture('./art/plating-vessels.webp')]).then(s => { sheets = s; }, e => { ready = null; throw e; });
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---- From a recipe to what is seen ----
  const BROTH = { broth_clear: '#e3a33c', broth_red: '#d8491b', broth_cream: '#f3e6c8', broth_green: '#7fb48c' };
  // Seasonings: b colour of the broth, s sauce on a dry dish, g loose pieces, t one piece on top.
  const SPICE = {
    oilcan: { s: 'brown' }, cruet_dark: { s: 'brown' }, bottle_gold: { s: 'brown' }, bottle: { s: 'brown' }, drop_mud: { s: 'brown' }, flask: { b: 'green' }, powder_rust: { g: 'brown' }, shaker_grey: { g: 'white' }, powder_red: { b: 'red', g: 'red' }, jar_black: { s: 'brown' }, bottle_dark: { s: 'brown' }, honey: { s: 'brown' },
    powder_star: { g: 'violet' }, powder_black: { g: 'black' }, jar_rust: { b: 'red', s: 'red' }, cruet_green: { b: 'green' }, powder_paprika: { b: 'red', g: 'red' }, cheese: { b: 'cream', g: 'gold' },
    jar_green: { b: 'green', t: 'paste_green' }, butter: { t: 'butter' }, bone_jelly: { t: 'bone_jelly' }, shaker: { g: 'white' }, powder_grey: { g: 'white' }, jar_white: { b: 'cream', t: 'cream' }, powder_sand: { g: 'white' }, powder_pepper: { g: 'black' },
    cruet_yellow: { g: 'scallion' }, powder_cream: { b: 'cream', g: 'gold' }, jar_tan: { s: 'brown', g: 'sesame' }, cruet_amber: { g: 'scallion' }, jar_red: { b: 'red', s: 'red', g: 'chili' }, powder_brown: { g: 'brown' },
    lemon: { t: 'lemon' }, jar_amber: { s: 'brown' }, shaker_green: { g: 'white', t: 'herb' }, curry: { t: 'paste_brown' }, tin_white: { b: 'cream', t: 'cream' }, bottle_wine: { b: 'red', s: 'red' }, jar_miso: { s: 'brown', t: 'paste_brown' },
    jar_purple: { s: 'red' }, jar_yellow: { g: 'gold' }, maple: { s: 'brown' }, shaker_roe: { g: 'roe' }, cruet_gold: { g: 'gold' }, shaker_gold: { g: 'white' }, chili: { b: 'red', g: 'chili' }, flask_green: { b: 'green', t: 'lemon' },
    oilcan_yellow: { t: 'butter' }, powder_white: { g: 'white' }, jar_pink: { s: 'red' }, tea: { b: 'clear' }, soup: { b: 'clear' }, soup_gold: { b: 'clear' },
    shaker_ember: { b: 'red', g: 'chili' }, bottle_deep: { s: 'brown' }, jar_void: { s: 'red', g: 'violet' }
  };
  // What cooking leaves on one food, step by step in its own order. Colour and surface are kept apart:
  // browning and smoke stay for good, a fried crust covers what was on the surface, boiling softens crust and grill marks,
  // any heat melts frost. So roast > freeze > fry is a dark core in a gold crust, freeze > fry only a light one.
  const BROWNS = { flame: .42, pan_sear: .34, precision_bake: .38, kiln_bake: .5, solar_roast: .46, pulse_heat: .2, quantum_cook: .26 };
  function cooked(steps, char = 0) {
    const s = { brown: 0, smoke: 0, pale: 0, pickle: 0, cure: 0, sear: 0, crust: 0, glaze: 0, frost: 0, chop: 0 };
    steps.forEach((m, i) => {
      if (BROWNS[m]) { if (m !== steps[i - 1]) s.brown = Math.min(.8, Math.max(s.brown, BROWNS[m]) + (s.brown ? .1 : 0) + (s.glaze ? .06 : 0)); s.pale = s.frost = 0; if (m === 'flame' || m === 'pan_sear') s.sear = s.crust ? 0 : 1; }
      else if (m === 'deep_fry') { s.crust = 1; s.frost = s.sear = s.cure = s.glaze = s.pale = 0; }
      else if (m === 'smoke') { s.smoke = 1; s.frost = s.pale = 0; }
      else if (m === 'boil' || m === 'steam' || m === 'water_bath') { s.crust *= .45; s.sear *= .55; s.brown *= .85; s.frost = s.glaze = s.cure = 0; if (s.brown < .15 && !s.smoke) s.pale = 1; }
      else if (m === 'freeze' || m === 'cryo_blast') s.frost = 1;
      else if (m === 'quick_cure') s.cure = 1;
      else if (m === 'deep_pickle') { s.cure = s.pickle = 1; s.crust *= .45; }
      else if (m === 'coat' || m === 'meld') s.glaze = 1;
      else if (m === 'purify_spin') s.glaze = s.cure = 0;
      else if (m === 'grind') s.chop = 1;
    });
    s.scorch = char >= .86 ? 1 : char >= .68 ? .5 : 0;
    return Object.entries(s).filter(e => e[1]).map(([k, v]) => k + ':' + +v.toFixed(2)).join();
  }
  // Colours are laid on in this order, marks after them. [colour, way of mixing, strength]
  const TINT = { brown: ['#a8602f', 'multiply', 1], smoke: ['#94604a', 'multiply', .6], pale: ['#fff3df', 'source-atop', .26], pickle: ['#c9c04a', 'multiply', .5], crust: ['#eda838', 'source-atop', .42], scorch: ['#4a2c22', 'multiply', .5], frost: ['#bfe9f7', 'source-atop', .4] };
  const MARKS = ['cure', 'sear', 'crust', 'scorch', 'glaze', 'frost'];
  // dish.cooked: per food the steps it took (places in `methods`) and how charred it is (0-100). The same food may be there twice,
  // cooked in two ways. Dishes without that record: all food took every step.
  function describe(dish, D) {
    const ids = Object.keys(dish.materials || {}).filter(id => D.ITEMS[id]), pic = id => D.ITEMS[id].plate, spice = ids.filter(D.isSpice), of = key => spice.map(id => SPICE[pic(id)]?.[key]).find(Boolean);
    const vessel = pic(D.ITEMS[dish.vesselId] ? dish.vesselId : 'cracked_bowl'), steps = dish.methods || [], seen = new Set(), foods = [], known = Array.isArray(dish.cooked) ? dish.cooked.filter(c => ids.includes(c.id)) : [];
    for (const { id, s, c = 0 } of [...known, ...ids.filter(id => !known.some(k => k.id === id)).map(id => ({ id }))]) {
      const n = G.food[id] ? id : pic(id), look = cooked(s ? s.map(i => steps[i]).filter(Boolean) : steps, c / 100);
      if (D.isSpice(id) || seen.has(n + look) || !(G.food[n] || G.vessel[n])) continue;
      seen.add(n + look); foods.push({ n, look, q: dish.materials[id] || 1, main: D.ITEMS[id].cat === 'meat' || D.ITEMS[id].cat === 'sea' });
    }
    // The rusty iron plate of the signature dishes is a building material: as a vessel it is the flat rusty pan.
    return { vessel: G.vessel[vessel] ? vessel : D.ITEMS[dish.vesselId]?.holdsLiquid ? 'bowl_empty' : 'lid', foods, broth: dish.isLiquid ? 'broth_' + (of('b') || 'clear') : null, sauce: of('s') ? 'sauce_' + of('s') : null, bits: of('g'), top: of('t'), seed: dish.look ?? hash(String(dish.id)) };
  }
  const hash = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; };

  // ---- Pictures out of the sheets ----
  // A name can be a food and a vessel (tin_red): the vessel itself is asked for as 'v:name'.
  const cut = new Map(), at = n => n.startsWith('v:') ? G.vessel[n.slice(2)].at : G.food[n] || G.vessel[n].at;
  // The dark lines of a drawing alone.
  function lines(w, h, draw) {
    const m = document.createElement('canvas'), g = m.getContext('2d'); m.width = w; m.height = h; draw(g);
    let p; try { p = g.getImageData(0, 0, w, h); } catch { m.width = w; return m; }   // pictures of another origin: no lines, still a dish
    const d = p.data;
    for (let i = 0; i < d.length; i += 4) d[i + 3] *= Math.max(0, Math.min(1, (125 - Math.max(d[i], d[i + 1], d[i + 2])) / 45));
    g.putImageData(p, 0, 0); return m;
  }
  function sprite(n, look = '') {
    const key = n + '|' + look; let k = cut.get(key);
    if (k) { cut.delete(key); cut.set(key, k); return k; }
    const [x, y, w, h] = at(n), c = (k = document.createElement('canvas')).getContext('2d'), own = (g = c) => g.drawImage(sheets[at(n) === G.food[n] ? 0 : 1], x, y, w, h, 0, 0, w, h);
    k.width = w; k.height = h; own();
    if (look) {
      const s = Object.fromEntries(look.split(',').map(e => { const [q, v] = e.split(':'); return [q, +v]; }));
      const lay = (mix, a, f) => { c.globalCompositeOperation = mix; c.globalAlpha = a; f(); };
      if (s.ink) lay('source-atop', 1, () => { c.fillStyle = INK; c.fillRect(0, 0, w, h); });
      for (const q in TINT) if (s[q]) lay(TINT[q][1], TINT[q][2] * s[q], () => { c.fillStyle = TINT[q][0]; c.fillRect(0, 0, w, h); });
      lay('destination-in', 1, () => own());
      if (s.pale || s.crust || s.frost) lay('source-over', 1, () => { const m = lines(w, h, own); c.drawImage(m, 0, 0); m.width = 0; });   // light tints must not wash out the outline
      for (const q of MARKS) if (s[q]) { const [mx, my, mw, mh] = G.food['mark_' + q], z = Math.max(w / mw, h / mh); lay('source-atop', Math.min(1, s[q] * (q === 'sear' ? .7 : .95)), () => {
          const m = document.createElement('canvas'), g = m.getContext('2d'); m.width = w; m.height = h;
          g.drawImage(sheets[0], mx, my, mw, mh, (w - mw * z) / 2, (h - mh * z) / 2, mw * z, mh * z);
          g.globalCompositeOperation = 'destination-in'; g.drawImage(sheets[0], x, y, w, h, 4, 4, w - 8, h - 8);   // inside the outline
          c.drawImage(m, 0, 0); m.width = 0;
        }); }
      if (s.chop) {   // ground food: three small heaps
        const one = document.createElement('canvas'); one.width = w; one.height = h; one.getContext('2d').drawImage(k, 0, 0);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, w, h);
        for (const [px, py] of [[.22, 0], [0, .42], [.42, .42]]) c.drawImage(one, px * w, py * h, w * .58, h * .58);
        one.width = 0;
      }
    }
    // Phones have little room for pictures: only the last ones used are kept.
    cut.set(key, k);
    if (cut.size > 48) { const [old, was] = cut.entries().next().value; cut.delete(old); was.width = 0; }
    return k;
  }

  // ---- The opening ----
  // Point by point as it is drawn: chips, bends, the wavy edge of a can. The front chain runs from its left to its right end.
  const edge = v => v.edge ??= (() => {
    const p = v.rim, n = p.length; let l = 0, r = 0; p.forEach((q, i) => { if (q[0] < p[l][0]) l = i; if (q[0] > p[r][0]) r = i; });
    const go = (a, b) => { const o = []; for (let i = a; ; i = (i + 1) % n) { o.push(p[i]); if (i === b) return o; } }, A = go(l, r), B = go(r, l).reverse(), low = q => q.reduce((s, z) => s + z[1], 0) / q.length;
    return { front: low(A) > low(B) ? A : B, l: p[l], r: p[r] };
  })();
  // Only the front edge hides food. Above it nothing is cut; the places keep the food between the two ends.
  function mouth(c, v) { const { front, l, r } = edge(v); c.beginPath(); c.moveTo(-FAR, -FAR); c.lineTo(-FAR, l[1]); front.forEach(q => c.lineTo(q[0], q[1])); c.lineTo(FAR, r[1]); c.lineTo(FAR, -FAR); c.closePath(); }
  const hole = (c, v, dy = 0) => { c.beginPath(); v.rim.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1] + dy)); c.closePath(); };
  // Glass: contents stay inside the wall as it is drawn, ribs and feet included. The wall at one height: [left, right].
  const inGlass = (c, v) => { c.beginPath(); v.glass.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); };
  function wall(v, y) {
    const xs = []; v.glass.forEach((p, i) => { const q = v.glass[(i + 1) % v.glass.length]; if (p[1] > y !== q[1] > y) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); });
    return [Math.min(...xs), Math.max(...xs)];
  }
  // What the glass itself shows in front of the contents: its lines, scale marks and highlights, not its plain colour.
  function shine(name) {
    const v = G.vessel[name], back = v.floor ? v.dry[1] - v.dry[3] * 1.35 : 1e9;   // lines from here down are the floor, behind the food
    const key = 'shine|' + name; let k = cut.get(key);
    if (k) return k;
    const src = sprite('v:' + name), w = src.width, h = src.height, g = (k = document.createElement('canvas')).getContext('2d'); k.width = w; k.height = h; g.drawImage(src, 0, 0);
    try {
      const p = g.getImageData(0, 0, w, h), d = p.data, tone = i => (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10, all = [];
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) all.push(tone(i));
      const mid = all.sort((a, b) => a - b)[all.length >> 1];
      for (let i = 0; i < d.length; i += 4) { const t = tone(i) - mid, y = i / 4 / w | 0; d[i + 3] *= Math.max(.1, Math.min(.85, t > 0 ? (t - 10) / 45 : y > back && t > -110 ? 0 : (-t - 30) / 40)); }
      g.putImageData(p, 0, 0);
    } catch { g.clearRect(0, 0, w, h); g.globalAlpha = .17; g.drawImage(src, 0, 0); }
    cut.set(key, k); return k;
  }
  // The lowest point of the front edge between two places across.
  const lip = (v, a, b) => { const f = edge(v).front, at = x => { const i = f.findIndex(q => q[0] >= x); return i < 1 ? f.at(i)[1] : f[i - 1][1] + (x - f[i - 1][0]) / (f[i][0] - f[i - 1][0] || 1) * (f[i][1] - f[i - 1][1]); }; return Math.max(at(a), at(b), ...f.filter(q => q[0] >= a && q[0] <= b).map(q => q[1])); };

  // Places on the floor: across, depth (-1 back, 1 front), width of the food as a share of the floor's half width.
  const SLOTS = [[], [[.12, .1, 1.6]], [[-.4, -.15, 1.25], [.4, .2, 1.2]], [[.04, -.55, 1.2], [-.46, .2, 1.1], [.46, .3, 1.1]],
    [[-.36, -.55, 1.06], [.42, -.45, 1.04], [-.44, .36, 1], [.4, .45, 1]], [[.02, -.75, 1.02], [-.56, -.25, .95], [.58, -.2, .95], [-.28, .48, .92], [.34, .55, .92]]];

  // How big a vessel is next to the others (1: a pot, a big plate) and how many foods one of it takes. Not listed: 1 and 5.
  const SIZE = { tin: [.62, 1.5], tin_red: [.6, 1.5], coconut: [.64, 1.5], tube: [.64, 1.5], halfbottle: [.66, 1.5], jar_glass: [.64, 2], spoon: [.7, 1.5], brick: [.68, 2],
    bowl_empty: [.8, 3], bowl_silver: [.8, 3], bowl_brass: [.8, 4], plate_crystal: [.8, 3], shoe: [.8, 3], mask: [.84, 3], lunchbox: [.86, 4], boot: [.9, 4], shard_white: [.84, 3], kettle: [.9, 4] };
  // Where one, two or three of a small vessel stand, back to front: [middle, foot] as shares of the canvas.
  // Close together, the ones behind partly hidden: the group has to stand on one table, no foot past its edge.
  const STAND = [[[.5, .9]], [[.36, .84], [.62, .92]], [[.5, .77], [.34, .86], [.65, .92]]];
  // Small vessels holding a lot stand there two or three times. The mains are dealt first, one to each, then the rest to whichever
  // has least; the food there is most of is repeated where one would stay empty. Broth, sauce and seasoning go into all.
  function share(d) {
    const [size, room] = SIZE[d.vessel] || [1, 5], all = d.foods, pieces = all.reduce((n, f) => n + (f.q || 1), 0);
    const n = room > 2 || !all.length ? 1 : Math.min(3, Math.max(Math.ceil(all.length / room), pieces >= 8 ? 3 : pieces >= 4 ? 2 : 1)), units = Array.from({ length: n }, () => []);
    if (n === 1) return { size, units: [all] };
    const most = [...all].sort((a, b) => (b.q || 1) - (a.q || 1)), turn = d.seed % n + n;
    [...all].sort((a, b) => !!b.main - !!a.main || (b.q || 1) - (a.q || 1)).forEach(f => { units.map((u, i) => [u, (i + turn) % n]).sort((a, b) => a[0].length - b[0].length || a[1] - b[1])[0][0].push(f); });
    units.filter(u => !u.length).forEach((u, i) => u.push(most[i % most.length]));
    return { size, units };
  }

  // Draws into a square canvas of S css pixels. Returns the places, for the test.
  function paint(cv, d, S) {
    const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.height = Math.round(S * dpr);
    const { size, units } = share(d), [, , vw, vh] = G.vessel[d.vessel].at, k = Math.min(S * .9 / vw, S * .68 / vh) * size * (units.length > 1 ? Math.min(1, [.47, .43][units.length - 2] / (Math.min(.9, .68 * vw / vh) * size)) : 1);
    return units.map((foods, i) => {
      const [x, y] = STAND[units.length - 1][i], at = { k, x: x * S - vw * k / 2, y: (y + (units.length > 1 ? 0 : .03 * size)) * S - vh * k };
      return d.only === undefined || d.only === i ? { ...at, ...paintOne(cv, { ...d, foods: d.empty ? [] : foods, seed: d.seed + i * 6 }, S, dpr, at) } : at;
    });
  }
  // The dish as a drawing on a recipe page: no shadows, faded colours, and the paper seen between the strokes of a coloured pencil
  // (art/pencil.webp: its alpha is the gaps).
  let pencil = null;
  const loadPencil = () => pencil ? Promise.resolve() : picture('./art/pencil.webp').then(i => { pencil = i; }, () => {});
  function sketch(cv, d, S) {
    paint(cv, { ...d, sketch: true }, S);
    const c = cv.getContext('2d'), n = cv.width, own = document.createElement('canvas'); own.width = own.height = n; own.getContext('2d').drawImage(cv, 0, 0);
    const lay = (mix, a, f) => { c.globalCompositeOperation = mix; c.globalAlpha = a; f(); };
    c.setTransform(1, 0, 0, 1, 0, 0);
    lay('saturation', .12, () => { c.fillStyle = '#888'; c.fillRect(0, 0, n, n); });
    lay('source-over', .2, () => { c.fillStyle = '#fbe6bd'; c.fillRect(0, 0, n, n); });
    lay('destination-in', 1, () => c.drawImage(own, 0, 0));
    if (pencil) { const z = Math.max(n, 105 * n / S); lay('destination-out', S > 60 ? .5 : .4, () => c.drawImage(pencil, 0, 0, z, z)); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; own.width = 0;
  }
  function paintOne(cv, d, S, dpr, { k, x: left0, y: top0 }) {
    const ground = cv.getContext('2d'), layer = document.createElement('canvas'); layer.width = layer.height = cv.width; let c = ground;
    const v = G.vessel[d.vessel], [, , vw, vh] = v.at, wet = !!(d.broth && (v.wet || v.drop));
    for (const q of [ground, layer.getContext('2d')]) { q.setTransform(dpr, 0, 0, dpr, 0, 0); q.imageSmoothingQuality = 'high'; q.translate(left0, top0); q.scale(k, k); }
    let [fx, fy, frx, fry] = wet && v.wet ? v.wet : v.dry;
    if (wet && !v.wet && !v.fit) { const { l, r } = edge(v), ys = v.rim.map(p => p[1]); fx = (l[0] + r[0]) / 2; frx = (r[0] - l[0]) / 2; fry = (Math.max(...ys) - Math.min(...ys)) / 2; fy = (Math.max(...ys) + Math.min(...ys)) / 2 + v.drop; }
    if (v.glass) { const [a, z] = wall(v, fy), n = (z - a) / 2; if (wet) { fx = (a + z) / 2; fry *= n / frx; frx = n; } else frx = Math.min(frx, n); }   // broth reaches the wall
    const deep = v.rim && !v.shallow && !v.fit && !v.glass && !wet;   // its floor is out of sight
    const box = (f, path) => { c.save(); if (path) { path(); c.clip(); } f(); c.restore(); }, tall = (n, w) => w * at(n)[3] / at(n)[2];
    const put = (n, x, y, w, foot = .5, look) => { const h = tall(n, w); c.drawImage(sprite(n, look), x - w / 2, y - h * foot, w, h); };
    const pool = (n, x, y, w) => box(() => { c.translate(x, y); c.scale(side, 1); put(n, 0, 0, w); });   // sauce and broth turn with the layout
    const side = d.seed & 1 ? -1 : 1;   // odd looks are laid out the other way round
    // A shadow is the thing's own outline, a little down and right, and falls only on what is there.
    const under = (n, x, y, w, foot, a = .34, look = '') => d.sketch || box(() => { const h = tall(n, w); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = a; c.drawImage(sprite(n, look.includes('chop') ? 'ink:1,chop:1' : 'ink:1'), x - w / 2 + w * .035, y - h * foot + Math.min(h, w) * .05, w, h); });

    // Where a thing touches the floor it stands on.
    const touch = (n, x, y, w, look) => d.sketch || box(() => { const h = tall(n, w), ink = sprite(n, look.includes('chop') ? 'ink:1,chop:1' : 'ink:1'); c.beginPath(); c.rect(x - w, y - h * .5, w * 2, h); c.clip(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = .2; for (const q of [.02, .045, .07]) c.drawImage(ink, x - w * .5 + w * q * .5, y - h + w * q, w, h); });

    // Ground shadow: starts at the pixels that stand on the ground.
    if (!d.sketch) box(() => {
      c.fillStyle = 'rgba(74,44,34,.3)'; c.beginPath();
      if (v.under) { const u = v.under, dx = vw * .035, dy = vh * .03, e = u.at(-1); c.moveTo(u[0][0] + dx * .3, u[0][1] - vh * .06); u.forEach(p => c.lineTo(p[0] + dx * .4, p[1] + dy)); c.quadraticCurveTo(e[0] + dx * 1.1, e[1], e[0], e[1] - vh * .05); c.closePath(); }
      else { const [x, y, a] = v.foot, b = a * .42; c.ellipse(x + a * .1, y - b * .9, a * 1.26, b * 1.26, 0, 0, TAU); }
      c.fill();
    });
    c = layer.getContext('2d'); put('v:' + d.vessel, vw / 2, 0, vw, 0);

    const small = frx < vw * .3 && !v.glass, R = rng(d.seed), high = n => tall(n, 1) > .78, base = d.foods.length > 1 && !small && d.foods.find(f => f.n === 'rice') || null;
    const room = small ? (wet ? 2 : 3) : 5, rest = d.foods.filter(f => f !== base);
    if (rest.length > room) rest.sort((a, b) => (b === d.foods[0]) - (a === d.foods[0]) || hash(a.n + d.seed) - hash(b.n + d.seed));   // more than fit: the main food stays, another layout shows other sides
    // Tall food goes to the back, the main food (the first one) to the front.
    const foods = rest.slice(0, room).map(f => [f, high(f.n) * .7 + R() - (f === d.foods[0]) * 9]).sort((a, b) => b[1] - a[1]).map(q => q[0]), slots = SLOTS[foods.length], placed = [];
    let bed = 0;
    // Food in broth: hidden or faint below the line, a ring along it.
    function sunk({ n, look }, x, y, w) {
      const h = tall(n, w), line = y - h * .06, a = w * .47, b = Math.min(w * .16, h * .2), foot = line + h * (v.glass ? .5 : .24);
      box(() => { c.globalAlpha = v.glass ? .6 : .2; put(n, x, foot, w, 1, look); }, v.glass ? null : () => hole(c, v, v.drop));
      box(() => put(n, x, foot, w, 1, look), () => { c.beginPath(); c.moveTo(x - w, line - FAR); c.lineTo(x - w, line); c.lineTo(x - a, line); c.ellipse(x, line, a, b, 0, Math.PI, 0, true); c.lineTo(x + w, line); c.lineTo(x + w, line - FAR); c.closePath(); });
      box(() => { c.lineWidth = Math.max(1.5, w * .02); c.lineCap = 'round'; for (const [q, col] of [[0, 'rgba(74,44,34,.35)'], [c.lineWidth * 1.3, 'rgba(255,255,255,.6)']]) { c.beginPath(); c.ellipse(x, line + q, a * .9, b, 0, Math.PI * .1, Math.PI * .9); c.strokeStyle = col; c.stroke(); } });
      return foot - h;
    }

    box(() => {
      if (wet && v.glass) { box(() => { c.fillStyle = BROTH[d.broth]; c.globalAlpha = .82; c.fillRect(0, fy, vw, vh); c.globalAlpha = .12; c.fillStyle = INK; c.fillRect(0, fy, vw, vh); }); pool(d.broth, fx, fy, frx * 2.04); }
      else if (wet) box(() => {   // the broth fills the drawn opening, moved down to its level
        const xs = v.rim.map(p => p[0]), ys = v.rim.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        c.fillStyle = INK; c.globalAlpha = .22; hole(c, v, v.drop * .7); c.fill(); c.globalAlpha = 1;
        box(() => { c.fillStyle = BROTH[d.broth]; c.fillRect(0, 0, vw, vh); c.translate((x0 + x1) / 2, 0); c.scale(side, 1); c.translate(-(x0 + x1) / 2, 0); c.drawImage(sprite(d.broth), x0 - (x1 - x0) * .06, y0 + v.drop - (y1 - y0) * .07, (x1 - x0) * 1.12, (y1 - y0) * 1.14); }, () => hole(c, v, v.drop));
        hole(c, v, v.drop); c.lineWidth = vw * .011; c.strokeStyle = LINE; c.stroke();
      }, () => hole(c, v));
      else if (d.broth) pool(d.broth, fx, fy, frx * 2.06);   // a flat plate: a shallow pool
      else if (d.sauce) pool(d.sauce, fx + side * frx * .06, deep ? lip(v, fx - frx * .3, fx + frx * .3) - fry * .3 : fy + fry * .08, frx * 1.8);

      if (base) { const w = frx * (v.shallow || v.open || wet ? 1.8 : 2.1), y = deep ? lip(v, fx - w * .3, fx + w * .3) + tall(base.n, w) * .12 : fy + fry * (wet ? .62 : v.shallow || v.open ? .85 : 1.05); if (wet) sunk(base, fx, y, w); else { under(base.n, fx, y, w, 1, .3, base.look); put(base.n, fx, y, w, 1, base.look); } bed = tall(base.n, w) * .24; }
      const free = !v.rim || v.glass || v.fit, over = v.glass ? 1 : 1.12, left = free ? fx - frx * over : edge(v).l[0], right = free ? fx + frx * over : edge(v).r[0];
      foods.map((food, i) => {
        const { n } = food;
        const [x, y, s] = slots[i], dep = Math.max(-.85, Math.min(.85, y + (R() - .5) * .16));
        let w = s * (small ? 1.12 : v.open ? 1.08 : wet || v.shallow ? 1 : 1.12) * frx * (base ? .9 : 1) * (.96 + R() * .08);
        const full = w; w = Math.min(w, [.42, .36, .32, .3, .28][foods.length - 1] * S / k);   // one ruler for all vessels: a steak on a platter is not twice the steak in a pot
        const near = Math.min(1, w / full * 1.12); w = Math.min(w, (right - left) * .92, w * Math.min(1, .95 / tall(n, 1)));   // tall pictures get no more height than others
        const px = Math.max(left + w / 2, Math.min(right - w / 2, fx + (x * side + (R() - .5) * .16) * frx * near)), off = (px - fx) / frx;
        // Deep vessel: food comes up from below, its foot behind the front edge. Only a back row that others stand before is higher.
        if (deep && !base) { const h = tall(n, w), low = lip(v, px - w * .3, px + w * .3); return { ...food, w, x: px, y: foods.length > 2 && dep < -.3 ? low - fry * .3 : low + h * (.2 + dep * .08) }; }
        return { ...food, w, x: px, y: fy + dep * fry * near * (base ? .8 : .72) + w * .2 - bed * Math.max(.35, 1 - off * off * .9) };
      }).sort((a, b) => a.y - b.y).forEach(f => {
        const h = tall(f.n, f.w); let top = f.y - h;
        if (wet && !base) top = sunk(f, f.x, f.y, f.w); else { if (!base && !deep) touch(f.n, f.x, f.y, f.w, f.look); under(f.n, f.x, f.y, f.w, 1, base ? .26 : .34, f.look); put(f.n, f.x, f.y, f.w, 1, f.look); }
        placed.push({ ...f, top, h });
      });

      if (d.bits) {
        const kinds = G.bits[d.bits], big = { scallion: .2, chili: .24, sesame: .12, red: .13 }[d.bits] || .14, n = big > .19 ? 6 : 11, spots = [];
        for (let i = 0, tries = 0; i < n && tries < 200; tries++) {
          const f = placed[i % (placed.length + 1)], a = R() * TAU, q = Math.sqrt(R()), size = big * frx;
          const x = f ? f.x + Math.cos(a) * q * f.w * .33 : fx + Math.cos(a) * q * frx * .8, y = f ? f.top + f.h * (.42 + Math.sin(a) * q * .24) : fy - bed * .5 + Math.sin(a) * q * fry * .7;
          if (spots.some(p => Math.hypot(p[0] - x, (p[1] - y) * 1.3) < size * .95)) continue;
          spots.push([x, y]); const b = kinds[R() * kinds.length | 0]; under(b, x, y, size, .5, .3); put(b, x, y, size); i++;
        }
      }
      if (d.top) { const g = placed.find(q => Math.abs(q.x - fx) < frx * .45) ?? placed.at(-1), w = frx * .52, x = g ? g.x + g.w * .08 : fx, y = g ? g.top + g.h * .42 : fy; under(d.top, x, y, w, .75, .3); put(d.top, x, y, w, .75); }
    }, () => v.glass ? inGlass(c, v) : v.rim ? mouth(c, v) : (c.beginPath(), c.rect(-FAR, -FAR, 2 * FAR, 2 * FAR)));
    if (v.glass) c.drawImage(shine(d.vessel), 0, 0, vw, vh);   // the glass in front

    ground.setTransform(1, 0, 0, 1, 0, 0); ground.drawImage(layer, 0, 0); layer.width = 0;
    return { placed, deep, base: !!base, left: v.rim && !v.glass ? edge(v).l[0] : null, right: v.rim && !v.glass ? edge(v).r[0] : null };
  }

  const D = () => window.RIFT_DATA;
  // Small pictures for the live view, painted once per dish, one in a frame at most. null while there is none: the view shows a plain bowl.
  const minis = new WeakMap(); let again = 0, rested = 0;
  function mini(dish, methods, S, empty = false) {
    const now = performance.now();
    if (!sheets) { if (now >= again) { again = now + 20000; load().catch(() => {}); } return null; }
    let one = minis.get(dish);
    if (!one || one.look !== dish.look) minis.set(dish, one = { look: dish.look });
    const key = (empty ? 'empty' : 'full') + S;          // each size asked for is painted once
    if (!one[key] && now >= rested) {
      const cv = document.createElement('canvas');
      paint(cv, { ...describe({ ...dish, methods: dish.methods?.length ? dish.methods : methods }, D()), ...(empty ? { empty, broth: null, sauce: null, bits: null, top: null } : {}) }, S);
      one[key] = cv; rested = performance.now() + 30;
    }
    return one[key] || null;
  }
  const small = new Map();
  window.Plating = {
    load, paint, describe, share, mini,
    // <canvas data-plate="dish id"> anywhere in `root` gets its picture; `find` turns the id into the dish.
    // A page of many (the recipes of the codex) is painted a few at a time, from the top, and small pictures are kept for the next drawing of the page.
    fill(root, find) {
      const todo = [];
      const one = cv => {
        const dish = find(cv.dataset.plate); if (!dish || !cv.isConnected) return;
        const S = +cv.dataset.size, d = describe(dish, D()), page = 'sketch' in cv.dataset, key = S <= 60 && JSON.stringify([S, page, d]), old = key && small.get(key);
        if (old) { cv.width = old.width; cv.height = old.height; cv.getContext('2d').drawImage(old, 0, 0); return; }
        (page ? sketch : paint)(cv, d, S);
        if (key) { const copy = document.createElement('canvas'); copy.width = cv.width; copy.height = cv.height; copy.getContext('2d').drawImage(cv, 0, 0); if (small.size > 160) small.delete(small.keys().next().value); small.set(key, copy); }
      };
      const go = () => { const end = performance.now() + 12; do one(todo.shift()); while (todo.length && performance.now() < end); if (todo.length) requestAnimationFrame(go); };
      todo.push(...root.querySelectorAll('canvas[data-plate]'));
      if (todo.length) { const page = todo.some(cv => 'sketch' in cv.dataset); if (sheets && (pencil || !page)) go(); else Promise.all([load(), page && loadPencil()]).then(go, () => {}); }
    },
    // Another way to lay out the same dish: always the other way round, so every press is seen.
    next(dish) { const now = dish.look ?? hash(String(dish.id)); dish.look = (Math.random() * 2 ** 30 | 0) * 2 + (now & 1 ? 0 : 1); }
  };
})();
