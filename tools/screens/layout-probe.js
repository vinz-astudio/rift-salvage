// Runs in the page. Reports visible text that leaves its box, the screen, or overlaps other text,
// and visible Chinese in the English game. Returns { han, out, edge, overlap }.
(() => {
  const W = innerWidth, H = innerHeight, han = new Set(), out = new Set(), edge = new Set(), overlap = new Set();
  const visible = el => {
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
    const onScreen = rects.filter(r => r.bottom > 0 && r.top < H);
    if (!onScreen.length) continue;
    const label = t.slice(0, 32) + ' <' + name(el) + '>';
    if (/[\u3400-\u9fff]/.test(t) && !el.closest('[translate="no"]')) han.add(t.slice(0, 40));
    // Text under a window or card is not seen: skip it.
    const seen = onScreen.some(r => { const x = Math.min(W - 1, Math.max(0, r.left + Math.min(r.width / 2, 6))), y = Math.min(H - 1, Math.max(0, r.top + r.height / 2)); const top = document.elementFromPoint(x, y); return top && (el.contains(top) || top.contains(el) && top.children.length === 0 || top === el); });
    if (!seen) continue;
    for (const r of onScreen) if (r.right > W + 1 || r.left < -1) { edge.add(label + ' @' + Math.round(r.left) + '..' + Math.round(r.right)); break; }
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
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    for (const r of a.rects) for (const s of b.rects) {
      const x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
      if (x > 3 && y > 4) {
        // Ignore text hidden under an overlay card: the top element at the overlap centre must be one of them.
        const cx = Math.max(r.left, s.left) + x / 2, cy = Math.max(r.top, s.top) + y / 2, top = document.elementFromPoint(cx, cy);
        if (top && (a.el.contains(top) || b.el.contains(top))) overlap.add(a.label + ' x ' + b.label);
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
  return { han: [...han], out: [...out], edge: [...edge], overlap: [...overlap], uneven: [...uneven] };
})()
