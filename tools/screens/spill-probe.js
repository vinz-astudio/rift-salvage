// Runs in the page. What sticks out of the box it belongs to, and words that lie on other words.
// Boxes: elements with a background or a border. A part taken out of the flow (position absolute or fixed) may stick out on purpose and is left out.
(() => {
  const out = new Set(), TOL = 1.5;
  const shown = el => { for (let p = el; p && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return false; } return true; };
  const name = el => { const home = el.closest('[id]'); return (home ? '#' + home.id.replace(/\d+$/, 'N') + ' ' : '') + (home === el ? '' : el.tagName.toLowerCase() + [...el.classList].slice(0, 2).map(c => '.' + c).join('')); };
  const say = el => (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const boxed = cs => (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/, 0\)$/.test(cs.backgroundColor)) || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0;
  const top = [...document.querySelectorAll('.drawer.open, dialog[open], [role=dialog]')].filter(shown).pop() || document.body, W = innerWidth, H = innerHeight;
  // The part of a rectangle that the scrollers and clips above it let through.
  const seen = (el, r) => { let b = { l: r.left, t: r.top, r: r.right, b: r.bottom }; for (let p = el; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = p.getBoundingClientRect(); b = { l: Math.max(b.l, q.left), t: Math.max(b.t, q.top), r: Math.min(b.r, q.right), b: Math.min(b.b, q.bottom) }; } } return { l: Math.max(b.l, 0), t: Math.max(b.t, 0), r: Math.min(b.r, W), b: Math.min(b.b, H) }; };
  const words = [];
  // A layer over the page (a window, a sticky row) hides what is under it: that is no collision.
  const floats = (a, b) => { for (let p = a; p && !p.contains(b); p = p.parentElement) if (/absolute|fixed|sticky/.test(getComputedStyle(p).position)) return true; return false; };
  for (const el of top.querySelectorAll('*')) {
    if (el instanceof SVGElement || /^(SCRIPT|STYLE|OPTION)$/.test(el.tagName) || el.closest('svg')) continue;
    const texts = [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim()), pic = /^(IMG|CANVAS)$/.test(el.tagName), cs = getComputedStyle(el);
    if (!texts.length && !pic && !boxed(cs)) continue;
    let rects = [el.getBoundingClientRect()];
    if (texts.length) { const g = document.createRange(); rects = texts.flatMap(n => { g.selectNodeContents(n); return [...g.getClientRects()]; }).filter(r => r.width > 2); if (boxed(cs)) rects.push(el.getBoundingClientRect()); }
    rects = rects.filter(r => r.width > 2 && r.height > 2); if (!rects.length || !shown(el)) continue;
    for (let p = texts.length && boxed(cs) ? el : cs.position === 'absolute' || cs.position === 'fixed' ? null : el.parentElement; p && p !== top; p = p.parentElement) {
      const ps = getComputedStyle(p), q = p.getBoundingClientRect();
      if (/auto|scroll|hidden|clip/.test(ps.overflowX + ps.overflowY)) break;
      if (boxed(ps) && q.width > 6) { const r = rects.find(r => r.right > q.right + TOL || r.left < q.left - TOL || r.bottom > q.bottom + TOL || r.top < q.top - TOL);
        if (r) out.add('OUT ' + name(el) + ' of ' + name(p) + ' by ' + Math.round(Math.max(r.right - q.right, q.left - r.left, r.bottom - q.bottom, q.top - r.top)) + ' "' + say(el) + '"'); break; }
      if (ps.position === 'absolute' || ps.position === 'fixed') break;
    }
    if (texts.length) for (const r of rects.slice(0, 6)) { const s = seen(el, r); if (s.r - s.l > 3 && s.b - s.t > 6) words.push({ el, ...s }); }
  }
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) {
    const a = words[i], b = words[j]; if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el) || floats(a.el, b.el) || floats(b.el, a.el)) continue;
    const x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (x > 3 && y > 5) { const hit = document.elementsFromPoint((Math.max(a.l, b.l) + Math.min(a.r, b.r)) / 2, (Math.max(a.t, b.t) + Math.min(a.b, b.b)) / 2); if (hit.includes(a.el) && hit.includes(b.el) && !hit.slice(0, Math.max(hit.indexOf(a.el), hit.indexOf(b.el))).some(e => !e.contains(a.el) && !e.contains(b.el) && /rgb\(/.test(getComputedStyle(e).backgroundColor))) out.add('OVER ' + name(a.el) + ' "' + say(a.el) + '" with ' + name(b.el) + ' "' + say(b.el) + '"'); }
  }
  return [...out];
})()
