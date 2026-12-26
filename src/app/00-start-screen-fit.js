var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Badlands Bistro v7
(function () {
  const D = window.RIFT_DATA;
  // Non-enumerable variants survive reload without entering ordinary loot pools.
  for(const [id,it] of Object.entries(D.ITEMS)) if(it.tier<5)
    Object.defineProperty(D.ITEMS,id+'__up',{value:{...it,tier:it.tier+1,name:it.name+_t('·进化')}});
  let perfect=false;
  const P = window.RIFT_SCENE || null;
  const COIN = _t('<i class="coin" role="img" aria-label="金币"></i>');
  // The fixed probe and the actual game can report different heights in standalone mode.
  const screenFit = { text: '', on: true };
  try { screenFit.on = localStorage.getItem('rift_fit') !== 'off'; } catch {}
  function fitScreen() {
    const root = document.documentElement;
    if (!root?.style?.removeProperty) return;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;bottom:0;visibility:hidden;box-sizing:border-box;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)';
    document.body.appendChild(probe);
    const css = getComputedStyle(probe), top = parseFloat(css.paddingTop) || 0, bottom = parseFloat(css.paddingBottom) || 0, page = Math.round(probe.getBoundingClientRect().height);
    probe.remove();
    const app = /iPhone/.test(navigator.userAgent || '') && (navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches) && innerWidth < innerHeight && screen.height >= 812;
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') && document.activeElement.type !== 'checkbox';
    if (app && typing) return;                                   // the keyboard also shortens the page
    const fill = app && screenFit.on;
    const want = { '--app-h': fill ? screen.height + 'px' : '', '--safe-top': app ? Math.max(top, 59) + 12 + 'px' : '', '--safe-bot': app ? (screen.height - page >= 20 && !fill ? 0 : Math.max(bottom, 24)) + 'px' : '' };
    for (const [name, value] of Object.entries(want)) if (value) root.style.setProperty(name, value); else root.style.removeProperty(name);
    root.classList.toggle('fill', fill);
    const edge = document.getElementById?.('app')?.getBoundingClientRect().bottom;
    screenFit.text = _t`${document.title.split('· ')[1] || ''} · 屏幕 ${screen.height} · 画面 ${innerHeight} · 版面 ${page} · 上 ${top} · 下 ${bottom}${app ? fill ? _t(' · 补满开启') : _t(' · 未补满') : ''}` + (edge == null ? '' : _t(' · 游戏底边 ') + Math.round(edge));
  }
  fitScreen();
  // iOS settles the real sizes some time after launch and after coming back.
  for (const name of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(name, fitScreen);
  for (const ms of [100, 400, 1200, 3000]) setTimeout(fitScreen, ms);
  // Result cards and short messages start below the bar on top (--bar in styles.css). Its height changes with the notch and the size of the screen.
  if (window.ResizeObserver) {
    const bar = document.getElementById('topBar');
    new ResizeObserver(() => { if (bar.offsetHeight) document.documentElement.style.setProperty('--bar', bar.offsetHeight + 'px'); }).observe(bar, { box: 'border-box' });
  }
  // The game stays upright on a phone however it is turned. A web page cannot hold the screen of an iPhone, so when the
  // phone lies on its side the whole page is turned back by the same angle. Computers and tablets are left alone.
  // turn: 0 upright, 90 or -90 on its side (the way window.orientation counts).
  let turn = 0;
  function phoneTurn() {
    if (typeof screen === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches || Math.min(screen.width, screen.height) >= 600) return 0;
    const angle = ((window.orientation ?? screen.orientation?.angle ?? 0) % 360 + 540) % 360 - 180;
    return Math.abs(angle) === 90 && innerWidth > innerHeight ? angle : 0;     // an open keyboard also makes a page wider than tall
  }
  // The browser reports fingers and boxes in screen directions. The game code only knows its own, so both are converted here,
  // once for every file. Installed the first time a phone is turned.
  let turnReady = false;
  function convertPoints() {
    if (turnReady) return;
    turnReady = true;
    const boxOf = Element.prototype.getBoundingClientRect, mouse = MouseEvent.prototype;
    const rawX = Object.getOwnPropertyDescriptor(mouse, 'clientX').get, rawY = Object.getOwnPropertyDescriptor(mouse, 'clientY').get;
    const page = () => boxOf.call(document.body);
    Object.defineProperty(mouse, 'clientX', { configurable: true, enumerable: true, get() {
      return !turn ? rawX.call(this) : turn > 0 ? page().bottom - rawY.call(this) : rawY.call(this) - page().top;
    } });
    Object.defineProperty(mouse, 'clientY', { configurable: true, enumerable: true, get() {
      return !turn ? rawY.call(this) : turn > 0 ? rawX.call(this) - page().left : page().right - rawX.call(this);
    } });
    Element.prototype.getBoundingClientRect = function () {
      const r = boxOf.call(this);
      if (!turn) return r;
      const p = page();
      return turn > 0 ? new DOMRect(p.bottom - r.bottom, r.left - p.left, r.height, r.width) : new DOMRect(r.top - p.top, p.right - r.right, r.height, r.width);
    };
  }
  // Size rules such as (max-height: 730px) look at the screen, so on a turned phone width and height change places.
  const sizeRules = new Map();
  function turnSizeRules() {
    for (const sheet of document.styleSheets) for (const rule of sheet.cssRules) {
      const text = sizeRules.get(rule) ?? rule.media?.mediaText;
      if (!text || !/(width|height)\s*:/.test(text)) continue;
      sizeRules.set(rule, text);
      rule.media.mediaText = turn ? text.replace(/(width|height)(?=\s*:)/g, side => side === 'width' ? 'height' : 'width') : text;
    }
  }
  function checkTurn() {
    const now = phoneTurn();
    if (now === turn) return;
    if (now) convertPoints();
    const flip = !now !== !turn, root = document.documentElement;
    turn = now;
    root.classList.toggle('turned', !!turn);
    root.classList.toggle('turned-left', turn > 0);
    root.classList.toggle('installed', navigator.standalone === true);
    if (flip) turnSizeRules();
  }
  checkTurn();
  // The angle and the new page size arrive at different moments.
  for (const name of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(name, () => { checkTurn(); setTimeout(checkTurn, 400); });
  const SAVE_KEY = 'rift_bistro_v7';
  const ACCOUNT_KEY = 'rift_bistro_account_v1';
  window.RIFT_SYNC_CONFIG = window.RIFT_SYNC_CONFIG || { serverUrl: null, googleClientId: null };
  // One long case, 9 cells tall, widened column by column. 8 x 9 = 72 cells at the start, 24 x 9 = 216 at most,
  // the same capacity as the old 12 x 6 to 36 x 6 case.
  const BAG_ROWS = 9, BAG_START = 8, BAG_CRAFT = 24, BOX_VERSION = 4;
  // Columns past BAG_CRAFT are bought with gold only, at these prices (the 25th column first): a use for late gold.
  const BAG_DEAR = [2e5, 4e5, 8e5, 15e5, 3e6, 6e6, 12e6, 24e6], BAG_MAX = BAG_CRAFT + BAG_DEAR.length;
