// Runs in the page. Reports visible text that leaves its box, the screen, or overlaps other text,
// and visible Chinese in the English game. Returns { han, out, edge, overlap, uneven, ring, small, bar }.
// bar: result cards and messages that reach the bar on top or the home bar, and anything else drawn over the bar on top.
// ring: words in the middle of a battle ring that leave its cream plate. small: text under 10 px.
(() => {
  const W = innerWidth, H = innerHeight, han = new Set(), out = new Set(), edge = new Set(), overlap = new Set();
  const missions = document.getElementById('missions');
  if (missions?.clientWidth) {
    if (missions.scrollWidth > missions.clientWidth || missions.getBoundingClientRect().right > W + 1)
      out.add('Adventure exceeds the screen width');
    for (const el of [missions, ...missions.querySelectorAll('*')]) {
      if (el.id !== 'raidSlides' && el.clientWidth && el.scrollWidth > el.clientWidth &&
          /^(auto|scroll)$/.test(getComputedStyle(el).overflowX))
        out.add('Unexpected horizontal scroll in adventure: ' + (el.id || el.className));
    }
    const slides = document.getElementById('raidSlides');
    if (slides?.clientWidth && slides.children.length > 1 &&
        (slides.scrollWidth <= slides.clientWidth || !/^(auto|scroll)$/.test(getComputedStyle(slides).overflowX)))
      out.add('Boss difficulty cannot scroll');
  }
  // Layers that let taps through (the whole ring is one) are invisible to elementsFromPoint, so all take taps while measuring.
  const tapAll = document.head.appendChild(document.createElement('style')); tapAll.textContent = '*{pointer-events:auto!important}';
  const ring = new Set(), small = new Set();
  const solid = e => { const cs = getComputedStyle(e), a = cs.backgroundColor.match(/[\d.]+/g) || []; return !(e instanceof SVGElement) && +cs.opacity > .8 && (cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage) || (a.length === 3 || +a[3] > .8)); };
  // Is this element the topmost thing with a body at the point? Clear layers above it do not hide it.
  const onTop = (el, x, y) => { for (const e of document.elementsFromPoint(x, y)) { if (e === el || el.contains(e) || e.contains(el)) return true; if (solid(e)) return false; } return false; };
  const visible = el => {
    if (el.closest('#raidSlides [aria-hidden="true"]:not(.game-sprite)')) return false;      // boss cards waiting beside the one in the middle
    for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || p.hidden) return false;
    }
    return true;
  };
  // The box a reader sees around a text: the nearest ancestor with a border, a background, or that clips.
  const boxOf = el => {
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      const framed = parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0 || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none';
      const clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
      if (framed || clips) return { el: p, cs, clips, scroll: /auto|scroll/.test(cs.overflowX + cs.overflowY) };
    }
    return null;
  };
  const name = el => (el.id ? '#' + el.id : el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : el.tagName.toLowerCase());
  const texts = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = n.data.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || ['SCRIPT', 'STYLE', 'OPTION', 'TITLE'].includes(el.tagName)) continue;
    if (!visible(el)) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    // Off screen vertically means a scrolled list: only check what is on screen.
    let onScreen = rects.filter(r => r.bottom > 0 && r.top < H);
    // Nor what a list has scrolled away above or below itself.
    for (let p = el; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { const b = p.getBoundingClientRect(); onScreen = onScreen.filter(r => r.top >= b.top - 1 && r.bottom <= b.bottom + 1); }
    if (!onScreen.length) continue;
    const label = t.slice(0, 32) + ' <' + name(el) + '>';
    if (/[\u3400-\u9fff]/.test(t) && !el.closest('[translate="no"]')) han.add(t.slice(0, 40));
    // Text under a window or card is not seen: skip it.
    const seen = onScreen.some(r => [r.left + Math.min(r.width / 2, 6), r.left + r.width / 2, r.right - Math.min(r.width / 2, 6)].some(x => onTop(el, Math.min(W - 1, Math.max(0, x)), Math.min(H - 1, Math.max(0, r.top + r.height / 2)))));
    if (!seen) continue;
    for (const r of onScreen) if (r.right > W + 1 || r.left < -1) { edge.add(label + ' @' + Math.round(r.left) + '..' + Math.round(r.right)); break; }
    if (parseFloat(getComputedStyle(el).fontSize) < 10) small.add(label + ' ' + getComputedStyle(el).fontSize);
    const centre = el.closest('.ring-center, .burst-meter');
    if (centre) {
      const c = centre.getBoundingClientRect(), R = c.width * (centre.matches('.burst-meter') ? 174 : 114) / 360, cx = c.left + c.width / 2, cy = c.top + c.height / 2;
      const far = Math.max(...onScreen.flatMap(r => [r.left, r.right].flatMap(x => [r.top + 2, r.bottom - 2].map(y => Math.hypot(x - cx, y - cy)))));
      if (far > R + 1) ring.add(label + ' +' + Math.round(far - R) + 'px');
    }
    // Cut by a clipping box further out, such as the scene. Lists are not counted: they scroll.
    for (let q = el; q.parentElement && q.parentElement !== document.body && getComputedStyle(q).position !== 'fixed'; q = q.parentElement) {
      const p = q.parentElement, o = getComputedStyle(p); if (/auto|scroll/.test(o.overflowX + o.overflowY)) break;
      if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
      const b = p.getBoundingClientRect(); if (onScreen.some(r => r.bottom > b.bottom + 1 || r.top < b.top - 1 || r.right > b.right + 1 || r.left < b.left - 1)) { out.add(label + ' cut by ' + name(p)); break; }
    }
    const box = boxOf(el);
    if (box && !box.scroll) {
      const b = box.el.getBoundingClientRect(), pad = 1;
      for (const r of onScreen) {
        if (r.left < b.left - pad || r.right > b.right + pad || r.top < b.top - pad || r.bottom > b.bottom + pad) {
          out.add(label + ' in ' + name(box.el) + (box.clips ? ' (cut)' : ' (spills)')); break;
        }
      }
    }
    // Ellipsis means the text is cut on purpose; still list it so a human can judge.
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.add(label + ' (ellipsis)');
    texts.push({ label, rects: onScreen, el });
  }
  // Two different texts drawn on top of each other.
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j];
    if (/^\p{Extended_Pictographic}\uFE0F? </u.test(a.label) && a.label === b.label) continue;   // fruit on one plant
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    for (const r of a.rects) for (const s of b.rects) {
      const x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
      if (x > 3 && y > 4) {
        // Ignore text hidden under an overlay card: the top element at the overlap centre must be one of them.
        const cx = Math.max(r.left, s.left) + x / 2, cy = Math.max(r.top, s.top) + y / 2;
        if (onTop(a.el, cx, cy) && onTop(b.el, cx, cy)) overlap.add(a.label + ' x ' + b.label);
      }
    }
  }
  // Keys, pills and cards that stick out of the card or window around them.
  const framedEls = [...document.querySelectorAll('button, .pill-btn, .subtab-btn, .card-row, .account-card, [class*=pill]')].filter(el => visible(el));
  for (const el of framedEls) {
    const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > H) continue;
    const top = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + r.width / 2)), Math.min(H - 1, Math.max(0, r.top + r.height / 2)));
    if (!top || !(el.contains(top) || top.contains(el))) continue;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p), framed = parseFloat(cs.borderLeftWidth) > 0 || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') || cs.overflowX !== 'visible';
      if (!framed) continue;
      const b = p.getBoundingClientRect();
      if (r.right > b.right + 1 || r.left < b.left - 1) out.add((el.textContent.trim().slice(0, 24) || name(el)) + ' <' + name(el) + '> sticks out of ' + name(p) + (/auto|scroll/.test(cs.overflowX) ? ' (side-scroll)' : ''));
      break;
    }
  }
  // Icons and counts inside a key that reach past its edge.
  for (const el of document.querySelectorAll('button')) {
    const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > H || !visible(el) || !onTop(el, r.left + r.width / 2, r.top + r.height / 2)) continue;
    const past = [...el.children].some(k => { if (getComputedStyle(k).position === 'absolute' || !visible(k)) return false; const q = k.getBoundingClientRect(); return q.width && (q.right > r.right + 1 || q.left < r.left - 1); });
    if (past || el.scrollWidth > el.clientWidth + 2 && ![...el.querySelectorAll('*')].some(k => getComputedStyle(k).position === 'absolute')) out.add('KEY ' + (el.textContent.trim().slice(0, 24) || name(el)) + ' is too narrow for what it holds');
  }
  // Keys pushed out of a scene that does not scroll: nobody can press them.
  for (const el of document.querySelectorAll('button')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    for (let q = el; q.parentElement && q.parentElement !== document.body && getComputedStyle(q).position !== 'fixed'; q = q.parentElement) {
      const o = getComputedStyle(q.parentElement); if (/auto|scroll/.test(o.overflowX + o.overflowY)) break;
      if (o.overflowY === 'visible') continue;
      const b = q.parentElement.getBoundingClientRect();
      if (r.bottom > b.bottom + 4 || r.top < b.top - 4) { out.add('KEY ' + (el.textContent.trim().slice(0, 16) || name(el)) + ' cut by ' + name(q.parentElement)); break; }
    }
  }
  const bar = new Set(), top = document.getElementById('topBar'), low = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bot')) || 0;
  if (top && visible(top)) {
    const b = top.getBoundingClientRect();
    for (const el of document.querySelectorAll('.toast.show, .loot-card, .adv-card, .away-card, .pause-card, .cruise-card, .trader-call, .exp-event')) {
      const r = el.getBoundingClientRect(); if (!r.height || !visible(el)) continue;
      if (r.top < b.bottom) bar.add(name(el) + ' starts ' + Math.round(b.bottom - r.top) + 'px too high');
      if (r.bottom > H - low + 1) bar.add(name(el) + ' ends ' + Math.round(r.bottom - H + low) + 'px too low');
    }
    for (let x = 4; x < W; x += 24) for (let y = 4; y < b.bottom - 2; y += 12) {
      const over = document.elementsFromPoint(x, y).find(e => !e.contains(top) && (top.contains(e) || solid(e)));
      if (over && !top.contains(over) && !over.closest('.merchant-modal, .ask-modal, .cover-screen, .drop-veil')) bar.add(name(over) + ' covers the bar on top');
    }
  }
  // A row of keys where one wraps to more lines than its neighbours.
  const lines = el => { const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.25; const rg = document.createRange(); rg.selectNodeContents(el); const rs = [...rg.getClientRects()].filter(q => q.width > 1); if (!rs.length) return 0; const ys = new Set(rs.map(q => Math.round(q.top / (lh * .6)))); return ys.size; };
  const uneven = new Set();
  document.querySelectorAll('*').forEach(row => {
    const cs = getComputedStyle(row); if (!/flex|grid/.test(cs.display) || !visible(row)) return;
    const keys = [...row.children].map(k => k.classList.contains('key-wrap') ? k.firstElementChild : k).filter(k => k && k.matches('button, .pill-btn, .subtab-btn') && visible(k));
    if (keys.length < 2) return;
    const byTop = new Map(); for (const k of keys) { const t = Math.round(k.getBoundingClientRect().top); (byTop.get(t) || byTop.set(t, []).get(t)).push(k); }
    for (const group of byTop.values()) { if (group.length < 2) continue; const n = group.map(lines); if (Math.max(...n) > Math.min(...n) && Math.max(...n) > 1) uneven.add(group.map((k, i) => k.textContent.trim().slice(0, 14) + '(' + n[i] + ')').join(' | ')); }
  });
  tapAll.remove();
  return { ring: [...ring], small: [...small], han: [...han], out: [...out], edge: [...edge], overlap: [...overlap], uneven: [...uneven], bar: [...bar] };
})()
