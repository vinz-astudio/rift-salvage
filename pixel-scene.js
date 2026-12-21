// 16-bit Pixel Art Renderer for Wasteland Rift Bistro (scrap-mech palette & #141019 outline)
(function (global) {
  const OUTLINE = '#141019';
  const COLS = 8;
  const ROWS = 6;
  const TILE_W = 40;
  const TILE_H = 32;
  const OFFSET_Y = 44; // top wall height

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function outlinedBox(ctx, x, y, w, h, fill, hi) {
    px(ctx, x, y, w, h, OUTLINE);
    px(ctx, x + 1, y + 1, w - 2, h - 2, fill);
    if (hi) px(ctx, x + 1, y + 1, w - 2, 2, hi);
  }

  function drawCoverArt(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let t = 0;
    let rafId = null;
    let stopped = false;

    function frame() {
      if (stopped) return;
      t += 0.04;
      const W = canvas.width = 320;
      const H = canvas.height = 480;
      ctx.imageSmoothingEnabled = false;

      // Sky gradient (banded pixel sky)
      const skyBands = ['#0d0f1a', '#14182b', '#1c223b', '#262b47', '#32304d'];
      for (let i = 0; i < skyBands.length; i++) {
        px(ctx, 0, i * 48, W, 49, skyBands[i]);
      }

      // Dimensional Rift in sky
      const pulse = Math.sin(t * 2) * 3;
      px(ctx, 118, 42, 84, 52, '#2d1c4d');
      px(ctx, 126, 48, 68, 40, '#5a3299');
      px(ctx, 138, 54, 44, 28, '#3ec7cf');
      px(ctx, 148 + pulse * 0.4, 60, 24, 16, '#c8fbff');
      // Rift stars / sparks
      for (let i = 0; i < 14; i++) {
        const sx = (i * 53 + Math.floor(t * 8)) % W;
        const sy = 16 + ((i * 37) % 140);
        px(ctx, sx, sy, 2, 2, i % 2 === 0 ? '#57d8dc' : '#ffb648');
      }

      // Distant wasteland ruins silhouette
      const ruins = [[0,180,55,60],[50,165,42,75],[95,192,48,48],[205,172,50,68],[258,158,62,82]];
      for (const [rx, ry, rw, rh] of ruins) {
        px(ctx, rx, ry, rw, rh, '#131722');
        px(ctx, rx + 6, ry + 8, 6, 8, '#ffb64833');
      }

      // Ground
      px(ctx, 0, 240, W, 240, '#181c24');
      for (let gx = 0; gx < W; gx += 16) {
        px(ctx, gx, 242, 14, 4, '#242a36');
      }

      // Diner Building (16-bit scrap metal shack)
      outlinedBox(ctx, 36, 178, 248, 136, '#2e3542', '#475163');
      // Corrugated roof
      outlinedBox(ctx, 28, 164, 264, 20, '#4a3529', '#70503e');
      for (let x = 34; x < 284; x += 12) {
        px(ctx, x, 166, 4, 16, '#2b1e17');
      }

      // Chimney + rising pixel steam
      outlinedBox(ctx, 224, 132, 24, 34, '#3d4552', '#5b6678');
      for (let s = 0; s < 4; s++) {
        const sy = 122 - ((t * 18 + s * 16) % 52);
        const sx = 230 + Math.sin(t * 2 + s) * 6;
        const sz = 8 + s * 2;
        px(ctx, sx, sy, sz, sz, 'rgba(210, 225, 240, 0.35)');
      }

      // Neon Sign on roof
      const neonOn = Math.sin(t * 5) > -0.85;
      outlinedBox(ctx, 88, 136, 128, 26, '#141926', '#2c364f');
      px(ctx, 92, 140, 120, 18, neonOn ? '#183a47' : '#141820');
      if (neonOn) {
        px(ctx, 96, 144, 112, 3, '#57d8dc');
        px(ctx, 96, 151, 86, 3, '#ffb648');
      }

      // Glowing Diner Windows + Door
      outlinedBox(ctx, 52, 212, 74, 52, '#3d2817', '#634328');
      px(ctx, 56, 216, 66, 44, '#f0a84b');
      px(ctx, 60, 220, 58, 36, '#ffd27d');
      // Silhouette chef inside window
      px(ctx, 82, 234, 14, 22, '#2a2230');
      px(ctx, 84, 224, 10, 10, '#fff2d6');

      outlinedBox(ctx, 194, 212, 74, 52, '#3d2817', '#634328');
      px(ctx, 198, 216, 66, 44, '#387d85');
      px(ctx, 202, 220, 58, 36, '#57d8dc');

      // Entrance Door
      outlinedBox(ctx, 140, 224, 40, 90, '#4d3a2c', '#735843');
      px(ctx, 146, 232, 28, 34, '#f0a84b');
      px(ctx, 172, 272, 4, 6, '#ffd27d');

      // Welcome mat & pixel puddle reflection
      px(ctx, 136, 314, 48, 8, '#6e3232');
      px(ctx, 58, 336, 92, 10, 'rgba(87,216,220,0.22)');
      px(ctx, 174, 346, 84, 8, 'rgba(240,168,75,0.20)');

      rafId = requestAnimationFrame(frame);
    }
    frame();
    return () => { stopped = true; if (rafId) cancelAnimationFrame(rafId); };
  }

  function drawFurnitureSprite(ctx, item, x, y) {
    const id = item.id;
    const cat = item.cat;
    // Base shadow
    px(ctx, x + 4, y + 24, 32, 6, 'rgba(10, 12, 18, 0.45)');

    if (cat === 'table') {
      const topColor = item.color || '#6b7785';
      outlinedBox(ctx, x + 6, y + 8, 28, 14, topColor, '#9ba8b8');
      px(ctx, x + 9, y + 22, 4, 6, OUTLINE);
      px(ctx, x + 27, y + 22, 4, 6, OUTLINE);
      // Chairs
      outlinedBox(ctx, x + 1, y + 12, 6, 10, '#4f3b2e', '#785a47');
      outlinedBox(ctx, x + 33, y + 12, 6, 10, '#4f3b2e', '#785a47');
      if (id === 'f_velvet_booth') {
        px(ctx, x + 10, y + 11, 20, 4, '#d982b2');
      }
      return;
    }

    if (cat === 'stove') {
      outlinedBox(ctx, x + 5, y + 6, 30, 22, item.color || '#4f6b7a', '#7c96a6');
      // Burners
      px(ctx, x + 9, y + 9, 8, 5, OUTLINE);
      px(ctx, x + 23, y + 9, 8, 5, OUTLINE);
      const flick = (Math.floor(Date.now() / 160) % 2) === 0;
      px(ctx, x + 11, y + 10, 4, 3, flick ? '#ffb648' : '#ff6b4a');
      px(ctx, x + 25, y + 10, 4, 3, flick ? '#ff6b4a' : '#ffb648');
      // Oven door
      outlinedBox(ctx, x + 9, y + 17, 22, 8, '#1e2633', '#39465c');
      return;
    }

    // Decor variants
    if (id === 'f_neon_sign' || id === 'f_holo_menu') {
      outlinedBox(ctx, x + 5, y + 4, 30, 18, '#172336', '#334d70');
      px(ctx, x + 8, y + 8, 24, 3, '#57d8dc');
      px(ctx, x + 8, y + 14, 18, 3, '#ffb648');
      px(ctx, x + 18, y + 22, 4, 6, OUTLINE);
    } else if (id === 'f_shroom_lamp') {
      px(ctx, x + 18, y + 14, 4, 14, '#8d7a6b');
      outlinedBox(ctx, x + 10, y + 6, 20, 10, '#7857c7', '#b08cff');
      px(ctx, x + 13, y + 9, 3, 3, '#e5d4ff');
      px(ctx, x + 22, y + 10, 3, 3, '#e5d4ff');
    } else if (id === 'f_potted_moss') {
      outlinedBox(ctx, x + 12, y + 16, 16, 12, '#754c38', '#9e6b52');
      outlinedBox(ctx, x + 10, y + 6, 20, 11, '#3d7a47', '#72cf82');
    } else if (id === 'f_water_fountain' || id === 'f_aquarium') {
      outlinedBox(ctx, x + 6, y + 6, 28, 20, '#224a63', '#57d8dc');
      px(ctx, x + 10, y + 10, 20, 12, '#4bc7cf');
      px(ctx, x + 14, y + 14, 4, 4, '#fff');
    } else {
      outlinedBox(ctx, x + 8, y + 7, 24, 20, item.color || '#6a5b75', '#a696b3');
      px(ctx, x + 13, y + 12, 14, 6, '#ffd27d');
    }
  }

  function drawPixelPerson(ctx, x, y, bodyColor, headColor, hatColor, walkPhase, carryDish) {
    const bob = walkPhase ? Math.abs(Math.sin(walkPhase)) * 1.5 : 0;
    const by = Math.round(y - bob);
    const bx = Math.round(x);
    const stride = walkPhase ? Math.round(Math.sin(walkPhase) * 2) : 0;
    // Shadow
    px(ctx, bx - 7, Math.round(y) + 11, 14, 4, 'rgba(0,0,0,0.45)');
    // Legs (animated 2-frame stride when walking)
    px(ctx, bx - 4 - stride, by + 6, 3, 6, OUTLINE);
    px(ctx, bx + 1 + stride, by + 6, 3, 6, OUTLINE);
    // Torso (16-bit chunky 2.5 head proportion)
    outlinedBox(ctx, bx - 6, by - 4, 12, 11, bodyColor, null);
    // Head
    outlinedBox(ctx, bx - 5, by - 14, 10, 10, headColor || '#e8c4a4', null);
    // Eyes
    px(ctx, bx - 3, by - 10, 2, 2, OUTLINE);
    px(ctx, bx + 1, by - 10, 2, 2, OUTLINE);
    // Hat / Hair
    if (hatColor) {
      outlinedBox(ctx, bx - 6, by - 17, 12, 5, hatColor, '#fff');
    }
    // Carried dish tray (when chef is delivering)
    if (carryDish) {
      outlinedBox(ctx, bx + 5, by - 3, 12, 5, '#c7d3e0', '#ffffff');
      px(ctx, bx + 7, by - 6, 8, 3, '#ffb648');
      px(ctx, bx + 10, by - 9, 2, 2, 'rgba(255,255,255,0.7)');
    }
  }

  function createRestaurantRenderer(canvas, getState, onTileClick) {
    const ctx = canvas.getContext('2d');
    let stopped = false;
    let rafId = null;
    const actors = new Map(); // seatIdx -> { x, y, color, dir, leaving, wpIdx }
    let chefX = 150, chefY = OFFSET_Y + 34;

    function handlePointer(e) {
      const st = getState();
      if (!st || !st.editMode) return;
      const rect = canvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
      const gx = Math.floor(sx / TILE_W);
      const gy = Math.floor((sy - OFFSET_Y) / TILE_H);
      if (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) {
        onTileClick && onTileClick(gx, gy);
      }
    }
    canvas.addEventListener('click', handlePointer);

    function moveTowards(cur, target, speed) {
      const d = target - cur;
      if (Math.abs(d) <= speed) return target;
      return cur + Math.sign(d) * speed;
    }

    function frame() {
      if (stopped) return;
      const st = getState();
      const W = canvas.width = COLS * TILE_W; // 320
      const floorBottom = OFFSET_Y + ROWS * TILE_H; // 236
      const H = canvas.height = floorBottom + 28; // 264 (includes outside street)
      ctx.imageSmoothingEnabled = false;
      const now = Date.now();

      // Top Wall (kitchen backdrop)
      px(ctx, 0, 0, W, OFFSET_Y, '#1c2333');
      px(ctx, 0, OFFSET_Y - 4, W, 4, '#364157');
      outlinedBox(ctx, 18, 8, 52, 24, '#273145', '#425270');
      px(ctx, 24, 14, 16, 3, '#57d8dc');
      px(ctx, 24, 20, 28, 3, '#ffb648');
      outlinedBox(ctx, 232, 8, 70, 24, '#273145', '#425270');
      px(ctx, 240, 15, 50, 4, '#72cf82');

      // Checkerboard wasteland floor
      for (let gy = 0; gy < ROWS; gy++) {
        for (let gx = 0; gx < COLS; gx++) {
          const tx = gx * TILE_W;
          const ty = OFFSET_Y + gy * TILE_H;
          const alt = (gx + gy) % 2 === 0;
          px(ctx, tx, ty, TILE_W, TILE_H, alt ? '#232834' : '#1d222c');
          px(ctx, tx, ty + TILE_H - 1, TILE_W, 1, 'rgba(0,0,0,0.22)');
          if (st && st.editMode) {
            ctx.strokeStyle = 'rgba(240,168,75,0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, TILE_W - 1, TILE_H - 1);
          }
        }
      }

      // Bottom storefront wall + Entrance Doorway + Outside Wasteland Street
      px(ctx, 0, floorBottom, W, 5, '#364157');
      px(ctx, 0, floorBottom + 5, W, 23, '#13161f');
      for (let sx = 0; sx < W; sx += 24) {
        px(ctx, sx + 4, floorBottom + 15, 12, 2, '#282f3f');
      }
      // Door opening & welcome mat
      px(ctx, 134, floorBottom - 4, 52, 10, '#733535');
      px(ctx, 140, floorBottom, 40, 4, '#f0a84b');

      // Placed Furniture
      const layout = (st && st.layout) || [];
      const furnMap = (st && st.furnitureMap) || {};
      const tables = [];
      const stoves = [];
      for (const node of layout) {
        const def = furnMap[node.id];
        if (!def) continue;
        const tx = node.x * TILE_W;
        const ty = OFFSET_Y + node.y * TILE_H;
        drawFurnitureSprite(ctx, def, tx, ty);
        if (def.cat === 'table') tables.push({ x: tx + 20, y: ty + 14 });
        if (def.cat === 'stove') stoves.push({ x: tx + 20, y: ty + 16 });
      }

      // Chef / Server Movement: walks to table when delivering, else cooks at stove
      const delivIdx = st && typeof st.deliveringSeatIdx === 'number' ? st.deliveringSeatIdx : -1;
      const homeX = stoves.length ? stoves[0].x : 150;
      const homeY = stoves.length ? stoves[0].y + 18 : OFFSET_Y + 34;
      let targetChefX = homeX, targetChefY = homeY;
      let carryDish = false;
      if (delivIdx >= 0) {
        const tbl = tables[delivIdx] || { x: 48 + (delivIdx % 4) * 72, y: OFFSET_Y + 86 };
        targetChefX = tbl.x - 14;
        targetChefY = tbl.y + 4;
        carryDish = true;
      }
      const chefDist = Math.hypot(targetChefX - chefX, targetChefY - chefY);
      if (chefDist > 1.5) {
        chefX = moveTowards(chefX, targetChefX, 2.2);
        chefY = moveTowards(chefY, targetChefY, 2.2);
      } else {
        chefX = targetChefX;
        chefY = targetChefY;
      }
      const anyCooking = st && st.seats && st.seats.some(s => s && s.phase === 'cooking');
      const chefWalkPhase = chefDist > 1.5 ? now / 90 : (anyCooking ? now / 150 : 0);
      drawPixelPerson(ctx, chefX, chefY, '#49688a', '#f2cfb0', '#ffffff', chefWalkPhase, carryDish);

      // Sync & Draw Customers (Street -> Doorway -> Table -> Doorway -> Street)
      const seats = (st && st.seats) || [];
      const doorInX = 160, doorInY = floorBottom - 10;
      const doorOutX = 160, doorOutY = H - 10;

      for (let i = 0; i < seats.length; i++) {
        const seat = seats[i];
        let act = actors.get(i);
        if (seat) {
          if (!act) {
            const fromLeft = Math.random() < 0.5;
            act = {
              x: fromLeft ? -10 : W + 10,
              y: doorOutY,
              exitX: fromLeft ? W + 14 : -14,
              color: seat.isDark ? '#7a3f7d' : '#4f7a59',
              leaving: false,
              wpIdx: 0
            };
            actors.set(i, act);
          }
          act.leaving = false;
          const slotPos = tables[i] || { x: 48 + (i % 4) * 72, y: OFFSET_Y + 86 + Math.floor(i / 4) * 54 };
          const wps = [
            { x: doorOutX, y: doorOutY },
            { x: doorInX, y: doorInY },
            { x: slotPos.x, y: slotPos.y }
          ];
          const wp = wps[Math.min(act.wpIdx, wps.length - 1)];
          const dist = Math.hypot(wp.x - act.x, wp.y - act.y);
          if (dist > 2) {
            act.x = moveTowards(act.x, wp.x, 2.0);
            act.y = moveTowards(act.y, wp.y, 2.0);
          } else if (act.wpIdx < wps.length - 1) {
            act.wpIdx++;
          }

          const walking = dist > 2;
          const eatWalk = seat.phase === 'eating' ? now / 160 : 0;
          drawPixelPerson(ctx, act.x, act.y, seat.isDark ? '#6c3473' : '#3d6952', '#e8c4a4', seat.isDark ? '#2a1630' : '#7a5c43', walking ? now / 95 : eatWalk, false);

          // Patience bar or eating dish indicator once seated
          if (!walking && act.wpIdx >= 2) {
            if (seat.phase === 'cooking' || seat.phase === 'delivering') {
              const pct = Math.max(0, Math.min(1, seat.patienceLeft / Math.max(1, seat.patienceMax)));
              px(ctx, act.x - 14, act.y - 24, 28, 5, OUTLINE);
              px(ctx, act.x - 13, act.y - 23, Math.round(26 * pct), 3, pct < 0.3 ? '#eb6f7f' : (seat.phase === 'delivering' ? '#ffb648' : '#57d8dc'));
            } else if (seat.phase === 'eating') {
              px(ctx, act.x - 10, act.y - 26, 20, 10, 'rgba(20,16,25,0.82)');
              ctx.font = '10px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#ffe7be';
              ctx.fillText('🍲', act.x, act.y - 18);
            }
          }
        } else if (act) {
          if (!act.leaving) {
            act.leaving = true;
            act.wpIdx = 0;
          }
          const exitWps = [
            { x: doorInX, y: doorInY },
            { x: doorOutX, y: doorOutY },
            { x: act.exitX, y: doorOutY }
          ];
          const wp = exitWps[Math.min(act.wpIdx, exitWps.length - 1)];
          const dist = Math.hypot(wp.x - act.x, wp.y - act.y);
          act.x = moveTowards(act.x, wp.x, 2.2);
          act.y = moveTowards(act.y, wp.y, 2.2);
          drawPixelPerson(ctx, act.x, act.y, act.color, '#e8c4a4', null, now / 95, false);
          if (dist <= 2.5) {
            if (act.wpIdx < exitWps.length - 1) act.wpIdx++;
            else actors.delete(i);
          }
        }
      }

      // Floating pixel outcome popups
      const popups = (st && st.popups) || [];
      for (let p = popups.length - 1; p >= 0; p--) {
        const pop = popups[p];
        const age = (now - pop.born) / 1000;
        if (age > 2.2) { popups.splice(p, 1); continue; }
        const tbl = tables[pop.seatIdx] || { x: 160, y: 120 };
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color || '#ffe7be';
        ctx.fillText(pop.text, tbl.x, tbl.y - 22 - age * 14);
      }

      rafId = requestAnimationFrame(frame);
    }

    frame();
    return {
      destroy() {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        canvas.removeEventListener('click', handlePointer);
      }
    };
  }

  global.RIFT_PIXEL = { drawCoverArt, createRestaurantRenderer, COLS, ROWS };
})(typeof window !== 'undefined' ? window : globalThis);
