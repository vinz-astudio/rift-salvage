// The story of the diner (餐厅故事): told as cards, a painted picture on top and a few lines under it, one tap for each line.
// A scene waits for its moment (a new game, a finished set of the main quest, a floor, a recipe) and plays once, when the scene is calm.
// Several waiting play one after another in script order. guide.js asks busy(), so no card, talk or bar of the quest comes in between.
// state.story = { v: 2, seen: [ids read], held: [ids an older save had reached: only in the list], old, fill, plan: an older save, not sorted yet (tidyStory in app.js) }.
(function () {
  'use strict';
  const G = window.RIFT_GAME, Q = window.RIFT_GUIDE;
  if (!G || !Q) return;
  const { D } = G, $ = id => document.getElementById(id), S = () => G.state, has = sel => document.querySelector(sel);

  // ---- The script. Who speaks: '' the narrator (no name), or one of WHO. Each picture is ./art/story/<name>.webp (3:2, 720 x 480).
  // The main story is one scene for every level (f2 to f26) after the opening. What a scene hands over is D.LEVEL_THINGS of its level; any other piece of the level
  // is only wished for or on sale, and people of the level come to apply, never hired. Who the adventurer was is told by f26 and by nothing before (tests/main-story.cjs).
  const WHO = { a: _t('阿禾'), y: _t('你'), m: _t('商人'), o: _t('老舌头'), c: _t('信使'), k: _t('老厨师'), l: _t('领队'), d: _t('阿毒'), x: _t('巡检'), t: _t('大妈'), g: _t('斗篷客人') };
  const level = () => S().floor + 1, floor = n => Object.assign(() => level() >= n, { lv: n }), upTo = n => _t`扩建到 ${n} 级`;
  const done = ch => () => Q.over(ch), learned = id => Object.assign(() => S().urUnlocked.includes(id), { dish: id }), found = _t('找到某一道奇珍菜');
  const own = () => S().dishes.some(d => !d.isUR);   // a dish of one's own
  const SCENES = [
    { id: 'open', title: _t('他没开成的店'), when: _t('故事的开头'), reach: () => true, pics: [
      ['rumor', [['', _t('世界崩坏以后，遍地都是怪物和污染，一顿干净又好吃的饭，成了最奢侈的东西。')],
        ['', _t('高墙里的贵族派士兵走遍各个村子，把厨师全部抓走，只准他们给贵族做饭。')],
        ['', _t('听说有一位冒险者路过一个村子，正好看见士兵带走一位厨师，只留下她的孩子。')],
        ['', _t('大家都说，他就是看了那一幕才下定决心，要让每个人都能吃上一顿好饭。')]]],
      ['road', [['', _t('他是废土上最强的冒险者，却没有人知道他的名字，大家只好叫他「无名冒险者」。')],
        ['', _t('废土上的东西哪些能吃，从来没人知道。他背着一口锅走遍各地，每一样都自己先尝。')],
        ['', _t('中了毒就记下来，提醒后面的人不要碰。就这样走了很多年，他写出了一百零八道菜谱。')]]],
      ['pages', [['', _t('他在这条街上找到一间旧餐厅，修好了柜台旁边的一小块，打算就在这里开张。')],
        ['', _t('可是他中过太多次毒，身体早就撑不住了。开张前一晚他睡下以后，就再也没有醒来。')],
        ['', _t('大家冲进来抢他的食谱，撕成一页一页拿去传抄。菜谱散到废土各处，慢慢成了传说。')]]],
      ['offer', [['a', _t('你好，我叫阿禾，是研究废土开垦的学者。我答应过他，要帮他把这间店开起来。')],
        ['a', _t('可是我完全不会做饭。听说你以前是冒险者，打过怪物的手，一定也拿得稳锅铲吧？')]]],
      ['plan', [['a', _t('这是我在收银柜台底下找到的图纸。他想要的店有十八乘十四格，一共两百五十二格。')],
        ['a', _t('可他只来得及修好四乘三这十二格，连灶都只有门口那一个汽油桶铁灶。')],
        ['a', _t('每一格旁边，他都写了想摆的东西。有一格写着：「这里要有人弹琴。」')],
        ['a', _t('以后每扩建一次，我就用蜡笔涂上新格子。等涂满了，一百零八道也收齐，店才算开成。')],
        ['a', _t('他背了一辈子的那口锅，我挂在柜台后面了。让它看着我们，一格一格地把店做大。')],
        ['', _t('你系上围裙，把门口的牌子翻到「营业中」。后厨师时代，就从这十二格开始。')]]]] },
    // For a save that read the opening before it had the plan in it (tidyStory): once, and listed only for it.
    { id: 'plan', title: _t('他的图纸'), when: _t('故事的开头'), only: true, reach: () => tale().plan === true, pics: [
      ['plan', [['a', _t('我在收银柜台底下找到他画的图纸。他想要的店，一共有两百五十二格那么大。')],
        ['a', _t('他只修好了十二格。以后每扩建一次，我就用蜡笔把新的格子涂满。')],
        ['a', _t('我在图纸最下面写了一行，记着涂了多少格、收了几道菜谱。两样都满了，店才算开成。')]]]] },
    { id: 'diner', title: _t('空盘子'), when: _t('做出第一道水煮菜'), reach: () => Q.past('soup'), pics: [
      ['plates', [['a', _t('你看，今天端出去的盘子，全部都是空着回来的，连酱汁都没有剩下。')],
        ['a', _t('他以前跟我说过，客人把盘子吃空，比付多少金币都让他高兴。')],
        ['y', _t('你这么喜欢这间店，怎么不自己也学着做一道菜？')],
        ['a', _t('我试过一次，只是想煮一锅水。结果我忘了时间，水烧干了，连锅底都烧糊了。')]]]] },
    { id: 'trip', title: _t('先舔一下'), when: _t('完成主线任务「废土探险」'), reach: done(2), pics: [
      ['lick', [['a', _t('你跟首领打架的时候，我一直躲在箱子后面。我太害怕了，只好数数，数到了三百多。')],
        ['a', _t('他以前也是这样，打赢以后先不休息，马上去看附近有什么东西可以吃。')],
        ['a', _t('找到没见过的东西，他会先舔一下。要是舌头麻了，就在本子上写「有毒」。')],
        ['a', _t('你千万不要学他。哪些有毒，他都替我们试过了，你看图鉴就知道。')]]]] },
    { id: 'farm', title: _t('发芽'), when: _t('第一次收获作物'), reach: () => Q.over(3) || S().guide.n?.harvest > 0, pics: [
      ['sprout', [['a', _t('自己种的玉米真的能吃！旁边的新种子也发芽了，这片土地还活着。')],
        ['a', _t('以前他到处去找食材，我就留在家里试种子。我试了很多年，一直没有成功。')],
        ['a', _t('如果我早一点种出干净的菜，他就不用吃那么多有毒的东西，也许现在还在。')],
        ['a', _t('所以这一次我会好好种。你需要什么食材就告诉我，不要自己去冒险试毒。')]]]] },
    // ---- One scene for every level.
    { id: 'f2', title: _t('第一块颜色'), when: upTo(2), reach: floor(2), pics: [
      ['paint', [['', _t('阿禾在图纸上涂满新的三格。只多了这么一点，她却对着图纸笑了一整天。')],
        ['', _t('隔壁的人从门缝塞进两页抄来的菜谱当贺礼，还说裂隙霓虹招牌现在买得到了。')],
        ['a', _t('他每修好一块地方，就炒一碗蛋炒饭犒劳自己，可每次吃一口就皱眉。')],
        ['a', _t('我问他哪里不好，他只说差一点点。对了，后院的温室我修好了，今天起可以自己种菜。')]]]] },
    { id: 'f3', title: _t('满街都是店'), when: upTo(3), reach: floor(3), pics: [
      ['street', [['a', _t('你发现了吗？街上又多了几间新店，老板都是我劝来改行的冒险者。')],
        ['a', _t('店里稳住了，你也该出门走走。裂隙里有温室种不出来的食材，抓到了记得带回家。')],
        ['', _t('话还没说完，一个跑腿出身的急脚冲进门，喊着要你十五秒之内上菜。')],
        ['a', _t('他以前替人跑腿换一口饭吃。现在这条街上有饭店了，他跑进来就吃得到。')]]]] },
    { id: 'f4', title: _t('舌头最灵的客人'), when: upTo(4), reach: floor(4), pics: [
      ['taste', [['', _t('一个小客人踮着脚爬上椅子，只点不辣又没有毒的菜，名字叫尝味娃。')],
        ['', _t('尝味娃喝了一口汤，认真地说：「萝卜喜欢被炖久一点，它刚才还没睡够。」')],
        ['a', _t('你一个人忙不过来了，请些帮手吧。采买老赵和门口揽客的小飞，都来应征了。')],
        ['a', _t('店才到图纸的十分之一，就有客人来教我们做菜了。我们得赶快长大才行。')]]]] },
    // Right after the first chef was hired: it leads to the dish lab, which has just opened. By itself only while there is no dish of one's own yet.
    { id: 'trial', title: _t('空白的第一页'), when: _t('请到第一位厨师'), reach: () => seen('trial') || own() || S().staff.some(e => e.role === 'chef'), fresh: () => !own(), pics: [
      ['trial', [['a', _t('我们终于有厨师了！以后你不用一个人守着灶台，可以腾出手来试新菜。')],
        ['a', _t('我买了一本新的笔记本，第一页还空着。他的菜谱要慢慢找，我们自己的菜现在就能写。')],
        ['', _t('厨师举着汤勺看了看空白的那一页，笑着问：「老板，第一道菜想放什么？」')],
        ['a', _t('去「菜单设计」里的「菜品实验」吧，放什么食材、烤多久，都由你决定。')]]]] },
    { id: 'f5', title: _t('抄来的食谱'), when: upTo(5), reach: floor(5), pics: [
      ['copies', [['', _t('一位商人走进店里，神秘地打开大衣，里面塞满了发黄的旧纸。')],
        ['m', _t('这是最强冒险者亲手写的食谱！全世界只有这一张，便宜卖给你！')],
        ['y', _t('可是隔壁那间店的墙上，也贴着一张一模一样的。')],
        ['m', _t('……好吧，这是抄的。我身上没钱，这顿饭就拿三份好一点的食材抵账吧。')],
        ['a', _t('人人手上都有抄本，比的就是谁做得好。街上开始排名次了，你也去别人店里坐坐吧。')],
        ['', _t('这位换货客从此常来。那天下午，还有一位很会省料的大妈来问店里缺不缺人。')]]]] },
    { id: 'f6', title: _t('认得那身制服'), when: upTo(6), reach: floor(6), pics: [
      ['inspector', [['', _t('上次来应征的大妈今天来吃饭。一位巡检正弯着腰，一张一张地查桌子脏不脏。')],
        ['t', _t('我认得你这身制服。当年在高墙里的厨房，就是你守着门，不准我们出去。')],
        ['t', _t('我是半夜从运菜的车底下逃出来的。墙里从来不放人，我只能自己跑。')],
        ['x', _t('……我现在只管查桌子了。墙里的事，我不会去告密，你放心吃你的饭。')],
        ['', _t('巡检坐下来吃完一整盘，擦了擦嘴，小声承认：这里的菜比墙里的还好吃。')],
        ['', _t('阿禾说，别家店长要来踢馆比刀工了，门口要是有个油桶暖炉，大家可以先烤烤手。')]]]] },
    { id: 'f7', title: _t('先喝一口'), when: upTo(7), reach: floor(7), pics: [
      ['elder', [['', _t('一位只点没吃过的菜的客人，大家叫他老舌头。汤端上来，他先低头闻了很久。')],
        ['o', _t('我年轻的时候，跟那位无名冒险者一起赶过路。每天晚上都是他煮饭给大家吃。')],
        ['o', _t('每次煮好，他都不准我们动，一定要自己先喝一口，等一会儿没事，才分给我们。')],
        ['o', _t('我问他为什么。他说，万一有毒，只倒下他一个人就够了。')],
        ['o', _t('他以前总说，店开张那天要摆一只招财猫。这只机械招财猫，就当是我补给他的。')]]]] },
    { id: 'f8', title: _t('还给他的店'), when: upTo(8), reach: floor(8), pics: [
      ['return', [['', _t('老舌头又来了，抱怨椅子太硬，说汽车座长椅现在买得到了。他手里还拿着一把旧锅铲。')],
        ['o', _t('他走了以后，我也抢过他的东西。看见店真的一格一格变大，我才敢把锅铲还回来。')],
        ['o', _t('赶路那几年，他用这把锅铲炒得最多的是蛋炒饭，几乎天天都炒一锅。')],
        ['o', _t('每次他都先吃一口，然后摇摇头，把剩下的分给我们，说还没炒对。')],
        ['o', _t('还有那口锅的盖子，里面多了一层铁皮，他从来不准任何人去撬开。')]]]] },
    { id: 'f9', title: _t('货箱里的厨师'), when: upTo(9), reach: floor(9), pics: [
      ['crate', [['', _t('一支车队停在门口。领队一口气点了四份一样的菜，又请你帮忙把一只大木箱抬进后厨。')],
        ['l', _t('箱子里装的不是货，是一位从高墙里逃出来的厨师。路上查得很紧，只好委屈他躺在里面。')],
        ['d', _t('大家叫我阿毒。我十四岁被抓进墙里，专门做黑暗料理，贵族吃之前，都先叫我尝一口。')],
        ['a', _t('那你跟他一样，都是替别人先尝的人。不过在这里，你再也不用替任何人试毒了。')],
        ['l', _t('箱子太重，路上我们拆了一辆车的车盖垫在底下。这块车盖就留给你，当一张车盖餐桌吧。')],
        ['d', _t('窗边那格晒得到一整天的太阳，放一座聚光日烤灶，烤东西连柴都不用烧。')]]]] },
    { id: 'f10', title: _t('四分之一'), when: upTo(10), reach: floor(10), pics: [
      ['feast', [['', _t('阿禾涂完新的格子，图纸正好涂满四分之一。角落里有一行他写的小字。')],
        ['a', _t('你看，他写着：「涂到这里，请大家吃一顿。」那今天就关门早一点吧！')],
        ['', _t('车队、老舌头、巡检和街上的老板都来了，桌子不够，就把箱子也搬出来坐。')],
        ['a', _t('我来念他笔记里最离谱的一道：「巨蟑虫饼夹生锈铁板」。他居然真的吃过！')],
        ['', _t('大家笑得东倒西歪。老舌头说，下次要是有台废土留声点唱机，就能边吃边跳舞了。')]]]] },
    { id: 'f11', title: _t('有人敲门'), when: upTo(11), reach: floor(11), pics: [
      ['seeds', [['a', _t('今天早上有个年轻人来敲门，问我可不可以分一些种子给他。')],
        ['a', _t('他说在你这里吃过饭以后，也想自己种菜，做给家里的人吃。')],
        ['a', _t('他找了三条街才找到这里。要是门口立一个发光指引路标，就不会走错路了。')],
        ['a', _t('以前都是我抱着种子到处求人，求他们拿回去种。这是第一次有人自己来要。')],
        ['y', _t('真替你高兴。咦，你草帽上那棵芽，好像多长了一片叶子？')],
        ['', _t('从这一级起，扩建要用合金板了。阿禾说，店大到要用真材料来盖了。')]]]] },
    { id: 'f12', title: _t('阿禾点着了火'), when: upTo(12), reach: floor(12), pics: [
      ['fire', [['', _t('这天打烊以后，阿禾一个人站在炉子前，划了好几根火柴，终于把火点着了。')],
        ['a', _t('你快看，火点着了，锅也没有烧糊！我第一次在炉子前面站了这么久。')],
        ['y', _t('锅没糊是好事。不过，锅里怎么什么东西都没有？')],
        ['a', _t('我想先学会点火，再学煎蛋，最后学他天天炒的那一碗蛋炒饭。')],
        ['a', _t('可是我连蛋都还没敢打，所以今天的锅里，什么都没有放。')],
        ['', _t('她说以后要买一块全息投影菜单牌，把想学的菜一道一道写上去。')]]]] },
    { id: 'f13', title: _t('高墙里的信'), when: upTo(13), reach: floor(13), pics: [
      ['letter', [['c', _t('你好，我从高墙那边来。墙里有一位厨师，偷偷托我带一封信给你。')],
        ['c', _t('巡检和阿毒的事，已经在墙里的厨房传开了。厨师们都想知道，墙外是不是真有一间店。')],
        ['c', _t('信上说，墙里什么食材都有，可是贵族吃完就走，从来没有人跟他们说一声好吃。')],
        ['a', _t('他们一定很想出来看看。我们回信写什么好呢？')],
        ['y', _t('把今天的菜单寄给他们吧，再写上一句：随时欢迎你们来吃饭。')],
        ['', _t('信使把菜单小心地折好，放进大衣最里面的口袋，骑着车往高墙去了。')]]]] },
    { id: 'f14', title: _t('第一颗桃子'), when: upTo(14), reach: floor(14), pics: [
      ['peach', [['', _t('阿禾的温室里，终于结出了第一颗水蜜桃。她捧着它，在店里走了好几圈。')],
        ['a', _t('他的笔记里写过：「这辈子想吃一颗桃。」他走遍废土，一棵桃树都没找到。')],
        ['a', _t('一颗桃子太小了，可是我想让每个人都尝到。你帮我切成很多很多小块吧。')],
        ['', _t('那天来吃饭的客人，每人分到一小块桃子，有人舍不得吃，用手帕包回家了。')],
        ['a', _t('下次桃子多了，我们买一张彩瓷拼花桌，把桃子摆在上面，让他也看看。')]]]] },
    { id: 'f15', title: _t('还没画的圈'), when: upTo(15), reach: floor(15), pics: [
      ['circles', [['a', _t('我整理他的笔记本，在最后面找到一张单子，标题是「我还没找到的食材」。')],
        ['a', _t('每找到一样，他就在旁边画一个红圈。可是还有好几样，一直是空着的。')],
        ['a', _t('我拿你的收获对了一下，里面有几样，他找了一辈子都没找到，你却找到了！')],
        ['', _t('像彗星蛋这样他没找到的食材，都放进了新到的蓝光食材展示柜，摆在最显眼的地方。')],
        ['a', _t('对了，店面现在正好一百零八格，和他的菜谱一样多。这一定不是巧合吧？')],
        ['a', _t('我已经替你把圈画上去了。剩下的那些，我们以后一起慢慢找吧。')]]]] },
    { id: 'f16', title: _t('墙外那盏灯'), when: upTo(16), reach: floor(16), pics: [
      ['lamp', [['', _t('新立的全息招客柱整夜亮着，紫色的光照得很远，连高墙那边都看得见。')],
        ['x', _t('墙里厨房的窗口，正好对着你们这边。厨师们收工以后，都会站在窗口看一会儿。')],
        ['x', _t('他们管它叫「墙外那盏灯」。说只要灯还亮着，就知道墙外那间店还开着。')],
        ['a', _t('那我们以后晚上都不关灯了。让他们每天收工，都看得到这边有人在做饭。')],
        ['x', _t('传说有一种吞月鱼，肚子到现在还在发光。说不定哪天，你也会在海边钓到一条。')],
        ['', _t('从这一级起，扩建还要用到高能电芯。阿禾说，灯要亮一整夜，电当然要够。')]]]] },
    { id: 'f17', title: _t('放假的厨师'), when: upTo(17), reach: floor(17), pics: [
      ['dayoff', [['', _t('店里来了三位客人，说是循着墙外那盏灯找来的，坐下就一直看着厨房里的炉子。')],
        ['k', _t('我们是高墙里的厨师。大家吵了很久，贵族才答应让我们每个月放一天假。')],
        ['', _t('他们围着新到的薄荷咖啡机，喝到了这辈子第一杯下午的咖啡，谁都舍不得喝快。')],
        ['k', _t('这一页是我在墙里偷偷抄的，奇异鹿香绒菇菌皇汤。就当作我们的饭钱吧。')],
        ['k', _t('教我做饭的师傅，常说墙外总有一天会有人开店，让谁都能进去吃饭。')],
        ['k', _t('她几年前走了，留了一样东西给我，说等那间店真正开成了，再拿出来。')]]]] },
    { id: 'f18', title: _t('士兵还回来的一页'), when: upTo(18), reach: floor(18), pics: [
      ['page', [['', _t('巡检带着几个下了班的士兵来吃饭。他们脱下头盔，规规矩矩地坐成一排。')],
        ['x', _t('当年大家抢他的食谱，我们也收走过几页，说是要上交给墙里的贵族。')],
        ['x', _t('这一页一直压在营房的箱子底下。黑松露雪花肋眼，现在该还给这间店了。')],
        ['', _t('年轻的士兵吃得很快，又不好意思再点，阿禾悄悄给他添了一大勺饭。')],
        ['a', _t('找回来的菜谱越来越多了。正好补丁书架也到了，我把它们一页一页摆上去。')],
        ['a', _t('你看，图纸已经涂了一百四十格。墙里的人，一个接一个走进这间店了。')]]]] },
    { id: 'f19', title: _t('水没有糊'), when: upTo(19), reach: floor(19), pics: [
      ['water', [['', _t('这天下午客人不多，阿禾盯着新挂上的齿轮挂钟，守着一口锅看了很久。')],
        ['a', _t('水开了！你快来看，这次水没有烧干，锅也没有糊！')],
        ['y', _t('恭喜你，终于学会煮水了。接下来想学什么？')],
        ['a', _t('我想学煮蛋。先学会对付蛋，以后才能学蛋炒饭。他炒了一辈子，我总得会一次。')],
        ['', _t('她守着锅一步也没走开，却忘了关火。那天晚上，全店的人都在吃煮得很硬的蛋。')],
        ['', _t('老舌头笑着说：去找一只发条母鸡吧，它下的蛋是螺帽，煮多久都一样硬。')]]]] },
    { id: 'f20', title: _t('最痛的一页'), when: upTo(20), reach: floor(20), pics: [
      ['puffer', [['', _t('阿禾翻到河豚那一页，字写得又歪又抖。旁边记着，那是他中毒最重的一次。')],
        ['a', _t('他在这里躺了七天，起来第一件事，就是写下怎么把毒冲掉，留给后面的人。')],
        ['d', _t('让我来。照他写的，把河豚放在净水循环喷泉的流水里，整整冲上一夜。')],
        ['', _t('第二天一早，阿毒切下第一片，自己先尝。大家盯着他，谁都不敢出声。')],
        ['d', _t('舌头一点都不麻。这一页，他是拿命换来的，现在谁照着做都不会出事。')],
        ['a', _t('他吃过的苦，到我们手里，变成了一道普通的菜。这样就好，他一定也这么想。')]]]] },
    { id: 'f21', title: _t('斗篷客人'), when: upTo(21), reach: floor(21), pics: [
      ['cloak', [['', _t('一位裹着旧斗篷的客人坐在角落，一句话也不说，一连喝完了三碗汤。')],
        ['g', _t('墙里的汤，每一碗都要先给人试毒，端到我面前的时候，早就凉了。')],
        ['g', _t('我这辈子，第一次喝到烫嘴的汤。原来汤是应该趁热喝的。')],
        ['', _t('客人走后，桌上留着一枚金币，上面刻着一个家徽。巡检一看，脸都白了。')],
        ['x', _t('那是墙里贵族的家徽。贵族自己跑出墙来吃饭，我当兵这么多年，从没见过。')],
        ['', _t('第二天，有人送来一张旧世丝绒卡座，椅背上刻着同一个家徽，没有留下名字。')]]]] },
    { id: 'f22', title: _t('一百多个厨师'), when: upTo(22), reach: floor(22), pics: [
      ['helpers', [['', _t('这天一早，街坊各家店的老板都来了，每个人手里都抱着一些零件。')],
        ['', _t('有人带木板，有人带弹簧，叮叮当当敲了一整天，拼出了一架拼装钢琴。')],
        ['a', _t('图纸上那一格，正好写着「这里要有人弹琴」。他们怎么会知道的？')],
        ['', _t('老板们笑着说，是阿禾每次来劝人改行，都会把这张图纸讲上一遍。')],
        ['a', _t('我数了数，我劝过来做饭的冒险者，已经有一百多个了。')],
        ['a', _t('以前大家拿命换一口吃的，现在一百多个灶都在冒烟。后厨师时代真的来了。')]]]] },
    { id: 'f23', title: _t('最后两个地名'), when: upTo(23), reach: floor(23), pics: [
      ['map', [['', _t('阿禾摊开他的笔记，找菜谱的地名一个一个都画了勾，只剩最后两个。')],
        ['a', _t('第一个是断桥。他写着：「太阳落在桥断开的地方，那里的风是甜的。」')],
        ['', _t('阿禾照他写的样子，把新到的断桥落日画挂在墙上，看了好一会儿。')],
        ['a', _t('另一个是一座遗迹，那里有一座旋转木马，没有电，也没有人，却一直在转。')],
        ['a', _t('他写的地名到这里就没有了。剩下的菜谱，要靠我们平常一路慢慢收。')],
        ['a', _t('扩建开始要用星铁锭了。你看，图纸只差最后三排，就全部涂满了。')]]]] },
    { id: 'f24', title: _t('墙门开了'), when: upTo(24), reach: floor(24), pics: [
      ['gate', [['', _t('老厨师跑着进门，连围裙都没解。他说，墙里出大事了。')],
        ['k', _t('那位斗篷客人回去以后，一个一个去劝别的贵族，劝了整整一个冬天。')],
        ['k', _t('从今天起，墙里的厨师想走就能走，想回来也能回来。墙门再也不锁了。')],
        ['', _t('那天下午，一队厨师背着包走出墙门，有人回头看了很久，有人头也不回。')],
        ['a', _t('那我们的门面就换成星穹牌坊吧。墙门开了，我们的门也要永远开着。')],
        ['k', _t('还有一件事。等最后一次扩建那天，我会把师傅留下的东西带来。')]]]] },
    { id: 'f25', title: _t('一锅白饭'), when: upTo(25), reach: floor(25), pics: [
      ['rice', [['', _t('这天打烊后，阿禾端出一锅白饭。米粒一颗一颗的，锅底一点也没有糊。')],
        ['', _t('大家围着锅，一口一口吃得很认真，没有人说话，也没有人剩下一粒。')],
        ['a', _t('为了庆祝，我把新到的面碗霓虹挂起来了。你看，碗里冒的烟还会动呢。')],
        ['a', _t('有了没糊的白饭，下一步就是蛋炒饭了。可他自己炒了几十年，都说差一点。')],
        ['a', _t('到底差的是哪一点，他到最后也没告诉我。我们以后再慢慢试吧。')],
        ['', _t('菜地里传来一阵歌声。阿禾说，听说有一种胡萝卜会唱歌，说不定就在那里。')]]]] },
    { id: 'f26', title: _t('妈妈的蛋炒饭'), when: upTo(26), reach: floor(26), gift: 'ur_rice', pics: [
      ['halves', [['', _t('最后一次扩建完成了。阿禾把图纸上最后一排格子涂满，两百五十二格，一格不差。')],
        ['', _t('就在这时，老厨师推门进来，手里捧着半张又旧又黄、边缘撕得参差不齐的纸。')],
        ['k', _t('这就是我说过的，师傅留下的东西。她交代，等墙外那间店开成了再拿出来。')],
        ['k', _t('她年轻时在村里被士兵带走。走的那天，她把一张食谱撕成两半，另一半给了别人。')],
        ['a', _t('只有半张，另一半会在哪里呢？……等一下，老舌头说过的那个锅盖！')]]],
      ['lid', [['', _t('阿禾取下柜台后面那口锅。锅盖里面多了一层铁皮，他生前从来不准任何人撬开。')],
        ['', _t('铁皮撬开以后，里面压着半张折得很小的纸，和老厨师那半张一拼，边缘完全吻合。')],
        ['', _t('这是一道完整的食谱，标题写着「妈妈的蛋炒饭」，纸已经被多年的灶火熏得发黄。')],
        ['k', _t('师傅说，那天她刚炒好一碗蛋炒饭，儿子端着碗站在门口，她把另一半塞进了他手里。')],
        ['a', _t('所以他不是刚好路过的冒险者……那天端着饭碗站在门口的，就是他。')]]],
      ['taken', [['', _t('原来大家的传说只说对了一半。那天站在村口的，并不是赶路经过的大人。')],
        ['', _t('他就是那个被留下来的孩子。那时他还很小，眼睁睁看着妈妈被士兵带走。')],
        ['', _t('他长大后当冒险者，是为了找妈妈；他学做饭、尝遍毒，是想再吃一次那碗饭。')],
        ['', _t('可是墙里的厨师一进门就被收走名字，只叫菜名或编号，谁也打听不到。')],
        ['', _t('士兵对外都说她死在了路上。他找了很多年，最后也只能这样相信。')],
        ['a', _t('难怪他天天炒蛋炒饭，每次都说差一点点。他手里只有一半，怎么炒都不会对。')]]],
      ['mom', [['k', _t('那时墙里从不放厨师出去。贵族又一直想要那个带着一百零八道菜谱的冒险者。')],
        ['k', _t('要是让贵族知道他是她儿子，就会拿她把他扣住。所以她一直说，孩子早就死了。')],
        ['k', _t('她从士兵闲聊里听说，墙外有个人天天炒蛋炒饭，总说差一点，就知道是他了。')],
        ['k', _t('每次有士兵从外面回来，她就多盛一碗饭，问那个人吃饱了没有。')],
        ['k', _t('听说他在开张前一晚走了，她把这半张交给我。过了几年，她也走了。')],
        ['', _t('妈妈那半张的最后写着：「最重要的一步，是炒给你喜欢的人吃，看着他吃完。」')]]],
      ['full', [['', _t('那天晚上，你照着完整的食谱炒了一大锅蛋炒饭，请店里所有的人一起来吃。')],
        ['', _t('墙里的厨师和士兵，墙外的老人、商人和车队，第一次坐在同一张长长的桌子旁边。')],
        ['a', _t('他画这张图纸，就是想要一间谁都坐得下的店。你看，现在真的坐满了。')],
        ['', _t('吃完以后，阿禾把那口锅、锅盖和拼好的食谱，一起摆上了料理奖杯陈列架。')],
        ['a', _t('不过图纸涂满了，这间店的日子还长着呢。明天开始，你还愿意陪我吗？')],
        ['y', _t('当然愿意。明天一早我们照常开店，让每个进门的人都吃上一顿好饭。')]]]] },
    { id: 'all', title: _t('空白的一页'), when: _t`收齐 ${D.COLLECTION.length} 道菜谱`, reach: () => D.COLLECTION.every(r => S().urUnlocked.includes(r.id)), pics: [
      ['blank', [['a', _t('我数了三遍，真的是一百零八道。他写过的食谱，你全部找齐了！')],
        ['', _t('你把笔记本翻到最后，发现还有第一百零九页，上面什么菜都没有写。')],
        ['', _t('只有页角留着一行小字：「下一道菜，由找到这本食谱的人来写。」')],
        ['a', _t('我以前看到这一页，还以为他是忘了写。原来他是特意留给你的。')],
        ['a', _t('所以，把你自己想出来的菜写上去吧。以后的人，也会照着你的食谱做菜。')]]]] },
    { id: 'r_lobster', title: _t('宴席的菜单'), when: found, reach: learned('ur_04'), pics: [
      ['menu', [['', _t('这道菜写在一张很旧的菜单背面。菜单是高墙里的贵族办宴席时用的。')],
        ['', _t('听说无名冒险者曾经一个人翻过高墙，想把被抓的厨师救出来。')],
        ['', _t('可惜厨房里已经没有人了。他盯着这张菜单上的字看了很久，把它折好带走了。')],
        ['', _t('菜单最下面有一行小字：「如果你看到这个，要记得好好吃饭。」不知道是写给谁的。')]]]] },
    { id: 'r_soup', title: _t('没喝到'), when: found, reach: learned('ur_03'), pics: [
      ['snow', [['', _t('有一年冬天下大雪，无名冒险者躲进一间小屋，里面已经挤满了又冷又饿的人。')],
        ['', _t('他把身上所有的食材都放进锅里。那是他第一次煮出一锅完全没有毒的汤。')],
        ['', _t('他很高兴，给屋里每个人都盛了一碗，叫大家不要客气，多喝一点。')],
        ['', _t('等轮到他自己的时候，锅里已经一滴都不剩了。')],
        ['', _t('那天他在本子上写着：「这锅汤成功了！大家都说好喝。可惜我自己没有喝到。」')]]]] },
    { id: 'r_cure', title: _t('给下一个人'), when: found, reach: learned('ur_30'), pics: [
      ['cure', [['', _t('这一页的字写得歪歪斜斜，看得出来，他写的时候手一直在发抖。')],
        ['', _t('上面写着：「这锅汤能解大部分的毒。我用不上了，留给下一个试菜的人。」')],
        ['a', _t('这是他写的最后一道菜。写完的时候，他已经没有力气站起来煮了。')],
        ['a', _t('以后你要试没吃过的东西，一定先喝一碗这个汤。答应我，好不好？')]]]] },
    { id: 'r_cake', title: _t('等到开张那天'), when: found, reach: learned('ur_cake'), pics: [
      ['cake', [['', _t('你在旧餐厅的柜子里，找到一个盖得很紧的盒子，里面放着一块蛋糕。')],
        ['', _t('盒子上贴着他的字条：「这可能是旧世界最后一块蛋糕，等餐厅开张那天，大家一起吃。」')],
        ['a', _t('上面还插着一根蜡烛，从来没有点过。不知道本来是要给谁过生日的。')],
        ['a', _t('那我们就当作是这间餐厅的生日吧。你来许愿，我来切蛋糕。')]]]] }
  ];
  // The set of the main quest that each of the first scenes belongs to (index = set, the opening has none).
  const SET_ID = ['', 'diner', 'trip', 'farm'];
  // The scenes of the main story: their card ends with a line on how far the plan and the recipes are. The plan is the diner of the last level, cell by cell.
  const MAIN = /^(open|plan|f\d+)$/;
  const cells = f => f.cols * f.rows;
  function planLine() {
    const last = D.FLOORS.length - 1, here = D.FLOORS[Math.min(Math.max(0, S().floor | 0), last)], got = D.COLLECTION.filter(r => S().urUnlocked.includes(r.id)).length;
    return _t`他的图纸 ${cells(here)}/${cells(D.FLOORS[last])} 格 · 菜谱已收 ${got}/${D.COLLECTION.length}`;
  }

  // ---- What is read, what waits.
  const tale = () => S().story ||= { seen: [], v: 2 };
  function seen(id) { return tale().seen.includes(id); }
  // A scene that is `only` for some saves (the plan) is listed only where it is reached.
  const shown = () => SCENES.filter(s => !s.only || s.reach());
  // Plays by itself: reached and not read. What an older save had reached waits in the list, except what has a gift in it.
  const wants = s => s.reach() && !seen(s.id) && (!s.fresh || s.fresh()) && (!(tale().held || []).includes(s.id) || !!s.gift);
  const unread = () => SCENES.filter(s => s.reach() && !seen(s.id)).map(s => s.id);
  // Sorted once (tidyStory marks it). old, a save from before the story: only the opening plays, everything its progress has reached is in the list, unread.
  // fill, a save from before every level had its scene: the scenes of the levels it has reached are in the list; the next level plays as it comes.
  function settle() {
    const st = tale();
    if (!st.old && !st.fill) return;
    const all = !!st.old, add = SCENES.filter(s => s.id !== 'open' && (all || s.reach.lv) && s.reach() && !seen(s.id)).map(s => s.id);
    delete st.old; delete st.fill;
    const held = [...new Set([...(st.held || []), ...add])];
    if (held.length) st.held = held;
    G.save();
  }
  // Two saves put together: what was read on either side stays read. Either may come from an older version: tidyStory brings it to v2 first.
  function merge(a, b) {
    const sides = [a, b].filter(x => x && typeof x === 'object' && !Array.isArray(x)).map(x => G.tidyStory(x)), any = k => sides.some(x => x[k] === true);
    const list = k => [...new Set(sides.flatMap(x => x[k] || []))], read = list('seen'), held = list('held').filter(id => !read.includes(id));
    // The short card of the plan is not asked for when one side has read the opening as it is now (read, and no flag of an older save on it).
    const plan = any('plan') && !sides.some(x => x.seen.includes('open') && !x.plan && !x.fill && !x.old);
    return { v: 2, seen: read, ...(held.length ? { held } : {}), ...(any('old') ? { old: true } : {}), ...(any('fill') ? { fill: true } : {}), ...(plan ? { plan: true } : {}) };
  }

  // ---- The scene is calm: the diner, the expedition or the factory, and nothing else open that the player has to answer first.
  const lit = sel => [...document.querySelectorAll(sel)].some(x => x.offsetParent);
  // Nothing on the screen that the player has to answer first. A scene that is due (see below) asks no more than this: it covers a page or the camera.
  const clear = () => !document.hidden && $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting && !G.editMode
    && $('awayCard').hidden && $('advCard').hidden && $('farmSheet').hidden && $('duelStage').hidden && $('traderCall').hidden && $('guideTalk').hidden
    && !has('.merchant-modal.open') && !has('.ask-modal.open') && !lit('.loot-card');
  const calm = () => clear() && ['rest', 'hub', 'map', 'farm'].includes(G.mainMode) && !G.covered;

  // ---- The card. One scene is on it at a time: cur = { s: scene, p: picture, i: line, then: what comes after }.
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const url = name => `./art/story/${name}.webp`, thumb = name => `./art/story/thumb/${name}.webp`;   // thumb: the list's small copy (tools/story-thumbs.py), kept on the phone by sw.js
  let cur = null;
  const thens = {};   // a closing card of the quest that waits for a scene to be told first
  const box = document.createElement('div');
  box.id = 'storyModal'; box.className = 'merchant-modal story-modal';
  box.innerHTML = `<div class="merchant-sheet story-sheet" role="dialog" aria-labelledby="storyTitle"><span id="storyTitle" hidden></span><div class="story-pic" id="storyPic" aria-hidden="true"></div>`
    + `<div class="story-text" id="storyText"><div class="story-past" id="storyPast"></div><div class="story-who" id="storyWho"></div><p class="story-line" id="storyLine"></p></div>`
    + `<p class="story-plan" id="storyPlan" hidden></p><div class="story-actions"><button class="craft-btn" id="storyNext"></button><button class="craft-btn" id="storyMore" hidden></button></div><div class="guide-keys story-keys"><button class="text-key" id="storySkip"></button></div></div>`;
  $('app').appendChild(box);
  $('storyMore').textContent = _t('下一篇');
  $('storySkip').textContent = _t('跳过');

  // Story pictures are precached by sw.js (art-sums.json). Show immediately when already ready in memory; otherwise fade in on load.
  const preload = name => { const img = new Image(); img.src = url(name); };
  function paint(name) {
    const pic = $('storyPic'); pic.textContent = ''; pic.dataset.pic = name; pic.classList.remove('shown');
    const img = new Image(); img.alt = ''; img.decoding = 'async';
    img.onload = () => { if (pic.dataset.pic !== name) return; if (!img.parentNode) pic.appendChild(img); requestAnimationFrame(() => pic.classList.add('shown')); };
    img.src = url(name);
    if (img.complete && img.naturalWidth) { pic.appendChild(img); pic.classList.add('shown'); }
  }
  function show() {
    const { s, p, i } = cur, [name, lines] = s.pics[p], [who, text] = lines[i], last = p === s.pics.length - 1 && i === lines.length - 1, hasMore = last && !!cur.nextId;
    if (cur.pic !== name) { cur.pic = name; paint(name); if (s.pics[p + 1]) preload(s.pics[p + 1][0]); }
    $('storyTitle').textContent = s.title;
    $('storyPast').innerHTML = lines.slice(0, i).map(([w, t]) => `<p>${w ? `<b>${esc(WHO[w])}</b>` : ''}${esc(t)}</p>`).join('');
    $('storyWho').innerHTML = who ? `<b>${esc(WHO[who])}</b>` : '';
    $('storyLine').textContent = text;
    const bar = $('storyPlan'); bar.hidden = !MAIN.test(s.id); bar.textContent = bar.hidden ? '' : planLine();
    $('storyNext').textContent = last ? _t('完') : _t('下一步');
    $('storyNext').classList.toggle('story-end-alt', hasMore);
    $('storyMore').hidden = !hasMore;
    $('storySkip').style.visibility = last ? 'hidden' : '';
    // Earlier lines stay only while they fit: the card keeps its height.
    const past = $('storyPast');
    while (past.firstChild && past.firstChild.getBoundingClientRect().top < past.getBoundingClientRect().top - 1) past.firstChild.remove();   // they stand at the bottom: what is too much sticks out at the top
  }
  function nextStoryOf(id) {
    const at = shown().find(s => s.id === id), list = at ? scenesIn(section(at)) : [], i = list.indexOf(at);
    return i < 0 ? null : list.slice(i + 1).find(s => s.reach())?.id || null;
  }
  function play(id, then = null, nextId = null) {
    const s = SCENES.find(x => x.id === id);
    if (!s || cur) return false;
    cur = { s, p: 0, i: 0, then: thens[id] || then, nextId }; delete thens[id];
    $('toast').classList.remove('show');
    show(); box.classList.add('open');
    return true;
  }
  function next() {
    if (!cur) return;
    const { s, p, i } = cur;
    if (i + 1 < s.pics[p][1].length) cur.i++;
    else if (p + 1 < s.pics.length) { cur.p++; cur.i = 0; }
    else { close(); return; }
    show();
  }
  function more() {
    if (!cur?.nextId) return;
    const { nextId, then } = cur;
    cur.then = null;
    close();
    play(nextId, then, nextStoryOf(nextId));
  }
  // Read, or skipped. The first time, a scene with a gift gives it.
  function close() {
    if (!cur) return;
    const { s, then } = cur, st = tale(), first = !seen(s.id);
    cur = null; box.classList.remove('open');
    if (first) { st.seen.push(s.id); if (st.held) { st.held = st.held.filter(x => x !== s.id); if (!st.held.length) delete st.held; } }
    if (first && s.gift) G.giveRare(s.gift);
    G.save();
    then?.();
  }
  $('storyNext').onclick = next; $('storyMore').onclick = more; $('storySkip').onclick = close;
  $('storyPic').onclick = next; $('storyText').onclick = next;

  // ---- When. A scene plays by itself when the screen is calm, the first one waiting in script order. One whose cause has just happened (the diner
  // grew, a rare recipe was found) is told at once, wherever the player is, and the scenes of the diner's growth always come before those of the recipes.
  const due = new Set(), held = new Set();   // ids to tell as soon as the screen is clear, and ids that wait for the news of their recipe to be closed
  const ready = s => wants(s) && !held.has(s.id);
  const dueNow = () => SCENES.find(s => due.has(s.id) && ready(s));
  const pick = () => {
    const now = dueNow();
    if (now && clear()) return SCENES.find(s => s.reach.lv && ready(s)) || now;
    return calm() ? SCENES.find(ready) : null;
  };
  function tick() {
    if (document.hidden || cur) return;
    settle();
    const s = pick();
    if (s) play(s.id);
  }
  // True while a story plays or is about to: the quest keeps its cards, talks and bar back.
  const busy = () => !!cur || !!pick();
  // A set of the quest was just finished: its story comes before the closing card. False when there is none to tell.
  function before(ch, after) {
    const s = SCENES.find(x => x.id === SET_ID[ch]);
    if (!s || !wants(s)) return false;
    thens[s.id] = after;
    return true;
  }

  // The diner has just grown to this level (app.js): its scenes are told at once, and `after` follows them. False when there is none to tell.
  // Closed before the end, a scene is not read, and tick() tells it again.
  function grown(lv, after) {
    settle();
    const list = SCENES.filter(s => s.reach.lv === lv && ready(s)), from = i => i < list.length ? play(list[i].id, () => from(i + 1)) : after?.();
    if (!list.length || cur) return false;
    from(0);
    return true;
  }
  // The cause of this scene has just happened: it is told as soon as the screen is clear, over a page too.
  function soon(id) { due.add(id); tick(); }
  // A rare dish has just been found (app.js): its scene waits while the news of it is up, then comes at once.
  const holdDish = dish => SCENES.forEach(s => { if (s.reach.dish === dish) held.add(s.id); });
  function foundDish(dish) {
    SCENES.forEach(s => { if (s.reach.dish === dish) { held.delete(s.id); due.add(s.id); } });
    tick();
  }

  // ---- The page: every scene, the read ones to read again, the others as a question mark and what opens them.
  function rowOf(s) {
    if (!s.reach()) return `<button class="story-row locked" disabled><span class="story-thumb" aria-hidden="true">${_t('？')}</span><span><b>${_t('？')}</b><small>${s.when}</small></span></button>`;
    const fresh = !seen(s.id);
    return `<button class="story-row${fresh ? ' new' : ''}" data-story="${s.id}"><span class="story-thumb" aria-hidden="true"><img src="${thumb(s.pics[0][0])}" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>`
      + `<span><b>${s.title}</b><small>${fresh ? `<em>${_t('新')}</em> ` : ''}${s.when}</small></span></button>`;
  }
  const titles = { main: _t('餐厅故事'), side: _t('废土轶事'), rare: _t('奇珍故事'), recipe: _t('菜谱故事') };
  const section = s => MAIN.test(s.id) || SET_ID.includes(s.id) || s.id === 'trial' ? 'main' : s.id.startsWith('r_') ? 'rare' : s.id === 'all' ? 'recipe' : 'side';
  const scenesIn = key => shown().filter(s => section(s) === key);
  const escapeText = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const faceOf = who => {
    if (!window.RIFT_HONORS?.face) return '';
    const n = Number.isInteger(who) ? Math.min(15, Math.max(0, who - 1)) : who === 'staff_chef' ? 8 : 1;
    return window.RIFT_HONORS.face(n, '', 44);
  };
  const RARE_LORE = {
    x_carrot: [
      _t('废墟菜地里总传出断断续续的哼歌声，起初大家都以为是风吹过旧水管。'),
      _t('直到你把它连土拔起来，它还正好唱到副歌。整个厨房看了它半天，谁都没舍得动刀。')
    ],
    x_moonfish: [
      _t('老渔夫说，天塌下来的那一晚，水面亮得像多了一盏白灯。'),
      _t('大家捞起它时，它的肚皮还泛着柔和的银光，好像把那一晚的月亮藏进了身体里。')
    ],
    x_dino_egg: [
      _t('它在旧巢里滚了不知多少个冬天，却依然温热得像刚从被窝里抱出来。'),
      _t('路过的人怕它受凉，替它织了条红围巾。夜深静下来时，壳里偶尔会传出轻轻的呼噜声。')
    ],
    x_gold_screw: [
      _t('铁皮城里的每一颗零件都带着锈痕和划口，只有它亮得像昨天才刚出厂。'),
      _t('拾荒者们转传了很久，最后都舍不得拿它去修门，只把它摆在窗台上当个好兆头。')
    ],
    x_spatula: [
      _t('这把锅铲原属于一间早就关张的老馆子，柄上被无数只手磨得发亮。'),
      _t('它总比任何厨师都早一秒察觉火候，却从不听人指挥，只肯安安静静待在架子上看热闹。')
    ],
    f_starglobe: [
      _t('旧天文馆塌掉的那天，玻璃球滚进了满地灰尘的箱子底，一点也没裂。'),
      _t('摇一摇，里面的碎星就会慢慢落下来，让店里的夜晚看起来比窗外的天空温柔得多。')
    ],
    f_sakura: [
      _t('在什么都干枯的荒地里，只有这一株樱花树还记得春天应该是什么颜色。'),
      _t('只要有人用心照料土地，它就会在风吹过时抖落几片花瓣，落在来往客人的肩上。')
    ],
    x_hen: [
      _t('发条一圈圈上紧后，它就会拍着铁皮翅膀，郑重其事地转上两圈。'),
      _t('它下的不是鸡蛋，而是一颗颗光洁的螺帽，每次都要盯着你点头夸它才肯停下。')
    ],
    star_pan: [
      _t('铁匠用坠落在荒野里的碎星铁打成了这口锅，锅底还留着淡淡的星纹。'),
      _t('它不急着替谁赢下比试，却记得每一件旧厨具的手感，把最好的火候都留给下一道菜。')
    ],
    x_scroll: [
      _t('这卷纸发黄得快要碎了，大家都以为上面藏着什么了不得的招式。'),
      _t('真正摊开一看，画的却只是一碗冒着热气的汤。看懂的人都笑了，管这一式叫先吃饱。')
    ],
    x_cat: [
      _t('它总挑在街角最安静的时候出现，把破布往箱子上一铺就开始打盹。'),
      _t('它从不喊价，也从不催人挑货。奇怪的是，离开的客人都说心情变好了，却忘了自己买了什么。')
    ],
    x_cloud: [
      _t('它像一团被风忘在地上的棉花，趁着大家忙着交战，悄悄蜷在石头边睡着了。'),
      _t('从开打到结束它都没睁眼，只在你收拾东西离开时，迷迷糊糊地翻了个身。')
    ],
    x_carousel: [
      _t('游乐园的电线早断了好多年，锈迹爬满了栏杆，只有它还在轻轻地打转。'),
      _t('你跨上一只掉漆的木马，听着风声走了一圈。下马的那一刻，仿佛连路途都不那么累了。')
    ],
    f_abyss_altar: [
      _t('它曾沉在裂隙深处的暗影里，冷蓝的晶石默默映照着所有迷路者的影子。'),
      _t('搬进餐厅后，它收起了令人发冷的气息，反而给暗黑料理系的客人点亮了一角神秘的座位。')
    ]
  };
  const rareName = r => {
    if (!r.own) return r.name;
    const x = r.tab === 'recipe' ? D.UR_RECIPES?.find(y => y.id === r.id)
      : r.tab === 'furn' ? [...(D.FURNITURE || []), ...(D.WALL_ITEMS || []), ...(D.OUTDOOR_ITEMS || [])].find(y => y.id === r.id)
      : D.EQUIP_ITEMS?.[r.id];
    return (x?.name || r.name || r.id).replace(/^【UR】/, '');
  };
  function library(key) {
    if (key === 'side') {
      const all = window.RIFT_TALK?.storyBook?.();
      if (all) return all.map(s => ({ name: s.name, lines: s.lines, pic: faceOf(s.who), picRaw: true, locked: !s.done }));
      return (window.RIFT_TALK?.heardStories?.() || []).map(([name, ...lines]) => ({ name, lines, locked: false }));
    }
    if (key === 'rare') return D.RARES.filter(r => r.tab !== 'recipe').map(r => ({
      name: rareName(r),
      lines: RARE_LORE[r.id] || (r.desc ? [r.desc] : []),
      pic: D.rarePic ? D.rarePic(r.id) : '',
      locked: !(S().rares || []).includes(r.id)
    }));
    if (key === 'recipe') return D.COLLECTION.filter(r => D.DISH_NOTES?.[r.id]).map(r => ({
      name: r.name.replace(/^【UR】/, ''),
      lines: [D.DISH_NOTES[r.id]],
      pic: '<canvas class="vault-dish story-dish" data-plate="' + r.id + '" data-size="52" style="width:52px;height:52px" aria-hidden="true"></canvas>',
      picCls: 'dish-thumb',
      locked: !S().urUnlocked.includes(r.id)
    }));
    return [];
  }
  function openPage(key = 'main', fromTasks = false) {
    const list = scenesIn(key), notes = library(key).slice().sort((a, b) => Number(!!a.locked) - Number(!!b.locked));
    const hint = { side:_t('听完旅人的故事后，可以在这里重读。'), rare:_t('找到奇珍后，可以在这里看它的故事。'), recipe:_t('学会菜谱后，可以在这里看冒险者的笔记。') };
    const lockHint = key === 'rare' ? _t('找到奇珍后解锁') : key === 'recipe' ? _t('学会菜谱后解锁') : _t('听完旅人的故事后解锁');
    const rows = notes.map(({name,lines,pic,picRaw,picCls,locked}) => {
      if (locked) return '<button class="story-row locked" disabled><span class="story-thumb" aria-hidden="true">' + _t('？') + '</span><span><b>' + _t('？？？') + '</b><small>' + lockHint + '</small></span></button>';
      const head = pic && picRaw ? '<summary class="story-lib-head">' + pic + '<span><b>' + escapeText(name) + '</b></span></summary>'
        : pic ? '<summary class="story-lib-head"><span class="story-thumb ' + (picCls || 'rare-thumb') + '" aria-hidden="true">' + pic + '</span><span><b>' + escapeText(name) + '</b></span></summary>'
        : '<summary>' + escapeText(name) + '</summary>';
      return '<details>' + head + lines.map(l => '<p>' + escapeText(l) + '</p>').join('') + '</details>';
    }).join('');
    const extra = rows ? '<div class="story-library">' + rows + '</div>' : hint[key] && !list.some(s => s.reach()) ? '<p class="exp-note">' + hint[key] + '</p>' : '';
    const n = list.filter(s => seen(s.id)).length, all = list.length, doneNotes = notes.filter(x => !x.locked).length;
    const count = key === 'main' ? _t`已读 ${n}/${all}` : key === 'side' ? _t`已读 ${doneNotes}/${notes.length}` : (key === 'rare' || key === 'recipe') ? _t`已读 ${n + doneNotes}/${all + notes.length}` : '';
    Q.tools.sheet('last', count, titles[key], extra + list.map(rowOf).join(''),
      fromTasks ? _t('返回') : _t('关上'), fromTasks ? () => window.RIFT_LESSONS.openHub('', 'main') : Q.tools.close);
    if (key === 'recipe') window.Plating?.fill($('guideBody'), id => D.UR_RECIPES.find(r => r.id === id));
    $('guideBody').querySelectorAll('[data-story]').forEach(b => { b.onclick = () => replay(b.dataset.story,key,fromTasks); });
  }
  function replay(id,key,fromTasks) {
    const at = $('guideBody').scrollTop;
    play(id, () => { openPage(key,fromTasks); $('guideBody').scrollTop = at; }, nextStoryOf(id));
  }
  // The scene that tells of one of the five ultra-rare dishes (the codex has no note for them, only a key). The rice is the end of the story:
  // whoever found it by luck in an old version has no key until the last scene was read, so the end is not given away.
  const OF_DISH = { ur_rice: () => seen('f26') ? 'f26' : null, ur_04: () => 'r_lobster', ur_03: () => 'r_soup', ur_30: () => 'r_cure', ur_cake: () => 'r_cake' };
  const sceneOf = dish => OF_DISH[dish]?.() || null;
  // From the codex: the scene on a card over it. `back` is called when it is closed. False when there is none, or another is on the card.
  function tell(dish, back) {
    const id = sceneOf(dish);
    return !!id && play(id, back);
  }
  // The row on the pages of the quest, and in Settings.
  function entry(key, fromTasks) {
    const list = scenesIn(key), fresh = list.some(s => s.reach() && !seen(s.id));
    const extraList = key === 'side' || key === 'rare' || key === 'recipe' ? library(key) : null;
    const doneExtra = extraList ? extraList.filter(x => !x.locked).length : 0;
    const count = key === 'main' ? list.filter(s => seen(s.id)).length + '/' + list.length
      : key === 'side' ? doneExtra + '/' + extraList.length
      : (key === 'rare' || key === 'recipe') ? (list.filter(s => seen(s.id)).length + doneExtra) + '/' + (list.length + extraList.length)
      : '';
    return '<button class="quest-row story-entry" ' + (key === 'main' && !fromTasks ? 'id="storyRow" ' : '') + 'data-library="' + key +
      '" data-tasks="' + Number(fromTasks) + '"><span><b>' + titles[key] + '</b>' + (fresh ? '<small>' + _t('有新的故事可以看') + '</small>' : '') +
      '</span><i>' + count + ' ›</i></button>';
  }
  const row = () => entry('main',false);
  const categories = () => Object.keys(titles).map(key => entry(key,true)).join('');
  document.addEventListener('click', e => {
    const button = e.target.closest?.('[data-library]');
    if (!button) return;
    $('accountModal').classList.remove('open');
    openPage(button.dataset.library,button.dataset.tasks === '1');
  });

  settle();
  setInterval(tick, 250);
  window.RIFT_STORY = { row, categories, busy, before, soon, grown, holdDish, foundDish, unread, merge, open: openPage, sceneOf, tell, waiting: () => !!cur || !!SCENES.find(wants), get ids() { return SCENES.map(s => s.id); },
    _test: { SCENES, WHO, SET_ID, MAIN, RARE_LORE, planLine, wants, calm, play, replay, next, more, close, tick, settle, thens, get cur() { return cur; }, skipAll() { const st = tale(); st.seen = SCENES.map(s => s.id); delete st.held; delete st.old; delete st.fill; G.save(); } } };
})();
