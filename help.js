// Feature guide: the "?" keys next to each feature and the tutorial list in Settings.
// Screenshots: art/help/<lang>/<id>.jpg, taken from the real game (see tests/help.cjs for the list check).
(function () {
  'use strict';
  const G = window.RIFT_GAME;
  if (!G) return;
  const $ = id => document.getElementById(id);
  const lang = () => (window.RIFT_I18N && window.RIFT_I18N.lang) || 'zh';
  // first: the one thing to do here, shown in a box of its own.
  const TOPICS = [
    { id: 'start', ico: '🧭', title: _t('新手上路'), first: _t('先跟着画面下方的「主线任务」走，每一步都有奖励，开张后餐厅、探险、培育各有一套，先做哪套都行。'), lines: [
      _t('做出菜，客人付金币；用金币请人、买厨具、扩建店面，就能招待更多客人。'),
      _t('最下面一排是四个地方：「餐厅」赚钱，「探险」找素材，「培育」种食材，「图鉴」查仓库和收藏。'),
      _t('最上面一排是金币、名声、探索等级和传送能源。点金币可以看完整数字。'),
      _t('餐厅右上角的「任务」是教程任务：每个功能一套，分三级，都有奖励，随时能做。'),
      _t('红点表示有事可以做：能领、能升级，或有东西熟了。'),
      _t('左上角的「?」，会打开你正在看的画面的说明。'),
      _t('进度存在这台设备。登录 Google 后会自动同步，换手机也能接着玩。')] },
    { id: 'diner', ico: '🍜', title: _t('餐厅'), first: _t('看着就好。客人会自己进门、点菜、付钱，关掉游戏也继续营业。'), lines: [
      _t('离开超过 1 分钟，按四分之一的速度计算，最多算 8 小时。回来时会看到收入。'),
      _t('客人不知道厨房缺不缺料，缺料时照样会来，点不到菜就不高兴。在「菜单定价」打开「缺料自动停业」，没有菜可做时就不接客。'),
      _t('空桌谁先走到谁先坐。没有空桌的客人在店里等，等的人越多，大家越没耐心。多摆桌子、多请人就能改善。'),
      _t('服务员手上完全没事时，会到门口招客，最多两位。他们在门口时，客人来得更多，排队的客人也会慢慢恢复耐心。有活干就马上回来。'),
      _t('名声越高，客人越多。名声要继续涨，菜的星级也要更高；一般满意加 1，样样满意加 3。'),
      _t('点一点店里和街上的人，他们会说话。气泡右下角有「下一步」，就是还没说完，点气泡接着听。'),
      _t('等位、上菜、结账太慢，菜不好吃，没有想吃的菜：每件事扣 1 名声，气走再扣 1。不会扣到 20 以下。中毒另扣 10。'),
      _t('偶尔会有旅商进店，要在 15 秒内回应。')] },
    { id: 'manage', ico: '📋', title: _t('运作经营'), first: _t('先请一位厨师。有厨师时，菜单要用的食材会定时进货，会亏本的不买。'), lines: [
      _t('「餐厅升级」最上面是账本：最近 1 小时和今天的收入、开销，还有名声的增减和原因。扩建、添置和招人只算一次，另外列出。'),
      _t('「餐厅升级」：扩建店面，提高厨艺，节省食材，加快自动采集。店面大了以后，扩建还要用建材。'),
      _t('「人才招聘」：每小时换一批人。厨师做菜，服务员端菜和收拾桌子，等级越高，门口招客越多。名声越高，来应聘的厨师厨艺越高。'),
      _t('「人员管理」：排早班和晚班，看体力、心情和忠诚。两班都排会很累。准时领到日薪，忠诚加 1；领不到，减 30。忠诚归零就离职。'),
      _t('日薪每小时付一次。厨艺或等级越高，日薪涨得越快。离线超过 1 分钟时，生意按四分之一计算，日薪也一样。')] },
    { id: 'menu', ico: '🍲', title: _t('菜单定价'), first: _t('在上面点一道菜，再点「设为最高」，价格就调到现在能卖的最高价。点「全部设为最高」，一次调好所有的菜。'), lines: [
      _t('卖价由食材和可食星级决定：1 星卖食材公道价的 110%，每多 1 星加 5%。高级食材做坏了会亏本。'),
      _t('菜多时可以搜索菜名，只看在售或暂停的菜，或按星级排序。点「贩卖中」暂停一道菜。写着「请摆放」就是少一座炉灶，到「布置」摆上。'),
      _t('菜名右边亮几个橘子，就是可食几星；亮几个骷髅，就是暗黑几星。'),
      _t('有厨师时，每 10 分钟自动进一次货，每次最多用一半金币。不想买哪道菜的材料，就取消它的「自动购买材料」。'),
      _t('自己研发的菜随时可以改名：点菜名旁边的「改名」。'),
      _t('可以遗忘自己研发或学来的菜谱，遗忘后无法恢复。收藏菜谱只能暂停贩卖。')] },
    { id: 'lab', ico: '🔥', title: _t('菜品实验'), first: _t('放食材，点「开火」，看到「香熟」就停火，再点「出菜」。'), lines: [
      _t('一口锅做到底：放食材、选手法、加热，可以重复最多 8 步。步数越多，要求的厨艺越高。先放的食材是主材，菜名跟着它，也可以改选。'),
      _t('每样素材最好吃的焦度都不同，而且不会显示。越接近越好吃，没熟或烧过头就没有分，要靠多试。'),
      _t('食材旁的「喜欢」是它合适的味道和口感，有了就变绿。合适就更容易做好，不合就更难。「?」是要自己发现的。'),
      _t('味道看整锅：调味料放进锅就有味道，不用煮，「放一旁」也算。同一种味道不会叠加。调味料变成「焦黑」就没有味道了。'),
      _t('口感看每样食材自己：手法只改变参加那一步的食材。相反的口感会互相取代，例如软和硬。'),
      _t('可食星级取所有食材的平均，调味不算。难熟的先下锅，易熟的后加。'),
      _t('锅里有几样时，点「参加」能把一样「放一旁」，这一步就不影响它。例如先烤肉，再只冻鱼，最后一起炸。换了食材再开火，算新的一步。'),
      _t('「味重」让锅里其他食材更难做好，「带麻」给锅里其他食材加上麻味，「带毒」的污染特别高。烧焦了也还在，要靠抵消去掉。'),
      _t('暗黑星级来自污染：锅里每一样的污染加起来，调味也算。抵消带毒和味重会去掉那一样的大部分污染。暗黑菜只有暗黑食客喜欢。'),
      _t('有些素材能祛酸、祛甜、祛苦、祛辣、祛咸或祛油，去掉调味料带来的那种味道。'),
      _t('祛和消只在带「抵消」的那一步起作用：糅合搅拌、水煮炖煮、深度腌制、低温慢煮。参加那一步的素材，相反的特性一起消失，例如带毒和祛毒。只放在同一口锅里不会抵消。'),
      _t('不想被抵消的，先「放一旁」。祛味素材变成「焦黑」就失效，标签会变灰。没有对象可抵消的特性会留着，下次再用。'),
      _t('选材时，已选的排在最上面。可以按特性、味道、口感和数量筛选，也可以排序。'),
      _t('可食星级越高，卖得越贵。出菜后会直接加入菜单，不满意可以当场遗忘。')] },
    { id: 'workshop', ico: '🔨', title: _t('后厨管理'), first: _t('先打造「拼装煮锅」，会送一座煤气灶，摆好就能卖水煮的菜。'), lines: [
      _t('「厨具管理」：用素材和金币打造厨具，每一样都带来新手法，也能解锁对应的战斗技能。点「可打造」只看材料够的。'),
      _t('「食材市场」：每小时换一批。有厨师时，可以按菜谱一次买齐。'),
      _t('中途快没料，厨师会喊出来，派一人出门买。没有厨师时，菜卖完了，店长先关店，再去买菜。'),
      _t('「指定订货」：最方便，但比旅商贵，订得越多越贵，每小时恢复原价。自己种、去探索最省钱。')] },
    { id: 'decorate', ico: '🛠️', title: _t('布置餐厅'), first: _t('在下方选一件家具，点「摆放」，再按住卡片拖进餐厅，最后点「完成」。'), lines: [
      _t('多摆餐桌，就能同时招待更多客人。放不下时，先到「餐厅升级」扩建店面。'),
      _t('长按店里的家具可以拖动，点一下可以转向或收回。'),
      _t('柜台后面那一格是收银位，不能放东西。'),
      _t('炉灶正面那一格是操作位，厨师站在那里做菜。被挡住时，厨师改站最近的一侧。'),
      _t('「站位」：老板和员工空闲时站在哪里。服务员会先去门口招客，轮不到的才站这里。「墙与地」换墙面和地面，「门面」改入口和店外摆设。')] },
    { id: 'farm', ico: '🌱', title: _t('培育工厂'), first: _t('收下熟了的作物，再点空地种一批。土豆、豆芽、小银鱼和午餐肉只要 15 秒。'), lines: [
      _t('种什么就收什么，比探索慢，但很稳定。离线也会长，熟了不会枯萎，收获直接进仓库。'),
      _t('「厨房要用」列出菜谱需要的食材，缺货的排在最前，不知道种什么就看这里。'),
      _t('养料用仓库里多余的 I、II 级食材，菜单正在用的不会被拿走。'),
      _t('III 级要 1 份样本，或 3 份同类的 II 级食材。IV 级以上一定要 1 份样本，可以探索找到，或在加工坊做出来。'),
      _t('用废电线修复更多地块，用零件升级工厂。等级越高，能种的越高级，一次也能连种更多批。'),
      _t('「订单需求」：餐厅订单是厨房缺的材料，送到就少花订货钱，送不到也没有惩罚。交换订单用收成换零件，不会过期。'),
      _t('「设备扩建」：加工坊把 III 级食材做成 IV 级以上，几台机器可以一起开；温室多 4 块地。'),
      _t('「帮手设置」：帮手自动收获、再种。工厂越高级，他能种的越高级，最高 V 级。选食材时，带「帮手」标记的就能交给他。')] },
    { id: 'map', ico: '⚔️', title: _t('首领挑战'), first: _t('先选「简单」，用免费的「练习」试手感，再点「挑战」。'), lines: [
      _t('五位首领各掉一类素材，最快补齐食材和装备。下方的头像换首领，左右滑动卡片换难度，打赢一级才开下一级。'),
      _t('「挑战」花 1 点传送能源，「练习」不花，也没有奖励。打输也能按打掉的血量拿到一部分。'),
      _t('要在 2 分钟内打完。评级越高，掉得越多，最高是 SSS。S 级以上才会掉装备。'),
      _t('素材和装备的等级看难度：简单最好到 III，普通到 IV，困难到 V，VI 级只有地狱才掉。'),
      _t('地狱会叠加另一位首领的战环，血量也高得多，适合满级满装再来。'),
      _t('最上面的活动卡是每周活动，往下是巡航探索。')] },
    { id: 'fight', ico: '🥊', title: _t('战斗打法'), first: _t('指针转到彩色区时，按「左击」或「右击」。按中最亮的中心，伤害最高。'), lines: [
      _t('按亮心所在的那一侧，伤害更高。左右左、右左右交替按中，还会再加一击。'),
      _t('按空会断连击。连续两圈不出手，会被首领打中。心没了就输了。'),
      _t('按中会累积破防蓄力。满了就破防，这时快速连点，六下可以回一颗心并得到护盾。'),
      _t('巨像：按中亮心才能敲碎铁甲。章皇：指针忽快忽慢。魔花：绿色的是假目标。'),
      _t('兽王：按空会被反击，目标还会跳开。魔坛：看颜色按对应的键。'),
      _t('点右上角可以暂停，选择继续、重来、整备或退出。重来不再花能源。')] },
    { id: 'ar', ico: '📷', title: _t('巡航探索'), first: _t('点「出发巡航」，点「扫描」，把 🌀 裂隙转到画面中间，再点「进入裂隙」。'), lines: [
      _t('指针转到亮色区时按「抓住！」。抓到后快速连点，会得到更多。越稀有的素材越难按。'),
      _t('会用到相机，不开也能玩。画面的颜色会影响扫到哪一类。'),
      _t('🧳 是旅商，🏛️ 是遗迹。遗迹里有搜索、垂钓、撬锁和战斗，走到一半也可以收队。'),
      _t('有时会遇袭，打法和首领战一样。打输会损失收纳箱里的一些金币或低阶素材。'),
      _t('出发不花能源。抓到的东西要「传送」回仓库才算数，没传送就「返航」会丢掉。'),
      _t('探索经验满了，到「探索执照」花金币升级，能找到更好的素材。点 Lv.1 到 Lv.5，可以先看每一级的概率。')] },
    { id: 'storage', ico: '🎒', title: _t('收纳与传送'), first: _t('箱子快满时，点「传送」把东西全部送回仓库。'), lines: [
      _t('传送一次花 2 点传送能源，所以多抓一些再送。'),
      _t('传送能源和首领挑战共用。每天 0、6、12、18 点（东八区）各补充 8 点，补到 18 点为止。任务奖励可以超过，例如 27/18。'),
      _t('越大的东西占越多格。放不下时，点「自动整理」，或花金币加宽箱子。'),
      _t('长按物品可以拖动，点一下有操作菜单。')] },
    { id: 'trader', ico: '🧳', title: _t('次元旅商'), first: _t('买你缺的素材，或把收纳箱里用不到的东西卖给他。'), lines: [
      _t('巡航时会遇到旅商，他也会偶尔走进餐厅。'),
      _t('等级越高的旅商，货越多。离开后这批货就没了。'),
      _t('餐厅里的旅商只等 15 秒。')] },
    { id: 'gear', ico: '🛡️', title: _t('装备与技能'), first: _t('有技能点就到「技能树」学技能，再到「技能设定」放进格子里。'), lines: [
      _t('战斗会涨经验，每升 1 级给 5 点技能点。有些技能要先打造对应的厨具。'),
      _t('每一格选一个触发条件，例如连续按中 3 次，格子里的技能就会自动放出来。条件越难，威力越大。开始有 1 格，每 2 级多 1 格，最多 4 格。'),
      _t('「冰霜减速」让指针变慢，但目标会变小，出手次数也变少。首领战限时 2 分钟，血多的首领别太常触发它。'),
      _t('有些技能会留下热、冷、油、电。两种碰在一起会引发属性反应，例如热加油是爆燃。'),
      _t('「装备配置」穿装备、记录整套预设。「装备仓库」制作装备，或把用不到的拆成材料。'),
      _t('「角色属性」看攻击力从哪里来，以及每位首领的最佳记录。')] },
    { id: 'codex', ico: '📖', title: _t('图鉴'), first: _t('找不到仓库？东西都在这里，右上角的数字是现有数量。'), lines: [
      _t('点一样东西，看它的说明、用途和获得方法。'),
      _t('分成素材、工具、战斗和其他四类，可以搜索、筛选和排序。'),
      _t('还没发现的显示为「未发现」。收集进度也是后面扩建的目标。')] },
    { id: 'daily', ico: '📅', title: _t('每日'), first: _t('每天来看一次，做完的点「领取」拿奖励。'), lines: [
      _t('每天有 4 个任务，奖励金币、探索经验和传送能源。'),
      _t('没领的奖励过了当天就换新任务，记得先领。')] },
    { id: 'social', ico: '🏪', title: _t('个人主页、逛街与信息'), first: _t('登录 Google 后点左下角的「逛街」，去别人的餐厅吃一顿。'), lines: [
      _t('每家店每天最多点 3 次，只付菜单价。同一道菜吃得够多，有机会学会它。'),
      _t('点左上角的头像打开个人主页：名片、成就、排行和好友都在里面，也可以换造型和头像框。'),
      _t('「好友」：输入 ID 加好友，或逛街时向店主申请。'),
      _t('右上角的信封是「信息」，通知和评价都在里面。')] },
    { id: 'event', ico: '🏆', title: _t('活动、排行与成就'), first: _t('每周活动一开始就能参加，入口是「探险」最上面的活动卡。'), lines: [
      _t('活动的首领打不死，比 2 分钟内打出的总伤害，取本周最高一场。'),
      _t('战环会一个接一个叠上来，最多三种，第三种自己挑。所有人的攻击力和心数相同，技能任选。'),
      _t('每天 3 次正式挑战，练习不限。每周一零点（UTC+8）换新的。'),
      _t('奖励只看有没有达标，和名次无关。'),
      _t('「排行」和「成就」在完成最后一次扩建后开放。可以和好友或全部玩家比，也能领头像框和勋章。')] }
  ];
  const byId = Object.fromEntries(TOPICS.map(t => [t.id, t]));
  const WINDOW_TOPIC = { rest: 'manage', menu: 'menu', lab: 'lab', kitchen: 'workshop', bag: 'storage', daily: 'daily', trip: 'gear', skills: 'gear', explore: 'ar' };
  const pic = id => `./art/help/${lang() === 'en' ? 'en' : 'zh'}/${id}.jpg`;

  const rich = l => /\b[IV]+\b/.test(l) && window.RIFT_DATA ? window.RIFT_DATA.rarityText(l) : l;
  // The pictures of this page and its neighbours are kept ready, so turning a page never shows an empty place.
  let current = null, shots = {};
  function shot(tp) {
    const img = new Image();
    Object.assign(img, { className: 'help-shot', alt: tp.title, onerror() { img.hidden = true; delete shots[tp.id]; }, src: pic(tp.id) });
    return img;
  }
  function open(id) {
    const tp = byId[id];
    if (!tp) return;
    current = id;
    const i = TOPICS.indexOf(tp);
    $('helpTitle').textContent = `${tp.ico} ${tp.title}`;
    shots = Object.fromEntries(TOPICS.slice(Math.max(0, i - 1), i + 2).map(t => [t.id, shots[t.id] || shot(t)]));
    $('helpBody').innerHTML = `<p class="help-first"><b>${_t('先这样做')}</b>${rich(tp.first)}</p>
      <ul class="help-lines">${tp.lines.map(l => `<li>${rich(l)}</li>`).join('')}</ul>`;
    const quest = window.RIFT_LESSONS?.helpKey(id);
    if (quest) {
      $('helpBody').insertAdjacentHTML('afterbegin', `<button class="help-quest ${quest.pay ? 'pay' : ''}" id="helpQuest"><span>${quest.text}</span><i>${quest.pay ? _t('可以领奖') : '›'}</i></button>`);
      $('helpQuest').onclick = () => { close(); quest.open(); };
    }
    $('helpBody').querySelector('.help-first').after(shots[id]);
    $('helpPrev').disabled = i === 0;
    $('helpNext').disabled = i === TOPICS.length - 1;
    $('helpModal').classList.add('open');
    G.pageTop($('helpBody'));
  }
  const close = () => { $('helpModal').classList.remove('open'); current = null; };
  function step(d) { const i = TOPICS.findIndex(t => t.id === current) + d; if (TOPICS[i]) open(TOPICS[i].id); }

  // The full list, for the tutorial tab in Settings.
  function list(root) {
    root.innerHTML = `<div class="help-intro">${_t('全部功能介绍。点一项查看说明和截图；游戏里各处的「？」也会打开对应的说明。')}</div>
      ${window.RIFT_LESSONS?.row() || ''}
      <div class="help-grid">${TOPICS.map(t => `<button class="help-card" data-topic="${t.id}"><img src="${pic(t.id)}" alt="" loading="lazy" onerror="this.hidden=true"><b>${t.ico} ${t.title}</b></button>`).join('')}</div>`;
    if ($('lessonRow')) $('lessonRow').onclick = () => { $('accountModal').classList.remove('open'); window.RIFT_LESSONS.openHub(); };
    root.querySelectorAll('[data-topic]').forEach(b => { b.onclick = () => open(b.dataset.topic); });
  }

  function bind() {
    document.querySelectorAll('[data-help]').forEach(b => {
      b.onclick = e => {
        e.stopPropagation();
        const id = b.dataset.help === '@window' ? (WINDOW_TOPIC[G.page] || WINDOW_TOPIC[G.window])
          : b.dataset.help === '@social' ? ($('socialTitle').textContent === _t('🌀 本周活动') ? 'event' : 'social')
          : b.dataset.help === '@stage' ? (G.editMode ? 'decorate' : 'diner') : b.dataset.help;
        open(id || 'diner');
      };
    });
    $('helpClose').onclick = close;
    $('helpPrev').onclick = () => step(-1);
    $('helpNext').onclick = () => step(1);
    $('helpModal').onclick = e => { if (e.target === $('helpModal')) close(); };
  }
  bind();
  window.RIFT_HELP = { open, close, list, topics: TOPICS.map(t => t.id), _test: { TOPICS, WINDOW_TOPIC } };
})();
