// Runs in the page. The height of every framed box and key, and the text lines of every key, by kind.
// { kind: { h: [heights], n: [lines], t: [texts] } }. drift.mjs compares the English game with the Chinese one.
(() => {
  const kinds = {}, STATE = /^(on|off|active|open|hot|new|ok|sel|selected|picked|show|short|can|ready|locked|disabled|done|go|has-.*|is-.*|t\d|tier-?\d|r\d)$/;
  const shown = el => { for (let p = el; p && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; } return true; };
  const sig = el => el.tagName.toLowerCase() + [...el.classList].filter(c => !STATE.test(c)).sort().map(c => '.' + c).join('');
  const lines = el => { const g = document.createRange(), ys = []; g.selectNodeContents(el); for (const r of g.getClientRects()) if (r.width > 2 && r.height > 6 && r.height < 40) { const y = r.top + r.height / 2; if (!ys.some(v => Math.abs(v - y) < 6)) ys.push(y); } return ys.length; };
  const top = [...document.querySelectorAll('.drawer.open, dialog[open], [role=dialog]')].filter(shown).pop();
  for (const el of (top || document.body).querySelectorAll('*')) {
    if (el instanceof SVGElement || el.closest('svg,canvas,script,style')) continue;
    const r = el.getBoundingClientRect(); if (r.width < 12 || r.height < 8) continue;
    const cs = getComputedStyle(el), key = el.matches('button,select,.pill-btn,.subtab-btn');
    if (!key && !(parseFloat(cs.borderTopWidth) > 0 || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none')) continue;
    if (el.matches('.game-sprite,.sprite,img,i') || !el.textContent.trim() || !shown(el)) continue;
    const home = el.closest('[id]'), k = (home && home !== el ? '#' + home.id.replace(/\d+$/, 'N') + ' ' : '') + (el.id ? '#' + el.id.replace(/\d+$/, 'N') : sig(el));
    const g = kinds[k] ||= { h: [], n: [], t: [] };
    g.h.push(Math.round(r.height)); if (key) g.n.push(lines(el)); g.t.push(el.textContent.trim().replace(/\s+/g, ' ').slice(0, 60));
  }
  // Names and headings inside a box of fixed height: a second line there moves what is below without changing the box.
  for (const el of (top || document.body).querySelectorAll('b,strong,h1,h2,h3,h4,small,em,[class*=title],[class*=head],[class*=name]')) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.data.trim()) || !shown(el) || el.closest('button,svg')) continue;
    const up = el.parentElement, home = el.closest('[id]'), g = kinds['text ' + (home ? '#' + home.id.replace(/\d+$/, 'N') + ' ' : '') + sig(up) + ' > ' + sig(el)] ||= { h: [], n: [], t: [] };
    g.h.push(Math.round(el.getBoundingClientRect().height)); g.n.push(lines(el)); g.t.push(el.textContent.trim().replace(/\s+/g, ' ').slice(0, 60));
  }
  return kinds;
})()
