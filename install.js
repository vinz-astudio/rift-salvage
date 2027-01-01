// The page a browser shows: only how to install the game. Signing in and playing need the installed app.
// index.html sets RIFT_WEB and keeps the game itself in a template, so no other game script runs here.
// The page has its own two languages, because it must not load the game's.
(function () {
  if (!window.RIFT_WEB) return;
  const VERSION = document.currentScript?.src?.match(/[?&]v=([\d.]+)/)?.[1];
  const SAVE = 'rift_bistro_v7', LANG = 'rift_lang_v1';
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
  const chosen = () => { try { return localStorage.getItem(LANG); } catch { return null; } };

  // ---- Where are we? iPadOS calls itself a Mac, but has a touch screen.
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const inside = /MicroMessenger|\bQQ\/|Weibo|DingTalk|AlipayClient|xhsdiscover|XiaoHongShu|aweme|Bytedance|musical_ly|TikTok|FBAN|FBAV|Instagram|\bLine\/|Snapchat|Pinterest|\bGSA\/|; ?wv\)/i.test(ua)
    || (ios && /AppleWebKit/.test(ua) && !/Safari\//.test(ua));
  const chromium = 'onbeforeinstallprompt' in window;
  const kind = inside ? 'inside' : ios ? 'ios' : android ? 'android' : chromium ? 'desktop'
    : /Macintosh/.test(ua) && /Version\/.*Safari\//.test(ua) ? 'mac' : 'other';
  // In these the installed app shares the browser's storage, so older progress is simply there.
  // home: the new address, on the old one. There the browser shows the way to it, and nothing stored here is shared with it.
  const home = window.RIFT_NEW_HOME || '', shared = !home && (kind === 'android' || kind === 'desktop');

  const SHARE = '<svg class="web-share" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M8 10H6v11h12V10h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TEXT = {
    zh: {
      title: '废土餐厅', page: '废土餐厅 · 安装', lead: '装到设备上，就能登录和开始玩。',
      moved: '游戏搬到新地址了。请到那里安装，旧的快捷方式也要重新设置。', go: '打开新地址',
      get: '下载安装', wait: '浏览器没有弹出安装窗口，请按下面的步骤安装。', going: '正在安装，完成后从图标打开。',
      done: '已装好！', doneSub: '请从主屏幕或桌面上的「废土餐厅」图标打开，再登录和开始玩。',
      copyUrl: '复制网址', copied: '已复制', byHand: '请长按下面的文字，全选并复制：',
      head: { inside: '这里装不了，请换浏览器打开', ios: '装到主屏幕', android: '没有弹出安装窗口？', desktop: '没有弹出安装窗口？', mac: '装到程序坞', other: '请换浏览器打开' },
      steps: {
        inside: ['点「复制网址」。', ios ? '打开 <b>Safari</b>，粘贴网址并前往。' : '打开 <b>Chrome</b> 浏览器，粘贴网址并前往。', '按那里的步骤安装。'],
        ios: [`点 <b>分享</b> ${SHARE}。没看到的话，先点网址<span class="web-one">旁边的 <b>⋯</b>。</span>`, '往下滑，点 <b>添加到主屏幕</b>。', '如果看到「Web App」开关，保持打开。再点 <b>添加</b>。', '回到主屏幕，点「废土餐厅」图标打开。'],
        android: ['点浏览器的菜单 <b>⋮</b>。', '点 <b>安装应用</b> 或 <b>添加到主屏幕</b>，再点 <b>安装</b>。', '回到主屏幕，点「废土餐厅」图标打开。'],
        desktop: ['点网址栏右边的 <b>安装</b> 图标。', '没有图标时，打开浏览器菜单，找 <b>安装</b> 这一项（Edge 在「应用」里，Chrome 在「投放、保存和分享」里）。', '从桌面或开始菜单的「废土餐厅」图标打开。'],
        mac: ['点屏幕顶部菜单栏的 <b>文件</b>。', '点 <b>添加到程序坞</b>，再点 <b>添加</b>。', '从程序坞的「废土餐厅」图标打开。'],
        other: ['点「复制网址」。', '用 <b>Edge</b> 或 <b>Chrome</b> 打开。', '按那里的步骤安装。']
      },
      hint: { ios: '菜单里没有「添加到主屏幕」？请改用 Safari 打开。', android: '找不到安装，或打开后还看得到网址栏？请改用 Chrome 打开。', desktop: '找不到安装？请改用 Edge 或 Chrome 打开。', mac: '没有「添加到程序坞」？请改用 Chrome 打开。' },
      old: '这里有你以前的进度', gold: '金币', level: '探索等级',
      keepShared: '用这个浏览器安装，进度会自动跟过去，不用做什么。',
      keepApart: '装好的应用读不到这里的进度，要自己带过去：',
      another: '要用别的浏览器安装？',
      move: ['先装好应用。', '回到这一页，点「复制进度」。', '打开应用，在封面点「带入旧进度」。'],
      account: '你在这里登录过 Google。已同步的进度，在应用里登录同一个账户就会回来。',
      copySave: '复制进度', saved: '已复制，现在打开应用，点「带入旧进度」',
      soon: '请尽快带过去，浏览器可能会清掉很久没打开的网页的资料。'
    },
    en: {
      title: 'Badlands Diner', page: 'Badlands Diner · Install', lead: 'Install it on this device to sign in and play.',
      moved: 'The game has a new address. Please install it there and set up your shortcut again.', go: 'Open the new address',
      get: 'Download and install', wait: 'The browser did not offer to install. Please follow the steps below.', going: 'Installing. Open it from its icon when it is done.',
      done: 'Installed!', doneSub: 'Open the game from its new icon on your home screen or desktop to sign in and play.',
      copyUrl: 'Copy address', copied: 'Copied', byHand: 'Press and hold the text below, select all and copy:',
      head: { inside: 'Open this page in your browser', ios: 'Add it to your home screen', android: 'No install window?', desktop: 'No install window?', mac: 'Add it to your Dock', other: 'Please use another browser' },
      steps: {
        inside: ['Tap "Copy address".', ios ? 'Open <b>Safari</b>, paste the address and go.' : 'Open <b>Chrome</b>, paste the address and go.', 'Follow the steps shown there.'],
        ios: [`Tap <b>Share</b> ${SHARE}. If you don't see it, tap <b>⋯</b> next to the address first.`, 'Scroll down and tap <b>Add to Home Screen</b>.', 'If there is an "Open as Web App" switch, leave it on. Tap <b>Add</b>.', 'Open the game from its new icon on your home screen.'],
        android: ['Tap the browser menu <b>⋮</b>.', 'Tap <b>Install app</b> or <b>Add to Home screen</b>, then <b>Install</b>.', 'Open the game from its new icon on your home screen.'],
        desktop: ['Click the <b>install</b> icon at the right of the address bar.', 'No icon? Open the browser menu and look for <b>Install</b> (in Edge under "Apps", in Chrome under "Cast, save and share").', 'Open the game from its new icon on your desktop or in the Start menu.'],
        mac: ['Click <b>File</b> in the menu bar at the top.', 'Click <b>Add to Dock</b>, then <b>Add</b>.', 'Open the game from its new icon in your Dock.'],
        other: ['Click "Copy address".', 'Open it in <b>Edge</b> or <b>Chrome</b>.', 'Follow the steps shown there.']
      },
      hint: { ios: 'No "Add to Home Screen"? Please open this page in Safari.', android: 'No install option, or still an address bar after opening? Please use Chrome.', desktop: 'No install option? Please use Edge or Chrome.', mac: 'No "Add to Dock"? Please use Chrome.' },
      old: 'Your earlier progress is here', gold: 'Gold', level: 'Explore level',
      keepShared: 'Install with this browser and your progress comes along by itself.',
      keepApart: 'The installed app cannot read the progress kept here. Bring it over:',
      another: 'Installing with another browser?',
      move: ['Install the app first.', 'Come back to this page and tap "Copy progress".', 'Open the app and tap "Bring it here" on the cover.'],
      account: 'You signed in with Google here. Progress that was synced comes back when you sign in to the same account in the app.',
      copySave: 'Copy progress', saved: 'Copied. Now open the app and tap "Bring it here"',
      soon: 'Please do it soon: browsers may clear pages that have not been opened for a while.'
    }
  };

  // ---- Progress kept by this browser from the time when the game could be played here.
  function oldSave() {
    const state = read(SAVE);
    if (!state || !Array.isArray(state.boxes) || !(state.bossPicked || state.dishes?.length)) return null;
    const account = read('rift_bistro_account_v1') || {};
    return {
      gold: Math.floor(Number(state.gold) || 0), level: Number(state.exploreLv) || 1, linked: !!account.googleLinked,
      text: () => JSON.stringify({ version: 6.1, account: { nickname: account.nickname || '' }, state, map: read('rift_map_v1') || undefined })
    };
  }
  const old = oldSave();
  // Someone who already has a save keeps the language the game had, as in i18n.js.
  let lang = TEXT[chosen()] ? chosen() : old || /^zh/i.test(navigator.language || '') ? 'zh' : 'en';

  let offer = null, done = false, say = null, byHand = '', moving = false;   // the browser's install window, the line under the key, text to copy by hand, the steps to bring progress over are open
  const page = document.createElement('main');
  page.className = 'web-page';

  function draw() {
    moving = !!page.querySelector('details')?.open;             // a redraw of its own accord leaves the steps open too
    const t = TEXT[lang], list = items => `<ol class="install-steps">${items.map((s, i) => `<li class="install-step"><span class="step-num">${i + 1}</span><span>${s}</span></li>`).join('')}</ol>`;
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = t.page;
    const key = shared && !done ? `<button class="cover-enter-btn" data-do="get">${t.get}</button>` : '';
    const address = kind === 'inside' || kind === 'other';
    page.innerHTML = `
      <h1 class="cover-title">${t.title}</h1>
      <p class="web-lead">${done ? `<b>${t.done}</b> ${t.doneSub}` : home ? t.moved : t.lead}</p>
      ${key}
      <p class="web-say" role="status">${say ? t[say] : ''}</p>
      ${byHand ? `<label class="web-hand">${t.byHand}<textarea readonly rows="3"></textarea></label>` : ''}
      ${home ? `<section class="account-card"><h2>${home.replace(/^https:\/\/|\/$/g, '')}</h2>
        <a class="cover-enter-btn web-go" href="${home}">${t.go}</a>
        <button class="pill-btn" data-do="url">${t.copyUrl}</button>
      </section>` : ''}
      ${done || home ? '' : `<section class="account-card">
        <h2>${t.head[kind]}</h2>
        ${list(t.steps[kind])}
        ${t.hint[kind] ? `<p>${t.hint[kind]}</p>` : ''}
        <button class="pill-btn${address ? ' amber' : ''}" data-do="url">${t.copyUrl}</button>
      </section>`}
      ${old ? `<section class="account-card">
        <h2>${t.old}</h2>
        <p><b>${t.gold} ${old.gold.toLocaleString('en-US')} · ${t.level} ${old.level}</b></p>
        ${old.linked && !shared ? `<p>${t.account}</p>` : ''}
        <p>${shared ? t.keepShared : t.keepApart}</p>
        ${shared ? `<details${moving ? ' open' : ''}><summary>${t.another}</summary>` : ''}
        ${list(t.move)}
        <div class="web-keys"><button class="pill-btn amber" data-do="save">${t.copySave}</button></div>
        ${shared ? '</details>' : `<p>${t.soon}</p>`}
      </section>` : ''}
      <div class="lang-switch" role="group" aria-label="Language">${[['zh', '中文'], ['en', 'English']].map(([id, name]) => `<button type="button" class="${id === lang ? 'on' : ''}" data-lang="${id}">${name}</button>`).join('')}</div>
      ${VERSION ? `<div class="version-line">v${VERSION}</div>` : ''}`;
    const box = page.querySelector('textarea');
    if (box) { box.value = byHand; box.onfocus = () => box.select(); }
  }
  function tell(what) { say = what; draw(); page.querySelector('.web-say').scrollIntoView({ block: 'nearest' }); }

  async function copy(text, what) {
    byHand = '';
    try { await navigator.clipboard.writeText(text); } catch { byHand = text; what = null; }
    tell(what);
  }
  async function install() {
    if (!offer) return tell('wait');
    const ask = offer; offer = null;                            // each offer works once; the browser sends a new one after a refusal
    try { ask.prompt(); const answer = await ask.userChoice; tell(answer?.outcome === 'accepted' ? 'going' : null); } catch { tell('wait'); }
  }
  page.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lang) { lang = b.dataset.lang; try { localStorage.setItem(LANG, lang); } catch {} return draw(); }
    const act = { get: install, url: () => copy(home || location.origin + location.pathname, 'copied'), save: () => copy(old.text(), 'saved') }[b.dataset.do];
    act?.();
  };

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; if (say === 'wait') tell(null); });
  window.addEventListener('appinstalled', () => { done = true; tell(null); });
  // On a computer the tab itself can turn into the app's window.
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', e => { if (e.matches) location.reload(); });

  // Loads the whole game ahead of the first start, where the app will find it.
  if (shared && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));

  document.documentElement.classList.add('web');
  document.body.append(page);
  draw();
})();
