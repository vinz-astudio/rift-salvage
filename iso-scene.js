var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Isometric diner view. Sprite sources, cell order and export sizes: docs/art/style-card.md.
(function (global) {
  'use strict';
  const W = 768, A = 50, B = 25, CX = 384;            // view width, half tile
  let H = 1152, CY = 680;                             // view height follows the screen shape, floor centre with it
  let COLS, ROWS, TX, TY, DOOR, WALK, DG;             // floor size, its top corner, door row, pavement lane, door geometry
  function doorGeom(cols, rows, front) {
    const side = front?.doorSide === 'L' ? 'L' : 'R';
    const half = (front?.style === 2 || front?.style === 4) ? 0.95 : 0.65;
    const edgeLen = side === 'R' ? rows : cols;
    const margin = Math.min(half + 0.05, edgeLen / 2 - 0.1);
    const pos = margin + Math.max(0, Math.min(1, front?.door ?? 0.5)) * Math.max(0.2, edgeLen - 2 * margin);
    const walk = 0.95;
    const mid = side === 'R' ? [cols, pos] : [pos, rows];
    const a = side === 'R' ? [cols, pos - half] : [pos - half, rows];
    const b = side === 'R' ? [cols, pos + half] : [pos + half, rows];
    const inTile = side === 'R'
      ? [cols - 1, Math.min(rows - 1, Math.max(0, Math.floor(pos)))]
      : [Math.min(cols - 1, Math.max(0, Math.floor(pos))), rows - 1];
    // Just inside the opening, in line with its middle: people step through here, not past the frame.
    const inPt = side === 'R' ? { x: cols - .5, y: pos } : { x: pos, y: rows - .5 };
    const outPt = side === 'R' ? { x: cols + walk, y: pos } : { x: pos, y: rows + walk };
    const exitPt = side === 'R' ? { x: cols + walk + 2, y: pos } : { x: pos, y: rows + walk + 2 };
    return { side, pos, half, mid, a, b, inTile, inPt, outPt, exitPt };
  }
  function setSize(cols, rows, front) {
    COLS = cols; ROWS = rows;
    TX = CX - (cols - rows) * A / 2; TY = CY - (cols + rows) * B / 2;
    WALK = .95;
    DG = doorGeom(cols, rows, front);
    DOOR = DG.pos;
  }
  setSize(8, 6);
  const SCALE = 1.5;                                  // canvas pixels per scene unit, for sharp phone screens
  const CELL = 200, SIZE = .68, ITEM = 160, ITEM_PX = 240;
  const {footprint, covers, floorCells} = global.RIFT_DATA;
  function floorCenter(n) {
    const [w,h] = footprint(n);
    return px(n.x+w/2,n.y+h/2);
  }
  const FURN = Object.fromEntries(global.RIFT_DATA.FURNITURE.map((f, i) => [f.id, i])), BOWL = 18;
  // Rugs lie under everything (RIFT_DATA.isRug). Those of rugs.webp have a flat texture there: cell `rug` of the first two rows.
  const isRug = global.RIFT_DATA.isRug;
  const RUG_ART = Object.fromEntries(global.RIFT_DATA.FURNITURE.filter(f => f.rug != null).map(f => [f.id, f.rug]));
  const FURN_BACK = { f_barrel_stove: 0, f_potted_moss: 4, f_water_fountain: 7 };
  const PAIRS = Object.fromEntries([...global.RIFT_DATA.FURNITURE, ...(global.RIFT_DATA.OUTDOOR_ITEMS || [])].filter(f => f.pair != null).map(f => [f.id, f.pair]));
  const TABLES = new Set(global.RIFT_DATA.FURNITURE.filter(f => f.cat === 'table').map(f => f.id));
  const OUTDOOR_ART = { f_counter: [0, 1], o_menu: [2, 3], o_sign: [4, 5], o_lantern: [6, 7], o_planter: [8, 9], o_arrow: [10, 11], o_holo: [12, 13] };
  // Native facing rotation matching COUNTER_BACK[(rot+2)%4]:
  // 0 = down-right (+x), 1 = down-left (+y), 2 = up-left (-x, back on down-right), 3 = up-right (-y, back on down-left)
  // A visible right panel faces +x on a front sprite or -x on a rear sprite.
  const FRONT_NATIVE = { f_water_fountain: 1 };
  const BACK_NATIVE = { o_menu: 3, o_planter: 3, o_arrow: 3, o_lantern: 3, f_fan: 3, f_water_fountain: 2 };      // the back picture as it is shows rot 3, not rot 2
  const FIXTURES_3D = new Set(['w_lamp', 'w_lantern', 'w_puffer']);
  // The puffer (fun week prize) has volume and a picture of its own for each wall, never mirrored: art/puffer-wall.webp, 2 cells of 400 x 400 (0 the left wall, 1 the right wall).
  // PUFFER_PX is its height in room pixels (the neon sign is bigger); it stands centred on its wall section and may reach a little over its neighbours.
  const PUFFER_PX = 72;
  const drawPuffer = (g, right, x, y) => g.drawImage(images.pufferWall, right ? 400 : 0, 0, 400, 400, x - PUFFER_PX / 2, y - PUFFER_PX / 2, PUFFER_PX, PUFFER_PX);
  const ASYM_LEFT = { f_counter: 0, f_rust_cat: 1, o_clock: 2, f_holo_menu: 3, o_menu: 4, o_sign: 5, f_coffee: 6, f_gas_range: 7, f_fridge_display: 8, f_aquarium: 9, f_neon_sign: 10, f_water_fountain: 11, f_barrel_stove: 12, o_postbox: 13,
    f_wok: 14, f_steamer: 15, f_fryer: 16, f_grill: 17, f_solar: 18, f_pulse: 19,
    f_specimen_jar: 20, f_incense_skull: 21, o_sludge_barrel: 22, o_toxic_sign: 23, o_purple_mist_sign: 24 };
  const ASYM_BACK = { f_counter: 0, f_gas_range: 1, f_holo_menu: 2, f_water_fountain: 3, f_coffee: 4, f_wok: 5, f_aquarium: 6, f_neon_sign: 7, o_arrow: 9,
    f_specimen_jar: 10, f_incense_skull: 11, o_sludge_barrel: 12, o_toxic_sign: 13, o_purple_mist_sign: 14 };
  const TOP = [40, 37, 36, 37];                       // table-top height above the tile centre: 34 to 41, so a seated guest shows the whole face (tools/lower-tables.py)
  const GLOW = { f_barrel_stove: '#ff9a3c', f_gas_range: '#ff9a3c', f_jukebox: '#ffc060', f_shroom_lamp: '#ff8a5c',
    f_potted_moss: '#5fe6d8', f_fridge_display: '#7ac8ff', f_reactor_oven: '#63e6f0', f_neon_sign: '#63e6f0',
    f_aquarium: '#7ac8ff', f_holo_menu: '#63e6d0', f_vending: '#ffd27a', f_arcade: '#63e6f0', f_heater: '#ff9a3c', f_kiln: '#ff9a3c', f_wok: '#ff9a3c', f_grill: '#ff7a3c', f_pulse: '#9a86ff', f_lampjar: '#ffc85a', f_starglobe: '#9a86ff', f_sakura: '#ff9ec0', f_dark_candles: '#b08cff', f_specimen_jar: '#6de88b', f_incense_skull: '#b08cff', f_abyss_altar: '#b08cff',
    f_dark_candles: '#b08cff', f_specimen_jar: '#6de88b', f_incense_skull: '#b08cff', f_abyss_altar: '#b08cff' };
  const CHEF = 0, GUESTS = [1, 2, 3, 14], DARK = 4, WALKERS = [16, 8, 6, 10, 17, 7, 9, 13, 12, 15, 5, 11];
  const HEM_IDS = new Set([0, 2, 4, 5, 6, 9, 10, 12, 14, 16, 17]);
  const personRigs = new Map();
  function getPersonRig(img, ox, oy, big, isHem) {
    if (!img?.complete || img.naturalWidth < big) return null;
    const key = (img.src || img.file || '') + '|' + ox + '|' + oy + '|' + big + '|' + (isHem ? 1 : 0);
    if (personRigs.has(key)) return personRigs.get(key);
    const half = big / 2;
    const srcCv = document.createElement('canvas'); srcCv.width = big; srcCv.height = big;
    const sg = srcCv.getContext('2d', { willReadFrequently: true });
    sg.drawImage(img, ox, oy, big, big, 0, 0, big, big);
    const src = sg.getImageData(0, 0, big, big).data;

    let yBottom = big - 5;
    for (let y = big - 1; y >= Math.floor(big * 0.5); y--) {
      let found = false;
      for (let x = 0; x < big; x++) if (src[(y * big + x) * 4 + 3] > 60) { found = true; break; }
      if (found) { yBottom = y; break; }
    }

    const gapRows = [];
    for (let y = yBottom - 1; y >= Math.max(0, yBottom - 65); y--) {
      const rx = [];
      for (let x = 0; x < big; x++) if (src[(y * big + x) * 4 + 3] > 60) rx.push(x);
      if (rx.length < 2) { if (gapRows.length) break; continue; }
      const valid = [];
      for (let i = 0; i < rx.length - 1; i++) {
        if (rx[i + 1] - rx[i] > 1 && rx[i] > rx[0] + 4 && rx[i + 1] < rx[rx.length - 1] - 4) {
          const mid = (rx[i] + rx[i + 1]) / 2;
          if (mid >= half - 18 && mid <= half + 14) valid.push(mid);
        }
      }
      if (valid.length) {
        const ref = gapRows.length ? gapRows[gapRows.length - 1][1] : half - 2;
        let best = valid[0];
        for (const m of valid) if (Math.abs(m - ref) < Math.abs(best - ref)) best = m;
        gapRows.push([y, best]);
      } else {
        if (gapRows.length >= 3) break;
        if (gapRows.length) gapRows.length = 0;
      }
    }
    const crotchY = gapRows.length ? gapRows[gapRows.length - 1][0] : yBottom - 26;
    const splitX = gapRows.length ? Math.round(gapRows.map(r => r[1]).sort((a, b) => a - b)[Math.floor(gapRows.length / 2)]) : half - 2;

    const mask = new Uint8Array(big * big); // 1 = legL, 2 = legR
    const rowRuns = new Map();
    for (let y = crotchY; y < big; y++) {
      const runs = [];
      let inRun = false, rStart = 0;
      for (let x = 0; x < big; x++) {
        const solid = src[(y * big + x) * 4 + 3] > 60;
        if (solid && !inRun) { inRun = true; rStart = x; }
        else if (!solid && inRun) { inRun = false; runs.push([rStart, x - 1]); }
      }
      if (inRun) runs.push([rStart, big - 1]);
      let lRun = null, rRun = null;
      for (const r of runs) {
        if (r[1] <= splitX + 2 && r[1] >= splitX - 26) lRun = r;
        if (!rRun && r[0] >= splitX - 2 && r[0] <= splitX + 26) rRun = r;
      }
      rowRuns.set(y, [lRun, rRun]);
      if (lRun) for (let x = Math.max(0, lRun[0] - 1); x <= Math.min(big - 1, lRun[1] + 1); x++) {
        if (src[(y * big + x) * 4 + 3] > 0) mask[y * big + x] = 1;
      }
      if (rRun) for (let x = Math.max(0, rRun[0] - 1); x <= Math.min(big - 1, rRun[1] + 1); x++) {
        if (src[(y * big + x) * 4 + 3] > 0 && mask[y * big + x] === 0) mask[y * big + x] = 2;
      }
    }

    const medCenter = (y0, y1, idx, fallback) => {
      const vals = [];
      for (let y = y0; y <= y1; y++) {
        const r = rowRuns.get(y)?.[idx];
        if (r) vals.push((r[0] + r[1]) / 2);
      }
      if (!vals.length) return fallback;
      vals.sort((a, b) => a - b);
      return Math.round(vals[Math.floor(vals.length / 2)]);
    };
    const footLX = medCenter(Math.max(crotchY, yBottom - 6), yBottom, 0, splitX - 10);
    const footRX = medCenter(Math.max(crotchY, yBottom - 6), yBottom, 1, splitX + 10);
    const hipLX = medCenter(crotchY, Math.min(yBottom, crotchY + 5), 0, footLX);
    const hipRX = medCenter(crotchY, Math.min(yBottom, crotchY + 5), 1, footRX);
    const hipY = Math.max(Math.round(big * 0.55), crotchY - 4);

    function buildLeg(sideId, hipX, footX) {
      const LW = 96, LH = 104, offX = hipX - 48, offY = hipY - 32;
      const cv = document.createElement('canvas'); cv.width = LW; cv.height = LH;
      const lg = cv.getContext('2d');
      const out = lg.createImageData(LW, LH), od = out.data;
      let topY = -1, xMin = big, xMax = -1;
      for (let y = crotchY; y < big; y++) {
        let count = 0, rMin = big, rMax = -1;
        for (let x = 0; x < big; x++) {
          if (mask[y * big + x] !== sideId) continue;
          const si = (y * big + x) * 4, lx = x - offX, ly = y - offY;
          if (lx >= 0 && lx < LW && ly >= 0 && ly < LH) {
            const di = (ly * LW + lx) * 4;
            od[di] = src[si]; od[di + 1] = src[si + 1]; od[di + 2] = src[si + 2]; od[di + 3] = src[si + 3];
          }
          if (src[si + 3] > 80) { count++; if (x < rMin) rMin = x; if (x > rMax) rMax = x; }
        }
        if (topY < 0 && count >= 4) { topY = y; xMin = rMin; xMax = rMax; }
      }
      if (topY >= 0 && xMax > xMin + 2) {
        const capH = 15, cx = (xMin + xMax) / 2, half0 = (xMax - xMin) / 2;
        for (let dy = 1; dy <= capH; dy++) {
          const y = topY - dy, ly = y - offY;
          if (ly < 0 || ly >= LH) continue;
          const frac = dy / capH, hw = Math.max(1.5, half0 * Math.sqrt(Math.max(0, 1 - frac * frac * 0.88)));
          const lx0 = Math.round(cx - hw), lx1 = Math.round(cx + hw), edgeFade = dy >= capH - 1 ? 0.55 : 1;
          for (let x = lx0; x <= lx1; x++) {
            const lx = x - offX;
            if (lx < 0 || lx >= LW) continue;
            const u = (x - (cx - hw)) / Math.max(1, lx1 - lx0);
            const sampleX = Math.round(xMin + u * (xMax - xMin));
            const si = (topY * big + sampleX) * 4, di = (ly * LW + lx) * 4;
            if (src[si + 3] > 60) {
              od[di] = src[si]; od[di + 1] = src[si + 1]; od[di + 2] = src[si + 2];
              od[di + 3] = Math.round(src[si + 3] * edgeFade);
            }
          }
        }
      }
      lg.putImageData(out, 0, 0);
      return { cv, pivX: 48, pivY: 32, footPivX: 48 + (footX - hipX), footPivY: 32 + (yBottom - hipY) };
    }

    const legL = buildLeg(1, hipLX, footLX), legR = buildLeg(2, hipRX, footRX);
    const bodyCv = document.createElement('canvas'); bodyCv.width = big; bodyCv.height = big;
    const bg = bodyCv.getContext('2d');
    const bodyImg = bg.createImageData(big, big);
    bodyImg.data.set(src);
    const bd = bodyImg.data;
    for (let y = crotchY; y < big; y++) {
      for (let x = 0; x < big; x++) {
        if (!mask[y * big + x]) continue;
        const i = (y * big + x) * 4;
        if (isHem) { if (y >= crotchY + 1) bd[i + 3] = 0; }
        else {
          if (y >= crotchY + 2) bd[i + 3] = 0;
          else if (y === crotchY + 1) bd[i + 3] = Math.round(bd[i + 3] * 0.12);
          else if (y === crotchY) bd[i + 3] = Math.round(bd[i + 3] * 0.42);
        }
      }
    }
    bg.putImageData(bodyImg, 0, 0);
    const hipMidX = Math.round((hipLX + hipRX) / 2);
    const maxSwing = Math.max(0.18, Math.min(0.32, 0.14 + (yBottom - crotchY) * 0.0042));
    const rig = { legL, legR, body: { cv: bodyCv, pivX: hipMidX, pivY: hipY }, hipLX, hipRX, hipY, hipMidX, footLX, footRX, yBottom, maxSwing };
    personRigs.set(key, rig);
    return rig;
  }
  const VISIT_WAIT = 75;
  // lift.webp: the figures of people.png in the same order with both hands together above the head, feet on y = 236. HANDS: middle and top of the palms, from the foot point (tools/build-art.py prints them).
  const LIFT_CELL = 240, HANDS = [[-6,-152],[-1,-173],[-2,-164],[-2,-152],[-2,-167],[-1,-175],[0,-124],[0,-177],[-4,-180],[-4,-175],[-4,-166],[-5,-150],[-4,-163],[-4,-176],[-1,-127],[-6,-176],[-2,-170],[-2,-177],[-2,-176],[-4,-141],[-3,-169],[-1,-178],[-2,-161],[-2,-169],[2,-172],[-4,-180],[2,-182],[0,-173],[-4,-176],[-4,-184],[-3,-179],[0,-181]];
  const SIT = [1, 2, 3, 4, 14];                       // column order of sit.png; act.png has the chef first
  const SIT_LOOKS = [7, 8, 9, 11, 13, 15];            // column order of sit-looks.webp: the looks a player can choose (D.BOSS_LOOKS)
  const SIT_WALKERS = [5, 17, 6, 10, 12, 16];                       // column order of sit-walkers.webp: people of the street who can sit; rows as in sit-looks.webp
  // Seen from behind, the far foot is behind the stool: a picture of its own (sit-feet.webp, one column each, made by tools/split-feet.py). Order: far foot, stool, person.
  const FEET = [1, 2, 3, 4, 7, 8, 9, 11, 13, 15, 5, 17, 6, 10, 12, 16];
  const STOOL_BACK = [5, 2.5];                        // the stool stands under the hips, this far behind the middle of the person, along the grid
  // A table's stool side by rotation, and how the guest on it is drawn: [dx, dy, back view, mirrored].
  const SEATS = [[0, -1, false, true], [-1, 0, false, false], [0, 1, true, false], [1, 0, true, true]];

  const px = (gx, gy) => ({ x: TX + (gx - gy) * A, y: TY + (gx + gy) * B });
  function isOutdoorTile(gx, gy, front) {
    const dg = doorGeom(COLS, ROWS, front);
    if (gx === COLS && gy >= 0 && gy < ROWS) {
      return !(dg.side === 'R' && Math.abs(gy + 0.5 - dg.pos) < dg.half + 0.15);
    }
    if (gy === ROWS && gx >= 0 && gx <= COLS) {
      return !(dg.side === 'L' && Math.abs(gx + 0.5 - dg.pos) < dg.half + 0.15);
    }
    return false;
  }
  function doorHitAt(x, y, front) {
    const dp = px(...doorGeom(COLS, ROWS, front).mid);
    return (Math.abs(x - dp.x) < 56 && y > dp.y - 200 && y < dp.y + 24) ? ['D'] : null;
  }
  function projectToDoorTrack(x, y, front) {
    const u = (x - TX) / A, v = (y - TY) / B;
    const gx = (v + u) / 2, gy = (v - u) / 2;
    const distR = Math.abs(gx - COLS) + Math.max(0, -gy) + Math.max(0, gy - ROWS);
    const distL = Math.abs(gy - ROWS) + Math.max(0, -gx) + Math.max(0, gx - COLS);
    const side = distR <= distL ? 'R' : 'L';
    const half = (front?.style === 2 || front?.style === 4) ? 0.95 : 0.65;
    const edgeLen = side === 'R' ? ROWS : COLS;
    const margin = Math.min(half + 0.05, edgeLen / 2 - 0.1);
    const rawPos = side === 'R' ? gy : gx;
    const span = Math.max(0.2, edgeLen - 2 * margin);
    const t = Math.max(0, Math.min(1, (rawPos - margin) / span));
    return { side, door: Math.round(t * 20) / 20 };
  }
  function outdoorTileAt(x, y, front) {
    const u = (x - TX) / A, v = (y - TY) / B;
    const gx = Math.floor((v + u) / 2), gy = Math.floor((v - u) / 2);
    return isOutdoorTile(gx, gy, front) ? ['O', gx, gy] : null;
  }
  function tileAt(x, y) {
    const u = (x - TX) / A, v = (y - TY) / B;
    const gx = Math.floor((v + u) / 2), gy = Math.floor((v - u) / 2);
    return gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS ? [gx, gy] : null;
  }

  // Wall section under a point, counted from the back corner.
  function wallAt(x, y) {
    const side = x >= TX ? 'R' : 'L', at = Math.abs(x - TX) / A, up = TY + at * B - y;
    return at < (side === 'R' ? COLS : ROWS) && up > 0 && up < 191 ? [side, Math.floor(at)] : null;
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

  // Plain salvage wall cut from the painted scene: [x from, x to, tiles]. Rows of walls.jpg: 0 left, 1 right, 2 left relit, 3 right relit.
  const SALVAGE = { L: { 2: [[3, 0, 240], [3, 240, 480]], 1: [0, 0, 100] }, R: { 2: [[1, 0, 240], [1, 240, 480]], 1: [2, 0, 100] } };
  const WALL_LIST = global.RIFT_DATA.WALL_ITEMS;
  const ART = Object.fromEntries(WALL_LIST.map((f, i) => [f.id, { i, wide: f.wide }]));
  const LAMPS = { w_window: ['#ffdf90', 60, .2], w_lamp: ['#ffb454', 52, .3], w_lantern: ['#ffa83c', 52, .3], w_neon: ['#6fe9e4', 70, .2] };

  // Entrances (tools/build-doors.py): cell of the sheet, and the middle between both feet in it; two pixels to a unit.
  // near, far: inner sides of the posts. top: where the line above the opening would meet the left edge; it rises by half.
  // lights: [x, y, reach, colour, strength], in the cell.
  const GATE = { w: 376, h: 580, x: 188, y: 495 }, DOOR_RED = '#c9604a', WARM = '#ffa03e', DOORS = [
    { near: 138, far: 238, top: 310, lights: [[68, 345, 63, WARM, .68]] },
    { near: 135, far: 235, top: 365, lights: [[110, 355, 52, WARM, .6], [286, 272, 52, WARM, .6]] },
    { near: 140, far: 238, top: 360, lights: [[118, 268, 50, WARM, .6], [283, 187, 50, WARM, .6], [200, 228, 70, '#ffd26b', .4]] },
    { near: 142, far: 243, top: 330, lights: [[326, 238, 58, WARM, .62], [195, 205, 85, '#42ffea', .56]] },
    { near: 130, far: 248, top: 345, lights: [[42, 335, 63, WARM, .66], [338, 198, 63, WARM, .66], [206, 225, 60, '#8fe6ff', .5]] }];
  const images = {}, files = {};
  // A picture that does not arrive is asked for again, a little later each time: the diner starts as soon as the last one is there.
  const load = (id, file) => new Promise(resolve => {
    const img = images[id] = new Image(); let tries = 0; files[id] = file;
    img.onload = resolve; img.onerror = () => { console.warn('Missing artwork: ' + file); setTimeout(() => { img.src = './art/' + file; }, Math.min(15000, 1000 * 2 ** tries++)); }; img.src = './art/' + file;
  });
  const ready = Promise.all([load('plate', 'plate.jpg'), load('icons', 'icons.png'), load('walls', 'walls.jpg'), load('wallart', 'wallart.png'), load('pufferWall', 'puffer-wall.webp'), load('travelers', 'travelers.webp'), load('sitWalkers', 'sit-walkers.webp'), load('sitFeet', 'sit-feet.webp'), load('doors', 'doors.webp'), load('people', 'people.png'), load('sit', 'sit.png'), load('act', 'act.png'), load('sitLooks', 'sit-looks.webp'), load('lift', 'lift.webp'), load('furn', 'furn.png'), load('furnBack', 'furn-back.webp'), load('trophiesLeft', 'trophies-left.webp'), load('asymLeft', 'asym-left.webp'), load('asymBack', 'asym-back.webp'), load('details', 'details.webp'), load('outdoor', 'outdoor.png'), load('pack', 'pack.webp'), load('rugs', 'rugs.webp')]);
  // After an update the pictures loaded at the start can still be the old ones: the new worker fetches its own only now.
  // Each is asked for again and takes the old one's place when it has arrived.
  function refreshArt() {
    const turn = Date.now();
    for (const [id, file] of Object.entries(files)) { const img = new Image(); img.onload = () => { images[id] = img; }; img.src = './art/' + file + '#' + turn; }
  }
  function drawCoverArt(canvas) {
    let active = true;
    load('cover', 'cover.jpg').then(() => {
      if (!active) return;
      canvas.width = images.cover.naturalWidth; canvas.height = images.cover.naturalHeight;
      canvas.getContext('2d').drawImage(images.cover, 0, 0);
    });
    return () => { active = false; };
  }

  function createRestaurantRenderer(canvas, getState, on) {
    const c = canvas.getContext('2d');
    canvas.width = W * SCALE;
    const reduced = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let stopped = false, paused = false, raf = 0, previous = -1, t = 0, serial = 0, pressed = null, layoutKey = '', doorKey = '';
    const actors = new Map(), queueActors = new Map(), floorActors = new Map(), checkoutActors = new Map(), staffActors = new Map(), leaving = [], crowd = [], view = [0, W];
    // The first frames after launch place everyone at the end of their route: the diner is already at work.
    let warm = true, traderActor = null, visitorActor = null;      // the visitor of a cruise quest (quests.js)
    // The diner also works on while nobody looks (other screens, building, a locked phone, a visit elsewhere).
    // After such a gap everyone is placed anew where they are due, and guests who left meanwhile are gone.
    const GAP_MS = 3000;
    let peopleAt = 0, shownDiner = null;
    const eaten = new Map();      // what was last served at each table, for the empty dish left there
    function catchUp(diner) {
      const now = Date.now();
      if (peopleAt && (now - peopleAt > GAP_MS || diner !== shownDiner)) {
        hush();
        for (const map of [actors, queueActors, floorActors, checkoutActors, staffActors]) map.clear();
        eaten.clear(); leaving.length = 0; traderActor = visitorActor = null; returning = false; chef.goal = ''; warm = true;
      }
      peopleAt = now; shownDiner = diner;
    }
    const settle = a => { if (warm && a.path?.length) { const end = a.path.at(-1); a.x = end.x; a.y = end.y; a.path = []; } };
    let returning = false;
    const chef = { id: CHEF, x: 1.5, y: 1.5, path: [], back: false, flip: false, goal: '' };

    // Camera: zoom in on a small diner, and let the player drag one that is larger than the view.
    // Two fingers (or the mouse wheel) change the zoom between MOST and `least` while building, or `fit` otherwise. `fit` is the zoom of the diner at work.
    // The zoom only changes what is seen, never what the people do.
    const MOST = 2.6;
    let fit = 1, least = 1, pinch = null, held = null, told = false, building = false, shownFor = '';
    const touches = new Map();                           // the fingers on the picture
    let zoom = 1, drag = null, layer = null, glows = [], sizeKey = '', wallKey = '';
    // Zoomed in, the ground is painted again once the fingers rest, as sharp as the pixel budget allows. 8M pixels (a 2830 square) stay well
    // below the canvas area iOS allows (16.7M) with the picture and the plain layer also held; the plain layer comes back at the whole diner.
    const SHARP_PIXELS = 8e6, SHARP_WAIT = 250;
    let sharp = null, calm = 0, ground = null;
    const pan = { x: 0, y: 0 }, limit = { x0: 0, x1: 0, y0: 0, y1: 0 }, edge = { left: 0, right: 0 };
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const toWorld = (x, y) => [(x - CX - pan.x) / zoom + CX, (y - CY - pan.y) / zoom + CY];
    function locate(e) {
      const r = canvas.getBoundingClientRect();
      const [x, y] = toWorld((e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height);
      const st = getState();
      if (st.editMode && (st.draft?.kind === 'door' || st.aim === 'outdoor')) {
        const dHit = doorHitAt(x, y, st.front);
        if (dHit) return dHit;
      }
      return tileAt(x, y) || outdoorTileAt(x, y, st.front) || wallAt(x, y) || (st.editMode ? doorHitAt(x, y, st.front) : null);
    }
    const onView = (x, y) => { const r = canvas.getBoundingClientRect(); return [(x - r.left) * W / r.width, (y - r.top) * H / r.height]; };
    const pointer = e => toWorld(...onView(e.clientX, e.clientY));
    // How far the picture may be dragged at a zoom, so that the whole diner can be reached and nothing beyond it.
    function reach(z) {
      const left = (TX - ROWS * A - 60 - CX) * z + CX, right = (TX + COLS * A + 60 - CX) * z + CX;
      const top = (TY - 230 - CY) * z + CY, bottom = (TY + (COLS + ROWS + 10.2) * B - CY) * z + CY;
      return { x0: Math.min(0, W - right), x1: Math.max(0, -left), y0: Math.min(0, H - bottom), y1: Math.max(0, -top) };
    }
    // The part of the world that can come into view at a zoom.
    function sight(z) {
      const q = reach(z);
      return { x0: (-CX - q.x1) / z + CX, x1: (W - CX - q.x0) / z + CX, y0: (-CY - q.y1) / z + CY, y1: (H - CY - q.y0) / z + CY };
    }
    function panTo(x, y) { pan.x = clamp(x, limit.x0, limit.x1); pan.y = clamp(y, limit.y0, limit.y1); }
    // Zoom with one point of the world kept under one point of the view.
    function zoomTo(z, [vx, vy], [wx, wy]) {
      zoom = clamp(z, getState().editMode ? least : fit, MOST);
      Object.assign(limit, reach(zoom));
      panTo(vx - CX - (wx - CX) * zoom, vy - CY - (wy - CY) * zoom);
      calm = Date.now() + SHARP_WAIT;
    }
    function dropSharp() { if (sharp) sharp.el.width = sharp.el.height = 0; sharp = null; calm = 0; }
    // The ground again at the zoom now, over the same part of the world as the plain layer.
    function sharpen() {
      if (!ground || zoom <= fit * 1.1) return;
      const k = Math.min(SCALE * zoom, Math.sqrt(SHARP_PIXELS / (layer.w * layer.h)));
      if (k < SCALE * fit * 1.15 || sharp && Math.abs(sharp.k / k - 1) < .05) return;
      dropSharp();
      const el = document.createElement('canvas'), g = el.getContext('2d');
      el.width = Math.ceil(layer.w * k); el.height = Math.ceil(layer.h * k);
      g.imageSmoothingQuality = 'high'; g.lineJoin = 'round';
      g.setTransform(k, 0, 0, k, -layer.x * k, -layer.y * k);
      paintWorld(g, ...ground);
      sharp = { el, k };
    }
    function spread() {
      const [a, b] = [...touches.values()], at = onView((a.x + b.x) / 2, (a.y + b.y) / 2);
      return { apart: Math.max(40, Math.hypot(a.x - b.x, a.y - b.y)), at };
    }
    // Once each time the player builds: the picture was clearly made larger or smaller.
    function tellZoom() { if (!told && getState().editMode && Math.abs(zoom / fit - 1) > .15) { told = true; on.zoomed?.(); } }
    // The second finger is down: whatever the first one was about to do is off.
    function startPinch() {
      clearTimeout(drag?.timer);
      if (drag?.hold) { air = held = null; on.putBack?.(drag.start); }
      pressed = drag = null;
      const { apart, at } = spread();
      pinch = { apart, zoom, point: toWorld(...at) };
    }
    // One finger of the two is gone: the other one goes on dragging the picture.
    function endPinch() {
      pinch = null; tellZoom();
      for (const [id, p] of touches) drag = { id, x: p.x, y: p.y, px: pan.x, py: pan.y, moved: true, hold: null, at: pointer({ clientX: p.x, clientY: p.y }), own: false };
    }
    function wheel(e) {
      e.preventDefault?.();
      if (drag || pinch || air) return;
      const at = onView(e.clientX, e.clientY), step = e.deltaY * (e.deltaMode ? 30 : 1) * (e.ctrlKey ? .01 : .0016);
      zoomTo(zoom * Math.exp(-clamp(step, -.4, .4)), at, toWorld(...at)); tellZoom();
    }
    // Building starts and ends at the zoom of the diner at work, and so does another diner.
    function backToFit() {
      pinch = null; touches.clear(); dropSharp();
      const k = fit / zoom;
      zoom = fit; Object.assign(limit, reach(zoom)); panTo(pan.x * k, pan.y * k);
    }
    // Zoomed in, a piece in the air that is held near an edge moves the picture on, so any place can be reached in one go.
    // An edge counts once the finger has been away from it, or has moved towards it: lifting a piece there moves nothing.
    const EDGE = 44;
    function slideAlong(dt) {
      if (!held || zoom <= fit * 1.02) return;
      const r = canvas.getBoundingClientRect(), push = (v, from, lo, hi, axis) => {
        const near = v < lo + EDGE ? -1 : v > hi - EDGE ? 1 : 0;
        if (!near) held.free[axis] = true;
        if (!near || !(held.free[axis] || (v - from) * near > 12)) return 0;
        return near * Math.min(1, (near < 0 ? lo + EDGE - v : v - hi + EDGE) / EDGE);
      };
      const x = push(held.x, held.x0, r.left, r.right, 'x'), y = push(held.y, held.y0, r.top, r.bottom, 'y');
      if (!x && !y) return;
      panTo(pan.x - x * 620 * dt, pan.y - y * 620 * dt);
      carryHeld();
    }
    function hold(x, y, dx, dy) {
      if (held) Object.assign(held, { x, y }); else held = { x, y, x0: x, y0: y, dx, dy, free: {} };
      carryHeld();
    }
    function carryHeld() {
      const [x, y] = pointer({ clientX: held.x, clientY: held.y });
      carryTo(x + held.dx, y + held.dy);
    }
    const lift = () => LIFT * fit / zoom;                // the same distance above the finger at every zoom
    // Middle of the piece in hand: on its tile, or on its wall section.
    const isFloorDraft = d => d && (d.kind === 'floor' || d.kind === 'post' || d.kind === 'outdoor');
    function draftPoint(d) {
      if (d?.kind === 'door') {
        const dp = px(...doorGeom(COLS, ROWS, getState().front).mid);
        return { x: dp.x, y: dp.y - 72 };
      }
      if (isFloorDraft(d)) return floorCenter(d);
      const p = d.side === 'R' ? px(d.slot + .5, 0) : px(0, d.slot + .5);
      return { x: p.x, y: p.y - 100 };
    }
    // While in the air the piece is drawn at `air`, a point in the picture, and the place below it lights up.
    let air = null;
    const LIFT = 34, HOLD_MS = 220;
    function carryTo(x, y) {
      const d = getState().draft;
      if (d?.kind === 'door') {
        air = null;
        on.drag(projectToDoorTrack(x, y, getState().front));
        return;
      }
      air = { x, y };
      // The hand tracks the centre. Hit-testing needs the minimum occupied tile.
      if (d?.kind === 'floor') {
        const [w,h] = footprint(d);
        x -= (w-h)*A/2;
        y -= (w+h-2)*B/2;
      }
      if (d?.both) {
        const hit = outdoorTileAt(x, y, getState().front);
        on.drag(hit ? [hit[1], hit[2]] : tileAt(x, y), hit ? 'outdoor' : 'floor');
      } else if (d?.kind === 'outdoor') {
        const hit = outdoorTileAt(x, y, getState().front);
        on.drag(hit ? [hit[1], hit[2]] : null);
      } else {
        on.drag(isFloorDraft(d) ? tileAt(x, y) : wallAt(x, y));
      }
    }
    function grab() {
      const d = getState().draft, p = draftPoint(d);
      const { front } = getState(); drag.start = d.kind === 'door' ? { side: front.doorSide, door: front.door } : null; drag.hold = true; drag.moved = true; pressed = null; held = null;
      hold(drag.cx, drag.cy, p.x - drag.from[0], p.y - drag.from[1] - lift());
    }
    function onPiece(d, [x, y]) {
      if (!d) return false;
      if (d.kind === 'door') return !!doorHitAt(x, y, getState().front);
      const p = draftPoint(d), floor = isFloorDraft(d);
      return Math.abs(x - p.x) < 52 && y > p.y - (floor ? 105 : 80) && y < p.y + (floor ? 28 : 80);
    }
    function down(e, beside) {
      const st = getState();
      if (e.isPrimary !== false) { touches.clear(); pinch = null; }
      // A second finger zooms, but not once a piece is well in the air.
      else if (touches.size !== 1 || (drag?.hold && Date.now() - drag.since > 260)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.isPrimary === false) { startPinch(); if (e.target === canvas) canvas.setPointerCapture?.(e.pointerId); return; }
      if (beside) return;
      drag = { id: e.pointerId, since: Date.now(), cx: e.clientX, cy: e.clientY, x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false, hold: null, from: pointer(e), at: pointer(e), own: false };
      pressed = st.editMode ? locate(e) : null;
      if (st.editMode) {
        drag.own = onPiece(st.draft, drag.at);            // the selected piece can also be dragged right away, by its whole body
        drag.timer = setTimeout(() => { if (drag && !drag.moved && (drag.own || on.lift(pressed))) grab(); }, HOLD_MS);
      }
      canvas.setPointerCapture?.(e.pointerId);
    }
    function move(e) {
      const finger = touches.get(e.pointerId);
      if (finger) { finger.x = e.clientX; finger.y = e.clientY; }
      if (pinch) {
        if (finger) { const { apart, at } = spread(); zoomTo(pinch.zoom * apart / pinch.apart, at, pinch.point); }
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, r = canvas.getBoundingClientRect();
      drag.at = pointer(e); drag.cx = e.clientX; drag.cy = e.clientY;
      if (drag.hold) { if (Math.hypot(dx, dy) >= 8) drag.dragged = true; hold(e.clientX, e.clientY); return; }
      if (!drag.moved && Math.hypot(dx, dy) < 8) return;
      clearTimeout(drag.timer);
      if (!drag.moved && drag.own) { grab(); drag.dragged = true; return; }
      drag.moved = true; pressed = null;
      panTo(drag.px + dx * W / r.width, drag.py + dy * H / r.height);
    }
    function up(e) {
      const known = touches.delete(e.pointerId);
      if (pinch) { if (known) endPinch(); return; }
      if (drag && e.pointerId !== drag.id) return;
      clearTimeout(drag?.timer);
      if (drag?.hold) {     // held and let go without going anywhere: it is selected, and stays where it was
        const { dragged, start } = drag; air = held = null; drag = null;
        if (dragged) on.drop(); else on.putBack?.(start);
        return;
      }
      const st = getState();
      if (!st.editMode && drag && !drag.moved) {      // the name tag or sign of a special guest asks for its card
        const [tx, ty] = pointer(e), tag = tags.find(q => tx > q[0] && tx < q[2] && ty > q[1] && ty < q[3]);
        if (tag) { global.BistroAudio?.cue?.('tap'); on.special?.(tag[4]); pressed = drag = null; return; }
      }
      if (!st.editMode && drag && !drag.moved && talkTo(...pointer(e), st) === 'bubble') { pressed = drag = null; return; }
      const tile = pressed && !drag?.moved && locate(e);
      if (tile && tile.join() === pressed.join()) {
        if (tile[0] === 'D') on.doorTap?.();
        else if (tile[0] === 'O') (on.outdoor || on.floor)(tile[1], tile[2]);
        else (typeof tile[0] === 'string' ? on.wall : on.floor)(...tile);
      } else if (st.editMode && drag && !drag.moved && !drag.own && !pressed) on.blank?.();      // a tap on nothing: nothing moves, the piece in hand is let go
      pressed = drag = null;
    }
    const cancel = e => { const known = touches.delete(e.pointerId); if (pinch) { if (known) endPinch(); return; } if (drag && e.pointerId !== drag.id) return; clearTimeout(drag?.timer); if (drag?.hold) { air = held = null; on.drag(null); on.drop(); } pressed = drag = null; };
    const listeners = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: cancel, wheel };
    for (const [name, fn] of Object.entries(listeners)) canvas.addEventListener(name, fn);

    // ---- Talking (talk.js) ----
    // `folk` is everybody in the last picture and what they are doing. A tap makes the frontmost one say something.
    let clock = 0;
    // A story waits for the player: each piece stays until it is tapped, also the last one. Any other line goes by itself.
    // Whoever tells it goes on with what they are due to do, and the bubble goes with them. Only out on the street do they stop.
    const folk = [], tags = [], pins = [], WAY = .9, STAND = 20;               // seconds a talker holds up the street; then the others step around
    const talking = a => !!a.talk && clock < a.talk.until;
    const telling = a => talking(a) && a.talk.until === Infinity;
    // The player turned to something else (another page, building, another diner): nobody is in the middle of anything.
    function hush() {
      for (const a of [chef, traderActor, visitorActor, ...crowd, ...leaving, ...[actors, queueActors, floorActors, checkoutActors, staffActors].flatMap(m => [...m.values()])]) if (a) {
        a.talk = null;
        if (a.voice) a.voice.story = null;
      }
    }
    // A guest who leaves in the middle of a story walks out first and stops on the pavement, clear of the door and the queue.
    function stopOutside(a, dg) {
      if (!a.aside) {
        const right = dg.side === 'R';
        if (!outside(a) || Math.abs(right ? a.y - dg.pos : a.x - dg.pos) < 1.5) return false;
        a.aside = right ? { x: a.x + .6, y: a.y } : { x: a.x, y: a.y + .6 };
        a.path.unshift(a.aside);
      }
      return a.path[0] !== a.aside || Math.abs(a.x - a.aside.x) + Math.abs(a.y - a.aside.y) < .01;
    }
    const meet = (a, role, more) => folk.push({ a, role, ...more });
    const seatRole = seat => ({ thinking: 'think', eating: seat.tasteResult === 'broken' ? 'bad' : seat.tasteResult === 'love' && Math.floor(seat.elapsed) % 2 ? 'love' : 'eat' })[seat.phase] || (seat.unhappy ? 'late' : 'cook');
    function talkTo(x, y, st) {
      const T = global.RIFT_TALK, wide = 34 * Math.max(1, 1 / zoom);
      if (!T) return;
      const sayTo = f => T.say({ id: f.a.id, role: f.role, quest: f.a.quest, dish: f.dish && String(f.dish).replace(_t('【UR】'), ''), price: f.price, emp: f.emp }, f.a.voice ||= {}, st);
      const speak = (a, line, wait = 0) => { a.talk = { ...line, from: clock + wait, until: line.more || line.end ? Infinity : clock + wait + line.seconds }; };
      // The bubble lies over everything: a tap on it goes on with the story, or closes it.
      const open = folk.filter(f => talking(f.a) && f.a.talk.box).reverse().find(({ a: { talk: { box: q } } }) => x > q[0] && x < q[2] && y > q[1] && y < q[3]);
      if (open) {
        if (open.a.talk.more) { speak(open.a, sayTo(open)); global.RIFT_GAME?.note('talk_next'); } else open.a.talk = null;
        global.BistroAudio?.cue?.('tap');
        return 'bubble';
      }
      // The big mark of somebody who waits for the player stands above their head: a tap on it is a tap on them.
      const onMark = a => pins.some(q => q[4] === a && x > q[0] && x < q[2] && y > q[1] && y < q[3]);
      const hit = folk.map(f => ({ f, p: px(f.a.x, f.a.y) })).filter(({ f, p }) => onMark(f.a) || Math.abs(x - p.x) < wide && y > p.y - 128 && y < p.y + 14)
        .sort((m, n) => telling(n.f.a) - telling(m.f.a) || (n.f.role === 'visitor') - (m.f.role === 'visitor') || n.f.a.x + n.f.a.y - m.f.a.x - m.f.a.y)[0]?.f;   // a passer does not cut in on a story
      if (!hit) return;
      const again = talking(hit.a);
      if (again && hit.a.talk.end) { hit.a.talk = null; global.BistroAudio?.cue?.('tap'); return 'bubble'; }   // the end of a story closes the same way
      global.RIFT_GAME?.note('talk');
      if (!again && hit.a.voice) hit.a.voice.story = null;   // the bubble is gone: a story starts over
      for (const f of folk) f.a.talk = null;
      const stranger = f => !['waiter', 'chef', 'boss', 'me', 'trader', 'visitor'].includes(f.role);
      const near = !again && stranger(hit) && folk.find(f => f !== hit && stranger(f) && Math.abs(f.a.x - hit.a.x) + Math.abs(f.a.y - hit.a.y) < 2.4);
      const two = near && T.chat();
      if (two) { speak(hit.a, two[0]); hit.a.talk.until += 1.5; speak(near.a, two[1], 1.4); }
      else speak(hit.a, sayTo(hit));
      global.BistroAudio?.cue?.('tap');
    }
    // The bubble keeps its size on the screen, whatever the zoom.
    function talkBubble(a) {
      const line = a.talk, size = clamp(400 / (canvas.clientWidth || 400), .7, 1.4), k = size / zoom, p = px(a.x, a.y), english = global.RIFT_I18N?.lang === 'en';
      if (!line.rows) {
        c.font = 'bold 25px sans-serif';
        // Rows end at a comma or full stop when one comes late enough in the row. A mark never begins a row.
        const parts = english ? line.text.split(/(?<= )/) : Array.from(line.text), rows = [''], mark = /[，。！？、；：”」）…]/, wide = text => c.measureText(text.trimEnd()).width;
        const whole = wide(line.text), most = whole > 400 ? Math.min(400, whole / Math.ceil(whole / 400) + 45) : 400;
        parts.forEach((part, i) => {
          const row = rows.at(-1), ends = !english && row && mark.test(row.at(-1)) && wide(row) > most * .62 && wide(parts.slice(i).join('')) > 60;
          if (!row || mark.test(part[0]) || (wide(row + part) <= most && !ends)) rows[rows.length - 1] += part;
          else rows.push(part);
        });
        line.rows = rows; line.half = Math.max(line.end ? 88 : line.more ? 62 : 30, ...rows.map(r => c.measureText(r.trimEnd()).width / 2)) + 18;
      }
      const h = line.rows.length * 33 + 20 + (line.more || line.end ? 36 : 0), [left, top] = toWorld(0, 54 * W / (canvas.clientWidth || W)), [right, bottom] = toWorld(W, H);
      const cx = clamp(p.x, left + (line.half + 8) * k, right - (line.half + 8) * k), head = p.y - 126 - (a.me ? SIGN_ROOM : 0), foot = Math.max(telling(a) ? Math.min(head, bottom - 10 * k) : head, top + h * k);   // a story never waits out of sight
      const grow = reduced ? 1 : Math.min(1, .6 + (clock - line.from) * 4);
      c.save();
      c.translate(p.x, foot); c.scale(k * grow, k * grow);
      const mid = (cx - p.x) / k;
      c.fillStyle = '#fff6e4'; c.strokeStyle = '#4a2c22'; c.lineWidth = 3; c.lineJoin = 'round';
      c.beginPath(); c.roundRect(mid - line.half, -h - 10, line.half * 2, h, 16); c.fill(); c.stroke();
      const tail = clamp(0, mid - line.half + 24, mid + line.half - 24);
      c.beginPath(); c.moveTo(tail - 9, -11.5); c.lineTo(tail, 2); c.lineTo(tail + 9, -11.5); c.fill(); c.stroke();
      c.fillStyle = '#4a2c22'; c.font = 'bold 25px sans-serif'; c.textAlign = 'center';
      line.rows.forEach((row, i) => c.fillText(row.trimEnd(), mid, -h + 25 + i * 33));
      if (line.more || line.end) {
        const key = line.more ? _t('下一步 ▸') : _t('关闭');
        c.font = 'bold 21px sans-serif';
        const wide = c.measureText(key).width + 24, to = mid + line.half - 10;
        c.fillStyle = '#c9604a'; c.beginPath(); c.roundRect(to - wide, -50, wide, 32, 12); c.fill();
        c.fillStyle = '#fff6e4'; c.fillText(key, to - wide / 2, -26.5);
        if (line.end) {
          c.font = 'italic bold 19px sans-serif'; c.textAlign = 'left'; c.fillStyle = '#9a6b4f';
          c.fillText(_t('— 完 —'), mid - line.half + 16, -27);
        }
      }
      line.box = [cx - line.half * k, foot - (h + 10) * k, cx + line.half * k, foot];
      c.restore();
    }

    // Road, walls and floor are painted once per floor size, on an exact tile grid.
    function resize(cols, rows, walls, front, floorStyle, building) {
      setSize(cols, rows, front);
      const was = zoom / fit;
      fit = Math.min(clamp(W / ((cols + rows) * A + 110), 1, 1.3), Math.max(.6, H / (230 + (cols + rows + 6) * B)));
      least = Math.min(fit, W / ((cols + rows) * A + 120));          // a wide diner can be seen from wall to wall
      zoom = clamp(fit * was, building ? least : fit, MOST);
      Object.assign(limit, reach(zoom)); panTo(pan.x, pan.y);
      dropSharp(); ground = [walls, front, floorStyle]; calm = Date.now();          // a zoomed picture is made sharp again
      const near = sight(fit), far = building ? sight(least) : near;
      edge.left = near.x0 - 60; edge.right = near.x1 + 60;
      const x0 = Math.min(near.x0, far.x0), x1 = Math.max(near.x1, far.x1), y0 = Math.min(near.y0, far.y0), y1 = Math.max(near.y1, far.y1);
      const el = document.createElement('canvas'), k = SCALE * fit;
      el.width = Math.ceil((x1 - x0) * k); el.height = Math.ceil((y1 - y0) * k);
      const g = el.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.lineJoin = 'round';
      g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      paintWorld(g, walls, front, floorStyle);
      layer = { el, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    function paintWorld(g, look, front, floorStyleId) {
      const INK = '#4a2c22', FAR = 40;
      const trace = pts => { g.beginPath(); pts.forEach(([x, y], i) => { const p = px(x, y); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); };
      const fill = (pts, color, line) => { trace(pts); g.closePath(); g.fillStyle = color; g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
      const stroke = (pts, color, width) => { trace(pts); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
      const arm = k => [[-FAR, ROWS + k], [COLS + k, ROWS + k], [COLS + k, -FAR]];
      const band = (a, b, color) => fill([...arm(a), ...arm(b).reverse()], color, 2);
      const noise = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

      band(0, 1.5, '#d9bd93'); band(1.5, 1.75, '#aaa49b'); band(1.75, 4.9, '#6f6a70'); band(4.9, 5.1, '#aaa49b');
      for (let i = -FAR + .5; i < COLS + 1.5; i += 1.5) stroke([[i, ROWS + .3], [i, ROWS + 1.5]], 'rgba(120,84,60,.45)', 1.5);
      for (let i = -FAR + .5; i < ROWS + 1.5; i += 1.5) stroke([[COLS + .3, i], [COLS + 1.5, i]], 'rgba(120,84,60,.45)', 1.5);
      for (let i = -FAR; i + .5 < COLS + 2.9; i++) stroke([[i, ROWS + 3.3], [i + .5, ROWS + 3.3]], '#f0e2bd', 5);
      for (let i = -FAR; i + .5 < ROWS + 2.9; i++) stroke([[COLS + 3.3, i], [COLS + 3.3, i + .5]], '#f0e2bd', 5);
      for (let i = -6; i < COLS + 3; i += 3) if (noise(i, 1) > .35) {
        const y = ROWS + 2.1 + noise(i, 2) * 2;
        stroke([0, 1, 2, 3].map(n => [i + n * .35, y + (noise(i, n + 3) - .5) * .5]), 'rgba(60,54,62,.7)', 2);
      }

      // Floor slab, then tiles.
      const fs = (global.RIFT_DATA?.FLOOR_STYLES || []).find(f => f.id === (floorStyleId || 'checker')) || { id: 'checker', a: '#eedcb8', b: '#e3cea6', line: 'rgba(130,96,58,.24)', border: '#a0784e' };
      const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
      const colA = hexRgb(fs.a), colB = hexRgb(fs.b);
      const deep = (a, b, color) => { const p = px(...a), q = px(...b); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.lineTo(q.x, q.y + 13); g.lineTo(p.x, p.y + 13); g.closePath(); g.fillStyle = color; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke(); };
      deep([0, ROWS], [COLS, ROWS], fs.border || '#8f5b45'); deep([COLS, ROWS], [COLS, 0], '#6e4535');
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const n = noise(x, y), plate = fs.id === 'checker' && n > .94, tone = (noise(y, x) - .5) * 9;
        const [r, gr, b] = plate ? [150, 156, 156] : (x + y) % 2 ? colB : colA;
        fill([[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], `rgb(${Math.round(clamp(r + tone, 0, 255))},${Math.round(clamp(gr + tone, 0, 255))},${Math.round(clamp(b + tone, 0, 255))})`);
        stroke([[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1], [x, y]], fs.line || 'rgba(94,78,70,.45)', fs.id === 'neon_dark' ? 1.3 : 1);
        if (plate || (fs.id === 'steel' && (x + y) % 2 === 0)) for (const [u, v] of [[.14, .14], [.86, .14], [.86, .86], [.14, .86]]) {
          const p = px(x + u, y + v); g.fillStyle = '#5c6062'; g.beginPath(); g.ellipse(p.x, p.y, 2.2, 1.4, 0, 0, Math.PI * 2); g.fill();
        }
        if (fs.id === 'wood') {
          stroke([[x + .05, y + .35], [x + .95, y + .35]], 'rgba(90,52,24,.22)', 1);
          stroke([[x + .05, y + .7], [x + .95, y + .7]], 'rgba(90,52,24,.22)', 1);
        }
        if (n > .3 && n < .37 && fs.id !== 'neon_dark') stroke([0, 1, 2, 3, 4].map(i => [x + .1 + i * .2, y + .5 + (noise(x + i, y + 9) - .5) * .45]), 'rgba(104,84,74,.45)', 1.3);
      }
      for (const [d, alpha] of [[.5, .09], [.28, .1], [.12, .12]])
        fill([[0, 0], [COLS, 0], [COLS, d], [d, d], [d, ROWS], [0, ROWS]], `rgba(70,40,40,${alpha})`);
      stroke([[0, ROWS], [COLS, ROWS], [COLS, 0]], INK, 2.5);

      // Doormat outside the door.
      const dg = doorGeom(COLS, ROWS, front);
      const doorHalf = (front?.style === 2 || front?.style === 4) ? .8 : .5;
      const matColor = (front?.color && /^#[0-9a-f]{3,8}$/i.test(front.color)) ? front.color : '#c9604a';
      for (const [e, color] of [[0, matColor], [.1, '#efb35c'], [.18, matColor]]) {
        const pts = dg.side === 'R'
          ? [[COLS + .42 + e, dg.pos - doorHalf + e], [COLS + 1.12 - e, dg.pos - doorHalf + e], [COLS + 1.12 - e, dg.pos + doorHalf - e], [COLS + .42 + e, dg.pos + doorHalf - e]]
          : [[dg.pos - doorHalf + e, ROWS + .42 + e], [dg.pos + doorHalf - e, ROWS + .42 + e], [dg.pos + doorHalf - e, ROWS + 1.12 - e], [dg.pos - doorHalf + e, ROWS + 1.12 - e]];
        fill(pts, color, e ? 0 : 2);
      }

      // Walls are painted flat, 100 x 382 per tile, and sheared into place.
      const HIGH = 191, SRC = 382, D = global.RIFT_DATA;
      const base = D.WALL_BASES.find(x => x.id === look.base), paint = D.WALL_COLORS.find(x => x.id === look.color).color;
      const m = g.getTransform();
      glows = [];
      const rect = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
      const shade = (hex, by) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map(k => Math.round(clamp((n >> k & 255) + by, 0, 255))).join()})`; };
      function material(side, wide) {
        const color = look.paper === 'none' && paint || base.color;
        if (base.id === 'salvage') {
          for (let at = 0, n = 0; at < wide; n++) {
            const two = wide - at > 1 && n % 3 < 2, [row, from, to] = two ? SALVAGE[side][2][n % 3] : SALVAGE[side][1], w = (two ? 2 : 1) * 100;
            const x = side === 'R' ? at * 100 : wide * 100 - at * 100 - w;
            g.drawImage(images.walls, from, row * SRC, to - from, SRC, x, 0, w + 1, SRC);
            at += two ? 2 : 1;
          }
          if (look.paper === 'none' && paint) { g.globalAlpha = .38; rect(0, 22, wide * 100, SRC, paint); g.globalAlpha = 1; }
          return;
        }
        rect(0, 0, wide * 100, SRC, shade(color, 0));
        const line = 'rgba(74,44,34,.28)';
        if (base.id === 'wood') for (let x = 0; x < wide * 100; x += 50) {
          rect(x, 0, 50, SRC, shade(color, (noise(x, 5) - .5) * 26)); rect(x, 0, 3, SRC, 'rgba(74,44,34,.45)');
          const y = 60 + noise(x, 8) * 240; rect(x + 14, y, 3, 46, line); rect(x + 30, y + 30, 3, 60, line);
        }
        if (base.id === 'brick') for (let y = 22, k = 0; y < SRC; y += 30, k++) for (let x = k % 2 ? -30 : 0; x < wide * 100; x += 60) {
          const from = Math.max(0, x), to = Math.min(wide * 100, x + 60);
          rect(from, y, to - from, 30, 'rgba(240,222,190,.75)');
          rect(from + (x < 0 ? 0 : 2), y + 2, to - from - 4, 26, shade(color, (noise(x + 3, y) - .5) * 34));
        }
        if (base.id === 'tile') for (let y = 22; y < SRC; y += 50) for (let x = 0; x < wide * 100; x += 50) {
          rect(x, y, 50, 50, 'rgba(120,130,125,.55)'); rect(x + 2, y + 2, 46, 46, shade(color, (noise(x, y) - .5) * 12)); rect(x + 7, y + 7, 16, 4, 'rgba(255,255,255,.55)');
        }
        if (base.id === 'plaster') for (let k = 0; k < wide * 3; k++) {
          const x = noise(k, 3) * (wide * 100 - 40), y = 60 + noise(k, 4) * 290; rect(x, y, 14 + noise(k, 6) * 26, 4, 'rgba(120,90,60,.16)'); rect(x + 8, y + 8, 12, 3, 'rgba(120,90,60,.13)');
        }
      }
      function paper(wide) {
        const HEM = 250, X = wide * 100, color = paint || { stripe: '#e9cf9f', dot: '#e8b9a0', diamond: '#a9c7ae', star: '#4a5a86' }[look.paper];
        rect(0, 22, X, HEM - 22, shade(color, 0));
        const mark = 'rgba(255,248,226,.5)';
        if (look.paper === 'stripe') for (let x = 0; x < X; x += 40) { rect(x, 22, 18, HEM - 22, mark); rect(x + 26, 22, 3, HEM - 22, mark); }
        g.fillStyle = mark;
        for (let y = 46, k = 0; y < HEM - 12; y += 34, k++) for (let x = k % 2 ? 34 : 17; x < X; x += 34) {
          if (look.paper === 'dot') { g.beginPath(); g.ellipse(x, y, 7, 7, 0, 0, Math.PI * 2); g.fill(); }
          if (look.paper === 'diamond') { g.beginPath(); g.moveTo(x, y - 15); g.lineTo(x + 13, y); g.lineTo(x, y + 15); g.lineTo(x - 13, y); g.closePath(); g.fill(); }
          if (look.paper === 'star' && noise(x, y) > .45) {
            const q = 4 + noise(y, x) * 7; g.beginPath(); g.moveTo(x, y - q); g.lineTo(x + q * .28, y - q * .28); g.lineTo(x + q, y); g.lineTo(x + q * .28, y + q * .28); g.lineTo(x, y + q); g.lineTo(x - q * .28, y + q * .28); g.lineTo(x - q, y); g.lineTo(x - q * .28, y - q * .28); g.closePath(); g.fill();
          }
        }
        rect(0, HEM - 4, X, 13, '#8a5440'); rect(0, HEM - 4, X, 4, '#c98a62');
      }
      const wallFixtures = [];
      for (const [side, wide] of [['L', ROWS], ['R', COLS]]) {
        const right = side === 'R', p = right ? px(0, 0) : px(0, wide), s = A / 100;
        g.setTransform(m); g.transform(s, (right ? 1 : -1) * B / 100, 0, HIGH / SRC, p.x, p.y - HIGH);
        material(side, wide);
        if (look.paper !== 'none') paper(wide);
        if (base.id !== 'salvage') { rect(0, 0, wide * 100, 22, '#d9c9ab'); rect(0, 20, wide * 100, 3, INK); rect(0, SRC - 14, wide * 100, 14, 'rgba(74,44,34,.25)'); }
        if (!right && base.id !== 'salvage') rect(0, 0, wide * 100, SRC, 'rgba(60,34,50,.13)');
        for (const { id, side: on, slot } of look.items) {
          const art = ART[id];
          if (on !== side || !art || slot + art.wide > wide) continue;
          const x = (right ? slot + art.wide / 2 : wide - slot - art.wide / 2) * 100, size = art.wide > 1 ? 190 : 104;
          if (FIXTURES_3D.has(id)) {
            g.fillStyle = 'rgba(42,24,28,.22)';
            g.beginPath(); g.ellipse(x + (right ? -8 : 8), 182, size * .32, size * .22, 0, 0, Math.PI * 2); g.fill();
            wallFixtures.push({ id, art, right, at: slot + art.wide / 2, wide: art.wide });
          } else {
            g.drawImage(images.wallart, art.i % 4 * 200, Math.floor(art.i / 4) * 200, 200, 200, x - size / 2, 172 - size / 2, size, size);
          }
          if (LAMPS[id]) { const at = slot + art.wide / 2, q = right ? px(at, 0) : px(0, at); glows.push({ x: q.x, y: q.y - 105, color: LAMPS[id][0], r: LAMPS[id][1], a: LAMPS[id][2], right, window: id === 'w_window', neon: id === 'w_neon' }); }
        }
      }
      g.setTransform(m);
      for (const wf of wallFixtures) {
        const q = wf.right ? px(wf.at, 0) : px(0, wf.at);
        const sz = wf.wide > 1 ? 86 : 56;
        const offX = wf.id === 'w_lamp' ? (wf.right ? -6 : 6) : 0;
        if (wf.id === 'w_puffer') { drawPuffer(g, wf.right, q.x, q.y - 104); continue; }
        g.save();
        g.translate(q.x + offX, q.y - 104);
        if ((wf.id === 'w_lamp' || wf.id === 'w_lantern') && wf.right) g.scale(-1, 1);
        g.drawImage(images.wallart, wf.art.i % 4 * 200, Math.floor(wf.art.i / 4) * 200, 200, 200, -sz / 2, -sz / 2, sz, sz);
        g.restore();
      }
      const cap = (p, side) => { g.beginPath(); g.moveTo(p.x, p.y + 13); g.lineTo(p.x, p.y - HIGH); g.lineTo(p.x + side * 8, p.y - HIGH + 4); g.lineTo(p.x + side * 8, p.y + 13); g.closePath(); g.fillStyle = '#b3a692'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke(); };
      cap(px(0, ROWS), -1); cap(px(COLS, 0), 1);
      const a = px(0, ROWS), b = px(0, 0), d = px(COLS, 0);
      g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a.x, a.y - HIGH); g.lineTo(b.x, b.y - HIGH); g.lineTo(d.x, d.y - HIGH); g.stroke();
      g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x, b.y - HIGH); g.stroke();
      stroke([[0, ROWS], [0, 0], [COLS, 0]], INK, 2);
    }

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
    // A real hour is one day. Interpolate between the centres of the four 15-minute phases.
    function daylight(hour) {
      const phase = ((hour % 4) + 4) % 4, i=Math.floor(phase);
      const k=phase-i, u=k*k*(3-2*k);
      const mix=(a,b,d,e)=>{const keys=[a,b,d,e];return keys[i]*(1-u)+keys[(i+1)%4]*u;};
      return {dawn:mix(1,0,0,0),day:mix(0,1,0,0),dusk:mix(0,0,1,0),night:mix(0,0,0,1),
        lamps:mix(.38,0,.78,1),phase};
    }
    function paintSky(light,ox,oy,grow) {
      const {dawn,day,dusk,night}=light;
      c.save(); c.translate(ox,oy); c.scale(grow,grow);
      // Horizon, overhead sky and sand have different exposure.
      const sky=c.createLinearGradient(0,0,0,490);
      const color=(a,b,d,e)=>'rgb('+a.map((v,i)=>Math.round(v*dawn+b[i]*day+d[i]*dusk+e[i]*night)).join(',')+')';
      sky.addColorStop(0,color([133,129,187],[126,198,242],[102,63,144],[12,18,58]));
      sky.addColorStop(.38,color([255,179,158],[255,255,250],[245,107,87],[36,51,105]));
      sky.addColorStop(.7,color([255,219,173],[255,245,231],[255,175,77],[99,86,145]));
      sky.addColorStop(1,color([231,184,163],[255,244,226],[182,102,124],[50,65,118]));
      c.fillStyle=sky; c.globalCompositeOperation='multiply'; c.fillRect(0,0,768,1152);
      c.globalCompositeOperation='screen';
      c.globalAlpha=.45*day+.14*dawn;
      c.fillStyle='#91dfff'; c.fillRect(0,0,768,1152);
      const sunX=145+day*160+dusk*330, sunY=196-day*132;
      const disc=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
      halo(sunX,sunY,162,'#ffac53',.82*(1-night));
      c.globalAlpha=.87*(1-night);
      disc(sunX,sunY,27,'#fff3ae');
      halo(174,90,88,'#99dfff',night*.45);
      c.globalAlpha=night;
      disc(174,90,21,'#d6f6ff');
      c.globalAlpha=night*.45;
      for(const [x,y,r] of [[166,81,4],[181,97,6],[169,102,2]])disc(x,y,r,'#91a9ce');
      for(let n=1;n<=62;n++){
        const x=(n*197)%764,y=(n*n*29)%175;
        c.globalAlpha=(night+.16*dusk)*(.65+.3*Math.sin(t*1.6+n*5));
        c.fillStyle='#d9faff';c.fillRect(x,y,2,2);
        if(n%9===0){c.fillRect(x-3,y,8,1);c.fillRect(x,y-3,1,8);}
      }
      c.globalAlpha=light.lamps;
      for(const [x,y] of [[664,266],[690,273]]){
        halo(x,y,25,'#ffb84a',.66*light.lamps);disc(x,y,5,'#ffec93');
      }
      c.restore();
    }

    // Cache a half-resolution exposure map in world coordinates. Light removes shade
    // locally, so people and furniture crossing a light pool retain their painted detail.
    let shadeMap=null, shadeKey='';
    function shadeScene(light,lights,edit) {
      const key=[light.phase.toFixed(3),edit,layer.x,layer.y,layer.w,layer.h,
        ...lights.map(l=>[l.x,l.y,l.r,l.col].join(','))].join('|');
      if(shadeKey!==key){
        shadeKey=key;
        shadeMap ||= document.createElement('canvas');
        shadeMap.width=Math.ceil(layer.w*.65); shadeMap.height=Math.ceil(layer.h*.65);
        const m=shadeMap.getContext('2d');
        const {dawn,dusk,night}=light;
        m.setTransform(.65,0,0,.65,-layer.x*.65,-layer.y*.65);
        // Fade in behind the roof, leaving the sky visible.
        const fade=m.createLinearGradient(0,TY-235,0,TY+65);
        const strength=.20*dawn+.36*dusk+.67*night;
        const tint=[Math.round(116*dusk+73*dawn+12*night),Math.round(40*(1-night)+20*night),Math.round(71-6*night)];
        fade.addColorStop(0,'rgba('+tint+',0)');
        fade.addColorStop(.63,'rgba('+tint+','+strength*.9+')');
        fade.addColorStop(1,'rgba('+tint+','+strength+')');
        m.fillStyle=fade;m.fillRect(layer.x,layer.y,layer.w,layer.h);
        m.globalCompositeOperation='destination-out';
        for(const l of lights){
          const r=l.r;
          const g=m.createRadialGradient(l.x,l.y,0,l.x,l.y,r);
          g.addColorStop(0,'rgba(0,0,0,.97)');g.addColorStop(.36,'rgba(0,0,0,.66)');g.addColorStop(1,'rgba(0,0,0,0)');
          m.fillStyle=g;m.fillRect(l.x-r,l.y-r,r*2,r*2);
        }
        m.globalCompositeOperation='source-over';
      }
      c.save(); c.globalAlpha=edit ? .46 : 1;
      c.drawImage(shadeMap,layer.x,layer.y,layer.w,layer.h);
      c.restore();
      for(const l of lights){
        if(l.col)halo(l.x,l.y,l.r*.7,l.col,light.lamps*(l.power||.24));
      }
    }
    function streetLamp(p,side,power){
      const x=p.x,y=p.y,b=x+side*22;
      shadow(x,y,13);
      c.save();
      c.lineJoin='round';
      for(const [color,width] of [['#322439',9],['#856352',4]]){
        c.beginPath();c.moveTo(x,y);c.lineTo(x,y-112);c.lineTo(b,y-123);c.lineTo(b,y-115);
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
      }
      c.fillStyle='#392938'; c.fillRect(x-7,y-18,14,18);
      c.fillStyle='#ca8051'; c.fillRect(x-6,y-16,12,4);
      board([[b-10,y-108],[b+10,y-108],[b+7,y-89],[b-7,y-89]],power>.35?'#ffcc62':'#c39e74');
      board([[b-15,y-107],[b-6,y-116],[b+6,y-116],[b+15,y-107]],'#ae5541');
      c.fillStyle='#432c34';c.fillRect(b-10,y-91,20,5);
      c.globalAlpha=power;
      c.fillStyle='#fff9c6';c.fillRect(b-5,y-105,10,14);
      c.restore();
    }
    function localLighting(light,front,layout,objects){
      const power=light.lamps, lights=[];
      const add=(x,y,r,col,power)=>lights.push({x,y,r,col,power});
      const pool=(x,y,r,col,amount)=>{
        c.save();c.translate(x,y);c.scale(1,.48);
        halo(0,0,r,col,amount);c.restore();
      };
      // Warm pools stay on the ground, below the moving sprites.
      const mid=px(COLS/2,ROWS/2);
      add(mid.x,mid.y-40,Math.max(175,(COLS+ROWS)*22),'#ffbf72',.13);
      for(const g of glows){
        add(g.x,g.y,g.r*1.65,g.color,.46);
        const x=g.x+(g.right?-32:32);
        pool(x,g.y+126,99,g.color,.54*power);
        if(g.window){
          c.save();c.globalCompositeOperation='screen';
          c.globalAlpha=.14+.28*power;c.fillStyle='#ffcd78';
          const dir=g.right?-1:1;
          for(const offset of [-16,4]){
            const u=g.x+dir*offset,v=g.y+116-offset*.5;
            c.beginPath();c.moveTo(u,v);c.lineTo(u+dir*16,v-8);
            c.lineTo(u+dir*74,v+21);c.lineTo(u+dir*58,v+29);c.fill();
          }
          c.restore();
        }
      }
      for(const n of layout){
        if(!GLOW[n.id]||n.uid==='draft')continue;
        const p=floorCenter(n),col=GLOW[n.id];
        add(p.x,p.y-40,90,col,.3);
        pool(p.x,p.y,78,col,.46*power);
      }
      const dg = doorGeom(COLS, ROWS, front);
      const at = px(...dg.mid);
      for (const [x, y, r, color, a] of (DOORS[front?.style] || DOORS[0]).lights)
        add(at.x + (x - GATE.x) / 2 * (dg.side === 'L' ? -1 : 1), at.y + (y - GATE.y) / 2, r, color, a);
      const porch = dg.side === 'R' ? px(COLS + .85, dg.pos) : px(dg.pos, ROWS + .85);
      add(porch.x,porch.y,119,'#ffad48',.33);
      pool(porch.x,porch.y,118,'#ffb555',power*.65);
      const outDefs = global.RIFT_DATA.OUTDOOR_ITEMS || [];
      const furnDefs = global.RIFT_DATA.FURNITURE || [];
      for (const node of (front?.items || [])) {
        if (!node || node.uid === 'draft') continue;
        const od = outDefs.find(x => x.id === node.id);
        const glowCol = od?.glow || (furnDefs.some(x => x.id === node.id && x.outdoor) ? GLOW[node.id] : null);
        if (!glowCol) continue;
        const op = px(node.x + .5, node.y + .5);
        add(op.x, op.y - 38, 72, glowCol, .45);
        pool(op.x, op.y, 64, glowCol, .4 * power);
      }
      for(const [gx,gy,side] of [[COLS+1.45,-.45,1],[-.45,ROWS+1.45,-1],[COLS+1.45,ROWS+1.45,-1]]){
        const p=px(gx,gy), x=p.x+side*22;
        objects.push({z:gx+gy,draw:()=>streetLamp(p,side,power)});
        add(x,p.y-99,78,'#ffb038',.74);
        add(x,p.y,130,'#ffa546',.27);
        pool(x,p.y,117,'#ffb355',power*.72);
        c.save();c.globalCompositeOperation='screen';
        const cone=c.createLinearGradient(0,p.y-91,0,p.y);
        cone.addColorStop(0,'rgba(255,192,80,.36)');cone.addColorStop(1,'rgba(255,180,68,.02)');
        c.fillStyle=cone;c.globalAlpha=power;c.beginPath();
        c.moveTo(x-6,p.y-91);c.lineTo(x+6,p.y-91);c.lineTo(x+61,p.y);c.lineTo(x-61,p.y);c.fill();c.restore();
      }
      return lights;
    }
    function drawCounter(x, y, rot = 0) {
      shadow(x, y + 6, 40);
      const r = ((rot || 0) % 4 + 4) % 4;
      const backView = r >= 2;
      c.save(); c.translate(x, y + 6);
      if (r % 2 === 1) c.scale(-1, 1);
      c.lineWidth = 2.5; c.lineJoin = 'round'; c.strokeStyle = '#4a2c22';
      // Isometric counter body (front brass trim on r=0,1; staff recess & cash drawer on r=2,3)
      c.fillStyle = backView ? '#69412e' : '#8b573c';
      c.beginPath(); c.moveTo(-42, -16); c.lineTo(0, 6); c.lineTo(42, -16); c.lineTo(42, -46); c.lineTo(0, -24); c.lineTo(-42, -46); c.closePath();
      c.fill(); c.stroke();
      if (backView) {
        c.fillStyle = '#4a2c22';
        c.beginPath(); c.moveTo(4, -22); c.lineTo(36, -38); c.lineTo(36, -18); c.lineTo(4, -2); c.closePath(); c.fill();
        c.fillStyle = '#d49929';
        c.beginPath(); c.roundRect(15, -24, 10, 4, 2); c.fill();
      } else {
        c.strokeStyle = '#d49929'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(4, -21); c.lineTo(38, -38); c.stroke();
        c.strokeStyle = '#4a2c22'; c.lineWidth = 2.5;
      }
      // Counter top
      c.fillStyle = '#d9a066';
      c.beginPath(); c.moveTo(0, -68); c.lineTo(44, -46); c.lineTo(0, -24); c.lineTo(-44, -46); c.closePath();
      c.fill(); c.stroke();
      // Cash register: screen faces boss side (backView shows green POS screen; frontView shows metallic back)
      c.fillStyle = '#5c6b73';
      c.beginPath(); c.roundRect(-12, -62, 24, 16, 4); c.fill(); c.stroke();
      c.fillStyle = backView ? '#84e8b4' : '#3a464d';
      c.fillRect(-7, -58, 14, 6);
      c.restore();
    }
    function drawDirtyPlates(x, y) {
      c.save(); c.lineWidth = 2; c.strokeStyle = '#4a2c22';
      for (const [dx, dy, r] of [[-7, 2, 10], [8, 0, 9], [1, -4, 8]]) {
        c.fillStyle = '#d6cdb8';
        c.beginPath(); c.ellipse(x + dx, y + dy, r, r * .55, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      }
      c.fillStyle = '#8bc34a';
      c.beginPath(); c.arc(x + Math.sin(t * 6) * 10, y - 14 + Math.cos(t * 5) * 4, 2.5, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // The cloth of the storage box, rubbed in circles over the table top.
    const clearOf = a => a.back ? (a.flip ? -8 : 8) : 0;   // somebody seen from behind stands in front of the table
    function drawWiping(x, aside, y) {
      const { sheet, places } = global.RIFT_DATA.PACK, [cx, cy, w, h] = places.cloth, u = images.pack.naturalWidth / sheet[0], a = t * 7;
      drawDirtyPlates(x, y - 5);
      c.save();
      c.translate(x + aside + Math.cos(a) * 15, y + 1 + Math.sin(a) * 6);
      c.rotate(Math.cos(a) * .12);
      c.drawImage(images.pack, cx * u, cy * u, w * u, h * u, -21, -13, 42, 21);
      c.restore();
    }
    // Over a waiter who calls guests in: how many more come.
    // Keep the world anchor, cancel only the camera magnification of the overlay.
    const labelScale = () => fit / zoom;
    // Clamp in view space, then invert the scale around the actor before drawing.
    function bubbleCenter(x, half) {
      const k = labelScale(), margin = (half + 6) * k;
      return x + (clamp(x, view[0] + margin, view[1] - margin) - x) / k;
    }
    function atLabel(x, y, draw) {
      const k = labelScale();
      if (k === 1) return draw();
      c.save();
      c.translate(x, y); c.scale(k, k); c.translate(-x, -y);
      try { draw(); } finally { c.restore(); }
    }
    function drawLure(x, y, share) {
      const text = _t`招客 +${Math.round(share * 100)}%`;
      c.font = 'bold 17px sans-serif'; c.textAlign = 'center';
      const w = c.measureText(text).width + 16;
      x = bubbleCenter(x, w / 2);
      c.fillStyle = '#4a2c22'; c.beginPath(); c.roundRect(x - w / 2, y - 19, w, 25, 9); c.fill();
      c.fillStyle = '#ffdb8a'; c.fillText(text, x, y);
    }
    // A special guest: a name tag under the feet and a small sign beside the head. A tap on either asks for the card (on.special).
    function specialTag(rec, x, y) {
      if (!rec?.special || rec.mate) return;
      c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3;
      const name = String(rec.custName || ''), w = Math.ceil(c.measureText(name).width) + 22, top = y + 6;
      const k = labelScale();
      atLabel(x, top, () => {
        c.fillStyle = '#ffe2a8'; c.strokeStyle = '#4a2c22';
        c.beginPath(); c.roundRect(x - w / 2, top, w, 30, 10); c.fill(); c.stroke();
        c.fillStyle = '#4a2c22'; c.fillText(name, x, top + 22);
      });
      atLabel(x + 38, y - 104, () => {
        c.strokeStyle = '#4a2c22';
        c.fillStyle = '#fff6e4';
        c.beginPath(); c.arc(x + 38, y - 104, 17, 0, Math.PI * 2); c.fill(); c.stroke();
        c.font = '20px sans-serif'; c.fillStyle = '#4a2c22'; c.fillText(rec.sign || '❔', x + 38, y - 97);
      });
      tags.push([x - w*k/2, top, x + w*k/2, top + 30*k, rec.uid],
        [x + 38 - 18*k, y - 104 - 18*k, x + 38 + 18*k, y - 104 + 18*k, rec.uid]);
    }
    function drawMiniPatience(x, y, left, max, rising = false) {
      const pct = Math.max(0, Math.min(1, left / Math.max(1, max)));
      c.fillStyle = '#4a2c22'; c.beginPath(); c.roundRect(x - 24, y, 48, 10, 5); c.fill();
      c.fillStyle = pct <= .34 ? '#ff7a6b' : '#63d9c8';
      c.beginPath(); c.roundRect(x - 22, y + 2, 44 * pct, 6, 3); c.fill();
      if (rising) {      // patience comes back: a green arrow that climbs beside the bar
        const ay = y + 5 - (t * 1.2 % 1) * 7;
        c.fillStyle = '#7dea8c'; c.strokeStyle = '#4a2c22'; c.lineWidth = 3; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(x + 34, ay - 7); c.lineTo(x + 41, ay + 3); c.lineTo(x + 27, ay + 3); c.closePath(); c.stroke(); c.fill();
      }
    }
    // Measure the contact patch, not the centre of the whole illustration.
    // Source pixels are sampled once per atlas cell, including refreshed artwork.
    const bases = new Map();
    function artBase(id, img, cols, idx) {
      const key = img.src + '#' + idx;
      if (bases.has(key)) return bases.get(key);
      const N = ITEM_PX;
      let base = {cx:N/2,cy:204,rx:38,ry:38,reach:76};
      try {
        const cv = document.createElement('canvas');
        cv.width = cv.height = N;
        const g = cv.getContext('2d', {willReadFrequently:true});
        g.drawImage(img, idx%cols*N, Math.floor(idx/cols)*N, N,N,0,0,N,N);
        const rgba = g.getImageData(0,0,N,N).data;
        const bottom = new Int16Array(N).fill(-1);
        let lo=N, hi=-1, yMax=-1, top=N;
        for (let x=0;x<N;x++) for (let y=0;y<N;y++) {
          if (rgba[(y*N+x)*4+3] <= 140) continue;
          bottom[x]=y;
          lo=Math.min(lo,x); hi=Math.max(hi,x);
          top=Math.min(top,y); yMax=Math.max(yMax,y);
        }
        if (hi>=lo) {
          const rug = isRug(id);
          // Ignore projecting signboards, leaves and tabletops when finding the feet.
          const band = rug ? N : (['f_neon_sign','f_holo_menu','o_arrow','o_lantern','o_clock','o_postbox','f_shroom_lamp','f_potted_moss','f_cactus','f_fan','f_lampjar','f_tyre','f_manhole','f_sakura'].includes(id) ? 0.125 : 0.34)*(yMax-top);
          let left=N, right=-1;
          for (let x=lo;x<=hi;x++) if (bottom[x]>=yMax-band) {
            left=Math.min(left,x); right=x;
          }
          const cx=(left+right+1)/2, width=right-left+1;
          // The two supporting lines have slopes +/- 1/2. Their offsets
          // give the front corner. A rectangular base has depth width/2.
          let a=0,b=0;
          // The floating card of the hologram is not a foot: only the stand is measured.
          const [from,to] = id==='f_holo_menu' ? [left,right] : [lo,hi];
          for (let x=from;x<=to;x++) if (bottom[x]>=0) {
            a=Math.max(a,bottom[x]+1+(x+1-cx)/2);
            b=Math.max(b,bottom[x]+1+(cx-x)/2);
          }
          const round = ['f_barrel_stove','f_water_fountain','f_neon_sign','f_shroom_lamp','f_potted_moss','f_cactus','o_clock','o_lantern','f_fan','f_lampjar','f_tireflower','f_spool','f_tyre','f_manhole'].includes(id);
          const cy=rug ? (top+yMax+1)/2 : round ? yMax+1-width*.21 : (a+b)/2-width/4;
          let rx=a-cy, ry=b-cy;
          if (rug) {
            for (let y=top;y<=yMax;y++) for (let x=lo;x<=hi;x++) if (rgba[(y*N+x)*4+3]>140) {
              rx=Math.max(rx,cy-y+(cx-x)/2);
              ry=Math.max(ry,cy-y+(x+1-cx)/2);
            }
          }
          base={cx,cy,rx,ry,reach:Math.max(cx-lo,hi+1-cx)};
        }
      } catch { /* Locked-down canvases use a conservative centred fallback. */ }
      if (img.complete && img.naturalWidth) bases.set(key,base);
      return base;
    }
    // How large a picture may be drawn so that its feet stay on its cells.
    function artScale(id,rot,[img,cols,idx,mirror]) {
      const [w,h]=footprint({id,rot}), b=artBase(id,img,cols,idx);
      const rx=mirror?b.ry:b.rx, ry=mirror?b.rx:b.ry;
      const maxSize = id==='f_sakura' ? 232 : w*h===4 ? 260 : w*h===2 ? 188 : id.startsWith('o_') ? 104 : id==='f_holo_menu' ? 108 : ITEM;
      // A hologram is light and the last cherry tree is a legend: both may hang over the neighbouring cells.
      const reach = id==='f_holo_menu' || id==='f_sakura' ? Infinity : (A*(w+h)/2-2)/b.reach;
      return Math.min(maxSize/ITEM_PX,(B*w-1.5)/rx,(B*h-1.5)/ry,reach);
    }
    // One size for all four directions, so a piece never grows or shrinks when it is turned.
    // Rare pieces that are quietly alive: above a pivot on its own trunk the crown leans a hair and brightens, and a few
    // of its painted petals come down. All numbers are pixels of the picture's cell. petal: cell, x, y, width, height of a
    // petal drawn there. Nothing moves for people who ask for reduced motion.
    const LIVE = { f_sakura: { pivot: 140, sway: .014, glow: .09, floor: 228, petal: [74, 52, 114, 15, 13], from: [[62, 78], [178, 70], [104, 100], [150, 92]] } };
    function living(l, img, sx, sy, seed) {
      const N = ITEM_PX, P = l.pivot, crown = () => c.drawImage(img, sx, sy, N, P + 1, 0, 0, N, P + 1);
      c.drawImage(img, sx, sy + P, N, N - P, 0, P, N, N - P);
      c.save();
      c.translate(0, P); c.transform(1, 0, l.sway * Math.sin(t * 1.1 + seed), 1, 0, 0); c.translate(0, -P);
      crown();
      c.globalCompositeOperation = 'lighter'; c.globalAlpha *= l.glow * (.5 + .5 * Math.sin(t * 1.6 + seed));
      crown();
      c.restore();
      const [cell, px, py, w, h] = l.petal;
      l.from.forEach(([x, y], i) => {
        // Each falls for the first two thirds of its own seven seconds, then waits, so only a few are ever in the air.
        const u = ((t / 7 + i * .29 + seed) % 1) * 1.5;
        if (u >= 1) return;
        c.save();
        c.globalAlpha *= Math.min(1, u * 6, (1 - u) * 4);
        c.translate(x + Math.sin(u * 8 + i) * 12 + (i % 2 ? 22 : -22) * u, y + (l.floor - y) * u);
        c.rotate(Math.sin(u * 6 + i * 2) * 1.2);
        c.drawImage(img, cell % 4 * N + px, Math.floor(cell / 4) * N + py, w, h, -w / 2, -h / 2, w, h);
        c.restore();
      });
    }
    function grounded(id,rot,x,y,alpha) {
      const [img,cols,idx,mirror]=picture(id,rot), b=artBase(id,img,cols,idx);
      const rx=mirror?b.ry:b.rx, ry=mirror?b.rx:b.ry;
      const k=Math.min(...[0,1,2,3].map(r=>artScale(id,r,picture(id,r))));
      c.save();
      c.globalAlpha=alpha;
      if (!isRug(id)) {
        // An ellipse in floor coordinates stays inside both supporting lines.
        c.save();
        c.translate(x,y);
        c.transform(1,.5,-1,.5,0,0);
        c.fillStyle='rgba(62,34,38,.26)';
        c.beginPath(); c.ellipse(0,0,rx*k,ry*k,0,0,Math.PI*2); c.fill(); c.restore();
      }
      if (mirror) { c.translate(x,0); c.scale(-1,1); x=0; }
      if (LIVE[id] && !reduced) {
        c.translate(x-b.cx*k,y-b.cy*k); c.scale(k,k);
        living(LIVE[id],img,idx%cols*ITEM_PX,Math.floor(idx/cols)*ITEM_PX,(x+y*3)*.0137%1);
      } else c.drawImage(img,idx%cols*ITEM_PX,Math.floor(idx/cols)*ITEM_PX,ITEM_PX,ITEM_PX,
        x-b.cx*k,y-b.cy*k,ITEM_PX*k,ITEM_PX*k);
      c.restore();
    }
    function item(index,x,y) {
      c.drawImage(images.furn,index%5*ITEM_PX,Math.floor(index/5)*ITEM_PX,ITEM_PX,ITEM_PX,x-ITEM/2,y-ITEM+2,ITEM,ITEM);
    }
    // Food as it was cooked and plated (plating.js), standing where the plain bowl would. The bowl is for a picture that is not ready.
    const PLATE = 82;
    function food(plate, x, y, empty) {
      // Zoomed in, the small picture would be stretched to a blur: one as fine as the closest view is painted instead.
      const mini = S => plate && global.Plating?.mini(plate.dish, plate.methods, S, empty);
      const pic = (zoom > fit * 1.15 && mini(Math.round(PLATE * SCALE * MOST / Math.min(2, global.devicePixelRatio || 1)))) || mini(PLATE);
      if (pic) c.drawImage(pic, x - PLATE / 2, y - PLATE * .93, PLATE, PLATE); else item(BOWL, x, y);
    }
    function picture(id,rot) {
      const r=((rot||0)%4+4)%4, back=r>=2;
      const native = back ? (id==='f_counter'?3:BACK_NATIVE[id]??2) : FRONT_NATIVE[id]??0;
      if (id==='f_trophy_shelf' && r===1) return [images.trophiesLeft,1,0,false];
      if (id==='o_arrow' && r===1) return [images.asymBack,4,8,false];
      if (ASYM_LEFT[id]!=null && r===1) return [images.asymLeft,4,ASYM_LEFT[id],false];
      if (back && ASYM_BACK[id]!=null && r!==native) return [images.asymBack,4,ASYM_BACK[id],false];
      if (PAIRS[id]!=null) return [images.details,4,PAIRS[id]+Number(back && !TABLES.has(id)),r!==native];
      if (OUTDOOR_ART[id]) return [images.outdoor,4,OUTDOOR_ART[id][Number(back)],r!==native];
      if (back && FURN_BACK[id]!=null) return [images.furnBack,4,FURN_BACK[id],r!==native];
      return [images.furn,5,FURN[id],r%2!==native%2];
    }
    // A rug of rugs.webp lies flat: its texture covers exactly its cells (columns along x, rows along y of the room),
    // turned by rot quarter turns. gx, gy: its smallest corner. No shadow.
    function drawRug(id,rot,gx,gy,alpha) {
      const k=RUG_ART[id], r=((rot||0)%4+4)%4, [w0,h0]=footprint({id,rot:0}), [w,h]=footprint({id,rot:r});
      c.save();
      c.globalAlpha=alpha;
      c.transform(A,B,-A,B,TX,TY);      // one unit = one floor cell
      c.translate(gx+w/2,gy+h/2);
      c.rotate(r*Math.PI/2);
      c.drawImage(images.rugs,k%5*ITEM_PX+1,Math.floor(k/5)*ITEM_PX+1,ITEM_PX-2,ITEM_PX-2,-w0/2,-h0/2,w0,h0);   // 1 px in, so no neighbour bleeds into the edge
      c.restore();
    }
    // x, y: the middle of the piece's cells on the picture.
    function drawFurn4(id,x,y,rot=0,alpha=1) {
      if (RUG_ART[id]!=null) {
        const [w,h]=footprint({id,rot}), u=(x-TX)/A, v=(y-TY)/B;
        return drawRug(id,rot,(u+v)/2-w/2,(v-u)/2-h/2,alpha);
      }
      grounded(id,((rot||0)%4+4)%4,x,y,alpha);
    }
    function puff(x, y, age, k) {
      c.globalAlpha = Math.sin(age * Math.PI) * .55; c.fillStyle = '#fff8ea';
      c.beginPath(); c.ellipse(x + Math.sin(age * 5 + k) * 7, y - age * 46, 5 + age * 9, 4 + age * 7, 0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    function stool(x, y) {
      shadow(x, y + 3, 20);
      c.strokeStyle = '#4a2c22'; c.lineCap = 'round';
      for (const [dx, dy] of [[-11, -2], [11, -2], [0, 5]]) {
        for (const [color, w] of [['#4a2c22', 7], ['#8b9296', 3.5]]) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x + dx * .7, y - 20); c.lineTo(x + dx, y + dy); c.stroke(); }
      }
      c.strokeStyle = '#4a2c22'; c.lineWidth = 2.5;
      for (const [up, color] of [[20, '#a8503f'], [25, '#d9705a']]) { c.beginPath(); c.ellipse(x, y - up, 18, 9, 0, 0, Math.PI * 2); c.fillStyle = color; c.fill(); c.stroke(); }
      c.lineCap = 'butt';
    }
    // Off-duty gestures share the same planted feet for kitchen and floor staff.
    function idlePose(person) {
      if (reduced) return { lean: 0, lift: 0 };
      const beat = t + person.id * 1.7;
      const glance = Math.max(0, Math.sin(beat * .93)) ** 5;
      return { lean: .035 * Math.sin(beat * 2) + .07 * glance, lift: 2 * Math.sin(beat * 2.7) - 5 * glance };
    }
    function drawPart(cv, pivX, pivY, x, y, rot = 0, sx = 1, sy = 1, skewX = 0) {
      c.save();
      c.translate(x, y);
      if (skewX) c.transform(1, 0, skewX, 1, 0, 0);
      if (rot) c.rotate(rot);
      if (sx !== 1 || sy !== 1) c.scale(sx, sy);
      c.drawImage(cv, -pivX, -pivY);
      c.restore();
    }
    // Eating: a bite, a short chew with small nods, and again. Everybody keeps their own pace. y: top of the picture above the floor.
    function sitting(a, act) {
      const bite = act && (t * .75 + a.id * .37) % 1 < .5, chew = act && !bite ? Math.abs(Math.sin(t * 11)) * 2.2 : 0;
      return { bite, y: -CELL - 3 + (reduced ? 0 : chew - Math.sin(t * 2.4 + a.id) * 1.2) };
    }
    function farFoot(a, act) {
      const col = FEET.indexOf(a.id), p = px(a.x, a.y), { bite, y } = sitting(a, act);
      if (col < 0) return;
      c.save(); c.translate(p.x, p.y + 4); c.scale(a.flip ? -SIZE : SIZE, SIZE);
      c.drawImage(images.sitFeet, col * CELL, bite ? CELL : 0, CELL, CELL, -100, y, CELL, CELL);
      c.restore();
    }
    function person(a, moving, seated = false, carry = false, act = false, idle = false, service = '') {
      const travelers = a.id === 16 || a.id === 17, guest = SIT.indexOf(a.id), look = SIT_LOOKS.indexOf(a.id), walker = SIT_WALKERS.indexOf(a.id);
      if (seated && guest < 0 && look < 0 && walker < 0) seated = act = false;   // no sitting picture: better the right person standing than somebody else
      const sheet = travelers ? images.travelers : images.people;
      const p = px(a.x, a.y), sx = travelers ? ((a.id - 16) * 2 + Number(!!a.back)) * CELL : a.id % 8 * CELL;
      const sy = travelers ? 0 : (Math.floor(a.id / 8) * 2 + (a.back ? 1 : 0)) * CELL;
      const phase = a.walk || 0;
      const bob = moving ? Math.abs(Math.cos(phase)) * 3.8 : Math.sin(t * 2.4 + a.id) * 1.2;
      if (service === 'clean') {          // one step up to the table, on the side the person faces
        p.x += a.flip ? -12 : 12; p.y += a.back ? -6 : 6;
      }
      if (!seated) shadow(p.x, p.y, moving ? 27 - bob * .6 : 27);
      c.save();
      c.translate(p.x, p.y + 4);
      c.scale(a.flip ? -SIZE : SIZE, SIZE);
      if (seated) {
        const { bite, y } = sitting(a, act);
        const [img, col, row] = look >= 0 ? [images.sitLooks, look, bite ? 2 : 0] : walker >= 0 ? [images.sitWalkers, walker, bite ? 2 : 0] : bite ? [images.act, guest + 1, 0] : [images.sit, guest, 0];
        c.drawImage(img, col * CELL, (row + (a.back ? 1 : 0)) * CELL, CELL, CELL, -100, y, CELL, CELL);
        c.restore();
        return;
      }
      if (act && a.id === CHEF) {
        const toss = Math.sin(t * 7);
        c.rotate(toss * .025);
        c.drawImage(images.act, 0, a.back ? CELL : 0, CELL, CELL, -100, -CELL - Math.max(0, toss) * 3, CELL, CELL);
        c.restore();
        return;
      }
      if (act) {
        const rig = getPersonRig(sheet, sx, sy, CELL, HEM_IDS.has(a.id));
        if (!rig) {
          c.drawImage(sheet, sx, sy, CELL, CELL, -100, -CELL - bob, CELL, CELL);
          if (service === 'greet') {
            c.font = '38px sans-serif'; c.fillStyle = '#fff';
            c.fillText('👋', 40 + Math.sin(t * 15) * 20, -86);
            c.restore(); return;
          }
          food(a.plate, 38, -50, true);
          c.restore(); return;
        }
        const toss = Math.sin(t * 10 + a.id), hop = Math.max(0, Math.abs(toss) - .25) * 4.5, crouch = Math.max(0, .25 - Math.abs(toss)) * .16;
        const legSX = 1 + crouch * .7, legSY = 1 - crouch, bodySX = 1 + crouch * .5, bodySY = 1 - crouch * .6;
        const sL = hop > 0 ? .08 * Math.sign(toss) : 0, sR = -sL, hipY = rig.hipY - CELL, hipMidX = rig.hipMidX - 100;
        drawPart(rig.legL.cv, rig.legL.pivX, rig.legL.pivY, rig.hipLX - 100, hipY - hop, sL, legSX, legSY);
        drawPart(rig.legR.cv, rig.legR.pivX, rig.legR.pivY, rig.hipRX - 100, hipY - hop, sR, legSX, legSY);
        c.save();
        c.translate(hipMidX, hipY - hop + crouch * 4);
        c.transform(1, 0, toss * .04, 1, 0, 0);
        c.rotate(toss * .09);
        c.scale(bodySX, bodySY);
        c.drawImage(rig.body.cv, -rig.body.pivX, -rig.body.pivY);
        if (service === 'greet') {
          c.font = '38px sans-serif'; c.fillStyle = '#fff';
          c.fillText('👋', 40 + Math.sin(t * 15) * 20 - hipMidX, -86 - hipY);
          c.restore(); c.restore(); return;
        }
        food(a.plate, 38 - hipMidX, -50 - hipY - hop * .4, true);
        c.fillStyle = '#ffb648';
        for (let k = 0; k < 2; k++) { c.beginPath(); c.arc(32 - hipMidX + Math.sin(t * 14 + k * 2) * 14, -84 - hipY - ((t * 40 + k * 14) % 24), 4, 0, Math.PI * 2); c.fill(); }
        c.restore();
        c.restore();
        return;
      }
      // Whoever brings a dish holds it up on both palms, as big as on the table and never mirrored (Vinz). The palms are together under the middle,
      // because that is the only place where every vessel, from a jar to a platter, has a bottom. It sways a little behind the steps.
      const lift = carry && !travelers && images.lift, big = lift ? LIFT_CELL : CELL, half = big / 2, at = sx / CELL + sy / CELL * 8;
      const pic = lift || sheet, ox = lift ? at % 8 * LIFT_CELL : sx, oy = lift ? Math.floor(at / 8) * LIFT_CELL : sy;
      const rig = getPersonRig(pic, ox, oy, big, HEM_IDS.has(a.id));
      const dish = (dx = 0, dy = 0) => {
        const [hx, hy] = lift ? HANDS[at] : [0, -176];
        c.save(); c.translate(hx - dx, hy - dy + 5); c.rotate(moving ? Math.sin(phase - .9) * .05 : 0); c.scale(a.flip ? -1 / SIZE : 1 / SIZE, 1 / SIZE);
        food(a.plate, 0, 0); c.restore();
      };
      if (!rig) {
        const cut = big - 4 - 25;
        for (const side of [0, 1]) c.drawImage(pic, ox + side * half, oy + cut, half, big - cut, -half + side * half, -29, half, big - cut);
        c.drawImage(pic, ox, oy, big, cut + 3, -half, -big - bob, big, cut + 3);
        if (carry) dish(0, bob);
        c.restore();
        return;
      }
      const hipY = rig.hipY - big, hipMidX = rig.hipMidX - half;
      if (moving) {
        const sL = -Math.sin(phase), sR = Math.sin(phase), sq = (Math.abs(Math.sin(phase)) - .5) * .04;
        const legs = [[rig.legL, rig.hipLX - half, sL], [rig.legR, rig.hipRX - half, sR]].sort((u, v) => u[2] - v[2]);
        for (const [leg, hx, s] of legs) {
          drawPart(leg.cv, leg.pivX, leg.pivY, hx, hipY - bob - Math.max(0, s) * 2.5, s * rig.maxSwing, 1, 1 - Math.max(0, s) * .09);
        }
        c.save();
        c.translate(hipMidX, hipY - bob);
        c.transform(1, 0, Math.sin(phase) * .025, 1, 0, 0);
        c.rotate(Math.sin(phase) * .042);
        c.scale(1 + sq, 1 - sq);
        c.drawImage(rig.body.cv, -rig.body.pivX, -rig.body.pivY);
        if (carry) dish(hipMidX, hipY);
        c.restore();
        c.restore();
        return;
      }
      if (idle || service === 'clean') {
        const pose = idle ? idlePose(a) : { lean: 0, lift: 0 };
        const cleanLean = service === 'clean' ? (.07 + Math.cos(t * 7) * .03) : 0;
        const totalLean = pose.lean + cleanLean, legTilt = totalLean * .42;
        const legLen = rig.yBottom - rig.hipY;
        const pelvisDX = legLen * Math.sin(legTilt), pelvisDY = legLen * (1 - Math.cos(legTilt));
        drawPart(rig.legL.cv, rig.legL.footPivX, rig.legL.footPivY, rig.footLX - half, rig.yBottom - big, legTilt);
        drawPart(rig.legR.cv, rig.legR.footPivX, rig.legR.footPivY, rig.footRX - half, rig.yBottom - big, legTilt);
        c.save();
        c.translate(hipMidX + pelvisDX, hipY + pelvisDY);
        c.transform(1, 0, totalLean * .22, 1, 0, 0);
        c.rotate(totalLean * .8);
        c.scale(1 + pose.lift * .004, 1 - pose.lift * .006);
        c.drawImage(rig.body.cv, -rig.body.pivX, -rig.body.pivY);
        if (carry) dish(hipMidX, hipY);
        c.restore();
        c.restore();
        return;
      }
      const breathe = Math.sin(t * 2.4 + a.id);
      drawPart(rig.legL.cv, rig.legL.pivX, rig.legL.pivY, rig.hipLX - half, hipY);
      drawPart(rig.legR.cv, rig.legR.pivX, rig.legR.pivY, rig.hipRX - half, hipY);
      c.save();
      c.translate(hipMidX, hipY);
      c.scale(1 - breathe * .01, 1 + breathe * .014);
      c.drawImage(rig.body.cv, -rig.body.pivX, -rig.body.pivY);
      if (carry) dish(hipMidX, hipY);
      c.restore();
      c.restore();
    }

    // Door frame on the front-right edge. Two boards and a lintel, sorted with the people passing through.
    function board(points, color) {
      c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
      c.fillStyle = color; c.fill(); c.lineWidth = 2.5; c.lineJoin = 'round'; c.strokeStyle = '#4a2c22'; c.stroke();
    }
    function drawOutdoorItem(id, x, y, rot = 0, alpha = 1) {
      const r = ((rot || 0) % 4 + 4) % 4;
      const backView = r >= 2;
      if (OUTDOOR_ART[id] || PAIRS[id]!=null || FURN[id]!=null) {
        drawFurn4(id,x,y,r,alpha);
        if (GLOW[id]) halo(x,y-34,52,GLOW[id],.22);
        return;
      }
      shadow(x, y + 4, 24);
      const dir = (r % 2 === 0) ? 1 : -1;
      const shearY = dir * 0.44;
      c.save();
      c.globalAlpha = alpha;
      c.translate(x, y);
      c.lineJoin = 'round';
      if (id === 'o_menu') {
        board([[-15 * dir, 1], [-18 * dir, -1], [-10 * dir, -47], [-7 * dir, -45]], '#6e4230');
        c.save();
        c.transform(1, shearY, 0, 1, 0, -24);
        board([[-13, -22], [13, -22], [15, 22], [-15, 22]], backView ? '#9c7853' : '#d9bd93');
        if (backView) {
          c.strokeStyle = '#5c3a28'; c.lineWidth = 2.5;
          c.beginPath(); c.moveTo(-10, -16); c.lineTo(10, 16); c.moveTo(10, -16); c.lineTo(-10, 16); c.stroke();
        } else {
          c.fillStyle = '#4a2c22'; c.fillRect(-10, -16, 20, 22);
          c.fillStyle = '#ffe5a3'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center';
          c.fillText('MENU', 0, -2);
        }
        c.restore();
      } else if (id === 'o_sign') {
        board([[-13, 3], [13, 3], [10, -5], [-10, -5]], '#4a545e');
        c.save();
        c.transform(1, shearY, 0, 1, 0, -30);
        board([[-16 * dir, -24], [-20 * dir, -21], [-20 * dir, 23], [-16 * dir, 20]], '#1b1926');
        board([[-16, -24], [16, -24], [16, 24], [-16, 24]], backView ? '#383e4a' : '#262332');
        if (backView) {
          c.fillStyle = '#5a6370'; c.fillRect(-11, -18, 22, 5); c.fillRect(-11, 10, 22, 5);
          c.strokeStyle = '#ffb84a'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(-4, -10); c.lineTo(-4, 8); c.lineTo(6, 8); c.stroke();
        } else {
          c.fillStyle = '#3ef2e4'; c.fillRect(-12, -18, 24, 14);
          c.fillStyle = '#182430'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center';
          c.fillText('OPEN', 0, -7);
          c.fillStyle = '#ffb84a'; c.fillRect(-10, 2, 20, 4);
          c.fillStyle = '#ff8a5c'; c.fillRect(-10, 10, 14, 4);
        }
        c.restore();
      } else if (id === 'o_lantern') {
        const lx = 14 * dir;
        const ly = backView ? -56 : -46;
        const drawLantern = () => {
          board([[lx - 10, ly], [lx + 10, ly], [lx + 8, ly + 20], [lx - 8, ly + 20]], '#ffb84a');
          board([[lx - 13, ly], [lx, ly - 8], [lx + 13, ly]], '#a84d2c');
          c.fillStyle = '#fff5b8'; c.fillRect(lx - 4, ly + 5, 8, 11);
        };
        if (backView) drawLantern();
        board([[-9, 3], [9, 3], [6, -6], [-6, -6]], '#4a4e58');
        c.fillStyle = '#4a2c22'; c.fillRect(-3, -62, 6, 58);
        c.strokeStyle = '#4a2c22'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(0, -58); c.lineTo(lx, backView ? -62 : -54); c.lineTo(lx, ly); c.stroke();
        if (!backView) drawLantern();
      } else if (id === 'o_planter') {
        board([[-14, 2], [-16, -24], [16, -24], [14, 2]], backView ? '#6e3624' : '#8c4c34');
        c.fillStyle = '#4a2c22'; c.fillRect(-16, -15, 32, 3);
        c.fillStyle = backView ? '#542a1c' : '#a85e42';
        c.fillRect(dir > 0 ? 4 : -13, -22, 9, 19);
        c.fillStyle = '#4f9959';
        c.beginPath(); c.ellipse(0, -25, 16, 8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#7de09b';
        const my = backView ? -33 : -30;
        for (const [dx, dy, rad] of [[-7 * dir, my, 5], [6 * dir, my - 1, 6], [0, my - 4, 5]]) {
          c.beginPath(); c.arc(dx, dy, rad, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = '#ff9a5c'; c.fillRect(-9 * dir, my - 7, 4, 4); c.fillRect(5 * dir, my - 9, 4, 4);
      } else if (id === 'o_arrow') {
        c.fillStyle = '#5a4e4a'; c.strokeStyle = '#4a2c22'; c.lineWidth = 2.5;
        c.fillRect(-3, -58, 6, 60); c.strokeRect(-3, -58, 6, 60);
        c.save();
        c.transform(1, shearY, 0, 1, 0, -44);
        const pts = dir > 0
          ? [[-18, -8], [10, -10], [22, 0], [10, 10], [-18, 8]]
          : [[18, -8], [-10, -10], [-22, 0], [-10, 10], [18, 8]];
        board(pts, backView ? '#7a5244' : '#ff8a5c');
        if (backView) {
          c.fillStyle = '#3d2822'; c.fillRect(-8, -3, 16, 6);
        } else {
          c.fillStyle = '#fff3c4'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center';
          c.fillText(dir > 0 ? 'EAT ▶' : '◀ EAT', 0, 3);
        }
        c.restore();
      } else if (id === 'o_holo') {
        board([[-13, 2], [0, 7], [13, 2], [10, -12], [0, -15], [-10, -12]], backView ? '#2b3445' : '#39465c');
        c.fillStyle = backView ? '#ff8a5c' : '#63e6f0'; c.fillRect(-7, -15, 14, 4);
        c.strokeStyle = '#63e6f0'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, -12); c.lineTo(11 * dir, backView ? -19 : -24); c.stroke();
        c.save(); c.globalAlpha = alpha * 0.85;
        c.fillStyle = backView ? '#7a56c7' : '#a97bff'; c.strokeStyle = '#63e6f0'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, -56); c.lineTo(13, -38); c.lineTo(0, -20); c.lineTo(-13, -38); c.closePath();
        c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(3 * dir, backView ? -41 : -36, 4, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      c.restore();
    }

    // One entrance in three parts, so people pass between them: 0 the far post and the threshold, 1 what is overhead, 2 the near post.
    const doorParts = new Map();
    function doorPart(front, side, part) {
      const style = DOORS[front?.style] ? front.style : 0, color = front?.color || DOOR_RED, key = [style, side, color].join();
      if (!doorParts.has(key)) {
        if (doorParts.size > 7) doorParts.clear();
        const { near, far, top } = DOORS[style], cut = [0, 1, 2].map(() => { const k = document.createElement('canvas'); k.width = GATE.w; k.height = GATE.h; return k; });
        const whole = document.createElement('canvas'), g = whole.getContext('2d'); whole.width = GATE.w; whole.height = GATE.h;
        g.drawImage(images.doors, style * GATE.w, side === 'L' ? GATE.h : 0, GATE.w, GATE.h, 0, 0, GATE.w, GATE.h);
        if (color !== DOOR_RED) repaint(g, color);
        // Lines as seen in the right wall; the left wall has them the other way round. Overhead reaches a little into the posts: no gap shows.
        const X = x => side === 'L' ? GATE.w - x : x, line = x => top - x / 2, LOW = 390;
        const areas = [
          [[far, line(far)], [GATE.w, line(GATE.w)], [GATE.w, GATE.h], [near, GATE.h], [near, LOW], [far, LOW]],
          [[0, 0], [GATE.w, 0], [GATE.w, line(GATE.w) + 5], [far, line(far) + 5], [far, LOW], [near, LOW], [near, line(near) + 5], [0, line(0) + 5]],
          [[0, line(0)], [near, line(near)], [near, GATE.h], [0, GATE.h]]];
        areas.forEach((pts, n) => {
          const q = cut[n].getContext('2d'); q.beginPath(); pts.forEach(([x, y], m) => q[m ? 'lineTo' : 'moveTo'](X(x), y)); q.closePath(); q.clip(); q.drawImage(whole, 0, 0);
        });
        doorParts.set(key, cut);
      }
      return doorParts.get(key)[part];
    }
    // The coral parts take the colour the player chose; light and shade stay as painted.
    function repaint(g, color) {
      try {
        const p = g.getImageData(0, 0, GATE.w, GATE.h), d = p.data, to = [1, 3, 5].map(n => parseInt(color.slice(n, n + 2), 16));
        for (let n = 0; n < d.length; n += 4) {
          const [r, gr, b] = [d[n], d[n + 1], d[n + 2]], lo = Math.min(gr, b), span = r - lo;
          if (!d[n + 3] || r < 120 || span < r * .42 || (gr - b) / span > .27 || b - gr > span * .1) continue;
          const light = r / 214, pale = Math.max(0, (lo - 78) / 255);
          for (let m = 0; m < 3; m++) d[n + m] = Math.min(255, (to[m] + (255 - to[m]) * pale) * light);
        }
        g.putImageData(p, 0, 0);
      } catch {}
    }
    function door(front, part) {
      const dg = doorGeom(COLS, ROWS, front), mid = px(...dg.mid);
      c.drawImage(doorPart(front, dg.side, part), mid.x - (dg.side === 'L' ? GATE.w - GATE.x : GATE.x) / 2, mid.y - GATE.y / 2, GATE.w / 2, GATE.h / 2);
    }
    // The sign over the player's own head in another diner: its foot touches the hair.
    const SIGN_ROOM = 33;
    function signMe({ x, y }) {
      c.font = 'bold 20px sans-serif'; c.textAlign = 'center';
      const half = c.measureText(_t('你')).width / 2 + 9, top = y - 141;
      c.fillStyle = '#ffb648'; c.strokeStyle = '#4a2c22'; c.lineWidth = 3; c.lineJoin = 'round';
      c.beginPath(); c.roundRect(x - half, top, half * 2, 27, 13); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x - 6, top + 26); c.lineTo(x, top + 34); c.lineTo(x + 6, top + 26); c.fill(); c.stroke();
      c.fillRect(x - 5, top + 22, 10, 5);
      c.fillStyle = '#4a2c22'; c.fillText(_t('你'), x, top + 21);
    }
    // Spoken order above a guest's head. Long names are shortened to fit the bubble.
    // A call of somebody at work, in one or two lines.
    function shoutOut(x, y, text) {
      c.font = 'bold 25px sans-serif'; c.textAlign = 'center';
      const CLOSE = String.fromCharCode(0x300d), lines = text.split('\n').map(q => { let t = Array.from(q); while (t.length > 3 && c.measureText(t.join('')).width > 340) t = t.slice(0, t.at(-2) === '…' ? -3 : -2).concat('…', q.endsWith(CLOSE) ? CLOSE : ''); return t.join(''); });
      const half = Math.max(...lines.map(q => c.measureText(q).width)) / 2 + 16, h = lines.length * 30 + 14, cx = bubbleCenter(x, half);
      c.fillStyle = '#ffe2a8'; c.strokeStyle = '#4a2c22'; c.lineWidth = 3; c.lineJoin = 'round';
      c.beginPath(); c.roundRect(cx - half, y - h - 2, half * 2, h, 14); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x - 9, y - 4); c.lineTo(x, y + 9); c.lineTo(x + 9, y - 4); c.fill(); c.stroke();
      c.fillRect(x - 8, y - 7, 16, 4);
      c.fillStyle = '#4a2c22'; lines.forEach((q, i) => c.fillText(q, cx, y - h + 27 + i * 30));
    }
    function speak(x, y, name) {
      c.font = 'bold 25px sans-serif'; c.textAlign = 'center';
      let dish = Array.from(String(name || _t('招牌菜')).replace(_t('【UR】'), ''));
      const say = () => _t('来份「') + dish.join('') + _t('」！');
      if (c.measureText(say()).width > 300) {
        while (dish.length > 1 && c.measureText(say()).width > 300) dish = dish.slice(0, dish.at(-1) === '…' ? -2 : -1).concat('…');
      }
      const text = say(), half = c.measureText(text).width / 2 + 14, cx = bubbleCenter(x, half);
      c.fillStyle = '#fff6e4'; c.strokeStyle = '#4a2c22'; c.lineWidth = 3; c.lineJoin = 'round';
      c.beginPath(); c.roundRect(cx - half, y - 44, half * 2, 42, 14); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x - 8, y - 3.5); c.lineTo(x, y + 9); c.lineTo(x + 8, y - 3.5); c.fill(); c.stroke();
      c.fillStyle = '#4a2c22'; c.fillText(text, cx, y - 14);
    }
    // Still choosing: a small cloud with three dots that light up in turn.
    function ponder(x, y) {
      c.fillStyle = '#fff6e4'; c.strokeStyle = '#4a2c22'; c.lineWidth = 3;
      for (const [dx, dy, r] of [[-6, 9, 3.5], [-13, 0, 5]]) { c.beginPath(); c.ellipse(x + 10 + dx, y + dy, r, r, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
      c.beginPath(); c.roundRect(x - 32, y - 40, 64, 34, 17); c.fill(); c.stroke();
      for (let k = 0; k < 3; k++) { c.globalAlpha = Math.floor(t * 2.5) % 3 === k ? 1 : .35; c.fillStyle = '#4a2c22'; c.beginPath(); c.ellipse(x - 15 + k * 15, y - 23, 4.5, 4.5, 0, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    }
    // Every walk starts and ends outside the area the player can drag to.
    const farLeft = k => ({ x: ROWS + k + (edge.left - TX) / A, y: ROWS + k }), farRight = k => ({ x: COLS + k, y: COLS + k - (edge.right - TX) / A });
    const sidewalkCorner = () => ({ x: COLS + WALK, y: ROWS + WALK });
    // The pavement in front of each wall runs on to the corner: a long queue ends there, past the end of the wall.
    const onRightSide = p => p.x >= COLS && p.y < ROWS + WALK - .01;
    const onLeftSide = p => p.y >= ROWS && p.x < COLS + WALK - .01;
    function sidewalkPath(from, to) {
      return ((onRightSide(from) && onLeftSide(to)) || (onLeftSide(from) && onRightSide(to)))
        ? [sidewalkCorner(), to]
        : [to];
    }
    // From the pavement through the door to a tile, and from anywhere back out onto the pavement.
    const enterPath = (from, tile, blocked) => [...sidewalkPath(from, DG.outPt), DG.inPt, ...route(DG.inTile, tile, blocked)];
    const leavePath = (from, blocked, to = DG.outPt) => outside(from) ? sidewalkPath(from, to) : [...route(inside(from), DG.inTile, blocked), DG.inPt, to];
    function sidewalk(fromLeft) {
      const door = DG.outPt, corner = sidewalkCorner();
      return DG.side === 'R'
        ? (fromLeft ? [farLeft(WALK), corner, door] : [farRight(WALK), door])
        : (fromLeft ? [farLeft(WALK), door] : [farRight(WALK), corner, door]);
    }
    function street(k, forward) {
      const way = [farLeft(k), { x: COLS + k, y: ROWS + k }, farRight(k)];
      return forward ? way : way.reverse();
    }
    // One speed per lane and even spacing, so walkers in a lane never overlap.
    const LANES = [[2.3, true, 1.15], [3.75, false, 1.0], [3.0, false, 1.3], [4.55, true, .9]];
    function fillCrowd(count) {
      if (crowd.length === count) return;
      crowd.length = 0;
      for (let n = 0; n < count; n++) {
        const lane = n % LANES.length, [k, forward, speed] = LANES[lane], way = street(k, forward);
        const inLane = Math.ceil((count - lane) / LANES.length), length = way.slice(1).reduce((sum, p, i) => sum + Math.abs(p.x - way[i].x) + Math.abs(p.y - way[i].y), 0);
        const a = { ...way[0], id: n % 2 ? WALKERS[(n - 1) / 2] : GUESTS[(n / 2) % GUESTS.length], path: way.slice(1), speed, walk: n, lane };
        advance(a, (Math.floor(n / LANES.length) / inLane * length + lane * 3.1) % length);
        crowd.push(a);
      }
    }

    // The only mark of somebody with something to ask: a very small warm spark every few seconds. With reduced motion it stands still and faint.
    // soft=true is an even subtler pale-gold glint for characters carrying an unheard Wasteland Note.
    function glint(x, y, soft = false, seed = 0) {
      const period = soft ? 4.2 : 3.4, span = soft ? .75 : .7;
      const beat = (soft ? (((t + seed) % period + period) % period) : (t % period)) / span;
      if (!reduced && beat > 1) return;
      const k = reduced ? (soft ? .55 : .6) : Math.sin(beat * Math.PI);
      const r = soft ? 2.6 + 3.8 * k : 4 + 6 * k;
      const colors = soft ? [['#ffd48a', r], ['#fff9ea', r * .5]] : [['#ff9d2e', r], ['#fff6d8', r * .5]];
      c.save();
      c.globalAlpha = reduced ? (soft ? .55 : .75) : (soft ? .72 : .95) * k;
      for (const [colour, size] of colors) {      // the warm edge shows on a pale floor, the pale middle on a dark coat
        c.fillStyle = colour; c.beginPath(); c.moveTo(x, y - size);
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) c.quadraticCurveTo(x, y, x + dx * size, y + dy * size);
        c.fill();
      }
      c.restore();
    }

    // The pin over a visitor the player called over (「今日来访」), and over nobody else. On the way it is small. `a` is given once they stand
    // still and wait for the tap: then it is big and red, hops and sends out rings. With reduced motion it is big and stands still.
    function directMark(x, y, a) {
      const beat = a && !reduced ? (t * 1.15) % 1 : 0, hop = a ? Math.sin(Math.min(1, beat / .6) * Math.PI) : 0;
      const bob = reduced ? 0 : a ? -14 * hop : Math.sin(t * 4) * 4;
      const grow = a ? 1.9 : 1, land = a && !reduced && beat >= .6 ? Math.sin((beat - .6) / .4 * Math.PI) : 0;      // squash as it comes down
      atLabel(x, y, () => {
        const py = y + bob;
        c.save();
        if (a) {
          halo(x, py - 24, 58, '#ffcf3d', reduced ? .6 : .45 + .35 * hop);
          if (!reduced) for (const late of [0, .5]) {
            const k = (t * 1.15 + late) % 1;
            c.globalAlpha = 1 - k; c.lineWidth = 7 - 4 * k; c.strokeStyle = '#4a2c22';
            c.beginPath(); c.arc(x, y - 24, 30 + 24 * k, 0, Math.PI * 2); c.stroke();
            c.lineWidth *= .6; c.strokeStyle = '#ffe58a'; c.stroke();
          }
          c.globalAlpha = 1;
          // It grows from the tip, which stays over the head.
          c.translate(x, py + 7); c.scale(grow * (1 + .14 * land), grow * (1 - .14 * land)); c.translate(-x, -py - 7);
        } else halo(x, py - 14, 24, '#ff9d2e', reduced ? .35 : .35 + .2 * Math.sin(t * 5));
        const fill = a ? '#ff4d2e' : '#ffb946';
        c.fillStyle = fill; c.strokeStyle = '#4a2c22'; c.lineWidth = 3; c.lineJoin = 'round';
        c.beginPath(); c.roundRect(x - 14, py - 30, 28, 28, 12); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(x - 6, py - 3); c.lineTo(x, py + 7); c.lineTo(x + 6, py - 3); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = fill; c.fillRect(x - 5, py - 5, 10, 4);
        if (a) { c.strokeStyle = '#fff6d8'; c.lineWidth = 2; c.beginPath(); c.roundRect(x - 11, py - 27, 22, 22, 9); c.stroke(); }
        c.font = a ? '900 22px sans-serif' : 'bold 20px sans-serif'; c.textAlign = 'center';
        c.fillStyle = a ? '#fff9ea' : '#4a2c22'; c.fillText('!', x, py - 9);
        c.restore();
      });
      if (a) { const k = labelScale(); pins.push([x - 30 * k, y - 66 * k, x + 30 * k, y + 8 * k, a]); }
    }

    function frame(time) {
      if (stopped || paused) { raf = 0; return; }
      raf = requestAnimationFrame(frame);
      if (document.hidden || !canvas.clientWidth) { previous = -1; return; }
      if (previous >= 0 && time - previous < 30) return;
      const dt = previous < 0 ? 0 : Math.min(.08, (time - previous) / 1000);
      previous = time; t += reduced ? 0 : dt; clock += dt; folk.length = 0; tags.length = 0; pins.length = 0;
      slideAlong(dt);
      const st = getState(), objects = [], labels = [], orders = [];
      // Building starts and ends at the whole diner, and so does another diner (a visit, or back from one).
      if (!st.editMode) told = false;
      if (!!st.editMode !== building || (st.diner || '') !== shownFor) { building = !!st.editMode; shownFor = st.diner || ''; if (zoom !== fit) backToFit(); }
      if (sharp && zoom <= fit * 1.02) dropSharp();
      else if (calm && !pinch && !building && Date.now() >= calm) { calm = 0; sharpen(); }
      let loud = null, mySign = null;
      const plateOf = x => { const dish = x && st.dishOf?.(x); return dish ? { dish, methods: x.methods } : null; };
      // The picture takes the shape of the space it gets, so nothing is stretched or cut.
      const shape = Math.round(clamp(canvas.clientHeight / canvas.clientWidth || 1.5, .6, 2.2) * W);
      if (Math.abs(shape - H) > 2 || !canvas.fitted) {
        H = shape; CY = Math.round(H * .59); canvas.height = Math.round(H * SCALE); canvas.fitted = true;
        c.imageSmoothingQuality = 'high'; sizeKey = '';
      }
      const size = st.floor || { cols: 8, rows: 6 };
      const front = st.front || null;
      const floorStyle = st.floorStyle || 'checker';
      chef.id = st.bossSprite != null ? st.bossSprite : 8;
      const flying = air && st.draft, look = flying && st.draft.kind === 'wall' ? { ...st.walls, items: st.walls.items.slice(0, -1) } : st.walls, key = size.cols + 'x' + size.rows, lookKey = [!!st.editMode, look.base, look.paper, look.color, floorStyle, JSON.stringify(look.items), JSON.stringify(front)].join();
      if (sizeKey === key && wallKey !== lookKey) resize(size.cols, size.rows, look, front, floorStyle, st.editMode);
      wallKey = lookKey;
      if (sizeKey !== key) {
        sizeKey = key;
        resize(size.cols, size.rows, look, front, floorStyle, st.editMode);
        // Tiles keep their place. Only people on the moved street start over.
        for (const [i, a] of actors) if (outside(a)) actors.delete(i);
        for (const [uid, a] of floorActors) if (outside(a)) floorActors.delete(uid);
        queueActors.clear(); crowd.length = leaving.length = 0; layoutKey = '';
      }
      view[0] = toWorld(0, 0)[0]; view[1] = toWorld(W, 0)[0];
      // The far landscape follows the drag slowly.
      const grow = Math.max(1, H / (W * 1.5)) + (limit.x1 - limit.x0) * .25 / W, pw = W * grow, ph = pw * 1.5;
      c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      const ox = pan.x * .25 - (pw - W) / 2, oy = clamp(CY - ph * .59 + pan.y * .1, H - ph, 0);
      c.drawImage(images.plate, ox, oy, pw, ph);
      const light=daylight(st.dayPhase ?? 1);
      paintSky(light,ox,oy,grow);
      halo(ox + 548 * grow, oy + 112 * grow, 105, '#7ef0e6', .16 + .1 * Math.sin(t * 1.6));
      const z = SCALE * zoom;
      c.setTransform(z, 0, 0, z, SCALE * (CX * (1 - zoom) + pan.x), SCALE * (CY * (1 - zoom) + pan.y));
      c.drawImage((sharp || layer).el, layer.x, layer.y, layer.w, layer.h);
      for (const g of glows) halo(g.x, g.y, g.r, g.color, g.neon ? .16 + .07 * Math.sin(t * 5) * Math.sin(t * 1.3) : g.a);

      const layout = st.layout || [], tables = [], blocked = new Set();
      const lights=localLighting(light,front,layout,objects);
      const stove = st.station;
      const counter = layout.find(n => n.id === 'f_counter');
      for (const node of layout) {
        if (flying && node.uid === 'draft') continue;
        const index = FURN[node.id], def = st.furnitureMap[node.id];
        if (index === undefined || !def) continue;
        const p = floorCenter(node), rug = isRug(node);
        if (def.cat === 'table') tables.push({ gx: node.x, gy: node.y, top: TOP[index] || def.top || 44, rot: node.rot || 0 });
        const [w,h] = footprint(node);
        if (!rug) for (const [x,y] of floorCells(node)) blocked.add(y*COLS+x);
        // Rugs first, under every piece. While building they let the cells below show through, the more so while a piece is in hand.
        const seeThrough = rug ? (node.uid === 'draft' ? .85 : st.draft ? .6 : .85) : .8;
        objects.push({ z:rug ? -1 : node.x+node.y+(w+h)/2, draw() {
          const alpha = st.editMode && (rug || st.draft && node.uid!=='draft') ? seeThrough : 1;
          if (RUG_ART[node.id]!=null) drawRug(node.id,node.rot,node.x,node.y,alpha); else drawFurn4(node.id,p.x,p.y,node.rot,alpha);
          if (GLOW[node.id]) halo(p.x, p.y - 42, 58, GLOW[node.id], .2 + .07 * Math.sin(5 * t + p.x));
        } });
      }
      const dirtySet = new Set(st.dirtyTables || []), wiped = new Map();   // tables somebody is wiping, and how far the cloth moves aside to stay in sight
      tables.forEach((tb, ti) => {
        if (!dirtySet.has(ti)) return;
        const p = px(tb.gx + .5, tb.gy + .5);
        objects.push({ z: tb.gx + tb.gy + 1.03, draw() {
          if (wiped.has(ti)) return drawWiping(p.x, wiped.get(ti), p.y - tb.top + 8);
          food(eaten.get(ti), p.x, p.y - tb.top + 6, true);
          drawDirtyPlates(p.x, p.y - tb.top + 8);
        } });
      });
      const nowKey = JSON.stringify(layout.map(n => [n.id, n.x, n.y, n.rot]));
      const moved = nowKey !== layoutKey; layoutKey = nowKey;

      // The stool turns with its table, but moves on when that side is a wall, a drop or other furniture.
      const usable = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && !blocked.has(y * COLS + x);
      for (const tb of tables) {
        const turn = [0, 1, 2, 3].map(i => SEATS[(tb.rot + i) % 4]);
        const freeSide = turn.find(([dx, dy]) => usable(tb.gx + dx, tb.gy + dy));
        tb.seat = freeSide || turn[0];
        const [dx, dy] = tb.seat;
        tb.spot = { x: tb.gx + .5 + dx * (freeSide ? .58 : 0), y: tb.gy + .5 + dy * (freeSide ? .58 : 0) };
        if (!freeSide) continue;
        const p = px(tb.spot.x, tb.spot.y), sx = p.x + (tb.seat[3] ? 1 : -1) * STOOL_BACK[0], sy = p.y + (tb.seat[2] ? 1 : -1) * STOOL_BACK[1];
        objects.push({ z: tb.spot.x + tb.spot.y - .02, draw: () => stool(sx, sy) });
      }
      // Free tile beside a target, so nobody walks through furniture.
      function beside(gx, gy, avoid) {
        const open = [[gx, gy - 1], [gx + 1, gy], [gx - 1, gy], [gx, gy + 1]]
          .filter(([x, y]) => x >= 0 && y >= 0 && x < COLS && y < ROWS);
        if (avoid) { const seat = ([x, y]) => x === gx + avoid[0] && y === gy + avoid[1]; open.sort((a, b) => seat(a) - seat(b)); }
        return open.find(([x, y]) => !blocked.has(y * COLS + x)) || open[0];
      }
      // Closest open adjacent tile on any of the 4 sides of a target (used by waiters picking up food from stoves).
      function nearestBeside(gx, gy, from, ok = usable) {
        const free = [[gx, gy - 1], [gx + 1, gy], [gx - 1, gy], [gx, gy + 1]].filter(([x, y]) => usable(x, y)), open = free.some(t => ok(...t)) ? free.filter(t => ok(...t)) : free;
        if (!open.length) return beside(gx, gy);
        const cur = inside(from);
        if (open.some(([x, y]) => x === cur[0] && y === cur[1])) return cur;
        let best = open[0], bestLen = Infinity;
        for (const tile of open) {
          const p = route(cur, tile, blocked);
          const len = p.length ? p.length : Infinity;
          if (len < bestLen) { bestLen = len; best = tile; }
        }
        return best;
      }

      // One spot beside a stove per task, chosen once, so a worker does not hop between sides while walking.
      const spotFor = (a, key, gx, gy, ok) => { if (moved || a.spotKey !== key) { a.spotKey = key; a.spot = nearestBeside(gx, gy, a, ok); } return a.spot; };
      // A cook works in front of the stove. Only when that tile is blocked, or another cook stands on it, it is the nearest free side.
      // Nor does anyone cook on the cashier tile, unless no other side of the stove is free: food must still be cooked.
      const till = counter && global.RIFT_DATA.cashierTile(counter), cookable = (x, y) => usable(x, y) && !(till && till.x === x && till.y === y);
      const workTile = (a, node, taken) => {
        const { x, y } = global.RIFT_DATA.stoveTile(node);
        return cookable(x, y) && !taken ? [x, y] : spotFor(a, 'work' + node.x + ',' + node.y, node.x, node.y, cookable);
      };

      const dg = DG = doorGeom(COLS, ROWS, front);
      const curDoorKey = dg.side + ':' + dg.pos.toFixed(2);
      const doorMoved = curDoorKey !== doorKey;
      doorKey = curDoorKey;
      objects.push(
        { z: dg.a[0] + dg.a[1], draw: () => door(front, 0) },
        { z: dg.mid[0] + dg.mid[1] + .01, draw: () => door(front, 1) },
        { z: dg.b[0] + dg.b[1], draw: () => door(front, 2) }
      );
      for (const node of (front?.items || [])) {
        if (!node || (flying && node.uid === 'draft')) continue;
        const op = px(node.x + .5, node.y + .5);
        objects.push({
          z: node.x + node.y + 1,
          draw: () => drawOutdoorItem(node.id, op.x, op.y, node.rot || 0, st.editMode && st.draft && node.uid !== 'draft' ? .8 : 1)
        });
      }
      fillCrowd(10);
      const togo = a => a.path.reduce((n, p, i) => { const q = i ? a.path[i - 1] : a; return n + Math.abs(p.x - q.x) + Math.abs(p.y - q.y); }, 0);
      for (const a of crowd) {
        // Who talks stands still, and so does whoever comes up behind. Afterwards they walk faster until they are back in step.
        // A long story does not hold up the street: the others step around, and the teller joins in again where there is room.
        const gone = togo(a), lane = crowd.filter(o => o !== a && o.lane === a.lane), ahead = (o, far = WAY) => gone - togo(o) > 0 && gone - togo(o) < far;
        const long = o => o.stood > STAND, beside = o => Math.abs(gone - togo(o)) < WAY;
        if (talking(a)) a.stood = (a.stood || 0) + dt;
        else if (!long(a) || !lane.some(beside)) a.stood = 0;
        a.held = a.stood > 0 || lane.some(o => o.held && !long(o) && ahead(o));
        const step = !a.held && lane.some(o => long(o) && beside(o)) ? .5 : 0;
        a.step = step + ((a.step || 0) - step) * Math.max(0, 1 - dt * 6);
        if (a.held) {
          a.lag = long(a) ? 0 : (a.lag || 0) + dt;
          if (talking(a)) a.back = false;
        } else if (a.pause > 0) {
          a.pause = Math.max(0, a.pause - dt);
          a.back = true; a.flip = dg.side === 'L';
        } else {
          a.walk += dt * a.speed * 8.5;
          if (((dg.side === 'R' && Math.abs(a.y - dg.pos) < 0.8 && a.x > COLS + 1.5 && a.x < COLS + 4.2)
            || (dg.side === 'L' && Math.abs(a.x - dg.pos) < 0.8 && a.y > ROWS + 1.5 && a.y < ROWS + 4.2))
            && !a.considered && Math.random() < 0.015) {
            a.considered = true;
            a.pause = 0.6 + Math.random() * 0.7;
          }
          const rush = a.lag > 0 && !lane.some(o => !long(o) && ahead(o, WAY * 1.3)) ? 1.5 : 1;
          if (rush > 1) a.lag -= dt * .5;
          if (advance(a, reduced ? 0 : dt * a.speed * rush)) {
            const way = street(...LANES[a.lane]);
            const walker = WALKERS.indexOf(a.id);
            if (walker >= 0) a.id = WALKERS[(walker + 5) % WALKERS.length];
            Object.assign(a, way[0], { path: way.slice(1), considered: false, pause: 0, lag: 0, talk: null, voice: null });
          }
        }
        if (st.visitor?.who === a.id) continue;      // the same person is calling on us: not out in the street as well
        meet(a, 'pass');
        const at = a.step > .01 ? { ...a, x: a.x + a.step, y: a.y + a.step } : a;
        objects.push({ z: at.x + at.y, draw: () => person(at, !reduced && !a.held && !(a.pause > 0)) });
        if (!st.editMode && !talking(a) && global.RIFT_TALK?.hasStory?.({ id: a.id, role: 'pass' }, st)) {
          const cp = px(at.x, at.y);
          labels.push(() => glint(cp.x + 8, cp.y - 46, true, a.id * 1.13));
        }
      }

      const COUNTER_BACK = global.RIFT_DATA.COUNTER_BACK;
      const counterBackIdx = counter ? ((counter.rot || 0) % 4 + 4) % 4 : 0;
      function bossCounterTile(ct) {
        const [bx, by] = COUNTER_BACK[((ct.rot || 0) % 4 + 4) % 4];
        const x = ct.x + bx, y = ct.y + by;
        if (x >= 0 && y >= 0 && x < COLS && y < ROWS && !blocked.has(y * COLS + x)) return [x, y];
        return beside(ct.x, ct.y);
      }
      function customerCounterTiles(ct) {
        const bIdx = ((ct.rot || 0) % 4 + 4) % 4;
        const list = floorCells(ct)
          .flatMap(([cx, cy]) => COUNTER_BACK.filter((_, idx) => idx !== bIdx).map(([dx, dy]) => [cx + dx, cy + dy]))
          .filter(([x, y]) => x >= 0 && y >= 0 && x < COLS && y < ROWS && !blocked.has(y * COLS + x));
        return list.length ? list : [bossCounterTile(ct)];
      }
      // Where a visitor stands to talk across the counter: the open tile nearest to it that neither the counter nor the door frame stands in front of
      // (the map robot is short and would be hidden), not the owner's place.
      function talkSpot(ct) {
        const [bx, by] = bossCounterTile(ct), door = dg.mid[0] - dg.mid[1], far = ([x, y]) => Math.min(...floorCells(ct).map(([cx, cy]) => Math.abs(cx - x) + Math.abs(cy - y)));
        let best = null, score = Infinity;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const hidden = floorCells(ct).some(([cx, cy]) => cx + cy > x + y && Math.abs(cx - cy - (x - y)) < 2);
          if (hidden || blocked.has(y * COLS + x) || (x === bx && y === by) || Math.abs(x - y - door) < 1.9) continue;
          const s = far([x, y]) * 10 - x - y;
          if (s < score) { score = s; best = [x, y]; }
        }
        return best || customerCounterTiles(ct)[0];
      }
      const POST_FACING = [[false, false], [false, true], [true, true], [true, false]];
      const POST_META = { boss: [_t('👑 老板'), '#f0a84b', st.bossSprite != null ? st.bossSprite : 8], chef: [_t('👨‍🍳 厨师'), '#ff8a5c', 5], waiter: [_t('🏃 服务员'), '#57d8dc', 10] };
      if (!st.editMode) {
        catchUp(st.diner || '');
        const faceTarget = (a, tx, ty) => {
          const dx = tx + .5 - a.x, dy = ty + .5 - a.y;
          if (Math.abs(dx) >= Math.abs(dy)) { a.back = dx < 0; a.flip = dx < 0; }
          else { a.back = dy < 0; a.flip = dy > 0; }
        };
        const del = !returning && st.job?.phase === 'delivering' ? st.seats.indexOf(st.job) : -1;
        const bossOut = !!st.bossOut, table = bossOut || st.staff?.some(e=>e.onDuty && e.role==="waiter") ? null : tables[del];
        const dirtyIdx = st.bossDirty !== undefined ? Number(st.bossDirty) : (st.tasks ? undefined : (st.dirtyTables || [])[0]);
        const staffList = st.staff || [];
        const hasWaiterOnDuty = staffList.some(e => e.role === 'waiter' && e.onDuty);
        const bossPost = st.posts?.boss && st.posts.boss.x >= 0 && st.posts.boss.x < COLS && st.posts.boss.y >= 0 && st.posts.boss.y < ROWS ? st.posts.boss : null;
        const counterGoal = counter ? bossCounterTile(counter) : [COLS - 1, 0];
        const bossAtCounter = !bossOut && (st.hasFullStaff || (st.checkoutQueue?.length > 0 && !table));
        const bossClean = !bossOut && !st.hasFullStaff && !hasWaiterOnDuty && !bossAtCounter && !table && st.job?.phase !== 'cooking' && dirtyIdx !== undefined && tables[dirtyIdx];
        const bossIdle = bossAtCounter ? !(st.checkoutQueue?.length > 0) : (!table && !bossClean && st.job?.phase !== 'cooking');
        const goal = (bossAtCounter && counter) ? counterGoal : (bossIdle && bossPost) ? [bossPost.x, bossPost.y] : bossAtCounter ? counterGoal : bossClean ? beside(tables[dirtyIdx].gx, tables[dirtyIdx].gy, tables[dirtyIdx].seat) : table ? beside(table.gx, table.gy, table.seat) : stove ? workTile(chef, stove, staffList.some(e => e.role === 'chef' && e.onDuty && !e.out)) : inside(chef);
        const goalKey = bossOut ? 'out' : goal + (bossAtCounter ? 'c' : (bossIdle && bossPost) ? 'p' + (bossPost.rot || 0) : bossClean ? 'cl' : table ? 'd' : 's');
        if (moved || doorMoved || goalKey !== chef.goal) {      // out shopping: through the door and out of sight, and back the same way
          chef.goal = goalKey;
          chef.path = bossOut ? leavePath(chef, blocked, dg.exitPt) : outside(chef) ? enterPath(chef, goal, blocked) : route(inside(chef), goal, blocked);
        }
        settle(chef);
        const still = advance(chef, dt * 4.6);
        chef.walk = (chef.walk || 0) + dt * 15;
        const home = still && !table && !bossOut;
        if (home) returning = false;
        let cleanIdx = (bossClean && still) ? dirtyIdx : -1;
        const bossReadyAtCounter = bossAtCounter && still;
        const busy = !st.hasFullStaff && home && !bossAtCounter && !bossClean && st.job?.phase === 'cooking';
        let carrying = !st.hasFullStaff && !!table;
        if (still && !bossOut) {
          if (bossAtCounter && counter) {
            const dx = counter.x - goal[0], dy = counter.y - goal[1];
            chef.back = dx < 0 || dy < 0; chef.flip = dx < 0 || dy > 0;
          } else if (bossIdle && bossPost) { [chef.back, chef.flip] = POST_FACING[bossPost.rot || 0]; }
          else { chef.back = false; chef.flip = table ? goal[0] > table.gx : false; }
        }
        if (home && stove && !bossAtCounter && !bossClean && !(bossIdle && bossPost)) { // Face the equipment even between orders.
          const dx = stove.x - goal[0], dy = stove.y - goal[1];
          chef.back = dx < 0 || dy < 0; chef.flip = dx < 0 || dy > 0;
        }
        if ((busy || (st.hasFullStaff && st.job?.phase === 'cooking')) && stove) {
          const p = px(stove.x + .5, stove.y + .5);
          objects.push({ z: stove.x + stove.y + 1.02, draw() {
            halo(p.x, p.y - 52, 46, '#ff8a2c', .34 + .16 * Math.sin(t * 13));
            for (let k = 0; k < 4; k++) puff(p.x + 6 * Math.sin(k * 2.1), p.y - 74, (t * .6 + k / 4) % 1, k);
          } });
        }
        const wiping = cleanIdx >= 0;
        if (wiping) { faceTarget(chef, tables[cleanIdx].gx, tables[cleanIdx].gy); wiped.set(cleanIdx, clearOf(chef)); }
        chef.plate = plateOf(st.job);
        const bag = (a, out, there) => {       // whoever comes back from the market carries it until inside
          if (out) a.bag = true; else if (there) a.bag = false;
          if (a.bag && !out) { const p = px(a.x, a.y); labels.push(() => { c.font = 'bold 24px sans-serif'; c.textAlign = 'center'; atLabel(p.x, p.y - 122, () => c.fillText('🧺', p.x, p.y - 122)); }); }
        };
        bag(chef, bossOut, still);
        if (!bossOut || !still) {
          meet(chef, 'boss');
          objects.push({ z: chef.x + chef.y, draw: () => person(chef, !still, false, carrying, busy, home && !busy && !wiping, wiping ? 'clean' : '') });
        }

        // Hired staff sprites. Each one follows its own task from the game (st.tasks), so two workers
        // never take the same order, table or guest. Off-duty staff walk out the door.
        const activeUids = new Set(staffList.map(e => e.uid));
        for (const [uid] of staffActors) if (!activeUids.has(uid)) staffActors.delete(uid);
        const tasks = st.tasks || {};
        const postOf = (role, n) => {
          const p = st.posts?.[n ? role + (n + 1) : role];
          return p && p.x >= 0 && p.x < COLS && p.y >= 0 && p.y < ROWS ? p : null;
        };
        const carried = new Set(), cookAt = new Set(), cleanAt = new Set(), doorAt = new Set(), roleCount = { chef: 0, waiter: 0 };
        const cooking = new Set(Object.values(tasks).filter(k => k.kind === 'cook' && k.station).map(k => k.station.x + ',' + k.station.y));
        for (const emp of staffList) {
          let a = staffActors.get(emp.uid);
          const fresh = !a;
          if (!a) {
            a = { x: dg.outPt.x, y: dg.outPt.y, id: emp.spriteId ?? (emp.role === 'chef' ? 0 : 2), path: [], walk: 0, back: false, flip: false, goal: '' };
            staffActors.set(emp.uid, a);
          }
          const task = emp.onDuty ? tasks[emp.uid] : null;
          const myPost = emp.onDuty ? postOf(emp.role, roleCount[emp.role]++) : null;
          let gTile = null, kind = 'off', key = 'off', idlePost = null, faceGoal = null, seatObj = null;
          if (!emp.onDuty) {
            gTile = [dg.outPt.x, dg.outPt.y];
            a.pickedJob = null;
          } else if (task?.kind === 'cook' && task.station) {
            const sv = task.station;
            gTile = workTile(a, sv); kind = 'cook'; key = 'cook' + task.seat;
            faceGoal = [sv.x, sv.y];
          } else if (task?.kind === 'deliver' && tables[task.seat] && st.seats[task.seat]?.phase === 'delivering') {
            seatObj = st.seats[task.seat];
            const sv = task.station || stove, tb = tables[task.seat];
            if (a.pickedJob !== seatObj) {
              gTile = sv ? spotFor(a, 'pick' + task.seat, sv.x, sv.y) : [1, 1]; kind = 'pickup'; key = 'pick' + task.seat;
              faceGoal = sv ? [sv.x, sv.y] : null;
            } else {
              carried.add(task.seat);
              gTile = beside(tb.gx, tb.gy, tb.seat); kind = 'del'; key = 'del' + task.seat;
              faceGoal = [tb.gx, tb.gy];
            }
          } else if (task?.kind === 'clean' && tables[task.table]) {
            const tb = tables[task.table];
            gTile = beside(tb.gx, tb.gy, tb.seat); kind = 'clean'; key = 'clean' + task.table;
            faceGoal = [tb.gx, tb.gy];
          } else if (task?.kind === 'escort' && floorActors.has(task.guest)) {
            // Walk to the guest who found no table, then lead them out to the head of the queue.
            const ga = floorActors.get(task.guest);
            gTile = ga.led ? dg.inTile : inside(ga); kind = ga.led ? 'lead' : 'fetch'; key = kind + task.guest;
          } else if (task?.kind === 'greet' && tables[task.seat]) {
            const tb = tables[task.seat];
            gTile = beside(tb.gx, tb.gy, tb.seat); kind = 'greet'; key = 'greet' + task.seat;
            faceGoal = [tb.gx, tb.gy];
          } else if (task?.kind === 'door') {
            // Nothing to do inside: out on the pavement, clear of the door. The first stands beside it and looks after the queue, the second calls to the street in front of it.
            // A door near the end of its wall moves the first one closer, so nobody stands past the edge of the picture.
            const off = WALK + (task.place ? .8 : .7), half = CX / fit - 45, [far, room] = dg.side === 'R' ? [COLS, CX + half - TX] : [ROWS, TX - CX + half];
            const first = clamp(far + WALK + .7 - room / A, dg.pos - .6, dg.pos + .6), along = task.place ? Math.max(dg.pos + .9, first + 1) : first;
            gTile = dg.side === 'R' ? [COLS + off, along] : [along, ROWS + off]; kind = 'door'; key = 'door';
          } else if (myPost) {
            gTile = [myPost.x, myPost.y]; kind = 'post'; key = 'post' + (myPost.rot || 0);
            idlePost = myPost;
          } else if (emp.role === 'chef') {
            gTile = stove ? workTile(a, stove, cooking.has(stove.x + ',' + stove.y)) : [1, 1]; if (stove) cooking.add(stove.x + ',' + stove.y); kind = 'idle'; key = 'idlecook';
            faceGoal = stove ? [stove.x, stove.y] : null;
          } else {
            // Idle staff wait at the nearest side of the counter, never on the cashier tile.
            const sides = counter ? customerCounterTiles(counter) : [];
            const far = t => route(inside(a), t, blocked).length || 99;
            const kept = a.goal?.endsWith('idle') && a.idleTile && sides.some(t => t + '' === a.idleTile + '') ? a.idleTile : null;
            gTile = a.idleTile = kept || (sides.length ? sides.reduce((b, t) => far(t) < far(b) ? t : b) : [2, 2]);
            kind = 'idle'; key = 'idle';
          }
          if (!emp.onDuty) a.pickedJob = null;
          const gKey = gTile.join(',') + key;
          if (moved || doorMoved || a.goal !== gKey) {
            a.goal = gKey;
            a.path = kind === 'door' ? [...(outside(a) ? [] : leavePath(a, blocked)), ...sidewalkPath(outside(a) ? a : dg.outPt, { x: gTile[0], y: gTile[1] })] : emp.onDuty
              ? (outside(a) ? enterPath(a, gTile, blocked) : route(inside(a), gTile, blocked))
              : leavePath(a, blocked, dg.exitPt);
          }
          if (emp.onDuty || !fresh) settle(a);
          else if (fresh && warm) { a.x = dg.exitPt.x; a.y = dg.exitPt.y; a.path = []; }
          const reached = advance(a, dt * 3.8);
          a.walk += dt * 13; bag(a, emp.out, reached);
          if (reached && idlePost) { [a.back, a.flip] = POST_FACING[idlePost.rot || 0]; }
          if (reached && faceGoal) { faceTarget(a, faceGoal[0], faceGoal[1]); }
          let calling = false;
          if (reached && kind === 'door') {     // waves, rests, and waves again
            doorAt.add(emp.uid); a.back = false; a.flip = (dg.side === 'R') === !!(st.queue?.length && !task.place);
            calling = (t * .3 + task.place * .5) % 1 < .5;
          }
          if (kind === 'pickup' && seatObj) {
            const sv = task.station || stove;
            const nextTo = sv && !outside(a) && (Math.abs(Math.round(a.x - .5) - sv.x) + Math.abs(Math.round(a.y - .5) - sv.y) === 1);
            if (reached || nextTo) { a.pickedJob = seatObj; carried.add(task.seat); }
          }
          if (reached && kind === 'del' && seatObj) { on.serveDish?.(seatObj); a.pickedJob = null; }
          if (reached && kind === 'greet') st.seats[task.seat].welcomed = true;
          if (reached && kind === 'fetch') floorActors.get(task.guest).led = true;
          if (reached && kind === 'clean') { cleanAt.add(task.table); wiped.set(task.table, clearOf(a)); }
          if (reached && kind === 'cook') cookAt.add(task.seat);
          if (emp.onDuty || !reached || telling(a)) {       // off duty: out of the door and away, once the story is told
            const acting = reached && (kind === 'cook' || kind === 'greet' || calling);
            if (acting && kind === 'cook' && task.station) {
              const p = px(task.station.x + .5, task.station.y + .5);
              objects.push({ z: task.station.x + task.station.y + 1.02, draw() {
                halo(p.x, p.y - 52, 46, '#ff8a2c', .34 + .16 * Math.sin(t * 13));
                for (let k = 0; k < 4; k++) puff(p.x + 6 * Math.sin(k * 2.1), p.y - 74, (t * .6 + k / 4) % 1, k);
              } });
            }
            const service = kind === 'clean' || kind === 'greet' ? kind : calling ? 'greet' : '';
            meet(a, emp.role === 'chef' ? 'chef' : 'waiter', { emp }); a.plate = plateOf(st.seats[task?.seat]); a.loaded = kind === 'del';
            objects.push({ z: a.x + a.y, draw: () => person(a, !reached, false, kind === 'del', acting, reached && !acting && !service, reached ? service : '') });
            if (!st.editMode && !talking(a) && global.RIFT_TALK?.hasStory?.({ id: a.id, role: emp.role === 'chef' ? 'chef' : 'waiter' }, st)) {
              const sp = px(a.x, a.y);
              labels.push(() => glint(sp.x + 8, sp.y - 46, true, (emp.role === 'chef' ? 21 : 22) * 1.13));
            }
            if (kind === 'fetch' || kind === 'lead') {
              const wp = px(a.x, a.y);
              labels.push(() => { c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; atLabel(wp.x, wp.y - 122, () => c.fillText('🙋', wp.x, wp.y - 122)); });
            }
            if (reached && kind === 'greet') {
              const wp = px(a.x, a.y);
              labels.push(() => {
                c.font = 'bold 20px sans-serif'; c.textAlign = 'center';
                atLabel(wp.x, wp.y - 122, () => c.fillText('👋', wp.x, wp.y - 122));
              });
            }
          }
        }
        if (doorAt.size) {      // one sign for all who call guests in, over the first
          const out = [...doorAt].sort((a, b) => tasks[a].place - tasks[b].place), a = staffActors.get(out[0]), p = px(a.x, a.y);
          labels.push(() => atLabel(p.x, p.y - 150, () => drawLure(p.x, p.y - 150, global.RIFT_DATA.DOOR.work(out.map(u => tasks[u].skill)).lure)));
        }
        if (st.shout) {
          const a = st.shout.who === 'boss' ? chef : staffActors.get(st.shout.who);
          if (a && !outside(a) && !talking(a)) { const p = px(a.x, a.y); loud = [p.x, p.y - (a.loaded ? 196 : 128), st.shout.text]; }   // last of all: no guest's bubble covers it
        }
        // A finished dish waits on its stove until a waiter picks it up.
        for (const [uid, tk] of Object.entries(tasks)) {
          if (tk.kind !== 'deliver' || carried.has(tk.seat) || !tk.station) continue;
          const sp = px(tk.station.x + .5, tk.station.y + .5);
          objects.push({ z: tk.station.x + tk.station.y + 1.03, draw: () => food(plateOf(st.seats[tk.seat]), sp.x, sp.y - 44) });
        }
        // Where everyone stands, so the game gives each task to the nearest free worker.
        const pos = outside(chef) ? {} : { boss: { x: chef.x - .5, y: chef.y - .5 } };
        for (const [uid, a] of staffActors) if (!outside(a) || tasks[uid]?.kind === 'door') pos[uid] = { x: a.x - .5, y: a.y - .5 };
        const guests = {};
        for (const [uid, a] of floorActors) guests[uid] = { x: a.x - .5, y: a.y - .5 };
        on.staffFrame?.({ cook: cookAt, clean: cleanAt, door: doorAt, pos, guests });

        // A visiting trader walks in, waits just inside the door with a bubble, and walks out again.
        if (st.trader && traderActor?.uid !== st.trader.uid) {
          const start = sidewalkCorner();
          traderActor = { ...start, uid: st.trader.uid, ico: st.trader.ico, id: 7, back: true, flip: false, walk: 0, path: enterPath(start, dg.inTile, blocked) };
        } else if (!st.trader && traderActor) {
          traderActor.path = leavePath(traderActor, blocked, dg.exitPt); traderActor.role = 'trader';
          leaving.push(traderActor); traderActor = null;
        }
        if (traderActor) {
          const ta = traderActor;
          settle(ta);
          const here = advance(ta, dt * 3);
          ta.walk += dt * 12;
          if (here) { ta.back = false; ta.flip = dg.side === 'R'; }
          meet(ta, 'trader');
          objects.push({ z: ta.x + ta.y, draw: () => person(ta, !here, false, false, false, here) });
          const tp = px(ta.x, ta.y);
          labels.push(() => {
            c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
            atLabel(tp.x, tp.y - 128 - Math.abs(Math.sin(t * 3)) * 6, () => c.fillText(ta.ico + (here ? '💬' : ''), tp.x, tp.y - 128 - Math.abs(Math.sin(t * 3)) * 6));
          });
        }
        // Somebody with a quest (st.visitor): comes along the pavement, stops at the door and looks in. Whoever only passes (due.passing) walks
        // on. Else they take a free table if there is a picture of them sitting, or walk up to the counter; nobody tapped them in VISIT_WAIT
        // seconds: they go. Either way they come by again later.
        const due = st.visitor;
        const seatedHost = due?.direct ? (st.seats || []).findIndex(s => s && !s.me && s.spriteId === due.who) : -1;
        const directSpot = () => (bossAtCounter && counter) ? talkSpot(counter)
          : !outside(chef) ? nearestBeside(Math.floor(chef.x), Math.floor(chef.y), { x: dg.inTile[0] + .5, y: dg.inTile[1] + .5 })
          : counter ? talkSpot(counter) : dg.inTile;
        if (visitorActor && (seatedHost >= 0 || visitorActor.uid !== due?.uid) && !talking(visitorActor)) {
          visitorActor.path = leavePath(visitorActor, blocked, dg.exitPt); visitorActor.role = 'leave';
          leaving.push(visitorActor); visitorActor = null;
        }
        if (due?.direct && seatedHost < 0) {
          for (let i = leaving.length - 1; i >= 0; i--) if (leaving[i].uid === due.uid) leaving.splice(i, 1);
        }
        if (seatedHost < 0 && visitorActor && due?.direct && !visitorActor.direct && !talking(visitorActor)) {
          Object.assign(visitorActor, { stage: 'in', direct: true, passing: false, waited: 0, goal: '' });
        }
        if (seatedHost < 0 && !visitorActor && due && (due.direct || !leaving.some(a => a.uid === due.uid))) {
          if (due.direct) {
            const onScreen = crowd.find(w => w.id === due.who && (() => { const p = px(w.x, w.y); return p.x >= edge.left && p.x <= edge.right; })());
            const startPos = onScreen ? { x: onScreen.x, y: onScreen.y } : sidewalk(true)[0];
            visitorActor = { ...startPos, uid: due.uid, id: due.who, quest: due.quest, passing: false, direct: true, walk: 0, path: [], stage: 'in', waited: 0, flip: false, back: true, goal: '' };
          } else {
            const way = sidewalk(true);
            visitorActor = { ...way[0], uid: due.uid, id: due.who, quest: due.quest, passing: due.passing, walk: 0, path: way.slice(1), stage: 'come', waited: 0, flip: false, back: true };
          }
        }
        if (visitorActor) {
          const a = visitorActor, sits = SIT.includes(a.id) || SIT_LOOKS.includes(a.id) || SIT_WALKERS.includes(a.id), still = talking(a);
          const available = (_, i) => !st.seats?.[i] && !dirtySet.has(i);
          const pinned = tables[a.seatedAt] && available(null, a.seatedAt);
          const free = pinned ? a.seatedAt : sits ? tables.findIndex(available) : -1, tb = a.direct ? null : tables[free];
          let arrived = still ? !a.path.length : advance(a, dt * (a.direct ? 3.4 : 2.6));
          if (a.stage === 'come' && arrived && !still) { a.stage = 'look'; a.pause = 2; }
          if (a.stage === 'look') {
            a.back = true; a.flip = dg.side === 'L';
            if (!still && (a.pause -= dt) <= 0) {
              a.stage = a.passing ? 'on' : 'in';
              if (a.passing) { a.path = sidewalk(false).reverse().slice(1); a.back = false; a.flip = dg.side === 'R'; }
            }
            arrived = false;
          }
          if (a.stage === 'on' && arrived && !a.path.length) { on.visitorLeft?.(); visitorActor = null; }
          const tile = a.direct ? directSpot() : tb ? beside(tb.gx, tb.gy, tb.seat) : counter ? talkSpot(counter) : dg.inTile, goal = (a.direct ? 'd' : tb ? 't' : 'c') + tile;
          if (a.stage === 'in' && !still && (moved || doorMoved || a.goal !== goal)) {
            a.goal = goal;
            a.path = [...(outside(a) ? enterPath(a, tile, blocked) : route(inside(a), tile, blocked)), ...(tb ? [{ ...tb.spot }] : [])];
            arrived = false;
          }
          const there = a.stage === 'in' && arrived, sitting = there && !!tb;
          a.seatedAt = sitting ? free : -1;
          if (there) {
            if (sitting) [, , a.back, a.flip] = tb.seat;
            else if (a.direct) faceTarget(a, Math.floor(chef.x), Math.floor(chef.y));
            else if (counter) { const dx = counter.x + .5 - a.x, dy = counter.y + .5 - a.y; a.back = dx < -.4 || dy < -.4; a.flip = dx < -.4 || dy > .4; }
            if (!still && (a.waited += dt) > VISIT_WAIT) on.visitorLeft?.();
          }
          const walking = !still && !there && a.stage !== 'look';
          if (walking) a.walk += dt * 12;
          meet(a, 'visitor');
          objects.push({ z: a.x + a.y, draw: () => person(a, walking && !reduced, sitting, false, false, !walking && !sitting) });
          if (sitting && a.back) objects.push({ z: a.x + a.y - .03, draw: () => farFoot(a) });   // under the stool, as for a guest
          const vp = px(a.x, a.y);
          labels.push(() => glint(vp.x + 9, vp.y - (sitting ? 44 : 48)));
          if (a.direct && !still) labels.push(() => directMark(vp.x, vp.y - (sitting ? 116 : 128), there && a));
        }
        on.kitchenFrame(home || st.hasFullStaff, stove, bossReadyAtCounter, cleanIdx);

        // Outdoor Queue on sidewalk (FIFO: front enters doorway, line behind walks forward)
        const seats = st.seats || [];
        const qList = st.queue || [];
        const activeQUids = new Set(qList.map((q, qi) => q.uid || ('q_' + qi)));
        const handoffFromQueue = new Map();
        const seatUids = new Set(seats.filter(Boolean).map(s => s.uid).filter(Boolean));
        const floorList = st.guests || [], floorUids = new Set(floorList.map(g => g.uid));
        for (const [uid, qa] of queueActors) {
          if (!activeQUids.has(uid)) {
            queueActors.delete(uid);
            if (seatUids.has(uid) || floorUids.has(uid)) handoffFromQueue.set(uid, qa);
            else {
              qa.path = sidewalkPath(qa, farLeft(WALK)); qa.role = 'angry';
              leaving.push(qa);
            }
          }
        }
        for (const [uid, fa] of floorActors) {
          if (floorUids.has(uid) || seatUids.has(uid)) continue;             // a seated guest is taken over below
          floorActors.delete(uid);
          if (activeQUids.has(uid)) queueActors.set(uid, { ...fa, slot: -1 });
          else {
            fa.path = [...leavePath(fa, blocked), ...sidewalk(!fa.fromLeft).reverse()]; fa.role = 'angry';
            leaving.push(fa);
          }
        }
        qList.forEach((q, qi) => {
          const uid = q.uid || ('q_' + qi);
          const slot = dg.side === 'R' ? { x: COLS + WALK, y: dg.pos + 0.85 + qi * 0.72 } : { x: dg.pos + 0.85 + qi * 0.72, y: ROWS + WALK };
          let qa = queueActors.get(uid);
          if (!qa) {
            const start = sidewalkCorner();
            qa = { ...start, id: q.spriteId ?? (q.isDark ? DARK : GUESTS[qi % GUESTS.length]), back: true, flip: dg.side === 'L', walk: 0, path: sidewalkPath(start, slot), slot: qi };
            queueActors.set(uid, qa); settle(qa);
          } else if (qa.slot !== qi || doorMoved) {
            qa.slot = qi;
            qa.path = sidewalkPath(qa, slot);
          }
          const qStill = advance(qa, dt * 3.0);
          qa.walk += dt * 12;
          if (qStill) { qa.back = true; qa.flip = dg.side === 'L'; }
          const qp = px(qa.x, qa.y);
          meet(qa, 'queue');
          objects.push({ z: qa.x + qa.y, draw: () => person(qa, !qStill, false, false, false, qStill) });
          labels.push(() => drawMiniPatience(qp.x, qp.y - 120, q.patienceLeft, q.patienceMax, doorAt.size && q.patienceLeft < q.patienceMax));
          if (q.special) labels.push(() => specialTag(q, qp.x, qp.y));
        });

        // A guest from the street: someone of the passing crowd turns to the door, else a new face comes along the pavement.
        const newcomer = g => {
          const fromLeft = serial++ % 2 === 0;
          const onDoorStreet = w => talking(w) ? false : dg.side === 'R'
            ? (w.x >= COLS + 1 && w.x < COLS + 4.5 && w.y > 0 && w.y < ROWS + 3)
            : (w.y >= ROWS + 1 && w.y < ROWS + 4.5 && w.x > 0 && w.x < COLS + 3);
          const pick = !g.isDark && !g.me && !g.special && crowd.length && crowd.filter(w => GUESTS.includes(w.id) && onDoorStreet(w)).sort((a,b)=>Number(b.pause>0)-Number(a.pause>0)).find(w=>Math.random() < (w.pause>0 ? .94 : .55)+(st.frontLure || 0));
          if (pick) {
            const way = street(...LANES[pick.lane]), a = { x: pick.x, y: pick.y, fromLeft, id: g.spriteId = pick.id, walk: pick.walk, path: [] };
            Object.assign(pick, way[0], { path: way.slice(1), considered: false, pause: 0 });
            return a;
          }
          return { ...sidewalk(fromLeft)[0], fromLeft, id: g.spriteId ?? (g.isDark ? DARK : GUESTS[serial % GUESTS.length]), walk: 0, path: [] };
        };
        // The player as a guest of another diner keeps their own look all the way and carries a small sign right above the head.
        // Whatever else belongs over that head (patience, thoughts, the order) moves up by SIGN_ROOM.
        const itsMe = (a, look = a.id) => { a.me = true; a.id = look; mySign = px(a.x, a.y); };
        // While waiting for a table the player stands clear of the door, where everybody else walks, and in full sight:
        // not behind the door frame or behind furniture, or the sign would seem to belong to the guest next to them.
        const waitTile = () => {
          const [x0, y0] = dg.inTile, stools = new Set(tables.map(tb => (tb.gx + tb.seat[0]) + ',' + (tb.gy + tb.seat[1])));
          const far = ([x, y]) => Math.abs(x - x0) + Math.abs(y - y0), open = [];
          const doorX = px(...dg.mid).x, hidden = ([x, y]) => (Math.abs(px(x + .5, y + .5).x - doorX) < 110 ? 12 : 0) + 4 * [[1, 1], [1, 0], [0, 1]].filter(([dx, dy]) => blocked.has((y + dy) * COLS + x + dx) && x + dx < COLS).length;
          for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (usable(x, y) && !stools.has(x + ',' + y) && far([x, y]) > 1) open.push([x, y]);
          return open.map(tile => [route(dg.inTile, tile, blocked).length, tile, hidden(tile)]).filter(([steps]) => steps > 2).sort((a, b) => a[0] + a[2] - b[0] - b[2])[0]?.[1] || dg.inTile;
        };
        // Guests on their feet: the first to touch an empty table gets it, the others turn away or stand and wait.
        for (const g of [...floorList]) {
          let a = floorActors.get(g.uid);
          if (!a) {
            const late = g.phase !== 'walking' || g.elapsed > 3;               // came in while nobody was looking
            a = { ...(handoffFromQueue.get(g.uid) || newcomer(g)), goal: '' };
            if (late && outside(a)) Object.assign(a, dg.inPt);
            floorActors.set(g.uid, a);
          }
          meet(a, g.me ? 'me' : g.waited ? 'inside' : 'walk');
          if (g.phase !== 'escort') a.led = false;
          const tb = g.phase === 'walking' ? tables[g.target] : null;
          const goal = g.phase + (tb ? g.target : '') + (a.led ? 'led' : '');
          if (a.goal !== goal || moved || doorMoved) {
            a.goal = goal;
            if (tb) {
              const side = [tb.gx + tb.seat[0], tb.gy + tb.seat[1]], near = usable(...side) ? side : beside(tb.gx, tb.gy);
              a.path = [...(outside(a) ? enterPath(a, near, blocked) : route(inside(a), near, blocked)), tb.spot];
            } else if (a.led) a.path = leavePath(a, blocked);
            else if (g.me) { const tile = waitTile(); a.path = outside(a) ? enterPath(a, tile, blocked) : route(inside(a), tile, blocked); }
            else a.path = outside(a) ? enterPath(a, dg.inTile, blocked) : [];    // waits right where they stand
          }
          settle(a);
          const still = advance(a, dt * (outside(a) ? 4 : 3.2));
          a.walk += dt * 13;
          objects.push({ z: a.x + a.y, draw: () => person(a, !still, false, false, false, still) });
          if (g.me) { itsMe(a, g.spriteId); if (still && !tb) a.back = false; }      // waits with the face to us
          if (g.special) { const sp = px(a.x, a.y); labels.push(() => specialTag(g, sp.x, sp.y)); }
          if (g.waited && g.phase !== 'escort') {
            const gp = px(a.x, a.y);
            labels.push(() => drawMiniPatience(gp.x, gp.y - 122 - (g.me ? SIGN_ROOM : 0), g.patienceLeft, g.patienceMax));
          }
          if (still && tb) on.touchTable?.(g.uid);
          else if (still && a.led) on.escortDone?.(g.uid);
        }

        // Seated Guests & Handoff to Checkout Queue
        const coList = [...(st.receipts||[]), ...(st.checkoutQueue||[])];
        const coByUid = new Map(coList.map((co, ci) => [co.uid || ('co_' + ci), co]));
        for (const [i, a] of actors) if (a.seat !== seats[i] || !tables[i]) {
          actors.delete(i);
          const sUid = a.seat?.uid;
          if (sUid && coByUid.has(sUid)) {
            a.goal = '';
            checkoutActors.set(sUid, a);
          } else {
            a.path = [...leavePath(a, blocked), ...sidewalk(!a.fromLeft).reverse()]; a.role = a.me ? 'me' : 'angry';
            leaving.push(a);
          }
        }
        for (let i = 0; i < seats.length; i++) {
          const seat = seats[i], tb = tables[i];
          if (!seat || !tb) continue;
          let a = actors.get(i);
          const spot = tb.spot;
          if (!a) {
            const walked = floorActors.get(seat.uid);
            floorActors.delete(seat.uid);
            if (walked) a = { ...walked, seat, fresh: Math.abs(walked.x - spot.x) + Math.abs(walked.y - spot.y) > .1 };
            else if (seat.phase !== 'entering') a = { ...newcomer(seat), ...spot, seat, path: [], fresh: false, said: warm && ['cooking', 'delivering'].includes(seat.phase) ? 2.8 : 0 };   // sat down, and perhaps ordered, while nobody was looking
            else a = { ...(handoffFromQueue.get(seat.uid) || newcomer(seat)), seat, fresh: true };
            actors.set(i, a);
          }
          if (a.fresh || moved || doorMoved) {
            const side = [tb.gx + tb.seat[0], tb.gy + tb.seat[1]], near = usable(...side) ? side : beside(tb.gx, tb.gy);
            a.path = outside(a) ? [...enterPath(a, near, blocked), spot] : [...route(inside(a), near, blocked), spot];
            a.fresh = false;
          }
          settle(a);
          a.quest = (seatedHost === i) ? due.quest : null;
          meet(a, seat.me ? 'me' : seatRole(seat), { dish: seat.dishName, price: seat.price });
          const seated = advance(a, dt * (outside(a) ? 4 : 3.2));
          a.walk += dt * 13;
          if (seated) { a.back = tb.seat[2]; a.flip = tb.seat[3]; a.sat = (a.sat || 0) + dt; }
          objects.push({ z: a.x + a.y, draw: () => person(a, !seated, seated, false, seated && seat.phase === 'eating') });
          if (seated && a.back) objects.push({ z: a.x + a.y - .03, draw: () => farFoot(a, seat.phase === 'eating') });   // under the stool (-.02)
          if (seat.me) itsMe(a, seat.spriteId);
          if (seat.special) { const sp = px(a.x, a.y); labels.push(() => specialTag(seat, sp.x, sp.y)); }
          if (seated && seatedHost === i) {
            const gp = px(a.x, a.y);
            labels.push(() => glint(gp.x + 8, gp.y - 42, false));
            if (!talking(a)) labels.push(() => directMark(gp.x, gp.y - 118, a));
          } else if (seated && !st.editMode && !seat.me && !talking(a) && global.RIFT_TALK?.hasStory?.({ id: a.id, role: seatRole(seat) }, st)) {
            const gp = px(a.x, a.y);
            labels.push(() => glint(gp.x + 8, gp.y - 42, true, a.id * 1.13));
          }
          if (seated) {
            const p = px(tb.gx + .5, tb.gy + .5), head = px(a.x, a.y);
            if (seat.me) head.y -= SIGN_ROOM;
            if (seat.phase === 'entering' && !seat.arrived) on.seated(i);
            if (!hasWaiterOnDuty && i === del && still && seat === st.job) {
              on.serveDish(seat);
              carrying = false;
              returning = true;
            }
            const waiting = seat.phase === 'cooking' || seat.phase === 'delivering';
            if (waiting) a.said = (a.said || 0) + dt;                    // the call comes with the order, not with sitting down
            if (waiting && a.said < 2.8 && !talking(a)) orders.push([head.x, head.y - 134, seat.dishName]);
            if (seat.phase === 'thinking' && seat.elapsed > 0) labels.push(() => ponder(head.x, head.y - 124));
            if (seat.phase === 'eating') {
              const plate = plateOf(seat); eaten.set(i, plate);
              objects.push({ z: tb.gx + tb.gy + 1.01, draw: () => food(plate, p.x, p.y - tb.top + 6) });
              if (seat.tasteResult && seat.elapsed < 3) {
                labels.push(() => {
                  c.font = 'bold 26px sans-serif'; c.textAlign = 'center';
                  atLabel(head.x, head.y - 126, () => c.fillText({ love: '❤️', meh: '😐' }[seat.tasteResult] || '🤮', head.x, head.y - 126));
                });
              }
            }
            else if (seat.phase === 'cooking' || seat.phase === 'delivering') labels.push(() => {
              drawMiniPatience(head.x, head.y - 126, seat.patienceLeft, seat.patienceMax);
            });
          }
        }
        // Checkout Queue walking smoothly to Counter & out the door after paying
        for (const [uid, ca] of checkoutActors) {
          if (!coByUid.has(uid)) {
            checkoutActors.delete(uid);
            ca.path = [...leavePath(ca, blocked), ...sidewalk(!ca.fromLeft).reverse()];
            leaving.push(ca);
          }
        }
        // Guests pay at whichever side of the counter is nearest, never on the cashier tile; a busy side counts as farther.
        const custCounterList = counter ? customerCounterTiles(counter) : [[COLS - 1, 1]];
        const listKey = custCounterList.join(';'), onTile = new Map();
        const pickCounter = from => {
          let best = custCounterList[0], cost = Infinity;
          for (const t of custCounterList) {
            const c2 = (onTile.get(t.join()) || 0) * 4 + (from ? (route(from, t, blocked).length || 99) : 0);
            if (c2 < cost) { cost = c2; best = t; }
          }
          return best;
        };
        coList.forEach((co, ci) => {
          const uid = co.uid || ('co_' + ci);
          let ca = checkoutActors.get(uid);
          if (ca && (!ca.ct || ca.ctKey !== listKey)) { ca.ct = pickCounter(inside(ca)); ca.ctKey = listKey; ca.ahead = undefined; }
          const ct = ca?.ct || pickCounter(null);
          const waiting = onTile.get(ct.join()) || 0;
          onTile.set(ct.join(), waiting + 1);
          const slot = co.payText && ca?.ahead !== undefined ? ca.ahead : waiting;
          const offset = Math.min(.28, slot * .16);
          const spot = { x: ct[0]+.5+offset, y: ct[1]+.5+offset };
          if (!ca) {
            ca = { x: ct[0] + 0.5, y: ct[1] + 0.5, id: co.spriteId ?? (co.isDark ? DARK : GUESTS[ci % GUESTS.length]), back: true, flip: false, walk: 0, path: [spot], goal: '', ct, ctKey: listKey };
            checkoutActors.set(uid, ca);
          }
          ca.ahead = slot;
          const gKey = ct.join(',') + ':' + slot;
          if (moved || doorMoved || ca.goal !== gKey) {
            ca.goal = gKey;
            ca.path = [...(outside(ca) ? enterPath(ca, ct, blocked) : route(inside(ca), ct, blocked)), spot];
          }
          settle(ca);
          const cStill = advance(ca, dt * 3.2);
          ca.walk += dt * 12;
          if (cStill) {
            if(!co.payText) on.atCounter?.(co.uid);
            if (counter) {
              const dx = counter.x - ct[0], dy = counter.y - ct[1];
              ca.back = dx < 0 || dy < 0; ca.flip = dx < 0 || dy > 0;
            }
          }
          const cp = px(ca.x, ca.y);
          meet(ca, co.payText ? 'leave' : 'pay', { dish: co.dishName, price: co.price ?? co.pay });
          objects.push({ z: ca.x + ca.y, draw: () => person(ca, !cStill, false, false, false, cStill) });
          if (co.special) labels.push(() => specialTag(co, cp.x, cp.y));
          labels.push(() => {
            drawMiniPatience(cp.x, cp.y - 122, co.patienceLeft, co.patienceMax);
            c.textAlign = 'center';
            c.drawImage(images.icons, 0, 192, 96, 96, cp.x - 14, cp.y - 152, 28, 28);
            if (co.payText) atLabel(cp.x, cp.y - 154, () => {
              c.font = 'bold 22px sans-serif';
              c.lineWidth = 4; c.strokeStyle = '#1a1216';
              c.strokeText(co.payText, cp.x, cp.y - 154);
              c.fillStyle = co.payColor || '#ffe066';
              c.fillText(co.payText, cp.x, cp.y - 154);
            });
          });
        });

        for (let i = leaving.length - 1; i >= 0; i--) {
          const a = leaving[i];
          const stay = telling(a) ? stopOutside(a, dg) : talking(a);
          if (!stay) a.walk += dt * 13;
          if (!stay && advance(a, dt * 3)) { leaving.splice(i, 1); continue; }
          meet(a, a.role || 'leave');
          objects.push({ z: a.x + a.y, draw: () => person(a, !stay) });
          if (a.me) itsMe(a);
        }
      }

      if (st.editMode && (st.aim === 'floor' || st.draft?.both)) {
        c.lineWidth = 2;
        // With a piece in hand, only the pieces of its own layer take a cell: a rug goes under a table, a table onto a rug.
        const inHand = st.draft?.kind === 'floor' ? isRug(st.draft) : null, layer = n => n.uid !== 'draft' && (inHand === null || isRug(n) === inHand);
        for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++) {
          const p = px(gx, gy), hot = pressed && pressed[0] === gx && pressed[1] === gy;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + A, p.y + B); c.lineTo(p.x, p.y + 2 * B); c.lineTo(p.x - A, p.y + B); c.closePath();
          const held = isFloorDraft(st.draft) && covers(st.draft,gx,gy);
          c.fillStyle = held ? st.draft.ok ? 'rgba(98,232,128,.85)' : 'rgba(255,74,74,.85)' : hot ? 'rgba(255,196,84,.75)' : layout.some(n => layer(n) && covers(n,gx,gy)) ? 'rgba(255,122,107,.38)' : 'rgba(99,217,200,.2)';
          c.fill(); c.strokeStyle = 'rgba(74,44,34,.55)'; c.stroke();
        }
      }
      if (st.editMode) {
        for (const [role, p] of Object.entries(st.posts || {})) {
          if (!p || (flying && st.draft?.kind === 'post' && st.draft.role === role)) continue;
          const base = role.replace(/\d+$/, ''), nth = role.slice(base.length);
          if (!POST_META[base]) continue;
          const [lbl0, col, sid] = POST_META[base], lbl = nth ? lbl0 + ' ' + nth : lbl0;
          const pt = px(p.x + .5, p.y + .5);
          const [bk, fl] = POST_FACING[p.rot || 0];
          objects.push({ z: p.x + p.y + .8, draw() {
            c.save(); c.globalAlpha = .72;
            person({ x: p.x + .5, y: p.y + .5, id: sid, back: bk, flip: fl, walk: 0 }, false, false, false, false, false);
            c.restore();
            c.font = 'bold 17px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#1a1216';
            atLabel(pt.x, pt.y - 108, () => { c.strokeText(lbl, pt.x, pt.y - 108); c.fillStyle = col; c.fillText(lbl, pt.x, pt.y - 108); });
          } });
        }
      }
      if (st.editMode && (st.draft?.kind === 'door' || st.aim === 'outdoor')) {
        const pL0 = px(0, ROWS), pC = px(COLS, ROWS), pR0 = px(COLS, 0);
        c.save();
        c.strokeStyle = st.draft?.kind === 'door' ? '#42ffea' : 'rgba(128,222,209,0.55)';
        c.lineWidth = st.draft?.kind === 'door' ? 5 : 3;
        c.setLineDash([10, 6]);
        c.beginPath(); c.moveTo(pL0.x, pL0.y); c.lineTo(pC.x, pC.y); c.lineTo(pR0.x, pR0.y); c.stroke();
        c.setLineDash([]);
        if (st.draft?.kind === 'door') {
          const dp = px(...dg.mid);
          c.fillStyle = 'rgba(66,255,234,0.92)'; c.strokeStyle = '#182430'; c.lineWidth = 3;
          c.beginPath(); c.arc(dp.x, dp.y - 12, 11, 0, Math.PI * 2); c.fill(); c.stroke();
        }
        c.restore();
      }
      if (st.editMode && st.draft && (st.draft.kind === 'floor' || st.draft.kind === 'outdoor')) {
        const dRot = ((st.draft.rot || 0) % 4 + 4) % 4;
        const [fx, fy] = COUNTER_BACK[(dRot + 2) % 4];
        const cp = floorCenter(st.draft);
        const fp = {x:cp.x+(fx-fy)*A*.48,y:cp.y+(fx+fy)*B*.48};
        c.save();
        c.strokeStyle = '#ffe066'; c.lineWidth = 3.5;
        c.beginPath(); c.moveTo(cp.x, cp.y + 10); c.lineTo(fp.x, fp.y + 10); c.stroke();
        c.fillStyle = '#ffe066';
        c.beginPath(); c.arc(fp.x, fp.y + 10, 5, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      // In build mode the cashier tile behind the counter is always marked, so the player sees why nothing can stand there.
      // So is the tile in front of each stove. It may be covered: the cook then takes another side, and the stove itself is marked red.
      const cashNode = st.draft?.id === 'f_counter' ? st.draft : counter, isStove = n => st.furnitureMap[n.id]?.cat === 'stove';
      const marks = !st.editMode ? [] : [
        ...(cashNode ? [[cashNode, global.RIFT_DATA.cashierTile(cashNode), _t('🧾 收银位')]] : []),
        ...layout.filter(isStove).map(n => { const at = global.RIFT_DATA.stoveTile(n), ok = cookable(at.x, at.y); return [n, ok ? at : n, ok ? _t('🍳 操作位') : _t('🍳 正面被挡'), !ok]; })];
      for (const [node, { x: tx, y: ty }, text, bad] of marks) if (node.x >= 0) {
        if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) {
          const bp = px(tx, ty);
          c.save();
          c.beginPath(); c.moveTo(bp.x, bp.y); c.lineTo(bp.x + A, bp.y + B); c.lineTo(bp.x, bp.y + 2 * B); c.lineTo(bp.x - A, bp.y + B); c.closePath();
          c.fillStyle = bad ? 'rgba(235,90,90,0.5)' : 'rgba(240,168,75,0.45)'; c.fill();
          c.restore();
          labels.push(() => {                              // text on top, so the counter never hides it
            c.font = 'bold 16px sans-serif'; c.textAlign = 'center';
            c.lineWidth = 4; c.strokeStyle = '#1a1216'; c.strokeText(text, bp.x, bp.y + B + 6);
            c.fillStyle = '#ffe9b0'; c.fillText(text, bp.x, bp.y + B + 6);
          });
        }
      }
      if (st.editMode && (st.aim === 'outdoor' || st.draft?.both)) {
        c.lineWidth = 2;
        const outItems = front?.items || [];
        for (let gy = 0; gy <= ROWS; gy++) for (let gx = 0; gx <= COLS; gx++) {
          if (!isOutdoorTile(gx, gy, front)) continue;
          const p = px(gx, gy), hot = pressed && pressed[0] === 'O' && pressed[1] === gx && pressed[2] === gy;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + A, p.y + B); c.lineTo(p.x, p.y + 2 * B); c.lineTo(p.x - A, p.y + B); c.closePath();
          const held = st.draft?.kind === 'outdoor' && st.draft.x === gx && st.draft.y === gy;
          const used = outItems.some(n => n.x === gx && n.y === gy);
          c.fillStyle = held ? st.draft.ok ? 'rgba(98,232,128,.85)' : 'rgba(255,74,74,.85)' : hot ? 'rgba(255,196,84,.75)' : used ? 'rgba(255,122,107,.38)' : 'rgba(99,217,200,.24)';
          c.fill(); c.strokeStyle = 'rgba(74,44,34,.55)'; c.stroke();
        }
      }
      if (st.editMode && st.aim === 'wall') for (const [side, wide] of [['L', ROWS], ['R', COLS]]) for (let s = 0; s < wide; s++) {
        const a = side === 'R' ? px(s, 0) : px(0, s), b = side === 'R' ? px(s + 1, 0) : px(0, s + 1), hot = pressed && pressed[0] === side && pressed[1] === s;
        const used = look.items.some(n => n.side === side && s >= n.slot && s < n.slot + ART[n.id].wide);
        c.beginPath(); c.moveTo(a.x, a.y - 168); c.lineTo(b.x, b.y - 168); c.lineTo(b.x, b.y - 42); c.lineTo(a.x, a.y - 42); c.closePath();
        const held = st.draft?.kind === 'wall' && st.draft.side === side && s >= st.draft.slot && s < st.draft.slot + ART[st.draft.id].wide;
        c.fillStyle = held ? st.draft.ok ? 'rgba(98,232,128,.4)' : 'rgba(255,74,74,.5)' : hot ? 'rgba(255,196,84,.6)' : used ? 'rgba(255,122,107,.25)' : 'rgba(99,217,200,.14)'; c.fill();
        c.strokeStyle = 'rgba(74,44,34,.5)'; c.lineWidth = 2; c.stroke();
      }
      objects.sort((a, b) => a.z - b.z).forEach(o => o.draw());
      shadeScene(light,lights,st.editMode);
      if (flying) {
        const { kind, id, side, rot, role } = st.draft;
        if (kind === 'post') {
          const [lbl, col] = POST_META[role];
          c.fillStyle = col; c.strokeStyle = '#4a2c22'; c.lineWidth = 3;
          c.beginPath(); c.ellipse(air.x, air.y, 26, 14, 0, 0, Math.PI * 2); c.fill(); c.stroke();
          c.font = 'bold 18px sans-serif'; c.textAlign = 'center';
          c.fillStyle = '#fff'; c.fillText(lbl, air.x, air.y - 22);
        } else if (kind === 'outdoor') {
          drawOutdoorItem(id, air.x, air.y, rot || 0, 1);
        } else if (kind === 'floor') {
          drawFurn4(id,air.x,air.y,rot);
        } else {
          const art = ART[id], w = art.wide > 1 ? 95 : 52;
          if (id === 'w_puffer') drawPuffer(c, side === 'R', air.x, air.y);     // the same picture and size as on the wall, unsheared
          else {
            c.save(); c.transform(1, side === 'L' ? -.5 : .5, 0, 1, air.x + (art.wide > 1 ? side === 'L' ? -25 : 25 : 0), air.y);
            c.drawImage(images.wallart, art.i % 4 * 200, Math.floor(art.i / 4) * 200, 200, 200, -w / 2, -w / 2, w, w); c.restore();
          }
        }
      }
      if (st.editMode && st.draft) {
        const p = air || draftPoint(st.draft);
        on.follow(((p.x - CX) * zoom + CX + pan.x) / W, ((p.y + (isFloorDraft(st.draft) ? 40 : 90) - CY) * zoom + CY + pan.y) / H, !!air);
      }
      labels.forEach(draw => draw());
      if (mySign) atLabel(mySign.x, mySign.y - 107, () => signMe(mySign));
      // Bubbles that would cover each other are stacked upward.
      const taken = loud ? [[loud[0], loud[1]], [loud[0], loud[1] - 30]] : [];
      for (const [x, y, name] of orders.sort((a, b) => b[1] - a[1])) {
        let top = y;
        const half = Math.min(164, (Array.from(String(name || '')).length + 5) * 12.5 + 14);
        const onSign = () => mySign && Math.abs(mySign.x - x) < (half + 26)*labelScale() && top + 9*labelScale() > mySign.y - 107 - 50*labelScale() && top - 44*labelScale() < mySign.y - 107 + 3*labelScale();   // nobody's order hides our sign
        while (onSign() || taken.some(([tx, ty]) => Math.abs(tx - x) < 300*labelScale() && Math.abs(ty - top) < 48*labelScale())) top -= 6;
        taken.push([x, top]); atLabel(x, top, () => speak(x, top, name));
      }
      if (loud) atLabel(loud[0], loud[1], () => shoutOut(...loud));

      if (!st.editMode) warm = false;
      const pops = st.popups || [];
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i], age = (Date.now() - p.born) / 1000, tb = tables[p.seatIdx];
        if (age > 2.2 || !tb) { pops.splice(i, 1); continue; }
        const at = px(tb.gx + .5, tb.gy + .5);
        c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
        const half = (c.measureText(p.text).width / 2 + 6)*labelScale(), x = clamp(at.x, view[0] + half, view[1] - half), y = (st.seats?.[p.seatIdx]?.me ? Math.min(at.y - 150, px(tb.spot.x, tb.spot.y).y - 196) : at.y - 150) - age * 30;
        atLabel(x, y, () => {
          c.lineWidth = 6; c.strokeStyle = '#4a2c22'; c.strokeText(p.text, x, y);
          c.fillStyle = p.color || '#ffe08a'; c.fillText(p.text, x, y);
        });
      }
      if (st.editMode) hush();
      else for (const { a } of folk) if (talking(a) && clock >= a.talk.from) talkBubble(a);
    }
    ready.then(() => { if (!stopped && !paused && !raf) raf = requestAnimationFrame(frame); });
    return { get visitorSeat() { return !paused && !stopped ? visitorActor?.seatedAt : undefined; }, get closeUp() { return building && zoom > fit * 1.15; }, get telling() { return folk.some(f => telling(f.a)); }, active(on) {               // a hidden diner draws nothing, so other screens get the whole frame
      if (paused === !on) return;
      paused = !on;
      if (paused) { hush(); cancelAnimationFrame(raf); raf = 0; } else if (!stopped && !raf) { previous = -1; raf = requestAnimationFrame(frame); }
    }, carry(x, y) {              // a piece pulled in from the catalogue
      if (x === null) { air = held = null; return; }
      hold(x, y, 0, -lift());
    }, beside(e) {                // a finger on the keys next to the piece can be one of the two that zoom
      ({ pointerdown: x => down(x, true), pointermove: move, pointerup: up, pointercancel: cancel })[e.type]?.(e);
    }, destroy() {
      stopped = true; cancelAnimationFrame(raf);
      for (const [name, fn] of Object.entries(listeners)) canvas.removeEventListener(name, fn);
    } };
  }
  global.RIFT_SCENE = { drawCoverArt, refreshArt, createRestaurantRenderer, setSize, HANDS, W, get H() { return H; }, ready, tileAt, wallAt, px, route };
})(window);
