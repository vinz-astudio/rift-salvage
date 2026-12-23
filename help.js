// Feature guide: the "?" keys next to each feature and the tutorial list in Settings.
// Screenshots: art/help/<lang>/<id>.jpg, taken from the real game (see tests/help.cjs for the list check).
(function () {
  'use strict';
  const G = window.RIFT_GAME;
  if (!G) return;
  const $ = id => document.getElementById(id);
  const lang = () => (window.RIFT_I18N && window.RIFT_I18N.lang) || 'zh';
  const TOPICS = [
    { id: 'diner', ico: '🍜', title: _t('餐厅'), lines: [
      _t('餐厅一直自己营业，关掉游戏也按真实时间计算。'),
      _t('客人进门、坐下、想一想再点菜。厨师做好后，服务员送菜，客人吃完到柜台前结账。'),
      _t('雇了几位厨师或服务员，他们会各做各的工作：一人一道菜、一张桌子或一位客人。'),
      _t('空桌谁先走到谁先坐。没抢到的客人会换一张空桌，没有空桌就在原地等，等位的人越多，其他客人越没耐心。空闲的服务员会带他们回到队伍最前面。'),
      _t('名声越高，客人来得越快，门外也排得越长，也越常有客人慢慢吃并多付 25%。客人等到走人、点不到想吃的、吃到难吃的菜，每位扣 1 名声。每分钟最多扣 1，名声每满 500 多扣 1，最多 10，而且不会扣到 20 以下。中毒另扣 10。'),
      _t('客人不知道厨房缺不缺料，缺料时照样会来。在「菜单定价」打开「缺料自动停业」，没有菜可做时就不接客，离线也有效。'),
      _t('左下角是「逛街」和「好友」，右上角信封是「信息」。偶尔会有旅商进店，要在几秒内回应。')] },
    { id: 'manage', ico: '📋', title: _t('运作经营'), lines: [
      _t('「餐厅升级」：上方是名声、客流和餐桌，下方提高厨艺、节省食材、装潢和自动采集，也能扩建店面。'),
      _t('「人才招聘」：每小时换一批厨师和服务员，名声越高，厨艺越高（最高 10 级）。'),
      _t('「人员管理」：看体力、心情和忠诚，排早晚班，或解雇员工。')] },
    { id: 'menu', ico: '🍲', title: _t('菜单设计'), lines: [
      _t('「菜单定价」：选要卖的菜和价格，最高是建议价的 1.5 倍；名声不足时上限更低。点「设为最高」一键填好。'),
      _t('有厨师时，贩卖中的菜会自动买材料，每小时最多用 20% 的金币。不想买，就在「菜单定价」取消那道菜的「自动购买材料」。'),
      _t('「菜品实验」：一口锅做到底。放食材和调味、选手法、加热，可以重复最多 8 步，再出菜。加热时点一下开始，再点一下停止。'),
      _t('每样素材都有自己藏着的可食焦度，建材也有。焦度越接近最佳，可食分越高；烧过头或没到，就没有分。数值不会显示，要靠实验找出来。'),
      _t('调味给味道（酸甜苦辣咸油麻），手法改变口感（焦硬脆干弹糯软湿）。素材喜欢的会放宽可食焦度，不喜欢的会缩窄。图鉴写着建议，越高级的素材合适的越多，但总有 1 到 3 种要自己试。'),
      _t('可食星级取锅里所有食材和建材的平均，调味料不算在内。一样没做好，会拉低整道菜。焦度会一步步累加，所以难熟的先下锅，易熟的和怕焦的调味后加。'),
      _t('暗黑星级看污染，锅里每一份都加进去。带毒的配祛毒，味重的配祛腥，带麻的配消麻。味重会缩窄其它食材的可食焦度，带麻会让整锅有麻味。祛味的素材烧过头就没用了。'),
      _t('可食星级越高，菜越值钱。暗黑菜只有暗黑食客喜欢，腌、蒸、冷冻等手法可以降低污染。做好的菜会加入菜单。')] },
    { id: 'decorate', ico: '🛠️', title: _t('布置餐厅'), lines: [
      _t('点下方卡片把家具放进店里，长按家具可以拖动，点一下可以转向或收回。'),
      _t('「站位」：设定老板、厨师、服务员空闲时站的位置。每多雇一位，就多一个站位。'),
      _t('柜台正后方那一格是收银位，跟着柜台转向，不能放家具或站位。客人和店员在柜台另外三面结账，走最近的一面。'),
      _t('「墙与地」换墙面、壁纸和地面；「门面」改入口和店外摆设。')] },
    { id: 'workshop', ico: '🔨', title: _t('后厨管理'), lines: [
      _t('「厨具管理」：用素材和金币打造厨具，解锁新的烹调方法，有的还送炉灶。'),
      _t('「食材市场」：买缺少的食材，每小时换一批。有厨师时可以按菜谱一次买齐。「指定订货」能订任何见过的素材，订得越多越贵。')] },
    { id: 'codex', ico: '📖', title: _t('图鉴'), lines: [
      _t('分成素材、工具、战斗和其他四类。右上角的数字是仓库里的数量，仓库的东西都在这里看。'),
      _t('可以搜索、按类别和品质筛选、排序，也可以只看持有的或未获得的。点一下看说明、用途和获得方法。'),
      _t('还没发现的项目显示为「未发现」。')] },
    { id: 'daily', ico: '📅', title: _t('每日'), lines: [
      _t('每天有新的任务，完成后点「收下」领奖励。')] },
    { id: 'ar', ico: '📷', title: _t('AR 探索'), lines: [
      _t('出发巡航花 3 出发能量，显示在最上面一排，会随时间恢复。'),
      _t('打开镜头对准周围，点「扫描」找次元洞，再点「瞄准裂隙」捕获素材。'),
      _t('圆环转动时，在亮色区域按下。抓到后连点 4、8、12 下会多得，全部按中亮心时多得更多。越稀有的素材越难按。'),
      _t('四、五级探索要花金币。有时会遇袭，和遗迹里的战斗打法一样，装备和技能都有效。打输会损失收纳箱里的金币或低阶素材。')] },
    { id: 'storage', ico: '🎒', title: _t('收纳与传送'), lines: [
      _t('探索得到的东西先放进收纳箱。长按物品可以拖动，点一下有操作菜单。'),
      _t('右上角的「传送」花 4 传送能量，把收纳箱的东西全部送回仓库。'),
      _t('传送能量不会随时间恢复：在收纳箱的「制作」里做能量罐来用，或者返航后自动补满。')] },
    { id: 'map', ico: '⚔️', title: _t('探索冒险'), lines: [
      _t('左右击都能命中整个彩色区。按亮心所在一侧加 5 点伤害。左右左、右左右连续命中追加 12 点伤害。首领战两圈不出手会受击。'),
      _t('采集、搜索、垂钓、撬锁失败可以重试，不扣体力。战斗每点体力的收获比采集多，首领更多。首领战打输也能按打掉的生命拿到一部分金币和战斗经验。只有 AR 扫描需要相机。'),
      _t('五位首领各管一类素材，打法都不同：巨像要敲碎铁甲，章皇的指针忽快忽慢，魔花有假目标，兽王会反击，魔坛要看颜色按键。每位都有简单、普通、困难，打赢一级才开下一级。'),
      _t('首领血量固定，要在 2 分钟内打完。评级最高是 SSS：总连击和左右连击全程不断，并以极速打赢。'),
      _t('破防时双键连打，六次可回一颗心并获得护盾。随机探索每趟有三至五个事件，可中途收队。'),
      _t('卡片上的「难度 1–10」全部用同一把尺：采集最容易，接着是搜索、垂钓、遭遇战、撬锁、宝箱，首领最难。等级越高越难，找到的东西也越好。'),
      _t('扎营加快体力恢复。点送回仓库，把行囊的收获带回餐厅。')] },
    { id: 'gear', ico: '🛡️', title: _t('装备与技能'), lines: [
      _t('「角色属性」看战斗等级、体力和装备加成。「装备配置」更换装备、记录整套预设，买急救包等快捷道具。'),
      _t('「装备仓库」：穿上、制作装备，或把用不到的拆成材料。'),
      _t('「技能树」用技能点学习和升级，「技能设定」给每一格选触发条件，再放任意多个技能，也能记录整套预设。战斗 Lv.1 有 1 格，每 2 级多 1 格，最多 4 格。'),
      _t('有些技能会在敌人身上留下热、冷、油、电。再打上另一种，就引发一次属性反应，例如热加油是爆燃。')] },
    { id: 'farm', ico: '🌱', title: _t('培育工厂'), lines: [
      _t('离线继续生长，成熟后不会枯萎。'),
      _t('食材都能在这里培育，比探索慢，但种什么就收什么。收获直接进仓库。'),
      _t('有几个空槽时，选好食材再点数字，一次种好几槽，每槽各付样本和养料。右下角的篮子一键收取所有成熟的地块和加工机。'),
      _t('III 级要放 1 份样本，或用 3 份同类 II 级食材引种。IV 级以上一定要 1 份样本：在加工坊做出来，或去探索找到。'),
      _t('「餐厅订单」每小时换一次，列出上一小时因缺料丢掉的单要多少材料。送到没有报酬，送不到也没有惩罚。'),
      _t('「交换订单」每天补新单，用收成换零件和其他不能培育的材料。不会过期，不想做就换一张。点食材名字，直接去空地培育。'),
      _t('在「设备扩建」用零件和金币扩建：加工坊把 III 级食材做成 IV 级以上，温室多 4 块地。帮手自动种 I、II 级食材。'),
      _t('养料用仓库里多余的 I、II 级食材，菜单正在用的不会被拿走。厨房每卖 3 道菜，会留下 1 份烂菜叶当养料。'),
      _t('「厨房要用」列出菜谱需要的食材，缺货的排在最前。'),
      _t('用废电线修复地块，用铁板、电池等零件升级工厂。V 级食材要 Lv.4，VI 级要 Lv.5。一次连种 5 或 10 批：Lv.2 到 II 级，Lv.3 到 III 级，Lv.4 到 IV 级，Lv.5 全部。')] },
    { id: 'social', ico: '🏪', title: _t('逛街、好友与信息'), lines: [
      _t('登录 Google 后可以「逛街」：随机拜访别的玩家的餐厅，点菜、留评价。每家店每天最多点 3 次，只按菜单价付款。同一道菜吃得够多，有机会领悟菜谱。'),
      _t('「好友」：输入 ID 加好友，或逛街时向店主申请。'),
      _t('「信息」：官方、游戏和玩家三类通知，可逐条看、删除，或一键打开、清空。'),
      _t('「排行」：完成最后一次扩建后出现。「常驻榜」比图鉴、名声、首领和人气，可以只看好友，也可以看全部玩家。同分时先到的在前。'),
      _t('「本周活动」：每周一零点（UTC+8）换题。装备和技能统一借给你，每天 3 次正式挑战，练习不限。奖励只看时间是否达标，同样的活动以后还会再来。'),
      _t('「我的名片」：达到目标就能领取头像框和勋章，选一个框和三枚勋章展示给别人看。奖励只看是否达标，和名次无关。')] },
    { id: 'trader', ico: '🧳', title: _t('次元旅商'), lines: [
      _t('旅商会在探索时出现，也会偶尔走进餐厅。'),
      _t('可以买他的货，也可以把收纳箱里的东西卖给他。等级越高，货越多。'),
      _t('餐厅里的旅商只等几秒，没回应就会离开。')] }
  ];
  const byId = Object.fromEntries(TOPICS.map(t => [t.id, t]));
  const WINDOW_TOPIC = { rest: 'manage', menu: 'menu', kitchen: 'workshop', bag: 'storage', daily: 'daily', trip: 'gear', skills: 'gear', explore: 'ar' };
  const pic = id => `./art/help/${lang() === 'en' ? 'en' : 'zh'}/${id}.jpg`;

  let current = null;
  function open(id) {
    const tp = byId[id];
    if (!tp) return;
    current = id;
    const i = TOPICS.indexOf(tp);
    $('helpTitle').textContent = `${tp.ico} ${tp.title}`;
    $('helpBody').innerHTML = `<img class="help-shot" src="${pic(id)}" alt="${tp.title}" loading="lazy" onerror="this.hidden=true">
      <ul class="help-lines">${tp.lines.map(l => `<li>${l}</li>`).join('')}</ul>`;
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
      <div class="help-grid">${TOPICS.map(t => `<button class="help-card" data-topic="${t.id}"><img src="${pic(t.id)}" alt="" loading="lazy" onerror="this.hidden=true"><b>${t.ico} ${t.title}</b></button>`).join('')}</div>`;
    root.querySelectorAll('[data-topic]').forEach(b => { b.onclick = () => open(b.dataset.topic); });
  }

  function bind() {
    document.querySelectorAll('[data-help]').forEach(b => {
      b.onclick = e => {
        e.stopPropagation();
        const id = b.dataset.help === '@window' ? WINDOW_TOPIC[G.window]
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
