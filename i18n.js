// Language choice and text lookup. Loads after lang-en.js and before every other script.
// Chinese text in the code is the key. _t('字') looks up a plain text; _t`有 ${n} 个`
// looks up the key '有 {0} 个'. The key rule must match tools/i18n-keys.cjs.
(function (g) {
  const KEY = 'rift_lang_v1';
  const NAMES = { zh: '中文', en: 'English' };
  const HAN = /[\u3400-\u9fff]/;
  const EN = g.RIFT_EN || {};

  function pick() {
    try {
      const v = localStorage.getItem(KEY);
      if (NAMES[v]) return v;
      // A player who already has a save keeps the language the game had.
      if (localStorage.getItem('rift_bistro_v7')) return 'zh';
    } catch {}
    return /^zh/i.test((g.navigator && navigator.language) || '') ? 'zh' : 'en';
  }
  const lang = pick();
  const dict = lang === 'en' ? EN : null;
  const miss = new Set();

  const join = (s, v) => { let o = s[0]; for (let i = 1; i < s.length; i++) o += String(v[i - 1]) + s[i]; return o; };
  // English lines like "Price 48 · Stock 4 · Owned 0" wrap only at the dots, so a line never
  // ends with half a pair ("Stock" here, "4" on the next line). Text inside tags is left alone.
  const NB = '\u00a0';
  function pairs(text) {
    if (typeof text !== 'string' || !text.includes(' · ')) return text;
    // Split at " · " outside tags; inside a short segment, spaces outside tags become no-break spaces.
    const segs = []; let cur = '', tag = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '<') tag = true; else if (ch === '>') tag = false;
      if (!tag && text.startsWith(' · ', i)) { segs.push(cur); cur = ''; i += 2; continue; }
      cur += ch;
    }
    segs.push(cur);
    return segs.map(seg => {
      if (seg.replace(/<[^>]*>/g, '').trim().length > 26) return seg;
      return seg.split(/(<[^>]*>)/).map(part => part[0] === '<' ? part : part.replace(/(\S|^) (?=\S|$)/g, (m, a) => a + NB)).join('').replace(/^\u00a0|\u00a0$/g, ' ');
    }).join(' · ');
  }
  function _t(s, ...v) {
    if (typeof s === 'string') {
      if (!dict) return s;
      const hit = dict[s];
      if (hit != null) return pairs(hit);
      miss.add(s);
      return any(s);
    }
    if (!dict) return join(s, v);
    const key = join(s, s.slice(1).map((_, i) => '{' + i + '}'));
    const hit = dict[key];
    if (hit == null) { miss.add(key); return join(s, v); }
    return pairs(hit.replace(/\{(\d+)\}/g, (_, i) => String(v[i])));
  }

  // English back to the Chinese key, for names that older saves stored as text.
  let back = null;
  _t.src = text => {
    if (!back) { back = new Map(); for (const [k, v] of Object.entries(EN)) if (!back.has(v)) back.set(v, k); }
    return back.get(text) ?? text;
  };

  // Text the code did not produce (names inside old saves, other players' dishes):
  // translate known words, longest first, and keep the rest.
  let words = null, longest = 0;
  function load() {
    if (words) return;
    words = new Map();
    for (const [k, v] of Object.entries(dict)) if (k.length <= 16 && HAN.test(k) && !/[{<]/.test(k) && !/^\s|\s$/.test(k)) { words.set(k, v); longest = Math.max(longest, k.length); }
  }
  // Names that a player wrote stay as they are (Vinz). The names the game gives ('炭烤·辐射鱼') are made of its own words only: those are translated.
  const own = new Set();
  let ownRx = null;
  _t.own = name => {
    const n = dict && typeof name === 'string' ? name.trim() : '';
    if (!HAN.test(n) || own.has(n)) return;
    load();
    if (words.has(n) || n.split(/[·的]/).every(p => !HAN.test(p) || words.has(p))) return;
    own.add(n); ownRx = null;
  };
  function any(text) {
    if (!dict || typeof text !== 'string' || !HAN.test(text)) return text;
    if (own.size) {
      ownRx ||= new RegExp('(' + [...own].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')');
      if (ownRx.test(text)) return text.split(ownRx).map((p, i) => i % 2 ? p : some(p)).join('');
    }
    return some(text);
  }
  function some(text) {
    if (!HAN.test(text)) return text;
    const whole = dict[text.trim()];
    if (whole != null) return text.replace(text.trim(), () => whole);
    load();
    const out = [];
    let i = 0, plain = '';
    while (i < text.length) {
      let found = 0;
      if (HAN.test(text[i])) for (let n = Math.min(longest, text.length - i); n > 0; n--) if (words.has(text.substr(i, n))) { found = n; break; }
      if (!found) {
        // '的' only links two names: drop it when both sides are translated.
        if (text[i] === '的' && out.length && !plain) { i++; continue; }
        plain += text[i++];
        continue;
      }
      if (plain) { out.push([plain, false]); plain = ''; }
      out.push([words.get(text.substr(i, found)), true]);
      i += found;
    }
    if (plain) out.push([plain, false]);
    return out.reduce((a, [p, tr], n) => a + (n && tr && out[n - 1][1] ? ' ' : '') + p, '');
  }
  _t.any = any;

  // Static page text and anything rendered from saved data.
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const keep = el => el && el.closest && el.closest('[translate="no"],script,style,textarea,input');
  // Written only when it changes: a name that stays partly Chinese would wake the watcher below for ever.
  function fixAttr(el, a) { const v = el.getAttribute(a), t = v && HAN.test(v) ? any(v) : v; if (t !== v) el.setAttribute(a, t); }
  function fixNode(n) {
    if (n.nodeType === 3) { if (HAN.test(n.data) && !keep(n.parentElement)) { const t = any(n.data); if (t !== n.data) n.data = t; } return; }
    if (n.nodeType !== 1 || keep(n)) return;
    for (const a of ATTRS) fixAttr(n, a);
    for (const c of n.childNodes) fixNode(c);
  }

  function set(next) {
    if (!NAMES[next] || next === lang) return;
    try { localStorage.setItem(KEY, next); } catch {}
    try { g.dispatchEvent(new Event('rift-lang-reload')); } catch {}
    location.reload();
  }
  // Two buttons in their own language. translate="no" keeps the names as they are.
  const picker = () => `<div class="lang-switch" translate="no" role="group" aria-label="Language">${Object.entries(NAMES).map(([id, name]) =>
    `<button type="button" class="${id === lang ? 'on' : ''}" data-lang="${id}">${name}</button>`).join('')}</div>`;
  function bind(root) {
    (root || document).querySelectorAll('.lang-switch [data-lang]').forEach(b => { b.onclick = () => set(b.dataset.lang); });
  }

  g._t = _t;
  g.RIFT_I18N = { lang, names: NAMES, set, picker, bind, any, miss };

  if (!dict || !g.document) return;
  document.documentElement.lang = 'en';
  document.title = any(document.title);
  const homeName = document.querySelector('meta[name="apple-mobile-web-app-title"]');   // the name iOS offers for the home screen
  if (homeName) homeName.content = any(homeName.content);
  if (document.body) fixNode(document.body);
  if (g.MutationObserver) new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(fixNode);
      else if (m.type === 'characterData') fixNode(m.target);
      else if (m.type === 'attributes' && !keep(m.target)) fixAttr(m.target, m.attributeName);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  // The diner canvas draws dish names that saves keep as text.
  const C = g.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (C) for (const m of ['fillText', 'strokeText', 'measureText']) {
    const raw = C[m];
    C[m] = function (t, ...r) { return raw.call(this, typeof t === 'string' && HAN.test(t) ? any(t) : t, ...r); };
  }
})(typeof window !== 'undefined' ? window : globalThis);
