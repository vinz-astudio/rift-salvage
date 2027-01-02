  // ---- Layout Edit Mode ----
  // A catalogue below, one piece in hand on the floor or wall, and its keys right beside it.
  const BUILD_TABS = [['table', _t('餐桌')], ['stove', _t('炉灶')], ['decor', _t('摆设')], ['rug', _t('地毯')], ['post', _t('站位')], ['wall', _t('墙饰')], ['look', _t('墙与地')], ['front',_t('门面')]];
  const POST_ROLES = [
    { id: 'boss', name: _t('老板站位'), ico: '👑', color: '#f0a84b', spriteId: 0 },
    { id: 'chef', name: _t('厨师站位'), ico: '👨‍🍳', color: '#ff8a5c', spriteId: 5 },
    { id: 'waiter', name: _t('服务员站位'), ico: '🏃', color: '#57d8dc', spriteId: 10 }
  ];
  // One post per hired chef or waiter (at least one each, at most 4): chef, chef2, chef3 …
  const MAX_POSTS = 4;
  function postRoles() {
    const roles = [POST_ROLES[0]];
    for (const r of POST_ROLES.slice(1)) {
      const n = Math.max(1, Math.min(MAX_POSTS, (state.staff || []).filter(e => e.role === r.id).length));
      for (let k = 0; k < n; k++) roles.push(k ? { ...r, id: r.id + (k + 1), name: `${r.name} ${k + 1}` } : r);
    }
    return roles;
  }
  const visiblePosts = () => Object.fromEntries(postRoles().map(r => [r.id, state.posts?.[r.id] || null]));
  const POST_DIRS = [_t('前右 ↘'), _t('前左 ↙'), _t('后左 ↖'), _t('后右 ↗')];
  let pull = null;                                     // the card of the tray under the finger
  let buildTab = 'table', buildPick = null, draft = null;   // draft: { kind, id, x, y, rot | side, slot, from }
  // Undo: every change of the places keeps what it touched, as it was before. Buying and crafting never go in, and clear the list.
  // The list belongs to one build session and one save: it is dropped when the state is replaced, and when the diner grows.
  let undoList = [], undoOf = null, undoOnly = false;       // undoOnly: right after "store" the undo key stays alone, until the next tap on the diner
  const UNDO_MAX = 60, snapOf = v => JSON.parse(JSON.stringify(v ?? null));
  const clearUndo = () => { undoList = []; undoOnly = false; };
  function undoReady() {
    if (undoOf !== state || undoList.at(-1)?.floor !== state.floor) { undoList = []; undoOf = state; }
    return undoList.length > 0;
  }
  // groups: F floor pieces, street pieces and their stock; W wall pieces and their stock; P posts; D the door.
  // pick: the piece to select again afterwards: { uid } | { wall: [id, side, slot] } | { role } | { door: true }
  function takeUndo(groups, pick, door) {
    const has = g => groups.includes(g), f = state.front;
    return { floor: state.floor, pick, data: {
      ...(has('F') && { layout: snapOf(state.layout), frontItems: snapOf(f.items), frontInv: snapOf(f.inv), stock: snapOf(state.furnitureInv) }),
      ...(has('W') && { wallItems: snapOf(state.walls.items), wallInv: snapOf(state.walls.inv) }),
      ...(has('P') && { posts: snapOf(state.posts) }),
      ...(has('D') && { doorSide: door ? door.side : f.doorSide, door: door ? door.door : f.door })
    } };
  }
  function pushUndo(entry) {
    undoReady(); undoList.push(entry);
    if (undoList.length > UNDO_MAX) undoList.shift();
    paintBuildKeys();
  }
  const pickOf = node => !node ? null : node.side ? { wall: [node.id, node.side, node.slot] } : { uid: node.uid };
  function undoPlace() {
    if (!editMode || !undoReady()) return;
    const { data: d, pick } = undoList.pop(), f = state.front;
    if (d.layout) {
      // A piece that still stands keeps its own object: seats, selections and tests may hold it.
      const by = new Map([...state.layout, ...f.items].map(n => [n.uid, n])), keep = s => { const n = by.get(s.uid); if (!n) return s; for (const k of Object.keys(n)) delete n[k]; return Object.assign(n, s); };
      state.layout = d.layout.map(keep); f.items = d.frontItems.map(keep); f.inv = d.frontInv; state.furnitureInv = d.stock; refitOrders();
    }
    if (d.wallItems) { state.walls.items = d.wallItems; state.walls.inv = d.wallInv; }
    if (d.posts) state.posts = d.posts;
    if ('door' in d) { f.doorSide = d.doorSide; f.door = d.door; }
    cue('make'); saveState();
    const node = pick?.uid != null ? [...state.layout, ...f.items].find(n => n.uid === pick.uid) : pick?.wall ? state.walls.items.find(n => n.id === pick.wall[0] && n.side === pick.wall[1] && n.slot === pick.wall[2]) : null;
    if (pick?.door) selectDoor();
    else if (pick?.role && state.posts[pick.role]) selectPost(pick.role);
    else if (node) select(node);
    else select(null);
  }
  const wideOf = id => D.WALL_ITEMS.find(x => x.id === id).wide;
  const isWindow = id => !!D.WALL_ITEMS.find(x => x.id === id)?.window;      // hung like wall pieces, listed with the walls
  const wallLength = side => side === 'R' ? D.FLOORS[state.floor].cols : D.FLOORS[state.floor].rows;
  // The tile behind the counter belongs to the cashier: nothing else may stand there.
  const onCashier = (x, y, except) => { const ct = state.layout.find(n => n.id === 'f_counter'); if (!ct || ct === except) return false; const t = D.cashierTile(ct); return t.x === x && t.y === y; };
  const roomFree = (n, except) => D.roomFits(n, D.FLOORS[state.floor], state.layout, state.posts, state.front, except);
  const floorFree = (x,y,except) => roomFree({x,y},except);
  // The piece standing on a cell, never a rug under it.
  const solidAt = (x, y) => state.layout.find(n => !D.isRug(n) && D.covers(n, x, y));
  const doorFree = front => {
    const [x,y] = D.roomDoor(D.FLOORS[state.floor],front);
    return !solidAt(x, y);
  };
  const cashierOk = (x, y, rot, self) => { const t = D.cashierTile({ x, y, rot }); return t.x >= 0 && t.y >= 0 && t.x < D.FLOORS[state.floor].cols && t.y < D.FLOORS[state.floor].rows && !Object.values(state.posts || {}).some(p => p && p.x === t.x && p.y === t.y) && !state.layout.some(n => n !== self && !D.isRug(n) && D.covers(n, t.x, t.y)); };
  const postFree = (x, y, role) => x >= 0 && y >= 0 && x < D.FLOORS[state.floor].cols && y < D.FLOORS[state.floor].rows && !onCashier(x, y)
    && !solidAt(x, y)
    && !Object.entries(visiblePosts()).some(([r, p]) => r !== role && p && p.x === x && p.y === y);
  const postAt = at => typeof at[0] === 'number' ? Object.entries(visiblePosts()).find(([, p]) => p && p.x === at[0] && p.y === at[1]) : null;
  const wallFree = (side, slot, id, except) => slot >= 0 && slot + wideOf(id) <= wallLength(side)
    && !state.walls.items.some(n => n !== except && n.side === side && slot < n.slot + wideOf(n.id) && n.slot < slot + wideOf(id));
  const getOutdoorDef = id => D.OUTDOOR_ITEMS.find(x => x.id === id) || D.FURNITURE.find(x => x.id === id && x.outdoor);
  const isOutdoorFurn = id => !!D.FURNITURE.find(x => x.id === id && x.outdoor);
  function getFrontLureBonus() {
    const fr = state.front || {};
    const stDef = D.FRONT_STYLES.find(s => s.id === fr.styleId) || D.FRONT_STYLES[0];
    const itemsLure = (fr.items || []).reduce((sum, n) => sum + (getOutdoorDef(n.id)?.lure || 0), 0);
    return Math.min(0.65, (stDef?.lure || 0) + itemsLure);
  }
  function outdoorTiles(st = state) {
    const { cols, rows } = D.FLOORS[st.floor];
    const side = st.front?.doorSide === 'L' ? 'L' : 'R';
    const doorHalf = (st.front?.style === 2 || st.front?.style === 4) ? 0.95 : 0.65;
    const edgeLen = side === 'R' ? rows : cols;
    const margin = Math.min(doorHalf + 0.05, edgeLen / 2 - 0.1);
    const door = margin + Math.max(0, Math.min(1, st.front?.door ?? 0.5)) * Math.max(0.2, edgeLen - 2 * margin);
    const list = [];
    for (let y = 0; y < rows; y++) {
      if (!(side === 'R' && Math.abs(y + 0.5 - door) < doorHalf + 0.15)) list.push({ x: cols, y });
    }
    for (let x = 0; x <= cols; x++) {
      if (!(side === 'L' && Math.abs(x + 0.5 - door) < doorHalf + 0.15)) list.push({ x, y: rows });
    }
    return list;
  }
  const outdoorFree = (x, y, except) => outdoorTiles().some(t => t.x === x && t.y === y)
    && !(state.front?.items || []).some(n => n !== except && n.x === x && n.y === y);
  // Street pieces sit on the strip just past the shop edge. When the shop grows, that strip moves out,
  // so pieces on the old edge move out with it and never end up inside the shop.
  function moveFrontOut(st, from, to) {
    for (const n of st.front?.items || []) {
      if (to.cols > from.cols && n.x === from.cols) n.x = to.cols;
      if (to.rows > from.rows && n.y === from.rows) n.y = to.rows;
    }
    relocateOutdoorBlocked(st);
  }
  // Saves from v13.9–v13.12 may already hold pieces that an expansion left inside the shop.
  function rescueFrontItems(st) {
    const { cols, rows } = D.FLOORS[st.floor];
    for (const n of st.front?.items || []) {
      if (n.x >= cols || n.y >= rows) continue;
      for (let k = st.floor - 1; k >= 0; k--) {
        const f = D.FLOORS[k];
        if (n.x === f.cols && n.y <= f.rows) { if (n.y === f.rows) n.y = rows; n.x = cols; break; }
        if (n.y === f.rows && n.x <= f.cols) { n.y = rows; break; }
      }
    }
    relocateOutdoorBlocked(st);
  }
  rescueFrontItems(state);
  const outdoorAt = (x, y) => (state.front?.items || []).find(n => n.x === x && n.y === y) || null;
  function relocateOutdoorBlocked(st = state) {
    const fr = st.front;
    if (!fr?.items?.length) return;
    const tiles = outdoorTiles(st), kept = [];
    for (const n of fr.items) {
      if (tiles.some(t => t.x === n.x && t.y === n.y) && !kept.some(k => k.x === n.x && k.y === n.y)) {
        kept.push(n);
      } else {
        const alt = tiles.find(t => !kept.some(k => k.x === t.x && k.y === t.y));
        if (alt) { n.x = alt.x; n.y = alt.y; kept.push(n); }
        else if (isOutdoorFurn(n.id)) (st.furnitureInv ||= {})[n.id] = (st.furnitureInv[n.id] || 0) + 1;
        else fr.inv[n.id] = (fr.inv[n.id] || 0) + 1;
      }
    }
    fr.items = kept;
  }
  const draftFits = () => draft.kind === 'post' ? postFree(draft.x, draft.y, draft.role)
    : draft.kind === 'door' ? true
    : draft.kind === 'outdoor' ? outdoorFree(draft.x, draft.y, draft.from)
    : draft.kind === 'floor' ? roomFree(draft, draft.from) && (draft.id !== 'f_counter' || cashierOk(draft.x, draft.y, draft.rot || 0, draft.from))
    : wallFree(draft.side, draft.slot, draft.id, draft.from);
  function selectDoor() {
    undoOnly = false;
    draft = { kind: 'door', id: 'front_door', side: state.front?.doorSide === 'L' ? 'L' : 'R', door: state.front?.door ?? 0.5 };
    draft.start = { side: state.front?.doorSide, door: state.front?.door };    // where it stood when it was picked: what undo goes back to
    buildTab = 'front';
    buildPick = null;
    renderBuild();
  }
  const stockOf = id => (id.startsWith('o_') ? (state.front?.inv || {}) : id.startsWith('w_') ? state.walls.inv : state.furnitureInv)[id] || 0;

  function selectPost(role) {
    undoOnly = false;
    const p = state.posts[role];
    draft = p ? { kind: 'post', role, id: 'post_' + role, x: p.x, y: p.y, rot: p.rot || 0, from: p } : null;
    buildTab = 'post';
    buildPick = 'post_' + role;
    renderBuild(); showPicked();
  }
  function startPostDraft(role) {
    if (state.posts[role]) { selectPost(role); return true; }
    const { cols, rows } = D.FLOORS[state.floor], far = p => Math.abs(p.x + .5 - cols / 2) + Math.abs(p.y + .5 - rows / 2);
    const spot = Array.from({ length: cols * rows }, (_, i) => ({ x: i % cols, y: Math.floor(i / cols) })).filter(p => postFree(p.x, p.y, role)).sort((a, b) => far(a) - far(b))[0];
    if (!spot) { toast(_t('地面没有空位可以设站位')); return false; }
    pushUndo(takeUndo('P', { role }));
    state.posts[role] = { x: spot.x, y: spot.y, rot: 0 };
    cue('make'); saveState(); selectPost(role);
    return true;
  }

  // The piece stands in the diner at once and stays selected. Later changes are kept as soon as they fit.
  function startDraft(id, asOutdoor = id.startsWith('o_') || (buildTab === 'front' && isOutdoorFurn(id))) {
    const out = asOutdoor, wall = id.startsWith('w_');
    let spot;
    if (out) spot = outdoorTiles().find(p => outdoorFree(p.x, p.y));
    else if (wall) spot = ['R', 'L'].flatMap(side => Array.from({ length: wallLength(side) }, (_, slot) => ({ side, slot }))).find(p => wallFree(p.side, p.slot, id));
    else {
      const { cols, rows } = D.FLOORS[state.floor], far = p => Math.abs(p.x + .5 - cols / 2) + Math.abs(p.y + .5 - rows / 2);
      const positions = Array.from({ length: cols * rows }, (_, i) => ({ x:i%cols, y:Math.floor(i/cols) }));
      for (const rot of (D.footprint({id})[0] === D.footprint({id})[1] ? [0] : [0,1])) {
        const [w,h] = D.footprint({id,rot});
        const distance = p => far({x:p.x+(w-1)/2, y:p.y+(h-1)/2});
        const p = positions.sort((a,b) => distance(a)-distance(b)).find(p => roomFree({...p,id,rot}));
        if (p) { spot = {...p,rot}; break; }
      }
    }
    if (!spot && !out && isOutdoorFurn(id)) return startDraft(id, true);
    if (!spot) { toast(out ? _t('店外地面没有空位，先收回一件') : wall ? _t('墙上没有空位，先收回一件') : _t('地面没有空位，先收回家具或扩建')); return false; }
    let node;
    pushUndo(takeUndo(wall ? 'W' : 'F', null));      // a piece out of stock: undo puts it back
    if (out) {
      const fl = D.FLOORS[state.floor];
      const initRot = (spot.y === fl.rows && spot.x < fl.cols) ? 1 : 0;
      if (isOutdoorFurn(id)) state.furnitureInv[id]--;
      else state.front.inv[id]--;
      state.front.items.push(node = { uid: state.nextUid++, id, ...spot, rot: initRot });
    }
    else if (wall) { state.walls.inv[id]--; state.walls.items.push(node = { id, ...spot }); }
    else { state.furnitureInv[id]--; state.layout.push(node = { uid: state.nextUid++, id, ...spot }); }
    if (stationDefs.has(id)) refitOrders();
    cue('make'); saveState(); select(node);
    return true;
  }
  function select(node) {
    undoOnly = false;
    const isOutNode = !!node && (node.id?.startsWith('o_') || (state.front?.items || []).includes(node));
    draft = node && (isOutNode ? { kind: 'outdoor', id: node.id, x: node.x, y: node.y, rot: node.rot || 0, from: node }
      : node.side ? { kind: 'wall', id: node.id, side: node.side, slot: node.slot, from: node }
      : { kind: 'floor', id: node.id, x: node.x, y: node.y, rot: node.rot || 0, from: node });
    if (node) {
      const cat = isOutNode ? 'decor' : node.side ? (isWindow(node.id) ? 'look' : 'wall') : D.FURNITURE.find(f => f.id === node.id)?.cat;
      buildTab = cat === 'counter' ? 'decor' : (cat || 'table');
      buildPick = node.id;
    }
    renderBuild(); showPicked();
  }
  // Nothing in hand and no card: the keys and the card go away. The piece itself stays where it is.
  const deselect = () => { buildPick = null; select(null); };
  // A tap on nothing (empty floor, wall or street, or outside the diner) never moves anything.
  function blankTap() {
    undoOnly = false;
    if (draft) deselect(); else paintBuildKeys();
  }
  // The card of the picked piece in the list comes into view, once the list has stopped moving.
  function showPicked() {
    if (pull?.live) return;
    setTimeout(() => { const one = $('buildBody').querySelector?.('.build-card.on'); if (one) $('buildBody').scrollTop = one.offsetTop - $('buildBody').offsetTop; }, 300);
  }
  // Let go: keep the new place, or go back where it came from. A piece just pulled from the catalogue goes back there.
  function dropDraft(fresh = false) {
    if (!draft) return;
    if (!fresh) noteGuide('move');
    if (draft.kind === 'door') {
      const was = draft.start;
      const side = s => s === 'L' ? 'L' : 'R';
      if (was && (side(was.side) !== side(state.front.doorSide) || (was.door ?? .5) !== (state.front.door ?? .5))) pushUndo(takeUndo('FD', { door: true }, was));
      relocateOutdoorBlocked();
      cue('make'); saveState(); selectDoor();
      return;
    }
    if (draft.kind === 'post') {
      if (draftFits()) {
        if (!fresh && (draft.x !== draft.from.x || draft.y !== draft.from.y)) pushUndo(takeUndo('P', { role: draft.role }));
        Object.assign(draft.from, { x: draft.x, y: draft.y }); cue('make'); saveState(); selectPost(draft.role);
      }
      else if (fresh) { cancelFresh(); toast(_t('该格无法设为站位，已放回原位')); }
      else { selectPost(draft.role); toast(_t('该格无法设为站位，已放回原位')); }
      return;
    }
    if (draft.id === 'f_counter' && floorFree(draft.x, draft.y, draft.from) && !cashierOk(draft.x, draft.y, draft.rot || 0, draft.from)) {
      const r = [1, 2, 3].map(k => ((draft.rot || 0) + k) % 4).find(r => cashierOk(draft.x, draft.y, r, draft.from));
      if (r !== undefined) draft.rot = r;   // turn the counter so its cashier tile is free
    }
    const { kind, x, y, side, slot, from } = draft;
    if (draftFits()) {
      const crosses = isOutdoorFurn(draft.id) && (kind === 'outdoor') !== state.front.items.includes(from);
      const changed = crosses || ((kind === 'floor' || kind === 'outdoor') ? x !== from.x || y !== from.y || (draft.rot || 0) !== (from.rot || 0) : side !== from.side || slot !== from.slot);
      if (!fresh && changed) pushUndo(takeUndo(kind === 'wall' ? 'W' : 'F', pickOf(from)));
      if (isOutdoorFurn(draft.id)) {
        const target = kind === 'outdoor' ? state.front.items : state.layout;
        const source = kind === 'outdoor' ? state.layout : state.front.items;
        if (source.includes(from)) {
          source.splice(source.indexOf(from), 1);
          target.push(from);
        }
      }
      Object.assign(from, (kind === 'floor' || kind === 'outdoor') ? { x, y, rot: draft.rot || 0 } : { side, slot });
      if (restRenderer?.closeUp) noteGuide('zoom_move');
      if (fresh) {
        if (kind === 'floor') advanceDailyQuest('place_furniture', 1); else noteGuide(kind === 'outdoor' ? 'outdoor' : 'hang');
        const placedDef = [...D.FURNITURE, ...D.OUTDOOR_ITEMS, ...D.WALL_ITEMS].find(d => d.id === draft.id);
        if (placedDef?.darkLure > 0) noteGuide('place_dark');
      }
      cue('make'); saveState(); select(from); }
    else if (fresh) { cancelFresh(); toast(_t('没有放下，已收回')); }
    else { select(from); toast(_t('放不下，已放回原位')); }
  }
  // A piece taken out of stock that was not put down: back in stock, and the step that took it is not kept.
  function cancelFresh() {
    if (!draft) return;
    if (draft.kind === 'post') { state.posts[draft.role] = null; saveState(); select(null); undoList.pop(); paintBuildKeys(); return; }
    undoList.pop();
    storeDraft(true);
  }
  // The piece was picked up by a finger that turned out to be one of two: back to its place, as if nothing had happened.
  function putBack(start) {
    if (draft?.kind === 'door') { dragDraft(start); selectDoor(); }
    else if (draft?.kind === 'post') selectPost(draft.role);
    else if (draft) select(draft.from);
  }
  // quiet: a piece that was never put down goes back without a step of its own to undo.
  function storeDraft(quiet = false) {
    if (!draft) return;
    if (draft.kind === 'post') {
      if (!quiet) pushUndo(takeUndo('P', { role: draft.role }));
      state.posts[draft.role] = null;
      saveState(); select(null);
      toast(_t('已恢复为自动站位'));
      undoOnly = !quiet; paintBuildKeys();
      return;
    }
    const { id, from } = draft;
    const kind = isOutdoorFurn(id) ? (state.front.items.includes(from) ? 'outdoor' : 'floor') : draft.kind;
    if (id === 'f_counter') { toast(_t('收银柜台是必放家具，不可收回')); return; }
    if (!quiet) pushUndo(takeUndo(kind === 'wall' ? 'W' : 'F', pickOf(from)));
    if (kind === 'outdoor') {
      state.front.items = state.front.items.filter(n => n !== from);
      if (isOutdoorFurn(id)) state.furnitureInv[id] = stockOf(id) + 1;
      else state.front.inv[id] = stockOf(id) + 1;
    }
    else if (kind === 'floor') { state.layout = state.layout.filter(n => n !== from); state.furnitureInv[id] = stockOf(id) + 1; }
    else { state.walls.items = state.walls.items.filter(n => n !== from); state.walls.inv[id] = stockOf(id) + 1; }
    if (stationDefs.has(id)) refitOrders();
    saveState(); select(null);
    undoOnly = !quiet; paintBuildKeys();
  }
  // A cell with a piece on a rug gives the piece; the rug is taken from a cell where nothing stands on it.
  const pieceAt = at => typeof at[0] === 'string' ? state.walls.items.find(n => n.side === at[0] && at[1] >= n.slot && at[1] < n.slot + wideOf(n.id))
    : solidAt(at[0], at[1]) || state.layout.find(n => D.isRug(n) && D.covers(n,at[0],at[1]));
  // A post on a rug is picked before the rug, except while the rugs are being laid.
  const postFirst = at => buildTab === 'post' || !pieceAt(at) || (D.isRug(pieceAt(at)) && buildTab !== 'rug');
  // A tap selects, or lets go of what is selected. It never moves anything: pieces move by holding and dragging.
  function tapOutdoor(x, y) {
    if (!editMode) return;
    const here = outdoorAt(x, y);
    if (!here) blankTap();
    else if (here === draft?.from) deselect();
    else select(here);
  }
  function tapPiece(...at) {
    if (!editMode) return;
    const pHit = postAt(at);
    if (pHit && postFirst(at)) {
      const [role] = pHit;
      if (draft?.kind === 'post' && draft.role === role) deselect();
      else selectPost(role);
      return;
    }
    const here = pieceAt(at);
    if (!here) blankTap();
    else if (here === draft?.from) deselect();
    else select(here);
  }
  function liftPiece(at) {
    if (!editMode || !at) return false;
    if (at[0] === 'D') {
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
      cue('tap'); selectDoor();
      return true;
    }
    if (at[0] === 'O') {
      const here = outdoorAt(at[1], at[2]);
      if (!here) return false;
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
      cue('tap'); select(here);
      return true;
    }
    const pHit = postAt(at);
    if (pHit && postFirst(at)) {
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
      cue('tap'); selectPost(pHit[0]);
      return true;
    }
    const here = pieceAt(at);
    if (!here) return false;
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
    cue('tap'); select(here);
    return true;
  }
  function dragDraft(at, zone) {
    if (zone && draft && isOutdoorFurn(draft.id)) draft.kind = zone;
    if (!draft) return;
    if (draft.kind === 'door') {
      if (at && doorFree({...state.front,doorSide:at.side,door:at.door})) {
        state.front.doorSide = draft.side = at.side;
        state.front.door = draft.door = at.door;
      }
      return;
    }
    if (!at) { if (draft.kind === 'floor' || draft.kind === 'post' || draft.kind === 'outdoor') draft.x = -1; else draft.slot = -1; }
    else if (draft.kind === 'floor' || draft.kind === 'post' || draft.kind === 'outdoor') { draft.x = at[0]; draft.y = at[1]; }
    else { draft.side = at[0]; draft.slot = Math.min(at[1], wallLength(at[0]) - wideOf(draft.id)); }
  }
  // The keys of the piece in hand stand in the top right corner. Turn and store only where they apply; undo is there while anything can be undone.
  function paintBuildKeys() {
    const keys = $('buildKeys'), can = undoReady();
    keys.hidden = !editMode || !(draft || (undoOnly && can));
    keys.style.visibility = $('trayClose').style.visibility = ''; $('buildTray').style.opacity = '';
    $('draftTurn').hidden = !draft || draft.kind === 'wall' || draft.kind === 'door';
    $('draftStore').hidden = draft?.kind !== 'post';                        // a piece of furniture is stored with the key on its card
    $('draftUndo').disabled = !can;
  }
  // The renderer reports whether the piece is in the air under a finger: the keys and the card step aside, so the piece can be seen.
  function followDraft(u, v, air) {
    $('buildKeys').style.visibility = $('trayClose').style.visibility = air ? 'hidden' : 'visible';
    $('buildTray').style.opacity = air ? '0' : '';
  }

  // Wall pieces and street pieces take their gold and a few plain materials.
  const hasMats = cost => Object.entries(cost).every(([k, n]) => (state.vault[k] || 0) >= n);
  const takeMats = f => Object.entries(f.craftCost).forEach(([k, n]) => { state.vault[k] -= n; });
  const canBuy = f => state.gold >= f.cost && hasMats(f.craftCost);
  function buyOutdoorItem(f) {
    if (!canBuy(f)) { toast(_t('金币或材料不足')); return false; }
    takeMats(f); state.gold -= f.cost; book('big', f.cost); state.front.inv[f.id] = stockOf(f.id) + 1; clearUndo();
    cue('make'); saveState(); updateHUD();
    return true;
  }
  function buyWallItem(f) {
    if (!canBuy(f)) { toast(_t('金币或材料不足')); return false; }
    takeMats(f); state.gold -= f.cost; book('big', f.cost); state.walls.inv[f.id] = stockOf(f.id) + 1; clearUndo();
    cue('make'); saveState(); updateHUD();
    return true;
  }
  const planned = f => state.plans?.includes(f.id);
  const craftGold = f => planned(f) ? 0 : f.goldCost;                  // a learned blueprint: materials only
  const canCraft = f => !f.rare && state.gold >= craftGold(f) && hasMats(f.craftCost);
  function craftFurniture(f) {
    if (!canCraft(f)) { toast(_t('金币或材料不足')); return false; }
    takeMats(f);
    state.gold -= craftGold(f); book('big', craftGold(f)); state.furnitureInv[f.id] = stockOf(f.id) + 1;
    advanceDailyQuest('place_furniture', 1); clearUndo();
    cue('make'); saveState(); updateHUD();
    return true;
  }
  const planPic = () => itemArtHtml({ pic: D.PACK.goods.plan });
  const craftText = f => Object.entries(f.craftCost).map(([k, n]) => {
    const have = state.vault[k] || 0;
    return `<span title="${D.ITEMS[k].name}" style="white-space:nowrap;color:${have >= n ? '#9ef0aa' : '#ff9da8'}">${itemIco(D.ITEMS[k])}${D.ITEMS[k].name} ${have}/${n}</span>`;
  }).join(' · ') + (planned(f) ? ' · ' + planPic() + _t('已有图纸，不用金币') : '');   // the gold is on the key

  // The catalogue rises while the player looks through it, and goes down again as soon as the diner is needed.
  const FURNITURE_TABS = ['table', 'stove', 'decor', 'rug', 'wall'];
  const LOOK_TABS = ['look', 'front'];
  const SHEET_TABS = [...FURNITURE_TABS, ...LOOK_TABS];
  const buildPic = f => FURN_BOX[f.id] ? `<span class="build-pic">${furnPicHtml(f.id, 76, 62, '1px')}</span>` : f.id.startsWith('w_') ? wallIcon(f) : furnitureIcon(f);
  function liftSheet(on) {
    const was = $('buildPanel').classList.contains('up');
    $('buildPanel').classList.toggle('up', on);
    $('buildLift').setAttribute?.('aria-expanded', String(on));
    if (editMode && !!was !== on && !pull?.live) paintCard();
  }
  const pickedPiece = () => (FURNITURE_TABS.includes(buildTab) || (buildTab === 'look' && isWindow(buildPick))) && [...D.FURNITURE, ...D.OUTDOOR_ITEMS, ...D.WALL_ITEMS].find(x => x.id === buildPick && x.id !== 'f_counter');
  // What all furniture brings together, and what is full: from there on, looks alone decide.
  function furnitureTotals() {
    const lb = getLayoutBonuses(), dk = getDarkDecor(), decor = state.upgrades.decor * .1, calm = Math.min(.75, decor + lb.patienceBonus), pct = n => Math.round(n * 100), top = on => on ? ` <b style="color:#9ef0aa;font-size:inherit">${_t("已到顶")}</b>` : '';
    return _t`全店合计：耐心消耗 -${pct(calm)}%` + top(decor + lb.patienceBonus >= .75 - 1e-9) + _t` · 出餐 +${pct(lb.speedBonus)}%` + top(D.chefSpeed(state.upgrades.chef) - lb.speedBonus <= .2 + 1e-9)
      + _t` · 装潢 ${Math.min(40, decorSum())}/40` + top(decorSum() >= 40) + _t` · 招客 +${pct(getFrontLureBonus())}%` + top(getFrontLureBonus() >= .65 - 1e-9)
      + (dk.rawLure > 0 ? _t` · 暗黑客 ${pct(dk.chance)}%` + top(dk.rawLure >= D.DARK.maxBonus - 1e-9) : '')
      + (dk.drain > 0 ? _t` · 暗黑耐心消耗 +${pct(dk.drain)}%` + top(dk.rawDrain >= D.DARK.maxDrain - 1e-9) : '');
  }
  // The picked piece on a card of its own, on top of the raised list: what it does, and the keys to make it and to place it.
  // "Place" lowers the list and the card together, and from there the card is dragged into the diner.
  function paintTray(f) {
    const tray = $('buildTray'), info = $('buildInfo');
    tray.hidden = $('trayClose').hidden = !f; info.hidden = !!f;
    if (!f) { tray.innerHTML = ''; return; }
    const wall = f.id.startsWith('w_'), out = f.id.startsWith('o_'), buy = wall || out, n = stockOf(f.id), ok = buy ? canBuy(f) : canCraft(f);
    const placed = wall ? state.walls.items.filter(x => x.id === f.id).length : [...state.layout, ...state.front.items].filter(x => x.id === f.id).length;
    // The gold is on the key; the card keeps the materials, with what is there and what is needed.
    // A piece that stands in the diner and is picked there is stored with this key; only one picked from the list is placed.
    const held = draft?.id === f.id, ready = !held && n && !$('buildPanel').classList.contains('up'), fee = buy ? f.cost : craftGold(f), mats = !f.rare && !f.prize;   // a prize piece (D.WALL_ITEMS) has no price and no buy key
    const getKey = f.rare || f.prize ? '' : `<button class="pill-btn amber" id="buildGet" ${ok ? '' : 'disabled'}><span>${_t('制作')}</span>${fee ? `<span class="key-cost">${COIN}${D.money(fee)}</span>` : ''}</button>`;
    // Two rows: the picture and the words, then the materials: picture, name and count. The keys stand on the right.
    const chips = mats ? `<span class="tray-cost">${Object.entries(f.craftCost).map(([k, need]) => `<span title="${D.ITEMS[k].name}" class="${(state.vault[k] || 0) >= need ? '' : 'short'}">${itemIco(D.ITEMS[k])}<span>${D.ITEMS[k].name}</span><b>${state.vault[k] || 0}/${need}</b></span>`).join('')}${planned(f) ? `<span title="${_t('已有图纸，不用金币')}">${planPic()}</span>` : ''}</span>` : '';
    const count = `<small class="tray-count">${_t`已放 ${placed}`}</small>`;
    const pic = !ready && FURN_BOX[f.id] ? furnPicHtml(f.id, chips ? 52 : 76, chips ? 50 : 82, '1px') : buildPic(f);
    const wallDesc = _t`占 ${f.wide} 段墙` + (f.darkLure ? _t` · 暗黑客 +${Math.round(f.darkLure * 100)}%` : '') + (f.darkDrain ? _t` · 耐心消耗 +${Math.round(f.darkDrain * 100)}%` : '');
    tray.innerHTML = `<div class="tray-card ${ready ? 'ready' : chips ? 'mats' : ''}" data-tray="${f.id}">${ready ? pic : `<span class="tray-pic ${FURN_BOX[f.id] ? '' : 'small'}">${pic}</span>`}<div class="tray-text"><div class="tray-head"><b>${f.name}</b>${n ? `<i class="tray-have" title="${_t`可放 ${n}`}">×${n}</i>` : ''}${count}</div><span class="tray-desc">${wall ? wallDesc : out ? f.desc : f.bonusText}</span>${
      ready ? `<em>${_t('按住这张卡片，拖进餐厅')}</em>` : ''}</div>${ready ? '' : `${chips}<div class="tray-keys">${getKey}${held ? `<button class="pill-btn ok" id="buildStore">${_t('收回')}</button>` : `<button class="pill-btn ok" id="buildPlace" ${n ? '' : 'disabled'}>${_t('摆放')}</button>`}</div>`}</div>`;
    if (held) $('buildStore').onclick = () => storeDraft();
    else if (!ready) $('buildPlace').onclick = () => { if (stockOf(f.id)) liftSheet(false); };
    if (!ready && !f.rare && !f.prize) $('buildGet').onclick = () => { const get = () => { if (out ? buyOutdoorItem(f) : wall ? buyWallItem(f) : craftFurniture(f)) renderBuild(); }; if (!ok) get(); else mayUse(f.craftCost, get); };
    // A long description takes smaller print, so no word of it is cut.
    const desc = tray.querySelector?.('.tray-desc');
    if (desc && desc.scrollHeight > desc.clientHeight + 1) desc.classList.add('long');
  }
  // A post, the door or the counter: a small card of the same size, with its name and one line of what to do.
  function paintNote(note) {
    const tray = $('buildTray'), info = $('buildInfo');
    tray.hidden = $('trayClose').hidden = !note; info.hidden = !!note;
    if (!note) { tray.innerHTML = ''; return; }
    tray.innerHTML = `<div class="tray-card note"><div class="tray-text"><b>${note[0]}</b><span>${note[1]}</span></div></div>`;
  }
  function paintCard() {
    const f = pickedPiece();
    if (f) return paintTray(f);
    paintNote(draft && (draft.kind === 'post' ? [postRoles().find(r => r.id === draft.role)?.name || '', _t('按住拖动换位置，点「转向」改朝向')]
      : draft.kind === 'door' ? [_t('门面入口'), _t('按住门框，沿外侧透明墙拖动')]
      : draft.id === 'f_counter' ? [D.FURNITURE.find(x => x.id === 'f_counter').name, _t('按住拖动换位置，点「转向」改朝向')] : null));
  }
  function renderBuild() {
    paintBuildKeys();
    if (!editMode || pull?.live) return;      // redrawing the card under the finger would end the touch on iPhone
    $('buildTabs').innerHTML = BUILD_TABS.map(([id, name]) => `<button class="subtab-btn ${buildTab === id ? 'active' : ''}" data-build="${id}">${name}</button>`).join('');
    $('buildTabs').querySelectorAll('[data-build]').forEach(b => { b.onclick = () => { buildTab = b.dataset.build; buildPick = null; liftSheet(SHEET_TABS.includes(buildTab)); renderBuild(); }; });
    const body = $('buildBody'), info = $('buildInfo');
    paintCard();
    pageTop(body, buildTab);
    // What the diner's level has not opened comes after the open pieces, greyed and not for sale: those of the next two levels, and one line for all the rest.
    const waits = f => f.id.startsWith('w_') ? lookWait('item', f.id) : f.id.startsWith('o_') ? lookWait('outdoor', f.id) : furnWait(f.id);
    // The cards of some pieces. Fixed order: a card never jumps away while the player buys or places it.
    const catalogue = every => {
      const shutAll = every.filter(waits), near = shutAll.filter(f => waits(f) <= dinerLevel() + 2), more = shutAll.length - near.length;
      const list = [...every.filter(f => !waits(f)), ...near].sort((a, b) => (b.prize && stockOf(b.id) ? 1 : 0) - (a.prize && stockOf(a.id) ? 1 : 0));
      return `<div class="build-grid">${list.map(f => {
        const n = stockOf(f.id), lv = waits(f), wall = f.id.startsWith('w_');
        if (lv) return `<button class="build-card shut" disabled aria-disabled="true">${buildPic(f)}<b>${f.name}</b><small>${areaLabel(f)}${wall ? '' : ' · ' + D.footprint(f).join('×')}</small><small>${_t`扩建到 ${lv} 级开放`}</small></button>`;
        return `<button class="build-card ${buildPick === f.id ? 'on' : ''} ${n ? '' : 'none'}" data-card="${f.id}">${buildPic(f)}<b>${f.name}</b><small>${areaLabel(f)}${wall ? '' : ' · ' + D.footprint(f).join('×')}</small><small>${n ? _t('可放 ') + n : f.prize ? _t('已全部挂好') : !wall && planned(f) ? planPic() + _t('材料制作') : COIN + D.money(f.cost ?? f.goldCost)}</small></button>`;
      }).join('')}</div>${more ? `<p class="build-more">${_t`还有 ${more} 件，扩建后开放`}</p>` : ''}`;
    };
    const bindCards = () => body.querySelectorAll('[data-card]').forEach(b => {
      b.onclick = () => { draft = null; buildPick = b.dataset.card; liftSheet(true); renderBuild(); showPicked(); };
    });
    if (buildTab === 'front') {
      const f = state.front;
      // Fronts the diner's level has not opened: after the open ones, greyed, the next two levels only, and one line for the rest.
      const styleWait = s => lookWait('front', s.id), styleShut = D.FRONT_STYLES.filter(styleWait), styleNear = styleShut.filter(s => styleWait(s) <= dinerLevel() + 2), styleMore = styleShut.length - styleNear.length;
      const styleChoices = _t`<div class="sub-head">门面款式（特别设计可提升招客）</div><div class="wall-choices door-choices">${[...D.FRONT_STYLES.filter(s => !styleWait(s)), ...styleNear].map(s => {
        if (styleWait(s)) return `<button class="shut" disabled aria-disabled="true"><i class="door-pic" style="--n:${s.style}"></i><span>${s.name}<small>${_t`扩建到 ${styleWait(s)} 级开放`}</small></span></button>`;
        const owned = !s.cost || f.ownedStyles.includes(s.id), active = f.styleId === s.id;
        return `<button class="${active ? 'on' : ''}" data-fstyle="${s.id}" ${owned || state.gold >= s.cost ? '' : 'disabled'}><i class="door-pic" style="--n:${s.style}"></i><span>${s.name}<small>${active ? _t('使用中') : owned ? (s.desc || _t('已拥有')) : `${COIN}${D.money(s.cost)} · ${s.desc}`}</small></span></button>`;
      }).join('')}</div>`;
      const colorChoices = _t`<div class="sub-head">门面涂装</div><div class="wall-choices">${D.FRONT_COLORS.map(c =>
        `<button class="${f.color === c.color ? 'on' : ''}" data-fcolor="${c.color}"><i class="wall-swatch" style="background:${c.color}"></i>${c.name}<small>${f.color === c.color ? _t('使用中') : _t('免费')}</small></button>`
      ).join('')}</div>`;
      const doorChoices = _t`<div class="sub-head">门面入口位置（沿外侧两道透明墙自由拖动）</div><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 4px;"><span style="font-size:12px;color:var(--muted);">当前在：<b>${f.doorSide === 'L' ? _t('左前透明墙') : _t('右前透明墙')}</b> · 按住门框拖动</span><button class="pill-btn ${draft?.kind === 'door' ? 'ok' : 'amber'}" id="btnMoveDoor">${draft?.kind === 'door' ? _t('✓ 拖动入口中') : _t('🚪 拖动门面入口')}</button></div>`;

      body.innerHTML = styleChoices + (styleMore ? `<p class="build-more">${_t`还有 ${styleMore} 件，扩建后开放`}</p>` : '') + colorChoices + doorChoices;
      if ($('btnMoveDoor')) {
        $('btnMoveDoor').onclick = () => {
          if (draft?.kind === 'door') deselect();
          else { liftSheet(false); selectDoor(); }
        };
      }
      body.querySelectorAll('[data-fstyle]').forEach(b => {
        b.onclick = () => {
          const s = D.FRONT_STYLES.find(x => x.id === b.dataset.fstyle);
          if (!s) return;
          if (!doorFree({...f,style:s.style})) { toast(_t('放不下，已放回原位')); return; }
          if (s.cost > 0 && !f.ownedStyles.includes(s.id)) {
            if (state.gold < s.cost) { toast(_t('金币不足')); return; }
            state.gold -= s.cost; book('big', s.cost);
            f.ownedStyles.push(s.id);
            cue('make');
          }
          f.styleId = s.id; f.style = s.style; noteGuide('restyle'); clearUndo();
          relocateOutdoorBlocked();
          saveState(); updateHUD(); liftSheet(false); renderBuild();
        };
      });
      body.querySelectorAll('[data-fcolor]').forEach(b => {
        b.onclick = () => { f.color = b.dataset.fcolor; noteGuide('restyle'); saveState(); liftSheet(false); renderBuild(); };
      });

      info.innerHTML = furnitureTotals() + '<br>' + _t('店外装饰摆放在地面，可拖动/转向/收回');
      return;
    }
    if (buildTab === 'look') {
      info.innerHTML = _t('墙面、地面和窗户只看喜好，不计装潢分。');
      renderWallLooks(body, () => { buildPick = null; liftSheet(false); renderBuild(); }, `<div class="sub-head">${_t('窗户')}</div>${catalogue(D.WALL_ITEMS.filter(f => f.window))}`);
      bindCards();
      return;
    }
    if (buildTab === 'post') {
      body.innerHTML = `<div class="build-grid">${postRoles().map(r => {
        const p = state.posts?.[r.id];
        return `<button class="build-card ${buildPick === 'post_' + r.id ? 'on' : ''} ${p ? '' : 'none'}" data-post="${r.id}"><span style="font-size:32px;line-height:1.3;">${r.ico}</span><b>${r.name}</b><small>${p ? POST_DIRS[p.rot || 0] : _t('自动站位')}</small></button>`;
      }).join('')}</div>`;
      body.querySelectorAll('[data-post]').forEach(b => {
        b.onclick = () => startPostDraft(b.dataset.post);
      });
      info.innerHTML = _t('点卡片放置或选中站位，按住站位或卡片拖到想要的格子，点「转向」调整待命朝向。');
      return;
    }
    body.innerHTML = catalogue(buildTab === 'wall' ? D.WALL_ITEMS.filter(f => !f.window && (!f.prize || stockOf(f.id) || state.walls.items.some(n => n.id === f.id)))
      : D.FURNITURE.filter(f => f.cat === buildTab && (!f.rare || hasFurniture(f))).concat(buildTab === 'decor' ? D.OUTDOOR_ITEMS : []));
    bindCards();
    info.innerHTML = furnitureTotals() + '<br>' + (buildTab === 'decor' ? _t('选一件摆设，点「摆放」，再把卡片拖到室内或街边；也可以直接按住卡片拖进去。')
      : buildTab === 'rug' ? _t('地毯铺在地上，桌子、炉灶和摆设都能压在上面。地毯之间不能叠。同一款摆几张，加成只算一次。') : _t('按住卡片拖进餐厅，或点「摆放」再拖。餐厅里的家具：按住拖动，点一下选中，再点转向或收回。双指放大缩小画面。'));
  }
  function setBuildMode(on) {
    logClose();
    if (on && visitScene) window.RIFT_SOCIAL?.leave();
    draft = null; clearUndo();
    if (on && windowUp()) closeDrawer();
    editMode = on; buildPick = null; buildTab = BUILD_TABS[0][0];
    $('app').classList.toggle('building', on);
    $('buildPanel').hidden = !on; liftSheet(false);
    renderBuild();
    pageTop($('buildBody'));
  }
  $('draftTurn').onclick = () => {
    if (!draft) return;
    const mark = () => pushUndo(takeUndo(draft.kind === 'post' ? 'P' : 'F', draft.kind === 'post' ? { role: draft.role } : pickOf(draft.from)));
    if (draft.id === 'f_counter' && draft.x >= 0) {
      const r = [1, 2, 3].map(k => ((draft.rot || 0) + k) % 4).find(r => cashierOk(draft.x, draft.y, r, draft.from));
      if (r === undefined) { toast(_t('柜台后方要留一格收银位，其他方向都被挡住了')); return; }
      mark(); draft.rot = draft.from.rot = r; noteGuide('turn');
      saveState();
      return;
    }
    const rot = ((draft.rot || 0) + 1) % 4;
    if (draft.kind === 'floor' && !roomFree({...draft,rot},draft.from)) {
      toast(_t('转向后空间不足，请先移动家具'));
      return;
    }
    mark(); draft.rot = draft.from.rot = rot; noteGuide('turn');
    saveState();
    if (draft.kind === 'post') renderBuild();
  };
  $('trayClose').onclick = deselect;
  $('draftStore').onclick = () => storeDraft();
  $('draftUndo').onclick = undoPlace;
  $('btnBuildDone').onclick = () => setBuildMode(false);
  for (const name of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) $('buildKeys').addEventListener?.(name, e => restRenderer?.beside(e));
  // While building, and on the picture of a diner at work or visited, two fingers zoom the diner, never the page (Safari asks here).
  document.addEventListener('gesturestart', e => { if (editMode || e.target?.id === 'restCanvas') e.preventDefault(); });
  // The card of the tray is dragged into the diner. A piece that is let go where it does not fit is on the card again.
  const tray = $('buildTray');
  tray.onpointerdown = e => {
    const id = e.isPrimary !== false && e.target.closest?.('.tray-card.ready')?.dataset.tray;
    if (!id) return;
    pull = { id, x: e.clientX, y: e.clientY, live: false };
    tray.setPointerCapture?.(e.pointerId);
  };
  tray.onpointermove = e => {
    if (!pull || pull.list) return;
    if (!pull.live) {
      if (Math.hypot(e.clientX - pull.x, e.clientY - pull.y) < 8) return;
      pull.live = true;                       // first, so that the card under the finger is not drawn anew
      if (!startDraft(pull.id)) { pull = null; return; }
      $('buildPanel').classList.toggle('pulling', true);
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
    }
    restRenderer.carry(e.clientX, e.clientY);
  };
  const endPull = e => {
    if (pull?.list) return;
    const was = pull; pull = null;
    if (!was) return;
    if (!was.live) { if (e?.type !== 'pointercancel') toast(_t('按住这张卡片，拖进餐厅')); return; }
    $('buildPanel').classList.toggle('pulling', false);
    restRenderer.carry(null);
    const id = was.id;
    dropDraft(true);
    if (!draft) { buildPick = id; renderBuild(); }
  };
  tray.onpointerup = tray.onpointercancel = endPull;
  tray.oncontextmenu = () => false;
  // Scrolling the catalogue raises it, a touch on the diner lowers it.
  let browsing = 0;
  $('buildBody').onpointerdown = () => { browsing = Date.now(); };
  $('buildBody').onwheel = () => { browsing = Date.now(); };
  $('buildBody').onscroll = () => { if (!pull?.live && Date.now() - browsing < 1500 && SHEET_TABS.includes(buildTab)) { browsing = 0; liftSheet(true); } };
  // Holding a card of the list (about 350 ms, finger still) takes one piece out of stock and puts it under the finger, selected.
  // Letting go over the diner drops it, as when it is dragged from the info card; over the panel it goes back. A finger that moves, scrolls or is
  // taken over by the browser is a scroll, not a hold. Once the hold is on, the list neither scrolls nor is drawn anew (iPhone would end the touch).
  const LONG_MS = 350, listBody = $('buildBody');
  let cardPress = null, ignoreClick = false;
  const endPress = () => { clearTimeout(cardPress?.timer); cardPress = null; };
  function holdCard() {
    const p = cardPress; cardPress = null;
    if (!p || !editMode || pull) return;
    ignoreClick = true;                                 // the click that follows this press is not a pick
    if (!p.post && !stockOf(p.id)) {                    // nothing in stock: nothing is spent, the card opens
      draft = null; buildPick = p.id; liftSheet(true); renderBuild(); showPicked();
      toast(_t('库存里没有，先制作或购买'));
      return;
    }
    const made = p.post && !state.posts[p.id];
    pull = { id: p.id, live: true, list: true, post: p.post, fresh: !p.post || made, pid: p.pid, x: p.x, y: p.y };   // first, so that the list is not drawn anew
    if (!(p.post ? startPostDraft(p.id) : startDraft(p.id))) { pull = null; return; }
    liftSheet(false);
    $('buildPanel').classList.toggle('pulling', true);
    listBody.setPointerCapture?.(p.pid);
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch {} }
    restRenderer.carry(p.cx, p.cy);
  }
  function endHold(e) {
    const was = pull; pull = null;
    $('buildPanel').classList.toggle('pulling', false);
    restRenderer.carry(null);
    const back = e.type === 'pointercancel' || e.clientY > $('buildPanel').getBoundingClientRect().top;
    if (back) { if (was.fresh) cancelFresh(); else putBack(); }
    else dropDraft(was.fresh);
    if (!draft && !was.post) buildPick = was.id;
    renderBuild();
  }
  listBody.addEventListener?.('pointerdown', e => {
    ignoreClick = false;
    if (!editMode || pull || e.isPrimary === false || e.button > 0) return;
    const card = e.target?.closest?.('[data-card],[data-post]');
    if (!card) return;
    endPress();
    cardPress = { id: card.dataset.card || card.dataset.post, post: !!card.dataset.post, pid: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, timer: setTimeout(holdCard, LONG_MS) };
  });
  listBody.addEventListener?.('pointermove', e => {
    if (cardPress && e.pointerId === cardPress.pid) { if (Math.hypot(e.clientX - cardPress.x, e.clientY - cardPress.y) > 8) endPress(); else Object.assign(cardPress, { cx: e.clientX, cy: e.clientY }); return; }
    if (pull?.list && e.pointerId === pull.pid) restRenderer.carry(e.clientX, e.clientY);
  });
  for (const name of ['pointerup', 'pointercancel']) listBody.addEventListener?.(name, e => {
    if (pull?.list && e.pointerId === pull.pid) endHold(e); else endPress();
  });
  listBody.addEventListener?.('scroll', endPress);
  listBody.addEventListener?.('touchmove', e => { if (pull?.list) e.preventDefault(); }, { passive: false });
  listBody.addEventListener?.('contextmenu', e => { if (cardPress || pull?.list) e.preventDefault(); });
  listBody.addEventListener?.('click', e => {
    if (ignoreClick) { ignoreClick = false; e.stopPropagation(); e.preventDefault(); return; }
    if (!editMode || !LOOK_TABS.includes(buildTab) || $('buildPanel').classList.contains('up')) return;
    if (e.target?.closest?.('#btnMoveDoor')) return;
    e.stopPropagation();
    e.preventDefault();
    liftSheet(true);
  }, true);
  // The top handle can be dragged up or down to raise or lower the sheet, and tapped to toggle.
  const liftBtn = $('buildLift');
  let sheetDrag = null, liftedAt = 0;
  function sheetRange() {
    const panel = $('buildPanel'), baseH = panel.getBoundingClientRect?.().height || 260;
    const trayOpen = !$('buildTray').hidden;
    const factor = trayOpen ? ((window.innerHeight || 800) <= 600 ? 1.12 : 1.72) : 2.08;
    return { baseH, maxH: baseH * factor };
  }
  liftBtn.onpointerdown = e => {
    if (e.isPrimary === false) return;
    const panel = $('buildPanel'), startUp = panel.classList.contains('up');
    const { baseH, maxH } = sheetRange();
    sheetDrag = { y: e.clientY, lastY: e.clientY, lastT: Date.now(), vel: 0, startUp, moved: false, baseH, maxH, startH: startUp ? maxH : baseH };
    liftBtn.setPointerCapture?.(e.pointerId);
  };
  liftBtn.onpointermove = e => {
    if (!sheetDrag) return;
    const dy = e.clientY - sheetDrag.y;
    const panel = $('buildPanel');
    if (!sheetDrag.moved && Math.abs(dy) >= 6) {
      sheetDrag.moved = true;
      panel.classList.toggle('dragging', true);
    }
    if (sheetDrag.moved) {
      const h = Math.max(sheetDrag.baseH, Math.min(sheetDrag.maxH, sheetDrag.startH - dy));
      const sheet = panel.querySelector?.('.build-sheet');
      if (sheet?.style) sheet.style.height = h + 'px';
      if ($('buildFloat').style) $('buildFloat').style.bottom = (h + 8) + 'px';
    }
    const now = Date.now(), dt = now - sheetDrag.lastT;
    if (dt > 0) sheetDrag.vel = (e.clientY - sheetDrag.lastY) / dt;
    sheetDrag.lastY = e.clientY; sheetDrag.lastT = now;
  };
  const endLiftDrag = e => {
    const d = sheetDrag; sheetDrag = null;
    if (!d) return;
    const panel = $('buildPanel'), sheet = panel.querySelector?.('.build-sheet');
    panel.classList.toggle('dragging', false);
    if (sheet?.style) sheet.style.height = '';
    if ($('buildFloat').style) $('buildFloat').style.bottom = '';
    if (e?.type === 'pointercancel') { liftSheet(d.startUp); return; }
    liftedAt = Date.now();      // an iPhone sends the click of the same tap a little later: it must not turn the sheet round again
    if (!d.moved) { liftSheet(!d.startUp); return; }
    const dy = (e.clientY ?? d.lastY) - d.y;
    const curH = Math.max(d.baseH, Math.min(d.maxH, d.startH - dy));
    const wantUp = d.vel < -0.35 ? true : d.vel > 0.35 ? false : (d.startUp ? dy < 30 && curH > (d.baseH + d.maxH) / 2 : dy <= -30 || curH > (d.baseH + d.maxH) / 2);
    liftSheet(wantUp);
  };
  liftBtn.onpointerup = liftBtn.onpointercancel = endLiftDrag;
  liftBtn.onclick = () => { if (Date.now() - liftedAt < 500) return; liftSheet(!$('buildPanel').classList.contains('up')); };
  document.addEventListener('pointerdown', e => { if (editMode && !e.target?.closest?.('#buildPanel, #guideTalk, #guideCatch')) liftSheet(false); });

